/* PRIMAL · tools/sculpt/dinos.mjs · anatomy of the scaled animals: muscle, hide, skulls, feet. */
import { lerp, clamp, smooth } from "./engine.mjs"; import { M, cone, plate, feather, CLAW, RNG } from "./parts.mjs";

/** Head-space helpers. Units of head length from the skull base, z forward. */
export function headKit(S, sp) {
  const l = sp.d.hl, hp = sp.hp, P = (q) => hp(q), k0 = 0.05;
  return { l, P,
    /** rows [z, top, bottom, halfWidth, squareness] */
    skull: (S2, rows, o = {}) => S2.loft(rows.map((r) => { const c = hp([0, (r[1] + r[2]) / 2, r[0]]), h = ((r[1] - r[2]) / 2) * l; return [c[2], c[1], h, h, r[3] * l, r[4] ?? 2.4]; }), { n: 8, k: (o.k ?? k0) * l, cap: o.cap ?? 0.7, op: o.op }),
    ball: (c, r, o = {}) => S.ball(P(c), (typeof r === "number" ? [r, r, r] : r).map((v) => v * l), { ...o, k: (o.k ?? 0.04) * l }),
    cut: (c, r, o = {}) => S.ball(P(c), (typeof r === "number" ? [r, r, r] : r).map((v) => v * l), { ...o, k: (o.k ?? 0.03) * l, op: 1 }),
    line: (pts, o = {}) => S.limb(pts.map((p) => [...P(p), p[3] * l]), { ...o, k: (o.k ?? 0.03) * l }),
    /** Eye with real lids: a swelling, an almond opening and a rim. */
    eye: (E, o = {}) => { const [x, y, z, r] = E, R = r * (o.lid ?? 1.5), t = o.tilt ?? 0.12, w = (S.eyeYaw = o.yaw ?? 0.12), cw = Math.cos(w), sw = Math.sin(w), at2 = (f, u, s2) => P([x + (f * cw - s2 * sw) * r, y + u * r, z + (f * sw + s2 * cw) * r]), rot = [t, -w, 0]; S.ball(at2(-0.35, 0, 0), [R * l, R * l, R * l * 1.25], { k: r * l * 1.3, rot }); S.ball(at2(0.75, -0.05, 0), [r * 1.25 * l, r * (o.open ?? 0.74) * l, r * 1.28 * l], { op: 1, k: r * 0.28 * l, rot }); if (o.brow) S.limb([[...at2(0.15, 1.0, 1.6), r * 0.34 * l], [...at2(0.45, 1.35, 0), r * 0.5 * l], [...at2(0, 1.0, -1.7), r * 0.34 * l]], { k: r * 0.5 * l }); },
    nostril: (c, r = 0.02, o = {}) => { S.ball(P([c[0], c[1], c[2]]), [r * 1.6 * l, r * 1.5 * l, r * 1.9 * l], { k: r * 1.4 * l }); S.ball(P([c[0] + r * 1.1, c[1], c[2] + r * 0.3]), [r * 1.0 * l, r * 0.62 * l, r * 1.15 * l], { op: 1, k: r * 0.5 * l, rot: [o.tilt ?? 0.5, 0, 0] }); },
  };
}
/** Trunk rows from the joint stations: [z, y, up, down, width]. f(name, i, row) can adjust each. */
export function trunk(sp, f = (n, i, r) => r, o = {}) {
  const { d, hd } = sp, R = []; d.tail.slice().reverse().forEach((t, i) => { const n = d.tail.length - 1 - i; R.push(f("tail", n, [t[0], t[1], t[2], t[2], t[2] * t[3], 2])); });
  d.spine.forEach((t, i) => R.push(f("spine", i, [t[0], t[1], t[2], t[2], t[2] * t[3], 2.15]))); d.neck.forEach((t, i) => R.push(f("neck", i, [t[0], t[1], t[2], t[2], t[2] * t[3], 2])));
  if (o.head !== false) { const n = d.neck.at(-1), k = o.head ?? 0.95; R.push(f("neck", 9, [hd[2] + (o.hz ?? 0.06) * d.hl, hd[1] + (o.hy ?? 0) * d.hl, n[2] * k, n[2] * k, n[2] * n[3] * k, 2])); } return R.filter(Boolean);
}
const at = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** The body itself; other parts find its surface through S.trunk. */
export function body(S, sp, rows) { S.flesh(rows.map((r) => [r[0], r[1], r[2], r[3], r[4], 2])); S.trunk = S.L.at(-1).dist; return S; }
/** Bird-like hind leg: quadriceps, hamstrings, drumstick, tendons, padded toes. */
export function birdLeg(S, sp, o = {}) {
  const { d } = sp, L = d.rear, [r0, r1, r2, r3] = L.r, x = L.x, X = x * 1.06, [hy, hz] = L.hip, [ky, kz] = L.knee, [ay, az] = L.ankle, [ty, tz] = L.toe, m = o.mass ?? 1, fl = o.flat ?? 0.62, h = d.h;
  S.ball([x * 0.62, hy + r0 * 0.5, hz], [r0 * 0.62 * m, r0 * 0.95 * m, r0 * 1.45 * m], { k: r0 * 0.7 }); // hip
  S.limb([[x * 0.8, hy + r0 * 0.55, hz + r0 * 0.5, r0 * 0.5 * m], [x * 0.98, lerp(hy, ky, 0.4), lerp(hz, kz, 0.4) + r0 * 0.34, r0 * 0.72 * m], [X, lerp(hy, ky, 0.78), lerp(hz, kz, 0.8) + r1 * 0.25, r1 * 1.02], [X, ky, kz + r1 * 0.05, r1 * 0.74]], { flat: fl + 0.1, k: r0 * 0.42 });
  S.limb([[x * 0.72, hy + r0 * 0.25, hz - r0 * 0.75, r0 * 0.5 * m], [x * 0.96, lerp(hy, ky, 0.42), lerp(hz, kz, 0.3) - r0 * 0.5, r0 * 0.68 * m], [X * 0.98, lerp(hy, ky, 0.85), lerp(hz, kz, 0.72) - r1 * 0.75, r1 * 0.68], [X * 0.98, lerp(ky, ay, 0.16), lerp(kz, az, 0.16) - r1 * 0.55, r1 * 0.36]], { flat: fl, k: r0 * 0.34 });
  S.limb([[x * 0.4, hy - r0 * 0.2, hz - r0 * 1.7, r0 * 0.34], [x * 0.7, hy - r0 * 0.35, hz - r0 * 0.9, r0 * 0.42], [x * 0.85, lerp(hy, ky, 0.4), hz - r0 * 0.2, r0 * 0.4]], { flat: 0.7, k: r0 * 0.5 }); // tail muscle
  const K = [X, ky, kz], A = [X, ay, az], T = [X, ty, tz], bk = (t, b) => { const p = at(K, A, t); return [p[0], p[1] - b * 0.35, p[2] - b]; };
  S.limb([[X, ky + r1 * 0.12, kz - r1 * 0.15, r1 * 0.62], [...bk(0.24, r1 * 0.42), r1 * 0.8], [...bk(0.48, r1 * 0.26), r1 * 0.6], [...bk(0.76, r2 * 0.2), r2 * 0.86], [...A, r2 * 0.84]], { flat: 0.86, k: r1 * 0.35 });
  S.limb([[X, ky + r1 * 0.1, kz + r1 * 0.28, r1 * 0.46], [...at(K, A, 0.3).map((v, i) => v + (i === 2 ? r1 * 0.24 : i === 1 ? r1 * 0.08 : 0)), r1 * 0.54], [...at(K, A, 0.7), r2 * 0.8], [...A, r2 * 0.8]], { k: r1 * 0.25 });
  S.ball([X, ky + r1 * 0.05, kz + r1 * 0.3], [r1 * 0.6, r1 * 0.62, r1 * 0.55], { k: r1 * 0.3 }); S.ball(A, [r2 * 0.98, r2 * 1.02, r2 * 1.08], { k: r2 * 0.4 });
  S.limb([[X, ay, az, r2 * 0.88], [...at(A, T, 0.35), r2 * 0.76], [...at(A, T, 0.72), r3 * 0.88], [X, ty * 1.25, tz, r3 * 1.12]], { flat: 0.94, k: r2 * 0.35 });
  S.limb([[X, ay + r2 * 0.3, az - r2 * 0.75, r2 * 0.42], [...at(A, T, 0.5).map((v, i) => v - (i === 2 ? r2 * 0.52 : 0)), r2 * 0.34], [X, ty * 1.1, tz - r3 * 0.65, r3 * 0.42]], { k: r2 * 0.25 });
  toes(S, L, X, d, o);
  S.limb([[X * 0.9, ty * 2.4, tz - r3 * 0.6, r3 * 0.3], [X * 0.82, ty * 1.55, tz - r3 * 1.35, r3 * 0.34], [X * 0.8, ty * 1.1, tz - r3 * 1.75, r3 * 0.22]], { k: r3 * 0.2 }); // the small back toe
}
/** Padded running toes that end where the claws are set. */
export function toes(S, L, X, d, o = {}) {
  const [ty, tz] = L.toe, r3 = L.r[3]; S.ball([X, Math.max(ty * 0.9, r3 * 0.7), tz + r3 * 0.15], [r3 * 1.15, r3 * 0.9, r3 * 1.15], { k: r3 * 0.4 });
  for (const c of L.claws.filter((c) => c.side > 0)) { const q = c.r, e = c.p, b = [X, Math.max(ty, q), tz], g = (t, y, r) => [lerp(b[0], e[0], t), y, lerp(b[2], e[2], t), r]; S.limb([g(0.05, q * 1.5, q * 1.06), g(0.3, q * 1.22, q * 1.04), g(0.45, q * 1.12, q * 0.88), g(0.62, q * 0.98, q * 1.0), g(0.76, q * 0.9, q * 0.8), g(0.9, q * 0.84, q * 0.86), g(1.04, q * 0.86, q * 0.6)], { n: 4, k: q * 0.3 }); }
}
/** Small arm with a real shoulder. */
export function arm(S, sp, o = {}) {
  const { d } = sp, a = d.arm, r = a.r, x = a.x, X = x * 1.35, sh = [x, a.sh[0], a.sh[1]], el = [X, a.el[0], a.el[1]], wr = [X * 0.96, a.wr[0], a.wr[1]], g = o.girdle ?? 1, h = d.h;
  S.limb([[x * 0.62, a.sh[0] + h * 0.1 * g, a.sh[1] - h * 0.2 * g, r * 1.0], [x * 0.95, a.sh[0] + h * 0.03 * g, a.sh[1] - h * 0.06, r * 1.7], [x * 1.0, a.sh[0] - r * 0.3, a.sh[1] + r * 0.2, r * 1.9]], { flat: 0.6, k: r * 1.6 });
  S.limb([[x * 1.02, sh[1], sh[2], r * 1.55], [...at(sh, el, 0.45), r * 1.22], [...el, r * 0.86]], { k: r * 0.8 }); S.limb([[...at(sh, el, 0.3).map((v, i) => v - (i === 2 ? r * 0.4 : 0)), r * 0.9], [el[0], el[1], el[2] - r * 0.3, r * 0.72]], { k: r * 0.4 });
  S.limb([[...el, r * 0.92], [...at(el, wr, 0.3), r * 0.98], [...at(el, wr, 0.75), r * 0.66], [...wr, r * 0.62]], { k: r * 0.4 }); S.ball(wr, [r * 0.6, r * 0.66, r * 0.8], { k: r * 0.3 });
  for (const c of a.claws.filter((c) => c.s > 0)) { const e = c.p; S.limb([[...wr, r * 0.44], [...at(wr, e, 0.4), r * 0.4], [...at(wr, e, 0.55), r * 0.33], [...at(wr, e, 0.8), r * 0.37], [...e, r * 0.27]], { k: r * 0.22, n: 4 }); }
}
/** Pillar leg of a heavy animal: shoulder or haunch, muscled upper leg, column, round flat foot with nails. */
export function pillar(S, sp, front, o = {}) {
  const { d } = sp, L = front ? d.fore : d.rear, [r0, r1, r2, r3] = L.r, x = L.x, X = x * 1.06, [hy, hz] = L.hip, [ky, kz] = L.knee, [ay, az] = L.ankle, [ty, tz] = L.toe, m = o.mass ?? 1, h = d.h;
  if (front) { S.limb([[x * 0.5, hy + r0 * 1.5, hz - r0 * 0.9, r0 * 0.5], [x * 0.88, hy + r0 * 0.55, hz - r0 * 0.25, r0 * 0.95 * m], [x * 1.02, hy - r0 * 0.25, hz + r0 * 0.15, r0 * 0.95 * m]], { flat: 0.6, k: r0 * 0.8 });
    S.limb([[x, hy, hz + r0 * 0.1, r0 * 0.88 * m], [lerp(x, X, 0.5), lerp(hy, ky, 0.5), lerp(hz, kz, 0.5) - r0 * 0.1, r0 * 0.82 * m], [X, ky, kz, r1 * 0.98]], { flat: 0.8, k: r0 * 0.5 }); S.limb([[x * 0.95, lerp(hy, ky, 0.15), hz - r0 * 0.65, r0 * 0.5], [X, lerp(hy, ky, 0.7), kz - r1 * 0.55, r1 * 0.62], [X, ky + r1 * 0.1, kz - r1 * 0.5, r1 * 0.5]], { flat: 0.75, k: r0 * 0.3 });
    S.limb([[X, ky, kz, r1 * 0.98], [X, lerp(ky, ay, 0.28), lerp(kz, az, 0.3), r1 * 1.0], [X, lerp(ky, ay, 0.7), lerp(kz, az, 0.72), lerp(r1, r2, 0.75)], [X, ay, az, r2 * 0.98]], { flat: 0.92, k: r1 * 0.35 }); S.ball([X, ky - r1 * 0.1, kz - r1 * 0.55], [r1 * 0.5, r1 * 0.6, r1 * 0.5], { k: r1 * 0.35 });
  } else { S.ball([x * 0.62, hy + r0 * 0.7, hz + r0 * 0.05], [r0 * 0.6 * m, r0 * 0.9 * m, r0 * 1.3 * m], { k: r0 * 0.8 });
    S.limb([[x * 0.82, hy + r0 * 0.3, hz + r0 * 0.3, r0 * 0.82 * m], [x * 0.98, lerp(hy, ky, 0.45), lerp(hz, kz, 0.4) + r0 * 0.2, r0 * 0.84 * m], [X, lerp(hy, ky, 0.82), lerp(hz, kz, 0.82) + r1 * 0.1, r1 * 1.05], [X, ky, kz, r1 * 0.86]], { flat: 0.7, k: r0 * 0.5 });
    S.limb([[x * 0.75, hy + r0 * 0.1, hz - r0 * 0.7, r0 * 0.6 * m], [x * 0.95, lerp(hy, ky, 0.45), lerp(hz, kz, 0.2) - r0 * 0.38, r0 * 0.64 * m], [X, lerp(hy, ky, 0.95), lerp(hz, kz, 0.75) - r1 * 0.62, r1 * 0.55]], { flat: 0.68, k: r0 * 0.4 });
    S.limb([[X, ky, kz - r1 * 0.05, r1 * 0.88], [X, lerp(ky, ay, 0.3), lerp(kz, az, 0.38) - r1 * 0.14, r1 * 0.9], [X, lerp(ky, ay, 0.7), lerp(kz, az, 0.78), lerp(r1, r2, 0.7)], [X, ay, az, r2 * 0.98]], { flat: 0.92, k: r1 * 0.35 }); S.ball([X, ky, kz + r1 * 0.35], [r1 * 0.62, r1 * 0.66, r1 * 0.55], { k: r1 * 0.35 }); }
  // the foot spreads on the ground like an elephant's: a cushion with a front edge of toes
  const f = o.foot ?? 1.12, R = r3 * f; S.limb([[X, ay, az, r2 * 0.98], [X, lerp(ay, 0, 0.5), lerp(az, tz, 0.55), lerp(r2, R, 0.45)], [X, R * 0.62, tz, R * 0.98]], { k: r2 * 0.4 }); S.ball([X, R * 0.3, tz - R * 0.05], [R * 1.08, R * 0.5, R * 1.12], { k: R * 0.4 });
  const n = L.toes; for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, a = u * (o.fan ?? 0.95), w = o.toe ?? 0.36; S.limb([[X + Math.sin(a) * R * 0.55, R * 0.62, tz + Math.cos(a) * R * 0.55, R * w * 0.9], [X + Math.sin(a) * R * 1.0, R * 0.32, tz + Math.cos(a) * R * 1.02, R * w]], { k: R * 0.12 }); (L.nails ||= []).push({ p: [X + Math.sin(a) * R * 1.13, R * 0.27, tz + Math.cos(a) * R * 1.15], a, r: R * w * 0.95, sfx: (front ? "F" : "R") }); }
}
/** Gentle folds of loose hide: fn(x,y,z) -> strength 0..1, dir picks the axis the folds stack along. */
export function folds(S, lo, hi, amp, freq, dir, w) { S.warp(lo, hi, (d, x, y, z) => { const k = w(x, y, z); if (k <= 0) return d; const s = Math.sin((x * dir[0] + y * dir[1] + z * dir[2]) * freq + Math.sin(y * freq * 0.31 + z * freq * 0.23 + x * freq * 0.4) * 1.3); return d + amp * k * (s * s * s * 0.5 + 0.5 - 0.35); }); }

