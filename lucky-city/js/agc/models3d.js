/* Lucky City · Air & Ground Command · models3d.js
   Procedural 3D models for the WebGL renderer, built from a handful of parameters at load time.
   Nothing is downloaded and every shape is original.
   - Aircraft: a lofted fuselage, airfoil wings with taper, sweep and dihedral, tail surfaces,
     a glass canopy with a pilot, propellers or a jet nozzle, guns, ordnance, landing gear and nav
     lights. Control surfaces and propellers carry a "part" id so the shader can move them.
     Vertex format: position (3), normal (3), material (1), part (1). Body frame: x forward,
     y right, z up, in metres.
   - Ground units, trees, buildings and airfield structures use the "lit" format: position (3),
     normal (3), linear colour (3), aux (4: kind, base z, base x, base y).
   Pure data, no DOM; runs in Node for the tests. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});

  /* ---------- Small vector helpers ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const lin = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.pow(c / 255, 2.2)); };

  /* ---------- Mesh: non-indexed triangles with a fixed number of extra floats per vertex ---------- */
  function Mesh(extra) { this.d = []; this.n = 0; this.extra = extra; this.stride = 6 + extra; }
  Mesh.prototype.v = function (p, n, ex) {
    this.d.push(p[0], p[1], p[2], n[0], n[1], n[2]);
    for (let k = 0; k < this.extra; k++) this.d.push(ex[k]);
    this.n++;
  };
  Mesh.prototype.tri = function (a, b, c, na, nb, nc, ea, eb, ec) { this.v(a, na, ea); this.v(b, nb, eb || ea); this.v(c, nc, ec || ea); };
  /** Flat-shaded polygon (fan), normal flipped to face `ref` if given. */
  Mesh.prototype.poly = function (pts, ex, ref) {
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    if (ref && dot(n, ref) < 0) n = mul(n, -1);
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], n, n, n, ex);
  };
  /** Rotate (about z by yaw, then about y by pitch), scale and move everything emitted since `from`. */
  Mesh.prototype.place = function (from, o, yaw, s, pitch) {
    const cy = Math.cos(yaw || 0), sy = Math.sin(yaw || 0), cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), S = this.stride, d = this.d;
    s = s || 1;
    for (let i = from * S; i < this.n * S; i += S) {
      for (let k = 0; k < 2; k++) {
        const o3 = i + k * 3;
        let x = d[o3], y = d[o3 + 1], z = d[o3 + 2];
        const x1 = x * cp - z * sp, z1 = x * sp + z * cp; x = x1; z = z1; // pitch (nose up for positive)
        const x2 = x * cy - y * sy, y2 = x * sy + y * cy;
        if (k === 0) { d[o3] = x2 * s + o[0]; d[o3 + 1] = y2 * s + o[1]; d[o3 + 2] = z * s + o[2]; }
        else { d[o3] = x2; d[o3 + 1] = y2; d[o3 + 2] = z; }
      }
    }
  };
  /**
   * A grid of points (rows × cols) as smooth-shaded triangles. Normals are averaged from the faces and
   * flipped per vertex to point away from ref(i, j, p) (the surface's "inside").
   * ex(i, j, ci, cj) gives the extra floats: vertex (i, j) of cell (ci, cj).
   */
  function grid(M, P, ex, inside, wrap) {
    const R = P.length, C = P[0].length;
    const N = P.map((row) => row.map(() => [0, 0, 0]));
    const acc = (i, j, n) => { const t = N[i][j]; t[0] += n[0]; t[1] += n[1]; t[2] += n[2]; };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      const n1 = cross(sub(b, a), sub(c, a)), n2 = cross(sub(c, a), sub(d, a));
      acc(i, j, n1); acc(i + 1, j, n1); acc(i + 1, j + 1, n1);
      acc(i, j, n2); acc(i + 1, j + 1, n2); acc(i, j + 1, n2);
    }
    // a closed loop: the first and last columns are the same points
    if (wrap) for (let i = 0; i < R; i++) { const s = add(N[i][0], N[i][C - 1]); N[i][0] = s; N[i][C - 1] = s.slice(); }
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      let n = N[i][j];
      if (len(n) < 1e-9) n = sub(P[i][j], inside(i, j));
      n = norm(n);
      if (dot(n, sub(P[i][j], inside(i, j))) < 0) n = mul(n, -1);
      N[i][j] = n;
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      if (len(cross(sub(b, a), sub(c, a))) > 1e-10) M.tri(a, b, c, N[i][j], N[i + 1][j], N[i + 1][j + 1], ex(i, j, i, j), ex(i + 1, j, i, j), ex(i + 1, j + 1, i, j));
      if (len(cross(sub(c, a), sub(d, a))) > 1e-10) M.tri(a, c, d, N[i][j], N[i + 1][j + 1], N[i][j + 1], ex(i, j, i, j), ex(i + 1, j + 1, i, j), ex(i, j + 1, i, j));
    }
  }
  const sgnpow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

  /** A lofted body along x through cross-sections {x, w, ht, hb, zc, y}: superellipse rings. */
  function loft(M, st, segs, sq, ex, caps) {
    const e = 2 / (sq || 2.2);
    const P = st.map((s) => {
      const row = [];
      for (let j = 0; j <= segs; j++) {
        const th = (j / segs) * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th);
        row.push([s[0], (s[5] || 0) + s[1] * sgnpow(sn, e), s[4] + (cs > 0 ? s[2] : s[3]) * sgnpow(cs, e)]);
      }
      return row;
    });
    grid(M, P, (i, j, ci, cj) => ex(ci, cj, P[i][j]), (i) => [st[i][0] + (i === 0 ? -0.01 : i === st.length - 1 ? 0.01 : 0), st[i][5] || 0, st[i][4]], true);
    // flat caps on open ends
    if (caps) [0, st.length - 1].forEach((i, k) => {
      if (!caps[k] || st[i][1] < 0.02) return;
      const ring = P[i], c = [st[i][0], st[i][5] || 0, st[i][4]], n = [k === 0 ? 1 : -1, 0, 0];
      for (let j = 0; j < segs; j++) M.tri(c, ring[j], ring[j + 1], n, n, n, caps[k]);
    });
    return P;
  }

  /** An ellipsoid (or its upper half). */
  function ellipsoid(M, c, rx, ry, rz, rows, segs, ex, half) {
    const P = [];
    for (let i = 0; i <= rows; i++) {
      const lat = (i / rows) * (half ? Math.PI / 2 : Math.PI), row = [];
      for (let j = 0; j <= segs; j++) {
        const lon = (j / segs) * Math.PI * 2;
        row.push([c[0] + rx * Math.sin(lat) * Math.cos(lon), c[1] + ry * Math.sin(lat) * Math.sin(lon), c[2] + rz * Math.cos(lat)]);
      }
      P.push(row);
    }
    grid(M, P, (i, j, ci, cj) => ex(ci, cj, P[i][j]), () => c, true);
  }

  /** A cylinder or cone between two points. */
  function cyl(M, a, b, ra, rb, segs, ex, capA, capB) {
    const ax = norm(sub(b, a));
    const t0 = Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const u = norm(cross(ax, t0)), v = cross(ax, u);
    const ring = (c, r) => { const row = []; for (let j = 0; j <= segs; j++) { const t = (j / segs) * Math.PI * 2; row.push(add(c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r)))); } return row; };
    const P = [ring(a, ra), ring(b, rb)];
    grid(M, P, (i, j) => ex(i, j), (i) => (i === 0 ? a : b), true);
    // a wrap-around grid with only two rows has true side normals; caps are flat
    if (capA && ra > 0.001) { const n = mul(ax, -1); for (let j = 0; j < segs; j++) M.tri(a, P[0][j + 1], P[0][j], n, n, n, capA); }
    if (capB && rb > 0.001) { for (let j = 0; j < segs; j++) M.tri(b, P[1][j], P[1][j + 1], ax, ax, ax, capB); }
  }

  /** A flat-shaded box, optionally sheared so its top is narrower (taper 0…1). */
  function box(M, c, hx, hy, hz, ex, taper) {
    const t = taper || 0, X = [-1, 1], P = (sx, sy, sz) => [c[0] + sx * hx * (sz > 0 ? 1 - t : 1), c[1] + sy * hy * (sz > 0 ? 1 - t : 1), c[2] + sz * hz];
    const f = (a, b, cc, d) => M.poly([a, b, cc, d], ex, sub(mul(add(add(a, b), add(cc, d)), 0.25), c));
    f(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1));
    f(P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1));
    X.forEach((s) => { f(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1)); f(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1)); });
  }

  /* ---------- Airfoil surfaces ---------- */
  const naca = (c, t) => 5 * t * (0.2969 * Math.sqrt(Math.max(0, c)) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c);
  /**
   * A wing-like surface. o: le (root leading edge), dir (span direction), back (chord direction),
   * up (thickness direction), span, cr/ct (root/tip chord), sweep (LE moves aft by this at the tip),
   * t (thickness ratio), camber, round (elliptical tip), stations, m (chord points per side),
   * hinge (chord fraction that must be a vertex), ex(s, c, top, p) → [mat, part].
   */
  function wing(M, o) {
    const S = o.stations || 6, m = o.m || 7, back = o.back || [-1, 0, 0], up = o.up || [0, 0, 1];
    const geo = (s) => {
      let ch = lerp(o.cr, o.ct, s), shift = o.sweep * s;
      if (o.round && s > 0.68) { const k = Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.68) / 0.32, 2))); shift += ch * (1 - k) * 0.32; ch *= 0.18 + 0.82 * k; }
      return { le: add(add(o.le, mul(o.dir, o.span * s)), mul(back, shift)), ch };
    };
    const mean = (s, c) => { const g = geo(s); return add(add(g.le, mul(back, g.ch * c)), mul(up, (o.camber || 0) * g.ch * 4 * c * (1 - c) * 0.02)); };
    const point = (s, c, top) => { const g = geo(s); return add(mean(s, c), mul(up, (top ? 1 : -1) * naca(c, o.t) * g.ch)); };
    // chord stations around the airfoil: trailing edge (top) → leading edge → trailing edge (bottom)
    const cs = [];
    for (let j = 0; j <= m; j++) cs.push(0.5 * (1 + Math.cos(Math.PI * (j / m))));
    if (o.hinge != null) { let bi = 0; cs.forEach((c, i) => { if (Math.abs(c - o.hinge) < Math.abs(cs[bi] - o.hinge)) bi = i; }); cs[bi] = o.hinge; }
    const loop = cs.map((c) => ({ c, top: true })).concat(cs.slice().reverse().slice(1).map((c) => ({ c, top: false })));
    const ss = [];
    for (let i = 0; i <= S; i++) ss.push(o.round ? Math.sin((i / S) * Math.PI / 2) : i / S);
    const P = ss.map((s) => loop.map((q) => point(s, q.c, q.top)));
    grid(M, P, (i, j, ci, cj) => {
      const a = o.ex(ss[ci] * 0.5 + ss[Math.min(ci + 1, S)] * 0.5, loop[cj].c, loop[cj].top, P[i][j]);
      const b = o.ex(ss[i], loop[j].c, loop[j].top, P[i][j]);
      return [a[0], b[1]];
    }, (i, j) => {
      const q = loop[j], mm = mean(ss[i], q.c);
      if (q.c < 0.02) return sub(mm, mul(back, -0.05)); // leading edge: inside is aft
      if (q.c > 0.98) return add(mm, mul(back, -0.05));
      return mm;
    }, true);
    // close the tip
    const tip = P[S], ctr = mean(1, 0.4), n = o.dir;
    const exT = o.ex(1, 0.5, true, ctr);
    for (let j = 0; j < tip.length - 1; j++) M.tri(ctr, tip[j], tip[j + 1], n, n, n, exT);
    return {
      /** The hinge line at chord fraction h between span fractions s0 and s1. */
      hinge: (h, s0, s1) => { const a = mean(s0, h), b = mean(s1, h); return { p: a, axis: norm(sub(b, a)) }; },
      at: (s, c, top) => point(s, c, top), mean, geo,
    };
  }

  /* ---------- Aircraft ----------
     Materials: 0 paint, 1 glass, 2 dark metal, 3 accent (spinner, blade tips), 4 nav red, 5 nav green,
     6 white light, 7 tyre, 8–8.9 propeller disc (fraction = radius), 9 jet nozzle glow, 10 ordnance,
     11 pilot helmet, 12 exhaust soot, 13 intake (very dark).
     Parts: 0 static, 1 left aileron, 2 right aileron, 3 left elevator, 8 right elevator, 4 rudder,
     9 second rudder, 5 propeller (left), 7 propeller (right), 6 landing gear, 10+i ordnance i. */
  const DESIGNS = {
    prop: { // Kestrel K-2: low-wing single-engine fighter with a bubble canopy
      fus: [[4.55, 0.5, 0.5, 0.5, 0], [4.3, 0.58, 0.58, 0.56, 0], [3.6, 0.62, 0.64, 0.62, 0.02], [2.4, 0.62, 0.69, 0.66, 0.05], [1.2, 0.58, 0.67, 0.68, 0.05], [0, 0.52, 0.61, 0.66, 0.04], [-1.2, 0.44, 0.52, 0.56, 0.06], [-2.6, 0.32, 0.42, 0.42, 0.1], [-3.8, 0.2, 0.32, 0.26, 0.16], [-4.8, 0.1, 0.22, 0.12, 0.22], [-5.2, 0.02, 0.06, 0.03, 0.24]],
      nose: { kind: "prop", x: 4.55, r: 0.32, len: 0.75, blades: 3, R: 1.6, cowlCap: true },
      wing: { le: [1.5, 0.45, -0.38], span: 5.5, cr: 2.4, ct: 1.0, sweep: 0.55, dih: 6, t: 0.15, round: true },
      tail: { le: [-3.7, 0.1, 0.18], span: 1.95, cr: 1.15, ct: 0.6, sweep: 0.25, t: 0.11, round: true },
      fin: { le: [-3.5, 0, 0.3], span: 1.55, cr: 1.35, ct: 0.6, sweep: 0.65, t: 0.1, round: true },
      canopy: { c: [0.15, 0, 0.5], rx: 1.25, ry: 0.36, rz: 0.52, bars: [0.95, 0.05, -0.75] },
      scoop: { c: [-0.4, 0, -0.6], rx: 1.05, ry: 0.32, rz: 0.22 },
      stacks: { x0: 3.55, x1: 2.75, y: 0.6, z: 0.12 },
      guns: [[1.9], [2.35]], gunWing: true, ord: { kind: "rocket", y: [2.3, 2.95] },
      gear: { main: { x: 1.42, y: 1.5, r: 0.36, drop: 1.25 }, tail: { x: -4.6, r: 0.15 } },
      round: { wing: 0.74, side: -2.3, fin: [-4.25, 1.0, 0.34] },
    },
    light: { // Swiftlet S-4: a small mid-wing racer-like dogfighter
      fus: [[3.45, 0.38, 0.38, 0.38, 0], [3.25, 0.44, 0.44, 0.42, 0], [2.6, 0.47, 0.5, 0.47, 0.02], [1.6, 0.47, 0.53, 0.5, 0.04], [0.6, 0.44, 0.5, 0.5, 0.04], [-0.4, 0.38, 0.46, 0.46, 0.05], [-1.6, 0.28, 0.36, 0.34, 0.08], [-2.7, 0.16, 0.25, 0.2, 0.12], [-3.6, 0.07, 0.16, 0.08, 0.16], [-3.9, 0.02, 0.04, 0.02, 0.17]],
      nose: { kind: "prop", x: 3.45, r: 0.27, len: 0.85, blades: 2, R: 1.2, cowlCap: true },
      wing: { le: [1.0, 0.35, -0.1], span: 4.1, cr: 1.75, ct: 0.85, sweep: 0.25, dih: 4, t: 0.13, round: true },
      tail: { le: [-2.85, 0.08, 0.12], span: 1.45, cr: 0.85, ct: 0.45, sweep: 0.2, t: 0.1, round: true },
      fin: { le: [-2.75, 0, 0.2], span: 1.2, cr: 1.0, ct: 0.45, sweep: 0.5, t: 0.1, round: true },
      canopy: { c: [-0.05, 0, 0.42], rx: 0.95, ry: 0.3, rz: 0.43, bars: [0.72, -0.1, -0.7] },
      guns: [[0.17, 0.36]], gunNose: { x0: 2.7, x1: 3.35 }, ord: { kind: "none" },
      gear: { main: { x: 0.95, y: 1.05, r: 0.28, drop: 0.95 }, tail: { x: -3.5, r: 0.12 } },
      round: { wing: 0.72, side: -1.75, fin: [-3.25, 0.78, 0.26] },
    },
    heavy: { // Halberd H-7: twin-engine ground attacker with a glazed nose and twin fins
      fus: [[7.0, 0.04, 0.05, 0.05, 0.05], [6.6, 0.52, 0.55, 0.52, 0.05], [5.6, 0.82, 0.88, 0.84, 0], [4, 0.95, 1.05, 0.95, 0], [1.5, 0.95, 1.05, 0.95, 0], [-1, 0.85, 0.95, 0.85, 0.05], [-3.5, 0.6, 0.72, 0.6, 0.16], [-5.5, 0.35, 0.47, 0.35, 0.3], [-6.8, 0.12, 0.22, 0.12, 0.4], [-7.1, 0.02, 0.05, 0.03, 0.42]],
      nose: { kind: "glazed", c: [6.25, 0, 0.05], rx: 0.95, ry: 0.6, rz: 0.62 },
      twin: { y: 3.0, z: 0.25, st: [[3.7, 0.4, 0.42, 0.42], [3.45, 0.55, 0.57, 0.57], [2.6, 0.62, 0.64, 0.66], [0.8, 0.58, 0.58, 0.62], [-0.7, 0.42, 0.42, 0.44], [-1.9, 0.08, 0.1, 0.1]], r: 0.34, len: 0.7, blades: 3, R: 1.75 },
      wing: { le: [2.4, 0.85, 0.15], span: 8.8, cr: 3.4, ct: 1.4, sweep: 0.8, dih: 5, t: 0.16, round: true },
      tail: { le: [-5.6, 0.2, 0.45], span: 3.0, cr: 1.6, ct: 1.0, sweep: 0.3, t: 0.11, round: false },
      fins: { y: 3.18, le: [-5.85, 0, 0.42], span: 1.9, cr: 1.5, ct: 0.9, sweep: 0.4, t: 0.1, round: true },
      canopy: { c: [3.7, 0, 0.82], rx: 1.55, ry: 0.62, rz: 0.52, bars: [4.6, 3.6, 2.8] },
      guns: [[0.3, -0.4]], gunNose: { x0: 5.6, x1: 6.75 }, ord: { kind: "bomb", pos: [[0.4, -1.12], [-0.4, -1.12], [1.7, -0.02], [-1.7, -0.02], [4.4, 0.12], [-4.4, 0.12]] },
      gear: { main: { x: 2.2, y: 3.0, r: 0.48, drop: 1.6, fromZ: -0.25 }, tail: { x: -6.5, r: 0.18 } },
      round: { wing: 0.78, side: -3.1, fin: [-6.5, 1.25, 0.42], twinFin: true },
    },
    fast: { // Vantor V-9: a long-nosed interceptor with a big belly radiator and square tips
      fus: [[5.75, 0.44, 0.44, 0.44, 0], [5.5, 0.5, 0.52, 0.5, 0], [4.4, 0.56, 0.62, 0.6, 0.02], [2.6, 0.58, 0.68, 0.66, 0.05], [1, 0.56, 0.67, 0.67, 0.05], [-0.6, 0.48, 0.6, 0.62, 0.05], [-2, 0.38, 0.48, 0.5, 0.08], [-3.4, 0.25, 0.36, 0.34, 0.14], [-4.7, 0.12, 0.25, 0.16, 0.2], [-5.5, 0.02, 0.06, 0.03, 0.22]],
      nose: { kind: "prop", x: 5.75, r: 0.33, len: 0.95, blades: 4, R: 1.6, cowlCap: true },
      wing: { le: [1.0, 0.42, -0.42], span: 5.3, cr: 2.3, ct: 1.05, sweep: 0.35, dih: 5.5, t: 0.13, round: false },
      tail: { le: [-4.1, 0.1, 0.15], span: 2.0, cr: 1.15, ct: 0.6, sweep: 0.3, t: 0.1, round: false },
      fin: { le: [-3.9, 0, 0.3], span: 1.75, cr: 1.5, ct: 0.65, sweep: 0.6, t: 0.1, round: false },
      canopy: { c: [-0.55, 0, 0.52], rx: 1.15, ry: 0.34, rz: 0.52, bars: [0.3, -0.6, -1.4] },
      scoop: { c: [-0.7, 0, -0.66], rx: 1.55, ry: 0.42, rz: 0.34, intake: true },
      stacks: { x0: 4.9, x1: 3.6, y: 0.57, z: 0.18 },
      guns: [[1.8], [2.25]], gunWing: true, ord: { kind: "rocket", y: [2.45] },
      gear: { main: { x: 0.92, y: 1.55, r: 0.36, drop: 1.3 }, tail: { x: -5.0, r: 0.15 } },
      round: { wing: 0.74, side: -2.6, fin: [-4.75, 1.05, 0.36] },
    },
    jet: { // Aurora X-1: a swept-wing jet with side intakes and an all-moving tailplane
      fus: [[6.4, 0.01, 0.01, 0.01, 0], [5.6, 0.2, 0.22, 0.19, 0], [4.4, 0.4, 0.44, 0.38, 0.02], [3, 0.53, 0.6, 0.53, 0.05], [1.5, 0.63, 0.6, 0.6, 0.05], [0, 0.66, 0.58, 0.6, 0.05], [-2, 0.6, 0.53, 0.56, 0.05], [-4, 0.53, 0.48, 0.48, 0.06], [-5.6, 0.45, 0.44, 0.44, 0.06], [-6.2, 0.4, 0.4, 0.4, 0.06]],
      nose: { kind: "jet", x: -6.2, r: 0.36 },
      intakes: { y: 0.6, st: [[2.4, 0.24, 0.3, 0.3, -0.05], [1.8, 0.3, 0.36, 0.36, -0.05], [-0.4, 0.28, 0.34, 0.34, -0.03], [-1.8, 0.05, 0.1, 0.1, 0]] },
      wing: { le: [1.6, 0.6, -0.05], span: 4.6, cr: 3.6, ct: 1.1, sweep: 3.3, dih: -2, t: 0.09, round: false },
      tail: { le: [-4.0, 0.45, 0.05], span: 2.0, cr: 1.7, ct: 0.6, sweep: 1.5, t: 0.08, round: false, allMoving: true },
      fin: { le: [-3.3, 0, 0.45], span: 2.1, cr: 2.3, ct: 0.8, sweep: 2.0, t: 0.08, round: false },
      canopy: { c: [2.95, 0, 0.55], rx: 1.35, ry: 0.36, rz: 0.46, bars: [3.9, 2.4, 9] },
      guns: [[0.42, 0]], gunNose: { x0: 4.1, x1: 4.75 }, ord: { kind: "rocket", y: [1.7, 2.3, 2.9] },
      gear: { main: { x: -0.6, y: 1.35, r: 0.36, drop: 1.25 }, nose: { x: 4.3, r: 0.25, drop: 1.22 } },
      round: { wing: 0.6, side: -3.2, fin: [-5.3, 1.25, 0.38] },
    },
  };

  function buildAircraft(shape) {
    const D = DESIGNS[shape] || DESIGNS.prop;
    const M = new Mesh(2), G = new Mesh(2), Disc = new Mesh(2);
    const hinges = {}, lights = [], guns = [], props = [], tips = [], exhaust = [];
    const E = (mat, part) => [mat, part || 0];
    const paint = () => E(0, 0);
    const deg = (d) => (d * Math.PI) / 180;

    // fuselage
    loft(M, D.fus, 18, 2.3, () => paint(), D.nose.kind === "jet" ? [null, E(2)] : [E(13), null]);
    // nose: propeller, glazing or jet nozzle
    const addProp = (hub, r, ln, blades, R, part) => {
      cyl(M, hub, add(hub, [ln * 0.55, 0, 0]), r, r * 0.62, 14, () => E(3, part), E(3, part), null);
      ellipsoid(M, add(hub, [ln * 0.55, 0, 0]), ln * 0.45, r * 0.62, r * 0.62, 4, 14, () => E(3, part), false);
      const hx = hub[0] + ln * 0.3;
      for (let k = 0; k < blades; k++) {
        const phi = (k / blades) * Math.PI * 2 + 0.3, rad = [0, Math.cos(phi), Math.sin(phi)], tan = [0, -Math.sin(phi), Math.cos(phi)], pitch = 0.5;
        const back = norm(add(mul(tan, Math.cos(pitch)), [-Math.sin(pitch), 0, 0]));
        wing(M, { le: add([hx, hub[1], hub[2]], add(mul(rad, r * 0.75), mul(back, -0.13))), dir: rad, back, up: norm(cross(rad, back)), span: R - r * 0.75, cr: 0.3 * (R / 1.6), ct: 0.17 * (R / 1.6), sweep: 0.05, t: 0.12, round: true, stations: 4, m: 3,
          ex: (s) => E(s > 0.86 ? 3 : 2, part) });
      }
      // the spinning disc, drawn see-through
      const c = [hx + 0.02, hub[1], hub[2]], n = [1, 0, 0], segs = 28;
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2;
        const p0 = add(c, [0, Math.cos(a0) * R, Math.sin(a0) * R]), p1 = add(c, [0, Math.cos(a1) * R, Math.sin(a1) * R]);
        Disc.tri(c, p0, p1, n, n, n, [8, 0], [8.9, 0], [8.9, 0]);
      }
      hinges[part] = { p: c, axis: [1, 0, 0] };
      props.push({ c, R, part });
    };
    if (D.nose.kind === "prop") addProp([D.nose.x - 0.02, 0, 0], D.nose.r, D.nose.len, D.nose.blades, D.nose.R, 5);
    if (D.nose.kind === "glazed") ellipsoid(G, D.nose.c, D.nose.rx, D.nose.ry, D.nose.rz, 6, 16, () => E(1), false);
    if (D.nose.kind === "jet") {
      const x = D.nose.x;
      cyl(M, [x + 0.05, 0, 0.06], [x - 0.35, 0, 0.06], D.nose.r * 1.05, D.nose.r * 0.92, 16, () => E(2), null, null);
      cyl(M, [x - 0.2, 0, 0.06], [x + 0.3, 0, 0.06], D.nose.r * 0.78, D.nose.r * 0.55, 16, () => E(9), null, E(9));
      exhaust.push([x - 0.3, 0, 0.06]);
    }
    // side intakes (jet)
    if (D.intakes) [-1, 1].forEach((sd) => loft(M, D.intakes.st.map((s) => [s[0], s[1], s[2], s[3], s[4], sd * D.intakes.y]), 12, 2.6, () => paint(), [E(13), null]));
    // engine nacelles and twin props (heavy)
    if (D.twin) [-1, 1].forEach((sd) => {
      const T = D.twin, y = sd * T.y;
      loft(M, T.st.map((s) => [s[0], s[1], s[2], s[3], T.z, y]), 14, 2.2, () => paint(), [E(13), null]);
      addProp([T.st[0][0] - 0.02, y, T.z], T.r, T.len, T.blades, T.R, sd < 0 ? 5 : 7);
      exhaust.push([T.st[T.st.length - 1][0] + 0.3, y, T.z]);
    });
    // exhaust stacks
    if (D.stacks) [-1, 1].forEach((sd) => {
      const s = D.stacks, n = 3;
      for (let k = 0; k < n; k++) { const x = lerp(s.x0, s.x1, k / (n - 1)); box(M, [x, sd * s.y, s.z], 0.14, 0.07, 0.07, E(12)); }
      exhaust.push([s.x1 - 0.3, sd * (s.y + 0.05), s.z]);
    });

    // wings, with ailerons
    const W = D.wing, dh = deg(W.dih);
    const wings = [-1, 1].map((sd) => wing(M, {
      le: [W.le[0], sd * W.le[1], W.le[2]], dir: [0, sd * Math.cos(dh), Math.sin(dh)], span: W.span, cr: W.cr, ct: W.ct, sweep: W.sweep, t: W.t, camber: 1, round: W.round, stations: 7, m: 8, hinge: 0.74,
      ex: (s, c) => E(0, s > 0.52 && s < 0.93 && c > 0.73 ? (sd < 0 ? 1 : 2) : 0),
    }));
    wings.forEach((w, k) => {
      const h = w.hinge(0.74, 0.52, 0.93);
      hinges[k === 0 ? 1 : 2] = h;
      const tip = w.at(W.round ? 0.985 : 1, 0.3, true), sd = k === 0 ? -1 : 1;
      lights.push({ p: add(tip, [0, sd * 0.04, -0.02]), c: sd < 0 ? "red" : "green" });
      box(M, add(tip, [0, sd * 0.02, -0.02]), 0.09, 0.05, 0.05, E(sd < 0 ? 4 : 5));
      tips.push(w.at(1, 0.8, true));
    });

    // tailplane (elevators) and fin(s) (rudder)
    const T = D.tail;
    const tails = [-1, 1].map((sd) => wing(M, {
      le: [T.le[0], sd * T.le[1], T.le[2]], dir: [0, sd, 0], span: T.span, cr: T.cr, ct: T.ct, sweep: T.sweep, t: T.t, round: T.round, stations: 4, m: 6, hinge: T.allMoving ? null : 0.66,
      ex: (s, c) => E(0, T.allMoving || c > 0.65 ? (sd < 0 ? 3 : 8) : 0),
    }));
    tails.forEach((w, k) => {
      const h = T.allMoving ? { p: w.mean(0, 0.35), axis: [0, k === 0 ? -1 : 1, 0] } : w.hinge(0.66, 0, 0.7);
      hinges[k === 0 ? 3 : 8] = h;
    });
    const finAt = (F, y, part) => {
      const f = wing(M, { le: [F.le[0], y, F.le[2]], dir: [0, 0, 1], up: [0, 1, 0], span: F.span, cr: F.cr, ct: F.ct, sweep: F.sweep, t: F.t, round: F.round, stations: 5, m: 6, hinge: 0.66,
        ex: (s, c) => E(0, c > 0.65 && s < 0.97 ? part : 0) });
      hinges[part] = f.hinge(0.66, 0.02, 0.95);
      const top = f.at(F.round ? 0.97 : 1, 0.95, true);
      return { f, top };
    };
    if (D.fin) {
      const r = finAt(D.fin, 0, 4);
      const tl = add(D.fus[D.fus.length - 1].slice(0, 1).concat([0, D.fus[D.fus.length - 1][4]]), [0.02, 0, 0]);
      lights.push({ p: tl, c: "white" });
      box(M, tl, 0.06, 0.05, 0.05, E(6));
      void r;
    }
    if (D.fins) [-1, 1].forEach((sd) => { finAt(D.fins, sd * D.fins.y, sd < 0 ? 4 : 9); });
    if (D.fins) { const tl = [D.fus[D.fus.length - 1][0] + 0.02, 0, D.fus[D.fus.length - 1][4]]; lights.push({ p: tl, c: "white" }); box(M, tl, 0.06, 0.05, 0.05, E(6)); }

    // canopy glass, frame positions and the pilot
    const C = D.canopy;
    ellipsoid(G, C.c, C.rx, C.ry, C.rz, 6, 18, () => E(1), true);
    ellipsoid(M, [C.c[0] - C.rx * 0.12, 0, C.c[2] + C.rz * 0.48], 0.17, 0.15, 0.18, 4, 8, () => E(11), false);
    box(M, [C.c[0] - C.rx * 0.38, 0, C.c[2] + C.rz * 0.3], 0.06, 0.16, 0.2, E(2));
    // belly radiator
    if (D.scoop) { const s = D.scoop; ellipsoid(M, s.c, s.rx, s.ry, s.rz, 5, 14, () => paint(), false); if (s.intake) ellipsoid(M, [s.c[0] + s.rx * 0.82, 0, s.c[2] - s.rz * 0.15], 0.06, s.ry * 0.8, s.rz * 0.6, 3, 10, () => E(13), false); }

    // guns
    if (D.gunWing) D.guns.forEach(([y]) => [-1, 1].forEach((sd) => {
      const w = wings[sd < 0 ? 0 : 1], s = (y - W.le[1]) / W.span, p = w.mean(s, 0.08);
      cyl(M, add(p, [-0.1, 0, 0]), add(p, [0.55, 0, 0]), 0.05, 0.045, 6, () => E(2), null, E(13));
      guns.push(add(p, [0.6, 0, 0]));
    }));
    if (D.gunNose) D.guns.forEach(([y, z]) => [-1, 1].forEach((sd) => {
      cyl(M, [D.gunNose.x0, sd * y, z], [D.gunNose.x1, sd * y, z], 0.055, 0.05, 6, () => E(2), null, E(13));
      guns.push([D.gunNose.x1 + 0.05, sd * y, z]);
    }));

    // ordnance (hidden one by one as it is used)
    let oi = 0;
    if (D.ord.kind === "rocket") D.ord.y.forEach((y) => [-1, 1].forEach((sd) => {
      const w = wings[sd < 0 ? 0 : 1], s = (y - W.le[1]) / W.span, p = w.at(s, 0.35, false), z = p[2] - 0.2, x = p[0] + 0.4;
      const part = 10 + oi++;
      box(M, [x - 0.25, sd * y, p[2] - 0.06], 0.45, 0.03, 0.06, E(2, part));
      cyl(M, [x - 0.95, sd * y, z], [x + 0.35, sd * y, z], 0.075, 0.075, 8, () => E(10, part), E(2, part), null);
      cyl(M, [x + 0.35, sd * y, z], [x + 0.62, sd * y, z], 0.075, 0.005, 8, () => E(3, part), null, null);
      [0, 1].forEach((k) => box(M, [x - 0.85, sd * y, z], 0.1, k ? 0.16 : 0.01, k ? 0.01 : 0.16, E(10, part)));
    }));
    if (D.ord.kind === "bomb") D.ord.pos.forEach(([y, z]) => {
      const part = 10 + oi++, x = 1.4;
      ellipsoid(M, [x, y, z - 0.25], 0.75, 0.21, 0.21, 4, 10, () => E(10, part), false);
      [0, 1].forEach((k) => box(M, [x - 0.75, y, z - 0.25], 0.14, k ? 0.24 : 0.012, k ? 0.012 : 0.24, E(10, part)));
      box(M, [x, y, z - 0.02], 0.2, 0.04, 0.05, E(2, part));
    });

    // landing gear (shown in the hangar only)
    const g = D.gear, gp = 6;
    [-1, 1].forEach((sd) => {
      const m = g.main, top = [m.x - 0.05, sd * m.y, m.fromZ != null ? m.fromZ : W.le[2] + 0.02], bot = [m.x + 0.08, sd * (m.y + 0.06), (m.fromZ != null ? m.fromZ : W.le[2]) - m.drop];
      cyl(M, top, bot, 0.065, 0.055, 6, () => E(2, gp), null, null);
      cyl(M, add(bot, [0, -sd * 0.12, 0]), add(bot, [0, sd * 0.12, 0]), m.r, m.r, 16, () => E(7, gp), E(7, gp), E(7, gp));
      cyl(M, add(bot, [0, -sd * 0.13, 0]), add(bot, [0, sd * 0.13, 0]), m.r * 0.45, m.r * 0.45, 10, () => E(2, gp), E(2, gp), E(2, gp));
      box(M, [m.x - 0.05, sd * (m.y + 0.18), bot[2] + m.drop * 0.55], 0.35, 0.02, m.drop * 0.4, E(0, gp));
    });
    let stance;
    const mainBottom = [g.main.x + 0.08, (g.main.fromZ != null ? g.main.fromZ : W.le[2]) - g.main.drop - g.main.r];
    if (g.tail) {
      const f = D.fus.reduce((b, s) => (Math.abs(s[0] - g.tail.x) < Math.abs(b[0] - g.tail.x) ? s : b));
      const zb = f[4] - f[3], c = [g.tail.x, 0, zb - g.tail.r * 1.6];
      cyl(M, [g.tail.x + 0.15, 0, zb + 0.05], c, 0.04, 0.035, 5, () => E(2, gp), null, null);
      cyl(M, add(c, [0, -0.06, 0]), add(c, [0, 0.06, 0]), g.tail.r, g.tail.r, 10, () => E(7, gp), E(7, gp), E(7, gp));
      const tb = [g.tail.x, c[2] - g.tail.r];
      stance = { pitch: Math.atan2(tb[1] - mainBottom[1], mainBottom[0] - tb[0]), ground: 0 };
    } else {
      const n = g.nose, top = [n.x, 0, D.fus.reduce((b, s) => (Math.abs(s[0] - n.x) < Math.abs(b[0] - n.x) ? s : b))[4] - 0.2], c = [n.x + 0.05, 0, top[2] - n.drop];
      cyl(M, top, c, 0.06, 0.05, 6, () => E(2, gp), null, null);
      cyl(M, add(c, [0, -0.1, 0]), add(c, [0, 0.1, 0]), n.r, n.r, 12, () => E(7, gp), E(7, gp), E(7, gp));
      const nb = [c[0], c[2] - n.r];
      stance = { pitch: Math.atan2(nb[1] - mainBottom[1], nb[0] - mainBottom[0]) * -1, ground: 0 };
    }
    // the height of the origin above the floor when the aircraft sits on its wheels
    {
      const p = stance.pitch, mx = mainBottom[0], mz = mainBottom[1];
      stance.ground = -(mx * Math.sin(p) + mz * Math.cos(p));
    }
    hinges[gp] = { p: [0, 0, 0], axis: [1, 0, 0] };

    // markings: wing roundel (x, |y|, radius) on both surfaces, fuselage side roundel (x, z, r), fin emblem (x, z, r)
    const RW = D.round, ws = RW.wing, wp = wings[1].mean(ws, 0.42), wc = wings[1].geo(ws).ch;
    const side = D.fus.reduce((b, s) => (Math.abs(s[0] - RW.side) < Math.abs(b[0] - RW.side) ? s : b));
    const marks = { wing: [wp[0], Math.abs(wp[1]), wc * 0.3], side: [RW.side, side[4] + 0.02, Math.min(side[2], side[3]) * 0.62], fin: RW.fin, twinFin: !!RW.twinFin, finY: D.fins ? D.fins.y : 0 };

    const glassStart = M.n;
    M.d = M.d.concat(G.d); M.n += G.n;
    const discStart = M.n;
    M.d = M.d.concat(Disc.d); M.n += Disc.n;
    const length = D.fus[0][0] - D.fus[D.fus.length - 1][0] + (D.nose.len || 0);
    return {
      shape, data: new Float32Array(M.d), count: M.n, opaqueCount: glassStart, glassStart, glassCount: discStart - glassStart, discStart, discCount: M.n - discStart,
      hinges, lights, guns, props, tips, exhaust, marks, stance, ordSlots: oi, length, span: W.span * 2 + W.le[1] * 2, bars: C.bars,
    };
  }
  const AC_CACHE = {};
  const aircraft = (shape) => AC_CACHE[shape] || (AC_CACHE[shape] = buildAircraft(shape));

  /* ---------- Lit meshes: units, trees, buildings, airfield structures ---------- */
  // aux kinds: 0 plain, 1 team colour (vertex colour × team), 2 building wall (windows), 3 foliage (sway), 4 flag cloth, 5 glow/emissive
  const L = (col, kind, bz) => [col[0], col[1], col[2], kind || 0, bz || 0, 0, 0];
  const C = {
    white: lin("#ffffff"), dark: lin("#2a2c2a"), track: lin("#1f201e"), metal: lin("#4a4d50"), canvas: lin("#8a8466"), glass: lin("#25313b"),
    light: lin("#d9d6cb"), red: lin("#b8322c"), sand: lin("#9c8c64"), tyre: lin("#1b1b1b"), olive: lin("#5b6142"),
  };
  function wheel(M, x, y, z, r, w) { cyl(M, [x, y - w, z], [x, y + w, z], r, r, 8, () => L(C.tyre), L(C.tyre), L(C.tyre)); }
  function buildUnit(cls) {
    const M = new Mesh(7), T = L(C.white, 1);
    if (cls === "armor") {
      box(M, [0, 0, 0.95], 3.0, 1.55, 0.5, T, 0.08);
      box(M, [3.1, 0, 0.8], 0.45, 1.45, 0.32, T, 0.2);
      [-1, 1].forEach((s) => { box(M, [0, s * 1.6, 0.55], 3.35, 0.42, 0.52, L(C.track)); box(M, [0, s * 1.6, 1.12], 3.1, 0.5, 0.06, T); });
      box(M, [-0.4, 0, 1.8], 1.5, 1.15, 0.38, T, 0.12);
      cyl(M, [-0.9, 0.5, 2.15], [-0.9, 0.5, 2.45], 0.38, 0.34, 8, () => T, null, T);
      cyl(M, [1.05, 0, 1.82], [5.2, 0, 1.88], 0.13, 0.12, 8, () => L(C.metal), null, L(C.dark));
      cyl(M, [4.7, 0, 1.87], [5.35, 0, 1.88], 0.2, 0.2, 8, () => L(C.metal), L(C.metal), L(C.dark));
      box(M, [-2.2, 0, 1.6], 0.6, 1.0, 0.25, L(C.canvas));
    } else if (cls === "transport" || cls === "support") {
      box(M, [2.5, 0, 1.45], 0.9, 1.15, 0.85, T, 0.08);
      box(M, [3.25, 0, 1.65], 0.12, 1.0, 0.4, L(C.glass));
      box(M, [2.9, 0, 0.85], 0.7, 1.12, 0.22, T);
      box(M, [-1.1, 0, 0.95], 2.6, 1.22, 0.22, T);
      if (cls === "transport") {
        const st = [-3.6, -2.4, -1.2, 0, 1.3].map((x) => [x, 1.18, 1.12, 0.01, 1.15]);
        loft(M, st, 12, 2.6, () => L(C.canvas), [L(C.canvas), L(C.canvas)]);
      } else {
        box(M, [-1.1, 0, 2.0], 2.5, 1.18, 0.85, L(C.light));
        [-1, 1].forEach((s) => { box(M, [-1.1, s * 1.2, 2.05], 0.55, 0.02, 0.16, L(C.red)); box(M, [-1.1, s * 1.2, 2.05], 0.16, 0.02, 0.55, L(C.red)); });
        box(M, [-1.1, 0, 2.87], 0.6, 0.18, 0.02, L(C.red)); box(M, [-1.1, 0, 2.87], 0.18, 0.6, 0.02, L(C.red));
      }
      [2.6, -0.6, -2.5].forEach((x) => [-1, 1].forEach((s) => wheel(M, x, s * 1.1, 0.52, 0.52, 0.18)));
    } else if (cls === "recon") {
      box(M, [0, 0, 0.85], 1.9, 0.9, 0.32, T, 0.06);
      box(M, [1.2, 0, 1.2], 0.6, 0.85, 0.1, T);
      box(M, [0.35, 0, 1.5], 0.04, 0.85, 0.32, L(C.glass));
      box(M, [-0.9, 0, 1.6], 0.12, 0.12, 0.45, L(C.metal));
      cyl(M, [-0.9, 0, 2.0], [-0.1, 0, 2.05], 0.06, 0.05, 5, () => L(C.dark), null, null);
      cyl(M, [-1.5, 0.6, 1.1], [-1.5, 0.6, 3.6], 0.025, 0.015, 4, () => L(C.metal), null, null);
      box(M, [-1.2, 0, 1.25], 0.6, 0.7, 0.1, L(C.canvas));
      [1.25, -1.25].forEach((x) => [-1, 1].forEach((s) => wheel(M, x, s * 0.92, 0.45, 0.45, 0.17)));
    } else if (cls === "defense") {
      cyl(M, [0, 0, 0], [0, 0, 0.55], 2.3, 2.2, 10, () => L(C.dark), null, L(C.dark));
      for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; box(M, [2.9, 0, 0.4], 0.32, 0.55, 0.38, L(C.sand)); M.place(M.n - 36, [0, 0, 0], a, 1, 0); }
      cyl(M, [0, 0, 0.55], [0, 0, 1.3], 1.25, 1.05, 10, () => T, null, T);
      box(M, [0.7, 0, 1.7], 0.9, 0.85, 0.45, T, 0.1);
      [-0.32, 0.32].forEach((y) => cyl(M, [0.8, y, 1.75], [3.4, y, 4.3], 0.12, 0.1, 6, () => L(C.metal), null, L(C.dark)));
      box(M, [1.5, 0, 2.2], 0.08, 1.15, 0.6, T);
    }
    return { data: new Float32Array(M.d), count: M.n };
  }
  const UNIT_CACHE = {};
  const unit = (cls) => UNIT_CACHE[cls] || (UNIT_CACHE[cls] = buildUnit(cls));

  /** A flag mast with a cloth that waves in the shader (kind 4, coloured by the owner). */
  function buildFlag() {
    const M = new Mesh(7);
    cyl(M, [0, 0, 0], [0, 0, 9], 0.09, 0.06, 6, () => L(C.light), null, null);
    ellipsoid(M, [0, 0, 9.05], 0.14, 0.14, 0.14, 3, 6, () => L(C.light), false);
    const W = 3.2, H = 2, cols = 8;
    const P = [];
    for (let i = 0; i <= 2; i++) { const row = []; for (let j = 0; j <= cols; j++) row.push([0.1 + (j / cols) * W, 0, 8.8 - (i / 2) * H]); P.push(row); }
    // two-sided cloth: each side its own normals
    [1, -1].forEach((sd) => {
      for (let i = 0; i < 2; i++) for (let j = 0; j < cols; j++) {
        const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1], n = [0, sd, 0];
        const e = (p) => [1, 1, 1, 4, (p[0] - 0.1) / W, 0, 0];
        M.tri(a, b, c, n, n, n, e(a), e(b), e(c)); M.tri(a, c, d, n, n, n, e(a), e(c), e(d));
      }
    });
    return { data: new Float32Array(M.d), count: M.n };
  }
  let FLAG = null;
  const flag = () => FLAG || (FLAG = buildFlag());

  /** Two tree templates in local coordinates (cells): a conifer and a broadleaf. */
  function treeTemplates() {
    const out = [];
    { // conifer
      const M = new Mesh(7), g1 = lin("#2f4a2a"), g2 = lin("#3c5a32");
      cyl(M, [0, 0, 0], [0, 0, 0.5], 0.09, 0.08, 5, () => L(lin("#4a3a28"), 3), null, null);
      cyl(M, [0, 0, 0.35], [0, 0, 1.75], 0.82, 0.02, 7, () => L(g1, 3), L(g1, 3), null);
      cyl(M, [0, 0, 1.15], [0, 0, 2.6], 0.6, 0.0, 7, () => L(g2, 3), null, null);
      out.push(M);
    }
    { // broadleaf
      const M = new Mesh(7), g = lin("#46652f");
      cyl(M, [0, 0, 0], [0, 0, 0.9], 0.11, 0.09, 5, () => L(lin("#56432d"), 3), null, null);
      ellipsoid(M, [0, 0, 1.55], 0.95, 0.95, 0.85, 3, 7, () => L(g, 3), false);
      out.push(M);
    }
    return out.map((m) => ({ data: new Float32Array(m.d), count: m.n }));
  }
  let TREES = null;
  const trees = () => TREES || (TREES = treeTemplates());

  /** Buildings of a town as one mesh (world coordinates). */
  function buildTowns(towns) {
    const M = new Mesh(7);
    const walls = ["#d8d2c4", "#cbbfa6", "#e3dccd", "#b9b3a8", "#d6c3a3", "#c9cdd0"].map(lin);
    const roofs = ["#8f3f2c", "#6d4a3a", "#555a5e", "#7a3a2a", "#4d5258"].map(lin);
    const sheds = ["#8e9499", "#a39a88", "#7f8a86", "#9c8f7c"].map(lin), brick = lin("#7d4a3a");
    towns.forEach((t) => {
      const ind = t.kind === "industry";
      const wc = ind ? sheds[Math.floor(t.hue * sheds.length) % sheds.length] : walls[Math.floor(t.hue * walls.length) % walls.length], rc = roofs[Math.floor(t.hue * 97) % roofs.length];
      const from = M.n, z0 = -0.4, hw = t.w / 2, hl = t.l / 2, H = t.hgt;
      // walls as four quads (kind 2: windows), a floor-less box
      const P = (x, y, z) => [x, y, z];
      const q = (a, b, c, d, n) => { M.tri(a, b, c, n, n, n, L(wc, 2, z0)); M.tri(a, c, d, n, n, n, L(wc, 2, z0)); };
      if (ind) {
        // works sheds: plain walls (no window rows), a sawtooth hint on the roof, sometimes a tall chimney
        const qp = (a, b, c, d, n) => { M.tri(a, b, c, n, n, n, L(wc)); M.tri(a, c, d, n, n, n, L(wc)); };
        qp(P(-hl, -hw, z0), P(hl, -hw, z0), P(hl, -hw, H), P(-hl, -hw, H), [0, -1, 0]);
        qp(P(hl, hw, z0), P(-hl, hw, z0), P(-hl, hw, H), P(hl, hw, H), [0, 1, 0]);
        qp(P(-hl, hw, z0), P(-hl, -hw, z0), P(-hl, -hw, H), P(-hl, hw, H), [-1, 0, 0]);
        qp(P(hl, -hw, z0), P(hl, hw, z0), P(hl, hw, H), P(hl, -hw, H), [1, 0, 0]);
        M.poly([P(-hl, -hw, H), P(hl, -hw, H), P(hl, hw, H), P(-hl, hw, H)], L(lin("#5e6366")), [0, 0, 1]);
        for (let k = 0; k < 3; k++) { const x0 = -hl + (k + 0.15) * (2 * hl / 3), x1 = x0 + 0.7 * (2 * hl / 3); M.poly([P(x0, -hw * 0.9, H), P(x1, -hw * 0.9, H + 0.9), P(x1, hw * 0.9, H + 0.9), P(x0, hw * 0.9, H)], L(lin("#6f7578")), [-0.6, 0, 0.8]); }
        if (t.chimney) box(M, [hl * 0.55, hw * 0.4, H + t.chimney / 2], 0.45, 0.45, t.chimney / 2, L(brick));
        M.place(from, [t.x, t.y, t.z], t.ang, 1, 0);
        return;
      }
      q(P(-hl, -hw, z0), P(hl, -hw, z0), P(hl, -hw, H), P(-hl, -hw, H), [0, -1, 0]);
      q(P(hl, hw, z0), P(-hl, hw, z0), P(-hl, hw, H), P(hl, hw, H), [0, 1, 0]);
      q(P(-hl, hw, z0), P(-hl, -hw, z0), P(-hl, -hw, H), P(-hl, hw, H), [-1, 0, 0]);
      q(P(hl, -hw, z0), P(hl, hw, z0), P(hl, hw, H), P(hl, -hw, H), [1, 0, 0]);
      if (t.roof) {
        const rh = Math.min(hw, hl) * 0.8, ov = 0.25;
        // gable along x
        M.poly([P(-hl - ov, -hw - ov, H - 0.1), P(hl + ov, -hw - ov, H - 0.1), P(hl + ov, 0, H + rh), P(-hl - ov, 0, H + rh)], L(rc), [0, -1, 1]);
        M.poly([P(hl + ov, hw + ov, H - 0.1), P(-hl - ov, hw + ov, H - 0.1), P(-hl - ov, 0, H + rh), P(hl + ov, 0, H + rh)], L(rc), [0, 1, 1]);
        M.poly([P(-hl, -hw, H), P(-hl, hw, H), P(-hl, 0, H + rh)], L(wc), [-1, 0, 0]);
        M.poly([P(hl, hw, H), P(hl, -hw, H), P(hl, 0, H + rh)], L(wc), [1, 0, 0]);
      } else {
        M.poly([P(-hl, -hw, H), P(hl, -hw, H), P(hl, hw, H), P(-hl, hw, H)], L(lin("#6a6c6c")), [0, 0, 1]);
        box(M, [-hl * 0.3, hw * 0.2, H + 0.25], 0.5, 0.4, 0.25, L(lin("#8c8e8e")));
        box(M, [hl * 0.4, -hw * 0.3, H + 0.15], 0.3, 0.3, 0.15, L(lin("#7c7e7e")));
      }
      M.place(from, [t.x, t.y, t.z], t.ang, 1, 0);
      // aux carries the base height for the window pattern
      for (let i = from; i < M.n; i++) M.d[i * 13 + 10] = t.z + z0;
    });
    return { data: new Float32Array(M.d), count: M.n };
  }

  /** Hangars, a control tower and fuel tanks beside each runway (world coordinates). */
  function buildAirfields(fields) {
    const M = new Mesh(7), parked = [];
    const steel = lin("#8d9399"), steelD = lin("#5c6268"), door = lin("#33383d"), tower = lin("#d9d6cc"), tank = lin("#c9ccc8"), redw = lin("#b5362e");
    Object.keys(fields).forEach((team) => {
      const f = fields[team], ca = Math.cos(f.ang), sa = Math.sin(f.ang), z = f.level;
      const at = (along, across) => [f.x + along * ca - across * sa, f.y + along * sa + across * ca, z];
      // hangars: arched roofs facing the runway
      for (let k = 0; k < 3; k++) {
        const along = -f.len * 0.22 + k * 9.5, across = f.wid * 2.6, from = M.n;
        const R = 3.2, Ln = 7.5, st = [];
        for (let i = 0; i <= 1; i++) st.push([-Ln / 2 + i * Ln, R, R * 0.95, 0.01, 0]);
        loft(M, st, 14, 2.05, () => L(k === 1 ? steelD : steel), null);
        // door face (toward the runway) and back wall
        M.poly([[-Ln / 2, -R, 0], [-Ln / 2, R, 0], [-Ln / 2, R * 0.6, R * 0.7], [-Ln / 2, 0, R * 0.95], [-Ln / 2, -R * 0.6, R * 0.7]], L(door), [-1, 0, 0]);
        M.poly([[Ln / 2, R, 0], [Ln / 2, -R, 0], [Ln / 2, -R * 0.6, R * 0.7], [Ln / 2, 0, R * 0.95], [Ln / 2, R * 0.6, R * 0.7]], L(steelD), [1, 0, 0]);
        M.place(from, at(along, across), f.ang - Math.PI / 2 + Math.PI, 1, 0);
        parked.push({ team: f.team || team, x: at(along, across - 6.2)[0], y: at(along, across - 6.2)[1], z, yaw: f.ang - Math.PI / 2 });
      }
      // control tower
      {
        const from = M.n;
        box(M, [0, 0, 2.2], 1.1, 1.1, 2.2, L(tower, 2, 0));
        box(M, [0, 0, 4.9], 1.5, 1.5, 0.5, L(lin("#1f2d38")));
        box(M, [0, 0, 5.5], 1.7, 1.7, 0.1, L(lin("#5e6266")));
        cyl(M, [0.8, 0.8, 5.6], [0.8, 0.8, 7.3], 0.04, 0.03, 4, () => L(steel), null, null);
        box(M, [0, 0, 0.6], 2.2, 1.6, 0.6, L(tower, 2, 0));
        M.place(from, at(f.len * 0.18, f.wid * 2.4), f.ang, 1, 0);
      }
      // fuel tanks and a red-and-white checkered water tower
      for (let k = 0; k < 2; k++) {
        const from = M.n;
        cyl(M, [0, 0, 0], [0, 0, 1.6], 1.25, 1.25, 12, () => L(tank), null, L(tank));
        M.place(from, at(-f.len * 0.36 + k * 3, f.wid * 3.1), 0, 1, 0);
      }
      {
        const from = M.n;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => cyl(M, [x * 0.8, y * 0.8, 0], [x * 0.5, y * 0.5, 4], 0.07, 0.06, 4, () => L(steelD), null, null));
        cyl(M, [0, 0, 4], [0, 0, 5.4], 1.1, 1.1, 10, () => L(redw), L(redw), L(lin("#e8e6e0")));
        M.place(from, at(f.len * 0.32, f.wid * 3.0), 0, 1, 0);
      }
    });
    // window rows on the tower count from the field's level
    const lvl = fields.blue ? fields.blue.level : 0;
    for (let i = 0; i < M.n; i++) M.d[i * 13 + 10] = lvl;
    return { data: new Float32Array(M.d), count: M.n, parked };
  }

  AGC.Models = { aircraft, unit, flag, trees, buildTowns, buildAirfields, DESIGNS, lin, _wing: wing, _Mesh: Mesh };
  if (typeof module !== "undefined" && module.exports) module.exports = AGC.Models;
})(typeof window !== "undefined" ? window : globalThis);
