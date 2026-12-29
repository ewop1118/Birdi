// Everything that moves in town when nobody is hunting: traffic, the night
// bus, people heading home, pigeons, a cat, steam, neon and blown newspaper.
const lifeGroup = new T.Group();
scene.add(lifeGroup);
let lifeTime = 0;
const streetLive = () => mode !== "create" && (mode !== "story" || !(indoors() || story.room === "wood" || story.room === "echo"));

// ------------------------------------------------------------------ Traffic
// Routes start and end inside the road tunnels.
const lanes = [
  {slot:2,pts:[[77,-29],[77,29]]},
  { slot: 0, pts: [[0, -30], [0, -4], [1, -1.2], [3.6, 0], [18.4, 0], [21, -1.2], [22, -4], [22, -30]] },
  { slot: 0, pts: [[22, -30], [22, 30]] },
  { slot: 0, pts: [[22, 30], [22, -30]] },
  { slot: 1, pts: [[48, -30], [48, 30]], stop: 31.4 },
  { slot: 1, pts: [[48, 30], [48, -30]], stop: 29.2 },
];
for (const l of lanes) {
  l.at = [0];
  for (let i = 1; i < l.pts.length; i++) l.at.push(l.at[i - 1] + hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]));
  l.length = l.at.at(-1);
}
function along(l, s) {
  let i = 1;
  while (i < l.at.length - 1 && l.at[i] < s) i++;
  const t = (s - l.at[i - 1]) / (l.at[i] - l.at[i - 1]),
    [a, b] = [l.pts[i - 1], l.pts[i]];
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t };
}
function vehicle(kind, paint) {
  const g = new T.Group(),
    bus = kind === "bus",
    van = kind === "van",
    L = bus ? 3.4 : van ? 2.2 : 1.95,
    W = bus ? 0.98 : 0.86,
    dark = 0x121a21;
  if (bus) {
    prop(g, "block", 0, 0.72, 0, W * 2, 0.8, L * 2, paint);
    prop(g, "block", 0, 2.32, 0, W * 2, 0.5, L * 2, paint);
    prop(g, "block", 0, 1.6, 0, W * 1.9, 1, L * 1.96, 0xffe3a0);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 6; i++) prop(g, "block", s * W, 1.6, -L + 0.06 + (i * (L * 2 - 0.12)) / 6, 0.06, 1, 0.12, paint);
      // The last few passengers.
      for (const z of [-1.4, 0.3, 1.9]) {
        prop(g, "ball", s * (W - 0.02), 1.62, z, 0.07, 0.3, 0.26, dark);
        prop(g, "block", s * (W - 0.02), 1.3, z, 0.07, 0.4, 0.44, dark);
      }
    }
    prop(g, "block", 0, 1.62, -L, W * 1.8, 0.92, 0.05, 0x26343d);
    prop(g, "block", 0, 2.34, -L - 0.02, 1.2, 0.26, 0.04, 0xffc65c);
  } else if (van) {
    prop(g, "block", 0, 0.98, 0.36, W * 2, 1.3, L * 1.62, paint);
    prop(g, "block", 0, 0.72, -1.6, W * 2, 0.72, 1.1, paint);
    prop(g, "block", 0, 1.3, -1.42, W * 1.86, 0.55, 0.42, dark);
    for (const s of [-1, 1]) prop(g, "block", s * (W + 0.005), 1.15, 0.6, 0.02, 0.36, 1.9, 0xd9cda8);
  } else {
    prop(g, "block", 0, 0.62, 0, W * 2, 0.5, L * 2, paint);
    prop(g, "block", 0, 0.9, -1.3, W * 1.9, 0.08, 1.1, dim(paint, 1.25));
    prop(g, "block", 0, 1.14, 0.2, W * 1.72, 0.5, 1.9, dark);
    prop(g, "block", 0, 1.42, 0.2, W * 1.74, 0.07, 1.74, paint);
    prop(g, "ball", -0.32, 1.16, -0.2, 0.26, 0.3, 0.26, 0x3a2d2a);
    if (kind === "taxi") prop(g, "block", 0, 1.56, 0.1, 0.56, 0.18, 0.22, 0xffeeb0);
  }
  for (const s of [-1, 1]) {
    prop(g, "block", s * W * 0.7, 0.68, -L - 0.02, 0.3, 0.2, 0.05, 0xfff2c4);
    prop(g, "block", s * W * 0.72, 0.7, L + 0.02, 0.28, 0.16, 0.05, 0xc23a2c);
    for (const z of [-L * 0.64, L * 0.64]) {
      const w = prop(g, "limb", s * (W - 0.06), 0.33, z, 0.64, 0.22, 0.64, 0x0d1115);
      w.rotation.z = PI / 2;
      prop(g, "block", s * (W + 0.06), 0.33, z, 0.02, 0.24, 0.24, 0x808a8d);
    }
    const glow = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffdf9a, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    glow.position.set(s * W * 0.7, 0.68, -L - 0.12);
    glow.scale.setScalar(1.5);
    g.add(glow);
  }
  const cone = new T.BufferGeometry();
  cone.setAttribute("position", new T.Float32BufferAttribute([-0.7, 0, -L, 0.7, 0, -L, 2.6, 0, -L - 8, -0.7, 0, -L, 2.6, 0, -L - 8, -2.6, 0, -L - 8], 3));
  const beam = new T.Mesh(cone, new T.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.15, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  beam.position.y = 0.09;
  g.add(beam);
  g.visible = false;
  scene.add(g);
  extraGroups.push(g);
  return { g, L, W, kind, s: 0, v: 0, lane: null };
}
const garage = [
    [vehicle("car", 0x7d3431), vehicle("taxi", 0xd9a32c), vehicle("van", 0x4d6a70)],
    [vehicle("bus", 0x8f2f2c), vehicle("car", 0x3d5a78), vehicle("car", 0xa9a18c)],
    [vehicle("van",0x375967)],
  ],
  traffic = [
    {car:null,wait:9,turn:0},
    { car: null, wait: 5, turn: 0 },
    { car: null, wait: 2, turn: 0 },
  ];
