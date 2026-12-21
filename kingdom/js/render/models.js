/* Sovereign · render/models.js
   Procedural medieval models, all vertex-coloured and merged per object:
   - towns built from their real town plan: timber-framed and stone houses whose size follows their
     level, farms with striped fields, windmills (with turning sails), markets with awnings, churches
     with spires, smithies with glowing forges, keeps, palaces, harbours with quays and cranes,
     shipyards with ribs on the slip, roads and bridges, and walls, towers and gatehouses that grow
     from palisade to great stone curtain;
   - ships (longship, cog, galley, hulk, carrack) with coloured sails;
   - soldiers, knights on horseback, banners; tents, siege engines; trees.
   Design unit: one town tile = 1. */
import * as THREE from "three";
import { Mesher, shade, mixHex } from "./mesher.js";
import { BUILDINGS } from "../data/defs.js";
import { CULTURES } from "../data/names.js";
import { grid, isPerimeter, townCharacter, T_LAND, T_WATER, T_RIVER } from "../sim/city.js";
import { RNG } from "../core/util.js";
import { ctrl } from "../sim/state.js";
import { VILLAGE_CORE } from "./countryside.js";

const STONE = 0x9a9488, STONE_D = 0x77726a, WOOD = 0x6b4a2e, WOOD_L = 0x8a6a44, DIRT = 0x8a7656, PAVE = 0x8c8478, THATCH = 0xb89a5a, DARK = 0x2a2420;

export function palette(culture, rng) {
  const c = CULTURES[culture] || CULTURES.anglic;
  return { roof: c.roof, wall: c.wall, pick: (arr) => arr[Math.floor(rng.next() * arr.length)] };
}

/* ---------- architectural styles ----------
   Every realm builds in its own way: its culture sets the bones (steep timber gables in the
   north, low tiled roofs and plastered walls in the south, stone in the highlands) and the realm
   itself, seeded by its id, tilts them (a taste for hipped roofs, for stone ground floors, for
   whitewash, for spires or flat battlements on its towers). Wealth decides how much of it is in
   stone. buildTown sets STYLE for the town it is building; house() and the towers read it. */
const CULTURE_STYLE = {
  anglic: { pitch: 1, hip: 0.15, timber: 0.75, stoneBase: 0.25, plaster: 0.2, cap: "cone", tall: 1 },
  norse: { pitch: 1.45, hip: 0.05, timber: 0.2, stoneBase: 0.1, plaster: 0, cap: "cone", tall: 0.9, wood: true },
  frankish: { pitch: 1.3, hip: 0.35, timber: 0.55, stoneBase: 0.4, plaster: 0.35, cap: "spire", tall: 1.15 },
  iberian: { pitch: 0.55, hip: 0.45, timber: 0.05, stoneBase: 0.3, plaster: 0.8, cap: "flat", tall: 0.95 },
  slavic: { pitch: 1.25, hip: 0.3, timber: 0.3, stoneBase: 0.15, plaster: 0.3, cap: "spire", tall: 0.95, wood: true },
  italic: { pitch: 0.5, hip: 0.55, timber: 0.05, stoneBase: 0.55, plaster: 0.6, cap: "flat", tall: 1.25 },
  gaelic: { pitch: 1.15, hip: 0.1, timber: 0.15, stoneBase: 0.6, plaster: 0.25, cap: "cone", tall: 0.85 },
};
let STYLE = CULTURE_STYLE.anglic;
const BUILT_BY = new Map();
export function archStyle(culture, realmId = 0, wealth = 0.5) {
  const b = CULTURE_STYLE[culture] || CULTURE_STYLE.anglic, r = new RNG(((realmId + 1) * 2654435761) >>> 0);
  const t = (v, sp) => Math.max(0, Math.min(1, v + r.range(-sp, sp)));
  const caps = ["cone", "spire", "flat"];
  return {
    pitch: b.pitch * r.range(0.88, 1.12), hip: t(b.hip, 0.15), timber: t(b.timber, 0.15) * (1 - wealth * 0.3), stoneBase: t(b.stoneBase + wealth * 0.25, 0.15),
    plaster: t(b.plaster, 0.2), cap: r.chance(0.7) ? b.cap : r.pick(caps), tall: b.tall * (0.9 + wealth * 0.25), wood: !!b.wood,
    tint: r.pick([0xffffff, 0xfff4e0, 0xf0e8ff, 0xffeedd, 0xeef4ff]),
  };
}
const PLASTER = [0xefe6d2, 0xe8dcc0, 0xf2ead8, 0xe6d6b8, 0xdcd0bc];

/* ---------- houses ---------- */
// while a town is being built, the tops of its chimneys are collected here for the smoke
let CHIMNEYS = null;
function house(m, win, x, z, w, d, h, roofH, wallC, roofC, rng, ry = 0, timber = true) {
  const S = STYLE, c = Math.cos(ry), s = Math.sin(ry);
  const at = (ox, oz) => [x + c * ox + s * oz, z - s * ox + c * oz];
  h *= S.tall;
  roofH *= S.pitch;
  // what it is built of: plaster, a stone ground floor under a timber or plaster upper storey, or
  // timber framing all the way up
  const plaster = !timber || rng.chance(S.plaster);
  if (plaster && rng.chance(0.6)) wallC = mixHex(wallC, rng.pick(PLASTER), 0.55);
  const twoTone = !m.lod && h > 0.3 && rng.chance(S.stoneBase);
  if (twoTone) {
    m.box(x, 0, z, w, h * 0.46, d, mixHex(STONE, wallC, 0.25), ry, 0.05);
    // the upper storey oversails the street a little (jettied)
    m.box(x, h * 0.46, z, w + 0.05, h * 0.54, d + 0.05, wallC, ry, 0.05);
  } else m.box(x, 0, z, w, h, d, wallC, ry, 0.06);
  if (timber && !plaster && !m.lod && rng.chance(S.timber + 0.25)) {
    // dark timber framing: corner posts, the floor line and a brace or two
    for (const [ox, oz] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) { const [px, pz] = at(ox, oz); m.box(px, 0, pz, 0.04, h, 0.04, WOOD, ry); }
    m.box(x, h * 0.5, z, w + 0.02, 0.03, d + 0.02, WOOD, ry);
    if (w > 0.3) for (const side of [1, -1]) { const [px, pz] = at(0, side * (d / 2 + 0.004)); m.box(px, h * 0.12, pz, 0.03, h * 0.34, 0.012, WOOD, ry); }
  }
  // the roof: a hipped roof, or a gable; a long house may throw out a cross gable or a wing
  const hip = rng.chance(S.hip);
  if (hip) m.hip(x, h, z, w + 0.1, roofH * 0.95, d + 0.12, roofC, ry);
  else m.gable(x, h, z, w + 0.08, roofH, d + 0.1, roofC, ry);
  if (!m.lod && w > 0.34) {
    const r = rng.next();
    if (r < 0.28) {
      // a cross gable over the front door
      const [px, pz] = at(rng.range(-0.15, 0.15) * w, d * 0.18);
      m.gable(px, h * 0.82, pz, d * 0.55, roofH * 0.95 + h * 0.18, w * 0.32, roofC, ry + Math.PI / 2);
    } else if (r < 0.48) {
      // a back wing, making an L
      const side = rng.chance(0.5) ? 1 : -1, ww = w * 0.42, wd = d * 0.8;
      const [px, pz] = at(side * (w / 2 - ww / 2), -(d / 2 + wd / 2 - 0.02));
      m.box(px, 0, pz, ww, h * 0.78, wd, shade(wallC, 0.95), ry, 0.05).gable(px, h * 0.78, pz, wd + 0.06, roofH * 0.8, ww + 0.06, roofC, ry + Math.PI / 2);
    } else if (r < 0.62 && roofH > 0.12) {
      // dormers in the roof
      for (const ox of [-w * 0.22, w * 0.22]) { const [px, pz] = at(ox, d * 0.22); m.box(px, h + roofH * 0.1, pz, 0.07, 0.07, 0.07, wallC, ry).gable(px, h + roofH * 0.1 + 0.07, pz, 0.09, 0.05, 0.09, roofC, ry + Math.PI / 2); }
    }
  }
  if (rng.chance(0.5) && !m.lod) {
    const [chx, chz] = at(w * 0.3 * (rng.chance(0.5) ? 1 : -1), 0);
    m.box(chx, h + roofH * 0.3, chz, 0.07, roofH * 0.9, 0.07, S.wood ? WOOD : STONE_D, ry);
    if (CHIMNEYS) CHIMNEYS.push(chx, h + roofH * 1.2, chz); // the smoke rises from here
  }
  // windows (lit at night)
  const floors = h > 0.5 ? 2 : 1;
  for (let f = 0; f < floors; f++) for (const side of [1, -1]) {
    const oz = (d / 2 + (twoTone && f ? 0.03 : 0.005)) * side;
    if (win.lod) { win.quadV(x + s * oz, 0.12 + f * h * 0.5, z + c * oz, w * 0.6, 0.08, 0xffc070, ry + (side < 0 ? Math.PI : 0)); continue; }
    for (const ox of w > 0.4 ? [-w * 0.3, 0, w * 0.3] : [-w * 0.25, w * 0.25]) win.quadV(x + c * ox + s * oz, 0.12 + f * h * 0.5, z - s * ox + c * oz, 0.07, 0.09, 0xffc070, ry + (side < 0 ? Math.PI : 0));
  }
}
/* A king's seat: above the keep rises a slender donjon crowned with a gilded spire, a great hall
   with tall traceried windows runs out behind it, and gold finials top the corner turrets, so a
   realm's capital can be picked out from far across the map */
const GILT = 0xd8b040;
function royalCastle(m, win, x, z, h, lvl, P) {
  const roof = STYLE && STYLE.cap === "flat" ? 0x8a6a40 : 0x34406e;
  // the donjon
  const dh = 0.9 + lvl * 0.15, top = h + 0.28;
  m.box(x - 0.18, top - 0.2, z + 0.18, 0.46, dh + 0.2, 0.46, mixHex(STONE, 0xe8e0d0, 0.35));
  m.box(x - 0.18, top + dh * 0.55, z + 0.18, 0.5, 0.04, 0.5, STONE_D);
  crenels(m, x - 0.18, top + dh, z + 0.18, 0.46, 0.46, 0.07, STONE);
  if (STYLE && STYLE.cap === "flat") m.box(x - 0.18, top + dh, z + 0.18, 0.3, 0.18, 0.3, roof).sphere(x - 0.18, top + dh + 0.24, z + 0.18, 0.12, GILT, 8);
  else m.cone(x - 0.18, top + dh, z + 0.18, 0.3, 0.75, roof, 8);
  m.box(x - 0.18, top + dh + 0.7, z + 0.18, 0.018, 0.22, 0.018, GILT).box(x - 0.18, top + dh + 0.86, z + 0.18, 0.1, 0.018, 0.018, GILT);
  for (const s2 of [-1, 1]) for (let f = 0; f < 2; f++) win.quadV(x - 0.18 + s2 * 0.11, top + 0.1 + f * dh * 0.42, z + 0.415, 0.05, 0.12, 0xffd070);
  // the great hall behind
  const hz = z - 1.05, hc = mixHex(STONE, 0xe8e0d0, 0.3);
  m.box(x, 0, hz, 1.2, 0.62, 0.62, hc).gable(x, 0.62, hz, 1.24, 0.34, 0.68, roof);
  for (let i = 0; i < 4; i++) {
    m.box(x - 0.45 + i * 0.3, 0, hz - 0.33, 0.07, 0.6, 0.06, STONE_D);
    if (i < 3) win.quadV(x - 0.3 + i * 0.3, 0.16, hz - 0.315, 0.09, 0.3, 0xffd080);
  }
  // gilded finials on the corner turrets
  for (const [ox, oz] of [[0.65, 0.65], [-0.65, 0.65], [0.65, -0.65], [-0.65, -0.65]]) m.sphere(x + ox, h + 0.3 + 0.62, z + oz, 0.04, GILT, 6);
}

function crenels(m, x, y, z, w, d, size, color) {
  m.merlons(x, y, z + d / 2, w, 0, size * 0.6, size, color);
  m.merlons(x, y, z - d / 2, w, 0, size * 0.6, size, color);
  m.merlons(x + w / 2, y, z, d, Math.PI / 2, size * 0.6, size, color);
  m.merlons(x - w / 2, y, z, d, Math.PI / 2, size * 0.6, size, color);
}
function roundTower(m, win, x, z, r, h, roofC, stone = STONE, cone = true) {
  m.cyl(x, 0, z, r, h, stone, 10);
  if (cone && STYLE.cap === "spire") m.cone(x, h, z, r * 1.15, r * 3.4, roofC, 8);
  else if (cone && STYLE.cap === "flat") { m.cyl(x, h, z, r * 1.12, 0.06, stone, 10); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.box(x + Math.cos(a) * r * 1.02, h + 0.06, z + Math.sin(a) * r * 1.02, 0.07, 0.07, 0.07, stone); } m.cone(x, h + 0.06, z, r * 0.7, r * 0.9, roofC, 8); }
  else if (cone) m.cone(x, h, z, r * 1.25, r * 2.2, roofC, 10);
  else { m.cyl(x, h, z, r * 1.12, 0.06, stone, 10); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.box(x + Math.cos(a) * r * 1.02, h + 0.06, z + Math.sin(a) * r * 1.02, 0.07, 0.07, 0.07, stone); } }
  win.quadV(x, h * 0.55, z + r + 0.005, 0.05, 0.08, 0xffc070);
}

/* ---------- the shape of a town: a rounded, uneven outline instead of the square of its plan ----------
   The plan stays a grid (the simulation, saves and the city view use it), but what is drawn on it
   follows a ring: lobed by a few slow waves, swollen wherever the town's great buildings stand, and
   kept inside the plan. Walls run along it; outside it the town thins into gardens and outskirts. */
const RING_CACHE = new Map();
const RURAL = new Set(["farm", "pasture", "mill", "lumber", "quarry", "mine", "fishery", "road", "bridge"]);
export function townRing(st, g) {
  const key = st.id + ":" + g.size + ":" + st.b.length + ":" + st.type;
  const hit = RING_CACHE.get(key);
  if (hit && hit.g === g) return hit;
  const S = g.size, half = S / 2, rr = new RNG(st.id * 131 + 7);
  const N = S >= 16 ? 44 : 32, TAU = Math.PI * 2;
  const castle = st.type === "castle", village = st.type === "village";
  // geography gives the shape its character: a castle or hill town draws in tight and round, a
  // river or harbour town stretches along its water, a city spreads in lobes
  const along = g.riverAxis ? (g.riverAxis === "H" ? 0 : Math.PI / 2) : g.waterDir ? (g.waterDir === "E" || g.waterDir === "W" ? Math.PI / 2 : 0) : rr.next() * Math.PI;
  const stretch = g.riverAxis || g.waterDir ? 0.12 : castle ? 0.02 : 0.07;
  const base = half * (castle ? 0.72 : village ? 0.8 : 0.86);
  const waves = [[2, stretch, along * 2], [3, rr.range(0.03, castle ? 0.04 : 0.08), rr.next() * TAU], [5, rr.range(0.015, 0.04), rr.next() * TAU], [7, rr.range(0, 0.025), rr.next() * TAU]];
  const r = new Float32Array(N), th = (i) => (i / N) * TAU;
  for (let i = 0; i < N; i++) { let f = 1; for (const [k, a, p] of waves) f += a * Math.cos(k * th(i) - p); r[i] = base * f; }
  // swell round the town's own buildings so the wall never cuts through one
  for (const b of st.b) {
    if (b.x < 0 || RURAL.has(b.t) || isPerimeter(b.t) || !BUILDINGS[b.t]) continue;
    const sz = BUILDINGS[b.t].size || 1;
    for (const [ox, oy] of [[0, 0], [sz, 0], [0, sz], [sz, sz]]) {
      const x = b.x + ox - half, z = b.y + oy - half, d = Math.hypot(x, z) + 0.55;
      const i = Math.round(((Math.atan2(z, x) + TAU) % TAU) / TAU * N) % N;
      for (let k = -1; k <= 1; k++) { const j = (i + k + N) % N; r[j] = Math.max(r[j], d); }
    }
  }
  // smooth, then keep every point inside the plan
  const lim = half - 0.32, sm = new Float32Array(N);
  for (let i = 0; i < N; i++) sm[i] = Math.max(r[i], (r[(i + N - 1) % N] + r[i] * 2 + r[(i + 1) % N]) / 4);
  for (let i = 0; i < N; i++) { const c = Math.abs(Math.cos(th(i))), s = Math.abs(Math.sin(th(i))); r[i] = Math.min(sm[i], lim / Math.max(c, s)); }
  const pts = [];
  for (let i = 0; i < N; i++) pts.push([Math.cos(th(i)) * r[i], Math.sin(th(i)) * r[i]]);
  // the ring's radius in any direction, and how far a point lies inside it (negative: outside)
  const rAt = (x, z) => { const a = ((Math.atan2(z, x) + TAU) % TAU) / TAU * N, i = Math.floor(a) % N, f = a - Math.floor(a); return r[i] * (1 - f) + r[(i + 1) % N] * f; };
  const inside = (x, z) => rAt(x, z) - Math.hypot(x, z);
  const ring = { g, N, r, pts, rAt, inside };
  if (RING_CACHE.size > 300) RING_CACHE.clear();
  RING_CACHE.set(key, ring);
  return ring;
}

/* walls along the ring: stone curtain or timber palisade, broken where the ring meets water, with a
   gate wherever a street runs out through it, towers at intervals and where the wall meets the shore */
function ringWalls(m, win, st, g, ring, P, rng, walls, towers, gate) {
  const S = g.size, half = S / 2, N = ring.N, pts = ring.pts;
  const H = walls === 1 ? 0.45 : walls === 2 ? 0.75 : 1.05;
  const mat = walls === 1 ? WOOD : STONE, thick = walls === 1 ? 0.1 : 0.22;
  const tileAt = (x, z) => { const tx2 = Math.floor(x + half), ty2 = Math.floor(z + half); return tx2 < 0 || ty2 < 0 || tx2 >= S || ty2 >= S ? T_WATER : g.tiles[ty2 * S + tx2]; };
  const roadAt = (x, z) => { const tx2 = Math.floor(x + half), ty2 = Math.floor(z + half); return st.b.some((b) => b.x === tx2 && b.y === ty2 && (b.t === "road" || b.t === "bridge")); };
  const dry = (x, z) => tileAt(x, z) === T_LAND || (tileAt(x, z) !== T_WATER && tileAt(x, z) !== T_RIVER);
  const seg = [];
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const ok = dry(a[0], a[1]) && dry(b[0], b[1]) && dry(mx, mz);
    seg.push({ a, b, ok, gate: ok && roadAt(mx, mz) });
  }
  // two gate segments side by side make one gate
  for (let i = 0; i < N; i++) if (seg[i].gate && seg[(i + 1) % N].gate) seg[(i + 1) % N].gate = false;
  const every = Math.max(3, 7 - towers);
  // walls battered in a siege (or not yet mended after one) stand broken in places, rubble in the gaps
  const dmg = st.wallDmg || 0;
  if (dmg > 0.15) {
    const hr = new RNG(st.id * 53 + 1);
    for (let i = 0; i < N; i++) if (seg[i].ok && !seg[i].gate && hr.next() < (dmg - 0.1) * 0.45) seg[i].broken = true;
  }
  for (let i = 0; i < N; i++) {
    const s = seg[i];
    if (!s.ok) continue;
    if (s.broken) {
      const [ax, az] = s.a, [bx, bz] = s.b;
      for (let k = 0; k < 5; k++) { const t = rng.next(); m.box(ax + (bx - ax) * t + rng.range(-0.15, 0.15), 0, az + (bz - az) * t + rng.range(-0.15, 0.15), rng.range(0.1, 0.22), rng.range(0.05, 0.16), rng.range(0.1, 0.2), walls === 1 ? WOOD : STONE_D, rng.next() * 3); }
      m.box((ax + bx) / 2, 0, (az + bz) / 2, Math.hypot(bx - ax, bz - az) * 0.25, H * 0.35, thick, mat, Math.atan2(-(bz - az), bx - ax));
      continue;
    }
    const [ax, az] = s.a, [bx, bz] = s.b, dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (s.gate) {
      if (gate || walls >= 2) {
        for (const [px, pz] of [s.a, s.b]) roundTower(m, win, px, pz, 0.2, H + 0.35, P.pick(P.roof), STONE, false);
        m.box(mx, H * 0.55, mz, len, H * 0.45 + 0.1, thick + 0.08, STONE, ry);
        if (gate) m.box(mx, H + 0.1, mz, len * 0.8, 0.35, 0.5, STONE_D, ry).gable(mx, H + 0.45, mz, len * 0.8, 0.3, 0.5, P.pick(P.roof), ry);
      } else for (const [px, pz] of [s.a, s.b]) m.box(px, 0, pz, 0.14, H + 0.2, 0.14, mat);
      continue;
    }
    if (walls === 1) {
      const n = Math.max(2, Math.round(len / 0.12));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; m.cyl(ax + dx * t, 0, az + dz * t, 0.055, H + rng.next() * 0.06, WOOD, 5); }
    } else {
      m.box(mx, 0, mz, len + thick * 0.5, H, thick, mat, ry, 0.03);
      m.merlons(mx, H, mz, len, ry, thick * 0.5, 0.09, mat);
    }
    // the corner where two runs of wall meet
    const prev = seg[(i + N - 1) % N], next = seg[(i + 1) % N];
    const tw = i % every === 0 && !prev.gate;
    if (tw) { if (walls === 1) m.box(ax, 0, az, 0.28, H + 0.3, 0.28, WOOD).box(ax, H + 0.3, az, 0.36, 0.05, 0.36, WOOD_L); else roundTower(m, win, ax, az, 0.26, H + 0.4 + (i / every < towers ? 0.3 : 0), P.pick(P.roof), STONE, (i / every) % 2 === 0); }
    else if (walls >= 2 && !prev.gate) m.cyl(ax, 0, az, thick * 0.62, H + 0.04, mat, 8);
    // where the wall ends at water, a tower on the shore
    if (!prev.ok && !tw) { if (walls === 1) m.box(ax, 0, az, 0.26, H + 0.25, 0.26, WOOD); else roundTower(m, win, ax, az, 0.24, H + 0.4, P.pick(P.roof), STONE, true); }
    if (!next.ok) { if (walls === 1) m.box(bx, 0, bz, 0.26, H + 0.25, 0.26, WOOD); else roundTower(m, win, bx, bz, 0.24, H + 0.4, P.pick(P.roof), STONE, true); }
  }
}

