/* Sovereign · sim/identity.js
   The other realms each have a character and a history of their own. Every kingdom has an ethos,
   drawn from its rulers' temperament and its lands: merchant princes, a sword-hall, a devout realm,
   sea-lords or builders. The ethos shapes what they build, how readily they go to war and whom they
   befriend. Neighbours of similar strength who come to hate each other become sworn rivals, a feud
   that outlives rulers, flares into border incidents and makes war between them likelier. Each
   month the wider world also turns without the player: plagues and famines abroad, royal weddings
   between foreign houses, merchant leagues, great fairs, tournaments and voyages, all in the
   chronicle under "The World". */
import { G, K, ST, CH, atWar, chron, notify, kname, cname, living, ownedBy, heldBy, ageOf, isPlayer } from "./state.js";
import { clamp } from "../core/util.js";
import { marry } from "./chars.js";
import { relation, remK } from "./diplomacy.js";

export const ETHOS = {
  merchant: {
    name: "Merchant Princes", icon: "⚖", tag: "mercantile",
    desc: "Counting-houses and caravans. They prize trade over conquest and favour partners who keep the roads open.",
    fav: ["market", "guild", "warehouse", "harbor", "workshop"], war: -10, trade: 0.15,
  },
  martial: {
    name: "Sword-Hall", icon: "⚔", tag: "martial",
    desc: "A realm of hard riders and drilled levies. They build barracks before granaries and smell weakness quickly.",
    fav: ["barracks", "range", "stable", "blacksmith", "armorer"], war: 14, trade: 0,
  },
  pious: {
    name: "The Devout", icon: "✝", tag: "pious",
    desc: "Bells, abbeys and pilgrim roads. They keep their oaths, frown on oath-breakers and are slow to draw the sword.",
    fav: ["church", "house", "farm", "mill"], war: -6, trade: 0.05,
  },
  seafaring: {
    name: "Sea-Lords", icon: "⚓", tag: "seafaring",
    desc: "Their wealth comes in on the tide. They build docks and fleets, and reach for coasts across the water.",
    fav: ["docks", "harbor", "shipyard", "fishery", "warehouse"], war: 2, trade: 0.1,
  },
  builders: {
    name: "Stone-Builders", icon: "🏰", tag: "industrious",
    desc: "Walls, mills and quarries. They improve what they hold rather than seize more, and their towns grow tall.",
    fav: ["walls", "tower", "quarry", "mill", "workshop", "keep"], war: -4, trade: 0.05,
  },
};

/* Give every non-player realm an ethos, derived from its temperament and lands (so old saves get one). */
export function ensureIdentity(k) {
  if (!k || k.pirate) return null;
  if (!k.rivals) k.rivals = [];
  if (k.ethos && ETHOS[k.ethos]) return k.ethos;
  const ai = k.ai || {};
  const towns = heldBy(k.id);
  const coast = towns.length ? towns.filter((t) => t.coastal).length / towns.length : 0;
  const ruler = CH(k.ruler), tr = (t) => (ruler && ruler.traits.includes(t) ? 0.25 : 0);
  const jitter = (n) => ((k.id * 7919 + n * 104729) % 97) / 97 * 0.18;
  const score = {
    merchant: (ai.greed ?? 0.5) * (1.1 - (ai.agg ?? 0.5)) + tr("greedy") + jitter(1),
    martial: (ai.agg ?? 0.5) * 0.95 + tr("brave") + tr("wrathful") + jitter(2),
    pious: (ai.honor ?? 0.5) * 0.8 + tr("pious") + tr("humble") + jitter(3),
    seafaring: (ai.naval ?? 0.5) * coast * 1.2 + jitter(4),
    builders: (ai.build ?? 0.5) * 0.75 + tr("diligent") + jitter(5),
  };
  k.ethos = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
  return k.ethos;
}
export const ethosOf = (k) => (k && !k.isPlayer && !k.pirate ? ETHOS[ensureIdentity(k)] : null);

