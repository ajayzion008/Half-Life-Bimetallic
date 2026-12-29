import { PHASES } from "./config.js";

export class LabEnvironment {
  constructor() {
    this.ambientParticles = Array.from({ length: 55 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.012 - Math.random() * 0.025,
      size: 1 + Math.random() * 2.2,
      phase: i % 2 === 0 ? "CU" : "FE",
      alpha: 0.25 + Math.random() * 0.55,
      wobble: Math.random() * Math.PI * 2,
    }));

    this.circuits = this._buildCircuits();
    this.activatedLatches = new Set();
  }

  resetLatches() {
    this.activatedLatches.clear();
  }

  getLatchPositions(width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.42 * 0.56;
    return [
      { id: "L1", x: cx - r, y: cy - r * 0.55, label: "L1", color: "#ff8c2b" },
      { id: "L2", x: cx + r, y: cy - r * 0.55, label: "L2", color: "#4fc3f7" },
      { id: "L3", x: cx - r, y: cy + r * 0.55, label: "L3", color: "#7ee787" },
      { id: "L4", x: cx + r, y: cy + r * 0.55, label: "L4", color: "#ffd166" },
    ];
  }

  checkLatchActivation(px, py, pRadius, width, height, sequential = false) {
    const latches = this.getLatchPositions(width, height);
    const nextExpected = latches.find((l) => !this.activatedLatches.has(l.id));
    for (const l of latches) {
      if (this.activatedLatches.has(l.id)) continue;
      if (sequential && nextExpected && l.id !== nextExpected.id) continue;
      if (Math.hypot(px - l.x, py - l.y) < pRadius + 24) {
        this.activatedLatches.add(l.id);
        return { latch: l, allActive: this.activatedLatches.size === latches.length };
      }
    }
    return null;
  }

  _buildCircuits() {
    // Normalized radial circuit traces from chamber edges toward the center
    const paths = [];
    const count = 10;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? "CU" : "FE";
      const angle = (Math.PI * 2 * i) / count + 0.18;
      paths.push({
        angle,
        phase: side,
        speed: 0.28 + (i % 3) * 0.12,
        offset: (i * 0.23) % 1,
        bend: i % 2 === 0 ? 0.14 : -0.14,
      });
    }
    return paths;
  }

  update(dt) {
    for (const p of this.ambientParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.wobble += dt * 2.2;
      if (p.y < -0.05) {
        p.y = 1.05;
        p.x = Math.random();
      }
      if (p.x < -0.05) p.x = 1.05;
      if (p.x > 1.05) p.x = -0.05;
    }
  }

  render(ctx, width, height, elapsed, isMenu, levelIndex = 0, theme = null) {
    const cx = width / 2;
    const cy = height / 2;
    const baseR = Math.min(width, height) * 0.42;
    const isAdvanced = !isMenu && levelIndex >= 1;

    this._drawMetallicDeck(ctx, width, height, theme);
    this._drawSpectacularLighting(ctx, cx, cy, baseR, elapsed);
    if (isAdvanced) this._drawAdvancedMachinery(ctx, cx, cy, baseR, elapsed, levelIndex);
    this._drawGlowingCircuits(ctx, cx, cy, baseR, elapsed);
    if (isAdvanced) this._drawInterconnects(ctx, width, height, elapsed);
    this._drawCircuitLatches(ctx, cx, cy, baseR, elapsed, isAdvanced);
    this._drawThermalMachines(ctx, width, height, elapsed);
    if (isAdvanced) this._drawExtraThermalRigs(ctx, width, height, elapsed);
    this._drawContainmentRings(ctx, cx, cy, baseR, elapsed, isMenu);
    if (isAdvanced) this._drawAtmosphericHaze(ctx, width, height, elapsed);
    this._drawAmbientParticles(ctx, width, height, elapsed);
  }

  _drawInterconnects(ctx, width, height, elapsed) {
    const latches = this.getLatchPositions(width, height);
    const pulse = 0.35 + Math.sin(elapsed * 4) * 0.2;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    for (let i = 0; i < latches.length; i++) {
      const a = latches[i];
      const b = latches[(i + 1) % latches.length];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawSpectacularLighting(ctx, cx, cy, baseR, elapsed) {
    ctx.save();
    ctx.translate(cx, cy);

    // Sweeping volumetric Copper & Steel light beams
    const beams = [
      { angle: elapsed * 0.22, color: "rgba(255, 140, 43, 0.085)" },
      { angle: elapsed * 0.22 + Math.PI, color: "rgba(79, 195, 247, 0.085)" },
      { angle: -elapsed * 0.16 + Math.PI / 2, color: "rgba(255, 209, 102, 0.05)" },
    ];
    for (const b of beams) {
      ctx.save();
      ctx.rotate(b.angle);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, baseR * 1.9, -0.18, 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Giant segmented outer containment ring
    ctx.save();
    ctx.rotate(-elapsed * 0.08);
    ctx.strokeStyle = "rgba(255, 140, 43, 0.26)";
    ctx.lineWidth = 6;
    ctx.setLineDash([42, 24]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.restore();
  }

  _drawAdvancedMachinery(ctx, cx, cy, baseR, elapsed, levelIndex = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    const speedScale = 1 + (levelIndex - 1) * 0.35;

    // 4 rotating glowing turbine hubs around the containment ring
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i + Math.PI / 4;
      const hx = Math.cos(a) * (baseR * 1.05);
      const hy = Math.sin(a) * (baseR * 1.05);
      const isCu = i % 2 === 0;
      const color = isCu ? "#ff8c2b" : "#4fc3f7";

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(elapsed * (isCu ? 1.4 : -1.4) * speedScale);

      ctx.fillStyle = "rgba(16, 22, 32, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Turbine blades
      ctx.strokeStyle = isCu ? "rgba(255, 208, 161, 0.75)" : "rgba(204, 238, 255, 0.75)";
      ctx.lineWidth = 3;
      for (let b = 0; b < 3; b++) {
        const ba = (Math.PI * 2 * b) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ba) * 16, Math.sin(ba) * 16);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawExtraThermalRigs(ctx, width, height, elapsed) {
    if (width < 680) return;
    const pulse = 0.65 + Math.sin(elapsed * 4.2) * 0.35;
    const rigs = [
      { x: width / 2 - 140, y: 18, color: "#ff8c2b" },
      { x: width / 2 + 80, y: 18, color: "#4fc3f7" },
    ];

    for (const r of rigs) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 25, 36, 0.88)";
      ctx.strokeStyle = "rgba(180, 200, 225, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, 60, 18, 5);
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = pulse;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = r.color;
      ctx.fillRect(r.x + 8, r.y + 6, 44, 6);
      ctx.restore();
    }
  }

  _drawAtmosphericHaze(ctx, width, height, elapsed) {
    const pulse = 0.08 + Math.sin(elapsed * 1.6) * 0.03;
    const haze = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.15,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.65
    );
    haze.addColorStop(0, `rgba(79, 195, 247, ${pulse})`);
    haze.addColorStop(0.6, `rgba(255, 140, 43, ${pulse * 0.45})`);
    haze.addColorStop(1, "rgba(0, 0, 0, 0.35)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
  }

  _drawCircuitLatches(ctx, cx, cy, baseR, elapsed, sequential = false) {
    const latches = this.getLatchPositions(cx * 2, cy * 2);
    const nextExpected = latches.find((l) => !this.activatedLatches.has(l.id));
    const pulse = 0.6 + Math.sin(elapsed * 2.5) * 0.3;

    for (const l of latches) {
      const isActive = this.activatedLatches.has(l.id);
      const isNext = sequential && nextExpected && l.id === nextExpected.id;
      const glowColor = isActive ? "#7ee787" : l.color;

      ctx.save();
      ctx.translate(l.x, l.y);

      if (isNext) {
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 30 + Math.sin(elapsed * 6) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (isActive) {
        ctx.shadowColor = "#7ee787";
        ctx.shadowBlur = 18;
      }

      // Safe latch pad
      ctx.fillStyle = isActive ? "rgba(26, 62, 38, 0.88)" : "rgba(18, 26, 38, 0.78)";
      ctx.strokeStyle = isActive ? "#7ee787" : "rgba(180, 200, 225, 0.28)";
      ctx.lineWidth = isActive ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(-22, -16, 44, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Glowing latch indicator bar
      ctx.globalAlpha = isActive ? 1 : pulse;
      ctx.fillStyle = glowColor;
      ctx.fillRect(-14, -9, 28, 4);
      ctx.globalAlpha = 1;

      // Latch ID label
      ctx.fillStyle = isActive ? "#d7ffdc" : "rgba(233, 238, 245, 0.72)";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isActive ? "OK" : l.label, 0, 5);

      ctx.restore();
    }
  }

  _drawMetallicDeck(ctx, width, height, theme = null) {
    // Base lab floor gradient (themed per sector)
    const bg = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.08,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    bg.addColorStop(0, theme?.center || "#192331");
    bg.addColorStop(0.55, theme?.mid || "#101620");
    bg.addColorStop(1, theme?.outer || "#080b10");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Metallic floor plate grid
    const tile = 72;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += tile) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += tile) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Raised metallic platforms in the four corners
    const pw = Math.min(200, width * 0.22);
    const ph = Math.min(92, height * 0.14);
    const pad = 20;
    const platforms = [
      { x: pad, y: pad, color: "rgba(255, 140, 43, 0.35)" },
      { x: width - pw - pad, y: pad, color: "rgba(79, 195, 247, 0.35)" },
      { x: pad, y: height - ph - pad, color: "rgba(79, 195, 247, 0.35)" },
      { x: width - pw - pad, y: height - ph - pad, color: "rgba(255, 140, 43, 0.35)" },
    ];

    for (const pl of platforms) {
      ctx.save();
      ctx.fillStyle = "rgba(24, 32, 44, 0.72)";
      ctx.strokeStyle = "rgba(180, 200, 225, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pl.x, pl.y, pw, ph, 10);
      ctx.fill();
      ctx.stroke();

      // Accent edge strip
      ctx.fillStyle = pl.color;
      ctx.fillRect(pl.x + 12, pl.y + ph - 4, pw - 24, 2);

      // Corner rivets
      ctx.fillStyle = "rgba(220, 232, 245, 0.22)";
      const r = 2;
      ctx.beginPath();
      ctx.arc(pl.x + 10, pl.y + 10, r, 0, Math.PI * 2);
      ctx.arc(pl.x + pw - 10, pl.y + 10, r, 0, Math.PI * 2);
      ctx.arc(pl.x + 10, pl.y + ph - 10, r, 0, Math.PI * 2);
      ctx.arc(pl.x + pw - 10, pl.y + ph - 10, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawGlowingCircuits(ctx, cx, cy, baseR, elapsed) {
    for (const c of this.circuits) {
      const style = PHASES[c.phase];
      const rStart = baseR * 0.42;
      const rMid = baseR * 0.88;
      const rEnd = baseR * 1.45;

      const x0 = cx + Math.cos(c.angle) * rStart;
      const y0 = cy + Math.sin(c.angle) * rStart;
      const x1 = cx + Math.cos(c.angle) * rMid;
      const y1 = cy + Math.sin(c.angle) * rMid;
      const x2 = cx + Math.cos(c.angle + c.bend) * rEnd;
      const y2 = cy + Math.sin(c.angle + c.bend) * rEnd;

      // Base trace
      ctx.strokeStyle = c.phase === "CU" ? "rgba(255, 140, 43, 0.16)" : "rgba(79, 195, 247, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Traveling energy pulse along trace
      const t = (elapsed * c.speed + c.offset) % 1;
      let px, py;
      if (t < 0.5) {
        const u = t * 2;
        px = x0 + (x1 - x0) * u;
        py = y0 + (y1 - y0) * u;
      } else {
        const u = (t - 0.5) * 2;
        px = x1 + (x2 - x1) * u;
        py = y1 + (y2 - y1) * u;
      }

      ctx.save();
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawThermalMachines(ctx, width, height, elapsed) {
    if (width < 520) return;

    const machineW = 54;
    const machineH = Math.min(220, height * 0.36);
    const cy = height / 2;
    const pulse = 0.72 + Math.sin(elapsed * 3.4) * 0.28;

    const machines = [
      { x: 18, phase: "CU" },
      { x: width - machineW - 18, phase: "FE" },
    ];

    for (const m of machines) {
      const style = PHASES[m.phase];
      const top = cy - machineH / 2;

      ctx.save();
      // Chassis
      ctx.fillStyle = "rgba(18, 25, 36, 0.9)";
      ctx.strokeStyle = "rgba(180, 200, 225, 0.2)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(m.x, top, machineW, machineH, 10);
      ctx.fill();
      ctx.stroke();

      // Glowing thermal core chamber
      const coreH = machineH - 44;
      ctx.fillStyle = "rgba(8, 11, 16, 0.85)";
      ctx.fillRect(m.x + 12, top + 22, machineW - 24, coreH);

      const coreGrad = ctx.createLinearGradient(0, top + 22, 0, top + 22 + coreH);
      coreGrad.addColorStop(0, style.color);
      coreGrad.addColorStop(0.5, style.core);
      coreGrad.addColorStop(1, style.color);

      ctx.globalAlpha = pulse * 0.85;
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = coreGrad;
      ctx.fillRect(m.x + 16, top + 28, machineW - 32, coreH - 12);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      // Cooling vent slats
      ctx.fillStyle = "rgba(10, 14, 20, 0.8)";
      for (let y = top + 36; y < top + machineH - 28; y += 16) {
        ctx.fillRect(m.x + 10, y, machineW - 20, 4);
      }

      // Status indicator LED
      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.arc(m.x + machineW / 2, top + 11, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawContainmentRings(ctx, cx, cy, baseR, elapsed, isMenu) {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer brushed steel containment ring
    ctx.strokeStyle = "rgba(160, 185, 210, 0.14)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    // Tick marks around outer ring
    ctx.save();
    ctx.rotate(elapsed * 0.06);
    for (let i = 0; i < 36; i++) {
      const a = (Math.PI * 2 * i) / 36;
      const major = i % 6 === 0;
      ctx.strokeStyle = major ? "rgba(255, 140, 43, 0.45)" : "rgba(79, 195, 247, 0.2)";
      ctx.lineWidth = major ? 2.5 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (baseR * 0.87), Math.sin(a) * (baseR * 0.87));
      ctx.lineTo(Math.cos(a) * (baseR * (major ? 0.97 : 0.93)), Math.sin(a) * (baseR * (major ? 0.97 : 0.93)));
      ctx.stroke();
    }
    ctx.restore();

    // Inner counter-rotating containment arc
    ctx.save();
    ctx.rotate(-elapsed * (isMenu ? 0.35 : 0.18));
    ctx.strokeStyle = "rgba(79, 195, 247, 0.32)";
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.restore();
  }

  _drawAmbientParticles(ctx, width, height, elapsed) {
    for (const p of this.ambientParticles) {
      const style = PHASES[p.phase];
      const x = p.x * width + Math.sin(elapsed + p.wobble) * 6;
      const y = p.y * height;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = style.core;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
