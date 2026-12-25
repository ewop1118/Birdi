/* Gladiator · combat/wild.js: how animals fight. Not one of them does what another does: wolves take turns, a boar cannot turn round, a lion waits, a leopard
   does not stay, a bear stands up before it means it, and a bull goes where it is pointed, wall or no wall. */
(function (GL) {
  "use strict";
  const { clamp } = GL.U, W = (GL.Wild = {}), kit = () => GL.Engine.kit, live = (c) => GL.Engine.alive(c);
  const m = (n, w, a, r, d, rc, s, p, l, o) => ({ n, w, a, r, d, rc, s, p, l, k: "slash", ...o }), HV = { hv: 1 };

  GL.BEASTS = {
    wolf: { id: "wolf", name: "Wolf", hp: 60, dmg: 12, spd: 1.2, move: 235, reach: 72, poise: 18, cry: "snarl", of: "Apennine wolf", how: "They take turns, and one of them is always behind you. Turn round." },
    boar: { id: "boar", name: "Boar", hp: 150, dmg: 18.5, spd: 0.95, move: 200, reach: 74, poise: 46, cry: "squeal", of: "Umbrian boar", how: "It runs straight. Let it go by, and hit what comes after the tusks." },
    lion: { id: "lion", name: "Lion", hp: 225, dmg: 24.5, spd: 1, move: 225, reach: 92, poise: 52, cry: "roar", of: "Gaetulian lion", how: "It waits longer than you can. When it goes flat, it is about to jump." },
    bear: { id: "bear", name: "Bear", hp: 265, dmg: 24, spd: 0.85, move: 150, reach: 94, poise: 92, cry: "bellow", of: "Lucanian bear", how: "When it stands up, do not hold a shield under it. Get out from under it." },
    leopard: { id: "leopard", name: "Leopard", hp: 150, dmg: 20, spd: 1.2, move: 265, reach: 80, poise: 26, cry: "yowl", of: "African leopard", how: "In, twice, and gone again. Hit it while it is leaving." },
    bull: { id: "bull", name: "Bull", hp: 270, dmg: 27, spd: 0.85, move: 185, reach: 94, poise: 96, cry: "snort", of: "Bull from the Camargue", how: "It scrapes the sand before it runs. Stand near the wall, and then do not." },
  };
  GL.beast = (id, lvl, name, k = 1) => ({ ...GL.BEASTS[id], lvl, name: name || GL.BEASTS[id].name, hp: GL.BEASTS[id].hp * k, dmg: GL.BEASTS[id].dmg * k });
  W.MASS = { wolf: 0.56, leopard: 0.72, boar: 1.04, lion: 1.1, bear: 1.8, bull: 2 };
  /* a whole hunt at once. The big ones do not get a full share each when there are two */
  W.herd = (list, lvl, seed = 0) => { const nm = W.names(list, seed), big = list.filter((x) => x !== "wolf").length; return list.map((x, i) => GL.beast(x, lvl, nm[i], x === "wolf" ? 1 : big > 1 ? (lvl > 15 ? 0.78 : 0.94) : list.length > 1 ? 0.88 : 1)); };
  const TEETH = { wolf: 0.045, boar: 0.1, leopard: 0.14, lion: 0.16, bear: 0.17, bull: 0.18 };
  W.odds = (list) => clamp(1 - list.reduce((n, x) => n + TEETH[x], 0) * (1 + (list.length - 1) * 0.16), 0.4, 0.95);
  /* the arena gave its animals names, and the names were as good as those of the people */
  W.NAMES = { wolf: ["Lupa", "Cinis", "Umbra", "Fames", "Vigil", "Nix"], boar: ["Porcellus", "Tempestas", "Aper Magnus", "Glans", "Furor", "Sus Minor"], lion: ["Cerberus", "Aureolus", "Africanus", "Imperator", "Barbatus", "Dominus"], bear: ["Innocentia", "Mica Aurea", "Simplicius", "Gloriosus", "Braciatus", "Nilus"], leopard: ["Crispinus", "Luxurius", "Victor", "Romanus", "Macula", "Velox"], bull: ["Caligo", "Taurus Felix", "Mons", "Fulmen", "Ater", "Gravis"] };
  W.names = (list, seed) => list.map((k, i) => W.NAMES[k][(Math.abs(Math.round(seed)) * 7 + k.length + list.slice(0, i).filter((x) => x === k).length) % 6]);

  /* w before, a during, r after. charge: runs until something stops it. air: how high it jumps */
  const SET = {
    wolf: { light: [m("snap", 0.28, 0.1, 0.36, 0.85, 1, 0.8, 9, 44), m("worry", 0.2, 0.14, 0.46, 1.15, 1, 1, 14, 30, { low: 1 })], heavy: m("pounce", 0.5, 0.28, 0.62, 1.55, 1.05, 2, 34, 190, { ...HV, air: 30 }) },
    boar: { light: [m("rip", 0.3, 0.12, 0.42, 1.05, 1, 1, 20, 40, { low: 1 })], heavy: m("charge", 0.62, 0.78, 0.66, 1.7, 0.86, 2, 48, 470, { ...HV, charge: 1, push: 90, low: 1, armor: 1 }) },
    lion: { light: [m("swipe", 0.32, 0.12, 0.3, 0.95, 1, 1, 18, 36), m("swipe2", 0.22, 0.12, 0.34, 0.95, 1, 1, 16, 30), m("snap", 0.26, 0.12, 0.52, 1.3, 1, 1.2, 20, 44)], heavy: m("pounce", 0.62, 0.32, 0.78, 1.85, 1.05, 2, 60, 230, { ...HV, air: 44, kd: 1 }) },
    leopard: { light: [m("swipe", 0.2, 0.09, 0.2, 0.8, 1, 0.7, 9, 40), m("swipe2", 0.15, 0.09, 0.34, 0.9, 1, 0.8, 11, 34)], heavy: m("pounce", 0.44, 0.32, 0.6, 1.6, 1.05, 1.8, 32, 290, { ...HV, air: 52 }) },
    bear: { light: [m("swipe", 0.4, 0.14, 0.34, 1, 1, 1, 24, 40), m("swipe2", 0.3, 0.14, 0.46, 1.1, 1, 1.1, 26, 36)], heavy: m("slam", 0.95, 0.2, 0.86, 2.1, 1, 2, 80, 70, { ...HV, breaks: 1, armor: 1, kd: 1 }) },
    bull: { light: [m("gore", 0.32, 0.13, 0.5, 1.05, 1, 1.1, 28, 44, { push: 130 })], heavy: m("charge", 0.86, 0.95, 0.7, 1.9, 0.86, 2, 84, 590, { ...HV, charge: 1, push: 170, breaks: 1, armor: 1, kd: 1 }) },
  };
  W.SET = SET; W.set = (c) => SET[c.beast] || SET.wolf;
  W.call = (c) => ({ n: c.beast === "wolf" ? "howl" : "roar", w: 0.34, a: 0.7, r: 0.4, d: 0, rcAbs: 0, s: 0, p: 0, l: 0, k: "roar", armor: 1 });

  const pack = (g, c) => g.list.filter((o) => o.team === c.team && o.beast && live(o)), low = (c) => c.hp / c.st.maxHp;
  /* the voice reaches further than the claws */
  W.active = (g, c, mv) => {
    if (mv.k !== "roar") return false; if (mv.done) return true; mv.done = 1; kit().ev(g, "roar", { c });
    if (c.beast === "wolf") { for (const o of pack(g, c)) { o.ai.cd = Math.min(o.ai.cd, 0.3); o.stam = o.capSt; } return true; }
    for (const o of GL.Engine.foes(g, c)) if (Math.abs(o.x - c.x) < 330) { o.stam = Math.max(0, o.stam - (o.guard ? 8 : 18)); if (o.state === "idle") { o.ux *= 0.2; o.flinch = 0.2; } }
    c.poise = c.st.poiseMax; g.excite = 1; return true;
  };
  W.after = (g, c) => {
    const mv = c.mv; if (c.state !== "attack" || !mv) return; if (mv.air) c.y = Math.sin(clamp((c.t - mv.w * 0.55) / (mv.w * 0.45 + mv.a), 0, 1) * Math.PI) * mv.air;
    if (!mv.charge || c.t < mv.w * 0.6 || c.t > mv.w + mv.a) return;
    /* the wall does not step aside */
    if ((c.x < 66 && c.face < 0) || (c.x > g.W - 66 && c.face > 0)) { const big = c.beast === "bull"; c.kx = -c.face * 190; kit().stagger(g, c, big ? 1.9 : 1.5, "wall"); c.hp = Math.max(1, c.hp - c.st.maxHp * 0.05); c.ai.cd = 1.2; kit().ev(g, "crash", { c }); for (const o of GL.Engine.foes(g, c)) kit().favor(g, o, 9); }
  };

  /* ---- what goes on behind the eyes. a.st: what it is doing now, a.cd: until it bites again ---- */
  const go = (w, c, g, x, z, k = 1) => { const dx = x - c.x, dz = z - c.z; w.mx = Math.abs(dx) > 12 ? Math.sign(dx) * k : 0; w.mz = Math.abs(dz) > 8 ? Math.sign(dz) * Math.min(1, k) : 0; };
  const open = (t) => t.state === "stagger" || t.state === "floor" || t.state === "netted" || t.state === "taunt" || (t.state === "attack" && t.mv && t.t > t.mv.w + t.mv.a);
  const MIND = {
    /* one goes in while the others walk round. The last one is not so sure any more */
    wolf(g, c, a, t, d, w, r) {
      const P = pack(g, c), i = P.indexOf(c), n = P.length; if (!a.hw && g.t > 0.5 && (i === 0) && n > 1 && d.ad > 150) { a.hw = 1; w.press = "bash"; return; }
      if (n === 1 && low(c) < 0.35 && !a.brave) { a.brave = 1; a.shy = 1.8; } if (a.shy > 0) { a.shy -= d.dt; w.mx = d.ad < 250 ? -d.dir * 0.8 : 0; return; }
      if (!g.turn || !P.includes(g.turn.c) || g.t > g.turn.t) g.turn = { c: P[Math.floor(r() * n)], t: g.t + 1.6 + r() * 1.2 };
      const mine = n === 1 || g.turn.c === c || (d.behind && r() < 0.5) || open(t);
      if (mine && a.cd <= 0 && d.az < 28) { if (d.ad < c.st.reach + 6) { w.press = "light"; a.more = r() < 0.55 ? 1 : 0; a.cd = 0.9 + r() * 0.8; return; } if (d.ad > 120 && d.ad < 240 && r() < d.dt * 2.2) { w.press = "heavy"; a.cd = 1.5 + r(); return; } }
      if (mine) go(w, c, g, t.x - d.dir * (c.st.reach - 16), t.z); else { const s = i % 2 ? -1 : 1, flank = t.x + (t.face * -s) * 165; go(w, c, g, clamp(flank, 60, g.W - 60), clamp(t.z + (i - 1) * 46, 20, g.D - 20), 0.75); }
    },
    boar(g, c, a, t, d, w, r) {
      if (a.cd <= 0 && d.az < 24) { if (d.ad > 150 && d.ad < 480) { w.press = "heavy"; a.cd = 1.9 + r() * 0.9; return; } if (d.ad < c.st.reach) { w.press = "light"; a.cd = 0.8 + r() * 0.7; a.away = r() < 0.6 ? 1.1 : 0; return; } }
      if (a.away > 0) { a.away -= d.dt; w.mx = c.x < 110 || c.x > g.W - 110 ? d.dir : -d.dir; w.mz = d.az > 10 ? Math.sign(d.dz) * 0.5 : 0; return; } go(w, c, g, d.ad > 330 || d.ad < 140 ? t.x - d.dir * (c.st.reach - 14) : t.x - d.dir * 200, t.z);
    },
    lion(g, c, a, t, d, w, r) {
      if (!a.rr && low(c) < 0.6 && d.ad > 90) { a.rr = 1; w.press = "bash"; a.cd = 0.5; return; }
      if (a.cd <= 0 && d.az < 26) { if (d.ad < c.st.reach) { w.press = "light"; a.more = low(c) < 0.5 || r() < 0.55 ? 2 : r() < 0.6 ? 1 : 0; a.cd = 1 + r(); a.prowl = 0.8 + r() * 1.6; return; } if (d.ad > 130 && d.ad < 270 && (open(t) || t.stam < t.st.maxSt * 0.3 || r() < d.dt * 1.5)) { w.press = "heavy"; a.cd = 1.7 + r(); a.prowl = 0.8; return; } }
      if (a.prowl > 0) { a.prowl -= d.dt; w.mx = d.ad < 170 ? -d.dir * 0.6 : d.ad > 230 ? d.dir * 0.6 : 0; w.mz = a.side; } else go(w, c, g, t.x - d.dir * (c.st.reach - 16), t.z, open(t) ? 1 : 0.8);
    },
    leopard(g, c, a, t, d, w, r) {
      if (a.cd <= 0 && d.az < 28) { if (d.ad < c.st.reach) { w.press = "light"; a.more = 1; a.cd = 1.1 + r() * 0.6; a.away = 0.9 + r() * 0.5; return; } if (d.ad > 130 && d.ad < 330 && r() < d.dt * 2.6) { w.press = "heavy"; a.cd = 1.3 + r() * 0.6; a.away = 0.8; return; } }
      if (a.away > 0) { a.away -= d.dt; const wall = c.x < 100 || c.x > g.W - 100; w.mx = wall ? d.dir : -d.dir; w.mz = a.side; } else go(w, c, g, t.x - d.dir * (c.st.reach - 18), t.z + (d.ad > 160 ? a.side * 40 : 0));
    },
    bear(g, c, a, t, d, w, r) {
      if (!a.rr && low(c) < 0.45) { a.rr = 1; w.press = "bash"; a.cd = 0.4; return; }
      if (a.cd <= 0 && d.az < 28 && d.ad < c.st.reach + 6) { if (t.guard && r() < 0.6 || r() < (a.rr ? 0.42 : 0.28)) { w.press = "heavy"; a.cd = 1.4 + r() * 0.8; } else { w.press = "light"; a.more = a.rr || r() < 0.6 ? 1 : 0; a.cd = (a.rr ? 0.6 : 1) + r() * 0.8; } return; }
      go(w, c, g, t.x - d.dir * (c.st.reach - 20), t.z);
    },
    /* needs room, takes room, and uses it */
    bull(g, c, a, t, d, w, r) {
      if (a.cd <= 0 && d.az < 26) { if (d.ad > 160) { w.press = "heavy"; a.cd = 2 + r() * 0.9; return; } if (d.ad < c.st.reach) { w.press = "light"; a.cd = 0.9 + r() * 0.7; a.away = 1.4 + r() * 0.5; return; } }
      if (a.away > 0 && d.ad < 330) { a.away -= d.dt; const wall = c.x < 90 || c.x > g.W - 90; w.mx = wall ? d.dir : -d.dir; w.mz = d.az > 10 ? Math.sign(d.dz) * 0.5 : 0; } else if (d.ad < 170 || d.ad > 520) go(w, c, g, t.x - d.dir * (c.st.reach - 16), t.z); else { w.mz = d.az > 10 ? Math.sign(d.dz) : 0; }
    },
  };
  W.think = (g, c, dt, w) => {
    const a = c.ai, t = c.tgt, dx = t.x - c.x, dz = t.z - c.z, d = { dt, dx, dz, ad: Math.abs(dx), az: Math.abs(dz), dir: Math.sign(dx) || 1, behind: (c.x - t.x) * t.face < 0 }, r = g.rnd; a.cd -= dt; a.next -= dt;
    if (a.next <= 0) { a.next = 0.9 + r() * 1.3; a.side = c.z < 40 ? 1 : c.z > g.D - 40 ? -1 : r() < 0.5 ? 1 : -1; } a.side = a.side || 1;
    /* a second blow follows the first, if the first was worth it */
    if (a.more > 0 && c.state === "attack" && c.mv && !c.mv.hv && c.t > c.mv.w + c.mv.a + c.mv.r * 0.45) { a.more--; if (d.ad < c.st.reach + 40) { w.press = "light"; return w; } a.more = 0; }
    if (t.state === "floor" && c.beast !== "wolf") { w.mx = d.ad < 120 ? -d.dir * 0.5 : 0; return w; } if (c.state !== "idle") return w;
    (MIND[c.beast] || MIND.wolf)(g, c, a, t, d, w, r); return w;
  };
})(globalThis.GL);
