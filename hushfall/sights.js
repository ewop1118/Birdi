// What a hunter sees before the leap: how far it goes, who it would hit and
// where it lands. Everything here is one mesh, rebuilt in place while in use.
const sights = (() => {
  const LIMIT = 230, pos = new Float32Array(LIMIT * 18), col = new Float32Array(LIMIT * 18);
  const geo = new T.BufferGeometry(), P_ = new T.BufferAttribute(pos, 3), C_ = new T.BufferAttribute(col, 3);
  P_.setUsage(T.DynamicDrawUsage);
  C_.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", P_);
  geo.setAttribute("color", C_);
  const mesh = new T.Mesh(geo, [true, false].map((depthTest) => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })));
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const FLOOR = 0.105, green = [0.42, 0.95, 0.62], amber = [1, 0.68, 0.28], red = [1, 0.24, 0.16];
  // Marks from here on show through a ledge that hides the street below it.
  let n = 0, through = 0;
  function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, k) {
    if (n >= LIMIT) return;
    // Nothing right against the lens.
    const near = Math.abs(cx - cam.position.x) + Math.abs(cy - cam.position.y) + Math.abs(cz - cam.position.z);
    if (near < 4) k *= clamp((near - 2.2) / 1.8);
    if (k <= 0) return;
    const i = n++ * 18;
    pos[i] = pos[i + 9] = ax; pos[i + 1] = pos[i + 10] = ay; pos[i + 2] = pos[i + 11] = az;
    pos[i + 3] = bx; pos[i + 4] = by; pos[i + 5] = bz;
    pos[i + 6] = pos[i + 12] = cx; pos[i + 7] = pos[i + 13] = cy; pos[i + 8] = pos[i + 14] = cz;
    pos[i + 15] = dx; pos[i + 16] = dy; pos[i + 17] = dz;
    for (let j = 0; j < 18; j++) col[i + j] = c[j % 3] * k;
  }
  // A broken ring lying on the pavement. bright(f) sets each dash by bearing.
  function ring(x, z, r, wide, dashes, turn, c, bright) {
    for (let j = 0; j < dashes; j++) {
      const a = turn + (j / dashes) * PI * 2, b = a + (PI * 2 * 0.62) / dashes, k = bright((a + b) / 2, j / dashes);
      if (k <= 0.01) continue;
      const s = sin(a), t = -cos(a), u = sin(b), v = -cos(b), q = r - wide;
      quad(x + s * r, FLOOR, z + t * r, x + u * r, FLOOR, z + v * r, x + u * q, FLOOR, z + v * q, x + s * q, FLOOR, z + t * q, c, k);
    }
  }
  // Two strokes that always face the camera, pointing up or down.
  function chevron(x, y, z, size, way, c, k) {
    const f = atan2(cam.position.x - x, cam.position.z - z), rx = cos(f), rz = -sin(f), h = size * 0.6 * way, w = size * 0.3;
    for (const s of [-1, 1])
      quad(x + rx * size * s, y - h, z + rz * size * s, x, y + h, z, x, y + h - w * way * 1.5, z, x + rx * size * s, y - h - w * way * 1.5, z + rz * size * s, c, k);
  }
  function dot(x, y, z, s, c, k) {
    const f = atan2(cam.position.x - x, cam.position.z - z), rx = cos(f) * s, rz = -sin(f) * s;
    quad(x - rx, y - s, z - rz, x + rx, y - s, z + rz, x + rx, y + s, z + rz, x - rx, y + s, z - rz, c, k);
  }
  function draw() {
    n = through = 0;
    if (mode === "play" && !cathedral.active && !refuge.inside && predator.free()) mark();
    mesh.visible = n > 0;
    if (!n) return;
    geo.clearGroups();
    if (through) geo.addGroup(0, through * 6, 0);
    if (n > through) geo.addGroup(through * 6, (n - through) * 6, 1);
    for (const a of [P_, C_]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 18);
      a.needsUpdate = true;
    }
  }
  function mark() {
    const up = predator.high, held = predator.tension, reach = pounceRange(), beat = 0.5 + 0.5 * sin(elapsed * 5);
    const hot = target && target.d <= reach;
    if ((predator.snake || up) && !predator.clinging) {
      const c = up ? amber : green, full = reach + (held === 1 ? 0 : up ? 6 - S.pounce : 4 - 1.65);
      // The full reach fills in round the edge as you settle. It burns
      // brightest in front, because that is where you are looking.
      ring(p.x, p.z, full, up ? 0.13 : 0.09, 44, viewYaw(), c, (f, u) => {
        const ahead = Math.abs(delta(f, viewYaw())) < 1.06 ? 1 : 0.34;
        return ahead * (held === 1 ? 0.6 + 0.2 * beat : (u < 0.5 ? u * 2 : 2 - u * 2) < held ? 0.55 : held || up ? 0.1 : 0.05);
      });
      if (held < 1) ring(p.x, p.z, reach, 0.06, 28, 0, c, () => 0.26);
    }
    // Where the Climb button would take you.
    const r = predator.spot;
    if (r && !hot) for (let i = 0; i < 3; i++) {
      const u = (elapsed * 0.7 + i / 3) % 1, top = r.side ? r.h : r.nx || r.nz ? 3.1 : r.h, x = r.side ? r.x + r.side * 1.62 : r.x, z = r.z;
      chevron(x, 0.7 + (top - 0.5) * u, z, 0.2, 1, amber, 0.75 * sin(PI * u));
    }
    through = n;
    if (target && (predator.snake || up)) {
      const { a } = target, c = hot ? (target.clean ? amber : red) : green, k = hot ? 0.95 : 0.3, tall = 2.2 * a.model.body.scale.y;
      ring(a.x, a.z, 0.56 + (hot ? 0.05 * beat : 0), 0.1, 8, elapsed * (hot ? 1.6 : 0.4), c, () => k);
      chevron(a.x, tall + 0.34 + 0.07 * beat, a.z, 0.17, -1, c, k);
      const to = hot && up ? predator.land(a) : null;
      if (to) {
        ring(to.x, to.z, 0.36, 0.07, 6, -elapsed, amber, () => 0.9);
        ring(to.x, to.z, 0.16, 0.16, 6, elapsed, amber, () => 0.6);
        const h = p.jump;
        for (let i = 1; i < 12; i++) {
          const u = (i + ((elapsed * 1.6) % 1)) / 13, q = u * (1.6 - 0.6 * u);
          dot(p.x + (to.x - p.x) * q, predator.fall(h, u) + 0.35 * (1 - u), p.z + (to.z - p.z) * q, 0.035, amber, 0.75);
        }
      }
    }
  }
  return { draw, get count() { return n; } };
})();
