// Blood that flies, lands and stays. This file only draws. What people can find
// as evidence is still decided in hunger.js.
const DROPS = 220,
  SPOTS = 620;
const dropMesh = new T.InstancedMesh(cube, red, DROPS),
  spotMesh = new T.InstancedMesh(cube, new T.MeshBasicMaterial({ color: 0xc4142a }), SPOTS),
  drops = Array.from({ length: DROPS }, () => ({ on: false })),
  bloodAt = new T.Matrix4(),
  bloodTurn = new T.Quaternion(),
  bloodUp = new T.Vector3(0, 0, 1),
  bloodWay = new T.Vector3(),
  bloodPos = new T.Vector3(),
  bloodSize = new T.Vector3();
let nextDrop = 0,
  nextSpot = 0,
  soaked = 0,
  washing = 0,
  bloodBusy = false;
for (const m of [dropMesh, spotMesh]) {
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(m);
}
function clearBlood() {
  bloodAt.makeScale(0, 0, 0);
  for (let i = 0; i < DROPS; i++) {
    drops[i].on = false;
    dropMesh.setMatrixAt(i, bloodAt);
  }
  for (let i = 0; i < SPOTS; i++) spotMesh.setMatrixAt(i, bloodAt);
  dropMesh.instanceMatrix.needsUpdate = spotMesh.instanceMatrix.needsUpdate = true;
  nextSpot = soaked = washing = 0;
  paintPlayer();
}
// way: direction of the blow. fan: how widely it sprays.
function spray(x, y, z, way, count, speed, fan) {
  if (reduced) count = Math.ceil(count * 0.2);
  for (let i = 0; i < count; i++) {
    const d = drops[(nextDrop = (nextDrop + 1) % DROPS)],
      f = way + (Math.random() - 0.5) * fan,
      s = speed * (0.35 + Math.random() * 0.9);
    Object.assign(d, {
      on: true,
      x,
      y: y + (Math.random() - 0.5) * 0.16,
      z,
      vx: sin(f) * s,
      vz: -cos(f) * s,
      vy: 0.6 + Math.random() * 2.7,
      size: 0.028 + Math.random() ** 2 * 0.062,
    });
  }
  bloodBusy = true;
}
function splat(x, y, z, w, h, d) {
  bloodAt.makeScale(w, h, d).setPosition(x, y, z);
  spotMesh.setMatrixAt(nextSpot, bloodAt);
  spotMesh.instanceMatrix.needsUpdate = true;
  nextSpot = (nextSpot + 1) % SPOTS;
}
function bloodTick(dt) {
  if (bloodBusy) {
    bloodBusy = false;
    drops.forEach((d, i) => {
      if (!d.on) return;
      bloodBusy = true;
      const x = d.x + d.vx * dt,
        z = d.z + d.vz * dt;
      d.vy -= 11 * dt;
      d.y += d.vy * dt;
      let landed = false;
      const wide = d.size * (1.4 + Math.random() * 1.3);
      if (d.y > 0.2 && blocked(x, z, 0.03, d.y)) {
        // Which side of the wall was hit decides how the mark lies.
        const side = blocked(x, d.z, 0.03, d.y),
          run = d.size * (1.5 + Math.random() * 3.4);
        splat(d.x, d.y - run * 0.3, d.z, side ? 0.03 : wide, run, side ? wide : 0.03);
        landed = true;
      } else if (d.y <= 0.075) {
        splat(x, 0.076, z, wide * 1.25, 0.012, wide * 1.25);
        landed = true;
      }
      d.x = x;
      d.z = z;
      if (landed) {
        d.on = false;
        bloodAt.makeScale(0, 0, 0);
      } else {
        const v = hypot(d.vx, d.vy, d.vz);
        bloodWay.set(d.vx / v, d.vy / v, d.vz / v);
        bloodTurn.setFromUnitVectors(bloodUp, bloodWay);
        bloodAt.compose(
          bloodPos.set(d.x, d.y, d.z),
          bloodTurn,
          bloodSize.set(d.size, d.size, d.size * (1 + v * 0.42)),
        );
      }
      dropMesh.setMatrixAt(i, bloodAt);
    });
    dropMesh.instanceMatrix.needsUpdate = true;
  }
  // Feeding drips. Wounds keep dripping while a messy body is dragged.
  if (victim && feeding && Math.random() < dt * (cleanHit ? 7 : 20))
    spray(
      victim.x - sin(p.dir) * 0.12,
      1.38,
      victim.z + cos(p.dir) * 0.12,
      p.dir + PI * 0.5,
      cleanHit ? 1 : 3,
      0.7,
      5,
    );
  if (victim && feeding) stainPlayer(dt * (cleanHit ? 0.05 : 0.11));
  // Crouching still in a puddle washes most of it away.
  if (soaked > 0.05 && p.wet && p.low > 0.6 && !victim && !dragging && p.speed < 0.2) {
    washing += dt;
    if (washing > 0.5) notify("Washing off the blood");
    if (washing > 2.4) {
      soaked = washing = 0;
      paintPlayer();
      sound.step(true, 0);
      notify("Clean enough");
    }
  } else washing = 0;
}
function impactBlood(a, clean) {
  const f = p.dir;
  spray(a.x, 1.42, a.z, f, clean ? 26 : 62, clean ? 2.1 : 4.6, clean ? 1.1 : 1.7);
  if (!clean) spray(a.x, 1.35, a.z, f + PI, 16, 1.7, 2.6);
  stainPlayer(clean ? 0.16 : 0.5);
  sound.puff(520, 0.16, clean ? 0.16 : 0.34, undefined, 0.8);
}
function stainPlayer(amount) {
  const before = Math.floor(soaked * 12);
  soaked = clamp(soaked + amount * (reduced ? 0.35 : 1));
  if (Math.floor(soaked * 12) !== before) paintPlayer();
}
// Hands first, then sleeves and face, then the coat.
function paintPlayer() {
  const rig = originalPlayer && p.model !== originalPlayer ? originalPlayer : p.model;
  for (const [m, start, most] of rig.stainable || []) {
    m.userData.plain ??= m.material.color.getHex();
    m.material.color.setHex(
      mixColor(m.userData.plain, 0x9c0f20, clamp((soaked - start) * 2.6) * most),
    );
  }
}
// Being covered in blood is hard to explain, unless it comes with the job.
function bloodLook() {
  return soaked > 0.45 && !hasPerk(3) ? 1 + soaked * 0.3 : 1;
}
