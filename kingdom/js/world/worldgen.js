/* Sovereign · world/worldgen.js
   Procedural geography for a new world, all from one seed:
   1. heightmap: continent blobs + fbm + ridged mountain chains, scaled to a target land share;
   2. climate: temperature from latitude and altitude, moisture from noise and the sea;
   3. rivers: priority-flood drainage from the sea, flow accumulation, carved valleys;
   4. biomes, fertility, beaches and cliffs;
   5. settlements by poisson sampling on good land (river mouths, coasts, fertile plains, hills);
   6. provinces by terrain-weighted flood fill; neighbours; deposits (iron, horses, luxuries...);
   7. roads between settlements by A* with bridges where they cross rivers.
   Kingdoms are assigned later by sim/newgame.js. */
import { RNG, makeNoise, clamp, Heap } from "../core/util.js";
import { findPath } from "./path.js";

export const W = 256, H = 176;
export const B = { DEEP: 0, SEA: 1, BEACH: 2, GRASS: 3, FARM: 4, FOREST: 5, PINE: 6, HILLS: 7, MOUNTAIN: 8, PEAK: 9, MARSH: 10, STEPPE: 11, TUNDRA: 12, ARID: 13 };
export const BIOME_NAMES = ["Deep sea", "Coastal waters", "Beach", "Grassland", "Fertile plains", "Forest", "Pine forest", "Hills", "Mountains", "Snow peaks", "Marsh", "Steppe", "Tundra", "Dry scrub"];
export const FERT = [0, 0, 0.3, 0.9, 1.25, 0.6, 0.35, 0.55, 0.15, 0, 0.5, 0.6, 0.15, 0.35];
export const MOVE_COST = [0, 0, 1.2, 1, 1, 1.7, 1.9, 2.1, 4.2, 99, 2.6, 1.05, 1.6, 1.3];

export const LAYOUTS = {
  continents: { name: "Two continents", land: 0.4, blobs: 2, spread: 0.25, rough: 0.6 },
  archipelago: { name: "Archipelago", land: 0.33, blobs: 7, spread: 0.13, rough: 0.8 },
  inland: { name: "Inland sea", land: 0.5, blobs: 0, ring: true, spread: 0.3, rough: 0.5 },
  pangaea: { name: "Great continent", land: 0.48, blobs: 1, spread: 0.45, rough: 0.5 },
  isles: { name: "Mainland and isles", land: 0.4, blobs: 4, spread: 0.2, rough: 0.6, big: true },
};

export const idx = (x, y) => y * W + x;
export const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/* Settlement placement rules by version. Saves rebuild the world from the seed, so an old save keeps
   the placement it was made with; new games use the current rules. */
