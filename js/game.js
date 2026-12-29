import { Player } from "./player.js";
import { Orb, Hazard, Obstacle, MovingPlatform, TargetPad } from "./obstacles.js";

const BEST_SCORE_KEY = "shrink_escape_best_score";

export class Game {
  constructor(canvas, input, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.input = input;
    this.ui = ui;

    this.worldWidth = 900;
    this.worldHeight = 600;

    this.state = "menu"; // 'menu' | 'playing' | 'gameover'
    this.level = 1;
    this.score = 0;
    this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    this.elapsed = 0;
    this.timeLeft = 45;
    this.lastHudTime = -1;

    this.arena = { x: 0, y: 0, w: this.worldWidth, h: this.worldHeight };
    this.minArenaSize = 90;
    this.shrinkRate = 10;
    this.exitLocked = false;

    this.spawnPoint = { x: 190, y: 470 };
    this.platforms = [
      { x: 120, y: 500, w: 660, h: 24 }, // Main ground platform
    ];

    this.obstacles = [
      // Challenge 1: Low passage (28px clearance -> requires Tiny form)
      new Obstacle(300, 420, 120, 52, "low_ceiling"),
      // Challenge 2: Tall barrier (65px tall -> requires Large form's higher jump)
      new Obstacle(540, 435, 22, 65, "full_barrier"),
    ];

    this.exitGate = { x: 700, y: 432, w: 36, h: 68 };

    this.player = null;
    this.orbs = [];
    this.hazards = [];
    this.targets = [];
    this.particles = [];

    this.hazardSpawnTimer = 0;
    this.lastHudScore = -1;
    this.lastHudArena = -1;

    this.resetWorld();
  }

  resetWorld(level = this.level) {
    this.level = level;
    this.arena = {
      x: 20,
      y: 20,
      w: this.worldWidth - 40,
      h: this.worldHeight - 40,
    };
    this.initialArea = this.arena.w * this.arena.h;
    this.orbs = [];
    this.hazards = [];
    this.targets = [];
    this.particles = [];
    this.elapsed = 0;
    this.timeLeft = 45;
    this.lastHudTime = -1;

    if (this.level === 1) {
      this.timeLeft = 45;
      this.shrinkRate = 10;
      this.spawnPoint = { x: 190, y: 470 };
      this.platforms = [{ x: 120, y: 500, w: 660, h: 24 }];
      this.obstacles = [
        new Obstacle(300, 420, 120, 52, "low_ceiling"),
        new Obstacle(540, 435, 22, 65, "full_barrier"),
      ];
      this.exitGate = { x: 700, y: 432, w: 36, h: 68 };
      this.exitLocked = false;
      this.score = 0;
      this.hazardSpawnTimer = 2.5;
      this.orbs = [
        new Orb(250, 470),
        new Orb(360, 480),
        new Orb(551, 390),
        new Orb(640, 470),
      ];
      this.spawnHazard();
    } else {
      // Level 2: Increased difficulty, tight passages, & 2 simultaneous targets
      this.timeLeft = 60;
      this.shrinkRate = 16;
      this.spawnPoint = { x: 150, y: 470 };
      this.platforms = [
        { x: 100, y: 500, w: 700, h: 24 },
        new MovingPlatform(180, 360, 170, 18, { axis: "x", range: 45, speed: 1.6 }),
        { x: 500, y: 320, w: 240, h: 18 },
      ];
      this.obstacles = [
        // Tight low passage (26px clearance)
        new Obstacle(240, 422, 110, 52, "low_ceiling"),
        // Moving tall barrier
        new Obstacle(420, 432, 22, 68, "full_barrier", { axis: "y", range: 24, speed: 2.0 }),
        // Narrow gap on upper right platform (22px gap)
        new Obstacle(570, 250, 18, 70, "narrow_gap"),
        new Obstacle(610, 250, 18, 70, "narrow_gap"),
      ];
      this.exitGate = { x: 730, y: 432, w: 36, h: 68 };
      this.exitLocked = true;
      this.hazardSpawnTimer = 2.0;

      // Two simultaneous size-gated targets (one requires Tiny, one requires Large)
      this.targets = [
        new TargetPad(230, 330, "large"),
        new TargetPad(670, 290, "tiny"),
      ];
      // Collectible energy orbs throughout Level 2
      this.orbs = [
        new Orb(295, 480),
        new Orb(265, 330),
        new Orb(431, 380),
        new Orb(540, 290),
        new Orb(660, 470),
      ];
      this.spawnHazard();
      this.spawnHazard();
    }

    this.player = new Player(this.spawnPoint.x, this.spawnPoint.y);
  }

