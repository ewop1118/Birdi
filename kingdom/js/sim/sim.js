/* Sovereign · sim/sim.js
   The clock. One call to tick() advances the world a day: weather, production, recruitment and
   shipyards, marches and voyages, battles at land and sea, sieges, campaigns, and (every 5 days)
   the AI generals; every 30 days the monthly cycle of taxes, wages, population, prices, trade,
   people, realms, diplomacy, AI rulers and corsairs. Player battles pause the clock. */
import { G, K, ST, AR, FL, PK, chron, notify, isPlayer, emit, seasonIdx, hostile, ctrl } from "./state.js";
import { dailyEconomy, monthlySettlements, monthlyPrices, monthlyPolicies, monthlyRoutes, monthlyUpkeep } from "./economy.js";
import { dailyRecruitment, dailyArmies, dailyScouts, detectEncounters, fieldBattle, computeVisibility, armySize, orderMove } from "./military.js";
import { dailyShipyards, dailyFleets, dailyCamps, navalEncounters, navalBattle, embark, landArmy, monthlyCorsairs } from "./naval.js";
import { dailySieges, startSiege } from "./siege.js";
import { monthlyChars } from "./chars.js";
import { monthlyLaws } from "./laws.js";
import { monthlyDynasty } from "./dynasty.js";
import { monthlyRealm, processDeaths, cleanupRealms, peasantRevolt } from "./realm.js";
import { monthlyDiplomacy, declareWar, makePeace, usurp } from "./diplomacy.js";
import { monthlyAI, aiGenerals, bestTerms } from "./ai.js";
import { rollEvents, monthlyEventMods } from "./events.js";
import { dailyCampaigns } from "./campaign.js";
import { DAYS_PER_MONTH } from "../data/defs.js";
import { dailyExplore } from "./explore.js";
import { dailyPOIs } from "./poi.js";
import { dailyCaravans } from "./caravans.js";
import { dailySpectacles, monthlySpectacles } from "./spectacles.js";
import { monthlyBynames } from "./bynames.js";
import { monthlyFeats } from "./feats.js";
import { monthlyPromotions } from "./boroughs.js";
import { monthlyGolden } from "./goldenage.js";
import { monthlyOccupation } from "./warcommand.js";
import { dailyQuests } from "./quests.js";
import { dailyEncounters } from "./encounters.js";
import "./worldevents.js";
import "./storyevents.js";

