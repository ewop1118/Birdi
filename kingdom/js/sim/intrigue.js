/* Meddling in other realms' feuds: the crown may broker peace between two sworn rivals, for gold
   and the renown of a peacemaker, or have its spymaster quietly set two neighbours at each
   other's throats, at the risk of being found out. */
import { G, K, CH, kname, chron, notify, living, atWar } from "./state.js";
import { isRival, makeRivals, endRivalry } from "./identity.js";
import { remK, relation } from "./diplomacy.js";
import { councilSkill } from "./economy.js";

export const MEDIATE_COST = 200, STIR_COST = 150;
const lastMeddle = (k) => G.s.day - (k.meddled ?? -1e9);
const WAIT = 180;

export function mediateError(kid, a, b) {
  const k = K(kid);
  if (!isRival(a, b)) return "They are not rivals";
  if (atWar(a, b)) return "They are at war: only peace terms can end that";
  if (lastMeddle(k) < WAIT) return `Your envoys are still abroad (${Math.ceil((WAIT - lastMeddle(k)) / 30)} months)`;
  if (k.gold < MEDIATE_COST) return `Needs ${MEDIATE_COST} gold`;
  if (relation(a, kid) < -20 || relation(b, kid) < -20) return "One side mistrusts you too much to listen";
  return null;
}
/** broker a reconciliation: the feud ends, both sides thank you, and your ruler is known as a peacemaker */
export function mediateFeud(kid, a, b) {
  const e = mediateError(kid, a, b);
  if (e) return e;
  const k = K(kid);
  k.gold -= MEDIATE_COST;
  k.meddled = G.s.day;
  endRivalry(a, b, `${kname(kid)} brought their envoys to one table.`);
  remK(a, kid, 15, "Made peace in our feud", 60);
  remK(b, kid, 15, "Made peace in our feud", 60);
  const r = CH(k.ruler); if (r) r.renown = (r.renown || 0) + 12;
  chron(`Through the mediation of ${kname(kid)}, ${kname(a)} and ${kname(b)} swear to end their feud.`, "feat", [kid, a, b]);
  return null;
}

/** the chance a stirred feud takes, by the spymaster's skill */
export function stirChance(kid) { return Math.min(0.85, 0.35 + councilSkill(K(kid), "spymaster") * 0.03); }
export function stirError(kid, a, b) {
  const k = K(kid);
  if (a === b || a === kid || b === kid) return "Choose two other realms";
  if (isRival(a, b)) return "They already hate each other";
  if (lastMeddle(k) < WAIT) return `Your agents are still abroad (${Math.ceil((WAIT - lastMeddle(k)) / 30)} months)`;
  if (k.gold < STIR_COST) return `Needs ${STIR_COST} gold`;
  if ((K(a).allies || []).includes(b)) return "They are allies: too close to set apart";
  return null;
}
/** forged letters and a burned barn: on success the two become sworn rivals; if your agents are
    caught, both sides learn who paid them */
export function stirFeud(kid, a, b) {
  const e = stirError(kid, a, b);
  if (e) return e;
  const k = K(kid);
  k.gold -= STIR_COST;
  k.meddled = G.s.day;
  if (G.rng.chance(stirChance(kid))) {
    remK(a, b, -15, "Forged letters", 36); remK(b, a, -15, "Forged letters", 36);
    makeRivals(a, b, "Letters were found that each side swears it never wrote.");
    notify(`🗡 Your agents did their work: ${kname(a)} and ${kname(b)} are at each other's throats.`, "good");
    return null;
  }
  remK(a, kid, -25, "Caught stirring trouble", 60); remK(b, kid, -25, "Caught stirring trouble", 60);
  k.infamy = (k.infamy || 0) + 5;
  for (const o of living()) if (o.id !== kid && o.id !== a && o.id !== b) remK(o.id, kid, -5, "A meddler", 24);
  chron(`Agents of ${kname(kid)} are caught forging letters between ${kname(a)} and ${kname(b)}. Both courts are furious.`, "bad", [kid, a, b]);
  return null;
}
