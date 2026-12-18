/* Sovereign · sim/laws.js
   Laws are made, not decreed. The ruler tables a bill; the great lords and councillors each take
   a view of it from their own interests (their privileges, their wealth, their faith and temper,
   their homeland, and what they think of the ruler); the bill is debated for a season while the
   crown works on the undecided with argument, favours or pressure; then the council votes, each
   voice weighed by the lord's power. Passed or failed, every bill goes into the realm's record of
   legislation. Other realms legislate the same way, out of sight. */
import { LAWS } from "../data/defs.js";
import { G, CH, isPlayer, chron, notify, emit, cname } from "./state.js";
import { skill, opinion, remember, courtiers } from "./chars.js";
import { lawChangeError } from "./realm.js";

export const DEBATE_DAYS = 15;

/* how each option sits with a lord: priv is what it does to the lords' privileges (they like more),
   traits are how particular tempers feel about it */
const VIEWS = {
  succession: { primogeniture: {}, seniority: { priv: 3 }, elective: { priv: 15, traits: { ambitious: 8 } } },
  authority: { low: { priv: 22, traits: { ambitious: 6 } }, medium: {}, high: { priv: -30, traits: { just: 4, ambitious: -10, paranoid: -4 } } },
  conscription: { volunteer: { priv: -4, traits: { kind: 8, brave: -6, generous: 3 } }, levy: {}, mass: { priv: -6, traits: { brave: 8, cruel: 5, kind: -10, strategist: 4 } } },
  serfdom: { serfs: { priv: 14, rich: 6, traits: { cruel: 6, greedy: 6, kind: -10, just: -4 } }, tenants: {}, free: { priv: -14, rich: -8, traits: { kind: 10, just: 6, generous: 4, greedy: -10 } } },
  trade: { free: { traits: { greedy: -4, generous: 4, scholar: 3 } }, tolls: {}, protection: { rich: 4, traits: { greedy: 8, generous: -4 } } },
  faith: { tolerant: { traits: { zealous: -20, cynical: 10, kind: 4, scholar: 4 } }, orthodox: { traits: { zealous: 5, cynical: -3 } }, zealotry: { traits: { zealous: 18, cynical: -16, cruel: 4, kind: -6 } } },
  justice: { manorial: { priv: 15, traits: { arbitrary: 6, just: -8 } }, mixed: {}, royal: { priv: -15, traits: { just: 10, arbitrary: -8, honest: 3 } } },
  service: { service: { traits: { brave: 4 } }, scutage: { priv: 6, traits: { lazy: 6, brave: -6, greedy: -3 } }, militia: { priv: -8, traits: { paranoid: -6, brave: 3, kind: 2 } } },
};
const view = (cat, opt) => (VIEWS[cat] && VIEWS[cat][opt]) || {};
export const current = (k, cat) => k.laws[cat] ?? LAWS[cat].def ?? Object.keys(LAWS[cat].opts)[0];

/* old saves: give every realm the laws added since */
export function ensureLaws(k) {
  for (const cat in LAWS) if (k.laws[cat] == null && LAWS[cat].def) k.laws[cat] = LAWS[cat].def;
  k.lawHistory = k.lawHistory || [];
}

const holdings = (cid) => G.s.settlements.filter((st) => st.holder === cid).length;

/* who sits in judgement: the great lords and the council, or in a small realm its leading courtiers */
export function voters(k) {
  const ids = new Set();
  for (const st of G.s.settlements) if (st.owner === k.id && st.holder != null) ids.add(st.holder);
  for (const s in k.council) if (k.council[s] != null) ids.add(k.council[s]);
  ids.delete(k.ruler);
  let list = [...ids].map(CH).filter((c) => c && c.alive && !c.captive);
  if (list.length < 4) {
    const more = courtiers(k.id).filter((c) => c.id !== k.ruler && !ids.has(c.id)).sort((a, b) => (b.renown || 0) - (a.renown || 0));
    list = list.concat(more.slice(0, 4 - list.length));
  }
  return list.slice(0, 12);
}
export function influence(k, c) {
  const h = holdings(c.id), seat = Object.values(k.council).includes(c.id);
  return Math.round((1 + h * 1.5 + (seat ? 1.5 : 0) + Math.min(2, (c.renown || 0) / 150)) * 10) / 10;
}
/* the crown's own weight in the vote grows with its authority */
export const crownWeight = (k) => Math.round(Math.max(0, k.authority) / 25 * 10) / 10;

