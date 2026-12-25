/* Gladiator · combat/sixview.js: what the later schools add to the picture of a fight: arrows on their way and arrows in the sand, ropes, a horse that has had enough,
   a war cart that comes through the gate, and what the ear and the crowd make of it all. The rules are in six.js. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, lerp = U.lerp, PI = Math.PI, R = GL.Relief, M = R.M, V = (GL.SixView = {}), S = Math.sin, C = Math.cos, FX = GL.FX;
  let sticks = [], hauls = [], back = new Map(), X = null, ride = null; const INK = "#26140a";
  V.reset = (ctx) => { X = ctx; sticks = []; hauls = []; back = new Map(); ride = null; };

  /* ================= what happens, seen and heard ================= */
  V.event = (e) => {
    const { at, gs, call, shake, roar, say, mine, jolt, slow, human } = X, A = (n) => GL.Audio.play(n, 0), f = e.c, me = f && (f === human || !human), h = f ? 110 * gs(f.z) : 0;
    switch (e.n) {
      case "draw": A("unsheathe"); if (f === human) call(f, e.side ? "Draws the side arm" : f.st.bow ? "Takes up the bow" : "Takes up the lance", "#d8cdb8"); break;
      case "loose": if (e.k === "arrow") { A(e.hv ? "twangbig" : "twang"); FX.scuff(at(f), f.z, -f.face, 14); } else if (e.k === "javelin") { A("heavy"); FX.scuff(at(f), f.z, f.face, 46); } else A("ropeout"); break;
      case "stick": A(e.quiet ? "tock" : "thud"); FX.dust(e.x, e.z, e.quiet ? 2 : 5, { k: 0.5 }); if (!e.quiet && !X.g.ring) { sticks.push({ x: e.x, z: e.z, face: e.face }); if (sticks.length > 9) sticks.shift(); } break;
      case "stuck": f.jv = Math.min(2, (f.jv || 0) + 1); call(f, "A javelin in the shield", "#ffd9a0"); say("ooh", 0.5); jolt(f, "block", "", 0.7); break;
      case "absorb": A("clang"); FX.scuff(at(f), f.z, -f.face, 40); if (me) call(f, "Takes it on the arm", "#bfe3d6"); break;
      case "lock": call(f, "Hooked", "#ffd75e", 1); A("parry"); shake(0.26, f.face); slow(0.16); roar(0.6, at(f), "glad"); say(mine(f) ? "good" : "ooh", 0.7); jolt(e.d, "jar", "", 1, f); break;
      case "hooked": if (me) call(f, "Shield pulled aside", "#ffd9a0"); A("clang"); jolt(e.d, "jar", "", 0.6, f); break;
      case "nailed": call(f, "Pinned to the sand", "#ffd75e", 1); shake(0.3, 0, 0.6); say("great", 0.7); roar(0.7, at(f), "shout"); break;
      case "noosed": A("ropehit"); call(f, "Caught", "#e8d8a8", 1); roar(0.6, at(f), "glad"); say(mine(e.by) ? "good" : "ooh", 0.7); jolt(f, "jar", "", 0.7, e.by); break;
      case "slid": A("ropehit"); call(f, "Slides off the shield", "#d8cdb8"); break;
      case "unbound": if (me) call(f, "Loose again", "#bfe3d6"); FX.dust(at(f), f.z, 4); break;
      case "cut": A("snip"); call(f, "Cuts the rope", "#bfe3d6", 1); say(mine(f) ? "good" : "ooh", 0.6); break;
      case "yank": A("ropepull"); call(f, "Off their feet", "#ffd75e", 0); FX.scuff(at(e.d), e.d.z, Math.sign(at(f) - at(e.d)), 90); shake(0.24, Math.sign(at(f) - at(e.d))); jolt(e.d, "thrust", "torso", 0.9, f); say(mine(f) ? "good" : "ooh", 0.7); break;
      case "hauled": A("ropepull"); hauls.push({ a: e.by, o: f, t: 0 }); FX.scuff(at(f), f.z, Math.sign(at(e.by) - at(f)), 130); shake(0.4, 0, 0.4); say("great", 0.9); roar(0.9, at(f), "shout"); break;
      case "unhorse": A(e.thrown ? "neigh" : "gallop"); if (e.thrown) { call(f, "Thrown from the saddle", "#ff9d86", 1); shake(0.4, 0, 0.7); roar(1, at(f), "shock"); say(mine(f) ? "bad" : "great", 0.9); FX.quake(at(f), f.z, 1); } else { call(f, "Down from the horse", "#d8cdb8"); FX.dust(at(f), f.z, 8); } break;
      case "shy": f.shy = X.T(); if (X.T() - (f.nT || -9) > 2.6) { f.nT = X.T(); A("neigh"); } break;
      case "enough": A("neigh"); call(f, "The horse has had enough", "#ffb08a", 1); break;
      case "trample": A(e.held ? "boards" : "thud"); A("gallop"); FX.dust(e.x, e.z, 9, { k: 1.1 }); FX.scuff(e.x, e.z, Math.sign(e.a.vx || e.a.face), 100); shake(e.held ? 0.22 : 0.42, Math.sign(e.a.vx || e.a.face)); jolt(e.d, "thrust", "torso", e.held ? 0.5 : 1, e.a); if (!e.held) { call(e.d, "Ridden down", mine(e.a) ? "#ffd75e" : "#ff9d86"); say(mine(e.a) ? "great" : "bad", 0.7); } break;
      case "chariot": A("horn"); setTimeout(() => { if (X && X.on()) A("gallop"); }, 240); roar(1, at(f), "shout", 0.2); say("great", 0.9); break;
      case "supply": A("tock"); call(f, "Fresh javelins", "#ffd9a0", 1); break;
      case "pick": A("tock"); if (f === human) call(f, "Arrow back", "#d8cdb8"); break;
      default: return false;
    }
    void h; return true;
  };
  /* an arrow stays where it went in, for as long as its owner stands */
  V.hit = (e) => { const d = e.d, k = e.mv && e.mv.k; if ((k !== "arrow" && !(k === "javelin" && e.dmg > 0)) || e.mv.blunt || X.blunt) return; const L = (d.ar = d.ar || []); if (k === "arrow" && L.length < 5) L.push({ z: e.zone, a: (Math.random() - 0.5) * 0.7, y: (Math.random() - 0.5) * 16, f: GL.Armory.FLETCH[e.a.spec && e.a.spec.offId], back: (e.d.x - e.a.x) * e.d.face > 0 ? 1 : 0 }); };
  V.block = (e) => { if (e.mv && e.mv.k === "arrow") { GL.Audio.play("tock", 0); const L = (e.d.sa = e.d.sa || []); if (L.length < 6 && e.d.spec && !["net", "noose", "quiver", "blade", "none", null, undefined].includes(e.d.spec.off)) L.push([(Math.random() - 0.5) * 22, (Math.random() - 0.5) * 46, (Math.random() - 0.5) * 0.4, GL.Armory.FLETCH[e.a.spec && e.a.spec.offId]]); } };
  /* drawn in the space of the body, right after the body: tip is what Rig.draw gave back */
  V.on = (c, f, tip, spot) => {
    if (f.jv && !(f.openT > 0)) f.jv = 0; if (tip.fx !== undefined && f.spec && f.spec.off && !f.hand) { for (const [x, y, a, col] of f.sa || []) if (Math.abs(y) < (/scut|gaul/.test(f.spec.off) ? 26 : 16)) GL.Armory.arrow(c, tip.fx + 12 + x * 0.4, tip.fy + y + 4, PI + a, { stuck: 1, f: col }); for (let i = 0; i < (f.jv || 0); i++) GL.Armory.arrow(c, tip.fx + 8, tip.fy - 6 + i * 16, PI - 0.36 + i * 0.3, { jav: 1, stuck: 1 }); }
    if (!f.ar || !f.lp || GL.set.wear === 0) return; const down = /down|dead|floor/.test(f.end || f.state); for (const q of f.ar) { const [x, y] = spot(f.lp, q.z), u = f.mount ? GL.SixArt.LIFT : 0; if (down && q.z === "legs") continue; c.save(); c.beginPath(); c.rect(-200, -300, 400, 320); c.clip(); GL.Armory.arrow(c, x + (q.back ? -3 : 3), -y - u + q.y * 0.6, (q.back ? 0 : PI) + q.a + f.lp.lean * 0.6, { stuck: 1, f: q.f }); c.restore(); }
  };

  /* ================= the horse ================= */
  V.coat = (f) => (f.src && f.src.look && f.src.look.coat) || ["#e4dccd", "#e9e2d4", "#d9d2c6"][(f.uid || 0) % 3];
  V.mounted = (f, pose, dt, T) => { const v = Math.hypot(f.vx || 0, (f.vz || 0) * 0.6), run = (f.rn = lerp(f.rn || 0, clamp(v / 210, 0, 1), 1 - Math.pow(0.002, dt))); f.rq = ((f.rq || 0) + dt * (0.5 + run * 1.75) * (v > 8 ? 1 : 0)) % 1; if (run > 0.5) { const b = Math.floor(f.rq * 2); if (b !== f.rb) { f.rb = b; if (!X.lite) FX.dust(X.at(f) - f.face * 40, f.z, 2, { d: -f.face, k: 0.7 }); if (b && T - (f.gs || -9) > 0.55) { f.gs = T; GL.Audio.play("gallop", 0); } } } GL.SixArt.seat(pose, run, f.rq, f.state === "attack"); const sh = T - (f.shy ?? -9); if (sh < 0.5) { pose.hy -= S(sh * 2 * PI) * 10; pose.lean -= S(sh * 2 * PI) * 0.16; } };
  V.horse = (f, T) => { const sh = T - (f.shy ?? -9), sp = f.spec; if (!f.coat) { f.coat = V.coat(f); } return GL.SixArt.mount({ c1: sp.c1 || sp.main, c2: sp.c2 || "#e0b24a", main: sp.main, coat: f.coat }, f.rn || 0, f.rq || 0.2, T, { rear: f.mv && f.mv.n === "rearup" ? S(clamp(f.t / (f.mv.w + f.mv.a + f.mv.r), 0, 1) * PI) * 0.62 : sh < 0.5 ? S(sh * 2 * PI) * 0.4 : 0, ears: sh < 1.4 || f.mount.hp < f.mount.max * 0.4 ? 1 : 0 }); };

  /* ================= the war cart ================= */
  const part = (k, b, p, o) => R.get("esse" + k, 2, b, p, o || {});
  const wheel = () => part("wheel", [-34, -34, 68, 68], (K) => { const ring = (r) => `M${-r} 0 A${r} ${r} 0 1 0 ${r} 0 A${r} ${r} 0 1 0 ${-r} 0 Z`; for (let i = 0; i < 10; i++) { const a = (i * PI) / 5; K.strand(`M0 0 L${C(a) * 28} ${S(a) * 28}`, 3.4, 1.4, 1, "#8a5e34", 1, M.wood); } K.strand(ring(27), 6, 2, 1.4, "#7a4e28", 1, M.wood); K.strand(ring(30), 2.6, 3, 1, "#9aa2a8", 1, M.metal); K.dot(0, 0, 7, "#6d4422", { m: M.wood, l: 3 }); K.dot(0, 0, 4, "#d9a441", { l: 5 }); });
  const side = (a, b) => part("side" + a + b, [-52, -46, 100, 60], (K) => { K.fill("M-44 0 L40 0 L42 7 L-44 7 Z", "#7a4e28", { m: M.wood, l: 1.6, b: 1.6 }); for (const x of [-22, 18]) { const d = `M${x - 20} 1 Q${x - 20} -34 ${x} -34 Q${x + 20} -34 ${x + 20} 1 Z`; K.fill(d, a, { m: M.leather, l: 1.8, b: 1.6 }); K.in(d, () => { for (let i = 0; i < 6; i++) K.cut(`M${x - 22} ${-4 - i * 6} Q${x} ${-8 - i * 6} ${x + 22} ${-4 - i * 6}`, 1, 0.8, 0.2); }); K.strand(d, 3, 2.6, 1, b, 1, M.wood); K.strand(`M${x - 8} -8 Q${x} -26 ${x + 8} -8 M${x - 8} -20 Q${x} -4 ${x + 8} -20`, 1.8, 3, 0.8, "#e0b24a", 1, M.metal); } K.dot(-2, 3, 3, "#d9a441", { l: 5 }); });
  const cart = (c, q, T) => {
    const w = (T * 1.9) % 1, a = T * 26, sp = (q.by && q.by.spec) || {}, a1 = sp.c1 || "#5a6a2a", a2 = sp.c2 || "#e0b24a", Hs = GL.Steed.draw, W1 = (x, y) => { c.save(); c.translate(x, y); c.rotate(a); const e = wheel(); if (e.l) { const b = e.bx, p = e.l.pad / e.Q; c.drawImage(e.l, b[0] - p, b[1] - p, e.l.width / e.Q, e.l.height / e.Q); } R.put(c, e); c.restore(); };
    c.fillStyle = "rgba(30,12,4,.32)"; c.beginPath(); c.ellipse(80, 4, 170, 13, 0, 0, 7); c.fill(); c.save(); c.translate(158, -12); c.scale(1.1, 1.1); Hs(c, w + 0.13, { coat: "#3f2c22", run: 1, t: T, tack: a1 }); c.restore(); W1(10, -34);
    for (const [col, lw] of [[INK, 7], ["#8a5e34", 4.6]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = "round"; c.beginPath(); c.moveTo(20, -40); c.quadraticCurveTo(90, -48, 178, -84); c.stroke(); }
    if (!ride && q.by && q.by.src) { const s = GL.Circus.rider(q.by.src, a1); s.helm = "band"; ride = s; } if (ride) { c.save(); c.translate(2, -40); c.scale(0.98, 0.98); GL.Circus.ride(c, ride, T, { run: 1, whip: 0.9, lean: 1 }); c.restore(); }
    c.save(); c.translate(0, -40 + S(T * 31) * 1.2); { const e = side(a1, a2), b = e.bx, p = e.l ? e.l.pad / e.Q : 0; if (e.l) c.drawImage(e.l, b[0] - p, b[1] - p, e.l.width / e.Q, e.l.height / e.Q); R.put(c, e); } c.restore(); W1(0, -30); c.save(); c.translate(146, 0); c.scale(1.12, 1.12); Hs(c, w, { coat: "#8a5a34", run: 1, t: T, tack: a1, blaze: 1, sock: 1 }); c.restore();
    c.strokeStyle = "#3a2212"; c.lineWidth = 2; for (const d of [0, 10]) { c.beginPath(); c.moveTo(34, -132); c.quadraticCurveTo(120, -112 + d, 222 + d, -140); c.stroke(); }
  };

  V.cart = cart;

  /* ================= everything with a place on the sand ================= */
  const rope = (o) => GL.SixArt.ROPE[o.spec && o.spec.offId] || "#cdb078";
  const hand = (f) => f.fh || [X.wx(X.at(f), f.z) + 20 * f.face, X.gy(f.z) - 100 * X.gs(f.z)], body = (o) => { const s = X.gs(o.z), p = o.lp, u = o.mount ? 50 : 0; return p ? [X.wx(X.at(o), o.z) + (p.hx + S(p.lean) * 38) * s * o.face, X.gy(o.z) + (p.hy - C(p.lean) * 38 - u) * s - o.y * s] : [X.wx(X.at(o), o.z), X.gy(o.z) - 70 * s]; };
  V.out = (f, g, T) => { if (!f.st.noose) return false; if (f.rope || hauls.some((h) => h.a === f)) return true; const on = g.shots.some((n) => n.kind === "noose" && n.a === f); if (on) back.set(f, T); return on || T - (back.get(f) ?? -9) < 0.42; };
  /* under the feet: what was shot past */
  V.floor = (c, g) => { for (const q of g.drops || []) { const s = X.gs(q.z); GL.Armory.arrow(c, X.wx(q.x, q.z), X.gy(q.z) + 1, q.face > 0 ? 0.62 : PI - 0.62, { stuck: 1, f: q.f }); void s; } };
  V.list = (g) => { const L = []; for (const q of sticks) L.push({ z: q.z, draw: (c) => { const x = X.wx(q.x, q.z), y = X.gy(q.z); c.fillStyle = "rgba(40,18,6,.3)"; c.beginPath(); c.ellipse(x - q.face * 14, y + 1, 16, 3, 0, 0, 7); c.fill(); GL.Armory.arrow(c, x, y, q.face > 0 ? 0.8 : PI - 0.8, { jav: 1, stuck: 1 }); } }); const k = g.car;
    for (const h of [g.loose, g.back]) if (h) L.push({ z: h.z, draw: (c, T) => { const s = X.gs(h.z), run = clamp((h.v || 420) / 260, 0.4, 1); if (Math.random() < 0.3) FX.dust(h.x - h.dir * 40, h.z, 1, { d: -h.dir }); c.save(); c.translate(X.wx(h.x, h.z), X.gy(h.z)); c.scale(s * h.dir * GL.SixArt.HK, s * GL.SixArt.HK); c.fillStyle = "rgba(30,12,4,.32)"; c.beginPath(); c.ellipse(6, 3, 66, 9, 0, 0, 7); c.fill(); GL.Steed.draw(c, (T * 1.8) % 1, { coat: h.coat || (h.coat = "#e4dccd"), run, t: T, tack: h.tack || "#7a2a1a", cloth: h.cl || ["#8a2a1a", "#e0b24a"], ears: 1 }); c.restore(); } });
    if (k) L.push({ z: k.z + 6, draw: (c, T) => { const s = X.gs(k.z); if (Math.random() < 0.7) FX.dust(k.x - k.dir * 40, k.z, 2, { d: -k.dir, k: 1.2 }); c.save(); c.translate(X.wx(k.x, k.z), X.gy(k.z)); c.scale(s * k.dir, s); cart(c, k, T); c.restore(); } }); return L; };
  /* in the air, and between two people */
  V.air = (c, g, T, dt) => {
    for (const n of g.shots) { if (!n.kind) continue; const s = X.gs(n.z), x = X.wx(n.x, n.z), t = n.t, up = n.kind === "noose" ? 124 + S(Math.min(1, t * 3) * PI) * 26 : n.kind === "arrow" ? 130 - t * 14 : n.low ? 118 - t * 190 : 134 + S(clamp(t * 2.4, 0, 1) * PI) * 16 - t * 30, y = X.gy(n.z) - Math.max(8, up + (n.a.mount ? 40 : 0) * Math.max(0, 1 - t * 4)) * s;
      if (n.kind === "noose") { const h = hand(n.a), col = rope(n.a); GL.SixArt.rope(c, h, [x - n.face * 24 * s, y], 0.4, 2.8, col); GL.SixArt.loop(c, x, y, 27 * s, (13 + S(T * 26) * 5) * s, S(T * 19) * 0.3, col); }
      else { const a = Math.atan2(n.kind === "arrow" ? 14 : n.low ? 190 : 30 - C(clamp(t * 2.4, 0, 1) * PI) * 60, n.sp) , ang = n.face > 0 ? a : PI - a, L = n.kind === "arrow" ? 90 : 60, q = c.createLinearGradient(x - n.face * (L + 40), y, x, y); q.addColorStop(0, "rgba(255,248,224,0)"); q.addColorStop(1, "rgba(255,248,224,.55)"); c.strokeStyle = q; c.lineWidth = n.kind === "arrow" ? 2.4 : 4; c.beginPath(); c.moveTo(x - n.face * (L + 40), y - S(a) * (L + 40)); c.lineTo(x, y); c.stroke(); GL.Armory.arrow(c, x + n.face * 20, y, ang, { jav: n.kind === "javelin", f: GL.Armory.FLETCH[n.a.spec && n.a.spec.offId] }); c.fillStyle = "rgba(30,12,4,.25)"; c.beginPath(); c.ellipse(x, X.gy(n.z) + 2, 20, 2.6, 0, 0, 7); c.fill(); } }
    for (const o of g.list) if (o.bound && !o.out) { const by = o.bound.by, p = body(o), h = hand(by), s = X.gs(o.z), n = Math.abs(p[0] - h[0]), col = rope(by); GL.SixArt.rope(c, h, [p[0] - Math.sign(p[0] - h[0]) * 12 * s, p[1]], clamp(1 - n / 210, 0.03, 0.9) * (o.why === "yank" ? 0.1 : 0.8), 2.8, col); for (const d of [0, 7]) GL.SixArt.loop(c, p[0], p[1] + d * s, 17 * s, 5 * s, (o.lp ? o.lp.lean : 0) * o.face, col); }
    for (const h of hauls) { h.t += dt; const p = body(h.o), a = hand(h.a), q = clamp(h.t / 0.12, 0, 1), s = X.gs(h.o.z); GL.SixArt.rope(c, a, [lerp(a[0], p[0], q), lerp(a[1], p[1], q)], h.t < 0.5 ? 0.03 : 0.7, 2.8, rope(h.a)); if (q === 1) GL.SixArt.loop(c, p[0], p[1], 18 * s, 6 * s, 0.3, rope(h.a)); } hauls = hauls.filter((h) => h.t < 0.75);
  };
  /* what is left in the quiver, on the button that spends it */
  V.badge = (b, n) => { if (!b) return; const s = n === null || n === undefined ? "" : String(n); if (b.dataset.n !== s) { if (s === "") delete b.dataset.n; else b.dataset.n = s; } };
})(globalThis.GL);
