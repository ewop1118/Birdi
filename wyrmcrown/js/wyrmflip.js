/* Wyrmcrown · js/wyrmflip.js: a dragon in a fight is a book of pictures, not a model.
   Every move it knows is acted out once while the armies are still lining up, painted, inked round the edge like the men are, and kept.
   After that a dragon costs the battle one picture a frame. Anywhere else it is painted a dozen times a second, and the picture is moved about in between. */
(function (GL, WY) {
  "use strict";
  const Dr = WY.Dragon, Li = WY.Life, Dk = WY.Drake, { clamp, lerp } = GL.U, S = Math.sin, C = Math.cos, PI = Math.PI, max = Math.max, min = Math.min, Fl = (WY.Flip = {}), live = Dr.draw, act = Li.fight, SIDE = 0.42;
  const sheet = (w, h) => { const q = document.createElement("canvas"); q.width = max(1, Math.ceil(w)); q.height = max(1, Math.ceil(h)); return q; };
  const RIM = { day: "#fff2d2", dusk: "#ffc08a", night: "#a8c4ff", storm: "#cfdcec", snow: "#ffffff", hall: "#ffc070", yard: "#fff2d2" };
  /* ---- one picture ---- K: pixels to a unit of the world. Painted large, brought down, and finished by hand */
  /* the hand of whoever drew it: a few flat tones instead of a smooth one, the marks of the hide kept, and a pen along every fold, wing-bone and lip */
  let small = null; const drawn = (cv, x0, y0, w, h, e) => {
    const c = cv.getContext("2d"), im = c.getImageData(x0, y0, w, h), d = im.data, n = w * h, f = max(2, Math.round(e * 1.6)), sw = Math.ceil(w / f) + 1, sh = Math.ceil(h / f) + 1, N = sw * sh; if (!small || small.length < N * 2) small = new Float32Array(N * 2 + 64); const A = small.fill(0, 0, N), W = new Float32Array(N);
    /* how light it is, roughly, with the skin left out */ for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4, r = ((y / f) | 0) * sw; x < w; x++, i += 4) if (d[i + 3] > 40) { const j = r + ((x / f) | 0); A[j] += Math.sqrt((d[i] * 0.4 + d[i + 1] * 0.45 + d[i + 2] * 0.15) / 255); W[j]++; } for (let j = 0; j < N; j++) A[j] = W[j] ? A[j] / W[j] : -1;
    const at = (x, y, or) => { const v = A[clamp(y, 0, sh - 1) * sw + clamp(x, 0, sw - 1)]; return v < 0 ? or : v; }, B = new Float32Array(N), I = new Float32Array(N); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const j = y * sw + x, v = A[j]; if (v < 0) { B[j] = -1; continue; } let t = v * 2, k = 2; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { t += at(x + a, y + b, v); k++; } B[j] = t / k; const gx = at(x + 1, y, v) - at(x - 1, y, v), gy = at(x, y + 1, v) - at(x, y - 1, v); I[j] = clamp((Math.hypot(gx, gy) - 0.13) * 6, 0, 1); }
    const TONE = 5, step = (v) => { const u = v * TONE, b = Math.floor(u), r = clamp((u - b - 0.38) / 0.24, 0, 1); return (b + 0.5 + r) / TONE; }, get = (F, x, y, or) => { const X = x / f - 0.5, Y = y / f - 0.5, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, g = (a, b) => { const q = F[clamp(b, 0, sh - 1) * sw + clamp(a, 0, sw - 1)]; return q < 0 ? or : q; }; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { if (d[i + 3] < 8) continue; const own = Math.sqrt((d[i] * 0.4 + d[i + 1] * 0.45 + d[i + 2] * 0.15) / 255), lb = max(0.04, get(B, x, y, own)), mark = clamp((own / lb - 1) * 1.15, -0.4, 0.4), t = step(lb) * (1 + mark), k = clamp(t / max(own, 0.05), 0.3, 1.45) ** 2, ink = 1 - get(I, x, y, 0) * 0.86, m = (d[i] + d[i + 1] + d[i + 2]) / 3; for (let q = 0; q < 3; q++) d[i + q] = clamp((m + (d[i + q] - m) * 1.12) * k, 0, 255) * ink + (1 - ink) * [18, 8, 10][q]; } void n; c.putImageData(im, x0, y0);
  };
  let tmp = null, tmp2 = null; const PAD = 5;
  const picture = (L, p, K, most) => {
    /* once small, to see how much room it takes, is not needed: it says so itself */
    if (!tmp) { tmp = sheet(64, 64); tmp2 = sheet(64, 64); } const Z = L.size, room = [-1300 * Z, -1250 * Z, 2500 * Z, 1950 * Z]; K = min(K, most / (1000 * Z)); const W = Math.ceil(room[2] * K), H = Math.ceil(room[3] * K); if (tmp.width !== W || tmp.height !== H) { tmp.width = W; tmp.height = H; } const c = tmp.getContext("2d", { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(K, 0, 0, K, -room[0] * K, -room[1] * K);
    const lean = WY.Gl.lean; WY.Gl.lean = 1; const m = live(c, L, { ...p, mem: {}, noshade: 1, alt: 0, bake: 1500 }); WY.Gl.lean = lean; if (!m || !m.box) return null; const x0 = max(0, Math.floor((m.box[0] - room[0]) * K) - PAD), y0 = max(0, Math.floor((m.box[1] - room[1]) * K) - PAD), x1 = min(W, Math.ceil((m.box[2] - room[0]) * K) + PAD), y1 = min(H, Math.ceil((m.box[3] - room[1]) * K) + PAD), w = x1 - x0, h = y1 - y0; if (!(w > 4 && h > 4)) return null;
    const q = sheet(w, h), k = q.getContext("2d"), shape = (ctx, dx, dy) => ctx.drawImage(tmp, x0, y0, w, h, dx, dy, w, h), e = clamp(K * 2.1, 0.9, 2.8), lt = WY.Gl.light;
    if (tmp2.width < w || tmp2.height < h) { tmp2.width = max(w, tmp2.width); tmp2.height = max(h, tmp2.height); } const t = tmp2.getContext("2d"), wipe = () => { t.globalCompositeOperation = "source-over"; t.globalAlpha = 1; t.clearRect(0, 0, tmp2.width, tmp2.height); };
    drawn(tmp, x0, y0, w, h, e);
    /* a line of ink all round */ for (let i = 0; i < 8; i++) shape(k, C((i * PI) / 4) * e, S((i * PI) / 4) * e); k.globalCompositeOperation = "source-in"; k.fillStyle = "#12080a"; k.fillRect(0, 0, w, h); k.globalCompositeOperation = "source-over"; shape(k, 0, 0);
    /* the hide itself, pushed: light where the light is, and proper darks */ k.globalCompositeOperation = "source-atop"; wipe(); shape(t, 0, 0); k.globalCompositeOperation = "screen"; k.globalAlpha = 0.12; k.drawImage(tmp2, 0, 0, w, h, 0, 0, w, h); k.globalCompositeOperation = "overlay"; k.globalAlpha = 0.2; k.drawImage(tmp2, 0, 0, w, h, 0, 0, w, h); k.globalCompositeOperation = "source-atop"; k.globalAlpha = 1; const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,226,190,.12)"); g.addColorStop(0.5, "rgba(20,8,20,0)"); g.addColorStop(1, "rgba(20,8,24,.34)"); k.fillStyle = g; k.fillRect(0, 0, w, h);
    /* and the sky along the top of it */ wipe(); shape(t, 0, 0); t.globalCompositeOperation = "destination-out"; shape(t, -e * 0.9, e * 1.5); t.globalCompositeOperation = "source-in"; t.fillStyle = RIM[lt] || RIM.day; t.fillRect(0, 0, w, h); k.globalAlpha = 0.6; k.drawImage(tmp2, 0, 0, w, h, 0, 0, w, h); k.globalAlpha = 1;
    return { q, K, x: x0 / K + room[0], y: y0 / K + room[1], m };
  };

  /* ---- the moves ---- [state, how many pictures, how long it lasts]. loop: what goes round. The rest are acted from standing */
  const AIR = { fly: { st: "circle", n: 16, loop: "flap" }, glide: { st: "aim", n: 1, set: { glide: 1 } }, burn: { st: "strafe", fire: 1, n: 4, loop: "flap" }, rise: { st: "rise", n: 6, loop: "flap" }, land: { st: "land", n: 6, loop: "flap" } },
    LAND = { stand: { st: "idle", n: 6, loop: "breath", T: 5.7 }, walk: { st: "prowl", walking: 1, n: 10, loop: "walk" }, bite: { st: "bite", n: 9, d: 1.25 }, tail: { st: "tail", n: 8, d: 1.1 }, stomp: { st: "stomp", n: 8, d: 1.1 }, roar: { st: "roar", n: 6, d: 1 }, breath: { st: "breath", n: 6, d: 1.2 }, blow: { st: "breath", fire: 1, n: 5, loop: "breath", T: 3.7 }, spent: { st: "spent", n: 5, d: 0.8 }, stun: { st: "spent", stun: 1, n: 3, loop: "breath", T: 0.7 }, wake: { st: "wake", n: 7, d: 1.9 }, fall: { st: "fall", n: 4, loop: "breath", T: 0.9 }, dying: { st: "dying", n: 9, d: 2.4 } };
  const MOVES = { ...AIR, ...LAND };
  const pose = (L, name, i) => { const M = MOVES[name], air = AIR[name] || name === "fall", D = { st: M.st, t: 0, x: 0, face: 1, alt: air ? 300 : 0, hp: name === "dying" ? 0 : 1, max: 1, fire: M.fire, stun: M.stun || 0, walking: M.walking || 0, flash: 0 }, o = {}, h = { x: 420 }, dt = 1 / 30; let T = 2, p = null;
    if (M.loop) { D.t = 1; for (let k = 0; k < 40; k++) { if (M.loop === "breath") T = 2 + ((k - 39) * dt) + (i / M.n) * M.T; o.x = undefined; p = act(D, L, o, dt, T, h); } p = { ...p, ...(M.set || {}) }; const u = (i / M.n) * 2 * PI; if (M.loop === "flap") p.flap = u; if (M.loop === "walk") { p.walk = u; p.run = 0.72; } p.t = M.loop === "breath" ? T : 2; }
    else { /* stand still first, then do it */ const E = { ...D, st: "idle", hp: 1 }; for (let k = 0; k < 30; k++) { T += dt; p = act(E, L, o, dt, T, h); } const at = (i / max(1, M.n - 1)) * M.d; for (let k = 0; D.t < at - 1e-6; k++) { D.t = min(at, D.t + dt); T += dt; o.x = undefined; p = act(D, L, o, dt, T, h); } p = { ...p }; }
    p.pitch = p.bank = 0; p.yaw = SIDE; p.hurt = 0; p.lunge = 0; p.fireAt = null; if (!air) p.fly = 0; return p; };
  const key = (L) => [L.id, L.age, L.size, L.hide, L.mem, WY.Gl.light].join();
/* no more than the machine can hold. What was used longest ago goes first, and is painted again if it is ever wanted */
  let held0 = 0; const size = (f) => (f ? (f.q.width * f.q.height) / 262144 : 0), all = new Map();
  const drop = (n, f) => { all.delete(n); held0 -= size(f); if (f) f.q.width = f.q.height = 0; };
  const leaf = (L, name, i) => { const id = key(L) + "/" + name + i; let f = all.get(id); if (f !== undefined) { all.delete(id); all.set(id, f); return f; } f = picture(L, pose(L, name, i), Fl.K, Fl.most); all.set(id, f); held0 += size(f); while (held0 > Fl.cap && all.size > 1) { const [n, o] = all.entries().next().value; drop(n, o); } return f; };
  Fl.most = 820; Fl.K = 1; Fl.ready = () => !!(Dk && Dk.ready && Dk.ready()); Fl.MOVES = MOVES; Fl.pose = pose; Fl.cap = 150; Fl.clear = () => { for (const [n, f] of [...all]) drop(n, f); if (tmp) tmp.width = tmp.height = tmp2.width = tmp2.height = 1; }; Fl.count = () => held0;
  /* before the battle: everything it is going to need. A bite or a stamp is painted as it happens, one picture at a time */
  Fl.make = async (L, wait, ground) => { if (Dk) await Dk.fetch("assets/drake.bin"); if (!Fl.ready()) return; L = { ...L }; let n = 0; for (const name of ground ? ["wake", "roar", "stand", "walk", "burn", "glide", "fly"] : ["fly", "glide", "burn"]) for (let i = 0; i < MOVES[name].n; i++) { leaf(L, name, i); if (++n % 3 === 0) await wait(); } };

  /* ---- which picture ---- */
  Li.fight = (D, L, o, dt, T, h) => {
    const p = act(D, L, o, dt, T, h); if (!Fl.ready()) return p; const st = D.st, up = D.alt > 40 || ["strafe", "ridden", "leave", "circle", "aim", "rise"].includes(st); let n = "stand", u = 0; const once = (name) => { n = name; u = clamp(D.t / MOVES[name].d, 0, 1); }, round = (name, v) => { n = name; u = ((v % 1) + 1) % 1; }, fl = p.flap / (2 * PI);
    if (st === "dying" || (D.hp <= 0 && st !== "away")) once("dying"); else if (st === "fall") round("fall", T / 0.9); else if (up || st === "land") { if (D.fire) round("burn", fl); else if (st === "land" || (st === "rise" && D.t < 0.7)) round(st, fl); else if (p.glide > 0.8) n = "glide"; else round("fly", fl); } else if (D.stun > 0) round("stun", T / 0.7); else if (st === "breath" && D.fire) round("blow", T / 3.7); else if (MOVES[st] && MOVES[st].d) once(st); else if (p.run > 0.12) round("walk", p.walk / (2 * PI)); else round("stand", T / 5.7);
    const M = MOVES[n]; p.flip = [n, M.loop ? Math.floor(u * M.n) % M.n : Math.round(u * (M.n - 1))]; return p;
  };
  /* everywhere else: a hand-drawn film, twelve pictures to the second */
  const held = new WeakMap();
  const show = (c, L, p, f) => {
    const z = L.size, turn = p.yaw === undefined ? 1 : max(0.16, C(p.yaw) / C(SIDE)), piv = [0, -190 * z], r = p.flip ? (p.pitch || 0) - (p.bank || 0) * 0.18 : 0, sq = p.flip ? 1 - Math.abs(p.bank || 0) * 0.12 : 1, at = (q) => { const x = q[0] * (p.flip ? turn : 1), y = (q[1] - piv[1]) * sq; return [x * C(r) - y * S(r), piv[1] + x * S(r) + y * C(r)]; };
    if (!p.noshade) { const a = p.alt || 0, k = p.haze ? 0.5 : 1; c.save(); c.globalAlpha *= clamp(0.5 - a / 1500, 0.2, 0.5) * k; const w = lerp(400, 470, clamp(p.sp || 0, 0, 1)) * z, h = 46 * z; c.drawImage(Dr.puff("#0a0508"), -w * 1.05, a - h, w * 2, h * 2); c.restore(); }
    c.save(); if (p.haze) c.globalAlpha *= 1 - p.haze * 0.6; c.translate(piv[0], piv[1]); c.rotate(r); c.scale(p.flip ? turn : 1, sq); c.translate(-piv[0], -piv[1]); c.drawImage(f.q, f.x, f.y, f.q.width / f.K, f.q.height / f.K); c.restore();
    const m = f.m, o = {}; for (const i in m) o[i] = i === "mouth" ? [...at(m.mouth), m.mouth[2] + r] : i === "wrist" || i === "tips" ? m[i].map(at) : Array.isArray(m[i]) && m[i].length === 2 && typeof m[i][0] === "number" ? at(m[i]) : m[i]; return o;
  };
  Dr.draw = (c, L, p = {}) => {
    if (!Fl.ready() || p.raw) return live(c, L, p); if (p.flip) { const f = leaf(L, ...p.flip); if (f) return show(c, L, p, f); return live(c, L, p); }
    const id = p.mem || L, tr = c.getTransform(), K = Math.hypot(tr.a, tr.b), now = performance.now(), k = key(L) + K.toFixed(2); let e = held.get(id); if (!e || e.k !== k || now - e.t > 82) { const f = picture(L, p, K, 760); if (!f) return live(c, L, p); e = { k, f, t: now }; held.set(id, e); } return show(c, L, p, e.f);
  };
})(globalThis.GL, globalThis.WY);