/* streets: not tiles laid edge to edge but a winding ribbon from the middle of each street tile to
   the next, its course wandering a little either side so the lanes bend, widen and narrow */
function streets(m, st, g, tx, city) {
  const S = g.size, half = S / 2, at = new Uint8Array(S * S);
  const open = st.type !== "castle" && !st.b.some((b) => b.t === "walls");
  for (const b of st.b) if (b.x >= 0 && !b.prog && (b.t === "road" || b.t === "bridge") && b.x < S && b.y < S) at[b.y * S + b.x] = b.t === "road" ? 1 : 2;
  const ph = (st.id * 0.37) % 6.283;
  const node = (x, y) => at[y * S + x] === 2 ? [tx(x), tx(y)] : [tx(x) + 0.15 * Math.sin(0.83 * y + 0.4 * x + ph), tx(y) + 0.15 * Math.sin(0.79 * x + 0.45 * y + ph * 1.7)];
  const wide = (x, y) => (city ? 0.56 : 0.44) + 0.1 * Math.sin(x * 1.9 + y * 2.3 + ph);
  const col = city ? mixHex(PAVE, DIRT, 0.25) : 0x9a8a6a;
  const gutter = city ? mixHex(col, STONE_D, 0.45) : mixHex(col, 0x6a5a40, 0.45);
  const patch = city ? mixHex(col, 0xb0a894, 0.35) : mixHex(col, 0x7a8a4a, 0.4);
  const ribbon = (a, b, w, bend) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    // a slight bow in the middle of each stretch
    const nx = -dz / len, nz = dx / len, mx = (a[0] + b[0]) / 2 + nx * bend, mz = (a[1] + b[1]) / 2 + nz * bend;
    for (const [p, q] of [[a, [mx, mz]], [[mx, mz], b]]) {
      const ex = q[0] - p[0], ez = q[1] - p[1], l2 = Math.hypot(ex, ez);
      const ry = Math.atan2(-ez, ex), cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2;
      m.plane(cx, 0.012, cz, l2 + 0.04, w, col, ry);
      // a city street has a gutter down its crown; a lane, the two ruts of the carts
      if (city) m.plane(cx, 0.0135, cz, l2 + 0.02, 0.05, gutter, ry);
      else for (const sd of [-0.11, 0.11]) m.plane(cx - Math.sin(ry) * sd, 0.0135, cz - Math.cos(ry) * sd, l2, 0.035, gutter, ry);
    }
    m.cyl(mx, 0, mz, w / 2, 0.0125, col, 8);
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!at[y * S + x]) continue;
    const a = node(x, y), w = wide(x, y);
    if (at[y * S + x] === 1) m.cyl(a[0], 0, a[1], w / 2, 0.0125, col, 8);
    // mended setts in a street, a tuft of grass in a lane
    const hsh = Math.sin(x * 12.9898 + y * 78.233 + ph) * 43758.5453 % 1;
    if (at[y * S + x] === 1 && Math.abs(hsh) < 0.22) m.cyl(a[0] + hsh * 0.6, 0, a[1] - hsh * 0.5, 0.1 + Math.abs(hsh) * 0.3, 0.013, patch, 7);
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < S && ny < S && at[ny * S + nx]) ribbon(a, node(nx, ny), (w + wide(nx, ny)) / 2, 0.07 * Math.sin(x * 2.1 + y * 1.3 + ph));
    }
    // a street at the edge of the plan runs on out to meet the road beyond
    if (at[y * S + x] === 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= S || ny >= S) {
        ribbon(a, [tx(x) + dx * 0.55, tx(y) + dy * 0.55], w, 0);
      }
    }
    // where a lane runs out of an unwalled place: a pair of gateposts and a board with its name
    if (open && !m.lod && at[y * S + x] === 1 && Math.hypot(x - g.cx, y - g.cy) > 2.5) {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < S && ny < S && (at[ny * S + nx] || (nx === g.cx && ny === g.cy)); });
      if (nb.length === 1) {
        const dx = -nb[0][0], dy = -nb[0][1];
        if (Math.hypot(x + dx - g.cx, y + dy - g.cy) > Math.hypot(x - g.cx, y - g.cy)) {
          const ex = a[0] + dx * 0.3, ez = a[1] + dy * 0.3, px = dy, pz = dx, hw = w / 2 + 0.06;
          for (const sd of [-1, 1]) {
            const qx = ex + px * hw * sd, qz = ez + pz * hw * sd;
            m.box(qx, 0, qz, 0.08, 0.05, 0.08, STONE_D).box(qx, 0.05, qz, 0.05, 0.3, 0.05, 0x4a3420).cone(qx, 0.35, qz, 0.04, 0.05, 0x3a2a18, 4);
          }
          m.box(ex, 0.3, ez, px ? w + 0.2 : 0.04, 0.035, pz ? w + 0.2 : 0.04, 0x4a3420);
          // the name board hangs from the beam on two short chains
          m.box(ex, 0.19, ez, px ? 0.22 : 0.015, 0.08, pz ? 0.22 : 0.015, 0xe0cc9a);
          for (const sd of [-1, 1]) m.box(ex + px * 0.08 * sd, 0.27, ez + pz * 0.08 * sd, 0.006, 0.04, 0.006, DARK);
        }
      }
    }
  }
  void half;
}

/* the town square: an uneven paved space rather than a square of tiles, or a village green */
function square(m, g, tx, rng, kind, wealth) {
  const px = tx(g.cx), pz = tx(g.cy);
  if (kind === "village") {
    const green = 0x6a8a3e;
    m.cyl(px, 0, pz, 1.05, 0.008, green, 12);
    for (let k = 0; k < 3; k++) { const a = rng.next() * 6.283, d = rng.range(0.4, 0.8); m.cyl(px + Math.cos(a) * d, 0, pz + Math.sin(a) * d, rng.range(0.5, 0.8), 0.008, green, 10); }
    m.cyl(px, 0, pz, 0.5, 0.011, mixHex(DIRT, green, 0.3), 10);
    return;
  }
  const big = kind === "city" ? 1.0 : 0.75;
  const col = mixHex(PAVE, DIRT, 0.3 - wealth * 0.2);
  m.cyl(px, 0, pz, 1.35 * big, 0.011, col, 14);
  const n = kind === "city" ? 5 : 3;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + rng.range(-0.5, 0.5), d = rng.range(0.7, 1.3) * big;
    m.cyl(px + Math.cos(a) * d, 0, pz + Math.sin(a) * d, rng.range(0.55, 0.95) * big, 0.0105, mixHex(col, PAVE, rng.next() * 0.3), 11);
  }
  // a ring of darker setts round the fountain
  m.cyl(px, 0, pz, 0.48, 0.0115, mixHex(col, STONE_D, 0.4), 12);
}

/* what a town's charter puts in its square: bunting for a market, a maypole for liberties,
   butts for the muster, ricks for the granary, a crane for the masons */
function charterSigns(m0, kind, px, pz, rng, P, village) {
  const rot = (ox, oz, ry) => [Math.cos(ry) * ox + Math.sin(ry) * oz, -Math.sin(ry) * ox + Math.cos(ry) * oz];
  // drawn at a larger scale about the square's centre, so they read from the map
  const S = 1.7, X = (x) => px + (x - px) * S, Z = (z) => pz + (z - pz) * S;
  const m = {
    box(x, y, z, w, h, d, c, ry) { m0.box(X(x), y * S, Z(z), w * S, h * S, d * S, c, ry); return m; },
    cyl(x, y, z, r, h, c, seg, r2) { m0.cyl(X(x), y * S, Z(z), r * S, h * S, c, seg, r2 != null ? r2 * S : null); return m; },
    cone(x, y, z, r, h, c, seg) { m0.cone(X(x), y * S, Z(z), r * S, h * S, c, seg); return m; },
  };
  const a0 = rng.next() * 6.283, R = (village ? 0.66 : 0.92) / S;
  const at = (a, r) => [px + Math.cos(a) * r, pz + Math.sin(a) * r];
  if (kind === "market") {
    // four poles round the square with pennant strings slung between them
    const cols = [0xc83a2a, 0xe8c04a, 0x2a5aa8, 0xf0e8d8, 0x3a8a4a];
    const poles = [0, 1, 2, 3].map((i) => at(a0 + i * 1.571, R + 0.08));
    for (const [x, z] of poles) m.cyl(x, 0, z, 0.014, 0.42, WOOD, 5);
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = poles[i], [x2, z2] = poles[(i + 1) % 4];
      const ry = -Math.atan2(z2 - z1, x2 - x1);
      for (let k = 1; k < 8; k++) {
        const t = k / 8, sag = Math.sin(t * Math.PI) * 0.08;
        m.box(x1 + (x2 - x1) * t, 0.33 - sag, z1 + (z2 - z1) * t, 0.04, 0.06, 0.006, cols[(k + i) % cols.length], ry);
      }
    }
    // a pair of striped stalls
    for (const da of [0.6, -0.6]) {
      const [x, z] = at(a0 + 0.785 + da, R * 0.85), ry = -(a0 + 0.785 + da);
      m.box(x, 0, z, 0.22, 0.1, 0.12, WOOD_L, ry).box(x, 0.17, z, 0.26, 0.02, 0.16, rng.pick([0xc83a2a, 0x2a5aa8, 0x3a8a4a]), ry);
      for (const s of [-1, 1]) { const [ox, oz] = rot(s * 0.11, 0, ry); m.box(x + ox, 0, z + oz, 0.015, 0.17, 0.015, WOOD, ry); }
    }
  } else if (kind === "liberties") {
    const [x, z] = at(a0, R);
    m.cyl(x, 0, z, 0.06, 0.015, 0x6a8a3e, 8).cyl(x, 0, z, 0.016, 0.75, 0xe8dcc0, 6, 0.01);
    m.cyl(x, 0.6, z, 0.07, 0.03, 0x4a7a3a, 8).cone(x, 0.75, z, 0.025, 0.06, 0xd8b040, 5);
    const cols = [0xc83a2a, 0x2a5aa8, 0xe8c04a, 0xf0f0f0, 0x8a3aa8, 0x3a8a4a];
    for (let i = 0; i < 6; i++) {
      // ribbons from the crown down to the dancers' hands
      const a = i * 1.047 + 0.3, ex = x + Math.cos(a) * 0.26, ez = z + Math.sin(a) * 0.26;
      for (let k = 1; k < 6; k++) { const t = k / 6; m.box(x + (ex - x) * t, 0.6 - t * 0.42, z + (ez - z) * t, 0.012, 0.012, 0.012, cols[i]); }
      m.box(ex, 0.18, ez, 0.006, 0.05, 0.006, cols[i]);
      m.box(ex, 0, ez, 0.03, 0.09, 0.03, rng.pick(P.wall)).box(ex, 0.09, ez, 0.022, 0.022, 0.022, 0xd8b090);
    }
  } else if (kind === "muster") {
    for (let i = -1; i <= 1; i++) {
      const [x, z] = at(a0 + i * 0.32, R);
      m.cyl(x, 0, z, 0.012, 0.2, WOOD, 4).cyl(x, 0.12, z, 0.065, 0.02, 0xd8c070, 10);
      m.cyl(x, 0.122, z, 0.04, 0.021, 0xc83a2a, 10).cyl(x, 0.124, z, 0.015, 0.022, 0xf0e8d8, 8);
    }
    const [x, z] = at(a0 + 1.4, R), ry = -(a0 + 1.4);
    m.box(x, 0, z, 0.3, 0.02, 0.05, WOOD, ry);
    for (let k = -2; k <= 2; k++) { const [ox, oz] = rot(k * 0.06, 0, ry); m.cyl(x + ox, 0, z + oz, 0.006, 0.26, WOOD_L, 4).cone(x + ox, 0.26, z + oz, 0.012, 0.04, 0x9aa0a8, 4); }
  } else if (kind === "granary") {
    for (let i = 0; i < 3; i++) {
      const [x, z] = at(a0 + i * 0.45, R + rng.range(-0.05, 0.08));
      m.cyl(x, 0, z, 0.1, 0.1, THATCH, 8).cone(x, 0.1, z, 0.1, 0.09, shade(THATCH, 0.9), 8);
    }
    const [x, z] = at(a0 + 2.2, R);
    for (let k = 0; k < 5; k++) m.box(x + (k % 3) * 0.055 - 0.05, k < 3 ? 0 : 0.045, z + (k < 3 ? 0 : 0.02), 0.05, 0.045, 0.04, 0xc8b088, rng.range(0, 0.4));
  } else if (kind === "masons") {
    const [x, z] = at(a0, R), ry = -a0;
    // a treadwheel crane: an A-frame, a jib and a hanging block
    for (const s of [-1, 1]) { const [ox, oz] = rot(0, s * 0.07, ry); m.box(x + ox, 0, z + oz, 0.02, 0.55, 0.02, WOOD, ry); }
    const [jx, jz] = rot(-0.15, 0, ry);
    m.box(x + jx, 0.52, z + jz, 0.42, 0.025, 0.025, WOOD, ry);
    const [hx, hz] = rot(-0.34, 0, ry);
    m.box(x + hx, 0.3, z + hz, 0.004, 0.22, 0.004, 0x3a3020).box(x + hx, 0.22, z + hz, 0.07, 0.06, 0.06, STONE, ry);
    m.cyl(x, 0.02, z, 0.12, 0.03, WOOD_L, 10);
    const [bx, bz] = at(a0 + 0.7, R);
    for (let k = 0; k < 4; k++) m.box(bx + (k % 2) * 0.09, (k >> 1) * 0.06, bz + rng.range(-0.02, 0.02), 0.08, 0.06, 0.07, mixHex(STONE, 0xe0d8c0, 0.3), rng.range(-0.2, 0.2));
  }
}

