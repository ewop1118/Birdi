/* Gladiator · combat/wildview.js: what you see and hear of an animal in the arena beyond the animal: its voice, the dust behind it, the net over it */
(function (GL) {
  "use strict";
  const V = (GL.WildView = {}), R = Math.random, S = Math.sin, B = () => GL.BEASTS, SZ = {};
  const size = (f) => SZ[f.beast] || (SZ[f.beast] = GL.Fauna.size(f.beast));
  /* where a blow lands on it, how much room it takes, and the shadow it throws */
  V.spot = (f, end) => { const z = size(f); return end ? [10, z[1] * 0.4] : [z[0] * 0.2 - 12, z[1]]; };
  V.room = (a, b) => Math.max(...[a, b].map((f) => (f.beast ? size(f)[3] + 42 : 0)), 112);
  V.shadow = (c, f, x, y, s) => { const z = size(f), up = 1 - Math.min(0.4, (f.y || 0) / 130); c.fillStyle = `rgba(30,12,4,${0.36 * up})`; c.beginPath(); c.ellipse(x - 8 * s * f.face, y + 3, z[0] * 1.35 * s * up, (6 + z[1] * 0.06) * s * up, 0, 0, 7); c.fill(); };
  V.name = (f) => B()[f.beast].name;
  V.card = (f) => GL.Fauna.por(f.beast, "beast");
  V.voice = (A, e) => { if (e.mv.k === "roar") return; const b = B()[e.c.beast]; if (e.mv.hv) A(b.cry); else if (R() < 0.55) A(e.c.beast === "bull" ? "snort" : e.c.beast === "boar" ? "grunts" : "growl"); };
  /* k: what the picture lends out: A, call, shake, roar, FX, at, slow, human */
  V.event = (e, k) => {
    const { A, FX, at } = k, c = e.c; if (e.n === "roar") { const w = c.beast === "wolf"; A(w ? "howl" : B()[c.beast].cry); if (!w) { k.shake(0.5, c.face, 0.3); FX.scuff(at(c) + c.face * 70, c.z, c.face, 120); } k.call(c, w ? "The pack answers" : "The " + V.name(c).toLowerCase() + " roars", "#ffb08a", 1); k.roar(0.8, at(c), "gasp"); return true; }
    if (e.n === "crash") { A("crash"); A("boards"); k.shake(0.85, c.face, 0.3); FX.quake(at(c) + c.face * 40, c.z, 1.4); k.call(c, "Into the wall", "#ffd75e", 1); k.roar(1, at(c), "laugh"); k.slow(0.3); return true; }
    return false;
  };
  /* feet, dust, and the ground when something heavy comes down on it */
  V.tick = (f, dt, k) => {
    const m = f.mv, run = m && m.charge && f.state === "attack" && f.t > m.w * 0.55 && f.t < m.w + m.a, big = f.beast === "bull" || f.beast === "bear"; if (m && m.n === "charge" && f.state === "attack" && f.t < m.w * 0.55) { f.paw = (f.paw || 0) + dt; if (f.paw > 0.5) { f.paw = 0; k.A("scrape"); k.FX.scuff(k.at(f) + f.face * 50, f.z, -f.face, 60); } }
    if (run) { f.hoof = (f.hoof || 0) + dt; if (f.hoof > 0.11) { f.hoof = 0; k.A("hoof"); k.FX.dust(k.at(f) - f.face * 40, f.z, big ? 4 : 2, { d: -f.face, w: 30, k: 1 }); if (big) k.shake(0.1, 0, 1); } }
    if (m && m.n === "slam" && f.state === "attack") { if (f.t > m.w && f.boom !== m) { f.boom = m; k.A("down"); k.shake(0.6, 0, 1); k.FX.quake(k.at(f) + f.face * 70, f.z, 1.3); } } else f.boom = 0;
    if (m && m.air && f.state === "attack" && f.t > m.w + m.a && f.lands !== m) { f.lands = m; k.A("thud"); k.FX.dust(k.at(f) + f.face * 30, f.z, 5, { d: f.face, w: 40, k: 1 }); } if (!m) f.lands = 0;
  };
  /* over the top of it: the net, or the stars it is seeing. Drawn in its own space */
  V.over = (c, f, T) => {
    const z = size(f), h = z[2], w = z[0] + 16; if (f.state === "netted") { c.strokeStyle = "rgba(226,206,150,.9)"; c.lineWidth = 1.3; c.beginPath(); for (let i = -5; i <= 5; i++) { const x = (i / 5) * w; c.moveTo(x * 0.8 - 8, -h * (1.02 - Math.abs(i) * 0.05)); c.quadraticCurveTo(x * 1.12 - 6 + S(T * 14 + i) * 3, -h * 0.5, x * 1.06 - 6, -3); } for (let j = 0; j < 6; j++) { const y = -h * (0.9 - j * 0.155); c.moveTo(-w * (0.86 + j * 0.04) - 6, y); c.quadraticCurveTo(-6, y + 14, w * (0.86 + j * 0.04) - 6, y); } c.stroke(); }
    if (f.state === "stagger" && f.why === "wall") for (let i = 0; i < 4; i++) { const a = T * 6 + i * 1.57; c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(z[3] * 0.8 + Math.cos(a) * 26, -h - 4 + S(a) * 7, 3.2, 0, 7); c.fill(); }
  };
})(globalThis.GL);
