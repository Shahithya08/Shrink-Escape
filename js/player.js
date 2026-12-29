export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;

    this.baseRadius = 15;
    this.shrinkRadius = 9;
    this.radius = this.baseRadius;

    this.speed = 310;
    this.jumpForce = -520;
    this.gravity = 1350;
    this.grounded = false;
    this.facing = 1; // 1 = right, -1 = left

    this.state = "idle"; // 'idle' | 'running' | 'jumping'
    this.animTime = 0;

    this.dashSpeed = 640;
    this.dashDuration = 0.2;
    this.dashCooldown = 1.0;
    this.dashTimer = 0;
    this.cooldownTimer = 0;
    this.dashDir = 1;

    this.trail = [];
    this.maxTrail = 8;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  update(dt, input, arena, platforms = []) {
    this.animTime += dt;
    const move = input.getMoveVector();

    if (move.x !== 0) {
      this.facing = move.x > 0 ? 1 : -1;
    }

    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }

    // Jump when grounded
    const wantsJump =
      input.keys.has("KeyW") ||
      input.keys.has("ArrowUp");

    if (wantsJump && this.grounded) {
      this.vy = this.jumpForce;
      this.grounded = false;
    }

    // Shrink Dash
    if (input.consumeDash() && this.cooldownTimer <= 0 && this.dashTimer <= 0) {
      this.dashTimer = this.dashDuration;
      this.cooldownTimer = this.dashCooldown;
      this.dashDir = this.facing;
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDir * this.dashSpeed;
      this.vy = 0;
      this.radius += (this.shrinkRadius - this.radius) * Math.min(1, dt * 22);
    } else {
      const targetVx = move.x * this.speed;
      const accel = Math.min(1, dt * 16);
      this.vx += (targetVx - this.vx) * accel;
      this.vy += this.gravity * dt;
      this.radius += (this.baseRadius - this.radius) * Math.min(1, dt * 14);
    }

    // Horizontal move + arena clamp
    this.x += this.vx * dt;
    const minX = arena.x + this.radius;
    const maxX = arena.x + arena.w - this.radius;
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
    }

    // Vertical move + platform collision
    const prevBottom = this.y + this.radius;
    this.y += this.vy * dt;
    this.grounded = false;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      const withinX = this.x + this.radius * 0.7 > p.x && this.x - this.radius * 0.7 < p.x + p.w;
      if (withinX && this.vy >= 0 && prevBottom <= p.y + 6 && this.y + this.radius >= p.y) {
        this.y = p.y - this.radius;
        this.vy = 0;
        this.grounded = true;
        break;
      }
    }

    // Arena floor & ceiling clamp
    const minY = arena.y + this.radius;
    const maxY = arena.y + arena.h - this.radius;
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
    this.trail.push({ x: this.x, y: this.y, r: this.radius });
    if (this.trail.length > this.maxTrail) {
      this.trail.shift();
    }
  }

  draw(ctx) {
    // Trail
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      const alpha = ((i + 1) / this.trail.length) * (this.isDashing ? 0.4 : 0.14);
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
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
      scaleX = 0.9;
      scaleY = 1.12;
    }

    ctx.translate(0, bobY);
    ctx.scale(scaleX, scaleY);

    // Body glow
    ctx.shadowColor = this.isDashing ? "#ffffff" : "#00f0ff";
    ctx.shadowBlur = this.isDashing ? 22 : 14;

    // Main body
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.isDashing ? "#e0ffff" : "#00f0ff";
    ctx.fill();

    // Visor / Eyes facing direction
    ctx.shadowBlur = 0;
    const eyeOffsetX = this.facing * this.radius * 0.32;
    ctx.fillStyle = "#060913";
    ctx.beginPath();
    ctx.roundRect(
      eyeOffsetX - this.radius * 0.35,
      -this.radius * 0.25,
      this.radius * 0.7,
      this.radius * 0.42,
      4
    );
    ctx.fill();

    // Glowing eye dot
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(eyeOffsetX + this.facing * 2, -this.radius * 0.04, 2.2, 0, Math.PI * 2);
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
