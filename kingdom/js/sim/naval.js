/* Sovereign · sim/naval.js
   Fleets and the sea. Shipbuilding at docks and shipyards; voyages over open water (storms slow,
   damage and sometimes sink ships; galleys hate rough seas); supplies and hull condition; repairs in
   friendly harbours; embarking armies (men and horses need room); landings on beaches (not cliffs)
   that set up a beachhead supply camp; contested landings; blockades that starve ports and cut sea
   trade; coastal towers firing on blockaders; escorts for trade routes; corsairs; sea battles with
   boarding and captured prizes. */
import { deed } from "./bynames.js";
import { SHIPS, UNITS } from "../data/defs.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, AR, FL, ctrl, hostile, isPlayer, chron, notify, cname, kname, warBetween, seasonIdx, emit } from "./state.js";
import { W, idx, inb } from "../world/worldgen.js";
import { findPath } from "../world/path.js";
import { has, bcount } from "./city.js";
import { canAfford, missing, pay, councilSkill, income } from "./economy.js";
import { armySize, armyHorses, addUnits, resolveBattle, applyResult, addScore, disband, nearName } from "./military.js";
import { skill } from "./chars.js";
import { makeFleet, newId, randomOpenSea, fleetName } from "./newgame.js";

export const fleetSize = (f) => { let n = 0; for (const t in f.ships) n += f.ships[t].n; return n; };
export function capacity(f) {
  const c = { troops: 0, horses: 0, cargo: 0 };
  for (const t in f.ships) { const d = SHIPS[t], n = f.ships[t].n; c.troops += d.troops * n; c.horses += d.horses * n; c.cargo += d.cargo * n; }
  return c;
}
export function loaded(f) {
  let troops = 0, horses = 0;
  for (const id of f.cargo) { const a = AR(id); if (a) { troops += armySize(a); horses += armyHorses(a); } }
  return { troops, horses };
}
export function fleetPower(f, withMarines = true) {
  let p = 0;
  for (const t in f.ships) { const d = SHIPS[t], s = f.ships[t]; p += s.n * (d.atk + d.hull * 0.06) * s.hp; }
  if (G.s.weather.type === "storm") for (const t in f.ships) if (SHIPS[t].calm) p -= f.ships[t].n * SHIPS[t].atk * 0.5;
  if (withMarines) {
    for (const id of f.cargo) { const a = AR(id); if (!a) continue; for (const u in a.units) p += a.units[u].n * (UNITS[u].naval ? 0.25 : UNITS[u].cls === "cav" ? 0.02 : 0.08); }
    if (f.marines) p += f.marines * 0.25;
  }
  return p * (1 + skill(CH(f.admiral), "sea") * 0.03) * f.condition;
}

/* ---------------- Shipbuilding ---------------- */
export function shipError(kid, st, t, n = 1) {
  const d = SHIPS[t];
  if (ctrl(st) !== kid || st.occ != null) return "Not your port";
  if (!st.coastal) return "Not a port";
  if (st.siege || st.blockaded) return "The port is besieged or blockaded";
  if (d.req === "smallships" && !has(st, "docks") && !has(st, "shipyard")) return "Needs docks";
  if (d.req === "bigships" && !has(st, "shipyard")) return "Needs a shipyard";
  if (!canAfford(kid, d.cost, n)) return "Can't afford: " + missing(kid, d.cost, n).join(", ");
  return null;
}
export function orderShip(kid, st, t, n = 1) {
  const e = shipError(kid, st, t, n);
  if (e) return e;
  pay(kid, SHIPS[t].cost, n, st.id, "Shipbuilding");
  const days = Math.round(SHIPS[t].days * (1 - bcount(st, "shipyard") * 0.25));
  for (let i = 0; i < n; i++) st.shipQueue.push({ t, days, total: days });
  return null;
}
export function dailyShipyards() {
  for (const st of G.s.settlements) {
    if (!st.shipQueue.length || st.siege || st.blockaded) continue;
    // two slipways work in parallel
    for (const q of st.shipQueue.slice(0, 1 + Math.min(2, bcount(st, "shipyard")))) q.days--;
    const done = st.shipQueue.filter((q) => q.days <= 0);
    st.shipQueue = st.shipQueue.filter((q) => q.days > 0);
    for (const q of done) {
      const kid = ctrl(st);
      let f = G.s.fleets.find((x) => x.kingdom === kid && x.docked === st.id && x.task.type === "idle");
      if (!f) { f = makeFleet(kid, st.dock.x + 0.5, st.dock.y + 0.5, {}); f.docked = st.id; f.home = st.id; }
      const cur = f.ships[q.t];
      if (cur) { cur.hp = (cur.hp * cur.n + 1) / (cur.n + 1); cur.n++; } else f.ships[q.t] = { n: 1, hp: 1 };
      if (isPlayer(kid)) notify(`A new ${SHIPS[q.t].name.toLowerCase()} is launched at ${st.name} and joins ${f.name}.`, "naval", { fleet: f.id });
      emit("fleets");
    }
  }
}

