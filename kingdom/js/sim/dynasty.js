/* Sovereign · sim/dynasty.js
   Matches, heirs and upbringing. A ruler seeking a match for someone of their house looks over
   candidates at home, among the realm's noble houses and at foreign courts; pays court with gifts,
   invitations and envoys until the other party is willing; then negotiates the terms (whose court
   the couple keeps, a dowry, an alliance or trade clause) with the other family. Both the person
   and their family must agree: nobody is married against their will. Children are raised with an
   education the ruler chooses, and the ruler may name an heir, at a cost to those passed over.
   All characters are adults when they marry (18 and over). */
import { G, K, CH, ageOf, chron, cname, kname, isPlayer, emit, atWar } from "./state.js";
import { opinion, remember, skill, heirs, courtiers } from "./chars.js";
import { evalMarriage, arrangeMarriage, makeAlliance, makeTrade, remK } from "./diplomacy.js";
import { clamp } from "../core/util.js";

export const MIN_AGE = 18;
const singleAdult = (c) => c && c.alive && c.spouse == null && !c.captive && ageOf(c) >= MIN_AGE && ageOf(c) <= 50 && c.role !== "child";

/* who in the player's house can be matched: the ruler and unmarried adults of the dynasty at court */
export function suitors(k) {
  const r = CH(k.ruler);
  return G.s.chars.filter((c) => singleAdult(c) && c.kingdom === k.id && (c.id === k.ruler || (r && c.dynasty === r.dynasty)));
}
const holdings = (cid) => G.s.settlements.filter((st) => st.holder === cid).length;
export function titleOfChar(c) {
  const k = c.kingdom != null ? K(c.kingdom) : null;
  if (k && k.ruler === c.id) return `Ruler of ${k.name}`;
  const st = G.s.settlements.find((x) => x.holder === c.id);
  if (st) return `Lord of ${st.name}`;
  if (k) { const r = CH(k.ruler); if (r && (r.children.includes(c.id))) return `${c.female ? "Princess" : "Prince"} of ${k.name}`; if (r && c.dynasty === r.dynasty) return `Of the ruling house of ${k.name}`; }
  return k ? `Courtier of ${k.name}` : "Wanderer";
}
export const influenceOf = (c) => Math.round((c.renown || 0) / 10 + holdings(c.id) * 8 + (c.kingdom != null && K(c.kingdom).ruler === c.id ? 25 : 0));
export function reputation(c) {
  const good = ["honest", "just", "kind", "generous", "brave", "diligent", "charismatic"].filter((t) => c.traits.includes(t)).length;
  const bad = ["deceitful", "cruel", "arbitrary", "craven", "lazy", "wrathful"].filter((t) => c.traits.includes(t)).length;
  const r = (c.renown || 0) / 40 + good * 2 - bad * 2;
  return r > 6 ? "Renowned" : r > 2 ? "Well regarded" : r > -2 ? "Unremarkable" : "Ill spoken of";
}
/* how well two people would suit each other */
export function compatibility(a, b) {
  const why = [];
  let v = 0;
  const shared = a.traits.filter((t) => b.traits.includes(t));
  if (shared.length) { v += shared.length * 10; why.push([`Both ${shared.join(", ")}`, shared.length * 10]); }
  const op = opinion(b.id, a.id); v += op * 0.3; why.push(["What they think of each other", Math.round(op * 0.3)]);
  const gap = Math.abs(ageOf(a) - ageOf(b));
  if (gap > 10) { v -= (gap - 10) * 2; why.push(["Far apart in years", -(gap - 10) * 2]); }
  if (a.culture === b.culture) { v += 5; why.push(["Same customs", 5]); }
  return { score: Math.round(v), why: why.filter((w) => w[1]) };
}
/* where a candidate comes from, for the list */
export function originOf(k, c) {
  if (c.kingdom === k.id) return holdings(c.id) || G.s.settlements.some((st) => st.owner === k.id && st.holder != null && CH(st.holder)?.children.includes(c.id)) ? "noble" : "court";
  return "foreign";
}
/* every unmarried adult of another sex who could be considered (the other person must be single and adult) */
export function candidates(k, suitor) {
  const r = CH(k.ruler);
  return G.s.chars.filter((c) => singleAdult(c) && c.female !== suitor.female && c.id !== suitor.id && !(r && c.dynasty && c.dynasty === suitor.dynasty) && c.kingdom != null && K(c.kingdom) && K(c.kingdom).alive && !K(c.kingdom).pirate && !atWar(k.id, c.kingdom))
    .map((c) => ({ c, origin: originOf(k, c), comp: compatibility(suitor, c), inf: influenceOf(c) }))
    .sort((a, b) => (b.inf + b.comp.score) - (a.inf + a.comp.score)).slice(0, 40);
}

