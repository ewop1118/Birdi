/* Sovereign · sim/chars.js
   People: rulers, heirs, spouses, nobles, generals and admirals. Skills, traits, opinions with memory,
   ageing, births, deaths and marriages. */
import { G, CH, K, ageOf, chron, cname } from "./state.js";
import { TRAITS, LAWS } from "../data/defs.js";
import { personName, dynastyName } from "../data/names.js";
import { clamp } from "../core/util.js";

export const SKILLS = { mar: "Martial", ste: "Stewardship", dip: "Diplomacy", int: "Intrigue", lea: "Learning", prw: "Prowess", sea: "Seamanship" };
const PERSONAL = ["brave", "craven", "ambitious", "content", "greedy", "generous", "honest", "deceitful", "just", "arbitrary", "wrathful", "calm", "cruel", "kind", "zealous", "cynical", "diligent", "lazy", "paranoid", "trusting"];
const EDU = ["strategist", "administrator", "seafarer", "scholar", "schemer", "charismatic", "giant", "frail"];

/* A name not already worn by someone living at the same court, so the court list stays readable
   (a few tries; a crowded court may still repeat one). */
function freshName(rng, culture, female, kid) {
  let n = personName(rng, culture, female);
  if (kid == null) return n;
  for (let t = 0; t < 4 && G.s.chars.some((c) => c.alive && c.kingdom === kid && c.name === n); t++) n = personName(rng, culture, female);
  return n;
}
export function makeChar(o) {
  const s = G.s, rng = G.rng;
  const female = o.female != null ? o.female : rng.chance(0.5);
  const age = o.age != null ? o.age : rng.int(16, 60);
  const c = {
    id: s.chars.length,
    name: o.name || freshName(rng, o.culture, female, o.kingdom),
    dynasty: o.dynasty != null ? o.dynasty : dynastyName(rng, o.culture),
    culture: o.culture, female,
    born: s.day - age * 360 - rng.int(0, 359),
    alive: true, kingdom: o.kingdom != null ? o.kingdom : null, role: o.role || "noble",
    spouse: null, father: o.father != null ? o.father : null, mother: o.mother != null ? o.mother : null, children: [],
    traits: o.traits || randomTraits(rng),
    skills: o.skills || randomSkills(rng),
    op: {}, health: rng.range(0.75, 1), renown: o.renown || 0, gold: 0,
    look: o.look || randomLook(rng, o.culture),
    gear: o.gear || { armor: 1, weapon: 1, horse: 1 },
    captive: null, wounds: 0,
  };
  if (age < 16) c.role = "child";
  s.chars.push(c);
  return c;
}

export function randomTraits(rng) {
  const t = [];
  const pool = rng.shuffle(PERSONAL.slice());
  for (const p of pool) {
    if (t.length >= 3) break;
    if (t.some((x) => TRAITS[x].opp === p)) continue;
    t.push(p);
  }
  if (rng.chance(0.55)) t.push(rng.pick(EDU));
  return t;
}
export function randomSkills(rng) {
  const r = () => clamp(Math.round(rng.range(2, 11) + rng.gauss() * 3), 0, 20);
  return { mar: r(), ste: r(), dip: r(), int: r(), lea: r(), prw: r(), sea: clamp(r() - 3, 0, 20) };
}
export function randomLook(rng, culture) {
  const pale = ["norse", "gaelic", "slavic", "anglic"].includes(culture);
  return {
    skin: pale ? rng.int(0, 2) : rng.int(1, 4),
    hair: pale ? rng.pick([0, 1, 2, 3, 4, 5]) : rng.pick([0, 0, 1, 1, 2, 6]),
    hairStyle: rng.int(0, 4), beard: rng.int(0, 4), eyes: rng.int(0, 3), jaw: rng.range(0.85, 1.15), nose: rng.int(0, 2),
  };
}

export function skill(c, key) {
  if (!c) return 0;
  let v = c.skills[key] || 0;
  for (const t of c.traits) {
    const d = TRAITS[t];
    if (!d) continue;
    if (d[key]) v += d[key];
    if (d.all && key !== "prw" && key !== "sea") v += d.all;
  }
  if (key === "prw") {
    const a = ageOf(c);
    if (a > 45) v -= Math.floor((a - 45) / 5);
    v += (c.gear.armor - 1) * 2 + (c.gear.weapon - 1) * 1.5 - c.wounds * 2;
  }
  return clamp(Math.round(v), 0, 30);
}

