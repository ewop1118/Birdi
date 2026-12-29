// Keep the legacy Hunt checkpoint at 4.
chapters.splice(3, 0, { n: 3.5, name: "First Hunger", start: "hunger" });
// Four nights between the bite and the first hunt. A rat, a bird, a deer, and
// then somebody with a name. Each ends at home, and each day there is a town
// full of people who want to know why you look like that.
const firstHunger = (() => {
  const nights = [
    null,
    { day: "Before dawn", line: "It was Monday. I think it still is", ache: 92 },
    { day: "Monday", line: "Something like flu", ache: 74 },
    { day: "Tuesday", line: "The bird lasted until four in the afternoon", ache: 86 },
    { day: "Wednesday", line: "It should have lasted", ache: 62 },
  ];
  // Hunger it takes away, how long it takes to drink, how long it stays spooked.
  const prey = [
    { name: "Rat", ease: 46, drink: 3.2, panic: 2.4 },
    { name: "Pigeon", ease: 34, drink: 2.8, panic: 2.6 },
    { name: "Deer", ease: 58, drink: 6.5, panic: 4.2 },
  ];
  // Where each one feeds. The bird has three streets of ledges to choose from.
  const drains = [[11, 6], [11, 3], [11, 8]];
  const perches = [[[16, 0], [18.2, 0.8], [14, -0.4]], [[40.2, -9], [38.4, -9.2], [41.2, -8.6]], [[-4.6, 7.4], [-4.9, 5.2], [-4.5, 9.2]], [[27.6, 14.6], [27.4, 17], [27.9, 12.4]]];
  const rigs = [], burrow = new T.Group(), remains = new T.Group();
  const mark = { x: 0, z: 0, y: 1.2, r: 3.5, stop: 2.9, act: () => act() };
  let state = "", timer = 0, sip = 0, thought = 0, from = null, pulseAt = 0, painAt = 0, heardAt = -99, still = 0, nell = null;
  let beast = null, ripple = 0, stir = 0;

  const hn = () => story.hungerNight;
  const done = (id) => !!story.done?.[id];
  const note_ = (id) => {
    (story.done ??= {})[id] = 1;
    persist();
  };
  const kind = () => hn() - 1;

  // ------------------------------------------------------------- The animals
  function animalRig(parts) {
    const g = new T.Group();
    extraGroups.push(g);
    g.visible = false;
    rigs.push(Object.assign(parts, { g }));
    return g;
  }
  const joint = (parent, x, y, z) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  function build() {
    extraGroups.push(burrow, remains);
    burrow.visible = remains.visible = false;
    // The gap in the brickwork that the rat trusts.
    prop(burrow, "block", 12.1, 0.13, 6, 0.05, 0.27, 0.36, 0x080e11);
    prop(burrow, "block", 12.06, 0.3, 6, 0.1, 0.07, 0.5, 0x4b4038);
    for (const s of [-1, 1]) prop(burrow, "block", 12.06, 0.13, 6 + s * 0.23, 0.1, 0.27, 0.08, 0x4b4038);
    {
      const legs = [], tail = [], g = animalRig({ legs, tail }), r = rigs[0], fur = 0x6f5d54, pink = 0xc98d86;
      prop(g, "ball", 0, 0.1, 0.05, 0.17, 0.17, 0.32, fur);
      prop(g, "ball", 0, 0.09, 0.02, 0.15, 0.11, 0.28, 0x95857a);
      r.head = joint(g, 0, 0.12, -0.11);
      prop(r.head, "ball", 0, 0, -0.05, 0.11, 0.11, 0.17, fur);
      prop(r.head, "ball", 0, -0.02, -0.14, 0.055, 0.055, 0.1, 0x8d7468);
      prop(r.head, "ball", 0, -0.015, -0.19, 0.026, 0.024, 0.026, pink);
      for (const s of [-1, 1]) {
        prop(r.head, "ball", s * 0.045, 0.062, 0.0, 0.055, 0.07, 0.022, pink);
        prop(r.head, "ball", s * 0.042, 0.018, -0.09, 0.02, 0.022, 0.02, 0x15100f);
        for (const e of [-1, 1]) legs.push(prop(g, "limb", s * 0.06, 0.035, 0.05 + e * 0.1, 0.028, 0.07, 0.03, pink));
      }
      let t = joint(g, 0, 0.09, 0.19);
      for (let i = 0; i < 6; i++) {
        prop(t, "limb", 0, 0, 0.035, 0.026 - i * 0.003, 0.075, 0.026 - i * 0.003, pink).rotation.x = PI / 2;
        tail.push(t);
        t = joint(t, 0, 0, 0.068);
      }
      g.scale.setScalar(1.35);
    }
    {
      const legs = [], wings = [], g = animalRig({ legs, wings }), r = rigs[1], grey = 0x76828f;
      prop(g, "ball", 0, 0.17, 0.01, 0.17, 0.18, 0.3, grey);
      prop(g, "ball", 0, 0.16, -0.06, 0.15, 0.16, 0.17, 0x86727f);
      for (let i = -1; i < 2; i++) prop(g, "block", i * 0.035, 0.17, 0.21, 0.05, 0.02, 0.18, i ? 0x5d6873 : 0x4a545f).rotation.set(-0.16, i * 0.16, 0);
      r.head = joint(g, 0, 0.27, -0.1);
      prop(g, "limb", 0, 0.24, -0.09, 0.09, 0.12, 0.09, 0x3f7a6b).rotation.x = -0.25;
      prop(r.head, "ball", 0, 0.03, -0.01, 0.085, 0.09, 0.1, 0x55626f);
      prop(r.head, "ball", 0, 0.018, -0.075, 0.026, 0.026, 0.06, 0x2f2b2a);
      prop(r.head, "ball", 0, 0.035, -0.052, 0.032, 0.024, 0.02, 0xd9d3c6);
      for (const s of [-1, 1]) {
        prop(r.head, "ball", s * 0.036, 0.04, -0.025, 0.018, 0.02, 0.02, 0xf08a3a);
        const w = joint(g, s * 0.07, 0.21, -0.03);
        prop(w, "ball", s * 0.03, -0.02, 0.05, 0.05, 0.12, 0.25, 0x8d99a5);
        prop(w, "block", s * 0.035, -0.03, 0.1, 0.02, 0.09, 0.05, 0x39424c);
        prop(w, "block", s * 0.035, -0.01, 0.16, 0.02, 0.06, 0.16, 0x59646f);
        wings.push(w);
        legs.push(prop(g, "limb", s * 0.035, 0.045, 0.01, 0.018, 0.09, 0.018, 0xc4635a));
        prop(g, "block", s * 0.035, 0.008, -0.02, 0.04, 0.012, 0.07, 0xc4635a);
      }
      g.scale.setScalar(1.25);
    }
    {
      const legs = [], ears = [], g = animalRig({ legs, ears }), r = rigs[2], coat = 0x9a6a44, pale = 0xd8bd95, dark = 0x4a3024;
      prop(g, "hips", 0, 1.0, -0.36, 0.42, 0.5, 0.52, coat);
      prop(g, "ball", 0, 1.0, 0.0, 0.44, 0.5, 0.96, coat);
      prop(g, "ball", 0, 0.87, 0.02, 0.36, 0.3, 0.82, pale);
      prop(g, "ball", 0, 1.03, 0.42, 0.44, 0.52, 0.5, tintOf(coat, 0.93));
      prop(g, "ball", 0, 1.03, 0.6, 0.27, 0.34, 0.2, pale);
      for (let i = 0; i < 12; i++) prop(g, "ball", (i % 2 ? 1 : -1) * (0.15 + 0.03 * sin(i)), 1.14 + 0.05 * sin(i * 2), -0.28 + i * 0.07, 0.045, 0.045, 0.05, pale);
      r.tail = joint(g, 0, 1.13, 0.66);
      prop(r.tail, "ball", 0, -0.09, 0.03, 0.09, 0.22, 0.06, coat);
      prop(r.tail, "ball", 0, -0.09, 0.055, 0.07, 0.19, 0.04, 0xf0e3cd);
      r.neck = joint(g, 0, 1.13, -0.5);
      prop(r.neck, "upper", 0, 0.24, -0.03, 0.24, 0.66, 0.29, coat);
      prop(r.neck, "ball", 0, 0.18, -0.13, 0.15, 0.42, 0.13, pale);
      r.head = joint(r.neck, 0, 0.55, -0.05);
      prop(r.head, "ball", 0, 0.03, -0.04, 0.19, 0.2, 0.26, coat);
      prop(r.head, "limb", 0, -0.02, -0.2, 0.11, 0.25, 0.12, tintOf(coat, 1.05)).rotation.x = PI / 2 - 0.16;
      prop(r.head, "ball", 0, -0.045, -0.33, 0.09, 0.075, 0.07, dark);
      prop(r.head, "ball", 0, -0.075, -0.2, 0.09, 0.05, 0.2, pale);
      for (const s of [-1, 1]) {
        prop(r.head, "ball", s * 0.088, 0.055, -0.1, 0.03, 0.045, 0.05, 0x17100d);
        prop(r.head, "ball", s * 0.1, 0.066, -0.108, 0.012, 0.014, 0.014, 0xf4ecd8);
        const ear = joint(r.head, s * 0.09, 0.11, 0.03);
        ear.rotation.z = -s * 0.85;
        prop(ear, "ball", 0, 0.1, 0, 0.085, 0.22, 0.04, coat);
        prop(ear, "ball", 0, 0.1, -0.016, 0.05, 0.16, 0.025, 0xcf9f86);
        ears.push(ear);
        // A young buck, two points a side.
        const horn = joint(r.head, s * 0.05, 0.13, 0.0);
        horn.rotation.set(0.35, 0, -s * 0.42);
        prop(horn, "limb", 0, 0.15, 0, 0.034, 0.32, 0.034, 0xc8b48c);
        prop(horn, "limb", 0, 0.2, -0.07, 0.024, 0.2, 0.024, 0xd9c8a2).rotation.x = -0.8;
        prop(horn, "limb", s * 0.04, 0.37, 0.03, 0.022, 0.2, 0.022, 0xd9c8a2).rotation.z = -s * 0.5;
        for (const e of [-1, 1]) {
          const hip = joint(g, s * 0.13, 0.88, e * 0.41);
          prop(hip, "thigh", 0, -0.17, 0, e > 0 ? 0.18 : 0.14, 0.42, e > 0 ? 0.25 : 0.17, coat);
          const knee = joint(hip, 0, -0.38, e > 0 ? 0.05 : 0);
          prop(knee, "limb", 0, -0.2, 0, 0.065, 0.44, 0.075, tintOf(coat, 0.8));
          prop(knee, "block", 0, -0.46, -0.015, 0.075, 0.09, 0.1, 0x231a17);
          legs.push([hip, knee, e]);
        }
      }
    }
    // What the deer is left under.
    for (let i = 0; i < 16; i++) prop(remains, "block", 0.7 * sin(i * 2.4) * (i % 3) / 2, 0.16 + 0.05 * (i % 4), 0.5 * cos(i * 2.4) * (i % 3) / 2, 0.16, 0.03, 0.75, [0x41583a, 0x35503a, 0x5c5a34][i % 3]).rotation.set(0.15 * sin(i), i * 1.1, 0.2 * cos(i * 3));
  }
  function tintOf(c, k) {
    return [16, 8, 0].reduce((s, b) => s | (Math.min(255, ((c >> b) & 255) * k) << b), 0);
  }

  // ----------------------------------------------------------- Nights and days
  // Saves from before there were nights land on the one they had reached.
  function adopt() {
    if (story.hungerNight) return;
    story.hungerNight = story.escort || story.prey >= 4 ? 4 : [1, 2, 3, 3][story.prey || 0];
    story.done = story.ate ? { woke: 1, door: 1, ate: 1 } : {};
    story.carrying = false;
    story.ache = Math.max(story.ache || 0, nights[hn()].ache);
    story.phase = "out";
    story.notes ??= {};
    story.close ??= [2, 2, 2, 2];
  }
  function clearScene() {
    for (const r of rigs) r.g.visible = false;
    burrow.visible = remains.visible = false;
    beast = null;
    state = "";
    common.leave();
    if (nell) nell.look = 0;
    nell = null;
    if (story?.ch === 3.5) street.uniforms.mist.value = clothMaterial.uniforms.mist.value = S.fog;
  }
  function start() {
    adopt();
    if (!rigs.length) build();
    clearBlood();
    dropMesh.visible = spotMesh.visible = true;
    pulseAt = painAt = ripple = stir = still = 0;
    heardAt = -99;
    if (story.room === "wood") return woods();
    burrow.visible = hn() === 1;
    street.uniforms.mist.value = clothMaterial.uniforms.mist.value = S.fog + (hn() === 1 ? 0.016 : 0);
    if (story.from === "home") Object.assign(p, { x: -5.1, z: 15, yaw: PI / 2, dir: PI / 2 });
    else if (story.from === "wood") Object.assign(p, { x: 12.4, z: -18.8, yaw: PI, dir: PI });
    else Object.assign(p, S.spawn, { yaw: 0, dir: 0 });
    if (hn() === 1 && !done("woke")) {
      panel("Before dawn", "Cobbles against my cheek. My coat’s wet through and I’m not cold. That’s the first thing. The second is my neck.", [["Get up", () => {
        note_("woke");
        say("Home. Just get home.", 5);
      }]]);
    }
    if (hn() === 4) {
      nell = storyActors[0];
      Object.assign(nell, { x: 17, z: -10, dir: PI, speed: 0 }, story.nell);
      nell.model.root.visible = true;
      castOverride.push(nell);
      state = story.escort ? "escort" : "";
      if (story.escort) beside();
    }
    callCrowd();
    if (hunting()) loose();
  }
  // The daytime half: the flat with the curtains drawn.
  function wake() {
    adopt();
    if (!rigs.length) build();
    if (story.phase === "wake" && !done("up")) {
      note_("up");
      say(["", "", "Eleven hours. I didn’t dream. I don’t think I breathed.", "I can hear the kettle upstairs. I can hear the hand on the kettle.", story.petLost?"The collar hasn’t moved. Why did I hear the bell?":story.name + " is under the bed again. So that’s how it is today."][hn()], 7);
    } else if (story.phase === "late" && !done("in")) {
      note_("in");
      say(story.petLost?"I still turn the key slowly so I won’t wake "+story.name+".":["", story.name + " runs to the door, stops halfway, and backs up under the bed.", story.name + " stays in the kitchen doorway, tail low, looking at my mouth.", story.name + " smells the wood on me and comes one step closer than yesterday.", ""][hn()], 7);
    }
  }
  function nextNight() {
    if (!story.petLost && !story.fed) story.bond = Math.max(0, story.bond - 1);
    story.hungerNight++;
    Object.assign(story, { ache: nights[hn()].ache, phase: "wake", done: {}, fed: false, petted: false, carrying: false, position: null, from: null, room: "flat" });
    setupRoom();
    showDay(nights[hn()].day, nights[hn()].line);
  }

  // ---------------------------------------------------------------- At home
  const spot = (label, action, x, z, y, act_, extra = false, pz) => ({ label, action, x, z, y, pz, r: 1.45, extra, act: act_ });
  function flatGoals() {
    const list = [], n = hn(), v = pet?.root.position || p, name = story.name;
    let task = "Get some sleep";
    const add = (id, words, o) => {
      if (done(id)) return false;
      list.push(o);
      if (list.filter((e) => !e.extra).length === 1) task = words;
      return true;
    };
    if (!story.petLost && !story.fed && wallet.petFood()) list.push(spot("Bowl", "Fill bowl", 2.47, 0.04, 0.74, () => {
      if (!fillBowl()) return;
      say(["", name + " waits until I’ve moved to the far wall. Then eats, watching.", name + " eats with one ear turned to me.", name + " eats while I’m in the room. That’s something.", name + " won’t eat until I leave."][n], 5);
      persist();
    }, true));
    if (story.phase === "late") {
      if (n === 1) add("curtains", "Morning’s coming. Shut the curtains", spot("Curtains", "Draw", 0.35, -2.4, 2.2, sunrise, false, -3.3));
      if (n === 2) add("watcher", "Something moved outside the window", spot("Window", "Look", 0.35, -2.4, 2.2, watcher, false, -3.3));
      if (!story.petted && story.petLost) {
        list.push(spot("Collar","Remember",2.98,-.64,.74,()=>{
          story.petted=true;persist();say(["","I put the bell back on the collar.","There’s still fur on my cuff.","I can finally bear to put the bowl away."][n],5);
        }));
        if(list.filter(o=>!o.extra).length===1)task="Sit by "+name+"’s empty bed";
      } else if (!story.petted) {
        list.push(spot(name, "Sit nearby", v.x, v.z, 1.07, sitWith));
        if (list.filter((o) => !o.extra).length === 1) task = "Sit with " + name + ", if I’m allowed";
      } else if (!list.some((o) => !o.extra)) list.push({ ...spot("Bed", "Sleep", -3.53, -0.48, 1.43, sleep, false, -2.15), r: 1.55 });
    } else {
      if (n === 2) add("neck", "Look at my neck", spot("Reflection", "Look", 0.35, -2.4, 2.2, neck, false, -3.3));
      if (n === 3) add("sun", "There’s a gap in the curtains", spot("Curtains", "Reach out", 0.35, -2.4, 2.2, sun, false, -3.3));
      if (n === 4) add("paper", "The evening paper’s come under the door", spot("Paper", "Read", 3.2, 2.7, 0.6, paper));
      add("phone" + n, "Someone texted", spot("Phone", "Read", -1.35, -1.7, 1.2, phone, false, -2.8));
      const waiting = list.some((o) => !o.extra);
      list.push(spot("Street", "Go out", 4.7, 1.2, 2.2, () => {
        story.from = "home";
        story.phase = "out";
        room("hunger");
      }, waiting));
      if (!waiting) task = ["", "", "It’s dark. Somebody out there must know what this is", "It’s back, and it’s worse. Get some air", "Walk. Just walk"][n];
    }
    list.push(wardrobe());
    return [list, task];
  }
  function sunrise() {
    note_("curtains");
    sound.tone(1600, 500, 0.5, 0.05);
    panel("The window", "First light comes over the rooftops and lies down across the back of my hand. For a second it’s only warm. Then it’s a stove.", [["Pull them shut", () => {
      sound.scrape();
      say("The mark’s gone before I’ve finished looking at it.", 5);
    }]]);
  }
  function watcher() {
    note_("watcher");
    panel("The window", "There’s a woman on the opposite pavement in a grey coat. She isn’t looking at the building. She’s looking at this window. When I step back, she nods, the way you do when a sum comes out right.", [
      ["Close the curtain", () => say("When I look again there’s only the lamp.", 5)],
      ["Wave", () => {
        story.notes.waved = 1;
        say("She seems pleased. She writes something down.", 5);
      }],
    ]);
  }
  function neck() {
    note_("neck");
    panel("The dark glass", "Two marks, closed over, smooth, like something from years ago. I had them last night. And it takes a moment. The room shows up in the glass first, the bed and the lamp, and then, as if it had to be reminded, me.", [["Turn up my collar", () => {}]]);
  }
  function sun() {
    note_("sun");
    panel("A test", "One finger, in and out of the light. It smokes. It doesn’t hurt until I look at it. I do it again, to be fair to the other explanations.", [["That’s not flu", () => {
      sound.tone(1320, 450, 0.28, 0.06);
    }]]);
  }
  function paper() {
    note_("paper");
    panel("The Quay Evening Post", "DEER KILLED ON COMMON. “No dog did this,” said the ranger. “It was very neat, and then it had been covered over, like somebody was sorry.” Constables ask residents to keep out of the park after dark.", [["Fold it small", () => {}]]);
  }
  function phone() {
    const n = hn();
    note_("phone" + n);
    const words = {
      2: ["Dolores, from work · Text message", "“You missed Monday. You don’t miss. There’s something going round, so take the week. And eat, for God’s sake.”"],
      3: ["Nell · Text message", noted("escort") ? "“Lit one for you too tonight, hope that’s not weird. If you’re dead I’m having your stool x”" : "“Dolores says flu. Are you ACTUALLY dying or just resting. If you’re dead I’m having your stool x”"],
      4: ["Dolores, from work · Text message", "“Somebody was in asking which nights you do. Grey hat, lovely manners. I said I don’t give that out. She said that’s quite all right, she’d wait.”"],
    }[n];
    if(n===2&&story.sickShift)words[1]=({back:"You nearly broke the counter backing away from me.",told:"I haven’t told them what you said about my neck.",away:"I got your call. Take the week."})[story.sickShift]+(story.firstInstinct==="resist"?" Bea saw you let that man pass.":" Bea saw you following somebody.");
    panel(...words, [["Put the phone away", () => {}]]);
  }
  function sitWith() {
    const name = story.name, n = hn();
    story.petted = true;
    p.speed = 0;
    if (n > 1) story.bond++;
    persist();
    panel(name, [
      "",
      "I sit on the floor with my back to the wall and talk about nothing. Rent. The weather. Under the bed, two eyes. I can count the heartbeats from here, so I count them, and I don’t go any closer.",
      "I hold out the back of my hand and look at the floor. It takes a quarter of an hour. Then a nose, very cold, very quick, and gone. " + name + " decides to stay in the room.",
      name + " climbs onto the far corner of the bed and lies down facing me. Not next to me. But not under anything, either.",
    ][n], [["Stay a while", () => {}]]);
  }
  function sleep() {
    panel(["", "Morning", "Monday night", "Tuesday night"][hn()], [
      "",
      "It was only a rat. People have done worse with a trap. I say it to the ceiling until it stops sounding like me.",
      "I go through it like a shift report. Rat. Bird. They get bigger. I turn over so that I don’t have to finish the list.",
      "It’s the thank you that keeps me awake. I meant it. I’ve never meant one more.",
    ][hn()], [["Sleep", nextNight], ["Lie there", () => {}]]);
  }
  // Animals know first.
  function petStep(dt) {
    if (!pet?.root.visible) return;
    const v = pet.root.position, n = hn(), late = story.phase === "late";
    const eating = effect === "food" && roomTime < effectTime + 2;
    // Under the bed, in the kitchen, or at arm's length.
    const goal = eating ? bowlSide
      : n === 1 || (n === 4 && !late) ? { x: -3.1, z: -0.95 }
      : n === 2 ? { x: p.x > 1 ? -1.9 : 3.2, z: -0.6 }
      : { x: clamp(p.x - 1.9 * (p.x > -1 ? 1 : -1), -4, 4), z: Math.max(-0.9, p.z - 0.3) };
    const d = dist(v, goal), f = angle(v, goal), step = Math.min(Math.max(0, d - 0.06), dt * 2.6);
    if (step > 0.001) {
      v.x += sin(f) * step;
      v.z -= cos(f) * step;
    }
    pet.root.rotation.y = step > 0.001 ? -f : -angle(v, eating ? { x: 2.63, z: -0.56 } : p);
    pet.tail.rotation.z = 0.15 + 0.08 * sin(roomTime * 2);
    pet.legs.forEach((m, i) => (m.rotation.x = step > 0.001 ? sin(roomTime * 14 + (i % 3 ? PI : 0)) * 0.49 : 0));
    pet.head.rotation.x = eating && d < 0.4 ? -0.95 + 0.08 * sin(roomTime * 12) : 0.12;
    pet.body.position.y = step > 0.001 ? 0 : n < 3 ? -0.05 : 0;
  }

  // ------------------------------------------------------------ In the street
  // People who are where they are tonight for a reason.
  function pin(i) {
    if (story?.ch !== 3.5 || story.room !== "hunger") return null;
    const n = hn();
    if (n === 2 && i === NELL) return { do: "sit", ...benches[0] };
    if (n === 2 && i === OREN) return { do: "smoke", x: 27.9, z: -16.2, dir: -PI / 2 };
    if (n === 3 && i === BEA) return { do: "stand", x: -5.9, z: -2.3, dir: PI / 2 };
    if (n === 3 && i === IVO) return { do: "browse", x: 27.7, z: 12.9, dir: PI / 2 };
    if (n === 4 && i === OREN) return { do: "wait", x: 25.9, z: 1.7, dir: -PI / 2 };
    return null;
  }
  const crowd = () => [0, 0, 9, 8, 7][hn()] || 0;
  const hunting = () => hn() < 4 && !done("fed") && !story.carrying && (hn() === 1 ? done("ate") : hn() === 2 ? done("asked") : story.room === "wood" && done("bark"));
  function streetGoals() {
    const n = hn(), list = [];
    const talk = (i, id, act_, extra) => {
      const a = strollers.find((o) => o.i === 60 + i && o.on);
      if (a && !done(id)) list.push({ label: locals[i].name, action: "Talk", x: a.x, z: a.z, y: 2.3, r: 2, extra, big: extra, act: () => {
        a.dir = angle(a, p);
        p.dir = angle(p, a);
        act_();
      } });
    };
    const door = (words, action = "Go in") => list.push({ label: "Home", action, x: home.x, z: home.z, y: 2.4, r: 1.3, act: () => {
      story.phase = "late";
      room("flat");
    }, words });
    let task = "";
    if (n === 1) {
      if (!done("ate")) {
        list.push({ label: "Home", action: "Go in", x: home.x, z: home.z, y: 2.4, r: 1.3, act: locked });
        return [list, "Get home"];
      }
    } else if (!done("fed") || n === 4) {
      // The shops are still open. So is the question of what to say in them.
      for (const [k, o] of Object.entries(storefronts)) if (dist(p, o.door) < 7.5) list.push({ label: o.short, action: "Enter", x: o.door.x, z: o.door.z, y: 2.6, r: 1.25, extra: true, act: () => enterShop(k) });
    }
    if (done("fed") && !story.carrying) {
      door();
      return [list, ["", "Home, before it’s light", "Home. Wash", "Home. It’ll be light in an hour"][n]];
    }
    if (n === 2) {
      const later = done("asked"), chemist = cityDoors.find((o) => /chemist/.test(o.name)).door;
      talk(NELL, "nellflu", nellFlu, later);
      talk(OREN, "noodleflu", orenFlu, later);
      if (!done("chemist")) list.push({ label: "Chemist", action: "Ask", x: chemist.x, z: chemist.z, y: 2.6, r: 1.4, extra: later, big: later, act: chemistAsk });
      task = "Find somebody who knows what this is";
    }
    if (n === 3) {
      const told = done("beadeer");
      talk(BEA, "beadeer", beaDeer, false);
      talk(IVO, "ivohears", ivoHears, true);
      if (!done("poster")) list.push({ label: "Poster", action: "Read", x: 28, z: -8.6, y: 2.2, r: 1.7, extra: true, big: true, act: poster });
      if (told) list.push({ label: "Yew Park", action: "Climb the gate", x: 12.4, z: -20.4, y: 2.3, r: 1.8, act: intoWood });
      task = told ? "The Common, behind Yew Park" : "Walk it off. Bea’s light is on";
    }
    if (n === 4) {
      if (state === "escort") {
        list.push(mark);
        task = story.escort === 3 ? "Walk Nell to her door" : "Walk beside Nell. Don’t listen";
      } else {
        talk(OREN, "orenwed", orenWed, true);
        list.push({ label: dist(p, nell) < 16 ? "Nell" : "A heartbeat I know", action: "Speak", x: nell.x, z: nell.z, y: 2.3, r: 1.9, stop: 1.2, act: meetNell });
        task = "I know that heartbeat";
      }
    }
    return [list.filter((o) => !o.big || dist(p, o) < 13), task];
  }
  function locked() {
    note_("door");
    panel("My front door", "The key’s in my hand. On the other side " + story.name + " is up and scratching. I can hear a heart. It’s very small and very quick, and my mouth has filled, and I’m leaning on the wood with my whole face.", [["Step back", () => panel("The kerb", "I haven’t eaten since the shift. That’s all this is. There’s half a cheese sandwich in my coat.", [["Take a bite", () => {
      sound.scrape();
      note_("ate");
      story.ache = nights[1].ache;
      panel("The gutter", "It’s chalk. It’s wet chalk. I’m sick until there’s nothing left to be sick with. Three floors up a stranger turns over in bed, and I hear the blood move in their neck.\nNo. Not in there. Not anybody.", [["Get away from the doors", () => {
        loose();
        savePlace();
        say("Something’s rattling in the drain, down the alley by the crossing. Something small.", 7);
      }]]);
    }]])]]);
  }
  function asked() {
    note_("asked");
    loose();
    say("It’s back. Behind the teeth. The rooftops are full of small quick sounds, if I keep still.", 7);
  }
  function nellFlu() {
    panel("Nell", "“Oh my God, sit down. No offence, you look like you’ve been drawn from memory.” She puts the back of her hand on my forehead and takes it away again. “You’re freezing. Isn’t it meant to be the other way round?”", [
      ["Something bit me.", () => {
        story.notes.toldnell = 1;
        story.close[0]++;
        end_("nellflu", "Nell", "She waits for the joke. When it doesn’t come she doesn’t laugh. “Okay. Like a dog? Okay. You’re going to the chemist, and you’re going to text me when you’re home, and I’m going to pretend I’m not worried.”");
      }],
      ["It’s only flu.", () => end_("nellflu", "Nell", "“Right. Flu.” Her pulse is doing something in the side of her neck, like a finger tapping on a table. I’ve been looking at it. She pulls her scarf up. “Go home, yeah? Drink something hot.”")],
    ]);
  }
  function orenFlu() {
    panel("Oren", noted("lentoren") || noted("noodles") ? "“There you are! Sit. My turn. Don’t argue, I’ve been paid, I’m a wealthy man.” He pushes the bowl along the counter. Broth, spring onion, an egg cut in half." : "“You look like I feel. Here, have some of this. It fixes everything except rent.” Broth, spring onion, an egg cut in half.", [
      ["Try to eat it", () => {
        sound.scrape();
        end_("noodleflu", "Behind the noodle bar", "Two mouthfuls. I make it round the corner before they come back up. Oren stands a little way off with my coat over his arm. “It’s not the egg, is it,” he says. “Please say it’s not the egg.”");
      }],
      ["I can’t. Sorry.", () => end_("noodleflu", "Oren", "“No, hey. More for me.” He eats, and I listen to him swallow. I’ve never noticed how loud people are.")],
    ]);
  }
  function chemistAsk() {
    panel("The chemist", "He has me tip my head to the lamp. “When was the bite?” Last night. “No,” he says, quite kindly, “this is a scar.” Then he shines a little torch in my eye, and drops it.", [
      ...(wallet.cash >= 6 ? [["Ask for iron tablets · £6", () => {
        wallet.pay(6);
        story.notes.iron = 1;
        end_("chemist", "The chemist", "“Three a day, with food.” I ask what kind of food. He looks at the torch in his hand, and he puts the CLOSED sign up while I’m still standing there.");
      }]] : []),
      ["What did you see?", () => end_("chemist", "The chemist", "“Nothing. A reflection. You only get it in…” He straightens the lozenges. “My wife had a cat,” he says.")],
    ]);
  }
  function end_(id, who_, words) {
    note_(id);
    panel(who_, words, [["Go", () => {
      if (hn() === 2 && !done("asked")) asked();
    }]]);
  }
  function beaDeer() {
    panel("Bea", "She takes my hands before I can hide them and turns them over, like cloth. “Cold as a fish. And you’re not sleeping at night, either, you’re walking about in it.” She doesn’t let go. “When I was small there was a man on our street who couldn’t be fed.”", [
      ["What happened to him?", () => bea("“My grandmother sent him up to the Common, after the deer. ‘Better them than us,’ she said. I always thought it was a story about charity.” She pats my hand and gives it back to me. “It’s behind Yew Park. The gate sticks.”")],
      ["I’m fine, Bea.", () => bea("“So was he, she said. Lovely man. Fine every time you asked him. They used to leave the gate open for him, behind Yew Park, so that he’d go up to the Common and leave the rest of us be. There were deer then. I expect there are deer now.”")],
    ]);
    function bea(words) {
      note_("beadeer");
      story.close[2]++;
      panel("Bea", words, [["Good night, Bea", () => say("Yew Park. He never cuts through the park, somebody wrote.", 5)]]);
    }
  }
  function ivoHears() {
    note_("ivohears");
    panel("Ivo", "He jumps. Ivo never jumps. “You walked right up to me,” he says. “I hear everybody. I hear people’s shoes and I know what they owe. I didn’t hear you.”", [
      ["New shoes.", () => panel("Ivo", "He looks down at them. They’re the same shoes. “Well,” he says. “They’re very good ones.”", [["Good night, Ivo", () => {}]])],
      ["I didn’t hear me either.", () => {
        story.close[3]++;
        panel("Ivo", "“No.” He thinks about it seriously, as he thinks about everything. “Hum something, when you’re coming. Would you? For me. I’m an old man with a heart.” I know. I can hear it. It’s got a little catch in it on the third beat.", [["I’ll hum", () => {}]]);
      }],
    ]);
  }
  function poster() {
    note_("poster");
    panel("Missing", "There’s a space beside Caleb Moss, already pasted, with nothing on it yet. It’s the size of a face. Somebody bought too many, or somebody’s planning ahead.", [["Keep walking", () => {}]]);
  }
  function orenWed() {
    note_("orenwed");
    panel("Oren", "“You hear about the deer? A fella at the depot says big cat. Escaped, like. From where, I said, Leeds?” He laughs, and rubs his neck, and I look at the kerb until he stops. “You all right? You’ve gone somewhere.”", [
      ["Go straight home tonight, Oren.", () => {
        story.trust[1] = Math.min(6, story.trust[1] + 1);
        panel("Oren", "“Yes, Mum.” But he looks at me a second longer than the joke needs, and he does up his coat, and he goes.", [["Good", () => {}]]);
      }],
      ["Big cat. Must be.", () => {}],
    ]);
  }

  // ----------------------------------------------------------- Over the gate
  function intoWood() {
    note_("wood");
    sound.tone(260, 90, 0.2, 0.12);
    panel("The park gate", "Seven feet of iron, with spikes. I put a hand on it to see if it’s locked. Then I’m standing on the other side with my hand still out, and it’s still locked.", [["Go on", () => {
      story.from = "gate";
      room("wood");
    }]]);
  }
  const signs = () => [
    { id: "prints", label: "Prints", action: "Look", ...common.at(-6.2, 6.6), y: 0.7, words: ["Hoof prints, pressed deep in the mud, two by two. There’s still water running into them. It drank here, and it went upstream, to the right, where the trees open.", "The bank of the stream"] },
    { id: "bark", label: "Bark", action: "Touch", ...common.at(3.6, -5.4), y: 1.3, words: ["The bark’s been rubbed to the pale wood, and there’s a thread of brown hair caught in it. Warm. I shouldn’t be able to tell that, but it’s warm. I can hear it now. One big slow heart, not far off, and leaves being torn.", "A young ash"] },
  ];
  function woods() {
    common.enter();
    Object.assign(p, common.at(0, 26), { yaw: 0, dir: 0 });
    if (!done("inwood")) {
      note_("inwood");
      say("No lamps. I can see every leaf. Follow the path down to the water.", 7);
    }
    if (hunting()) loose();
    if (done("covered")) {
      remains.visible = true;
      remains.position.set(story.grave?.x || 0, 0, story.grave?.z || common.OZ);
    }
  }
  function woodGoals() {
    if (done("fed")) {
      const list = [];
      if (!done("covered")) return [[mark], "Don’t leave it like this"];
      if (!done("second")) list.push({ label: "Prints", action: "Look", ...common.at(-0.6, 13.6), y: 0.6, r: 1.7, act: () => {
        note_("second");
        panel("The path", "My own prints, coming in from the gate. And beside them, all the way, a second set. Narrow, with a heel. They stop where I stopped. They wait where I waited. There are none going back.", [["Look behind me", () => {
          p.yaw += PI;
          sound.scrape();
          say("Trees.", 4);
        }]]);
      } });
      else list.push({ label: "Gate", action: "Climb", ...common.at(0, 28.6), y: 2.4, r: 1.9, act: () => {
        story.from = "wood";
        room("hunger");
      } });
      return [list, "Back to the gate"];
    }
    const next = signs().find((s) => !done(s.id));
    if (next) return [[{ ...next, r: 1.7, act: () => {
      note_(next.id);
      panel(next.words[1], next.words[0], [["Follow it", () => {
        if (hunting()) loose();
      }]]);
    } }], next.id === "prints" ? "Find where the deer drink" : "It went upstream, to the right"];
    return null;
  }

  // --------------------------------------------------------------- The animal
  function loose() {
    const i = kind();
    state = story.carrying ? "carry" : "seek";
    sip = thought = timer = p.jump = 0;
    walkTo = null;
    if (story.carrying) return drain();
    const spots = i === 0 ? drains : i === 1 ? perches[(story.perch ||= 0)] : null;
    beast = { x: 0, z: 0, dir: 0, i, way: 1, mind: "feed", left: 3, alert: 0, flight: 0, wary: 1, look: 0, head: 0, step: 0, hop: 0, scares: 0, glade: 1 };
    if (i < 2) Object.assign(beast, { x: spots[0][0], z: spots[0][1], spots });
    else {
      const g = common.glades[beast.glade];
      Object.assign(beast, { x: g.x - 1, z: g.z - 1.5, dir: 2 });
    }
    rigs[i].g.visible = true;
  }
  function drain() {
    const near = [7, 2, 3, 1].map((k) => hideSpots.sewer[k]).filter(Boolean).sort((a, b) => dist(p, { x: a[0], z: a[1] }) - dist(p, { x: b[0], z: b[1] }))[0];
    Object.assign(mark, { x: near[0], z: near[1], y: 1, r: 1.5, stop: 0.8, label: "Drain", action: "Hide it" });
  }
  // Heard you, saw you, or smelled you.
  function senses(b, dt) {
    const d = dist(p, b), deer = b.i === 2, moving = p.speed > 0.15,
      off = Math.abs(delta(angle(b, p), b.dir + b.look)), open_ = clear(b, p, 0.02, 0.7),
      lit = deer ? common.moonAt(p) : lightAt(p);
    let up = 0;
    // Head up, it sees nearly all the way round. Head down, only what is close.
    const sight = [5, 6.5, 15][b.i] * (0.35 + 0.8 * lit) * (1 - 0.5 * p.low) * (b.mind === "look" ? 1 : 0.5) * (moving ? 1 : 0.55);
    if (open_ && d < sight && off < (deer ? 2.3 : 1.9)) up += moving ? 1.3 : 0.4;
    const loud = (p.speed / S.run) ** 0.8 * [9, 10, 14][b.i] * (1 - 0.68 * p.low) + ((deer ? common.wet(p) : p.wet) && moving ? 5 : 0);
    if (d < loud) up += (1 - d / loud) * 3.2 + 0.5;
    if (deer && upwind(b) && d < 13) up += 0.75 * (1 - d / 15);
    return up / b.wary;
  }
  const upwind = (b) => Math.abs(delta(angle(p, b), common.wind())) < 0.75;
  function animalStep(dt) {
    const b = beast, r = rigs[b.i], deer = b.i === 2, d = dist(p, b);
    let speed = 0, to = null;
    if (b.flight > 0) {
      b.flight -= dt;
      to = b.refuge;
      speed = [5.2, 7.5, 8.2][b.i];
      if (deer && clear(b, to, 0.3) === false) to = route(b, to)[0] || to;
      if (dist(b, b.refuge) < 0.35) speed = 0;
      if (b.flight <= 0 || (deer && !speed)) {
        b.flight = 0;
        b.mind = "look";
        b.left = 1.4;
        b.alert = 0;
        b.gone = false;
        // It comes out of whichever gap is further from your feet.
        if (b.i === 0) {
          const [x, z] = drains.slice().sort((u, v) => hypot(v[0] - p.x, v[1] - p.z) - hypot(u[0] - p.x, u[1] - p.z))[0];
          Object.assign(b, { x, z });
        }
        if (b.i === 1) b.spots = perches[story.perch];
      }
    } else {
      b.alert = clamp(b.alert + dt * (senses(b, dt) - 0.55), 0, 1);
      if (b.alert >= 1) startle();
      else if (b.alert > 0.35 && b.mind !== "look") {
        b.mind = "look";
        b.left = 1.6;
        b.face = angle(b, p);
      } else if ((b.left -= dt) <= 0) {
        if (b.mind === "look") {
          b.mind = Math.random() < 0.45 ? "walk" : "feed";
          b.left = b.mind === "feed" ? [2.6, 2.4, 4.4][b.i] + Math.random() * 2 : 9;
          if (b.mind === "walk") b.goal = wander(b);
        } else {
          b.mind = "look";
          b.left = [0.9, 0.8, 1.7][b.i] + Math.random() * 0.8;
          b.face = b.dir + (Math.random() - 0.5) * 2.2;
        }
      }
      if (b.mind === "walk") {
        to = b.goal;
        speed = [0.8, 0.45, 0.95][b.i];
        if (dist(b, to) < 0.25) {
          b.mind = "feed";
          b.left = 3 + Math.random() * 3;
          speed = 0;
        }
      }
    }
    if (speed && to) {
      const f = angle(b, to), s = Math.min(dist(b, to), speed * dt);
      b.x += sin(f) * s;
      b.z -= cos(f) * s;
      b.dir += clamp(delta(f, b.dir), -dt * 9, dt * 9);
      b.step += s;
    } else if (b.mind === "look" && b.face != null) b.dir += clamp(delta(b.face, b.dir) * 0.35, -dt * 1.2, dt * 1.2);
    b.look += ((b.mind === "look" ? clamp(delta(b.face ?? b.dir, b.dir), -1.1, 1.1) : 0) - b.look) * Math.min(1, dt * 6);
    b.head += ((b.mind === "feed" && !b.flight ? 1 : 0) - b.head) * Math.min(1, dt * (b.mind === "feed" ? 2.4 : 9));
    r.g.visible = d < 34 && !b.gone;
    r.g.position.set(b.x, 0.02, b.z);
    r.g.rotation.set(0, -b.dir, 0);
    poseAnimal(b, r, speed, dt);
    if (dist(p, b) < 0.9 && !b.flight) startle();
  }
  function wander(b) {
    if (b.i < 2) {
      b.way = (b.way + 1) % b.spots.length;
      return { x: b.spots[b.way][0], z: b.spots[b.way][1] };
    }
    const g = common.glades[b.glade];
    for (let k = 0; k < 9; k++) {
      const f = Math.random() * 6.3, o = { x: g.x + sin(f) * g.r * 0.6 * Math.random(), z: g.z - cos(f) * g.r * 0.6 * Math.random() };
      if (clear(b, o, 0.35)) return o;
    }
    return { x: b.x, z: b.z };
  }
  function startle() {
    const b = beast;
    b.scares++;
    // It tires, and it wants to go back to eating. So do you.
    b.wary = Math.min(2.2, b.wary + 0.3);
    b.flight = prey[b.i].panic;
    b.mind = "run";
    b.alert = 0;
    walkTo = null;
    if (b.i === 0) {
      b.refuge = { x: 12.05, z: 6 };
      sound.tone(1550, 1900, 0.12, 0.1);
      say(["Gone, into the brick. It’ll come out. It’s as hungry as I am.", "It knows my feet now. Slower."][Math.min(1, b.scares - 1)], 4);
    } else if (b.i === 1) {
      story.perch = (story.perch + 1) % perches.length;
      const [x, z] = perches[story.perch][0];
      b.refuge = { x, z };
      b.flight = Math.max(2.2, dist(b, b.refuge) / 7.5 + 0.4);
      b.span = b.flight;
      heardAt = -99;
      for (let i = 0; i < 6; i++) sound.puff(520, 0.05, 0.16, undefined, 1.2);
      say(["Wings, all at once. It’s gone over the roofs. Listen for it.", "Off again. Keep still and listen."][Math.min(1, b.scares - 1)], 4);
    } else {
      b.glade = 1 + (b.glade % 3);
      const g = common.glades[b.glade];
      b.refuge = { x: g.x + 0.5, z: g.z };
      b.flight = 14;
      heardAt = -99;
      sound.tone(420, 190, 0.22, 0.14);
      sound.puff(240, 0.12, 0.3, undefined, 0.8, 0, "lowpass");
      say(upwind({ ...b, x: b.x, z: b.z }) && !p.speed ? "It had the wind of me. Watch which way the leaves go." : ["It barks, once, and it’s all white tail and noise. Then nothing. Listen.", "It heard me before I did.", "It’s tiring. So am I."][Math.min(2, b.scares - 1)], 5);
    }
  }
  function poseAnimal(b, r, speed) {
    const run = b.flight > 0, t = b.step;
    if (b.i === 0) {
      r.head.rotation.set(-0.5 * b.head * Math.abs(sin(roomTime * 7)), -b.look, 0);
      r.legs.forEach((m, k) => (m.rotation.x = speed ? 0.8 * sin(t * 26 + (k === 1 || k === 2 ? PI : 0)) : 0));
      r.tail.forEach((m, k) => (m.rotation.y = 0.22 * sin(roomTime * (run ? 15 : 2.4) - k * 0.7)));
      if (run && dist(b, b.refuge) < 0.4) b.gone = true;
      return;
    }
    if (b.i === 1) {
      const k = run ? 1 - b.flight / b.span : 0, air = run ? Math.min(1, k * 5, (1 - k) * 5) : 0;
      r.g.position.y = 0.02 + air * 5.6;
      r.head.rotation.x = -1.3 * b.head * Math.max(0, sin(roomTime * 8));
      r.head.position.z = -0.1 + (speed && !run ? 0.03 * sin(t * 30) : 0);
      r.head.rotation.y = -b.look;
      r.wings.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * (air > 0.02 ? 0.9 + 0.9 * sin(roomTime * 34) : 0)));
      r.legs.forEach((m, j) => (m.rotation.x = air ? 0.9 : speed ? 0.6 * sin(t * 30 + j * PI) : 0));
      return;
    }
    // Neck down to graze. Up, and very still, to listen.
    r.neck.rotation.set(-0.42 - 1.62 * b.head + (run ? -0.3 : 0), -b.look * 0.55, 0);
    r.head.rotation.set(0.42 + 0.5 * b.head + (b.head > 0.8 ? 0.09 * sin(roomTime * 9) : 0), -b.look * 0.45, 0);
    r.ears.forEach((e, j) => {
      const s = j ? 1 : -1;
      e.rotation.z = -s * (b.mind === "look" ? 0.42 : run ? 1.3 : 0.9 + 0.12 * sin(roomTime * 2.2 + j * 2));
      e.rotation.y = b.mind === "look" ? s * 0.5 * sin(roomTime * 2.7 + j) : 0;
    });
    r.tail.rotation.x = run ? -2.2 : 0.18 * sin(roomTime * 5) * (sin(roomTime * 0.9) > 0.6 ? 1 : 0.1);
    const bound = run && speed;
    r.g.position.y = 0.02 + (bound ? 0.42 * Math.abs(sin(t * 1.05)) : 0);
    r.g.rotation.x = 0;
    r.legs.forEach(([hip, knee, e], j) => {
      const s = bound ? sin(t * 2.1 + (e > 0 ? 0.6 : 0)) * 0.95 * -e : speed ? 0.42 * sin(t * 5.2 + (j === 1 || j === 2 ? PI : 0)) : 0;
      hip.rotation.x = s;
      knee.rotation.x = -Math.max(0, bound ? 0.9 * Math.abs(s) : -s * 1.3) * (e > 0 ? -1 : 1);
    });
  }

  // ------------------------------------------------------------- Taking it
  const ready = () => beast && !beast.flight && dist(p, beast) <= S.pounce && clear(p, beast, 0.3);
  const heard = () => roomTime - heardAt < 11 || (beast && dist(p, beast) < 8.5 && clear(p, beast, 0.02, 0.7));
  function huntGoals() {
    if (state === "leap") return [[], "Now"];
    if (state === "feed") {
      Object.assign(mark, { label: prey[kind()].name, action: "Hold Feed", r: Infinity, quiet: true });
      return [[mark], sip ? "Hold Feed · " + Math.floor(sip * 100) + "%" : "Hold Feed"];
    }
    if (state === "carry") {
      drain();
      mark.quiet = false;
      return [[mark], "Nobody should find this"];
    }
    const b = beast, know = kind() === 0 || heard();
    mark.r = Infinity;
    mark.stop = 2.9;
    mark.quiet = !know;
    if (!know) {
      Object.assign(mark, { x: p.x, z: p.z, label: "Listen", action: p.low < 0.5 ? "Listen" : "Stand" });
      return [[mark], p.low < 0.5 ? "Crouch and keep still to listen" : p.speed > 0.15 ? "Keep still" : "Listening…"];
    }
    Object.assign(mark, { x: b.x, z: b.z, y: b.i === 2 ? 2.1 : 0.9 + (b.flight && b.i === 1 ? 4 : 0), label: prey[b.i].name });
    if (b.flight) {
      mark.action = "Wait";
      return [[mark], "It’s spooked. Let it settle"];
    }
    const wary = b.mind === "look";
    mark.action = p.low < 0.5 ? "Crouch" : ready() ? (wary ? "Freeze" : "Pounce") : dist(p, b) > 13 ? "Stand" : "Stalk";
    return [[mark], p.low < 0.5 ? (dist(p, b) > 13 ? "Get closer, then crouch" : "Crouch before it hears you") : wary ? "Its head’s up. Don’t move" : b.i === 2 && upwind(b) ? "The wind’s behind you. It’ll smell you. Go round" : b.i === 2 ? "Head’s down. Move now" : "Close to 3½ metres"];
  }
  function act() {
    walkTo = null;
    if (state === "escort") return accompany();
    if (state === "carry") {
      if (!clear(p, mark, 0.01)) return void (walkTo = mark);
      return stow();
    }
    if (state === "spent") return cover();
    if (state !== "seek") return;
    const label = mark.action;
    if (label === "Stand") return void (p.low = 0);
    if (label === "Crouch" || label === "Listen") {
      p.low = 1;
      still = 0;
      return;
    }
    if (label === "Freeze") return say("Not while it’s looking.", 2);
    if (label === "Wait") return say("Give it a minute.", 2);
    if (label !== "Pounce") return say("Closer. Use the stick, and keep behind it.", 2.5);
    from = { x: p.x, z: p.z };
    p.dir = angle(p, beast);
    state = "leap";
    timer = 0;
    p.speed = 0;
    sound.tone(190, 65, 0.26, 0.13);
  }
  const thoughts = [
    [[0.16, "Its heart’s going like a sewing machine."], [0.5, "Warm. Oh, God, it’s warm."], [0.84, "It’s stopped. I’m not sure when."]],
    [[0.18, "It weighs nothing. It’s all heartbeat."], [0.55, "I can taste rain. Rooftops. Somebody’s windowsill."], [0.86, "I’m holding it so carefully."]],
    [[0.1, "It’s strong. It drags me three steps. I don’t let go."], [0.34, "It’s looking at me. I should look away. I don’t."], [0.6, "Slower. We’re both slower."], [0.88, "The whole wood’s gone quiet to let me finish."]],
  ];
  function feedStep(dt) {
    const b = beast, r = rigs[b.i], i = b.i;
    const drinking = held.action || keys.Space || keys.KeyE;
    if (drinking) {
      if (sip < 0.2 && sip + dt / prey[i].drink >= 0.2) spray(b.x, 0.22, b.z, p.dir + PI, i === 2 ? 16 : 9, 1.2, 1.6);
      sip += dt / prey[i].drink;
      const next = thoughts[i][thought];
      if (next && sip >= next[0]) {
        thought++;
        say(next[1], 3.2);
      }
      // The heart you are listening to runs down.
      if (roomTime >= pulseAt) {
        sound.heart(0.95 - 0.55 * sip, 0);
        pulseAt = roomTime + 0.34 + [0, 0, 0.25][i] + 1.1 * sip * sip;
      }
    }
    const kick = Math.max(0, 1 - sip * 1.3) * (drinking ? 1 : 0.6);
    r.g.visible = true;
    if (i === 2) {
      r.g.position.set(b.x, 0.02 + 0.03 * kick * sin(roomTime * 9), b.z);
      r.g.rotation.set(0, -b.dir, -PI / 2 * 0.95, "YXZ");
      r.g.position.y += 0.2;
      r.neck.rotation.set(-0.5 + 0.12 * kick * sin(roomTime * 6), 0.2, 0);
      r.legs.forEach(([hip, knee], j) => {
        hip.rotation.x = 0.35 * (j % 2 ? 1 : -1) + 0.5 * kick * sin(roomTime * 11 + j);
        knee.rotation.x = 0.5;
      });
    } else {
      // Small things get held.
      const f = p.dir;
      r.g.position.set(p.x + 0.33 * sin(f), 0.62 + 0.012 * kick * sin(roomTime * 31), p.z - 0.33 * cos(f));
      r.g.rotation.set(0.5, -f + PI / 2 + 0.12 * kick * sin(roomTime * 23), 0, "YXZ");
      r.wings?.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * (0.5 + 0.6 * kick * sin(roomTime * 27))));
    }
    $("dread").style.boxShadow = "inset 0 0 " + (70 + 60 * sip) + "px rgba(120,10,24," + (0.35 + 0.4 * sin(Math.min(1, sip) * PI)).toFixed(3) + ")";
    if (sip >= 1) fed();
  }
  function fed() {
    const i = kind();
    note_("fed");
    story.ache = Math.max(0, story.ache - prey[i].ease);
    story.prey = i + 1;
    held.action = false;
    p.low = 0;
    $("dread").style.cssText = "";
    sound.heart(0.96, 0);
    if (i === 2) {
      state = "spent";
      story.grave = { x: beast.x, z: beast.z };
      Object.assign(mark, { x: beast.x, z: beast.z, y: 1.1, r: 2.4, stop: 1.4, label: "Deer", action: "Cover it", quiet: false });
    } else {
      state = "carry";
      story.carrying = true;
      drain();
    }
    panel(["An alley", "The kerb", "The Common"][i], [
      "It was a rat. It weighed about as much as an apple. I’m kneeling in an alley with my sleeve across my mouth, and for the first time since I woke up, nothing hurts.",
      "There’s a feather on my lip. Last night I’d have been sick. Tonight I’ve already looked up to see if there’s another one.",
      "It took a long time, and it looked at me for all of it. The hunger’s gone so far down I can’t find the edges. “Thank you,” I say, out loud, and I hear how it sounds.",
    ][i], [[["Wipe my mouth", "Get up", "Kneel a minute"][i], () => savePlace()]]);
  }
  function stow() {
    rigs[kind()].g.visible = false;
    story.carrying = false;
    state = "";
    sound.tone(170, 42, 0.42, 0.18);
    say(["It hardly makes a splash.", "One grey feather stays on the grating. I go back for it."][kind()], 5);
    savePlace();
  }
  function cover() {
    note_("covered");
    remains.visible = true;
    story.grave = { x: beast.x + cos(beast.dir) * 1.05, z: beast.z + sin(beast.dir) * 1.05 };
    remains.position.set(story.grave.x, 0, story.grave.z);
    state = "";
    sound.puff(700, 0.4, 0.12);
    say("Ferns, and then more ferns. I can’t think what else you do.", 5);
    savePlace();
  }

  // ---------------------------------------------------------- Somebody I know
  const doors = [-8, -3, -1.7];
  function beside() {
    state = "escort";
    Object.assign(mark, { x: story.escort === 3 ? 16.6 : 18.8, z: doors[story.escort - 1], y: 2, r: Infinity, stop: 2.9, label: "Nell’s street", action: "Stay close", quiet: false });
  }
  const together = () => dist(p, mark) < 1.7 && dist(nell, mark) < 0.65 && clear(p, nell, 0.01);
  function meetNell() {
    state = "talk";
    nell.dir = angle(nell, p);
    p.dir = angle(p, nell);
    panel("Nell", noted("toldnell") ? "“You said something bit you. And then you stopped answering, and then there was a deer in the paper.” She’s got both hands in her pockets. “I walked your road tonight. There was somebody behind me the whole way. You weren’t making it up.”" : "“I’m sorry I laughed when you said somebody followed you. I walked that road tonight.” She’s got both hands in her pockets. “I heard it too.”", [
      ["Walk her home", () => {
        story.escort = 1;
        story.nell = { x: nell.x, z: nell.z };
        beside();
        savePlace();
        say("She takes my arm. I can feel each beat through her sleeve.", 5);
      }],
      ["Tell her to go without me", () => {
        state = "";
        panel("Nell", "“Absolutely not,” says Nell. “You look worse than I feel, and I’m terrified.”", [["All right", () => {}]]);
      }],
    ]);
  }
  function accompany() {
    if (!together()) return say("Stay beside Nell. The next lamp.");
    if (story.escort === 3) return choose();
    story.escort++;
    story.nell = { x: nell.x, z: nell.z };
    story.ache = Math.max(0, story.ache - 5);
    sound.heart(0.95, 0);
    beside();
    savePlace();
    say(story.escort === 2 ? "I count the windows instead of the beats. Four. Five. Six." : noted("escort") ? "“You walked me to the cathedral,” she says. “So this is only fair.”" : "“You used to text when you got in,” she says. “I kept waiting.”", 5);
  }
  function choose() {
    panel("Nell Ashby", "“You left your keys at work. I’ve been looking for you all night.” She puts them in my palm and closes my fingers round them, and her wrist is right there. Every other night I’ve told myself it was only an animal.", [
      ["Let go · stay hungry", () => finish("resisted", 18)],
      ["Drink a little · she remembers", () => finish("spared", 0)],
      ["Drain her · she dies", () => finish("killed", -18)],
    ]);
  }
  function finish(choice, cost) {
    story.firstHuman = choice;
    story.firstCost = cost + Math.round((story.ache - 43) / 4);
    if (choice !== "resisted") {
      humanity.deed(townsfolk[0].name, choice === "killed");
      const t = town(), list = choice === "spared" ? t.spared : t.missing;
      if (!list.includes(townsfolk[0].name)) list.push(townsfolk[0].name);
    }
    const go = () => {
      story.ch = 4;
      story.room = "hunt";
      persist();
      launch(4, true);
    };
    panel(choice === "resisted" ? "Nell’s door" : "Nell Ashby", {
      resisted: "“Night, then,” says Nell. The door shuts. I stand there with the keys cutting into my hand until I hear her go up, and put the kettle on, and be alive. Then I walk the other way. It’s still a long time until morning, and it isn’t over.",
      spared: "She says my name, once, like a question. I stop. I don’t know how I stop. I sit her down on the step with her scarf round her, and her eyes follow me all the way to the corner.",
      killed: "She says my name, once, like a question. There’s nobody there to answer it. Afterwards her phone lights up in her pocket. It’s me she was texting. ‘Found them!! On my way x’",
    }[choice], [[choice === "resisted" ? "Walk" : "Go", go]]);
  }

  // ------------------------------------------------------------- Every frame
  function goals() {
    if (story.room === "flat") return flatGoals();
    if (["leap", "feed", "carry"].includes(state) || (state === "seek" && beast)) {
      const [list, words] = huntGoals();
      if (state === "seek" && story.room === "hunger") {
        // The rest of the night is still there while you hunt.
        const others = streetGoals()[0].filter((o) => o.extra);
        return [list.concat(others), words];
      }
      return [list, words];
    }
    if (story.room === "wood") return woodGoals() || [[], ""];
    return streetGoals();
  }
  function heartsNear(dt) {
    // Everybody has one. Some nights they are all you can hear.
    let best = null;
    for (const a of [nell, ...strollers]) if (a && (a === nell || (a.on && a.state !== "inside")) && (!best || dist(a, p) < dist(best, p))) best = a;
    const d = best ? dist(best, p) : 99;
    if (roomTime >= pulseAt && state !== "feed") {
      const b = beast && heard() ? beast : null, src = b && dist(b, p) < d ? b : best, k = src ? clamp(1 - dist(src, p) / 20) : 0;
      if (k > 0.05) sound.heart(0.2 + 0.6 * k * (hn() > 1 ? 1 : 0.7), sin(angle(p, src) - p.yaw));
      pulseAt = roomTime + (src === beast && beast ? [0.3, 0.36, 0.86][beast.i] : 0.92 - story.ache * 0.003);
    }
    const pull = best ? clamp(1 - (d - 0.8) / 4) * clamp((story.ache - 25) / 60) : 0;
    ripple += (pull - ripple) * Math.min(1, dt * 3);
    if (best && best !== nell && d < 3 && !done("pull") && hn() > 1 && !done("fed")) {
      note_("pull");
      say(["", "", "I can hear them before I hear their shoes. Quick and light, like a watch in a drawer.", "They’ve got a paper cut. I know which finger.", "They smile at me. I hold my breath, and then I remember I don’t need to."][hn()], 5);
    }
  }
  function listenStep(dt) {
    if (state !== "seek" || !beast || kind() === 0) return;
    if (p.low < 0.5 || p.speed > 0.15 || beast.flight || heard()) return void (still = 0);
    still += dt;
    if (still > 1.5) {
      still = 0;
      heardAt = roomTime;
      sound.heart(0.8, sin(angle(p, beast) - p.yaw));
      const side = sin(angle(p, beast) - p.yaw), ahead = cos(angle(p, beast) - p.yaw);
      const way = ahead > 0.75 ? "straight ahead" : ahead < -0.75 ? "behind me" : side > 0 ? "off to the right" : "off to the left";
      say((kind() === 1 ? "There. A heart the size of a coin, " : "There. One slow heart, ") + way + ".", 4);
    }
  }
  function tick(dt) {
    bloodTick(dt);
    if (common.on) common.tick(dt);
    p.lit = common.on ? common.moonAt(p) : lightAt(p);
    p.wet = common.on ? common.wet(p) : puddles.some((o) => dist(p, o) < 1.42);
    if (p.speed > 0.1) {
      const old = steps;
      steps += (dt * p.speed) / 1.5;
      if (Math.floor(steps) > Math.floor(old)) sound.step(p.wet, p.low);
    }
    if (common.on) {
      if (roomTime > stir) {
        // An owl, now and then. Something settling in the leaves.
        stir = roomTime + 6 + Math.random() * 8;
        if (Math.random() < 0.5) for (const k of [0, 0.42, 0.62]) sound.tone(372, 318, 0.26, 0.022, k);
        else sound.puff(900, 0.3, 0.05, undefined, 1, Math.random() * 2 - 1);
      }
    } else {
      const burn = hn() > 1 || done("ate") ? Math.max(0, lightAt(p) - 0.62) : 0;
      story.ache = Math.min(100, story.ache + burn * dt * 1.6);
      if (burn > 0.12 && roomTime > painAt) {
        painAt = roomTime + 14;
        sound.tone(1320, 450, 0.28, 0.05);
        say("The lamps sting. Better in the dark.", 2.4);
      }
    }
    if (state !== "feed") {
      heartsNear(dt);
      $("dread").style.boxShadow = "inset 0 0 84px rgba(128,14,30," + (0.1 * (story.ache / 100) + 0.55 * ripple).toFixed(3) + ")";
    }
    if (state === "leap") {
      timer += dt;
      const b = beast, t = clamp(timer / 0.36), gap = b.i === 2 ? 0.72 : 0.3, k = t * Math.max(0, 1 - gap / Math.max(0.01, hypot(b.x - from.x, b.z - from.z)));
      p.x = from.x + (b.x - from.x) * k;
      p.z = from.z + (b.z - from.z) * k;
      p.jump = 0.5 * sin(PI * t);
      if (t === 1) {
        p.jump = 0;
        spray(b.x, 0.34, b.z, p.dir, b.i === 2 ? 26 : 10, 2, 1.2);
        state = "feed";
        sip = thought = 0;
        resetInput();
        sound.tone(105, 33, 0.24, 0.4);
        if (b.i === 2) {
          // It goes down across you, throat uppermost.
          b.dir = p.dir + PI / 2;
          b.x = p.x + 1.75 * sin(p.dir) - 0.6 * sin(b.dir);
          b.z = p.z - 1.75 * cos(p.dir) + 0.6 * cos(b.dir);
        }
      }
      return;
    }
    if (state === "feed") return feedStep(dt);
    if (state === "seek" && beast) {
      animalStep(dt);
      listenStep(dt);
    }
    if (story.carrying) {
      const r = rigs[kind()].g;
      r.visible = true;
      r.position.set(p.x + 0.3 * cos(p.dir), 0.74, p.z + 0.3 * sin(p.dir));
      r.rotation.set(0.9, -p.dir, 0, "YXZ");
      state ||= "carry";
    }
    if (state === "spent" && beast) poseSpent();
    if (nell) {
      if (state === "escort" && (dist(nell, p) < 3 || dist(p, mark) < 1.7) && dist(nell, mark) > 0.45) walk(nell, mark, 1.22, dt);
      else {
        nell.speed = 0;
        if (dist(nell, p) < 7) nell.dir += clamp(delta(angle(nell, p), nell.dir), -dt * 3, dt * 3);
      }
    }
  }
  function poseSpent() {
    const r = rigs[2];
    r.g.visible = true;
    r.g.position.set(beast.x, 0.22, beast.z);
    r.g.rotation.set(0, -beast.dir, (-PI / 2) * 0.95, "YXZ");
  }
  function feedingPose() {
    const rig = p.model;
    if (story.carrying && state !== "feed") {
      rig.arms[1][0].rotation.x = 0.52;
      return;
    }
    if (state !== "feed") return;
    const deep = 0.06 * sin(roomTime * 5);
    if (beast.i === 2) {
      rig.spine.rotation.x = -1.02 + deep;
      rig.head.rotation.x = -0.36;
      rig.arms[0][0].rotation.x = 0.9;
      rig.arms[1][0].rotation.x = 1.04;
    } else {
      // Bent over cupped hands, the way you would eat if you were ashamed of it.
      rig.spine.rotation.x = -0.52 + deep;
      rig.head.rotation.x = -0.62;
      for (const [k, arm] of rig.arms.entries()) {
        arm[0].rotation.x = 0.95;
        arm[0].rotation.z = (k ? -1 : 1) * 0.28;
        if (arm[1]) arm[1].rotation.x = 1.15;
      }
    }
  }
  function portrait() {
    p.model.root.visible = true;
    if (state === "feed") {
      // Close, and a little to one side. Nobody should be watching this.
      const small = beast.i < 2, f = p.dir + (small ? 0.85 : 1.15) + 0.1 * sip, far = small ? 1.75 : 3.1;
      const at = { x: p.x + 0.2 * sin(p.dir), z: p.z - 0.2 * cos(p.dir) };
      let best = f, far_ = far;
      search: for (const k of [1, 0.72]) for (const o of [0, -1.7, -0.5, -1.2, 0.8, 2.4]) {
        const q = { x: at.x + far * k * sin(f + o), z: at.z - far * k * cos(f + o) };
        if (!clear(at, q, 0.12, 0.9)) continue;
        best = f + o;
        far_ = far * k;
        break search;
      }
      cam.position.set(at.x + far_ * sin(best), (small ? 1.05 : 1.35) - 0.12 * sip, at.z - far_ * cos(best));
      cam.lookAt(at.x, small ? 0.85 : 0.6, at.z);
      cam.updateMatrixWorld();
      return;
    }
    if (!nell || (state !== "talk" && !(state === "escort" && together() && story.escort === 3))) return;
    const f = angle(nell, p) + 0.72;
    p.model.root.visible = false;
    cam.position.set(nell.x + 1.28 * sin(f), 1.59, nell.z - 1.28 * cos(f));
    cam.lookAt(nell.x, 1.52, nell.z);
    cam.updateMatrixWorld();
  }
  const keepers = {
    late2: "“You’re not buying food,” says Sefa. “You’re just looking at it. People do that when they’re grieving. Who was it?”",
    hair2: "Mama Ife takes one look. “Your scalp’s stopped,” she says. “I can’t explain it to you. Hair knows. Yours has stopped.”",
    pawn2: "“You’ve stopped blinking,” says Mr. Quill, not unkindly. “Try to remember to do that in front of people.”",
    tailor3: "“Something for the evenings,” says Celestine Vesper. “Yes. You’ll be wanting something for the evenings.”",
    thrift3: "“Did you do something to your eyes?” says Juno. “It’s good. It’s a lot. But it’s good.”",
    pawn4: "“She was in. Your friend in grey. She looked at that brass fare of yours through my window for a full minute, and it wasn’t even in here.”",
    late4: "“Two people asked me for garlic today,” says Sefa. “Not for cooking. I’ve put the price up.”",
  };
  function keeperLine(k) {
    const id = k + hn();
    if (story?.ch !== 3.5 || !keepers[id] || done("k" + id)) return null;
    note_("k" + id);
    return keepers[id];
  }
  return {
    portrait, start, wake, tick, pose: feedingPose, goals, clear: clearScene, petStep, pin, crowd, keeperLine, adopt,
    busy: () => state === "feed" || state === "leap",
    get beast() { return beast; },
    get state() { return state; },
    label: () => nights[hn()].day,
  };
})();