/* ---- courtship ---- */
const courtOf = (k) => (k.courts = k.courts || {});
export const courtship = (k, sid, cid) => courtOf(k)[sid + ":" + cid] || null;
export function interest(k, suitor, c) {
  const cs = courtship(k, suitor.id, c.id);
  return clamp(Math.round(20 + compatibility(suitor, c).score * 0.6 + (cs ? cs.gain : 0)), 0, 100);
}
export const COURT_ACTS = {
  letters: { name: "Exchange letters", desc: "Free. A little warmth each time, if they suit each other.", gold: 0, wait: 30 },
  gift: { name: "Send a gift", desc: "Jewels, a horse, a book of hours. The generous are touched, the greedy more so.", gold: 60, wait: 20 },
  invite: { name: "Invite to court", desc: "A feast and a hunt in their honour. Charm counts.", gold: 120, wait: 60 },
  envoy: { name: "Send an envoy", desc: "A trusted envoy carries the suit to their family: warms both the person and their realm. Your diplomacy counts.", gold: 40, wait: 45 },
};
export function courtError(k, suitor, c, act) {
  const A = COURT_ACTS[act], cs = courtship(k, suitor.id, c.id);
  if (!singleAdult(suitor) || !singleAdult(c)) return "No longer free to marry";
  if (k.gold < A.gold) return `Needs ${A.gold} gold`;
  if (cs && cs.last[act] != null && G.s.day - cs.last[act] < A.wait) return `Too soon: wait ${A.wait - (G.s.day - cs.last[act])} days`;
  if (act === "envoy" && c.kingdom === k.id) return "They are of your own court";
  return null;
}
export function payCourt(k, sid, cid, act) {
  const suitor = CH(sid), c = CH(cid);
  const e = courtError(k, suitor, c, act);
  if (e) return { err: e };
  const key = sid + ":" + cid;
  const cs = courtOf(k)[key] = courtOf(k)[key] || { gain: 0, last: {}, day0: G.s.day, log: [] };
  k.gold -= COURT_ACTS[act].gold;
  cs.last[act] = G.s.day;
  const comp = compatibility(suitor, c).score, rng = G.rng;
  let d, text;
  if (act === "letters") { d = Math.round(3 + Math.max(0, comp) * 0.15 + rng.next() * 3); text = `${c.name} writes back${d > 6 ? " warmly" : ""}.`; }
  else if (act === "gift") { d = Math.round((6 + rng.next() * 4) * (c.traits.includes("greedy") ? 1.6 : c.traits.includes("generous") ? 1.3 : 1)); text = `${c.name} is pleased with the gift.`; }
  else if (act === "invite") { d = Math.round(8 + skill(suitor, "dip") * 0.5 + (suitor.traits.includes("charismatic") ? 6 : 0) + rng.next() * 5); text = `${c.name} comes to court; there is dancing, and a hunt.`; }
  else { const env = CH(k.council.chancellor) || CH(k.ruler); d = Math.round(5 + skill(env, "dip") * 0.5 + rng.next() * 4); if (c.kingdom != null) remK(c.kingdom, k.id, 8, "A courteous embassy", 24); text = `${cname(env.id)} carries the suit to ${kname(c.kingdom)}.`; }
  if (rng.chance(0.08) && act !== "letters") { d = -Math.round(d / 2); text = `${c.name} is unmoved; something was said that should not have been.`; }
  cs.gain += d;
  cs.log.push(text);
  if (cs.log.length > 8) cs.log.shift();
  emit("realm");
  return { d, text };
}

