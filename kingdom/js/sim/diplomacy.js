/* Sovereign · sim/diplomacy.js
   Relations between realms (with remembered deeds that fade), treaties (alliance, trade agreement,
   non-aggression pact, royal marriage, tribute, vassalage), wars with goals and allies, aggressive
   expansion and coalitions, truces, and peace terms priced in war score. AI answers come with the
   reasons, so the player can see why a ruler says no. */
import { deed } from "./bynames.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, ctrl, atWar, warBetween, chron, notify, isPlayer, kname, cname, living, ownedBy, heldBy, ageOf, emit } from "./state.js";
import { LAWS } from "../data/defs.js";
import { opinion, remember, marry, skill } from "./chars.js";
import { councilSkill, income, expense, lawVal } from "./economy.js";
import { power, armySize } from "./military.js";
import { fleetPower } from "./naval.js";
import { transfer } from "./siege.js";
import { newId } from "./newgame.js";
import { ethosRelation, ethosReasons } from "./identity.js";

export function remK(a, b, v, why, months = 24) {
  if (a === b) return;
  const k = K(a);
  (k.mem[b] = k.mem[b] || []).push({ v, v0: v, why, left: months, full: months });
  if (k.mem[b].length > 12) k.mem[b].splice(1, 1);
}
export function relation(a, b) {
  if (a === b) return 100;
  const A = K(a), Bk = K(b);
  if (!A || !Bk) return 0;
  if (A.pirate || Bk.pirate) return -100;
  let v = 0;
  for (const m of A.mem[b] || []) v += m.v;
  if (A.culture === Bk.culture) v += 8;
  if (A.allies.includes(b)) v += 30;
  if (A.trades.includes(b)) v += 10;
  if (A.naps.includes(b)) v += 10;
  if (Bk.overlord === a || A.overlord === b) v += 20;
  if (atWar(a, b)) v -= 60;
  if (borders(a, b)) v -= 6;
  v -= Bk.infamy * 0.5;
  v += lawVal(Bk, "foreignOpinion");
  v += councilSkill(Bk, "chancellor") * 0.6;
  if (A.ruler != null && Bk.ruler != null) v += opinion(A.ruler, Bk.ruler) * 0.25;
  if (marriageTie(a, b)) v += 15;
  v += ethosRelation(a, b);
  return clamp(Math.round(v), -100, 100);
}
export function relationReasons(a, b) {
  const A = K(a), Bk = K(b), out = [];
  for (const m of A.mem[b] || []) if (Math.round(m.v)) out.push([m.why, Math.round(m.v)]);
  if (A.culture === Bk.culture) out.push(["Same culture", 8]);
  if (A.allies.includes(b)) out.push(["Allies", 30]);
  if (A.trades.includes(b)) out.push(["Trade agreement", 10]);
  if (A.naps.includes(b)) out.push(["Non-aggression pact", 10]);
  if (atWar(a, b)) out.push(["At war", -60]);
  if (borders(a, b)) out.push(["Border tension", -6]);
  if (Bk.infamy > 2) out.push(["Their aggressive expansion", -Math.round(Bk.infamy * 0.5)]);
  const fo = lawVal(Bk, "foreignOpinion"); if (fo) out.push(["Their trade law", fo]);
  const ch = Math.round(councilSkill(Bk, "chancellor") * 0.6); if (ch) out.push(["Their chancellor", ch]);
  if (A.ruler != null && Bk.ruler != null) { const o = Math.round(opinion(A.ruler, Bk.ruler) * 0.25); if (o) out.push(["Rulers' personal opinion", o]); }
  if (marriageTie(a, b)) out.push(["Royal marriage", 15]);
  out.push(...ethosReasons(a, b));
  return out;
}
export function borders(a, b) {
  for (const st of G.s.settlements) if (ctrl(st) === a) for (const n of st.neighbors) if (ctrl(ST(n)) === b) return true;
  return false;
}
function marriageTie(a, b) {
  const A = K(a), Bk = K(b);
  const ra = CH(A.ruler), rb = CH(Bk.ruler);
  if (!ra || !rb) return false;
  const fam = (r) => [r.id, r.spouse, ...r.children].filter((x) => x != null);
  const fa = fam(ra), fb = new Set(fam(rb));
  return fa.some((id) => { const c = CH(id); return c && c.spouse != null && fb.has(c.spouse); });
}

