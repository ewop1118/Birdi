/* Sovereign · sim/ai.js
   The other rulers. Each month they build (food first, then trade, defence and industry), recruit
   to an army size their income can pay for, build fleets if they look to the sea, look for wars
   that suit their temperament and strength, seek allies and trade, offer or demand peace. Every few
   days their generals pick targets: intercept invaders, besiege the nearest enemy town, or ship an
   army across the sea, land it on a beach and lay siege. Admirals blockade enemy ports. */
import { proclaim } from "./decrees.js";
import { BUILDINGS, UNITS, SHIPS } from "../data/defs.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, AR, FL, ctrl, hostile, atWar, warBetween, enemiesOf, isPlayer, chron, notify, living, ownedBy, heldBy, kArmies, kFleets, inWar, emit } from "./state.js";
import { startBuild, autoSpot, buildCost, canAfford, balance, councilSkill } from "./economy.js";
import { canBuild } from "./economy.js";
import { has, bcount, unlocks } from "./city.js";
import { recruit, recruitError, raiseArmy, armySize, orderMove, power, mergeArmies, landCost } from "./military.js";
import { orderShip, shipError, fleetSize, capacity, loaded, embark, embarkError, orderSail, landArmy, fleetPower, seaCost } from "./naval.js";
import { declareWar, evalAlliance, evalTrade, makeAlliance, makeTrade, relation, strength, sideStrength, borders, evalPeace, makePeace, whitePeace, termsCost, settlementValue, remK } from "./diplomacy.js";
import { findPath } from "../world/path.js";
import { W, idx } from "../world/worldgen.js";
import { aiCharters } from "./charters.js";
import { favouredBuilding, warBias, ethosOf, isRival, monthlyRivals, monthlyWorld } from "./identity.js";
import { startSiege, siegeOf, assault, assaultError } from "./siege.js";

const income = (k) => { const L = k.ledger.slice(-2); if (!L.length) return 300; return L.reduce((a, m) => a + Object.values(m.inc).reduce((x, y) => x + y, 0), 0) / L.length; };

/* ---------------- Monthly planning ---------------- */
export function monthlyAI() {
  const s = G.s;
  for (const k of s.kingdoms) {
    if (!k.alive || k.isPlayer || k.pirate) continue;
    aiBuild(k);
    aiRecruit(k);
    aiNavy(k);
    aiDiplomacy(k);
    aiWar(k);
    aiPeace(k);
    aiCharters(k, G.rng);
    // decrees in a crisis: the hue and cry when towns seethe, the ban when war comes, grain in a famine
    if (G.rng.chance(0.15)) {
      const mineT = G.s.settlements.filter((st) => st.owner === k.id && st.occ == null);
      if (mineT.some((st) => st.unrest > 60)) proclaim(k, "hue");
      else if (inWar(k.id) && mineT.reduce((a, st) => a + st.manpower, 0) < mineT.length * 40) proclaim(k, "ban");
      else if (mineT.some((st) => st.starving)) proclaim(k, "dole");
    }
  }
  monthlyRivals();
  monthlyWorld();
}

