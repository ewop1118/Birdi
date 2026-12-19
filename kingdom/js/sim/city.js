/* Sovereign · sim/city.js
   Every settlement has a tile grid (its town plan). Buildings sit on tiles; a building only works
   when it touches a road. Coast tiles hold harbours, docks, shipyards and fishing villages; river
   tiles need a bridge for a road to cross. Defences (walls, towers, gatehouse) stand on the
   perimeter. This module answers "what can be built where" and "what do the buildings add up to". */
import { BUILDINGS } from "../data/defs.js";
import { RNG } from "../core/util.js";
import { G, K } from "./state.js";
import { heightAt } from "../world/worldgen.js";

export const T_LAND = 0, T_WATER = 1, T_RIVER = 2;
const PERIM = new Set(["walls", "tower", "gatehouse"]);
export const isPerimeter = (t) => PERIM.has(t);

const gridCache = new Map();
/* Size of one town-plan tile in world cells (the renderers draw towns at this scale). */
export const TOWN_TILE = 0.28;
/* Is the world wet (sea or lake) at this point? Points are in world units, where cell (x, y)
   spans [x, x+1). Uses the same height data the terrain is drawn from. */
export function worldWet(w, wx, wz) {
  if (!w || !w.h) return false;
  if (heightAt(w, wx - 0.5, wz - 0.5) < 0.0) return true;
  const cx = Math.floor(wx), cz = Math.floor(wz);
  if (cx < 0 || cz < 0 || cx >= w.W || cz >= w.H) return true;
  return !!(w.lake && w.lake[cz * w.W + cx]);
}
/* The town plan. Its water is read from the real world: wherever the sea or a lake reaches into
   the town's footprint the tiles are water, so nothing is ever built on them. A coastal town whose
   shore lies just beyond its plan gets a dug harbour basin on the side facing the sea, which the
   map carves into the land and joins to open water. */
export function grid(st) {
  let g = gridCache.get(st.id);
  if (g && g.seed === G.s.seed && g.w === G.world) return g;
  const size = st.plan || (st.type === "city" ? 16 : 12); // a town raised to a city keeps its plan
  const tiles = new Uint8Array(size * size);
  const rng = new RNG(G.s.seed * 31 + st.id * 977);
  const w = G.world, half = size / 2;
  const wpos = (x, y) => [st.x + 0.5 + (x - half + 0.5) * TOWN_TILE, st.y + 0.5 + (y - half + 0.5) * TOWN_TILE];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const [wx, wz] = wpos(x, y); if (worldWet(w, wx, wz)) tiles[y * size + x] = T_WATER; }
  // keep only water that reaches the edge of the plan (a puddle-sized dip inside town is dry land)
  const seen = new Uint8Array(size * size), stack = [];
  for (let k = 0; k < size; k++) for (const [x, y] of [[k, 0], [k, size - 1], [0, k], [size - 1, k]]) { const i = y * size + x; if (tiles[i] === T_WATER && !seen[i]) { seen[i] = 1; stack.push(i); } }
  while (stack.length) { const i = stack.pop(), x = i % size, y = (i / size) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue; const j = ny * size + nx; if (tiles[j] === T_WATER && !seen[j]) { seen[j] = 1; stack.push(j); } } }
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === T_WATER && !seen[i]) tiles[i] = T_LAND;
  // the side the sea lies on: from the water in the plan, or else from the dock
  let waterDir = null, dug = null;
  const shoreTiles = () => { let n = 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (tiles[y * size + x] === T_LAND && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < size && ny < size && tiles[ny * size + nx] === T_WATER; })) n++; return n; };
  let sx = 0, sy = 0, sn = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (tiles[y * size + x] === T_WATER) { sx += x - half + 0.5; sy += y - half + 0.5; sn++; }
  if (sn) waterDir = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? "E" : "W") : (sy > 0 ? "S" : "N");
  else if (st.coastal && st.dock) { const dx = st.dock.x - st.x, dy = st.dock.y - st.y; waterDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "E" : "W") : (dy > 0 ? "S" : "N"); }
  let riverAxis = null;
  if (st.onRiver) {
    // a river crosses the town plan, flowing towards the coast if there is one
    riverAxis = waterDir === "E" || waterDir === "W" ? "H" : "V";
    const off = Math.floor(size / 2) + rng.int(2, 3) * (rng.chance(0.5) ? 1 : -1);
    for (let k = 0; k < size; k++) {
      const wig = Math.round(Math.sin(k * 0.5 + st.id) * 1.2);
      const x = riverAxis === "V" ? off + wig : k, y = riverAxis === "V" ? k : off + wig;
      if (x >= 0 && y >= 0 && x < size && y < size && tiles[y * size + x] === T_LAND) tiles[y * size + x] = T_RIVER;
    }
  }
  if (st.coastal && waterDir && shoreTiles() < 4) {
    // a harbour basin dug from the edge of the plan towards the sea
    dug = [];
    const along = waterDir === "N" || waterDir === "S";
    for (let k = 3; k < size - 3; k++) for (let d = 0; d < 3; d++) {
      const x = along ? k : waterDir === "E" ? size - 1 - d : d, y = along ? (waterDir === "S" ? size - 1 - d : d) : k;
      const i = y * size + x;
      if (tiles[i] !== T_WATER) { tiles[i] = T_WATER; dug.push(i); }
    }
  }
  // the plaza: the land tile nearest the centre that has dry ground all round it
  let cx = size >> 1, cy = size >> 1;
  const dryAround = (x, y) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (tiles[(y + b) * size + x + a] !== T_LAND) return false; return true; };
  let found = false;
  for (const strict of [true, false]) {
    outer: for (let r = 0; r < size; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = (size >> 1) + dx, y = (size >> 1) + dy;
      if (x >= 1 && y >= 1 && x < size - 1 && y < size - 1 && tiles[y * size + x] === T_LAND && (!strict || dryAround(x, y))) { cx = x; cy = y; found = true; break outer; }
    }
    if (found) break;
  }
  g = { seed: G.s.seed, w: G.world, size, tiles, waterDir, riverAxis, cx, cy, dug };
  gridCache.set(st.id, g);
  return g;
}
export function clearGridCache() { gridCache.clear(); }

