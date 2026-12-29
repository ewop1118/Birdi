// The light the town is drawn with is the light the town sees by.
// Every lamp, lit window and sign is traced against walls[] once and written
// to a small map. The street and people shaders read that map, and so does
// lightAt(), so a shadow on the pavement is a shadow you can hide in.
const lightField = (() => {
  const CELL = 0.25,
    X0 = -8.5, Z0 = -26, COLS = Math.ceil((Math.max(57.5,...walls.map(b=>b.x+b.w))+1-X0)/(2*CELL))*2, ROWS = 272,
    // Heights that get their own layer: the pavement, and a standing chest.
    LAYERS = [0.05, 1.25],
    REACH = 9;
  const size = COLS * ROWS,
    // Four floats a cell: red, green, blue, and how plainly it shows someone.
    sums = LAYERS.map(() => new Float32Array(size * 4)),
    bytes = LAYERS.map(() => new Uint8Array(size * 4)),
    open = new Float32Array(size),
    contact = new Float32Array(size),
    floorOf = new Float32Array(size);
  const textures = bytes.map((data) => {
    const t = new T.DataTexture(data, COLS, ROWS, T.RGBAFormat);
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  });
  let sources = null, stamp = [], dimmed = new Map();

  // The slice of walls a source could possibly be blocked by.
  const nearby = (x, z, r) =>
    walls.filter((b) => Math.max(b.w, b.d) > 0.13 && Math.abs(b.x - x) < b.w + r && Math.abs(b.z - z) < b.d + r &&
      !(Math.abs(b.x - x) <= b.w + 0.02 && Math.abs(b.z - z) <= b.d + 0.02));
  // Does anything between a bulb at height h and a point at height y cut the ray?
  function open3(list, x, z, h, tx, tz, y) {
    const dx = tx - x || 1e-7, dz = tz - z || 1e-7;
    for (const b of list) {
      const a = (b.x - x) / dx, c = (b.z - z) / dz,
        u = b.w / Math.abs(dx), v = b.d / Math.abs(dz),
        t0 = Math.max(0, a - u, c - v), t1 = Math.min(0.995, a + u, c + v);
      if (t0 < t1 && h + (y - h) * t1 < b.h - 0.02) return false;
    }
    return true;
  }
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  // A bright pool with an edge you can see, inside a faint wider spill.
  const pool = (d, k = 1) => 0.86 * (1 - ease(2.5 * k, 5.1 * k, d)) + 0.24 * Math.exp((-0.045 * d * d) / (k * k)) * (1 - ease(6, REACH, d));

  function trace(s) {
    const i0 = Math.max(0, Math.floor((s.x - s.reach - X0) / CELL)), i1 = Math.min(COLS - 1, Math.ceil((s.x + s.reach - X0) / CELL)),
      j0 = Math.max(0, Math.floor((s.z - s.reach - Z0) / CELL)), j1 = Math.min(ROWS - 1, Math.ceil((s.z + s.reach - Z0) / CELL)),
      w = i1 - i0 + 1, h = j1 - j0 + 1, list = nearby(s.x, s.z, s.reach);
    Object.assign(s, { i0, j0, w, h, layers: LAYERS.map(() => new Float32Array(Math.max(0, w * h))) });
    // Lamps have width, so shadows soften away from whatever casts them.
    const spread = s.normal || s.y < 4 ? [0] : [-0.24, 0.24];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = X0 + (i0 + i + 0.5) * CELL, z = Z0 + (j0 + j + 0.5) * CELL,
          dx = x - s.x, dz = z - s.z, d = hypot(dx, dz);
        if (d > s.reach) continue;
        let k;
        if (s.normal) {
          const n = dx * s.normal[0] + dz * s.normal[1], u = Math.abs(dx * s.normal[1] - dz * s.normal[0]);
          if (n < -0.05) continue;
          k = Math.exp(-0.2 * n * n) * (1 - ease(s.half * 0.75, s.half + 0.35 + n * 0.55, u)) * (1 - ease(s.reach * 0.7, s.reach, d));
        } else k = pool(d, s.scale);
        k *= s.power;
        if (k < 0.004) continue;
        const ground = floorOf[(j0 + j) * COLS + i0 + i];
        LAYERS.forEach((y, n) => {
          let seen = 0;
          for (const e of spread) {
            const px = d > 0.01 ? (-dz / d) * e : 0, pz = d > 0.01 ? (dx / d) * e : 0;
            if (open3(list, s.x + px, s.z + pz, s.y, x, z, Math.max(y, ground))) seen++;
          }
          s.layers[n][j * w + i] = (k * seen) / spread.length;
        });
      }
  }
  // Open sky and tight corners, which moonlight and contact shadow follow.
  function traceSky() {
    const step = 2, W = COLS / step, H = ROWS / step, coarse = new Float32Array(W * H),
      tall = walls.filter((b) => b.h > 5 && b.w > 0.3), low = walls.filter((b) => b.w > 0.13 && b.h > 0.4);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = X0 + (i + 0.5) * CELL * step, z = Z0 + (j + 0.5) * CELL * step;
        const list = tall.filter((b) => Math.abs(b.x - x) < b.w + 8 && Math.abs(b.z - z) < b.d + 8);
        let sum = 0;
        for (let n = 0; n < 12; n++) {
          const f = (n * PI) / 6, dx = sin(f) * 8 || 1e-6, dz = cos(f) * 8 || 1e-6;
          let near = 1;
          for (const b of list) {
            const a = (b.x - x) / dx, c = (b.z - z) / dz, u = b.w / Math.abs(dx), v = b.d / Math.abs(dz),
              t = Math.max(0, a - u, c - v);
            if (t < Math.min(near, a + u, c + v)) near = t;
          }
          sum += near;
        }
        coarse[j * W + i] = clamp(sum / 12 / 0.62);
      }
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++) {
        const a = Math.min(W - 1, i >> 1), b = Math.min(H - 1, j >> 1);
        open[j * COLS + i] = coarse[b * W + a];
      }
    contact.fill(1);
    floorOf.fill(0);
    for (const b of low) {
      const r = 0.9, i0 = Math.max(0, Math.floor((b.x - b.w - r - X0) / CELL)), i1 = Math.min(COLS - 1, Math.ceil((b.x + b.w + r - X0) / CELL)),
        j0 = Math.max(0, Math.floor((b.z - b.d - r - Z0) / CELL)), j1 = Math.min(ROWS - 1, Math.ceil((b.z + b.d + r - Z0) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL,
            d = hypot(Math.max(0, Math.abs(x - b.x) - b.w), Math.max(0, Math.abs(z - b.z) - b.d)), at = j * COLS + i;
          if (d === 0) {
            if (b.h < 3) floorOf[at] = Math.max(floorOf[at], b.h);
            // Seen only when the camera cuts into a building.
            else open[at] = 0.55;
            continue;
          }
          contact[at] = Math.min(contact[at], 0.56 + 0.44 * ease(0, r, d));
        }
    }
  }
  function add(s, change) {
    if (!s.w || s.gone) return;
    const level = change ?? s.level ?? 1;
    s.layers.forEach((layer, n) => {
      const out = sums[n];
      for (let j = 0; j < s.h; j++)
        for (let i = 0; i < s.w; i++) {
          const v = layer[j * s.w + i] * level;
          if (!v) continue;
          const at = ((s.j0 + j) * COLS + s.i0 + i) * 4;
          out[at] += v * s.color[0];
          out[at + 1] += v * s.color[1];
          out[at + 2] += v * s.color[2];
          out[at + 3] += v;
          // A fading bulb only changes the texels in its own traced pool.
          if (change !== undefined)
            for (let k = at; k < at + 3; k++) bytes[n][k] = clamp(out[k] * 170, 0, 255);
        }
    });
  }
  function write() {
    for (const s of sums) s.fill(0);
    for (const s of sources) add(s);
    for (let n = 0; n < 2; n++) {
      const from = sums[n], to = bytes[n], extra = n ? contact : open;
      for (let i = 0; i < size; i++) {
        for (let k = 0; k < 3; k++) to[i * 4 + k] = Math.min(255, from[i * 4 + k] * 170);
        to[i * 4 + 3] = extra[i] * 255;
      }
      textures[n].needsUpdate = true;
    }
  }
  const tint = (c, k = 1) => [((c >> 16) & 255) / 255 * k, ((c >> 8) & 255) / 255 * k, (c & 255) / 255 * k];
  function bake() {
    traceSky();
    sources = lamps.map((lamp, i) => ({ lamp, x: lamp.x, z: lamp.y, y: i < 3 ? 3.3 : 4.6, scale: i < 3 ? 0.72 : 1, reach: i < 3 ? 6.5 : REACH, power: i < 3 ? 0.8 : 1, color: [1, 0.58, 0.27] }));
    for (const s of sources) {
      s.level = dimmed.get(s.lamp) ?? 1;
      // One unreliable bulb per original street. Other worn lamps stay dim.
      s.unsteady = (s.x < 10 && s.z === 19) || (s.x === 26.1 && s.z === 8) || (s.x === 43.9 && s.z === -5);
      s.worn = s.z === -16 || s.z === 4;
    }
    for (const s of shopLights)
      sources.push({ ...s, y: s.y ?? 2.2, reach: s.reach ?? 5, power: s.power ?? 0.4, half: s.half ?? 1, color: tint(s.color) });
    sources.forEach(trace);
    stamp = lamps.map((l) => l.x);
    dark = false;
    write();
  }
  // Lamps move only when someone puts them out.
  function keep() {
    if (!sources) return bake();
    let changed = false;
    lamps.forEach((l, i) => {
      if (stamp[i] === l.x) return;
      stamp[i] = l.x;
      const s = sources.find((s) => s.lamp === l);
      if (s) s.gone = l.x > 1000;
      changed = true;
    });
    if (changed) write();
  }
  let dark = false, nextCheck = 0;
  function brightness(s) {
    const level = (s.wear ?? 1) * (dimmed.get(s.lamp) ?? 1);
    if (s.level === level) return;
    if (s.lamp.glow) s.lamp.glow.material.opacity = level;
    add(s, level - s.level);
    s.level = level;
    for (const t of textures) t.needsUpdate = true;
  }
  function night(active, time) {
    if (active === dark && (!active || time < nextCheck)) return;
    dark = active;
    nextCheck = time + .2;
    for (let i = 0; i < lamps.length; i++) {
      const s = sources[i];
      if (!s.worn && !s.unsteady) continue;
      s.wear = active ? .68 : 1;
      if (s.unsteady && active) {
        // A gentle dip and recovery over 3–6 seconds, then a random rest.
        if (s.until === undefined || time > s.until) {
          s.begin = time + 2 + 8 * Math.random();
          s.duration = 3 + 3 * Math.random();
          s.until = s.begin + s.duration;
        }
        const dip = sin(PI * clamp((time - s.begin) / s.duration));
        s.wear = .84 - .32 * dip * dip;
      }
      brightness(s);
    }
  }
  // Scripted power cuts still take precedence over a worn bulb.
  function dim(lamp, level) {
    if ((dimmed.get(lamp) ?? 1) === level) return;
    if (level === 1) dimmed.delete(lamp); else dimmed.set(lamp, level);
    if (sources) brightness(sources[lamps.indexOf(lamp)]);
  }
  function read(n, x, z) {
    const u = (x - X0) / CELL - 0.5, v = (z - Z0) / CELL - 0.5, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= COLS - 1 || j >= ROWS - 1) return 0;
    const f = u - i, g = v - j, d = sums[n], a = (j * COLS + i) * 4 + 3, b = a + COLS * 4;
    return (d[a] * (1 - f) + d[a + 4] * f) * (1 - g) + (d[b] * (1 - f) + d[b + 4] * f) * g;
  }
  function at(a) {
    keep();
    const low = clamp(a.low || 0), y = clamp((1.15 - 0.72 * low - LAYERS[0]) / (LAYERS[1] - LAYERS[0]));
    return Math.min(1, read(0, a.x, a.z) * (1 - y) + read(1, a.x, a.z) * y);
  }
  // Rooms that borrow the street's shader keep its old, unshadowed lamps.
  const outdoors = () => city.visible;
  return {
    at, keep, dim, night, bake, textures, outdoors,
    reset() { for (const lamp of dimmed.keys()) dim(lamp, 1); },
    exposed: 0.36,
    field: new T.Vector4(X0, Z0, 1 / (COLS * CELL), 1 / (ROWS * CELL)),
  };
})();
for (const m of [street, clothMaterial]) {
  m.uniforms.pavement.value = lightField.textures[0];
  m.uniforms.chest.value = lightField.textures[1];
  m.uniforms.field.value = lightField.field;
}

// Five small lamps over the stick. They read the same number the guards do.
const veil = document.createElement("div");
veil.id = "veil";
veil.setAttribute("aria-hidden", "true");
const veilPips = Array.from({ length: 5 }, () => document.createElement("s"));
veil.append(...veilPips);
document.getElementById("hud").append(veil);
let veilLevel = 0,
  veilClock = 0;
function veilUI() {
  const now = performance.now(), dt = Math.min(0.1, (now - veilClock) / 1000);
  veilClock = now;
  const lit = cathedral.active ? (cathedral.shadow() ? 0.1 : 0.85) : p.lit,
    watched = lit * (1 - 0.3 * p.low) + 0.05 * Math.min(4, p.speed);
  veilLevel += (clamp(watched) - veilLevel) * Math.min(1, dt * 7);
  veilPips.forEach((s, i) => {
    show(s, "opacity", (0.16 + 0.84 * clamp(veilLevel * 5 - i)).toFixed(2));
  });
  const state = lit > lightField.exposed ? "lit" : "dark";
  if (veil.className !== state) veil.className = state;
}
