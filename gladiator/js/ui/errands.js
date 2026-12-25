/* Gladiator · ui/errands.js: what the school does with its own hours. Fighters with nothing arranged go and find something: a drink,
   a blade to clean, a friend, a stone to lift. Coming home from the arena they already know how it went. */
(function (GL) {
  "use strict";
  const X = (GL.Errands = {}), R = Math.random, pick = (l) => l[Math.floor(R() * l.length)];
  /* k: what they do there. for: the traits that like it best. two: which way they look */
  const SPOT = [
    { k: "drink", x: 1818, y: 642, face: 1, s: 7, for: ["restless", "nervous"] }, { k: "drink", x: 1944, y: 644, face: -1, s: 7, for: ["greedy"] },
    { k: "clean", x: 1246, y: 590, face: 1, s: 17, for: ["tidy", "diligent", "patient", "proud"] }, { k: "clean", x: 2066, y: 640, face: -1, s: 15, for: ["stoic", "cunning", "loyal"] },
    { k: "pushup", x: 1660, y: 660, face: 1, s: 12, for: ["diligent", "ambitious", "hothead"] }, { k: "pushup", x: 2120, y: 662, face: -1, s: 11, for: ["restless", "jealous"] },
    { k: "lift", x: 2010, y: 606, face: 1, s: 12, for: ["brutal", "proud", "showman", "stubborn"] }, { k: "stretch", x: 1700, y: 622, face: -1, s: 9, for: ["showman", "nervous"] },
    { k: "watch", x: 1196, y: 634, face: 1, s: 13, spar: 1, for: ["jealous", "cunning", "ambitious"] }, { k: "watch", x: 1474, y: 638, face: -1, s: 13, spar: 1, for: ["stoic", "superstitious"] },
    { k: "rest", x: 1322, y: 582, face: 1, s: 16, for: ["lazy", "melancholy", "dreamer"] }, { k: "bind", x: 2540, y: 640, face: -1, s: 12, for: ["brutal", "kind"] }, { k: "rest", x: 2880, y: 630, face: 1, s: 15, for: ["patient", "devout"] },
  ];
  X.SPOT = SPOT;
  /* where next? Mostly what they are like, never where somebody already is */
  const choose = (a, live) => {
    const own = a.f.traits || [], free = SPOT.map((s, i) => [s, i]).filter(([s, i]) => !live.people.some((p) => p !== a && p.err && p.err.i === i) && Math.abs(s.x - a.x) < 900 && (!s.spar || live.people.some((p) => p.duel)) && !live.people.some((p) => p !== a && (p.still || p.duel) && Math.abs(p.x - s.x) < 60 && Math.abs(p.y - s.y) < 30));
    if (!free.length) return null; let sum = 0; const w = free.map(([s]) => { const v = 1 + s.for.filter((t) => own.includes(t)).length * 3 + (a.f.inj.length ? (s.k === "bind" || s.k === "rest" ? 5 : s.k === "lift" || s.k === "pushup" ? -0.95 : 0) : 0); sum += v; return v; });
    let r = R() * sum; const j = Math.max(0, w.findIndex((v) => (r -= v) <= 0)), [s, i] = free[j]; return { i, k: s.k, x: s.x, y: s.y, face: s.face, s: s.s * (0.8 + R() * 0.5) };
  };
  const friend = (a, live) => { const l = live.people.filter((p) => p !== a && p.f && !p.duel && !p.post && !p.sour && !(p.err && p.err.k === "chat") && Math.abs(p.x - a.x) < 620 && !p.low); return l.length ? pick(l) : null; };
  /* one tick for one person; walk(a, dt, speed) says when they have arrived */
  X.tick = (a, dt, t, live, walk) => {
    const e = a.err;
    if (e && e.on) { if (e.k === "chat") { const b = e.b; if (b.busy <= t && a.busy <= t && R() < dt * 0.4) (R() < 0.5 ? a : b).busy = t + 1.4 + R() * 1.6; } if (t > e.until || (e.k === "chat" && e.b.moving && !e.b.err)) { if (e.b) { e.b.err = null; e.b.wait = 2 + R() * 4; } a.err = null; a.low = 0; a.wait = 1 + R() * 5; } return; }
    if (e) { if (walk(a, dt, e.k === "chat" || e.k === "drink" ? 86 : 74)) { e.on = 1; e.until = t + e.s; a.face = e.face; if (e.k === "chat") { const b = e.b; if (Math.abs(b.x - a.x) > 170 || b.duel) { a.err = null; return; } a.face = b.x > a.x ? 1 : -1; if (!b.still) { b.face = -a.face; b.err = { k: "listen", on: 1, until: t + e.s + 2 }; } } } else if (a.tx == null) a.tx = e.x; return; }
    if (a.tx != null) { walk(a, dt, 74); return; } a.wait -= dt; if (a.wait > 0) return;
    const r = R(); if (r < 0.24) { const b = friend(a, live); if (b) { const d = b.x > a.x ? -1 : 1; b.tx = null; b.moving = 0; b.wait = Math.max(b.wait, 9); a.err = { k: "chat", b, x: b.x + d * 74, y: Math.min(668, b.y + 4), s: 7 + R() * 6, face: -d }; } } else if (r < 0.74) a.err = choose(a, live);
    if (a.err) { a.tx = a.err.x; a.ty = a.err.y; } else { a.wait = 5 + R() * 9; a.tx = a.home + (R() - 0.5) * 340; a.ty = 580 + R() * 50; }
  };
  /* what the body is doing about it. Chatting is only standing there and meaning it */
  X.does = (a) => (a.err && a.err.on ? (a.err.k === "chat" || a.err.k === "listen" ? (a.f.name.length % 3 ? "cross" : "hips") : a.err.k) : "");

  /* ---- coming home ---- */
  const HOME = {
    won: { hot: ["You should have hit them once more. For me.", "I heard it from here. I heard the CROWD from here."], cool: ["Good. The left foot was better.", "You waited. I would have waited too."], vain: ["Well done. I taught you that. Nearly all of it.", "They were chanting. For you. It is fine. I am fine."], soft: ["You are walking! Look, everyone, still walking!", "I kept your soup. It is mostly warm."], odd: ["I had my hands over my eyes. How was it?", "I bet a sandal on you. I now own three."] },
    lost: { hot: ["Tell me the name. Only the name.", "Next time break the shield first and talk after."], cool: ["You are here. The rest is practice.", "It happens to everybody who fights. Sit."], vain: ["The sun was in your eyes. That is what I am telling people.", "Even I lost once. I do not discuss it."], soft: ["Come and sit. Nobody will ask.", "There is soup, and there is a blanket. In that order."], odd: ["I saw a crow this morning and I said nothing. Sorry.", "At least the donkey is pleased to see you."] },
    close: { hot: ["You were DEAD. I saw it. What are you doing here?"], cool: ["One more step back and we would be having a different evening."], vain: ["Next time win sooner. My heart is a valuable one."], soft: ["Do not ever do that again. Sit down. Give me the arm."], odd: ["I had already promised somebody your blanket. This is awkward."] },
  };
  X.HOME = HOME;
  const kind = (f) => Object.keys(GL.TEMPER).find((k) => (f.traits || []).some((t) => GL.TEMPER[k].includes(t))) || "cool";
  X.greet = (G) => (G.home && G.home.d >= G.day - 1 && !G.home.met ? (G.home.w ? (G.home.hp < 0.25 ? "close" : "won") : "lost") : "");
  X.word = (f, k) => pick(HOME[k][kind(f)]);
  /* the nearest few come over; whoever is sparring only lifts a hand */
  X.welcome = (live, t) => {
    const G = GL.G, k = X.greet(G); if (!k) return null; G.home.met = 1; const me = live.me, l = live.people.filter((a) => a.f && !a.rival && !a.duel && !a.sour && !a.still && Math.abs(a.x - me.x) < 1100).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x)).slice(0, 4);
    l.forEach((a, i) => { const d = i % 2 ? -1 : 1; a.err = { k: k === "lost" ? "still" : i % 3 === 0 ? "cheer" : i % 3 === 1 ? "clap" : "wave", x: Math.max(80, me.x + d * (100 + (i >> 1) * 74)), y: Math.min(664, me.y + (i > 1 ? -14 : 8)), face: -d, s: 7 + i }; a.tx = a.err.x; a.ty = a.err.y; if (Math.abs(a.x - a.tx) > 420) a.x = a.tx + Math.sign(a.x - a.tx) * 420; });
    return l.length ? { a: l[0], b: l[1], k, t: t + 1.4 } : null;
  };
})(globalThis.GL);
