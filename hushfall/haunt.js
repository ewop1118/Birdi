// The thing that follows you home. Placed along your actual route, so it works
// wherever you turn. "cross", "still", "eyes", "roof" and "shadow" hold the
// camera for a moment. "wall" and "behind" leave you free to miss them.
let leftToWalk = 80,
  measureWalk = 0,
  haunt = null,
  bigShadow = null,
  watcher = null;
const walkNight = () => (story.ch === 1 ? 0 : story.night);
// Metres still to go when each thing happens.
const plans = [
  [[64, "wall"], [43, "cross"], [16, "wall"]],
  [[69, "behind"], [56, "wall"], [40, "cross"], [15, "behind"]],
  [[71, "cross"], [57, "behind"], [41, "wall"], [30, "still"], [17, "eyes"]],
  [[71, "wall"], [62, "still"], [48, "behind"], [36, "wall"], [27, "cross"], [17, "eyes"], [11, "roof"]],
];
function claws() {
  // A tall figure with raised arms and long fingers, as a soft-edged shadow.
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.beginPath();
  g.ellipse(64, 34, 12, 16, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(58, 46);
  g.quadraticCurveTo(38, 50, 36, 66);
  g.lineTo(42, 160);
  g.lineTo(88, 160);
  g.lineTo(92, 66);
  g.quadraticCurveTo(90, 50, 70, 46);
  g.fill();
  g.lineCap = "round";
  g.strokeStyle = "#000";
  for (const s of [-1, 1]) {
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(64 + 24 * s, 62);
    g.lineTo(64 + 42 * s, 76);
    g.lineTo(64 + 46 * s, 44);
    g.stroke();
    g.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(64 + 46 * s, 44);
      g.lineTo(64 + (46 + k * 5) * s, 34 - Math.abs(k));
      g.lineTo(64 + (44 + k * 6) * s, 19 + Math.abs(k) * 4);
      g.stroke();
    }
  }
  return new T.CanvasTexture(c);
}
function shadowPlane() {
  const m = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: claws(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false }),
  );
  m.renderOrder = 2;
  m.visible = false;
  scene.add(m);
  return m;
}
function endHaunt() {
  haunt = null;
  if (bigShadow) bigShadow.visible = false;
  if (watcher) watcher.visible = false;
}
// Where am I heading, and where could something stand?
function heading() {
  const v = route(p, home).find((o) => dist(o, p) > 1.2);
  return v ? angle(p, v) : p.dir;
}
function standing(near, far, f, wide) {
  let best = null,
    top = Infinity;
  for (const n of nodes) {
    const d = dist(n, p);
    if (d < near || d > far) continue;
    const off = Math.abs(delta(angle(p, n), f));
    if (off > wide || !clear(p, n, 0.2, 1)) continue;
    const score = off * 5 + Math.abs(d - (near + far) / 2) * 0.4;
    if (score < top) {
      top = score;
      best = n;
    }
  }
  return best;
}
function coverFrom(n) {
  let best = null,
    top = Infinity;
  for (const m of nodes) {
    const d = dist(m, n);
    if (d < 2 || d > 11 || d > top || clear(p, m, 0.01, 1)) continue;
    top = d;
    best = m;
  }
  return best;
}
// The nearest wall face beside a point a little way ahead.
function wallBeside(n) {
  let best = null,
    top = 6.5;
  for (const b of walls) {
    if (b.h < 6) continue;
    for (const [ax, az, half, reach] of [
      [1, 0, b.d, b.w], [-1, 0, b.d, b.w], [0, 1, b.w, b.d], [0, -1, b.w, b.d],
    ]) {
      const x = b.x + ax * reach,
        z = b.z + az * reach,
        gap = ax ? (n.x - x) * ax : (n.z - z) * az,
        along = ax ? n.z - b.z : n.x - b.x;
      if (gap < 0.5 || gap > top || Math.abs(along) > half - 1.2) continue;
      top = gap;
      best = { x: ax ? x : n.x, z: az ? z : n.z, ax, az };
    }
  }
  return best;
}
// The best stretch of brick on screen: close, lit, and not edge-on.
function wallInView() {
  let best = null,
    top = 0;
  for (const n of nodes) {
    const d = dist(n, p);
    if (d < 3 || d > 13 || Math.abs(delta(angle(p, n), p.yaw)) > 0.7) continue;
    const w = wallBeside(n);
    if (!w) continue;
    const at = { x: w.x + w.ax * 0.45, z: w.z + w.az * 0.45 },
      far = dist(at, p),
      off = Math.abs(delta(angle(p, at), p.yaw));
    if (far > 13 || far < 3 || off > 0.55 || !clear(p, at, 0.01, 2)) continue;
    // How squarely the wall faces me.
    const square = Math.abs(((p.x - at.x) * w.ax + (p.z - at.z) * w.az) / far),
      score = square * 1.5 + lightAt({ ...at, low: 0 }) * 1.2 + (1 - off) - far * 0.05;
    if (square > 0.22 && score > top) {
      top = score;
      best = w;
    }
  }
  return best;
}
function look_(kind, pos, extra = {}) {
  glance = { kind, pos, start: roomTime, ...extra };
  eyes.visible = kind === "eyes";
  eyes.position.set(...pos);
  Object.assign(shadeActor, { x: pos[0], z: pos[2], speed: 0, dir: angle({ x: pos[0], z: pos[2] }, p), path: [], dest: null });
  shadeActor.model.root.visible = kind !== "eyes";
  sound.tone(255, 51, 0.85, 0.11);
}
// Returns true once the event has begun.
function beginHaunt(kind) {
  const f = heading();
  if (kind === "cross" || kind === "still") {
    const n = standing(7, 12.5, f, 0.5),
      away = n && coverFrom(n);
    if (!n || (kind === "cross" && !away)) return false;
    say(
      kind === "still"
        ? "It isn’t moving. It’s waiting for me to."
        : ["Just someone going home. Same as me.", "Is someone waiting for me?", "It knew which way I’d come.", "It isn’t hiding any more."][walkNight()],
      4,
    );
    look_(kind, [n.x, 0, n.z], { away });
    return true;
  }
  if (kind === "eyes") {
    if (!clear(p, { x: -6.7, z: -0.46 }, 0.05, 6)) return false;
    say("That window was boarded up.");
    look_(kind, [-6.8, 5, -0.46]);
    return true;
  }
  if (kind === "roof") {
    if (p.x > 5.5) return false;
    say("Up there. On the roof.");
    look_(kind, [6.22, 13.13, clamp(p.z + 2, 4, 15)]);
    return true;
  }
  if (kind === "shadow") {
    if (p.x > 3) return false;
    say("I heard my name.");
    sound.scrape();
    look_(kind, [-4.8, 0, 14]);
    return true;
  }
  if (kind === "wall") {
    const w = wallInView();
    if (!w) return false;
    bigShadow ??= shadowPlane();
    bigShadow.scale.set(5, 6.2, 1);
    bigShadow.rotation.y = atan2(w.ax, w.az);
    haunt = { kind, start: roomTime, wall: w, way: Math.random() < 0.5 ? 1 : -1 };
    sound.tone(74, 46, 2.2, 0.16, 0, "triangle");
    say(["A trick of the lamps.", "That wasn’t my shadow.", "Too tall. Far too tall.", "It’s keeping pace with me."][walkNight()], 3.4);
    return true;
  }
  if (kind === "behind") {
    const n = standing(5, 10, f + PI, 0.8);
    if (!n) return false;
    haunt = { kind, start: roomTime, seen: 0 };
    Object.assign(shadeActor, { x: n.x, z: n.z, speed: 0, path: [], dest: null });
    shadeActor.model.root.visible = true;
    sound.follow(3);
    say(walkNight() === 1 ? "Footsteps. Right behind me." : "Don’t look back.", 3.4);
    return true;
  }
}
function stepHaunt(dt) {
  if ((measureWalk -= dt) <= 0) {
    measureWalk = 0.4;
    let l = 0,
      q = p;
    const way = route(p, home);
    for (const v of way) {
      l += dist(q, v);
      q = v;
    }
    if (way.length) leftToWalk = l;
  }
  // The first walk home is only a walk. The second has one other person in it.
  const plan = story.day === 1 ? [] : story.day === 2 ? [[43, "cross"]] : plans[walkNight()].slice();
  if (walkNight() && story.sanity < 65) plan.push([7, "shadow"]);
  const next = plan[story.event];
  if (next && !glance && !haunt && leftToWalk <= next[0] && leftToWalk > 4) {
    // Try for a few metres. If the street never allows it, let it go.
    if (!beginHaunt(next[1]) && leftToWalk < next[0] - 9) story.event++;
  }
  if (!haunt) return;
  const t = roomTime - haunt.start,
    finish = () => {
      if (haunt.kind === "behind") shadeActor.model.root.visible = false;
      if (haunt.kind === "wall") bigShadow.visible = false;
      haunt = null;
      story.event++;
      if (walkNight()) story.sanity = Math.max(0, story.sanity - 5);
    };
  if (haunt.kind === "wall") {
    // It slides along the brick, growing as it goes.
    const w = haunt.wall,
      s = (t / 3.4 - 0.5) * 4.6 * haunt.way,
      grow = 0.86 + t * 0.09;
    bigShadow.visible = true;
    bigShadow.scale.set(4.6 * grow, 5.9 * grow, 1);
    bigShadow.position.set(w.x + w.ax * 0.4 + w.az * s, 2.95 * grow, w.z + w.az * 0.4 + w.ax * s);
    bigShadow.material.opacity = 0.82 * clamp(Math.min(t * 1.8, (3.4 - t) * 1.8));
    if (t > 3.4) finish();
    return;
  }
  // It keeps its distance until you turn around.
  const a = shadeActor,
    d = dist(a, p);
  a.speed = 0;
  if (d > 7.5) {
    if (!haunt.to || dist(haunt.to, p) > 2) haunt.to = { x: p.x, z: p.z };
    walk(a, haunt.to, Math.min(5, 1.5 + d * 0.35), dt);
  } else a.dir = angle(a, p);
  if (Math.abs(delta(angle(p, a), p.yaw)) < 0.62 && clear(p, a, 0.02, 1)) haunt.seen += dt;
  if (haunt.seen > 0.42 || d < 2.4) {
    sound.scrape();
    sound.tone(300, 48, 0.9, 0.14);
    say("There was someone. Right there.", 3);
    finish();
  } else if (t > 9) finish();
}
// The last thing you see at work on the first night, in the window by the door.
function windowWatcher(dt) {
  if (story.ch !== 1 || story.day !== 3 || story.peeked || story.served.filter(Boolean).length < 4) return;
  watcher ??= shadowPlane();
  story.peek = (story.peek || 0) + dt;
  const t = story.peek - 0.5;
  if (t < 0) return;
  if (!watcher.visible) {
    watcher.visible = true;
    sound.tone(210, 52, 1.2, 0.1);
  }
  watcher.scale.set(1.5, 1.95, 1);
  watcher.rotation.y = 0;
  watcher.position.set(4.62, 1.86, -3.37);
  watcher.material.opacity = 0.93 * clamp(Math.min(t * 2, (4.2 - t) * 4));
  if (t > 1.2 && !story.peekSaid) {
    story.peekSaid = true;
    say("Someone’s at the window.", 3);
  }
  if (t > 4.2) {
    watcher.visible = false;
    story.peeked = true;
    persist();
  }
}
