/* Sovereign · sim/worldevents.js
   More of the world pressing in on the player: a famine in a starving town, an enemy host seen
   marching on one of your towns, a merchants' guild asking for a charter, a fair on the roads.
   Each choice changes something real (food stocks, garrisons, taxes, happiness, gold). */
import { G, ST, hostile, kname } from "./state.js";
import { dist } from "../core/util.js";
import { registerEvents } from "./events.js";
import { addMod } from "./economy.js";
import { has } from "./city.js";
import { armySize, addUnits } from "./military.js";
import { gold, canPay, legit, auth, renown, happyNear } from "./adventure.js";

const mine = () => G.s.settlements.filter((st) => st.owner === G.s.player.kid && st.occ == null);

registerEvents([
  {
    id: "famine", cat: "Economy", icon: "🌾", title: (c) => `Famine in ${ST(c.sid).name}`,
    when: () => { const st = mine().find((x) => x.starving && x.pop > 150); return st ? { sid: st.id } : null; },
    text: (c) => `The granaries of ${ST(c.sid).name} are bare. Mothers queue at the abbey gate for bread, the price of a loaf has trebled, and the reeve writes that people are boiling nettles and bark. If nothing is done, the town will empty.`,
    options: (c) => {
      const st = ST(c.sid), need = Math.round(Math.max(60, (st.foodNeed || 40) * 30)), cost = Math.round(need * 3.2);
      return [
        { t: `Buy grain abroad (−${cost} gold)`, tip: `+${need} food in ${st.name} at once; +6 happiness there for a year.`, ok: () => canPay(cost), fx: () => { gold(-cost, "Events"); st.stock.food = (st.stock.food || 0) + need; addMod(st, "happy", 6, 360, "Grain from abroad"); return "Barges of grain arrive within the week. The queues at the abbey gate melt away."; } },
        { t: "Ration and requisition", tip: "Seize hoarded grain from the merchants: +half that food, −8 happiness there for a year, +3 authority.", fx: () => { st.stock.food = (st.stock.food || 0) + Math.round(need / 2); addMod(st, "happy", -8, 360, "Requisitions"); auth(3); return "Your sergeants break open the merchants' cellars. There is bread, and there is resentment."; } },
        { t: "Let the market sort it out", tip: "Nothing is spent. The town loses people and grows restless (−12 happiness for 6 months).", fx: () => { st.pop = Math.round(st.pop * 0.93); addMod(st, "happy", -12, 180, "Left to starve"); legit(-2); return "Carts leave by every road. Those who stay will remember."; } },
      ];
    },
  },
  {
    id: "host_sighted", cat: "War", icon: "🛡", title: "An Army on the Road",
    when: () => {
      const s = G.s, pk = s.player.kid;
      for (const a of s.armies) {
        if (a.fleet != null || !a.seen || !hostile(pk, a.kingdom) || armySize(a) < 150) continue;
        const st = mine().filter((x) => dist(x.x, x.y, a.x, a.y) < 12).sort((p, q) => dist(p.x, p.y, a.x, a.y) - dist(q.x, q.y, a.x, a.y))[0];
        if (st) return { sid: st.id, aid: a.id, n: armySize(a), kid: a.kingdom };
      }
      return null;
    },
    text: (c) => `Riders come in lathered: a host of ${kname(c.kid)}, perhaps ${Math.round(c.n / 50) * 50} strong, is on the road towards ${ST(c.sid).name}. The castellan asks what you would have him do.`,
    options: (c) => {
      const st = ST(c.sid);
      return [
        { t: "Hire sell-swords for the walls (−300 gold)", tip: `+40 mercenaries in the garrison of ${st.name}.`, ok: () => canPay(300), fx: () => { gold(-300, "Events"); addUnits(st.garrison, "merc", 40, 0.4); return `Forty hard men take their places on the walls of ${st.name}.`; } },
        { t: "Call out the townsmen", tip: "+80 levy spearmen in the garrison; −5 happiness there for 3 months.", fx: () => { addUnits(st.garrison, "levy", 80, 0); addMod(st, "happy", -5, 90, "Called to the walls"); return "Bakers and coopers are handed spears. They do not look pleased, but they are there."; } },
        { t: "Bring the villagers inside the walls", tip: "Fewer will die if it comes to a siege: +60 food stored, −10% trade there for 3 months.", fx: () => { st.stock.food = (st.stock.food || 0) + 60; addMod(st, "trade", -0.1, 90, "Villagers sheltering"); return "Cattle are driven through the gates and the fields are stripped. Let them come."; } },
      ];
    },
  },
  {
    id: "guild_charter", cat: "Economy", icon: "📜", title: "The Merchants' Guild",
    when: () => { const st = mine().find((x) => has(x, "market") && x.pop > 900 && !(x.mods || []).some((m) => m.why === "Guild charter")); return st ? { sid: st.id } : null; },
    text: (c) => `The wardens of the merchants' guild of ${ST(c.sid).name} come in their best furs. They ask for a royal charter: a monopoly on the cloth trade and freedom from the market toll. In return they offer a generous gift.`,
    options: (c) => {
      const st = ST(c.sid);
      return [
        { t: "Grant the charter (+400 gold)", tip: "+400 gold now and +15% trade there for 5 years, but −10% tax there for 5 years.", fx: () => { gold(400, "Events"); addMod(st, "trade", 0.15, 1800, "Guild charter"); addMod(st, "tax", -0.1, 1800, "Guild charter"); return "The charter is sealed in green wax. The guild hall is hung with your banners."; } },
        { t: "Grant it, but keep the toll", tip: "+150 gold, +8% trade there for 5 years.", fx: () => { gold(150, "Events"); addMod(st, "trade", 0.08, 1800, "Guild charter"); return "The wardens grumble, then pay. Half a privilege is still a privilege."; } },
        { t: "Refuse: the crown's markets are free", tip: "+5 happiness there (the small traders cheer) for a year; +2 authority.", fx: () => { addMod(st, "happy", 5, 360, "No monopolies"); auth(2); return "The wardens leave in a cold silence. The stallholders drink your health."; } },
      ];
    },
  },
  {
    id: "fair_on_the_road", cat: "People", icon: "🎪", title: "A Travelling Fair",
    when: () => { const st = mine().filter((x) => x.pop > 400).sort(() => G.rng.next() - 0.5)[0]; return st && G.s.day % 360 > 90 && G.s.day % 360 < 270 ? { sid: st.id } : null; },
    text: (c) => `Jugglers, bear-wards, pie-sellers and a troupe of players have pitched their wagons outside ${ST(c.sid).name}. Their master asks leave to hold a fair for a week, and hints that a ruler's patronage would be well repaid in songs.`,
    options: (c) => {
      const st = ST(c.sid);
      return [
        { t: "Be their patron (−120 gold)", tip: "+8 happiness nearby for 6 months, +6 renown, +5% trade there for a year.", ok: () => canPay(120), fx: () => { gold(-120, "Events"); happyNear(st.x, st.y, 8, 180, "The great fair"); renown(6); addMod(st, "trade", 0.05, 360, "Fair"); return "For a week the town smells of roast chestnuts and the players sing your name."; } },
        { t: "Let them in, and tax the stalls", tip: "+80 gold, +3 happiness there for 3 months.", fx: () => { gold(80, "Events"); addMod(st, "happy", 3, 90, "A fair"); return "The fair is merry, and your clerk counts the pennies."; } },
        { t: "Send them on their way", tip: "Nothing happens.", fx: () => "The wagons creak off down the road." },
      ];
    },
  },
]);
export const WORLD_EVENTS = true;
