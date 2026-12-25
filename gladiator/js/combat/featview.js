/* Gladiator · combat/featview.js: what the techniques look and sound like: poses, marks in the sand, spikes, a horse on its way back, and the ring at the feet
   that shows how long something lasts. The rules are in feats.js. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, PI = Math.PI, S = Math.sin, C = Math.cos, V = (GL.FeatView = {}), FX = GL.FX, { ACT, LEFT } = GL.Rig.book, Z = GL.Feats;
  /* ================= poses: gathered, then let go ================= */
  Object.assign(ACT, {
    wheel: [{ hy: -66, lean: 0.34, hx: -6, ffx: 24, fbx: -26, hwx: -20, hwy: -92, aw: -0.6, hsx: 14, hsy: -98 }, { hy: -58, lean: 0.62, hx: 8, ffx: 38, fbx: -36, hwx: -26, hwy: -104, aw: 2.7, hsx: 24, hsy: -86, hd: -0.3, run: 1 }],
    polevault: [{ hy: -66, lean: 0.34, hwx: 34, hwy: -92, aw: 1.12, hsx: 40, hsy: -118, ffx: 26, fbx: -24 }, { hy: -92, lean: -0.46, hwx: 40, hwy: -112, aw: 1.36, hsx: 34, hsy: -136, ffx: 38, ffy: -40, fbx: 14, fby: -46, hd: 0.24 }],
    grab: [{ hy: -74, lean: -0.1, hx: -8, hwx: -14, hwy: -128, aw: -1.9, hsx: 10, hsy: -140, ffx: 20, fbx: -26 }, { hy: -66, lean: 0.56, hx: 14, hwx: 52, hwy: -112, aw: -1.2, hsx: 58, hsy: -96, ffx: 42, fbx: -30, hd: 0.16 }],
    scratch: [{ hy: -62, lean: 0.52, hx: 0, hwx: -8, hwy: -46, aw: 1.1, hsx: 20, hsy: -100, ffx: 26, fbx: -28, hd: 0.3 }, { hy: -60, lean: 0.6, hx: 6, hwx: 50, hwy: -44, aw: 0.92, hsx: 14, hsy: -98, ffx: 30, fbx: -30, hd: 0.3 }],
    strew: [{ hy: -78, lean: -0.12, hwx: -20, hwy: -104, aw: 1.2, hsx: 24, hsy: -112 }, { hy: -70, lean: 0.36, hx: 5, hwx: 48, hwy: -72, aw: 1.3, hsx: 14, hsy: -108, ffx: 30, fbx: -24 }],
    catch: [{ hsx: 40, hsy: -134, as: -0.3, lean: 0.1, hy: -72, ffx: 24, fbx: -26, hwx: -22, hwy: -100 }, { hsx: 60, hsy: -128, as: -0.5, lean: 0.24, hy: -69, ffx: 32, fbx: -30, hwx: -26, hwy: -112, aw: -1.2, hd: 0.12 }],
    tread: [{ hy: -84, lean: 0.06, ffx: 34, ffy: -48, fbx: -10, hwx: -18, hwy: -150, aw: -2.2, hsx: 26, hsy: -118 }, { hy: -72, lean: 0.44, ffx: 48, ffy: -14, fbx: -32, hwx: -10, hwy: -148, aw: -1.9, hsx: 20, hsy: -112 }],
    rearup: [{ hwx: -8, hwy: -126, aw: -0.5, lean: 0.3, hsx: 30 }, { hwx: 30, hwy: -164, aw: -1.1, lean: 0.34, hsx: 26 }],
  });
  LEFT.catch = 1;
  const mix = (p, o, k) => { for (const q in o) p[q] = (p[q] ?? 0) + (o[q] - (p[q] ?? 0)) * k; };
  /* a state is held, not played: it lies over whatever the body is doing */
  const HOLD = {
    boards: () => ({ hy: -61, lean: 0.3, ffx: 30, fbx: -30, hsx: 36, hsy: -98, as: 0, hwx: -20, hwy: -84, aw: 0.1, hd: 0.26 }), helm: () => ({ hy: -72, lean: 0.56, hd: 0.34, hsx: 12, hsy: -92, hwx: -24, hwy: -92, aw: -0.1 }),
    set: (t, T) => ({ hy: -52, lean: 0.2, ffx: 32, fbx: -34, hwx: 8, hwy: -62 + S(T * 9) * 0.8, aw: -0.36, hsx: 26, hsy: -100, hd: 0.06 }), open: (t, T) => ({ lean: 0.2, hwx: 8 + S(T * 7) * 5, hwy: -132 + C(T * 7) * 4, aw: -1.1, hsx: 40, hsy: -126 + S(T * 7) * 4, as: -0.8, hd: -0.12 }),
    twirl: (t, T) => ({ lean: 0.02, hsx: 6 + C(T * 21) * 7, hsy: -178 + S(T * 21) * 4, as: -0.9, hwx: -10, hwy: -92, hd: -0.06 }),
  };
  V.hold = (k, p, T, q = 1) => { const h = HOLD[k]; if (h) { mix(p, h(0, T), q); if (k === "twirl") p.whirl = q; } return p; };
  V.pose = (f, p, dt, T) => { const e = f.eff, k = e && HOLD[e.k] && f.state === "idle" ? e.k : ""; if (k) f.hk = k; f.hq = clamp((f.hq || 0) + (k ? dt * 9 : -dt * 7), 0, 1); if (f.hq > 0 && f.hk && (k || f.state === "idle")) V.hold(f.hk, p, T, U.ease(f.hq)); if (f.numb > 0 && f.state === "idle") { p.hwy += 14; p.aw += 0.35 + S(T * 24) * 0.05; } if (f.lame > 0 && f.moving) { const q = Math.max(0, S(f.ph || 0)); p.hy += q * 7; p.lean += q * 0.1; } };

  /* ================= what happens, seen and heard ================= */
  let X = null; V.reset = (ctx) => { X = ctx; };
  V.event = (e) => {
    const f = e.c || e.d, { at, gs, call, shake, roar, say, mine, jolt, slow, human } = X, A = (n) => GL.Audio.play(n, 0), me = f && (f === human || !human || (e.a === human) || f.tgt === human), G1 = "#8fe3d0", B1 = "#ff9b5a", own = f && mine(f) ? G1 : B1, face = f ? f.face : 1;
    switch (e.n) {
      case "feat": { const n = e.id === "tread" ? "Steps on the shaft" : e.id === "rear" ? "The horse rears" : e.id === "leap" ? "Leaping Cut" : (f.feat || {}).name; if (n && X.g.list.length < 5) call(f, n, own, 1); A({ boards: "boardsup", helm: "helmdown", set: "plant", open: "openarms", twirl: "ropehum", wheel: "swing", vault: "plant", hurl: "strain", line: "unsheathe", thorns: "swing", whistle: "swing", catch: "unsheathe", pin: "strain", tread: "heavy", rear: "neigh", leap: "heavy" }[e.id] || "swing"); FX.scuff(at(f), f.z, -face, 40); FX.dust(at(f), f.z, 4, { d: -face * 0.4 }); if (e.id === "open") { FX.light(at(f), f.z, 110, 90, 0.35); say(mine(f) ? "good" : "ooh", 0.5); } if (e.id === "rear") { f.rearT = X.T(); shake(0.2, 0, 0.6); } break; }
      case "nofeat": if (f === human) { A("bad"); if (e.why) call(f, e.why, "#d8cdb8"); } break;
      case "featoff": if (f === human && e.k !== "boards") call(f, { open: "Guard up again", line: "Off the line", set: "Spear up", helm: "Head up", twirl: "Rope down" }[e.k] || "", "#d8cdb8"); break;
      case "boarded": A("boards"); if (e.heavy) A("thud"); shake(e.heavy ? 0.26 : 0.12, -f.face); jolt(f, "block", "", e.heavy ? 0.8 : 0.4, e.a); jolt(e.a, "jar", "", 0.6); FX.block({ ...e, d: f }, at(f) + f.face * 30, 104 * gs(f.z), -f.face, e.heavy); if (me) call(f, ["Held", "Held", "Held twice", "Loaded", "Loaded", "Full"][Math.min(5, Math.floor(e.q / 0.8))] || "Full", "#ffd9a0"); break;
      case "burst": if (e.q > 0.5) { A("crash"); shake(0.2 + e.q * 0.09, f.face); FX.quake(at(f) + f.face * 40, f.z, 0.5 + e.q * 0.22); call(f, e.q >= 2.4 ? "All of it back" : "Given back", "#ffd75e", 1); if (e.q >= 2.4) { slow(0.18); roar(0.8, at(f), "shout"); say(mine(f) ? "great" : "ooh", 0.8); } } else A("heavy"); break;
      case "behind": A("dodge"); FX.dust(at(f), f.z, 7, { d: -f.face }); roar(0.5, at(f), "glad"); say(mine(f) ? "good" : "ooh", 0.5); break;
      case "netback": A("thud"); FX.quake(at(f), f.z, 0.6); if (f === human) call(f, "Net in hand", "#e8d8a8"); say("ooh", 0.45); break;
      case "impaled": A("spear"); shake(0.2 + e.q * 0.25, f.face); FX.scuff(at(f), f.z, -f.face, 70); call(f, e.q > 0.4 ? "Ran onto the point" : "Onto the point", "#ffd75e", 1); if (e.q > 0.4) { slow(0.2); roar(0.8, at(f), "shock"); say(mine(f) ? "great" : "bad", 0.8); } break;
      case "hurled": A("heavy"); shake(0.3, -f.face, 0.4); call(f, e.d.beast ? "Wrestled aside" : "Up and over", "#ffd75e", 1); slow(0.22); roar(0.9, at(f), "shout"); say(mine(f) ? "great" : "bad", 0.9); break;
      case "slam": A("down"); shake(0.55, 0, 1); FX.quake(at(f), f.z, 1.5); FX.scuff(at(f), f.z, 1, 60); break;
      case "lined": A("scratch"); FX.scuff(at(f), f.z, f.face, 60); say("ooh", 0.5); break; case "strewn": A("spikes"); FX.dust(e.x, e.z, 4, { k: 0.6 }); break;
      case "limp": if (X.T() - (f.limpT || -9) > 1.6) { f.limpT = X.T(); call(f, "Limping", "#ffb08a"); FX.scuff(at(f), f.z, 1, 18); } break;
      case "called": A("whistle"); setTimeout(() => { if (X && X.on()) A("gallop"); }, 420); say("ooh", 0.6); break; case "mounted": A("neigh"); A("gallop"); call(f, "Back in the saddle", "#ffd75e", 1); FX.dust(at(f), f.z, 9); roar(1, at(f), "glad"); say(mine(f) ? "great" : "ooh", 0.9); break; case "rodeby": A("gallop"); if (me) call(f, "The horse ran on", "#d8cdb8"); break;
      case "caught": if (e.shot) { A("clang"); call(f, "Batted away", G1); break; } A("parry"); A("snip"); shake(0.36, f.face * 0.5); jolt(e.a, "jar", "", 1); FX.parry(at(f) + f.face * 40, f.z, 124 * gs(f.z), -f.face); slow(0.26); call(f, "Caught", "#ffd75e", 1); call(e.a, "Weak hand", "#ffb08a"); roar(0.8, at(f), "glad"); say(mine(f) ? "great" : "ooh", 0.8); break;
      case "trodden": A("crash"); A("boards"); shake(0.4, 0, 0.8); jolt(f, "block", "", 1, e.a); FX.quake(at(f), f.z, 0.9); call(f, "Shield to the ground", "#ffd75e", 1); slow(0.18); say(mine(e.a) ? "great" : "bad", 0.7); break;
      case "hum": A("whip"); if (!X.lite) FX.dust(at(f), f.z, 3, { w: 80, s: 60 }); break; case "glance": A("clang"); if (me) call(f, "Slides off", G1); FX.light(at(f), f.z, 130, 40, 0.14); break;
      default: return false;
    } return true;
  };

  /* ================= on the sand ================= */
  const INK = "#26140a";
  V.floor = (c, g, T) => {
    for (const f of g.list) { const e = f.eff; if (!e || e.k !== "line") continue; const x = X.wx(e.x, e.z), y = X.gy(e.z), s = X.gs(e.z), q = clamp((e.max - e.t) * 4, 0, 1), a = clamp(e.t * 2, 0, 1); c.save(); c.globalAlpha = a; c.lineCap = "round"; c.fillStyle = `rgba(255,214,120,${0.1 + S(T * 3) * 0.02})`; c.beginPath(); c.ellipse(x, y + 2, 96 * s * q, 21 * s * q, 0, 0, 7); c.fill(); for (const [o, col, w] of [[2, "rgba(60,28,8,.55)", 6], [0, "rgba(255,232,180,.55)", 1.8]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - 12 * s, y - 20 * s * q + o); c.quadraticCurveTo(x + 8 * s, y + o, x - 6 * s, y + (24 * q) * s + o); c.stroke(); } c.restore(); }
    for (const q of g.thorns || []) { const x = X.wx(q.x, q.z), y = X.gy(q.z), s = X.gs(q.z), a = clamp(q.t, 0, 1); c.save(); c.globalAlpha = a; c.fillStyle = q.by.team ? "rgba(160,40,20,.13)" : "rgba(60,110,100,.13)"; c.beginPath(); c.ellipse(x, y + 2, q.r * s, 15 * s, 0, 0, 7); c.fill(); for (let i = 0; i < 9 + q.n; i++) { const an = i * 2.4, r = Math.sqrt((i + 0.6) / 16), px = x + C(an) * q.r * r * s, py = y + S(an) * 13 * r * s; c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); for (const [dx, dy] of [[0, -9], [-6, 2], [6, 1]]) { c.moveTo(px, py); c.lineTo(px + dx * s, py + dy * s); } c.stroke(); c.strokeStyle = "#c9d0d4"; c.lineWidth = 1.5; c.stroke(); } c.restore(); }
  };
  /* over and around one person. x, y: the feet on the screen */
  V.around = (c, f, x, y, s, T) => {
    const e = f.eff; if (!e || f.state === "down") return; const q = clamp(e.t / e.max, 0, 1), col = { boards: "#ffcf7a", helm: "#e8ddc4", set: "#ffd75e", open: "#ff6a3a", line: "#ffd98a", twirl: "#e8d8a8" }[e.k];
    c.save(); c.lineCap = "round"; c.strokeStyle = "rgba(20,8,4,.5)"; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y + 3, 48 * s, 13 * s, 0, 0, 7); c.stroke(); c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); c.ellipse(x, y + 3, 48 * s, 13 * s, 0, -PI / 2, -PI / 2 + q * PI * 2); c.stroke();
    if (e.k === "boards" && e.load > 0) { const n = Math.min(5, Math.ceil(e.load / 0.8)); for (let i = 0; i < n; i++) { c.strokeStyle = `rgba(255,214,120,${0.75 - i * 0.1})`; c.lineWidth = 4 - i * 0.4; const r = (50 + i * 9 + S(T * 14 + i) * 2) * s; c.beginPath(); c.ellipse(x + 8 * f.face * s, y - 70 * s, r, r * 1.3, 0, f.face > 0 ? -0.6 : PI - 0.6, f.face > 0 ? 0.6 : PI + 0.6); c.stroke(); } }
    if (e.k === "helm" && f.moving) { c.strokeStyle = "rgba(255,246,220,.5)"; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 5; i++) { const yy = y - (30 + i * 26) * s, l = (34 + S(T * 30 + i * 2) * 12) * s, x0 = x - f.face * (30 + ((T * 260 + i * 37) % 26)) * s; c.moveTo(x0, yy); c.lineTo(x0 - f.face * l, yy); } c.stroke(); }
    if (e.k === "set") { const g = 0.5 + 0.5 * S(T * 8); c.fillStyle = `rgba(255,236,170,${0.35 + g * 0.5})`; const l = f.st.reach * 0.98, px = x + f.face * l * s, py = y - 96 * s; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, r = (i % 2 ? 2.5 : 10 + g * 5) * s; c.lineTo(px + C(a) * r, py + S(a) * r); } c.fill(); }
    if (e.k === "open") { const k = c.createRadialGradient(x, y - 90 * s, 10, x, y - 90 * s, 92 * s); k.addColorStop(0, `rgba(255,120,50,${0.17 + 0.07 * S(T * 12)})`); k.addColorStop(1, "rgba(255,80,30,0)"); c.fillStyle = k; c.fillRect(x - 100 * s, y - 190 * s, 200 * s, 200 * s); }
    if (e.k === "twirl") { const col2 = GL.SixArt.ROPE[f.spec && f.spec.offId] || "#cdb078", cy = y - 118 * s, a = T * 21, r = 112 * s * clamp((e.max - e.t) * 5, 0.2, 1); for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(255,240,205,${0.3 - i * 0.08})`; c.lineWidth = 7 - i; c.beginPath(); c.ellipse(x, cy, r, r * 0.27, 0, a - 1.4 - i * 0.7, a - i * 0.7); c.stroke(); } const ex = x + C(a) * r, ey = cy + S(a) * r * 0.27; GL.SixArt.rope(c, [x, y - 176 * s], [ex, ey], 0.05, 3, col2); GL.SixArt.loop(c, ex, ey, 17 * s, 7 * s, a, col2); }
    c.restore();
  };
  /* the button: how much of the wait is left, and whether it can be pressed */
  V.hud = (b, g, f) => { if (!b || !f.feat) return; const l = Z.label(f), t = b.querySelector("span"); if (t.textContent !== l) t.textContent = l; const q = Z.ready(g, f), w = f.eff && f.eff.k !== "boards" && f.eff.k !== "line" ? 1 : clamp(f.featCd / f.feat.cd, 0, 1), k = w.toFixed(2); if (b.w !== k) { b.w = k; b.style.setProperty("--w", w * 100 + "%"); } b.classList.toggle("off", !q); b.classList.toggle("can", q); const n = f.featCd > 0.05 && !q ? String(Math.ceil(f.featCd)) : ""; if ((b.dataset.w || "") !== n) b.dataset.w = n; };
  })(globalThis.GL);