function aiBuild(k) {
  const rng = G.rng;
  let budget = k.gold - 400 - (inWar(k.id) ? 600 : 0);
  if (budget < 100) return;
  const list = heldBy(k.id).filter((st) => st.owner === k.id && !st.siege);
  for (let tries = 0; tries < 3 && budget > 100; tries++) {
    const st = rng.pick(list);
    if (!st || st.b.some((b) => b.prog)) continue;
    const want = [];
    const foodBal = (st.prod.food || 0) - (st.cons.food || 0);
    if (foodBal < 1) want.push(st.coastal && rng.chance(0.4) ? "fishery" : "farm", "farm");
    if (st.pop > 0.9 * (st.type === "city" ? 1800 + bcount(st, "house") * 140 : 450 + bcount(st, "house") * 140)) want.push("house");
    if (!has(st, "market") && st.type !== "castle") want.push("market");
    if (!has(st, "church") && st.pop > 900) want.push("church");
    else if (has(st, "church") && !has(st, "cathedral") && st.type !== "village" && st.pop > 2200 && k.gold > 2600 && rng.chance(0.25)) want.push("cathedral");
    if (bcount(st, "walls") < (st.type === "city" ? 2 : 1) && (inWar(k.id) || rng.chance(0.3))) want.push("walls");
    if (!has(st, "barracks") && st.type !== "village") want.push("barracks");
    if (st.deposits.includes("iron") && !has(st, "mine")) want.push("mine");
    if (has(st, "mine") && !has(st, "blacksmith")) want.push("blacksmith");
    if (st.type === "city" && !has(st, "blacksmith")) want.push("blacksmith");
    if (st.coastal && k.ai.naval > 0.5 && !has(st, "docks")) want.push("docks");
    if (st.coastal && st.type === "city" && !has(st, "harbor")) want.push("harbor");
    if (st.coastal && k.ai.naval > 0.7 && has(st, "harbor") && !has(st, "shipyard")) want.push("shipyard");
    if (!has(st, "range") && st.type !== "village" && rng.chance(0.4)) want.push("range");
    if (!has(st, "tavern") && st.pop > 1500) want.push("tavern");
    if (st.type === "city" && has(st, "market") && !has(st, "guild") && rng.chance(0.3)) want.push("guild");
    // the realm's ethos: merchant princes raise guildhalls, sword-halls barracks, sea-lords docks
    const fav = rng.chance(0.45) ? favouredBuilding(k, st) : null;
    if (fav) want.splice(foodBal < 1 ? 2 : 0, 0, fav);
    if (rng.chance(0.3)) want.push(rng.pick(["house", "workshop", "warehouse", "mill", "pasture", "tower", "stable"]));
    for (const t of want) {
      // upgrade an existing one if it can't be placed
      const ex = st.b.find((b) => b.t === t && !b.prog && b.lvl < BUILDINGS[t].max);
      const isPer = ["walls", "tower", "gatehouse"].includes(t);
      if ((isPer || t === "keep") && ex) { const c = buildCost(k.id, t, ex.lvl + 1); if (canAfford(k.id, c)) { ex.lvl++; ex.prog = BUILDINGS[t].days; ex.upg = true; budget -= c.gold || 0; for (const r in c) if (r !== "gold") ; k.gold -= c.gold || 0; break; } continue; }
      const spot = autoSpot(st, t);
      if (!spot) { if (ex && rng.chance(0.5)) { const c = buildCost(k.id, t, ex.lvl + 1); if (canAfford(k.id, c)) { k.gold -= c.gold || 0; ex.lvl++; ex.prog = BUILDINGS[t].days; ex.upg = true; budget -= c.gold || 0; break; } } continue; }
      if (spot.road && !canBuild(k.id, st, "road", spot.road.x, spot.road.y)) startBuild(k.id, st, "road", spot.road.x, spot.road.y);
      if (startBuild(k.id, st, t, spot.x, spot.y) == null) { budget -= buildCost(k.id, t).gold || 0; break; }
    }
  }
}

function armyTarget(k) {
  const inc = income(k);
  const threat = inWar(k.id) ? 1.5 : 1;
  return clamp(Math.round(inc * 1.1 * threat * (0.7 + k.ai.agg * 0.6)), 300, 9000);
}
function aiRecruit(k) {
  const s = G.s, rng = G.rng;
  const total = kArmies(k.id).reduce((a, x) => a + armySize(x), 0) + heldBy(k.id).reduce((a, st) => a + Object.values(st.garrison).reduce((x, y) => x + y.n, 0), 0) * 0.5;
  const target = armyTarget(k);
  if (total < target && k.gold > 300) {
    const spots = heldBy(k.id).filter((st) => !st.siege && st.manpower > 60).sort((a, b) => b.manpower - a.manpower);
    for (const st of spots.slice(0, 2)) {
      const un = unlocks(st);
      const pool = ["levy", "militia"];
      if (un.has("infantry")) pool.push("menat", "pike", "menat");
      if (un.has("ranged")) pool.push(rng.chance(0.5) ? "longbow" : "xbow");
      if (un.has("cavalry")) pool.push("sergeant", "hobelar", rng.chance(0.3) ? "knight" : "sergeant");
      for (let i = 0; i < 3; i++) {
        const u = rng.pick(pool);
        const n = Math.min(Math.floor(st.manpower), u === "knight" ? 20 : UNITS[u].cls === "cav" ? 40 : 100);
        if (n > 10) recruit(k.id, st, u, n);
      }
    }
  }
  // gather garrisons into a field army
  const field = kArmies(k.id).filter((a) => a.fleet == null);
  if (field.length < (inWar(k.id) ? 3 : 2) || field.every((a) => armySize(a) < target * 0.4)) {
    const st = heldBy(k.id).filter((x) => !x.siege).sort((a, b) => sizeOf(b.garrison) - sizeOf(a.garrison))[0];
    if (st && sizeOf(st.garrison) > 250) {
      const take = {};
      for (const u in st.garrison) take[u] = Math.floor(st.garrison[u].n * 0.65);
      const gen = G.s.chars.filter((c) => c.alive && c.kingdom === k.id && c.role !== "child" && !kArmies(k.id).some((a) => a.commander === c.id)).sort((a, b) => b.skills.mar - a.skills.mar)[0];
      const a = raiseArmy(k.id, st, take, gen ? gen.id : null);
      if (a && !a.commander && gen) a.commander = gen.id;
    }
  }
  // merge small armies sitting together
  const arm = kArmies(k.id).filter((a) => a.fleet == null && !a.siegeId && !a.moving);
  for (let i = 0; i < arm.length; i++) for (let j = i + 1; j < arm.length; j++) if (arm[i].units && arm[j].units && dist(arm[i].x, arm[i].y, arm[j].x, arm[j].y) < 1.5 && armySize(arm[j]) && armySize(arm[i])) mergeArmies(arm[i], arm[j]);
}
const sizeOf = (g) => Object.values(g).reduce((a, x) => a + x.n, 0);

