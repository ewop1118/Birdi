/* Sovereign · sim/military.js
   Recruiting, raising and organising armies; marching over the terrain grid (roads fast, mountains,
   forests, marshes and unbridged rivers slow); supply (friendly depots, supply lines, foraging,
   beachhead camps, fleet holds) and attrition; morale; scouting and fog of war; and battles
   (the auto-resolve model is shared by field battles, sallies and siege assaults). */
import { deed } from "./bynames.js";
import { UNITS, BUILDINGS } from "../data/defs.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, AR, FL, ctrl, hostile, isPlayer, chron, notify, seasonIdx, cname, kname, warBetween, emit } from "./state.js";
import { W, idx, MOVE_COST, inb } from "../world/worldgen.js";
import { findPath } from "../world/path.js";
import { canAfford, missing, pay, councilSkill, lawVal, garrisonSize, income } from "./economy.js";
import { unlocks, bcount, has, garrisonCap } from "./city.js";
import { skill, remember, die } from "./chars.js";
import { makeArmy } from "./newgame.js";
import { poiEyes } from "./poi.js";

export const armySize = (a) => { let n = 0; for (const u in a.units) n += a.units[u].n; return n; };
export const unitsSize = (units) => { let n = 0; for (const u in units) n += units[u].n; return n; };
export function addUnits(units, u, n, xp = 0) {
  if (n <= 0) return;
  const cur = units[u];
  if (!cur) units[u] = { n, xp };
  else { cur.xp = (cur.xp * cur.n + xp * n) / (cur.n + n); cur.n += n; }
}
export function armyHorses(a) { let n = 0; for (const u in a.units) if (UNITS[u].cls === "cav") n += a.units[u].n; return n; }

/* ---------------- Recruitment ---------------- */
export function recruitDays(u) { return UNITS[u].merc ? 0 : UNITS[u].cls === "cav" ? 14 : ["menat", "pike", "xbow", "longbow"].includes(u) ? 10 : 5; }
export function recruitError(kid, st, u, n) {
  const d = UNITS[u];
  if (ctrl(st) !== kid) return "Not your settlement";
  if (st.siege) return "Under siege";
  if (n <= 0) return "How many?";
  if (d.req && !unlocks(st).has(d.req)) return `Needs ${d.req === "infantry" ? "barracks" : d.req === "ranged" ? "an archery range" : d.req === "cavalry" ? "stables" : "docks"} here`;
  if (d.merc && !has(st, "tavern")) return "Mercenaries are hired at a tavern";
  if (!d.merc && st.manpower < n) return `Only ${Math.floor(st.manpower)} recruits available here`;
  const queued = st.queue.reduce((a, q) => a + q.n, 0);
  if (garrisonSize(st) + queued + n > garrisonCap(st) * 1.5 && !d.merc) return "The barracks are full: raise an army from the garrison first";
  if (!canAfford(kid, d.cost, n)) return "Can't afford: " + missing(kid, d.cost, n).join(", ");
  return null;
}
export function recruit(kid, st, u, n) {
  const e = recruitError(kid, st, u, n);
  if (e) return e;
  const d = UNITS[u];
  pay(kid, d.cost, n, st.id, "Recruitment");
  if (d.merc) { addUnits(st.garrison, u, n, 0.5); return null; }
  st.manpower -= n;
  st.queue.push({ u, n, days: recruitDays(u), total: recruitDays(u) });
  return null;
}
export function dailyRecruitment() {
  for (const st of G.s.settlements) {
    if (!st.queue.length || st.siege) continue;
    const q = st.queue[0];
    q.days--;
    if (q.days <= 0) {
      st.queue.shift();
      const drill = bcount(st, "barracks") * 0.08 + councilSkill(K(st.owner), "marshal") * 0.01;
      addUnits(st.garrison, q.u, q.n, Math.min(0.5, drill));
      if (isPlayer(ctrl(st))) notify(`${q.n} ${UNITS[q.u].name} have finished training in ${st.name}.`, "military", { sid: st.id });
    }
  }
}

