import { InputHandler } from "./input.js";
import { Game } from "./game.js";

const canvas = document.getElementById("game-canvas");

const ui = {
  hud: document.getElementById("hud"),
  levelValue: document.getElementById("level-value"),
  scoreValue: document.getElementById("score-value"),
  timeValue: document.getElementById("time-value"),
  sizeValue: document.getElementById("size-value"),
  progressValue: document.getElementById("progress-value"),
  overlay: document.getElementById("overlay"),
  overlayBadge: document.querySelector(".badge"),
  overlayTitle: document.getElementById("overlay-title"),
  overlaySubtitle: document.getElementById("overlay-subtitle"),
  finalStats: document.getElementById("final-stats"),
  finalScore: document.getElementById("final-score"),
  finalBest: document.getElementById("final-best"),
  startBtn: document.getElementById("start-btn"),
  restartBtn: document.getElementById("restart-btn"),
  menuBtn: document.getElementById("menu-btn"),
  instructionsBtn: document.getElementById("instructions-btn"),
};

const input = new InputHandler(canvas);
const game = new Game(canvas, input, ui);

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;

  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);
  canvas.style.width = `${viewWidth}px`;
  canvas.style.height = `${viewHeight}px`;

  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

const menuView = document.getElementById("menu-view");
const instructionsView = document.getElementById("instructions-view");
const instructionsBtn = document.getElementById("instructions-btn");
const backBtn = document.getElementById("back-btn");

instructionsBtn.addEventListener("click", () => {
  menuView.classList.add("hidden");
  instructionsView.classList.remove("hidden");
});

backBtn.addEventListener("click", () => {
  instructionsView.classList.add("hidden");
  menuView.classList.remove("hidden");
});

ui.startBtn.addEventListener("click", () => {
  game.start();
});

ui.restartBtn.addEventListener("click", () => {
  game.restartCurrentLevel();
});

ui.menuBtn.addEventListener("click", () => {
  game.showMainMenu();
});

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  game.update(dt);
  game.render(viewWidth, viewHeight);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
