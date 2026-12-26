/* Gladiator · combat/brawl.js: the wild duel. The sword is in your hand: it goes where you point, it has weight, and only its speed does harm.
   Nothing here is an animation. A hand on a spring, a blade that lags behind it, a shield that is really in the way, and a body that is thrown about.
   Rules only, no drawing (brawlview.js has that). The engine hands every step over to it when cfg.brawl is set; no other bout touches it. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, lerp = U.lerp, PI = Math.PI, S = Math.sin, C = Math.cos, Q = (GL.Brawl = {}), ARM = 56, GRAV = 1750, ZONES = ["head", "torso", "arm", "legs"];
  const ev = (g, n, o) => g.ev.push({ n, ...o }), alive = (c) => c.state !== "down", wrap = (a) => Math.atan2(S(a), C(a)), near = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
  Q.CLASSES = ["murmillo", "thraex", "secutor", "hoplomachus", "provocator", "dimachaerus", "essedarius"];
  /* half the height of a shield, and how much it takes before it is firewood */
  const BOARD = { big: [46, 3.4], mid: [32, 2.6], small: [21, 2] };

  Q.init = (g, c) => {
    const w = c.src.gear.weapon, id = w && w.base, tip = GL.Rig && GL.Rig.tip ? GL.Rig.tip(id) : 0, off = c.src.gear.off, B = off && !c.st.twin && c.st.block > 0.35 ? (c.st.block > 0.72 ? BOARD.big : c.st.block > 0.55 ? BOARD.mid : BOARD.small) : null;
    Object.assign(c, { y: 0, vx: 0, vy: 0, lean: 0.12, leanV: 0, hip: -78, rot: 0, rotV: 0, tumble: 0, lying: 0, limp: 0, hand: { x: 14, y: 6, vx: 0, vy: 0 }, a: -0.9, av: 0, sh: { x: 32, y: -106, vx: 0, vy: 0 }, len: clamp(tip || c.st.reach * 0.62, 44, 118), run: 0, grip: 0, auto: null, tipv: 0, bite: 0, ring: 0, safe: 0, board: B ? { h: B[0], hp: B[1], max: B[1] } : null, plates: {}, bad: {}, done: { swings: 0, hits: 0, air: 0, off: 0 }, hp: c.st.maxHp * (c.src.tough || 1), foot: 0, z: g.D / 2, wind: 1 });
    c.top = c.hp; c.heavy = clamp(0.8 + (c.len - 55) / 130 + ((w && c.st.crush) || 0) * 0.3, 0.75, 1.45); ZONES.forEach((z) => { const p = c.st.prot[z]; c.plates[z] = p < 0.06 ? 0 : p < 0.25 ? 1 : p < 0.45 ? 2 : 3; c.bad[z] = 0; }); c.sig = null; c.mind = { next: 0.5, back: 0, duck: 0 }; c.pts = null;
  };

  /* ================= where everything is. Local: x forward, y down, 0,0 between the feet ================= */
  const shoulder = (c, far) => { const x = far ? 9 : -9, y = -45, s = S(c.lean), k = C(c.lean); return [-2 + x * k - y * s, c.hip + x * s + y * k]; };
  const world = (c, x, y) => { if (c.rot) { const h = c.hip, s = S(c.rot), k = C(c.rot), dy = y - h; [x, y] = [x * k - dy * s, h + x * s + dy * k]; } return [c.x + x * c.face, y - c.y + sink(c)]; };
  /* somebody lying down is lower than somebody standing */
  const sink = (c) => Math.abs(S(c.rot)) * (-c.hip - 13) + (C(c.rot) < 0 ? -C(c.rot) * (-c.hip - 60) : 0); Q.sink = sink;
  function shape(c) {
    const [sx, sy] = shoulder(c), hx = sx + c.hand.x, hy = sy + c.hand.y, k = C(c.a), s = S(c.a), tx = (n) => [hx + k * c.len * n, hy + s * c.len * n], T = (x, y) => { const q = S(c.lean), r = C(c.lean); return [-2 + x * r - y * q, c.hip + x * q + y * r]; };
    const P = { hand: world(c, hx, hy), blade: [0.3, 0.55, 0.78, 1].map((n) => world(c, ...tx(n))), head: [world(c, ...T(4, -68)), world(c, ...T(4, -76)), 14], torso: [world(c, ...T(0, -6)), world(c, ...T(0, -46)), 14], arm: [world(c, sx, sy), world(c, hx, hy), 7], legs: [world(c, 2, c.hip + 8), world(c, 4, -8), 13] };
    if (c.board) P.board = [world(c, c.sh.x + 5, c.sh.y + 6 - c.board.h), world(c, c.sh.x + 5, c.sh.y + 6 + c.board.h), 8]; return P;
  }
  Q.shape = shape; Q.shoulder = shoulder;

  /* ================= the body ================= */
  const AUTO = { chop: [[0.11, -2.35, 0.8], [0.17, 0.75, 1]], rise: [[0.11, 2.5, 0.8], [0.17, -0.8, 1]], stab: [[0.1, 0, -0.35], [0.15, 0, 1]], sweep: [[0.11, -2.8, 0.7], [0.16, 0.15, 1]], low: [[0.12, -2.3, 0.7], [0.19, 1.15, 1]] };
  Q.swing = (c, k, slow = 1, bend = 0) => { c.wind = Math.max(0, c.wind - 0.13); c.auto = { k, t: 0, i: 0, slow, bend }; };
  /* want: {mx, up, down, grip, ax, ay (where the thumb points, forward and down positive, 0..1), auto} */
  function move(g, c, w, dt) {
    const sp = 285 * clamp(c.st.speed / 175, 0.86, 1.15) * (1 - 0.13 * c.bad.legs), ground = c.y <= 0, up = alive(c) && !c.tumble; c.limp = Math.max(0, c.limp - dt); c.safe = Math.max(0, c.safe - dt); c.bite = Math.max(0, c.bite - dt); c.ring = Math.max(0, c.ring - dt);
    if (c.tumble) {
      c.vy -= GRAV * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.rot += c.rotV * dt;
      if (c.y <= 0 && c.vy < 0) { if (c.vy < -190) { ev(g, "thud", { c, v: -c.vy }); c.vy *= -0.3; c.rotV *= 0.45; c.vx *= 0.6; c.limp = Math.max(c.limp, 0.2); } else { c.vy = 0; c.lying += dt; } c.y = 0; const to = (c.rot >= 0 ? 1 : -1) * PI * 0.5; if (c.vy <= 0) { c.vx = near(c.vx, 0, 900 * dt); c.rotV = 0; c.rot = near(wrap(c.rot), to, 9 * dt); } }
      if (alive(c) && c.lying > (c.ctrl === "human" ? 0.3 : 0.55) + (w.mx || w.up ? 0 : 0.12)) { c.tumble = 0; c.rise = 1; c.lying = 0; c.safe = 0.35; ev(g, "rise", { c }); }
    } else {
      if (c.rot) { c.rot = near(c.rot, 0, 7.5 * dt); if (Math.abs(c.rot) < 0.01) c.rot = 0; }
      const mx = up && c.limp < 0.12 ? clamp(w.mx || 0, -1, 1) : 0; c.vx = near(c.vx, mx * sp * (mx * c.face < 0 ? 0.86 : 1) * (w.down ? 0.55 : 1), (ground ? (mx ? 2700 : 2100) : 950) * dt);
      if (up && w.up && ground && !c.hop && Math.abs(c.rot) < 0.5) { c.vy = 620; c.y = 0.1; c.hop = 1; c.done.air++; ev(g, "jump", { c }); } if (!w.up) c.hop = 0;
      if (c.y > 0 || c.vy > 0) { c.vy -= GRAV * (w.up && c.vy > 0 ? 0.86 : 1.12) * dt; c.y += c.vy * dt; if (c.y <= 0) { c.y = 0; ev(g, "land", { c, v: -c.vy }); c.hip += Math.min(20, -c.vy * 0.03); c.vy = 0; } }
      c.x += c.vx * dt;
    }
    if (c.x < 60 || c.x > g.W - 60) { c.x = clamp(c.x, 60, g.W - 60); if (Math.abs(c.vx) > 380) { ev(g, "wall", { c }); c.vx *= -0.45; } }
    const run = Math.abs(c.vx) / sp; c.foot += c.vx * c.face * dt * 0.058; c.moving = !c.tumble && c.y <= 0 && run > 0.12 ? 1 : 0; c.walk += c.vx * c.face * dt;
    c.hip = lerp(c.hip, w.down && up ? -58 : c.y > 0 ? -82 : -78 + run * 2, 1 - Math.pow(0.00001, dt));
    /* the trunk: thrown by blows and by its own arm, and it comes back */
    c.leanV += ((0.12 + (c.vx * c.face / sp) * 0.17 - c.lean) * (c.limp > 0 ? 60 : 190) - c.leanV * 15) * dt; c.lean = clamp(c.lean + c.leanV * dt, -0.95, 1.05); arm(g, c, w, dt, up);
  }
  function arm(g, c, w, dt, up) {
    let ax = w.ax || 0, ay = w.ay || 0, grip = w.grip && up; if (w.auto && up && !c.auto && c.wind > 0.24) Q.swing(c, w.auto);
    if (grip) c.auto = null; if (c.auto && up) { const A = c.auto, L = AUTO[A.k], q = L[A.i]; A.t += dt; if (A.t > q[0] * (A.i ? 1 : A.slow)) { A.t = 0; A.i++; } const n = L[Math.min(A.i, L.length - 1)]; if (A.i >= L.length) c.auto = null; else { const an = n[1] + (A.i ? A.bend : 0); ax = C(an) * n[2]; ay = S(an) * n[2]; grip = 1; } }
    c.grip = lerp(c.grip, grip ? 1 : 0, 1 - Math.pow(0.0001, dt)); const h = c.hand, m = Math.min(1, Math.hypot(ax, ay)), k = c.limp > 0 ? 0.08 : (1 - 0.17 * c.bad.arm) * (0.3 + 0.7 * Math.min(1, c.wind * 2)), sh = shoulder(c); c.wind = clamp(c.wind + (c.tipv > 480 ? -0.3 : c.grip > 0.5 ? 0.18 : 0.6) * dt, 0, 1);
    /* the hand runs after the thumb */
    const pull = c.auto && c.auto.k === "stab" && c.auto.i === 0, tx = grip ? (pull ? -20 : (ax / (m || 1)) * (12 + 42 * m)) : 12, ty = grip ? (pull ? 8 : (ay / (m || 1)) * (12 + 42 * m)) : 12, K = 1500 / c.heavy, D = 46 / Math.sqrt(c.heavy), pvx = h.vx, pvy = h.vy;
    h.vx += ((tx - h.x) * K * k - h.vx * D * (0.3 + 0.7 * k)) * dt; h.vy += ((ty - h.y) * K * k - h.vy * D * (0.3 + 0.7 * k) + (k < 0.2 ? 700 : 0)) * dt; h.x += h.vx * dt; h.y += h.vy * dt; const r = Math.hypot(h.x, h.y); if (r > ARM) { const nx = h.x / r, ny = h.y / r, o = h.vx * nx + h.vy * ny; h.x = nx * ARM; h.y = ny * ARM; if (o > 0) { h.vx -= nx * o; h.vy -= ny * o; } }
    if (sh[1] + h.y > -6) { h.y = -6 - sh[1]; h.vy = Math.min(0, h.vy); }
    /* the blade runs after the hand, and past it */
    const want = grip ? (pull ? 0 : m > 0.12 ? Math.atan2(ay, ax) : c.a) : -0.75, da = wrap(want - c.a), whip = (C(c.a) * (h.vy - pvy) - S(c.a) * (h.vx - pvx)) / c.len;
    c.av += -whip * 0.5 + (da * (c.auto && c.auto.i ? 620 : 430) * k - c.av * (k < 0.2 ? 2.5 : 25)) * (dt / c.heavy) + (k < 0.2 ? C(c.a) * 26 * dt : 0); c.av = clamp(c.av, -42, 42); c.a = wrap(c.a + c.av * dt); c.leanV += clamp(c.av, -20, 20) * dt * 0.75;
    /* the shield: up while the sword rests, out of the way while it works */
    const q = c.sh, gx = lerp(32, 6, c.grip), gy = c.hip + lerp(w.down ? -24 : -32, 2, c.grip), ks = c.limp > 0 ? 0.12 : 1; q.vx += ((gx - q.x) * 420 * ks - q.vx * 30) * dt; q.vy += ((gy - q.y) * 420 * ks - q.vy * 30) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
  }

  /* ================= what meets what ================= */
  /* how close two stretches come, and where */
  function gap(a, b, c, d) { let best = 1e9, px = 0, py = 0; const dx = d[0] - c[0], dy = d[1] - c[1], L = dx * dx + dy * dy || 1; for (let i = 0; i <= 3; i++) { const x = lerp(a[0], b[0], i / 3), y = lerp(a[1], b[1], i / 3), t = clamp(((x - c[0]) * dx + (y - c[1]) * dy) / L, 0, 1), q = Math.hypot(x - c[0] - dx * t, y - c[1] - dy * t); if (q < best) { best = q; px = x; py = y; } } return [best, px, py]; }
  Q.force = (v) => clamp((v - 330) / 1150, 0, 1.25);
  function meet(g, a, d, A, Dd, dt) {
    const O = a.pts, E = d.pts; if (!O || !E || a.limp > 0.05 || !alive(a) || a.tumble) return; const mx = d.x - d.px, my = -(d.y - d.py); let hit = null;
    /* blade on blade, when both of them mean it */
    if (a.ring <= 0 && d.ring <= 0 && alive(d) && a.tipv > 420 && d.tipv > 330) { const [q, x, y] = gap(A.blade[1], A.blade[3], Dd.blade[0], Dd.blade[3]); if (q < 9 && Math.abs(a.av) + Math.abs(d.av) > 9) { a.ring = d.ring = 0.2; const pa = a.tipv * a.heavy, pd = d.tipv * d.heavy, s = pd / (pa + pd); for (const [c, k, o] of [[a, s, d], [d, 1 - s, a]]) { c.av *= -0.9 * k; c.hand.vx *= -k; c.hand.vy *= -k; c.limp = Math.max(c.limp, 0.05 + 0.24 * k * k); c.vx += Math.sign(c.x - o.x) * 300 * k; c.auto = null; } g.stop = 0.035; ev(g, "clash", { a, d, x, z: d.z, h: -y }); return; } }
    if (a.bite > 0 || d.safe > 0) return;
    for (let i = 3; i >= 0 && !hit; i--) {
      const p = [O.blade[i][0] + mx, O.blade[i][1] + my], q = A.blade[i], v = Math.hypot(q[0] - p[0], q[1] - p[1]) / dt; if (v < 330) continue;
      if (Dd.board && alive(d)) { const [u, x, y] = gap(p, q, Dd.board[0], Dd.board[1]); if (u < 9) { hit = ["board", v, x, y]; break; } }
      for (const z of ["head", "arm", "torso", "legs"]) { const [u, x, y] = gap(p, q, Dd[z][0], Dd[z][1]); if (u < Dd[z][2]) { hit = [z, v, x, y]; break; } }
    }
    if (!hit) return; const [z, v, x, y] = hit, pow = Q.force(v) * clamp(0.75 + a.heavy * 0.25, 0.9, 1.15), dir = Math.sign(d.x - a.x) || a.face, stab = Math.abs(a.av) < 7, mv = { n: stab ? "thrust" : a.av * 1 > 0 ? "over" : "back", k: stab ? "thrust" : "slash", hv: pow > 0.6 ? 1 : 0 }, e = { a, d, mv, x, z: d.z, h: -y, heavy: pow > 0.6, zone: z, pow }; if (pow < 0.04) return; a.bite = 0.2;
    if (z === "board") {
      /* wood gives, and so does the arm behind it */
      a.av *= -0.5; a.hand.vx *= -0.35; a.hand.vy *= -0.35; a.auto = null; d.sh.vx -= 520 * pow; d.sh.vy += (y > -d.y + d.sh.y ? -1 : 1) * 380 * pow; d.vx += dir * 300 * pow; d.leanV -= 4.5 * pow; d.board.hp -= 0.15 + pow * 0.75; d.stats.block++; g.stop = 0.02 + pow * 0.03; ev(g, "block", e); if (pow > 0.75) d.limp = Math.max(d.limp, 0.16); if (d.board.hp <= 0) { d.board = null; d.limp = Math.max(d.limp, 0.3); ev(g, "boards", { c: d, by: a }); } return;
    }
    const plated = d.plates[z] > 0, k = { head: 1.45, torso: 1, arm: 0.62, legs: 0.72 }[z]; let dmg = (0.035 + 0.27 * pow) * k * 175 * (d.y > 20 || a.y > 20 ? 1.15 : 1); if (plated) { dmg *= 0.42; d.plates[z] -= pow * 1.7; if (d.plates[z] <= 0.05) { d.plates[z] = 0; a.done.off++; ev(g, "strip", { c: d, zone: z, by: a }); } }
    d.hp -= dmg; d.stats.taken += dmg; a.stats.dealt += dmg; a.stats.hits++; a.done.hits++; a.stats.big = Math.max(a.stats.big, dmg); d.low = Math.min(d.low, d.hp / d.top); g.excite = Math.min(1, g.excite + 0.1 + pow * 0.25); Object.assign(e, { dmg, metal: plated, crit: pow > 0.85 && !plated }); a.favor = clamp(a.favor + 3 + pow * 9, 0, 100);
    /* the blade goes on through flesh and stops on iron */
    if (plated) { a.av *= -0.3; a.hand.vx *= 0.3; a.hand.vy *= 0.3; } else { a.av *= 0.75; if (!d.bad[z] && pow > 0.45) d.bad[z] = 1; else if (pow > 0.7) d.bad[z] = 2; }
    d.auto = null; d.limp = Math.max(d.limp, 0.08 + 0.26 * pow * (plated ? 0.6 : 1)); d.vx += dir * (110 + 430 * pow); d.leanV += (z === "legs" ? 1 : -1) * dir * d.face * -1 * (4 + 11 * pow); g.stop = Math.max(g.stop, 0.02 + pow * 0.045); const was = alive(d);
    if (d.hp <= 0 && was) { d.hp = 0; d.state = "down"; d.t = 0; d.by = a; d.guard = 0; fly(d, dir, 0.75 + pow * 0.6, z); ev(g, "hit", e); ev(g, "felled", { c: d, by: a, zone: z, pow, stab, x, h: -y }); return; }
    ev(g, "hit", e); if (!d.tumble && ((z === "head" && pow > 0.72) || (z === "legs" && pow > 0.55) || pow > 0.98 || (d.y > 12 && pow > 0.4))) { fly(d, dir, 0.4 + pow * 0.5, z); ev(g, "tumble", { c: d, by: a }); }
  }
  function fly(d, dir, k, z) { d.tumble = 1; d.lying = 0; d.auto = null; d.vy = 170 + 300 * k; d.y = Math.max(1, d.y); d.vx = dir * (150 + 330 * k); d.rotV = (z === "legs" ? 1 : -1) * dir * d.face * -1 * (4 + 5.5 * k) * (z === "legs" ? -1 : 1) * -1; d.limp = Math.max(d.limp, 0.5); }
  /* two bodies want the same ground, and somebody can come down on somebody */
  function bodies(g, a, b) {
    if (!alive(a) || !alive(b) || a.tumble || b.tumble) return; const dx = b.x - a.x, dir = Math.sign(dx) || 1, dy = a.y - b.y; if (Math.abs(dy) > 118) return;
    for (const [u, o] of [[a, b], [b, a]]) if (u.vy < -230 && u.y - o.y > 62 && Math.abs(dx) < 40 && o.y < 5) { o.hp = Math.max(1, o.hp - 9); u.vy = 430; const s = Math.sign(o.x - u.x) || u.face; fly(o, s, 0.35, "head"); ev(g, "stomp", { c: o, by: u }); return; }
    if (Math.abs(dx) < 44) { const p = (44 - Math.abs(dx)) / 2; a.x = clamp(a.x - dir * p, 60, g.W - 60); b.x = clamp(b.x + dir * p, 60, g.W - 60); const v = (a.vx - b.vx) * dir; if (v > 0) { a.vx -= dir * v * 0.6; b.vx += dir * v * 0.6; if (v > 330 && g.t > (g.bump || 0)) { g.bump = g.t + 0.4; ev(g, "bump", { a, d: b, x: (a.x + b.x) / 2, z: b.z }); } } }
  }

  /* ================= the other one ================= */
  Q.think = (g, c, dt) => {
    const o = c.tgt, m = c.mind, k = c.wit ?? 0.3, R = g.rnd, w = { mx: 0 }; if (!o || !alive(o)) return w; const d = o.x - c.x, dir = Math.sign(d) || 1, far = Math.abs(d), mine = ARM + c.len * 0.82, his = ARM + o.len + 24; m.next -= dt; m.back -= dt; m.duck -= dt; m.hop = (m.hop || 0) - dt;
    /* the blade is coming: duck behind the boards, step off, or swing into it */
    if (o.tipv > 520 && far < his && m.saw !== o.swing) { m.saw = o.swing; const r = R(); if (r < 0.1 + 0.4 * k) m.back = 0.16 + R() * 0.16; else if (r < 0.2 + 0.5 * k) m.duck = 0.3; else if (r < 0.3 + 0.65 * k && !c.auto) m.next = 0; }
    if (m.back > 0) w.mx = -dir; else w.mx = far > mine - 8 ? dir : far < mine * 0.5 ? -dir * 0.7 : 0; if (m.duck > 0) w.down = 1; if (c.x < 90 || c.x > g.W - 90) if (m.back > 0) { w.mx = dir; w.up = 1; } if (m.hop > 0) { w.up = 1; w.mx = dir; }
    if (m.next <= 0 && !c.auto && c.limp <= 0 && far < mine + 26 + 40 * k) {
      const open = o.board && !o.grip ? ["chop", "chop", "low", "low", "rise"] : ["chop", "sweep", "stab", "rise", "chop"], pick = open[Math.floor(R() * open.length)]; Q.swing(c, pick, lerp(2.6, 1.05, k) * (0.85 + R() * 0.4), (R() - 0.5) * 0.5);
      m.combo = m.combo > 0 ? m.combo - 1 : R() < 0.25 + 0.5 * k ? 1 + Math.floor(R() * 2) : 0; m.next = m.combo > 0 ? 0.36 : lerp(1.25, 0.42, k) * (0.6 + R() * 0.9); if (!m.combo && R() < 0.35 + 0.3 * k) m.after = 1; if (R() < 0.1 + 0.16 * k && far > 60) m.hop = 0.18;
    }
    if (m.after && !c.auto) { m.after = 0; m.back = 0.18 + R() * 0.25; } return w;
  };

  /* ================= one after another ================= */
  const ORDER = ["thraex", "essedarius", "murmillo", "dimachaerus", "hoplomachus", "secutor", "provocator"];
  Q.kind = (n) => ORDER[n % ORDER.length]; Q.wit = (n) => clamp(0.05 + n * 0.105, 0, 1); Q.tough = (n) => 0.52 + Math.min(0.6, n * 0.055);
  function next(g) {
    g.beaten++; const me = g.list[0]; g.wait = 1.05; me.favor = clamp(me.favor + 15, 0, 100); ev(g, "beat", { k: g.beaten });
  }
  function bring(g) {
    const me = g.list[0], f = g.cfg.foe(g.beaten); f.tough = Q.tough(g.beaten); if (g.list.length > 4) g.list.splice(1, 1); const c = GL.Engine.add(g, { f, team: 1 }), side = me.x > g.W / 2 ? -1 : 1; c.wit = Q.wit(g.beaten); c.x = clamp(me.x + side * 430, 70, g.W - 70); c.face = -side; c.mind.next = 0.25; me.tgt = c; c.tgt = me; me.hp = Math.min(me.top, me.hp + me.top * 0.32); me.bad = { head: 0, torso: 0, arm: 0, legs: 0 }; if (me.board) me.board.hp = Math.min(me.board.max, me.board.hp + 1); ev(g, "enter", { c, k: g.beaten + 1 });
  }
  const STEP = 1 / 120;
  Q.step = (g, dt, input) => {
    if (g.stop > 0) { g.stop -= dt; return; } g.t += dt; if (g.intro > 0) { g.intro -= dt; if (g.intro <= 0) ev(g, "begin", {}); return; }
    g.beaten = g.beaten || 0; g.excite = Math.max(0.15, g.excite - dt * 0.05); const me = g.list[0], foe = g.list.slice(1).find((c) => c.team && alive(c)); if (!g.over && !foe && !(g.wait > 0)) next(g); if (g.wait > 0 && (g.wait -= dt) <= 0 && !g.over) { if (g.cfg.foe) bring(g); else { g.over = true; g.winner = 0; ev(g, "end", { w: 0 }); } }
    for (let i = 0; i < 2; i++) {
      for (const c of g.list) {
        if (!i) { c.t += dt; if (!c.tgt || !alive(c.tgt)) c.tgt = c === me ? g.list.find((o) => o.team && alive(o)) || c.tgt : me; c.want = !alive(c) ? {} : c.ctrl === "human" ? input || {} : Q.think(g, c, dt); if (alive(c) && !c.tumble && !c.auto && c.tgt && Math.abs(c.tgt.x - c.x) > 14 && alive(c.tgt)) { const f = c.tgt.x > c.x ? 1 : -1; if (f !== c.face) { c.face = f; c.lean *= -0.4; c.rot *= -1; } } }
        c.px = c.x; c.py = c.y; c.pts = c.now || shape(c); const f0 = c.face; move(g, c, c.want, STEP); c.now = shape(c); if (c.fc !== f0) { c.pts = c.now; c.fc = f0; }
        const p = c.pts.blade[3], q = c.now.blade[3], v = Math.hypot(q[0] - p[0] - (c.x - c.px), q[1] - p[1] + (c.y - c.py)) / STEP; if (v > 560 && c.tipv <= 560) { c.swing = (c.swing || 0) + 1; c.done.swings++; c.stats.thrown++; if (g.t > (c.whoosh || 0)) { c.whoosh = g.t + 0.16; ev(g, "whoosh", { c, v }); } } c.tipv = v;
      }
      for (const a of g.list) for (const d of g.list) if (a.team !== d.team && (alive(d) || d.t < 0.6) && Math.abs(a.x - d.x) < 260) { if (alive(d)) meet(g, a, d, a.now, d.now, STEP); }
      const f = g.list.slice(1).find((c) => c.team && alive(c)); if (f) bodies(g, me, f);
    }
    if (!g.over && !alive(me)) { g.over = true; g.winner = 1; ev(g, "end", { w: 1 }); } if (!g.over && g.t > (g.cfg.limit || 1e9)) { g.over = true; g.winner = 0; ev(g, "end", { w: 0 }); }
  };
})(globalThis.GL);
