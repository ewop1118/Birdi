/* Sovereign · main.js
   Boot, title screen, the game loop and the hand-off between the world map, the city view and the
   battle view. The simulation lives in sim/, the 3D in render/, the interface in ui/. */
import { G, PK, on, ST } from "./sim/state.js";
import { newGame } from "./sim/newgame.js";
import { tick } from "./sim/sim.js";
import { save, load, listSaves, getPref, setPref } from "./sim/save.js";
import { World3D } from "./render/world3d.js";
import { initTips, toast } from "./ui/dom.js";
import { showTitle } from "./ui/title.js";
import { Hud } from "./ui/hud.js";

export const app = {
  world3d: null, hud: null, speed: 0, lastSpeed: 1, acc: 0, mode: "title", cityView: null, battleView: null,
  prefs: { quality: getPref("quality", "high"), dayLength: getPref("dayLength", 360), autosave: getPref("autosave", 1), labels: getPref("labels", true) },
};
window.__sov = app; window.__G = G; // handy for debugging and automated screenshots
const MS_PER_DAY = [Infinity, 1400, 650, 260, 90];

function bootMsg(t) { const el = document.getElementById("bootMsg"); if (el) el.textContent = t; }
function hideBoot() { const b = document.getElementById("boot"); if (b) { b.classList.add("out"); setTimeout(() => b.remove(), 700); } }

async function boot() {
  initTips();
  try {
    const test = document.createElement("canvas").getContext("webgl2");
    if (!test) throw new Error("no webgl2");
  } catch {
    bootMsg("Your browser does not support WebGL 2, which Sovereign needs to draw its world.");
    return;
  }
  app.world3d = new World3D(document.getElementById("view"), { quality: app.prefs.quality, dayLength: app.prefs.dayLength, preserve: /shot/.test(location.search) });
  app.world3d.labelsOn = app.prefs.labels;
  requestAnimationFrame(loop);
  const q = new URLSearchParams(location.search);
  if (q.get("quick")) { // ?quick=seed : straight into a game (used for testing and screenshots)
    startGame({ seed: +q.get("quick") || 1234, layout: q.get("layout") || "continents", startType: q.get("start") || "free", ruler: { name: "Aldric", focus: "warrior", dynasty: "Ashford" }, difficulty: "normal" });
    hideBoot();
    return;
  }
  await showTitle(app);
  hideBoot();
}

/* ---------- starting and loading ---------- */
export function startGame(opts) {
  newGame(opts);
  enterGame();
  const k = PK();
  toast(`Long live ${k.name}!`, "good");
}
export function loadGame(slot) {
  const err = load(slot);
  if (err) { toast(err, "bad"); return false; }
  enterGame();
  toast("Game loaded.", "good");
  return true;
}
function enterGame() {
  app.mode = "map";
  app.world3d.buildWorld();
  const k = PK();
  const focus = k.capital != null ? ST(k.capital) : G.s.armies.find((a) => a.kingdom === k.id) || G.s.fleets.find((f) => f.kingdom === k.id);
  if (focus) app.world3d.jumpTo(focus.x + (focus.dock !== undefined ? 0.5 : 0), focus.y + (focus.dock !== undefined ? 0.5 : 0), 26);
  if (app.hud) app.hud.destroy();
  app.hud = new Hud(app);
  app.speed = 0;
  app.hud.refresh();
}
export function setSpeed(v) {
  if (v > 0) app.lastSpeed = v;
  app.speed = v;
  app.acc = 0;
  if (app.hud) app.hud.updateClock();
}
export function togglePause() { setSpeed(app.speed ? 0 : app.lastSpeed || 1); }
export function quickSave() {
  const e = save("quick");
  toast(e || "Saved.", e ? "bad" : "good");
}
export { listSaves, setPref };

/* ---------- the loop ---------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(250, now - last);
  last = now;
  if (app.mode === "map" && G.s && !G.s.gameOver) {
    if (app.speed > 0 && !app.blocked()) {
      app.acc += dt;
      let n = 0;
      while (app.acc >= MS_PER_DAY[app.speed] && n < 4) {
        app.acc -= MS_PER_DAY[app.speed];
        n++;
        if (!tick()) { app.acc = 0; break; }
        if (G.s.day % 90 === 0 && app.prefs.autosave) save("auto");
      }
    } else app.acc = 0;
    if (app.hud) app.hud.frame();
  }
  if (app.mode === "city" && app.cityView) app.cityView.frame(dt / 1000);
  else if (app.mode === "battle" && app.battleView) app.battleView.frame(dt / 1000);
  else if (app.world3d) app.world3d.frame();
}
/* City and battle views (filled in by their modules when loaded). */
app.enterCity = async (sid) => {
  const { CityView } = await import("./city/cityview.js");
  setSpeed(0);
  app.mode = "city";
  app.cityView = new CityView(app, sid, () => { app.cityView = null; app.mode = "map"; app.hud.refresh(); document.querySelector(".city-ui")?.remove(); });
};
app.startBattle = async () => {
  const { BattleView } = await import("./battle/battleview.js");
  app.mode = "battle";
  app.battleView = new BattleView(app, { kind: "field" }, () => { app.battleView = null; app.mode = "map"; app.hud.modalOpen = false; app.hud.refresh(); });
};
app.startAssault = async (sg) => {
  const { BattleView } = await import("./battle/battleview.js");
  setSpeed(0);
  app.mode = "battle";
  app.battleView = new BattleView(app, { kind: "assault", siege: sg.id }, () => { app.battleView = null; app.mode = "map"; app.hud.refresh(); });
};
app.blocked = () => {
  const s = G.s;
  return !s || s.gameOver || s.pendingBattle || s.events.pending.length || (app.hud && app.hud.modalOpen);
};
on((what) => { if (app.hud) app.hud.onSim(what); });

boot().catch((e) => { console.error(e); bootMsg("Something went wrong: " + e.message); });
