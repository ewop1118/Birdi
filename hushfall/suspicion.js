// An attack owns its sound, witnesses, blood, body and any later scream.
let suspicion = 0,
  hunter = null,
  exposure = 0,
  report = null,
  lastAlarm = -Infinity,
  concealed = 0,
  hunterBack = 0;
let alarmGroup = null,
  warningGlow = 0;
function captureRate(distance) {
  const far = clamp((distance - 3) / (S.beamRange - 3));
  return S.catchTime / (S.catchTime + (S.distantCatch - S.catchTime) * far);
}
// Forecast the fringe of a sweep. If a corner suddenly opens, warn before
// acquiring the player even if there was no visible fringe.
function hunterSight(a, dt) {
  if (!a) {
    warningGlow = 0;
    return false;
  }
  const d = dist(a, p),
    off = Math.abs(delta(a.dir, angle(a, p)));
  const fringe =
    d < S.warningRange && off < S.halfAngle + 0.46 && clear(a, p, 0.04, 1.2);
  const lit = (!predator.clinging || predator.looksUp(a)) && !inCoverFrom(a,d) && fringe && d < S.beamRange && off < S.halfAngle;
  if (fringe) {
    if (a.noticeTime === null) {
      a.noticeTime = 0;
      if (elapsed >= a.nextTone) {
        sound.warn();
        a.nextTone = elapsed + 1.6;
      }
    }
    a.noticeTime += dt;
    a.clearTime = 0;
  } else if ((a.clearTime += dt) > 0.33) a.noticeTime = null;
  const acquired = !evolution.bats && lit && a.noticeTime >= S.warningLead;
  if(acquired)a.sawUntil=elapsed+3;
  let strength = fringe
    ? acquired
      ? 0.42
      : 0.72 + 0.23 * sin(elapsed * 12)
    : 0;
  warningGlow += (strength - warningGlow) * Math.min(1, dt * 18);
  return acquired;
}
function bonusDanger(a) {
  const incident = incidentFor(a);
  raise(S.bonusAlarm, "Extra feeding", a, incident);
  report = { x: p.x, z: p.z };
  if (!hunter) deployHunter();
  notify("Bonus feed · Hunter alerted");
}
function nearbyIncident(a) {
  // A single burst of running can alarm a group at once.
  if (
    alarmGroup &&
    elapsed - alarmGroup.start < 1.5 &&
    dist(alarmGroup, p) < 7
  ) {
    a.incident = alarmGroup.incident;
  } else
    alarmGroup = { x: p.x, z: p.z, start: elapsed, incident: incidentFor(a) };
  return a.incident;
}
function incidentFor(a) {
  if (!a.incident || (!a.incident.strike && elapsed - a.incident.last > 10)) {
    a.incident = { charged: 0, last: elapsed };
  }
  return a.incident;
}
function raise(points, msg, where, incident = incidentFor(where)) {
  let n = Math.max(0, Math.min(points, S.incidentCap - incident.charged));
  incident.charged += n;
  incident.last = elapsed;
  if (!n) return;
  if (msg==="Blood discovered" || msg==="Body discovered") cityWatch.clue(where,"discovery");
  lastAlarm = elapsed;
  concealed = 0;
  suspicion = Math.min(100, suspicion + n);
  report = { x: where.x, z: where.z };
  notify(msg + "  +" + n);
  if (suspicion >= S.hunter + (hasPerk(4) ? 14 : 0) && !hunter && elapsed >= hunterBack) deployHunter();
}
function removeActor(a) {
  if (!a) return;
  scene.remove(a.model.root);
  a.model.root.traverse((m) => {
    if (m.material && m.material !== outline) m.material.dispose();
    if (
      m.geometry &&
      m.geometry !== cube &&
      !m.geometry.userData.shared &&
      !m.isSprite
    )
      m.geometry.dispose();
  });
}
// Fan and beam share their clipping distances with the occlusion test.
const slices = 32;
function lampFan(a) {
  const geo = new T.BufferGeometry(),
    xyz = new Float32Array((slices + 2) * 3),
    indices = [];
  for (let i = 1; i <= slices; i++) indices.push(0, i, i + 1);
  geo.setAttribute(
    "position",
    new T.BufferAttribute(xyz, 3).setUsage(T.DynamicDrawUsage),
  );
  geo.setIndex(indices);
  const mat = new T.MeshBasicMaterial({
    color: 0xffdf83,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    opacity: 0.31,
    blending: T.AdditiveBlending,
  });
  let floor = new T.Mesh(geo, mat);
  let beam = new T.Mesh(geo.clone(), mat.clone());
  beam.material.opacity = 0.082;
  a.model.root.add(floor, beam);
  floor.frustumCulled = beam.frustumCulled = false;
  let bulb = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xffefad,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bulb.position.set(0, 1.43, -0.4);
  bulb.scale.setScalar(2);
  a.model.root.add(bulb);
  a.fan = floor;
  a.beam = beam;
}
function pointBeam(a) {
  let pos = a.fan.geometry.attributes.position,
    volume = a.beam.geometry.attributes.position;
  pos.setXYZ(0, 0, 0.053, 0);
  volume.setXYZ(0, 0, 1.43, -0.36);
  for (let i = 0; i <= slices; i++) {
    let theta = S.halfAngle * ((2 * i) / slices - 1);
    let dx = sin(a.dir + theta),
      dz = -cos(a.dir + theta),
      r = S.beamRange;
    for (let b of walls) {
      if (b.h <= 1.2) continue;
      let x = dx || 1e-7,
        z = dz || 1e-7,
        xx = (b.x - a.x) / x,
        zz = (b.z - a.z) / z,
        u = (b.w + 0.04) / Math.abs(x),
        v = (b.d + 0.04) / Math.abs(z);
      let t = Math.max(0, xx - u, zz - v);
      if (t < Math.min(r, xx + u, zz + v)) r = t;
    }
    for (let attr of [pos, volume])
      attr.setXYZ(i + 1, sin(theta) * r, 0.053, -cos(theta) * r);
  }
  pos.needsUpdate = volume.needsUpdate = true;
  a.fan.material.color.set(a.tracking ? 0xff6041 : 0xffdd87);
}
function deployHunter() {
  // Comes in from round a corner, a street or so away, never into plain view.
  const far = nodes.filter((n) => n.links.length && n.z < 24 && dist(n, p) > 22 && dist(n, p) < 36);
  const unseen = far.filter((n) => !clear(n, p, 0.04, 1.2));
  const pool = unseen.length ? unseen : far.length ? far : nodes.filter((n) => dist(n, p) > 13);
  const spawn = pool[Math.floor(Math.random() * pool.length)] || nodes[0];
  hunter = {
    x: spawn.x,
    z: spawn.z,
    dir: angle(spawn, report),
    model: person(0x544734, false, 6),
    noticeTime: null,
    clearTime: 0,
    nextTone: 0,
    speed: 0,
  };
  lampFan(hunter);
  notify("Hunter on patrol");
}
function search(dt) {
  let a = hunter;
  const seen = hunterSight(a, dt);
  const quiet =
    !victim &&
    !leap &&
    !dragging &&
    p.speed <= S.creep + 0.01 &&
    !(p.wet && p.speed > 0.1);
  const observed = people.some(
    (o) => !o.dead && !o.gone && !o.dazed && sense(o).seen,
  );
  const hidden =
    !seen &&
    !observed &&
    quiet &&
    (p.cover || p.lit < lightField.exposed || (!!a && !clear(a, p, 0.04, 1.2)));
  concealed = hidden ? concealed + dt : 0;
  if (concealed > S.hideDelay && elapsed - lastAlarm > S.hideDelay)
    suspicion = Math.max(0, suspicion - S.decay * dt);
  if (!a) return;
  let heard = (running() || predator.loud) && sense(a).noise > 0.18;
  exposure = clamp(
    exposure + dt * (seen ? captureRate(dist(a, p)) : -1.5),
    0,
    S.catchTime,
  );
  if (exposure >= S.catchTime) return end("Caught");
  a.tracking = seen;
  a.speed = 0;
  if (seen || heard || report) {
    a.goal = seen || heard ? { x: p.x, z: p.z } : report;
    a.sweep = 0;
    a.scanning = false;
    report = null;
  }
  if (!a.scanning) {
    if (
      dist(a, a.goal) < (seen ? 1.15 : 0.32) ||
      walk(a, a.goal, seen ? 3.25 : 2.25, dt)
    ) {
      a.scanning = true;
      a.center = a.dir;
      a.speed = 0;
    }
    if (seen) a.dir = angle(a, p);
  } else {
    a.sweep += dt;
    a.dir = a.center + Math.PI * sin(a.sweep * 0.72);
    if (
      (a.sweep >= S.searchTime * (hasPerk(4) ? 0.65 : 1) && concealed > 2) ||
      a.sweep > S.searchTime * 2
    ) {
      removeActor(a);
      hunter = null;
      hunterBack = elapsed + S.hunterRest;
      exposure = warningGlow = 0;
      notify("Hunter gave up");
      return;
    }
  }
  pose(a, dt);
}
