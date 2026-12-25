/* Gladiator · sim/bouts.js: matchmaking, match types, purses, verdicts and results. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, B = (GL.Bouts = {});
  /* pay, fame, rep multipliers. school: may be fought by one of your fighters */
  B.TYPES = {
    duel: { name: "Single Combat", pay: 1, fame: 1, d: "One against one, to submission." },
    pairs: { name: "Pair Fight", pay: 1.35, fame: 1.2, team: 2, d: "Two against two. Choose who stands beside you." },
    duo: { name: "Famous Pair", pay: 2.6, fame: 2.6, team: 2, d: "Two names that everybody knows, on the same side. When one of them does what made them famous, the other is already moving." },
    tourney: { name: "Tournament", pay: 3.2, fame: 2.4, d: "Eight enter. Three bouts in one afternoon, and wounds carry over." },
    survival: { name: "Survival", pay: 1.7, fame: 1.6, d: "They keep coming. Leave on your feet, or not at all." },
    exhibition: { name: "Exhibition", pay: 0.55, fame: 0.7, blunt: 1, d: "Blunted weapons. First to ten touches, and heavy blows count twice." },
    rivalry: { name: "Rivalry Match", pay: 1.5, fame: 1.8, d: "Everybody knows why this one is happening." },
    champion: { name: "Championship", pay: 2.6, fame: 3, d: "For the title of the city." },
    odds: { name: "Against the Odds", pay: 1.9, fame: 1.9, d: "One against several." },
    hunt: { name: "Beast Hunt", pay: 1.25, fame: 1.2, d: "The morning show. They have not been fed." },
    blood: { name: "First Blood", pay: 0.8, fame: 0.85, safe: 1, d: "The editor is saving his fighters. Whoever is first beaten down to half their strength has lost, and walks home." },
    bridge: { name: "Bridge Fight", pay: 1.25, fame: 1.5, safe: 1, d: "Two fighters on a wooden bridge over a flooded trench. Knock them into the water, or beat them down. Bashes, kicks and heavy blows push hardest." },
    melee: { name: "Battle in Troops", pay: 1.6, fame: 1.5, d: "Three against three, all at once. The editor chooses who stands with you, and you will not know their names until afterwards." },
    last: { name: "Last One Standing", pay: 1.7, fame: 1.7, d: "Four walk in, each against all the others. You may stand back and let them tire. The crowd will notice, but it will also remember who was still there at the end." },
    night: { name: "Torchlight Games", pay: 1.3, fame: 1.4, theme: "night", d: "Fought after dark by torchlight. Parries are harder to judge." },
    myth: { name: "Myth on the Sand", pay: 1.45, fame: 1.7, theme: "myth", d: "The editor has dressed the bout as a legend. Style pays double here." },
    rain: { name: "Storm Games", pay: 1.2, fame: 1.2, theme: "rain", d: "Nobody dared postpone. Heavy sand, hard going." },
  };
  B.TPAY = [0, 380, 780, 1250, 1800, 2700];
  const MYTHS = ["Achilles and Hector", "Theseus in the Labyrinth", "Hercules at the Crossroads", "The Fall of Troy", "Perseus and the Sea King"];
  const PAIR = { murmillo: ["thraex", "hoplomachus"], thraex: ["murmillo", "hoplomachus"], retiarius: ["secutor", "murmillo"], secutor: ["retiarius"], hoplomachus: ["murmillo", "thraex", "dimachaerus", "crupellarius"], crupellarius: ["hoplomachus", "retiarius", "thraex"], dimachaerus: ["hoplomachus", "dimachaerus", "thraex"], provocator: ["provocator", "provocator", "murmillo"], eques: ["eques", "eques", "essedarius"], sagittarius: ["sagittarius", "murmillo", "hoplomachus"], laquearius: ["murmillo", "scissor", "thraex"], essedarius: ["essedarius", "secutor", "eques"], scissor: ["retiarius", "retiarius", "laquearius"] };
  const WT = { Heavy: 3, Medium: 2, Light: 1 };
  const kg = (f) => WT[GL.CLASSES[f.cls].wt];

  /* Matchmaking: power, reputation (elo), style, weight, history. Returns the fighter and the reasons. */
  B.findFoe = (f, o = {}) => {
    const G = GL.G, target = GL.power(f) * (o.k || 1), busy = new Set([...(o.not || []), ...G.booked.concat(G.offers).flatMap((m) => m.foes || [])]);
    let pool = Object.values(G.fighters).filter((x) => x.house && x.id !== f.id && !busy.has(x.id) && !GL.isMine(x.id) && !(x.house === "corvinus" && f.house === "corvinus") && GL.fit(x) && x.id !== "orcus");
    if (o.house) pool = pool.filter((x) => x.house === o.house);
    const sc = (x) => {
      const p = GL.power(x), off = Math.log(p / target) / 0.13;
      let s = Math.exp(-off * off);
      if (PAIR[f.cls].includes(x.cls)) s *= 1.9;
      if (x.cls === f.cls) s *= 0.55;
      s *= 1 - Math.abs(kg(x) - kg(f)) * 0.08;
      s *= Math.exp(-Math.abs(x.elo - f.elo) / 420);
      if (G.nem[x.id]) s *= 1 + G.nem[x.id] * 0.8;
      if (o.city && GL.houseDef(x.house).city === o.city) s *= 1.5;
      if ((x.met || -99) > G.day - 25) s *= 0.25;
      return s;
    };
    let best = pool.length ? R.w(pool, (x) => Math.pow(sc(x), 1.5)) : null;
    if (!best || Math.abs(Math.log(GL.power(best) / target)) > 0.24) best = B.stranger(f, target);
    return best;
  };
  /* A local volunteer or condemned man, made to measure */
  /* men hired by the dozen: less health and a weaker arm than their level would suggest. k: 1 is a proper fighter */
  B.soft = (k) => ({ hp: -(1 - Math.min(1, k)), dmg: -(1 - Math.min(1, k)) * 0.8 });
  B.stranger = (f, target, extra = {}) => {
    const G = GL.G; let best = null, bd = 9, off = 0;
    for (let i = 0; i < 12; i++) {
      const lvl = Math.max(1, Math.ceil(f.lvl * 0.3), f.lvl + off + R.i(-3, 2)), x = GL.makeFighter({ lvl, cls: R.chance(0.65) ? R.pick(PAIR[f.cls]) : undefined, status: "free", ...extra });
      const d = Math.abs(Math.log(GL.power(x) / target)); if (d < bd) { bd = d; best = x; }
      if (d > 0.1) off += GL.power(x) > target ? -2 : 1; /* too strong or too weak: look further down, or up */
    }
    best.house = null; best.temp = 1; G.fighters[best.id] = best;
    return best;
  };
  B.why = (f, x) => {
    const G = GL.G, r = [], d = GL.power(x) / GL.power(f);
    if (G.nem[x.id]) r.push("Unfinished business between you");
    if (PAIR[f.cls].includes(x.cls)) r.push("A classic pairing of styles");
    if (kg(x) === kg(f)) r.push("Well matched in weight"); else r.push(kg(x) > kg(f) ? "They bring the heavier armor" : "You bring the heavier armor");
    if (Math.abs(x.w - f.w) < 4) r.push("Similar number of victories"); else r.push(x.w > f.w ? "More experienced" : "Less experienced");
    if (d > 1.08) r.push("Better equipped or stronger"); else if (d < 0.92) r.push("The weaker fighter on paper");
    for (const c in G.titles) if (G.titles[c] === x.id) r.unshift("Holds the title " + GL.CITIES[c].title);
    return r.slice(0, 4);
  };
  B.diff = (p) => (p > 0.68 ? ["Favorable", "good"] : p > 0.52 ? ["Even", ""] : p > 0.36 ? ["Hard", "warn"] : ["Brutal", "bad"]);
  B.chance = (m, f) => {
    if (m.type === "hunt" || m.type === "survival") return m.type === "hunt" ? (m.beasts ? GL.Wild.odds(m.beasts) : 0.78) : 0.56;
    const foes = (m.foes || []).map(GL.F).filter(Boolean); if (!foes.length) return 0.5;
    if (m.type === "tourney") return foes.reduce((p, x) => p * Math.pow(GL.odds(f, x), 3 / foes.length), 1);
    const with_ = m.ally && GL.F(m.ally); let p = foes.reduce((s, x) => s + (with_ ? (GL.odds(f, x) + GL.odds(with_, x)) / 2 : GL.odds(f, x)), 0) / foes.length;
    /* two against two: a small edge counts twice, because the first to win helps the other */ if (m.type === "pairs" || m.type === "duo") { const q = U.clamp(p, 0.02, 0.98); return U.clamp(1 / (1 + Math.exp(-(Math.log(q / (1 - q)) * 2.2 + (m.type === "duo" ? -0.6 : 0)))), 0.02, 0.97); }
    if (m.type === "odds") p *= 0.74; if (m.type === "last") p *= 0.75;
    return p;
  };

  /* Build one offer. f: whom it is made for ('me' or a school fighter). */
  B.make = (f, o = {}) => {
    const G = GL.G, city = o.city || G.city, C = GL.CITIES[city], tier = o.tier || C.tier, t = o.type || "duel", T = B.TYPES[t], D = GL.DIFF[G.diff].foe;
    const day = o.day ?? G.day + R.i(2, 8), m = { id: GL.newId("m"), type: t, city, tier, day, for: f.id === "me" ? "me" : "school", lvl: f.lvl, lethal: 0, note: "" };
    if (t === "rain") m.cond = "slick"; else if (t !== "exhibition" && t !== "night" && f.lvl > 1 && R.chance(0.42)) { const l = GL.condsAt(city, m.day || G.day); if (l.length) m.cond = R.pick(l); }
    const k = (o.k || R.pick([0.82, 0.92, 1, 1.12])) * D * (tier >= 4 ? 1.05 : 1) * (f.id === "me" ? Math.min(1, 0.86 + f.lvl * 0.02) : 1);
    if (t === "duel" || t === "rivalry" || t === "exhibition" || t === "night" || t === "myth" || t === "rain" || t === "blood" || t === "bridge") m.foes = [(o.foe || B.findFoe(f, { k, city, house: o.house })).id];
    if (t === "champion") { m.foes = [G.titles[city]]; m.lethal = R.chance(0.25) ? 1 : 0; }
    if (t === "pairs") { const a = B.findFoe(f, { k, city }), b = B.findFoe(f, { k: k * 0.95, not: [a.id], house: a.house || undefined }); m.foes = [a.id, b.id]; m.ally = null; }
    if (t === "duo") { const u = GL.DUOS.find((x) => x.id === o.duo) || GL.DUOS[0]; m.foes = u.who.slice(); m.duo = u.id; m.name = u.name; m.ally = null; }
    if (t === "odds") { const n = f.lvl > 8 && R.chance(0.35) ? 3 : 2; m.foes = []; for (let i = 0; i < n; i++) m.foes.push(B.stranger(f, GL.power(f) * D * (n === 3 ? 0.48 : 0.62)).id); m.foes.forEach((id) => { GL.F(id).bonus = B.soft(n === 3 ? 0.55 : 0.7); }); }
    if (t === "melee") { m.foes = []; const K = R.shuffle ? R.shuffle(GL.CLASS_IDS.slice()) : GL.CLASS_IDS.slice().sort(() => R.next() - 0.5); for (let i = 0; i < 3; i++) m.foes.push(B.stranger(f, GL.power(f) * D * (i ? 0.84 : 0.96) * (o.k || 1), { cls: K[i] }).id); }
    if (t === "tourney") { m.foes = []; for (let i = 0; i < 7; i++) m.foes.push(B.findFoe(f, { k: D * R.f(0.74, 1.06), not: m.foes }).id); }
    if (t === "hunt") m.beasts = R.pick(f.lvl < 4 ? [["wolf"], ["wolf", "wolf"], ["boar"]] : f.lvl < 9 ? [["wolf", "wolf", "wolf"], ["lion"], ["boar", "wolf"], ["leopard"], ["leopard", "wolf"]] : f.lvl < 16 ? [["lion", "wolf", "wolf"], ["bear"], ["boar", "boar"], ["bull"], ["leopard", "leopard"]] : [["bear", "wolf"], ["lion", "lion"], ["lion", "boar", "wolf"], ["bull", "leopard"], ["bull", "wolf", "wolf"]]);
    if (t === "survival") m.waves = Math.min(6, 3 + Math.floor(f.lvl / 6));
    if (T.theme === "myth") m.sub = R.pick(MYTHS);
    m.purse = Math.round((B.TPAY[tier] * T.pay * R.f(0.86, 1.16) * (0.75 + Math.min(0.9, f.lvl * 0.035)) * (0.75 + k * 0.28)) / 10) * 10;
    if (R.chance(0.12) && t === "duel" && f.lvl > 4) { m.lethal = 1; m.purse = Math.round(m.purse * 1.6); }
    return m;
  };
  B.title = (m) => (m.name ? m.name : m.type === "champion" ? GL.CITIES[m.city].title : m.sub ? m.sub : B.TYPES[m.type].name);
  /* what reaches your own purse */
  B.share = (m) => { const G = GL.G; if (G.phase === "slave") return 0.5 * (1 + (G.flags.share ? 0.2 : 0)); return m.for === "school" ? 0.6 * (1 + GL.dom("gate")) : 1; };
  B.purse = (m, f) => Math.round(m.purse * B.share(m) * (1 + (GL.modsOf(f).purse || 0) + Math.min(0.4, GL.G.fame / 3000) + GL.buff("purse") + (m.for === "school" && GL.pop ? GL.pop(f) / 400 : 0)));

  /* on the day the sky has the last word: a storm in the city is mud in the arena, and a heat wave is a heat wave */
  B.sky = (m) => { if (m.wx || !GL.Town || !m.city || ["bridge", "night", "rain", "exhibition"].includes(m.type)) return m; m.wx = 1; const w = GL.Town.now(m.city); if (w === "storm") m.cond = "mud"; else if (w === "heat") m.cond = "heat"; return m; };
  B.prepare = (m) => { const P = m.cond && GL.CONDS[m.cond].prep; if (!P || m.prep || GL.G.money < P.cost) return false; if (P.cost) GL.pay(-P.cost, P.n, "other"); m.prep = 1; GL.G.st.preps = (GL.G.st.preps || 0) + 1; return true; };
  /* two of yours side by side: friends watch each other's backs, and those who cannot stand each other do not */
  B.tie = (m) => { const f = GL.F(m.who || "me"), a = m.ally && GL.F(m.ally); if (!f || !a) return 0; const v = (f.bonds && f.bonds[a.id]) || (a.bonds && a.bonds[f.id]) || 0; return v >= 35 ? 1 : v <= -30 ? -1 : 0; };
  /* The engine setup for a match; extra for tournament rounds */
  B.config = (m, ctrl = "human", o = {}) => {
    const G = GL.G, f = GL.F(m.who || "me"), T = B.TYPES[m.type], d = GL.DIFF[G.diff], list = [];
    const tie = B.tie(m); B.sky(m); list.push({ f, team: 0, ctrl, hpFrac: o.hp ?? 1, furor: 0, edge: tie * 0.1, prep: m.prep ? 1 : 0 });
    if (m.ally && GL.F(m.ally)) list.push({ f: GL.F(m.ally), team: 0, edge: tie * 0.1, prep: m.prep ? 1 : 0 });
    const foes = o.foes || (m.foes || []).map((x) => GL.F(x) || B.stranger(f, GL.power(f) * 0.95));
    if (m.beasts) GL.Wild.herd(m.beasts, f.lvl, m.day).forEach((b, i) => list.push({ beast: b, team: 1, x: E.W / 2 + 250 + i * 90, z: 40 + i * 65 }));
    else if (m.type !== "survival") foes.forEach((x) => list.push({ f: x, team: 1, knows: G.hab && f.id === "me" && (G.nem[x.id] >= 1 || x.famous) ? G.hab : null, edge: (G.diff === "iron" ? 0.08 : G.diff === "story" ? -0.12 : 0) - (f.id === "me" && f.lvl < 3 ? 0.14 : 0) }));
    const cfg = { fighters: list, blunt: !!T.blunt || m.blunt, seed: (G.seed + G.day * 977 + m.day * 31 + (o.round || 0) * 7) >>> 0, theme: T.theme || m.theme, dark: T.theme === "night", cond: m.cond || "", tie, wish: ctrl === "human" && !(T.blunt || m.blunt) && f.lvl > 1, limit: T.blunt ? 90 : 240 };
    if (m.type === "duo") cfg.duo = 1;
    if (m.type === "melee") for (let i = 0; i < 2; i++) list.splice(1, 0, { f: B.stranger(f, GL.power(f) * 0.86), team: 0 });
    if (m.type === "blood") cfg.first = 0.5; if (m.type === "bridge") { cfg.ring = 300; cfg.cond = ""; }
    if (T.blunt || m.blunt) cfg.touch = m.touch || 10;
    if (m.type === "survival") {
      const mk = (k) => { const x = B.stranger(f, GL.power(f) * k * d.foe); x.bonus = B.soft(k * 0.95); return { f: x, team: 1 }; };
      list.push(mk(0.5)); cfg.waves = [];
      for (let i = 1; i < m.waves; i++) cfg.waves.push(i % 3 === 2 ? [mk(0.38), mk(0.38)] : i === m.waves - 1 ? [mk(0.74)] : [mk(0.5 + i * 0.04)]);
    }
    return cfg;
  };
  const E = GL.Engine;
  /* read the finished engine */
  B.outcome = (g) => {
    const c = g.list[0], foes = g.list.filter((x) => x.team > 0);
    return { win: g.winner === 0, hp: c.hp / c.st.maxHp, favor: Math.round(c.favor), time: g.t, stats: c.stats, wounds: Object.keys(c.wounds), byTime: g.byTime, wave: g.wave, wishes: g.wishes, hab: c.hab, low: c.low, used: Object.keys(c.used).length, wet: c.out ? 1 : 0,
      foes: foes.filter((x) => x.src).map((x) => ({ id: x.src.id, down: x.state === "down", favor: x.favor, hp: x.hp / x.st.maxHp, wounds: Object.keys(x.wounds) })), allies: g.list.slice(1).filter((x) => x.team === 0).map((x) => ({ id: x.src.id, down: x.state === "down", hp: x.hp / x.st.maxHp })) };
  };
  B.quick = (m, o) => B.outcome(E.auto(B.config(m, "ai", o)));

  /* Would the crowd spare the loser? 0..1 */
  B.mercy = (fav, f, tier) => U.clamp(0.32 + fav / 110 + Math.min(0.2, f.w * 0.012) + (f.famous ? 0.15 : 0) - tier * 0.02, 0.1, 0.97);

  /* Apply a finished bout. o.verdict: 'spare' | 'kill' for the beaten foe. Returns a summary for the result screen. */
  B.apply = (m, out, o = {}) => {
    const G = GL.G, f = GL.F(m.who || "me"), mine = f.id === "me", T = B.TYPES[m.type], S = { win: out.win, lines: [], f, m, out, money: 0, xp: 0, fame: 0, rep: 0 };
    const foes = (o.foes || m.foes || []).map((x) => GL.F(typeof x === "string" ? x : x?.id)).filter(Boolean), last = !o.round || o.round === 3, avgL = foes.length ? foes.reduce((n, x) => n + x.lvl, 0) / foes.length : f.lvl;
    G.st.fights += mine ? 1 : 0;
    /* whom you have met on the sand: the class page remembers it */
    if (mine) for (const x of foes) if (GL.CLASSES[x.cls]) { G.met = G.met || {}; const q = G.met[x.cls]; if (!q && x.cls !== f.cls) S.lines.push("The first " + GL.CLASSES[x.cls].name.toLowerCase() + " you have met. Now you can watch two masters of it, under Training, Class."); const r = q || [0, 0]; r[0]++; if (out.win) r[1]++; G.met[x.cls] = r; }
    /* records and ranking */
    if (T.blunt || m.blunt) S.lines.push(out.win ? "The judges count your touches and raise your arm." : "The judges give it to the other side.");
    else foes.forEach((x) => { const r = out.foes.find((y) => y.id === x.id) || {}; elo(f, x, out.win, foes.length); if (out.win) { f.w += x === foes[0] ? 1 : 0; x.l++; } else { if (m.type !== "last" || !r.down) x.w++; if (x === foes[0]) f.l++; } x.met = G.day; x.cond = 40; if (r.down && !T.safe) (r.wounds.length ? r.wounds : ["torso"]).slice(0, 1).forEach((z) => GL.injure(x, z, R.chance(0.3) ? 2 : 1)); });
    if (!foes.length) { if (out.win) f.w++; else f.l++; }
    /* the beaten man's fate */
    if (out.win && foes.length && !(T.blunt || m.blunt) && m.type !== "survival") {
      const x = foes[0], r = out.foes[0] || { favor: 40 };
      const crowd = B.mercy(r.favor, x, m.tier) > 0.5;
      let v = m.league || T.safe ? "spare" : m.lethal ? "kill" : o.verdict || (R.chance(B.mercy(r.favor, x, m.tier) + 0.25) ? "spare" : "kill");
      if (x.id === "orcus" || x.id === "ferox" || x.id === "bato") v = o.verdict === "kill" ? "kill" : "spare";
      S.verdict = v; S.foe = x.name; S.who = x;
      if (v === "kill") {
        f.k++; if (mine) { G.st.kills++; G.human = U.clamp(G.human - (m.lethal ? 1 : crowd ? 5 : 2), -100, 100); }
        const h = x.house && GL.house(x.house); if (h) h.att = U.clamp(h.att - 14, -100, 100);
        if (!m.lethal && crowd && mine) { S.fame -= 4; S.lines.push("The crowd wanted " + x.name + " to live. Some of them will not forget."); } else S.fame += 3;
        if (GL.free() && !m.lethal && mine) { const c = Math.round(GL.price(x) * 0.25 / 10) * 10; S.comp = c; S.lines.push("You owe the fighter's owner " + U.hs(c) + " in compensation."); }
        GL.news(x.name + " died in " + GL.CITIES[m.city].name + " at the hands of " + f.name + ".", "arena"); GL.kill(x, "in " + GL.CITIES[m.city].name + ", against " + f.name);
      } else {
        if (mine) { G.st.spared++; G.human = U.clamp(G.human + (crowd ? 1 : 3), -100, 100); }
        const h = x.house && GL.house(x.house); if (h) h.att = U.clamp(h.att + 2, -100, 100);
        if (x.house) { G.nem[x.id] = (G.nem[x.id] || 0) + (mine ? 0.5 : 0); GL.hist(x, "Beaten by " + f.name + " in " + GL.CITIES[m.city].name + ", and spared."); }
      }
    } else if (!out.win && foes[0] && mine && foes[0].house) { G.nem[foes[0].id] = (G.nem[foes[0].id] || 0) + 1; GL.hist(foes[0], "Defeated " + f.name + " in " + GL.CITIES[m.city].name + "."); }
    /* money */
    const full = B.purse(m, f), style = U.lerp(0.85, m.type === "myth" ? 1.5 : 1.25, out.favor / 100);
    if (m.type === "tourney") S.money = out.win ? (last ? full : Math.round(full * 0.08)) : Math.round(full * 0.06 * (o.round || 1));
    else if (m.type === "survival" && !out.win) S.money = Math.round(full * 0.6 * (out.wave - 1) / m.waves);
    else S.money = Math.round(out.win ? full * style : full * 0.2);
    /* the editor pays for a crowd that got what it shouted for */
    if (out.wishes && !(T.blunt || m.blunt)) { const w = Math.round(full * 0.07 * out.wishes / 5) * 5; S.wish = w; S.money += w; S.lines.push("The stands shouted for something " + (out.wishes === 1 ? "once" : out.wishes + " times") + ", and you gave it to them. The editor adds " + U.hs(w) + "."); }
    /* and for a win that was more than a win */
    if (out.win && out.stats && !(T.blunt || m.blunt)) { S.feats = GL.FEATS.filter((x) => x.t(out, m)); const n = S.feats.length; S.grade = GL.GRADES[Math.min(4, n)]; S.bonus = Math.round(full * 0.06 * Math.min(5, n) * (m.type === "tourney" ? 0.3 : 1) / 5) * 5; S.money += S.bonus; S.fame += n; if (mine && n) { G.st.feats = (G.st.feats || 0) + n; (G.st.feat = G.st.feat || {}); S.feats.forEach((x) => { G.st.feat[x.id] = (G.st.feat[x.id] || 0) + 1; }); } }
    /* whoever beats the famous has seen how it is done, from the closest seat there is */
    if (mine && out.win && !(T.blunt || m.blunt)) (m.type === "duo" ? foes : foes.slice(0, 1)).forEach((x) => { if (!GL.SIGNS[x.id] || (G.sigs || []).includes(x.id)) return; (G.sigs = G.sigs || []).push(x.id); S.sign = x.id; S.lines.push("You have learned " + GL.SIGNS[x.id].name + " from " + x.name + ". You can use it as your special from now on: Fighters, You, Skills."); });
    if (mine && out.win && m.duo && !(G.duos || []).includes(m.duo)) { (G.duos = G.duos || []).push(m.duo); const n = GL.DUOS.length - G.duos.length; S.lines.push(n ? "Famous pairs beaten: " + G.duos.length + " of " + GL.DUOS.length + "." : "There is no famous pair left in the empire that you have not beaten."); GL.hist(f, "Beat " + GL.DUOS.find((x) => x.id === m.duo).name + "."); }
    if (S.comp) S.money -= S.comp;
    /* experience, fame, reputation */
    S.xp = Math.round((out.win ? 46 + avgL * 11 : 24 + avgL * 5) * (T.blunt || m.blunt ? 0.5 : 1) * (m.type === "tourney" ? 0.7 : foes.length > 1 || m.type === "survival" ? 1.3 : 1) * (0.8 + out.favor / 250));
    const base = [0, 3, 6, 10, 15, 22][m.tier] * T.fame;
    if (last || !out.win) { S.fame += Math.round(out.win ? base * (0.6 + out.favor / 110) * (m.type === "tourney" ? 1 : 1) : -base * 0.18 + out.favor / 40); S.rep = Math.round(out.win ? base * 1.15 * (foes[0] && foes[0].famous ? 1.4 : 1) : -base * 0.25); }
    if (!mine) { S.fame = Math.round(S.fame * 0.35); S.rep = Math.round(S.rep * 0.5); }
    const up = GL.addXp(f, S.xp); S.up = up;
    if (mine && out.win) G.domSp += 0;
    if (S.money) GL.pay(S.money, (mine ? "" : f.name + ": ") + B.title(m) + ", " + GL.CITIES[m.city].name, "arena");
    G.fame = Math.max(0, G.fame + S.fame); G.rep = Math.max(0, G.rep + S.rep);
    G.fac.plebs = U.clamp(G.fac.plebs + (out.win ? out.favor / 60 : 0), -100, 100);
    /* wear and wounds */
    f.cond = U.clamp(f.cond - (T.blunt || m.blunt ? 18 : 30) - (1 - out.hp) * 26, 5, 100);
    if (!(T.blunt || m.blunt)) {
      if (!T.safe) out.wounds.forEach((z) => { const i = GL.injure(f, z, out.hp < 0.12 && R.chance(0.4) ? 2 : 1); if (i) S.lines.push((mine ? "You carry a wound: " : f.name + " carries a wound: ") + i.name.toLowerCase() + "."); });
      if (!out.win && !out.byTime && !T.safe) { const i = GL.injure(f, R.pick(["torso", "arm", "legs", "head"]), R.chance(0.35) ? 3 : 2); if (i) S.lines.push("Serious injury: " + i.name.toLowerCase() + ", " + U.plural(Math.ceil(i.days), "day") + " to heal."); }
    }
    /* your fighter's own fate and feelings */
    if (!mine) {
      G.st.teamWins += out.win ? 1 : 0; f.streak = out.win ? (f.streak || 0) + 1 : 0; f.lastFight = G.day;
      f.morale = U.clamp(f.morale + (out.win ? 9 : -10), 0, 100); f.loyalty = U.clamp(f.loyalty + (out.win ? 2 : -1), 0, 100);
      GL.hist(f, (out.win ? "Won" : "Lost") + " " + (foes[0] ? "against " + foes[0].name : "a " + T.name.toLowerCase()) + " in " + GL.CITIES[m.city].name + ".");
      const s = G.schools.find((q) => q.roster.includes(f.id)); if (s) s.rep = Math.max(0, s.rep + (out.win ? m.tier * 1.5 : -1));
      if (!out.win && !out.byTime && !T.blunt && !T.safe && !m.beasts && !m.league) {
        const med = s ? s.fac.clinic * 0.03 + (s.staff.some((q) => q.job === "medicus") ? 0.08 : 0) : 0, p = (m.lethal ? 0.6 : 1 - B.mercy(out.favor, f, m.tier)) * 0.42 - med;
        if (R.chance(Math.max(0.01, p))) { S.died = 1; S.lines.push(f.name + " did not leave the arena alive."); GL.news(f.name + ", of your school, was killed in " + GL.CITIES[m.city].name + ".", "arena"); GL.kill(f, "in the arena at " + GL.CITIES[m.city].name); }
      }
    } else {
      G.home = { d: G.day, w: out.win ? 1 : 0, hp: U.clamp(out.hp ?? 1, 0, 1) };
      G.hab = out.hab || G.hab; const st = G.st, add = (k, v) => { st[k] = (st[k] || 0) + (v || 0); }; add("guards", out.stats.block); add("dodges", out.stats.dodge); add("feints", out.stats.feints); add("wishes", out.wishes); if (m.beasts && out.win) add("hunts", 1); if (m.type === "last" && out.win) add("lasts", 1);
      G.st.parries += out.stats.parry; G.st.best = Math.max(G.st.best, Math.round(out.stats.big));
      if (out.win) { G.st.wins++; G.st.streak++; G.me.morale = U.clamp(G.me.morale + 5, 0, 100); } else { G.st.streak = 0; G.me.morale = U.clamp(G.me.morale - 7, 0, 100); }
      GL.hist(f, (out.win ? "Defeated " : "Lost to ") + (foes[0] ? foes[0].name : m.beasts ? "the beasts" : "the arena") + " in " + GL.CITIES[m.city].name + ".");
    }
    (out.allies || []).forEach((a) => { const x = GL.F(a.id); if (!x) return; x.cond = U.clamp(x.cond - 35, 5, 100); GL.addXp(x, S.xp * 0.8); if (out.win) x.w++; else x.l++; if (a.down) GL.injure(x, "torso", 1); if (x.temp) return; if (mine ? !!x : true) { GL.bond(f, x, out.win ? 12 : 3); if (out.win) x.morale = U.clamp(x.morale + 6, 0, 100); } });
    /* titles */
    if (m.type === "champion" && !(T.blunt)) {
      if (out.win) { const def = G.titles[m.city] === f.id; G.titles[m.city] = f.id; S.lines.push(def ? "You keep the title of " + GL.CITIES[m.city].title + "." : "A new " + GL.CITIES[m.city].title + "!"); GL.news(f.name + " is " + GL.CITIES[m.city].title + ".", "title"); }
      else if (G.titles[m.city] === f.id && foes[0]) G.titles[m.city] = foes[0].id;
    }
    if (m.type === "tourney" && last && out.win) { if (mine) G.st.tourneys++; const it = GL.rollItem(f.lvl + 3, { cls: f.cls, luck: 0.3 }); G.inv.push(it); S.item = it; GL.news(f.name + " won the tournament at " + GL.CITIES[m.city].name + ".", "title"); }
    else if (out.win && !T.blunt && R.chance(0.1 + m.tier * 0.02 + (out.favor > 85 ? 0.12 : 0))) { const it = GL.rollItem(f.lvl + 1, { cls: f.cls, luck: 0.12 }); G.inv.push(it); S.item = it; }
    if (out.win && mine && !S.item) { const g = B.issue(f); if (g) { S.item = g.it; S.word = g.say; } }
    if (out.win && m.after) GL.fx(m.after); if (!out.win && m.fail) GL.fx(m.fail);
    if (out.win && G.schools.length) { G.domXp = (G.domXp || 0) + m.tier * (mine ? 1 : 2); while (G.domXp >= 6 + (G.domLv || 0) * 3) { G.domXp -= 6 + (G.domLv || 0) * 3; G.domLv = (G.domLv || 0) + 1; G.domSp++; S.lines.push("You have learned something about running a school: one Dominus point."); } }
    if (m.story) G.flags[(out.win ? "won_" : "lost_") + m.story] = 1;
    if (mine && !out.win && !out.byTime && !(T.blunt || m.blunt || T.safe) && !m.league && GL.DIFF[G.diff].death) { if (!R.chance(m.lethal ? 0.35 : B.mercy(out.favor, f, m.tier))) S.dead = 1; }
    if (last || !out.win) finish(m);
    GL.emit("bout", S);
    return S;
  };
  function elo(a, b, win, n) { const e = 1 / (1 + Math.pow(10, (b.elo - a.elo) / 400)), d = (28 * ((win ? 1 : 0) - e)) / n; a.elo += d; b.elo -= d; }
  B.elo = elo;
  /* a school does not waste iron on somebody who may be dead by Friday. Each win, while you are owned, gets one rag replaced by something with a smith's mark on it */
  const ISSUE = [["weapon", "The armorer takes the old one out of your hand and puts this in it. “That one was for people we expected to bury.”"], ["head", "It has somebody else's dent in it. The armorer says he lived."], ["off", "“Three of these came back this month,” says the armorer. “Yours is one of the good two.”"], ["arm", "You are shown how to tie it. Then you are shown again, more slowly."], ["legs", "They are not new. They have been boiled, which is more than you have."], ["body", "The master looks you over and says a number. It is what you are worth now. Then he has this brought."], ["belt", "A fighter's belt. In the baths they will see it and move over."], ["feet", "Shoes. You had forgotten what the ground feels like when it is not trying to get in."]];
  B.issue = (f) => {
    const G = GL.G; if (G.phase !== "slave" || f.id !== "me") return null; const poor = (x) => !x || GL.BASES[x.base].poor;
    for (const [s, say] of ISSUE) { if (!poor(f.gear[s]) || G.inv.some((x) => GL.BASES[x.base].slot === s && !poor(x) && GL.canUse(f.cls, x))) continue; const id = GL.CLASSES[f.cls][GL.LISTS[s]].find((k) => !GL.BASES[k].poor && k !== "b_strap"); if (!id) continue; const it = GL.makeItem(id, 0); if (f.gear[s]) G.inv.push(f.gear[s]); f.gear[s] = it; return { it, say }; }
    return null;
  };
  function finish(m) { const G = GL.G; G.booked = G.booked.filter((x) => x.id !== m.id); Object.keys(G.fighters).forEach((id) => { const x = G.fighters[id]; if (x.temp && !G.booked.concat(G.offers).some((q) => (q.foes || []).includes(id))) delete G.fighters[id]; }); }
  B.finish = finish;
  /* the other bouts of a tournament day */
  B.round = (ids) => { const out = []; for (let i = 0; i + 1 < ids.length; i += 2) { const a = GL.F(ids[i]), b = GL.F(ids[i + 1]); if (!a || !b) { out.push((a || b)?.id); continue; } const w = R.chance(GL.odds(a, b)); elo(a, b, w, 1); (w ? a : b).w++; (w ? b : a).l++; out.push((w ? a : b).id); } return out; };
  B.accept = (m, who = "me", ally) => {
    const G = GL.G; m.who = who; if (ally) m.ally = ally;
    G.offers = G.offers.filter((x) => x.id !== m.id); G.booked.push(m); G.booked.sort((a, b) => a.day - b.day);
  };
  B.clash = (m, who) => GL.G.booked.find((x) => (x.who === who || x.ally === who) && Math.abs(x.day - m.day) < 1);
  B.forfeit = (m) => { const G = GL.G; const pen = Math.round(m.purse * 0.25); if (GL.free()) GL.pay(-Math.min(pen, Math.max(0, G.money)), "Forfeit: " + B.title(m), "arena"); G.rep = Math.max(0, G.rep - 4 * m.tier); G.fame = Math.max(0, G.fame - 3 * m.tier); if (m.fail) GL.fx(m.fail); if (m.story) G.flags["lost_" + m.story] = 1; finish(m); };
})(globalThis.GL);
