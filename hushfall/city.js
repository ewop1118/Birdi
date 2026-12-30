// What the town is furnished with: towers, street furniture and hiding places.
// world.js calls furnishCity() while it is still baking the static mesh.

// w and d are half sizes. lift is how high the body goes to get in, sink how
// far it drops, room how many bodies fit.
const hideKinds = {
  crate: { name: "crate", w: 0.9, d: 0.9, h: 1.7, lift: 1.81, room: 1, done: "Lid down. Just a crate." },
  dumpster: { name: "dumpster", w: 0.55, d: 0.95, h: 1.28, lift: 1.6, room: 2, done: "Collection isn’t till Thursday." },
  trunk: { name: "car trunk", w: 0, d: 0, lift: 1.2, room: 1, done: "Not your car. Not your problem." },
  sewer: { name: "sewer", w: 0.42, d: 0.42, lift: 0.14, sink: 1.55, room: 3, done: "Water carries it away." },
  cellar: { name: "cellar", w: 0.62, d: 0.85, h: 0.5, lift: 0.7, sink: 1.35, room: 2, done: "Nobody goes down there." },
  skip: { name: "skip", w: 0.8, d: 1.6, h: 1.2, lift: 1.5, room: 3, done: "Under the tarp, with the plaster." },
  heap: { name: "trash pile", w: 0.55, d: 0.75, h: 0.75, lift: 0.95, room: 1, done: "One more bag among the bags." },
};
const hideSpots = {
  dumpster: [[-6.38, 8.6], [16.62, -5.4], [28.38, -7], [54.38, 13.4], [41.62, -21]],
  sewer: [[0.2, 11.4], [0, -8.2], [22, 6.6], [22.3, -20.4], [48, -14], [48, 14.4], [35, -9.4], [11, 4]],
  cellar: [[-6.32, -7.8], [16.7, 7.6], [28.3, 18.4], [41.7, 7.4], [5.3, -13.6]],
  skip: [[53.3, -14.6], [28, 0.9]],
  heap: [[-6.4, 1.4], [41.55, -4.6], [28.4, -12.4], [5.4, 13.4], [54.4, 9.4]],
};
const cabRank = [0x23303a, 0x4a2b2f, 0x2c4440, 0x54503f, 0x2a3550, 0x3a3a3f, 0x5b3a2a, 0x233b47, 0x474d52];
function addHide(kind, x, z, extra = {}) {
  hides.push({ kind, x, z, ...hideKinds[kind], held: 0, used: false, open: 0, axis: 0, ...extra });
}
function octagon(x, y, z, r, h, c) {
  for (let i = 0; i < 4; i++) box(x, y, z, r * 2, h, r * 0.83, c, (i * PI) / 4);
}
// One flat lit window. Far cheaper than a box, for the hundreds up high.
function pane(x, y, z, w, h, face, c) {
  const [nx, nz] = face,
    ux = -nz * w * 0.5,
    uz = nx * w * 0.5,
    a = [x - ux, y - h / 2, z - uz],
    b = [x + ux, y - h / 2, z + uz],
    e = [x + ux, y + h / 2, z + uz],
    f = [x - ux, y + h / 2, z - uz];
  for (const v of [a, e, b, a, f, e]) {
    positions.push(...v);
    normals.push(nx, 0, nz);
    colors.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
  }
}
const beacons = [],
  vents = [
    [0.2, 11.4], [22, 6.6], [48, -14], [35, -9.4], [11, 4], [22.3, -20.4], [48, 14.4], [0, -8.2],
  ];
