import { Game } from "./game.js";

const canvas = document.getElementById("game-canvas");

const ui = {
  hud: document.getElementById("hud"),
  score: document.getElementById("hud-score"),
  phase: document.getElementById("hud-phase"),
  halfLife: document.getElementById("hud-halflife"),
  integrity: document.getElementById("hud-integrity"),
  menu: document.getElementById("overlay-menu"),
  pause: document.getElementById("overlay-pause"),
  gameover: document.getElementById("overlay-gameover"),
  finalScore: document.getElementById("final-score"),
  bestScore: document.getElementById("best-score"),
};

const game = new Game(canvas, ui);
game.startIdleLoop();

document.getElementById("btn-start").addEventListener("click", () => game.start());
document.getElementById("btn-pause").addEventListener("click", () => game.pause());
document.getElementById("btn-resume").addEventListener("click", () => game.resume());
document.getElementById("btn-restart-pause").addEventListener("click", () => game.start());
document.getElementById("btn-restart").addEventListener("click", () => game.start());