/* Move troops from a garrison into an army (new or present). */
export function raiseArmy(kid, st, take, commander = null) {
  const here = G.s.armies.find((a) => a.kingdom === kid && Math.hypot(a.x - st.x - 0.5, a.y - st.y - 0.5) < 1.2 && !a.fleet);
  const a = here || makeArmy(kid, st.x + 0.5, st.y + 0.5, {}, commander);
  for (const u in take) {
    const n = Math.min(take[u], st.garrison[u] ? st.garrison[u].n : 0);
    if (n <= 0) continue;
    addUnits(a.units, u, n, st.garrison[u].xp);
    st.garrison[u].n -= n;
    if (!st.garrison[u].n) delete st.garrison[u];
  }
  if (!armySize(a)) { G.s.armies.splice(G.s.armies.indexOf(a), 1); return null; }
  a.home = a.home || st.id;
  return a;
}
export function garrisonArmy(a, st, take = null) {
  for (const u in a.units) {
    const n = take ? Math.min(take[u] || 0, a.units[u].n) : a.units[u].n;
    if (n <= 0) continue;
    addUnits(st.garrison, u, n, a.units[u].xp);
    a.units[u].n -= n;
    if (!a.units[u].n) delete a.units[u];
  }
  if (!armySize(a)) disband(a, true);
}
export function splitArmy(a, take) {
  const b = makeArmy(a.kingdom, a.x, a.y, {}, null);
  for (const u in take) {
    const n = Math.min(take[u], a.units[u] ? a.units[u].n : 0);
    if (n <= 0) continue;
    addUnits(b.units, u, n, a.units[u].xp);
    a.units[u].n -= n;
    if (!a.units[u].n) delete a.units[u];
  }
  b.food = a.food; b.morale = a.morale;
  if (!armySize(b)) { disband(b, true); return null; }
  if (!armySize(a)) disband(a, true);
  return b;
}
export function mergeArmies(a, b) {
  for (const u in b.units) addUnits(a.units, u, b.units[u].n, b.units[u].xp);
  a.food = Math.min(a.food, b.food); a.morale = (a.morale + b.morale) / 2;
  disband(b, true);
}
export function disband(a, silent = false) {
  const s = G.s;
  const i = s.armies.indexOf(a);
  if (i >= 0) s.armies.splice(i, 1);
  if (a.fleet != null) { const f = FL(a.fleet); if (f) f.cargo = f.cargo.filter((x) => x !== a.id); }
  for (const sg of s.sieges) sg.armies = sg.armies.filter((x) => x !== a.id);
  // the men go home: manpower returns to the nearest own settlement
  if (!silent) {
    const home = a.home != null ? ST(a.home) : null;
    if (home && home.owner === a.kingdom) home.manpower += armySize(a) * 0.7;
  }
  emit("armies");
}

