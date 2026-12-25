/* PRIMAL · view/humanbody.js · people: body, face, hands, hair, beards, hides and ornaments, sharing one skeleton. */
import * as THREE from "three";
import { prim, primDist, surface, Body, skeleton } from "./sdf.js";
import { Mesher } from "./mesh.js";
import { RNG, clamp, lerp, TAU, Noise } from "../core/util.js";
import { skinMaterial } from "./skin.js";

const nz = new Noise(12), H = 1.72;
const J = { hips: [0, 0.95, 0], spine: [0, 1.08, 0], chest: [0, 1.24, 0], neck: [0, 1.45, -0.005], head: [0, 1.535, 0.005], hip: [0.092, 0.92, 0], knee: [0.1, 0.5, 0.022], ankle: [0.1, 0.085, -0.022], toe: [0.105, 0.022, 0.115], sh: [0.176, 1.4, -0.008], el: [0.228, 1.125, -0.018], wr: [0.272, 0.872, 0.002] };
const mir = (p, s) => [p[0] * s, p[1], p[2]];
export const BONES = (() => {
  const l = [["hips", null, J.hips], ["spine", "hips", J.spine], ["chest", "spine", J.chest], ["neck", "chest", J.neck], ["head", "neck", J.head], ["hair", "head", [0, 1.6, -0.07]]];
  for (const [n, s] of [["L", 1], ["R", -1]]) l.push(["thR" + n, "hips", mir(J.hip, s)], ["shR" + n, "thR" + n, mir(J.knee, s)], ["mtR" + n, "shR" + n, mir(J.ankle, s)], ["toR" + n, "mtR" + n, mir(J.toe, s)], ["ua" + n, "chest", mir(J.sh, s)], ["fa" + n, "ua" + n, mir(J.el, s)], ["ha" + n, "fa" + n, mir(J.wr, s)]);
  return l.map(([name, parent, p]) => ({ name, parent, p }));
})();
export const SPEC = (() => {
  const legs = {}; for (const s of [1, -1]) { const q = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]), an = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]), sfx = "R" + (s > 0 ? "L" : "R"); legs[sfx] = { sfx, side: s, x: J.toe[0] * s, hip: mir(J.hip, s), L: [q(J.hip, J.knee), q(J.knee, J.ankle), q(J.ankle, J.toe)], A: [an(J.hip, J.knee), an(J.knee, J.ankle), an(J.ankle, J.toe)], toeY: J.toe[1], z: J.toe[2] }; }
  return { legs, legLen: J.hip[1], H, armOut: Math.atan2(J.wr[0] - J.sh[0], J.sh[1] - J.wr[1]) };
})();

