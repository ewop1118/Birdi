const angle = (a, b) => atan2(b.x - a.x, a.z - b.z),
  delta = (a, b) => atan2(sin(a - b), cos(a - b));
function lightAt(a) {
  let v = 0;
  for (let l of lamps) {
    // Crates and cars block direct lamplight on the crouched player.
    const lamp = { x: l.x, z: l.y };
    let strength = Math.exp(-0.044 * dist(a, lamp) ** 2);
    if (strength <= v || strength < 0.003) continue;
    let d = dist(a, lamp),
      q = Math.max(0, 1 - 0.19 / Math.max(d, 0.01));
    const near = { x: a.x + (lamp.x - a.x) * q, z: a.z + (lamp.z - a.z) * q };
    if (!clear(a, near, 0.001, a.low > 0.5 ? 0.72 : 1.5)) strength *= 0.18;
    v = Math.max(v, strength);
  }
  // Passing headlights find you wherever you are.
  return typeof headlight === "function" ? Math.max(v, headlight(a)) : v;
}
function sense(a) {
  let d = dist(a, p),
    facing = cos(a.dir - (a.look || 0) - angle(a, p)),
    fog = 1 - d * S.fog * 0.55;
  let sight =
    S.vision *
    (0.51 + 0.63 * p.lit) *
    (1 - 0.41 * p.low) *
    (1 + 0.075 * p.speed) *
    fog;
  if (mode === "play" && predator.high) sight *= .28;
  let seen =
    d < sight &&
    facing > (a.phone ? 0.73 : 0.37) &&
    clear(a, p, 0.02, p.low > 0.5 ? 0.7 : 1.3);
  let sound =
    S.hearing * (p.speed / S.run) ** 0.82 * (1 - 0.68 * p.low) +
    (p.wet && p.speed > 0.2 ? 4 : 0);
  if (mode === "play" && !dragging) {
    if (predator.snake) sound = 0;
    else if (predator.loud) sound = Math.max(sound, 9);
  }
  if (evolution.bats) {seen=false;sound=0;}
  if (!clear(a, p)) sound *= 0.36;
  return {
    seen,
    d,
    noise: clamp(1 - d / (sound || 0.01)),
    strength: seen ? 1 - d / sight : 0,
  };
}
function running() {
  return p.speed > S.walk + 0.5;
}
function pounceRange() {
  const extra=evolution.level(0)>=2 ? 2 : 0;
  if (predator.high) return 6+extra;
  if (predator.snake) return (predator.coiled ? 4 : 1.65)+extra;
  return (running() ? S.runningPounce : S.pounce)+extra;
}
function choose() {
  let best = null;
  for (let a of people) {
    if (a.dead || a.spared || a.safe > 0 || a === victim) continue;
    let d = dist(p, a),
      off = Math.abs(delta(angle(p, a), p.yaw));
    if (d > S.pounce + 6 || (off > 1.06 && d > 1.15) || !predator.path(a,d))
      continue;
    if (!best || d + off * 3 < best.score)
      best = {
        a,
        d,
        score: d + off * 3,
        clean:
          (predator.high || predator.coiled || (!predator.snake && cos(a.dir - (a.look || 0) - angle(a, p)) < -0.38)) &&
          !running() &&
          a.alert < 0.62 &&
          a.fear <= 0 &&
          (predator.coiled || !sense(a).seen) &&
          sense(a).noise < 0.24,
      };
  }
  return best;
}
