/* War command: the short road from "that realm" to "their town is ours". The deep machinery (wars,
   campaigns, sieges, field battles) lives elsewhere; this module gathers the few acts a ruler needs at
   hand, each one a single call the map and the War Command panel can make directly:
   size up a realm, declare war on it, send an army to besiege a town or hunt an enemy host, reinforce a
   siege, treat with an army before battle, and govern, squeeze and finally annex what has been taken. */
import { G, K, ST, AR, CH, ctrl, hostile, isPlayer, kname, chron, notify, emit, atWar, warBetween } from "./state.js";
import { armySize, orderMove, avgMorale, estimate, armySpeed, addUnits, disband, addScore } from "./military.js";
import { declareWar, warError, relation, strength, settlementValue, remK } from "./diplomacy.js";
import { garrisonSize, income, expense } from "./economy.js";
import { wallLevel } from "./city.js";
import { siegeOf, transfer } from "./siege.js";
import { UNITS } from "../data/defs.js";

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const sideOf = (w, kid) => (w.attackers.includes(kid) ? 1 : -1);
export const myScore = (w, kid) => Math.round(w.score * sideOf(w, kid));

/* ---------------- sizing up a realm ---------------- */
export function realmBrief(kid, viewer) {
  const k = K(kid), towns = G.s.settlements.filter((st) => ctrl(st) === kid);
  const walls = towns.reduce((a, st) => a + wallLevel(st), 0);
  const field = G.s.armies.filter((a) => a.kingdom === kid);
  const seen = (st) => st.seen || ctrl(st) === viewer;
  return {
    k, ruler: CH(k.ruler), towns, cities: towns.filter((st) => st.type === "city").length, castles: towns.filter((st) => st.type === "castle").length,
    land: towns.length ? towns.reduce((a, st) => a + (st.pop || 0), 0) : 0,
    strength: strength(kid), ours: strength(viewer), relation: relation(kid, viewer),
    gold: Math.round(k.gold), manpower: Math.round(towns.reduce((a, st) => a + (st.manpower || 0), 0)),
    field: field.reduce((a, x) => a + armySize(x), 0), armies: field.length,
    garrisons: towns.reduce((a, st) => a + (seen(st) ? garrisonSize(st) : 0), 0),
    walls: towns.length ? walls / towns.length : 0, walled: towns.filter((st) => wallLevel(st) >= 2).length,
    allies: (k.allies || []).filter((x) => K(x) && K(x).alive), vassals: (k.vassals || []).filter((x) => K(x) && K(x).alive), overlord: k.overlord,
    atWar: atWar(kid, viewer), wars: G.s.wars.filter((w) => w.attackers.includes(kid) || w.defenders.includes(kid)).length,
  };
}

/* ---------------- declaring war in one step ---------------- */
export function quickWarError(kid, st) {
  const o = ctrl(st);
  if (o === kid) return "It is yours";
  if (K(o).pirate) return "Pirates are fought, not warred upon";
  return warError(kid, o, { type: "conquest", sid: st.id });
}
export function quickWar(kid, st) {
  const e = quickWarError(kid, st);
  if (e) return e;
  return declareWar(kid, ctrl(st), { type: "conquest", sid: st.id });
}

/* ---------------- armies at hand ---------------- */
/** the player's land armies that can be given an order now, nearest to (x, y) first */
export function freeArmies(kid, x = null, y = null) {
  const l = G.s.armies.filter((a) => a.kingdom === kid && a.fleet == null && !a.campaignId && armySize(a) > 0 && !a.band);
  if (x != null) l.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y));
  return l;
}
/** rough days for an army to reach a point (straight line, with a margin for roads that wind) */
export function daysTo(a, x, y) { return Math.max(0, Math.ceil((dist(a.x, a.y, x, y) * 1.3) / Math.max(0.3, armySpeed(a)))); }