function aiNavy(k) {
  const rng = G.rng;
  if (k.ai.naval < 0.35) return;
  const ports = heldBy(k.id).filter((st) => st.coastal && (has(st, "docks") || has(st, "shipyard")));
  if (!ports.length) return;
  const ships = kFleets(k.id).reduce((a, f) => a + fleetSize(f), 0);
  const want = Math.round(2 + k.ai.naval * 8 + (inWar(k.id) ? 3 : 0));
  if (ships < want && k.gold > 900) {
    const st = rng.pick(ports);
    const t = has(st, "shipyard") ? rng.pick(["cog", "galley", "hulk", "carrack"]) : rng.pick(["cog", "longship"]);
    orderShip(k.id, st, t, 1);
  }
}

function aiDiplomacy(k) {
  const rng = G.rng;
  if (!rng.chance(0.15 + (ethosOf(k)?.trade || 0))) return;
  const others = living().filter((o) => o.id !== k.id && !o.pirate && !o.isPlayer && o.rebel == null && k.rebel == null);
  const o = rng.pick(others);
  if (!o) return;
  if (!k.trades.includes(o.id) && !atWar(k.id, o.id) && evalTrade(k.id, o.id).yes && evalTrade(o.id, k.id).yes) makeTrade(k.id, o.id);
  else if (!k.allies.includes(o.id) && !isRival(k.id, o.id) && k.allies.length < 2 && !atWar(k.id, o.id) && evalAlliance(k.id, o.id).yes && evalAlliance(o.id, k.id).yes && relation(k.id, o.id) > 40) makeAlliance(k.id, o.id);
  // proposals to the player arrive as decisions
  const p = K(G.s.player.kid);
  if (rng.chance(0.25) && !atWar(k.id, p.id) && p.alive) {
    const r = relation(k.id, p.id);
    if (r > 35 && !k.allies.includes(p.id) && evalAlliance(p.id, k.id).score > -10) G.s.events.queue.push({ id: "ai_alliance_offer", ctx: { from: k.id } });
    else if (r > 0 && !k.trades.includes(p.id)) G.s.events.queue.push({ id: "ai_trade_offer", ctx: { from: k.id } });
    else if (r < -30 && strength(k.id) > strength(p.id) * 2.2 && !p.minor === false) G.s.events.queue.push({ id: "ai_tribute_demand", ctx: { from: k.id } });
  }
}

