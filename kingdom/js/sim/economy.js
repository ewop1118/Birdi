/* Sovereign · sim/economy.js
   The medieval economy. Every settlement keeps its own stockpile of twelve goods. Buildings produce
   and convert goods each day (scaled by land, season, workers, devastation and sieges); people and
   garrisons eat; prices follow local supply and demand; merchants carry goods between neighbouring
   markets; the crown collects taxes, trade income, tariffs and route profits each month and pays
   armies, fleets, garrisons and the court. */
import { deed } from "./bynames.js";
import { BUILDINGS, RES, RES_INFO, LAWS, UNITS, SHIPS } from "../data/defs.js";
import { clamp } from "../core/util.js";
import { G, K, ST, CH, ctrl, heldBy, seasonIdx, chron, notify, isPlayer, atWar, hostile, emit } from "./state.js";
import { bcount, has, housing, storage, connected, invalidateRoads, placeError, autoSpot, isPerimeter, grid } from "./city.js";
import { skill } from "./chars.js";
import { builtText } from "../data/writing.js";
import { charterFx } from "./charters.js";

export const lawVal = (k, key) => {
  let v = 0;
  for (const cat in k.laws) { const o = LAWS[cat] && LAWS[cat].opts[k.laws[cat]]; if (o && o[key]) v += o[key]; }
  return v;
};
export const modSum = (list, key) => (list || []).reduce((a, m) => a + (m.key === key ? m.v : 0), 0);
export const councilSkill = (k, seat) => (k.council[seat] != null && CH(k.council[seat]) && CH(k.council[seat]).alive ? skill(CH(k.council[seat]), { chancellor: "dip", marshal: "mar", steward: "ste", spymaster: "int", chaplain: "lea", admiral: "sea" }[seat]) : 0);
export function addMod(target, key, v, days, why) { (target.mods = target.mods || []).push({ key, v, left: days, why }); }

const SEASON_FOOD = [1.0, 1.2, 1.4, 0.3];
const SEASON_FISH = [1.0, 1.15, 1.0, 0.6];

export function income(k, cat, v) { k.month.inc[cat] = (k.month.inc[cat] || 0) + v; k.gold += v; }
export function expense(k, cat, v) { k.month.exp[cat] = (k.month.exp[cat] || 0) + v; k.gold -= v; }

/* ---------------- Goods across the realm ---------------- */
export function realmStock(kid, res) {
  let n = 0;
  for (const st of G.s.settlements) if (ctrl(st) === kid) n += st.stock[res] || 0;
  return n;
}
export function canAfford(kid, cost, mult = 1) {
  const k = K(kid);
  for (const r in cost) {
    const need = cost[r] * mult;
    if (r === "gold") { if (k.gold < need) return false; }
    else if (realmStock(kid, r) < need - 1e-6) return false;
  }
  return true;
}
export function missing(kid, cost, mult = 1) {
  const out = [];
  const k = K(kid);
  for (const r in cost) {
    const need = cost[r] * mult;
    const have = r === "gold" ? k.gold : realmStock(kid, r);
    if (have < need - 1e-6) out.push(`${Math.ceil(need - have)} ${r === "gold" ? "gold" : RES_INFO[r].name.toLowerCase()}`);
  }
  return out;
}
/* Take goods, nearest settlement first (shipping inside the realm is free but slow; we abstract it). */
export function pay(kid, cost, mult = 1, nearSid = null, cat = "Construction") {
  const k = K(kid);
  for (const r in cost) {
    let need = cost[r] * mult;
    if (r === "gold") { expense(k, cat, need); continue; }
    const list = G.s.settlements.filter((st) => ctrl(st) === kid);
    if (nearSid != null) { const o = ST(nearSid); list.sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y)); }
    for (const st of list) {
      if (need <= 0) break;
      const t = Math.min(st.stock[r], need);
      st.stock[r] -= t; need -= t;
    }
  }
}

