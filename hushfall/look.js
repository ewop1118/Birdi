// The player's appearance: every option, and the builders that model it.
// world.js calls these from person(). creator.js provides the screen.
const mixColor = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t).getHex();
const dim = (c, k) => new T.Color(c).multiplyScalar(k).getHex();

// Each palette runs from root to tip.
const hairColors = [
  ["Auburn tips", [0x1c1416, 0x33201d, 0x5f3324, 0x82472d, 0x99583a]],
  ["Black", [0x141216, 0x1a171b, 0x1f1b20, 0x242025, 0x2a252a]],
  ["Dark brown", [0x21161a, 0x2b1d1c, 0x35241f, 0x3f2b24, 0x493228]],
  ["Brown", [0x35231c, 0x452e23, 0x56392a, 0x654432, 0x734f3a]],
  ["Copper", [0x4d2619, 0x6b341f, 0x8a4526, 0xa4552e, 0xb96538]],
  ["Honey tips", [0x1e1615, 0x3b271b, 0x79502c, 0xad7a40, 0xcf9d5a]],
  ["Blonde", [0x7a5c34, 0x957343, 0xad8a55, 0xc4a169, 0xd6b67f]],
  ["Platinum", [0x8d877d, 0xb1aa9d, 0xcbc4b6, 0xddd7c9, 0xe8e3d7]],
  ["Silver", [0x4d4c50, 0x6a696c, 0x87868a, 0xa09fa2, 0xb5b4b6]],
  ["Burgundy", [0x1d1016, 0x3c141f, 0x5b1b2a, 0x742435, 0x883041]],
  ["Blue tips", [0x14141c, 0x1a2036, 0x223764, 0x2c5191, 0x3c6db4]],
  ["Violet tips", [0x17131c, 0x2a1d3b, 0x46305f, 0x614584, 0x7a5aa3]],
];
const skinTones = [
  0x2f1c17, 0x3f261d, 0x4e2f23, 0x5e3829, 0x6e4330, 0x7f4e37, 0x8f5b40, 0xa06a4b,
  0xb27a58, 0xc29074, 0xd2a182, 0xdfb294, 0xe9c4aa, 0x59362f, 0x8a6147, 0xc49a6c,
];
const eyeColors = [
  ["Dark brown", 0x20130f], ["Brown", 0x4b2c1a], ["Hazel", 0x7a5a2b],
  ["Amber", 0xa86d24], ["Green", 0x3f7048], ["Blue", 0x3b6a96], ["Grey", 0x77838c],
];
const cloths = [
  0xe1c99c, 0x6b5f59, 0x23262c, 0xb9b6ae, 0x6d2f33, 0x2f4a63, 0x38553f, 0x8a6334,
  0x4d3a63, 0x9a4f32,
];
const coatColors = {
  Midnight: 0x101925, Oxblood: 0x2f1118, Forest: 0x12261e, Charcoal: 0x202226,
  Plum: 0x241530, Umber: 0x2a1d15,
};
const bodyTypes = [
  // Height, build, shoulders, waist, hips
  ["Athletic", [1.02, 0.98, 1.04, 0.9, 0.92]],
  ["Slim", [1.03, 0.92, 0.95, 0.85, 0.89]],
  ["Broad", [1.06, 1.06, 1.14, 1.04, 0.97]],
  ["Curvy", [0.98, 0.98, 0.91, 0.86, 1.1]],
  ["Petite", [0.93, 0.92, 0.9, 0.84, 0.97]],
  ["Heavy", [1.0, 1.12, 1.05, 1.2, 1.14]],
];
// Width, thickness, tilt, height, gap from the center, then extras.
const browTypes = [
  ["Natural", { w: 0.058, h: 0.014, tilt: -0.08 }],
  ["Thick", { w: 0.064, h: 0.021, tilt: -0.1 }],
  ["Straight", { w: 0.064, h: 0.013, tilt: 0 }],
  ["Arched", { w: 0.06, h: 0.012, tilt: -0.1, arch: 1 }],
  ["Thin", { w: 0.056, h: 0.007, tilt: -0.14 }],
  ["Bushy", { w: 0.07, h: 0.026, tilt: -0.02 }],
  ["Angled", { w: 0.062, h: 0.016, tilt: -0.34 }],
  ["Soft", { w: 0.056, h: 0.013, tilt: 0.2 }],
  ["Slit", { w: 0.062, h: 0.017, tilt: -0.1, slit: 1 }],
  ["Joined", { w: 0.066, h: 0.017, tilt: -0.04, join: 1 }],
];
const eyeTypes = [
  ["Almond", { w: 0.044, h: 0.022, tilt: -0.1, iris: 0.02 }],
  ["Round", { w: 0.04, h: 0.031, tilt: 0, iris: 0.023 }],
  ["Narrow", { w: 0.046, h: 0.014, tilt: -0.04, iris: 0.019 }],
  ["Wide", { w: 0.05, h: 0.03, tilt: -0.05, iris: 0.023 }],
  ["Hooded", { w: 0.045, h: 0.025, tilt: 0, iris: 0.021, lid: 0.42 }],
  ["Sleepy", { w: 0.047, h: 0.028, tilt: 0.08, iris: 0.022, lid: 0.55 }],
  ["Upturned", { w: 0.046, h: 0.021, tilt: -0.32, iris: 0.02 }],
  ["Downturned", { w: 0.046, h: 0.023, tilt: 0.28, iris: 0.021 }],
  ["Monolid", { w: 0.049, h: 0.016, tilt: -0.14, iris: 0.02, lid: 0.18 }],
  ["Lashes", { w: 0.046, h: 0.026, tilt: -0.14, iris: 0.022, lash: 1 }],
];
// Bridge width, bridge length, how far it stands out, tip width, tip height,
// nostril width, tip drop.
const noseTypes = [
  ["Medium", [0.026, 0.066, 0.03, 0.043, 0.03, 0.068, 0]],
  ["Broad", [0.031, 0.062, 0.028, 0.054, 0.034, 0.09, 0]],
  ["Narrow", [0.02, 0.07, 0.032, 0.032, 0.026, 0.05, 0]],
  ["Button", [0.022, 0.046, 0.022, 0.042, 0.032, 0.06, 0.013]],
  ["Long", [0.025, 0.084, 0.034, 0.04, 0.03, 0.062, -0.011]],
  ["Hooked", [0.028, 0.076, 0.042, 0.038, 0.033, 0.062, -0.012]],
  ["Flat", [0.027, 0.054, 0.015, 0.052, 0.029, 0.084, 0]],
  ["Strong", [0.035, 0.074, 0.038, 0.05, 0.036, 0.076, -0.004]],
  ["Upturned", [0.022, 0.056, 0.028, 0.036, 0.028, 0.056, 0.017]],
  ["Wide bridge", [0.041, 0.068, 0.024, 0.05, 0.032, 0.08, 0]],
];
const mouthTypes = [
  ["Full", [0.078, 0.018, 0.022, 0]],
  ["Medium", [0.074, 0.012, 0.015, 0]],
  ["Thin", [0.07, 0.006, 0.008, 0]],
  ["Wide", [0.094, 0.012, 0.016, 0]],
  ["Small", [0.054, 0.015, 0.018, 0]],
  ["Smirk", [0.076, 0.011, 0.014, 0.16]],
];
const hairTypes = [
  "Neck locs", "Short locs", "Long locs", "Loc bun", "Two-strand twists",
  "Box braids", "Knotless braids", "Cornrows", "Patterned cornrows",
  "Braided ponytail", "Bantu knots", "Short afro", "Afro", "Big afro",
  "Afro puffs", "High puff", "Twist out", "Curly mohawk", "High top fade",
  "Low fade", "Taper fade", "360 waves", "Silk press", "Curly bob",
  "Buzz cut", "Short sweep", "Side part", "Long straight", "Long waves",
  "Ponytail", "Top bun", "Bald", "Fulani crown", "Coil hawk with cuffs",
];
const beardTypes = ["None", "Stubble", "Mustache", "Goatee", "Faded beard", "Full beard", "Long beard"];
const headwear = ["None", "Durag", "Bonnet", "Headwrap", "Beanie", "Cap"];
const extraTypes = ["None", "Round glasses", "Square glasses", "Shades", "Earrings", "Nose ring", "Cheek scar", "Brow scar", "Wired earbuds"];
const outfits = ["Waistcoat", "Crewneck", "T-shirt", "Hoodie", "Denim jacket", "Puffer", "Long coat", "Sweater and skirt", "Varsity jacket", "Double-breasted pea coat"];

