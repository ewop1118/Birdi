/* PRIMAL · core/util.js · seeded randomness, noise and small maths. No dependencies, runs in Node too. */
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(b, a, Math.exp(-k * dt));
export const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const angDamp = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const turn = (a, b, max) => a + clamp(wrap(b - a), -max, max);
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Heading convention everywhere: yaw 0 looks toward +z; forward = (sin yaw, cos yaw). */
export const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export class RNG {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 0.86; }
  weighted(list, w) { let s = 0; for (const x of list) s += w(x); let r = this.next() * s; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; }
}
export const hash2 = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Gradient noise with a seeded permutation, 2D and 3D, output about -1..1. */
export class Noise {
  constructor(seed = 1) {
    const r = new RNG(seed), p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = r.int(0, i); const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    this.gx = new Float32Array(256); this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const a = (i / 256) * TAU; this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a); }
  }
  n2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255, p = this.p;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1], gx = this.gx, gy = this.gy;
    const n0 = gx[a] * fx + gy[a] * fy, n1 = gx[b] * (fx - 1) + gy[b] * fy, n2 = gx[c] * fx + gy[c] * (fy - 1), n3 = gx[d] * (fx - 1) + gy[d] * (fy - 1);
    return (n0 + (n1 - n0) * u + (n2 - n0) * v + (n0 - n1 - n2 + n3) * u * v) * 1.5;
  }
  n3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, X = xi & 255, Y = yi & 255, Z = zi & 255, p = this.p;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    const A = p[X] + Y, B = p[X + 1] + Y, AA = p[A & 255] + Z, AB = p[(A + 1) & 255] + Z, BA = p[B & 255] + Z, BB = p[(B + 1) & 255] + Z;
    const g = (h, x, y, z) => { h &= 15; const a = h < 8 ? x : y, b = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -a : a) + (h & 2 ? -b : b); };
    return lerp(lerp(lerp(g(p[AA & 255], fx, fy, fz), g(p[BA & 255], fx - 1, fy, fz), u), lerp(g(p[AB & 255], fx, fy - 1, fz), g(p[BB & 255], fx - 1, fy - 1, fz), u), v),
      lerp(lerp(g(p[(AA + 1) & 255], fx, fy, fz - 1), g(p[(BA + 1) & 255], fx - 1, fy, fz - 1), u), lerp(g(p[(AB + 1) & 255], fx, fy - 1, fz - 1), g(p[(BB + 1) & 255], fx - 1, fy - 1, fz - 1), u), v), w);
  }
  fbm(x, y, o = 4, g = 0.5, l = 2.03) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.n2(x, y); t += a; a *= g; x = x * l + 17.3; y = y * l - 9.1; } return s / t; }
  ridge(x, y, o = 4) { let s = 0, a = 1, t = 0, pr = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(this.n2(x, y)); n *= n; s += a * n * pr; pr = n; t += a; a *= 0.5; x = x * 2.07 + 5.1; y = y * 2.07 + 3.7; } return s / t; }
  /** Noise that repeats every `per` units, for tileable textures. */
  tile(x, y, per, pery = per) {
    const w = (v, per) => ((v % per) + per) % per, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, p = this.p, gx = this.gx, gy = this.gy;
    const X0 = w(xi, per), X1 = w(xi + 1, per), Y0 = w(yi, pery), Y1 = w(yi + 1, pery), u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = p[p[X0 & 255] + (Y0 & 255)], b = p[p[X1 & 255] + (Y0 & 255)], c = p[p[X0 & 255] + (Y1 & 255)], d = p[p[X1 & 255] + (Y1 & 255)];
    return lerp(lerp(gx[a] * fx + gy[a] * fy, gx[b] * (fx - 1) + gy[b] * fy, u), lerp(gx[c] * fx + gy[c] * (fy - 1), gx[d] * (fx - 1) + gy[d] * (fy - 1), u), v) * 1.5;
  }
  tfbm(x, y, per, o = 4, g = 0.5, pery = per) { let s = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { s += a * this.tile(x, y, per, pery); t += a; a *= g; x *= 2; y *= 2; per *= 2; pery *= 2; } return s / t; }
}

/** Tiny event bus. */
export class Bus {
  constructor() { this.m = new Map(); }
  on(t, f) { (this.m.get(t) || this.m.set(t, []).get(t)).push(f); return () => { const a = this.m.get(t); a.splice(a.indexOf(f), 1); }; }
  emit(t, d) { const a = this.m.get(t); if (a) for (const f of a.slice()) f(d); const b = this.m.get("*"); if (b) for (const f of b.slice()) f(t, d); }
}
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmtTime = (h) => { const H = Math.floor(h) % 24, m = Math.floor((h % 1) * 60); return `${String(H).padStart(2, "0")}:${String(m).padStart(2, "0")}`; };
