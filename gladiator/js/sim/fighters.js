/* Gladiator · sim/fighters.js: creating people, levelling, training, wounds, bonds. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, A = GL.ATTR_IDS;
  GL.F = (id) => (id === "me" ? GL.G.me : GL.G.fighters[id]);
  GL.fname = (f) => { const t = !f.ep && f.wear && GL.Style ? GL.Style.title(f) : ""; return f.name + (f.ep ? " " + f.ep : t ? ", " + t.replace(/^The /, "the ") : ""); };
  GL.hist = (f, t) => { f.hist.unshift({ d: GL.G ? GL.G.day : 0, t }); if (f.hist.length > 14) f.hist.pop(); };
  const LEAN = { murmillo: [4, 1, 4, 2, 1], thraex: [2, 4, 2, 3, 1], retiarius: [2, 4, 2, 3, 1], secutor: [3, 3, 4, 2, 0.5], hoplomachus: [2, 2, 3, 4, 1], dimachaerus: [2, 4, 2, 3, 2], crupellarius: [5, 1, 4, 2, 1], provocator: [4, 1, 4, 3, 2], eques: [2, 4, 2, 3, 2], sagittarius: [1, 4, 2, 5, 0.5], laquearius: [2, 4, 2, 3, 2], essedarius: [4, 3, 2, 2, 2], scissor: [4, 2, 4, 3, 0.5] };
  GL.LEAN = LEAN;

  GL.look = (origin) => { const o = GL.ORIGINS[origin]; return { skin: R.i(o.skin[0], o.skin[1]), hair: R.pick(o.hair), beard: R.chance(0.5) ? R.i(1, 3) : 0, cut: R.i(0, 3), face: R.i(0, 9999), scar: R.chance(0.3) ? 1 : 0, cloth: R.pick(["#7b2a22", "#2f4a5a", "#6a5a2a", "#4a5a34", "#5b3058", "#8a5a24"]) }; };
  GL.makeFighter = (o = {}) => {
    const origin = o.origin || R.pick(Object.keys(GL.ORIGINS)), O = GL.ORIGINS[origin], lvl = o.lvl || 1, cls = o.cls || R.pick(GL.CLASS_IDS);
    const fem = o.f ?? (R.chance(0.1) ? 1 : 0);
    const used = GL.G ? new Set(Object.values(GL.G.fighters).map((x) => x.name)) : new Set(), nm = (fem ? O.f : O.names), free = nm.filter((n) => !used.has(n));
    let name = o.name || R.pick(free.length ? free : nm);
    const attr = {}, pot = {};
    A.forEach((k) => { attr[k] = Math.round(12 + R.n() * 4 + (O.mods[k] || 0)); pot[k] = +(1 + R.n() * 0.38 + (o.gift || 0)).toFixed(2); });
    const f = { id: o.id || GL.newId("f"), name, ep: o.ep ?? (R.chance(lvl > 5 ? 0.55 : 0.12) ? R.pick(GL.EPITHETS) : ""), f: fem, origin, age: o.age || R.i(18, 24) + Math.floor(lvl / 2.2), cls, lvl: 1, xp: 0, attr, pot, skills: {}, mastery: {}, sp: 0, ap: 0,
      gear: {}, traits: o.traits || pickTraits(), w: o.w ?? 0, l: o.l ?? 0, k: 0, elo: 1000 + lvl * 28 + R.i(-20, 20), look: o.look || GL.look(origin), morale: 60, loyalty: 35, cond: 100, inj: [], status: o.status || "slave", house: o.house || null, hist: [], bonds: {}, reg: "tec", cap: o.cap || Math.min(28, Math.max(lvl + 3, R.i(9, 24))), joined: GL.G ? GL.G.day : 0 };
    if (fem) f.look.beard = 0;
    for (let i = 1; i < lvl; i++) npcLevel(f);
    if (o.w === undefined && lvl > 1) { const n = Math.round(lvl * R.f(1, 1.7)); f.w = Math.round(n * R.f(0.5, 0.78)); f.l = n - f.w; }
    f.gear = GL.gearFor(cls, lvl, GL.tasteOf(f));
    if (o.bio) f.bio = o.bio;
    return f;
  };
  function pickTraits() { const a = R.pick(GL.TRAIT_IDS); let b = R.pick(GL.TRAIT_IDS); const clash = { diligent: "lazy", lazy: "diligent", kind: "brutal", brutal: "kind", nervous: "hothead", hothead: "nervous", loyal: "greedy", greedy: "loyal" }; while (b === a || clash[a] === b) b = R.pick(GL.TRAIT_IDS); return [a, b]; }
  function npcLevel(f) {
    f.lvl++;
    const L = LEAN[f.cls];
    for (let i = 0; i < 6; i++) { const k = R.w(A, (x) => L[A.indexOf(x)] * f.pot[x]); f.attr[k] = Math.min(95, f.attr[k] + 1); }
    f.sp++; GL.autoSkill(f);
  }
  GL.npcLevel = npcLevel;
  GL.xpNeed = (lvl) => Math.round(75 + lvl * 34 + lvl * lvl * 2.4);
  /* the player and his own fighters level through this; returns levels gained */
  GL.addXp = (f, n) => {
    if (f.lvl >= 30) return 0;
    f.xp += Math.round(n * (1 + (GL.modsOf(f).xp || 0)));
    let up = 0;
    while (f.xp >= GL.xpNeed(f.lvl) && f.lvl < 30) {
      f.xp -= GL.xpNeed(f.lvl); up++;
      if (f.id === "me") { f.lvl++; f.ap += 4; f.sp++; } else { npcLevel(f); }
    }
    if (up) GL.hist(f, "Reached level " + f.lvl + ".");
    return up;
  };
  const spent = (f, nodes) => nodes.reduce((n, x) => n + (f.skills[x.id] || 0), 0);
  GL.treeSpent = (f, t) => spent(f, GL.TREES[t].nodes);
  GL.masterySpent = (f) => { const m = f.mastery[f.cls] || {}; return Object.values(m).reduce((a, b) => a + b, 0); };
  GL.canLearn = (f, t, n) => f.sp > 0 && (f.skills[n.id] || 0) < n.max && GL.treeSpent(f, t) >= n.need;
  GL.learn = (f, t, n) => { if (!GL.canLearn(f, t, n)) return false; f.sp--; f.skills[n.id] = (f.skills[n.id] || 0) + 1; return true; };
  GL.canMaster = (f, n) => f.sp > 0 && ((f.mastery[f.cls] || {})[n.id] || 0) < n.max && GL.masterySpent(f) >= n.need;
  GL.master = (f, n) => { if (!GL.canMaster(f, n)) return false; f.sp--; (f.mastery[f.cls] = f.mastery[f.cls] || {})[n.id] = ((f.mastery[f.cls] || {})[n.id] || 0) + 1; return true; };
  GL.autoSkill = (f) => {
    while (f.sp > 0) {
      const opts = [];
      for (const t in GL.TREES) GL.TREES[t].nodes.forEach((n) => { if (GL.canLearn(f, t, n)) opts.push(() => GL.learn(f, t, n)); });
      GL.MASTERY[f.cls].forEach((n) => { if (GL.canMaster(f, n)) { opts.push(() => GL.master(f, n)); opts.push(() => GL.master(f, n)); } });
      if (!opts.length) break;
      R.pick(opts)();
    }
  };
  GL.strengths = (f) => { const s = A.slice().sort((a, b) => f.pot[b] * 40 + f.attr[b] - f.pot[a] * 40 - f.attr[a]); return { best: s.slice(0, 2), worst: s[4] }; };

  /* training: quality 0.6-1.6; returns the gain in attribute points */
  GL.train = (f, k, q = 1) => {
    const tr = (f.traits || []).reduce((m, t) => m * (GL.TRAITS[t].tr || 1), 1);
    const g = (0.62 * q * f.pot[k] * tr) / (1 + Math.max(0, f.attr[k] - 12) * 0.045) * (f.age > 34 ? 0.7 : 1);
    f.prog = f.prog || {}; f.prog[k] = (f.prog[k] || 0) + g;
    let up = 0; while (f.prog[k] >= 1) { f.prog[k]--; if (f.attr[k] < 99) { f.attr[k]++; up++; } }
    return up;
  };

  /* wounds: sev 1 light, 2 serious, 3 grave */
  GL.injure = (f, part, sev) => {
    if (f.inj.length >= 3) return null;
    const i = { part, name: R.pick(GL.WOUNDS[part]), sev, days: [0, R.i(4, 7), R.i(9, 15), R.i(18, 30)][sev] };
    i.tot = i.days; f.inj.push(i); return i;
  };
  GL.healDay = (f, rate = 1) => {
    rate *= 1 + (GL.modsOf(f).heal || 0);
    f.inj.forEach((i) => { i.days -= rate; });
    const done = f.inj.filter((i) => i.days <= 0); f.inj = f.inj.filter((i) => i.days > 0);
    return done;
  };
  GL.fit = (f) => !f.inj.some((i) => i.sev >= 3) && f.cond >= 25;
  GL.isMine = (id) => id === "me" || GL.G.schools.some((s) => s.roster.includes(id));
  GL.bond = (a, b, v) => { [[a, b], [b, a]].forEach(([x, y]) => { x.bonds[y.id] = U.clamp((x.bonds[y.id] || 0) + v, -100, 100); if (!x.bonds[y.id]) delete x.bonds[y.id]; }); };
  GL.price = (f) => Math.round((260 + Math.pow(f.lvl, 1.55) * 95 + A.reduce((n, k) => n + (f.pot[k] - 1) * 260, 0)) * (f.age > 33 ? 0.6 : 1) * (1 + Math.max(0, f.elo - 1100) / 1400) / 10) * 10;
  GL.wage = (f) => (f.status === "slave" ? 0 : f.con ? f.con.w : Math.round(12 + f.lvl * 5));
  GL.kill = (f, how) => {
    const G = GL.G; if (f.dead || f.id === "me") return; f.dead = G.day;
    G.dead.unshift({ name: GL.fname(f), cls: f.cls, w: f.w, l: f.l, d: G.day, how, house: f.house, mine: GL.isMine(f.id) }); if (G.dead.length > 60) G.dead.pop();
    G.houses.forEach((h) => { h.roster = h.roster.filter((x) => x !== f.id); });
    G.schools.forEach((s) => { if (s.roster.includes(f.id)) { s.roster = s.roster.filter((x) => x !== f.id); s.roster.forEach((x) => { const o = G.fighters[x], b = o.bonds[f.id] || 0; o.morale = U.clamp(o.morale - 8 - Math.max(0, b) * 0.3, 0, 100); if (b > 40) GL.hist(o, "Buried a friend, " + f.name + "."); }); } });
    for (const c in G.titles) if (G.titles[c] === f.id) G.titles[c] = null;
    G.booked = G.booked.filter((m) => m.done || !(m.who === f.id || m.ally === f.id)); G.booked.forEach((m) => { if (m.foes) m.foes = m.foes.map((x) => (x === f.id ? null : x)); });
    delete G.fighters[f.id];
  };
})(globalThis.GL);