/* Military strength, as seen by an AI weighing a decision. */
export function strength(kid) {
  let p = 0;
  for (const a of G.s.armies) if (a.kingdom === kid) p += power(a.units) * a.morale;
  for (const st of G.s.settlements) if (ctrl(st) === kid) p += power(st.garrison) * 0.5;
  for (const f of G.s.fleets) if (f.kingdom === kid) p += fleetPower(f, false) * 8;
  const k = K(kid);
  for (const v of k.vassals || []) if (K(v).alive) p += strengthShallow(v) * 0.5;
  return p;
}
function strengthShallow(kid) { let p = 0; for (const a of G.s.armies) if (a.kingdom === kid) p += power(a.units); return p; }
export function sideStrength(list) { return list.reduce((a, k) => a + strength(k), 0); }

/* ---------------- Proposals (answers carry reasons) ---------------- */
function answer(score, reasons, need = 0) { return { yes: score >= need, score: Math.round(score), need, reasons }; }

export function evalAlliance(from, to) {
  const r = relation(to, from), R = [["Relations", r]];
  let s = r - 30; R.push(["They want a close friend", -30]);
  const ratio = strength(from) / Math.max(1, strength(to));
  const pw = clamp(Math.round((ratio - 1) * 15), -20, 25); R.push(["Your strength", pw]); s += pw;
  const common = enemiesCommon(from, to); if (common) { R.push(["Common enemies", 25]); s += 25; }
  if (G.s.wars.some((w) => w.attackers.includes(from) || w.defenders.includes(from))) { R.push(["You are at war", -20]); s -= 20; }
  if (K(to).allies.length >= 3) { R.push(["They have enough allies", -25]); s -= 25; }
  if (marriageTie(from, to)) { R.push(["Royal marriage", 20]); s += 20; }
  if (K(from).minor && !K(to).minor) { R.push(["You are only a minor lord", -15]); s -= 15; }
  return answer(s, R);
}
function enemiesCommon(a, b) {
  for (const w of G.s.wars) { const ea = w.attackers.includes(a) ? w.defenders : w.defenders.includes(a) ? w.attackers : null; if (!ea) continue; if (relation(b, ea[0]) < -20) return true; }
  return false;
}
export function evalTrade(from, to) {
  const r = relation(to, from), R = [["Relations", r]];
  let s = r + 15; R.push(["Merchants like it", 15]);
  if (K(to).laws.trade === "protection") { R.push(["Their protectionism", -20]); s -= 20; }
  if (K(from).laws.trade === "free") { R.push(["Your free trade", 10]); s += 10; }
  return answer(s, R);
}
export function evalNap(from, to) {
  const r = relation(to, from), R = [["Relations", r]];
  let s = r + 10; R.push(["Peace is welcome", 10]);
  const ai = K(to).ai; if (ai.agg > 0.7) { R.push(["They are ambitious", -20]); s -= 20; }
  return answer(s, R);
}
export function evalVassalize(from, to) {
  const r = relation(to, from), R = [["Relations", Math.round(r * 0.5)]];
  let s = r * 0.5 - 40; R.push(["They value independence", -40]);
  const ratio = strength(from) / Math.max(1, strength(to));
  const pw = clamp(Math.round((ratio - 2) * 12), -40, 50); R.push(["Your power over them", pw]); s += pw;
  if (K(to).minor) { R.push(["A small realm needs protection", 20]); s += 20; }
  if (atWar(from, to)) { R.push(["At war", -50]); s -= 50; }
  if (!K(to).minor) { R.push(["They are a crowned realm", -30]); s -= 30; }
  return answer(s, R);
}
export function evalTribute(from, to) {
  const ratio = strength(from) / Math.max(1, strength(to));
  const R = [["Your power over them", Math.round((ratio - 2.2) * 20)]];
  let s = (ratio - 2.2) * 20;
  const r = relation(to, from); R.push(["Relations", Math.round(r * 0.3)]); s += r * 0.3;
  if (CH(K(to).ruler)?.traits.includes("brave")) { R.push(["Their brave ruler", -15]); s -= 15; }
  if (CH(K(to).ruler)?.traits.includes("craven")) { R.push(["Their craven ruler", 15]); s += 15; }
  return answer(s, R);
}
export function evalMarriage(from, to, a, b) {
  const r = relation(to, from), R = [["Relations", r]];
  let s = r + 10;
  const A = CH(a), Bc = CH(b);
  const rank = (k) => ({ count: 0, duke: 1, king: 2, emperor: 3 })[K(k).rank] || 0;
  const d = rank(from) - rank(to);
  R.push(["Rank of your house", d * 12]); s += d * 12;
  if (Bc && K(to).ruler === b) { R.push(["A ruler marries rarely", -15]); s -= 15; }
  if (A && (A.renown || 0) > 100) { R.push(["Your renown", 10]); s += 10; }
  return answer(s, R, 10);
}