// Office towers behind the old streets. Only the faces you can see get windows.
function tower(x, z, w, d, h, faces, n) {
  const c = [0x1c2934, 0x232d3a, 0x27303a, 0x1a2730][n % 4],
    tiers = h > 34 ? 3 : 2;
  let from = 0;
  for (let k = 0; k < tiers; k++) {
    const to = h * [0.62, 0.86, 1][k + (3 - tiers) * (k ? 1 : 0)],
      s = 1 - k * 0.2,
      W = w * s,
      D = d * s;
    box(x, (from + to) / 2, z, W, to - from, D, c);
    box(x, to, z, W + 0.4, 0.35, D + 0.4, 0x111c26);
    for (const [nx, nz] of faces) {
      const L = nx ? D : W,
        off = (nx ? W : D) / 2 + 0.03,
        glass = random() > 0.5 ? 0xf3c98a : 0xd9e6d2;
      for (let y = from + 1.4; y < to - 1; y += 2.1)
        for (let u = -L / 2 + 0.9; u < L / 2 - 0.5; u += 1.35) {
          const on = random();
          if (on > 0.36) continue;
          pane(x + (nx ? nx * off : u), y, z + (nx ? u : nz * off), 0.8, 1.15, [nx, nz], on < 0.03 ? 0xffffff : on < 0.24 ? glass : 0xb88f5e);
        }
    }
    from = to;
  }
  if (n % 3 === 0) {
    box(x, h + 3, z, 0.3, 6, 0.3, 0x0f1820);
    beacons.push([x, h + 6.2, z]);
  } else if (n % 3 === 1) {
    // Water tank on legs.
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(x + s, h + 0.9, z + t, 0.18, 1.8, 0.18, 0x141d25);
    box(x, h + 2.9, z, 2.7, 2.4, 2.7, 0x3a2f2b);
    box(x, h + 4.3, z, 2, 0.6, 2, 0x241f20);
  } else {
    box(x + w * 0.16, h + 1, z, w * 0.3, 2, d * 0.3, 0x141d25);
    beacons.push([x + w * 0.16, h + 2.3, z]);
  }
}
function fireEscape(x, z, side, h) {
  escapeRoof(x,z,side);
  const iron = 0x121b23,
    X = x + side * 0.55;
  for (let y = 4.1; y < h - 1.5; y += 3.25) {
    box(X, y, z, 1, 0.08, 2.9, iron);
    for (const e of [0.35, 0.85]) box(X + side * 0.48, y + e, z, 0.05, 0.05, 2.9, iron);
    for (let i = -2; i <= 2; i++) box(X + side * 0.48, y + 0.45, z + i * 0.72, 0.05, 0.9, 0.05, iron);
    if (y + 3.25 < h - 1.5)
      for (let i = 0; i < 9; i++) box(X, y + 0.36 * (i + 0.5), z - 1.1 + i * 0.25, 0.55, 0.05, 0.16, iron);
  }
  for (let i = 0; i < 5; i++) box(X, 2.5 + i * 0.34, z + 1.2, 0.45, 0.05, 0.05, iron);
}
function awning(x, z, side, w, c) {
  for (let i = 0; i < w / 0.4; i++) {
    const u = z - w / 2 + 0.2 + i * 0.4,
      k = i % 2 ? c : 0xb8ab8c;
    for (let j = 0; j < 3; j++) box(x + side * (0.24 + j * 0.34), 3.12 - j * 0.16, u, 0.36, 0.07, 0.4, k);
    box(x + side * 1.1, 2.62, u, 0.04, 0.2, 0.4, k);
  }
}
// A road tunnel through the end buildings, where traffic comes and goes.
function archway(x, z, s) {
  box(x, 1.95, z - s * 0.02, 4.5, 3.9, 0.12, 0x05090d);
  for (const e of [-1, 1]) box(x + e * 2.42, 2.05, z - s * 0.12, 0.42, 4.1, 0.4, 0x3b444b);
  box(x, 4.15, z - s * 0.12, 5.3, 0.5, 0.42, 0x3b444b);
  box(x, 4.52, z - s * 0.12, 5.6, 0.16, 0.5, 0x252e36);
  for (let i = -3; i <= 3; i++) box(x + i * 0.7, 4.15, z - s * 0.34, 0.34, 0.16, 0.04, i % 2 ? 0x2a2118 : 0xe7b54c);
}
// Shops you can walk into. x, z sits on the facade and s points at the street.
const storefronts = {
  late: { name: "The Late Shop", short: "Late Shop", x: 6, z: 7.2, s: -1, paint: 0x3c2527, trim: 0xc79a52, ink: "#ffd98a", back: "#2a1417", glass: 0xf8d69a, high: 1 },
  thrift: { name: "Second Skin", short: "Second Skin", x: 55, z: -5.4, s: -1, paint: 0x3b2440, trim: 0xd77fa1, ink: "#ffb7d0", back: "#23142b", glass: 0xf4c79c, high: 1 },
  hair: { name: "Crown & Coil", short: "Crown & Coil", x: 16, z: -15.1, s: 1, paint: 0x18403c, trim: 0xe0b558, ink: "#ffe0a0", back: "#0e2a28", glass: 0xf9dcae },
  pawn: { name: "Quill’s Pawn & Loan", short: "Quill’s Pawn", x: 29, z: 12.3, s: -1, paint: 0x2c3322, trim: 0xbf9440, ink: "#f3d17c", back: "#1a2015", glass: 0xd8b06a },
  tailor: { name: "Vesper & Daughters", short: "Vesper’s", x: 41, z: -0.6, s: 1, paint: 0x1c1822, trim: 0xb78d4d, ink: "#efd9a8", back: "#120f18", glass: 0xf3cda0 },
  pets: { name: "Pet shop", short: "Pet shop", x: -7, z: 11.8, s: 1, paint: 0x24463f, trim: 0xd2a24e, ink: "#f6dca4", back: "#122620", glass: 0xf9d59a, tag: "CATS · DOGS · SMALL BIRDS" },
};
// Food in paper sacks: a cat’s is blue with a face on it, a dog’s is red with a
// bone. put(x, y, z, w, h, d, color) with the front of the sack towards +z.
const petSacks = { catfood: { c: 0x3a6f86, band: 0xf0dfb4, mark: 0x18303c }, dogfood: { c: 0xa8402f, band: 0xf0dfb4, mark: 0x4a1a14 } };
function petSack(put, id, x, y, z, k = 1) {
  const { c, band, mark } = petSacks[id], q = (u, v, w, W, H, D, col) => put(x + u * k, y + v * k, z + w * k, W * k, H * k, D * k, col);
  q(0, 0.25, 0, 0.36, 0.5, 0.2, c);
  q(0, 0.52, 0, 0.34, 0.07, 0.1, dim(c, 0.72));
  q(0, 0.56, 0, 0.35, 0.03, 0.05, band);
  q(0, 0.24, 0.105, 0.3, 0.27, 0.012, band);
  if (id === "catfood") {
    q(0, 0.23, 0.115, 0.16, 0.12, 0.012, mark);
    for (const e of [-1, 1]) {
      q(e * 0.055, 0.305, 0.115, 0.05, 0.055, 0.012, mark);
      q(e * 0.04, 0.245, 0.123, 0.025, 0.025, 0.008, 0xffd76a);
    }
  } else {
    q(0, 0.24, 0.115, 0.15, 0.045, 0.012, mark);
    for (const e of [-1, 1]) for (const v of [-1, 1]) q(e * 0.085, 0.24 + v * 0.03, 0.115, 0.055, 0.055, 0.012, mark);
  }
}
for (const o of Object.values(storefronts)) o.door = { x: o.x + o.s * 0.95, z: o.z + o.s * 1.2 };
function storefront(kind, o) {
  const f = (u, y, t, w, h, d, c) => box(o.x + o.s * t, y, o.z + o.s * u, d, h, w, c),
    dark = dim(o.paint, 0.6);
  f(0, 1.55, 0.18, 3.9, 3.1, 0.32, o.paint);
  for (const u of [-1.88, 0.62, 1.84]) f(u, 1.55, 0.31, 0.16, 3.1, 0.18, dim(o.paint, 1.35));
  f(-0.63, 1.62, 0.35, 2.24, 1.86, 0.05, o.glass);
  f(-0.63, 0.55, 0.38, 2.3, 0.34, 0.16, dark);
  f(-0.63, 0.75, 0.43, 2.36, 0.07, 0.26, o.trim);
  f(-0.63, 2.58, 0.38, 2.3, 0.08, 0.1, o.trim);
  f(-0.63, 2.2, 0.4, 2.24, 0.04, 0.05, dark);
  // The door stands a little open to the light.
  f(1.23, 1.2, 0.34, 1.02, 2.4, 0.06, dim(o.paint, 1.6));
  f(1.23, 1.52, 0.38, 0.66, 1.3, 0.03, o.glass);
  f(1.23, 1.52, 0.4, 0.05, 1.3, 0.03, dark);
  f(0.86, 1.08, 0.42, 0.05, 0.3, 0.06, o.trim);
  f(1.23, 0.06, 0.62, 1.2, 0.1, 0.5, 0x7a7d7c);
  f(1.23, 2.62, 0.36, 1.02, 0.26, 0.05, o.glass);
  f(0, o.high ? 3.52 : 3.12, 0.36, 3.9, 0.52, 0.16, dim(o.paint, 0.8));
  for (const e of [-1, 1]) f(0, (o.high ? 3.52 : 3.12) + e * 0.27, 0.42, 3.96, 0.05, 0.1, o.trim);
  // What sits in the window, against the light.
  if (kind === "late") {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) f(-1.55 + i * 0.23, 0.98 + j * 0.34, 0.4, 0.17, 0.22 + 0.05 * (i % 3), 0.05, [0x9b3f2c, 0x2f6b57, 0x3b4f7a, 0xb0803a][(i + j) % 4]);
    f(-0.1, 2.0, 0.41, 0.72, 0.28, 0.03, 0x9b2f2c);
  } else if (kind === "thrift" || kind === "tailor") {
    for (const [u, c] of kind === "thrift" ? [[-1.3, 0x35507a], [-0.6, 0xa8562f], [0.05, 0x5b3a6d]] : [[-1.15, 0x571424], [-0.05, 0x20232c]]) {
      f(u, 1.35, 0.4, 0.42, 0.66, 0.07, c);
      f(u, 0.98, 0.4, 0.34, 0.24, 0.06, dim(c, 0.7));
      for (const e of [-1, 1]) f(u + e * 0.25, 1.38, 0.4, 0.11, 0.5, 0.06, dim(c, 0.85));
      f(u, 1.78, 0.4, 0.1, 0.12, 0.05, 0xb9a58a);
      f(u, 1.93, 0.4, 0.18, 0.22, 0.06, 0xb9a58a);
    }
  } else if (kind === "hair") {
    for (let i = 0; i < 3; i++) {
      const u = -1.3 + i * 0.66;
      f(u, 0.94, 0.4, 0.14, 0.2, 0.06, 0x7a5138);
      f(u, 1.2, 0.4, 0.26, 0.34, 0.06, [0x5e3829, 0x8f5b40, 0x3f261d][i]);
      f(u, 1.42, 0.41, [0.48, 0.32, 0.4][i], [0.34, 0.2, 0.2][i], 0.06, 0x17110f);
      if (i !== 0) for (const e of [-1, 1]) f(u + e * 0.17, 1.16, 0.41, 0.07, 0.5, 0.05, 0x17110f);
    }
  } else if (kind === "pets") {
    // Sacks in the front, a cage on its hook, a lead, and the shop cat asleep.
    const put = (u, y, t, w, h, d, c) => f(-u, y, t, w, h, d, c);
    for (const [u, id] of [[1.5, "catfood"], [1.12, "catfood"], [0.18, "dogfood"], [-0.22, "dogfood"]]) petSack(put, id, u, 0.78, 0.46, 0.92);
    for (const [u, w, h, y] of [[0.68, 0.42, 0.17, 0.89], [0.86, 0.2, 0.18, 0.97]]) f(-u, y, 0.45, w, h, 0.12, 0x2b2426);
    for (const e of [-1, 1]) f(-0.86 + e * 0.06, 1.09, 0.45, 0.05, 0.08, 0.06, 0x2b2426);
    f(-0.46, 0.86, 0.47, 0.08, 0.08, 0.12, 0x2b2426);
    f(-1.18, 2.36, 0.42, 0.03, 0.4, 0.03, 0x5b4520);
    f(-1.18, 2.14, 0.42, 0.22, 0.06, 0.1, 0xb78a3c);
    for (let i = 0; i < 6; i++) f(-1.41 + i * 0.092, 1.88, 0.45, 0.025, 0.48, 0.03, 0xb78a3c);
    f(-1.18, 1.63, 0.42, 0.52, 0.05, 0.1, 0xb78a3c);
    f(-1.16, 1.8, 0.43, 0.12, 0.17, 0.05, 0xd9a43a);
    f(-1.1, 1.9, 0.44, 0.1, 0.1, 0.05, 0xd9a43a);
    for (const [u, c] of [[-0.1, 0x8c2f32], [0.12, 0x2f5c7a], [0.3, 0x8a6a34]]) {
      f(u, 1.98, 0.42, 0.045, 0.62, 0.04, c);
      f(u, 1.62, 0.42, 0.17, 0.13, 0.04, c);
      f(u, 1.62, 0.44, 0.08, 0.05, 0.03, o.glass);
    }
  } else {
    for (const u of [-1.5, -0.95, -0.35, 0.2]) f(u, 0.95, 0.4, 0.34, 0.24, 0.06, [0x6d4326, 0x2a2a30][Math.round(Math.abs(u)) % 2]);
    f(-1.2, 1.5, 0.4, 0.2, 0.62, 0.05, 0x7a3d20);
    f(-1.2, 1.24, 0.41, 0.4, 0.34, 0.05, 0x8e4a25);
    f(-0.2, 1.6, 0.4, 0.42, 0.42, 0.05, 0x3a2c22);
    f(-0.2, 1.6, 0.43, 0.32, 0.32, 0.03, 0xe8dcc0);
    for (let i = 0; i < 9; i++) f(-1.7 + i * 0.27, 1.62, 0.44, 0.03, 1.8, 0.03, 0x1c1a16);
  }
  shopLights.push({ x: o.x + o.s * 0.45, z: o.z, normal: [o.s, 0], half: 1.9, reach: 6, power: 0.66, color: o.glass });
}
// Places that keep their own hours. People come and go through these doors.
const cityDoors = [
  { name: "The Harbour Hotel", x: -7, z: -14.6, s: 1, paint: 0x5a2422, glass: 0xffc98a, kind: "home" },
  { name: "The florist’s", x: -7, z: 16.6, s: 1, paint: 0x4a2740, glass: 0xffc3b0, kind: "shop" },
  { name: "The noodle bar", x: 16, z: 3.6, s: 1, paint: 0x1c4a49, glass: 0xffd79a, kind: "eat" },
  { name: "The chemist", x: 16, z: -9.9, s: 1, paint: 0x24513a, glass: 0xd9f0c4, kind: "shop" },
  { name: "The print works", x: 29, z: -17.6, s: -1, paint: 0x4d3a26, glass: 0xf0c987, kind: "work" },
  { name: "The Corner Café", x: 41, z: 14.6, s: 1, paint: 0x27405c, glass: 0xffc987, kind: "eat" },
  { name: "The Regent cinema", x: 55, z: 0.1, s: -1, paint: 0x5b1d36, glass: 0xffb69a, kind: "fun" },
  { name: "The laundry", x: 55, z: 6.0, s: -1, paint: 0x2f4c5e, glass: 0xd4e6ea, kind: "shop" },
];
for (const o of cityDoors) o.door = { x: o.x + o.s * 0.72, z: o.z };
function cityDoor({ x, z, s, paint, glass }) {
  const f = (u, y, t, w, h, d, c) => box(x + s * t, y, z + u, d, h, w, c);
  f(0, 1.42, 0.12, 1.62, 2.84, 0.22, dim(paint, 0.7));
  for (const e of [-1, 1]) f(e * 0.7, 1.38, 0.2, 0.14, 2.76, 0.16, dim(paint, 1.5));
  f(0, 2.72, 0.2, 1.56, 0.14, 0.18, dim(paint, 1.5));
  f(0, 1.24, 0.24, 1.2, 2.44, 0.05, paint);
  f(0, 1.62, 0.27, 0.8, 1.24, 0.03, glass);
  f(0, 1.62, 0.29, 0.05, 1.24, 0.02, dim(paint, 0.8));
  f(0, 1.62, 0.29, 0.8, 0.05, 0.02, dim(paint, 0.8));
  f(0, 0.5, 0.27, 0.8, 0.52, 0.02, dim(paint, 0.75));
  f(0.46, 1.06, 0.3, 0.05, 0.26, 0.05, 0xc79a52);
  f(0, 0.05, 0.42, 1.3, 0.1, 0.4, 0x6e7272);
  shopLights.push({ x: x + s * 0.32, z, normal: [s, 0], half: 0.5, reach: 4, power: 0.36, color: glass });
}
function furnishCity() {
  // Skyline.
  let n = 0;
  for (let x = -21; x <= 72; x += 10.5) {
    if (x > 2 && x < 20) {
      n++;
      continue;
    }
    tower(x + random() * 2, -41 - random() * 5, 8, 8, 32 + random() * 32, [[0, 1]], n++);
  }
  for (let x = -14; x <= 70; x += 10.5) tower(x + random() * 2, 43.5 + random() * 5, 8, 8, 30 + random() * 32, [[0, -1]], n++);
  for (let z = -27; z <= 28; z += 11) {
    tower(-22 - random() * 3, z, 8.5, 8.5, 26 + random() * 26, [[1, 0]], n++);
    tower(115 + random() * 3, z, 8.5, 8.5, 26 + random() * 26, [[-1, 0]], n++);
  }
  southWorks();
  // Tunnels, crossings and traffic lights.
  for (const x of [0, 22, 48]) archway(x, -24.9, -1);
  for (const x of [22, 48]) archway(x, 24.9, 1);
  for (const [x, z] of [[0, 3.7], [22, 3.7], [22, -3.7], [48, 11.4]])
    for (let i = -3; i <= 3; i++) box(x + i * 0.94, 0.002, z, 0.5, 0.014, 1.7, 0x99978a);
  for (const [x, z, s] of [[4.25, 3.1, -1], [17.75, -3.1, 1], [26.2, 6.1, -1], [43.8, 10, 1]]) {
    wall(x, z, 0.16, 0.16, 3);
    box(x, 1.7, z, 0.11, 3.4, 0.11, 0x131c23);
    box(x + s * 0.02, 3.3, z, 0.3, 0.92, 0.3, 0x1c262d);
    signals.push([x + s * 0.17, z, s]);
  }
  // Hiding places.
  for (const [x, z] of hideSpots.dumpster) {
    wall(x, z, 1.1, 1.9, 1.28);
    const c = Math.round(x) % 2 ? 0x2c4a3f : 0x37485a;
    box(x, 0.68, z, 1.06, 1.08, 1.86, c);
    box(x, 1.2, z, 0.96, 0.06, 1.76, 0x07090b);
    for (const e of [-0.6, 0, 0.6]) box(x, 0.68, z + e, 1.13, 0.9, 0.1, dim(c, 0.72));
    for (const s of [-1, 1]) {
      box(x + s * 0.53, 1.22, z, 0.07, 0.1, 1.92, dim(c, 1.25));
      box(x, 0.95, z + s * 0.97, 0.7, 0.16, 0.1, dim(c, 0.6));
      for (const t of [-1, 1]) box(x + s * 0.38, 0.09, z + t * 0.76, 0.14, 0.18, 0.18, 0x0b1015);
    }
    addHide("dumpster", x, z);
  }
  for (const [x, z] of hideSpots.sewer) {
    octagon(x, 0.03, z, 0.56, 0.07, 0x515a5e);
    addHide("sewer", x, z);
  }
  for (const [x, z] of hideSpots.cellar) {
    wall(x, z, 1.24, 1.7, 0.5);
    for (const e of [-1, 1]) {
      box(x + e * 0.58, 0.21, z, 0.1, 0.42, 1.72, 0x565a58);
      box(x, 0.21, z + e * 0.82, 1.24, 0.42, 0.1, 0x565a58);
    }
    box(x, 0.3, z, 1.06, 0.04, 1.54, 0x05070a);
    addHide("cellar", x, z);
  }
  for (const [x, z] of hideSpots.skip) {
    wall(x, z, 1.6, 3.2, 1.2);
    const c = 0xa8762c;
    for (const e of [-1, 1]) {
      box(x + e * 0.76, 0.66, z, 0.1, 1.06, 3.14, c);
      box(x, 0.66, z + e * 1.52, 1.6, 1.06, 0.1, c);
      for (const u of [-1, 0, 1]) box(x + e * 0.83, 0.62, z + u, 0.08, 0.94, 0.13, 0x745122);
    }
    box(x, 0.5, z, 1.5, 0.8, 3, 0x3f3b38);
    for (let i = 0; i < 9; i++) box(x - 0.5 + random(), 0.96 + random() * 0.1, z - 1.2 + random() * 2.4, 0.3, 0.16, 0.24, [0x7c756b, 0x6a4a3a, 0x8b8576][i % 3], i);
    for (const e of [-1, 1]) box(x, 0.2, z + e * 1.95, 1.3, 0.4, 0.08, e > 0 ? 0xb5532f : 0xd8cdb2);
    addHide("skip", x, z);
  }
  for (const [x, z] of hideSpots.heap) {
    wall(x, z, 1.1, 1.5, 0.75);
    addHide("heap", x, z);
  }
  // Shops: awnings, fire escapes, and light on the pavement.
  for (const [x, z, s, w, c] of [[6, 7.2, -1, 3.2, 0x7c2f33], [-7, -13.2, 1, 3.6, 0x2f5a5b], [16, 1.7 + 12.4, 1, 3.2, 0x355a3c], [29, -20.4, -1, 3.2, 0x7a4a26], [41, 12.8, 1, 3.6, 0x2f4a6b], [55, -5.4, -1, 3.2, 0x6a2f4d]]) {
    awning(x, z, s, w, c);
    if (!Object.values(storefronts).some((o) => o.x === x && o.z === z)) shopLights.push({ x: x + s * 0.16, z, normal: [s, 0], half: w / 2, reach: 6, power: 0.55, color: 0xffc27a });
  }
  for (const [x, z, s, h] of [[-7, 6, 1, 15], [6, -8.6, -1, 13], [16, -6, 1, 13], [29, 15, -1, 11], [41, -14.6, 1, 11], [55, 17.6, -1, 15], [-7, -17.4, 1, 14]]) fireEscape(x, z, s, h);
  for (const k in storefronts) storefront(k, storefronts[k]);
  for (const o of cityDoors) cityDoor(o);
  // Hydrants, bins, mailbox, phone box, bus stop, newsstand, planters.
  for (const [x, z] of [[-4.5, -6.6], [-4.5, 13], [26.6, 17.4], [43.5, -17.4], [17.5, -21.6]]) {
    wall(x, z, 0.28, 0.28, 0.7);
    box(x, 0.32, z, 0.2, 0.6, 0.2, 0x9a3a2f);
    box(x, 0.64, z, 0.14, 0.12, 0.14, 0xb65342);
    box(x, 0.42, z, 0.36, 0.12, 0.12, 0xb65342);
  }
  for (const [x, z] of [[5.7, 11.5], [16.3, -3.6], [28.7, -9.4], [54.7, 6.9], [-6.7, -5.4]]) {
    wall(x, z, 0.44, 0.44, 0.9);
    box(x, 0.42, z, 0.4, 0.8, 0.4, 0x2a3b3c);
    box(x, 0.85, z, 0.46, 0.08, 0.46, 0x486062);
  }
  {
    const [x, z] = [27.9, 4.6];
    wall(x, z, 0.62, 0.52, 1.3);
    box(x, 0.72, z, 0.56, 1, 0.48, 0x2b4d78);
    box(x, 1.25, z, 0.5, 0.12, 0.44, 0x365f92);
    box(x - 0.29, 0.98, z, 0.02, 0.07, 0.32, 0x0a0d12);
  }
  {
    const [x, z] = [-6.2, -0.8];
    wall(x, z, 0.92, 0.92, 2.5);
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(x + s * 0.41, 1.2, z + t * 0.41, 0.09, 2.4, 0.09, 0x9b332f);
    box(x, 2.4, z, 0.94, 0.22, 0.94, 0x9b332f);
    box(x, 2.36, z, 0.96, 0.1, 0.7, 0xffe6b0);
    box(x - 0.3, 1.3, z, 0.1, 0.5, 0.3, 0x15191d);
    for (const y of [0.5, 1, 1.5]) box(x, y, z, 0.86, 0.04, 0.86, 0x9b332f);
  }
  {
    // The night bus stops here.
    const [x, z] = [53.2, 2.2];
    wall(x + 0.6, z, 0.12, 2.6, 2.3);
    box(x + 0.6, 1.2, z, 0.06, 1.9, 2.6, 0x31505c);
    for (const e of [-1, 1]) box(x + 0.6, 1.2, z + e * 1.3, 0.1, 2.4, 0.1, 0x18222a);
    box(x + 0.1, 2.42, z, 1.3, 0.1, 2.8, 0x18222a);
    box(x + 0.35, 0.48, z, 0.36, 0.06, 1.9, 0x6b4c38);
    box(x + 0.54, 1.45, z + 0.86, 0.05, 1.2, 0.7, 0xffe2a4);
    box(x - 0.8, 1.5, z - 1.7, 0.07, 3, 0.07, 0x18222a);
    box(x - 0.8, 2.75, z - 1.7, 0.08, 0.5, 0.5, 0xc94a3a);
  }
  {
    const [x, z] = [5.25, -5.2];
    wall(x, z, 1.1, 2, 2.2);
    box(x, 0.5, z, 1, 1, 1.9, 0x355548);
    box(x + 0.4, 1.6, z, 0.12, 1.3, 1.9, 0x355548);
    box(x, 2.25, z, 1.35, 0.12, 2.3, 0x4a7362);
    for (let i = 0; i < 6; i++) box(x - 0.2, 1.03, z - 0.75 + i * 0.3, 0.42, 0.05, 0.23, [0xd8cdb2, 0xb9563f, 0xcfd6d2][i % 3]);
    for (let i = 0; i < 5; i++) box(x + 0.32, 1.5, z - 0.7 + i * 0.35, 0.03, 0.42, 0.27, [0xb9563f, 0xd8cdb2, 0x5c8391][i % 3]);
  }
  for (const [x, z] of [[-6.4, -10.3], [28.5, 6.4], [16.4, 11.9], [54.5, -8.2]]) {
    wall(x, z, 0.5, 0.5, 0.6);
    box(x, 0.25, z, 0.48, 0.44, 0.48, 0x6b4636);
    for (let i = 0; i < 7; i++) box(x + 0.15 * sin(i * 2), 0.66 + 0.1 * cos(i * 3), z + 0.15 * cos(i * 2), 0.17, 0.34, 0.16, [0x3a5a3c, 0x48693f, 0x2f4d38][i % 3], i);
    box(x + 0.1, 0.9, z, 0.1, 0.1, 0.1, 0xc65a4c);
  }
  // A bicycle nobody came back for.
  for (const [x, z] of [[28.75, 16.3], [5.7, 14.7]]) {
    for (const e of [-0.48, 0.48]) for (let i = 0; i < 8; i++) {
      const f = (i * PI) / 4;
      box(x, 0.36 + 0.31 * sin(f), z + e + 0.31 * cos(f), 0.05, 0.13, 0.13, 0x10161b);
    }
    box(x, 0.62, z, 0.05, 0.05, 0.86, 0x8c4a35);
    box(x, 0.47, z - 0.14, 0.05, 0.34, 0.05, 0x8c4a35);
    box(x, 0.88, z - 0.22, 0.13, 0.05, 0.24, 0x1b1714);
    box(x, 0.92, z + 0.4, 0.46, 0.05, 0.05, 0x8d969a);
  }
}
const signals = [];