/* Choose a war. */
function aiWar(k) {
  const s = G.s, rng = G.rng;
  if (inWar(k.id) || k.exhaustion > 30 || k.gold < 400) return;
  if (k.overlord != null) {
    // a strong vassal strikes for independence
    if (strength(k.id) > strength(k.overlord) * 1.2 && relation(k.id, k.overlord) < 0 && rng.chance(0.2)) declareWar(k.id, k.overlord, { type: "independence" });
    return;
  }
  if (!rng.chance(0.04 + k.ai.agg * 0.12 + ((k.rivals || []).length ? 0.04 : 0))) return;
  const grace = s.difficulty === "easy" ? 3 * 360 : s.difficulty === "hard" ? 360 : 2 * 360;
  const mine = heldBy(k.id);
  const cands = [];
  for (const o of living()) {
    if (o.id === k.id || o.pirate || o.allies.includes(k.id) || o.overlord === k.id) continue;
    if (k.truces[o.id] > s.day || k.naps.includes(o.id)) continue;
    if (o.isPlayer && s.day < grace) continue;
    if (o.overlord != null && o.overlord !== k.id && atWar(o.overlord, k.id) === false && strength(o.overlord) > strength(k.id)) continue;
    const theirs = heldBy(o.id);
    if (!theirs.length) continue;
    const land = borders(k.id, o.id);
    const sea = !land && k.ai.naval > 0.5 && kFleets(k.id).length && theirs.some((t) => t.coastal) && mine.some((m) => m.coastal && theirs.some((t) => dist(t.x, t.y, m.x, m.y) < 70));
    if (!land && !sea) continue;
    const foes = [o.id, ...o.allies, ...(o.overlord != null ? [o.overlord] : [])];
    const ratio = strength(k.id) / Math.max(1, sideStrength(foes));
    const rel = relation(k.id, o.id);
    let score = (ratio - 1.25) * 40 - rel * 0.4 + k.ai.agg * 20 - k.infamy * 0.6 + (o.minor ? 10 : 0) + (sea ? -10 : 0) + warBias(k, o);
    if (o.isPlayer && s.difficulty === "hard") score += 10;
    if (score > 10) {
      const target = theirs.slice().sort((a, b) => Math.min(...mine.map((m) => dist(m.x, m.y, a.x, a.y))) - Math.min(...mine.map((m) => dist(m.x, m.y, b.x, b.y))))[0];
      cands.push({ o, score, target });
    }
  }
  if (!cands.length) return;
  const c = cands.sort((a, b) => b.score - a.score)[0];
  const goal = c.o.minor && rng.chance(0.4) && sideStrength([c.o.id]) * 3 < strength(k.id) ? { type: "subjugate" } : { type: "conquest", sid: c.target.id };
  declareWar(k.id, c.o.id, goal);
  if (isPlayer(c.o.id)) notify(`A herald of ${k.name} rides to your gate and throws down a gauntlet: ${k.name} has declared war on you!`, "bad");
}

/* Peace: settle wars that have run their course. */
function aiPeace(k) {
  const s = G.s, rng = G.rng;
  for (const w of s.wars.slice()) {
    const lead = w.attackers[0] === k.id ? "att" : w.defenders[0] === k.id ? "def" : null;
    if (!lead) continue;
    const other = lead === "att" ? w.defenders[0] : w.attackers[0];
    const my = lead === "att" ? w.score : -w.score;
    const months = (s.day - w.start) / 30;
    if (isPlayer(other)) {
      // AI offers or demands terms from the player
      if (rng.chance(0.25) && (my <= -35 || my >= 35 || months > 30) && !s.events.queue.some((e) => e.id === "peace_offer" && e.ctx.war === w.id)) s.events.queue.push({ id: "peace_offer", ctx: { war: w.id, from: k.id, score: my } });
      continue;
    }
    if (K(other).isPlayer) continue;
    if (my >= 30) {
      // winner dictates: take what it occupies and the goal
      const terms = bestTerms(w, k.id, my);
      if (evalPeace(w, other, terms).yes || my >= 70) makePeace(w, k.id, terms);
    } else if (my <= -50 || (months > 24 && Math.abs(my) < 15 && rng.chance(0.3))) {
      if (my <= -50) makePeace(w, other, bestTerms(w, other, -my));
      else whitePeace(w);
    }
  }
}
export function bestTerms(w, winner, score) {
  const t = { cede: [] };
  let budget = score;
  const g = w.goal;
  const loserSide = w.attackers.includes(winner) ? w.defenders : w.attackers;
  if (g.type === "subjugate" && w.attackers.includes(winner) && budget >= 55) { t.vassal = true; return t; }
  if (g.type === "independence" && w.attackers.includes(winner)) { t.independence = true; return t; }
  if (g.type === "rebellion" && w.attackers.includes(winner)) { t.independence = true; return t; }
  if (g.type === "throne" && w.attackers.includes(winner) && budget >= 60) { t.throne = true; return t; }
  const occ = G.s.settlements.filter((st) => st.occ === winner && loserSide.includes(st.owner)).sort((a, b) => (b.id === g.sid) - (a.id === g.sid) || settlementValue(b) - settlementValue(a));
  for (const st of occ) { const v = settlementValue(st); if (v <= budget) { t.cede.push(st.id); budget -= v; } }
  if (budget > 10) t.gold = Math.round(budget * 40);
  return t;
}