function headlight(a) {
  let v = 0;
  for (const { car } of traffic) {
    if (!car) continue;
    const dx = a.x - car.x,
      dz = a.z - car.z,
      ahead = dx * sin(car.dir) - dz * cos(car.dir),
      side = Math.abs(dx * cos(car.dir) + dz * sin(car.dir));
    if (ahead > car.L && ahead < car.L + 9 && side < 1 + (ahead - car.L) * 0.24)
      v = Math.max(v, 0.85 * (1 - (ahead - car.L) / 11));
  }
  return v;
}
function trafficStep(dt) {
  traffic.forEach((t, slot) => {
    if(slot===2 && eastQuay.open<2)return;
    // The player's own cab has streets one and two to itself.
    if (cab && slot === 0) {
      if (t.car) t.car.g.visible = false;
      t.car = null;
      return;
    }
    if (!t.car) {
      if ((t.wait -= dt) > 0) return;
      const options = lanes.filter((l) => l.slot === slot);
      t.car = garage[slot][t.turn % garage[slot].length];
      Object.assign(t.car, { lane: options[(t.turn * 2 + 1) % options.length], s: 0, v: 6, still: 0, stopped: 0, honk: 0, hum: 0 });
      t.turn++;
    }
    const c = t.car,
      l = c.lane,
      a = along(l, c.s),
      f = angle(along(l, Math.max(0, c.s - 1.5)), along(l, Math.min(l.length, c.s + 1.5)));
    Object.assign(c, a, { dir: f });
    if (Math.abs(a.z) > 27.6 && c.s > 6) {
      c.g.visible = false;
      t.car = null;
      t.wait = 5 + Math.random() * 11;
      return;
    }
    // Brake for whatever is in the road.
    let room = 99,
      cause = null;
    const look = (o, kind) => {
      const dx = o.x - c.x,
        dz = o.z - c.z,
        ahead = dx * sin(f) - dz * cos(f) - c.L,
        side = Math.abs(dx * cos(f) + dz * sin(f));
      if (ahead > -0.6 && ahead < 8 && side < c.W + 0.22 && ahead < room) {
        room = ahead;
        cause = kind;
      }
    };
    if (!castOverride || castOverride.includes(p)) look(p, "you");
    if (mode === "play") {
      for (const o of people) if (!o.gone && !o.hidden) look(o, o.dead ? "body" : "person");
      if (hunter) look(hunter, "person");
    }
    for (const o of strollers) if (o.on) look(o, "person");
    let want = room < 8 ? Math.max(0, (room - 1.1) * 1.35) : c.kind === "bus" ? 5.4 : 6.6;
    if (c.kind === "bus" && l.stop && c.stopped < 3.4) {
      const to = l.stop - c.s;
      if (to > -0.4 && to < 7) want = Math.min(want, Math.max(0, to * 1.1));
      if (Math.abs(to) < 0.7 && c.v < 0.7) {
        if (!c.stopped && near(c) < 16 && sound.ctx) sound.puff(3200, 0.5, 0.07);
        c.stopped += dt;
        want = 0;
      }
    }
    c.v += clamp(want - c.v, -11 * dt, 3.4 * dt);
    c.s += c.v * dt;
    c.still = c.v < 0.3 && cause ? c.still + dt : 0;
    if (c.still > 1.3 && (c.honk -= dt) <= 0) {
      c.honk = 3.6;
      const loud = clamp(1.3 - near(c) / 26);
      if (loud > 0 && sound.ctx) for (const hz of [370, 466]) sound.tone(hz, hz, 0.42, 0.13 * loud, 0, "square", 0.7 * sin(angle(p, c) - p.yaw));
      // A horn at night makes people look round.
      if (mode === "play")
        for (const o of people) if (atEase(o) && dist(o, c) < 11) o.alert = Math.min(0.5, o.alert + 0.16);
    }
    if ((c.hum -= dt) <= 0) {
      c.hum = 0.13;
      const d = near(c);
      if (d < 17 && sound.ctx) sound.puff(110 + c.v * 24, 0.2, 0.17 * (1 - d / 17) ** 1.4, undefined, 0.8, 0.8 * sin(angle(p, c) - p.yaw), "lowpass");
    }
    for (const o of mode === "play" ? [...people, p] : [p]) shove(o, c);
  });
}
const near = (o) => dist(o, p);
// Cars are solid. Anyone brushing the side is pushed clear of it.
function shove(o, c) {
  if (o.dead || o.gone || (o === p && (leap || victim || cab || dragging))) return;
  const dx = o.x - c.x,
    dz = o.z - c.z,
    ahead = dx * sin(c.dir) - dz * cos(c.dir),
    side = dx * cos(c.dir) + dz * sin(c.dir),
    over = c.W + 0.34 - Math.abs(side);
  if (Math.abs(ahead) > c.L + 0.3 || over <= 0) return;
  const s = Math.sign(side) || 1;
  move(o, cos(c.dir) * over * s, sin(c.dir) * over * s);
}

