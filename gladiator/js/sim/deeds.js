/* Gladiator · sim/deeds.js: what you can do with your day. Places, people, favors, loans, cargo, the forge. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, D = (GL.Deeds = {}), S = GL.School;
  const G_ = () => GL.G, spend = (n) => { const G = G_(); if (G.ap < n) return false; G.ap -= n; return true; };
  const cool = (k, n) => { const G = G_(); G.cd = G.cd || {}; return Math.max(0, (G.cd[k] ?? -999) + n - G.day); }, mark = (k) => { const G = G_(); (G.cd = G.cd || {})[k] = G.day; };
  D.cool = cool;
  const me = (k, v) => { const M = G_().me; M[k] = U.clamp(M[k] + v, 0, 100); };

  /* ---- people: who is where today ---- */
  D.own = (c = G_().city) => G_().schools.find((s) => s.city === c);
  D.npcs = (place, city = G_().city) => {
    const G = G_(), f = G.flags, own = place === "ludus" && D.own(city), out = [];
    for (const id in GL.NPCS) {
      let [c, p] = GL.NPCS[id].where;
      if (id === "sura" && f.lost_pompeii) c = "rome";
      if (id === "maro" && f.maroStaff) { if (own) out.push(id); continue; }
      if (id === "corvus" && D.own("capua")) p = "forum";
      if (id === "philaenis" && D.own("capua")) p = "temple";
      if (id === "achil" && !G.fighters.achillia) continue;
      if (id === "achil" && D.own("capua")) p = "tavern";
      if (id === "aurelia" && !G.seen.patron) continue;
      if (id === "cotta" && (!G.seen.cotta || (f.trialDone && !f.cottaAlly))) continue;
      if ((id === "martial" || id === "laetus") && G.phase === "slave") continue;
      if ((c === "*" || c === city) && p === place && !(own && c !== "*")) out.push(id);
    }
    return out;
  };
  D.greet = (id) => { const N = GL.NPCS[id], L = GL.npcRel(id) >= 25 && N.warm ? N.warm : N.hi; return L[(G_().day + id.length) % L.length]; };
  D.ask = (id, i) => { const G = G_(), k = id + i; if (!G.talk[k]) { G.talk[k] = 1; GL.addRel(id, 4); } return GL.NPCS[id].ask[i][1]; };
  /* giving someone your time or a present */
  const LIKE = { corvus: "wine", maro: "wine", philaenis: "herbs", achil: "olives", lucia: "news", tubal: "charcoal", aurelia: "poems", cotta: "flattery", sura: "silver", varro: "wine", zosime: "silk", martial: "dinner", priestess: "oil", laetus: "news" };
  D.giftCost = (id) => ({ aurelia: 120, cotta: 150, sura: 140, zosime: 110, laetus: 120 })[id] || 30;
  D.gift = (id) => { const G = G_(), c = D.giftCost(id); if (cool("gift" + id, 4)) return "They have had enough presents for now."; if (G.money < c) return "You need " + U.hs(c) + "."; mark("gift" + id); GL.pay(-c, "A present for " + GL.NPCS[id].short, "deals"); GL.addRel(id, R.i(6, 10)); return { t: "You bring " + (LIKE[id] || "wine") + ". " + GL.NPCS[id].short + " pretends not to be pleased." }; };
  D.time = (id) => { if (cool("time" + id, 1)) return "You have already spent time together today."; if (!spend(1)) return "Your day is used up."; mark("time" + id); GL.addRel(id, R.i(4, 7)); me("morale", 4); return { t: { maro: "You rake the sand together. He corrects your raking.", philaenis: "You roll bandages. She talks about Kos, and the sea.", corvus: "He explains the ledger to you for an hour, and seems grateful that anyone listens.", achil: "You eat olives and say very little. It is good company.", lucia: "You carry barrels. She tells you things that you should not know.", tubal: "You work the bellows until your eyes sting.", martial: "He reads you nine poems. Two of them are very good.", priestess: "You read the names aloud with her, one after another.", aurelia: "You walk in her garden while she takes people apart, gently, by name." }[id] || "An hour goes by in good conversation." }; };

  /* ---- things to do in a place ---- */
  const A = {
    rest: { p: "ludus", t: "Rest", d: "Lie down before somebody makes you. Restores condition.", ap: 1, run: () => { me("cond", 16); me("morale", 2); return ["You sleep through the noise of the yard.", ["+16 condition"]]; } },
    meal: { p: "ludus", t: "Share a meal", d: "Barley, beans and other people's stories.", ap: 1, cost: 10, cd: 2, run: () => { me("morale", 6); me("cond", 6); D.mates().forEach((f) => GL.bond(G_().me, f, 3)); return ["Somebody tells the one about the senator and the ostrich. You have heard it. You laugh anyway.", ["+6 morale", "+6 condition", "Closer to the others"]]; } },
    wash: { p: "ludus", t: "Hot bath", d: "Scrape off the sand, and most of the day.", ap: 1, cd: 2, run: () => { me("cond", 12); me("morale", 4); return ["Hot room, cold plunge. For the length of one breath you belong to nobody.", ["+12 condition", "+4 morale"]]; } },
    lamp: { p: "ludus", t: "Light a lamp", d: "For the ones who are not here.", ap: 0, cd: 3, run: () => { me("morale", 5); return ["The flame stands very straight. You say the names that you know.", ["+5 morale"]]; } },
    massage: { p: "ludus", t: "See the healer", d: "Two days' healing in one hour.", ap: 1, cost: 20, if: (G) => G.me.inj.length > 0, run: (G) => { const d = GL.healDay(G.me, 2); return ["Vinegar first, then honey. You do not make a sound, mostly.", d.length ? d.map((i) => i.name + " healed") : ["Wounds close faster"]]; } },
    bath: { p: "street", t: "Visit the baths", d: "Hot room, cold plunge, all the gossip.", ap: 1, cost: 15, run: () => { me("cond", 14); me("morale", 7); return ["Half of the city's business is done here, by naked men, loudly.", ["+14 condition", "+7 morale"]]; } },
    show: { p: "street", t: "Show off for the crowd", d: "Juggle a sword and flex for coppers.", ap: 1, if: (G) => G.me.cond > 25, run: (G) => { const c = G.me.attr.cha, f = R.i(1, 3) + Math.floor(c / 25), m = R.i(6, 16) + Math.floor(c * 0.6); me("cond", -6); return [R.pick(["Children copy your guard with sticks.", "Someone throws a cabbage. Someone else throws a flower.", "A magistrate's litter stops to watch."]), GL.fx({ fame: f, money: m, why: "Street show", cat: "deals" })]; } },
    drink: { p: "tavern", t: "Drink with the locals", d: "Morale, and sometimes news worth having.", ap: 1, cost: 12, run: (G) => { me("morale", 10); me("cond", -3); const n = G.booked.find((m) => m.who === "me" && (m.foes || [])[0] && GL.F(m.foes[0])); if (n && R.chance(0.6)) { const x = GL.F(n.foes[0]), s = GL.strengths(x); GL.addXp(G.me, 12); return ["A man at the bar has seen " + x.name + " fight. “Good " + GL.ATTRS[s.best[0]][0].toLowerCase() + ". But the " + GL.ATTRS[s.worst][0].toLowerCase() + "! Work on that.”", ["+10 morale", "+12 experience"]]; } return [R.pick(["You learn a song about a tax collector. It has forty verses.", "Everyone agrees that the games were better twenty years ago.", "Somebody's uncle once met Spartacus. Everybody's uncle once met Spartacus."]), ["+10 morale"]]; } },
    pray: { p: "temple", t: "Make an offering", d: "Oil and a small flame for Nemesis. She steadies the hand.", ap: 1, cost: 25, run: () => { me("morale", 14); return ["The flame leans toward you, though there is no wind.", ["+14 morale"]]; } },
    dinner: { p: "villa", t: "Dine with the powerful", d: "Three hours of being looked at. Builds influence.", ap: 2, cost: 120, cd: 4, if: (G) => G.flags.politics, run: (G) => ["You are asked, twice, whether it hurts. You say that it depends on whom you ask.", GL.fx({ inf: 3 + Math.round(G.me.attr.cha / 18 + G.fame / 400), fac: { senate: 2 } })] },
    entertain: { p: "villa", t: "Exhibit your skill", d: "Fight shadows between the couches, for a fee.", ap: 1, cd: 3, if: (G) => G.me.cond > 35, run: (G) => { me("cond", -10); return ["You cut a pear in half in the air. They ask for a second pear.", GL.fx({ money: 60 + G.me.lvl * 14, why: "Private exhibition", cat: "deals", fame: 3 })]; } },
    lobby: { p: "curia", t: "Work the steps of the Curia", d: "Coins, compliments and careful listening.", ap: 1, cost: 300, cd: 2, if: (G) => G.flags.politics, run: () => ["Eleven men say yes. Two of them mean it, which is a good morning.", GL.fx({ inf: 5, fac: { senate: 4 } })] },
    haul: { p: "port", t: "Unload a grain ship", d: "Honest money for a strong back.", ap: 1, if: (G) => G.me.cond > 30, run: (G) => { me("cond", -12); GL.train(G.me, "str", 0.5); return ["Four hundred sacks. You stop counting at four hundred.", GL.fx({ money: 40 + G.me.attr.str, why: "Dock work", cat: "deals" })]; } },
    scout: { p: "arena", t: "Watch the day's bouts", d: "Learn from other people's mistakes, at a safe distance.", ap: 1, run: (G) => { const n = 14 + G.me.lvl * 3, u = GL.addXp(G.me, n); return [R.pick(["A net-man loses his net, then his nerve.", "Two old friends fight to a draw and are carried out singing.", "It is over in four breaths. You think about those four breaths all evening."]), ["+" + n + " experience"].concat(u ? ["Level up"] : [])]; } },
    alms: { p: "forum", t: "Buy bread for the poor", d: "The people remember who fed them.", ap: 1, cost: 150, cd: 3, if: () => GL.free(), run: () => ["The queue goes twice round the fountain. Nobody pushes.", GL.fx({ fac: { plebs: 5 }, human: 2, fame: 4 })] },
  };
  D.LIST = A;
  D.at = (place) => { const G = G_(); return Object.keys(A).filter((k) => A[k].p === place && !(A[k].p === "ludus" && G.city !== "capua" && !D.own())).map((k) => { const a = A[k]; let no = a.if && !a.if(G) ? { massage: "You are not hurt.", dinner: "Nobody who matters knows you yet.", lobby: "Nobody who matters knows you yet.", alms: "You have nothing of your own to give." }[k] || "You are too worn out." : a.cd && cool(k, a.cd) ? "Again " + U.inDays(cool(k, a.cd)) + "." : a.cost && G.money < a.cost ? "You need " + U.hs(a.cost) + "." : G.ap < a.ap ? "Your day is used up." : null; return { id: k, ...a, no }; }); };
  D.run = (k) => { const G = G_(), a = D.at(A[k].p).find((x) => x.id === k); if (!a || a.no) return { no: a ? a.no : "Not here." }; spend(a.ap); if (a.cost) GL.pay(-a.cost, a.t, "living"); if (a.cd) mark(k); const [t, out] = a.run(G); return { t, out }; };

  /* ---- training yourself ---- */
  D.train = (k, q) => {
    const G = G_(), M = G.me; if (M.cond < 20) return { no: "You are too worn out to learn anything. Rest first." }; if (!spend(1)) return { no: "Your day is used up." };
    const s = GL.school(), here = D.own(), y = here ? here.fac.yard * 0.08 : 0; void s; const before = M.prog?.[k] || 0, up = GL.train(M, k, q * (1 + y + (M.inj.length ? -0.3 : 0))), xp = Math.round((6 + M.lvl) * q), lv = GL.addXp(M, xp); me("cond", -8); G.st.trained++; GL.Ach.check();
    return { up, xp, lv, prog: M.prog[k], before };
  };
  D.mates = () => { const G = G_(); const own = D.own(); if (own) return own.roster.map(GL.F); if (G.city === "capua") return GL.house("corvinus").roster.map(GL.F).filter(Boolean); return []; };
  D.sparEnd = (f, win) => { const G = G_(); GL.bond(G.me, f, win ? 4 : 7); const xp = 16 + f.lvl * 4, u = GL.addXp(G.me, xp); if (GL.isMine(f.id)) { GL.addXp(f, 20); f.loyalty = U.clamp(f.loyalty + 2, 0, 100); } GL.train(G.me, "tec", 0.5); me("cond", -10); return { xp, u }; };
  /* a master of one class, staying at the school for a week */
  D.guest = () => { const G = G_(); if (G.guest && G.guest.d < G.day) G.guest = null; return G.guest || null; };
  D.classCost = (c) => (D.guest() && G_().guest.k === c ? 1 : 3);
  /* new arms, new body: every point ever put into a skill, a mastery or an attribute comes back, to be spent again. What you were born with stays */
  D.respec = (M) => {
    const O = GL.ORIGINS[M.origin].mods, n = { ap: 0, sp: 0 }; for (const k in M.skills) n.sp += M.skills[k]; for (const c in M.mastery) for (const k in M.mastery[c]) n.sp += M.mastery[c][k]; M.skills = {}; M.mastery = {}; M.sp += n.sp;
    for (const k of GL.ATTR_IDS) { const b = 12 + (O[k] || 0), v = Math.floor(M.attr[k]); if (v > b) { n.ap += v - b; M.attr[k] = M.attr[k] - (v - b); } } M.ap += n.ap; return n;
  };
  /* where a fighter of this class would put them */
  D.spread = (M) => { const L = GL.LEAN[M.cls], got = GL.ATTR_IDS.map(() => 0); let n = 0; while (M.ap > 0) { let b = -1; GL.ATTR_IDS.forEach((k, i) => { if (M.attr[k] < 99 && (b < 0 || (got[i] + 1) / L[i] < (got[b] + 1) / L[b])) b = i; }); if (b < 0) break; M.attr[GL.ATTR_IDS[b]]++; got[b]++; M.ap--; n++; } return n; };
  D.setClass = (c) => {
    const G = G_(), M = G.me; if (M.cls === c) return null; const cost = D.classCost(c); if (G.ap < cost) return cost > 1 ? "Learning new footing takes a whole day." : "Your day is used up.";
    if (G.booked.some((m) => (m.who === "me" || m.ally === "me") && m.day - G.day < 2)) return "Not the day before a bout.";
    G.ap -= cost; M.cls = c; D.back = D.respec(M);
    for (const k in M.gear) if (M.gear[k] && !GL.canUse(c, M.gear[k])) { G.inv.push(M.gear[k]); M.gear[k] = null; }
    const C = GL.CLASSES[c]; [["weapon", C.weapons], ["off", C.off], ["head", C.heads]].forEach(([s, ids]) => { if (M.gear[s]) return; const i = G.inv.filter((x) => ids.includes(x.base) && !x.lock).sort((a, b) => b.q - a.q)[0]; if (i) { M.gear[s] = i; G.inv = G.inv.filter((x) => x !== i); } else M.gear[s] = GL.makeItem(ids[0], 0); });
    /* and whatever of your own fits the empty places */ for (const s in GL.LISTS) if (!M.gear[s]) { const i = G.inv.filter((x) => GL.BASES[x.base].slot === s && GL.canUse(c, x) && !x.lock).sort((a, b) => b.q - a.q)[0]; if (i) { M.gear[s] = i; G.inv = G.inv.filter((x) => x !== i); } }
    GL.hist(M, "Took up the arms of the " + C.name.toLowerCase() + "."); return null;
  };

  /* ---- fighting styles, taught by one master in each city ---- */
  D.arts = () => { const M = G_().me; M.arts = M.arts || { capuan: 1 }; return M.arts; };
  D.artNo = (k) => { const G = G_(), A2 = GL.ARTS[k]; if (D.arts()[k]) return ""; if (G.travel || G.city !== A2.city) return "Taught only in " + GL.CITIES[A2.city].name + "."; if (A2.need && !A2.need[1](G)) return A2.need[0] + " first."; if (G.phase === "slave") return "A master does not teach another man's property."; if (G.money < A2.cost) return "You need " + U.hs(A2.cost) + "."; if (G.ap < 3) return "It takes a whole day. Come back in the morning."; return ""; };
  D.learnArt = (k) => { const G = G_(), no = D.artNo(k); if (no) return no; const A2 = GL.ARTS[k]; if (D.arts()[k]) return "You know it already."; if (A2.cost) GL.pay(-A2.cost, "Lessons: " + A2.name, "living"); G.ap = 0; G.me.arts[k] = G.day + 1; G.me.art = k; GL.addXp(G.me, 60 + G.me.lvl * 8); GL.hist(G.me, "Learned " + A2.name + " from " + A2.who + " in " + GL.CITIES[A2.city].name + "."); GL.news(G.me.name + " has been training with " + A2.who + ".", "arena"); GL.Ach.check(); return null; };
  D.useArt = (k) => { if (!D.arts()[k]) return "You have not learned it yet."; G_().me.art = k; return null; };

  /* ---- equipment ---- */
  D.equip = (f, id) => { const G = G_(), it = G.inv.find((x) => x.id === id); if (!it) return "Not in your stores."; if (!GL.canUse(f.cls, it)) return "A " + GL.CLASSES[f.cls].name.toLowerCase() + " cannot use that."; const sl = GL.BASES[it.base].slot, old = f.gear[sl]; G.inv = G.inv.filter((x) => x !== it); if (f.id !== "me") { it.mine = 1; if (old && !old.mine) f.kit = { ...(f.kit || {}), [sl]: old }; else if (old) G.inv.push(old); } else if (old) G.inv.push(old); f.gear[sl] = it; return null; };
  /* the best of what you own, slot by slot. How many pieces changed */
  D.dressBest = (f) => { const G = G_(); let n = 0; for (const [sl] of GL.SLOTS) { const was = f.gear[sl], p = (it) => { f.gear[sl] = it && GL.Relics.fitted(f, it); const v = GL.power(f); f.gear[sl] = was; return v; }, now = p(was), top = G.inv.filter((it) => GL.BASES[it.base].slot === sl && GL.canUse(f.cls, it)).map((it) => [p(it), it]).sort((a, b) => b[0] - a[0])[0]; if (top && top[0] > now && !D.equip(f, top[1].id)) n++; } return n; };
  D.unequip = (f, sl) => { const G = G_(), it = f.gear[sl]; if (!it) return "Nothing there."; if (f.id !== "me" && !it.mine) return "That is the fighter's own kit."; if (sl === "weapon" && f.id === "me") return "You would rather not walk out empty-handed."; G.inv.push(it); f.gear[sl] = (f.kit && f.kit[sl]) || null; if (f.kit) delete f.kit[sl]; return null; };
  D.sell = (id) => { const G = G_(), it = G.inv.find((x) => x.id === id); if (!it) return "Gone."; if (it.u === "u_rudis") return "Nobody sells a wooden sword that was earned."; const v = Math.round(GL.itemPrice(it) * 0.4); G.inv = G.inv.filter((x) => x !== it); GL.pay(v, "Sold: " + GL.itemName(it), "gear"); return null; };
  D.buyPrice = (it) => Math.round(GL.itemPrice(it) * (1 + (GL.school() ? GL.dom("buy") : 0)) * (GL.npcRel("tubal") >= 40 ? 0.9 : 1) / 5) * 5;
  D.buy = (id) => { const G = G_(), s = GL.World.shop(), it = s.items.find((x) => x.id === id), c = it && D.buyPrice(it); if (!it) return "Sold already."; if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Bought: " + GL.itemName(it), "gear"); s.items = s.items.filter((x) => x !== it); G.inv.push(it); return null; };
  D.forgeCost = (it) => { const n = { ...it, q: it.q + 1 }; const a = G_().schools.reduce((m, s) => Math.max(m, s.fac.armoury), 0); return Math.round((GL.itemPrice(n) - GL.itemPrice(it)) * 0.8 * (1 - a * 0.05) / 5) * 5; };
  D.forge = (it) => { const G = G_(); if (it.q >= 3 || it.u) return "It cannot be made any better."; const c = D.forgeCost(it); if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Forge: " + GL.itemName(it), "gear"); it.q++; GL.addRel("tubal", 3); return null; };

  /* ---- politics ---- */
  D.favCost = (k) => Math.round(GL.FAVOURS[k].cost * (GL.dom("favor") ? 0.75 : 1));
  D.favNo = (k) => { const G = G_(), F = GL.FAVOURS[k], cd = (G.favs[k] ?? -9999) + F.cd - G.day; if (k === "knight" && G.flags.knight) return "The ring is on your hand."; if (cd > 0 && G.favs[k] !== undefined) return "Ask again " + U.inDays(cd) + "."; if (F.need && G.fac[F.who] < F.need) return GL.FACTIONS[F.who][0] + " must think better of you: " + Math.floor(G.fac[F.who]) + " of " + F.need + "."; if (F.money && G.money < F.money) return "You need " + U.hs(F.money) + "."; if (G.inf < D.favCost(k)) return "You need " + D.favCost(k) + " influence."; if (k === "levy" && !GL.school()) return "You have no school."; return null; };
  D.favour = (k) => {
    const G = G_(), F = GL.FAVOURS[k], no = D.favNo(k); if (no) return { no }; G.inf -= D.favCost(k); G.favs[k] = G.day; if (F.money) GL.pay(-F.money, F.name, "deals");
    const out = {
      walls: () => GL.fx({ fame: 15, buff: { k: "purse", v: 0.15, days: 16 } }), tax: () => { G.buffs.push({ k: "tax", v: 0.25, until: G.day + 32 }); return ["Upkeep down a quarter for 32 days"]; }, grain: () => { G.buffs.push({ k: "grain", v: 1, until: G.day + 65 }); return ["260 HS every market week for 64 days"]; },
      levy: () => { const s = GL.school(), m = S.market(s.city); for (let i = 0; i < 2; i++) { const f = GL.makeFighter({ lvl: Math.max(4, Math.min(18, G.me.lvl - R.i(1, 4))), status: "free", origin: "italy", cls: R.pick(["murmillo", "secutor", "hoplomachus"]), traits: ["loyal", R.pick(["stoic", "diligent"])], gift: 0.1 }); f.forHire = 1; f.house = null; G.fighters[f.id] = f; m.people.unshift(f.id); } return ["Two veterans are waiting at the recruiting table in " + GL.CITIES[s.city].name]; },
      steel: () => { const it = GL.rollItem(20, { slot: "weapon", cls: G.me.cls }); it.q = 3; G.inv.push(it); return ["Received " + GL.itemName(it)]; },
      smear: () => { const h = G.houses.slice().sort((a, b) => b.rep - a.rep)[0]; h.rep *= 0.8; h.money *= 0.8; h.att = U.clamp(h.att - 6, -100, 100); GL.news("Ugly rumors are going round about " + GL.houseDef(h.id).name + ".", "town"); return [GL.houseDef(h.id).name + " loses a fifth of its standing"]; },
      pardon: () => { const h = G.houses.slice().sort((a, b) => a.att - b.att)[0]; h.att = 10; return [GL.houseDef(h.id).name + " will let it lie"]; },
      box: () => { const o = GL.fx({ fame: 40, fac: { palace: 12 } }), m = GL.Bouts.make(G.me, { type: "myth", city: "rome", day: G.day + 8 }); m.name = "Before the Emperor"; m.purse = Math.round(m.purse * 1.6); G.offers.unshift(m); return o.concat(["A great match in Rome is waiting among your offers"]); },
      knight: () => { G.flags.knight = 1; G.me.ep = G.me.ep || "Eques"; GL.news(G.me.name + " has been given the gold ring of a knight.", "title"); return ["All influence gains rise by a quarter"]; },
    }[k]();
    return { t: F.name + ".", out };
  };
  const GIFTS = { plebs: ["Free entry day", 600], senate: ["Restore a public portico", 1500], palace: ["Statue of the Emperor", 2500], legion: ["Wine for the garrison", 800] };
  D.GIFTS = GIFTS;
  D.court = (k) => { const G = G_(), [n, c] = GIFTS[k]; if (cool("court" + k, 8)) return { no: "Again " + U.inDays(cool("court" + k, 8)) + "." }; if (G.money < c) return { no: "You need " + U.hs(c) + "." }; mark("court" + k); GL.pay(-c, n, "deals"); return { t: n + ".", out: GL.fx({ fac: { [k]: 9 }, inf: 3 }) }; };

  /* ---- money ---- */
  D.loanMax = () => { const G = G_(); return Math.round(Math.min(20000, 800 + G.rep * 22 + G.schools.length * 2500) / 100) * 100; };
  D.borrow = (n) => { const G = G_(); if (!GL.free()) return "Nobody lends money to property."; if (G.loan) return "Pay back the first loan before you ask for a second."; if (n > D.loanMax()) return "The moneylender laughs."; G.loan = { left: Math.round(n * 1.2), week: Math.round(n * 1.2 / 10) }; GL.pay(n, "Loan from the banker Iucundus", "loan"); return null; };
  D.repay = () => { const G = G_(); if (!G.loan) return "You owe nothing."; const n = Math.min(G.money, G.loan.left); if (n < 1) return "Your purse is empty."; GL.pay(-n, "Repaid to Iucundus", "loan"); G.loan.left -= n; if (G.loan.left <= 0) G.loan = null; return null; };
  D.CARGO = [["Fish sauce and wine", 400, 8, 0.1], ["Marble and lead", 1200, 14, 0.18], ["Silk, pepper and a very cross ostrich", 3500, 22, 0.28]];
  D.ship = (i) => { const G = G_(), [n, c, d, r] = D.CARGO[i]; if (G.cargo) return "Your money is already at sea."; if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Cargo: " + n, "trade"); const x = R.f(0, 1), good = GL.npcRel("zosime") >= 30 ? 0.05 : 0; G.cargo = { n, c, day: G.day + d, back: x < r * 0.45 - good ? Math.round(c * 0.2) : Math.round(c * (1 + r * R.f(0.7, 2.2) + good)) }; return null; };
  D.buyArena = (c) => { const G = G_(), n = S.arenaCost(c); if (G.arenas.includes(c)) return "You own it already."; if (c === "rome") return "The great amphitheatre belongs to the Emperor. He is attached to it."; if (G.city !== c && !G.schools.some((s) => s.city === c)) return "You must be in the city to sign."; if (G.inf < 25) return "The town council wants a friend: 25 influence."; if (G.money < n) return "You need " + U.hs(n) + "."; GL.pay(-n, "The arena at " + GL.CITIES[c].name, "arena-own"); G.inf -= 25; G.arenas.push(c); GL.news(G.me.name + " has bought the arena at " + GL.CITIES[c].name + ".", "title"); GL.Ach.check(); return null; };
  D.setGames = (city, p) => { const G = G_(), c = S.munCost(city, p); if (G.munus) return "You already have games in preparation."; if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Games at " + GL.CITIES[city].name, "arena-own"); G.munus = { ...p, city, cost: c, day: G.day + 7 }; GL.news("Games announced at " + GL.CITIES[city].name + ", given by " + G.me.name + ".", "title"); return null; };
  D.payFreedom = (n) => { const G = G_(); n = Math.min(n, G.money, G.freedom.price - G.freedom.paid); if (n < 1) return G.freedom.paid >= G.freedom.price ? "The box is full." : "Your purse is empty."; const was = G.freedom.paid / G.freedom.price; G.freedom.paid += n; GL.pay(-n, "Into the box for freedom", "freedom"); D.road(was); return null; };
  /* the road out of the cells has stones along it, and people notice when you pass one */
  D.ROAD = [[0.25, "A quarter of your freedom is paid", "Corvus weighs the box in his hand, and for the first time says your name without looking it up.", (G) => { G.fame += 4; return "+4 fame"; }], [0.5, "Half of you is free", "“Which half?” asks Maro. The whole yard laughs. That evening somebody has left you his meat.", (G) => { G.me.morale = Math.min(100, G.me.morale + 15); return "+15 morale"; }], [0.75, "Three quarters paid", "The guards have started to say good morning. In the city they are taking bets on the day.", (G) => { G.fame += 8; G.rep += 5; return "+8 fame, +5 reputation"; }]];
  D.road = (was) => { const G = G_(), now = G.freedom.paid / G.freedom.price; let last = null; const all = []; D.ROAD.forEach(([q, t, d, f], i) => { if (was < q && now >= q && !G.flags["road" + i]) { G.flags["road" + i] = 1; const got = f(G); GL.hist(G.me, t + "."); GL.news(t + ": " + GL.fname(G.me) + " is saving for the wooden sword."); all.push(got); last = [t, d]; } }); /* a big payment passes several stones at once: one window is enough, and none if the gate itself is next */ if (last && now < 1 && GL.UIx && GL.UIx.stone) GL.UIx.stone(...last, all.join(", "), now); };
  D.buyLudus = (city, name, look) => { const G = G_(), c = S.cost(city); if (!GL.free()) return "First you must own yourself."; if (G.schools.some((s) => s.city === city)) return "You already have a gate here."; if (G.schools.length && G.rep < G.schools.length * 220) return "Reputation " + G.schools.length * 220 + " is needed to run another school."; if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Bought a ludus in " + GL.CITIES[city].name, "build"); S.found(city, name, look); GL.Ach.check(); return null; };
  D.hire = (id) => { const G = G_(), s = GL.school(), m = S.market(s.city), x = m.staff.find((q) => q.id === id); if (!x) return "Already hired elsewhere."; if (x.job !== "doctor" && S.has(s, x.job)) return "You already have " + (/^[aeiou]/i.test(GL.STAFF[x.job].name) ? "an " : "a ") + GL.STAFF[x.job].name.toLowerCase() + " here."; const c = S.hireCost(x); if (G.money < c) return "You need " + U.hs(c) + "."; GL.pay(-c, "Hired " + x.name + ", " + GL.STAFF[x.job].name.toLowerCase(), "recruit"); m.staff = m.staff.filter((q) => q !== x); s.staff.push(x); return null; };
  D.fire = (id) => { const s = GL.school(); s.staff = s.staff.filter((x) => x.id !== id); return null; };

  /* ---- your own people ---- */
  const SAY = { proud: "“You watch the others more than me. Notice me, and see what happens.”", loyal: "“I said that I would stay. I do not say things twice.”", hothead: "“Give me somebody to hit. Anybody. The cook.”", stoic: "He shrugs. From him, this is a speech.", showman: "“They shouted my name for a whole minute. I counted.”", melancholy: "“At home the river will be frozen by now.”", greedy: "“Talk is free, dominus. I am not.”", kind: "“The new one is not eating. Somebody should sit with them.”", cunning: "“You came to ask how I am. So now I know that you are worried.”", devout: "“I dreamed about Nemesis. She had your eyes, which was strange.”", joker: "“A senator, a net and a goat walk into the baths. Stop me if you were there.”", ambitious: "“In three years I will be buying fighters. I will remember who was polite.”", superstitious: "“Two crows on the left this morning. We should lock the gate.”", patient: "They wait for you to say something else. They are very good at it.", nervous: "“I am fine. Why, do I look not fine? Who said so?”", brutal: "“When do I fight?” Nothing else seems to be worth discussing.", diligent: "“Quickly, please. The post is free.”", lazy: "“I was resting. It is harder than it looks.”",
    generous: "“Do you want half of this? I have already given away the other half.”", jealous: "“I saw you talking to the others. For quite a long time.”", stubborn: "“No,” they say, before you have asked anything.", dreamer: "“If the sand were water, where would we all be going?” You do not have an answer. You think about it all afternoon.", restless: "They talk to you while walking around you in a circle. You are both a little dizzy by the end.", tidy: "“Your belt is crooked.” It is mended before you can look down." };
  D.talk = (f) => { if (cool("talk" + f.id, 4)) return { no: "You spoke lately. Give them room." }; if (!spend(1)) return { no: "Your day is used up." }; mark("talk" + f.id); f.morale = U.clamp(f.morale + 7, 0, 100); f.loyalty = U.clamp(f.loyalty + 4, 0, 100); GL.bond(G_().me, f, 5); return { t: (SAY[f.traits[0]] || SAY.patient).replace("He shrugs. From him,", f.f ? "She shrugs. From her," : "He shrugs. From him,"), out: ["+7 morale", "+4 loyalty"] }; };
  D.bonus = (f) => { const c = 20 + f.lvl * 15; if (cool("bonus" + f.id, 8)) return { no: "One bonus in a market week is enough." }; if (G_().money < c) return { no: "You need " + U.hs(c) + "." }; mark("bonus" + f.id); GL.pay(-c, "Bonus for " + f.name, "upkeep"); f.morale = U.clamp(f.morale + 9, 0, 100); f.loyalty = U.clamp(f.loyalty + (f.traits.includes("greedy") ? 9 : 5), 0, 100); return { t: f.name + " counts it, then smiles.", out: ["+9 morale", "Loyalty up"] }; };
  D.coach = (f) => { if (cool("coach" + f.id, 2)) return { no: "Let the last lesson settle." }; if (!spend(1)) return { no: "Your day is used up." }; mark("coach" + f.id); const k = GL.strengths(f).best[0], up = GL.train(f, k, 1.6 + G_().me.lvl * 0.05), lv = f.lvl < f.cap ? GL.addXp(f, 18 + G_().me.lvl * 2) : 0; f.cond = U.clamp(f.cond - 6, 0, 100); GL.bond(G_().me, f, 4); return { t: "You take the wooden sword yourself, and show " + f.name + " what you wish somebody had shown you.", out: [GL.ATTRS[k][0] + (up ? " +" + up : " improving")].concat(lv ? ["Level up"] : []) }; };

  /* called once a day by the world */
  D.day = (stops) => {
    const G = G_();
    if (G.cargo && G.cargo.day <= G.day) { const p = G.cargo.back - G.cargo.c; GL.pay(G.cargo.back, "Cargo landed: " + G.cargo.n, "trade"); stops.push(["note", p > 0 ? "Your cargo has landed: " + U.hs(p) + " profit." : "Your ship met a storm. Most of the cargo went overboard."]); G.cargo = null; }
    if (G.loan && G.day % 8 === 0) { const n = Math.min(G.loan.week, G.loan.left); GL.pay(-n, "Iucundus the banker", "loan"); G.loan.left -= n; if (G.loan.left <= 0) { G.loan = null; stops.push(["note", "Your debt to Iucundus is paid."]); } }
  };
})(globalThis.GL);
