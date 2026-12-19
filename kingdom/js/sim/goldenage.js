/* A golden age: a realm that stays content, at peace and rightfully ruled for three years together
   earns a decade of plenty. Its towns trade and grow faster and its taxes come in easier, and the
   chronicle names the age after the ruler. War, misrule or a sullen realm resets the count; an
   age once begun runs its course unless the realm loses its capital. The Realm panel shows the
   count, so it is a goal the player can steer toward. */
import { G, K, PC, chron, notify, isPlayer, inWar, emit } from "./state.js";
import { addMod } from "./economy.js";

export const GOLDEN_NEED = 36, GOLDEN_YEARS = 10;

/** the tests a realm must pass this month for the count to go on: [label, passed] */
export function goldenTests(k) {
  const towns = G.s.settlements.filter((st) => st.owner === k.id && st.occ == null);
  const happy = towns.length ? towns.reduce((a, st) => a + st.happy, 0) / towns.length : 0;
  return [
    ["At peace", !inWar(k.id)],
    ["Towns content (average happiness 65+)", happy >= 65],
    ["Rightful rule (legitimacy 65+)", k.legitimacy >= 65],
    ["No town in unrest", !towns.some((st) => st.unrest > 30)],
    ["Treasury out of debt", k.gold >= 0],
  ];
}
export const inGoldenAge = (k) => (k.golden || {}).until > G.s.day;

export function monthlyGolden() {
  for (const k of G.s.kingdoms) {
    if (!k.alive || k.pirate) continue;
    const g = (k.golden = k.golden || { n: 0, until: 0 });
    if (inGoldenAge(k)) {
      if (k.capital == null) g.until = G.s.day;
      continue;
    }
    g.n = goldenTests(k).every(([, ok]) => ok) ? g.n + 1 : 0;
    if (g.n < GOLDEN_NEED) continue;
    g.n = 0;
    g.until = G.s.day + GOLDEN_YEARS * 360;
    const days = GOLDEN_YEARS * 360, c = PC() && isPlayer(k.id) ? PC() : G.s.chars[k.ruler];
    addMod(k, "trade", 0.15, days, "A golden age");
    addMod(k, "tax", 0.1, days, "A golden age");
    addMod(k, "happy", 4, days, "A golden age");
    addMod(k, "growth", 0.002, days, "A golden age");
    g.name = `the Golden Age of ${c ? c.name : k.name}`;
    g.count = (g.count || 0) + 1;
    k.legitimacy = Math.min(100, k.legitimacy + 10);
    if (c) c.renown = (c.renown || 0) + 20;
    chron(`✨ ${k.name} enters ${g.name}. Barns are full, roads are safe and the markets ring with foreign coin; chroniclers will call these the good years.`, isPlayer(k.id) ? "realm" : "world", [k.id]);
    if (isPlayer(k.id)) { notify(`✨ ${g.name} begins: +15% trade, +10% taxes, faster growth and +4 happiness for ten years.`, "good"); emit("decree", { id: "jubilee" }); }
  }
}