/* ---------------- Construction ---------------- */
export function buildCost(kid, t, lvl = 1) {
  const d = BUILDINGS[t], k = K(kid);
  const m = (1 + (lvl - 1) * 0.6) * (1 - Math.min(0.25, councilSkill(k, "steward") * 0.012));
  const out = {};
  for (const r in d.cost) out[r] = Math.round(d.cost[r] * m);
  return out;
}
export function buildDays(st, t, lvl = 1) {
  const d = BUILDINGS[t];
  return Math.max(1, Math.round(d.days * (1 + (lvl - 1) * 0.4) * (st.stock.tools > 5 ? 0.75 : 1)));
}
export function canBuild(kid, st, t, x, y) {
  const d = BUILDINGS[t];
  if (!d) return "Unknown";
  if (st.owner !== kid || st.occ != null) return "Not under your control";
  if (st.siege) return "Under siege";
  if (d.needsDeposit && !st.deposits.includes(d.needsDeposit)) return `Needs ${d.needsDeposit} in the province`;
  if (d.coast && !st.coastal) return "Needs a coast";
  if (d.notVillage && st.type === "village") return "Towns and cities only";
  if (d.needs) for (const n of d.needs) if (!st.b.some((b) => b.t === n)) return `Needs ${BUILDINGS[n].name}`;
  if (isPerimeter(t) || t === "keep" || t === "palace" || t === "cathedral") {
    const ex = st.b.find((b) => b.t === t);
    if (ex && t !== "tower") return ex.prog ? "Already under construction" : ex.lvl >= d.max ? "Fully built" : "Upgrade it instead";
    if (t === "tower" && st.b.filter((b) => b.t === "tower").reduce((a, b) => a + b.lvl, 0) >= d.max) return "No room for more towers";
  }
  if (!isPerimeter(t)) {
    const e = placeError(st, t, x, y);
    if (e) return e;
  }
  if (!canAfford(kid, buildCost(kid, t))) return "Can't afford: " + missing(kid, buildCost(kid, t)).join(", ");
  return null;
}
export function startBuild(kid, st, t, x, y) {
  const err = canBuild(kid, st, t, x, y);
  if (err) return err;
  pay(kid, buildCost(kid, t), 1, st.id);
  if (t === "tower") {
    const ex = st.b.find((b) => b.t === "tower" && !b.prog);
    if (ex) { ex.lvl++; ex.prog = buildDays(st, t); ex.upg = true; return null; }
  }
  st.b.push({ t, x: isPerimeter(t) ? -1 : x, y: isPerimeter(t) ? -1 : y, lvl: 1, prog: buildDays(st, t), total: buildDays(st, t) });
  return null;
}
export function canUpgrade(kid, st, b) {
  const d = BUILDINGS[b.t];
  if (b.prog) return "Under construction";
  if (b.lvl >= d.max) return "Fully upgraded";
  if (st.owner !== kid || st.occ != null) return "Not under your control";
  if (st.siege) return "Under siege";
  const c = buildCost(kid, b.t, b.lvl + 1);
  if (!canAfford(kid, c)) return "Can't afford: " + missing(kid, c).join(", ");
  return null;
}
export function upgrade(kid, st, b) {
  const e = canUpgrade(kid, st, b);
  if (e) return e;
  pay(kid, buildCost(kid, b.t, b.lvl + 1), 1, st.id);
  b.lvl++; b.prog = buildDays(st, b.t, b.lvl); b.total = b.prog; b.upg = true;
  return null;
}
export function demolish(st, b) {
  st.b.splice(st.b.indexOf(b), 1);
  // refund a little timber and stone
  st.stock.wood += 5; st.stock.stone += 5;
}

