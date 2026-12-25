/* Gladiator · sim/state.js: the save game. GL.G is the whole world and is plain JSON. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, KEY = "gladiator-saves-v1";
  GL.VERSION = 1;
  GL.DIFF = {
    story: { name: "Spectator", d: "Gentler opponents, faster healing. For the story.", foe: 0.86, dmg: 0.75, death: 0 },
    normal: { name: "Gladiator", d: "The intended fight. Defeat costs you dearly, but never your life.", foe: 1, dmg: 1, death: 0 },
    iron: { name: "Sine Missione", d: "Harder opponents. If the crowd turns its thumbs, your story ends.", foe: 1.1, dmg: 1.1, death: 1 },
  };
  GL.newGame = (o) => {
    const seed = o.seed ?? (Math.random() * 4e9) >>> 0;
    GL.rng.set(seed);
    const G = (GL.G = {
      v: GL.VERSION, seed, nid: 1, day: 0, ap: 3, phase: "slave", diff: o.diff || "normal", city: "capua", place: "ludus",
      me: null, money: 0, fame: 0, rep: 0, inf: 0, human: 0, freedom: { price: 12000, paid: 0 },
      fighters: {}, houses: [], schools: [], cur: 0, dom: {}, domSp: 0, inv: [], shop: {}, market: {}, offers: [], booked: [], titles: {}, rel: {}, fac: { plebs: 0, senate: 0, palace: 0, legion: 0 },
      flags: { six: 1 }, chapter: 1, seen: {}, quests: {}, ach: {}, news: [], ledger: [], dead: [], evSeen: {}, nextEv: 6, buffs: [], spons: null, arenas: [], favs: {}, talk: {}, munus: null, st: { fights: 0, wins: 0, kills: 0, spared: 0, earned: 0, parries: 0, best: 0, streak: 0, tourneys: 0, teamWins: 0, freed: 0, munera: 0, trained: 0 }, nem: {},
    });
    GL.HOUSES.forEach((h) => { G.houses.push({ id: h.id, rep: h.str * 8, money: h.money, roster: [], att: h.id === "suranus" ? -10 : 0, w: 0, l: 0 }); });
    G.houses.forEach((h) => {
      const D = GL.houseDef(h.id);
      GL.FAMOUS.filter((x) => x.house === h.id).forEach((x) => famous(G, h, x));
      const n = 7 - h.roster.length;
      for (let i = 0; i < n; i++) { const f = GL.houseRecruit(h, Math.max(1, Math.round(U.lerp(1, D.str, i / n) + R.n() * 1.5))); f.hist = []; }
    });
    for (const c of GL.CITY_IDS) {
      const pool = Object.values(G.fighters).filter((f) => GL.houseDef(f.house).city === c || c === "rome");
      const best = pool.sort((a, b) => b.elo - a.elo).find((f) => f.id !== "orcus" || c === "rome");
      G.titles[c] = best ? best.id : null;
    }
    G.titles.pompeii = "murranus"; G.titles.capua = "ferox"; G.titles.rome = "orcus";
    G.me = GL.makeFighter({ id: "me", name: o.name || "Verus", origin: o.origin || "dacia", cls: o.cls || "murmillo", f: o.f ? 1 : 0, age: 22, traits: [], ep: "", gift: 0.1 });
    Object.assign(G.me, { elo: 1000, house: "corvinus", look: o.look || G.me.look, ap: 2, sp: 1, w: 0, l: 0, ep: o.nick || "", wear: o.wear || {} }); GL.Style.settle(G.me); G.cos = {};
    const c = GL.CLASSES[G.me.cls];
    /* what a slave is handed on the first day */ G.me.gear = { charm: null }; for (const s in c.start) G.me.gear[s] = c.start[s] ? GL.makeItem(c.start[s], 1) : null;
    GL.World.refreshOffers(); GL.World.refreshShop();
    GL.news("A new consignment of captives has been sold at Capua.");
    return G;
  };
  function famous(G, h, x) { const f = GL.makeFighter({ id: x.id, name: x.name, ep: x.ep, cls: x.cls, lvl: x.lvl, origin: x.or, traits: x.tr.slice(), age: x.age, w: x.w, l: x.l, f: x.f || 0, house: h.id, bio: x.bio, cap: x.lvl + 4, gift: 0.15 }); f.famous = 1; f.elo += 60; if (x.id === "orcus") { f.gear.head = GL.makeUnique("u_orcus"); f.elo = 1950; } if (x.id === "bato") { f.lvl = 2; f.elo = 1040; } G.fighters[x.id] = f; h.roster.push(x.id); }
  GL.houseDef = (id) => (id === "suranus" && GL.G && GL.G.flags.lost_pompeii ? { ...GL.HOUSES.find((h) => h.id === id), city: "rome" } : null) || GL.HOUSES.find((h) => h.id === id) || { name: "Independent", col: "#4b4138", col2: "#c9b27c", str: 5, city: "capua", beast: "swords", lan: "nobody" };
  GL.house = (id) => GL.G.houses.find((h) => h.id === id);
  GL.houseRecruit = (h, lvl) => {
    const D = GL.houseDef(h.id), fav = R.pick(GL.SCHOOL_FAV[D.style] || [undefined]);
    const f = GL.makeFighter({ lvl, house: h.id, cls: fav && R.chance(0.45) ? fav : undefined, gift: D.style === "elite" || D.style === "skill" ? 0.12 : 0, traits: D.style === "brutal" && R.chance(0.5) ? ["brutal", R.pick(["hothead", "stoic", "greedy", "cunning"])] : undefined });
    GL.G.fighters[f.id] = f; h.roster.push(f.id); return f;
  };
  GL.news = (t, k = "town") => { const G = GL.G; G.news.unshift({ d: G.day, t, k }); if (G.news.length > 60) G.news.pop(); };
  GL.pay = (n, why, cat = "other") => { const G = GL.G; G.money += Math.round(n); if (GL.Empire) GL.Empire.book(Math.round(n), cat); if (n > 0) G.st.earned += Math.round(n); G.ledger.unshift({ d: G.day, n: Math.round(n), why, cat }); if (G.ledger.length > 160) G.ledger.pop(); };
  GL.toast = (t, k) => GL.emit("toast", { t, k });

  /* ---- saves ---- */
  const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
  const read = () => { try { return JSON.parse(store().getItem(KEY)) || {}; } catch { return {}; } };
  GL.Save = {
    list: () => { const s = read(); return [1, 2, 3].map((i) => (s[i] ? { slot: i, ...s[i].meta } : { slot: i, empty: 1 })); },
    write: (slot = GL.slot || 1) => {
      const G = GL.G; if (!G || G.over || GL.Save.hold) return false;
      G.rs = GL.rng.get(); const s = read();
      s[slot] = { meta: { name: G.me.name, day: G.day, lvl: G.me.lvl, phase: G.pro ? "home" : G.phase, chapter: G.chapter, fame: G.fame, cls: G.me.cls, t: Date.now() }, g: G };
      try { store().setItem(KEY, JSON.stringify(s)); GL.slot = slot; return true; } catch { GL.toast("The save could not be written: browser storage is full or blocked.", "bad"); return false; }
    },
    load: (slot) => { const s = read()[slot]; if (!s) return false; GL.G = migrate(s.g); GL.rng.set(GL.G.rs || 1); GL.slot = slot; return true; },
    del: (slot) => { const s = read(); delete s[slot]; try { store().setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } },
    export: () => { GL.G.rs = GL.rng.get(); return JSON.stringify(GL.G); },
    import: (t) => { const g = JSON.parse(t); if (!g || !g.me || !g.fighters || !g.houses) throw new Error("Not a Gladiator save"); GL.G = migrate(g); GL.rng.set(g.rs || 1); },
  };
  /* later versions add their upgrades here, one step per version */
  function migrate(g) { g.v = GL.VERSION; g.cos = g.cos || {}; GL.Style.settle(g.me); [g.me, ...Object.values(g.fighters || {})].forEach(GL.dressOld);
    /* careers from before the newer schools hear of their best people now */
    if (g.day && !g.flags.six) { const was = GL.G; GL.G = g; for (const x of GL.FAMOUS) if (x.since === 2 && !g.fighters[x.id]) { const h = g.houses.find((q) => q.id === x.house); if (h) famous(g, h, x); } GL.G = was; g.news.unshift({ d: g.day, t: "New schools of arms are in fashion: riders, archers, rope-men and worse. The houses are hiring.", k: "town" }); }
    g.flags.six = 1; return g; }
  const SK = "gladiator-settings-v1";
  GL.set = { sfx: 0.7, crowd: 0.7, music: 0.4, amb: 0.6, blood: 1, gore: 1, wear: 1, shake: 1, q: 1, hints: 1 };
  try { Object.assign(GL.set, JSON.parse(store().getItem(SK) || "{}")); } catch { /* defaults */ }
  GL.saveSet = () => { try { store().setItem(SK, JSON.stringify(GL.set)); } catch { /* storage blocked */ } };

  /* ---- effects used by story, events and favors ---- */
  GL.npcRel = (id) => GL.G.rel[id] || 0;
  GL.addRel = (id, v) => { GL.G.rel[id] = U.clamp((GL.G.rel[id] || 0) + v, -100, 100); };
  GL.addInf = (v) => { const G = GL.G; if (v > 0) v *= 1 + GL.dom("inf") + (G.flags.knight ? 0.25 : 0); G.inf = Math.max(0, +(G.inf + v).toFixed(1)); };
  GL.dom = (k) => { let n = 0; for (const t in GL.DOMINUS) GL.DOMINUS[t].nodes.forEach((x) => { const r = GL.G.dom[x.id]; if (r && x.mods[k]) n += x.mods[k] * r; }); return n; };
  GL.fx = (e) => {
    const G = GL.G, out = [];
    if (!e) return out;
    if (typeof e === "function") { const r = e(G); return typeof r === "string" ? [r] : Array.isArray(r) ? r : out; }
    const sg = (n) => (n > 0 ? "+" : "−") + U.num(Math.abs(n));
    if (e.money) { GL.pay(e.money, e.why || "Dealings", e.cat || "deals"); out.push(sg(e.money) + " HS"); }
    if (e.fame) { G.fame = Math.max(0, G.fame + e.fame); out.push(sg(e.fame) + " fame"); }
    if (e.rep) { G.rep = Math.max(0, G.rep + e.rep); out.push(sg(e.rep) + " reputation"); }
    if (e.inf) { GL.addInf(e.inf); out.push(sg(e.inf) + " influence"); }
    if (e.human) { G.human = U.clamp(G.human + e.human, -100, 100); out.push(e.human > 0 ? "They will remember your mercy" : "They will remember your hardness"); }
    for (const k in e.rel || {}) { GL.addRel(k, e.rel[k]); out.push((GL.NPCS[k] ? GL.NPCS[k].short : k) + (e.rel[k] > 0 ? " approves" : " disapproves")); }
    for (const k in e.fac || {}) { G.fac[k] = U.clamp(G.fac[k] + e.fac[k], -100, 100); out.push(sg(e.fac[k]) + " " + GL.FACTIONS[k][0].replace("The ", "")); }
    for (const k in e.house || {}) { GL.house(k).att = U.clamp(GL.house(k).att + e.house[k], -100, 100); }
    if (e.cond) { G.me.cond = U.clamp(G.me.cond + e.cond, 0, 100); out.push(sg(e.cond) + " condition"); }
    if (e.morale) { G.me.morale = U.clamp(G.me.morale + e.morale, 0, 100); out.push(sg(e.morale) + " morale"); }
    if (e.xp) { const u = GL.addXp(G.me, e.xp); out.push(sg(e.xp) + " experience"); if (u) out.push("Level up"); }
    if (e.attr) for (const k in e.attr) { G.me.attr[k] += e.attr[k]; out.push(sg(e.attr[k]) + " " + GL.ATTRS[k][0]); }
    if (e.crew) { GL.crew().forEach((f) => { f.morale = U.clamp(f.morale + (e.crew.morale || 0), 0, 100); f.loyalty = U.clamp(f.loyalty + (e.crew.loyalty || 0), 0, 100); }); if (e.crew.morale) out.push("School morale " + sg(e.crew.morale)); if (e.crew.loyalty) out.push("School loyalty " + sg(e.crew.loyalty)); }
    if (e.item) { const it = e.item.u ? GL.makeUnique(e.item.u) : GL.rollItem(e.item.lvl ?? G.me.lvl, { ...e.item, cls: e.item.mine === false ? undefined : G.me.cls }); G.inv.push(it); out.push("Received " + GL.itemName(it)); }
    if (e.injure) { const i = GL.injure(G.me, e.injure[0], e.injure[1]); if (i) out.push("Injury: " + i.name); }
    if (e.flag) [].concat(e.flag).forEach((f) => { G.flags[f] = 1; });
    if (e.quest) GL.Quests.start(e.quest);
    if (e.buff) G.buffs.push({ ...e.buff, until: G.day + e.buff.days });
    if (e.news) GL.news(e.news);
    if (e.do) out.push(...GL.fx(e.do));
    return out;
  };
  GL.buff = (k) => GL.G.buffs.reduce((n, b) => n + (b.k === k && b.until > GL.G.day ? b.v : 0), 0);
  GL.crew = () => GL.G.schools.flatMap((s) => s.roster.map((id) => GL.G.fighters[id]));
  GL.school = () => GL.G.schools[GL.G.cur] || null;
  GL.free = () => GL.G.phase !== "slave";
})(globalThis.GL);
