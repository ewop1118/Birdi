// Five ways to know this town. The job changes the workplace, the touch game,
// the small talk, and what you are good at once you start hunting.
let nextJob = null;
const jobs = [
  {
    name: "Bartender",
    pitch: "Hears everything. Regulars are slower to fear you.",
    brief: "regulars trust you",
    verb: "Serve",
    task: "Serve the regulars",
    clock: "Last call",
  },
  {
    name: "Taxi driver",
    pitch: "Knows every street. You walk and run faster.",
    brief: "you know every shortcut",
    verb: "Take fare",
    task: "Book the last fares",
    clock: "Cab office",
  },
  {
    name: "Mail carrier",
    pitch: "Knows everyone’s rounds. You spot people from farther away.",
    brief: "you know their rounds",
    verb: "Sort",
    task: "Sort their mail",
    clock: "Late sort",
  },
  {
    name: "Butcher",
    pitch: "Bloodstains are normal. You start less hungry, and evidence worries people less.",
    brief: "nobody questions the blood",
    verb: "Cut",
    task: "Fill the last orders",
    clock: "Closing up",
  },
  {
    name: "Night guard",
    pitch: "Knows how patrols think. Hunters come later and give up sooner.",
    brief: "you know how they search",
    verb: "Check",
    task: "Sign them out",
    clock: "Night desk",
  },
];
function jobIndex() {
  return clamp((story || saveData).job || 0, 0, jobs.length - 1);
}
function hasPerk(n) {
  return mode === "play" && jobIndex() === n;
}
function chooseJob() {
  panel(
    "What do you do for a living?",
    "It shapes who you meet, and later, how you hunt.",
    jobs.map((j, i) => [
      j.name + "\n" + j.pitch,
      () => {
        nextJob = i;
        launch(1);
      },
    ]),
    true,
  );
  $("overlay").classList.add("jobs");
}
// Something to say while your hands are busy.
const chatter = [
  ["“You’re new. Or I’m old.”", "“Take your time. I’m avoiding my phone.”"],
  ["“Don’t rush. I’ve got nowhere to be till six.”", "“You ever sleep? No? Good. Me neither.”"],
  ["“Steady hands. I like that.”", "“My knees say rain.”"],
  ["“Hear that? No? Quiet street tonight.”", "“You hum when you work. Did you know that?”"],
];
const remark = (i) => locals[i].name + ": " + chatter[i][Math.random() < 0.5 ? 0 : 1];
function workWith(i) {
  [servePour, serveFare, serveMail, serveCut, serveWatch][jobIndex()](i, () => {
    dismiss();
    sound.tone(740, 570, 0.18, 0.07);
    firstTalk(i, () => {
      story.served[i] = story.met[i] = true;
      persist();
    });
  });
}
const oops = () => sound.tone(190, 120, 0.2, 0.09, 0, "triangle");
const nice = () => sound.tone(520, 690, 0.12, 0.07);
function meterBar(at, wide) {
  const meter = document.createElement("div");
  meter.id = "liquid";
  meter.append(document.createElement("div"));
  meter.style.setProperty("--at", at * 100 + "%");
  meter.style.setProperty("--wide", wide * 100 + "%");
  $("extra").append(meter);
  return meter;
}
function servePour(i, done) {
  const o = locals[i],
    line = remark(i) + "\nTap Pour, then stop between the pale lines.";
  panel(o.name + " · " + o.order, line, [
    ["Pour", () => {}],
    ["Back", () => {}],
  ]);
  const at = 0.39 + 0.07 * i,
    meter = meterBar(at, 0.25),
    button = $("choices").firstChild;
  pour = { v: 0, i, bar: meter.firstChild, running: false };
  button.onclick = () => {
    if (!pour.running) {
      button.textContent = "Stop";
      pour.running = true;
      sound.tone(183, 288, 0.23, 0.08);
    } else if (pour.v < at || pour.v > at + 0.25) {
      pour.v = 0;
      pour.running = false;
      button.textContent = "Pour";
      oops();
      $("line").textContent = "Easy does it. Try another pour.";
    } else done();
  };
}
// Butcher: three cuts, each with a narrower mark.
function serveCut(i, done) {
  const orders = ["Two lamb chops", "Bones for soup", "Four slices, thin", "Sausages, a pound"];
  panel(locals[i].name + " · " + orders[i], remark(i) + "\nCut when the blade is over the mark. Three cuts.", [
    ["Cut", () => {}],
    ["Back", () => {}],
  ]);
  let cuts = 0,
    clock = 0,
    at = 0.4,
    wide = 0.26;
  const meter = meterBar(at, wide),
    button = $("choices").firstChild;
  meter.classList.add("blade");
  pour = {
    v: 0,
    tick(dt) {
      clock += dt * (1.5 + cuts * 0.45);
      this.v = 0.5 - 0.5 * cos(clock);
      meter.firstChild.style.width = this.v * 100 + "%";
    },
    get mark() {
      return at + wide / 2;
    },
  };
  button.onclick = () => {
    if (pour.v < at || pour.v > at + wide) {
      oops();
      $("line").textContent = "Crooked. Line it up and go again.";
      return;
    }
    sound.puff(1300, 0.09, 0.4);
    sound.tone(130, 60, 0.1, 0.2);
    if (++cuts === 3) return done();
    wide -= 0.05;
    at = [0.62, 0.17][cuts - 1];
    meter.style.setProperty("--at", at * 100 + "%");
    meter.style.setProperty("--wide", wide * 100 + "%");
    $("line").textContent = cuts === 1 ? "Clean. Two more." : "One more.";
  };
}
// Mail: match three letters to their streets.
const streetNames = ["Candle Row", "Print Lane", "Friday Street", "Florist Square"];
function serveMail(i, done) {
  let sorted = 0,
    now = i;
  const text = () => 2 + ((sorted * 13 + i * 7) % 60) + " " + streetNames[now];
  panel(locals[i].name + " · Collecting mail", remark(i) + "\nPut three letters in the right slots.", [
    ...streetNames.map((s) => [s, () => {}]),
  ]);
  const letter = document.createElement("div");
  letter.id = "letter";
  letter.textContent = text();
  $("extra").append(letter);
  pour = { tick() {}, get mark() { return now; } };
  [...$("choices").children].forEach((b, k) => {
    b.onclick = () => {
      if (k !== now) {
        oops();
        letter.classList.remove("wrong");
        void letter.offsetWidth;
        letter.classList.add("wrong");
        return;
      }
      sound.puff(2100, 0.06, 0.2);
      if (++sorted === 3) return done();
      now = (now + 1 + ((sorted + i) % 3)) % 4;
      letter.textContent = text();
    };
  });
}
// Taxi: hear the route once, then drive it from memory.
function serveFare(i, done) {
  const turns = ["Left", "Straight", "Right"],
    where = ["Cathedral Steps", "the bus depot", "Friday Street", "the florist’s"][i],
    way = [[0, 1, 2], [2, 2, 0], [1, 0, 0], [2, 0, 1]][i];
  let step = -1,
    wait = 0;
  panel(locals[i].name + " · To " + where, "", turns.map((t) => [t, () => {}]));
  const buttons = [...$("choices").children];
  const show_ = () => {
    step = -1;
    wait = 2.6;
    $("line").textContent = remark(i) + "\nRemember the way: " + way.map((t) => turns[t].toLowerCase()).join(", ") + ".";
    buttons.forEach((b) => (b.disabled = true));
  };
  show_();
  pour = {
    tick(dt) {
      if (step >= 0) return;
      wait -= dt;
      if (wait > 0) return;
      step = 0;
      buttons.forEach((b) => (b.disabled = false));
      $("line").textContent = "Drive it from memory. First turn?";
    },
    get mark() {
      return step < 0 ? -1 : way[step];
    },
  };
  buttons.forEach((b, k) => {
    b.onclick = () => {
      if (step < 0) return;
      if (k !== way[step]) {
        oops();
        show_();
        return;
      }
      nice();
      if (++step === 3) return done();
      $("line").textContent = step === 1 ? "Good. Next turn?" : "And the last one?";
    };
  });
}
// Night guard: find the person on camera. One of these nights it isn't a person.
function drawCamera(canvas, seed, who) {
  const g = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  g.fillStyle = "#1c3038";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#294550";
  g.fillRect(0, h * 0.62, w, h);
  for (let k = 0; k < 5; k++) {
    g.fillStyle = k % 2 ? "#15242b" : "#1a2b33";
    g.fillRect(((k * 37 + seed * 23) % 100) * w * 0.01, h * 0.1, w * 0.17, h * 0.55);
  }
  g.fillStyle = "#7fa3a5";
  const lx = w * (0.15 + ((seed * 0.37) % 0.7));
  g.fillRect(lx, h * 0.2, 2, h * 0.45);
  g.fillRect(lx - 3, h * 0.16, 8, 4);
  if (who) {
    const x = w * (0.3 + ((seed * 0.29) % 0.42)),
      tall = who === "it" ? 1.42 : 1;
    const foot = h * 0.86,
      top = foot - 30 * tall;
    g.fillStyle = "#060b0e";
    g.beginPath();
    g.ellipse(x, top + 4, 3.2, 4.4, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(x - 2, top + 7);
    g.lineTo(x - 6.5, top + 11);
    g.lineTo(x - 5, foot);
    g.lineTo(x + 5, foot);
    g.lineTo(x + 6.5, top + 11);
    g.lineTo(x + 2, top + 7);
    g.fill();
    if (who === "it") {
      g.strokeStyle = "#060b0e";
      g.lineWidth = 1.6;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + 5 * s, top + 11);
        g.lineTo(x + 10 * s, top + 23);
        g.lineTo(x + 9 * s, top + 33);
        g.stroke();
      }
      g.fillStyle = "#ff3a30";
      g.fillRect(x - 2.2, top + 3, 1.4, 1.4);
      g.fillRect(x + 0.8, top + 3, 1.4, 1.4);
    }
  }
  g.fillStyle = "#ffffff12";
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}
function serveWatch(i, done) {
  let found = 0,
    spot = 0,
    strange = false;
  panel(locals[i].name + " · Signing out", remark(i) + "\nFind the person on camera. Two sightings.", [["Back", () => {}]]);
  const wall = document.createElement("div");
  wall.id = "cameras";
  $("extra").append(wall);
  const deal = () => {
    spot = (i * 3 + found * 4 + 1) % 6;
    strange = found === 1 && story.served.filter(Boolean).length === 3;
    wall.replaceChildren(
      ...Array.from({ length: 6 }, (_, k) => {
        const b = document.createElement("button"),
          c = document.createElement("canvas");
        c.width = 88;
        c.height = 52;
        drawCamera(c, k * 5 + i * 3 + found * 11, k === spot ? (strange ? "it" : "person") : "");
        b.setAttribute("aria-label", "Camera " + (k + 1));
        b.append(c);
        b.onclick = () => pick(k, c);
        return b;
      }),
    );
  };
  let leaving = 0;
  const pick = (k, c) => {
    if (leaving) return;
    if (k !== spot) return oops();
    nice();
    if (strange) {
      drawCamera(c, 3, "");
      sound.scrape();
      $("line").textContent = "It looked straight at the camera. Now it’s gone.";
      leaving = 1.7;
      return;
    }
    if (++found === 2) return done();
    $("line").textContent = "That’s one. Again.";
    deal();
  };
  deal();
  pour = {
    tick(dt) {
      if (leaving && (leaving -= dt) <= 0) {
        leaving = 0;
        this.tick = () => {};
        done();
      }
    },
    get mark() {
      return leaving ? -1 : spot;
    },
  };
}
// First words in the other four jobs. The bar's are in talk.js.
const jobTalk = {
  1: [
    ["Just to the cathedral. Is that too short a trip? People get weird about short trips.", [["Short is good. I’m tired.", "Ha. An honest driver. I should buy a ticket.", 1], ["Any trip’s a trip.", "See, that’s what I told the last one.", 1], ["Minimum fare applies.", "Of course it does.", 0]]],
    ["You take the bridge? I’ll walk if you take the bridge.", [["Never the bridge.", "Good man. Good. Whatever you are.", 1], ["What’s wrong with the bridge?", "Nothing. If you like sitting still.", 1], ["I take what’s fastest.", "That’s what they all say. On the bridge.", 0]]],
    ["Your meter’s fast, dear. They’re all fast. I count along.", [["What are you getting?", "Forty pence under. I’ll allow it.", 1], ["I’ll turn it off, then.", "Don’t you dare. I like to win fairly.", 1], ["It’s calibrated.", "So is my sister.", 0]]],
    ["Does the radio work? The proper one, with music.", [["What would you like?", "Something with a trumpet in it.", 1], ["Only just.", "That’s the best kind. Bit of crackle.", 1], ["Just the dispatcher.", "Ah. Well. She’s got a nice voice.", 0]]],
  ],
  2: [
    ["Anything for me that isn’t a bill? You can lie.", [["A postcard from a prince.", "Finally. He took his time.", 1], ["Two bills and a menu.", "Ooh. What’s on the menu?", 1], ["Two bills.", "Brutal.", 0]]],
    ["If anything comes to my old address, could you hold it here?", [["No trouble at all.", "You’re a lifesaver. Don’t ask.", 1], ["You’ve moved?", "I’m between places. It’s a phase.", 1], ["There’s a form for that.", "There’s always a form.", 0]]],
    ["You people bend everything. I can hear you bending it.", [["I’ll carry yours flat.", "We’ll see. I check the corners.", 1], ["What gave us away?", "Thirty years of bent birthday cards.", 1], ["It says “do not bend.”", "And yet.", 0]]],
    ["I got a record in the post once. Not a scratch. Was that you?", [["I’d like to think so.", "Then thank you. It’s a good one.", 1], ["What was on it?", "Trumpets, mostly. You’d hate it.", 1], ["Before my time.", "Most things are, these days.", 0]]],
  ],
  3: [
    ["I’m cooking for one, so don’t judge the order.", [["Best way to cook. No critics.", "Except me. I’m a terrible critic.", 1], ["What are you making?", "A mess, usually.", 1], ["Will that be all?", "That’ll be all.", 0]]],
    ["What’s the cheapest thing you’ve got that still counts as dinner?", [["Bones. Soup lasts a week.", "A week of soup. You’ve changed my life.", 1], ["These would go to waste.", "Would they? Then I’m doing you a favor.", 1], ["Prices are on the board.", "Yeah. I saw the board.", 0]]],
    ["Thinner than that, dear. I want to read through it.", [["How’s this?", "I can make out the headlines. Lovely.", 1], ["You’ve done this before.", "I was married to a butcher. He was thicker.", 1], ["That’s as thin as it goes.", "It isn’t, but all right.", 0]]],
    ["I always buy too much. Can’t get the hang of the amounts.", [["I’ll wrap half for the freezer.", "That’s kind. That’s a good idea.", 1], ["Cooking for company?", "Not lately, no.", 1], ["No refunds on meat.", "No, no. Of course.", 0]]],
  ],
  4: [
    ["Do I sign out, or do you just watch me leave?", [["Bit of both.", "Creepy! Honest, though.", 1], ["Sign here. I’ll look away.", "Professional. I like it.", 1], ["Sign there.", "Signing there.", 0]]],
    ["Those cameras cover the back door? Just curious.", [["Mostly the bins.", "Good. The bins need watching.", 1], ["Why, should they?", "No! No. Just curious.", 1], ["I can’t discuss that.", "Fair. Forget I asked.", 0]]],
    ["You’ve been asleep, dear. It’s on your face.", [["Resting my eyes.", "My husband rested his for forty years.", 1], ["Don’t tell anyone.", "Who would I tell? You’re the guard.", 1], ["I’m on duty.", "Mm. So I see.", 0]]],
    ["Long night in here on your own. Do they let you have music?", [["Only if I keep it low.", "Low’s fine. Low’s when you really hear it.", 1], ["I sing to the monitors.", "And do they clap?", 1], ["Not allowed.", "That’s a crime. You should arrest someone.", 0]]],
  ],
};
