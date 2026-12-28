chapters.splice(1, 0, { n: 2, name: "Am I Going Crazy?", start: "walk" });
const visions = new T.Group();
scene.add(visions);
let shadeActor,
  eyes,
  glance = null,
  steps = 0;
function clearWalk() {
  if (typeof trailGroup !== "undefined") trailGroup.visible = false;
  visions.visible = false;
  if (shadeActor) shadeActor.model.root.visible = false;
  glance = null;
  steps = 0;
}
function outsideSetup() {
  if (!shadeActor) {
    shadeActor = { model: person(0x09111a), x: 0, z: 0, dir: 0, speed: 0 };
    shadeActor.model.body.traverse((o) => {
      if (o.material) o.material.color.setHex(0x08131c);
    });
    eyes = new T.Group();
    visions.add(eyes);
    for (let s of [-1, 1]) {
      let eye = new T.Sprite(
        new T.SpriteMaterial({ map: halo, color: 0xff1414, depthWrite: false }),
      );
      eye.scale.set(0.34, 0.26, 1);
      eye.position.z = 0.21 * s;
      eyes.add(eye);
    }
  }
  visions.visible = true;
  eyes.visible = false;
  shadeActor.model.root.visible = false;
  castOverride.push(shadeActor);
  if (story.ch === 3) {
    startTrail();
    return;
  }
  Object.assign(p, { x: 0, z: -21, yaw: PI, dir: PI });
  story.event ??= 0;
  say(
    [
      "",
      "Another pair of footsteps. Try stopping.",
      "I left the bar early. Same footsteps.",
      "I can hear them over my own.",
    ][story.night],
    5,
  );
}
function humanStreetMove(dt, f, m) {
  let run =
    m > 0.88 &&
    (keys.ShiftLeft || keys.ShiftRight || hypot(stick.x, stick.z) > 0.88);
  let d = dt * (run ? S.run : m < 0.55 ? S.creep : S.walk);
  move(p, sin(f) * d, -cos(f) * d);
  if (walkTo) p.yaw += clamp(delta(f, p.yaw), -dt * 3, dt * 3);
}
function outsideStep(dt) {
  if (story.ch === 3) {
    stalk(dt);
    return;
  }
  p.lit = lightAt(p);
  p.wet = puddles.some((o) => dist(p, o) < 1.42);
  if (p.speed > 0.1) {
    let old = steps;
    steps += (dt * p.speed) / 1.5;
    if (Math.floor(steps) > Math.floor(old)) sound.step(p.wet, 0);
    if (Math.floor(steps + 0.49) > Math.floor(old + 0.49))
      sound.follow(story.night);
  }
  let n = story.night;
  let events = [[-15, "fog"]];
  if (n > 1) events.push([-7, "eyes"]);
  if (n === 3) events.push([-0.5, "roof"]);
  if (story.sanity < 65) events.push([9, "shadow"]);
  let next = events[story.event];
  if (!glance && next && p.z >= next[0]) {
    let kind = next[1],
      roof = kind === "roof",
      windowEyes = kind === "eyes";
    let pos = roof
      ? [6.22, 13.13, 10]
      : windowEyes
        ? [-6.8, 5, -0.46]
        : kind === "fog"
          ? [0, 0, -3]
          : [-4.8, 0, 14];
    glance = { kind, pos, start: roomTime };
    eyes.visible = windowEyes;
    eyes.position.set(...pos);
    Object.assign(shadeActor, { x: pos[0], z: pos[2], speed: 0, dir: 0 });
    shadeActor.model.root.visible = !windowEyes;
    say(
      {
        roof: "Up there. On the roof.",
        eyes: "That window was boarded up.",
        fog: "Is someone waiting for me?",
        shadow: "I heard my name.",
      }[kind],
    );
    sound.tone(255, 51, 0.85, 0.11);
    if (kind === "shadow") sound.scrape();
  }
  if (glance) {
    let t = roomTime - glance.start;
    if (glance.kind === "fog" && t > 1.2) walk(shadeActor, alleyExit, 3.9, dt);
    if (t > 2.45) {
      eyes.visible = false;
      shadeActor.model.root.visible = false;
    }
    if (t > 3.15) {
      glance = null;
      story.event++;
      story.sanity = Math.max(0, story.sanity - 9);
      savePlace();
    }
  }
  $("dread").style.boxShadow =
    "inset 0 0 90px rgba(6,10,27," + (1 - story.sanity / 110) + ")";
}
const alleyExit = { x: 6, z: 0 };
function streetCamera() {
  if (story.ch === 3) {
    trailCamera();
    return;
  }
  camera();
  if (!glance) return;
  const [x, y, z] = glance.pos;
  shadeActor.model.root.position.y = y + 0.055;
  let q = cam.quaternion.clone(),
    t = roomTime - glance.start;
  cam.lookAt(x, y + (eyes.visible ? 0 : 0.91), z);
  cam.quaternion.slerp(q, 1 - clamp(Math.min(t, 3.15 - t) * 2));
  cam.updateMatrixWorld();
}
const calls = [
  [
    "Nell",
    "I’ll stay on the line. Get your keys ready.",
    "Did you double lock it?",
  ],
  ["Oren", "Ha! A vampire? Does he tip?", "I saved you some garlic."],
  [
    "Bea",
    "You sound scared. I can come over.",
    "I left my hall light on for you.",
  ],
  [
    "Ivo",
    "You’ll drive yourself crazy listening for it.",
    "Try walking with the radio on.",
  ],
  [
    "Your boss",
    "You need sleep. I’ll close tomorrow.",
    "I meant it about taking a night off.",
  ],
  [
    "Police",
    "A shadow isn’t a description. Did you see a face?",
    "We checked. The street was empty.",
  ],
];
function callHome() {
  let i = story.night - 1;
  function finish(k, push = false) {
    story.reports[i] = k;
    if (k >= 0) story.trust[k] -= push ? 2 : 1;
    story.sanity = Math.max(0, story.sanity - (k < 0 ? 24 : push ? 18 : 10));
    story.comfort = false;
    story.event = 0;
    if (i === 2) lastDoor();
    else room("flat");
  }
  function tell(k) {
    let a = calls[k],
      again = story.reports.includes(k);
    panel(
      a[0],
      again
        ? story.trust[k] <= 0
          ? "We’ve been through this. Stop calling."
          : a[2] + " It’s happening again?"
        : a[1],
      [
        ["Let it go", () => finish(k)],
        [
          "Insist",
          () =>
            panel(a[0], "I can’t keep doing this. You need help.", [
              ["Hang up", () => finish(k, true)],
            ]),
        ],
      ],
    );
  }
  panel(
    "Outside my door",
    [
      "Someone followed me.",
      "I saw two red eyes in a window.",
      "It followed me across the rooftops.",
    ][i],
    [
      [
        "Call a regular",
        () =>
          panel(
            "Contacts",
            "Who would believe me?",
            locals
              .map((a, k) => [a.name, () => tell(k)])
              .concat([["Back", callHome]]),
            true,
          ),
      ],
      ["Boss", () => tell(4)],
      ["Police", () => tell(5)],
      ["Stay quiet", () => finish(-1)],
    ],
  );
}
function lastDoor() {
  story.ch = 3;
  room("flat");
}
function goal(x, z, label, act, text, y = 1.6) {
  return [[{ x, z, y, r: 1.35, label, action: label, act }], text];
}
function walkGoals() {
  const [list, text] = nightGoals();
  return [story.room === "flat" ? [...list, wardrobe()] : list, text];
}
function nightGoals() {
  if (story.room === "walk") {
    if (glance) return [[], "Watch the street"];
    return goal(home.x, home.z, "Home", callHome, "Walk home · Stop to listen");
  }
  if (!story.comfort)
    return goal(
      pet.root.position.x,
      pet.root.position.z,
      "Comfort",
      () => {
        story.comfort = true;
        story.bond++;
        effect = "pet";
        effectTime = roomTime + 2;
        say(story.name + " finally settles beside me.");
        persist();
      },
      "Stay with " + story.name,
      1,
    );
  return goal(
    -3.5,
    -0.46,
    "Sleep",
    () => {
      let k = story.reports.at(-1),
        a = calls[k];
      panel(
        a ? a[0] + " · Next shift" : "Next shift",
        !a
          ? "Nobody asks. I haven’t told a soul."
          : story.trust[k] <= 0
            ? "Please don’t call again tonight."
            : a[2],
        [
          [
            "Start the shift",
            () =>
              lateShift(() => {
                story.night++;
                room("walk");
              }),
          ],
        ],
      );
    },
    "Get some rest",
  );
}
