/* Gladiator · combat/view.js: draws a bout and reads the controls. The engine decides everything; this makes it felt.
   Fight.run(cfg, meta) resolves with {g, out, verdict}. */
(function (GL) {
  "use strict";
  const U = GL.U, P = GL.P, Rig = GL.Rig, E = GL.Engine, FX = GL.FX, Wr = GL.Wear, clamp = U.clamp, lerp = U.lerp, F = (GL.Fight = {}), VH = 720, GY0 = 468, GY1 = 662;
  let punch = 0, hold = 0, holdCd = 0, trauma = 0, kick = [0, 0, 0, 0], roll = 0, dim = 0, dimTo = 0, cine = null, calm = 0, cv, c, g, meta, raf = 0, last = 0, acc = 0, W = 1280, scale = 1, T = 0, cam, trails, layers, done, phase, flash, slow, verdictT, keys = {}, press = null, touch = { x: 0, z: 0, block: false }, human, callouts, lowFps = 0, frames = 0, theme, room = { l: 0, r: 1280, t: 90, b: 720, feet: 605 };

  const gy = (z) => lerp(GY0, GY1, z / g.D), gs = (z) => lerp(0.9, 1.12, z / g.D), wx = (x, z) => x * lerp(0.97, 1.03, z / g.D);

  /* bodies need room. The engine lets two fighters stand chest to chest; on screen they are eased apart so that the space between
     them, where the blows land, stays readable. Reach and hits are untouched */
  const at = (f) => f.x + (f.ox || 0);
  function spread(dt) { const L = g.list.filter(E.alive), k = 1 - Math.pow(0.0006, dt); g.list.forEach((f) => { f.want = 0; }); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.abs(a.z - b.z) > 46) continue; const foe = a.team !== b.team, need = foe ? (a.beast || b.beast ? 118 : 112) : 46, d = b.x - a.x, m = need - Math.abs(d); if (m <= 0) continue; const s1 = Math.abs(d) > 1 ? Math.sign(d) : a.face, w = m / 2 / (L.length > 3 ? 1.6 : 1); a.want -= s1 * w; b.want += s1 * w; } g.list.forEach((f) => { if (E.alive(f)) f.ox = lerp(f.ox || 0, clamp(f.want, -60, 60), k); }); }

  /* ---- weight: the camera, the pauses and the crowd ---- */
  const R = Math.random;
  /* in a crowd, what happens between two other people stays small: no words, no slow motion, no shaking */
  let aside = false; const APART = new Set(["hit", "block", "parry", "break", "evade", "clash", "feint", "steady", "netted", "wound", "blind"]);
  const call = (c1, t, col, big) => !aside && callouts.push({ x: at(c1), z: c1.z, t: 0, s: t, col, big, row: callouts.filter((o) => !o.num && o.t < 0.8 && Math.abs(o.x - at(c1)) < 230).length });
  /* the camera is knocked the way the blow went, trembles briefly and settles. v 0..1 */
  const shake = (v, dx = 0, dy = 0) => { if (!GL.set.shake || calm || aside) return; trauma = Math.min(0.85, trauma + v); kick[2] += dx * v * 420; kick[3] += dy * v * 420; };
  /* freeze the blow for a moment; never twice in quick succession, and a tap made meanwhile is kept */
  const freeze = (t) => { if (holdCd <= 0 && !aside) { hold = Math.max(hold, t); holdCd = 0.45; } };
  const roar = (amp, x, mood, hush) => GL.Arena.roar(layers, amp, x, mood, hush);
  const jolt = (f, k, z, pow, from) => { f.re = { k, z, pow, t: 0, back: from ? (from.x - f.x) * f.face < -4 : 0 }; };
  const wearOf = (f) => (GL.set.wear !== 0 && !f.beast && f.spec ? (f.spec.wr = f.spec.wr || Wr.fresh()) : null);
  const HEAVY = { over: "over", leap: "over", thrust: "thrust", poke: "thrust", lunge: "thrust", rush: "thrust" };
  /* the painted face by the health bar tells how it is going */
  function mug(f) { if (f.beast || !f.src) return; const q = f.hp / f.st.maxHp, n = q < 0.34 ? 2 : q < 0.67 ? 1 : 0; if (n === (f.mug || 0)) return; f.mug = n; const box = hud.querySelector(f === g.list[0] ? ".fc.me .por" : f === el.foe ? ".fc.foe .por" : ".x"); if (!box) return; const t = document.createElement("div"); t.innerHTML = GL.Portrait.img(f.src.id, "", { ...faceOf(f) }); if (t.firstElementChild) box.replaceWith(t.firstElementChild); }
  const faceOf = (f) => ({ ...(GL.G.fighters[f.src.id] || f.src.id === "me" ? GL.Portrait.look(f.src.id) : GL.Style.face(f.src)), hurt: meta.blunt ? 0 : f.mug || 0, feel: f.mug > 1 ? "pain" : f.mug ? "angry" : "" });

  function onEvent(e) {
    aside = !!human && E.alive(human) && g.list.length > 3 && APART.has(e.n) && e.a !== human && e.d !== human && e.c !== human; if (!aside) return react(e);
    const s = slow, p = punch, f = flash, L = FX.light; FX.light = () => {}; react(e); FX.light = L; slow = s; punch = p; flash = f; aside = false;
  }
  function react(e) {
    const who = e.d || e.c || e.a, px = who ? clamp(((wx(at(who), who.z) - cam.x) * cam.z) / (W / 2), -0.8, 0.8) : 0, A = (n) => GL.Audio.play(n, px), cry = (f, k, v = 1) => { if (f && !f.beast && f.src) GL.Audio.stands.cry(k, f.src.f, v, px); }, say = GL.Audio.stands.react, mine = (f) => !human || f === human || f.team === 0;
    switch (e.n) {
      case "swing": A(e.mv.hv || e.c.sp ? "heavy" : e.c.st.mv === "pole" ? "whoosh" : "swing"); if (e.c.beast) A("roar"); else if (e.mv.hv || e.c.sp || R() < 0.2) cry(e.c, "effort", e.mv.hv || e.c.sp ? 0.9 : 0.5); break;
      case "hit": {
        A(meta.blunt ? "wood" : e.crit ? "crit" : e.metal ? "crash" : e.mv.k === "bash" ? "thud" : { pole: "spear", sica: "hookcut", dagger: "stab", maul: "maul", sword: e.mv.k === "thrust" ? "stab" : "cut" }[e.a.st.mv] || "cut");
        const d = e.d, f = Math.sign(at(d) - at(e.a)) || e.a.face, pow = clamp((e.dmg / d.st.maxHp) * 5 + (e.crit ? 0.25 : 0) + (e.heavy ? 0.15 : 0) + (e.rip ? 0.15 : 0), 0.08, 1), s1 = gs(d.z), h = (d.beast ? 66 : FX.height(e.zone)) * s1, x = at(d) - f * (d.beast ? 34 : 12);
        FX.hit(e, pow, x, h, f); if (pow > 0.24 && R() < 0.35 + pow) cry(d, "pain", 0.45 + pow * 0.6); jolt(d, e.mv.k === "bash" ? "thrust" : HEAVY[e.mv.n] || "cut", e.zone, pow, e.a); const w = wearOf(d); if (w) Wr.hit(w, e.zone, pow, { blood: GL.set.blood && !meta.blunt, edge: e.mv.k !== "bash", metal: e.metal });
        if (!meta.blunt && GL.set.blood && e.mv.k !== "bash" && e.a.spec) e.a.spec.W1.wet = Math.min(0.95, (e.a.spec.W1.wet || 0) + 0.12 + pow * 0.35);
        if (pow > 0.5) { shake(0.2 + pow * 0.32, f, 0.25); freeze(0.02 + pow * 0.045); punch = Math.max(punch, pow * 0.055); FX.scuff(at(d), d.z, f, 26 + pow * 40); } if (e.crit) { slow = Math.max(slow, 0.16); flash = Math.max(flash, 0.12); }
        if (e.crit || e.rip || pow > 0.75) roar(0.55 + pow * 0.35, d.x, "shout"); mug(d);
        /* your blows are cheered, theirs are winced at */
        if (mine(e.a)) { if (e.crit || e.rip) say("great", 0.55 + pow * 0.45); else if (pow > 0.16) say("good", pow + (e.heavy ? 0.2 : 0)); } else if (pow > 0.4) say("bad", pow);
        if (e.a === human || d === human || human === null) callouts.push({ x: at(d) + (R() - 0.5) * 30, z: d.z, t: 0, s: String(Math.max(1, Math.round(e.dmg))), col: d === human ? "#ff9d86" : e.crit ? "#ffd75e" : "#fff4dc", big: e.crit || e.heavy ? 1 : 0, num: 1 });
        if (e.rip) call(e.a, "Riposte", "#ffd75e"); else if (e.counter && e.a === human) call(e.a, "Counter", "#ffd75e"); break; }
      case "block": { A("clang"); if (e.heavy) shake(0.26, Math.sign(at(e.d) - e.a.x)); jolt(e.d, "block", "", e.heavy ? 0.9 : 0.35, e.a); jolt(e.a, "jar", "", e.heavy ? 0.6 : 0.3); const f = Math.sign(at(e.d) - e.a.x) || e.a.face; FX.block(e, at(e.d) - f * 30, 110 * gs(e.d.z), f, e.heavy); const w = wearOf(e.d); if (w) Wr.hit(w, "torso", e.heavy ? 0.7 : 0.3, { block: 1 }); if (e.heavy) FX.scuff(at(e.d), e.d.z, f, 44); break; }
      case "parry": { A("parry"); const f = Math.sign(at(e.d) - e.a.x) || 1; shake(0.24, -f * 0.6); jolt(e.d, "parry", "", 0.9, e.a); FX.parry(at(e.d) - f * 34, e.d.z, 116 * gs(e.d.z), f); freeze(0.05); call(e.d, "Parry", "#ffe27a", 1); slow = Math.max(slow, 0.22); punch = Math.max(punch, 0.05); roar(0.6, at(e.d), "glad"); say(mine(e.d) ? "good" : "clash", 0.8); break; }
      case "break": { A("crash"); const f = Math.sign(at(e.d) - e.a.x) || 1; shake(0.42, f); FX.shatter(at(e.d) - f * 24, e.d.z, 108 * gs(e.d.z), f, /scutum|parmula/.test((e.d.spec || {}).off)); FX.scuff(at(e.d), e.d.z, f, 70); jolt(e.d, "block", "", 1, e.a); const w = wearOf(e.d); if (w) { Wr.hit(w, "torso", 1, { block: 1 }); Wr.hit(w, "torso", 1, { block: 1 }); } freeze(0.05); roar(0.65, at(e.d), "shout"); mug(e.d); say(mine(e.d) ? "bad" : "good", 0.8); call(e.d, "Guard broken", "#ff9d86", 1); break; }
      case "relic": call(e.c, e.t, "#8fe3ff", e.big); if (e.big) { say("great", 1); shake(0.4); slow = Math.max(slow, 0.5); flash = Math.max(flash, 0.2); roar(1, at(e.c), "shock"); } break;
      case "evade": call(e.c, "Dodge", "#bfe3d6"); FX.light(at(e.c), e.c.z, 100, 60, 0.2); roar(0.4, at(e.c), "glad"); if (mine(e.c)) say("ooh", 0.45); break; case "dodge": A("dodge"); FX.dust(at(e.c), e.c.z, 5, { d: -Math.sign(e.c.vx || -e.c.face) }); FX.scuff(at(e.c), e.c.z, Math.sign(e.c.vx || -e.c.face), 60); { const w = wearOf(e.c); if (w) w.dust = Math.min(1, w.dust + 0.03); } break;
      case "throw": A("net"); break; case "netted": A("net"); call(e.c, "Netted", "#e8d8a8", 1); break; case "free": FX.dust(at(e.c), e.c.z, 5); break;
      case "special": A("horn"); cry(e.c, "effort", 1); call(e.c, GL.specialOf(e.c.src, e.c.st.cls).name, "#ffcf5a", 1); slow = Math.max(slow, 0.18); dimTo = 0.75; FX.quake(at(e.c), e.c.z, 0.7); roar(0.6, at(e.c), "shout"); say("ooh", 0.8); break;
      case "sign": A("swell"); cry(e.c, "effort", 1); call(e.c, e.s.name, "#ff9b5a", 1); if (e.c.team === 1 && human && !e.c.told) { e.c.told = 1; banner(e.s.name, e.s.tip); } dimTo = 0.6; slow = Math.max(slow, 0.16); roar(0.5, at(e.c), "shock"); say("ooh", 0.7); break;
      case "cue": call(e.c, "Together", "#ffb08a"); break;
      case "quake": FX.quake(at(e.c), e.c.z, 1.6); shake(0.5, 0, 1); A("down"); break;
      case "steady": call(e.c, "Stands firm", "#bfe3d6"); FX.scuff(at(e.c), e.c.z, -e.c.face, 40); break;
      case "roll": FX.dust(at(e.c), e.c.z, 6, { d: Math.sign(e.c.vx || 1) }); if (e.c === human) call(e.c, "Rolled clear", "#bfe3d6"); break;
      case "teeter": { A("plank"); cry(e.c, "effort", 0.9); shake(0.2, 0, 0); call(e.c, "On the edge", "#ffe2a0", 0.9); roar(0.7, at(e.c), "tense"); break; }
      case "ringout": { A("plunge"); cry(e.c, "fall", 1); shake(0.45, e.c.out, 0.6); FX.splash(at(e.c) + e.c.out * 46, e.c.z); call(e.c, "Into the water", "#a9dfe6", 1); roar(1.1, at(e.c), "glad"); if (!cine && e.by && !g.list.some((x) => x.team === e.c.team && E.alive(x))) { cine = { t: 0, len: 99, on: e.by, off: e.c, big: grand() }; punch = 0.12; } break; }
      case "wound": call(e.c, { arm: "Arm wounded", legs: "Leg wounded", head: "Dazed", torso: "Ribs hurt" }[e.zone], "#ff8a70", 1); say(mine(e.c) ? "bad" : "ooh", 0.75); roar(0.5, at(e.c), "shock"); break;
      case "taunted": say("great", 0.5); break; case "gift": say("adore", 0.8); call(e.c, "Roses from the stands", "#ffb8a8", 1); FX.petals(at(e.c), e.c.z, 26); roar(0.7, at(e.c), "glad"); break;
      case "down": { cry(e.c, "fall", 1); const f = Math.sign(at(e.c) - (e.by ? e.by.x : at(e.c) - 1)) || 1; A("down"); shake(0.55, f, 0.4); FX.quake(at(e.c), e.c.z, 1.1); if (!meta.blunt) FX.pool(at(e.c), e.c.z, 20); roar(1.1, at(e.c), "shout", 0.22); mug(e.c); if (!g.list.some((x) => x.team === e.c.team && E.alive(x)) && e.by && !cine) { cine = { t: 0, len: 99, on: e.by, off: e.c, big: grand() }; punch = 0.16; } else say("fall", 0.9); break; }
      case "wave": A("horn"); banner(g.waves.length ? "The gate opens again" : "The last of them"); break; case "tired": if (e.c === human) { call(human, "Exhausted", "#ff9d86"); A("bad"); } break; case "nofuror": if (e.c === human) A("bad"); break;
      case "begin": A("horn"); GL.Audio.stands.herald("fight", 0.9, 0.35); if (!meta.blunt) { const s = g.list.find((x) => x.team === 1 && x.sig); if (s) setTimeout(() => { if (done && phase === "fight") banner(s.sig.name, s.sig.tip); }, g.cond ? 3200 : 700); } if (g.cond) setTimeout(() => { if (done) banner(GL.CONDS[g.cond].name, GL.CONDS[g.cond].d); }, 500); break;
      case "feint": A("swing"); call(e.c, e.fooled ? "Fooled them" : "Feint", e.fooled ? "#ffd75e" : "#d8cdb8", e.fooled ? 1 : 0); if (e.fooled) { say("ooh", 0.6); slow = Math.max(slow, 0.12); } break;
      case "clash": { A("parry"); A("clang"); shake(0.4); freeze(0.06); jolt(e.a, "jar", "", 1); jolt(e.d, "jar", "", 1); roar(0.6, e.x, "glad"); say("clash", 0.8); FX.clash(e.x, e.z, 116 * gs(e.z)); slow = Math.max(slow, 0.14); punch = 0.07; break; }
      case "floor": A("down"); cry(e.c, "pain", 1); if (e.c === human) banner("You are down", GL.ui.touch() ? "Tap fast to get up. Dodge to roll clear" : "Press any attack to get up. Dodge to roll clear"); say(mine(e.c) ? "bad" : "fall", 0.85); shake(0.55, 0, 1); FX.quake(at(e.c), e.c.z, 1.2); roar(1, at(e.c), "shout"); { const w = wearOf(e.c); if (w) w.dust = Math.min(1, w.dust + 0.25); } call(e.c, "Knocked down", "#ffd75e", 1); slow = Math.max(slow, 0.3); punch = 0.1; g.excite = Math.min(1, g.excite + 0.25); break;
      case "rise": FX.dust(at(e.c), e.c.z, 4); break;
      case "sand": A("net"); FX.sand(at(e.c) + e.c.face * 40, e.c.z, e.c.face); break;
      case "blind": call(e.c, "Blinded", "#e8d8a8", 1); say("boo", 0.6); break;
      case "read": if (e.t === human) { call(e.c, "Knows " + GL.HABIT[e.k], "#ffb08a"); chip(); } break;
      case "unread": chip(); break; case "plan": if (e.c.team === 1) chip(1); break;
      case "wind": call(e.c, "One last breath", "#ffb08a", 1); A("roar"); if (human && e.c.team === 1) banner(e.c.name + " will not go down", "They have found one last breath"); break;
      case "wish": say("word", 0.8); wishBox(); break; case "granted": say("adore", 0.9); wishBox(1); call(e.c, "The crowd is yours", "#ffd75e", 1); break; case "ungranted": wishBox(); break;
      case "gust": A("gust"); break;
      case "end": phase = "end"; verdictT = 0; slow = cine ? (cine.big ? 1 : 0.7) : 0.5; dimTo = 1; A(e.w === 0 ? "win" : "lose"); GL.Audio.stands.herald("victor", 1, 1.5); if (e.w === 0) GL.Audio.stands.herald("name", 1, 2.7); say(e.w === 0 ? "win" : "lose", cine && cine.big ? 1 : 0.8); break;
    }
    if (["hit", "parry", "break", "netted"].includes(e.n)) g.excite = Math.min(1, g.excite + 0.05);
  }

  /* ---- drawing ---- */
  function fighter(f, fdt) {
    if (f.out) { f.sink = Math.min(1, (f.sink || 0) + fdt * 2.2); if (f.sink > 0.98) f.wet = 1; } const x = wx(at(f), f.z) + (f.out || 0) * 58 * (f.sink || 0), y = gy(f.z) + (f.sink || 0) ** 2 * 62, s = gs(f.z), t = T + f.uid; f.spec = f.spec || (f.beast ? null : { ...Rig.spec({ ...f.src, wood: meta.blunt }, f.team) });
    if (f.spec && meta.theme === "myth" && !f.myth) { f.myth = 1; f.spec.col = f.team ? "#30455a" : "#7b1f3a"; f.spec.col2 = "#f0d080"; f.spec.hq = Math.max(f.spec.hq, 4); }
    if (human && g.list.length > 3 && f !== human && !f.end && !f.out && (((x - cam.x) * cam.z) < -W / 2 - 240 || ((x - cam.x) * cam.z) > W / 2 + 240)) { trails.delete(f); return; } /* out of the picture */
    const st = f.end || f.state, base = { st, t: f.end ? f.endT : f.t, time: t, moving: f.moving, walk: f.walk, back: f.vx * f.face < 0, dur: f.dur, flinch: f.flinch, why: f.why, react: f.re };
    Wr.now = T; Wr.lite = GL.Fight.low; if (f.spec && f.spec.wr && !meta.blunt) Wr.hurt(f.spec.wr, 1 - f.hp / f.st.maxHp, fdt);
    const S = f.spec; let pose = null; if (!f.beast) { f.gk = lerp(f.gk || 0, f.guard ? 1 : 0, 0.35); if (f.mv) { base.mv = f.mv.n; base.w = f.mv.w; base.a = f.mv.a; base.r = f.mv.r; } pose = Rig.pose({ ...base, stance: S.stance, sty: S.sty, idle: T < 2.2 ? S.idle : 0, twin: S.twin, pole: S.pole, guard: f.gk > 0.05, guardK: f.gk, tired: f.stam < f.st.maxSt * 0.2 && f.state === "idle", seed: f.uid });
      /* leave the last pose instead of jumping out of it */
      const id = st + (f.mv ? f.mv.n : ""); if (id !== f.pid) { if (f.pid !== undefined) { f.from = f.lp; f.bt = 0; } f.pid = id; f.bl = st === "attack" ? Math.min(0.07, f.mv ? f.mv.w * 0.4 : 0.07) : /stagger|floor|down|dead/.test(st) ? 0.05 : 0.12; } if (f.from) { f.bt += fdt; const q = f.bt / f.bl; if (q >= 1) f.from = null; else pose = Rig.blend(f.from, pose, U.ease(q)); } f.lp = pose; }
    if (f.out) { c.save(); c.beginPath(); c.rect(x - 200, y - 420, 400, 420 - 62 * f.sink ** 2 + 4 + Math.sin(T * 3) * 1.4); c.clip(); } if (f.out) void 0; else if (pose) FX.shadow(c, x, y, s, f.face, pose, S, f.y); else { c.fillStyle = "rgba(30,12,4,.36)"; c.beginPath(); c.ellipse(x + 6, y + 3, 62 * s, 10 * s, 0, 0, 7); c.fill(); }
    if (f === human) { c.strokeStyle = "rgba(255,214,120,.55)"; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 3, 40 * s, 10 * s, 0, 0, 7); c.stroke(); }
    const tr0 = hold > 0 && f.re && f.re.t < 0.05 ? (Math.floor(T * 60) % 2 ? 2.2 : -2.2) * f.re.pow : 0; c.save(); c.translate(x + tr0, y - f.y * s); c.scale(s * f.face, s);
    if (f.beast) { if (f.mv) { base.mv = f.mv.n; base.w = f.mv.w; base.a = f.mv.a; base.r = f.mv.r; } if (f.re) { const e = Math.exp(-f.re.t * 9) * f.re.pow; c.rotate(-0.16 * e); c.translate(-10 * e, 3 * e); } }
    if (f.beast) { Rig.beast(c, f.beast, base); c.restore(); return; }
    const tip = Rig.draw(c, S, pose, { time: t, guard: f.guard, netOut: f.st.net && f.netCd > 0 });
    if (f.out) { c.restore(); c.restore(); c.strokeStyle = "rgba(220,240,242,.7)"; c.lineWidth = 2; for (let i = 0; i < 2; i++) { const q = (T * 0.7 + i * 0.5) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(x, y - 62 * f.sink ** 2 + 4, 26 + q * 50, 5 + q * 9, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; return; }
    if (f.state === "netted") { c.strokeStyle = "rgba(226,206,150,.9)"; c.lineWidth = 1.3; c.beginPath(); for (let i = -4; i <= 4; i++) { c.moveTo(i * 10 - 6, -132 + Math.abs(i) * 7); c.quadraticCurveTo(i * 15, -70, i * 13, -4); } for (let j = 0; j < 7; j++) { c.moveTo(-34 - j * 3, -116 + j * 17); c.quadraticCurveTo(4, -100 + j * 18, 40 + j * 3, -116 + j * 17); } c.stroke(); }
    if (f.bleedT > 0 && R() < fdt * 6) FX.bleed(at(f) + (R() - 0.5) * 14, f.z + 1, 90 * s);
    c.restore();
    /* blade trail */
    const m = f.mv, live = f.state === "attack" && m.k !== "bash" && m.k !== "net" && f.t > m.w * 0.82 && f.t < m.w + m.a + 0.05, tr = trails.get(f) || []; if (live) { const w = (px, py) => [x + px * s * f.face, y - f.y * s + py * s]; tr.push([...w(tip.x, tip.y), ...w(tip.hx, tip.hy), 0]); if (tr.length > 9) tr.shift(); } else if (tr.length) tr.shift(); trails.set(f, tr);
    if (tr.length > 1) ribbon(tr, f.sp ? "255,176,64" : f.rip > 0 || f.sly > 0 ? "255,214,110" : "255,250,232", m && m.hv ? 0.62 : 0.42);
    /* a trace of where they stood */
    if (f.state === "dodge" && pose && GL.set.q && !F.low && T - (f.gt || 0) > 0.07) { f.gt = T; FX.ghost({ x: at(f), z: f.z - 1, p: pose, f: f.face, s }); }
    /* mark for allies and enemies in a crowded ring */
    if (E.alive(f) && g.list.length > 2 && f !== human) { c.fillStyle = f.team ? "#c33b26" : "#8fb8a0"; c.beginPath(); c.moveTo(x - 7, y - 196 * s); c.lineTo(x + 7, y - 196 * s); c.lineTo(x, y - 186 * s); c.fill(); if (f.team) { const w = 46; c.fillStyle = "rgba(20,8,4,.7)"; c.fillRect(x - w / 2, y - 207 * s, w, 5); c.fillStyle = "#c8452e"; c.fillRect(x - w / 2, y - 207 * s, (w * f.hp) / f.st.maxHp, 5); } }
    if (f.state === "stagger" && (f.why === "fooled" || f.why === "blind" || f.why === "exhaust" || f.why === "head")) for (let i = 0; i < 3; i++) { const a = T * 6 + i * 2.1; c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(x + Math.cos(a) * 22 * s, y - 186 * s + Math.sin(a) * 6, 3, 0, 7); c.fill(); }
    if (human && f === human.tgt && f.state === "attack" && (f.mv.hv || (f.sp && f.mv.w > 0.24)) && f.t < f.mv.w) { c.fillStyle = "rgba(255,90,50," + (0.5 + 0.5 * Math.sin(T * 30)) + ")"; c.font = "800 34px Cinzel,serif"; c.textAlign = "center"; c.fillText("!", x, y - 200 * s); }
  }
  /* the sweep of a blade: between two frames it is bent along the arc the weapon really took */
  function ribbon(tr, col, al) {
    const pts = []; for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i], a0 = Math.atan2(a[1] - a[3], a[0] - a[2]); let da = Math.atan2(b[1] - b[3], b[0] - b[2]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); const l0 = Math.hypot(a[0] - a[2], a[1] - a[3]), l1 = Math.hypot(b[0] - b[2], b[1] - b[3]), n = Math.min(6, 1 + Math.floor(Math.abs(da) * 5)); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const q = k / n, r = lerp(l0, l1, q), an = a0 + da * q, hx = lerp(a[2], b[2], q), hy = lerp(a[3], b[3], q); pts.push([hx + Math.cos(an) * r, hy + Math.sin(an) * r, hx + Math.cos(an) * r * 0.42, hy + Math.sin(an) * r * 0.42]); } }
    const N = pts.length - 1; for (let i = 1; i <= N; i++) { const a = pts[i - 1], b = pts[i], q = i / N, w = 1 - q; c.fillStyle = `rgba(${col},${(q * q * al).toFixed(3)})`; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(lerp(b[2], b[0], w * 0.7), lerp(b[3], b[1], w * 0.7)); c.lineTo(lerp(a[2], a[0], w * 0.7), lerp(a[3], a[1], w * 0.7)); c.fill(); }
    c.strokeStyle = `rgba(${col},${al * 1.3})`; c.lineWidth = 1.6; c.beginPath(); for (let i = Math.floor(N * 0.4); i <= N; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke();
  }
  function draw(dt) {
    const H = cv.height / scale; c.setTransform(scale, 0, 0, scale, 0, 0); const z = cam.z * (1 + punch), sk = trauma * trauma, sx = Math.sin(T * 61) * sk * 13 + kick[0], sy = Math.cos(T * 53) * sk * 9 + kick[1]; roll = Math.sin(T * 47) * sk * 0.011 + (cine && cine.big ? U.ease(clamp(cine.t / 2, 0, 1)) * -0.012 : 0);
    /* the view keeps the sand at the bottom whatever the window shape */
    /* the middle of the sand sits on the feet line, and the pair stands in the middle of the free space */
    cam.f = cam.f === undefined || phase !== "end" ? room.feet : lerp(cam.f, room.feet + (590 - gy(cam.fz ?? 90)) * z, 1 - Math.pow(0.02, dt)); const FY = 590, mid = (room.l + room.r) / 2, up = (cam.f / z), hw = Math.max(mid, W - mid) / z + 20; c.save(); c.translate(mid + sx, cam.f + sy); if (Math.abs(roll) > 0.0004) c.rotate(roll); c.scale(z * (roll ? 1.01 : 1), z * (roll ? 1.01 : 1)); c.translate(0, -FY);
    const px = cam.x - g.W / 2;  const bx = (l, f) => -l / 2 - px * f;
    GL.Arena.draw(c, layers, { bx, hw: hw + 20, T, ex: g.excite, up: up + 14, FY });
    /* the world behind falls into shadow and the light stays on the sand */
    if (dim > 0.01) { c.fillStyle = `rgba(18,7,10,${(dim * 0.46).toFixed(3)})`; c.fillRect(-hw - 30, FY - up - 40, hw * 2 + 60, up + 60); if (cine && cine.t > 0.5 && theme !== "rain") rays(clamp((cine.t - 0.5) / 0.9, 0, 1) * (cine.big ? 1 : 0.6), FY, up); }
    c.translate(-cam.x, 0); c.drawImage(layers.ground, -200, GY0 - 34, 1900, 300); { const gy = GY0 + 262; c.fillStyle = layers.deep; c.fillRect(-900, gy, 3300, 1200); } GL.Arena.props(c, layers, T); if (g.ring) GL.Arena.bridge(c, layers, g.ring, { gy, wx, D: g.D }, T);
    const L = g.list.slice().sort((a, b) => (E.alive(a) ? 1 : 0) - (E.alive(b) ? 1 : 0) || a.z - b.z); FX.draw(c, 0); L.forEach((f) => fighter(f, dt)); FX.draw(c, 1);
    for (const n of g.shots) { const x = wx(n.x, n.z), y = gy(n.z) - 104 + n.t * 60, r = 24 + n.t * 60; c.strokeStyle = "#e2ce96"; c.lineWidth = 1.5; c.save(); c.translate(x, y); c.rotate(n.t * 9 * n.face); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7); } for (let k = 1; k < 4; k++) { c.moveTo((r * k) / 3, 0); c.ellipse(0, 0, (r * k) / 3, (r * k * 0.7) / 3, 0, 0, 6.28); } c.stroke(); c.fillStyle = "#6c6f74"; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 2.6, 0, 7); c.fill(); } c.restore(); }
    c.textAlign = "center"; for (const o of callouts) { o.t += dt; const q = o.t / (o.num ? 0.8 : 1.1), y = gy(o.z) - 178 - U.outQ(Math.min(1, q)) * 40 - (o.row || 0) * 27, s = o.big ? 27 : 20; c.globalAlpha = clamp(2 - q * 2, 0, 1); c.font = "800 " + s * (q < 0.12 ? 1.3 : 1) + "px Cinzel,serif"; c.lineWidth = 5; c.strokeStyle = "rgba(30,12,6,.85)"; c.lineJoin = "round"; const hf = c.measureText(o.s).width / 2 + 12, q0 = cam.x + (-mid) / z + hf, q1 = cam.x + (W - mid) / z - hf, ox = clamp(wx(o.x, o.z), q0, Math.max(q0, q1)), oy = Math.max(y, 590 - (cam.f - room.t - 34) / z); c.strokeText(o.s, ox, oy); c.fillStyle = o.col; c.fillText(o.s, ox, oy); } c.globalAlpha = 1; callouts = callouts.filter((o) => o.t < 1.1);
    c.restore();
    if (theme === "night") { c.fillStyle = "rgba(10,8,34,.24)"; c.fillRect(0, 0, W, H); } if (theme === "rain") { c.strokeStyle = "rgba(200,215,225,.4)"; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 97 + T * 300) % (W + 60) - 30, y = (i * 53 + T * 1100 + i * i) % H; c.moveTo(x, y); c.lineTo(x - 5, y + 20); } c.stroke(); }
    weatherFx(H, dt);
    if (flash > 0) { c.fillStyle = "rgba(255,226,160," + flash * 0.5 + ")"; c.fillRect(0, 0, W, H); flash -= dt * 2.4; }
    /* bars close in for the last blow */
    if (cine) { const q = U.ease(clamp(cine.t / 0.45, 0, 1)) * (1 - U.ease(clamp((cine.t - cine.len) / 0.4, 0, 1))), b = H * (cine.big ? 0.085 : 0.05) * q; if (b > 0.5) { c.fillStyle = "#0c0504"; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b + 1); } }
    if (human && human.hp < human.st.maxHp * 0.3 && E.alive(human)) { const a = 0.24 + 0.12 * Math.sin(T * 5), q = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); q.addColorStop(0, "rgba(130,10,0,0)"); q.addColorStop(1, "rgba(130,10,0," + a + ")"); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    if (W > H) { if (layers.vig?.W !== W || layers.vig?.H !== H) { const q = P.canvas(W / 4, H / 4), d = q.getContext("2d"); d.scale(0.25, 0.25); P.vignette(d, W, H, 0.5); layers.vig = { W, H, q }; } c.drawImage(layers.vig.q, 0, 0, W, H); }
  }
  /* shafts of sun (or torch smoke) over the winner */
  function rays(a, FY, up) { c.save(); c.globalCompositeOperation = "lighter"; const w = cine.on, X = wx(at(w), w.z) - cam.x; for (let i = 0; i < 4; i++) { const d = (i - 1.5) * 46 + Math.sin(T * 0.5 + i) * 10, y1 = FY + 40, g1 = c.createLinearGradient(0, FY - up, 0, y1); g1.addColorStop(0, `rgba(255,220,150,${0.13 * a})`); g1.addColorStop(1, "rgba(255,200,120,0)"); c.fillStyle = g1; c.beginPath(); c.moveTo(X + d - 170 - 12, FY - up - 20); c.lineTo(X + d - 170 + 26, FY - up - 20); c.lineTo(X + d * 1.7 + 44, y1); c.lineTo(X + d * 1.7 - 34, y1); c.fill(); } c.restore(); }
  /* a fight worth remembering: titles, finals, death matches and the great arenas */
  const grand = () => !!(meta.grand || meta.tier >= 4);
  /* what the sky is doing: shafts of low sun, blown sand, shaking heat */
  function weatherFx(H, dt) {
    const k = g.cond; if (!k) return; const e = room.r - room.l; void e;
    if (k === "sun") { const x = g.sun > 0 ? W : 0, q = c.createRadialGradient(x, H * 0.12, 10, x, H * 0.12, W * 0.75); q.addColorStop(0, "rgba(255,232,170,.62)"); q.addColorStop(0.35, "rgba(255,206,120,.2)"); q.addColorStop(1, "rgba(255,190,100,0)"); c.fillStyle = q; c.fillRect(0, 0, W, H); if (human && human.face === g.sun && E.alive(human)) { c.fillStyle = "rgba(255,236,190," + (0.09 + 0.03 * Math.sin(T * 2)) + ")"; c.fillRect(0, 0, W, H); } }
    if (k === "wind") { const v = g.gust ? 1 : 0.25; c.strokeStyle = "rgba(236,212,164," + 0.42 * v + ")"; c.lineWidth = 1.6; c.beginPath(); const d = g.gust || 1; for (let i = 0; i < 26; i++) { const x = (((i * 131 + T * d * (240 + 620 * v)) % (W + 160)) + W + 160) % (W + 160) - 80, y = H * 0.35 + ((i * 71) % (H * 0.5)); c.moveTo(x, y); c.quadraticCurveTo(x + d * 30, y - 4 + Math.sin(T * 3 + i) * 5, x + d * (50 + 60 * v), y); } c.stroke(); if (g.gust && R() < dt * 30) FX.dust(cam.x + (R() - 0.5) * 700, R() * g.D, 1, { d: g.gust }); }
    if (k === "heat") { c.fillStyle = "rgba(255,190,90,.07)"; c.fillRect(0, 0, W, H); c.strokeStyle = "rgba(255,240,205,.1)"; c.lineWidth = 5; for (let j = 0; j < 4; j++) { c.beginPath(); for (let x = 0; x <= W; x += 40) c.lineTo(x, room.feet - 150 + j * 26 + Math.sin(x * 0.02 + T * 2.4 + j) * 6); c.stroke(); } }
    if (k === "slick" && theme !== "rain") { c.fillStyle = "rgba(60,80,100,.12)"; c.fillRect(0, 0, W, H); }
  }
  function camera(dt) {
    let focus = g.list.filter(E.alive); if (phase !== "fight" || !focus.length) focus = [g.list[0], g.list.find((f) => f.team === 1 && f.by === g.list[0]) || g.list.find((f) => f.team === 1)].filter(Boolean);
    /* after the last blow: both of them, then the one still standing */
    if (cine && cine.t > 0.75 && !meta.asked) focus = [cine.on];
    const h = human && E.alive(human) ? human : focus[0]; let near = focus; if (focus.length > 3) near = [h, h.tgt || h]; let a = 1e9, b = -1e9; near.forEach((f) => { const lie = f.end === "dead" ? at(f) - f.face * 130 : at(f); a = Math.min(a, at(f), lie); b = Math.max(b, at(f), lie); });
    const fw = room.r - room.l, span = b - a + (W > cv.height / scale ? 205 : 190), most = Math.min(phase === "end" || cine ? 2.05 : 1.7, (room.feet - room.t) / (phase === "end" ? 222 * gs(near[0].z) : 208)); cam.fz = near.reduce((n, f) => n + f.z, 0) / near.length; const zt = clamp(fw / span, Math.min(0.86, most), Math.max(0.6, most)); const half = fw / 2 / cam.z, xt = clamp((a + b) / 2, Math.min(g.W / 2, half - 170), Math.max(g.W / 2, g.W - half + 170)); const k = 1 - Math.pow(0.02, dt); cam.x = lerp(cam.x, xt, k); cam.z = lerp(cam.z, zt, k * 0.6); punch *= Math.pow(cine && cine.t < 0.7 ? 0.35 : 0.004, dt);
    /* a spring brings the camera back after a knock */
    trauma = Math.max(0, trauma - dt * 1.9); for (const i of [0, 1]) { kick[i + 2] += (-kick[i] * 320 - kick[i + 2] * 26) * dt; kick[i] = clamp(kick[i] + kick[i + 2] * dt, -12, 12); }
    dim += ((phase === "end" || cine ? Math.max(dimTo, 0.8) : dimTo) - dim) * (1 - Math.pow(0.02, dt)); if (phase === "fight") dimTo = Math.max(0, dimTo - dt * 1.1); if (cine) cine.t += dt;
  }

  /* ---- controls ---- */
  const MAP = { KeyJ: "light", KeyK: "heavy", KeyU: "bash", KeyI: "special", KeyT: "taunt", Space: "dodge", KeyZ: "light", KeyX: "heavy", KeyC: "bash", KeyV: "special" };
  const gate = (e) => e.target && /INPUT|TEXTAREA/.test(e.target.tagName);
  function kd(e) { if (gate(e)) return; if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); keys[e.code] = 1; if (MAP[e.code] && !e.repeat) press = MAP[e.code]; if (e.code === "Escape" || e.code === "KeyP") F.pause(); }
  const ku = (e) => { delete keys[e.code]; };
  const blur = () => { keys = {}; touch.block = false; if (phase === "fight" && g && !F.paused && human) F.pause(true); };
  /* a quick swipe across the sand dodges that way */
  let swipe = null, sw = null; const sd = (e) => { if (e.pointerType === "touch" && e.target === cv) sw = [e.clientX, e.clientY, performance.now(), e.pointerId]; }, su = (e) => { if (!sw || e.pointerId !== sw[3]) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1], d = Math.hypot(dx, dy); if (d > 36 && performance.now() - sw[2] < 420 && human && phase === "fight") { swipe = [dx / d, dy / d]; press = "dodge"; } sw = null; }; addEventListener("pointerdown", sd); addEventListener("pointerup", su);
  function md(e) { if (e.target !== cv || e.pointerType === "touch") return; press = e.button === 2 ? null : "light"; if (e.button === 2) keys.Mouse2 = 1; if (e.button === 1) press = "heavy"; }
  const mu = (e) => { if (e.button === 2) delete keys.Mouse2; }, nomenu = (e) => { if (e.target === cv) e.preventDefault(); };
  const input = () => { const o = { mx: (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x, mz: (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + touch.z, block: keys.KeyL || keys.ShiftLeft || keys.ShiftRight || keys.Mouse2 || touch.block, press }; if (swipe) { o.mx = swipe[0]; o.mz = swipe[1]; o.block = false; swipe = null; } press = null; return o; };
  F.press = (k) => { press = k; }; F.touch = touch;

  /* ---- HUD (DOM) ---- */
  let hud, el;
  const bar = (k, cls) => `<div class="fb ${cls}"><i id="${k}"></i><b id="${k}g"></b></div>`;
  function buildHud() {
    const foes = g.list.filter((x) => x.team === 1), me = g.list[0], card = (f, s) => `<div class="fc ${s}">${f.beast ? `<div class="por beast">${GL.icon("paw")}</div>` : GL.Portrait.img(f.src.id, "", faceOf(f))}<div class="fi"><div class="fn"><span>${U.esc(f.src ? GL.fname(f.src) : f.name)}</span><small>${f.beast ? "Beast" : GL.CLASSES[f.st.cls].name + ", level " + f.src.lvl}</small></div>${bar("hp" + s, "hp")}${bar("st" + s, "st")}${s === "me" ? bar("fu" + s, "fu") : ""}</div></div>`;
    hud.innerHTML = `<div class="ftop">${card(me, "me")}<div class="fmid"><div class="crowd"><span>Crowd</span><div class="cr"><i id="crI"></i></div></div><div id="fTime"></div></div><div id="foeCard">${card(foes[0], "foe")}</div></div><div id="fPlan"></div><div id="fWish"></div><div id="fBan"></div>
      <div class="fbtn"><button data-f="pause" aria-label="Pause">${GL.icon("pause")}</button></div>
      ${human ? `<div class="fsk"><button data-f="light"><kbd>J</kbd>${GL.icon("sword")}Strike</button><button data-f="heavy"><kbd>K</kbd>${GL.icon("up")}Heavy</button><button data-f="block"><kbd>L</kbd>${GL.icon("shield")}Guard</button><button data-f="dodge"><kbd>Space</kbd>${GL.icon("arrow")}Dodge</button><button data-f="bash" id="kB"><kbd>U</kbd>${{ net: "Net", kick: "Kick", shield: "Bash" }[GL.CLASSES[human.st.cls].bash]}</button><button data-f="special" id="kS"><kbd>I</kbd>${GL.specialOf(human.src, human.st.cls).name}</button><button data-f="taunt" id="kT"><kbd>T</kbd>${human.st.tech.sand ? "Sand" : "Taunt"}</button></div><div class="stick" id="stick"><i></i></div>` : `<div class="fsk coach ${meta.seat ? "seat" : ""}"><span>${meta.seat ? (meta.seat > 1 ? "The best seat is yours." : "Your money is on the sand.") : "From the box, you shout:"}</span>${[["press", "Press them"], ["wait", "Wait and counter"], ["tire", "Tire them out"], ["show", "Play to the crowd"], ["none", "Fight as you please"]].map(([k, t]) => `<button data-f="o:${k}" class="${k === "none" ? "on" : ""}">${t}</button>`).join("")}<button data-f="skip">Skip to the end</button></div>`}<div id="fOver"></div>`;
    el = {}; ["hpme", "hpmeg", "stme", "stmeg", "fume", "hpfoe", "hpfoeg", "stfoe", "crI", "fTime", "fBan", "fOver", "kB", "kS", "foeCard"].forEach((k) => { el[k] = document.getElementById(k); }); el.foe = foes[0]; F.card = card;
    const st = document.getElementById("stick"); if (st) { const mv = (e) => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1); touch.x = Math.abs(x) > 0.2 ? x : 0; touch.z = Math.abs(y) > 0.25 ? y : 0; st.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; st.onpointerdown = (e) => { st.setPointerCapture(e.pointerId); st.on = 1; mv(e); }; st.onpointermove = (e) => { if (st.on) mv(e); }; st.onpointerup = st.onpointercancel = () => { st.on = 0; touch.x = touch.z = 0; st.firstElementChild.style.transform = ""; }; }
  }
  const setW = (e, v) => { const s = "scaleX(" + clamp(v, 0, 1).toFixed(3) + ")"; if (e && e.s !== s) { e.s = s; e.style.transform = s; } };
  function updHud() {
    const a = g.list[0]; let b = a.tgt && a.tgt.team === 1 ? a.tgt : el.foe; if (b !== el.foe) { el.foe = b; el.foeCard.innerHTML = F.card(b, "foe"); ["hpfoe", "hpfoeg", "stfoe"].forEach((k) => { el[k] = document.getElementById(k); }); chip(); }
    a.ghost = lerp(a.ghost ?? 1, a.hp / a.st.maxHp, 0.05); b.ghost = lerp(b.ghost ?? 1, b.hp / b.st.maxHp, 0.05);
    setW(el.hpme, a.hp / a.st.maxHp); setW(el.hpmeg, a.ghost); setW(el.stme, a.stam / a.st.maxSt); setW(el.stmeg, a.capSt / a.st.maxSt); setW(el.fume, a.furor / 100); setW(el.hpfoe, b.hp / b.st.maxHp); setW(el.hpfoeg, b.ghost); setW(el.stfoe, b.stam / b.st.maxSt); setW(el.crI, a.favor / 100);
    if (el.kS) el.kS.classList.toggle("rdy", human.furor >= human.st.spCost); if (el.kB && human.st.net) el.kB.classList.toggle("off", human.netCd > 0);
    const tx = g.cfg.touch ? (g.pts || [0, 0]).join(" – ") : g.wave > 1 || g.waves.length ? "Wave " + g.wave : Math.floor(g.t / 60) + ":" + String(Math.floor(g.t % 60)).padStart(2, "0"); if (el.tx !== tx) { el.tx = tx; el.fTime.textContent = tx; }
  }
  /* under the enemy's bars: how they mean to win, and what they have learned about you */
  function chip(fresh) { const b = el && el.foe, e = document.getElementById("fPlan"); if (!e) return; const a = b && b.ai; e.innerHTML = a && a.plan && !b.beast && b.team === 1 ? `<span class="${fresh ? "new" : ""}">${GL.PLANS[a.plan].name}</span>${a.read && human && b.tgt === human ? `<span class="rd">Knows ${GL.HABIT[a.read]}</span>` : ""}` : ""; }
  function wishBox(ok) { const e = document.getElementById("fWish"); if (!e) return; const w = g.wish; e.className = ok ? "ok" : w ? "on" : ""; if (ok) { e.innerHTML = `<b>The crowd roars</b>`; setTimeout(() => { if (e.className === "ok") e.className = ""; }, 1500); } else if (w) { const [t, d] = GL.WISHES[w.k]; e.innerHTML = `<small>The crowd shouts</small><b>${t}</b><span>${w.k === "brk" ? "Use " + { net: "the net", kick: "Kick", shield: "Bash" }[GL.CLASSES[human.st.cls].bash] + " on a raised guard" : d}</span><i style="animation-duration:${w.max}s"></i>`; } }
  function banner(t, sub) { if (!el || !el.fBan) return; el.fBan.innerHTML = `<div class="ban"><b>${U.esc(t)}</b>${sub ? `<span>${U.esc(sub)}</span>` : ""}</div>`; clearTimeout(banner.t); banner.t = setTimeout(() => { if (el.fBan) el.fBan.innerHTML = ""; }, 2100); }

  const TUT = [[["Move with WASD or the arrow keys", "Slide the stick to move"], (h) => h.walk > 90 || Math.abs(h.x - g.W / 2 + 170) > 40], [["Press J to strike. Press it again to chain blows", "Tap Strike. Tap it again to chain blows"], (h) => h.stats.thrown >= 3], [["Hold L to raise your guard. Raise it late and you parry", "Hold Guard to raise your shield. Raise it late and you parry"], (h) => h.stats.block + h.stats.parry > 0], [["Space dodges. Hold a direction to choose where", "Tap Dodge. Push the stick to choose where"], (h) => h.stamD || h.stats.dodge > 0 || h.state === "dodge"], [["K is a heavy blow: slow, and it hurts. U breaks a raised guard", "Heavy is slow, and it hurts. The button above it breaks a raised guard"], (h) => h.kindMove === "heavy" || h.kindMove === "bash"], [["When the gold bar is ready, press I", "When the top right button glows gold, tap it"], () => false]];
  function tutorial() { if (!meta.tut || !human || !GL.set.hints) return; const i = meta.ti || 0; if (i >= TUT.length) return; const tc = GL.ui.touch() ? 1 : 0, sk = i + "." + tc; if (meta.shown !== sk) { meta.shown = sk; el.fBan.innerHTML = `<div class="tip">${TUT[i][0][tc]}</div>`; } if (TUT[i][1](human)) meta.ti = i + 1; }

  /* ---- loop ---- */
  function size() { const [w, h] = GL.ui.box(), d = Math.min(devicePixelRatio || 1, 2); let pw = Math.min(w * d, GL.set.q ? 1600 : 960); if (F.low) pw = Math.min(pw, F.low > 1 ? 780 : 1000); cv.width = Math.round(pw); cv.height = Math.round((pw * h) / w); W = Math.max(h > w ? 720 : 940, VH * (w / h)); scale = cv.width / W; arrange(); }
  /* where the fight may happen: under the health bars, above or between the thumb controls. In the arena's own units. */
  function arrange() {
    const [w] = GL.ui.box(), u = W / w, H = cv.height / scale, tall = H > W, R0 = (s) => { const e = hud && hud.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? { l: r.left * u, r: r.right * u, t: r.top * u, b: r.bottom * u } : null; };
    const vd = done && phase === "end" && R0(".verdict"); if (phase === "end") { const b = vd ? vd.t : H; room = vd && vd.l > W * 0.4 ? { l: 0, r: vd.l, t: 16, b: H, feet: H * 0.88 } : { l: 0, r: W, t: 16, b, feet: vd ? b - 22 : H * 0.8 }; return; } const top = R0(".ftop"), st = R0("#stick"), pad = R0(".fsk"), t0 = top ? top.b : 90; room = { l: 0, r: W, t: t0, b: H, feet: H * 0.84 }; if (!pad) return;
    if (tall) { room.b = Math.min(pad.t, st ? st.t : H) - 14; room.feet = Math.min(room.b - 26, t0 + (room.b - t0) * 0.8); } else if (st) { if (H / u < 560) { room.l = Math.min(st.r + 10, W * 0.3); room.r = Math.max(pad.l - 10, W * 0.62); room.feet = H * 0.84; } else { room.feet = Math.min(H * 0.77, pad.t - 24); room.b = pad.t; } } else { room.b = pad.t; room.feet = Math.min(H * 0.84, pad.t - 20); }
  }
  function frame(now) {
    if (!done) return; raf = requestAnimationFrame(frame); let dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (F.paused) return;
    /* drop resolution once if this machine cannot keep up */
    frames++; if (dt > 0.03) lowFps++; if (frames === 120) { if (lowFps > 45 && !F.low) { F.low = 1; size(); } else if (lowFps > 80 && F.low === 1 && g.list.length > 3) { F.low = 2; size(); } frames = lowFps = 0; }
    T += dt; let k = 1; if (slow > 0) { slow -= dt; k = 0.3; } holdCd -= dt; if (hold > 0) { hold -= dt; k = 0; } if (phase === "end" && verdictT >= 0.4) g.stop = 0; const fz = hold > 0 || g.stop > 0; layers.rT = (layers.rT ?? 9) + dt; layers.moodT = (layers.moodT || 0) - dt;
    acc += dt * k; const st = 1 / 60; let n = 0; while (acc >= st && n++ < 5) { acc -= st; if (phase === "fight" || (phase === "end" && verdictT < 0.4)) { E.step(g, st, human && !(g.stop > 0) ? input() : null); while (g.ev.length) onEvent(g.ev.shift()); } }
    if (phase === "end") { if (verdictT >= 0.4 && !fz) g.list.forEach((f) => { f.t += dt * Math.max(k, 0.55); f.flinch = 0; if (f.state === "attack" && f.mv && f.t > f.mv.w + f.mv.a + f.mv.r) { f.state = "idle"; f.mv = null; f.t = 0; } }); /* the bout is over, but the last fall and the last swing play out */ verdictT += dt; g.excite = Math.max(g.excite, 0.55); if (cine && verdictT > 0.2 && !hud.cine) { hud.cine = 1; arrange(); hud.classList.add("cine"); } if (cine && cine.t > 1 && !cine.show) { cine.show = 1; if (!cine.on.beast && E.alive(cine.on)) { cine.on.end = "win"; cine.on.endT = 0; cine.on.guard = 0; } if (g.winner === 0) { FX.petals(cine.on.x, cine.on.z, cine.big ? 44 : 18, 300); roar(1.15, cine.on.x, "glad"); if (cine.big) { banner("Victoria", GL.fname(g.list[0].src)); } } } if (verdictT > (cine ? (cine.big ? 2.7 : 2.1) : 1.5) && !meta.asked) { meta.asked = 1; closing(); } }
    if (!fz) spread(dt); FX.step(fz ? dt * 0.12 : dt * (k < 1 ? 0.5 : 1));
    g.list.forEach((f) => { if (f.re && (f.re.t += fz ? 0 : dt * k) > 0.7) f.re = null; const wr = f.spec && f.spec.wr; if (wr && E.alive(f)) wr.sweat = Math.max(wr.sweat, (1 - f.stam / f.st.maxSt) * 0.7); if (!fz && Math.abs(f.kx || 0) > 130 && R() < dt * 26) FX.dust(at(f), f.z, 1, { d: Math.sign(f.kx) * 0.6 });
      /* heavy swings and lunges drag the sand along */
      if (f.state === "attack" && f.mv && f.mv.hv && f.t > f.mv.w && f.swept !== f.mv) { f.swept = f.mv; FX.dust(at(f) + f.face * 30, f.z, 3, { d: f.face * 0.7, k: 0.9 }); } if ((f.y || 0) > 6) f.air = 1; else if (f.air) { f.air = 0; FX.quake(at(f), f.z, 0.8); shake(0.2, 0, 1); }
      if (f.end) f.endT += dt; if (f.moving && E.alive(f) && Math.floor(f.walk / 60) !== f.lastStep) { f.lastStep = Math.floor(f.walk / 60); const hw = f.beast || f.st.weight > 13; FX.step_(at(f), f.z + (f.lastStep % 2 ? 3 : -3), f); if (R() < (hw ? 0.9 : 0.55)) FX.dust(at(f) - f.face * 8, f.z, 1, { k: hw ? 0.85 : 0.65, s: 20 }); if (f.spec && f.spec.wr) f.spec.wr.dust = Math.min(1, f.spec.wr.dust + 0.0035); GL.Audio.play(g.ring ? "plank" : f.beast || f.st.weight < 12 ? "sandstep" : "jingle", clamp(((at(f) - cam.x) * cam.z) / (W / 2), -0.8, 0.8)); } });
    if (human) { const q = human.hp / human.st.maxHp, z = el.foe ? el.foe.hp / el.foe.st.maxHp : 1; GL.Audio.heat(clamp(1.1 - Math.min(q, z) * 1.3, 0, 1)); }
    feel(); camera(dt); draw(dt); updHud(); tutorial();
  }
  /* how the stands feel: blows landing raise it, a lull lets it settle, two people one blow from the end hold every breath */
  function feel() {
    const a = g.list[0], b = el.foe || g.list[1], q = a.hp / a.st.maxHp, z = b ? b.hp / b.st.maxHp : 1, low = clamp((0.42 - Math.min(q, z)) / 0.3, 0, 1), even = 1 - clamp(Math.abs(q - z) * 2.2, 0, 1), on = phase === "fight";
    GL.Audio.stands.feel(clamp(g.excite * 0.9 + low * even * 0.3 + (layers.rT < 2 ? (layers.rA || 0) * 0.25 : 0), 0, 1), on ? low * (0.45 + even * 0.55) * (g.excite > 0.75 ? 0.6 : 1) : meta.asked ? 0.7 : 0);
  }
  function closing() {
    if (cine) cine.len = cine.t + (g.winner === 0 && !meta.verdict ? 1.2 : 0); const w = g.winner === 0, me = g.list[0]; g.list.filter((f) => E.alive(f) && !f.beast).forEach((f) => { if (f.end !== "win") { f.end = "win"; f.endT = 0; } f.guard = 0; });
    const foe = g.list.filter((x) => x.team === 1 && x.state === "down" && !x.beast).pop(), ask = w && foe && meta.verdict && human;
    if (!ask) return setTimeout(() => finish(null), w ? 1500 : 1700);
    const m = GL.Bouts.mercy(foe.favor, foe.src, meta.tier || 1), cr = m > 0.72 ? "The crowd is on its feet, shouting for mercy." : m > 0.5 ? "Most of the crowd wants mercy." : m > 0.36 ? "The crowd is divided." : "Thumbs turn. They want an end to it."; void me; GL.Audio.stands.react(m > 0.6 ? "mercy" : m > 0.4 ? "split" : "death", 0.85); g.excite = 1;
    el.fOver.innerHTML = `<div class="verdict"><h2>${U.esc(foe.src.name)} raises a finger</h2><p>${cr} The editor waits to see what you will do.</p><div class="mm"><i style="width:${Math.round(m * 100)}%"></i><span>Mercy</span><span>Death</span></div><div class="row"><button class="btn gold" data-v="spare">Step back. Let them live</button><button class="btn red" data-v="kill">Finish it</button></div><small>${GL.free() ? "If you kill without need, you owe the owner compensation." : "Every owner remembers who killed their fighters."}</small></div>`;
    requestAnimationFrame(() => done && arrange());
    el.fOver.querySelectorAll("[data-v]").forEach((b) => { b.onclick = () => { el.fOver.innerHTML = ""; arrange(); const v = b.dataset.v; if (v === "kill") { const a = g.list[0]; a.end = null; a.state = "attack"; a.mv = { ...E.M.sword.heavy, n: a.st.mv === "pole" ? "lunge" : "over", w: 0.4, a: 0.12, r: 0.7 }; a.t = 0; a.x = foe.x - a.face * 66; const go = () => { a.t += 1 / 60; if (a.t < 1.1) setTimeout(go, 16); else { a.state = "idle"; a.end = "win"; a.endT = 0; } }; go(); setTimeout(() => { foe.end = "dead"; foe.endT = 0; GL.Audio.play("crit"); shake(0.6, 0, 1); FX.quake(foe.x, foe.z, 1); FX.pool(foe.x, foe.z, 30); roar(1.1, foe.x, m > 0.55 ? "shock" : "shout", 0.3); slow = 0.3; GL.Audio.stands.react(m > 0.55 ? "boo" : "fall", 1); }, 440); setTimeout(() => finish("kill"), 2300); } else { GL.Audio.stands.react("great", 1); roar(1, g.list[0].x, "glad"); FX.petals(g.list[0].x, g.list[0].z, 30); banner("Missus", "Sent away alive"); setTimeout(() => finish("spare"), 1500); } }; });
  }
  function finish(v) { if (!done) return; const d = done, o = GL.Bouts.outcome(g); stop(); d({ g, out: o, verdict: v }); }
  function stop() { done = null; Wr.now = undefined; Wr.lite = 0; cancelAnimationFrame(raf); ["keydown", "keyup", "pointerdown", "pointerup", "contextmenu", "blur"].forEach((n, i) => removeEventListener(n, [kd, ku, md, mu, nomenu, blur][i])); GL.Audio.stands.leave(); GL.Audio.mood("calm"); keys = {}; layers = null; FX.end(); hud.classList.remove("cine"); hud.cine = 0; }
  F.pause = (force) => { if (!done || phase !== "fight") return; F.paused = force === true ? true : !F.paused; keys = {}; last = performance.now(); el.fOver.innerHTML = F.paused ? `<div class="verdict"><h2>Paused</h2><p class="tkeys">Slide the stick to move, or swipe the sand to dodge. Hold Guard to block, and raise it late to parry. The button glows gold when your special is ready.</p><ul class="moves"><li><b>Run-in</b> Run at them, then Strike</li><li><b>Slip</b> Dodge, then Strike at once</li><li><b>Finisher</b> Strike, Strike, Heavy</li><li><b>Feint</b> Heavy, then Guard before it lands</li><li><b>Knocked down</b> Tap to rise sooner, or Dodge to roll clear</li></ul><p class="keys"><kbd>WASD</kbd> move <kbd>J</kbd> strike <kbd>K</kbd> heavy <kbd>L</kbd> guard, raise it late to parry <kbd>Space</kbd> dodge <kbd>U</kbd> break guard <kbd>I</kbd> special <kbd>T</kbd> taunt</p><div class="row"><button class="btn gold" data-f="pause">Back to the sand</button>${human ? `<button class="btn" data-f="yield">Yield the bout</button>` : ""}</div></div>` : ""; };
  F.active = () => !!done; GL.on("box", () => { if (done) { size(); requestAnimationFrame(() => done && arrange()); } });
  F.run = (cfg, m) => new Promise((res) => {
    meta = { ...m, blunt: cfg.blunt, theme: cfg.theme }; cv = document.getElementById("fight"); c = cv.getContext("2d", { alpha: false }); hud = document.getElementById("fhud"); cfg.intro = 2.2; g = E.create(cfg); human = g.list[0].ctrl === "human" ? g.list[0] : null; theme = cfg.theme; if (cfg.dmgScale && human) g.list.filter((x) => x.team === 1).forEach((x) => { x.st.dmg *= cfg.dmgScale; });
    layers = GL.Arena.build(m.style || "wood", cfg.theme, m.city); cam = { x: g.W / 2, z: 0.9, lift: 0 }; trails = new Map(); callouts = []; FX.reset(layers, { wx, gy, GY0 }, { theme: cfg.theme, blunt: cfg.blunt }); hold = holdCd = trauma = roll = dim = dimTo = punch = 0; kick = [0, 0, 0, 0]; cine = null; calm = globalThis.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0; phase = "fight"; flash = slow = acc = T = 0; press = null; keys = {}; touch.x = touch.z = 0; touch.block = false; F.paused = false; done = res; last = performance.now(); GL.ui.settle(); buildHud(); chip(); size();
    hud.onclick = (e) => { const b = e.target.closest("[data-f]"); if (!b) return; const f = b.dataset.f; if (f === "pause") return F.pause(); if (f === "yield") { F.paused = false; el.fOver.innerHTML = ""; const h = g.list[0]; h.hp = 0; h.state = "down"; h.t = 0; h.mv = null; g.list.slice(1).filter((x) => x.team === 0).forEach((x) => { x.state = "down"; x.hp = 0; x.t = 0; x.mv = null; }); return; } if (f === "skip") { let n = 0; while (!g.over && n++ < 20000) { g.stop = 0; E.step(g, 1 / 30); g.ev.length = 0; } phase = "end"; verdictT = 1; return; } if (f.startsWith("o:")) { GL.AI.order(g.list[0], f.slice(2)); hud.querySelectorAll(".coach button").forEach((x) => x.classList.toggle("on", x === b)); GL.Audio.play("click"); } };
    hud.onpointerdown = (e) => { const b = e.target.closest(".fsk [data-f]"); if (!b || !human) return; e.preventDefault(); if (b.dataset.f === "block") { touch.block = true; touch.id = e.pointerId; } else press = b.dataset.f; }; hud.onpointerup = hud.onpointercancel = (e) => { if (e.pointerId === touch.id) touch.block = false; };
    ["keydown", "keyup", "pointerdown", "pointerup", "contextmenu", "blur"].forEach((n, i) => addEventListener(n, [kd, ku, md, mu, nomenu, blur][i])); GL.Audio.mood("fight"); GL.Audio.heat(0); GL.Audio.place(cfg.theme === "rain" ? "rain" : cfg.theme === "night" ? "night" : m.style === "yard" ? "ludus" : ""); GL.Audio.stands.enter(layers.crowd.length ? clamp(0.6 + (m.tier || 1) * 0.09, 0.6, 1) : 0, (g.list[0].src || {}).name); if (!cfg.blunt) GL.Audio.stands.herald("name", 0.95, 0.5); GL.Audio.play("drum"); banner(m.title || "To the sand", m.sub); raf = requestAnimationFrame(frame);
  });
  F.dbg = () => ({ g, cam, human, layers, cine, hud, freeze, press: () => press });
})(globalThis.GL);