// ------------------------------------------------------------ Small animals
const flocks = [[0, -14.5], [23, 13], [47.2, 6.5]].map(([x, z], n) => {
  const g = new T.Group();
  lifeGroup.add(g);
  extraGroups.push(g);
  const birds = Array.from({ length: 5 }, (_, i) => {
    const b = new T.Group();
    g.add(b);
    prop(b, "ball", 0, 0.12, 0, 0.13, 0.13, 0.24, [0x6d7880, 0x87898a, 0x575f69][i % 3]);
    const head = prop(b, "ball", 0, 0.22, -0.1, 0.085, 0.1, 0.09, 0x435a5a);
    prop(b, "block", 0, 0.21, -0.155, 0.02, 0.02, 0.04, 0xc99a5a);
    const wings = [-1, 1].map((s) => {
      const h = new T.Group();
      h.position.set(s * 0.05, 0.16, 0);
      prop(h, "block", s * 0.1, 0, 0.02, 0.2, 0.02, 0.14, 0x59636c);
      b.add(h);
      return h;
    });
    return { b, head, wings, x: x + 0.9 * sin(i * 2.4 + n), z: z + 0.9 * cos(i * 2.4 + n), y: 0, f: i * 1.7, seed: i * 1.3 + n };
  });
  return { x, z, g, birds, up: 0 };
});
function pigeons(dt) {
  for (const k of flocks) {
    const scare = [p, ...traffic.map((t) => t.car)].filter(Boolean).some((o) => dist(o, k) < (o === p ? 3.1 : 5) && (o !== p || p.speed > 1.9 || cab));
    if (scare && k.up <= 0) {
      k.up = 16;
      if (near(k) < 14 && sound.ctx) for (let i = 0; i < 7; i++) sound.puff(900 + i * 60, 0.05, 0.13, sound.ctx.currentTime + i * 0.07);
      for (const b of k.birds) b.f = b.seed * 2.1;
    }
    k.up -= dt;
    const air = clamp(k.up > 12 ? (16 - k.up) / 4 : k.up / 3.4);
    for (const o of k.birds) {
      const out = air * 9;
      o.b.visible = air < 0.98;
      o.b.position.set(o.x + sin(o.f) * out, 0.05 + air * 9, o.z - cos(o.f) * out);
      o.b.rotation.y = -o.f;
      const peck = air ? 0 : Math.max(0, sin(lifeTime * 2.6 + o.seed * 5));
      o.b.rotation.x = -0.75 * (peck > 0.6 ? 1 : 0) * (air ? 0 : 1);
      o.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (air ? sin(lifeTime * 34 + o.seed) : -1.35)));
      if (!air && sin(lifeTime * 0.7 + o.seed * 9) > 0.96) o.f += dt * 3;
    }
  }
}
// The cat that owns the bins.
const stray = animal("cat"),
  perches = [{ x: 17.6, z: -11.6 }, { x: 11, z: -4.6 }, { x: 5.2, z: 1 }, { x: 11, z: 9 }];
