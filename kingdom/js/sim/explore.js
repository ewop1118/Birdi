/* Sovereign · sim/explore.js
   What the player has explored. Every cell of the world is either known or not: your own lands,
   whatever your armies, fleets, scouts and allies have seen, and what you learn from maps bought
   in taverns or traded by envoys. Unknown land is drawn as an old parchment map, its towns and
   sites hidden until someone goes there. Settlements and sites found for the first time are
   announced. */
import { G, K, ST, ctrl, notify, emit } from "./state.js";
import { W, H, idx } from "../world/worldgen.js";
import { eyes } from "./military.js";

/* the live bitmap (one byte per cell) lives outside the save state; the save stores it packed */
export function explored() { return G.explored; }
export const isExplored = (x, y) => {
  const e = G.explored;
  if (!e) return true;
  const cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
  return e[idx(cx, cy)] === 1;
};
export const knownSettlement = (st) => !G.explored || st.owner === G.s.player.kid || st.known === true;

export function initExplore(fresh = true) {
  const s = G.s;
  G.explored = new Uint8Array(W * H);
  if (!fresh && s.exploredPack) unpack(s.exploredPack, G.explored);
  else {
    // what a ruler knows at the start: their own lands and the country around them, and the
    // seats of the realms they have heard of
    const kid = s.player.kid;
    for (const st of s.settlements) if (st.owner === kid || ctrl(st) === kid) reveal(st.x, st.y, 15, true);
    const k = K(kid);
    if (k.overlord != null) for (const st of s.settlements) if (st.owner === k.overlord) reveal(st.x, st.y, 6, true);
    for (const a of s.armies) if (a.kingdom === kid) reveal(a.x, a.y, 14, true);
    for (const f of s.fleets) if (f.kingdom === kid) reveal(f.x, f.y, 14, true);
    for (const st of s.settlements) if (K(st.owner)?.capital === st.id && !K(st.owner).minor) reveal(st.x, st.y, 2.5, true);
    s.discovered = s.discovered || 0;
  }
  syncKnown(true);
  G.exploreDirty = true;
}

/* Reveal a disc of cells. Returns how many cells were new. */
export function reveal(x, y, r, silent = false) {
  const e = G.explored;
  if (!e) return 0;
  let n = 0;
  const r2 = r * r, x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const dx = cx + 0.5 - x, dy = cy + 0.5 - y;
    if (dx * dx + dy * dy > r2) continue;
    const i = cy * W + cx;
    if (!e[i]) { e[i] = 1; n++; }
  }
  if (n) { G.exploreDirty = true; if (!silent) G.exploreNew = true; }
  return n;
}

/* Daily: whatever the player's eyes see becomes known. */
export function dailyExplore() {
  if (!G.explored) return;
  const kid = G.s.player.kid;
  for (const [x, y, r] of eyes(kid)) reveal(x, y, r + 1);
  if (G.exploreNew) { G.exploreNew = false; syncKnown(false); }
}

/* Mark settlements and sites inside explored land as known, announcing new ones. */
export function syncKnown(silent) {
  const s = G.s;
  for (const st of s.settlements) {
    if (st.known) continue;
    if (isExplored(st.x + 0.5, st.y + 0.5) || st.owner === s.player.kid) {
      st.known = true;
      if (!silent) {
        s.discovered = (s.discovered || 0) + 1;
        notify(`${{ city: `Smoke and spires on the horizon: your scouts have found ${st.name}`, castle: `A castle on the skyline: your scouts have found ${st.name}`, village: `Your scouts come upon ${st.name}, a village`}[st.type] || `Discovered ${st.name}`}, held by ${K(ctrl(st)).name}.`, "discover", { sid: st.id });
      }
    }
  }
  for (const p of s.pois || []) {
    if (p.found || p.hidden) continue;
    if (isExplored(p.x, p.y)) {
      p.found = true;
      if (!silent) {
        s.discovered = (s.discovered || 0) + 1;
        notify(`Discovered: ${p.name}.`, "discover", { poi: p.id });
      }
    }
  }
  emit("explore");
}

/* Reveal the land around a place (a bought map, an envoy's charts). */
export function revealRegion(x, y, r) { const n = reveal(x, y, r); syncKnown(false); return n; }
export function exploredShare() { const e = G.explored; if (!e) return 1; let n = 0, land = 0; for (let i = 0; i < e.length; i++) if (G.world.h[i] > 0) { land++; if (e[i]) n++; } return land ? n / land : 1; }

/* ---- packing for the save: run lengths of 0/1 cells as base-36 numbers ---- */
export function packExplored() {
  const e = G.explored;
  if (!e) return null;
  const out = [];
  let cur = 0, run = 0;
  for (let i = 0; i < e.length; i++) {
    if (e[i] === cur) run++;
    else { out.push(run.toString(36)); cur = e[i]; run = 1; }
  }
  out.push(run.toString(36));
  return out.join(",");
}
function unpack(str, e) {
  let i = 0, cur = 0;
  for (const p of str.split(",")) { const n = parseInt(p, 36) || 0; if (cur) e.fill(1, i, Math.min(e.length, i + n)); i += n; cur ^= 1; }
}
export { ST };
