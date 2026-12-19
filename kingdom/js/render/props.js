/* Sovereign · render/props.js
   The small things that make the land feel lived in, scattered by rules rather than at random:
   - along roads: stones and tufts of grass at the verges, bushes, wildflowers, fences where the
     road passes farmland near a village, lanterns on the approaches to cities, milestones on
     the merchant roads, carts pulled over at the roadside, abandoned wagons on lonely trails,
     travellers' campfires, and signposts wherever roads meet;
   - by water: reeds along slow rivers and lake shores, lily pads, wooden jetties with rowing
     boats on the larger lakes, boulders and tide pools on rocky shores, driftwood and dune grass
     on beaches, fishing boats and jetties by coastal villages, warehouses and cargo by ports,
     and lighthouses on the headlands near coastal cities;
   - in the country: hay bales in the fields around villages, fallen trees in the woods and
     boulders on the hills.
   Everything is merged into one mesh per 32×32 chunk of the map, built once per world; chunks
   far from the camera are hidden and the quality profile sets the density. Nothing is
   generated per frame. */
import * as THREE from "three";
import { W, H, idx, inb, B } from "../world/worldgen.js";
import { meshHeight } from "./terrain.js";
import { Mesher } from "./mesher.js";
import { RNG, clamp } from "../core/util.js";

const CH = 32;
// colours
const ROCK = [0x8a857c, 0x7a766f, 0x9a948a, 0x6f6b64], WOOD = 0x6b4a2e, WOOD_D = 0x4f3722, WOOD_L = 0x8f6d46;
const GRASS = [0x5d7a36, 0x6b8a3c, 0x4f6c2e], DUNE = 0x9aa05a, REED = [0x7a8a44, 0x8c8a4c, 0x6a7a3a];
const FLOWERS = [0xe8d84a, 0xf2f0e6, 0xc85a8a, 0x8a6ad0, 0xe07a3a, 0xd94040];
export const LAMP = 0xffd870; // lamps glow at night (the material picks this colour out)
const HAY = 0xd2b45a, CANVAS = 0xe6dcc4, ROOF = 0x7a4e36, WHITE = 0xece8de, RED = 0xa8382c;