export function besiegeError(a, st) {
  if (!a || !armySize(a)) return "Choose an army";
  if (!hostile(a.kingdom, ctrl(st))) return "You are not at war with them";
  const sg = siegeOf(st.id);
  if (sg && sg.kingdom !== a.kingdom && !K(a.kingdom).allies.includes(sg.kingdom)) return "Another realm is besieging it";
  return null;
}
/** march an army to a town and lay siege on arrival (or at once, if it is already at the walls) */
export function besiege(a, st) {
  const e = besiegeError(a, st);
  if (e) return e;
  if (dist(a.x, a.y, st.x + 0.5, st.y + 0.5) < 1.3) { if (a.siegeId == null) { a.path = null; a.task = { type: "siege", sid: st.id }; G.s.siegeRequests = G.s.siegeRequests || []; G.s.siegeRequests.push([a.id, st.id]); } return null; }
  return orderMove(a, st.x, st.y, { type: "siege", sid: st.id });
}
export function attackArmyError(a, t) {
  if (!a || !armySize(a)) return "Choose an army";
  if (!t || t.fleet != null) return "That host is at sea";
  if (!hostile(a.kingdom, t.kingdom)) return "You are not at war with them";
  return null;
}
export function attackArmy(a, t) {
  const e = attackArmyError(a, t);
  if (e) return e;
  return orderMove(a, t.x, t.y, { type: "intercept", target: t.id });
}
/** send an army to join one of our sieges, or to relieve one of our towns under siege */
export function reinforce(sg, a) {
  const st = ST(sg.sid);
  if (!a) return "No army free to send";
  if (sg.kingdom === a.kingdom) return besiege(a, st);
  // relief of our own town: march on the besiegers
  const foe = sg.armies.map(AR).filter(Boolean)[0];
  return foe ? attackArmy(a, foe) : orderMove(a, st.x, st.y, { type: "station", sid: st.id });
}

/* ---------------- before a battle ---------------- */
const pw = (l) => l.reduce((n, a) => { let v = 0; for (const u in a.units) { const U = UNITS[u]; v += a.units[u].n * (U.atk + U.def + U.chg * 0.5 + U.rng * 0.6) * (0.6 + a.units[u].xp * 0.6); } return n + v * avgMorale(a); }, 0);
/** the player's share of the strength on the field, 0..1 */
export function battleOdds(p) {
  const att = p.attackers.map(AR).filter(Boolean), def = p.defenders.map(AR).filter(Boolean);
  const mineAtt = att.some((a) => isPlayer(a.kingdom));
  const me = mineAtt ? att : def, foe = mineAtt ? def : att;
  const a = pw(me), b = pw(foe);
  return { me, foe, mineAtt, share: a / Math.max(1, a + b) };
}
export const APPROACHES = {
  frontal: { name: "Frontal assault", icon: "⚔", desc: "Line against line: no tricks, no weakness." },
  flank: { name: "Flank with the horse", icon: "🐎", desc: "Cavalry swings round the wing: a heavy first charge, if you have the riders." },
  hold: { name: "Hold the ground", icon: "🛡", desc: "Stand on the best ground and let them come: archers shoot longer and their attack is blunted." },
  skirmish: { name: "Skirmish and shoot", icon: "🏹", desc: "Bowmen lead while the foot hangs back: strong with many archers, weak in the melee." },
};
export function parleyChance(p, kind) {
  const { share, foe } = battleOdds(p);
  if (kind === "surrender") return Math.max(0, Math.min(0.85, (share - 0.6) * 2.4));
  // a bribe to withdraw: the stronger they are, the less they care for gold
  return Math.max(0.1, Math.min(0.9, 1.15 - (1 - share) - (foe.some((a) => a.title) ? 0.15 : 0)));
}
export function bribeCost(p) { const { foe } = battleOdds(p); return Math.round(60 + foe.reduce((n, a) => n + armySize(a), 0) * 0.7); }
/** treat with the enemy before the battle: demand their surrender, or pay them to withdraw. One try. */
export function parley(kind) {
  const s = G.s, p = s.pendingBattle;
  if (!p) return { ok: false, text: "There is no one to treat with." };
  if (p.parleyed) return { ok: false, text: "They will not hear another herald." };
  p.parleyed = true;
  const { me, foe } = battleOdds(p);
  const pk = me[0].kingdom, fk = foe[0].kingdom;
  const chance = parleyChance(p, kind);
  if (kind === "bribe") {
    const cost = bribeCost(p);
    if (K(pk).gold < cost) { p.parleyed = false; return { ok: false, text: `You need ${cost} gold.` }; }
    if (G.rng.next() >= chance) return { ok: false, text: `Their captains spit on your gold (chance was ${Math.round(chance * 100)}%). It comes to battle.` };
    expense(K(pk), "Bribes", cost); income(K(fk), "Bribes", cost);
    sendHome(foe); s.pendingBattle = null;
    chron(`${kname(fk)}'s host takes ${kname(pk)}'s gold and withdraws without a blow.`, "war", [pk, fk]);
    return { ok: true, text: `For ${cost} gold the enemy turns for home.` };
  }
  if (G.rng.next() >= chance) return { ok: false, text: `They refuse to yield (chance was ${Math.round(chance * 100)}%). It comes to battle.` };
  // they lay down their arms: the men are sent home, the knights held for ransom
  let men = 0, ransom = 0;
  for (const a of foe) { for (const u in a.units) { men += a.units[u].n; ransom += a.units[u].n * (UNITS[u].cls === "cav" ? 4 : 0.6); } }
  ransom = Math.round(ransom);
  for (const a of foe.slice()) disband(a, true);
  income(K(pk), "Ransoms", ransom);
  const w = warBetween(pk, fk);
  if (w) { addScore(w, pk, Math.min(20, 4 + men / 80)); w.losses = w.losses || {}; w.losses[fk] = (w.losses[fk] || 0) + men; }
  for (const a of me) a.morale = Math.min(1.2, a.morale + 0.08);
  s.pendingBattle = null;
  chron(`${kname(fk)}'s army of ${men} lays down its arms before ${kname(pk)} without a fight.`, "battle", [pk, fk]);
  emit("borders");
  return { ok: true, text: `${men} men lay down their arms! ${ransom} gold in ransoms.` };
}
function sendHome(list) {
  for (const a of list) {
    const home = G.s.settlements.filter((st) => ctrl(st) === a.kingdom && !st.siege).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
    if (home) orderMove(a, home.x, home.y, { type: "station", sid: home.id }); else a.path = null;
    // a head start, so the two hosts don't meet again on the morrow
    if (a.path && a.path.length > 3) { a.pathI = Math.min(a.path.length - 1, 3); const c = a.path[a.pathI]; a.x = (c % G.world.W) + 0.5; a.y = Math.floor(c / G.world.W) + 0.5; }
  }
}