/* ---------------- Movement ---------------- */
export function seaCost(i) {
  const w = G.world;
  if (!w.ocean[i]) return Infinity;
  return w.h[i] > -0.05 ? 1.3 : 1;
}
export function orderSail(f, tx, ty, task = null) {
  const w = G.world;
  tx = clamp(Math.floor(tx), 0, W - 1); ty = clamp(Math.floor(ty), 0, w.H - 1);
  let goal = idx(tx, ty);
  if (!w.ocean[goal]) {
    // clicked on land: sail to the nearest open water next to it
    let best = -1, bd = 1e9;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      if (!inb(tx + dx, ty + dy)) continue;
      const j = idx(tx + dx, ty + dy);
      if (w.ocean[j] && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = j; }
    }
    if (best < 0) return "Ships can't sail inland";
    goal = best;
  }
  const p = findPath(W, w.H, idx(Math.floor(f.x), Math.floor(f.y)), goal, seaCost, 90000, 1);
  if (!p) return "No sea route there";
  f.path = p.cells; f.pathI = 0; f.docked = null;
  f.task = task || { type: "move" };
  return null;
}
export function fleetSpeed(f) {
  let slow = 9;
  for (const t in f.ships) if (f.ships[t].n) slow = Math.min(slow, SHIPS[t].spd);
  if (slow === 9) slow = 1.5;
  let v = slow * 2.2 * (1 + skill(CH(f.admiral), "sea") * 0.02 + councilSkill(K(f.kingdom), "admiral") * 0.01);
  const wt = G.s.weather.type;
  if (wt === "storm") v *= 0.5; else if (wt === "fog") v *= 0.8;
  if (seasonIdx(G.s.day) === 3) v *= 0.85;
  return v * (0.8 + G.s.weather.wind * 0.4);
}
export function dailyFleets() {
  const s = G.s, rng = G.rng;
  for (const st of s.settlements) { st.blockaded = false; st.pirateThreat = false; }
  for (const f of s.fleets.slice()) {
    if (!fleetSize(f)) { scuttle(f); continue; }
    if (f.task.type === "intercept") {
      const t = FL(f.task.target);
      if (!t) f.task = { type: "idle" };
      else if (s.day % 2 === 0 || !f.path) orderSail(f, t.x, t.y, f.task);
    }
    if (f.path && f.pathI < f.path.length - 1) {
      let budget = fleetSpeed(f);
      while (budget > 0 && f.pathI < f.path.length - 1) {
        const next = f.path[f.pathI + 1];
        const nx = (next % W) + 0.5, ny = ((next / W) | 0) + 0.5;
        const c = seaCost(next);
        if (budget >= c) { f.x = nx; f.y = ny; f.pathI++; budget -= c; }
        else { const t = budget / c; f.x += (nx - f.x) * t; f.y += (ny - f.y) * t; budget = 0; }
      }
      f.moving = true;
      if (f.pathI >= f.path.length - 1) arriveFleet(f);
    } else f.moving = false;
    // carried armies ride along
    for (const id of f.cargo) { const a = AR(id); if (a) { a.x = f.x; a.y = f.y; } }
    // at sea: supplies and wear; in a friendly harbour: repair and resupply
    const port = f.docked != null ? ST(f.docked) : null;
    if (port && (ctrl(port) === f.kingdom || K(f.kingdom).allies.includes(ctrl(port)))) {
      const rep = has(port, "harbor") ? 0.03 + bcount(port, "harbor") * 0.01 : 0.01;
      f.condition = Math.min(1, f.condition + rep);
      for (const t in f.ships) f.ships[t].hp = Math.min(1, f.ships[t].hp + rep);
      if (f.supplies < 90 && port.stock.food > 20) { const take = Math.min(port.stock.food - 10, 5); port.stock.food -= take; f.supplies = Math.min(90, f.supplies + take); }
      if (port.stock.naval > 1 && f.condition < 1) port.stock.naval -= 0.3;
    } else {
      f.supplies = Math.max(0, f.supplies - (f.cargo.length ? 1.4 : 1));
      f.condition = Math.max(0.2, f.condition - 0.0015);
      if (f.supplies <= 0) { f.condition = Math.max(0.2, f.condition - 0.01); for (const id of f.cargo) { const a = AR(id); if (a) a.food = Math.max(0, a.food - 1); } }
      else for (const id of f.cargo) { const a = AR(id); if (a) a.food = Math.max(a.food, 10); }
      if (s.weather.type === "storm" && rng.chance(0.25)) storm(f);
    }
    // blockades
    if (f.task.type === "blockade") {
      const st = ST(f.task.sid);
      if (!st || !hostile(f.kingdom, ctrl(st))) f.task = { type: "idle" };
      else if (dist(f.x, f.y, st.dock.x + 0.5, st.dock.y + 0.5) < 2.5) {
        const defenders = s.fleets.filter((o) => o.kingdom === ctrl(st) && o.docked === st.id);
        if (!defenders.length || defenders.reduce((a, o) => a + fleetPower(o), 0) < fleetPower(f) * 0.7) st.blockaded = true;
        // the port's towers fire on the blockade
        const towers = bcount(st, "tower") + (has(st, "harbor") ? 1 : 0);
        if (towers) { f.condition = Math.max(0.2, f.condition - 0.002 * towers); if (rng.chance(0.01 * towers)) loseShip(f, "sunk by the harbour towers"); }
      }
    }
    // escorts make routes safe
    if (f.task.type === "escort") { const rt = s.routes.find((r) => r.id === f.task.route); if (!rt) f.task = { type: "idle" }; }
    if (K(f.kingdom).pirate) {
      for (const st of s.settlements) if (st.coastal && dist(st.x, st.y, f.x, f.y) < 14) st.pirateThreat = true;
      corsairAI(f);
    }
  }
  // routes: corsair risk and escorts
  for (const rt of s.routes) {
    if (!rt.sea) continue;
    const a = ST(rt.from), b = ST(rt.to);
    const pir = s.fleets.filter((f) => K(f.kingdom).pirate).some((f) => dist(f.x, f.y, a.x, a.y) < 22 || dist(f.x, f.y, b.x, b.y) < 22);
    rt.pirateRisk = pir ? 0.35 : 0.04;
    rt.escorted = s.fleets.some((f) => f.kingdom === rt.kid && f.task.type === "escort" && f.task.route === rt.id && fleetSize(f) >= 2);
  }
}
function arriveFleet(f) {
  f.path = null; f.moving = false;
  const t = f.task;
  if (t.type === "dock") { f.docked = t.sid; f.task = { type: "idle" }; if (isPlayer(f.kingdom)) notify(`${f.name} has dropped anchor at ${ST(t.sid).name}.`, "naval", { fleet: f.id }); }
  else if (t.type === "land") { G.s.landRequests.push([f.id, t.x, t.y]); f.task = { type: "idle" }; }
  else if (t.type === "move") { f.task = { type: "idle" }; if (isPlayer(f.kingdom)) notify(`${f.name} has reached its destination.`, "naval", { fleet: f.id }); }
  // docked if next to an own port
  if (f.docked == null) {
    const port = G.s.settlements.find((st) => st.dock && st.dock.x + 0.5 === f.x && st.dock.y + 0.5 === f.y && (ctrl(st) === f.kingdom || K(f.kingdom).allies.includes(ctrl(st))));
    if (port) f.docked = port.id;
  }
}
function storm(f) {
  f.condition = Math.max(0.2, f.condition - 0.06);
  const galleys = f.ships.galley ? f.ships.galley.n : 0;
  const lossP = 0.08 + (1 - f.condition) * 0.2 - skill(CH(f.admiral), "sea") * 0.006 + galleys * 0.02;
  if (G.rng.chance(lossP)) loseShip(f, "lost in the storm");
  else if (isPlayer(f.kingdom) && G.rng.chance(0.3)) notify(`${f.name} is battered by a storm at sea.`, "naval", { fleet: f.id });
}
export function loseShip(f, why) {
  const types = Object.keys(f.ships).filter((t) => f.ships[t].n > 0);
  if (!types.length) return;
  const t = types[Math.floor(G.rng.next() * types.length)];
  f.ships[t].n--;
  if (!f.ships[t].n) delete f.ships[t];
  // embarked troops drown in proportion
  const cap = capacity(f), ld = loaded(f);
  if (ld.troops > cap.troops) for (const id of f.cargo) { const a = AR(id); if (!a) continue; const frac = cap.troops / Math.max(1, ld.troops); for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * frac); }
  if (isPlayer(f.kingdom)) notify(`A ${SHIPS[t].name.toLowerCase()} of ${f.name} was ${why}.`, "bad", { fleet: f.id });
  if (!fleetSize(f)) scuttle(f);
}
export function scuttle(f) {
  const s = G.s;
  for (const id of f.cargo) { const a = AR(id); if (a) { if (isPlayer(a.kingdom)) notify(`${a.name} went down with its ships.`, "bad"); disband(a, true); } }
  const i = s.fleets.indexOf(f);
  if (i >= 0) s.fleets.splice(i, 1);
  emit("fleets");
}

