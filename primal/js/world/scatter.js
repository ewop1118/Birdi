/* PRIMAL · world/scatter.js
   Where every tree, rock and gatherable grows. Each 48 m cell is generated from the seed on demand, so the island
   holds well over a hundred thousand plants without storing them; only what was taken, felled or burnt is remembered. */
import { RNG, clamp, hash2 } from "../core/util.js";
import { B, HALF, SIZE, DRY } from "./worldgen.js";

export const CS = 48, CN = SIZE / CS;
/** r = trunk radius at scale 1 (0 = you can push through), h = height, wood = logs when felled, hard = chops needed. */
export const TREES = [
  { id: "kapok", name: "Giant kapok", r: 1.5, h: 40, wood: 0 },
  { id: "broad", name: "Canopy tree", r: 0.62, h: 25, wood: 6, hard: 9 },
  { id: "under", name: "Young hardwood", r: 0.24, h: 11, wood: 3, hard: 5 },
  { id: "palm", name: "Palm", r: 0.26, h: 13, wood: 3, hard: 5, fibre: 2 },
  { id: "treefern", name: "Tree fern", r: 0.2, h: 5.5, wood: 1, hard: 3, fibre: 2 },
  { id: "araucaria", name: "Araucaria", r: 0.55, h: 28, wood: 6, hard: 9 },
  { id: "cypress", name: "Swamp cypress", r: 0.7, h: 19, wood: 5, hard: 9 },
  { id: "umbrella", name: "Umbrella tree", r: 0.4, h: 9.5, wood: 4, hard: 7 },
  { id: "cycad", name: "Cycad", r: 0.35, h: 2.6, wood: 0 },
  { id: "fruit", name: "Fig tree", r: 0.3, h: 7.5, wood: 3, hard: 6, fruit: "fig" },
  { id: "snag", name: "Dead tree", r: 0.42, h: 13, wood: 4, hard: 5 },
  { id: "banana", name: "Wild banana", r: 0.14, h: 4.4, wood: 0, fruit: "banana" },
];
export const T = Object.fromEntries(TREES.map((t, i) => [t.id, i]));
export const NODES = [
  { id: "stick", name: "Fallen branches", gives: { wood: [1, 2] }, verb: "Gather wood", days: 1.5 },
  { id: "stone", name: "Loose stones", gives: { stone: [1, 3] }, verb: "Gather stone", days: 3 },
  { id: "flint", name: "Flint outcrop", gives: { flint: [1, 2], stone: [0, 1] }, verb: "Chip flint", days: 4 },
  { id: "fibre", name: "Fibre plant", gives: { fibre: [2, 4] }, verb: "Strip fibre", days: 1.5 },
  { id: "berry", name: "Berry bush", gives: { berry: [3, 6] }, verb: "Pick berries", days: 2, food: 1 },
  { id: "herb", name: "Bitterleaf", gives: { herb: [1, 2] }, verb: "Pick herbs", days: 3 },
  { id: "mushroom", name: "Mushrooms", gives: { mushroom: [1, 3] }, verb: "Pick mushrooms", days: 2, food: 1 },
  { id: "tuber", name: "Wild yam", gives: { tuber: [1, 2] }, verb: "Dig yams", days: 3, food: 1 },
  { id: "reed", name: "Reeds", gives: { reed: [2, 4] }, verb: "Cut reeds", days: 1.5 },
  { id: "clay", name: "Clay bank", gives: { clay: [2, 3] }, verb: "Dig clay", days: 3 },
  { id: "shell", name: "Shellfish", gives: { shellfish: [1, 3] }, verb: "Gather shellfish", days: 1.5, food: 1 },
  { id: "log", name: "Rotting log", gives: { wood: [2, 3], grub: [1, 3] }, verb: "Break apart", days: 3, food: 1 },
  { id: "boulder", name: "Boulder", gives: { stone: [2, 4] }, verb: "Break stone", days: 6, solid: 1 },
];
export const ND = Object.fromEntries(NODES.map((t, i) => [t.id, i]));