/* ---------------- Movement ---------------- */
export function landCost(i) {
  const w = G.world;
  if (w.h[i] <= 0) return Infinity;
  const b = w.biome[i];
  let c = MOVE_COST[b];
  if (c >= 99) return Infinity;
  if (w.road[i]) c = 0.42;
  if (w.river[i] && !w.bridge[i]) c += 1.6 + w.river[i];
  return c;
}
export function orderMove(a, tx, ty, task = null) {
  const w = G.world;
  const sx = Math.floor(a.x), sy = Math.floor(a.y);
  tx = clamp(Math.floor(tx), 0, W - 1); ty = clamp(Math.floor(ty), 0, w.H - 1);
  if (a.fleet != null) return "The army is at sea: order its fleet, or land it";
  if (w.h[idx(tx, ty)] <= 0) return "Armies can't walk on water. Embark them on a fleet.";
  const p = findPath(W, w.H, idx(sx, sy), idx(tx, ty), landCost, 70000, 0.42);
  if (!p) return "No land route: across the sea you'll need a fleet";
  a.path = p.cells; a.pathI = 0; a.dest = { x: tx, y: ty };
  a.task = task || { type: "move" };
  if (a.siegeId != null) leaveSiege(a);
  a.inTown = null;
  return null;
}
export function armySpeed(a) {
  let slow = 9;
  for (const u in a.units) if (a.units[u].n > 0) slow = Math.min(slow, UNITS[u].spd);
  if (slow === 9) slow = 1;
  const k = K(a.kingdom);
  let v = 2.1 * slow * (1 + skill(CH(a.commander), "mar") * 0.01);
  if (seasonIdx(G.s.day) === 3) v *= 0.75;
  const wt = G.s.weather.type;
  if (wt === "snow") v *= 0.7; else if (wt === "rain" || wt === "storm") v *= 0.85;
  if (a.food <= 0) v *= 0.8;
  if (k.laws.faith === "zealotry") v *= 1.03;
  return v;
}
export function dailyArmies() {
  const s = G.s, w = G.world;
  for (const a of s.armies.slice()) {
    if (a.fleet != null) { const f = FL(a.fleet); if (f) { a.x = f.x; a.y = f.y; } continue; }
    // intercept: re-path to the target army every few days
    if (a.task.type === "intercept") {
      const t = AR(a.task.target);
      if (!t || t.fleet != null) a.task = { type: "idle" };
      else if (s.day % 3 === 0 || !a.path) { const keep = a.task; orderMove(a, t.x, t.y, keep); }
    }
    if (a.path && a.pathI < a.path.length - 1) {
      let budget = armySpeed(a);
      while (budget > 0 && a.pathI < a.path.length - 1) {
        const next = a.path[a.pathI + 1];
        const c = landCost(next);
        if (!(c < Infinity)) { a.path = null; break; }
        const step = Math.min(1, budget / c);
        const nx = (next % W) + 0.5, ny = ((next / W) | 0) + 0.5;
        if (step >= 1) { a.x = nx; a.y = ny; a.pathI++; budget -= c; }
        else { a.x += (nx - a.x) * step; a.y += (ny - a.y) * step; budget = 0; }
      }
      a.moving = true;
      if (a.path && a.pathI >= a.path.length - 1) arrive(a);
    } else a.moving = false;
    supply(a);
  }
}
function arrive(a) {
  a.path = null; a.moving = false;
  const t = a.task;
  if (t.type === "siege") { const st = ST(t.sid); if (st && hostile(a.kingdom, ctrl(st))) G.s.siegeRequests.push([a.id, st.id]); else a.task = { type: "idle" }; }
  else if (t.type === "station") { a.inTown = t.sid; a.task = { type: "idle" }; }
  else if (t.type === "raid") { a.task = { type: "raiding", sid: t.sid, days: 10 }; }
  else if (t.type === "embark") G.s.embarkRequests.push([a.id, t.fleet]);
  else if (t.type !== "intercept" && t.type !== "campaign") a.task = { type: "idle" };
  if (isPlayer(a.kingdom) && t.type === "move") notify(`${a.name} has arrived.`, "military", { army: a.id });
  if (isPlayer(a.kingdom) && t.type === "visit") { if (t.sid != null) a.inTown = t.sid; notify(`${a.name} has reached ${t.label}.`, "discover", t.poi != null ? { poi: t.poi } : t.sid != null ? { sid: t.sid } : { army: a.id }); }
}