export const GEN_VERSION = 2;
export function generateWorld(seed, layoutId = "continents", opts = {}) {
  const genV = opts.version || GEN_VERSION;
  const L = LAYOUTS[layoutId] || LAYOUTS.continents;
  const rng = new RNG(seed);
  const nz = makeNoise(seed ^ 0x9e3779b9), nz2 = makeNoise(seed ^ 0x85ebca6b), nz3 = makeNoise(seed ^ 0xc2b2ae35);
  const N = W * H;
  const h = new Float32Array(N);

  /* --- 1. Height --- */
  const blobs = [];
  for (let i = 0; i < L.blobs; i++) {
    const big = L.big && i === 0;
    blobs.push({ x: rng.range(0.22, 0.78) * W, y: rng.range(0.25, 0.75) * H, r: (big ? 0.34 : L.spread * rng.range(0.8, 1.25)) * W, a: big ? 1.15 : rng.range(0.85, 1.1) });
  }
  if (L.blobs === 2) { blobs[0].x = W * rng.range(0.22, 0.32); blobs[1].x = W * rng.range(0.68, 0.78); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    let base = 0;
    if (L.ring) {
      const d = Math.hypot((u - 0.5) * 1.3, v - 0.5);
      base = 0.75 - Math.abs(d - 0.32) * 3.2;
    } else {
      for (const b of blobs) { const d = Math.hypot(x - b.x, (y - b.y) * 1.25) / b.r; base = Math.max(base, b.a * (1 - d * d)); }
    }
    const edge = Math.min(u, 1 - u, v * 1.2, (1 - v) * 1.2);
    const fall = clamp(edge / 0.09, 0, 1);
    const n = nz.fbm(u * 5.5, v * 4, 6) * L.rough + nz2.fbm(u * 16, v * 11, 4) * 0.3;
    h[idx(x, y)] = (base * 0.75 + n) * (0.35 + 0.65 * fall) - (1 - fall) * 0.5;
  }
  // pick sea level for the target land share
  const sorted = Float32Array.from(h).sort();
  const sea = sorted[Math.floor(N * (1 - L.land))];
  let maxH = 0, minH = 0;
  for (let i = 0; i < N; i++) { h[i] -= sea; if (h[i] > maxH) maxH = h[i]; if (h[i] < minH) minH = h[i]; }
  for (let i = 0; i < N; i++) h[i] = h[i] > 0 ? h[i] / maxH : h[i] / -minH;
  // mountains: ridged chains, only well inland
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (h[i] <= 0) continue;
    const u = x / W, v = y / H;
    const chain = clamp((nz3.fbm(u * 3.2, v * 2.4, 3) + 0.12) * 3.6, 0, 1);
    const r = nz3.ridged(u * 7, v * 5.5, 4);
    const inland = clamp(h[i] * 3, 0, 1);
    h[i] = clamp(h[i] * 0.5 + chain * r * inland * 1.1, 0.004, 1);
  }

  /* --- 2. Climate --- */
  const temp = new Float32Array(N), moist = new Float32Array(N);
  const seaDist = distanceField((i) => h[i] <= 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), u = x / W, v = y / H;
    temp[i] = clamp(0.15 + v * 0.85 + nz2.fbm(u * 3, v * 3, 3) * 0.25 - Math.max(0, h[i] - 0.25) * 0.9, 0, 1);
    moist[i] = clamp(0.6 + nz.fbm(u * 4 + 9, v * 4 - 3, 4) * 1.05 - Math.min(seaDist[i], 30) / 110, 0, 1);
  }

  /* --- 3. Rivers (priority flood drainage) --- */
  const down = new Int32Array(N).fill(-1), filled = Float32Array.from(h), seen = new Uint8Array(N);
  const heap = new Heap();
  for (let i = 0; i < N; i++) if (h[i] <= 0) { seen[i] = 1; for (const [dx, dy] of N4) { const x = (i % W) + dx, y = ((i / W) | 0) + dy; if (inb(x, y) && h[idx(x, y)] > 0 && !seen[idx(x, y)]) { seen[idx(x, y)] = 1; down[idx(x, y)] = i; heap.push(idx(x, y), h[idx(x, y)]); } } }
  const order = [];
  while (heap.size) {
    const i = heap.pop(); order.push(i);
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (!inb(nx, ny)) continue;
      const j = idx(nx, ny);
      if (seen[j]) continue;
      seen[j] = 1; down[j] = i;
      filled[j] = Math.max(filled[j], filled[i] + 0.0005);
      heap.push(j, filled[j]);
    }
  }
  const flow = new Float32Array(N);
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    flow[i] += 0.3 + moist[i] * 0.9 + (h[i] > 0.5 ? 0.6 : 0);
    if (down[i] >= 0 && h[down[i]] > 0) flow[down[i]] += flow[i];
  }
  const river = new Uint8Array(N);
  const RIVER_MIN = 70;
  for (let i = 0; i < N; i++) if (h[i] > 0 && flow[i] > RIVER_MIN && h[i] < 0.75) {
    river[i] = flow[i] > 600 ? 3 : flow[i] > 220 ? 2 : 1;
    h[i] = Math.max(0.006, h[i] - 0.02 * river[i]);
  }
  // smooth heights along rivers so water runs downhill visually
  for (const i of order) if (river[i] && down[i] >= 0 && h[down[i]] > 0 && h[down[i]] > h[i]) h[down[i]] = h[i] * 0.98;

  /* --- 4. Biomes --- */
  const biome = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const e = h[i], t = temp[i], m = moist[i];
    let b;
    if (e <= 0) b = e < -0.18 ? B.DEEP : B.SEA;
    else if (e < 0.035 && seaDist[i] <= 2) b = B.BEACH;
    else if (e > 0.82) b = B.PEAK;
    else if (e > 0.62) b = B.MOUNTAIN;
    else if (e > 0.42) b = t < 0.3 ? B.PINE : B.HILLS;
    else if (t < 0.22) b = m > 0.5 ? B.PINE : B.TUNDRA;
    else if (m > 0.78 && e < 0.1) b = B.MARSH;
    else if (m > 0.6) b = t < 0.45 ? B.PINE : B.FOREST;
    else if (t > 0.8 && m < 0.32) b = B.ARID;
    else if (m < 0.3) b = B.STEPPE;
    else if (m > 0.47 && e < 0.3) b = B.FARM;
    else b = B.GRASS;
    biome[i] = b;
  }
  for (let i = 0; i < N; i++) if (river[i] && (biome[i] === B.GRASS || biome[i] === B.STEPPE)) biome[i] = B.FARM;

  // ocean connectivity: flood from the map edge over water
  const ocean = new Uint8Array(N);
  const q = [];
  for (let x = 0; x < W; x++) { q.push(idx(x, 0), idx(x, H - 1)); }
  for (let y = 0; y < H; y++) { q.push(idx(0, y), idx(W - 1, y)); }
  for (const i of q) if (h[i] <= 0) ocean[i] = 1;
  for (let k = 0; k < q.length; k++) {
    const i = q[k];
    if (h[i] > 0) continue;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = idx(nx, ny); if (!ocean[j] && h[j] <= 0) { ocean[j] = 1; q.push(j); } }
  }
  // lakes: inland water keeps its shape but isn't navigable for sea fleets
  const coast = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (h[i] <= 0) continue;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && ocean[idx(nx, ny)]) { coast[i] = h[i] < 0.13 ? 1 : 2; break; } }
  }

  const world = { seed, layout: layoutId, W, H, h, temp, moist, river, biome, ocean, coast, down, road: new Uint8Array(N), bridge: new Uint8Array(N), prov: new Int16Array(N).fill(-1) };

  /* --- 5. Settlements --- */
  /* A site must hold a whole town, not just its centre. The footprint is the plan of the largest
     town (16 tiles of 0.28 cells), sampled on an 8×8 grid: the core must be dry, most of it must be
     dry land (the rest can be the harbour's water), and it must not be a cliff or mountainside. */
  const FOOT = 16 * 0.28, fpCache = new Map();
  const footprint = (x, y) => {
    const key = y * W + x;
    if (fpCache.has(key)) return fpCache.get(key);
    let dry = 0, coreWet = 0, lo = 1e9, hi = -1e9, steep = 0;
    for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) {
      const fx = x + (a + 0.5) / 8 * FOOT - FOOT / 2, fy = y + (b + 0.5) / 8 * FOOT - FOOT / 2;
      const v = heightAt(world, fx, fy);
      const core = a >= 2 && a <= 5 && b >= 2 && b <= 5;
      if (v >= 0.02) { dry++; if (v < lo) lo = v; if (v > hi) hi = v; } else if (core) coreWet++;
      const cb = biome[idx(clamp(Math.round(fx), 0, W - 1), clamp(Math.round(fy), 0, H - 1))];
      if (cb === B.MOUNTAIN || cb === B.PEAK) steep++;
    }
    const r = { dry: dry / 64, coreWet, relief: hi - lo, steep: steep / 64 };
    fpCache.set(key, r);
    return r;
  };
  const fits = (x, y, relaxed) => {
    if (genV < 2) return true;
    const f = footprint(x, y);
    if (f.coreWet) return false;
    return relaxed ? f.dry >= 0.5 : f.dry >= 0.72 && f.relief < 2.2 && f.steep < 0.3;
  };
  const cand = [];
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
    const i = idx(x, y), b = biome[i];
    if (h[i] <= 0 || b === B.PEAK || b === B.MOUNTAIN || b === B.MARSH) continue;
    let s = FERT[b] + (river[i] ? 0.6 + river[i] * 0.15 : 0) + (coast[i] === 1 ? 0.7 : coast[i] === 2 ? 0.25 : 0) + rng.next() * 0.55;
    if (b === B.HILLS) s += 0.35;
    if (seaDist[i] > 0 && seaDist[i] < 3 && !coast[i]) s -= 0.3;
    if (genV >= 2 && seaDist[i] < 5) {
      // a natural harbour: the shore runs along the edge of the town's footprint
      const f = footprint(x, y), wet = 1 - f.dry;
      if (!f.coreWet && wet >= 0.06 && wet <= 0.28) s += 0.6;
    }
    cand.push([s, x, y]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  const landCells = h.reduce((a, v) => a + (v > 0 ? 1 : 0), 0);
  const target = clamp(Math.round(landCells / 270), 48, 92);
  const minD = 9.5;
  const sites = [];
  for (const [s, x, y] of cand) {
    if (sites.length >= target) break;
    let ok = true;
    for (const t of sites) { const dx = t.x - x, dy = t.y - y; if (dx * dx + dy * dy < minD * minD) { ok = false; break; } }
    if (ok && fits(x, y)) sites.push({ x, y, score: s });
  }
  // every island of decent size gets at least one site (island kingdoms and outposts)
  const mass = new Int32Array(N).fill(-1), massSize = [];
  for (let i = 0; i < N; i++) {
    if (h[i] <= 0 || mass[i] >= 0) continue;
    const id = massSize.length, st = [i]; mass[i] = id; let n = 0;
    while (st.length) {
      const c = st.pop(); n++;
      const x = c % W, y = (c / W) | 0;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = idx(nx, ny); if (h[j] > 0 && mass[j] < 0) { mass[j] = id; st.push(j); } }
    }
    massSize.push(n);
  }
  const hasSite = new Set(sites.map((s) => mass[idx(s.x, s.y)]));
  // islands: the best site that holds a whole town; failing that, the best with half of it dry
  // (the plan keeps its buildings to the dry part); failing that, the best centre on the island
  for (const relax of [0, 1, 2]) for (const [s, x, y] of cand) {
    const m = mass[idx(x, y)];
    if (hasSite.has(m) || massSize[m] < 90) continue;
    if (relax < 2 && !fits(x, y, relax === 1)) continue;
    hasSite.add(m); sites.push({ x, y, score: s });
    if (massSize[m] > 380) {
      // a second site on bigger islands, far from the first
      const far = cand.filter(([, x2, y2]) => mass[idx(x2, y2)] === m && Math.hypot(x2 - x, y2 - y) > minD * 1.3 && fits(x2, y2, relax > 0))[0];
      if (far) sites.push({ x: far[1], y: far[2], score: far[0] });
    }
  }
  world.mass = mass;
  const settlements = sites.map((s, i) => ({ id: i, x: s.x, y: s.y, score: s.score }));

  /* --- 5b. Lakes and ponds ---
     A few rivers spread into lakes where they cross low, flat ground, and small ponds dot the
     farmland. Lakes are kept well away from towns, so settlement placement never changes. */
  const lake = new Uint8Array(N);
  {
    const lr = new RNG(seed + 404);
    const nearSite = (x, y, r) => sites.some((t) => Math.abs(t.x - x) <= r && Math.abs(t.y - y) <= r && Math.hypot(t.x - x, t.y - y) <= r);
    const grow = (start, size, tol) => {
      const h0 = h[start], cells = [start], seen = new Set([start]);
      for (let k = 0; k < cells.length && cells.length < size; k++) {
        const x = cells[k] % W, y = (cells[k] / W) | 0;
        const nb = N4.map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) => inb(nx, ny)).sort(() => lr.next() - 0.5);
        for (const [nx, ny] of nb) {
          const j = idx(nx, ny);
          if (seen.has(j)) continue;
          seen.add(j);
          if (h[j] <= 0 || coast[j] || seaDist[j] < 4 || h[j] > h0 + tol || nearSite(nx, ny, 4.5)) continue;
          cells.push(j);
          if (cells.length >= size) break;
        }
      }
      return cells;
    };
    // a lake keeps its own water level (in height units) for drawing: the lowest of its own
    // ground and the ground around it, so the surface never hangs above a lower shore. For the
    // simulation its cells become water (h below 0), which armies cannot cross.
    world.lakes = [];
    const dig = (cells, depth) => {
      const set = new Set(cells);
      let level = Infinity;
      for (const j of cells) {
        level = Math.min(level, h[j]);
        const x = j % W, y = (j / W) | 0;
        // the ground two cells around counts too, so a low outlet never sits under the surface
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && !set.has(idx(nx, ny)) && h[idx(nx, ny)] > 0) level = Math.min(level, h[idx(nx, ny)]); }
      }
      world.lakes.push({ cells: cells.slice(), level: Math.max(0.01, level - 0.004), depth });
      cells.forEach((j, k) => { h[j] = -0.012 - depth * (1 - k / cells.length); lake[j] = 1; river[j] = 0; biome[j] = B.SEA; });
    };
    const placed = [];
    // lakes on rivers
    const cands = [];
    for (let i = 0; i < N; i++) {
      if (!river[i] || h[i] > 0.24 || flow[i] < 130 || seaDist[i] < 7) continue;
      const x = i % W, y = (i / W) | 0;
      if (nearSite(x, y, 6)) continue;
      cands.push(i);
    }
    cands.sort(() => lr.next() - 0.5);
    const nLakes = 2 + Math.floor(lr.next() * 4);
    for (const i of cands) {
      if (placed.length >= nLakes) break;
      const x = i % W, y = (i / W) | 0;
      if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < 28)) continue;
      const cells = grow(i, 10 + Math.floor(lr.next() * 34), 0.045);
      if (cells.length < 8) continue;
      dig(cells, 0.06);
      placed.push([x, y]);
    }
    // ponds in the countryside
    let ponds = 0;
    for (let tries = 0; tries < 600 && ponds < 9; tries++) {
      const x = 6 + Math.floor(lr.next() * (W - 12)), y = 6 + Math.floor(lr.next() * (H - 12)), i = idx(x, y);
      const b = biome[i];
      if (h[i] <= 0 || h[i] > 0.3 || river[i] || seaDist[i] < 5 || !(b === B.GRASS || b === B.FARM || b === B.FOREST || b === B.MARSH)) continue;
      if (nearSite(x, y, 5) || placed.some(([px, py]) => Math.hypot(px - x, py - y) < 14)) continue;
      const cells = grow(i, 2 + Math.floor(lr.next() * 4), 0.03);
      if (cells.length < 2) continue;
      dig(cells, 0.025);
      placed.push([x, y]); ponds++;
    }
    // wet ground around lakes
    for (let i = 0; i < N; i++) {
      if (lake[i] || h[i] <= 0 || h[i] > 0.2) continue;
      const x = i % W, y = (i / W) | 0;
      let n = 0; for (const [dx, dy] of N8) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && lake[idx(nx, ny)]) n++; }
      if (n >= 3 && (biome[i] === B.GRASS || biome[i] === B.FARM) && lr.chance(0.5)) biome[i] = B.MARSH;
    }
  }
  world.lake = lake;
  world.flow = flow;

  /* --- 6. Provinces --- */
  const cost = new Float32Array(N).fill(Infinity);
  const ph = new Heap();
  settlements.forEach((s) => { const i = idx(s.x, s.y); cost[i] = 0; world.prov[i] = s.id; ph.push(i, 0); });
  while (ph.size) {
    const i = ph.pop();
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (!inb(nx, ny)) continue;
      const j = idx(nx, ny);
      if (h[j] <= 0) continue;
      const c = cost[i] + MOVE_COST[biome[j]] * (dx && dy ? 1.414 : 1) + (river[j] && !river[i] ? 1.5 : 0);
      if (c < cost[j]) { cost[j] = c; world.prov[j] = world.prov[i]; ph.push(j, c); }
    }
  }
  // neighbours and composition
  const comp = settlements.map(() => ({ cells: 0, forest: 0, hills: 0, mount: 0, fert: 0, grass: 0, coast: 0, warm: 0, cold: 0, river: 0 }));
  const nb = settlements.map(() => new Set());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), p = world.prov[i];
    if (p < 0) continue;
    const c = comp[p], b = biome[i];
    c.cells++; c.fert += FERT[b];
    if (b === B.FOREST || b === B.PINE) c.forest++;
    if (b === B.HILLS) c.hills++;
    if (b === B.MOUNTAIN || b === B.PEAK) c.mount++;
    if (b === B.GRASS || b === B.STEPPE) c.grass++;
    if (coast[i]) c.coast++;
    if (river[i]) c.river++;
    if (temp[i] > 0.72) c.warm++;
    if (temp[i] < 0.3) c.cold++;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (inb(nx, ny)) { const q2 = world.prov[idx(nx, ny)]; if (q2 >= 0 && q2 !== p) nb[p].add(q2); } }
  }
  settlements.forEach((s, i) => {
    const c = comp[i], n = Math.max(1, c.cells);
    s.area = c.cells;
    s.terrain = { forest: c.forest / n, hills: (c.hills + c.mount * 0.6) / n, fert: c.fert / n, grass: c.grass / n, coast: c.coast, river: c.river > 0 };
    s.neighbors = [...nb[i]];
    const ci = idx(s.x, s.y);
    s.biome = biome[ci];
    s.onRiver = !!river[ci] || c.river > 3;
    // port: a sea cell next to (or very near) the settlement on the open ocean
    let dock = -1, best = 1e9;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = s.x + dx, ny = s.y + dy;
      if (!inb(nx, ny)) continue;
      const j = idx(nx, ny);
      if (ocean[j] && h[j] <= 0) { const d = dx * dx + dy * dy; if (d < best) { best = d; dock = j; } }
    }
    s.coastal = dock >= 0;
    s.dock = dock >= 0 ? { x: dock % W, y: (dock / W) | 0 } : null;
    // deposits
    const dep = [];
    const r = new RNG(seed + i * 7919);
    if ((c.mount + c.hills) / n > 0.12 && r.chance(0.75)) dep.push("iron");
    if ((c.mount + c.hills) / n > 0.18) dep.push("stone");
    if (c.forest / n > 0.3) dep.push("timber");
    if (c.grass / n > 0.3 && r.chance(0.7)) dep.push("horses");
    if (c.warm / n > 0.3 && r.chance(0.6)) dep.push(r.pick(["wine", "spice", "silk", "dyes"]));
    else if (c.cold / n > 0.3 && r.chance(0.5)) dep.push(r.pick(["furs", "amber"]));
    else if (r.chance(0.12)) dep.push(r.pick(["salt", "silver", "wine"]));
    if (s.coastal) dep.push("fish");
    s.deposits = dep;
  });

  /* --- 7. Roads --- */
  const edges = [];
  settlements.forEach((s) => {
    const others = settlements.filter((o) => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 30).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
    for (const o of others.slice(0, 3)) if (s.id < o.id || !others.slice(0, 3).includes(s)) edges.push([s, o]);
  });
  const seenEdge = new Set();
  world.roadPaths = [];
  const landCost = (i) => (h[i] <= 0 ? Infinity : biome[i] === B.PEAK ? Infinity : MOVE_COST[biome[i]] * (world.road[i] ? 0.35 : 1) + (river[i] ? (world.bridge[i] ? 0.6 : 5 + river[i] * 2) : 0));
  // crossing a river is costly, so roads cross it squarely and share the bridges already built
  for (const [a, b] of edges) {
    const key = Math.min(a.id, b.id) + ":" + Math.max(a.id, b.id);
    if (seenEdge.has(key)) continue;
    seenEdge.add(key);
    const p = findPath(W, H, idx(a.x, a.y), idx(b.x, b.y), landCost, 4000);
    if (!p || p.cost > Math.hypot(a.x - b.x, a.y - b.y) * 3.2) continue;
    // a diagonal step that slips between two river cells would cross without a bridge: route
    // it through one of them so the crossing gets one
    for (let k = 1; k < p.cells.length; k++) {
      const c0 = p.cells[k - 1], c1 = p.cells[k], x0 = c0 % W, y0 = (c0 / W) | 0, x1 = c1 % W, y1 = (c1 / W) | 0;
      if (x0 === x1 || y0 === y1) continue;
      const o1 = idx(x1, y0), o2 = idx(x0, y1);
      if (river[o1] && river[o2]) { p.cells.splice(k, 0, world.bridge[o2] && !world.bridge[o1] ? o2 : o1); k++; }
    }
    for (const c of p.cells) { world.road[c] = 1; if (river[c]) world.bridge[c] = 1; }
    world.roadPaths.push({ a: a.id, b: b.id, cells: p.cells });
  }

  world.settlements = settlements;
  world.landCells = landCells;
  return world;
}

/* Breadth-first distance (in cells) from every cell to the nearest cell where test(i) is true. */
function distanceField(test) {
  const N = W * H, d = new Float32Array(N).fill(1e9), q = [];
  for (let i = 0; i < N; i++) if (test(i)) { d[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) {
    const i = q[k], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = idx(nx, ny); if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } }
  }
  return d;
}

/* World height (in 3D units) at a fractional cell position, bilinear. */
export const HEIGHT_SCALE = 8.5, DEPTH_SCALE = 5;
export function heightAt(world, fx, fy) {
  const x = clamp(fx, 0, W - 1.001), y = clamp(fy, 0, H - 1.001);
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = x - x0, ty = y - y0;
  const a = world.h[idx(x0, y0)], b = world.h[idx(x0 + 1, y0)], c = world.h[idx(x0, y0 + 1)], d = world.h[idx(x0 + 1, y0 + 1)];
  const v = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  return elev(v);
}
export const elev = (v) => (v > 0 ? Math.pow(v, 1.35) * HEIGHT_SCALE + 0.06 : v * DEPTH_SCALE);
