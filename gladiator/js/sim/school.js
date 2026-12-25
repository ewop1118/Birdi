/* Gladiator · sim/school.js: your ludus. Roster, staff, facilities, bonds between fighters, finances, own games. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, S = (GL.School = {});
  S.found = (city, name, look = {}) => {
    const G = GL.G, s = { id: GL.newId("s"), name, city, fac: {}, staff: [], roster: [], rep: 10, col: look.col || "#6b1f1a", col2: look.col2 || "#d8b25c", beast: look.beast || "swords", since: G.day };
    Object.keys(GL.FAC).forEach((k) => { s.fac[k] = 0; });
    G.schools.push(s); G.cur = G.schools.length - 1; if (G.phase !== "lanista") G.phase = "lanista";
    G.me.house = s.id; G.city = city; G.place = "ludus";
    GL.news(name + " has opened its gates in " + GL.CITIES[city].name + ".", "school"); S.market(city, true);
    return s;
  };
  S.cost = (city) => Math.round(GL.CITIES[city].ludus * (1 + GL.dom("buy")) * (GL.G.schools.length ? 1.25 : 1) / 100) * 100;
  S.cap = (s) => 4 + s.fac.cells * 3;
  S.has = (s, job) => s.staff.find((x) => x.job === job);
  S.hireCost = (x) => x.wage * 4;
  S.staffer = (job) => { const o = R.pick(Object.keys(GL.ORIGINS)), O = GL.ORIGINS[o], f = R.chance(0.3), sk = R.w([1, 2, 3], (n) => [0, 6, 4, GL.G.rep > 200 ? 3 : 1][n]); return { id: GL.newId("h"), job, name: R.pick(f ? O.f : O.names), skill: sk, f: f ? 1 : 0, cls: job === "doctor" ? R.pick(GL.CLASS_IDS) : null, wage: Math.round(GL.STAFF[job].wage * (0.7 + sk * 0.35)), look: { ...GL.look(o), robe: job === "medicus" ? "stola" : "tunic" }, age: R.i(28, 58) }; };
  /* who is for hire in a city */
  S.market = (city, force) => {
    const G = GL.G, m = G.market[city]; if (m && !force && G.day - m.d < 8) return m;
    if (m) m.people.forEach((id) => { if (G.fighters[id] && !GL.isMine(id)) delete G.fighters[id]; });
    const sc = GL.dom("scout"), base = Math.max(1, Math.min(G.me.lvl, 3 + G.rep / 45)), ids = [];
    const mk = (status, lvl) => { const f = GL.makeFighter({ lvl: Math.max(1, Math.round(lvl)), status, gift: sc * 0.06 + R.f(0, 0.08) }); f.forHire = 1; f.house = null; f.cond = 90; G.fighters[f.id] = f; ids.push(f.id); return f; };
    const slaves = GL.PLACES.slaves.cities.includes(city);
    for (let i = 0; i < (slaves ? 4 : 0); i++) mk("slave", base * R.f(0.3, 0.9));
    for (let i = 0; i < 3 + (sc > 1 ? 1 : 0); i++) mk("auct", base * R.f(0.4, 1.05));
    if (G.rep > 180 && R.chance(0.4)) mk("free", base * R.f(1.1, 1.5));
    const staff = []; for (let i = 0; i < 5; i++) staff.push(S.staffer(R.pick(Object.keys(GL.STAFF))));
    return (G.market[city] = { d: G.day, people: ids, staff });
  };
  S.fee = (f) => Math.round((GL.Market ? GL.Market.ix(f.cls) : 1) * (f.status === "slave" ? GL.price(f) : GL.price(f) * 0.45) * (1 + GL.dom("buy")) / 10) * 10;
  S.recruit = (id, how, price) => {
    const G = GL.G, s = GL.school(), f = G.fighters[id], c = price ?? (f ? S.fee(f) : 0);
    if (!s || !f) return "You have no school."; if (s.roster.length >= S.cap(s)) return "Your quarters are full."; if (G.money < c) return "You cannot afford it.";
    GL.pay(-c, (f.status === "slave" ? "Bought the contract of " : "Signing fee: ") + f.name, "recruit");
    const m = G.market[G.city]; if (m) m.people = m.people.filter((x) => x !== id);
    f.house = s.id; f.joined = G.day; s.roster.push(id); delete f.forHire; delete f.temp;
    if (how === "free") { f.status = "free"; f.loyalty = 68; f.morale = 78; G.human = Math.min(100, G.human + 5); G.st.freed++; GL.hist(f, "Bought off the platform in " + GL.CITIES[G.city].name + " and freed the same hour. Chose to stay."); }
    else { f.loyalty = f.status === "slave" ? 22 : 42; f.morale = f.status === "slave" ? 38 : 60; GL.hist(f, f.status === "slave" ? "Sold at " + GL.CITIES[G.city].name + " to " + s.name + "." : "Swore the oath at " + s.name + "."); }
    f.won = 0; f.earn = 0; if (GL.Empire) { GL.Empire.sign(f); GL.Market.log(f, null, s.id, c, how === "free" ? "freed" : f.status === "slave" ? "bought" : "signed"); }
    return null;
  };
  S.manumit = (f) => { const G = GL.G; if (f.status !== "slave") return; f.status = "free"; f.loyalty = U.clamp(f.loyalty + 38, 0, 100); f.morale = U.clamp(f.morale + 25, 0, 100); G.human = Math.min(100, G.human + 5); G.st.freed++; GL.hist(f, "Given freedom by you."); GL.crew().forEach((x) => { if (x !== f) { x.loyalty = U.clamp(x.loyalty + 4, 0, 100); } }); GL.news(f.name + " has been freed by " + G.me.name + ".", "school"); };
  S.release = (f, sell, to, price) => {
    const G = GL.G, s = G.schools.find((q) => q.roster.includes(f.id)); s.roster = s.roster.filter((x) => x !== f.id);
    G.booked = G.booked.filter((m) => m.who !== f.id && m.ally !== f.id);
    Object.keys(f.gear).forEach((k) => { if (f.gear[k] && f.gear[k].mine) { G.inv.push(f.gear[k]); f.gear[k] = null; } });
    if (sell) { const h = to ? GL.house(to) : R.pick(G.houses), v = price ?? Math.round(GL.price(f) * 0.6 / 10) * 10; ["reg", "was", "cur", "con", "want", "mentor", "sale"].forEach((k) => delete f[k]); GL.pay(v, "Contract of " + f.name + " sold to " + GL.houseDef(h.id).name, "recruit"); f.house = h.id; h.roster.push(f.id); f.gear = { ...GL.gearFor(f.cls, f.lvl, GL.tasteOf(f)) }; G.human = Math.max(-100, G.human - 4); GL.crew().forEach((x) => { x.loyalty = U.clamp(x.loyalty - 5, 0, 100); }); G.nem[f.id] = 2; GL.hist(f, "Sold to " + GL.houseDef(h.id).name + "."); return v; }
    G.human = Math.min(100, G.human + 1); delete G.fighters[f.id]; return 0;
  };
  S.train = (s, f) => {
    const y = s.fac.yard * 0.12, docs = s.staff.filter((x) => x.job === "doctor"), own = docs.find((d) => d.cls === f.cls);
    let q = 0.42 * (1 + y + GL.dom("train") * (GL.dom("champ") && f.lvl < 10 ? 0.7 : 1)) * (1 + docs.length * 0.1 + (own ? 0.2 + own.skill * 0.1 : 0)) * (0.7 + f.morale / 200) * (f.cond < 40 ? 0.5 : 1) * (GL.Hall ? GL.Hall.lesson(s, f) : 1);
    if (f.inj.length) q *= 0.4;
    if (f.lvl >= f.cap) q *= 0.45;
    if (f.reg === "rest") { f.cond = U.clamp(f.cond + 8, 0, 100); return; }
    f.cond = U.clamp(f.cond - 7, 0, 100);
    const map = { spar: ["tec", "str"], class: [GL.strengths(f).best[0], "tec"] }[f.reg] || [f.reg];
    map.forEach((k) => GL.train(f, k, q / Math.sqrt(map.length)));
    if (f.lvl < f.cap) GL.addXp(f, (f.reg === "spar" ? 13 : f.reg === "class" ? 10 : 6) * q * 1.6);
  };
  /* one day in one school */
  S.day = (s) => {
    const G = GL.G, med = S.has(s, "medicus"), cook = S.has(s, "cook");
    const heal = 1 + s.fac.clinic * 0.2 + (med ? 0.2 + med.skill * 0.12 : 0) + GL.dom("mend"), rec = 9 + s.fac.kitchen * 3 + s.fac.baths * 4 + (cook ? 2 + cook.skill : 0);
    const moodBase = 48 + s.fac.cells * 2 + s.fac.kitchen * 2 + s.fac.baths * 3 + (cook ? 2 + cook.skill * 2 : 0) + GL.dom("morale") + G.human * 0.1 + (GL.Hall ? GL.Hall.lift(s) : 0), man = S.has(s, "manager");
    s.roster.forEach((id) => {
      const f = G.fighters[id]; if (!f) return;
      GL.healDay(f, heal).forEach((i) => GL.hist(f, "Recovered from " + i.name.toLowerCase() + "."));
      f.cond = U.clamp(f.cond + rec, 0, 100);
      /* the steward sends the worn out to bed, and gets them up again */
      if (man && f.cond < 38 && f.reg !== "rest") { f.was = f.reg; f.reg = "rest"; } else if (man && f.was && f.cond > 82) { f.reg = f.was; delete f.was; }
      S.train(s, f); if (GL.Empire) GL.Empire.study(s, f);
      let tgt = moodBase + f.traits.reduce((n, t) => n + (GL.TRAITS[t].mood || 0), 0) + (f.status === "slave" ? -10 : f.status === "free" ? 8 : 0) + (f.reg === "rest" ? 4 : 0) - f.inj.length * 5;
      const bs = Object.keys(f.bonds).filter((x) => s.roster.includes(x)).map((x) => f.bonds[x]); tgt += U.clamp(bs.reduce((a, b) => a + b, 0) * 0.08, -12, 12);
      if (G.day - (f.lastFight || f.joined) > 30) tgt -= 6;
      f.morale = U.clamp(f.morale + (tgt - f.morale) * 0.06, 0, 100);
      const lk = f.traits.reduce((n, t) => n * (GL.TRAITS[t].loyal || 1), 1) * (1 + s.fac.shrine * 0.15 + GL.dom("loyal"));
      f.loyalty = U.clamp(f.loyalty + (f.morale - 46) * 0.006 * (f.morale > 46 ? lk : 1 / lk), 0, 100);
    });
    if (s.roster.length > 1 && R.chance(0.22 + s.roster.length * 0.015)) S.scene(s);
    const sm = S.has(s, "smith"); if (sm && R.chance(0.02 + sm.skill * 0.015 + s.fac.armoury * 0.006)) { const it = GL.rollItem(4 + sm.skill * 4 + s.fac.armoury, { luck: 0.05 }); G.inv.push(it); GL.news(sm.name + ", your armorer, finished a piece: " + GL.QUAL[it.q].name + " " + GL.itemName(it) + ".", "school"); }
  };
  /* small moments between fighters: these build the friendships and feuds */
  const GOOD = [["{a} taught {b} a footwork trick at dusk.", 9], ["{a} and {b} split a jug of bad wine and a worse song.", 10], ["{b} woke shouting. {a} sat up with him until dawn.", 14], ["{a} carved a small charm for {b}.", 11], ["{a} took {b}'s turn at the water cart.", 8], ["{a} and {b} beat the whole yard at dice, together.", 9]];
  const BAD = [["{a} and {b} argued over a sleeping place.", -9], ["{a} hit {b} after the bell, and not by accident.", -13], ["{a} mocked {b}'s last bout at dinner.", -11], ["{b} accused {a} of stealing a bronze ring.", -12], ["{a} and {b} will not train side by side.", -8]];
  S.scene = (s) => {
    const G = GL.G, [a, b] = R.shuffle(s.roster).slice(0, 2).map((x) => G.fighters[x]), cur = a.bonds[b.id] || 0;
    let p = 0.6 + cur / 160 + (a.morale + b.morale - 110) / 300; if (a.origin === b.origin) p += 0.12;
    [a, b].forEach((x) => { if (x.traits.includes("kind")) p += 0.12; if (x.traits.includes("brutal") || x.traits.includes("hothead")) p -= 0.12; if (x.traits.includes("proud")) p -= 0.05; });
    if (S.has(s, "guard")) p += 0.08;
    const [t, v] = R.pick(R.chance(p) ? GOOD : BAD), txt = t.replace("{a}", a.name).replace("{b}", b.name).replace("{b}", b.name).replace(/sat up with him/, "sat up with them");
    GL.bond(a, b, v); GL.news(txt, "school");
    const n = a.bonds[b.id] || 0;
    if (cur < 45 && n >= 45) { GL.hist(a, "Counts " + b.name + " as a friend."); GL.hist(b, "Counts " + a.name + " as a friend."); }
    if (cur > -45 && n <= -45) { GL.hist(a, "Has a feud with " + b.name + "."); GL.hist(b, "Has a feud with " + a.name + "."); }
    if (n < -60 && !S.has(s, "guard") && R.chance(0.25)) { GL.injure(b, "head", 1); GL.news(a.name + " and " + b.name + " came to blows. " + b.name + " is hurt.", "school"); }
  };
  S.bill = (s) => {
    const G = GL.G, up = 1 + GL.dom("upkeep") - GL.buff("tax") - (S.has(s, "manager") ? 0.03 + S.has(s, "manager").skill * 0.03 : 0), fs = s.roster.map((x) => G.fighters[x]);
    return { food: Math.round(fs.length * 11 * up), wages: Math.round(fs.reduce((n, f) => n + GL.wage(f), 0) * up), staff: Math.round(s.staff.reduce((n, x) => n + x.wage, 0) * up), house: Math.round((30 + Object.values(s.fac).reduce((a, b) => a + b, 0) * 7) * up) };
  };
  S.week = () => {
    const G = GL.G; if (!G.schools.length) return;
    let tot = 0;
    G.schools.forEach((s) => {
      const b = S.bill(s), n = b.food + b.wages + b.staff + b.house; tot += n;
      GL.pay(-n, s.name + ": food, wages, repairs", "upkeep"); s.rep += s.fac.hall;
      s.roster.forEach((id) => { const f = G.fighters[id]; f.age += 8 / 365; });
    });
    if (G.spons) { const v = Math.round(G.spons.pay * (1 + GL.dom("spons") + G.schools.reduce((n, s) => Math.max(n, s.fac.hall), 0) * 0.12)); GL.pay(v, "Sponsor: " + G.spons.name, "sponsor"); if (--G.spons.weeks <= 0) { GL.news("Your agreement with " + G.spons.name + " has ended."); G.spons = null; } }
    if (GL.buff("grain")) GL.pay(260, "Grain contract", "deals");
    G.arenas.forEach((c) => GL.Empire.night(c));
    if (G.money < 0) {
      G.debt = (G.debt || 0) + 1; GL.crew().forEach((f) => { f.morale = U.clamp(f.morale - 10, 0, 100); f.loyalty = U.clamp(f.loyalty - 6, 0, 100); });
      GL.toast("You cannot meet your bills. Morale is falling.", "bad");
    } else G.debt = 0;
    /* people leave when they have had enough */
    G.schools.forEach((s) => s.roster.slice().forEach((id) => {
      const f = G.fighters[id]; if (f.loyalty > 12 || f.morale > 30 || !R.chance(0.3)) return;
      if (f.status === "slave") { GL.news(f.name + " went over the wall in the night.", "school"); } else GL.news(f.name + " broke the contract and left.", "school");
      GL.toast(f.name + " has left " + s.name + ".", "bad"); S.release(f);
    }));
    return tot;
  };
  S.build = (s, k) => { const G = GL.G, l = s.fac[k]; if (l >= GL.FAC_MAX) return "Already as good as it can be."; const c = S.facCost(k, l); if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, GL.FAC[k].name + " improved, " + s.name, "build"); s.fac[k]++; return null; };
  S.facCost = (k, l) => Math.round(GL.facCost(k, l) * (1 + GL.dom("buy")) / 10) * 10;
  /* fighters carry the armory's edge into the arena */
  S.prep = (f) => { const s = GL.G.schools.find((q) => q.roster.includes(f.id)); const src = s || (f.id === "me" ? GL.school() : null); f.bonus = src ? { dmg: src.fac.armoury * 0.02 } : null; };

  /* ---- games you put on yourself (munera) ---- */
  S.MUN = {
    pairs: { name: "Bouts", opt: [["Three pairs", 3], ["Five pairs", 5], ["Eight pairs", 8]] }, stars: { name: "Fighters", opt: [["Local men", 0], ["Known names", 1], ["Champions", 2]] },
    beasts: { name: "Beast hunt", opt: [["None", 0], ["Wolves and boar", 1], ["Lions and bears", 2]] }, show: { name: "Spectacle", opt: [["Plain sand", 0], ["Awnings and music", 1], ["Scenery and perfume", 2]] },
    notice: { name: "Publicity", opt: [["Word of mouth", 0], ["Painted walls", 1], ["Heralds in every town", 2]] }, entry: { name: "Entry", opt: [["Free to all", 0], ["Fair price", 1], ["Dear", 2]] },
  };
  S.munCost = (c, m) => { const T = GL.CITIES[c].tier, own = GL.G.arenas.includes(c); return Math.round((own ? 0 : 500 * T) + m.pairs * (150 + m.stars * 260) * (0.7 + T * 0.3) + [0, 700, 1900][m.beasts] + [0, 450, 1500][m.show] * (0.7 + T * 0.2) + [0, 200, 650][m.notice]); };
  S.munPlan = (c, m) => { const G = GL.G, T = GL.CITIES[c].tier, ven = GL.Empire && G.arenas.includes(c) ? GL.Empire.ven(c) : null, q = m.pairs * 0.5 + m.stars * 2.2 + m.beasts * 1.7 + m.show * 1.6 + (m.main ? 1.5 + (GL.F(m.main)?.elo || 1000) / 900 : 0); const pull = U.clamp(0.24 + q * 0.055 + m.notice * 0.11 + Math.min(0.2, G.fame / 3000) - m.entry * 0.1 + (ven ? ven.rep / 900 : 0) + ((G.stage || 0) >= 7 ? 0.12 : 0), 0.1, 1); const seats = Math.round(GL.SEATS[T] * (1 + (ven ? ven.seat * 0.25 : 0))); return { q, crowd: Math.round(seats * pull / 100) * 100, seats, take: Math.round(seats * pull * [0, 0.26, 0.42][m.entry]) }; };
  S.munRun = () => {
    const G = GL.G, m = G.munus, p = S.munPlan(m.city, m), luck = R.f(0.85, 1.15), T = GL.CITIES[m.city].tier; G.munus = null; G.st.munera++;
    const take = Math.round(p.take * luck * (1 + GL.dom("gate"))); if (take) GL.pay(take, "Gate at your games, " + GL.CITIES[m.city].name, "arena-own");
    const inf = Math.round((p.q * 0.9 + (m.entry === 0 ? 8 : 0)) * T * 0.35), fame = Math.round(p.q * T * 1.6 * luck);
    const S2 = { m, take, crowd: Math.round(p.crowd * luck), out: GL.fx({ fame, inf, fac: { plebs: Math.round((m.entry === 0 ? 6 : m.entry === 1 ? 2 : -3) + p.q * 0.4) }, rep: Math.round(fame * 0.6) }), notes: [] };
    if (m.main && GL.F(m.main)) { const f = GL.F(m.main), foe = G.titles[m.city] && G.titles[m.city] !== m.main && GL.F(G.titles[m.city]); S2.match = null; if (foe && Math.abs(Math.log(GL.power(foe) / GL.power(f))) < 0.4) S2.match = B(f, m, [foe.id]); else S2.match = B(f, m, [GL.Bouts.findFoe(f, { k: 1, city: m.city }).id]); }
    if (luck > 1.1) S2.notes.push("The afternoon ran like water. People are still talking about it."); if (luck < 0.9) S2.notes.push("It rained, two awnings came down and a lion went to sleep. The crowd was forgiving, mostly.");
    GL.news("You gave games at " + GL.CITIES[m.city].name + " before " + U.num(S2.crowd) + " people.", "title");
    return S2;
  };
  const B = (f, m, foes) => { const G = GL.G, x = { id: GL.newId("m"), type: "duel", city: m.city, tier: GL.CITIES[m.city].tier, day: G.day, for: f.id === "me" ? "me" : "school", lvl: f.lvl, lethal: 0, foes, who: f.id, purse: 0, name: "Main bout of your games" }; x.purse = Math.round(GL.Bouts.TPAY[x.tier] * 0.4); return x; };
  S.arenaCost = (c) => { const d = GL.G.arDeal, k = d && d.c === c && d.until >= GL.G.day ? 0.7 : 1; return Math.round((GL.CITIES[c].tier * GL.CITIES[c].tier * 4500 + 9000) * k / 100) * 100; };
})(globalThis.GL);
