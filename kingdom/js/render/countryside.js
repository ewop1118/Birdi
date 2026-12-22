/* Sovereign · render/countryside.js
   The land a settlement works and the people who live outside its walls. Each town is planned
   from its real state (people, wealth, farms, mills, orchards, the roads that leave it, the
   rivers beside it, the shape of the ground) and drawn as one merged mesh in world space:
   - open fields: furlongs of ploughed strips radiating from the town, each strip its own crop
     (wheat, barley, oats, flax, fallow), in the colours of the season and draped on the terrain,
     some edged with hedgerows and a tree at the corner;
   - pastures fenced with posts and rails, with the flocks in them; orchards in rows;
   - farmsteads (a house, a barn, a rick, a yard) among the fields;
   - faubourgs: houses, inns, smithies and chapels lining every road out of a town, thick at the
     gate and thinning into the country, two rows deep outside a great city;
   - hamlets out along the roads, each round its green and well with fields of its own;
   - windmills on the rises and watermills on the rivers.
   A rich capital is ringed by miles of farmland and suburbs; a poor village scratches a few
   fields; a town under siege or in revolt sees its fields burnt and its farms roofless. The plan
   is cheap, so it is redrawn whenever the town changes enough to show (see devSig). Every point
   of land belongs to the nearest town, so neighbours never plough over each other. */
import { Mesher, shade, mixHex } from "./mesher.js";
import { meshHeight } from "./terrain.js";
import { W, H, idx, B } from "../world/worldgen.js";
import { RNG, clamp } from "../core/util.js";
import { CULTURES } from "../data/names.js";
import { townRing } from "./models.js";

const WOOD = 0x6b4a2e, WOOD_D = 0x4f3722, WOOD_L = 0x8a6a44, STONE = 0x9a9488, THATCH = 0xb89a5a, HEDGE = 0x3f5a2c, DARK = 0x2a2420;
// strips of the open field, by season: spring, summer, autumn, winter
const CROPS = {
  wheat: [0x7c9c3a, 0xd6b24c, 0xb39a5c, 0x7c6c52],
  barley: [0x8aa646, 0xe2cc7a, 0xc2ab6a, 0x847358],
  oats: [0x6a9a40, 0xb8b45a, 0xa89a5e, 0x6e6a4e],
  rye: [0x7a9844, 0xc8a85a, 0xa8925a, 0x6e6450],
  flax: [0x7a9a52, 0x7b8cc0, 0x9a8a5a, 0x6e6450],
  beans: [0x5a8a36, 0x5f8a34, 0x7a6a3a, 0x6a5a40],
  fallow: [0x7a8c4a, 0x8a9450, 0x8a8250, 0x766c50],
  plough: [0x6a5238, 0x7a6040, 0x5e4630, 0x62523e],
};
const CROP_KEYS = ["wheat", "wheat", "barley", "oats", "rye", "beans", "flax", "fallow", "plough"];
const BAD = new Set([B.SEA, B.DEEP, B.MOUNTAIN, B.PEAK, B.FOREST, B.PINE, B.MARSH, B.BEACH]);
const WOOD_B = new Set([B.FOREST, B.PINE]);
/** how much of a village's plan (as a fraction of its width) is the cottages round the green */
export const VILLAGE_CORE = 0.34;
/** the radius of a town's land, and the inner part of it cleared of forest (assarted) over the generations */
export function countryRadii(spot, D) { const out = spot.r + 0.45 + D * 2.4; return { out, clear: spot.r + 0.6 + D * 1.7 }; }

/** how developed a settlement's land is (0 a poor hamlet … 1.3 a great capital), and how ruined */
export function development(st, capital) {
  const n = (t) => st.b.filter((b) => b.t === t && !b.prog).reduce((a, b) => a + (b.lvl || 1), 0);
  const prosper = (st.prosperity ?? 50) / 100;
  let D = (st.type === "city" ? 0.5 : st.type === "castle" ? 0.28 : 0.22) + Math.min(0.45, st.pop / 9000) + (prosper - 0.5) * 0.4 + Math.min(0.25, n("farm") * 0.04 + n("pasture") * 0.03 + n("mill") * 0.05) + (capital ? 0.18 : 0);
  if (st.occ != null) D *= 0.8;
  const ruin = clamp((st.besieged || st.siege ? 0.45 : 0) + (st.occ != null ? 0.25 : 0) + Math.max(0, ((st.unrest || 0) - 45) / 90) + (st.starving ? 0.2 : 0) + Math.max(0, 0.3 - prosper), 0, 1);
  return { D: clamp(D, 0.12, 1.3), ruin, farms: n("farm"), pasture: n("pasture"), mill: n("mill"), lumber: n("lumber"), quarry: n("quarry"), mine: n("mine"), prosper };
}
/** a short key that changes when the country around a town would look different */
export function devSig(st, capital, season) {
  const d = development(st, capital);
  return `${Math.round(d.D * 8)}|${Math.round(d.ruin * 4)}|${d.farms > 3 ? 3 : d.farms}|${d.mill > 0}|${season}|${st.owner}`;
}

/**
 * ctx: { T, spot, spots (every town's spot), roads (polylines [{x, z}] near the town), capital,
 *        season, world, occupy (x, z) → bool, mark (x, z, r) }
 * Returns { geo } (or null) — a BufferGeometry in world coordinates — and the plan's footprint.
 */
