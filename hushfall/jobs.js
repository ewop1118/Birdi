// Five ways to know this town. The job changes the workplace, the work itself
// (work.js), the small talk, and what you are good at once you start hunting.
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
    verb: "Take keys",
    pick: "Cab keys",
    task: "Drive the last fares",
    clock: "Cab office",
  },
  {
    name: "Mail carrier",
    pitch: "Knows everyone’s rounds. You spot people from farther away.",
    brief: "you know their rounds",
    verb: "Take bag",
    pick: "Mail bag",
    task: "Deliver the last letters",
    clock: "Mail depot",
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
    verb: "Take torch",
    pick: "Torch and keys",
    task: "Walk the last round",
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
function workWith(i, ready = false) {
  const serve = ready ? (index, done) => done() : [workBar, null, null, workButcher, null][jobIndex()];
  serve(i, () => {
    serveTalk(i, () => {
      story.served[i] = true;
      if (who(i) < 4) story.met[i] = true;
      persist();
    });
  });
}
const oops = () => {
  if (story && bench) story.slips = (story.slips || 0) + 1;
  sound.tone(190, 120, 0.2, 0.09, 0, "triangle");
};
const nice = () => sound.tone(520, 690, 0.12, 0.07);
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
