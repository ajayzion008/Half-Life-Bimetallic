import { CONFIG, LEVELS, PHASES } from "./config.js";
import { InputManager } from "./input.js";
import { SoundManager } from "./audio.js";
import { LabEnvironment } from "./lab.js";
import { ThermalStripSystem } from "./strips.js";

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;
    this.sound = new SoundManager();
    this.lab = new LabEnvironment();
    this.strips = new ThermalStripSystem();

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.state = "menu"; // menu | playing | paused | gameover | win
    this.selectedLevelIndex = 0;
    this.unlockedLevel = Math.max(
      0,
      Number(localStorage.getItem("half_life_bimetallic_unlocked") || 0)
    );
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    this.score = 0;
    this.bestScore = Number(localStorage.getItem(CONFIG.storageKey) || 0);
    this.spawnTimer = 0;
    this.shake = 0;

    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: CONFIG.player.radius,
      phase: "CU",
      integrity: CONFIG.player.maxIntegrity,
      halfLife: CONFIG.player.maxHalfLife,
      pulse: 0,
      facing: 0,
      walkCycle: 0,
      speedRatio: 0,
      batteryCu: 100,
      batteryFe: 100,
      dashTimer: 0,
      dashCooldown: 0,
    };

    this.shards = [];
    this.particles = [];
    this.barriers = [];
    this.lab.resetLatches();
    this.cyclotronParticles = Array.from({ length: 42 }, (_, i) => ({
      angle: (Math.PI * 2 * i) / 42,
      radiusRatio: 0.12 + (i % 7) * 0.055,
      speed: 0.75 + (i % 5) * 0.28,
      phase: i % 2 === 0 ? "CU" : "FE",
      size: 2 + (i % 3),
    }));

    this.input = new InputManager(
      this.canvas,
      () => {
        if (this.state === "playing" && !this.strips.dragging) this.flipPhase();
      },
      () => {
        if (this.state === "playing") this.pause();
        else if (this.state === "paused") this.resume();
      }
    );

    this.resize();
    this._resetEntities();
    this._bindResize();
    this._bindStripControls();
    this._syncUI();
  }

  _bindStripControls() {
    window.addEventListener("keydown", (e) => {
      if (this.state !== "playing") return;
      if (e.code === "KeyQ" || e.code === "BracketLeft") {
        this.strips.adjustTemperature(-10);
        this._syncHUD();
      } else if (e.code === "KeyR" || e.code === "BracketRight") {
        this.strips.adjustTemperature(10);
        this._syncHUD();
      } else if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) {
        this.triggerDash();
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.state !== "playing") return;
      this.strips.handlePointerDown(e.clientX, e.clientY, this.width, this.height);
    });
    window.addEventListener("pointermove", (e) => {
      if (this.state !== "playing") return;
      this.strips.handlePointerMove(e.clientY);
    });
    window.addEventListener("pointerup", () => this.strips.handlePointerUp());
  }

  _bindResize() {
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Keep player inside chamber after resize
    this.player.x = Math.max(this.player.radius, Math.min(this.width - this.player.radius, this.player.x || this.width / 2));
    this.player.y = Math.max(this.player.radius, Math.min(this.height - this.player.radius, this.player.y || this.height / 2));
  }

  _resetEntities() {
    this.score = 0;
    this.spawnTimer = 0.4;
    this.shake = 0;
    this.shards = [];
    this.particles = [];
    this.barriers = [];
    this.lab.resetLatches();

    this.player.x = this.width / 2;
    this.player.y = this.height / 2;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.phase = "CU";
    this.player.integrity = CONFIG.player.maxIntegrity;
    this.player.halfLife = CONFIG.player.maxHalfLife;
    this.player.pulse = 0;
    this.player.batteryCu = 100;
    this.player.batteryFe = 100;
    this.player.dashTimer = 0;
    this.player.dashCooldown = 0;
  }

  triggerDash() {
    const p = this.player;
    const batKey = p.phase === "CU" ? "batteryCu" : "batteryFe";
    if (p.dashCooldown > 0 || p.dashTimer > 0 || p[batKey] < CONFIG.player.dashCost) return;

    p[batKey] = Math.max(0, p[batKey] - CONFIG.player.dashCost);
    p.dashTimer = CONFIG.player.dashDuration;
    p.dashCooldown = CONFIG.player.dashCooldown;

    const move = this.input.getMoveVector();
    const angle = move.x !== 0 || move.y !== 0 ? Math.atan2(move.y, move.x) : p.facing;
    p.facing = angle;
    p.vx = Math.cos(angle) * CONFIG.player.dashSpeed;
    p.vy = Math.sin(angle) * CONFIG.player.dashSpeed;

    this.sound.playDash();
    this._spawnBurst(p.x, p.y, PHASES[p.phase].color, 12, 190);
    this._syncHUD();
  }

  setLevel(index) {
    this.selectedLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = LEVELS[this.selectedLevelIndex];
    this.strips.setThresholds(lvl.thresholds);
    if (this.ui.selectedLevelBadge) {
      this.ui.selectedLevelBadge.textContent = `ACTIVE: ${lvl.code} — ${lvl.name}`;
    }
  }

  start() {
    this.sound.playStart();
    this._resetEntities();
    this.state = "playing";
    this._syncUI();
    this.lastTime = performance.now();
    this._ensureLoop();
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this._syncUI();
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.lastTime = performance.now();
    this._syncUI();
  }

  flipPhase() {
    this.player.phase = this.player.phase === "CU" ? "FE" : "CU";
    this.player.pulse = 1;
    this.sound.playFlip(this.player.phase === "CU");
    const p = PHASES[this.player.phase];
    this._spawnBurst(this.player.x, this.player.y, p.color, 10, 140);
    this._syncHUD();
  }

  _gameOver() {
    this.sound.playGameOver();
    this.state = "gameover";
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(CONFIG.storageKey, String(this.bestScore));
    }
    this._syncUI();
  }

  _winLevel() {
    this.sound.playCalibrated();
    this.state = "win";
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(CONFIG.storageKey, String(this.bestScore));
    }
    const nextIdx = this.selectedLevelIndex + 1;
    if (nextIdx < LEVELS.length && nextIdx > this.unlockedLevel) {
      this.unlockedLevel = nextIdx;
      localStorage.setItem("half_life_bimetallic_unlocked", String(this.unlockedLevel));
    }
    this._syncUI();
  }

  _ensureLoop() {
    if (this.rafId !== null) return;
    const tick = (now) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.maxDt);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(tick);
  }

  startIdleLoop() {
    this._ensureLoop();
  }

  update(dt) {
    this.elapsed += dt;
    this.lab.update(dt);
    const stripEvent = this.strips.update(dt);

    if (this.state !== "playing") {
      // Gentle ambient particle updates
      this._updateParticles(dt);
      return;
    }

    if (stripEvent === "calibrated") {
      this.score += 50;
      this.player.halfLife = Math.min(CONFIG.player.maxHalfLife, this.player.halfLife + 25);
      this.sound.playCalibrated();
      this._spawnBurst(this.width / 2, this.height / 2, "#7ee787", 24, 240);
    } else if (stripEvent === "overheat") {
      this.sound.playWarning();
      if (LEVELS[this.selectedLevelIndex].hazards !== false) {
        this.player.integrity = Math.max(0, this.player.integrity - 4);
        this.shake = 6;
        if (this.player.integrity <= 0) {
          this._gameOver();
          return;
        }
      }
    }

    // Dash & dual battery recovery / consumption
    if (this.player.dashCooldown > 0) {
      this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    }

    const activeKey = this.player.phase === "CU" ? "batteryCu" : "batteryFe";
    const passiveKey = this.player.phase === "CU" ? "batteryFe" : "batteryCu";
    const isMoving = Math.hypot(this.player.vx, this.player.vy) > 40;

    if (this.player.dashTimer > 0) {
      this.player.dashTimer = Math.max(0, this.player.dashTimer - dt);
      this._spawnBurst(this.player.x, this.player.y, PHASES[this.player.phase].core, 2, 70);
    } else {
      // Active cell drains faster in higher sectors while moving, otherwise recovers slowly
      const drainRate = 4.5 + this.selectedLevelIndex * 2.2;
      if (isMoving) {
        this.player[activeKey] = Math.max(0, this.player[activeKey] - drainRate * dt);
      } else {
        this.player[activeKey] = Math.min(100, this.player[activeKey] + 10 * dt);
      }
      // Inactive cell recovers faster
      this.player[passiveKey] = Math.min(100, this.player[passiveKey] + 22 * dt);
    }

    // Smooth technician movement with acceleration & deceleration
    if (this.player.dashTimer <= 0) {
      const move = this.input.getMoveVector();
      let targetVx = 0;
      let targetVy = 0;

      if (move.x !== 0 || move.y !== 0) {
        targetVx = move.x * CONFIG.player.speed;
        targetVy = move.y * CONFIG.player.speed;
      } else if (this.input.pointerActive) {
        const dx = this.input.pointerX - this.player.x;
        const dy = this.input.pointerY - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const step = Math.min(dist * 6, CONFIG.player.speed);
          targetVx = (dx / dist) * step;
          targetVy = (dy / dist) * step;
        }
      }

      const accel = move.x !== 0 || move.y !== 0 || this.input.pointerActive ? 14 : 10;
      const blend = Math.min(1, accel * dt);
      this.player.vx += (targetVx - this.player.vx) * blend;
      this.player.vy += (targetVy - this.player.vy) * blend;
    }

    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Update facing & walk animation cycle
    const currentSpeed = Math.hypot(this.player.vx, this.player.vy);
    this.player.speedRatio = Math.min(1, currentSpeed / CONFIG.player.speed);
    if (currentSpeed > 12) {
      this.player.facing = Math.atan2(this.player.vy, this.player.vx);
      this.player.walkCycle += dt * (4 + this.player.speedRatio * 10);
    }

    // Clamp to viewport bounds
    const r = this.player.radius;
    if (this.player.x < r) this.player.x = r;
    if (this.player.x > this.width - r) this.player.x = this.width - r;
    if (this.player.y < r) this.player.y = r;
    if (this.player.y > this.height - r) this.player.y = this.height - r;

    // Stronger moving decaying particle trail behind technician
    if (this.player.speedRatio > 0.2) {
      const style = PHASES[this.player.phase];
      const count = this.player.dashTimer > 0 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 12,
          y: this.player.y + (Math.random() - 0.5) * 12,
          vx: -this.player.vx * 0.22 + (Math.random() - 0.5) * 32,
          vy: -this.player.vy * 0.22 + (Math.random() - 0.5) * 32,
          life: 0.52,
          maxLife: 0.52,
          size: 3.5 + Math.random() * 3,
          color: i === 0 ? style.color : style.core,
        });
      }
    }

    // Solid collision detection against lab thermal machines & corner platforms
    this._resolveLabCollisions();
    this._updateBarriers(dt);

    // Check circuit latch activations (activate all 4 to win the level)
    const latchHit = this.lab.checkLatchActivation(
      this.player.x,
      this.player.y,
      this.player.radius,
      this.width,
      this.height,
      LEVELS[this.selectedLevelIndex].sequentialLatches
    );
    if (latchHit) {
      const dashBonus = this.player.dashTimer > 0 ? 15 : 0;
      this.score += 25 + dashBonus;
      this.player.halfLife = Math.min(CONFIG.player.maxHalfLife, this.player.halfLife + 15);
      this.sound.playLatch(this.lab.activatedLatches.size);
      this._spawnBurst(latchHit.latch.x, latchHit.latch.y, "#7ee787", 28, 250);
      if (latchHit.allActive) {
        this._winLevel();
        return;
      }
    }

    this.player.pulse = Math.max(0, this.player.pulse - dt * 3.5);
    this.shake = Math.max(0, this.shake - dt * 28);

    // Half-life decay
    const level = LEVELS[this.selectedLevelIndex];
    const difficulty = Math.min(1, this.score / 250);
    this.player.halfLife -= (CONFIG.player.decayPerSecond + difficulty * 3.5) * level.decayMult * dt;
    if (this.player.halfLife <= 0) {
      this.player.halfLife = 0;
      this._gameOver();
      return;
    }

    // Spawn shards
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnShard(difficulty, level.speedMult);
      const interval =
        (CONFIG.spawn.baseInterval -
          difficulty * (CONFIG.spawn.baseInterval - CONFIG.spawn.minInterval)) *
        level.spawnMult;
      this.spawnTimer = interval;
    }

    // Update shards & collisions
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.spin * dt;

      const dist = Math.hypot(s.x - this.player.x, s.y - this.player.y);
      if (dist < s.radius + this.player.radius) {
        if (s.phase === this.player.phase || level.hazards === false) {
          const dashBonus = this.player.dashTimer > 0 ? 15 : 0;
          this.score += 10 + dashBonus;
          this.player.halfLife = Math.min(CONFIG.player.maxHalfLife, this.player.halfLife + 16);
          this.player.integrity = Math.min(CONFIG.player.maxIntegrity, this.player.integrity + 2);
          this.sound.playAbsorb();
          this._spawnBurst(s.x, s.y, PHASES[s.phase].color, 14, 180);
        } else {
          this.player.integrity = Math.max(0, this.player.integrity - 20);
          this.player.halfLife = Math.max(0, this.player.halfLife - 8);
          this.shake = 10;
          this.sound.playDamage();
          this._spawnBurst(s.x, s.y, "#ff4d5a", 16, 220);
          if (this.player.integrity <= 0) {
            this._gameOver();
            return;
          }
        }
        this.shards.splice(i, 1);
        continue;
      }

      if (s.x < -60 || s.x > this.width + 60 || s.y < -60 || s.y > this.height + 60) {
        this.shards.splice(i, 1);
      }
    }

    this._updateParticles(dt);
    this._syncHUD();
  }

  _spawnShard(difficulty, speedMult = 1) {
    const edge = Math.floor(Math.random() * 4);
    const pad = 28;
    let x = 0;
    let y = 0;

    if (edge === 0) {
      x = Math.random() * this.width;
      y = -pad;
    } else if (edge === 1) {
      x = this.width + pad;
      y = Math.random() * this.height;
    } else if (edge === 2) {
      x = Math.random() * this.width;
      y = this.height + pad;
    } else {
      x = -pad;
      y = Math.random() * this.height;
    }

    const angle = Math.atan2(this.player.y - y, this.player.x - x) + (Math.random() - 0.5) * 0.35;
    const speed =
      (CONFIG.spawn.minSpeed +
        Math.random() * (CONFIG.spawn.maxSpeed - CONFIG.spawn.minSpeed) +
        difficulty * 90) *
      speedMult;

    this.shards.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: CONFIG.spawn.shardRadius,
      phase: Math.random() < 0.5 ? "CU" : "FE",
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 4,
    });
  }

  _spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updateBarriers(dt) {
    const level = LEVELS[this.selectedLevelIndex];
    if (level.hazards === false) {
      this.barriers = [];
      return;
    }

    const cycle = this.elapsed % 6;
    const isOn = cycle < 3.6;
    const cx = this.width / 2;
    const cy = this.height / 2;
    this.barriers = [
      { x: cx - 10, y: cy - 150, w: 20, h: 72, active: isOn },
      { x: cx - 10, y: cy + 78, w: 20, h: 72, active: !isOn },
    ];

    const p = this.player;
    for (const b of this.barriers) {
      if (!b.active) continue;
      const nx = Math.max(b.x, Math.min(p.x, b.x + b.w));
      const ny = Math.max(b.y, Math.min(p.y, b.y + b.h));
      const dx = p.x - nx;
      const dy = p.y - ny;
      const dSq = dx * dx + dy * dy;
      if (dSq < p.radius * p.radius) {
        const d = Math.sqrt(dSq) || 0.001;
        const overlap = p.radius - d;
        p.x += (dx / d) * overlap;
        p.y += (dy / d) * overlap;
        p.vx += (dx / d) * 140 * dt * 10;
        p.vy += (dy / d) * 140 * dt * 10;
      }
    }
  }

  _drawBarriers(ctx) {
    for (const b of this.barriers) {
      ctx.save();
      if (b.active) {
        ctx.fillStyle = "rgba(255, 77, 90, 0.32)";
        ctx.strokeStyle = "#ff4d5a";
        ctx.shadowColor = "#ff4d5a";
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2;
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
        ctx.strokeStyle = "rgba(255, 77, 90, 0.28)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
      }
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle camera shake
    if (this.shake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake
      );
    }

    this.lab.render(
      ctx,
      this.width,
      this.height,
      this.elapsed,
      this.state === "menu",
      this.selectedLevelIndex,
      LEVELS[this.selectedLevelIndex]?.theme || null
    );
    if (this.state === "menu") {
      this._drawCyclotron(ctx);
    } else {
      this.strips.render(ctx, this.width, this.height);
      this._drawBarriers(ctx);
      this._drawShards(ctx);
      this._drawParticles(ctx);
      this._drawPlayer(ctx);
    }

    ctx.restore();
  }

  _drawCyclotron(ctx) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const baseR = Math.min(this.width, this.height) * 0.44;
    const t = this.elapsed;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer ambient glow
    const bgGlow = ctx.createRadialGradient(0, 0, baseR * 0.05, 0, 0, baseR * 1.15);
    bgGlow.addColorStop(0, "rgba(79, 195, 247, 0.16)");
    bgGlow.addColorStop(0.45, "rgba(255, 140, 43, 0.08)");
    bgGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bgGlow;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Concentric accelerator rings
    for (let i = 1; i <= 5; i++) {
      const r = baseR * (i * 0.19);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(79, 195, 247, 0.22)" : "rgba(255, 140, 43, 0.22)";
      ctx.lineWidth = i === 5 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotating cyclotron D-electrodes / magnetic coils
    ctx.save();
    ctx.rotate(t * 0.28);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255, 140, 43, 0.55)" : "rgba(79, 195, 247, 0.55)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.76, -0.28, 0.28);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(baseR * 0.22, 0);
      ctx.lineTo(baseR * 0.96, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Counter-rotating segmented inner ring
    ctx.save();
    ctx.rotate(-t * 0.55);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = "rgba(79, 195, 247, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Orbiting Cu / Fe particle beams
    for (const cp of this.cyclotronParticles) {
      const angle = cp.angle + t * cp.speed;
      const r = baseR * cp.radiusRatio * 1.9;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      const style = PHASES[cp.phase];

      ctx.strokeStyle = style.glow;
      ctx.lineWidth = cp.size * 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, angle - 0.18, angle);
      ctx.stroke();

      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.arc(px, py, cp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pulsing central bimetallic core
    const pulse = 1 + Math.sin(t * 2.8) * 0.08;
    const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34 * pulse);
    coreGrad.addColorStop(0, "#ffffff");
    coreGrad.addColorStop(0.45, "#ff8c2b");
    coreGrad.addColorStop(1, "rgba(79, 195, 247, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawGrid(ctx) {
    const spacing = 48;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x <= this.width; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = 0; y <= this.height; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Containment center ring
    ctx.strokeStyle = "rgba(255, 140, 43, 0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.width / 2, this.height / 2, Math.min(this.width, this.height) * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  }

  _drawShards(ctx) {
    for (const s of this.shards) {
      const style = PHASES[s.phase];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = style.color;
      ctx.beginPath();
      if (s.phase === "CU") {
        // Diamond shard for Copper
        ctx.moveTo(0, -s.radius);
        ctx.lineTo(s.radius * 0.85, 0);
        ctx.lineTo(0, s.radius);
        ctx.lineTo(-s.radius * 0.85, 0);
      } else {
        // Square/plate shard for Steel
        const r = s.radius * 0.82;
        ctx.rect(-r, -r, r * 2, r * 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * ratio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _resolveLabCollisions() {
    const obstacles = [];

    // Side thermal machines (match LabEnvironment layout)
    if (this.width >= 520) {
      const mw = 54;
      const mh = Math.min(220, this.height * 0.36);
      const top = this.height / 2 - mh / 2;
      obstacles.push({ x: 18, y: top, w: mw, h: mh });
      obstacles.push({ x: this.width - mw - 18, y: top, w: mw, h: mh });
    }

    // Corner metallic platforms
    const pw = Math.min(200, this.width * 0.22);
    const ph = Math.min(92, this.height * 0.14);
    const pad = 20;
    obstacles.push(
      { x: pad, y: pad, w: pw, h: ph },
      { x: this.width - pw - pad, y: pad, w: pw, h: ph },
      { x: pad, y: this.height - ph - pad, w: pw, h: ph },
      { x: this.width - pw - pad, y: this.height - ph - pad, w: pw, h: ph }
    );

    const p = this.player;
    for (const o of obstacles) {
      const nearestX = Math.max(o.x, Math.min(p.x, o.x + o.w));
      const nearestY = Math.max(o.y, Math.min(p.y, o.y + o.h));
      const dx = p.x - nearestX;
      const dy = p.y - nearestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < p.radius * p.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = p.radius - dist;
        p.x += (dx / dist) * overlap;
        p.y += (dy / dist) * overlap;
      }
    }
  }

  _drawPlayer(ctx) {
    const p = this.player;
    const style = PHASES[p.phase];
    const ratio = p.halfLife / CONFIG.player.maxHalfLife;
    const stride = Math.sin(p.walkCycle) * p.speedRatio;
    const bob = Math.sin(p.walkCycle * 2) * 1.8 * p.speedRatio + Math.sin(this.elapsed * 3) * 0.8 * (1 - p.speedRatio);

    ctx.save();
    ctx.translate(p.x, p.y);

    // Pulse ring on polarity flip
    if (p.pulse > 0) {
      ctx.strokeStyle = style.color;
      ctx.globalAlpha = p.pulse * 0.7;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 10 + (1 - p.pulse) * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Half-life radial stability arc
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = style.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();

    // Rotate technician toward movement direction
    ctx.save();
    ctx.translate(0, bob);
    ctx.rotate(p.facing);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(-2, 4, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated boots
    ctx.fillStyle = "#1c2430";
    ctx.strokeStyle = "#48586f";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-6 + stride * 7, -11, 10, 6, 3);
    ctx.roundRect(-6 - stride * 7, 5, 10, 6, 3);
    ctx.fill();
    ctx.stroke();

    // Bimetallic containment backpack
    ctx.fillStyle = "#222c3b";
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-17, -9, 9, 18, 3);
    ctx.fill();
    ctx.stroke();

    // Backpack glowing cell
    ctx.shadowColor = style.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = style.core;
    ctx.fillRect(-14.5, -5, 4, 10);
    ctx.shadowBlur = 0;

    // Animated shoulders & arms
    ctx.fillStyle = "#2d3a4d";
    ctx.strokeStyle = "#6c7f98";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-5 - stride * 4, -16, 12, 7, 3.5);
    ctx.roundRect(-5 + stride * 4, 9, 12, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    // Suit torso
    ctx.fillStyle = "#263242";
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-9, -11, 18, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Helmet
    ctx.fillStyle = "#d9e3ef";
    ctx.beginPath();
    ctx.arc(2, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Glowing phase visor
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = style.color;
    ctx.beginPath();
    ctx.arc(6.5, 0, 5.2, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Small polarity tag beneath ring
    ctx.fillStyle = style.core;
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(style.label, 0, p.radius + 16);

    ctx.restore();
  }

  _syncUI() {
    const {
      menu,
      pause,
      gameover,
      win,
      winScore,
      winBestScore,
      winUnlockMsg,
      nextLevelBtn,
      hud,
      thermalBar,
      finalScore,
      bestScore,
    } = this.ui;
    menu.classList.toggle("hidden", this.state !== "menu");
    pause.classList.toggle("hidden", this.state !== "paused");
    gameover.classList.toggle("hidden", this.state !== "gameover");
    if (win) win.classList.toggle("hidden", this.state !== "win");
    hud.classList.toggle("hidden", this.state === "menu");
    if (thermalBar) thermalBar.classList.toggle("hidden", this.state !== "playing");

    if (this.state === "gameover") {
      finalScore.textContent = String(this.score);
      bestScore.textContent = String(this.bestScore);
    }

    if (this.state === "win") {
      if (winScore) winScore.textContent = String(this.score);
      if (winBestScore) winBestScore.textContent = String(this.bestScore);
      const hasNext = this.selectedLevelIndex + 1 < LEVELS.length;
      if (nextLevelBtn) nextLevelBtn.classList.toggle("hidden", !hasNext);
      if (winUnlockMsg) {
        winUnlockMsg.textContent = hasNext
          ? `${LEVELS[this.selectedLevelIndex + 1].code} (${LEVELS[this.selectedLevelIndex + 1].name}) UNLOCKED!`
          : "All cyclotron sectors completed!";
      }
    }

    this._syncHUD();
  }

  _syncHUD() {
    const {
      score,
      phase,
      level,
      latches,
      halfLife,
      integrity,
      tempValue,
      bendValue,
      tempSlider,
      thermalStatus,
      calFill,
      calLabel,
      alertOverheat,
      alertCalibrated,
      batCu,
      batFe,
      dashStatus,
    } = this.ui;
    if (batCu) batCu.style.width = `${Math.round(this.player.batteryCu)}%`;
    if (batFe) batFe.style.width = `${Math.round(this.player.batteryFe)}%`;
    if (dashStatus) {
      if (this.player.dashCooldown > 0) {
        dashStatus.textContent = `${this.player.dashCooldown.toFixed(1)}s`;
        dashStatus.className = "dash-pill cooling";
      } else {
        dashStatus.textContent = "DASH READY";
        dashStatus.className = "dash-pill";
      }
    }
    score.textContent = String(this.score);
    if (level) level.textContent = `${this.selectedLevelIndex + 1}/${LEVELS.length}`;
    if (latches) latches.textContent = `${this.lab.activatedLatches.size}/4`;
    const p = PHASES[this.player.phase];
    phase.textContent = p.label;
    phase.className = `hud-value ${this.player.phase === "CU" ? "phase-cu" : "phase-fe"}`;
    halfLife.style.width = `${Math.max(0, this.player.halfLife)}%`;
    halfLife.style.background =
      this.player.phase === "CU"
        ? "linear-gradient(90deg, #ff8c2b, #ffc15e)"
        : "linear-gradient(90deg, #4fc3f7, #9ce1ff)";
    integrity.textContent = `${Math.round(this.player.integrity)}%`;
    if (tempValue) tempValue.textContent = `${this.strips.temperature}°C`;
    if (bendValue) bendValue.textContent = `${Math.round(this.strips.displayAngle)}°`;
    if (tempSlider && document.activeElement !== tempSlider) {
      tempSlider.value = String(this.strips.temperature);
    }
    if (thermalStatus) {
      const st = this.strips.getThresholdStatus();
      thermalStatus.textContent = st.label;
      thermalStatus.className = `status-${st.key}`;
    }
    if (calFill) {
      calFill.style.width = `${Math.round(this.strips.calibrationProgress * 100)}%`;
    }
    if (calLabel) {
      const th = this.strips.thresholds;
      calLabel.textContent = `CALIB (${th.targetMin}–${th.targetMax}°C)`;
    }
    if (alertOverheat) {
      const isOver = this.state === "playing" && this.strips.temperature >= this.strips.thresholds.overheat;
      alertOverheat.classList.toggle("hidden", !isOver);
    }
    if (alertCalibrated) {
      const showCal = this.state === "playing" && this.strips.calibratedBannerTimer > 0;
      alertCalibrated.classList.toggle("hidden", !showCal);
    }
  }
}