/* a lord's view of a change, with the reasons for it */
export function stanceOf(k, c, cat, opt, sway = 0) {
  const from = view(cat, current(k, cat)), to = view(cat, opt);
  const why = [];
  const h = holdings(c.id);
  const dPriv = (to.priv || 0) - (from.priv || 0);
  if (dPriv) { const v = dPriv * (0.6 + h * 0.25); why.push([dPriv > 0 ? "Strengthens the lords' privileges" : "Takes from the lords' privileges", v]); }
  const dRich = (to.rich || 0) - (from.rich || 0);
  if (dRich && h) why.push([dRich > 0 ? "Good for a landed purse" : "Costly for a landed lord", dRich * Math.min(3, h)]);
  for (const t of c.traits) {
    const d = ((to.traits || {})[t] || 0) - ((from.traits || {})[t] || 0);
    if (d) why.push([`${t[0].toUpperCase() + t.slice(1)} by nature`, d]);
  }
  const ruler = CH(k.ruler);
  if (ruler && c.culture !== ruler.culture && dPriv < 0) why.push(["Defends the customs of their own people", -6]);
  if (c.traits.includes("content")) for (const w of why) w[1] *= 0.6;
  const op = opinion(c.id, k.ruler);
  if (Math.abs(op) >= 5) why.push([op > 0 ? "Thinks well of the ruler" : "Mistrusts the ruler", op * 0.35]);
  if (Object.values(k.council).includes(c.id)) why.push(["Sits on the council", 6]);
  if (sway) why.push(["Won over in the debate", sway]);
  const score = Math.round(why.reduce((a, w) => a + w[1], 0));
  for (const w of why) w[1] = Math.round(w[1]);
  return { score, why: why.filter((w) => w[1]), side: score >= 8 ? "for" : score <= -8 ? "against" : "undecided" };
}

export function billError(k, cat, opt) {
  if (k.bill) return "A bill is already before the council";
  if (current(k, cat) === opt) return "Already in force";
  return lawChangeError(k, cat, opt);
}
/* table a bill: the crown spends a little authority to put it before the lords */
export function propose(k, cat, opt) {
  ensureLaws(k);
  const e = billError(k, cat, opt);
  if (e) return e;
  k.authority = Math.max(0, k.authority - 5);
  const hist = (k.lawHistory || []).filter((x) => x.cat === cat && x.result === "passed");
  const prev = hist.length ? hist[hist.length - 1].from : null;
  k.bill = { cat, opt, from: current(k, cat), day0: G.s.day, sway: {}, acts: {}, log: [], kind: prev === opt ? "repeal" : hist.length ? "amend" : "new" };
  k.bill.log.push(`Day 1: the bill is read before the council.`);
  if (isPlayer(k.id)) emit("realm");
  return null;
}
export function withdraw(k) {
  const b = k.bill;
  if (!b) return;
  record(k, b, "withdrawn", [], []);
  k.bill = null;
  emit("realm");
}

