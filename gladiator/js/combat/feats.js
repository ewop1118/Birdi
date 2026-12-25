/* Gladiator · combat/feats.js: the technique of every class, as rules. They run inside the ordinary bout (engine.js): the same breath, poise, guard, dodge and falls,
   and the same blows for whatever comes out of them. A technique is either a move of its own, or a state (c.eff) that lasts for a while and bends the rules for its owner. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, E = GL.Engine, X = GL.Six, B = GL.Body, Z = (GL.Feats = {}), { ev, stagger, favor, furor, spend, resolve, begin, floor, alive } = E.kit;
  const m = (n, w, a, r, o = {}) => ({ n, w, a, r, d: 0, rc: 0, rcAbs: 0, s: 1, p: 0, l: 0, k: "feat", ...o });
  const MV = (Z.MV = {
    wheel: m("wheel", 0.1, 0.3, 0.05, { ghost: 1 }), vault: m("polevault", 0.16, 0.44, 0.12, { hop: 1, ghost: 1 }), hurl: m("grab", 0.32, 0.1, 0.5, { grab: 1, armor: 1, l: 24 }), scratch: m("scratch", 0.3, 0.12, 0.14), strew: m("strew", 0.18, 0.08, 0.16), whistle: m("whistle", 0.3, 0.08, 0.16), catch: m("catch", 0.06, 0.55, 0.3),
    shove: m("bash", 0.12, 0.12, 0.34, { k: "bash", rcAbs: 98, l: 34, breaks: 1, armor: 1 }), impale: m("lunge", 0.05, 0.14, 0.42, { k: "thrust", rc: 1.14, d: 1.55, p: 34, l: 16, armor: 1, push: 74 }), rear: m("rearup", 0.32, 0.16, 0.34, { k: "bash", rcAbs: 112, d: 1.7, p: 60, breaks: 1, kd: 1, aoe: 1, armor: 1, push: 110 }),
    cast: m("cast", 0.3, 0.06, 0.3, { k: "javelin", rcAbs: 560, d: 1.2, p: 26, pin: 1 }), tread: m("tread", 0.24, 0.14, 0.3, { k: "bash", rcAbs: 108, d: 1.35, p: 30, unblock: 1, armor: 1, open: 5 }), leap: m("vault", 0.24, 0.16, 0.3, { k: "slash", d: 1.35, rc: 1.15, p: 30, l: 100, hop: 1, armor: 1 }),
  });
  const LAST = { boards: 2.4, helm: 2.6, set: 2.8, open: 4.5, line: 9, twirl: 1.7 };
  const of = (c) => (c.beast || c.st.mv === "fist" || !GL.CLASSES[c.st.cls] ? null : GL.CLASSES[c.st.cls].feat);
  Z.of = of; Z.on = (c, k) => !!c.eff && c.eff.k === k;
  Z.init = (g, c) => { c.eff = null; c.featCd = 0; c.lame = 0; c.lost = 0; c.numb = 0; c.shaft = 0; const f = of(c); if (!f || g.cfg.fists) { c.feat = null; return; } const ms = (c.src && c.src.mastery && c.src.mastery[c.st.cls]) || {}; c.feat = { ...f, cd: f.cd * (1 - 0.05 * Math.min(6, Object.values(ms).reduce((a, b) => a + b, 0))) }; c.rode = !!c.mount; };
  /* what the button says right now */
  Z.label = (c) => { const f = c.feat; if (!f) return ""; if (f.id === "boards" && c.eff) return "Shove"; if (f.id === "whistle") return c.mount ? "Rear up" : c.rode ? "Whistle" : "Leaping Cut"; if (f.id === "pin") return shafted(c) ? "Step on it" : "Pin"; return { boards: "Boards", wheel: "Round", vault: "Vault", helm: "Head down", set: "Set spear", open: "Open arms", hurl: "Throw", line: "The line", thorns: "Thorns", twirl: "Rope", catch: "Catch" }[f.id]; };
  const shafted = (c) => { const t = c.tgt; return !!(t && t.shaft > 0 && alive(t) && Math.abs(t.x - c.x) < 250 && Math.abs(t.z - c.z) < 60); };
  Z.ready = (g, c) => { const f = c.feat; if (!f) return false; if (Z.on(c, "boards")) return true; if (c.eff && c.eff.k !== "line") return false; if (f.id === "pin" && shafted(c)) return c.stam > 8; if (f.id === "pin" && c.jav <= 0) return false; if (f.id === "twirl" && g.shots.some((n) => n.kind === "noose" && n.a === c)) return false; return c.featCd <= 0 && c.stam > f.st * 0.6; };
  const eff = (g, c, k, o) => { c.eff = { k, t: LAST[k], max: LAST[k], ...o }; };
  const over = (g, c) => { const e = c.eff; if (!e) return; c.eff = null; if (e.k === "line") c.nerve = Math.min(c.nerve || 0, 0.3); ev(g, "featoff", { c, k: e.k }); }; Z.over = over;

  /* ================= the button ================= */
  Z.use = (g, c) => {
    const f = c.feat; if (!f) return; if (!Z.ready(g, c)) { ev(g, "nofeat", { c, why: f.id === "pin" && c.jav <= 0 ? "No javelins left" : c.featCd > 0 ? "" : c.stam <= f.st * 0.6 ? "Out of breath" : "" }); return; }
    const t = c.tgt, id = f.id, face = () => { if (t && !c.mount) c.face = t.x >= c.x ? 1 : -1; }, go = (mv) => { begin(g, c, mv); c.kindMove = "feat"; };
    if (id === "boards" && c.eff) return shove(g, c); face();
    if (id === "pin" && shafted(c)) { t.shaft = 0; spend(c, 9); go({ ...MV.tread, l: clamp(Math.abs(t.x - c.x) - 56, 16, 190), hop: 1 }); ev(g, "feat", { c, id: "tread" }); return; }
    c.featCd = id === "whistle" && !c.rode ? 9 : id === "whistle" && c.mount ? 11 : f.cd; spend(c, f.st); c.combo = 0; ev(g, "feat", { c, id: id === "whistle" && c.mount ? "rear" : id === "whistle" && !c.rode ? "leap" : id });
    switch (id) {
      case "boards": case "helm": case "open": case "set": case "twirl": eff(g, c, id, { load: 0, n: 0, tick: 0.12 }); c.state = "idle"; c.mv = null; c.t = 0; if (id === "twirl" && c.rope) { c.rope.bound = null; c.rope = null; } break;
      case "wheel": go(MV.wheel); c.path = null; break;
      case "vault": go(MV.vault); { const lo = g.ring ? g.ring[0] + 20 : 60, hi = g.ring ? g.ring[1] - 20 : g.W - 60, room = c.face > 0 ? c.x - lo : hi - c.x, d = room < 120 ? c.face : -c.face; c.path = { x: c.x, x1: clamp(c.x + d * (d === c.face && t ? Math.abs(t.x - c.x) + 170 : 250), lo, hi) }; } break;
      case "hurl": go(MV.hurl); break; case "line": go(MV.scratch); break; case "thorns": go(MV.strew); break; case "catch": go(MV.catch); break;
      case "whistle": if (c.mount) { c.mount.hp -= c.mount.max * 0.07; go(MV.rear); } else go(c.rode ? MV.whistle : MV.leap); break;
      case "pin": go(MV.cast); break;
    }
  };
  const shove = (g, c) => { const e = c.eff, q = Math.min(5, e.load); c.eff = null; const t = c.tgt; if (t) c.face = t.x >= c.x ? 1 : -1; begin(g, c, { ...MV.shove, d: 0.8 + q * 0.62, p: 30 + q * 15, push: 60 + q * 22, kd: q >= 2.4 ? 1 : 0 }); c.kindMove = "feat"; if (q > 0.5) c.stats.fine = (c.stats.fine || 0) + 1; ev(g, "burst", { c, q }); };

  /* it came off: counted, for lessons and for the record */
  const fine = (c) => { c.stats.fine = (c.stats.fine || 0) + 1; };

  /* ================= how it bends the rules ================= */
  /* before the engine reads what a fighter wants */
  Z.steer = (g, c, want) => {
    const e = c.eff; let w = want; if (g.thorns && g.thorns.length && c.ctrl !== "human" && !c.beast && c.ai && c.ai.base.skill > 0.4 && c.state === "idle") for (const q of g.thorns) if (q.by.team !== c.team && Math.abs(c.x + Math.sign(w.mx || 0) * 30 - q.x) < q.r + 8 && Math.abs(c.x - q.x) >= q.r - 6 && Math.abs(c.z - q.z) < 34) { w = { ...w, mx: 0, mz: q.z > g.D / 2 ? -1 : 1 }; break; }
    if (!e) return w; const b = w.press;
    if (e.k === "boards") { if (b === "light" || b === "heavy" || b === "bash" || b === "feat" || b === "dash") { shove(g, c); return { mx: 0, mz: 0 }; } if (b === "dodge") { over(g, c); return w; } return { ...w, block: 1, press: null }; }
    if (e.k === "set") { if (b === "dodge" || b === "light" || b === "heavy" || b === "special" || b === "bash" || (e.max - e.t > 0.5 && c.ctrl === "human" && Math.abs(w.mx || 0) > 0.6)) { over(g, c); return b === "light" ? { ...w, press: "heavy" } : w; } return { mx: 0, mz: 0, block: 0 }; }
    if (e.k === "helm" || e.k === "open") return { ...w, block: 0, press: b === "bash" && e.k === "helm" ? "light" : b }; if (e.k === "twirl") return { ...w, block: 0, press: b === "dodge" ? b : null }; return w;
  };
  Z.speed = (c) => (c.lame > 0 ? 0.62 : 1) * (!c.eff ? 1 : c.eff.k === "helm" ? 1.45 : c.eff.k === "boards" ? 0.8 : c.eff.k === "twirl" ? 0.95 : c.eff.k === "open" ? 1.06 : 1);
  Z.quick = (c) => (Z.on(c, "open") ? 0.85 : 1);
  /* a blow has just been started: whoever comes in head down opens the guard with it */
  Z.begun = (g, c) => { if (Z.on(c, "helm") && c.mv.k !== "feat") { c.eff = null; fine(c); c.mv.breaks = 1; c.mv.d *= 1.2; c.mv.armor = 1; } };
  Z.power = (g, a, d, mv) => { let k = 1; if (a.numb > 0 && mv.k !== "bash") k *= 0.66; if (d.eff) { if (d.eff.k === "open") k *= 1.24; if (d.eff.k === "helm" && !mv.hv && !a.sp && d.face * (a.x - d.x) > 0) k *= 0.6; } if (a.behind > 0 && mv.k !== "bash" && d.face * (a.x - d.x) < 0) { k *= 1.22; a.behind = 0; } return k; };
  Z.steady = (d, mv) => (!d.eff ? 1 : d.eff.k === "line" ? 0.5 : d.eff.k === "helm" && !(mv && mv.hv) ? 0.2 : 1);
  Z.ghost = (c) => c.state === "attack" && !!c.mv && !!c.mv.ghost && c.t > c.mv.w * 0.6 && c.t < c.mv.w + c.mv.a;
  /* true: the blow never arrives as a blow */
  Z.incoming = (g, a, d, mv) => {
    if (Z.ghost(d)) { if (d.gid !== d.mvId) { d.gid = d.mvId; d.stats.dodge++; favor(g, d, 4); furor(d, 6); ev(g, "evade", { c: d }); } return true; }
    const front = d.face * (a.x - d.x) >= -4;
    if (Z.on(d, "boards") && front && !mv.unblock && (d.state === "idle")) { const q = mv.hv || mv.k === "bash" ? 1.4 : a.sp ? 1.2 : 0.8; d.eff.load += q; d.eff.t = Math.max(d.eff.t, 0.7); d.stats.block++; furor(d, 4); favor(g, d, 2); d.kx += a.face * 50; if (!mv.shot) a.kx -= a.face * (mv.hv ? 120 : 60); ev(g, "boarded", { d, a, mv, heavy: !!mv.hv, x: (a.x + d.x) / 2, z: d.z, q: d.eff.load }); return true; }
    if (d.state === "attack" && d.mv && d.mv.n === "catch" && d.t < d.mv.w + d.mv.a && front && !mv.unblock && mv.k !== "bash") {
      d.stats.parry++; fine(d); favor(g, d, 9); furor(d, 14); if (mv.shot) { ev(g, "caught", { c: d, a, shot: 1 }); return true; }
      d.state = "idle"; d.mv = null; d.t = 0; d.rip = 0.55; d.stam = Math.min(d.capSt, d.stam + 8); a.stam = Math.max(0, a.stam - 12); a.numb = 4.5; a.lieT = a.lieT || 0; stagger(g, a, 0.66, "lock"); a.kx += Math.sign(d.x - a.x) * 60; g.stop = 0.1; ev(g, "caught", { c: d, a }); return true;
    }
    return false;
  };
  /* nets, ropes and arrows that slide off */
  Z.deflect = (g, o, n) => { if (Z.ghost(o) || Z.on(o, "twirl") || (Z.on(o, "helm") && o.face !== n.face)) { ev(g, "glance", { c: o }); favor(g, o, 4); return true; } return false; };
  Z.landed = (g, a, d, mv) => { if (Z.on(a, "open") && mv.k !== "feat") { if (++a.eff.n === 2) fine(a); a.stam = Math.min(a.capSt, a.stam + 9); a.flowT = Math.max(a.flowT, 1.6); } if (mv.pin || mv.n === "tread" || mv.n === "rearup" || mv.n === "vault" && a.kindMove === "feat") fine(a); if (mv.pin && alive(d)) { d.lame = 2.6; ev(g, "limp", { c: d }); } if (mv.n === "tread" && alive(d) && !d.beast) { d.openT = Math.max(d.openT || 0, 5); d.jv = 0; stagger(g, d, 1.05, "break"); ev(g, "trodden", { c: d, a }); } };
  Z.stopped = (g, a, d, mv) => { if (mv.k === "javelin") { d.shaft = mv.pin ? 6 : 3.6; if (mv.pin) { d.lame = Math.max(d.lame, 1.2); fine(a); } } };

  /* the part of a move that does something. true: the engine need not look for anybody to hit */
  Z.active = (g, c, v) => {
    if (v.k !== "feat") return false; if (v.done) return true; const t = c.tgt;
    if (v.n === "grab") {
      let o = null; for (const q of g.list) if (q.team !== c.team && alive(q) && q.state !== "floor" && !(q.safe > 0) && (q.x - c.x) * c.face > -14 && (q.x - c.x) * c.face < 88 && Math.abs(q.z - c.z) < 34 && (!o || Math.abs(q.x - c.x) < Math.abs(o.x - c.x))) o = q;
      if (!o) return true; v.done = 1; if (o.state === "dodge" && o.t < o.st.iframes || Z.ghost(o)) { ev(g, "evade", { c: o }); return true; }
      v.r *= 0.7; c.hits.add(o); X.unhorse(g, o, 0); o.lieT = -9; o.guard = 0; if (o.eff) over(g, o); resolve(g, c, o, m("hurl", 0, 0, 0, { k: "bash", d: 1.75, unblock: 1, shot: 1, push: 1 })); if (!alive(o)) return true;
      o.kx = 0; const big = o.beast && o.mass > 1.5; if (o.beast) stagger(g, o, big ? 0.7 : 1.1, "yank"); else floor(g, o, c); if (!big && !(o.st.mods.rooted)) { const lo = g.ring ? g.ring[0] + 14 : 60, hi = g.ring ? g.ring[1] - 14 : g.W - 60; o.toss = { t: 0, x: o.x, x1: clamp(c.x - c.face * 128, lo, hi) }; } fine(c); ev(g, "hurled", { c, d: o }); return true;
    }
    if (v.n === "catch" || v.n === "wheel" || v.n === "polevault") return true; v.done = 1;
    if (v.n === "scratch") { eff(g, c, "line", { x: c.x + c.face * 6, z: c.z }); fine(c); ev(g, "lined", { c }); }
    else if (v.n === "strew") { const x = clamp(c.x + c.face * 46, 90, g.W - 90); (g.thorns = g.thorns || []).push({ x, z: c.z, r: 66, t: 11, n: 7, by: c, met: new Map() }); if (g.thorns.length > 3) g.thorns.shift(); c.kx -= c.face * 640; fine(c); ev(g, "strewn", { c, x, z: c.z }); }
    else if (v.n === "whistle") { const s = c.x > g.W / 2 ? 1 : -1; g.back = { x: s > 0 ? g.W + 220 : -220, z: c.z, dir: -s, c }; ev(g, "called", { c }); }
    void t; return true;
  };
  /* up again */
  const mount = (g, c) => { const M = c.st.maxHp * 0.72; c.mount = { hp: M * 0.45, max: M }; c.foot = c.way; c.way = { ...c.way, ...B.WAY.horse, knack: c.way.knack, tip: c.way.tip }; c.mass *= 1.7; if (c.eff) over(g, c); c.state = "idle"; c.mv = null; c.seq = null; c.t = 0; c.y = 0; c.ux = g.back.dir * 190; c.face = g.back.dir; X.wield(g, c, 0); favor(g, c, 8); fine(c); ev(g, "mounted", { c }); };

  /* ================= time passes ================= */
  Z.tick = (g, c, dt) => {
    c.featCd = Math.max(0, (c.featCd || 0) - dt); c.lame = Math.max(0, (c.lame || 0) - dt); c.lost = Math.max(0, (c.lost || 0) - dt); c.numb = Math.max(0, (c.numb || 0) - dt); c.shaft = Math.max(0, (c.shaft || 0) - dt); c.behind = Math.max(0, (c.behind || 0) - dt);
    const e = c.eff; if (!e) return; if (/floor|netted|stagger/.test(c.state) && !(e.k === "line" && c.state === "stagger")) return over(g, c); e.t -= dt;
    if (e.k === "boards") { if (e.t <= 0) return shove(g, c); return; } if (e.t <= 0) return over(g, c);
    if (e.k === "line") { const off = Math.abs(c.x - e.x) > 96 || Math.abs(c.z - e.z) > 70; e.off = off ? (e.off || 0) + dt : 0; if (e.off > 0.6) return over(g, c); if (!off) { c.nerve = Math.min(1, (c.nerve || 0) + dt * 0.22); c.kx *= Math.pow(0.02, dt); c.stam = Math.min(c.capSt, c.stam + c.st.regen * 0.4 * dt); } }
    if (e.k === "open") c.flowT = Math.max(c.flowT, 0.4);
    if (e.k === "set" && c.state === "idle") for (const o of E.foes(g, c)) { const dx = (o.x - c.x) * c.face, v = -o.ux * c.face; if (dx > 16 && dx < c.st.reach * (1.02 + clamp(v / 900, 0, 0.3)) + 10 && Math.abs(o.z - c.z) < 34 && o.state !== "floor" && !(o.safe > 0) && !(o.state === "dodge" && o.t < o.st.iframes)) { const q = clamp(v / 200, 0, 1.4); c.eff = null; begin(g, c, { ...MV.impale, d: 1.9 + q * 0.9, p: 38 + q * 40, breaks: q > 0.3 ? 1 : 0, kd: q > 0.4 ? 1 : 0 }); c.kindMove = "feat"; fine(c); if (o.mount && q > 0.5) o.throwBy = c; ev(g, "impaled", { c, d: o, q }); break; } }
    if (e.k === "twirl" && (e.tick -= dt) <= 0) { e.tick = 0.3; e.n++; c.kindMove = "feat"; ev(g, "hum", { c }); for (const o of E.foes(g, c)) if (Math.abs(o.x - c.x) < 124 && Math.abs(o.z - c.z) < 46 && o.state !== "floor") { resolve(g, c, o, m("twirl", 0, 0, 0, { k: "bash", d: 0.42, p: 11, push: 62, shot: 1 })); if (e.n < 9) { e.n = 9; fine(c); } if (alive(o) && o.state === "attack" && !(o.mv && o.mv.armor) && !o.guard) stagger(g, o, 0.3, "yank"); } }
  };
  /* where the body goes when the legs are not the ones deciding. Runs after the engine has put everybody's feet on the ground */
  Z.after = (g, c, dt) => {
    const v = c.mv; if (c.toss) { const q = (c.toss.t += dt) / 0.4; if (q >= 1 || (c.state !== "floor" && c.state !== "stagger")) { c.x = q >= 1 ? c.toss.x1 : c.x; c.toss = null; c.y = 0; ev(g, "slam", { c }); } else { c.x = U.lerp(c.toss.x, c.toss.x1, q); c.y = Math.sin(q * Math.PI) * 92; } }
    if (c.state !== "attack" || !v || !v.ghost) return; const q = clamp((c.t - v.w) / v.a, 0, 1); if (c.t < v.w) return;
    if (v.n === "polevault") { const p = c.path; if (!p) return; c.x = U.lerp(p.x, p.x1, U.ease(q)); if (q >= 1 && !v.done) { v.done = 1; c.path = null; c.netCd = 0; fine(c); const t = c.tgt; if (t) c.face = t.x >= c.x ? 1 : -1; ev(g, "netback", { c }); } }
    else { if (v.done) return; const t = c.tgt; if (!c.path) { const lo = g.ring ? g.ring[0] + 12 : 58, hi = g.ring ? g.ring[1] - 12 : g.W - 58, d = t ? Math.sign(t.x - c.x) || 1 : c.face, far = t ? Math.abs(t.x - c.x) : 999, to = t ? t.x + d * 62 : 0; c.path = { x: c.x, z: c.z, d, ok: !!t && far < 200 && to > lo && to < hi, s: c.z > g.D / 2 ? -1 : 1 }; if (c.path.ok && (!t.beast || t.mass < 2)) t.lost = v.a + (t.ctrl === "human" ? 0.4 : 0.62 - t.ai.base.skill * 0.18); } const p = c.path;
      if (p.ok && t) c.x = U.lerp(p.x, t.x + p.d * 62, U.ease(q)); else if (t) c.x = U.lerp(p.x, t.x - p.d * 66, U.ease(q) * (Math.abs(t.x - p.x) > 80 ? 0.8 : 0)); c.z = clamp(p.z + p.s * Math.sin(q * Math.PI) * 34, 10, g.D - 10);
      if (q >= 1 && !v.done) { v.done = 1; c.path = null; if (p.ok && t) { c.face = -p.d; c.behind = 1.1; fine(c); ev(g, "behind", { c, d: t }); } } }
  };
  Z.world = (g, dt) => {
    const h = g.back; if (h) { h.x += h.dir * 640 * dt; h.z += clamp(h.c.z - h.z, -90 * dt, 90 * dt); if (!h.done && (h.x - h.c.x) * h.dir > -26) { h.done = 1; if (alive(h.c) && !/floor|netted|stagger/.test(h.c.state)) { mount(g, h.c); g.back = null; return; } h.c.featCd = Math.min(h.c.featCd, 9); ev(g, "rodeby", { c: h.c }); } if (h.x < -260 || h.x > g.W + 260) if (h.done) g.back = null; }
    if (!g.thorns || !g.thorns.length) return;
    for (const q of g.thorns) { q.t -= dt; for (const o of g.list) if (o.team !== q.by.team && alive(o) && o.state !== "floor" && !(o.state === "dodge") && !(o.y > 4) && Math.abs(o.x - q.x) < q.r && Math.abs(o.z - q.z) < 30 && Math.hypot(o.ux || 0, o.uz || 0) > 24 && g.t > (q.met.get(o) || 0) && q.n > 0) { q.met.set(o, g.t + 1.2); q.n--; o.lame = 2.4; if (o.mount) { o.mount.hp -= o.mount.max * 0.16; ev(g, "shy", { c: o }); } else resolve(g, q.by, o, m("thorn", 0, 0, 0, { k: "thorn", d: 0.5, p: 5, low: 1, unblock: 1, shot: 1, push: 1 })); ev(g, "limp", { c: o }); } }
    if (g.thorns.some((q) => q.t <= 0 || q.n <= 0)) g.thorns = g.thorns.filter((q) => q.t > 0 && q.n > 0);
  };

  /* ================= thinking ================= */
  /* returns true when that settles what to do this moment */
  Z.think = (g, c, dt, w, a, p, t) => {
    if (a.tame || c.beast) return false; const S = c.st, dx = t.x - c.x, ad = Math.abs(dx), dz = Math.abs(t.z - c.z), dir = Math.sign(dx) || 1, rnd = g.rnd, e = t.eff, atk = t.state === "attack" && t.mv, wise = (0.35 + p.skill * 0.75) * (g.cfg.show ? 2.2 : 1);
    /* what the other one is up to: some see through it and some do not, and they make up their mind once */
    const sees = (o) => { if (a.eyed !== o) { a.eyed = o; a.wise = rnd() < 0.2 + p.skill * 0.7; } return a.wise; }, back = (n) => { if (ad < n) { w.mx = -dir; w.mz = c.z > g.D / 2 ? -0.5 : 0.5; } if (S.block > 0.35) w.block = 1; return true; };
    if (e && c.state === "idle" && !c.mount && !S.bow) { const front = (c.x - t.x) * t.face > 0; if (e.k === "set" && front && ad < t.st.reach + 110 && sees(e)) return back(t.st.reach + 52); if (e.k === "boards" && front && ad < S.reach + 60 && sees(e)) return back(t.st.reach + 40); if (e.k === "twirl" && ad < 190 && sees(e)) return back(156); if (e.k === "open" && atk && ad < t.st.reach + 20 && S.block > 0.5 && sees(e)) { w.block = 1; return true; } }
    if (atk && t.mv.n === "catch" && t.t < t.mv.w + t.mv.a && c.state === "idle" && ad < S.reach + 40 && sees(t.mv)) { w.block = 0; return true; }
    if (atk && t.mv.grab && t.t < t.mv.w && ad < 120 && dz < 40 && c.state === "idle" && sees(t.mv) && t.t > 0.1 + (1 - p.skill) * 0.12) { w.press = "dodge"; w.mx = -dir; return true; }
    if (!c.feat || c.state !== "idle" || S.lvl < 2 || !Z.ready(g, c) || c.stam < c.feat.st + 12) return false; const go = (r) => rnd() < dt * r * wise && ((w.press = "feat"), (w.block = 0), (a.hold = 0), (a.resp = null), true), near = ad < S.reach + 14 && dz < 28, soon = atk && !t.mv.grab && t.mv.k !== "feat" && ad < t.st.reach + 40 && dz < 34;
    switch (c.feat.id) {
      case "boards": return soon && t.t < t.mv.w && (t.mv.k !== "net" && t.mv.k !== "noose") && go(2.6); case "wheel": return ad < 130 && dz < 40 && (t.guard || soon) && (dir > 0 ? g.W - t.x : t.x) > 130 && go(2.4); case "vault": return ad < 105 && c.netCd > 1.5 && go(2);
      case "helm": return ad > 170 && dz < 60 && go(t.st.bow || t.st.net || t.st.noose ? 2.4 : 0.9); case "set": return ad > S.reach + 16 && ad < S.reach + 130 && dz < 28 && (t.ux || 0) * dir < -90 && !t.st.bow && go(t.mount ? 6 : 3); case "open": return near && c.hp > S.maxHp * 0.35 && (t.state === "stagger" || c.flow > 1) && go(3);
      case "hurl": return ad < 82 && dz < 28 && t.state !== "floor" && go(t.guard ? 2.6 : 1.1); case "line": return ad < 150 && !c.eff && go(1.1); case "whistle": return c.mount ? ad < 104 && dz < 40 && Math.abs(c.ux) < 170 && go(3) : c.rode ? !g.back && (ad > 170 || t.state === "floor" || t.state === "stagger") && go(1.4) : near && go(1);
      case "thorns": return ad < 210 && ad > 60 && (t.ux || 0) * dir < -30 && go(2.2); case "twirl": return !c.rope && ad < 112 && t.state !== "floor" && go(c.netCd > 1 ? 1.8 : 0.6); case "pin": return shafted(c) ? go(9) : ad > 150 && ad < 430 && dz < 46 && t.state !== "floor" && go(t.st.block > 0.5 ? 1.4 : 0.5);
      case "catch": return soon && t.mv.k !== "bash" && !t.mv.unblock && t.t > t.mv.w - 0.36 && t.t < t.mv.w && go(1.5);
    }
    return false;
  };
})(globalThis.GL);
