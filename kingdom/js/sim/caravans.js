/* Sovereign · sim/caravans.js
   Traffic on the roads: merchant caravans carrying goods between towns (they bring prosperity
   and trade income to the towns they reach, and outlaws hunt them), and travelling peddlers who
   wander from town to town selling maps, rumours, fine gear and curiosities. The player can
   trade with any caravan an army meets, escort them for a fee, or (at a price in honour) rob them. */
import { G, K, ST, PK, PC, ctrl, notify, chron, emit, hostile, atWar } from "./state.js";
import { clamp, dist } from "../core/util.js";
import { W, H, idx } from "../world/worldgen.js";
import { findPath } from "../world/path.js";
import { RES_INFO } from "../data/defs.js";
import { landCost, armySize } from "./military.js";
import { income } from "./economy.js";
import { remK } from "./diplomacy.js";
import { newId } from "./newgame.js";
import { personName } from "../data/names.js";
import { isExplored, revealRegion } from "./explore.js";
import { bandOf } from "./poi.js";
import { armyNear, gold, canPay, goods, legit, renown, homeTown } from "./adventure.js";
import { spectacleArrives, isSpectacle } from "./spectacles.js";

const CARGO = ["food", "wood", "iron", "tools", "weapons", "luxury", "livestock", "stone", "naval"];
export const CV = (id) => (G.s.caravans || []).find((c) => c.id === id);

function route(from, to) {
  const p = findPath(W, H, idx(from.x, from.y), idx(to.x, to.y), landCost, 40000, 0.42);
  return p && p.cells.length > 4 ? p.cells : null;
}
export function spawnCaravan(kind = "caravan", fromSt = null, toSt = null) {
  const s = G.s, rng = G.rng;
  const towns = s.settlements.filter((st) => st.type !== "castle" && !st.siege && K(ctrl(st)).alive);
  const from = fromSt || rng.pick(towns);
  if (!from) return null;
  const dests = (toSt ? [toSt] : towns.filter((st) => st !== from && dist(st.x, st.y, from.x, from.y) > 10 && dist(st.x, st.y, from.x, from.y) < (kind === "peddler" ? 40 : 55) && !atWar(ctrl(st), ctrl(from))));
  const to = toSt || rng.pick(dests);
  if (!to) return null;
  const path = route(from, to);
  if (!path) return null;
  const res = rng.pick(CARGO);
  const n = kind === "peddler" ? 0 : Math.round(rng.range(40, 140) * (res === "luxury" || res === "weapons" ? 0.4 : 1));
  const c = {
    id: newId(), kind, kid: ctrl(from), from: from.id, to: to.id, path, pathI: 0, x: from.x + 0.5, y: from.y + 0.5,
    res, n, value: kind === "peddler" ? 300 : Math.round(n * RES_INFO[res].base * 1.1), guards: kind === "peddler" ? 4 : rng.int(10, 40),
    master: personName(rng, from.culture, rng.chance(0.2)), speed: kind === "peddler" ? 1.1 : 1.4, wait: 0, state: "travel",
  };
  s.caravans.push(c);
  return c;
}

