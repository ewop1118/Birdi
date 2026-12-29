// Who comes in on which night, what they order, what they talk about, and what
// they remember from last time. The four regulars are always themselves (0–3);
// six more people drift through over the week.
const NELL = 0, OREN = 1, BEA = 2, IVO = 3, DANTE = 4, SADE = 5, PAIR = 6, HALL = 7, KIT = 8, GREY = 9;
locals.push(
  { name: "Dante", order: "Coffee" }, { name: "Folasade", order: "Ginger ale" }, { name: "Theo and Wren", order: "Lemon soda" },
  { name: "Mr. Halloran", order: "Tonic" }, { name: "Kit", order: "Ginger ale" }, { name: "Woman in grey", order: "Tonic" },
);
const guestLooks = {
  [DANTE]: { hair: 19, hairColor: 1, skin: 3, outfit: 10, cloth: 3, beard: 4, body: 2, eye: 4, mouth: 3, hands: 1 },
  [SADE]: { hair: 3, hairColor: 0, skin: 1, outfit: 14, cloth: 13, wear: 3, ears: 1, neck: 6, body: 5, mouth: 0, eye: 3 },
  [PAIR]: { hair: 12, hairColor: 2, skin: 6, outfit: 12, cloth: 11, extra: 1, body: 0, mouth: 3 },
  [HALL]: { hair: 26, hairColor: 8, skin: 11, outfit: 16, cloth: 3, beard: 2, brow: 5, body: 1, mouth: 2, nose: 5 },
  [KIT]: { hair: 36, hairColor: 13, skin: 8, outfit: 3, cloth: 13, extra: 8, body: 3, brow: 2, eye: 1 },
  [GREY]: { hair: 37, hairColor: 1, skin: 11, outfit: 17, cloth: 8, wear: 6, neck: 5, hands: 5, body: 1, eye: 6, mouth: 2, brow: 3 },
};
const wrenLook = { hair: 27, hairColor: 4, skin: 10, outfit: 13, cloth: 5, ears: 3, body: 3, mouth: 0 };
// Seat by seat for each day. The regulars keep their own stools.
const castList = {
  1: [NELL, OREN, BEA, IVO], 2: [NELL, DANTE, BEA, HALL], 3: [KIT, OREN, PAIR, IVO],
  4: [DANTE, SADE, GREY, IVO], 5: [KIT, OREN, BEA, HALL], 6: [NELL, OREN, BEA, IVO],
};
const onDays = () => !!story && story.day >= 1 && story.ch < 3;
const who = (i) => story?.ch===4.5 ? regulars.seat(i) : (onDays() ? (castList[story.day] || castList[1])[i] : i);
const visitsOf = (w_) => {
  let n = 0;
  for (let d = 1; d <= (story.day || 1); d++) if (castList[d]?.includes(w_)) n++;
  return n;
};
const guestModels = {};
let wren = null;
// Sit tonight's people down. Models are kept, so a second visit costs nothing.
function seatCast() {
  storyActors.forEach((a, i) => {
    const k = who(i);
    guestModels[i] ??= i < 4 ? a.model : null;
    if (k >= 4) guestModels[k] ??= person(0, false, { ...defaultLook, ...guestLooks[k] });
    if (a.model !== guestModels[k]) a.model.root.visible = false;
    a.model = guestModels[k];
    a.who = k;
  });
  if (wren) wren.model.root.visible = false;
  if (story.room === "bar" && onDays() && !streetJob() && who(2) === PAIR) {
    wren ??= { speed: 0, i: 8, model: person(0, false, { ...defaultLook, ...wrenLook }) };
    Object.assign(wren, { x: 1.74, z: -2.02, dir: PI - 0.5 });
    wren.model.root.visible = true;
    castOverride.push(wren);
  }
}

