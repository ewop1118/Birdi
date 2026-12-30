const T = THREE,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(59, 1, 0.055, 110),
  renderer = new T.WebGLRenderer({ antialias: false, alpha: false });
document.body.prepend(renderer.domElement);
let detail = 1,
  creating = false;
function resize() {
  cam.aspect = innerWidth / (renderer.domElement.clientHeight || innerHeight);
  cam.updateProjectionMatrix();
  let h = Math.round(Math.min(300, 548 / cam.aspect) * detail);
  renderer.setSize(Math.round(h * cam.aspect), h, false);
}
resize();
addEventListener("resize", resize);
scene.background = new T.Color(0x839594);
const PI = Math.PI,
  { sin, cos, hypot, atan2 } = Math,
  clamp = (a, b = 0, c = 1) => Math.max(b, Math.min(a, c)),
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
let seed = 115;
function random() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const walls = [],
  lamps = [],
  puddles = [],
  hides = [],
  home = { x: -5.7, z: 15 },
  cube = new T.BoxGeometry(),
  positions = [],
  colors = [],
  normals = [],
  // Ground-floor windows that throw light on the pavement. light.js traces them.
  shopLights = [];
function wall(x, z, w, d, h = 20) {
  walls.push({ x, z, w: w / 2, d: d / 2, h });
}
function blocked(x, z, r = 0.32, y = 0) {
  return walls.some(
    (b) =>
      b.h > y && Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r,
  );
}
function clear(a, b, r = 0.01, y = 0) {
  let dx = b.x - a.x || 1e-8,
    dz = b.z - a.z || 1e-8;
  for (let o of walls) {
    if (o.h <= y) continue;
    let x = (o.x - a.x) / dx,
      z = (o.z - a.z) / dz,
      u = (o.w + r) / Math.abs(dx),
      v = (o.d + r) / Math.abs(dz);
    if (Math.max(0, x - u, z - v) < Math.min(1, x + u, z + v)) return false;
  }
  return true;
}
function move(a, x, z) {
  if (!blocked(a.x + x, a.z)) a.x += x;
  if (!blocked(a.x, a.z + z)) a.z += z;
}
// Index the actual boxes before batching destroys object boundaries.
const townGrid=new Map(), hallGrid=new Map();
let cameraGrid=townGrid;
function indexCameraBox(x,y,z,w,h,d,co,si) {
  const X=Math.abs(co)*w+Math.abs(si)*d, Z=Math.abs(co)*d+Math.abs(si)*w;
  const b={x,y,z,w,h,d,co,si,seen:0};
  for(let i=Math.floor((x-X)/4);i<=Math.floor((x+X)/4);i++)
    for(let j=Math.floor((z-Z)/4);j<=Math.floor((z+Z)/4);j++) {
      const key=i*4096+j;
      if (!cameraGrid.has(key)) cameraGrid.set(key,[]);
      cameraGrid.get(key).push(b);
    }
}
function box(x, y, z, w, h, d, c, ry = 0) {
  let a = cube.attributes.position,
    n = cube.attributes.normal,
    co = cos(ry),
    si = sin(ry);
  if (cameraGrid && y+h/2>.12) indexCameraBox(x,y,z,w/2,h/2,d/2,co,si);
  for (let i of cube.index.array) {
    let u = a.getX(i) * w,
      v = a.getZ(i) * d;
    positions.push(x + co * u + si * v, y + h * a.getY(i), z + co * v - si * u);
    normals.push(
      co * n.getX(i) + si * n.getZ(i),
      n.getY(i),
      co * n.getZ(i) - si * n.getX(i),
    );
    colors.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
  }
}
box(24, -0.11, 0, 112, 0.2, 100, 0x263441);
function building(x, z, w, d, h, awake = 1) {
  wall(x, z, w, d,h);
  walls.at(-1).rooftop=true;
  box(
    x,
    h / 2,
    z,
    w,
    h,
    d,
    [0x26323c, 0x202e38, 0x364049, 0x2f343e][Math.floor(random() * 4)],
  );
  for (let y of [0.24, 3.6, 3.85, h - 0.4, h])
    box(x, y, z, w + 0.26, 0.16, d + 0.26, 0x18232c);
  box(x + 1, h + 1, z, 1, 2, 1, 0x25333b);
  for (let k = 0; k < 4; k++) {
    let s = k % 2 ? -1 : 1,
      side = k < 2,
      L = side ? d : w;
    function facade(u, y, t, W, H, D, c) {
      box(
        x + (side ? s * (w / 2 + t) : u),
        y,
        z + (side ? u : s * (d / 2 + t)),
        side ? D : W,
        H,
        side ? W : D,
        c,
      );
    }
    for (let u = -L / 2 + 0.35; u < L / 2; u += 3) {
      facade(u, 1.8, 0.1, 0.35, 3.5, 0.32, 0x27303a);
      for (let y = 1.85; y < h - 1; y += 3.25) {
        if (u + 2.4 > L / 2) continue;
        let lit = random() < (y < 2 ? 0.49 : 0.21) * awake,
          W = y < 2 ? 2 : 1.3;
        // Back windows on the alleys are curtained: a dull glow, little spill.
        const face = x + s * (w / 2),
          curtained = awake < 1 && y < 6 && (!side || Math.abs(face - 11) < 2 || Math.abs(face - 35) < 2);
        if (lit && y < 2)
          shopLights.push({
            x: x + (side ? s * (w / 2 + 0.12) : u + 1.45),
            z: z + (side ? u + 1.45 : s * (d / 2 + 0.12)),
            normal: side ? [s, 0] : [0, s],
            half: W / 2,
            color: 0xffbd6e,
            power: curtained ? 0.12 : 0.42,
          });
        if (y > 9) {
          // Too high to see the frames.
          pane(
            x + (side ? s * (w / 2 + 0.03) : u + 1.45),
            y,
            z + (side ? u + 1.45 : s * (d / 2 + 0.03)),
            W,
            2,
            side ? [s, 0] : [0, s],
            lit ? (random() > 0.5 ? 0xf9c881 : 0xcf9962) : 0x101c28,
          );
          continue;
        }
        facade(
          u + 1.45,
          y,
          0.04,
          W,
          2,
          0.09,
          lit ? (random() > 0.5 ? (curtained ? 0x8f6a42 : 0xf9c881) : curtained ? 0x74502f : 0xcf9962) : 0x101c28,
        );
        facade(u + 1.45, y, 0.11, 0.095, 2, 0.1, 0x26303a);
        facade(u + 1.45, y + 0.4, 0.11, W, 0.09, 0.1, 0x26303a);
        facade(u + 1.45, y - 1, 0.14, W + 0.22, 0.14, 0.26, 0x182631);
      }
    }
  }
}
for (let x of [-11, 59])
  for (let z = -20; z <= 20; z += 10)
    if(x!==59 || Math.abs(z)!==10) building(x, z, 8, 10, 14 + Math.floor(random() * 5) * 4);
for (let z of [-30, 30])
  for (let x = -10; x <= 60; x += 7) {
    if (z > 0 && (x === -3 || x === 4)) continue;
    // Move the south facades back without changing the seeded windows elsewhere.
    const yard = z > 0 && x >= 18 && x <= 46;
    building(x, yard ? 44 : z, 7, 10, 7 + random() * 4);
  }
