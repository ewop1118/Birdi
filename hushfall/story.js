const locals = [
  { name: "Nell", order: "Ginger ale" },
  { name: "Oren", order: "Coffee" },
  { name: "Bea", order: "Lemon soda" },
  { name: "Ivo", order: "Tonic" },
];
const chapters = [
  { n: 1, name: "Normal Life", start: "town" },
  { n: 4, name: "The Hunt", start: "hunt" },
];
let chapterReplay = false;
const slot = "hushfall.quay.1";
let saveData = {},
  story = null,
  human = null,
  originalPlayer = null,
  storyActors = [],
  pet = null,
  marks = [],
  canSave = true;
try {
  saveData = JSON.parse(localStorage.getItem(slot) || "{}");
} catch (e) {
  canSave = false;
}
function persist() {
  if (!story) return;
  saveData = story;
  if (chapterReplay) return;
  try {
    localStorage.setItem(slot, JSON.stringify(saveData));
  } catch (e) {
    canSave = false;
  }
}
function front() {
  $("evolve").hidden = !saveData.evolution;
  $("menu").classList.add("front");
  $("newGame").hidden = !saveData.ch;
  $("newGame").onclick = () => panel("New game", "Starting a new game replaces your campaign when you choose a job. Continue?", [
    ["Cancel", () => {}],
    ["New game", () => openCreator(chooseJob)]
  ], true);
  $("begin").hidden = false;
  $("begin").textContent = saveData.ch ? "Continue" : "New story";
  $("play").textContent = "The Hunt";
  $("copy").textContent =
    "Four regulars. One last round. And every night, on the walk home, footsteps that stop when yours do.";
  $("begin").onclick = () =>
    saveData.ch
      ? launch(saveData.ch, true)
      : openCreator(chooseJob);
  $("select").onclick = chapterSelect;
  $("character").onclick = () => openCreator();
}
function hideFront() {
  $("evolve").hidden = true;
  $("newGame").hidden = true;
  $("begin").hidden = true;
  $("menu").classList.remove("front");
  $("eyebrow").textContent = "Chapter IV · The Hunt";
}
function storyLocked() {
  return !$("overlay").hidden || atlas.open;
}
function indoors() {
  return !!story && ["bar", "flat", "shop"].includes(story.room);
}
function dismiss() {
  $("overlay").hidden = true;
  $("choices").replaceChildren();
  $("extra").replaceChildren();
  resetInput();
}
function panel(who, text, buttons, center = false) {
  dismiss();
  $("overlay").hidden = false;
  $("overlay").className = center ? "center" : "";
  $("speaker").textContent = who;
  $("line").textContent = text;
  for (let [label, act] of buttons) {
    let el = document.createElement("button");
    el.textContent = label;
    el.onclick = () => {
      dismiss();
      act();
    };
    $("choices").append(el);
  }
}
function chapterSelect() {
  let options = chapters.map((o) => [
    (o.n === 3.5 ? "Interlude" : ["", "I", "II", "III", "IV"][o.n]) + " · " + o.name,
    () => {
      chapterReplay = true;
      const {job, pet, petLook, name, cash, owned, goods} = saveData;
      saveData = JSON.parse(JSON.stringify({job, pet, petLook, name, cash, owned, goods}));
      if (o.n === 1 && mode === "title") openCreator(chooseJob);
      else launch(o.n);
    },
  ]);
  panel(
    "Hushfall",
    "Replay a chapter · Your main save stays untouched. Reload to return.",
    options.concat([
      [
        "Back",
        () => {
          if (mode === "story") storyPause();
        },
      ],
    ]),
    true,
  );
}
function storyPause() {
  if (storyLocked()) return;
  resetInput();
  sound.ctx?.suspend();
  panel(
    "Paused",
    chapterReplay ? "Replay · Title returns to your main save." : canSave
      ? "Your progress is saved on this device."
      : "This browser can’t store saves.",
    [
      ["Resume", () => sound.start()],
      ["Chapters", chapterSelect],
      [daily.on() ? "Restart day" : "Restart chapter", () => story.ch===4.5 ? humanity.begin(true) : daily.on() ? daily.again() : launch(story.ch)],
      ["Title", () => location.reload()],
    ],
    true,
  );
}
function leaveStory() {
  afterBite.restore();
  flatLife.leave();
  firstHunger.clear();
  humanity.clear();
  echoes.clearLayer();
  clearShift();
  clearWalk();
  if (!story) return;
  if (pet) {
    destroyPet();
    pet = null;
  }
  if (human) human.root.visible = false;
  if (wren) wren.model.root.visible = false;
  daily.clearGlimpse();
  duskLight(0);
  clearCrowd();
  clearShop();
  showDecor();
  hide(purse, true);
  posters.visible = true;
  dropMesh.visible = spotMesh.visible = true;
  for (let a of storyActors) a.model.root.visible = false;
  for (let room of Object.values(rooms)) room.visible = false;
  city.visible = true;
  castOverride = null;
  p.model = originalPlayer;
  p.model.root.visible = true;
  for (let a of people) a.model.root.visible = !a.hidden;
  stains.visible = true;
  $("storyLayer").hidden = true;
  document.body.classList.remove("human");
  $("storyLabel")?.remove();
  $("waymarks").replaceChildren();
  $("action").hidden = false;
  $("action").className = "";
  $("dread").style.cssText = "";
  $("pulse").style.opacity = 0;
  story = null;
}
function launch(n, resume = false) {
  if (n===4 && resume && humanity.due) return humanity.begin();
  dismiss();
  hideFront();
  if (n===5) {restart();return;}
  if (n === 4) {
    restart({resume});
    if (resume && town().night === 1) hunger += saveData.firstCost || 0;
    return;
  }
  if (mode !== "story") {restart({preparingStory:true});cathedral.clearRoom();}
  // Starting a later chapter over keeps the life that led up to it.
  const kept = {};
  if (n > 1 && !resume)
    for (const k of ["notes", "close", "heard", "trust", "visits", "found", "told", "praised", "spent", "earned", "choreBook", "whistle"]) if (saveData[k]) kept[k] = saveData[k];
  story = resume
    ? saveData
    : {
        ch: n,
        room: chapters.find((c) => c.n === n).start,
        night: 1,
        met: n > 1 ? [true, true, true, true] : [],
        petLook: n === 1 ? undefined : saveData.petLook,
        pet: n === 1 ? null : saveData.pet || "cat",
        name: n === 1 ? "" : saveData.name || "Pip",
        bond: n > 1 ? 2 : 0,
        served: [],
        sanity: 100,
        trust: [2, 2, 2, 2, 2, 2],
        reports: [],
        job: nextJob ?? saveData.job ?? 0,
        // A replay borrows the campaign's purse. A new game starts with forty pounds.
        cash: ((chapterReplay || n > 1) && saveData.cash) || 40,
        owned: ((chapterReplay || n > 1) && saveData.owned) || {},
        goods: ((chapterReplay || n > 1) && saveData.goods) || {},
        ...kept,
      };
  wallet.tidy();
  if (!human) {
    originalPlayer = p.model;
    human = person(0xe1c99c, false, 5);
    storyActors = locals.slice(0, 4).map((o, i) => ({
      x: -3 + i * 2,
      z: -1.91,
      dir: PI,
      model: person(routes[i][0], false, i),
      speed: 0,
    }));
  }
  nextJob = null;
  if (resume) daily.adopt();
  else if (n < 3) daily.begin(n);
  originalPlayer.root.visible = false;
  human.root.visible = true;
  p.model = human;
  people.forEach((a) => (a.model.root.visible = false));
  stains.visible = posters.visible = false;
  dropMesh.visible = spotMesh.visible = false;
  if (dogRig) dogRig.root.visible = false;
  $("storyLayer").hidden = false;
  $("menu").hidden = true;
  $("hud").hidden = false;
  document.body.classList.add("hunting", "human");
  $("action").hidden = false;
  $("action").className = "";
  $("pulse").style.opacity = 0;
  if (!$("storyLabel")) {
    let e = document.createElement("span");
    e.id = "storyLabel";
    $("alerts").append(e);
  }
  cityWatch.clearAll();
  empire.clearAll();
  mode = "story";
  sound.start();
  setupRoom(resume);
  previous = performance.now();
}
let roomTime = 0,
  walkTo = null,
  asideEnd = 0,
  effect = "",
  effectTime = 0,
  current = null;