/* Opinion of a toward b: personality, culture, kinship, holdings, plus remembered acts (decaying). */
export function opinion(aId, bId) {
  const a = CH(aId), b = CH(bId);
  if (!a || !b) return 0;
  let v = 0;
  for (const t of a.traits) {
    if (b.traits.includes(t)) v += 6;
    const opp = TRAITS[t] && TRAITS[t].opp;
    if (opp && b.traits.includes(opp)) v -= 8;
  }
  if (a.culture === b.culture) v += 6; else v -= 4;
  if (a.dynasty && a.dynasty === b.dynasty) v += 15;
  if (a.spouse === bId) v += 25;
  if (a.father === bId || a.mother === bId || b.father === aId || b.mother === aId) v += 20;
  v += skill(b, "dip") * 0.8;
  if (b.traits.includes("charismatic")) v += 6;
  v += Math.min(20, (b.renown || 0) / 60);
  const mem = a.op[bId];
  if (mem) for (const m of mem) v += m.v;
  // court: the ruler's own nobles
  const k = a.kingdom != null ? K(a.kingdom) : null;
  if (k && k.ruler === bId && a.id !== bId) {
    v += lawOpinion(k);
    if (Object.values(k.council).includes(aId)) v += 12;
    const held = G.s.settlements.filter((st) => st.holder === aId).length;
    v += held ? 8 + held * 3 : -6;
    if (k.palaceBonus) v += 6;
    v += (k.legitimacy - 50) * 0.3;
  }
  return clamp(Math.round(v), -100, 100);
}
function lawOpinion(k) {
  // what every law in force means to a lord: more privilege pleases, less offends
  let v = 0;
  for (const cat in k.laws) { const o = LAWS[cat] && LAWS[cat].opts[k.laws[cat]]; if (o && o.nobleOpinion) v += o.nobleOpinion; }
  return v;
}

/* Remember an act: v is the opinion change, months how long before it fades away completely. */
export function remember(aId, bId, v, why, months = 24) {
  const a = CH(aId);
  if (!a || aId === bId) return;
  (a.op[bId] = a.op[bId] || []).push({ v, why, left: months, full: months, v0: v });
  if (a.op[bId].length > 8) a.op[bId].shift();
}
export function memories(aId, bId) { const a = CH(aId); return (a && a.op[bId]) || []; }

export function monthlyChars() {
  const s = G.s, rng = G.rng;
  for (const c of s.chars) {
    if (!c.alive) continue;
    for (const tid in c.op) {
      const list = c.op[tid];
      for (const m of list) { m.left--; m.v = m.v0 * Math.max(0, m.left / m.full); }
      c.op[tid] = list.filter((m) => m.left > 0);
      if (!c.op[tid].length) delete c.op[tid];
    }
    const age = ageOf(c);
    if (c.role === "child" && age >= 16) {
      c.role = "noble";
      if (c.kingdom != null && K(c.kingdom).ruler != null && (CH(K(c.kingdom).ruler) || {}).dynasty === c.dynasty) chron(`${cname(c.id)} has come of age.`, "family", [c.kingdom]);
    }
    if (c.wounds > 0 && rng.chance(0.15)) c.wounds--;
    // mortality
    let p = 0.0004;
    if (age > 50) p += (age - 50) * 0.0009;
    if (age > 70) p += (age - 70) * 0.004;
    if (c.traits.includes("frail")) p *= 2;
    p *= 1.6 - c.health;
    p += c.wounds * 0.004;
    if (age < 3) p += 0.002;
    if (rng.chance(p)) die(c, age > 60 ? "of old age" : rng.pick(["of a fever", "after a fall from a horse", "of a winter cough", "in their sleep", "of a wasting sickness"]));
  }
  // births
  for (const c of s.chars) {
    if (!c.alive || !c.female || c.spouse == null) continue;
    const h = CH(c.spouse);
    if (!h || !h.alive) continue;
    const age = ageOf(c);
    if (age < 16 || age > 44) continue;
    if (c.children.length >= 6) continue;
    if (rng.chance(0.022)) {
      const kid = makeChar({ culture: h.culture, age: 0, kingdom: h.kingdom, dynasty: h.dynasty, father: h.id, mother: c.id, role: "child" });
      kid.born = s.day;
      kid.traits = randomTraits(rng).slice(0, 2);
      kid.skills = inheritSkills(h, c, rng);
      kid.look = { ...(rng.chance(0.5) ? h.look : c.look), hairStyle: rng.int(0, 4), beard: rng.int(0, 4) };
      c.children.push(kid.id); h.children.push(kid.id);
      if (h.kingdom != null && K(h.kingdom).ruler === h.id) chron(`A ${kid.female ? "daughter" : "son"}, ${kid.name}, is born to ${cname(h.id)}. ${["The bells are rung and wine is sent out to the towns.", "The midwives say the child has a strong grip and a louder voice.", "Bonfires are lit on the hills to carry the news."][kid.id % 3]}`, "family", [h.kingdom]);
    }
  }
  // AI marriages for unmarried adults in ruling families
  if (s.day % 90 === 0) {
    const singles = s.chars.filter((c) => c.alive && c.spouse == null && c.role !== "child" && ageOf(c) >= 18 && ageOf(c) < 45 && !c.captive && c.kingdom !== s.player.kid);
    for (const c of singles) {
      if (c.spouse != null || !rng.chance(0.25)) continue; // (married earlier in this pass)
      const m = singles.find((o) => o !== c && o.spouse == null && o.female !== c.female && Math.abs(ageOf(o) - ageOf(c)) < 12 && o.kingdom !== s.player.kid);
      if (m) marry(c.id, m.id, false);
    }
  }
}

