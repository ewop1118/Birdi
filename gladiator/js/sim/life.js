/* Gladiator · sim/life.js: the small things. What to do next, who has come to see you, what people say, and what lies in
   the sand. Uses its own dice, so that looking around never changes how a career plays out. No DOM. */
(function (GL) {
  "use strict";
  const U = GL.U, L = (GL.Life = {}), G_ = () => GL.G, D = GL.Deeds;
  const dice = (k) => U.make((G_().seed + G_().day * 7919 + k * 104729) >>> 0), pick = (r, l) => l[Math.floor(r() * l.length)];

  /* ---- a fighter in six numbers ---- */
  L.six = (f) => {
    const s = GL.combatStats(f), pr = (s.prot.head + s.prot.arm + s.prot.legs) / 3, need = GL.xpNeed(f.lvl);
    return [["Strength", f.attr.str, "sword"], ["Speed", f.attr.agi, "arrow"], ["Defense", U.clamp(Math.round(f.attr.end * 0.4 + pr * 70 + s.block * 25), 1, 99), "shield"], ["Experience", Math.round(U.clamp(f.xp / need, 0, 1) * 100), "star", Math.round(U.clamp(f.xp / need, 0, 1) * 100) + "%"], ["Morale", Math.round(f.morale), "flame"], ["Health", Math.round(f.cond), "heal"]];
  };

  /* ---- the next sensible thing to do: [title, reason, where] ---- */
  L.next = () => {
    const G = G_(), M = G.me, own = G.schools.length, mine = G.booked.filter((m) => m.who === "me").sort((a, b) => a.day - b.day)[0], hurt = M.inj.some((i) => i.sev > 1), tired = M.cond < 40;
    if (G.travel) return { t: "Reach " + GL.CITIES[G.travel.to].name, why: "You are on the road.", go: "endday", b: "Travel on" };
    if (G.visit) return { t: "Somebody is waiting for you", why: G.visit.place === "ludus" ? "They are in the training yard." : "They are in the city.", go: "find:visit", b: "Go" };
    if (M.ap + M.sp > 1) return { t: "You have grown stronger", why: "Spend " + U.plural(M.ap + M.sp, "point") + " on yourself.", go: "open:character:" + (M.ap ? "you" : "skills"), b: "Spend" };
    if (hurt && G.phase !== "gone" && !mine) return { t: "Heal before you fight again", why: M.inj[0].name + ", " + U.plural(Math.ceil(M.inj[0].days), "day") + " left.", go: G.ap && D.at("ludus").some((d) => d.id === "massage" && !d.no) ? "find:clinic" : "endday", b: "Heal" };
    if (mine) {
      const n = mine.day - G.day, w = GL.Bouts.title(mine) + " in " + GL.CITIES[mine.city].name + ", " + U.inDays(n) + ".";
      if (G.ap && M.cond >= 55) return { t: "Train for your next fight", why: w, go: "open:training:drill", b: "Train" };
      return { t: tired ? "Rest before your fight" : "Your fight is coming", why: w, go: "endday", b: "End day" };
    }
    if (GL.free() && !own) { const c = GL.School.cost("capua"); if (G.money >= c) return { t: "Buy your own school", why: "You can afford one in Capua.", go: "open:school:more", b: "Look" }; }
    if (G.phase === "slave" && G.flags.oath && G.freedom.paid < G.freedom.price && G.money >= G.freedom.price - G.freedom.paid) return { t: "Buy your freedom", why: "You have enough.", go: "box:all", b: "Pay" };
    if (own) {
      const s = GL.school(), beds = GL.School.cap(s) - s.roster.length; if (GL.crew().length < 3 && beds > 0) return { t: "Recruit a fighter", why: U.plural(beds, "bed") + " empty in your school.", go: "open:recruit", b: "Recruit" };
      const idle = GL.crew().find((f) => GL.fit(f) && !G.booked.some((m) => m.who === f.id || m.ally === f.id)); if (idle && G.offers.some((m) => m.for === "school" && !GL.Bouts.TYPES[m.type].team)) return { t: "Find " + idle.name + " a fight", why: "Rested, and standing about.", go: "open:arena:school", b: "Choose" };
    }
    if (!G.flags.oath) return G.ap ? { t: "Train with Maro", why: "Your first fight is close.", go: "open:training:drill", b: "Train" } : { t: "End the day", why: "Sleep, and be ready.", go: "endday", b: "End day" };
    if (tired) return { t: "Rest", why: "You are worn out. Sleep brings your health back.", go: G.ap && G.place === "ludus" ? "find:cells" : "endday", b: "Rest" };
    if (G.offers.some((m) => m.for === "me")) return { t: "Choose your next fight", why: "The arena has offers for you.", go: "open:arena:me", b: "Choose" };
    return { t: "Wait for an offer", why: "Train, explore, or end the day.", go: "endday", b: "End day" };
  };
  /* things worth saving for, cheapest first */
  L.wants = () => {
    const G = G_(), out = [], s = GL.school(); if (G.phase === "slave") out.push({ t: "Your freedom", have: G.freedom.paid, n: G.freedom.price, go: "open:character:you", ic: "hand" });
    if (GL.free() && G.schools.length < 3) { const c = GL.CITY_IDS.filter((x) => !G.flags["lost_" + x] && !G.schools.some((q) => q.city === x) && !GL.World.canVisit(x)).sort((a, b) => GL.School.cost(a) - GL.School.cost(b))[0]; if (c) out.push({ t: "A school in " + GL.CITIES[c].name, have: G.money, n: GL.School.cost(c), go: "open:school:more", ic: "gate" }); }
    if (s) Object.keys(GL.FAC).filter((k) => s.fac[k] < GL.FAC_MAX).map((k) => ({ t: GL.FAC[k].name + ", level " + (s.fac[k] + 1), have: G.money, n: GL.School.facCost(k, s.fac[k]), go: "find:" + k, ic: GL.FAC[k].icon })).sort((a, b) => a.n - b.n).slice(0, 3).forEach((x) => out.push(x));
    return out;
  };
  /* money: what one ordinary day brings in and costs */
  L.purse = () => {
    const G = G_(), n = Math.min(24, Math.max(8, G.day)), l = G.ledger.filter((x) => x.d > G.day - n && !["build", "recruit", "freedom", "loan"].includes(x.cat)), sum = (f) => Math.round(l.filter(f).reduce((a, x) => a + Math.abs(x.n), 0) / n);
    const bill = G.schools.reduce((a, s) => { const b = GL.School.bill(s); return a + b.food + b.wages + b.staff + b.house; }, 0), week = 8 - (G.day % 8), due = []; if (bill) due.push(["Food, wages and repairs", bill, week]); if (G.loan) due.push(["Iucundus the banker", Math.min(G.loan.week, G.loan.left), week]);
    return { inn: sum((x) => x.n > 0), out: sum((x) => x.n < 0), due };
  };

  /* ---- visitors: random events arrive on foot and wait to be spoken to ---- */
  L.visitor = (key) => { const G = G_(), home = GL.Deeds.own() || G.city === "capua"; G.visit = { key, day: G.day, place: home || G.phase === "slave" ? "ludus" : "street" }; };
  L.impatient = () => { const G = G_(); return G.visit && G.day - G.visit.day >= 2; };
  const LOOKS = [{ skin: 2, hair: "#3a2a20", age: 40, beard: 1, robe: "toga", col: "#4e6a5a" }, { skin: 3, hair: "#1d1512", age: 28, robe: "tunic", col: "#8a6a22" }, { skin: 1, hair: "#6b452a", age: 35, robe: "stola", col: "#5b3a5a", f: 1 }, { skin: 4, hair: "#17110d", age: 50, beard: 2, robe: "toga", col: "#7b2a22" }];
  L.guest = () => { const G = G_(); if (!G.visit) return null; const c = GL.Events.load(G.visit.key); if (!c) { G.visit = null; return null; } const N = c.e.who && GL.NPCS[c.e.who]; return { look: N ? N.look : LOOKS[(G.visit.day + c.e.id.length) % 4], f: !N && c.f ? c.f : null, name: N ? N.short : c.f ? c.f.name : "A visitor" }; };

  /* ---- a rival fighter about town: changes every three days ---- */
  L.rival = () => { const G = G_(); if (!G.flags.oath || G.travel) return null; const r = U.make((G.seed + Math.floor(G.day / 3) * 977) >>> 0); if (r() < 0.35) return null; const me = GL.power(G.me), l = G.houses.flatMap((h) => h.roster).map((x) => G.fighters[x]).filter((f) => f && f.id !== "orcus" && GL.fit(f) && !(G.phase === "slave" && f.house === "corvinus") && Math.abs(Math.log(GL.power(f) / me)) < 0.35).sort((a, b) => (G.nem[b.id] || 0) - (G.nem[a.id] || 0) || (a.id < b.id ? -1 : 1)); return l.length ? (G.nem[l[0].id] >= 1 && r() < 0.6 ? l[0] : pick(r, l)) : null; };
  L.drink = (f) => { const G = G_(); if (D.cool("cup" + f.id, 6)) return { no: "You shared a cup lately." }; if (G.money < 10) return { no: "You need 10 HS." }; (G.cd = G.cd || {})["cup" + f.id] = G.day; GL.pay(-10, "Wine with " + f.name, "living"); GL.bond(G.me, f, 14); if (G.nem[f.id] > 0) G.nem[f.id] = Math.max(0, G.nem[f.id] - 0.5); return { t: f.name + " drinks, and tells you about the first time the gate opened. It is much like yours.", out: ["A little respect"] }; };
  L.insult = (f) => { const G = G_(); if (D.cool("jeer" + f.id, 6)) return { no: "You have said enough for now." }; (G.cd = G.cd || {})["jeer" + f.id] = G.day; GL.bond(G.me, f, -20); G.nem[f.id] = (G.nem[f.id] || 0) + 1; G.fame += 2; return { t: "Heads turn. " + f.name + " smiles without any warmth. By tonight everybody will have heard it.", out: ["+2 fame", "Now your rival"] }; };
  L.challenge = (f) => { const G = G_(); if (G.booked.some((m) => m.who === "me")) return { no: "You already have a fight arranged." }; if (G.offers.some((m) => (m.foes || []).includes(f.id) && m.for === "me")) return { no: "That fight is already on offer at the arena." }; if (!GL.fit(G.me)) return { no: "You are in no state to challenge anybody." }; if (D.cool("dare", 5)) return { no: "The editors want a few days between your challenges." }; (G.cd = G.cd || {}).dare = G.day; const m = GL.Bouts.make(G.me, { type: "rivalry", city: G.city, foe: f, day: G.day + 3 }); m.for = "me"; G.offers.push(m); GL.Bouts.accept(m, "me"); return { t: "“Three days,” says " + f.name + ". “Bring somebody to carry you home.”", out: ["Fight arranged"] }; };

  /* ---- talking with the people you train beside ---- */
  L.chat = (f) => { const G = G_(), r = dice(f.name.length); if (D.cool("chat" + f.id, 2)) return { no: f.name + " has nothing new to tell you today." }; (G.cd = G.cd || {})["chat" + f.id] = G.day; GL.bond(G.me, f, 3); return { t: pick(r, CHAT).replace("{home}", GL.ORIGINS[f.origin].name), out: ["You know each other a little better"] }; };
  const CHAT = ["“In {home} the mornings were quiet. I did not know that I would miss quiet.”", "“I count the steps from my cell to the gate. Forty-one. If I ever count forty, something is wrong.”", "“Maro says my left hand is asleep. I told him that it is dreaming of {home}.”", "“Do you know what I would buy first? Shoes. Somebody else's shoes, new, from the shop.”", "“When they shout your name, do not listen. When they stop, listen.”", "“There was a man here before you who sang. Badly. The yard was better for it.”", "“If I beat you tomorrow, you wash my bowl. If you beat me, we say nothing about it.”", "“I had a dream that the lion could talk. It only wanted to complain about the food.”"];

  /* ---- what people say aloud, when you are near ---- */
  const TOWN = ["Fresh bread! Yesterday's price!", "Is that the fighter? Smaller than I thought.", "I had ten on you. Do not tell my wife.", "They have put the rents up again.", "My cousin saw a two-headed calf. In Nola.", "Move along, move along. Not you, champion.", "Games soon. I can smell the lions.", "He sells vinegar and calls it Falernian.", "The aqueduct is dry again. Typical.", "My boy wants to be a gladiator. Say something to put him off."];
  const YARD = ["Again. Slower. Then again.", "Barley. Always barley.", "Keep your elbow in.", "My shield is heavier than my brother.", "Who moved my post?", "Do not look at the sword. Look at the shoulder.", "Rain by evening. My knee says so.", "I dreamed of meat."];
  const TIPS = ["Raise your guard late. That is a parry.", "Never chase a net-man. Let him come.", "Strike, strike, then step away.", "When you are out of breath, you are out of time.", "A kick opens a shield. Then use the heavy blow.", "Rest the day before a fight. Always."];
  /* the weather over the city you are in, if there is any to speak of */
  GL.wet = () => !!(GL.Town && GL.Town.now && GL.Town.now() === "storm");
  /* what kind of person this is, and what that kind would say here and now. The second trait speaks up now and then */
  L.voice = (f, r = Math.random) => GL.VOICE[(f.traits || [])[r() < 0.72 ? 0 : 1]] || GL.VOICE[(f.traits || [])[0]] || GL.VOICE[GL.TRAIT_IDS[(f.name.length * 7 + f.name.charCodeAt(0)) % GL.TRAIT_IDS.length]];
  L.say = (f, k, r = Math.random) => { const v = L.voice(f, r), x = v[k]; return (Array.isArray(x) ? pick(r, x) : x).replace(/\{f\}/g, f.name); };
  L.bondOf = (f) => (G_().me.bonds && G_().me.bonds[f.id]) || (f.bonds && f.bonds.me) || 0;
  L.hail = (f) => { const v = L.bondOf(f), k = v < -20 ? "hate" : v < 12 ? "cool" : v < 45 ? "warm" : "close"; return pick(Math.random, GL.HAIL[k]).replace("{me}", G_().me.name); };
  L.line = (who, f) => {
    const G = G_(), r = Math.random, last = G.last && G.day - G.last.day < 5 ? G.last : null; if (who === "maro" && r() < 0.6) return pick(r, TIPS); if (GL.MUTTER[who]) return pick(r, GL.MUTTER[who]); if (who === "town") return last && r() < 0.4 ? pick(r, last.win ? ["That is the one who won!", "I saw your fight. I was on my feet!", "Did you see that last blow?"] : ["Better luck next time, fighter.", "I lost money on you."]) : GL.wet() && r() < 0.5 ? pick(r, WET) : pick(r, TOWN);
    if (who === "rival") return r() < 0.5 ? L.say(f, "dare") : pick(r, G.nem[f.id] >= 1 ? ["You. Again.", "Still walking? Pity.", "Next time, no referee."] : ["So this is the famous one.", "I have heard your name. Twice."]);
    if (f) { if (f.inj.length && r() < 0.5) return L.say(f, "hurt"); const h = f.hist && f.hist[0]; if (GL.isMine(f.id) && h && G.day - h.d < 4 && r() < 0.6 && /beat|won|lost|defeat/i.test(h.t)) return L.say(f, /^(Beat |Won|Defeated)|\bwon\b/.test(h.t) ? "won" : "lost"); if (f.morale < 35 && r() < 0.5) return pick(r, ["What is it all for?", "Another day. Wonderful.", "Do not mind me. Nobody does."]); if (GL.wet() && r() < 0.5) return L.say(f, "rain"); if (!G.ap && r() < 0.6) return L.say(f, "late"); if (last && r() < 0.2) return pick(r, last.win ? ["We heard them from here! What a win.", "They are still talking about you."] : ["You will get the next one.", "Eat. Sleep. Come back angry."]); return r() < 0.8 ? L.say(f, "y") : pick(r, YARD); }
    return pick(r, YARD);
  };
  const WET = ["My stall is swimming.", "This is not rain. This is a river with ambition.", "Under the arch! Everybody under the arch!", "I washed this toga yesterday. Now it is washed again.", "Good for the beans."];
  /* two people with something to say to each other */
  const PAIR = [["Is it true that you bit a lion?", "It bit first."], ["Lend me your whetstone.", "You still have my last one."], ["What will you do when you are free?", "Sleep until noon. For a year."], ["You drop your shield when you swing.", "You talk when you should be ducking."], ["Hear that? The crowd is in already.", "They came for the shade."], ["I hear Rome pays double.", "Rome buries double."]], FOES = [["Keep out of my half of the yard.", "Which half? I was here first."], ["You laughed when I fell.", "Everyone laughed when you fell."]], PALS = [["Shoulder to shoulder, yes?", "Always, brother in arms."], ["I saved you some bread.", "You are the best of us."]];
  L.pair = (a, b) => { const v = (a.bonds && a.bonds[b.id]) || 0; const has = (f, t) => t === "*" || (f.traits || []).includes(t), fit = GL.PAIRS.filter(([x, y]) => has(a, x) && has(b, y)), turn = GL.PAIRS.filter(([x, y]) => has(b, x) && has(a, y)); if (Math.random() < 0.7 && (fit.length || turn.length)) { const q = pick(Math.random, fit.length ? fit : turn); return fit.length ? [q[2], q[3]] : [q[2], q[3], 1]; } return pick(Math.random, v < -20 ? FOES : v > 25 ? PALS : PAIR); };

  /* ---- something glinting on the ground ---- */
  const FIND = [["A few coins", "Somebody's loss.", (r) => { const n = 5 + Math.floor(r() * 18); GL.pay(n, "Found in the dust", "other"); return ["+" + U.hs(n)]; }], ["A clay token", "Good for one seat at the games. You give it to a boy who has never been.", () => GL.fx({ fame: 2, morale: 3 })], ["A page from a letter", "“…keep your guard up, and write to your mother.” Sound advice, whoever it was for.", () => GL.fx({ xp: 8 })], ["A small bronze foot", "An offering, lost on its way to a temple. You keep it for luck.", () => GL.fx({ morale: 8 })], ["A child's wooden sword", "You leave it on the wall where its owner will see it. Someone is watching, and smiles.", () => GL.fx({ fame: 3 })]];
  L.day = () => { const G = G_(), r = dice(5); if (G.find && G.day - G.find.day > 4) G.find = null; if (!G.find && r() < 0.4) G.find = { day: G.day, place: r() < 0.5 || G.phase === "slave" && !G.flags.leave ? "ludus" : "street", x: r(), k: Math.floor(r() * FIND.length) }; };
  L.take = () => { const G = G_(), f = G.find; if (!f) return null; G.find = null; const [t, d, fn] = FIND[f.k]; const n = GL.Style.found(dice(31)); return n ? { t: "Something worn, wrapped in cloth", d: "Whoever hid it here is not coming back for it. It would suit you.", out: ["New style: " + n] } : { t, d, out: fn(dice(9)) }; };
  L.pet = () => { const G = G_(); if (D.cool("cat", 1)) return ["The cat has had enough of you for today.", []]; (G.cd = G.cd || {}).cat = G.day; G.cat = (G.cat || 0) + 1; return [G.cat === 1 ? "A thin grey cat looks you over, and decides that you will do." : G.cat === 5 ? "The cat has decided. From now on it goes where you go. Maro has named it Nemesis." : pick(Math.random, ["It leans on your shin guard with its whole weight.", "It purrs like a cart on cobbles.", "It bites you, gently, as a courtesy."]), GL.fx({ morale: 2 })]; };
})(globalThis.GL);