// -------------------------------------------------------------------- Orders
// [drink, ice, fruit, mug, what they say]. Later visits can change their minds.
const orders = {
  [NELL]: [null, [0, 1, "lemon", false, "Ginger ale, but one ice this time. And lemon. I’m reinventing myself."], [1, 0, null, true, "Coffee tonight. I’ve got a feeling I’ll want to be awake."]],
  [OREN]: [null, [1, 0, null, true, "The usual. If it’s improved, take it back."], [0, 2, null, false, "Something cold, for once. Two ice. It’s an occasion. I’ve got change."], [1, 0, null, true, "Birthday coffee. Same as the other coffee, but older."]],
  [BEA]: [null, [2, 0, "lemon", false, "The same as yesterday, dear. No ice. I shall be checking."], [2, 0, null, false, "No lemon tonight. I can’t face the pips."], [2, 0, "lemon", false, "You know what I like by now. Let’s see."]],
  [IVO]: [null, [3, 2, "lime", false, "Two ice tonight. My teeth and I are negotiating."], [1, 0, null, true, "A coffee, please. It’s got colder, hasn’t it?"], [3, 3, "lime", false, "Three ice. Let’s hear them ring."]],
  [DANTE]: [[1, 0, null, true, "Biggest coffee you’ve got. I’m on in twenty minutes."], [0, 3, null, false, "Can’t do coffee. Hands. Ginger ale, lots of ice."]],
  [SADE]: [[0, 1, "lime", false, "Ginger ale, one ice, one lime, and your honest opinion of this hat."]],
  [PAIR]: [[2, 2, "lemon", false, "One lemon soda, two ice. And two straws. — One straw. — Two straws."]],
  [HALL]: [[3, 1, "lime", false, "Tonic. One ice. One. I’ll be watching how you pour it."], [3, 0, "lime", false, "Tonic, no ice. Ice is water, and I’m not paying for water."]],
  [KIT]: [[0, 2, null, false, "Um. What’s the cheapest thing? That. With ice, if ice is free."], [1, 0, null, true, "Coffee. Please. I haven’t really slept."]],
  [GREY]: [[3, 0, null, false, "Whatever is clearest. Fill it to the line. I like to watch a steady hand."]],
};
recipes.push(...Array.from({ length: 6 }, (_, n) => {
  const [drink, ice, fruit, mug, ask] = orders[n + 4][0];
  return { drink, ice, fruit, mug, ask };
}));
function orderOf(i) {
  const k = who(i), o = onDays() ? orders[k][visitsOf(k) - 1] : null;
  if (!o) return recipes[k];
  const [drink, ice, fruit, mug, ask] = o;
  return { drink, ice, fruit, mug, ask };
}
cutsOf.push(
  { name: "Two steaks", n: 2, size: 0.17, slack: 0.05, kind: "rack", ask: "Two, thick. I eat once a day and I mean it." },
  { name: "Bones for stock", n: 3, size: 0.2, slack: 0.065, kind: "bone", ask: "Three good bones. The whole choir’s coming, God help my pot." },
  { name: "Four slices of ham", n: 4, size: 0.085, slack: 0.034, kind: "ham", ask: "Four slices. — Two each. — He means three and one." },
  { name: "Two chops", n: 2, size: 0.17, slack: 0.05, kind: "rack", ask: "Two chops, and I’ll see the scale, thank you." },
  { name: "Five sausages", n: 5, size: 0.13, slack: 0.045, kind: "links", ask: "What does five sausages cost? Okay. That. That’s the week." },
  { name: "Three cuts, on the bone", n: 3, size: 0.2, slack: 0.065, kind: "bone", ask: "Leave the blood in, please. People will wash the best of it away." },
);
const cutOf = (i) => cutsOf[who(i)];
const rideLines = {
  [DANTE]: ["If I close my eyes, poke me when we’re there.", "You drive smoother than our lot. Nobody’s even bleeding."],
  [SADE]: ["Slow down past the hall, I want to see if they’ve fixed the sign.", "They have not fixed the sign."],
  [PAIR]: ["Is it left? — It’s right. — It’s left, Wren.", "We’re walking home next time. — You said that last time."],
  [HALL]: ["I know what this trip costs, so don’t take the scenic route.", "This is the scenic route."],
  [KIT]: ["Can you go slowly down here? I’m looking for someone.", "No. That’s not her. Sorry. Keep going."],
  [GREY]: ["There used to be horses on this street. You could hear them think.", "You take the corners gently. Have you always worked at night?"],
};
const rideTalk = (i) => (who(i) < 4 ? fares[i].talk : rideLines[who(i)]);