export function dailyCaravans() {
  const s = G.s;
  if (!s.caravans) return;
  // keep the roads busy: a few merchant caravans and peddlers at any time
  const nCar = s.caravans.filter((c) => c.kind === "caravan").length, nPed = s.caravans.filter((c) => c.kind === "peddler").length;
  if (nCar < 12 && G.rng.chance(0.25)) spawnCaravan("caravan");
  if (nPed < 4 && G.rng.chance(0.08)) spawnCaravan("peddler");
  for (const c of s.caravans.slice()) {
    if (c.wait > 0) { c.wait--; continue; }
    if (c.state === "attacked") { c.attackedDays = (c.attackedDays || 0) + 1; if (c.attackedDays > 4) lost(c, "overrun by outlaws"); continue; }
    let budget = c.speed * (s.weather.type === "rain" || s.weather.type === "snow" ? 0.75 : 1);
    while (budget > 0 && c.pathI < c.path.length - 1) {
      const next = c.path[c.pathI + 1];
      const cost = landCost(next);
      if (!(cost < Infinity)) { c.pathI = c.path.length; break; }
      const nx = (next % W) + 0.5, ny = ((next / W) | 0) + 0.5;
      const step = Math.min(1, budget / cost);
      if (step >= 1) { c.x = nx; c.y = ny; c.pathI++; budget -= cost; }
      else { c.x += (nx - c.x) * step; c.y += (ny - c.y) * step; budget = 0; }
    }
    c.seen = isExplored(c.x, c.y);
    if (c.pathI >= c.path.length - 1) { arrive(c); continue; }
    // outlaws strike at caravans passing near their camps (never at a royal progress or an envoy's train)
    if (isSpectacle(c)) continue;
    for (const p of s.pois || []) {
      if (p.type !== "bandits" || p.cleared || Math.abs(p.x - c.x) > 4 || dist(p.x, p.y, c.x, c.y) > 4) continue;
      const band = bandOf(p);
      if (!band || !G.rng.chance(c.escort ? 0.08 : 0.05)) continue;
      c.state = "attacked"; c.attackers = p.id; c.attackedDays = 0;
      const a = armyNear(c.x, c.y, 8);
      if (a || c.kid === s.player.kid || c.escort) {
        (s.events.queue = s.events.queue || []).push({ id: "caravan_attacked", ctx: { cid: c.id, poi: p.id } });
      }
      break;
    }
  }
}
function arrive(c) {
  const s = G.s;
  s.caravans.splice(s.caravans.indexOf(c), 1);
  const to = ST(c.to);
  if (isSpectacle(c)) { spectacleArrives(c); return; }
  if (c.kind === "caravan" && to) {
    to.prosperity = Math.min(100, to.prosperity + 0.4);
    to.stock[c.res] = (to.stock[c.res] || 0) + c.n * 0.6;
    const k = K(ctrl(to));
    if (k && k.alive) income(k, "Trade", Math.round(c.value * 0.08));
  }
  if (c.kind === "peddler" && G.rng.chance(0.7)) { // a peddler moves on to the next town
    const nc = spawnCaravan("peddler", to);
    if (nc) { nc.master = c.master; nc.id = c.id; nc.wait = 3; }
  }
  emit("quest", { kind: "caravanArrived", cid: c.id, escort: c.escort, to: c.to });
}
export function lost(c, why) {
  const s = G.s;
  const i = s.caravans.indexOf(c);
  if (i >= 0) s.caravans.splice(i, 1);
  const from = ST(c.from);
  if (from) from.prosperity = Math.max(0, from.prosperity - 1);
  if (c.kid === s.player.kid || c.escort) notify(`The caravan of ${c.master} was ${why}.`, "bad");
  else if (c.seen && G.rng.chance(0.5)) chron(`A caravan bound for ${ST(c.to)?.name || "the south"} was ${why}.`, "world", []);
  emit("quest", { kind: "caravanLost", cid: c.id, escort: c.escort });
}

