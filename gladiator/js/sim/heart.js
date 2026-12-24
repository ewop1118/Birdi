/* Gladiator · sim/heart.js: what makes a place yours. Corners to look at twice, a wall that writes about you, a dog, an evening by the fire,
   words across the sand before a fight, and a shelf that fills up by itself. Uses its own dice, so that being curious never changes how a
   career plays out. No DOM. */
(function (GL) {
  "use strict";
  const U = GL.U, H = (GL.Heart = {}), G_ = () => GL.G, D = GL.Deeds, R = Math.random, pick = (l) => l[Math.floor(R() * l.length)], cl = U.clamp;
  const mark = (k) => { const G = G_(); (G.cd = G.cd || {})[k] = G.day; }, dice = (k) => U.make((G_().seed + G_().day * 6007 + k * 7717) >>> 0);
  H.fill = (t, f) => { const G = G_(), n = G.me.name; return t.replace(/\{me\}/g, n).replace(/\{ME\}/g, n.toUpperCase()).replace(/\{W\}/g, String(G.me.w)).replace(/\{f\}/g, f ? f.name : "somebody").replace(/\{dog\}/g, (G.dog && G.dog.name) || "the dog"); };
  const ok = (x) => !x.if || x.if(G_());

  /* ================= corners ================= */
  H.nooks = (place) => GL.NOOKS.filter((n) => n.p === place && (!n.city || n.city === G_().city) && (n.at.length < 3 || GL.Places === undefined || GL.Places.slots(G_().city).at.some((s) => s[0] === n.at[0])));
  H.seen = (id) => ((G_().nook || {})[id] || 0);
  /* what you notice this time. The third time you have seen all there is, and that is worth a little */
  H.look = (id) => {
    const G = G_(), n = GL.NOOKS.find((x) => x.id === id); if (!n) return null; const K = (G.nook = G.nook || {}), S = (G.nookc = G.nookc || {}), v = K[id] || 0;
    if (n.c) { const i = n.c.findIndex((x, j) => !((S[id] || 0) & (1 << j)) && ok(x)); if (i >= 0) { S[id] = (S[id] || 0) | (1 << i); return { n: n.n, t: n.c[i].t, out: [] }; } }
    K[id] = v + 1; const out = v === 2 ? GL.fx({ morale: 3, xp: 6 }) : []; GL.Ach && GL.Ach.check(); return { n: n.n, t: n.l[v < 3 ? v : (v + G.day) % 3], out, done: v >= 2 };
  };
  H.nosy = () => Object.values(G_().nook || {}).filter((v) => v >= 3).length;

  /* ================= the long wall ================= */
  H.wall = () => { const G = G_(), r = dice(41 + G.city.length), mine = GL.WALL.filter((w) => w.if && w.if(G)), any = GL.WALL.filter((w) => !w.if), out = [], take = (l) => { if (l.length) out.push(H.fill(l.splice(Math.floor(r() * l.length), 1)[0].t)); }; take(mine); take(any); take(mine); take(any); take(any); return out; };
  H.scribbled = () => { const G = G_(), s = G.scrib; if (!s) return null; const q = GL.SCRIBBLE[s.k]; return { t: q[0], re: G.day > s.d + 1 ? q[1] : "", age: G.day - s.d }; };
  H.scribbles = () => { const r = dice(77), l = GL.SCRIBBLE.map((q, i) => i).filter((i) => !(G_().scrib && G_().scrib.k === i)), out = []; while (out.length < 3 && l.length) out.push(l.splice(Math.floor(r() * l.length), 1)[0]); return out; };
  H.scribble = (k) => { const G = G_(); if (D.cool("scrib", 3)) return { no: "The paint is still wet. Let the wall answer first." }; mark("scrib"); G.scrib = { k, d: G.day }; G.st.walls = (G.st.walls || 0) + 1; GL.Ach.check(); return { t: "You look left. You look right. You write it quickly, and rather crooked: " + GL.SCRIBBLE[k][0], out: GL.fx({ morale: 3 }) }; };

  /* ================= the dog ================= */
  H.dog = () => (G_().dog = G_().dog || { t: 0, name: "", d: -9 });
  H.dogAct = (k) => {
    const G = G_(), g = H.dog(), l = GL.DOG[k], i = Math.min(l.length - 1, Math.floor((g.t / 14) * l.length)); if (k === "bread") { if (G.money < 2) return { no: "You have no bread, and nothing to buy it with." }; if (D.cool("dogb", 1)) return { no: "She is full. She would never say so." }; mark("dogb"); GL.pay(-2, "Bread for the dog", "living"); }
    else if (D.cool("dog" + k, 1)) return { t: k === "pat" ? "She has had enough patting for one day. She has not. But you have things to do." : "The stick is hers now. Ask again tomorrow.", out: [] }; else mark("dog" + k);
    g.t += k === "bread" ? 2 : 1; const own = GL.crew ? GL.crew().filter((f) => (f.traits || []).includes("kind")) : []; own.forEach((f) => { f.morale = cl(f.morale + 1, 0, 100); }); GL.Ach.check(); return { t: l[i], out: GL.fx({ morale: 2 }), step: i };
  };
  H.nameDog = (n) => { const g = H.dog(); g.name = String(n).trim().slice(0, 14) || "Dog"; GL.Ach.check(); return { t: "You say it out loud: " + g.name + ". One ear goes up. Then, after thinking it over, the other one.", out: GL.fx({ morale: 5 }) }; };
  H.canName = () => { const g = H.dog(); return g.t >= 4 && !g.name; };
  H.follows = () => { const g = G_().dog; return !!(g && g.name && g.t >= 8); };

  /* ================= the shelf ================= */
  H.keep = (it) => { const G = G_(); (G.keep = G.keep || []).push({ ...it, d: G.day }); GL.Ach.check(); };
  /* what somebody gave you long ago gets its own shape as well, though the save still says "wood" */
  let GK = null; const shape = (x) => { if (!GK) { GK = { "A bucket": "bucket", "A jar of fish sauce": "sauce", "A boat's painted eye": "eye" }; [...Object.values(GL.QUIRK_TALES).map((q) => q.gift), ...Object.values(GL.OWN_TALES).map((q) => q[2])].forEach((g) => { GK[g[0]] = g[2]; }); } return GK[x.n] || x.k; };
  H.shelf = () => { const G = G_(); return [...GL.SHELF.filter((x) => { try { return x[1](G); } catch { return false; } }).map(([id, , n, d, k]) => ({ id, n, d, k })), ...(G.keep || []).map((x, i) => ({ id: "k" + i, n: x.n, d: x.t, k: shape(x), from: x.from }))]; };

  /* ================= an evening by the fire ================= */
  H.group = (f) => { const t = (f.traits || [])[0]; for (const k in GL.TEMPER) if (GL.TEMPER[k].includes(t)) return k; return "cool"; };
  H.fireNo = () => { const G = G_(); return G.place !== "ludus" ? "The fire is at the school." : D.cool("fire", 3) ? "The wood is still wet. Again " + U.inDays(D.cool("fire", 3)) + "." : G.ap < 1 ? "Your day is used up." : D.mates().filter((f) => f && !f.dead).length < 2 ? "It takes at least three for a fire." : ""; };
  /* who comes: those you have heard the least from, and those who are fond of you */
  H.fire = () => {
    const G = G_(), no = H.fireNo(); if (no) return { no }; G.ap--; mark("fire"); G.st.fires = (G.st.fires || 0) + 1; const r = dice(3), l = D.mates().filter((f) => f && !f.dead).map((f) => [f, r() + (f.told || 0) * 0.18 - GL.Life.bondOf(f) / 300]).sort((a, b) => a[1] - b[1]).slice(0, 4).map((x) => x[0]);
    return { folk: l, open: l.slice(0, 2).map((f) => ({ f, t: GL.Life.say(f, "fire") })), turns: 3 };
  };
  const warm = (f, n) => GL.bond(G_().me, f, n);
  /* one more thing about somebody. First where they come from, then why they are the way they are, then something to keep */
  H.listen = (f) => {
    const G = G_(), n = f.told || 0, own = GL.OWN_TALES[f.id], [p, q] = GL.pastOf(f), out = [], b = GL.Life.bondOf(f); let t;
    if (n === 0) t = own ? own[0] : f.famous && !own ? "“You know it already,” says {f}. “Everybody knows it.” Then {f} tells you the part that nobody knows. It is about a very small dog." : GL.PAST_TALES[p]; else if (n === 1) t = own ? own[1] : GL.QUIRK_TALES[q].why; else if (n === 2 && b < 20) return { t: H.fill("{f} looks at you, and nearly says something. “Another time,” says {f}. It sounds like a promise.", f), out: (warm(f, 6), ["You know each other better"]) };
    else if (n === 2) { const g = own ? own[2] : GL.QUIRK_TALES[q].gift; H.keep({ n: g[0], t: H.fill(g[1], f), k: g[2], from: f.name }); t = "{f} waits until the others are looking at the fire, and puts something in your hand. “Put it somewhere,” says {f}. “Not where it is safe. Where you can see it.”"; out.push("For your shelf: " + g[0].toLowerCase()); } else t = GL.Life.say(f, "late").replace(/^(.*)$/, "“$1” says {f}. You both look into the fire. By now you do not have to say much.");
    f.told = Math.min(9, n + 1); warm(f, n < 3 ? 10 : 5); f.morale = cl(f.morale + 5, 0, 100); if (GL.isMine(f.id)) f.loyalty = cl(f.loyalty + (n < 3 ? 5 : 2), 0, 100); G.st.listened = (G.st.listened || 0) + 1; GL.Ach.check(); return { t: H.fill(t, f), out: ["You know each other better", ...out] };
  };
  H.tales = () => { const G = G_(), T = (G.tales = G.tales || {}), r = dice(9), l = GL.TALES.filter(ok).map((x) => [x, (T[x.id] || 0) + r() * 0.8]).sort((a, b) => a[1] - b[1]).slice(0, 3); return l.map((x) => x[0]); };
  H.tell = (id, tall, folk) => {
    const G = G_(), x = GL.TALES.find((q) => q.id === id), T = (G.tales = G.tales || {}), old = T[id] || 0; T[id] = old + 1; const f = folk[old % folk.length], k = H.group(f); folk.forEach((p) => { const g = H.group(p); warm(p, tall ? (g === "odd" || g === "vain" ? 6 : 3) : g === "soft" || g === "cool" ? 6 : 3); p.morale = cl(p.morale + (tall ? 5 : 3), 0, 100); if (!tall && GL.isMine(p.id)) p.loyalty = cl(p.loyalty + 2, 0, 100); });
    return { t: tall ? x.tall : x.true, re: H.fill(GL.LISTEN[k][tall ? 1 : 0], f), f, out: [tall ? "Everybody is in better spirits" : "They trust you more", ...GL.fx(tall ? { morale: 5, fame: 1 } : { morale: 4 })] };
  };
  /* every time it is sung, the song may grow by the next verse that has come true */
  H.sing = (folk) => {
    const G = G_(), S = (G.song = G.song || []), nx = GL.SONG.find((v) => !S.includes(v.k) && ok(v)); if (nx) S.push(nx.k); folk.forEach((f) => { warm(f, 4); f.morale = cl(f.morale + 7, 0, 100); }); G.st.sung = (G.st.sung || 0) + 1; GL.Ach.check(); const k = pick(S), v = nx || GL.SONG.find((q) => q.k === k) || GL.SONG[0];
    return { v: v.v.map((l) => H.fill(l)), fresh: !!nx, n: S.length, out: [nx ? "The song has a new verse" : "Everybody knows the words by now", "Everybody is in better spirits", ...GL.fx({ morale: 5 })] };
  };
  H.songbook = () => (G_().song || []).map((k) => GL.SONG.find((v) => v.k === k)).filter(Boolean).map((v) => v.v.map((l) => H.fill(l)));
  /* arm wrestling: strength, a little luck, and how hard you pushed (0 to 1) */
  H.wrestle = (f, push) => { const G = G_(), a = G.me.attr.str * (0.72 + push * 0.62), b = f.attr.str * (0.9 + dice(f.name.length)() * 0.26), win = a > b; warm(f, win ? 5 : 8); f.morale = cl(f.morale + (win ? 2 : 6), 0, 100); G.st.arms = (G.st.arms || 0) + (win ? 1 : 0); GL.Ach.check(); return { win, t: win ? f.name + "'s knuckles touch the wood. “" + GL.Life.say(f, "fall") + "”" : "Your hand goes down as if it belonged to somebody else. “" + GL.Life.say(f, "beat") + "”", out: [win ? "They will want another go" : "They like you better for it", ...GL.fx({ morale: win ? 4 : 2 })] }; };
  H.quiet = (folk) => { folk.forEach((f) => { warm(f, 3); }); return { t: pick(["Nobody says anything. The fire does all the talking. It has a good deal to say about the pine log.", "A star falls. Four people wish for something, and all of them say that they did not.", "Somewhere behind the wall a cart goes by, with somebody asleep on it. The reins know the way.", "You count them. You do that, now. They are all here."]), out: GL.fx({ morale: 6, cond: 5 }) }; };
  H.fireEnd = () => pick(["The fire is down to a red eye. One after the other they get up, and say the thing that they say every night.", "“Last log,” says somebody. It was the last log an hour ago.", "In the morning nobody remembers who put the blanket over whom.", "You are the last one. You pour the end of the jug into the ashes, and listen to it complain."]);

  /* a word to somebody in the middle of their work: everybody wants something else */
  const LIKES = { hot: "dare", cool: "fix", vain: "praise", soft: "praise", odd: "dare" };
  H.yard = (f, k) => {
    const G = G_(), g = H.group(f); if (D.cool("yd" + f.id, 1)) return { no: f.name + " has heard enough from you for one day." }; mark("yd" + f.id); const hit = LIKES[g] === k; warm(f, hit ? 6 : 2); f.morale = cl(f.morale + (hit ? 4 : 1), 0, 100); const out = [hit ? f.name + " likes you better for it" : "It was meant kindly"]; if (GL.isMine(f.id)) { GL.addXp(f, hit ? 12 : 5); out.push(f.name + ": +" + (hit ? 12 : 5) + " experience"); }
    if (k === "dare" && g !== "cool" && g !== "vain") { G.me.cond = cl(G.me.cond - 3, 5, 100); GL.addXp(G.me, 8); out.push("+8 experience"); } G.st.yard = (G.st.yard || 0) + 1; GL.Ach.check(); return { t: GL.YARDSAY[g][k], out, hit };
  };

  /* ================= words across the sand ================= */
  /* four things you can say. The right one depends on who is standing there, and you can learn who that is */
  H.WORDS = { still: { t: "Say nothing. Look at them.", ic: "eye" }, threat: { t: "“I will tell them that you were brave.”", ic: "sword" }, joke: { t: "“You have a beetle on your helmet.”", ic: "star" }, luck: { t: "“Good luck. I mean it.”", ic: "hand" } };
  const BEST = { hot: "joke", cool: "luck", vain: "still", soft: "threat", odd: "still" }, WORST = { hot: "threat", cool: "joke", vain: "luck", soft: "joke", odd: "luck" };
  const RE = {
    hot: { still: "“Say something! SAY SOMETHING!”", threat: "That is just what they wanted to hear. They are grinning.", joke: "“WHAT beetle? WHERE?” They hit themselves on the helmet, twice.", luck: "“I do not NEED luck!” Perhaps a little." }, cool: { still: "They look back. It is like looking at a wall that is looking at a wall.", threat: "They tilt their head, as if you had told them the time.", joke: "“There is no beetle.” They did not even look.", luck: "That was not in the plan. For one breath they do not know where to put their hands." },
    vain: { still: "They wait for your answer. It does not come. They look down at themselves to see what is wrong.", threat: "“Brave? I will be MAGNIFICENT.”", joke: "“It is meant to be there.”", luck: "“How sweet,” they say, a size larger than before." }, soft: { still: "They smile at you, and it is a sad sort of smile.", threat: "They swallow. They think of somebody at home. You can see it, and you do not feel very proud of yourself.", joke: "They laugh! It does them good. They are breathing much more easily.", luck: "“And you,” they say. Now it is worse for both of you." },
    odd: { still: "“What? Why are you looking like that? What do you KNOW?”", threat: "“Who? Me? Oh, you mean ME.”", joke: "“I know! He is called Marcus!”", luck: "They look so happy that you wish you had said something else." },
  };
  /* who is worth a word: names, old quarrels, titles, and now and then a stranger */
  H.talky = (m, f, foe) => { const G = G_(); return f.id === "me" && foe && !foe.beast && !!(foe.famous || foe.rival || (G.nem[foe.id] || 0) >= 1 || m.type === "champion" || m.league || dice(foe.name.length + m.day)() < 0.34); };
  H.dare = (foe) => foe.id === "orcus" ? "" : (G_().nem[foe.id] || 0) >= 2 && R() < 0.5 ? pick(["You and I. Again. I have thought of very little else.", "I have had this dream. You do not get up in it.", "They have stopped asking me about anybody else, you know. Only you."]) : GL.Life.say(foe, "dare");
  /* k: what you said. Returns what they do about it, and what it does to the fight */
  H.answer = (foe, k) => { const g = foe.id === "orcus" ? "cool" : H.group(foe), hit = BEST[g] === k, miss = WORST[g] === k; const G = G_(); (G.read = G.read || {})[g + k] = 1; if (hit) { G.st.words = (G.st.words || 0) + 1; GL.Ach.check(); } return { t: foe.id === "orcus" ? "The helmet does not move. There might be nobody in it." : RE[g][k], edge: foe.id === "orcus" ? 0 : hit ? -0.06 : miss ? 0.03 : 0, favor: k === "joke" ? 7 : k === "luck" ? 4 : k === "threat" ? 3 : 0, hit: foe.id === "orcus" ? 0 : hit ? 1 : miss ? -1 : 0 }; };
  H.known = (foe, k) => { const r = G_().read || {}, g = H.group(foe); return r[g + k] ? (BEST[g] === k ? 1 : WORST[g] === k ? -1 : 0) : null; };
  /* the last word belongs to whoever is left */
  H.after = (S) => { const l = ((S.m && S.m.foes) || []).map((x) => GL.F(typeof x === "string" ? x : x && x.id)).filter(Boolean), foe = S.who || (l.length === 1 ? l[0] : null); if (foe && S.verdict !== "kill" && foe.traits && foe.id !== "orcus") return { f: foe, t: GL.Life.say(foe, S.win ? "fall" : "beat") }; return { t: pick(GL.CORNER[S.win ? "win" : "lose"]) }; };
  H.night = () => { const G = G_(), l = GL.NIGHTS.filter(ok), n = l.reduce((a, x) => a + (x.w || (x.if ? 2 : 1)), 0); let q = R() * n; for (const x of l) if ((q -= x.w || (x.if ? 2 : 1)) < 0) { if (G.lastN !== x.t) { G.lastN = x.t; return x.t; } } return l[0].t; };

  Object.assign(GL.ACH, {
    nosy: ["Curious", "See everything there is to see in ten corners", () => H.nosy() >= 10], nosyall: ["Nothing Gets Past You", "See everything in thirty corners", () => H.nosy() >= 30], dog1: ["She Answers to It", "Give the dog of the yard a name", (G) => !!(G.dog && G.dog.name)], fire1: ["One More Log", "Sit by the fire ten times", (G) => (G.st.fires || 0) >= 10], keep3: ["Where You Can See It", "Be given three keepsakes", (G) => (G.keep || []).length >= 3], song8: ["Eight Verses and a Chorus", "Sing the song of the yard until it has eight verses", (G) => (G.song || []).length >= 8], words5: ["The Beetle on the Helmet", "Find the right word before a fight five times", (G) => (G.st.words || 0) >= 5], wall1: ["Successus Was Here", "Write something on the long wall", (G) => (G.st.walls || 0) >= 1], yard10: ["A Word in Passing", "Stop to talk to ten people who are training", (G) => (G.st.yard || 0) >= 10], arm3: ["Knuckles on Wood", "Win three rounds of arm wrestling", (G) => (G.st.arms || 0) >= 3],
  });
})(globalThis.GL);