/* What the realm's ethos does to how others regard it. */
export function ethosRelation(a, b) {
  const A = K(a), B = K(b);
  if (!A || !B || A.pirate || B.pirate) return 0;
  let v = 0;
  if (A.rivals && A.rivals.includes(b)) v -= 25;
  const ea = ethosOf(A), eb = ethosOf(B);
  if (ea && eb && ea === eb && A.ethos !== "martial") v += 6;
  if (ea && A.ethos === "pious" && B.infamy > 10) v -= 6;
  if (ea && A.ethos === "merchant" && A.trades.includes(b)) v += 6;
  return v;
}
export function ethosReasons(a, b) {
  const A = K(a), B = K(b), out = [];
  if (!A || !B) return out;
  if (A.rivals && A.rivals.includes(b)) out.push(["Sworn rivals", -25]);
  const ea = ethosOf(A), eb = ethosOf(B);
  if (ea && eb && ea === eb && A.ethos !== "martial") out.push([`Kindred realms (${ea.tag})`, 6]);
  if (ea && A.ethos === "pious" && B.infamy > 10) out.push(["The devout despise oath-breakers", -6]);
  if (ea && A.ethos === "merchant" && A.trades.includes(b)) out.push(["Merchants value their partners", 6]);
  return out;
}
export const isRival = (a, b) => !!(K(a)?.rivals || []).includes(b);

/* A building the realm's ethos would like to raise in a town (or null). */
export function favouredBuilding(k, st) {
  const e = ethosOf(k);
  if (!e) return null;
  const opts = e.fav.filter((t) => (t !== "docks" && t !== "harbor" && t !== "shipyard" && t !== "fishery") || st.coastal);
  return opts.length ? G.rng.pick(opts) : null;
}
/* How much the ethos and rivalries change the AI's appetite for a war against `o`. */
export function warBias(k, o) {
  const e = ethosOf(k);
  let v = e ? e.war : 0;
  if (isRival(k.id, o.id)) v += 22;
  if (k.ethos === "pious" && o.ethos === "pious") v -= 8;
  return v;
}

/* ---------------- rivalries ---------------- */
function strengthOf(k) { let v = 0; for (const st of heldBy(k.id)) v += st.pop; return v; }
function bordering(a, b) {
  for (const st of G.s.settlements) if (st.owner === a) for (const n of st.neighbors) if (ST(n).owner === b) return true;
  return false;
}
export function makeRivals(a, b, why) {
  const A = K(a), B = K(b);
  ensureIdentity(A); ensureIdentity(B);
  A.rivals = A.rivals || []; B.rivals = B.rivals || [];
  if (A.rivals.includes(b)) return;
  A.rivals.push(b); B.rivals.push(a);
  A.rivalSince = A.rivalSince || {}; B.rivalSince = B.rivalSince || {};
  A.rivalSince[b] = B.rivalSince[a] = G.s.day;
  const pl = isPlayer(a) || isPlayer(b);
  chron(`${kname(a)} and ${kname(b)} are now sworn rivals. ${why}`, pl ? "bad" : "world", [a, b]);
}
export function endRivalry(a, b, why) {
  const A = K(a), B = K(b);
  if (!A || !B) return;
  A.rivals = (A.rivals || []).filter((x) => x !== b);
  B.rivals = (B.rivals || []).filter((x) => x !== a);
  if (A.alive && B.alive) chron(`The old feud between ${kname(a)} and ${kname(b)} is laid to rest. ${why}`, "diplo", [a, b]);
}
const INCIDENTS = [
  (a, b) => `Herdsmen of ${kname(a)} and ${kname(b)} come to blows over a border pasture; two are left dead in the grass.`,
  (a, b) => `At a tournament, a knight of ${kname(a)} unhorses the champion of ${kname(b)} and mocks his house's colours.`,
  (a, b) => `Merchants of ${kname(b)} are turned back at the tolls of ${kname(a)}, their bales slit open in the road.`,
  (a, b) => `An envoy of ${kname(a)} is kept waiting three days at the court of ${kname(b)}, then received in the stables.`,
  (a, b) => `Raiders from ${kname(a)} burn a mill across the border in ${kname(b)}. Each court blames the other.`,
];