/* ---------- each building type, centred at (x, z) in tile units ---------- */
const B = {
  house(m, win, glow, x, z, lvl, P, rng) {
    const n = lvl;
    if (n === 1) house(m, win, x + rng.range(-0.08, 0.08), z, 0.62, 0.5, 0.36, 0.28, P.pick(P.wall), P.pick(P.roof), rng, rng.chance(0.5) ? 0 : Math.PI / 2);
    else if (n === 2) { house(m, win, x - 0.2, z - 0.18, 0.5, 0.42, 0.5, 0.26, P.pick(P.wall), P.pick(P.roof), rng); house(m, win, x + 0.2, z + 0.2, 0.46, 0.4, 0.38, 0.24, P.pick(P.wall), P.pick(P.roof), rng, Math.PI / 2); }
    else { for (const [ox, oz, r] of [[-0.24, -0.24, 0], [0.24, -0.22, Math.PI / 2], [-0.22, 0.24, Math.PI / 2], [0.24, 0.24, 0]]) house(m, win, x + ox, z + oz, 0.42, 0.38, 0.52 + rng.range(0, 0.15), 0.24, P.pick(P.wall), P.pick(P.roof), rng, r); }
  },
  farm(m, win, glow, x, z, lvl, P, rng, season) {
    const crop = [0x7aa04a, 0xc8b04a, 0xd8b85a, 0x8a7a5a][season] || 0xc8b04a;
    for (let i = 0; i < 4; i++) m.box(x - 0.36 + i * 0.24, 0, z, 0.2, 0.02 + (season === 1 || season === 2 ? 0.03 : 0), 0.9, i % 2 ? crop : shade(crop, 0.82));
    house(m, win, x + 0.28, z - 0.3, 0.3, 0.24, 0.18, 0.16, P.pick(P.wall), THATCH, rng, Math.PI / 2, false);
    if (lvl > 1) m.cyl(x - 0.32, 0, z - 0.32, 0.08, 0.16, WOOD_L, 6).cone(x - 0.32, 0.16, z - 0.32, 0.1, 0.1, THATCH, 6);
    if (lvl > 2) m.box(x + 0.3, 0, z + 0.3, 0.22, 0.12, 0.22, WOOD, 0.3);
  },
  mill(m, win, glow, x, z, lvl, P, rng, s, extra) {
    m.cyl(x, 0, z, 0.2, 0.7, P.pick(P.wall), 8, 0.14);
    m.cone(x, 0.7, z, 0.19, 0.22, P.pick(P.roof), 8);
    extra.mills.push({ x, y: 0.62, z: z + 0.2, r: 0.42 });
  },
  pasture(m, win, glow, x, z, lvl, P, rng) {
    m.plane(x, 0.005, z, 0.9, 0.9, 0x7a9a4a);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; m.box(x + Math.cos(a) * 0.44, 0, z + Math.sin(a) * 0.44, 0.88, 0.06, 0.02, WOOD_L, a + Math.PI / 2); }
    for (let i = 0; i < 2 + lvl; i++) { const cx = x + rng.range(-0.3, 0.3), cz = z + rng.range(-0.3, 0.3), r = rng.range(0, 3); m.box(cx, 0.03, cz, 0.12, 0.06, 0.05, rng.chance(0.5) ? 0xe8e0d0 : 0x5a3a2a, r); m.box(cx + Math.cos(r) * 0.07, 0.06, cz - Math.sin(r) * 0.07, 0.04, 0.04, 0.04, 0x3a2a1a, r); }
  },
  fishery(m, win, glow, x, z, lvl, P, rng) {
    house(m, win, x - 0.15, z, 0.4, 0.32, 0.22, 0.2, WOOD_L, THATCH, rng, 0, false);
    for (let i = 0; i < 2; i++) m.box(x + 0.25, 0, z - 0.25 + i * 0.3, 0.02, 0.18, 0.25, WOOD).box(x + 0.25, 0.18, z - 0.25 + i * 0.3, 0.2, 0.01, 0.25, 0xc8b89a);
    m.hull(x + 0.25, 0.04, z + 0.35, 0.36, 0.12, 0.06, WOOD, 0.4);
  },
  lumber(m, win, glow, x, z, lvl, P, rng) {
    for (let i = 0; i < 3; i++) m.cyl(x - 0.2, 0.05 + i * 0.07, z - 0.25 + i * 0.03, 0.04, 0.5, WOOD_L, 6).addGeo; // placeholder for chain
    for (let i = 0; i < 3 + lvl; i++) m.addGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6).toNonIndexed(), WOOD_L, x - 0.1 + (i % 3) * 0.08, 0.04 + Math.floor(i / 3) * 0.07, z + 0.1, 1, 1, 1, 0, 0, Math.PI / 2);
    house(m, win, x + 0.22, z - 0.22, 0.32, 0.26, 0.2, 0.16, WOOD, WOOD_L, rng, 0, false);
  },
  quarry(m, win, glow, x, z, lvl, P, rng) {
    m.box(x, -0.08, z, 0.8, 0.1, 0.8, 0x7a756e);
    for (let i = 0; i < 4 + lvl; i++) m.box(x + rng.range(-0.3, 0.3), 0, z + rng.range(-0.3, 0.3), 0.14, 0.1, 0.12, rng.chance(0.5) ? 0xb8b2a6 : 0x9a948a, rng.next() * 3);
    m.box(x + 0.3, 0, z + 0.3, 0.03, 0.5, 0.03, WOOD).box(x + 0.2, 0.48, z + 0.3, 0.3, 0.03, 0.03, WOOD);
  },
  mine(m, win, glow, x, z, lvl, P, rng) {
    m.box(x, 0, z - 0.1, 0.7, 0.35, 0.5, 0x6a645c).box(x, 0, z + 0.16, 0.2, 0.2, 0.02, DARK);
    m.box(x - 0.11, 0, z + 0.17, 0.03, 0.22, 0.03, WOOD).box(x + 0.11, 0, z + 0.17, 0.03, 0.22, 0.03, WOOD).box(x, 0.21, z + 0.17, 0.26, 0.03, 0.03, WOOD);
    m.box(x + 0.25, 0, z + 0.3, 0.14, 0.08, 0.1, WOOD).box(x + 0.25, 0.08, z + 0.3, 0.12, 0.03, 0.08, 0x6a3a2a);
    glow.box(x, 0.02, z + 0.165, 0.12, 0.1, 0.01, 0xffa040);
  },
  blacksmith(m, win, glow, x, z, lvl, P, rng) {
    house(m, win, x - 0.1, z, 0.55, 0.45, 0.32, 0.26, STONE, P.pick(P.roof), rng, 0, false);
    m.box(x + 0.2, 0.3, z - 0.1, 0.12, 0.5, 0.12, STONE_D);
    m.box(x + 0.28, 0, z + 0.3, 0.3, 0.18, 0.24, WOOD).box(x + 0.28, 0.18, z + 0.3, 0.34, 0.03, 0.28, WOOD_L);
    glow.box(x + 0.28, 0.02, z + 0.3, 0.1, 0.06, 0.1, 0xff7020);
  },
  foundry(m, win, glow, x, z, lvl, P, rng) {
    m.box(x - 0.1, 0, z, 0.6, 0.38, 0.5, STONE_D);
    m.gable(x - 0.1, 0.38, z, 0.64, 0.2, 0.54, 0x5a4a3a);
    m.cyl(x + 0.28, 0, z - 0.2, 0.1, 0.8, STONE, 8, 0.07);
    glow.box(x - 0.1, 0.03, z + 0.255, 0.2, 0.16, 0.01, 0xff6a10);
  },
  armorer(m, win, glow, x, z, lvl, P, rng) {
    house(m, win, x, z, 0.6, 0.45, 0.36, 0.26, STONE, P.pick(P.roof), rng, Math.PI / 2, false);
    m.box(x + 0.32, 0, z + 0.3, 0.04, 0.22, 0.04, WOOD).sphere(x + 0.32, 0.26, z + 0.3, 0.05, 0xb0b0b8).box(x + 0.32, 0.12, z + 0.3, 0.1, 0.1, 0.06, 0xa0a4ac);
    glow.box(x - 0.31, 0.02, z, 0.01, 0.1, 0.12, 0xff7a20);
  },
  workshop(m, win, glow, x, z, lvl, P, rng) {
    house(m, win, x, z - 0.1, 0.8, 0.4, 0.34, 0.24, P.pick(P.wall), P.pick(P.roof), rng);
    for (let i = 0; i < lvl + 1; i++) m.box(x - 0.3 + i * 0.2, 0, z + 0.3, 0.12, 0.1, 0.12, WOOD_L, 0.2);
  },
  stable(m, win, glow, x, z, lvl, P, rng) {
    m.box(x, 0, z - 0.2, 0.86, 0.24, 0.36, WOOD).gable(x, 0.24, z - 0.2, 0.9, 0.16, 0.4, THATCH);
    m.plane(x, 0.006, z + 0.25, 0.86, 0.4, 0x8a7a5a);
    for (const s of [-1, 1]) m.box(x + s * 0.42, 0, z + 0.25, 0.02, 0.07, 0.4, WOOD_L);
    for (let i = 0; i < lvl + 1; i++) horse(m, x - 0.25 + i * 0.22, 0, z + 0.25, 0.7, rng.pick([0x5a3a22, 0x2a1a12, 0x9a7a5a, 0xd8d0c0]), 0.3 * i);
  },
  barracks(m, win, glow, x, z, lvl, P, rng) {
    m.box(x, 0, z - 0.22, 0.9, 0.36, 0.34, STONE).gable(x, 0.36, z - 0.22, 0.94, 0.18, 0.38, P.pick(P.roof));
    for (let i = 0; i < 4; i++) win.quadV(x - 0.3 + i * 0.2, 0.14, z - 0.049, 0.06, 0.08, 0xffc070);
    m.plane(x, 0.006, z + 0.22, 0.9, 0.5, 0x9a8a6a);
    for (let i = 0; i < 6; i++) soldier(m, x - 0.25 + (i % 3) * 0.18, 0, z + 0.12 + Math.floor(i / 3) * 0.16, 0.55, 0x8a2a2a, 0, true);
  },
  range(m, win, glow, x, z, lvl, P, rng) {
    m.plane(x, 0.006, z, 0.9, 0.9, 0x8aa05a);
    for (let i = 0; i < 3; i++) { m.box(x - 0.3 + i * 0.3, 0, z - 0.35, 0.03, 0.18, 0.03, WOOD); m.cyl(x - 0.3 + i * 0.3, 0.12, z - 0.34, 0.07, 0.02, 0xe8e0d0, 10); }
    m.box(x, 0, z + 0.35, 0.8, 0.12, 0.08, WOOD_L);
  },
  market(m, win, glow, x, z, lvl, P, rng) {
    m.plane(x, 0.008, z, 0.96, 0.96, PAVE);
    const aw = [0xb03a2a, 0x2a5aa0, 0xd8a830, 0x3a8a4a, 0xe8e0d0];
    for (let i = 0; i < 2 + lvl * 2; i++) {
      const cx = x - 0.3 + (i % 3) * 0.3, cz = z - 0.28 + Math.floor(i / 3) * 0.3;
      m.box(cx, 0, cz, 0.18, 0.08, 0.12, WOOD_L).box(cx - 0.08, 0, cz - 0.05, 0.015, 0.16, 0.015, WOOD).box(cx + 0.08, 0, cz - 0.05, 0.015, 0.16, 0.015, WOOD);
      m.gable(cx, 0.16, cz, 0.22, 0.05, 0.18, aw[i % aw.length]);
    }
    m.cyl(x, 0, z + 0.3, 0.06, 0.08, STONE, 8);
  },
  warehouse(m, win, glow, x, z, lvl, P, rng) {
    m.box(x, 0, z, 0.86, 0.38 + lvl * 0.06, 0.5, P.pick(P.wall)).gable(x, 0.38 + lvl * 0.06, z, 0.9, 0.22, 0.54, P.pick(P.roof));
    m.box(x, 0, z + 0.251, 0.22, 0.22, 0.01, WOOD);
    for (let i = 0; i < lvl + 1; i++) m.box(x - 0.3 + i * 0.15, 0, z + 0.36, 0.1, 0.1, 0.1, WOOD_L, 0.3);
  },
  tavern(m, win, glow, x, z, lvl, P, rng) {
    house(m, win, x, z, 0.66, 0.5, 0.52, 0.3, P.pick(P.wall), P.pick(P.roof), rng);
    m.box(x + 0.35, 0.3, z + 0.18, 0.12, 0.02, 0.02, WOOD).box(x + 0.4, 0.2, z + 0.18, 0.02, 0.1, 0.08, 0xb03a2a);
    for (let i = 0; i < lvl; i++) m.box(x - 0.25 + i * 0.25, 0, z + 0.38, 0.14, 0.06, 0.08, WOOD_L);
  },
  church(m, win, glow, x, z, lvl, P, rng) {
    const len = 0.55 + lvl * 0.12, w = 0.36 + lvl * 0.04, h = 0.42 + lvl * 0.1;
    m.box(x + 0.08, 0, z, len, h, w, STONE).gable(x + 0.08, h, z, len + 0.04, 0.26 + lvl * 0.04, w + 0.06, shade(P.pick(P.roof), 0.85));
    const tx = x - len / 2 + 0.05, th = h + 0.3 + lvl * 0.15;
    m.box(tx, 0, z, 0.2, th, 0.2, STONE).cone(tx, th, z, 0.16, 0.38 + lvl * 0.12, shade(P.pick(P.roof), 0.8), 4, Math.PI / 4);
    m.box(tx, th + 0.38 + lvl * 0.12, z, 0.015, 0.1, 0.015, 0xd8b030).box(tx, th + 0.44 + lvl * 0.12, z, 0.06, 0.015, 0.015, 0xd8b030);
    for (let i = 0; i < 3; i++) win.quadV(x - 0.05 + i * 0.15, h * 0.35, z + w / 2 + 0.005, 0.05, 0.14, 0xffb060);
    win.addGeo(new THREE.CircleGeometry(0.06, 10).toNonIndexed(), 0xffb060, x + 0.08 + len / 2 + 0.005, h * 0.75, z, 1, 1, 1, 0, Math.PI / 2, 0);
  },
  cathedral(m, win, glow, x, z, lvl, P, rng, s, extra) {
    // a great church filling its two-by-two plot: a tall nave with lower aisles and flying
    // buttresses, a transept, a round apse at the east end, twin towers at the west front with
    // spires, a lantern spire over the crossing and a rose window over the doors
    const roof = shade(P.pick(P.roof), 0.8), lead = 0x5a6470, ST1 = mixHex(STONE, 0xe8dcc0, 0.35), gold = 0xd8b030;
    const L = 1.5, W = 0.46, H = 0.82, x0 = x - L / 2;
    m.box(x, 0, z, L, H, W, ST1).gable(x, H, z, L + 0.04, 0.36, W + 0.06, lead);
    for (const sd of [-1, 1]) {
      // aisles with their lean-to roofs, and the buttresses leaping from them to the nave
      m.box(x + 0.02, 0, z + sd * (W / 2 + 0.12), L - 0.16, 0.46, 0.24, ST1).box(x + 0.02, 0.46, z + sd * (W / 2 + 0.12), L - 0.12, 0.05, 0.28, lead);
      for (let i = 0; i < 5; i++) {
        const bx = x0 + 0.26 + i * 0.26;
        m.box(bx, 0, z + sd * (W / 2 + 0.27), 0.06, 0.62, 0.07, STONE).cone(bx, 0.62, z + sd * (W / 2 + 0.27), 0.04, 0.12, STONE, 4, Math.PI / 4);
        m.box(bx, 0.6, z + sd * (W / 2 + 0.13), 0.04, 0.035, 0.3, STONE, 0);
        win.quadV(bx + 0.13, 0.48, z + sd * (W / 2 + 0.005), 0.06, 0.2, 0xffb060, sd < 0 ? Math.PI : 0);
        win.quadV(bx + 0.13, 0.12, z + sd * (W / 2 + 0.24 + 0.005), 0.05, 0.2, 0xffb060, sd < 0 ? Math.PI : 0);
      }
    }
    // the transept and its gables
    m.box(x + 0.3, 0, z, 0.34, H * 0.92, W + 0.78, ST1).gable(x + 0.3, H * 0.92, z, 0.38, 0.32, W + 0.82, lead, Math.PI / 2);
    for (const sd of [-1, 1]) win.addGeo(new THREE.CircleGeometry(0.075, 10).toNonIndexed(), 0xffb060, x + 0.3, H * 0.62, z + sd * ((W + 0.78) / 2 + 0.006), 1, 1, 1, 0, sd < 0 ? Math.PI : 0, 0);
    // the apse
    m.cyl(x + L / 2, 0, z, W / 2 + 0.02, H * 0.85, ST1, 10).cone(x + L / 2, H * 0.85, z, W / 2 + 0.05, 0.24, lead, 10);
    // the lantern spire over the crossing
    m.box(x + 0.3, H, z, 0.24, 0.34, 0.24, ST1).cone(x + 0.3, H + 0.34, z, 0.18, 0.7, lead, 8, Math.PI / 8);
    m.box(x + 0.3, H + 1.02, z, 0.012, 0.12, 0.012, gold).box(x + 0.3, H + 1.09, z, 0.06, 0.012, 0.012, gold);
    // the west front: twin towers, a great door and the rose window between them
    const TH = H + 0.62;
    for (const sd of [-1, 1]) {
      const tz = z + sd * 0.24;
      m.box(x0 - 0.04, 0, tz, 0.3, TH, 0.26, ST1).box(x0 - 0.04, TH, tz, 0.33, 0.05, 0.29, STONE);
      m.cone(x0 - 0.04, TH + 0.05, tz, 0.17, 0.62, lead, 8, Math.PI / 8).box(x0 - 0.04, TH + 0.66, tz, 0.01, 0.07, 0.01, gold);
      for (let f = 0; f < 3; f++) win.quadV(x0 - 0.195, 0.3 + f * 0.36, tz, 0.05, 0.16, 0xffb060, -Math.PI / 2);
      for (const ox of [-0.13, 0.13]) for (const oz of [-0.11, 0.11]) m.cone(x0 - 0.04 + ox, TH + 0.05, tz + oz, 0.025, 0.12, STONE, 4, Math.PI / 4);
    }
    m.box(x0 - 0.16, 0, z, 0.06, 0.3, 0.16, DARK).gable(x0 - 0.16, 0.3, z, 0.1, 0.08, 0.2, STONE, Math.PI / 2);
    win.addGeo(new THREE.CircleGeometry(0.1, 12).toNonIndexed(), 0xffb060, x0 - 0.002, H * 0.66, z, 1, 1, 1, 0, -Math.PI / 2, 0);
    // the cathedral close: paving before the west door and a few graves along the south side
    m.plane(x0 - 0.12, 0.008, z, 0.36, 0.9, PAVE);
    if (!m.lod) for (let i = 0; i < 6; i++) m.box(x0 + 0.3 + i * 0.18, 0, z + W / 2 + 0.46 + (i % 2) * 0.06, 0.04, 0.07, 0.015, STONE_D);
    extra.flags.push({ x: x0 - 0.04, y: TH + 0.75, z: z - 0.24, h: 0.15 });
  },
  guild(m, win, glow, x, z, lvl, P, rng) {
    const h = 0.7 + lvl * 0.15;
    m.box(x, 0, z, 0.6, h, 0.5, P.pick(P.wall));
    for (let i = 0; i < 4; i++) m.box(x, h + i * 0.07, z + 0.24, 0.56 - i * 0.14, 0.07, 0.04, STONE_D);
    m.gable(x, h, z, 0.62, 0.3, 0.52, P.pick(P.roof), Math.PI / 2);
    for (let f = 0; f < 3; f++) for (const ox of [-0.18, 0, 0.18]) win.quadV(x + ox, 0.1 + f * h * 0.3, z + 0.255, 0.07, 0.1, 0xffc070);
    m.box(x, h + 0.28, z, 0.02, 0.16, 0.02, 0xd8b030);
  },
  harbor(m, win, glow, x, z, lvl, P, rng, s, extra) {
    m.box(x, -0.12, z, 0.98, 0.16, 0.98, STONE);
    m.box(x + extra.wx * 0.8, -0.12, z + extra.wz * 0.8, extra.wx ? 0.7 : 0.3, 0.16, extra.wz ? 0.7 : 0.3, STONE_D);
    // a crane
    m.box(x - 0.25, 0.04, z - 0.25, 0.05, 0.6, 0.05, WOOD).box(x - 0.25 + extra.wx * 0.2, 0.6, z - 0.25 + extra.wz * 0.2, extra.wx ? 0.5 : 0.04, 0.04, extra.wz ? 0.5 : 0.04, WOOD);
    for (let i = 0; i < lvl * 2 + 2; i++) m.box(x + rng.range(-0.3, 0.3), 0.04, z + rng.range(-0.3, 0.3), 0.09, 0.08, 0.09, rng.chance(0.5) ? WOOD_L : 0x8a6a3a, rng.next() * 3);
    house(m, win, x + 0.25, z + 0.2, 0.34, 0.28, 0.3, 0.2, P.pick(P.wall), P.pick(P.roof), rng);
    extra.moor.push({ x: x + extra.wx * 1.4, z: z + extra.wz * 1.4, ry: extra.wx ? 0 : Math.PI / 2, big: true });
  },
  docks(m, win, glow, x, z, lvl, P, rng, s, extra) {
    m.box(x + extra.wx * 0.55, -0.05, z + extra.wz * 0.55, extra.wx ? 1.2 : 0.24, 0.07, extra.wz ? 1.2 : 0.24, WOOD_L);
    for (let i = 0; i < 4; i++) m.cyl(x + extra.wx * (0.1 + i * 0.32) + (extra.wz ? 0.13 : 0), -0.3, z + extra.wz * (0.1 + i * 0.32) + (extra.wx ? 0.13 : 0), 0.025, 0.32, WOOD, 6);
    house(m, win, x - extra.wx * 0.2, z - extra.wz * 0.2, 0.4, 0.32, 0.26, 0.2, WOOD_L, THATCH, rng, 0, false);
    extra.moor.push({ x: x + extra.wx * 0.6 + extra.wz * 0.3, z: z + extra.wz * 0.6 + extra.wx * 0.3, ry: extra.wx ? 0 : Math.PI / 2, big: false });
  },
  shipyard(m, win, glow, x, z, lvl, P, rng, s, extra) {
    m.box(x, -0.06, z, 0.98, 0.1, 0.98, WOOD_L);
    const ry = extra.wx ? 0 : Math.PI / 2;
    for (let i = 0; i < 7; i++) { const t = -0.35 + i * 0.12; const px = x + (extra.wx ? t : 0), pz = z + (extra.wz ? t : 0); m.addGeo(new THREE.TorusGeometry(0.16, 0.012, 4, 10, Math.PI).toNonIndexed(), WOOD, px, 0.2, pz, 1, 1, 1, Math.PI, ry + Math.PI / 2, 0); }
    m.box(x, 0.03, z, extra.wx ? 0.9 : 0.04, 0.03, extra.wz ? 0.9 : 0.04, WOOD);
    for (const s2 of [-1, 1]) m.box(x + (extra.wz ? s2 * 0.35 : 0), 0, z + (extra.wx ? s2 * 0.35 : 0), 0.04, 0.55, 0.04, WOOD);
    m.box(x, 0.55, z, extra.wx ? 0.04 : 0.74, 0.04, extra.wz ? 0.04 : 0.74, WOOD);
  },
  keep(m, win, glow, x, z, lvl, P, rng, s, extra) {
    // 2x2 footprint centred at x,z: a great tower on a battered plinth, string courses and flat
    // buttresses breaking up its faces, arrow slits, a forebuilding whose stair climbs to the door on
    // the first floor, and a lead roof with a watch turret behind the battlements
    const h = 1.2 + lvl * 0.35, W2 = 1.3, ST2 = mixHex(STONE, 0x8a8a78, 0.15);
    m.box(x, 0, z, W2 + 0.12, 0.16, W2 + 0.12, mixHex(STONE_D, 0x6a7058, 0.2), 0, 0.02).box(x, 0.16, z, W2 + 0.05, 0.06, W2 + 0.05, STONE_D);
    m.box(x, 0, z, W2, h, W2, ST2, 0, 0.04);
    for (const f of [0.36, 0.7]) m.box(x, h * f, z, W2 + 0.03, 0.035, W2 + 0.03, STONE_D);
    crenels(m, x, h, z, W2, W2, 0.12, STONE);
    for (const [ox, oz, ry] of [[0, W2 / 2, 0], [0, -W2 / 2, 0], [W2 / 2, 0, Math.PI / 2], [-W2 / 2, 0, Math.PI / 2]]) {
      // a flat buttress up the middle of each face, slits either side
      m.box(x + ox * 1.02, 0, z + oz * 1.02, 0.14, h * 0.96, 0.05, STONE, ry);
      if (m.lod) continue;
      for (const sd of [-0.32, 0.32]) for (let f = 0; f < 3; f++) {
        const sx = ry ? 0 : sd, sz = ry ? sd : 0;
        m.box(x + ox * 1.01 + sx, 0.35 + f * h * 0.27, z + oz * 1.01 + sz, ry ? 0.012 : 0.03, 0.1, ry ? 0.03 : 0.012, DARK);
      }
    }
    for (const [ox, oz] of [[0.65, 0.65], [-0.65, 0.65], [0.65, -0.65], [-0.65, -0.65]]) roundTower(m, win, x + ox, z + oz, 0.2, h + 0.3, P.pick(P.roof), STONE, lvl > 1);
    // the roof: lead behind the parapet, and a little turret for the watch
    m.hip(x, h, z, W2 - 0.18, 0.28, W2 - 0.18, 0x5a5e66).box(x + 0.25, h, z - 0.25, 0.26, 0.42, 0.26, STONE_D);
    crenels(m, x + 0.25, h + 0.42, z - 0.25, 0.26, 0.26, 0.06, STONE_D);
    // the forebuilding: a stair along the front face up to a door on the first floor
    m.box(x - 0.3, 0, z + 0.78, 0.5, 0.5, 0.26, ST2).box(x - 0.3, 0.5, z + 0.78, 0.54, 0.03, 0.3, STONE_D);
    for (let k = 0; k < 5; k++) m.box(x + 0.12 + k * 0.07, 0, z + 0.8, 0.07, 0.1 + k * 0.08, 0.18, STONE_D);
    m.box(x - 0.3, 0.2, z + 0.915, 0.14, 0.22, 0.012, DARK);
    m.box(x + 0.2, 0, z + 0.66, 0.2, 0.3, 0.03, DARK);
    for (const s2 of [-1, 1]) for (let f = 0; f < 3; f++) win.quadV(x + s2 * 0.3, 0.3 + f * h * 0.27, z + 0.66, 0.06, 0.1, 0xffc070);
    m.box(x + 0.25, h + 0.42, z - 0.25, 0.02, 0.4, 0.02, WOOD);
    if (extra && extra.royal) royalCastle(m, win, x, z, h, lvl, P);
  },
  palace(m, win, glow, x, z, lvl, P, rng, s, extra) {
    m.box(x, 0, z, 1.7, 0.9, 1.1, 0xe8e0d0);
    m.gable(x, 0.9, z, 1.74, 0.42, 1.16, 0x3a4a7a);
    m.box(x, 0, z + 0.6, 0.6, 1.25, 0.3, 0xe8e0d0).gable(x, 1.25, z + 0.6, 0.64, 0.3, 0.34, 0x3a4a7a, Math.PI / 2);
    for (const s2 of [-1, 1]) roundTower(m, win, x + s2 * 0.85, z - 0.5, 0.22, 1.5, 0x3a4a7a, 0xe0d8c8);
    for (let f = 0; f < 2; f++) for (let i = 0; i < 6; i++) win.quadV(x - 0.7 + i * 0.28, 0.18 + f * 0.36, z + 0.555, 0.08, 0.16, 0xffd080);
    m.box(x, 1.55, z + 0.6, 0.02, 0.45, 0.02, 0xd8b030);
    extra.flags.push({ x, y: 1.95, z: z + 0.6, h: 0.3 });
    m.plane(x, 0.01, z + 1.0, 1.0, 0.3, PAVE);
  },
  road(m, win, glow, x, z, lvl, P, rng, s, extra) {
    if (extra.city) m.plane(x, 0.012, z, 1.0, 1.0, PAVE);
    if (m.lod) return;
    const k = Math.round(x * 3 + z * 5);
    if (extra.kind !== "village" && k % 2 === 0) {
      // a lamp on an iron post at the street corner, lit at dusk
      const lx = x + (k % 4 ? 0.43 : -0.43), lz = z + 0.43;
      m.box(lx, 0, lz, 0.025, 0.3, 0.025, DARK).box(lx, 0.29, lz, 0.05, 0.012, 0.05, DARK);
      win.box(lx, 0.25, lz, 0.04, 0.045, 0.04, 0xffc070);
      if (extra.lamps) extra.lamps.push(lx, lz);
    } else if (extra.kind === "village" && Math.abs(k) % 5 === 1) {
      // a fingerpost where the lane leaves the green
      m.box(x + 0.4, 0, z + 0.4, 0.02, 0.22, 0.02, WOOD).box(x + 0.4, 0.17, z + 0.4, 0.14, 0.03, 0.008, WOOD_L, 0.6).box(x + 0.4, 0.12, z + 0.4, 0.12, 0.03, 0.008, WOOD_L, -0.5);
    }
  },
  bridge(m, win, glow, x, z, lvl, P, rng, s, extra) {
    const ry = extra.riverAxis === "V" ? 0 : Math.PI / 2;
    m.box(x, 0.02, z, 1.02, 0.08, 0.55, STONE, ry);
    m.addGeo(new THREE.TorusGeometry(0.3, 0.07, 4, 10, Math.PI).toNonIndexed(), STONE_D, x, -0.2, z, 1, 1, 1.2, 0, ry, 0);
    for (const s2 of [-1, 1]) m.box(x + (ry ? s2 * 0.26 : 0), 0.1, z + (ry ? 0 : s2 * 0.26), ry ? 0.04 : 1.0, 0.06, ry ? 1.0 : 0.04, STONE_D);
  },
};

