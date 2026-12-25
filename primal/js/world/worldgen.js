/* PRIMAL · world/worldgen.js
   Builds the island from a seed: a 1024 x 1024 height grid (3 m cells), rivers and lakes with their own water
   levels, waterfalls, caves, biomes and ground cover. Pure data: no rendering, runs in Node. */
import { Noise, RNG, clamp, lerp, smooth, hash2 } from "../core/util.js";

export const N = 1024, CELL = 3, SIZE = N * CELL, HALF = SIZE / 2, DRY = -999;
export const B = { OCEAN: 0, BEACH: 1, FOREST: 2, DEEP: 3, GRASS: 4, SWAMP: 5, HIGHLAND: 6, PEAK: 7, BANK: 8, CLEARING: 9, VALLEY: 10 };
export const BIOME_NAMES = ["Open sea", "Coast", "Rainforest", "Deep jungle", "Grassland", "Swamp", "Highlands", "Peaks", "Riverside", "Forest clearing", "Hidden valley"];

export class World {
  constructor(seed = 7, onStep) {
    this.seed = seed;
    this.h = new Float32Array(N * N); this.w = new Float32Array(N * N).fill(DRY);
    this.biome = new Uint8Array(N * N); this.canopy = new Float32Array(N * N);
    this.wetland = new Float32Array(N * N); // 0..1 closeness to fresh water: greener, muddier
    this.rivers = []; this.lakes = []; this.falls = []; this.caves = []; this.places = []; this.clearings = [];
    const n = (this.noise = new Noise(seed)), r = new RNG(seed * 31 + 5);
    this.shift = r.range(-60, 60);
    this.layout(r); onStep?.("Raising mountains");
    this.base(n); onStep?.("Cutting rivers");
    this.water(n); onStep?.("Growing forests");
    this.classify(n);
    this.name();
  }

  layout(r) {
    const j = (v, a = 40) => v + r.range(-a, a);
    // lakes: x, z, radius, water level
    this.lakes = [
      { id: "mirror", x: j(70), z: j(60), r: 165, y: 17, depth: 11, name: "Mirror Lake" },
      { id: "tarn", x: j(-90, 20), z: j(-640, 20), r: 95, y: 72, depth: 9, name: "Sky Tarn" },
      { id: "valley", x: j(690, 10), z: j(-690, 10), r: 48, y: 49, depth: 5, name: "Valley Pool" },
      { id: "hole1", x: j(-820), z: j(130), r: 46, y: 0, depth: 3.2, name: "Dust Hole" },
      { id: "hole2", x: j(-560), z: j(560), r: 38, y: 0, depth: 3, name: "Herd Water" },
      { id: "hole3", x: j(610), z: j(-140), r: 40, y: 0, depth: 3.4, name: "Fern Pool" },
      { id: "hole4", x: j(-420), z: j(-190), r: 34, y: 0, depth: 3, name: "Still Pool" },
    ];
    const L = (id) => this.lakes.find((l) => l.id === id), m = L("mirror"), t = L("tarn");
    this.riverDefs = [
      { name: "White River", w: 11, pts: [[t.x + 10, t.z + 70], [-60, -500], [40, -390], [-30, -270], [70, -170], [m.x - 10, m.z - 130]], y0: 71, y1: 17, falls: [{ at: 0.16, drop: 26 }, { at: 0.56, drop: 14 }] },
      { name: "Long River", w: 17, pts: [[m.x + 70, m.z + 130], [250, 330], [190, 470], [380, 600], [480, 760], [660, 900], [820, 1180], [900, 1420]], y0: 17, y1: 0, falls: [] },
      { name: "East Run", w: 8, pts: [[430, -560], [470, -430], [640, -330], [760, -210], [960, -230], [1150, -90], [1420, -60]], y0: 58, y1: 0, falls: [{ at: 0.3, drop: 15 }] },
      { name: "Plains Water", w: 9, pts: [[-430, -470], [-520, -330], [-640, -170], [-690, 40], [-620, 260], [-760, 470], [-700, 720], [-860, 960], [-830, 1400]], y0: 50, y1: 0, falls: [] },
      { name: "Moss Brook", w: 6, pts: [[-330, -60], [-210, 20], [-110, 10], [m.x - 140, m.z + 10]], y0: 27, y1: 17, falls: [] },
    ];
    this.valley = { x: 690, z: -690, r: 190 };
    // passages: a corridor cut flat through the rock with a roof laid over it (see view/caves.js)
    this.caves = [
      { id: "pass", name: "The Throat", pts: [[455, -640], [500, -655], [545, -650], [585, -672]], w: 7, h: 8, rock: 34 },
      { id: "bear", name: "Hollow of Bones", pts: [[-300, -430], [-318, -462], [-300, -495], [-262, -500]], w: 7, h: 7, rock: 30 },
      { id: "sea", name: "Echo Cave", pts: [[250, -820], [262, -850], [300, -872], [345, -868], [372, -835]], w: 8, h: 9, rock: 34 },
      { id: "moss", name: "Moss Den", pts: [[-140, 330], [-118, 352], [-88, 350]], w: 6, h: 6, rock: 24 },
      { id: "east", name: "Red Hollow", pts: [[900, 180], [928, 196], [960, 188], [985, 210]], w: 7, h: 7, rock: 28 },
    ];
    this.clearings = [];
    for (let i = 0; i < 44; i++) this.clearings.push({ x: r.range(-900, 1250), z: r.range(-420, 1150), r: r.range(24, 58) });
  }

