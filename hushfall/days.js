// Six ordinary days before the end of an ordinary life. Each has a morning, a
// street full of people, a shift, a walk home and a bed. Things go a little
// more wrong each night, but the rent is still due.
// Only the tall ones on the pavement, with plain coordinates.
const lampPosts = () => lamps.slice(3).map((l) => ({ x: l.x, z: l.y, lamp: l }));
const dayNames = ["", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dayLines = ["", "First night at the new job", "The tin is empty", "Somebody always knows somebody", "I closed that window", "Rent day", "One more shift"];
const card = document.createElement("div");
card.id = "dayCard";
card.hidden = true;
document.body.append(card);
function showDay(name = dayNames[story.day], words = dayLines[story.day]) {
  card.replaceChildren();
  const a = document.createElement("b"), b = document.createElement("span");
  a.textContent = name;
  b.textContent = words;
  card.append(a, b);
  card.hidden = false;
  card.className = "";
  void card.offsetWidth;
  card.className = "on";
  clearTimeout(showDay.t);
  showDay.t = setTimeout(() => (card.hidden = true), 3400);
}

const daily = (() => {
  const landlady = "Mrs. Okafor";
  const done = (id) => !!story.done?.[id];
  const mark = (id) => {
    (story.done ??= {})[id] = 1;
    persist();
  };
  const on = () => onDays();
  const quiet = () => (story && on() ? [0, 0, 0, 1, 3, 5, 7][story.day] : 7);
  const still = () => !!story && on() && story.day === 6;

  // ------------------------------------------------------------ Setting up
  function begin(n) {
    story.day = n === 2 ? 4 : 1;
    story.phase = "wake";
    story.notes ??= {};
    story.done = {};
    story.night = 1;
    if (n === 1) story.goods = { ...story.goods, kibble: (story.goods.kibble || 0) + 1 };
    else {
      story.owe = 70;
      story.heard ??= [2, 2, 1, 1];
      story.close ??= [2, 2, 2, 2];
    }
    dawn();
  }
  // Older saves come in at the matching day.
  function adopt() {
    if (story.ch >= 3 || story.day) return;
    story.day = story.ch === 1 ? 1 : 3 + clamp(story.night || 1, 1, 3);
    story.phase = "late";
    story.notes ??= {};
    story.done ??= {};
    if (story.day > 1) story.owe ??= 70;
    dawn();
  }
  // A copy of the save as the day began, for starting the day again.
  function dawn() {
    const { dawn: _, ...rest } = story;
    story.dawn = JSON.stringify(rest);
  }
  function again() {
    if (!story?.dawn) return launch(story.ch);
    const copy = JSON.parse(story.dawn);
    copy.dawn = story.dawn;
    saveData = copy;
    launch(copy.ch, true);
    showDay();
  }
  function nextDay() {
    if (!story.fed) {
      story.bond = Math.max(0, story.bond - 1);
      note("hungrypet");
    }
    const k = story.ch === 2 ? story.reports.at(-1) : undefined;
    story.day++;
    Object.assign(story, {
      ch: story.day > 3 ? 2 : 1, night: Math.max(1, story.day - 3), phase: "wake", served: [], tips: 0, slips: 0, slipsSeen: 0, gossip: 0,
      event: 0, fed: false, petted: false, comfort: false, position: null, room: "flat", torchScare: story.day < 4, done: {},
      phone: k >= 0 ? k : null,
    });
    // Oren keeps his word.
    if (story.day === 5 && noted("lentoren")) note("paidback");
    if (story.day === 2) story.owe = 70;
    dawn();
    setupRoom();
    showDay();
  }

  // ---------------------------------------------------------------- At home
  function wake() {
    if (story.phase !== "wake" || story.woke === story.day) return;
    story.woke = story.day;
    const d = story.day;
    if (d === 2) say("Something came under the door while I slept.", 6);
    if (d === 3) say("Upstairs has the radio on. Rain, it says. Then more rain.", 6);
    if (d === 4) say("The window’s open. I closed it. I remember the latch.", 7);
    if (d === 5) say("Three knocks. Polite ones. " + landlady + ".", 6);
    if (d === 6) say(story.name + " slept against the door all night, facing out.", 7);
    if (d === 5 && noted("paidback")) wallet.earn(20);
  }
  const spot = (id, label, action, x, z, y, act, extra = false, pz) => ({ id, label, action, x, z, y, pz, r: 1.45, extra, act });
  // Separate from morning events, so a saved latch never skips Friday's open window.
  const reports = ["", "The station clock stopped at 2:17. The night porter swears he wound it.",
    "They found a tram running empty. The driver’s coat was still on his seat.",
    "Nell missed her usual stop. Her sister says she never got home.",
    "Nell’s back. She can’t remember crossing the bridge. She won’t answer my calls.",
    "A neighbour saw a woman standing on the ledge. The police say it was a reflection."];
  const traces = ["","I can see the last tram from here. The catch sticks a little.",
    "A smear of soot on the sill. I wipe it away with my sleeve.",
    "The soot is back. Four clean lines run through it. Something scratches when I touch the glass.",
    "My chair is under the window. I left it by the desk. Four grooves go right through the paint.",
    "The photo’s turned to the wall. In the glass behind it, I can see my window opening."];
  function nightCheck(d){
    if(!done("bolt"))return spot("bolt","Front door","Lock up",4.65,1.4,1.9,()=>{
      sound.tone(205,75,.11,.13);mark("bolt");say("The bolt slides home.");
    });
    if(!done("broadcast"))return spot("broadcast","Late news","Listen",-1.5,-1.65,1.5,()=>{
      panel("Quay FM · "+dayNames[d],reports[d],[["Switch it off",()=>mark("broadcast")]]);
    });
    if(!done("sill"))return spot("sill","Window","Check latch",.35,-2.35,2.1,()=>{
      if(d>=3)sound.scrape();
      const keep=who=>{
        (story.casebook??=[]).push({day:d,news:reports[d],trace:traces[d],who});
        mark("sill");
        say(who?who+" saw my message.":"I write it down before I forget.",4);
      };
      const choices=[["Note it down",()=>keep("")]];
      if(d>=3)for(const [name,reply] of [["Oren","You’ve got a seagull with a grudge. Want me to have a word?"],["Bea","I believe you’re scared. Have you been sleeping at all?"],["Ivo","Three floors up? Listen to yourself. You’re losing it."]])
        choices.push(["Tell "+name,()=>panel(name,reply,[["Hang up",()=>keep(name)]])]);
      panel("The sill",traces[d],choices);
    });
  }
  function flatGoals() {
    const list = [], d = story.day, v = pet?.root.position || p, late = story.phase === "late";
    if (!late) {
      if (d === 2 && !done("letter")) list.push(spot("letter", "Letter", "Read", 3.2, 2.7, 0.6, letter));
      if (d === 4 && !done("window")) list.push(spot("window", "Window", "Close", 0.35, -2.45, 2.2, sill, false, -3.3));
      if (d === 5 && story.owe && !done("rent")) list.push(spot("rent", landlady, "Answer", 4.6, 2.2, 2.2, rent));
      if (story.phone != null) list.push(spot("phone", "Phone", "Read", -1.35, -1.7, 1.2, message, false, -2.8));
    }
    const food = wallet.petFood();
    if (!story.fed && food) list.push(spot("bowl", "Bowl", "Fill bowl", 2.47, 0.04, 0.74, feed, !late && d > 1));
    else if (!story.fed && (wallet.count("catfood") || wallet.count("dogfood"))) list.push(spot("bowl", "Bowl", "Wrong food", 2.47, 0.04, 0.74, wrongBag, true));
    if (late && !story.petted && (story.fed || !food)) list.push(spot("pet", story.name, d > 3 ? "Comfort" : "Pet", v.x, v.z, 1.07, stroke));
    const check=late && story.petted && nightCheck(d);
    if(check)list.push(check);
    else if (late && story.petted) list.push({ ...spot("bed", "Bed", "Sleep", -3.53, -0.48, 1.43, sleep, false, -2.15), r: 1.55 });
    if (!late) list.push(spot("out", "Street", "Go out", 4.7, 1.2, 2.2, () => {
      story.from = "home";
      room("town");
    }, list.some((o) => !o.extra)));
    list.push(wardrobe());
    const first = list.find((o) => !o.extra);
    return [list, late
      ? !story.fed && food ? "Fill the bowl for " + story.name : !story.fed && !story.petted ? "The bowl’s empty. " + story.name + " is being polite about it" : !story.petted ? "Sit with " + story.name : check ? check.action+" · "+check.label : "Get some sleep"
      : { letter: "Read the letter", window: "Close the window", rent: "Answer the door", phone: "Someone texted", out: "Head out · Work’s on Third Street" }[first?.id] || "Head out"];
  }
  function feed() {
    if (!fillBowl()) return;
    story.bond++;
    say(noted("hungrypet") ? story.name + " forgives me by the second mouthful." : story.name + " always saves the last bite.");
    if (story.notes) delete story.notes.hungrypet;
    persist();
  }
  function stroke() {
    story.petted = story.comfort = true;
    story.bond++;
    effect = "pet";
    effectTime = roomTime + 2.45;
    sound.tone(story.pet === "cat" ? 88 : 211, 63, 0.75, 0.22);
    say([
      "", story.name + (story.pet === "cat" ? " presses a warm forehead into my hand." : " drops a paw into my palm."),
      story.name + " falls asleep mid-stretch, halfway off the rug.",
      story.name + " smells my sleeve for a long time. All those strangers.",
      story.name + " watches the window, not me.", story.name + " finally settles, one ear still up.", "",
    ][story.day], 4);
    persist();
  }
  function letter() {
    panel("Under the door", "“Welcome to the building. Rent is £70, and I collect on Saturdays, in person, because I like to see how people are. The hot tap is the cold tap. You’ll get used to it. — E. Okafor, ground floor.”", [["Seventy pounds by Saturday", () => {
      mark("letter");
      say("The tin’s empty too. The pet shop’s two doors along.", 5);
    }]]);
  }
  function sill() {
    panel("The window", "The latch isn’t broken. There’s rain on the sill, and four marks pressed into the wet paint. Long ones. They’re on the outside, and we’re three floors up.", [
      ["Close it. Lock it.", () => {
        mark("window");
        sound.tone(240, 120, 0.1, 0.16, 0, "square");
        say("Ladders. Window cleaners. There’ll be a reason.", 5);
      }],
      ["Leave it. I need the air.", () => {
        mark("window");
        note("leftopen");
        say(story.name + " won’t come away from the sill.", 5);
      }],
    ]);
  }
  function rent() {
    const some = Math.min(story.owe, wallet.cash);
    const pay = (n, words) => () => {
      wallet.pay(n);
      story.owe -= n;
      mark("rent");
      panel(landlady, words, [["Good night, " + landlady, () => {}]]);
    };
    const options = [];
    if (wallet.cash >= story.owe) options.push(["Pay " + wallet.money(story.owe), pay(story.owe, "“On the day. I’ll remember that.” She folds it without counting. “You look tired. Lock up at night, please. Not for me. Somebody’s been trying the doors.”")]);
    else if (some >= 10) options.push(["Pay " + wallet.money(some) + " now", pay(some, "“And the rest when you have it. I’m not a bank. A bank would be ruder.” She looks past me at the window. “Keep that shut, would you?”")]);
    options.push(["Ask for another week", () => {
      mark("rent");
      note("lateRent");
      panel(landlady, "“A week. I had a week once, from somebody.” She doesn’t say who. “The bulb’s gone on your landing again. That’s four. I’ll do it Monday.”", [["Thank you", () => {}]]);
    }]);
    panel(landlady, "Slippers, reading glasses, a ledger from another century. “Seventy pounds. And how are we?”", options);
  }
  function message() {
    const k = story.phone;
    panel(calls[k][0] + " · Text message", story.trust[k] <= 0 ? "Please don’t call again tonight." : calls[k][2], [["Put the phone away", () => {
      story.phone = null;
      persist();
    }]]);
  }
  function sleep() {
    panel(dayNames[story.day] + " night", [
      "", "New job, new flat, someone small asleep on my feet. It could be worse.",
      "The rent’s seventy. I do the sum again. It comes out the same.",
      "I leave the hall light on. Just tonight.",
      "I lie there and listen to a street with nobody in it.",
      "I check the latch. I check it again.",
    ][story.day] || "", [["Sleep", nextDay], ["Stay up a while", () => {}]]);
  }

  // -------------------------------------------------------------- In the street
  let strayed = false;
  function townSetup() {
    strayed = false;
    const at = story.from === "work" ? { x: 52.6, z: -20.4, yaw: PI } : { x: -5.1, z: 15, yaw: PI / 2 };
    Object.assign(p, at, { dir: at.yaw });
    glimpseState = null;
    if (story.day === 1 && !done("hello")) {
      mark("hello");
      say("Third Street. Half an hour early. I could look around.", 7);
      showDay();
    } else say(["", "", "Everybody’s on their way somewhere.", "It’s colder. People are walking faster.", "Two new posters since yesterday.", "Saturday. It ought to be busier than this.", "Listen to that. Nothing."][story.day], 5);
  }
  // Someone who is in a particular place tonight because the story needs them there.
  function pin(i) {
    const d = story?.day;
    if (!story || !on() || story.room !== "town") return null;
    if (d === 2 && i === NELL) return { do: "sit", ...benches[0] };
    if (d === 3 && i === OREN) return { do: "smoke", x: 27.9, z: -16.2, dir: -PI / 2 };
    if (d === 3 && i === IVO) return { do: "browse", x: 27.7, z: 12.9, dir: PI / 2 };
    if (d === 4 && i === BEA) return { do: "stand", x: -5.9, z: -2.3, dir: PI / 2 };
    if (d === 5 && i === NELL && !noted("escort") && !done("noescort")) return { do: "stand", x: -4.9, z: 17.4, dir: 0 };
    return null;
  }
  function eventGoals() {
    const list = [], d = story.day;
    const person_ = (i, id, act) => {
      const a = strollers.find((o) => o.i === 60 + i && o.on);
      if (a && !done(id) && !a.follow) list.push({ label: story.met[i] ? locals[i].name : "Someone", action: "Talk", x: a.x, z: a.z, y: 2.3, r: 2, extra: true, big: true, act: () => { a.dir = angle(a, p); p.dir = angle(p, a); act(a); } });
    };
    const thing = (id, label, action, x, z, y, act) => !done(id) && list.push({ label, action, x, z, y, r: 1.7, extra: true, big: true, act });
    if (d === 2) person_(NELL, "nell2", nell2);
    if (d === 3) {
      person_(OREN, "oren3", oren3);
      person_(IVO, "ivo3", ivo3);
    }
    if (d === 4) {
      person_(BEA, "bea4", bea4);
      thing("posters", "Poster", "Read", 28.0, -8.6, 2.2, poster);
      thing("phonebox", "Ringing", "Answer", -5.2, -0.8, 2.4, phonebox);
    }
    if (d === 5) person_(NELL, "nell5", nell5);
    if (d === 6) thing("coat", "Red coat", "Look", 53.5, -11, 1.2, redcoat);
    return list;
  }
  function townGoals() {
    const list = [], going = strollers.find((a) => a.follow);
    if (going) {
      list.push({ label: "Cathedral", action: "Say goodnight", x: 0.6, z: 26.5, y: 2.2, r: 2.2, act: () => escorted(going) });
    } else list.push({ label: jobIndex() ? jobs[jobIndex()].clock : "Work", action: "Start shift", x: 54.0, z: -21, y: 2.8, r: 1.6, act: () => {
      story.served = [];
      room("bar");
    } });
    list.push(...eventGoals());
    const clue=whistle.goal();
    if(clue && dist(p,clue)<10)list.push(clue);
    for (const [k, o] of Object.entries(storefronts)) {
      // An empty bowl at home points you to the paw sign from anywhere.
      if (dist(p, o.door) > 7.5 && !(k === "pets" && needsFood())) continue;
      list.push({ label: o.short, action: shut(k) ? "Closed" : "Enter", x: o.door.x, z: o.door.z, y: k === "pets" ? 1.9 : 2.6, r: 1.25, extra: true, act: () => (shut(k) ? say(shutWords[k], 4) : enterShop(k)) });
    }
    // Your own door only offers itself once you have been somewhere.
    if (dist(p, home) > 5) strayed = true;
    if (story.pet && strayed && dist(p, home) < 7) list.push({ label: "Home", action: "Go in", x: home.x, z: home.z, y: 2.4, r: 1.3, extra: true, act: () => room("flat") });
    list.push(...crowdGoals().filter((o) => !list.some((e) => e.big && dist(e, o) < 0.6)));
    // Things worth stopping for only show their name when they are close, or on the map.
    return [list.filter((o) => !o.big || dist(p, o) < 13), going ? "Walk Nell to the cathedral" : needsFood() ? goods[petFoodFor()].name + " for " + story.name + " · Pet shop, Friday Street" : "Work’s on Third Street · No hurry"];
  }
  const needsFood = () => !!story.pet && !story.fed && !wallet.petFood();
  const shut = (k) => story.day === 6 && (k === "thrift" || k === "hair");
  const shutWords = { thrift: "“Back in 5 mins,” says the card. The card looks a day old.", hair: "Lights on, door locked. Three cups on the counter, still full." };
  function nell2() {
    panel(story.met[0] ? "Nell" : "Woman on the bench", "She’s got a book open and isn’t reading it. “Do you ever sit somewhere just so that you’re not anywhere else yet?”", [
      ["All the time.", () => nellBench("“Right? Ten minutes of nobody needing you.” She budges up. There’s a white candle sticking out of her bag. She sees me see it, and shoves it further down.")],
      ["What’s the book?", () => nellBench("“It’s about bees. A queen can live for years, and the workers get six weeks. I’m trying not to take it personally.”")],
    ]);
  }
  function nellBench(words) {
    story.close ??= [1, 1, 1, 1];
    story.close[0]++;
    mark("nell2");
    panel("Nell", words, [["See you at work", () => {}]]);
  }
  function oren3(a) {
    panel("Oren", "“This is embarrassing, so I’ll do it fast. I’m twenty short till payday. I’m not asking. I’m just saying it out loud near you.”", [
      ...(wallet.cash >= 20 ? [["Lend him £20", () => {
        wallet.pay(20);
        note("lentoren");
        warmer(1, 2);
        after("“Saturday. On my life. On my mother’s life, she won’t mind.” He puts it in his shoe.");
      }]] : []),
      ...(wallet.cash >= 6 ? [["Buy him noodles · £6", () => {
        wallet.pay(6);
        note("noodles");
        warmer(1, 1);
        after("He eats standing up, very fast, like someone might want the bowl back. “I’ve had worse Thursdays,” he says.");
      }]] : []),
      ["I can’t. Sorry.", () => {
        note("refusedoren");
        after("“No, no. Course not. Forget it.” He laughs. He’s good at laughing.");
      }],
    ]);
    function after(words) {
      mark("oren3");
      panel("Oren", words, [["Mind how you go", () => {}]]);
    }
  }
  function warmer(i, n) {
    story.close ??= [1, 1, 1, 1];
    story.close[i] += n;
    story.trust[i] = Math.min(6, story.trust[i] + n);
  }
  function ivo3() {
    mark("ivo3");
    panel("Ivo", "He’s looking in the pawnshop window with his hat in his hands. “Third shelf. The record. No, don’t look too hard, he’ll put the price up.”", [
      ["Which one is it?", () => {
        note("record");
        panel("Ivo", "“‘Quay Lights.’ That’s my wife’s handwriting on it. I only came to check it was still there. It’s a funny thing, to visit a record.”", [["It might still be there tomorrow", () => {}]]);
      }],
      ["Leave him to it", () => {}],
    ]);
  }
  function bea4() {
    panel("Bea", "“You. You’ve got young knees. My sister’s door, just there. I’ve written it, I’ve sealed it, and I can’t seem to do the last six feet.”", [
      ["Post it for her", () => sister("letterpost", "The flap snaps. Behind the glass a shape stops moving. Bea is already pretending to look for her keys.")],
      ["Knock, and hand it over", () => sister("letterknock", "It takes a long time. Then the chain, and one eye, and it’s Bea’s eye exactly. She takes the letter. She looks past me at the woman by the wall. Nobody says anything. She doesn’t close the door.")],
      ["You should do it yourself", () => sister("letterself", "“Should I? Yes. That’s what I’d say, if I were you.” She doesn’t move.")],
    ]);
    function sister(id, words) {
      note(id);
      if (id !== "letterself") warmer(2, id === "letterknock" ? 2 : 1);
      mark("bea4");
      sound.tone(160, 80, 0.09, 0.2);
      panel("Next door", words, [["Go on to work", () => {}]]);
    }
  }
  function poster() {
    mark("posters");
    panel("Missing", "CALEB MOSS, 26. Last seen Sunday, walking home from a late shift. Someone has added in pen: he never cuts through the park.\n" + (noted("morgan") ? "Under it, still wet with paste: MORGAN REILLY. Red coat." : "Under it, still wet with paste: a girl in a red coat."), [["Late shift. Walking home.", () => {
      story.sanity = Math.max(0, story.sanity - 4);
      persist();
    }]]);
  }
  function phonebox() {
    mark("phonebox");
    sound.tone(820, 820, 0.1, 0.06);
    panel("The phone box", "No voice. A long way behind the quiet there’s a sound I know from films. Iron on cobbles. Hooves. It gets closer, and then it stops, as if it’s arrived.", [["Hang up", () => {
      story.sanity = Math.max(0, story.sanity - 5);
      sound.tone(180, 90, 0.1, 0.12);
      persist();
    }]]);
  }
  function nell5(a) {
    panel("Nell", "“Okay, don’t laugh. I’ve walked to the cathedral every night for two years, and tonight I got to the corner and my feet just said no.”", [
      ["Come on. I’ll walk with you.", () => {
        mark("nell5");
        a.follow = true;
        a.place = null;
        say("Nell falls in beside me. It’s not far, down past the end of the street.", 5);
      }],
      ["Skip it, just for tonight.", () => {
        mark("nell5");
        mark("noescort");
        panel("Nell", "“Yeah. He’d say the same.” She turns the candle over in her pocket. “He’d be wrong, though.”", [["See you, Nell", () => {
          a.place = null;
          a.state = "";
        }]]);
      }],
    ]);
  }
  function escorted(a) {
    a.follow = false;
    a.on = false;
    a.model.root.visible = false;
    castOverride = castOverride.filter((o) => o !== a);
    note("escort");
    warmer(0, 2);
    panel("Nell", "The candle takes on the third match. She says something to it, too quiet for me, and then, louder: “That’s Dad told about you.” Up in the bell tower something shifts its weight. “Pigeons,” says Nell. We both look at each other.", [["Pigeons", () => {
      sound.scrape();
      persist();
    }]]);
  }
  function redcoat() {
    mark("coat");
    panel("On the bench", "A red coat, folded the way you’d fold it for a guest. Keys in the pocket, and a bus ticket for last Wednesday. It’s been raining since Thursday. The coat is dry.", [
      ["Hand it in", () => {
        note("coathanded");
        panel("Red coat", "The constable at the kiosk writes “coat, red” and looks at the clock. “We’ve got nine of these,” he says. He doesn’t mean coats.", [["Go to work", () => {}]]);
      }],
      ["Leave it where it is", () => say("When I look back from the corner, the bench is empty.", 5)],
    ]);
  }

  // --------------------------------------------------- Somebody under a lamp
  let glimpseState = null, greyOut = null;
  function glimpse(dt) {
    const want = [0, 0, 1, 1, 0, 2, 1][story.day], seen = (story.glimpses ??= {})[story.day] || 0;
    if (story.room !== "town" || seen >= want) return;
    if (!glimpseState) {
      if (roomTime < 12 + seen * 45 || strollers.some((a) => a.follow)) return;
      // Far enough to be nobody. Lit enough to be somebody.
      const n = nodes.filter((o) => dist(o, p) > 13 && dist(o, p) < 20 && Math.abs(delta(angle(p, o), p.yaw)) < 0.45 && !roadway(o.x, o.z) && clear(p, o, 0.2, 1))
        .sort((a, b) => lightAt({ ...b, low: 0 }) - lightAt({ ...a, low: 0 }))[0];
      if (!n || lightAt({ ...n, low: 0 }) < 0.4 || strollers.some((a) => a.on && dist(a, n) < 2.5)) return;
      guestModels[GREY] ??= person(0, false, { ...defaultLook, ...guestLooks[GREY] });
      greyOut = { x: n.x, z: n.z, dir: angle(n, p), speed: 0, i: 9, model: guestModels[GREY] };
      greyOut.model.root.visible = true;
      castOverride.push(greyOut);
      glimpseState = { watched: 0, t: 0 };
    }
    const g = greyOut, s = glimpseState, d = dist(g, p), facing_ = Math.abs(delta(angle(p, g), p.yaw)) < 0.6 && clear(p, g, 0.02, 1.4);
    s.t += dt;
    g.speed = 0;
    if (!s.leave) {
      g.dir += clamp(delta(angle(g, p), g.dir), -dt * 2, dt * 2);
      if (facing_) s.watched += dt;
      if (s.watched > 2 && !s.said) {
        s.said = true;
        say(["", "", "A woman under the lamp. Waiting for a bus, probably. There’s no stop there.", "Her again. Same hat, different street.", "", "She isn’t waiting for a bus.", "She raises one hand. Like you would to a friend."][story.day], 5);
      }
      if (d < 10.5 || s.watched > 6.5 || s.t > 26) {
        s.leave = coverFrom(g) || nodes.find((o) => dist(o, g) < 9 && !clear(o, p, 0.02, 1)) || null;
        if (!s.leave) return gone();
      }
      return;
    }
    if (walk(g, s.leave, 2.1, dt) || !clear(p, g, 0.02, 1.4)) gone();
    function gone() {
      greyOut.model.root.visible = false;
      castOverride = castOverride.filter((o) => o !== greyOut);
      glimpseState = greyOut = null;
      story.glimpses[story.day] = seen + 1;
      if (story.day > 3) story.sanity = Math.max(0, story.sanity - 3);
    }
  }
  function clearGlimpse() {
    if (greyOut) greyOut.model.root.visible = false;
    glimpseState = greyOut = null;
    for (const l of failing) lightField.dim(l.lamp, 1);
    failing = [];
  }

  // The third night: each lamp gives out once you are past it.
  let failing = [];
  function lampsFail(dt) {
    if (story.room !== "walk" || story.day !== 3) return;
    if (failing.length < 5 && leftToWalk < 62 && leftToWalk > 12) {
      const back = lampPosts().find((l) => !failing.some((o) => o.lamp === l.lamp) && dist(l, p) > 6 && dist(l, p) < 10 && Math.abs(delta(angle(p, l), p.dir)) > 1.9);
      if (back && (!failing.length || roomTime - failing.at(-1).at > 5)) {
        failing.push({ lamp: back.lamp, at: roomTime });
        sound.tone(2400, 300, 0.12, 0.09, 0, "square");
        sound.puff(2600, 0.1, 0.12);
        if (failing.length === 2) say("That’s two. Both behind me.", 4);
        if (failing.length === 4) say("They only go out once I’ve passed.", 4);
      }
    }
    for (const o of failing) {
      const t = roomTime - o.at, k = 1 - Math.round(clamp(t / 1.6) * 12) / 12;
      if (k !== o.k) lightField.dim(o.lamp, (o.k = k));
    }
  }

  // ----------------------------------------------------------- After the shift
  function clockOut() {
    const d = story.day, slip = () => paySlip(() => {
      story.event = 0;
      story.from = "work";
      story.phase = "late";
      room("walk");
    });
    if (d === 4 || d === 5) return lateShift(slip);
    if (d === 6) return panel("The last hour", "Nobody’s in a hurry to leave. Oren’s wearing a paper hat. Bea is teaching Nell to waltz and Ivo is calling the steps from the wrong song.", [
      ["Stay for one more", () => {
        note("lastsong");
        for (let i = 0; i < 4; i++) story.trust[i] = Math.min(6, story.trust[i] + 1);
        story.sanity = Math.min(100, story.sanity + 12);
        for (const [n, hz] of [262, 330, 392, 523, 494, 392, 440, 349, 330].entries()) sound.tone(hz, hz, 0.42, 0.05, n * 0.24);
        panel("One more", "For three minutes I forget to listen for anything. I’d like to remember it was exactly this warm.", [["Then home", slip]]);
      }],
      ["Close up", slip],
    ]);
    slip();
  }

  // ------------------------------------------------- What the neighbours know
  const small = {
    [NELL]: ["“You’re early. Or I’m late. Let’s say you’re early.”", "“If my mum asks, I’m in a cab.”"],
    [OREN]: ["“Don’t look at me, I’m on a break. From what, I’ll let you know.”", "“Evening. I can smell the coffee from here. Tragic.”"],
    [BEA]: ["“Chin up, dear. No, higher. There.”", "“I’ve been measuring that awning by eye. It’s crooked.”"],
    [IVO]: ["“Listen. The tram wires. That’s an A flat.”", "“I was just going the long way round.”"],
    4: ["“I’m Tamsin. I’d shake hands, but you don’t know where these have been.”", "“Two more shifts, then the sea. I say that every week.”"],
    5: ["“Des. This is Biscuit’s street. I only hold the lead.”", "“Lock your door, will you? No reason. Habit.”"],
    6: ["“Priya. If you smell burning, it’s mine. If you smell bread, that’s also mine.”", "“You’re up when I’m up. Nobody’s up when I’m up.”"],
    7: ["“Cal. Number nine bus. If I’m walking, it’s broken down.”", "“Twelve seats full of nobody, tonight. Ghost bus.”"],
  };
  const late = {
    4: "“You didn’t hear this from me. Keep your windows shut.”", 5: "“Biscuit won’t go past the park gates. Eleven years, never been scared of a gate.”",
    6: "“Someone knocked at the bakery at four. Asked if she could come in. I said we’re closed. She said she’d wait.”", 7: "“Last run’s cancelled. Nobody told me why. Nobody told me anything.”",
  };
  function neighbor(i) {
    if (!(i in small)) return null;
    return (a) => {
      const scripted = eventGoals().find((o) => o.big && dist(o, a) < 0.6);
      if (scripted) return scripted.act();
      const n = (a.said = (a.said || 0) + 1);
      if (i > 3) (saveData.town?.known || town().known).includes(townsfolk[i].name) || town().known.push(townsfolk[i].name);
      speakUp(a, (story.day > 3 && late[i] && n === 1 ? late[i] : small[i][(n + story.day) % 2]).replace(/^“|”$/g, ""), 4);
    };
  }
  const keepers = {
    "2late": "Pet food? Hettie’s, two doors from yours, under the big paw. I stopped keeping tins. A lady kept buying them, and she doesn’t have a dog.",
    "2pets": "People buy more dogs when they’re nervous. I’ve sold nine leads since Sunday.",
    "4pets": "Three customers say their animals won’t go near a window. I said, well, don’t make them.",
    "5pets": "Someone’s left a dog tied outside. Nice collar. I’ve rung the number on it. It just rings.",
    "3late": "Oren was in. Counted out a sandwich in five-pence pieces. I told him the till was broken, and it came free. Tills break.",
    "4late": "I’ve put a bell on the back door. It rang at four this morning. Door was shut.",
    "5late": "Sold out of candles. Sold out of torches. Nobody will say what for.",
    "6late": "I’m closing at ten tonight. First time in thirty years. Uncle’s going to rise from his chair.",
    "3thrift": "A lady in grey came and stood at the coats. Never touched one. She said she remembered when that one was new.",
    "5thrift": "I had a red coat brought in, and then I didn’t have it. Did I sell it? I’d remember.",
    "3hair": "That Ivo walks past at ten every night, humming. You could set a clock by that man’s sorrow.",
    "4hair": "Folasade says two of the altos didn’t come. She’s furious. I told her, be furious later. Go and knock.",
    "5hair": "I’m doing my last head at eight now. Everybody wants to be indoors.",
    "2pawn": "The record? “Quay Lights.” I’ve priced it so that nobody will buy it. Almost nobody.",
    "4pawn": "I’d have a look at your change tonight. Old brass turns up. Don’t spend it. And don’t keep it.",
    "5pawn": "If a customer pays you in fares, you’ve been hired. My grandfather used to say that. He’d never say for what.",
    "4tailor": "Black thread, she wanted. For a coat I know my great-grandmother cut. The stitching was ours. I’d swear to it.",
    "6tailor": "Stand still. You’ve lost weight since Tuesday. Or it’s the light. Let us say it’s the light.",
  };
  function keeperLine(kind) {
    const id = story.day + kind;
    if (!on() || !keepers[id] || done("k" + id)) return null;
    mark("k" + id);
    if (id === "2pawn" || id === "3pawn") note("record");
    return keepers[id];
  }
  // Who is behind a counter tonight and so not on the pavement.
  const busy = (i) => {
    if (!story || !on()) return false;
    return i < 4 && story.room === "walk" ? true : false;
  };
  function tick(dt) {
    if (!on()) return;
    glimpse(dt);
    lampsFail(dt);
  }
  return { begin, adopt, again, nextDay, wake, flatGoals, townSetup, townGoals, eventGoals, clockOut, tick, clearGlimpse, pin, neighbor, keeperLine, quiet, still, busy, on, shut, done };
})();
function outsideGoals() {
  return daily.townGoals();
}