/* ---------------- Acts ---------------- */
export function makeAlliance(a, b) {
  if (!K(a).allies.includes(b)) K(a).allies.push(b);
  if (!K(b).allies.includes(a)) K(b).allies.push(a);
  chron(`${kname(a)} and ${kname(b)} swear an alliance.`, "diplo", [a, b]);
  emit("diplo");
}
export function breakAlliance(a, b, betray = false) {
  K(a).allies = K(a).allies.filter((x) => x !== b); K(b).allies = K(b).allies.filter((x) => x !== a);
  remK(b, a, betray ? -50 : -15, betray ? "Betrayed our alliance" : "Ended our alliance", 60);
  chron(`${kname(a)} ends its alliance with ${kname(b)}.`, "diplo", [a, b]);
  emit("diplo");
}
export function makeTrade(a, b) { if (!K(a).trades.includes(b)) K(a).trades.push(b); if (!K(b).trades.includes(a)) K(b).trades.push(a); chron(`${kname(a)} and ${kname(b)} sign a trade agreement.`, "diplo", [a, b]); }
export function makeNap(a, b) { if (!K(a).naps.includes(b)) K(a).naps.push(b); if (!K(b).naps.includes(a)) K(b).naps.push(a); chron(`${kname(a)} and ${kname(b)} sign a pact of non-aggression.`, "diplo", [a, b]); }
export function sendGift(a, b, gold) {
  const A = K(a);
  if (A.gold < gold) return "Not enough gold";
  expense(A, "Gifts", gold); income(K(b), "Gifts", gold);
  remK(b, a, Math.min(40, gold / 25), "Generous gift", 24);
  return null;
}
export function makeVassal(lord, v) {
  const V = K(v);
  if (V.overlord != null) K(V.overlord).vassals = (K(V.overlord).vassals || []).filter((x) => x !== v);
  V.overlord = lord;
  (K(lord).vassals = K(lord).vassals || []).push(v);
  // a vassal shares its liege's wars and alliances
  V.allies.filter((x) => x !== lord).forEach((x) => breakAlliance(v, x));
  chron(`${kname(v)} bends the knee and becomes a vassal of ${kname(lord)}.`, "diplo", [lord, v]);
  emit("diplo");
}
export function releaseVassal(lord, v) {
  K(lord).vassals = (K(lord).vassals || []).filter((x) => x !== v);
  K(v).overlord = null;
  chron(`${kname(v)} is free of ${kname(lord)}.`, "diplo", [lord, v]);
}
export function demandTribute(from, to, monthly, years = 5) {
  (K(to).tributes = K(to).tributes || []).push({ to: from, amt: monthly, until: G.s.day + years * 360 });
  remK(to, from, -25, "Extorted tribute", 60);
  chron(`${kname(to)} agrees to pay ${kname(from)} a tribute of ${monthly} gold a month.`, "diplo", [from, to]);
}
export function arrangeMarriage(a, b) {
  const A = CH(a), Bc = CH(b);
  marry(a, b);
  if (A.kingdom != null && Bc.kingdom != null) { remK(A.kingdom, Bc.kingdom, 25, "Royal marriage", 120); remK(Bc.kingdom, A.kingdom, 25, "Royal marriage", 120); }
}
/* Marriageable people: unmarried adults of a court. */
export function eligible(kid) {
  return G.s.chars.filter((c) => c.alive && c.kingdom === kid && c.spouse == null && c.role !== "child" && ageOf(c) >= 16 && ageOf(c) <= 50 && !c.captive);
}