/* ---- the negotiation ---- */
export const DOWRIES = [-200, 0, 150, 400];
/* what the other side thinks of the match and its terms (their family), with reasons */
export function familyView(k, suitor, c, terms) {
  const why = [];
  let s = 0, need = 10;
  const foreign = c.kingdom !== k.id;
  if (foreign) {
    const e = evalMarriage(k.id, c.kingdom, suitor.id, c.id);
    s += e.score; need = e.need;
    for (const [t, v] of e.reasons || []) why.push([t, v]);
  } else {
    // a noble family of your own realm: the head of the family's view of the crown, and the honour of the match
    const head = CH(c.father) && CH(c.father).alive ? CH(c.father) : c;
    const op = opinion(head.id, k.ruler);
    s += op + 15; why.push([`${head.id === c.id ? "Their" : "Their family's"} regard for your house`, op], ["The honour of a royal match", 15]);
  }
  if (terms.court === "theirs") { s += 15; why.push(["The couple keeps their court", 15]); }
  const dowry = terms.dowry || 0;
  if (dowry) { const v = Math.round(dowry / 20); s += v; why.push([dowry > 0 ? "Your dowry" : "Dowry you ask of them", v]); }
  if (terms.alliance && foreign) { s -= 15; why.push(["An alliance clause", -15]); }
  if (terms.trade && foreign) { s -= 5; why.push(["A trade clause", -5]); }
  return { score: Math.round(s), need, why: why.filter((w) => w[1]), yes: s >= need };
}
/* what your own lords think of the match */
export function lordsView(k, suitor, c) {
  const foreign = c.kingdom !== k.id;
  const ck = c.kingdom != null ? K(c.kingdom) : null;
  const royal = ck && (ck.ruler === c.id || (CH(ck.ruler) && c.dynasty === CH(ck.ruler).dynasty));
  if (foreign && royal) return { v: 8, text: "The lords are proud of a royal match" };
  if (foreign) return { v: 2, text: "The lords think it a fair match" };
  if (holdings(c.id) || G.s.settlements.some((st) => st.owner === k.id && st.holder != null && CH(st.holder)?.children.includes(c.id))) return { v: 0, text: "One noble house rises; the others are jealous", house: true };
  return { v: -6, text: "The lords mutter that the match is beneath the house" };
}
export function proposalError(k, suitor, c, terms) {
  if (!singleAdult(suitor) || !singleAdult(c)) return "No longer free to marry";
  if (suitor.female === c.female) return "Choose a bride and a groom";
  if (interest(k, suitor, c) < 50) return `${c.name} is not yet willing (interest ${interest(k, suitor, c)} of 50): pay court first`;
  if ((terms.dowry || 0) > 0 && k.gold < terms.dowry) return `The dowry needs ${terms.dowry} gold`;
  if (terms.court === "theirs" && suitor.id === k.ruler) return "The ruler cannot leave the court";
  const cs = courtship(k, suitor.id, c.id);
  if (cs && cs.refused != null && G.s.day - cs.refused < 90) return "They refused recently: give it a season";
  return null;
}
export function propose(k, sid, cid, terms) {
  const suitor = CH(sid), c = CH(cid);
  const e = proposalError(k, suitor, c, terms);
  if (e) return { err: e };
  const fv = familyView(k, suitor, c, terms);
  const key = sid + ":" + cid, cs = courtOf(k)[key] = courtOf(k)[key] || { gain: 0, last: {}, day0: G.s.day, log: [] };
  if (!fv.yes) {
    cs.refused = G.s.day; cs.gain -= 10;
    if (c.kingdom !== k.id) remK(c.kingdom, k.id, -3, "Pressed an unwelcome match", 12);
    return { ok: false, fv };
  }
  // the dowry changes hands; the couple keeps the agreed court
  const theirK = c.kingdom != null ? K(c.kingdom) : null, dowry = terms.dowry || 0;
  if (dowry > 0) { k.gold -= dowry; if (theirK) theirK.gold += dowry; }
  else if (dowry < 0 && theirK) { const p = Math.min(-dowry, Math.max(0, Math.round(theirK.gold))); theirK.gold -= p; k.gold += p; }
  const ourCourt = k.id;
  arrangeMarriage(sid, cid);
  if (terms.court === "theirs" && theirK) { suitor.kingdom = theirK.id; c.kingdom = theirK.id; }
  else { suitor.kingdom = ourCourt; c.kingdom = ourCourt; }
  if (theirK && theirK.id !== k.id) {
    if (terms.alliance && !k.allies.includes(theirK.id)) makeAlliance(k.id, theirK.id);
    if (terms.trade && !k.trades.includes(theirK.id)) makeTrade(k.id, theirK.id);
  }
  // the lords' reaction
  const lv = lordsView(k, suitor, c);
  for (const n of courtiers(k.id)) {
    if (n.id === k.ruler || n.id === sid || n.id === cid) continue;
    if (lv.house && (n.children.includes(cid) || n.id === c.father || n.id === c.mother)) remember(n.id, k.ruler, 30, "Our houses are joined", 120);
    else if (lv.v) remember(n.id, k.ruler, lv.v, lv.v > 0 ? "A proud match" : "A match beneath the house", 36);
    else if (lv.house && holdings(n.id)) remember(n.id, k.ruler, -4, "Favoured a rival house", 24);
  }
  delete courtOf(k)[key];
  if (terms.alliance || terms.trade) chron(`The marriage of ${cname(sid)} and ${cname(cid)} binds ${k.name} and ${theirK ? theirK.name : k.name}${terms.alliance ? " in alliance" : ""}${terms.trade ? (terms.alliance ? " and trade" : " in trade") : ""}.`, "diplo", [k.id, theirK ? theirK.id : k.id]);
  return { ok: true, fv };
}