let asideRoom = 0;
function say(line, time = 3) {
  $("aside").textContent = line;
  asideRoom = line ? ($("aside").offsetHeight || 0) + 4 : 0;
  asideEnd = roomTime + time;
}
function hush() {
  $("aside").textContent = "";
  asideRoom = 0;
}
function setupRoom(resume = false) {
  afterBite.restore();
  flatLife.leave();
  spotMesh.visible=false;
  firstHunger.clear();
  humanity.clear();
  echoes.clearLayer();
  clearShift();
  clearWalk();
  resetInput();
  resetView();
  walkTo = current = streetCorner = streetGoal = null;
  roomTime = 0;
  for (const s of speech) s.el.remove();
  speech = [];
  clearCrowd();
  story.lastWrite = 0;
  effect = "";
  effectTime = 0;
  hush();
  $("waymarks").replaceChildren();
  marks = [];
  $("dread").style.cssText = "";
  for (let group of Object.values(rooms)) group.visible = false;
  storyActors.forEach((a) => (a.model.root.visible = false));
  clearShop();
  if (pet) pet.root.visible = false;
  city.visible = !indoors();
  daily.clearGlimpse();
  duskLight(story.room === "town" ? (daily.still() ? 0.35 : 1) : 0);
  if (story.ch===4.5 && city.visible) humanity.locks();
  let bar = story.room === "bar";
  castOverride = [p];
  seatCast();
  Object.assign(p, {
    x: bar ? -2.85 : 0,
    z: bar ? 1.57 : 2.72,
    dir: 0,
    yaw: 0,
    speed: 0,
    low: 0,
    reach: 0,
    land: 0,
    jump: 0,
    load: 0,
    air: 0,
    pitch: 0.12,
  });
  if (story.room==="echo") echoes.start();
  else if (story.room==="vigil") humanity.service();
  else if (story.ch === 3.5 && !indoors()) firstHunger.start();
  else if (indoors()) {
    roomMesh(story.room).visible = true;
    if (story.room === "shop") setupShop(resume);
    else if (bar) {
      if(!afterBite.state())chores.plan();
      if (!story.served.some(Boolean) && !chores.goal())
        say("Tap a name or walk up to the counter.", 4);
      storyActors.forEach((a, i) => {
        if (streetJob() || (story.ch===4.5 && humanity.absent(i))) return;
        Object.assign(a, { x: -3 + i * 2, z: -1.91, dir: PI, gesture: false });
        a.model.root.visible = true;
        castOverride.push(a);
      });
    } else if (story.petLost || story.ch===4.5) { /* empty flat */ }
    else if (!story.pet) pickPet();
    else showPet();
    if(story.room==="flat")flatLife.enter();
    if (story.room === "flat" && daily.on() && story.pet) daily.wake();
    if (story.room === "flat" && story.ch === 3.5) firstHunger.wake();
  } else if (story.room === "shift") {
    outsideSetup(resume);
    setupShift(resume);
  } else {
    outsideSetup(resume);
    if (story.room === "town") daily.townSetup();
  }
  if (resume && story.position) Object.assign(p, story.position);
  persist();
  storyFrame(0);
}
function room(name) {
  story.room = name;
  story.position = null;
  setupRoom();
}
function destroyPet() {
  scene.remove(pet.root);
  pet.root.traverse((o) => o.material?.dispose());
}
function showPet() {
  if (pet) destroyPet();
  pet = animal(story.pet, story.petLook);
  pet.root.position.set(-1.62, 0.052, -0.78);
  if (story.ch === 3) {
    silence();
    return;
  }
  if (story.phase === "wake" || story.ch === 3.5) return;
  say(story.name + " hears the key and comes running.");
  if (story.ch === 2)
    say(
      story.name +
        (story.night === 1
          ? " stares past me at the window."
          : " won’t turn away from the empty chair."),
      6,
    );
}
function pickPet() {
  panel(
    "The upstairs flat",
    "The shelter calls. Both need a home. Who’s coming upstairs?",
    [
      ["Cat", () => namePet("cat")],
      ["Dog", () => namePet("dog")],
    ],
  );
}
function namePet(kind) {
  if (pet) destroyPet();
  pet = null;
  const look = {coat:0, pattern:0, collar:0};
  panel("A new flatmate", "What should I call you?", [
    [
      "Bring home",
      () => {
        story.pet = kind;
        story.petLook = look;
        story.name = input.value.trim().slice(0, 16) || "Pip";
        showPet();
        persist();
      },
    ],
    ["Choose again", pickPet],
  ]);
  const input = document.createElement("input");
  input.maxLength = 16;
  input.placeholder = "Pip";
  input.setAttribute("aria-label", "Pet name");
  const controls = document.createElement("div");
  controls.className = "pet-options";
  const portrait = document.createElement("canvas");
  portrait.width = portrait.height = 192;
  portrait.setAttribute("aria-label", kind + " preview");
  controls.append(portrait, input);
  $("extra").append(controls);

  // Draw only on selection changes, using the same model and WebGL context as play.
  function preview() {
    const stage = new T.Scene();
    stage.background = new T.Color(0x20333f);
    const model = animal(kind, look);
    stage.add(model.root);
    const size = kind === "cat" ? .51 : .62;
    const camera = new T.OrthographicCamera(-size,size,size,-size,.1,10);
    const y = size * .72;
    camera.position.set(-2, y + .86, -2.5);
    camera.lookAt(0,y,0);
    const source = renderer.domElement;
    const side = Math.min(source.width,source.height);
    try {
      renderer.setViewport(0,0,side/renderer.getPixelRatio(),side/renderer.getPixelRatio());
      renderer.render(stage,camera);
      portrait.getContext("2d").drawImage(source,0,source.height-side,side,side,0,0,192,192);
    } finally {
      renderer.setViewport(0,0,source.width/renderer.getPixelRatio(),source.height/renderer.getPixelRatio());
      model.root.traverse(o => o.material?.dispose());
    }
  }
  for (const [key,label,options] of [
    ["coat","Coat",petCoats], ["pattern","Markings",[["Classic"],["Blaze"],["Stripes"],["Patches"]]],
    ["collar","Collar",petCollars],
  ]) {
    const button = document.createElement("button");
    const update = () => button.textContent = label + " · " + options[look[key]][0] + " ›";
    button.onclick = () => {
      look[key] = (look[key]+1)%options.length;
      update();
      preview();
    };
    update();
    controls.append(button);
  }
  preview();
}
// Beside the bowl, out of the way of whoever is pouring.
const bowlSide = { x: 1.94, z: -0.56 };
function petTick(dt) {
  if (story.ch === 3) return;
  if (story.ch === 3.5) return firstHunger.petStep(dt);
  if (!pet?.root.visible) return;
  const v = pet.root.position;
  let bowl = effect === "food" && roomTime < effectTime;
  const side = p.x > 3 ? -1 : 1;
  let goal = bowl
    ? bowlSide
    : { x: p.x + 0.79 * side, z: p.z + 0.11 };
  let d = dist(v, goal),
    f = angle(v, goal);
  let step = Math.min(
    Math.max(0, d - (bowl ? 0.08 : 0.04)),
    dt * (story.pet === "cat" ? 2.42 : 2.99),
  );
  if (step > 0.001) {
    v.x += sin(f) * step;
    v.z -= cos(f) * step;
  }
  pet.root.rotation.y = step > 0.001 ? -f : -angle(v, bowl ? { x: 2.63, z: -0.56 } : p);
  pet.tail.rotation.z = sin(roomTime * 10) * 0.67;
  if (story.ch === 2 && story.phase !== "wake" && roomTime > 1.4 && !bowl && effect !== "pet") {
    pet.root.rotation.y = 0;
    pet.tail.rotation.z = 0.2;
    pet.head.rotation.x = 0.44;
    return;
  }
  pet.legs.forEach(
    (m, i) =>
      (m.rotation.x =
        step > 0 ? sin(roomTime * 14 + (i % 3 ? PI : 0)) * 0.49 : 0),
  );
  pet.head.rotation.x =
    bowl && d < 0.4
      ? -0.95 + 0.08 * sin(roomTime * 12)
      : 0.21 + 0.11 * cos(roomTime * 3);
  pet.body.position.y =
    effect === "pet" && effectTime > roomTime
      ? 0.07 * Math.abs(sin(roomTime * 10))
      : 0;
}
function afterShift() {
  if (story.ch===4.5) {
    story.paidAt=town().night;
    return paySlip(humanity.finish);
  }
  if (daily.on()) return daily.clockOut();
  // Chapter one ends its shift with an ordinary walk home. Mostly ordinary.
  story.event = 0;
  room("walk");
}
function rest() {
  if (story.ch === 1) {
    story.ch = 2;
    room("walk");
    return;
  }
  if (chapters.some((c) => c.n === story.ch + 1)) launch(story.ch + 1);
  else
    panel(
      "Shift complete",
      story.name + " falls asleep on your sleeve. The city goes quiet.",
      [
        ["The Hunt", () => launch(4)],
        ["Chapters", chapterSelect],
      ],
    );
}
function objectives() {
  if(afterBite.state())return afterBite.goals();
  if(story.room==="flat"&&story.ch===4.5)return [[{label:"Leave",action:"Leave",x:4.64,z:1.42,r:1.4,y:1.6,act:humanity.finish},flatLife.goal()],"Leave for the night"];
  const result=storyObjectives();
  if(story.room==="flat"&&story.ch!==3&&story.pet)result[0].push(flatLife.goal());
  return result;
}
function storyObjectives() {
  if (story.room==="echo") return echoes.goals();
  if (story.room==="vigil") return humanity.goals();
  if (story.room==="shop") return shopGoals();
  if (story.ch === 3.5) return firstHunger.goals();
  if (story.ch === 3) return trailGoals();
  if (bench) return [[], bench.hint()];
  if (story.room === "town") return daily.townGoals();
  if (story.room === "flat" && daily.on()) return story.pet ? daily.flatGoals() : [[], ""];
  if (story.room === "shift") return shiftGoals();
  if (story.room === "walk" || (story.ch === 2 && story.room === "flat")) return walkGoals();
  if (story.room === "bar") {
    const duty = chores.goal();
    if (duty) return duty;
    let list = [];
    // Some jobs happen out on the streets. Collect what you need first.
    if (streetJob() && !shiftDone())
      return [
        [
          {
            label: jobs[jobIndex()].pick,
            action: jobs[jobIndex()].verb,
            x: 0.8,
            z: 0.15,
            y: 1.75,
            pz: -1,
            r: 1.5,
            act: () => {
              sound.tone(1700, 1200, 0.08, 0.08);
              sound.tone(2100, 1500, 0.07, 0.06, 0.07);
              room("shift");
            },
          },
        ],
        jobs[jobIndex()].task,
      ];
    locals.slice(0, 4).forEach((o, i) => {
      if (!story.served[i])
        list.push({
          label: locals[who(i)].name,
          action: story.rota?.ready.includes(i) ? "Hand over" : jobs[jobIndex()].verb,
          x: -3 + i * 2,
          z: 0.15,
          y: 2.25,
          pz: -1.92,
          r: 1.52,
          act: () => workWith(i, story.rota?.ready.includes(i)),
        });
    });
    // Hold the door for a moment, long enough to notice the window.
    if (!list.length && story.ch === 1 && story.day === 3 && !story.peeked && (story.peek || 0) < 2.8)
      return [[], "That’s everyone"];
    if (!list.length)
      list.push({
        label: "Home",
        action: "Leave",
        x: 4.87,
        z: 1.54,
        y: 2.3,
        r: 1.5,
        act: afterShift,
      });
    return [
      list,
      list.length && list[0].label === "Home"
        ? "Clock out at the side door"
        : jobs[jobIndex()].task + " · " +
          story.served.filter(Boolean).length +
          " / 4",
    ];
  }
  if (story.room === "flat") {
    let o = {
      x: 2.47,
      z: 0.04,
      y: 0.74,
      r: 1.48,
      label: "Bowl",
      action: "Fill bowl",
      act: () => {
        story.fed = true;
        story.bond++;
        effect = "food";
        effectTime = roomTime + 3.2;
        sound.tone(570, 245, 0.23, 0.14);
        say(story.name + " always saves the last bite.");
        persist();
      },
    };
    if (story.fed) {
      let v = pet?.root.position || p;
      o = {
        x: v.x,
        z: v.z,
        r: 1.28,
        y: 1.07,
        label: story.name,
        action: "Pet",
        act: () => {
          story.petted = true;
          story.bond++;
          effect = "pet";
          effectTime = roomTime + 2.45;
          say(
            story.name +
              (story.pet === "cat"
                ? " presses a warm forehead into my hand."
                : " drops a paw into my palm."),
          );
          sound.tone(story.pet === "cat" ? 88 : 211, 63, 0.75, 0.22);
          persist();
        },
      };
    }
    if (story.petted)
      o = {
        x: -3.53,
        z: -0.48,
        r: 1.55,
        y: 1.43,
        pz: -2.15,
        label: "Bed",
        action: "Sleep",
        act: rest,
      };
    return [
      [o, wardrobe()],
      !story.fed
        ? "Fill the bowl for " + story.name
        : !story.petted
          ? "Give " + story.name + " some attention"
          : "Get some sleep",
    ];
  }
  return outsideGoals();
}
function storyAct() {
  if (storyLocked()) return;
  if (bench) {
    bench.again?.();
    return;
  }
  if (cab) {
    horn();
    return;
  }
  if (!current) return;
  if (dist(current, p) <= current.r) {
    walkTo = null;
    current.act();
  } else walkTo = current;
}
function markerUI() {
  measureBar();
  let [list, text] = objectives();
  show($("task"), "text", text);
  // The wardrobe only takes the button when nothing in the story is in reach.
  const near = (a, b) => dist(p, a) - dist(p, b),
    main = list.filter((o) => !o.extra).sort(near)[0],
    aside = list.filter((o) => o.extra && !o.manual && dist(p, o) <= o.r).sort(near)[0];
  current = aside && !(main && dist(p, main) <= main.r) ? aside : main;
  const btn = $("action");
  hide(btn, bench ? !bench.again : !current && !cab);
  if (bench || cab) show(btn, "text", bench ? "Start over" : "Horn");
  else if (current)
    show(
      btn,
      "text",
      dist(current, p) <= current.r ? current.action : "Approach",
    );
  while (marks.length < list.length) {
    let tag = document.createElement("button");
    $("waymarks").append(tag);
    marks.push(tag);
  }
  const placed = [];
  marks.forEach((el, i) => {
    let o = list[i];
    hide(el, !o || o.quiet);
    if (!o || o.quiet) return;
    el.classList.toggle("duty", !!o.duty);
    show(el, "text", o.label);
    let v = new T.Vector3(o.x, o.y, o.pz ?? o.z).project(cam);
    let x = (1 + v.x) * 50,
      y = (1 - v.y) * 50;
    if (v.z > 1) {
      x = sin(angle(p, o) - p.yaw) > 0 ? 91 : 9;
      y = 44;
    }
    // Leave the corner map its corner.
    const low = (100 * (barBottom + 46 + asideRoom)) / innerHeight,
      map = $("minimap").hidden ? null : $("minimap").getBoundingClientRect();
    if (map && y * innerHeight < (map.bottom + 48) * 100)
      x = Math.max(x, (100 * (map.right + el.offsetWidth / 2 + 8)) / innerWidth);
    // And the shift list its side.
    const side = coach.corner, half = el.offsetWidth / 2 + 8;
    if (side && y * innerHeight < (side.bottom + 48) * 100) {
      if (side.left < innerWidth / 3) x = Math.max(x, (100 * (side.right + half)) / innerWidth);
      else x = Math.min(x, (100 * (side.left - half)) / innerWidth);
    }
    const pad = o.duty ? Math.max(9, 50 * (el.offsetWidth + 28) / innerWidth) : 9;
    x = clamp(x, pad, 100 - pad);
    y = clamp(y, low, 65);
    // Nor should a name sit on the purse.
    if ((x * innerWidth) / 100 + half > innerWidth - 118 && !purse.hidden) y = Math.max(y, (100 * (barBottom + 104)) / innerHeight);
    // Two names in the same place stack instead of covering each other.
    const w = (100 * (el.offsetWidth || 70)) / innerWidth + 0.6, h = (100 * (el.offsetHeight || 40)) / innerHeight + 1;
    for (let k = 0; k < 4; k++) {
      const hit = placed.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2);
      if (!hit) break;
      y = hit.y + (hit.h + h) / 2;
    }
    placed.push({ x, y, w, h });
    show(el, "left", x.toFixed(1) + "%");
    show(el, "top", y.toFixed(1) + "%");
    el.onclick = () => {
      current = o;
      storyAct();
    };
  });
}
// Keep the next corner until it is reached or a vehicle moves us off course.
let streetGoal=null, streetCorner=null, cornerUntil=0;
function nextCorner() {
  if (clear(p,walkTo,.32)) return walkTo;
  if (streetGoal!==walkTo || !streetCorner || roomTime>=cornerUntil ||
      dist(p,streetCorner)<.15 || !clear(p,streetCorner,.32)) {
    streetGoal=walkTo;
    streetCorner=route(p,walkTo).find(o=>dist(o,p)>.15) || walkTo;
    cornerUntil=roomTime+.65;
  }
  return streetCorner;
}
function storyStep(dt) {
  if (bench) {
    roomTime += dt;
    benchStep(dt);
    if (roomTime > asideEnd) hush();
    return;
  }
  if (cab) {
    drive(dt);
    if (roomTime > asideEnd) hush();
    return;
  }
  roomTime += dt;
  const bar_ = story.room === "bar";
  const inputX = stick.x + +!!keys.KeyD - !!keys.KeyA,
    inputZ = stick.z + +!!keys.KeyW - !!keys.KeyS;
  let m = clamp(hypot(inputX, inputZ)),
    f = p.yaw + atan2(inputX, inputZ);
  if (bar_ && !biting() && !afterBite.state()) {
    if (!chores.goal()) windowWatcher(dt);
    chatterStep(dt);
  }
  if (story.ch === 3.5 && firstHunger.busy()) {
    firstHunger.tick(dt);
    return;
  }
  if (glance || biting()) m = 0;
  else if (m > 0.08) walkTo = null;
  if (walkTo && !glance && !biting()) {
    if (dist(p, walkTo) < (walkTo.stop ?? Math.min(0.47, walkTo.r * 0.8))) {
      let a = walkTo;
      walkTo = null;
      a.act();
      return;
    }
    const waypoint = indoors() || story.room==="echo"
      ? walkTo
      : nextCorner();
    f = angle(p, waypoint);
    m = 0.76;
  }
  let oldX=p.x, oldZ=p.z,
    step = 2.65 * m * dt;
  if (m > 0.06) {
    if (indoors()) {
      let q = plus(p, f, step);
      p.x = clamp(q.x, -5.22, 5.25);
      p.z = clamp(
        q.z,
        story.room === "bar" || story.room === "shop"
          ? -0.03
          : p.x < -2.37
            ? -0.78
            : p.x > 1.72
              ? -1.45
              : -2.64,
        3.7,
      );
    } else if(story.room==="echo") echoes.moveOld(f,step);
    else humanStreetMove(dt, f, story.ch === 3.5 && p.low ? 0.38 : m);
    p.dir += clamp(delta(f, p.dir), -dt * 9, dt * 9);
  }
  p.speed = dt ? hypot(p.x-oldX,p.z-oldZ) / dt : 0;
  if (indoors()) {
    p.yaw = 0;
    p.low = 0;
    if (effect === "pet" && roomTime < effectTime && m < 0.06) {
      p.dir = angle(p, pet.root.position);
      p.low = 0.8;
    }
    if (story.room === "flat" && !story.petLost && story.ch!==4.5) petTick(dt);
  } else if(story.room==="echo") echoes.tick();
  else if (story.room==="vigil") humanity.vigilTick();
  else if (story.ch === 3.5) firstHunger.tick(dt);
  else outsideStep(dt);
  if (!indoors()) daily.tick(dt);
  if (roomTime > asideEnd) hush();
  if (story && roomTime - (story.lastWrite || 0) > 1) {
    savePlace();
  }
}
function savePlace() {
  story.position = { x: p.x, z: p.z, dir: p.dir, yaw: p.yaw };
  story.lastWrite = roomTime;
  persist();
}
function storyFrame(dt) {
  const animDt = storyLocked() ? 0 : dt;
  if (!storyLocked()) {
    while (dt > 0.00001 && mode === "story" && !storyLocked()) {
      let step = Math.min(dt, 1 / 30);
      storyStep(step);
      if (mode === "story" && story.room!=="echo") lifeTick(step);
      dt -= step;
    }
  }
  if (mode !== "story") return;
  elapsed = roomTime;
  const roomIn = indoors(),
    bar = story.room === "bar";
  sound.city.gain.value = story.room === "wood" ? 0.045 : story.ch === 3 && roomIn ? 0 : roomIn ? 0.023 : 0.13;
  for (let a of castOverride) pose(a, animDt);
  afterBite.poseWeak();
  if (story.ch === 3.5 && !roomIn) firstHunger.pose();
  if (roomIn) {
    if(story.room==="flat"&&!(afterBite.state()?.stage>=12))flatLife.draw();
    if (effect === "pet" && roomTime < effectTime && p.speed < 0.1) {
      p.model.spine.rotation.x = -0.96;
      p.model.arms[1][0].rotation.x = 0.92 + 0.13 * sin(roomTime * 12);
    }
    if (story.room === "flat" && effect === "food" && pouring) supperPose();
    if (bench) benchCamera();
    else {
    cam.fov = 51;
    cam.position.set(p.x * 0.65, 3.38, p.z * 0.65 + 5.21);
    cam.lookAt(p.x * 0.65, 1.08, p.z * 0.65 - 1.45);
    cam.updateProjectionMatrix();
    constrainCamera(animDt,roomMesh(story.room).userData.cameraGrid,false);
    }
  } else streetCamera();
  if (story.room==="echo") echoes.view();
  if(story.ch===3.5 && !roomIn) firstHunger.portrait();
  show($("storyLabel"), "text", story.room==="echo" ? "Memory · "+(echoes.count+1)+" / "+echoes.total : story.ch===4.5 ? "Humanity "+humanity.record().score : story.ch === 3.5 ? firstHunger.label() + " · First hunger" : [
    "",
    "I · Normal Life",
    "II · Am I going crazy?",
    "III · The blood trail",
  ][story.ch]);
  if (daily.on()) show($("storyLabel"), "text", dayNames[story.day] + " · " + (story.ch === 1 ? "Normal life" : "Am I going crazy?"));
  show(
    $("time"),
    "text",
    bench?.chore ? (bench.first ? "No rush" : Math.ceil(chores.LIMIT - bench.clock) + "s") : story.ch === 3.5 ? "Hunger " + Math.round(story.ache) : bar ? jobs[jobIndex()].clock : story.room === "flat" ? "Home" : story.room === "shop" ? storefronts[story.shop].short : story.room === "shift" ? jobs[jobIndex()].name : "",
  );
  show($("goal"), "text", daily.on() ? { town: "Evening", bar: "On shift", shift: "On shift", walk: "Late", flat: story.phase === "wake" ? "Afternoon" : "Late", shop: "Evening" }[story.room] || "" : "");
  afterBite.view();
  speech = speech.filter((s) => {
    if (elapsed < s.until && (!roomIn || story.room === "bar")) return true;
    s.el.remove();
    return false;
  });
  speechUI();
  markerUI();
  coach.draw(animDt);
  purseUI();
  atlas.ui();
  showDecor();
  afterHours.tick();
  renderNight();
}