Object.assign(stray, { x: 17.6, z: -11.6, at: 0, rest: 5, dir: 0 });
lifeGroup.add(stray.root);
stray.root.scale.setScalar(0.66);
function catStep(dt) {
  const c = stray;
  c.rest -= dt;
  if (near(c) < 2.6 && c.rest > 0) c.rest = 0;
  c.speed = 0;
  if (c.rest <= 0) {
    if (walk(c, perches[c.at], near(c) < 5 ? 4.2 : 1.7, dt)) {
      c.at = (c.at + 1) % perches.length;
      c.rest = 7 + Math.random() * 9;
      c.speed = 0;
    }
  }
  const go = c.speed > 0;
  c.root.position.set(c.x, 0.05, c.z);
  c.root.rotation.y = -c.dir;
  c.legs.forEach((m, i) => (m.rotation.x = go ? sin(lifeTime * c.speed * 7 + (i % 3 ? PI : 0)) * 0.6 : 0));
  c.tail.rotation.z = sin(lifeTime * 2.2) * 0.4;
  c.head.rotation.y = go ? 0 : 0.6 * sin(lifeTime * 0.9);
}

// ------------------------------------------------- Steam, paper and moths
const puffs = [];
for (const [x, z] of vents.slice(0, 6))
  for (let i = 0; i < 4; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0x9fb2b4, transparent: true, depthWrite: false, opacity: 0 }));
    lifeGroup.add(s);
    puffs.push({ s, x, z, t: i / 4 });
  }