const lookSlot = "hushfall.look.1";
const defaultLook = {
  body: 0, skin: 5, hair: 0, hairColor: 0, brow: 1, eye: 0, eyeColor: 0,
  nose: 1, mouth: 0, beard: 0, wear: 0, extra: 0, outfit: 0, cloth: 0, coat: 0,
};
const lookSizes = {
  body: bodyTypes.length, skin: skinTones.length, hair: hairTypes.length,
  hairColor: hairColors.length, brow: browTypes.length, eye: eyeTypes.length,
  eyeColor: eyeColors.length, nose: noseTypes.length, mouth: mouthTypes.length,
  beard: beardTypes.length, wear: headwear.length, extra: extraTypes.length,
  outfit: outfits.length, cloth: cloths.length, coat: Object.keys(coatColors).length,
};
function cleanLook(o) {
  const out = { ...defaultLook };
  for (const k in out)
    if (Number.isInteger(o?.[k]) && o[k] >= 0 && o[k] < lookSizes[k]) out[k] = o[k];
  return out;
}
let look = { ...defaultLook };
try {
  look = cleanLook(JSON.parse(localStorage.getItem(lookSlot)));
} catch (e) {
  // Private browsing. The default look still works.
}
function saveLook() {
  if (chapterReplay) return;
  try {
    localStorage.setItem(lookSlot, JSON.stringify(look));
  } catch (e) {
    // Kept for this visit only.
  }
}
// After the bite the same skin turns ashen instead of changing to someone else's.
const bittenSkin = (c) => mixColor(c, 0xa7a0b2, 0.34);