const MIX = { // tree weights per biome
  [B.FOREST]: [[T.kapok, 1.1], [T.broad, 5], [T.under, 6], [T.palm, 2], [T.treefern, 3.2], [T.fruit, 0.5], [T.snag, 0.35], [T.banana, 1]],
  [B.DEEP]: [[T.kapok, 2.2], [T.broad, 5.5], [T.under, 5], [T.treefern, 4.4], [T.palm, 0.8], [T.fruit, 0.35], [T.snag, 0.4], [T.banana, 1.2]],
  [B.GRASS]: [[T.umbrella, 5], [T.cycad, 2.4], [T.snag, 0.7], [T.palm, 0.3]],
  [B.SWAMP]: [[T.cypress, 6], [T.treefern, 1.4], [T.snag, 1.6], [T.palm, 0.6]],
  [B.HIGHLAND]: [[T.araucaria, 6], [T.treefern, 1], [T.cycad, 1], [T.under, 1], [T.snag, 0.6]],
  [B.PEAK]: [[T.araucaria, 3], [T.snag, 1]],
  [B.BANK]: [[T.palm, 3], [T.under, 3], [T.treefern, 3], [T.broad, 2], [T.banana, 2.2], [T.fruit, 0.8]],
  [B.BEACH]: [[T.palm, 8], [T.cycad, 1]],
  [B.CLEARING]: [[T.fruit, 1], [T.under, 1], [T.cycad, 0.6]],
  [B.VALLEY]: [[T.broad, 3], [T.fruit, 1.6], [T.treefern, 4], [T.banana, 2], [T.palm, 1], [T.cycad, 1]],
};
const NMIX = {
  [B.FOREST]: [[ND.stick, 5], [ND.stone, 1.6], [ND.fibre, 3], [ND.berry, 2.4], [ND.herb, 1.3], [ND.mushroom, 2], [ND.log, 1.2], [ND.boulder, 1], [ND.tuber, 1]],
  [B.DEEP]: [[ND.stick, 5], [ND.stone, 1], [ND.fibre, 3], [ND.berry, 1.4], [ND.herb, 2], [ND.mushroom, 3.4], [ND.log, 2], [ND.boulder, 1]],
  [B.GRASS]: [[ND.stick, 1.6], [ND.stone, 2], [ND.fibre, 3.4], [ND.berry, 0.9], [ND.tuber, 3], [ND.boulder, 1], [ND.flint, 0.4]],
  [B.SWAMP]: [[ND.reed, 5], [ND.clay, 2.4], [ND.stick, 2], [ND.herb, 1.4], [ND.mushroom, 1.4], [ND.log, 2]],
  [B.HIGHLAND]: [[ND.stone, 5], [ND.flint, 3.4], [ND.boulder, 3], [ND.stick, 2], [ND.herb, 1.6]],
  [B.PEAK]: [[ND.stone, 5], [ND.flint, 4], [ND.boulder, 5]],
  [B.BANK]: [[ND.reed, 4], [ND.clay, 2.6], [ND.stone, 2.4], [ND.fibre, 2], [ND.stick, 2], [ND.berry, 1], [ND.flint, 0.7]],
  [B.BEACH]: [[ND.shell, 3], [ND.stick, 2.4], [ND.stone, 2], [ND.boulder, 0.6]],
  [B.CLEARING]: [[ND.berry, 4], [ND.fibre, 3], [ND.tuber, 2], [ND.herb, 2], [ND.stick, 1.5], [ND.stone, 1.2]],
  [B.VALLEY]: [[ND.berry, 4], [ND.herb, 3], [ND.tuber, 2], [ND.fibre, 2], [ND.flint, 1.6], [ND.stone, 1], [ND.mushroom, 2]],
};
const pickW = (list, u) => { let s = 0; for (const l of list) s += l[1]; u *= s; for (const l of list) { u -= l[1]; if (u <= 0) return l[0]; } return list[0][0]; };

