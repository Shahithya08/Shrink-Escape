export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    this.forms = {
      large: { width: 28, height: 44, radius: 18, speed: 290, jumpForce: -540 },
      tiny: { width: 18, height: 22, radius: 10, speed: 340, jumpForce: -480 },
    };

    this.form = "large";
    this.width = this.forms.large.width;
    this.height = this.forms.large.height;
    this.visualWidth = this.width;
    this.visualHeight = this.height;
    this.radius = this.forms.large.radius;
    this.speed = this.forms.large.speed;
    this.jumpForce = this.forms.large.jumpForce;

    this.transformFlash = 0;
    this.justTransformed = null; // 'large' | 'tiny' | null

    this.gravity = 1350;
    this.grounded = false;
    this.facing = 1; // 1 = right, -1 = left

    this.state = "idle"; // 'idle' | 'running' | 'jumping'
    this.animTime = 0;

    this.trail = [];
    this.maxTrail = 8;
  }

  get isDashing() {
    return false;
  }

  toggleForm(arena, platforms = [], obstacles = []) {
    const nextForm = this.form === "large" ? "tiny" : "large";
    const spec = this.forms[nextForm];

    // Prevent unfair collision when growing into a tight space
    if (nextForm === "large") {
      const oldHalfH = this.height * 0.5;
      const newHalfW = spec.width * 0.5;
      const newHalfH = spec.height * 0.5;
      const newY = this.y + oldHalfH - newHalfH;
      const newTop = newY - newHalfH;
      if (arena && newTop < arena.y) {
        return false;
      }
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const withinX = this.x + spec.width * 0.4 > p.x && this.x - spec.width * 0.4 < p.x + p.w;
        if (withinX && newTop < p.y + p.h && newY + newHalfH > p.y + p.h) {
          return false;
        }
      }
      for (let i = 0; i < obstacles.length; i++) {
        if (obstacles[i].collidesWith(this.x, newY, newHalfW, newHalfH)) {
          return false;
        }
      }
    }

    const oldHalfH = this.height * 0.5;
    this.form = nextForm;
    this.width = spec.width;
    this.height = spec.height;
    this.radius = spec.radius;
    this.speed = spec.speed;
    this.jumpForce = spec.jumpForce;

    // Keep feet anchored at the same Y position
    const newHalfH = this.height * 0.5;
    this.y += oldHalfH - newHalfH;
    this.transformFlash = 1;
    this.justTransformed = nextForm;
    return true;
  }

  update(dt, input, arena, platforms = [], obstacles = []) {
    this.animTime += dt;
    const move = input.getMoveVector();

    if (move.x !== 0) {
      this.facing = move.x > 0 ? 1 : -1;
    }

    // Instant form switch (Shift)
    this.justTransformed = null;
    if (input.consumeFormSwitch()) {
      this.toggleForm(arena, platforms, obstacles);
    }

    // Smooth visual size interpolation
    const lerp = Math.min(1, dt * 22);
    this.visualWidth += (this.width - this.visualWidth) * lerp;
    this.visualHeight += (this.height - this.visualHeight) * lerp;
    if (this.transformFlash > 0) {
      this.transformFlash = Math.max(0, this.transformFlash - dt * 4);
    }

    // Jump (Space, W, or ArrowUp)
    const wantsJump =
      input.keys.has("Space") ||
      input.keys.has("KeyW") ||
      input.keys.has("ArrowUp");

    if (wantsJump && this.grounded) {
      this.vy = this.jumpForce;
      this.grounded = false;
    }

    // Smooth horizontal movement
    const targetVx = move.x * this.speed;
    const accel = Math.min(1, dt * 18);
    this.vx += (targetVx - this.vx) * accel;
    this.vy += this.gravity * dt;

    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;

    // Horizontal move + arena & obstacle clamp
    this.x += this.vx * dt;
    const minX = arena.x + halfW;
    const maxX = arena.x + arena.w - halfW;
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
    }

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.collidesWith(this.x, this.y, halfW, halfH)) {
        if (this.vx > 0) {
          this.x = o.x - halfW;
        } else if (this.vx < 0) {
          this.x = o.x + o.w + halfW;
        }
        this.vx = 0;
      }
    }

    // Vertical move + platform & obstacle collision
    const prevBottom = this.y + halfH;
    this.y += this.vy * dt;
    this.grounded = false;

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.collidesWith(this.x, this.y, halfW, halfH)) {
        if (this.vy >= 0) {
          this.y = o.y - halfH;
          this.vy = 0;
          this.grounded = true;
        } else {
          this.y = o.y + o.h + halfH;
          this.vy = 0;
        }
      }
    }

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const withinX = this.x + halfW * 0.8 > p.x && this.x - halfW * 0.8 < p.x + p.w;
      if (withinX && this.vy >= 0 && prevBottom <= p.y + 8 && this.y + halfH >= p.y) {
        this.y = p.y - halfH;
        this.vy = 0;
        this.grounded = true;
        if (p.dx) this.x += p.dx;
        if (p.dy) this.y += p.dy;
        break;
      }
    }

    // Arena floor & ceiling clamp
    const minY = arena.y + halfH;
    const maxY = arena.y + arena.h - halfH;
    if (this.y < minY) {
      this.y = minY;
      this.vy = 0;
    } else if (this.y >= maxY) {
      this.y = maxY;
      this.vy = 0;
      this.grounded = true;
    }

    // Update animation state
    if (!this.grounded) {
      this.state = "jumping";
    } else if (Math.abs(this.vx) > 25) {
      this.state = "running";
    } else {
      this.state = "idle";
    }

    // Trail
    this.trail.push({ x: this.x, y: this.y, w: this.width, h: this.height });
    if (this.trail.length > this.maxTrail) {
      this.trail.shift();
    }
  }

  draw(ctx) {
    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = ((i + 1) / this.trail.length) * 0.14;
      ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(t.x - t.w * 0.45, t.y - t.h * 0.45, t.w * 0.9, t.h * 0.9, 6);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // Squash & stretch by state
    let scaleX = 1;
    let scaleY = 1;
    let bobY = 0;

    if (this.state === "idle") {
      bobY = Math.sin(this.animTime * 4) * 1.5;
    } else if (this.state === "running") {
      bobY = Math.abs(Math.sin(this.animTime * 14)) * -3;
      scaleX = 1.06;
      scaleY = 0.94;
    } else if (this.state === "jumping") {
      scaleX = 0.92;
      scaleY = 1.08;
    }

    ctx.translate(0, bobY);
    ctx.scale(scaleX, scaleY);

    // Body glow
    ctx.shadowColor = this.form === "tiny" ? "#38ff9c" : "#00f0ff";
    ctx.shadowBlur = 14;

    // Main body
    ctx.beginPath();
    ctx.roundRect(-this.visualWidth * 0.5, -this.visualHeight * 0.5, this.visualWidth, this.visualHeight, 7);
    ctx.fillStyle = this.form === "tiny" ? "#38ff9c" : "#00f0ff";
    ctx.fill();

    // Subtle transformation pulse ring
    if (this.transformFlash > 0) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${this.transformFlash * 0.7})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Visor / Eyes facing direction
    ctx.shadowBlur = 0;
    const eyeOffsetX = this.facing * this.visualWidth * 0.22;
    const visorW = this.visualWidth * 0.55;
    const visorH = Math.max(6, this.visualHeight * 0.22);
    const visorY = -this.visualHeight * 0.22;

    ctx.fillStyle = "#060913";
    ctx.beginPath();
    ctx.roundRect(eyeOffsetX - visorW * 0.5, visorY, visorW, visorH, 3);
    ctx.fill();

    // Glowing eye dot
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(eyeOffsetX + this.facing * 2, visorY + visorH * 0.5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