function buildFace(head, part, L, skin, brow, hero) {
  const put = (kind, x, y, z, w, h, d, c, turn = 0) => {
    const m = part(head, kind, x, y, z, w, h, d, c, true);
    m.rotation.z = turn;
    return m;
  };
  const E = eyeTypes[L.eye][1],
    B = browTypes[L.brow][1],
    [bw, bl, out, tw, th, nw, drop] = noseTypes[L.nose][1],
    [mw, up, low, smirk] = mouthTypes[L.mouth][1];
  for (const s of [-1, 1]) {
    put("ball", 0.119 * s, 0.15, 0.006, 0.035, 0.072, 0.052, dim(skin, 0.9));
    const ex = 0.05 * s,
      tilt = -E.tilt * s;
    put("block", ex, 0.176, -0.1255, E.w + 0.01, E.h + 0.01, 0.018, dim(skin, 0.62), tilt);
    put("block", ex, 0.176, -0.128, E.w, E.h, 0.02, hero ? 0xffc9bb : 0xeee6da, tilt);
    put("block", ex, 0.176, -0.1305, E.iris, Math.min(E.h, E.iris + 0.004), 0.02, hero ? 0xff2a22 : eyeColors[L.eyeColor][1]);
    if (!hero) put("block", ex, 0.176, -0.1318, E.iris * 0.5, Math.min(E.h, E.iris * 0.55), 0.02, 0x0e0a0c);
    if (E.lid)
      put("block", ex, 0.176 + E.h * (0.5 - E.lid / 2) + 0.003, -0.133, E.w + 0.008, E.h * E.lid + 0.006, 0.02, dim(skin, 0.88), tilt);
    if (E.lash) {
      put("block", ex, 0.176 + E.h * 0.5 + 0.002, -0.134, E.w + 0.012, 0.007, 0.022, 0x120d10, tilt);
      put("block", ex + s * (E.w * 0.5 + 0.007), 0.176 + E.h * 0.62, -0.131, 0.012, 0.007, 0.018, 0x120d10, s * 0.7);
    }
    const by = 0.176 + Math.max(0.029, E.h * 0.5 + 0.017),
      bx = 0.053 * s,
      bt = -B.tilt * s;
    if (B.arch) {
      put("block", bx - s * 0.013, by + 0.003, -0.127, B.w * 0.6, B.h, 0.021, brow, s * 0.3);
      put("block", bx + s * 0.02, by + 0.004, -0.124, B.w * 0.5, B.h * 0.85, 0.021, brow, -s * 0.42);
    } else if (B.slit && s > 0) {
      put("block", bx - 0.012, by, -0.127, B.w * 0.56, B.h, 0.021, brow, bt);
      put("block", bx + 0.026, by + 0.003, -0.122, B.w * 0.2, B.h, 0.021, brow, bt);
    } else put("block", bx, by, -0.127, B.w, B.h, 0.021, brow, bt);
    if (B.join && s > 0) put("block", 0, by - 0.002, -0.129, 0.05, B.h * 0.7, 0.018, mixColor(brow, skin, 0.25));
    // Nostrils
    put("ball", s * (nw * 0.5 - 0.013), 0.106 + drop * 0.5, -0.127, 0.03, th * 0.74, 0.026 + out * 0.4, dim(skin, 0.91));
  }
  const bridge = put("block", 0, 0.112 + bl * 0.5, -0.124 - out * 0.3, bw, bl, 0.018 + out * 0.6, dim(skin, 0.93));
  bridge.rotation.x = 0.22;
  put("ball", 0, 0.111 + drop, -0.13 - out * 0.5, tw * 1.12, th, 0.026 + out * 0.62, dim(skin, 0.97));
  if (L.nose === 5) put("ball", 0, 0.146, -0.134, bw * 1.1, 0.034, 0.034, dim(skin, 0.95));
  const lip = mixColor(skin, 0x93404a, hero ? 0.22 : 0.3);
  for (const s of [-1, 1])
    put("ball", s * mw * 0.2, 0.0645 + up * 0.38 + s * smirk * 0.012, -0.118, mw * 0.6, up * 1.25, 0.034, dim(lip, 0.82), smirk - s * 0.12);
  put("ball", 0, 0.0645 - low * 0.42, -0.118, mw * 0.8, low * 1.45, 0.037, lip, smirk);
  put("block", 0, 0.065, -0.1265, mw * 0.92, 0.0045, 0.02, dim(skin, 0.36), smirk);
  if (hero)
    for (const s of [-1, 1]) put("block", s * 0.021, 0.056, -0.138, 0.008, 0.018, 0.008, 0xf3eee6);
}