// The Shambles: a knot of narrow alleys between the second and third streets.
// Side passages are staggered, so nobody can see straight through.
for (const [x, cuts] of [
  [31.4, [-16, -3, 10]],
  [38.6, [-9, 5, 17]],
]) {
  let from = -25;
  for (const cut of [...cuts, 26.1]) {
    const to = cut - 1.1;
    building(x, (from + to) / 2, 4.8, to - from, 11 + Math.floor(random() * 4) * 3, 0.3);
    from = cut + 1.1;
  }
}
// Clutter that makes the alleys feel tight without closing them off.
const clutter = [
  [34.05, -12, 0], [36.0, -1.5, 1], [34.05, 3.4, 0], [35.95, 12.6, 1], [34.05, 20, 1],
  [36.0, -19.5, 0], [10.05, -12.4, 1], [11.98, 7.2, 0], [10.05, 14, 0], [11.95, -6.5, 1],
];
for (const [x, z, bin] of clutter) {
  wall(x, z, 0.5, 0.62, 1.15);
  if (bin) {
    box(x, 0.5, z, 0.48, 1, 0.56, 0x26373a);
    box(x, 1.05, z, 0.54, 0.1, 0.64, 0x35494b);
  } else {
    box(x, 0.32, z, 0.5, 0.62, 0.6, 0x4a3a2e);
    box(x, 0.84, z + 0.04, 0.42, 0.4, 0.46, 0x5a4636);
  }
}
// Pipes, washing lines and overhead beams.
for (const [x, z] of [[35, -14], [35, -6], [35, 2], [35, 8], [35, 15], [11, -14], [11, -7], [11, 6], [11, 13]]) {
  box(x, 4.7, z, 2.6, 0.1, 0.12, 0x141d26);
  if (z % 2) for (let i = -1; i <= 1; i++) box(x + i * 0.62, 4.25, z, 0.42, 0.75, 0.03, [0x4c5560, 0x5a4a44, 0x3e4d4a][i + 1]);
  box(x - 1.12, 3, z + 1.2, 0.1, 6, 0.1, 0x111a22);
}
// Unlit service passage opening onto the south end of the block.
for (const side of [-1, 1]) {
  const x = 0.5 + side * 4.6;
  wall(x, 33, 4.8, 16);
  box(x, 7, 33, 4.8, 14, 16, 0x17222e);
  const edge = 0.5 + side * 2.18;
  for (let z = 25.4; z < 41; z += 3.75) {
    box(edge, 4, z, 0.2, 8, 0.22, 0x0f1b27);
    box(edge, 1.35, z + 1.66, 0.14, 2.7, 1.62, 0x0e1722);
    for (let i = 0; i < 6; i++)
      box(
        edge - side * 0.09,
        2.2 + i * 0.063,
        z + 1.66,
        0.09,
        0.027,
        1.22,
        0x31404b,
      );
    box(edge, 4.8, z + 1.65, 0.16, 1.7, 1.5, z < 28 ? 0xac845a : 0x101b24);
    box(edge - side * 0.08, 4.8, z + 1.65, 0.08, 1.7, 0.1, 0x121e2c);
  }
  for (let y of [0.2, 3.15, 3.4, 6]) box(edge, y, 33, 0.24, 0.09, 16, 0x2b3941);
}
wall(0.5, 41, 6, 1);
box(0.5, 5, 41, 6, 10, 1, 0x111b25);

// The middle blocks are split by an alley too.
for (let z of [-10, 10])
  for (let x of [7.9, 14.1]) building(x, z, 3.8, 14, 15 + Math.floor(random() * 3) * 4, 0.45);
for (let x of [0, 22, 48])
  for (let s of [-1, 1]) {
    box(x + s * 5.65, 0.005, 0, 3.3, 0.07, 36, 0x45505a);
    for (let z = -17; z < 18; z += 2)
      box(x + s * 4, 0.045, z, 0.18, 0.1, 1.96, 0x667077);
    for (let z = -24; z <= 24; z += 4)
      box(x + s * 3.58, 0.003, z, 0.08, 0.01, 2, 0x807c64);
  }
for (let s of [-1, 1]) {
  box(11, 11, -36, 15, 22, 9, 0x172737);
  box(6 * s, 14, -35, 4, 28, 5, 0x101e2c);
  for (let i = 0; i < 20; i++)
    box(6 * s, 28 + i * 0.48, -35, 4 - i * 0.19, 0.5, 4 - i * 0.19, 0x101e2c);
  box(6 * s, 38, -35, 0.22, 2, 0.22, 0x101e2c);
  box(6 * s, 38, -35, 1.4, 0.2, 0.2, 0x101e2c);
  for (let u of [-1, 0, 1]) box(6 * s + u, 24, -32.45, 0.36, 4, 0.1, 0xf3c495);
}
box(0, 9, -36, 10, 18, 6, 0x152131);
for (let i = 0; i < 12; i++)
  box(0, 18 + i * 0.5, -36, 10 - i * 0.8, 0.54, 6, 0x152131);
function glowTexture() {
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let g = c.getContext("2d"),
    f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let [r, v] of [
    [0, 1],
    [0.1, 0.65],
    [0.27, 0.29],
    [0.6, 0.08],
    [1, 0],
  ])
    f.addColorStop(r, "rgba(255,255,255," + v + ")");
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const halo = glowTexture();
// Small wall lamps leave most of each alley dark.
for (const [x, z] of [[34.0, -7], [36.0, 13.5], [12.0, 10.5]]) {
  lamps.push(new T.Vector2(x, z));
  const side = x === 34 ? -1 : 1;
  box(x + side * 0.08, 3.5, z, 0.34, 0.08, 0.08, 0x101c24);
  box(x, 3.3, z, 0.24, 0.34, 0.24, 0xffeda5);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xffa455,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(3.4);
  glow.position.set(x, 3.3, z);
  scene.add(glow);
}
for (let x of [0, 22, 48])
  for (let [s, z] of [
    [1, 8],
    [-1, -5],
    [1, -16],
    [-1, 19],
  ]) {
    let X = x + 4.1 * s;
    lamps.push(new T.Vector2(X, z));
    wall(X, z, 0.18, 0.18, 5);
    box(X, 2.3, z, 0.13, 4.6, 0.13, 0x101c24);
    box(X, 0.4, z, 0.32, 0.8, 0.32, 0x17222c);
    box(X, 4.6, z, 0.51, 0.7, 0.51, 0xffeda5);
    box(X, 5, z, 0.73, 0.16, 0.73, 0x14212a);
    let sp = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffa455,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    sp.scale.setScalar(6);
    sp.position.set(X, 4.6, z);
    lamps.at(-1).glow = sp;
    scene.add(sp);
  }
let parked = 0;
for (let [x, z] of [
  [-2.7, 5],
  [2.7, -10],
  [19, 10],
  [25, -5],
  [2.7, 16],
  [19, -14],
  [45.3, -8],
  [50.7, 9],
  [45.3, 18],
]) {
  wall(x, z, 1.9, 4.1, 1.48);
  const paint = cabRank[parked++ % cabRank.length];
  box(x, 0.61, z, 1.9, 0.72, 4.1, paint);
  box(x, 0.99, z - 1.5, 1.8, 0.05, 1.04, dim(paint, 1.2));
  box(x, 0.98, z + 1.62, 1.5, 0.02, 0.72, 0x06090c);
  for (const s of [-1, 1]) {
    box(x + s * 0.62, 0.72, z - 2.06, 0.4, 0.18, 0.04, 0x9aa39f);
    box(x + s * 0.96, 0.78, z + 0.1, 0.02, 0.03, 0.9, dim(paint, 1.5));
  }
  box(x, 0.36, z - 2.07, 1.84, 0.13, 0.08, 0x7f898c);
  box(x, 0.36, z + 2.07, 1.84, 0.13, 0.08, 0x7f898c);
  addHide("trunk", x, z + 1.6, { mouth: { x, z: z + 2.44 }, paint });
  box(x, 1.15, z, 1.6, 0.6, 2.3, 0x101d29);
  box(x, 1.46, z, 1.67, 0.1, 2.37, 0x374452);
  for (let s of [-1, 1]) {
    box(x + s * 0.81, 1.2, z, 0.06, 0.55, 0.14, 0x394754);
    box(x + s * 0.64, 0.76, z + 2.06, 0.46, 0.18, 0.05, 0xb55d36);
    for (let j of [-1, 1])
      box(x + s * 0.92, 0.32, z + j * 1.36, 0.22, 0.63, 0.68, 0x0c151d);
  }
}
for (let [x, z] of [
  [5, 4],
  [-5, -11],
  [8, 2.1],
  [14, -2.1],
  [17, 14],
  [27, -19.6],
  [12, 21],
  [-4, 22],
  [9, -21],
  [26, 4],
  [43, -13],
  [53, -2],
  [43, 12],
  [35, 23.4],
  [64, 2],[75, -7],[90, 8],[100, 6],
  [19.5, 34.7], [36.8, 32.5],
]) {
  wall(x, z, 1.8, 1.8, 1.7);
  addHide("crate", x, z);
  for (let i of [-1, 1]) {
    box(x, 0.81, z + 0.84 * i, 1.8, 1.62, 0.12, 0x493c32);
    box(x + 0.84 * i, 0.81, z, 0.12, 1.62, 1.8, 0x493c32);
    for (let j of [-0.79, 0, 0.79]) {
      box(x + 0.9 * i, 0.81, z + j, 0.08, 1.6, 0.12, 0x231f22);
      box(x + j, 0.81, z + 0.9 * i, 0.12, 1.6, 0.08, 0x231f22);
    }
    for (let y of [0.08, 0.85, 1.56]) {
      box(x, y, z + 0.9 * i, 1.9, 0.12, 0.1, 0x69523c);
      box(x + 0.9 * i, y, z, 0.1, 0.12, 1.9, 0x69523c);
    }
  }
}
for (let [x, z] of [
  [1.97, 8],
  [-1.92, -5],
  [11, 0],
  [20, 4],
  [24, -12],
  [7, 19],
  [14, -20],
  [35, -4.4],
  [48, 3],
  [38.6, 5],
]) {
  puddles.push({ x, z });
  for (let i = 0; i < 32; i++)
    box(
      x + random() * 0.5,
      0.059,
      z - 1.6 + i * 0.1,
      1 + random() * 1.6,
      0.01,
      0.11,
      0x466477,
    );
}
box(-6.78, 1.5, 15, 0.2, 3, 2, 0x09121c);
box(-6.62, 3, 15, 0.2, 0.16, 2.1, 0xffda88);
// Benches. The seats match benches in town.js.
for (const [x, z, side] of [[5.4, 9.5, -1], [16.6, -9, 1], [28.4, 14.5, -1], [54.4, -11, -1]]) {
  box(x - side * 0.12, 0.46, z, 0.44, 0.07, 1.5, 0x5a4232);
  box(x - side * 0.36, 0.78, z, 0.07, 0.42, 1.5, 0x5a4232);
  for (const e of [-0.62, 0.62]) box(x - side * 0.14, 0.23, z + e, 0.4, 0.44, 0.07, 0x161f27);
}
// Side doors at the ends of escape routes.
const exits = [];
for (const side of [-1, 1])
  for (const z of [-21, side < 0 ? -3 : 4, 20]) {
    const x = side < 0 ? -7 : 55;
    exits.push({ x: x - 0.54 * side, z });
    box(x - 0.21 * side, 1.35, z, 0.15, 2.7, 1.5, 0x0a121c);
    box(x - 0.28 * side, 2.7, z, 0.13, 0.08, 1.55, 0x92815f);
  }
