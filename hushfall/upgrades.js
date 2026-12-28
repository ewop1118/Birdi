// Heartbeat sense, level one
let beat = 0;
function heartbeat(dt) {
  let near = Math.min(
      22,
      ...people.filter((a) => !a.dead && !a.spared).map((a) => dist(a, p)),
    ),
    v = (1 - near / 22) ** 2;
  beat -= dt;
  if (beat <= 0) {
    beat = 1.22 - 0.62 * v;
    sound.tone(114, 52, 0.2, 0.001 + v * 0.51);
    sound.tone(89, 45, 0.18, 0.001 + v * 0.37, 0.16);
    $("pulse").style.opacity = v * 0.65;
  }
  if (beat < 1.07 - 0.62 * v) $("pulse").style.opacity = 0;
  if (sound.city) sound.city.gain.value = 0.12 - 0.094 * p.low;
}
