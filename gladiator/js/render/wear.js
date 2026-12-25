/* Gladiator · render/wear.js: what a fight does to somebody, and where. Dust, sweat, bruises, wounds, blood, dents and torn cloth are written down here,
   and painted by gore.js into the parts of the body themselves, so they are lit like it and move with it. A wear record lives on the spec as S.wr. */
(function (GL) {
  "use strict";
  const U = GL.U, R = Math.random, PI = Math.PI, clamp = U.clamp, Go = GL.Gore, W = (GL.Wear = {}), HEAVY = { gash: 1, stab: 1, crush: 1 };
  /* where on each part a mark may land: middle, half width, half height, how large a blow gets there and how long at most */
  const AT = { torso: [2, -31, 10, 15, 19, 26], head: [2.4, -2, 5, 6, 9.4, 12], upper: [14, 0, 7, 2.6, 11, 15], fore: [14, 0, 7, 1.8, 9.4, 13], thigh: [20, 0, 9, 3, 12, 17], calf: [17, 0, 9, 1.8, 10, 14], shield: [6, 0, 8, 30, 13, 20] };
  const MOST = { torso: 8, head: 4, shield: 7 }, SUB = { arm: ["upper", "fore"], arm2: ["upper", "fore"], legs: ["thigh", "calf"], legs2: ["thigh", "calf"] }, HALF = { upper: 7.6, fore: 5.6, thigh: 9.6, calf: 6.4 };
  let ids = 0;
  W.fresh = () => ({ id: "f" + ++ids, own: 1, dust: 0, sweat: 0, tear: 0, dents: 0, soak: 0, hands: 0, p: {}, r: {} });
  /* a fight never writes into a record that somebody else is looking at */
  W.own = (w) => { if (w.own) return w; const n = W.fresh(), id = n.id; Object.assign(n, w, { id, own: 1, p: {}, r: { ...w.r } }); for (const k in w.p) n.p[k] = w.p[k].map((q) => ({ ...q, dry: 1 })); return n; };
  const where = (zone, r) => { if (!SUB[zone]) return zone; return zone + ":" + SUB[zone][r() < 0.5 ? 0 : 1]; }, base = (slot) => slot.split(":")[1] || slot;
  /* k: gash | stab | crush | spray | dirt | dent. s 0..1. The oldest mark on a part makes room, small ones first; what is older dries */
  W.mark = (w, slot, k, s, o = {}, r = R) => {
    const n = base(slot), a = AT[n]; if (!a) return null; const l = (w.p[slot] = w.p[slot] || []), most = W.lite ? 3 : MOST[n] || 4; if (l.length >= most) { let i = l.findIndex((q) => !HEAVY[q.k] || q.s < 0.4); if (i < 0) i = 0; l.splice(i, 1); }
    for (const q of l) if (W.now !== undefined && W.now - q.b > 11) q.dry = 1; let x, y, t = 0; do { x = a[0] + (r() - 0.5) * 2 * a[2]; y = a[1] + (r() - 0.5) * 2 * a[3]; } while (++t < 5 && HEAVY[k] && l.some((q) => HEAVY[q.k] && Math.hypot(q.x - x, q.y - y) < a[4] * 0.55));
    const q = { k, x: o.x ?? x, y: o.y ?? y, a: o.a ?? (r() - 0.5) * 1.8, s: clamp(s, 0.05, 1), seed: 1 + Math.floor(r() * 9999), b: W.now, dry: o.dry ? 1 : 0 }; l.push(q); w.r[slot] = (w.r[slot] || 0) + 1; return q;
  };
  /* a blow lands. pow 0..1; o.kind: how the weapon hurts; o.a: the way it went over the body */
  W.hit = (w, zone, pow, o) => {
    const legs = zone === "legs", slot = o.block ? "shield" : where(zone === "arm" && R() < 0.3 ? "arm2" : legs && R() < 0.2 ? "legs2" : zone, R);
    w.dust = Math.min(1, w.dust + 0.02 + pow * 0.03); w.tear = Math.min(1, w.tear + (legs ? 0.16 : 0.05) * (0.4 + pow)); if (o.metal || o.block) { w.dents++; if (o.block || pow < 0.5 || !o.blood) W.mark(w, slot, "dent", 0.25 + pow * 0.7); }
    if (o.block) return null; if (!o.blood) { W.mark(w, slot, pow > 0.4 && o.kind === "crush" ? "crush" : "dirt", o.kind === "crush" ? 0.24 : 0.2 + pow * 0.6); return null; }
    /* a glancing blow scratches and spatters; the rest opens something */
    const s = pow < 0.14 ? 0.16 : 0.2 + pow * 0.8, q = W.mark(w, slot, o.kind || "gash", s, { a: o.a === undefined ? undefined : o.a + (R() - 0.5) * 0.5 }); if (zone === "torso" || legs) { const k = w.soak; w.soak = Math.min(1, w.soak + 0.05 + pow * 0.2); void k; }
    /* and it runs down: over the arm, on to the hand, on to the foot */ if (pow > 0.42) { if (zone === "head") W.mark(w, "torso", "spray", pow * 0.6, { y: -50, a: PI / 2 }); else if (zone === "torso") W.mark(w, "legs:thigh", "spray", pow * 0.6, { x: 10, a: 0 }); else if (legs) W.mark(w, slot.replace("thigh", "calf"), "spray", pow * 0.5, { a: 0 }); } return q;
  };
  /* somebody else's blood */
  W.spatter = (w, v, a = PI) => { const z = R(); W.mark(w, z < 0.34 ? "torso" : z < 0.52 ? "head" : z < 0.8 ? "arm:fore" : "legs:thigh", "spray", v, { a }); w.hands = Math.min(1, w.hands + v * 0.5); };
  /* somebody whose last fight still shows, or who likes to look that way. v 0..1, b: with blood */
  W.make = (v, b, seed) => { const w = W.fresh(), r = U.make(seed || 5); ids--; w.id = "m" + [Math.round(v * 100), b ? 1 : 0, seed || 5].join("_"); w.own = 0; w.dust = v * 0.95; w.tear = v > 0.4 ? v : 0; w.sweat = v * 0.4; w.hurt = b ? v * 0.8 : 0; w.soak = b ? v * 0.5 : 0; w.hands = b ? v * 0.4 : 0; for (const z of ["torso", "head", "arm:upper", "arm:fore", "legs:thigh", "legs:calf", "arm2:upper", "legs2:calf"]) for (let i = 0, n = Math.round(v * (z === "torso" ? 3.6 : z === "head" ? 1.6 : 1.4) * (0.7 + r() * 0.5)); i < n; i++) W.mark(w, z, b ? (i % 2 ? "spray" : "gash") : "dirt", (b ? 0.18 : 0.3) + r() * 0.4 * v, { dry: 1 }, r); for (let i = 0; i < v * 3.4; i++) W.mark(w, "shield", "dent", 0.2 + r() * 0.5, {}, r); return w; };
  const GRIT = { dusty: [0.3, 0], battle: [0.66, 0], bloody: [0.8, 1] };
  /* the look they chose, or this day's fight, whichever is worse */
  W.of = (f) => { const on = GL.set.wear !== 0, s = f.scuff, G = GL.G, g = GRIT[(f.look || {}).grit], a = on && s && G && s.d === G.day ? s.v : 0; if (g && g[0] >= a) return W.make(g[0], g[1] && GL.set.blood, 11); return a ? W.make(a, s.b && GL.set.blood, 7 + G.day) : null; };
  W.key = (f) => { const s = f.scuff, G = GL.G; return s && G && s.d === G.day ? "~" + s.v + (s.b || 0) + (GL.set.wear ?? 1) + GL.set.blood + (GL.set.gore ?? 1) : ""; };
  W.hurt = (w, v, dt) => { w.hurt = U.lerp(w.hurt || 0, v, 1 - Math.pow(0.35, dt)); };

  /* ---- the name of what is on a part. The same words mean the same picture ---- */
  const step = (v, l) => { let n = 0; for (const x of l) if (v >= x) n++; return n; }, dustOf = (w) => step(w.dust, W.lite ? [0.5] : [0.3, 0.7]), hurtOf = (w) => step(w.hurt || 0, W.lite ? [0.6] : [0.3, 0.6, 0.82]);
  W.at = (S, slot) => {
    const w = S.wr; if (!w) return ""; const n = base(slot); let k = w.r[slot] ? "!" + w.id + slot + w.r[slot] : ""; const d = n === "shield" || n === "upper" ? 0 : dustOf(w); if (d) k += "~d" + d; if (n === "torso" || n === "head") { const h = hurtOf(w); if (h) k += "~h" + h; if (n === "torso" && w.belly) k += "~b"; if (n === "torso" && w.off === "head") k += "~n"; } if (n === "upper" && w.off === "arm" && slot[3] === ":") k += "~s"; return k;
  };
  /* cloth: how much blood it has drunk, and how torn it is. Hands and feet: how red, how dusty */
  W.hemAt = (S) => { const w = S.wr; if (!w) return ""; const k = step(w.soak, [0.08, 0.3, 0.6]), t = step(w.tear, [0.3, 0.7]), d = dustOf(w); return k + t + d ? `~k${k}${t}${d}` : ""; };
  W.endAt = (S, foot) => { const w = S.wr; if (!w) return ""; const h = step(foot ? w.soak - 0.2 : w.hands, [0.18, 0.55]), d = foot ? dustOf(w) : 0; return h + d ? `~e${h}${d}` : ""; };

  /* ---- painting, inside the part. down: where the ground is, seen from the part ---- */
  const CLOTH = 25;
  W.paint = (K, S, slot, down = PI / 2) => {
    const w = S.wr; if (!w) return; const n = base(slot), a = AT[n], limb = HALF[n], bt = n === "torso" ? S.bt : 1, wide = limb ? (n === "upper" || n === "fore" ? S.ba : S.bl) : 1; K.save(); if (limb) K.scale(1, wide); else if (bt !== 1) K.scale(bt, 1);
    const h = n === "torso" || n === "head" ? hurtOf(w) : 0, bare = (x, y) => { const m = K.what(x, y); return m > 92 && m < 110; };
    /* bruises come up slowly, one after the other */ if (h) for (const [at, x, y, rx, ry] of n === "torso" ? [[1, 9, -24, 8, 6.4], [2, -7, -38, 7.6, 6], [3, 5, -45, 7, 5], [3, -4, -14, 8, 5]] : [[2, 5, 2.4, 4.4, 3], [3, 1, 6, 4, 2.6]]) if (h >= at && (n === "head" ? !S.shut : bare(x, y))) { K.blush(x, y, rx * 1.2, ry * 1.2, 0.4, "#6b2a4c", 0.5); K.blush(x + 1, y, rx * 0.7, ry * 0.7, 0.2, "#3f1838", 0.4); K.blush(x - rx * 0.6, y + ry * 0.5, rx * 0.7, ry * 0.6, 0, "#8a7a34", 0.28); if (n === "head") K.bump(x, y - 0.6, rx * 0.8, ry * 0.8, 0, 1.2); }
    for (const q of w.p[slot] || []) {
      const m = K.what(q.x, q.y); if (m < 0) continue; const hard = m > 125, cloth = m < CLOTH, z = { ...q }; let k = q.k; if (cloth && HEAVY[k]) { /* cloth drinks first, then it gives */ const r = U.make(q.seed + 5); K.coat(Go.blob(r, q.x + Math.cos(down) * 3, q.y + Math.sin(down) * 3, a[4] * (0.5 + q.s * 0.3), a[4] * (0.4 + q.s * 0.34), 12, 0.6), q.dry ? "#4a1a12" : "#6a120a", 0.82, 0, null); }
      if (cloth && k === "dent") k = "dirt"; if (hard && k === "crush" && q.s < 0.3) k = "dent"; if (hard && HEAVY[k]) z.s *= 0.72; if (!GL.set.blood && (HEAVY[k] || k === "spray") && k !== "crush") continue; if (!Go.on()) z.s = Math.min(z.s, 0.5);
      Go.wound(K, z, { skin: S.skin, hard, big: a[4], lim: a[5], dir: down, bone: n !== "torso", k: n === "head" ? 0.66 : limb ? 0.8 : 1, wet: n === "head" ? 0.7 : 1.4 });
    }
    if (n === "torso" && w.belly) Go.belly(K, S);
    const d = n === "shield" || n === "upper" ? 0 : dustOf(w); if (d) for (const [x, y, rx, ry, v] of n === "torso" ? [[-6, -8, 16, 12, 0.5], [12, -46, 9, 9, 0.34], [-12, -48, 9, 10, 0.4]] : n === "head" ? [[-3, 7, 9, 5, 0.42], [-7, -5, 6, 7, 0.3]] : n === "calf" ? [[30, 2, 17, 9, 0.75], [4, -2, 8, 7, 0.4]] : n === "thigh" ? [[38, 0, 12, 10, 0.45]] : [[2, 3, 8, 6, 0.5], [18, 3, 9, 5, 0.3]]) K.blush(x, y, rx, ry, 0.2, "#c39a62", v * (d > 1 ? 1 : 0.6));
    if (w.sweat > 0.35 && n === "torso" && h > 0) for (const [x, y] of [[11, -48], [8, -33], [-6, -46], [2, -28], [13, -40]]) if (bare(x, y)) K.coat(`M${x} ${y - 1.5} Q${x + 0.9} ${y + 0.4} ${x} ${y + 1} Q${x - 0.9} ${y + 0.4} ${x} ${y - 1.5} Z`, S.skin, 0.4, 0.7); K.restore();
  };
  /* the lower garment: len is where the hem is */
  W.hem = (K, S, len) => {
    const w = S.wr; if (!w || len <= 0) return; const k = step(w.soak, [0.08, 0.3, 0.6]), t = step(w.tear, [0.3, 0.7]), d = dustOf(w), r = U.make(77); if (d) K.blush(-2, len, 20, len * 0.6, 0, "#b48c56", d * 0.26);
    for (let i = 0; i < k * 2; i++) { const x = [5, -6, 11, 1, -11, 8][i], l = len * [0.92, 0.6, 0.5, 0.8, 0.45, 1][i] * (0.55 + k * 0.17), g = [6, 4.4, 3.4, 4, 3, 4][i], L = [[x - g, -1]]; for (let j = 1; j < 5; j++) L.push([x - g * (1 - j * 0.12) + (r() - 0.5) * 2, (l * j) / 5]); L.push([x, l]); for (let j = 4; j > 0; j--) L.push([x + g * (1 - j * 0.12) + (r() - 0.5) * 2, (l * j) / 5]); L.push([x + g, -1]); const p = Go.smooth(L, 1); K.coat(p, "#5e1009", 0.66, 0, null); if (k > 1 && i % 2 === 0) Go.run(K, r, x, 1, 1.5, l * 0.86, PI / 2, Go.RED.blood, 0.3); }
    for (let i = 0; i < t * 2; i++) { const x = [7, -9, 12, -2][i], h = 7 + i * 2.4 + r() * 4; K.rip(`M${x - 2.2} ${len + 16} L${x - 1.8} ${len - 2} L${x - 0.6} ${len - h * 0.6} L${x + 0.3} ${len - h} L${x + 1} ${len - h * 0.5} L${x + 2} ${len - 1} L${x + 2.6} ${len + 16} Z`); }
  };
  /* a hand that has been in it, a foot that has stood in it */
  W.end = (K, S, foot) => { const w = S.wr; if (!w) return; const h = step(foot ? w.soak - 0.2 : w.hands, [0.18, 0.55]), d = foot ? dustOf(w) : 0, r = U.make(foot ? 21 : 13); if (d) K.blush(2, 4, 17, 8, 0, "#c39a62", d * 0.38); for (let i = 0; i < h * 5; i++) K.coat(Go.blob(r, (r() - 0.5) * (foot ? 24 : 10), (r() - 0.5) * (foot ? 8 : 9), 0.8 + r() * 2, 0.6 + r() * 1.4, 8, 0.6), r() < 0.6 ? Go.RED.blood : Go.RED.deep, 0.92, 0.4); };
  /* what stays on a weapon. x0..x1: the part that did the work; w: how broad it is there */
  W.blade = (K, n, x0, x1, w) => { const r = U.make(41 + n), l = x1 - x0; for (let i = 0; i < 4 + n * 4; i++) { const u = 1 - Math.pow(r(), 1.7) * (0.4 + n * 0.2), x = x0 + l * u, s = (1 + r() * 2.6) * (0.6 + n * 0.22); K.coat(Go.blob(r, x, (r() - 0.45) * w, s * 2.1, s * 0.9, 9, 0.8), r() < 0.7 ? Go.RED.blood : Go.RED.deep, 1, 0.4 + r() * 0.4); } for (let i = 0; i < n + 1; i++) Go.run(K, r, x1 - r() * l * 0.3, 0, 1.3, -l * (0.25 + r() * 0.3), 0, Go.RED.blood, 0.5); if (n > 2 && Go.on()) for (let i = 0; i < 3; i++) K.coat(Go.blob(r, x1 - r() * l * 0.35, (r() - 0.5) * w * 0.8, 1.5, 1, 8, 0.7), Go.RED.meat, 1, 1.2); };
  W.wetOf = (v) => step(v || 0, [0.08, 0.34, 0.68]);
  /* a painted face, 200 units wide. n 1: marked, 2: battered */
  W.face = (K, n, blood, skin) => {
    const o = { skin, k: 2.7, big: 26, lim: 34, wet: 0.7, bone: 1, dir: PI / 2 }; for (const [x, y, r, q] of [[70, 118, 17, 10], [128, 134, 16, 9], [118, 62, 16, 7]]) K.blush(x, y, r, q, -0.4, "#8a6a3e", 0.5); K.blush(121, 105, 17, 11, 0.1, "#5a1f44", n > 1 ? 0.72 : 0.42); K.blush(114, 110, 12, 7, 0.1, "#34122e", n > 1 ? 0.5 : 0.24); if (n > 1) { K.bump(121, 104, 13, 8, 0, 2.6); K.blush(74, 126, 15, 13, 0.4, "#6b2440", 0.6); K.bump(74, 124, 13, 10, 0, 2.2); K.blush(80, 134, 10, 7, 0, "#8a7a34", 0.4); }
    if (!blood) return; Go.wound(K, { k: "gash", x: 127, y: 76, a: 0.42, s: n > 1 ? 0.6 : 0.3, seed: 12 }, o); const r = U.make(8); Go.run(K, r, 101, 121, 3, n > 1 ? 15 : 8, PI / 2, Go.RED.blood, 0.5); if (n < 2) return; Go.wound(K, { k: "gash", x: 72, y: 112, a: 0.36, s: 0.46, seed: 31 }, o); K.cut("M92 98 L104 101 M95 103 L103 106", 1.6, 1.4, 0.6, "#4a0705");
    /* a split lip, and red teeth behind it */ Go.wound(K, { k: "gash", x: 108, y: 140, a: 1.3, s: 0.2, seed: 5 }, { ...o, big: 18 }); Go.run(K, r, 109, 143, 3, 20, PI / 2 + 0.1, Go.RED.blood, 0.6); Go.run(K, r, 97, 122, 2.6, 17, PI / 2, Go.RED.blood, 0.5); Go.wound(K, { k: "spray", x: 84, y: 124, a: 1.2, s: 0.55, seed: 77 }, { ...o, big: 46, k: 2 });
  };
})(globalThis.GL);
