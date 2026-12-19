/* Sovereign · render/network.js
   Turns the world's road and river cells into smooth, natural curves for drawing:
   - roads become a graph of chains between junctions, each point knowing its class (trail,
     merchant road, highway), its surface (dirt, gravel, mud, paving, sand, mountain stone) and
     whether it is crossing a river, so bridges sit exactly where roads meet water;
   - rivers and streams become chains from source to mouth, widening with the water they carry
     and opening into estuaries where they reach the sea.
   Everything is computed once per world from cell data and settlement facts; nothing here runs
   per frame. */
import { W, H, idx, inb, B } from "../world/worldgen.js";
import { makeNoise, clamp } from "../core/util.js";

export const ROAD_W = [0.15, 0.24, 0.34];      // trail, merchant road, highway (world units)
export const SURF = { DIRT: 0, GRAVEL: 1, MUD: 2, PAVED: 3, SAND: 4, STONE: 5 };
export const SURF_COL = [[0.5, 0.4, 0.28], [0.56, 0.51, 0.43], [0.38, 0.3, 0.21], [0.45, 0.42, 0.38], [0.68, 0.6, 0.44], [0.44, 0.41, 0.37]];

/* Chaikin corner cutting; the first and last points stay put so chains still meet. */
export function chaikin(pts, iters = 2) {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    if (p.length < 3) return p;
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const q = {}, r = {};
      for (const key in a) {
        const va = a[key], vb = b[key];
        if (typeof va === "number" && typeof vb === "number") { q[key] = va * 0.75 + vb * 0.25; r[key] = va * 0.25 + vb * 0.75; }
        else { q[key] = va; r[key] = vb; }
      }
      if (i > 0) out.push(q);
      if (i < p.length - 2) out.push(r);
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}
/* Resample a polyline so no step is longer than `step` world units. */
export function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, o = {};
      for (const key in b) o[key] = typeof b[key] === "number" && typeof a[key] === "number" ? a[key] + (b[key] - a[key]) * t : t < 0.5 ? a[key] : b[key];
      out.push(o);
    }
  }
  return out;
}

/* ---------------- roads ---------------- */
/* info: { towns: [{x, y, r, type, capital, prosperity}] indexed by settlement id } */
export function roadNetwork(world, info) {
  const nz = makeNoise(world.seed ^ 0x2b1d);
  const cls = new Int8Array(W * H).fill(-1);
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
  for (const p of world.roadPaths || []) {
    const A = info.towns[p.a], Bt = info.towns[p.b];
    const big = (t) => t && (t.type === "city" || t.capital);
    const c = big(A) && big(Bt) ? 2 : big(A) || big(Bt) || (A && Bt && A.type !== "village" && Bt.type !== "village") ? 1 : 0;
    for (let k = 0; k < p.cells.length; k++) {
      const i = p.cells[k];
      if (cls[i] < c) cls[i] = c;
      if (k) link(p.cells[k - 1], i);
    }
  }
  // walk the graph into chains between junctions (or dead ends)
  const deg = (i) => adj.get(i).size;
  const seenE = new Set(), ek = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
  const chains = [];
  const walk = (start, next) => {
    const cells = [start];
    let prev = start, cur = next;
    seenE.add(ek(start, next));
    while (true) {
      cells.push(cur);
      if (deg(cur) !== 2) break;
      const nb = [...adj.get(cur)].find((j) => j !== prev && !seenE.has(ek(cur, j)));
      if (nb == null) break;
      seenE.add(ek(cur, nb));
      prev = cur; cur = nb;
    }
    chains.push(cells);
  };
  for (const [i, nb] of adj) if (nb.size !== 2) for (const j of nb) if (!seenE.has(ek(i, j))) walk(i, j);
  for (const [i, nb] of adj) for (const j of nb) if (!seenE.has(ek(i, j))) walk(i, j); // loops
  // the town each cell belongs to (for wealth) and how close it is to a town
  const townAt = (x, z) => {
    let best = null, bd = 1e9;
    for (const t of info.towns) { if (!t) continue; const d = Math.hypot(t.x - x, t.y - z); if (d < bd) { bd = d; best = t; } }
    return [best, bd];
  };
  const out = { chains: [], bridges: [] };
  for (const cells of chains) {
    // split where the road crosses water: each crossing becomes a bridge between its banks
    let seg = [];
    const flush = () => { if (seg.length >= 2) out.chains.push(seg); seg = []; };
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k];
      const isRiver = world.river[i] && world.bridge[i];
      if (isRiver && k > 0 && k < cells.length - 1) {
        // find the run of river cells and the dry banks either side
        let e = k;
        while (e < cells.length - 1 && world.river[cells[e]] && world.bridge[cells[e]]) e++;
        const a = cells[k - 1], b = cells[e];
        if (world.river[b]) { seg.push(point(i)); continue; }
        seg.push(point(a));
        flush();
        let lvl = 0; for (let q = k; q < e; q++) lvl = Math.max(lvl, world.river[cells[q]]);
        out.bridges.push({ ax: (a % W) + 0.5, az: ((a / W) | 0) + 0.5, bx: (b % W) + 0.5, bz: ((b / W) | 0) + 0.5, cls: Math.max(cls[a], cls[b]), river: lvl, cells: cells.slice(k, e) });
        seg.push(point(b));
        k = e;
        continue;
      }
      seg.push(point(i));
    }
    flush();
  }
  function point(i) {
    const x = (i % W) + 0.5, z = ((i / W) | 0) + 0.5;
    const [t, d] = townAt(x, z);
    const c = Math.max(0, cls[i]);
    const b = world.biome[i], hh = world.h[i];
    let surf = SURF.DIRT;
    const prosp = t ? t.prosperity : 50;
    if (t && d < t.r + 1.8 && (t.type === "city" || (t.capital && prosp > 45))) surf = SURF.PAVED;
    else if (hh > 0.45 || b === B.MOUNTAIN || b === B.HILLS && hh > 0.36) surf = SURF.STONE;
    else if (b === B.MARSH || (prosp < 38 && c < 2)) surf = SURF.MUD;
    else if (world.coast[i] || b === B.BEACH || b === B.ARID) surf = SURF.SAND;
    else if (c === 2 || (c === 1 && prosp > 62)) surf = SURF.GRAVEL;
    // roads are wide enough to read from afar out in the country, and narrow as they come in to a
    // town, to meet its streets at their width; they narrow through mountains too
    let w = ROAD_W[c];
    if (t && d < t.r + 5) w *= 0.62 + 0.38 * clamp((d - t.r) / 5, 0, 1);
    if (surf === SURF.STONE) w *= 0.8;
    // colour and surface flags are carried as numbers so smoothing blends one surface into the next
    const col = SURF_COL[surf].slice();
    // shaded trails under the trees
    if (b === B.FOREST || b === B.PINE) { col[0] *= 0.8; col[1] *= 0.82; col[2] *= 0.8; }
    return { x, z, w, c, s: surf, r: col[0], g: col[1], b: col[2], pv: surf === SURF.PAVED ? 1 : 0, md: surf === SURF.MUD ? 1 : 0, n: nz.noise(x * 0.31, z * 0.31) };
  }
  // smooth each chain and give it a gentle meander, more for small trails than highways
  for (let ci = 0; ci < out.chains.length; ci++) {
    let p = chaikin(out.chains[ci], 3);
    p = resample(p, 0.3);
    const L = p.length;
    for (let k = 1; k < L - 1; k++) {
      const a = p[k - 1], b = p[k + 1];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      const fade = Math.min(1, k / 6, (L - 1 - k) / 6);
      const amp = (p[k].c === 0 ? 0.16 : p[k].c === 1 ? 0.09 : 0.04) * fade;
      const off = nz.noise(p[k].x * 0.45 + 7, p[k].z * 0.45) * amp;
      const nx = p[k].x - (dz / len) * off, nz2 = p[k].z + (dx / len) * off;
      const cx = Math.floor(nx), cz = Math.floor(nz2);
      if (inb(cx, cz) && world.h[idx(cx, cz)] > 0 && !world.river[idx(cx, cz)]) { p[k].x = nx; p[k].z = nz2; }
    }
    out.chains[ci] = p;
  }
  return out;
}

