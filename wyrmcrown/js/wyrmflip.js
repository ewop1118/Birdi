/* Wyrmcrown · js/wyrmflip.js: when a dragon is drawn, and what is kept of it.
   A machine that can draw one in a few thousandths of a second draws it afresh as it moves, and every pose runs into the next.
   One that cannot gets a book of pictures instead: every move is acted out while the armies line up, and a fight then costs one picture a frame. */
(function (GL, WY) {
  "use strict";
  const Dr = WY.Dragon, Li = WY.Life, Ink = WY.Ink, { clamp, lerp } = GL.U, S = Math.sin, C = Math.cos, PI = Math.PI, max = Math.max, Fl = (WY.Flip = {}), flat = Dr.draw, act = Li.fight, SIDE = 0.42;
  Dr.cycle = (L, run = 1) => Ink.step(L, run); Dr.size = () => {}; Dr.fore = () => 8; const warm = Dr.warm; Dr.warm = (L) => { if (!Ink.ready()) warm(L); };
  /* a copy of what was just drawn. into: a sheet to use again, so that a dragon on the move does not leave a trail of old ones */
  const picture = (L, p, K, most, into) => { const r = Ink.paint(L, p, K, most); if (!r) return null; const q = into || document.createElement("canvas"); if (q.width < r.w || q.height < r.h || !into) { q.width = into ? Math.ceil(r.w / 96) * 96 : r.w; q.height = into ? Math.ceil(r.h / 96) * 96 : r.h; } const c = q.getContext("2d"); c.globalCompositeOperation = "copy"; c.drawImage(r.cv, 0, r.sy, r.w, r.h, 0, 0, r.w, r.h); c.globalCompositeOperation = "source-over"; return { q, w: r.w, h: r.h, K: r.K, x: r.x, y: r.y, m: r.m }; };

  /* ---- the moves ---- [state, how many pictures, how long it lasts]. loop: what goes round. The rest are acted from standing */
  const AIR = { fly: { st: "circle", n: 18, loop: "flap" }, glide: { st: "aim", n: 1, set: { glide: 1 } }, burn: { st: "strafe", fire: 1, n: 6, loop: "flap" }, rise: { st: "rise", n: 8, loop: "flap" }, land: { st: "land", n: 8, loop: "flap" } },
    LAND = { stand: { st: "idle", n: 8, loop: "breath", T: 5.7 }, walk: { st: "prowl", walking: 1, n: 14, loop: "walk" }, bite: { st: "bite", n: 12, d: 1.25 }, tail: { st: "tail", n: 10, d: 1.1 }, stomp: { st: "stomp", n: 10, d: 1.1 }, roar: { st: "roar", n: 8, d: 1 }, breath: { st: "breath", n: 8, d: 1.2 }, blow: { st: "breath", fire: 1, n: 6, loop: "breath", T: 3.7 }, spent: { st: "spent", n: 6, d: 0.8 }, stun: { st: "spent", stun: 1, n: 3, loop: "breath", T: 0.7 }, wake: { st: "wake", n: 8, d: 1.9 }, fall: { st: "fall", n: 4, loop: "breath", T: 0.9 }, dying: { st: "dying", n: 11, d: 2.4 } };
  const MOVES = { ...AIR, ...LAND };
  const pose = (L, name, i) => { const M = MOVES[name], air = AIR[name] || name === "fall", D = { st: M.st, t: 0, x: 0, face: 1, alt: air ? 300 : 0, hp: name === "dying" ? 0 : 1, max: 1, fire: M.fire, stun: M.stun || 0, walking: M.walking || 0, flash: 0 }, o = {}, h = { x: 420 }, dt = 1 / 30; let T = 2, p = null;
    if (M.loop) { D.t = 1; for (let k = 0; k < 40; k++) { if (M.loop === "breath") T = 2 + ((k - 39) * dt) + (i / M.n) * M.T; o.x = undefined; p = act(D, L, o, dt, T, h); } p = { ...p, ...(M.set || {}) }; const u = (i / M.n) * 2 * PI; if (M.loop === "flap") p.flap = u; if (M.loop === "walk") { p.walk = u; p.run = 0.72; } p.t = M.loop === "breath" ? T : 2; }
    else { /* stand still first, then do it */ const E = { ...D, st: "idle", hp: 1 }; for (let k = 0; k < 30; k++) { T += dt; p = act(E, L, o, dt, T, h); } const at = (i / max(1, M.n - 1)) * M.d; for (let k = 0; D.t < at - 1e-6; k++) { D.t = Math.min(at, D.t + dt); T += dt; o.x = undefined; p = act(D, L, o, dt, T, h); } p = { ...p }; }
    p.pitch = p.bank = 0; p.yaw = SIDE; p.hurt = 0; p.lunge = 0; p.fireAt = null; if (!air) p.fly = 0; return p; };
  const key = (L) => [L.id, L.age, L.size, L.hide, L.mem, WY.Gl.light].join();
  /* no more than the machine can hold. What was used longest ago goes first, and is painted again if it is ever wanted */
  let held0 = 0; const size = (f) => (f ? (f.q.width * f.q.height) / 262144 : 0), all = new Map(), drop = (n, f) => { all.delete(n); held0 -= size(f); if (f) f.q.width = f.q.height = 0; };
  const leaf = (L, name, i) => { const id = key(L) + "/" + name + i; let f = all.get(id); if (f !== undefined) { all.delete(id); all.set(id, f); return f; } f = picture(L, pose(L, name, i), Fl.K, Fl.most); all.set(id, f); held0 += size(f); while (held0 > Fl.cap && all.size > 1) { const [n, o] = all.entries().next().value; drop(n, o); } return f; };
  Fl.most = 900; Fl.K = 1; Fl.live = false; Fl.ready = () => Ink.ready(); Fl.MOVES = MOVES; Fl.pose = pose; Fl.cap = 150; Fl.clear = () => { for (const [n, f] of [...all]) drop(n, f); Fl.live = false; }; Fl.count = () => held0;
  /* how long one really takes, waiting until it is on the paper */
  const speed = (L) => { const T = []; let q = null; for (let i = 0; i < 9; i++) { const t = performance.now(), f = picture(L, pose(L, i % 2 ? "walk" : "fly", i), Fl.K, 1400, q); if (!f) return 99; q = f.q; q.getContext("2d").getImageData(0, 0, 1, 1); T.push(performance.now() - t); } q.width = q.height = 0; return T.slice(3).sort((a, b) => a - b)[3]; };
  Fl.make = async (L, wait, ground) => { if (!Fl.ready()) return; L = { ...L }; if (Fl.force === undefined ? speed(L) < 7 : Fl.force) { Fl.live = true; return; } Fl.live = false; let n = 0; for (const name of ground ? ["wake", "roar", "stand", "walk", "burn", "glide", "fly"] : ["fly", "glide", "burn"]) for (let i = 0; i < MOVES[name].n; i++) { leaf(L, name, i); if (++n % 3 === 0) await wait(); } };

  /* ---- which picture ---- */
  Li.fight = (D, L, o, dt, T, h) => {
    const p = act(D, L, o, dt, T, h); p.flip = null; if (Fl.live || !Fl.ready()) return p; const st = D.st, up = D.alt > 40 || ["strafe", "ridden", "leave", "circle", "aim", "rise"].includes(st); let n = "stand", u = 0; const once = (name) => { n = name; u = clamp(D.t / MOVES[name].d, 0, 1); }, round = (name, v) => { n = name; u = ((v % 1) + 1) % 1; }, fl = p.flap / (2 * PI);
    if (st === "dying" || (D.hp <= 0 && st !== "away")) once("dying"); else if (st === "fall") round("fall", T / 0.9); else if (up || st === "land") { if (D.fire) round("burn", fl); else if (st === "land" || (st === "rise" && D.t < 0.7)) round(st, fl); else if (p.glide > 0.8) n = "glide"; else round("fly", fl); } else if (D.stun > 0) round("stun", T / 0.7); else if (st === "breath" && D.fire) round("blow", T / 3.7); else if (MOVES[st] && MOVES[st].d) once(st); else if (p.run > 0.12) round("walk", p.walk / (2 * PI)); else round("stand", T / 5.7);
    const M = MOVES[n]; p.flip = [n, M.loop ? Math.floor(u * M.n) % M.n : Math.round(u * (M.n - 1))]; return p;
  };

  /* the breath of the white one, whatever the weather is */
  const cold = (c, L, p, m) => { const T = performance.now() / 1000, z = L.size, q = Dr.puff("#dcecf6"); if (p.dead > 0.5) return; c.save(); for (let i = 0; i < 4; i++) { const u = (T * 0.32 + i / 4) % 1, a = i % 2 ? m.back : m.mouth, r = (40 + u * 90) * z; c.globalAlpha = S(u * PI) * 0.16; c.drawImage(q, a[0] - r + S(T + i) * 20 * z - u * 40 * z, a[1] - r * 0.6 + u * 60 * z, r * 2, r * 1.2); } c.restore(); };
  const held = new WeakMap(), show = (c, L, p, f) => {
    const z = L.size, turn = p.flip ? max(0.34, C(p.yaw ?? SIDE) / C(SIDE)) : 1, piv = [0, -190 * z], r = p.flip ? (p.pitch || 0) - (p.bank || 0) * 0.18 : 0, at = (q) => { const x = q[0] * turn, y = q[1] - piv[1]; return [x * C(r) - y * S(r), piv[1] + x * S(r) + y * C(r)]; };
    if (!p.noshade) { /* it lies on the ground it stands on: one wide soft shadow, and a hard one under every foot */ const a = p.alt || 0, k = (p.haze ? 0.5 : 1) * c.globalAlpha, w = lerp(430, 560, clamp(p.sp || 0, 0, 1)) * z * (1 + a / 1600), h = 48 * z, q = Dr.puff("#0a0508"); c.save(); c.globalAlpha = k * clamp(0.62 - a / 1100, 0.18, 0.62); c.drawImage(q, -w * 1.05, a - h, w * 2, h * 2); if (a < 20) for (const t of f.m.feet) { const e = clamp(1 - t.up / (50 * z), 0, 1); if (e <= 0) continue; c.globalAlpha = k * 0.7 * e; c.drawImage(q, t.x * turn - 66 * z, (t.near ? 0 : -13 * z) - 13 * z, 150 * z, 24 * z); } c.restore(); }
    c.save(); if (p.haze) c.globalAlpha *= 1 - p.haze * 0.6; if (p.flip) { c.translate(piv[0], piv[1]); c.rotate(r); c.scale(turn, 1); c.translate(-piv[0], -piv[1]); } c.drawImage(f.q, 0, 0, f.w, f.h, f.x, f.y, f.w / f.K, f.h / f.K); c.restore();
    const m = f.m, o = p.flip ? {} : m; if (p.flip) for (const i in m) o[i] = i === "mouth" ? [...at(m.mouth), m.mouth[2] + r] : i === "wrist" || i === "tips" ? m[i].map(at) : Array.isArray(m[i]) && m[i].length === 2 && typeof m[i][0] === "number" ? at(m[i]) : m[i]; if (L.pat === "frost" && z > 0.12 && !WY.Gl.lean) cold(c, L, p, o); return o;
  };
  /* outside a fight: as often as it can afford. It watches what each one costs and spends no more than a quarter of the time on it */
  let cost = 12; Dr.draw = (c, L, p = {}) => {
    if (!Fl.ready()) return flat(c, L, p); if (p.flip) { const f = leaf(L, ...p.flip); return f ? show(c, L, p, f) : flat(c, L, p); }
    const id = p.mem || L, tr = c.getTransform(), K = Math.hypot(tr.a, tr.b), now = performance.now(), k = key(L) + (tr.a < 0) + K.toFixed(1); let e = held.get(id); if (!e || e.k !== k || now - e.t > (Fl.live ? 12 : clamp(cost * 4, 24, 84))) { const f = picture(L, { ...p, mir: tr.a < 0 }, K, WY.Gl.lean ? 760 : 1400, e && e.f.q); if (!f) return flat(c, L, p); const d = performance.now() - now; if (d < 400) cost = lerp(cost, d, 0.2); e = { k, f, t: now }; held.set(id, e); } return show(c, L, p, e.f);
  };
})(globalThis.GL, globalThis.WY);
