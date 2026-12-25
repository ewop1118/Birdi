/* PRIMAL · view/mesh.js · small geometry writer shared by plants, props and buildings. */
import * as THREE from "three";
import { TAU, lerp } from "../core/util.js";

export class Mesher {
  constructor(flora = false) { this.p = []; this.n = []; this.c = []; this.u = []; this.a = []; this.i = []; this.flora = flora; this.col = [1, 1, 1]; this.layer = 0; this.m = new THREE.Matrix4(); this.stack = []; this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this._nm = new THREE.Matrix3(); }
  color(hex, k = 1) { const c = new THREE.Color(hex); this.col = [c.r * k, c.g * k, c.b * k]; return this; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.stack.push(this.m.clone()); const e = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)); this.m.multiply(e); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  /** Raw vertex. k = colour multiplier (baked shade); w = sway weight. */
  v(x, y, z, nx, ny, nz, u = 0, v = 0, k = 1, w = 0, col = this.col) { const V = this._v.set(x, y, z).applyMatrix4(this.m), M = this._nm.setFromMatrix4(this.m), Q = this._n.set(nx, ny, nz).applyMatrix3(M).normalize(); this.p.push(V.x, V.y, V.z); this.n.push(Q.x, Q.y, Q.z); this.c.push(col[0] * k, col[1] * k, col[2] * k); this.u.push(u, v); if (this.flora) this.a.push(this.layer, w); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** Tube along points [[x,y,z,r],...]. */
  tube(pts, sides = 8, o = {}) {
    const { shade = () => 1, sway = () => 0, wob = 0, cap = false, vs = 0.35, us = 1, prof = null } = o; let base = [], L = 0; const T = new THREE.Vector3(), N = new THREE.Vector3(1, 0, 0), Bn = new THREE.Vector3(), P = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    for (let i = 0; i < pts.length; i++) {
      T.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(0, i - 1)]).normalize(); if (i) L += P[i].distanceTo(P[i - 1]); if (Math.abs(T.dot(N)) > 0.95) N.set(0, 0, 1); N.addScaledVector(T, -T.dot(N)).normalize(); Bn.crossVectors(T, N); const row = [];
      for (let s = 0; s <= sides; s++) { const a = (s / sides) * TAU, ca = Math.cos(a), sa = Math.sin(a), k = prof ? prof(a, i / (pts.length - 1)) : 1 + (wob ? Math.sin(s * 2.4 + i * 1.7) * wob : 0), r = pts[i][3] * (s === sides && !prof ? 1 + (wob ? Math.sin(i * 1.7) * wob : 0) : k); const nx = N.x * ca + Bn.x * sa, ny = N.y * ca + Bn.y * sa, nz = N.z * ca + Bn.z * sa; row.push(this.v(P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r, nx, ny, nz, (s / sides) * us, L * vs, shade(i / (pts.length - 1), a), sway(i / (pts.length - 1)))); }
      if (i) for (let s = 0; s < sides; s++) this.quad(base[s], base[s + 1], row[s + 1], row[s]); base = row;
    }
    if (cap) { const e = P[P.length - 1], c = this.v(e.x, e.y, e.z, T.x, T.y, T.z, 0.5, 0.5, shade(1, 0) * (o.capShade || 1)); for (let s = 0; s < sides; s++) this.tri(base[s], base[s + 1], c); }
    return this;
  }
  /** Leaf card strip rising from (x,y,z) along yaw/pitch with droop. nrm(px,py,pz) can override normals. */
  card(x, y, z, yaw, pitch, w, l, o = {}) {
    const { seg = 1, droop = 0, k = 1, k0 = null, sway0 = 0.2, sway1 = 1, center = null, twist = 0, fold = 0, up = 0.6 } = o; let px = x, py = y, pz = z, a = pitch, prev = null; const st = l / seg, cy = Math.cos(yaw), sy = Math.sin(yaw), rx0 = cy, rz0 = -sy;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, dx = Math.cos(a) * sy, dy = Math.sin(a), dz = Math.cos(a) * cy; const tw = twist, rx = rx0 * Math.cos(tw), ry = Math.sin(tw), rz = rz0 * Math.cos(tw); const f = fold * w * 0.5; const sh = k0 === null ? k : lerp(k0, k, t), sw = lerp(sway0, sway1, t);
      const N = (X, Y, Z) => { if (center) return [X - center[0], (Y - center[1]) * 1.0 + 0.4, Z - center[2]]; const nx = -Math.sin(a) * sy, ny = Math.cos(a), nz = -Math.sin(a) * cy; return [nx * (1 - up), ny * (1 - up) + up, nz * (1 - up)]; };
      const L = [px - rx * w / 2, py - ry * w / 2 - f, pz - rz * w / 2], R = [px + rx * w / 2, py + ry * w / 2 - f, pz + rz * w / 2]; const row = [this.v(...L, ...N(...L), 0, t, sh, sw)]; if (fold) row.push(this.v(px, py, pz, ...N(px, py, pz), 0.5, t, sh, sw)); row.push(this.v(...R, ...N(...R), 1, t, sh, sw));
      if (prev) for (let q = 0; q < row.length - 1; q++) this.quad(prev[q], prev[q + 1], row[q + 1], row[q]); prev = row; px += dx * st; py += dy * st; pz += dz * st; a -= droop / seg;
    }
    return this;
  }
  /** Lumpy ellipsoid. */
  blob(x, y, z, rx, ry, rz, o = {}) {
    const { seg = 10, rings = 7, noise = null, shade = null, flat = 0 } = o, rows = []; for (let j = 0; j <= rings; j++) { const f = (j / rings) * Math.PI, row = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU; let X = Math.sin(f) * Math.cos(a), Y = Math.cos(f), Z = Math.sin(f) * Math.sin(a); const k = noise ? noise(X, Y, Z) : 1; const yy = flat && Y < -flat ? -flat : Y; row.push(this.v(x + X * rx * k, y + yy * ry * k, z + Z * rz * k, X / rx, Y / ry, Z / rz, i / seg, j / rings, shade ? shade(X, Y, Z) : 0.72 + 0.28 * (Y * 0.5 + 0.5))); } rows.push(row); if (j) for (let i = 0; i < seg; i++) this.quad(rows[j - 1][i], rows[j - 1][i + 1], row[i + 1], row[i]); } return this;
  }
  box(x, y, z, w, h, d, o = {}) {
    const { bevel = 0 } = o; const X = w / 2, Y = h / 2, Z = d / 2, f = (n, a, b, c, e, k) => { const q = [a, b, c, e].map((p, i) => this.v(x + p[0], y + p[1], z + p[2], ...n, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0, k * (p[1] < 0 ? 0.82 : 1))); this.quad(...q); }; void bevel;
    f([0, 1, 0], [-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z], 1); f([0, -1, 0], [-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], 0.6); f([0, 0, 1], [-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z], 0.92); f([0, 0, -1], [X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], 0.92); f([1, 0, 0], [X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z], 0.86); f([-1, 0, 0], [-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], 0.86); return this;
  }
  /** Rough log between two points. */
  log(a, b, r, o = {}) { const n = o.seg || 3, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? r * 0.18 : 0; pts.push([lerp(a[0], b[0], t) + Math.sin(i * 3.1 + a[0] * 7) * j, lerp(a[1], b[1], t) + Math.cos(i * 2.3 + a[2] * 5) * j, lerp(a[2], b[2], t) + Math.sin(i * 1.7 + a[1] * 3) * j, r * (1 - t * (o.taper ?? 0.18))]); } const end = o.end; this.tube(pts, o.sides || 7, { wob: 0.06, cap: true, capShade: end || 1.5, shade: o.shade || ((t, q) => 0.8 + 0.2 * Math.sin(q * 3 + t * 5)) }); if (o.both !== false) { const T = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(); void T; } return this; }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); if (this.flora) g.setAttribute("aL", new THREE.Float32BufferAttribute(this.a, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