/* ---------------- Transport ---------------- */
export function embarkError(a, f) {
  if (a.kingdom !== f.kingdom) return "Not your fleet";
  if (a.fleet != null) return "Already aboard";
  if (dist(a.x, a.y, f.x, f.y) > 2.6) return "The fleet must be anchored next to the army (bring both to the same coast)";
  const cap = capacity(f), ld = loaded(f);
  if (ld.troops + armySize(a) > cap.troops) return `Not enough room: ${cap.troops - ld.troops} places for ${armySize(a)} men`;
  if (ld.horses + armyHorses(a) > cap.horses) return `Not enough horse stalls: ${cap.horses - ld.horses} for ${armyHorses(a)} horses (cogs, hulks and carracks carry horses)`;
  return null;
}
export function embark(a, f) {
  const e = embarkError(a, f);
  if (e) return e;
  a.fleet = f.id; f.cargo.push(a.id);
  a.path = null; a.task = { type: "embarked" }; a.inTown = null;
  a.x = f.x; a.y = f.y;
  emit("armies");
  return null;
}
/* Pick a landing cell near (x,y): low coast only (cliffs block landings). */
export function landingSite(f, x, y) {
  const w = G.world;
  let best = null, bd = 1e9;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const nx = Math.floor(x) + dx, ny = Math.floor(y) + dy;
    if (!inb(nx, ny)) continue;
    const i = idx(nx, ny);
    if (w.h[i] <= 0 || w.coast[i] !== 1) continue;
    const d = dist(nx + 0.5, ny + 0.5, f.x, f.y);
    if (d < bd) { bd = d; best = { x: nx, y: ny }; }
  }
  if (best && bd < 3.5) return best;
  return null;
}
export function landError(f, x, y) {
  if (!f.cargo.length) return "No army aboard";
  const site = landingSite(f, x != null ? x : f.x, y != null ? y : f.y);
  if (!site) {
    // is there coast at all, just cliffs?
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = Math.floor(f.x) + dx, ny = Math.floor(f.y) + dy; if (inb(nx, ny) && G.world.coast[idx(nx, ny)] === 2) return "Sheer cliffs: no place to land here. Find a beach."; }
    return "Sail next to a beach first";
  }
  return null;
}
/* Put the army ashore. Returns {site, battle} or an error string. */
export function landArmy(f, x, y) {
  const e = landError(f, x, y);
  if (e) return e;
  const s = G.s;
  const site = landingSite(f, x != null ? x : f.x, y != null ? y : f.y);
  const armies = f.cargo.map(AR).filter(Boolean);
  f.cargo = [];
  for (const a of armies) { a.fleet = null; a.x = site.x + 0.5; a.y = site.y + 0.5; a.task = { type: "idle" }; a.landed = s.day; a.morale = Math.max(0.3, a.morale - 0.05); }
  const p = G.world.prov[idx(site.x, site.y)];
  const owner = p >= 0 ? ctrl(ST(p)) : null;
  const enemy = owner != null && hostile(f.kingdom, owner);
  // a beachhead camp: the fleet unloads supplies to feed the landing
  if (enemy || owner == null || owner !== f.kingdom) {
    const food = Math.min(f.supplies, 40) * armies.reduce((x, a) => x + armySize(a), 0) * 0.025;
    f.supplies = Math.max(10, f.supplies - 30);
    s.camps.push({ id: newId(), kingdom: f.kingdom, x: site.x + 0.5, y: site.y + 0.5, food: food + 60, days: 150, name: "Beachhead at " + nearName(site), fleet: f.id });
    deed(f.kingdom, "landings");
    if (isPlayer(f.kingdom)) s.stats.landings++;
    chron(`${K(f.kingdom).name} lands an army on the shores near ${nearName(site)}!`, "war", [f.kingdom, owner].filter((x) => x != null));
  }
  // defenders waiting on the beach fight at once, with the landing at a disadvantage
  const foes = s.armies.filter((o) => o.fleet == null && hostile(o.kingdom, f.kingdom) && dist(o.x, o.y, site.x + 0.5, site.y + 0.5) < 3);
  let battle = null;
  if (foes.length) {
    const A = {}, B = {};
    for (const a of armies) for (const u in a.units) addUnits(A, u, a.units[u].n, a.units[u].xp);
    for (const a of foes) for (const u in a.units) addUnits(B, u, a.units[u].n, a.units[u].xp);
    const marinesShare = (A.marine ? A.marine.n : 0) / Math.max(1, armies.reduce((x, a) => x + armySize(a), 0));
    battle = resolveBattle(A, B, { aMor: armies[0].morale * (0.8 + marinesShare * 0.4), bMor: foes[0].morale, river: true, aCmd: skill(CH(armies[0].commander), "mar"), bCmd: skill(CH(foes[0].commander), "mar") });
    applyResult(armies, A, battle.aLoss); applyResult(foes, B, battle.bLoss);
    const lost = (o) => Object.values(o).reduce((x, y) => x + y, 0);
    chron(`Battle on the beach near ${nearName(site)}: the landing is ${battle.winner === "a" ? "secured" : "thrown back into the sea"}. ${lost(battle.aLoss) + lost(battle.bLoss)} fell.`, "battle", [f.kingdom, foes[0].kingdom]);
    const war = warBetween(f.kingdom, foes[0].kingdom);
    if (war) addScore(war, battle.winner === "a" ? f.kingdom : foes[0].kingdom, 8);
    if (battle.winner === "b") {
      // survivors scramble back aboard
      for (const a of armies) { if (armySize(a)) { a.fleet = f.id; f.cargo.push(a.id); a.x = f.x; a.y = f.y; a.task = { type: "embarked" }; a.morale = 0.2; } else disband(a, true); }
    } else for (const a of foes) { a.morale = 0.25; if (!armySize(a)) disband(a, true); }
  }
  emit("armies");
  return { site, battle, armies };
}
export function dailyCamps() {
  const s = G.s;
  s.camps = s.camps.filter((c) => {
    c.days--;
    // the fleet that made the beachhead keeps it supplied while it is close by
    const f = c.fleet != null ? FL(c.fleet) : null;
    if (f && dist(f.x, f.y, c.x, c.y) < 4 && f.supplies > 20) { f.supplies -= 1; c.food += 8; }
    const overrun = s.armies.some((a) => hostile(a.kingdom, c.kingdom) && dist(a.x, a.y, c.x, c.y) < 1.2) && !s.armies.some((a) => a.kingdom === c.kingdom && dist(a.x, a.y, c.x, c.y) < 2);
    if (overrun) { if (isPlayer(c.kingdom)) notify(`${c.name} has been overrun!`, "bad"); return false; }
    return c.days > 0 && (c.food > 0 || c.days > 140);
  });
}

