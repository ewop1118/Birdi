/* Gladiator · data/younger.js: the story of the one who comes after you. Somebody else has been carrying your name around, and does you
   very well. Six scenes, one bout, and a place at the fence. "old" speaks with the face of whoever handed over the sword. */
(function (GL) {
  "use strict";
  const U = GL.U, h0 = (G) => (G.heirs || [])[0], ago = (G) => (G.flags.y0 ? G.day - G.flags.y0 : -1), own = (G) => G.schools.length > 0 && !G.travel, Y = "younger", alive = (G) => G.fighters[Y] && !G.fighters[Y].dead, booked = (G) => G.booked.some((m) => m.story === "younger");
  /* the old one has a face and a voice wherever a scene needs them. Not in any list of people: you meet this one at the fence */
  Object.defineProperty(GL.NPCS, "old", { enumerable: false, configurable: true, get: () => { const G = GL.G, h = G && h0(G); return h ? { name: h.name, short: h.n, role: "At the fence", where: ["", ""], look: { ...(h.look || {}), f: h.f, robe: "tunic", col: "#5a4630", age: 46 }, hi: [""], warm: [""], ask: [] } : undefined; } });
  const text = GL.Story.text; GL.Story.text = (t) => { const G = GL.G, h = G && h0(G); return text(t).replace(/\{old\}/g, h ? h.n : "the founder").replace(/\{oh\}/g, h && h.f ? "she" : "he").replace(/\{Oh\}/g, h && h.f ? "She" : "He").replace(/\{om\}/g, h && h.f ? "her" : "him"); };
  /* he learned everything he knows by looking through a gap in a wall */
  const come = (G) => { if (alive(G)) return; const h = h0(G) || {}, f = GL.makeFighter({ id: Y, name: "Faustus", ep: "the Younger", cls: h.cls || G.me.cls, lvl: Math.max(4, G.me.lvl), origin: "campania" in GL.ORIGINS ? "campania" : G.me.origin, traits: ["ambitious", "kind"], age: 18, f: 0, w: 14, l: 1, house: null, status: "free", bio: "Carried water for " + (h.n || "somebody") + " for two summers. Has not stopped since.", cap: 40, gift: 0.1 }); f.w = 14; f.l = 1; f.look = { ...(f.look || {}), hair: (h.look || {}).hair || (f.look || {}).hair }; G.fighters[Y] = f; };
  const fit = (G) => { const f = G.fighters[Y]; if (f) { for (let i = 0; i < 60 && f.lvl < G.me.lvl; i++) GL.addXp(f, GL.xpNeed(f.lvl)); GL.autoSkill(f); /* a copy is almost as good */ for (let i = 0; i < 60; i++) { const q = GL.power(f) / GL.power(G.me); if (q > 0.88 && q < 1.02) break; GL.ATTR_IDS.forEach((k) => { f.attr[k] = U.clamp(f.attr[k] + (q < 0.95 ? 1 : -1), 6, 99); }); } f.inj = []; f.cond = 100; } };
  const warm = (n) => (G) => { G.flags.ykind = (G.flags.ykind || 0) + n; };
  Object.assign(GL.SCENES, {
    y1: { bg: "tavern", s: [
      ["", "Martial reads it out, because it is the kind of thing that he likes to read out. It is a painted notice, from Nola. Somebody has pulled it off a wall."],
      ["martial", "“On the Ides, {old} the Younger, heir to the sword, the hand and the heart of the great {old}.” It is quite well put. I did not write it."],
      ["", "You look at your own hand. The sword is in it. You had been fairly sure about that."],
      ["old", "Faustus."],
      ["old", "He carried my water, when I was new here. Two summers. He was so small that he had to hold the bucket with both arms, like a dog that does not want to be washed. I never knew what became of him."],
      { c: [
        { t: "“Did you promise him anything?”", go: "p" }, { t: "“He can have the notice. I have the sword.”", fx: { fame: 4 }, go: "s" }, { t: "“Is he any good?”", fx: warm(1), go: "g" },
      ] },
      { at: "p" }, ["old", "I may have said something. You say things to children. “One day all of this,” you say, and you mean the bucket."], { go: "z" },
      { at: "s" }, ["old", "That is just what I would have said. It was not always clever, when I said it."], { go: "z" },
      { at: "g" }, ["old", "How would I know? He was a boy. He was very good with the bucket."],
      { at: "z" }, ["martial", "Fourteen wins. One loss. The one was in the rain. I only mention it."],
    ] },
    y2: { bg: "yarddawn", s: [
      { fx: (G) => { come(G); fit(G); } },
      ["", "He is standing at the gate in the morning, in full armor, an hour before breakfast. He is eighteen. He stands the way that {old} stands, a little to the left, for the bad knee. There is nothing wrong with his knee."],
      [Y, "I have come to see {om}. I mean the... I have come to see {old}."],
      ["old", "You have grown."],
      [Y, "I looked through the wall. There was a gap, by the kitchen. Every day, after you sent me home. I have got all of it. I have got the shoulder. Look."],
      ["", "He draws, and turns, and it is so exactly right that the whole yard goes quiet. It is like hearing somebody dead cough in the next room."],
      [Y, "And then they told me that you had given it to somebody. To a stranger. So I thought that I would come and see what I had done wrong."],
      { c: [
        { t: "“Nothing. Nobody told you, that is all. Come in.”", fx: (G) => { warm(2)(G); return GL.fx({ human: 4 }); } }, { t: "“You do it very well. Who does YOU?”", fx: (G) => { warm(1)(G); return GL.fx({ rep: 3 }); }, go: "w" }, { t: "“Show me, then. Wooden swords.”", go: "f" },
      ] }, { go: "f" },
      { at: "w" }, ["", "He opens his mouth, and closes it. You can see the question go in. It will be some time before it comes out on the other side."],
      { at: "f" }, ["", "Somebody throws you two wooden swords. {old} goes to the fence, and finds the smooth place, and for the first time since you have known this yard does not seem to know which side to look at."],
      { fight: { foe: Y, touch: 7, blunt: 1, name: "The one with the bucket" }, win: "good", lose: "bad" },
      { at: "good" }, [Y, "{Oh} would have gone left there. At the end. {Oh} ALWAYS goes left there."], ["old", "I would have, yes. That is why I am over here."], { fx: { fame: 6, xp: 80 } }, { go: "e" },
      { at: "bad" }, [Y, "I am sorry. I am sorry! Did I do it wrong?"], ["old", "No. You did it exactly right. That is what worries me."], { fx: { xp: 120 } },
      { at: "e" }, ["", "He leaves by the kitchen side. On the way out he puts his hand on a certain place in the wall, down low, where there is a gap."],
    ] },
    y3: { bg: "yardnight", s: [
      ["", "You find {old} by the kitchen wall, on the ground, with an eye to the gap. From the other side it must have looked like an eye."],
      ["old", "You can see everything from here. I never knew. You can see how I drop the shoulder. You can see me shouting at people. I look so angry. I was only ever trying to remember what came next."],
      { c: [
        { t: "“Why did you choose me, and not him?”", go: "a" }, { t: "“What do you see when you look at me?”", go: "b" }, { t: "Lie down as well, and look through the gap.", fx: { morale: 6 }, go: "c" },
      ] },
      { at: "a" }, ["old", "I did not know that there was a him. And you never did what I told you. I thought: that one will be all right without me."], { go: "z" },
      { at: "b" }, ["old", "I look for me. And I cannot find me. It annoyed me for a month. And then I slept through the night, for the first time since I came here."], { go: "z" },
      { at: "c" }, ["", "It is a small, round yard, with a very bright sky. Everybody in it looks like somebody. You lie there for quite a time, the two of you, like children."],
      { at: "z" }, ["old", "He saw all of it but the one thing. You cannot see it from here. I was never doing me. I was doing Maro."],
    ] },
    y4: { bg: "street", s: [
      ["", "The city has chosen. That is to say, it has chosen twice. On one side of the street they have painted {name}. On the other side they have painted THE REAL ONE, with an arrow."],
      ["laetus", "It is a gift. It is a gift! Two of you, one name, one afternoon. I have sold the awnings already."],
      [Y, "I did not ask for the arrow."],
      ["", "He has lost weight. There is a man behind him, in good shoes, who does not introduce himself, and who laughs a moment before the jokes."],
      [Y, "They paid for my armor. And the notices, and the room. They say that it is nothing. They say that I only have to win it once. They have a paper."],
      { c: [
        { t: "Pay the man in the good shoes. (1,500 HS)", need: { money: 1500 }, fx: (G) => { warm(3)(G); G.flags.ypaid = 1; return GL.fx({ money: -1500, why: "Somebody else's paper", human: 6 }); }, go: "pay" }, { t: "“Whoever wins, come and eat with us after.”", fx: warm(2), go: "eat" }, { t: "“Then you should not have signed.”", fx: (G) => { warm(-2)(G); return GL.fx({ rep: 4 }); }, go: "no" },
      ] },
      { at: "pay" }, ["", "The man counts it twice, and is rather hurt that you have it. He gives you the paper. You give it to Faustus. Faustus does not know what to do with his face."], [Y, "But we still... I still have to. I have to know."], ["", "You tell him that of course he does."], { go: "z" },
      { at: "eat" }, [Y, "Whoever wins?"], ["", "He looks at the man in the good shoes, and back at you. You think that nobody has said the word “after” to him for some time."], { go: "z" },
      { at: "no" }, [Y, "No. I suppose that {oh} would have said that too."], ["", "You do not ask who he means. It does not feel like a compliment, and it was not meant as one."],
      { at: "z" }, { fx: (G) => { come(G); fit(G); const c = GL.CITIES[G.city].tier ? G.city : "capua"; GL.Story.book({ story: "younger", type: "rivalry", city: G.schools.some((s) => s.city === c) ? c : G.schools[0].city, days: 4, foe: Y, purse: 4200, name: "The two of them" }); return ["In four days: The two of them"]; } },
      ["old", "I will be at the rail. Do not look at me. Neither of you. Do you hear? You will both look at me."],
    ] },
    y5: { bg: "clinic", s: [
      ["", "He is sitting on the edge of the bed, with his feet not quite on the floor. Without the armor he is only somebody who is eighteen."],
      { if: (G) => !!G.flags.won_younger, go: "won" },
      [Y, "I won. I looked up, and {oh} was not looking at me. {Oh} was looking at you, to see if you were getting up."],
      [Y, "I thought that when I won I would be {om}."], { go: "m" },
      { at: "won" }, [Y, "I did it all right. All of it. I did the shoulder. I did the thing with the left."],
      [Y, "And you did something else. I kept waiting for you to do the next bit, and you kept doing something ELSE."],
      { at: "m" }, ["old", "Move over."],
      ["", "{old} sits down next to him. It is a narrow bed. They both sit a little to the left."],
      ["old", "I had a bad knee, boy. That was all it was, the shoulder. I was falling over, for years, in such a way that nobody noticed. You have two good knees. What in the world would YOU do with them?"],
      { c: [
        { t: "“Come to us. As Faustus.”", fx: (G) => { G.flags.yend = 1; const f = G.fighters[Y]; if (f) { f.ep = "of the Bucket"; f.temp = 0; f.loyalty = 80; f.morale = 80; f.status = "free"; const s = G.schools.find((q) => q.roster.length < GL.School.cap(q)) || G.schools[0]; f.house = s.id; s.roster.push(f.id); GL.hist(f, "Came in by the front gate."); } return [...GL.fx({ human: 8, rep: 10 }), "Faustus has joined your school"]; }, go: "stay" },
        { t: "“Keep the name. You earned it more than I did.”", fx: (G) => { G.flags.yend = 2; return GL.fx({ human: 12, fame: 30 }); }, go: "keep" },
        { t: "“Go home. Sleep. Then find out.”", fx: (G) => { G.flags.yend = 3; return GL.fx({ rep: 14, xp: 200 }); }, go: "home" },
      ] },
      { at: "stay" }, [Y, "Is there a bucket?"], ["old", "There is ALWAYS a bucket."], { go: "z" },
      { at: "keep" }, ["", "He thinks about it for so long that somebody brings a lamp."], [Y, "No. Thank you. I think that I would like to see what mine sounds like."], { go: "z" },
      { at: "home" }, [Y, "Find out what?"], ["", "Nobody tells him. After a moment he starts to laugh. It is not a laugh that you have heard before. It is not one of {old}'s."],
      { at: "z" }, { fx: (G) => { G.flags.yday = G.day; } },
    ] },
    y5k: { bg: "clinic", s: [
      ["", "They have put a cloth over him. It is one of yours. {old} is sitting next to it, with a bucket, for some reason. It is a very old bucket."],
      ["old", "He brought it with him. It was with his things."],
      ["", "You had been told to do it by eight thousand people. It had seemed like a great many."],
      { c: [{ t: "Sit down on the other side.", fx: { human: 4 } }, { t: "“I am sorry.”", fx: { human: 2 } }] },
      ["old", "I said “one day all of this.” You say things to children."],
      { fx: (G) => { G.flags.yend = 4; G.flags.yday = G.day; return ["Something has gone out of the yard"]; } },
    ] },
    y6: { bg: "yarddawn", s: [
      ["", "You are up before everybody. You do the whole of it, from the gate to the last post, as you do it now, which is not how you were taught. It takes as long as it takes. When you stop, you notice that somebody is at the fence."],
      { if: (G) => G.flags.yend === 4, go: "sad" },
      ["", "{old} has been there for some time. You wait for it. There is always something. It is generally your feet."],
      ["old", "..."], ["old", "I have got nothing."],
      ["", "{old} looks quite shocked. You both think it over. Then {old} pats the smooth place on the wood, twice, as you would pat a horse, and goes in to breakfast."],
      { fx: (G) => { GL.Heart && GL.Heart.keep({ n: "A bucket", t: "For somebody small. It hangs by the kitchen, over a gap in the wall that nobody has ever mended.", k: "bucket", from: h0(G) ? h0(G).n : "" }); return ["For your shelf: a bucket", ...GL.fx({ rep: 20, fame: 20, morale: 15, human: 4 })]; } }, { go: "z" },
      { at: "sad" }, ["old", "Your feet are right."],
      ["", "It is what you had wanted to hear, ever since the beginning. {old} says it to the ground, and goes in. The two of you will be all right. It will only take some time."],
      { fx: { rep: 10, xp: 200 } },
      { at: "z" }, ["", "In the kitchen wall, low down, there is a gap. This morning there is an eye in it. It belongs to somebody of about nine, who has a bucket."],
    ] },
  });
  GL.SIDEBEATS.push(
    { id: "y1", when: (G) => { if (!h0(G) || !own(G)) return false; if (!G.flags.y0) G.flags.y0 = G.heirs[G.heirs.length - 1].d || G.day; return ago(G) >= 7 && G.place === "tavern"; } },
    { id: "y2", when: (G) => !!G.seen.y1 && own(G) && ago(G) >= 14 && G.place === "ludus" && G.me.cond > 45 }, { id: "y3", when: (G) => !!G.seen.y2 && own(G) && ago(G) >= 21 && G.place === "ludus" },
    { id: "y4", when: (G) => !!G.seen.y3 && own(G) && ago(G) >= 28 && G.place === "street" && !G.booked.some((m) => m.who === "me" && m.day - G.day < 7) && G.me.cond > 50 }, { id: "y5k", when: (G) => !!G.seen.y4 && !G.seen.y5 && !booked(G) && !alive(G) }, { id: "y5", when: (G) => !!G.seen.y4 && !G.seen.y5k && !booked(G) && !!alive(G) },
    { id: "y6", when: (G) => !!G.flags.yday && G.day >= G.flags.yday + 5 && own(G) && G.place === "ludus" },
  );
  /* where to go for the next part. Shown with the other goals */
  const goals = GL.Story.goals; GL.Story.goals = () => { const G = GL.G, l = goals(); if (!h0(G) || G.seen.y6 || !own(G)) return l; const t = !G.seen.y1 ? (ago(G) >= 7 ? "Somebody in the tavern has a notice from Nola" : "") : !G.seen.y2 ? "Somebody is asking for the founder. Be at the school" : !G.seen.y3 ? "The founder is not sleeping. Be at the school" : !G.seen.y4 ? "They are painting names on walls. Go to the city" : booked(G) ? "Meet the one with the bucket" : ""; return t ? [{ goal: t, side: 1 }, ...l] : l; };
  Object.assign(GL.ACH, { younger: ["Nothing About Your Feet", "Hear nothing at all from the fence", (G) => !!G.seen.y6 && G.flags.yend !== 4], bucket: ["There Is Always a Bucket", "Give Faustus a bed under his own name", (G) => G.flags.yend === 1] });
})(globalThis.GL);