/* ---------------- War ---------------- */
export const GOALS = {
  conquest: "Conquer {target}",
  subjugate: "Make {kingdom} a vassal",
  independence: "Win independence from {kingdom}",
  throne: "Seize the throne of {kingdom}",
  humble: "Humble {kingdom} (coalition)",
  rebellion: "Rebellion against {kingdom}",
  tribute: "Force tribute from {kingdom}",
};
export function goalText(w) {
  const g = w.goal;
  return GOALS[g.type].replace("{target}", g.sid != null ? ST(g.sid).name : "").replace("{kingdom}", kname(w.defenders[0] === g.kid ? g.kid : (g.kid != null ? g.kid : w.defenders[0])));
}
export function warError(a, b, goal) {
  const A = K(a), Bk = K(b);
  if (a === b) return "That's you";
  if (atWar(a, b)) return "Already at war";
  if (A.overlord != null && goal.type !== "independence") return "As a vassal you can only fight for independence";
  if (goal.type === "independence" && A.overlord !== b) return "They are not your liege";
  if (A.allies.includes(b)) return "Break the alliance first";
  if (goal.type === "conquest" && (goal.sid == null || ctrl(ST(goal.sid)) !== b && ST(goal.sid).owner !== b)) return "Pick one of their settlements";
  return null;
}
/* Declare a war. Truce-breaking and conquest raise infamy; allies are called in. */
export function declareWar(a, b, goal, silent = false) {
  const err = warError(a, b, goal);
  if (err) return err;
  const s = G.s, A = K(a), Bk = K(b);
  const w = { id: newId(), attackers: [a], defenders: [b], goal: { ...goal, kid: b }, score: 0, start: s.day, name: "" };
  w.name = warName(a, b, goal);
  if (A.truces[b] && A.truces[b] > s.day) { A.legitimacy = Math.max(0, A.legitimacy - 20); A.infamy += 15; for (const k of living()) if (k.id !== a) remK(k.id, a, -20, "Broke a truce", 60); }
  if (A.naps.includes(b)) { A.naps = A.naps.filter((x) => x !== b); Bk.naps = Bk.naps.filter((x) => x !== a); A.infamy += 8; remK(b, a, -30, "Broke our pact", 60); }
  if (goal.type === "conquest") A.infamy += goal.sid != null && A.claims.includes(goal.sid) ? 4 : 10;
  if (goal.type === "subjugate") A.infamy += 12;
  remK(b, a, -40, "Declared war on us", 120);
  s.wars.push(w);
  A.lastWarDay = s.day; Bk.lastWarDay = s.day;
  if (!silent) chron(`${kname(a)} declares war on ${kname(b)}: ${goalText(w)}.`, "war", [a, b]);
  // vassals follow their liege
  for (const v of Bk.vassals || []) if (K(v).alive && !w.defenders.includes(v) && !w.attackers.includes(v)) w.defenders.push(v);
  for (const v of A.vassals || []) if (K(v).alive && !w.defenders.includes(v) && !w.attackers.includes(v) && v !== b) w.attackers.push(v);
  if (Bk.overlord != null && Bk.overlord !== a && !w.attackers.includes(Bk.overlord) && goal.type !== "independence") w.defenders.push(Bk.overlord);
  // allies decide
  for (const al of Bk.allies) callAlly(w, al, "defenders");
  for (const al of A.allies) if (al !== b) callAlly(w, al, "attackers");
  emit("war", w);
  return null;
}
function warName(a, b, g) {
  if (g.type === "conquest") return `War for ${ST(g.sid).name}`;
  if (g.type === "independence") return `${K(a).region} War of Independence`;
  if (g.type === "throne") return `War of the ${K(b).region} Succession`;
  if (g.type === "humble") return `Coalition War against ${K(b).region}`;
  if (g.type === "rebellion") return `${K(a).region} Rebellion`;
  return `${K(a).region}–${K(b).region} War`;
}
export function callAlly(w, al, side) {
  const k = K(al);
  if (!k.alive || w.attackers.includes(al) || w.defenders.includes(al)) return;
  const leader = side === "defenders" ? w.defenders[0] : w.attackers[0];
  const other = side === "defenders" ? w.attackers[0] : w.defenders[0];
  if (k.allies.includes(other)) return;
  if (isPlayer(al)) { G.s.allyCalls = (G.s.allyCalls || []).concat([{ war: w.id, side, from: leader }]); return; }
  const honor = k.ai.honor;
  if (G.rng.chance(0.45 + honor * 0.5) || isPlayer(leader) && relation(al, leader) > 40) {
    w[side].push(al);
    chron(`${kname(al)} honours its alliance and joins the ${w.name}.`, "war", [al, leader, other]);
  } else {
    breakAlliance(al, leader, true);
    chron(`${kname(al)} refuses the call to arms; the alliance with ${kname(leader)} is broken.`, "diplo", [al, leader]);
  }
}
export function answerAllyCall(call, yes) {
  const w = G.s.wars.find((x) => x.id === call.war);
  const kid = G.s.player.kid;
  if (!w) return;
  if (yes) { w[call.side].push(kid); remK(call.from, kid, 20, "Answered our call to arms", 60); chron(`${kname(kid)} joins the ${w.name}.`, "war", [kid]); }
  else { breakAlliance(kid, call.from, true); K(kid).legitimacy = Math.max(0, K(kid).legitimacy - 8); }
}