export function horse(m, x, y, z, s, color, ry = 0) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const P = (ox, oz) => [x + c * ox * s + sn * oz * s, z - sn * ox * s + c * oz * s];
  let p = P(0, 0); m.box(p[0], y + 0.12 * s, p[1], 0.26 * s, 0.1 * s, 0.09 * s, color, ry);
  p = P(0.15, 0); m.box(p[0], y + 0.18 * s, p[1], 0.07 * s, 0.13 * s, 0.06 * s, color, ry - 0.0);
  p = P(0.19, 0); m.box(p[0], y + 0.27 * s, p[1], 0.1 * s, 0.05 * s, 0.05 * s, color, ry);
  for (const [ox, oz] of [[0.1, 0.03], [0.1, -0.03], [-0.1, 0.03], [-0.1, -0.03]]) { p = P(ox, oz); m.box(p[0], y, p[1], 0.03 * s, 0.13 * s, 0.03 * s, shade(color, 0.7), ry); }
  p = P(-0.15, 0); m.box(p[0], y + 0.1 * s, p[1], 0.03 * s, 0.1 * s, 0.03 * s, 0x1a1410, ry);
}
/* A soldier ~0.3 units tall at s=1 */
export function soldier(m, x, y, z, s, tunic, ry = 0, spear = true, kind = "inf", metal = 0x9aa0a8) {
  const skin = 0xd8b090;
  m.box(x - 0.025 * s, y, z, 0.03 * s, 0.11 * s, 0.035 * s, 0x3a3028, ry);
  m.box(x + 0.025 * s, y, z, 0.03 * s, 0.11 * s, 0.035 * s, 0x3a3028, ry);
  m.box(x, y + 0.11 * s, z, 0.09 * s, 0.11 * s, 0.05 * s, tunic, ry);
  m.sphere(x, y + 0.255 * s, z, 0.032 * s, skin, 5);
  m.cone(x, y + 0.27 * s, z, 0.036 * s, 0.045 * s, metal, 6);
  if (kind === "rng") m.addGeo(new THREE.TorusGeometry(0.07, 0.006, 3, 8, Math.PI).toNonIndexed(), WOOD, x + 0.05 * s * Math.cos(ry), y + 0.16 * s, z - 0.05 * s * Math.sin(ry), s, s, s, 0, ry + Math.PI / 2, Math.PI / 2);
  else if (spear) { m.box(x + 0.055 * s * Math.cos(ry), y, z - 0.055 * s * Math.sin(ry), 0.012 * s, 0.42 * s, 0.012 * s, WOOD); m.cone(x + 0.055 * s * Math.cos(ry), y + 0.42 * s, z - 0.055 * s * Math.sin(ry), 0.014 * s, 0.05 * s, metal, 4); }
  m.box(x - 0.055 * s * Math.cos(ry), y + 0.1 * s, z + 0.055 * s * Math.sin(ry), 0.012 * s, 0.1 * s, 0.07 * s, shade(tunic, 0.75), ry);
}
export function knight(m, x, y, z, s, tunic, ry = 0) {
  horse(m, x, y, z, s * 1.1, 0x3a2a1e, ry);
  m.box(x, y + 0.13 * s * 1.1, z, 0.26 * s, 0.07 * s, 0.1 * s, tunic, ry); // caparison
  soldier(m, x, y + 0.14 * s, z, s * 0.85, tunic, ry, true, "cav", 0xb8bcc4);
}

/* ---------- Towns ---------- */
export function buildTown(st, opts = {}) {
  CHIMNEYS = opts.lod ? null : [];
  const g = grid(st);
  const rng = new RNG(st.id * 7717 + 3);
  const P = palette(st.culture, rng);
  // a town keeps the style of the realm that built it, whoever takes it later
  if (!BUILT_BY.has(st.id)) BUILT_BY.set(st.id, ctrl(st) ?? 0);
  STYLE = archStyle(st.culture, BUILT_BY.get(st.id), Math.max(0, Math.min(1, ((st.prosperity ?? 50) - 20) / 70)));
  const L = opts.lod ? 1 : 0;
  const m = new Mesher(L), win = new Mesher(L), glow = new Mesher(L), scaf = new Mesher(L);
  const extra = { mills: [], flags: [], moor: [], lamps: opts.lod ? null : [], wx: 0, wz: 0, city: opts.city, riverAxis: g.riverAxis, kind: st.type };
  if (g.waterDir) { extra.wx = g.waterDir === "E" ? 1 : g.waterDir === "W" ? -1 : 0; extra.wz = g.waterDir === "S" ? 1 : g.waterDir === "N" ? -1 : 0; }
  const half = g.size / 2;
  const tx = (x) => x - half + 0.5;
  const season = opts.season || 0;
  // ground
  if (opts.ground !== false) for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) {
    const t = g.tiles[y * g.size + x];
    if (t === T_LAND && st.b.some((b) => b.x === x && b.y === y && (opts.city || (b.t !== "road" && b.t !== "bridge")))) m.plane(tx(x), 0.004, tx(y), 1.0, 1.0, mixHex(DIRT, 0x7a8a4a, 0.25 + rng.next() * 0.2));
  }
  // the waterfront: every dry tile at the water's edge is a quay, a stone (or, in a village, a
  // timber) block reaching down to the water, so the town ends in a clean seawall whatever the
  // detail of the land around it
  {
    const S = g.size, drop = opts.seaDrop ?? 0.45, stone = st.type !== "village";
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (g.tiles[y * S + x] !== T_LAND) continue;
      let edge = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < S && ny < S && g.tiles[ny * S + nx] === T_WATER) edge++; }
      if (!edge) continue;
      // (a village has no quay: its ground slopes down to the water, and the tile is left open as
      // beach; see fillTown)
      // a town high above the water steps down to it in battered terraces, not one sheer cliff
      // of masonry: the quay itself stands at most a storey high, and each terrace below it
      // reaches further out and sits darker with weed and wet
      const sheer = Math.min(drop, 1.1);
      if (stone) m.box(tx(x), -sheer - 0.2, tx(y), 1.0, sheer + 0.2 + 0.012, 1.0, mixHex(STONE, PAVE, 0.4));
      if (stone && drop > sheer) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= S || ny >= S || g.tiles[ny * S + nx] !== T_WATER) continue;
        const steps = Math.min(6, Math.ceil((drop - sheer) / 0.9));
        for (let k = 1; k <= steps; k++) {
          const top = -sheer - (k - 1) * ((drop - sheer) / steps), out = 0.5 + k * 0.22, h = (drop - sheer) / steps + 0.25;
          m.box(tx(x) + dx * (out - 0.11), top - h, tx(y) + dy * (out - 0.11), dx ? 0.24 : 1.0, h, dy ? 0.24 : 1.0, mixHex(STONE_D, 0x4a5a48, Math.min(0.6, k * 0.12)));
        }
      }
      if (stone) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= S || ny >= S || g.tiles[ny * S + nx] !== T_WATER) continue;
        // a low parapet and mooring bollards along the quay's edge
        m.box(tx(x) + dx * 0.46, 0, tx(y) + dy * 0.46, dx ? 0.08 : 1.0, 0.06, dy ? 0.08 : 1.0, STONE_D);
        if ((x + y) % 2) m.cyl(tx(x) + dx * 0.36 + dy * 0.2, 0, tx(y) + dy * 0.36 + dx * 0.2, 0.035, 0.08, STONE_D, 6);
        // the life of the quay where nothing is built: cargo waiting, nets drying, rope coiled
        if (!opts.lod && !st.b.some((b) => b.x === x && b.y === y && b.t !== "road")) {
          const hq = (x * 73 + y * 151 + st.id * 17) % 7, qx = tx(x) + dx * 0.33, qz = tx(y) + dy * 0.33, ry = dx ? Math.PI / 2 : 0;
          const sx = dy, sz = dx; // along the quay
          if (hq === 0 || hq === 3) {
            for (let k = 0; k < 3; k++) m.box(qx + sx * (k * 0.13 - 0.2), k === 2 ? 0.1 : 0, qz + sz * (k * 0.13 - 0.2) + (k === 2 ? 0 : 0), 0.11, 0.1, 0.11, k % 2 ? WOOD : WOOD_L, ry + k * 0.2);
            for (let k = 0; k < 2; k++) m.cyl(qx + sx * (0.2 + k * 0.1), 0, qz + sz * (0.2 + k * 0.1), 0.045, 0.1, WOOD, 7);
          } else if (hq === 1) {
            for (const o of [-0.25, 0.25]) m.box(qx + sx * o, 0, qz + sz * o, 0.02, 0.16, 0.02, WOOD);
            m.box(qx, 0.08, qz, dx ? 0.01 : 0.48, 0.09, dy ? 0.01 : 0.48, 0x3a4a3a);
            m.cyl(qx - sx * 0.1 - dx * 0.12, 0, qz - sz * 0.1 - dy * 0.12, 0.06, 0.025, 0x8a7a50, 8);
          } else if (hq === 5) {
            m.box(qx, 0, qz, 0.3, 0.07, 0.2, WOOD_L, ry).cyl(qx + sx * 0.25, 0, qz + sz * 0.25, 0.05, 0.03, 0x8a7a50, 8);
            m.box(qx - sx * 0.25, 0, qz - sz * 0.25, 0.12, 0.08, 0.12, 0xc8b088, ry);
          }
        }
      } else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, out = nx < 0 || ny < 0 || nx >= S || ny >= S;
        if (out || g.tiles[ny * S + nx] !== T_WATER) continue;
        // a village has no seawall: the strand slopes down into the water, and here and there a
        // plank jetty runs out for the fishing boats
        if ((x * 7 + y * 3) % 5 === 0) {
          const a0 = 0.3, a1 = 1.35, L = a1 - a0, mid = (a0 + a1) / 2;
          m.box(tx(x) + dx * mid, -drop + 0.05, tx(y) + dy * mid, dx ? L : 0.16, 0.03, dy ? L : 0.16, WOOD_L);
          for (let t = a0 + 0.15; t < a1; t += 0.35) for (const sd of [-0.07, 0.07]) m.cyl(tx(x) + dx * t + dy * sd, -drop - 0.2, tx(y) + dy * t + dx * sd, 0.02, 0.28, WOOD, 5);
        }
      }
    }
  }
  // the plaza, and the streets winding out from it (the city view keeps its tiles square, for building on)
  const ring = townRing(st, g);
  extra.ring = opts.city ? null : ring;
  // inside a castle's walls the ward is beaten earth, worn by hooves and carts, not lawn: one
  // irregular floor following the ring, a little inside the walls
  if (st.type === "castle" && !opts.city && !opts.lod && !g.waterDir) {
    const sh = new THREE.Shape(ring.pts.map(([px2, pz2]) => new THREE.Vector2(px2 * 0.9, -pz2 * 0.9)));
    m.addGeo(new THREE.ShapeGeometry(sh).toNonIndexed(), mixHex(DIRT, 0x7a8a4a, 0.28), tx(half - 0.5), 0.003, tx(half - 0.5), 1, 1, 1, -Math.PI / 2, 0, 0);
  }
  if (opts.city) m.plane(tx(g.cx), 0.01, tx(g.cy), 1.0, 1.0, PAVE);
  else {
    square(m, g, tx, new RNG(st.id * 991 + 5), st.type === "city" || opts.capital ? "city" : st.type, Math.max(0, Math.min(1, (st.prosperity || 50) / 100)));
    streets(m, st, g, tx, st.type === "city" || opts.capital);
  }
  {
    const px = tx(g.cx), pz = tx(g.cy);
    if (st.type === "city" || opts.capital) {
      // a fountain: an octagonal basin, a column and a bowl spilling into it
      m.cyl(px, 0, pz, 0.3, 0.07, STONE, 8).cyl(px, 0.068, pz, 0.27, 0.004, 0x4a7aa0, 8);
      m.cyl(px, 0, pz, 0.04, 0.24, STONE_D, 8).cyl(px, 0.2, pz, 0.12, 0.03, STONE, 8, 0.06).cyl(px, 0.226, pz, 0.1, 0.004, 0x5a8ab0, 8).cone(px, 0.23, pz, 0.025, 0.08, STONE, 6);
    } else if (st.type !== "village") m.cyl(px, 0, pz, 0.14, 0.12, STONE, 10).cyl(px, 0.12, pz, 0.08, 0.04, 0x4a7aa0, 10);
    else {
      well(m, px, pz); // the village well, with its little roof
      // and a lantern on a post beside it, the one light on the green after dark
      if (!opts.lod) { m.box(px + 0.42, 0, pz - 0.2, 0.025, 0.32, 0.025, WOOD).box(px + 0.42, 0.31, pz - 0.2, 0.1, 0.015, 0.015, WOOD); win.box(px + 0.46, 0.24, pz - 0.2, 0.04, 0.05, 0.04, 0xffc070); if (extra.lamps) extra.lamps.push(px + 0.46, pz - 0.2); }
    }
    if (st.charter && !opts.lod) charterSigns(m, st.charter, px, pz, new RNG(st.id * 313 + 9), P, st.type === "village");
  }
  // the seat of a crowned realm builds its keep into a royal castle
  extra.royal = !!opts.capital && !opts.minor;
  for (const b of st.b) {
    if (isPerimeter(b.t)) continue;
    const d = BUILDINGS[b.t];
    const sz = d.size || 1;
    const cx = tx(b.x) + (sz - 1) / 2, cz = tx(b.y) + (sz - 1) / 2;
    const fn = B[b.t];
    if (!fn) continue;
    if (b.prog && !b.upg) {
      // under construction: foundations and scaffolding
      const prog = 1 - b.prog / Math.max(1, b.total || d.days);
      m.box(cx, 0, cz, 0.8 * sz, 0.04, 0.8 * sz, STONE_D);
      const hh = 0.15 + prog * 0.45 * sz;
      m.box(cx, 0.04, cz, 0.66 * sz, hh * 0.7, 0.66 * sz, mixHex(P.wall[0], 0xb0a080, 0.4));
      for (const [ox, oz] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) scaf.box(cx + ox * sz, 0, cz + oz * sz, 0.03, hh + 0.12, 0.03, WOOD_L);
      for (let k = 1; k < 3; k++) { scaf.box(cx, (hh / 3) * k, cz + 0.4 * sz, 0.8 * sz, 0.02, 0.03, WOOD_L); scaf.box(cx, (hh / 3) * k, cz - 0.4 * sz, 0.8 * sz, 0.02, 0.03, WOOD_L); }
      scaf.box(cx + 0.25, 0, cz + 0.25, 0.14, 0.08, 0.14, 0xb8b0a0).box(cx - 0.3, 0, cz + 0.3, 0.2, 0.05, 0.08, WOOD_L);
      continue;
    }
    if (d.coast) {
      // quays and piers face the water this building actually stands beside
      const gw = extra.wx, gz2 = extra.wz;
      for (const [dx, dy] of [[gw, gz2], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!dx && !dy) continue;
        const nx = b.x + (dx > 0 ? sz : dx < 0 ? -1 : 0), ny = b.y + (dy > 0 ? sz : dy < 0 ? -1 : 0);
        if (nx >= 0 && ny >= 0 && nx < g.size && ny < g.size && g.tiles[ny * g.size + nx] === T_WATER) { extra.wx = dx; extra.wz = dy; break; }
      }
      fn(m, win, glow, cx, cz, b.lvl, P, rng, season, extra);
      extra.wx = gw; extra.wz = gz2;
      continue;
    }
    fn(m, win, glow, cx, cz, b.lvl, P, rng, season, extra);
  }
  // ---- the life between the great buildings (on the map, and in the city view of a town that is
  //      not yours; in your own towns the city view leaves the ground free to build on)
  if (!opts.city || opts.fill) fillTown(st, g, m, win, P, rng, tx, extra, season, opts);
  // ---- defences on the perimeter
  const walls = st.b.filter((b) => b.t === "walls" && !b.prog).reduce((a, b) => a + b.lvl, 0) + (st.type === "castle" ? 1 : 0);
  const towers = st.b.filter((b) => b.t === "tower" && !b.prog).reduce((a, b) => a + b.lvl, 0);
  const gate = st.b.some((b) => b.t === "gatehouse" && !b.prog);
  if (walls > 0 && !opts.city) ringWalls(m, win, st, g, ring, P, rng, walls, towers, gate);
  else if (walls > 0) {
    const R = half - 0.15;
    const H = walls === 1 ? 0.45 : walls === 2 ? 0.75 : 1.05;
    const mat = walls === 1 ? WOOD : STONE;
    const thick = walls === 1 ? 0.1 : 0.22;
    // the walls follow the dry land of the plan: along each side they run over land tiles only,
    // stopping at the water's edge in a waterfront tower, with the gate on dry ground
    const S = g.size;
    const landAt = (x, y) => x >= 0 && y >= 0 && x < S && y < S && g.tiles[y * S + x] !== T_WATER;
    const sides = [["N", 0, -R, 0, (k) => [k, 0]], ["S", 0, R, 0, (k) => [k, S - 1]], ["W", -R, 0, Math.PI / 2, (k) => [0, k]], ["E", R, 0, Math.PI / 2, (k) => [S - 1, k]]];
    const ends = [];
    for (const [, x, z, ry, tileOf] of sides) {
      // runs of consecutive land tiles along this side
      const runs = [];
      let a0 = -1;
      for (let k = 0; k <= S; k++) {
        const land = k < S && landAt(...tileOf(k)) && g.tiles[tileOf(k)[1] * S + tileOf(k)[0]] !== T_RIVER;
        if (land && a0 < 0) a0 = k;
        if (!land && a0 >= 0) { runs.push([a0, k - 1]); a0 = -1; }
      }
      // the gate: in the run through the middle of the side, or else the longest run
      const midK = (S >> 1) - 1;
      let gateRun = runs.find(([p, q]) => p <= midK && q >= midK + 1);
      if (!gateRun) gateRun = runs.filter(([p, q]) => q - p >= 3).sort((u, v) => (v[1] - v[0]) - (u[1] - u[0]))[0];
      for (const run of runs) {
        const a = Math.max(-R, run[0] - half), b2 = Math.min(R, run[1] + 1 - half);
        if (b2 - a < 0.3) continue;
        const gk = run === gateRun ? (run[0] <= midK && run[1] >= midK + 1 ? 0 : (run[0] + run[1] + 1) / 2 - half) : null;
        const segs = gk == null ? [[a, b2]] : [[a, gk - 0.4], [gk + 0.4, b2]];
        for (const [sa, sb] of segs) {
          if (sb - sa < 0.05) continue;
          const mid = (sa + sb) / 2, len = sb - sa;
          const px = ry ? x : mid, pz = ry ? mid : z;
          if (walls === 1) { for (let t = sa; t < sb; t += 0.12) m.cyl(ry ? x : t + 0.06, 0, ry ? t + 0.06 : z, 0.055, H + (rng.next() * 0.06), WOOD, 5); }
          else { m.box(px, 0, pz, ry ? thick : len, H, ry ? len : thick, mat, 0, 0.03); m.merlons(px, H, pz, len, ry ? Math.PI / 2 : 0, thick * 0.5, 0.09, mat); }
        }
        // where the wall meets water (not a corner of the plan), it ends in a tower on the shore
        for (const [e, k] of [[a, run[0]], [b2, run[1]]]) if (k !== 0 && k !== S - 1) ends.push([ry ? x : e, ry ? e : z]);
        if (gk == null) continue;
        const gx = ry ? x : gk, gz = ry ? gk : z;
        if (gate || walls >= 2) {
          for (const s2 of [-1, 1]) roundTower(m, win, gx + (ry ? 0 : s2 * 0.45), gz + (ry ? s2 * 0.45 : 0), 0.2, H + 0.35, P.pick(P.roof), STONE, false);
          m.box(gx, H * 0.55, gz, ry ? thick + 0.08 : 0.8, H * 0.45 + 0.1, ry ? 0.8 : thick + 0.08, STONE);
          if (gate) m.box(gx, H + 0.1, gz, ry ? 0.5 : 0.9, 0.35, ry ? 0.9 : 0.5, STONE_D).gable(gx, H + 0.45, gz, ry ? 0.5 : 0.9, 0.3, ry ? 0.9 : 0.5, P.pick(P.roof), ry ? Math.PI / 2 : 0);
        } else for (const s2 of [-1, 1]) m.box(gx + (ry ? 0 : s2 * 0.42), 0, gz + (ry ? s2 * 0.42 : 0), 0.14, H + 0.2, 0.14, mat);
      }
    }
    for (const [x, z] of ends) {
      if (walls === 1) m.box(x, 0, z, 0.26, H + 0.25, 0.26, WOOD);
      else roundTower(m, win, x, z, 0.24, H + 0.4, P.pick(P.roof), STONE, true);
    }
    // corner towers, where the corner of the plan is dry land
    const corners = [[-R, -R, 0, 0], [R, -R, S - 1, 0], [-R, R, 0, S - 1], [R, R, S - 1, S - 1]];
    corners.forEach(([x, z, cx2, cy2], i) => {
      if (!landAt(cx2, cy2)) return;
      if (walls === 1) m.box(x, 0, z, 0.3, H + 0.35, 0.3, WOOD).box(x, H + 0.35, z, 0.38, 0.05, 0.38, WOOD_L);
      else roundTower(m, win, x, z, 0.28, H + 0.45 + (i < towers ? 0.3 : 0), P.pick(P.roof), STONE, i < towers);
    });
    // extra towers along the walls
    for (let i = 4; i < towers + 4 && i < 8; i++) { const [x, z] = [[0, -R], [0, R], [-R, 0], [R, 0]][i - 4]; void x; void z; }
  } else if (towers) {
    roundTower(m, win, tx(g.cx) + 1.2, tx(g.cy) - 1.2, 0.22, 1.0, P.pick(P.roof));
  }
  // flags on the keep and gates
  const keepB = st.b.find((b) => b.t === "keep" && !b.prog);
  if (keepB && extra.royal) { const kh = 1.2 + keepB.lvl * 0.35; extra.flags.push({ x: tx(keepB.x) + 0.5 - 0.18, y: kh + 0.28 + 0.9 + keepB.lvl * 0.15 + 0.9, z: tx(keepB.y) + 0.5 + 0.18, h: 0.4 }); }
  else if (keepB) extra.flags.push({ x: tx(keepB.x) + 0.75, y: 1.2 + keepB.lvl * 0.35 + 0.8, z: tx(keepB.y) + 0.25, h: 0.32 });
  if (!keepB && st.type !== "village") extra.flags.push({ x: tx(g.cx), y: 0.9, z: tx(g.cy), h: 0.22, pole: true });
  if (st.type === "village") extra.flags.push({ x: tx(g.cx) + 0.3, y: 0.7, z: tx(g.cy), h: 0.18, pole: true });
  const chimneys = CHIMNEYS || [];
  CHIMNEYS = null;
  return { geo: m.count ? m.build() : null, win: win.count ? win.build() : null, glow: glow.count ? glow.build() : null, scaf: scaf.count ? scaf.build() : null, ...extra, size: g.size, grid: g, chimneys };
}

