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
import { grid, isPerimeter, T_LAND, T_WATER, T_RIVER } from "../sim/city.js";
import { RNG } from "../core/util.js";

const STONE = 0x9a9488, STONE_D = 0x77726a, WOOD = 0x6b4a2e, WOOD_L = 0x8a6a44, DIRT = 0x8a7656, PAVE = 0x8c8478, THATCH = 0xb89a5a, DARK = 0x2a2420;

export function palette(culture, rng) {
  const c = CULTURES[culture] || CULTURES.anglic;
  return { roof: c.roof, wall: c.wall, pick: (arr) => arr[Math.floor(rng.next() * arr.length)] };
}

/* ---------- houses ---------- */
function house(m, win, x, z, w, d, h, roofH, wallC, roofC, rng, ry = 0, timber = true) {
  m.box(x, 0, z, w, h, d, wallC, ry, 0.06);
  if (timber && !m.lod) {
    // dark timber beams on the corners and a jettied upper floor line
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const [ox, oz] of [[w / 2, d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]) m.box(x + c * ox + s * oz, 0, z - s * ox + c * oz, 0.04, h, 0.04, WOOD, ry);
    m.box(x, h * 0.5, z, w + 0.02, 0.03, d + 0.02, WOOD, ry);
  }
  m.gable(x, h, z, w + 0.08, roofH, d + 0.1, roofC, ry);
  if (rng.chance(0.5) && !m.lod) m.box(x + Math.cos(ry) * w * 0.3, h + roofH * 0.3, z - Math.sin(ry) * w * 0.3, 0.07, roofH * 0.9, 0.07, STONE_D, ry);
  // windows (lit at night)
  const floors = h > 0.5 ? 2 : 1;
  for (let f = 0; f < floors; f++) for (const side of [1, -1]) {
    const c = Math.cos(ry), s = Math.sin(ry), oz = (d / 2 + 0.005) * side;
    if (win.lod) { win.quadV(x + s * oz, 0.12 + f * h * 0.5, z + c * oz, w * 0.6, 0.08, 0xffc070, ry + (side < 0 ? Math.PI : 0)); continue; }
    for (const ox of [-w * 0.25, w * 0.25]) win.quadV(x + c * ox + s * oz, 0.12 + f * h * 0.5, z - s * ox + c * oz, 0.07, 0.09, 0xffc070, ry + (side < 0 ? Math.PI : 0));
  }
}
function crenels(m, x, y, z, w, d, size, color) {
  m.merlons(x, y, z + d / 2, w, 0, size * 0.6, size, color);
  m.merlons(x, y, z - d / 2, w, 0, size * 0.6, size, color);
  m.merlons(x + w / 2, y, z, d, Math.PI / 2, size * 0.6, size, color);
  m.merlons(x - w / 2, y, z, d, Math.PI / 2, size * 0.6, size, color);
}
function roundTower(m, win, x, z, r, h, roofC, stone = STONE, cone = true) {
  m.cyl(x, 0, z, r, h, stone, 10);
  if (cone) m.cone(x, h, z, r * 1.25, r * 2.2, roofC, 10);
  else { m.cyl(x, h, z, r * 1.12, 0.06, stone, 10); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.box(x + Math.cos(a) * r * 1.02, h + 0.06, z + Math.sin(a) * r * 1.02, 0.07, 0.07, 0.07, stone); } }
  win.quadV(x, h * 0.55, z + r + 0.005, 0.05, 0.08, 0xffc070);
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
  keep(m, win, glow, x, z, lvl, P, rng) {
    // 2x2 footprint centred at x,z
    const h = 1.2 + lvl * 0.35;
    m.box(x, 0, z, 1.3, h, 1.3, STONE, 0, 0.04);
    crenels(m, x, h, z, 1.3, 1.3, 0.12, STONE);
    for (const [ox, oz] of [[0.65, 0.65], [-0.65, 0.65], [0.65, -0.65], [-0.65, -0.65]]) roundTower(m, win, x + ox, z + oz, 0.2, h + 0.3, P.pick(P.roof), STONE, lvl > 1);
    m.box(x, h, z, 0.6, 0.35, 0.6, STONE_D);
    m.box(x, 0, z + 0.66, 0.26, 0.34, 0.03, DARK);
    for (const s of [-1, 1]) for (let f = 0; f < 3; f++) win.quadV(x + s * 0.3, 0.3 + f * h * 0.27, z + 0.655, 0.06, 0.1, 0xffc070);
    m.box(x, h + 0.35, z, 0.02, 0.4, 0.02, WOOD);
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
  road(m, win, glow, x, z, lvl, P, rng, s, extra) { m.plane(x, 0.012, z, 1.0, 1.0, extra.city ? PAVE : 0x9a8a6a); },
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
  const g = grid(st);
  const rng = new RNG(st.id * 7717 + 3);
  const P = palette(st.culture, rng);
  const L = opts.lod ? 1 : 0;
  const m = new Mesher(L), win = new Mesher(L), glow = new Mesher(L), scaf = new Mesher(L);
  const extra = { mills: [], flags: [], moor: [], wx: 0, wz: 0, city: opts.city, riverAxis: g.riverAxis };
  if (g.waterDir) { extra.wx = g.waterDir === "E" ? 1 : g.waterDir === "W" ? -1 : 0; extra.wz = g.waterDir === "S" ? 1 : g.waterDir === "N" ? -1 : 0; }
  const half = g.size / 2;
  const tx = (x) => x - half + 0.5;
  const season = opts.season || 0;
  // ground
  if (opts.ground !== false) for (let y = 0; y < g.size; y++) for (let x = 0; x < g.size; x++) {
    const t = g.tiles[y * g.size + x];
    if (t === T_LAND && st.b.some((b) => b.x === x && b.y === y)) m.plane(tx(x), 0.004, tx(y), 1.0, 1.0, mixHex(DIRT, 0x7a8a4a, 0.25 + rng.next() * 0.2));
  }
  // the plaza
  m.plane(tx(g.cx), 0.01, tx(g.cy), 1.0, 1.0, PAVE);
  if (st.type !== "village") m.cyl(tx(g.cx), 0, tx(g.cy), 0.14, 0.12, STONE, 10).cyl(tx(g.cx), 0.12, tx(g.cy), 0.08, 0.04, 0x4a7aa0, 10);
  else m.cyl(tx(g.cx), 0, tx(g.cy), 0.1, 0.12, STONE, 8);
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
    fn(m, win, glow, cx, cz, b.lvl, P, rng, season, extra);
  }
  // ---- defences on the perimeter
  const walls = st.b.filter((b) => b.t === "walls" && !b.prog).reduce((a, b) => a + b.lvl, 0) + (st.type === "castle" ? 1 : 0);
  const towers = st.b.filter((b) => b.t === "tower" && !b.prog).reduce((a, b) => a + b.lvl, 0);
  const gate = st.b.some((b) => b.t === "gatehouse" && !b.prog);
  if (walls > 0) {
    const R = half - 0.15;
    const H = walls === 1 ? 0.45 : walls === 2 ? 0.75 : 1.05;
    const mat = walls === 1 ? WOOD : STONE;
    const thick = walls === 1 ? 0.1 : 0.22;
    const sides = [["N", 0, -R, 0], ["S", 0, R, 0], ["W", -R, 0, Math.PI / 2], ["E", R, 0, Math.PI / 2]];
    for (const [dir, x, z, ry] of sides) {
      if (dir === g.waterDir) continue;
      const gapAt = 0; // gate in the middle of each landward side
      const segs = [[-R, gapAt - 0.4], [gapAt + 0.4, R]];
      for (const [a, b2] of segs) {
        const mid = (a + b2) / 2, len = b2 - a;
        const px = ry ? x : mid, pz = ry ? mid : z;
        if (walls === 1) { for (let t = a; t < b2; t += 0.12) m.cyl(ry ? x : t + 0.06, 0, ry ? t + 0.06 : z, 0.055, H + (rng.next() * 0.06), WOOD, 5); }
        else { m.box(px, 0, pz, ry ? thick : len, H, ry ? len : thick, mat, 0, 0.03); m.merlons(px, H, pz, len, ry ? Math.PI / 2 : 0, thick * 0.5, 0.09, mat); }
      }
      // gate
      const gx = ry ? x : 0, gz = ry ? 0 : z;
      if (gate || walls >= 2) {
        for (const s2 of [-1, 1]) roundTower(m, win, gx + (ry ? 0 : s2 * 0.45), gz + (ry ? s2 * 0.45 : 0), 0.2, H + 0.35, P.pick(P.roof), STONE, false);
        m.box(gx, H * 0.55, gz, ry ? thick + 0.08 : 0.8, H * 0.45 + 0.1, ry ? 0.8 : thick + 0.08, STONE);
        if (gate) m.box(gx, H + 0.1, gz, ry ? 0.5 : 0.9, 0.35, ry ? 0.9 : 0.5, STONE_D).gable(gx, H + 0.45, gz, ry ? 0.5 : 0.9, 0.3, ry ? 0.9 : 0.5, P.pick(P.roof), ry ? Math.PI / 2 : 0);
      } else for (const s2 of [-1, 1]) m.box(gx + (ry ? 0 : s2 * 0.42), 0, gz + (ry ? s2 * 0.42 : 0), 0.14, H + 0.2, 0.14, mat);
    }
    // corner towers
    const corners = [[-R, -R], [R, -R], [-R, R], [R, R]];
    corners.forEach(([x, z], i) => {
      const nearWater = g.waterDir && ((g.waterDir === "E" && x > 0) || (g.waterDir === "W" && x < 0) || (g.waterDir === "S" && z > 0) || (g.waterDir === "N" && z < 0));
      if (walls === 1) m.box(x, 0, z, 0.3, H + 0.35, 0.3, WOOD).box(x, H + 0.35, z, 0.38, 0.05, 0.38, WOOD_L);
      else roundTower(m, win, x, z, 0.28, H + 0.45 + (i < towers ? 0.3 : 0), P.pick(P.roof), STONE, i < towers || nearWater);
    });
    // extra towers along the walls
    for (let i = 4; i < towers + 4 && i < 8; i++) { const [x, z] = [[0, -R], [0, R], [-R, 0], [R, 0]][i - 4]; void x; void z; }
  } else if (towers) {
    roundTower(m, win, tx(g.cx) + 1.2, tx(g.cy) - 1.2, 0.22, 1.0, P.pick(P.roof));
  }
  // flags on the keep and gates
  const keepB = st.b.find((b) => b.t === "keep" && !b.prog);
  if (keepB) extra.flags.push({ x: tx(keepB.x) + 0.5, y: 1.2 + keepB.lvl * 0.35 + 0.75, z: tx(keepB.y) + 0.5, h: 0.32 });
  if (!keepB && st.type !== "village") extra.flags.push({ x: tx(g.cx), y: 0.9, z: tx(g.cy), h: 0.22, pole: true });
  if (st.type === "village") extra.flags.push({ x: tx(g.cx) + 0.3, y: 0.7, z: tx(g.cy), h: 0.18, pole: true });
  return { geo: m.count ? m.build() : null, win: win.count ? win.build() : null, glow: glow.count ? glow.build() : null, scaf: scaf.count ? scaf.build() : null, ...extra, size: g.size, grid: g };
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
