let p = {
    ...S.spawn,
    dir: 0,
    yaw: 0,
    pitch: 0.12,
    impact: -1,
    model: person(0x101925, true),
    low: 0,
    speed: 0,
    jump: 0,
    lit: 0,
    crouch: false,
  },
  dragging = null,
  leap = null,
  victim = null,
  target = null,
  stepClock = 0;
function player(dt) {
  p.speed = 0;
  p.load = p.air = 0;
  p.land = clamp((p.impact + S.landing - elapsed) / S.landing);
  p.reach = 0;
  if (predator.traverse(dt)) return;
  if (dragging) {
    pullStep(dt);
    return;
  }
  if (leap) {
    const l = leap,
      t = elapsed - l.time;
    const flight = clamp((t - l.wind) / l.duration),
      q = flight * (1.6 - 0.6 * flight);
    p.load = clamp(t / l.wind) * (1 - flight);
    p.air = sin(flight * PI);
    p.x = l.x + (l.tx - l.x) * q;
    p.z = l.z + (l.tz - l.z) * q;
    p.jump = l.height * (1-flight*flight) + (l.snake ? .08 : .48) * p.air;
    p.reach = flight;
    if (flight >= 1) {
      p.jump = p.load = p.air = 0;
      p.impact = elapsed;
      p.land = 1;
      leap = null;
      if(cathedral.active){sound.tone(130,30,.6,.42);return}
      predator.impact(l);
      strike(l);
    }
  } else if (victim) {
    p.reach = 1;
    let d = dist(p, victim);
    let pull = Math.max(0, d - 0.53) * Math.min(1, dt * 13);
    move(victim, -sin(p.dir) * pull, cos(p.dir) * pull);
    drink(dt);
  } else {
    let x = stick.x + +!!keys.KeyD - !!keys.KeyA,
      z = stick.z + +!!keys.KeyW - !!keys.KeyS,
      m = clamp(hypot(x, z));
    let low = p.crouch || keys.KeyC || (m > 0.06 && m < 0.58);
    p.low += ((low ? 1 : predator.snake ? .9 : .36) - p.low) * Math.min(1, dt * 10);
    if (m > 0.06) {
      let dir = p.yaw + atan2(x, z),
        s = dragging
          ? S.drag
          : low
            ? S.creep * clamp(m * 2, 0.25, 1)
            : m > 0.88 &&
                (keys.ShiftLeft ||
                  keys.ShiftRight ||
                  hypot(stick.x, stick.z) > 0.88)
              ? S.run
              : S.walk;
      if (hasPerk(1) && !low) s *= 1.1;
      if (evolution.bats) s=6.8;
      else if (predator.snake) s = Math.min(s,low ? .86 : 1.65);
      if (predator.high) s = Math.min(s,1.85);
      if (cityWatch.snared && !evolution.bats) s*=.26;
      const ox = p.x, oz = p.z;
      predator.travel(sin(dir)*s*dt,-cos(dir)*s*dt);
      p.speed = hypot(p.x-ox,p.z-oz) / dt;
      p.dir += clamp(delta(dir, p.dir), -dt * 7.8, dt * 7.8);
      p.wet = !predator.high && puddles.some((v) => dist(p, v) < 1.42);
      stepClock -= p.speed * dt;
      if (stepClock < 0) {
        stepClock = 1.45;
        if (!predator.snake) sound.step(p.wet, p.low);
      }
    } else p.dir += clamp(delta(p.yaw, p.dir), -dt * 5, dt * 5);
  }
  if (!predator.high && !victim && !leap) giveRoom(people);
  if (!predator.high && !victim && !leap && !dragging) giveRoom(strollers);
  p.lit = lightAt(p);
  pose(p, dt);
  predator.animate(dt);
}
// People are solid. Step around them instead of standing inside them.
function giveRoom(crowd) {
  for (const a of crowd) {
    if (a.gone || a.hidden || a.dead || a.dazed > 0) continue;
    const d = dist(a, p),
      gap = 0.52 - d;
    if (gap <= 0) continue;
    const f = d > 0.01 ? angle(a, p) : p.dir + PI;
    move(p, sin(f) * gap, -cos(f) * gap);
  }
}
// Keep a full boom. Choose an unobstructed shoulder before entering a grip.
// The world shader cuts away foreground masonry during the swing and in tight corners.
const rigView = { time: -1, blend: 0, side: 1, slide: 0 };
function resetView() {
  Object.assign(rigView, { time: -1, blend: 0, slide: 0, side: 1, fade: 0 });
  street.uniforms.focus.value.set(0, 0, 0, 0);
}
function viewClear(x, z, bearing, radius, from) {
  let eye = { x: x - sin(bearing) * radius, z: z + cos(bearing) * radius };
  return (
    clear(from, eye, 0.23, 0.45) && (!victim || clear(victim, eye, 0.23, 0.45))
  );
}
function prepareGrip(a, px = p.x, pz = p.z) {
  const x = (a.x + px) / 2,
    z = (a.z + pz) / 2;
  let best = -Infinity;
  for (let sign of [1, -1]) {
    let score = sign * 0.08;
    for (let r of [1, 2, 3, 3.7]) {
      const dir = p.dir - (sign * PI) / 2;
      if (viewClear(x, z, dir, r, { x: px, z: pz })) score += r;
      const to = { x: x - sin(dir) * r, z: z + cos(dir) * r };
      if (clear(a, to, 0.42, 0.45)) score += 1;
    }
    if (score > best) {
      best = score;
      rigView.side = sign;
    }
  }
}
function camera() {
  let view = rigView,
    dt = view.time < 0 ? 1 / 60 : clamp(elapsed - view.time, 0, 0.1);
  view.time = elapsed;
  let grasp = victim
    ? 1
    : leap?.a
      ? clamp((elapsed - leap.time - leap.wind) / leap.duration) * 0.68
      : 0;
  view.blend += clamp(grasp - view.blend, -dt * 3.4, dt * 3.4);
  let u = view.blend,
    b = u * u * (3 - 2 * u);
  // In a tight alley, tuck in behind the player instead of clipping the wall.
  const wide = clamp(cam.aspect * 0.57, 0.82, 1.5),
    seat = (o) => viewClear(p.x, p.z, p.yaw - atan2(o, 2.65), hypot(2.65, o), p);
  const tight = !seat(wide) && seat(0.22) ? 1 : 0;
  view.tight = (view.tight || 0) + (tight - (view.tight || 0)) * (1 - Math.exp(-dt * 7));
  let offset = wide + (0.22 - wide) * view.tight,
    shoulder = atan2(offset, 2.65);
  let radius = hypot(2.65, offset) * (1 - b) + 3.56 * b;
  let x = p.x + sin(p.dir) * b * 0.265,
    z = p.z - cos(p.dir) * b * 0.265;
  let desired = p.yaw - shoulder * (1 - b) - view.side * PI * 0.5 * b;
  let shift = 0;
  if (!viewClear(x, z, desired, radius, p)) {
    let dir = view.slide < 0 ? -1 : 1;
    for (let step of [0.16, 0.32, 0.48, 0.64, 0.8]) {
      if (b > 0.5 && step > 0.32) break;
      if (viewClear(x, z, desired + dir * step, radius, p)) {
        shift = dir * step;
        break;
      }
      if (viewClear(x, z, desired - dir * step, radius, p)) {
        shift = -dir * step;
        break;
      }
    }
  }
  view.slide += (shift - view.slide) * (1 - Math.exp(-dt * 8));
  let yaw = desired + view.slide,
    hit = p.land * p.land;
  let height =
    (1.85 - 0.45 * p.low - 0.12 * p.load) * (1 - b) + 1.41 * b - 0.084 * p.land;
  if (dragging) {
    x += 0.86 * sin(p.dir);
    z -= 0.86 * cos(p.dir);
    radius = 3.95;
    height = 2.08;
  }
  height += predator.height;
  cam.position.set(x - sin(yaw) * radius, height, z + cos(yaw) * radius);
  cam.rotation.order = "YXZ";
  const pitch = clamp(p.pitch, -0.12, 0.4) * (1 - b) + 0.175 * b;
  cam.rotation.set(
    -pitch - .103*predator.height + .086*hit*cos((elapsed-p.impact)*45),
    -yaw - (shoulder - 0.1) * (1 - b) + 0.014 * hit * sin(72 * elapsed),
    0,
  );
  if (dragging) {
    if (carry.stage === "hide") {
      let c = carry.c,
        side = angle(c, p) + PI * 0.42;
      x = (p.x + c.x) / 2;
      z = (p.z + c.z) / 2;
      cam.position.set(x + sin(side) * 4.6, 3.1, z - cos(side) * 4.6);
      cam.lookAt(x, 1.24, z);
      radius = 4.6;
    } else cam.lookAt(x, 0.72, z);
  }
  cam.fov = 59 + 7 * p.air + 4*hit;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  if(cathedral.active)nave.view();
  const cut = !viewClear(x, z, yaw, radius, p);
  view.fade = clamp((view.fade || 0) + (cut ? 1 : -1) * dt * 8);
  street.uniforms.focus.value.set(x, z, radius, 1 - 0.75 * view.tight + view.fade * (1 + 0.75 * view.tight));
}
function press() {
  if (evolution.bats || mode !== "play" || leap || dragging || predator.moving) return;
  if(cathedral.active)return cathedral.act();
  if(refuge.enter())return;
  if (victim) {
    if (!feeding && progress === 0 && blood >= S.goal) bonusDanger(victim);
    feeding = true;
    return;
  }
  let t = choose();
  if (!dragging && t && t.d <= pounceRange()) {
    let a = t.a,
      f = angle(p, a),
      d = Math.max(0, t.d - 0.62);
    if (evolution.level(0)>=2 && t.d>(predator.high?6:predator.snake?(predator.coiled?4:1.65):running()?S.runningPounce:S.pounce)) {
      if (hunger>=96) return notify("Too hungry to bound");
      longNight.used("Bound");
      hunger+=evolution.practised("Bound")?2:4;
    }
    incidentFor(a).strike = true;
    p.dir = f;
    p.yaw += delta(f, p.yaw);
    leap = {
      a,
      clean: t.clean,
      seen: sense(a).seen,
      time: elapsed,
      x: p.x,
      z: p.z,
      tx: p.x + d * sin(f),
      tz: p.z - d * cos(f),
    };
    prepareGrip(a, leap.tx, leap.tz);
    a.device.visible = false;
    predator.launch(leap);
  } else p.crouch = !p.crouch;
}
function nearestBody() {
  if (!predator.canGrab) return;
  return people
    .filter((a) => a.dead && !a.hidden && dist(a, p) < 2.7 && clear(p, a, 0.02))
    .sort((a, b) => dist(a, p) - dist(b, p))[0];
}