const flecks = new T.Group();
lifeGroup.add(flecks);
extraGroups.push(flecks);
const papers = Array.from({ length: 4 }, (_, i) => ({ m: prop(flecks, "block", 0, 0, 0, 0.3, 0.012, 0.38, i % 2 ? 0xcfc6ac : 0xb9b7ad), x: [1, 21, 47, 2][i], z: i * 11 - 18, k: i }));
const moths = Array.from({ length: 5 }, (_, i) => ({ m: prop(flecks, "block", 0, -9, 0, 0.05, 0.03, 0.05, 0xfff0c4), k: i }));
function driftStep(dt) {
  for (const o of puffs) {
    o.t = (o.t + dt * 0.24) % 1;
    const seen = near(o) < 24;
    o.s.visible = seen;
    if (!seen) continue;
    o.s.position.set(o.x + 0.5 * o.t * sin(lifeTime * 0.6 + o.x) + 0.4 * o.t, 0.15 + o.t * 2.5, o.z + 0.2 * sin(o.t * 5));
    o.s.scale.setScalar(0.6 + o.t * 1.9);
    o.s.material.opacity = 0.42 * Math.min(1, o.t * 6) * (1 - o.t);
  }
  for (const o of papers) {
    const gust = Math.max(0, sin(lifeTime * 0.42 + o.k * 1.9));
    o.z += dt * gust * 2.3;
    if (o.z > 23) o.z = -23;
    o.m.position.set(o.x + sin(o.z * 0.6 + o.k) * 0.8, 0.07 + gust * 0.42 * Math.abs(sin(lifeTime * 3 + o.k)), o.z);
    o.m.rotation.set(gust * sin(lifeTime * 4 + o.k), o.z * 0.7, gust * cos(lifeTime * 3.3));
  }
  const lamp = nearLamps[0];
  for (const o of moths) {
    const f = lifeTime * (2.2 + o.k * 0.5) + o.k * 2;
    o.m.position.set(lamp.x + 0.5 * sin(f), 4.5 + 0.35 * sin(f * 1.7 + o.k), lamp.y + 0.5 * cos(f * 1.13));
  }
}