/* ---------------- Daily settlement economy ---------------- */
export function dailyEconomy() {
  const s = G.s, si = seasonIdx(s.day);
  for (const st of s.settlements) {
    const k = K(st.owner), ctl = K(ctrl(st));
    const prod = {}, cons = {};
    const add = (r, v) => { st.stock[r] = (st.stock[r] || 0) + v; prod[r] = (prod[r] || 0) + v; };
    const take = (r, v) => { const t = Math.min(st.stock[r] || 0, v); st.stock[r] -= t; cons[r] = (cons[r] || 0) + t; return t; };
    // workers
    let need = 0;
    for (const b of st.b) if (!b.prog && BUILDINGS[b.t].workers) need += BUILDINGS[b.t].workers * b.lvl;
    const work = clamp((st.pop * 0.55) / Math.max(1, need), 0.2, 1) * (1 + lawVal(k, "work")) * (1 - st.dev * 0.7) * (1 + modSum(st.mods, "prod"));
    const foodCh = 1 + charterFx(st, "food");
    const sieged = !!st.siege;
    const millB = 1 + bcount(st, "mill") * BUILDINGS.mill.farmBoost;
    const drought = modSum(s.events.mods, "drought") && st.terrain.fert < 2 ? 0.5 : 1;
    for (const b of st.b) {
      if (b.prog || !connected(st, b)) continue;
      const d = BUILDINGS[b.t], L = b.lvl * work;
      if (d.prod) for (const r in d.prod) {
        let v = d.prod[r] * L;
        if (b.t === "farm") v *= (0.45 + st.terrain.fert * 0.75) * SEASON_FOOD[si] * millB * (1 + lawVal(k, "food")) * drought * (sieged ? 0 : 1) * foodCh;
        if (b.t === "pasture") v *= (0.7 + st.terrain.fert * 0.4) * (sieged ? 0.2 : 1);
        if (b.t === "fishery") v *= SEASON_FISH[si] * (st.blockaded ? 0.1 : 1) * (G.s.weather.type === "storm" ? 0.4 : 1) * foodCh;
        if (b.t === "lumber") v *= 0.5 + st.terrain.forest * 2;
        if (b.t === "quarry") v *= 0.5 + st.terrain.hills * 2.2 + (st.deposits.includes("stone") ? 0.5 : 0);
        if (b.t === "mine") v *= 0.8 + st.terrain.hills * 1.5;
        if (b.t === "guild") v *= 1 + (st.deposits.some((x) => ["wine", "spice", "silk", "dyes", "furs", "amber", "silver"].includes(x)) ? 0.8 : 0);
        add(r, v);
      }
      if (d.conv) {
        let f = L;
        for (const r in d.conv.in) f = Math.min(f, (st.stock[r] || 0) / d.conv.in[r]);
        if (f > 0) {
          for (const r in d.conv.in) take(r, d.conv.in[r] * f);
          let bonus = 1;
          if (b.t === "stable" && st.deposits.includes("horses")) bonus = 1.6;
          for (const r in d.conv.out) add(r, d.conv.out[r] * f * bonus);
        }
      }
    }
    // luxuries from deposits (wine, spice...) trickle in from the countryside
    const lux = st.deposits.filter((x) => ["wine", "spice", "silk", "dyes", "furs", "amber", "silver", "salt"].includes(x)).length;
    if (lux && !sieged) add("luxury", 0.25 * lux * (1 - st.dev));
    if (st.deposits.includes("horses") && !sieged) add("horses", 0.05);
    // consumption
    const soldiers = garrisonSize(st);
    const foodNeed = st.pop / 100 * 0.85 + soldiers * 0.025;
    const ate = take("food", foodNeed);
    st.starving = ate < foodNeed * 0.98;
    if (st.type === "city") take("luxury", st.pop / 4000 * 0.3);
    // construction
    for (const b of st.b) {
      if (!b.prog) continue;
      if (sieged) continue;
      let speed = 1 + charterFx(st, "build") + modSum(K(st.owner).mods, "build");
      if (st.stock.tools > 0.3) { take("tools", 0.15); speed += 0.35; }
      b.prog = Math.max(0, b.prog - speed);
      if (!b.prog) {
        b.upg = false;
        if (BUILDINGS[b.t].isRoad) invalidateRoads(st);
        if (b.t !== "road") deed(st.owner, "built");
        if (isPlayer(st.owner) && b.t !== "road") G.s.year = { ...(G.s.year || {}), built: ((G.s.year || {}).built || 0) + 1 };
        if (isPlayer(st.owner) && b.t !== "road") emit("built", { sid: st.id, t: b.t });
        if (isPlayer(st.owner) && b.t !== "road") notify(`${BUILDINGS[b.t].icon} ${builtText(b.t, st, b.lvl, BUILDINGS[b.t].name)}`, "build", { sid: st.id });
        if (b.t === "cathedral" && !b.upg) {
          // years of work and a fortune in stone: the consecration is a day the realm remembers
          k.legitimacy = Math.min(100, k.legitimacy + 8);
          const rc = CH(k.ruler); if (rc) rc.renown = (rc.renown || 0) + 25;
          chron(`The cathedral of ${st.name} is consecrated in ${k.name}. Bishops ride in from every see, the choir sings from dawn, and pilgrims fill the roads for a month.`, "build", [k.id]);
          addMod(st, "trade", 0.25, 90, "Pilgrims at the new cathedral");
        }
        if (b.t === "palace") { k.palaceBonus = true; chron(`A royal palace rises in ${st.name}. The court gathers in its great throne room.`, "build", [k.id]); }
      }
    }
    // spoilage above storage
    const cap = storage(st);
    for (const r of RES) {
      const v = st.stock[r];
      if (v > cap) st.stock[r] = v - (v - cap) * 0.05;
      if (r === "food" && v > 0) st.stock[r] *= 0.9995;
    }
    // smooth production/consumption for the UI (per day)
    for (const r of RES) {
      st.prod[r] = (st.prod[r] || 0) * 0.9 + (prod[r] || 0) * 0.1;
      st.cons[r] = (st.cons[r] || 0) * 0.9 + (cons[r] || 0) * 0.1;
    }
    st.foodNeed = foodNeed;
    if (ctl.pirate) continue;
  }
}
export function garrisonSize(st) { let n = 0; for (const u in st.garrison) n += st.garrison[u].n; return n; }