/* ---- heirs ---- */
export function designateError(k, cid) {
  const c = CH(cid);
  if (!c || !c.alive) return "Nobody";
  if (k.laws.succession === "elective") return "Under elective succession the lords choose";
  if (k.designated === cid) return "Already your designated heir";
  if (!heirs(k.id).includes(c)) return "Not in the line of succession";
  if (k.authority < 25) return "Needs 25 authority";
  return null;
}
export function designate(k, cid) {
  const e = designateError(k, cid);
  if (e) return e;
  const H = heirs(k.id), before = H[0];
  k.authority -= 25;
  k.designated = cid;
  // the one passed over remembers it, and may press their claim when the time comes
  if (before && before.id !== cid) { before.passedOver = k.id; remember(before.id, k.ruler, -35, "Passed over for the succession", 240); remember(before.id, cid, -25, "Took my place in the succession", 240); }
  chron(`${cname(k.ruler)} names ${cname(cid)} heir to ${k.name}.`, "family", [k.id]);
  emit("realm");
  return null;
}

/* ---- education ---- */
export const EDUCATION = {
  arms: { name: "Arms and horsemanship", skills: ["mar", "prw"], trait: "brave" },
  letters: { name: "Letters and law", skills: ["lea", "dip"], trait: "scholar" },
  ledger: { name: "The counting-house", skills: ["ste", "ste"], trait: "administrator" },
  intrigue: { name: "Whispers and secrets", skills: ["int", "dip"], trait: "schemer" },
  faith: { name: "The cloister", skills: ["lea", "ste"], trait: "zealous" },
};
export const canEducate = (c) => c && c.alive && ageOf(c) >= 6 && ageOf(c) < 16;
export function setEducation(cid, focus) {
  const c = CH(cid);
  if (!canEducate(c) || !EDUCATION[focus]) return "Only children aged 6 to 15 can be schooled";
  c.edu = focus;
  emit("realm");
  return null;
}
/* each month, a schooled child learns, and on coming of age may take on the character of their training */
export function monthlyDynasty() {
  const rng = G.rng;
  for (const c of G.s.chars) {
    if (!c || !c.alive || !c.edu) continue;
    const E = EDUCATION[c.edu];
    if (!E) continue;
    const age = ageOf(c);
    if (age < 16) { if (rng.chance(0.12)) { const sk = rng.pick(E.skills); c.skills[sk] = Math.min(20, (c.skills[sk] || 0) + 1); } }
    else {
      if (!c.traits.includes(E.trait) && rng.chance(0.4) && c.traits.length < 4) c.traits.push(E.trait);
      if (c.kingdom != null && isPlayer(c.kingdom)) chron(`${cname(c.id)} finishes ${c.female ? "her" : "his"} education in ${E.name.toLowerCase()}.`, "family", [c.kingdom]);
      c.eduDone = c.edu; c.edu = null;
    }
  }
  for (const k of G.s.kingdoms) if (k.designated != null && (!CH(k.designated) || !CH(k.designated).alive)) k.designated = null;
}
