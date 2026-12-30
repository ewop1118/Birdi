const angle = (a, b) => atan2(b.x - a.x, a.z - b.z),
  delta = (a, b) => atan2(sin(a - b), cos(a - b));
// light.js holds what every lamp and window reaches. Nothing here guesses.
function lightAt(a) {
  if(typeof refuge!=="undefined" && refuge.inside)return refuge.light(a);
  const v = city.visible ? lightField.at(a) : spill(a);
  // Passing headlights find you wherever you are.
  return typeof headlight === "function" ? Math.max(v, headlight(a)) : v;
}
// Memories and the nave borrow the lamps without the town's walls.
function spill(a) {
  let v = 0;
  for (const l of lamps) v = Math.max(v, Math.exp(-0.044 * dist(a, { x: l.x, z: l.y }) ** 2));
  return v;
}
function sense(a) {
  let d = dist(a, p),
    facing = cos(a.dir - (a.look || 0) - angle(a, p)),
    fog = 1 - d * S.fog * 0.55;
  let sight =
    S.vision *
    // Lamplight carries you down the street. Darkness keeps you close.
    (0.36 + 0.84 * p.lit) *
    (p.speed < 0.15 && p.lit < lightField.exposed ? 0.82 : 1) *
    (1 - 0.41 * p.low) *
    (1 + 0.075 * p.speed) *
    fog;
  if (mode === "play" && predator.high) sight *= predator.looksUp(a) ? .76 : .09;
  let seen =
    d < sight &&
    facing > (a.phone ? 0.73 : 0.37) &&
    clear(a, p, 0.02, p.low > 0.5 ? 0.7 : 1.3);
  let sound =
    S.hearing * (p.speed / S.run) ** 0.82 * (1 - 0.68 * p.low) +
    (p.wet && p.speed > 0.2 ? 4 : 0);
  if (mode === "play" && !dragging) {
    if (victim && predator.loud) sound=9;
    else if (predator.snake) sound = 0;
    else if (predator.loud) sound = Math.max(sound, 9);
    else if (streetPowers.silent()) sound=0;
    else if (quayWeather.sheltered()) sound *= .55;
  }
  if (mode==="play" && inCoverFrom(a,d)) {seen=false;sound*=.1;}
  if (refuge.inside && a.task==="sleep")seen=false;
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
  if (predator.high || predator.snake) return predator.base()+extra;
  return (running() ? S.runningPounce : S.pounce)+extra;
}
function choose() {
  let best = null;
  for (let a of people) {
    if (a.dead || a.spared || a.safe > 0 || a === victim) continue;
    let d = dist(p, a),
      off = Math.abs(delta(angle(p, a), viewYaw()));
    if (d > S.pounce + 6 || (!predator.clinging && off > 1.06 && d > 1.15) || !predator.path(a,d))
      continue;
    if (!best || d + off * 3 < best.score)
      best = {
        a,
        d,
        score: d + off * 3,
        clean:
          (p.cover || predator.high || predator.coiled || (!predator.snake && cos(a.dir - (a.look || 0) - angle(a, p)) < -0.38)) &&
          !running() &&
          a.alert < 0.62 &&
          a.fear <= 0 &&
          (predator.coiled || !sense(a).seen) &&
          sense(a).noise < 0.24,
      };
  }
  return best;
}