/* ---------------- dealing with a caravan ---------------- */
export function caravanActions(c) {
  if (isSpectacle(c)) return [];
  const a = armyNear(c.x, c.y, 1.8);
  const there = a ? true : "One of your armies must meet the caravan";
  const L = [];
  const add = (t, tip, ok, fx) => L.push({ t, tip, ok, fx });
  if (c.state === "attacked") {
    add("Drive off the outlaws", "Your men charge the attackers. The merchants will be grateful (+gold, +renown).", () => there, () => {
      const p = (G.s.pois || []).find((x) => x.id === c.attackers);
      const band = p ? bandOf(p) : null;
      const win = !band || armySize(a) > armySize(band) * 0.35 || G.rng.chance(0.6);
      c.state = "travel"; c.attackers = null;
      if (!win) { lost(c, "taken by outlaws despite your men"); return "The outlaws are too many. Your men fall back with the wounded."; }
      const v = Math.round(c.value * 0.25) + 40;
      gold(v, "Rewards"); renown(6);
      if (c.kid !== G.s.player.kid && K(c.kid)?.alive) remK(c.kid, G.s.player.kid, 6, "Saved our merchants", 24);
      return `The outlaws scatter. ${c.master} presses ${v} gold into your hand.`;
    });
    return L;
  }
  if (c.kind === "caravan") {
    const price = Math.round(RES_INFO[c.res].base * 0.85);
    const lot = Math.min(c.n, 40);
    add(`Buy ${lot} ${RES_INFO[c.res].name.toLowerCase()}`, `${price} gold each (−${price * lot} gold), sent to your nearest town. Merchants sell cheap on the road.`, () => (c.n < 1 ? "They have sold everything" : !canPay(price * lot) ? `Needs ${price * lot} gold` : there), () => {
      gold(-price * lot, "Trade"); goods(c.res, lot, c.x, c.y); c.n -= lot; c.value = Math.max(0, c.value - price * lot);
      return `Bales change hands by the roadside. ${lot} ${RES_INFO[c.res].name.toLowerCase()} go to ${homeTown(c.x, c.y)?.name || "your stores"}.`;
    });
    add("Charge a road toll", "+10% of the cargo's value. Only on your land; merchants grumble.", () => (c.tolled ? "Already paid" : !ownerHere(c) ? "Only on your own roads" : there), () => { c.tolled = true; const v = Math.round(c.value * 0.1); gold(v, "Tolls"); if (c.kid !== G.s.player.kid && K(c.kid)?.alive) remK(c.kid, G.s.player.kid, -2, "Road tolls", 12); return `${c.master} pays ${v} gold, muttering.`; });
  } else {
    add("Buy a map", "−80 gold: the peddler's charts reveal a distant region.", () => (c.soldMap ? "No more maps" : !canPay(80) ? "Needs 80 gold" : there), () => {
      c.soldMap = true; gold(-80);
      const far = G.s.settlements.filter((st) => !st.known).sort(() => G.rng.next() - 0.5)[0];
      if (!far) return "A fine map, but of lands you know.";
      revealRegion(far.x, far.y, 16);
      return `A map of the country around ${far.name}, faded but true. It is now on your map.`;
    });
    add("Pay for rumours", "−50 gold: learn of a hidden place.", () => (c.soldRumour ? "They have told you everything" : !canPay(50) ? "Needs 50 gold" : there), () => {
      c.soldRumour = true; gold(-50);
      const h = (G.s.pois || []).filter((p) => p.hidden).sort(() => G.rng.next() - 0.5)[0];
      if (!h) return "Tall tales, nothing more.";
      h.hidden = false; h.found = true; emit("explore");
      return `"They say there's something at ${h.name}." The place is marked on your map.`;
    });
    const g = PC().gear || (PC().gear = { armor: 1, weapon: 1, horse: 1 });
    const slot = ["weapon", "armor", "horse"].sort((x, y) => g[x] - g[y])[0];
    add(`Buy a fine ${slot === "horse" ? "horse" : slot === "armor" ? "suit of armour" : "sword"}`, `−260 gold: your ruler's ${slot} improves (helps in tournaments, hunts and duels).`, () => (c.soldGear ? "Sold out" : g[slot] >= 5 ? "Your gear is already the finest" : !canPay(260) ? "Needs 260 gold" : there), () => { c.soldGear = true; gold(-260); g[slot] = Math.min(5, g[slot] + 1); return `A beautiful ${slot === "horse" ? "destrier" : slot === "armor" ? "harness of plate" : "blade of patterned steel"}. Your ${slot} is now grade ${g[slot]}.`; });
    add("Buy curiosities", "−180 gold: +8 luxuries (spices, silks, a parrot).", () => (c.soldLux ? "Sold out" : !canPay(180) ? "Needs 180 gold" : there), () => { c.soldLux = true; gold(-180); goods("luxury", 8, c.x, c.y); return "The court will talk of the parrot for weeks."; });
  }
  if (c.kid !== G.s.player.kid) {
    add("Rob the caravan", `+${Math.round(c.value * 0.6 + 40)} gold, but robbery: −4 legitimacy and ${K(c.kid)?.alive ? K(c.kid).name + " will hate you" : "your name is blackened"}.`, () => there, () => {
      const v = Math.round(c.value * 0.6 + 40);
      gold(v, "Plunder"); legit(-4);
      if (K(c.kid)?.alive && !K(c.kid).pirate) { remK(c.kid, G.s.player.kid, -25, "Robbed our merchants", 48); PK().infamy = (PK().infamy || 0) + 4; }
      lost(c, "robbed on the road");
      return `The guards throw down their spears. ${v} gold in coin and goods.`;
    });
  }
  return L;
}
function ownerHere(c) { const p = G.world.prov[idx(clamp(Math.floor(c.x), 0, W - 1), clamp(Math.floor(c.y), 0, H - 1))]; return p >= 0 && ctrl(ST(p)) === G.s.player.kid; }
export function doCaravanAction(c, i) {
  const o = caravanActions(c)[i];
  if (!o) return { err: "Nothing to do" };
  const ok = o.ok();
  if (ok !== true) return { err: ok };
  const out = o.fx();
  if (out) chron(`On the road: ${o.t}. ${out}`, "explore", [G.s.player.kid]);
  emit("realm");
  return { text: out };
}
export { hostile };