/* ---------------- Generals (every few days) ---------------- */
/* A general who finds no road (or a captain no sea lane) to a place doesn't ask again for two months:
   a failed search scans the whole map, and the AI used to repeat it every five days. */
function tryRoute(order, u, x, y, task) {
  const day = G.s.day, key = Math.floor(x) + "," + Math.floor(y);
  if (u.noRoute && u.noRoute.key === key && u.noRoute.until > day) return "no route";
  const e = order(u, x, y, task);
  if (e) u.noRoute = { key, until: day + 60 }; else if (u.noRoute) delete u.noRoute;
  return e;
}
export function aiGenerals() {
  const s = G.s;
  for (const a of s.armies.slice()) {
    const k = K(a.kingdom);
    if (k.isPlayer || k.pirate || !armySize(a)) continue;
    if (a.campaign) { amphibious(a); continue; }
    const foes = enemiesOf(a.kingdom).filter((e) => !K(e).pirate);
    if (!foes.length) {
      // peace: return home and garrison
      if (!a.moving && a.fleet == null && a.home != null && ST(a.home) && ctrl(ST(a.home)) === a.kingdom && dist(a.x, a.y, ST(a.home).x, ST(a.home).y) > 2 && G.rng.chance(0.3)) tryRoute(orderMove, a, ST(a.home).x, ST(a.home).y, { type: "station", sid: a.home });
      continue;
    }
    if (a.siegeId != null || a.fleet != null || a.morale < 0.4) continue;
    if (a.task.type === "intercept" && AR(a.task.target)) continue;
    const size = armySize(a);
    // 1. invaders in our land
    const threats = s.armies.filter((e) => foes.includes(e.kingdom) && e.fleet == null && dist(e.x, e.y, a.x, a.y) < 28 && heldBy(a.kingdom).some((st) => dist(st.x, st.y, e.x, e.y) < 10));
    const weak = threats.filter((e) => power(e.units) < power(a.units) * 1.1).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
    if (weak) { tryRoute(orderMove, a, weak.x, weak.y, { type: "intercept", target: weak.id }); continue; }
    // relieve a besieged town of ours
    const besieged = heldBy(a.kingdom).find((st) => st.siege && dist(st.x, st.y, a.x, a.y) < 35);
    if (besieged) { const sg = s.sieges.find((x) => x.id === besieged.siege); const att = sg ? sg.armies.map(AR).filter(Boolean).reduce((x, e) => x + power(e.units), 0) : 0; if (att < power(a.units) * 1.2) { tryRoute(orderMove, a, besieged.x, besieged.y, { type: "relieve", sid: besieged.id }); continue; } }
    if (a.moving) continue;
    if (size < 250) continue;
    // 2. besiege the nearest enemy settlement we can reach
    const targets = s.settlements.filter((st) => foes.includes(ctrl(st)) && !(st.siege && s.sieges.find((x) => x.id === st.siege)?.kingdom !== a.kingdom)).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y));
    let sent = false;
    for (const st of targets.slice(0, 4)) {
      if (G.world.mass[idx(st.x, st.y)] === G.world.mass[idx(Math.floor(a.x), Math.floor(a.y))]) {
        if (tryRoute(orderMove, a, st.x, st.y, { type: "siege", sid: st.id }) == null) { sent = true; break; }
      }
    }
    if (sent) continue;
    // 3. across the sea: plan an amphibious invasion
    const t = targets.find((st) => st.coastal);
    if (t) planAmphibious(a, t);
  }
  // admirals
  for (const f of s.fleets) {
    const k = K(f.kingdom);
    if (k.isPlayer || k.pirate || f.cargo.length || f.reserved) continue;
    const foes = enemiesOf(f.kingdom).filter((e) => !K(e).pirate);
    if (f.moving) continue;
    if (foes.length && fleetSize(f) >= 3 && f.condition > 0.5 && f.task.type !== "blockade") {
      const port = s.settlements.filter((st) => foes.includes(ctrl(st)) && st.dock).sort((x, y) => dist(x.dock.x, x.dock.y, f.x, f.y) - dist(y.dock.x, y.dock.y, f.x, f.y))[0];
      if (port && dist(port.dock.x, port.dock.y, f.x, f.y) < 60) tryRoute(orderSail, f, port.dock.x, port.dock.y, { type: "blockade", sid: port.id });
    } else if (!foes.length && f.docked == null && f.task.type !== "patrol") {
      const home = s.settlements.filter((st) => ctrl(st) === f.kingdom && st.dock).sort((x, y) => dist(x.dock.x, x.dock.y, f.x, f.y) - dist(y.dock.x, y.dock.y, f.x, f.y))[0];
      if (home) tryRoute(orderSail, f, home.dock.x, home.dock.y, { type: "dock", sid: home.id });
    } else if (f.condition < 0.45 && f.docked == null) {
      const home = s.settlements.filter((st) => ctrl(st) === f.kingdom && st.dock).sort((x, y) => dist(x.dock.x, x.dock.y, f.x, f.y) - dist(y.dock.x, y.dock.y, f.x, f.y))[0];
      if (home) tryRoute(orderSail, f, home.dock.x, home.dock.y, { type: "dock", sid: home.id });
    }
  }
}

