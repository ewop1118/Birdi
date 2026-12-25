/* Gladiator · combat/engine.js: the real-time bout. Pure simulation, no drawing: step(dt) advances it and pushes
   events (hit, block, parry, net, down...) that the view turns into sparks, sound and camera work.
   The same code runs headless for tests and for bouts you let your fighters settle alone. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, Bo = GL.Body;

  /* w windup, a active, r recovery (seconds at speed 1); d damage; rc reach; s stamina; p stagger; l lunge px; k kind */
  const M = {
    sword: { light: [{ n: "thrust", w: 0.2, a: 0.1, r: 0.2, d: 1, rc: 1.04, s: 1, p: 9, l: 26, k: "thrust" }, { n: "slash", w: 0.22, a: 0.12, r: 0.24, d: 1.05, rc: 0.96, s: 1, p: 11, l: 18, k: "slash" }, { n: "thrust", w: 0.22, a: 0.1, r: 0.34, d: 1.3, rc: 1.1, s: 1.2, p: 15, l: 40, k: "thrust" }],
      heavy: { n: "over", w: 0.52, a: 0.14, r: 0.42, d: 2.1, rc: 1.06, s: 2.2, p: 32, l: 34, k: "slash", hv: 1 } },
    long: { light: [{ n: "slash", w: 0.24, a: 0.14, r: 0.24, d: 1, rc: 1, s: 1, p: 13, l: 20, k: "slash" }, { n: "back", w: 0.24, a: 0.14, r: 0.36, d: 1.15, rc: 1, s: 1.1, p: 15, l: 22, k: "slash" }],
      heavy: { n: "over", w: 0.58, a: 0.16, r: 0.44, d: 2.2, rc: 1.08, s: 2.2, p: 36, l: 36, k: "slash", hv: 1 } },
    sica: { light: [{ n: "slash", w: 0.2, a: 0.12, r: 0.2, d: 1, rc: 1, s: 1, p: 9, l: 22, k: "slash" }, { n: "back", w: 0.19, a: 0.12, r: 0.22, d: 1, rc: 1, s: 1, p: 9, l: 20, k: "slash" }, { n: "hook", w: 0.24, a: 0.12, r: 0.32, d: 1.3, rc: 1.02, s: 1.2, p: 13, l: 30, k: "slash" }],
      heavy: { n: "hook", w: 0.48, a: 0.14, r: 0.4, d: 1.95, rc: 1.08, s: 2.1, p: 26, l: 44, k: "slash", hv: 1 } },
    pole: { light: [{ n: "poke", w: 0.2, a: 0.12, r: 0.22, d: 1.05, rc: 1, s: 0.9, p: 13, l: 14, k: "thrust" }, { n: "poke", w: 0.2, a: 0.12, r: 0.3, d: 1.2, rc: 1.05, s: 1, p: 16, l: 22, k: "thrust" }],
      heavy: { n: "lunge", w: 0.54, a: 0.13, r: 0.48, d: 2, rc: 1.16, s: 2.1, p: 30, l: 56, k: "thrust", hv: 1 } },
    dagger: { light: [{ n: "thrust", w: 0.16, a: 0.09, r: 0.17, d: 1, rc: 1.08, s: 1, p: 7, l: 30, k: "thrust" }, { n: "slash", w: 0.16, a: 0.1, r: 0.17, d: 1, rc: 1, s: 1, p: 7, l: 24, k: "slash" }, { n: "thrust", w: 0.16, a: 0.09, r: 0.18, d: 1.05, rc: 1.1, s: 1, p: 8, l: 30, k: "thrust" }, { n: "hook", w: 0.2, a: 0.1, r: 0.3, d: 1.5, rc: 1.1, s: 1.3, p: 14, l: 34, k: "slash" }],
      heavy: { n: "lunge", w: 0.42, a: 0.12, r: 0.42, d: 2.5, rc: 1.25, s: 2.3, p: 24, l: 70, k: "thrust", hv: 1 } },
    twin: { light: [{ n: "slash", w: 0.17, a: 0.1, r: 0.16, d: 0.56, rc: 1, s: 1, p: 6, l: 20, k: "slash" }, { n: "off", w: 0.15, a: 0.1, r: 0.16, d: 0.56, rc: 1, s: 1, p: 6, l: 20, k: "slash" }, { n: "back", w: 0.16, a: 0.1, r: 0.17, d: 0.6, rc: 1, s: 1, p: 7, l: 20, k: "slash" }, { n: "cross", w: 0.24, a: 0.12, r: 0.36, d: 1.1, rc: 1.06, s: 1.4, p: 14, l: 36, k: "slash" }],
      heavy: { n: "cross", w: 0.48, a: 0.14, r: 0.44, d: 1.75, rc: 1.08, s: 2.1, p: 28, l: 46, k: "slash", hv: 1 } },
    maul: { light: [{ n: "slash", w: 0.29, a: 0.13, r: 0.27, d: 1, rc: 1, s: 1, p: 19, l: 22, k: "slash" }, { n: "back", w: 0.27, a: 0.13, r: 0.38, d: 1.15, rc: 1, s: 1.1, p: 22, l: 24, k: "slash" }],
      heavy: { n: "over", w: 0.64, a: 0.16, r: 0.48, d: 2.25, rc: 1.06, s: 2.3, p: 48, l: 34, k: "slash", hv: 1 } },
    /* bare hands: the front hand measures, the back hand means it, and one goes to the ribs. z: where it is aimed */
    fist: { light: [{ n: "jab", w: 0.14, a: 0.09, r: 0.15, d: 0.8, rc: 1.06, s: 0.8, p: 7, l: 22, k: "punch", z: "head" }, { n: "straight", w: 0.18, a: 0.1, r: 0.2, d: 1.1, rc: 1.1, s: 1.05, p: 11, l: 30, k: "punch", z: "head" }, { n: "gut", w: 0.17, a: 0.1, r: 0.2, d: 1, rc: 1, s: 1, p: 12, l: 22, k: "punch", z: "torso" }, { n: "round", w: 0.24, a: 0.11, r: 0.34, d: 1.5, rc: 1, s: 1.3, p: 18, l: 28, k: "punch", z: "head" }],
      heavy: { n: "upper", w: 0.5, a: 0.13, r: 0.46, d: 2.6, rc: 1.04, s: 2.2, p: 40, l: 40, k: "punch", z: "head", hv: 1 } },
    beast: { light: [{ n: "bite", w: 0.32, a: 0.12, r: 0.4, d: 1, rc: 1, s: 1, p: 14, l: 36, k: "slash" }], heavy: { n: "pounce", w: 0.6, a: 0.3, r: 0.7, d: 1.7, rc: 1.1, s: 2, p: 34, l: 200, k: "slash", hv: 1 } },
  };
  const BASH = {
    shield: { n: "bash", w: 0.17, a: 0.1, r: 0.32, d: 0.35, rcAbs: 74, s: 1.5, p: 26, l: 40, k: "bash", breaks: 1 },
    fist: { n: "shove", w: 0.18, a: 0.1, r: 0.32, d: 0.25, rcAbs: 86, s: 1.4, p: 24, l: 40, k: "bash", breaks: 1, push: 80 },
    kick: { n: "kick", w: 0.18, a: 0.1, r: 0.32, d: 0.3, rcAbs: 70, s: 1.4, p: 22, l: 26, k: "bash", breaks: 1 },
    beast: { n: "bite", w: 0.3, a: 0.1, r: 0.4, d: 0.6, rcAbs: 74, s: 1, p: 30, l: 30, k: "bash", breaks: 1 },
  };
  const SPECIAL = {
    crush: [{ n: "ram", w: 0.26, a: 0.42, r: 0.05, d: 0.7, rcAbs: 78, p: 60, l: 260, k: "bash", breaks: 1, armor: 1, push: 90 }, { n: "over", w: 0.26, a: 0.14, r: 0.4, d: 2.1, rc: 1.15, p: 40, l: 40, k: "slash", armor: 1 }],
    arc: [{ n: "leap", w: 0.24, a: 0.22, r: 0.36, d: 2.5, rc: 1.25, p: 34, l: 120, k: "slash", unblock: 1, bleed: 1, armor: 1, hop: 1 }],
    fury: [{ n: "poke", w: 0.2, a: 0.1, r: 0.08, d: 1, rc: 1, p: 16, l: 26, k: "thrust", armor: 1 }, { n: "poke", w: 0.14, a: 0.1, r: 0.08, d: 1.1, rc: 1.08, p: 18, l: 36, k: "thrust", armor: 1 }, { n: "lunge", w: 0.2, a: 0.13, r: 0.42, d: 1.7, rc: 1.2, p: 40, l: 70, k: "thrust", armor: 1, breaks: 1 }],
    pursuit: [{ n: "ram", w: 0.14, a: 0.4, r: 0.02, d: 0.4, rcAbs: 70, p: 30, l: 300, k: "bash", breaks: 1, armor: 1 }, { n: "thrust", w: 0.16, a: 0.12, r: 0.38, d: 2.3, rc: 1.2, p: 34, l: 60, k: "thrust", armor: 1 }],
    lance: [{ n: "lunge", w: 0.4, a: 0.16, r: 0.46, d: 3, rc: 1.32, p: 44, l: 110, k: "thrust", unblock: 1, pierceAll: 1, armor: 1 }],
    whirl: [0, 1, 2, 3].map((i) => ({ n: "spin", w: i ? 0.05 : 0.2, a: 0.13, r: 0.04, d: 0.72, rc: 1.02, p: 12, l: 34, k: "slash", armor: 1, aoe: 1 })).concat({ n: "cross", w: 0.14, a: 0.14, r: 0.4, d: 1.4, rc: 1.1, p: 34, l: 44, k: "slash", armor: 1, breaks: 1 }),
  };
  SPECIAL.quake = [{ n: "over", w: 0.52, a: 0.16, r: 0.5, d: 2, rcAbs: 138, p: 99, l: 30, k: "slash", unblock: 1, armor: 1, aoe: 1, kd: 1, quake: 1 }];
  GL.MOVES = M;

  /* moves that depend on the moment: running in, straight out of a dodge, at the end of a chain, a handful of sand */
  const MOMENT = {
    dash: (st, gap) => ({ n: st.pole ? "lunge" : "rush", w: 0.2, a: 0.16, r: 0.42, d: 1.25, rc: 1.06, s: 1.7, p: 20, l: clamp(gap - st.reach + 50, 40, 190), k: st.mv === "fist" ? "punch" : "thrust", z: "head", dash: 1, breaks: st.tech.step ? 1 : 0, armor: st.block > 0.7 ? 1 : 0 }),
    slip: (st) => ({ n: st.pole ? "poke" : "slip", w: 0.13, a: 0.11, r: 0.28, d: 1.1, rc: 1.06, s: 1, p: 14, l: 34, k: st.mv === "fist" ? "punch" : "slash", z: "torso", slip: 1 }),
    fin: (h) => ({ ...h, w: h.w * 0.86, d: h.d * 0.95, p: h.p * 2, s: h.s * 1.1, fin: 1, kd: 1 }),
    sand: () => ({ n: "throw", w: 0.17, a: 0.08, r: 0.3, d: 0, rcAbs: 0, s: 0, p: 0, l: 0, k: "sand" }),
  };

  const E = (GL.Engine = { W: 1500, D: 210, M, SPECIAL });

  /* how much the weather troubles somebody today: 0, 1, or half of it for whoever has done something about it */
  const wx = (g, c, k) => (g.cond === k ? (c.prep ? 0.5 : 1) : 0);
  const DMG = 0.56; // global pace of a bout
  let uid = 0;
  /* cfg: {fighters:[{f, team, ctrl, ai, hpFrac, name}], blunt, waves, seed, dark, W} */
  E.create = (cfg) => {
    const g = {
      cfg, t: 0, rnd: U.make(cfg.seed || 1), list: [], shots: [], ev: [], over: false, winner: null, stop: 0, slow: 0, W: cfg.W || E.W, D: E.D,
      excite: 0.25, cond: cfg.cond || "", tie: cfg.tie || 0, sun: (cfg.seed || 1) % 2 ? 1 : -1, gustT: 5, gust: 0, wish: null, wishT: cfg.fists ? Infinity : 9, wishes: 0, ring: cfg.ring ? [(cfg.W || E.W) / 2 - cfg.ring, (cfg.W || E.W) / 2 + cfg.ring] : null, waves: (cfg.waves || []).slice(), wave: 1, limit: cfg.limit || 240, duo: cfg.duo || 0, started: false, intro: cfg.intro || 0,
    };
    cfg.fighters.forEach((s) => E.add(g, s));
    return g;
  };
  E.add = (g, s) => {
    const beast = s.beast, st = beast ? beastStats(beast) : GL.combatStats(s.f, { blunt: g.cfg.blunt, fists: g.cfg.fists });
    const mates = g.list.filter((c) => c.team === s.team).length, side = s.team === 0 ? -1 : 1;
    if (g.cfg.dark && !beast) st.parry *= 0.8;
    const c = {
      uid: ++uid, src: s.f, prep: s.prep || 0, name: s.name || (s.f ? s.f.name : beast.name), beast: beast ? beast.id : null, team: s.team, ctrl: s.ctrl || "ai", st,
      x: s.x ?? g.W / 2 + side * (s.late ? 640 : 170 + mates * 60), z: s.z ?? clamp(g.D / 2 + (mates ? (mates % 2 ? 62 : -62) : 0), 20, g.D - 20),
      y: 0, vx: 0, vz: 0, kx: 0, face: -side, hp: st.maxHp * (s.hpFrac ?? 1), stam: st.maxSt, capSt: st.maxSt, poise: st.poiseMax,
      state: "idle", t: 0, mv: null, seq: null, seqI: 0, combo: 0, comboT: 0, hits: null, guard: 0, guardT: 9, dodgeT: 9, dodgeDir: 0,
      furor: s.furor || 0, favor: 35 + (s.team === 0 ? g.cfg.warm || 0 : 0), bleedT: 0, bleedD: 0, cutT: 0, cutD: 0, netCd: 0, rip: 0, wounds: {}, lastMoves: [], walk: 0, moving: 0, idleT: 0, buf: null, bufT: 0,
      stats: { hits: 0, thrown: 0, parry: 0, block: 0, dealt: 0, taken: 0, crit: 0, dodge: 0, specials: 0, big: 0 }, ai: GL.AI.make(s, g), gift: 0, downT: 0, hab: {}, run: 0, slipT: 0, sly: 0, held: 0, sandCd: 0, wt: beast ? 1.5 : 1, low: 1, used: {}, stunN: 0, stunT: -9, safe: 0, lieT: -9, sig: beast || g.cfg.fists ? null : GL.signOf(s.f), sigCd: 7 + g.rnd() * 5,
    };
    Bo.init(c); g.list.push(c); GL.Six.init(g, c); GL.Feats.init(g, c);
    return c;
  };
  const BEASTS = {
    wolf: { id: "wolf", name: "Wolf", hp: 46, dmg: 8, spd: 1.2, move: 225, reach: 66, poise: 16 },
    boar: { id: "boar", name: "Boar", hp: 90, dmg: 12, spd: 0.9, move: 205, reach: 66, poise: 48 },
    lion: { id: "lion", name: "Lion", hp: 135, dmg: 15, spd: 1, move: 240, reach: 82, poise: 46 },
    bear: { id: "bear", name: "Bear", hp: 220, dmg: 19, spd: 0.8, move: 165, reach: 88, poise: 90 },
    leopard: { id: "leopard", name: "Leopard", hp: 84, dmg: 12, spd: 1.3, move: 265, reach: 74, poise: 24 },
    bull: { id: "bull", name: "Bull", hp: 185, dmg: 18, spd: 0.7, move: 215, reach: 84, poise: 96 },
  };
  GL.BEASTS = BEASTS;
  GL.beast = (id, lvl) => ({ ...BEASTS[id], lvl });
  const beastStats = (b) => {
    const k = 1 + b.lvl * 0.045;
    return { cls: "beast", lvl: b.lvl, mods: {}, tech: {}, prot: { head: 0.1, arm: 0, torso: 0.08, legs: 0 }, weight: 8, load: 0, maxHp: b.hp * k, maxSt: 130, regen: 20, dmg: b.dmg * k, aspd: b.spd, speed: b.move, reach: b.reach, min: 0, hook: 0.3,
      pierce: 0.15, crit: 0.08, critDmg: 1.5, bleed: 0.15, stCost: 9, poise: 1.2, poiseMax: b.poise, block: 0, stab: 2, parry: 0, favor: 1, furor: 0, mv: "beast", twin: false, net: null, netRes: 0, dodgeCost: 14, iframes: 0.2, spCost: 999, spDmg: 1, attr: { cha: 10, tec: 15 + b.lvl } };
  };

  const ev = (g, n, d) => { g.ev.push({ n, ...d }); };
  const alive = (c) => c.state !== "down" && c.state !== "gone";
  E.alive = alive;
  E.foes = (g, c) => g.list.filter((o) => o.team !== c.team && alive(o));
  const favor = (g, c, v) => { c.favor = clamp(c.favor + v * (v > 0 ? c.st.favor : 1), 0, 100); if (v > 2) g.excite = Math.min(1, g.excite + v * 0.02); };
  const furor = (c, v) => { c.furor = clamp(c.furor + v * c.st.furor, 0, 100); };
  const canAct = (c) => c.state === "idle" || (c.state === "attack" && c.t > c.mv.w + c.mv.a + c.mv.r * 0.45 && !(c.seq && c.seqI < c.seq.length - 1));

  /* what a fighter does most; a good opponent notices */
  const habit = (c, k) => { for (const q in c.hab) c.hab[q] *= 0.92; c.hab[k] = (c.hab[k] || 0) + 1; };
  const granted = (g, c, k) => { if (g.wish && g.wish.k === k && c.ctrl === "human") { g.wish = null; g.wishT = 15 + g.rnd() * 8; g.wishes++; favor(g, c, 11); furor(c, 14); g.excite = 1; ev(g, "granted", { c, n2: g.wishes }); } };
  function floor(g, c, a) {
    if (!alive(c) || c.beast) return; if (g.t - c.lieT < 4) return stagger(g, c, 0.6, "poise"); if (c.st.mods.rooted) { ev(g, "relic", { c, t: "Rooted" }); return stagger(g, c, 0.55, "poise"); } c.fell = a && (c.face * (a.x - c.x) < -4 || c.tilt * c.face > 0.35) ? -1 : 1; c.ux = c.uz = 0; c.state = "floor"; c.t = 0; c.lieT = g.t; c.dur = 1.15 - (c.ctrl === "human" ? 0 : c.ai.base.skill * 0.25); c.guard = 0; c.mv = null; c.seq = null; c.y = 0; c.poise = c.st.poiseMax;
    if (g.cond === "mud") c.dur += 0.36 * wx(g, c, "mud"); ev(g, "floor", { c, by: a }); if (a) { favor(g, a, 6); if (a.st.tech.imperial) furor(a, 25); }
  }
  function begin(g, c, mv, sp) {
    c.state = "attack"; c.mv = { ...mv }; c.t = 0; c.hits = new Set(); c.guard = 0; c.mvId = (c.mvId || 0) + 1; c.sp = !!sp;
    const k = GL.Feats.quick(c) / c.st.aspd / (c.wounds.arm ? 0.88 : 1) / (c.stam < 8 ? 0.72 : 1) / (c.st.tech.rage && c.hp < c.st.maxHp * 0.5 ? 1.1 : 1) / (1 + 0.085 * c.flow);
    if (c.ansT > 0 && mv.k !== "net" && mv.k !== "sand") { c.ansT = 0; c.mv.w *= 0.72; c.mv.d *= 1.14; ev(g, "knack", { c, k: "answer" }); }
    c.mv.w *= k; c.mv.r *= k; c.mv.a = Math.max(0.08, c.mv.a * (sp ? 1 : k));
    c.stats.thrown++; GL.Feats.begun(g, c);
    ev(g, "swing", { c, mv: c.mv });
  }
  function spend(c, v) { c.stam = Math.max(0, c.stam - v); c.capSt = Math.max(c.st.maxSt * 0.5, c.capSt - v * 0.028); c.idleT = 0; }
  function stagger(g, c, t, why) {
    if (!alive(c)) return;
    if (c.state === "floor" || (c.state === "netted" && t < 1)) return;
    /* nobody is juggled: the third stagger in a row is short, and the one after that is shrugged off */
    if (/poise|counter|head|break/.test(why)) { c.stunN = g.t - c.stunT < 2.4 ? c.stunN + 1 : 1; c.stunT = g.t; if (c.stunN > 3) { c.stunN = 0; c.poise = c.st.poiseMax; c.safe = 0.3; ev(g, "steady", { c }); if (c.state === "stagger") { c.state = "idle"; c.t = 0; } return; } if (c.stunN === 3) t *= 0.6; }
    c.state = "stagger"; c.t = 0; c.dur = t; c.guard = 0; c.mv = null; c.seq = null; c.poise = c.st.poiseMax; c.why = why;
  }

  /* What the fighter wants this step -> state changes */
  function act(g, c, want, dt) {
    want = GL.Feats.steer(g, c, want); const s = c.st;
    if (want.press) { c.buf = want.press; c.bufT = 0.2; }
    if (c.bufT > 0) { c.bufT -= dt; if (c.bufT <= 0) c.buf = null; }
    if (c.state === "netted") { if (want.press) { c.netT -= c.ctrl === "human" ? 0.14 : 0; c.buf = null; } return; }
    /* on the ground you are not a passenger: every tap gets you up sooner, and a dodge rolls you clear */
    if (c.state === "floor") { if (want.press && c.ctrl === "human" && c.dur - c.t > 0.18) { c.buf = null; if (want.press === "dodge" && c.t > 0.3 && c.stam > 6) { c.state = "idle"; tryAct(g, c, "dodge", want); c.stam = Math.max(0, c.stam - 4); ev(g, "roll", { c }); } else c.dur = Math.max(0.62, c.dur - 0.12); }
      /* the last part of getting up is already a step, and a blow asked for now comes the moment you stand */
      c.up = c.state === "floor" && c.t > c.dur * 0.66 ? 1 : 0; if (c.up) { const sp = s.speed * 0.42; c.vx = (want.mx || 0) * sp; c.vz = (want.mz || 0) * sp * 0.7; } return; }
    /* a feint: begin the heavy blow, then change your mind. Whoever has already answered it is left open */
    const tap = want.cancel || (want.block && !c.held); c.held = want.block ? 1 : 0;
    if (tap && c.state === "attack" && c.mv.hv && !c.sp && c.t < c.mv.w * 0.82) {
      c.state = "idle"; c.mv = null; c.combo = 0; c.comboT = 0; if (!s.tech.snake) spend(c, 5); c.sly = 0.9; let fooled = null;
      for (const o of E.foes(g, c)) if (o.ai && o.ctrl !== "human" && !o.beast && Math.abs(o.x - c.x) < s.reach + 70 && (o.ai.resp || o.ai.hold > 0) && g.rnd() > o.ai.p.skill * 0.5) { o.ai.resp = null; o.ai.hold = 0; stagger(g, o, o.st.block > 0.7 ? 0.3 : 0.42, "fooled"); fooled = o; }
      c.stats.feints = (c.stats.feints || 0) + (fooled ? 1 : 0); ev(g, "feint", { c, fooled }); if (fooled) { favor(g, c, 5); granted(g, c, "feint"); }
      return;
    }
    if (canAct(c)) {
      const b = c.buf;
      if (b) {
        const used = tryAct(g, c, b, want);
        if (used) { c.buf = null; c.bufT = 0; return; }
      }
      if (c.state === "attack") return stride(c, want);
      const wasG = c.guard;
      c.guard = want.block && c.stam > 1 && !c.beast && !(c.st.bow && c.buf) ? 1 : 0;
      if (c.guard && !wasG) { habit(c, "guard"); }
      if (c.guard && !wasG) { c.guardT = c.guardCd > 0 ? 9 : 0; c.guardCd = 0.35; }
      const wy = c.way; let sp = s.speed * (c.guard ? wy.guard - 0.06 : 1) * (s.cls === "secutor" ? 1 + 0.13 * Math.min(1, c.chase) : 1) * (c.wounds.legs ? 0.78 : 1) * (c.stam < 10 ? 0.75 : 1) * GL.Six.speed(c) * GL.Feats.speed(c);
      const mx = want.mx || 0, mz = want.mz || 0, l = Math.hypot(mx, mz) || 1;
      if (mx * c.face < 0 && !c.mount) sp *= wy.back; sp *= 1 - 0.08 * wx(g, c, "soft") - 0.1 * wx(g, c, "mud");
      c.vx = (mx / Math.max(1, l)) * sp; c.vz = (mz / Math.max(1, l)) * sp * wy.side;
      c.run = mx * c.face > 0.3 && !c.guard ? c.run + dt : 0;
      const t = c.tgt;
      if (c.mount) { if (Math.abs(c.ux) > 30) c.face = c.ux > 0 ? 1 : -1; else if (mx) c.face = mx > 0 ? 1 : -1; } else if (t && !want.noFace) c.face = t.x >= c.x ? 1 : -1;
    } else if (c.state === "attack") stride(c, want);
  }
  /* some schools keep their feet while the hands are busy: the net fighter leaves as the trident comes home, the spearman edges about behind the point */
  function stride(c, want) {
    const m = c.mv, id = c.st.cls, home = m && c.t > m.w + m.a, k = c.sp || !m || c.beast ? 0 : id === "retiarius" ? (home ? 0.8 : 0) : id === "laquearius" || id === "sagittarius" ? (home ? 0.7 : 0) : id === "eques" ? (c.mount ? 1.9 : home ? 0.4 : 0) : id === "hoplomachus" && !m.hv ? 0.42 : id === "dimachaerus" && home ? 0.5 : 0, wk = !k && m && m.move && !c.sp && !c.beast ? 0.62 : k;
    c.stride = wk && (want.mx || want.mz) ? 1 : 0; if (!c.stride) return; const sp = c.st.speed * wk * (want.mx * c.face < 0 ? c.way.back : 1); c.vx = (want.mx || 0) * sp; c.vz = (want.mz || 0) * sp * c.way.side;
  }
  function tryAct(g, c, b, want) {
    const s = c.st, X = GL.Six;
    if (b === "sig") { if (!c.sig || c.sigCd > 0 || c.stam < 14) return true; const t = c.tgt; if (t) c.face = t.x >= c.x ? 1 : -1; c.sigCd = c.sig.cd * (0.85 + g.rnd() * 0.4); spend(c, 12); c.seq = c.sig.seq; c.seqI = 0; begin(g, c, c.seq[0], true); c.mv.w *= 1.15; c.kindMove = "special"; ev(g, "sign", { c, s: c.sig }); if (g.duo) g.list.forEach((x) => { if (x !== c && x.team === c.team && x.sig && alive(x) && !x.cued) { x.sigCd = Math.min(x.sigCd, 1); x.cued = 1; ev(g, "cue", { c: x }); } }); c.cued = 0; return true; }
    const face = () => { const t = c.tgt; if (t && !(c.mount && (Math.abs(c.ux) > 90 || (t.x - c.x) * c.face > 0))) c.face = t.x >= c.x ? 1 : -1; };
    if (b === "light" || b === "heavy" || b === "dash") {
      const t = c.tgt, gap = t ? Math.abs(t.x - c.x) : 0; X.ready(g, c, gap); const set = c.beast ? M.beast : X.set(c), far = c.mount || s.bow, isH = b === "heavy", i = c.comboT > 0 && !isH ? c.combo % set.light.length : 0, fin = isH && c.comboT > 0 && c.combo >= 2 && !c.beast;
      const near = !c.beast && !far && c.state === "idle" && !isH, slip = near && c.slipT > 0, dash = near && !slip && (b === "dash" || (c.run > 0.22 && gap > s.reach + 24 && gap < s.reach + 170));
      const mv = fin && !c.mount ? MOMENT.fin(set.heavy) : isH ? set.heavy : slip ? MOMENT.slip(s) : dash ? MOMENT.dash(s, gap) : set.light[i], last = !isH && !slip && !dash && i === set.light.length - 1;
      if (c.stam < 3) { ev(g, "tired", { c }); return true; }
      face(); if (!(last && s.tech.tide)) spend(c, s.stCost * mv.s);
      begin(g, c, mv); c.combo = isH ? 0 : slip || dash ? 1 : i + 1; c.comboT = 0.75; c.slipT = 0; c.kindMove = fin ? "fin" : isH ? "heavy" : slip ? "slip" : dash ? "dash" : "light" + i; habit(c, isH ? "heavy" : "light");
      if (last && s.tech.tide) c.mv.push = 95;
      if (isH && (s.mods.heavyArmor || s.tech.step)) c.mv.armor = 1; if (c.wall >= 3) { c.mv.armor = 1; c.mv.d *= 1.2; c.wall = 0; }
      return true;
    }
    if (b === "bash") {
      face();
      if (s.net) {
        if (c.netCd > 0) return true;
        if (c.stam < 8) return true;
        spend(c, 15); begin(g, c, { n: "throw", w: 0.3, a: 0.08, r: 0.4, d: 0, rcAbs: 0, s: 0, p: 0, l: 0, k: "net" }); c.netCd = s.net.cd; c.kindMove = "net";
        return true;
      }
      if (c.stam < 5) return true;
      const own = X.bash(g, c, c.tgt ? Math.abs(c.tgt.x - c.x) : 0); if (own === "done" || own === "none") return true;
      const mv = own || (c.beast ? BASH.beast : s.mv === "fist" ? BASH.fist : BASH[GL.CLASSES[s.cls].bash] || BASH.shield);
      spend(c, 9 * mv.s); habit(c, "bash"); begin(g, c, mv); c.mv.p *= 1 + (s.mods.bash || 0); c.kindMove = "bash";
      return true;
    }
    if (b === "dodge") {
      if (c.stam < 6) { ev(g, "tired", { c }); return true; }
      spend(c, s.dodgeCost * (1 + 0.25 * wx(g, c, "soft") + 0.12 * wx(g, c, "mud"))); habit(c, "dodge");
      c.state = "dodge"; c.t = 0; c.guard = 0; c.mv = null;
      const mx = want.mx || 0, mz = want.mz || 0;
      /* with a wall behind there is only one way to go: past them */ const walled = g.ring ? 0 : c.x < 84 ? -1 : c.x > g.W - 84 ? 1 : 0, dx = mx || mz ? (mx * walled > 0 && Math.abs(mz) < 0.4 ? -mx : mx) : walled === -c.face ? c.face : -c.face, l = Math.hypot(dx, mz) || 1;
      const sl = 1 + 0.35 * wx(g, c, "slick") - 0.12 * wx(g, c, "mud"); c.dvx = (dx / l) * 430 * sl; c.dvz = (mz / l) * 290 * sl; c.dodgeDir = Math.sign(dx * c.face) || (mz ? 0.01 : -1); c.dodged = 0; X.dodge(g, c);
      ev(g, "dodge", { c });
      return true;
    }
    if (b === "feat") { GL.Feats.use(g, c); return true; }
    if (b === "special") {
      if (c.eff) GL.Feats.over(g, c);
      if (c.furor < s.spCost || c.beast) { ev(g, "nofuror", { c }); return true; }
      c.furor -= s.spCost; face();
      c.seq = X.special(g, c); if (c.src && c.src.sig && GL.SIGNS[c.src.sig] && !c.mount && !!GL.SIGNS[c.src.sig].bow === !!s.bow) c.seq = GL.SIGNS[c.src.sig].seq; c.seqI = 0; c.stats.specials++;
      begin(g, c, c.seq[0], true); c.kindMove = "special";
      ev(g, "special", { c }); favor(g, c, 6); granted(g, c, "special");
      return true;
    }
    if (b === "taunt" && s.tech.sand && c.sandCd <= 0 && c.tgt && Math.abs(c.tgt.x - c.x) < 170) { face(); c.sandCd = 11; begin(g, c, MOMENT.sand()); c.kindMove = "sand"; return true; }
    if (b === "taunt") {
      c.state = "taunt"; c.t = 0; c.guard = 0; ev(g, "taunt", { c });
      return true;
    }
    return false;
  }

  /* what bruises and does not cut */
  const SOFT = { bash: 1, punch: 1, net: 1, noose: 1, yank: 1, feat: 1, thorn: 1 };
  function hurt(g, a, d, dmg, info) {
    if (d.mount && a) dmg = GL.Six.share(g, a, d, dmg, info);
    d.hp -= dmg; d.stats.taken += dmg; if (a) a.stats.dealt += dmg; d.low = Math.min(d.low, d.hp / d.st.maxHp);
    d.idleT = 0;
    /* one of a pair is in trouble. The other sees it, and it depends on what is between them */
    if (g.tie && d.team === 0 && a && !d.tied && d.hp < d.st.maxHp * 0.38 && d.hp > 0) { const p = g.list.slice(0, 2).find((q) => q !== d && q.team === 0 && alive(q)); if (p && g.list.indexOf(d) < 2) { d.tied = 1; if (g.tie > 0) { p.rally = g.t + 8; furor(p, 34); p.stam = Math.min(p.capSt, p.stam + 25); if (p.ctrl !== "human") { p.tgt = a; p.tgtT = 4; if (p.ai) p.ai.rage = 5; } } ev(g, g.tie > 0 ? "stand" : "shrug", { c: p, d }); } }
    if (g.cfg.touch) { if (a && !info.block) { a.touches = (a.touches || 0) + (info.heavy || info.crit ? 2 : 1); } if (d.hp < 1) d.hp = 1; } if (g.cfg.soft) d.hp = Math.max(d.hp, d.st.maxHp * 0.3);
    if (a && a.st.mods.drink && dmg > 0 && alive(a)) a.hp = Math.min(a.st.maxHp, a.hp + dmg * 0.1);
    if (d.hp <= 0 && d.st.mods.last && !d.lasted) { d.lasted = 1; d.hp = d.st.maxHp * 0.18; d.stam = Math.max(d.stam, d.capSt * 0.6); d.bleedT = d.cutT = 0; ev(g, "relic", { c: d, t: "Not yet", big: 1 }); favor(g, d, 12); g.slow = Math.max(g.slow, 0.5); if (a) a.kx -= a.face * 220; return; }
    if (g.cfg.first ? d.hp <= d.st.maxHp * g.cfg.first : d.hp <= 0) {
      d.hp = Math.max(0, d.hp); d.state = "down"; d.t = 0; d.guard = 0; d.mv = null; d.seq = null; d.vx = d.vz = 0; d.by = a; d.netT = 0;
      if (d.mount) GL.Six.unhorse(g, d); ev(g, "down", { c: d, by: a, big: info.heavy || info.crit });
      if (a) { favor(g, a, 14); furor(a, 20); }
      g.stop = 0.12; g.slow = Math.max(g.slow, E.foes(g, a || d).length ? 0.3 : 1.1);
    }
  }

  function resolve(g, a, d, mv) {
    if ((d.state === "floor" && !mv.ground) || d.safe > 0 || GL.Feats.incoming(g, a, d, mv)) return;
    if (d.state === "dodge" && d.t < d.st.iframes) {
      if (!d.dodged) { d.dodged = 1; d.stats.dodge++; favor(g, d, 3); granted(g, d, "dodge"); furor(d, 7); ev(g, "evade", { c: d }); d.rip = Math.max(d.rip, 0.7); if (d.st.mods.stride) d.stam = Math.min(d.capSt, d.stam + 14); }
      return;
    }
    const s = a.st, front = d.face * (a.x - d.x) >= -4, dist = Math.abs(a.x - d.x);
    /* steel meets steel: two blows of the same weight cancel out */
    const edge = (m) => (m.k === "slash" || m.k === "thrust" || m.k === "punch") && !m.armor && !m.shot, X = GL.Six;
    if (d.state === "attack" && d.mv && !a.beast && !d.beast && !a.mount && !d.mount && front && edge(mv) && edge(d.mv) && !!mv.hv === !!d.mv.hv && d.t > d.mv.w - 0.07 && d.t < d.mv.w + d.mv.a) {
      const wt = (x) => x.st.attr.tec * x.st.poise * (x.st.block > 0.7 ? 1.5 : x.st.pole ? 0.6 : 1), q = wt(a) > wt(d); [[a, q], [d, !q]].forEach(([x, won]) => { x.stam = Math.max(0, x.stam - 7); favor(g, x, 2.5); stagger(g, x, won ? 0.16 : 0.44, "clash"); });
      a.kx -= a.face * 190; d.kx -= d.face * 190; g.stop = 0.1; ev(g, "clash", { a, d, x: (a.x + d.x) / 2, z: d.z }); return;
    }
    let dmg = s.dmg * mv.d * DMG * (0.92 + g.rnd() * 0.16);
    if (!mv.hv && !a.sp) dmg *= 1 + (s.mods.light || 0); if (mv.hv) dmg *= 1 + (s.mods.heavy || 0); if (a.sp) dmg *= s.spDmg;
    if (s.mods.lowHp && a.hp < s.maxHp * 0.35) dmg *= 1 + s.mods.lowHp;
    if (s.tech.rage && a.hp < s.maxHp * 0.5) dmg *= 1.15; if (a.sly > 0 && mv.k !== "bash") { dmg *= s.tech.snake ? 1.5 : 1.15; a.sly = 0; }
    if (a.wounds.arm) dmg *= 0.88;
    if (a.stam < 6) dmg *= 0.8; dmg *= X.power(g, a, d, mv) * GL.Feats.power(g, a, d, mv);
    if (s.min && dist < s.min && mv.k === "thrust") dmg *= 0.72;
    /* weight behind it, the right part of the weapon, and what each school does best */
    const run = mv.shot ? 0 : clamp(((a.ux - d.ux) * a.face) / 200, -0.4, 1), fl = Bo.feel(a), far = dist / s.reach, off = Bo.off(d, a.face), arms = mv.k !== "bash" && !a.beast;
    dmg *= 1 + run * 0.09; if (arms) dmg *= far >= fl.a && far <= fl.b ? fl.k : 0.95;
    let poise = mv.p * s.poise * (1 + Math.max(0, run) * 0.3 + off * 0.35) * X.steady(d) * GL.Feats.steady(d, mv); const shove = 1 + Math.max(0, run) * 0.5 + off * 0.3;
    const set = s.cls === "hoplomachus" && mv.k === "thrust" && d.ux * a.face < -80 && front, flank = s.cls === "thraex" && arms && a.angT > 0 && !a.sp;
    if (a.flow && arms) dmg *= 1 + 0.045 * a.flow;
    if (set) { dmg *= 1.14; poise *= 1.4; ev(g, "knack", { c: a, k: "set" }); }
    const px = (a.x + d.x) / 2 + a.face * 12, info = { a, d, mv, x: px, z: d.z, heavy: !!mv.hv || a.sp };

    if (d.guard && front && !mv.unblock) {
      /* parry: the shield came up just as the blow landed */
      if (d.guardT < d.st.parry * (d.face === g.sun ? 1 - 0.3 * wx(g, d, "sun") : 1) && mv.k !== "bash") {
        d.stats.parry++; d.rip = 1.15; d.stam = Math.min(d.capSt, d.stam + 12);
        favor(g, d, 8); granted(g, d, "parry"); furor(d, 16); d.poise = d.st.poiseMax;
        if (mv.shot) void 0; else if (!a.mv?.armor) { stagger(g, a, (mv.hv ? 0.85 : 0.62) + (d.st.mods.dazzle ? 0.4 : 0), "parry"); if (d.st.mods.dazzle) ev(g, "relic", { c: a, t: "Dazzled" }); } else a.stam = Math.max(0, a.stam - 14);
        g.stop = 0.09; ev(g, "parry", info);
        return;
      }
      if (mv.breaks) {
        stagger(g, d, 0.72 + (a.st.mods.bash || 0) * 0.4, "break"); d.stam = Math.max(0, d.stam - 14); d.kx += a.face * (mv.pull ? -mv.pull : mv.push || 60) * 4; X.landed(g, a, d, mv);
        hurt(g, a, d, dmg * 0.5, info); favor(g, a, 5); granted(g, a, "brk"); furor(a, 8); g.stop = 0.07; ev(g, "break", info);
        return;
      }
      if (flank) ev(g, "knack", { c: a, k: "side" });
      const bl = X.block(d), thru = (1 - bl) + Math.max(s.hook, mv.over ? 0.8 : 0) * bl * (flank ? 0.86 : 0.62), drain = (dmg * 0.62 + poise * 0.3) * d.st.stab * (1 + s.crush);
      d.stam -= drain; d.capSt = Math.max(d.st.maxSt * 0.5, d.capSt - drain * 0.05); X.stopped(g, a, d, mv); GL.Feats.stopped(g, a, d, mv); d.idleT = 0; d.stats.block++; if (d.st.tech.wall) d.wall = (d.wall || 0) + 1; furor(d, 3); furor(a, 2);
      const chip = dmg * thru * (1 - d.st.prot.arm * 0.4);
      d.kx += (a.face * ((mv.hv ? 150 : 56) + (s.pole ? 70 : 0)) * shove) / Math.sqrt(d.mass); if (!mv.shot) a.kx -= a.face * (24 + 26 * d.st.block);
      Bo.push(d, a.face * (mv.hv ? 0.75 : 0.3) * shove); if (!mv.shot) Bo.push(a, -a.face * d.st.block * (mv.hv ? 0.5 : 0.22)); if (d.st.cls === "murmillo") d.ansT = 0.9;
      /* a big shield sends the blade back where it came from */
      if (d.st.block > 0.8 && !mv.armor && !mv.shot && a.state === "attack" && !GL.CLUB[s.mv] && !a.seq) a.mv.r *= 1.14;
      if (d.stam <= 0) { d.stam = 0; stagger(g, d, 1.15, "exhaust"); hurt(g, a, d, chip, { ...info, block: 1 }); favor(g, a, 6); ev(g, "break", info); g.stop = 0.08; } else {
        if (chip > 0.5) hurt(g, a, d, chip, { ...info, block: 1 });
        ev(g, "block", { ...info, dmg: chip });
      }
      varied(g, a, 0.5); if (d.st.mods.thorns && !a.beast && alive(a) && alive(d)) hurt(g, d, a, Math.max(0, Math.min(dmg * 0.22, a.st.maxHp * 0.05, a.hp - 1)), { ...info, a: d, d: a, block: 1 });
      return;
    }
    /* clean hit */
    const r = g.rnd(), low = mv.n === "kick" || mv.low || mv.nail, z = low ? "legs" : mv.k === "punch" ? (r < 0.74 ? mv.z : r < 0.86 ? "arm" : mv.z === "head" ? "torso" : "head") : mv.k === "slash" ? (r < 0.26 ? "head" : r < 0.52 ? "arm" : r < 0.84 ? "torso" : "legs") : r < 0.16 ? "head" : r < 0.36 ? "arm" : r < 0.8 ? "torso" : "legs";
    const open = d.state === "stagger" || d.state === "netted" || d.state === "taunt" || !front;
    let crit = g.rnd() < s.crit + (open ? 0.14 : 0) + (mv.slip ? 0.15 : 0) || (mv.slip && s.tech.hare); let kd = mv.kd;
    if (a.rip > 0 && mv.k !== "bash") { dmg *= 1.35 + (s.mods.riposte || 0); a.rip = 0; info.rip = 1; if (s.tech.mirror) { kd = 1; poise += 99; } }
    if (s.mods.clock && mv.k !== "bash" && (a.clock = (a.clock || 0) + 1) % 5 === 0) { crit = true; ev(g, "relic", { c: a, t: "Five" }); }
    if (s.mods.opener && !a.opened && mv.k !== "bash") { a.opened = 1; dmg *= 1.6; ev(g, "relic", { c: a, t: "Ember" }); } if (s.mods.verdict && d.hp < d.st.maxHp * 0.3) dmg *= 1.35;
    if (a.rally > g.t) dmg *= 1.22; if (g.cond === "mist" && mv.dash) { dmg *= 1 + (d.prep ? 0.16 : 0.33); info.mist = 1; } if (g.cond === "wind" && g.gust && g.gust === a.face) dmg *= 1.12;
    if (open) dmg *= 1.15;
    if (z === "head") dmg *= 1.25;
    if (crit) dmg *= s.critDmg;
    if (d.state === "attack" && d.mv && d.mv.dash && d.mv.armor && front) dmg *= 0.55;
    const pr = mv.pierceAll ? 0 : d.st.prot[z] * (1 - s.pierce);
    dmg *= 1 - pr;
    if (d.state === "attack" && d.mv && d.t < d.mv.w && !d.mv.armor && mv.p >= 9) { poise += 14; info.counter = 1; }
    a.stats.hits++; a.used[a.kindMove] = 1; if (crit) a.stats.crit++; a.stats.big = Math.max(a.stats.big, dmg);
    info.dmg = dmg; info.crit = crit; info.zone = z; info.metal = pr > 0.3;
    hurt(g, a, d, dmg, info);
    varied(g, a, crit ? 6 : mv.hv ? 5 : 2.4); furor(a, 6 + (mv.hv ? 5 : 0)); furor(d, dmg * 0.22);
    d.kx += a.face * (mv.pull ? -mv.pull * 1.4 : mv.push || (mv.hv ? 60 : 24) + (s.pole ? 38 : 0)) * 3.2 * shove / d.wt / Math.sqrt(d.mass) * (d.st.cls === "crupellarius" && !mv.hv && !crit ? 0.4 : 1); Bo.push(d, a.face * (mv.hv || crit ? 1.05 : 0.45) * shove);
    if (s.cls === "dimachaerus" && arms) { a.flow = Math.min(3, a.flow + 1); a.flowT = 1.7; if (a.flow === 3 && !a.full) { a.full = 1; ev(g, "knack", { c: a, k: "flow" }); } } if (d.flow && dmg > 3) { d.flow = 0; d.full = 0; }
    /* a back against the wall gives nothing, so the push comes home */ if (a.st.mv !== "beast" && !mv.shot && (d.x < 58 || d.x > g.W - 58)) a.kx -= a.face * 150;
    info.off = off; ev(g, "hit", info); if (Bo.wall(g, a, d)) ev(g, "room", { c: d, a }); if (mv.hv) granted(g, a, "heavy"); if (mv.dash) granted(g, a, "dash");
    if (mv.fin && s.tech.imperial) a.stam = Math.min(a.capSt, a.stam + 30);
    g.stop = Math.max(g.stop, crit || mv.hv ? 0.085 : 0.045);
    if (!alive(d)) return;
    /* wounds and bleeding */
    const res = 1 - (d.st.mods.woundRes || 0);
    if (!g.cfg.blunt && !d.beast && dmg > d.st.maxHp * 0.13 && !d.wounds[z] && g.rnd() < 0.3 * res) { d.wounds[z] = 1; ev(g, "wound", { c: d, zone: z }); if (z === "head") stagger(g, d, 0.8, "head"); }
    if (!g.cfg.blunt && (mv.bleed || g.rnd() < s.bleed * res)) { d.bleedT = 5; d.bleedD = Math.max(d.bleedD, s.dmg * (s.cls === "thraex" ? 0.2 : 0.16)); ev(g, "bleed", { c: d }); }
    /* every weapon draws a little blood when it lands clean: a small cut that closes by itself. It never adds to a deep wound, and nobody opens those like the thraex */
    else if (!g.cfg.blunt && !a.beast && dmg > 1 && !SOFT[mv.k]) { d.cutT = 2.5; d.cutD = Math.max(d.cutD, s.dmg * 0.045 * res); }
    X.landed(g, a, d, mv); GL.Feats.landed(g, a, d, mv); if (d.state === "netted" || mv.n === "tread") return;
    if (d.why === "lock" && d.state === "stagger" && d.t === 0) return;
    if (!(d.mv && d.mv.armor && d.state === "attack")) {
      d.poise -= poise;
      if (d.poise <= 0 && kd && !d.beast) { floor(g, d, a); if (mv.fin) granted(g, a, "fin"); }
      else if (d.poise <= 0) { stagger(g, d, mv.hv ? 0.75 : 0.55, "poise"); ev(g, "stagger", { c: d }); }
      else if (info.counter && (mv.hv || !((d.st.cls === "crupellarius" && d.mv && d.mv.hv) || (d.st.cls === "secutor" && d.chase > 0.7)))) stagger(g, d, 0.34, "counter");
      else if (d.state === "idle") { d.flinch = 0.16; }
    }
  }
  /* The crowd tires of the same trick */
  function varied(g, a, v) {
    const rep = a.lastMoves.filter((m) => m === a.kindMove).length;
    a.lastMoves.push(a.kindMove); if (a.lastMoves.length > 5) a.lastMoves.shift();
    favor(g, a, v * (rep >= 3 ? 0.3 : rep === 2 ? 0.7 : 1.15));
  }

  /* wind, sun and the voices from the stands */
  function weather(g, dt) {
    if (g.cond === "wind") { g.gustT -= dt; if (g.gustT <= 0) { if (g.gust) { g.gust = 0; g.gustT = 5 + g.rnd() * 4; } else { g.gust = g.rnd() < 0.5 ? 1 : -1; g.gustT = 1.3; ev(g, "gust", { dir: g.gust }); } } }
    if (!g.cfg.wish) return; const h = g.list[0]; if (!alive(h)) return;
    if (g.wish) { g.wish.t -= dt; if (g.wish.t <= 0) { g.wish = null; g.wishT = 11 + g.rnd() * 8; ev(g, "ungranted", {}); } return; }
    g.wishT -= dt; if (g.wishT > 0) return;
    const f = h.tgt, ok = Object.keys(GL.WISHES).filter((k) => k !== g.lastWish && (k === "special" ? h.furor > 40 : k === "brk" ? !h.st.net && f && !f.beast && f.st.block > 0.4 : k === "fin" || k === "feint" || k === "parry" ? f && !f.beast : k === "taunt" ? !h.st.tech.sand : true));
    const k = ok[Math.floor(g.rnd() * ok.length)]; g.lastWish = k; g.wish = { k, t: 13, max: 13 }; ev(g, "wish", { k });
  }
  E.step = (g, dt, input) => {
    if (g.stop > 0) { g.stop -= dt; return; }
    g.t += dt; GL.Six.world(g, dt); GL.Feats.world(g, dt);
    if (g.intro > 0) { g.intro -= dt; if (g.intro <= 0) ev(g, "begin", {}); return; }
    g.excite = Math.max(0.12, g.excite - dt * 0.035); weather(g, dt);
    for (const c of g.list) {
      c.t += dt; c.tgtT = (c.tgtT || 0) - dt;
      if (!alive(c)) { c.downT += dt; continue; }
      if (!c.tgt || !alive(c.tgt) || c.tgtT <= 0) { c.tgt = pickTarget(g, c); c.tgtT = 0.6; }
      const s = c.st;
      c.guardT += dt; c.guardCd = Math.max(0, (c.guardCd || 0) - dt); c.rip = Math.max(0, c.rip - dt); c.netCd = Math.max(0, c.netCd - dt); c.comboT = Math.max(0, c.comboT - dt); c.flinch = Math.max(0, (c.flinch || 0) - dt); c.idleT += dt; c.slipT = Math.max(0, c.slipT - dt); c.sly = Math.max(0, c.sly - dt); c.sandCd = Math.max(0, c.sandCd - dt); c.safe = Math.max(0, c.safe - dt); c.sigCd -= dt;
      c.poise = Math.min(s.poiseMax, c.poise + dt * s.poiseMax * 0.16); GL.Six.tick(g, c, dt); GL.Feats.tick(g, c, dt);
      const rg = s.regen * (c.guard ? 0.3 : c.state === "attack" ? 0.25 : c.idleT > 0.7 ? 1.25 : 0.8) * (c.wounds.head ? 0.85 : 1) * (1 - 0.16 * wx(g, c, "heat")) * (g.cond === "cold" ? (g.t < (c.prep ? 9 : 18) ? 0.76 : 1.12) : 1);
      c.stam = Math.min(c.capSt, c.stam + rg * dt);
      if (c.bleedT > 0) { c.bleedT -= dt; hurt(g, null, c, c.bleedD * dt, {}); if (!alive(c)) { c.by = pickTarget(g, c); continue; } }
      else if (c.cutT > 0) { hurt(g, null, c, c.cutD * dt, {}); if (!alive(c)) { c.by = pickTarget(g, c); continue; } }
      c.cutT = Math.max(0, c.cutT - dt); if (c.cutT <= 0) c.cutD = 0; if (c.bleedT <= 0) c.bleedD = 0; if (c.st.mods.spring && c.favor > 60 && alive(c)) c.hp = Math.min(c.st.maxHp, c.hp + c.st.maxHp * 0.006 * dt);
      const human = c.ctrl === "human", want = human ? input || {} : GL.AI.think(g, c, dt);
      c.vx = c.vz = 0; c.moving = 0; c.up = 0; c.stride = 0;
      const f0 = c.face; act(g, c, want, dt); if (c.lost > 0 && c.state !== "dodge") c.face = f0;
      if (human && c.idleT > 4 && g.t > 8) favor(g, c, -dt * 3);
      switch (c.state) {
        case "attack": {
          const m = c.mv; if (c.t >= m.w && !m.sw) { m.sw = 1; Bo.swing(c, m); } const lung = c.t > m.w * 0.55 && c.t < m.w + m.a;
          if (lung && m.l) { const t = c.tgt, gap = t ? Math.abs(t.x - c.x) : 999; if (m.l && (gap > 42 || m.push || c.mount)) c.vx = c.face * (m.l / (m.w * 0.45 + m.a)); if (t && Math.abs(t.z - c.z) > 6) c.vz = Math.sign(t.z - c.z) * (c.sp ? 90 : 46); }
          if (m.hop) c.y = Math.sin(clamp(c.t / (m.w + m.a), 0, 1) * Math.PI) * 46;
          if (c.t >= m.w + (m.d && !m.aoe ? m.a * 0.18 : 0) && c.t < m.w + m.a) {
            if (GL.Feats.active(g, c, m) || GL.Six.active(g, c, m)) void 0; else if (m.k === "sand") { if (!m.done) { m.done = 1; const o = c.tgt; ev(g, "sand", { c }); if (o && alive(o) && !o.beast && o.state !== "dodge" && o.state !== "floor" && Math.abs(o.x - c.x) < 185 && Math.abs(o.z - c.z) < 60) { stagger(g, o, 0.95, "blind"); ev(g, "blind", { c: o }); favor(g, c, -2); } } } else if (m.k === "net") { if (!m.done) { m.done = 1; const t = c.tgt; g.shots.push({ x: c.x + c.face * 40, z: c.z, face: c.face, t: 0, a: c, vz: t ? clamp((t.z - c.z) / 0.42, -160, 160) : 0 }); ev(g, "throw", { c }); } } else {
              const rc = (m.rcAbs || s.reach * m.rc) * Bo.sweep(m, (c.t - m.w) / m.a);
              for (const o of g.list) {
                if (o.team === c.team || !alive(o) || c.hits.has(o)) continue;
                const dx = (o.x - c.x) * c.face, ok = m.aoe ? Math.abs(dx) < rc + 16 : dx > -12 && dx < rc + 16;
                if (ok && Math.abs(o.z - c.z) < (m.k === "slash" ? 40 : 30) + (m.aoe ? 20 : 0)) { c.hits.add(o); resolve(g, c, o, m); if (c.state !== "attack") break; }
              }
            }
          }
          if (c.state === "attack" && c.t >= m.w + m.a + m.r) {
            c.y = 0;
            if (!c.hits.size && m.hv && g.cond === "slick" && !m.slid) { m.slid = 1; m.r += c.prep ? 0.14 : 0.3; break; }
            if (!c.hits.size && (m.k === "slash" || m.k === "thrust" || m.k === "bash" || m.k === "punch")) { ev(g, "miss", { c }); c.flow = 0; c.full = 0; if (c.ctrl === "human") favor(g, c, -0.8); }
            if (c.seq && c.seqI < c.seq.length - 1) { c.seqI++; const t = c.tgt; if (t && c.seq[c.seqI].n !== "spin") c.face = t.x >= c.x ? 1 : -1; begin(g, c, c.seq[c.seqI], true); } else { c.state = "idle"; c.mv = null; c.seq = null; c.sp = false; }
          }
          break;
        }
        case "dodge": { const k = clamp(1 - c.t / 0.34, 0, 1); c.vx = c.dvx * k * 1.35; c.vz = c.dvz * k * 1.35; if (c.t > 0.36) { c.state = "idle"; c.slipT = 0.3; } break; }
        case "floor": if (c.t > c.dur) { c.state = "idle"; c.safe = 0.5; c.flinch = 0; ev(g, "rise", { c }); /* room to stand up in, and never with a back to the wall */ if (!g.ring) { const w = c.x < 100 ? 1 : c.x > g.W - 100 ? -1 : 0; if (w) c.kx += w * 260; for (const o of E.foes(g, c)) if (o.state === "idle" && Math.abs(o.x - c.x) < 76 && Math.abs(o.z - c.z) < 40) o.kx += (w || Math.sign(o.x - c.x) || 1) * 230; } } break;
        case "stagger": if (c.t > c.dur) c.state = "idle"; break;
        case "taunt":
          if (c.t > (s.cls === "provocator" ? 0.62 : 0.95)) { c.state = "idle"; GL.Six.taunted(g, c); granted(g, c, "taunt"); favor(g, c, (E.foes(g, c).some((o) => o.state === "floor") ? 12 : 7) * (1 + (s.mods.taunt || 0))); furor(c, 12 * (1 + (s.mods.taunt || 0))); E.foes(g, c).forEach((o) => { if (o.ai) o.ai.rage = 3 + (s.mods.taunt || 0) * 3; }); ev(g, "taunted", { c }); }
          break;
        case "netted": c.netT -= dt; if (c.netT <= 0) { c.state = "idle"; ev(g, "free", { c }); } break;
      }
      if (c.state !== "attack") c.y = 0; GL.Feats.after(g, c, dt);
      /* the blade has gone by and met nothing: the body follows it. An iron club shakes the ground anyway */
      if (c.state === "attack" && c.mv.sw === 1 && c.t >= c.mv.w + c.mv.a) { c.mv.sw = 2; if (!c.hits.size && !(c.mv.k in GL.Six.FLY) && c.mv.k !== "feat") { Bo.whiff(c, c.mv); if (s.cls === "crupellarius" && c.mv.hv) { ev(g, "thud", { c }); for (const o of E.foes(g, c)) if (Math.abs(o.x - c.x) < 170 && Math.abs(o.z - c.z) < 70 && o.state !== "floor" && o.state !== "dodge") { o.poise = Math.max(1, o.poise - 8); Bo.push(o, Math.sign(o.x - c.x) * 0.8); if (o.state === "idle") o.ux *= 0.2; } } } }
      Bo.tick(c, dt); Bo.feet(c, dt, wx(g, c, "slick")); c.moving = (c.state === "idle" || c.up) && Math.hypot(c.vx, c.vz) > 14 ? 1 : 0;
      /* roses and wine from the front rows */
      if (c.favor > 88 && !c.gift && !c.beast) { c.gift = 1; c.stam = c.capSt = Math.max(c.capSt, s.maxSt * 0.9); c.hp = Math.min(s.maxHp, c.hp + s.maxHp * 0.06); ev(g, "gift", { c }); g.excite = 1; }
      if (g.gust && c.state !== "floor") c.kx += g.gust * 260 * dt;
      /* badly hurt, a hard fighter finds one last breath */
      if (c.ctrl === "ai" && !c.wind && !c.beast && c.hp < s.maxHp * 0.3 && s.lvl >= 6) { c.wind = 1; if ((c.src && c.src.famous) || g.rnd() < 0.45) { c.stam = c.capSt = Math.max(c.capSt, s.maxSt * 0.85); GL.AI.plan(g, c, "last"); ev(g, "wind", { c }); } }
      c.kx *= Math.pow(0.002, dt);
      if (g.ring) { /* on the bridge your own feet stop at the edge. Somebody else's shield does not care */ const [l, h] = g.ring, nx = c.x + c.vx * dt; c.x = (c.vx < 0 ? Math.max(Math.min(c.x, l + 16), nx) : Math.min(Math.max(c.x, h - 16), nx)) + c.kx * 1.12 * dt; c.z = clamp(c.z + c.vz * dt, 58, 152); if ((c.x < l - 4 || c.x > h + 4) && !c.teeter && c.hp > c.st.maxHp * 0.3 && alive(c)) { /* once, with strength left, you catch yourself on the last plank */ c.teeter = 1; c.x = c.x < l ? l + 4 : h - 4; c.kx = 0; c.vx = 0; c.mv = c.seq = null; c.state = "stagger"; c.t = 0; c.dur = 0.55; c.why = "edge"; c.safe = 0.9; ev(g, "teeter", { c }); } if (c.x < l - 4 || c.x > h + 4) { c.state = "down"; c.t = 0; c.out = c.x < l ? -1 : 1; c.guard = 0; c.mv = c.seq = null; c.vx = c.vz = c.kx = 0; c.by = c.tgt; ev(g, "ringout", { c, by: c.tgt }); if (c.tgt) favor(g, c.tgt, 16); g.slow = Math.max(g.slow, 0.6); continue; } } else { c.x += (c.vx + c.kx) * dt; c.z += c.vz * dt; }
      c.walk += (c.vx * c.face + Math.abs(c.vz)) * dt;
      c.x = clamp(c.x, 50, g.W - 50); c.z = clamp(c.z, 10, g.D - 10);
    }
    /* bodies do not overlap */
    for (let i = 0; i < g.list.length; i++) for (let j = i + 1; j < g.list.length; j++) {
      const a = g.list[i], b = g.list[j];
      if (!alive(a) || !alive(b) || (a.state === "dodge" && a.team !== b.team) || (b.state === "dodge" && a.team !== b.team) || GL.Feats.ghost(a) || GL.Feats.ghost(b) || a.toss || b.toss || a.state === "floor" || b.state === "floor") continue;
      const dx = b.x - a.x, dz = b.z - a.z; if ((a.mount || b.mount) && Math.abs(dx) < 62 && Math.abs(dz) < 26 && GL.Six.ride(g, a, b)) continue;
      if (Math.abs(dx) < 42 && Math.abs(dz) < 24) { const p = (42 - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1); Bo.meet(g, a, b, dx, Math.abs(p), ev); if (a.team === b.team) { a.z -= Math.sign(dz || 1) * 2; b.z += Math.sign(dz || 1) * 2; } }
    }
    for (const n of g.shots) {
      if (GL.Six.shot(g, n, dt)) continue; n.t += dt; n.x += (n.face * 560 + g.gust * 150) * dt; n.z += n.vz * dt;
      if (n.done || n.t > 0.55) { n.dead = 1; continue; }
      for (const o of g.list) if (o.team !== n.a.team && alive(o) && o.state !== "floor" && Math.abs(o.x - n.x) < 34 && Math.abs(o.z - n.z) < 36) {
        if (o.state === "dodge" && o.t < o.st.iframes + 0.08) { ev(g, "evade", { c: o }); favor(g, o, 5); n.done = 1; n.dead = 1; break; } if (GL.Feats.deflect(g, o, n)) { n.dead = 1; break; }
        const held = o.guard && g.rnd() < 0.3, T = n.a.st.net.t * (1 - o.st.netRes) * (held ? 0.4 : 1) * (o.beast ? 1.3 : 1);
        o.state = "netted"; o.t = 0; o.netT = T; o.netMax = T; o.guard = 0; o.mv = null; o.seq = null; o.y = 0;
        favor(g, n.a, 9); furor(n.a, 12); ev(g, "netted", { c: o, by: n.a }); n.dead = 1; break;
      }
    }
    if (g.shots.length) g.shots = g.shots.filter((n) => !n.dead);
    settle(g);
  };
  function pickTarget(g, c) {
    let best = null, bs = 1e9;
    for (const o of g.list) {
      if (o.team === c.team || !alive(o)) continue;
      const crowd = g.list.filter((q) => q !== c && (g.cfg.ffa || q.team === c.team) && q.tgt === o && alive(q)).length;
      const s = Math.abs(o.x - c.x) + Math.abs(o.z - c.z) * 1.6 + (c.ctrl === "human" ? 0 : crowd * 90) - (o === c.tgt ? 60 : 0) - (o.state === "netted" ? 80 : 0);
      if (s < bs) { bs = s; best = o; }
    }
    return best;
  }
  function settle(g) {
    if (g.over) return;
    const teams = [0, 1].map((t) => g.list.filter((c) => (c.team ? 1 : 0) === t && alive(c))); /* in a fight of four every other team is against you, and against one another */
    if (!teams[1].length && g.waves.length && teams[0].length) {
      const w = g.waves.shift(); g.wave++;
      w.forEach((s) => E.add(g, { ...s, team: 1, late: 1 })); ev(g, "wave", { n2: g.wave });
      return;
    }
    if (g.cfg.touch) {
      const pts = [0, 1].map((t) => g.list.filter((c) => c.team === t).reduce((n, c) => n + (c.touches || 0), 0)); g.pts = pts;
      if (pts[0] >= g.cfg.touch || pts[1] >= g.cfg.touch || g.t > g.limit) return end(g, pts[0] >= pts[1] ? 0 : 1);
    }
    if (!teams[0].length) return end(g, 1);
    if (!teams[1].length) return end(g, 0);
    if (g.t > g.limit) { const h = teams.map((l) => l.reduce((n, c) => n + c.hp / c.st.maxHp, 0) / l.length); end(g, h[0] >= h[1] ? 0 : 1, true); }
  }
  function end(g, w, time) { g.over = true; g.winner = w; g.byTime = !!time; ev(g, "end", { w }); }

  E.kit = { ev, stagger, favor, furor, spend, resolve, begin, floor, alive };
  /* run to the end without a screen */
  E.auto = (cfg) => {
    const g = E.create({ ...cfg, intro: 0 });
    g.list.forEach((c) => { c.ctrl = "ai"; });
    let n = 0;
    while (!g.over && n++ < 60 * 300) { E.step(g, 1 / 30); g.ev.length = 0; }
    return g;
  };
})(globalThis.GL);