export function tileAt(st, x, y) {
  const g = grid(st);
  if (x < 0 || y < 0 || x >= g.size || y >= g.size) return -1;
  return g.tiles[y * g.size + x];
}
export function occupant(st, x, y) {
  const g = grid(st);
  if (x === g.cx && y === g.cy) return { t: "plaza" };
  for (const b of st.b) {
    if (b.x < 0) continue;
    const sz = BUILDINGS[b.t].size || 1;
    if (x >= b.x && y >= b.y && x < b.x + sz && y < b.y + sz) return b;
  }
  return null;
}
export function nearCoast(st, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (tileAt(st, x + dx, y + dy) === T_WATER) return true;
  return false;
}
/* Which tiles of a town are finished road (or the plaza): worked out once a day per town rather
   than for every building's every neighbour (the old way cost most of the simulation's time). */
const roadCache = new Map();
export function invalidateRoads(st) { roadCache.delete(st.id); }
function roadMask(st) {
  const g = grid(st), key = ((G.s ? G.s.day : 0) * 4096 + st.b.length) * 64 + g.size;
  const c = roadCache.get(st.id);
  if (c && c.key === key) return c;
  const S = g.size, mask = new Uint8Array(S * S);
  for (const b of st.b) {
    if (b.x < 0 || b.prog || !BUILDINGS[b.t] || !BUILDINGS[b.t].isRoad) continue;
    const sz = BUILDINGS[b.t].size || 1;
    for (let y = b.y; y < b.y + sz && y < S; y++) for (let x = b.x; x < b.x + sz && x < S; x++) mask[y * S + x] = 1;
  }
  mask[g.cy * S + g.cx] = 1;
  const out = { key, mask, S };
  roadCache.set(st.id, out);
  return out;
}
export function connected(st, b) {
  if (b.x < 0) return true;
  const sz = BUILDINGS[b.t].size || 1;
  if (BUILDINGS[b.t].isRoad) return true;
  const { mask, S } = roadMask(st);
  for (let y = b.y - 1; y <= b.y + sz; y++) for (let x = b.x - 1; x <= b.x + sz; x++) {
    const edge = (x === b.x - 1 || x === b.x + sz) !== (y === b.y - 1 || y === b.y + sz);
    if (edge && x >= 0 && y >= 0 && x < S && y < S && mask[y * S + x]) return true;
  }
  return false;
}

