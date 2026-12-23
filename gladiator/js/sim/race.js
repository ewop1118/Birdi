/* Gladiator · sim/race.js: the chariots. Four colors, three laps, seven feet of wall down the middle. The race itself runs here in
   small steps, the same every time for the same seed, and so do race days, stables, horses and prizes. No DOM. */
(function (GL) {
  "use strict";
  const U = GL.U, R = GL.R, D = GL.Deeds, W = GL.World, Rc = (GL.Race = {}), G_ = () => GL.G, clamp = U.clamp, STR = 420, TURN = 110, HALF = STR + TURN, LAP = HALF * 2, GAP = 14.5;
  Object.assign(Rc, { STR, TURN, HALF, LAP, LAPS: 3, LANES: 4 });
  Rc.STABLES = {
    red: { n: "Reds", col: "#b5281f", col2: "#f0c9a0", star: "Fuscus", d: "They hit things. The old soldiers love them.", agg: 0.8, skill: 0.55 },
    white: { n: "Whites", col: "#e9e2d0", col2: "#8a7a5c", star: "Crescens", d: "Clean lines and quiet hands. Doctors and teachers sit here.", agg: 0.15, skill: 0.8 },
    blue: { n: "Blues", col: "#27588f", col2: "#dfe6ea", star: "Thallus", d: "Old money. The best hay in Italy.", agg: 0.35, skill: 0.7 },
    green: { n: "Greens", col: "#3c7a3a", col2: "#f0e2a8", star: "Eutychus", d: "The loudest part of town. The Emperor wears their ribbon.", agg: 0.55, skill: 0.65 },
  };
  Rc.HORSES = [{ n: "Hired horses", d: "One of them is asleep.", cost: 0 }, { n: "A pair from Apulia", d: "Quick, and afraid of umbrellas.", cost: 1800 }, { n: "A pair from Spain", d: "They lean into the turn by themselves.", cost: 6000 }, { n: "Two African stallions", d: "They have won more races than most families.", cost: 15000 }];
  Rc.AXLES = [{ n: "The stable's old car", d: "The wheels are nearly the same size.", cost: 0 }, { n: "Oak wheels, iron rims", d: "Heavier. Still there after the third turn.", cost: 1200 }, { n: "A car from a master in Rome", d: "Wicker, bronze and good sense.", cost: 5000 }];
  Rc.PLACE = ["First", "Second", "Third", "Last"];

  /* ================= on the track ================= */
  /* how far into a turn, from 0 to 1, or -1 on the straight */
  Rc.turn = (s) => { const q = (((s % HALF) + HALF) % HALF) - STR; return q >= 0 ? q / TURN : -1; };
  /* how far to the next turn, nothing inside one */
  Rc.toTurn = (s) => Math.max(0, STR - (((s % HALF) + HALF) % HALF));
  /* what a car can hold through a turn without tearing at its wheels: less by the wall, more outside */
  Rc.safe = (o) => 30.5 + o.y * 2.7 + o.hold;
  Rc.create = (o) => {
    const rnd = U.make((o.seed || 1) >>> 0), g = { t: -3, cars: [], junk: [], ev: [], rnd, over: false, laps: o.laps || 3, done: 0, sky: o.sky || "", pud: [] }; const slip = g.sky === "rain" ? 2.4 : 0; g.len = g.laps * LAP;
    o.cars.forEach((c, i) => g.cars.push({ ...c, i, s: -c.lane * 3, y: c.lane, ty: c.lane, v: 0, hp: 100, max: c.wheels || 100, breath: 100, whip: 0, wcd: 0, rcd: 0, hit: 0, rein: 0, out: 0, fin: 0, place: 0, dt: rnd() * 0.3, best: 0, lap: 0, hold: (c.hold || 0) - slip, wind: c.wind || 1, rams: 0, over: 0 })); g.cars.forEach((c) => { c.hp = c.max; /* nobody is equally good every day, except you */ if (!c.human) c.fast = (c.fast || 0) + (rnd() - 0.5) * 2.1; }); /* water lies where it always lies: two or three places on each straight, one in each turn */ if (slip) for (const b of [0, HALF]) for (let i = 0; i < 4; i++) g.pud.push({ s: b + (i < 3 ? 70 + i * 120 + rnd() * 60 : STR + 30 + rnd() * 50), y: rnd() * 3, r: 0.55 }); return g;
  };
  const near = (g, c, ds, dy) => g.cars.filter((o) => o !== c && !o.out && !o.fin && Math.abs(o.s - c.s) < ds && Math.abs(o.y - c.y) < dy).sort((a, b) => Math.abs(a.y - c.y) + Math.abs(a.s - c.s) / 20 - Math.abs(b.y - c.y) - Math.abs(b.s - c.s) / 20)[0];
  const wreck = (g, c, by) => { if (c.out) return; c.out = g.t + 0.001; c.by = by; g.junk.push({ s: ((c.s % LAP) + LAP) % LAP, y: c.y, t: g.t, col: c.col, i: c.i }); g.ev.push({ n: "wreck", c, by }); };
  const wet = (g, y, p, c) => g.pud.length && g.rnd() < c.skill && g.pud.some((j) => { const d = (j.s - p + LAP) % LAP; return d < 60 && Math.abs(j.y - y) < 0.6; });
  const think = (g, c, dt) => {
    c.dt -= dt; if (c.dt > 0) return; c.dt = 0.22 + (1 - c.skill) * 0.25; const r = g.rnd, q = Rc.turn(c.s), to = Rc.toTurn(c.s), last = c.s > g.len - LAP * 0.8, p = ((c.s % LAP) + LAP) % LAP; let want = c.ty;
    const block = g.cars.find((o) => o !== c && !o.out && !o.fin && o.s > c.s && o.s - c.s < 34 && Math.abs(o.y - c.y) < 0.7 && o.v < c.v + 3), junk = g.junk.find((j) => { const d = (j.s - p + LAP) % LAP; return d > 0 && d < (g.sky === "night" ? 55 : 90) && Math.abs(j.y - c.y) < 0.8; });
    if (junk) want = junk.y > 1.5 ? junk.y - 1.2 : junk.y + 1.2; else if (block) want = block.y >= 2.4 ? block.y - 1 : block.y + 1; else if (to < 130 || q >= 0) want = c.hp / c.max < 0.3 ? 2 : r() < c.skill ? 0 : 1; else if (wet(g, c.ty, p, c)) want = c.ty >= 2 ? c.ty - 1 : c.ty + 1; else if (r() < 0.12) want = Math.round(r() * 2);
    c.ty = clamp(want, 0, 3); const lim = Rc.safe(c) + 0.8 + (1 - c.skill) * 4 + (c.ord === "push" ? 1 : c.ord === "save" ? -0.6 : 0); c.rein = (q >= 0 || to < 9) && c.v > lim ? 1 : c.breath < 8 && !last && r() < 0.5 ? 1 : 0;
    if (!c.rein && c.wcd <= 0 && q < 0 && to > 40 && c.breath > (last ? 18 : c.ord === "push" ? 20 : c.ord === "save" ? 66 : 42 + (1 - c.skill) * 20) && r() < 0.55) lash(g, c);
    if (c.rcd <= 0 && r() < c.agg * (c.ord === "ram" ? 1.6 : c.ord === "save" ? 0.08 : 0.26) && near(g, c, 11, 1.35)) ram(g, c);
  };
  const lash = (g, c) => { if (c.wcd > 0) return; if (c.breath < 12) return g.ev.push({ n: "tired", c }); c.whip = 1.6; c.wcd = 1; c.breath -= 15; g.ev.push({ n: "whip", c }); };
  const ram = (g, c) => {
    if (c.rcd > 0) return; c.rcd = c.human ? 2.2 : 4.5; const o = near(g, c, 12, 1.4); if (!o) return g.ev.push({ n: "miss", c }); const d = Math.sign(o.y - c.y) || (c.y > 1.5 ? 1 : -1), dmg = 9 + c.pow * 9; o.hp -= dmg; c.hp -= 3.5; o.v *= 0.84; c.v *= 0.95; o.y = clamp(o.y + d * 0.35, 0, 3); o.ty = clamp(o.y + d * 0.7, 0, 3); o.hit = c.hit = 0.4; c.rams++; g.ev.push({ n: "ram", c, o, dmg }); if (o.hp <= 0) wreck(g, o, c); if (c.hp <= 0) wreck(g, c, o);
  };
  /* an order from the wall: it lasts for eight seconds, and nobody can hear you again for a while */
  Rc.shout = (g, c, o) => { if (g.t < (c.ocd || 0) || c.out || c.fin) return false; c.ord = o; c.ot = 8; c.ocd = g.t + 20; return true; };
  /* one step. inp: what the player holds and has pressed: { lane: -1 | 0 | 1, rein, whip, ram } */
  Rc.step = (g, dt, inp) => {
    g.t += dt; if (g.t < 0 || g.over) return; const me = g.cars.find((c) => c.human);
    for (const c of g.cars) {
      if (c.out) { c.v *= Math.pow(0.2, dt); continue; } c.whip = Math.max(0, c.whip - dt); c.wcd -= dt; c.rcd -= dt; c.hit = Math.max(0, c.hit - dt); if (c.ot > 0 && (c.ot -= dt) <= 0) c.ord = "";
      if (c.fin) { c.v = Math.max(16, c.v - 9 * dt); c.s += c.v * dt; continue; }
      if (c.human) { const i = inp || {}; if (i.lane) c.ty = clamp(c.y + i.lane * 0.6, 0, 3); else if (inp && !i.free) c.ty = c.y; c.rein = i.rein ? 1 : 0; if (i.whip) lash(g, c); if (i.ram) ram(g, c); } else think(g, c, dt);
      const q = Rc.turn(c.s), to = me && !c.human ? c.s - me.s : 0, tie = to > 90 ? 0.975 : to < -90 ? 1.02 : 1;
      let aim = (36.5 + c.fast * 2) * tie * (c.breath <= 1 ? 0.86 : 1); if (c.rein) aim *= 0.8; else if (c.whip > 0) aim += 11; aim *= 0.9 + 0.1 * clamp(c.hp / c.max * 2, 0, 1);
      c.v += clamp(aim - c.v, (g.sky === "rain" ? -17 : -26) * dt, (c.whip > 0 ? 20 : 12) * dt); c.breath = clamp(c.breath + (c.rein ? 9 : c.whip > 0 ? 0 : 3.4) * c.wind * (g.sky === "heat" ? 0.78 : 1) * dt, 0, 100);
      /* the turn: the wall is the short way round, and it eats wheels */
      let k = 1; c.over = 0; if (q >= 0) { k = 1 + 0.085 * (3 - c.y); const ov = c.v - Rc.safe(c); if (ov > 0) { c.over = ov; c.hp -= ov * 1.5 * dt; c.y = clamp(c.y + ov * 0.045 * dt, 0, 3); if (c.hp <= 0) { wreck(g, c, null); continue; } } }
      const front = g.cars.find((o) => o !== c && !o.out && !o.fin && o.s > c.s && o.s - c.s < GAP && Math.abs(o.y - c.y) < 0.62); if (front && c.v > front.v) { c.v = Math.max(front.v * 0.97, c.v - 60 * dt); if (o_clip(c, front)) c.hp -= 2.4 * dt; }
      /* nobody drives through anybody sideways */
      let ny = c.y + clamp(c.ty - c.y, -(g.sky === "rain" ? 1.35 : 1.7) * dt, (g.sky === "rain" ? 1.35 : 1.7) * dt); const side = g.cars.find((o) => o !== c && !o.out && !o.fin && Math.abs(o.s - c.s) < GAP - 1 && Math.abs(o.y - ny) < 0.62 && Math.abs(o.y - ny) < Math.abs(o.y - c.y)); if (side) ny = c.y; c.y = ny;
      const was = Math.floor(c.s / LAP), p0 = ((c.s % LAP) + LAP) % LAP; c.s += c.v * k * dt; const adv = c.v * k * dt;
      for (const j of g.pud) { const d = (j.s - p0 + LAP) % LAP; if (d <= adv && Math.abs(j.y - c.y) < j.r) { c.v *= 0.86; c.hit = Math.max(c.hit, 0.12); g.ev.push({ n: "splash", c }); } }
      for (const j of g.junk) { const d = (j.s - p0 + LAP) % LAP; if (d <= adv && Math.abs(j.y - c.y) < 0.6 && c.jk !== j) { c.jk = j; c.hp -= 17; c.v *= 0.5; c.hit = 0.5; g.ev.push({ n: "junk", c }); if (c.hp <= 0) wreck(g, c, null); } }
      if (c.out) continue; const now = Math.floor(c.s / LAP); if (now > was && now > 0) { c.lap = now; if (c.s < g.len) g.ev.push({ n: "lap", c, lap: now }); } if (c.s >= g.len) { c.fin = g.t; c.place = ++g.done; g.ev.push({ n: "fin", c }); }
    }
    g.junk = g.junk.filter((j) => g.t - j.t < 34);
    const run = g.cars.filter((c) => !c.out && !c.fin); if ((me && !g.all && (me.fin || me.out) && g.t - (me.fin || me.out) > 2.6) || !run.length || g.t > 240) g.over = true;
  };
  const o_clip = (c, f) => f.s - c.s < GAP - 3;
  /* who is where, from first to last. Wrecks are placed by how far they came */
  Rc.order = (g) => g.cars.slice().sort((a, b) => (a.place || 9) - (b.place || 9) || (a.out ? 1 : 0) - (b.out ? 1 : 0) || b.s - a.s);
  /* the whole race without looking. A bot drives for the player */
  Rc.auto = (cfg, skill = 0.6, dt = 1 / 30) => { const g = Rc.create({ ...cfg, cars: cfg.cars.map((c) => (c.human ? { ...c, human: 0, you: 1, skill, agg: 0.35 } : c)) }); let n = 0; while (!g.over && n++ < 20000) { Rc.step(g, dt); g.ev.length = 0; } return g; };

  /* ================= around it ================= */
  Rc.st = () => { const G = G_(); return (G.race = G.race || { col: "", h: 0, x: 0, n: 0, w: 0, wr: 0, stars: {} }); };
  /* what kind of race day it is. Rain and heat come with the city's own weather; one race day in five is held at night */
  Rc.sky = (c = G_().city, day = G_().day) => { const w = GL.Town ? GL.Town.now(c) : null; if (w === "storm") return "rain"; if (((day * 7 + off(c) * 3) / every(c) | 0) % 5 === 2) return "night"; return w === "heat" ? "heat" : ""; };
  Rc.more = (k) => (k === "rain" ? 1.17 : k === "night" ? 1.25 : 1);
  /* the two horses: names, an apple a day, and what they think of you, 0 to 12 */
  Rc.team = () => { const s = Rc.st(), H = GL.STEEDS[s.h || 0], n = (s.nm || {})[s.h || 0] || H.n; return { a: n[0], b: n[1], d: H.d.replace(H.n[0], n[0]).split(H.n[1]).join(n[1]), t: s.tr || 0, w: (k) => H[k].split(H.n[0]).join(n[0]).split(H.n[1]).join(n[1]), fed: s.fed === G_().day }; };
  Rc.treat = (k) => { const s = Rc.st(), T = GL.TREAT[k], m = Rc.team(); if (!T || !s.col || m.fed) return { no: "They have had enough of being loved for one day." }; s.fed = G_().day; s.tr = Math.min(12, (s.tr || 0) + 1); const up = s.tr % 3 === 0; GL.Ach.check(); return { t: R.pick(T.re).replace(/\{a\}/g, m.a).replace(/\{b\}/g, m.b), out: [up ? "They trust you more. Their breath comes back faster in a race" : m.a + " and " + m.b + " know you a little better"] }; };
  Rc.call = (a, b) => { const s = Rc.st(), H = GL.STEEDS[s.h || 0], z = (x, i) => String(x || "").replace(/[<>&"{}]/g, "").trim().slice(0, 14) || H.n[i]; (s.nm = s.nm || {})[s.h || 0] = [z(a, 0), z(b, 1)]; };
  /* the other three remember you */
  Rc.mem = (col) => { const m = (Rc.st().mem = Rc.st().mem || {}); return (m[col] = m[col] || { won: 0, lost: 0, ram: 0 }); };
  Rc.word1 = (col, sky) => { const S = GL.REINS[col], m = Rc.mem(col); return m.won >= 3 && !m.told ? ((m.told = 1), S.rival) : (sky === "rain" || sky === "night") && R.chance(0.7) ? S[sky] : R.pick(S.hi); };
  const every = (c) => (c === "rome" ? 4 : 7), off = (c) => c.charCodeAt(0) + c.length * 3;
  /* days until the next race day in a city: 0 is today */
  Rc.next = (c = G_().city) => { const e = every(c); return (e - ((G_().day + off(c)) % e)) % e; };
  Rc.no = () => { const G = G_(), n = Rc.next(); return !GL.free() ? "Only free people may drive." : D.cool("race", 1) ? "You have driven today. Your knees agree." : n ? "The next race day here is " + U.inDays(n) + "." : G.ap < 2 ? "You need two hours." : G.me.cond < 30 ? "You are too worn out." : G.me.inj.some((i) => i.sev > 1) ? "Not with that wound." : ""; };
  Rc.join = (col) => { const s = Rc.st(), old = s.col; if (!Rc.STABLES[col] || old === col) return []; s.col = col; s.f = 0; return old ? GL.fx({ fame: -4 }) : GL.fx({ fame: 2 }); };
  Rc.buy = (k) => { const s = Rc.st(), L = k === "h" ? Rc.HORSES : Rc.AXLES, x = L[(s[k] || 0) + 1]; if (!x) return "There is nothing better."; if (G_().money < x.cost) return "You need " + U.hs(x.cost - G_().money) + " more."; GL.pay(-x.cost, x.n, "gear"); s[k] = (s[k] || 0) + 1; return null; };
  Rc.purse = (c = G_().city, sky = "") => { const t = GL.CITIES[c].tier; return [450 + t * 420, 180 + t * 160, 60 + t * 60, 0].map((x) => Math.round((x * Rc.more(sky)) / 10) * 10); };
  /* who: "me" with the reins in hand, the id of one of your people, or "" to watch the four stars */
  Rc.config = (c = G_().city, who = "me") => {
    const G = G_(), s = Rc.st(), t = GL.CITIES[c].tier, D1 = who ? GL.F(who) : null, a = D1 && D1.attr, K = R.shuffle([0, 1, 2, 3]), lift = Math.min(0.6, t * 0.09 + s.w * 0.03);
    const cars = Object.keys(Rc.STABLES).map((k, i) => { const S = Rc.STABLES[k], me = D1 && k === s.col; return me ? { col: k, ...(who === "me" ? { human: 1 } : { you: 1, who }), name: who === "me" ? GL.fname(D1) : D1.name, lane: K[i], fast: (s.h || 0) * 0.54 + clamp(a.agi, 0, 60) / 80, wind: 1 + (s.tr || 0) * 0.02, hold: (s.x || 0) * 0.7 + clamp(a.tec, 0, 60) / 60, wheels: 100 + (s.x || 0) * 22, pow: clamp(a.str, 0, 60) / 60, skill: who === "me" ? 0.6 : Rc.hand(D1), agg: 0.3 } : { col: k, name: S.star, lane: K[i], fast: lift * 2.6 + R.f(-0.2, 0.3), hold: lift * 1.4, wheels: 100 + lift * 30, pow: 0.3 + lift * 0.4, skill: Math.min(0.95, S.skill + lift * 0.3), agg: S.agg }; });
    return { city: c, seed: (G.seed + G.day * 977) >>> 0, laps: 3, sky: Rc.sky(c), cars };
  };
  /* what a finished race changes */
  Rc.hand = (f) => clamp(0.4 + (f.attr.agi + f.attr.tec) / 220 + (f.dr || 0) * 0.03, 0.4, 0.92);
  Rc.drivers = () => GL.crew().filter((f) => f.id !== "me" && GL.fit(f) && f.cond >= 40 && !G_().booked.some((m) => (m.who === f.id || m.ally === f.id) && m.day <= G_().day + 1)).sort((a, b) => Rc.hand(b) - Rc.hand(a));
  /* race day, for somebody who only wants to look */ Rc.see = () => { const n = Rc.next(); return D.cool("race", 1) ? "The horses are in the stable, and so is the bookmaker." : n ? "The next race day here is " + U.inDays(n) + "." : G_().ap < 1 ? "Your day is used up." : ""; };

  /* ---- the bookmaker at the gate ---- */
  /* a price of 0 means that he will not take the bet. He has children */
  Rc.book = (cfg) => { const w = {}, own = cfg.cars.some((x) => x.you || x.human), n = own ? 34 : 20; cfg.cars.forEach((x) => { w[x.col] = 0; }); for (let i = 0; i < n; i++) w[Rc.order(Rc.auto({ ...cfg, seed: (cfg.seed + 101 + i * 7919) >>> 0 }, 0.6, 1 / 18))[0].col]++; return Object.fromEntries(cfg.cars.map((x) => { const mine = x.you || x.human, q = Math.floor(((mine ? 0.76 : 0.9) / ((w[x.col] + (mine ? 1 : 0.5)) / (n + 2))) * 20) / 20; return [x.col, mine && q < 1.05 ? 0 : clamp(q, 1.05, 16)]; })); };
  Rc.most = (c = G_().city) => Math.min(Math.floor(Math.max(0, G_().money) / 10) * 10, 250 * GL.CITIES[c].tier + 50 * (G_().stage || 0));

  /* ---- six races make a season ---- */
  Rc.PTS = [9, 6, 4, 1]; Rc.sea = () => { const s = Rc.st(); return (s.sea = s.sea || { n: 0, k: 1, p: { red: 0, white: 0, blue: 0, green: 0 } }); };
  Rc.table = () => { const q = Rc.sea(); return Object.keys(q.p).sort((a, b) => q.p[b] - q.p[a]); };
  const season = (o) => {
    const G = G_(), s = Rc.st(), q = Rc.sea(); o.forEach((x, i) => { if (!x.out) q.p[x.col] += Rc.PTS[i]; }); q.n++; if (q.n < 6) return null; const l = Rc.table(), mine = l[0] === s.col, r = { win: l[0], mine, p: q.p, out: [] }; (s.past = s.past || []).unshift(l[0]); s.past.length = Math.min(8, s.past.length); s.sea = { n: 0, k: q.k + 1, p: { red: 0, white: 0, blue: 0, green: 0 } };
    if (mine) { G.st.raceCups = (G.st.raceCups || 0) + 1; r.out = GL.fx({ money: 2500 + 900 * Math.min(3, G.st.raceCups), why: "The season prize of the " + Rc.STABLES[s.col].n, cat: "arena", fame: 40, rep: 10, fac: { plebs: 8 } }); } GL.news("The " + Rc.STABLES[l[0]].n + " have won the season at the races.", "title"); return r;
  };

  Rc.end = (g, c = G_().city, bet) => {
    /* the others finish their race, even if nobody is looking */ g.all = 1; g.over = false; for (let n = 0; !g.over && n < 4000; n++) { Rc.step(g, 1 / 30); g.ev.length = 0; } const G = G_(), s = Rc.st(), o = Rc.order(g), me = g.cars.find((x) => x.human || x.you), pl = me ? o.indexOf(me) : -1, t = GL.CITIES[c].tier, out = [], dr = me && me.who && GL.F(me.who), sea = season(o); if (bet) { const won = o[0].col === bet.col && !o[0].out; G.st.raceBets = (G.st.raceBets || 0) + (won ? 1 : 0); if (won) out.push(...GL.fx({ money: Math.round(bet.n * bet.price), why: "Won at the races", cat: "bets" })); else out.push("The bookmaker keeps " + U.hs(bet.n)); } (G.cd = G.cd || {}).race = G.day; G.ap = Math.max(0, G.ap - (me && !dr ? 2 : 1)); const list = o.map((x) => ({ col: x.col, name: x.name, out: !!x.out, me: x === me, t: x.fin })); s.stars[o[0].col] = (s.stars[o[0].col] || 0) + 1; if (!me) { GL.Ach.check(); return { place: -1, wreck: false, order: list, out, purse: 0, sea, text: "The " + Rc.STABLES[o[0].col].n + " are singing before the dust has come down. " + R.pick(["The man next to you is weeping. He will not say for which color.", "Somebody sells you a cushion that was yours an hour ago."]) }; } s.n++; G.st.races = (G.st.races || 0) + 1;
    o.forEach((x) => { if (x === me) return; const m = Rc.mem(x.col); if (o.indexOf(x) > pl && !me.out) m.won++; else m.lost++; }); if (g.sky === "rain" && pl === 0 && !me.out) G.st.rainWins = (G.st.rainWins || 0) + 1; if (g.sky === "night" && pl === 0 && !me.out) G.st.nightWins = (G.st.nightWins || 0) + 1; const p = me.out ? 0 : Rc.purse(c, g.sky)[pl]; if (p) out.push(...GL.fx({ money: p, why: Rc.PLACE[pl] + " at the chariot races", cat: "arena" }));
    if (dr) return driven(g, me, dr, pl, o, list, out, p, sea, t);
    if (me.out) { s.wr++; G.st.wrecks = (G.st.wrecks || 0) + 1; out.push(...GL.fx({ cond: -22, fame: 3, injure: R.chance(0.45) ? [R.pick(["legs", "arm", "torso", "head"]), R.chance(0.2) ? 2 : 1] : undefined })); }
    else if (pl === 0) { s.w++; s.f = (s.f || 0) + 1; G.st.raceWins = (G.st.raceWins || 0) + 1; out.push(...GL.fx({ fame: 8 + t * 5, fac: { plebs: 4 }, morale: 12, cond: -10 })); } else out.push(...GL.fx({ fame: pl === 1 ? 3 + t : 1, morale: pl === 1 ? 3 : -3, cond: -10 }));
    GL.Ach.check(); return { place: pl, wreck: !!me.out, order: list, out, purse: p, sea, text: Rc.word(pl, me, o), more: after(pl, me, o) };
  };
  /* what one of the others does afterward, and what the horses make of it */
  const after = (pl, me, o) => { const l = o.filter((x) => x !== me), x = l.find((y) => y.out) && R.chance(0.6) ? l.find((y) => y.out) : l[0], S = GL.REINS[x.col], T = Rc.team(); return [x.out ? S.wreck : o[0] === x ? S.won : S.lost, me.out ? "" : T.w(pl === 0 ? "won" : "lost")].filter(Boolean); };
  /* one of your people had the reins */
  const driven = (g, me, f, pl, o, list, out, p, sea, t) => {
    const G = G_(), s = Rc.st(); f.dr = Math.min(10, (f.dr || 0) + (me.out ? 0.5 : 1)); f.cond = clamp(f.cond - 18, 5, 100); GL.addXp(f, 40); if (GL.addPop) GL.addPop(f, me.out ? 1 : 4 - pl); if (me.out) { s.wr++; const j = R.chance(0.5) && GL.injure(f, R.pick(["legs", "arm", "torso"]), R.chance(0.2) ? 2 : 1); if (j) out.push(f.name + ": " + j.name.toLowerCase()); f.morale = clamp(f.morale - 6, 0, 100); } else { if (pl === 0) { s.w++; G.st.raceWins = (G.st.raceWins || 0) + 1; G.st.driverWins = (G.st.driverWins || 0) + 1; GL.hist(f, "Won a chariot race for the " + Rc.STABLES[me.col].n + "."); out.push(...GL.fx({ fame: 5 + t * 3, fac: { plebs: 3 } })); } f.morale = clamp(f.morale + 6 - pl * 3, 0, 100); f.loyalty = clamp(f.loyalty + (pl === 0 ? 4 : 1), 0, 100); }
    out.push(f.name + " drives better now"); GL.Ach.check(); return { place: pl, wreck: !!me.out, order: list, out, purse: p, sea, driver: f.id, text: me.out ? f.name + " walks back along the wall, carrying one wheel. “I kept the good one.”" : pl === 0 ? f.name + " stands on the car with both arms in the air, and has to be told that the horses are still moving." : pl === 1 ? "“Did you see the last turn?” asks " + f.name + ". Everybody saw the last turn." : f.name + " looks at the horses. The horses look at " + f.name + ". Neither side will say whose fault it was." };
  };
  Rc.word = (pl, me, o) => { const S = Rc.STABLES, w = S[o[0].col]; return me.out ? R.pick(["They call it a shipwreck. You cut yourself out of the reins with the little knife, the way they showed you, and roll under the wall while the others go by.", "First the wheel leaves, and then the car, and then you. The horses finish the race without you, and seem pleased with it."]) : pl === 0 ? R.pick(["Somebody ties a palm branch to your arm, and somebody else tries to untie it as a souvenir. The horses get honey cakes. You get the noise.", "The whole side of the " + S[me.col].n + " comes over the wall. They kiss the horses first."]) : pl === 1 ? "Half a length. You will see that half a length every night this week." : pl === 2 ? "The " + w.n + " are singing. You know the words by now." : "You come in alone. An old man in the front row claps, kindly, and that is the worst part."; };
  /* a note on the morning of a race day, for those who have driven before or could begin */
  const day = W.day; W.day = () => { const s = day(), G = G_(); if (GL.free() && !G.travel && Rc.next() === 0 && ((G.race && G.race.n && G.day - ((G.cd || {}).race || 0) < 16) || !G.flags.raceTold)) { G.flags.raceTold = 1; s.push(["note", "Race day in " + GL.CITIES[G.city].name + ". The chariots run this afternoon. Ask at the square."]); } return s; };
})(globalThis.GL);