/* ---------------- Supply ---------------- */
export function provinceAt(x, y) { const i = idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(y), 0, G.world.H - 1)); return G.world.prov[i]; }
export function supplyStatus(a) {
  const p = provinceAt(a.x, a.y);
  if (p < 0) return "sea";
  const st = ST(p), c = ctrl(st);
  if (c === a.kingdom || K(a.kingdom).allies.includes(c) || K(c).overlord === a.kingdom || K(a.kingdom).overlord === c) return "friendly";
  // supply line: a friendly depot (settlement or camp) within 12 cells over land
  for (const o of G.s.settlements) if (ctrl(o) === a.kingdom && !o.siege && dist(o.x, o.y, a.x, a.y) < 12) return "line";
  for (const cp of G.s.camps) if (cp.kingdom === a.kingdom && dist(cp.x, cp.y, a.x, a.y) < 8 && cp.food > 0) return "camp";
  return hostile(a.kingdom, c) ? "enemy" : "neutral";
}
function supply(a) {
  const n = armySize(a);
  if (!n) { disband(a, true); return; }
  if (a.bandit != null) { a.supply = "camp"; return; } // outlaws live off their camp (and the country around: see poi.js)
  const status = supplyStatus(a);
  a.supply = status;
  const k = K(a.kingdom);
  const need = n * 0.025;
  if (status === "friendly" || status === "line") {
    const p = provinceAt(a.x, a.y);
    const src = p >= 0 && ctrl(ST(p)) === a.kingdom ? ST(p) : G.s.settlements.filter((o) => ctrl(o) === a.kingdom && !o.siege).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
    const rate = status === "line" ? 2 : 6;
    if (src && a.food < 60 && src.stock.food > need * rate + src.pop * 0.02) { src.stock.food -= need * rate; a.food = Math.min(60, a.food + rate - 1); }
    else a.food -= status === "line" ? 0.5 : 0;
  } else if (status === "camp") {
    const cp = G.s.camps.find((c) => c.kingdom === a.kingdom && dist(c.x, c.y, a.x, a.y) < 8 && c.food > 0);
    const t = Math.min(cp.food, need * 3);
    cp.food -= t; a.food = Math.min(60, a.food + t / need - 1);
  } else {
    a.food -= 1;
    // forage the countryside (poor in winter, ruins the province)
    const p = provinceAt(a.x, a.y);
    if (p >= 0 && !a.moving) {
      const st = ST(p);
      const gain = (seasonIdx(G.s.day) === 3 ? 0.15 : 0.6) * (1 - st.dev) * Math.min(1, 1500 / n);
      a.food += gain;
      if (hostile(a.kingdom, ctrl(st))) st.dev = Math.min(1, st.dev + 0.004 * n / 500);
    }
  }
  a.food = Math.max(0, Math.min(90, a.food));
  // morale and attrition
  const base = avgMorale(a);
  if (a.food <= 0) {
    a.morale = Math.max(0.05, a.morale - 0.03);
    for (const u in a.units) a.units[u].n = Math.max(0, Math.floor(a.units[u].n * 0.985));
    if (isPlayer(a.kingdom) && G.s.day % 7 === 0) notify(`${a.name} is starving! Men are deserting.`, "bad", { army: a.id });
  } else {
    const pay = k.gold >= 0 ? 1 : 0.3;
    a.morale = clamp(a.morale + (base * pay + (a.title ? 0.08 : 0) - a.morale) * 0.05, 0.05, 1.2);
  }
  const p = provinceAt(a.x, a.y);
  if (p >= 0) {
    const b = G.world.biome[idx(Math.floor(a.x), Math.floor(a.y))];
    if (seasonIdx(G.s.day) === 3 && (b === 8 || b === 12 || b === 6) && G.rng.chance(0.3)) for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * 0.995);
  }
  // raiding
  if (a.task.type === "raiding") {
    const st = ST(a.task.sid);
    if (!st || !hostile(a.kingdom, ctrl(st))) { a.task = { type: "idle" }; return; }
    st.dev = Math.min(1, st.dev + 0.05);
    const loot = Math.min(st.stock.food * 0.05, 30);
    st.stock.food -= loot; a.food = Math.min(90, a.food + loot / Math.max(1, need));
    income(k, "Plunder", st.pop * 0.004 * (1 - st.dev * 0.5));
    st.happy = Math.max(0, st.happy - 0.5);
    if (--a.task.days <= 0) {
      a.task = { type: "idle" };
      chron(`${a.name} of ${k.name} has ravaged the lands of ${st.name}.`, "war", [a.kingdom, ctrl(st)]);
      const w = warBetween(a.kingdom, ctrl(st));
      if (w) addScore(w, a.kingdom, 3);
    }
  }
}
export function avgMorale(a) {
  let t = 0, n = 0;
  for (const u in a.units) { t += UNITS[u].mor * a.units[u].n * (1 + a.units[u].xp * 0.3); n += a.units[u].n; }
  const k = K(a.kingdom);
  let m = n ? t / n : 0.6;
  m += skill(CH(a.commander), "mar") * 0.01 + (k.laws.faith === "zealotry" ? 0.1 : 0) + councilSkill(k, "marshal") * 0.005;
  if (a.commander != null && CH(a.commander) && CH(a.commander).id === k.ruler) m += 0.08;
  return clamp(m, 0.2, 1.2);
}

