let hunger = S.hunger,
  blood = 0,
  bonus = 0,
  spared = 0,
  killed = 0,
  evidence = [],
  feeding = false,
  progress = 0,
  grip = 0,
  cleanHit = false,
  reduced = false;
const stains = new T.Group(),
  red = new T.MeshBasicMaterial({ color: 0xf0182c });
scene.add(stains);
function stain(a, messy) {
  let e = { x: a.x, z: a.z, incident: incidentFor(a) };
  evidence.push(e);
  cityWatch.clue(a,messy?"struggle":"blood");
  let group = new T.InstancedMesh(cube, red, messy ? 60 : 14);
  stains.add(group);
  group.position.set(a.x, 0.081, a.z);
  for (let i = 0; i < (messy ? 60 : 14); i++) {
    let m = new T.Mesh(cube, red),
      r = (messy ? 1.02 : 0.45) * Math.random() ** 0.8,
      f = Math.random() * 6.28;
    let w = (messy ? 0.44 : 0.23) * (1 - r) * (0.6 + Math.random());
    m.scale.set(w, 0.012, w * 0.84);
    m.position.set(sin(f) * r, 0, cos(f) * r);
    if (i >= 48) {
      m.position.set(
        sin(p.dir) * (i - 47) * 0.28 + Math.random() * 0.34,
        0,
        -cos(p.dir) * (i - 47) * 0.28,
      );
      m.scale.set(0.14, 0.012, 0.16);
    }
    m.updateMatrix();
    group.setMatrixAt(i, m.matrix);
  }
  group.scale.setScalar(reduced ? 0.3 : 1);
  e.mesh = group;
  e.time = elapsed;
}
function strike(l) {
  let a = l.a;
  cleanHit = l.clean;
  stain(a, !l.clean);
  impactBlood(a, l.clean);
  stopLife(a);
  sound.tone(95, 38, 0.25, 0.45);
  if (!l.clean) {
    raise(22, cry(a, l.seen) ? "Scream" : "Struggle", a);
    if (!l.height && a.fear > 0 && a.safe < -2 && Math.random() < 0.48) {
      a.safe = 2;
      panic(a, 0, "Escape");
      notify("Escaped • follow quietly");
      return;
    }
  }
  victim = a;
  // Resolve a point-blank contact along a free axis so the two torsos stay distinct.
  if (dist(p, a) < 0.5) {
    for (let turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, PI]) {
      let dir = p.dir + turn,
        to = { x: p.x + 0.53 * sin(dir), z: p.z - 0.53 * cos(dir) };
      if (!clear(p, to, 0.32) || !clear(a, to, 0.32)) continue;
      a.x = to.x;
      a.z = to.z;
      p.dir = p.yaw = dir;
      break;
    }
  }
  if (l.tx === l.x && l.tz === l.z) prepareGrip(a);
  a.speed = 0;
  a.dir = p.dir;
  a.look = 0;
  a.phone = false;
  a.low = 0;
  grip = (l.clean ? 5 : 2.2) + (l.snake ? 0 : 1);
  if (evolution.level(0) && hunger<98) {
    longNight.used("Claws");
    grip += evolution.practised("Claws") ? 3 : 2;
    hunger += 2;
  }
  progress = 0;
  feeding = false;
  notify(l.clean ? "Unseen • hold Feed" : "Struggling • hold Feed");
}
function excessDrink(fraction) {
  return clamp((fraction - S.spareMark) / (1 - S.spareMark));
}
function fatalRisk(fraction) {
  // Roll once, on release. The outcome is independent of display frame rate.
  return excessDrink(fraction) ** 2;
}
function yieldBlood(fraction) {
  return fraction <= S.spareMark
    ? Math.round(S.spare * clamp(fraction / S.spareMark))
    : S.spare + Math.floor((S.kill - S.spare) * excessDrink(fraction) + 1e-8);
}
function finishFeed(full) {
  const a = victim,
    gain = yieldBlood(full ? 1 : progress);
  const dead =
    full || (progress > S.spareMark && Math.random() < fatalRisk(progress));
  const extra = blood >= S.goal ? gain * S.bonusRate : 0;
  if (gain>0) echoes.taste(a);
  bonus += extra;
  blood += gain;
  hunger = Math.max(0, hunger - gain * 0.62);
  a.fallTime = elapsed;
  a.messy = !cleanHit;
  if (dead) {
    a.dead = true;
    layOut(a);
    killed++;
    evidence.push(a);
    notify(
      (full ? "Killed" : "Died on release") +
        " +" +
        gain +
        (extra ? " · +" + extra + " pts" : " blood"),
    );
  } else {
    a.spared = true;
    a.dazed = S.dazed;
    a.device.visible = false;
    a.turn = 0;
    a.memory = !!a.cried;
    spared++;
    a.fear = 0;
    a.alert = 1;
    a.escape = null;
    a.state = "Dazed";
    notify(
      gain
        ? "Spared  +" +
            gain +
            (extra ? " · +" + extra + " pts" : a.memory ? " • remembered" : "")
        : "Spared",
    );
  }
  victim = null;
  feeding = false;
  progress = 0;
}
function drink(dt) {
  if (feeding) {
    if (progress > 0.22) lastThought(victim);
    progress += dt / (S.drink * (1 - (0.53 * hunger) / 100));
    if (progress >= 1) finishFeed(true);
  } else if ((grip -= dt) <= 0) finishFeed(false);
}
function release() {
  if (feeding && victim && mode === "play") finishFeed(false);
  feeding = false;
}