export function buildCountry(st, ctx) {
  const { T, spot, world, season = 0 } = ctx, q = ctx.density ?? 1;
  const dev = development(st, ctx.capital);
  const { D, ruin } = dev;
  const rng = new RNG(st.id * 9157 + 31);
  const cul = CULTURES[st.culture] || CULTURES.anglic;
  const m = new Mesher();
  const gy = (x, z) => meshHeight(T, x, z);
  const half = spot.g.size * spot.tile / 2; // the square the town plan covers
  const { out: Rout, clear: Rclear } = countryRadii(spot, D);
  const foot = [];
  // only the towns near enough to matter
  const spots = ctx.spots.filter((t) => Math.hypot(t.x - spot.x, t.y - spot.y) < Rout + t.r + 6);
  // ---- the land this town may use: dry, gentle, open, nearer to it than to any other town
  const owner = (x, z) => {
    let best = -1, bd = 1e9;
    for (const t of spots) { const dd = Math.hypot(t.x - x, t.y - z) - t.r * 0.6; if (dd < bd) { bd = dd; best = t.sid; } }
    return best;
  };
  const inOtherTown = (x, z) => spots.some((t) => t.sid !== spot.sid && Math.hypot(t.x - x, t.y - z) < t.r + 0.15);
  // a village is a knot of cottages round its green with the open fields coming right up to it; a
  // town keeps the whole square of its plan
  const village = st.type === "village", S = spot.g.size, TL = spot.tile;
  const coreR = village ? S * VILLAGE_CORE * TL : 0;
  // a town's land begins at its ring (its walls, if it has them): what lies between the ring and the
  // edge of its square plan is country, not town
  const ring = village ? null : townRing(st, spot.g);
  const inPlan = (x, z, pad = 0) => {
    if (village) return Math.hypot(x - spot.x, z - spot.y) < coreR + pad;
    if (Math.abs(x - spot.x) > half + pad || Math.abs(z - spot.y) > half + pad) return false;
    return ring.inside((x - spot.x) / TL, (z - spot.y) / TL) > -0.75 - pad / TL;
  };
  const cell = (x, z) => idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(z), 0, H - 1));
  const landOK = (x, z) => {
    if (x < 0.5 || z < 0.5 || x > W - 0.5 || z > H - 0.5) return false;
    const i = cell(x, z);
    const bi = world.biome[i];
    if (world.h[i] <= 0.02 || world.river[i] || (world.lake && world.lake[i])) return false;
    if (BAD.has(bi) && !(WOOD_B.has(bi) && Math.hypot(x - spot.x, z - spot.y) < Rclear)) return false;
    return gy(x, z) > 0.04;
  };
  // the roads, as segments, so nothing is built across them
  const segs = [];
  for (const pl of ctx.roads) for (let k = 1; k < pl.length; k++) segs.push([pl[k - 1].x, pl[k - 1].z, pl[k].x, pl[k].z]);
  const roadDist = (x, z) => {
    let d = 1e9;
    for (const [ax, az, bx, bz] of segs) {
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1e-6;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
      d = Math.min(d, Math.hypot(ax + vx * t - x, az + vz * t - z));
    }
    return d;
  };
  // what has been laid out already (fields, houses) on a fine grid, so nothing overlaps
  const occ = new Set(), Q = 0.07;
  const key = (x, z) => Math.floor(x / Q) * 100003 + Math.floor(z / Q);
  const free = (x, z) => !occ.has(key(x, z)) && !(ctx.occupied && ctx.occupied(x, z));
  const take = (x, z, r) => { for (let a = -r; a <= r; a += Q * 0.9) for (let b = -r; b <= r; b += Q * 0.9) occ.add(key(x + a, z + b)); foot.push([x, z, r]); };
  // the town's own farms, mills and pastures out on its plan are already there
  for (const b2 of st.b) {
    if (b2.t === "road" || b2.t === "bridge" || b2.t === "walls" || b2.t === "tower" || b2.t === "gatehouse") continue;
    const sz = b2.t === "farm" || b2.t === "pasture" ? 1 : 1;
    const wx = spot.x + (b2.x - S / 2 + sz / 2) * TL, wz = spot.y + (b2.y - S / 2 + sz / 2) * TL;
    for (let a2 = -TL * 0.6; a2 <= TL * 0.6; a2 += Q * 0.9) for (let c2 = -TL * 0.6; c2 <= TL * 0.6; c2 += Q * 0.9) occ.add(key(wx + a2, wz + c2));
  }
  const usable = (x, z) => landOK(x, z) && !inOtherTown(x, z) && !inPlan(x, z, 0.05) && owner(x, z) === spot.sid && free(x, z);

  // ---------------- buildings ----------------
  const roofOf = (poor) => (poor ? mixHex(THATCH, rng.pick(cul.roof), 0.25) : shade(rng.pick(cul.roof), rng.range(0.85, 1.08)));
  const wallOf = (stone) => (stone ? mixHex(STONE, rng.pick(cul.wall), 0.35) : shade(rng.pick(cul.wall), rng.range(0.9, 1.04)));
  // a house: walls, a gable or hipped roof, and on a good house a chimney; a ruined one has no roof
  const house = (x, z, w, d, h, ry, o = {}) => {
    const y = Math.min(gy(x, z), gy(x + Math.cos(ry) * w / 2, z - Math.sin(ry) * w / 2), gy(x - Math.cos(ry) * w / 2, z + Math.sin(ry) * w / 2)) - 0.01;
    const burnt = o.burnt ?? (ruin > 0.35 && rng.chance(ruin * 0.4));
    const wc = burnt ? mixHex(o.wall ?? wallOf(o.stone), DARK, 0.55) : o.wall ?? wallOf(o.stone);
    m.box(x, y, z, w, h + 0.012, d, wc, ry);
    if (burnt) return y;
    const rc = o.roof ?? roofOf(o.poor);
    if (o.hip) m.hip(x, y + h + 0.012, z, w * 1.08, h * 0.8, d * 1.15, rc, ry);
    else m.gable(x, y + h + 0.012, z, w + 0.012, Math.min(0.05, h * 0.85), d + 0.016, rc, ry);
    if (!o.poor && rng.chance(0.55)) m.box(x + Math.cos(ry) * w * 0.32, y + h, z - Math.sin(ry) * w * 0.32, 0.012, 0.04, 0.012, STONE, ry);
    return y;
  };
  const farmstead = (x, z, ry) => {
    if (!usable(x, z)) return false;
    const poor = dev.prosper < 0.45;
    house(x, z, 0.08, 0.055, 0.042, ry, { poor });
    // the barn at right angles, long and dark, and the rick beside the yard
    const bx = x + Math.cos(ry) * 0.02 + Math.sin(ry) * 0.085, bz = z - Math.sin(ry) * 0.02 + Math.cos(ry) * 0.085;
    if (landOK(bx, bz)) house(bx, bz, 0.1, 0.05, 0.05, ry + Math.PI / 2, { wall: shade(WOOD, rng.range(0.9, 1.15)), roof: poor ? THATCH : roofOf(false) });
    const hx = x - Math.cos(ry) * 0.08, hz = z + Math.sin(ry) * 0.08;
    if (landOK(hx, hz)) { const y = gy(hx, hz); m.cyl(hx, y, hz, 0.022, 0.018, THATCH, 6).cone(hx, y + 0.017, hz, 0.024, 0.03, THATCH, 6); }
    take(x, z, 0.13);
    return true;
  };

  // ---------------- defences beyond the walls: a moat, and round a great city an outer wall ----------------
  const wallLvl = st.b.filter((b2) => b2.t === "walls" && !b2.prog).reduce((a2, b2) => a2 + (b2.lvl || 1), 0) + (st.type === "castle" ? 1 : 0);
  const towersN = st.b.filter((b2) => b2.t === "tower" && !b2.prog).reduce((a2, b2) => a2 + (b2.lvl || 1), 0);
  const cross = (ax, az, bx, bz) => segs.some(([cx2, cz2, dx2, dz2]) => {
    const d1 = (dx2 - cx2) * (az - cz2) - (dz2 - cz2) * (ax - cx2), d2 = (dx2 - cx2) * (bz - cz2) - (dz2 - cz2) * (bx - cx2);
    const d3 = (bx - ax) * (cz2 - az) - (bz - az) * (cx2 - ax), d4 = (bx - ax) * (dz2 - az) - (bz - az) * (dx2 - ax);
    return d1 * d2 < 0 && d3 * d4 < 0;
  });
  const ringPts = (gap, N) => {
    const out = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, ux = Math.cos(a), uz = Math.sin(a); const r = ring.rAt(ux, uz) * TL + gap; out.push([spot.x + ux * r, spot.y + uz * r]); }
    return out;
  };
  const wallOK = (x, z) => landOK(x, z) && !inOtherTown(x, z) && owner(x, z) === spot.sid;
  const roofC = rng.pick(cul.roof);
  // a moat: stone walls on dry, level ground, with a drawbridge where each road crosses
  if (!village && wallLvl >= 2 && !st.coastal && dev.prosper > 0.3) {
    const pts = ringPts(0.17, 56), water = season === 3 ? 0x9ab0b8 : 0x3e5e62, bank = 0x5a6a3a;
    const ys = pts.map(([x, z]) => gy(x, z));
    if (Math.max(...ys) - Math.min(...ys) < 0.35) {
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
        if (!wallOK(ax, az) || !wallOK(bx, bz)) continue;
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, w = 0.045;
        const P = (x, z, o) => [x + nx * o, gy(x + nx * o, z + nz * o) + 0.004, z + nz * o];
        if (cross(ax, az, bx, bz)) {
          // the drawbridge, lowered
          const mx = (ax + bx) / 2, mz = (az + bz) / 2;
          m.box(mx, gy(mx, mz) + 0.004, mz, 0.06, 0.008, w * 2.6, WOOD_L, Math.atan2(-dz, dx));
        }
        const a1 = P(ax, az, -w), b1 = P(bx, bz, -w), c1 = P(bx, bz, w), d1 = P(ax, az, w);
        m.tri(...a1, ...b1, ...c1, water).tri(...a1, ...c1, ...d1, water);
        const a2 = P(ax, az, w), b2 = P(bx, bz, w), c2 = P(bx, bz, w + 0.015), d2 = P(ax, az, w + 0.015);
        m.tri(...a2, ...b2, ...c2, bank).tri(...a2, ...c2, ...d2, bank);
      }
    }
  }
  // the outer wall: a capital of a real crown, or any great city with stone walls, has outgrown its
  // first walls and thrown a second curtain round its faubourgs, with towers and gatehouses
  let outerR = 0;
  if (!village && wallLvl >= 2 && (ctx.capital && D > 0.75 || (st.type === "city" && D > 0.85))) {
    const gap = 0.6 + D * 0.35, N = 64, pts = ringPts(gap, N), H2 = 0.07 + wallLvl * 0.012, stone = mixHex(STONE, rng.pick(cul.wall), 0.2);
    outerR = Math.min(...ring.r) * TL + gap;
    let k = 0;
    for (let i = 0; i < N; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % N];
      if (!wallOK(ax, az) || !wallOK(bx, bz)) continue;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const y = Math.min(gy(ax, az), gy(bx, bz)) - 0.01;
      if (cross(ax, az, bx, bz)) {
        // a gatehouse: two drum towers and the gate between them under a roofed chamber
        for (const sgn of [-1, 1]) { const tx2 = mx + (dx / L) * sgn * 0.05, tz2 = mz + (dz / L) * sgn * 0.05; m.cyl(tx2, gy(tx2, tz2) - 0.01, tz2, 0.028, H2 + 0.06, stone, 8).cone(tx2, gy(tx2, tz2) + H2 + 0.05, tz2, 0.034, 0.05, roofC, 8); }
        m.box(mx, y + H2 * 0.55, mz, 0.08, H2 * 0.6, 0.05, stone, ry).gable(mx, y + H2 * 1.15, mz, 0.08, 0.03, 0.055, roofC, ry);
        take(mx, mz, 0.06);
        continue;
      }
      m.box(mx, y, mz, L + 0.006, H2 + 0.01, 0.022, stone, ry, 0.04).merlons(mx, y + H2 + 0.01, mz, L, ry, 0.012, 0.012, stone);
      if (k++ % (towersN > 2 ? 3 : 4) === 0) { const ty = gy(ax, az) - 0.01; m.cyl(ax, ty, az, 0.026, H2 + 0.05, stone, 8).merlons(ax, ty + H2 + 0.05, az, 0.05, ry, 0.01, 0.01, stone); }
      for (let t = 0; t <= 1; t += 0.5) take(ax + dx * t, az + dz * t, 0.04);
    }
  }

  // ---------------- faubourgs along the roads out of town ----------------
  const subLen = st.type === "village" ? 0.15 + D * 0.4 : 0.3 + D * 1.1 + (ctx.capital ? 0.5 : 0);
  const houseH = st.type === "city" || ctx.capital ? 0.06 : 0.045;
  let sub = 0;
  for (const pl of ctx.roads) {
    // walk the road from the town outward
    const d0 = Math.hypot(pl[0].x - spot.x, pl[0].z - spot.y), d1 = Math.hypot(pl[pl.length - 1].x - spot.x, pl[pl.length - 1].z - spot.y);
    const pts = d0 <= d1 ? pl : pl.slice().reverse();
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 1e-4) continue;
      const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, ry = Math.atan2(-dz, dx);
      for (let t = 0; t < L; t += 0.105) {
        const x = a.x + dx * t, z = a.z + dz * t;
        const out = Math.hypot(x - spot.x, z - spot.y) - (village ? coreR : ring.rAt((x - spot.x) / TL, (z - spot.y) / TL) * TL + 0.2);
        if (inPlan(x, z, 0.02)) continue;
        if (out > subLen) break;
        const near = 1 - out / subLen;
        for (const side of [-1, 1]) {
          if (!rng.chance(0.25 + near * 0.7 - ruin * 0.3)) continue;
          for (const row of ctx.capital || st.type === "city" ? [0, 1] : [0]) {
            if (row && !rng.chance(near * 0.75)) continue;
            const off = 0.085 + row * 0.1;
            const hx = x - dz * side * off, hz = z + dx * side * off;
            if (!usable(hx, hz) || roadDist(hx, hz) < 0.055) continue;
            const big = near > 0.6 && rng.chance(0.35);
            const w = rng.range(0.06, 0.09) * (big ? 1.25 : 1), dd = rng.range(0.05, 0.065), hh = houseH * rng.range(0.8, 1.25) * (big ? 1.25 : 1) * (0.85 + near * 0.3);
            const kind = rng.next();
            if (row === 0 && kind < 0.05 && near > 0.3) {
              // an inn by the road: long, two storeys, a hanging sign and a yard
              house(hx, hz, 0.13, 0.07, houseH * 1.4, ry, { stone: dev.prosper > 0.55 });
              const sy = gy(hx, hz); m.box(hx + dx * 0.075, sy + 0.05, hz + dz * 0.075, 0.006, 0.05, 0.006, WOOD_D).box(hx + dx * 0.075 - dz * side * 0.02, sy + 0.07, hz + dz * 0.075 + dx * side * 0.02, 0.02, 0.018, 0.004, 0x8a3020, ry);
            } else if (row === 0 && kind < 0.085) {
              // a wayside chapel with its bell-cote
              const y = house(hx, hz, 0.1, 0.055, 0.055, ry, { stone: true });
              m.box(hx + Math.cos(ry) * 0.045, y + 0.055, hz - Math.sin(ry) * 0.045, 0.022, 0.05, 0.022, STONE, ry).hip(hx + Math.cos(ry) * 0.045, y + 0.105, hz - Math.sin(ry) * 0.045, 0.028, 0.035, 0.028, rng.pick(cul.roof), ry);
            } else if (row === 0 && kind < 0.12) {
              // a smithy: the forge open to the road
              house(hx, hz, 0.075, 0.06, 0.04, ry, { wall: 0x6a6258, roof: 0x4a4440 });
              m.box(hx + side * 0, gy(hx, hz), hz, 0.02, 0.018, 0.02, 0xd06020);
            } else house(hx, hz, w, dd, hh, ry + (side > 0 ? Math.PI : 0) + rng.range(-0.06, 0.06), { stone: near > 0.7 && rng.chance(dev.prosper * 0.6), poor: near < 0.4 && dev.prosper < 0.55 });
            take(hx, hz, 0.06);
            sub++;
          }
        }
      }
    }
  }

  // ---------------- the outer city: between a great city's two walls, lanes of houses ----------------
  if (outerR > 0) {
    for (let i = 0; i < 260 * (0.5 + q * 0.5); i++) {
      const a = rng.next() * 6.283, ux = Math.cos(a), uz = Math.sin(a);
      const r0 = ring.rAt(ux, uz) * TL + 0.24, r = rng.range(r0, outerR + (ring.rAt(ux, uz) * TL - Math.min(...ring.r) * TL) - 0.06);
      const x = spot.x + ux * r, z = spot.y + uz * r;
      if (!landOK(x, z) || !free(x, z) || inOtherTown(x, z) || roadDist(x, z) < 0.05) continue;
      // houses face the town, in short rows along the ring, as streets grew outward from the gates
      const ry = -a + Math.PI / 2 + rng.range(-0.1, 0.1);
      if (rng.chance(0.12)) continue; // a yard or a garden
      house(x, z, rng.range(0.07, 0.1), rng.range(0.05, 0.065), houseH * rng.range(0.85, 1.3), ry, { stone: rng.chance(dev.prosper * 0.5) });
      take(x, z, 0.055);
    }
  }
  // ---------------- the open fields ----------------
  const fieldsWanted = Math.round(((st.type === "village" ? 16 : 12) + D * 90 + dev.farms * 5) * (0.55 + q * 0.45));
  let fields = 0;
  const strip = (cx, cz, ang, len, wid, crop, hedge) => {
    // a furlong: n parallel strips along its length, each a ridge and a furrow in two shades
    const n = clamp(Math.round(wid / 0.065), 2, 7), ca = Math.cos(ang), sa = Math.sin(ang);
    const P = (u, v) => { const x = cx + ca * u - sa * v, z = cz + sa * u + ca * v; return [x, gy(x, z) + 0.006, z]; };
    const segN = len > 0.4 ? 3 : 2;
    for (let s = 0; s < n; s++) {
      const kind = crop || rng.pick(CROP_KEYS);
      let col = CROPS[kind][season];
      if (ruin > 0.3 && rng.chance(ruin * 0.6)) col = rng.chance(0.5) ? 0x3d342a : 0x6f7848; // burnt, or gone to weeds
      col = shade(col, rng.range(0.9, 1.08));
      const v0 = -wid / 2 + (wid / n) * s, v1 = v0 + wid / n;
      // (on a modest machine each strip is one shade, not ridge and furrow)
      for (const [va, vb, c] of q > 0.6 ? [[v0, (v0 + v1) / 2, col], [(v0 + v1) / 2, v1, shade(col, 0.9)]] : [[v0, v1, col]]) {
        for (let q = 0; q < segN; q++) {
          const u0 = -len / 2 + (len / segN) * q, u1 = u0 + len / segN;
          const a = P(u0, va), b = P(u1, va), c2 = P(u1, vb), d = P(u0, vb);
          m.tri(...a, ...b, ...c2, c).tri(...a, ...c2, ...d, c);
        }
      }
    }
    if (hedge && q > 0.5) {
      // a hedgerow along one or two sides, and a tree where it turns the corner
      const sides = [[-len / 2, -wid / 2, len / 2, -wid / 2], [len / 2, -wid / 2, len / 2, wid / 2]].slice(0, rng.chance(0.5) ? 2 : 1);
      for (const [u0, v0, u1, v1] of sides) {
        const a = P(u0, v0), b = P(u1, v1), L = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const k = Math.max(1, Math.round(L / 0.12));
        for (let i = 0; i < k; i++) {
          const t = (i + 0.5) / k, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
          m.box(x, gy(x, z), z, L / k + 0.01, 0.022, 0.022, shade(HEDGE, rng.range(0.85, 1.15)), Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
        }
      }
      const c = P(len / 2, -wid / 2);
      if (rng.chance(0.5)) m.cyl(c[0], c[1] - 0.006, c[2], 0.006, 0.04, WOOD, 4).sphere(c[0], c[1] + 0.05, c[2], 0.03, season === 2 ? 0xa86a2a : season === 3 ? 0x8a8478 : 0x46682e, 5);
    }
  };
  const dense = q > 0.6;
  const pasture = (cx, cz, ang, len, wid) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const P = (u, v) => { const x = cx + ca * u - sa * v, z = cz + sa * u + ca * v; return [x, gy(x, z) + 0.005, z]; };
    const g = [0x6a8f3c, 0x7a9a40, 0x8a8a50, 0x80846a][season];
    const a = P(-len / 2, -wid / 2), b = P(len / 2, -wid / 2), c = P(len / 2, wid / 2), d = P(-len / 2, wid / 2);
    m.tri(...a, ...b, ...c, g).tri(...a, ...c, ...d, g);
    // posts and rails round it
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) {
      const L = Math.hypot(q[0] - p[0], q[2] - p[2]), k = Math.max(1, Math.round(L / 0.1)), ry = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
      for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t; m.box(x, gy(x, z) + 0.018, z, L / k, 0.005, 0.005, WOOD_L, ry); if (dense) m.box(x - (q[0] - p[0]) / k / 2, gy(x, z), z - (q[2] - p[2]) / k / 2, 0.007, 0.026, 0.007, WOOD_D); }
    }
    if (season !== 3) {
      const sheep = rng.chance(0.65), n = rng.int(3, 7);
      for (let i = 0; i < n; i++) { const [x, y, z] = P(rng.range(-0.4, 0.4) * len, rng.range(-0.35, 0.35) * wid); m.sphere(x, y + 0.012, z, sheep ? 0.013 : 0.016, sheep ? 0xe6e0d0 : rng.pick([0x6a4a30, 0x3a3028, 0xd8d0c0]), 4, 0.7); }
    }
  };
  const orchard = (cx, cz, ang) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
      const u = (j - 1.5) * 0.075, v = (i - 1) * 0.075, x = cx + ca * u - sa * v, z = cz + sa * u + ca * v, y = gy(x, z);
      const leaf = season === 0 ? (rng.chance(0.5) ? 0xe8b8c4 : 0x5a8a34) : season === 1 ? 0x4a7a2a : season === 2 ? rng.pick([0xa84a22, 0xc08a30, 0x6a7a2a]) : 0x6a6458;
      m.cyl(x, y - 0.005, z, 0.005, 0.028, WOOD, 3).sphere(x, y + 0.04, z, 0.026, leaf, 4, 0.85);
    }
  };
  // rings of furlongs, outward from the town, laid edge to edge as an open field is; long sides run
  // away from the town, as ploughs turn at the headland, and here and there a block lies across
  const R0 = Math.max(village ? coreR + 0.02 : Math.min(...ring.r) * TL + 0.1, outerR + 0.08);
  const FL = 0.36 + D * 0.08, phase = rng.next() * 6.283;
  for (let rr = R0 + FL / 2 + 0.04; rr < Rout && fields < fieldsWanted; rr += FL + 0.03) {
    const wid0 = rng.range(0.26, 0.34), steps = Math.max(6, Math.floor((2 * Math.PI * rr) / (wid0 + 0.025)));
    const a0 = rng.next() * 6.283;
    // fields come in blocks of a few furlongs ploughed the same way; between blocks a track or a
    // headland, and each block sits a little in or out, so no ring shows
    let blockLeft = 0, blockTurn = 0, blockOff = 0, blockCrop = null;
    for (let k = 0; k < steps && fields < fieldsWanted; k++) {
      if (blockLeft <= 0) { blockLeft = rng.int(2, 5); blockTurn = rng.chance(0.3) ? Math.PI / 2 : 0; blockOff = rng.range(-0.2, 0.2); blockCrop = rng.chance(0.45) ? rng.pick(CROP_KEYS) : null; if (rng.chance(0.35)) { blockLeft--; continue; } }
      blockLeft--;
      const a = a0 + (k / steps) * 6.283, r = rr + blockOff + Math.sin(a * 2 + phase) * 0.2 + Math.sin(a * 5 + phase * 2.3) * 0.09;
      const cx = spot.x + Math.cos(a) * r, cz = spot.y + Math.sin(a) * r;
      const len = FL * rng.range(0.85, 1.0), wid = (2 * Math.PI * rr) / steps - 0.03;
      const ang = a + rng.range(-0.05, 0.05) + blockTurn * 0;
      // every corner and the middle must be fit to plough, off the roads, unclaimed
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pts = [[0, 0], [len / 2, wid / 2], [-len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, -wid / 2], [0, wid / 2], [0, -wid / 2], [len / 2, 0], [-len / 2, 0]].map(([u, v]) => [cx + ca * u - sa * v, cz + sa * u + ca * v]);
      if (!pts.every(([x, z]) => usable(x, z))) continue;
      if (pts.some(([x, z]) => roadDist(x, z) < 0.035)) continue;
      const ys = pts.map(([x, z]) => gy(x, z));
      if (Math.max(...ys) - Math.min(...ys) > 0.14) continue; // too steep to plough
      const r2 = rng.next();
      if (r2 < 0.1 + dev.pasture * 0.04) pasture(cx, cz, ang, len, wid);
      else if (r2 < 0.17 && rr < R0 + 1.2 && dev.prosper > 0.4) orchard(cx, cz, ang);
      else strip(cx, cz, ang + blockTurn, blockTurn ? wid : len, blockTurn ? len : wid, blockCrop && rng.chance(0.7) ? blockCrop : null, rng.chance(0.25 + (st.culture === "anglic" || st.culture === "gaelic" ? 0.3 : 0)));
      for (let u = -len / 2; u <= len / 2; u += Q) for (let v = -wid / 2; v <= wid / 2; v += Q) occ.add(key(cx + ca * u - sa * v, cz + sa * u + ca * v));
      foot.push([cx, cz, Math.hypot(len, wid) / 2]);
      fields++;
      // a farmstead in the odd gap between furlongs
      if (rng.chance(0.08 + D * 0.08)) farmstead(cx + ca * (len / 2 + 0.1), cz + sa * (len / 2 + 0.1), ang + Math.PI / 2);
    }
  }
  // ---------------- hamlets out along the roads ----------------
  const hamlets = st.type === "village" ? (D > 0.5 ? 1 : 0) : Math.min(3, Math.floor(D * 2.6));
  let made = 0;
  for (const pl of rng.shuffle(ctx.roads.slice())) {
    if (made >= hamlets) break;
    const p = pl.find((q) => { const d = Math.hypot(q.x - spot.x, q.z - spot.y); return d > Rout * 0.7 && d < Rout * 1.05; });
    if (!p) continue;
    const cx = p.x + rng.range(-0.15, 0.15), cz = p.z + rng.range(-0.15, 0.15);
    if (!landOK(cx, cz) || owner(cx, cz) !== spot.sid || inOtherTown(cx, cz)) continue;
    // the green and its well, and the cottages round it
    const y = gy(cx, cz);
    m.cyl(cx, y - 0.004, cz, 0.012, 0.022, STONE, 6).box(cx, y + 0.03, cz, 0.026, 0.004, 0.004, WOOD);
    const n = rng.int(3, 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rng.range(-0.3, 0.3), r = rng.range(0.11, 0.17);
      const hx = cx + Math.cos(a) * r, hz = cz + Math.sin(a) * r;
      if (!landOK(hx, hz) || roadDist(hx, hz) < 0.05) continue;
      house(hx, hz, rng.range(0.06, 0.08), 0.05, 0.038, -a + Math.PI / 2, { poor: dev.prosper < 0.6 });
    }
    take(cx, cz, 0.22);
    made++;
  }

  // ---------------- mills ----------------
  if (dev.mill > 0 || D > 0.45) {
    // a windmill on the highest open ground near the fields
    let best = null, bh = -1;
    for (let i = 0; i < 24; i++) {
      const a = rng.next() * 6.283, r = rng.range(R0, Math.max(R0 + 0.3, Rout * 0.8));
      const x = spot.x + Math.cos(a) * r, z = spot.y + Math.sin(a) * r;
      if (!usable(x, z) || roadDist(x, z) < 0.07) continue;
      const h = gy(x, z); if (h > bh) { bh = h; best = [x, z]; }
    }
    if (best) {
      const [x, z] = best, y = gy(x, z), ry = rng.next() * 6.28;
      m.cyl(x, y - 0.01, z, 0.04, 0.11, mixHex(STONE, rng.pick(cul.wall), 0.4), 8, 0.03).cone(x, y + 0.1, z, 0.038, 0.05, rng.pick(cul.roof), 8);
      const fx = x + Math.sin(ry) * 0.045, fz = z + Math.cos(ry) * 0.045;
      for (const r2 of [0.6, 2.17]) m.addGeo(boxGeo(), 0xe8dcc0, fx, y + 0.105, fz, 0.012, 0.2, 0.004, 0, ry, r2);
      take(x, z, 0.08);
    }
  }
  // a watermill where a river passes within reach
  for (let i = 0; i < 30 && (dev.mill > 0 || D > 0.35); i++) {
    const a = rng.next() * 6.283, r = rng.range(half * 1.2, Rout * 0.8);
    const x = spot.x + Math.cos(a) * r, z = spot.y + Math.sin(a) * r;
    const c = cell(x, z);
    if (!world.river[c] || world.river[c] < 2 || inOtherTown(x, z) || inPlan(x, z, 0.1)) continue;
    // stand on the bank beside it
    let bx = null, bz = null;
    for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (landOK(x + dx, z + dz) && free(x + dx, z + dz)) { bx = x + dx; bz = z + dz; break; }
    if (bx == null) continue;
    const ry = Math.atan2(-(z - bz), x - bx);
    const y = house(bx, bz, 0.1, 0.07, 0.06, ry, { stone: true });
    const wx = bx + (x - bx) * 0.45, wz = bz + (z - bz) * 0.45;
    m.cylX(wx, y + 0.03, wz, 0.04, 0.018, WOOD_D, 10, ry + Math.PI / 2);
    take(bx, bz, 0.1);
    break;
  }
  // ---------------- the town's workings out in the wild ----------------
  // a quarry cut into the nearest hillside, a mine driven into the mountain, a lumber camp at the
  // forest edge: each where the town actually has the trade, or where the ground offers it to a
  // place grown big enough to want it
  const findEdge = (want, tries = 40) => {
    // a buildable spot with the wanted ground just beyond it, and the bearing towards that ground
    for (let i = 0; i < tries; i++) {
      const a = rng.next() * 6.283, r = rng.range(R0 + 0.1, Rout * 1.15);
      const x = spot.x + Math.cos(a) * r, z = spot.y + Math.sin(a) * r;
      if (!usable(x, z) || roadDist(x, z) < 0.08) continue;
      for (let k = 0; k < 8; k++) {
        const b = k * 0.785, nx = x + Math.cos(b) * 0.32, nz = z + Math.sin(b) * 0.32;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        if (want(world.biome[cell(nx, nz)])) return [x, z, b];
      }
    }
    return null;
  };
  const rocky = (bi) => bi === B.HILLS || bi === B.MOUNTAIN || bi === B.PEAK;
  if (!dev.ruin && (dev.quarry > 0 || (D > 0.5 && st.type !== "village"))) {
    const e = findEdge(rocky);
    if (e) {
      const [x, z, b] = e, y = gy(x, z), ca = Math.cos(b), sa = Math.sin(b), ry = -b + Math.PI / 2;
      const rock = mixHex(STONE, 0xb0a890, 0.3), raw = mixHex(STONE, 0x6a665e, 0.35);
      // the stepped face, three benches cut back into the hill, the freshest the palest
      for (let k = 0; k < 3; k++) {
        const d = 0.05 + k * 0.05;
        m.box(x + ca * d, y - 0.02, z + sa * d, 0.2 - k * 0.02, 0.03 + k * 0.035, 0.05, k ? raw : rock, ry);
      }
      // cut blocks waiting for the carts, rubble, and the shear-legs that lift them
      for (let k = 0; k < 4; k++) m.box(x - ca * 0.06 + sa * (k * 0.03 - 0.05), y, z - sa * 0.06 - ca * (k * 0.03 - 0.05), 0.022, 0.016, 0.018, rock, ry + k * 0.3);
      m.cone(x - sa * 0.09, y - 0.005, z + ca * 0.09, 0.035, 0.03, raw, 6);
      for (const sd of [-1, 1]) m.addGeo(boxGeo(), WOOD, x + ca * 0.02 + sa * sd * 0.025, y + 0.06, z + sa * 0.02 - ca * sd * 0.025, 0.006, 0.13, 0.006, sd * 0.25, ry, 0);
      m.box(x - ca * 0.03, y + 0.11, z - sa * 0.03, 0.004, 0.004, 0.08, WOOD_D, ry);
      take(x, z, 0.16);
    }
  }
  if (!dev.ruin && (dev.mine > 0 || (D > 0.75 && st.type === "city"))) {
    const e = findEdge((bi) => bi === B.MOUNTAIN || bi === B.PEAK || bi === B.HILLS);
    if (e) {
      const [x, z, b] = e, y = gy(x, z), ca = Math.cos(b), sa = Math.sin(b), ry = -b + Math.PI / 2;
      // the adit: a black mouth in the hillside under a timber frame
      const ax = x + ca * 0.1, az = z + sa * 0.1, ay = gy(ax, az);
      m.box(ax, ay - 0.01, az, 0.07, 0.07, 0.04, mixHex(STONE, 0x5a5650, 0.4), ry).box(ax - ca * 0.021, ay, az - sa * 0.021, 0.04, 0.045, 0.004, DARK, ry);
      for (const sd of [-1, 1]) m.box(ax - ca * 0.024 + sa * sd * 0.024, ay, az - sa * 0.024 - ca * sd * 0.024, 0.008, 0.05, 0.008, WOOD);
      m.box(ax - ca * 0.024, ay + 0.05, az - sa * 0.024, 0.06, 0.008, 0.01, WOOD, ry);
      // the plank track out to the spoil heap, and a cart on it
      m.box(x + ca * 0.02, y + 0.002, z + sa * 0.02, 0.025, 0.004, 0.14, WOOD_L, ry);
      m.box(x - ca * 0.01, y + 0.006, z - sa * 0.01, 0.022, 0.016, 0.03, WOOD_D, ry);
      m.cone(x - ca * 0.09 + sa * 0.05, y - 0.01, z - sa * 0.09 - ca * 0.05, 0.06, 0.045, 0x4a4640, 7);
      // the miners' lodge and its smithy fire
      house(x + sa * 0.1, z - ca * 0.1, 0.07, 0.05, 0.035, ry, { poor: true });
      take(x, z, 0.16);
    }
  }
  if (!dev.ruin && (dev.lumber > 0 || D > 0.4)) {
    const e = findEdge((bi) => bi === B.FOREST || bi === B.PINE);
    if (e) {
      const [x, z, b] = e, y = gy(x, z), ry = -b + Math.PI / 2, ca = Math.cos(b), sa = Math.sin(b);
      // stacked trunks, a sawpit with its trestle, stumps where the wood came from
      for (let k = 0; k < 5; k++) {
        const row = k < 3 ? 0 : 1, i2 = row ? k - 3 : k;
        m.cylX(x + sa * (i2 * 0.014 - 0.014 + row * 0.007), y + 0.007 + row * 0.012, z - ca * (i2 * 0.014 - 0.014 + row * 0.007), 0.007, 0.1, WOOD_L, 5, ry + Math.PI / 2);
      }
      const px = x - ca * 0.07, pz = z - sa * 0.07;
      m.box(px, y - 0.002, pz, 0.025, 0.004, 0.08, DARK, ry).box(px, y + 0.02, pz, 0.006, 0.006, 0.09, WOOD_L, ry);
      for (const sd of [-1, 1]) m.box(px + ca * sd * 0.03, y, pz + sa * sd * 0.03, 0.03, 0.02, 0.006, WOOD, ry);
      for (let k = 0; k < 4; k++) { const a2 = b + rng.range(-1, 1), r2 = rng.range(0.1, 0.2); m.cyl(x + Math.cos(a2) * r2, y - 0.002, z + Math.sin(a2) * r2, 0.008, 0.01, WOOD_L, 5); }
      take(x, z, 0.12);
    }
  }
  return { geo: m.count ? m.build() : null, foot, fields, sub };
}
let _box = null;
function boxGeo() {
  if (!_box) { const m = new Mesher(); m.box(0, -0.5, 0, 1, 1, 1, 0xffffff); _box = m.build(); }
  return _box;
}
