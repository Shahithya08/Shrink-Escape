export class InputHandler {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.formSwitchPressed = false;
    this.pointerActive = false;
    this.pointerOrigin = { x: 0, y: 0 };
    this.pointerCurrent = { x: 0, y: 0 };

    this._onKeyDown = (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      if (code === "ShiftLeft" || code === "ShiftRight") {
        if (!this.keys.has(code)) {
          this.formSwitchPressed = true;
        }
      }
      this.keys.add(code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onPointerDown = (e) => {
      if (e.target !== this.canvas) return;
      this.pointerActive = true;
      this.pointerOrigin = { x: e.clientX, y: e.clientY };
      this.pointerCurrent = { x: e.clientX, y: e.clientY };
    };

    this._onPointerMove = (e) => {
      if (!this.pointerActive) return;
      this.pointerCurrent = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = () => {
      this.pointerActive = false;
    };

    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerUp);
  }

  getMoveVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;

    if (x === 0 && y === 0 && this.pointerActive) {
      const dx = this.pointerCurrent.x - this.pointerOrigin.x;
      const dy = this.pointerCurrent.y - this.pointerOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        const clamped = Math.min(dist, 60) / 60;
        x = (dx / dist) * clamped;
        y = (dy / dist) * clamped;
      }
    }

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }

    return { x, y };
  }

  consumeFormSwitch() {
    const pressed = this.formSwitchPressed;
    this.formSwitchPressed = false;
    return pressed;
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointermove", this._onPointerMove);
    window.removeEventListener("pointerup", this._onPointerUp);
    window.removeEventListener("pointercancel", this._onPointerUp);
  }
}
