export class Orb {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 9;
    this.pulse = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.pulse += dt * 5;
  }

  draw(ctx) {
    const r = this.radius + Math.sin(this.pulse) * 1.8;
    ctx.save();
    ctx.shadowColor = "#38ff9c";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#38ff9c";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(this.x, this.y, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }
}

export class Hazard {
  constructor(x, y, vx, vy, radius = 12) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.angle = Math.random() * Math.PI * 2;
  }

  update(dt, arena) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += dt * 4;

    if (this.x - this.radius < arena.x) {
      this.x = arena.x + this.radius;
      this.vx = Math.abs(this.vx);
    } else if (this.x + this.radius > arena.x + arena.w) {
      this.x = arena.x + arena.w - this.radius;
      this.vx = -Math.abs(this.vx);
    }

    if (this.y - this.radius < arena.y) {
      this.y = arena.y + this.radius;
      this.vy = Math.abs(this.vy);
    } else if (this.y + this.radius > arena.y + arena.h) {
      this.y = arena.y + arena.h - this.radius;
      this.vy = -Math.abs(this.vy);
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.shadowColor = "#ff3366";
    ctx.shadowBlur = 14;

    // 4-point diamond/spike hazard
    ctx.beginPath();
    const spikes = 4;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? this.radius : this.radius * 0.48;
      const a = (i * Math.PI) / spikes;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#ff3366";
    ctx.fill();
    ctx.restore();
  }
}

export class Obstacle {
  constructor(x, y, w, h, type = "full_barrier", motion = null) {
    this.baseX = x;
    this.baseY = y;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.type = type; // 'low_ceiling' | 'narrow_gap' | 'full_barrier'
    this.motion = motion; // { axis: 'x'|'y', range: number, speed: number, phase?: number }
    this.time = motion?.phase || 0;
  }

  update(dt) {
    if (!this.motion) return;
    this.time += dt * this.motion.speed;
    const offset = Math.sin(this.time) * this.motion.range;
    if (this.motion.axis === "x") {
      this.x = this.baseX + offset;
    } else {
      this.y = this.baseY + offset;
    }
  }

  collidesWith(cx, cy, halfW, halfH) {
    return (
      cx + halfW > this.x &&
      cx - halfW < this.x + this.w &&
      cy + halfH > this.y &&
      cy - halfH < this.y + this.h
    );
  }

  draw(ctx) {
    ctx.save();
    if (this.motion) {
      ctx.strokeStyle = "rgba(255, 107, 53, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const cx = this.baseX + this.w * 0.5;
      const cy = this.baseY + this.h * 0.5;
      if (this.motion.axis === "x") {
        ctx.moveTo(cx - this.motion.range, cy);
        ctx.lineTo(cx + this.motion.range, cy);
      } else {
        ctx.moveTo(cx, cy - this.motion.range);
        ctx.lineTo(cx, cy + this.motion.range);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = this.type === "low_ceiling" ? "#262042" : "#2d1b2e";
    ctx.fillRect(this.x, this.y, this.w, this.h);

    ctx.strokeStyle = this.type === "low_ceiling" ? "#a855f7" : "#ff6b35";
    ctx.lineWidth = 2;
    ctx.strokeRect(this.x, this.y, this.w, this.h);
    ctx.restore();
  }
}

export class MovingPlatform {
  constructor(x, y, w, h, motion = null) {
    this.baseX = x;
    this.baseY = y;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.dx = 0;
    this.dy = 0;
    this.motion = motion;
    this.time = motion?.phase || 0;
  }

  update(dt) {
    if (!this.motion) {
      this.dx = 0;
      this.dy = 0;
      return;
    }
    const prevX = this.x;
    const prevY = this.y;
    this.time += dt * this.motion.speed;
    const offset = Math.sin(this.time) * this.motion.range;
    if (this.motion.axis === "x") {
      this.x = this.baseX + offset;
    } else {
      this.y = this.baseY + offset;
    }
    this.dx = this.x - prevX;
    this.dy = this.y - prevY;
  }
}

export class TargetPad {
  constructor(x, y, requiredForm = "tiny") {
    this.x = x;
    this.y = y;
    this.radius = 16;
    this.requiredForm = requiredForm; // 'tiny' | 'large'
    this.activated = false;
    this.pulse = 0;
  }

  update(dt) {
    this.pulse += dt * 4;
  }

  tryActivate(player) {
    if (this.activated) return false;
    if (player.form !== this.requiredForm) return false;
    const dist = Math.hypot(player.x - this.x, player.y - this.y);
    if (dist < player.radius + this.radius) {
      this.activated = true;
      return true;
    }
    return false;
  }

  draw(ctx) {
    const color = this.requiredForm === "tiny" ? "#38ff9c" : "#00f0ff";
    const r = this.radius + (this.activated ? 2 : Math.sin(this.pulse) * 1.5);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = this.activated ? 18 : 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.fillStyle = this.activated ? color : "rgba(12, 17, 30, 0.85)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = this.activated ? "#05070c" : color;
    ctx.font = "700 9px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.requiredForm.toUpperCase(), this.x, this.y);
    ctx.restore();
  }
}