furnishCity();
eastQuay.build();
cameraGrid=null;
// Soft foliage can surround the camera without retracting the boom.
plantCover();
// Split the town into tiles so the camera only pays for what it can see.
const tiles = new Map(), fineTiles=[];
for (let i = 0; i < positions.length; i += 9) {
  const x = (positions[i] + positions[i + 3] + positions[i + 6]) / 3,
    z = (positions[i + 2] + positions[i + 5] + positions[i + 8]) / 3,
    // Keep the skyline, large surfaces and glowing windows at full range.
    fine = colors[i]<.68 && Math.max(...[0,1,2].map(j=>Math.max(
      Math.abs(positions[i+j]-positions[i+3+j]),Math.abs(positions[i+j]-positions[i+6+j]),
      Math.abs(positions[i+3+j]-positions[i+6+j]))))<2.8,
    key = (fine?"trim":"shell")+Math.floor(x/12)+","+Math.floor(z/12);
  if (!tiles.has(key)) tiles.set(key, []);
  tiles.get(key).push(i);
}
// Shaders light with the ten lamps that matter most from here.
const nearLamps = Array.from({ length: 10 }, (_, i) => lamps[i]);
function chooseLamps() {
  const e = cam.matrixWorld.elements,
    fx = -e[8],
    fz = -e[10];
  for (const l of lamps) {
    const dx = l.x - cam.position.x,
      dz = l.y - cam.position.z,
      ahead = dx * fx + dz * fz;
    l.rank = hypot(dx, dz) + (ahead < -4 ? 30 : 0);
  }
  const best = lamps.slice().sort((a, b) => a.rank - b.rank);
  for (let i = 0; i < 10; i++) nearLamps[i] = best[i];
}
// Leave dusk, interiors, memories and the cathedral on their own palettes.
function nightStreet() {
  return city.visible && street.uniforms.dusk.value === 0 &&
    (mode === "play" || mode === "pause" || mode === "end" ||
      (mode === "story" && streetLive()));
}
// Distance colour for the old streets, so the far end melts into their sky.
const haze = { value: new T.Vector4(0, 0, 0, 0) };
const moonlight = { value: new T.Vector2() }, coldSky = new T.Color(0x64788c);
let street = new T.ShaderMaterial({
  uniforms: {
    // A dumpster taking a knock: where it is, and how far it has moved.
    rattle: { value: new T.Vector4(0, 0, 0, 0) },
    focus: { value: new T.Vector4() },
    lightsXZ: { value: nearLamps },
    moonlight,
    haze,
    mist: { value: S.fog },
    pavement: { value: null },
    chest: { value: null },
    field: { value: new T.Vector4() },
    baked: { value: 0 },
    dusk: { value: 0 },
  },
  vertexShader: `
attribute vec3 color; varying vec3 C,P,N;
uniform vec4 rattle;
void main(){C=color;P=position;N=normal;vec3 q=P;vec2 r=abs(P.xz-rattle.xy);if(r.x<.61&&r.y<1.04&&P.y>.01&&P.y<1.4)q.xy+=rattle.zw;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
  fragmentShader: `
varying vec3 C,P,N;uniform vec2 moonlight,lightsXZ[10];uniform float mist,baked,dusk; uniform vec4 focus,field,haze; uniform sampler2D pavement,chest;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
void main(){
vec3 v=cameraPosition-P;float d=length(v);v/=d;
// Square world-space texels. Fade high frequencies as the road recedes.
float grain=hash(floor(P.xz*15.)+floor(P.y*15.));
if(N.y>.9 && P.y<.1){
  float grit=hash(floor(P.xz*39.));
  float damp=hash(floor(P.xz*4.));
  grain=mix(.5,.50*grit+.34*grain+.16*damp,1.-smoothstep(4.,17.,d));
}
vec3 c=C*(.79+.15*N.y+.11*N.x+grain*.14);
float lamp=max(step(.7,C.r),max(step(.87,C.g),step(.9,C.b)));
if(lamp>.5)c=C;
// What reaches this spot, traced in light.js. Walls read the air beside them.
vec4 low=vec4(0.),high=vec4(0.);vec3 pool=vec3(0.);float reach=1.,sky=1.;
if(baked>.5){
 vec2 at=(P.xz+N.xz*.36-field.xy)*field.zw;
 low=texture2D(pavement,at);high=texture2D(chest,at);
 pool=mix(low.rgb,high.rgb,smoothstep(.2,1.25,P.y))*1.5*exp(-max(0.,P.y-4.6)*.42);
 reach=smoothstep(.04,.34,pool.r);
 sky=mix(low.a,1.,smoothstep(2.,8.,P.y));
 float inside=step(0.,at.x)*step(at.x,1.)*step(0.,at.y)*step(at.y,1.);
 sky=mix(1.,sky,inside);pool*=inside;
 if(lamp<.5)c=c*mix(.6,1.04,sky)*mix(1.,high.a,inside*(1.-smoothstep(.0,1.1,P.y)))+vec3(.012,.024,.036)*sky*(.4+.6*max(0.,N.y));
}
float toward=0.,total=.0001;
for(int i=0;i<10;i++){
vec3 l=vec3(lightsXZ[i].x,4.6,lightsXZ[i].y)-P;
float a=exp(-dot(l.xz,l.xz)*.044-max(0.,P.y-5.)*.4);
float b=max(0.,dot(normalize(l),N));
float spec=N.y>.9?pow(max(0.,dot(reflect(-normalize(l),N),v)),22.+grain*70.):0.;
toward+=a*b;total+=a;
if(lamp<.5)c+=vec3(1.,.57,.25)*((.12+.36*b)*a*(1.-baked)+spec*grain*.57*reach);}
if(lamp<.5)c+=pool*(.15+.4*toward/total)*(.86+.28*grain);
if(P.y<.1)c+=vec3(.08,.095,.104)*grain*(1.-v.y);
// Early evening: the last of the sky, violet above and copper low in the west.
if(lamp<.5)c+=(C*.55+.03)*dusk*sky*(vec3(.36,.27,.4)*(.45+.55*N.y)+vec3(.62,.3,.14)*max(0.,-N.x));
if(lamp<.5)c*=1.-moonlight.x*vec3(1.,.68,.24)*(1.-.65*reach);
float f=1.-exp(-pow(d*(mist+moonlight.y),1.72));
vec3 far=mix(mix(vec3(.4,.49,.48)-moonlight.x*vec3(1.,1.,.36),vec3(.56,.45,.5),dusk),mix(vec3(.52,.59,.59)-moonlight.x*vec3(.94,.85,.32),vec3(.74,.52,.5),dusk),smoothstep(14.,40.,P.y));
far=mix(far,haze.rgb*mix(.8,.93,smoothstep(0.,16.,P.y)),haze.a);
c=mix(c,far,f*(.94-lamp*.52*smoothstep(3.,16.,P.y)-(1.-lamp)*.2*smoothstep(12.,30.,P.y)));
vec2 q=mod(gl_FragCoord.xy-.5,2.);
float t=mod(q.x+q.y,2.)*.5+q.y*.25;
gl_FragColor=vec4(floor(c*27.+t)/27.,1.);}`,
});
for (const [key,list] of tiles) {
  const g = new T.BufferGeometry();
  for (const [name, source] of [["position", positions], ["color", colors], ["normal", normals]]) {
    const out = new Float32Array(list.length * 9);
    list.forEach((from, n) => {
      for (let k = 0; k < 9; k++) out[n * 9 + k] = source[from + k];
    });
    g.setAttribute(name, new T.BufferAttribute(out, 3));
  }
  const tile=new T.Mesh(g,street);
  tile.matrixAutoUpdate=false;
  g.computeBoundingBox();
  if(key.startsWith("trim"))fineTiles.push(tile);
  scene.add(tile);
}
const city=new T.Group()
city.add(...scene.children.slice());scene.add(city)
let castOverride=null
// Body parts are unit-sized shapes, scaled per person and drawn in batches.
const shapes = {};
function shape(name, geometry) {
  geometry.userData.shared = true;
  shapes[name] = geometry;
}
// Profiles run from bottom to top as [radius, height].
function turned(name, profile, sides = 10) {
  const g = new T.LatheGeometry(
    [[0, profile[0][1]], ...profile, [0, profile.at(-1)[1]]].map(
      ([r, y]) => new T.Vector2(r, y),
    ),
    sides,
  );
  g.rotateY(PI / sides);
  shape(name, g);
}
turned("limb", [[0.47, -0.5], [0.52, 0.5]], 8);
turned("ribs", [[0.37, -0.5], [0.42, -0.24], [0.48, 0.06], [0.49, 0.22], [0.36, 0.38], [0.17, 0.5]]);
{
  // Draw the waist in from the sides only, so buttons and lapels still sit flush.
  const v = shapes.ribs.attributes.position;
  for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * (0.82 + 0.16 * clamp((v.getY(i) + 0.5) / 0.6)));
  shapes.ribs.computeVertexNormals();
}
// Collarbone to upper arm in one slope.
turned("yoke", [[0.44, -0.5], [0.5, -0.22], [0.43, 0.02], [0.25, 0.26], [0.14, 0.5]], 12);
turned("hips", [[0.36, -0.5], [0.48, -0.22], [0.48, 0.08], [0.38, 0.5]]);
turned("skirt", [[0.5, -0.5], [0.47, -0.3], [0.41, 0.1], [0.35, 0.5]], 12);
// Side profiles include the back of the elbow, the kneecap and the bulge
// of the calf. All costumes use these same low-sided, instanced parts.
function contour(name, rings, sides = 8) {
  turned(name, rings, sides);
  const g = shapes[name], v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const [, , offset, width] = rings[clamp(i % (rings.length + 2) - 1, 0, rings.length - 1)];
    v.setZ(i, v.getZ(i) + offset);
    v.setX(i, v.getX(i) * width);
  }
  g.computeVertexNormals();
}
// Cut the longer coats wider below the belt, especially in front.
contour("drape", [[.63,-.5,-.075,.9],[.6,-.29,-.07,.91],[.52,-.04,-.05,.93],[.39,.23,0,1],[.24,.5,0,1.24]],12);
contour("upper", [[.31,-.5,.06,1],[.37,-.34,.03,1],[.46,.04,-.03,.98],[.5,.26,0,.98],[.38,.42,0,1],[.21,.5,0,1]]);
contour("fore", [[.29,-.5,0,.94],[.32,-.35,0,1],[.47,.16,-.03,1],[.47,.37,.02,1],[.38,.5,.08,1]]);
contour("thigh", [[.33,-.5,-.03,.98],[.36,-.41,-.07,.96],[.4,-.19,-.04,.97],[.5,.18,0,1],[.47,.5,.06,1]]);
contour("calf", [[.31,-.5,0,1],[.29,-.34,.02,1],[.43,.01,.09,1],[.49,.2,.08,1],[.38,.4,0,1],[.4,.5,-.07,1]]);
contour("palm", [[.22,-.5,.01,.85],[.43,-.31,.02,.83],[.49,-.09,0,1],[.47,.2,0,.96],[.34,.5,.04,.98]]);
shape("ball", new T.SphereGeometry(0.5, 10, 7));
{
  // A cranium that narrows to a jaw, with a flatter face.
  const g = new T.SphereGeometry(0.5, 12, 9),
    v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i),
      jaw = Math.max(0, -y * 2),
      z = v.getZ(i);
    v.setX(i, v.getX(i) * (1.06 - 0.12 * jaw));
    v.setZ(i, z < 0 ? Math.max(z, -0.42) : z * (1 - 0.3 * jaw));
  }
  g.computeVertexNormals();
  shape("skull", g);
}
{
  // Boot: high ankle, low toe. The toe points along -z.
  const g = new T.BoxGeometry(1, 1, 1, 1, 1, 3),
    v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const z = v.getZ(i),
      front = clamp(0.5 - z);
    if (v.getY(i) > 0) v.setY(i, 0.5 - 0.62 * front ** 1.4);
    v.setX(i, v.getX(i) * (z < -0.4 ? 0.7 : z < -0.1 ? 1 : 0.84));
  }
  g.computeVertexNormals();
  shape("boot", g);
}
shape("block", new T.BoxGeometry());
const outline = new T.MeshBasicMaterial({ color: 0x97b3b9, side: T.BackSide });
// Let locs fall straight down when the head tips, and trail behind movement.
function swingLocs(rig, speed, air) {
  if (!rig.locs) return;
  const tip = rig.body.rotation.x + rig.spine.rotation.x + rig.head.rotation.x,
    hang = clamp(-tip * 0.85, -0.7, 0.95),
    sway = Math.min(0.17, speed * 0.034);
  for (const h of rig.locs) {
    const lag = h.userData.lag,
      stiff = h.userData.stiff || 1;
    // Hair on the face side stops at the cheek instead of passing through it.
    const inward = h.position.z < 0 ? 0.35 : 1;
    h.rotation.x =
      (hang > 0 ? hang : hang * inward) -
      speed * 0.03 -
      air * 0.75 +
      sway * stiff * sin(rig.phase * 2 + lag * 0.4);
    h.rotation.z = sway * stiff * 0.8 * sin(rig.phase + lag * 0.3);
  }
}
// Height, build, shoulders, waist, hips, then hair, skin and trouser colors.
const builds = [
  [0.96, 0.97, 0.89, 0.83, 1.02, 0x3d2833, 0xd5a181, 0x292237],
  [1.07, 1.07, 1.12, 1.05, 0.98, 0x171b20, 0x9b6449, 0x1c2830],
  [0.92, 1.08, 0.94, 1.14, 1.14, 0xb2ac99, 0xdab092, 0x39332a],
  [1.03, 0.93, 0.97, 0.89, 0.9, 0x9c5338, 0xe2ab85, 0x243646],
  [1.02, 0.98, 0.93, 0.83, 1, 0x382927, 0x875039, 0x232336],
  [1.01, 0.98, 1, 0.9, 0.91, 0x1d1a20, 0xc29074, 0x1b2430],
  [1.08, 1.09, 1.14, 1.07, 1, 0x4a3b30, 0xc08a68, 0x231f1e],
];
// Everyone in town has a face of their own: brows, eyes, nose and mouth.
const faces = [
  { brow: 3, eye: 9, nose: 3, mouth: 0, eyeColor: 1 },
  { brow: 1, eye: 4, nose: 1, mouth: 0, eyeColor: 0 },
  { brow: 4, eye: 7, nose: 4, mouth: 2, eyeColor: 6 },
  { brow: 7, eye: 1, nose: 8, mouth: 3, eyeColor: 4 },
  { brow: 8, eye: 6, nose: 6, mouth: 0, eyeColor: 2 },
  null,
  { brow: 5, eye: 2, nose: 7, mouth: 2, eyeColor: 6 },
];
function person(color, hero = false, style = -1) {
  // The player, before and after the bite, wears the saved look.
  // Strangers can carry a look of their own.
  const own =
    typeof style === "object" ? style : hero || style === 5 ? look : null;
  let [height, width, broad, waist, hip, hair, skin, pants] = builds[style] || [
    1.02, 0.98, 1.05, 0.9, 0.91, 0x121a24, 0xc29074, 0x151e29,
  ];
  if (own) {
    [height, width, broad, waist, hip] = bodyTypes[own.body][1];
    // Bought clothes can be worn after the bite, in place of the long coat.
    if (hero && own.night) hero = "own";
    hair = hairColors[own.hairColor][1][1];
    skin = hero ? bittenSkin(skinTones[own.skin]) : skinTones[own.skin];
    color = hero === true ? Object.values(coatColors)[own.coat] : cloths[own.cloth];
    if (hero !== true) style = 5;
  }
  let sleeve = color;

  let root = new T.Group(),
    body = new T.Group(),
    tails = [],
    legs = [],
    arms = [];
  root.add(body);
  body.scale.set(width, height, width);
  scene.add(root);
  function part(parent, kind, x, y, z, w, h, d, c, bare = false) {
    if (kind === "skirt" && parent === spine && h > .4 && y < 0) kind = "drape";
    let m = new T.Mesh(shapes[kind], new T.MeshBasicMaterial({ color: c }));
    m.userData.part = kind;
    // renderNight() draws parts in batches, never one by one.
    m.visible = false;
    parent.add(m);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    if (hero && !bare) {
      let rim = new T.Mesh(shapes[kind], outline);
      rim.userData.part = kind;
      rim.scale.set(1 + 0.022 / w, 1 + 0.022 / h, 1 + 0.022 / d);
      m.add(rim);
    }
    return m;
  }
  function joint(parent, x, y, z) {
    let g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const shade = (c, k) => new T.Color(c).multiplyScalar(k).getHex();
  let spine = joint(body, 0, 0.85, 0);
  const chest = 0.52 * broad,
    belly = 0.39 * waist,
    seat = 0.4 * hip;
  part(spine, "hips", 0, 0.03, 0, seat, 0.3, 0.29 * hip, style === 0 || style === 2 ? color : pants);
  part(spine, "limb", 0, 0.19, 0, belly, 0.26, 0.26 * waist, color);
  part(spine, "ribs", 0, 0.42, 0, chest, 0.5, 0.31, color);
  part(spine, "limb", 0, 0.68, 0.012, 0.112, 0.18, 0.124, skin, true);
  let head = joint(spine, 0, 0.725, 0);
  head.scale.setScalar(0.94);
  part(head, "skull", 0, 0.16, -0.012, 0.236, 0.31, 0.27, skin);
  buildFace(
    head,
    part,
    own || faces[style] || faces[0],
    skin,
    own ? mixColor(hairColors[own.hairColor][1][0], 0x1a1412, 0.35) : dim(hair, 0.8),
    hero,
  );
  let locs = null;
  if (own) {
    locs = buildHair(head, part, own, skin);
    buildBeard(head, part, own, skin);
    buildExtra(head, spine, part, own, skin);
  } else {
    // Every other scalp starts as a cap, set back from the brow.
    part(head, "ball", 0, 0.238, 0.024, 0.262, 0.205, 0.28, hair);
    part(head, "ball", 0, 0.155, 0.076, 0.238, 0.23, 0.16, hair, true);
  }
  if (style === 0) {
    // Burgundy peacoat, tied hair and a woven scarf.
    part(head, "ball", 0, 0.23, 0.17, 0.13, 0.13, 0.13, hair);
    part(head, "limb", 0, 0.08, 0.207, 0.085, 0.31, 0.085, hair).rotation.x = -0.2;
    part(spine, "limb", 0, 0.665, 0.004, 0.225, 0.105, 0.235, 0xc49464);
    part(spine, "limb", -0.1, 0.46, 0.158, 0.085, 0.42, 0.05, 0xb78051);
    part(spine, "skirt", 0, -0.035, 0, 0.55, 0.46, 0.43, color);
    part(spine, "limb", 0, 0.185, 0, 0.375, 0.05, 0.268, shade(color, 0.6));
  } else if (style === 1) {
    // Rounded coils, a beard and a padded work jacket.
    part(head, "ball", 0, 0.25, 0.022, 0.335, 0.27, 0.34, hair);
    for (let y of [0.14, 0.29, 0.44])
      part(spine, "limb", 0, y, 0, 0.475 + y * 0.16, 0.125, 0.33 + y * 0.05, 0x385e72);
    part(spine, "limb", 0, 0.555, 0, 0.5, 0.07, 0.31, 0xd2c4a6);
    part(spine, "limb", 0, 0.655, 0.01, 0.22, 0.09, 0.225, 0x2b4a5b);
    part(head, "ball", 0, 0.055, -0.052, 0.2, 0.13, 0.19, hair);
  } else if (style === 2) {
    // Grey bob, ochre raincoat and belt.
    part(head, "ball", 0, 0.17, 0.048, 0.33, 0.33, 0.27, hair);
    part(spine, "skirt", 0, -0.07, 0, 0.66, 0.56, 0.5, color);
    part(spine, "limb", 0, 0.185, 0, 0.475, 0.055, 0.325, 0x49342b);
    part(spine, "ball", 0, 0.615, 0.085, 0.4, 0.17, 0.25, 0x68502f);
  } else if (style === 3) {
    // Copper hair under a knitted cap, canvas satchel.
    part(head, "ball", 0, 0.285, 0.014, 0.302, 0.21, 0.32, 0x293639);
    part(head, "limb", 0, 0.236, 0.01, 0.295, 0.055, 0.315, 0x62766c);
    part(head, "ball", 0, 0.108, 0.075, 0.262, 0.19, 0.165, hair);
    part(spine, "limb", 0, 0.37, 0.158, 0.055, 0.62, 0.035, 0x98684b).rotation.z = -0.62;
    part(spine, "limb", 0, 0.37, -0.155, 0.055, 0.62, 0.035, 0x98684b).rotation.z = 0.62;
    part(spine, "block", -0.235, 0.05, 0.1, 0.12, 0.24, 0.28, 0x835239);
    part(spine, "limb", 0, 0.11, 0, 0.385, 0.17, 0.29, color);
  } else if (style === 4) {
    // High bun, violet hood and a charcoal backpack.
    part(head, "ball", 0, 0.39, 0.052, 0.185, 0.175, 0.185, hair);
    part(spine, "ball", 0, 0.62, 0.1, 0.35, 0.17, 0.24, 0x745e8e);
    part(spine, "block", 0, 0.36, 0.215, 0.31, 0.4, 0.15, 0x202133);
    part(spine, "block", 0, 0.28, 0.3, 0.24, 0.17, 0.06, 0x3a4053);
    part(spine, "limb", 0, 0.115, 0, 0.41, 0.15, 0.3, color);
  } else if (style === 5) {
    sleeve = buildOutfit(spine, head, part, own, skin, hip, waist, broad);
  } else if (style === 6) {
    // The hunter: brimmed hat, heavy beard and a long coat.
    part(spine, "skirt", 0, -0.17, 0, 0.6, 0.72, 0.46, color);
    part(spine, "limb", 0, 0.185, 0, 0.44, 0.06, 0.305, 0x2b211b);
    part(spine, "limb", 0, 0.645, 0.018, 0.27, 0.13, 0.28, shade(color, 0.75));
    part(head, "limb", 0, 0.262, 0, 0.47, 0.028, 0.5, 0x2b2420);
    part(head, "limb", 0, 0.335, 0.004, 0.27, 0.15, 0.29, 0x332a25);
    part(head, "ball", 0, 0.03, -0.045, 0.2, 0.13, 0.18, hair);
  }
  if (hero === true) {
    // Raised collar, a drawn-in waist and a long coat split for running.
    part(spine, "limb", 0, 0.185, 0, 0.36, 0.045, 0.268, 0x35485e);
    part(spine, "skirt", 0, 0, 0, 0.46, 0.38, 0.37, color);
    for (let s of [-1, 1]) {
      const tail = joint(spine, .106 * s, 0, .124);
      part(tail, "skirt", 0, -.33, 0, .29, .8, .125, 0x121b29);
      tails.push(tail);
      tail.rotation.z = s * 0.12;
      tail.rotation.x = -0.2;
      let wing = part(spine, "block", 0.105 * s, 0.7, 0.055, 0.115, 0.17, 0.035, 0x1e2b3b);
      wing.rotation.y = -s * 0.75;
      wing.rotation.z = -s * 0.22;
    }
  }
  const shirt = sleeve === skin ? color : sleeve;
  part(spine, "yoke", 0, 0.565, 0.004, 0.49 * broad + 0.05, 0.25, 0.235, shirt);
  for (let s of [-1, 1]) {
    let leg = joint(body, 0.103 * s * hip, 0.9, 0),
      shin = joint(leg, 0, -0.43, 0),
      arm = joint(spine, (0.228 * broad + 0.008) * s, 0.56, 0),
      hand = joint(arm, 0, -0.34, 0);
    part(leg, "thigh", 0, -0.2, 0, 0.18 * hip, 0.5, 0.2, pants);
    part(shin, "calf", 0, -0.185, 0.008, 0.13, 0.43, 0.15, hero === true ? 0x101923 : pants);
    // Pivot at the ankle. The shop display still uses buildShoe directly.
    const foot = joint(shin, 0, -0.4, 0);
    const shoe = buildShoe(foot, part, own?.shoes || 0, 0x0c151f);
    shoe.position.y = 0;
    part(arm, "upper", 0, -0.15, 0, 0.14 * broad, 0.42, 0.155, shirt);
    part(hand, "fore", 0, -0.14, 0, 0.108, 0.35, 0.12, sleeve);
    part(hand, "palm", 0, -0.355, -0.008, 0.071, 0.15, 0.1, skin).rotation.z = -s * .1;
    part(hand, "limb", -0.034 * s, -0.33, -0.045, 0.03, 0.085, 0.034, skin, true).rotation.x = 0.4;
    legs.push([leg, shin, foot]);
    arms.push([arm, hand]);
  }
  if (own) buildJewelry(head, spine, arms.map((a) => a[1]), part, own);
  let shadow = new T.Mesh(
    new T.PlaneGeometry(2.4, 1.5),
    new T.MeshBasicMaterial({
      map: halo,
      color: 0x000000,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.position.y = 0.078;
  root.add(shadow);
  // Parts that show blood: [part, how soaked before it shows, how strongly].
  const stainable = hero
    ? [
        ...arms.flatMap(([, hand]) =>
          hand.children
            .filter((m) => m.userData.part)
            .map((m) => [m, m.userData.part === "fore" ? 0.2 : 0.02, 0.85]),
        ),
        ...head.children
          .filter((m) => m.userData.part === "ball" && m.position.y < 0.075 && m.position.z < -0.1)
          .map((m) => [m, 0.08, 0.95]),
        ...head.children
          .filter((m) => m.userData.part === "skull")
          .map((m) => [m, 0.35, 0.3]),
        ...spine.children
          .filter((m) => m.userData.part === "ribs")
          .map((m) => [m, 0.42, 0.55]),
      ]
    : null;
  const sole = own?.shoes === 4 ? .087 : own?.shoes === 6 ? .09 : .07;
  const hem = spine.children.find(m => m.userData.part === "drape");
  if (hem) hem.userData.rest = {y: hem.position.y, z: hem.position.z, depth: hem.scale.z};
  const breath = (root.id % 31) * .21;
  return { root, body, spine, legs, arms, head, locs, tails, hem, sole, stainable, breath, phase: 0 };
}
// Solve in the attacker's local frame so different body sizes share a bite point.
const bitePoint = new T.Vector3(), downArm = new T.Vector3(0,-1,0);
function reachBiteArm(rig,goal,i) {
  const [arm,fore]=rig.arms[i];
  rig.reached=true;
  const reach = rig.spine.worldToLocal(goal).sub(arm.position);
  const length = reach.length(), axis = reach.clone().normalize();
  const bend = new T.Vector3(i?1:-1,-.18,-.5);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const mid = reach.clone().multiplyScalar(.5)
    .addScaledVector(bend,Math.sqrt(Math.max(.012,.35**2-(length/2)**2)));
  fore.position.y = -mid.length();
  for(const mesh of arm.children) if(mesh.isMesh && mesh.userData.part==="upper") {
    mesh.userData.initial ??= mesh.scale.y;
    mesh.scale.y = mesh.userData.initial * mid.length()/.34;
    mesh.position.y = -.45*mid.length();
  }
  const wrist = reach.sub(mid);
  arm.quaternion.setFromUnitVectors(downArm,mid.normalize());
  fore.scale.y = wrist.length()/.355;
  fore.quaternion.setFromUnitVectors(downArm,wrist.normalize().applyQuaternion(arm.quaternion.clone().invert()));
}
function lockBite(prey) {
  const hero = p.model;
  bitePoint.copy(takedowns.biteGoal(prey));
  const mouth = new T.Vector3(0,.056,-.138).multiply(hero.head.scale)
    .applyQuaternion(hero.head.quaternion);
  // Aim the entire upper torso at the neck. Moving the head alone makes
  // short and ground-level victims stretch the attacker's neck unnaturally.
  const rest = new T.Vector3(0,.725,0).add(mouth);
  const aim = hero.body.worldToLocal(bitePoint.clone()).sub(hero.spine.position);
  if(aim.lengthSq()>.001){
    const current=rest.clone().applyQuaternion(hero.spine.quaternion).normalize();
    const axis=aim.clone().normalize();
    hero.spine.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(current,axis));
    const shift=axis.multiplyScalar(clamp(aim.length()-rest.length(),-.38,.38))
      .multiply(hero.body.scale).applyQuaternion(hero.body.quaternion);
    const world=shift.clone().applyQuaternion(hero.root.quaternion);
    if(blocked(p.x+world.x,p.z+world.z,.25,.4)){shift.x=shift.z=0;}
    hero.body.position.add(shift);
  }
  hero.head.position.copy(hero.spine.worldToLocal(bitePoint.clone())).sub(mouth);
  for(let i=0;i<2;i++){
    const goal=takedowns.wristGoals(prey,i) || (i ? prey.head.localToWorld(new T.Vector3(.09,.17,-.06))
      : prey.spine.localToWorld(new T.Vector3(.11,.49,-.20)));
    reachBiteArm(hero,goal,i);
  }
  // Front-on victims grab the coat instead of waving at empty air.
  if(fight?.takedown?.kind==="front"){
    for(let i=0;i<2;i++)reachBiteArm(prey,hero.spine.localToWorld(new T.Vector3(i?-.22:.22,.48,-.16)),i);
  }
}
function pose(a, dt) {
  if (a === p) a.model.root.scale.y = 1;
  if (a === p || a.model.reached)
    for (let [arm, h] of a.model.arms) {
      h.position.y = -0.34;
      for (let m of arm.children)
        if (m.isMesh && m.userData.initial) {
          m.scale.y = m.userData.initial;
          m.position.y = -0.15;
        }
      h.scale.setScalar(1);
    }

  a.model.reached=false;
  if (a.dead && (a===dragging || elapsed - a.fallTime >= 0.46)) {
    bodyPose(a);
    return;
  }
  const rig = a.model,
    { root, body, spine, legs, arms, head } = rig;
  const hero = a === p,
    held = a === victim,
    clutch = hero && victim,
    leaping = hero && leap;
  const g = a.speed || 0,
    down = a.dead || a.dazed > 0,
    leaving = a.state === "Leaving",
    flee = a.state === "Fleeing" && !held && !down;
  const load = a.load || 0,
    air = a.air || 0,
    land = a.land || 0;
  let c = hero ? clamp((a.low || 0) * (1 - air) + load + land * 0.64) : a.previewLow || 0;
  if (clutch) c = 0;
  const paired = held || clutch, weak = paired ? clamp((progress-.38)/.58) : 0;
  const strain = paired ? fight.lean*(1-weak) : 0;
  const swallow = paired && feeding ? sin(progress*45) : 0;
  const facing = a.dir;
  root.position.set(a.x, 0.055 + (a.jump || 0), a.z);
  root.rotation.set(0, -facing, 0);
  // One half-turn per footfall. A complete stance travels exactly as far
  // backwards in model space as the walker advances down a straight street.
  const run = clamp((g - 1.9) / 3.6),
    weight = clamp(g / .13),
    step = (.16 + .54 * clamp(g / 1.5) + .68 * run) * (1 - .36 * c),
    contact = Math.min(1 - .45 * run, .64 / step);
  rig.phase += dt * g * PI / (step * body.scale.x);
  const beat = rig.phase / PI,
    stride = cos(rig.phase) * weight * (1 - .16 * c),
    ordinary = !paired && !down && !a.sitting && !leaving && !(hero && (leap || dragging)),
    turn = ordinary ? -(.105 + .08 * run) * stride * (1 - .65 * c) : 0;
  const flinch = paired ? (1-weak)*sin(elapsed*12) : 0;
  const sinking = down ? clamp((elapsed - (a.fallTime ?? elapsed)) / 0.46) : 0;
  const rise = leaving ? clamp(1 - (elapsed - a.risingAt) / 0.88) : 0;
  let fall = Math.max(sinking, rise);
  // Settle onto the leading leg when walking, compress at mid-stance
  // when running. Account for the extra sole depth on platforms and heels.
  const support = cos(rig.phase - contact * PI / 2);
  const dip = weight * ((1 - run) * .076 * (1 - support ** 2) + run * (.05 + .05 * support ** 2));
  const height = body.scale.y;
  const bob = height * (rig.sole - .07 - .018 - dip * (1 - .72 * c));
  body.position.set(0, -0.36 * c - 0.07 * load - 0.03 * land + bob, 0);
  body.rotation.set(0, 0, 0);
  if (fall) {
    body.rotation.x = -1.57 * fall;
    body.position.y = 0.205 * fall;
    body.position.z = 0.62 * fall;
  }
  const sway = leaving ? 0.14 * sin(elapsed * 4 + a.i) : 0;
  spine.rotation.set(
    -1.08 * c -
      0.045 * g * (1 - c) -
      0.68 * air -
      (clutch ? 0.19 + 0.036 * flinch : 0) -
      (a.phone ? 0.18 : 0) -
      (leaving ? 0.28 : 0),
    turn,
    sway + (held ? 0.09 * flinch : ordinary ? -.045 * support * weight : 0),
  );
  head.rotation.set(
    0.79 * c + 0.38 * air - (a.phone ? 0.44 : 0) - (clutch ? 0.39 : 0),
    (a.look || 0) - turn * .84,
    clutch ? -0.25 : held ? 0.17 : ordinary ? .032 * support * weight : 0,
  );
  if (ordinary && !g && !a.phone && !a.stretch) {
    rig.breath += dt * (hero ? 1.32 : 1.65);
    const lift = .015 * sin(rig.breath);
    spine.rotation.x += lift;
    head.rotation.x -= .68 * lift;
  }
  head.position.set(0,.725,0);
  if (paired) {
    body.position.y = -.31*weak - .04 + (clutch ? .014*swallow : 0);
    body.position.x = strain*(held ? .09 : -.035);
    if (held) {
      spine.rotation.set(.035*flinch,.32*strain+.08*flinch,-.14*strain);
      head.rotation.set(.28-.83*weak,-.35,-.51);
    } else {
      body.position.z = .49-dist(p,victim);
      body.position.y += 1.47*(victim.model.body.scale.y-body.scale.y);
      spine.rotation.set(-.29-.038*swallow,.08*strain,.08*strain);
      head.rotation.set(.48+.10*swallow,-.55,-.23);
    }
  }
  if (fall) {
    spine.rotation.x = 0;
    head.rotation.x = 0;
  }
  swingLocs(rig, g, air);
  for (let i = 0; i < rig.tails.length; i++) {
    const sweep = ordinary ? weight * (.18 + .43 * run) : air * .7;
    const hang = ordinary ? -.3 - .65 * c - spine.rotation.x : -.2;
    rig.tails[i].rotation.x = hang - sweep * (.8 + (i ? 1 : -1) * .23 * sin(rig.phase - .45));
  }
  legs.forEach(([leg, knee, foot], i) => {
    const s = i ? 1 : -1, t = (beat + 1 - i) % 2;
    const u = clamp((t - contact) / (2 - contact));
    const swing = sin(PI * u) * weight;
    const roll = ordinary ? -swing * (.11 + .44 * run + .24 * cos(PI * u)) : 0;
    // Recover through the air, keeping the knee bent while the toe clears.
    const travel = t < contact ? t / contact : 1 - u * u * (3 - 2 * u);
    let dz = (.5 - travel) * step * contact * weight;
    let dy = .9 - rig.sole + body.position.y / height - swing * (.126 + .19 * run - .05 * c);
    if (held) {
      dz = .25*s*flinch;
      dy -= .2*Math.max(0,s*flinch);
    } else if (clutch) dz = s*(.21+.08*strain);
    // The thigh and shin measure .43 and .40. The thigh's outward
    // rotation shortens its projection in the plane of the knee.
    const spread = .105 * c, thigh = .43 * cos(spread), shin = .4;
    const reach = Math.max(.04, hypot(dz, dy));
    const hip = Math.acos(clamp((thigh ** 2 + reach ** 2 - shin ** 2) / (2 * thigh * reach), -1, 1));
    let bend = Math.acos(clamp((reach ** 2 - thigh ** 2 - shin ** 2) / (2 * thigh * shin), -1, 1));
    let pitch = atan2(dz, dy) + hip;
    if (fall) {
      pitch = 0.14 * s * fall;
      bend = 0.16 * fall;
    }
    if (air) {
      pitch += air * (i ? 1.02 : -0.48);
      bend += air * (i ? 1.28 : 0.44);
    }
    leg.rotation.set(pitch, 0, s * spread);
    // Undo the thigh splay before bending the knee. That keeps the shin
    // directly above the foot instead of pushing it sideways as it bends.
    knee.rotation.set(-bend, 0, -s * spread, "ZXY");
    foot.rotation.x = -pitch + bend + roll;
    let [arm, elbow] = arms[i];
    let upper = -(.39 + .39 * run) * s * stride + .12 - .22 * run,
      lower = .21 + .86 * run + .12 * weight * (1 - s * sin(rig.phase)),
      out = 0.12;
    if (c > 0) {
      upper += (0.98 - 0.36 * s * stride - upper) * c;
      lower += (.82 + .17 * s * stride - lower) * c;
      out += 0.24 * c;
    }
    if (air) {
      upper += (2.08 - upper) * air;
      lower = 0.19;
      out = 0.32;
    }
    if (clutch) {
      upper = i ? 1.65 : 1.12;
      lower = i ? 0.72 : 1.11;
      out = -0.24;
    } else if (held) {
      upper = (1.08 + .37*s*flinch + .31*strain)*(1-weak);
      lower = (1.98-.36*flinch)*(1-weak);
      out = .21+.16*flinch;
    } else if (fall) {
      upper = 0.06;
      lower = 0.13;
      out = 0.28;
    } else if (leaving) {
      upper = 0.35 + 0.22 * s * stride;
      lower = i ? 1.48 : 0.35;
      out = 0.34;
    } else if (flee) {
      upper += 0.47;
      lower = 1.06;
      out = 0.31;
    } else if ((a.phone || a.smoke) && i) {
      upper = a.smoke ? 1.02 : 0.86;
      lower = a.smoke ? 2.02 : 1.76;
    } else if (a.stretch) {
      upper = 2.7;
      lower = 0.5;
      out = 0.3;
    } else if (a.gesture && i) {
      upper = 0.62;
      lower = 1.32;
      out = 0.3;
    } else if (a.state === "Searching") {
      upper += 0.46;
      lower = 0.91;
    } else if (a.state === "Uneasy") {
      upper += 0.21;
      lower = 0.74;
    }
    arm.rotation.set(upper, 0, s * out);
    elbow.rotation.set(lower, 0, held ? -s*.72*(1-weak) : 0);
    if (a.sitting) {
      const k = a.sitting;
      leg.rotation.set(1.42 * k, 0, s * 0.06);
      knee.rotation.x = -1.42 * k;
      foot.rotation.x = 0;
      arm.rotation.set(0.5, 0, s * 0.1);
      elbow.rotation.x = 0.75;
    }
  });
  if (rig.hem) {
    // Swing longer skirts and coats around the waist as a knee comes up.
    const hem = rig.hem, rest = hem.userData.rest;
    const lead = Math.max(legs[0][0].rotation.x, legs[1][0].rotation.x);
    const lift = ordinary ? clamp(lead - .28, 0, .94) : 0;
    const tilt = ordinary ? lift * .33 - spine.rotation.x * .89 : 0;
    hem.rotation.x = tilt;
    hem.position.y = rest.y * cos(tilt) + lift * .044;
    hem.position.z = rest.z + (rest.y - .04) * sin(tilt);
    hem.scale.z = rest.depth * (1 + lift * .47);
  }
  if (paired) takedowns.pairedPose(a,rig);
  else takedowns.exitPose(a,rig);
  if (held) lockBite(rig);
  if (a.sitting) {
    body.position.y = -0.4 * a.sitting;
    spine.rotation.x = 0.05;
  }
}
// Batch animated parts by shape. Keep the rig for posing and attachments.
// People share the street's lamps, fog and dither so they belong to the scene.
const clothMaterial = new T.ShaderMaterial({
  uniforms: {
    heroFade: {value:0},
    lightsXZ: { value: nearLamps },
    moonlight,
    haze,
    mist: { value: S.fog },
    inside: { value: 0 },
    pavement: { value: null },
    chest: { value: null },
    field: { value: new T.Vector4() },
    baked: { value: 0 },
    dusk: { value: 0 },
    wood: { value: 0 },
    glades: { value: Array.from({ length: 4 }, () => new T.Vector3()) },
  },
  vertexShader: `
uniform vec2 moonlight,lightsXZ[10];uniform float mist,inside,baked,dusk,heroFade;uniform float wood;uniform vec3 glades[4];uniform vec4 field;uniform sampler2D pavement,chest;varying vec3 C;varying float F,fade;
void main(){
mat3 m=mat3(instanceMatrix);
vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
vec4 w=instanceMatrix*vec4(position,1.);vec3 v=cameraPosition-w.xyz;float d=length(v);v/=d;
// A negative green channel tags the player in the shared NPC batch.
vec3 tint=instanceColor;
fade=tint.g<0.?heroFade:0.;
if(tint.g<0.)tint.g=-1.-tint.g;
vec3 base=pow(tint,vec3(.4545));
float bright=step(.9,max(base.r,base.g));
float form=.77+.21*n.y+.1*n.x+.1*dot(n,v);
vec3 warm=vec3(0.);float toward=0.,total=.0001;
for(int i=0;i<10;i++){
vec3 l=vec3(lightsXZ[i].x,4.6,lightsXZ[i].y)-w.xyz;
float a=exp(-dot(l.xz,l.xz)*.05),b=.16+.84*max(0.,dot(normalize(l),n));
toward+=a*b;total+=a;}
warm=vec3(1.,.66,.38)*toward;
if(baked>.5){
vec2 at=(w.xz-field.xy)*field.zw;
vec4 low=texture2D(pavement,at),high=texture2D(chest,at);
warm=mix(low.rgb,high.rgb,smoothstep(.2,1.25,w.y))*1.5*vec3(1.,1.12,1.3)*toward/total;
// Cool moonlight along the edges keeps faces and dark skin readable in shadow.
form=form*mix(.8,1.,low.a)+.02;
warm+=vec3(.05,.085,.115)*(1.-inside)*(.35+.65*n.y+.9*pow(1.-abs(dot(n,v)),2.));
}
warm+=dusk*(1.-inside)*vec3(.34,.25,.31)*(.6+.4*n.y);
warm=mix(warm*.62,vec3(1.,.72,.45)*(.05+.21*max(0.,dot(n,normalize(vec3(.35,.9,.55))))),inside);
C=base*mix(form,1.,bright*.6)+(base+.035)*warm;
if(wood>.5){
float moon=0.;
for(int i=0;i<4;i++)moon=max(moon,1.-smoothstep(glades[i].z*.62,glades[i].z*1.04,distance(w.xz,glades[i].xy)));
C=base*form*(vec3(.5,.6,.7)+vec3(.42,.55,.6)*moon*(.5+.5*n.y))+(base+.05)*vec3(.3,.42,.5)*pow(1.-abs(dot(n,v)),2.)*(.5+.6*moon)+base*bright*.5;}
// Keep the silhouette and the saturated red of blood on clothing.
if(base.r<base.g*2. || base.r<.45)C*=1.-moonlight.x*vec3(.46,.26,.06);
F=(1.-exp(-pow(d*(mist+moonlight.y),1.72)))*.62*(1.-inside);
gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `
varying vec3 C;varying float F,fade;uniform float dusk;uniform vec2 moonlight;uniform vec4 haze;
void main(){
if(fade>0. && fract(dot(floor(gl_FragCoord.xy),vec2(.3125,.1875)))<fade)discard;
vec3 c=mix(C,mix(mix(vec3(.4,.49,.48)-moonlight.x*vec3(1.,1.,.36),vec3(.56,.45,.5),dusk),haze.rgb*.8,haze.a),F);
vec2 q=mod(gl_FragCoord.xy-.5,2.);
float t=mod(q.x+q.y,2.)*.5+q.y*.25;
gl_FragColor=vec4(floor(c*27.+t)/27.,1.);}`,
});
// Anything else built from shared parts: work benches and the cab.
const extraGroups = [];
const batches = {};
for (let [name, geometry] of Object.entries(shapes)) {
  // A person has at most one drape and two hands. Keep these small
  // batches cheap to upload even when one person is on screen.
  const capacity = name === "drape" ? 96 : name === "palm" ? 192 : 1400;
  const cloth = new T.InstancedMesh(geometry, clothMaterial, capacity),
    rim = new T.InstancedMesh(geometry, outline, 24);
  cloth.setColorAt(0, new T.Color());
  cloth.instanceColor.setUsage(T.DynamicDrawUsage);
  for (let batch of [cloth, rim]) {
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled = false;
    batch.count = 0;
    scene.add(batch);
  }
  batches[name] = { cloth, rim };
}
let drawingHero=false;
const dulled=new T.Color();
function addPart(o) {
  const kind = o.userData.part;
  if (!kind) return;
  const isRim = o.material === outline,
    batch = batches[kind][isRim ? "rim" : "cloth"];
  if (drawingHero && isRim) return;
  if (batch.count >= batch.instanceMatrix.count) return;
  batch.setMatrixAt(batch.count, o.matrixWorld);
  if (!isRim) batch.setColorAt(batch.count, o.userData.tone < 1 ? dulled.copy(o.material.color).multiplyScalar(o.userData.tone) : o.material.color);
  if (drawingHero) batch.instanceColor.array[batch.count*3+1]=-1-o.material.color.g;
  batch.count++;
}
const viewVolume=new T.Frustum(), viewMatrix=new T.Matrix4(), actorBounds=new T.Sphere();
function renderNight() {
  const insideHouse=refuge.inside;
  const night = nightStreet();
  quayWeather.draw();
  moonlight.value.set(night ? NIGHT.darkness : 0, night ? 1 / NIGHT.fogDistance - S.fog : 0);
  firstUse.draw();
  sights.draw();
  cam.updateMatrixWorld();
  viewVolume.setFromProjectionMatrix(viewMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  if(city.visible)for(const tile of fineTiles)tile.visible=tile.geometry.boundingBox.distanceToPoint(cam.position)<26;
  if (city.visible) {
    chooseLamps();
    lightField.keep();
    lightField.night(night, lifeTime);
  }
  street.uniforms.baked.value = clothMaterial.uniforms.baked.value = lightField.outdoors() ? 1 : 0;
  if(!insideHouse){swingLids();drawLife();if(hunter)pointBeam(hunter)}
  for (let k in batches) batches[k].cloth.count = batches[k].rim.count = 0;
  for (let a of castOverride || [p, ...people, insideHouse?refuge.guard:hunter]) {
    if (!a || !a.model.root.visible) continue;
    if(!castOverride && a!==p){
      actorBounds.center.copy(a.model.root.position);
      actorBounds.center.y+=1;
      actorBounds.radius=2.1;
      if(!viewVolume.intersectsSphere(actorBounds) || dist(a,p)>45)continue;
    }
    a.model.root.updateMatrixWorld(true);
    drawingHero=a===p && clothMaterial.uniforms.heroFade.value>0;
    a.model.body.traverse(addPart);
    drawingHero=false;
  }
  for (const g of extraGroups) {
    if(insideHouse && !evolution.isSwarm(g))continue;
    if (!g.visible) continue;
    g.updateMatrixWorld(true);
    g.traverse(addPart);
  }
  for (let k in batches) {
    const { cloth, rim } = batches[k];
    cloth.visible = cloth.count > 0;
    rim.visible = rim.count > 0;
    if(cloth.count){
      cloth.instanceMatrix.clearUpdateRanges();cloth.instanceMatrix.addUpdateRange(0,cloth.count*16);
      cloth.instanceColor.clearUpdateRanges();cloth.instanceColor.addUpdateRange(0,cloth.count*3);
      cloth.instanceMatrix.needsUpdate=cloth.instanceColor.needsUpdate=true;
    }
    if(rim.count)rim.instanceMatrix.needsUpdate=true;
  }
  clothMaterial.uniforms.inside.value =
    insideHouse || creating || (typeof indoors === "function" && indoors())
      ? 1
      : typeof bench !== "undefined" && bench
        ? 0.55
        : 0;
  const sky = scene.background;
  if (night) scene.background = coldSky;
  renderer.render(insideHouse?refuge.stage:scene, cam);
  clothMaterial.uniforms.heroFade.value=0;
  scene.background = sky;
}

const nightSky = scene.background?.clone?.();
function duskLight(k) {
  street.uniforms.dusk.value = clothMaterial.uniforms.dusk.value = k;
  if (nightSky) scene.background.copy(nightSky).lerp(new T.Color(0xa06a72), k * 0.75);
}
