chapters.splice(2, 0, { n: 3, name: "The Blood Trail", start: "flat" });
const trailGroup = new T.Group();
scene.add(trailGroup);
const tracks = [
  [-5.7, 15],
  [0, 12],
  [0, 0],
  [11, 0],
  [11, -18.5],
  [22, -20],
  [23, -3],
  [35, -3],
  [35, 10],
  [23, 10],
  [22, 20],
  [12, 18.8],
  [0.5, 20],
  [0.5, 29],
  [0.5, 37],
].map(([x, z]) => ({ x, z }));
let hunted = false,
  bite = -1,
  alertness = 0,
  lastSeen = null,
  ambush = 0;
function silence() {
  pet.root.position.set(0.12, 0.24, -0.55);
  pet.body.rotation.z = PI / 2;
  pet.body.position.x = 0.46;
  pet.tail.rotation.x = 1.5;
  for (let side of [-1, 1]) {
    let dot = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0x532936 }));
    dot.scale.setScalar(0.047);
    dot.position.set(0.184, 0.37, -0.185 + side * 0.058);
    pet.body.add(dot);
  }
  say("No paws on the floor. No sound at all.", 6);
  $("dread").style.background = "#0b162c50";
}
function trailGoals() {
  if (story.room === "flat") {
    if (!story.checked)
      return goal(
        0.12,
        0.16,
        story.name,
        () =>
          panel(
            story.name,
            "I wait for a breath. Nothing. Two little marks under the collar.",
            [
              [
                "Stay a moment",
                () =>
                  panel(
                    "The flat",
                    "I put the bowl away. There’s a line of drops on the stairs.",
                    [
                      [
                        "Take the collar",
                        () => {
                          story.checked = true;
                          persist();
                        },
                      ],
                    ],
                  ),
              ],
            ],
          ),
        "Check on " + story.name,
        0.81,
      );
    return goal(
      3.85,
      2.9,
      "Leave",
      () => room("trail"),
      "Follow the drops downstairs",
    );
  }
  if (biting()) return [[], ""];
  let i = story.track,
    o = tracks[i],
    last = i === tracks.length - 1;
  return goal(
    o.x,
    o.z,
    last ? "Enter" : "Trail",
    () => {
      if (last) {
        bite = roomTime;
        walkTo = null;
        resetInput();
        sound.scrape();
        p.dir = PI;
        savePlace();
      } else {
        story.track++;
        savePlace();
      }
    },
    last
      ? "The lair · Step into the dark"
      : hunted
        ? "It’s close · Break sight or run"
        : "Follow the blood · Freeze in shadow",
    0.83,
  );
}
function buildTrail() {
  const stain = new T.MeshBasicMaterial({ color: 0xba1b30 }),
    stone = new T.MeshBasicMaterial({ color: 0x0d1520 });
  function block(x, y, z, w, h, d, mat) {
    let m = new T.Mesh(cube, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    trailGroup.add(m);
  }
  const drops = [];
  for (let i = 1; i < tracks.length; i++) {
    let a = tracks[i - 1];
    for (let b of route(a, tracks[i])) {
      let n = Math.ceil(dist(a, b) / 0.65);
      for (let k = 0; k < n; k++) {
        let t = k / n,
          x = a.x + (b.x - a.x) * t,
          z = a.z + (b.z - a.z) * t;
        drops.push([x + 0.095 * sin(k * 27), z, 0.092, 0.17]);
        if (!(k % 3)) drops.push([x + 0.16, z + 0.06, 0.06, 0.06]);
      }
      a = b;
    }
  }
  const spill = new T.InstancedMesh(cube, stain, drops.length),
    at = new T.Matrix4();
  drops.forEach(([x, z, w, d], i) =>
    spill.setMatrixAt(i, at.makeScale(w, 0.014, d).setPosition(x, 0.065, z)),
  );
  spill.frustumCulled = false;
  trailGroup.add(spill);
  for (let s of [-1, 1]) {
    for (let z of [33, 36, 39]) {
      block(0.5 + s * 1.95, 2.2, z, 0.36, 4.4, 0.54, stone);
      for (let k = 0; k < 8; k++)
        block(
          0.5 + s * (1.88 - k * 0.23),
          3.5 + k * 0.17,
          z,
          0.34,
          0.5,
          0.56,
          stone,
        );
    }
    for (let k = 0; k < 7; k++) {
      let x = 0.5 + s * (0.87 + 0.15 * k),
        h = 0.24 + 0.14 * sin(k),
        z = 39 + cos(k);
      block(
        x,
        h / 2,
        z,
        0.1,
        h,
        0.1,
        new T.MeshBasicMaterial({ color: 0xcda675 }),
      );
      block(
        x,
        h + 0.06,
        z,
        0.056,
        0.139,
        0.06,
        new T.MeshBasicMaterial({ color: 0xffdb84 }),
      );
    }
  }
  block(0.5, 1, 40.2, 2, 2, 0.61, stone);
}
function startTrail() {
  if (!trailGroup.children.length) buildTrail();
  trailGroup.visible = true;
  story.track ??= 1;
  Object.assign(p, tracks[0], { yaw: 1.1, dir: 1.1, pitch: 0.23 });
  bite = -1;
  lastSeen = null;
  alertness = 0;
  ambush = 0;
  Object.assign(shadeActor, tracks[Math.min(tracks.length - 1, story.track + 1)], {
    dir: PI,
    speed: 0,
    path: [],
    dest: null,
  });
  shadeActor.model.root.visible = true;
  say("Something’s following me. I can’t fight it.", 4);
}
function biting() {
  return story.ch === 3 && story.room === "trail" && bite >= 0;
}
function stalk(dt) {
  let a = shadeActor;
  if (biting()) {
    let t = roomTime - bite;
    a.x = p.x;
    if (t < 0.65) {
      a.x = p.x;
      a.z = p.z + 2.5 - 2.03 * clamp(t / 0.64);
      a.dir = 0;
    } else if (t < 1.5) {
      a.z = p.z + 0.47;
      a.dir = 0;
    } else if (t > 3.4 && !storyLocked()) {
      panel(
        "Before dawn",
        "Two punctures in my neck. I hear five hearts in the fog. None of them is mine.",
        [
          [
            "Rise",
            () => {
              story.ch = 4;
              story.room = "hunt";
              persist();
              launch(4);
            },
          ],
        ],
      );
    }
    $("dread").style.background = "rgba(0,0,0," + clamp((t - 1.3) * 1.5) + ")";
    return;
  }
  p.lit = lightAt(p);
  p.wet = puddles.some((o) => dist(p, o) < 1.42);
  p.low += ((p.speed < 1.7 ? 0.8 : 0) - p.low) * dt * 6;
  let d = dist(p, a);
  if (d > 17 && story.track < tracks.length - 1) {
    let point = tracks[story.track];
    if (dist(p, point) > 6) Object.assign(a, point);
  }
  a.dir = angle(a, p);
  let s = sense(a),
    found = s.seen || s.noise > 0.1;
  alertness = clamp(alertness + dt * (found ? 0.48 + s.strength : -0.68));
  // Two thresholds keep the warning from flickering.
  hunted = alertness > (hunted ? 0.12 : 0.42);
  if (found && (!lastSeen || dist(lastSeen, p) > 0.45))
    lastSeen = { x: p.x, z: p.z };
  if (ambush > 0) {
    ambush -= dt;
    a.speed = 0;
    a.model.root.visible = false;
    if (ambush <= 0) {
      Object.assign(a, tracks[Math.min(tracks.length - 1, story.track + 1)]);
      a.model.root.visible = true;
    }
  } else if (s.d < S.pounce && found && alertness > 0.54) {
    sound.scrape();
    say("Claws catch my coat. I slip free.");
    ambush = 3;
    alertness = 0;
    lastSeen = null;
  } else if (lastSeen && dist(a, lastSeen) > 0.8)
    walk(a, lastSeen, alertness > 0.6 ? 4.6 : 1.55, dt);
  else if (d > 7) walk(a, p, 1.7, dt);
  else a.speed = 0;
  $("dread").style.boxShadow =
    "inset 0 0 76px rgba(116,18,32," + alertness * 0.84 + ")";
}
function trailCamera() {
  camera();
  if (!biting()) return;
  let t = roomTime - bite;
  shadeActor.model.root.visible = true;
  cam.position.set(p.x + 1.75, 1.72, p.z - 1.6);
  cam.lookAt(p.x, 1.27, p.z + 0.48);
  shadeActor.model.spine.rotation.x = -0.44 * clamp(t * 2);
  for (let [arm] of shadeActor.model.arms) arm.rotation.x = 1.26;
  p.model.spine.rotation.x = 0.5 * clamp(t - 0.57);
  cam.updateMatrixWorld();
}
