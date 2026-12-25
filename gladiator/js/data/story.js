/* Gladiator · data/story.js: the main storyline. BEATS say when each scene plays; SCENES hold the script.
   A step is ["who", "text"], {c: choices}, {go}, {at: label}, {fx}, {fight} or {end}. "" is the narrator, "me" is you. */
(function (GL) {
  "use strict";
  const has = (f) => (G) => !!G.flags[f];
  const done = (G, s) => G.flags["won_" + s] || G.flags["lost_" + s];
  const alive = (id) => !!GL.G.fighters[id];
  GL.HOMES = { dacia: "a village above the Orăștie pass", thrace: "a horse-farm in the Haemus hills", britannia: "a round-house village by the Severn", germania: "a clearing past the Rhine", numidia: "a well-town at the edge of the desert", greece: "a white town on the Thessalian coast", syria: "a caravan stop west of Palmyra", gaul: "a smithy in the Arverni hills", italy: "a farm outside Beneventum", egypt: "a river landing below Memphis" };
  GL.CHAPTERS = [null, ["Chains", "You belong to someone else."], ["Sand and Blood", "Win, and be worth keeping alive."], ["The Price of a Life", "There is a number, and somebody wrote it down."], ["A House of One's Own", "You know what a gate looks like from the inside."], ["The Senate and the Sand", "The man who sold you is giving a dinner."], ["The Hundred Days", "Rome has built the largest arena in the world, and there is a space in it your size."], ["Legend", "What will they carve under your name?"]];

  GL.BEATS = [
    { id: "arrive", ch: 1, when: () => true, goal: "Arrive at the Ludus Corvinus" },
    { id: "oath", ch: 1, when: (G) => done(G, "first"), goal: "Train, then survive your first bout in Capua", go: "training" },
    { id: "bato", ch: 2, when: (G) => G.st.wins >= 3 && alive("bato"), skip: (G) => GL.free(), goal: "Win three bouts", go: "arena", n: (G) => [G.st.wins, 3] },
    { id: "tour", ch: 2, when: (G) => G.st.wins >= 5, skip: () => GL.free(), goal: "Win five bouts, so that Corvus takes you on tour", go: "arena", n: (G) => [G.st.wins, 5] },
    { id: "ledger", ch: 2, when: (G) => done(G, "tour") && G.day > (G.flags.tourDay || 0) + 9, skip: () => GL.free(), goal: "Fight Sura's man in Pompeii, then return to Capua", go: "arena" },
    { id: "post", ch: 2, when: (G) => G.me.lvl >= 6 && G.st.wins >= 9 && alive("ferox"), skip: () => GL.free(), goal: "Reach level 6 and nine victories, then challenge Ferox for the first post", go: "arena", n: (G) => [Math.min(G.st.wins, 9), 9] },
    { id: "batofall", ch: 2, when: (G) => G.st.wins >= 11 && G.seen.post && alive("bato") && alive("orcus"), skip: () => GL.free(), goal: "Win eleven bouts", go: "arena", n: (G) => [G.st.wins, 11] },
    { id: "freedom", ch: 3, when: () => GL.Chains.gate(), get goal() { return GL.Chains.full() ? "Fight your last bout in Capua, and walk out of the gate" : "Put aside " + GL.U.num(GL.G.freedom.price) + " sesterces to buy your freedom"; }, go: "character", n: (G) => [G.freedom.paid, G.freedom.price] },
    { id: "gate", ch: 4, when: (G) => G.schools.length > 0, goal: "Buy a ludus of your own", go: "school" },
    { id: "bread", ch: 4, when: () => GL.crew().length >= 3, goal: "Recruit three fighters", go: "recruit", n: () => [GL.crew().length, 3] },
    { id: "patron", ch: 4, when: (G) => G.st.teamWins >= 3, goal: "Win three bouts with your own fighters", go: "arena", n: (G) => [G.st.teamWins, 3] },
    { id: "cotta", ch: 5, when: (G) => G.rep >= 320, goal: "Reach 320 reputation, and Rome will notice", go: "rankings", n: (G) => [Math.floor(G.rep), 320] },
    { id: "trial", ch: 5, when: (G) => G.flags.cottaAlly || ((G.flags.ev1 ? 1 : 0) + (G.flags.ev2 ? 1 : 0) + (G.flags.ev3 ? 1 : 0) >= 3 && G.inf >= 40), goal: "Gather three proofs against Cotta, and 40 influence to be heard", go: "politics", n: (G) => [(G.flags.ev1 ? 1 : 0) + (G.flags.ev2 ? 1 : 0) + (G.flags.ev3 ? 1 : 0), 3] },
    { id: "invite", ch: 6, when: (G) => G.day >= 397 && G.rep >= 420, goal: "The new amphitheatre opens in April of AD 80. Arrive with 420 reputation", go: "rankings", n: (G) => [Math.floor(G.rep), 420] },
    { id: "semi", ch: 6, when: has("won_hundred"), goal: "Win the Tournament of the Hundred Days in Rome", go: "arena" },
    { id: "unmask", ch: 6, when: has("won_orcus"), goal: "Defeat Orcus", go: "arena" },
    { id: "legend", ch: 7, when: (G) => G.seen.unmask && G.day > (G.flags.unmaskDay || 0) + 6, goal: "Go home, and decide what comes next", go: "story" },
  ];
  /* dated scenes that stand beside the main line */
  GL.SIDEBEATS = [
    { id: "lastbout", when: (G) => GL.Chains.full() && G.flags.oath },
    { id: "tremor", when: (G) => G.day >= 218 && G.day < 237 && G.flags.oath },
    { id: "ash", when: has("eruption") },
    { id: "halcyon", when: (G) => G.flags.hunt2 && G.city === "puteoli" && G.place === "port" },
    { id: "corvusledger", when: (G) => G.flags.hunt1 && G.city === "capua" && G.place === "ludus" },
    { id: "witness", when: (G) => G.flags.hunt3 && G.city === "rome" && G.place === "tavern" },
    { id: "hundredlost", when: (G) => G.flags.lost_hundred && !G.booked.some((m) => m.story === "hundred"), again: 1 },
    { id: "orcuslost", when: (G) => G.flags.lost_orcus && !G.booked.some((m) => m.story === "orcus"), again: 1 },
    { id: "amazonmeet", when: (G) => G.quests.amazon && !G.quests.amazon.done && G.city === "ephesus" && G.place === "arena" && alive("amazon") && alive("achillia") },
  ];

  GL.SCENES = {
    intro: { bg: "ship", s: [
      ["", "AD 79. The Emperor Vespasian is dying, though nobody is allowed to say so."],
      ["", "You come from {home}. Eleven nights ago there was no war there. There were riders with torches all the same, and wooden collars already cut to size."],
      ["", "They marched you to the coast and put you in the dark under a deck, with forty others. By the third day everyone had learned everyone's name. By the ninth, some of the names had no one to answer to them."],
      ["", "It had happened before. When you were a child they took Dorin, the big quiet man from the next farm, who always gave you the first water from his flask at harvest. People said that he was dead. It was easier."],
      ["", "Then daylight, gulls, and a man with a wax tablet who wrote down a number and hung it round your neck."],
    ] },
    arrive: { bg: "slaves", s: [
      ["", "Capua. The platform turns on a pole so that buyers need not walk around you."],
      ["corvus", "Teeth. Hands. Now walk. ...Somebody fed this one properly once."],
      ["", "The dealer says two thousand five hundred. The man in the wine-red toga laughs until the dealer says two thousand."],
      ["corvus", "What are you called? Not that I need to know. The crowd likes a name."],
      ["me", "{name}."],
      ["corvus", "{name}. It will do. I am Gnaeus Servilius Corvus, and that is my wagon. You will find it has only one direction."],
      { say: (G) => { const D = GL.PROLOGUE[G.me.origin], p = G.flags.pro, L = []; if (!D || !p) return L; L.push(["corvus", D.cor], ["me", D.me]); if (p.quick) return L;
        L.push(["", "He takes the dealer's tablet, and holds it at the far end of his arm, the way people do who will not admit to their eyes."]);
        L.push(["corvus", p.free ? "“Three men to hold it.” Three. He has written that as a complaint. I should have written it larger." : "“Quiet when taken.” Hm. In my experience the quiet ones are doing arithmetic."]);
        L.push(["corvus", p.win ? "And won a fight with bare hands, the same day. In front of a village. So you have had an audience before." : "And lost a fight with bare hands, the same day, and stood up again. Good. Winning cannot be taught to somebody who does not stand up again."]);
        L.push(["", p.cup === "cupGave" ? "At the end of the platform the old one from the line lifts one hand, as far as the rope allows. Then somebody buys the rope." : p.cup === "cupHalf" ? "Behind you in the line, somebody says “half”, quite softly, and two others laugh. It is not much of a joke. It is yours." : "The old one from the line is standing at the end of the platform. You look for something to say. By the time you have it, the place is empty."]);
        L.push(p.keep === "keepHid" ? ["corvus", "There is something in your left hand. I have bad eyes. Keep it that way."] : p.keep === "keepSwap" ? ["corvus", "And what is that? No. Never mind. If the port let you keep it, it is not worth what I should have to write."] : ["", "Your hand closes on nothing. It will do that for some weeks."]); return L; } },
      { bg: "yard" },
      ["", "A square of raked sand, a high wall, and wooden posts hacked into the shape of men. Thirty fighters stop what they are doing and look at your feet."],
      ["maro", "I am Maro. You will call me Doctore. I was bought for less than you, and I have a wooden sword on my wall that says I may leave. Ask yourself why I am still here, and you will start to learn."],
      ["bato", "Do not stare at the big one. That is Ferox. He is first post here. And do not stare at Achillia either. In fact, find a wall you like."],
      ["ferox", "Another mouth. Give it a month."],
      ["maro", "Enough. {name}, take a wooden sword. Bato, take the net and be gentle. I want to see what we have bought."],
      { fight: { foe: "bato", touch: 5, blunt: 1, tut: 1, name: "The first lesson" }, win: "good", lose: "bad" },
      { at: "good" }, ["bato", "Ow! He said gentle to me. Nobody said it to you."], ["maro", "You move before you think. Often that is a fault. Here we will see."], { go: "on" },
      { at: "bad" }, ["bato", "Do not feel bad. The net gets everybody the first time. It got me, and I was holding it."], ["maro", "You got up every time. I can teach the rest."],
      { at: "on" },
      ["corvus", "Good. Four days, Maro. The aedile wants an opening bout, and this one is going in it."],
      ["maro", "Four days is a murder, not a debut."],
      ["corvus", "Four days is what the roof costs."],
      ["philaenis", "I am Philaenis. I sew. Come and see me before you need me. Everyone comes after."],
      ["maro", "You have three hours of light each day that are worth anything. Spend them at the post, or on the mat, or on your back resting. Choose well. Nobody else here will choose for you, and it is the only thing you own."],
      { fx: (G) => { GL.Story.book({ story: "first", type: "duel", city: "capua", days: 4, k: 0.72, purse: 300, name: "Your first bout" }); G.flags.met = 1; } },
    ] },
    oath: { bg: "yardnight", s: [
      ["", "They give you the night off your feet. The whole familia is in the yard, with one torch and one bowl."],
      { if: (G) => G.flags.won_first, go: "w" },
      ["maro", "You lost, and the crowd let you live. Remember exactly how that felt. Most men only find out once."], { go: "both" },
      { at: "w" }, ["maro", "You won. It was ugly, and you won. We will work on the first of those."],
      { at: "both" },
      ["corvus", "The oath, then. You have earned the right to say it."],
      ["maro", "To be burned, to be bound, to be beaten, to be killed by the sword. Say it."],
      { c: [
        { t: "Say the oath, word for word.", fx: { rel: { maro: 6, corvus: 6 }, flag: "saidOath" }, go: "end" },
        { t: "Say it, but look at the gate the whole time.", fx: { rel: { maro: 3, achil: 6 }, flag: "gateOath" }, go: "end" },
        { t: "Add your own line: “And to walk out of here.”", fx: { rel: { corvus: -4, maro: 6, achil: 4 }, fame: 3, flag: "boldOath" }, go: "bold" },
      ] },
      { at: "bold" }, ["ferox", "They all add something. We bury it with them."], ["maro", "Leave it. I added a line too."],
      { at: "end" },
      ["corvus", "Now, business. Half of any purse you win is yours. It goes in a box with your name on it, and I do not steal from boxes. Bad for trade."],
      ["corvus", "You cost me two thousand. Feeding, training, doctor, wear on my sand. Call it six. Six thousand sesterces, in my hand, and you walk out of the front."],
      ["bato", "I have ninety so far. I had a hundred and ten, but there was a melon."],
      ["maro", "You may go into the town now, when your work is done. The tavern, the smith, the market. If you run, he sells Bato. That is how it works. It is always somebody else."],
      { fx: (G) => { G.flags.oath = 1; G.chapter = 2; G.money += 40; GL.World.refreshOffers(); } },
    ] },
    bato: { bg: "cell", s: [
      ["", "Rain on the roof tiles. Bato has the next bunk, which means that you have not slept properly since March."],
      ["bato", "Three wins! You know what they have written by the baths? “{name} has arrived.” The spelling is terrible. I did it myself."],
      ["bato", "I have been thinking. When we both get out, we buy a boat. You do the rowing, because look at you, and I will do the nets, because I am an expert, please ignore your own experience of that."],
      { c: [
        { t: "“A boat. Agreed.”", fx: { flag: "boat", do: () => { bond("bato", 40); }, morale: 8 }, go: "a" },
        { t: "“Save your money. No more melons.”", fx: { flag: "batoSave", do: () => { bond("bato", 25); } }, go: "b" },
        { t: "“Do not make plans in here. It hurts more.”", fx: { do: () => { bond("bato", 5); }, rel: { achil: 3 } }, go: "c" },
      ] },
      { at: "a" }, ["bato", "I will need you to put that in writing. You can write? Wonderful. Teach me, and then put it in writing."], { go: "z" },
      { at: "b" }, ["bato", "It was a very good melon. ...All right. No more melons."], { go: "z" },
      { at: "c" }, ["bato", "It hurts either way. This way I get a boat out of it."],
      { at: "z" }, ["", "He is asleep before you can answer. He says something about oars."],
    ] },
    tour: { bg: "villa", s: [
      ["corvus", "Pack. We are going to Pompeii. Numerius Sura is giving games, and he has invited me, which means that he wants to be seen being richer than me."],
      ["", "The night before the games there is a banquet. The fighters eat on couches in the middle of the room, and the guests walk around looking at them. It is an old custom. It is meant as an honor."],
      ["sura", "Corvus's new bird. Smaller than I heard. Murranus! Come and see what you will be killing next year."],
      ["murranus", "I have seen it. I have stepped in it."],
      ["", "A silver-haired man in a broad purple stripe is watching you. Not your arms. Your face, as if he had mislaid something and was trying to remember where."],
      ["cotta", "Where do you come from, gladiator?"],
      { c: [
        { t: "Tell him the truth: {home}.", fx: { flag: "toldCotta", rel: { cotta: -6 } }, go: "a" },
        { t: "“From Capua, sir. Corvus made me.”", fx: { rel: { corvus: 8, cotta: 2 } }, go: "b" },
        { t: "“You are staring, Senator. It costs extra.”", fx: { fame: 8, rel: { cotta: -10, aurelia: 10 } }, go: "c" },
      ] },
      { at: "a" }, ["", "Something closes behind his eyes, softly, like a good door."], ["cotta", "I do not know the place."], ["", "He says it too fast."], { go: "z" },
      { at: "b" }, ["cotta", "A diplomatic answer. Keep giving those."], { go: "z" },
      { at: "c" }, ["", "One person in the room laughs out loud: a woman in dark violet, by herself, near the fountain."], ["cotta", "Spirited. That usually wears off."],
      { at: "z" },
      ["", "Behind Sura, against the wall, stands a man in a black helmet with no crest. He has worn it all through dinner. He has not eaten."],
      ["bato", "That is Orcus. Thirty-eight fights. Do not look at him. I am serious this time."],
      ["", "The helmet turns toward you, and stays there."],
      { fx: (G) => { G.flags.tour = 1; G.flags.tourDay = G.day; GL.Story.book({ story: "tour", type: "duel", city: "pompeii", days: 3, house: "suranus", k: 0.95, purse: 1000, name: "Guest of the House of Sura" }); GL.World.refreshOffers(); } },
    ] },
    ledger: { bg: "clinic", s: [
      ["philaenis", "Shut the door. Sit. If someone comes in, you have a cough."],
      ["", "She takes a wax tablet from under the clean linen. It is a bill of sale, and your number is on it."],
      ["philaenis", "I copy every purchase. Prisoners of war have a mark from the quaestor: when, where, which legion. It is what makes it legal. Yours has a mark. I know that mark. The man who used that seal died four years ago."],
      ["me", "What does it mean?"],
      ["philaenis", "It means that there was no war. Nobody captured you. You were stolen. There is a law about it, the Lex Fabia, and it has teeth. You were never a slave, {name}. Not for one day."],
      ["", "The tablet is very light. The dealer's name is false. Under it, small and neat, is the ship: Halcyon. And beside the price, a single initial. V."],
      { c: [
        { t: "Take the tablet to Corvus. Now.", fx: { rel: { corvus: -8 }, flag: ["confronted", "share"] }, go: "a" },
        { t: "“Keep it safe. I need to be free before I can be right.”", fx: { rel: { philaenis: 12 }, flag: "patient" }, go: "b" },
        { t: "Show it to Maro.", fx: { rel: { maro: 12, philaenis: 4 }, attr: { tec: 1 } }, go: "c" },
      ] },
      { at: "a" }, ["corvus", "...I did not know. Do not look at me like that, I said I did not know. I did not say that I had asked."], ["corvus", "I cannot let you go. If I do, I am admitting that I bought a free citizen of somewhere, and they will take the school. But your share goes up. Tonight. It is the most honest thing I can afford."], { go: "z" },
      { at: "b" }, ["philaenis", "That is the first sensible thing anyone has said in this room. It stays under the linen, where nobody in this house would ever look."], { go: "z" },
      { at: "c" }, ["maro", "I have trained a hundred and twelve people in this yard. How many of them had that mark?"], ["", "He goes back out and stands in front of the post for a long time without hitting it."],
      { at: "z" }, ["", "A slave with a grievance is a runaway waiting to happen. A free fighter with money is a plaintiff. You know what you need to be."],
      { fx: (G) => { G.flags.ledger = 1; G.flags.ev3 = 1; G.chapter = Math.max(G.chapter, 3); } },
    ] },
    post: { bg: "yard", s: [
      ["", "There are four posts in the yard. The first has stood by the shade since before the wall was built, and for nine years only one man has trained at it."],
      ["ferox", "You have been looking at my post."],
      ["maro", "The rule is older than any of us. The best of the familia takes the first post. Wooden swords, ten touches."],
      ["ferox", "I was brought here at eleven. This is the only thing that has ever been mine. Come and take it, if you can."],
      { fight: { foe: "ferox", touch: 10, blunt: 1, name: "For the first post" }, win: "w", lose: "l" },
      { at: "w" }, { fx: () => { GL.Chains.take(4); } }, ["", "He looks at the wooden sword in the sand as though it had spoken."],
      { c: [
        { t: "Offer him your hand. “We share the shade.”", fx: { flag: "feroxFriend", human: 4, rep: 14, rel: { maro: 8 }, do: () => bond("ferox", 55) }, go: "f" },
        { t: "Take the post without a word.", fx: { rep: 20, fame: 10, do: () => bond("ferox", -15) }, go: "s" },
        { t: "Make him rake the sand.", fx: { flag: "feroxFoe", human: -6, fame: 14, rep: 16, rel: { maro: -10, corvus: 4 }, do: () => bond("ferox", -70) }, go: "r" },
      ] },
      { at: "f" }, ["ferox", "...In nine years nobody has asked me to share anything."], { go: "z" },
      { at: "s" }, ["ferox", "Good. I would have thought less of you for a speech."], { go: "z" },
      { at: "r" }, ["", "He rakes it slowly, and perfectly. Nobody in the yard is looking at you."], { go: "z" },
      { at: "l" }, ["ferox", "Not yet. But you made me sweat, and I had forgotten what that was like."], { fx: { rep: 6, xp: 60, do: () => bond("ferox", 25) } },
      { at: "z" },
    ] },
    batofall: { bg: "gate", s: [
      ["", "Puteoli, in the heat. Corvus has been summoned to Sura's box, and he comes back grey."],
      ["corvus", "He has called in the debt. All of it. Or one bout, today, my choice of fighter against his choice. He said that he would accept the fisherman."],
      ["bato", "Against who?"],
      ["", "Nobody answers him. On the far side of the sand, a black helmet comes out of the dark."],
      ["bato", "Oh. ...Well. He has never fought a man who talks."],
      ["", "It takes less time than it takes to tell. Bato throws beautifully, once. Orcus walks through the net as if it were weather. Then Bato is on his knees with one finger raised, and Orcus stands over him, quite still, and does not strike. He is waiting. His hand is shaking."],
      ["sura", "Well? Finish it! I did not pay for a statue!"],
      { c: [
        { t: "Throw your savings to the editor for Bato's life. (700 HS)", need: { money: 700 }, fx: { money: -700, why: "Bato's life", flag: "batoLives", human: 6, do: () => bond("bato", 80) }, go: "pay" },
        { t: "Jump the wall and stand in front of him.", fx: { flag: ["batoLives", "jumped"], fame: 45, rep: 10, human: 8, injure: ["torso", 2], rel: { sura: -20, corvus: -5, maro: 12, achil: 12 }, do: () => bond("bato", 90) }, go: "jump" },
        { t: "Start the crowd shouting for mercy.", go: "crowd", fx: { do: (G) => { G.flags[G.fame >= 60 ? "batoLives" : "batoDead"] = 1; } } },
        { t: "Stay where you are. You belong to Corvus.", fx: { flag: "batoDead", rel: { corvus: 10, achil: -15, maro: -8 }, human: -6 }, go: "dead" },
      ] },
      { at: "pay" }, ["", "Coin rings on marble. The editor, who has a new villa to pay for, discovers the quality of mercy."], { go: "live" },
      { at: "jump" }, ["", "Fifteen thousand people breathe in together. The black helmet looks at you. Then, very slightly, so that only you could see it, it nods. The blow he gives you is a real one, but it is not where it would kill."], { go: "live" },
      { at: "crowd" }, { if: (G) => G.flags.batoDead, go: "nocrowd" }, ["", "Your voice first. Then a row, then a block, then the whole bowl of the arena: Mitte! Mitte! Let him go! Sura is many things, but he is not brave enough to argue with fifteen thousand people."], { go: "live" },
      { at: "nocrowd" }, ["", "You shout until your throat tears. A few rows take it up. It is not enough. They do not know your name well enough yet."], { go: "dead" },
      { at: "live" }, ["bato", "I had him worried."], ["", "He will not hold a trident again. Philaenis saves the arm, but not the grip."], ["bato", "Boats, then. You only need one good hand for boats. You are still rowing."], { fx: (G) => { const b = G.fighters.bato; if (b) { b.cap = b.lvl; b.hist.unshift({ d: G.day, t: "Lost the use of his throwing hand to Orcus at Puteoli." }); } } }, { go: "z" },
      { at: "dead" }, ["", "Orcus lowers the sword at last, and there is a sound from inside the helmet that nobody else seems to hear."], ["", "That night somebody has washed the words off the wall by the baths. All but the last one. “Arrived.”"], ["maro", "Nine out of ten, {name}. That is the number. I have never got it lower than that."], { fx: (G) => { if (G.fighters.bato) GL.kill(G.fighters.bato, "against Orcus at Puteoli"); G.me.morale = Math.max(10, G.me.morale - 30); } },
      { at: "z" }, ["", "On the road home you find that you are thinking about a shaking hand. A man who has won thirty-eight times should not shake."],
      { fx: { flag: "sawOrcus" } },
    ] },
    lastbout: { bg: "yard", s: [
      ["", "The last coin goes in, and there is no sound, because there is no longer any room for it to fall."],
      ["corvus", "So. It is full. ...I have already told the town, I am afraid. I told them last week. I can count too."],
      ["maro", "Nobody walks out of this gate from the back row. It has always been done the same way. One more bout. The last one is yours."],
      ["corvus", "The whole purse. Not half of it, not a share. In four days, here in Capua, and I will be in the front row with a cushion. Win or lose, on the next morning Maro opens the gate."],
      { c: [
        { t: "“Win, then.”", fx: { fame: 8, morale: 6 } },
        { t: "“Who is it?”", fx: { rel: { maro: 4 }, buff: { k: "purse", v: 0.1, days: 5 } } },
        { t: "Say nothing. Look at the gate.", fx: { morale: 12 } },
      ] },
      { fx: () => { GL.Chains.last(); } },
      ["maro", "Four days. Sleep, eat, and keep your left hand up. I would like to be bored."],
    ] },
    freedom: { bg: "yarddawn", s: [
      ["", "You put the box on his table. It takes both hands. He counts it twice, because that is who he is, and then sits looking at it, because that turns out to be who he is as well."],
      ["corvus", "{price}. In all my years, four people have put a full box on this table."],
      { if: (G) => G.flags.won_farewell, go: "fw" }, { if: (G) => G.flags.lost_farewell, go: "fl" }, { go: "f0" },
      { at: "fw" }, ["", "Your ears are still ringing. They were shouting your name in the street an hour after the last bout, and nobody had asked them to."], { go: "f0" },
      { at: "fl" }, ["", "You lost your last bout. Nobody has mentioned it. They have all, separately, brought you something to eat."],
      { at: "f0" },
      ["", "He could refuse. You both know it. There is no paper that would stop him."],
      ["corvus", "Maro! Get them up. All of them."],
      ["", "First light on the raked sand. The familia stands in two lines, and between them the gate, which you have only ever seen closed from this side."],
      ["maro", "I was going to say something. I have had fourteen years to think of it."],
      ["", "He takes a wooden sword from under his cloak. It is not a new one. The grip is worn to the shape of his own hand."],
      ["maro", "This one was mine. It has done its work. Your feet are still wrong."],
      { if: (G) => G.flags.batoLives, go: "bl" }, { go: "a" },
      { at: "bl" }, ["bato", "I am not crying. It is the wind. There is a great deal of wind in here."],
      { at: "a" },
      ["", "The gate is only wood. It weighs almost nothing. You had always imagined that it would be heavier."],
      { c: [
        { t: "Walk through without looking back.", fx: { fame: 20, flag: "leftClean" } },
        { t: "Turn, and salute every one of them.", fx: { fame: 10, rep: 15, human: 4, rel: { maro: 15, philaenis: 8, achil: 8 }, flag: "saluted" } },
        { t: "“Hold the door open. I am coming back for the rest of you.”", fx: { human: 10, rel: { maro: 15, corvus: -10, achil: 14 }, flag: "promise" } },
      ] },
      { bg: "road" },
      ["", "The road outside is the same road that the wagon came in on. You stand on it for some time. There is nowhere that you have to be. It is, you discover, a slightly terrifying thing to be given."],
      ["corvus", "One last piece of business, {name}. Not as your owner. You are worth ten times more to yourself now than you were to me. Fight as a free man, take the whole purse, and in a year you could buy a school. ...Mine, possibly. The roof is a disgrace."],
      { fx: (G) => { G.phase = "free"; G.chapter = 4; G.flags.romePass = 0; G.me.house = null; G.rep += 20; G.fame += 40; G.money += 400; G.inv.push(GL.makeUnique("u_rudis")); GL.hist(G.me, "Bought freedom, and walked out of the gate of the Ludus Corvinus."); GL.news(G.me.name + " of Capua has won freedom and the wooden sword.", "title"); GL.World.refreshOffers(); } },
    ] },
    gate: { bg: "yarddawn", s: [
      ["", "The key is as long as your hand. Inside: a square of weeds, a leaning wall, four posts and a pigeon who believes that it lives here."],
      ["maro", "The sand is wrong. The wall is worse. That post is a disgrace."],
      ["me", "You came."],
      ["maro", "I have a wooden sword which says that I can leave a place. Nobody said that I could not choose the next one."],
      { if: (G) => G.flags.batoLives && G.fighters.bato, go: "b" }, { go: "q" },
      { at: "b" }, ["bato", "I bought a melon, to celebrate. Before you say anything, I got a very good price, because I am your agent now. We did not discuss it. I am telling you."],
      { fx: (G) => { const s = G.schools[0]; s.staff.push({ id: GL.newId("h"), job: "agent", name: "Bato", skill: 2, wage: 20, look: G.fighters.bato.look, age: 21, cls: null }); const h = GL.house("corvinus"); h.roster = h.roster.filter((x) => x !== "bato"); delete G.fighters.bato; G.flags.batoAgent = 1; } },
      { at: "q" },
      ["maro", "So. You know what this place is for. You have been on the other side of it. What are you going to be to them?"],
      { c: [
        { t: "“Fair. They will be paid, whoever they are.”", fx: { human: 8, flag: "vowFair", do: (G) => { G.dom.d9 = 1; } } },
        { t: "“Free. Nobody here will wear a collar.”", fx: { human: 18, flag: "vowFree", rel: { maro: 12, philaenis: 10 }, do: (G) => { G.dom.d11 = 1; } } },
        { t: "“Better than anyone else. That will keep them alive.”", fx: { flag: "vowBest", rep: 10, do: (G) => { G.dom.d5 = 1; } } },
      ] },
      ["maro", "We will see. A thing is easy to say to a pigeon. ...I will start on the posts."],
      { fx: (G) => { const s = G.schools[0]; s.staff.push({ id: GL.newId("h"), job: "doctor", name: "Maro", skill: 3, wage: 35, cls: "murmillo", look: GL.NPCS.maro.look, age: 53 }); G.flags.maroStaff = 1; GL.World.refreshOffers(); } },
    ] },
    bread: { bg: "yardnight", s: [
      ["", "The first night with a full table. It is a door on two barrels. Somebody has burned the lentils, and three people have already claimed the credit."],
      ["", "They stop talking when you come in, all at once, the way that you used to. You had not expected that. It is like seeing your own coat on a stranger."],
      { c: [
        { t: "Sit down in the middle and eat the burned part.", fx: { crew: { morale: 12, loyalty: 8 }, human: 4 } },
        { t: "Fill their cups yourself, one by one, and learn where each is from.", fx: { crew: { loyalty: 14 }, human: 3 } },
        { t: "Nod, and leave them to it. They need one room without an owner in it.", fx: { crew: { morale: 8, loyalty: 4 }, rep: 4 } },
      ] },
      ["", "Later, across the yard, somebody starts to sing. It is a bad song about a goat. By the end everyone knows it."],
    ] },
    patron: { bg: "villa", s: [
      ["", "A litter with violet curtains has blocked your street for an hour. The message is one line long: “I laughed at your joke. Come and be bored with me. A. Prisca.”"],
      ["aurelia", "Sit. My husband was consul for one summer. He asked a question in the Senate about where a certain colleague found so many field hands. He died of a fever, in December."],
      ["aurelia", "I could never prove it. I have money, and patience, and no standing in any court because I am a woman and a widow. And then last month a doctor in Capua wrote to me about a wax tablet."],
      ["aurelia", "Decimus Valerius Cotta. Every slave ship called Halcyon, every village that was never in a war. He sold you, {name}. I would like very much to watch you mention it to him."],
      { c: [
        { t: "“Tell me what you need.”", fx: { rel: { aurelia: 25 }, inf: 10 } },
        { t: "“I am not your knife, lady.”", fx: { rel: { aurelia: 12 }, inf: 6, rep: 8 }, go: "k" },
        { t: "“What is it worth to you?”", fx: { rel: { aurelia: 4 }, money: 2500, why: "Aurelia Prisca", inf: 4 }, go: "m" },
      ] }, { go: "z" },
      { at: "k" }, ["aurelia", "No. Knives are cheap. I was hoping for a witness."], { go: "z" },
      { at: "m" }, ["aurelia", "Oh, thank heaven. Someone I can understand."],
      { at: "z" },
      ["aurelia", "He is invisible from here. You must be somebody in Rome before he will even have to lie to you. Win. Be seen. Spend a little on the right dinners. I will write the letter which opens the gate."],
      { fx: (G) => { G.flags.politics = 1; G.flags.romePass = 1; G.flags.villaPass = 1; G.chapter = 5; GL.toast("Politics is open to you, and so is Rome."); } },
    ] },
    cotta: { bg: "curia", s: [
      ["", "Rome does not begin. It thickens, for a whole morning, until you notice that you have been inside it for some time."],
      ["", "The invitation is on cream vellum. The house on the Caelian has a floor that shows the Rape of the Sabines in eleven colors of stone."],
      ["cotta", "I have followed you with such pleasure. You see, I believe that I had some small part in your beginnings."],
      ["", "He pours the wine himself. He is not apologising. He is showing you that he does not have to."],
      ["cotta", "You have friends who tell stories. Widows get lonely. Let me tell you a better one. The amphitheatre opens in the spring, and I sit on the board that allots the contracts. My fighters, your fighters, one stable. You would be the richest lanista who ever lived. All that I ask is that a certain tablet has an accident."],
      { c: [
        { t: "“Your health, Senator.” Take the contract.", fx: { flag: "cottaAlly", money: 9000, why: "Senator Cotta", rel: { cotta: 40, aurelia: -60, philaenis: -25, maro: -20 }, fac: { senate: 25 }, human: -18, inf: 25 }, go: "ally" },
        { t: "“I remember the ship. I remember every name.”", fx: { flag: "cottaFoe", rel: { cotta: -50, aurelia: 25 }, fac: { senate: -8 }, fame: 15, quest: "lexfabia" }, go: "foe" },
        { t: "Smile, thank him, and say that you will think about it.", fx: { flag: "cottaFeint", rel: { cotta: 10, aurelia: 10 }, inf: 12, quest: "lexfabia" }, go: "feint" },
      ] },
      { at: "ally" }, ["", "It is excellent wine. You find that you can drink it. That is what frightens you later, on the way home."], { go: "z" },
      { at: "foe" }, ["cotta", "How tiresome. Do you know, you are the first of them who ever came back? I suppose that there was bound to be one."], { go: "z" },
      { at: "feint" }, ["cotta", "Take your time. I have found that everyone thinks about it in the end."], { go: "z" },
      { at: "z" },
      { if: (G) => G.flags.cottaAlly, go: "e" },
      ["aurelia", "Now we need three things, and forty friends. The bill of sale. The ship's own book. And somebody who was there and is willing to say so in front of a praetor."],
      ["aurelia", "Your doctor's tablet proves the forged seal. Zosime at Puteoli knows the Halcyon. And Corvus has his dealer's receipts, if he can be made to open the chest."],
      { fx: (G) => { G.flags.hunt1 = 1; G.flags.hunt2 = 1; if (!G.flags.ev3) G.flags.hunt3 = 1; } },
      { at: "e" },
    ] },
    corvusledger: { bg: "yard", s: [
      ["corvus", "I wondered when you would come about the chest."],
      ["corvus", "If I give you these, I am telling a court that I bought stolen people for nine years. I will lose the school. My father built it."],
      { c: [
        { t: "Offer him money for the receipts. (2,500 HS)", need: { money: 2500 }, fx: { money: -2500, why: "Corvus's receipts", flag: "ev1", rel: { corvus: 10 } }, go: "a" },
        { t: "“You told me once you did not steal from boxes.”", if: (G) => (G.rel.corvus || 0) >= 15 || G.flags.confronted, fx: { flag: "ev1", rel: { corvus: 15 }, human: 3 }, go: "b" },
        { t: "“Give me the chest, or I will name you beside him.”", fx: { flag: "ev1", rel: { corvus: -40 }, house: { corvinus: -40 }, human: -4 }, go: "c" },
      ] },
      { at: "a" }, ["corvus", "It will fix the roof, at any rate. For the next owner."], { go: "z" },
      { at: "b" }, ["", "He is quiet for a long time. Then he takes the key from round his neck."], ["corvus", "No. I did not. ...Take it, before I remember what I am."], { go: "z" },
      { at: "c" }, ["corvus", "There it is. I did wonder which of us had taught you more, Maro or me."],
      { at: "z" }, ["", "Nine years of receipts. The same dead man's seal on every one."],
    ] },
    halcyon: { bg: "port", s: [
      ["zosime", "There she is. The Halcyon. Third mooring, no lamp. She sails on the morning tide, and she has people in her."],
      ["zosime", "Her master keeps a second book. They all do, or how would they cheat the owner? It will be in his cabin. He will be in the Red Cup until midnight."],
      { c: [
        { t: "Go aboard alone, quietly, for the book.", fx: { flag: "ev2", xp: 80 }, go: "a" },
        { t: "Go aboard, take the book and open the hold.", go: "b", fx: { flag: ["ev2", "freedHalcyon"], human: 20, rel: { zosime: 20, cotta: -20 }, fac: { plebs: 8, senate: -5 }, injure: ["arm", 1] } },
        { t: "Pay the harbor master to search her. (1,500 HS)", need: { money: 1500 }, fx: { money: -1500, why: "The harbor master", flag: ["ev2", "freedHalcyon"], inf: 6, human: 8 }, go: "c" },
      ] },
      { at: "a" }, ["", "The book is where she said. So are the voices under the deck. You stand there with your hand on the hatch, and then you go back over the side, because you came for the book. You will hear them for years."], { go: "z" },
      { at: "b" }, ["", "Two sailors, a dark ladder and a bar across a hatch. Then forty-one people in the torchlight, and not one of them moves, because they think it is a trick. You say it in your own language first. An old woman begins to cry."], ["zosime", "Get them into my warehouse. All of them. I have always wanted to be robbed of forty-one people."], { go: "z" },
      { at: "c" }, ["", "It turns out that he would have taken a thousand. Still. The hatch is opened in daylight, by an official, with a clerk to write it down, and that is worth something in a court."],
      { at: "z" }, ["", "The master's book gives dates, landings and head-counts. And in the margin, against every voyage, a payment: D.V.C."],
    ] },
    witness: { bg: "tavern", s: [
      ["varro", "You are the one asking about seals. Sit down, and keep smiling. I was quartermaster's tribune on the Danube. We counted prisoners at night and counted again in the morning, and there were always fewer."],
      ["varro", "I have a list. I have been carrying it for three years, waiting for somebody that I could give it to without waking up dead."],
      { c: [{ t: "“Give it to me. And come and say it aloud.”", fx: { flag: "ev3", rel: { varro: 20 }, fac: { legion: 10 } } }, { t: "Take the list. Leave him out of it.", fx: { flag: "ev3", rel: { varro: 30 }, human: 3 } }] },
    ] },
    trial: { bg: "curia", s: [
      { if: (G) => G.flags.cottaAlly, go: "ally" },
      ["", "The praetor's court sits in the open, under the columns, because Romans like to be able to hear. Three hundred people have come. Half are Cotta's. The other half have come to see a gladiator talk."],
      ["aurelia", "You have the seal, the receipts and the ship's book. You can use them three ways. Choose the one that you can live with."],
      { c: [
        { t: "Accuse him under the Lex Fabia, in front of everyone.", fx: { flag: "cottaTried", rel: { aurelia: 30, cotta: -60 }, fac: { plebs: 25, senate: -10 }, fame: 80, rep: 40, human: 12 }, go: "court" },
        { t: "Show him the book in private, and name your price.", fx: { flag: "cottaBlack", money: 18000, why: "A senator's gratitude", rel: { aurelia: -30, cotta: -30 }, inf: 40, human: -12 }, go: "black" },
        { t: "Challenge him: his champion against you, before all Rome. If you win, he confesses.", fx: { flag: "cottaWager", fame: 60, rel: { aurelia: 10, cotta: -20, laetus: 25 }, fac: { palace: 15, plebs: 15 } }, go: "wager" },
      ] },
      { at: "court" }, ["me", "My name is {name}. I come from {home}. There was no war there."], ["", "You say the names. All forty from under the deck, in order. It takes a long time. Nobody coughs."], ["cotta", "This is a slave's word..."], ["philaenis", "It is a free person's. That is rather the point."], ["", "The fine is ruinous, and the exile is to an island with goats on it. As the lictors lead him away he stops beside you."], ["cotta", "You think that I am the only one? I was merely tidy. ...Ask Sura what is under the black helmet."], { go: "z" },
      { at: "black" }, ["", "He reads two pages, and closes the book very gently."], ["cotta", "So you did learn something in Rome."], ["", "The money is delivered before dawn. In new coin."], ["cotta", "One thing for nothing. The black helmet. You really ought to look under it."], { go: "z" },
      { at: "wager" }, ["cotta", "You want to settle a point of law with a sword? How very old-fashioned. ...The Emperor would adore it."], ["", "He turns to go, and then comes back, smiling."], ["cotta", "Did nobody tell you who he is? Oh, this will be worth losing."], { go: "z" },
      { at: "ally" }, ["cotta", "The contracts are signed. Your fighters open the new amphitheatre. And the widow has gone to live in the country, for her health."], ["", "Philaenis has left. On the table there is a wax tablet, scraped quite smooth."], ["cotta", "There is only one stable that will not merge. Sura has grown fond of his monster. Beat it for me, would you? Before the Emperor. It would be so tidy."],
      { at: "z" }, { fx: (G) => { G.chapter = 6; G.flags.trialDone = 1; } },
    ] },
    invite: { bg: "colosseum", s: [
      ["", "You smell the fresh lime before you see it. Then the street turns, and there is no more sky, only arches."],
      ["laetus", "Fifty thousand seats. Eighty gates. A hundred days of games to open it. And I have four thousand animals, nine thousand of everything else, and not one afternoon that a person will remember when he is old."],
      ["laetus", "So. The Tournament of the Hundred Days. Eight names. Priscus. Verus. Hermes, who can beat you in three styles and will tell you which. And I have kept the last place for a slave from Capua."],
      ["laetus", "Whoever wins it meets Orcus, on the last day, before the Emperor. Nobody has ever met Orcus twice."],
      { c: [{ t: "“Write my name down.”", fx: { fame: 20 } }, { t: "“Write it larger than theirs.”", fx: { fame: 40, rel: { laetus: 8 } } }] },
      { fx: (G) => { GL.Story.hundred(6); } },
    ] },
    hundredlost: { bg: "colosseum", s: [["laetus", "You fell, you lived, and forty thousand people groaned as if they had been hit themselves. That is worth more to me than a win. There are plenty of days left in the hundred. Rest. I will put you in again."], { fx: (G) => { delete G.flags.lost_hundred; GL.Story.hundred(14); } }] },
    semi: { bg: "colosseum", s: [
      ["", "They carry you round the ring. Hermes himself holds up your sword arm, and says into your ear, quite kindly, which of your habits will get you killed."],
      ["laetus", "Three days. The Emperor has asked for a cushion. He only does that when he means to stay."],
      ["", "That night a boy brings a message, unsigned, scratched on a piece of broken pot. It is in the language of your own village. It says: The first water is yours."],
      { fx: (G) => { GL.Story.book({ story: "orcus", type: "champion", city: "rome", days: 4, foe: "orcus", purse: 12000, name: "The Last Day: Orcus" }); } },
    ] },
    orcuslost: { bg: "gate", s: [["", "You wake under the arches with straw in your mouth. He had you. Everybody saw it. The black helmet stood over you, the crowd was on its feet, and he put up his sword and walked away."], ["laetus", "In eleven years he has never done that. The Emperor is beside himself. He wants it again."], { fx: (G) => { delete G.flags.lost_orcus; GL.Story.book({ story: "orcus", type: "champion", city: "rome", days: 14, foe: "orcus", purse: 12000, name: "Once more: Orcus" }); } }] },
    unmask: { bg: "colosseum", s: [
      ["", "He is on one knee. Fifty thousand people are making a noise that you feel in your teeth. You reach down, and take off the black helmet."],
      ["", "Older. Scarred. One eye clouded white. And you know him. Every harvest, when you were small, he gave you the first water from his flask."],
      ["orcus", "You got big."],
      ["orcus", "They took me eleven years ago. Sura said that if I ever showed my face, or lost, he would send back to the valley for the rest. I have a daughter. ...So I did not lose."],
      ["sura", "What is this? Kill him! Finish it! That thing is mine!"],
      { c: [
        { t: "Drop your sword in the sand, and help him up.", fx: { flag: "orcusFree", human: 20, fame: 120, fac: { plebs: 20 } }, go: "free" },
        { t: "Turn to the Emperor. “Caesar. This man was never a slave, and neither was I.”", fx: { flag: ["orcusFree", "caesar"], fame: 150, inf: 30, fac: { palace: 25, plebs: 10 } }, go: "caesar" },
        { t: "Give him what he asks you for, very quietly: an end.", fx: { flag: "orcusDead", fame: 100, human: -4 }, go: "dead" },
      ] },
      { at: "free" }, ["", "For a moment there is no sound at all in the largest building in the world. Then the wooden sword comes down from the imperial box, turning over and over in the light. And after it, a second one."], { go: "z" },
      { at: "caesar" }, ["", "Titus listens with his chin on his hand. He asks one question, and it is the right one: “How many others?” Then he sends down two wooden swords, and four soldiers for Numerius Sura."], { go: "z" },
      { at: "dead" }, ["orcus", "The daughter. Her name is Tamura. Say that I was ...tall."], ["", "You do it cleanly. The crowd has never heard such a silence, and neither have you."],
      { at: "z" },
      { fx: (G) => { const o = G.fighters.orcus; if (G.flags.orcusDead) { if (o) GL.kill(o, "before the Emperor, at the last"); } else if (o) { const h = GL.house("suranus"); h.roster = h.roster.filter((x) => x !== "orcus"); o.name = "Dorin"; o.ep = "who was Orcus"; o.status = "free"; o.loyalty = 95; o.morale = 85; o.age = 41; o.traits = ["stoic", "loyal"]; o.bio = "From your own valley. He gave you the first water."; o.origin = G.me.origin; const s = G.schools.find((q) => q.roster.length < GL.School.cap(q)) || G.schools[0]; if (s) { o.house = s.id; s.roster.push("orcus"); GL.hist(o, "Unmasked, freed, and came home with you."); } else delete G.fighters.orcus; }
        const h = GL.house("suranus"); h.rep = Math.max(5, h.rep * 0.35); h.money = 2000; G.titles.rome = "me"; G.flags.unmaskDay = G.day; G.chapter = 7; GL.addXp(G.me, 600); GL.news("Orcus has been unmasked. The House of Sura is finished.", "title"); } },
    ] },
    legend: { bg: "villa", s: [
      ["", "A letter from the palace, a letter from the Senate, and a letter from home, in handwriting that you do not know. They have been on your table for six days."],
      ["maro", "You will have to answer them eventually. I would start with the one that you keep turning face down."],
      ["", "Whatever you choose, the arena will still be there in the morning. It always is. But people will want to know what the story was about."],
      { c: [
        { t: "Open the gate. Every fighter you own is free, and the school belongs to those who stay.", if: (G) => G.human >= 25 || G.st.freed >= 4, fx: { flag: "endGate" }, go: "gate" },
        { t: "Build an empire. A school in every city, and your crest on every arena.", if: (G) => G.schools.length >= 1, fx: { flag: "endEmpire", money: 8000, why: "Imperial favor" }, go: "emp" },
        { t: "Take the seat they are offering you among the powerful of Rome.", if: (G) => G.inf >= 50 || G.flags.knight || G.flags.cottaAlly, fx: { flag: "endPower", inf: 60 }, go: "pow" },
        { t: "Go back to {home}, and stand where the houses were.", fx: { flag: "endHome", human: 10 }, go: "home" },
        { t: "“I am a fighter. Somebody hand me a sword.”", fx: { flag: "endSand", fame: 100 }, go: "sand" },
      ] },
      { at: "gate" }, ["", "You have the gate taken off its hinges. It makes a decent table. On the first evening everyone leaves. By the end of the week all but two are back, arguing about who does the cooking, and now they own the pot."], ["", "Years later a jurist will write a paragraph about a school at {city} in which nobody was owned. He will describe it as a curiosity. It will be copied out by hand for eighteen centuries."], { fx: () => { GL.crew().slice().forEach((f) => GL.School.manumit(f)); } }, { go: "z" },
      { at: "emp" }, ["", "Your crest goes up over one gate, then another. In the provinces, children who have never seen Italy fight with sticks, and shout your name. It is not freedom exactly. But it is very, very large."], { go: "z" },
      { at: "pow" }, ["", "The bench is marble, and cold even in June. They make room for you slowly. You have learned the eleven ways of saying yes. Now you teach them one way of saying no."], { go: "z" },
      { at: "home" }, ["", "The grass has grown over the post-holes. You find the spring by the sound of it. You stay until you have built one house, badly, and somebody has moved into it."], { if: (G) => G.flags.orcusFree, go: "h2" }, { go: "z" }, { at: "h2" }, ["", "A girl of fourteen is standing by the water with a bucket. Dorin puts down everything that he is carrying."], { go: "z" },
      { at: "sand" }, ["", "The gate lifts. The noise comes in like the sea. For a moment, before your eyes learn the light again, you could be anyone at all."],
      { at: "z" },
      ["", "You were number forty-one on a wax tablet. The tablet is gone. The name is still here."],
      { fx: (G) => { G.flags.ended = 1; GL.news("They are singing about " + G.me.name + " as far away as Londinium.", "title"); } },
      { ending: 1 },
    ] },
    tremor: { bg: "street", s: [
      ["", "The wells near Pompeii have gone dry. Dogs will not sleep indoors. For three days running the wine has trembled in the cup when nobody touched the table."],
      { if: (G) => G.schools.some((s) => s.city === "pompeii"), go: "own" },
      ["philaenis", "I have a friend there who keeps bees. She says that they have all left. I do not like it when bees have an opinion."],
      { c: [{ t: "Write to everyone you know in Pompeii, and tell them to go.", fx: { human: 6, flag: "warned", rep: 5, fac: { plebs: 5 } } }, { t: "The earth shakes there every year.", fx: {} }] }, { go: "z" },
      { at: "own" }, ["maro", "Your sand has a crack in it. I filled it in last night, and it is back. Say the word, and I can have everyone on the Nuceria road by dark. We would lose half of what you have built."],
      { c: [{ t: "“Everyone. Tonight. Leave the marble.”", fx: { flag: "evacuated", human: 10, crew: { loyalty: 12 } } }, { t: "“We stay. I will not run from a hill.”", fx: { flag: "stayed" } }] },
      { at: "z" }, ["", "Above the vineyards, the mountain looks exactly the same as it always has."],
    ] },
    ash: { bg: "ash", s: [
      ["", "The twenty-fourth of October. A little after midday a pillar stands up out of the mountain, and it does not stop. In Capua, it is dark by the ninth hour. People light lamps, and then stop talking."],
      { c: [{ t: "Take the fastest horse, and ride toward it.", fx: {}, go: "ride" }, { t: "Stay, and light another lamp.", fx: (G) => GL.Ash.settle([]), go: "third" }] },
      { at: "ride" }, ["", "Everybody else on the road is coming the other way. At the gate of Pompeii the horse will not go any farther, and you do not blame it. You take a wet cloth, and a shield."], { run: "ash" }, { at: "third" },
      ["", "On the third day there is a grey sun, and grey people on the road. Where Pompeii was there is a smooth place."],
      { if: (G) => G.flags.evacuated, go: "ev" }, { if: (G) => G.flags.stayed, go: "st" }, { go: "x" },
      { at: "ev" }, ["maro", "I counted them twice on the road. All of them. ...You were right, and I hope that you are never right like that again."], { go: "x" },
      { at: "st" }, ["maro", "I counted who came out. Then I counted who did not. I am sorry. I should have carried you all out of there on my back, that night."], { go: "x" },
      { at: "x" },
      { c: [
        { t: "Send bread and blankets down the road. (400 HS)", need: { money: 400 }, fx: { money: -400, why: "Relief for Pompeii", human: 10, fac: { plebs: 14 }, fame: 15 } },
        { t: "Go back, and dig.", fx: { human: 12, cond: -40, rep: 12, fac: { plebs: 8, legion: 6 }, xp: 60 } },
        { t: "There is nothing that anyone can do.", fx: {} },
      ] },
      ["", "For months afterwards, when it rains, the water in the gutters runs grey."],
    ] },
    amazonmeet: { bg: "gate", s: [
      ["achil", "There. The one lacing her left sandal twice. ...She still does that."],
      ["amazon", "You are late. By six years."],
      ["achil", "You had the better of the light."], ["amazon", "I had the better of you."],
      ["", "They fight at noon, with nobody paying. It lasts most of an hour. In the end they are both sitting on the sand, leaning back to back, because neither can stand up."],
      ["achil", "Draw?"], ["amazon", "Draw. Same time next year?"],
      ["", "Achillia is quiet all the way to the harbor. Then she laughs, once, like someone finding a coin in an old coat."],
      { fx: (G) => { const a = G.fighters.achillia; if (a) { a.lvl = Math.max(a.lvl, 12); a.cap = 24; a.traits = ["loyal", "diligent"]; } GL.Quests.finish("amazon"); } },
    ] },
  };
  function bond(id, v) { const G = GL.G, f = G.fighters[id]; if (f) GL.bond(G.me, f, v); }

  /* ---- runner helpers ---- */
  const S = (GL.Story = {});
  S.next = () => { const G = GL.G; for (const b of GL.BEATS) { if (G.seen[b.id]) continue; if (b.skip && b.skip(G) && !b.when(G)) continue; if (b.skip && b.skip(G)) continue; return b; } return null; };
  S.ready = () => {
    const G = GL.G;
    for (const b of GL.SIDEBEATS) if ((!G.seen[b.id] || b.again) && b.when(G)) return b;
    /* freedom can come at any time, whatever else is unfinished */
    const fr = GL.BEATS.find((b) => b.id === "freedom"); if (!G.seen.freedom && G.seen.oath && fr.when(G)) return fr;
    const b = S.next();
    if ((b && b.id === "freedom") || GL.Chains.waiting()) return null; /* nothing else is arranged in the days before the last bout */
    if (b && b.when(G)) return b;
    return null;
  };
  /* objectives for the ribbon: the story beat plus freedom while a slave */
  S.goals = () => { const G = GL.G, out = [], b = S.next(); if (GL.Chains.full()) return [GL.BEATS.find((x) => x.id === "freedom")]; if (b) out.push(b); if (G.phase === "slave" && G.seen.oath && (!b || b.id !== "freedom")) out.push(GL.BEATS.find((x) => x.id === "freedom")); if (!b) out.push({ goal: G.schools.length < 3 ? "Legacy: own three schools" : Object.values(G.titles).filter((x) => x === "me" || GL.isMine(x)).length < 6 ? "Legacy: hold six city titles between you and your fighters" : "Legacy: own arenas in five cities", go: "rankings" }); return out; };
  S.text = (t) => { const G = GL.G; return t.replace(/\{name\}/g, G.me.name).replace(/\{home\}/g, GL.HOMES[G.me.origin]).replace(/\{city\}/g, GL.CITIES[(G.schools[0] || G).city].name).replace(/\{price\}/g, () => ({ 6000: "Six thousand", 12000: "Twelve thousand", 9500: "Nine and a half thousand" })[G.freedom.price] || GL.U.num(G.freedom.price)).replace(/\{class\}/g, GL.CLASSES[G.me.cls].name); };
  S.book = (o) => {
    const G = GL.G, B = GL.Bouts, foe = o.foe ? G.fighters[o.foe] : B.findFoe(G.me, { k: (o.k || 1) * GL.DIFF[G.diff].foe, house: o.house });
    G.booked = G.booked.filter((m) => m.story !== o.story && !(m.who === "me" && m.story !== "farewell" && Math.abs(m.day - (G.day + o.days)) < 2));
    const f = o.story === "first" ? B.stranger(G.me, GL.power(G.me) * 0.72, { lvl: 1 }) : foe;
    G.booked.push({ id: GL.newId("m"), type: o.type, city: o.city, tier: GL.CITIES[o.city].tier, day: G.day + o.days, for: "me", who: "me", lvl: G.me.lvl, lethal: 0, foes: o.foes || [f.id], purse: o.purse, name: o.name, story: o.story });
    G.booked.sort((a, b) => a.day - b.day);
  };
  S.hundred = (days) => {
    const G = GL.G, ids = ["verus", "priscus", "hermes", "carpophorus", "nefer", "amazon", "vercass", "triton"].filter((x) => G.fighters[x] && !GL.isMine(x)).slice(0, 7);
    while (ids.length < 7) ids.push(GL.Bouts.findFoe(G.me, { k: 1, not: ids }).id);
    G.fighters[ids[0]] && ids.forEach((x) => { G.fighters[x].inj = []; });
    S.book({ story: "hundred", type: "tourney", city: "rome", days, foes: ids.reverse(), foe: ids[0], purse: 16000, name: "Tournament of the Hundred Days" });
  };
})(globalThis.GL);
