import { Game } from "./game.js";
import { LEVELS } from "./config.js";

const canvas = document.getElementById("game-canvas");

const ui = {
  hud: document.getElementById("hud"),
  score: document.getElementById("hud-score"),
  phase: document.getElementById("hud-phase"),
  level: document.getElementById("hud-level"),
  latches: document.getElementById("hud-latches"),
  halfLife: document.getElementById("hud-halflife"),
  integrity: document.getElementById("hud-integrity"),
  menu: document.getElementById("overlay-menu"),
  levels: document.getElementById("overlay-levels"),
  instructions: document.getElementById("overlay-instructions"),
  pause: document.getElementById("overlay-pause"),
  gameover: document.getElementById("overlay-gameover"),
  win: document.getElementById("overlay-win"),
  winScore: document.getElementById("win-score"),
  winBestScore: document.getElementById("win-best-score"),
  winUnlockMsg: document.getElementById("win-unlock-msg"),
  nextLevelBtn: document.getElementById("btn-next-level"),
  finalScore: document.getElementById("final-score"),
  bestScore: document.getElementById("best-score"),
  selectedLevelBadge: document.getElementById("selected-level-badge"),
  soundLabel: document.getElementById("btn-sound-label"),
  soundBtn: document.getElementById("btn-sound"),
  thermalBar: document.getElementById("thermal-bar"),
  tempValue: document.getElementById("hud-temp"),
  bendValue: document.getElementById("hud-bend"),
  tempSlider: document.getElementById("temp-slider"),
  thermalStatus: document.getElementById("hud-thermal-status"),
  calFill: document.getElementById("hud-cal-fill"),
  calLabel: document.getElementById("hud-cal-label"),
  alertOverheat: document.getElementById("alert-overheat"),
  alertCalibrated: document.getElementById("alert-calibrated"),
  batCu: document.getElementById("hud-bat-cu"),
  batFe: document.getElementById("hud-bat-fe"),
  dashStatus: document.getElementById("hud-dash-status"),
};

const game = new Game(canvas, ui);
game.startIdleLoop();

const levelsGrid = document.getElementById("levels-grid");

function renderLevels() {
  levelsGrid.innerHTML = "";
  LEVELS.forEach((level, idx) => {
    const isLocked = idx > game.unlockedLevel;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.disabled = isLocked;
    btn.className = `level-card${idx === game.selectedLevelIndex ? " active" : ""}${isLocked ? " locked" : ""}`;
    btn.innerHTML = `
      <div class="level-card-code">${level.code}${isLocked ? " · LOCKED" : ""}</div>
      <div class="level-card-name">${level.name}</div>
      <div class="level-card-desc">${level.desc}</div>
    `;
    if (!isLocked) {
      btn.addEventListener("click", () => {
        game.sound.playClick();
        game.setLevel(idx);
        renderLevels();
        ui.levels.classList.add("hidden");
        ui.menu.classList.remove("hidden");
      });
    }
    levelsGrid.appendChild(btn);
  });
}

function updateLevelBadge() {
  const lvl = LEVELS[game.selectedLevelIndex];
  ui.selectedLevelBadge.textContent = `ACTIVE: ${lvl.code} — ${lvl.name}`;
}

renderLevels();
updateLevelBadge();

document.getElementById("btn-start").addEventListener("click", () => {
  ui.levels.classList.add("hidden");
  ui.instructions.classList.add("hidden");
  game.start();
});

document.getElementById("btn-levels").addEventListener("click", () => {
  game.sound.playClick();
  renderLevels();
  ui.menu.classList.add("hidden");
  ui.levels.classList.remove("hidden");
});

document.getElementById("btn-levels-back").addEventListener("click", () => {
  game.sound.playClick();
  ui.levels.classList.add("hidden");
  ui.menu.classList.remove("hidden");
});

document.getElementById("btn-instructions").addEventListener("click", () => {
  game.sound.playClick();
  ui.menu.classList.add("hidden");
  ui.instructions.classList.remove("hidden");
});

document.getElementById("btn-instructions-back").addEventListener("click", () => {
  game.sound.playClick();
  ui.instructions.classList.add("hidden");
  ui.menu.classList.remove("hidden");
});

ui.soundBtn.addEventListener("click", () => {
  const on = game.sound.toggle();
  ui.soundLabel.textContent = on ? "SOUND: ON" : "SOUND: OFF";
  ui.soundBtn.setAttribute("aria-pressed", String(on));
});

document.getElementById("btn-pause").addEventListener("click", () => {
  game.sound.playClick();
  game.pause();
});
document.getElementById("btn-resume").addEventListener("click", () => {
  game.sound.playClick();
  game.resume();
});
document.getElementById("btn-restart-pause").addEventListener("click", () => {
  game.sound.playClick();
  game.start();
});
document.getElementById("btn-restart").addEventListener("click", () => {
  game.sound.playClick();
  game.start();
});
document.getElementById("btn-restart-win").addEventListener("click", () => {
  game.sound.playClick();
  game.start();
});
document.getElementById("btn-next-level").addEventListener("click", () => {
  const nextIdx = Math.min(LEVELS.length - 1, game.selectedLevelIndex + 1);
  game.setLevel(nextIdx);
  renderLevels();
  game.start();
});

ui.tempSlider.addEventListener("input", (e) => {
  game.strips.setTemperature(Number(e.target.value));
  game._syncHUD();
});

document.getElementById("btn-temp-down").addEventListener("click", () => {
  game.sound.playClick();
  game.strips.adjustTemperature(-15);
  game._syncHUD();
});

document.getElementById("btn-temp-up").addEventListener("click", () => {
  game.sound.playClick();
  game.strips.adjustTemperature(15);
  game._syncHUD();
});