/* ---------------- Sea battles ---------------- */
export function navalEncounters() {
  const s = G.s, out = [];
  const done = new Set();
  for (const a of s.fleets) for (const b of s.fleets) {
    if (a.id >= b.id || done.has(a.id) || done.has(b.id)) continue;
    if (!hostile(a.kingdom, b.kingdom)) continue;
    if (dist(a.x, a.y, b.x, b.y) > 1.6) continue;
    // corsairs avoid strong fleets
    if (K(a.kingdom).pirate && fleetPower(b) > fleetPower(a) * 1.3 && G.rng.chance(0.7)) continue;
    if (K(b.kingdom).pirate && fleetPower(a) > fleetPower(b) * 1.3 && G.rng.chance(0.7)) continue;
    done.add(a.id); done.add(b.id);
    out.push([a, b]);
  }
  return out;
}
export function navalBattle(a, b) {
  const s = G.s, rng = G.rng;
  let pa = fleetPower(a), pb = fleetPower(b);
  const total = pa + pb;
  const log = [];
  let rounds = 0;
  const startA = fleetSize(a), startB = fleetSize(b);
  while (rounds < 8 && fleetSize(a) && fleetSize(b)) {
    rounds++;
    const da = pa / total, db = pb / total;
    if (rng.chance(db * 0.9)) hit(a, b); if (rng.chance(da * 0.9)) hit(b, a);
    pa = fleetPower(a); pb = fleetPower(b);
    if (pa < pb * 0.45 || pb < pa * 0.45) break;
  }
  const winner = pa >= pb ? a : b, loser = winner === a ? b : a;
  // boarding: the winner captures a prize or two
  let prizes = 0;
  const lt = Object.keys(loser.ships).filter((t) => loser.ships[t].n);
  if (lt.length && rng.chance(0.5 + (winner.marines ? 0.2 : 0))) {
    const t = rng.pick(lt);
    loser.ships[t].n--; if (!loser.ships[t].n) delete loser.ships[t];
    if (!K(winner.kingdom).pirate) { const cur = winner.ships[t]; if (cur) cur.n++; else winner.ships[t] = { n: 1, hp: 0.5 }; prizes++; }
  }
  loser.condition = Math.max(0.2, loser.condition - 0.2);
  const lostA = startA - fleetSize(a), lostB = startB - fleetSize(b);
  const where = nearName({ x: a.x, y: a.y });
  if (isPlayer(winner.kingdom)) s.stats.shipsCaptured += prizes;
  chron(`Sea battle off ${where}: ${winner.name} (${kname(winner.kingdom)}) defeats ${loser.name}. ${lostA + lostB} ships lost${prizes ? `, ${prizes} captured` : ""}.`, "battle", [a.kingdom, b.kingdom]);
  const war = warBetween(a.kingdom, b.kingdom);
  if (war) addScore(war, winner.kingdom, 4 + (winner === a ? lostB : lostA) * 2);
  if (K(winner.kingdom).pirate === false && K(loser.kingdom).pirate) income(K(winner.kingdom), "Bounties", 150 * (winner === a ? lostB : lostA) + 100);
  // the loser runs for port
  if (fleetSize(loser)) {
    const port = s.settlements.filter((st) => st.dock && ctrl(st) === loser.kingdom).sort((x, y) => dist(x.dock.x, x.dock.y, loser.x, loser.y) - dist(y.dock.x, y.dock.y, loser.x, loser.y))[0];
    if (port) orderSail(loser, port.dock.x, port.dock.y, { type: "dock", sid: port.id });
    else if (K(loser.kingdom).pirate) { const sea = randomOpenSea(rng); if (sea) orderSail(loser, sea.x, sea.y, { type: "raid" }); }
  } else scuttle(loser);
  emit("battle", { where: { x: a.x, y: a.y }, naval: true });
  return { winner, loser, lostA, lostB, prizes, log };
}
function hit(target, by) {
  const types = Object.keys(target.ships).filter((t) => target.ships[t].n);
  if (!types.length) return;
  const t = G.rng.pick(types);
  const s = target.ships[t];
  s.hp -= 0.25 + G.rng.next() * 0.3;
  if (s.hp <= 0.15) {
    s.n--; s.hp = s.n ? 0.8 : 0;
    if (!s.n) delete target.ships[t];
    const cap = capacity(target), ld = loaded(target);
    if (ld.troops > cap.troops) for (const id of target.cargo) { const a = AR(id); if (a) for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * (cap.troops / Math.max(1, ld.troops))); }
  }
}