function inheritSkills(a, b, rng) {
  const o = {};
  for (const k of Object.keys(SKILLS)) o[k] = clamp(Math.round((a.skills[k] + b.skills[k]) / 2 + rng.gauss() * 4), 0, 20);
  return o;
}

export function marry(aId, bId, announce = true) {
  const a = CH(aId), b = CH(bId);
  a.spouse = bId; b.spouse = aId;
  // the wife joins the husband's court (or the ruler's court, whichever is the realm's ruler)
  const ra = a.kingdom != null && K(a.kingdom).ruler === aId, rb = b.kingdom != null && K(b.kingdom).ruler === bId;
  if (ra && !rb) b.kingdom = a.kingdom; else if (rb && !ra) a.kingdom = b.kingdom; else if (a.female) a.kingdom = b.kingdom; else b.kingdom = a.kingdom;
  if (announce) chron(`${cname(aId)} marries ${cname(bId)}. ${["The wedding feast lasts three days, and the bards are paid twice.", "The two houses drink to the match from a single cup.", "Rose petals are thrown from the church door, and the poor are fed."][(aId + bId) % 3]}`, "family", [a.kingdom, b.kingdom].filter((x) => x != null));
}

export function die(c, how) {
  if (!c.alive) return;
  c.alive = false;
  c.died = G.s.day;
  c.deathCause = how;
  if (c.spouse != null && CH(c.spouse)) CH(c.spouse).spouse = null;
  const s = G.s;
  // free up roles
  for (const k of s.kingdoms) for (const seat in k.council) if (k.council[seat] === c.id) k.council[seat] = null;
  for (const a of s.armies) if (a.commander === c.id) a.commander = null;
  for (const f of s.fleets) if (f.admiral === c.id) f.admiral = null;
  for (const st of s.settlements) { if (st.governor === c.id) st.governor = null; }
  if (c.kingdom != null && K(c.kingdom).ruler !== c.id && (c.role !== "child" || CH(K(c.kingdom).ruler)?.children.includes(c.id))) {
    const ruler = CH(K(c.kingdom).ruler);
    if (ruler && (ruler.children.includes(c.id) || ruler.spouse === c.id || c.renown > 50)) chron(`${cname(c.id)} has died ${how}.`, "death", [c.kingdom]);
  }
  G.s.pendingDeaths.push(c.id);
}

/* The court of a kingdom: adults who could serve as councillors, generals, governors or admirals. */
export function courtiers(kid) {
  return G.s.chars.filter((c) => c.alive && c.kingdom === kid && c.role !== "child" && !c.captive && ageOf(c) >= 16);
}

/* Heirs in order under the kingdom's succession law. */
export function heirs(kid) {
  const H = lineOfHeirs(kid), k = K(kid);
  // a named heir goes first, unless the lords elect
  if (k && k.designated != null && k.laws.succession !== "elective") { const i = H.findIndex((c) => c.id === k.designated); if (i > 0) H.unshift(H.splice(i, 1)[0]); }
  return H;
}
function lineOfHeirs(kid) {
  const k = K(kid), r = CH(k.ruler);
  if (!r) return [];
  const desc = [];
  const walk = (c) => { for (const id of c.children) { const ch = CH(id); if (!ch) continue; if (ch.alive) desc.push(ch); walk(ch); } };
  walk(r);
  const alive = desc.filter((c) => c.alive);
  if (k.laws.succession === "seniority") {
    const dyn = G.s.chars.filter((c) => c.alive && c.dynasty === r.dynasty && c.id !== r.id && c.kingdom === kid && ageOf(c) >= 16);
    return dyn.sort((a, b) => a.born - b.born);
  }
  if (k.laws.succession === "elective") {
    const cands = alive.concat(G.s.chars.filter((c) => c.alive && c.dynasty === r.dynasty && c.id !== r.id && c.kingdom === kid && !alive.includes(c)));
    return cands.sort((a, b) => electScore(kid, b) - electScore(kid, a));
  }
  // primogeniture: eldest child first, then their children, with sons and daughters alike
  const direct = r.children.map(CH).filter((c) => c && c.alive).sort((a, b) => a.born - b.born);
  if (direct.length) return direct.concat(alive.filter((c) => !direct.includes(c)));
  return alive.sort((a, b) => a.born - b.born).concat(G.s.chars.filter((c) => c.alive && c.dynasty === r.dynasty && c.id !== r.id && c.kingdom === kid && !alive.includes(c)));
}
function electScore(kid, c) {
  const age = ageOf(c);
  return skill(c, "mar") + skill(c, "ste") + skill(c, "dip") + (age >= 16 ? 10 : -20) + (c.renown || 0) / 20;
}
