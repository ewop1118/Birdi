/* Gladiator · combat/aim.js: the aimed duel. One against one, and nothing is decided for you: you choose where a blow goes (high, middle, low),
   how far it is drawn back, and where the shield waits. Only rules here, no drawing; aimview.js has the controls and the look of it.
   It runs inside the ordinary bout (engine.js) when cfg.aim is set: {skill: 0..1}. No other kind of bout touches this file. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, lerp = U.lerp, Bo = GL.Body, A = (GL.Aim = {}), { ev, stagger, favor, spend, floor, alive, hurt, dodge } = GL.Engine.kit;
  const HI = 0, MID = 1, LOW = 2, FULL = 0.78, HOLD = 0.27, ZONES = ["head", "torso", "arm", "legs"];
  A.LINES = ["high", "middle", "low"];
  /* arms that make sense on foot, at arm's length */
  A.CLASSES = ["murmillo", "thraex", "secutor", "hoplomachus", "provocator", "dimachaerus", "essedarius"];
  A.FOES = [{ id: "green", name: "A beginner", d: "Slow to answer. Shows you every blow", skill: 0.12 }, { id: "fair", name: "A veteran", d: "Guards well, and now and then changes the line", skill: 0.5 }, { id: "master", name: "A champion", d: "Learns your favorite line, and lies with the sword", skill: 0.92 }];
  /* the length of each part of a blow, and what it is worth. pow 0..1: how far it was drawn back */
  A.worth = (pow) => 0.3 + 1.9 * pow;
  A.cost = (s, pow) => s.stCost * (0.85 + 1.25 * pow);
  const NAME = (c, line) => (line === HI ? "over" : line === LOW ? "cutlow" : c.st.pole ? "poke" : "cutmid");

  A.init = (g, c) => {
    c.gl = MID; c.glT = 9; c.dr = null; c.q = null; c.plates = {}; c.sore = { head: 0, torso: 0, arm: 0, legs: 0 }; c.lame = 0; c.bad = { head: 0, torso: 0, arm: 0, legs: 0 };
    ZONES.forEach((z) => { const p = c.st.prot[z]; c.plates[z] = p < 0.06 ? 0 : p < 0.22 ? 1 : p < 0.42 ? 2 : 3; }); c.plates0 = { ...c.plates };
    c.sig = null; c.aimed = { n: [0, 0, 0], all: [0, 0, 0], full: 0, feint: 0, saved: 0, opened: 0, past: 0, strip: 0 };
    c.mind = { seen: -1, seenT: 0, plan: "", wait: 0.8, line: MID, lineT: 0, rest: 0, strike: null, id: 0 };
  };

  /* ================= what the hands do ================= */
  const free = (c) => c.state === "idle" || (c.state === "attack" && !c.dr && c.t > c.mv.w + c.mv.a + c.mv.r * 0.7);
  const slow = (c) => (1 / clamp(c.st.aspd, 0.7, 1.5)) * (1 + 0.18 * c.bad.arm) * (c.stam < 8 ? 1.3 : 1);
  function draw(g, c, line) {
    c.state = "attack"; c.t = 0; c.guard = 0; c.sp = false; c.seq = null; c.hits = new Set(); c.kindMove = "aim";
    c.dr = { t: 0, pow: 0, line, from: line, id: (c.mvId = (c.mvId || 0) + 1) };
    c.mv = { n: NAME(c, line), w: 0.5, a: 0.1, r: 0.2, d: 0, rc: 1, l: 0, p: 0, k: "slash", line, pow: 0, draw: 1 }; ev(g, "draw", { c });
  }
  function loose(g, c) {
    const D = c.dr, s = c.st, pow = D.pow, line = D.line, k = slow(c), wt = Bo.feel(c).m, rest = (0.15 + 0.05 * pow + 0.07 * wt) * k * (c.rip > 0 ? 0.8 : 1), w = rest / 0.4;
    for (let i = 0; i < 3; i++) c.aimed.n[i] *= 0.9; c.dr = null; c.mv = { n: NAME(c, line), w, a: 0.12, r: (0.2 + 0.26 * pow) * k, d: A.worth(pow), rc: 1.05, l: 22 + 40 * pow, p: 10 + 26 * pow, k: line === MID && s.pole ? "thrust" : "slash", line, pow, hv: pow > FULL ? 1 : 0, lied: D.from !== line ? 1 : 0 };
    c.t = w - rest; spend(c, A.cost(s, pow)); c.stats.thrown++; c.aimed.n[line]++; c.aimed.all[line]++; if (pow > FULL) c.aimed.full++; ev(g, "swing", { c, mv: c.mv });
  }
  const KICK = { n: "kick", w: 0.2, a: 0.1, r: 0.36, d: 0.2, rcAbs: 74, l: 26, p: 20, k: "bash", line: MID, pow: 0 };

  /* want: {mx, block, line, draw, pow, flick, drop, press}. Both sides ask in the same words */
  A.act = (g, c, want, dt) => {
    const line = want.line ?? MID, press = c.buf; if (want.flick) c.q = { ...want.flick, t: 0.3 }; if (c.q && (c.q.t -= dt) <= 0) c.q = null;
    c.glT += dt;
    if (c.dr) {
      const D = c.dr, auto = D.auto; D.t += dt; c.stride = 0; if (!auto && want.draw && D.line !== line) { D.line = line; D.turn = g.t; c.mv.line = line; c.mv.n = NAME(c, line); }
      D.pow = Math.min(clamp((D.t - 0.1) / (0.72 * slow(c)), 0, 1), auto ? auto.pow : want.pow ?? 1); c.mv.pow = D.pow; c.t = Math.min(D.t, HOLD);
      /* a raised arm is heavy */
      if (D.t > 0.8) { c.stam = Math.max(0, c.stam - 9 * dt); c.idleT = 0; }
      if (press === "dodge" || want.drop || want.block) { c.dr = null; c.mv = null; c.state = "idle"; c.t = 0; spend(c, 2.5); ev(g, "drop", { c }); if (press !== "dodge") return; }
      else if ((auto ? D.t > 0.12 : !want.draw) || c.stam <= 0) { c.buf = null; return loose(g, c); }
      else { walk(g, c, want, 0.6); return; }
    }
    if (!free(c)) return;
    if (press === "dodge") { c.buf = null; if (c.stam < 6) return void ev(g, "tired", { c }); c.state = "idle"; c.mv = null; dodge(g, c, want); if (c.state === "dodge") { spend(c, 5 * c.bad.legs); const k = 1 - 0.25 * c.bad.legs; c.dvx *= k; c.dvz = 0; } return; }
    if (press === "bash") { c.buf = null; if (c.stam < 8) return void ev(g, "tired", { c }); turn(c); spend(c, 11); c.state = "attack"; c.t = 0; c.guard = 0; c.sp = false; c.seq = null; c.hits = new Set(); c.mv = { ...KICK }; c.kindMove = "bash"; ev(g, "swing", { c, mv: c.mv }); return; }
    if (c.q || (want.draw && !want.block)) { if (c.stam < 4) { c.q = null; if (!c.puff) ev(g, "tired", { c }); c.puff = 1; } else { turn(c); draw(g, c, c.q ? c.q.line : line); if (c.q) c.dr.auto = c.q; c.q = null; return; } } else c.puff = 0;
    if (c.state === "attack") return;
    /* the shield: where it waits, and how fresh it is there */
    const was = c.guard; c.guard = want.block && c.stam > 1 ? 1 : 0; if (c.guard && (!was || c.gl !== line)) { c.guardT = c.guardCd > 0 ? 9 : 0; c.guardCd = 0.34; c.gl = line; c.glT = was ? 0 : 0.05; }
    walk(g, c, want, c.guard ? 0.5 : 1); turn(c);
  };
  const turn = (c) => { if (c.tgt) c.face = c.tgt.x >= c.x ? 1 : -1; };
  function walk(g, c, want, k) {
    const mx = clamp(want.mx || 0, -1, 1), sp = c.st.speed * k * (1 - 0.2 * c.bad.legs) * (c.stam < 10 ? 0.75 : 1) * (mx * c.face < 0 ? c.way.back : 1); c.vx = mx * sp; c.stride = c.state === "attack" && mx ? 1 : 0;
    /* one line of sand: nobody wins by walking round */ const t = c.tgt; c.vz = t && Math.abs(t.z - c.z) > 4 ? Math.sign(t.z - c.z) * 40 : 0; c.run = mx * c.face > 0.3 ? c.run + 1 / 60 : 0;
  }

  /* ================= a blow arrives ================= */
  /* 2: the shield is there. 1: a big shield, one line away. 0: nothing in the way */
  A.cover = (d, line) => (!d.guard || d.glT < 0.045 ? 0 : d.gl === line ? 2 : d.st.block >= 0.7 && Math.abs(d.gl - line) === 1 ? 1 : 0);
  A.zone = (d, line) => (line === HI ? "head" : line === LOW ? "legs" : d.state === "attack" ? "arm" : "torso");
  A.resolve = (g, a, d, mv) => {
    const s = a.st, front = d.face * (a.x - d.x) >= -4, x = (a.x + d.x) / 2 + a.face * 12, info = { a, d, mv, x, z: d.z, heavy: !!mv.hv, line: mv.line }, big = 1 + 0.5 * mv.pow;
    if (mv.k === "bash") return kicked(g, a, d, mv, info);
    /* the same line at the same moment: steel meets steel, and the longer swing wins it */
    const o = d.mv; if (d.state === "attack" && !d.dr && o && o.k !== "bash" && o.line === mv.line && front && d.t > o.w - 0.06 && d.t < o.w + o.a) {
      const dp = mv.pow - o.pow; [[a, dp > -0.12], [d, dp < 0.12]].forEach(([f, ok]) => { f.stam = Math.max(0, f.stam - (ok ? 5 : 14)); stagger(g, f, ok ? 0.2 : 0.55, "clash"); f.kx -= f.face * (ok ? 120 : 260); }); g.stop = 0.1; ev(g, "clash", { a, d, x: (a.x + d.x) / 2, z: d.z }); return;
    }
    let dmg = s.dmg * mv.d * 0.78 * (0.94 + g.rnd() * 0.12) * (1 - 0.12 * a.bad.arm); const cov = front ? A.cover(d, mv.line) : 0;
    if (cov === 2) {
      if (d.guardT < d.st.parry * 1.15) { d.stats.parry++; d.aimed.saved++; d.rip = 1.2; d.stam = Math.min(d.capSt, d.stam + 14); favor(g, d, 8); d.poise = d.st.poiseMax; a.stam = Math.max(0, a.stam - 8); stagger(g, a, 0.62 + 0.25 * mv.pow, "parry"); g.stop = 0.09; ev(g, "parry", info); return; }
      const bl = d.st.block, drain = (dmg * 0.75 + mv.p * 0.35) * d.st.stab * lerp(1.25, 0.8, bl) * (1 + s.crush); d.stam -= drain; d.idleT = 0; d.stats.block++; d.aimed.saved++; d.kx += (a.face * 80 * big) / Math.sqrt(d.mass); a.kx -= a.face * 34; Bo.push(d, a.face * 0.4 * big);
      const chip = dmg * (1 - bl) * 0.35; if (d.stam <= 0) { d.stam = 0; stagger(g, d, 1.1, "exhaust"); hurt(g, a, d, chip, { ...info, block: 1 }); ev(g, "break", info); g.stop = 0.08; } else { if (chip > 0.5) hurt(g, a, d, chip, { ...info, block: 1 }); ev(g, "block", { ...info, dmg: chip }); } favor(g, a, 1); return;
    }
    /* clean, or half of it past the rim of a big shield */
    const z = A.zone(d, mv.line), open = d.state === "stagger" || !front, was = d.state, drawn = !!d.dr; info.zone = z; info.glance = cov === 1; if (cov === 1) { dmg *= 0.42; d.stam = Math.max(0, d.stam - 6); }
    if (z === "head") dmg *= 1.2; else if (z === "legs") dmg *= 0.86; if (open) dmg *= 1.2; if (a.rip > 0) { dmg *= 1.4; a.rip = 0; info.rip = 1; } if (mv.lied) { a.aimed.past++; info.lied = 1; }
    const plated = d.plates[z] > 0; if (plated) dmg *= 1 - clamp(d.st.prot[z] * (1 - s.pierce), 0, 0.7);
    info.dmg = dmg; info.metal = plated; info.crit = mv.pow > FULL && !plated && !cov; info.counter = drawn; a.stats.hits++; if (info.crit) a.stats.crit++; a.stats.big = Math.max(a.stats.big, dmg);
    hurt(g, a, d, dmg, info); favor(g, a, 2 + 5 * mv.pow); d.kx += (a.face * (70 + 130 * mv.pow)) / Math.sqrt(d.mass); Bo.push(d, a.face * (0.4 + 0.7 * mv.pow)); g.stop = Math.max(g.stop, mv.hv ? 0.085 : 0.045); ev(g, "hit", info); if (Bo.wall(g, a, d)) ev(g, "room", { c: d, a });
    if (!alive(d)) return;
    if (plated) { if (!cov) { d.plates[z] = Math.max(0, d.plates[z] - (mv.pow > FULL ? 2 : mv.pow < 0.3 ? 0.25 : 1)); if (!d.plates[z]) { a.aimed.strip++; ev(g, "strip", { c: d, by: a, zone: z }); } } }
    else { d.sore[z] += dmg / d.st.maxHp; const n = d.sore[z] > 0.3 ? 2 : d.sore[z] > 0.12 ? 1 : 0; if (n > d.bad[z]) { d.bad[z] = n; ev(g, "wound", { c: d, zone: z }); } }
    /* what the body does about it: a blow while the arm is back spoils the blow, a bare head rings, bad legs fold. A tap only takes something off it */
    if (d.dr && (cov || mv.pow < 0.26)) { d.dr.t = Math.max(0.1, d.dr.t - 0.16); return; } d.dr = null; if (cov) return; if (z === "legs" && d.bad.legs && mv.pow > FULL) return floor(g, d, a); if (z === "head" && !plated && mv.pow > 0.3) return stagger(g, d, 0.42 + 0.34 * mv.pow, "head");
    if (was === "attack" && (drawn || mv.pow > 0.45)) return stagger(g, d, 0.34, "counter"); if (mv.pow > 0.55) stagger(g, d, 0.4, "poise"); else if (was === "attack") { if (drawn) { d.state = "idle"; d.mv = null; } } else d.flinch = 0.16;
  };
  function kicked(g, a, d, mv, info) {
    const push = (v) => { d.kx += (a.face * v) / Math.sqrt(d.mass); Bo.push(d, a.face * 0.7); };
    if (d.guard) { stagger(g, d, 0.72, "break"); d.stam = Math.max(0, d.stam - 12); push(180); a.aimed.opened++; favor(g, a, 5); g.stop = 0.07; ev(g, "break", info); return; }
    const dmg = a.st.dmg * 0.12; info.dmg = dmg; info.zone = "torso"; a.stats.hits++; hurt(g, a, d, dmg, info); push(260); ev(g, "hit", info); if (!alive(d)) return; if (d.dr) { d.dr = null; stagger(g, d, 0.32, "counter"); } else d.flinch = 0.16;
  }
  /* nothing there: the arm has to be brought back, and that is the dear part */
  A.missed = (g, c, m) => { if (m.k === "bash") return; spend(c, A.cost(c.st, m.pow) * 0.6); };
  A.stop = (c) => { if (c.dr && c.state !== "attack") c.dr = null; };

  /* ================= how the other one thinks ================= */
  const other = (g, l) => (l + 1 + Math.floor(g.rnd() * 2)) % 3;
  A.think = (g, c, dt) => {
    const o = c.tgt, m = c.mind, w = { mx: 0, line: m.line, pow: 1 }, k = clamp(g.cfg.aim.skill + (c.edge || 0), 0, 1), R = g.rnd, tame = c.ai && c.ai.tame; if (!o) return w;
    const dir = Math.sign(o.x - c.x) || 1, gap = Math.abs(o.x - c.x), mine = c.st.reach * 1.05 + 30, his = o.st.reach * 1.05 + 34, tired = c.stam / c.st.maxSt;
    if (tame) return tamed(g, c, o, w, m, tame, dt, dir, gap, mine);
    const n = o.aimed.n, sum = n[0] + n[1] + n[2], fav = n.indexOf(Math.max(...n));
    m.wait -= dt; m.lineT -= dt; if (tired < 0.24) m.rest = 1; if (tired > 0.62 - 0.12 * k || o.state === "stagger") m.rest = 0;
    /* eyes: what the enemy's sword arm says, a moment after it says it */
    const saying = o.dr ? o.dr.line : o.state === "attack" && o.mv && o.t < o.mv.w + o.mv.a && o.mv.k !== "bash" ? o.mv.line : -1, id = o.mvId || 0;
    if (saying < 0) { m.seen = -1; m.last = -1; m.plan = ""; } else if (saying !== m.last) { m.last = saying; m.seenT = lerp(0.36, 0.15, k) * (0.85 + R() * 0.3); }
    if (saying >= 0 && (m.seenT -= dt) <= 0 && m.seen !== saying) { m.seen = saying; m.err = R() < 0.3 * (1 - k) ? other(g, saying) : saying; }
    /* an arm already drawn back: finish what was begun */
    if (c.dr) {
      const S = m.strike || { line: MID, end: MID, pow: 0.4 }, D = c.dr; w.draw = 1; w.pow = S.pow; w.line = D.pow > S.pow * 0.7 ? S.end : S.line; w.mx = gap > mine - 14 ? dir : 0;
      const late = D.t > 1.5; if (gap > mine + 120 && D.t > 0.7) w.drop = 1; if (k > 0.3 && !S.now && m.seen >= 0 && !o.dr && D.pow < 0.4 && R() < dt * 9 * k) { w.drop = 1; }
      if ((D.pow >= S.pow - 0.02 && (gap < mine + 8 || late) && (S.end === S.line || (D.turn && g.t - D.turn > 0.05))) || (o.state === "stagger" && o.dur - o.t < 0.24 && gap < mine)) w.draw = 0; if (!w.draw) { m.wait = lerp(1.15, 0.45, k) * (0.6 + R() * 0.9); w.line = D.line; } return w;
    }
    /* a blow is coming: one decision for each of them, once it has been seen */
    if (m.seen >= 0 && gap < his + 46) {
      if (m.id !== id) { m.id = id; if (sum >= 5 && n[fav] / sum > 0.66 && k > 0.3) m.err = m.seen; const r = R(); m.plan = r < 0.42 + 0.34 * k ? "guard" : r < 0.6 + 0.3 * k ? "back" : r < 0.72 + 0.28 * k && gap < mine ? "jab" : ""; m.late = R() < 0.12 + 0.5 * k; }
      if (m.plan === "guard" && c.stam > 8) { w.line = m.err; /* the good ones wait with the shield until the blow is on its way */ w.block = !(m.late && o.dr && o.dr.t < 1.1); if (o.dr && gap > his) w.mx = 0; return w; }
      if (m.plan === "back") { w.mx = -dir; if (!o.dr && c.state === "idle" && c.stam > 25) { w.press = "dodge"; m.plan = ""; } return w; }
      if (m.plan === "jab" && o.dr && o.dr.t < 0.6 && c.stam > 20) { const l = pick(g, c, o, k); m.strike = { line: l, end: l, pow: 0.34, now: 1 }; w.draw = 1; w.line = l; m.plan = ""; return w; }
    }
    /* the same line again and again: the shield is there before the blow is */
    if (sum >= 5 && n[fav] / sum > 0.66 && gap < his + 10 && !c.dr && k > 0.3 && c.stam > 14) { if (g.t > (m.bet || 0)) { m.bet = g.t + 0.5 + R() * 0.6; m.bets = R() < 0.35 + 0.6 * k; } if (m.bets && o.state !== "stagger" && !(o.state === "attack" && !o.dr && o.t > o.mv.w + o.mv.a)) { w.block = 1; w.line = fav; return w; } }
    /* somebody who cannot answer */
    const helpless = o.state === "stagger" && o.dur - o.t > 0.25, wide = o.state === "attack" && !o.dr && o.mv && o.t > o.mv.w + o.mv.a;
    if ((helpless || (wide && R() < 0.2 + 0.7 * k)) && gap < mine + 30 && c.stam > 14 && c.state === "idle") { const l = pick(g, c, o, k); m.strike = { line: l, end: l, pow: helpless ? clamp((o.dur - o.t - 0.2) / 0.75, 0.15, 1) : 0.25 }; w.draw = 1; w.line = l; return w; }
    if (m.rest) { w.mx = gap < his + 60 ? -dir : 0; w.block = gap < his + 20 ? 1 : 0; w.line = m.line; if (m.lineT <= 0) shift(g, c, o, m, k); return w; }
    /* a shield that will not move is opened with the foot */
    m.shut = o.guard ? (m.shut || 0) + dt : 0; if (m.shut > lerp(1.6, 0.6, k) && gap < 92 && c.stam > 24 && R() < dt * 5) { w.press = "bash"; m.shut = 0; return w; } if (m.shut > 1 && gap > 80 && R() < 0.5) w.mx = dir * 0.8;
    if (m.wait <= 0 && gap < mine + 44 && c.stam > 26) { const e = pick(g, c, o, k), lie = R() < 0.05 + 0.5 * k, pow = clamp(R() < 0.35 ? 0.9 + R() * 0.1 : 0.2 + R() * 0.55, 0.15, 1); m.strike = { line: lie ? other(g, e) : e, end: e, pow }; w.draw = 1; w.line = m.strike.line; return w; }
    /* otherwise: stand at the edge of it with the shield somewhere sensible */
    const best = m.wait > 0.35 ? his + 22 : mine - 4; if (!w.mx) w.mx = gap > best + 14 ? dir : gap < best - 26 ? -dir * 0.8 : 0; if (m.lineT <= 0) shift(g, c, o, m, k); w.block = gap < his + 26 && tired > 0.4 && m.up ? 1 : 0; w.line = m.line; return w;
  };
  /* where to put the shield when nothing has been said yet: wherever the enemy likes to strike */
  function shift(g, c, o, m, k) { const n = o.aimed.n, sum = n[0] + n[1] + n[2], fav = n.indexOf(Math.max(...n)); m.line = sum > 4 && n[fav] / sum > 0.45 && g.rnd() < k ? fav : Math.floor(g.rnd() * 3); m.lineT = 0.7 + g.rnd() * 1.1; m.up = g.rnd() < 0.5 + 0.2 * k; }
  /* where to strike: not where the shield is, and rather where something is already broken */
  function pick(g, c, o, k) {
    const v = [HI, MID, LOW].map((l) => { const z = A.zone(o, l), cov = o.guard ? (o.gl === l ? 2 : 1) : 0; return Math.max(0.05, 1 + k * ((o.plates[z] ? 0 : 0.7) + (o.bad[z] ? 0.5 : 0) + (l === HI ? 0.2 : 0)) - k * (cov === 2 ? 1.5 : 0)); }); let r = g.rnd() * (v[0] + v[1] + v[2]); for (let i = 0; i < 3; i++) if ((r -= v[i]) <= 0) return i; return MID;
  }
  /* in a lesson. 1 only stands there. 2 strikes slowly, and says where. 3 keeps the shield in the middle */
  function tamed(g, c, o, w, m, tame, dt, dir, gap, mine) {
    c.stam = Math.max(c.stam, c.st.maxSt * 0.6); w.mx = gap > mine + 6 ? dir * 0.7 : gap < 70 ? -dir * 0.5 : 0; if (tame === 3) { w.block = 1; w.line = MID; return w; } if (tame !== 2) return w;
    m.wait -= dt; if (c.dr) { w.line = m.strike.line; w.draw = c.dr.t < 1.15; w.pow = 0.45; if (!w.draw) m.wait = 1.1; return w; } if (m.wait <= 0 && gap < mine + 10) { m.turn = ((m.turn ?? -1) + 1) % 3; const l = [HI, LOW, MID][m.turn]; m.strike = { line: l, end: l, pow: 0.45 }; w.draw = 1; w.line = l; } return w;
  }
})(globalThis.GL);