const WEATHER = [
  [["clear", 4], ["rain", 4], ["fog", 2], ["storm", 1]],
  [["clear", 8], ["rain", 2], ["fog", 1], ["storm", 1]],
  [["clear", 3], ["rain", 4], ["fog", 3], ["storm", 3]],
  [["snow", 6], ["clear", 2], ["fog", 2], ["storm", 2]],
];
function weather() {
  const w = G.s.weather, rng = G.rng;
  w.wind = Math.max(0, Math.min(1, w.wind + rng.range(-0.1, 0.1)));
  if (G.s.day < w.until) return;
  const opts = WEATHER[seasonIdx(G.s.day)];
  const t = rng.weighted(opts, (o) => o[1])[0];
  w.type = t; w.until = G.s.day + rng.int(3, 9);
  w.intensity = rng.range(0.5, 1);
  if (t === "storm") w.wind = Math.max(w.wind, 0.8);
  // the turning year, in a line of the chronicle: the first snow of each winter
  const yr = Math.floor(G.s.day / 360);
  if (t === "snow" && w.firstSnow !== yr && G.s.day > 30) { w.firstSnow = yr; yearLine(FIRST_SNOW); }
  emit("weather");
}
const FIRST_SNOW = [
  (c) => `The first snow of the winter falls on ${c}. By morning the roofs are white and the market is quiet.`,
  (c) => `Snow over ${c}: the herds are brought down from the high pastures and the woodpiles are counted twice.`,
  (c) => `Winter comes to ${c} overnight. The well-rope freezes, and the children are out with sledges before the bells ring.`,
  (c) => `The first snow. In ${c} the old women say it will be a long winter; they say this every year.`,
];
const THAW = [
  (c) => `The thaw: the ice on the river groans and breaks, and the first boats push off from ${c}.`,
  (c) => `Spring in ${c}. The lanes are mud to the knee, the lambs are in the fields, and everyone is in a better temper.`,
  (c) => `Snowdrops under the walls of ${c}, and the ploughs go out. The lean months are over.`,
  (c) => `The roads open again after the winter. Pedlars and news arrive in ${c} on the same day.`,
];
const BLOSSOM = [
  (c) => `The orchards about ${c} are white and pink with blossom, and the bees are drunk on it.`,
  (c) => `The cuckoo is heard in the woods above ${c}. The old wives turn the coins in their purses for luck.`,
  (c) => `Hawthorn in flower along every hedge from ${c}. The cattle go out to the summer pasture.`,
];
const GEESE = [
  (c) => `The geese go over ${c}, calling, heading south. Winter is following them.`,
  (c) => `Martinmas draws near. In ${c} they count which beasts can be fed through the winter, and which will be salted.`,
  (c) => `Mists on the river at ${c} every morning now, and the first frost on the stubble.`,
];
const HARVEST = [
  (c) => `The harvest is in around ${c}. Bonfires on the stubble, and the last sheaf is carried home in a garland.`,
  (c) => `Swallows gather on the roofs of ${c}, ready to go. The apples are picked and the nights draw in.`,
  (c) => `Autumn: the beech woods around ${c} turn to copper, and the swine are driven in to fatten on the mast.`,
];
function yearLine(list) {
  const k = PK(); if (!k || k.capital == null) return;
  const c = ST(k.capital);
  chron(list[(Math.floor(G.s.day / 360) + k.id) % list.length](c.name), "season", [k.id]);
}

