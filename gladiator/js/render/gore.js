/* Gladiator · render/gore.js: open wounds, blood, and what comes out. Painted by relief.js into the part of the body that was hit, so a cut has lips,
   depth and something at the bottom of it, blood stands on the skin and runs, and all of it moves with the limb. wear.js decides what goes where. */
(function (GL) {
  "use strict";
  const U = GL.U, R = GL.Relief, M = R.M, An = GL.Anatomy, Go = (GL.Gore = {}), PI = Math.PI, clamp = U.clamp, { mix } = An;
  const RED = (Go.RED = { deep: "#4a0604", blood: "#8f120a", bright: "#b01c10", dry: "#4d150c", meat: "#a3271c", pale: "#cf6a54", fat: "#e0b566", bone: "#eadfc4", gut: "#b0655a", gut2: "#7c2b29" });
  Go.on = () => !!GL.set.blood && GL.set.gore !== 0;

  /* ---- shapes ---- */
  const smooth = (L, shut) => { const p = new Path2D(), n = L.length; if (shut) L.forEach((q, i) => { const z = L[(i + 1) % n], x = (q[0] + z[0]) / 2, y = (q[1] + z[1]) / 2; i ? p.quadraticCurveTo(q[0], q[1], x, y) : p.moveTo(x, y); }); else L.forEach((q, i) => { if (!i) return p.moveTo(q[0], q[1]); const z = L[i + 1]; z ? p.quadraticCurveTo(q[0], q[1], (q[0] + z[0]) / 2, (q[1] + z[1]) / 2) : p.lineTo(q[0], q[1]); }); if (shut) p.closePath(); return p; };
  Go.smooth = smooth;
  const blob = (r, x, y, rx, ry, n = 11, rough = 0.5) => { const L = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, q = 1 - rough / 2 + r() * rough; L.push([x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q]); } return smooth(L, 1); };
  Go.blob = blob;
  const disc = (x, y, a, b = a) => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, 7); return p; };
  /* the line a blade leaves: pointed at both ends, wide where it went deepest */
  const rift = (r, x, y, a, len, w, bend = 0, rough = 0.3) => {
    const n = 11, C = Math.cos(a), Q = Math.sin(a), P = []; let j = 0; for (let i = 0; i <= n; i++) { const u = i / n, t = (u - 0.5) * len; j = j * 0.4 + (r() - 0.5) * rough * w; const o = Math.sin(u * PI) * bend + j; P.push([x + C * t - Q * o, y + Q * t + C * o, w * 0.5 * Math.pow(Math.sin(PI * clamp(u, 0.02, 0.98)), 0.7) * (0.78 + r() * 0.44)]); }
    const at = (k) => smooth(P.map((q) => [q[0] - Q * q[2] * k, q[1] + C * q[2] * k]).concat(P.map((q) => [q[0] + Q * q[2] * k, q[1] - C * q[2] * k]).reverse()), 1); return { P, C, Q, at, s: smooth(P) };
  };
  /* blood finds its way down: a thread that narrows, wanders and ends in a bead */
  const run = (K, r, x, y, w, len, dir, col, up) => {
    const C = Math.cos(dir), Q = Math.sin(dir), n = 6, L = [], O = []; let o = 0; for (let i = 0; i <= n; i++) { const u = i / n, k = w * (0.62 - u * 0.3) * (0.8 + r() * 0.4); o += (r() - 0.5) * w * 0.9; const px = x + C * len * u - Q * o, py = y + Q * len * u + C * o; L.push([px - Q * k, py + C * k]); O.unshift([px + Q * k, py - C * k]); if (i === n) K.coat(disc(px, py, w * 0.62, w * 0.72), col, 0.96, up * 1.5); } K.coat(smooth(L.concat(O), 1), col, 0.94, up);
  };
  Go.run = run;

  /* ---- wounds. q: { k, x, y, a, s 0..1, seed, dry }. o: skin, hard (armor lies there), dir (which way is down), bone, lim (how long it may be) ---- */
  const KIND = {
    gash(K, r, q, o) {
      const d = q.s, len = Math.min(o.lim, o.big * (0.5 + d * 0.75)), w = len * (0.13 + d * 0.19), b = (r() - 0.5) * len * 0.2, D = q.dry, G = rift(r, q.x, q.y, q.a, len, w, b);
      const bl = D ? RED.dry : RED.blood; if (!o.hard) { K.blush(q.x, q.y, len * 0.78, w * 2.6, q.a, "#6b1a2a", 0.5); K.blush(q.x, q.y, len * 0.6, w * 1.7, q.a, "#a0261a", 0.6); }
      /* the sheet that wells over the lower lip */ if (d > 0.25) K.coat(blob(r, q.x + Math.cos(o.dir) * w * 0.9, q.y + Math.sin(o.dir) * w * 0.9, len * 0.38, w * (0.9 + d), 10, 0.7), bl, 0.9, D ? 0.1 : 0.35, D ? M.skin : M.wet);
      const n = 1 + Math.round(d * 3.4 * o.wet); for (let i = 0; i < n; i++) { const z = G.P[2 + Math.floor(r() * 8)]; run(K, r, z[0], z[1], (0.7 + d * 0.9) * o.k, (5 + d * 20 * (0.4 + r())) * o.k, o.dir + (r() - 0.5) * 0.3, bl, D ? 0.15 : 0.5); }
      /* lips: skin pulled back and swollen, or the torn edge of a plate */
      if (o.hard) { K.ridge(G.at(1.7), 0.8 * o.k, 1.1, "#e8dcc0", 0.35); K.cut(G.at(1.5), 0.7 * o.k, 1, 0.4); } else { K.tint(G.at(1.75), mix(o.skin, "#c8452f", 0.62), 0.92); K.ridge(G.at(1.65), 0.9 * o.k, 1.1); }
      const I = G.at(1.12); K.tint(I, D ? "#3a0a06" : "#6e0f0a", 1); K.mat(I, M.wet); K.cut(G.s, w * 0.95, 2.1, 0); K.cut(G.s, w * 0.5, 2.4, 0.72, "#1d0302");
      /* what a deep one shows: strings of muscle, a rim of fat, and bone */
      if (Go.on() && d > 0.38) { K.in(I, () => { for (let i = 1; i < G.P.length - 1; i++) for (const e of [-1, 1]) { const z = G.P[i], h = z[2]; K.ridge(`M${z[0] - G.Q * h * e} ${z[1] + G.C * h * e} L${z[0] - G.Q * h * e * 0.25 + (r() - 0.5) * 0.5} ${z[1] + G.C * h * e * 0.25}`, 0.42 * o.k, 0.9, r() < 0.5 ? RED.meat : "#c4402e", 0.9); } }); if (d > 0.5 && !o.hard) for (let i = 2; i < G.P.length - 2; i++) { const z = G.P[i], h = z[2] * 0.98; if (r() < 0.75) { const p = disc(z[0] + G.Q * h, z[1] - G.C * h, (0.34 + r() * 0.3) * o.k); K.coat(p, RED.fat, 0.9, 0.7); } } if (d > 0.68 && o.bone) { const z = rift(r, q.x, q.y, q.a, len * 0.44, w * 0.42, b * 0.6, 0.1); K.coat(z.at(1), RED.bone, 1, 1.6); K.cut(z.s, w * 0.06, 0.6, 0.3, "#7a5638"); K.ink(z.at(1.1), RED.deep, 0.4 * o.k, 0.8); } }
    },
    stab(K, r, q, o) {
      const z = (1.1 + q.s * 1.9) * o.k, D = q.dry, bl = D ? RED.dry : RED.blood; if (!o.hard) { K.blush(q.x, q.y, z * 3.6, z * 3, 0.2, "#6b1a2a", 0.55); K.blush(q.x, q.y, z * 2.4, z * 2, 0, "#a0261a", 0.6); }
      K.coat(blob(r, q.x + Math.cos(o.dir) * z, q.y + Math.sin(o.dir) * z, z * 1.9, z * 1.7, 9, 0.8), bl, 0.9, D ? 0.1 : 0.4, D ? M.skin : M.wet); for (let i = 0; i < 2 + q.s * 3 * o.wet; i++) run(K, r, q.x + (r() - 0.5) * z, q.y, (0.8 + q.s) * o.k, (9 + q.s * 22 * (0.4 + r())) * o.k, o.dir + (r() - 0.5) * 0.24, bl, D ? 0.15 : 0.55);
      const e = blob(r, q.x, q.y, z * 1.45, z * 1.15, 9, 0.5); if (o.hard) K.ridge(e, 0.8 * o.k, 1.3, "#e8dcc0", 0.4); else { K.tint(e, mix(o.skin, "#c8452f", 0.66), 0.95); K.ridge(e, 0.8 * o.k, 1.2); } const i = blob(r, q.x, q.y, z, z * 0.72, 9, 0.3); K.tint(i, "#4a0705", 1); K.mat(i, M.wet); K.bump(q.x, q.y, z * 1.2, z, 0, -3); K.tint(disc(q.x, q.y + z * 0.1, z * 0.55, z * 0.4), "#160201", 0.9);
      if (!o.hard) for (let j = 0; j < 7; j++) { const a = j * 0.9 + r() * 0.5; K.cut(`M${q.x + Math.cos(a) * z * 0.8} ${q.y + Math.sin(a) * z * 0.6} L${q.x + Math.cos(a) * z * (1.5 + r() * 0.6)} ${q.y + Math.sin(a) * z * (1.2 + r() * 0.5)}`, 0.34 * o.k, 0.8, 0.5, RED.deep); }
    },
    /* a club does not cut: the skin swells, goes dark and bursts */
    crush(K, r, q, o) {
      const z = (2.6 + q.s * 3.8) * o.k, bl = q.dry ? RED.dry : RED.blood; if (o.hard) { K.bump(q.x, q.y, z * 1.4, z * 1.2, 0, -2.6); for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(); K.cut(`M${q.x + Math.cos(a) * z * 0.7} ${q.y + Math.sin(a) * z * 0.6} L${q.x + Math.cos(a) * z * 1.5} ${q.y + Math.sin(a) * z * 1.3}`, 0.5 * o.k, 0.8, 0.35); } if (q.s > 0.5) run(K, r, q.x, q.y + z * 0.6, 1.1 * o.k, 12 * o.k * q.s, o.dir, bl, 0.4); return; }
      K.bump(q.x, q.y, z * 1.5, z * 1.3, 0, 1.6); for (const [k, c, a] of [[1.9, "#7d5a34", 0.3], [1.5, "#5d2344", 0.62], [0.9, "#7a1a26", 0.7]]) K.blush(q.x + (r() - 0.5), q.y, z * k, z * k * 0.8, r(), c, a); if (q.s < 0.3) return;
      for (let i = 0; i < 3 + q.s * 2; i++) { const a = i * 2.1 + r() * 0.6, G = rift(r, q.x + Math.cos(a) * z * 0.36, q.y + Math.sin(a) * z * 0.3, a, z * (0.8 + r() * 0.5), z * 0.26, 0, 0.6); K.tint(G.at(1.8), "#a33226", 0.8); K.ridge(G.at(1.6), 0.6 * o.k, 0.8); K.tint(G.at(1), RED.deep, 1); K.mat(G.at(1), M.wet); K.cut(G.s, z * 0.16, 2, 0.6, "#1d0302"); } for (let i = 0; i < 1 + q.s * 3 * o.wet; i++) run(K, r, q.x + (r() - 0.5) * z * 0.8, q.y + z * 0.2, (0.8 + q.s * 0.5) * o.k, (5 + q.s * 13 * r()) * o.k, o.dir, bl, 0.45);
    },
    /* somebody else's, or one's own from further up */
    spray(K, r, q, o) { const bl = q.dry ? RED.dry : r() < 0.5 ? RED.blood : RED.bright, n = Math.round(6 + q.s * 16), up = q.dry ? 0.1 : 0.45, m = q.dry ? null : M.wet; for (let i = 0; i < n; i++) { const t = Math.pow(r(), 0.8) * o.big * (0.5 + q.s * 0.6), a = q.a + (r() - 0.5) * 1.1, z = (0.28 + Math.pow(r(), 3) * 1.5) * o.k * (0.7 + q.s * 0.5), p = new Path2D(); p.ellipse(q.x + Math.cos(a) * t - o.big * 0.25 * Math.cos(q.a), q.y + Math.sin(a) * t * 0.9, z * (1 + r() * 1.3), z, a, 0, 7); K.coat(p, bl, 0.94, up, m); if (z > 1 && r() < 0.7) run(K, r, q.x + Math.cos(a) * t - o.big * 0.25 * Math.cos(q.a), q.y + Math.sin(a) * t * 0.9, z * 0.7, (3 + r() * 7) * o.k, o.dir, bl, up); } },
    dirt(K, r, q, o) { const z = (2.2 + q.s * 3.4) * o.k; K.blush(q.x, q.y, z * 1.7, z * 1.2, q.a, "#6e4c26", 0.72); for (let i = 0; i < 9; i++) K.coat(disc(q.x + (r() - 0.5) * z * 2.4, q.y + (r() - 0.5) * z * 1.8, (0.25 + r() * 0.5) * o.k), r() < 0.5 ? "#8a6636" : "#4e3418", 0.75, 0.35, null); },
    dent(K, r, q, o) { const l = (3 + q.s * 7) * o.k, C = Math.cos(q.a) * l, S = Math.sin(q.a) * l, d = `M${q.x - C} ${q.y - S} Q${q.x + S * 0.12} ${q.y - C * 0.12} ${q.x + C} ${q.y + S}`; K.bump(q.x, q.y, l * 0.9, l * 0.55, q.a, -1.5 * q.s); K.cut(d, (0.7 + q.s * 0.7) * o.k, 1.8, 0.5); K.ridge(`M${q.x - C} ${q.y - S + 0.9 * o.k} Q${q.x + S * 0.12} ${q.y - C * 0.12 + 0.9 * o.k} ${q.x + C} ${q.y + S + 0.9 * o.k}`, 0.5 * o.k, 0.8, "#fff0cc", 0.4); },
  };
  Go.wound = (K, q, o) => KIND[q.k](K, U.make(q.seed), q, { k: 1, wet: 1, big: 14, lim: 20, dir: PI / 2, ...o });

  /* ---- what comes out ---- */
  const tube = (K, d, w, col = RED.gut) => { K.strand(d, w * 1.16, 1, -0.5, RED.gut2, 1, M.wet); K.strand(d, w, 2.2, 0, col, 1, M.wet); K.ridge(d, w * 0.72, 0.9); K.ridge(d, w * 0.42, 0.9, "#cc8676", 0.5); K.ridge(d, w * 0.18, 0.5, "#e0a892", 0.42); };
  const veins = (K, r, L, w) => { for (let i = 1; i < L.length - 1; i++) { const [x, y] = L[i], a = Math.atan2(L[i + 1][1] - L[i - 1][1], L[i + 1][0] - L[i - 1][0]) + PI / 2, h = w * 0.46; K.cut(`M${x - Math.cos(a) * h} ${y - Math.sin(a) * h} Q${x + 0.5} ${y} ${x + Math.cos(a) * h} ${y + Math.sin(a) * h}`, 0.5, 0.7, 0.32, "#6e1d20"); if (r() < 0.4) K.ink(`M${x - Math.cos(a) * h * 0.7} ${y - Math.sin(a) * h * 0.7} l${(r() - 0.5) * 3} ${1 + r()}`, "#7d2430", 0.32, 0.7); } };
  /* a loose heap, for the sand; and a rope of it, for as long as somebody is still upright */
  const HEAP = [-30, -20, 60, 28], ROPE = [-13, -7, 28, 52];
  const heap = (K, seed) => { const r = U.make(seed); K.coat; K.fill(blob(r, 0, 1, 25, 5.4, 14, 0.4), RED.blood, { m: M.wet, l: 0.8, b: 1.4 }); for (let j = 0; j < 4; j++) { const L = [], y0 = [0, -3, -6.4, -9][j], n = [9, 8, 7, 5][j], W = [23, 19, 14, 8][j]; for (let i = 0; i < n; i++) L.push([(i / (n - 1) - 0.5) * 2 * W * (j % 2 ? -1 : 1) + (r() - 0.5) * 3, y0 + (i % 2 ? -3.4 : 2.2) + (r() - 0.5) * 2.2]); const w = 5.6 - j * 0.35; tube(K, smooth(L), w, j % 2 ? "#a3554c" : RED.gut); veins(K, r, L, w); } for (let i = 0; i < 10; i++) K.coat(disc((r() - 0.5) * 42, 2 - r() * 11, 0.5 + r() * 1.3, 0.4 + r() * 0.8), i % 3 ? RED.blood : RED.bright, 0.85, 0.5); };
  const rope = (K, seed) => { const r = U.make(seed); const A = [[-3, -3], [-5, 5], [0, 13], [-4, 21], [2, 28], [-2, 35]], B = [[3, -3], [6, 6], [3, 14], [8, 20], [4, 27], [8, 33], [3, 38], [-2, 33]], C = [[0, -4], [1, 4], [5, 9], [0, 15], [-3, 10]]; for (const [L, w] of [[A, 5.2], [B, 5.4], [C, 5]]) { const Q = L.map((q) => [q[0] + (r() - 0.5) * 1.6, q[1]]); tube(K, smooth(Q), w, w > 5.3 ? "#a3554c" : RED.gut); veins(K, r, Q, w); } for (let i = 0; i < 12; i++) run(K, r, (r() - 0.5) * 11, -3 + r() * 22, 1.3, 8 + r() * 12, PI / 2, i % 3 ? RED.blood : RED.deep, 0.5); };
  Go.guts = (q, what, seed = 3) => R.get("GG" + what + seed, q, what === "heap" ? HEAP : ROPE, (K) => (what === "heap" ? heap : rope)(K, seed), { wear: 0 });
  /* the opening itself, on the trunk */
  Go.belly = (K, S, dry) => { const r = U.make(9), G = rift(r, 4, -13, 0.16, 25, 11, 1.4, 0.12); K.coat(blob(r, 5, -5, 14, 9, 12, 0.5), RED.blood, 0.92, 0.3); K.tint(G.at(1.3), mix(S.skin, "#c8452f", 0.6), 0.95); K.ridge(G.at(1.26), 1.1, 1.3); for (let i = 2; i < 10; i++) { const z = G.P[i]; K.coat(disc(z[0] - G.Q * z[2] * -1.05, z[1] - G.C * z[2] * 1.05, 0.5 + r() * 0.4), RED.fat, 0.95, 0.8); } K.tint(G.at(1), "#3a0503", 1); K.mat(G.at(1), M.wet); K.cut(G.s, 9, 1.8, 0); K.in(G.at(1), () => { for (const [L, w] of [[[[-9, -11], [-4, -15], [1, -11], [7, -15], [13, -11]], 4.8], [[[-6, -8], [0, -10.4], [5, -7.6], [12, -9.6]], 4.6]]) { tube(K, smooth(L), w); veins(K, r, L, w); } }); void dry; for (let i = 0; i < 5; i++) run(K, r, -4 + i * 4, -9, 1.5, 8 + r() * 8, PI / 2, RED.blood, 0.55); };

  /* where something used to be. The frame: the limb comes from -x and ends at 0 */
  const stump = (K, S, w, neck) => {
    const r = U.make(neck ? 5 : 11), e = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; e.push([Math.cos(a) * w * 0.42 * (0.85 + r() * 0.35), Math.sin(a) * w * (0.9 + r() * 0.18)]); } const f = smooth(e, 1);
    K.fill(f, mix(S.skin, "#b8402e", 0.6), { m: M.skin, l: 1.4, b: 1.2 }); K.ridge(f, 0.9, 0.9); const q = new Path2D(); q.addPath(f, new DOMMatrix([0.82, 0, 0, 0.86, 0, 0])); K.tint(q, "#7e130c", 1); K.mat(q, M.wet); for (let i = 0; i < 22; i++) { const a = r() * 2 * PI, z = 0.4 + r() * 0.44; K.bump(Math.cos(a) * w * 0.36 * z, Math.sin(a) * w * z, 0.9, 0.8, 0, r() < 0.5 ? 1.6 : -1.6); K.coat(disc(Math.cos(a) * w * 0.36 * z, Math.sin(a) * w * z, 0.4 + r() * 0.4), r() < 0.3 ? RED.fat : RED.meat, 0.7, 0); }
    K.coat(disc(neck ? -0.4 : 0, neck ? -w * 0.18 : 0, w * 0.17, w * (neck ? 0.3 : 0.32)), RED.bone, 1, 2); K.coat(disc(neck ? -0.4 : 0, neck ? -w * 0.18 : 0, w * 0.08, w * 0.15), "#7a2016", 1, 0); K.bump(0, neck ? -w * 0.18 : 0, w * 0.1, w * 0.16, 0, -2); if (neck) { K.coat(disc(0.4, w * 0.38, w * 0.14, w * 0.22), "#d98f78", 1, 1.2); K.tint(disc(0.4, w * 0.38, w * 0.07, w * 0.13), "#1d0302", 1); }
    for (let i = 0; i < 3; i++) { const y = (r() - 0.5) * w * 1.6; K.fill(`M-1 ${y - 0.8} Q${2 + r()} ${y - 0.4} ${2.4 + r() * 1.8} ${y + r()} Q${2 + r()} ${y + 1} -1 ${y + 0.9} Z`, i % 2 ? RED.meat : mix(S.skin, "#a83222", 0.6), { m: M.wet, l: 1.6, b: 0.7 }); }
  };
  Go.stump = (q, S, neck, w) => R.get("GS" + (neck ? 1 : 0) + S.skin + w, q, [-9, -12, 20, 24], (K) => stump(K, S, w, neck), { form: (x, y) => An.round(1 - (y / w) ** 2) * 2 });

  /* skin and flesh next to the place where a limb was parted, painted on what is left of it */
  Go.fray = (K, S, w) => { const r = U.make(17); K.blush(27, 0, 12, 13 * w, 0, "#7a1a10", 0.8); for (let i = 0; i < 5; i++) run(K, r, 28, -6 + i * 3, 1.4, -(6 + r() * 14), 0, RED.blood, 0.5); void S; };
  Go.neck = (K) => { const r = U.make(23); K.rip("M-26 -90 L30 -90 L30 -66 L-26 -61 Z"); K.coat(blob(r, 3, -56, 11, 5, 12, 0.5), RED.blood, 0.94, 0.4); for (let i = 0; i < 9; i++) run(K, r, -9 + i * 2.8, -57 + r() * 3, 1.5 + r(), 14 + r() * 30, PI / 2, i % 3 ? RED.blood : RED.bright, 0.55); };

  /* small pieces that fly and stay where they fall */
  const BIT = [
    (K, r) => { K.fill(blob(r, 0, 0, 5, 3.2, 9, 0.7), RED.meat, { m: M.wet, l: 2.4, b: 2 }); for (let i = 0; i < 4; i++) K.cut(`M-4 ${-2 + i * 1.3} Q0 ${-2.8 + i * 1.5} 4 ${-1.6 + i * 1.2}`, 0.5, 0.8, 0.4, RED.deep); },
    (K, r) => { K.fill(blob(r, 0, 0, 4, 2.8, 8, 0.8), "#8e1c14", { m: M.wet, l: 2.4, b: 1.8 }); K.coat(blob(r, 1, -0.8, 2, 1, 7, 0.5), RED.fat, 0.95, 0.6); },
    (K, r) => { const L = [[-6, 1], [-3, -2], [1, 1.4], [4, -1.6], [6, 1]]; tube(K, smooth(L), 2.6); veins(K, r, L, 2.4); },
    (K, r) => { K.fill(blob(r, 0.6, 0, 4.4, 2.6, 8, 0.6), RED.meat, { m: M.wet, l: 1.8, b: 1.4 }); K.fill("M-6 -1.2 L1 -1.6 L3.4 0 L0.6 1.4 L-5.4 1 Z", RED.bone, { m: M.leather, l: 3, b: 1 }); },
    (K) => { K.fill("M-1.8 -2 Q0 -3 1.8 -2 L1.4 1 L0.8 3 L0 1.4 L-0.8 3 L-1.4 1 Z", "#f2ead2", { m: M.leather, l: 2, b: 0.9 }); K.tint("M-1.4 1 L1.4 1 L0.8 3 L-0.8 3 Z", RED.blood, 0.8); },
    (K, r) => { const L = [[-7, 0], [-2, -1.6], [3, 0.8], [7, -0.4]]; K.strand(smooth(L), 2, 1.6, 0.4, "#b8402e", 1, M.wet); K.ridge(smooth(L), 0.8, 0.8, "#d9705a", 0.7); void r; },
  ];
  /* one splash as it flies towards +x: a thick root that breaks into fingers and beads; and a drop that runs down glass */
  const splash = (K, seed) => {
    const r = U.make(seed), F = []; for (let i = 0; i < 9; i++) F.push([(i - 4) * 0.2 + (r() - 0.5) * 0.22, (80 - Math.abs(i - 4) * 9) * (i % 2 ? 0.3 + r() * 0.3 : 0.55 + r() * 0.45), 1.3 + r() * 2.4]); const o = { m: M.wet, l: 2, b: 1.6 };
    for (const [a, l, w] of F) { const C = Math.cos(a), Q = Math.sin(a), b = (r() - 0.5) * 8, at = (t, h) => [C * t - Q * (h + b * Math.sin((t / l) * 3)), Q * t + C * (h + b * Math.sin((t / l) * 3))]; K.fill(smooth([at(-2, 5), at(l * 0.2, w * 1.9), at(l * 0.5, w * 0.8), at(l * 0.8, w * 0.55), at(l, w), at(l + w, 0), at(l, -w), at(l * 0.8, -w * 0.55), at(l * 0.5, -w * 0.8), at(l * 0.2, -w * 1.9), at(-2, -5)], 1), r() < 0.35 ? RED.bright : RED.blood, o); for (const [d, k, h] of [[8, 0.95, 1], [17, 0.62, -2], [26, 0.4, 1.4]]) { const [x, y] = at(l + d + w, h); K.fill(disc(x, y, w * k * 1.5, w * k), RED.blood, { ...o, b: w * k * 0.8 }); } }
  };
  Go.splash = (i) => R.get("GX" + i, 1, [-12, -52, 130, 104], (K) => splash(K, [4, 9, 17, 26, 33][i]), { line: 0.8 });
  Go.bead = (i) => R.get("GL" + i, 1, [-16, -14, 32, 78], (K) => { const r = U.make(60 + i); K.fill(blob(r, 0, 0, 8 + i * 1.6, 7 + i, 10, 0.5), RED.blood, { m: M.wet, l: 2, b: 3 }); run(K, r, 0, 0, 5, 14 + i * 15, PI / 2, RED.blood, 0.6); const L = 14 + i * 15; K.fill(smooth([[-2.6, 2], [-1.6, L * 0.5], [-2, L], [0, L + 3], [2, L], [1.5, L * 0.5], [2.6, 2]], 1), RED.blood, { m: M.wet, l: 1.6, b: 1.2 }); }, { line: 0 });
  /* a pool on sand: thick in the middle, and the light lies on it */
  Go.pool = (i) => R.get("GP" + i, 2, [-56, -26, 112, 52], (K) => {
    const r = U.make(90 + i * 7), w = [r() * 6, r() * 6, r() * 6], rad = (a) => 0.84 + Math.sin(a * 2 + w[0]) * 0.08 + Math.sin(a * 3 + w[1]) * 0.09 + Math.sin(a * 5 + w[2]) * 0.05, ring = (k) => smooth(Array.from({ length: 40 }, (_, j) => { const a = (j / 40) * 2 * PI, q = rad(a) * k; return [Math.cos(a) * 47 * q, Math.sin(a) * 19.5 * q]; }), 1);
    K.fill(ring(1.09), "#7a3a20", { m: M.cloth, l: 0, a: 0.55 }); K.fill(ring(1.03), "#4c0d07", { m: M.wet, l: 0.2 }); K.fill(ring(1), "#780f08", { m: M.wet, l: 0.7, b: 1.1 }); K.blush(0, 2, 42, 15, 0, "#3c0503", 0.7); K.blush(-12, -8, 26, 6, -0.1, "#a82a18", 0.5);
    /* the sky in it */ K.ink("M-30 -7 Q-14 -13.4 8 -12.4", "#ffd9c4", 1.5, 0.5); K.ink("M-34 -2 Q-33 -5 -31 -6.4 M13 -12 Q18 -11.4 21 -10.4", "#ffd9c4", 1.1, 0.4); for (let j = 0; j < 11; j++) { const a = r() * 2 * PI, q = rad(a) * (1.08 + r() * 0.12); K.fill(disc(Math.cos(a) * 47 * q, Math.sin(a) * 19.5 * q, 0.8 + r() * 2.4, 0.6 + r()), "#780f08", { m: M.wet, l: 0.7, b: 0.6 }); }
  }, { line: 0 });
  /* a wound by itself, for the hide of an animal: only what is wet is kept */
  Go.hide = (k, i, s) => R.get("GH" + k + i + Math.round(s * 4), 2, [-18, -14, 36, 48], (K) => { K.fill(disc(0, 8, 17, 22), "#5a3a20", {}); Go.wound(K, { k, x: 0, y: 0, a: 0.6 + i * 0.4, s, seed: 40 + i }, { skin: "#7a4a30", big: 18, lim: 24, wet: 1.4 }); }, { line: 0, only: 1 });
  Go.bit = (i) => R.get("GB" + i, 2, [-9, -7, 18, 14], (K) => BIT[i](K, U.make(31 + i)), {}); Go.BITS = BIT.length;
})(globalThis.GL);