/* Peace terms, priced in war score. */
export function settlementValue(st) { return st.type === "city" ? 25 : st.type === "castle" ? 18 : 10; }
export function termsCost(t) {
  let c = 0;
  for (const sid of t.cede || []) c += settlementValue(ST(sid));
  if (t.gold) c += t.gold / 60;
  if (t.vassal) c += 55;
  if (t.independence) c += 45;
  if (t.throne) c += 80;
  if (t.tribute) c += 25;
  return Math.round(c);
}
/* Would side `to` accept these terms? (score from the perspective of the side giving them up) */
export function evalPeace(w, fromKid, terms) {
  const fromAtt = w.attackers.includes(fromKid);
  const myScore = fromAtt ? w.score : -w.score;
  const cost = termsCost(terms);
  const to = fromAtt ? w.defenders[0] : w.attackers[0];
  const R = [["War score", Math.round(myScore)], ["What you ask", -cost]];
  let s = myScore - cost;
  const ex = Math.round(K(to).exhaustion * 0.3); R.push(["Their war weariness", ex]); s += ex;
  const months = Math.floor((G.s.day - w.start) / 30);
  if (months < 6) { R.push(["The war is young", -10]); s -= 10; }
  const otherLand = G.s.settlements.filter((x) => ctrl(x) === to).length;
  if (!otherLand) { R.push(["They have nothing left", 50]); s += 50; }
  return answer(s, R, -5);
}
export function makePeace(w, winner, terms) {
  const s = G.s;
  const loserSide = w.attackers.includes(winner) ? w.defenders : w.attackers;
  const winSide = w.attackers.includes(winner) ? w.attackers : w.defenders;
  const loser = loserSide[0];
  deed(winner, "peace"); deed(loser, "peace");
  const cede = new Set(terms.cede || []);
  // occupied settlements: ceded ones change hands, the rest go back
  for (const st of s.settlements) {
    if (st.occ != null && (winSide.includes(st.occ) || loserSide.includes(st.occ))) {
      if (cede.has(st.id) && winSide.includes(st.occ)) transfer(st, st.occ);
      else st.occ = null;
    }
  }
  for (const sid of cede) { const st = ST(sid); if (st.owner !== winner && loserSide.includes(st.owner)) transfer(st, winner); }
  if (terms.gold) { const L = K(loser); const g = Math.min(terms.gold, Math.max(0, L.gold) + 2000); expense(L, "War reparations", g); income(K(winner), "War reparations", g); }
  if (terms.vassal) makeVassal(winner, loser);
  if (terms.independence) releaseVassal(loser, winner);
  if (terms.tribute) demandTribute(winner, loser, Math.round(Math.max(30, incomeOf(loser) * 0.2)));
  if (terms.throne) usurp(winner, loser);
  // infamy for land taken
  for (const sid of cede) K(winner).infamy += settlementValue(ST(sid)) * 0.6;
  for (const a of w.attackers) for (const d of w.defenders) { K(a).truces[d] = s.day + 5 * 360; K(d).truces[a] = s.day + 5 * 360; }
  for (const st of s.settlements) for (const sg of s.sieges.slice()) if (sg.sid === st.id && (winSide.includes(sg.kingdom) || loserSide.includes(sg.kingdom)) && (winSide.includes(ctrl(st)) || loserSide.includes(ctrl(st)))) { s.sieges.splice(s.sieges.indexOf(sg), 1); st.siege = null; }
  for (const a of s.armies) if (a.siegeId != null && !s.sieges.some((x) => x.id === a.siegeId)) { a.siegeId = null; a.task = { type: "idle" }; }
  s.wars.splice(s.wars.indexOf(w), 1);
  const desc = [cede.size ? `${[...cede].map((x) => ST(x).name).join(", ")} ceded` : "", terms.gold ? `${terms.gold} gold paid` : "", terms.vassal ? "vassalage" : "", terms.independence ? "independence" : "", terms.throne ? "a new ruler" : "", terms.tribute ? "tribute" : ""].filter(Boolean).join("; ") || "white peace";
  chron(`The ${w.name} ends. ${kname(winner)} prevails: ${desc}.`, "peace", [...w.attackers, ...w.defenders]);
  for (const k of [...w.attackers, ...w.defenders]) K(k).exhaustion = Math.max(0, K(k).exhaustion - 20);
  emit("war", null); emit("borders");
}
export function whitePeace(w) {
  const s = G.s;
  for (const st of s.settlements) if (st.occ != null && (w.attackers.includes(st.occ) || w.defenders.includes(st.occ))) st.occ = null;
  for (const a of w.attackers) for (const d of w.defenders) { K(a).truces[d] = s.day + 3 * 360; K(d).truces[a] = s.day + 3 * 360; }
  for (const sg of s.sieges.slice()) { const st = ST(sg.sid); if ([...w.attackers, ...w.defenders].includes(sg.kingdom)) { s.sieges.splice(s.sieges.indexOf(sg), 1); st.siege = null; } }
  for (const a of s.armies) if (a.siegeId != null && !s.sieges.some((x) => x.id === a.siegeId)) { a.siegeId = null; a.task = { type: "idle" }; }
  s.wars.splice(s.wars.indexOf(w), 1);
  chron(`The ${w.name} ends in a white peace. Neither side can claim victory; both bury their dead.`, "peace", [...w.attackers, ...w.defenders]);
  emit("war", null); emit("borders");
}
function incomeOf(kid) { const L = K(kid).ledger; return L.length ? Object.values(L[L.length - 1].inc).reduce((a, b) => a + b, 0) : 200; }