export function tick() {
  const s = G.s;
  if (s.gameOver || s.pendingBattle || s.events.pending.length) return false;
  s.siegeRequests = []; s.embarkRequests = []; s.landRequests = []; s.capitulations = [];
  s.day++;
  weather();
  const dy = s.day % 360;
  if (dy === 0 && s.day > 0) yearLine(THAW);
  else if (dy === 200) yearLine(HARVEST);
  else if (dy === 42) yearLine(BLOSSOM);
  else if (dy === 228) yearLine(GEESE);
  dailyEconomy();
  dailyRecruitment();
  dailyShipyards();
  dailyArmies();
  dailyScouts();
  dailyFleets();
  dailyCamps();
  dailyPOIs();
  dailyCaravans();
  dailySpectacles();
  for (const [aid, sid] of s.siegeRequests) { const a = AR(aid); if (a && armySize(a)) startSiege(a, ST(sid)); }
  for (const [aid, fid] of s.embarkRequests) { const a = AR(aid), f = FL(fid); if (a && f) { const e = embark(a, f); if (e && isPlayer(a.kingdom)) notify(e, "bad"); } }
  for (const [fid, x, y] of s.landRequests) { const f = FL(fid); if (f) { const r = landArmy(f, x, y); if (typeof r === "string" && isPlayer(f.kingdom)) notify(r, "bad"); } }
  // battles
  for (const enc of detectEncounters()) {
    const pl = enc.attackers.concat(enc.defenders).some((a) => isPlayer(a.kingdom));
    if (pl && !s.pendingBattle) { s.pendingBattle = { attackers: enc.attackers.map((a) => a.id), defenders: enc.defenders.map((a) => a.id), where: enc.where }; emit("battlePrompt"); }
    else if (!pl) fieldBattle(enc.attackers, enc.defenders, enc.where);
  }
  for (const [a, b] of navalEncounters()) {
    const r = navalBattle(a, b);
    if (isPlayer(a.kingdom) || isPlayer(b.kingdom)) { s.lastNaval = { day: s.day, winner: r.winner.kingdom, winnerName: r.winner.name, loserName: r.loser.name, lostA: r.lostA, lostB: r.lostB, a: a.name, b: b.name, prizes: r.prizes, playerWon: isPlayer(r.winner.kingdom) }; emit("navalReport", s.lastNaval); }
  }
  dailySieges();
  dailyCampaigns();
  if (s.day % 5 === 0) aiGenerals();
  if (s.day % DAYS_PER_MONTH === 0) monthly();
  processDeaths();
  for (const [loser, winner] of s.capitulations) capitulate(loser, winner);
  if (s.pendingWar) { const p = s.pendingWar; s.pendingWar = null; declareWar(p.attacker, p.defender, p.goal); }
  cleanupRealms();
  computeVisibility();
  dailyExplore();
  dailyQuests();
  dailyEncounters();
  rollEvents();
  emit("tick");
  return true;
}
function monthly() {
  const s = G.s;
  monthlySettlements();
  monthlyPromotions();
  monthlyGolden();
  monthlyOccupation();
  monthlyPrices();
  monthlyPolicies();
  monthlyRoutes();
  monthlyUpkeep();
  monthlyChars();
  monthlyRealm();
  monthlyLaws();
  monthlyDynasty();
  monthlyDiplomacy();
  monthlyAI();
  monthlyCorsairs();
  monthlyEventMods();
  monthlySpectacles();
  monthlyBynames();
  monthlyFeats();
  for (const sid of s.pendingRevolts || []) peasantRevolt(ST(sid));
  s.pendingRevolts = [];
  // the named heir of a childless liege
  for (const k of s.kingdoms) if (k.alive && k.namedHeir != null && !K(k.namedHeir).alive) k.namedHeir = null;
  emit("month");
}
/* A realm with nothing left under its own control gives up: the winner takes what it occupies. */
function capitulate(loser, winner) {
  const s = G.s;
  const w = s.wars.find((x) => (x.attackers.includes(loser) && x.defenders.includes(winner)) || (x.defenders.includes(loser) && x.attackers.includes(winner)));
  if (!w) return;
  const lead = w.attackers[0] === loser || w.defenders[0] === loser;
  if (!lead) { // a junior member drops out
    w.attackers = w.attackers.filter((k) => k !== loser); w.defenders = w.defenders.filter((k) => k !== loser);
    for (const st of s.settlements) if (st.owner === loser && st.occ === winner) { st.owner = winner; st.occ = null; }
    return;
  }
  const terms = bestTerms(w, winner, 100);
  terms.cede = s.settlements.filter((st) => st.owner === loser && st.occ != null).map((st) => st.id);
  if (w.goal.type === "throne" && w.attackers[0] === winner) { makePeace(w, winner, { throne: true }); return; }
  makePeace(w, winner, terms);
}

/* Battle decisions for the player: "auto", "retreat"; the 3D battle reports through finishBattle. */
export function resolvePendingBattle(choice, result = null, approach = null) {
  const s = G.s, p = s.pendingBattle;
  if (!p) return null;
  const att = p.attackers.map(AR).filter(Boolean), def = p.defenders.map(AR).filter(Boolean);
  s.pendingBattle = null;
  if (!att.length || !def.length) return null;
  if (choice === "retreat") {
    const mine = att.some((a) => isPlayer(a.kingdom)) ? att : def;
    const foe = mine === att ? def : att;
    for (const a of mine) {
      for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * 0.9);
      a.morale = Math.max(0.2, a.morale - 0.15);
      const home = s.settlements.filter((st) => ctrl(st) === a.kingdom).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0];
      if (home) orderMove(a, home.x, home.y, { type: "station", sid: home.id });
      // a head start so the enemy can't catch them at once
      if (a.path && a.path.length > 3) { a.pathI = Math.min(a.path.length - 1, 3); const c = a.path[a.pathI]; a.x = (c % G.world.W) + 0.5; a.y = Math.floor(c / G.world.W) + 0.5; }
    }
    for (const a of foe) a.path = null;
    notify("Your army retreats, leaving a rear guard behind.", "military");
    return { retreat: true };
  }
  const mineAtt = att.some((a) => isPlayer(a.kingdom));
  return fieldBattle(att, def, p.where, approach ? (mineAtt ? { aApp: approach } : { bApp: approach }) : {});
}
export { DAYS_PER_MONTH };