/* Residential lanes, market stalls, gardens, orchards, haystacks and pens fill the empty tiles of
   a town plan on the world map, so a busy city reads as a city and a poor village as a village.
   Density follows population and prosperity; rich towns build in stone, poor ones in wattle.
   On top of that every town tells the story of its trade: fishing villages dry nets and turn
   boats over on the shore, mining towns pile spoil and push ore carts, garrison towns drill at
   straw men and archery butts, trading towns stack crates under awnings, and a capital hangs its
   banners round the square and plants walled gardens. Wealth adds flower boxes, signs and
   paving; poverty and unrest leave rubble, weeds and a roofless house or two. */
function fillTown(st, g, m, win, P, rng, tx, extra, season, opts = {}) {
  const S = g.size, used = new Uint8Array(S * S);
  for (const b of st.b) { const sz = (BUILDINGS[b.t] && BUILDINGS[b.t].size) || 1; for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) { const x = b.x + dx, y = b.y + dy; if (x < S && y < S) used[y * S + x] = 1; } }
  used[g.cy * S + g.cx] = 1;
  const city = st.type === "city", castle = st.type === "castle", village = st.type === "village";
  const walls = st.b.some((b) => b.t === "walls") || castle;
  const wealth = Math.max(0, Math.min(1, (st.prosperity || 50) / 100));
  const crowd = Math.max(opts.capital && !opts.minor ? 0.55 : opts.capital ? 0.3 : st.type === "village" ? 0.4 : 0.2, Math.min(1, st.pop / (city ? 4200 : 1400)));
  const neglect = Math.max(0, Math.min(1, (0.42 - wealth) * 2.5 + ((st.unrest || 0) - 35) / 80 + (st.besieged || st.occ != null ? 0.3 : 0)));
  const R = S / 2;
  const fr = new RNG(st.id * 4099 + 11);
  const stalls = [0xb03030, 0x2a5a9a, 0xd0a030, 0x3a7a3a, 0xe8e0d0, 0x7a3a8a];
  const flowers = [0xd04040, 0xe0c040, 0xe878a8, 0xf0f0e0, 0x9060c0];
  const capital = !!opts.capital;
  const trade = townCharacter(st, capital).replace("capital:", "");
  extra.character = (capital ? "capital " : "") + trade;
  const lod = m.lod;
  const rot = (ox, oz, ry) => [Math.cos(ry) * ox + Math.sin(ry) * oz, -Math.sin(ry) * ox + Math.cos(ry) * oz];
  // which tiles touch the water (for the fishing shore) and how far they sit from the square
  const shore = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = g.tiles[(y + dy) * S + (x + dx)]; if (t === T_WATER || t === T_RIVER) return true; } return false; };
  let houses = 0, wells = 0, shrine = false;
  const maxHouses = (city ? 150 : castle ? 70 : village ? 30 : 50) + (capital ? (opts.minor ? 20 : 50) : 0);
  // banners at the corners of the square: a capital flies more of them the greater its realm
  const wantBanners = lod ? 0 : capital ? 2 + Math.min(2, Math.floor((opts.power || 0) / 4)) : city && wealth > 0.6 ? 1 : 0;
  const corners = [[0.46, 0.46], [-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46]];
  for (let k = 0; k < wantBanners; k++) extra.flags.push({ x: tx(g.cx) + corners[k][0], y: 1.0 + (capital ? 0.2 : 0), z: tx(g.cy) + corners[k][1], h: 0.16, pole: true });
  // ---- districts: what stands nearby decides what a block of the town becomes
  const near = (types, x, y, r) => st.b.some((b) => b.x >= 0 && !b.prog && types.includes(b.t) && Math.abs(b.x - x) <= r && Math.abs(b.y - y) <= r);
  const seaSide = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.tiles[(y + dy) * S + (x + dx)] === T_WATER) return true; return false; };
  const district = (x, y, dc) => {
    if (near(["keep", "palace", "guild"], x, y, 1) || (capital && !opts.minor && dc < 3.3)) return "noble";
    if (near(["church", "cathedral"], x, y, 1)) return "close";
    if (seaSide(x, y) || near(["harbor", "docks", "shipyard", "warehouse", "fishery"], x, y, 1)) return "harbour";
    if (near(["blacksmith", "foundry", "armorer", "workshop", "lumber", "quarry", "mine"], x, y, 1)) return "craft";
    if (near(["barracks", "range", "stable"], x, y, 1)) return "garrison";
    if (near(["farm", "pasture", "mill"], x, y, 1) || (village && dc > R * 0.5) || (!walls && dc > R * 0.75)) return "farm";
    if (!village && dc < 3.7) return "market";
    return "home";
  };
  // which way a block faces: toward the street beside it, else toward the square
  const isStreet = (x, y) => (x === g.cx && y === g.cy) || st.b.some((b) => b.x === x && b.y === y && (b.t === "road" || b.t === "bridge"));
  const facing = (x, y) => {
    if (isStreet(x, y - 1) || isStreet(x, y + 1)) return 0;
    if (isStreet(x - 1, y) || isStreet(x + 1, y)) return Math.PI / 2;
    return Math.abs(x - g.cx) > Math.abs(y - g.cy) ? Math.PI / 2 : 0;
  };
  // ---- landmarks round the square, by the town's rank: a town hall with its bell tower, a covered
  // market hall, and in a great capital a cathedral
  const marks = [];
  if (!village) {
    if (city || capital) marks.push("hall");
    if ((city && wealth > 0.4) || capital || trade === "trade") marks.push("market");
    if (capital && !opts.minor && (city || st.pop > 2500)) marks.push("cathedral");
  }
  const markAt = new Map();
  if (marks.length) {
    const free = [];
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
      const i = y * S + x, dc = Math.hypot(x - g.cx, y - g.cy);
      if (!used[i] && g.tiles[i] === T_LAND && dc >= 2.2 && dc < 4.2 && !seaSide(x, y)) free.push([dc + fr.next() * 0.6, x, y]);
    }
    free.sort((a, b) => a[0] - b[0]);
    for (const k of marks) { const f = free.shift(); if (f) { markAt.set(f[2] * S + f[1], k); } }
  }
  const stoneStreet = city || capital || wealth > 0.65;
  const lane = (cx, cz, ry, w) => { if (!lod) m.plane(cx, 0.006, cz, ry ? w : 1.0, ry ? 1.0 : w, stoneStreet ? mixHex(PAVE, DIRT, 0.5) : DIRT); };
  // one house, with the trimmings of its street
  const dwelling = (hx, hz, w, d, hgt, ry, dist, shop) => {
    if (ring) { ry += fr.range(-0.11, 0.11); hx += fr.range(-0.025, 0.025); hz += fr.range(-0.025, 0.025); }
    const stone = dist === "noble" ? fr.chance(0.75) : city || capital ? fr.chance(0.2 + wealth * 0.45) : fr.chance(wealth * 0.2);
    if (!lod && fr.chance(neglect * 0.22)) {
      const wc = mixHex(P.pick(P.wall), 0x6a6050, 0.5);
      for (const [ox, oz, ww, dd] of [[0, d / 2, w, 0.035], [0, -d / 2, w * 0.6, 0.035], [w / 2, 0, 0.035, d], [-w / 2, 0, 0.035, d * 0.7]]) { const [rx, rz] = rot(ox, oz, ry); m.box(hx + rx, 0, hz + rz, ww, hgt * fr.range(0.4, 0.9), dd, wc, ry); }
      rubble(m, fr, hx, hz, 0.1);
      return;
    }
    const wallC = stone ? mixHex(STONE, P.pick(P.wall), 0.35) : village && wealth < 0.45 ? mixHex(P.pick(P.wall), 0x9a8058, 0.4) : P.pick(P.wall);
    const roofC = (village || dist === "farm") && wealth < 0.6 ? mixHex(THATCH, P.pick(P.roof), 0.25) : P.pick(P.roof);
    // no two roofs weathered alike: a little lighter or darker, and on the poorer houses a patch of
    // moss or a sun-bleached thatch
    let rc = shade(roofC, fr.range(0.84, 1.1));
    if (fr.chance(0.12 + neglect * 0.3)) rc = mixHex(rc, fr.chance(0.5) ? 0x5a6a3a : 0xb8a878, fr.range(0.12, 0.3));
    house(m, win, hx, hz, w, d, hgt, Math.min(0.3, hgt * 0.6), shade(wallC, fr.range(0.92, 1.05)), rc, fr, ry, !stone);
    if (lod) return;
    // a jettied upper storey on a tall timber house
    if (!stone && hgt > 0.42 && fr.chance(0.5)) m.box(hx, hgt * 0.55, hz, w + 0.04, hgt * 0.45, d + 0.05, wallC, ry);
    if (fr.chance(wealth * 0.6 - neglect * 0.5)) { const [rx, rz] = rot(0, d / 2 + 0.02, ry); m.box(hx + rx, 0.075, hz + rz, w * 0.6, 0.025, 0.03, WOOD, ry).box(hx + rx, 0.1, hz + rz, w * 0.55, 0.02, 0.025, fr.pick(flowers), ry); }
    if (shop) {
      // a shopfront: an awning in the stall colours, a hanging sign, goods by the door
      const [ax, az] = rot(0, d / 2 + 0.06, ry);
      m.box(hx + ax, 0.15, hz + az, w * 0.8, 0.014, 0.1, fr.pick(stalls), ry);
      if (fr.chance(0.6)) { const [sx2, sz2] = rot(w * 0.42, d / 2 + 0.05, ry); m.box(hx + sx2, 0.22, hz + sz2, 0.012, 0.012, 0.07, DARK, ry).box(hx + sx2, 0.16, hz + sz2, 0.05, 0.05, 0.01, fr.pick([0xb08030, 0x8a3020, 0x3a5a8a, 0x5a7a3a]), ry); }
      if (fr.chance(0.5)) { const [bx2, bz2] = rot(-w * 0.3, d / 2 + 0.07, ry); m.cyl(hx + bx2, 0, hz + bz2, 0.03, 0.07, WOOD, 6); }
    } else if (fr.chance(0.18)) { const [rx, rz] = rot(-w * 0.4, d / 2 + 0.05, ry); m.box(hx + rx, 0, hz + rz, 0.1, 0.06, 0.05, WOOD_L, ry); } // firewood by the door
  };
  // a block of terraced houses: two rows back to back down an alley, each row facing its street
  const terrace = (cx, cz, ry, dist, n) => {
    lane(cx, cz, ry, 0.16 + fr.range(0, 0.06));
    const shopRow = dist === "market";
    const tall = (city || capital ? 0.38 : 0.26) * (dist === "noble" ? 1.2 : 1) * (0.85 + wealth * 0.3);
    const wide = 0.96 / n;
    for (const side of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        if (fr.chance(0.08 + (1 - crowd) * 0.25)) continue; // a yard between the houses
        const along = -0.48 + wide * (k + 0.5), across = side * (0.27 + (ring ? fr.range(-0.035, 0.02) : 0));
        const [ox, oz] = rot(along, across, ry);
        const hgt = tall * fr.range(0.85, 1.3);
        dwelling(cx + ox, cz + oz, wide - 0.015, 0.32, hgt, ry + (side > 0 ? 0 : Math.PI), dist, shopRow && fr.chance(0.7));
      }
    }
    // washing hung across the alley
    if (!lod && fr.chance(0.25)) { const [ax, az] = rot(fr.range(-0.3, 0.3), 0, ry); m.box(cx + ax, 0.24, cz + az, ry ? 0.3 : 0.006, 0.006, ry ? 0.006 : 0.3, 0xd8d0c0, 0); for (const o of [-0.06, 0.05]) { const [bx2, bz2] = rot(o, 0, ry + Math.PI / 2); m.box(cx + ax + bx2, 0.18, cz + az + bz2, 0.05, 0.06, 0.006, fr.pick([0xe8e0d0, 0x8a3a3a, 0x3a5a8a]), ry + Math.PI / 2); } }
  };
  // fill from the square outward, so the budget of houses packs the heart of the town and the
  // gardens, orchards and yards lie toward the walls
  // (with the town's ring, "outward" means toward the ring, so the houses pack its shape)
  const ring = extra.ring;
  const inRing = (x, y) => (ring ? ring.inside(tx(x), tx(y)) : 9);
  const order = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) order.push([(ring ? Math.hypot(x - g.cx, y - g.cy) * R / Math.max(1, ring.rAt(tx(x), tx(y))) : Math.hypot(x - g.cx, y - g.cy)) + fr.next() * 1.2, x, y]);
  order.sort((a, b) => a[0] - b[0]);
  let drills = 0;
  for (const [, x, y] of order) {
    const i = y * S + x;
    if (used[i] || g.tiles[i] !== T_LAND) continue;
    // a village's strand: the tiles at the water's edge are left as open beach (the ground there
    // slopes down to the sea, see the terrain), with only a boat drawn up now and then
    if (village && (seaSide(x, y) || (opts.landAt && opts.landAt(tx(x), tx(y)) < -0.25))) { if (!lod && fr.chance(0.3)) m.hull(tx(x) + fr.range(-0.2, 0.2), 0.02, tx(y) + fr.range(-0.2, 0.2), 0.32, 0.12, 0.06, WOOD, fr.next() * 6.28); continue; }
    // beyond a village's core the open fields begin (drawn with the countryside), so the plan
    // leaves that ground to them rather than scattering pens and garden plots over it
    if (village && !opts.city && !opts.fill && Math.hypot(x - g.cx, y - g.cy) > S * VILLAGE_CORE + 0.5) continue;
    // so too beyond a town's ring: its faubourgs and fields are the countryside's
    if (!village && ring && !opts.city && !opts.fill && inRing(x, y) < -0.75) continue;
    const ins = inRing(x, y);
    if (ring ? walls && Math.abs(ins) < 0.62 : walls && (x === 0 || y === 0 || x === S - 1 || y === S - 1)) continue;
    const dc = Math.hypot(x - g.cx, y - g.cy);
    const cx = tx(x), cz = tx(y);
    const mk = markAt.get(i);
    if (mk) { landmark(m, win, mk, cx, cz, Math.atan2(g.cx - x, g.cy - y), P, fr, wealth); continue; }
    // the square: market stalls, and the realm's banners on tall poles
    if (!village && dc < (city || capital ? 1.9 : 1.5)) {
      if (!lod && !ring) m.plane(cx, 0.006, cz, 1.0, 1.0, mixHex(PAVE, DIRT, 0.35 - wealth * 0.25));
      if (fr.chance(0.75 - neglect * 0.4)) {
        const n = trade === "trade" || capital ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const sx = cx + fr.range(-0.3, 0.3), sz = cz + fr.range(-0.3, 0.3), ry = ring ? fr.next() * Math.PI : Math.round(fr.next() * 4) * Math.PI / 2;
          m.box(sx, 0, sz, 0.26, 0.12, 0.18, WOOD_L, ry).gable(sx, 0.16, sz, 0.32, 0.07, 0.24, fr.pick(stalls), ry);
          if (!lod) { const [ox, oz] = rot(0, 0.14, ry); m.box(sx + ox, 0, sz + oz, 0.07, 0.06, 0.07, WOOD, ry).sphere(sx + ox, 0.08, sz + oz, 0.03, fr.pick([0xc04020, 0xd0a030, 0x6a9a3a]), 4, 0.6); }
        }
      } else if (!lod) { // benches and a horse trough at the edge of the square
        m.box(cx - 0.25, 0, cz + 0.3, 0.26, 0.05, 0.07, WOOD_L).box(cx + 0.25, 0, cz - 0.3, 0.3, 0.06, 0.1, STONE_D).box(cx + 0.25, 0.06, cz - 0.3, 0.26, 0.005, 0.07, 0x3a5a70);
      }
      continue;
    }
    // beyond the ring (or the walls on it) the town thins into gardens and cottages
    const dist = ring && ins < 0 ? "farm" : district(x, y, dc);
    const ry = facing(x, y);
    const nearF = dc / R;
    const denseD = dist === "home" || dist === "market" || dist === "noble" || dist === "harbour";
    let p = (city ? 1.05 : castle ? 0.8 : village ? 0.95 : 0.7) * crowd * (1.3 - nearF * (village ? 0.9 : 0.5)) * (capital ? 1.2 : 1);
    if (ring && ins < 0) p *= walls ? 0.45 : 0.6;
    // inside walls every yard is precious: the town packs itself in
    else if (walls && ins > 0.6) p *= 1.55;
    if (dist === "farm") p *= village ? (dc < R * 0.6 ? 1.3 : 0.6) : 0.35; else if (dist === "close" || dist === "garrison") p *= 0.3; else if (dist === "craft") p *= 0.7;
    if (houses < maxHouses && fr.next() < p) {
      if ((city || capital || (castle && crowd > 0.5)) && denseD) {
        terrace(cx, cz, ry, dist, dist === "noble" ? 2 : 3);
        houses += 2; // the budget counts lots: a block of six terraced houses fills two
      } else if (dist === "harbour" && !village) {
        // a warehouse on the quay: long, tall, with a hoist beam over the loading door
        const wc = mixHex(STONE, P.pick(P.wall), 0.25), L2 = fr.range(0.6, 0.8), h2 = fr.range(0.36, 0.5);
        m.box(cx, 0, cz, L2, h2, 0.42, wc, ry).gable(cx, h2, cz, L2 + 0.06, 0.2, 0.48, P.pick(P.roof), ry);
        if (!lod) { const [ax, az] = rot(0, 0.24, ry); m.box(cx + ax, h2 - 0.04, cz + az, 0.03, 0.03, 0.14, WOOD, ry).box(cx + ax * 0.92, 0.04, cz + az * 0.92, 0.12, 0.18, 0.01, DARK, ry); for (let k = 0; k < 3; k++) { const [bx2, bz2] = rot(fr.range(-0.3, 0.3), 0.36, ry); m.box(cx + bx2, 0, cz + bz2, 0.08, 0.08, 0.08, fr.chance(0.5) ? WOOD_L : 0xc8b890, fr.range(0, 1)); } }
        houses++;
      } else if (dist === "craft" && !lod) {
        // a workshop: the house, a lean-to over the bench, timber stacked and a chopping block
        dwelling(cx - 0.12, cz, 0.36, 0.3, fr.range(0.24, 0.34), ry, dist, false);
        const [lx, lz] = rot(0.3, 0, ry);
        m.box(cx + lx, 0, cz + lz, 0.02, 0.16, 0.02, WOOD).box(cx + lx, 0.16, cz + lz, 0.22, 0.015, 0.26, P.pick(P.roof), ry).box(cx + lx, 0, cz + lz, 0.16, 0.07, 0.08, WOOD_L, ry);
        for (let k = 0; k < 3; k++) { const [tx2, tz2] = rot(-0.2 + k * 0.03, -0.32, ry); m.box(cx + tx2, k * 0.025, cz + tz2, 0.3, 0.025, 0.025, WOOD_L, ry); }
        m.cyl(cx + lx * 0.4, 0, cz - 0.3, 0.035, 0.05, WOOD, 6);
        houses++;
      } else if (dist === "farm") {
        // a cottage with its garden plot, a fence round it and a hay rick
        const [hx, hz] = rot(-0.18, 0.1, ry);
        dwelling(cx + hx, cz + hz, fr.range(0.36, 0.46), fr.range(0.28, 0.34), fr.range(0.22, 0.3), ry, dist, false);
        if (!lod) {
          const gc = season === 3 ? 0xd8dce0 : season === 2 ? 0x8a7a3a : 0x5a8a34;
          const [gx, gz] = rot(0.24, -0.1, ry);
          for (let k = 0; k < 3; k++) { const [ox, oz] = rot(-0.08 + k * 0.08, 0, ry); m.box(cx + gx + ox, 0, cz + gz + oz, 0.05, 0.03, 0.4, k % 2 ? gc : mixHex(gc, DIRT, 0.5), ry); }
          for (const [ox, oz, w2, d2] of [[0, -0.46, 0.92, 0.02], [0.46, 0, 0.02, 0.92], [0, 0.46, 0.92, 0.02]]) { const [fx, fz] = rot(ox, oz, ry); m.box(cx + fx, 0, cz + fz, ry ? d2 : w2, 0.05, ry ? w2 : d2, WOOD_L); }
          if (fr.chance(0.5)) { const [kx, kz] = rot(0.3, 0.3, ry); m.cone(cx + kx, 0.04, cz + kz, 0.09, 0.14, THATCH, 6).cyl(cx + kx, 0, cz + kz, 0.09, 0.04, THATCH, 6); }
        }
        houses++;
      } else {
        // a lane of one to three houses on the tile
        const n = city || capital ? fr.int(2, 3) : fr.int(1, 2);
        lane(cx, cz, ry, 0.14);
        for (let k = 0; k < n && houses < maxHouses; k++) {
          const w = fr.range(0.26, 0.36) * (city ? 1 : 0.9), d = fr.range(0.24, 0.32);
          const hgt = (city || capital ? fr.range(0.3, 0.5) : fr.range(0.2, 0.3)) * (0.85 + wealth * 0.3);
          const off = (k - (n - 1) / 2) * 0.33, side = k % 2 ? 1 : -1;
          const [ox, oz] = rot(off, side * 0.24 + fr.range(-0.04, 0.04), ry);
          dwelling(cx + ox, cz + oz, w, d, hgt, ry + (side > 0 ? 0 : Math.PI), dist, dist === "market" && fr.chance(0.5));
          houses++;
        }
      }
      continue;
    }
    // ---- open ground: what the district does with it, then the common life of any place
    const r = fr.next();
    if (lod) { if (r < 0.3) m.plane(cx, 0.008, cz, 0.8, 0.8, season === 3 ? 0xd8dce0 : 0x6a8a3a); continue; }
    if (!wells && dc < 4 && dc >= 2) { well(m, cx, cz); wells++; continue; }
    if (!shrine && dc > 3 && fr.chance(0.2)) { wayShrine(m, cx, cz, P); shrine = true; continue; }
    if (neglect > 0.25 && fr.chance(neglect * 0.35)) { rubble(m, fr, cx, cz, 0.18); weeds(m, fr, cx, cz, season); continue; }
    if (dist === "close") { churchyard(m, fr, cx, cz, season); continue; }
    // a yard or two for drilling, not a ring of straw men round the whole town
    if ((dist === "garrison" || (trade === "military" && fr.chance(0.15))) && drills < (city ? 3 : 2)) { drills++; drillYard(m, fr, cx, cz, P); continue; }
    if (dist === "noble" || (capital && dc < 4.5 && fr.chance(0.4))) { courtGarden(m, fr, cx, cz, season, flowers); continue; }
    // the bailey of a castle: stores, the farrier's forge, the stable and the wains of the household
    if (castle && ins > 0 && fr.chance(0.45)) { bailey(m, win, fr, cx, cz, ry, P); continue; }
    if (trade === "fishing" && (shore(x, y) || fr.chance(0.35))) { fishingYard(m, fr, cx, cz, extra); continue; }
    if (dist === "harbour") { if (seaSide(x, y) && !village && fr.chance(0.5)) quayCrane(m, fr, cx, cz, x, y, g, S); else tradeYard(m, fr, cx, cz, stalls); continue; }
    if (trade === "mining" && fr.chance(0.45)) { miningYard(m, fr, cx, cz); continue; }
    if ((dist === "market" || trade === "trade") && fr.chance(0.5)) { tradeYard(m, fr, cx, cz, stalls); continue; }
    if (dist === "craft" && fr.chance(0.6)) { for (let k = 0; k < 5; k++) m.box(cx - 0.2 + (k % 2) * 0.02, 0.025 * k, cz + fr.range(-0.1, 0.1), 0.5, 0.025, 0.025, WOOD_L, k % 2 ? 0.1 : 0); m.cyl(cx + 0.25, 0, cz + 0.25, 0.04, 0.06, WOOD, 6).box(cx + 0.25, 0.06, cz + 0.25, 0.1, 0.03, 0.04, 0x4a4e54); continue; }
    if (r < 0.28) { // vegetable garden in rows
      const gc = season === 3 ? 0xd8dce0 : season === 2 ? 0x8a7a3a : 0x5a8a34;
      for (let k = 0; k < 4; k++) m.box(cx - 0.3 + k * 0.2, 0, cz, 0.1, 0.035, 0.7, k % 2 ? gc : mixHex(gc, DIRT, 0.5));
      if (fr.chance(0.4)) m.box(cx + 0.38, 0, cz - 0.3, 0.02, 0.18, 0.02, WOOD).box(cx + 0.38, 0.12, cz - 0.3, 0.12, 0.02, 0.02, WOOD).sphere(cx + 0.38, 0.2, cz - 0.3, 0.035, THATCH, 4); // a scarecrow
    } else if (r < 0.48) { // orchard
      for (let k = 0; k < 3; k++) { const ox = cx + fr.range(-0.35, 0.35), oz = cz + fr.range(-0.35, 0.35); m.cyl(ox, 0, oz, 0.025, 0.14, WOOD, 4).sphere(ox, 0.2, oz, 0.11, season === 3 ? 0xc8ccc8 : season === 2 ? (k === 1 ? 0xa84a22 : 0xc08a30) : season === 0 && k === 0 && fr.chance(0.4) ? 0xe0a0b2 : 0x4a7a2a, 5); }
    } else if (r < 0.6) { // hay ricks and a woodpile
      m.cone(cx - 0.15, 0, cz, 0.13, 0.2, THATCH, 6).cyl(cx - 0.15, 0, cz, 0.13, 0.06, THATCH, 6).box(cx + 0.2, 0, cz + 0.1, 0.24, 0.08, 0.1, WOOD_L);
    } else if (r < 0.74 && !city) { // a pen with sheep or cattle, and a water trough
      for (const [ax, az, w2, d2] of [[0, -0.32, 0.7, 0.03], [0, 0.32, 0.7, 0.03], [-0.35, 0, 0.03, 0.64], [0.35, 0, 0.03, 0.64]]) m.box(cx + ax, 0, cz + az, w2, 0.07, d2, WOOD_L);
      m.box(cx + 0.2, 0, cz + 0.22, 0.18, 0.04, 0.06, WOOD).box(cx + 0.2, 0.04, cz + 0.22, 0.15, 0.004, 0.04, 0x3a5a70);
      const sheep = fr.chance(0.6);
      for (let k = 0; k < 3; k++) { const ox = cx + fr.range(-0.2, 0.2), oz = cz + fr.range(-0.2, 0.1); beast(m, ox, oz, fr.range(0, 6.28), sheep, fr); }
    } else if (r < 0.8) { // a cart
      m.box(cx, 0.04, cz, 0.24, 0.06, 0.14, WOOD_L).cyl(cx - 0.08, 0, cz + 0.08, 0.04, 0.02, WOOD, 6);
    } else if (r < 0.88) { // washing on the line between two posts
      for (const o of [-0.25, 0.25]) m.box(cx + o, 0, cz, 0.02, 0.22, 0.02, WOOD);
      m.box(cx, 0.21, cz, 0.5, 0.005, 0.005, 0xd8d0c0);
      for (let k = 0; k < 4; k++) m.box(cx - 0.18 + k * 0.12, 0.14, cz, 0.08, 0.07, 0.006, fr.pick([0xe8e0d0, 0xd8c8a0, 0x8a3a3a, 0x3a5a8a]));
    } else if (r < 0.94) { // a woodshed
      m.box(cx, 0, cz, 0.3, 0.14, 0.2, WOOD).gable(cx, 0.14, cz, 0.36, 0.07, 0.26, THATCH);
    } else { // a hen house on legs, its run fenced with wattle, and the hens about it
      m.box(cx - 0.1, 0.05, cz, 0.18, 0.1, 0.14, WOOD).gable(cx - 0.1, 0.15, cz, 0.22, 0.06, 0.18, THATCH).box(cx + 0.02, 0, cz, 0.12, 0.012, 0.04, WOOD_L, 0, 0);
      for (const [ax, az, w2, d2] of [[0.12, -0.25, 0.5, 0.02], [0.12, 0.25, 0.5, 0.02], [0.37, 0, 0.02, 0.5]]) m.box(cx + ax, 0, cz + az, w2, 0.05, d2, 0x7a6040);
      for (let k = 0; k < 4; k++) m.sphere(cx + fr.range(0.02, 0.3), 0.018, cz + fr.range(-0.18, 0.18), 0.018, fr.pick([0xe8e0d0, 0x9a5a2a, 0x3a3028]), 4, 0.8);
    }
  }
  extra.houses = houses;
}

