/* Gladiator · render/anatomy.js: what is under the armor. Arms, legs, a trunk, hands, feet, a head with a face, and hair that grows out of it.
   Every painter works in the frame of its own part (along the bone for limbs) with the brush of relief.js, so muscles, scars and hair have height. */
(function (GL) {
  "use strict";
  const R = GL.Relief, M = R.M, Rig = GL.Rig, sh = Rig.sh, U = GL.U, PI = Math.PI, lerp = U.lerp, clamp = U.clamp, An = (GL.Anatomy = {});
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), rgb = (a) => "#" + a.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join(""), mix = (An.mix = (a, b, k) => { const x = hex(a), y = hex(b); return rgb(x.map((v, i) => lerp(v, y[i], k))); }), tone = (An.tone = (h, k) => (k < 0 ? mix(h, "#000000", -k) : mix(h, "#ffffff", k)));
  const TONE = { soft: 0.35, fit: 0.75, cut: 1.1, carved: 1.5 }, lum = (h) => { const a = hex(h); return (a[0] * 0.3 + a[1] * 0.59 + a[2] * 0.11) / 255; };
  /* piecewise profile */
  const prof = (T) => (x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i], u = (x - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u); return lerp(a[1], b[1], s); } return T[T.length - 1][1]; };
  An.prof = prof;
  /* a round surface that runs on past its own edge, so nothing that sticks out gets a ring */
  const round = (An.round = (q) => (q > 0.1 ? Math.sqrt(q) : Math.max(-0.5, 0.316 + (q - 0.1) * 1.58)));

  /* ---- scars: part of the skin. A groove or a welt, paler tissue in it, and the skin around it pulled out of line ---- */
  An.scars = (K, part, S, wide = 1) => {
    const k = S.sk; if (!k.sc.length) return; const v = clamp(k.scv ?? 1, 0, 1); if (v < 0.03) return; const L = GL.Scars.layout(part, k, S.fem), d = clamp((0.62 - lum(k.skin)) / 0.34, 0, 1); const c = K.c;
    const cut = (r, x, y, a, len, w, f, bend, rough) => {
      const n = Math.max(6, Math.round(len / Math.max(0.8, w * 0.8))), ca = Math.cos(a), sa = Math.sin(a), P = []; let j = 0; for (let i = 0; i <= n; i++) { const u = i / n, t = (u - 0.5) * len; j = j * 0.5 + (r() - 0.5) * rough * w; const o = Math.sin(u * PI) * bend + j; P.push([x + ca * t - sa * o, y + sa * t + ca * o, w * 0.5 * Math.pow(Math.sin(PI * clamp(u, 0.03, 0.97)), 0.6) * (0.7 + r() * 0.6)]); }
      const p = new Path2D(), l = P.map((q) => [q[0] - sa * q[2], q[1] + ca * q[2]]), m = P.map((q) => [q[0] + sa * q[2], q[1] - ca * q[2]]).reverse(), all = l.concat(m), s = new Path2D(); all.forEach((q, i) => { const z = all[(i + 1) % all.length], mx = (q[0] + z[0]) / 2, my = (q[1] + z[1]) / 2; i ? p.quadraticCurveTo(q[0], q[1], mx, my) : p.moveTo(mx, my); }); p.closePath(); P.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])));
      /* the blood that was once there, long gone brown; then tissue; then depth */
      K.ink(s, mix(k.skin, d > 0.5 ? "#3c140e" : "#a8442e", 0.6), w * 2.5, (0.07 + f * 0.16) * v); K.ink(s, mix(k.skin, d > 0.5 ? "#3c140e" : "#a8442e", 0.6), w * 1.6, (0.08 + f * 0.14) * v);
      const old = mix(k.skin, "#fff0e2", lerp(0.3, 0.16, d)), fresh = mix(k.skin, d > 0.5 ? "#a04a3c" : "#c8584a", 0.6); K.tint(p, mix(old, fresh, f), (0.62 + f * 0.2) * v); K.cut(p, w * 0.42, 0.55 * v, 0.1 * v, mix(k.skin, "#2a0c06", 0.7)); K.cut(s, w * 0.75, (0.75 - f * 0.9 > 0 ? 0.75 - f * 0.9 : 0.1) * v, 0); if (f > 0.4) K.ridge(s, w * 0.8, 0.8 * v);
      for (let i = 1; i < P.length - 1; i++) if (r() < 0.55) { const q = P[i], b = a + PI / 2 + (r() - 0.5) * 0.9, z = q[2] * (1.5 + r() * 1.3); K.cut(`M${q[0] - Math.cos(b) * z} ${q[1] - Math.sin(b) * z} L${q[0] + Math.cos(b) * z * 0.8} ${q[1] + Math.sin(b) * z * 0.8}`, w * 0.24, 0.42 * v, 0.07 * v, mix(k.skin, "#2a0c06", 0.7)); }
    };
    K.save(); K.scale(1, wide); for (const q of L) {
      const r = U.make(q.seed + 3), [x, y, a, len, w] = q.p, f = q.fresh, b = (r() - 0.5) * len * 0.18;
      if (q.id === "old") { const at = { head: [[1.6, 0.6], [-3, -7], [5.4, 7.8]], torso: [[-7, -36], [12, -22], [1, -26], [13, -46], [-6, -20], [-9, -46]], face: [[92, 56], [68, 128], [138, 118], [116, 62]] }[part] || []; for (const [i, j] of at) cut(r, i + r(), j, r() * 3, w * (3 + r() * 3) * (part === "face" ? 0.8 : 1), w * 0.55, f * 0.4, 0, 0.3); continue; }
      if (q.st === "stab") { const z = Math.min(w * 1.2, len * 0.2); K.blush(x, y, z * 2.6, z * 2.2, 0.3, mix(k.skin, "#5c1c12", 0.6), 0.36 * v); K.tint(`M${x - z} ${y} Q${x - z * 0.7} ${y - z * 0.9} ${x + z * 0.2} ${y - z * 0.7} Q${x + z * 1.1} ${y - z * 0.4} ${x + z * 0.9} ${y + z * 0.3} Q${x + z * 0.1} ${y + z} ${x - z} ${y} Z`, mix(k.skin, "#fff0e2", 0.22), 0.6 * v); K.bump(x, y, z * 1.2, z, 0.3, -1.4 * v); for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.28 + r() * 0.5; K.cut(`M${x + Math.cos(t) * z * 0.4} ${y + Math.sin(t) * z * 0.35} L${x + Math.cos(t) * z * (1.2 + r() * 0.7)} ${y + Math.sin(t) * z * (1 + r() * 0.6)}`, z * 0.16, 0.4 * v, 0.12 * v); } }
      else if (q.st === "burn") { K.blush(x, y, len * 0.62, w * 3.4, a, mix(k.skin, "#8a3426", 0.55), 0.5 * v); for (let i = 0; i < 34; i++) { const t = r() * 6.28, z = Math.sqrt(r()), px = Math.cos(t) * z * len * 0.48, py = Math.sin(t) * z * w * 2.5, X = x + px * Math.cos(a) - py * Math.sin(a), Y = y + px * Math.sin(a) + py * Math.cos(a), e = w * (0.4 + r() * 0.7); K.bump(X, Y, e * 1.3, e, r() * 3, (r() < 0.5 ? 0.8 : -0.8) * v); c.globalAlpha = 0.24 * v; c.fillStyle = r() < 0.5 ? mix(k.skin, "#fff0e2", 0.3) : mix(k.skin, "#a8442e", 0.5); c.beginPath(); c.ellipse(X, Y, e * 1.2, e * 0.8, r() * 3, 0, 7); c.fill(); c.globalAlpha = 1; } }
      else if (q.st === "claws") for (let i = 0; i < 3; i++) cut(r, x - Math.sin(a) * (i - 1) * w * 2, y + Math.cos(a) * (i - 1) * w * 2, a + (i - 1) * 0.06, len * [0.84, 1, 0.7][i], w * 0.95, f, b + len * 0.07, 0.4);
      else if (q.st === "stitch") { cut(r, x, y, a, len, w * 0.8, f, b * 0.6, 0.3); const n = Math.max(3, Math.round(len / (w * 1.8))); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, X = x + Math.cos(a) * u * len, Y = y + Math.sin(a) * u * len, t = a + PI / 2 + (r() - 0.5) * 0.4, z = w * (0.9 + r() * 0.35); K.cut(`M${X - Math.cos(t) * z} ${Y - Math.sin(t) * z} L${X + Math.cos(t) * z} ${Y + Math.sin(t) * z}`, w * 0.26, 0.6 * v, 0.2 * v, mix(k.skin, "#3a120a", 0.7)); for (const e of [-1, 1]) K.bump(X + Math.cos(t) * z * e, Y + Math.sin(t) * z * e, w * 0.3, w * 0.3, 0, -0.8 * v); } }
      else { cut(r, x, y, a, len, q.st === "ragged" ? w * 1.35 : w, f, q.st === "ragged" ? b * 1.8 : b, q.st === "ragged" ? 0.95 : 0.4); if (q.st === "ragged") cut(r, x + Math.cos(a + 0.8) * len * 0.12, y + Math.sin(a + 0.8) * len * 0.12, a + 0.8, len * 0.3, w * 0.7, f, 0, 0.8); }
    } K.restore();
  };
  /* ink under the skin: soft at the edges, a little faded, and it follows the shading */
  An.ink = (K, fn) => { K.save(); K.c.globalAlpha = 0.74; fn(K.c); K.c.globalAlpha = 1; K.restore(); };

  /* ---- limbs ---- */
  const RAD = { upper: [[0, 10], [8, 9.8], [18, 8.6], [29, 6.4], [36, 6]], fore: [[-6, 6], [6, 7.8], [14, 7], [26, 4.5], [34, 4.2]], thigh: [[0, 12], [16, 12], [30, 9.6], [41, 7.8], [50, 7.4]], calf: [[-6, 7.4], [6, 8.2], [16, 8.6], [28, 6], [40, 4.6], [50, 4.6]] };
  An.BOX = { upper: [-13, -15, 50, 30], fore: [-11, -12, 48, 24], thigh: [-15, -18, 68, 36], calf: [-13, -16, 64, 32], foot: [-15, -14, 36, 24], torso: [-32, -78, 66, 94], head: [-34, -44, 66, 74] };
  const SHAPE = {
    upper: "M-8 -6 Q-4 -10.6 5 -10.2 Q11 -9.8 15 -8.9 Q22 -8.6 27 -6.6 L33 -5.8 A6 6 0 0 1 33 6 Q27 7.6 21 8.4 Q14 9.6 8 9.2 Q3 10.6 -4 9.4 Q-10 7 -10.4 1 Q-10.4 -3 -8 -6 Z",
    fore: "M-4 -5.8 Q1 -7.4 6 -8 Q13 -8 20 -5.8 Q25 -4.4 31 -4.2 L31 4.2 Q24 4.4 18 5.8 Q10 7.6 4 7.2 Q-1 6.8 -4 5.8 A6 6 0 0 1 -4 -5.8 Z",
    thigh: "M-10 -11 Q0 -13 10 -12.8 Q24 -12 34 -9 Q39 -8.8 44 -7.6 Q50 -4 49 2 Q47 7 41 7.6 Q32 9 22 10.8 Q8 13 -10 12 Z",
    calf: "M-5 -6.6 Q0 -8.6 6 -7 Q18 -6 30 -4.9 L41 -4.5 Q45.4 0 41 4.6 L38 4.5 Q31 5 25 7.4 Q17 10.6 9 9.6 Q2 9 -4 6.8 Q-8 0 -5 -6.6 Z",
  };
  An.form = (part, k, thick = 0) => { const f = prof(RAD[part]); return (x, y) => { const r = f(x) * k + thick, q = 1.02 - (y * y) / (r * r); let z = round(q) * r; if (part === "upper" && x < 0) z -= x * x * 0.05; return z * 0.86; }; };
  An.limb = (K, part, S, k) => {
    const sk = S.sk.skin, t = TONE[S.tone] || 0.75, e = S.fem ? 0.7 : 1, z = t * e; K.save(); K.scale(1, k); K.fill(SHAPE[part], sk);
    const c = K.c; if (part === "upper") {
      K.bump(1, -1, 11, 9, 0, 0.9 * z); K.bump(13, 0.4, 3.4, 8, 0.25, -0.8 * z); K.bump(20, -4, 8.5, 4, 0.06, 1.3 * z); K.bump(18, 4.6, 9, 3.6, -0.05, 1 * z); K.bump(20, 0.8, 9, 1.5, 0, -0.9 * z); K.bump(30, 3.6, 3, 2.4, 0, 0.5); if (t > 1) { K.cut("M4 -7 Q8 -2 13 -1 M3 7 Q8 3 13 1", 1, 0.4, 0.06); K.ridge("M14 -5.4 Q20 -6.4 27 -3.6", 0.6, 0.35); } K.blush(1, -6, 10, 5, 0, "#e8764a", 0.1); K.blush(31, 2, 5, 5, 0, "#a83c24", 0.16);
    } else if (part === "fore") {
      K.bump(8, -4, 9.5, 3.8, 0.12, 1.1 * z); K.bump(9, 3.6, 9, 3.2, -0.08, 0.9 * z); K.bump(12, 0, 11, 1.2, 0.02, -0.7 * z); K.bump(26, 0.6, 5, 1.2, 0, -0.3 * z); if (t > 0.6) K.ridge("M10 -1.6 Q17 -2.6 21 0.4 Q25 1.6 29 0.4", 0.7, 0.32 * z); K.bump(30, -2.6, 2, 1.6, 0, 0.5); K.blush(0, 2, 5, 5, 0, "#a83c24", 0.14);
    } else if (part === "thigh") {
      K.bump(16, -6, 18, 5.6, 0.1, 1.4 * z); K.bump(14, 5, 18, 5, -0.05, 1 * z); K.bump(20, 0.6, 17, 1.8, 0.03, -0.9 * z); K.bump(34, -5, 7, 3.4, 0.3, 0.9 * z); K.bump(42, -2.6, 4.6, 4.4, 0, 1.2); K.cut("M38.4 -6.8 Q37 -2.4 39.4 1.6 M46.6 -5 Q48 -1.6 46 1.8", 1, 0.45, 0.08); K.blush(42, -2.6, 6, 6, 0, "#b8482c", 0.18);
    } else {
      K.bump(15, 4.6, 11, 4.6, -0.12, 1.6 * z); K.bump(26, 5.6, 5, 2, 0.35, -0.7 * z); K.bump(18, -3.6, 17, 1.6, 0.05, 0.7); K.bump(17, -0.8, 13, 1.3, 0.04, -0.7 * z); K.bump(36, 1.4, 8, 1.1, 0, -0.5 * z); K.bump(43, 0, 2.6, 2.4, 0, 0.7);
    } K.restore(); void c; An.scars(K, part, S, k);
  };
  /* at a joint the lower part fades into the upper one. Skin only: armor keeps its edge */
  An.soft = (K, part) => { if (part === "fore" || part === "calf") K.fade(part === "fore" ? -5 : -6, 0, part === "fore" ? 4 : 5, 0); };
  /* and where the shin goes into the foot */
  An.ankle = (K) => K.fade(44, 0, 36, 0);

  /* ---- hands ---- */
  An.HAND = [-9, -10, 20, 20];
  /* a fist round something that runs along x. The thumb closes over the fingers */
  An.fist = (K, sk, glove) => { const g = glove, m = g ? M.leather : M.skin, col = g || sk; K.fill("M-5.4 -4.4 Q-2 -6.4 3.4 -5.6 Q5.8 -4.8 5.8 -1 L5.4 4 Q3 6.4 -2 6 Q-5.8 5.4 -6 1 Z", col, { m, l: 1.2, b: 3 }); for (let i = 0; i < 4; i++) { const x = -4.2 + i * 2.75; K.fill(`M${x - 1.3} -3.6 Q${x} -5.4 ${x + 1.3} -3.6 L${x + 1.4} 3 Q${x} 5 ${x - 1.4} 3 Z`, col, { m, l: 2.4, b: 1.3 }); K.cut(`M${x + 1.4} -3.4 L${x + 1.4} 3.4`, 0.6, 0.6, 0.26); K.bump(x, -2.6, 1.1, 1.1, 0, 0.6); if (!g) K.tint(`M${x - 0.7} 2.2 L${x + 0.7} 2.2 L${x + 0.6} 3.6 L${x - 0.6} 3.6 Z`, mix(sk, "#ffe2d0", 0.35), 0.5); } K.fill("M-5.8 1.2 Q-4 -0.6 0.6 0.2 Q4.4 0.8 4.6 2.2 Q4.2 3.6 0.8 3.4 Q-3 3.8 -5.6 4.2 Z", col, { m, l: 3.6, b: 1.4 }); K.cut("M-1 0.6 Q-0.6 2 -1 3.2", 0.5, 0.4, 0.14); };
  /* an open hand at the end of the arm, x towards the fingertips */
  An.palm = (K, sk, glove) => { const g = glove, m = g ? M.leather : M.skin, col = g || sk; K.fill("M-3.4 -4 Q1 -5 4.6 -4.2 Q8 -3.6 10 -1.6 Q10.4 0.4 8 1 L5 2.4 Q1 4.6 -3.4 4 Z", col, { m, l: 1.4, b: 2.6 }); for (let i = 0; i < 3; i++) K.cut(`M${4.6 - i * 0.2} ${-2.4 + i * 1.6} L${9.4 - i * 0.8} ${-1.8 + i * 1.3}`, 0.5, 0.6, 0.26); K.fill("M-1 1.6 Q3 2.4 5.6 4 Q6.4 5.4 4.8 5.6 Q0.6 5.4 -2.4 3.6 Z", col, { m, l: 2.6, b: 1.2 }); };

  /* ---- the trunk, with the neck. x across, y up to -72 where the head sits on it ---- */
  An.torsoPath = (S) => { const B = S.bt, Q = S.waist, Y = S.belly; return `M${-10.4 * Q - Y * 0.2} 5 Q${-12.4 * B * Q} -14 ${-16.6 * B} -33 Q${-19.4 * B} -47 ${-11 * B} -52.4 Q-6.6 -55 -6.4 -62 L-6 -73 L6.4 -73 L5.8 -62 Q6.4 -56 ${11 * B} -53.4 Q${17.6 * B} -50 ${18 * B} -41.5 Q${18.4 * B + Y * 0.2} -31 ${12.6 * B * Q + Y} -18.5 Q${10.4 * B * Q + Y * 1.15} -8 ${12.4 * Q + Y * 0.4} 5 Z`; };
  An.torsoForm = (S) => { const B = S.bt, Q = S.waist, Y = S.belly, hw = prof([[-73, 6.4], [-60, 6.4], [-55, 9], [-50, 15.5 * B], [-41, 18 * B], [-30, 15.8 * B], [-18, 12.4 * B * Q + Y * 0.6], [-6, 11.4 * Q * B + Y * 0.5], [5, 12.4 * Q]]), cx = prof([[-73, 0.2], [-55, 0.4], [-41, 0.4], [-18, 0.4 + Y * 0.5], [5, 0.8]]); return (x, y) => { const w = hw(y) * 1.03, u = (x - cx(y)) / w, q = 1 - u * u; return round(q) * w * 0.72; }; };
  const FT = { boar: "boar", raven: "raven", laurel: "laurel", eagle: "eagle", wolf: "wolf", lion: "lion", sun: "sun", skull: "skull" };
  An.torso = (K, S) => {
    const sk = S.sk.skin, B = S.bt, Y = S.belly, t = TONE[S.tone] || 0.75, z = t * (S.fem ? 0.55 : 1); K.fill(An.torsoPath(S), sk); K.save(); K.scale(B, 1);
    /* the neck: a cord down each side, the hollow between the collarbones */
    K.bump(-2.4, -60, 1.8, 9, 0.25, 0.8); K.bump(3.6, -61, 1.4, 8, -0.1, 0.5); K.bump(4.6, -52.6, 2, 1.8, 0, -1); K.ridge("M-14 -50.6 Q-6 -51.4 2.6 -51.6", 1.7, 0.7); K.ridge("M7 -51.8 Q11 -52 15 -49.6", 1.5, 0.7); K.bump(-6, -53.6, 7, 3, -0.4, 0.7 * z);
    if (!S.fem) {
      K.bump(-4.6, -41, 9.6, 8, 0.1, 1.9 * z); K.bump(11.6, -41, 7, 7.6, -0.1, 1.7 * z); K.bump(4.6, -41, 1.5, 9, 0, -1.2 * z); K.cut("M-14.4 -35.6 Q-9 -31 -2 -32.6 Q2.6 -34 4.6 -36 Q8 -32.6 12 -33 Q15.4 -33.6 17 -36", 2.2, 0.85 * Math.min(1.1, z), 0.13 * Math.min(1.2, z)); for (const x of [-5.6, 12]) { K.blush(x, -36.4, 1.9, 1.5, 0, mix(sk, "#6a2418", 0.6), 0.75); K.bump(x, -36.4, 0.8, 0.7, 0, 0.5); }
      if (S.tone === "soft") K.bump(3, -14, 11, 12, 0, 1); else { K.cut("M4.8 -31 Q4.4 -20 5 -4", 1.7, 0.75 * z, 0.12 * z); for (const [y, w] of [[-27, 5], [-20.4, 5], [-13.8, 4.6]]) { K.bump(0.6, y, w * 0.86, 3.4, 0, 0.95 * z); K.bump(9, y, w * 0.72, 3.4, 0, 0.9 * z); } for (const y of [-23.6, -17, -10.4]) K.cut(`M-3.4 ${y - 0.4} Q1 ${y + 0.6} 4.8 ${y} Q8.6 ${y + 0.6} 12 ${y - 0.4}`, 1.2, 0.5 * z, 0.07 * z); for (let i = 0; i < 3; i++) K.bump(-9.4 + i * 0.9, -28 + i * 5, 3.4, 1.7, 0.6, 0.9 * z); K.cut("M-6 -31 Q-5.4 -18 -7.6 -4", 1.5, 0.5 * z, 0.06); }
      if (Y > 2) { K.bump(5, -12, 11, 10, 0, 1.7); K.cut("M-3 -3.6 Q5 0 12 -4", 1.2, 0.5, 0.14); }
      if (!S.bare0 && S.fuzz) { const r = U.make(91); for (let i = 0; i < 70; i++) { const x = 4.6 + (r() - 0.5) * 15 * (1 - i / 160), y = -44 + r() * (i % 3 ? 11 : 36); K.ink(`M${x} ${y} q${r() * 1.4 - 0.7} 1 ${r() - 0.5} 2`, S.hair, 0.35, 0.4 * (Math.abs(x - 4.6) < 3 || y < -33 ? 1 : 0.2)); } }
    } else { K.bump(-4.4, -36, 8.6, 7.4, 0.1, 1.9); K.bump(11.4, -36, 6.4, 7.2, -0.1, 1.9); if (S.tone !== "soft") { K.cut("M4.8 -24 Q4.4 -16 5 -5", 1.4, 0.6 * z, 0.09); for (const y of [-19.6, -13]) { K.bump(1, y, 4.4, 3.2, 0, 0.9 * z); K.bump(8.6, y, 3.6, 3.2, 0, 0.8 * z); } } }
    K.bump(5.2, -8.6, 1.2, 1.5, 0, -1.5); K.blush(5.2, -8.4, 1.1, 1.5, 0, "#3a1008", 0.5);
    if (S.tt.neck && S.tt.neck !== "none") An.ink(K, (c) => { if (S.tt.neck === "star") Rig.emblem(c, "star", -2, -58.4, 2.4, S.tc); else { c.strokeStyle = S.tc; c.lineWidth = 0.9; c.stroke(R.D("M-5.6 -57 L-3.4 -57 L-3.4 -59 L-1.4 -59 L-1.4 -57 L1 -57 L1 -59 L3 -59 L3 -57 L5.6 -57")); } });
    K.restore(); if (S.tt.chest && FT[S.tt.chest]) An.ink(K, (c) => Rig.emblem(c, FT[S.tt.chest], S.fem ? 5 : 10 * B, S.fem ? -15 : -40, S.fem ? 6 : 7.6, S.tc)); K.save(); K.scale(B, 1); An.scars(K, "torso", S); K.restore();
    if (S.fem) { /* a wound band of linen, tucked in at the side */ const a = S.c1; K.save(); K.scale(B, 1); K.fill("M-16.8 -43 Q-4 -46.4 6 -46 Q14 -46 18 -44 L17.4 -28.6 Q4 -24.6 -14.6 -26.6 Q-16.8 -34 -16.8 -43 Z", a, { m: M.cloth, l: 1.2, b: 1.4 }); K.bump(-4.4, -36, 8.6, 7.4, 0.1, 1.3); K.bump(11.4, -36, 6.4, 7.2, -0.1, 1.3); for (const [y, q] of [[-40.6, 1.6], [-36, 2.4], [-31.6, 2]]) K.cut(`M-16.6 ${y} Q-2 ${y + q} 5 ${y - 0.6} Q11 ${y + q - 1} 17.8 ${y - 1.4}`, 0.9, 0.7, 0.2, sh(a, -0.6).startsWith("rgb") ? tone(a, -0.6) : "#000"); K.restore(); }
  };

  /* ---- hair: sheets of strands between two guide lines, from the root to the tip ---- */
  const at = (g, t, u) => { const a = [0, 1, 2, 3, 4, 5].map((i) => lerp(g[0][i], g[1][i], u)), q = 1 - t; return [q * q * a[0] + 2 * q * t * a[2] + t * t * a[4], q * q * a[1] + 2 * q * t * a[3] + t * t * a[5]]; };
  const shadeOf = (col, e) => tone(col, e < 0.35 ? -0.26 + e * 0.4 : e > 0.84 ? 0.12 : e * 0.18 - 0.1);
  An.sheet = (K, g0, g1, col, o = {}) => {
    const r = U.make(o.seed || 7), n = o.n || 22, w = o.w || 0.75, g = [g0, g1], l = o.l ?? 1, base = o.base === 0 ? 0 : 1; if (base) K.fill(`M${g0[0]} ${g0[1]} Q${g0[2]} ${g0[3]} ${g0[4]} ${g0[5]} L${g1[4]} ${g1[5]} Q${g1[2]} ${g1[3]} ${g1[0]} ${g1[1]} Z`, tone(col, -0.34), { m: M.hair, l, b: o.b ?? 1.4, a: o.a });
    for (let i = 0; i < n; i++) { const u = clamp((i + r()) / n, 0, 1), t0 = o.root ? r() * o.root : 0, t1 = 1 + (r() - (o.trim ?? 0.35)) * (o.ragged ?? 0.24), p = new Path2D(), wv = o.wave || 0, ph = r() * 6; const m = wv ? 9 : 5; for (let j = 0; j <= m; j++) { const t = lerp(t0, t1, j / m), [x, y] = at(g, t, clamp(u + (r() - 0.5) * 0.03, 0, 1)), k = wv ? Math.sin(t * (o.turns || 9) + ph * (o.sync ? 0.12 : 1) + u * 2) * wv * t : 0; j ? p.lineTo(x + k, y + k * 0.5) : p.moveTo(x, y); } const e = r(); K.strand(p, w * (0.7 + e * 0.7), l, e * 1.1, shadeOf(col, e), o.sa ?? 0.95); }
  };
  /* one curl after the other: a lock that has turned round itself */
  An.curl = (K, x, y, r, col, a, dir = 1) => { K.fill(`M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z`, tone(col, -0.3), { m: M.hair, l: 2.2, b: r * 0.8 }); for (const [q, k, w] of [[0.8, 0.12, 0.34], [0.5, -0.04, 0.3], [0.22, -0.3, 0.26]]) { const p = new Path2D(); p.arc(x, y, r * q, a, a + dir * 4.8, dir < 0); K.ridge(p, r * w, 0.7, tone(col, k)); } };

  /* ---- a face, from the side. One outline from the brow to the nape, and everything else is modelled into it ---- */
  const CHIN = { oval: [9.6, 10.6, 7.6], square: [10.2, 11, 9.8], round: [9.4, 10, 8.8], long: [9.5, 12.4, 8.8], heart: [9, 11.2, 5.6], broad: [10.6, 11, 10.2] }, NOSE = { straight: [10.2, -1, 12.9, 1.5, 0], roman: [11.6, -1.8, 13.1, 2, 0.3], broad: [10.2, -0.6, 12.7, 1.6, 0.7], small: [9.8, -0.4, 11.9, 0.8, 0], broken: [11.8, -2.4, 12.6, 2.1, 0.4] };
  An.headForm = (x, y) => { const u = (x + 0.6) / 13, v = (y + 1.8) / 14.6, q = 1 - u * u - v * v; return round(q) * 9.4; };
  An.skull = (S) => { const [cx, cy, jb] = CHIN[S.fs] || CHIN.oval, [bx, by, tx, ty, nw] = NOSE[S.ns] || NOSE.straight, f = S.fem, full = S.mt === "full" ? 0.5 : S.mt === "thin" ? -0.3 : 0, J = S.mi ? Math.min(1.9, S.mi.j * 0.19) : 0; return `M-1.4 -13.6 Q6.4 -14.2 8.9 -8.8 Q9.7 -6.8 ${f ? 9.4 : 10} -5.2 Q9.1 -4 9.3 -3.2 Q${bx} ${by} ${tx} ${ty} Q12.8 ${ty + 1.2 + nw * 0.4} 10.4 ${ty + 1.5} Q9.9 3.8 10.3 4.4 Q${11.2 + full} 4.9 ${10.9 + full} 5.6 Q10.3 5.9 10.1 ${6 + J * 0.5} Q${10.9 + full - J * 0.1} ${6.4 + J} ${10.6 + full * 0.8 - J * 0.2} ${7.2 + J} Q${9.3 - J * 0.2} ${7.9 + J} ${cx - J * 0.25} ${8.8 + J} Q${cx + 0.7 - J * 0.25} ${cy - 0.4 + J} ${cx - 2.2 - J * 0.2} ${cy + 0.6 + J} Q3 ${cy + 1.2 + J * 0.7} -2.2 ${jb} Q-4.6 6 -5.4 4 Q-7.4 6.2 -9.4 4 Q-11.8 0 -11.4 -5 Q-10.4 -13 -1.4 -13.6 Z`; };
  An.face = (K, S) => {
    const sk = S.sk.skin, c = K.c, fem = S.fem, dk = mix(sk, "#3a0e06", 0.62), red = mix(sk, "#b03a28", 0.5), [bx, , tx, ty, nw] = NOSE[S.ns] || NOSE.straight, d = An.skull(S), fe = S.mi || GL.Feel.of(S.feel), O = S.mi ? fe.j : S.feel && fe.j ? fe.j : S.say || 0, gx = (fe.gx || 0) * 0.62, gy = (fe.gy || 0) * 0.6; void bx; K.fill(d, sk);
    /* bone and flesh: cheekbone, the hollow under it, the jaw, the socket, the wing of the nose */
    K.bump(4.6, 1.2, 5, 2.6, 0.34, 0.9); K.bump(3.6, 5, 4.6, 2.4, 0.5, S.mk === "gaunt" ? -1.9 : -0.6); K.bump(1.4, 8, 6, 2.2, 0.32, 0.7); K.bump(7.2, 9.6, 2.6, 2.2, 0, 0.7); K.bump(6.9, -2.6, 3.3, 2.5, 0.05, -1.25); K.bump(8, -5.4, 3.4, 1.3, 0.1, fem ? 0.5 : 1.1); K.bump(10.6, 1.7, 1.7 + nw * 0.6, 1.5 + nw * 0.4, 0.2, 1.2); K.bump(-3.6, -7, 7, 5, 0, 0.5); K.bump(2.4, -5, 2.2, 3.6, 0.2, -0.5);
    K.cut(`M9.6 ${ty + 0.1} Q9 ${ty + 1.4} 10.2 ${ty + 1.7}`, 0.7, 0.8, 0.28, dk); K.tint(`M10.4 ${ty + 1.2} Q11.4 ${ty + 0.5} 11.8 ${ty + 1} Q11.4 ${ty + 1.5} 10.4 ${ty + 1.2} Z`, "#2a0a06", 0.75); K.cut(`M8.9 ${ty + 1.8} Q7.2 4.6 7 6.8`, 0.8, S.mk === "lines" ? 0.9 : 0.4, S.mk === "lines" ? 0.24 : 0.07, dk);
    K.blush(5.6, 2.2, 4.6, 3, 0.2, red, fem ? 0.5 : 0.36); K.blush(tx - 0.6, ty - 0.2, 2.2, 1.8, 0, red, 0.42); K.blush(4.6, 7, 6, 4, 0.2, fem ? sk : mix(sk, "#4a3a34", 0.4), 0.3); K.blush(-1, 3, 3, 3, 0, red, 0.2);
    if (S.mk === "lines" || S.old) { K.cut("M3 -9.4 Q6 -10 8.8 -9 M3.4 -7.6 Q6 -8.2 9.2 -7.2", 0.6, 0.45, 0.13, dk); K.cut("M4.2 -1.4 L1.8 -0.4 M4.2 -2.2 L1.6 -2.4 M4.4 -3 L2.4 -4", 0.45, 0.4, 0.14, dk); } if (S.mk === "freckles") { const r = U.make(12); for (let i = 0; i < 26; i++) K.ink(`M${2 + r() * 8.6} ${-0.6 + r() * 4.4} l0.1 0.1`, "#8a4a24", 0.35 + r() * 0.35, 0.5); } if (S.mk === "mole") K.dot(5.2, 4.8, 0.65, "#4a2414", { m: M.skin, l: 0.6 });
    if (S.tt.face && S.tt.face !== "none") An.ink(K, () => { const k = S.tc, q = S.tt.face; if (q === "war") { c.fillStyle = k; c.fill(R.D("M2.6 -4.6 Q7 -4.8 10.4 -3.4 L10.4 -0.6 Q6 -1.6 2.4 -1 Z")); } if (q === "woad") K.ink("M3 2 Q1 -1 4 -1 Q6 0 4.4 1.6 M0 -7 Q2 -11 6 -9 M2 5 Q4 8 7 7.6", k, 0.9, 0.8); if (q === "bars") K.ink("M3.4 0.8 L3 5 M5.6 1 L5.2 5.4 M7.8 1.2 L7.5 5", k, 1.1, 0.8); if (q === "raven") K.ink("M4 1.4 Q0 -1 -3 -4 M4 1.4 Q1 1 -2.4 -0.4 M4 1.4 Q1.6 2.6 -1 3", k, 1, 0.8); if (q === "tear") { K.ink("M6 0.8 l0 0.6 M5.4 3 l0 0.5", k, 1.2, 0.8); } }); K.in(d, () => An.scars(K, "head", S));
    /* the eye lies in the head: lid over ball over lower lid */
    const e = S.mi ? fe.e : S.blink ? 0.06 : Math.min(1.35, fe.e), up = 1.75 * e, lo = 0.8 * Math.min(1, e + 0.2), ball = `M4.3 -2.1 Q6 ${-2.3 - up} 8.7 ${-2.5 - up * 0.42} Q9.2 -2.2 8.6 ${-2 + lo * 0.7} Q6.4 ${-1.8 + lo} 4.3 -2.1 Z`;
    if (e > 0.1) { K.fill(ball, "#e6d9c4", { m: M.skin, l: 0 }); K.save(); K.clip(ball); K.tint("M4 -5 L10 -5 L10 -2.9 L4 -2.7 Z", "#6a4434", 0.42); K.save(); K.translate(gx, gy); K.tint("M6.2 -2.3 A1.3 1.55 0 1 0 8.9 -2.3 A1.3 1.55 0 1 0 6.2 -2.3 Z", tone(S.ec, -0.45)); K.tint("M6.6 -2.2 A1 1.2 0 1 0 8.6 -2.2 A1 1.2 0 1 0 6.6 -2.2 Z", tone(S.ec, 0.14)); K.tint("M7.2 -2.3 A0.55 0.65 0 1 0 8.3 -2.3 A0.55 0.65 0 1 0 7.2 -2.3 Z", "#080302"); K.tint("M7.5 -3 A0.34 0.34 0 1 0 8.18 -3 A0.34 0.34 0 1 0 7.5 -3 Z", "#ffffff", 0.95); K.restore(); K.restore(); }
    const ink = S.mk === "paint" ? "#0c0605" : "#24100a"; K.ink(`M3.9 -1.9 Q6 ${-2.4 - up} 8.9 ${-2.6 - up * 0.42}`, ink, S.mk === "paint" ? 1.1 : fem ? 0.85 : 0.68, 0.92); K.cut(`M4 -3.1 Q6 ${-3.6 - up * 0.9} 8.8 ${-3.7 - up * 0.36}`, 0.6, 0.5, 0.16, dk); K.cut(`M4.6 -1.5 Q6.4 ${-1.3 + lo} 8.5 ${-1.5 + lo * 0.6}`, 0.5, 0.3, 0.16, dk); if (fem) K.ink(`M8.8 ${-2.7 - up * 0.42} L10.1 ${-3.5 - up * 0.3} M8.2 ${-3 - up * 0.5} L9.2 ${-4 - up * 0.4}`, ink, 0.45, 0.85); if (S.mk === "paint") K.ink("M4.2 -2 L0.8 -2.8", "#0c0605", 0.8);
    /* what the skin does around them: a knot over the nose, lines across the forehead, the cheek pushed up, a heavy lid */
    if (fe.i > 3.4) { const q = Math.min(1, (fe.i - 3) / 3.4); K.cut("M9 -6.8 Q8.5 -5.6 8.8 -4.5 M10 -6.4 Q9.6 -5.4 9.9 -4.7", 0.6, 0.8 * q, 0.3 * q, dk); K.bump(8.4, -4.4, 2.4, 1, 0.2, 0.8 * q); } if (fe.i < -2.6) { const q = Math.min(1, (-fe.i - 2) / 3); K.cut("M3.6 -8.9 Q6.2 -9.6 8.9 -8.5 M4 -7.6 Q6.6 -8.3 9.4 -7.2", 0.55, 0.6 * q, 0.2 * q, dk); }
    if (fe.c > 0.2) { K.bump(5.8, 0.7, 3.2, 1.3, 0.24, 0.9 * fe.c); K.cut("M4.4 -0.9 Q6.6 0.2 8.8 -0.8 M4 -1.6 L2.4 -0.8 M3.9 -2.3 L2.2 -2.4", 0.5, 0.6 * fe.c, 0.2 * fe.c, dk); } if (e < 0.7 && e > 0.1) { K.blush(6.4, -1, 2.6, 0.9, 0, "#5a2a34", 0.34 * (0.8 - e)); K.bump(6.4, -3.6, 2.8, 0.8, 0.05, 0.6 * (0.9 - e)); }
    /* brows are hair too, and they say most of it */
    const bk = { thick: [1.7, 22], thin: [0.6, 12], arched: [0.9, 16], natural: [1.05, 18], joined: [1.4, 24], slit: [1.2, 18] }[S.br || "natural"]; if (bk) { const r = U.make(31), yi = -5.2 + fe.i * 0.17, yo = -4.9 + fe.o * 0.17, x1 = S.br === "joined" ? 10.6 : 9.8, my = S.br === "arched" ? -1.7 : -0.7; for (let i = 0; i < bk[1]; i++) { const u = i / bk[1]; if (S.br === "slit" && u > 0.48 && u < 0.6) continue; if (S.sk.sc.includes("brow") && u > 0.3 && u < 0.42) continue; const x = lerp(2.9, x1, u), y = lerp(yo, yi, u) + Math.sin(u * PI) * my, w = bk[0] * (0.55 + Math.sin(Math.min(1, u * 1.3) * PI * 0.8) * 0.55); K.ridge(`M${x + 0.5} ${y + w * 0.5} Q${x} ${y} ${x - 1.4} ${y - w * 0.35 + r() * 0.4}`, 0.42, 0.5, tone(S.hair, r() * 0.24 - 0.24), 0.92); } }
    /* the mouth */
    const lc = fem ? mix(sk, "#a83226", 0.56) : mix(sk, "#8a3426", 0.42), my = (O ? 0 : (fe.m + (fe.w ? 2.2 : 0)) * -0.13) + ({ smirk: -0.7, stern: 0.45 }[S.mt] || 0), F = S.mt === "full" ? 1.35 : S.mt === "thin" ? 0.6 : 1;
    if (O) { K.fill(`M6 ${6 + my * 0.4} Q8.4 4.9 10.8 5.3 L10.4 ${6 + O * 0.24} Q8.6 ${7.4 + O * 0.26} 6.8 ${6.8 + O * 0.16} Z`, "#380b09", { m: M.skin, l: 0 }); if (fe.t) K.tint("M6.9 5.8 Q8.6 5.2 10.5 5.5 L10.4 6.4 Q8.6 6.2 7 6.7 Z", "#efe4cc"); K.ink(`M6 ${6 + my * 0.4} Q8.4 4.8 10.8 5.2 M6.8 ${6.9 + O * 0.16} Q8.6 ${7.6 + O * 0.26} 10.4 ${6.2 + O * 0.24}`, lc, 0.8 * F, 0.95); K.cut("M5.4 4.6 Q4.4 6.6 5.4 8.4", 0.7, 0.6, 0.14, dk); }
    else { K.tint(`M6.8 ${6 + my} Q8.8 ${4.9 - F * 0.3} 11 5.2 L10.2 6 Z`, lc, 0.7); K.tint(`M7 ${6.1 + my} L10.2 6 L10.9 6.7 Q8.8 ${7.4 + F * 0.4} 7 ${6.1 + my} Z`, mix(lc, "#ffffff", 0.1), 0.72); K.cut(`M6.3 ${6.1 + my * 1.5} Q8.2 ${6.1 + my * 0.4} 10.3 5.95`, 0.6, 0.7, 0.62, "#3a0f0a"); K.bump(9.2, 6.9, 1.6, 0.7 * F, 0, 0.6); if (fe.m > 2 || fe.w) K.cut("M5.8 4.4 Q5 5.8 5.8 7", 0.7, 0.55, 0.13, dk); }
  };
  /* the ear stands off the head, and short hair goes round behind it */
  An.earOut = (S) => !["long", "locks", "beads", "bob", "mane", "waves", "ringlets", "medium", "cloud"].includes(S.hs);
  An.ear = (K, S) => {
    const sk = S.sk.skin, dk = mix(sk, "#3a0e06", 0.62); K.fill("M-4.4 -1.4 Q-4.6 -4.6 -2.2 -4.6 Q0 -4.4 -0.2 -1.6 Q-0.4 0.4 -1 1.4 Q-1.4 3.2 -2.8 2.8 Q-4 2.2 -4.4 -1.4 Z", mix(sk, "#b8452e", 0.14), { l: 1.5, b: 1.2 }); K.cut("M-3.6 -1.6 Q-3.6 -3.8 -2 -3.7 Q-0.9 -3.4 -1.2 -1.6 Q-1.5 -0.4 -2 0.4", 0.6, 1, 0.24, dk); K.bump(-1.9, -0.7, 0.9, 1.1, 0, -1.3); K.blush(-2, -0.8, 1, 1.2, 0, dk, 0.5); K.cut("M-0.6 1.6 Q-1.6 3.4 -3 3.2", 0.7, 0.7, 0.2, dk); if (S.fem) K.dot(-2.3, 3.2, 0.8, "#e2b84a");
  };
})(globalThis.GL);