// ------------------------------------------------------------- Conversations
// What each person says on each visit. A reply is [mine, theirs, warmth, note].
// Notes are kept in story.notes and change what people say later.
const noted = (id) => !!story.notes?.[id];
const note = (id) => ((story.notes ??= {})[id] = true);
const dressed = () => ["outfit", "shoes", "neck", "ears", "wear", "hair", "extra", "hands"].find((k) => look[k] >= (freeLook[k] ?? 99));
const visits = {
  [NELL]: [
    null,
    { line: () => dressed() ? "Hang on. Is that new? " + itemName(dressed(), look[dressed()]) + "? Payday, was it? Look at you." : "So? One whole night and you came back. That’s longer than the last one lasted.",
      say: [["How was the library?", "A man returned a book from 1981 and argued about the fine. I let him win. It was a good book.", 1], ["What happened to the last one?", "She said the walk home got to her. Dramatic. It’s a street.", 1, "lastone"], ["I need the money.", "Ha! Finally, an honest reason.", 0]] },
    { line: () => noted("escort") ? "I told my mum someone walked me to the cathedral. She wants to know if you eat properly." : "I nearly didn’t come out tonight. Then I thought, no. It’s my street too.",
      say: [["Get a cab tonight. I’ll pay.", "You will not. … Okay. Just tonight. Don’t get used to me listening.", 1, "nellcab"], ["Stay till I close.", "And watch you wipe tables? Go on, then. I’ve got a book.", 1], ["It’s only a street.", "Yeah. That’s what I said.", 0]] },
  ],
  [OREN]: [
    null,
    { line: () => noted("lentoren") ? "Payday’s tomorrow. You’ll have that twenty in your hand by Saturday. I’ve written it on my wrist, look." : noted("refusedoren") ? "About before. Forget I asked. I’d rather you forgot I asked." : "You’re getting the hang of it. The coffee’s nearly as bad as when you started.",
      say: [["Eat something with that.", "I ate. I had a— no. I didn’t. Have you got crisps?", 1], ["How’s the print shop?", "We’re doing the missing posters now. That’s work I could do without.", 1, "posters"], ["No rush on anything.", "There’s always a rush. It’s a printer’s.", 0]] },
    { line: () => noted("paidback") ? "Twenty. In your hand, like I said. You looked surprised! You did." : "They paid me. Actual money. I walked past three shops with it just to feel like someone who might go in.",
      say: [["What’ll you buy first?", "A key. My own. I saw a room today. It’s got a window and everything.", 1, "room"], ["Drinks on you, then.", "I said I’d been paid. I didn’t say I’d gone mad.", 1], ["Don’t spend it all.", "Thanks, Dad.", 0]] },
    { line: () => "Thirty-two today. Don’t announce it.", gift: true,
      say: [["Everyone! It’s Oren’s birthday.", "I will never forgive you. Look at Bea. She’s going to sing. Oh no. She’s singing.", 2, "birthday"], ["Happy birthday, quietly.", "That’s the best one I’ve had. Quietly. Thanks.", 1], ["You look forty.", "I feel forty. Forty’s got a pension.", 1]] },
  ],
  [BEA]: [
    null,
    { line: "I’ll tell you what’s wrong with that jacket on the end stool. The left shoulder. He’ll never be happy in it.",
      say: [["You were a seamstress?", "I was THE seamstress, dear. Half the weddings on this quay walked in my hems.", 1], ["What about mine?", "Yours fits. You stand as if it doesn’t. Stop apologizing with your elbows.", 1], ["I’ve got orders waiting.", "Of course you have. Off you go.", 0]] },
    { line: () => noted("letterknock") ? "She opened the door. My sister. You knocked, and she opened it, and she said, “Is she eating?” Nine years, and that’s what she said." : noted("letterpost") ? "The curtain moved after you went. I was watching from mine. That’s more than I’ve had in nine years." : "I posted it myself in the end. It’s only next door. I don’t know why I make such a business of it.",
      say: [["Go round on Sunday.", "Sunday. Yes. I’ll take a cake. She always said mine were dry. I’ll take a wet one.", 1, "sunday"], ["She misses you.", "Don’t. I’ve got mascara on. I’m sixty-eight, it takes me an hour.", 1], ["Families, eh?", "Mm. That’s what people say when they’d like you to stop.", 0]] },
    { line: () => noted("sunday") ? "I went round. I took the cake. I made it wet. She had two slices and told me it was dry." : "It’s quiet out there tonight. Even the pigeons have gone somewhere. Did you notice?",
      say: [["I noticed.", "Good. Then I’m not going soft. You mind yourself, going home.", 1], ["You’ll outlive us all.", "I intend to. Out of spite, mostly.", 1], ["Another lemon?", "Go on. Live a little.", 1]] },
  ],
  [IVO]: [
    null,
    { line: () => noted("gaverecord") ? "I played it four times. The man downstairs banged on the ceiling. Then he stopped banging, and I think he was listening." : "I saw a record in the pawnshop window. “Quay Lights.” That’s our band. That’s my Marta’s writing on the sleeve.",
      say: [["You should have it back.", "I sold it the winter she was ill. You don’t get to be sad about a fair price.", 1, "record"], ["What was she like?", "Loud. She’d have had you dancing by now, tray and all.", 1, "record"], ["Quill drives a hard bargain.", "He does. He gave me more than it was worth, though. He never mentions it.", 0, "record"]] },
    { line: () => (noted("gaverecord") ? "I’ve been humming all day. People moved away from me on the bus. Marvelous." : "The florist’s radio was off tonight. First time in a year. I stood there anyway."),
      say: [["Maybe he’s gone away.", "He’d have said. He tells me everything, that boy. Mostly about his feet.", 1, "florist"], ["Sing it yourself.", "Ha! I’d be arrested. … Would you hum it with me? No. Never mind. Busy night.", 1], ["It’s just a radio.", "Yes. Yes, I suppose it is.", 0]] },
    { line: "I’m going the short way home tonight. I thought I’d tell somebody, so that it’s true.", gift: true,
      say: [["Good. Straight home.", "Straight home. Radio on. You too, mind.", 1], ["I’ll walk with you.", "You’ve been on your feet all night. Look after the ones who are frightened. I’m only sad.", 1], ["Is something wrong?", "I heard my name last night. In her voice. It’s a nice thing to hear. That’s what’s wrong with it.", 1]] },
  ],
  [DANTE]: [
    { line: "Paramedic. Don’t say thank you, everyone says thank you. Say something normal.",
      say: [["Your shoelace is undone.", "THAT is the nicest thing anyone’s said to me all week.", 1], ["Rough week?", "Three calls to the same street, and nobody there each time. Phones left on the ground, still ringing.", 1, "calls"], ["That’ll be two pounds.", "Perfect. Completely normal. Ten out of ten.", 1]] },
    { line: () => (noted("calls") ? "Remember the phones I told you about? We found one of the people. Alive. Pale as milk. Says she can’t recall a thing." : "Found a woman on the church steps last night. Alive. Pale as milk. Couldn’t tell me her own name."),
      say: [["Will she be all right?", "She’s eating. She won’t have the curtains open. I keep thinking about the curtains.", 1, "curtains"], ["Drugs?", "That’s what they wrote down. I’ve seen drugs. This was tidier.", 1], ["Should you be telling me?", "No. Forget it. Forget the lot. How’s your shoelace?", 0]] },
  ],
  [SADE]: [
    { line: "Choir on Thursdays, hall on Friday Street, eight o’clock. You’ve got the shoulders of an alto. Don’t argue.",
      say: [["I can’t sing.", "Neither can half of them! We put those at the back and give them a tambourine.", 1, "choir"], ["I love the hat.", "Mama Ife did the wrap, I did the attitude. You’ve got taste.", 1], ["I work Thursdays.", "Then I’ll bring the choir to you. That’s not a threat. It’s a bit of a threat.", 1]] },
  ],
  [PAIR]: [
    { line: "“Settle something for us,” says the tall one. “If you find a cat, is it your cat?” The other one is already shaking her head.",
      say: [["It’s your cat.", "“THANK you.” “It had a collar, Theo.” “It had a collar with no NUMBER on it, Wren.”", 1], ["Whose cat is it?", "“Nobody’s,” says Theo. “A lady called Admiral’s mum,” says Wren. “There’s a poster in the Late Shop.”", 1, "admiral"], ["I’m staying out of this.", "“Smart,” says Wren. “Coward,” says Theo. They leave a good tip.", 1]] },
  ],
  [HALL]: [
    { line: "Two pounds for this. It was one-forty in the spring. What did you do to it?",
      say: [["I’ll take the ice out of your bill.", "Hm. Well. That’s a start. I’ll say so to your manager.", 1, "halldiscount"], ["We put the kindness in.", "… Was that a joke? I’ll have to think about whether that was a joke.", 1, "halljoke"], ["Drink it or don’t.", "Charming. I’ve been coming here since before you could reach the bar.", -1, "hallrow"]] },
    { line: () => noted("halljoke") ? "I told my wife your joke. “We put the kindness in.” She laughed. She hasn’t laughed at anything since the clocks went back." : noted("hallrow") ? "You. Still here. Well. So am I." : "Same price as Wednesday, I see. Somebody’s holding the line.",
      say: [["How is she, your wife?", "Poorly. She likes the window open at night. Says it’s stuffy. Says someone tells her it’s stuffy.", 1, "hallwife"], ["On the house tonight.", "I don’t take charity. … Is it charity if I leave the same in the tip?", 1], ["That’s two pounds.", "I can count.", 0]] },
  ],
  [KIT]: [
    { line: "Sorry. Is it okay if I sit where I can see the door? My roommate said she’d meet me here. Yesterday. She said she’d meet me yesterday.",
      say: [["Sit as long as you like.", "Thanks. Her name’s Morgan. Red coat. She’s always late, so. It’s probably that.", 1, "morgan"], ["Have you called anyone?", "The police said give it a day. It’s been a day. I don’t want to be a person who calls twice.", 1, "morgan"], ["You’ll need to order something.", "Right. Yeah. Sorry. I ordered, didn’t I? Sorry.", -1, "morgan"]] },
    { line: "She came back for her keys. Morgan. I heard her on the stairs. She stood outside our door and asked if she could come in. It’s her flat. Why would she ask?",
      say: [["Did you let her in?", "I said yes. I opened it, and there wasn’t anybody there. That’s good, right? That means I dreamed it.", 1, "kitopened"], ["Stay somewhere else tonight.", "My cousin’s got a floor. Okay. Okay, yeah. I’ll go now, while the bus is running.", 2, "kitsafe"], ["You need sleep.", "Everybody says that.", 0]] },
  ],
  [GREY]: [
    { line: "Her glass is full. It stays full. “You keep late hours,” she says. “It suits you. Does somebody wait up?”",
      say: [["Just the one of us, and a cactus.", "“Then no one would hear.” She smiles as if that were a kindness. She has paid already, in something heavier than a pound.", 0, "greytalk"], ["You were on my street.", "“I am on every street, a little.” She turns the glass a quarter inch. No ring of wet under it. Her hands are the same temperature as the room.", 0, "greyknown"], ["Can I get you something else?", "“Not yet.” She says it very gently. By the time I’ve wiped the next glass, the stool is empty and still turning.", 0, "greytalk"]] },
  ],
};
// Away from the bar there is no glass to complain about.
const elsewhere = {
  [OREN]: [null, { line: () => noted("lentoren") ? visits[OREN][1].line() : "You again. Good. I’d started to think I only imagined people in this town." }],
  [BEA]: [null, { line: "I’ll tell you what’s wrong with that jacket you’re in. The left shoulder. Whoever set that sleeve was thinking about lunch." }],
  [HALL]: [
    { line: "It’s gone up again, hasn’t it? Everything with your sort on the end of it has gone up. One-forty, it was, in the spring.",
      say: [["I’ll see it’s put right.", "Hm. Well. That’s a start. I’ll say so to your manager.", 1, "halldiscount"], ["We put the kindness in.", "… Was that a joke? I’ll have to think about whether that was a joke.", 1, "halljoke"], ["Take it up with the office.", "Charming. I was doing business on this quay before you could reach the bell.", -1, "hallrow"]] },
  ],
  [KIT]: [{ line: "Sorry. Have you seen a girl in a red coat? My roommate. She said she’d meet me yesterday. She’s a day late. That’s late, isn’t it?",
    say: [["What’s her name?", "Morgan. She’s always late, so. It’s probably that.", 1, "morgan"], ["Have you called anyone?", "The police said give it a day. It’s been a day. I don’t want to be a person who calls twice.", 1, "morgan"], ["I’m sure she’s fine.", "Yeah. Everyone’s sure.", 0, "morgan"]] }],
  [DANTE]: [{ line: "Paramedic. Don’t say thank you, everyone says thank you. Say something normal.",
    say: [["Your shoelace is undone.", "THAT is the nicest thing anyone’s said to me all week.", 1], ["Rough week?", "Three calls to the same street, and nobody there each time. Phones left on the ground, still ringing.", 1, "calls"], ["Nice van.", "It pulls to the left. Perfect. Completely normal. Ten out of ten.", 1]] }],
  [GREY]: [{ line: "She stands very straight and very still. No breath in the cold air. “You keep late hours,” she says. “It suits you. Does somebody wait up?”",
    say: [["Just the one of us, and a cactus.", "“Then no one would hear.” She smiles as if that were a kindness, and presses something into my hand that is heavier than a pound.", 0, "greytalk"], ["You were on my street.", "“I am on every street, a little.” Her glove is the same temperature as the railing.", 0, "greyknown"], ["Is that everything?", "“Not yet.” She says it very gently. I look down for one second. When I look up there’s only the street.", 0, "greytalk"]] }],
};
const giftFor = { [NELL]: "candle", [BEA]: "stamps", [OREN]: "flask", [IVO]: "record" };
const giftWords = {
  candle: "“Beeswax. The real thing. He’d have said it was a waste to light it.” She holds it the whole time she’s talking.",
  stamps: "“Stamps! For next door? … For next door. I’ll have to write something worth posting.”",
  flask: "“That’s a proper one. That’ll keep a coffee bad all night.” He turns it over twice, looking for the catch.",
  record: "He doesn’t open the sleeve. He puts his thumb on the pencilled name and leaves it there. “Well,” he says. “Well. She’ll be pleased.”",
};
function serveTalk(i, done) {
  if(story.ch===4.5)return humanity.talk(i,()=>tipped(i,done));
  const k = who(i), n = visitsOf(k), v = (jobIndex() && elsewhere[k]?.[n - 1] && { ...visits[k][n - 1], ...elsewhere[k][n - 1] }) || visits[k]?.[n - 1];
  if (!v) return firstTalk(i, () => tipped(i, done));
  warmth();
  const line = typeof v.line === "function" ? v.line() : v.line,
    replies = v.say.map(([mine, theirs, warm, id]) => [mine, () => {
      story.close[k] = Math.max(0, (story.close[k] ?? 1) + warm);
      if (id) note(id);
      persist();
      panel(locals[k].name, theirs, [["Continue", () => tipped(i, done)]]);
    }]),
    gift = giftFor[k];
  if (gift && wallet.count(gift) && !noted("gave" + gift))
    replies.push(["Give " + goods[gift].name.replace(/^“/, "“"), () => {
      wallet.give(gift, -1);
      note("gave" + gift);
      story.close[k] = (story.close[k] ?? 1) + 2;
      story.trust[k] = Math.min(6, (story.trust[k] ?? 2) + 1);
      persist();
      panel(locals[k].name, giftWords[gift], [["Continue", () => tipped(i, done)]]);
    }]);
  if(replies.length<4 && !noted("route"+k)){
    const routesHome=[
      "I cut past the crossing. The library door sticks if I’m late.",
      "I keep the printworks on my left. Dad showed me that walk.",
      "The park wall keeps the wind off my bad ear.",
      "I follow the sound of the church clock. Never needed a watch.",
      "Back to the depot. They keep a light on over the ramp.",
      "Straight to the hall. Choir practice runs until they throw us out.",
      "We take the lit road. — We take the long road. — Same thing.",
      "Number nine bus. I get the front seat if I’m quick.",
      "I’m looking for someone. I’ll go round the square once more.",
      "I wait until the last light goes out. Then I follow whoever’s left."
    ];
    replies.push(["Which way home?",()=>{
      note("route"+k);story.close[k]=(story.close[k]??1)+1;
      panel(locals[k].name,routesHome[k],[["Take care",()=>tipped(i,done)]]);
    }]);
  }
  panel(locals[k].name, line, replies);
}
// A tip says what they thought of the service, and of you.
function tipped(i, done) {
  const k = who(i),
    kind = { [HALL]: -1, [KIT]: -1, [PAIR]: 2, [SADE]: 2, [DANTE]: 1, [OREN]: -1 }[k] || 0,
    slip = Math.max(0, (story.slips || 0) - (story.slipsSeen || 0));
  story.slipsSeen = story.slips || 0;
  const tip = Math.max(0, Math.round(2 + kind + Math.min(4, (story.close?.[k] ?? 1) * 1.2) - slip * 1.4));
  story.tips = (story.tips || 0) + tip;
  done();
  if (k === GREY) {
    story.fare = true;
    note("fare");
    say("No banknote. An old brass token, worn smooth. A carriage fare. 1849.", 6);
    persist();
  } else if (tip > 0 && n1(k) > 0) say(byes[k][(story.ch===4.5 ? humanity.record().guests[k].visits : story.day || 1) % byes[k].length] + "  (+" + wallet.money(tip) + ")", 4);
}
const n1 = (k) => (visitsOf(k) > 1 || k > 3 ? 1 : 0);
const byes = {
  [NELL]: ["“Text you when I’m in,” says Nell.", "“Night! Lock up properly,” says Nell."],
  [OREN]: ["“Terrible as always,” says Oren, and leaves the good coins.", "Oren raises two fingers from the door."],
  [BEA]: ["“Straighten up, dear,” says Bea, going.", "Bea squeezes my wrist on the way past."],
  [IVO]: ["Ivo plays three notes on the bar rail and goes.", "“Until tomorrow,” says Ivo, like he means it."],
  [DANTE]: ["Dante’s radio crackles. He’s gone before the door stops."],
  [SADE]: ["“THURSDAYS,” says Folasade, from the street."],
  [PAIR]: ["They argue all the way out, holding hands."],
  [HALL]: ["Mr. Halloran counts it out in coppers."],
  [KIT]: ["Kit looks both ways before opening the door."],
  [GREY]: [""],
};