// Hanging strands. Each hangs from a hinge so swingLocs() can move it.
// rows: [how many, spread, root height, end height, half-width of the face gap]
function hangStrands(head, part, tones, rows, o = {}) {
  const hinges = [],
    up = new T.Vector3(0, 1, 0);
  let roll = 41;
  const vary = (n) => ((roll = (roll * 16807) % 2147483647) / 2147483647 - 0.5) * n;
  const thickness = o.thick || 0.037;
  function strand(parent, a, b, thick, c, k = 0) {
    const along = b.clone().sub(a),
      len = along.length();
    if (o.kind === "braid" || o.kind === "twist") {
      // Plaits read as beads of hair, twists as offset pairs.
      const n = Math.max(1, Math.round(len / (thick * (o.kind === "braid" ? 1.2 : 0.98))));
      for (let i = 0; i < n; i++) {
        const q = a.clone().lerp(b, (i + 0.5) / n),
          off = (i + k) % 2 ? 1 : -1;
        const wide = o.kind === "twist" ? 0.2 : 0.09;
        part(parent, "ball", q.x + off * thick * wide, q.y, q.z + off * thick * wide * 0.6, thick * 1.08, (len / n) * 1.5, thick * 1.02, i % 2 ? c : dim(c, 0.84), true);
      }
      return;
    }
    const m = part(parent, "limb", (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, thick * (o.flat || 1), len * 1.14, thick, c, true);
    m.quaternion.setFromUnitVectors(up, along.normalize());
  }
  for (const [count, spread, top, low, open] of rows)
    for (let i = 0; i < count; i++) {
      const turn = open + ((2 * PI - 2 * open) * i) / (count - 1) + vary(o.neat ? 0.03 : 0.12),
        x = sin(turn),
        z = -cos(turn),
        side = Math.sign(x) || 1,
        front = clamp(-z),
        thick = thickness + vary(o.neat ? 0.002 : 0.011),
        at = (r, y) => new T.Vector3(x * r * 1.03, y, z * r * (z < 0 ? 0.88 : 1.04) + 0.012);
      const root = at(0.05, top);
      root.x += side * 0.012;
      const crown = at(0.122 * spread, top - 0.035 + vary(0.012)),
        bend = at(0.163 * spread * (o.hug || 1) + vary(0.014), 0.232 + vary(0.018));
      strand(head, root, crown, thick, tones[0]);
      strand(head, crown, bend, thick, tones[1]);
      const hinge = new T.Group();
      hinge.position.copy(bend);
      hinge.userData.lag = i * 0.7 + spread;
      hinge.userData.stiff = o.stiff || 1;
      head.add(hinge);
      hinges.push(hinge);
      let from = new T.Vector3();
      const length = bend.y - low + 0.045 * front + vary(o.neat ? 0.025 : 0.11),
        steps = o.steps || 4;
      for (let k = 1; k <= steps; k++) {
        const wave = o.wave ? o.wave * sin(k * 2.1 + i) : 0;
        const to = new T.Vector3(
          x * (0.012 * k * (k < 3 ? 1 : 0.55) + wave) + vary(o.neat ? 0.006 : 0.022),
          (-length * k) / steps,
          z * (0.007 * k + wave) + vary(o.neat ? 0.006 : 0.02),
        );
        const tone = Math.min(4, Math.round((k / steps) * 3) + 1 + (!o.neat && vary(1) < -0.2 ? -1 : 0));
        strand(hinge, from, to, thick * (k === steps ? 0.8 : 1), tones[tone], k);
        from = to;
      }
      if (o.bead) part(hinge, "ball", from.x, from.y, from.z, thick * 1.5, thick * 1.3, thick * 1.5, o.bead, true);
    }
  return hinges;
}
function addLocs(head, part, tones = hairColors[0][1]) {
  part(head, "ball", 0, 0.232, 0.026, 0.268, 0.215, 0.285, tones[0]);
  part(head, "ball", 0, 0.15, 0.07, 0.236, 0.27, 0.175, tones[1], true);
  return hangStrands(head, part, tones, [
    [20, 1, 0.326, -0.045, 0.82],
    [16, 0.84, 0.29, -0.085, 1.12],
  ]);
}

function buildHair(head, part, L, skin) {
  const tones = hairColors[L.hairColor][1],
    name = hairTypes[L.hair],
    wear = headwear[L.wear],
    [root, dark, mid, warm, tip] = tones,
    soft = part;
  const put = (kind, x, y, z, w, h, d, c, bare = true) => soft(head, kind, x, y, z, w, h, d, c, bare);
  const cap = (c = root, k = 1) => {
    put("ball", 0, 0.236, 0.026, 0.264 * k, 0.21 * k, 0.283 * k, c, false);
    put("ball", 0, 0.155, 0.072, 0.238 * k, 0.25, 0.168, c);
  };
  // Sides that blend from skin up into hair.
  const fade = (amounts) =>
    amounts.forEach((t, i) =>
      put("ball", 0, 0.158 + i * 0.027, 0.034 - i * 0.003, 0.2535 + i * 0.0035, 0.2, 0.258 + i * 0.006, mixColor(skin, dark, t)),
    );
  const edge = (y = 0.279) => put("block", 0, y, -0.1, 0.158, 0.026, 0.045, root);
  // A point on the scalp. turn 0 faces forward, lift 0 is ear height.
  const scalp = (turn, lift, r = 1) => [
    sin(turn) * cos(lift) * 0.129 * r,
    0.2 + sin(lift) * 0.14 * r,
    -cos(turn) * cos(lift) * 0.14 * r + 0.02,
  ];
  // A cloud of coils over the top, sides and back, clear of the face.
  const cloud = (n, r, size, sy = 1, rise = 0, floor = 0) => {
    for (let i = 0; i < n; i++) {
      const lift = Math.asin(1 - (1.45 * (i + 0.5)) / n),
        turn = i * 2.39996;
      const [x, y, z] = scalp(turn, lift, r);
      if ((z < -0.045 && y < 0.292) || y < floor) continue;
      put("ball", x, y + rise, z + (r - 1) * 0.07, size, size * sy, size, tones[(i * 7) % 5 < 2 ? 2 : (i * 3) % 4 === 0 ? 3 : 1]);
    }
  };
  // A plait lying along a line of points.
  const plait = (points, size) => {
    for (let i = 0; i < points.length; i++)
      put("ball", ...points[i], size, size * 0.8, size * 1.25, i % 2 ? mid : dark);
  };
  const tail = (x, y, z, length, thick, kind = "braid", sway = 1) => {
    const h = new T.Group();
    h.position.set(x, y, z);
    h.userData.lag = x * 9;
    h.userData.stiff = sway;
    head.add(h);
    const n = Math.max(3, Math.round(length / (thick * 0.62)));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        w = thick * (kind === "sleek" ? 1 - 0.45 * t : 1 - 0.38 * t);
      part(h, "ball", kind === "braid" ? (i % 2 ? 1 : -1) * thick * 0.11 : 0, -length * t, 0.02 * sin(t * 3), w, (length / n) * (kind === "sleek" ? 2.9 : 1.9), w, tones[Math.min(4, 1 + Math.round(t * 3))], true);
    }
    return h;
  };

  // Wraps and hats decide how much hair shows.
  if (wear === "Durag" || wear === "Bonnet" || wear === "Headwrap") {
    const c = [0x23262c, 0x5c3a6b, 0xb1552f][["Durag", "Bonnet", "Headwrap"].indexOf(wear)];
    if (wear === "Durag") {
      put("ball", 0, 0.234, 0.024, 0.272, 0.222, 0.294, c, false);
      put("limb", 0, 0.268, 0.014, 0.274, 0.03, 0.297, dim(c, 1.7));
      put("block", 0, 0.2, 0.158, 0.05, 0.035, 0.03, dim(c, 1.7));
      const h = new T.Group();
      h.position.set(0, 0.2, 0.166);
      h.userData.lag = 1;
      head.add(h);
      for (const s of [-1, 1]) part(h, "block", 0.026 * s, -0.105, 0.012, 0.034, 0.2, 0.01, c, true).rotation.z = 0.14 * s;
      return [h];
    }
    if (wear === "Bonnet") {
      put("ball", 0, 0.268, 0.056, 0.335, 0.28, 0.35, c, false);
      put("limb", 0, 0.265, -0.004, 0.278, 0.038, 0.288, dim(c, 0.72)).rotation.x = -0.16;
      return [];
    }
    put("ball", 0, 0.245, 0.03, 0.282, 0.23, 0.3, c, false);
    for (let i = 0; i < 4; i++) put("limb", 0, 0.255 + i * 0.026, 0.018 + i * 0.006, 0.283 - i * 0.018, 0.03, 0.3 - i * 0.018, i % 2 ? dim(c, 0.76) : c).rotation.z = (i % 2 ? 1 : -1) * 0.1;
    for (const [x, y, w] of [[-0.045, 0.375, 0.13], [0.05, 0.38, 0.13], [0, 0.405, 0.12]]) put("ball", x, y, 0.0, w, 0.11, 0.12, x ? c : dim(c, 0.8), false);
    return [];
  }
  let hinges = [];
  const hat = wear === "Beanie" || wear === "Cap";
  const long = ["Neck locs", "Short locs", "Long locs", "Two-strand twists", "Box braids", "Knotless braids", "Long straight", "Long waves", "Silk press", "Braided ponytail", "Ponytail"];
  const style = hat && !long.includes(name) ? (name === "Bald" ? "Bald" : "Taper fade") : name;

  if (style === "Neck locs") hinges = addLocs(head, part, tones);
  else if (style === "Fulani crown") {
    cap(mixColor(root,skin,.16));
    for (let j=-3;j<=3;j++) for(let k=0;k<10;k++) {
      const u=k/9, a=.52+u*2.19, spread=j*.031;
      put("ball",spread,.2+(.148-.006*Math.abs(j))*sin(a),.02-(.145-.005*Math.abs(j))*cos(a),
        .028,.032,.048,tones[(k+j+4)%3]).rotation.x=a;
    }
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++){
        const x=s*(.132-j*.008), z=-.052+j*.087;
        hinges.push(tail(x,.24,z,.28+j*.037,.032,"braid",.86));
        put("limb",x,.206,z,.039,.02,.039,0xdfb25f);
      }
    }
    put("ball",0,.261,-.126,.026,.032,.021,0xf2c477);
  } else if (style === "Coil hawk with cuffs") {
    fade([.12,.33,.54]);
    edge(.263);
    for(let j=0;j<9;j++){
      const a=.62+j*.29;
      for(const s of [-1,0,1]){
        const y=.22+.167*sin(a), z=.02-.149*cos(a);
        put("ball",s*.052,y,z,.091,.097,.081,tones[(j+1)%3],false);
        for(let k=0;k<4;k++)put("ball",s*.055+.027*cos(k*1.57),y+.033*sin(a),z+.026*sin(k*1.57),.039,.05,.041,tones[1+(j+k)%4]);
      }
    }
    for(const s of [-1,1]) for(let j=0;j<3;j++)
      put("limb",s*.118,.25+j*.011,-.042+j*.036,.019,.029,.018,0xd2a053).rotation.z=s*.3;
  } else if (style === "Short locs") {
    cap(root);
    hinges = hangStrands(head, part, tones, [[19, 0.97, 0.33, 0.135, 0.78], [14, 0.84, 0.3, 0.085, 1.15]], { thick: 0.036, steps: 2 });
    for (let i = 0; i < 5; i++) put("limb", (i - 2) * 0.042, 0.315, -0.085, 0.032, 0.075, 0.032, mid).rotation.x = 0.9;
  } else if (style === "Long locs") {
    cap(root);
    hinges = hangStrands(head, part, tones, [[20, 1, 0.326, -0.24, 0.74], [15, 0.86, 0.29, -0.3, 1.15]], { thick: 0.035, steps: 5 });
  } else if (style === "Loc bun") {
    cap(root);
    for (let i = 0; i < 20; i++) {
      const [x, y, z] = scalp((i / 20) * 2 * PI, i % 5 && Math.abs(i - 10) > 7 ? 0.62 : 0.3, 1.03);
      const a = new T.Vector3(x, Math.max(y, z < -0.03 ? 0.285 : 0), z),
        b = new T.Vector3(x * 0.22, 0.35, 0.06 + z * 0.15),
        m = put("limb", (a.x + b.x) / 2, (a.y + b.y) / 2 + 0.012, (a.z + b.z) / 2, 0.03, a.distanceTo(b) * 1.1, 0.03, i % 2 ? dark : mid);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    }
    put("ball", 0, 0.375, 0.062, 0.14, 0.11, 0.14, mid, false);
    for (let i = 0; i < 16; i++) put("ball", cos(i * 1.9) * 0.05, 0.372 + 0.028 * sin(i * 2.7), 0.062 + sin(i * 1.9) * 0.05, 0.05, 0.055, 0.05, tones[2 + (i % 3)], i % 4 !== 0);
  } else if (style === "Two-strand twists") {
    cap(root);
    hinges = hangStrands(head, part, tones, [[17, 0.98, 0.326, 0.055, 0.64], [12, 0.84, 0.29, 0.015, 1.1]], { thick: 0.04, steps: 2, kind: "twist" });
  } else if (style === "Box braids") {
    cap(mixColor(root, skin, 0.14));
    hinges = hangStrands(head, part, tones, [[18, 0.94, 0.326, -0.2, 0.76], [12, 0.82, 0.29, -0.24, 1.2]], { thick: 0.032, steps: 3, kind: "braid", neat: true, bead: warm });
  } else if (style === "Knotless braids") {
    cap(mixColor(root, skin, 0.1));
    hinges = hangStrands(head, part, tones, [[22, 0.88, 0.318, -0.3, 0.8]], { thick: 0.026, steps: 3, kind: "braid", neat: true, hug: 0.95 });
  } else if (style === "Cornrows" || style === "Patterned cornrows" || style === "Braided ponytail") {
    const wavy = style === "Patterned cornrows",
      pony = style === "Braided ponytail";
    cap(mixColor(skin, root, 0.42), 0.985);
    for (let k = -3; k <= 3; k++) {
      const pts = [];
      for (let j = 0; j <= 11; j++) {
        const t = j / 11,
          a = 0.62 + t * (pony ? 1.75 : 2.35),
          gather = pony ? 1 - 0.75 * t : 1 - 0.3 * t * t,
          ring = Math.sqrt(1 - (k * 0.135) ** 2);
        pts.push([
          k * 0.0385 * gather * (1 + 0.12 * sin(a)) + (wavy ? 0.013 * sin(j * 1.25 + k) : 0),
          0.2 + sin(a) * 0.132 * ring + 0.006,
          -cos(a) * 0.146 * ring + 0.022,
        ]);
      }
      plait(pts, 0.031);
      if (!pony) {
        const [x, y, z] = pts.at(-1);
        hinges.push(tail(x, y, z + 0.004, 0.15 + 0.02 * Math.abs(k), 0.027));
      }
    }
    if (pony) {
      put("ball", 0, 0.27, 0.165, 0.075, 0.075, 0.06, dark, false);
      put("limb", 0, 0.262, 0.182, 0.06, 0.026, 0.06, tip);
      hinges.push(tail(0, 0.25, 0.195, 0.5, 0.072, "braid", 0.8));
    }
  } else if (style === "Bantu knots") {
    cap(mixColor(skin, root, 0.45), 0.985);
    for (const [turn, lift] of [[0.62, 0.95], [-0.62, 0.95], [1.55, 0.75], [-1.55, 0.75], [2.5, 0.85], [-2.5, 0.85], [1.9, 0.1], [-1.9, 0.1], [2.75, 0.1], [-2.75, 0.1], [0, 1.5]]) {
      const [x, y, z] = scalp(turn, lift, 1.02),
        n = new T.Vector3(x, y - 0.2, z - 0.02).normalize();
      for (let i = 0; i < 3; i++) put("ball", x + n.x * i * 0.021, y + n.y * i * 0.021, z + n.z * i * 0.021, 0.07 - i * 0.017, 0.05, 0.07 - i * 0.017, tones[1 + i], i > 0);
    }
  } else if (style === "Short afro") {
    cap(root);
    cloud(60, 1.04, 0.062);
  } else if (style === "Afro") {
    cap(root);
    put("ball", 0, 0.262, 0.052, 0.34, 0.29, 0.33, dark, false);
    cloud(76, 1.28, 0.088);
  } else if (style === "Big afro") {
    cap(root);
    put("ball", 0, 0.285, 0.08, 0.45, 0.38, 0.42, dark, false);
    cloud(96, 1.68, 0.108);
  } else if (style === "Afro puffs" || style === "High puff") {
    cap(root);
    for (const [px, py, pz, r] of style === "High puff" ? [[0, 0.39, 0.045, 0.088]] : [[-0.125, 0.34, 0.035, 0.066], [0.125, 0.34, 0.035, 0.066]]) {
      put("ball", px, py, pz, r * 2, r * 1.9, r * 2, dark, false);
      for (let i = 0; i < 30; i++) {
        const v = 1 - (2 * (i + 0.5)) / 30,
          q = Math.sqrt(1 - v * v);
        put("ball", px + cos(i * 2.4) * q * r, py + v * r, pz + sin(i * 2.4) * q * r, r * 0.62, r * 0.62, r * 0.62, tones[1 + (i % 3)]);
      }
      put("limb", px * 0.86, py - r * 0.86, pz, r * 1.15, 0.022, r * 1.15, tip);
    }
  } else if (style === "Twist out") {
    cap(root);
    cloud(46, 1.14, 0.07, 1.9, 0.004);
    cloud(30, 1.3, 0.052, 2.1, -0.006);
  } else if (style === "Curly mohawk") {
    fade([0.22, 0.45, 0.62]);
    put("ball", 0, 0.252, 0.026, 0.13, 0.22, 0.315, root, false);
    for (let i = 0; i < 34; i++) {
      const a = 0.62 + (i / 33) * 2.2,
        high = 1.12 + 0.2 * sin(a);
      put("ball", ((i % 3) - 1) * 0.034, 0.2 + sin(a) * 0.142 * high, -cos(a) * 0.145 * (1 + 0.14 * sin(a)) + 0.022, 0.072, 0.095, 0.072, tones[1 + (i % 4)], i % 5 !== 0);
    }
  } else if (style === "High top fade") {
    fade([0.18, 0.42, 0.68]);
    put("limb", 0, 0.352, 0.016, 0.262, 0.17, 0.262, root, false);
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i % 20) / 20) * 0.118;
      if (i < 20) put("ball", cos(a) * r, 0.434, 0.016 + sin(a) * r, 0.055, 0.024, 0.055, tones[i % 3]);
      else put("ball", cos(a) * 0.124, 0.3 + ((i * 7) % 20) * 0.0065, 0.016 + sin(a) * 0.124, 0.034, 0.034, 0.034, tones[i % 2]);
    }
    edge(0.284);
  } else if (style === "Low fade" || style === "Taper fade") {
    if (style === "Low fade") fade([0.08, 0.3, 0.6]);
    else fade([0.42, 0.72, 0.92]);
    put("ball", 0, 0.252, 0.022, 0.266, 0.19, 0.282, root, false);
    if (style === "Low fade") cloud(90, 1.0, 0.042, 0.8, 0.004, 0.262);
    edge();
  } else if (style === "360 waves") {
    fade([0.3, 0.6]);
    put("ball", 0, 0.236, 0.024, 0.2635, 0.208, 0.282, root, false);
    // Rings of ridges running out from the crown.
    for (let i = 0; i < 9; i++) {
      const a = 1.42 - i * 0.135,
        r = cos(a);
      put("limb", 0, 0.236 + sin(a) * 0.1045, 0.024, 0.2635 * r + 0.004, 0.0075, 0.282 * r + 0.004, mixColor(mid, 0xffffff, 0.09));
    }
    edge(0.281);
  } else if (style === "Silk press" || style === "Long straight" || style === "Long waves") {
    const wave = style === "Long waves",
      low = style === "Silk press" ? -0.03 : -0.24;
    cap(root);
    put("ball", 0, 0.244, 0.034, 0.282, 0.215, 0.29, dark, false);
    hinges = hangStrands(head, part, tones, [[24, 0.9, 0.325, low, 0.78], [18, 0.76, 0.3, low - 0.02, 1.15]], { thick: 0.036, steps: wave ? 5 : 3, neat: true, flat: 1.45, hug: 0.96, wave: wave ? 0.013 : 0, stiff: 0.7 });
  } else if (style === "Curly bob") {
    cap(root);
    cloud(52, 1.14, 0.074);
    for (let i = 0; i < 30; i++) {
      const turn = 0.95 + (i / 29) * (2 * PI - 1.9),
        y = 0.16 - (i % 3) * 0.052;
      put("ball", sin(turn) * 0.153, y, -cos(turn) * 0.142 + 0.02, 0.07, 0.074, 0.07, tones[2 + (i % 3)]);
    }
  } else if (style === "Buzz cut") {
    fade([0.55, 0.62, 0.68]);
    put("ball", 0, 0.234, 0.024, 0.2625, 0.206, 0.281, mixColor(skin, root, 0.76), false);
  } else if (style === "Short sweep" || style === "Side part") {
    cap(root);
    const side = style === "Side part";
    for (let i = 0; i < 11; i++) {
      const u = i / 10,
        m = put("ball", (u - 0.5) * 0.2 + (side ? 0.012 : 0), 0.325 - Math.abs(u - (side ? 0.7 : 0.5)) * 0.07, -0.03, 0.055, 0.062, 0.2, tones[1 + (i % 3)], i % 4 !== 0);
      m.rotation.set(side ? -0.05 : 0.28, side ? 0.5 : 0, 0);
    }
    if (side) put("block", 0.055, 0.342, -0.02, 0.006, 0.02, 0.17, mixColor(skin, root, 0.4)).rotation.x = 0.1;
  } else if (style === "Ponytail" || style === "Top bun") {
    cap(root);
    put("ball", 0, 0.242, 0.03, 0.272, 0.212, 0.286, dark, false);
    if (style === "Ponytail") {
      put("limb", 0, 0.27, 0.172, 0.055, 0.04, 0.055, 0x7b2f38);
      hinges.push(tail(0, 0.262, 0.19, 0.34, 0.09, "sleek", 0.9));
    } else {
      put("limb", 0, 0.345, 0.04, 0.09, 0.024, 0.09, 0x7b2f38);
      put("ball", 0, 0.388, 0.044, 0.135, 0.105, 0.135, dark, false);
      put("ball", 0.02, 0.405, 0.03, 0.09, 0.07, 0.09, mid);
    }
  }
  if (hat) {
    const c = wear === "Cap" ? 0x2c3a4c : 0x6a3a3c;
    put("ball", 0, 0.278, 0.016, 0.31, 0.235, 0.33, c, false);
    if (wear === "Beanie") put("limb", 0, 0.252, 0.012, 0.312, 0.062, 0.332, dim(c, 0.72), false);
    else {
      put("block", 0, 0.272, -0.185, 0.2, 0.017, 0.15, dim(c, 0.7), false).rotation.x = 0.14;
      put("ball", 0, 0.396, 0.016, 0.03, 0.016, 0.03, dim(c, 0.7));
    }
  }
  return hinges;
}

