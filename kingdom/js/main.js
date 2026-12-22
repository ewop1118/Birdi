/* Sovereign · main.js
   Boot, title screen, the game loop and the hand-off between the world map, the city view and the
   battle view. The simulation lives in sim/, the 3D in render/, the interface in ui/. */
import { monthlyFeats } from "./sim/feats.js";
import { G, PK, on, ST } from "./sim/state.js";
import { newGame } from "./sim/newgame.js";
import { tick } from "./sim/sim.js";
import { save, load, listSaves, getPref, setPref } from "./sim/save.js";
import { World3D } from "./render/world3d.js";
import { initTips, toast } from "./ui/dom.js";
import { showTitle } from "./ui/title.js";
import { Hud } from "./ui/hud.js";
import { detectQuality, PROFILES } from "./render/quality.js";
import { updateAudio, audio } from "./core/audio.js";

export const app = {
  world3d: null, hud: null, speed: 0, lastSpeed: 1, acc: 0, mode: "title", cityView: null, battleView: null,
  prefs: { quality: getPref("quality", null), fpsCap: getPref("fpsCap", 0), showFps: getPref("showFps", false), dayLength: getPref("dayLength", 360), autosave: getPref("autosave", 1), labels: getPref("labels", true) },
};
window.__sov = app; window.__G = G; // handy for debugging and automated screenshots
// graphics: first visit picks a profile from the device; the player can change it any time
app.detected = detectQuality();
{ const forced = new URLSearchParams(location.search).get("gfx"); if (PROFILES[forced]) app.prefs.quality = forced; }
if (!PROFILES[app.prefs.quality]) { app.prefs.quality = app.detected.id; setPref("quality", app.prefs.quality); }
app.setQuality = (id) => {
  if (!PROFILES[id]) return;
  app.prefs.quality = id; setPref("quality", id);
  app.world3d?.setQuality(id);
  app.cityView?.setQuality?.(id);
  app.battleView?.setQuality?.(id);
};
app.setFpsCap = (v) => { app.prefs.fpsCap = v; setPref("fpsCap", v); };
app.setShowFps = (v) => { app.prefs.showFps = v; setPref("showFps", v); fpsEl.style.display = v ? "" : "none"; };
const fpsEl = document.createElement("div");
fpsEl.className = "fps-meter";
fpsEl.style.display = app.prefs.showFps ? "" : "none";
document.body.appendChild(fpsEl);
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
  app.world3d.gov.enabled = getPref("dynRes", true);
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
  monthlyFeats(); // what the house starts with is marked as held (silently), so the ladders read true from day one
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
let last = performance.now(), fpsN = 0, lastInput = performance.now();
for (const ev of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true });
/* How often to draw. Normally every display frame (or 30 fps with the battery saver). When the
   map is paused and nobody has touched anything for a few seconds, only the water and flags are
   moving, so drop to ~20 fps; the title screen's slow camera orbit runs at 30. */
let idle = false;
function frameBudget(now) {
  let cap = app.prefs.fpsCap || 0;
  const w = app.world3d;
  idle = app.mode === "title" || (app.mode === "map" && app.speed === 0 && now - lastInput > 4000 && !!w && w.settled());
  if (app.mode === "title") cap = cap ? Math.min(cap, 30) : 30;
  else if (idle) cap = 20;
  return cap ? 1000 / cap - 4 : 0;
}
function loop(now) {
  requestAnimationFrame(loop);
  const budget = frameBudget(now);
  if (now - last < budget) return;
  const dt = Math.min(250, now - last);
  last = now;
  const t0 = performance.now();
  frameWork(dt);
  // main-thread cost of a frame (simulation + scene updates + issuing draw calls), smoothed
  app._perf = (app._perf || 0) * 0.92 + (performance.now() - t0) * 0.08;
  const gov = app.world3d?.gov;
  if (gov) {
    // judge speed against the frame rate we are aiming for; idle throttling is not slowness
    if (!idle) gov.tick(dt, app.prefs.fpsCap || 60);
    if (gov.slow >= 4 && !app._suggested && app.prefs.quality !== "low" && app.mode !== "title") {
      app._suggested = true;
      const lower = app.prefs.quality === "high" ? "medium" : "low";
      toast(`The game is running slowly on this device. Click here to switch to ${PROFILES[lower].label} graphics${lower === "low" ? " (Chromebook mode)" : ""}.`, "info", () => app.setQuality(lower));
    }
    if (app.prefs.showFps && ++fpsN % 20 === 0) {
      const info = app.world3d.renderer.info.render;
      fpsEl.textContent = `${Math.round(gov.fps)} fps · ${gov.pct}% res · ${PROFILES[app.prefs.quality].label} · ${(info.triangles / 1000).toFixed(0)}k tris · ${info.calls} draws · cpu ${app._perf.toFixed(1)} ms`;
    }
  }
}
function frameWork(dt) {
  audio.scene.mode = app.mode;
  if (app.mode === "battle") { audio.scene.town = null; audio.scene.war = 1; audio.scene.height = 30; }
  updateAudio(dt / 1000);
  if (app.mode === "map" && G.s && !G.s.gameOver) {
    // the event director paces decisions in real time too, and holds them while a dialog is open
    G.realNow = performance.now(); G.uiBusy = !!(app.hud && app.hud.modalOpen);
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
  { const st = ST(sid), sc = audio.scene; sc.town = st.type === "village" ? "village" : st.type === "castle" ? "castle" : "city"; sc.near = 0; sc.size = Math.min(1, 0.25 + st.pop / 5000); sc.coastal = st.coastal ? 1 : 0; sc.height = 15; sc.fest = (G.s.fests || []).some((f) => f.sid === sid && f.rich) ? 1 : 0; }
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
on((what, data) => { if (app.hud) app.hud.onSim(what, data); });

boot().catch((e) => { console.error(e); bootMsg("Something went wrong: " + e.message); });