/* ---------------- Monthly settlement life ---------------- */
export function monthlySettlements() {
  const s = G.s, rng = G.rng;
  for (const st of s.settlements) {
    const k = K(st.owner), ctl = K(ctrl(st));
    // happiness
    let target = 55 - (k.taxRate - 0.1) * 160;
    for (const b of st.b) if (!b.prog && BUILDINGS[b.t].happy && connected(st, b)) target += BUILDINGS[b.t].happy * b.lvl;
    target += lawVal(k, "happy") + modSum(st.mods, "happy") + modSum(k.mods, "happy");
    target += councilSkill(k, "chaplain") * 0.4 + charterFx(st, "happy");
    if (st.starving) target -= 22; else if (st.stock.food > st.foodNeed * 60) target += 4;
    if (st.occ != null) target -= 20;
    if (st.culture !== k.culture) target -= 7 + (k.laws.faith === "zealotry" ? 10 : 0);
    if (st.type === "city" && st.stock.luxury < 2) target -= 5;
    target -= k.exhaustion * 0.25;
    if (st.id === k.capital) target += 5;
    target -= st.dev * 20;
    if (st.plague) target -= 12;
    st.happyTarget = clamp(target, 0, 100);
    st.happy = clamp(st.happy + (st.happyTarget - st.happy) * 0.25, 0, 100);
    // unrest and revolt
    if (st.happy < 30) st.unrest = clamp(st.unrest + (30 - st.happy) / 2.5 + lawVal(k, "revolt") * 3, 0, 100);
    else st.unrest = Math.max(0, st.unrest - 8 - charterFx(st, "unrest"));
    if (st.unrest >= 100 && !st.siege && !k.pirate) { st.unrest = 40; G.s.pendingRevolts = (G.s.pendingRevolts || []).concat(st.id); }
    // population
    const cap = housing(st);
    let g = 0.006 + charterFx(st, "growth") + (st.happy - 50) / 6000 + lawVal(k, "growth") * 0.005 + modSum(st.mods, "growth") + modSum(k.mods, "growth");
    if (st.starving) g = -0.03;
    if (st.plague) g -= 0.04 * (has(st, "church") || has(st, "cathedral") ? 0.5 : 1);
    if (st.siege) g -= 0.01;
    if (st.pop > cap) g = Math.min(g, -0.015);
    st.pop = Math.max(80, Math.round(st.pop * (1 + g)));
    // plague runs its course and spreads
    if (st.plague) {
      st.plague--;
      if (!st.plague) { if (isPlayer(st.owner)) notify(`The plague has passed in ${st.name}. The bells ring again, and the shutters come down from the windows.`, "info"); }
      else for (const nid of st.neighbors) { const n = ST(nid); if (!n.plague && rng.chance(has(n, "cathedral") ? 0.04 : has(n, "church") ? 0.08 : 0.18)) { n.plague = rng.int(2, 4); if (isPlayer(n.owner)) notify(`Plague has spread to ${n.name}!`, "bad", { sid: n.id }); } }
    }
    // prosperity
    const ptarget = 20 + st.happy * 0.35 + bcount(st, "market") * 6 + bcount(st, "guild") * 8 + bcount(st, "harbor") * 5 + bcount(st, "cathedral") * 4 + (st.onRiver ? 4 : 0) - st.dev * 40 - (st.siege ? 20 : 0) - (st.blockaded ? 10 : 0);
    st.prosperity = clamp(st.prosperity + clamp(ptarget - st.prosperity, -3, 2), 0, 100);
    st.dev = Math.max(0, st.dev - 0.06);
    // manpower
    const maxMp = maxManpower(st);
    st.manpower = Math.min(maxMp, st.manpower + maxMp * (0.12 + councilSkill(k, "marshal") * 0.004));
    st.maxManpower = maxMp;
    // taxes and trade go to whoever controls the place
    const pf = 0.5 + st.prosperity / 100;
    let tax = st.pop * k.taxRate * 0.9 * pf * (1 + councilSkill(k, "steward") * 0.015) * (1 + modSum(st.mods, "tax") + modSum(k.mods, "tax") + charterFx(st, "tax"));
    let trade = (st.pop / 100) * 2.2 * (1 + bcount(st, "market") * 0.25 + bcount(st, "guild") * 0.4 + bcount(st, "cathedral") * BUILDINGS.cathedral.trade) * pf;
    let sea = st.coastal ? (st.pop / 100) * 1.2 * (1 + bcount(st, "harbor") * 1.4) * pf : 0;
    if (st.blockaded) sea = 0;
    if (st.pirateThreat) sea *= 0.5;
    trade = (trade + sea) * (1 + charterFx(st, "trade") + lawVal(k, "trade") + modSum(st.mods, "trade") + modSum(k.mods, "trade"));
    const tariff = trade * lawVal(k, "tariff") * 2;
    if (st.siege) { tax *= 0.2; trade *= 0.1; }
    st.income = { tax, trade: trade + tariff, sea };
    if (st.occ != null) { income(ctl, "Occupied lands", (tax + trade) * 0.5); continue; }
    if (st.holder != null && CH(st.holder) && CH(st.holder).alive && CH(st.holder).kingdom === k.id) {
      const share = lawVal(k, "vassalTax"); // crown authority, and shield-money under scutage
      income(k, "Vassal taxes", (tax + trade + tariff) * share);
    } else {
      income(k, "Taxes", tax);
      income(k, "Trade", trade);
      if (tariff) income(k, "Tariffs", tariff);
    }
  }
}
export function maxManpower(st) {
  const k = K(st.owner);
  return Math.round((st.pop * 0.06 * lawVal(k, "manpower") + bcount(st, "barracks") * BUILDINGS.barracks.manpower) * (st.holder != null ? 0.6 : 1) * (1 + charterFx(st, "manpower")));
}