export function monthlyRivals() {
  const s = G.s, rng = G.rng;
  const realms = living().filter((k) => !k.pirate && k.rebel == null);
  for (const k of realms) ensureIdentity(k);
  for (const k of realms) {
    // tidy rivalries with the dead and the swallowed
    for (const r of (k.rivals || []).slice()) {
      const o = K(r);
      if (!o || !o.alive) { k.rivals = k.rivals.filter((x) => x !== r); continue; }
      if (r < k.id) continue; // each pair once
      const rel = Math.min(relation(k.id, r), relation(r, k.id)) + 25; // without the rivalry itself
      const sa = strengthOf(k), sb = strengthOf(o);
      if (rel > 25 && rng.chance(0.08)) endRivalry(k.id, r, "Years of peace and good dealings have softened old grudges.");
      else if (Math.max(sa, sb) > 5 * Math.max(1, Math.min(sa, sb)) && rng.chance(0.1)) endRivalry(k.id, r, `${kname(sa > sb ? k.id : r)} has grown too great to count the other as an equal.`);
      else if (!atWar(k.id, r) && rng.chance(0.06)) {
        const [x, y] = rng.chance(0.5) ? [k.id, r] : [r, k.id];
        const text = rng.pick(INCIDENTS)(x, y);
        remK(y, x, -8, "Border incident", 18);
        chron(text, isPlayer(x) || isPlayer(y) ? "bad" : "diplo", [x, y]);
      }
    }
    // a new feud: once in a while, a neighbour of similar strength whom they already dislike
    if ((k.rivals || []).length || k.isPlayer || !rng.chance(0.05)) continue;
    const mine = strengthOf(k);
    const cands = realms.filter((o) => o.id !== k.id && !(o.rivals || []).length && o.overlord !== k.id && k.overlord !== o.id && !k.allies.includes(o.id) && bordering(k.id, o.id))
      .map((o) => ({ o, r: relation(k.id, o.id), ratio: strengthOf(o) / Math.max(1, mine) }))
      .filter((c) => c.r < -10 && c.ratio > 0.45 && c.ratio < 2.2)
      .sort((a, b) => a.r - b.r);
    if (cands.length) {
      const c = cands[0];
      makeRivals(k.id, c.o.id, c.r < -40 ? "Too much blood lies between them to forget." : c.ratio > 0.8 && c.ratio < 1.25 ? "Two realms of a size, pressed against one border, and neither will give way." : "Old slights are written up in both chronicles, and neither court will forgive them.");
      if (isPlayer(c.o.id)) notify(`${k.name} now counts you as its sworn rival. Expect their armies whenever you look weak.`, "bad");
    }
  }
}