/* ---------------- Fog of war ---------------- */
export function eyes(kid) {
  const out = [];
  const k = K(kid);
  const spy = councilSkill(k, "spymaster");
  for (const st of G.s.settlements) if (ctrl(st) === kid || k.allies.includes(ctrl(st))) out.push([st.x, st.y, 7 + spy * 0.3 + bcount(st, "tavern") * 3 + bcount(st, "tower")]);
  for (const a of G.s.armies) if (a.kingdom === kid || k.allies.includes(a.kingdom)) {
    let r = 7;
    if (a.units.hobelar) r += 5;
    out.push([a.x, a.y, r]);
  }
  for (const f of G.s.fleets) if (f.kingdom === kid) out.push([f.x, f.y, 9]);
  for (const sc of G.s.scouts || []) if (sc.kingdom === kid) out.push([sc.x, sc.y, 10]);
  for (const e of poiEyes(kid)) out.push(e);
  return out;
}
export function computeVisibility() {
  const kid = G.s.player.kid;
  const E = eyes(kid);
  const vis = (x, y) => E.some(([ex, ey, r]) => (ex - x) * (ex - x) + (ey - y) * (ey - y) < r * r);
  for (const a of G.s.armies) a.seen = a.kingdom === kid || K(kid).allies.includes(a.kingdom) || vis(a.x, a.y);
  for (const f of G.s.fleets) f.seen = f.kingdom === kid || K(kid).allies.includes(f.kingdom) || vis(f.x, f.y);
  for (const st of G.s.settlements) st.seen = vis(st.x, st.y);
}
/* What the player knows about a number they can't see: a range, narrowed by the spymaster. */
export function estimate(n, seen) {
  if (seen) return { lo: n, hi: n, exact: true, text: Math.round(n).toLocaleString("en-US") };
  const spy = councilSkill(K(G.s.player.kid), "spymaster");
  const err = clamp(0.5 - spy * 0.02, 0.1, 0.5);
  const r = (v) => Math.max(0, Math.round(v / 50) * 50);
  return { lo: r(n * (1 - err)), hi: r(n * (1 + err)), exact: false, text: `~${r(n * (1 - err)).toLocaleString("en-US")}–${r(n * (1 + err)).toLocaleString("en-US")}` };
}
export function sendScouts(kid, from, tx, ty) {
  const k = K(kid);
  if (k.gold < 40) return "Scouting costs 40 gold";
  k.gold -= 40;
  G.s.scouts = G.s.scouts || [];
  G.s.scouts.push({ kingdom: kid, x: from.x + 0.5, y: from.y + 0.5, tx: tx + 0.5, ty: ty + 0.5, days: 40 });
  return null;
}
export function dailyScouts() {
  G.s.scouts = (G.s.scouts || []).filter((sc) => {
    const d = dist(sc.x, sc.y, sc.tx, sc.ty);
    if (d > 0.5) { const v = Math.min(4, d); sc.x += (sc.tx - sc.x) / d * v; sc.y += (sc.ty - sc.y) / d * v; }
    return --sc.days > 0;
  });
}

/* ---------------- Battles ---------------- */
export function power(units, opts = {}) {
  let p = 0;
  for (const u in units) {
    const d = UNITS[u], n = units[u].n;
    p += n * (d.atk + d.def * 0.8 + d.rng * 0.9 + d.chg * 0.35 + d.hp * 0.15) * (1 + units[u].xp * 0.5) * (opts.naval && d.naval ? d.naval : 1);
  }
  return p;
}
function comp(units) {
  const c = { inf: 0, rng: 0, cav: 0, sup: 0, n: 0 };
  for (const u in units) { c[UNITS[u].cls] += units[u].n; c.n += units[u].n; }
  return c;
}
/* Auto-resolve between two groups of units. ctx: {terrain, river, walls, naval, aCmd, bCmd, aMor, bMor, gate}
   Returns { winner: "a"|"b", aLoss: {u:n}, bLoss: {u:n}, rounds, log } and mutates the unit tables. */