/* ---------------- Prices and merchants ---------------- */
export function demandOf(st, r) {
  switch (r) {
    case "food": return st.pop * 0.25 + 50;
    case "luxury": return st.pop / 60 + 10;
    case "weapons": case "armor": return 30 + st.pop / 80;
    case "horses": return 15 + st.pop / 200;
    default: return 40 + st.pop / 50;
  }
}
export function monthlyPrices() {
  const s = G.s;
  for (const st of s.settlements) {
    const mkt = bcount(st, "market");
    for (const r of RES) {
      const d = demandOf(st, r);
      let p = RES_INFO[r].base * clamp(Math.sqrt(d / (st.stock[r] + d * 0.15)), 0.35, 3);
      p = p * (1 - mkt * 0.1) + RES_INFO[r].base * mkt * 0.1;
      if (st.siege && r === "food") p *= 2;
      st.prices[r] = +(st.prices[r] * 0.4 + p * 0.6).toFixed(2);
    }
  }
  // merchants level prices between neighbours at peace; the exporter's crown takes a cut
  for (const st of s.settlements) {
    if (st.siege) continue;
    for (const nid of st.neighbors) {
      if (nid < st.id) continue;
      const o = ST(nid);
      if (o.siege || hostile(ctrl(st), ctrl(o))) continue;
      for (const r of RES) {
        const [lo, hi] = st.prices[r] < o.prices[r] ? [st, o] : [o, st];
        const gap = hi.prices[r] - lo.prices[r];
        if (gap < RES_INFO[r].base * 0.25) continue;
        const amt = Math.min(lo.stock[r] * 0.08, 30);
        if (amt < 1) continue;
        lo.stock[r] -= amt; hi.stock[r] += amt;
        const profit = amt * gap * 0.12;
        income(K(ctrl(lo)), "Merchants", profit);
      }
    }
  }
}