/* Can building type t be placed at (x, y)? Returns null if fine, or the reason it can't. */
export function placeError(st, t, x, y) {
  const d = BUILDINGS[t];
  if (!d) return "Unknown building";
  if (d.capitalOnly && K(st.owner).capital !== st.id) return "Only in your capital";
  if (d.capitalOnly && !["king", "emperor"].includes(K(st.owner).rank)) return "Only a crowned ruler can build a palace";
  if (isPerimeter(t)) return null;
  const sz = d.size || 1, g = grid(st);
  for (let yy = y; yy < y + sz; yy++) for (let xx = x; xx < x + sz; xx++) {
    const tt = tileAt(st, xx, yy);
    if (tt < 0) return "Outside the town";
    if (occupant(st, xx, yy)) return "Tile taken";
    if (d.river) { if (tt !== T_RIVER) return "Bridges go on the river"; }
    else if (tt === T_RIVER) return "Needs a bridge: that's the river";
    else if (tt === T_WATER) return "That's water";
  }
  if (d.coast && !nearCoast(st, x, y)) return "Must be on the shore";
  if (d.isRoad || d.river) return null;
  if (x === g.cx && y === g.cy) return "That's the town square";
  return null;
}

/* Completed levels of a building type that touch a road. */
export function bcount(st, t) {
  let n = 0;
  for (const b of st.b) if (b.t === t && !b.prog && connected(st, b)) n += b.lvl;
  return n;
}
export const has = (st, t) => bcount(st, t) > 0;
export function hasDeposit(st, d) { return st.deposits.includes(d); }

export function wallLevel(st) { return Math.min(4, bcount(st, "walls") + bcount(st, "keep") + (st.type === "castle" ? 1 : 0)); }
export function housing(st) {
  const base = st.type === "city" ? 1800 : st.type === "castle" ? 350 : 450;
  return base + bcount(st, "house") * BUILDINGS.house.housing;
}
export function storage(st) { return 400 + (st.type === "city" ? 600 : 0) + bcount(st, "warehouse") * BUILDINGS.warehouse.storage; }
export function garrisonCap(st) { return (st.type === "city" ? 600 : st.type === "castle" ? 450 : 150) + bcount(st, "keep") * 150 + bcount(st, "barracks") * 100; }

export function unlocks(st) {
  const u = new Set();
  for (const b of st.b) {
    if (b.prog || !connected(st, b)) continue;
    const d = BUILDINGS[b.t];
    if (d.unlocks) u.add(d.unlocks);
  }
  if (st.type === "castle") u.add("infantry");
  return u;
}

/* Find a free tile for building t (used by the AI and the "auto-place" button). */
export function autoSpot(st, t) {
  const g = grid(st), d = BUILDINGS[t];
  if (isPerimeter(t)) return { x: -1, y: -1 };
  let best = null, bd = 1e9;
  for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) {
    if (placeError(st, t, x, y)) continue;
    const fake = { t, x, y, lvl: 1 };
    if (!d.isRoad && !connected(st, fake)) continue;
    let dd = Math.hypot(x - g.cx, y - g.cy);
    if (t === "farm" || t === "pasture" || t === "lumber" || t === "quarry" || t === "mine") dd = -dd; // fields on the outskirts
    if (dd < bd) { bd = dd; best = { x, y }; }
  }
  if (best || d.isRoad) return best;
  // no spot next to a road: lay a road towards the nearest free tile first
  for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) {
    if (placeError(st, "road", x, y)) continue;
    if (!connected(st, { t: "house", x, y, lvl: 1 })) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!placeError(st, t, x + dx, y + dy)) return { x: x + dx, y: y + dy, road: { x, y } };
    }
  }
  return null;
}