/* ---------------- the wider world ---------------- */
const WORLD = [
  { id: "plague", w: 1, fx(rng, A) {
    const k = rng.pick(A.filter((x) => ownedBy(x.id).length >= 2));
    if (!k) return null;
    let dead = 0;
    for (const st of ownedBy(k.id)) { const d = Math.round(st.pop * rng.range(0.05, 0.11)); st.pop -= d; dead += d; }
    return [`A pestilence sweeps through ${k.name}. Carts go door to door for the dead; some ${Math.round(dead / 10) * 10} souls are buried in lime pits outside the walls.`, "world", [k.id]];
  } },
  { id: "famine", w: 1, fx(rng, A) {
    const k = rng.pick(A);
    if (!k) return null;
    for (const st of ownedBy(k.id)) st.stock.food = Math.round((st.stock.food || 0) * 0.45);
    const pk = G.s.player.kid;
    if (k.trades.includes(pk) && k.id !== pk) {
      const p = K(pk);
      let grain = 0;
      for (const st of ownedBy(pk)) { const take = Math.min(Math.round((st.stock.food || 0) * 0.15), 60); st.stock.food -= take; grain += take; }
      if (grain > 10) {
        const pay = Math.round(grain * 2.5);
        p.month.inc.Trade = (p.month.inc.Trade || 0) + pay; p.gold += pay;
        return [`Blight ruins the harvest in ${k.name}. Their factors, bound to you by treaty, buy ${grain} loads of your grain at famine prices: +${pay} gold.`, "world", [k.id, pk]];
      }
    }
    return [`Blight ruins the harvest in ${k.name}. Bread riots break out in its towns and the granaries stand empty.`, "world", [k.id]];
  } },
  { id: "wedding", w: 1.2, fx(rng, A) {
    const single = (k) => G.s.chars.filter((c) => c && c.alive && c.kingdom === k.id && c.spouse == null && !c.captive && ageOf(c) >= 18 && ageOf(c) <= 45 && c.role !== "child" && (c.id === k.ruler || c.dynasty === CH(k.ruler)?.dynasty));
    for (let t = 0; t < 6; t++) {
      const a = rng.pick(A), b = rng.pick(A);
      if (!a || !b || a === b || atWar(a.id, b.id) || (a.rivals || []).includes(b.id) || relation(a.id, b.id) < 0) continue;
      const x = rng.pick(single(a)); if (!x) continue;
      const y = single(b).find((c) => c.female !== x.female && Math.abs(ageOf(c) - ageOf(x)) < 14); if (!y) continue;
      marry(x.id, y.id, false);
      remK(a.id, b.id, 20, "Royal wedding", 60); remK(b.id, a.id, 20, "Royal wedding", 60);
      return [`The houses of ${a.name} and ${b.name} are joined: ${cname(x.id)} weds ${cname(y.id)} in a great cathedral hung with both banners. Envoys from every court attend.`, "world", [a.id, b.id]];
    }
    return null;
  } },
  { id: "league", w: 0.8, fx(rng, A) {
    const M = A.filter((k) => k.ethos === "merchant" || k.ethos === "seafaring");
    for (const a of M) for (const b of M) {
      if (a.id >= b.id || a.trades.includes(b.id) || atWar(a.id, b.id) || relation(a.id, b.id) < -10) continue;
      a.trades.push(b.id); b.trades.push(a.id);
      remK(a.id, b.id, 10, "Merchant league", 36); remK(b.id, a.id, 10, "Merchant league", 36);
      return [`The merchants of ${a.name} and ${b.name} swear a league: free passage for each other's goods and a shared watch against corsairs.`, "world", [a.id, b.id]];
    }
    return null;
  } },
  { id: "deed", w: 1.6, fx(rng, A) {
    const k = rng.pick(A);
    if (!k) return null;
    const town = rng.pick(ownedBy(k.id)) || ST(k.capital);
    if (!town) return null;
    const r = CH(k.ruler);
    switch (k.ethos) {
      case "merchant": k.gold += 300; return [`A great fair at ${town.name} draws traders from six realms; the treasury of ${k.name} swells with tolls.`, "diplo", [k.id]];
      case "martial": if (r) r.skills.prw = clamp((r.skills.prw || 0) + 1, 0, 20); k.authority = clamp(k.authority + 5, 0, 100); return [`${r ? cname(r.id) : "The ruler"} of ${k.name} holds a great tournament at ${town.name}. Knights ride from every border, and the lists run red with broken lances.`, "diplo", [k.id]];
      case "pious": k.legitimacy = clamp(k.legitimacy + 8, 0, 100); return [`The new cathedral at ${town.name} in ${k.name} is consecrated. Pilgrims crowd the roads for a month and the bells can be heard three valleys away.`, "diplo", [k.id]];
      case "seafaring": k.gold += 400; return [`A fleet of ${k.name} returns to ${town.name} from a long voyage, its holds full of spice, furs and tales of strange coasts.`, "diplo", [k.id]];
      case "builders": town.pop = Math.round(town.pop * 1.03); return [`Masons of ${k.name} finish a great stone bridge and new walls at ${town.name}. Settlers come to live in its shadow.`, "diplo", [k.id]];
      default: return null;
    }
  } },
];

export function monthlyWorld() {
  const s = G.s, rng = G.rng;
  if (s.day < 60 || !rng.chance(0.18)) return;
  const A = living().filter((k) => !k.pirate && !k.isPlayer && k.rebel == null && ownedBy(k.id).length);
  if (!A.length) return;
  const tot = WORLD.reduce((a, e) => a + e.w, 0);
  let x = rng.next() * tot, ev = WORLD[0];
  for (const e of WORLD) { x -= e.w; if (x <= 0) { ev = e; break; } }
  // plague and famine are rarer than the rest: no more than one a year
  if ((ev.id === "plague" || ev.id === "famine") && s.day - (s.lastCalamity || -9999) < 360) return;
  const out = ev.fx(rng, A);
  if (!out) return;
  if (ev.id === "plague" || ev.id === "famine") s.lastCalamity = s.day;
  chron(...out);
}
