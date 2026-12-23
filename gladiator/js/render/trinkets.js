/* Gladiator · render/trinkets.js: small things worth keeping, drawn by hand. Each one stands on y = 0 and is about 60 high. */
(function (GL) {
  "use strict";
  const T = (GL.Trinket = {}), S = Math.sin;
  const path = (c, col, d, lw, line = "#1f120a") => { const p = new Path2D(d); if (col) { c.fillStyle = col; c.fill(p); } if (lw) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(p); } };
  const el = (c, col, x, y, a, b, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  const K = {
    pot: (c) => { path(c, "#b5653a", "M-20 0 Q-30 -26 -14 -36 L14 -36 Q30 -26 20 0 Z", 2.5); el(c, "#e3c078", 0, -36, 14, 5); el(c, "#f3dda2", -3, -38, 7, 2.4); path(c, null, "M-23 -18 H23", 2, "#7a3c1f"); },
    string: (c) => { path(c, null, "M-26 -4 C-30 -40 -4 -44 -2 -22 S26 -8 24 -34 S0 -58 -14 -46", 4.5, "#b99a63"); [[-27, -18], [-13, -39], [-2, -22], [12, -12], [25, -30], [8, -52]].forEach(([x, y]) => el(c, "#8f7242", x, y, 5, 4.6)); },
    stone: (c) => { path(c, "#e9e4d8", "M-22 0 Q-30 -16 -12 -26 Q8 -34 22 -18 Q28 -4 18 0 Z", 2.5); el(c, "#fff", -6, -19, 8, 3, -0.4); },
    letter: (c) => { path(c, "#e8d3a0", "M-28 0 L-24 -40 L26 -44 L28 -2 Z", 2.5); path(c, null, "M-17 -31 L15 -34 M-18 -23 L18 -26 M-18 -15 L8 -17", 2, "#6b4a2a"); el(c, "#a1331f", 16, -11, 6, 6); },
    sword: (c) => { c.save(); c.rotate(0.24); path(c, "#c79a5a", "M-5 -18 L-4 -74 L0 -82 L4 -74 L5 -18 Z", 2.5); path(c, "#8a5a2c", "M-14 -20 H14 V-14 H-14 Z M-4 -14 H4 V2 H-4 Z", 2.5); el(c, "#8a5a2c", 0, 4, 6, 5); path(c, null, "M0 -26 V-70", 1.4, "#94692f"); c.restore(); },
    key: (c) => { c.strokeStyle = "#4b4b50"; c.lineWidth = 7; c.beginPath(); c.arc(-14, -38, 11, 0, 7); c.stroke(); path(c, null, "M-7 -30 L18 -4 M10 -12 L18 -20 M3 -19 L10 -26", 7, "#4b4b50"); path(c, null, "M-7 -31 L17 -7", 2, "#8d8d96"); },
    whisker: (c) => { path(c, "#7b2a22", "M-28 0 Q-32 -18 0 -18 Q32 -18 28 0 Z", 2.5); path(c, null, "M-22 -22 Q4 -30 26 -14", 2.4, "#f4f0e6"); el(c, "#c9962f", -26, -4, 3, 3); el(c, "#c9962f", 26, -4, 3, 3); },
    wood: (c) => { c.save(); c.rotate(-0.2); path(c, "#9a6b3a", "M-30 -4 L-26 -16 L24 -20 L32 -10 L26 -3 Z", 2.5); path(c, null, "M-20 -11 L18 -14 M-12 -7 L22 -9", 1.6, "#6a4420"); c.restore(); },
    star: (c) => { path(c, "#c56a40", "M-26 0 L-28 -42 L22 -46 L30 -20 L24 0 Z", 2.5); [[-16, -32], [-4, -20], [8, -34], [16, -14], [-14, -10]].forEach(([x, y]) => el(c, "#f7e6b8", x, y, 2.8, 2.8)); path(c, null, "M-16 -32 L-4 -20 L8 -34 M-4 -20 L16 -14", 1.2, "#f7e6b8aa"); },
    shoe: (c) => { path(c, null, "M-18 -2 Q-26 -46 0 -48 Q26 -46 18 -2", 9, "#55555b"); path(c, null, "M-18 -6 Q-23 -43 0 -45", 2, "#94949c"); [[-20, -20], [-12, -40], [12, -40], [20, -20]].forEach(([x, y]) => el(c, "#1f1f24", x, y, 2, 2)); },
    cup: (c) => { path(c, "#b5653a", "M-20 -40 H20 L13 -3 H-13 Z", 2.5); el(c, "#5a1f22", 0, -40, 20, 5.5); path(c, null, "M20 -34 Q36 -30 17 -14", 5, "#a1562e"); path(c, null, "M-6 -36 L-2 -24 L-8 -14", 1.6, "#4a2210"); },
    leaf: (c) => { c.save(); c.rotate(0.5); path(c, "#6f8a45", "M0 0 Q-20 -28 0 -60 Q20 -28 0 0 Z", 2.5); path(c, null, "M0 4 V-54 M0 -18 L8 -28 M0 -18 L-8 -28 M0 -32 L7 -41 M0 -32 L-7 -41", 1.5, "#3f5226"); c.restore(); },
    cloth: (c) => { path(c, "#a1331f", "M-28 0 L-24 -38 Q0 -28 26 -40 L30 -4 L18 -9 L8 0 L-4 -8 L-16 1 Z", 2.5); path(c, "#e9dcb8", "M-10 -34 L6 -34 L8 0 L-4 -8 L-8 -4 Z", 0); },
    glass: (c) => { path(c, "#8a5a2c", "M-3 0 H5 V-18 H-3 Z", 2); el(c, "#c9962f", 1, -36, 21, 21); el(c, "#bfe0e6", 1, -36, 16, 16); el(c, "#fff", -5, -42, 5, 3, -0.6); },
    box: (c) => { path(c, "#8a5a2c", "M-24 0 V-24 H24 V0 Z", 2.5); path(c, "#a8733c", "M-26 -24 L-18 -38 H18 L26 -24 Z", 2.5); el(c, "#2a1a10", 0, -29, 9, 3.4); path(c, null, "M-8 -30 L-14 -36 M8 -30 L14 -36", 1.4); },
    sandal: (c) => { path(c, "#8a5a34", "M-28 -2 Q-30 -10 -16 -10 L14 -8 Q32 -8 30 -1 Q20 3 -10 2 Z", 2.5); path(c, null, "M-18 -9 Q-14 -30 2 -8 M0 -9 Q10 -24 18 -7 M-14 -22 L10 -18", 3.4, "#5a3518"); },
    ship: (c) => { path(c, "#8a5a2c", "M-32 -16 Q0 -8 32 -18 Q22 0 0 0 Q-22 0 -32 -16 Z", 2.5); path(c, null, "M0 -13 V-58", 3); path(c, "#efe2c0", "M-20 -54 Q0 -48 20 -54 Q24 -36 18 -22 Q0 -16 -18 -22 Q-24 -36 -20 -54 Z", 2.5); path(c, "#c56a40", "M4 -40 H14 V-30 H4 Z", 1.2); },
    bread: (c) => { path(c, "#c08a48", "M-26 0 Q-32 -24 -4 -28 Q14 -30 18 -14 L22 0 Z", 2.5); path(c, "#e6cf9c", "M18 -16 Q10 -20 8 -8 L10 0 H22 Z", 1.6); path(c, null, "M-18 -18 L-10 -8 M-8 -22 L0 -12", 2.2, "#8a5a24"); },
    flute: (c) => { c.save(); c.rotate(-0.35); path(c, "#e6dcc0", "M-30 -20 H30 V-10 H-30 Z", 2.5); [-14, -4, 6, 16].forEach((x) => el(c, "#8f6a30", x, -15, 2.6, 2.6)); c.restore(); },
    face: (c) => { path(c, "#b06a42", "M-18 -12 Q-24 -52 0 -54 Q24 -52 18 -12 Q10 0 0 0 Q-10 0 -18 -12 Z", 2.5); el(c, "#3a1d10", -8, -32, 3.4, 2.4); el(c, "#3a1d10", 8, -32, 3.4, 2.4); path(c, null, "M0 -30 L-3 -20 H3 M-7 -11 Q0 -7 8 -12 M-13 -38 L-4 -37 M4 -37 L13 -39", 2, "#5a2c17"); },
    soap: (c) => { path(c, "#d9d6b0", "M-20 0 Q-26 -14 -14 -17 L14 -18 Q26 -14 20 0 Z", 2.5); [[-8, -25, 5], [4, -31, 7], [14, -24, 3.6]].forEach(([x, y, r]) => { c.strokeStyle = "#dff"; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }); },
    bag: (c) => { path(c, "#c8b48a", "M-20 0 Q-30 -22 -8 -32 L-12 -44 Q0 -38 12 -44 L8 -32 Q30 -22 20 0 Z", 2.5); path(c, null, "M-10 -32 Q0 -28 10 -32", 3.4, "#7b2a22"); },
    die: (c) => { path(c, "#efe6cf", "M-20 -8 L-16 -38 L12 -42 L22 -12 L6 0 Z", 2.5); path(c, null, "M-16 -38 L2 -30 L22 -12 M2 -30 L6 0", 1.4, "#a8987a"); [[-13, -30], [-12, -21], [-11, -12], [-5, -27], [-4, -18], [-2, -8]].forEach(([x, y]) => el(c, "#2a1a10", x, y, 2, 2)); },
    needle: (c) => { c.save(); c.rotate(0.7); path(c, "#efe8d6", "M-4 6 L-5 -48 Q0 -62 5 -48 L4 6 L0 14 Z", 2.2); el(c, "#3a2a1c", 0, -44, 1.8, 6); c.restore(); path(c, null, "M-26 -4 Q-4 -20 24 -4", 1.8, "#7a8a6a"); },
    feather: (c) => { c.save(); c.rotate(0.45); path(c, "#22242c", "M0 4 Q-16 -20 -6 -50 Q0 -66 5 -70 Q18 -40 3 -6 Z", 2); path(c, null, "M0 10 Q2 -30 4 -66", 1.8, "#5b6070"); path(c, null, "M-10 -24 L0 -18 M-9 -36 L1 -30", 1.4, "#454a58"); c.restore(); },
  };
  T.has = (k) => !!K[k];
  T.draw = (c, k, x, y, s = 1, t = 0, lift = 0) => { c.save(); c.translate(x, y); c.fillStyle = "rgba(20,8,2,.35)"; c.beginPath(); c.ellipse(2, 1, 28 * s, 5 * s, 0, 0, 7); c.fill(); c.translate(0, -lift * (7 + S(t * 3) * 2)); c.scale(s, s); c.lineJoin = c.lineCap = "round"; (K[k] || K.stone)(c); c.restore(); };
  T.list = Object.keys(K);
  /* a fire that is alive: logs, embers, tongues of flame and sparks. big 0 to 1 */
  T.fire = (c, x, y, t, big = 1, s = 1) => {
    c.save(); c.translate(x, y); c.scale(s, s); GL.P.glow(c, 0, -40, 250 + S(t * 7) * 12, "rgba(255,140,50,.42)", 0.4 + big * 0.6); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; el(c, i % 2 ? "#6b625a" : "#7d746a", Math.cos(a) * 62, Math.sin(a) * 15 + 2, 13, 9); }
    path(c, "#4a2c16", "M-46 2 L30 -18 L36 -8 L-40 12 Z", 2); path(c, "#5a371c", "M46 2 L-30 -18 L-36 -8 L40 12 Z", 2); el(c, "#ff8a2a", 0, -4, 26, 7);
    if (big > 0.05) [["#d9451c", 1, 26], ["#ff8f2e", 0.72, 17], ["#ffe08a", 0.42, 9]].forEach(([col, h, w], j) => { for (let i = -1; i < 2; i++) { const H = (74 + S(t * (6 + i) + i * 2 + j) * 13 - Math.abs(i) * 28) * h * big, q = S(t * 4.3 + i * 1.7 + j) * 8; c.fillStyle = col; c.globalAlpha = 0.86; c.beginPath(); c.moveTo(i * 17 - w, -4); c.quadraticCurveTo(i * 17 - w, -H * 0.5, i * 13 + q, -H); c.quadraticCurveTo(i * 17 + w, -H * 0.5, i * 17 + w, -4); c.fill(); } });
    c.globalAlpha = 1; for (let i = 0; i < 9; i++) { const q = (t * (0.24 + (i % 4) * 0.05) + i * 0.137) % 1; c.fillStyle = `rgba(255,${170 + (i % 3) * 25},90,${(1 - q) * big})`; c.fillRect(S(i * 5 + t * 1.4 + q * 5) * (12 + q * 34), -30 - q * 230, 2.6, 2.6); } c.restore();
  };
  /* the rough painted letters on the long wall */
  T.scrawl = (c, x, y, w) => { c.save(); c.translate(x, y); c.strokeStyle = "rgba(122,32,20,.62)"; c.lineWidth = 2.2; for (let l = 0; l < 3; l++) { c.beginPath(); for (let i = 0; i < w / 7 - l * 2; i++) { c.moveTo(i * 7 + l * 4, l * 13 + S(i * 9 + l) * 2); c.lineTo(i * 7 + l * 4 + S(i * 5 + l * 3) * 4, l * 13 + 8); } c.stroke(); } c.restore(); };
})(globalThis.GL);