/** f: 0 man 1 woman; build: 0 lean 1 strong 2 heavy; face 0..4 */
function bodyPrims(f, build, face) {
  const m = build === 1 ? 1 : 0, fat = build === 2 ? 1 : 0, P = [], K = 0.03, a = (...x) => P.push(prim(...x)), T = 1 + fat * 0.16, A = (f ? 0.86 : 1) * (1 + m * 0.13 + fat * 0.1), W = f ? 0.9 : 1 + m * 0.05;
  a("hips", [0, 0.955, -0.005], 0.128 * T, null, null, { s: [f ? 1.34 : 1.18, 0.88, 0.88], k: 0.05 }); a("spine", [0, 1.0, 0.005 + fat * 0.02], 0.112 * T * (f ? 0.95 : 1), [0, 1.16, 0.004 + fat * 0.015], 0.112 * T * (f ? 0.92 : 1), { s: [1.12, 1, 0.8 + fat * 0.12], k: 0.06 });
  a("chest", [0, 1.29, -0.008], 0.148 * W, null, null, { s: [1.1, 1.12, 0.74 + m * 0.05], k: 0.06 }); for (const s of [1, -1]) {
    const M = (p) => mir(p, s), n = s > 0 ? "L" : "R";
    a("chest", M([0.07, f ? 1.305 : 1.335, 0.068]), f ? 0.058 : 0.062 + m * 0.012, null, null, { s: [1.15, f ? 0.95 : 0.78, f ? 0.72 : 0.5], k: 0.035 }); a("chest", M([0.1, 1.26, -0.035]), 0.075 * W, M([0.075, 1.36, -0.055]), 0.075 * W, { s: [1, 1, 0.75], k: 0.05 });
    a("chest", [0, 1.425, -0.022], 0.05, M([0.155 * W, 1.408, -0.014]), 0.047 + m * 0.01, { k: 0.05 }); a("hips", M([0.066, 0.925, -0.062]), 0.083 * T * (f ? 1.06 : 1), null, null, { s: [1, 1, 0.85], k: 0.05 });
    const sh = M([J.sh[0] * W, J.sh[1], J.sh[2]]), el = M(J.el), wr = M(J.wr); a("ua" + n, M([0.18 * W, 1.375, -0.006]), 0.05 * A, null, null, { s: [1, 1.15, 1.02], k: 0.045 }); a("ua" + n, sh, 0.046 * A, el, 0.036 * A, { k: 0.03 }); a("ua" + n, M([0.2, 1.29, 0.012]), 0.038 * A, M([0.216, 1.19, 0.008]), 0.033 * A, { k: 0.025 }); a("ua" + n, M([0.2, 1.3, -0.036]), 0.034 * A, M([0.22, 1.19, -0.034]), 0.026 * A, { k: 0.025 });
    a("fa" + n, el, 0.035 * A, wr, 0.0245 * (0.6 + 0.4 * A), { k: 0.022 }); a("fa" + n, M([0.238, 1.075, 0.0]), 0.036 * A, M([0.254, 0.97, 0.0]), 0.026 * A, { k: 0.02 });
    // hand: palm, four fingers in a relaxed curl, thumb
    a("ha" + n, wr, 0.0235, M([0.283, 0.812, 0.012]), 0.03, { s: [0.62, 1, 1.15], k: 0.012 }); for (let i = 0; i < 4; i++) { const z = 0.036 - i * 0.0185, l = [0.052, 0.06, 0.056, 0.044][i], b = M([0.285, 0.795, z]), e = M([0.281, 0.795 - l * 0.55, z + 0.004]), g = M([0.268, 0.795 - l * 1.02, z + 0.006]); a("ha" + n, b, 0.0098, e, 0.009, { k: 0.006 }); a("ha" + n, e, 0.009, g, 0.0075, { k: 0.003 }); } a("ha" + n, M([0.27, 0.845, 0.028]), 0.0125, M([0.262, 0.808, 0.056]), 0.0105, { k: 0.01 }); a("ha" + n, M([0.262, 0.808, 0.056]), 0.0105, M([0.256, 0.782, 0.064]), 0.0085, { k: 0.003 });
    // legs
    const hp = M(J.hip), kn = M(J.knee), an = M(J.ankle); a("thR" + n, M([0.092, 0.9, 0.002]), 0.09 * T * (f ? 1.03 : 1), kn, 0.052 * (0.7 + 0.3 * T), { k: 0.045 }); a("thR" + n, M([0.105, 0.78, 0.025]), 0.062 * A, M([0.1, 0.58, 0.028]), 0.045 * A, { k: 0.04 }); void hp;
    a("shR" + n, kn, 0.049, an, 0.034, { k: 0.03 }); a("shR" + n, M([0.102, 0.42, -0.02]), 0.047 * A, M([0.1, 0.28, -0.022]), 0.035 * A, { k: 0.035 }); a("shR" + n, M([0.098, 0.515, 0.05]), 0.028, null, null, { k: 0.03 });
    a("mtR" + n, M([0.1, 0.062, -0.052]), 0.034, null, null, { k: 0.03 }); a("mtR" + n, an, 0.035, M([0.104, 0.034, 0.095]), 0.029, { s: [1.12, 1, 1], k: 0.025 }); for (let i = 0; i < 5; i++) { const u = i / 4, x = lerp(0.082, 0.132, u), l = lerp(0.052, 0.026, u); a("toR" + n, M([x, 0.021, 0.108 - u * 0.018]), lerp(0.016, 0.011, u), M([x, 0.014, 0.108 - u * 0.018 + l]), lerp(0.0135, 0.009, u), { k: 0.008 }); }
  }
  a("neck", [0, 1.41, -0.022], f ? 0.05 : 0.057 + m * 0.006, [0, 1.545, 0.0], f ? 0.045 : 0.052, { k: 0.035 });
  // the head: a handful of numbers per face
  const F = [{ j: 1, n: 1, b: 1, c: 1, l: 1 }, { j: 1.12, n: 1.2, b: 1.2, c: 0.95, l: 0.95 }, { j: 0.9, n: 0.85, b: 0.85, c: 1.12, l: 1.15 }, { j: 1.05, n: 1.35, b: 1.05, c: 1.05, l: 1.05 }, { j: 0.96, n: 1.05, b: 1.3, c: 1.15, l: 0.9 }][face], j = F.j * (f ? 0.88 : 1) * (1 + fat * 0.05), br = F.b * (f ? 0.72 : 1.12);
  a("head", [0, 1.637, -0.006], 0.094, null, null, { s: [0.84, 0.98, 1.03], k: 0.03 }); a("head", [0, 1.6, 0.03], 0.066, [0, 1.548, 0.042], 0.05 * j, { s: [1.0, 1, 1], k: 0.03 }); a("head", [0, 1.517, 0.066], 0.0215 * j, null, null, { s: [1.3, 0.9, 0.9], k: 0.025 });
  a("head", [-0.026, 1.6385, 0.077], 0.0125 * br, [0.026, 1.6385, 0.077], 0.0125 * br, { k: 0.02 }); a("head", [0, 1.627, 0.086], 0.0085, [0, 1.588, 0.107 + F.n * 0.004], 0.0118 * (0.7 + 0.3 * F.n), { s: [0.7 + F.n * 0.35, 1, 1], k: 0.014 }); a("head", [0, 1.557, 0.082], 0.02, null, null, { s: [1.25, 0.8, 0.6], k: 0.02 });
  a("head", [-0.017, 1.5605, 0.0915], 0.0058 * F.l, [0.017, 1.5605, 0.0915], 0.0058 * F.l, { k: 0.007 }); a("head", [-0.014, 1.5485, 0.0905], 0.0068 * F.l, [0.014, 1.5485, 0.0905], 0.0068 * F.l, { k: 0.007 });
  for (const s of [1, -1]) { const M = (p) => mir(p, s); a("head", M([0.045 * F.c, 1.59, 0.053]), 0.023, null, null, { k: 0.028 }); a("head", M([0.047, 1.545, 0.012]), 0.024 * j, M([0.018, 1.517, 0.058]), 0.018 * j, { k: 0.03 }); a("head", M([0.0125 * F.n, 1.5835, 0.0985]), 0.0082, null, null, { k: 0.007 }); a("head", M([0.077, 1.603, -0.008]), 0.021, null, null, { s: [0.34, 1.25, 0.8], k: 0.006 }); a("head", M([0.0325, 1.6135, 0.103]), 0.0185, null, null, { s: [1.15, 0.85, 1], op: 1, k: 0.012 }); a("head", M([0.0325, 1.6245, 0.078]), 0.0132, null, null, { s: [1.25, 0.42, 0.7], k: 0.005 }); a("head", M([0.0325, 1.6005, 0.077]), 0.0128, null, null, { s: [1.2, 0.35, 0.7], k: 0.005 }); }
  a("head", [-0.021, 1.5545, 0.1005], 0.0024, [0.021, 1.5545, 0.1005], 0.0024, { op: 1, k: 0.004 }); void K; return P;
}
const cache = new Map(), memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const inHead = (x, y, z) => y > 1.475 && Math.hypot(x, y - 1.61, z) < 0.17, inHand = (x, y) => Math.abs(x) > 0.24 && y < 0.878;
function bodyGeo(f, build, face, lo) {
  return memo(`b${f}${build}${face}${lo}`, () => {
    const P = bodyPrims(f, build, face), b = new Body(BONES), paint = (x, y, z) => { const lip = z > 0.085 ? clamp(1.5 - Math.hypot(x / 0.021, (y - 1.5545) / 0.0105) * 1.2) * 0.8 : 0, ch = Math.exp(-((Math.abs(x) - 0.045) ** 2 + (y - 1.58) ** 2) / 0.0005) * (z > 0.03 ? 1 : 0), hollow = Math.exp(-((Math.abs(x) - 0.032) ** 2 + (y - 1.613) ** 2) / 0.00028) * (z > 0.05 ? 1 : 0), t = 1 - hollow * 0.22; return [t * (1 + lip * 0.02), t * (1 - lip * 0.3 - ch * 0.07), t * (1 - lip * 0.26 - ch * 0.05), 0]; };
    if (lo) b.addSurface(surface(P, 0.036), P, { soft: 0.03, paint }); else { const near = (x, y, z) => inHead(x, y, z) || inHand(x, y); b.addSurface(surface(P, 0.0165, { clip: (x, y, z) => !inHead(x, y + 0.012, z) && !inHand(x, y + 0.012) }), P, { soft: 0.022, paint }); b.addSurface(surface(P.filter((p) => p.bone === "head" || p.bone === "neck"), 0.0058, { min: [-0.12, 1.465, -0.14], max: [0.12, 1.76, 0.14], clip: inHead }), P, { soft: 0.02, paint }); for (const s of [1, -1]) b.addSurface(surface(P.filter((p) => p.bone === (s > 0 ? "haL" : "haR") || p.bone === (s > 0 ? "faL" : "faR")), 0.0072, { min: [s > 0 ? 0.235 : -0.31, 0.71, -0.06], max: [s > 0 ? 0.31 : -0.235, 0.9, 0.09], clip: (x, y) => inHand(x, y) }), P, { soft: 0.012, paint }); void near; }
    for (const s of [1, -1]) { const m = new Mesher(); m.blob(0, 0, 0, 1, 1, 1, { seg: lo ? 6 : 14, rings: lo ? 4 : 10, shade: () => 1 }); for (let i = 0; i < m.p.length; i += 3) { const x = m.p[i], y = m.p[i + 1], z = m.p[i + 2]; m.c[i] = x * 0.5 + 0.5; m.c[i + 1] = y * 0.5 + 0.5; m.c[i + 2] = z * 0.5 + 0.5; m.p[i] = s * 0.0325 + x * 0.0132; m.p[i + 1] = 1.6125 + y * 0.0132; m.p[i + 2] = 0.0745 + z * 0.0132; } b.addPart(m, "head", 2); if (!lo) { const e = new Mesher(); e.col = [1, 1, 1]; e.tube([[s * 0.013, 1.6335, 0.0935, 0.0022], [s * 0.03, 1.6405, 0.0915, 0.0044], [s * 0.05, 1.6355, 0.0785, 0.0018]], 6); b.addPart(e, "head", 5); } }
    return b.build();
  });
}
/* ---------- hair ---------- */
export const HAIR = ["Shaved", "Cropped", "Shaggy", "Shoulder length", "Long", "Topknot", "Braids", "Wild mane"], BEARD = ["None", "Short", "Full", "Long"];
function hairGeo(style, beard, f, lo) {
  if (style === 0 && !beard) return null;
  return memo(`h${style}${beard}${f}${lo}`, () => {
    const r = new RNG(style * 13 + 5), P = [], c = lo ? 0.017 : 0.0085, lock = (a, b, ra, rb, bone = "head") => P.push(prim(bone, a, ra, b, rb, { k: 0.009 }));
    const scalp = (u, a, o = 0) => { const s = Math.sin(u), R = 0.094 + o; return [Math.sin(a) * s * R * 0.84, 1.637 + Math.cos(u) * R * 0.98, -0.006 + Math.cos(a) * s * R * 1.03]; };
    const hairline = (x, z) => 1.6 + 0.072 * clamp((z + 0.02) / 0.085) - 0.075 * clamp((-z - 0.01) / 0.08) + Math.abs(x) * 0.05;
    if (style > 0) {
      P.push(prim("head", [0, 1.639, -0.008], 0.094 + [0, 0.006, 0.012, 0.012, 0.012, 0.008, 0.008, 0.016][style], null, null, { s: [0.86, 1, 1.04], k: 0.01 })); const len = [0, 0.02, 0.055, 0.15, 0.3, 0.02, 0.05, 0.2][style], n = [0, 26, 44, 46, 50, 22, 24, 64][style];
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 5 + r.range(-0.2, 0.2), back = Math.cos(a) < 0.25, u = r.range(0.35, back ? 1.75 : 1.02), p = scalp(u, a, 0.004); if (p[1] < hairline(p[0], p[2])) continue; const L = len * (back ? r.range(0.75, 1.1) : r.range(0.45, 0.8)) * (1 + (1 - u) * 0.25), out = style === 7 ? 0.42 : style === 5 ? -0.05 : 0.14, d = style === 5 ? [-p[0] * 0.8, 0.6, -0.6] : [Math.sin(a) * out + r.range(-0.1, 0.1), -1, (back ? -0.12 : Math.cos(a) * out * (style < 3 ? 1 : 0.1)) + r.range(-0.08, 0.08)]; const mid = [p[0] + d[0] * L * 0.5 + Math.sin(a) * 0.013, p[1] + d[1] * L * 0.45, p[2] + d[2] * L * 0.5 + Math.cos(a) * 0.01], e = [p[0] + d[0] * L * 0.9, p[1] + d[1] * L, p[2] + d[2] * L]; if (style >= 3 && style !== 5 && !back && Math.abs(p[0]) < 0.05) continue; lock(p, mid, 0.0175, 0.0155); lock(mid, e, 0.0155, 0.005, L > 0.1 ? "hair" : "head"); }
      if (style === 5) { P.push(prim("head", [0, 1.752, -0.03], 0.033, null, null, { k: 0.015 })); for (let i = 0; i < 7; i++) lock([0, 1.765, -0.035], [Math.sin(i) * 0.05, 1.79 - (i % 3) * 0.02, -0.075 - (i % 2) * 0.03], 0.013, 0.004); }
      if (style === 6) for (const s of [1, -1]) { let p = [s * 0.066, 1.6, -0.035]; for (let i = 0; i < 9; i++) { const q = [s * (0.078 + i * 0.0015), 1.58 - i * 0.031, -0.03 + i * 0.006]; lock(p, q, 0.0165 - i * 0.0008, 0.0145 - i * 0.0008, i > 2 ? "hair" : "head"); p = q; } }
    }
    const B = []; if (beard) { const L = [0, 0.012, 0.045, 0.12][beard]; for (let i = 0; i < 30; i++) { const u = (i / 29) * 2 - 1, a = u * 1.5, p = [Math.sin(a) * 0.057, 1.532 + Math.abs(u) ** 2.2 * 0.062 - (i % 2) * 0.012, 0.028 + Math.cos(a) * 0.047]; B.push(prim("head", p, 0.0165, [p[0] * 0.72, p[1] - L * (1.15 - Math.abs(u) * 0.8), p[2] + 0.008 - L * 0.1], beard === 1 ? 0.011 : 0.006, { k: 0.009 })); } for (const s of [1, -1]) B.push(prim("head", [s * 0.004, 1.5725, 0.1005], 0.0066, [s * 0.034, 1.553, 0.083], 0.0055, { k: 0.006 })); }
    const b = new Body(BONES), jag = (x, y, z) => nz.n3(x * 60, y * 14, z * 60) * 0.006; const shade = (x, y, z, nx, ny) => { const k = 0.72 + 0.28 * (ny * 0.5 + 0.5) + nz.n3(x * 90, y * 12, z * 90) * 0.2; return [k, k, k, 5]; };
    if (P.length) b.addSurface(surface(P, c, { field: (d, x, y, z) => { const hl = hairline(x, z) + jag(x, y, z) * 1.5; const front = z > 0.0 || style < 3 || style === 5; const cut = front ? hl - y : style >= 3 ? -1 : hl - 0.03 - y; const face = z > 0.045 && y < 1.67 && Math.abs(x) < 0.055 ? 0.02 : -1; return Math.max(d + jag(x, y, z), cut * 0.7, face); } }), P, { soft: 0.02, paint: shade }); if (B.length) b.addSurface(surface(B, c * 0.85, { field: (d, x, y, z) => Math.max(d + jag(x, y, z) * 0.6, y > 1.545 && y < 1.5665 && Math.abs(x) < 0.02 && z > 0.07 ? 0.01 : -1) }), B, { soft: 0.02, paint: shade }); return b.build();
  });
}
/* ---------- clothes ---------- */
export const OUTFITS = ["Loincloth", "Hide tunic", "Fur mantle", "Winter furs"], ORNAMENTS = ["None", "Tooth necklace", "Feathers", "Headband", "Shell strings"];
function clothGeo(f, build, fit, lo) {
  return memo(`c${f}${build}${fit}${lo}`, () => {
    const P = bodyPrims(f, build, 0), b = new Body(BONES), T = 1 + (build === 2 ? 0.17 : 0), c = lo ? 0.03 : 0.0135, tor = P.filter((p) => ["hips", "spine", "chest"].includes(p.bone)), th = P.filter((p) => /^thR/.test(p.bone)), ua = P.filter((p) => /^ua/.test(p.bone)), sh = P.filter((p) => /^(shR|mtR)/.test(p.bone));
    const shade = (k0) => (x, y, z, nx, ny) => { const w = 0.82 + nz.n3(x * 9, y * 9, z * 9) * 0.28 + ny * 0.1; return [w * k0, w * k0, w * k0, 4]; }, rag = (x, z, a = 1) => nz.n3(x * 22 + 3, 1, z * 22) * 0.03 * a + nz.n3(x * 70, 5, z * 70) * 0.014 * a;
    const skirt = (y0, r1) => { const S = [prim("hips", [0, 1.0, -0.004], 0.142 * T, [0, 0.86, 0.0], 0.165 * T, { s: [f ? 1.18 : 1.1, 1, 0.92], k: 0.02 }), prim("hips", [0, 0.86, 0], 0.165 * T, [0, y0 - 0.04, 0.004], r1 * T, { s: [1.14, 1, 0.9], k: 0.02 })], Wt = [prim("hips", [0, 1.0, 0], 0.15, [0, 0.9, 0], 0.15), prim("thRL", [0.12, 0.84, 0], 0.07, [0.13, 0.5, 0], 0.07), prim("thRR", [-0.12, 0.84, 0], 0.07, [-0.13, 0.5, 0], 0.07)]; b.addSurface(surface(S, c, { field: (d, x, y, z) => Math.max(d + nz.n2(Math.atan2(x, z) * 5, y * 2) * 0.012, y0 + rag(x, z) - y, y - 1.015) }), Wt, { soft: 0.05, paint: shade(1) }); };
    const shell = (prims, off, cut, k = 1, soft = 0.03) => b.addSurface(surface(prims, c, { pad: c * 3 + off, field: (d, x, y, z) => Math.max(d - off - nz.n3(x * 14, y * 9, z * 14) * off * 0.35, cut(x, y, z)) }), P, { soft, paint: shade(k) });
    const belt = () => { const m = new Mesher(); m.color("#3a2412"); const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; pts.push([Math.sin(a) * 0.158 * T * (f ? 1.13 : 1.07), 1.0 + Math.sin(a * 3) * 0.004, Math.cos(a) * 0.136 * T, 0.0125]); } m.tube(pts, 6); m.blob(0.1, 0.965, 0.105 * T, 0.035, 0.045, 0.022, { seg: 7, rings: 5 }); b.addPart(m, "hips", 4); };
    if (fit === 0) { skirt(0.62, 0.2); belt(); if (f) shell(tor, 0.012, (x, y, z) => Math.max(1.225 + rag(x, z, 0.4) - y, y - 1.375 + rag(x, z, 0.3)), 0.9); }
    if (fit === 1) { skirt(0.56, 0.21); belt(); shell([...tor, ...ua], 0.0145, (x, y, z) => Math.max(0.98 - y, y - (1.385 + x * 0.42 + rag(x, z, 0.4)), Math.abs(x) - 0.205), 1); }
    if (fit === 2) { skirt(0.55, 0.21); belt(); shell([...tor, ...ua], 0.0145, (x, y, z) => Math.max(0.98 - y, y - 1.44 + rag(x, z, 0.3), Math.abs(x) - 0.2, 1.36 - y - (0.1 - Math.min(0.1, Math.hypot(x * 0.9, Math.max(0, 0.06 - z)) * 1.4)) - 9), 0.95); shell([...tor, ...ua], 0.026, (x, y, z) => Math.max(1.255 - (z < 0 ? 0.12 : 0) + rag(x, z, 1.4) - y, 0.066 - Math.hypot(x, z + 0.012), Math.abs(x) - 0.17 - (1.46 - y) * 0.35), 0.62); shell(sh, 0.012, (x, y, z) => Math.max(0.1 - y, y - 0.4 + rag(x, z, 0.5)), 0.8); }
    if (fit === 3) { skirt(0.48, 0.215); belt(); shell([...tor, ...ua, ...P.filter((p) => /^fa/.test(p.bone))], 0.022, (x, y, z) => Math.max(0.95 - y - (Math.abs(x) > 0.19 ? 0.03 : 0), y - 1.45 + rag(x, z, 0.3)), 0.95); shell([...tor, ...ua], 0.032, (x, y, z) => Math.max(1.24 - (z < 0 ? 0.16 : 0) + rag(x, z, 1.4) - y, 0.07 - Math.hypot(x, z + 0.012), Math.abs(x) - 0.175 - (1.47 - y) * 0.4), 0.6); shell([...th, ...sh], 0.017, (x, y, z) => Math.max(0.045 - y, y - 0.86), 0.8); shell(P.filter((p) => /^(mtR|toR)/.test(p.bone)), 0.014, (x, y) => y - 0.16, 0.6); }
    return b.build();
  });
}
function ornGeo(kind) {
  if (!kind) return null; return memo("o" + kind, () => {
    const b = new Body(BONES), m = new Mesher(); if (kind === 1 || kind === 4) { m.color("#3a2a18"); const pts = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; pts.push([Math.sin(a) * 0.083, 1.405 - (Math.cos(a) * 0.5 + 0.5) * 0.052 + 0.03, Math.cos(a) * 0.088 + 0.01, 0.0028]); } m.tube(pts, 5); m.color(kind === 1 ? "#d9cba4" : "#e2c8b0"); for (let i = -4; i <= 4; i++) { const a = i * 0.17, x = Math.sin(a) * 0.084, y = 1.383 + Math.abs(i) * 0.0036, z = Math.cos(a) * 0.09 + 0.014; if (kind === 1) m.tube([[x, y, z, 0.0068], [x * 1.05, y - 0.02, z + 0.004, 0.0052], [x * 1.05, y - 0.038, z, 0.0008]], 6); else m.blob(x, y - 0.008, z + 0.003, 0.0105, 0.013, 0.006, { seg: 7, rings: 5 }); } b.addPart(m, "chest"); }
    if (kind === 2 || kind === 3) { m.color(kind === 3 ? "#6a3a1e" : "#2c1c10"); const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; pts.push([Math.sin(a) * 0.09, 1.664 + Math.cos(a) * 0.01, Math.cos(a) * 0.106 - 0.006, kind === 3 ? 0.008 : 0.0045]); } m.tube(pts, 6); if (kind === 2) for (let i = 0; i < 4; i++) { m.color(["#7a4a2a", "#d8cbb0", "#2f4f5a", "#a8502a"][i]); m.push(0.06 + i * 0.008, 1.66, -0.045 - i * 0.018, -0.5 - i * 0.2, 0.6, -0.25); m.card(0, 0, 0, 0, Math.PI / 2, 0.026, 0.17, { seg: 3, droop: 0.4, fold: 0.2, k: 1 }); m.pop(); } b.addPart(m, "head"); }
    return b.build();
  });
}
export const SKINS = [0x3b2114, 0x55301c, 0x6d4026, 0x865434, 0xa06d47, 0xb98760, 0xcfa07a], HAIRC = [0x0b0806, 0x1c100a, 0x3a2010, 0x5e3417, 0x7e4a1e, 0x8f2f12, 0xa98850, 0x77706a], EYES = [0x2a1608, 0x4a2a10, 0x5a5a24, 0x35606a, 0x6a4a18], HIDES = [0x7a5a3a, 0x54402c, 0x8c6c4a, 0x3c3028, 0x9a8a70, 0x6a3e26];