/* working the council */
export const ACTS = {
  persuade: { name: "Persuade", desc: "Argue the case in private. Depends on the ruler's diplomacy." },
  favour: { name: "Grant favours", desc: "Gifts and promises. Costs gold; the greedy like it, the honest don't." },
  pressure: { name: "Pressure", desc: "Remind them who wears the crown. Costs authority, and is remembered." },
};
export const favourCost = (c) => 40 + holdings(c.id) * 50;
export function actError(k, c, act) {
  const b = k.bill;
  if (!b) return "No bill before the council";
  if ((b.acts[c.id] || []).includes(act)) return "Already tried";
  if (act === "favour" && k.gold < favourCost(c)) return `Needs ${favourCost(c)} gold`;
  if (act === "pressure" && k.authority < 8) return "Needs 8 authority";
  return null;
}
export function lobby(k, cid, act) {
  const c = CH(cid), b = k.bill;
  const e = c ? actError(k, c, act) : "Nobody";
  if (e) return { err: e };
  (b.acts[cid] = b.acts[cid] || []).push(act);
  const ruler = CH(k.ruler), rng = G.rng;
  let d, text;
  if (act === "persuade") {
    const op = opinion(cid, k.ruler);
    if (op < -30 && rng.chance(0.5)) { d = -5; text = `${c.name} hears you out coldly and digs in.`; }
    else { d = Math.round(4 + skill(ruler, "dip") * 0.8 + rng.next() * 6); text = `${c.name} is moved by your argument.`; }
  } else if (act === "favour") {
    k.gold -= favourCost(c);
    d = 18 * (c.traits.includes("greedy") ? 1.5 : 1) * (c.traits.includes("honest") ? 0.5 : 1);
    if (c.traits.includes("honest")) { remember(cid, k.ruler, -6, "Tried to buy my vote", 24); text = `${c.name} takes your gift, but frowns at the giving.`; }
    else { remember(cid, k.ruler, 5, "Generous gifts", 24); text = `${c.name} accepts your generosity.`; }
  } else {
    k.authority -= 4;
    d = 12 * (c.traits.includes("brave") || c.traits.includes("wrathful") ? 0.5 : 1) * (c.traits.includes("craven") ? 1.5 : 1);
    remember(cid, k.ruler, -15, "Pressured me in council", 48);
    text = `${c.name} bows to the crown's will, resentfully.`;
  }
  d = Math.round(d);
  b.sway[cid] = (b.sway[cid] || 0) + d;
  b.log.push(`Day ${G.s.day - b.day0 + 1}: ${text}`);
  return { d, text };
}

/* the count: each lord's voice weighed by his power, the crown's by its authority */
export function tally(k, b = k.bill) {
  const rows = voters(k).map((c) => ({ c, w: influence(k, c), ...stanceOf(k, c, b.cat, b.opt, b.sway[c.id] || 0) }));
  const crown = crownWeight(k);
  const forW = crown + rows.filter((r) => r.side === "for").reduce((a, r) => a + r.w, 0);
  const againstW = rows.filter((r) => r.side === "against").reduce((a, r) => a + r.w, 0);
  return { rows, crown, forW: Math.round(forW * 10) / 10, againstW: Math.round(againstW * 10) / 10, undecidedW: Math.round(rows.filter((r) => r.side === "undecided").reduce((a, r) => a + r.w, 0) * 10) / 10 };
}
export const voteError = (k) => (!k.bill ? "No bill" : G.s.day - k.bill.day0 < DEBATE_DAYS ? `The debate runs ${DEBATE_DAYS - (G.s.day - k.bill.day0)} more days` : null);