/** Slender leg on toes or hooves, front or back: mammals and light four-footed dinosaurs. */
export function slimLeg(S, sp, front, o = {}) {
  const { d } = sp, L = front ? d.fore : d.rear, [r0, r1, r2, r3] = L.r, x = L.x, X = x * 1.06, [hy, hz] = L.hip, [ky, kz] = L.knee, [ay, az] = L.ankle, [ty, tz] = L.toe, m = o.mass ?? 1, K = [X, ky, kz], A = [X, ay, az], T = [X, ty, tz];
  if (front) {
    S.limb([[x * 0.42, hy + r0 * 1.35, hz - r0 * 1.0, r0 * 0.42], [x * 0.8, hy + r0 * 0.65, hz - r0 * 0.35, r0 * 0.74 * m], [x * 1.0, hy - r0 * 0.05, hz + r0 * 0.28, r0 * 0.7 * m]], { flat: 0.55, k: r0 * 0.6 }); // shoulder blade
    S.limb([[x, hy, hz + r0 * 0.22, r0 * 0.66 * m], [lerp(x, X, 0.5), lerp(hy, ky, 0.5), lerp(hz, kz, 0.55) + r0 * 0.02, r0 * 0.6 * m], [X, ky + r1 * 0.2, kz, r1 * 0.85]], { flat: 0.74, k: r0 * 0.4 });
    S.limb([[x * 0.92, hy + r0 * 0.1, hz - r0 * 0.75, r0 * 0.42 * m], [x * 0.98, lerp(hy, ky, 0.55), lerp(hz, kz, 0.6) - r0 * 0.45, r0 * 0.46 * m], [X, ky + r1 * 0.35, kz - r1 * 0.55, r1 * 0.5]], { flat: 0.62, k: r0 * 0.28 }); // triceps
    S.ball([X, ky + r1 * 0.1, kz - r1 * 0.6], [r1 * 0.4, r1 * 0.5, r1 * 0.4], { k: r1 * 0.3 });
    S.limb([[X, ky, kz + r1 * 0.05, r1 * 0.86], [...at(K, A, 0.25), r1 * 0.88], [...at(K, A, 0.6), lerp(r1, r2, 0.72) * 0.92], [...A, r2 * 0.92]], { flat: 0.84, k: r1 * 0.3 });
  } else {
    S.ball([x * 0.6, hy + r0 * 0.5, hz + r0 * 0.1], [r0 * 0.56 * m, r0 * 0.8 * m, r0 * 1.15 * m], { k: r0 * 0.7 });
    S.limb([[x * 0.82, hy + r0 * 0.35, hz + r0 * 0.4, r0 * 0.6 * m], [x * 0.98, lerp(hy, ky, 0.45), lerp(hz, kz, 0.45) + r0 * 0.2, r0 * 0.68 * m], [X, ky + r1 * 0.2, kz + r1 * 0.05, r1 * 0.9], [X, ky, kz + r1 * 0.1, r1 * 0.72]], { flat: 0.68, k: r0 * 0.42 });
    S.limb([[x * 0.72, hy + r0 * 0.25, hz - r0 * 0.75, r0 * 0.46 * m], [x * 0.92, lerp(hy, ky, 0.45), lerp(hz, kz, 0.15) - r0 * 0.5, r0 * 0.54 * m], [X * 0.99, lerp(hy, ky, 0.92), lerp(hz, kz, 0.55) - r1 * 0.65, r1 * 0.6], [X, ...at(K, A, 0.3).slice(1).map((v, i) => v - (i ? r1 * 0.4 : 0)), r1 * 0.4]], { flat: 0.62, k: r0 * 0.3 });
    S.limb([[...K, r1 * 0.8], [...at(K, A, 0.25).map((v, i) => v - (i === 2 ? r1 * 0.14 : 0)), r1 * 0.8], [...at(K, A, 0.6), lerp(r1, r2, 0.75) * 0.9], [...A, r2 * 0.9]], { flat: 0.78, k: r1 * 0.3 });
    S.limb([[...at(K, A, 0.42).map((v, i) => v - (i === 2 ? r1 * 0.5 : 0)), r1 * 0.3], [...at(K, A, 0.8).map((v, i) => v - (i === 2 ? r2 * 0.8 : 0)), r2 * 0.4], [X, ay + r2 * 0.35, az - r2 * 0.85, r2 * 0.5]], { k: r2 * 0.25 }); // heel tendon
  }
  S.ball([X, ay, az + (front ? r2 * 0.12 : -r2 * 0.1)], [r2 * 0.94, r2 * 1.1, r2 * 1.02], { k: r2 * 0.4 });
  const pw = o.paw ?? 1; S.limb([[...A, r2 * 0.88], [...at(A, T, 0.4), r2 * 0.78], [...at(A, T, 0.75), lerp(r2, r3, 0.7) * 0.88], [X, ty * 1.15, tz, r3 * 0.95 * (L.hoof ? 0.8 : 1)]], { flat: 0.95, k: r2 * 0.35 });
  if (L.hoof) { for (const s of [1, -1]) S.limb([[X + s * r3 * 0.42, ty * 1.3, tz, r3 * 0.56], [X + s * r3 * 0.5, ty * 0.8, tz + r3 * 0.6, r3 * 0.6], [X + s * r3 * 0.5, r3 * 0.4, tz + r3 * 1.15, r3 * 0.5]], { k: r3 * 0.12 }); return; }
  const n = L.toes, W = r3 * 1.12 * pw; S.ball([X, W * 0.62, tz + r3 * 0.2], [W * 1.05, W * 0.68, W * 1.05], { k: W * 0.4 });
  L.claws = L.claws.filter(() => 0); for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, a = u * 0.5, l = W * (1.5 - Math.abs(u) * 0.28), q = W * (o.toeW ?? 0.4), cx = X + u * W * 0.72, g = (f, y, r) => [cx + Math.sin(a) * l * f, y, tz + Math.cos(a) * l * f, r]; S.limb([g(0.1, W * 0.85, q * 1.0), g(0.5, W * 0.78, q * 1.05), g(0.85, W * 0.5, q * 1.02), g(1.08, W * 0.36, q * 0.92)], { n: 4, k: q * 0.22 }); for (const s of [1, -1]) L.claws.push({ sfx: (front ? "F" : "R") + (s > 0 ? "L" : "R"), side: s, p: [(cx + Math.sin(a) * l * 1.22) * s, W * 0.36, tz + Math.cos(a) * l * 1.22 + q * 0.4], a: a * s, r: q }); }
}
/** Point and normal on the trunk loft, at angle a from straight up (0 top, PI/2 side). */
export function onTrunk(S, sp) {
  const f = S.trunk, { d } = sp, line = [...d.tail.slice().reverse(), ...d.spine, ...d.neck]; return (z, a) => { let i = 0; while (i < line.length - 2 && z > line[i + 1][0]) i++; const p = line[i], q = line[i + 1], t = clamp((z - p[0]) / (q[0] - p[0])), y0 = lerp(p[1], q[1], t); let r = 0; const sx = Math.sin(a), cy = Math.cos(a), st = d.h * 0.004; while (r < d.h * 2 && f(sx * r, y0 + cy * r, z) < 0) r += st; const P = [sx * r, y0 + cy * r, z], e = st * 2, n = [f(P[0] + e, P[1], z) - f(P[0] - e, P[1], z), f(P[0], P[1] + e, z) - f(P[0], P[1] - e, z), f(P[0], P[1], z + e) - f(P[0], P[1], z - e)], l = Math.hypot(...n) || 1; return { p: P, n: n.map((v) => v / l) }; };
}
/** Bony button in the hide. */
export function scute(S, q, w, l, h, o = {}) { const roll = -Math.atan2(q.n[0], q.n[1]), pitch = Math.asin(clamp(q.n[2], -1, 1)); const c = q.p.map((v, i) => v + q.n[i] * h * (o.up ?? 0.1)); S.ball(c, [w, h, l], { rot: [pitch, 0, roll], k: o.k ?? h * 0.3 }); if (o.keel) { const e = (u) => c.map((v, i) => v + q.n[i] * h * u); const b = e(0.3), m = e(0.5 + o.keel * 0.6), t = e(0.7 + o.keel * 1.3); S.limb([[b[0], b[1], b[2] + l * 0.15, h * 0.62], [m[0], m[1], m[2] - l * 0.15, h * 0.4], [t[0], t[1], t[2] - l * 0.55, h * 0.1]], { k: h * 0.5 }); } }
const rowOf = (S, sp, z0, z1, n, a, f) => { const at = onTrunk(S, sp); for (let i = 0; i < n; i++) { const t = i / (n - 1), z = lerp(z0, z1, t); f(at(z, a), t, i); } };