/* ---- landmarks: the buildings a town is known by ---- */
function landmark(m, win, kind, x, z, ryRaw, P, fr, wealth) {
  const ry = Math.round(ryRaw / (Math.PI / 2)) * (Math.PI / 2);
  const at = (ox, oz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + c * ox + s * oz, z - s * ox + c * oz]; };
  const roof = P.pick(P.roof);
  if (kind === "hall") {
    // the town hall: an arcaded stone ground floor open to the square, the council chamber above,
    // and a bell tower with a clock
    m.box(x, 0, z, 0.78, 0.2, 0.46, STONE, ry);
    for (let k = 0; k < 4; k++) { const [ax, az] = at(-0.3 + k * 0.2, 0.232); m.box(ax, 0, az, 0.11, 0.15, 0.01, DARK, ry); }
    m.box(x, 0.2, z, 0.82, 0.2, 0.5, mixHex(P.pick(P.wall), STONE, 0.3), ry).gable(x, 0.4, z, 0.88, 0.22, 0.56, roof, ry);
    for (let k = 0; k < 3; k++) { const [wx2, wz2] = at(-0.25 + k * 0.25, 0.252); win.quadV(wx2, 0.26, wz2, 0.08, 0.1, 0xffc070, ry); }
    const [tx2, tz2] = at(0.3, -0.05);
    m.box(tx2, 0, tz2, 0.2, 0.92, 0.2, STONE, ry).box(tx2, 0.92, tz2, 0.23, 0.05, 0.23, STONE_D, ry).hip(tx2, 0.97, tz2, 0.24, 0.3, 0.24, roof, ry);
    const [cx2, cz2] = at(0.3, 0.052);
    m.addGeo(new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(), 0xe8e0c8, cx2, 0.72, cz2, 0.055, 0.01, 0.055, Math.PI / 2, ry, 0);
    m.box(cx2, 0.71, cz2 + 0.0, 0.006, 0.045, 0.012, DARK, ry);
  } else if (kind === "market") {
    // the market hall: a timber upper room on posts, the market under it out of the rain
    for (const ox of [-0.36, -0.12, 0.12, 0.36]) for (const oz of [-0.22, 0.22]) { const [px, pz] = at(ox, oz); m.box(px, 0, pz, 0.045, 0.17, 0.045, WOOD, ry); }
    m.box(x, 0.17, z, 0.84, 0.18, 0.52, mixHex(P.pick(P.wall), 0xe8dcc0, 0.3), ry).hip(x, 0.35, z, 0.92, 0.26, 0.6, roof, ry);
    for (const ox of [-0.42, 0, 0.42]) { const [bx2, bz2] = at(ox, 0.262); m.box(bx2, 0.17, bz2, 0.03, 0.18, 0.01, WOOD, ry); }
    for (let k = 0; k < 3; k++) { const [sx2, sz2] = at(-0.25 + k * 0.25, 0); m.box(sx2, 0, sz2, 0.16, 0.08, 0.12, WOOD_L, ry).sphere(sx2, 0.09, sz2, 0.035, [0xc04020, 0xd0a030, 0x6a9a3a][k], 4, 0.6); }
  } else if (kind === "cathedral") {
    // the cathedral: a tall nave and choir, a crossing tower, buttresses down the flanks, and a west
    // front with twin spired towers and a rose window facing the square
    const st2 = mixHex(STONE, 0xd8ccb0, 0.25 + wealth * 0.2), slate = 0x4a4e58;
    m.box(x, 0, z - 0.05, 0.36, 0.5, 0.78, st2, ry).gable(x, 0.5, z - 0.05, 0.4, 0.26, 0.8, slate, ry + Math.PI / 2);
    m.box(x, 0, z - 0.12, 0.8, 0.42, 0.24, st2, ry).gable(x, 0.42, z - 0.12, 0.82, 0.2, 0.26, slate, ry);
    { const [cx2, cz2] = at(0, -0.12); m.box(cx2, 0.5, cz2, 0.2, 0.22, 0.2, st2, ry).cone(cx2, 0.72, cz2, 0.12, 0.34, slate, 4, ry + Math.PI / 4); }
    for (const side of [-1, 1]) for (const oz of [-0.36, 0.08]) { const [bx2, bz2] = at(side * 0.2, oz); m.box(bx2, 0, bz2, 0.05, 0.36, 0.05, STONE_D, ry); }
    for (const side of [-1, 1]) {
      const [tx2, tz2] = at(side * 0.13, 0.3);
      m.box(tx2, 0, tz2, 0.15, 0.82, 0.15, st2, ry).box(tx2, 0.82, tz2, 0.17, 0.04, 0.17, STONE_D, ry).cone(tx2, 0.86, tz2, 0.1, 0.42, slate, 4, ry + Math.PI / 4);
      { const [lx2, lz2] = at(side * 0.13, 0.378); win.quadV(lx2, 0.5, lz2, 0.04, 0.12, 0xffc070, ry); }
    }
    const [rx2, rz2] = at(0, 0.344);
    win.quadV(rx2, 0.3, rz2, 0.1, 0.1, 0xffb050, ry);
    m.box(rx2, 0, rz2, 0.1, 0.16, 0.01, DARK, ry);
    for (const side of [-1, 1]) for (const oz of [-0.3, -0.12 + 0.24, 0.0]) { const [wx2, wz2] = at(side * 0.182, oz - 0.05); win.quadV(wx2, 0.22, wz2, 0.04, 0.14, 0xffc070, ry + side * Math.PI / 2); }
  }
}
/* the churchyard: headstones in rows, a yew, a stone cross and a low wall */
function churchyard(m, fr, x, z, season) {
  for (const [ox, oz, w, d] of [[0, -0.44, 0.9, 0.05], [-0.44, 0, 0.05, 0.9], [0.44, 0.1, 0.05, 0.7]]) m.box(x + ox, 0, z + oz, w, 0.06, d, STONE_D);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) if (fr.chance(0.75)) m.box(x - 0.27 + k * 0.16 + fr.range(-0.02, 0.02), 0, z - 0.25 + r * 0.2, 0.05, fr.range(0.05, 0.08), 0.015, fr.chance(0.3) ? 0x7a7a70 : 0xa09a8e, fr.range(-0.12, 0.12));
  m.cone(x + 0.3, 0, z + 0.3, 0.1, 0.3, season === 3 ? 0x6a7a6a : 0x2a4a2a, 6).cyl(x + 0.3, 0, z + 0.3, 0.02, 0.04, WOOD, 4);
  m.box(x - 0.3, 0, z + 0.3, 0.025, 0.16, 0.025, STONE).box(x - 0.3, 0.1, z + 0.3, 0.08, 0.02, 0.025, STONE);
}
/* a treadwheel crane on the quay, its jib reaching out over the water with a load on the rope */
function quayCrane(m, fr, cx, cz, x, y, g, S) {
  let wx = 0, wz = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.tiles[(y + dy) * S + (x + dx)] === T_WATER) { wx = dx; wz = dy; break; }
  const ry = Math.atan2(wx, wz);
  m.box(cx, 0, cz, 0.2, 0.06, 0.2, STONE_D).box(cx, 0.06, cz, 0.06, 0.4, 0.06, WOOD);
  m.addGeo(new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(), WOOD_L, cx - wz * 0.12, 0.16, cz + wx * 0.12, 0.12, 0.06, 0.12, 0, ry, Math.PI / 2);
  m.addGeo(new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), WOOD, cx + wx * 0.2, 0.47, cz + wz * 0.2, 0.035, 0.035, 0.5, -0.35, ry, 0);
  m.box(cx + wx * 0.42, 0.18, cz + wz * 0.42, 0.006, 0.38, 0.006, 0xc8b890).box(cx + wx * 0.42, 0.12, cz + wz * 0.42, 0.08, 0.07, 0.08, WOOD_L);
  for (let k = 0; k < 3; k++) m.cyl(cx - wx * 0.25 + fr.range(-0.2, 0.2), 0, cz - wz * 0.25 + fr.range(-0.2, 0.2), 0.035, 0.08, WOOD, 6);
}
/* a sheep or a cow: body, head, legs; sheep in fleece white, cattle brown, black or dun */
function beast(m, x, z, ry, sheep, fr) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const body = sheep ? 0xe8e4d8 : fr.pick([0x6a4228, 0x2a2420, 0xc8b898, 0x8a5a32]), dark = sheep ? 0x2a2420 : 0x3a2a20;
  const L = sheep ? 0.09 : 0.12, H = sheep ? 0.035 : 0.05;
  m.box(x, H, z, L, sheep ? 0.05 : 0.055, sheep ? 0.06 : 0.055, body, ry);
  m.box(x + c * L * 0.6, H + 0.025, z - s * L * 0.6, 0.035, 0.035, 0.03, sheep ? dark : body, ry);
  for (const [ox, oz] of [[0.3, 0.3], [0.3, -0.3], [-0.3, 0.3], [-0.3, -0.3]]) m.box(x + c * ox * L + s * oz * 0.05, 0, z - s * ox * L + c * oz * 0.05, 0.012, H, 0.012, dark, ry);
}

