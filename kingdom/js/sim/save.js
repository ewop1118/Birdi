/* Sovereign · sim/save.js
   Save and load. The world's geography is rebuilt from its seed; only the living state is stored
   (in localStorage, one key per slot, plus a small index for the load screen). */
import { G } from "./state.js";
import { RNG, getUid, setUid } from "../core/util.js";
import { generateWorld } from "../world/worldgen.js";
import { clearGridCache } from "./city.js";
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
  G.world = generateWorld(s.seed, s.layout);
  G.s = s;
  G.rng = new RNG(1);
  G.rng.s = s.rngState;
  setUid(s.uid || 1);
  clearGridCache();
  // saves from before exploration existed get their sites and a fresh map of what is known
  ensureAdventure();
  initExplore(!s.exploredPack);
  return null;
}
export function removeSave(slot) {
  store.removeItem(PREFIX + "slot:" + slot);
  store.setItem(PREFIX + "index", JSON.stringify(listSaves().filter((x) => x.slot !== slot)));
}
export function getPref(k, d) { try { const v = store.getItem(PREFIX + "pref:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } }
export function setPref(k, v) { store.setItem(PREFIX + "pref:" + k, JSON.stringify(v)); }