  start(level = this.level) {
    this.resetWorld(level);
    this.state = "playing";
    this.ui.hud.classList.remove("hidden");
    this.ui.overlay.classList.add("hidden");
    this.ui.levelValue.textContent = this.level;
    this.lastHudScore = -1;
    this.lastHudTime = -1;
    this.lastHudSize = "";
    this.lastHudProgress = "";
  }

  restartCurrentLevel() {
    this.start(this.currentRunLevel || this.level);
  }

  showMainMenu() {
    this.state = "menu";
    this.level = 1;
    this.ui.hud.classList.add("hidden");
    this.ui.overlay.classList.remove("hidden");
    this.ui.overlayBadge.textContent = "ARCADE SURVIVAL";
    this.ui.overlayTitle.textContent = "SHRINK ESCAPE";
    this.ui.overlaySubtitle.textContent = "Outlast the collapsing arena. Collect orbs to push back the walls.";
    this.ui.finalStats.classList.add("hidden");
    this.ui.startBtn.textContent = "PLAY";
    this.ui.startBtn.classList.remove("hidden");
    this.ui.restartBtn.classList.add("hidden");
    this.ui.menuBtn.classList.add("hidden");
    this.ui.instructionsBtn.classList.remove("hidden");
  }

  gameOver(title = "ARENA COLLAPSED", subtitle = "You were caught in the shrink. Ready for another run?") {
    this.currentRunLevel = this.level;
    this.state = "gameover";
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
    }

    this.spawnBurst(this.player.x, this.player.y, "#ff3366", 24);

    this.ui.hud.classList.add("hidden");
    this.ui.overlay.classList.remove("hidden");
    this.ui.overlayBadge.textContent = "DEFEAT";
    this.ui.overlayTitle.textContent = title;
    this.ui.overlaySubtitle.textContent = subtitle;
    this.ui.finalStats.classList.remove("hidden");
    this.ui.finalScore.textContent = this.score;
    this.ui.finalBest.textContent = this.bestScore;