/* ---------- the species ---------- */
const theroTrunk = (o = {}) => (n, i, r) => { if (n === "spine") { r[3] *= [0.98, 1.14, 1.12][i]; r[4] *= [0.78, 0.98, 0.98][i]; } if (n === "tail" && i < 3) { r[3] *= [1.08, 1.1, 1.05][i]; r[4] *= 0.92; } if (n === "neck") r[3] *= ([1.2, 1.12, 1.08][i] ?? 1.1) * (o.throat ?? 1); return o.f ? o.f(n, i, r) : r; };
const pubis = (S, h, k = 1) => S.limb([[0, 0.8 * h, 0.05 * h, 0.045 * h * k], [0, 0.69 * h, 0.13 * h, 0.05 * h * k], [0, 0.72 * h, 0.3 * h, 0.045 * h * k]], { k: 0.14 * h });
const neckFolds = (S, sp, amp, n = 9) => { const { d, hd } = sp, h = d.h, a = d.spine[2], b = [hd[2], hd[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), D = [0, (b[1] - a[1]) / L, (b[0] - a[0]) / L]; folds(S, [-h, 0.3 * h, a[0] - 0.1 * h], [h, b[1] + h, b[0]], amp * h, (n * Math.PI) / L, D, (x, y, z) => { const t = ((y - a[1]) * D[1] + (z - a[0]) * D[2]) / L, up = (y - a[1]) * D[2] - (z - a[0]) * D[1]; return smooth(0, 0.25, t) * smooth(1.0, 0.8, t) * smooth(0.12 * h, -0.08 * h, up); }); };

/** Horned-face shield: a curved sheet with a scalloped rim. */
function frill(S, sp, o) {
  const l = sp.d.hl, C = sp.hp(o.c), ca = Math.cos(o.tilt), sa = Math.sin(o.tilt), W = o.w * l, Hh = o.h * l, th = o.t * l, n = o.n; const f = (x, y, z) => { y -= C[1]; z -= C[2]; const v = y * ca - z * sa, w = y * sa + z * ca, u = x, a = Math.atan2(v, u), q = Math.hypot(u / W, v / Hh), R = 1 + (o.scal ?? 0.025) * Math.cos(a * n * 2), sheet = w + o.bow * l * (u / W) * (u / W) + o.back * l * q * q * 0.3, e = (q - R) * Math.min(W, Hh), t = th * (1 - 0.45 * smooth(0.3, 0.95, q)) + th * 0.5 * smooth(0.12, 0, Math.abs(q - 0.95)), s = Math.abs(sheet) - t; return e > 0 && s > 0 ? Math.hypot(e, s) : Math.max(e, s); };
  const m = Math.max(W, Hh) * 1.2; S.add(f, [-m, C[1] - m, C[2] - m], [m, C[1] + m, C[2] + m], (o.k ?? 0.07) * l); const rim = (a, r = 1) => { const u = Math.cos(a) * W * r, v = Math.sin(a) * Hh * r, w = -(o.bow * l * (u / W) ** 2 + o.back * l * r * r * 0.3); return [u, C[1] + v * ca + w * sa, C[2] - v * sa + w * ca]; }; return rim;
}
const beak = (z0, col = [0.13, 0.105, 0.08]) => (u, n, j) => (u[2] > z0 - (j ? 0.04 : 0) + 0.012 * Math.sin(u[0] * 60 + u[1] * 40) && Math.abs(u[1]) < 0.6 ? [...col, 1] : null);

export const DINO = {
  rex(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, theroTrunk(), { head: 1.06, hy: 0.02, hz: 0.1 })); pubis(S, h); birdLeg(S, sp, { mass: 1.05 }); arm(S, sp, { girdle: 1.2 }); neckFolds(S, sp, 0.007);
    K.skull(S, [[-0.06, 0.2, -0.12, 0.15, 2.2], [0.08, 0.26, -0.17, 0.225, 2.5], [0.24, 0.275, -0.19, 0.235, 2.8], [0.36, 0.265, -0.19, 0.205, 2.9], [0.5, 0.245, -0.185, 0.155, 2.9], [0.66, 0.222, -0.19, 0.145, 2.8], [0.8, 0.185, -0.18, 0.138, 2.7], [0.91, 0.12, -0.155, 0.118, 2.6], [0.985, 0.035, -0.125, 0.082, 2.4]]);
    K.ball([0.15, -0.03, 0.06], [0.1, 0.17, 0.15], { k: 0.07 }); K.ball([0.12, 0.17, 0.02], [0.09, 0.09, 0.12], { k: 0.07 });
    K.cut([0.2, 0.04, 0.57], [0.055, 0.075, 0.1], { k: 0.05 }); K.cut([0.275, 0.0, 0.2], [0.05, 0.07, 0.06], { k: 0.05 }); K.line([[0.14, 0.215, 0.44, 0.032], [0.105, 0.215, 0.58, 0.028], [0.08, 0.195, 0.74, 0.024], [0.06, 0.15, 0.87, 0.018]], { k: 0.03 }); for (let i = 0; i < 7; i++) K.ball([0.02 + (i % 2) * 0.024, 0.24 - i * 0.015 - (i > 3 ? (i - 3) * 0.012 : 0), 0.5 + i * 0.06], [0.032, 0.02, 0.028], { k: 0.012 });
    K.eye([0.186, 0.12, 0.35, 0.036], { brow: 1, open: 0.7, tilt: 0.05 }); K.ball([0.168, 0.205, 0.37], [0.052, 0.036, 0.09], { k: 0.025 }); K.line([[0.205, -0.05, 0.3, 0.036], [0.172, -0.07, 0.45, 0.028], [0.14, -0.09, 0.6, 0.02]], { k: 0.03 }); K.nostril([0.088, 0.045, 0.915], 0.022);
    K.line([[0.195, -0.17, 0.26, 0.022], [0.148, -0.178, 0.5, 0.023], [0.138, -0.185, 0.7, 0.024], [0.112, -0.158, 0.88, 0.022], [0.04, -0.125, 0.985, 0.02]], { k: 0.015 });
    Q.skull(J, [[0.02, -0.060, -0.324, 0.16, 2.6], [0.2, -0.125, -0.364, 0.19, 2.7], [0.4, -0.150, -0.359, 0.155, 2.7], [0.6, -0.155, -0.334, 0.128, 2.6], [0.8, -0.145, -0.314, 0.122, 2.5], [0.93, -0.115, -0.254, 0.085, 2.3]]); Q.line([[0.17, -0.2, 0.3, 0.022], [0.13, -0.205, 0.55, 0.02], [0.118, -0.195, 0.8, 0.02]], { k: 0.02 });
    rowOf(S, sp, -4.6, 2.2, 34, 0.1, (q, t) => scute(S, q, 0.05, 0.075, 0.035 * (0.6 + Math.sin(Math.PI * t))));
    return { teeth: { z0: 0.34, z1: 0.93, y: -0.15, jy: -0.21, n: 12, len: 0.075 } };
  },
  carno(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, theroTrunk(), { head: 1.02, hy: 0.0, hz: 0.08 })); pubis(S, h); birdLeg(S, sp, { mass: 1.05 }); arm(S, sp, { girdle: 0.9 }); neckFolds(S, sp, 0.006, 10);
    K.skull(S, [[-0.05, 0.18, -0.14, 0.16, 2.2], [0.1, 0.25, -0.18, 0.215, 2.6], [0.26, 0.275, -0.19, 0.215, 2.9], [0.4, 0.265, -0.19, 0.18, 2.9], [0.55, 0.235, -0.18, 0.148, 2.8], [0.7, 0.18, -0.17, 0.138, 2.7], [0.82, 0.1, -0.15, 0.115, 2.6], [0.9, 0.02, -0.12, 0.08, 2.4]]);
    K.ball([0.15, -0.04, 0.06], [0.1, 0.16, 0.14], { k: 0.07 }); K.cut([0.2, 0.04, 0.58], [0.05, 0.07, 0.08], { k: 0.05 }); K.eye([0.176, 0.105, 0.37, 0.042], { brow: 1, open: 0.72 }); K.line([[0.13, 0.21, 0.4, 0.03], [0.1, 0.19, 0.58, 0.026], [0.07, 0.13, 0.76, 0.02]], { k: 0.03 }); K.nostril([0.09, 0.03, 0.83], 0.022);
    for (const [z, y] of [[0.24, 0.26], [0.33, 0.27]]) K.ball([0.14, y, z], [0.07, 0.07, 0.07], { k: 0.05 }); K.line([[0.185, -0.17, 0.26, 0.022], [0.145, -0.175, 0.5, 0.022], [0.128, -0.165, 0.72, 0.022], [0.05, -0.125, 0.9, 0.018]], { k: 0.015 }); for (let i = 0; i < 8; i++) K.ball([0.03 + (i % 2) * 0.03, 0.25 - i * 0.022, 0.5 + i * 0.045], [0.026, 0.02, 0.024], { k: 0.01 });
    Q.skull(J, [[0.02, -0.055, -0.270, 0.15, 2.5], [0.2, -0.115, -0.300, 0.17, 2.6], [0.4, -0.140, -0.290, 0.14, 2.6], [0.62, -0.140, -0.270, 0.118, 2.5], [0.84, -0.095, -0.215, 0.075, 2.3]]);
    for (const a of [0.35, 0.8, 1.2]) rowOf(S, sp, -2.6, 1.7, 22, a, (q, t, i) => i % 2 ^ (a > 0.7 && a < 1) && scute(S, q, 0.05, 0.062, 0.026 * (0.4 + 0.7 * Math.sin(Math.PI * t)), { up: 0.05, k: 0.02 }));
    return { teeth: { z0: 0.36, z1: 0.84, y: -0.15, jy: -0.2, n: 11, len: 0.055 }, parts(b, q, { sp: s2 }) { for (const s of [1, -1]) { const m = M([0.33, 0.25, 0.17]); cone(m, s2.hp([0.13 * s, 0.24, 0.28]), [0.75 * s, 0.75, -0.12], 0.36 * s2.d.hl, 0.085 * s2.d.hl, { n: 10, sides: 12, ring: 26, k0: 0.6, curl: [0, 0.55, 0.05], flat: 0.15 }, q); b.addPart(m, "head"); } } };
  },
  raptor(S, J, sp) { return maniraptor(S, J, sp, 1); },
  compy(S, J, sp) { const r = maniraptor(S, J, sp, 0); r.tris = 16000; return r; },
  spino(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, theroTrunk({ f: (n, i, r) => { if (n === "tail") { r[2] *= [1, 1.35, 1.8, 2.3, 2.6, 2][i]; r[3] *= [1, 1.2, 1.45, 1.8, 2.0, 1.5][i]; r[4] *= 0.8; } return r; } }), { head: 0.95, hz: 0.04 })); pubis(S, h); birdLeg(S, sp, { mass: 1 }); arm(S, sp, { girdle: 1 }); neckFolds(S, sp, 0.006, 12);
    K.skull(S, [[-0.04, 0.12, -0.1, 0.1, 2.2], [0.1, 0.155, -0.115, 0.13, 2.5], [0.24, 0.155, -0.12, 0.12, 2.7], [0.36, 0.13, -0.115, 0.09, 2.6], [0.52, 0.075, -0.11, 0.065, 2.5], [0.68, 0.035, -0.11, 0.054, 2.4], [0.8, 0.015, -0.1, 0.05, 2.4], [0.9, 0.012, -0.115, 0.06, 2.4], [0.985, -0.015, -0.115, 0.045, 2.2]]);
    K.ball([0.09, -0.03, 0.05], [0.065, 0.1, 0.1], { k: 0.05 }); K.eye([0.112, 0.085, 0.27, 0.025], { brow: 1, open: 0.72 }); K.line([[0, 0.13, 0.28, 0.016], [0, 0.165, 0.36, 0.018], [0, 0.11, 0.5, 0.012]], { k: 0.03 }); K.nostril([0.05, 0.03, 0.6], 0.016); K.line([[0.1, -0.1, 0.28, 0.013], [0.064, -0.105, 0.5, 0.012], [0.052, -0.095, 0.76, 0.012], [0.058, -0.11, 0.9, 0.014], [0.02, -0.105, 0.985, 0.012]], { k: 0.012 }); K.cut([0.11, 0.0, 0.4], [0.03, 0.035, 0.06], { k: 0.03 });
    Q.skull(J, [[0.02, -0.042, -0.176, 0.09, 2.4], [0.2, -0.072, -0.186, 0.105, 2.5], [0.4, -0.082, -0.171, 0.07, 2.5], [0.62, -0.080, -0.156, 0.05, 2.4], [0.8, -0.074, -0.151, 0.048, 2.4], [0.93, -0.082, -0.161, 0.055, 2.3], [0.985, -0.097, -0.146, 0.035, 2.2]]);
    return { teeth: { z0: 0.3, z1: 0.965, y: -0.095, jy: -0.12, n: 17, len: 0.05 }, claws: { hand: 6.5 }, parts(b, q, { top }) { sail(b, q, top); } };
  },
  galli(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { r = theroTrunk({ throat: 0.95 })(n, i, r); if (r && n === "neck") { const e = i === 0 ? 0.92 : i === 9 ? 0.82 : 0.76; for (const c of [2, 3, 4]) r[c] *= e; } return r; }, { head: 0.9 })); pubis(S, h, 0.8); birdLeg(S, sp, { mass: 0.95 }); arm(S, sp, { girdle: 0.8 }); neckFolds(S, sp, 0.003, 16);
    K.skull(S, [[-0.05, 0.13, -0.1, 0.12, 2.1], [0.12, 0.2, -0.12, 0.15, 2.2], [0.3, 0.195, -0.115, 0.145, 2.4], [0.46, 0.12, -0.105, 0.095, 2.4], [0.65, 0.055, -0.1, 0.065, 2.3], [0.85, 0.0, -0.095, 0.05, 2.3], [1.0, -0.045, -0.095, 0.03, 2.1]]); K.eye([0.125, 0.07, 0.3, 0.06], { lid: 1.25, open: 0.86 }); K.nostril([0.055, 0.01, 0.72], 0.016); K.line([[0.1, 0.15, 0.4, 0.02], [0.05, 0.09, 0.62, 0.014]], { k: 0.03 });
    Q.skull(J, [[0.02, -0.035, -0.150, 0.09, 2.2], [0.25, -0.075, -0.160, 0.095, 2.3], [0.5, -0.075, -0.145, 0.065, 2.3], [0.8, -0.070, -0.125, 0.045, 2.2], [0.97, -0.067, -0.105, 0.028, 2.1]]);
    return { paint: beak(0.6, [0.2, 0.15, 0.1]), claws: { len: 2.2 }, parts: (b, q, o) => plumage(b, q, o, 2) };
  },
  dryo(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, theroTrunk({ f: (n, i, r) => { if (n === "spine" && i === 1) r[3] *= 1.08; return r; } }), { head: 0.95 })); birdLeg(S, sp, { mass: 1.05 }); arm(S, sp); neckFolds(S, sp, 0.004, 10);
    K.skull(S, [[-0.05, 0.13, -0.11, 0.12, 2.2], [0.12, 0.185, -0.13, 0.155, 2.4], [0.3, 0.185, -0.13, 0.145, 2.5], [0.48, 0.14, -0.12, 0.11, 2.5], [0.68, 0.08, -0.115, 0.085, 2.4], [0.86, 0.015, -0.12, 0.062, 2.3], [0.97, -0.05, -0.125, 0.035, 2.1]]); K.eye([0.132, 0.06, 0.31, 0.056], { lid: 1.3, open: 0.84, brow: 1 }); K.nostril([0.06, 0.005, 0.82], 0.018); K.line([[0.14, -0.08, 0.25, 0.03], [0.105, -0.095, 0.5, 0.022]], { k: 0.03 });
    Q.skull(J, [[0.02, -0.040, -0.166, 0.1, 2.3], [0.25, -0.080, -0.181, 0.11, 2.4], [0.5, -0.085, -0.166, 0.085, 2.4], [0.75, -0.085, -0.146, 0.062, 2.3], [0.93, -0.080, -0.121, 0.035, 2.1]]);
    return { paint: beak(0.78), claws: { len: 2 } };
  },
  para(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") { r[2] *= [1.08, 1.02, 0.96][i]; r[3] *= [0.98, 1.18, 1.05][i]; r[4] *= [0.78, 0.95, 0.88][i]; } if (n === "tail") { r[2] *= [1.1, 1.2, 1.25, 1.2, 1.1, 1][i]; r[3] *= [1.1, 1.25, 1.25, 1.2, 1.1, 1][i]; r[4] *= 0.72; } if (n === "neck") { r[2] *= [1.15, 1.2, 1.1, 1][Math.min(3, i)]; r[4] *= 0.86; } return r; }, { head: 0.98 })); birdLeg(S, sp, { mass: 1.08 }); slimLeg(S, sp, true, { mass: 1.25, paw: 0.9 }); neckFolds(S, sp, 0.005, 10);
    K.skull(S, [[-0.05, 0.16, -0.14, 0.13, 2.2], [0.1, 0.2, -0.17, 0.165, 2.4], [0.28, 0.2, -0.175, 0.155, 2.5], [0.45, 0.17, -0.165, 0.12, 2.5], [0.62, 0.11, -0.15, 0.095, 2.4], [0.78, 0.04, -0.145, 0.095, 2.3], [0.9, -0.03, -0.155, 0.12, 2.3], [0.98, -0.09, -0.165, 0.09, 2.1]]);
    S.limb([[...K.P([0, 0.08, 0.62]), 0.06 * K.l], [...K.P([0, 0.19, 0.42]), 0.082 * K.l], [...K.P([0, 0.29, 0.1]), 0.098 * K.l], [...K.P([0, 0.4, -0.3]), 0.098 * K.l], [...K.P([0, 0.47, -0.68]), 0.085 * K.l], [...K.P([0, 0.48, -0.95]), 0.068 * K.l]], { flat: 0.55, k: 0.05 * K.l, n: 10 }); S.limb([[...K.P([0, 0.2, -0.02]), 0.03 * K.l], [...K.P([0, 0.24, -0.25]), 0.03 * K.l], [...K.P([0, 0.34, -0.55]), 0.03 * K.l]], { flat: 0.4, k: 0.12 * K.l });
    K.eye([0.142, 0.075, 0.3, 0.038], { brow: 1, open: 0.76 }); K.nostril([0.075, -0.02, 0.8], 0.028); K.line([[0.15, -0.1, 0.15, 0.05], [0.125, -0.12, 0.35, 0.036], [0.09, -0.13, 0.6, 0.02]], { k: 0.05 });
    Q.skull(J, [[0.0, -0.060, -0.238, 0.12, 2.4], [0.2, -0.110, -0.248, 0.125, 2.5], [0.45, -0.110, -0.218, 0.095, 2.5], [0.7, -0.100, -0.178, 0.08, 2.3], [0.86, -0.105, -0.168, 0.1, 2.2], [0.94, -0.115, -0.163, 0.075, 2.1]]);
    return { paint: beak(0.84, [0.17, 0.14, 0.1]), claws: { len: 1.0, rad: 0.85, claw: [0.16, 0.13, 0.1], curl: -0.2, lift: -0.2 } };
  },
  trike(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") { r[3] *= [1.0, 1.12, 1.04][i]; r[5] = 2.3; } if (n === "neck") { r[2] *= 1.1; r[3] *= 1.25; r[4] *= 1.05; } return r; }, { head: 1.0 })); pillar(S, sp, false, { mass: 1.08, foot: 1.15 }); pillar(S, sp, true, { mass: 1.12, foot: 1.12, fan: 1.05 });
    K.skull(S, [[-0.1, 0.24, -0.2, 0.22, 2.3], [0.08, 0.26, -0.24, 0.255, 2.6], [0.26, 0.24, -0.24, 0.24, 2.8], [0.42, 0.2, -0.235, 0.19, 2.7], [0.58, 0.15, -0.225, 0.14, 2.5], [0.74, 0.1, -0.22, 0.105, 2.4], [0.88, 0.02, -0.235, 0.075, 2.2], [1.0, -0.1, -0.27, 0.042, 2.0], [1.05, -0.2, -0.31, 0.024, 2]]);
    const rim = frill(S, sp, { c: [0, 0.36, -0.2], tilt: 0.72, w: 0.64, h: 0.6, t: 0.045, bow: 0.12, back: 0.12, n: 12, scal: 0.02 }); for (let i = 0; i < 10; i++) { const a = -0.42 + (i / 9.5) * (Math.PI / 2 + 0.42), p = rim(a, 1.0); S.ball(p, [0.058 * K.l, 0.052 * K.l, 0.04 * K.l], { k: 0.045 * K.l }); } S.limb([[...rim(Math.PI / 2, 0.15), 0.05 * K.l], [...rim(Math.PI / 2, 0.55), 0.045 * K.l], [...rim(Math.PI / 2, 0.92), 0.03 * K.l]], { k: 0.09 * K.l });
    for (let i = 0; i < 4; i++) K.ball([0, 0.52 + i * 0.09, -0.24 - i * 0.075], [0.035, 0.03, 0.035], { k: 0.03 });
    K.ball([0.16, 0.24, 0.27], [0.085, 0.1, 0.09], { k: 0.06 }); K.ball([0, 0.13, 0.74], [0.06, 0.07, 0.08], { k: 0.05 }); K.line([[0.24, -0.1, 0.12, 0.07], [0.25, -0.16, 0.02, 0.055], [0.29, -0.2, -0.06, 0.035]], { k: 0.05 }); K.line([[0.2, -0.12, 0.25, 0.055], [0.14, -0.15, 0.5, 0.04]], { k: 0.05 });
    K.eye([0.222, 0.1, 0.33, 0.033], { brow: 1, open: 0.7, lid: 1.7 }); K.nostril([0.082, 0.0, 0.8], 0.04, { tilt: 0.2 });
    Q.skull(J, [[-0.02, -0.120, -0.340, 0.18, 2.5], [0.2, -0.170, -0.360, 0.17, 2.6], [0.45, -0.170, -0.330, 0.12, 2.5], [0.68, -0.165, -0.290, 0.085, 2.3], [0.86, -0.175, -0.260, 0.05, 2.1], [0.93, -0.185, -0.240, 0.03, 2]]);
    folds(S, [-h, 0.7 * h, 0.3 * h], [h, 1.2 * h, 1.4 * h], 0.012, 5.5, [0, 0.3, 1], (x, y, z) => smooth(0.7 * h, 1.0 * h, z) * smooth(1.35 * h, 1.2 * h, z)); for (const a of [0.3, 0.75, 1.15]) rowOf(S, sp, -0.8, 2.1, 11, a, (q, t, i) => scute(S, { p: q.p, n: q.n }, 0.075 + ((i * 7) % 5) * 0.012, 0.085 + ((i * 3) % 4) * 0.012, 0.028, { up: -0.25, k: 0.03 }));
    return { paint: beak(0.82, [0.16, 0.13, 0.095]), tris: 40000, parts(b, q, { sp: s2 }) { const l = s2.d.hl; for (const s of [1, -1]) { const m = M([0.5, 0.42, 0.3]); cone(m, s2.hp([0.155 * s, 0.25, 0.26]), [0.2 * s, 0.75, 0.75], 0.95 * l, 0.088 * l, { n: 18, sides: 14, ring: 40, k0: 0.45, pow: 0.62, curl: [0.12 * s, -0.55, 0.45] }, q); b.addPart(m, "head"); } const m = M([0.46, 0.38, 0.27]); cone(m, s2.hp([0, 0.13, 0.75]), [0, 0.9, 0.45], 0.26 * l, 0.07 * l, { n: 8, sides: 12, ring: 22, k0: 0.45, curl: [0, 0.2, -0.35], flat: 0.2 }, q); b.addPart(m, "head"); } };
  },
  lepto(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") r[3] *= [1, 1.12, 1.05][i]; if (n === "neck") { r[2] *= 1.1; r[3] *= 1.15; } return r; }, { head: 1 })); slimLeg(S, sp, false, { mass: 1.05, paw: 1.0 }); slimLeg(S, sp, true, { mass: 1.05, paw: 0.95 });
    K.skull(S, [[-0.08, 0.2, -0.18, 0.2, 2.3], [0.1, 0.26, -0.21, 0.24, 2.6], [0.28, 0.25, -0.215, 0.225, 2.7], [0.45, 0.19, -0.21, 0.165, 2.6], [0.62, 0.12, -0.2, 0.115, 2.4], [0.78, 0.03, -0.205, 0.075, 2.2], [0.92, -0.09, -0.24, 0.04, 2]]);
    const rim = frill(S, sp, { c: [0, 0.24, -0.1], tilt: 0.95, w: 0.4, h: 0.42, t: 0.045, bow: 0.1, back: 0.05, n: 8, scal: 0.012, k: 0.09 }); S.limb([[...rim(Math.PI / 2, 0.1), 0.04 * K.l], [...rim(Math.PI / 2, 0.95), 0.03 * K.l]], { k: 0.09 * K.l }); K.line([[0.2, -0.08, 0.18, 0.07], [0.3, -0.12, 0.1, 0.04]], { k: 0.05 }); K.line([[0.17, 0.02, 0.45, 0.03], [0.1, -0.05, 0.68, 0.02]], { k: 0.04 });
    K.eye([0.192, 0.095, 0.34, 0.05], { brow: 1, open: 0.78, lid: 1.4 }); K.nostril([0.075, 0.0, 0.72], 0.026);
    Q.skull(J, [[0.0, -0.090, -0.270, 0.15, 2.4], [0.2, -0.140, -0.290, 0.15, 2.5], [0.45, -0.145, -0.270, 0.11, 2.4], [0.66, -0.145, -0.230, 0.07, 2.2], [0.82, -0.150, -0.205, 0.035, 2]]);
    rowOf(S, sp, -0.9, 0.5, 26, 0.0, (q, t) => S.limb([[...q.p, 0.012], [q.p[0], q.p[1] + 0.03 * Math.sin(Math.PI * (0.15 + t * 0.8)), q.p[2] - 0.012, 0.005]], { k: 0.006 }));
    return { paint: beak(0.72, [0.15, 0.12, 0.09]), claws: { len: 1.5, rad: 0.6 } };
  },
  stego(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") { r[3] *= [1.0, 1.14, 1.02][i]; } if (n === "neck") { r[3] *= 1.1; const e = i === 9 ? 0.6 : i === 2 ? 0.8 : 1; for (const c of [2, 3, 4]) r[c] *= e; } if (n === "tail") r[2] *= 1.05; return r; }, { head: 0.95 })); pillar(S, sp, false, { mass: 1.05, foot: 1.12 }); pillar(S, sp, true, { mass: 1.15, foot: 1.12 });
    K.skull(S, [[-0.05, 0.14, -0.13, 0.13, 2.2], [0.12, 0.17, -0.15, 0.16, 2.4], [0.32, 0.17, -0.145, 0.15, 2.5], [0.52, 0.135, -0.14, 0.115, 2.4], [0.72, 0.085, -0.135, 0.09, 2.3], [0.88, 0.02, -0.14, 0.072, 2.2], [0.98, -0.05, -0.145, 0.045, 2]]); K.eye([0.142, 0.07, 0.37, 0.036], { brow: 1, open: 0.74 }); K.nostril([0.07, 0.03, 0.86], 0.024); K.line([[0.13, -0.09, 0.2, 0.05], [0.1, -0.11, 0.5, 0.03]], { k: 0.04 });
    Q.skull(J, [[0.0, -0.065, -0.202, 0.11, 2.3], [0.25, -0.100, -0.212, 0.115, 2.4], [0.55, -0.100, -0.187, 0.085, 2.3], [0.8, -0.100, -0.162, 0.06, 2.2], [0.93, -0.105, -0.147, 0.035, 2]]);
    neckFolds(S, sp, 0.006, 9); for (let i = 0; i < 26; i++) { const at = onTrunk(S, sp), z = 2.5 + (i % 9) * 0.13, a = 2.35 + Math.floor(i / 9) * 0.28; scute(S, at(z + (i % 2) * 0.03, a), 0.05, 0.06, 0.026, { up: -0.1, k: 0.02 }); }
    return { paint: beak(0.8, [0.14, 0.115, 0.085]), tris: 38000, parts(b, q, { top }) { const n = 17; for (let i = 0; i < n; i++) { const t = i / (n - 1), z = lerp(3.4, -2.95, t), tp = top(z), hh = 0.2 + 0.92 * Math.pow(Math.sin(Math.PI * clamp(0.1 + t * 0.86)), 1.3), s = i % 2 ? 1 : -1, m = M(); m.push(s * 0.1, tp.y - 0.1, z, 0, 0, -s * 0.16); plate(m, hh, hh * 0.98, 0.075 * (0.4 + hh * 0.6), q); m.pop(); b.addPart(m, () => tp.w, 6); } for (const [z, s] of [[-3.22, 1], [-3.22, -1], [-3.6, 1], [-3.6, -1]]) { const m = M([0.52, 0.44, 0.32]), tp = top(z); cone(m, [s * 0.05, tp.y - tp.r * 0.8, z], [s, 0.42, -0.62], 0.85, 0.08, { n: 10, sides: 11, ring: 24, k0: 0.45, curl: [0, 0.1, -0.25] }, q); b.addPart(m, z < -3.4 ? "tail4" : "tail3"); } } };
  },
  anky(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") { r[2] *= 0.95; r[3] *= [0.95, 1.0, 0.95][i]; r[5] = 2.5; } if (n === "neck") { r[4] *= 1.05; r[5] = 2.4; } if (n === "tail") r[5] = 2.3; return r; }, { head: 1.05 })); pillar(S, sp, false, { mass: 1.0, foot: 1.12 }); pillar(S, sp, true, { mass: 1.05, foot: 1.1 });
    K.skull(S, [[-0.08, 0.2, -0.2, 0.28, 2.6], [0.08, 0.24, -0.21, 0.32, 2.9], [0.26, 0.235, -0.2, 0.3, 3], [0.44, 0.205, -0.19, 0.245, 2.8], [0.62, 0.14, -0.185, 0.2, 2.7], [0.78, 0.05, -0.185, 0.165, 2.5], [0.88, -0.05, -0.19, 0.12, 2.3]]); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.05 + (i / 16) * 0.2; K.ball([Math.abs(Math.cos(a)) * r, 0.225 - r * r * 0.9 - Math.max(0, Math.sin(a) * r) * 0.18, 0.26 + Math.sin(a) * r * 1.3], [0.05, 0.028, 0.055], { k: 0.01 }); }
    K.line([[0.26, 0.15, 0.04, 0.08], [0.36, 0.2, -0.1, 0.05], [0.41, 0.22, -0.17, 0.02]], { k: 0.04 }); K.line([[0.27, -0.12, 0.08, 0.075], [0.37, -0.18, -0.03, 0.045], [0.42, -0.21, -0.09, 0.018]], { k: 0.04 }); K.eye([0.268, 0.07, 0.38, 0.034], { brow: 1, open: 0.68, lid: 1.7 }); K.nostril([0.13, -0.02, 0.77], 0.03);
    Q.skull(J, [[0.0, -0.085, -0.244, 0.21, 2.6], [0.25, -0.135, -0.264, 0.21, 2.7], [0.5, -0.140, -0.244, 0.165, 2.5], [0.72, -0.145, -0.219, 0.12, 2.3], [0.82, -0.150, -0.204, 0.085, 2.1]]);
    const at = onTrunk(S, sp); for (let r = 0; r < 15; r++) { const z = lerp(2.55, -2.55, r / 14), sc = Math.min(1, 0.45 + 0.75 * smooth(-2.9, -0.6, z)) * (z > 2.2 ? 0.85 : 1); for (let c = 0; c < 4; c++) { const a = [0.2, 0.62, 1.04, 1.42][c] + (r % 2 ? 0.0 : 0.07); if (z < -1.6 && c === 2) continue; const e = c === 3; scute(S, at(z, a), (e ? 0.13 : 0.125) * sc, (e ? 0.17 : 0.15) * sc, (e ? 0.13 : 0.075) * sc, { keel: e ? 1.3 : 0.5, up: 0.15, k: 0.02 }); if (c < 3) for (const [dz, da] of [[0.17, 0.2], [0.17, 0.02], [0, 0.21]]) scute(S, at(z - dz, a + da), 0.036 * sc, 0.04 * sc, 0.03 * sc, { up: 0.15, k: 0.01 }); } }
    S.ball([0.24, 0.98, -3.5], [0.3, 0.2, 0.36], { k: 0.06, rot: [0, 0.15, 0] }); S.ball([0, 1.0, -3.76], [0.2, 0.17, 0.2], { k: 0.06 }); S.ball([0, 1.1, -3.45], [0.2, 0.1, 0.25], { k: 0.05 });
    return { paint: beak(0.72, [0.15, 0.12, 0.09]), tris: 46000 };
  },
  brachio(S, J, sp) {
    const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
    body(S, sp, trunk(sp, (n, i, r) => { if (n === "spine") { r[3] *= [1.0, 1.08, 1.05][i]; r[5] = 2.2; } if (n === "neck") { r[2] *= [1.0, 1.05, 1.05, 1, 1, 1][i] ?? 1; r[3] *= [1.25, 1.25, 1.2, 1.12, 1.05][i] ?? 1; r[4] *= 0.96; } return r; }, { head: 0.92, hz: 0.12 })); pillar(S, sp, false, { mass: 1.05, foot: 1.18, toe: 0.3 }); pillar(S, sp, true, { mass: 1.2, foot: 1.1, toe: 0.28 });
    K.skull(S, [[-0.06, 0.12, -0.16, 0.14, 2.2], [0.1, 0.18, -0.19, 0.175, 2.4], [0.28, 0.18, -0.18, 0.175, 2.5], [0.46, 0.12, -0.17, 0.155, 2.4], [0.64, 0.02, -0.165, 0.145, 2.4], [0.8, -0.03, -0.165, 0.14, 2.4], [0.92, -0.07, -0.165, 0.105, 2.2]]); K.line([[0, 0.17, 0.22, 0.09], [0, 0.26, 0.36, 0.085], [0, 0.18, 0.5, 0.07], [0, 0.05, 0.62, 0.05]], { flat: 0.75, k: 0.06 }); K.eye([0.165, 0.06, 0.33, 0.036], { brow: 1, open: 0.74 }); K.nostril([0.075, 0.13, 0.52], 0.035); K.line([[0.16, -0.1, 0.12, 0.055], [0.15, -0.13, 0.4, 0.035], [0.135, -0.14, 0.7, 0.03]], { k: 0.04 });
    Q.skull(J, [[0.0, -0.070, -0.246, 0.13, 2.4], [0.25, -0.125, -0.266, 0.14, 2.5], [0.5, -0.125, -0.246, 0.13, 2.5], [0.72, -0.125, -0.231, 0.128, 2.4], [0.87, -0.130, -0.201, 0.085, 2.2]]);
    neckFolds(S, sp, 0.0035, 26); for (const s of [0, 1]) folds(S, [0, 0.35 * h, (s ? 2.9 : -0.6)], [2, 0.75 * h, (s ? 4.2 : 0.9)], 0.02, 5, [0, 1, 0.2], (x, y) => smooth(0.4 * h, 0.5 * h, y) * smooth(0.72 * h, 0.6 * h, y));
    return { tris: 42000, cell: 0.032 };
  },
};
function sail(b, q, top) {
  const n = q < 0.5 ? 14 : 72, hs = q < 0.5 ? 4 : 12, m = M(), z0 = -1.25, z1 = 3.05; for (const f of [1, -1]) { let prev = null; for (let i = 0; i <= n; i++) { const t = i / n, z = lerp(z0, z1, t), tp = top(z), hh = 1.78 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.6) * (0.965 + 0.035 * Math.abs(Math.cos(t * Math.PI * 17))) + 0.02, row = [], rib = Math.pow(Math.abs(Math.cos(t * Math.PI * 17)), 3); for (let j = 0; j <= hs; j++) { const v = j / hs, th = 0.2 * Math.pow(1 - v, 2.4) + 0.012 + rib * 0.034 * (1 - v * 0.7); row.push(m.v(f * th, tp.y - 0.16 + v * hh, z - v * 0.18, f, 0.12, -Math.sin(t * Math.PI * 34) * 0.5, t, v, 0.5 + rib * 0.14 + v * 0.42)); } if (prev) for (let j = 0; j < hs; j++) f > 0 ? m.quad(prev[j], prev[j + 1], row[j + 1], row[j]) : m.quad(prev[j], row[j], row[j + 1], prev[j + 1]); prev = row; } } b.addPart(m, (x, y, z) => top(z).w, 6);
}
/** The small feathered hunters. */
function maniraptor(S, J, sp, feathers) {
  const { h } = sp.d; void h; const K = headKit(S, sp), Q = headKit(J, sp);
  body(S, sp, trunk(sp, theroTrunk(), { head: 0.98 })); pubis(S, h, 0.9); birdLeg(S, sp, { mass: 1.0 }); arm(S, sp, { girdle: 0.9 }); neckFolds(S, sp, 0.004, 10);
  K.skull(S, [[-0.05, 0.13, -0.09, 0.11, 2.2], [0.1, 0.18, -0.11, 0.145, 2.4], [0.26, 0.182, -0.115, 0.14, 2.6], [0.4, 0.145, -0.11, 0.105, 2.6], [0.56, 0.085, -0.105, 0.078, 2.5], [0.72, 0.05, -0.105, 0.066, 2.4], [0.88, 0.02, -0.1, 0.052, 2.3], [0.985, -0.025, -0.09, 0.034, 2.1]]);
  K.ball([0.1, -0.03, 0.05], [0.06, 0.09, 0.1], { k: 0.05 }); K.cut([0.115, 0.03, 0.52], [0.034, 0.036, 0.06], { k: 0.03 }); K.eye([0.128, 0.075, 0.33, 0.044], { brow: 1, open: 0.76, lid: 1.35 }); K.nostril([0.045, 0.0, 0.92], 0.014); K.line([[0.095, 0.13, 0.42, 0.018], [0.06, 0.065, 0.62, 0.013], [0.045, 0.035, 0.85, 0.01]], { k: 0.02 }); K.line([[0.125, -0.1, 0.24, 0.013], [0.085, -0.1, 0.5, 0.013], [0.06, -0.1, 0.78, 0.012], [0.02, -0.085, 0.975, 0.01]], { k: 0.012 });
  Q.skull(J, [[0.02, -0.037, -0.166, 0.09, 2.3], [0.2, -0.067, -0.181, 0.11, 2.4], [0.4, -0.077, -0.166, 0.082, 2.4], [0.62, -0.077, -0.151, 0.06, 2.3], [0.82, -0.072, -0.136, 0.046, 2.2], [0.94, -0.062, -0.111, 0.028, 2.1]]);
  return { teeth: { z0: 0.36, z1: 0.94, y: -0.09, jy: -0.11, n: 13, len: 0.036 }, claws: { hand: 5 }, parts(b, q, o) { if (!feathers) return; plumage(b, q, o, 1); const L = o.sp.d.rear; for (const s of ["L", "R"]) { const sg = s === "L" ? 1 : -1, m = M(CLAW); cone(m, [L.x * 1.06 * sg - sg * L.r[3] * 0.9, L.toe[0] * 1.35, L.toe[1] + L.tl * 0.2], [0, 0.7, 0.8], L.tl * 0.62, L.r[3] * 0.55, { curl: [0, -2.1, 0.2], n: 8, sides: 8, k0: 0.8 }, q); b.addPart(m, "toR" + s); } } };
}
/** Direction along the surface, lifted a little off it. */
function lie(n, d, up) { const q = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; return d.map((v, i) => v - n[i] * q + n[i] * up); }
/** Coat of feathers: wings on the arms, a tail fan and overlapping cover along neck, back and thighs. */
function plumage(b, q, { top, body, sp }, kind) {
  const { d, hd } = sp, h = d.h, a = d.arm, r = new RNG(5), st = q < 0.5 ? 2 : 1;
  for (const s of [1, -1]) { const f = s > 0 ? "L" : "R", m = M(), x = a.x * 1.35 * s; for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i += st) { const t = i / 11; feather(m, [x * (1 + k * 0.06), lerp(a.el[0], a.wr[0], t) + h * 0.012 * k, lerp(a.el[1], a.wr[1], t)], [s * 0.5, -0.2 - t * 0.35, -1], [s * 0.4, 1, 0], h * (0.24 + t * 0.16) * (kind === 2 ? 0.7 : 1) * (k ? 0.55 : 1), h * 0.055, 0.85 + k * 0.12, q); } b.addPart(m, "fa" + f, 3); const u = M(); for (let i = 0; i < 7; i += st) { const t = i / 6; feather(u, [lerp(a.x, a.x * 1.35, t) * s * 1.1, lerp(a.sh[0], a.el[0], t), lerp(a.sh[1], a.el[1], t)], [s * 0.35, -0.5, -1], [s, 0.6, 0], h * 0.17 * (kind === 2 ? 0.7 : 1), h * 0.055, 0.95, q); } b.addPart(u, "ua" + f, 3); }
  const n = d.tail.length; for (let k = Math.max(1, n - 4); k < n; k++) { const m = M(), t = d.tail[k], pv = d.tail[k - 1]; for (let i = 0; i < 6; i += st) for (const s of [1, -1]) { const u = i / 6; feather(m, [s * t[2] * 0.4, lerp(pv[1], t[1], u) + t[2] * 0.3, lerp(pv[0], t[0], u)], [s * (0.55 - 0.3 * (k / n)), 0.04, -1], [s * 0.1, 1, 0.05], h * 0.25 * (0.6 + 0.6 * (k / n)) * (kind === 2 ? 0.65 : 1), h * 0.06, 0.9 + 0.1 * (i % 2), q); } b.addPart(m, "tail" + (k - 1), 3); }
  // cover feathers grow out of the sculpted surface, lying back like roof tiles
  const parts = {}, taken = new Map(), gap = h * (q < 0.5 ? 0.075 : 0.036), key = (p) => p.map((v) => Math.floor(v / gap)).join(); const P = body.p, N = body.n; for (let i = 0; i < P.length; i += 3) { const p = [P[i], P[i + 1], P[i + 2]], nn = [N[i], N[i + 1], N[i + 2]], z = p[2], u = Math.hypot(p[0], p[1] - hd[1], z - hd[2]) / d.hl, neck = z > d.spine[2][0]; if (z < d.tail[2][0] || nn[1] < (neck ? -0.75 : -0.35) || p[1] < h * (z > d.rear.x + 0.1 * h ? 0.72 : 0.66) || z > hd[2] + d.hl * 0.16 || r.next() < 0.1) continue; const kk = key(p); if (taken.has(kk)) continue; taken.set(kk, 1); if (d.arm && Math.abs(p[0]) > a.x * 0.98 && z > a.sh[1] - h * 0.08 && p[1] < a.sh[0] + h * 0.02) continue; const tp = top(Math.min(z, d.neck.at(-1)[0])), w = u < 1.0 && z > hd[2] - d.hl * 0.35 ? [["head", 1]] : tp.w, id = w.map((x) => x[0]).join(), e = (parts[id] ||= { m: M(), z: [] }); const fine = u < 0.9 ? 0.55 : 1, L = h * r.range(0.075, 0.105) * fine; feather(e.m, p.map((v, j) => v + nn[j] * h * 0.003), lie(nn, neck ? [0, -0.85, -0.5] : [0, -0.12, -1], 0.13), nn, L, h * 0.046 * fine, r.range(0.82, 1.08), q < 0.5 ? 0.4 : 0.45); e.w = w; } for (const k in parts) b.addPart(parts[k].m, (x, y, z) => (parts[k].w[0][0] === "head" ? [["head", 1]] : top(Math.min(z, d.neck.at(-1)[0])).w), 3);
  if (q >= 0.5) { const m = M(); for (let i = 0; i < 16; i++) { const t = i / 15; feather(m, sp.hp([((i % 3) - 1) * 0.045, 0.175 - t * 0.05, 0.22 - t * 0.38]), [((i % 3) - 1) * 0.2, -0.5 - t * 0.5, -1], [0, 1, 0.3], d.hl * (0.16 + t * 0.1), d.hl * 0.09, 1, q); } b.addPart(m, "head", 3); }
}
export { clamp, at, neckFolds };