/* Market deals the crown makes directly (selling surplus, buying shortages). */
export function sellGoods(kid, sid, r, amt) {
  const st = ST(sid);
  amt = Math.min(amt, st.stock[r]);
  if (amt <= 0) return 0;
  const price = st.prices[r] * 0.9;
  st.stock[r] -= amt;
  income(K(kid), "Market sales", amt * price);
  st.prices[r] *= 1 - Math.min(0.3, amt / (demandOf(st, r) * 4));
  return amt * price;
}
export function buyGoods(kid, sid, r, amt) {
  const st = ST(sid), k = K(kid);
  const price = st.prices[r] * 1.12;
  amt = Math.min(amt, Math.floor(k.gold / price));
  if (amt <= 0) return 0;
  st.stock[r] += amt;
  expense(k, "Market purchases", amt * price);
  st.prices[r] *= 1 + Math.min(0.4, amt / (demandOf(st, r) * 3));
  return amt;
}
/* Standing policies: sell above a threshold, buy below one. AI realms always sell gluts. */
export function monthlyPolicies() {
  for (const k of G.s.kingdoms) {
    if (!k.alive || k.pirate) continue;
    for (const st of G.s.settlements) {
      if (ctrl(st) !== k.id || st.siege) continue;
      for (const r of RES) {
        const pol = k.policy[r];
        const d = demandOf(st, r);
        if (k.isPlayer) {
          if (pol && pol.sell != null && st.stock[r] > pol.sell) sellGoods(k.id, st.id, r, st.stock[r] - pol.sell);
          if (pol && pol.buy != null && st.stock[r] < pol.buy && k.gold > 300) buyGoods(k.id, st.id, r, Math.min(pol.buy - st.stock[r], 200));
        } else {
          if (st.stock[r] > d * 3) sellGoods(k.id, st.id, r, st.stock[r] - d * 2);
          if (r === "food" && st.stock.food < st.pop * 0.05 && k.gold > 200) buyGoods(k.id, st.id, "food", st.pop * 0.1);
        }
      }
    }
  }
}

