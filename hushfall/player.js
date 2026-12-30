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
  target = null;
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
    p.jump = l.snake ? .2 * p.air : predator.fall(l.height, flight);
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
    takedowns.step(dt);
    let d = dist(p, victim);
    let pull = Math.max(0, d - 0.53) * Math.min(1, dt * 13);
    if(!fight?.takedown?.prey)move(victim, -sin(p.dir) * pull, cos(p.dir) * pull);
    drink(dt);
  } else {
    let x = stick.x + +!!keys.KeyD - !!keys.KeyA,
      z = stick.z + +!!keys.KeyW - !!keys.KeyS,
      m = clamp(hypot(x, z));
    let low = p.crouch || keys.KeyC || (m > 0.06 && m < 0.58);
    // A thumb resting on the stick doesn't spoil a coil.
    if (predator.tension && m < .24) m = 0;
    p.load = .75 * predator.tension;
    p.low += ((low ? 1 : predator.snake ? .9 : .36) - p.low) * Math.min(1, dt * 10);
    if (m > 0.06) {
      let dir = viewYaw() + atan2(x, z),
        s = dragging
          ? S.drag
          : low
            ? S.creep * .82 * clamp(m * 2, 0.25, 1)
            : m > 0.88 &&
                (keys.ShiftLeft ||
                  keys.ShiftRight ||
                  (!walkStick() && hypot(stick.x, stick.z) > 0.88))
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
      p.wet = !refuge.inside && !predator.high && puddles.some((v) => dist(p, v) < 1.42);
    } else p.dir += clamp(delta(p.yaw, p.dir), -dt * 5, dt * 5);
  }
  if (!predator.high && !victim && !leap) giveRoom(people);
  if (!predator.high && !victim && !leap && !dragging && !refuge.inside) giveRoom(strollers);
  p.lit = lightAt(p);
  p.cover = victim && fight?.takedown?.kind==="cover" && dist(p,fight.takedown.hero)<.3 && dist(victim,fight.takedown.prey)<.3 ? fight.takedown.hiddenAt : refuge.inside ? refuge.cover() : findCover();
  const car = p.cover?.kind==="trunk";
  if (car) p.sill = p.cover.x;
  p.slide = victim || leap || dragging ? 0 : clamp(p.slide+(car?1:-1)*dt*5);
  const lastStep = Math.floor(p.model.phase / PI);
  pose(p, dt);
  if (p.speed && Math.floor(p.model.phase / PI) !== lastStep && !predator.snake && !streetPowers.silent()) {
    quayWeather.splash();
    sound.step(p.wet, p.low, quayWeather.sheltered() ? .44 : .8);
  }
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
// Distance to an oriented box is convex along the boom. Advance to the
// supporting plane of its rounded (sphere-expanded) surface, never past it.
function sphereLimit(x,y,z,dx,dy,dz,w,h,d,limit) {
  let t = 0;
  for (let i=0; i<10; i++) {
    const a=x+t*dx, b=y+t*dy, c=z+t*dz;
    const u=a-clamp(a,-w,w), v=b-clamp(b,-h,h), s=c-clamp(c,-d,d);
    const closing=-(dx*u+dy*v+dz*s);
    // The head can start within the padding beside projecting trim.
    // Allow motion parallel to or away from the nearest surface.
    if (closing<=0) return limit;
    const distance=Math.sqrt(u*u+v*v+s*s);
    if (distance<=.3001) break;
    t+=(distance-.3)*distance/closing;
    if (t>=limit) return limit;
  }
  return Math.max(0,t-.015);
}
const boomHead=new T.Vector3(), boomRay=new T.Vector3();
let sweepId=0;
function sweepCamera(origin,ray,limit,grid,includeWalls) {
  const {x,y,z}=origin, dx=ray.x, dy=ray.y, dz=ray.z;
  const left=Math.min(x,x+dx*limit)-.31, right=Math.max(x,x+dx*limit)+.31;
  const back=Math.min(z,z+dz*limit)-.31, front=Math.max(z,z+dz*limit)+.31;
  if (includeWalls) for (const b of walls) {
    if (b.x+b.w<left || b.x-b.w>right || b.z+b.d<back || b.z-b.d>front) continue;
    limit=sphereLimit(x-b.x,y-b.h/2,z-b.z,dx,dy,dz,b.w,b.h/2,b.d,limit);
  }
  // The old streets are straight, and none of tonight's walls stand in them.
  if (!grid && !includeWalls && dx) return clamp((Math.sign(dx)*5.5-x)/dx,0,limit);
  if (!grid || !limit) return limit;
  sweepId++;
  for(let i=Math.floor(left/4);i<=Math.floor(right/4);i++)
    for(let j=Math.floor(back/4);j<=Math.floor(front/4);j++) {
      const cell=grid.get(i*4096+j);
      if (!cell) continue;
      for(const b of cell) {
        if (b.seen===sweepId) continue;
        b.seen=sweepId;
        const a=x-b.x, c=z-b.z;
        limit=sphereLimit(a*b.co-c*b.si,y-b.y,c*b.co+a*b.si,
          dx*b.co-dz*b.si,dy,dz*b.co+dx*b.si,b.w,b.h,b.d,limit);
        if (!limit) return 0;
      }
    }
  return limit;
}
// Door trim projects beyond the walking collider. If the head starts
// in the padding, find a clear pivot on the walkable side before casting.
function pivotClear(x,y,z,grid,r,push) {
  for(let i=Math.floor((x-r)/4);i<=Math.floor((x+r)/4);i++)
    for(let j=Math.floor((z-r)/4);j<=Math.floor((z+r)/4);j++) {
      const cell=grid.get(i*4096+j);
      if (!cell) continue;
      for(const b of cell) {
        const v=Math.max(0,Math.abs(y-b.y)-b.h);
        if (v>=r) continue;
        const a=x-b.x,c=z-b.z;
        const u=Math.max(0,Math.abs(a*b.co-c*b.si)-b.w);
        const w=Math.max(0,Math.abs(c*b.co+a*b.si)-b.d);
        if (u*u+v*v+w*w>=r*r) continue;
        if (push) {
          const length=Math.hypot(u,w);
          if (length===0) return false;
          const scale=Math.sqrt(r*r-v*v+.00001)/length-1;
          const X=Math.sign(a*b.co-c*b.si)*u*scale;
          const Z=Math.sign(c*b.co+a*b.si)*w*scale;
          push.x+=X*b.co+Z*b.si;
          push.z+=Z*b.co-X*b.si;
        }
        return false;
      }
    }
  return true;
}
function clearPivot(head,grid,includeWalls) {
  if (!grid) return;
  for(let pass=0;pass<6;pass++) {
    if (pivotClear(head.x,head.y,head.z,grid,.301,head)) {
      if (!includeWalls || !blocked(head.x,head.z,.15,head.y)) return;
      break;
    }
  }
  // Escape coincident surfaces or overlapping trim in a recessed doorway.
  head.x=p.x;
  head.z=p.z;
  for(let ring=1;ring<=7;ring++) {
    for(let i=0;i<16;i++) {
      const angle=i*PI/8, x=p.x+.1*ring*cos(angle), z=p.z+.1*ring*sin(angle);
      if (!pivotClear(x,head.y,z,grid,.301)) continue;
      if (includeWalls && (blocked(x,z,.3,head.y-.3) || !clear(p,{x,z},.01,head.y))) continue;
      head.set(x,head.y,z);
      return;
    }
  }
}
function constrainCamera(dt,grid,includeWalls=true) {
  const view=rigView;
  p.model.head.getWorldPosition(boomHead);
  // Center on the movement capsule so leaning animations cannot cross a wall.
  boomHead.x=p.x;
  boomHead.z=p.z;
  clearPivot(boomHead,grid,includeWalls);
  const full=boomRay.subVectors(cam.position,boomHead).length();
  boomRay.normalize();
  const safe=sweepCamera(boomHead,boomRay,full,grid,includeWalls);
  if (view.grid!==grid) view.reach=undefined;
  view.grid=grid;
  const last=view.reach ?? safe;
  view.reach=Math.min(safe,last+(full-last)*(1-Math.exp(-8*dt)));
  if (full-view.reach<.001) view.reach=safe;
  cam.position.copy(boomHead).addScaledVector(boomRay,view.reach);
  const lift=.38*clamp(1-view.reach/1.25);
  if (lift>0) {
    cam.position.y+=lift;
    const length=boomRay.subVectors(cam.position,boomHead).length();
    boomRay.normalize();
    cam.position.copy(boomHead).addScaledVector(boomRay,sweepCamera(boomHead,boomRay,length,grid,includeWalls));
  }
  clothMaterial.uniforms.heroFade.value=clamp((1.16-view.reach)/.85);
  cam.updateMatrixWorld();
}
const rigView = { time: -1, blend: 0, side: 1, swing: 0, turn: 0, perch: 0, hand: 0 };
// The way the picture faces, which is not quite p.yaw on a narrow ledge.
const viewYaw = () => p.yaw - rigView.turn;
function resetView() {
  Object.assign(rigView, { time: -1, blend: 0, side: 1, swing: 0, turn: 0, perch: 0, hand: 0, reach: undefined });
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
    dt = view.time < 0 || feedScenes.active ? 1 / 60 : clamp(elapsed - view.time, 0, 0.1);
  view.time = elapsed;
  let grasp = victim
    ? 1
    : leap?.a
      ? clamp((elapsed - leap.time - leap.wind) / leap.duration) * 0.68
      : 0;
  view.blend += clamp(grasp - view.blend, -dt * 3.4, dt * 3.4);
  let u = view.blend,
    b = u * u * (3 - 2 * u);
  // Keep the requested bearing even as the boom retracts.
  const offset=clamp(cam.aspect*.57,.82,1.5);
  // Backed against a wall, the camera slides round along it and turns in just
  // far enough to hold both you and the street below.
  const shelf = victim || leap ? null : predator.shelf, ease = 1 - Math.exp(-6 * dt);
  let shoulder = atan2(offset,2.65), swing = 0;
  if (shelf) {
    const off = delta(p.yaw - shoulder, shelf.out), least = Math.acos(clamp(shelf.room / 2.3));
    if (off * view.hand < -.35 || !view.hand) view.hand = off > 0 ? 1 : -1;
    if (off * view.hand < least) swing = view.hand * least - off;
  }
  view.swing += delta(swing, view.swing) * ease;
  view.perch += ((predator.high && !predator.clinging && !cathedral.active ? 1 : 0) - view.perch) * ease;
  shoulder -= view.swing;
  const away = shoulder - .1, most = .6 * Math.atan(cam.aspect * .566);
  view.turn = view.swing ? away - clamp(away, -most, most) : 0;
  const prowl = clamp((p.low-.36)/.64);
  let radius = hypot(2.65, offset)*(1-.22*prowl) * (1 - b) + 3.56 * b;
  let x = p.x + (victim?(victim.x-p.x)*.5:sin(p.dir)*.265)*b,
    z = p.z + (victim?(victim.z-p.z)*.5:-cos(p.dir)*.265)*b;
  radius *= (1 - .07 * predator.tension);
  let desired = p.yaw - shoulder * (1 - b) - view.side * PI * 0.5 * b;
  let yaw = desired,
    hit = p.land * p.land * (p.thud || 1);
  let height =
    (1.85 - 0.45 * p.low - .39*prowl - 0.12 * p.load) * (1 - b) + 1.41 * b - 0.084 * p.land;
  if (dragging) {
    x += 0.86 * sin(p.dir);
    z -= 0.86 * cos(p.dir);
    radius = 3.95;
    height = 2.08;
  }
  if(victim&&fight?.takedown?.kind==="roof")height+=.44*b;
  height += predator.height + .75 * view.perch * (1 - b);
  cam.position.set(x - sin(yaw) * radius, height, z + cos(yaw) * radius);
  cam.rotation.order = "YXZ";
  const pitch = (predator.clinging ? clamp(p.pitch+.28,.1,.87) : clamp(p.pitch, -0.12, 0.4)) * (1 - b) + 0.175 * b;
  cam.rotation.set(
    -pitch - Math.min(.53,.103*predator.height) - .2 * view.perch * (1 - b) + .086*hit*cos((elapsed-p.impact)*45),
    -yaw - (shoulder - 0.1 - view.turn) * (1 - b) + 0.014 * hit * sin(72 * elapsed),
    0,
  );
  if (dragging) {
    cam.lookAt(x, 0.72, z);
    if (carry.stage === "hide") {
      // Come round to watch, instead of cutting there.
      const c = carry.c, w = carry.work, ease = smooth(carry.t / 0.7);
      if (carry.side === undefined) {
        const f = w ? w.f : angle(c, p), stand = w && !w.stay ? w.place(0.78, w.v0 + w.s * 0.45) : p;
        const grid = city.visible ? townGrid : null, far = w ? 3.7 : 4.6;
        let top = -1;
        // Try the boom from each quarter. The longest clear run wins, and
        // between equals the flank where you don't stand in front of the work.
        for (const turn of [0.36, 0.24, 0.5, 0.12]) for (const s of [1, -1]) {
          const side = f + s * turn * PI, x = (stand.x + c.x) / 2 + sin(side) * far, z = (stand.z + c.z) / 2 - cos(side) * far;
          boomHead.set(stand.x, 1.5, stand.z);
          boomRay.set(x, w ? 2.25 : 3.1, z).sub(boomHead);
          const full = boomRay.length(), reach = sweepCamera(boomHead, boomRay.normalize(), full, grid, true) / full;
          const score = Math.min(reach, 0.92) * 4 + (w && s === -w.s ? 0.7 : 0) + 0.5 * cos(side - angle(p, cam.position)) - Math.abs(turn - 0.36);
          if (score > top) { top = score; carry.side = side; }
        }
      }
      const side = carry.side, back = w ? 3.7 : 4.6, mx = (p.x + c.x) / 2, mz = (p.z + c.z) / 2;
      boomRay.set(mx + sin(side) * back, w ? 2.25 : 3.1, mz - cos(side) * back);
      cam.position.lerp(boomRay, ease);
      cam.lookAt(x + (mx - x) * ease, 0.72 + (w ? 0.26 : 0.52) * ease, z + (mz - z) * ease);
      const jolt = (carry.bump || 0) ** 2;
      cam.position.y -= 0.05 * jolt * cos(elapsed * 38);
      cam.rotation.z += 0.006 * jolt * sin(elapsed * 47);
    }
  }
  if(victim&&fight?.takedown?.kind==="roof")cam.lookAt(x,.70,z);
  cam.fov = 59 + 7 * p.air + 4*hit;
  cam.updateProjectionMatrix();
  feedScenes.cameraShot(dt);
  constrainCamera(dt,city.visible ? townGrid : cathedral.active ? hallGrid : null,city.visible || cathedral.active || refuge.inside);
  if(cathedral.active)nave.view();
  street.uniforms.focus.value.set(p.x,p.z,dist(cam.position,p),1);
}
function press() {
  if(feedScenes.active){feedScenes.skip(false);return;}
  if (evolution.bats || mode !== "play" || leap || dragging || predator.moving) return;
  if(cathedral.active)return cathedral.act();
  if(refuge.lock)return;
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
    if (evolution.level(0)>=2 && t.d>(predator.high || predator.snake ? predator.base() : running() ? S.runningPounce : S.pounce)) {
      if (hunger>=96) return notify("Too hungry to bound");
      longNight.used("Bound");
      hunger+=evolution.practised("Bound")?2:4;
    }
    incidentFor(a).strike = true;
    p.dir = f;
    p.yaw += delta(f, p.yaw);
    leap = {
      a,
      cover:p.cover,
      clean: t.clean,
      seen: sense(a).seen,
      time: elapsed,
      x: p.x,
      z: p.z,
      tx: p.x + d * sin(f),
      tz: p.z - d * cos(f),
    };
    p.cover=null;
    prepareGrip(a, leap.tx, leap.tz);
    a.device.visible = false;
    predator.launch(leap);
  } else if (!predator.wait()) p.crouch = !p.crouch;
}
function nearestBody() {
  if(refuge.inside)return null;
  if (!predator.canGrab) return;
  return people
    .filter((a) => a.dead && !a.hidden && dist(a, p) < 2.7 && clear(p, a, 0.02))
    .sort((a, b) => dist(a, p) - dist(b, p))[0];
}