export function resolveBattle(A, B, ctx = {}) {
  const sideA = { units: A, mor: ctx.aMor ?? 0.8, cmd: ctx.aCmd || 0, loss: {} };
  const sideB = { units: B, mor: ctx.bMor ?? 0.8, cmd: ctx.bCmd || 0, loss: {} };
  const startA = unitsSize(A), startB = unitsSize(B);
  const log = [];
  let round;
  for (round = 0; round < 10; round++) {
    const ca = comp(A), cb = comp(B);
    if (!ca.n || !cb.n) break;
    const dA = dealt(sideA, cb, round, ctx, true), dB = dealt(sideB, ca, round, ctx, false);
    const kb = inflict(sideB, dA, cb), ka = inflict(sideA, dB, ca);
    sideA.mor -= (ka / Math.max(1, ca.n)) * 2.1 + 0.015;
    sideB.mor -= (kb / Math.max(1, cb.n)) * 2.1 + 0.015;
    if (ctx.walls) sideB.mor += 0.015 * ctx.walls;
    if (round === 0) log.push(`The armies close: ${ca.n} against ${cb.n}.`);
    if (sideA.mor < 0.3 || sideB.mor < 0.3) break;
  }
  const ca = comp(A), cb = comp(B);
  let winner = sideA.mor - (ca.n ? 0 : 9) > sideB.mor - (cb.n ? 0 : 9) ? "a" : "b";
  if (!cb.n && ca.n) winner = "a";
  if (!ca.n && cb.n) winner = "b";
  // pursuit by the winner's cavalry
  const [win, lose, lc] = winner === "a" ? [ca, sideB, cb] : [cb, sideA, ca];
  const chase = Math.min(lc.n * 0.35, win.cav * 0.6 + win.n * 0.04) * (ctx.walls ? 0.2 : 1);
  inflict(lose, chase, lc, true);
  return { winner, aLoss: sideA.loss, bLoss: sideB.loss, rounds: round + 1, aStart: startA, bStart: startB, aMor: sideA.mor, bMor: sideB.mor, log };
}
function dealt(side, enemy, round, ctx, isA) {
  let d = 0;
  const units = side.units;
  for (const u in units) {
    const U = UNITS[u], n = units[u].n;
    if (!n) continue;
    let melee = U.atk + (round === 0 ? U.chg * (ctx.terrain === "forest" ? 0.4 : 1) : U.chg * 0.15);
    let ranged = U.rng * (round < 3 ? 1 : 0.35);
    if (U.cls === "cav" && enemy.rng) melee *= 1 + 0.6 * (enemy.rng / enemy.n);
    if (U.antiCav && enemy.cav) melee *= 1 + (U.antiCav - 1) * (enemy.cav / enemy.n);
    if (U.pierce) ranged *= U.pierce;
    if (ctx.naval) melee *= U.naval || (U.cls === "cav" ? 0.3 : 0.8);
    if (ctx.walls && !isA && U.cls === "rng") ranged *= 1.4 + (ctx.towers || 0) * 0.15;
    if (ctx.walls && isA) melee *= ctx.breach ? 0.85 : ctx.ladders ? 0.55 : 0.25;
    if (ctx.river && isA) melee *= 0.8;
    if (ctx.terrain === "hills" && !isA) melee *= 1.15;
    // the approach each side chose before the battle (see warcommand.js APPROACHES)
    const app = isA ? ctx.aApp : ctx.bApp, opp = isA ? ctx.bApp : ctx.aApp;
    if (app === "flank" && U.cls === "cav") melee *= round < 2 ? 1.4 : 1.05;
    if (app === "flank" && U.cls !== "cav") melee *= 0.95;
    if (app === "hold") { ranged *= 1.2; melee *= 0.95; }
    if (app === "skirmish") { ranged *= round < 3 ? 1.4 : 1.1; melee *= 0.85; }
    if (opp === "hold" && U.cls !== "rng") melee *= 0.88;
    d += n * (melee + ranged) * (1 + units[u].xp * 0.5);
  }
  return d * 0.05 * (1 + side.cmd * 0.025) * clamp(side.mor + 0.25, 0.4, 1.3) * (0.9 + G.rng.next() * 0.2);
}
function inflict(side, dmg, c, pursuit = false) {
  const units = side.units;
  let total = 0, wsum = 0;
  for (const u in units) { const U = UNITS[u]; wsum += units[u].n * (U.cls === "cav" && !pursuit ? 0.75 : 1); }
  if (!wsum) return 0;
  let killed = 0;
  for (const u in units) {
    const U = UNITS[u], n = units[u].n;
    const share = (n * (U.cls === "cav" && !pursuit ? 0.75 : 1)) / wsum;
    const k = pursuit ? Math.min(n, Math.round(dmg * share)) : Math.min(n, Math.round((dmg * share) / (U.hp * (1 + U.def * 0.12)) * 10));
    units[u].n -= k; killed += k;
    side.loss[u] = (side.loss[u] || 0) + k;
    total += k;
  }
  for (const u in units) if (units[u].n <= 0) delete units[u];
  return total;
}
export function addXp(units, v) { for (const u in units) units[u].xp = Math.min(1, units[u].xp + v); }

