/* Gladiator · sim/ash.js: the day the mountain opened. A run along the last open street of Pompeii, with stones falling, the dark coming
   up behind, and people crouching in doorways. Lanes 0 (by the houses) to 2; distances in steps of 1 pixel. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, W = GL.World, G_ = () => GL.G, clamp = U.clamp, X = (GL.Ash = {}), LEN = (X.LEN = 10400);
  X.PEOPLE = [
    { n: "a baker, with flour in her hair", f: 1, col: "#d8c49a", s: "The bread is still in the oven." }, { n: "two brothers from the fuller's", col: "#6d86a8", s: "Is it the end?" }, { n: "a boy with a cage", kid: 1, col: "#b5432a", s: "He will not fly. I opened it." }, { n: "an old man in a good toga", old: 1, col: "#efe6d2", s: "I have a boat. I had a boat." },
    { n: "a painter, with blue hands", f: 1, col: "#2f5a6a", s: "The wall was nearly dry." }, { n: "a girl who does not speak", kid: 1, f: 1, col: "#7f9a5a", s: "..." }, { n: "a slave with a chain on one foot", col: "#8a6a3c", s: "They locked the others in." }, { n: "a doctor without his bag", old: 1, col: "#e8dcc4", s: "Cover your mouth. All of you." },
    { n: "a dog", dog: 1, col: "#5a3a20", s: "" }, { n: "a woman carrying a goose", f: 1, col: "#a87830", s: "I am not leaving the goose." }, { n: "a soldier without a helmet", col: "#8e2a22", s: "Which way? Which way is out?" }, { n: "a mother and her small son", f: 1, col: "#5b3a5a", s: "Take him. Take him first." }, { n: "a potter", old: 1, col: "#a85a36", s: "Forty years of cups." }, { n: "a singer from the little theater", f: 1, col: "#7b2a4a", s: "I can still hear them clapping." },
  ];
  /* o: { seed, mine: fighters of your own who are still in there, end, agi } */
  X.create = (o = {}) => {
    const rnd = U.make((o.seed || 1) >>> 0), g = { t: -2.2, rnd, ev: [], over: false, stones: [], rub: [], who: [], wells: [], smoke: [], dark: -1500, next: 1.2, saved: [], me: { x: 0, y: 1, ty: 1, v: 0, hp: 100, breath: 100, dash: 0, dcd: 0, hurt: 0, shield: 0, end: clamp(o.end || 12, 5, 80), agi: clamp(o.agi || 12, 5, 80) } };
    const l = [...X.PEOPLE]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const mine = (o.mine || []).slice(0, 5), all = l.slice(0, 13 - mine.length); mine.forEach((f, i) => all.splice(Math.min(all.length, 2 + i * 2), 0, { n: f.name, id: f.id, f: f.f, s: "I knew that you would come." }));
    all.forEach((p, i) => g.who.push({ ...p, i, x: 900 + (i * (LEN - 1900)) / all.length + rnd() * 260, y: Math.floor(rnd() * 3), hp: 2, on: 0, lost: 0 }));
    for (let x = 1500; x < LEN - 500; x += 330 + rnd() * 260) { const y = Math.floor(rnd() * 3); if (!g.who.some((p) => Math.abs(p.x - x) < 110 && p.y === y)) g.rub.push({ x, y, k: Math.floor(rnd() * 3), hit: 0 }); if (x > LEN * 0.5 && rnd() < 0.42) { const z = (y + 1) % 3; if (!g.who.some((p) => Math.abs(p.x - x) < 110 && p.y === z)) g.rub.push({ x: x + 20, y: z, k: 1, hit: 0 }); } }
    for (const q of [0.24, 0.5, 0.76]) g.wells.push({ x: LEN * q + rnd() * 200, y: rnd() < 0.5 ? 0 : 2, used: 0 }); for (const q of [0.33, 0.62, 0.86]) g.smoke.push({ x: LEN * q, w: 620 }); return g;
  };
  X.train = (g) => g.who.filter((p) => p.on && !p.lost); X.smoky = (g, x) => g.smoke.some((s) => x > s.x && x < s.x + s.w);
  /* inp: { lane: -1 | 0 | 1, shield, dash } */
  X.step = (g, dt, inp = {}) => {
    g.t += dt; if (g.t < 0 || g.over) return; const m = g.me, tr = X.train(g), ev = (n, o) => g.ev.push({ n, ...o });
    m.dcd -= dt; m.dash = Math.max(0, m.dash - dt); m.hurt = Math.max(0, m.hurt - dt); m.shield = inp.shield ? 1 : 0; if (inp.dash && m.dcd <= 0 && m.breath > 18) { m.dash = 1.3; m.dcd = 2.2; m.breath -= 14; ev("dash"); }
    if (inp.lane) m.ty = clamp(Math.round(m.y + inp.lane * 0.8), 0, 2); m.y += clamp(m.ty - m.y, -3.4 * dt, 3.4 * dt);
    const aim = (182 + m.agi * 0.35) * (1 - Math.min(0.14, tr.length * 0.012)) * (m.shield ? 0.62 : m.dash > 0 ? 1.5 : 1) * (m.hurt > 0 ? 0.45 : 1) * (m.breath <= 0 ? 0.68 : 1); m.v += clamp(aim - m.v, -620 * dt, 420 * dt); m.x += m.v * dt;
    const sm = X.smoky(g, m.x); m.breath = clamp(m.breath - (sm ? 8.5 : 1.7) * (1 - m.end * 0.004) * dt, 0, 100); if (m.breath <= 0) m.hp -= 2.6 * dt;
    /* people */
    for (const p of g.who) if (!p.on && !p.lost) { if (Math.abs(p.x - m.x) < 48 && Math.abs(p.y - m.y) < 0.6) { p.on = 1; p.jt = g.t; ev("join", { p }); } else if (p.x < g.dark + 60) { p.lost = 1; ev("left", { p }); } }
    tr.forEach((p, i) => { const to = m.x - 52 - i * 36; p.x += clamp(to - p.x, -300 * dt, (m.v + 60) * dt); p.y += clamp(m.y + ((i % 3) - 1) * 0.26 - p.y, -2.6 * dt, 2.6 * dt); });
    /* things in the way */
    for (const r of g.rub) if (!r.hit && Math.abs(r.x - m.x) < 30 && Math.abs(r.y - m.y) < 0.55) { r.hit = 1; m.hurt = 0.55; m.hp -= 4; ev("trip"); } for (const w of g.wells) if (!w.used && Math.abs(w.x - m.x) < 60 && Math.abs(w.y - m.y) < 0.7) { w.used = 1; m.breath = 100; m.hp = Math.min(100, m.hp + 8); ev("well"); }
    /* stones: a shadow first, then the stone */
    const prog = m.x / LEN; if ((g.next -= dt) <= 0 && prog < 0.97) { g.next = (1.5 - prog * 0.85) * (0.7 + g.rnd() * 0.6); const big = g.rnd() < 0.2 + prog * 0.15, at = g.rnd() < 0.6; g.stones.push({ x: m.x + m.v * 1.25 + (at ? g.rnd() * 60 - 40 : g.rnd() * 420 - 130), y: at ? m.ty : Math.floor(g.rnd() * 3), t: 1.25, big: big ? 1 : 0 }); }
    for (const s of g.stones) { s.t -= dt; if (s.t > 0 || s.done) continue; s.done = g.t; ev("stone", { s }); const w = s.big ? 74 : 48, near = (o) => Math.abs(o.x - s.x) < w && Math.abs(o.y - s.y) < (s.big ? 0.95 : 0.6);
      if (near(m)) { if (m.shield) { m.hp -= s.big ? 4 : 1; ev("block"); } else { m.hp -= s.big ? 17 : 10; m.hurt = 0.6; ev("hit"); } } for (const p of X.train(g)) if (near(p)) { if (m.shield && m.x - p.x < 190) continue; if (p.dog) continue; p.hp--; ev(p.hp > 0 ? "phurt" : "plost", { p }); if (p.hp <= 0) { p.lost = 1; p.on = 0; } } }
    g.stones = g.stones.filter((s) => !s.done || g.t - s.done < 0.9);
    /* the dark is never far behind, and it gets faster */
    g.dark = Math.max(g.dark + (146 + 44 * prog) * dt, m.x - 1150 + prog * 450); for (const p of X.train(g)) if (p.x < g.dark) { p.lost = 1; p.on = 0; ev("plost", { p }); }
    if (m.x >= LEN) { g.over = true; g.win = 1; g.saved = X.train(g); ev("out"); } else if (m.hp <= 0 || g.dark > m.x) { g.over = true; g.win = 0; g.saved = X.train(g).filter((p, i) => i % 2 === 0 || p.id); ev("fall"); }
  };
  X.bot = (g, skill = 0.6) => {
    const m = g.me, r = g.rub.find((q) => !q.hit && q.x > m.x - 10 && q.x - m.x < 150 && Math.abs(q.y - m.ty) < 0.55), s = g.stones.find((q) => !q.done && q.t < 0.42 && Math.abs(q.y - m.y) < 0.9 && Math.abs(q.x - m.x - m.v * q.t) < 90), p = g.who.find((q) => !q.on && !q.lost && q.x > m.x + 20 && q.x - m.x < 420), w = m.breath < 60 && g.wells.find((q) => !q.used && q.x > m.x && q.x - m.x < 420); let want = w ? w.y : p && (p.i * 7 + 3) % 10 < skill * 13 ? p.y : m.ty;
    if (r && (want === r.y || m.ty === r.y)) want = [0, 1, 2].filter((y) => !g.rub.some((q) => !q.hit && q.y === y && q.x > m.x - 10 && q.x - m.x < 170)).sort((a, b) => Math.abs(a - m.ty) - Math.abs(b - m.ty))[0] ?? want; return { lane: Math.sign(want - m.ty), shield: s && (s.x * 13 + 7) % 10 < skill * 12 ? 1 : 0, dash: m.x - g.dark < 420 && m.breath > 45 ? 1 : 0 };
  };
  X.auto = (cfg, skill) => { const g = X.create(cfg); let n = 0; while (!g.over && n++ < 9000) { X.step(g, 1 / 30, X.bot(g, skill)); g.ev.length = 0; } g.over = true; return g; };
  X.doomed = () => (G_().ashd || []).map(GL.F).filter(Boolean); X.config = () => { const G = G_(); return { seed: (G.seed + 791) >>> 0, mine: X.doomed(), end: G.me.attr.end, agi: G.me.attr.agi }; };

  /* what became of those who were still inside. ids: who got out */
  X.settle = (ids = []) => { const G = G_(), out = []; (G.ashd || []).forEach((id) => { const f = GL.F(id); if (!f) return; if (ids.includes(id)) { out.push(f.name + " is alive"); GL.bond(G.me, f, 40); f.loyalty = clamp((f.loyalty || 0) + 40, 0, 100); GL.hist(f, "Got out of Pompeii, behind " + G.me.name + "."); } else { if (GL.isMine(id)) out.push(f.name + " did not get out"); GL.kill(f, "under the mountain at Pompeii"); } }); delete G.ashd; return out; };
  /* the end of the run. g: the finished run */
  X.end = (g) => {
    const G = G_(), n = g.saved.length, dog = g.saved.some((p) => p.dog), out = X.settle(g.saved.filter((p) => p.id).map((p) => p.id)); G.flags.ashrun = n || -1; G.st.ashSaved = n; if (dog) G.flags.ashdog = 1; out.push(...GL.fx({ human: 4 + n * 2, rep: 4 + n * 2, fame: 6 + n * 5, fac: { plebs: 4 + n }, cond: -Math.round(20 + (100 - Math.max(0, g.me.hp)) * 0.3), xp: 30 + n * 8 })); if (!g.win) out.push(...GL.fx({ injure: [R.pick(["head", "torso", "arm"]), 2] }));
    if (n) GL.news(G.me.name + " came out of Pompeii with " + U.plural(n, "person", "people") + " behind.", "title"); GL.hist(G.me, "Walked out of Pompeii with " + U.plural(n, "other") + "."); GL.Ach.check();
    return { n, out, text: !g.win ? "Somebody has you under the arms. Somebody else has your feet. You came to carry them, and " + (n ? "in the end they carry you." : "in the end a stranger carries you, and will not say a name.") : n > 9 ? "On the hill beyond the gate you turn around and count. You count again, because it cannot be right. It is right." : n > 4 ? "Beyond the gate it is still night, at noon. They sit down in the road, all of them, and hold on to whoever is next to them." : n ? "There are very few of you on the road. Nobody lets go of anybody's hand until Nuceria." : "You come out alone. All the way to Nuceria you keep looking behind you, for footsteps." };
  };
  X.quick = () => X.end(X.auto(X.config(), 0.6));
  /* nobody waits forever for news */ const day = W.day; W.day = () => { const s = day(), G = G_(); if (G.ashd && G.day > G.ashDay + 2) X.settle([]); return s; };
})(globalThis.GL);