/* ---------------- rivers and streams ---------------- */
export function riverNetwork(world) {
  const nz = makeNoise(world.seed ^ 0x51a7);
  const N = W * H, flow = world.flow || new Float32Array(N);
  // wet: 0 dry, 1 a stream, 2+ a river
  const wet = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (world.h[i] <= 0) continue;
    if (world.river[i]) wet[i] = 1 + world.river[i];
    else if (flow[i] > 34 && world.h[i] < 0.62 && world.biome[i] !== B.ARID && world.biome[i] !== B.STEPPE) wet[i] = 1;
  }
  const up = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (wet[i] && world.down[i] >= 0 && wet[world.down[i]]) up[world.down[i]]++;
  const used = new Uint8Array(N);
  const chains = [];
  for (let i = 0; i < N; i++) {
    if (!wet[i] || up[i]) continue;
    const pts = [];
    let c = i, guard = 0;
    while (c >= 0 && guard++ < 2000) {
      const x = (c % W) + 0.5, z = ((c / W) | 0) + 0.5;
      const water = world.h[c] <= 0;
      const f = water ? flow[pts.length ? pts[pts.length - 1].i : c] : flow[c];
      const stream = wet[c] === 1 || (water && pts.length && pts[pts.length - 1].st);
      const w = stream ? clamp(0.035 + Math.sqrt(f) * 0.0075, 0.05, 0.1) : clamp(0.06 + Math.sqrt(f) * 0.0105, 0.12, 0.44);
      pts.push({ x, z, w, i: c, st: stream ? 1 : 0, mouth: 0, sea: water && world.ocean[c] ? 1 : 0 });
      if (water || used[c]) break;
      used[c] = 1;
      const d = world.down[c];
      if (d < 0) break;
      if (!wet[d] && world.h[d] > 0) break;
      c = d;
    }
    if (pts.length < 2) continue;
    // estuaries: the last stretch before the sea opens out
    const last = pts[pts.length - 1];
    if (last.sea && !last.st) {
      for (let k = Math.max(0, pts.length - 4); k < pts.length; k++) {
        const t = (k - (pts.length - 4)) / 3;
        pts[k].w *= 1 + Math.max(0, t) * 1.6;
        pts[k].mouth = Math.max(0, t);
      }
    }
    chains.push(pts);
  }
  // smooth and meander (flat lowland rivers wander more)
  return chains.map((raw) => {
    let p = chaikin(raw.map((q) => ({ x: q.x, z: q.z, w: q.w, st: q.st, mouth: q.mouth })), 3);
    p = resample(p, 0.28);
    const L = p.length;
    for (let k = 1; k < L - 1; k++) {
      const a = p[k - 1], b = p[k + 1];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      const cx = Math.floor(p[k].x), cz = Math.floor(p[k].z);
      if (!inb(cx, cz)) continue;
      const flat = 1 - clamp(world.h[idx(cx, cz)] / 0.4, 0, 1);
      const fade = Math.min(1, k / 5, (L - 1 - k) / 5);
      const off = nz.noise(p[k].x * 0.38, p[k].z * 0.38 + 3) * (0.1 + 0.22 * flat) * fade;
      p[k].x -= (dz / len) * off; p[k].z += (dx / len) * off;
    }
    return p;
  });
}
