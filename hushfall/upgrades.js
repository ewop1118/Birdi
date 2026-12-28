// Heartbeat sense, level one
let beat = 0;
function heartbeat(dt) {
  let near = 22,
    who = null;
  for (let a of people) {
    if (a.dead || a.gone) continue;
    sound.passer(a);
    if (!a.spared && dist(a, p) < near) near = dist((who = a), p);
  }
  if (hunter) sound.passer(hunter, 1.5);
  const v = (1 - near / 22) ** 2;
  beat -= dt;
  if (beat <= 0) {
    beat = 1.22 - 0.62 * v;
    // A frightened heart races.
    if (who?.fear > 0) beat *= 0.62;
    sound.heart(v, who ? 0.7 * sin(angle(p, who) - p.yaw) : 0);
    $("pulse").style.opacity = v * 0.65;
  }
  if (beat < 1.07 - 0.62 * v) $("pulse").style.opacity = 0;
  if (sound.city) sound.city.gain.value = 0.15 - 0.11 * p.low;
}