// The same coordinates drive the baked platforms and the climbing controls.
const huntPerches = [];
function escapeRoof(x, z, side) {
  const center = x + side * 1.45;
  huntPerches.push({x:center,z,h:4.14,w:1.1,d:2.45,side});
  box(center,3.99,z,2.86,.22,5.6,0x283d48);
  box(center + side*1.4,4.07,z,.08,.14,5.6,0x998064);
  for (const end of [-1,1]) {
    box(center,3.78,z + end*2.68,2.8,.26,.15,0x162631);
    box(center + side*1.33,4.22,z + end*2.65,.1,.18,.1,0xffbc68);
  }
  // Brass rungs over the pavement, clear of the traffic below.
  for (let j=0;j<6;j++)
    box(center+side*1.44,2.36+j*.31,z,.09,.06,.68,0xb79867);
}

// Low hedges share the static street batch and leave the pavement walkable.
const hedges = [];
function plantCover() {
  for (const x of [-4.8,4.8,17.2,26.8,43.2,52.8,68,80,92,104]) {
    for (const z of [-24,-15,-3,8,21,29]) {
      if (x>55 && Math.abs(z)>22) continue;
      if (blocked(x,z,1) || cityDoors.some(o=>dist(o.door,{x,z})<2)) continue;
      hedges.push({x,z});
      for(let i=-2;i<=2;i++)
        box(x+.14*sin(i*5),.51,z+i*.35,.96,1.1+.19*cos(x+i),.68,
          i%2 ? 0x253e35 : 0x31483c,.12*i);
    }
  }
}

