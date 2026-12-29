// People open up slowly. First night: small talk, and one thing worth noticing.
// Later shifts: sit with someone, answer well, and they may tell you why.
// Each reply is [what I say, what they say, how much warmer it leaves them].
const talks = [
  {
    // Nell walks home past the cathedral and lets her mother think it's a cab.
    first: [
      "Is it always this dead on a Tuesday, or did I pick the one quiet bar in town?",
      [
        ["Quiet’s the best part.", "Careful. I’ll start coming every night.", 1],
        ["You should’ve seen Friday.", "Friday I was asleep by nine. Wild, I know.", 1],
        ["Just the drink?", "Just the drink.", 0],
      ],
    ],
    notice: "Candle wax on her sleeve. She sees me see it.",
    second: [
      "Mum again. “Are you in the cab yet?” I’m literally still sitting here.",
      [
        ["There’s no cab, is there?", "It’s a nice walk! Don’t give me that look.", 1],
        ["I never heard a thing.", "See, this is why I like you.", 1],
        ["You should listen to her.", "Wow. Okay, Mum.", -1],
      ],
    ],
    third: [
      "I light a candle for my dad on the way home. That’s it. That’s the big mystery. Don’t make it weird.",
      [
        ["Tell me about him.", "He’d have hated this place. He’d have come every night.", 1],
        ["Not weird at all.", "Good. Because I’d have had to find a new bar.", 1],
      ],
    ],
  },
  {
    // Oren is sleeping at the print shop until payday.
    first: [
      "This is the worst coffee in the city. Don’t change a thing.",
      [
        ["House recipe.", "Take it to your grave.", 1],
        ["Long day?", "They’re all long. Some of them pay.", 1],
        ["You could order something else.", "I could.", 0],
      ],
    ],
    notice: "There’s a toothbrush in his jacket pocket.",
    second: [
      "You know the big presses tick when they cool down? All night. Like something walking.",
      [
        ["You’re there all night?", "Did I say that? I didn’t say that.", 1],
        ["You get used to noises.", "Yeah. You do, actually.", 1],
        ["Creepy.", "Only if you think about it.", 0],
      ],
    ],
    third: [
      "Rent went up. I’ve got a mattress behind the big press. It’s temporary, so you can stop making that face.",
      [
        ["Coffee’s on me till payday.", "The bad coffee? That’s a threat.", 1],
        ["I wasn’t making a face.", "You were. It’s all right. Thanks for not saying it.", 1],
      ],
    ],
  },
  {
    // Bea writes every week to the sister next door.
    first: [
      "No ice, dear. Ice is how they cheat you.",
      [
        ["Wouldn’t dream of it.", "Smart. You’ll go far. Not here, but far.", 1],
        ["You sound like you’ve done this before.", "I’ve been cheated by better bars than this.", 1],
        ["It comes with ice.", "Not mine, it doesn’t.", 0],
      ],
    ],
    notice: "An envelope in her bag. A name on it, but no stamp.",
    second: [
      "Have you got family, dear? Do you talk to them?",
      [
        ["Not as much as I should.", "Nobody does. Then it’s nine years and it’s awkward.", 1],
        ["Who’s the letter for?", "Nosy! Good. I like nosy.", 1],
        ["That’s a bit personal.", "Quite right. Forget I asked.", -1],
      ],
    ],
    third: [
      "My sister. I put a letter through her door every Friday. Never had one back. She lives next door, if you can believe it.",
      [
        ["Maybe knock this time.", "And say what? No, don’t answer that.", 1],
        ["I bet she keeps them.", "Oh. I hadn’t thought of that.", 1],
      ],
    ],
  },
  {
    // Ivo takes the long way home to hear the florist's radio.
    first: [
      "Do you take requests? Something with a trumpet in it.",
      [
        ["I’ll see what I can find.", "No rush. I’ve got nowhere to be.", 1],
        ["You play?", "Badly. Loudly. Not for a while now.", 1],
        ["The piano’s all we’ve got.", "Piano’s fine.", 0],
      ],
    ],
    notice: "He keeps his coat on the next stool, like he’s saving it.",
    second: [
      "That florist on the square leaves his radio on all night. Good stations, too.",
      [
        ["You stop and listen?", "I might go the long way round. Now and then.", 1],
        ["Who for? The flowers?", "Ha! They’ve got better taste than most.", 1],
        ["Waste of electricity.", "Mm. I suppose it is.", -1],
      ],
    ],
    third: [
      "My wife danced in the kitchen. Radio on, dinner burning. So I stand outside a flower shop like an idiot.",
      [
        ["Stay for one more song.", "One more. Then I’ll get out of your hair.", 1],
        ["That’s not idiotic.", "No. No, I don’t think it is either.", 1],
      ],
    ],
  },
];
function warmth() {
  // Older saves and chapter select begin on friendly terms.
  story.close ??= [1, 1, 1, 1];
  story.heard ??= [1, 1, 1, 1];
  return story.close;
}
function exchange(i, [line, replies], after) {
  panel(
    locals[i].name,
    line,
    replies.map(([mine, theirs, warm]) => [
      mine,
      () => {
        warmth()[i] = Math.max(0, warmth()[i] + warm);
        persist();
        panel(locals[i].name, theirs, [["Continue", after]]);
      },
    ]),
  );
}
function firstTalk(i, done) {
  if (story.ch===4.5) return humanity.talk(i,done);
  if (!story.close) {
    story.close = [0, 0, 0, 0];
    story.heard = [0, 0, 0, 0];
  }
  exchange(i, jobTalk[jobIndex()]?.[i] || talks[i].first, () => {
    story.heard[i] = 1;
    done();
    say(talks[i].notice, 5);
  });
}
// One quiet hour, one person. Spending both on the same regular earns the truth.
function lateShift(done) {
  panel(
    "The last hour",
    jobIndex()
      ? "The bar’s still open after work. I could keep someone company."
      : "It’s slow. I could lean on the bar and keep someone company.",
    locals
      .slice(0, 4)
      .map((o, i) => [o.name, () => sitWith(i, done)])
      .concat([[jobIndex() ? "Drink alone" : "Wipe down tables", done]]),
    true,
  );
}
function sitWith(i, done) {
  const close = warmth()[i],
    name = locals[i].name;
  if (story.trust[i] <= 0) {
    panel(name, "Not tonight. You’ve got me checking my own locks.", [
      ["Leave it", done],
    ]);
    return;
  }
  if (!close) {
    panel(name, "Same again, thanks.", [["Pour it and go", done]]);
    return;
  }
  const deep = story.heard[i] >= 2 && close >= 2;
  exchange(i, deep ? talks[i].third : talks[i].second, () => {
    story.heard[i] = Math.max(story.heard[i], deep ? 3 : 2);
    persist();
    done();
  });
}
