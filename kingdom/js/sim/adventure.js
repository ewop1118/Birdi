/* Sovereign · sim/adventure.js
   Shared helpers for exploration, quests, encounters and personal activities: where the ruler is,
   which of the player's armies is near a place, and small rewards (gold, goods, renown,
   legitimacy, happiness) that always go through the real economy and character systems. */
import { G, K, ST, CH, PK, PC, ctrl } from "./state.js";
import { income, expense, addMod } from "./economy.js";
import { armySize } from "./military.js";
import { clamp, dist } from "../core/util.js";
import { W, H, idx } from "../world/worldgen.js";

export const day = () => G.s.day;
export const rng = () => G.rng;

/* The player's own armies on land. */
export const myArmies = () => G.s.armies.filter((a) => a.kingdom === G.s.player.kid && a.fleet == null && armySize(a) > 0);
/* The army the ruler leads, if they are in the field. */
export function rulerArmy() {
  const r = PK().ruler;
  return myArmies().find((a) => a.commander === r) || null;
}
/* Where the ruler is: with their army, or at court in the capital. */
export function rulerPos() {
  const a = rulerArmy();
  if (a) return { x: a.x, y: a.y, army: a, where: "field" };
  const k = PK();
  if (k.capital != null) { const st = ST(k.capital); return { x: st.x + 0.5, y: st.y + 0.5, sid: st.id, where: "court" }; }
  const any = myArmies()[0];
  return any ? { x: any.x, y: any.y, army: any, where: "field" } : null;
}
/* The nearest player army within r cells of a point (the ruler's own army first). */
export function armyNear(x, y, r = 1.8) {
  const ra = rulerArmy();
  if (ra && dist(ra.x, ra.y, x, y) <= r) return ra;
  let best = null, bd = r;
  for (const a of myArmies()) { const d = dist(a.x, a.y, x, y); if (d <= bd) { bd = d; best = a; } }
  return best;
}
/* Is the ruler personally at this settlement (with an army, or at court in the capital)? */
export function rulerAt(st) {
  const p = rulerPos();
  if (!p) return false;
  if (p.where === "court") return p.sid === st.id;
  return dist(p.x, p.y, st.x + 0.5, st.y + 0.5) <= 2.6;
}
export function rulerNear(x, y, r = 2) { const p = rulerPos(); return !!p && dist(p.x, p.y, x, y) <= r; }

/* ---- rewards and costs ---- */
export function gold(v, cat = "Adventures") { if (v >= 0) income(PK(), cat, v); else expense(PK(), cat, -v); }
export const canPay = (v) => PK().gold >= v;
export function renown(v) { const c = PC(); c.renown = Math.max(0, (c.renown || 0) + v); }
export function legit(v) { const k = PK(); k.legitimacy = clamp(k.legitimacy + v, 0, 100); }
export function auth(v) { const k = PK(); k.authority = clamp(k.authority + v, 0, 100); }
/* Goods go to the player's nearest town (or the capital). */
export function homeTown(x, y) {
  const kid = G.s.player.kid;
  const mine = G.s.settlements.filter((st) => st.owner === kid && st.occ == null);
  if (!mine.length) return null;
  if (x == null) return PK().capital != null ? ST(PK().capital) : mine[0];
  return mine.sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
}
export function goods(res, n, x, y) {
  const st = homeTown(x, y);
  if (!st) { if (res === "food") { const a = rulerArmy(); if (a) a.food = Math.min(90, a.food + n / 4); } return null; }
  st.stock[res] = Math.max(0, (st.stock[res] || 0) + n);
  return st;
}
export function realmHas(res, n) { let v = 0; for (const st of G.s.settlements) if (st.owner === G.s.player.kid) v += st.stock[res] || 0; return v >= n; }
export function takeGoods(res, n) {
  let left = n;
  const list = G.s.settlements.filter((st) => st.owner === G.s.player.kid).sort((a, b) => (b.stock[res] || 0) - (a.stock[res] || 0));
  for (const st of list) { const t = Math.min(left, st.stock[res] || 0); st.stock[res] -= t; left -= t; if (left <= 0) break; }
  return left <= 0;
}
export function happyNear(x, y, v, days, why, r = 10) {
  for (const st of G.s.settlements) if (st.owner === G.s.player.kid && dist(st.x, st.y, x, y) < r) addMod(st, "happy", v, days, why);
}
/* The settlement whose province holds a point. */
export function provinceOf(x, y) {
  const p = G.world.prov[idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(y), 0, H - 1))];
  return p >= 0 ? ST(p) : null;
}
export const controllerAt = (x, y) => { const st = provinceOf(x, y); return st ? ctrl(st) : null; };
export const ownLand = (x, y) => controllerAt(x, y) === G.s.player.kid;
export function compass(fx, fy, tx, ty) {
  const a = Math.atan2(ty - fy, tx - fx);
  const dirs = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  return dirs[(Math.round(a / (Math.PI / 4)) + 8) % 8];
}
export const leagues = (d) => Math.max(1, Math.round(d * 1.5));
export const rulerName = () => { const c = PC(); return c.name; };
export { K, ST, CH, PK, PC, dist };