/* A claimant takes the throne: the winner's realm absorbs the loser's lands, name and rank. */
export function usurp(winner, loser) {
  const W1 = K(winner), L = K(loser);
  for (const st of G.s.settlements) if (st.owner === loser) { st.owner = winner; st.occ = null; }
  for (const a of G.s.armies) if (a.kingdom === loser) a.kingdom = winner;
  for (const f of G.s.fleets) if (f.kingdom === loser) f.kingdom = winner;
  for (const c of G.s.chars) if (c.kingdom === loser && c.id !== L.ruler) c.kingdom = winner;
  const old = CH(L.ruler);
  if (old) { old.kingdom = null; old.role = "exile"; }
  const oldName = L.name;
  W1.name = L.name; W1.region = L.region; W1.rank = L.rank; W1.capital = L.capital; W1.landless = false; W1.minor = L.minor;
  W1.gold += Math.max(0, L.gold);
  W1.culture = L.culture;
  kill(loser, `${oldName} passes to House ${CH(W1.ruler).dynasty}.`);
}
export function kill(kid, text) {
  const k = K(kid);
  if (!k.alive) return;
  k.alive = false;
  for (const w of G.s.wars.slice()) {
    w.attackers = w.attackers.filter((x) => x !== kid); w.defenders = w.defenders.filter((x) => x !== kid);
    if (!w.attackers.length || !w.defenders.length) G.s.wars.splice(G.s.wars.indexOf(w), 1);
  }
  for (const o of G.s.kingdoms) { o.allies = o.allies.filter((x) => x !== kid); o.trades = o.trades.filter((x) => x !== kid); o.naps = o.naps.filter((x) => x !== kid); o.vassals = (o.vassals || []).filter((x) => x !== kid); if (o.overlord === kid) o.overlord = null; }
  for (const a of G.s.armies.slice()) if (a.kingdom === kid) G.s.armies.splice(G.s.armies.indexOf(a), 1);
  for (const f of G.s.fleets.slice()) if (f.kingdom === kid) G.s.fleets.splice(G.s.fleets.indexOf(f), 1);
  chron(text || `${k.name} is no more.`, "world", [kid]);
  emit("borders");
}