// Three entrances off the southern pavement. Keep the two traffic portals solid
// all the way past the end of the bus route. All scenery uses the street batch.
function southWorks() {
  const brick = 0x513839, iron = 0x17232b;
  box(23.25, 0, 32, 17.5, .024, 14, 0x3b4140);
  box(40.75, 0, 32, 17.5, .024, 14, 0x4a3a39);
  for (const x of [14, 50]) {
    wall(x, 37, 1, 4, 12);
    box(x, 6, 37, 1, 12, 4, iron);
  }
  for (const [x, width, depth, h] of [[22, 6, 8, 8], [32, 6, 6, 10], [47, 5, 10, 9]]) {
    const z = 25 + depth / 2;
    wall(x, z, width, depth, h);
    walls.at(-1).rooftop = true;
    box(x, h / 2, z, width, h, depth, x === 47 ? brick : 0x27343c);
    for (const y of [.25, 4.8, h])
      box(x, y, z, width + .26, .23, depth + .26, iron);
    for (const side of [-1, 1]) {
      for (const dz of [-2, 0, 2]) {
        const face = x + side * (width / 2 + .04);
        pane(face, 6.1, z + dz, 1.3, 1.8, [side, 0], dz ? 0x101923 : 0xde955e);
        box(face, 6.1, z + dz, .12, 1.8, .08, iron);
      }
    }
  }
  // Two shift doors join the existing pedestrian journeys.
  for (const [x, z, s] of [[19, 30, -1], [44.5, 28, -1]]) {
    cityDoor({x, z, s, paint: x === 19 ? 0x22504b : 0x66332e, glass: 0xf2af68});
    exits.push({x:x + s * .64, z});
  }
  for (const [x, z] of [[25.3, 26], [34.7, 31.4], [44.2, 34]]) {
    lamps.push(new T.Vector2(x, z));
    box(x, 4.6, z, .42, .7, .42, 0xffdc93);
    for (const y of [4.22, 5]) box(x, y, z, .56, .12, .56, iron);
  }
  // Tarred rope runs between timber frames. Leave the walkway underneath clear.
  for (const x of [16, 28]) {
    wall(x, 35, .38, .38, 4.2);
    box(x, 2.1, 35, .38, 4.2, .38, 0x513729);
    box(x, 4, 35, .4, .23, 2.9, 0x744c32);
  }
  for (const z of [34, 34.5, 35, 35.5, 36])
    box(22, 3.91, z, 12, .065, .065, 0xb49469);
  for (const x of [23, 25]) {
    wall(x, 35, 1.44, 1.44, 1.45);
    octagon(x, .72, 35, .58, 1.28, 0x87674a);
    for (const y of [.09, 1.36]) octagon(x, y, 35, .72, .18, 0x53362b);
    for (let i=1; i<=4; i++) octagon(x, .15+i*.23, 35, .6, .05, 0xb18a5f);
  }
  // Brass signal box on the back wall, and a blue letter under the cord.
  box(32, 1.47, 31.15, 1.58, 1.4, .26, 0x17232b);
  for (let i=-1; i<=1; i++) {
    const x=32+.47*i;
    box(x, 1.69, 31.34, .32, .42-i*.07, .2, 0xc79553);
    box(x, 1.48+i*.035, 31.34, .4, .06, .26, 0xffce79);
    box(x, 1.18, 31.31, .22, .13, .21, 0x69b9b3);
  }
  box(23, 1.47, 35.36, .62, .035, .35, 0x63c7cb);
  box(23, 1.5, 35.36, .07, .035, .38, 0x285e82);
  box(28.74, 1.22, -17.6, .13, .23, .77, 0xc79553);
  box(28.65, 1.22, -17.6, .06, .09, .64, iron);
  // A bottle kiln with a coal hatch. Its mouth casts light onto the north path.
  wall(40, 32, 3.2, 3.2, 9);
  octagon(40, 1.5, 32, 1.6, 3, brick);
  for (let i=0; i<6; i++) octagon(40, 3.21+i*.42, 32, 1.55-i*.18, .42, i%2 ? 0x653f37 : brick);
  octagon(40, 7.26, 32, .58, 3.5, brick);
  for (const y of [6, 8.95]) octagon(40, y, 32, .69, .2, iron);
  box(40, .74, 30.36, 1.28, 1.48, .12, iron);
  box(40, .69, 30.28, 1.04, .81, .07, 0xff8739);
  for (let i=-2; i<=2; i++) box(40+i*.19, .7, 30.22, .07, .93, .08, iron);
  shopLights.push({x:40, z:30.16, normal:[0,-1], half:.52, reach:5, power:.82, color:0xff7838});
}