/* A field battle between armies (each list are armies on one side). */
export function fieldBattle(attackers, defenders, where, extra = {}) {
  const s = G.s;
  const A = {}, B = {};
  for (const a of attackers) for (const u in a.units) addUnits(A, u, a.units[u].n, a.units[u].xp);
  for (const a of defenders) for (const u in a.units) addUnits(B, u, a.units[u].n, a.units[u].xp);
  const i = idx(clamp(Math.floor(where.x), 0, W - 1), clamp(Math.floor(where.y), 0, G.world.H - 1));
  const b = G.world.biome[i];
  const ctx = {
    terrain: b === 7 || b === 8 ? "hills" : b === 5 || b === 6 ? "forest" : "open", river: !!G.world.river[i],
    aCmd: Math.max(...attackers.map((a) => skill(CH(a.commander), "mar")), 0), bCmd: Math.max(...defenders.map((a) => skill(CH(a.commander), "mar")), 0),
    aMor: avg(attackers.map((a) => a.morale)), bMor: avg(defenders.map((a) => a.morale)),
    aApp: extra.aApp || null, bApp: extra.bApp || null,
  };
  const r = resolveBattle(A, B, ctx);
  r.terrain = ctx.terrain; r.river = ctx.river;
  applyResult(attackers, A, r.aLoss);
  applyResult(defenders, B, r.bLoss);
  afterBattle(attackers, defenders, r, where);
  return r;
}
const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0.7);
/* Spread the merged losses back over the armies, proportionally. */
export function applyResult(armies, merged, loss) {
  for (const u in loss) {
    let total = 0;
    for (const a of armies) total += a.units[u] ? a.units[u].n : 0;
    let left = loss[u];
    for (const a of armies) {
      if (!a.units[u]) continue;
      const k = Math.min(a.units[u].n, Math.round((loss[u] * a.units[u].n) / Math.max(1, total)));
      a.units[u].n -= k; left -= k;
      if (a.units[u].n <= 0) delete a.units[u];
    }
    for (const a of armies) { if (left <= 0) break; if (a.units[u]) { const k = Math.min(left, a.units[u].n); a.units[u].n -= k; left -= k; if (!a.units[u].n) delete a.units[u]; } }
  }
}
export function afterBattle(winnersOrA, losersOrB, r, where, siegeName = null) {
  const s = G.s;
  const [W1, L1] = r.winner === "a" ? [winnersOrA, losersOrB] : [losersOrB, winnersOrA];
  const wl = r.winner === "a" ? r.aLoss : r.bLoss, ll = r.winner === "a" ? r.bLoss : r.aLoss;
  const wk = W1.length ? W1[0].kingdom : null, lk = L1.length ? L1[0].kingdom : null;
  const lost = (o) => Object.values(o).reduce((x, y) => x + y, 0);
  for (const a of W1) { a.morale = Math.min(1.2, a.morale + 0.1); addXp(a.units, 0.06); }
  for (const a of L1) {
    a.morale = a.title ? 0.38 : 0.25; addXp(a.units, 0.03);
    // retreat towards home
    const home = G.s.settlements.filter((o) => ctrl(o) === a.kingdom && !o.siege).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
    if (home && a.fleet == null) orderMove(a, home.x, home.y, { type: "station", sid: home.id });
    if (a.siegeId != null) leaveSiege(a);
  }
  for (const a of W1.concat(L1)) if (!armySize(a)) disband(a, true);
  // commanders
  for (const a of L1) {
    const c = CH(a.commander);
    if (!c || !c.alive) continue;
    const roll = G.rng.next() * (20 + skill(c, "prw"));
    if (roll < 3) { die(c, "in battle"); chron(`${cname(c.id)} fell in battle.`, "death", [a.kingdom]); }
    else if (roll < 6) { c.wounds = Math.min(3, c.wounds + 1); if (isPlayer(a.kingdom)) notify(`${cname(c.id)} was wounded.`, "bad"); }
  }
  for (const a of W1) { const c = CH(a.commander); if (c) c.renown = (c.renown || 0) + Math.min(60, lost(ll) / 40); }
  const wsz = W1.reduce((x, a) => x + armySize(a), 0);
  const total = lost(wl) + lost(ll);
  const placeName = siegeName || nearName(where);
  if (wk != null && lk != null) for (const a of W1) if (armySize(a)) battleHonour(a, placeName);
  if (wk != null && lk != null) {
    const war = warBetween(wk, lk);
    if (war) { addScore(war, wk, clamp(lost(ll) / 60 + 2, 2, 25)); war.losses = war.losses || {}; war.losses[lk] = (war.losses[lk] || 0) + lost(ll); war.losses[wk] = (war.losses[wk] || 0) + lost(wl); }
    K(lk).exhaustion = Math.min(100, K(lk).exhaustion + lost(ll) / 200);
    K(wk).exhaustion = Math.min(100, K(wk).exhaustion + lost(wl) / 300);
    income(K(wk), "Plunder", lost(ll) * 0.6);
    const text = `Battle of ${placeName}: ${kname(wk)} defeats ${kname(lk)}. ${total.toLocaleString("en-US")} fell.`;
    chron(text, "battle", [wk, lk]);
    deed(wk, "won"); deed(lk, "lost");
    if (isPlayer(wk)) G.s.stats.battlesWon++;
    if (isPlayer(lk)) G.s.stats.battlesLost++;
    s.battles.push({ day: s.day, x: where.x, y: where.y, name: "Battle of " + placeName, winner: wk, loser: lk, dead: total, wsz });
    if (s.battles.length > 80) s.battles.shift();
  }
  emit("battle", { where, r });
}
/* Battle honours: an army remembers where it won, and after three victories the soldiers give it a
   name of their own, which steadies it (it rallies faster and breaks less badly) */
