/* Royal decrees: acts of the crown that touch the whole realm at once, proclaimed from the Realm
   panel. Each costs something real (gold, authority or goodwill), lasts a season or so, and the same
   decree can't be cried again for a year. They are the ruler's levers for a crisis: a jubilee to
   win back a sullen realm, the ban to refill the levies before a war, the hue and cry to put down
   unrest, corvée labour to hurry the works, the granaries opened in a famine, and clipped coin when the treasury is empty. */
import { G, PC, chron, notify, isPlayer, emit } from "./state.js";
import { addMod, expense, income } from "./economy.js";
import { maxManpower } from "./economy.js";

export const DECREE_WAIT = 360;

export const DECREES = {
  jubilee: { name: "Proclaim a jubilee", icon: "🎉", desc: "Feasts, alms and pardons in every town: +8 happiness for four months and +3 legitimacy.", cost: (k) => ({ gold: Math.round(150 + towns(k).length * 40) }),
    fx: (k) => { addMod(k, "happy", 8, 120, "The jubilee"); G.s.fests = G.s.fests || []; for (const st of towns(k)) G.s.fests.push({ sid: st.id, kind: "jubilee", name: "The Jubilee", icon: "🎉", rich: true, until: G.s.day + 5 }); k.legitimacy = Math.min(100, k.legitimacy + 3); return `A jubilee is proclaimed in ${k.name}. Debtors are pardoned, the poor are fed at the castle gates and every town drinks the ruler's health.`; } },
  ban: { name: "Call the ban", icon: "📯", desc: "Summon every man owed service: all towns refill their recruits at once, but the realm grumbles (−5 happiness for three months).", cost: () => ({ authority: 15 }),
    fx: (k) => { for (const st of towns(k)) st.manpower = Math.max(st.manpower, maxManpower(st)); addMod(k, "happy", -5, 90, "The ban was called"); return `The ban is cried in every market of ${k.name}: every man who owes service is to come armed to the muster.`; } },
  hue: { name: "Raise the hue and cry", icon: "⚖", desc: "Sheriffs and posses hunt down troublemakers: unrest −25 in every town, but the heavy hand costs authority.", cost: () => ({ authority: 10 }),
    fx: (k) => { for (const st of towns(k)) st.unrest = Math.max(0, st.unrest - 25); return `The hue and cry is raised across ${k.name}. Ringleaders are taken from their beds and the gallows creak at every crossroads.`; } },
  corvee: { name: "Order corvée labour", icon: "🔨", desc: "Peasants owe days of work on the lord's buildings: construction 50% faster everywhere for four months, −4 happiness meanwhile.", cost: () => ({ authority: 8 }),
    fx: (k) => { addMod(k, "build", 0.5, 120, "Corvée labour"); addMod(k, "happy", -4, 120, "Corvée labour"); return `Corvée labour is ordered in ${k.name}. Every village sends its men with picks and barrows to the lord's works.`; } },
  clip: { name: "Clip the coinage", icon: "🪙", desc: "Mint lighter coin: an immediate windfall, but trade suffers for a year (−15%) and legitimacy falls by 6.", cost: () => ({ legitimacy: 6 }),
    fx: (k) => { const g = Math.round(200 + towns(k).reduce((a, st) => a + st.pop, 0) * 0.04); income(k, "Clipped coin", g); addMod(k, "trade", -0.15, 360, "Clipped coin"); return `The mint at ${k.name} strikes a lighter penny: ${g} gold for the treasury, and merchants who bite every coin twice.`; } },
  dole: { name: "Open the royal granaries", icon: "🌾", desc: "Grain is carted from the towns with full barns to those going hungry, until each has a month's bread; the fed towns are grateful (+6 happiness for two months).", cost: (k) => ({ gold: Math.round(60 + towns(k).length * 15) }),
    need: (k) => (hungry(k).length ? null : "No town is short of bread"),
    fx: (k) => {
      const short = hungry(k), give = towns(k).filter((st) => !short.includes(st)).sort((a, b) => spare(b) - spare(a));
      let moved = 0, fed = 0;
      for (const st of short) {
        let want = Math.max(0, need(st) * 30 - (st.stock.food || 0));
        for (const src of give) { if (want <= 0) break; const t = Math.min(want, spare(src)); if (t <= 0) continue; src.stock.food -= t; st.stock.food = (st.stock.food || 0) + t; want -= t; moved += t; }
        if (want <= 0) { fed++; st.starving = false; addMod(st, "happy", 6, 60, "Royal grain"); }
      }
      return moved > 0 ? `The royal granaries of ${k.name} are opened: ${Math.round(moved)} measures of grain go by cart to the hungry, and ${fed} of ${short.length} towns are fed for a month.` : `The granaries of ${k.name} are opened, but they stand empty: no town has bread to spare.`;
    } },
};

// a town short of bread: starving, or with less than ten days' food in its barns
const need = (st) => st.foodNeed || (st.pop / 100) * 0.85; // before its first day a town's need is estimated
const hungry = (k) => towns(k).filter((st) => need(st) > 0 && (st.starving || (st.stock.food || 0) < need(st) * 10));
// what a town can give and still keep two months' bread for itself
const spare = (st) => Math.max(0, (st.stock.food || 0) - need(st) * 60);
const towns = (k) => G.s.settlements.filter((st) => st.owner === k.id && st.occ == null);

export function decreeCostText(k, id) {
  const c = DECREES[id].cost(k);
  return Object.entries(c).map(([r, v]) => `${v} ${r}`).join(", ");
}
/** why this decree can't be proclaimed now, or null */
export function decreeError(k, id) {
  const d = DECREES[id];
  if (!d) return "No such decree";
  const since = G.s.day - ((k.decrees || {})[id] ?? -1e9);
  if (since < DECREE_WAIT) return `Proclaimed too recently (again in ${Math.ceil((DECREE_WAIT - since) / 30)} months)`;
  const c = d.cost(k);
  if (c.gold && k.gold < c.gold) return `Needs ${c.gold} gold`;
  if (c.authority && k.authority < c.authority + 5) return `Needs ${c.authority + 5} authority`;
  if (c.legitimacy && k.legitimacy < c.legitimacy + 10) return `Needs ${c.legitimacy + 10} legitimacy`;
  if (!towns(k).length) return "You hold no towns";
  if (d.need) { const n = d.need(k); if (n) return n; }
  return null;
}
export function proclaim(k, id) {
  const e = decreeError(k, id);
  if (e) return e;
  const d = DECREES[id], c = d.cost(k);
  if (c.gold) expense(k, "Decrees", c.gold);
  if (c.authority) k.authority -= c.authority;
  if (c.legitimacy) k.legitimacy -= c.legitimacy;
  (k.decrees = k.decrees || {})[id] = G.s.day;
  const text = d.fx(k);
  chron(`${d.icon} ${text}`, isPlayer(k.id) ? "realm" : "world", [k.id]);
  if (isPlayer(k.id)) { emit("decree", { id }); notify(`${d.icon} ${d.name}: done.`, "good"); const pc = PC(); if (pc && id === "jubilee") pc.renown = (pc.renown || 0) + 3; }
  return null;
}