/* ---- the small pieces of a town's story ---- */
function well(m, x, z) {
  m.cyl(x, 0, z, 0.09, 0.08, STONE, 8).cyl(x, 0.075, z, 0.065, 0.01, 0x3a5a70, 8);
  m.box(x - 0.08, 0, z, 0.02, 0.2, 0.02, WOOD).box(x + 0.08, 0, z, 0.02, 0.2, 0.02, WOOD).gable(x, 0.2, z, 0.22, 0.07, 0.16, WOOD_L);
}
function wayShrine(m, x, z, P) {
  m.box(x, 0, z, 0.12, 0.05, 0.12, STONE_D).box(x, 0.05, z, 0.07, 0.2, 0.07, STONE).hip(x, 0.25, z, 0.12, 0.08, 0.12, P.pick(P.roof));
  m.box(x, 0.12, z + 0.036, 0.03, 0.05, 0.005, 0xd8b048);
  m.sphere(x + 0.08, 0.02, z + 0.06, 0.03, 0xd04040, 4, 0.6).sphere(x - 0.07, 0.02, z + 0.07, 0.025, 0xe0c040, 4, 0.6);
}
function rubble(m, fr, x, z, s) {
  for (let k = 0; k < 4; k++) m.box(x + fr.range(-s, s), 0, z + fr.range(-s, s), fr.range(0.04, 0.09), fr.range(0.02, 0.05), fr.range(0.04, 0.08), fr.chance(0.5) ? STONE_D : 0x6a5a48, fr.range(0, 3));
  m.box(x + fr.range(-s, s), 0.01, z + fr.range(-s, s), 0.2, 0.015, 0.025, WOOD, fr.range(0, 3));
}
function weeds(m, fr, x, z, season) {
  const c = season === 3 ? 0xb8bcb0 : season === 2 ? 0x8a7a3a : 0x5a7a30;
  for (let k = 0; k < 4; k++) m.cone(x + fr.range(-0.35, 0.35), 0, z + fr.range(-0.35, 0.35), 0.04, 0.07, c, 4);
}
function fishingYard(m, fr, x, z, extra) {
  // a net hung to dry between poles, an upturned boat, fish racks and barrels of salt herring
  const ry = fr.chance(0.5) ? 0 : Math.PI / 2, c = Math.cos(ry), s = Math.sin(ry);
  for (const o of [-0.25, 0.25]) m.box(x + c * o, 0, z - s * o, 0.02, 0.22, 0.02, WOOD);
  m.box(x, 0.06, z, 0.5, 0.14, 0.008, 0x8a8068, ry).box(x, 0.2, z, 0.52, 0.012, 0.012, WOOD, ry);
  const bx = x + s * 0.24, bz = z + c * 0.24;
  m.addGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8, 1, false, 0, Math.PI).toNonIndexed(), 0x6a4a2a, bx, 0.0, bz, 1, 1, 1, 0, ry, Math.PI / 2);
  if (fr.chance(0.6)) { m.box(x - s * 0.25, 0, z - c * 0.25, 0.22, 0.12, 0.02, WOOD_L, ry); for (let k = 0; k < 4; k++) { const o = -0.08 + k * 0.055; m.box(x - s * 0.25 + c * o, 0.06, z - c * 0.25 - s * o, 0.012, 0.05, 0.022, 0xa8b0b0, ry); } }
  if (fr.chance(0.6)) for (let k = 0; k < 3; k++) m.cyl(x + fr.range(-0.3, 0.3), 0, z + fr.range(-0.3, 0.3), 0.035, 0.08, WOOD, 6);
  extra.fishing = (extra.fishing || 0) + 1;
}
function miningYard(m, fr, x, z) {
  // spoil heaps, an ore cart on a short run of track, pit props and a shed
  m.cone(x - 0.18, 0, z - 0.12, 0.2, 0.16, 0x5a524a, 7).cone(x + 0.05, 0, z - 0.25, 0.12, 0.1, 0x6e6458, 6);
  const ry = fr.chance(0.5) ? 0 : Math.PI / 2;
  m.box(x + 0.15, 0, z + 0.12, 0.05, 0.01, 0.6, WOOD, ry);
  m.box(x + 0.15, 0.02, z + 0.12, 0.12, 0.07, 0.16, 0x4a4038, ry).sphere(x + 0.15, 0.09, z + 0.12, 0.05, 0x7a6a5a, 4, 0.6);
  if (fr.chance(0.6)) m.box(x - 0.2, 0, z + 0.2, 0.24, 0.13, 0.18, WOOD).box(x - 0.2, 0.13, z + 0.2, 0.28, 0.03, 0.22, 0x5a5048);
  else for (let k = 0; k < 4; k++) m.box(x - 0.25 + k * 0.03, 0.02 + (k % 2) * 0.03, z + 0.22, 0.3, 0.025, 0.025, WOOD_L, Math.PI / 2 * (k % 2));
}
function bailey(m, win, fr, x, z, ry, P) {
  const rot = (ox, oz) => [Math.cos(ry) * ox + Math.sin(ry) * oz, -Math.sin(ry) * ox + Math.cos(ry) * oz];
  const r = fr.next();
  if (r < 0.3) {
    // a lean-to store against the curtain: barrels, sacks and a stack of casks
    const [sx, sz] = rot(0, -0.22);
    m.box(x + sx, 0, z + sz, 0.6, 0.16, 0.24, mixHex(STONE, P.pick(P.wall), 0.4), ry).box(x + sx, 0.16, z + sz, 0.66, 0.03, 0.3, P.pick(P.roof), ry);
    for (let k = 0; k < 4; k++) { const [bx, bz] = rot(-0.24 + k * 0.13, 0.1 + fr.range(-0.03, 0.03)); m.cyl(x + bx, 0, z + bz, 0.045, 0.1, WOOD, 7); }
    const [cx2, cz2] = rot(0.2, 0.28); m.box(x + cx2, 0, z + cz2, 0.12, 0.05, 0.08, 0xc8b088, fr.next());
  } else if (r < 0.55) {
    // the farrier's forge: an open shed, the hearth glowing, the anvil before it
    const [fx, fz] = rot(-0.1, 0);
    for (const [ox, oz] of [[-0.18, -0.14], [0.18, -0.14], [-0.18, 0.14], [0.18, 0.14]]) { const [px, pz] = rot(ox - 0.1, oz); m.box(x + px, 0, z + pz, 0.025, 0.2, 0.025, WOOD); }
    m.gable(x + fx, 0.2, z + fz, 0.44, 0.1, 0.36, P.pick(P.roof), ry);
    const [hx, hz] = rot(-0.2, -0.06); m.box(x + hx, 0, z + hz, 0.14, 0.07, 0.12, STONE_D, ry);
    win.box(x + hx, 0.07, z + hz, 0.08, 0.008, 0.07, 0xff8a30, ry);
    const [ax, az] = rot(0.02, 0.06); m.box(x + ax, 0, z + az, 0.04, 0.05, 0.03, WOOD, ry).box(x + ax, 0.05, z + az, 0.07, 0.02, 0.03, 0x5a5e66, ry);
    const [tx2, tz2] = rot(0.3, 0.2); m.box(x + tx2, 0, z + tz2, 0.2, 0.04, 0.06, WOOD_L, ry).box(x + tx2, 0.04, z + tz2, 0.18, 0.004, 0.04, 0x3a5a70, ry);
  } else if (r < 0.78) {
    // a stable range with horses at the rail
    const [sx, sz] = rot(0, -0.18);
    m.box(x + sx, 0, z + sz, 0.7, 0.18, 0.26, WOOD_L, ry).gable(x + sx, 0.18, z + sz, 0.74, 0.1, 0.32, THATCH, ry);
    for (let k = 0; k < 3; k++) { const [dx, dz] = rot(-0.22 + k * 0.22, -0.045); m.box(x + dx, 0.02, z + dz, 0.12, 0.12, 0.01, DARK, ry); }
    const [rx, rz] = rot(0, 0.18); m.box(x + rx, 0.08, z + rz, 0.6, 0.015, 0.015, WOOD, ry);
    for (let k = 0; k < 2; k++) {
      const [hx, hz] = rot(-0.15 + k * 0.3, 0.27), c = fr.pick([0x5a3a22, 0x2a2018, 0x8a6a4a, 0xd8d0c0]);
      m.box(x + hx, 0.06, z + hz, 0.05, 0.06, 0.14, c, ry);
      for (const [lx, lz] of [[-0.018, -0.05], [0.018, -0.05], [-0.018, 0.05], [0.018, 0.05]]) { const [qx, qz] = rot(-0.15 + k * 0.3 + lx, 0.27 + lz); m.box(x + qx, 0, z + qz, 0.014, 0.06, 0.014, c, ry); }
      const [nx, nz] = rot(-0.15 + k * 0.3, 0.27 - 0.09); m.box(x + nx, 0.1, z + nz, 0.035, 0.07, 0.05, c, ry);
    }
  } else {
    // a hay wain and the household's carts
    for (let k = 0; k < 2; k++) {
      const [cx2, cz2] = rot(-0.2 + k * 0.38, fr.range(-0.12, 0.12)), a = ry + fr.range(-0.4, 0.4);
      m.box(x + cx2, 0.04, z + cz2, 0.26, 0.05, 0.15, WOOD_L, a).cyl(x + cx2, 0, z + cz2, 0.045, 0.02, WOOD, 6);
      if (!k) m.box(x + cx2, 0.09, z + cz2, 0.24, 0.08, 0.14, THATCH, a);
      else for (let j = 0; j < 3; j++) m.cyl(x + cx2 - 0.06 + j * 0.06, 0.09, z + cz2, 0.035, 0.08, WOOD, 6);
    }
  }
}
function drillYard(m, fr, x, z, P) {
  // straw men on posts, an archery butt, a weapon rack and a soldier's tent
  const r = fr.next();
  if (r < 0.4) {
    for (let k = 0; k < 3; k++) { const ox = x - 0.25 + k * 0.25, oz = z + fr.range(-0.1, 0.1); m.box(ox, 0, oz, 0.02, 0.16, 0.02, WOOD).box(ox, 0.1, oz, 0.14, 0.02, 0.02, WOOD).cyl(ox, 0.1, oz, 0.04, 0.09, THATCH, 5).sphere(ox, 0.22, oz, 0.03, THATCH, 4); }
    m.box(x, 0, z + 0.3, 0.2, 0.05, 0.05, WOOD_L).box(x - 0.08, 0.05, z + 0.3, 0.012, 0.16, 0.012, 0x9aa0a8).box(x, 0.05, z + 0.3, 0.012, 0.18, 0.012, 0x9aa0a8).box(x + 0.08, 0.05, z + 0.3, 0.012, 0.15, 0.012, WOOD);
  } else if (r < 0.7) {
    for (const ox of [-0.2, 0.15]) { m.box(x + ox, 0, z, 0.03, 0.12, 0.08, WOOD).cyl(x + ox + 0.02, 0.12, z, 0.07, 0.025, THATCH, 10).cyl(x + ox + 0.03, 0.12, z, 0.04, 0.03, 0xe8e0d0, 8).cyl(x + ox + 0.035, 0.12, z, 0.02, 0.035, 0xb03030, 6); }
    m.box(x, 0, z + 0.3, 0.6, 0.004, 0.02, 0xe8e0d0);
  } else {
    const tc = mixHex(0xd8ccb0, P.pick(P.roof), 0.25);
    m.box(x, 0, z, 0.32, 0.02, 0.24, 0x7a6a50).gable(x, 0.02, z, 0.3, 0.2, 0.22, tc).box(x, 0, z + 0.12, 0.02, 0.24, 0.02, WOOD);
    m.cyl(x + 0.25, 0, z + 0.2, 0.05, 0.01, 0x3a3028, 6);
  }
}
function tradeYard(m, fr, x, z, stalls) {
  // crates and bales waiting for a buyer, a covered wagon, a canopy
  for (let k = 0; k < 4; k++) { const s = fr.range(0.06, 0.1); m.box(x + fr.range(-0.3, 0.1), k > 2 ? 0.08 : 0, z + fr.range(-0.3, 0.3), s, s, s, fr.chance(0.6) ? WOOD_L : 0xc8b890, fr.range(0, 1.5)); }
  const ry = fr.chance(0.5) ? 0 : Math.PI / 2, c = Math.cos(ry), s = Math.sin(ry);
  m.box(x + 0.2 * c, 0.05, z - 0.2 * s, 0.3, 0.06, 0.15, WOOD, ry);
  m.addGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8, 1, true, 0, Math.PI).toNonIndexed(), 0xe8e0c8, x + 0.2 * c, 0.11, z - 0.2 * s, 1, 1, 1, 0, ry, Math.PI / 2);
  for (const o of [-0.1, 0.1]) m.cyl(x + 0.2 * c + o * c + 0.08 * s, 0, z - 0.2 * s - o * s + 0.08 * c, 0.045, 0.015, WOOD, 6);
  if (fr.chance(0.5)) m.box(x - 0.2, 0, z + 0.25, 0.015, 0.16, 0.015, WOOD).box(x - 0.2, 0.16, z + 0.25, 0.24, 0.012, 0.2, fr.pick(stalls));
}
function courtGarden(m, fr, x, z, season, flowers) {
  // a walled garden of the capital's great houses: clipped hedges, a gravel walk and flower beds
  const hedge = season === 3 ? 0x8a9a8a : 0x3a6a2a;
  for (const [ox, oz, w, d] of [[0, -0.38, 0.8, 0.06], [0, 0.38, 0.8, 0.06], [-0.38, 0, 0.06, 0.7], [0.38, 0.12, 0.06, 0.46]]) m.box(x + ox, 0, z + oz, w, 0.08, d, hedge);
  m.plane(x, 0.006, z, 0.7, 0.12, 0xc8bca0).plane(x, 0.007, z, 0.12, 0.7, 0xc8bca0);
  if (season !== 3) for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { m.box(x + ox, 0, z + oz, 0.2, 0.03, 0.2, 0x4a3a28); for (let k = 0; k < 3; k++) m.sphere(x + ox + fr.range(-0.07, 0.07), 0.04, z + oz + fr.range(-0.07, 0.07), 0.03, fr.pick(flowers), 4, 0.7); }
  m.cyl(x, 0, z, 0.03, 0.14, STONE, 6).sphere(x, 0.16, z, 0.035, STONE, 5);
}

/* ---------- Ships ---------- */
const SHIP_SPEC = {
  longship: { len: 1.5, beam: 0.34, depth: 0.22, masts: 1, sail: 0.6, oars: 10, hull: 0x5a3a20, castle: 0 },
  cog: { len: 1.4, beam: 0.55, depth: 0.42, masts: 1, sail: 0.85, oars: 0, hull: 0x6a4828, castle: 2 },
  galley: { len: 2.0, beam: 0.36, depth: 0.25, masts: 1, sail: 0.55, oars: 16, hull: 0x4a2e1a, castle: 1 },
  hulk: { len: 1.9, beam: 0.7, depth: 0.5, masts: 2, sail: 0.9, oars: 0, hull: 0x5e4228, castle: 2 },
  carrack: { len: 2.1, beam: 0.62, depth: 0.55, masts: 3, sail: 1.0, oars: 0, hull: 0x4e3420, castle: 2 },
};
/* Returns { hull: geometry (vertex colours), sails: [{x,y,z,w,h}] } in ship-local units (length along x). */
export function buildShip(type, accent = 0xb03030) {
  const S = SHIP_SPEC[type] || SHIP_SPEC.cog;
  const m = new Mesher();
  m.hull(0, S.depth * 0.6, 0, S.len, S.beam, S.depth, S.hull);
  m.hull(0, S.depth * 0.62, 0, S.len * 0.98, S.beam * 1.02, 0.05, shade(S.hull, 0.6));
  // strakes stripe
  m.hull(0, S.depth * 0.45, 0, S.len * 0.95, S.beam * 1.04, 0.03, accent);
  if (type === "longship") { m.box(S.len * 0.5, S.depth * 0.5, 0, 0.04, 0.32, 0.04, S.hull, 0); m.sphere(S.len * 0.52, S.depth * 0.5 + 0.34, 0, 0.05, 0xc8a040, 5); for (let i = 0; i < 6; i++) m.cyl(-0.4 + i * 0.16, S.depth * 0.6, S.beam * 0.52, 0.05, 0.01, i % 2 ? accent : 0xd8c890, 8); }
  if (S.castle >= 1) m.box(-S.len * 0.36, S.depth * 0.6, 0, S.len * 0.22, 0.18, S.beam * 0.8, shade(S.hull, 1.15)).box(-S.len * 0.36, S.depth * 0.6 + 0.18, 0, S.len * 0.24, 0.04, S.beam * 0.86, shade(S.hull, 0.8));
  if (S.castle >= 2) m.box(S.len * 0.38, S.depth * 0.6, 0, S.len * 0.16, 0.14, S.beam * 0.7, shade(S.hull, 1.15)).box(S.len * 0.38, S.depth * 0.6 + 0.14, 0, S.len * 0.18, 0.04, S.beam * 0.76, shade(S.hull, 0.8));
  const sails = [];
  for (let i = 0; i < S.masts; i++) {
    const mx = S.masts === 1 ? 0.02 : (i - (S.masts - 1) / 2) * S.len * 0.32, mh = S.sail * (i === Math.floor(S.masts / 2) ? 1.35 : 1.05);
    m.cyl(mx, S.depth * 0.6, 0, 0.022, mh + 0.15, 0x3a2a1a, 6);
    m.box(mx, S.depth * 0.6 + mh, 0, 0.03, 0.03, S.beam * 1.4, 0x3a2a1a);
    sails.push({ x: mx + 0.03, y: S.depth * 0.6 + mh * 0.5 + 0.06, z: 0, w: S.beam * 1.35, h: mh * 0.82 });
  }
  if (S.oars) for (let i = 0; i < S.oars; i++) { const ox = -S.len * 0.35 + (i % (S.oars / 2)) * (S.len * 0.7 / (S.oars / 2)); const side = i < S.oars / 2 ? 1 : -1; m.box(ox, S.depth * 0.35, side * (S.beam * 0.5 + 0.12), 0.015, 0.015, 0.3, WOOD_L, 0); }
  return { hull: m.build(), sails, spec: S };
}

/* ---------- Army figures (for the world map) ---------- */
export function buildArmy(units, tunic, count, accent = 0xd8c890) {
  const m = new Mesher();
  const cls = { inf: 0, rng: 0, cav: 0, sup: 0 };
  for (const u in units) cls[units[u].cls || "inf"] += units[u].n;
  const total = Object.values(cls).reduce((a, b) => a + b, 0) || 1;
  const nCav = Math.round((cls.cav / total) * count), nRng = Math.round((cls.rng / total) * count);
  let i = 0;
  const cols = Math.ceil(Math.sqrt(count * 1.6));
  for (let k = 0; k < count; k++) {
    const r = Math.floor(k / cols), c = k % cols;
    const x = (c - (cols - 1) / 2) * 0.16 + (r % 2) * 0.05, z = r * 0.16 - 0.1;
    if (i < nCav) knight(m, x, 0, z + 0.25, 0.85, tunic, -Math.PI / 2);
    else if (i < nCav + nRng) soldier(m, x, 0, z, 0.85, shade(tunic, 0.85), -Math.PI / 2, false, "rng");
    else soldier(m, x, 0, z, 0.85, tunic, -Math.PI / 2, true);
    i++;
  }
  // the standard bearer's pole
  m.box(0, 0, -0.32, 0.018, 0.95, 0.018, 0x3a2a1a).sphere(0, 0.96, -0.32, 0.025, 0xd8b030, 5);
  return m.build();
}

/* ---------- Camps and siege engines ---------- */
export function buildCamp(tents = 8, color = 0xd8ccb0, engines = {}, palisade = false) {
  const m = new Mesher();
  for (let i = 0; i < tents; i++) {
    const a = (i / tents) * Math.PI * 2, r = 0.55 + (i % 2) * 0.25;
    m.cone(Math.cos(a) * r, 0, Math.sin(a) * r, 0.13, 0.22, i % 3 ? color : 0xa03a2a, 6);
  }
  m.cyl(0, 0, 0, 0.09, 0.04, 0x5a4a3a, 8);
  if (palisade) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; m.cyl(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 0.03, 0.22, WOOD, 4); }
  let k = 0;
  for (const t in engines) for (let n = 0; n < engines[t]; n++) {
    const a = 0.4 + k * 0.7, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25;
    k++;
    if (t === "trebuchet") { m.box(x, 0, z, 0.3, 0.06, 0.2, WOOD); m.box(x, 0, z - 0.08, 0.04, 0.45, 0.04, WOOD).box(x, 0, z + 0.08, 0.04, 0.45, 0.04, WOOD); m.box(x, 0.42, z, 0.7, 0.03, 0.03, WOOD_L, 0.6); m.box(x - 0.22, 0.12, z, 0.12, 0.12, 0.12, STONE_D); }
    else if (t === "mangonel") { m.box(x, 0, z, 0.24, 0.08, 0.16, WOOD); m.box(x, 0.08, z, 0.4, 0.025, 0.025, WOOD_L, 0, 0).box(x + 0.15, 0.16, z, 0.06, 0.03, 0.06, WOOD); }
    else if (t === "tower") { m.box(x, 0, z, 0.26, 0.7, 0.26, WOOD).box(x, 0.7, z, 0.3, 0.06, 0.3, WOOD_L); }
    else if (t === "ram") { m.box(x, 0, z, 0.36, 0.14, 0.16, WOOD).gable(x, 0.14, z, 0.38, 0.1, 0.2, 0x6a5a3a); }
    else if (t === "ladders") { for (let j = 0; j < 3; j++) m.box(x + j * 0.06, 0.02, z, 0.04, 0.02, 0.5, WOOD_L, 0); }
  }
  return m.build();
}

/* The besiegers' lines around a town of radius R (world units): clusters of tents, cook fires and
   picket lines at the scale of the houses (sc = one town tile), with the siege engines drawn up
   between the camp and the walls. */
export function buildSiegeRing(R, sc, engines = {}, seed = 1, yAt = () => 0, color = 0xd8ccb0) {
  const m = new Mesher();
  const rng = new RNG(seed * 977 + 13);
  const clusters = Math.max(4, Math.round(R * 2.4));
  for (let c = 0; c < clusters; c++) {
    const a0 = (c / clusters) * Math.PI * 2 + rng.range(-0.15, 0.15), r0 = R + sc * rng.range(1.2, 2.2);
    const cx = Math.cos(a0) * r0, cz = Math.sin(a0) * r0, cy = yAt(cx, cz);
    if (cy == null) continue; // no camping in the sea
    const n = 3 + Math.floor(rng.next() * 3);
    for (let i = 0; i < n; i++) {
      const a = rng.next() * 6.283, d = sc * rng.range(0.3, 0.9);
      const tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d;
      const ty = yAt(tx, tz) ?? cy;
      if (rng.chance(0.75)) m.cone(tx, ty, tz, sc * 0.2, sc * 0.32, rng.chance(0.25) ? 0xa03a2a : color, 6);
      else m.box(tx, ty, tz, sc * 0.42, sc * 0.18, sc * 0.26, color, a).gable(tx, ty + sc * 0.18, tz, sc * 0.44, sc * 0.14, sc * 0.28, shade(color, 0.85), a);
    }
    // the cook fire and a horse line
    m.cyl(cx, cy, cz, sc * 0.1, sc * 0.03, 0x4a3a2a, 6).cone(cx, cy + sc * 0.03, cz, sc * 0.06, sc * 0.08, 0xd86a20, 5);
    const ry = -a0 + Math.PI / 2;
    m.box(cx + Math.cos(a0) * sc, yAt(cx + Math.cos(a0) * sc, cz + Math.sin(a0) * sc) ?? cy, cz + Math.sin(a0) * sc, sc * 0.9, sc * 0.12, sc * 0.03, WOOD, ry);
  }
  // engines on the inner side of the lines, facing the walls
  let k = 0;
  const E = sc * 1.1;
  for (const t in engines) for (let n = 0; n < engines[t]; n++) {
    const a = 0.4 + k * 0.9, rr = R + sc * 0.7, x = Math.cos(a) * rr, z = Math.sin(a) * rr, ry = -a, ey = yAt(x, z);
    if (ey == null) { k++; continue; }
    k++;
    const at = (ox, oz) => [x + Math.cos(ry) * ox + Math.sin(ry) * oz, z - Math.sin(ry) * ox + Math.cos(ry) * oz];
    if (t === "trebuchet") { m.box(x, ey, z, E * 0.3, E * 0.06, E * 0.2, WOOD, ry); for (const s2 of [-1, 1]) { const [px, pz] = at(0, s2 * E * 0.08); m.box(px, ey, pz, E * 0.04, E * 0.45, E * 0.04, WOOD, ry); } m.box(x, ey + E * 0.42, z, E * 0.7, E * 0.03, E * 0.03, WOOD_L, ry + 0.6); const [cx2, cz2] = at(-E * 0.22, 0); m.box(cx2, ey + E * 0.12, cz2, E * 0.12, E * 0.12, E * 0.12, STONE_D, ry); }
    else if (t === "mangonel") { m.box(x, ey, z, E * 0.24, E * 0.08, E * 0.16, WOOD, ry).box(x, ey + E * 0.08, z, E * 0.4, E * 0.025, E * 0.025, WOOD_L, ry); }
    else if (t === "tower") { m.box(x, ey, z, E * 0.26, E * 0.7, E * 0.26, WOOD, ry).box(x, ey + E * 0.7, z, E * 0.3, E * 0.06, E * 0.3, WOOD_L, ry); }
    else if (t === "ram") { m.box(x, ey, z, E * 0.36, E * 0.14, E * 0.16, WOOD, ry).gable(x, ey + E * 0.14, z, E * 0.38, E * 0.1, E * 0.2, 0x6a5a3a, ry); }
    else if (t === "ladders") { for (let j = 0; j < 3; j++) { const [lx, lz] = at(0, (j - 1) * E * 0.07); m.box(lx, ey + E * 0.02, lz, E * 0.5, E * 0.02, E * 0.04, WOOD_L, ry); } }
  }
  return m.build();
}