// ---------------------------------------------------- Talking to each other
// Nobody in here is waiting for you to press a button.
const chatter = {
  1: [
    [[OREN, "Is it always this quiet?"], [NELL, "You say that like it’s a complaint."]],
    [[BEA, "You’re slouching, young man."], [OREN, "I’m thirty-one."], [BEA, "It shows."]],
    [[NELL, "It’s supposed to rain all weekend."], [IVO, "Good. The pianos like it damp. Keeps me employed."]],
    [[IVO, "New face behind the bar."], [BEA, "Good posture. We’ll see."]],
  ],
  2: [
    [[HALL, "Did you hear those sirens last night?"], [DANTE, "Hear them? I was driving them."]],
    [[NELL, "How’s the knee, Bea?"], [BEA, "It’s predicting snow. It’s an idiot."]],
    [[DANTE, "Are you working tomorrow too?"], [NELL, "Till six. You?"], [DANTE, "Till I drop."]],
    [[HALL, "They’ve put the rent up on our row again."], [BEA, "They’ve put the rent up on the pavement, dear."]],
  ],
  3: [
    [[PAIR, "Did you ever hear back about that apartment?"], [OREN, "No, they raised the rent again. I’m probably going to move."]],
    [[IVO, "You’re watching that door very hard."], [KIT, "Sorry. I’m waiting for someone."], [IVO, "No need to be sorry. I do it too."]],
    [[PAIR, "I swear I spend half my paycheck in this place."], [OREN, "It’s two pounds."], [PAIR, "It’s the principle."]],
    [[OREN, "Rain again."], [IVO, "It’s good for the acoustics."]],
  ],
  4: [
    [[SADE, "I haven’t seen my neighbor in a few days."], [IVO, "Probably visiting family."], [SADE, "She hasn’t got any family."]],
    [[SADE, "You look tired, love."], [DANTE, "I look like this on holiday."]],
    [[IVO, "Lovely coat, madam."], [GREY, "It is older than it looks."]],
    [[DANTE, "Cold in here all of a sudden."], [SADE, "Somebody’s got a door open."]],
  ],
  5: [
    [[BEA, "You’re shivering. Here. Have my scarf."], [KIT, "I can’t take your scarf."], [BEA, "You can, and you’re going to."]],
    [[HALL, "Council says it’s foxes, getting in the bins."], [OREN, "Foxes don’t stack the lids."]],
    [[OREN, "I’ve got paid, Bea. Can I buy you one?"], [BEA, "You can buy yourself a haircut."]],
    [[HALL, "Nobody on the bus tonight. Not one."], [BEA, "It’s the cold."], [HALL, "It isn’t that cold."]],
  ],
  6: [
    [[NELL, "Did you make a wish?"], [OREN, "I wished you’d stop asking."]],
    [[BEA, "We should do this on purpose. Pick a night."], [IVO, "Tuesdays."], [NELL, "Tuesdays! It’s always dead on a Tuesday."]],
    [[OREN, "If I get the room, you’re all coming for dinner."], [BEA, "Can you cook?"], [OREN, "No."], [IVO, "I’ll bring bread."]],
    [[NELL, "Text me when you’re home. All of you."], [IVO, "I haven’t got a text."], [NELL, "Then ring me, Ivo."]],
  ],
};
let gossip = null, gossipWait = 4;
function chatterStep(dt) {
  if (story.room !== "bar" || streetJob() || (!onDays() && story.ch!==4.5) || storyLocked()) return;
  if ((gossipWait -= dt) > 0) return;
  const list = story.ch===4.5 ? shiftTalk.chatter() : chatter[story.day], seat = (k) => storyActors.find((a) => a.who === k && a.model.root.visible);
  if (!gossip) {
    const n = (story.gossip = story.gossip ?? 0);
    if (n >= list.length) return;
    // Each pair speaks once a night, and only while both are still here.
    const talk = list[n];
    story.gossip = n + 1;
    if (!talk.every(([k]) => seat(k))) return void (gossipWait = 1);
    gossip = { talk, at: 0 };
  }
  const [k, text] = gossip.talk[gossip.at], a = seat(k), next = gossip.talk[gossip.at + 1];
  if (a) {
    speakUp(a, text, 3.8);
    const other = seat((next || gossip.talk[gossip.at - 1] || [])[0]);
    if (other && other !== a) {
      a.dir = PI + clamp(other.x - a.x, -1, 1) * -0.55;
      other.dir = PI + clamp(a.x - other.x, -1, 1) * -0.55;
    }
    a.gesture = true;
    setTimeout(() => (a.gesture = false), 1600);
  }
  gossip.at++;
  gossipWait = next ? 2.7 : 9;
  if (!next) gossip = null;
}