/* ---------------- what has been taken ---------------- */
export const occupiedBy = (kid) => G.s.settlements.filter((st) => st.occ === kid);
export const OCC_ACTS = {
  repair: { name: "Repair the walls", icon: "🧱", cost: (st) => Math.round(60 + 140 * Math.max(1, wallLevel(st)) * (st.wallDmg || 0)), desc: "Mend the breaches the siege left, so the town can be held." },
  levy: { name: "Levy war taxes", icon: "🪙", cost: () => 0, desc: "Squeeze the townsfolk for the war chest: gold now, but unrest rises and they hate you for it. Once a season." },
  press: { name: "Press local men", icon: "🛡", cost: () => 0, desc: "Arm the town's young men as levies for the garrison. Unrest rises. Twice a year." },
};
export function occError(kid, st, id) {
  if (st.occ !== kid && !(id === "repair" && st.owner === kid && st.occ == null)) return "Not held by you";
  if (st.siege) return "It is under siege";
  if (id === "repair") { if (!(st.wallDmg > 0.02)) return "The walls are whole"; if (K(kid).gold < OCC_ACTS.repair.cost(st)) return `Needs ${OCC_ACTS.repair.cost(st)} gold`; }
  if (id === "levy" && G.s.day - (st.occLevy ?? -1e9) < 90) return "Levied too recently";
  if (id === "press") { if (G.s.day - (st.occPress ?? -1e9) < 180) return "Pressed too recently"; if (st.pop < 300) return "Too few people"; }
  return null;
}
export function occAct(kid, st, id) {
  const e = occError(kid, st, id);
  if (e) return e;
  const k = K(kid);
  if (id === "repair") { expense(k, "Repairs", OCC_ACTS.repair.cost(st)); st.wallDmg = 0; return null; }
  if (id === "levy") { const g = Math.round(40 + st.pop * 0.08); income(k, "War taxes", g); st.unrest = Math.min(100, (st.unrest || 0) + 12); st.happy = Math.max(0, (st.happy || 50) - 8); st.occLevy = G.s.day; if (isPlayer(kid)) notify(`${st.name} pays ${g} gold in war taxes, cursing your name.`, "warn", { sid: st.id }); return null; }
  if (id === "press") { const n = Math.round(Math.min(120, 30 + st.pop * 0.015)); st.garrison = st.garrison || {}; addUnits(st.garrison, "levy", n, 0); st.pop = Math.max(100, st.pop - n); st.unrest = Math.min(100, (st.unrest || 0) + 10); st.occPress = G.s.day; if (isPlayer(kid)) notify(`${n} men of ${st.name} are pressed into the garrison.`, "military", { sid: st.id }); return null; }
  return "Unknown order";
}
/** a military governor for an occupied town: unrest falls month by month while he holds it */
export function setOccGovernor(st, cid) { st.occGov = cid == null ? null : cid; }
/** annexation without a treaty: spend war score equal to the town's worth to make it yours outright */
export function annexError(kid, st) {
  if (st.occ !== kid) return "You don't hold it";
  const w = warBetween(kid, st.owner);
  if (!w) return "No war with its owner";
  const need = settlementValue(st);
  if (myScore(w, kid) < need) return `Needs war score ${need} (you have ${myScore(w, kid)})`;
  return null;
}
export function annex(kid, st) {
  const e = annexError(kid, st);
  if (e) return e;
  const w = warBetween(kid, st.owner), old = st.owner;
  addScore(w, kid, -settlementValue(st));
  transfer(st, kid);
  st.occGov = null;
  K(kid).infamy = (K(kid).infamy || 0) + 5;
  remK(old, kid, -20, "Annexed our town", 120);
  chron(`${kname(kid)} annexes ${st.name}, taken from ${kname(old)}, without waiting for a treaty.`, "war", [kid, old]);
  if (isPlayer(kid)) notify(`${st.name} is now part of your realm. Build, recruit and grant it from its panel.`, "good", { sid: st.id });
  emit("borders");
  return null;
}
export function monthlyOccupation() {
  for (const st of G.s.settlements) {
    if (st.occ == null) { st.occGov = null; continue; }
    const c = st.occGov != null ? CH(st.occGov) : null;
    if (!c || !c.alive || c.kingdom !== st.occ) { st.occGov = null; continue; }
    st.unrest = Math.max(0, (st.unrest || 0) - (3 + (c.skills?.mar || 0) * 0.3));
    st.happy = Math.min(100, (st.happy || 0) + 1);
  }
}

