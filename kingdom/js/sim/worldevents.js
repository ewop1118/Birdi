/* Sovereign · sim/worldevents.js
   More of the world pressing in on the player: a famine in a starving town, an enemy host seen
   marching on one of your towns, a merchants' guild asking for a charter, a fair on the roads.
   Each choice changes something real (food stocks, garrisons, taxes, happiness, gold). */
import { G, ST, K, CH, hostile, kname, cname, atWar, living } from "./state.js";
import { remK } from "./diplomacy.js";
import { makeRivals } from "./identity.js";
import { dist } from "../core/util.js";
import { registerEvents } from "./events.js";
import { addMod } from "./economy.js";
import { has } from "./city.js";
import { armySize, addUnits, addXp } from "./military.js";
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
  {
    id: "rival_envoy", cat: "Diplomacy", icon: "⚔", title: (c) => `An Insult from ${kname(c.kid)}`,
    when: () => {
      const pk = G.s.player.kid, k = K(pk);
      const r = (k.rivals || []).map(K).find((o) => o && o.alive && !atWar(pk, o.id));
      return r ? { kid: r.id } : null;
    },
    text: (c) => `An envoy of ${kname(c.kid)}, your sworn rivals, arrives with a gift for your court: a jester's cap and bells, "for the ruler of so merry a realm". The hall falls silent. Your knights look to you.`,
    options: (c) => [
      { t: "Send back a sharper gift", tip: "A crate of rotten fish with your compliments. +4 authority, +5 renown; their opinion of you −15 for 2 years.", fx: () => { auth(4); renown(5); remK(c.kid, G.s.player.kid, -15, "Answered our insult", 24); return "Your court roars with laughter. Theirs, you hear, does not."; } },
      { t: "Challenge their champion", tip: `Your ruler's prowess (${CH(K(G.s.player.kid).ruler)?.skills.prw ?? 0}) against theirs. Win: +10 renown, +6 authority. Lose: −6 authority.`, fx: () => {
        const me = CH(K(G.s.player.kid).ruler), them = CH(K(c.kid).ruler);
        const win = G.rng.next() * 20 + (me?.skills.prw || 0) > G.rng.next() * 20 + (them?.skills.prw || 8);
        if (win) { renown(10); auth(6); return `At dawn on the border meadow your lance takes their champion full on the shield. ${kname(c.kid)} sends no more jesters.`; }
        auth(-6); return "You are unhorsed before both courts and limp home under a cloud. The jester's cap stays on the hall wall, a reminder.";
      } },
      { t: "Laugh it off and offer peace", tip: "−3 authority. Their opinion of you +20 for 3 years; if relations climb, the feud may end.", fx: () => { auth(-3); remK(c.kid, G.s.player.kid, 20, "Gracious answer", 36); return "You put on the cap, bow, and drink their ruler's health. Even their envoy smiles."; } },
    ],
  },
  {
    id: "rival_choose", cat: "Diplomacy", icon: "🗡", title: "A Feud for the Taking",
    when: () => {
      const pk = G.s.player.kid, k = K(pk);
      if ((k.rivals || []).length || G.s.day < 360) return null;
      const o = living().find((x) => !x.pirate && x.id !== pk && !(x.rivals || []).length && !k.allies.includes(x.id) && G.s.settlements.some((st) => st.owner === pk && st.neighbors.some((n) => ST(n).owner === x.id)));
      return o ? { kid: o.id } : null;
    },
    text: (c) => `Your marshal speaks after supper, wine in hand: "${kname(c.kid)} grows fat on our border. Name them our rival, lord, and every knight in the realm will sharpen his sword for the day." The chaplain frowns.`,
    options: (c) => [
      { t: `Swear a feud against ${kname(c.kid)}`, tip: "They become your sworn rival: relations −25, border incidents, and wars are likelier on both sides. +8 authority and +5 renown at once.", fx: () => { makeRivals(G.s.player.kid, c.kid, "The oath is sworn over a drawn sword."); auth(8); renown(5); return "The hall cheers. Somewhere across the border, a spy writes it all down."; } },
      { t: "We have enough enemies", tip: "+2 legitimacy (the chaplain approves).", fx: () => { legit(2); return "The marshal shrugs and refills his cup."; } },
    ],
  },
  /* ---- a rival's intrigue turned up by your own people ---- */
  {
    id: "plot_uncovered", cat: "Diplomacy", icon: "🗡", title: (c) => `Forged Letters from ${kname(c.kid)}`,
    when: () => {
      const pk = G.s.player.kid, k = K(pk);
      if (!G.rng.chance(0.25)) return null;
      const r = (k.rivals || []).map(K).find((o) => o && o.alive);
      if (!r) return null;
      const n = living().find((o) => o.id !== pk && o.id !== r.id && !o.pirate && !(r.rivals || []).includes(o.id));
      return n ? { kid: r.id, n: n.id } : null;
    },
    text: (c) => `Your spymaster lays a packet on the table: letters in your own hand, they claim, promising to seize the border towns of ${kname(c.n)}. You never wrote them. The seals are good forgeries, and the courier was paid in the coin of ${kname(c.kid)}.`,
    options: (c) => [
      { t: "Expose the plot before every court", tip: `+6 renown; ${kname(c.n)} thinks better of you (+10), and every realm thinks worse of ${kname(c.kid)} (−8).`, fx: () => {
        renown(6); remK(c.n, G.s.player.kid, 10, "Warned us of a plot", 36);
        for (const o of living()) if (o.id !== c.kid && !o.pirate) remK(o.id, c.kid, -8, "Caught forging letters", 36);
        return `The forgeries are read aloud in three courts. ${kname(c.kid)}'s envoys find doors closing in their faces.`;
      } },
      { t: "Send the letters on, with a twist", tip: `Rewrite them to point at ${kname(c.kid)}: ${kname(c.n)} and ${kname(c.kid)} become sworn rivals; −2 legitimacy if it ever comes out (it will, in part).`, fx: () => {
        makeRivals(c.n, c.kid, "Letters were found that each side swears it never wrote."); legit(-2);
        return `Your clerks work by candlelight. A week later ${kname(c.n)} expels the envoys of ${kname(c.kid)}.`;
      } },
      { t: "Burn them quietly", tip: "Nothing changes; +2 authority for a steady hand.", fx: () => { auth(2); return "The letters curl in the brazier. Your spymaster looks disappointed."; } },
    ],
  },
  /* ---- the town charters at work ---- */
  {
    id: "charter_fair", cat: "Economy", icon: "⚖", title: (c) => `The Charter Fair of ${ST(c.sid).name}`,
    when: () => { const st = mine().find((x) => x.charter === "market" && !x.siege && G.rng.chance(0.35)); return st ? { sid: st.id } : null; },
    text: (c) => `It is fair week in ${ST(c.sid).name}. Under the charter's bunting, cloth-merchants from three realms haggle beside pie-sellers and a bear-leader, and the reeve asks how the crown would have its share.`,
    options: (c) => {
      const st = ST(c.sid), toll = Math.round(40 + st.pop / 25);
      return [
        { t: "Levy the fair tolls", tip: `+${toll} gold; the stallholders grumble (−4 happiness for 4 months).`, fx: () => { gold(toll, "Tolls"); addMod(st, "happy", -4, 120, "Fair tolls"); return "The toll-collectors' chests are heavy by Sunday."; } },
        { t: "Let it run toll-free", tip: "Trade in the town +15% for 6 months.", fx: () => { addMod(st, "trade", 0.15, 180, "A free fair"); return "Word goes round the roads: next year the merchants will come in their hundreds."; } },
        { t: "Sponsor a joust for the crowds", tip: "−80 gold: +5 renown, happiness +6 for 3 months.", ok: () => canPay(80), fx: () => { gold(-80); renown(5); addMod(st, "happy", 6, 90, "The fair joust"); return "Two knights splinter their lances under the bunting. The crowd will talk of nothing else till Michaelmas."; } },
      ];
    },
  },
  {
    id: "cathedral_relic", cat: "Faith", icon: "✝", title: (c) => `A Relic for ${ST(c.sid).name}`,
    when: () => { const st = mine().find((x) => has(x, "cathedral") && !x.relic && !x.siege && G.rng.chance(0.25)); return st ? { sid: st.id } : null; },
    text: (c) => `A travelling friar comes to the new cathedral of ${ST(c.sid).name} with a reliquary of beaten silver: the finger-bone of a saint, he swears, carried out of the East. The chapter would give a great deal to enshrine it. The friar would take a great deal more.`,
    options: (c) => {
      const st = ST(c.sid);
      return [
        { t: "Buy it for the cathedral", tip: "−300 gold: legitimacy +6, and pilgrims bring the town +20% trade for a year.", ok: () => canPay(300), fx: () => { gold(-300); legit(6); st.relic = true; addMod(st, "trade", 0.2, 360, "Pilgrims to the relic"); return "The bone is set in a golden shrine behind the high altar. By Easter the inns are full of pilgrims."; } },
        { t: "Have the bishop examine it first", tip: "Half the time it is true and the friar sells it for 120; otherwise the fraud is exposed (+3 renown).", fx: () => { if (G.rng.chance(0.5)) { if (!canPay(120)) return "The bishop pronounces it genuine, but the treasury cannot meet even the friar's lowered price. He takes it on to another town."; gold(-120); legit(4); st.relic = true; addMod(st, "trade", 0.12, 360, "Pilgrims to the relic"); return "The bishop pronounces it genuine and beats the friar down to a fair price. The shrine is consecrated at Whitsun."; } renown(3); return "The \"saint's finger\" turns out to be a pig's knuckle. The friar leaves town in the stocks, and the story is told in every tavern."; } },
        { t: "Send him on his way", tip: "Nothing changes.", fx: () => "The friar shrugs and takes his silver box to the next town down the road." },
      ];
    },
  },
  {
    id: "burgher_council", cat: "Economy", icon: "🏙", title: (c) => `The Burghers of ${ST(c.sid).name}`,
    when: () => { const st = mine().find((x) => x.raisedDay != null && G.s.day - x.raisedDay < 200 && !x.burghers && !x.siege); return st ? { sid: st.id } : null; },
    text: (c) => `Now that ${ST(c.sid).name} is a city, its richest merchants come to court in furred gowns. They ask for a city council of their own, to keep the peace and the streets and to set the market tolls. In return they offer a handsome gift.`,
    options: (c) => {
      const st = ST(c.sid), gift = Math.round(150 + st.pop / 12);
      return [
        { t: "Grant them a council", tip: `+${gift} gold; trade +10% and happiness +5 for two years; authority −4.`, fx: () => { st.burghers = "granted"; gold(gift, "Burghers' gift"); addMod(st, "trade", 0.1, 720, "A burghers' council"); addMod(st, "happy", 5, 720, "A burghers' council"); auth(-4); return `The council of ${st.name} sits for the first time under a painted ceiling, and the city's seal is cut in silver.`; } },
        { t: "Keep the city under your reeve", tip: "Authority +3; the burghers sulk (happiness −6 for a year).", fx: () => { st.burghers = "refused"; auth(3); addMod(st, "happy", -6, 360, "No council for the burghers"); return "The merchants bow stiffly and go home. Your reeve keeps the keys of the city."; } },
      ];
    },
  },
  {
    id: "muster_day", cat: "Military", icon: "⚔", title: (c) => `Muster Day in ${ST(c.sid).name}`,
    when: () => { const st = mine().find((x) => x.charter === "muster" && !x.siege && G.rng.chance(0.35)); return st ? { sid: st.id } : null; },
    text: (c) => `By the muster rolls every household of ${ST(c.sid).name} sends a man to the meadow with his bill or bow. They stand in their ranks, more or less, and the sergeants await your word.`,
    options: (c) => {
      const st = ST(c.sid), n = Math.max(10, Math.round(st.pop / 60));
      return [
        { t: "Drill them till dusk", tip: "The town's garrison gains experience.", fx: () => { addXp(st.garrison, 0.12); return "By the last light they can wheel and level pikes without killing one another. Mostly."; } },
        { t: "Take the likeliest into the garrison", tip: `+${n} levy spearmen in ${st.name}; −3 happiness for 4 months.`, fx: () => { addUnits(st.garrison, "levy", n, 0.2); addMod(st, "happy", -3, 120, "Men taken at the muster"); return `${n} young men stay behind when the others go home. Their mothers are not pleased.`; } },
        { t: "Send them home to the harvest", tip: "+5 happiness for 3 months.", fx: () => { addMod(st, "happy", 5, 90, "An easy muster"); return "A short muster and a barrel of ale. The town drinks your health."; } },
      ];
    },
  },
  {
    id: "liberties_petition", cat: "Realm", icon: "🕊", title: (c) => `The Burghers of ${ST(c.sid).name} Petition`,
    when: () => { const st = mine().find((x) => x.charter === "liberties" && G.rng.chance(0.3)); return st ? { sid: st.id } : null; },
    text: (c) => `Emboldened by their liberties, the burghers of ${ST(c.sid).name} ask for more: the right to wall their own market, keep their own watch, and pay their dues in one sum at Michaelmas.`,
    options: (c) => {
      const st = ST(c.sid);
      return [
        { t: "Grant it", tip: "+2 legitimacy, happiness +8 for a year, taxes −10% there for a year.", fx: () => { legit(2); addMod(st, "happy", 8, 360, "Liberties widened"); addMod(st, "tax", -0.1, 360, "Dues in one sum"); return "The petition is sealed, and the burghers ring every bell in town."; } },
        { t: "Refuse: the crown's rights are not for sale", tip: "+3 authority; unrest +15 there.", fx: () => { auth(3); st.unrest = Math.min(100, (st.unrest || 0) + 15); return "The burghers go home with long faces. Someone chalks an insult on the reeve's door."; } },
      ];
    },
  },
]);
export const WORLD_EVENTS = true;
