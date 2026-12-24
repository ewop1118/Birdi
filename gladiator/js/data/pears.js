/* Gladiator · data/pears.js: the story of Thallus of the Blues, who has won forty-one races and would like to know how. Seven scenes and
   one race at dawn that nobody has paid for. It begins once you have driven three races yourself. */
(function (GL) {
  "use strict";
  const T = "thallus", V = "vedius", F = "fuscus", Rc = GL.Race;
  /* people who only live in these scenes: they do not stand about in the city */
  const P = {
    thallus: { name: "Thallus of the Blues", short: "Thallus", role: "Charioteer, forty-one wins", look: { skin: 1, hair: "#c9a15a", age: 23, beard: 0, robe: "tunic", col: "#2f6a9c", rich: 1 }, hi: ["Pear?"], warm: ["Pear?"] },
    vedius: { name: "Publius Vedius", short: "Vedius", role: "The uncle. He owns the wall", look: { skin: 1, hair: "#8f8a84", age: 61, beard: 0, robe: "toga", col: "#d8d2c4", bald: 0.6, rich: 1 }, hi: ["Yes?"], warm: ["Yes?"] },
    fuscus: { name: "Fuscus of the Reds", short: "Fuscus", role: "Charioteer. They hit things", look: { skin: 3, hair: "#2a1d15", age: 34, beard: 2, robe: "tunic", col: "#a3321f", scar: 1 }, hi: ["HAH!"], warm: ["HAH!"] },
  };
  for (const k in P) if (!GL.NPCS[k]) Object.defineProperty(GL.NPCS, k, { value: { where: ["", ""], motive: "", ask: [], ...P[k] }, enumerable: false });
  const set = (k, v, e) => (G) => { G.flags[k] = v; return e ? GL.fx(typeof e === "function" ? e(G) : e) : []; }, is = (k, v) => (G) => G.flags[k] === v;
  const blue = (G) => !!G.race && G.race.col === "blue", red = (G) => !!G.race && G.race.col === "red";

  Object.assign(GL.SCENES, {
    /* a basket of pears */
    p1: { bg: "street", s: [
      ["", "Somebody is following you through the market. He is doing it quite badly. He is wearing the best cloak in the street, and carrying a basket of pears."],
      { if: blue, go: "seat" },
      [T, "Oh! It is you. What a surprise. I was only out buying... these."], ["", "The basket has a coat of arms on it."], { go: "a" },
      { at: "seat" }, [T, "You are sitting in my seat. In the BLUE car. It is quite all right. My uncle says that it is a rest. I have never been so rested."],
      { at: "a" }, [T, "I am Thallus. You know that, of course. Everybody does. Forty-one wins. Would you like a pear?"],
      { c: [{ t: "Take a pear.", fx: { cond: 3 }, go: "p" }, { t: "“What do you want?”", go: "w" }] },
      { at: "p" }, ["", "It is a very good pear. He watches you eat it as if nobody had ever done that before."],
      { at: "w" }, [T, "I wanted to ask you something. As one driver to another. When you come out of the third turn, and somebody puts his wheel into yours. What is that LIKE?"],
      ["me", "Loud."], [T, "Yes. I thought it might be loud."],
      [T, "Only it has never happened to me. Not once. In four years. They all go round me. I had always supposed that it was respect."],
      ["", "He says it lightly, and looks into the basket. You think about the races that you have driven. He is right. Three men with whips and bad tempers, and every time he comes up beside them they find something to look at on the other side."],
      { c: [{ t: "“Fuscus rams everybody.”", go: "f" }, { t: "“Perhaps you are very quick.”", go: "q" }] },
      { at: "f" }, [T, "Fuscus rams me ALL the time. Fuscus is the only one. I thought that he did not like me."], ["", "He is quiet for a moment."], [T, "I rather look forward to it."], { go: "z" },
      { at: "q" }, [T, "Yes! That is what my uncle says. Those exact words. He says it every time, straight afterward, before I have asked."],
      { at: "z" }, [T, "Well. Keep the basket."], ["", "He goes off through the crowd. The crowd goes round him."], { fx: () => ["Thallus has begun to wonder about something"] },
    ] },
    /* somebody is filing in the dark */
    p2: { bg: "yardnight", s: [
      ["", "One of the horses is awake, and wants you to know it. You go down to the stable with a lamp in your hand. Somebody is lying under your chariot. There is a small, patient sound. It is the sound of a file."],
      { c: [{ t: "Sit down on the box, and wait for him to finish.", go: "sit" }, { t: "Pull him out by the feet.", fx: { rep: 3 }, go: "pull" }] },
      { at: "sit" }, ["", "After a while the sound stops. A head comes out, sees your sandals, follows them upward, and sighs."], { go: "a" },
      { at: "pull" }, ["", "He comes out quite easily. He is about sixty, and has brought a cushion."],
      { at: "a" }, ["", "He is not even ashamed. He has a wife, he says, and a good name in the trade. Two thirds of the way through, on the inside, where the grease hides it. It holds for a lap and a half. Nobody is ever killed. Well. Not on the straight."],
      ["me", "Who pays you?"], ["", "He looks at you with real surprise. Everybody knows who pays him. Everybody but one."],
      ["", "He has been doing it for four years. He counts on his fingers, and has to start on his fingers again, four times, and then there is one over."],
      ["me", "Forty-one."], ["", "“Is it?” says the man with the file. “It does not feel like as many as that.”"],
      { c: [
        { t: "Take the file to Thallus.", fx: set("thtold", 1, { human: 3 }), go: "tell" },
        { t: "Take the man to the magistrate.", fx: set("thtold", 2, { rep: 8, fac: { plebs: 5 }, inf: 2 }), go: "law" },
        { t: "Mend the axle. Say nothing to anybody.", fx: set("thtold", 3, { xp: 60 }), go: "mend" },
      ] },
      { at: "tell" }, ["", "He is in his own stable, asleep in the straw next to his horses, in a cloak from Tarentum. You put the file down beside the pears. He will find it when he wakes up. You walk home the long way."], { go: "z" },
      { at: "law" }, ["", "The magistrate is very shocked. He writes it all down. He is still shocked in the morning, when somebody has been to see him, and the paper has been eaten by a goat."], { go: "z" },
      { at: "mend" }, ["", "It takes until dawn. The man with the file holds the lamp for you. He says it is a pleasure, for once, to see how the other half of the work is done."],
      { at: "z" }, { fx: (G) => { G.flags.thday = G.day; const s = Rc.st(); s.tr = Math.min(12, (s.tr || 0) + 1); return ["You keep the file"]; } },
    ] },
    /* the ledger */
    p3: { bg: "yardnight", s: [
      ["", "It is raining, and somebody has been standing at the gate for some time. He has not knocked. He has no cloak on. That is how you know that something has happened."],
      { if: is("thtold", 1), go: "file" }, { if: is("thtold", 2), go: "law" },
      [T, "I went to thank the wheelwright. For the wheels. Forty-one times, and I had never thanked him. He gave me his BILL."], { go: "a" },
      { at: "file" }, [T, "I thought at first that you had left me a present. I thought: what an odd sort of spoon."], { go: "a" },
      { at: "law" }, [T, "Everybody has stopped talking when I come into a room. I had thought that was respect as well."],
      { at: "a" }, ["", "He has a book under his arm, wrapped in his cloak, so that it should not get wet. He opens it on the kitchen table. It is his uncle's handwriting. It is very neat."],
      [T, "The Ides of May. Crescens, two hundred. For his mother's roof. The Kalends of June. Eutychus, three hundred and fifty, AND A HAT."],
      [T, "It has got everything. What the hay cost, and what I cost. There is a line here that only says CROWD."],
      ["", "He turns the pages. He has stopped reading aloud. Then he puts his finger on something, and leaves it there."],
      [T, "Fuscus. Refused. Fuscus. Refused. Fuscus. Refused, and threw it at my man. Fuscus. Refused."],
      [T, "He did not do it because he does not like me."], ["", "It is quite some time before he can say the rest of it."], [T, "He did it because he was RACING me."],
      ["", "The rain comes down on the yard. Somebody puts a bowl of soup in front of him. He looks at it as if it might be in the book."],
      [T, "I do not know if I can drive. Do you see? I am twenty-three. I have a statue. And I do not know if I can drive."],
      [T, "You are not in here. I looked. So I thought: that one. Race me. Once, when nobody is there. And if I am no good, you must not be kind about it."],
      { c: [
        { t: "“First I will show you what I know.”", fx: set("thteach", 1, { human: 5 }), go: "teach" },
        { t: "“At dawn, in three days. I will not be kind.”", fx: set("thteach", 2, { rep: 6 }), go: "hard" },
        { t: "“You can have your three hundred, and a hat.”", fx: set("thteach", 3, { human: -2 }), go: "joke" },
      ] },
      { at: "teach" }, ["", "You take him down to the stable, in the rain, at midnight. He knows a great deal about horses. He knows what each one had for breakfast. Nobody has ever told him that you may lean."], { go: "z" },
      { at: "hard" }, ["", "He holds out his hand. It is soft, and cold, and it grips a good deal harder than you had expected."], { go: "z" },
      { at: "joke" }, ["", "There is a terrible silence. And then he begins to laugh, and cannot stop, and has to hold on to the table. “It was a HORRIBLE hat,” he says."],
      { at: "z" }, { fx: (G) => { G.flags.thday = G.day; return ["In three days, at dawn"]; } },
    ] },
    /* the uncle */
    p4: { bg: "tavern", s: [
      ["", "The best table in the house has been cleared for one man, and a chair has been put out for you. Nobody asked you to come. It has only been made easy."],
      [V, "Sit. I will not take up your evening. I understand that my nephew intends to get up early."],
      [V, "His mother was my sister. She asked me for one thing. She said: do not let that boy find out what the world is like. It is not a cheap thing to ask for. I have never complained about the price."],
      { c: [{ t: "“He has found out.”", go: "a" }, { t: "Say nothing. Eat an olive.", go: "a" }] },
      { at: "a" }, [V, "He has found out that I was kind to him. He is young. He will forgive it. What I should NOT like him to find out is that he cannot drive."],
      ["", "He puts a purse on the table. He does it without any noise, which must take practice."],
      [V, "Two thousand. You need only be a little unlucky. In the last turn. He will never know, and he will be happy for the rest of his life. Tell me honestly. Which of us is being cruel to him?"],
      { c: [
        { t: "Take the purse.", fx: set("thbribe", 1, { money: 2000, why: "Vedius, for some bad luck", human: -4 }), go: "yes" },
        { t: "Push it back across the table.", fx: set("thbribe", 0, { human: 5, rep: 5 }), go: "no" },
        { t: "“Did he like the pears, as a boy?”", fx: set("thbribe", 0, { human: 4, inf: 3 }), go: "pear" },
      ] },
      { at: "yes" }, [V, "There. You see? It was not at all loud."], ["", "He writes something down in a small book. It is your name. He asks how you spell it."], { go: "z" },
      { at: "no" }, [V, "Fuscus threw it. At least you have manners."], ["", "But he sits there for a moment longer, and you see that he had very much hoped you would take it."], { go: "z" },
      { at: "pear" }, ["", "It is the first thing tonight that he has not got a price for."], [V, "He could not reach them. I used to lift him up. He would say: do not help me, uncle, I am CLIMBING. And I would hold him up there by the feet, until he had climbed it."],
      ["", "He looks at the purse as if somebody else had left it there, and puts it away."],
      { at: "z" }, { fx: () => ["The race is at dawn"] },
    ] },
    /* the race */
    p5: { bg: "yarddawn", s: [
      ["", "The great track is quite empty. There is dew on the wall. You had not known that there were birds here. Thallus is standing by his horses with his helmet on back to front."],
      { if: red, go: "rope" },
      [F, "GOOD MORNING!"], ["", "Nobody has asked Fuscus. He is sitting in his car at the third gate, with his whip across his knees and a sausage in his hand."],
      [F, "I heard that there was a race and that nobody had been paid. I have been waiting for this for four YEARS."], { go: "a" },
      { at: "rope" }, ["", "On the starting rope, with a sausage in his hand, sits Fuscus. You have his seat. He says that he does not mind. He says that he would not have missed this for a new pair of horses."], [F, "Nobody has been paid? Nobody at ALL? Oh, this is going to be HORRIBLE. I am so happy."],
      { at: "a" }, ["", "High up in the last row, where he must think that nobody can see him, there is one man in a very good toga."],
      [T, "What do I do if somebody rams me?"], ["me", "Ram them back."], [T, "And is one ALLOWED to?"],
      { race: 1, win: "won", lose: "lost" },
      { at: "won" }, { if: is("thbribe", 1), go: "cheat" },
      ["", "He comes in behind you. He has sand in his teeth, one wheel is singing, and there is a red mark across his face. He gets down, and falls over, and gets up."],
      [T, "I LOST!"], ["", "He says it to you, and to Fuscus, and to both the horses, separately. You have seen men take the crown with less joy."], [T, "Did you see? I lost! I was RIGHT BEHIND you, and I LOST!"], { go: "z" },
      { at: "cheat" }, ["", "You had two thousand reasons to lose that race. Somewhere in the last turn you noticed that you had forgotten all of them."],
      [T, "He paid you, did he not? He was at the tavern. He always has the good table."], ["me", "He did."], [T, "And you WON?"], ["me", "I am very bad at it."],
      ["", "He puts his arms round you. He is all over sand. It is like being hugged by a beach."], { fx: { inf: -3, human: 6 } }, { go: "z" },
      { at: "lost" }, { if: is("thbribe", 1), go: "sold" },
      ["", "He goes over the line in front of you, standing up, screaming. It is not a word. Then he stops his horses, much too late, and turns round, and looks at you with a face as white as chalk."],
      [T, "Were you kind?"], ["me", "No."], [T, "SWEAR it."], ["", "You swear it, on the horses. He sits down in the middle of the track, in the wet sand, and puts his hands over his face, and his shoulders shake. Fuscus gives him the rest of the sausage."], { fx: set("thwon", 1) }, { go: "z" },
      { at: "sold" }, ["", "He goes over the line in front of you. He does not cheer. He is looking at your hands. You have quite good hands, and in the last turn, for a moment, they had been doing nothing at all."],
      [T, "How much was it?"], ["", "You can hear the birds. You had not known that there were so many."], [T, "It is all right. I would only like to know if I have gone up."], { fx: set("thsold", 1, { human: -6 }) },
      { at: "z" }, { fx: (G) => { G.flags.thday = G.day; return GL.fx({ xp: 120 }); } },
    ] },
    /* what to do with a book */
    p6: { bg: "street", s: [
      { if: is("thsold", 1), go: "sold" },
      ["", "He is sitting on the plinth of his own statue, with the ledger on his knees. It is a good statue. It has a much firmer chin."],
      [T, "I went to see my uncle. I had a speech. I got as far as “how dare you”, and then he asked if I had eaten."],
      [T, "He is not a bad man. That is what is so awful about it. He held me up by the feet for twenty years, and he is TIRED."],
      [T, "So. Here is the book. You are the only person I know who has ever told me to ram somebody. What do I do with it?"],
      { c: [
        { t: "“Leave it. Come and work for us.”", fx: (G) => { G.flags.thend = 1; const s = Rc.st(); s.tr = Math.min(12, (s.tr || 0) + 3); return ["Thallus joins your stable", ...GL.fx({ human: 6 })]; }, go: "come" },
        { t: "“Read it out. At the races. All of it.”", fx: set("thend", 2, { fame: 25, rep: 12, fac: { plebs: 10 }, inf: -4 }), go: "read" },
        { t: "“Burn it. And then win one.”", fx: set("thend", 3, { inf: 10, human: 4 }), go: "burn" },
      ] },
      { at: "come" }, [T, "As a driver?"], ["me", "As the one who greases the axles. You drive on Wednesdays."], ["", "He thinks about it. He has never in his life been given something that he would have to do again tomorrow."], [T, "May I bring my own pears?"], { go: "z" },
      { at: "read" }, ["", "He does it on the next race day, standing on the wall, with his voice cracking. It takes a long time. Forty-one races. By the tenth they have stopped shouting. By the thirtieth you can hear him turn the pages."],
      ["", "At the end he takes the crown off the statue, which is not easy, and gives it to Fuscus. There is a silence. Then somebody high up among the Reds, of all people, begins to clap. They have never cheered him like that for winning."], { go: "z" },
      { at: "burn" }, ["", "It burns badly. It is good paper. You both have to blow on it. The page with the hat goes last."], [T, "Forty-one. So now I have none. I have NONE! I could win my first one ANY day now."],
      { at: "z" }, { fx: (G) => { G.flags.thday = G.day; } }, { go: "end" },
      { at: "sold" }, ["", "The statue is gone. There is only the plinth, and on the plinth there is a book, and in the book there is a pear, to mark the place. It is open at the last page. The handwriting is very neat."],
      ["", "FUSCUS. REFUSED. And under that, on a line by itself: {name}. 2,000."],
      { c: [{ t: "Tear out the page.", fx: { morale: -6 } }, { t: "Leave it where it is, for people to read.", fx: { rep: -10, human: 6 } }] },
      ["", "They say that he has gone to Sicily. They say that he is driving a cart there, with one mule, and that he is not very good at it, and that he tells everybody so."],
      { fx: (G) => { G.flags.thend = 4; G.flags.thday = G.day; } },
    ] },
    /* one more thing */
    p7: { bg: "street", s: [
      { if: is("thend", 4), go: "sad" },
      ["", "You hear him before you see him. He is coming up the street with one shoe on, a wheel round his neck like a wreath, and blood all down his chin. Children are running after him. He is shouting your name."],
      [T, "CRESCENS! It was CRESCENS! He came up on the inside, and he said “I am so sorry”, and he put his wheel into me, and I went over the WALL!"],
      [T, "Nobody paid him! I ASKED him!"], ["", "Behind him, at a decent distance, comes a man in a very good toga, carrying the other shoe. His face is gray. He has seen all of it. He did not lift a finger. You can see what that has cost him, and for once it is not written down anywhere."],
      [V, "He wants to go again on Thursday."],
      { fx: (G) => { GL.Heart.keep({ n: "A wooden pear", t: "Thallus carved it himself. It took him a month. It is not very like a pear. He knows. He would like you to tell him so.", k: "pear", from: "Thallus" }); return ["For your shelf: a wooden pear", ...GL.fx({ morale: 15, fame: 15, human: 4 })]; } }, { go: "z" },
      { at: "sad" }, ["", "A carter has brought something for you, from Sicily. It has been six weeks on the road. It is a pear. It has not traveled well. There is no letter with it."],
      ["", "Underneath, at the bottom of the box, wrapped in blue cloth, there is a file."],
      { fx: (G) => { GL.Heart.keep({ n: "A small file", t: "It fits nicely in the hand. You keep it where you can see it, which is not the same as wanting to.", k: "file", from: "Thallus" }); return ["For your shelf: a small file"]; } },
      { at: "z" }, { fx: (G) => { G.flags.thdone = 1; } },
    ] },
  });

  const since = (G) => G.day - (G.flags.thday || 0), here = (G) => GL.free() && !!G.race && !G.travel;
  GL.SIDEBEATS.push(
    { id: "p1", when: (G) => here(G) && G.race.n >= 3 && G.place === "street" }, { id: "p2", when: (G) => here(G) && !!G.seen.p1 && G.day >= G.seen.p1 + 4 && (G.schools.length ? G.place === "ludus" : G.place === "street") },
    { id: "p3", when: (G) => here(G) && !!G.seen.p2 && since(G) >= 5 && (G.schools.length ? G.place === "ludus" : G.place === "tavern") }, { id: "p4", when: (G) => here(G) && !!G.seen.p3 && since(G) >= 1 && G.place === "tavern" },
    { id: "p5", when: (G) => here(G) && !!G.seen.p4 && since(G) >= 3 && G.place === "street" && G.me.cond > 35 }, { id: "p6", when: (G) => here(G) && !!G.seen.p5 && since(G) >= 4 && G.place === "street" },
    { id: "p7", when: (G) => here(G) && !!G.seen.p6 && since(G) >= (G.flags.thend === 4 ? 20 : 8) && G.place === "street" },
  );
  const goals = GL.Story.goals; GL.Story.goals = () => { const G = GL.G, l = goals(); if (!G.seen.p1 || G.flags.thdone || !GL.free()) return l; const at = G.schools.length ? "Be at the school" : "Stay in the city"; const t = !G.seen.p2 ? (G.day >= G.seen.p1 + 4 ? "The horses are restless at night. " + at : "") : !G.seen.p3 ? (since(G) >= 5 ? "Somebody is standing at the gate in the rain. " + (G.schools.length ? at : "Go to the tavern") : "") : !G.seen.p4 ? "A man in a good toga is asking for you at the tavern" : !G.seen.p5 ? (since(G) >= 3 ? "Race Thallus at dawn. Go to the city" + (G.me.cond > 35 ? "" : ", once you are rested") : "") : !G.seen.p6 ? (since(G) >= 4 ? "Thallus is sitting under his own statue. Go to the city" : "") : ""; return t ? [{ goal: t, side: 1 }, ...l] : l; };

  /* ---- the race that nobody has paid for: you, him, and the one who was not asked ---- */
  Rc.duel = () => {
    const G = GL.G, my = Rc.st().col || "green", his = my === "blue" ? "white" : "blue", c = Rc.config(G.city), k = G.flags.thteach === 1 ? 1 : 0; c.sky = ""; c.empty = 1; c.cars = c.cars.filter((x) => x.human || x.col === his || (x.col === "red" && my !== "red")); c.cars.forEach((x, i) => { x.lane = i; if (x.col === his) Object.assign(x, { name: "Thallus", look: { skin: 1, hair: "#c9a15a" }, agg: 0.75, skill: 0.74 + k * 0.08, fast: 0.5 + k * 0.5, hold: 0.3 + k * 0.3, wheels: 115, pow: 0.4 }); if (x.name === Rc.STABLES.red.star) x.agg = 1; }); return c;
  };
  /* did you come in before him? */
  Rc.duelWon = (g) => { const o = Rc.order(g), me = g.cars.find((x) => x.human || x.you), t = g.cars.find((x) => x.name === "Thallus"); return !me.out && (!!t.out || o.indexOf(me) < o.indexOf(t)); };

  /* ---- afterward nothing on the blue side is quite the same ---- */
  const OLD = GL.REINS.blue, NEW = {
    hi: ["“Good morning! Would you ram me later? Only if you have the time.”", "“I came LAST on Tuesday. Last! There was nobody behind me at all!”", "“I greased the axles myself. If a wheel comes off, that was me!”"], rain: "“I am soaked. This is my worst cloak. I have ONE cloak. It is wonderful.”", night: "“I have not paid for a single one of these torches. I cannot see a THING.”",
    ram: ["“Ha! Is THAT what it is like!”", "“I am so sorry! No, I am NOT!”"], hurt: ["“THANK you!”", "“Loud! It IS loud!”"], by: ["“Nobody let me do that!”", "“Pears!”"], back: ["“Oh, well DRIVEN!”", "“Do it again!”"], won: "Thallus has won. He is going from one driver to the next, asking them to swear that they meant it.", lost: "Thallus has lost, and is telling his horses that they were robbed. He looks very happy about it.", wreck: "Thallus waves from the wreck with both arms. High up in the last row a man in a good toga sits down again.", rival: "“You have beaten me three times. I have counted. With nobody helping! I shall get you for that.”",
  }, NEXT = {
    ...OLD, hi: ["“I am Nonius. I am new. Is it always this loud?”", "“They said that the last one had a statue. Do I get a statue?”"], rain: "“Nobody told me about rain.”", night: "“It is dark. Has anybody told them that it is dark?”", ram: ["“Oh! Sorry!”"], hurt: ["“Is that ALLOWED?”"], by: ["“I am doing it! I am DOING it!”"], back: ["“No, no, after you!”"], won: "Nonius has won, and has gone home to tell his mother, in the chariot.", lost: "Nonius says that he learned a great deal. Mostly he learned about the wall.", wreck: "Nonius would like to know who to give the pieces to.", rival: "“Everybody says to keep away from you. I keep TRYING.”",
  };
  Object.defineProperty(GL.REINS, "blue", { enumerable: true, configurable: true, get: () => { const e = GL.G && GL.G.flags && GL.G.flags.thend; return e === 1 || e === 4 ? NEXT : e ? NEW : OLD; } });
  const conf = Rc.config; Rc.config = (...a) => { const c = conf(...a), f = GL.G.flags, e = f.thend; if (e) c.cars.forEach((x) => { if (x.col === "blue" && !x.human && !x.you) { if (e === 1 || e === 4) x.name = "Nonius"; else x.agg = 0.6; } if (e === 1 && (x.human || x.you)) { x.wind = (x.wind || 1) + 0.03; x.hold = (x.hold || 0) + 0.25; } }); return c; };

  Object.assign(GL.ACH, { pears: ["Is One Allowed To?", "See the story of Thallus to its end", (G) => !!G.flags.thdone && G.flags.thend !== 4], refused: ["Refused", "Turn down the uncle's purse, and win anyway", (G) => G.flags.thbribe === 0 && !!G.seen.p5 && !G.flags.thwon], badatit: ["Very Bad at It", "Take two thousand to lose a race, and then win it", (G) => G.flags.thbribe === 1 && !!G.seen.p5 && !G.flags.thsold && !G.flags.thwon] });
})(globalThis.GL);
