/* PRIMAL · view/sdf.js
   Bodies are modelled as blended volumes (tapered capsules and ellipsoids tied to bones), then turned into one smooth
   skinned surface with surface nets. That is what gives creatures continuous flanks, shoulders and necks. */
import * as THREE from "three";
import { clamp } from "../core/util.js";

/** a,b end points; ra,rb radii; s = [sx,sy,sz] stretch; k = blend width; op 1 = carve; g = group; bone name. */
export const prim = (bone, a, ra, b = null, rb = null, o = {}) => ({ bone, a, b: b || a, ra, rb: rb ?? ra, s: o.s || [1, 1, 1], k: o.k ?? 0.3 * Math.min(ra, rb ?? ra), op: o.op || 0, g: o.g || 0, w: o.w ?? 1, rot: o.rot || 0 });

function dist(p, x, y, z) {
  const [sx, sy, sz] = p.s, ax = p.a[0], ay = p.a[1], az = p.a[2]; let px = x - ax, py = y - ay, pz = z - az;
  if (p.rot) { const c = Math.cos(p.rot), s = Math.sin(p.rot), t = py * c - pz * s; pz = py * s + pz * c; py = t; }
  if (p.a === p.b) { const X = px / sx, Y = py / sy, Z = pz / sz, l = Math.sqrt(X * X + Y * Y + Z * Z), gx = X / sx, gy = Y / sy, gz = Z / sz, g = Math.sqrt(gx * gx + gy * gy + gz * gz); return l < 1e-6 ? -p.ra : (l - p.ra) * (l / (g || 1e-6)) ; }
  const bx = (p.b[0] - ax) / sx, by = (p.b[1] - ay) / sy, bz = (p.b[2] - az) / sz; px /= sx; py /= sy; pz /= sz;
  const L2 = bx * bx + by * by + bz * bz || 1e-9; let t = (px * bx + py * by + pz * bz) / L2; const L = Math.sqrt(L2), dr = p.ra - p.rb; // tapered: shift the foot point toward the thick end
  const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, q = Math.sqrt(qx * qx + qy * qy + qz * qz); t += (dr / L) * (q / L) * -1 * -1 * 0; t = clamp(t - (dr * q) / (L2)); const ex = px - bx * t, ey = py - by * t, ez = pz - bz * t, r = p.ra + (p.rb - p.ra) * t;
  return (Math.sqrt(ex * ex + ey * ey + ez * ez) - r) * Math.min(sx, sy, sz);
}
export const primDist = dist;
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Polygonise a group of prims. opts: {cell, clip:(x,y,z)=>bool keep, field:(d,x,y,z)=>d, prims} -> {p,n,idx} */
export function surface(prims, cell, opts = {}) {
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; const pad = opts.pad ?? cell * 3;
  for (const p of prims) if (!p.op) for (let i = 0; i < 3; i++) { const r = Math.max(p.ra, p.rb) * Math.max(...p.s); mn[i] = Math.min(mn[i], p.a[i] - r, p.b[i] - r); mx[i] = Math.max(mx[i], p.a[i] + r, p.b[i] + r); }
  if (opts.min) mn = mn.map((v, i) => Math.max(v, opts.min[i])); if (opts.max) mx = mx.map((v, i) => Math.min(v, opts.max[i]));
  const org = mn.map((v) => v - pad), nx = Math.ceil((mx[0] - mn[0] + 2 * pad) / cell) + 1, ny = Math.ceil((mx[1] - mn[1] + 2 * pad) / cell) + 1, nz = Math.ceil((mx[2] - mn[2] + 2 * pad) / cell) + 1;
  const F = new Float32Array(nx * ny * nz).fill(1e3), sxy = nx * ny;
  for (const p of prims) {
    const r = Math.max(p.ra, p.rb) * (p.rot ? Math.max(...p.s) : 1), e = p.k + cell * 2.5; const lo = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(p.a[i], p.b[i]) - r * (p.rot ? 1 : p.s[i]) - e - org[i]) / cell))), hi = [0, 1, 2].map((i) => Math.min([nx, ny, nz][i] - 1, Math.ceil((Math.max(p.a[i], p.b[i]) + r * (p.rot ? 1 : p.s[i]) + e - org[i]) / cell)));
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) { let o = k * sxy + j * nx + lo[0]; for (let i = lo[0]; i <= hi[0]; i++, o++) { const d = dist(p, org[0] + i * cell, org[1] + j * cell, org[2] + k * cell); F[o] = p.op ? -smin(-F[o], d, p.k) : smin(F[o], d, p.k); } }
  }
  if (opts.field) for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) if (F[o] < 1 || opts.all) F[o] = opts.field(F[o], org[0] + i * cell, org[1] + j * cell, org[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), P = [], Nn = [], idx = [];
  const at = (x, y, z) => { x = clamp((x - org[0]) / cell, 0, nx - 1.001); y = clamp((y - org[1]) / cell, 0, ny - 1.001); z = clamp((z - org[2]) / cell, 0, nz - 1.001); const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, o = k * sxy + j * nx + i; const l = (a, b, t) => a + (b - a) * t; return l(l(l(F[o], F[o + 1], u), l(F[o + nx], F[o + nx + 1], u), v), l(l(F[o + sxy], F[o + sxy + 1], u), l(F[o + sxy + nx], F[o + sxy + nx + 1], u), v), w); };
  const co = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1], ed = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i; let m = 0; for (let c = 0; c < 8; c++) if (F[o + co[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0; for (const [a, b] of ed) { const A = (m >> a) & 1, B = (m >> b) & 1; if (A === B) continue; const fa = F[o + co[a]], fb = F[o + co[b]], t = fa / (fa - fb); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    const x = org[0] + (i + X / n) * cell, y = org[1] + (j + Y / n) * cell, z = org[2] + (k + Z / n) * cell; if (opts.clip && !opts.clip(x, y, z)) continue;
    vid[o] = P.length / 3; P.push(x, y, z); const h = cell * 0.9; let gx = at(x + h, y, z) - at(x - h, y, z), gy = at(x, y + h, z) - at(x, y - h, z), gz = at(x, y, z + h) - at(x, y, z - h); const l = Math.hypot(gx, gy, gz) || 1; Nn.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = k * sxy + j * nx + i, a = F[o] < 0; if (a !== F[o + 1] < 0) quad(vid[o - nx - sxy], vid[o - sxy], vid[o], vid[o - nx], a); if (a !== F[o + nx] < 0) quad(vid[o - 1 - sxy], vid[o - 1], vid[o], vid[o - sxy], a); if (a !== F[o + sxy] < 0) quad(vid[o - 1 - nx], vid[o - nx], vid[o], vid[o - 1], a);
  }
  return { p: P, n: Nn, idx };
}

/** Collects surfaces and hard parts into one skinned geometry. aK: 0 skin, 1 painted (vertex colour), 2 eye, 3 feather, 4 hide, 5 hair. */
export class Body {
  constructor(bones) { this.bones = bones; this.bi = Object.fromEntries(bones.map((b, i) => [b.name, i])); this.P = []; this.N = []; this.C = []; this.K = []; this.SI = []; this.SW = []; this.I = []; }
  /** Skin weights from the nearest volumes, soft around joints. */
  addSurface(s, prims, o = {}) {
    const base = this.P.length / 3, nb = this.bones.length, D = new Float32Array(nb), soft = o.soft ?? 0.08, live = prims.filter((p) => !p.op && p.w > 0).map((p) => [p, this.bi[p.bone]]), kind = o.kind ?? 0;
    for (let v = 0; v < s.p.length; v += 3) {
      const x = s.p[v], y = s.p[v + 1], z = s.p[v + 2]; D.fill(1e9); let m = 1e9; for (const [p, b] of live) { const q = dist(p, x, y, z); if (q < D[b]) D[b] = q; if (q < m) m = q; }
      const c = []; for (let b = 0; b < nb; b++) if (D[b] < m + soft * 6) c.push([Math.exp(-(D[b] - m) / soft), b]); c.sort((a, b) => b[0] - a[0]); c.length = Math.min(4, c.length); let t = 0; for (const q of c) t += q[0];
      for (let i = 0; i < 4; i++) { this.SI.push(c[i] ? c[i][1] : 0); this.SW.push(c[i] ? c[i][0] / t : 0); }
      this.P.push(x, y, z); this.N.push(s.n[v], s.n[v + 1], s.n[v + 2]); const q = o.paint ? o.paint(x, y, z, s.n[v], s.n[v + 1], s.n[v + 2]) : null; if (q) { this.C.push(q[0], q[1], q[2]); this.K.push(q[3] ?? kind); } else { this.C.push(1, 1, 1); this.K.push(kind); }
    }
    for (const i of s.idx) this.I.push(base + i); return this;
  }
  /** Coats of fur over a surface: n layers, each vertex moved by at(x,y,z,normal) -> [length, direction]. Colour carries layer and height. */
  shells(s, prims, o, at, n) {
    const p0 = this.P.length, v0 = p0 / 3; this.addSurface({ p: s.p, n: s.n, idx: [] }, prims, o); const nv = this.P.length / 3 - v0, take = (a, k) => a.splice(v0 * k, nv * k), P = take(this.P, 3), N = take(this.N, 3), SI = take(this.SI, 4), SW = take(this.SW, 4); take(this.C, 3); take(this.K, 1); const F = []; let mx = 0; for (let v = 0; v < nv; v++) { const f = at(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); F.push(f); mx = Math.max(mx, f[0]); }
    for (let l = 1; l <= n; l++) { const t = l / n, m = new Int32Array(nv).fill(-1); for (let i = 0; i < s.idx.length; i += 3) { const T = [s.idx[i], s.idx[i + 1], s.idx[i + 2]]; if (Math.max(F[T[0]][0], F[T[1]][0], F[T[2]][0]) < mx * 0.03) continue; for (const v of T) { if (m[v] < 0) { m[v] = this.P.length / 3; const f = F[v], e = f[0] * t, bend = t * t * 0.35 * f[0]; this.P.push(P[v * 3] + (N[v * 3] * 0.35 + f[1] * 0.65) * e, P[v * 3 + 1] + (N[v * 3 + 1] * 0.35 + f[2] * 0.65) * e - bend, P[v * 3 + 2] + (N[v * 3 + 2] * 0.35 + f[3] * 0.65) * e); this.N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); this.C.push(1, t, Math.min(1, f[0] * 2)); this.K.push(8); for (let q = 0; q < 4; q++) { this.SI.push(SI[v * 4 + q]); this.SW.push(SW[v * 4 + q]); } } this.I.push(m[v]); } } } return this;
  }
  /** Hard part from a Mesher, bound to one bone or to a function (x,y,z) -> [[bone,weight],...]. */
  addPart(m, bone, kind = 1) {
    const base = this.P.length / 3, f = typeof bone === "function" ? bone : null, b = f ? 0 : this.bi[bone]; for (let i = 0; i < m.p.length; i += 3) { this.P.push(m.p[i], m.p[i + 1], m.p[i + 2]); this.N.push(m.n[i], m.n[i + 1], m.n[i + 2]); this.C.push(m.c[i], m.c[i + 1], m.c[i + 2]); this.K.push(kind); if (f) { const w = f(m.p[i], m.p[i + 1], m.p[i + 2]).slice(0, 4); let t = 0; for (const q of w) t += q[1]; for (let k = 0; k < 4; k++) { this.SI.push(w[k] ? this.bi[w[k][0]] : 0); this.SW.push(w[k] ? w[k][1] / t : 0); } } else { this.SI.push(b, 0, 0, 0); this.SW.push(1, 0, 0, 0); } }
    for (const i of m.i) this.I.push(base + i); return this;
  }
  build() { const g = new THREE.BufferGeometry(), A = (k, a, n, T = THREE.Float32BufferAttribute) => g.setAttribute(k, new T(a, n)); A("position", this.P, 3); A("normal", this.N, 3); A("color", this.C, 3); A("aK", this.K, 1); A("skinIndex", this.SI, 4, THREE.Uint16BufferAttribute); A("skinWeight", this.SW, 4); g.setIndex(this.I); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.35; return g; }
}
/** Bone list [{name,parent,p:[x,y,z]}] -> THREE.Bones with rest offsets. */
export function skeleton(list) {
  const by = {}, arr = []; for (const b of list) { const o = new THREE.Bone(); o.name = b.name; const q = b.parent ? list.find((x) => x.name === b.parent).p : [0, 0, 0]; o.position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); o.userData.rest = o.position.clone(); by[b.name] = o; arr.push(o); if (b.parent) by[b.parent].add(o); } arr[0].updateMatrixWorld(true); return { by, arr, sk: new THREE.Skeleton(arr) };
}