/* ---------- Sites in the wild (town-tile units, centred on 0,0) ---------- */
const RUIN = 0x8a857a, RUIN_D = 0x6a665e, MOSS = 0x5a6a3a, CANVAS = 0xcfc3a0, ASH = 0x3a3430;
export function buildPOI(type, seed, state = {}) {
  const m = new Mesher(), win = new Mesher();
  const r = new RNG(seed * 131 + 7);
  const P = { roof: [0x6b4a3a, 0x7a5236, 0x5a4636], wall: [0xd8cdb4, 0xcfc2a1], pick: (a) => a[Math.floor(r.next() * a.length)] };
  const brokenWall = (x, z, len, ry, h) => { const n = Math.max(2, Math.round(len / 0.3)); const c = Math.cos(ry), s = Math.sin(ry); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * len - len / 2; const hh = h * r.range(0.3, 1); m.box(x + c * t, 0, z - s * t, len / n * 0.95, hh, 0.12, r.chance(0.3) ? MOSS : RUIN, ry, 0.05); } };
  switch (type) {
    case "ruins":
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r.next(), d = r.range(0.4, 1.1), x = Math.cos(a) * d, z = Math.sin(a) * d, ry = r.next() * 3; brokenWall(x, z, 0.5, ry, 0.3); brokenWall(x + Math.sin(ry) * 0.25, z + Math.cos(ry) * 0.25, 0.4, ry + Math.PI / 2, 0.25); m.box(x, 0, z, 0.08, 0.05, 0.4, WOOD, ry + 0.7); }
      m.cyl(0, 0, 0, 0.12, 0.12, RUIN_D, 8);
      break;
    case "castle_ruin":
      brokenWall(0, -0.9, 1.8, 0, 0.7); brokenWall(0.9, 0, 1.8, Math.PI / 2, 0.6); brokenWall(-0.9, 0, 1.6, Math.PI / 2, 0.5); brokenWall(-0.2, 0.9, 1.2, 0, 0.45);
      m.cyl(0.9, 0, -0.9, 0.26, 1.0, RUIN, 8).cyl(-0.9, 0, -0.9, 0.24, 0.6, RUIN_D, 8).box(-0.1, 0, -0.1, 0.7, 0.9, 0.6, RUIN, 0, 0.05).box(0.1, 0.9, -0.2, 0.3, 0.25, 0.2, RUIN_D);
      for (let i = 0; i < 8; i++) m.box(r.range(-0.8, 0.8), 0, r.range(-0.8, 0.8), 0.12, 0.08, 0.1, RUIN_D, r.next() * 3);
      break;
    case "battlefield":
      for (let i = 0; i < 5; i++) { const x = r.range(-1, 1), z = r.range(-1, 1); m.sphere(x, -0.05, z, 0.28, 0x6a7a3a, 6, 0.4); }
      for (let i = 0; i < 9; i++) { const x = r.range(-1.1, 1.1), z = r.range(-1.1, 1.1); m.box(x, 0, z, 0.02, 0.35, 0.02, 0x5a4a3a, 0, 0); m.box(x, 0.28, z, 0.14, 0.02, 0.02, 0x5a4a3a, r.next() * 3); }
      m.box(0, 0, 0, 0.03, 0.6, 0.03, WOOD).box(0.1, 0.42, 0, 0.18, 0.14, 0.01, 0x7a2a2a);
      break;
    case "bandits":
      for (let i = 0; i < (state.cleared ? 2 : 5); i++) { const a = (i / 5) * Math.PI * 2, x = Math.cos(a) * 0.6, z = Math.sin(a) * 0.6; m.cone(x, 0, z, 0.2, 0.32, i % 2 ? 0x6a5a3a : 0x5a4a32, 5); }
      m.cyl(0, 0, 0, 0.12, 0.04, state.cleared ? ASH : 0x4a3a2a, 8);
      if (!state.cleared) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; m.cyl(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05, 0.035, r.range(0.25, 0.4), WOOD, 4); }
      m.box(0.3, 0, 0.25, 0.2, 0.06, 0.12, WOOD_L).box(-0.35, 0, 0.3, 0.14, 0.14, 0.14, 0x7a6040);
      break;
    case "hunting":
      house(m, win, 0, 0, 0.5, 0.4, 0.3, 0.25, 0x8a6a44, 0x5a4636, r, 0.3, true);
      m.box(0.45, 0, 0.2, 0.03, 0.35, 0.03, WOOD).box(0.6, 0, 0.2, 0.03, 0.35, 0.03, WOOD).box(0.525, 0.32, 0.2, 0.2, 0.03, 0.03, WOOD).box(0.5, 0.18, 0.2, 0.05, 0.12, 0.08, 0x7a5a3a);
      m.cone(-0.4, 0, 0.3, 0.12, 0.2, THATCH, 6);
      break;
    case "fishing":
      house(m, win, 0, 0, 0.42, 0.34, 0.22, 0.2, 0xb0a080, THATCH, r, 0, true);
      m.box(0.5, 0.02, 0.1, 0.7, 0.03, 0.14, WOOD_L).box(0.85, -0.1, 0.03, 0.03, 0.16, 0.03, WOOD).box(0.85, -0.1, 0.17, 0.03, 0.16, 0.03, WOOD);
      m.hull(0.65, 0.02, -0.3, 0.45, 0.16, 0.08, 0x5a3a20, 0.3);
      for (let i = 0; i < 3; i++) m.box(-0.35 + i * 0.12, 0, 0.35, 0.02, 0.25, 0.02, WOOD);
      m.box(-0.23, 0.2, 0.35, 0.26, 0.04, 0.005, 0x8a8a6a);
      break;
    case "monastery":
      m.box(0, 0, 0, 1.0, 0.45, 0.45, 0xd8d0c0, 0, 0.03).gable(0, 0.45, 0, 1.06, 0.3, 0.5, 0x6a4a3a);
      m.box(0.55, 0, 0, 0.26, 0.9, 0.26, 0xd0c8b8).cone(0.55, 0.9, 0, 0.2, 0.45, 0x5a4636, 4, Math.PI / 4);
      house(m, win, -0.25, 0.6, 0.7, 0.3, 0.3, 0.22, 0xcfc4ad, 0x7a5236, r, 0, false);
      for (const [x, z, w, d] of [[0, -0.7, 1.7, 0.06], [-0.85, 0, 0.06, 1.4], [0.85, 0.15, 0.06, 1.1]]) m.box(x, 0, z, w, 0.18, d, STONE);
      for (let k = 0; k < 4; k++) m.box(-0.5 + k * 0.12, 0, -0.45, 0.06, 0.03, 0.3, 0x5a8a34);
      win.quadV(0, 0.15, 0.226, 0.08, 0.14, 0xffc070); win.quadV(0.3, 0.15, 0.226, 0.08, 0.14, 0xffc070);
      break;
    case "hamlet":
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + r.next(), x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; house(m, win, x, z, r.range(0.3, 0.4), 0.28, 0.22, 0.2, P.pick(P.wall), THATCH, r, a, true); }
      for (let k = 0; k < 5; k++) m.box(-0.9 + k * 0.16, 0, 0.75, 0.12, 0.03, 0.5, k % 2 ? 0xa89a50 : 0x6a8a3a);
      m.cyl(0, 0, 0, 0.07, 0.1, STONE, 6);
      break;
    case "tower":
      roundTower(m, win, 0, 0, 0.26, 1.3, 0x5a4636, state.garrison ? STONE : RUIN, !state.ruined);
      m.box(0.3, 0, 0.2, 0.3, 0.12, 0.2, RUIN_D);
      break;
    case "outpost":
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; m.cyl(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, 0.04, 0.32, WOOD, 4); }
      m.box(0, 0, 0, 0.28, 0.7, 0.28, WOOD).box(0, 0.7, 0, 0.38, 0.05, 0.38, WOOD_L).gable(0, 0.75, 0, 0.36, 0.18, 0.36, 0x5a4636);
      for (let i = 0; i < 3; i++) m.cone(-0.35 + i * 0.3, 0, 0.35, 0.13, 0.22, CANVAS, 6);
      break;
    case "den":
      m.sphere(0, 0, 0, 0.5, 0x6a6458, 6, 0.6).sphere(0.35, 0, 0.2, 0.3, 0x5a5650, 5, 0.7);
      m.box(0, 0, 0.42, 0.28, 0.22, 0.1, 0x1a1612);
      for (let i = 0; i < 5; i++) m.box(r.range(-0.6, 0.6), 0, r.range(0.4, 0.8), 0.08, 0.02, 0.02, 0xe8e0d0, r.next() * 3);
      break;
    case "mine":
      m.sphere(0, 0, 0, 0.55, 0x7a7068, 6, 0.55);
      m.box(0, 0, 0.45, 0.32, 0.3, 0.12, 0x1a1612).box(-0.17, 0, 0.5, 0.05, 0.34, 0.05, WOOD).box(0.17, 0, 0.5, 0.05, 0.34, 0.05, WOOD).box(0, 0.32, 0.5, 0.42, 0.05, 0.06, WOOD);
      m.box(0.45, 0, 0.6, 0.25, 0.12, 0.16, WOOD_L).sphere(-0.5, 0, 0.6, 0.18, 0x6a6058, 5, 0.6);
      break;
    case "hoard":
      m.cone(0, 0, 0, 0.3, 0.3, RUIN_D, 6).box(0.3, 0, 0.1, 0.18, 0.12, 0.12, 0x7a5a2a).box(0.3, 0.12, 0.1, 0.18, 0.02, 0.12, 0xd0a030);
      break;
    case "shrine":
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; m.box(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65, 0.14, r.range(0.35, 0.55), 0.09, 0x8a8a84, -a); }
      m.box(0, 0, 0, 0.3, 0.12, 0.18, 0x7a7a74);
      break;
  }
  return { geo: m.count ? m.build() : null, win: win.count ? win.build() : null };
}
/* A merchant caravan on the road: an ox, a covered wagon and two guards (world units). */
export function buildCaravan(peddler = false) {
  const m = new Mesher();
  const s = peddler ? 0.8 : 1;
  m.box(0, 0.05 * s, 0, 0.34 * s, 0.07 * s, 0.18 * s, WOOD_L);
  m.box(0, 0.12 * s, 0, peddler ? 0.2 : 0.3 * s, peddler ? 0.1 : 0.12 * s, 0.16 * s, peddler ? 0x8a3a2a : 0xf0e8d8);
  for (const [x, z] of [[-0.11, 0.1], [0.11, 0.1], [-0.11, -0.1], [0.11, -0.1]]) m.cyl(x * s, 0, z * s, 0.045 * s, 0.015 * s, WOOD, 6);
  horse(m, 0.32 * s, 0, 0, 0.55 * s, peddler ? 0x6a5040 : 0x8a7a68, Math.PI / 2);
  if (!peddler) { soldier(m, -0.28, 0, 0.14, 0.42, 0x8a7a60, Math.PI / 2, true); soldier(m, 0.12, 0, -0.18, 0.42, 0x8a7a60, Math.PI / 2, true); }
  else soldier(m, 0.0, 0, 0.16, 0.42, 0x6a4a8a, Math.PI / 2, false);
  return m.build();
}

/* A royal progress (heralds, knights, a gilded wagon and the standard) or an envoy's small train. */
export function buildProcession(envoy = false) {
  const m = new Mesher();
  const cloth = envoy ? 0xe8e4d8 : 0xb02828, trim = 0xd8b048;
  if (!envoy) {
    m.box(-0.05, 0.05, 0, 0.26, 0.05, 0.15, WOOD).box(-0.05, 0.1, 0, 0.24, 0.1, 0.14, cloth).gable(-0.05, 0.2, 0, 0.26, 0.05, 0.16, trim);
    for (const [x, z] of [[-0.14, 0.085], [0.04, 0.085], [-0.14, -0.085], [0.04, -0.085]]) m.cyl(x, 0, z, 0.045, 0.012, trim, 6);
    horse(m, 0.26, 0, 0.05, 0.6, 0xe8e0d0, Math.PI / 2); horse(m, 0.26, 0, -0.05, 0.6, 0xe8e0d0, Math.PI / 2);
    for (const [x, z] of [[0.62, 0.07], [0.62, -0.07], [-0.42, 0.07], [-0.42, -0.07]]) knight(m, x, 0, z, 0.62, cloth, Math.PI / 2);
    // the standard and the herald who rides before it
    m.box(0.62, 0.15, 0.07, 0.012, 0.5, 0.012, WOOD).box(0.6, 0.5, 0.07, 0.008, 0.13, 0.13, trim);
    knight(m, 0.9, 0, 0, 0.58, trim, Math.PI / 2);
  } else {
    knight(m, 0.3, 0, 0, 0.62, cloth, Math.PI / 2);
    horse(m, -0.05, 0, 0.04, 0.55, 0x6a5040, Math.PI / 2);
    m.box(-0.05, 0.14, 0.04, 0.16, 0.08, 0.12, 0x8a6a44);
    knight(m, -0.38, 0, -0.04, 0.58, 0x5a6a8a, Math.PI / 2);
    m.box(0.3, 0.15, 0.07, 0.012, 0.45, 0.012, WOOD).box(0.28, 0.46, 0.07, 0.008, 0.11, 0.11, 0xf0f0f0);
  }
  return m.build();
}

/* Bunting strung across the square, garlands and a maypole or bonfire for a town's feast, in town
   tile units round the plaza centre (cx, cz). Returns the geometry and where the fire burns. */
export function buildFestival(kind, cx, cz, seed = 1) {
  const m = new Mesher();
  const rng = new RNG(seed);
  const cols = [0xc83030, 0xe8c040, 0x3060b0, 0xf0f0e8, 0x38884a];
  const H = 0.85;
  // strings of pennants from the square out along the four streets
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x1 = cx + dx * 1.5, z1 = cz + dz * 1.5;
    m.box(x1, 0, z1, 0.05, H + 0.1, 0.05, WOOD);
    const n = 8, ang = Math.atan2(-(z1 - cz), x1 - cx);
    for (let i = 0; i <= n; i++) {
      const t = i / n, sag = Math.sin(t * Math.PI) * 0.12;
      const x = cx + (x1 - cx) * t, z = cz + (z1 - cz) * t;
      m.cone(x, H - sag - 0.16, z, 0.065, 0.15, cols[(i + seed) % cols.length], 3, ang);
      if (i < n) m.box((x + cx + (x1 - cx) * (i + 1) / n) / 2, H - sag, (z + cz + (z1 - cz) * (i + 1) / n) / 2, 0.012, 0.012, Math.hypot(x1 - cx, z1 - cz) / n, 0xe8e0c8, ang + Math.PI / 2);
    }
  }
  // a pole at the heart of the square, ribboned and crowned with a garland
  m.cyl(cx + 0.32, 0, cz + 0.32, 0.035, H + 0.4, 0xe8e0c8, 6);
  for (let k = 0; k < 6; k++) m.cyl(cx + 0.32, 0.15 + k * 0.17, cz + 0.32, 0.045, 0.05, cols[k % cols.length], 6);
  m.cyl(cx + 0.32, H + 0.32, cz + 0.32, 0.14, 0.06, 0x3a7a2a, 10);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; m.box(cx + 0.32 + Math.cos(a) * 0.2, H * 0.55, cz + 0.32 + Math.sin(a) * 0.2, 0.012, H * 0.6, 0.012, cols[k % cols.length], 0); }
  // trestle tables for the feast
  for (let k = 0; k < 2; k++) { const tx = cx - 0.6 + k * 0.25, tz = cz + rng.range(0.5, 0.8); m.box(tx, 0.06, tz, 0.08, 0.02, 0.4, WOOD_L).box(tx, 0, tz - 0.15, 0.06, 0.06, 0.02, WOOD).box(tx, 0, tz + 0.15, 0.06, 0.06, 0.02, WOOD); }
  // the bonfire (lit at night) for the winter and harvest feasts
  const fire = kind === "mining" || kind === "farming" || kind === "procession" || kind === "capital" ? { x: cx - 0.45, z: cz - 0.45 } : null;
  if (fire) { for (let k = 0; k < 5; k++) m.box(fire.x, 0, fire.z, 0.025, 0.14, 0.025, WOOD, k * 1.2); m.cyl(fire.x, 0, fire.z, 0.09, 0.02, STONE_D, 7); }
  // a lantern string for the Lantern Wake
  const glow = new Mesher();
  if (kind === "mining" || kind === "capital" || kind === "trade") for (const [dx, dz] of [[1, 1], [-1, -1]]) for (let i = 1; i < 6; i++) { const t = i / 6; glow.sphere(cx + dx * 1.5 * t, H - Math.sin(t * Math.PI) * 0.12 - 0.04, cz - dz * 1.5 * t, 0.045, 0xffc860, 5); }
  return { geo: m.build(), glow: glow.count ? glow.build() : null, fire };
}

/* ---------- Trees ---------- */
/* Distant trees: the same silhouettes from a handful of triangles. */
export function treeGeoLow(kind) {
  // open cones and a 20-sided ball: 8 to 23 triangles a tree, no hidden caps
  const m = new Mesher();
  const cone = (seg) => new THREE.ConeGeometry(1, 1, seg, 1, true).translate(0, 0.5, 0).toNonIndexed();
  const ball = new THREE.IcosahedronGeometry(1, 0);
  const trunk = (r, h, c) => m.addGeo(cone(3), c, 0, 0, 0, r, h, r);
  if (kind === "pine") { trunk(0.035, 0.16, 0x4a3020); m.addGeo(cone(5), 0x2e5230, 0, 0.08, 0, 0.17, 0.44, 0.17); }
  else if (kind === "oak") { trunk(0.04, 0.2, 0x5a3e26); m.addGeo(ball, 0x3e6a2a, 0, 0.25, 0, 0.18, 0.15, 0.18); }
  else if (kind === "birch") { trunk(0.025, 0.24, 0xd8d0c0); m.addGeo(cone(5), 0x6a8a3a, 0, 0.12, 0, 0.1, 0.3, 0.1); }
  else if (kind === "palm") { trunk(0.025, 0.36, 0x7a6040); m.addGeo(cone(5), 0x4a7a2a, 0, 0.27, 0, 0.18, 0.08, 0.18); }
  else m.addGeo(new THREE.OctahedronGeometry(1, 0), 0x4a6a2a, 0, 0.04, 0, 0.08, 0.06, 0.08);
  return m.build();
}
/* Seasons in the broadleaf woods, done in the shader so evergreens stay green: leaves are told apart
   by colour (much greener than they are blue; pine needles are bluer), then turn gold and rust in
   autumn (uLeaf.x) and bare grey-brown in winter (uLeaf.y), each tree its own shade; in spring
   (uLeaf.z) some of them blossom. */
export function seasonalLeaves(sh, uLeaf) {
  sh.uniforms.uLeaf = uLeaf;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTreeP;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvTreeP = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;\n#else\nvTreeP = vec2(0.0);\n#endif");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vTreeP; uniform vec3 uLeaf;").replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 lc = diffuseColor.rgb;
  float leaf = step(lc.b * 4.3, lc.g) * step(lc.r * 1.6, lc.g);
  float th = fract(sin(dot(floor(vTreeP * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
  float lum = dot(lc, vec3(0.3, 0.6, 0.1)) * 3.3;
  vec3 aut = mix(vec3(0.95, 0.62, 0.12), vec3(0.78, 0.26, 0.07), th) * lum * (0.85 + th * 0.3);
  aut = mix(aut, lc, step(0.8, th) * 0.6);
  vec3 bare = vec3(0.36, 0.31, 0.27) * lum * (0.9 + th * 0.2);
  diffuseColor.rgb = mix(lc, aut, leaf * uLeaf.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, bare, leaf * uLeaf.y);
  // spring blossom on one tree in four: orchards and hawthorn in pink and white
  vec3 bloom = mix(vec3(0.88, 0.42, 0.55), vec3(0.9, 0.74, 0.72), step(0.6, fract(th * 7.0))) * (0.5 + lum * 0.45);
  float pet = step(0.45, fract(sin(dot(floor(vTreeP * 9.0 + lc.rg * 40.0), vec2(12.9, 78.2))) * 437.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, bloom, leaf * uLeaf.z * step(th, 0.22) * mix(0.45, 0.8, pet));
}`);
}
export function treeGeo(kind) {
  const m = new Mesher();
  if (kind === "pine") {
    m.cyl(0, 0, 0, 0.025, 0.12, 0x4a3020, 5);
    m.cone(0, 0.08, 0, 0.16, 0.26, 0x2a4a2a, 7).cone(0, 0.22, 0, 0.12, 0.22, 0x2e5230, 7).cone(0, 0.34, 0, 0.08, 0.18, 0x335a34, 7);
  } else if (kind === "oak") {
    m.cyl(0, 0, 0, 0.03, 0.16, 0x5a3e26, 5);
    m.sphere(0, 0.24, 0, 0.15, 0x3e6a2a, 6, 0.85).sphere(0.08, 0.2, 0.05, 0.1, 0x46742e, 5).sphere(-0.07, 0.21, -0.05, 0.1, 0x386226, 5);
  } else if (kind === "birch") {
    m.cyl(0, 0, 0, 0.018, 0.22, 0xd8d0c0, 5);
    m.cone(0, 0.12, 0, 0.1, 0.3, 0x6a8a3a, 6);
  } else if (kind === "palm") {
    m.cyl(0, 0, 0, 0.02, 0.32, 0x7a6040, 5, 0.014);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.box(Math.cos(a) * 0.08, 0.3, Math.sin(a) * 0.08, 0.18, 0.01, 0.05, 0x4a7a2a, -a); }
  } else if (kind === "bush") {
    m.sphere(0, 0.04, 0, 0.07, 0x4a6a2a, 5, 0.7);
  }
  return m.build();
}