/* ---------------- Trade routes (player) ---------------- */
export function routeInfo(rt) {
  const a = ST(rt.from), b = ST(rt.to);
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  const perUnit = rt.sea ? 0.012 * d : 0.03 * d;
  return { dist: d, perUnit, margin: b.prices[rt.res] * 0.95 - a.prices[rt.res] - perUnit };
}
export function routeError(kid, from, to, res, sea) {
  const a = ST(from), b = ST(to);
  if (!a || !b || from === to) return "Pick two different places";
  if (ctrl(a) !== kid) return "Goods must leave from a place you hold";
  if (hostile(kid, ctrl(b))) return "You are at war with them";
  if (sea) {
    if (!a.coastal || !b.coastal) return "Both ends need a port";
    if (!has(a, "harbor") && !has(a, "docks")) return "The home port needs docks or a harbour";
  } else if (Math.hypot(a.x - b.x, a.y - b.y) > 70) return "Too far for a land caravan (use the sea)";
  if (ctrl(b) !== kid && !K(kid).trades.includes(ctrl(b)) && !K(ctrl(b)).minor) return `Needs a trade agreement with ${K(ctrl(b)).name}`;
  if (G.s.routes.filter((r) => r.kid === kid).length >= maxRoutes(kid)) return "No more merchant charters (build markets and harbours)";
  return null;
}
/* Charter a merchant route: goods flow monthly from a place you hold to a market that pays more. */
export function openRoute(kid, from, to, res, amt, sea) {
  const e = routeError(kid, from, to, res, sea);
  if (e) return e;
  const a = ST(from), b = ST(to);
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  const rt = { id: G.s.nextId++, kid, from, to, res, amt: Math.max(5, Math.round(amt)), sea: !!sea, pirateRisk: sea ? Math.min(0.35, 0.04 + d / 400) : 0, status: "New", last: 0 };
  G.s.routes.push(rt);
  return null;
}
export function closeRoute(rt) { G.s.routes.splice(G.s.routes.indexOf(rt), 1); }
export function maxRoutes(kid) {
  let n = 2;
  for (const st of heldBy(kid)) n += bcount(st, "market") + bcount(st, "harbor") + bcount(st, "guild");
  return n;
}
export function monthlyRoutes() {
  const s = G.s, rng = G.rng;
  for (const rt of s.routes.slice()) {
    const k = K(rt.kid), a = ST(rt.from), b = ST(rt.to);
    if (ctrl(a) !== rt.kid || hostile(rt.kid, ctrl(b))) { rt.status = "Suspended (lost control or war)"; continue; }
    if (rt.sea && (a.blockaded || b.blockaded)) { rt.status = "Blockaded"; continue; }
    if (rt.sea && s.weather.type === "storm" && rng.chance(0.5)) { rt.status = "Storm delayed the ships"; continue; }
    const amt = Math.min(rt.amt * (rt.sea ? 1 + bcount(a, "harbor") * 0.35 : 1), Math.max(0, a.stock[rt.res] - 20));
    if (amt < 1) { rt.status = "Nothing to ship"; continue; }
    if (rt.sea && rt.pirateRisk && !rt.escorted && rng.chance(rt.pirateRisk)) {
      a.stock[rt.res] -= amt;
      rt.status = "Raided by corsairs!";
      rt.losses = (rt.losses || 0) + 1;
      if (isPlayer(rt.kid)) notify(`Corsairs seized a cargo of ${RES_INFO[rt.res].name.toLowerCase()} bound for ${b.name}. Escort the route with a fleet.`, "bad");
      continue;
    }
    const info = routeInfo(rt);
    a.stock[rt.res] -= amt; b.stock[rt.res] += amt;
    const profit = amt * info.margin * (1 + lawVal(k, "trade") * 0.5);
    rt.last = profit; rt.status = "Running";
    if (profit >= 0) income(k, "Trade routes", profit); else expense(k, "Trade routes", -profit);
    b.prices[rt.res] *= 1 - Math.min(0.2, amt / (demandOf(b, rt.res) * 6));
    if (ctrl(b) !== rt.kid) { const ok = K(ctrl(b)); (ok.mem[rt.kid] = ok.mem[rt.kid] || []); if (rng.chance(0.2)) ok.mem[rt.kid].push({ v: 2, v0: 2, why: "Good trade", left: 12, full: 12 }); }
  }
}

