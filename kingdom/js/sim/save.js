/* Sovereign · sim/save.js
   Save and load. The world's geography is rebuilt from its seed; only the living state is stored
   (in localStorage, one key per slot, plus a small index for the load screen). */
import { G } from "./state.js";
import { RNG, getUid, setUid } from "../core/util.js";
import { generateWorld } from "../world/worldgen.js";
import { clearGridCache, repairTown } from "./city.js";
import { ensureAdventure } from "./poi.js";
import { initExplore, packExplored } from "./explore.js";

const PREFIX = "sovereign:v1:";
const store = (() => { try { const t = "__t"; localStorage.setItem(t, t); localStorage.removeItem(t); return localStorage; } catch { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; } })();

export function listSaves() {
  try { return JSON.parse(store.getItem(PREFIX + "index") || "[]"); } catch { return []; }
}
export function save(slot = "auto") {
  const s = G.s;
  s.rngState = G.rng.s;
  s.uid = getUid();
  s.exploredPack = packExplored();
  const json = JSON.stringify(s);
  try { store.setItem(PREFIX + "slot:" + slot, json); }
  catch (e) { return "Not enough browser storage to save (" + Math.round(json.length / 1024) + " KB)"; }
  const k = s.kingdoms[s.player.kid];
  const ruler = s.chars[k.ruler];
  const idx = listSaves().filter((x) => x.slot !== slot);
  idx.unshift({ slot, name: k.name, ruler: ruler.name + " " + (ruler.dynasty || ""), day: s.day, saved: Date.now(), size: json.length });
  store.setItem(PREFIX + "index", JSON.stringify(idx.slice(0, 12)));
  return null;
}
export function load(slot) {
  const raw = store.getItem(PREFIX + "slot:" + slot);
  if (!raw) return "No save in that slot";
  const s = JSON.parse(raw);
  G.world = generateWorld(s.seed, s.layout, { version: s.genV || 1 });
  G.s = s;
  G.rng = new RNG(1);
  G.rng.s = s.rngState;
  setUid(s.uid || 1);
  clearGridCache();
  for (const st of s.settlements) repairTown(st);
  // saves from before exploration existed get their sites and a fresh map of what is known
  ensureAdventure();
  initExplore(!s.exploredPack);
  dryLand();
  return null;
}
export function removeSave(slot) {
  store.removeItem(PREFIX + "slot:" + slot);
  store.setItem(PREFIX + "index", JSON.stringify(listSaves().filter((x) => x.slot !== slot)));
}
export function getPref(k, d) { try { const v = store.getItem(PREFIX + "pref:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } }
export function setPref(k, v) { store.setItem(PREFIX + "pref:" + k, JSON.stringify(v)); }

/* Saves made before lakes were dug may have an army, caravan or site standing in what is now a
   lake: move each to the nearest dry cell. */
function dryLand() {
  const w = G.world, s = G.s;
  const wet = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y); return cx < 0 || cy < 0 || cx >= w.W || cy >= w.H || w.h[cy * w.W + cx] <= 0; };
  const fix = (o) => {
    if (!wet(o.x, o.y)) return false;
    for (let r = 1; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = Math.floor(o.x) + dx, y = Math.floor(o.y) + dy;
      if (!wet(x, y) && !w.ocean[y * w.W + x]) { o.x = x + 0.5; o.y = y + 0.5; return true; }
    }
    return false;
  };
  for (const a of s.armies) if (a.fleet == null && fix(a)) { a.path = null; a.pathI = 0; a.moving = false; }
  for (const c of s.caravans || []) if (fix(c)) c.pathI = c.path ? c.path.length : 0;
  for (const p of s.pois || []) if (p.type !== "fishing") fix(p);
}
