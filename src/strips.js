export class ThermalStripSystem {
  constructor() {
    this.temperature = 25; // °C (range: -50 to 250)
    this.minTemp = -50;
    this.maxTemp = 250;
    this.manualBendOffset = 0; // degrees (-45 to +45)
    this.displayAngle = 0;
    this.dragging = false;
    this.dragStripIndex = -1;
    this.dragStartY = 0;
    this.dragStartOffset = 0;

    // Exact heat thresholds (°C)
    this.thresholds = {
      cold: 0,
      targetMin: 120,
      targetMax: 150,
      overheat: 200,
    };
    this.calibrationProgress = 0; // 0 to 1
    this.calibrated = false;
    this.calibratedBannerTimer = 0;
    this.warningCooldown = 0;
  }

  setThresholds(thresholds) {
    if (!thresholds) return;
    this.thresholds = { ...thresholds };
    this.calibrated = false;
    this.calibrationProgress = 0;
  }

  getThresholdStatus() {
    const t = this.temperature;
    if (t < this.thresholds.cold) return { label: "COLD", key: "cold" };
    if (t >= this.thresholds.overheat) return { label: "OVERHEAT", key: "overheat" };
    if (t > this.thresholds.targetMax) return { label: "HIGH HEAT", key: "high" };
    if (t >= this.thresholds.targetMin) return { label: "TARGET", key: "target" };
    return { label: "NOMINAL", key: "nominal" };
  }

  setTemperature(temp) {
    this.temperature = Math.max(this.minTemp, Math.min(this.maxTemp, Math.round(temp)));
  }

  adjustTemperature(delta) {
    this.setTemperature(this.temperature + delta);
  }

  getTargetAngle() {
    // Baseline 25°C = 0° bend; higher temp curves toward Copper/downward, lower curves opposite
    const thermalAngle = ((this.temperature - 25) / 225) * 65;
    return Math.max(-85, Math.min(85, thermalAngle + this.manualBendOffset));
  }

  getStrips(width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const offset = Math.min(220, width * 0.24);
    const length = Math.min(130, width * 0.14);

    return [
      {
        id: "left",
        x: cx - offset,
        y: cy - 8,
        dir: 1, // extends right toward center
        length,
      },
      {
        id: "right",
        x: cx + offset,
        y: cy - 8,
        dir: -1, // extends left toward center
        length,
      },
    ];
  }

  handlePointerDown(x, y, width, height) {
    const strips = this.getStrips(width, height);
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      const dx = x - (s.x + (s.dir * s.length) / 2);
      const dy = y - s.y;
      if (Math.hypot(dx, dy) < s.length * 0.65) {
        this.dragging = true;
        this.dragStripIndex = i;
        this.dragStartY = y;
        this.dragStartOffset = this.manualBendOffset;
        return true;
      }
    }
    return false;
  }

  handlePointerMove(y) {
    if (!this.dragging) return false;
    const deltaY = y - this.dragStartY;
    this.manualBendOffset = Math.max(-45, Math.min(45, this.dragStartOffset + deltaY * 0.45));
    return true;
  }

  handlePointerUp() {
    this.dragging = false;
    this.dragStripIndex = -1;
  }

  update(dt) {
    const target = this.getTargetAngle();
    this.displayAngle += (target - this.displayAngle) * Math.min(1, dt * 8);

    if (this.calibratedBannerTimer > 0) {
      this.calibratedBannerTimer = Math.max(0, this.calibratedBannerTimer - dt);
    }
    if (this.warningCooldown > 0) {
      this.warningCooldown = Math.max(0, this.warningCooldown - dt);
    }

    const inTarget =
      this.temperature >= this.thresholds.targetMin &&
      this.temperature <= this.thresholds.targetMax;

    if (inTarget) {
      if (!this.calibrated) {
        this.calibrationProgress = Math.min(1, this.calibrationProgress + dt * 0.45);
        if (this.calibrationProgress >= 1) {
          this.calibrated = true;
          this.calibratedBannerTimer = 3.0;
          return "calibrated";
        }
      }
    } else {
      this.calibrated = false;
      this.calibrationProgress = Math.max(0, this.calibrationProgress - dt * 0.25);
    }

    if (this.temperature >= this.thresholds.overheat && this.warningCooldown <= 0) {
      this.warningCooldown = 1.25;
      return "overheat";
    }

    return null;
  }

  render(ctx, width, height) {
    const strips = this.getStrips(width, height);
    const rad = (this.displayAngle * Math.PI) / 180;
    const isHot = this.temperature >= 25;

    for (const s of strips) {
      ctx.save();
      ctx.translate(s.x, s.y);

      const inTarget =
        this.temperature >= this.thresholds.targetMin &&
        this.temperature <= this.thresholds.targetMax;

      // Precision target lock halo
      if (inTarget) {
        ctx.strokeStyle = "rgba(126, 231, 135, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Anchor clamp base
      ctx.fillStyle = "#1c2635";
      ctx.strokeStyle = "rgba(180, 200, 225, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-8, -14, 16, 28, 4);
      ctx.fill();
      ctx.stroke();

      // Draw curved bimetallic strip using quadratic bezier
      const steps = 16;
      const tipX = s.dir * s.length * Math.cos(rad * 0.45);
      const tipY = Math.sin(rad) * s.length * 0.72;
      const ctrlX = s.dir * s.length * 0.55;
      const ctrlY = tipY * 0.25;

      // Copper layer (warm side)
      ctx.strokeStyle = isHot ? "#ff8c2b" : "#b86b35";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.shadowColor = isHot ? "rgba(255, 140, 43, 0.45)" : "transparent";
      ctx.shadowBlur = isHot ? 12 : 0;
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.quadraticCurveTo(ctrlX, ctrlY - 3, tipX, tipY - 3);
      ctx.stroke();

      // Steel layer (cool side)
      ctx.strokeStyle = !isHot ? "#4fc3f7" : "#7fa4be";
      ctx.shadowColor = !isHot ? "rgba(79, 195, 247, 0.45)" : "transparent";
      ctx.shadowBlur = !isHot ? 12 : 0;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.quadraticCurveTo(ctrlX, ctrlY + 3, tipX, tipY + 3);
      ctx.stroke();

      ctx.shadowBlur = 0;

      // Glowing tip node (drag handle)
      ctx.fillStyle = isHot ? "#ffd0a1" : "#cceeff";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Subtle angle readout near anchor
      ctx.fillStyle = "rgba(233, 238, 245, 0.65)";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(this.displayAngle)}°`, 0, -22);

      // Avoid unused var warning
      void steps;
      ctx.restore();
    }
  }
}