/* ---------------- Corsairs ---------------- */
function corsairAI(f) {
  const s = G.s, rng = G.rng;
  if (f.path) return;
  // hunt a weak fleet nearby, otherwise prowl near busy ports
  const prey = s.fleets.filter((o) => !K(o.kingdom).pirate && dist(o.x, o.y, f.x, f.y) < 18 && fleetPower(o) < fleetPower(f) * 0.9)[0];
  if (prey) { orderSail(f, prey.x, prey.y, { type: "intercept", target: prey.id }); return; }
  if (rng.chance(0.15)) {
    const ports = s.settlements.filter((st) => st.coastal && st.dock && !K(st.owner).pirate);
    const p = rng.pick(ports);
    if (p) { const sea = { x: p.dock.x + rng.int(-6, 6), y: p.dock.y + rng.int(-6, 6) }; if (inb(sea.x, sea.y) && G.world.ocean[idx(sea.x, sea.y)]) orderSail(f, sea.x, sea.y, { type: "raid" }); }
  }
  // coastal raids on poorly defended villages
  if (rng.chance(0.02)) {
    const t = s.settlements.find((st) => st.coastal && st.dock && dist(st.dock.x, st.dock.y, f.x, f.y) < 3 && !has(st, "walls") && !K(st.owner).pirate);
    if (t) {
      const loot = Math.min(K(t.owner).gold * 0.05, 150) + t.stock.food * 0.1;
      K(t.owner).gold -= Math.min(K(t.owner).gold * 0.05, 150);
      t.stock.food *= 0.9; t.dev = Math.min(1, t.dev + 0.15); t.happy = Math.max(0, t.happy - 8);
      chron(`Corsairs raid ${t.name}, burning boats and carrying off ${Math.round(loot)} gold in goods.`, "war", [t.owner]);
    }
  }
}
export function monthlyCorsairs() {
  const s = G.s, rng = G.rng;
  const pk = s.kingdoms.find((k) => k.pirate);
  if (!pk) return;
  const n = s.fleets.filter((f) => f.kingdom === pk.id).length;
  if (n < 2 + Math.floor(s.day / 1500) && rng.chance(0.35)) {
    const sea = randomOpenSea(rng);
    if (sea) {
      const f = makeFleet(pk.id, sea.x + 0.5, sea.y + 0.5, { longship: { n: rng.int(2, 5), hp: 1 }, galley: { n: rng.int(0, 2), hp: 1 } }, pk.ruler, fleetName(pk.id));
      f.task = { type: "raid" }; f.marines = rng.int(60, 180);
      if (rng.chance(0.5)) chron(`Sailors speak of a new corsair fleet, the ${f.name}, prowling the sea lanes.`, "world");
    }
  }
}
export { makeFleet };
