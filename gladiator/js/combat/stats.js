/* Gladiator · combat/stats.js: turns a fighter record (attributes, skills, traits, gear, injuries) into combat numbers. */
(function (GL) {
  "use strict";
  const U = GL.U;
  const add = (m, s, k = 1) => { for (const i in s) m[i] = (m[i] || 0) + s[i] * k; };
  const TREE_NODES = {};
  Object.values(GL.TREES).forEach((t) => t.nodes.forEach((n) => { TREE_NODES[n.id] = n; }));
  GL.TREE_NODES = TREE_NODES;

  /* every percentage bonus the fighter carries */
  GL.modsOf = (f) => {
    const m = {};
    add(m, GL.CLASSES[f.cls].passive);
    (f.traits || []).forEach((t) => add(m, GL.TRAITS[t].mods));
    for (const id in f.skills || {}) {
      const n = TREE_NODES[id];
      if (n) add(m, n.mods, f.skills[id]);
    }
    const ms = (f.mastery && f.mastery[f.cls]) || {};
    GL.MASTERY[f.cls].forEach((n) => { if (ms[n.id]) add(m, n.mods, ms[n.id]); });
    for (const s in f.gear) if (f.gear[s]) add(m, GL.itemMods(f.gear[s]));
    add(m, GL.ARTS[GL.artOf(f)].mods);
    for (const k in f.crs || {}) if (GL.COURSES[k]) add(m, GL.COURSES[k].mods, f.crs[k]);
    if (f.bonus) add(m, f.bonus);
    return m;
  };
  /* what sits on the shoulders and the hips is carried far more easily than what hangs at the end of an arm */
  const WORN = { body: 1, belt: 1, feet: 1 };
  /* how well each style takes punishment as a career goes on, at levels 1, 6, 13 and 20: the net man is hard to catch when everybody is new and slow, the iron man when he has grown into his iron. Fitted to simulated bouts */
  const HARDY = { murmillo: [0.84, 1.01, 1.06, 0.96], thraex: [0.96, 1.03, 1.04, 1.01], retiarius: [0.83, 0.84, 0.95, 1.22], secutor: [1.05, 1.15, 1.15, 1.06], hoplomachus: [0.92, 0.92, 0.91, 0.85], dimachaerus: [1.03, 0.99, 1.11, 1.13], crupellarius: [1.2, 1.02, 0.86, 0.83] };
  const hardy = (cls, l) => { const h = HARDY[cls], i = l < 6 ? 0 : l < 13 ? 1 : 2, a = [1, 6, 13, 20], k = U.clamp((l - a[i]) / (a[i + 1] - a[i]), 0, 1); return h[i] + (h[i + 1] - h[i]) * k; };
  GL.HARDY = HARDY;
  /* two hands and nothing in them. They are not in the shop, so they are not in the list of things either */
  const HANDS = { dmg: 6, spd: 1.06, reach: 86, st: 6.4, wt: 0, mv: "fist", crush: 0 };
  const NAKED = { weapon: { base: "pugio", q: 0 } };

  GL.combatStats = (f, opt = {}) => {
    const m = GL.modsOf(f), a = { ...f.attr }, C = GL.CLASSES[f.cls];
    /* class leanings and injuries shift the attributes */
    const ca = C.attr;
    for (const k in ca) a[k] = Math.max(1, a[k] + ca[k]);
    const inj = f.inj || [];
    let armI = 0, legI = 0, headI = 0, torI = 0;
    inj.forEach((i) => { const s = i.sev; if (i.part === "arm") armI += s; else if (i.part === "legs") legI += s; else if (i.part === "head") headI += s; else torI += s; });
    const get = (k) => m[k] || 0, gear = opt.fists ? {} : f.gear || {};
    const w = opt.fists ? HANDS : GL.itemStat(gear.weapon || NAKED.weapon), o = gear.off ? GL.itemStat(gear.off) : null;
    const prot = { head: 0, arm: 0, torso: 0.04, legs: 0 };
    let weight = w.wt + (o ? o.wt : 0), eased = 0;
    [["head", "head"], ["arm", "arm"], ["legs", "legs"], ["body", "torso"], ["belt", "torso"], ["hands", "arm"], ["feet", "legs"]].forEach(([s, z]) => { if (gear[s]) { const it = GL.itemStat(gear[s]); /* each layer stops part of what the last one let through */ prot[z] += (it.prot || 0) * (1 - prot[z]); weight += it.wt; if (WORN[s]) eased += it.wt * 0.6; } });
    prot.head += get("armorHead");
    for (const k in prot) prot[k] = U.clamp(prot[k] + get("armor"), 0, 0.85);
    const load = Math.max(0, weight - eased - 8 - a.str * 0.16);
    const cond = 0.82 + 0.18 * ((f.cond ?? 100) / 100), mor = 0.95 + 0.1 * ((f.morale ?? 60) / 100);
    const s = {
      cls: f.cls, lvl: f.lvl, mods: m, tech: GL.ARTS[GL.artOf(f)].tech, art: GL.artOf(f), prot, weight, load,
      maxHp: (86 + a.end * 1.8 + f.lvl * 4.2) * hardy(f.cls, f.lvl) * (1 + get("hp")) * (1 - torI * 0.09),
      maxSt: (92 + a.end * 0.55) * (1 + get("stMax")) * cond,
      regen: (15 + a.end * 0.08) * (1 + get("stRegen")) * (1 - load * 0.018) * cond,
      dmg: w.dmg * (1 + a.str * 0.0115) * (1 + get("dmg")) * (1 - armI * 0.08) * mor,
      aspd: w.spd * (0.94 + a.agi * 0.0028) * (1 + get("aspd")) * (1 - load * 0.01) * (1 - armI * 0.05),
      speed: (150 + a.agi * 0.95 - load * 3.2) * (1 + get("speed")) * (1 - legI * 0.1),
      crush: w.crush || 0, reach: w.reach * (1 + get("reach")),
      min: w.min || 0, hook: w.hook || 0,
      pierce: U.clamp((w.pierce || 0) + get("pierce"), 0, 0.8),
      crit: 0.04 + a.tec * 0.0022 + get("crit"), critDmg: 1.55 + get("critDmg"),
      bleed: get("bleed"), stCost: w.st * (1 + get("stCost")),
      poise: 1 + a.str * 0.006 + get("poise"), poiseMax: (34 + a.end * 0.25 + weight * 1.1) * (1 + get("poiseRes")),
      block: o ? U.clamp(o.block + get("block"), 0, 0.96) : 0.3, stab: (o ? o.stab : 1.3) * (1 - U.clamp(get("drainRes"), 0, 0.6)),
      parry: 0.15 * (1 + get("parryWin")) * (1 + a.tec * 0.004) * (1 - headI * 0.08),
      favor: 1 + a.cha * 0.009 + get("favor"), furor: 1 + a.cha * 0.004 + get("furor"),
      mv: w.mv, twin: !!(o && o.twin), net: o && o.netT ? { t: o.netT * (1 + get("netT")), cd: o.netCd } : null,
      netRes: U.clamp(get("netRes"), 0, 0.8), dodgeCost: 19 * (1 + get("dodgeCost")) * (1 + load * 0.02), iframes: 0.24 * (1 + get("iframes")),
      spCost: 60 * (1 + get("spCost")), spDmg: 1 + get("spDmg"), attr: a,
    };
    if (opt.fists) { s.block = 0.62; s.stab = 1.15; s.spCost = Infinity; s.tech = {}; s.net = null; s.twin = false; }
    if (opt.blunt) s.dmg *= 0.62;
    return s;
  };

  /* One number for matchmaking and odds. EDGE and the slope below are fitted to simulated bouts */
  const EDGE = { murmillo: 0.921, thraex: 1.064, retiarius: 1.051, secutor: 1.0, hoplomachus: 0.954, dimachaerus: 1.02, crupellarius: 0.827 };
  GL.power = (f) => {
    const s = GL.combatStats(f);
    const off = s.dmg * s.aspd * (1 + s.crit * (s.critDmg - 1)) * (0.9 + s.reach / 1100);
    const def = s.maxHp * (1 + (s.prot.head * 0.2 + s.prot.arm * 0.25 + s.prot.legs * 0.2 + s.prot.torso * 0.35) + s.block * (s.mods.blockw || 0.35)) * (0.7 + s.regen / 60);
    return Math.round(Math.sqrt(off * def) * ((EDGE[f.cls] || 1) / Math.sqrt(hardy(f.cls, f.lvl))) * (0.88 + s.attr.tec * 0.0022 + s.attr.agi * 0.0018));
  };
  /* chance that a beats b, from power and style */
  GL.odds = (a, b) => {
    const A = GL.CLASSES[a.cls];
    let d = Math.log(GL.power(a) / GL.power(b)) * 7.2;
    if (A.good.includes(b.cls)) d += 0.12;
    if (A.bad.includes(b.cls)) d -= 0.12;
    return 1 / (1 + Math.exp(-d));
  };
})(globalThis.GL);