/* Monthly diplomacy: memories fade, infamy decays, coalitions form. */
export function monthlyDiplomacy() {
  const s = G.s;
  for (const k of s.kingdoms) {
    if (!k.alive) continue;
    for (const o in k.mem) {
      for (const m of k.mem[o]) { if (m.full >= 9999) continue; m.left--; m.v = m.v0 * Math.max(0, m.left / m.full); }
      k.mem[o] = k.mem[o].filter((m) => m.left > 0);
    }
    k.infamy = Math.max(0, k.infamy - 0.6 - councilSkill(k, "chancellor") * 0.03);
    if (!s.wars.some((w) => w.attackers.includes(k.id) || w.defenders.includes(k.id))) k.exhaustion = Math.max(0, k.exhaustion - 3);
    else k.exhaustion = Math.min(100, k.exhaustion + 0.8);
  }
  // coalitions against the aggressive
  for (const k of s.kingdoms) {
    if (!k.alive || k.pirate || k.infamy < 45) continue;
    const members = living().filter((o) => o.id !== k.id && !o.pirate && o.overlord == null && relation(o.id, k.id) < -10 && !atWar(o.id, k.id) && !o.allies.includes(k.id) && (borders(o.id, k.id) || nearby(o.id, k.id)));
    k.coalition = members.map((m) => m.id);
    if (members.length >= 2 && k.infamy >= 60 && G.rng.chance(0.25)) {
      const ms = sideStrength(members.map((m) => m.id)), ts = strength(k.id);
      if (ms > ts * 0.9) {
        const leader = members.sort((a, b) => strength(b.id) - strength(a.id))[0];
        if (declareWar(leader.id, k.id, { type: "humble" }, true) == null) {
          const w = s.wars[s.wars.length - 1];
          for (const m of members) if (m.id !== leader.id && !w.attackers.includes(m.id)) w.attackers.push(m.id);
          chron(`A coalition of ${members.length} realms, led by ${leader.name}, rises against ${k.name}!`, "war", [k.id, ...members.map((m) => m.id)]);
          if (isPlayer(k.id)) notify(`Your aggression has united your neighbours: a coalition of ${members.length} realms declares war!`, "bad");
        }
      }
    }
  }
}
function nearby(a, b) {
  const A = heldBy(a), Bs = heldBy(b);
  for (const x of A) for (const y of Bs) if (dist(x.x, x.y, y.x, y.y) < 40) return true;
  return false;
}
export { LAWS, skill, opinion, remember, armySize, cname };
