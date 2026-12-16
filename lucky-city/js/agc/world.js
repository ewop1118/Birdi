/* Lucky City · Air & Ground Command · world.js
   Procedural terrain for each map: a heightmap and a colour map (sea, beaches, grass, forest, rock,
   snow, roads and airfields), a small top-down image for the tactical map, and a road network the
   ground units travel on. Deterministic from the map's seed, so every player sees the same map.
   Pure data, no DOM; runs in Node for the tests. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function makeNoise(seed) {
    const r = rng(seed), L = new Float32Array(256 * 256);
    for (let i = 0; i < L.length; i++) L[i] = r();
    const v = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
      const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
      const a = L[y0 + x0], b = L[y0 + x1], c = L[y1 + x0], d = L[y1 + x1];
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    };
    v.fbm = (x, y, oct) => { let s = 0, amp = 0.5, f = 1, norm = 0; for (let o = 0; o < oct; o++) { s += amp * v(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; } return s / norm; };
    v.ridge = (x, y, oct) => { let s = 0, amp = 0.5, f = 1, norm = 0; for (let o = 0; o < oct; o++) { const n = 1 - Math.abs(v(x * f, y * f) * 2 - 1); s += amp * n * n; norm += amp; amp *= 0.5; f *= 2.1; } return s / norm; };
    return v;
  }
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const mix = (a, b, t) => a + (b - a) * t;
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    const x = ax + dx * t - px, y = ay + dy * t - py;
    return Math.sqrt(x * x + y * y);
  }

  /** The base height field (cells; sea level is 0) for each kind of map. */
  function heightField(def, N, nz) {
    const h = new Float32Array(N * N), k = 1 / N;
    const bx = def.blue.base[0], by = def.blue.base[1], rx = def.red.base[0], ry = def.red.base[1];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * k, v = y * k;
      const n = nz.fbm(u * 6, v * 6, 5);
      let hh;
      if (def.gen === "islands") {
        let mask = 0;
        for (const [ix, iy, ir] of def.islands) {
          const d = Math.hypot(u - ix, v - iy) / (ir * (0.85 + 0.35 * nz(u * 9 + 31, v * 9 + 17)));
          mask = Math.max(mask, 1 - d * d);
        }
        hh = (mask * 1.15 - 0.22 + (n - 0.5) * 0.55) * 62;
        hh += Math.max(0, mask - 0.55) * nz.ridge(u * 5, v * 5, 4) * 90;
      } else if (def.gen === "mountains") {
        const dv = segDist(u, v, bx, by, rx, ry);
        const valley = smooth((dv - 0.07) / 0.22);
        const ridge = nz.ridge(u * 4, v * 4, 5);
        hh = 8 + valley * (ridge * 175 + n * 40) + (n - 0.5) * 22 + (1 - valley) * nz.fbm(u * 14, v * 14, 3) * 10;
        const river = segDist(u, v, 0.05, 0.25, 0.95, 0.75); // a river across the valley
        hh -= (1 - smooth(river / 0.018)) * 14;
        const edge = Math.min(u, v, 1 - u, 1 - v);
        hh = mix(-20, hh, smooth(edge / 0.03));
      } else { // coast: farmland and hills, open sea to the east
        const shore = 0.74 + (nz.fbm(v * 5, 3.3, 4) - 0.5) * 0.25;
        const land = smooth((shore - u) / 0.05);
        hh = mix(-24, 4 + n * 46 + nz.ridge(u * 3, v * 3, 4) * 55 * smooth((0.5 - Math.abs(u - 0.3)) * 2.5), land);
        const edge = Math.min(u, v, 1 - v);
        hh = mix(-20, hh, smooth(edge / 0.04));
      }
      h[y * N + x] = hh;
    }
    return h;
  }

  /** Build a map. N is the heightmap size; 1024 in the game (tests use smaller ones). */
  function generate(def, N) {
    N = N || 1024;
    const nz = makeNoise(def.seed), nz2 = makeNoise(def.seed * 7 + 13);
    const h = heightField(def, N, nz);
    const P = (f) => ({ x: f[0] * N, y: f[1] * N });

    // nodes of the road network: bases, points and supply sites
    const nodes = [];
    const add = (id, kind, f, extra) => { const n = Object.assign({ id, kind, i: nodes.length }, P(f), extra || {}); nodes.push(n); return n; };
    const blueBase = add("HQ-B", "base", def.blue.base, { team: "blue" });
    const redBase = add("HQ-R", "base", def.red.base, { team: "red" });
    const points = def.points.map(([id, x, y]) => add(id, "point", [x, y]));
    const supply = def.supply.map((f, i) => add("S" + (i + 1), "supply", f));
    // roads: every node to its two nearest neighbours, so the network is connected and short
    const edges = new Set(), adj = nodes.map(() => []);
    const link = (a, b) => { const k = Math.min(a.i, b.i) + "-" + Math.max(a.i, b.i); if (edges.has(k) || a === b) return; edges.add(k); adj[a.i].push(b.i); adj[b.i].push(a.i); };
    nodes.forEach((a) => nodes.filter((b) => b !== a).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 2).forEach((b) => link(a, b)));
    // make sure everything joins up (union of components through the closest pair)
    for (;;) {
      const seen = new Set([0]), q = [0];
      while (q.length) { const c = q.pop(); adj[c].forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
      if (seen.size === nodes.length) break;
      let best = null;
      nodes.forEach((a) => { if (!seen.has(a.i)) return; nodes.forEach((b) => { if (seen.has(b.i)) return; const d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d < best.d) best = { a, b, d }; }); });
      link(best.a, best.b);
    }
    const roads = Array.from(edges).map((k) => k.split("-").map(Number));

    // shape the land along roads and around sites: always passable, gently flattened
    const roadMask = new Uint8Array(N * N);
    const W = Math.max(2, N / 220);
    roads.forEach(([ai, bi]) => {
      const a = nodes[ai], b = nodes[bi];
      const minx = Math.max(0, Math.floor(Math.min(a.x, b.x) - 12)), maxx = Math.min(N - 1, Math.ceil(Math.max(a.x, b.x) + 12));
      const miny = Math.max(0, Math.floor(Math.min(a.y, b.y) - 12)), maxy = Math.min(N - 1, Math.ceil(Math.max(a.y, b.y) + 12));
      for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
        const d = segDist(x, y, a.x, a.y, b.x, b.y);
        if (d > W * 4) continue;
        const i = y * N + x, t = smooth(1 - d / (W * 4));
        // land bridge over water, cut through high ground
        const target = Math.max(2.2, Math.min(h[i], h[i] * 0.5 + 18));
        h[i] = mix(h[i], target, t);
        if (d <= W) roadMask[i] = 1;
      }
    });
    const flatten = (cx, cy, r, level) => {
      for (let y = Math.max(0, Math.floor(cy - r * 1.6)); y < Math.min(N, cy + r * 1.6); y++) for (let x = Math.max(0, Math.floor(cx - r * 1.6)); x < Math.min(N, cx + r * 1.6); x++) {
        const d = Math.hypot(x - cx, y - cy), i = y * N + x;
        const t = smooth((r * 1.6 - d) / (r * 0.6));
        h[i] = mix(h[i], level, t);
      }
    };
    nodes.forEach((n) => { const i = Math.round(n.y) * N + Math.round(n.x); flatten(n.x, n.y, N / 60, Math.max(3, Math.min(h[i] || 3, 30))); });

    // airfields: a flat apron and a runway
    const fields = {};
    ["blue", "red"].forEach((team) => {
      const f = def[team].field, cx = f[0] * N, cy = f[1] * N, ang = f[2] ? Math.PI / 2 : Math.PI / 4 * (team === "blue" ? -1 : -1);
      const len = N / 13, wid = N / 110, level = 4;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const R = len * 0.75;
      for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(N, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(N, cx + R); x++) {
        const dx = x - cx, dy = y - cy, along = dx * ca + dy * sa, across = -dx * sa + dy * ca;
        const e = Math.max(Math.abs(along) / (len * 0.62), Math.abs(across) / (wid * 4.5));
        if (e < 1.25) { const i = y * N + x; h[i] = mix(h[i], level, smooth((1.25 - e) / 0.3)); }
      }
      fields[team] = { x: cx, y: cy, ang, len, wid, level };
    });

    // colour
    const col = new Uint32Array(N * N), hr = new Float32Array(N * N);
    // for the 3D renderer: surface colour without baked lighting (alpha = material id) and the material per cell
    // materials: 0 water, 1 sand, 2 grass, 3 forest, 4 rock, 5 snow, 6 road, 7 farmland, 8 runway, 9 apron
    const alb = new Uint32Array(N * N), mat = new Uint8Array(N * N);
    const packA = (r, g, b, a) => ((a & 255) << 24) | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0));
    const pack = (r, g, b) => (255 << 24) | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0));
    const tint = def.time === "dusk" ? [1.08, 0.92, 0.82] : def.time === "morning" ? [1.03, 1, 0.94] : [1, 1, 1];
    const snowLine = def.gen === "mountains" ? 115 : 95;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, z = h[i];
      const zl = x > 0 ? h[i - 1] : z, zr = x < N - 1 ? h[i + 1] : z, zu = y > 0 ? h[i - N] : z, zd = y < N - 1 ? h[i + N] : z;
      const slope = Math.abs(zr - zl) + Math.abs(zd - zu);
      let shade = 1 + ((zl - zr) + (zu - zd)) * 0.035 * (1024 / N);
      shade = Math.max(0.62, Math.min(1.32, shade));
      const n = nz2(x * 0.09, y * 0.09), n2 = nz2.fbm(x * 0.012, y * 0.012, 3);
      let r, g, b, bump = 0, m = 2;
      if (z < 0) {
        m = 0;
        const depth = Math.min(1, -z / 18);
        r = mix(70, 18, depth); g = mix(150, 64, depth); b = mix(170, 120, depth);
        if (z > -0.9) { r += 70; g += 60; b += 50; } // surf
        shade = 1 + (n - 0.5) * 0.08;
      } else if (z < 2.2 && !roadMask[i]) { r = 214; g = 198; b = 150; m = 1; }
      else if (z > snowLine + n * 14) { r = 236; g = 240; b = 246; m = 5; }
      else if (slope > 7.5 * (N / 1024) + 4 || z > snowLine - 25 + n * 12) { const k = 0.85 + n * 0.3; r = 128 * k; g = 124 * k; b = 118 * k; m = 4; }
      else {
        const forest = n2 > 0.56 && z < snowLine - 35;
        if (forest) { r = 46 + n * 18; g = 86 + n * 22; b = 44; bump = 2.2 + n * 1.5; m = 3; }
        else if (def.gen === "coast" && n2 < 0.42) { const field = ((x >> 4) + (y >> 4)) & 1; r = field ? 152 : 126; g = field ? 160 : 150; b = field ? 84 : 72; m = 7; }
        else { r = 96 + n * 30 - z * 0.3; g = 138 + n * 26 - z * 0.25; b = 66 + n * 10; }
      }
      if (roadMask[i] && z >= 0) { r = 150; g = 136; b = 112; bump = 0; m = 6; }
      col[i] = pack(r * shade * tint[0], g * shade * tint[1], b * shade * tint[2]);
      alb[i] = packA(r, g, b, m); mat[i] = m;
      hr[i] = Math.max(0, z) + bump;
    }
    // runways drawn last
    Object.keys(fields).forEach((team) => {
      const f = fields[team], ca = Math.cos(f.ang), sa = Math.sin(f.ang);
      for (let a = -f.len / 2; a <= f.len / 2; a += 0.5) for (let c = -f.wid / 2; c <= f.wid / 2; c += 0.5) {
        const x = Math.round(f.x + a * ca - c * sa), y = Math.round(f.y + a * sa + c * ca);
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const i = y * N + x, dash = Math.abs(c) < f.wid * 0.08 && (Math.floor(a / 3) & 1);
        const edge = Math.abs(c) > f.wid * 0.42;
        col[i] = dash || edge ? pack(225, 225, 215) : pack(88, 90, 94);
        alb[i] = packA(84, 86, 90, 8); mat[i] = 8;
        hr[i] = f.level;
      }
    });

    // top-down picture for the tactical map (MS × MS RGBA)
    const MS = 256, step = N / MS, mini = new Uint8ClampedArray(MS * MS * 4);
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) {
      const i = Math.floor(y * step) * N + Math.floor(x * step), c = col[i], o = (y * MS + x) * 4;
      const z = h[i], contour = z > 0 && Math.floor(z / 20) !== Math.floor((h[Math.min(N * N - 1, i + Math.floor(step))]) / 20) ? 0.82 : 1;
      mini[o] = (c & 255) * contour; mini[o + 1] = ((c >> 8) & 255) * contour; mini[o + 2] = ((c >> 16) & 255) * contour; mini[o + 3] = 255;
    }

    // towns: clusters of buildings around each base and some capture points, on flat dry land (for the 3D view)
    const towns = [];
    const tr = rng(def.seed * 3 + 5);
    const dry = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 2 || yi < 2 || xi >= N - 2 || yi >= N - 2) return false; const i = yi * N + xi; return h[i] > 2.6 && mat[i] !== 6 && mat[i] !== 8 && mat[i] !== 4 && mat[i] !== 5; };
    const nearField = (x, y) => Object.keys(fields).some((t) => Math.hypot(x - fields[t].x, y - fields[t].y) < fields[t].len * 0.75);
    nodes.forEach((n) => {
      const big = n.kind === "base" ? 1 : n.kind === "point" ? 0.6 : 0.3;
      const count = Math.round((n.kind === "base" ? 34 : n.kind === "point" ? 14 : 6) * (N / 1024) * (N / 1024) + 2);
      for (let k = 0; k < count * 3 && towns.filter((t) => t.node === n.id).length < count; k++) {
        const a = tr() * Math.PI * 2, d = (N / 90) + tr() * (N / 34) * big;
        const x = n.x + Math.cos(a) * d, y = n.y + Math.sin(a) * d;
        if (!dry(x, y) || nearField(x, y)) continue;
        if (towns.some((t) => Math.hypot(t.x - x, t.y - y) < 3.2)) continue;
        const tall = n.kind === "base" && d < N / 45 ? 1 : 0;
        towns.push({ node: n.id, x, y, z: h[Math.round(y) * N + Math.round(x)], w: 2 + tr() * 2.2, l: 2 + tr() * 2.8, hgt: tall ? 4 + tr() * 7 : 1.6 + tr() * 1.8, ang: Math.atan2(n.y - y, n.x - x) + (tr() < 0.5 ? 0 : Math.PI / 2), roof: tall ? 0 : 1, hue: tr() });
      }
    });
    const at = (arr, x, y) => {
      if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) return arr === hr ? 0 : -20;
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, i = yi * N + xi;
      return mix(mix(arr[i], arr[i + 1], fx), mix(arr[i + N], arr[i + N + 1], fx), fy);
    };
    const world = {
      N, def, h, hr, col, alb, mat, towns, roadMask, mini, miniSize: MS, nodes, roads, adj, fields,
      bases: { blue: blueBase, red: redBase }, points, supply,
      /** Surface height for flying and drawing (water is flat at 0). */
      heightAt: (x, y) => at(hr, x, y),
      /** Ground height below sea level is negative (water). */
      groundAt: (x, y) => at(h, x, y),
      isWater: (x, y) => at(h, x, y) < 0.4,
      inside: (x, y, m) => x >= (m || 0) && y >= (m || 0) && x < N - (m || 0) && y < N - (m || 0),
    };
    world.path = (fromX, fromY, toX, toY) => path(world, fromX, fromY, toX, toY);
    return world;
  }

  /** Route a ground unit over the road network: nearest node → … → nearest node to the target → target.
      Straight lines are used when the ground between is all land. */
  function clearLine(w, ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 3);
    for (let i = 1; i < n; i++) { const t = i / n; if (w.isWater(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
    return true;
  }
  function nearestNode(w, x, y) { let best = null, bd = Infinity; w.nodes.forEach((n) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } }); return best; }
  function path(w, ax, ay, bx, by) {
    if (clearLine(w, ax, ay, bx, by)) return [{ x: bx, y: by }];
    const s = nearestNode(w, ax, ay), t = nearestNode(w, bx, by);
    const dist = w.nodes.map(() => Infinity), prev = w.nodes.map(() => -1), done = new Set();
    dist[s.i] = 0;
    for (;;) {
      let c = -1;
      dist.forEach((d, i) => { if (!done.has(i) && d < Infinity && (c < 0 || d < dist[c])) c = i; });
      if (c < 0 || c === t.i) break;
      done.add(c);
      w.adj[c].forEach((n) => { const d = dist[c] + Math.hypot(w.nodes[n].x - w.nodes[c].x, w.nodes[n].y - w.nodes[c].y); if (d < dist[n]) { dist[n] = d; prev[n] = c; } });
    }
    const out = [];
    for (let c = t.i; c >= 0; c = prev[c]) out.unshift({ x: w.nodes[c].x, y: w.nodes[c].y });
    out.push({ x: bx, y: by });
    // skip the first node if we can head straight for the second
    while (out.length > 1 && clearLine(w, ax, ay, out[1].x, out[1].y)) out.shift();
    return out;
  }

  const cache = {};
  AGC.World = {
    generate, makeNoise, segDist,
    get(def, N) { const k = def.id + ":" + (N || 1024); return cache[k] || (cache[k] = generate(def, N)); },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = AGC.World;
})(typeof window !== "undefined" ? window : globalThis);
