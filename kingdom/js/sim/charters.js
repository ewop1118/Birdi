/* Town charters: one standing grant per town that bends its life one way. A market charter
   brings the merchants (and their bunting), muster rolls fill the drill yards, liberties
   raise a maypole on the green. Each costs gold to seal, and a town will not take a new
   one until a year has passed since the last. */
import { G, K, ST, isPlayer, chron, emit, notify } from "./state.js";
import { ensureIdentity } from "./identity.js";

export const CHARTERS = {
  market: { name: "Market charter", icon: "⚖", fx: { trade: 0.22, happy: -2 }, cost: 120,
    desc: "Fairs on fixed days and a toll-free market. Trade +22%, but the dues grate: happiness −2.",
    sealed: "Merchants hang out bunting in {t}: the market charter is read aloud in the square." },
  granary: { name: "Granary edict", icon: "🌾", fx: { food: 0.18, tax: -0.08 }, cost: 90,
    desc: "Tithe barns and price controls. Farms and fisheries +18%, taxes −8%.",
    sealed: "The granary edict is nailed to the church door in {t}. Barns go up beside the fields." },
  muster: { name: "Muster rolls", icon: "⚔", fx: { manpower: 0.3, happy: -4, growth: -0.002 }, cost: 100,
    desc: "Every household owes a man to the rolls. Recruits +30%, happiness −4, slower growth.",
    sealed: "The muster rolls are drawn up in {t}. Straw men stand in the yards and the smiths are busy." },
  liberties: { name: "Town liberties", icon: "🕊", fx: { happy: 7, tax: -0.18, unrest: 3 }, cost: 80,
    desc: "Burghers elect their own reeve. Happiness +7, unrest fades faster, taxes −18%.",
    sealed: "{t} is granted its liberties. The burghers raise a maypole on the green." },
  masons: { name: "Masons' charter", icon: "🧱", fx: { build: 0.35, trade: -0.08 }, cost: 110,
    desc: "The lodge of masons settles in town. Building 35% faster, trade −8%.",
    sealed: "The masons' lodge is chartered in {t}. Cranes and scaffolds go up by the square." },
};
export const CHARTER_WAIT = 360;

/** the charter's effect on a town: the bonus for `key`, 0 without one */
export function charterFx(st, key) {
  const c = st.charter && CHARTERS[st.charter];
  return (c && c.fx[key]) || 0;
}
export function charterCost(st, id) {
  return Math.round(CHARTERS[id].cost * (st.type === "city" ? 2 : st.type === "village" ? 0.6 : 1));
}
/** why a charter can't be sealed now, or null */
export function charterError(kid, st, id) {
  if (!CHARTERS[id]) return "No such charter";
  if (st.owner !== kid || st.occ != null) return "Not your town";
  if (st.charter === id) return "Already granted";
  const since = G.s.day - (st.charterDay ?? -1e9);
  if (since < CHARTER_WAIT) return `The burghers want ${Math.ceil((CHARTER_WAIT - since) / 30)} more months before changing it`;
  if (K(kid).gold < charterCost(st, id)) return `Needs ${charterCost(st, id)} gold`;
  return null;
}
export function sealCharter(kid, st, id) {
  const e = charterError(kid, st, id);
  if (e) return e;
  K(kid).gold -= charterCost(st, id);
  const k = K(kid);
  k.month.exp.Charters = (k.month.exp.Charters || 0) + charterCost(st, id);
  st.charter = id;
  st.charterDay = G.s.day;
  if (isPlayer(kid)) {
    chron(CHARTERS[id].sealed.replace("{t}", st.name), "realm", [kid]);
    notify(`${CHARTERS[id].icon} ${CHARTERS[id].name} sealed for ${st.name}.`, "good", { sid: st.id });
  }
  emit("charter", { sid: st.id });
  return null;
}

// which charter a lord of each bent reaches for
const BENT = { merchant: "market", seafaring: "market", martial: "muster", pious: "liberties", builders: "masons" };
/** AI realms charter their towns now and then, by their character and need */
export function aiCharters(k, rng) {
  if (rng.next() > 0.08) return;
  const towns = G.s.settlements.filter((s) => s.owner === k.id && s.occ == null && !s.charter);
  if (!towns.length) return;
  const st = rng.pick(towns);
  let id = BENT[ensureIdentity(k)] || "market";
  if (st.starving) id = "granary";
  else if (st.unrest > 40) id = "liberties";
  else if (st.type === "village" && rng.chance(0.5)) id = "granary";
  if (!charterError(k.id, st, id) && k.gold > charterCost(st, id) * 3) sealCharter(k.id, st, id);
}
export const charterOf = (sid) => { const st = ST(sid); return st && st.charter ? CHARTERS[st.charter] : null; };