  base(n) {
    const h = this.h;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, wx = x + n.fbm(x / 420, z / 420, 3) * 150, wz = z + n.fbm(x / 420 + 40, z / 420 + 9, 3) * 150;
      const R = Math.pow(Math.pow(Math.abs(wx) / 1370, 2.3) + Math.pow(Math.abs(wz) / 1360, 2.3), 1 / 2.3) + n.fbm(x / 520 + 11, z / 520 - 6, 2) * 0.15 + n.fbm(x / 130, z / 130, 2) * 0.02;
      const inland = smooth(1.0, 0.8, R);
      let y = lerp(-26, 3.2, smooth(1.12, 0.985, R)) + inland * 7;
      // rolling ground, rising toward the north
      const north = smooth(500, -900, z);
      y += inland * (north * 30 + (n.fbm(x / 260, z / 260, 4) * 0.5 + 0.35) * 17 + n.fbm(x / 70, z / 70, 3) * 3.2 + n.fbm(x / 22, z / 22, 2) * 0.7);
      // mountains
      const mz = Math.exp(-Math.pow((wz + 900) / 250, 2)), my = Math.exp(-Math.pow((wx - 1010) / 200, 2)) * smooth(260, -300, wz) * smooth(-1300, -900, z);
      const rid = n.ridge(x / 520 + 3, z / 520, 5), mass = clamp(mz * smooth(-1350, -800, wx) * smooth(1330, 1000, wx) + my * 0.6);
      y += inland * mass * (rid * 190 + 22);
      const spire = Math.exp(-((x + 420) ** 2 + (z + 930) ** 2) / 26000); y += spire * 75 * inland;
      // hidden valley: a ring of cliffs with a green floor
      const vd = Math.hypot(x - this.valley.x, z - this.valley.z) + n.fbm(x / 90, z / 90, 3) * 62;
      const ring = Math.exp(-Math.pow((vd - 262) / 52, 2)); y += ring * 78;
      y = lerp(50 + n.fbm(x / 50, z / 50, 3) * 3.4, y, smooth(150, 215, vd));
      // western plains lie flatter
      const pl = smooth(-420, -640, wx) * smooth(-420, -220, z) * smooth(1250, 1000, z) * inland;
      y = lerp(y, 11 + north * 16 + n.fbm(x / 330, z / 330, 3) * 7 + n.fbm(x / 60, z / 60, 2) * 0.8, pl * 0.85);
      // swamp in the south-east: ground that hovers around sea level
      const sd = Math.hypot((x - 690) / 370, (z - 930) / 300) + n.fbm(x / 120, z / 120, 3) * 0.22, sw = smooth(1.0, 0.72, sd);
      y = lerp(y, 0.25 + n.fbm(x / 38, z / 38, 3) * 1.9, sw);
      this.canopy[j * N + i] = sw; // borrowed as swamp mask until classify()
      // terraces make cliffs in the highlands
      const hi = smooth(40, 75, y) * smooth(1.2, 0.8, sw + 0.2);
      if (hi > 0) { const st = 17, q = y / st, f = q - Math.floor(q); y = lerp(y, (Math.floor(q) + smooth(0.32, 0.72, f)) * st, hi * 0.62); }
      h[j * N + i] = y;
    }
  }

  water(n) {
    const near = new Float32Array(N * N).fill(1e9), lev = new Float32Array(N * N), wid = new Float32Array(N * N);
    for (const l of this.lakes) if (!l.y) l.y = Math.max(2.5, this.height(l.x, l.z) - 0.8);
    for (const d of this.riverDefs) {
      // smooth curve through the control points, then small meanders
      const pts = [], P = d.pts, seg = 26;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)];
        for (let k = 0; k < seg; k++) { const t = k / seg, t2 = t * t, t3 = t2 * t; const f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3); pts.push([f(0), f(1)]); }
      }
      pts.push(P[P.length - 1]);
      const L = pts.length; let len = 0; const cum = [0];
      for (let i = 1; i < L; i++) { const s = Math.min(1, i / 14, (L - i) / 14); pts[i] = [pts[i][0] + n.fbm(i / 13, d.w, 2) * 26 * s, pts[i][1] + n.fbm(i / 13 + 50, d.w, 2) * 26 * s]; }
      for (let i = 1; i < L; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(len); }
      const drops = d.falls.reduce((s, f) => s + f.drop, 0), riv = { name: d.name, w: d.w, pts: [] };
      for (let i = 0; i < L; i++) {
        const t = cum[i] / len; let y = lerp(d.y0, d.y1 + drops, d.y1 === 0 ? Math.min(1, t * 1.12) : t);
        for (const f of d.falls) y -= f.drop * smooth(f.at * len - 2.5, f.at * len + 2.5, cum[i]);
        riv.pts.push({ x: pts[i][0], z: pts[i][1], y, w: d.w * (0.75 + 0.45 * t + 0.18 * n.n2(i / 9, 3)) });
      }
      // finer points so falls are crisp
      const fine = [];
      for (let i = 0; i < L - 1; i++) { const a = riv.pts[i], b = riv.pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4)); for (let q = 0; q < k; q++) { const t = q / k, s = cum[i] + (cum[i + 1] - cum[i]) * t; let y = lerp(d.y0, d.y1 + drops, d.y1 === 0 ? Math.min(1, (s / len) * 1.12) : s / len); for (const f of d.falls) y -= f.drop * smooth(f.at * len - 2.2, f.at * len + 2.2, s); fine.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: Math.max(0, y), w: lerp(a.w, b.w, t), s }); } }
      riv.pts = fine; this.rivers.push(riv);
      for (const f of d.falls) {
        const i = fine.findIndex((p) => p.s >= f.at * len), a = fine[Math.max(0, i - 3)], b = fine[Math.min(fine.length - 1, i + 3)], p = fine[i], q = Math.hypot(b.x - a.x, b.z - a.z);
        this.falls.push({ x: p.x, z: p.z, dx: (b.x - a.x) / q, dz: (b.z - a.z) / q, top: a.y, bottom: b.y, w: p.w * 1.1, river: d.name });
      }
      for (let i = 0; i < fine.length - 1; i++) this.raster(fine[i], fine[i + 1], near, lev, wid);
    }
    const h = this.h;
    for (let k = 0; k < N * N; k++) {
      const d = near[k]; if (d > 1e8) continue;
      const w = wid[k], y = lev[k]; let g = h[k];
      const bank = y + 0.7 + Math.max(0, d - w) * 0.07, slope = Math.max(0, d - w);
      const depth = 0.5 + w * 0.17;
      if (d < w) g = Math.min(g, y - depth * (1 - Math.pow(d / w, 2)) + 0.05); 
      else { const lo = Math.max(g, lerp(y + 0.15, bank, clamp(slope / 5))), hi = y + 0.6 + slope * 0.62 + slope * slope * 0.012; g = lerp(Math.min(lo, hi), g, smooth(w * 2 + 14, w * 3 + 34, d)); }
      if (y < 1.5 && h[k] < 1.2) g = Math.min(h[k], d < w ? y - depth * (1 - Math.pow(d / w, 2)) : h[k]);
      h[k] = g;
      this.wetland[k] = smooth(w + 34, w + 2, d);
      if (d < w + 5 && g < y) this.w[k] = y;
    }
    for (const l of this.lakes) {
      const R = l.r + 70;
      this.eachCell(l.x, l.z, R, (k, x, z) => {
        const d = Math.hypot(x - l.x, z - l.z) * (1 + n.fbm(x / 70 + l.r, z / 70, 3) * 0.32), e = d - l.r;
        if (this.w[k] > DRY && e > -4) return;
        let g = h[k];
        if (e < 0) g = Math.min(l.y - 0.02, l.y - l.depth * (1 - Math.pow(d / l.r, 2.4)));
        else { const lo = Math.max(g, l.y + Math.min(1.1, e * 0.09) + 0.03), hi = l.y + 0.4 + e * 0.35; g = lerp(Math.min(lo, hi), g, smooth(18, 68, e)); }
        h[k] = g; if (g < l.y && e < 5) this.w[k] = l.y;
        this.wetland[k] = Math.max(this.wetland[k], smooth(45, 2, e));
      });
    }
    // caves: a flat corridor
    for (const c of this.caves) {
      const flat = c.id === "pass" ? null : this.height(c.pts[0][0], c.pts[0][1]);
      const y0 = c.id === "pass" ? 56 : flat, y1 = c.id === "pass" ? 50 : flat;
      c.line = []; let L = 0; for (let i = 0; i < c.pts.length; i++) { if (i) L += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]); c.line.push({ x: c.pts[i][0], z: c.pts[i][1], s: L }); }
      c.len = L; for (const p of c.line) p.y = lerp(y0, y1, smooth(0, 1, p.s / L));
      const cx = (c.line[0].x + c.line.at(-1).x) / 2, cz = (c.line[0].z + c.line.at(-1).z) / 2; c.x = cx; c.z = cz;
      // the pass needs an open canyon leading to its western mouth
      const line = c.id === "pass" ? [{ x: c.line[0].x - 120, z: c.line[0].z + 66, y: 52, s: 0 }, { x: c.line[0].x - 50, z: c.line[0].z + 22, y: 55, s: 0 }, ...c.line, { x: c.line.at(-1).x + 40, z: c.line.at(-1).z - 4, y: 50, s: L }] : c.line;
      this.eachCell(cx, cz, L / 2 + c.rock + 130, (k, x, z) => {
        const q = this.lineAt(line, x, z), f = smooth(c.w + 16, c.w + 4, q.d); if (f > 0) h[k] = lerp(h[k], q.y, f);
      });
    }
    for (let k = 0; k < N * N; k++) if (h[k] < 0 && this.w[k] < 0) this.w[k] = 0;
  }
  raster(a, b, near, lev, wid) {
    const pad = Math.max(a.w, b.w) * 3 + 36, x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - pad + HALF) / CELL)), x1 = Math.min(N - 1, Math.ceil((Math.max(a.x, b.x) + pad + HALF) / CELL)), z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - pad + HALF) / CELL)), z1 = Math.min(N - 1, Math.ceil((Math.max(a.z, b.z) + pad + HALF) / CELL));
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / L2), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), k = j * N + i;
      if (d < near[k]) { near[k] = d; lev[k] = lerp(a.y, b.y, t); wid[k] = lerp(a.w, b.w, t); }
    }
  }
  eachCell(x, z, R, f) { const a = Math.max(0, Math.floor((x - R + HALF) / CELL)), b = Math.min(N - 1, Math.ceil((x + R + HALF) / CELL)), c = Math.max(0, Math.floor((z - R + HALF) / CELL)), d = Math.min(N - 1, Math.ceil((z + R + HALF) / CELL)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * N + i, i * CELL - HALF, j * CELL - HALF); }
  lineAt(line, x, z) { let best = { d: 1e9, y: 0, s: 0 }; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < best.d) best = { d, y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t) }; } return best; }

  classify(n) {
    const { h, w, biome, canopy } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = i * CELL - HALF, z = j * CELL - HALF, y = h[k], sw = canopy[k], wet = this.wetland[k], sl = this.slopeAt(i, j);
      const v = n.fbm(x / 190 + 7, z / 190 + 3, 3), edge = n.fbm(x / 45, z / 45, 2) * 0.5;
      let b = B.FOREST, c = 0.72 + v * 0.35;
      const grass = smooth(-430, -600, x + v * 190 + edge * 60) * smooth(-440, -300, z + v * 260 + edge * 90);
      if (v > 0.12) { b = B.DEEP; c = 1; }
      if (grass > 0.5) { b = B.GRASS; c = 0.035 + (v + edge > 0.38 ? 0.35 : 0); }
      if (y > 56) { b = B.HIGHLAND; c = 0.34 + v * 0.3; }
      if (y > 118 || (sl > 1.15 && y > 45)) { b = B.PEAK; c = y > 150 ? 0 : 0.06; }
      if (Math.hypot(x - this.valley.x, z - this.valley.z) < 195 && y < 66) { b = B.VALLEY; c = 0.42 + v * 0.5; }
      if (sw > 0.4) { b = B.SWAMP; c = 0.42 + v * 0.4; }
      if (wet > 0.25 && b !== B.SWAMP && b !== B.VALLEY && y < 90) { if (wet > 0.55) b = B.BANK; c *= b === B.GRASS ? 1 : 0.72; if (grass > 0.5) c = Math.max(c, 0.2); }
      if (y < 2.6 + edge && sw < 0.4 && R2(x, z)) { b = B.BEACH; c = y > 1.7 ? 0.16 : 0; }
      if (w[k] > DRY && y < w[k]) { if (w[k] === 0 && sw < 0.4) b = B.OCEAN; c = sw > 0.4 && y > -0.7 ? 0.3 : 0; }
      if (sl > 0.95) c *= 0.12; else if (sl > 0.65) c *= 0.5;
      biome[k] = b; canopy[k] = clamp(c);
    }
    function R2(x, z) { return Math.max(Math.abs(x), Math.abs(z)) > 820; }
    this.clearings = this.clearings.filter((c) => { const b = this.biomeAt(c.x, c.z); return (b === B.FOREST || b === B.DEEP) && this.slope(c.x, c.z) < 0.35; });
    for (const c of this.clearings) this.eachCell(c.x, c.z, c.r + 14, (k, x, z) => { const d = Math.hypot(x - c.x, z - c.z) + n.n2(x / 14, z / 14) * 8, f = smooth(c.r * 0.75, c.r + 10, d); if (f < 1 && w[k] === DRY) { canopy[k] *= f; if (f < 0.4 && (biome[k] === B.FOREST || biome[k] === B.DEEP)) biome[k] = B.CLEARING; } });
    for (const c of this.caves) this.eachCell(c.x, c.z, c.len / 2 + c.rock + 12, (k, x, z) => { const q = this.lineAt(c.line, x, z); if (q.d < c.rock * 0.95) canopy[k] = 0; });
  }
  slopeAt(i, j) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(N - 1, j + 1), h = this.h; return Math.hypot(h[j * N + b] - h[j * N + a], h[d * N + i] - h[c * N + i]) / (2 * CELL); }

  name() {
    const P = this.places, a = (name, x, z, r, kind) => P.push({ id: name, name, x, z, r, kind });
    for (const l of this.lakes) a(l.name, l.x, l.z, l.r + 40, "water");
    for (const c of this.caves) a(c.name, c.line[0].x, c.line[0].z, 45, "cave");
    this.falls.forEach((f, i) => a(["Thunder Falls", "Lower Falls", "Veil Falls"][i] || "Falls", f.x, f.z, 60, "falls"));
    a("Hidden Valley", this.valley.x, this.valley.z, 170, "valley");
    a("The Drowned Forest", 690, 930, 260, "swamp"); a("The Long Grass", -850, 330, 300, "grass");
    a("South Shore", this.shift, this.shoreZ(this.shift), 130, "coast"); a("The Spire", -420, -930, 130, "peak");
  }
  shoreZ(x) { for (let z = 1500; z > 0; z -= 6) if (this.height(x, z) > 1.2) return z; return 1200; }

  /* ---------- queries ---------- */
  height(x, z) {
    const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, h = this.h, k = j * N + i;
    // the two triangles of the rendered cell, so feet meet the ground exactly
    const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  idx(x, z) { return clamp(Math.round((z + HALF) / CELL), 0, N - 1) * N + clamp(Math.round((x + HALF) / CELL), 0, N - 1); }
  waterLevel(x, z) { const l = this.w[this.idx(x, z)]; return l > DRY ? l + (this.flood && l > 0 && l < 40 ? this.flood : 0) : DRY; }
  /** Metres of water above the ground at a point (0 when dry). */
  depth(x, z) { const l = this.waterLevel(x, z); return l === DRY ? 0 : Math.max(0, l - this.height(x, z)); }
  biomeAt(x, z) { return this.biome[this.idx(x, z)]; }
  canopyAt(x, z) { return this.canopy[this.idx(x, z)]; }
  slope(x, z) { return this.slopeAt(clamp(Math.round((x + HALF) / CELL), 0, N - 1), clamp(Math.round((z + HALF) / CELL), 0, N - 1)); }
  normal(x, z, out = [0, 1, 0]) { const e = 1.5, a = this.height(x - e, z) - this.height(x + e, z), b = this.height(x, z - e) - this.height(x, z + e), l = Math.hypot(a, 2 * e, b); out[0] = a / l; out[1] = (2 * e) / l; out[2] = b / l; return out; }
  /** Nearest drinkable water to a point: rings of samples outward. Returns a dry spot at the edge, or null. */
  findWater(x, z, max = 700) {
    for (let r = 6; r < max; r *= 1.22) { const n = Math.min(40, 8 + r / 9), o = hash2(x, z, r) * 6; for (let i = 0; i < n; i++) { const a = o + (i / n) * 6.283, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, k = this.idx(px, pz); if (this.w[k] > DRY && this.h[k] < this.w[k] - 0.1 && !(this.w[k] === 0 && this.biome[k] === B.OCEAN)) return this.shore(x, z, px, pz); } }
    return null;
  }
  shore(x, z, px, pz) { let a = 0, b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (this.depth(lerp(x, px, m), lerp(z, pz, m)) > 0.12) b = m; else a = m; } const d = this.depth(x, z) > 0.12 ? 0 : a; return { x: lerp(x, px, d), z: lerp(z, pz, d), wx: px, wz: pz }; }
  /** A dry, walkable point near (x,z). */
  land(x, z, r = 60, rng = Math) { for (let i = 0; i < 50; i++) { const a = (rng.random ? rng.random() : rng.next()) * 6.283, d = r * Math.sqrt(rng.random ? rng.random() : rng.next()), px = clamp(x + Math.sin(a) * d, -1380, 1380), pz = clamp(z + Math.cos(a) * d, -1380, 1380); if (this.depth(px, pz) < 0.1 && this.height(px, pz) > 0.4 && this.slope(px, pz) < 0.6 && this.caveAt(px, pz, 4) < 0) return { x: px, z: pz }; } return { x, z }; }
  /** Rock density around a cave: >0 inside solid rock, <0 in the open (tunnel or outside). y optional. */
  /** Metres in from the nearest mouth when (x, z) lies on the floor of a cave passage, else 0. */
  tunnel(x, z, pad = 0) { for (const c of this.caves) { if (Math.abs(x - c.x) > c.len / 2 + 20 || Math.abs(z - c.z) > c.len / 2 + 20) continue; const q = this.lineAt(c.line, x, z); if (q.d < c.w * 1.45 + pad) return Math.max(0, Math.min(q.s, c.len - q.s)); } return 0; }
  caveAt(x, z, pad = 0, y = null) {
    for (const c of this.caves) {
      if (Math.abs(x - c.x) > c.len / 2 + c.rock + 10 || Math.abs(z - c.z) > c.len / 2 + c.rock + 10) continue;
      const v = this.rock(c, x, y === null ? this.height(x, z) + 1.6 : y, z) + pad; if (v > 0) return v;
    }
    return -1;
  }
  /** Signed rock field of one cave (metres, positive = inside rock). */
  rock(c, x, y, z) {
    const q = this.lineAt(c.line, x, z), n = this.noise, nz = n.n3(x / 11, y / 9, z / 11), n2 = n.n3(x / 4.2, y / 3.6, z / 4.2);
    const end = Math.min(q.s, c.len - q.s), room = Math.sin(clamp(q.s / c.len) * Math.PI);
    // outer mound: tapers to an overhang at both mouths
    const R = c.rock * (0.5 + 0.5 * smooth(0, c.len * 0.35, end)), dy = (y - q.y) / (0.72 * R + 3);
    const outer = R - Math.hypot(q.d, dy * R * 0.8) + nz * 5 + n2 * 1.3;
    const over = q.d < 40 ? beyond(c, x, z) : 0; // the parts past the mouths are open ground
    const w = c.w * (0.72 + 0.62 * room + nz * 0.18), top = c.h * (0.62 + 0.55 * room) + n2 * 0.5;
    const ty = (y - q.y) / top, inner = Math.min(1, 1) * (1 - Math.hypot(q.d / w, Math.max(0, ty))) * Math.min(w, top) + n2 * 0.35;
    return Math.min(outer - over * 1.4, -inner);
  }
}
function beyond(c, x, z) {
  const a = c.line[0], b = c.line[1], y = c.line.at(-1), w = c.line.at(-2);
  const f = (p, q) => { const dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz); return ((x - p.x) * dx + (z - p.z) * dz) / l; };
  return Math.max(0, f(a, b) + 1.5, f(y, w) + 1.5);
}