const EPITHETS = ["the Iron Host", "the Unbroken", "the Old Guard", "the Red Company", "the Lions", "the Grey Wolves", "the Hammer", "the Ever-Victorious", "the Black Banners", "the Shield Wall", "the Thunder", "the Stags"];
export function battleHonour(a, place) {
  a.honours = (a.honours || []).concat(place).slice(-8);
  a.wins = (a.wins || 0) + 1;
  if (a.title || a.wins < 3) return;
  const used = new Set(G.s.armies.filter((o) => o.kingdom === a.kingdom && o.title).map((o) => o.title));
  const free = EPITHETS.filter((e) => !used.has(e));
  a.title = free.length ? G.rng.pick(free) : "the Veterans";
  if (isPlayer(a.kingdom)) {
    notify(`🎖 After ${a.wins} victories the men of ${a.name} call themselves ${a.title}. They will rally faster and hold harder.`, "good", { army: a.id });
    chron(`${a.name} wins its third field at ${place}; the soldiers name themselves ${a.title}.`, "feat", [a.kingdom]);
  }
}
export function nearName(p) {
  let best = null, bd = 1e9;
  for (const st of G.s.settlements) { const d = dist(st.x, st.y, p.x, p.y); if (d < bd) { bd = d; best = st; } }
  return best ? best.name : "the field";
}
export function addScore(war, kid, v) {
  const side = war.attackers.includes(kid) ? 1 : -1;
  war.score = clamp(war.score + side * v, -100, 100);
}

/* Find hostile armies that meet each day. Player battles wait for a decision. */
export function detectEncounters() {
  const s = G.s, out = [];
  const A = s.armies.filter((a) => a.fleet == null && armySize(a) > 0);
  const done = new Set();
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j];
    if (done.has(a.id) || done.has(b.id)) continue;
    if (!hostile(a.kingdom, b.kingdom)) continue;
    if (dist(a.x, a.y, b.x, b.y) > 1.3) continue;
    // whoever is moving into the other attacks
    const [att, def] = a.moving && !b.moving ? [a, b] : b.moving && !a.moving ? [b, a] : [a, b];
    const atts = A.filter((x) => x.kingdom === att.kingdom && dist(x.x, x.y, def.x, def.y) < 1.6);
    const defs = A.filter((x) => (x.kingdom === def.kingdom || K(def.kingdom).allies.includes(x.kingdom)) && dist(x.x, x.y, def.x, def.y) < 1.6);
    atts.forEach((x) => done.add(x.id)); defs.forEach((x) => done.add(x.id));
    out.push({ attackers: atts, defenders: defs, where: { x: (att.x + def.x) / 2, y: (att.y + def.y) / 2 } });
  }
  return out;
}

export function leaveSiege(a) {
  const sg = G.s.sieges.find((x) => x.id === a.siegeId);
  if (sg) sg.armies = sg.armies.filter((id) => id !== a.id);
  a.siegeId = null;
}

export const UNIT_ICON = { inf: "🛡", rng: "🏹", cav: "🐎", sup: "🔧" };
export { BUILDINGS, inb };
