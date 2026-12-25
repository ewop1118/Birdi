/* PRIMAL · sim/tracks.js
   Ground remembers. Every heavy or hunting animal leaves prints as it goes; rain and time wear them away.
   Reading them tells what passed, how long ago and which way. */
import { dist2, TAU } from "../core/util.js";
import { B } from "../world/worldgen.js";
const HARD = { [B.PEAK]: 0.4, [B.HIGHLAND]: 0.6, [B.GRASS]: 0.75, [B.SWAMP]: 1, [B.BANK]: 1, [B.BEACH]: 1 };
const MAX = 1100, DIR = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];
/** Which foot made it: 0 three-toed, 1 round, 2 cloven or hoofed, 3 padded with claws, 4 bare human foot. */
export const FOOT = { rex: 0, carno: 0, raptor: 0, galli: 0, spino: 0, para: 0, dryo: 0, compy: 0, trike: 1, stego: 1, anky: 1, brachio: 1, lepto: 1, mammoth: 1, deer: 2, smilo: 3, wolf: 3, bear: 3, sloth: 3, beaver: 3 };
export class Tracks {
  constructor(sim) { this.s = sim; this.list = []; this.i = 0; this.ver = 0; this.t = 0; }
  /** Called as animals move, near or in the middle distance. */
  walk(d, step) {
    if (d.S.mass * d.size ** 3 < 45 || d.swim) return; const L = Math.max(1.3, d.S.hip * d.size * 1.35); d.trk = (d.trk || 0) + step; if (d.trk < L) return; d.trk = 0; d.foot = d.foot ? 0 : 1; const s = this.s, side = (d.foot ? 1 : -1) * d.S.rad * d.size * 0.42, x = d.x + Math.cos(d.yaw) * side, z = d.z - Math.sin(d.yaw) * side; if (s.world.depth(x, z) > 0.03 || s.world.slope(x, z) > 0.7) return;
    const hard = HARD[s.world.biomeAt(x, z)] ?? 0.9, q = { x, z, yaw: d.yaw, sp: d.sp, z0: Math.max(0.09, d.S.hip * d.size * (FOOT[d.sp] === 1 ? 0.19 : FOOT[d.sp] === 3 ? 0.15 : 0.17)), day: s.day, k: hard, id: d.id }; if (this.list.length < MAX) this.list.push(q); else this.list[this.i++ % MAX] = q; this.ver++;
  }
  /** Rain washes them out; the rest fade in about a day. */
  life(q) { return Math.max(0, 1 - (this.s.day - q.day) / 1.1 - (q.w || 0)) * q.k; }
  step(dt) { this.t -= dt; if (this.t > 0) return; this.t = 4; const w = this.s.sky.rain * 0.05; if (w > 0) for (const q of this.list) q.w = (q.w || 0) + w; this.ver++; }
  /** The freshest line of prints at a place that is not the reader's own. */
  at(x, z, R, not) { let b = null; const me = this.s.pe; for (const q of this.list) if (q.id !== not && this.life(q) > 0.12 && dist2(q.x, q.z, x, z) < R * R && !(this.s.day - q.day < 0.012 && me && this.near(q.id))) if (!b || q.day > b.day) b = q; return b; }
  near(id) { const d = this.s.beasts.get(id), e = this.s.pe; return d && !d.dead && dist2(d.x, d.z, e.x, e.z) < 1600; }
  age(q) { const h = (this.s.day - q.day) * 24; return h < 0.6 ? "moments ago" : h < 2.5 ? "a short while ago" : h < 8 ? "some hours ago" : "about a day ago"; }
  heading(q) { return DIR[Math.round((((q.yaw % TAU) + TAU) % TAU) / (TAU / 8)) % 8]; }
  /** How many animals walked here lately. */
  count(q) { const ids = new Set(); for (const o of this.list) if (o.sp === q.sp && Math.abs(o.day - q.day) < 0.08 && dist2(o.x, o.z, q.x, q.z) < 900) ids.add(o.id); return ids.size; }
  load(l) { this.list = l || []; this.i = 0; this.ver++; }
  save() { return this.list.filter((q) => this.life(q) > 0.15).slice(-200).map((q) => ({ x: +q.x.toFixed(1), z: +q.z.toFixed(1), yaw: +q.yaw.toFixed(2), sp: q.sp, z0: +q.z0.toFixed(2), day: +q.day.toFixed(3), k: q.k, w: +(q.w || 0).toFixed(2), id: q.id })); }
}
