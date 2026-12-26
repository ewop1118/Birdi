/* Gladiator · combat/aimview.js: the aimed duel as you see and steer it. Touch: pull anywhere on the sand, up, down or sideways, and let go.
   Mouse: the same with the left button. Keys: hold J, W or S for the line, let go. The rules are in aim.js. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, lerp = U.lerp, V = (GL.AimView = {}), DEAD = 16, FAR = 105, Y = [-150, -110, -42];
  let X = null, p = null, gd = null, flick = null, drop = 0, wheel = null, was = 0;
  const LN = ["High", "Middle", "Low"], NAMES = { head: "Helmet", torso: "Breastplate", arm: "Arm guard", legs: "Greaves" }, vib = (n) => { try { if (navigator.vibrate && GL.ui.touch()) navigator.vibrate(n); } catch {} };
  /* up is high, down is low, and either side is the middle */
  V.lineOf = (dx, dy) => { const d = Math.hypot(dx, dy) || 1; return dy / d < -0.45 ? 0 : dy / d > 0.45 ? 2 : 1; };
  /* two fingers never leave two keys at once: a line lasts a moment longer than its key */
  let kl = 1, kt = 0; const held = (k) => { const l = k.KeyW || k.ArrowUp ? 0 : k.KeyS || k.ArrowDown ? 2 : 1, now = performance.now(); if (l !== 1 || now - kt > 90) { kl = l; if (l !== 1) kt = now; } return kl; };

  /* ================= hands ================= */
  const down = (e) => {
    if (!X || e.target !== X.cv || GL.Fight.paused) return; if (e.pointerType !== "touch" && e.button === 2) { gd = { id: e.pointerId, y: e.clientY, line: 1 }; return; } if (e.button || p) return;
    p = { id: e.pointerId, x: e.clientX, y: e.clientY, line: 1, pow: 0, t: performance.now(), out: 0 }; wheel.style.left = p.x + "px"; wheel.style.top = p.y + "px"; wheel.className = "awheel on l1"; show();
  };
  const move = (e) => {
    if (gd && e.pointerId === gd.id) { const dy = e.clientY - gd.y; gd.line = dy < -22 ? 0 : dy > 22 ? 2 : 1; mark(); }
    if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, d = Math.hypot(dx, dy); p.pow = clamp((d - DEAD) / (FAR - DEAD), 0, 1); if (d > DEAD) { const l = V.lineOf(dx, dy); if (l !== p.line) vib(8); p.line = l; p.out = 1; p.in = 0; } else p.in = 1; p.dx = dx; p.dy = dy; show();
  };
  const up = (e) => {
    if (gd && e.pointerId === gd.id) { gd = null; mark(); }
    if (!p || e.pointerId !== p.id) return; if (e.type === "pointercancel" || (p.out && p.in)) drop = 1; else if (!p.out) { if (performance.now() - p.t < 260) flick = { line: 1, pow: 0.12 }; else drop = 1; } else if (performance.now() - p.t < 130) flick = { line: p.line, pow: Math.min(0.3, p.pow) };
    p = null; wheel.className = "awheel";
  };
  function show() { const n = Math.hypot(p.dx || 0, p.dy || 0) || 1, q = Math.min(1, FAR / n); wheel.className = "awheel on l" + (p.out && !p.in ? p.line : "x"); wheel.lastElementChild.style.transform = `translate(${(p.dx || 0) * q}px,${(p.dy || 0) * q}px)`; }
  const mark = () => { const b = X && X.hud.querySelector("[data-g]"); if (b) b.dataset.g = gd ? gd.line : ""; };
  V.input = (keys, touch, press) => {
    const o = { mx: clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x, -1, 1), line: held(keys), press: press === "dodge" || press === "bash" ? press : null }, kj = keys.KeyJ || keys.KeyZ || keys.KeyK;
    if (press === "light" && !kj) flick = { line: o.line, pow: 0.12 };
    o.block = !!(gd || keys.KeyL || keys.ShiftLeft || keys.ShiftRight); if (gd) o.line = gd.line; if (kj) { o.draw = 1; o.pow = 1; }
    if (p && p.out) { o.draw = 1; o.pow = p.pow; o.line = p.line; o.block = false; } if (flick) { o.flick = flick; flick = null; } if (drop) { o.drop = 1; drop = 0; } return o;
  };
  V.clear = () => { p = gd = flick = null; drop = 0; if (wheel) wheel.className = "awheel"; mark(); };

  /* ================= the frame around it ================= */
  const doll = (s) => `<svg class="adoll ${s}" viewBox="0 0 60 104" aria-hidden="true"><path data-z="head" d="M30 3a11 12 0 0 1 11 12v5a11 9 0 0 1-22 0v-5A11 12 0 0 1 30 3z"/><path data-z="torso" d="M18 32h24l-2 32H20z"/><path data-z="arm" d="M44 32c6 1 9 5 9 11l1 22h-7l-3-20zM16 32c-6 1-9 5-9 11L6 65h7l3-20z"/><path data-z="legs" d="M20 67h9l-1 34h-8zM31 67h9v34h-8z"/></svg>`;
  V.open = (o) => {
    X = o; V.clear(); was = 0; const h = X.hud, sk = h.querySelector(".fsk"); h.classList.add("aimed");
    sk.innerHTML = `<button data-f="aimguard" data-g=""><kbd>L</kbd>${GL.icon("shield")}Guard<i class="up">High</i><i class="dn">Low</i></button><button data-f="dodge"><kbd>Space</kbd>${GL.icon("arrow")}Dodge</button><button data-f="bash"><kbd>U</kbd>${GL.icon("up")}Kick</button>`;
    h.querySelector(".ftop").insertAdjacentHTML("beforeend", doll("me") + doll("foe")); h.insertAdjacentHTML("beforeend", `<div class="awheel"><b>High</b><b>Middle</b><b>Low</b><i></i></div>`); wheel = h.querySelector(".awheel");
    /* the shield: hold the button, and slide up or down */
    sk.querySelector("[data-f=aimguard]").onpointerdown = (e) => { gd = { id: e.pointerId, y: e.clientY, line: 1 }; e.preventDefault(); mark(); };
    addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  V.close = () => { if (!X) return; removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); X.hud.classList.remove("aimed"); X = p = gd = wheel = null; };
  V.tick = () => {
    if (!X) return; X.g.list.slice(0, 2).forEach((f, i) => { const key = ["head", "torso", "arm", "legs"].map((z) => Math.ceil(f.plates[z]) + "" + f.bad[z]).join(); if (f.dkey === key) return; f.dkey = key; X.hud.querySelectorAll(`.adoll.${i ? "foe" : "me"} path`).forEach((e) => { const z = e.dataset.z; e.setAttribute("class", f.bad[z] ? "b" + f.bad[z] : f.plates[z] > 0 ? "p" + Math.ceil(f.plates[z]) : "p0"); }); });
    const full = X.human && X.human.dr && X.human.dr.pow >= 0.99 ? 1 : 0; if (full && !was) { vib(12); GL.Audio.play("click"); } was = full; if (wheel) wheel.classList.toggle("full", !!full);
  };
  V.PAUSE = `<h2>Paused</h2><ul class="moves"><li><b>Strike</b> Pull on the sand and let go. Up is high, down is low, sideways is the middle</li><li><b>Power</b> Pull further and wait for it</li><li><b>Lie</b> Start in one line, and change it before you let go</li><li><b>Take it back</b> Return to where you started, then let go</li><li><b>Guard</b> Hold it, and slide up or down. Get there late to parry</li><li><b>Kick</b> Opens any guard</li></ul><p class="keys"><kbd>A</kbd> <kbd>D</kbd> move, hold <kbd>J</kbd> draw back and let go to strike, <kbd>L</kbd> guard, <kbd>W</kbd> high <kbd>S</kbd> low, <kbd>Space</kbd> dodge, <kbd>U</kbd> kick. The mouse works like a finger, and the right button is the shield</p>`;

  /* ================= on the sand ================= */
  /* the shield goes where it was told, and the knees with it */
  V.pose = (f, q, dt) => {
    if (!f.plates) return; const k = f.gk || 0; f.gy = lerp(f.gy ?? 1, f.gl, 1 - Math.pow(0.00002, dt)); if (k < 0.02 || f.state === "attack") return; const hi = clamp(1 - f.gy, 0, 1) * k, lo = clamp(f.gy - 1, 0, 1) * k, tw = f.st.twin || f.st.block < 0.4;
    q.hsy += -36 * hi + 50 * lo; q.hsx += -3 * hi + 5 * lo; q.as += -0.35 * hi + 0.3 * lo; q.hy += 13 * lo; q.lean += 0.08 * lo - 0.05 * hi; q.hd += 0.12 * hi; if (tw) { q.hwy += -30 * hi + 42 * lo; q.aw += -0.5 * hi + 0.9 * lo; }
  };
  /* two signs in front of everybody: where the shield is, and where the sword is going */
  V.mark = (c, f, x, y, s, T) => {
    if (!f.plates || f.end || f.state === "down" || f.state === "floor") return; const me = X && f === X.human, d = f.face, D = f.dr, m = f.mv, go = m && !m.draw && m.k !== "bash" && f.state === "attack" && f.t < m.w + m.a;
    if (f.guard) { const yy = y + Y[f.gl] * s, xx = x + d * 58 * s, fresh = clamp(1 - f.guardT / 0.25, 0, 1); c.save(); c.lineCap = "round"; for (const [w, col] of [[9, "rgba(20,10,4,.5)"], [5, fresh > 0 ? "#fff3c0" : "#9fd6ef"]]) { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); c.ellipse(xx - d * 16 * s, yy, 20 * s, 27 * s, 0, d > 0 ? -1 : Math.PI - 1, d > 0 ? 1 : Math.PI + 1); c.stroke(); } c.restore(); }
    if (D || go) {
      const line = D ? D.line : m.line, pow = D ? D.pow : m.pow, yy = y + Y[line] * s, len = (26 + 40 * pow) * s, xx = x + d * (go ? 74 : 64) * s, hot = pow > 0.78, col = me ? (hot ? "#ffe06a" : "#fff4d4") : hot ? "#ff5a32" : "#ffa06a", h = (7 + 7 * pow) * s; c.save(); c.globalAlpha = go ? 1 : hot ? 0.8 + 0.2 * Math.sin(T * 24) : 0.9; c.beginPath(); c.moveTo(xx, yy - h * 0.55); c.lineTo(xx + d * len * 0.6, yy - h * 0.55); c.lineTo(xx + d * len * 0.6, yy - h * 1.35); c.lineTo(xx + d * len, yy); c.lineTo(xx + d * len * 0.6, yy + h * 1.35); c.lineTo(xx + d * len * 0.6, yy + h * 0.55); c.lineTo(xx, yy + h * 0.55); c.closePath(); c.lineWidth = 4 * s; c.strokeStyle = "rgba(30,12,4,.75)"; c.lineJoin = "round"; c.stroke(); c.fillStyle = col; c.fill(); c.restore();
    }
  };
  /* true: said and done here. Everything else goes the ordinary way */
  V.event = (e, S) => {
    switch (e.n) {
      case "draw": if (e.c.team || e.c === S.human) GL.Audio.play("strain", S.pan(e.c)); return true; case "drop": return true;
      case "strip": { const f = e.c, z = e.zone, G = f.spec; GL.Audio.play("crash", S.pan(f)); S.call(f, NAMES[z] + " gone", "#ffd75e", 1); S.shake(0.3); S.roar(0.7, S.at(f), "shout"); if (G) { const up = { head: 152, torso: 108, arm: 116, legs: 40 }[z]; if (z === "head") { G.helm = "none"; G.shut = false; } else if (z === "torso") G.chest = "none"; else if (z === "arm") { G.arm = "none"; G.arm2 = false; G.shoulder = "none"; } else { G.legs = "none"; G.legs2 = false; } GL.FX.shatter(S.at(f), f.z, up, -f.face, 0); } return true; }
      case "hit": if (e.mv.k !== "bash" && (e.a === S.human || e.d === S.human)) { if (e.lied) S.call(e.a, "Wrong line", "#ffd75e"); else if (e.glance) S.call(e.d, "Past the rim", "#d8cdb8"); else if (e.counter) S.call(e.a, "Caught drawing", "#ffd75e"); } return false;
    }
    return false;
  };
  V.LINE = LN;
})(globalThis.GL);