function buildBeard(head, part, L, skin) {
  const name = beardTypes[L.beard],
    c = mixColor(hairColors[L.hairColor][1][1], 0x17120f, 0.35);
  if (name === "None") return;
  const put = (kind, x, y, z, w, h, d, color) => part(head, kind, x, y, z, w, h, d, color, true);
  const jaw = (color, grow, deep = 0) => {
    put("ball", 0, 0.046 - deep / 2, -0.034, 0.196 + grow, 0.135 + deep, 0.188 + grow, color);
    if (grow > 0.005)
      for (const s of [-1, 1]) put("ball", 0.1 * s, 0.108, -0.028, 0.036 + grow * 0.4, 0.13, 0.085, color);
    // Keep the lips clear of the beard.
    put("block", 0, 0.0655, -0.1275 - grow * 0.4, 0.062, 0.032, 0.017, mixColor(skin, 0x93404a, 0.26));
    put("block", 0, 0.0655, -0.1285 - grow * 0.4, 0.066, 0.004, 0.017, dim(skin, 0.33));
  };
  const lip = (color) => {
    for (const s of [-1, 1]) put("block", 0.022 * s, 0.0915, -0.1255, 0.046, 0.013, 0.02, color).rotation.z = -0.16 * s;
  };
  if (name === "Stubble") {
    jaw(mixColor(skin, c, 0.36), 0.004);
    lip(mixColor(skin, c, 0.4));
  } else if (name === "Mustache") lip(c);
  else if (name === "Goatee") {
    lip(c);
    put("ball", 0, 0.022, -0.106, 0.072, 0.062, 0.05, c);
    for (const s of [-1, 1]) put("block", 0.044 * s, 0.062, -0.119, 0.011, 0.055, 0.018, c);
  } else if (name === "Faded beard") {
    jaw(c, 0.007);
    lip(c);
    for (const s of [-1, 1]) put("ball", 0.108 * s, 0.155, -0.018, 0.032, 0.075, 0.06, mixColor(skin, c, 0.42));
  } else {
    jaw(c, 0.02, name === "Long beard" ? 0.1 : 0.02);
    lip(c);
    if (name === "Long beard") put("ball", 0, -0.065, -0.075, 0.12, 0.15, 0.1, dim(c, 1.25));
  }
}
function buildExtra(head, spine, part, L, skin) {
  const name = extraTypes[L.extra],
    put = (kind, x, y, z, w, h, d, c, r = 0) => {
      const m = part(head, kind, x, y, z, w, h, d, c, true);
      m.rotation.z = r;
      return m;
    };
  if (name.endsWith("glasses") || name === "Shades") {
    const c = 0x17181c,
      z = -0.151,
      round = name === "Round glasses";
    for (const s of [-1, 1]) {
      const x = 0.052 * s;
      if (name === "Shades") put("block", x, 0.174, z, 0.082, 0.05, 0.014, c);
      else {
        const w = 0.072,
          h = round ? 0.062 : 0.05,
          t = 0.008;
        for (const k of [-1, 1]) {
          put("block", x, 0.174 + (k * h) / 2, z, round ? w * 0.62 : w, t, 0.012, c);
          put("block", x + (k * w) / 2, 0.174, z, t, round ? h * 0.58 : h, 0.012, c);
          if (round) for (const q of [-1, 1]) put("block", x + k * w * 0.41, 0.174 + q * h * 0.4, z, 0.017, t, 0.012, c, k * q * -0.8);
        }
      }
      put("block", 0.117 * s, 0.18, -0.07, 0.008, 0.01, 0.16, c);
    }
    put("block", 0, 0.18, z, 0.03, 0.008, 0.012, c);
  } else if (name === "Earrings") {
    for (const s of [-1, 1]) put("ball", 0.134 * s, 0.105, 0, 0.022, 0.034, 0.022, 0xf0c35a);
  } else if (name === "Nose ring") put("ball", 0.032, 0.1, -0.152, 0.014, 0.018, 0.012, 0xe7e2d4);
  else if (name === "Cheek scar") {
    put("block", 0.067, 0.112, -0.112, 0.009, 0.062, 0.02, mixColor(skin, 0xe9b7ac, 0.45), 0.5);
    put("block", 0.058, 0.122, -0.115, 0.024, 0.006, 0.02, mixColor(skin, 0xe9b7ac, 0.45), 0.5);
  } else if (name === "Brow scar") put("block", -0.062, 0.19, -0.1335, 0.008, 0.068, 0.02, mixColor(skin, 0xe9b7ac, 0.45), 0.24);
  else if (name === "Wired earbuds") {
    for (const s of [-1, 1]) {
      put("ball", 0.128 * s, 0.143, -0.014, 0.024, 0.026, 0.026, 0xf2f0ea);
      put("limb", 0.121 * s, 0.045, -0.03, 0.009, 0.19, 0.009, 0xf2f0ea, 0.05 * s);
      part(spine, "limb", 0.057 * s, 0.525, -0.158, 0.009, 0.31, 0.009, 0xf2f0ea, true).rotation.set(0.16, 0, -0.39 * s);
    }
    part(spine, "limb", 0, 0.29, -0.162, 0.01, 0.22, 0.01, 0xf2f0ea, true);
  }
}
// Everyday clothes for the bartender. Returns the sleeve color for the forearm.
function buildOutfit(spine, head, part, L, skin, hip, waist, broad) {
  const c = cloths[L.cloth],
    name = outfits[L.outfit],
    put = (kind, x, y, z, w, h, d, color) => part(spine, kind, x, y, z, w, h, d, color);
  const hem = (h = 0.17, y = 0.1) => put("limb", 0, y, 0, 0.455 * Math.max(waist, hip), h, 0.335 * Math.max(waist, hip * 0.96), c);
  if (name === "Varsity jacket") {
    hem(.24,.13);
    put("ribs",0,.41,0,.56*broad,.52,.36,c);
    for(const y of [.036,.074,.635])put("limb",0,y,0,y>.6?.26:.48*waist,.022,y>.6?.22:.36,0xefe6ce);
    for(let j=0;j<5;j++)put("ball",0,.18+j*.085,-.175,.022,.022,.014,0xc3a064);
    for(const s of [-1,1])put("block",.125+s*.019,.46,-.17,.017,.089,.021,0xffd995).rotation.z=-s*.47;
    return 0xc5b8a2;
  } else if (name === "Double-breasted pea coat") {
    put("skirt",0,-.08,0,.565*hip,.46,.436,c);
    put("ribs",0,.36,0,.56*broad,.59,.365,c);
    for(const s of [-1,1]){
      put("block",s*.086,.546,-.158,.097,.25,.056,dim(c,.62)).rotation.z=-s*.46;
      for(let j=0;j<4;j++)put("ball",s*.067,.06+j*.109,-.187,.027,.028,.023,0xc4a671);
    }
    put("limb",0,.64,.015,.28,.14,.26,dim(c,.68));
  } else if (name === "Waistcoat") {
    put("limb", 0, 0.2, 0, 0.415 * waist * 1.08, 0.3, 0.3 * waist * 1.06, 0x2a3440);
    put("ribs", 0, 0.405, 0.002, 0.537 * broad, 0.49, 0.328, 0x2a3440);
    put("block", 0, 0.47, -0.142, 0.1, 0.25, 0.04, c);
    for (const y of [0.31, 0.25, 0.19]) put("ball", 0, y, -0.163, 0.016, 0.016, 0.012, 0xc9b27c);
    put("skirt", 0, -0.05, -0.01, 0.5 * hip, 0.36, 0.4 * hip, 0x222b36);
    put("limb", 0, 0.655, 0.008, 0.18, 0.065, 0.19, c);
  } else if (name === "Crewneck") {
    hem();
    put("limb", 0, 0.03, 0, 0.445 * Math.max(waist, hip), 0.05, 0.33 * Math.max(waist, hip * 0.96), dim(c, 0.78));
    put("limb", 0, 0.632, 0.008, 0.21, 0.045, 0.22, dim(c, 0.8));
  } else if (name === "T-shirt") {
    hem(0.16, 0.11);
    put("limb", 0, 0.632, 0.008, 0.2, 0.034, 0.21, dim(c, 0.82));
    return skin;
  } else if (name === "Hoodie") {
    hem(0.19, 0.09);
    put("ball", 0, 0.64, 0.1, 0.35, 0.2, 0.24, dim(c, 0.86));
    put("limb", 0, 0.645, 0.012, 0.25, 0.08, 0.27, dim(c, 0.86));
    put("block", 0, 0.17, -0.145, 0.24, 0.13, 0.03, dim(c, 0.8));
    for (const s of [-1, 1]) put("limb", 0.035 * s, 0.53, -0.158, 0.012, 0.15, 0.012, 0xe4ded0);
  } else if (name === "Denim jacket") {
    const d = 0x36506d;
    put("limb", 0, 0.24, 0, 0.42 * waist * 1.06, 0.3, 0.3 * waist * 1.05, d);
    put("ribs", 0, 0.425, 0.004, 0.535 * broad, 0.49, 0.325, d);
    put("block", 0, 0.37, -0.152, 0.085, 0.48, 0.03, c);
    put("limb", 0, 0.09, 0, 0.425 * waist * 1.05, 0.05, 0.31 * waist * 1.05, dim(d, 0.74));
    for (const s of [-1, 1]) {
      put("block", 0.13 * s, 0.45, -0.152, 0.085, 0.07, 0.022, dim(d, 0.8));
      part(spine, "block", 0.07 * s, 0.62, -0.075, 0.09, 0.075, 0.1, d).rotation.z = 0.35 * s;
    }
    return d;
  } else if (name === "Puffer") {
    for (const y of [0.1, 0.23, 0.36, 0.49]) put("limb", 0, y, 0, 0.47 * Math.max(waist, broad) + y * 0.1, 0.12, 0.35 + y * 0.03, y === 0.23 || y === 0.49 ? c : dim(c, 0.88));
    put("limb", 0, 0.645, 0.01, 0.24, 0.1, 0.25, c);
  } else if (name === "Long coat") {
    put("skirt", 0, -0.16, 0, 0.58 * hip, 0.7, 0.45 * hip, c);
    put("limb", 0, 0.185, 0, 0.43 * waist * 1.05, 0.055, 0.3 * waist * 1.05, dim(c, 0.55));
    put("limb", 0, 0.64, 0.015, 0.25, 0.1, 0.26, dim(c, 0.8));
  } else {
    hem(0.16, 0.12);
    put("skirt", 0, -0.09, 0, 0.6 * hip, 0.42, 0.52 * hip, 0x2c2a35);
    put("limb", 0, 0.65, 0.008, 0.19, 0.085, 0.2, c);
  }
  return c;
}