/* AI amphibious campaign: march to a port, meet a fleet, embark, sail, land, besiege. */
function planAmphibious(a, target) {
  const s = G.s;
  const fleet = s.fleets.filter((f) => f.kingdom === a.kingdom && !f.cargo.length && !f.reserved && capacity(f).troops >= armySize(a) * 0.6).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
  if (!fleet) return;
  const port = heldBy(a.kingdom).filter((st) => st.dock && G.world.mass[idx(st.x, st.y)] === G.world.mass[idx(Math.floor(a.x), Math.floor(a.y))]).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
  if (!port) return;
  a.campaign = { stage: "muster", port: port.id, fleet: fleet.id, target: target.id, since: s.day };
  fleet.reserved = a.id;
  orderMove(a, port.x, port.y, { type: "campaign" });
  orderSail(fleet, port.dock.x, port.dock.y, { type: "dock", sid: port.id });
}
function amphibious(a) {
  const s = G.s, c = a.campaign, f = FL(c.fleet), port = ST(c.port), target = ST(c.target);
  const abort = () => { if (f) f.reserved = null; a.campaign = null; a.task = { type: "idle" }; };
  if (!f || !target || !hostile(a.kingdom, ctrl(target)) || s.day - c.since > 240) { if (a.fleet != null && f) { const l = landArmy(f); if (typeof l === "string") abort(); else abort(); } else abort(); return; }
  if (c.stage === "muster") {
    if (!a.moving && !f.moving && dist(a.x, a.y, f.x, f.y) < 2.6) {
      // too many men? leave the rest at the port
      const cap = capacity(f);
      if (armySize(a) > cap.troops || embarkError(a, f)) {
        const keep = {};
        let room = cap.troops, horses = cap.horses;
        for (const u in a.units) { let n = Math.min(a.units[u].n, room); if (UNITS[u].cls === "cav") n = Math.min(n, horses); keep[u] = a.units[u].n - n; room -= n; if (UNITS[u].cls === "cav") horses -= n; }
        for (const u in keep) if (keep[u] > 0) { port.garrison[u] = port.garrison[u] || { n: 0, xp: a.units[u].xp }; port.garrison[u].n += keep[u]; a.units[u].n -= keep[u]; if (!a.units[u].n) delete a.units[u]; }
      }
      if (embark(a, f) == null) {
        c.stage = "sail";
        const t = target.dock || target;
        orderSail(f, t.x, t.y, { type: "move" });
        chron(`An invasion fleet of ${K(a.kingdom).name} puts to sea.`, "war", [a.kingdom]);
        if (s.settlements.some((st) => ctrl(st) === s.player.kid && dist(st.x, st.y, target.x, target.y) < 20)) notify(`Lookouts report an enemy fleet carrying troops (${K(a.kingdom).name}) at sea!`, "bad");
      } else abort();
    }
    return;
  }
  if (c.stage === "sail") {
    if (!f.moving) {
      const r = landArmy(f, target.x, target.y);
      if (typeof r === "string") {
        // look for a beach nearby
        const w = G.world;
        let best = null, bd = 1e9;
        for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) {
          const x = target.x + dx, y = target.y + dy;
          if (x < 0 || y < 0 || x >= W || y >= w.H) continue;
          const i = idx(x, y);
          if (w.coast[i] === 1 && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = { x, y }; }
        }
        if (best && !c.retried) { c.retried = true; orderSail(f, best.x, best.y, { type: "move" }); }
        else { f.reserved = null; a.campaign = null; }
        return;
      }
      c.stage = "land";
      f.reserved = null;
      a.campaign = null;
      if (a.fleet == null) orderMove(a, target.x, target.y, { type: "siege", sid: target.id });
    }
  }
}
export { siegeOf, assault, assaultError, startSiege };