export class Scatter {
  constructor(world) { this.w = world; this.cells = new Map(); this.taken = new Map(); this.burns = []; this.cleared = []; this.version = 0; this.dirty = new Set(); }
  ci(x, z) { return clamp(Math.floor((z + HALF) / CS), 0, CN - 1) * CN + clamp(Math.floor((x + HALF) / CS), 0, CN - 1); }
  /** One cell: { trees:[{id,t,x,y,z,s,r,rad}], nodes:[...] }. Cached; cheap to rebuild. */
  cell(c) {
    let e = this.cells.get(c); if (e) return e;
    const w = this.w, cx = (c % CN) * CS - HALF, cz = Math.floor(c / CN) * CS - HALF, r = new RNG(Math.imul(c + 1, 2654435761) ^ (w.seed * 7919)), trees = [], nodes = [];
    const G = 7, st = CS / G;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = cx + (i + 0.12 + r.next() * 0.76) * st, z = cz + (j + 0.12 + r.next() * 0.76) * st, u = r.next(), v = r.next(), sc = r.next(), ro = r.next() * 6.283, id = c * 64 + j * G + i;
      const can = w.canopyAt(x, z); if (u > can * 0.97) continue;
      const b = w.biomeAt(x, z), mix = MIX[b]; if (!mix) continue;
      let t = pickW(mix, v); const y = w.height(x, z), dep = w.waterLevel(x, z) - y;
      if (dep > (t === T.cypress ? 0.8 : -0.15) && w.waterLevel(x, z) > DRY) continue;
      if (t === T.kapok && w.slope(x, z) > 0.4) t = T.broad;
      const s = 0.76 + sc * 0.5; trees.push({ id, t, x, y: y - 0.12 - w.slope(x, z) * TREES[t].r * s * 0.8, z, s, r: ro, rad: TREES[t].r * s });
    }
    // giants need room: drop smaller trunks growing inside their buttresses
    for (const g of trees) if (g.t === T.kapok) for (let i = trees.length - 1; i >= 0; i--) { const o = trees[i]; if (o !== g && (o.x - g.x) ** 2 + (o.z - g.z) ** 2 < 22 * g.s) { if (o.t === T.kapok && o.id > g.id) o.t = T.treefern; else if (o.t !== T.kapok) trees.splice(i, 1); } }
    for (let i = 0; i < 13; i++) {
      const x = cx + r.next() * CS, z = cz + r.next() * CS, u = r.next(), v = r.next(), s = 0.8 + r.next() * 0.5, ro = r.next() * 6.283, id = c * 64 + 50 + i;
      const b = w.biomeAt(x, z), mix = NMIX[b]; if (!mix || u > 0.7) continue;
      const tn = w.tunnel(x, z), t = tn > 3 ? (v < 0.4 ? ND.flint : v < 0.8 ? ND.stone : ND.boulder) : pickW(mix, v), y = w.height(x, z), lv = w.waterLevel(x, z);
      if (lv > DRY && lv - y > (t === ND.reed || t === ND.shell ? 0.5 : 0.02)) continue;
      if (w.slope(x, z) > 0.8 || w.caveAt(x, z, 1) > 0) continue;
      nodes.push({ id, t, x, y, z, s, r: ro, node: 1 });
    }
    e = { trees, nodes, c }; this.filter(e); this.cells.set(c, e);
    if (this.cells.size > 1600) { const it = this.cells.keys(); for (let i = 0; i < 300; i++) this.cells.delete(it.next().value); }
    return e;
  }
  filter(e) {
    const gone = (o) => this.taken.has(o.id) || this.cleared.some((k) => (o.x - k.x) ** 2 + (o.z - k.z) ** 2 < k.r * k.r);
    e.live = e.trees.filter((t) => !gone(t)); e.pick = e.nodes.filter((t) => !gone(t));
    for (const b of this.burns) for (const t of e.live) if (!t.burnt && t.t !== T.snag && (t.x - b.x) ** 2 + (t.z - b.z) ** 2 < b.r * b.r) { t.burnt = true; t.t0 = t.t; t.t = T.snag; t.s = Math.min(1.5, (TREES[t.t0].h * t.s) / TREES[T.snag].h); }
    for (const b of this.burns) e.pick = e.pick.filter((t) => t.t === ND.stone || t.t === ND.boulder || t.t === ND.flint || (t.x - b.x) ** 2 + (t.z - b.z) ** 2 >= b.r * b.r);
  }
  take(id, until) { this.taken.set(id, until); this.touch(Math.floor(id / 64)); }
  touch(c) { const e = this.cells.get(c); if (e) this.filter(e); this.dirty.add(c); this.version++; }
  touchAround(x, z, r) { for (let c of this.around(x, z, r)) this.touch(c); }
  /** Regrowth: called a few times a day. */
  regrow(now) { for (const [id, t] of this.taken) if (t <= now) { this.taken.delete(id); this.touch(Math.floor(id / 64)); } const n = this.burns.length; const old = this.burns.filter((b) => b.until <= now); if (old.length) { this.burns = this.burns.filter((b) => b.until > now); for (const b of old) for (const c of this.around(b.x, b.z, b.r)) { this.cells.delete(c); this.dirty.add(c); } this.version++; } return n; }
  around(x, z, r) { const a = clamp(Math.floor((x - r + HALF) / CS), 0, CN - 1), b = clamp(Math.floor((x + r + HALF) / CS), 0, CN - 1), c = clamp(Math.floor((z - r + HALF) / CS), 0, CN - 1), d = clamp(Math.floor((z + r + HALF) / CS), 0, CN - 1), o = []; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) o.push(j * CN + i); return o; }
  each(x, z, r, key, f) { const R = r * r; for (const c of this.around(x, z, r)) for (const t of this.cell(c)[key]) { const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < R) f(t, d); } }
  nearest(x, z, r, key, ok) { let best = null, bd = 1e9; this.each(x, z, r, key, (t, d) => { if (d < bd && (!ok || ok(t))) { bd = d; best = t; } }); return best; }
  /** Push a body of radius rad out of trunks and boulders. minR: trunks thinner than this give way (big animals). */
  collide(p, rad, minR = 0.1) {
    const cs = this.around(p.x, p.z, rad + 2.6); let hit = false;
    for (const c of cs) { const e = this.cell(c); for (const t of e.live) { if (t.rad < minR) continue; const R = t.rad * (t.t === T.kapok ? 1.25 : 1) + rad, dx = p.x - t.x, dz = p.z - t.z, d = dx * dx + dz * dz; if (d < R * R && d > 1e-6) { const q = Math.sqrt(d); p.x = t.x + (dx / q) * R; p.z = t.z + (dz / q) * R; hit = true; } }
      if (minR < 0.6) for (const t of e.pick) if (t.t === ND.boulder) { const R = 0.8 * t.s + rad, dx = p.x - t.x, dz = p.z - t.z, d = dx * dx + dz * dz; if (d < R * R && d > 1e-6) { const q = Math.sqrt(d); p.x = t.x + (dx / q) * R; p.z = t.z + (dz / q) * R; hit = true; } } }
    return hit;
  }
  /** How hidden a point is by plants (0 open .. 1 thick cover). */
  cover(x, z) { const b = this.w.biomeAt(x, z), base = { [B.FOREST]: 0.55, [B.DEEP]: 0.8, [B.GRASS]: 0.45, [B.SWAMP]: 0.5, [B.BANK]: 0.35, [B.VALLEY]: 0.5, [B.HIGHLAND]: 0.25 }[b] ?? 0.05; return clamp(base * (0.6 + hash2(x / 7, z / 7) * 0.8)); }
}
