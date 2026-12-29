// The pelvis follows the path of the shoulders. A sweep tests the full length
// of the passenger, including the trailing boots, before accepting a step.
const plus = (o, f, d) => ({ x: o.x + sin(f) * d, z: o.z - cos(f) * d });
const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
let carry = null;
function resetCarry() {
  carry = null;
  for (const c of hides) {
    c.used = false;
    c.held = c.open = 0;
  }
}
function fits(a, f, length = 1) {
  const start = plus(a, f, -1.04 * length),
    end = plus(a, f, 1.04 * length);
  return clear(start, end, 0.32);
}
function layOut(a) {
  let base = angle(a, p);
  for (let i = 0; i < 32; i++) {
    let f = base + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI) / 16;
    if (fits(a, f)) {
      a.dir = f;
      return;
    }
  }
  // A tight corner needs a curled pose.
  for (let r = 0.08; r < 1.2; r += 0.1)
    for (let i = 0; i < 24; i++) {
      const f = (i * PI) / 12,
        q = plus(a, f, r);
      if (clear(a, q, 0.32) && fits(q, f)) {
        Object.assign(a, q);
        a.dir = f;
        return;
      }
    }
  a.folded = true;
}
function bodyPose(a) {
  const { root, body, legs, arms, head, spine } = a.model;
  const k = a === dragging ? carry : null,
    lift = k?.lift || 0,
    fold = k?.fold || 0;
  if (k?.pose?.y !== undefined) {
    // Every joint is being placed by hand. See heave.js.
    const o = k.pose;
    root.position.set(a.x, 0, a.z);
    root.rotation.set(0, -a.dir, 0);
    body.position.set(0, o.y - 0.85 * body.scale.y, 0);
    body.rotation.set(0, 0, 0);
    spine.rotation.set(o.spine, 0, o.roll);
    head.rotation.set(o.head, 0.24, 0.2);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, [leg, knee, foot] = legs[i], [arm, elbow] = arms[i];
      leg.rotation.set(o.leg + s * 0.09, 0, s * 0.07);
      knee.rotation.x = o.knee - (i ? 0.16 : 0);
      foot.rotation.x = 0.5;
      arm.rotation.set(o.arm - s * 0.1, 0, s * 0.14);
      elbow.rotation.set(0.14, 0, 0);
    }
    return;
  }
  root.position.set(a.x, 0.06 + (k?.height || 0), a.z);
  root.rotation.y = -a.dir;
  body.position.set(0, 0.18 + 0.1 * lift - 0.85 * body.scale.y, 0);
  body.rotation.set(0, 0, 0);
  spine.rotation.set(-PI / 2 + lift * 0.76 + fold * 0.54, 0, 0);
  head.rotation.set(
    0.16 + lift * (0.48 + 0.075 * sin(elapsed * 5)),
    0.24,
    0.19 * lift,
  );
  for (let i = 0; i < 2; i++) {
    let s = i ? 1 : -1,
      w = lift * (0.09 * sin(6 * elapsed + i * 2) + 0.04);
    let [l, j, f] = legs[i];
    l.rotation.set(
      -PI / 2 + 0.14 + lift * 0.14 + fold * 1.6 + w * 0.45,
      0,
      s * 0.09,
    );
    j.rotation.x = -0.14 - lift * 0.24 - fold * 1.6;
    f.rotation.x = 0.82;
    let [arm, h] = arms[i];
    arm.rotation.set(0.18 + lift * 0.5 + w, 0, s * (0.12 + 0.08 * lift));
    h.rotation.set(-0.18 - w, 0, 0);
  }
}
// Where you have to stand to use a hiding place: just outside its near edge,
// or right behind the bumper of a car.
function mouthOf(c, from) {
  if (c.mouth) return c.mouth;
  const f = angle(c, from),
    r = Math.min((c.w + 0.08) / Math.max(1e-3, Math.abs(sin(f))), (c.d + 0.08) / Math.max(1e-3, Math.abs(cos(f))));
  return plus(c, f, r);
}
// Prefer the crate with the shortest walk, not the one behind a building.
let crateChoice = { time: -9, crate: null };
function usable() {
  const free = hides
    .filter((c) => !c.used)
    .sort((a, b) => dist(p, a) - dist(p, b));
  if (!dragging || !free.length) return free[0];
  // Whatever you can reach from here comes first.
  const here = free.find((c) => inReach(c));
  if (here) return here;
  const near = free[0];
  const last = crateChoice;
  if (last.crate && !last.crate.used && elapsed >= last.time && elapsed - last.time < 0.6)
    return last.crate;
  let best = near,
    top = Infinity;
  for (const c of free.slice(0, 4)) {
    const side = nodes
      .filter((n) => dist(n, c.mouth || c) < 3.4 && clear(n, mouthOf(c, n), 0.01))
      .sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (!side) continue;
    let l = 0,
      q = p;
    const way = route(p, side);
    for (const v of way) {
      l += dist(q, v);
      q = v;
    }
    if (way.length && l < top) {
      top = l;
      best = c;
    }
  }
  crateChoice = { time: elapsed, crate: best };
  return best;
}
function inReach(c) {
  const d = dist(p, c);
  // A trunk opens from the side of the car too.
  return d < 3.1 && ((c.mouth && d < 2) || clear(p, mouthOf(c, p), 0.01));
}
function atCrate() {
  const c = usable();
  return c && inReach(c) ? c : null;
}
function grab() {
  if (mode !== "play" || victim || leap) return;
  if (dragging) {
    if (carry.stage === "approach") {
      carry = dragging = null;
      return;
    }
    if (carry.stage !== "pull") return;
    carry.c = atCrate();
    carry.stage = carry.c ? "hide" : "drop";
    carry.t = 0;
    carry.start = { x: dragging.x, z: dragging.z, dir: dragging.dir };
    // Lids swing up and away from you.
    if (carry.c) carry.c.axis = Math.round(angle(carry.c, p) / (PI / 2)) * (PI / 2);
    return;
  }
  const a = nearestBody();
  if (!a) return;
  let goal;
  for (let offset of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, PI]) {
    let q = plus(a, a.dir + offset, 1.25);
    if (!blocked(q.x, q.z) && clear(p, q, 0.31) && clear(q, a, 0.31)) {
      goal = q;
      break;
    }
  }
  // Never refuse. If there is no room to step round, take hold from here.
  goal ||= { x: p.x, z: p.z };
  dragging = a;
  carry = {
    stage: "approach",
    goal,
    t: 0,
    lift: 0,
    fold: 0,
    height: 0,
    smear: 0,
    step: 0,
    reach: 0,
  };
}
function smear(a) {
  let e = { x: a.x, z: a.z, incident: a.incident, time: -2 };
  let m = new T.InstancedMesh(cube, red, 3);
  for (let i = 0; i < 3; i++) {
    let mat = new T.Matrix4().makeRotationY(-a.dir);
    mat.scale(new T.Vector3(i ? 0.04 : 0.085, 0.006, 0.21 + i * 0.045));
    mat.setPosition((i - 1) * 0.083, 0, (i - 1) * 0.12);
    m.setMatrixAt(i, mat);
  }
  m.position.set(a.x, 0.086, a.z);
  m.scale.setScalar(reduced ? 0.3 : 1);
  e.mesh = m;
  stains.add(m);
  evidence.push(e);
}
// Walk where you push. The body trails behind like something on a rope, and
// follows your own footsteps round corners, so it can never get wedged.
const HOLD = 1.25;
function slide(o, dx, dz, r) {
  if (blocked(o.x, o.z, r)) r = 0.02;
  if (!blocked(o.x + dx, o.z, r)) o.x += dx;
  if (!blocked(o.x, o.z + dz, r)) o.z += dz;
}
function haul(a, k, dt) {
  const x = stick.x + +!!keys.KeyD - !!keys.KeyA,
    z = stick.z + +!!keys.KeyW - !!keys.KeyS,
    m = clamp(hypot(x, z));
  k.trail ??= [{ x: p.x, z: p.z }];
  if (m > 0.07) {
    const wish = p.yaw + atan2(x, z),
      axis = angle(a, p),
      off = delta(wish, axis),
      pace = S.drag * m * (0.84 + 0.16 * cos(6 * elapsed)) * Math.max(0.45, cos(off)),
      was = { x: p.x, z: p.z };
    slide(p, sin(wish) * pace * dt, -cos(wish) * pace * dt, 0.32);
    // Swing the body round until it lies behind you.
    const f = axis + clamp(off, -dt * 4.4, dt * 4.4);
    let to = plus(p, f, -HOLD),
      reach = 5.4 * dt;
    if (!clear(a, to, 0.19) || !clear(p, to, 0.05)) {
      to = p;
      for (let i = k.trail.length - 1; i >= 0; i--)
        if (clear(a, k.trail[i], 0.19)) {
          to = k.trail[i];
          break;
        }
      reach = dist(a, p) > 0.85 ? S.drag * 1.5 * dt : 0;
    }
    const gap = dist(a, to),
      g = angle(a, to),
      go = Math.min(gap, reach),
      from = { x: a.x, z: a.z };
    if (go > 0.0005) slide(a, sin(g) * go, -cos(g) * go, 0.19);
    // The weight holds you back if it has fallen behind.
    if (dist(a, p) > 1.5 && dist(a, p) > dist(a, was)) Object.assign(p, was);
    const moved = dist(from, a),
      stride = dist(was, p);
    p.speed = stride / dt;
    k.smear += moved;
    k.step += stride;
    if (stride > 0 && dist(k.trail.at(-1), p) > 0.2) {
      k.trail.push({ x: p.x, z: p.z });
      if (k.trail.length > 14) k.trail.shift();
    }
    if (k.smear > 0.56 && a.messy) {
      smear(a);
      k.smear = 0;
    }
    if (k.step > 0.55) {
      sound.scrape();
      sound.step(false, 0);
      k.step = 0;
    }
  }
  const line = angle(a, p);
  a.dir += clamp(delta(line, a.dir), -dt * 8, dt * 8);
  p.dir += clamp(delta(line + PI, p.dir), -dt * 9, dt * 9);
  // Knees draw up where there is no room for the legs.
  k.fold += clamp((fits(a, a.dir) ? 0 : 0.6) - k.fold, -dt * 3, dt * 3);
}
function pullStep(dt) {
  let a = dragging,
    k = carry;
  k.t += dt;
  p.speed = 0;
  p.low = 0;
  p.wet = false;
  if (k.stage === "approach") {
    let d = dist(p, k.goal),
      f = angle(p, k.goal);
    p.dir += delta(angle(p, a), p.dir) * Math.min(1, dt * 11);
    if (d > 0.038) {
      Object.assign(p, plus(p, f, Math.min(d, dt * 3.4)));
      p.speed = 1.4;
    } else if (elapsed - a.fallTime >= 0.4) {
      k.stage = "grip";
      k.t = 0;
    }
  } else if (k.stage === "grip") {
    k.reach = smooth(k.t / 0.24);
    k.lift = smooth((k.t - 0.2) / 0.3);
    if (k.t > 0.5) {
      k.stage = "pull";
      k.t = 0;
    }
  } else if (k.stage === "pull") {
    haul(a, k, dt);
  } else if (k.stage === "drop") {
    k.lift = 1 - smooth(k.t / 0.47);
    k.reach = 1 - smooth((k.t - 0.47) / 0.35);
    if (k.t > 0.85) {
      dragging = carry = null;
    }
  } else if (k.c.kind === "dumpster") {
    heaving.step(dt);
  } else {
    const c = k.c,
      t = k.t,
      q = smooth((t - 0.74) / 0.74);
    c.open = smooth(t / 0.48) - smooth((t - 1.91) / 0.43);
    if (!k.creak) {
      k.creak = true;
      hideSound(c, true);
    }
    p.dir += delta(angle(p, c), p.dir) * Math.min(1, dt * 6);
    const from = k.start;
    const approach = angle(p, c);
    if (t < 0.7 && dist(c, p) > 1.4) {
      const q = plus(p, approach, dt * 2.6);
      if (clear(p, q, 0.32)) Object.assign(p, q);
    }
    k.height =
      c.lift * (smooth((t - 0.22) / 0.58) - smooth((t - 1.4) / 0.43)) -
      (c.sink || 0.2) * smooth((t - 1.36) / 0.46);
    k.fold = smooth((t - 0.24) / 0.53);
    k.reach = 1 - smooth((t - 1.15) / 0.32);
    let start = smooth(t / 0.75);
    let middle = plus(p, approach, 0.25);
    a.x = (from.x + (middle.x - from.x) * start) * (1 - q) + c.x * q;
    a.z = (from.z + (middle.z - from.z) * start) * (1 - q) + c.z * q;
    if (t > 1.85) {
      if (!a.hidden) {
        c.held++;
        hideSound(c, false);
      }
      a.hidden = true;
      c.used = c.held >= c.room;
      a.model.root.visible = false;
    }
    if (t > 2.36) {
      c.open = 0;
      notify(c.done);
      dragging = carry = null;
    }
  }
  p.lit = lightAt(p);
  pose(p, dt);
  if (!dragging) return;
  const b = p.model, up = k.up ?? k.lift;
  b.body.position.y -= k.reach * (0.29 - 0.13 * up);
  b.spine.rotation.x = -k.reach * (1.28 - 0.58 * up);
  b.head.rotation.x = 0.4 * k.reach;
  b.phase += dt * p.speed * 2;
  b.legs.forEach(([l, j, f], i) => {
    const s = i ? 1 : -1;
    l.rotation.x =
      k.reach * (0.76 - 0.28 * up) +
      sin(b.phase) * s * clamp(p.speed) * 0.34;
    j.rotation.x =
      -k.reach * (1.46 - 0.5 * up) - 0.18 * Math.max(0, s * cos(b.phase));
    f.rotation.x = -l.rotation.x - j.rotation.x;
  });
}
// Solve elbows in the shoulder frame and attach the palms to the ribs.
function connectHands() {
  const k = carry,
    a = dragging;
  if (!k || k.reach === 0) return;
  const b = p.model;
  a.model.root.updateMatrixWorld(true);
  p.model.root.updateMatrixWorld(true);
  b.arms.forEach(([u, h], i) => {
    let s = i ? 1 : -1;
    let pt = a.model.spine.localToWorld(new T.Vector3(-s * 0.238, 0.544, 0));
    if (k.hands) pt.copy(k.hands[i]);
    else if (k.stage === "hide" && i === 1 && k.t < 0.66) {
      let c = k.c;
      pt.set(c.x, (c.h || 0.6) + 0.43 * sin(k.t * 5), c.z);
    }
    let v = b.spine.worldToLocal(pt).sub(u.position);
    if (k.stage === "hide") v.clampLength(0.01, k.hands ? 0.71 : 0.93);
    let d = Math.max(0.01, v.length()),
      len = Math.max(0.36, d * 0.5 + 0.0001);
    let perp = new T.Vector3(s, -0.35, 0.4).projectOnPlane(v).normalize();
    let elbow = v
      .clone()
      .multiplyScalar(0.5)
      .addScaledVector(perp, Math.sqrt(Math.max(0, len * len - (d * d) / 4)));
    const down = new T.Vector3(0, -1, 0),
      q = new T.Quaternion().setFromUnitVectors(
        down,
        elbow.clone().normalize(),
      );
    u.quaternion.slerp(q, k.reach);
    let lower = v.sub(elbow).normalize().applyQuaternion(q.invert());
    h.quaternion.slerp(
      new T.Quaternion().setFromUnitVectors(down, lower),
      k.reach,
    );
    let stretch = 1 + k.reach * (len / 0.34 - 1);
    h.position.y = -0.34 * stretch;
    h.scale.set(1, (0.34 * stretch) / 0.36, 1);
    for (let m of u.children)
      if (m.isMesh) {
        m.userData.initial ??= m.scale.y;
        m.scale.y = m.userData.initial * stretch;
        m.position.y = -0.15 * stretch;
      }
  });
}
function dragHint() {
  return {
    approach: "Getting into position",
    grip: "Taking hold",
    pull: atCrate() ? "Hide in " + atCrate().name : "Drag to a hiding place",
    drop: "Lowering body",
    hide: "Concealing body",
  }[carry.stage];
}
function dragUI() {
  let tag = $("crateMark"),
    c = usable();
  hide(tag, !dragging || !c || carry.stage === "hide");
  if (carry?.stage === "hide") hide($("drag"), true);
  show($("drag"), "text", dragging ? (atCrate() ? "Hide" : "Drop") : "Drag");
  if (tag.hidden) return;
  let v = new T.Vector3(c.x, 2, c.z).project(cam),
    x = v.x,
    y = v.y;
  if (v.z > 1 || Math.abs(x) > 0.8) {
    x = sin(angle(p, c) - p.yaw) > 0 ? 0.82 : -0.82;
    y = 0.06;
  }
  show(tag, "left", (x + 1) * 50 + "%");
  show(
    tag,
    "top",
    clamp((1 - y) * 50, (100 * (barBottom + 30)) / innerHeight, 63) + "%",
  );
  show(tag, "text", "▣ " + c.name.toUpperCase() + "  " + Math.ceil(dist(c, p)) + " m");
}