/** look: {sex, build, face, skin, hair, hairC, beard, eyes, fit, hide, orn, paint, scar, seed} */
export function makeHuman(k, lo = false) {
  const g = new THREE.Group(), rig = skeleton(BONES), f = k.sex ? 1 : 0, mat = skinMaterial({ human: 1, a: SKINS[k.skin ?? 3], hair: HAIRC[k.hairC ?? 1], iris: EYES[k.eyes ?? 1], hide: HIDES[k.hide ?? 0], paint: k.paint || 0, scar: k.scar || 0, seed: k.seed || 0, h: 1, scale: 5 }); g.add(rig.arr[0]); g.human = true; g.rig = rig; g.spec = SPEC; g.look = k; g.mat = mat; g.parts = [];
  const add = (geo) => { if (!geo) return null; const m = new THREE.SkinnedMesh(geo, mat); m.bind(rig.sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); g.parts.push(m); return m; };
  g.setLod = (l) => { if (g.lod === l) return; g.lod = l; for (const m of g.parts) g.remove(m); g.parts = []; const K = g.look; add(bodyGeo(f, K.build ?? 1, K.face ?? 0, l)); add(hairGeo(K.bald ? 0 : K.hair ?? 2, f || K.child ? 0 : K.beard || 0, f, l)); add(clothGeo(f, K.build ?? 1, K.fit ?? 0, l)); if (!l) add(ornGeo(K.orn || 0)); };
  g.setLod(lo ? 1 : 0); return g;
}
void primDist;