// ------------------------------------------------ Neon, beacons and signals
const neon = [
  ["HOTEL", -7, -12.6, 1, 6.6, "#ff5a4a", true], ["LATE", 6, 7.2, -1, 4.6, "#ffc65c"], ["NOODLES", 16, 5.4, 1, 6.4, "#5ff2e0", true],
  ["PRINT", 29, -14.4, -1, 4.6, "#ffd98a"], ["CHEMIST", 16, -12, 1, 6.2, "#7dff9b", true], ["FLORIST", -7, 18, 1, 4.4, "#ff8fc0"],
  ["CAFÉ", 41, 14.4, 1, 4.5, "#ffb060"], ["CINEMA", 55, -1.2, -1, 7, "#ff5a8a", true], ["PAWN", 29, 11.6, -1, 5.6, "#ffd23c", true], ["LAUNDRY", 55, 8.6, -1, 4.6, "#8fd8ff"],
].map(([text, x, z, s, y, color, tall], n) => {
  const c = document.createElement("canvas"),
    q = c.getContext("2d"),
    k = text.length;
  c.width = tall ? 40 : 24 * k + 20;
  c.height = tall ? 34 * k + 16 : 44;
  q.fillStyle = "#0b1218";
  q.fillRect(0, 0, c.width, c.height);
  q.strokeStyle = q.fillStyle = color;
  q.lineWidth = 3;
  q.strokeRect(3, 3, c.width - 6, c.height - 6);
  typefaces.ready.then(() => {
    q.font = "30px " + typefaces.story;
    q.textAlign = "center";
    q.textBaseline = "middle";
    [...text].forEach((l, i) => (tall ? q.fillText(l, 20, 26 + i * 34, 29) : q.fillText(l, 22 + i * 24, 24, 23)));
    m.material.map.needsUpdate = true;
  });
  const m = new T.Mesh(new T.PlaneGeometry(c.width / 46, c.height / 46), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide, transparent: true }));
  if (tall) m.position.set(x + s * 0.62, y, z);
  else {
    m.position.set(x + s * 0.34, y, z);
    m.rotation.y = (s * PI) / 2;
  }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: halo, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  glow.position.set(x + s * 0.8, y, z);
  glow.scale.set(4.4, tall ? 6.4 : 3.6, 1);
  lifeGroup.add(m, glow);
  // The sign's colour falls on the pavement under it.
  shopLights.push({ x: x + s * 0.4, z, y: 3, normal: [s, 0], half: 1.3, reach: 5.5, power: 0.46, color: parseInt(color.slice(1), 16) });
  return { m, glow, x, z, n };
});
// The pet shop’s sign can be read from the far kerb: a lit box the width of the
// shop with a paw at each end, and a round one hung out over the pavement.
{
  const o = storefronts.pets, lit = (w, h, W, H, draw) => {
    const c = document.createElement("canvas"), q = c.getContext("2d");
    c.width = w;
    c.height = h;
    const m = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), side: T.DoubleSide, transparent: true }));
    typefaces.ready.then(() => {
      draw(q);
      m.material.map.needsUpdate = true;
    });
    lifeGroup.add(m);
    return m;
  };
  const board = lit(344, 92, 3.9, 1.04, (q) => {
    q.fillStyle = "#10241d";
    q.fillRect(0, 0, 344, 92);
    q.strokeStyle = "#ffc56a";
    q.lineWidth = 4;
    q.strokeRect(6, 6, 332, 80);
    q.fillStyle = "#ffd58a";
    paw(q, 38, 47, 23);
    paw(q, 306, 47, 23);
    q.fillStyle = "#ffedc4";
    q.font = "58px " + typefaces.story;
    q.textAlign = "center";
    q.textBaseline = "middle";
    q.fillText("PET SHOP", 172, 50, 214);
  });
  board.position.set(o.x + o.s * 0.5, 3.98, o.z);
  const round = lit(96, 96, 1.16, 1.16, (q) => {
    q.clearRect(0, 0, 96, 96);
    q.fillStyle = "#ffc56a";
    q.beginPath();
    q.arc(48, 48, 47, 0, 7);
    q.fill();
    q.fillStyle = "#10241d";
    q.beginPath();
    q.arc(48, 48, 41, 0, 7);
    q.fill();
    q.fillStyle = "#ffd58a";
    paw(q, 48, 50, 29);
  });
  board.rotation.y = (o.s * PI) / 2;
  round.position.set(o.x + o.s * 1.2, 4.0, o.z - 2.16);
  const arm = prop(lifeGroup, "block", o.x + o.s * 0.62, 4.68, o.z - 2.16, 1.24, 0.06, 0.06, 0x8a6a34);
  arm.visible = true;
  for (const [m, wide, high] of [[board, 6.2, 3], [round, 2.6, 2.6]]) {
    const glow = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffb65a, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    glow.position.copy(m.position);
    glow.position.x += o.s * 0.2;
    glow.scale.set(wide, high, 1);
    lifeGroup.add(glow);
    neon.push({ m, glow, x: m.position.x, z: m.position.z, n: 2 });
  }
  shopLights.push({ x: o.x + o.s * 0.55, z: o.z, y: 3.4, normal: [o.s, 0], half: 1.9, reach: 7, power: 0.6, color: 0xffbd68 });
}
const winks = beacons.map(([x, y, z], n) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xff3a2a, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  s.position.set(x, y, z);
  s.scale.setScalar(3.6);
  lifeGroup.add(s);
  return { s, n };
});
const bulbsOut = signals.map(([x, z, s]) =>
  [0xff4a36, 0xffb93c, 0x4dff8a].map((color, i) => {
    const b = new T.Sprite(new T.SpriteMaterial({ map: halo, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    b.position.set(x + s * 0.06, 3.58 - i * 0.28, z);
    b.scale.setScalar(0.75);
    lifeGroup.add(b);
    return b;
  }),
);
function lightsStep() {
  for (const o of neon) {
    const d = hypot(o.x - cam.position.x, o.z - cam.position.z),
      sick = o.n % 4 === 1 && sin(lifeTime * 1.3) > 0.6 && sin(lifeTime * 47) > 0,
      on = (sick ? 0.25 : 1) * clamp(1.35 - d / 38);
    o.m.visible = o.glow.visible = on > 0.02;
    o.m.material.opacity = Math.min(1, on + 0.2);
    o.glow.material.opacity = 0.3 * on;
  }
  for (const o of winks) o.s.material.opacity = 0.75 * Math.max(0, sin(lifeTime * 1.9 + o.n * 1.3)) ** 3;
  const phase = (lifeTime % 13) / 13;
  bulbsOut.forEach((set, n) => {
    const t = (phase + n * 0.31) % 1,
      lit = t < 0.45 ? 0 : t < 0.88 ? 2 : 1;
    set.forEach((b, i) => (b.visible = i === lit));
  });
}

// --------------------------------------------------- Life outside the window
// Indoors, people pass the glass and headlights slide across it.
const outsideGlass = new T.Group();
scene.add(outsideGlass);
extraGroups.push(outsideGlass);
outsideGlass.visible = false;
const passing = [0, 1, 2].map((i) => {
  const g = new T.Group();
  outsideGlass.add(g);
  prop(g, "ball", 0, 0.42, 0, 0.2, 0.24, 0.02, 0x141c24);
  prop(g, "block", 0, 0.05, 0, 0.34, 0.52, 0.02, 0x141c24);
  if (i === 1) prop(g, "ball", 0, 0.52, 0, 0.3, 0.1, 0.02, 0x141c24);
  return { g, x: i * 3 - 4, s: i % 2 ? -1 : 1, v: 0.42 + i * 0.13 };
});
const passLight = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffe2a0, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
passLight.scale.setScalar(2.2);
passLight.position.z = -3.22;
outsideGlass.add(passLight);
const wisps = [0, 1, 2].map((i) => {
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xe8d9c4, transparent: true, depthWrite: false, opacity: 0 }));
  outsideGlass.add(s);
  return { s, t: i / 3 };
});
function windowStep(dt) {
  const panes = story.room === "flat" ? [[0.35, 1.7]] : [[-4.51, 0.86], [4.62, 0.82]],
    behind = (x, half) => panes.some(([c, w]) => Math.abs(x - c) < w - half);
  for (const o of passing) {
    o.x += o.s * o.v * dt;
    if (Math.abs(o.x) > 8) o.x = -8 * o.s;
    o.g.position.set(o.x, 1.28 + 0.02 * Math.abs(sin(lifeTime * 5 + o.x)), -3.34);
    const on = behind(o.x, 0.18);
    o.g.scale.setScalar(on ? 1 : 0.0001);
  }
  const x = 14 - ((lifeTime * 4.2) % 60);
  passLight.position.x = x;
  passLight.position.y = 1.25;
  passLight.material.opacity = behind(x, 0) ? 0.6 : 0;
  // Coffee steams on the bar, and the butcher's cold room breathes.
  const from = story.room !== "bar" ? null : bench && jobIndex() === 0 ? [benchGroup.position.x + 1.24, TOP + 0.26, -0.78] : jobIndex() === 0 ? [2.2, 1.3, -1.05] : null;
  for (const o of wisps) {
    o.t = (o.t + dt * 0.34) % 1;
    o.s.material.opacity = from ? 0.3 * Math.min(1, o.t * 5) * (1 - o.t) : 0;
    if (from) {
      o.s.position.set(from[0] + 0.05 * sin(o.t * 7 + o.t), from[1] + o.t * 0.5, from[2]);
      o.s.scale.setScalar(0.1 + o.t * 0.26);
    }
  }
}

function resetLife() {
  for (const t of traffic) {
    if (t.car) t.car.g.visible = false;
    t.car = null;
    t.wait = 3 + Math.random() * 6;
  }
  clearCrowd();
}
function lifeTick(dt) {
  lifeTime += dt;
  if (!streetLive()) {
    windowStep(dt);
    if (traffic.some((t) => t.car) || strollers.some((a) => a.on)) resetLife();
    return;
  }
  trafficStep(dt);
  if (mode === "story") {
    crowdStep(dt);
    crowdReplies();
  }
  pigeons(dt);
  catStep(dt);
  driftStep(dt);
}
function drawLife() {
  const out = streetLive() && city.visible;
  lifeGroup.visible = out;
  flecks.visible = out;
  outsideGlass.visible = mode === "story" && ["bar", "flat"].includes(story.room);
  for (const k of flocks) k.g.visible = out && near(k) < 26 && !(mode === "story" && daily.still());
  for (const { car } of traffic) {
    if (!car) continue;
    car.g.visible = out;
    car.g.position.set(car.x, 0.03, car.z);
    car.g.rotation.y = -car.dir;
  }
  if (out) lightsStep();
}