/* ---------------- Upkeep ---------------- */
export function monthlyUpkeep() {
  const s = G.s;
  for (const k of s.kingdoms) {
    if (!k.alive || k.pirate) continue;
    let army = 0, garrison = 0, navy = 0;
    for (const a of s.armies) if (a.kingdom === k.id) for (const u in a.units) army += a.units[u].n * UNITS[u].up;
    for (const st of s.settlements) if (ctrl(st) === k.id) for (const u in st.garrison) garrison += st.garrison[u].n * UNITS[u].up * 0.5;
    for (const f of s.fleets) if (f.kingdom === k.id) for (const t in f.ships) navy += f.ships[t].n * (SHIPS[t].up + SHIPS[t].crew * 0.08);
    const court = 15 + Object.values(k.council).filter((x) => x != null).length * 8 + (k.rank === "king" || k.rank === "emperor" ? 40 : 0);
    const diff = G.s.difficulty === "hard" && !k.isPlayer ? 0.8 : G.s.difficulty === "easy" && k.isPlayer ? 0.8 : 1;
    expense(k, "Army wages", army * diff);
    expense(k, "Garrisons", garrison * diff);
    if (navy) expense(k, "Fleet upkeep", navy * diff);
    expense(k, "Court", court);
    if (k.debt > 0) { const interest = k.debt * 0.02; expense(k, "Loan interest", interest); }
    // tribute to an overlord
    if (k.overlord != null && K(k.overlord).alive) {
      const inc = Object.values(k.month.inc).reduce((a, b) => a + b, 0);
      const t = Math.max(0, inc * 0.15);
      expense(k, "Tribute to liege", t); income(K(k.overlord), "Vassal tribute", t);
    }
    for (const tr of k.tributes || []) { const to = K(tr.to); if (!to || !to.alive || G.s.day > tr.until) continue; expense(k, "Tribute", tr.amt); income(to, "Tribute received", tr.amt); }
    k.tributes = (k.tributes || []).filter((t) => G.s.day <= t.until);
    // close the books
    k.ledger.push({ day: s.day, inc: k.month.inc, exp: k.month.exp, gold: k.gold });
    if (k.ledger.length > 36) k.ledger.shift();
    k.month = { inc: {}, exp: {} };
    // bankruptcy
    if (k.gold < 0) {
      k.broke = (k.broke || 0) + 1;
      for (const a of s.armies) if (a.kingdom === k.id) a.morale = Math.max(0.1, a.morale - 0.15);
      k.legitimacy = Math.max(0, k.legitimacy - 3);
      if (k.isPlayer) notify("The treasury is empty! Unpaid soldiers lose morale and will desert. Raise taxes, sell goods, take a loan or disband troops.", "bad");
      if (k.broke > 2) desert(k);
    } else k.broke = 0;
  }
}
function desert(k) {
  for (const a of G.s.armies) {
    if (a.kingdom !== k.id) continue;
    for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * 0.85);
  }
  if (k.isPlayer) notify("Unpaid soldiers are deserting your armies.", "bad");
}

export function takeLoan(kid, amt) {
  const k = K(kid);
  if ((k.debt || 0) + amt > loanLimit(kid)) return "The bankers won't lend that much";
  k.debt = (k.debt || 0) + amt;
  income(k, "Loans", amt);
  return null;
}
export function repayLoan(kid, amt) {
  const k = K(kid);
  amt = Math.min(amt, k.debt || 0, k.gold);
  if (amt <= 0) return "Nothing to repay";
  k.debt -= amt; expense(k, "Loan repayment", amt);
  return null;
}
export function loanLimit(kid) {
  const k = K(kid);
  const inc = k.ledger.length ? Object.values(k.ledger[k.ledger.length - 1].inc).reduce((a, b) => a + b, 0) : 300;
  return Math.round(500 + inc * 6);
}

/* Average monthly balance over the last three months (for the UI). */
export function balance(k) {
  const L = k.ledger.slice(-3);
  if (!L.length) return 0;
  let t = 0;
  for (const m of L) { t += Object.values(m.inc).reduce((a, b) => a + b, 0) - Object.values(m.exp).reduce((a, b) => a + b, 0); }
  return t / L.length;
}

export { grid, autoSpot };
