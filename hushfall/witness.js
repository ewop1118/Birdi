// How the old ones did it. Five nights on the old street, each lived in somebody
// else's shoes, each with one of Sabine's people in it. A power is watched, then
// understood, and once in every memory it is done with my own hands.
//
// A scene is a list of steps:
//   go    somewhere to walk to, and what happens there
//   show  a piece of staging that plays out: run(k, t, dt), cam(k, t), pose(k, t)
//   mine  the same, but it waits for me to press the button
//   learn what I understood
//   card  words
//   sneak several places to get to, past people with lanterns
// story.echoStep is the step, so a reload picks the memory up where it was.
const witness = (() => {
  const set = new T.Group(), extras = [], cast = {}, caps = [], hearts = [], trail = [];
  extraGroups.push(set);
  set.visible = false;
  // The lamps down both kerbs, near end last.
  const posts = [];
  for (let z = -20; z < 24; z += 8) for (const s of [-1, 1]) posts.push({ x: s * 5.7, z, lit: true });
  let steps = [], at = 0, t = 0, dt = 0, running = false, on = [], wasLit = null, lastShot = null, scene_ = null, blur = 0, gloom = 0;
  let stop = 0, risk = 0, safe = 0, hum = 0, humming = false;

  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const part = (k, a, b) => clamp((k - a) / (b - a));
  const roofAt = (z) => 7 + 2 * cos(z) + 0.155;
  const put = (a, x, z, dir = a.dir || 0) => Object.assign(a, { x, z, dir, speed: 0, jump: 0, air: 0, low: 0, sitting: 0, dead: false, gesture: false, look: 0 });
  // Walk an actor to a point over this frame, and let the legs notice.
  function step(a, x, z, face = true) {
    const d = hypot(x - a.x, z - a.z);
    a.speed = dt ? Math.min(6, d / dt) : 0;
    if (face && d > 0.002) a.dir = atan2(x - a.x, a.z - z);
    a.x = x;
    a.z = z;
  }
  const between = (a, A, B, k, face) => step(a, A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, face);
  function turn(a, b, rate = 5) {
    a.dir += clamp(delta(angle(a, b), a.dir), -dt * rate, dt * rate);
    a.speed = 0;
  }
  const down = (a) => { if (!a.dead) Object.assign(a, { dead: true, fallTime: roomTime, speed: 0 }); };

  function actor(key, style, dress) {
    const a = (cast[key] ??= (() => {
      const o = { key, model: person(0, false, { ...defaultLook, ...style }), i: 3 };
      dress?.(o.model);
      return o;
    })());
    put(a, 0, 0, PI);
    a.model.root.visible = false;
    return a;
  }
  const eyes = (a, hex) => { for (const m of a.model.head.children) if (m.position.z === -0.1305) m.material.color.setHex(hex); };
  const skirt = (hex) => (m) => prop(m.spine, "skirt", 0, -0.5, 0.02, 0.74, 0.98, 0.7, hex);
  const topHat = (m) => {
    prop(m.head, "limb", 0, 0.32, 0, 0.44, 0.046, 0.44, 0x14131a);
    prop(m.head, "limb", 0, 0.5, 0, 0.29, 0.36, 0.29, 0x1c1a23);
    prop(m.head, "limb", 0, 0.37, 0, 0.3, 0.06, 0.3, 0x6a2030);
  };
  function helmet(m) {
    prop(m.head, "ball", 0, 0.3, 0, 0.36, 0.42, 0.38, 0x151a26);
    prop(m.head, "limb", 0, 0.24, 0, 0.41, 0.04, 0.42, 0x10141d);
    prop(m.head, "block", 0, 0.32, -0.19, 0.08, 0.09, 0.02, 0xc9ccd0);
    prop(m.spine, "block", 0, 0.05, -0.13, 0.05, 0.5, 0.03, 0xb9b9b4);
  }
  // Whose hands these are. The body I'm in isn't drawn twice.
  function be(a) {
    if (p.model !== a.model) p.model.root.visible = false;
    p.model = a.model;
    Object.assign(p, { x: a.x, z: a.z, dir: a.dir, yaw: a.dir, jump: 0, air: 0, low: 0, speed: 0, sitting: 0 });
    show_();
  }
  function show_(...list) {
    if (list.length) on = list;
    for (const k in cast) cast[k].model.root.visible = false;
    const seen = on.filter((a) => a.model !== p.model);
    for (const a of seen) a.model.root.visible = true;
    p.model.root.visible = true;
    castOverride = [p, ...seen];
  }
  // Furniture for one scene only.
  function furnish(make) {
    const g = new T.Group();
    set.add(g);
    make(g);
    extras.push(g);
    return g;
  }
  function wheel(g, x, y, z, size) {
    prop(g, "limb", x, y, z, size, 0.1, size, 0x2d2119).rotation.z = PI / 2;
    prop(g, "limb", x, y, z, size * 0.72, 0.13, size * 0.72, 0x5a4028).rotation.z = PI / 2;
    prop(g, "limb", x, y, z, size * 0.24, 0.2, size * 0.24, 0x1e1712).rotation.z = PI / 2;
  }
  function lights() {
    const near = posts.filter((l) => l.lit).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z));
    for (let i = 0; i < 10; i++) nearLamps[i] = near[i] ? (near[i].at ??= new T.Vector2(near[i].x * 0.93, near[i].z)) : dark;
    posts.forEach((l, i) => caps[i].scale.setScalar(l.lit ? 0.001 : 1));
  }
  const dark = new T.Vector2(9000, 9000);
  const lamp = (x, z) => posts.find((l) => l.x === x * 5.7 && l.z === z);
  const only = (...list) => { for (const l of posts) l.lit = list.some(([x, z]) => l.x === x * 5.7 && l.z === z); };
  function gas(l) {
    l.lit = true;
    sound.tone(310, 620, 0.16, 0.05, 0, "triangle");
    sound.tone(90, 60, 0.3, 0.08, 0.06);
  }
  // Afterimages, for anything that crosses the street without walking it.
  function smear(a, k) {
    trail.forEach((g, i) => {
      if (Math.floor(k * 40) % trail.length === i) {
        g.position.set(a.x, (a.jump || 0) + 0.95, a.z);
        g.userData.age = 0;
      }
    });
  }
  function fade() {
    for (const g of trail) {
      g.userData.age += dt * 2.6;
      g.scale.setScalar(Math.max(0.001, 1 - g.userData.age));
    }
  }

  function build() {
    if (caps.length) return;
    for (const l of posts) {
      const g = new T.Group();
      set.add(g);
      caps.push(g);
      prop(g, "block", 0, 0, 0, 0.37, 0.5, 0.37, 0x171d24);
      g.position.set(l.x, 3.26, l.z);
    }
    for (let i = 0; i < 9; i++) {
      const g = new T.Group();
      set.add(g);
      trail.push(g);
      g.userData.age = 1;
      prop(g, "ribs", 0, 0.2, 0, 0.42, 0.9, 0.3, 0x0a0910);
      prop(g, "limb", 0, -0.45, 0, 0.26, 0.9, 0.24, 0x0a0910);
      prop(g, "ball", 0, 0.78, 0, 0.26, 0.3, 0.26, 0x0a0910);
    }
  }
  // Sabine's bell keepers. A red lantern, and no curiosity about anything else.
  const REACH = 7.5, WIDE = 0.52;
  function keeper(n) {
    const a = actor("keeper" + n, { hair: 26, hairColor: 8, skin: 9 + n, outfit: 6, cloth: 1, wear: 6, beard: n * 3, body: 1 }, topHat);
    if (!a.fan) {
      lampFan(a);
      for (const [mesh, y] of [[a.fan, 0.053], [a.beam, 0.053]]) {
        const at = mesh.geometry.attributes.position;
        at.setXYZ(0, 0, mesh === a.beam ? 1.43 : y, mesh === a.beam ? -0.36 : 0);
        for (let i = 0; i <= slices; i++) {
          const f = WIDE * ((2 * i) / slices - 1);
          at.setXYZ(i + 1, sin(f) * REACH, y, -cos(f) * REACH);
        }
        at.needsUpdate = true;
        mesh.material.color.setHex(0xf23038);
      }
    }
    return a;
  }
  function crate(g, x, z) {
    prop(g, "block", x, 0.45, z, 0.95, 0.9, 0.8, 0x6b4a30);
    for (const s of [-1, 1]) prop(g, "block", x, 0.45 + s * 0.38, z, 1, 0.07, 0.85, 0x86603c);
    prop(g, "limb", x + 0.75, 0.4, z + 0.1, 0.55, 0.8, 0.55, 0x5b3f28);
  }
  const resting = (s) => (stop ? s.stops[stop - 1].go : s.start);
  const covered = (s) => s.covers.some(([x, z]) => hypot(p.x - x, p.z - z - 0.75) < 1.05);
  function sneakIn(s) {
    stop = story.echoPart?.memory === echoes.count && story.echoPart.step === at ? Math.min(story.echoPart.stop, s.stops.length - 1) : 0;
    const [x, z] = resting(s);
    put(p, x, z, 0);
    p.yaw = 0;
    risk = 0;
    safe = roomTime + 2.5;
    hum = roomTime + 3.6;
  }
  function sneak(s) {
    // Every few seconds the bell hums, and they can't not look at it.
    const phase = (roomTime - hum) % 6.8, was = humming;
    humming = phase >= 0 && phase < 2.8;
    if (humming && !was) { sound.tone(98, 96, 2.6, 0.12); sound.tone(233, 230, 2, 0.04, 0.02); }
    let seen = false;
    for (const g of s.guards) {
      const a = g.who, u = 0.5 + 0.5 * sin(roomTime * g.rate + g.from);
      if (humming) turn(a, { x: -1, z: -17 }, 6);
      else {
        const x = g.a[0] + (g.b[0] - g.a[0]) * u, z = g.a[1] + (g.b[1] - g.a[1]) * u, f = atan2(x - a.x, a.z - z);
        const d = Math.min(hypot(x - a.x, z - a.z), 1.7 * dt);
        a.speed = dt ? d / dt : 0;
        if (d > 0.001) { a.x += sin(f) * d; a.z -= cos(f) * d; }
        // The lantern swings across the way she'd come, leading the walk.
        turn(a, { x: a.x + 3.4 * cos(roomTime * g.rate + g.from), z: a.z + 2.6 }, 3);
        seen ||= dist(a, p) < 2.3 || (dist(a, p) < REACH && Math.abs(delta(angle(a, p), a.dir)) < WIDE);
      }
    }
    const hidden = covered(s);
    p.low += clamp((hidden && p.speed < 1.2 ? s.duck : 0) - p.low, -dt * 5, dt * 5);
    risk = clamp(risk + dt * (seen && !hidden && roomTime > safe ? 2.2 : -0.8));
    gloom = risk * 0.5;
    if (risk < 1) return;
    const [x, z] = resting(s);
    Object.assign(p, { x, z, low: 0, speed: 0 });
    walkTo = null;
    risk = 0;
    safe = roomTime + 2.5;
    hum = roomTime + 1.6;
    sound.scrape();
    say(s.caught, 3.6);
  }
  function sneakGoal(s) {
    const g = s.stops[stop];
    const hint = risk > 0.05 ? "Get behind something!" : humming ? "It’s humming. They’ve all turned to look. Go!" : covered(s) ? "Out of sight. Wait for the hum" : g.hint;
    return goal(g.go[0], g.go[1], g.label, () => {
      const on_ = () => {
        if (stop + 1 >= s.stops.length) return next();
        stop++;
        story.echoPart = { memory: echoes.count, step: at, stop };
        safe = roomTime + 1.5;
        savePlace();
      };
      risk = 0;
      if (g.face) { p.dir = p.yaw = angle(p, g.face); g.face.dir = angle(g.face, p); }
      talk(g.say, on_);
    }, hint, g.y);
  }
  let practice=-1;
  function begin(i) {
    practice=-1;
    build();
    wasLit ??= nearLamps.slice();
    set.visible = true;
    for (const l of posts) l.lit = true;
    for (const g of trail) { g.userData.age = 1; g.scale.setScalar(0.001); }
    blur = gloom = 0;
    scene_ = scenes[i - 1]();
    steps = scene_.steps;
    at = Math.min(story.echoStep || 0, steps.length - 1);
    Object.assign(p, { x: 0, z: 18, dir: 0, yaw: 0 });
    // Everything that has already happened, happened.
    for (let n = 0; n <= at; n++) {
      if (n) steps[n - 1].leave?.();
      steps[n].enter?.();
    }
    if (steps[at].sneak) sneakIn(steps[at].sneak);
    t = 0;
    running = false;
    lastShot = null;
    if (!at && scene_.open) say(scene_.open, 8);
  }
  function clear() {
    if (!set.visible) return;
    set.visible = false;
    evolution.fly(0, -20, 0, 0, 0);
    for (const g of extras) g.removeFromParent();
    extras.length = hearts.length = 0;
    for (const k in cast) cast[k].model.root.visible = false;
    if (wasLit) for (let i = 0; i < 10; i++) nearLamps[i] = wasLit[i];
    wasLit = null;
    steps = [];
    on = [];
    document.body.style.setProperty("--forget", "0");
    document.body.style.setProperty("--gloom", "0");
    p.sitting = p.jump = p.air = p.low = 0;
  }
  function next() {
    // Keep a playable demonstration with its lesson. The next visit rebuilds
    // the set from the same step data as a mid-memory reload.
    const lesson = steps[at].mine ? steps[at-1]?.learn : steps[at].learn;
    if (lesson && !steps[at+1]?.mine && steps.slice(at+1).some(s=>s.learn))
      return longNight.pause(at+1, lesson[0]);
    steps[at].leave?.();
    const was = at;
    at = story.echoStep = Math.min(at + 1, steps.length - 1);
    t = 0;
    running = false;
    gloom = p.low = risk = 0;
    if (at !== was) {
      steps[at].enter?.();
      if (steps[at].sneak) sneakIn(steps[at].sneak);
    }
    savePlace();
  }
  // Several people talking in turn: [who, words, [[button, reply], …] or "button"].
  function talk(list, done) {
    const [who, words, last] = list[0], rest = list.slice(1), on_ = () => (rest.length ? talk(rest, done) : done());
    panel(who, words, typeof last === "string" ? [[last, on_]] : last.map(([label, reply]) => [label, () => (reply ? talk([[who, reply, "Go on"], ...rest], done) : on_())]));
  }
  function learned(s) {
    for (const n of s.learn) evolution.learn(n);
    sound.heart(1, 0);
    sound.tone(196, 392, 1.6, 0.09);
    sound.tone(294, 588, 1.9, 0.05, 0.12);
    panel(s.learn.join(" and "), s.text + "\n\n" + s.how, [["Try "+s.learn[0], ()=>{
      if(steps[at+1]?.mine)return next();
      firstUse.start(s.learn[0],true);practice=0;
    }]]);
  }
  function goals() {
    const s = steps[at];
    if (s?.sneak) return sneakGoal(s.sneak);
    if (s?.go) return goal(s.go[0], s.go[1], s.label, () => {
      if (s.face) { p.dir = p.yaw = angle(p, s.face); s.face.dir = angle(s.face, p); }
      if (s.say) talk(typeof s.say === "function" ? s.say() : s.say, next);
      else { s.act?.(); next(); }
    }, s.hint, s.y);
    if (s?.mine && !running) return [[{ x: p.x, z: p.z, y: 2, r: Infinity, quiet: true, label: s.mine, action: s.mine, act() { firstUse.start(steps[at-1].learn[0],true); running = true; t = 0; } }], s.hint];
    return [[], s?.hint || ""];
  }
  function tick(d) {
    dt = d;
    if(practice>=0){
      practice+=dt;
      if(practice>=1.6){practice=-1;next()}
      return;
    }
    const s = steps[at];
    if (!s) return;
    for (const a of on) if (a.model !== p.model && !s.run && !s.sneak) a.speed = 0;
    lights();
    fade();
    scene_.always?.(roomTime);
    if (s.sneak) return sneak(s.sneak);
    if (s.learn) return learned(s);
    if (s.card) return talk(typeof s.card === "function" ? s.card() : s.card, s.end ? s.end : next);
    if (!s.run) return;
    if (s.mine && !running) { s.run(0, 0); return; }
    const before = t;
    t = Math.min(s.secs, t + dt);
    s.run(t / s.secs, t);
    for (const [when, what] of s.cues || []) if (before <= when && t > when) typeof what === "string" ? say(what, 3.8) : what();
    if (t >= s.secs) next();
  }
  function view() {
    if(practice>=0)return firstUse.closeup(practice);
    const s = steps[at];
    if (!s) return;
    const k = s.run ? t / s.secs : 1;
    p.model.root.visible = true;
    scene_.pose?.(roomTime);
    if (s.run) s.pose?.(k, t);
    else steps[at - 1]?.pose?.(1, steps[at - 1].secs);
    let shot = null;
    if (s.cam) shot = s.cam(k, t);
    else if (s.learn || s.card) shot = lastShot;
    else if ((s.face || s.sneak?.stops[stop].face) && storyLocked()) {
      const face = s.face || s.sneak.stops[stop].face, f = angle(face, p) + 0.5;
      p.model.root.visible = false;
      shot = [face.x + 1.45 * sin(f), 1.62, face.z - 1.45 * cos(f), face.x, 1.42, face.z];
    }
    document.body.style.setProperty("--forget", blur.toFixed(2));
    document.body.style.setProperty("--gloom", gloom.toFixed(2));
    if (!shot) return;
    lastShot = shot;
    cam.position.set(shot[0], shot[1], shot[2]);
    cam.lookAt(shot[3], shot[4], shot[5]);
    cam.updateMatrixWorld();
  }
  const wake = (lines) => () => echoes.wakeUp("Now", lines);

  // ---------------------------------------------------------------- 1861
  // Tom Ashby lights the lamps. Agnes Loom was a weaver. She was the first Sabine
  // left behind, and she has had to work everything out by herself.
  function lamplighter() {
    const tom = actor("tom", { hair: 25, hairColor: 3, skin: 9, outfit: 0, cloth: 7, wear: 7, beard: 2, body: 2 }, (m) => {
      prop(m.arms[1][1], "limb", 0, -0.2, -0.1, 0.035, 1.9, 0.035, 0x6b4a2c);
      prop(m.arms[1][1], "block", 0, -1.16, -0.1, 0.07, 0.1, 0.07, 0xd2a14e);
    });
    const agnes = actor("agnes", { hair: 30, hairColor: 2, skin: 11, outfit: 17, cloth: 4, body: 3, mouth: 2, brow: 3 }, skirt(0x4b2028));
    const thief = actor("thief", { hair: 24, hairColor: 1, skin: 10, outfit: 6, cloth: 2, wear: 5, beard: 1, body: 2 });
    const second = actor("second", { hair: 26, hairColor: 5, skin: 11, outfit: 4, cloth: 1, wear: 4, beard: 4, body: 1 });
    eyes(agnes, 0xff2a22);
    only([1, 20], [-1, 20]);
    // Six people behind a wall, as she has them: small coals, each at its own pace.
    furnish((g) => {
      for (const [z, y, size, rate] of [[1.6, 1.1, 1, 5.2], [3.2, 1, 0.94, 4.6], [6.9, 1.15, 1, 5.7], [8.3, 3.7, 0.8, 7.4], [4.3, 3.6, 1.02, 9.2], [4.3, 3.36, 0.3, 14]]) {
        const h = new T.Group();
        g.add(h);
        h.position.set(6.2, y, z);
        if (size > 0.5) {
          prop(h, "ribs", 0, -0.04, 0, 0.1, 0.72 * size, 0.42 * size, 0x5c1519);
          prop(h, "ball", 0, 0.5 * size, 0, 0.1, 0.27 * size, 0.24 * size, 0x5c1519);
          prop(h, "limb", 0, -0.62 * size, 0, 0.09, 0.5 * size, 0.3 * size, 0x431014);
        }
        const core = prop(h, "ball", -0.09, 0.05, 0, 0.08, 0.16, 0.15, 0xff4030);
        hearts.push({ h, core, rate, size });
        h.scale.setScalar(0.001);
      }
    });
    const strike = (a, who, from, to) => (k) => {
      // Wait, wind, and then the whole distance at once.
      const wind = smooth(part(k, 0.08, 0.5)), go = part(k, 0.62, 0.7);
      a.low = wind * (1 - go);
      if (!go) { a.x = from[0]; a.z = from[1]; a.speed = 0; a.dir = angle(a, who); }
      else if (k < 0.72) between(a, from, to, go);
      else a.speed = 0;
      a.air = Math.max(0, sin(PI * go)) * 0.8;
      if (go >= 1) down(who);
      if (go > 0) smear(a, k);
    };
    const wound = (a) => (k) => {
      const w = smooth(part(k, 0.08, 0.5)) * (1 - part(k, 0.6, 0.66));
      a.model.spine.rotation.y = 0.75 * w;
      a.model.spine.rotation.z = 0.3 * w;
      a.model.spine.rotation.x -= 0.35 * w;
      a.model.arms[0][0].rotation.x += 1.2 * w;
    };
    const thud = () => { sound.tone(730, 92, 0.13, 0.1); sound.tone(84, 34, 0.3, 0.26, 0.05); };
    return {
      open: "A pole in my hand, and a wick at the end of it. He’s got sixty-four of these to do before he can go home.",
      steps: [
        { enter() { show_(tom); be(tom); Object.assign(p, { x: -0.5, z: 17, dir: 0, yaw: 0 }); }, go: [4.6, 12], label: "Lamp", hint: "Light the lamps", y: 3.4, act() { gas(lamp(1, 12)); } },
        { enter() { lamp(1, 12).lit = true; put(agnes, -5.75, 5.2, PI / 2); }, go: [-4.5, 4], label: "Lamp", hint: "Light the lamps", y: 3.4, act() { gas(lamp(-1, 4)); sound.tone(620, 610, 0.5, 0.04); } },
        { enter() { lamp(-1, 4).lit = true; put(agnes, -5.75, 5.2, PI / 2); show_(tom, agnes); }, go: [-4.5, 4.9], label: "Somebody", hint: "There’s a woman against the wall. She was there before the light was", face: agnes, say: [
          ["The woman by the wall", "She’s an arm’s length from him. He’s been whistling at her for a minute and a half without knowing it. “You’ve a nice even walk,” she says. “Like a man counting.”", [["“Sixty-four,” says Tom.", "“I used to count threads.” She has her palm flat on the bricks, the way you’d feel a kettle. “Agnes Loom. I don’t suppose you’d heard I was dead.”"], ["Say nothing", "“That’s sensible.” She has her palm flat on the bricks, the way you’d feel a kettle. “Agnes Loom. I’m told I’m dead. Nobody’s been back to explain it.”"]]],
          ["Agnes Loom", "“She made me and went home to change her gloves. Eleven years. So I’ve had to find out what I can do.” She tips her head at the houses opposite. “Shall I tell you who’s in?”", "Look where she’s looking"],
        ] },
        { hint: "“Don’t look. Leave off looking.”", secs: 9, enter() { put(p, -4.2, 5.6, PI / 2); p.yaw = p.dir; agnes.dir = PI / 2; },
          run(k) { hearts.forEach((o, i) => { o.h.scale.setScalar(Math.max(0.001, smooth(part(k, 0.12 + i * 0.09, 0.24 + i * 0.09)))); const b = 0.8 + 0.5 * Math.max(0, sin(roomTime * o.rate)) ** 6; o.core.scale.set(0.09, 0.23 * b * Math.max(0.6, o.size), 0.21 * b * Math.max(0.6, o.size)); }); },
          cues: [[0.6, () => sound.heart(0.5, 0.2)], [1.6, "“Three downstairs. One of them’s asleep in a chair.”"], [2.4, () => sound.heart(0.7, 0.3)], [4.2, "“A child, up there. Not asleep. Reading, I expect.”"], [5, () => sound.heart(0.8, 0.3)], [6.2, "“And her, by the window. That’s two. She doesn’t know yet.”"], [7.2, () => sound.heart(1, 0.2)]],
          cam: (k) => [-3 + 3.7 * smooth(k), 1.9, 6.2 - 0.9 * k, 6.3, 2.35, 4.9] },
        { learn: ["Pulse"], text: "It isn’t hearing. It’s what’s left when you stop doing everything else. The wall doesn’t get thinner. I just quit agreeing with it.", how: "In a hunt, open Powers and choose Pulse to feel hearts through walls for twelve seconds.", leave() { for (const o of hearts) o.h.scale.setScalar(0.001); } },
        { enter() { put(agnes, 5.75, -12.4, 0); show_(tom); put(p, -3.4, 5, 0); p.yaw = 0; put(thief, 4.9, -5.9, PI); show_(tom, thief); }, go: [3.7, -3.9], label: "Lamp", hint: "The next one won’t light. There’s glass on the pavement", y: 3.4, face: thief, say: [
          ["The man under the lamp", "He’s broken it himself. He’s got the stone in his other hand still. “Purse,” he says, “and the boots, and then you can carry on being a ray of sunshine.”", [["Hold out the purse", "He doesn’t take it. He likes this bit."], ["Look past him", "There’s nothing past him. That’s what frightens Tom. There’s a doorway there, and he can’t see the door."]]],
        ] },
        { hint: "Don’t look past him", secs: 7.6, enter() { put(p, 3.6, -3.7, 0); p.dir = p.yaw = angle(p, thief); put(agnes, 5.75, -12.4, PI); show_(tom, thief, agnes); },
          run(k, t) {
            if (k < 0.4) { between(agnes, [5.75, -12.4], [5.75, -9.6], smooth(k / 0.4)); agnes.speed = 0; }
            else strike(agnes, thief, [5.75, -9.6], [5.1, -6.6])((k - 0.4) / 0.6);
          },
          pose(k) { if (k < 0.4) { agnes.model.root.rotation.y = PI / 2 - 0.15; agnes.model.spine.rotation.z = 0.14 * sin(roomTime * 5); } else wound(agnes)((k - 0.4) / 0.6); },
          cues: [[0.4, "She isn’t walking. The wall’s just further along than it was."], [3.7, "Then she stops, and I lose her. She’s right there and I lose her."], [5.9, thud]],
          cam: (k) => (k < 0.4 ? [2.2, 1.5, -10.6 + k * 2, 5.8, 1.3, -11.2 + 4 * k] : [1.6, 1.7, -8.6, 5.2, 1.05, -7.9]) },
        { learn: ["Snake"], text: "She didn’t hide. She stopped. Everything that moves in a person, she put down, one thing after another, and what was left over was a spring.", how: "In a hunt, tap Upright (Q) to go low and silent. Keep still in shadow until you’re Coiled, then strike from up to 4 metres. Equip Hush and Lure in Quick powers to silence your steps or draw a walker away.", leave() { thief.model.root.visible = false; } },
        { mine: "Strike", hint: "He had a friend. And these aren’t Tom’s hands", secs: 4.6, enter() { put(agnes, -5.7, -13, 0); put(second, -4.6, -9.4, 0); show_(tom, agnes, second); be(agnes); },
          run(k) { if (!running) { p.x = -5.7; p.z = -13; p.dir = angle(p, second); p.low = 0; second.look = 0.5 * sin(roomTime); } else strike(p, second, [-5.7, -13], [-4.8, -10.1])(k); },
          pose(k) { if (running) wound(p)(k); },
          cues: [[0.3, "One thing after another. The breath. The shoulders. Whatever I was going to say."], [2.95, thud]],
          cam: (k) => [-2.2, 1.55, -12.9 + 1.5 * k, -5, 1.05, -11.2] },
        { card: () => [
          ["Agnes Loom", "She steps over him as you would a puddle. My hands are Tom’s again, and they can’t find the wick. “Do light the rest, Mr. Ashby,” says Agnes Loom. “I like to see what I’m missing.”", "Light the lamps"],
          ["Bracken Quay, 1861", "He lit all sixty-four, that night and every night for thirty years. He told his daughter it was so that people could see their way home. He never told her it was so that something could see his.", "Open my hand"],
        ], end: wake([
          ["The side door", "There’s no hook. There’s only the fare, and a second scratch on the back of it gone bright.", "Put it away"],
          ["The side door", town().missing.includes("Nell Ashby") ? "Ashby. Nell used to light a candle in the cathedral, every night, for her dad. I wonder who’s doing it now." : "Ashby. Nell lights a candle every night, for her dad. She’s never missed one. She says it’s just something her family does.", "Go out"],
        ]) },
      ],
    };
  }

  // ---------------------------------------------------------------- 1876
  // Silas Reed rang the bells until Sabine wanted somebody who didn't mind heights.
  function ringer() {
    const ada = actor("ada", { hair: 30, hairColor: 4, skin: 10, outfit: 7, cloth: 3, body: 3, neck: 4 }, skirt(0x2f3b4b));
    const silas = actor("silas", { hair: 28, hairColor: 2, skin: 9, outfit: 0, cloth: 1, body: 4, mouth: 1 }, (m) => evolution.grow(m, "claws"));
    const watchman = actor("watch76", { hair: 26, hairColor: 8, skin: 11, outfit: 6, cloth: 5, wear: 6, beard: 5, body: 1 }, (m) => prop(m.arms[1][1], "block", 0, -0.55, 0, 0.18, 0.24, 0.18, 0xffc566));
    eyes(silas, 0xff2a22);
    only([1, 12], [-1, 4], [1, -4], [-1, -12], [1, -20]);
    const top = roofAt(3);
    let ash = [];
    const porter = actor("porter76", { hair: 24, hairColor: 9, skin: 7, outfit: 4, cloth: 5, wear: 5, beard: 5, body: 1 });
    const guard = [keeper(1), keeper(2)];
    const hides76 = [[1.6, 0.2], [-1.9, -4.6], [1.7, -8.6], [-3, -11]];
    furnish((g) => {
      for (const [x, z] of hides76) crate(g, x, z);
      // The riggers' bench, with their tools left out.
      prop(g, "block", 5.2, 0.8, -6.4, 0.8, 0.1, 1.7, 0x5a4028);
      for (const e of [-1, 1]) prop(g, "block", 5.2, 0.4, -6.4 + e * 0.7, 0.6, 0.8, 0.09, 0x3f3026);
      prop(g, "limb", 5.2, 0.95, -6.7, 0.5, 0.2, 0.5, 0xb7a27c);
      prop(g, "block", 5, 0.88, -6.1, 0.05, 0.03, 0.34, 0xd6dce0);
      // Crates, and a brass ladder up to the low roof.
      for (const [x, y, z, w] of [[5, 0.45, 1.1, 0.9], [5.7, 0.4, 1.95, 0.8], [5.15, 1.25, 1.15, 0.7]]) {
        prop(g, "block", x, y, z, w, w, w, 0x6b4a30);
        for (const s of [-1, 1]) prop(g, "block", x, y + s * w * 0.42, z, w * 1.04, 0.07, w * 1.04, 0x86603c);
      }
      for (const s of [-0.24, 0.24]) prop(g, "block", 6.28, top / 2, 3 + s, 0.05, top, 0.05, 0xc99543);
      for (let y = 0.3; y < top; y += 0.36) prop(g, "block", 6.27, y, 3, 0.05, 0.05, 0.5, 0xe0ad58);
      // The bell on its frame at the end of the street, waiting to be hung.
      for (const x of [-3.3, 0.3]) for (const z of [-17.6, -16.4]) prop(g, "block", x, 1.9, z, 0.22, 3.8, 0.22, 0x54402c);
      prop(g, "block", -1.5, 3.85, -17, 4.2, 0.28, 1.6, 0x614a32);
      prop(g, "limb", -1.5, 3.05, -17, 0.62, 0.9, 0.62, 0x9c7a3e);
      prop(g, "limb", -1.5, 2.55, -17, 1.05, 0.34, 1.05, 0xb18c48);
      prop(g, "ball", -1.5, 2.4, -17, 0.22, 0.26, 0.22, 0x4d4c4e);
      prop(g, "limb", -0.6, 2.2, -16.7, 0.05, 3.2, 0.05, 0xb7a27c);
      prop(g, "block", -0.6, 1.3, -16.7, 0.12, 0.12, 0.12, 0x17131c);
      prop(g, "block", -0.52, 1.12, -16.7, 0.03, 0.34, 0.09, 0x17131c);
      ash = Array.from({ length: 46 }, (_, i) => { const m = prop(g, "block", 0, -9, 0, 0.09, 0.09, 0.09, i % 3 ? 0x8f8a86 : 0xff9a4c); return m; });
    });
    const UP = [5, 1.1];
    const climb = (a) => (k) => {
      const a1 = part(k, 0, 0.16), a2 = part(k, 0.16, 0.3), a3 = part(k, 0.34, 0.78), a4 = smooth(part(k, 0.8, 1));
      if (a1 < 1) { between(a, [3, 1.4], UP, a1); a.jump = 0.9 * a1 + 0.9 * sin(PI * a1); a.air = sin(PI * a1); }
      else if (a2 < 1) { between(a, UP, [5.95, 2.9], a2); a.jump = 0.9 + 0.7 * a2 + 0.6 * sin(PI * a2); a.air = sin(PI * a2); }
      else if (a4 <= 0) { a.x = 5.95; a.z = 3; a.dir = PI / 2; a.speed = 0; a.air = 0; a.jump = 1.6 + (top - 1.6) * a3; }
      else { a.jump = top; step(a, 5.95 + 0.85 * a4, 3, false); a.dir = PI / 2 - PI * a4; a.speed = 0; }
    };
    const hands = (a) => (k) => {
      const on_ = part(k, 0.3, 0.36) * (1 - part(k, 0.78, 0.84));
      if (on_) { const s = sin(k * 90); a.model.arms[0][0].rotation.x = 2.4 + 0.44 * s; a.model.arms[1][0].rotation.x = 2.4 - 0.44 * s; a.model.legs[0][0].rotation.x = 0.7 - 0.4 * s; a.model.legs[1][0].rotation.x = 0.7 + 0.4 * s; }
      const c = part(k, 0.86, 1);
      if (c) { a.model.body.position.y = -0.36 * c; a.model.spine.rotation.x = -0.95 * c; a.model.head.rotation.x = 0.7 * c; for (const [leg, knee] of a.model.legs) { leg.rotation.x = 1.25 * c; knee.rotation.x = -1.9 * c; } }
    };
    return {
      open: "Thimble on my finger. She’s come out without a coat, with a ribbon in her pocket, to have it out with him.",
      steps: [
        { enter() { show_(ada); be(ada); Object.assign(p, { x: -0.6, z: 17, dir: 0, yaw: 0 }); put(silas, 3, 1.4, PI); put(watchman, 3, 9.6, 0); show_(ada, silas); }, go: [2.5, 2.9], label: "Silas", hint: "He’s not been to the door in a month", face: silas, say: [
          ["Silas Reed", "“You shouldn’t be out, Ada.” He’s as handsome as he was, and there’s no breath coming off him. She notices that and puts it somewhere for later.", [["“You’ve stopped knocking.”", "“I’ve been working nights. For a Miss Vey. It’s climbing, mostly. You know I was always good at that.”"], ["Give him the ribbon", "He winds it round his fingers. “I’ll tie it on the rope,” he says. “Then I’ll have something of yours to pull on.” She used to laugh at that sort of thing."]]],
          ["Silas Reed", "There’s a lantern coming up the street behind her, and somebody whistling. Silas looks at it the way a cat looks at a string. “Go home,” he says. “Look at the ground, and go home.”", "Look up instead"],
        ] },
        { hint: "He was always good at that", secs: 5.6, enter() { put(p, 1.6, 4.4, 0.6); p.yaw = 0.6; put(silas, 3, 1.4, PI / 2); },
          run: climb(silas), pose: hands(silas),
          cues: [[0.5, () => sound.tone(237, 87, 0.32, 0.1)], [1.4, () => sound.tone(740, 718, 0.49, 0.06)], [1.7, "He doesn’t look for the rungs. They’re just where he puts his hands."], [2.6, () => sound.tone(740, 718, 0.49, 0.05)], [4.2, "Then he’s a shape on the roof, and then he’s the roof."]],
          cam: (k) => [0.6, 1.2 + 0.7 * k, 5.6 - 1.2 * k, 5.6, 1.4 + 4 * smooth(k), 2.6] },
        { learn: ["Jaguar"], text: "It’s all in the hips and the last two fingers. He isn’t strong, going up. He’s light, and then at the top he remembers what he weighs.", how: "In a hunt, tap Climb (F) by a crate or a brass ladder. Up there almost nobody looks. Drop on someone within six metres." },
        { mine: "Drop", hint: "The whistling’s right underneath me", secs: 3.4, enter() { put(silas, 6.8, 3, -PI / 2); put(watchman, 3.4, 5.2, 0); show_(ada, silas, watchman); put(ada, -0.4, 5.6, 0.9); be(silas); p.jump = top; },
          run(k) {
            if (!running) { p.x = 6.8; p.z = 3; p.jump = top; p.dir = -PI / 2; watchman.x = 3.4; watchman.z = 5.2 - 0.5 * sin(roomTime * 0.5); watchman.dir = 0; return; }
            const f = part(k, 0.14, 0.42);
            if (f < 1) { between(p, [6.8, 3], [3.5, watchman.z - 0.5], f); p.jump = top * (1 - f * f) + 0.9 * sin(PI * f); p.air = sin(PI * f); }
            else { p.jump = 0; p.air = 0; p.speed = 0; down(watchman); p.low = 0.9; }
          },
          pose(k) { if (!running || k < 0.14) hands(p)(1); },
          cues: [[0.45, () => sound.tone(123, 46, 0.3, 0.14)], [1.5, () => { sound.tone(72, 26, 0.34, 0.3); sound.tone(52, 24, 0.5, 0.2, 0.05); }], [1.9, "It isn’t strength. It’s only falling, with somebody at the bottom of it."]],
          cam: (k) => (running && k > 0.14 ? [-0.6, 1.5, 7.4, 4, 1.1 + 2.6 * (1 - part(k, 0.14, 0.42)), 4] : [8.2, top + 2.3, 1.7, 3.4, 1, 5.1]) },
        { card: [["Ada Marlow", "The lantern’s rolled against the kerb and it’s still alight. Ada can see all of it. She’d asked him what he did for Miss Vey, and he’d told her the truth, and she’d thought he meant roofs.", "Follow him"]] },
        { enter() {
            show_(ada); put(ada, 0.5, 4.6, 0); be(ada); put(silas, -2.7, -15.7, PI); put(porter, -5.2, 1.2, PI / 2);
            put(guard[0], -3, -3.4, 0); put(guard[1], 3, -10.4, 0);
            show_(ada, silas, porter, ...guard);
          },
          leave() { for (const a of [porter, ...guard]) a.model.root.visible = false; },
          sneak: { start: [0.5, 4.6], duck: 0.42, covers: hides76, caught: "“Go home, miss.” A hand on her elbow, quite polite, and as cold as a railing.",
          guards: [{ who: guard[0], a: [-3.4, -3.2], b: [3.6, -3], rate: 0.5, from: 0 }, { who: guard[1], a: [3.4, -10.6], b: [-2, -9.6], rate: 0.42, from: 2 }],
          stops: [
          { go: [-4.3, 1.5], label: "Porter", hint: "She goes after him. The night porter’s seen something", face: porter, say: [
            ["The night porter", "“Silas never misses a shift,” he says, not very loud. “There’s two of hers minding that bell, and they don’t like company. But it hums. And when it hums they turn round and look at it, like dogs.”", "Wait for the hum"],
          ] },
          { go: [4.4, -6.3], label: "Riggers’ bench", hint: "Keep out of the red light. There’s a knife on the riggers’ bench", y: 1.2, say: [
            ["The riggers’ bench", "Rope, tallow, half a pie. And a rigger’s knife with a cork on the point. She takes the cork off. She’s a seamstress. She knows a good edge.", "Take the knife"],
          ] },
          { go: [-0.6, -14.2], label: "The bell", hint: "He’s at the bell. Get past the last of them", face: silas, say: [
          ["Silas Reed", "He’s tied it on. Her ribbon, on the bell rope, in a neat bow, like a man wrapping a present. “It’s for the cathedral,” he says. “She’s had it cast special. It’s got a tongue in it that knows us.”", [["“Knows who?”", "“Everybody she’s made. It says your name, and you go where it’s ringing. It doesn’t matter what’s in between.” The sky’s going grey over the water, and neither of them’s looking at it."], ["“Come home.”", "“I would,” says Silas. “I’d like that.” The sky’s going grey over the water, and neither of them’s looking at it."]]],
          ] }] } },
        { hint: "It says his name", secs: 9, enter() { put(p, 0.9, -13.6, -0.6); p.yaw = p.dir; put(silas, -2.9, -15.9, PI / 2); },
          run(k, t) {
            duskLight(0.85 * smooth(k));
            // Dragged off his feet towards the morning, by nothing, holding on.
            const pull = smooth(part(k, 0.2, 0.5));
            silas.x = -3.2 + 0.42 * pull + 0.04 * sin(t * 31) * pull;
            silas.z = -16.1;
            silas.dir = -PI / 2;
            silas.jump = 0.25 * pull;
            silas.speed = 0;
          },
          pose(k, t) {
            const pull = smooth(part(k, 0.2, 0.5));
            silas.model.root.rotation.z = -0.62 * pull;
            silas.model.arms.forEach(([arm, elbow], i) => { arm.rotation.set(1.7 + 0.2 * pull, 0, i ? 0.1 : -0.1); elbow.rotation.x = 0.35 * (1 - pull) + 0.05 * sin(t * 24); });
            silas.model.head.rotation.x = -0.3 * pull;
          },
          cues: [[0.3, () => bell()], [0.9, "The bell says it quite gently. “Silas.”"], [2.7, () => { bell(); sound.scrape(); }], [3.2, "His feet go. He gets his hands into the oak, and his hands aren’t hands."], [5.4, () => { bell(); sound.scrape(); }], [6, "Four grooves, each side, an inch deep. He holds on for longer than anybody should."], [8.2, () => bell()]],
          cam: (k) => [-0.7 - 0.5 * k, 1.75, -13.9 - 0.3 * k, -2.9, 1.25, -16.1] },
        { learn: ["Claws"], text: "They were in there all the time. It’s only a question of wanting to keep hold of something more than you want your fingers.", how: "Always with you now. A struggling victim is held for longer, at the cost of 2 hunger a grip." },
        { enter() { duskLight(0.85); put(silas, -2.45, -16.1, -PI / 2); }, go: [-0.5, -15.6], label: "Bell rope", hint: "Cut the rope", y: 1.7, act() { sound.tone(1200, 300, 0.12, 0.1); } },
        { hint: "Too late", secs: 6.4, enter() { put(p, -0.4, -15.4, -1); p.yaw = -1; duskLight(0.85); put(silas, -2.4, -15.6, PI / 2); show_(ada, silas); },
          run(k, t) {
            const walk = part(k, 0.05, 0.6), gone = part(k, 0.6, 0.9);
            if (walk < 1) between(silas, [-2.4, -15.6], [3.4, -11.6], smooth(walk));
            else silas.speed = 0;
            silas.model.root.visible = gone < 0.35;
            ash.forEach((m, i) => { const u = gone * 1.6 - (i % 7) * 0.05; m.position.set(3.4 + 0.3 * sin(i * 9) + 1.7 * Math.max(0, u) * (0.6 + sin(i)), gone > 0 ? Math.max(0.05, (0.2 + (i % 12) * 0.15) * (1 - 0.75 * u) + 0.5 * u * Math.abs(cos(i))) : -9, -11.6 + 0.3 * cos(i * 5) - 0.8 * Math.max(0, u)); });
            turn(p, silas, 3);
          },
          leave() { silas.model.root.visible = false; for (const m of ash) m.position.y = -9; },
          cues: [[0.2, "The rope’s through. It’s stopped ringing. He carries on walking."], [3.2, "He turns his face up, like anybody would, the first warm day."], [4.1, () => { sound.tone(900, 90, 1.3, 0.06); }]],
          cam: (k) => [-0.9 + 1.2 * k, 1.8, -10.2, 2 + 1.4 * k, 1.3, -12.6] },
        { card: () => [["Ada Marlow", "She sweeps him up herself, with her hands, before the carts come. A woman in grey holds a watch-case open for her, and is so very sorry. Ada lets her have him. She doesn’t know who it is until years afterwards.", "Open my hand"]], end: wake([
          ["The side door", "Black velvet, frayed at one end. It’s gone when I look. My fingertips ache, right down in the bone.", "Flex them"],
          ["The side door", town().missing.includes("Bea Marlow") ? "Bea sewed for a living. So did her mother, and so did hers. She never would wear black ribbon." : "Bea sews. So did her mother, and so did hers. I asked her once why there’s no black ribbon in that tin of hers. She said it doesn’t hold.", "Go out"],
        ]) },
      ],
    };
  }
  const bell = () => { sound.tone(98, 96, 3.2, 0.2); sound.tone(233, 230, 2.6, 0.08, 0.02); sound.tone(392, 386, 1.6, 0.04, 0.03); };

  // ---------------------------------------------------------------- 1888
  // Valentine Roe did it on stage, twice nightly, and everybody clapped.
  function gentleman() {
    const mateo = actor("mateo", { hair: 26, hairColor: 2, skin: 8, outfit: 0, cloth: 9, wear: 7, beard: 2, body: 0 });
    const roe = actor("roe", { hair: 22, hairColor: 1, skin: 6, outfit: 15, cloth: 12, body: 4, mouth: 5, beard: 3, hands: 4 }, topHat);
    const guests = [[2, 12, 9, 7, 4], [19, 3, 5, 15, 2], [30, 4, 10, 7, 13], [26, 8, 11, 16, 1]].map(([hair, hairColor, skin, outfit, cloth], i) => actor("guest" + i, { hair, hairColor, skin, outfit, cloth, wear: i % 2 ? 6 : 0, body: i }, i % 2 ? null : skirt([0x51303c, 0, 0x33465a][i])));
    const police = [0, 1].map((i) => actor("bobby" + i, { hair: 24, hairColor: 2 + i, skin: 10 - i, outfit: 6, cloth: 2, beard: i ? 2 : 5, body: 1 + i }, helmet));
    eyes(roe, 0xff2a22);
    only([-1, 12], [1, 12], [-1, 4], [1, -4], [-1, -12], [1, -20]);
    const bulbs = [];
    let hat;
    furnish((g) => {
      // The Alhambra: a canopy, a bill, and more light than the street can afford.
      prop(g, "block", -5.75, 3.7, 3, 1.5, 0.22, 5.6, 0x5b1f26);
      prop(g, "block", -5.02, 3.95, 3, 0.1, 0.62, 5.7, 0x2b1218);
      for (let i = 0; i < 17; i++) bulbs.push(prop(g, "ball", -4.94, i % 2 ? 4.2 : 3.72, 0.3 + i * 0.337, 0.11, 0.11, 0.11, 0xffe08a));
      for (const [z, w] of [[1.1, 1], [4.9, 1]]) { prop(g, "block", -6.35, 1.75, z, 0.08, 1.7, w, 0xd8c79c); prop(g, "block", -6.3, 2.2, z, 0.06, 0.24, w * 0.8, 0x7b1e2e); prop(g, "block", -6.3, 1.55, z, 0.06, 0.62, 0.34, 0x1c1a23); }
      for (const z of [0.4, 5.6]) prop(g, "limb", -5.1, 1.85, z, 0.12, 3.7, 0.12, 0xb8893f);
      prop(g, "block", -5.7, 0.09, 3, 1.5, 0.18, 4, 0x7a2430);
      // A brewer's dray, standing in the road where he'll want it.
      prop(g, "block", 0.4, 0.85, -5, 1.7, 0.16, 2.8, 0x5c4028);
      for (const s of [-1, 1]) for (const e of [-1, 1]) wheel(g, 0.4 + s * 0.92, 0.46, -5 + e * 0.95, 0.9);
      for (let i = 0; i < 5; i++) prop(g, "limb", 0.05 + (i % 2) * 0.72, 1.3 + (i > 3 ? 0.72 : 0), -5.8 + (i % 4 >> 1) * 0.95, 0.62, 0.74, 0.62, i % 2 ? 0x7c5a34 : 0x6d4d2c);
      hat = new T.Group();
      g.add(hat);
      prop(hat, "limb", 0, 0.03, 0, 0.44, 0.046, 0.44, 0x14131a);
      prop(hat, "limb", 0, 0.2, 0, 0.29, 0.36, 0.29, 0x1c1a23);
      prop(hat, "limb", 0, 0.08, 0, 0.3, 0.06, 0.3, 0x6a2030);
      hat.position.y = -9;
    });
    const audience = () => guests.forEach((a, i) => { put(a, [1.2, 2.2, 1.6, 2.7][i], [5.6, 4.4, 2.6, 1.4][i], -PI / 2); a.i = i; });
    const dash = (a, A, B) => (k) => { between(a, A, B, smooth(k)); a.speed = 6; a.low = 0.7; a.air = 0.35 * sin(PI * k); smear(a, k * 2); };
    // Scatter: the coat empties, and what was in it goes up the street.
    const scatter = (a, from, to) => (k) => {
      const off = part(k, 0.2, 0.3), back = part(k, 0.86, 0.94), u = smooth(part(k, 0.36, 0.86));
      a.x = from[0]; a.z = from[1]; a.speed = 0;
      if (back > 0) { a.x = to[0]; a.z = to[1]; }
      a.model.root.scale.setScalar(off > 0 && back < 1 ? Math.max(0.001, back || 1 - off) : 1);
      evolution.fly(from[0] + (to[0] - from[0]) * u, 1.2 + 1.5 * sin(PI * u), from[1] + (to[1] - from[1]) * u, roomTime * 1.4, off > 0 && back < 1 ? 0.35 + 0.75 * sin(PI * part(k, 0.2, 0.94)) : 0);
    };
    const flutter = () => { for (let i = 0; i < 9; i++) sound.tone(300 + 70 * (i % 4), 160, 0.05, 0.05, i * 0.07, "triangle"); };
    const law = () => police.forEach((a, i) => put(a, 2.7 - 2.2 * i, -9.3 - 0.9 * i, 0));
    return {
      always(now) { bulbs.forEach((m, i) => m.material.color.setHex((i + Math.floor(now * 5)) % 4 ? 0xffe08a : 0x8a5a26)); },
      open: "Sawdust on my cuffs. He sweeps the stage, works the trapdoor, and knows for a fact that tonight there isn’t one.",
      steps: [
        { enter() { show_(mateo); be(mateo); Object.assign(p, { x: 1.4, z: 17, dir: 0, yaw: 0 }); put(roe, -4.1, 6.4, PI / 2); audience(); show_(mateo, roe, ...guests); }, go: [-2.9, 6.9], label: "The Vanishing Gentleman", hint: "He wants a word before the show", face: roe, say: [
          ["Valentine Roe", "“Reyes. Good. They’ve locked us out of our own theatre, so I’m doing it in the street.” He smells of violets, and under that of nothing at all. “If anybody asks you afterwards, there was a trapdoor.”", [["“In the road, sir?”", "“People will believe in any amount of trapdoor, Mateo. It’s a great kindness to them.”"], ["“And if they ask me before?”", "“Then you’ve no idea, and you’ll look it. That’s why I pay you.”"]]],
          ["Valentine Roe", "He looks up at his own name, in bulbs. “She hates this,” he says. “She says we oughtn’t to be on a poster. I said, dear heart, where better?”", "Stand clear"],
        ] },
        { hint: "“Watch the dark bit. Everybody watches the lamp.”", secs: 6.6, enter() { put(p, 0.9, 7, -1.2); p.yaw = -1.2; put(roe, -4.2, 8, PI); audience(); },
          run(k, t) {
            const hops = [[0.16, [-4.2, 8], [-4.4, 0.4]], [0.46, [-4.4, 0.4], [-0.8, 0]], [0.72, [-0.8, 0], [-3.9, 7.6]]];
            roe.speed = roe.air = roe.low = 0;
            for (const [from, A, B] of hops) { const u = part(k, from, from + 0.055); if (u > 0 && u < 1) dash(roe, A, B)(u); else if (u >= 1) { roe.x = B[0]; roe.z = B[1]; } }
            if (!roe.speed) turn(roe, guests[1], 9);
            guests.forEach((a) => { turn(a, roe, 7); a.gesture = t > 5; });
          },
          cues: [[1, whip], [1.4, "He was there. Now he’s there."], [3, whip], [3.4, "It isn’t fast. I’d have seen fast. He just leaves out the middle."], [4.7, whip], [5.3, "They’re clapping."]],
          cam: () => [3.4, 2.2, 7.6, -3.2, 1.2, 3.4] },
        { learn: ["Slip"], text: "The dark’s all one piece. He goes in at this end and he’s already at the other. The only thing you have to do is not think about the part where you’re nowhere.", how: "In a hunt, stand in shadow, face where you want to be, and choose Slip from Powers." },
        { hint: "“And now, a small step.”", secs: 5.4, enter() { put(p, 0.4, 6.4, -0.3); p.yaw = -0.3; put(roe, -3.6, 0.6, 0.6); audience(); },
          run(k) {
            const run_ = part(k, 0.12, 0.3), u = part(k, 0.3, 0.62);
            if (run_ < 1) between(roe, [-3.6, 0.6], [-2.6, -0.9], run_);
            else if (u < 1) { between(roe, [-2.6, -0.9], [3.6, -9.6], u); roe.jump = 3.5 * sin(PI * u); roe.air = Math.min(1, 2.4 * sin(PI * u)); roe.speed = 0; }
            else { roe.jump = roe.air = roe.speed = 0; roe.dir = 0.6 + PI * smooth(part(k, 0.68, 0.84)); roe.gesture = k > 0.84; }
            guests.forEach((a) => { turn(a, roe, 6); a.gesture = k > 0.7; });
          },
          cues: [[0.5, "Four paces of run-up. For show, I think."], [1.6, () => sound.tone(165, 60, 0.3, 0.14)], [2, "Over the dray, over the barrels, over a man’s hat."], [3.35, () => sound.tone(133, 49, 0.2, 0.2)]],
          cam: (k) => { const u = smooth(part(k, 0.24, 0.66)); return [4.9, 1.5, 0.4 - 2.6 * u, -3 + 6.2 * u, 1.3 + 2.1 * sin(PI * part(k, 0.3, 0.62)), -0.4 - 9 * u]; } },
        { learn: ["Bound"], text: "You don’t jump at a place. You decide you’ve landed, and then you let the rest of you catch up. He doesn’t bend his knees when he comes down. I notice that. Nobody else does.", how: "Always with you now. A pounce reaches two metres further, and the long ones cost 4 hunger." },
        { enter() { put(roe, 3.6, -9.6, PI); put(p, 0.8, 3, 0); p.yaw = 0; audience(); law(); police.forEach((a, i) => put(a, 4.6 - 9 * i, -17 + i, PI)); show_(mateo, roe, ...guests, ...police); }, go: [2.6, -8.4], label: "Mr. Roe", hint: "Whistles, from the harbour end", face: roe, say: [
          ["Valentine Roe", "“Ah,” he says. “She’s told on me.” Two policemen, walking the way they do when they’ve been given a description. He hands Mateo a folded playbill. “Keep that. There won’t be another printing.”", [["“Run, sir!”", "“In front of an audience?” He straightens his cuffs. He looks truly happy. I haven’t seen one of them look happy before."], ["“What did you do?”", "“I let them see me, Mateo. It’s the only thing she minds.” He looks truly happy. I haven’t seen one of them look happy before."]]],
        ] },
        { hint: "“Ladies and gentlemen—”", secs: 8, enter() { put(roe, 1.7, -10.6, PI); put(p, 3.9, -7.2, -0.6); p.yaw = -0.6; law(); hat.position.y = -9; },
          run(k) {
            police.forEach((a, i) => { const u = part(k, 0, 0.2); if (u < 1) between(a, [4.6 - 9 * i, -16 + i], [2.7 - 2.1 * i, -11.4 + 0.2 * i], u); else turn(a, roe, 8); a.gesture = k > 0.2 && k < 0.45; });
            scatter(roe, [1.7, -10.6], [-5, 14])(k);
            const f = part(k, 0.28, 0.4);
            if (f > 0) { hat.position.set(1.7, Math.max(0.02, 1.75 * (1 - f * f)), -10.6); hat.rotation.z = 3.14 * (1 - f); }
          },
          leave() { roe.model.root.scale.setScalar(1); roe.model.root.visible = false; evolution.fly(0, -20, 0, 0, 0); },
          cues: [[1.4, "“Got you,” says one of them, and he has. He’s got a sleeve."], [1.7, flutter], [2.6, flutter], [3.4, "It’s a coat with nobody in it, and then it isn’t a coat."], [4.6, flutter], [6, "Right over their heads. Right over the bulbs."]],
          cam: (k) => (k < 0.4 ? [4.6, 1.9, -7.4, 1.6, 1.2, -10.6] : [4.4 - 3 * smooth(part(k, 0.4, 0.7)), 1.9 + 2.4 * smooth(part(k, 0.4, 0.7)), -11.5 + 9 * smooth(part(k, 0.45, 1)), 1.7 - 6 * smooth(part(k, 0.36, 0.86)), 2, -9.5 + 22 * smooth(part(k, 0.36, 0.86))]) },
        { learn: ["Bats"], text: "Everybody’s a crowd that’s agreed to stand close together. He just calls it off. The trick isn’t the going. The trick’s remembering, afterwards, which of you was which.", how: "In a hunt, choose Bats from Powers. For four seconds nobody can see you, hear you or catch you." },
        { mine: "Scatter", hint: "Hands on both my arms. His arms. There’s a very great deal of me", secs: 6, enter() { put(roe, 1.7, -10.6, PI); law(); police.forEach((a, i) => { put(a, i ? 0.95 : 2.45, -10.6, 0); a.dir = angle(a, roe); }); put(mateo, 3.9, -7.2, -0.6); show_(mateo, roe, ...police); be(roe); hat.position.y = -9; },
          run(k) { if (!running) { p.x = 1.7; p.z = -10.6; p.dir = PI; police.forEach((a) => (a.gesture = true)); return; } scatter(p, [1.7, -10.6], [1.2, 9.5])(k); police.forEach((a) => { a.gesture = false; a.look = sin(roomTime * 7) * 0.8; }); },
          leave() { roe.model.root.scale.setScalar(1); evolution.fly(0, -20, 0, 0, 0); hat.position.set(1.7, 0.02, -10.6); },
          cues: [[0.3, "Call it off. All of you. Go on."], [1.3, flutter], [2.3, flutter], [3, "I can see the street fourteen times."], [3.6, flutter]],
          cam: (k) => { const u = smooth(part(k, 0.36, 0.86)); return [3.6 - 1.4 * u, 2 + 1.4 * u, -13.8 + 17 * u, 1.6, 1.3 + u, -10.4 + 20 * u]; } },
        { enter() { show_(mateo, ...police); be(mateo); put(p, 2.6, -8.6, -0.4); p.yaw = -0.4; show_(mateo, ...guests); hat.position.set(1.7, 0.02, -10.6); hat.rotation.z = 0; }, go: [2.2, -9.8], label: "His hat", hint: "They’re still clapping", y: 0.7, say: [
          ["Mateo Reyes", "It’s warm, and it weighs what a hat weighs. By the morning every bill on the quay’s been scraped off the walls, and there’s a woman in grey in the box office, asking how many people saw.", "Pick it up"],
        ] },
        { card: () => [["Bracken Quay, 1888", "Valentine Roe never played again, there or anywhere. For the rest of his life, when people asked him, Mateo said that there’d been a trapdoor.", "Open my hand"]], end: wake([
          ["The side door", "No playbill. Four bright scratches on the fare. I’m standing in the darkest part of the doorway, and I don’t remember walking to it.", "Step out of it"],
          ["The side door", town().missing.includes("Cal Reyes") ? "Reyes. There was a Cal Reyes who drove the late bus. He did coin tricks for the kids at the back." : "Reyes. Cal drives the late bus. He does coin tricks for the kids at the back. When they ask him how, he says there’s a trapdoor.", "Go out"],
        ]) },
      ],
    };
  }
  const whip = () => { sound.tone(440, 66, 0.3, 0.12); sound.tone(90, 40, 0.2, 0.12, 0.05); };

  // ---------------------------------------------------------------- 1893
  // The infirmary's full, so the beds are in the street. Dr. Fell does the nights.
  function ward() {
    const sister = actor("sister", { hair: 7, hairColor: 0, skin: 2, outfit: 7, cloth: 5, body: 3, wear: 3 }, (m) => { skirt(0x2c4256)(m); prop(m.spine, "block", 0, 0.12, -0.17, 0.36, 0.62, 0.03, 0xe9e4d6); prop(m.spine, "skirt", 0, -0.5, -0.05, 0.6, 0.9, 0.66, 0xe2dccc); });
    const fell = actor("fell", { hair: 26, hairColor: 8, skin: 9, outfit: 16, cloth: 2, body: 4, extra: 9, beard: 3, mouth: 2 });
    const porter = actor("porter", { hair: 11, hairColor: 0, skin: 4, outfit: 0, cloth: 3, body: 1, beard: 1 });
    const sick = [0, 1, 2, 3, 4].map((i) => actor("sick" + i, { hair: [25, 12, 23, 24, 26][i], hairColor: [5, 0, 4, 2, 9][i], skin: [10, 2, 9, 5, 11][i], outfit: 1, cloth: [15, 3, 15, 0, 15][i], body: [3, 0, 3, 2, 1][i] }));
    const beds = [[-3.7, 9], [3.7, 6], [-3.7, 1.5], [3.7, -2.5], [-3.7, -6]];
    only([-1, 12], [1, 4], [-1, -4], [1, -12]);
    eyes(fell, 0xff2a22);
    let fright = 1;
    sick[0].model.root.scale.setScalar(0.84);
    furnish((g) => {
      beds.forEach(([x, z], i) => {
        const s = Math.sign(x);
        for (const e of [-1, 1]) { prop(g, "block", x + e * 1.12, 0.62, z, 0.06, e * s > 0 ? 1.24 : 0.9, 1.02, 0x3d444c); for (const f of [-1, 1]) prop(g, "block", x + e * 1.05, 0.22, z + f * 0.44, 0.06, 0.44, 0.06, 0x3d444c); }
        prop(g, "block", x, 0.46, z, 2.2, 0.14, 0.96, 0xc9c2b0);
        prop(g, "block", x - s * 0.42, 0.64, z, 1.24, 0.28, 0.98, [0x7d3a36, 0x4d5b6b, 0x7a6b52, 0x7d3a36, 0x4d5b6b][i]);
        prop(g, "block", x + s * 0.82, 0.58, z, 0.42, 0.14, 0.62, 0xe8e3d4);
        // Canvas over the head of each bed, on two poles.
        for (const f of [-1, 1]) prop(g, "limb", x - s * 0.1, 1.3, z + f * 0.95, 0.05, 2.6, 0.05, 0x6a5138);
        prop(g, "block", x + s * 0.85, 2.58, z, 2.1, 0.05, 2.1, 0xb8ac90).rotation.z = s * 0.12;
        prop(g, "block", x + s * 1.55, 0.35, z + 0.9, 0.4, 0.7, 0.4, 0x5b432e);
        prop(g, "limb", x + s * 1.55, 0.8, z + 0.9, 0.08, 0.2, 0.08, 0xe9e0c4);
        prop(g, "ball", x + s * 1.55, 0.95, z + 0.9, 0.07, 0.12, 0.07, 0xffc65c);
      });
    });
    // Everyone lies with their head to the wall.
    const abed = () => sick.forEach((a, i) => { const s = Math.sign(beds[i][0]); put(a, beds[i][0] + s * 0.02, beds[i][1], (s * PI) / 2); a.dead = true; a.fallTime = -9; });
    const page = (names) => "“Tues. — bed 5, gone by morning. Attended: " + names + "\nThurs. — bed 3, gone by morning. Attended: " + names + "\nSat. — bed 5 again, a girl. No fever. Attended: " + names;
    const gold = (a, k) => eyes(a, k > 0.5 ? 0xffd45e : 0xff2a22);
    // What it looks like from the other side of his spectacles.
    const face = (a, b) => (k) => { const f = angle(a, b), u = smooth(k); return [a.x + (1.5 - 0.62 * u) * sin(f + 0.2), 1.62, a.z - (1.5 - 0.62 * u) * cos(f + 0.2), a.x, 1.6, a.z]; };
    const wipe = (a, who) => (k) => {
      turn(a, who, 6); turn(who, a, 6);
      gold(a, k > 0.1 && k < 0.9 ? 1 : 0);
      blur = sin(PI * part(k, 0.2, 0.95));
      who.look = 0;
    };
    const hum = () => { sound.tone(196, 194, 3, 0.09); sound.tone(293, 294, 3, 0.05, 0.2); };
    return {
      open: "Carbolic, and cold feet. She’s been on since six. There’s a pencil on a string round her neck.",
      pose(now) {
        sick.forEach((a, i) => {
          if (!a.model.root.visible) return;
          a.model.root.position.y = 0.43;
          a.model.head.rotation.y = 0.2 * sin(now * 0.4 + i);
          if (i !== 0 || !fright) return;
          // Bed one can't lie still.
          a.model.spine.rotation.x += 0.35 * fright * Math.abs(sin(now * 5));
          a.model.arms.forEach(([arm], j) => (arm.rotation.x = fright * (1.2 + 0.9 * sin(now * 9 + j * 2))));
          a.model.head.rotation.y = 0.8 * fright * sin(now * 8);
        });
      },
      steps: [
        { enter() { show_(sister); be(sister); Object.assign(p, { x: 0.4, z: 17, dir: 0, yaw: 0 }); abed(); fright = 1; put(fell, -0.9, 6.9, PI); show_(sister, fell, ...sick); }, go: [-2.1, 9.7], label: "Bed one", hint: "The boy in bed one’s been screaming since ten", say: [
          ["Sister Okoye", "He’s nine. He thinks that the blanket’s on fire. It takes two people to hold him, and there’s only one of her. She’s sung him everything she knows.", "Hold his hand"],
          ["Dr. Fell", "“Allow me, Sister.” He’s taken his spectacles off to clean them. He always does it before he looks at them, and never before he looks at her.", "Move over"],
        ] },
        { hint: "He only looks at him", secs: 7, enter() { put(p, -0.9, 7.1, -1); p.yaw = -1; put(fell, -2.9, 7.95, -2); fright = 1; },
          run(k) { fell.dir = angle(fell, { x: -4.4, z: 9 }); gold(fell, k > 0.18 && k < 0.92 ? 1 : 0); fright = 1 - smooth(part(k, 0.3, 0.62)); fell.gesture = k > 0.2 && k < 0.7; },
          leave() { fright = 0; gold(fell, 0); },
          cues: [[0.2, () => sound.scream()], [1.4, hum], [2, "“There,” says the doctor. “That’s not yours. You can put it down.”"], [4.4, "And he does. You can see him do it, one finger at a time."], [5.4, hum]],
          cam: (k) => [-2.3 - 0.35 * k, 2.05 - 0.25 * k, 11.3 - 0.6 * k, -3.7, 0.95 + 0.1 * k, 8.5] },
        { learn: ["Calm"], text: "He doesn’t take the fear away. He takes the weight of it, just for a minute, and there’s so little in him that there’s plenty of room.", how: "In a hunt, choose Calm from Powers to settle the nearest frightened person who’s in view. With Lure, you can now borrow a voice like Sabine. Equip it in Quick powers." },
        { enter() { put(p, -0.6, 8, 0); p.yaw = 0; put(fell, 2.1, -1.6, 0); show_(sister, fell, ...sick); }, go: [-2.1, -5.2], label: "Bed five", hint: "Bed five’s very quiet. Bed five’s always very quiet", say: () => [
          ["Sister Okoye", "She’s cold, and there’s nothing the matter with her. She only came in with a broken wrist. The bandage on it is fresh, and it’s on the wrong arm.", "Look in the book"],
          ["The ward book", page("Dr. Fell") + "”\n\nIt’s her own writing. She’s underlined his name each time, a bit harder.", "Close it"],
        ] },
        { enter() { sick[4].model.root.visible = false; put(porter, 4.7, -13.5, PI); put(fell, 1, -9.6, PI); show_(sister, fell, porter, ...sick.slice(0, 4)); }, go: [0.6, -7.9], label: "Dr. Fell", hint: "Ask him. Somebody’s got to ask him", face: fell, say: [
          ["Dr. Fell", "“You keep very thorough notes, Sister.” He says it with real admiration. “I’ve worked with people who’d been here twenty years who never noticed a thing. Well. They had. They’d just gone and lost it.”", [["“She was eleven.”", "“She was in pain. She isn’t. I do ask you to believe I choose the ones who’re going anyway.” He looks at bed five. “Mostly.”"], ["Hold the book tighter", "“No, do hang on to it. I like to know what I’ve been up to.”"]]],
          ["The porter", "“Sister! Come away from him!” It’s Amos from the night gate, running, with his boots undone. “I saw him! At the girl’s bed! I saw what he does!”", "Turn round"],
        ] },
        { hint: "“Did you, Amos?”", secs: 7.4, enter() { put(p, -0.9, -8.2, 0.5); p.yaw = 0.5; put(fell, 1, -9.6, 0.6); put(porter, 4.7, -14.5, PI); show_(sister, fell, porter, ...sick.slice(0, 4)); },
          run(k) { const u = part(k, 0, 0.2); if (u < 1) { between(porter, [4.7, -14.5], [2, -11], u); fell.dir = angle(fell, porter); } else wipe(fell, porter)(part(k, 0.2, 1)); },
          leave() { blur = 0; gold(fell, 0); },
          cues: [[1.8, hum], [2.4, "“What did you see?” says the doctor, and he takes his spectacles off."], [4.2, hum], [4.9, "“I saw,” says Amos. “I was. There’s a. I’ve come about the gate, sir.”"]],
          cam: (k) => (k < 0.2 ? [-1.4, 1.8, -7.6, 1.8, 1.3, -10.8] : face(fell, porter)(part(k, 0.2, 0.75))) },
        { learn: ["Forget"], text: "It’s like taking a picture down. The nail’s still there. The mark on the wallpaper’s still there. They’ll walk past it every day of their lives, and wonder why they’ve slowed down.", how: "In a hunt, choose Forget from Powers. The nearest witness loses the whole night." },
        { mine: "Look", hint: "I’m not behind her eyes any more. I’m in front of them", secs: 7, enter() { put(sister, 0.6, -7.9, 0); put(fell, 1, -9.6, PI); show_(sister, fell, ...sick.slice(0, 4)); be(fell); sister.dir = angle(sister, fell); },
          run(k) { if (!running) { p.x = 1; p.z = -9.6; p.dir = angle(p, sister); sister.speed = 0; return; } wipe(p, sister)(k); },
          leave() { blur = 0; gold(fell, 0); },
          cues: [[0.2, "She knows what’s coming. She’s writing as fast as she can."], [1.2, hum], [3, "I don’t want to. It doesn’t seem to matter which of us that is."], [4, hum], [5.4, "The pencil stops."]],
          cam: (k) => { const f = angle(sister, p), u = running ? smooth(part(k, 0, 0.8)) : 0; return [sister.x + (1.7 - 0.7 * u) * sin(f - 0.22), 1.6, sister.z - (1.7 - 0.7 * u) * cos(f - 0.22), sister.x, 1.55, sister.z]; } },
        { card: () => [
          ["The ward book", page("\u00a0".repeat(18) + "\u2009") + "”\n\nIt’s her own writing. There’s a gap each time, and the pen’s gone neatly round it.", "Turn the page"],
          ["Sister Okoye", "She reads it twice, and she can’t think what she meant. She’s got a feeling like having left something on the stove. On the last page there’s one line, in pencil, on a slant, that he hadn’t noticed. ASK WHOSE EYES THESE ARE.", "Open my hand"],
        ], end: wake([
          ["The side door", "She saw me. Not him. Right at the end, when I was looking out of him at her, she saw there was somebody else in there. And I did it anyway.", "Put it away"],
          ["The side door", town().missing.includes("Tamsin Okoye") ? "Okoye. There was a Tamsin Okoye on the ambulances. She wrote everything down." : "Okoye. There’s a Tamsin Okoye on the ambulances. She writes everything down. It runs in the family, she says, and nobody knows why.", "Go out"],
        ]) },
      ],
    };
  }

  // ---------------------------------------------------------------- 1898
  // Emil Lind mends clocks. He's been asked to look at the works of a bell.
  function clockmaker() {
    const emil = actor("emil", { hair: 26, hairColor: 9, skin: 11, outfit: 0, cloth: 4, body: 4, extra: 9, beard: 4 }, (m) => prop(m.spine, "block", 0, 0, -0.17, 0.36, 0.7, 0.03, 0x54422f));
    const vey = actor("vey", guestLooks[GREY], (m) => { skirt(0x4a464f)(m); m.wings_ = evolution.grow(m, "wings"); evolution.grow(m, "claws"); });
    eyes(vey, 0xff2a22);
    const wings = vey.model.wings_;
    let open = 0, flap = 0;
    const guard = [keeper(1), keeper(2)];
    const hides98 = [[1.7, 7.6], [-1.6, 3.2], [1.4, -1], [-2.4, -5.4], [1.5, -9.4]];
    furnish((g) => {
      for (const [x, z] of hides98) crate(g, x, z);
      // The chandler's stall, and the keepers' box with the twin of the lock.
      prop(g, "block", -5.3, 0.5, 6, 0.9, 1, 2.2, 0x4a3424);
      prop(g, "block", -5.2, 2.3, 6, 1.5, 0.12, 2.5, 0x2f4148);
      for (let i = 0; i < 7; i++) prop(g, "limb", -5.05, 1.16, 5.2 + i * 0.27, 0.1, 0.32, 0.1, i % 3 ? 0x17141a : 0xd9cfae);
      prop(g, "block", 5.35, 1.15, -4, 0.9, 2.3, 1.1, 0x3a1b20);
      prop(g, "block", 4.87, 1.2, -4, 0.06, 0.24, 0.2, 0xc9a14d);
      // His shop front, and the bell down off its tower on a cart.
      prop(g, "block", 5.95, 1.5, 13, 0.7, 3, 3.6, 0x33433c);
      prop(g, "block", 5.56, 1.75, 13.5, 0.05, 1.5, 1.9, 0xffc873);
      for (const z of [12.6, 13.5, 14.4]) prop(g, "block", 5.52, 1.75, z, 0.05, 1.56, 0.07, 0x22302a);
      prop(g, "block", 5.56, 1.2, 11.9, 0.06, 2.3, 0.86, 0x251d17);
      for (let i = 0; i < 4; i++) { prop(g, "limb", 5.5, 1.35 + (i % 2) * 0.55, 12.9 + i * 0.4, 0.05, 0.3, 0.3, 0xcfa252).rotation.z = PI / 2; }
      prop(g, "limb", 5.3, 3.35, 13, 0.14, 0.95, 0.95, 0xe9dfc2).rotation.z = PI / 2;
      for (const f of [0, 1.9]) { const h = prop(g, "block", 5.2, 3.35, 13, 0.04, 0.07, 0.36, 0x1b1a1f); h.rotation.x = f; }
      prop(g, "block", -2.6, 0.72, -14.5, 1.9, 0.16, 2.8, 0x5c4028);
      for (const s of [-1, 1]) for (const e of [-1, 1]) wheel(g, -2.6 + s, 0.42, -14.5 + e * 0.95, 0.82);
      prop(g, "limb", -2.6, 1.55, -14.5, 0.72, 0.9, 0.72, 0x9c7a3e);
      prop(g, "limb", -2.6, 1, -14.5, 1.2, 0.36, 1.2, 0xb18c48);
      prop(g, "limb", -2.6, 2.08, -14.5, 0.2, 0.24, 0.2, 0x7c6130);
    });
    const order = [[-1, -20], [1, -20], [1, -12], [-1, -12], [-1, -4], [1, -4]];
    const some = (n) => { only(); for (const l of posts) l.lit = true; order.slice(0, n).forEach(([x, z]) => (lamp(x, z).lit = false)); gloom = n / 6; };
    const eaves = roofAt(-2);
    const scale = (k) => {
      const u = smooth(part(k, 0.12, 0.8));
      vey.x = -5.95; vey.z = -2; vey.dir = -PI / 2; vey.speed = 0;
      vey.jump = 0.15 + (eaves - 0.5) * u;
      if (k > 0.8) { const o = smooth(part(k, 0.8, 1)); vey.jump = eaves - 0.35 + 0.35 * o; vey.x = -5.95 - 0.95 * o; vey.dir = -PI / 2 + PI * o; }
    };
    const spider = (k) => {
      const on_ = 1 - part(k, 0.8, 0.9), s = sin(k * 70);
      vey.model.root.rotation.x = -0.16 * on_;
      if (on_ > 0) {
        vey.model.arms.forEach(([arm, elbow], i) => { arm.rotation.set(2.2 + (i ? -0.5 : 0.5) * s, 0, (i ? 1 : -1) * 0.75); elbow.rotation.x = 0.6; });
        vey.model.legs.forEach(([leg, knee], i) => { leg.rotation.set(1 + (i ? 0.45 : -0.45) * s, 0, (i ? 1 : -1) * 0.6); knee.rotation.x = -1.5; });
        // She keeps looking at him while she does it.
        vey.model.head.rotation.set(-0.35, 2.4 * part(k, 0.3, 0.5), 0);
      }
    };
    const glide = (a, A, B, hA, hB) => (k) => {
      const u = part(k, 0.22, 0.88);
      open = part(k, 0.02, 0.2) * (1 - part(k, 0.9, 1));
      if (u <= 0) { a.x = A[0]; a.z = A[1]; a.jump = hA; a.dir = atan2(B[0] - A[0], A[1] - B[1]); }
      else { between(a, A, B, u); a.jump = hA + (hB - hA) * u + 1.2 * sin(PI * u); }
      a.speed = 0;
      a.air = 0.75 * sin(PI * u);
      flap += dt * 7;
    };
    const flown = () => { evolution.spread(wings, open > 0.5, flap); for (const w of wings) w.scale.setScalar(Math.max(0.001, 1.25 * open)); };
    const beatWings = () => { for (let i = 0; i < 4; i++) sound.tone(88, 40, 0.2, 0.16, i * 0.42); };
    return {
      pose() { flown(); },
      open: "Oil on my thumbs. Something’s ticking in his waistcoat that he didn’t make, and he wishes that he’d never opened it.",
      steps: [
        { enter() { open = 0; some(0); show_(emil); be(emil); Object.assign(p, { x: 0.8, z: 17, dir: 0, yaw: 0 }); }, go: [4.7, 14.2], label: "His window", hint: "Look at the watch again, in the light", y: 1.8, say: [
          ["The pocket watch", "She’d brought it in to be cleaned. There’s grey dust where the jewels ought to be. And there’s a list inside the case. Night workers, each trusted with a key, a route, a name.", "Read the names"],
          ["The pocket watch", "Pike, 1849. Loom. Reed, crossed through. Roe, crossed through. Fell. There’s a line ruled ready under the last one, and on it, in fresh ink, in a hand that he doesn’t know, somebody’s added my name. Mine. And the bar, and the hours I work.", "Shut the case"],
        ] },
        { enter() { put(guard[0], -3, 1, 0); put(guard[1], 3, -7.4, 0); show_(emil, ...guard); },
          leave() { for (const a of guard) a.model.root.visible = false; },
          sneak: { start: [3.6, 13], duck: 0.95, covers: hides98, caught: "“Not until morning, Mr. Lind.” They walk him back up the street, one on each side, like nephews.",
          guards: [{ who: guard[0], a: [-3.6, 1.2], b: [3.6, 0.6], rate: 0.5, from: 1 }, { who: guard[1], a: [3.4, -7.2], b: [-3.2, -7.6], rate: 0.45, from: 0 }],
          stops: [
          { go: [-4.2, 6], label: "Black wax", hint: "They’ve sent him the bell to mend, and two of hers to mind it", y: 1.4, say: [
            ["The ship’s chandler", "He sells black wax to the cathedral, by the stone. It’s soft, and it takes a perfect impression. “What’s it for?” he says. Then he looks down the street at the lanterns, and says that he doesn’t want to know.", "Warm it in one hand"],
          ] },
          { go: [4.2, -4], label: "The lock", hint: "Keep out of the red light. The lock on their box is twin to the one on the bell", y: 1.4, say: [
            ["The keepers’ box", "He presses the wax to the lock and counts to ten. Forty years of other people’s clocks. He cuts the key out of a watch spring, by feel, behind a crate, with his tongue between his teeth.", "Try it on the bell"],
          ] },
          { go: [-1.2, -13.6], label: "The bell", hint: "He’s got a key. He knows what he’s going to do", y: 1.6, say: [
          ["Emil Lind", "There’s a chain through the wheels. He feeds his scarf through it, link by link, so that it comes up without a sound.", "Take the bell apart"],
          ["Emil Lind", "It comes to pieces like any other clock. The tongue’s iron, no longer than his forearm, and it’s been humming to itself since they took it down. When he puts his ear to it, it’s saying names.", [["Unhook it", "It weighs nothing. Then it weighs a very great deal. Then it’s only iron, under his coat."], ["Listen for mine", "It gets as far as the first letter. He unhooks it."]]],
          ["Emil Lind", "“Without that,” he tells the bell, “you’re a bucket.” And every lamp at the harbour end leans over sideways, although there isn’t any wind.", "Turn round"],
          ] }] } },
        { hint: "There isn’t any wind", secs: 8, enter() { some(0); put(p, -0.6, -8.6, 0); p.yaw = 0; put(vey, 0.6, -21, PI); show_(emil, vey); },
          run(k, t) {
            const n = Math.floor(part(k, 0.12, 0.92) * 6.99);
            some(n);
            // Every time one goes, she's nearer. I never once see her walk.
            const z = [-21, -20, -17, -15.5, -13.5, -12, -11][n];
            vey.x = [0.6, -1, 1.4, 0.2, 1.1, 0.3, 0.3][n];
            vey.z = z; vey.speed = 0; vey.dir = angle(vey, p);
          },
          leave() { some(6); },
          cues: [[1, puff], [1.6, "She doesn’t touch them. She looks at one, and it’s ashamed of itself."], [2, puff], [3, puff], [3.9, puff], [4.6, "Between one lamp and the next, she’s closer."], [5, puff], [5.9, puff], [6.7, "“Mr. Lind. You’ve something of mine.”"]],
          cam: (k) => [1.6 - 0.6 * k, 1.75, -6.4 - 0.4 * k, 0, 1.6, -14] },
        { learn: ["Blackout"], text: "Light’s only a habit that a lamp’s got into. She reminds it that it needn’t. I felt it from inside, that time, like a word on the tip of my tongue.", how: "In a hunt, stand near a lamp and choose Blackout from Powers. It stays out until morning." },
        { enter() { some(6); vey.model.root.visible = false; put(p, -0.4, -7.6, PI); p.yaw = PI; show_(emil); }, go: [1.5, 1.6], label: "Run", hint: "Run. The shop. Run", act() { sound.scrape(); } },
        { hint: "Don’t stop to look. He stops to look", secs: 6.8, enter() { some(6); put(p, 1.6, 2, 0); p.dir = p.yaw = -1.1; put(vey, -5.95, -2, -PI / 2); show_(emil, vey); },
          run: scale, pose: spider,
          cues: [[0.4, "There’s a noise like somebody doing up a great many buttons."], [0.9, () => sound.scrape()], [2.4, "It’s her fingers. It’s bare brick. There’s nothing there to hold."], [3, () => sound.scrape()], [5.2, "She never stopped looking at him, the whole way up."]],
          cam: (k) => [-0.4 + 0.5 * k, 1.5, 2.6, -5.9, 1.2 + (eaves - 1) * smooth(part(k, 0.12, 0.8)), -1.6] },
        { learn: ["Wall climb"], text: "Down’s only an opinion. She’s got her hands in the gaps where the mortar thinks nobody’s looking, and she goes up a house the way I’d go up to bed.", how: "Your wall grip is stronger now. Climb faster and hold on longer." },
        { enter() { some(6); put(vey, -6.9, -2, PI / 2); vey.jump = eaves; show_(emil, vey); put(p, 1.6, 3, PI); p.yaw = PI; }, go: [3.9, 11.4], label: "The door", hint: "Twelve yards. The key’s in his hand", y: 1.6, act() { sound.tone(1900, 1500, 0.07, 0.06); } },
        { hint: "The key’s in the wrong hand", secs: 6.6, enter() { some(6); put(p, 3.9, 10.4, 0.2); p.yaw = -0.6; put(vey, -6.9, -2, PI / 2); vey.jump = eaves; show_(emil, vey); },
          run(k) { glide(vey, [-6.9, -2], [1.3, 8.2], eaves, 0)(k); turn(p, vey, 6); },
          leave() { open = 0; },
          cues: [[0.5, "Something opens, on the roof, like a wet umbrella."], [1.2, beatWings], [3, beatWings], [3.4, "Oh, they’re horrible. Oh, they’re beautiful."], [5.9, () => sound.tone(133, 49, 0.2, 0.2)]],
          cam: (k) => { const u = part(k, 0.22, 0.88); return [5 - 0.6 * k, 1.5, 11.6, -6.9 + 8.4 * u, 1 + (eaves + 0.6) * (1 - u) + 1.2 * sin(PI * u) + 0.4 * u, -2 + 9.6 * u]; } },
        { learn: ["Wings"], text: "They hurt. Nobody would know, to look at her. They come out through the place where you’d carry somebody, and they hurt every time, and she does it anyway, because then there’s nowhere that she can’t get to.", how: "In a hunt, get up high, face another roof and choose Wings from Powers." },
        { mine: "Open them", hint: "High up. The whole quay, and every heart on it. This is what it’s like to be her", secs: 6.2, enter() { some(6); put(vey, -6.9, -2, PI / 2); vey.jump = eaves; put(emil, 4.4, 11.6, PI); show_(emil, vey); be(vey); p.jump = eaves; },
          run(k) { if (!running) { p.x = -6.9; p.z = -2; p.jump = eaves; p.dir = 2.2; open = 0; return; } glide(p, [-6.9, -2], [6.9, 8], eaves, roofAt(8))(k); },
          leave() { open = 0; },
          cues: [[0.4, () => sound.tone(300, 80, 0.4, 0.12)], [1.1, beatWings], [1.6, "And that’s the worst of it. It’s lovely."], [2.8, beatWings], [4.4, "She’s lonely. She’s so lonely that she’s made it into a town."]],
          cam: (k) => { const u = running ? part(k, 0.22, 0.88) : 0; return [p.x - 3.1 + 0.6 * u, p.jump + 2.2, p.z - 2.9, p.x + 2, p.jump + 0.5, p.z + 2.2]; } },
        { enter() { some(6); put(vey, 1.3, 8.2, 0); show_(emil, vey); be(emil); put(p, 3.9, 10.6, -0.8); vey.dir = angle(vey, p); p.dir = p.yaw = angle(p, vey); }, go: [2.6, 9.4], label: "Sabine Vey", hint: "There’s no point in the door now", face: vey, say: [
          ["Sabine Vey", "“I don’t want you, Mr. Lind. You’ve a bad heart, and you’re cross in the mornings.” Her hat isn’t even crooked. “I want somebody who’s good at nights. One day I’ll want them to have all of this. I’d like to be able to call them, when I do.”", [["“It’s in the harbour.”", "She listens to him for quite a long time. She’s listening to his heart. It’s been broken so often that it can’t tell her anything."], ["Say nothing", "She listens to him not saying it. She’s listening to his heart. It’s been broken so often that it can’t tell her anything."]]],
          ["Sabine Vey", "“Then I’ll have to ask nicely,” she says, and she looks past him, through his eyes, straight at me. “Won’t I?”", "Hold on to it"],
        ] },
        { card: () => [["Emil Lind", "He sews it into the lining of a coat and sells the coat. It’s been bought and sold for a hundred years and more. It was on the rail in the charity shop on Third Street, and it was my size.", "Open my hand"]], end: wake([
          ["The side door", "It’s still there. The hook went, and the ribbon, and the rest of it. This didn’t. There’s a foot of cold iron in the lining of my coat, and it’s trying to remember my name.", "It doesn’t know it"],
          ["The side door", "The bell’s got no tongue. She can’t call me. She’s going to have to ask, and I’m going to have to hear her out.\nI’ve seen everything she can do now. I can do it too.", "Go out"],
        ]) },
      ],
    };
  }
  const puff = () => { sound.tone(420, 110, 0.22, 0.08); sound.tone(70, 44, 0.4, 0.12, 0.04); };

  const scenes = [lamplighter, ringer, gentleman, ward, clockmaker];
  return { begin, clear, goals, tick, view, get busy() { return practice>=0 || !!(steps[at]?.run); }, get humming() { return humming; }, get step() { return steps[at]; } };
})();