export function buildProps(world, T, o) {
  const { roadNet, rivers, spots, towns, density = 1 } = o;
  const rng = new RNG(world.seed + 909);
  const chunks = new Map();
  const NX = Math.ceil(W / CH);
  const M = (x, z) => {
    const key = clamp(Math.floor(x / CH), 0, NX - 1) + Math.floor(clamp(z, 0, H - 1) / CH) * NX;
    let c = chunks.get(key);
    if (!c) chunks.set(key, (c = { m: new Mesher(), cx: (Math.floor(x / CH) + 0.5) * CH, cz: (Math.floor(z / CH) + 0.5) * CH }));
    return c.m;
  };
  const gy = (x, z) => meshHeight(T, x, z);
  const cellOf = (x, z) => idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(z), 0, H - 1));
  const dry = (x, z) => { const i = cellOf(x, z); return world.h[i] > 0.01 && !world.river[i] && gy(x, z) > 0.03; };
  const inTown = (x, z, f = 1, pad = 0) => spots.some((t) => Math.abs(t.x - x) < t.r * f + pad && Math.hypot(t.x - x, t.y - z) < t.r * f + pad);
  const nearest = (x, z) => { let best = null, bd = 1e9; for (const t of towns) { const d = Math.hypot(t.x - x, t.y - z) - t.r; if (d < bd) { bd = d; best = t; } } return [best, bd]; };
  const chance = (p) => rng.next() < p * density;
  const campfires = [], lights = [];

  /* ---- little builders ---- */
  const rock = (x, z, s, sink = 0.3) => {
    const m = M(x, z), y = gy(x, z);
    m.sphere(x, y + s * (0.5 - sink), z, s, rng.pick(ROCK), 5, 0.55 + rng.next() * 0.35);
    if (rng.next() < 0.4) m.sphere(x + s * 0.9, y + s * 0.15, z + s * 0.3, s * 0.5, rng.pick(ROCK), 4, 0.6);
  };
  const tuft = (x, z, col = rng.pick(GRASS), s = 1) => {
    const m = M(x, z), y = gy(x, z);
    for (let k = 0; k < 3; k++) m.cone(x + (rng.next() - 0.5) * 0.06 * s, y - 0.005, z + (rng.next() - 0.5) * 0.06 * s, 0.016 * s, (0.05 + rng.next() * 0.04) * s, col, 3, rng.next() * 6);
  };
  const flowers = (x, z) => {
    const m = M(x, z), c = rng.pick(FLOWERS);
    for (let k = 0; k < 5; k++) { const fx = x + (rng.next() - 0.5) * 0.22, fz = z + (rng.next() - 0.5) * 0.22; m.box(fx, gy(fx, fz) + 0.012, fz, 0.018, 0.012, 0.018, rng.next() < 0.75 ? c : rng.pick(FLOWERS)); }
  };
  const bush = (x, z, s = 1) => { const m = M(x, z), y = gy(x, z); m.sphere(x, y + 0.04 * s, z, 0.07 * s, rng.pick(GRASS), 5, 0.75); m.sphere(x + 0.05 * s, y + 0.03 * s, z + 0.03 * s, 0.05 * s, rng.pick(GRASS), 4, 0.7); };
  const fence = (ax, az, bx, bz) => {
    const m = M(ax, az), len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
    const ya = gy(ax, az), yb = gy(bx, bz), mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ya + yb) / 2;
    m.box(ax, ya - 0.01, az, 0.016, 0.085, 0.016, WOOD_D, ry);
    m.box(mx, my + 0.05, mz, len, 0.012, 0.01, WOOD, ry).box(mx, my + 0.025, mz, len, 0.012, 0.01, WOOD, ry);
  };
  const lantern = (x, z) => {
    const m = M(x, z), y = gy(x, z);
    // at the scale of the town's houses (a cottage stands about 0.12 high)
    m.box(x, y - 0.01, z, 0.011, 0.1, 0.011, WOOD_D).box(x, y + 0.085, z, 0.022, 0.022, 0.022, LAMP).box(x, y + 0.107, z, 0.03, 0.008, 0.03, WOOD_D);
    lights.push([x, y + 0.095, z]);
  };
  const cart = (x, z, ry, wreck = false) => {
    const m = M(x, z), y = gy(x, z), c = Math.cos(ry), s = Math.sin(ry);
    const P = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz]; // local x along the cart, z across
    if (!wreck) {
      m.box(x, y + 0.06, z, 0.2, 0.05, 0.11, WOOD_L, ry);
      for (const sd of [-1, 1]) { const [wx, wz] = P(0, 0.065 * sd); m.addGeo(WHEEL(), WOOD_D, wx, y + 0.055, wz, 0.055, 0.055, 0.02, Math.PI / 2, ry, 0); }
      const [sx, sz] = P(0.17, 0); m.box(sx, y + 0.035, sz, 0.16, 0.012, 0.07, WOOD, ry);
      if (rng.next() < 0.6) m.box(x, y + 0.11, z, 0.16, 0.06, 0.1, rng.next() < 0.5 ? CANVAS : HAY, ry);
      if (rng.next() < 0.5) { const [bx, bz] = P(-0.02, 0.0); m.cyl(bx - 0.03, y + 0.11, bz, 0.025, 0.05, WOOD); }
    } else {
      // tipped over on one side, a wheel lying in the grass
      m.addGeo(BOXG(), WOOD_D, x, y + 0.03, z, 0.2, 0.05, 0.11, 0.5, ry, 0.12);
      const [wx, wz] = P(0.05, 0.17); m.addGeo(WHEEL(), 0x3e2c1c, wx, y + 0.008, wz, 0.055, 0.055, 0.02, 0, ry, 0);
      const [px, pz] = P(-0.18, -0.05); m.box(px, y, pz, 0.14, 0.01, 0.012, 0x3e2c1c, ry + 0.6);
    }
  };
  const campfire = (x, z) => {
    const m = M(x, z), y = gy(x, z);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283; m.sphere(x + Math.cos(a) * 0.05, y + 0.006, z + Math.sin(a) * 0.05, 0.014, ROCK[1], 4, 0.7); }
    m.box(x, y + 0.008, z, 0.08, 0.012, 0.014, WOOD_D, 0.5).box(x, y + 0.012, z, 0.08, 0.012, 0.014, WOOD_D, 2.1);
    // a bedroll and a log to sit on
    m.box(x + 0.11, y + 0.004, z + 0.03, 0.12, 0.012, 0.045, 0x7a5a3a, 0.4).addGeo(LOG(), WOOD, x - 0.1, y + 0.018, z - 0.04, 0.02, 0.12, 0.02, 0, 0.9, Math.PI / 2);
    campfires.push([x, y + 0.03, z]);
  };
  const signpost = (x, z, dirs) => {
    const m = M(x, z), y = gy(x, z);
    m.box(x, y - 0.01, z, 0.013, 0.13, 0.013, WOOD_D);
    dirs.slice(0, 3).forEach((d, k) => { const ry = Math.atan2(-d[1], d[0]); m.box(x + d[0] * 0.032, y + 0.105 - k * 0.022, z + d[1] * 0.032, 0.058, 0.016, 0.006, WOOD_L, ry); });
  };
  const reeds = (x, z, n = 5) => {
    const m = M(x, z), y = Math.max(0, gy(x, z));
    for (let k = 0; k < n; k++) m.cone(x + (rng.next() - 0.5) * 0.12, y - 0.02, z + (rng.next() - 0.5) * 0.12, 0.009, 0.09 + rng.next() * 0.08, rng.pick(REED), 3);
    if (rng.next() < 0.5) m.box(x + 0.02, y + 0.09, z, 0.012, 0.03, 0.012, 0x5a3a22); // a bulrush head
  };
  const boat = (x, y, z, ry, len = 0.26) => {
    const m = M(x, z);
    m.hull(x, y - 0.02, z, len, len * 0.38, 0.05, WOOD, ry);
    m.box(x, y + 0.018, z, len * 0.1, 0.01, len * 0.34, WOOD_L, ry);
  };
  const jetty = (sx, sz, ex, ez, wl) => {
    const len = Math.hypot(ex - sx, ez - sz); if (len < 0.2) return;
    const ry = Math.atan2(-(ez - sz), ex - sx), m = M(sx, sz), n = Math.ceil(len / 0.14);
    const top = Math.max(wl + 0.05, gy(sx, sz) + 0.02);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; m.box(sx + (ex - sx) * t, top - 0.012, sz + (ez - sz) * t, len / n - 0.01, 0.014, 0.1, k % 3 ? WOOD_L : WOOD, ry); }
    for (let k = 0; k <= n; k += 2) { const t = k / n; for (const sd of [-1, 1]) { const px = sx + (ex - sx) * t - Math.sin(ry) * 0.045 * sd, pz = sz + (ez - sz) * t - Math.cos(ry) * 0.045 * sd; m.box(px, wl - 0.1, pz, 0.016, top - wl + 0.1, 0.016, WOOD_D); } }
    return { x: ex, z: ez, ry, top };
  };
  const barrels = (x, z, n) => { const m = M(x, z), y = gy(x, z); for (let k = 0; k < n; k++) m.cyl(x + (k % 3) * 0.05, y, z + Math.floor(k / 3) * 0.05, 0.022, 0.05, k % 2 ? WOOD : WOOD_L, 6); };
  const crates = (x, z, n) => { const m = M(x, z), y = gy(x, z); for (let k = 0; k < n; k++) m.box(x + (k % 2) * 0.06, y + Math.floor(k / 4) * 0.05, z + (Math.floor(k / 2) % 2) * 0.06, 0.05, 0.05, 0.05, k % 2 ? 0x9a7a4c : 0x86683e, rng.next() * 0.3); };
  const hay = (x, z, ry) => { const m = M(x, z), y = gy(x, z); m.addGeo(LOG(), HAY, x, y + 0.035, z, 0.04, 0.07, 0.04, 0, ry, Math.PI / 2); };
  const log = (x, z, ry, s = 1) => { const m = M(x, z), y = gy(x, z); m.addGeo(LOG(), 0x5e4630, x, y + 0.022 * s, z, 0.024 * s, 0.32 * s, 0.024 * s, 0, ry, Math.PI / 2); m.cyl(x + Math.cos(ry) * 0.2 * s, y - 0.01, z - Math.sin(ry) * 0.2 * s, 0.03 * s, 0.05 * s, 0x6a5038, 6); };

  /* ---- roads ---- */
  const ends = new Map();
  for (const ch of roadNet.chains) {
    const L = ch.length;
    const sideFence = rng.next() < 0.5 ? 1 : -1;
    for (const [a, b] of [[0, Math.min(3, L - 1)], [L - 1, Math.max(0, L - 4)]]) {
      const key = Math.round(ch[a].x * 4) + ":" + Math.round(ch[a].z * 4);
      const e = ends.get(key) || { x: ch[a].x, z: ch[a].z, dirs: [] };
      const dx = ch[b].x - ch[a].x, dz = ch[b].z - ch[a].z, dl = Math.hypot(dx, dz) || 1;
      e.dirs.push([dx / dl, dz / dl]);
      ends.set(key, e);
    }
    let fenceOn = false;
    for (let k = 1; k < L - 1; k++) {
      const p = ch[k], q = ch[k + 1], pr = ch[k - 1];
      if (inTown(p.x, p.z, 0.72)) continue;
      let dx = q.x - pr.x, dz = q.z - pr.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const nx = -dz, nz = dx, hw = p.w / 2;
      const side = rng.next() < 0.5 ? -1 : 1;
      const at = (off, sd = side) => [p.x + nx * off * sd, p.z + nz * off * sd];
      const i = cellOf(p.x, p.z), b = world.biome[i];
      const [t, d] = nearest(p.x, p.z);
      const big = t && (t.type === "city" || t.capital);
      const pass = (xz) => dry(xz[0], xz[1]) && !inTown(xz[0], xz[1], 0.75);
      // verge stones and grass
      if (chance(p.s === 5 ? 0.12 : 0.04)) { const xz = at(hw + 0.05 + rng.next() * 0.18); if (pass(xz)) rock(xz[0], xz[1], 0.025 + rng.next() * 0.035); }
      if (p.s !== 3 && chance(0.16)) { const xz = at(hw + 0.02 + rng.next() * 0.1); if (pass(xz)) tuft(xz[0], xz[1]); }
      if ((b === B.GRASS || b === B.FARM || b === B.FOREST) && chance(0.03)) { const xz = at(hw + 0.2 + rng.next() * 0.3); if (pass(xz)) bush(xz[0], xz[1], 0.8 + rng.next() * 0.6); }
      if ((b === B.GRASS || b === B.FARM) && chance(0.05)) { const xz = at(hw + 0.12 + rng.next() * 0.3); if (pass(xz)) flowers(xz[0], xz[1]); }
      // fences on the farm roads around villages
      if (t && d < 5 && d > 0.4 && (b === B.FARM || b === B.GRASS) && p.c <= 1) {
        if (k % 8 === 0) fenceOn = rng.next() < 0.6;
        if (fenceOn) { const a = at(hw + 0.14, sideFence), c2 = [q.x + nx * (hw + 0.14) * sideFence, q.z + nz * (hw + 0.14) * sideFence]; if (pass(a) && pass(c2)) fence(a[0], a[1], c2[0], c2[1]); }
      }
      // lanterns on the approaches to cities
      if (big && d < 3.5 && p.c >= 1 && k % 4 === 0) { const xz = at(hw + 0.06, (k >> 2) % 2 ? 1 : -1); if (pass(xz)) lantern(xz[0], xz[1]); }
      // milestones on the trade roads
      if (p.c >= 1 && d > 3 && k % 22 === 11) { const xz = at(hw + 0.07, 1); if (pass(xz)) { const m = M(xz[0], xz[1]); m.box(xz[0], gy(xz[0], xz[1]) - 0.01, xz[1], 0.03, 0.065, 0.02, 0xa09a8c, Math.atan2(-dz, dx)); } }
      // carts pulled over near towns, wrecks on lonely trails
      if (p.c >= 1 && d < 10 && d > 1 && chance(0.006)) { const xz = at(hw + 0.12); if (pass(xz)) cart(xz[0], xz[1], Math.atan2(-dz, dx)); }
      if (p.c === 0 && d > 6 && chance(0.004)) { const xz = at(hw + 0.25); if (pass(xz)) cart(xz[0], xz[1], Math.atan2(-dz, dx) + rng.range(-0.8, 0.8), true); }
      // travellers' campfires on the long empty stretches
      if (d > 6 && campfires.length < 4 + 18 * density && chance(0.009)) { const xz = at(hw + 0.35); if (pass(xz)) campfire(xz[0], xz[1]); }
    }
  }
  // signposts where roads meet outside towns
  for (const e of ends.values()) {
    if (e.dirs.length < 3 || inTown(e.x, e.z, 1, 0.6)) continue;
    const a = e.dirs[0], x = e.x - a[1] * 0.28 + a[0] * 0.1, z = e.z + a[0] * 0.28 + a[1] * 0.1;
    if (dry(x, z)) signpost(x, z, e.dirs);
  }

  /* ---- rivers ---- */
  for (const ch of rivers) {
    for (let k = 1; k < ch.length - 1; k++) {
      const p = ch[k];
      if (inTown(p.x, p.z, 0.75, 0.3)) continue;
      const i = cellOf(p.x, p.z), b = world.biome[i], hh = world.h[i];
      const dx = ch[k + 1].x - ch[k - 1].x, dz = ch[k + 1].z - ch[k - 1].z, dl = Math.hypot(dx, dz) || 1;
      const nx = -dz / dl, nz = dx / dl;
      for (const sd of [-1, 1]) {
        const off = p.w / 2 + 0.02 + rng.next() * 0.06, x = p.x + nx * off * sd, z = p.z + nz * off * sd;
        if (hh < 0.3 && (b === B.MARSH || b === B.GRASS || b === B.FARM || b === B.FOREST) && chance(p.st ? 0.04 : 0.09)) reeds(x, z, 3 + Math.floor(rng.next() * 4));
        else if (hh >= 0.3 && chance(0.03)) rock(x, z, 0.03 + rng.next() * 0.04, 0.4);
      }
    }
  }

  /* ---- lakes ---- */
  for (const L of world.lakes || []) {
    const set = new Set(L.cells);
    const shore = [];
    for (const j of L.cells) { const x = j % W, y = (j / W) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const nx = x + a, ny = y + b; if (!inb(nx, ny)) continue; const n = idx(nx, ny); if (!set.has(n) && world.h[n] > 0) shore.push([nx, ny, x, y]); } }
    for (const [sx, sy, lx, ly] of shore) {
      if (inTown(sx + 0.5, sy + 0.5, 1, 0.5)) continue;
      // halfway between the shore cell and the lake: the waterline
      const x = (sx + lx) / 2 + 0.5 + (rng.next() - 0.5) * 0.4, z = (sy + ly) / 2 + 0.5 + (rng.next() - 0.5) * 0.4;
      if (chance(0.35)) reeds(x, z, 4 + Math.floor(rng.next() * 4));
      if (chance(0.12)) { const lxp = lx + 0.5 + (rng.next() - 0.5) * 0.5, lzp = ly + 0.5 + (rng.next() - 0.5) * 0.5; const m = M(lxp, lzp); const y = o.lakeY(L); for (let k = 0; k < 3; k++) m.cyl(lxp + (rng.next() - 0.5) * 0.15, y + 0.004, lzp + (rng.next() - 0.5) * 0.15, 0.025, 0.004, 0x4f7a35, 6); }
    }
    // a jetty and a rowing boat on the bigger lakes
    if (L.cells.length >= 12 && shore.length) {
      const [sx, sy, lx, ly] = shore[Math.floor(rng.next() * shore.length)];
      if (!inTown(sx + 0.5, sy + 0.5, 1, 1)) {
        const y = o.lakeY(L), dx = lx - sx, dz = ly - sy, dl = Math.hypot(dx, dz) || 1;
        const j = jetty(sx + 0.5, sy + 0.5, sx + 0.5 + (dx / dl) * 0.9, sy + 0.5 + (dz / dl) * 0.9, y);
        if (j) boat(j.x - Math.sin(j.ry) * 0.12, y, j.z - Math.cos(j.ry) * 0.12, j.ry + 0.2);
      }
      const c = L.cells[Math.floor(L.cells.length / 2)];
      if (chance(0.8)) boat((c % W) + 0.5, o.lakeY(L), ((c / W) | 0) + 0.5, rng.next() * 6.28, 0.22);
    }
  }

  /* ---- coasts ---- */
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = idx(x, y);
    if (!world.coast[i] || world.h[i] <= 0) continue;
    if (inTown(x + 0.5, y + 0.5, 1, 0.4)) continue;
    // direction to the open sea
    let sx = 0, sz = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = idx(x + a, y + b); if (world.h[n] <= 0 && world.ocean[n]) { sx += a; sz += b; } }
    const sl = Math.hypot(sx, sz); if (!sl) continue;
    sx /= sl; sz /= sl;
    const bi = world.biome[i], rocky = bi !== B.BEACH && world.h[i] > 0.1;
    const ex = x + 0.5 + sx * 0.55, ez = y + 0.5 + sz * 0.55;
    if (rocky) {
      if (chance(0.4)) for (let k = 0; k < 2 + Math.floor(rng.next() * 3); k++) { const rx = ex + (rng.next() - 0.5) * 0.6, rz = ez + (rng.next() - 0.5) * 0.6; const m = M(rx, rz), yy = Math.max(gy(rx, rz), -0.04); const s = 0.04 + rng.next() * 0.07; m.sphere(rx, yy + s * 0.2, rz, s, rng.pick(ROCK), 5, 0.6 + rng.next() * 0.4); }
      if (chance(0.08)) { const m = M(ex, ez), yy = Math.max(gy(ex, ez), 0); m.cyl(ex - sx * 0.2, yy + 0.004, ez - sz * 0.2, 0.06, 0.006, 0x2f5a66, 7); } // tide pool
    } else {
      if (chance(0.05)) log(ex - sx * 0.25, ez - sz * 0.25, rng.next() * 6.28, 0.7); // driftwood
      if (chance(0.3)) { const tx = x + 0.5 - sx * 0.2 + (rng.next() - 0.5) * 0.5, tz = y + 0.5 - sz * 0.2 + (rng.next() - 0.5) * 0.5; if (dry(tx, tz)) tuft(tx, tz, DUNE, 1.2); }
    }
  }
  // harbours: fishing jetties and boats by coastal villages, warehouses and cargo by ports,
  // and a lighthouse on the headland near every coastal city or castle
  for (const t of towns) {
    if (!t.coastal) continue;
    const big = t.type !== "village";
    // the nearest sea cell just outside the walls and the land cell before it
    let best = null;
    // march out from the walls in every direction to the first open water; the shortest wins
    for (let a = 0; a < 32; a++) {
      const ang = (a / 32) * 6.283, cx = Math.cos(ang), cz = Math.sin(ang);
      let last = null;
      for (let r = t.r * 0.95; r < t.r + 7; r += 0.25) {
        const wx = t.x + cx * r, wz = t.y + cz * r, ci = cellOf(wx, wz);
        if (world.h[ci] <= 0 && world.ocean[ci]) { if (last && (!best || r < best.r)) best = { lx: last[0], lz: last[1], wx: wx + cx * 0.5, wz: wz + cz * 0.5, ang, r }; break; }
        if (world.road[ci] || world.river[ci]) { last = null; continue; }
        if (dry(wx, wz) && !inTown(wx, wz, 0.95)) last = [wx, wz];
      }
    }
    if (best) {
      const j = jetty(best.lx, best.lz, best.wx, best.wz, 0);
      if (j) {
        boat(j.x + Math.sin(j.ry) * 0.12, 0, j.z + Math.cos(j.ry) * 0.12, j.ry - 0.1);
        if (rng.next() < 0.7) boat(j.x - Math.sin(j.ry) * 0.14, 0, j.z - Math.cos(j.ry) * 0.14, j.ry + 0.15, 0.22);
      }
      const bx = best.lx - Math.cos(best.ang) * 0.3, bz = best.lz - Math.sin(best.ang) * 0.3;
      if (dry(bx, bz)) {
        barrels(bx + 0.1, bz, 3 + Math.floor(rng.next() * 4)); crates(bx - 0.12, bz + 0.1, big ? 6 : 3);
        // drying racks for nets
        const m = M(bx, bz), y = gy(bx, bz), ry = best.ang + Math.PI / 2;
        m.box(bx + 0.15, y - 0.01, bz - 0.15, 0.012, 0.09, 0.012, WOOD_D).box(bx + 0.15 + Math.cos(ry) * 0.16, y - 0.01, bz - 0.15 - Math.sin(ry) * 0.16, 0.012, 0.09, 0.012, WOOD_D).box(bx + 0.15 + Math.cos(ry) * 0.08, y + 0.04, bz - 0.15 - Math.sin(ry) * 0.08, 0.17, 0.05, 0.004, 0x8a8a6a, ry);
        if (big) {
          // a warehouse beside the quay
          const hx = bx - Math.cos(best.ang) * 0.35 + Math.sin(best.ang) * 0.35, hz = bz - Math.sin(best.ang) * 0.35 - Math.cos(best.ang) * 0.35;
          if (dry(hx, hz) && !inTown(hx, hz, 0.9)) { const mm = M(hx, hz), yy = gy(hx, hz); mm.box(hx, yy - 0.02, hz, 0.34, 0.16, 0.2, 0xb8a888, -best.ang).gable(hx, yy + 0.14, hz, 0.36, 0.1, 0.22, ROOF, -best.ang); }
        }
      }
    }
    if (big) {
      // lighthouse: the coastal cell nearby with the most open sea around it
      let lh = null, score = -1;
      for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
        const cx = Math.floor(t.x) + dx, cy = Math.floor(t.y) + dy;
        if (!inb(cx, cy)) continue;
        const ci = idx(cx, cy);
        if (!world.coast[ci] || world.h[ci] <= 0 || world.road[ci] || inTown(cx + 0.5, cy + 0.5, 1, 1)) continue;
        let n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (inb(cx + a, cy + b) && world.ocean[idx(cx + a, cy + b)] && world.h[idx(cx + a, cy + b)] <= 0) n++;
        if (n > score) { score = n; lh = [cx + 0.5, cy + 0.5]; }
      }
      if (lh && score >= 12) {
        const [x, z] = lh, m = M(x, z), y = gy(x, z);
        m.cyl(x, y - 0.05, z, 0.1, 0.1, 0x8a857c, 8);
        m.cyl(x, y + 0.05, z, 0.07, 0.42, WHITE, 8, 0.05).cyl(x, y + 0.2, z, 0.064, 0.07, RED, 8, 0.06);
        m.cyl(x, y + 0.47, z, 0.075, 0.02, 0x3a3a3a, 8).box(x, y + 0.49, z, 0.07, 0.06, 0.07, LAMP).cone(x, y + 0.55, z, 0.06, 0.07, RED, 8);
        lights.push([x, y + 0.52, z, 1]);
      }
    }
  }

  /* ---- countryside ---- */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), b = world.biome[i];
    if (world.h[i] <= 0.02 || world.river[i] || world.road[i]) continue;
    const cx = x + 0.5, cz = y + 0.5;
    if (b === B.FARM || b === B.GRASS) {
      const [t, d] = nearest(cx, cz);
      if (t && d > 0.6 && d < 6 && b === B.FARM && chance(0.14)) {
        const ry = rng.next() * 3.14, n = 2 + Math.floor(rng.next() * 3);
        for (let k = 0; k < n; k++) { const hx = cx + Math.cos(ry) * (k - n / 2) * 0.16, hz = cz - Math.sin(ry) * (k - n / 2) * 0.16; if (dry(hx, hz) && !inTown(hx, hz, 0.85)) hay(hx, hz, ry + Math.PI / 2); }
      }
      if (chance(0.08)) { const fx = cx + (rng.next() - 0.5) * 0.8, fz = cz + (rng.next() - 0.5) * 0.8; if (dry(fx, fz) && !inTown(fx, fz, 0.85)) flowers(fx, fz); }
      if (chance(0.02)) { const fx = cx + (rng.next() - 0.5) * 0.8, fz = cz + (rng.next() - 0.5) * 0.8; if (dry(fx, fz) && !inTown(fx, fz, 0.85)) rock(fx, fz, 0.03 + rng.next() * 0.03); }
    } else if (b === B.FOREST || b === B.PINE) {
      if (chance(0.035)) { const fx = cx + (rng.next() - 0.5) * 0.7, fz = cz + (rng.next() - 0.5) * 0.7; if (dry(fx, fz) && !inTown(fx, fz, 1, 0.3)) log(fx, fz, rng.next() * 6.28, 0.8 + rng.next() * 0.5); }
    } else if (b === B.HILLS || b === B.MOUNTAIN || b === B.ARID || b === B.TUNDRA) {
      if (chance(b === B.MOUNTAIN ? 0.12 : 0.07)) { const fx = cx + (rng.next() - 0.5) * 0.8, fz = cz + (rng.next() - 0.5) * 0.8; if (dry(fx, fz) && !inTown(fx, fz, 1, 0.3)) rock(fx, fz, 0.05 + rng.next() * 0.1, 0.35); }
    } else if (b === B.MARSH) {
      if (chance(0.25)) { const fx = cx + (rng.next() - 0.5) * 0.8, fz = cz + (rng.next() - 0.5) * 0.8; if (!inTown(fx, fz, 1, 0.3)) reeds(fx, fz, 3 + Math.floor(rng.next() * 4)); }
    }
  }

  const out = [];
  for (const c of chunks.values()) if (c.m.count) out.push({ geo: c.m.build(), cx: c.cx, cz: c.cz });
  return { chunks: out, campfires, lights };
}

let _wheel = null, _log = null, _boxg = null;
const WHEEL = () => _wheel || (_wheel = new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed());
const LOG = () => _log || (_log = new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed());
const BOXG = () => _boxg || (_boxg = new THREE.BoxGeometry(1, 1, 1).toNonIndexed());