/* Post-generation check of a town plan, also run on every load: a building standing on water,
   on the river without being a bridge, on the town square or off the plan is moved to the nearest
   valid spot (roads and bridges are simply lifted). Returns how many were moved. Saves made before
   town plans followed the real coastline are repaired this way. */
export function repairTown(st) {
  const g = grid(st);
  let moved = 0;
  const bad = (b) => {
    const d = BUILDINGS[b.t];
    if (!d || isPerimeter(b.t) || b.x < 0) return false;
    const sz = d.size || 1;
    for (let y = b.y; y < b.y + sz; y++) for (let x = b.x; x < b.x + sz; x++) {
      const t = tileAt(st, x, y);
      if (t < 0 || t === T_WATER || (t === T_RIVER) !== !!d.river) return true;
      if (!d.isRoad && !d.river && x === g.cx && y === g.cy) return true;
    }
    return false;
  };
  for (const b of [...st.b]) {
    if (!bad(b)) continue;
    moved++;
    const i = st.b.indexOf(b);
    st.b.splice(i, 1);
    const d = BUILDINGS[b.t];
    if (d.isRoad || d.river) continue;
    const spot = autoSpot(st, b.t);
    if (spot && spot.road) st.b.push({ t: "road", x: spot.road.x, y: spot.road.y, lvl: 1, prog: 0 });
    // with nowhere left on the plan, the building stands out in the fields beyond it
    if (spot) { b.x = spot.x; b.y = spot.y; } else { b.x = -1; b.y = -1; }
    st.b.push(b);
  }
  return moved;
}

/* Initial town plan: roads in a cross from the plaza, then buildings around them. */
export function seedTown(st, list) {
  const g = grid(st);
  st.b = [];
  const lay = (x, y) => { if (!placeError(st, "road", x, y)) st.b.push({ t: "road", x, y, lvl: 1, prog: 0 }); else if (tileAt(st, x, y) === T_RIVER && !occupant(st, x, y)) st.b.push({ t: "bridge", x, y, lvl: 1, prog: 0 }); };
  const arm = st.type === "city" ? 6 : 4;
  for (let k = 1; k <= arm; k++) { lay(g.cx + k, g.cy); lay(g.cx - k, g.cy); lay(g.cx, g.cy + k); lay(g.cx, g.cy - k); }
  if (st.type === "city") for (let k = -3; k <= 3; k++) { lay(g.cx + k, g.cy + 3); lay(g.cx + k, g.cy - 3); lay(g.cx + 3, g.cy + k); lay(g.cx - 3, g.cy + k); }
  for (const [t, lvl] of list) {
    const spot = autoSpot(st, t);
    if (!spot) continue;
    if (spot.road) st.b.push({ t: "road", x: spot.road.x, y: spot.road.y, lvl: 1, prog: 0 });
    st.b.push({ t, x: spot.x, y: spot.y, lvl, prog: 0 });
  }
}

/* What a settlement lives by, read from what it has built: the sea, the earth, the sword or the
   market. The capital of a realm outranks them all. Drives the props that tell its story. */
export function townCharacter(st, capital = false) {
  const lv = (t) => st.b.reduce((a, b) => a + (b.t === t && !b.prog ? b.lvl : 0), 0);
  const score = {
    fishing: lv("fishery") * 2 + lv("docks") + lv("harbor") * 0.5 + (st.coastal ? 0.5 : 0),
    mining: lv("mine") * 2 + lv("quarry") * 1.6 + lv("foundry") + lv("blacksmith") * 0.4,
    military: lv("barracks") * 2 + lv("range") * 1.5 + lv("stable") + lv("keep") * 0.8 + (st.type === "castle" ? 1.5 : 0),
    trade: lv("market") * 1.4 + lv("guild") * 2 + lv("warehouse") + lv("harbor") * 0.6 + lv("workshop") * 0.6,
    farming: lv("farm") * 0.8 + lv("pasture") + lv("mill") + 0.6,
  };
  let best = "farming";
  for (const k in score) if (score[k] > score[best]) best = k;
  return capital ? "capital:" + best : best;
}
