/* Gladiator · render/wildart.js: what the animals of fauna.js do. The hunters and the hunted of the arena, the dog in the yard, a cat with its own plans,
   packs on a donkey, and birds. Everything here only sets a pose; the painting is done elsewhere. */
(function (GL) {
  "use strict";
  const U = GL.U, Fa = GL.Fauna, K = Fa.K, R = GL.Relief, M = R.M, { tone, mix } = GL.Anatomy, { lerp, clamp, ease } = U, S = Math.sin, C = Math.cos, PI = Math.PI;
  const len = (l) => l[0] + l[1];

  /* ---- blows. P: the pose, u: drawing back 0..1, x: the blow 0..1, v: coming home 0..1, F and H: how long the legs are ---- */
  const DO = {
    snap(P, u, x) { P.dx += -9 * u + 26 * x; P.nk += -0.22 * u + 0.4 * x; P.hd += -0.16 * u + 0.1 * x; P.jaw = Math.max(P.jaw, u * (x > 0.7 ? 0.12 : 1)); P.sink += 5 * u; P.pitch += -0.03 * u + 0.07 * x; },
    worry(P, u, x, v, F, H, T) { DO.snap(P, u, x); P.nk += 0.34 * x; P.hd += S(T * 34) * 0.12 * x; },
    pounce(P, u, x, v, F, H, T, s) { const z = clamp((s.t - s.w * 0.55) / (s.w * 0.45 + s.a), 0, 1), low = Math.min(1, u / 0.5) * (1 - Math.min(1, z * 4)), air = S(z * PI) ** 0.6; P.sink += H * 0.2 * low; P.pitch += 0.07 * low - 0.34 * air * (1 - z) + 0.26 * air * z; P.nk += 0.24 * low - 0.1 * air; P.dx -= 8 * low; P.jaw = Math.max(P.jaw, Math.min(1, z * 3) * (1 - v)); P.tail = z > 0.05 ? 1 : 0; P.sway += S(T * 15) * 0.2 * low;
      if (z > 0 && v <= 0) { P.fore = [[F * lerp(0.4, 0.92, air), F * lerp(0.6, -0.08, air), -0.5], [F * lerp(0.4, 0.8, air), F * lerp(0.6, 0.12, air), -0.5], Math.min(1, z * 6)]; P.hind = [[H * lerp(0, -0.72, S(z * PI * 0.8)), H * 0.62, 0.9], [H * lerp(0.1, -0.6, S(z * PI * 0.8)), H * 0.7, 0.9], Math.min(1, z * 6)]; } },
    swipe(P, u, x, v, F, H, T, s) { const n = s.mv === "swipe2" ? 1 : 0, up = 1 - v; P.piv = 1; P.pitch += -0.24 * u + 0.17 * x; P.nk += 0.16 * u; P.jaw = Math.max(P.jaw, 0.7 * u); P.dx += -6 * u + 16 * x; const a = lerp(-1.3, 0.75, x), r = F * lerp(0.72, 0.98, S(x * PI)); const g = [C(a) * r, S(a) * r, a * 0.5, Math.min(1, u * 1.4) * up]; P.fore = n ? [null, g] : [g, null]; P.claw = x > 0 && x < 1 ? x : 0; P.far = n; },
    slam(P, u, x, v, F, H, T) { const k = u * (1 - x); P.piv = 1; P.pitch += -1.08 * k + 0.05 * x + S(T * 9) * 0.02 * k; P.nk += 0.74 * k + 0.2 * x; P.hd += 0.16 * k; P.jaw = Math.max(P.jaw, u); P.sink += -4 * k + 6 * x; P.dx += 12 * x; const a = lerp(-0.5, 1.15, x); P.fore = [[C(a) * F * 0.9, S(a) * F * 0.9, 0.2, Math.min(1, u * 1.6) * (1 - v)], [C(a - 0.3) * F * 0.86, S(a - 0.3) * F * 0.86, 0.2, Math.min(1, u * 1.6) * (1 - v)]]; },
    gore(P, u, x) { P.nk += 0.62 * u - 1.05 * x; P.hd += 0.22 * u - 0.5 * x; P.dx += -7 * u + 24 * x; P.sink += 6 * u - 5 * x; P.pitch += 0.06 * u - 0.15 * x; P.sway += 0.4 * x; },
    rip(P, u, x) { P.nk += 0.4 * u - 0.75 * x; P.hd += 0.22 * u - 0.55 * x; P.dx += -7 * u + 22 * x; P.sink += 5 * u - 3 * x; P.pitch += 0.05 * u - 0.16 * x; P.jaw = Math.max(P.jaw, 0.4 * u); },
    charge(P, u, x, v, F, H, T, s) { const go = s.t > s.w * 0.55, bo = s.kind === "boar"; P.nk += (bo ? 0.2 : 0.46) * u; P.hd += (bo ? 0.04 : 0.1) * u; P.sink += 4 * u; P.tail = 2; if (!go) { /* the foot that scrapes the sand */ const q = (T * 1.9) % 1, a = q < 0.6 ? lerp(0.5, -0.62, q / 0.6) : lerp(-0.62, 0.5, (q - 0.6) / 0.4); P.fore = [[S(a) * F, C(a) * F * (q < 0.6 ? 0.98 : 0.74), 0.2], null]; P.dx -= 5; } else if (v <= 0) P.run = 1; else { P.fore = [[F * 0.5, F * 0.84, -0.2, 1 - v], [F * 0.6, F * 0.8, -0.2, 1 - v]]; P.pitch += 0.09 * (1 - v); P.dx -= 8 * (1 - v); } },
    roar(P, u, x, v, F, H, T) { const k = u * (1 - v); P.nk -= 0.3 * k; P.hd -= 0.34 * k - S(T * 41) * 0.018 * k; P.jaw = Math.max(P.jaw, Math.min(1, u * 1.5) * (1 - v)); P.pitch -= 0.05 * k; P.dx += 6 * x; P.sink += 3 * k; },
  };
  DO.bite = DO.snap; DO.swipe2 = DO.swipe; DO.howl = (P, u, x, v) => { const k = u * (1 - v); P.nk -= 0.62 * k; P.hd -= 0.72 * k; P.jaw = Math.max(P.jaw, 0.5 * k); P.ear = 1; };

  /* s: what rig.js would get, and f: the fighter, who remembers where in the stride it was */
  Fa.arena = (c, kind, s, f = {}) => {
    const B = K[kind], T = s.time, F = len(B.fl), H = len(B.hl), dead = s.st === "down" || s.st === "dead", cat = kind === "lion" || kind === "leopard", hurt = clamp(((f.st ? 1 - f.hp / f.st.maxHp : 0) - 0.5) / 0.45, 0, 1), br = S(T * (2.2 + hurt * 3));
    const P = { dx: 0, sink: 0, pitch: 0, nk: 0, hd: 0, jaw: 0, sway: S(T * (cat ? 1.7 : 2.6)) * (cat ? 0.24 : 0.12), breath: br, run: 0, ear: 0, eye: 0, id: 0 };
    const dt = clamp(T - (f.wt ?? T), 0, 0.1), dw = clamp((s.walk || 0) - (f.ww ?? (s.walk || 0)), -40, 40); f.wt = T; f.ww = s.walk || 0; const fast = dt > 0 ? Math.abs(dw) / dt / (f.st ? f.st.speed : 200) : 0, want = s.moving ? clamp(fast < 0.7 ? 0.3 + fast * 0.4 : fast, 0.35, 1) : 0; f.wr = lerp(f.wr || 0, want, 1 - Math.pow(0.001, dt)); P.run = s.run ?? (f.wr < 0.04 ? 0 : f.wr);
    /* on guard: the head low and the eyes on you, and cats go down on their bellies for it */
    if (s.st === "idle" || s.st === "move" || !s.st) { P.eye = 1; P.nk += (cat ? 0.2 : 0.08) + S(T * 0.9) * 0.03; P.hd -= cat ? 0.12 : 0.04; if (cat && P.run < 0.6) P.sink += 7 * (kind === "lion" ? 1.3 : 1); P.jaw = 0.06 + hurt * (0.22 + br * 0.08); if (S(T * 0.7 + (f.uid || 0) * 2) > 0.72) P.ear = 1; }
    P.nk += hurt * 0.16; P.sink += hurt * 3;
    if (s.st === "attack" && DO[s.mv]) { P.ear = 1; P.eye = 1; const u = ease(clamp(s.t / (s.w * 0.82), 0, 1)), x = clamp((s.t - s.w * 0.9) / (s.w * 0.1 + s.a * 0.7), 0, 1), v = clamp((s.t - s.w - s.a) / s.r, 0, 1), Q = { ...P }; s.kind = kind; DO[s.mv](P, u, x * x * (3 - 2 * x), v, F, H, T, s); if (v > 0) { const k = ease(v); for (const q of ["dx", "sink", "pitch", "nk", "hd", "jaw"]) P[q] = lerp(P[q], Q[q], k); } }
    if (P.run) { f.wp = (f.wp || 0) + (s.moving ? dw : P.run * dt * 320) / (4 * B.st * lerp(0.7, P.run > 0.62 ? 1.9 : 1.1, P.run)); P.w = s.q ?? f.wp; if (P.run > 0.62) { P.nk -= 0.06; P.jaw = Math.max(P.jaw, 0.2); } }
    if (s.st === "stagger") { const u = clamp(s.t / (s.dur || 0.6), 0, 1), k = Math.min(1, s.t / 0.07) * (1 - ease(clamp((u - 0.6) / 0.4, 0, 1))); P.eye = s.why === "wall" ? 2 : 1; P.ear = 1; P.sink += 9 * k; P.dx -= 9 * k; P.nk += (0.3 + S(T * 13) * 0.1) * k; P.hd += S(T * 11) * (s.why === "wall" ? 0.24 : 0.1) * k; P.pitch += S(T * 7) * 0.04 * k; P.jaw = Math.max(P.jaw, 0.5 * k); P.fore = [[F * 0.42, F * 0.86, 0, k], [-F * 0.2, F * 0.94, 0, k]]; }
    if (s.st === "netted") { P.sink += H * 0.2; P.nk += 0.4 + S(T * 15) * 0.12; P.hd += S(T * 19) * 0.16; P.jaw = 0.8; P.pitch += S(T * 12) * 0.05; P.ear = 1; }
    if (s.react) { const e = Math.exp(-s.react.t * 9) * s.react.pow; P.dx -= 13 * e; P.nk -= 0.34 * e; P.hd += 0.3 * e; P.pitch -= 0.07 * e; P.sink += 6 * e; P.jaw = Math.max(P.jaw, Math.min(1, e * 1.4)); }
    if (dead) { const u = clamp(s.t / 0.62, 0, 1); P.lie = U.outQ(clamp((u - 0.18) / 0.82, 0, 1)); P.nk += 0.5 * (1 - P.lie); P.jaw = 0.3 * P.lie; P.sink += 14 * Math.min(1, u * 3); P.breath = 0; P.sway = 0; P.eye = 2; P.run = 0; P.fore = P.hind = null; }
    if (f.cuts && f.cuts.length && GL.set.wear !== 0) P.on = (x, Z) => { const h = Z.body[Math.floor(Z.body.length / 2)][0]; f.cuts.forEach(([k, v, cx, cy], i) => { x.save(); x.translate(h * (0.56 - cx / 50 * 1.05), -16 + cy * 1.5); x.scale(0.8, 0.8); R.put(x, GL.Gore.hide(k, i, 0.3 + v * 0.6)); x.restore(); }); };
    c.save(); c.translate(-12, 0); Fa.draw(c, kind, P);
    /* three lines in the air where the claws went */
    if (P.claw) { const [x, y] = [B.sho[0] + P.dx, B.y0 + B.sho[1]], a1 = lerp(-1.3, 0.75, P.claw), a0 = a1 - 0.9 * Math.min(1, P.claw * 2); c.lineCap = "round"; for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(255,248,226,${0.5 * (1 - P.claw)})`; c.lineWidth = 2.4 - i * 0.4; c.beginPath(); c.arc(x + 4, y - 4, F * (0.98 + i * 0.09), a0, a1); c.stroke(); } }
    c.restore();
  };
  GL.Rig.beast = (c, id, s, f) => Fa.arena(c, id, s, f);

  /* a face for the card. One picture each, kept */
  const faces = new Map();
  Fa.face = (kind, px = 132) => {
    let u = faces.get(kind + px); if (u) return u; const e = document.createElement("canvas"); e.width = e.height = px; const c = e.getContext("2d"), B = K[kind], L = Math.max(...B.head.map((p) => p[0])), k = (px * 0.6) / (L + 14) / (B.z || 1), z = B.z || 1, g = c.createLinearGradient(0, 0, 0, px); g.addColorStop(0, "#b98a52"); g.addColorStop(1, "#6a4022"); c.fillStyle = g; c.fillRect(0, 0, px, px);
    const hx = (B.neck[0][0] + B.neck[2][0] + L * 0.42) * z, hy = (B.y0 + B.neck[0][1] + B.neck[2][1] + (B.horns ? 2 : 0)) * z; c.translate(px * 0.47, px * 0.5); c.scale(k, k); c.translate(-hx, -hy); Fa.draw(c, kind, { eye: 1, jaw: B.horns ? 0 : 0.5, ear: 0, q: 3 }); u = e.toDataURL(); faces.set(kind + px, u); return u;
  };
  Fa.por = (kind, cls = "") => `<img class="por ${cls}" src="${Fa.face(kind)}" alt="">`;

  /* ---- what beasts of burden carry ---- */
  const pack = (load, h) => Fa.part("load" + load + h, [-40, -h - 26, 78, 74], (Q) => {
    const a = load === "red" ? "#8a2f24" : load === "green" ? "#3f5a4a" : "#7b2a22", d = `M-26 ${-h + 1} Q0 ${-h - 7} 24 ${-h + 1} Q28 0 22 15 Q0 20 -24 15 Q-30 0 -26 ${-h + 1} Z`; Q.fill(d, a, { m: M.cloth, l: 2.6, b: 1.6 }); Q.in(d, () => { Q.strand(`M-24 ${-h + 3} Q-27 2 -21.6 12 Q0 16 19.6 12 Q24 0 21 ${-h + 3}`, 2.4, 3, 0.7, "#e0c07a", 1, M.cloth); Q.cut(`M-12 ${-h + 6} Q-15 0 -11 13 M6 ${-h + 6} Q9 0 5 13`, 2, 1.1, 0.14); }); for (let i = 0; i < 12; i++) Q.strand(`M${-22 + i * 3.9} ${15 + S(i / 11 * PI) * 2.6} l${i % 2 ? 0.6 : -0.6} 5`, 1.6, 2.4, 0.7, i % 2 ? "#e0c07a" : a, 1, M.cloth);
    for (const [x, col] of [[-13, "#a8783e"], [9, "#b98a4a"]]) { const b = `M${x - 10} -11 Q${x} -15 ${x + 10} -11 L${x + 8.4} 9 Q${x} 13 ${x - 8.4} 9 Z`; Q.fill(b, col, { m: M.cloth, l: 5, b: 3 }); Q.in(b, () => { for (let i = 0; i < 6; i++) Q.cut(`M${x - 11} ${-9 + i * 3.6} q11 3 22 0`, 1.1, 0.8, 0.24); for (let i = 0; i < 6; i++) Q.cut(`M${x - 8 + i * 3.4} -13 l${(i - 2.5) * -0.4} 24`, 0.8, 0.5, 0.18); }); Q.strand(`M${x - 10} -11.4 Q${x} -15.4 ${x + 10} -11.4`, 2.4, 6, 0.8, "#e0c898", 1, M.cloth); }
    Q.strand(`M-15 ${-h} Q-16 -10 -13 -13 M7 ${-h} Q8 -10 9 -13`, 1.8, 6, 0.7, "#e0c898", 1, M.leather); Q.fill(`M-19 ${-h + 1} Q-20 ${-h - 11} -2 ${-h - 12} Q17 ${-h - 11} 17 ${-h + 1} Q0 ${-h + 5} -19 ${-h + 1} Z`, "#c9b48a", { m: M.cloth, l: 5, b: 4 }); Q.strand(`M-9 ${-h - 11} Q-11 ${-h - 4} -9 ${-h + 3} M6 ${-h - 11.6} Q8 ${-h - 4} 6 ${-h + 3}`, 1.6, 7, 0.6, "#5a3418", 1, M.leather);
  });

  /* ---- birds: a body, a folded wing, a neck that pecks ---- */
  const BIRD = {
    hen: { z: 0.62, y: -20, legs: [12, "#d0953c", 2.4], cols: [["#a8582c", "#6a2c14", "#c8743c"], ["#e8dcc4", "#b8a888", "#fff8e8"], ["#3a2a22", "#1a1210", "#5a4638"]], body: [[-24, -10], [-14, -9], [0, -7], [12, -11], [18, -5], [16, 6], [6, 13], [-8, 12], [-18, 3]], neck: [11, -5, 9, -16, 6.4], head: 6, comb: 1, beak: [6.4, "#dca23a"], tail: "fan" },
    pigeon: { z: 0.4, y: -17, legs: [9, "#a8504a", 2], cols: [["#8b8f99", "#5a5f6c", "#b4b9c2"], ["#8b8f99", "#4c515e", "#aab0ba"], ["#d9d2c6", "#a89f90", "#f2ece0"]], body: [[-22, -2], [-10, -8], [4, -11], [15, -8], [19, 0], [12, 9], [0, 11], [-12, 7]], neck: [13, -4, 6, -12, 6], head: 5.4, sheen: 1, beak: [5, "#3a2a24"], tail: "flat" },
    goose: { z: 0.96, y: -21, legs: [12, "#d88a34", 2.8], cols: [["#efe8da", "#c8bda8", "#ffffff"], ["#8a8074", "#5a5148", "#b0a698"]], body: [[-27, -8], [-14, -9], [2, -10], [14, -6], [18, 3], [10, 13], [-6, 14], [-18, 7]], neck: [13, -2, 9, -26, 4.6], head: 5.2, beak: [8.6, "#dd8a30"], tail: "flat" },
    ibis: { z: 0.96, y: -37, legs: [29, "#3a2c26", 2], cols: [["#f0eae0", "#c6bca8", "#ffffff"]], black: 1, body: [[-25, -3], [-12, -9], [2, -10], [13, -7], [17, 1], [9, 9], [-5, 10], [-17, 6]], neck: [12, -3, 9, -20, 3.8], head: 4.2, beak: [18, "#2a201c"], curve: 1, tail: "black" },
  };
  const bird = (c, kind, t, o) => {
    const B = BIRD[kind], id = o.id || 0, n = id % B.cols.length, [col, dk, pl] = B.cols[n], mv = o.moving, w = (o.walk || 0) * 0.17 / B.z, pk = !mv && S(t * 0.8 + id * 2) > 0.3 ? Math.abs(S(t * (kind === "goose" || kind === "ibis" ? 3 : 6) + id)) : 0, hc = B.black ? "#2a2220" : col; c.save(); c.scale(B.z, B.z); Fa.zoom(c);
    const [ll, lc, lw] = B.legs; for (const [x, ph, far] of [[3, PI, 1], [-2, 0, 0]]) { const f = mv ? S(w + ph) * ll * 0.55 : 0, up = mv ? Math.max(0, C(w + ph)) * ll * 0.4 : 0, y0 = B.y + 9, kx = x - 2 + f * 0.4, ky = (y0 - up) / 2; for (const [cl, k] of [["#2a140a", 1.8], [far ? tone(lc, -0.3) : lc, 0]]) { c.strokeStyle = cl; c.lineWidth = lw + k; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(x, y0); c.lineTo(kx, ky); c.lineTo(x + f, -1.4 - up); c.lineTo(x + f + 6, -0.6 - up * 0.7); c.moveTo(x + f, -1.4 - up); c.lineTo(x + f - 3, -0.4 - up); c.stroke(); } }
    const P = B.body, d = Fa.kit.hull(P), q = U.make(4), e = Fa.part("bird" + kind + n, [-46, -34, 72, 56], (Q) => {
      if (B.tail === "fan") for (let i = 0; i < 9; i++) { const a = -2.5 - i * 0.11; Q.strand(`M-16 -6 Q${-20 + C(a) * 6} ${-10 + S(a) * 10} ${-18 + C(a) * 21} ${-6 + S(a) * 19}`, 3.6, 1 + i * 0.2, 0.8, i % 2 ? dk : tone(dk, 0.2), 1, M.hair); } else for (let i = 0; i < 5; i++) Q.strand(`M-14 0 L${-34 + i} ${-4 + i * 1.8}`, 3.4, 1 + i * 0.2, 0.7, B.tail === "black" ? "#2a2220" : i % 2 ? dk : tone(dk, 0.2), 1, M.hair);
      Q.fill(d, col, { m: M.hair, l: 1.4, b: 2 }); Q.in(d, () => { Q.blush(2, 10, 16, 7, 0, pl, 0.7); for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) Q.cut(`M${-14 + i * 4 + (r % 2) * 2} ${-6 + r * 4} q-2.4 1.4 -3 3.4`, 0.8, 0.5, 0.13); });
      const wing = "M9 -6 Q-2 -11 -14 -7 Q-24 -4 -30 0 Q-18 7 -5 6 Q7 4 9 -6 Z"; Q.fill(wing, mix(col, dk, 0.2), { m: M.hair, l: 3, b: 1.8 }); Q.in(wing, () => { for (let i = 0; i < 7; i++) Q.strand(`M${4 - i * 2.4} ${-4 + i * 0.6} Q${-8 - i * 1.6} ${-2 + i} ${-22 - i * 0.9} ${-1 + i * 0.8}`, 1.8, 3, 0.7, i % 2 ? dk : mix(col, dk, 0.35), 0.8, M.hair); for (let i = 0; i < 12; i++) Q.cut(`M${6 - q() * 14} ${-6 + q() * 7} q-2 1 -2.6 2.6`, 0.8, 0.5, 0.2); }); if (B.sheen) { Q.ink("M-20 1 Q-14 5 -6 5", "#2a2c36", 1.8, 0.7); Q.ink("M-14 -4 Q-9 0 -3 1", "#2a2c36", 1.6, 0.6); }
    }, { form: Fa.kit.vol(P, 0, 0.6) });
    c.save(); c.translate(0, B.y + (mv ? Math.abs(S(w)) * -1.4 : S(t * 1.6 + id) * 0.4)); c.rotate(pk * 0.24); R.line(c, e); const [nx, ny, dx, dy, nw] = B.neck, hx = nx + dx + pk * (kind === "ibis" ? 9 : 5) + (mv && B.z < 0.7 ? S(w * 2) * 2.4 : 0), hy = ny + dy + pk * (-B.y - 8 - dy * 0.1 + (kind === "goose" ? 4 : -4)); c.lineCap = "round";
    for (const [cl, k] of [["#260f05", 2.2], [tone(hc, -0.14), 0], [tone(hc, 0.1), -nw * 0.9]]) { c.strokeStyle = cl; c.lineWidth = nw * 2 + k; c.beginPath(); c.moveTo(nx - 2, ny + 2); c.quadraticCurveTo(nx + dx * 1.3 + pk * 8, ny + dy * 0.3, hx, hy); c.stroke(); } if (B.sheen) { c.strokeStyle = "rgba(70,130,110,.55)"; c.lineWidth = nw * 1.2; c.beginPath(); c.moveTo(nx + 1, ny - 1); c.lineTo(lerp(nx, hx, 0.6), lerp(ny, hy, 0.6)); c.stroke(); } R.put(c, e);
    const hd = Fa.part("bhead" + kind + n, [-12, -16, 40, 34], (Q) => { const r = B.head, [bl, bc] = B.beak; if (B.comb) { Q.fill("M-3 -5 Q-5 -10 -1.6 -9 Q-1 -13 1.4 -9.4 Q4 -12 4.4 -7 L4 -4 Z", "#c22a1c", { m: M.skin, l: 1, b: 1.2 }); Q.fill("M4 3 Q7 5 5 9 Q2 8 3 3 Z", "#c22a1c", { m: M.skin, l: 3, b: 1 }); } Q.fill(B.curve ? `M${r - 1.6} -2 Q${r + bl * 0.7} -1 ${r + bl} 12 Q${r + bl * 0.5} 3 ${r - 1.6} 2 Z` : `M${r - 1.4} -2.4 Q${r + bl * 0.6} -2 ${r + bl} 1.4 Q${r + bl * 0.4} 3 ${r - 1.4} 2.6 Z`, bc, { m: M.wood, l: 1.4, b: 1 }); Q.dot(0, 0, r, hc, { m: M.hair, l: 2, b: 2.4 }); if (B.comb) Q.blush(2.6, 1, 3, 2.6, 0, "#c22a1c", 0.7); Q.dot(r * 0.36, -r * 0.2, 1.2, "#140a06", { l: 2.6, b: 0.2 }); Q.dot(r * 0.28, -r * 0.34, 0.4, "#ffffff", { l: 6, b: 0.1 }); });
    c.translate(hx, hy); c.rotate(pk * 1.1 - 0.1); R.line(c, hd); R.put(c, hd); c.restore(); c.restore();
  };

  /* ---- everybody else: by the road, on the farm, under the table ---- */
  const SH = { hen: 11, pigeon: 8, goose: 16, ibis: 14, dog: 24, cat: 14, horse: 48, pony: 42 }, COAT = [["#8a4a24", "#2a1812"], ["#4a2c1c", "#17100c"], ["#d8c8ac", "#efe6d2"], ["#6a5a50", "#2c241f"]];
  Fa.tame = (c, kind, t, o = {}) => {
    const id = o.id || 0, B = K[kind], mv = o.moving ? 1 : 0; c.fillStyle = "rgba(20,8,2,.28)"; c.beginPath(); c.ellipse(2, 1, SH[kind] || (B ? Math.abs(B.body[0][0]) * (B.z || 1) * 1.16 : 20), B && (B.z || 1) > 0.7 ? 6 : 4, 0, 0, 7); c.fill();
    if (BIRD[kind]) return bird(c, kind, t, o);
    const gz = o.graze && !mv ? ease(clamp(S(t * 0.34 + id * 1.9) * 3 + 0.6, 0, 1)) : 0;
    if (kind === "horse" || kind === "pony") { const h = COAT[id % 4], k = kind === "pony" ? 0.72 : 0.86, run = mv ? (o.run ? 1 : 0.42) : 0; c.save(); c.scale(k, k); GL.Steed.draw(c, mv ? (o.walk || 0) / (k * 38 * 4 * Math.max(0.42, run)) + id * 0.3 : 0, { coat: o.col || h[0], mane: h[1], run, t: t + id, nod: gz * 1.5, blaze: id % 3 === 0, sock: id % 2, tack: o.load ? "#7a2a1e" : "", cloth: o.load ? ["#8a2f24", "#e0c07a"] : null, rein: 0 }); c.restore(); return; }
    const F = len(B.fl), H = len(B.hl), po = !mv && o.pose, run = mv ? (o.run ? 1 : 0.4) : 0, long = B.neck[2][1] < -30, P = { id, run, breath: S(t * 1.6 + id), nk: S(t * 0.5 + id) * 0.04 - (o.shy ? 0.2 : 0), hd: S(t * 0.8 + id) * 0.05, sway: S(t * (kind === "dog" ? 9 : 2) + id) * (kind === "dog" ? 0.3 : 0.14), ear: S(t * 0.5 + id * 3) > 0.92 || o.shy ? 1 : 0, eye: S(t * 1.7 + id * 5) > 0.985 ? 2 : 0, rope: o.rope ? "#8a2f24" : "", collar: o.collar };
    if (run) P.w = (o.walk || 0) / ((B.z || 1) * 4 * B.st * lerp(0.7, 1.1, run)) + id * 0.3;
    if (gz) { P.nk += gz * (long ? (kind === "camel" ? 1.5 : 1.55) : kind === "pig" ? 0.4 : kind === "ox" ? 0.85 : 1.35); P.hd -= gz * (long ? 0.5 : 0.35); if (B.wool || kind === "goat") P.pitch = gz * 0.13; P.jaw = gz * Math.max(0, S(t * 7 + id)) * 0.3; }
    if (o.load && (kind === "donkey" || kind === "camel" || kind === "ox")) { const h = -Math.min(...B.body.map((p) => p[1])) - (kind === "camel" ? 14 : 0); P.on = (x) => { const e = pack(typeof o.load === "string" ? o.load : "plain", Math.round(h)); x.save(); x.translate(kind === "camel" ? -8 : -4, 0); if (kind !== "camel") x.scale(0.84, 1); R.line(x, e); R.put(x, e); x.restore(); }; }
    if (kind === "dog" && !mv) { P.jaw = 0.25 + S(t * 8 + id) * 0.12; P.tail = 0; }
    c.save();
    /* what she has learned: she sits, gives a paw, dies, bows and chases her tail */
    if (po === "sit" || po === "paw" || o.sit) { P.piv = 1; P.sway += kind === "cat" ? 1.25 : 0.9; P.pitch = -0.62; P.sink = H * 0.42; P.nk += 0.4; P.hind = [[H * 0.36, H * 0.44, 0], [H * 0.44, H * 0.42, 0]]; if (po === "paw") P.fore = [[F * 0.86, -F * (0.1 + S(t * 3) * 0.06), -0.3], null]; }
    if (po === "dead") { P.lie = 1; P.sway = S(t * 1.7) * 0.2; } if (po === "bow") { P.piv = 1; P.pitch = 0.36; P.nk -= 0.5; P.fore = [[F * 0.86, F * 0.34, 0], [F * 0.94, F * 0.3, 0]]; } if (po === "spin") { const q = C(t * 9); P.run = 0.5; P.w = t * 1.6; c.scale(Math.abs(q) < 0.16 ? 0.16 * (q < 0 ? -1 : 1) : q, 1); }
    if (o.lie) P.lie = 1; Fa.draw(c, kind, P); c.restore();
  };
  GL.Portrait.beast = Fa.tame;
})(globalThis.GL);
