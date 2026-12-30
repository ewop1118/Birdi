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
  stopLife(a);
  sound.tone(95, 38, 0.25, 0.45);
  if (!l.clean) {
    raise(22, "Struggle", a);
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
  a.check = null;
  a.sitting = a.speed = 0;
  a.dir = p.dir;
  a.look = 0;
  a.phone = false;
  a.low = 0;
  grip = l.clean ? 3 : 2;
  if (evolution.level(0) && hunger<98) {
    longNight.used("Claws");
    grip += evolution.practised("Claws") ? 1.5 : 1;
    hunger += 2;
  }
  fight = {
    max: grip, seen: l.seen, remaining: l.clean ? 1 + Math.floor(Math.random()*2) : Infinity,
    wait: .12 + Math.random()*.22, idle: l.clean ? 5 : 2.6,
    side: 0, lean: 0, boost: 0, answer: 0, feedback: ""
  };
  progress = 0;
  feeding = false;
  const choreography=takedowns.start(l);
  pose(p,0);
  pose(a,0);
  impactBlood(bitePoint, l.clean);
  notify(l.clean ? "Unseen • hold Feed" : "Struggling • hold Feed");
  feedScenes.attack(a,choreography);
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
  if (gain>0) {
    echoes.taste(a);
    borrowedVoice.remember(a,dead);
  }
  bonus += extra;
  const before=blood;
  blood += gain;
  predator.replenish(.55*gain/S.spare);
  hunger = Math.max(0, hunger - gain * 0.62);
  a.fallTime = elapsed;
  a.messy = !cleanHit;
  takedowns.exit(a,dead?"dead":"spared");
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
  feedScenes.ending(a,dead,before);
}
let fight;
function breakGrip() {
  const a = victim;
  victim = null;
  feeding = false;
  progress = 0;
  takedowns.exit(a,"escape");
  a.safe = 2;
  const screamed = cry(a, fight.seen);
  panic(a, 0, "Escape", incidentFor(a), false);
  notify(screamed ? "Screamed and fled" : "Broke free");
}
function drink(dt) {
  const f = fight;
  if (!feeding) {
    if ((f.idle -= dt) <= 0) breakGrip();
    return;
  }
  f.wait -= dt;
  f.boost = Math.max(0, f.boost-dt);
  if (!f.side && f.remaining && f.wait <= 0) {
    f.remaining--;
    f.side = Math.random() < .5 ? -1 : 1;
    f.answer = 0;
    f.wait = f.lead = .49 + .24*progress + Math.random()*.07;
    f.feedback = "";
  }
  if (f.side) {
    const input = stick.x + Number(!!keys.KeyD) - Number(!!keys.KeyA);
    if (Math.abs(input) > .43) f.answer = Math.sign(input);
    f.lean = f.side * (1-f.wait/f.lead);
    if (f.wait <= 0) {
      if (f.answer === -f.side) {
        f.boost = .46;
        f.feedback = "Braced";
        grip = Math.min(f.max, grip+.5);
      } else {
        grip--;
        cleanHit = false;
        f.feedback = "Slipping!";
        sound.tone(135,42,.21,.32);
        raise(8,"Struggle",victim);
        predator.struggle();
        if (grip <= 0) return breakGrip();
      }
      f.side = 0;
      f.wait = .18 + Math.random()*.22 + progress*.38;
    }
  } else f.lean *= Math.exp(-dt*10);
  if (progress > .22) {
    lastThought(victim);
    if(feedScenes.familiar(victim))return;
  }
  progress += dt * (f.boost ? 1.42 : 1) / (S.drink * (1 - .53*hunger/100));
  if (progress >= 1) finishFeed(true);
}
function release() {
  if(feedScenes.active?.choice){feeding=false;return;}
  if (feeding && victim && mode === "play") finishFeed(false);
  feeding = false;
}
