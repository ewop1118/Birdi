/* Sovereign · core/util.js
   Seeded random numbers, value/fbm noise, a binary heap and small helpers shared by every system.
   Pure functions with no DOM access, so the simulation runs (and is tested) in Node. */

export const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);
export const fmt = (n) => {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (a >= 1e4) return Math.round(n / 1e3) + "k";
  return Math.round(n).toLocaleString("en-US");
};
export const pct = (n) => Math.round(n * 100) + "%";

/* Mulberry32: small, fast and good enough for games. The state can be saved and restored. */
export class RNG {
  constructor(seed) { this.s = (seed >>> 0) || 1; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  weighted(items, wfn) {
    let total = 0;
    for (const it of items) total += Math.max(0, wfn(it));
    if (total <= 0) return items[0];
    let r = this.next() * total;
    for (const it of items) { r -= Math.max(0, wfn(it)); if (r <= 0) return it; }
    return items[items.length - 1];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  gauss() { return (this.next() + this.next() + this.next() - 1.5) / 1.5; }
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* 2D value noise with a permutation table built from a seed. */
export function makeNoise(seed) {
  const rng = new RNG(seed);
  const perm = new Uint16Array(512), vals = new Float32Array(256);
  const p = [...Array(256).keys()];
  rng.shuffle(p);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) vals[i] = rng.next() * 2 - 1;
  const v = (x, y) => vals[perm[(x & 255) + perm[y & 255]]];
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = smooth(x - xi), yf = smooth(y - yi);
    const a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
    return lerp(lerp(a, b, xf), lerp(c, d, xf), yf);
  }
  function fbm(x, y, oct = 5, lac = 2, gain = 0.5) {
    let amp = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += noise(x * f, y * f) * amp; n += amp; amp *= gain; f *= lac; }
    return s / n;
  }
  function ridged(x, y, oct = 4) {
    let amp = 0.5, f = 1, s = 0;
    for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x * f, y * f)); s += n * n * amp; amp *= 0.5; f *= 2.1; }
    return s;
  }
  return { noise, fbm, ridged };
}

/* Min-heap keyed by a numeric priority. */
export class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(val, key) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      let i = 0; const n = k.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}

let _uid = 1;
export const uid = () => _uid++;
export const setUid = (n) => { _uid = n; };
export const getUid = () => _uid;

export function romanize(n) {
  const map = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let s = "";
  for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
  return s;
}
