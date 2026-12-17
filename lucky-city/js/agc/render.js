/* Lucky City · Air & Ground Command · render.js
   Drawing, kept light enough for an ordinary Chromebook:
   - the terrain is a "voxel space" heightmap renderer drawn into a small buffer (256–480 pixels
     wide, by graphics setting) and scaled up to the screen, rotated for the camera's bank;
   - aircraft are tiny flat-shaded 3D models (a few dozen triangles each);
   - clouds, ground units, markers and effects are 2D sprites projected into the same view;
   - the HUD (reticle, lead marker, radar, attitude, damage) and the tactical map are plain 2D canvas.
   No libraries, no images to download. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});

  const QUALITY = {
    low: { w: 240, dist: 420, dz0: 0.7, grow: 1.017, clouds: 18, dpr: 1, fx: 0.5 },
    medium: { w: 340, dist: 640, dz0: 0.5, grow: 1.012, clouds: 30, dpr: 1, fx: 1 },
    high: { w: 460, dist: 900, dz0: 0.4, grow: 1.009, clouds: 40, dpr: 1.5, fx: 1 },
  };
  const SKIES = {
    day: { top: [58, 112, 186], hor: [178, 208, 232], fog: [176, 204, 228], sun: [255, 250, 225] },
    dusk: { top: [52, 54, 104], hor: [244, 168, 120], fog: [214, 160, 138], sun: [255, 196, 140] },
    morning: { top: [86, 136, 200], hor: [230, 220, 200], fog: [214, 214, 206], sun: [255, 240, 200] },
  };
  const TEAM = { blue: "#5ab0ff", red: "#ff5a5a" };
  const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);

  /* ---------- Aircraft models (body frame: x forward, y right, z up) ---------- */
  function buildMesh(shape) {
    const T = [];
    const tri = (a, b, c, k) => T.push([a, b, c, k]);
    const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
    const P = {
      prop: { L: 4.2, w: 0.42, span: 5.6, chord: 1.1, sweep: 0.1, wx: 0.3, tail: 1.8, fin: 0.9 },
      light: { L: 3.4, w: 0.34, span: 4.4, chord: 0.95, sweep: 0.05, wx: 0.4, tail: 1.4, fin: 0.7 },
      heavy: { L: 5.4, w: 0.55, span: 8, chord: 1.4, sweep: 0.05, wx: 0.2, tail: 2.4, fin: 1.2 },
      fast: { L: 4.8, w: 0.4, span: 5, chord: 1, sweep: 0.35, wx: 0.2, tail: 1.8, fin: 1 },
      jet: { L: 5.4, w: 0.42, span: 4.8, chord: 2, sweep: 1.1, wx: -0.2, tail: 1.9, fin: 1.3 },
    }[shape] || {};
    const L = P.L, w = P.w, n = L * 0.5, t = -L * 0.5;
    // fuselage: a stretched octahedron-like body
    const nose = [n + (shape === "jet" ? 0.8 : 0), 0, 0], tail = [t, 0, w * 0.4];
    const top = [0.4, 0, w], bot = [0.4, 0, -w], l = [0.4, -w, 0], r = [0.4, w, 0];
    tri(nose, top, r, 0); tri(nose, l, top, 0); tri(nose, r, bot, 1); tri(nose, bot, l, 1);
    tri(tail, r, top, 0); tri(tail, top, l, 0); tri(tail, bot, r, 1); tri(tail, l, bot, 1);
    // canopy
    tri([0.9, 0, w * 0.9], [0.1, -w * 0.55, w * 0.75], [0.1, w * 0.55, w * 0.75], 3);
    tri([0.1, -w * 0.55, w * 0.75], [-0.6, 0, w * 0.85], [0.1, w * 0.55, w * 0.75], 3);
    // wings
    const s = P.span / 2, c = P.chord, sw = P.sweep, x0 = P.wx;
    quad([x0 + c * 0.5, 0, 0], [x0 + c * 0.5 - sw * s, s, 0.12], [x0 - c * 0.2 - sw * s, s, 0.12], [x0 - c * 0.5, 0, 0], 0);
    quad([x0 + c * 0.5, 0, 0], [x0 - c * 0.5, 0, 0], [x0 - c * 0.2 - sw * s, -s, 0.12], [x0 + c * 0.5 - sw * s, -s, 0.12], 0);
    // wingtip stripes (accent colour)
    quad([x0 + c * 0.5 - sw * s * 0.85, s * 0.85, 0.11], [x0 + c * 0.5 - sw * s, s, 0.121], [x0 - c * 0.2 - sw * s, s, 0.121], [x0 - c * 0.25 - sw * s * 0.85, s * 0.85, 0.11], 2);
    quad([x0 + c * 0.5 - sw * s * 0.85, -s * 0.85, 0.11], [x0 - c * 0.25 - sw * s * 0.85, -s * 0.85, 0.11], [x0 - c * 0.2 - sw * s, -s, 0.121], [x0 + c * 0.5 - sw * s, -s, 0.121], 2);
    // tailplane and fin
    const ts = P.tail / 2, tx = t + 0.2;
    quad([tx + 0.6, 0, w * 0.3], [tx + 0.3 - sw * 0.3, ts, w * 0.35], [tx - 0.1 - sw * 0.3, ts, w * 0.35], [tx - 0.1, 0, w * 0.3], 1);
    quad([tx + 0.6, 0, w * 0.3], [tx - 0.1, 0, w * 0.3], [tx - 0.1 - sw * 0.3, -ts, w * 0.35], [tx + 0.3 - sw * 0.3, -ts, w * 0.35], 1);
    tri([tx + 0.8, 0, w * 0.4], [tx - 0.2 - sw * 0.4, 0, w * 0.4 + P.fin], [tx - 0.2, 0, w * 0.4], 2);
    // engines for the heavy attacker
    if (shape === "heavy") [-1.6, 1.6].forEach((y) => {
      const a = [1.4, y, 0], b = [-0.9, y, 0.05];
      tri(a, [0, y - 0.3, 0.3], [0, y + 0.3, 0.3], 1); tri(a, [0, y + 0.3, -0.3], [0, y - 0.3, -0.3], 1);
      tri(b, [0, y + 0.3, 0.3], [0, y - 0.3, 0.3], 1); tri(b, [0, y - 0.3, -0.3], [0, y + 0.3, -0.3], 1);
    });
    return T;
  }
  const MESHES = {};
  const mesh = (shape) => MESHES[shape] || (MESHES[shape] = buildMesh(shape));

  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const LIGHT = (() => { const l = [0.35, -0.45, 0.82], m = Math.hypot(l[0], l[1], l[2]); return l.map((x) => x / m); })();

  /** Body axes in world space for an aircraft's attitude. */
  function axes(yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const f = [cp * cy, cp * sy, sp];
    const r0 = [-sy, cy, 0], u0 = [-sp * cy, -sp * sy, cp];
    const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr];
    const u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
    return { f, r, u };
  }

  /* ---------- Renderer ---------- */
  function create(canvas, world, opts) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const N = world.N, hr = world.hr, col = world.col;
    const sky = SKIES[world.def.time] || SKIES.day;
    const R = { canvas, ctx, world, q: null, cam: null, time: 0 };
    let Q, lw, lh, bw, bh, buf, u32, off, offCtx, ybuf, skyLUT, focal, tanF, tanB;
    const FOV = 1.15; // horizontal field of view, radians
    const fogPacked = (255 << 24) | (sky.fog[2] << 16) | (sky.fog[1] << 8) | sky.fog[0];
    const OCEAN = (255 << 24) | (122 << 16) | (66 << 8) | 22;

    // clouds: clusters of soft puffs, the same every time for this map
    let clouds = [];
    const cloudImg = typeof document !== "undefined" ? document.createElement("canvas") : null;
    if (cloudImg) {
      cloudImg.width = cloudImg.height = 64;
      const c = cloudImg.getContext("2d"), g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.5, "rgba(250,252,255,0.6)"); g.addColorStop(1, "rgba(240,246,255,0)");
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    }
    function makeClouds(n) {
      let s = world.def.seed * 31 + 7;
      const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      clouds = [];
      for (let i = 0; i < n; i++) {
        const x = rnd() * N, y = rnd() * N, z = 150 + rnd() * 130, size = 26 + rnd() * 40;
        for (let k = 0; k < 4; k++) clouds.push({ x: x + (rnd() - 0.5) * size * 1.6, y: y + (rnd() - 0.5) * size * 1.6, z: z + (rnd() - 0.5) * 12, s: size * (0.6 + rnd() * 0.6) });
      }
    }

    R.setQuality = function (name) {
      Q = QUALITY[name] || QUALITY.medium; R.q = name;
      R.resize();
      makeClouds(Q.clouds);
    };
    R.resize = function () {
      const dpr = Math.min(root.devicePixelRatio || 1, Q.dpr);
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr)), ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      // lw × lh is what fits the screen; the buffer (bw × bh) is a little bigger, so the picture can
      // be rotated for the camera's bank without showing its edges and without zooming in
      lw = Q.w; lh = Math.max(90, Math.round(lw * ch / cw));
      bw = Math.round(lw * 1.14); bh = Math.round(lh * 1.02 + lw * 0.31); // covers a camera bank up to ±0.3 rad
      off = document.createElement("canvas"); off.width = bw; off.height = bh; offCtx = off.getContext("2d");
      buf = offCtx.createImageData(bw, bh); u32 = new Uint32Array(buf.data.buffer);
      ybuf = new Int32Array(bw);
      const fov = ch > cw * 1.1 ? 0.78 : FOV; // narrower on portrait phones, so the aircraft stays a readable size
      tanF = Math.tan(fov / 2); focal = (lw / 2) / tanF; tanB = tanF * bw / lw;
      // sky colours by row offset from the horizon
      skyLUT = new Uint32Array(bh * 3);
      for (let i = 0; i < skyLUT.length; i++) {
        const d = (i - bh * 1.5) / lh; // negative above the horizon
        const t = clamp(-d * 1.6, 0, 1);
        const c = d > 0 ? sky.fog : [0, 1, 2].map((k) => sky.hor[k] + (sky.top[k] - sky.hor[k]) * Math.pow(t, 0.8));
        skyLUT[i] = (255 << 24) | ((c[2] | 0) << 16) | ((c[1] | 0) << 8) | (c[0] | 0);
      }
    };

    /** Camera: position, heading, pitch (shifts the horizon) and bank (rotates the picture). */
    R.terrain = function (cam) {
      const cx = cam.x, cy = cam.y, cz = cam.z, yaw = cam.yaw;
      const horizon = Math.round(bh / 2 + Math.tan(clamp(cam.pitch, -1.2, 1.2)) * focal);
      cam.horizon = horizon;
      // sky
      for (let y = 0; y < bh; y++) {
        const c = skyLUT[clamp(y - horizon + Math.round(bh * 1.5), 0, skyLUT.length - 1)];
        u32.fill(c, y * bw, (y + 1) * bw);
      }
      ybuf.fill(bh);
      const fx = Math.cos(yaw), fy = Math.sin(yaw), rx = -fy, ry = fx;
      const dist = Q.dist;
      const fr = sky.fog[0], fg = sky.fog[1], fb = sky.fog[2];
      let z = 1, dz = Q.dz0;
      while (z < dist) {
        const lx = cx + fx * z - rx * z * tanB, ly = cy + fy * z - ry * z * tanB;
        const sx = (rx * z * tanB * 2) / bw, sy = (ry * z * tanB * 2) / bw;
        const inv = focal / z;
        const fogT = Math.max(0, (z / dist - 0.35) / 0.65), ft = Math.min(1, fogT * fogT * 1.2);
        const fti = Math.round(ft * 256), keep = 256 - fti;
        let px = lx, py = ly;
        for (let i = 0; i < bw; i++, px += sx, py += sy) {
          const ix = px | 0, iy = py | 0;
          let h, c;
          if (ix >= 0 && iy >= 0 && ix < N && iy < N) { const idx = iy * N + ix; h = hr[idx]; c = col[idx]; }
          else { h = 0; c = OCEAN; }
          let top = ((cz - h) * inv + horizon) | 0;
          if (top < 0) top = 0;
          const yb = ybuf[i];
          if (top < yb) {
            let out;
            if (fti >= 256) out = fogPacked;
            else if (fti <= 0) out = c;
            else {
              const r = ((c & 255) * keep + fr * fti) >> 8, g = (((c >> 8) & 255) * keep + fg * fti) >> 8, b = (((c >> 16) & 255) * keep + fb * fti) >> 8;
              out = (255 << 24) | (b << 16) | (g << 8) | r;
            }
            for (let y = top, o = top * bw + i; y < yb; y++, o += bw) u32[o] = out;
            ybuf[i] = top;
          }
        }
        z += dz; dz *= Q.grow;
      }
      offCtx.putImageData(buf, 0, 0);
    };

    /** Project a world point into the low-resolution view. Returns null behind the camera. */
    function project(cam, x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dzz = z - cam.z;
      const fx = Math.cos(cam.yaw), fy = Math.sin(cam.yaw);
      const fz = dx * fx + dy * fy;
      if (fz < 0.6) return null;
      const lat = dx * -fy + dy * fx;
      const k = focal / fz;
      return { x: bw / 2 + lat * k, y: cam.horizon - dzz * k, k, d: fz };
    }
    R.project = (x, y, z) => project(R.cam, x, y, z);
    /** Low-res view coordinates → screen coordinates (applies the bank rotation and scale). */
    function toScreen(p) {
      const cw = canvas.width, ch = canvas.height, s = R.scale, a = -R.cam.roll;
      const x = (p.x - bw / 2) * s, y = (p.y - bh / 2) * s;
      return { x: cw / 2 + x * Math.cos(a) - y * Math.sin(a), y: ch / 2 + x * Math.sin(a) + y * Math.cos(a) };
    }
    R.toScreen = toScreen;
    /** Is the line from the camera to a point blocked by the terrain? */
    function hidden(cam, x, y, z) {
      for (let i = 1; i < 8; i++) {
        const t = i / 8, px = cam.x + (x - cam.x) * t, py = cam.y + (y - cam.y) * t, pz = cam.z + (z - cam.z) * t;
        if (world.heightAt(px, py) > pz + 0.5) return true;
      }
      return false;
    }

    function drawMesh(a, colors, alpha) {
      const T = mesh(a.def.shape), ax = axes(a.yaw, a.pitch, a.roll), cam = R.cam;
      const scale = a.def.wing || 1;
      const cols = colors.map(hexRgb).concat([[150, 200, 230], [60, 60, 60]]);
      const tris = [];
      for (const t of T) {
        const pts = [], wpts = [];
        let ok = true;
        for (let k = 0; k < 3; k++) {
          const v = t[k];
          const wx = a.x + (ax.f[0] * v[0] + ax.r[0] * v[1] + ax.u[0] * v[2]) * scale * 0.55;
          const wy = a.y + (ax.f[1] * v[0] + ax.r[1] * v[1] + ax.u[1] * v[2]) * scale * 0.55;
          const wz = a.z + (ax.f[2] * v[0] + ax.r[2] * v[1] + ax.u[2] * v[2]) * scale * 0.55;
          const p = project(cam, wx, wy, wz); if (!p) { ok = false; break; }
          pts.push(p); wpts.push([wx, wy, wz]);
        }
        if (!ok) continue;
        const e1 = [wpts[1][0] - wpts[0][0], wpts[1][1] - wpts[0][1], wpts[1][2] - wpts[0][2]], e2 = [wpts[2][0] - wpts[0][0], wpts[2][1] - wpts[0][1], wpts[2][2] - wpts[0][2]];
        const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], nl = Math.hypot(nx, ny, nz) || 1;
        const lum = 0.5 + 0.55 * Math.abs((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / nl);
        const c = cols[t[3]] || cols[0];
        tris.push({ p: pts, d: (pts[0].d + pts[1].d + pts[2].d) / 3, c: "rgb(" + (c[0] * lum | 0) + "," + (c[1] * lum | 0) + "," + (c[2] * lum | 0) + ")" });
      }
      tris.sort((x, y) => y.d - x.d);
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      for (const t of tris) {
        ctx.fillStyle = t.c; ctx.strokeStyle = t.c; ctx.lineWidth = 0.6 / R.scale;
        ctx.beginPath(); ctx.moveTo(t.p[0].x, t.p[0].y); ctx.lineTo(t.p[1].x, t.p[1].y); ctx.lineTo(t.p[2].x, t.p[2].y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const FXCOL = { puff: "200,200,205", smoke: "70,70,76", flash: "255,240,190", spark: "255,230,140", blast: "232,200,150", dust: "190,170,140", flak: "60,60,66", chute: "255,255,255" };
    /** Everything in the 3D view: terrain, ground markers, units, clouds, aircraft, shots and effects. */
    R.frame = function (M, cam, opt) {
      R.cam = cam; R.time = M.t;
      R.terrain(cam);
      const cw = canvas.width, ch = canvas.height;
      R.scale = Math.max(cw / lw, ch / lh);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "rgb(" + sky.fog.join(",") + ")"; ctx.fillRect(0, 0, cw, ch);
      ctx.translate(cw / 2, ch / 2); ctx.rotate(-cam.roll); ctx.scale(R.scale, R.scale); ctx.translate(-bw / 2, -bh / 2);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0);
      // sun glow
      const sunYaw = world.def.time === "dusk" ? -2.4 : world.def.time === "morning" ? 2.2 : -0.9;
      const sp = project(cam, cam.x + Math.cos(sunYaw) * 5000, cam.y + Math.sin(sunYaw) * 5000, cam.z + 1400);
      if (sp) { const g = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, 26); g.addColorStop(0, "rgba(" + sky.sun.join(",") + ",0.95)"); g.addColorStop(0.2, "rgba(" + sky.sun.join(",") + ",0.35)"); g.addColorStop(1, "rgba(" + sky.sun.join(",") + ",0)"); ctx.fillStyle = g; ctx.fillRect(sp.x - 30, sp.y - 30, 60, 60); }

      // ground rings for points and objective areas
      const ring = (x, y, r, color, dash) => {
        ctx.strokeStyle = color; ctx.lineWidth = 1.1; ctx.setLineDash(dash ? [3, 3] : []);
        ctx.beginPath(); let started = false;
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          const p = project(cam, px, py, world.heightAt(px, py) + 1);
          if (!p) { started = false; continue; }
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke(); ctx.setLineDash([]);
      };
      M.points.forEach((p) => { const d = Math.hypot(p.x - cam.x, p.y - cam.y); if (d < Q.dist * 0.9) ring(p.x, p.y, p.r, p.owner ? TEAM[p.owner] : "rgba(255,255,255,.8)", p.contested); });
      const op = M.op && M.op.state === "active" ? M.op : null;
      if (op && op.zones) op.zones.forEach((z) => { if (!z.done) ring(z.x, z.y, z.r, "#ffd24a", true); });
      if (op && op.dest) ring(op.dest.x, op.dest.y, 14 * M.S, "#ffd24a", true);

      // sprites sorted far to near
      const items = [];
      for (const u of M.units) {
        if (!u.alive && M.t - u.deadT > 6) continue;
        if (!AGC.Sim.visibleTo(M, "blue", u) && u.alive) continue;
        const z = world.heightAt(u.x, u.y);
        const p = project(cam, u.x, u.y, z + 1); if (!p || p.d > Q.dist) continue;
        if (hidden(cam, u.x, u.y, z + 2)) continue;
        items.push({ d: p.d, draw: () => drawUnit(u, p) });
      }
      for (const c of clouds) {
        const p = project(cam, c.x, c.y, c.z); if (!p || p.d > Q.dist * 1.1) continue;
        items.push({ d: p.d, draw: () => { const s = c.s * p.k * 1.4; if (s < 1) return; ctx.globalAlpha = clamp(1.4 - p.d / Q.dist, 0, 0.9) * clamp((p.d - 6) / 30, 0, 1); ctx.drawImage(cloudImg, p.x - s, p.y - s * 0.6, s * 2, s * 1.2); ctx.globalAlpha = 1; } });
      }
      for (const a of M.aircraft) {
        if (!a.alive) continue;
        const p = project(cam, a.x, a.y, a.z); if (!p || p.d > 1400) continue;
        if (!a.isPlayer && hidden(cam, a.x, a.y, a.z)) continue;
        items.push({ d: p.d, draw: () => {
          if (p.k * a.def.wing * 2.5 < 1.2) { ctx.fillStyle = "rgba(30,30,36,.85)"; ctx.fillRect(p.x - 0.8, p.y - 0.4, 1.6, 0.8); return; }
          const colors = a.isPlayer ? AGC.paintColors(a.def.id) : a.team === "red" ? ["#7b3b36", "#4e2522", "#e9c46a"] : ["#6c7e8e", "#4b5a68", "#e8eef3"];
          drawMesh(a, colors, a.downT ? 0.85 : 1);
          if (M.t - a.hitT < 0.12) { ctx.fillStyle = "rgba(255,240,180,.85)"; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, p.k * 1.2), 0, 7); ctx.fill(); }
        } });
      }
      const fxScale = Q.fx;
      for (const e of M.fx) {
        if (fxScale < 1 && (e.kind === "smoke" || e.kind === "dust") && (e.t * 997) % 2 > 1) continue;
        const age = M.t - e.t, k = age / e.life;
        const z = e.kind === "chute" ? e.z + (e.vz || 0) * age : e.kind === "smoke" || e.kind === "puff" ? e.z + age * 1.2 : e.z;
        const p = project(cam, e.x, e.y, z); if (!p || p.d > Q.dist) continue;
        items.push({ d: p.d, draw: () => drawFx(e, p, k) });
      }
      items.sort((x, y) => y.d - x.d);
      for (const it of items) it.draw();
      // tracers
      ctx.lineCap = "round";
      for (const s of M.shots) {
        const p = project(cam, s.x, s.y, s.z); if (!p || p.d > Q.dist) continue;
        if (s.kind === "flak") { ctx.fillStyle = "rgba(255,200,120,.9)"; ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1); continue; }
        const q = project(cam, s.x - s.vx * 0.035, s.y - s.vy * 0.035, s.z - s.vz * 0.035); if (!q) continue;
        ctx.strokeStyle = s.kind === "bullet" ? (s.team === "blue" ? "rgba(255,236,150,.95)" : "rgba(255,150,120,.95)") : "rgba(240,240,240,.95)";
        ctx.lineWidth = Math.max(0.35, (s.kind === "bullet" ? 0.25 : 0.6) * p.k); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        if (s.kind !== "bullet") { ctx.fillStyle = "rgba(255,210,150,.9)"; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.6, 0.5 * p.k), 0, 7); ctx.fill(); }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // inside a cloud: a white wash
      const inCloud = clouds.reduce((m, c) => Math.max(m, 1 - Math.hypot(c.x - cam.x, c.y - cam.y, (c.z - cam.z) * 1.6) / (c.s * 0.8)), 0);
      if (inCloud > 0) { ctx.fillStyle = "rgba(240,244,250," + Math.min(0.85, inCloud * 1.3) + ")"; ctx.fillRect(0, 0, cw, ch); }
    };

    function drawUnit(u, p) {
      const s = Math.max(1.2, p.k * 2.2);
      ctx.save(); ctx.translate(p.x, p.y);
      if (!u.alive) { ctx.globalAlpha = 0.6; ctx.fillStyle = "#3a3a3a"; ctx.fillRect(-s, -s * 0.4, s * 2, s * 0.8); ctx.restore(); return; }
      const c = u.team === "blue" ? "#4f6e8c" : "#8c4f4a";
      ctx.fillStyle = c;
      if (u.cls === "armor" || u.cls === "defense") { ctx.fillRect(-s, -s * 0.5, s * 2, s * 0.8); ctx.fillStyle = "#2a2f33"; ctx.fillRect(-s * 0.4, -s * 0.9, s * 0.8, s * 0.45); ctx.fillRect(0, -s * 0.75, s * (u.cls === "defense" ? 0.6 : 1.2), s * 0.15); }
      else if (u.cls === "transport") { ctx.fillRect(-s * 1.2, -s * 0.7, s * 2.4, s); ctx.fillStyle = "#cfc4a4"; ctx.fillRect(-s * 1.1, -s * 0.65, s * 1.4, s * 0.6); }
      else { ctx.fillRect(-s * 0.8, -s * 0.45, s * 1.6, s * 0.6); }
      if (M_flash(u)) { ctx.fillStyle = "rgba(255,230,160,.8)"; ctx.fillRect(s * 0.6, -s * 0.9, s * 0.5, s * 0.4); }
      ctx.restore();
    }
    const M_flash = (u) => R.time - u.firing < 0.15;
    function drawFx(e, p, k) {
      const rgb = FXCOL[e.kind] || "255,255,255";
      if (e.kind === "chute") {
        const s = Math.max(1.5, p.k * 2.5);
        ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.fillStyle = "rgba(245,245,245,.95)"; ctx.lineWidth = 0.4;
        ctx.beginPath(); ctx.arc(p.x, p.y - s, s, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.moveTo(p.x - s, p.y - s); ctx.lineTo(p.x, p.y + s * 0.3); ctx.lineTo(p.x + s, p.y - s); ctx.stroke();
        return;
      }
      const grow = e.kind === "flash" ? 1 + k : e.kind === "blast" ? 0.6 + k * 1.8 : 0.5 + k * 1.6;
      const r = Math.max(0.6, e.size * grow * p.k * 2.2);
      const alpha = e.kind === "flash" ? (1 - k) * 0.95 : e.kind === "spark" ? 1 - k : (1 - k) * 0.7;
      ctx.fillStyle = "rgba(" + rgb + "," + alpha.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      if (e.kind === "blast") { ctx.strokeStyle = "rgba(255,255,255," + (0.6 * (1 - k)).toFixed(3) + ")"; ctx.lineWidth = Math.max(0.4, r * 0.12); ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.3, 0, 7); ctx.stroke(); }
    }

    R.setQuality(opts && opts.quality || "medium");
    return R;
  }

  /* ---------- HUD (drawn on top, unrotated) ---------- */
  function hud(R, M, ui) {
    const ctx = R.ctx, cw = R.canvas.width, ch = R.canvas.height, p = M.player, s = cw / 1000 < 0.7 ? 0.8 : 1;
    if (!p.alive || p.downT) return;
    const f = AGC.Sim.fwd(p);
    // gun reticle: where the guns converge, 60 cells ahead
    const conv = R.project(p.x + f[0] * 60, p.y + f[1] * 60, p.z + f[2] * 60);
    if (conv) {
      const c = R.toScreen(conv);
      ctx.strokeStyle = "rgba(170,255,200,.9)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 13 * s, 0, 7); ctx.moveTo(c.x - 22 * s, c.y); ctx.lineTo(c.x - 8 * s, c.y); ctx.moveTo(c.x + 8 * s, c.y); ctx.lineTo(c.x + 22 * s, c.y); ctx.moveTo(c.x, c.y + 8 * s); ctx.lineTo(c.x, c.y + 18 * s); ctx.stroke();
      ctx.fillStyle = "rgba(170,255,200,.9)"; ctx.fillRect(c.x - 1, c.y - 1, 2, 2);
      if (M.t - (M.lastHit || -9) < 0.25) { ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2; ctx.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => { ctx.moveTo(c.x + x * 9 * s, c.y + y * 9 * s); ctx.lineTo(c.x + x * 16 * s, c.y + y * 16 * s); }); ctx.stroke(); }
    }
    // aircraft markers and the lead indicator for the target nearest the reticle
    let best = null;
    M.aircraft.forEach((a) => {
      if (a === p || !a.alive || a.downT) return;
      const q = R.project(a.x, a.y, a.z);
      const d = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
      if (!q) return;
      const sc = R.toScreen(q);
      if (sc.x < -40 || sc.y < -40 || sc.x > cw + 40 || sc.y > ch + 40) return;
      const col = a.team === "red" ? "255,90,90" : "90,176,255";
      ctx.strokeStyle = "rgba(" + col + ",.95)"; ctx.fillStyle = "rgba(" + col + ",.95)"; ctx.lineWidth = 1.5;
      const m = 7 * s;
      ctx.beginPath();
      if (a.team !== p.team) { ctx.moveTo(sc.x, sc.y - m * 2.2); ctx.lineTo(sc.x - m * 0.8, sc.y - m * 3.4); ctx.lineTo(sc.x + m * 0.8, sc.y - m * 3.4); ctx.closePath(); ctx.fill(); }
      else { ctx.moveTo(sc.x, sc.y - m * 2); ctx.lineTo(sc.x - m * 0.7, sc.y - m * 2.8); ctx.lineTo(sc.x, sc.y - m * 3.6); ctx.lineTo(sc.x + m * 0.7, sc.y - m * 2.8); ctx.closePath(); ctx.stroke(); }
      ctx.font = Math.round(11 * s) + "px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText((d * 10 >= 1000 ? (d / 100).toFixed(1) + " km" : Math.round(d * 10) + " m"), sc.x, sc.y - m * 4);
      if (a.team !== p.team && conv) {
        const cs = R.toScreen(conv), off = Math.hypot(sc.x - cs.x, sc.y - cs.y);
        if (d < 160 && (!best || off < best.off)) best = { a, off, d };
      }
    });
    if (best) {
      const a = best.a, tt = best.d / (p.speed + p.def.gun.speed);
      const q = R.project(a.x + a.vx * tt, a.y + a.vy * tt, a.z + a.vz * tt);
      if (q) {
        const l = R.toScreen(q);
        ctx.strokeStyle = "rgba(255,120,120,.95)"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(l.x, l.y, 7 * s, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(l.x - 3 * s, l.y); ctx.lineTo(l.x + 3 * s, l.y); ctx.moveTo(l.x, l.y - 3 * s); ctx.lineTo(l.x, l.y + 3 * s); ctx.stroke();
        ctx.font = "600 " + Math.round(11 * s) + "px system-ui, sans-serif"; ctx.fillStyle = "rgba(255,140,140,.95)"; ctx.textAlign = "left";
        ctx.fillText(a.name + " · " + Math.round(a.hp / a.def.hp * 100) + "%", l.x + 11 * s, l.y + 4 * s);
      }
    }
    // ground units and points: small markers over the terrain
    ctx.textAlign = "center";
    M.points.forEach((pt) => {
      const q = R.project(pt.x, pt.y, R.world.heightAt(pt.x, pt.y) + 16); if (!q) return;
      const sc = R.toScreen(q); if (sc.x < 0 || sc.y < 0 || sc.x > cw || sc.y > ch) return;
      const c = pt.owner === "blue" ? "#5ab0ff" : pt.owner === "red" ? "#ff5a5a" : "#e8e8e8";
      ctx.fillStyle = "rgba(10,14,18,.65)"; ctx.strokeStyle = c; ctx.lineWidth = 1.5;
      const r = (pt.kind === "point" ? 11 : 8) * s;
      ctx.beginPath(); if (pt.kind === "point") ctx.arc(sc.x, sc.y, r, 0, 7); else ctx.rect(sc.x - r, sc.y - r, r * 2, r * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c; ctx.font = "700 " + Math.round((pt.kind === "point" ? 12 : 9) * s) + "px system-ui, sans-serif"; ctx.fillText(pt.kind === "point" ? pt.id : pt.kind === "airfield" ? "AF" : "S", sc.x, sc.y + 4 * s);
      if (pt.contested) { ctx.strokeStyle = "rgba(255,210,74,.9)"; ctx.beginPath(); ctx.arc(sc.x, sc.y, r + 3, 0, 7); ctx.stroke(); }
    });
    M.units.forEach((u) => {
      if (!u.alive || !AGC.Sim.visibleTo(M, "blue", u)) return;
      const d = Math.hypot(u.x - p.x, u.y - p.y); if (d > 260 * M.S) return;
      const q = R.project(u.x, u.y, R.world.heightAt(u.x, u.y) + 4); if (!q) return;
      const sc = R.toScreen(q); if (sc.x < 0 || sc.y < 0 || sc.x > cw || sc.y > ch) return;
      ctx.fillStyle = u.team === "blue" ? "rgba(90,176,255,.9)" : "rgba(255,90,90,.95)";
      const m = 4 * s;
      ctx.beginPath(); ctx.moveTo(sc.x, sc.y - m); ctx.lineTo(sc.x + m, sc.y); ctx.lineTo(sc.x, sc.y + m); ctx.lineTo(sc.x - m, sc.y); ctx.closePath(); ctx.fill();
    });
    // objective markers on screen
    const op = M.op && M.op.state === "active" ? M.op : null;
    const target = (x, y, label) => {
      const q = R.project(x, y, R.world.heightAt(x, y) + 30); if (!q) return;
      const sc = R.toScreen(q);
      ctx.fillStyle = "#ffd24a"; ctx.font = "700 " + Math.round(11 * s) + "px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.beginPath(); ctx.moveTo(sc.x, sc.y + 8 * s); ctx.lineTo(sc.x - 6 * s, sc.y - 2 * s); ctx.lineTo(sc.x + 6 * s, sc.y - 2 * s); ctx.closePath(); ctx.fill();
      ctx.fillText(label, sc.x, sc.y - 7 * s);
    };
    if (op && op.zones) op.zones.forEach((z, i) => { if (!z.done) target(z.x, z.y, "RECON " + (i + 1)); });
    if (op && op.dest) target(op.dest.x, op.dest.y, "DEPOT");
    if (op && op.type === "protect") { const u = M.units.find((x) => x.tag === "protect" && x.alive); if (u) target(u.x, u.y, "PROTECT"); }
    if (op && op.type === "escort") { const u = M.units.find((x) => x.tag === "escort" && x.alive); if (u) target(u.x, u.y, "CONVOY"); }
    ctx.textAlign = "left";
  }

  /** Round radar, heading-up, with a sweeping line. */
  function radar(ctx, M, x, y, r, t) {
    const p = M.player, range = 420 * M.S;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "rgba(6,20,14,.78)"; ctx.fill();
    ctx.clip();
    ctx.strokeStyle = "rgba(120,255,170,.25)"; ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach((k) => { ctx.beginPath(); ctx.arc(x, y, r * k, 0, 7); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    const sweep = (t * 1.6) % (Math.PI * 2);
    const g = ctx.createConicGradient ? ctx.createConicGradient(sweep - Math.PI / 2 - 0.9, x, y) : null;
    if (g) { g.addColorStop(0, "rgba(120,255,170,0)"); g.addColorStop(0.14, "rgba(120,255,170,.28)"); g.addColorStop(0.145, "rgba(120,255,170,0)"); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    const rot = -p.yaw - Math.PI / 2;
    const plot = (wx, wy) => { const dx = wx - p.x, dy = wy - p.y; const k = r / range; return { x: x + (dx * Math.cos(rot) - dy * Math.sin(rot)) * k, y: y + (dx * Math.sin(rot) + dy * Math.cos(rot)) * k, d: Math.hypot(dx, dy) }; };
    M.points.forEach((pt) => { const q = plot(pt.x, pt.y); ctx.fillStyle = pt.owner === "blue" ? "#5ab0ff" : pt.owner === "red" ? "#ff5a5a" : "#ddd"; ctx.font = "700 9px system-ui"; ctx.textAlign = "center"; if (q.d < range * 1.1) ctx.fillText(pt.kind === "point" ? pt.id : "s", q.x, q.y + 3); });
    const op = M.op && M.op.state === "active" ? M.op : null;
    if (op && op.zones) op.zones.forEach((z) => { if (z.done) return; const q = plot(z.x, z.y); ctx.strokeStyle = "#ffd24a"; ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, 7); ctx.stroke(); });
    M.units.forEach((u) => { if (!u.alive || !AGC.Sim.visibleTo(M, "blue", u)) return; const q = plot(u.x, u.y); if (q.d > range) return; ctx.fillStyle = u.team === "blue" ? "rgba(90,176,255,.85)" : "rgba(255,110,110,.95)"; ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); });
    M.aircraft.forEach((a) => { if (a === p || !a.alive || a.downT) return; const q = plot(a.x, a.y); if (q.d > range) return; ctx.fillStyle = a.team === "blue" ? "#8fd0ff" : "#ff6b6b"; ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, 7); ctx.fill(); });
    ctx.restore();
    ctx.fillStyle = "#b6ffd0"; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x - 4, y + 4); ctx.lineTo(x + 4, y + 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(120,255,170,.6)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    const dirs = ["N", "E", "S", "W"];
    ctx.font = "700 10px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(182,255,208,.9)";
    dirs.forEach((dname, i) => { const ang = -Math.PI / 2 + i * Math.PI / 2; const wx = p.x + Math.cos(ang) * 1000, wy = p.y + Math.sin(ang) * 1000; const q = plot(wx, wy); const dx = q.x - x, dy = q.y - y, l = Math.hypot(dx, dy) || 1; ctx.fillText(dname, x + dx / l * (r - 9), y + dy / l * (r - 9) + 4); });
    ctx.textAlign = "left";
  }

  /** Aircraft status: a top-down silhouette coloured by damage. */
  function damageCard(ctx, M, x, y, w) {
    const p = M.player, z = p.zones, k = w / 100;
    const shade = (v) => (v < 0.5 ? "rgba(140,230,170,.9)" : v < 1.5 ? "rgba(255,210,90,.95)" : "rgba(255,100,90,.95)");
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = shade(z.wingL); ctx.beginPath(); ctx.moveTo(48 * k, 34 * k); ctx.lineTo(6 * k, 46 * k); ctx.lineTo(6 * k, 54 * k); ctx.lineTo(48 * k, 50 * k); ctx.fill();
    ctx.fillStyle = shade(z.wingR); ctx.beginPath(); ctx.moveTo(52 * k, 34 * k); ctx.lineTo(94 * k, 46 * k); ctx.lineTo(94 * k, 54 * k); ctx.lineTo(52 * k, 50 * k); ctx.fill();
    ctx.fillStyle = shade(z.engine); ctx.fillRect(44 * k, 8 * k, 12 * k, 30 * k);
    ctx.fillStyle = shade(Math.max(z.engine, z.tail) * 0.5); ctx.fillRect(45 * k, 38 * k, 10 * k, 34 * k);
    ctx.fillStyle = shade(z.tail); ctx.beginPath(); ctx.moveTo(50 * k, 70 * k); ctx.lineTo(32 * k, 84 * k); ctx.lineTo(68 * k, 84 * k); ctx.fill();
    ctx.restore();
  }

  /* ---------- Tactical map ---------- */
  const UNIT_GLYPH = { recon: "R", armor: "A", transport: "T", support: "+", defense: "D" };
  function tactical(ctx, M, box, sel, t, hover) {
    const w = M.world, k = box.s / w.N;
    if (!w._miniCanvas && typeof document !== "undefined") {
      const c = document.createElement("canvas"); c.width = c.height = w.miniSize;
      const cc = c.getContext("2d"), img = cc.createImageData(w.miniSize, w.miniSize); img.data.set(w.mini); cc.putImageData(img, 0, 0);
      w._miniCanvas = c;
    }
    const X = (x) => box.x + x * k, Y = (y) => box.y + y * k;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(w._miniCanvas, box.x, box.y, box.s, box.s);
    ctx.fillStyle = "rgba(6,14,22,.28)"; ctx.fillRect(box.x, box.y, box.s, box.s);
    // grid
    ctx.strokeStyle = "rgba(160,220,255,.12)"; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(box.x + box.s * i / 8, box.y); ctx.lineTo(box.x + box.s * i / 8, box.y + box.s); ctx.moveTo(box.x, box.y + box.s * i / 8); ctx.lineTo(box.x + box.s, box.y + box.s * i / 8); ctx.stroke(); }
    ctx.font = "600 10px system-ui"; ctx.fillStyle = "rgba(180,220,255,.5)";
    for (let i = 0; i < 8; i++) { ctx.fillText(String.fromCharCode(65 + i), box.x + box.s * (i + 0.5) / 8 - 3, box.y + 11); ctx.fillText(String(i + 1), box.x + 3, box.y + box.s * (i + 0.5) / 8 + 3); }
    // bases and airfields
    ["blue", "red"].forEach((team) => {
      const b = w.bases[team], f = w.fields[team];
      ctx.strokeStyle = TEAM[team]; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(X(f.x - Math.cos(f.ang) * f.len / 2), Y(f.y - Math.sin(f.ang) * f.len / 2)); ctx.lineTo(X(f.x + Math.cos(f.ang) * f.len / 2), Y(f.y + Math.sin(f.ang) * f.len / 2)); ctx.stroke();
      ctx.fillStyle = TEAM[team]; ctx.fillRect(X(b.x) - 7, Y(b.y) - 7, 14, 14);
      ctx.fillStyle = "#0b1118"; ctx.font = "800 9px system-ui"; ctx.textAlign = "center"; ctx.fillText("HQ", X(b.x), Y(b.y) + 3);
    });
    // points
    M.points.forEach((p) => {
      const r = Math.max(7, p.r * k);
      const c = p.owner ? TEAM[p.owner] : "#e6e6e6";
      ctx.fillStyle = "rgba(10,16,24,.6)"; ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); if (p.kind === "supply") ctx.rect(X(p.x) - r * 0.8, Y(p.y) - r * 0.8, r * 1.6, r * 1.6); else ctx.arc(X(p.x), Y(p.y), r, 0, 7); ctx.fill(); ctx.stroke();
      // capture progress ring
      if (p.prog) { ctx.strokeStyle = p.prog > 0 ? TEAM.blue : TEAM.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r + 4, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.prog) / 100 * Math.PI * 2); ctx.stroke(); }
      if (p.contested) { ctx.strokeStyle = "rgba(255,210,74," + (0.5 + 0.5 * Math.sin(t * 8)) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r + 8, 0, 7); ctx.stroke(); }
      if (hover && hover.point === p.id) { ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r + 11, 0, 7); ctx.stroke(); }
      ctx.fillStyle = c; ctx.font = "800 " + (p.kind === "point" ? 12 : 9) + "px system-ui"; ctx.textAlign = "center";
      ctx.fillText(p.kind === "point" ? p.id : p.kind === "airfield" ? "AF" : "S" + p.id.slice(1), X(p.x), Y(p.y) + 4);
    });
    // objective areas
    const op = M.op && M.op.state === "active" ? M.op : null;
    ctx.setLineDash([5, 4]); ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = 2;
    if (op && op.zones) op.zones.forEach((z) => { if (!z.done) { ctx.beginPath(); ctx.arc(X(z.x), Y(z.y), z.r * k, 0, 7); ctx.stroke(); } });
    if (op && op.dest) { ctx.beginPath(); ctx.arc(X(op.dest.x), Y(op.dest.y), 14 * M.S * k + 6, 0, 7); ctx.stroke(); }
    ctx.setLineDash([]);
    // orders: dashed lines to where selected units are heading
    M.units.forEach((u) => {
      if (!u.alive || u.team !== "blue" || !sel.has(u.id) || !u.path.length) return;
      ctx.strokeStyle = "rgba(160,215,255,.6)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(X(u.x), Y(u.y)); u.path.forEach((q) => ctx.lineTo(X(q.x), Y(q.y))); ctx.stroke(); ctx.setLineDash([]);
    });
    // units
    M.units.forEach((u) => {
      if (!u.alive) { if (M.t - u.deadT < 6) { ctx.strokeStyle = "rgba(200,200,200,.5)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(u.x) - 4, Y(u.y) - 4); ctx.lineTo(X(u.x) + 4, Y(u.y) + 4); ctx.moveTo(X(u.x) + 4, Y(u.y) - 4); ctx.lineTo(X(u.x) - 4, Y(u.y) + 4); ctx.stroke(); } return; }
      if (!AGC.Sim.visibleTo(M, "blue", u)) return;
      const x = X(u.x), y = Y(u.y), r = 8;
      ctx.fillStyle = u.team === "blue" ? "#1d4f80" : "#7d2424"; ctx.strokeStyle = sel.has(u.id) ? "#ffd24a" : u.team === "blue" ? "#8fd0ff" : "#ff9090"; ctx.lineWidth = sel.has(u.id) ? 2.5 : 1.5;
      ctx.beginPath();
      if (u.cls === "recon") { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
      else if (u.cls === "defense") { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r, y + r * 0.8); ctx.closePath(); }
      else ctx.rect(x - r, y - r * 0.75, r * 2, r * 1.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 9px system-ui"; ctx.textAlign = "center"; ctx.fillText(UNIT_GLYPH[u.cls] || "?", x, y + 3);
      // health bar
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x - r, y + r + 2, r * 2, 3);
      ctx.fillStyle = u.hp / u.maxHp > 0.5 ? "#4be38a" : u.hp / u.maxHp > 0.25 ? "#ffd24a" : "#ff5a5a"; ctx.fillRect(x - r, y + r + 2, r * 2 * u.hp / u.maxHp, 3);
      if (R_time(t) - u.firing < 0.3 || M.t - u.firing < 0.3) { ctx.strokeStyle = "rgba(255,220,140,.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke(); }
      if (u.tag === "escort" || u.tag === "protect") { ctx.fillStyle = "#ffd24a"; ctx.beginPath(); ctx.moveTo(x, y - r - 9); ctx.lineTo(x - 4, y - r - 3); ctx.lineTo(x + 4, y - r - 3); ctx.closePath(); ctx.fill(); }
    });
    // aircraft
    M.aircraft.forEach((a) => {
      if (!a.alive || a.downT) return;
      const x = X(a.x), y = Y(a.y);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a.yaw);
      ctx.fillStyle = a.isPlayer ? "#ffd24a" : a.team === "blue" ? "#8fd0ff" : "#ff6b6b";
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (a.isPlayer) { ctx.strokeStyle = "rgba(255,210,74,.6)"; ctx.beginPath(); ctx.arc(x, y, 12 + Math.sin(t * 4) * 2, 0, 7); ctx.stroke(); }
    });
    // radar sweep across the map
    const sx = box.x + ((t * 0.12) % 1) * box.s;
    const g = ctx.createLinearGradient(sx - 40, 0, sx, 0); g.addColorStop(0, "rgba(120,255,190,0)"); g.addColorStop(1, "rgba(120,255,190,.12)");
    ctx.fillStyle = g; ctx.fillRect(sx - 40, box.y, 40, box.s);
    ctx.strokeStyle = "rgba(140,210,255,.45)"; ctx.lineWidth = 1.5; ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.s - 1, box.s - 1);
    ctx.restore();
  }
  const R_time = (t) => t;

  /** A rotating aircraft for the hangar. */
  function preview(canvas, def, colors, angle) {
    const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const T = mesh(def.shape), ax = axes(angle, 0.18 * Math.sin(angle * 0.7), 0.25 * Math.sin(angle * 0.9));
    const cam = { d: 12 };
    const cols = colors.map(hexRgb).concat([[150, 200, 230]]);
    const k = Math.min(w, h) * 0.13 / (def.wing || 1) * (def.shape === "heavy" ? 0.85 : 1);
    const tris = T.map((t) => {
      const pts = t.slice(0, 3).map((v) => {
        const x = ax.f[0] * v[0] + ax.r[0] * v[1] + ax.u[0] * v[2], y = ax.f[1] * v[0] + ax.r[1] * v[1] + ax.u[1] * v[2], z = ax.f[2] * v[0] + ax.r[2] * v[1] + ax.u[2] * v[2];
        // look from slightly above, in front-left
        const vx = x * 0.8 + y * 0.6, vy = -x * 0.6 + y * 0.8; const depth = vy * 0.9 + z * -0.4 + cam.d;
        return { x: w / 2 + vx * k * (cam.d / depth) * 1.2, y: h / 2 - (z * 0.9 + vy * 0.35) * k * (cam.d / depth) * 1.2, d: depth, w: [x, y, z] };
      });
      const e1 = [0, 1, 2].map((i) => pts[1].w[i] - pts[0].w[i]), e2 = [0, 1, 2].map((i) => pts[2].w[i] - pts[0].w[i]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(n[0], n[1], n[2]) || 1;
      const lum = 0.5 + 0.55 * Math.abs((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / nl);
      const c = cols[t[3]] || cols[0];
      return { pts, d: (pts[0].d + pts[1].d + pts[2].d) / 3, c: "rgb(" + (c[0] * lum | 0) + "," + (c[1] * lum | 0) + "," + (c[2] * lum | 0) + ")" };
    }).sort((a, b) => b.d - a.d);
    // shadow
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.8, w * 0.28, h * 0.05, 0, 0, 7); ctx.fill();
    tris.forEach((t) => { ctx.fillStyle = t.c; ctx.strokeStyle = t.c; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(t.pts[0].x, t.pts[0].y); ctx.lineTo(t.pts[1].x, t.pts[1].y); ctx.lineTo(t.pts[2].x, t.pts[2].y); ctx.closePath(); ctx.fill(); ctx.stroke(); });
  }

  /** Static map preview for briefing and map cards (top-down picture, points and bases). */
  function mapPreview(canvas, world, t) {
    const ctx = canvas.getContext("2d");
    const s = Math.min(canvas.width, canvas.height);
    const fake = { world, N: world.N, S: world.N / 1024, t: t || 0, points: world.points.map((p) => ({ id: p.id, kind: "point", x: p.x, y: p.y, r: 20, owner: null, prog: 0 })).concat(world.supply.map((p) => ({ id: p.id, kind: "supply", x: p.x, y: p.y, r: 15, owner: null, prog: 0 }))), units: [], aircraft: [], op: null };
    tactical(ctx, fake, { x: (canvas.width - s) / 2, y: (canvas.height - s) / 2, s }, new Set(), t || 0);
  }

  AGC.Render = { create, hud, radar, damageCard, tactical, preview, mapPreview, QUALITY, TEAM, axes };
})(typeof window !== "undefined" ? window : globalThis);