/* ---------------- the state of a war ---------------- */
export function warProgress(w, kid) {
  const mySide = w.attackers.includes(kid) ? w.attackers : w.defenders, foeSide = mySide === w.attackers ? w.defenders : w.attackers;
  const taken = G.s.settlements.filter((st) => mySide.includes(st.occ) && foeSide.includes(st.owner));
  const lost = G.s.settlements.filter((st) => foeSide.includes(st.occ) && mySide.includes(st.owner));
  const L = w.losses || {};
  const ours = G.s.armies.filter((a) => a.kingdom === kid && armySize(a));
  const sum = (side) => side.reduce((n, x) => n + (L[x] || 0), 0);
  const targets = G.s.settlements.filter((st) => foeSide.includes(ctrl(st))).sort((a, b) => nearestArmy(kid, a) - nearestArmy(kid, b));
  return {
    score: myScore(w, kid), mySide, foeSide, taken, lost, ourLoss: sum(mySide), theirLoss: sum(foeSide),
    morale: ours.length ? ours.reduce((n, a) => n + avgMorale(a) * armySize(a), 0) / Math.max(1, ours.reduce((n, a) => n + armySize(a), 0)) : null,
    reserves: Math.round(G.s.settlements.filter((st) => st.owner === kid && st.occ == null).reduce((n, st) => n + (st.manpower || 0), 0)),
    field: ours.reduce((n, a) => n + armySize(a), 0), allies: mySide.filter((x) => x !== kid), targets,
    goal: w.goal, exhaustion: Math.round(K(kid).exhaustion || 0),
  };
}
function nearestArmy(kid, st) {
  let d = 1e9;
  for (const a of G.s.armies) if (a.kingdom === kid) d = Math.min(d, dist(a.x, a.y, st.x, st.y));
  return d;
}
export { estimate };