    this.ui.startBtn.classList.add("hidden");
    this.ui.restartBtn.classList.remove("hidden");
    this.ui.menuBtn.classList.remove("hidden");
    this.ui.instructionsBtn.classList.add("hidden");
  }

  levelComplete() {
    this.currentRunLevel = this.level;
    this.state = "gameover";
    const timeBonus = Math.max(0, Math.round(100 - this.elapsed * 2));
    const totalScore = this.score + Math.floor(this.elapsed * 2) + timeBonus;
    this.score = totalScore;

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
    }

    this.spawnBurst(this.exitGate.x + this.exitGate.w * 0.5, this.exitGate.y + this.exitGate.h * 0.5, "#38ff9c", 28);

    this.ui.hud.classList.add("hidden");
    this.ui.overlay.classList.remove("hidden");
    this.ui.overlayBadge.textContent = "VICTORY";
    this.ui.overlayTitle.textContent = `LEVEL ${this.level} COMPLETE`;
    this.ui.overlaySubtitle.textContent = `Completed in ${this.elapsed.toFixed(1)}s (+${timeBonus} time bonus)`;
    this.ui.finalStats.classList.remove("hidden");
    this.ui.finalScore.textContent = this.score;
    this.ui.finalBest.textContent = this.bestScore;

    this.ui.instructionsBtn.classList.add("hidden");
    this.ui.restartBtn.classList.remove("hidden");
    this.ui.menuBtn.classList.remove("hidden");

    if (this.level === 1) {
      this.level = 2;
      this.ui.startBtn.textContent = "NEXT LEVEL";
      this.ui.startBtn.classList.remove("hidden");
    } else {
      this.level = 1;
      this.ui.startBtn.classList.add("hidden");
    }
  }

  spawnOrb() {
    const pad = 28;
    if (this.arena.w <= pad * 2 || this.arena.h <= pad * 2) return;
    const x = this.arena.x + pad + Math.random() * (this.arena.w - pad * 2);
    const y = this.arena.y + pad + Math.random() * (this.arena.h - pad * 2);
    this.orbs.push(new Orb(x, y));
  }

  spawnHazard() {
    if (this.hazards.length >= 10) return;
    const pad = 30;
    if (this.arena.w <= pad * 2 || this.arena.h <= pad * 2) return;

    let x, y;
    // Spawn away from player
    for (let attempt = 0; attempt < 10; attempt++) {
      x = this.arena.x + pad + Math.random() * (this.arena.w - pad * 2);
      y = this.arena.y + pad + Math.random() * (this.arena.h - pad * 2);
      if (Math.hypot(x - this.player.x, y - this.player.y) > 130) break;
    }

    const speed = 110 + Math.min(140, this.elapsed * 3.5);
    const angle = Math.random() * Math.PI * 2;
    this.hazards.push(new Hazard(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed));
  }

  spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 150) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  update(dt) {
    // Update particles even on gameover for visual polish
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    if (this.state !== "playing") return;

    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.gameOver("TIME'S UP", "You ran out of time! Ready to try again?");
      return;
    }

    // Shrink arena
    const currentShrink = (this.shrinkRate + Math.min(16, this.elapsed * 0.35)) * dt;
    this.arena.x += currentShrink * 0.5;
    this.arena.y += currentShrink * 0.5 * (this.worldHeight / this.worldWidth);
    this.arena.w -= currentShrink;
    this.arena.h -= currentShrink * (this.worldHeight / this.worldWidth);

    if (this.arena.w <= this.minArenaSize || this.arena.h <= this.minArenaSize) {
      this.gameOver();
      return;
    }

    for (let i = 0; i < this.platforms.length; i++) {
      if (this.platforms[i].update) this.platforms[i].update(dt);
    }
    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i].update(dt);
    }

    this.player.update(dt, this.input, this.arena, this.platforms, this.obstacles);

    if (this.player.justTransformed) {
      const color = this.player.justTransformed === "tiny" ? "#38ff9c" : "#00f0ff";
      this.spawnBurst(this.player.x, this.player.y, color, 10);
      this.playTransformSound(this.player.justTransformed);
    }

    // Size-gated targets
    if (this.targets.length > 0) {
      let allActivated = true;
      for (let i = 0; i < this.targets.length; i++) {
        const t = this.targets[i];
        t.update(dt);
        if (t.tryActivate(this.player)) {
          this.score += 25;
          this.expandArena(30);
          const color = t.requiredForm === "tiny" ? "#38ff9c" : "#00f0ff";
          this.spawnBurst(t.x, t.y, color, 16);
        }
        if (!t.activated) allActivated = false;
      }
      if (allActivated) {
        this.exitLocked = false;
      }
    }
    if (this.exitGate && !this.exitLocked) {
      const g = this.exitGate;
      const halfW = this.player.width * 0.5;
      const halfH = this.player.height * 0.5;
      if (
        this.player.x + halfW > g.x &&
        this.player.x - halfW < g.x + g.w &&
        this.player.y + halfH > g.y &&
        this.player.y - halfH < g.y + g.h
      ) {
        this.levelComplete();
        return;
      }
    }

    // Orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.update(dt);

      // Keep orb inside arena
      orb.x = Math.max(this.arena.x + 16, Math.min(this.arena.x + this.arena.w - 16, orb.x));
      orb.y = Math.max(this.arena.y + 16, Math.min(this.arena.y + this.arena.h - 16, orb.y));

      const dist = Math.hypot(this.player.x - orb.x, this.player.y - orb.y);
      if (dist < this.player.radius + orb.radius) {
        this.orbs.splice(i, 1);
        this.score += 10;
        this.expandArena(34);
        this.spawnBurst(orb.x, orb.y, "#38ff9c", 14);
        this.playCollectSound();
      }
    }

    // Hazards
    this.hazardSpawnTimer -= dt;
    if (this.hazardSpawnTimer <= 0) {
      this.spawnHazard();
      this.hazardSpawnTimer = Math.max(2.5, 6 - this.elapsed * 0.05);
    }

    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      h.update(dt, this.arena);

      if (!this.player.isDashing) {
        const dist = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (dist < this.player.radius + h.radius - 3) {
          this.gameOver();
          return;
        }
      }
    }

    // Passive survival score
    const survivalScore = Math.floor(this.elapsed * 2);
    const totalScore = this.score + survivalScore;
    const arenaPct = Math.max(
      0,
      Math.min(100, Math.round(((this.arena.w * this.arena.h) / this.initialArea) * 100))
    );

    if (totalScore !== this.lastHudScore) {
      this.lastHudScore = totalScore;
      this.ui.scoreValue.textContent = totalScore;
    }
    const displayTime = Math.ceil(this.timeLeft);
    if (displayTime !== this.lastHudTime) {
      this.lastHudTime = displayTime;
      this.ui.timeValue.textContent = `${displayTime}s`;
      this.ui.timeValue.style.color = displayTime <= 10 ? "#ff3366" : "";
    }
    if (this.player.form !== this.lastHudSize) {
      this.lastHudSize = this.player.form;
      this.ui.sizeValue.textContent = this.player.form.toUpperCase();
      this.ui.sizeValue.style.color = this.player.form === "tiny" ? "#38ff9c" : "";
    }

    let progressText = "0%";
    if (this.targets.length > 0) {
      const done = this.targets.filter((t) => t.activated).length;
      progressText = `${done}/${this.targets.length}`;
    } else if (this.exitGate) {
      const totalDist = Math.max(1, this.exitGate.x - this.spawnPoint.x);
      const pct = Math.max(0, Math.min(100, Math.round(((this.player.x - this.spawnPoint.x) / totalDist) * 100)));
      progressText = `${pct}%`;
    }
    if (progressText !== this.lastHudProgress) {
      this.lastHudProgress = progressText;
      this.ui.progressValue.textContent = progressText;
    }
  }

  playTransformSound(form) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const ctx = this.audioCtx;
      if (ctx.state === "suspended") ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const now = ctx.currentTime;

      if (form === "tiny") {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.09);
      } else {
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
      }

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  playCollectSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const ctx = this.audioCtx;
      if (ctx.state === "suspended") ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(990, now + 0.08);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  expandArena(amount) {
    const aspect = this.worldHeight / this.worldWidth;
    const maxW = this.worldWidth - 40;
    const maxH = this.worldHeight - 40;

    const newW = Math.min(maxW, this.arena.w + amount);
    const newH = Math.min(maxH, this.arena.h + amount * aspect);

    const dw = newW - this.arena.w;
    const dh = newH - this.arena.h;

    this.arena.x = Math.max(20, Math.min(this.worldWidth - 20 - newW, this.arena.x - dw * 0.5));
    this.arena.y = Math.max(20, Math.min(this.worldHeight - 20 - newH, this.arena.y - dh * 0.5));
    this.arena.w = newW;
    this.arena.h = newH;
  }

  render(viewWidth, viewHeight) {
    const ctx = this.ctx;

    // Clear full viewport
    ctx.fillStyle = "#05070c";
    ctx.fillRect(0, 0, viewWidth, viewHeight);

    // Compute uniform scale to fit 900x600 world
    const scale = Math.min(viewWidth / this.worldWidth, viewHeight / this.worldHeight);
    const offsetX = (viewWidth - this.worldWidth * scale) * 0.5;
    const offsetY = (viewHeight - this.worldHeight * scale) * 0.5;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle background grid inside arena
    ctx.fillStyle = "#0b101d";
    ctx.fillRect(this.arena.x, this.arena.y, this.arena.w, this.arena.h);

    ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let gx = Math.ceil(this.arena.x / gridSize) * gridSize; gx < this.arena.x + this.arena.w; gx += gridSize) {
      ctx.moveTo(gx, this.arena.y);
      ctx.lineTo(gx, this.arena.y + this.arena.h);
    }
    for (let gy = Math.ceil(this.arena.y / gridSize) * gridSize; gy < this.arena.y + this.arena.h; gy += gridSize) {
      ctx.moveTo(this.arena.x, gy);
      ctx.lineTo(this.arena.x + this.arena.w, gy);
    }
    ctx.stroke();

    // Ground platforms
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      ctx.fillStyle = "#162038";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "rgba(0, 240, 255, 0.45)";
      ctx.fillRect(p.x, p.y, p.w, 3);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }

    // Player spawn point marker
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.spawnPoint.x, this.spawnPoint.y, 18, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0, 240, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();

    // Shrinking arena border
    ctx.save();
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#00f0ff";
    ctx.shadowBlur = 12;
    ctx.strokeRect(this.arena.x, this.arena.y, this.arena.w, this.arena.h);
    ctx.restore();

    // Obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      this.obstacles[i].draw(ctx);
    }

    // Exit Gate
    if (this.exitGate) {
      const g = this.exitGate;
      const gateColor = this.exitLocked ? "#64748b" : "#38ff9c";
      ctx.save();
      ctx.shadowColor = gateColor;
      ctx.shadowBlur = this.exitLocked ? 6 : 18;
      ctx.fillStyle = this.exitLocked ? "rgba(100, 116, 139, 0.15)" : "rgba(56, 255, 156, 0.18)";
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = gateColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(g.x, g.y, g.w, g.h);

      ctx.shadowBlur = 0;
      ctx.fillStyle = gateColor;
      ctx.font = "700 11px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(this.exitLocked ? "LOCKED" : "EXIT", g.x + g.w * 0.5, g.y - 8);
      ctx.restore();
    }

    // Contextual tutorial hints for Level 1, or target counter for Level 2
    if (this.state === "playing" && this.level === 1) {
      this.drawTutorialHints(ctx);
    } else if (this.state === "playing" && this.targets.length > 0) {
      const done = this.targets.filter((t) => t.activated).length;
      ctx.save();
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = done === this.targets.length ? "#38ff9c" : "#8b9bb4";
      ctx.textAlign = "left";
      ctx.fillText(`TARGETS: ${done}/${this.targets.length}`, this.arena.x + 14, this.arena.y + 22);
      ctx.restore();
    }

    // Targets, Orbs & Hazards
    for (let i = 0; i < this.targets.length; i++) {
      this.targets[i].draw(ctx);
    }
    for (let i = 0; i < this.orbs.length; i++) {
      this.orbs[i].draw(ctx);
    }
    for (let i = 0; i < this.hazards.length; i++) {
      this.hazards[i].draw(ctx);
    }

    // Player
    if (this.state !== "gameover") {
      this.player.draw(ctx);
    }

    // Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  drawTutorialHints(ctx) {
    const px = this.player.x;
    let hintText = null;
    let hintX = 0;
    let hintY = 0;
    let accent = "#38ff9c";

    if (px < 430 && this.player.form === "large") {
      hintText = "Press SHIFT to Shrink";
      hintX = 360;
      hintY = 395;
      accent = "#38ff9c";
    } else if (px >= 420 && px < 570) {
      hintText =
        this.player.form === "tiny"
          ? "Press SHIFT to Grow"
          : "Press SPACE to Jump";
      hintX = 550;
      hintY = 405;
      accent = "#00f0ff";
    }

    if (!hintText) return;

    ctx.save();
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    const textW = ctx.measureText(hintText).width;
    const padX = 12;
    const boxW = textW + padX * 2;
    const boxH = 26;

    ctx.fillStyle = "rgba(12, 17, 30, 0.85)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(hintX - boxW * 0.5, hintY - boxH * 0.5, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f0f6ff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hintText, hintX, hintY + 0.5);
    ctx.restore();
  }
}
