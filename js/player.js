export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    this.baseRadius = 15;
    this.shrinkRadius = 8;
    this.radius = this.baseRadius;

    this.speed = 320;
    this.dashSpeed = 680;
    this.dashDuration = 0.22;
    this.dashCooldown = 1.1;

    this.dashTimer = 0;
    this.cooldownTimer = 0;
    this.dashDir = { x: 1, y: 0 };

    this.trail = [];
    this.maxTrail = 10;
  }

  update(dt, input, arena) {
    const move = input.getMoveVector();

    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }

    if (input.consumeDash() && this.cooldownTimer <= 0 && this.dashTimer <= 0) {
      this.dashTimer = this.dashDuration;
      this.cooldownTimer = this.dashCooldown;
      if (move.x !== 0 || move.y !== 0) {
        const len = Math.hypot(move.x, move.y);
        this.dashDir = { x: move.x / len, y: move.y / len };
      } else {
        this.dashDir = { x: 0, y: -1 };
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDir.x * this.dashSpeed;
      this.vy = this.dashDir.y * this.dashSpeed;
      this.radius += (this.shrinkRadius - this.radius) * Math.min(1, dt * 20);
    } else {
      const targetVx = move.x * this.speed;
      const targetVy = move.y * this.speed;
      const accel = Math.min(1, dt * 16);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += (targetVy - this.vy) * accel;
      this.radius += (this.baseRadius - this.radius) * Math.min(1, dt * 14);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Clamp inside shrinking arena
    const minX = arena.x + this.radius;
    const maxX = arena.x + arena.w - this.radius;
    const minY = arena.y + this.radius;
    const maxY = arena.y + arena.h - this.radius;

    if (this.x < minX) this.x = minX;
    if (this.x > maxX) this.x = maxX;
    if (this.y < minY) this.y = minY;
    if (this.y > maxY) this.y = maxY;

    // Record trail
    this.trail.push({ x: this.x, y: this.y, r: this.radius });
    if (this.trail.length > this.maxTrail) {
      this.trail.shift();
    }
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  draw(ctx) {
    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = ((i + 1) / this.trail.length) * (this.isDashing ? 0.45 : 0.18);
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = this.isDashing
        ? `rgba(120, 255, 255, ${alpha})`
        : `rgba(0, 240, 255, ${alpha})`;
      ctx.fill();
    }

    // Outer glow
    ctx.save();
    ctx.shadowColor = this.isDashing ? "#ffffff" : "#00f0ff";
    ctx.shadowBlur = this.isDashing ? 24 : 16;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.isDashing ? "#e0ffff" : "#00f0ff";
    ctx.fill();

    // Inner core
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    // Dash cooldown ring
    if (this.cooldownTimer > 0) {
      const progress = 1 - this.cooldownTimer / this.dashCooldown;
      ctx.beginPath();
      ctx.arc(
        this.x,
        this.y,
        this.radius + 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress
      );
      ctx.strokeStyle = "rgba(0, 240, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
