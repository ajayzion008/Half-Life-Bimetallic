export class SoundManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.playClick();
    return this.enabled;
  }

  _tone(freqStart, freqEnd, duration, type = "sine", volume = 0.08) {
    if (!this.enabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playClick() {
    this._tone(520, 760, 0.07, "triangle", 0.06);
  }

  playStart() {
    this._tone(240, 620, 0.22, "sawtooth", 0.05);
  }

  playFlip(isCu) {
    if (isCu) {
      this._tone(320, 480, 0.09, "triangle", 0.07);
    } else {
      this._tone(480, 320, 0.09, "triangle", 0.07);
    }
  }

  playAbsorb() {
    this._tone(560, 920, 0.11, "sine", 0.07);
  }

  playDamage() {
    this._tone(160, 70, 0.18, "sawtooth", 0.09);
  }

  playGameOver() {
    this._tone(220, 55, 0.45, "sawtooth", 0.07);
  }

  playWarning() {
    this._tone(740, 520, 0.14, "square", 0.045);
  }

  playCalibrated() {
    this._tone(523, 784, 0.16, "triangle", 0.08);
    setTimeout(() => this._tone(659, 1046, 0.24, "sine", 0.08), 110);
  }

  playDash() {
    this._tone(680, 180, 0.15, "sawtooth", 0.06);
  }

  playLatch(count = 1) {
    const base = 380 + count * 90;
    this._tone(base, base * 1.35, 0.14, "triangle", 0.08);
  }
}
