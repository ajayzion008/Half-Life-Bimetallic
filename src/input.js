export class InputManager {
  constructor(canvas, onFlip, onPause) {
    this.canvas = canvas;
    this.onFlip = onFlip;
    this.onPause = onPause;
    this.keys = new Set();
    this.pointerActive = false;
    this.pointerX = 0;
    this.pointerY = 0;

    this._handleKeyDown = this._handleKeyDown.bind(this);
    this._handleKeyUp = this._handleKeyUp.bind(this);
    this._handlePointerDown = this._handlePointerDown.bind(this);
    this._handlePointerMove = this._handlePointerMove.bind(this);
    this._handlePointerUp = this._handlePointerUp.bind(this);

    window.addEventListener("keydown", this._handleKeyDown);
    window.addEventListener("keyup", this._handleKeyUp);
    this.canvas.addEventListener("pointerdown", this._handlePointerDown);
    window.addEventListener("pointermove", this._handlePointerMove);
    window.addEventListener("pointerup", this._handlePointerUp);
  }

  _handleKeyDown(e) {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }

    if (code === "Space" || code === "KeyE") {
      if (!e.repeat) this.onFlip?.();
    } else if (code === "KeyP" || code === "Escape") {
      if (!e.repeat) this.onPause?.();
    }

    this.keys.add(code);
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handlePointerDown(e) {
    this.pointerActive = true;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.onFlip?.();
  }

  _handlePointerMove(e) {
    if (!this.pointerActive) return;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
  }

  _handlePointerUp() {
    this.pointerActive = false;
  }

  getMoveVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }

    return { x, y };
  }

  destroy() {
    window.removeEventListener("keydown", this._handleKeyDown);
    window.removeEventListener("keyup", this._handleKeyUp);
    this.canvas.removeEventListener("pointerdown", this._handlePointerDown);
    window.removeEventListener("pointermove", this._handlePointerMove);
    window.removeEventListener("pointerup", this._handlePointerUp);
  }
}
