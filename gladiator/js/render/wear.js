/* Gladiator · render/wear.js: what a fight does to somebody. Dust, sweat, cuts, blood, dents and torn cloth, painted over
   whatever they are wearing, so it works with every body, garment and piece of armor. A wear record lives on the spec as S.wr. */
(function (GL) {
  "use strict";
  const U = GL.U, PI = Math.PI, W = (GL.Wear = {}), R = Math.random, MAX = 6;
  const ZONES = ["head", "torso", "arm", "legs", "shield"], RED = ["#4a0b07", "#8f1c11"], MUD = ["rgba(66,42,20,.55)", "rgba(150,112,66,.6)"];
  W.fresh = () => ({ dust: 0, sweat: 0, wet: 0, tear: 0, dents: 0, m: { head: [], torso: [], arm: [], legs: [], shield: [] } });
  /* where on each part a mark may land: [x, y, half width, half height] */
  const AT = { head: [3, -2, 6, 7], torso: [2, -32, 12, 17], arm: [14, 0, 9, 3], legs: [18, 0, 12, 3], shield: [5, 0, 9, 32] };
  const blob = (r, rnd, drip) => { const n = 8, p = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, q = r * (0.62 + rnd() * 0.62); p.push([Math.cos(a) * q * 1.15, Math.sin(a) * q]); } let d = ""; for (let i = 0; i <= n; i++) { const a = p[i % n], b = p[(i + 1) % n], x = ((a[0] + b[0]) / 2).toFixed(1), y = ((a[1] + b[1]) / 2).toFixed(1); d += i ? `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${x} ${y}` : `M${x} ${y}`; } d += "Z"; if (drip) for (let i = 0; i < 2; i++) { const x = (i - 0.4) * r * 0.8, l = r * (0.9 + rnd() * 1.5); d += `M${(x - 0.9).toFixed(1)} 0 L${(x + 0.9).toFixed(1)} 0 L${(x + 0.7).toFixed(1)} ${l.toFixed(1)} A0.9 0.9 0 0 1 ${(x - 0.7).toFixed(1)} ${l.toFixed(1)} Z`; } return new Path2D(d); };
  /* k: blood | cut | dirt | dent. The oldest mark on a part makes room for the newest */
  W.mark = (w, zone, k, size, rnd = R) => { const l = w.m[zone], a = AT[zone]; if (!l) return; const most = zone === "head" ? 4 : MAX; if (zone === "head") size = Math.min(size, k === "cut" ? 5 : 2.9); if (l.length >= most) l.shift(); const m = { k, b: W.now, dl: k === "blood" && size > 2.6 ? size * (0.9 + rnd() * 1.4) : 0, dx: (rnd() - 0.5) * size * 0.7, x: a[0] + (rnd() - 0.5) * 2 * a[2], y: a[1] + (rnd() - 0.5) * 2 * a[3], r: size, a: (rnd() - 0.5) * 1.6 }; if (k !== "cut" && k !== "dent") m.p = blob(size, rnd); l.push(m); };
  /* a blow lands. pow 0..1 */
  W.hit = (w, zone, pow, o) => {
    if (o.blood && !o.block && (zone === "torso" || zone === "legs")) w.soak = Math.min(1, (w.soak || 0) + 0.06 + pow * 0.16);
    w.dust = Math.min(1, w.dust + 0.02 + pow * 0.03); w.tear = Math.min(1, w.tear + (zone === "legs" ? 0.14 : 0.05) * (0.4 + pow));
    if (o.blood && !o.block) { W.mark(w, zone, "blood", 1.8 + pow * 3.6); if (o.edge && pow > 0.25) W.mark(w, zone, "cut", 3 + pow * 5); if (pow > 0.6 && zone !== "torso") W.mark(w, "torso", "blood", 1.4 + pow * 1.6); } else if (!o.block) W.mark(w, zone, "dirt", 2.4 + pow * 3);
    if (o.metal || o.block) { W.mark(w, o.block ? "shield" : zone, "dent", 3 + pow * 6); w.dents++; }
  };
  /* somebody whose last fight still shows, or who likes to look that way. v 0..1, b: with blood */
  W.make = (v, b, seed) => { const w = W.fresh(), r = U.make(seed || 5); w.dust = v * 0.95; w.tear = v > 0.4 ? v : 0; w.sweat = v * 0.4; ZONES.forEach((z) => { for (let i = 0, n = Math.round(v * 3.4); i < n; i++) W.mark(w, z, z === "shield" ? "dent" : b && i % 2 === 0 ? "blood" : i % 3 === 1 ? "cut" : "dirt", 2 + r() * 2.6 * (0.5 + v), r); }); return w; };
  const GRIT = { dusty: [0.3, 0], battle: [0.66, 0], bloody: [0.8, 1] };
  /* the look they chose, or this day's fight, whichever is worse */
  W.of = (f) => { const on = GL.set.wear !== 0, s = f.scuff, G = GL.G, g = GRIT[(f.look || {}).grit], a = on && s && G && s.d === G.day ? s.v : 0; if (g && g[0] >= a) return W.make(g[0], g[1] && GL.set.blood, 11); return a ? W.make(a, s.b && GL.set.blood, 7 + G.day) : null; };
  W.key = (f) => { const s = f.scuff, G = GL.G; return s && G && s.d === G.day ? "~" + s.v + (s.b || 0) + (GL.set.wear ?? 1) + GL.set.blood : ""; };

  /* fresh blood is bright and still running; ten seconds later it is brown and does not move. Each tint multiplies the skin or
     metal below it, so the shading underneath stays */
  const inkOf = (dry, k) => `rgb(${Math.round(U.lerp(222, 150, dry) * k)},${Math.round(U.lerp(44, 62, dry) * k)},${Math.round(U.lerp(30, 42, dry) * k)})`;
  const each = (c, l, dark) => {
    for (const m of l) {
      const age = W.now !== undefined && m.b !== undefined ? Math.max(0, W.now - m.b) : 99, grow = Math.min(1, 0.35 + age * 3.2), dry = U.clamp((age - 3) / 11, 0, 1); c.save(); c.translate(m.x, m.y);
      if (m.k === "blood" && W.lite) { c.scale(grow, grow); c.globalAlpha = 0.86; c.fillStyle = `rgb(${Math.round(134 - dry * 50)},${Math.round(24 + dry * 12)},${Math.round(14 + dry * 8)})`; c.fill(m.p); c.restore(); continue; }
      if (m.k === "blood") {
        const run = Math.min(1, age / 1.8) * m.dl; c.scale(grow, grow); c.globalAlpha = (dark ? 0.3 : 0.5) * (1 - dry * 0.45); c.fillStyle = "#97200f"; c.fill(m.p); c.globalCompositeOperation = "multiply"; c.globalAlpha = dark ? 0.7 : 0.94; c.fillStyle = inkOf(dry, 0.62); c.save(); c.translate(0.2, 0.7); c.scale(1.12, 1.12); c.fill(m.p); c.restore(); c.fillStyle = inkOf(dry, 1); c.fill(m.p);
        if (run > 0.6) { c.lineCap = "round"; c.strokeStyle = inkOf(dry, 0.86); c.lineWidth = 1.5; c.beginPath(); c.moveTo(m.dx, 0); c.quadraticCurveTo(m.dx + 0.5, run * 0.6, m.dx, m.r * 0.6 + run); c.stroke(); c.beginPath(); c.arc(m.dx, m.r * 0.6 + run, 1.05, 0, 7); c.fillStyle = inkOf(dry, 0.86); c.fill(); }
        if (dry < 0.9 && m.r > 2.2) { c.globalCompositeOperation = "source-over"; c.globalAlpha = 0.42 * (1 - dry); c.fillStyle = "#ffc9b0"; c.beginPath(); c.ellipse(-m.r * 0.3, -m.r * 0.32, m.r * 0.3, m.r * 0.11, -0.5, 0, 7); c.fill(); } c.restore(); continue;
      }
      if (m.k === "cut") { c.rotate(m.a - 0.5); c.lineWidth = 2.2; c.strokeStyle = "rgba(58,12,6,.85)"; c.beginPath(); c.moveTo(-m.r, 0); c.quadraticCurveTo(0, -1.4, m.r, 0.4); c.stroke(); c.lineWidth = 0.9; c.strokeStyle = "#b8402c"; c.stroke(); }
      else if (m.k === "dent") { c.rotate(m.a); c.lineWidth = 1.7; c.strokeStyle = "rgba(28,14,6,.7)"; c.beginPath(); c.moveTo(-m.r, 0.7); c.lineTo(m.r * 0.8, 0); c.stroke(); c.lineWidth = 0.8; c.strokeStyle = "rgba(255,240,205,.75)"; c.beginPath(); c.moveTo(-m.r, -0.4); c.lineTo(m.r * 0.8, -1); c.stroke(); }
      else { const C = MUD; c.globalAlpha = dark ? 0.6 : 0.88; c.save(); c.translate(0.3, 0.9); c.fillStyle = C[0]; c.fill(m.p); c.restore(); c.fillStyle = C[1]; c.fill(m.p); }
      c.restore();
    }
  };
  const TORSO = new Path2D("M-11 -2 Q-13 -18 -18 -36 Q-20 -50 -8 -55 L7 -56 Q18 -53 19 -41 Q20 -30 13 -18 Q11 -10 13 -2 Q0 3 -11 -2 Z");
  /* bruises come up slowly, one after the other, as the fight wears somebody down */
  const BLUE = [[0.22, 9, -24, 7, 5.5], [0.42, -7, -38, 6.5, 5], [0.6, 5, -44, 6, 4], [0.76, -4, -14, 7, 4]];
  const bruise = (c, hurt, l) => { if (hurt < 0.2 || W.lite) return; c.save(); c.globalCompositeOperation = "multiply"; for (const [at, x, y, rx, ry] of l) { const k = U.clamp((hurt - at) / 0.16, 0, 1); if (!k) continue; for (const [z, col, a] of [[1, "#c79a9c", 0.7], [0.62, "#94606f", 0.62]]) { c.globalAlpha = k * a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx * z, ry * z, 0.4, 0, 7); c.fill(); } } c.restore(); };
  W.hurt = (w, v, dt) => { w.hurt = U.lerp(w.hurt || 0, v, 1 - Math.pow(0.35, dt)); };
  /* each of these is called by dress.js in the frame of the part */
  W.torso = (c, S) => { const w = S.wr; if (w.dust < 0.05 && !w.m.torso.length && w.sweat < 0.2 && !(w.hurt > 0.2)) return; c.save(); c.scale(S.bt, 1); c.clip(TORSO); bruise(c, w.hurt || 0, BLUE); if (w.dust > 0.05) { c.globalAlpha = w.dust * 0.42; c.fillStyle = "#b08d5c"; c.fillRect(-20, -24, 40, 28); c.globalAlpha = w.dust * 0.2; c.fillRect(-20, -58, 40, 34); c.globalAlpha = 1; } each(c, w.m.torso); if (w.sweat > 0.2) { c.strokeStyle = "rgba(255,244,220," + w.sweat * 0.5 + ")"; c.lineWidth = 1.1; c.beginPath(); c.moveTo(12, -49); c.lineTo(14, -43); c.moveTo(8, -34); c.lineTo(9, -29); c.moveTo(-6, -47); c.lineTo(-7, -42); c.stroke(); } c.restore(); };
  W.limb = (c, S, zone, x1, y1, x2, y2, far) => {
    const w = S.wr, l = w.m[zone], leg = zone === "legs"; if (leg && w.dust > 0.05) { c.save(); c.globalAlpha = w.dust * (far ? 0.4 : 0.62); c.strokeStyle = far ? "#7d6340" : "#b8955f"; c.lineCap = "round"; c.lineWidth = 8.6 * S.bl; c.beginPath(); c.moveTo(U.lerp(x1, x2, 0.62), U.lerp(y1, y2, 0.62)); c.lineTo(x2, y2); c.stroke(); c.restore(); }
    if (far || !l.length) return; c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1)); c.beginPath(); c.rect(-2, leg ? -8 : -7, 46, leg ? 16 : 14); c.clip(); each(c, l); c.restore();
  };
  W.head = (c, S) => { const w = S.wr; if (!S.shut) bruise(c, w.hurt || 0, [[0.45, 5, 1.6, 3.6, 2.4], [0.7, 2, 5.4, 3.4, 2]]); if (w.dust > 0.25) { c.save(); c.globalAlpha = w.dust * 0.34; c.fillStyle = "#a8854f"; c.beginPath(); c.ellipse(-1, 5, 7.5, 5, 0.3, 0, 7); c.fill(); c.restore(); } if (w.m.head.length) { c.save(); c.beginPath(); c.ellipse(-0.6, -2.6, 11, 13, 0, 0, 7); c.clip(); c.scale(0.72, 0.72); each(c, w.m.head); c.restore(); } if (w.sweat > 0.35 && !S.shut) { c.fillStyle = "rgba(225,242,250," + w.sweat * 0.8 + ")"; c.beginPath(); c.ellipse(3, -7, 0.8, 1.6, 0, 0, 7); c.ellipse(-3, 1, 0.7, 1.5, 0, 0, 7); c.fill(); } };
  /* scratches, then bites out of the rim */
  W.shield = (c, S) => { const w = S.wr, tall = S.off === "scutum"; if (S.off === "net" || (!w.m.shield.length && w.dust < 0.1)) return; c.save(); c.beginPath(); if (tall) c.rect(-12, -46, 30, 92); else c.ellipse(4, 0, 13, S.off === "clipeus" ? 24 : 17, 0, 0, 7); c.clip(); if (!tall) c.scale(1, 0.55); if (w.dust > 0.1) { c.globalAlpha = w.dust * 0.4; c.fillStyle = "#b8955f"; c.fillRect(-14, 16, 34, 40); c.globalAlpha = 1; } each(c, w.m.shield); c.restore(); if (tall) { const n = Math.min(4, Math.floor(w.dents / 4)); c.fillStyle = "#24120a"; c.strokeStyle = "#c79a63"; c.lineWidth = 1; for (let i = 0; i < n; i++) { const y = [-30, 14, -8, 34][i], x = 17 + (1 - Math.abs(y) / 50) * 4; c.beginPath(); c.moveTo(x + 2, y - 5); c.lineTo(x - 5 - (i % 2) * 2, y); c.lineTo(x + 2, y + 4); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x - 5 - (i % 2) * 2, y); c.lineTo(x, y + 4); c.stroke(); } } };
  /* rips along the hem */
  W.hem = (c, S, sw, y) => { const t = S.wr.tear, k = S.wr.soak || 0; if (k > 0.08 && y > 0) { /* cloth drinks from the belt down */ c.save(); if (!W.lite) c.globalCompositeOperation = "multiply"; for (const [x, q, w] of [[5, 0.95, 5.5], [-6, 0.62, 4], [11, 0.45, 3]]) { const l = y * Math.min(1, k * 1.3) * q; if (l < 4) continue; c.globalAlpha = Math.min(0.85, 0.35 + k * 0.6); c.fillStyle = W.lite ? "#6e2418" : "#a8483a"; c.beginPath(); c.moveTo(x - w, 3); c.quadraticCurveTo(x - w * 0.8 + sw * 0.2, l * 0.7, x + sw * 0.35, l); c.quadraticCurveTo(x + w * 0.9 + sw * 0.2, l * 0.6, x + w, 3); c.closePath(); c.fill(); } c.restore(); } if (t < 0.25) return; const n = Math.min(4, Math.floor(t * 5)); c.fillStyle = "rgba(34,16,8,.82)"; for (let i = 0; i < n; i++) { const x = [6, -9, 11, -2][i] + sw * 0.5, h = 7 + ((i * 5) % 7); c.beginPath(); c.moveTo(x - 2.6, y + 1); c.lineTo(x + 0.4, y - h); c.lineTo(x + 2.4, y + 1); c.closePath(); c.fill(); } c.strokeStyle = S.c1; c.lineWidth = 1; c.beginPath(); c.moveTo(6 + sw * 0.5, y); c.lineTo(7 + sw, y + 6); c.moveTo(-8 + sw * 0.5, y); c.lineTo(-10 + sw, y + 5); c.stroke(); };
  /* in the weapon's own frame, along +x */
  W.blade = (c, wet, tip, pole) => { const a = pole ? tip - 26 : tip * 0.45, b = tip - 2; c.save(); c.globalAlpha = Math.min(0.9, wet); c.lineCap = "round"; c.strokeStyle = RED[1]; c.lineWidth = pole ? 3.4 : 2.6; c.beginPath(); c.moveTo(a, 1.4); c.quadraticCurveTo((a + b) / 2, 2.6, b, 0); c.stroke(); c.fillStyle = RED[0]; c.beginPath(); c.ellipse(U.lerp(a, b, 0.4), 2.6, 3, 1.5, 0, 0, 7); c.ellipse(U.lerp(a, b, 0.75), 2, 2, 1.3, 0, 0, 7); c.fill(); c.restore(); };
  /* a painted face, 200 units wide. n 1: marked, 2: battered */
  W.face = (c, n, blood) => {
    c.save(); c.globalAlpha = 0.34; c.fillStyle = "#8a6a3e"; for (const [x, y, r, q] of [[70, 118, 15, 8], [128, 132, 14, 7], [118, 66, 13, 5]]) { c.beginPath(); c.ellipse(x, y, r, q, -0.4, 0, 7); c.fill(); } c.globalAlpha = 0.3; c.fillStyle = "#4b1f3c"; c.beginPath(); c.ellipse(120, 106, 13, 6.5, 0.1, 0, 7); c.fill(); if (n > 1) { c.beginPath(); c.ellipse(74, 124, 11, 9, 0.4, 0, 7); c.fill(); } c.globalAlpha = 1; c.lineCap = "round";
    const cut = (x, y, x2, y2) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.strokeStyle = "rgba(70,16,8,.9)"; c.lineWidth = 4; c.stroke(); c.strokeStyle = "#b8402c"; c.lineWidth = 1.8; c.stroke(); }; cut(126, 72, 137, 79); if (n > 1) cut(68, 112, 80, 118);
    if (blood) { c.strokeStyle = RED[1]; c.lineWidth = 3; c.beginPath(); c.moveTo(134, 79); c.quadraticCurveTo(139, 94, 136, n > 1 ? 120 : 98); if (n > 1) { c.moveTo(103, 122); c.lineTo(104, 131); } c.stroke(); } c.restore();
  };
})(globalThis.GL);
