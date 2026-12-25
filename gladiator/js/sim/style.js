/* Gladiator · sim/style.js: who looks like what, what has been unlocked, and how a career leaves its marks. */
(function (GL) {
  "use strict";
  const S = GL.STYLE, U = GL.U, Y = (GL.Style = {});
  /* every list that can hold unlocks: key -> entries */
  const L = (Y.L = {}); ["face", "nose", "mouth", "brow", "mark", "hair", "line", "beard", "build", "prop", "height", "tone", "grit", "stance", "idle", "scar", "fin", "helm", "mask", "plume", "chest", "shoulder", "arm", "legs", "feet", "belt", "cloth", "cape", "shield", "grip", "detail", "emblem", "banner", "bpat", "title"].forEach((k) => { L[k] = S[k]; });
  L.mat = Object.keys(S.mat).map((k) => [k, S.mat[k][3], S.mat[k][4]]); L.intro = S.intro.map((x) => [x[0], x[1], x[3] || undefined]); for (const k in S.tat) L["t_" + k] = S.tat[k]; for (const k in S.blade) L["b_" + k] = S.blade[k]; L.set = S.sets.map((q) => [q.id, q.n, q.u]);
  Y.entry = (k, id) => L[k] && L[k].find((x) => x[0] === id); Y.name = (k, id) => (Y.entry(k, id) || [0, id])[1];
  const own = () => (GL.G.cos = GL.G.cos || {});
  Y.has = (k, id) => { const e = Y.entry(k, id); if (!e || !e[2]) return true; if (!GL.G) return false; return own()[k + ":" + id] !== undefined || (e[2].set !== undefined && own()["set:" + e[2].set] !== undefined); };
  Y.how = (k, id) => { const u = (Y.entry(k, id) || [])[2]; if (!u) return ""; if (u.hs) return "Costs " + U.hs(u.hs); if (u.set) { const q = S.sets.find((x) => x.id === u.set); return "Part of " + q.n + ". " + Y.how("set", q.id); } return u.find ? "Can be found out in the world" : u.win ? "A tournament prize" : u.scar ? "Only the arena gives you this" : u.t; };
  Y.price = (k, id) => { const u = (Y.entry(k, id) || [])[2]; return (u && (u.hs || (u.set && (S.sets.find((x) => x.id === u.set).u.hs || 0)))) || 0; };
  Y.give = (k, id, quiet) => { if (Y.has(k, id)) return null; own()[k + ":" + id] = GL.G.day; (GL.G.cosNew = GL.G.cosNew || {})[k + ":" + id] = 1; if (!quiet) GL.toast("New style: " + Y.name(k, id), "ach"); return Y.name(k, id); };
  Y.buy = (k, id) => { const n = Y.price(k, id), u = Y.entry(k, id)[2]; if (!n || Y.has(k, id)) return "That is not for sale."; if (GL.G.money < n) return "You need " + U.hs(n - GL.G.money) + " more."; const nm = u.set ? S.sets.find((x) => x.id === u.set).n : Y.name(k, id); GL.pay(-n, nm, "gear"); if (u.set) Y.give("set", u.set, 1); else Y.give(k, id, 1); return null; };
  /* things that unlock by themselves; one message however many arrive at once */
  Y.check = () => { const G = GL.G; if (!G) return; const got = []; for (const k in L) for (const [id, n, u] of L[k]) if (u && u.f && !own()[k + ":" + id] && own()[k + ":" + id] === undefined && u.f(G)) { Y.give(k, id, 1); got.push(k === "title" ? "the title “" + n + "”" : n); } if (got.length) GL.toast(got.length > 2 ? got.length + " new styles to wear. See Fighters, then Style." : "New style: " + U.list(got), "ach"); return got; };
  const dice = Math.random, locked = (t) => { const o = []; for (const k in L) for (const e of L[k]) if (e[2] && e[2][t] && !Y.has(k, e[0])) o.push([k, e[0]]); return o; };
  Y.prize = (t) => { const l = locked(t); if (!l.length) return null; const [k, id] = l[Math.floor(dice() * l.length)]; return Y.give(k, id, 1); };
  Y.count = () => { let a = 0, n = 0; for (const k in L) for (const e of L[k]) if (e[2]) { n++; if (Y.has(k, e[0])) a++; } return [a, n]; };

  /* ---- what somebody looks like: their own choices, or for everybody else something steady drawn from who they are ---- */
  const HS = [["short", "crop", "caesar", "textured", "side", "curly", "coils", "wavy"], ["short", "messy", "swept", "tail", "nape", "curly", "wavy", "cloud", "medium"], ["shaved", "bald", "buzz", "buzz", "crop", "cirrus", "undercut", "ring"], ["long", "waves", "braid", "locks", "half", "ringlets", "war", "knot", "medium"]], FS = ["braid", "tail", "nape", "long", "waves", "bun", "lowbun", "twin", "rows", "wavy", "curly", "ringlets", "half", "war", "crownb", "cloud", "medium", "crop"], BS = ["none", "stubble", "short", "full"];
  /* what is a little more common where somebody comes from. A leaning, not a uniform: two out of three wear whatever they like */
  const HOME = { gaul: [["swept", "waves", "long", "half"], ["gaul", "walrus", "stache"]], britannia: [["long", "waves", "messy", "war"], ["gaul", "stache"]], germania: [["knot", "nape", "long", "topknot"], ["full", "wild"]], dacia: [["medium", "messy", "wavy"], ["full", "wild"]], thrace: [["topknot", "nape", "wavy"], ["goatee", "short"]], numidia: [["rows", "ringlets", "coils", "locks"], ["goatee", "box"]], egypt: [["shaved", "buzz", "coils", "bob"], ["none", "tuft"]], greece: [["curly", "caesar", "ringlets"], ["curled", "short"]], syria: [["ringlets", "curly", "waves"], ["curled", "square", "box"]], italy: [["caesar", "crop", "side"], ["none", "stubble", "burns"]] };
  const memo = new WeakMap();
  Y.of = (f) => {
    const own = f.look || {}, star = GL.STARS[f.id]; if (f.id === "me" || f.id === "new" || f.wear) return { L: own, W: f.wear || {} };
    let m = memo.get(f); if (m && m.lvl === f.lvl && m.look === own && m.n === (own.sc || []).length) return m; const r = U.make((own.face || f.name?.length || 1) * 131 + 17), p = (a) => a[Math.floor(r() * a.length)], A = f.attr || { str: 20, end: 20, agi: 20 }, lv = f.lvl || 1;
    const look = { hs: "short", bs: "none", fs: p(["oval", "square", "round", "long", "heart", "broad"]), ns: p(["straight", "roman", "broad", "small", "broken"]), mt: p(["even", "full", "thin", "stern"]), br: p(["natural", "thick", "natural", "arched"]), build: A.str + A.end > 2.6 * A.agi ? p(["powerful", "stocky", "heavy"]) : A.agi > A.str * 1.15 ? p(["lean", "athletic"]) : p(["athletic", "athletic", "powerful", "lean"]), height: p(["s1", "m", "m", "m", "t1"]), prop: p(["even", "even", "broad", "legs", "arms"]), tone: lv > 10 ? "cut" : "fit", stance: "class", idle: p(["breathe", "breathe", "bounce", "sway", "roll"]), sc: own.scar ? [p(["eye", "cheek", "brow"])] : [], tt: r() < 0.35 ? { [p(["arm", "fore", "leg"])]: p(["bands", "rings"]) } : {}, ...own };
    /* the hair is drawn from a stream of its own, so that nothing else about anybody changes */
    const r2 = U.make((own.face || f.name?.length || 1) * 57 + 5), h = (a) => a[Math.floor(r2() * a.length)], from = HOME[f.origin], age = f.age || 25; look.hs = f.f ? h(FS) : from && r2() < 0.33 ? h(from[0]) : h(HS[own.cut || 0]); if (!f.f && own.beard) look.bs = from && r2() < 0.33 ? h(from[1]) : own.beard === 3 ? h(["full", "long", "chops", "plait", "wild", "sage", "fork", "mutton"]) : own.beard === 2 ? h(["short", "goatee", "stache", "box", "strap", "walrus", "curled"]) : h(["stubble", "heavy", "burns", "tuft"]); look.hl = f.f ? h(["even", "low", "even", "peak"]) : age > 34 && r2() < 0.6 ? h(["high", "recede", "thin", "recede"]) : h(["even", "even", "low", "square", "peak", "high"]);
    if (look.tt) for (const k in look.tt) if (!Y.entry("t_" + k, look.tt[k])) look.tt = { ...look.tt, [k]: S.tat[k][1][0] };
    /* the better known they are, the more they have to show for it */
    const W = {}, T = f.traits || [], show = T.includes("proud") || T.includes("showman") || T.includes("greedy"), poor = f.gear && f.gear.body && f.gear.body.base === "b_tunic"; if (!poor && r() < 0.6) W.cloth = { s: p(["sub", "long", "wrapk", "brac", "strips"]) }; if (lv > 5 && r() < (show ? 0.6 : 0.2)) W.weapon = { g: p(["bone", "cord", "ebony", "leather"]), k: show ? p(["ribbon", "etch", "inlay"]) : p(["none", "etch"]) }; if (lv > 3 && r() < (show ? 0.5 : 0.15)) W.plume = { s: p(show ? ["tall", "cross", "twin"] : ["short", "none"]) }; if (T.includes("devout") && r() < 0.6) W.shield = { s: p(["sun", "wreath", "eye"]) }; if (lv > 7 && r() < (show ? 0.65 : 0.25)) W.cape = { s: p(["short", "long"]) }; if (!W.shield && r() < 0.5) W.shield = { s: p(["emblem", "stripe", "quarter", "rays", "wreath"]) }; if (lv > 6 && r() < 0.4) W.shoulder = { s: p(["cap", "plates"]), m: p(["leather", "bronze"]) };
    m = star ? { L: { ...look, ...star.look, ...(own.sc ? { sc: [...new Set([...(star.look.sc || []), ...own.sc])] } : {}) }, W: star.wear } : { L: look, W }; m.lvl = lv; m.look = own; m.n = (own.sc || []).length; memo.set(f, m); return m;
  };
  /* for a painted face */
  Y.face = (f) => { const { L: k, W } = Y.of(f), t = GL.G && Y.colours(f); return { ...k, hurt: f.scuff && GL.G && f.scuff.d === GL.G.day && f.scuff.b ? (f.scuff.v > 0.7 ? 2 : 1) : 0, f: f.f, age: f.age, cu: 1, w: { main: W.main, trim: W.trim, plume: W.plume, helm: W.helm, chest: W.chest, cape: W.cape, cloth: W.cloth, shoulder: W.shoulder, mask: W.mask }, sch: t ? t[0] : null }; };
  /* school colors, or those of the house you say you fight for */
  Y.colours = (f) => { const id = (f.wear && f.wear.aff) || f.house, G = GL.G, h = id && ((G && G.schools.find((s) => s.id === id)) || (id === "none" ? null : GL.houseDef(id))); return h && h.col ? [h.col, h.col2 || "#d8b25c", h.beast || "swords", h.name] : [(f.look && f.look.cloth) || "#5b3a2a", "#d8b25c", "swords", id === "none" ? "Independent" : ""]; };
  Y.emblem = (f) => (f.wear && f.wear.ban && f.wear.ban.e) || Y.colours(f)[2];
  Y.title = (f) => { const t = f.wear && f.wear.title; return t && t !== "none" ? Y.name("title", t) : ""; };
  Y.intro = (f) => { const w = f.wear || {}, k = w.intro || "none"; if (k === "own") return w.say || ""; const e = S.intro.find((x) => x[0] === k); return e ? e[2].replace("{home}", GL.ORIGINS[f.origin || "dacia"].name).replace("{wins}", GL.G ? GL.G.st.wins : 0) : ""; };
  /* medals on the strap: tournaments won and titles held */
  Y.honours = (f) => { const G = GL.G; if (!G || (f.wear && f.wear.hon === 0)) return 0; return f.id === "me" ? Math.min(6, G.st.tourneys + Object.values(G.titles).filter((x) => x === "me").length) : Math.min(4, Object.values(G.titles).filter((x) => x === f.id).length * 2); };

  /* ---- the marks of a career ---- */
  const PART = { head: ["cheek", "brow", "lip", "nose", "eye", "temple", "jaw"], torso: ["chest", "ribs", "collar", "belly"], arm: ["arm", "shoulder", "fore"], legs: ["thigh", "calf"] };
  Y.scar = (f, part) => { const L0 = f.look || (f.look = {}), has = L0.sc || (L0.sc = L0.scar ? ["eye"] : []), l = (PART[part] || PART.torso).filter((x) => !has.includes(x) && !(f.id === "me" && GL.G.cos && GL.G.cos["scar:" + x] !== undefined)); if (!l.length) return null; const id = l[Math.floor(dice() * l.length)]; L0.sc = [...has, id]; (L0.scx = L0.scx || {})[id] = { d: GL.G.day }; if (f.id === "me") Y.give("scar", id, 1); return Y.name("scar", id).toLowerCase(); };
  GL.on("bout", (B) => {
    const G = GL.G, f = B.f, real = !(B.m.blunt || GL.Bouts.TYPES[B.m.type].blunt); if (!f || B.died) return;
    if (real) { /* a deep wound stays visible for good */
      const deep = f.inj.filter((i) => !i.seen && i.sev > 1); f.inj.forEach((i) => { i.seen = 1; }); deep.forEach((i) => { const n = dice() < 0.75 && Y.scar(f, i.part); if (n) B.lines.push((f.id === "me" ? "You will" : f.name + " will") + " keep a scar: " + n + "."); });
      if (B.m.type === "hunt" && f.id === "me" && !B.win) Y.give("scar", "claws");
      Object.values(f.gear).forEach((it) => { if (it) it.wr = (it.wr || 0) + 1; });
    }
    if (f.id === "me" && B.win) { G.st.at = G.st.at || {}; G.st.at[B.m.city] = 1; if (B.m.type === "tourney" && (B.last !== false) && G.st.tourneys > (G.cosT || 0)) { G.cosT = G.st.tourneys; const n = Y.prize("win"); if (n) B.lines.push("With the purse comes something to wear: " + n.toLowerCase() + "."); } }
    /* whoever fought today still looks like it until tomorrow */
    const hp = B.out && B.out.hp !== undefined ? B.out.hp : B.win ? 0.7 : 0.2; f.scuff = { d: G.day, v: real ? Math.round((0.45 + (1 - hp) * 0.5) * 100) / 100 : 0.3, b: real ? 1 : 0 };
    Y.check();
  });
  /* how tired a piece looks: 0 new, 1 used, 2 battered */
  Y.wear = (it) => (!it || !it.wr ? 0 : it.wr >= 14 ? 2 : it.wr >= 5 ? 1 : 0);
  Y.polishCost = (f) => Object.values(f.gear).reduce((n, it) => n + Y.wear(it) * 15, 0);
  Y.polish = (f) => { const n = Y.polishCost(f); if (!n) return "It already shines."; if (GL.G.money < n) return "You need " + U.hs(n) + "."; GL.pay(-n, "Polishing", "gear"); Object.values(f.gear).forEach((it) => { if (it) it.wr = 0; }); return null; };

  /* ---- starting points ---- */
  Y.fresh = (origin, fem) => { const o = GL.ORIGINS[origin], p = (a) => a[Math.floor(dice() * a.length)], q = (k) => p(S[k].filter((x) => !x[2]))[0]; return { skin: o.skin[0] + Math.floor(dice() * (o.skin[1] - o.skin[0] + 1)), hair: p(o.hair), hs: q("hair"), hl: p(fem ? ["even", "low", "peak"] : ["even", "even", "low", "high", "peak", "square"]), bs: fem ? "none" : q("beard"), ec: p(S.eyeCol), fs: q("face"), ns: q("nose"), mt: q("mouth"), br: p(["natural", "thick", "arched", "natural"]), mk: p(["none", "none", "none", "freckles", "mole", "gaunt"]), build: p(["lean", "athletic", "athletic", "powerful", "stocky"]), prop: q("prop"), height: q("height"), tone: "fit", stance: "class", idle: q("idle"), sc: dice() < 0.2 ? ["cheek"] : [], tt: {}, tc: S.ink[0], face: Math.floor(dice() * 9999), beard: 0, cut: 0, cloth: "#7a6a50" }; };
  /* fill in the new choices for a character made before there were any, so that they still look like themselves */
  Y.settle = (f) => { const k = f.look, d = { hs: f.f ? "long" : ["short", "short", "shaved", "long"][k.cut || 0], bs: f.f ? "none" : BS[k.beard || 0], hl: "even", ec: S.eyeCol[(k.face || 0) % 4], fs: "oval", ns: "straight", mt: "even", br: "natural", mk: "none", build: "athletic", prop: "even", height: "m", tone: "fit", stance: "class", idle: "breathe", sc: k.scar ? ["eye"] : [], tt: {}, tc: S.ink[0] }; for (const x in d) if (k[x] === undefined) k[x] = d[x]; if (!f.wear) f.wear = {}; return f; };
  /* something to wear can turn up in the dust, about one time in five */
  Y.found = (r) => { if (r() > 0.2) return null; const l = locked("find"); if (!l.length) return null; const [k, id] = l[Math.floor(r() * l.length)]; return Y.give(k, id, 1); };
  Y.random = (f) => {
    const p = (a) => a[Math.floor(dice() * a.length)], q = (k) => p(L[k].filter((x) => Y.has(k, x[0])))[0], keep = f.look, look = { ...Y.fresh(f.origin || "dacia", f.f), skin: p(GL.SKIN_ORDER), hair: p(S.hairCol), hs: q("hair"), hl: q("line"), bs: f.f ? "none" : q("beard"), br: q("brow"), tone: q("tone"), stance: q("stance"), idle: q("idle"), cloth: keep.cloth, sc: keep.sc || [], scx: keep.scx, scv: keep.scv, tc: p(S.ink), tt: {} };
    for (const k in S.tat) if (dice() < 0.25) look.tt[k] = q("t_" + k); const old = f.wear || {}, W = { aff: old.aff, title: old.title, intro: old.intro, say: old.say, ban: old.ban, hon: old.hon }, c = p(S.dye), c2 = p(S.dye.filter((x) => x !== c)), m = q("mat"), fn = q("fin"); W.main = c; W.trim = c2;
    ["helm", "mask", "plume", "chest", "shoulder", "arm", "legs", "feet", "belt", "cloth", "cape", "shield"].forEach((k) => { if (k === "mask" ? dice() < 0.8 : dice() < 0.25) return; W[k] = { s: q(k), m, f: fn }; }); W.weapon = { m: dice() < 0.5 ? m : undefined, g: q("grip"), k: q("detail") }; if (W.weapon.m && /leather|weathered/.test(W.weapon.m)) delete W.weapon.m; for (const k in S.blade) W.weapon[k] = q("b_" + k); return { look, wear: W };
  };
})(globalThis.GL);
