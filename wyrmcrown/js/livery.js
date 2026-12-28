/* Wyrmcrown · js/livery.js: what an army has on. No two men own the same things, because they brought them from home; but whoever pays them gave them all the same cloth,
   and it is on the front of every one of them, and on the shield, where you can see it from the other end of a field. */
(function (GL, WY) {
  "use strict";
  const B = GL.BASES; B.o_plank = { price: 40, slot: "off", name: "Painted shield", block: 0.72, stab: 0.8, wt: 4, shape: "plank", desc: "Planks, an iron boss, and the colours of whoever pays you." }; B.o_kite = { price: 80, slot: "off", name: "Kite shield", block: 0.78, stab: 0.7, wt: 6, shape: "kite", desc: "Long enough for your leg as well." };
  B.arcus_cross = { ...B.arcus, name: "Crossbow", desc: "Any fool can learn it in a week, which is what knights have against it." };
  const V = (WY.Livery = {});
  /* w weapon, o off hand, h head, c what is under the cloth, l the cloth itself, s what is painted on the shield. The rest is somebody's own */
  const L = (V.LOOKS = {
    spear: [{ o: "o_plank", h: "h_kettle", c: "padded", l: "jupon", s: "emblem" }, { o: "o_kite", h: "h_coif", c: "leather", l: "tabard", s: "chev" }, { o: "o_plank", h: "h_nasal", c: "padded", l: "sash", s: "quarter", w: { hose: "#4a4038" } }, { o: "o_plank", hood: 1, c: "leather", l: "bib", s: "cross", w: { hose: "#6a5a44" } }],
    sword: [{ o: "o_heater", h: "h_kettle", c: "mail", l: "tabard", s: "emblem" }, { o: "o_kite", w1: "w_axe", h: "h_nasal", c: "mail", l: "half", s: "pale" }, { o: "o_plank", h: "h_coif", c: "leather", l: "jupon", s: "cross", w: { cape: "short" } }, { o: "o_heater", w1: "w_mace", h: "h_basc", c: "scale", l: "sash", s: "quarter" }],
    bow: [{ hood: 1, c: "leather", l: "bib" }, { w1: "arcus_cross", h: "h_kettle", c: "padded", l: "jupon", w: { hose: "#5a4a3a" } }, { bare: 1, c: "padded", l: "sash", w: { hose: "#3e4438" } }, { w1: "arcus_cross", h: "h_coif", c: "leather", l: "tabard" }],
    knight: [{ o: "o_heater", h: "h_great", c: "cuir", l: "tabard", s: "emblem", w: { cape: "long" } }, { o: "o_kite", w1: "w_mace", h: "h_basc", c: "cuir", l: "half", s: "chev" }, { o: "o_heater", h: "h_nasal", c: "scale", l: "sash", s: "quarter", w: { cape: "long" } }],
    raider: [{ o: "o_plank", h: "h_nasal", c: "leather", l: "sash", s: "emblem", w: { cape: "fur" } }, { o: "o_plank", hood: 1, w1: "w_mace", c: "padded", l: "jupon", s: "cross" }, { o: "o_plank", bare: 1, c: "leather", l: "bib", s: "pale", w: { cape: "short", hose: "#4a3a2c" } }, { o: "o_kite", w1: "w_arming", h: "h_coif", c: "mail", l: "half", s: "quarter" }],
    rider: [{ o: "o_heater", h: "h_nasal", c: "mail", l: "tabard", s: "emblem", w: { cape: "short" } }, { o: "o_kite", h: "h_kettle", c: "mail", l: "half", s: "quarter" }],
  });
  const KITS = { spear: "levy", sword: "arms", bow: "archer", knight: "knight", raider: "raider", rider: "arms" }, HEX = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), dye = (c, k) => "#" + HEX(c).map((v) => Math.max(0, Math.min(255, Math.round(v * (1 + k)))).toString(16).padStart(2, "0")).join("");
  /* from the other end of a field, are these two the same colour? */
  V.far = (a, b) => { const p = HEX(a), q = HEX(b); return Math.hypot((p[0] - q[0]) * 1, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * 0.9); };
  /* two armies that dress alike kill their own friends, so the second one turns its coats inside out */
  V.pair = (mine, foe) => { if (V.far(mine[0], foe[0]) > 58) return foe; if (V.far(mine[0], foe[1]) > 58) return [foe[1], foe[0], foe[2]]; return [V.far(mine[0], "#8a2018") > 58 ? "#8a2018" : "#e8dcc0", foe[1], foe[2]]; };
  /* a farmhand's brown is a good colour for a farmhand. Across a field it is the colour of the field: an army has the same cloth, dyed twice */
  V.dyed = (c) => { let [r, g, b] = HEX(c); const hi = Math.max(r, g, b), lo = Math.min(r, g, b), s = (hi - lo) / (hi || 1); if (s < 0.12 || s > 0.58) return c; const k = 0.6 / s, up = Math.max(1, 138 / hi); [r, g, b] = [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round((hi - (hi - v) * k) * up)))); return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""); };
  V.many = (t) => (L[t] || []).length;
  /* one of them. side, type, which look, the colours; kit: when the story says what they are, they are that, in somebody else's hat */
  V.man = (side, t, i, col, kit) => {
    const k = L[t][i % L[t].length], a = dye(col[0], [0, -0.1, 0.09, -0.05][i % 4]), b = col[1], f = WY.rec({ id: `${side}${t}${i}k`, kit: kit || KITS[t], a, b, emb: col[2], lvl: 3, bs: side ? ["full", "stubble", "full", "none"][i % 4] : undefined }), g = f.gear, w = f.wear, it = (x) => (x ? { base: x, q: 1 } : null);
    if (k.hood) { g.head = null; w.helm = { s: "hood", c: a }; } else if (k.bare) { g.head = null; w.helm = { s: "none" }; } else { g.head = it(k.h); if (w.helm) delete w.helm; }
    if (kit !== "peasant") w.chest = { s: `liv:${k.c}:${k.l}` }; else w.chest = { s: `liv:none:${["sash", "bib"][i % 2]}` }; if (w.mask && i % 2) delete w.mask;
    if (k.o) g.off = it(k.o); if (k.s) w.shield = { s: k.s, c: a, c2: b }; if (k.w1) g.weapon = it(k.w1); if (t === "rider") g.weapon = it("w_spear"); const x = k.w || {}; delete w.cape; if (x.cape) w.cape = { s: x.cape, c: a, c2: b }; if (x.hose) w.hose = x.hose; f.look.height = ["m", "t1", "s1", "m"][(i + side) % 4]; return f;
  };
  if (!GL.Armory) return;

  /* ================= painting ================= */
  const Ar = GL.Armory, M = GL.Relief.M, { tone, mix } = GL.Anatomy, chest = Ar.chest;
  /* a crossbow: a bow that lies down, on a piece of furniture. The hand is under the middle of it, so the string is where a string would be */
  Ar.tips.arcus_cross = 40; const bow = Ar.bow, wb = Ar.WBOX; const X6 = GL.SixArt, str = X6.string; X6.string = (c, id, ...a) => (id === "arcus_cross" ? 0 : str(c, id, ...a)); /* it has its own */ Ar.WBOX = (id, mv) => (id === "arcus_cross" ? [-50, -40, 100, 80] : wb(id, mv));
  Ar.bow = (K, id, W, wood) => { if (id !== "arcus_cross") return bow(K, id, W, wood); K.fill("M-46 -1 Q-42 -6 -30 -4.6 L-8 -4 L30 -3.4 L31 1.6 L-6 2.4 L-26 3.4 Q-36 9 -45 8 Z", "#6d4526", { m: M.wood, l: 2, b: 1.8 }); K.ink("M-38 0 L26 -1.4", "#3a2012", 0.9, 0.5); K.fill("M-10 2 L-6 2 L-9 11 L-12 10 Z", "#5c6166", { m: M.metal, l: 2.4, b: 0.8 }); /* the bow of it, seen from a little to one side */ for (const k of [-1, 1]) { K.strand(`M27 ${k * 1} Q30 ${k * 14} 19 ${k * 27}`, 5, 2.4, 0.8, "#4e555b", 1, M.metal); K.strand(`M19 ${k * 27} L-9 -2`, 1.5, 3, 0.8, "#e0d4b4", 1, M.cloth); } K.fill("M23 -6 L30 -6 L30 5 L23 5 Z", "#8a3a22", { m: M.leather, l: 3.4, b: 1.2 }); K.strand("M30 -4 Q41 -4 41 0 Q41 4 30 3", 2.2, 3, 0.8, "#70777d", 1, M.metal); K.strand("M-8 -4 L33 -4.4", 2, 4, 0.8, "#c39a62", 1, M.wood); K.fill("M31 -7 L41 -4.4 L31 -1.8 Z", "#d3dade", { m: M.metal, l: 4, b: 0.8 }); };
  /* the cloth over whatever a man has on, in body space: shoulders at -54, belt at 0 */
  const CLOTH = {
    tabard: "M-9.6 1 Q-11.6 -18 -14 -34 Q-15 -46 -11 -53 L-6.4 -54 Q-3 -48.4 1.6 -48 Q5.6 -48.4 8 -54.6 L13 -52.6 Q16 -44 15.6 -36 Q14 -24 11.6 -16 Q10.4 -8 11.6 1 Z",
    jupon: "M-11.6 1 Q-13.6 -18 -18 -35 Q-20 -49 -9 -54.6 Q-6 -51.6 -1 -50.6 Q4 -51 6.4 -55.2 Q17.6 -52.6 19 -42 Q19.6 -30 13.6 -18 Q11.6 -10 13.4 1 Z",
    bib: "M-19 -37 Q-20 -50 -9 -55 Q-6 -51.6 -1 -50.6 Q4 -51 6.4 -55.4 Q17.6 -53 19.4 -41 Q17 -31 11 -30 L6 -24 L1 -29 L-5 -23 L-9 -30 Q-15 -30 -19 -37 Z",
    sash: "M-18.6 -46 Q-15 -54 -8 -55 Q3 -36 14 -14 L13 -1 Q3 -8 -4 -20 Q-12 -34 -18.6 -46 Z",
  };
  const coat = (K, S, k) => {
    const a = S.c1, b = S.main === a ? S.trim : S.c2, half = k === "half", d = CLOTH[half ? "tabard" : k], paint = (f) => { const q = K.c; q.save(); q.globalCompositeOperation = "source-atop"; f(q); q.restore(); };
    K.fill(d, a, { m: M.cloth, l: 2.6, b: 1.8 }); if (half) K.in(d, () => paint((q) => { q.fillStyle = b; q.fillRect(2, -60, 24, 66); }));
    if (k === "jupon") for (let i = 0; i < 6; i++) { const x = -13 + i * 5.2; K.cut(`M${x} -53 Q${x * 0.86} -28 ${x * 0.8} 0`, 1.2, 1.2, 0.14, tone(a, -0.7)); } else if (k !== "bib") K.cut(k === "sash" ? "M-12 -48 Q-2 -28 10 -9" : "M-8 -36 Q-6.6 -18 -7.4 -2 M11 -34 Q8.4 -18 9 -2", 1.6, 1.1, 0.14, tone(a, -0.7));
    if (k === "jupon" || k === "tabard") paint((q) => WY.arms(q, S.emb, 2.4, -33, 8.4, S.trim)); if (k === "tabard" || half) K.ridge("M-7 -53 Q-3 -47.4 1.6 -47 Q5.8 -47.4 8.4 -53.6", 2, 0.8, S.trim); if (k === "bib") K.ridge("M-18 -38 Q-14 -31 -9 -30.6 L-5 -24 L1 -29.6 L6 -25 L11 -30.6 Q16 -32 18.6 -40", 1.8, 0.7, S.trim); if (k === "sash") K.ridge("M-9 -54 Q2 -36 13.6 -14", 1.6, 0.7, S.trim);
  };
  Ar.chest = (K, S) => { const c = S.chest || ""; if (!c.startsWith("liv:")) return chest(K, S); const [, under, cloth] = c.split(":"); if (under !== "none") chest(K, { ...S, chest: under, M: under === "leather" ? { ...S.M, chest: Object.assign(GL.STYLE.mat.leather.slice(0, 3), { old: 0 }) } : S.M }); coat(K, S, cloth); };
  /* shields somebody has painted. The pattern is his village's; the colours are not */
  const face = (K, S, d, y, r) => K.in(d, () => { const q = K.c, a = S.s1, b = S.s2, k = S.shield; q.save(); q.globalCompositeOperation = "source-atop"; q.fillStyle = b; q.beginPath(); if (k === "quarter") { q.rect(4, -60, 40, 60 + y); q.rect(-40, y, 44, 70); q.fill(); } else if (k === "pale") { q.rect(4, -60, 40, 130); q.fill(); } else if (k === "cross") { q.rect(0, -60, 8, 130); q.rect(-40, y - 4, 90, 8); q.fill(); } else if (k === "chev") { q.moveTo(-20, y + 15); q.lineTo(4, y - 7); q.lineTo(28, y + 15); q.lineTo(28, y + 27); q.lineTo(4, y + 5); q.lineTo(-20, y + 27); q.fill(); } else WY.arms(q, S.emb, 4, y, r, b); void a; q.restore(); });
  Ar.SBOX.plank = [-24, -34, 56, 68]; Ar.SBOX.kite = [-26, -44, 60, 98]; const PL = "M4 -27 Q20 -26 20.4 0 Q20 26 4 27 Q-12 26 -12.4 0 Q-12 -26 4 -27 Z", KI = "M4 -38 Q20 -37 20.6 -20 Q20 14 4 46 Q-12 14 -12.6 -20 Q-12 -37 4 -38 Z";
  Ar.OWNS.plank = (K, S, id, c) => { K.fill(PL, S.s1, { m: M.wood, l: 1.8, b: 1.6 }); for (const x of [-6, 0, 8, 14]) K.cut(`M${x} -25 L${x} 25`, 0.8, 0.7, 0.16); face(K, S, PL, 0, 13); K.strand(PL, 2.6, 2.8, 0.8, "#6a4a2c", 1, M.leather); if (S.shield !== "emblem") K.dot(4, 0, 5, tone(c, 0.04), { m: M.metal, l: 5, b: 2 }); };
  Ar.OWNS.kite = (K, S, id, c) => { K.fill(KI, S.s1, { m: M.leather, l: 1.8, b: 1.6 }); face(K, S, KI, -10, 14); K.strand(KI, 2.4, 2.6, 0.8, tone(c, -0.05), 1, M.metal); };
  void mix;

  /* a line of them for a painting: feet at (x, y), h how tall. None of them moves, and none of them is the same */
  const FIT = ["spear", "sword", "spear", "bow", "knight", "spear", "sword"];
  V.stand = (c, x, y, h, side, i, col, dir = 1, t) => { const T = t || FIT[i % FIT.length], id = side + T + (i % V.many(T)) + col.join(), sp = made[id] || (made[id] = GL.Rig.spec(V.man(side, T, i, col), 0)), s = h / 168, po = GL.Rig.pose({ st: "idle", cls: sp.cls, stance: sp.stance, pole: sp.pole, bow: sp.bow, time: i * 0.7, seed: i, t: 0 }); c.save(); c.translate(x, y); c.fillStyle = "rgba(20,14,8,.3)"; c.beginPath(); c.ellipse(4 * s, 2 * s, 30 * s, 6 * s, 0, 0, 7); c.fill(); c.scale(s * dir, s); GL.Rig.draw(c, sp, po, { time: i }); c.restore(); }; const made = {};
})(globalThis.GL, globalThis.WY);
