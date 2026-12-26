/* Gladiator · combat/brawlview.js: the wild duel on the screen, and the two thumbs that steer it. Left thumb: walk, jump, crouch. Right thumb: the sword.
   It has a loop of its own, so that the next fight is one tap away. The rules are in brawl.js, and nothing else uses this screen. */
(function (GL) {
  "use strict";
  const U = GL.U, P = GL.P, Rig = GL.Rig, FX = GL.FX, Q = GL.Brawl, clamp = U.clamp, lerp = U.lerp, PI = Math.PI, R = Math.random, V = (GL.BrawlView = {}), VH = 720, GY0 = 468, GY1 = 662, UP = { head: 152, torso: 108, arm: 116, legs: 40 }, PART = { head: "Helmet", torso: "Breastplate", arm: "Arm guard", legs: "Greaves" };
  let g, cv, c, hud, W, scale, cam, layers, T, raf = 0, last, acc, slow, trauma, kick, words, done, paused, over, keys, mouse, L, S, el, tips, tipT, best, was;
  const gy = (z) => lerp(GY0, GY1, z / g.D), wx = (x) => x, alive = (f) => f.state !== "down", say = (n, x) => GL.Audio.play(n, x === undefined ? 0 : clamp(((x - cam.x) * cam.z) / (W / 2), -0.8, 0.8)), stands = (k, v = 1) => GL.Audio.stands.react(k, v), roar = (a, x, m) => GL.Arena.roar(layers, a, x, m, 0);
  const vib = (n) => { try { if (navigator.vibrate && GL.ui.touch()) navigator.vibrate(n); } catch {} }, shake = (v, dx = 0) => { if (!GL.set.shake) return; trauma = Math.min(0.9, trauma + v); kick += dx * v * 420; }, call = (x, h, s, col, big) => { const num = /^\d/.test(s); if (!num) h += 30 + 34 * words.filter((o) => !/^\d/.test(o.s) && o.t < 0.6 && Math.abs(o.x - x) < 200).length; words.push({ x, h, s, col, big, t: 0 }); };
  const wet = () => !!GL.set.blood, wear = (f) => (f.spec ? (f.spec.wr = f.spec.wr || GL.Wear.fresh()) : null);

  /* ================= two thumbs, or a mouse and four keys ================= */
  /* the ring follows a thumb that runs out of room, so turning back always answers at once */
  const RAD = 58, stick = () => ({ id: null, x: 0, y: 0, dx: 0, dy: 0 }), follow = (s, e, r) => { s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; const d = Math.hypot(s.dx, s.dy); if (d > r) { s.x += s.dx * (1 - r / d); s.y += s.dy * (1 - r / d); s.dx *= r / d; s.dy *= r / d; } };
  function pd(e) {
    if (e.target !== cv || paused) return; if (over) { if (over.t > 0.7) again(); return; } e.preventDefault(); if (e.pointerType !== "touch") { if (e.button === 0) mouse.on = 1; mouse.x = e.clientX; mouse.y = e.clientY; return; }
    const left = e.clientX < GL.ui.box()[0] * 0.45, s = left ? L : S; if (s.id !== null) return; Object.assign(s, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
  }
  function pm(e) { if (e.pointerType !== "touch") { mouse.x = e.clientX; mouse.y = e.clientY; return; } for (const s of [L, S]) if (s.id === e.pointerId) follow(s, e, RAD); }
  function pu(e) { if (e.pointerType !== "touch") { if (e.button === 0 || e.type === "pointercancel") mouse.on = 0; return; } for (const s of [L, S]) if (s.id === e.pointerId) Object.assign(s, stick()); }
  const AUTO = { KeyJ: "chop", KeyK: "stab", KeyL: "low", KeyI: "rise" };
  function kd(e) { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (over) { if (over.t > 0.7 && /Space|Enter|KeyJ/.test(e.code)) again(); return; } keys[e.code] = 1; if (AUTO[e.code] && !e.repeat) keys.auto = AUTO[e.code]; if (e.code === "Escape" || e.code === "KeyP") V.pause(); }
  const ku = (e) => { delete keys[e.code]; }, blur = () => { keys = {}; mouse.on = 0; L = stick(); S = stick(); if (!over && !paused) V.pause(); }, nomenu = (e) => { if (e.target === cv) e.preventDefault(); };
  const LISTEN = [["pointerdown", pd, { passive: false }], ["pointermove", pm], ["pointerup", pu], ["pointercancel", pu], ["keydown", kd], ["keyup", ku], ["blur", blur], ["contextmenu", nomenu]];
  function input() {
    const me = g.list[0], k = keys, o = { mx: (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), up: k.KeyW || k.ArrowUp || k.Space ? 1 : 0, down: k.KeyS || k.ArrowDown ? 1 : 0, auto: k.auto }; k.auto = null;
    if (L.id !== null) { /* the first fifth of the way is nothing, so a resting thumb stands still */ const x = L.dx / RAD, y = L.dy / RAD; if (Math.abs(x) > 0.22) o.mx = clamp(x * 1.7, -1, 1); if (y < -0.62) o.up = 1; if (y > 0.66) o.down = 1; }
    let dx = 0, dy = 0; if (S.id !== null) { dx = S.dx / RAD; dy = S.dy / RAD; if (Math.hypot(dx, dy) > 0.16) o.grip = 1; } else if (mouse.on) { const [w] = GL.ui.box(), u = W / w, x = (mouse.x * u - W / 2) / cam.z + cam.x, y = (mouse.y * u - cam.f) / cam.z, d = [x - me.x, y - (me.hip - 45 - me.y)], n = Math.hypot(...d) || 1, m = Math.min(1, n / 90); dx = (d[0] / n) * m; dy = (d[1] / n) * m; o.grip = 1; }
    o.ax = dx * me.face; o.ay = dy; return o;
  }

  /* ================= what is heard and felt ================= */
  function event(e) {
    const me = g.list[0];
    switch (e.n) {
      case "whoosh": say(e.v > 1150 ? "heavy" : "swing", e.c.x); break; case "jump": FX.dust(e.c.x, e.c.z, 2); break; case "land": if (e.v > 350) { FX.dust(e.c.x, e.c.z, 3); say("sandstep", e.c.x); } break;
      case "clash": say("parry", e.x); say("clang", e.x); FX.clash(e.x, e.z, e.h); shake(0.35); stands("clash", 0.7); vib(18); break;
      case "block": say(e.heavy ? "crash" : /scut|gaul/.test((e.d.spec || {}).off || "") ? "wood" : "clang", e.x); FX.block(e, e.x, e.h, Math.sign(e.d.x - e.a.x) || 1, e.heavy); shake(0.1 + e.pow * 0.25, Math.sign(e.d.x - e.a.x) * 0.5); break;
      case "boards": say("bone", e.c.x); say("crash", e.c.x); if (e.c.spec) { FX.shatter(e.c.x + e.c.face * 30, e.c.z, 100, -e.c.face, 1); FX.chips(e.c.x + e.c.face * 30, e.c.z, 80, 16, -e.c.face, ["#b98a52", "#8a6236", "#d9b27a", "#5e4022"]); e.c.spec.off = null; } call(e.c.x, 190, e.c === me ? "Your shield is gone" : "Shield gone", "#ffd75e", 1); shake(0.4); roar(0.8, e.c.x, "shout"); break;
      case "strip": { const G = e.c.spec, z = e.zone; say("crash", e.c.x); if (G) { if (z === "head") { G.helm = "none"; G.shut = false; } else if (z === "torso") G.chest = "none"; else if (z === "arm") { G.arm = "none"; G.arm2 = false; G.shoulder = "none"; } else { G.legs = "none"; G.legs2 = false; } } FX.shatter(e.c.x, e.c.z, UP[z] + e.c.y, -e.c.face, 0); call(e.c.x, 205, PART[z] + " gone", "#ffd75e"); break; }
      case "hit": {
        const f = Math.sign(e.d.x - e.a.x) || e.a.face, w = wear(e.d), big = e.pow > 0.55; say(e.metal ? (big ? "crash" : "plate") : big ? "crit" : e.mv.k === "thrust" ? "stab" : "cut", e.x); if (big) say("squelch", e.x);
        if (w) GL.Wear.hit(w, e.zone, clamp(e.pow, 0.1, 1), { blood: wet(), kind: e.mv.k === "thrust" ? "stab" : "gash", a: e.a.face * e.a.a + 1.5, metal: e.metal }); if (e.metal) FX.sparks(e.x, e.z, e.h, 6 + e.pow * 14, f > 0 ? 0 : PI, 1, 330, 1); else if (wet()) { if (e.a.spec) e.a.spec.W1.wet = Math.min(0.95, (e.a.spec.W1.wet || 0) + 0.15 + e.pow * 0.3); FX.jet(e.x, e.z, e.h, f > 0 ? -0.5 : PI + 0.5, 130 + e.pow * 260, 5 + e.pow * 18); if (big) FX.bits(e.x, e.z, e.h, f, 3, 0.8, [0, 1, 5]); }
        call(e.x, e.h + 30, String(Math.max(1, Math.round(e.dmg))), e.d === me ? "#ff8a66" : big ? "#ffe06a" : "#fff4dc", big); shake(0.08 + e.pow * 0.42, f); vib(e.d === me ? 40 : big ? 25 : 10); if (e.d === me) hurt = Math.min(1, hurt + 0.25 + e.pow * 0.5); if (big) { roar(0.6 + e.pow * 0.3, e.x, "glad"); stands("ooh", 0.8); if (e.d.src) GL.Audio.stands.cry("pain", e.d.src.f, 0.9, 0); } break; }
      case "tumble": call(e.c.x, 200, e.c === me ? "Down" : "Off their feet", "#ffd75e", 1); say("gutpunch", e.c.x); break; case "thud": say("thud", e.c.x); FX.quake(e.c.x, e.c.z, clamp(e.v / 520, 0.4, 1)); shake(0.18); break; case "wall": say("thud", e.c.x); shake(0.25); break; case "bump": say("gutpunch", e.x); break;
      case "stomp": say("punchbig", e.c.x); call(e.c.x, 190, "Stomped", "#ffe06a", 1); shake(0.35); roar(0.9, e.c.x, "glad"); stands("great", 0.8); break;
      case "felled": {
        slow = e.c === me ? 0.7 : 0.55; shake(0.55, Math.sign(e.c.x - e.by.x)); say("down", e.c.x); if (e.c.src) GL.Audio.stands.cry("fall", e.c.src.f, 1, 0); roar(1.1, e.c.x, "shout"); vib(60); const w = wear(e.c), f = Math.sign(e.c.x - e.by.x) || 1; if (!wet() || !w) break; e.c.jet = 2.4; w.soak = 1;
        const off = !GL.Gore.on() || e.stab || e.pow < 0.6 ? "" : e.zone === "head" ? "head" : e.zone === "arm" ? "arm" : ""; if (!off) break; const spec = { ...e.c.spec, wr: null }; w.off = off; say("bone", e.c.x); FX.limb({ x: e.c.x, z: e.c.z + 4, h: e.h, vx: f * (120 + R() * 160), vh: 260 + R() * 160, va: f * (6 + R() * 6), lo: 13, rest: f * 1.5, draw: (q) => Rig.piece(q, spec, off), land: () => say("thud") }); break; }
      case "beat": { best = Math.max(best, e.k); el.n.textContent = e.k; el.n.parentNode.classList.remove("bwup"); void el.n.offsetWidth; el.n.parentNode.classList.add("bwup"); GL.Audio.stands.react(e.k % 3 ? "great" : "adore", 1); if (e.k % 3 === 0) FX.petals(me.x, me.z, 16); break; }
      case "enter": face(e.c); el.fn.textContent = GL.fname(e.c.src); el.fs.textContent = GL.CLASSES[e.c.st.cls].name; el.no.textContent = "Number " + e.k; el.card.classList.remove("in"); void el.card.offsetWidth; el.card.classList.add("in"); say("drum"); break;
      case "end": finish(); break;
    }
  }
  let hurt = 0;

  /* ================= the picture ================= */
  function face(f) { f.mien = GL.Mien.make(f.src && f.src.traits, f.uid); const s = Rig.spec(f.src, f.team); f.spec = { ...s, tall: 1, legUp: 0, _bare: null, wr: GL.Wear.fresh(), W1: { ...(s.W1 || {}), wet: 0 } }; f.tr = []; }
  function pose(f) {
    const [sx, sy] = Q.shoulder(f), run = clamp(Math.abs(f.vx) / 200, 0, 1), p = { lean: f.lean, hx: -2, hy: f.hip, hwx: sx + f.hand.x, hwy: sy + f.hand.y, aw: f.a, hsx: f.sh.x, hsy: f.sh.y, as: 0, hd: clamp(-f.lean * 0.5 + (f.limp > 0 ? Math.sin(T * 40) * 0.1 : 0), -0.6, 0.6), ffx: 24, ffy: 0, fbx: -22, fby: 0, ext: 1 };
    if (f.tumble || (f.y > 0 && !alive(f))) { const k = f.lying ? 0.4 : 1, q = f.uid * 2 + (f.lying ? 0 : T * 13); p.ffx = 26 + Math.sin(q) * 16 * k; p.ffy = -10 - 12 * k; p.fbx = -16 + Math.cos(q) * 18 * k; p.fby = -6 - 10 * k; if (!f.lying) { p.hsx = 24 + Math.cos(q * 0.8) * 24; p.hsy = f.hip - 46 + Math.sin(q * 0.8) * 22; } }
    else if (f.y > 0) { const u = clamp(f.vy / 500, -1, 1); p.ffx = 24 + u * 4; p.ffy = -24 - u * 8; p.fbx = -20 - u * 8; p.fby = -8 - u * 6; }
    else if (f.moving) { const a = f.foot, foot = (h) => [Math.cos(h) * 33 * run + 1, -Math.max(0, -Math.sin(h)) * 17 * run]; [p.ffx, p.ffy] = foot(a); [p.fbx, p.fby] = foot(a + PI); p.hy -= Math.abs(Math.sin(a)) * 3 * run; } else p.hy += Math.sin(T * 2.6 + f.uid) * 1.2;
    return p;
  }
  function fighter(f, dt) {
    const x = f.x, y = gy(f.z), p = pose(f), sk = f.limp > 0.1 && g.stop > 0 ? (R() - 0.5) * 5 : 0; if (!f.spec) return; const air = f.y; c.fillStyle = "rgba(30,12,4,.34)"; c.beginPath(); c.ellipse(x, y + 3, Math.max(16, 42 + Math.abs(Math.sin(f.rot)) * 34 - air * 0.12), Math.max(3, 9 - air * 0.02), 0, 0, 7); c.fill(); if (f === g.list[0]) { c.strokeStyle = "rgba(255,214,120,.6)"; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 3, 40, 10, 0, 0, 7); c.stroke(); }
    GL.Wear.now = T; GL.Wear.hurt(f.spec.wr, 1 - f.hp / f.top, dt); if (dt) GL.Mien.tick(f.mien, dt, { st: alive(f) ? (f.limp > 0 ? "stagger" : "idle") : "down", hp: f.hp / f.top, foe: f.tgt ? f.tgt.hp / (f.tgt.top || 1) : 1, stam: f.wind, guard: 0, wind: 0, hit: 0, breath: T * 3, low: 0, shut: f.spec.shut }); GL.Mien.pose(f.mien, p);
    /* the way the blade went, as light */
    for (let i = 1; i < f.tr.length; i++) { const a = f.tr[i - 1], b = f.tr[i], q = i / f.tr.length, k = Q.force(b[4]); c.fillStyle = `rgba(${k > 0.6 ? "255,196,96" : "255,250,232"},${(q * q * (0.12 + k * 0.5)).toFixed(3)})`; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(b[2], b[3]); c.lineTo(a[2], a[3]); c.fill(); }
    c.save(); c.translate(x + sk, y - f.y + Q.sink(f)); c.scale(f.face, 1); if (f.rot) { c.translate(0, f.hip); c.rotate(f.rot); c.translate(0, -f.hip); } const m0 = c.getTransform(); void m0; const tip = Rig.draw(c, f.spec, p, { time: T, mien: f.mien }); c.restore();
    if (dt && f.jet > 0) { f.jet -= dt; const w = f.spec.wr, hd = f.now ? f.now[w.off === "arm" ? "arm" : w.off === "head" ? "torso" : "torso"][1] : [x, -40], beat = Math.max(0, Math.sin(T * 9)); if (R() < beat) FX.jet(hd[0], f.z, Math.max(6, -hd[1]), -PI / 2 + (R() - 0.5) * 1.6, (w.off ? 260 : 110) * beat, 3); if (f.lying > 0.2 && !f.pooled) { f.pooled = 1; FX.pool(x, f.z, 40, 5); } } if (dt && alive(f) && f.hp < f.top * 0.5 && wet() && R() < dt * 5) FX.bleed(x + (R() - 0.5) * 18, f.z + 1, 90 + f.y); void tip;
  }
  /* taken at every step of the fight, not at every picture, so that the arc stays round on a slow machine */
  function trails() { if (g.stop > 0) return; for (const f of g.list) { const s = f.now; if (!s || !f.tr) continue; const y = gy(f.z), v = f.tipv; if (v > 420 && alive(f)) f.tr.push([s.blade[3][0], y + s.blade[3][1], s.blade[1][0], y + s.blade[1][1], v]); else { f.tr.shift(); f.tr.shift(); } if (f.tr.length > 11) f.tr.shift(); if (f.fc !== f.tf) { f.tf = f.fc; f.tr.length = 0; } } }
  function camera(dt) {
    const me = g.list[0], foe = g.list.find((f) => f.team && alive(f)) || g.list[g.list.length - 1], a = Math.min(me.x, foe.x), b = Math.max(me.x, foe.x), H = cv.height / scale, tall = H > W, span = Math.min(b - a, 620) + (tall ? 170 : 340), most = (H * (tall ? 0.64 : 0.8) - 105) / 305, zt = Math.min(most, clamp(W / span, tall ? 0.72 : 0.9, tall ? 1.6 : 1.65)), half = W / 2 / cam.z, k = 1 - Math.pow(0.004, dt); cam.f = H * (tall ? 0.64 : 0.8); const mid = b - a > 620 ? me.x + Math.sign(foe.x - me.x) * 250 : (a + b) / 2;
    cam.x = lerp(cam.x, clamp(mid, Math.min(g.W / 2, half - 170), Math.max(g.W / 2, g.W - half + 170)), k); cam.z = lerp(cam.z, zt * (slow > 0 ? 1.1 : 1), k * 0.55); trauma = Math.max(0, trauma - dt * 2.2); kv += (-kx * 340 - kv * 26) * dt + kick; kick = 0; kx = clamp(kx + kv * dt, -14, 14); hurt = Math.max(0, hurt - dt * 1.8);
  }
  let kx = 0, kv = 0;
  function draw(dt) {
    const H = cv.height / scale, z = cam.z, s2 = trauma * trauma, FY = gy(g.D / 2), up = cam.f / z, hw = W / 2 / z + 20, px = cam.x - g.W / 2, bx = (l, f) => -l / 2 - px * f; c.setTransform(scale, 0, 0, scale, 0, 0); c.save(); c.translate(W / 2 + Math.sin(T * 61) * s2 * 15 + kx, cam.f + Math.cos(T * 53) * s2 * 11); c.rotate(Math.sin(T * 47) * s2 * 0.012); c.scale(z, z); c.translate(0, -FY);
    GL.Arena.draw(c, layers, { bx, hw: hw + 20, T, ex: g.excite, up: up + 14, FY }); c.translate(-cam.x, 0); c.drawImage(layers.ground, -200, GY0 - 34, 1900, 300); c.fillStyle = layers.deep; c.fillRect(-900, GY0 + 262, 3300, 1200); c.save(); c.translate(cam.x, 0); GL.Setting.draw(c, layers, bx(2040, 0.86), hw); GL.Arena.folk(c, layers, bx(2040, 0.92), T, g.excite, hw); c.restore(); GL.Arena.props(c, layers, T);
    FX.draw(c, 0); for (const f of g.list.slice().sort((a, b) => alive(a) - alive(b) || b.team - a.team)) fighter(f, dt); FX.draw(c, 1);
    c.textAlign = "center"; c.lineJoin = "round"; for (const o of words) { o.t += dt; const q = o.t / 0.95; c.globalAlpha = clamp(2 - q * 2, 0, 1); c.font = `800 ${(o.big ? 30 : 21) * (q < 0.12 ? 1.35 : 1)}px Cinzel,serif`; c.lineWidth = 5; c.strokeStyle = "rgba(30,12,6,.85)"; const y = Math.max(FY - o.h - U.outQ(Math.min(1, q)) * 44, FY - up + 120 / z), w = c.measureText(o.s).width / 2 + 8, x = clamp(o.x, cam.x - hw + 20 + w, Math.max(cam.x - hw + 20 + w, cam.x + hw - 20 - w)); c.strokeText(o.s, x, y); c.fillStyle = o.col; c.fillText(o.s, x, y); } c.globalAlpha = 1; words = words.filter((o) => o.t < 0.95); c.restore();
    FX.lens(c, W, H, dt); if (W > H) { if (layers.vig?.W !== W || layers.vig?.H !== H) { const q = P.canvas(W * 0.25, H * 0.25), d = q.getContext("2d"); d.scale(0.25, 0.25); P.vignette(d, W, H, 0.5); layers.vig = { W, H, q }; } c.drawImage(layers.vig.q, 0, 0, W, H); }
    const me = g.list[0], red = Math.max(hurt * 0.45, alive(me) && me.hp < me.top * 0.3 ? 0.22 + 0.1 * Math.sin(T * 6) : 0); if (red > 0.02) { const q = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); q.addColorStop(0, "rgba(150,10,0,0)"); q.addColorStop(1, `rgba(150,10,0,${red.toFixed(3)})`); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    thumbs(H);
  }
  /* where the thumbs are, and where they belong until they are used */
  function thumbs(H) {
    if (!GL.ui.touch() || over) return; const [w] = GL.ui.box(), u = W / w, one = (s, hx, sword) => { const on = s.id !== null, x = on ? s.x * u : hx, y = on ? s.y * u : H - 105 * u, r = RAD * u; c.globalAlpha = on ? 0.8 : 0.45; c.fillStyle = "rgba(27,13,6,.4)"; c.strokeStyle = "#e0b24a"; c.lineWidth = 2 * u; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); const kx1 = x + s.dx * u, ky = y + s.dy * u; if (sword && on) { c.strokeStyle = "#fff0c0"; c.lineWidth = 5 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y); c.lineTo(kx1, ky); c.stroke(); } c.fillStyle = sword ? "#d8dde0" : "#e0b24a"; c.beginPath(); c.arc(kx1, ky, 21 * u, 0, 7); c.fill(); if (!on) { c.fillStyle = "#fff0d0"; c.font = `700 ${15 * u}px sans-serif`; c.textAlign = "center"; c.fillText(sword ? "Sword" : "Move", x, y - r - 10 * u); } c.globalAlpha = 1; }; one(L, 105 * u, 0); one(S, W - 105 * u, 1);
  }

  /* ================= the frame around it ================= */
  const TIPS = [
    [["<b>A</b> and <b>D</b> walk. <b>W</b> jumps", "Left thumb walks. Push it <b>up</b> to jump"], (n) => n.walked > 130],
    [["Hold the mouse button: the sword points at the cursor. <b>Swing it fast</b>. Or tap <b>J</b>, <b>K</b>, <b>L</b>, <b>I</b>", "Right thumb is the sword. <b>Swing it fast</b> from side to side: speed is what hurts"], (n, me) => me.done.hits >= 3],
    [["Let go, and the shield comes up in front of you", "Lift your right thumb, and the shield comes up"], (n, me) => me.stats.block >= 2 || g.beaten > 1],
    [["Jump on somebody, or swing while you fall. Aim at the head", "Jump and swing on the way down. Heads hurt the most"], (n, me) => me.done.air >= 3 || g.beaten > 2],
  ];
  function teach(dt) { if (tips >= TIPS.length || over) { if (el.tip.innerHTML) el.tip.innerHTML = ""; return; } const me = g.list[0], n = (me.nt = me.nt || { walked: 0, x: me.x }); n.walked += Math.abs(me.x - n.x); n.x = me.x; tipT += dt; const s = TIPS[tips][0][GL.ui.touch() ? 1 : 0]; if (el.last !== s) { el.last = s; el.tip.innerHTML = `<div class="tip">${s}</div>`; } if ((tipT > 1.6 && TIPS[tips][1](n, me)) || tipT > 14) { tips++; tipT = 0; if (tips >= TIPS.length) { GL.set.brawlT = 1; GL.saveSet(); } } }
  const bar = (id) => `<div class="bwb"><b id="${id}g"></b><i id="${id}"></i></div>`, set = (e, v) => { const s = `scaleX(${clamp(v, 0, 1).toFixed(3)})`; if (e.s !== s) { e.s = s; e.style.transform = s; } };
  function build() {
    const me = g.list[0], foe = g.list[1]; hud.className = "bw"; hud.innerHTML = `<div class="bwt"><div class="bwc"><b>${U.esc(GL.fname(me.src))}</b>${bar("bwa")}<div class="bwb w"><i id="bww"></i></div></div><div class="bwn"><span id="bwn">0</span><small>beaten</small></div><div class="bwc r in" id="bwcard"><b><small id="bwno">Number 1</small> <span id="bwfn">${U.esc(GL.fname(foe.src))}</span></b>${bar("bwf")}<small id="bwfs">${GL.CLASSES[foe.st.cls].name}</small></div></div><button class="bwp" data-b="pause" aria-label="Pause">${GL.icon("pause")}</button><div id="fBan"></div><div id="bwo"></div>`;
    const q = (id) => document.getElementById(id); el = { a: q("bwa"), ag: q("bwag"), w: q("bww"), f: q("bwf"), fg: q("bwfg"), n: q("bwn"), card: q("bwcard"), fn: q("bwfn"), fs: q("bwfs"), no: q("bwno"), tip: q("fBan"), o: q("bwo") };
    hud.onclick = (e) => { const b = e.target.closest("[data-b]"); if (!b) return; const k = b.dataset.b; if (k === "pause") V.pause(); else if (k === "again") again(); else if (k === "leave") leave(); }; hud.onpointerdown = hud.onpointerup = hud.onpointercancel = null;
  }
  function bars() { const a = g.list[0], b = g.list[g.list.length - 1]; for (const f of [a, b]) f.gh = lerp(f.gh ?? 1, f.hp / f.top, 0.06); set(el.a, a.hp / a.top); set(el.ag, a.gh); set(el.w, a.wind); set(el.f, b.hp / b.top); set(el.fg, b.gh); }
  function finish() { over = { t: 0 }; }
  function closing() { const n = g.beaten || 0, rec = n > was; over.shown = 1; if (rec) { GL.set.brawl = n; GL.saveSet(); } say(rec ? "swell" : "drum"); el.o.innerHTML = `<div class="verdict"><h2>${n ? "You beat " + n : "Beaten"}</h2><p>${rec ? (was ? `A new best. It was ${was}.` : "That is your best so far.") : `Your best is ${was}.`}</p><div class="row"><button class="btn gold big" data-b="again">Again</button><button class="btn" data-b="leave">Leave</button></div></div>`; }
  V.pause = () => { if (!done || over) return; paused = !paused; keys = {}; last = performance.now(); el.o.innerHTML = paused ? `<div class="verdict"><h2>Paused</h2><p>${GL.ui.touch() ? "Left thumb: walk, push up to jump, pull down to crouch.<br>Right thumb: the sword points where you pull. Speed is what hurts.<br>Lift the right thumb and the shield comes up.<br>Swinging tires the arm. The green bar shows how fresh it is." : "<kbd>A</kbd> <kbd>D</kbd> walk <kbd>W</kbd> jump <kbd>S</kbd> crouch. Hold the mouse button: the sword points at the cursor.<br>Or tap <kbd>J</kbd> chop <kbd>K</kbd> stab <kbd>L</kbd> low <kbd>I</kbd> upward.<br>Swinging tires the arm. The green bar shows how fresh it is."}</p><div class="row"><button class="btn gold" data-b="pause">Go on</button><button class="btn" data-b="leave">Leave</button></div></div>` : ""; };
  function size() { const [w, h] = GL.ui.box(), d = Math.min(devicePixelRatio || 1, 2), pw = Math.min(w * d, low ? 900 : GL.set.q ? 1600 : 960); cv.width = Math.round(pw); cv.height = Math.round((pw * h) / w); W = Math.max(h > w ? 560 : 940, VH * (w / h)); scale = cv.width / W; }
  let low = 0, frames = 0, sum = 0;
  function frame(now) {
    if (!done) return; raf = requestAnimationFrame(frame); GL.Relief.go(); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (paused) return; if (++frames > 0) sum += dt; if (frames === 40) { if (sum / 40 > 0.029 && !low) { low = 1; size(); } frames = 0; sum = 0; }
    T += dt; let k = 1; if (slow > 0) { slow -= dt; k = 0.32; } acc += dt * k; let n = 0; while (acc >= 1 / 60 && n++ < 4) { acc -= 1 / 60; Q.step(g, 1 / 60, input()); while (g.ev.length) event(g.ev.shift()); trails(); }
    layers.rT = (layers.rT ?? 9) + dt; layers.moodT = (layers.moodT || 0) - dt; for (const f of g.list) { const sn = Math.floor(f.foot / PI); if (f.moving && sn !== f.sn) { f.sn = sn; say("sandstep", f.x); if (R() < 0.6) FX.dust(f.x - f.face * 8, f.z, 1, { k: 0.7 }); } } FX.step(g.stop > 0 ? dt * 0.12 : dt * k); GL.Audio.stands.feel(clamp(g.excite, 0, 1), 0); camera(dt); draw(g.stop > 0 ? 0.0001 : dt * k); bars(); teach(dt); if (over) { over.t += dt; if (over.t > 1.15 && !over.shown) closing(); }
  }
  /* ================= in, again, out ================= */
  let make = null; const start = () => { g = GL.Engine.create(make()); g.list.forEach(face); g.beaten = 0; was = GL.set.brawl || 0; best = was; L = stick(); S = stick(); keys = {}; mouse = { on: 0, x: 0, y: 0 }; words = []; over = null; paused = false; slow = trauma = kick = kx = kv = hurt = acc = 0; tips = GL.set.brawlT ? 99 : 0; tipT = 0; build(); };
  const again = () => { FX.reset(layers, { wx, gy, GY0 }, {}); start(); say("drum"); };
  const leave = () => { const d = done; done = null; cancelAnimationFrame(raf); LISTEN.forEach(([n, f, o]) => removeEventListener(n, f, o)); GL.off?.("box", size); GL.Wear.now = undefined; GL.Audio.stands.leave(); GL.Audio.bowl(0); FX.end(); layers = null; hud.className = ""; hud.innerHTML = ""; hud.onclick = null; d(); };
  V.active = () => !!done; V.dbg = () => ({ g, cam, input });
  V.play = (cfg) => new Promise((res) => {
    cv = document.getElementById("fight"); c = cv.getContext("2d", { alpha: false }); hud = document.getElementById("fhud"); make = cfg; cam = { x: 600, z: 1.2, f: 540 }; T = 0; frames = -20; sum = 0; layers = GL.Arena.build("wood", undefined, undefined, undefined); GL.Arena.sky(layers); g = GL.Engine.create(make()); FX.reset(layers, { wx, gy, GY0 }, {}); start(); size(); done = res; LISTEN.forEach(([n, f, o]) => addEventListener(n, f, o));
    GL.ui.settle(); GL.Audio.mood("fight"); GL.Audio.place("sand"); GL.Audio.bowl(1); GL.Audio.stands.enter(0.8, (g.list[0].src || {}).name); say("drum"); last = performance.now(); raf = requestAnimationFrame(frame);
  });
  GL.on("box", () => { if (done) size(); });
})(globalThis.GL);