/* the vote. In it, the undecided lean whichever way their hearts already lean, or abstain. */
export function callVote(k) {
  const e = voteError(k);
  if (e) return { err: e };
  const b = k.bill, t = tally(k, b);
  let forW = t.forW, againstW = t.againstW;
  for (const r of t.rows) if (r.side === "undecided") { if (r.score >= 3) forW += r.w * 0.5; else if (r.score <= -3) againstW += r.w * 0.5; }
  const pass = forW > againstW;
  const yes = t.rows.filter((r) => r.side === "for" || (r.side === "undecided" && r.score >= 3)).map((r) => r.c.id);
  const no = t.rows.filter((r) => r.side === "against" || (r.side === "undecided" && r.score <= -3)).map((r) => r.c.id);
  const L = LAWS[b.cat], O = L.opts[b.opt];
  k.bill = null;
  if (pass) {
    k.laws[b.cat] = b.opt;
    k.authority = Math.max(0, k.authority - 10);
    (k.lawCooldown = k.lawCooldown || {})[b.cat] = G.s.day + 360;
    for (const id of no) remember(id, k.ruler, -6, `Passed ${O.name} over my objection`, 36);
    for (const id of yes) remember(id, k.ruler, 3, "Heeded my counsel", 24);
    record(k, b, "passed", yes, no);
    chron(`${k.name} ${b.kind === "repeal" ? "repeals its law and restores" : "enacts"} ${L.name}: ${O.name} (${Math.round(forW)} to ${Math.round(againstW)}).`, "realm", [k.id]);
  } else {
    k.authority = Math.max(0, k.authority - 5);
    (k.lawCooldown = k.lawCooldown || {})[b.cat] = G.s.day + 180;
    record(k, b, "rejected", yes, no);
    chron(`The lords of ${k.name} reject ${L.name}: ${O.name} (${Math.round(forW)} to ${Math.round(againstW)}).`, "realm", [k.id]);
  }
  emit("realm");
  return { pass, forW: Math.round(forW * 10) / 10, againstW: Math.round(againstW * 10) / 10, yes, no };
}

function record(k, b, result, yes, no) {
  const L = LAWS[b.cat];
  (k.lawHistory = k.lawHistory || []).push({ cat: b.cat, opt: b.opt, from: b.from, day0: b.day0, day: G.s.day, result, kind: b.kind, yes: yes.slice(0, 12), no: no.slice(0, 12), effects: L.opts[b.opt].desc });
  if (k.lawHistory.length > 40) k.lawHistory.shift();
}

/* other realms: now and then a ruler brings a bill that suits them, and the lords decide at once */
export function rulerWants(k, cat) {
  const r = CH(k.ruler);
  if (!r) return null;
  let best = null, bestV = 6;
  for (const opt of Object.keys(LAWS[cat].opts)) {
    if (opt === current(k, cat) || lawChangeError(k, cat, opt)) continue;
    const from = view(cat, current(k, cat)), to = view(cat, opt);
    let v = -((to.priv || 0) - (from.priv || 0)) * 0.5; // a crown likes its lords weaker
    for (const t of r.traits) v += ((to.traits || {})[t] || 0) - ((from.traits || {})[t] || 0);
    v += G.rng.next() * 4;
    if (v > bestV) { bestV = v; best = opt; }
  }
  return best;
}
export function monthlyLaws() {
  for (const k of G.s.kingdoms) {
    if (!k.alive || k.ruler == null || k.pirate) continue;
    ensureLaws(k);
    if (isPlayer(k.id)) {
      if (k.bill && G.s.day - k.bill.day0 === DEBATE_DAYS + 60) notify("The council grows tired of waiting: call the vote on your bill, or withdraw it.", "realm");
      // the debate: now and then a lord speaks for or against, and the undecided listen
      if (k.bill && G.rng.chance(0.6)) {
        const t = tally(k), sp = t.rows.filter((r) => r.side !== "undecided");
        if (sp.length) {
          const r = G.rng.pick(sp);
          k.bill.log.push(`Day ${G.s.day - k.bill.day0 + 1}: ${cname(r.c.id)} speaks ${r.side === "for" ? "for" : "against"} the bill: "${r.why.length ? r.why.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0][0] : "It is right"}."`);
          for (const u of t.rows) if (u.side === "undecided" && u.c.id !== r.c.id && G.rng.chance(0.4)) k.bill.sway[u.c.id] = (k.bill.sway[u.c.id] || 0) + (r.side === "for" ? 2 : -2) * (r.w > 2 ? 2 : 1);
        }
      }
      continue;
    }
    if (k.authority < 25 || !G.rng.chance(0.015)) continue;
    const cats = Object.keys(LAWS).filter((c) => c !== "succession" || !k.minor);
    const cat = G.rng.pick(cats), opt = rulerWants(k, cat);
    if (!opt || propose(k, cat, opt)) continue;
    k.bill.day0 -= DEBATE_DAYS;
    callVote(k);
  }
}
