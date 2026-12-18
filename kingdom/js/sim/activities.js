/* Sovereign · sim/activities.js
   Things the ruler does in person: drink and listen in taverns (rumours, quests, mercenaries,
   dice), ride in tournaments, hunt, fish, trade in foreign markets, have gear made by a smith,
   throw festivals for the people, and hold audiences at court. The ruler must actually be there:
   at court in the capital, or leading an army to the town or site. */
import { G, K, ST, CH, PK, PC, ctrl, hostile, notify, chron, emit, kname, seasonIdx } from "./state.js";
import { clamp, dist } from "../core/util.js";
import { RES, RES_INFO, UNITS } from "../data/defs.js";
import { addMod, demandOf } from "./economy.js";
import { has, bcount } from "./city.js";
import { addUnits, armySize } from "./military.js";
import { courtiers, remember } from "./chars.js";
import { personName } from "../data/names.js";
import { revealRegion } from "./explore.js";
import { poi } from "./poi.js";
import { boardFor } from "./quests.js";
import { holdAudience } from "./encounters.js";
import { gold, canPay, renown, legit, goods, realmHas, takeGoods, rulerArmy, rulerAt, rulerPos, homeTown, myArmies } from "./adventure.js";

const coolKey = (act, where) => act + ":" + where;
export function cooldown(act, where, days) {
  const t = (G.s.acts || {})[coolKey(act, where)];
  return t != null && G.s.day - t < days ? days - (G.s.day - t) : 0;
}
function use(act, where) { (G.s.acts = G.s.acts || {})[coolKey(act, where)] = G.s.day; G.s.guide = G.s.guide || {}; G.s.guide["act_" + act] = true; }

/* What the ruler can do in a settlement, and why not. Each: {id, icon, name, desc, ok: true|reason} */
export function settlementActivities(st) {
  const s = G.s, pk = s.player.kid, c = ctrl(st);
  const here = rulerAt(st);
  const foe = hostile(pk, c);
  const own = st.owner === pk && st.occ == null;
  const out = [];
  const add = (id, icon, name, desc, ok) => out.push({ id, icon, name, desc, ok: !here ? "Your ruler must be here" : foe ? "Hostile town" : ok });
  const big = st.type === "city", castle = st.type === "castle";
  // every place has somewhere to drink; castles keep an armourer, and a capital's steward will
  // always deal in goods even before the town has a market square
  add("tavern", "🍺", castle && !bcount(st, "tavern") ? "Garrison alehouse" : "Tavern", "Rumours, work, mercenaries and dice.", true);
  add("market", "⚖", "Market", "Buy and sell goods with your own treasury.", has(st, "market") || big || PK().capital === st.id ? true : "No market here (build one)");
  add("smith", "⚒", castle && !has(st, "blacksmith") ? "Armourer" : "Smith", "Have finer arms, armour or a horse made for the ruler.", has(st, "blacksmith") || big || castle ? true : "No smith here (build a blacksmith)");
  add("tournament", "🏇", "Tournament", "Ride in the lists for gold and renown.", big ? (cooldown("tournament", st.id, 120) ? `Next tournament in ${cooldown("tournament", st.id, 120)} days` : true) : "Only cities hold tournaments");
  add("hunt", "🦌", "Hunt", "Ride out after deer, boar or wolves.", st.terrain.forest > 0.12 || castle || has(st, "lumber") ? (cooldown("hunt", "r", 25) ? `Rest first (${cooldown("hunt", "r", 25)} days)` : true) : "No good hunting near here");
  add("fish", "🎣", "Fishing", "Nets, lines and boats.", st.coastal || st.onRiver ? (cooldown("fish", "r", 20) ? `Rest first (${cooldown("fish", "r", 20)} days)` : true) : "No water near here");
  if (own) add("festival", "🎉", "Festival", "Throw a feast or a fair for the people.", cooldown("festival", st.id, 180) ? `Again in ${cooldown("festival", st.id, 180)} days` : true);
  if (own && PK().capital === st.id) add("audience", "👑", "Hold an audience", "Hear petitions and judge disputes at court.", cooldown("audience", "court", 30) ? `Again in ${cooldown("audience", "court", 30)} days` : true);
  return out;
}

/* ---------------- tavern ---------------- */
export function tavernRumour(st) {
  if (cooldown("rumour", st.id, 20)) return { err: `The regulars have nothing new (${cooldown("rumour", st.id, 20)} days)` };
  if (!canPay(10)) return { err: "Needs 10 gold" };
  gold(-10); use("rumour", st.id);
  const s = G.s, r = G.rng.next();
  const hidden = (s.pois || []).filter((p) => p.hidden && dist(p.x, p.y, st.x, st.y) < 45).sort((a, b) => dist(a.x, a.y, st.x, st.y) - dist(b.x, b.y, st.x, st.y));
  const camps = (s.pois || []).filter((p) => p.type === "bandits" && !p.cleared && !p.found && dist(p.x, p.y, st.x, st.y) < 35);
  const unknown = s.settlements.filter((o) => !o.known && dist(o.x, o.y, st.x, st.y) < 45);
  if (r < 0.35 && hidden.length) { const p = hidden[0]; p.hidden = false; p.found = true; emit("explore"); return { text: `A drunk tinker swears there's ${p.type === "hoard" ? "treasure buried" : "something strange"} out at ${p.name}. It is marked on your map.`, focus: { poi: p.id } }; }
  if (r < 0.6 && camps.length) { const p = G.rng.pick(camps); p.found = true; revealRegion(p.x, p.y, 4); return { text: `"Don't take the road past ${p.name}," says the innkeeper. "Outlaws." Their camp is now marked.`, focus: { poi: p.id } }; }
  if (r < 0.85 && unknown.length) { const o = G.rng.pick(unknown); revealRegion(o.x, o.y, 8); return { text: `A carter describes the road to ${o.name}, a ${o.type} of ${kname(ctrl(o))}, in loving detail. It is now on your map.`, focus: { sid: o.id } }; }
  const k = G.rng.pick(s.kingdoms.filter((x) => x.alive && !x.pirate));
  const ruler = CH(k.ruler);
  return { text: G.rng.pick([`They say ${ruler.name} of ${k.name} has ${ruler.traits.includes("greedy") ? "emptied the treasury on jewels" : ruler.traits.includes("wrathful") ? "hanged a cook for burnt bread" : "not been seen in public for a month"}.`, `Grain is dear in the south this year; merchants are buying.`, `A shepherd saw wolves the size of ponies on the high moor.`, `They say the corsairs winter in a hidden cove beyond the cape.`]) };
}
export function tavernRound(st) {
  if (cooldown("round", st.id, 30)) return { err: `You bought a round recently (${cooldown("round", st.id, 30)} days)` };
  if (!canPay(30)) return { err: "Needs 30 gold" };
  gold(-30); use("round", st.id); renown(3);
  if (st.owner === G.s.player.kid) addMod(st, "happy", 3, 180, "The ruler bought a round");
  return { text: "\"To the crown!\" Tankards bang on every table. They will drink to you for a week." };
}
export function tavernDice(st, bet) {
  if (!canPay(bet)) return { err: `Needs ${bet} gold` };
  if (cooldown("dice", st.id, 3)) return { err: "The dicers want a rest" };
  use("dice", st.id);
  const c = PC();
  const p = clamp(0.42 + c.skills.int * 0.008, 0.4, 0.58);
  const me = 1 + G.rng.int(1, 6) + G.rng.int(1, 6), them = G.rng.int(1, 6) + G.rng.int(1, 6) + (G.rng.next() < p ? 0 : 2);
  if (me > them) { gold(bet, "Gambling"); return { text: `You throw ${me - 1} against ${them}. The pot is yours: +${bet} gold.`, win: true }; }
  gold(-bet, "Gambling");
  return { text: `You throw ${me - 1} against ${them}. The soldier rakes in your ${bet} gold with a grin.`, win: false };
}
export function mercOffer(st) {
  const a = rulerArmy();
  const n = st.type === "city" ? 60 : 30, price = Math.round(UNITS.merc.cost.gold * 0.85);
  return { n, price, total: n * price, ok: !a ? "Your ruler must be leading an army to take them on" : cooldown("merc", st.id, 60) ? `The company has already left (${cooldown("merc", st.id, 60)} days)` : !canPay(n * price) ? `Needs ${n * price} gold` : true };
}
export function hireMercs(st) {
  const o = mercOffer(st);
  if (o.ok !== true) return { err: o.ok };
  gold(-o.total, "Mercenaries"); use("merc", st.id);
  addUnits(rulerArmy().units, "merc", o.n, 0.55);
  return { text: `${o.n} veterans of the ${G.rng.pick(["White", "Iron", "Black", "Golden", "Free"])} Company sign your articles.` };
}
export { boardFor };

/* ---------------- market (any friendly town, with the player's own treasury) ---------------- */
export const buyPrice = (st, r) => Math.max(1, st.prices[r] * 1.1);
export const sellPrice = (st, r) => Math.max(0.5, st.prices[r] * 0.88);
export function marketBuy(st, r, n) {
  const p = buyPrice(st, r) * n;
  if (!canPay(p)) return { err: `Needs ${Math.round(p)} gold` };
  if ((st.stock[r] || 0) < n) return { err: `${st.name} has only ${Math.floor(st.stock[r] || 0)} for sale` };
  gold(-p, "Market purchases");
  st.stock[r] -= n;
  const home = goods(r, n, st.x, st.y);
  st.prices[r] *= 1 + Math.min(0.3, n / (demandOf(st, r) * 4 + 10));
  G.s.guide.trade = true;
  return { text: `Bought ${n} ${RES_INFO[r].name.toLowerCase()} for ${Math.round(p)} gold, sent to ${home ? home.name : "your stores"}.` };
}
export function marketSell(st, r, n) {
  if (!realmHas(r, n)) return { err: `You don't have ${n} ${RES_INFO[r].name.toLowerCase()}` };
  const p = sellPrice(st, r) * n;
  takeGoods(r, n);
  st.stock[r] = (st.stock[r] || 0) + n;
  gold(p, "Market sales");
  st.prices[r] *= 1 - Math.min(0.25, n / (demandOf(st, r) * 4 + 10));
  G.s.guide.trade = true;
  return { text: `Sold ${n} ${RES_INFO[r].name.toLowerCase()} for ${Math.round(p)} gold.` };
}
/* the best deals in this market compared with your capital */
export function marketTips(st) {
  const home = homeTown();
  if (!home || home === st) return [];
  return RES.map((r) => [r, st.prices[r] / Math.max(0.1, home.prices[r])]).filter(([, q]) => q > 1.25 || q < 0.8).sort((a, b) => Math.abs(1 - b[1]) - Math.abs(1 - a[1])).slice(0, 3);
}

/* ---------------- smith ---------------- */
export const GEAR = { weapon: ["Rusty blade", "Arming sword", "Fine longsword", "Masterwork sword", "Damascened blade", "Legendary blade"], armor: ["Padded jack", "Mail hauberk", "Mail and plates", "Brigandine", "Full plate", "Gothic harness"], horse: ["Pony", "Rouncey", "Courser", "Destrier", "Great destrier", "Legendary charger"] };
export const gearCost = (lvl) => ({ gold: 120 + lvl * 110, iron: 8 + lvl * 6, steel: lvl >= 3 ? lvl * 3 : 0 });
export function upgradeGear(slot) {
  const c = PC(); c.gear = c.gear || { armor: 1, weapon: 1, horse: 1 };
  const lvl = c.gear[slot];
  if (lvl >= 5) return { err: "Already the finest" };
  const cost = gearCost(lvl);
  if (!canPay(cost.gold)) return { err: `Needs ${cost.gold} gold` };
  const res = slot === "horse" ? "horses" : "iron";
  const need = slot === "horse" ? 1 : cost.iron;
  if (!realmHas(res, need)) return { err: `Needs ${need} ${res} in your towns` };
  if (cost.steel && slot !== "horse" && !realmHas("steel", cost.steel)) return { err: `Needs ${cost.steel} steel` };
  gold(-cost.gold, "Gear"); takeGoods(res, need); if (cost.steel && slot !== "horse") takeGoods("steel", cost.steel);
  c.gear[slot] = lvl + 1;
  G.s.guide.act_smith = true;
  return { text: `The ${slot === "horse" ? "horse-coper leads out" : "smith hands over"} a ${GEAR[slot][lvl + 1].toLowerCase()}.` };
}

/* ---------------- festival ---------------- */
export const FESTIVALS = {
  feast: { name: "Feast day", cost: 120, food: 60, desc: "+8 happiness for 6 months, +3 renown." },
  fair: { name: "Market fair", cost: 200, food: 0, desc: "+15% trade for a year, +3 prosperity." },
  harvest: { name: "Harvest festival", cost: 80, food: 100, desc: "Autumn only. +10 happiness for a year, +2 legitimacy.", season: 2 },
  saint: { name: "Saint's day procession", cost: 90, food: 0, desc: "+3 legitimacy, +5 happiness for 6 months." },
};
export function holdFestival(st, id) {
  const f = FESTIVALS[id];
  if (cooldown("festival", st.id, 180)) return { err: "Too soon for another festival" };
  if (f.season != null && seasonIdx(G.s.day) !== f.season) return { err: "Only in autumn" };
  if (!canPay(f.cost)) return { err: `Needs ${f.cost} gold` };
  if (f.food && !realmHas("food", f.food)) return { err: `Needs ${f.food} food` };
  gold(-f.cost, "Festivals"); if (f.food) takeGoods("food", f.food);
  use("festival", st.id);
  if (id === "feast") { addMod(st, "happy", 8, 180, "A feast day"); renown(3); }
  if (id === "fair") { addMod(st, "trade", 0.15, 360, "Market fair"); st.prosperity = Math.min(100, st.prosperity + 3); }
  if (id === "harvest") { addMod(st, "happy", 10, 360, "Harvest festival"); legit(2); }
  if (id === "saint") { legit(3); addMod(st, "happy", 5, 180, "Saint's day"); }
  chron(`A ${f.name.toLowerCase()} in ${st.name}.`, "realm", [G.s.player.kid]);
  return { text: { feast: "Oxen turn on spits in the square. Music until dawn.", fair: "Merchants from three realms set up their stalls.", harvest: "Garlands, dancing and the last sheaf carried home in triumph.", saint: "Relics borne through the streets, candles in every window." }[id] };
}
export function audience() {
  if (cooldown("audience", "court", 30)) return { err: "You held court recently" };
  use("audience", "court");
  holdAudience();
  return { text: null };
}

/* ---------------- tournament: three rounds of choices ---------------- */
export function startTournament(st) {
  if (cooldown("tournament", st.id, 120)) return { err: "No tournament for now" };
  if (!canPay(50)) return { err: "The entry fee is 50 gold" };
  gold(-50, "Tournaments"); use("tournament", st.id);
  const rivals = [0, 1, 2].map(() => ({ name: personName(G.rng, st.culture, false) + " of " + G.rng.pick(["the Marches", "the Vale", "the Isles", "the Old Keep", "the Three Rivers"]), skill: G.rng.int(6, 15) }));
  G.s.guide.act_tournament = true;
  return { t: { sid: st.id, round: 0, wins: 0, rivals, log: [] } };
}
export const TOURNEY_ROUNDS = [
  { name: "The Joust", stat: "horse", opts: [["Aim for the shield", "Steady and safe.", 0, 0], ["Aim for the helm", "Risky: a clean hit wins outright, a miss can unhorse you.", 4, 0.18], ["Brace and let them break on you", "Defensive: hard to beat, hard to win.", -1, 0]] },
  { name: "The Melee", stat: "weapon", opts: [["Press the attack", "Strength against strength.", 2, 0.1], ["Feint and counter", "Cunning: uses your intrigue as well as your arm.", 0, 0.04], ["Hold your guard", "Patient and safe.", -2, 0]] },
  { name: "The Archery", stat: "armor", opts: [["Take careful aim", "Slow and sure.", 0, 0], ["Shoot quickly", "Fast hands, more arrows, less accuracy.", 1, 0], ["Attempt the trick shot", "Split the willow wand: glory or ridicule.", 5, 0]] },
];
export function tourneyRound(t, choice) {
  const R = TOURNEY_ROUNDS[t.round], o = R.opts[choice];
  const c = PC(), g = c.gear || { armor: 1, weapon: 1, horse: 1 };
  const rival = t.rivals[t.round];
  let me = c.skills.prw + g[R.stat] * 1.4 + G.rng.range(0, 10) + (t.round === 1 && choice === 1 ? c.skills.int * 0.35 : 0) + (t.round === 2 ? c.skills.mar * 0.3 : 0);
  const them = rival.skill + 3 + G.rng.range(0, 10);
  const spread = o[2] > 2 ? G.rng.range(-o[2], o[2] + 2) : o[2];
  me += spread;
  const win = me >= them;
  let hurt = false;
  if (o[3] && G.rng.chance(o[3])) { hurt = true; c.wounds = (c.wounds || 0) + 1; c.health = Math.max(0.3, (c.health || 1) - 0.06); }
  if (win) t.wins++;
  const line = win ? G.rng.pick([`You beat ${rival.name} to wild cheers.`, `${rival.name} yields. The crowd roars your name.`, `A clean victory over ${rival.name}.`]) : G.rng.pick([`${rival.name} has the better of you.`, `You lose to ${rival.name} by a hair.`, `${rival.name} is simply better today.`]);
  t.log.push(`${R.name}: ${o[0].toLowerCase()}. ${line}${hurt ? " You take a painful knock." : ""}`);
  t.round++;
  if (t.round >= 3) {
    const st = ST(t.sid);
    if (t.wins >= 2) {
      gold(300, "Tournaments"); renown(40); legit(4);
      for (const cc of courtiers(PK().id)) remember(cc.id, PK().ruler, 8, "A champion ruler", 36);
      t.result = `Champion of ${st.name}! The golden circlet, 300 gold and the adoration of the crowd (+40 renown, +4 legitimacy).`;
      chron(`${c.name} won the tournament at ${st.name}.`, "realm", [G.s.player.kid]);
    } else if (t.wins === 1) { renown(12); t.result = "A respectable showing: one victory and much admired horsemanship (+12 renown)."; }
    else { renown(2); t.result = "No victories this time. The heralds are kind (+2 renown)."; }
  }
  return t;
}

/* ---------------- hunting ---------------- */
export const HUNTS = {
  deer: { name: "Stag hunt", desc: "Safe: venison for the table (+60 food), +4 renown.", risk: 0.02, diff: 0 },
  boar: { name: "Boar hunt", desc: "+12 renown and a fine trophy; boars gore careless hunters.", risk: 0.14, diff: 3 },
  wolves: { name: "Wolf hunt", desc: "+18 renown, the villages are grateful; dangerous.", risk: 0.2, diff: 5 },
  royal: { name: "Royal hunt with your lords", desc: "−80 gold: your nobles like you more (+10 opinion), +6 renown.", risk: 0.05, diff: 1, cost: 80 },
};
export function hunt(kind, where) {
  const h = HUNTS[kind], c = PC(), g = c.gear || { horse: 1, weapon: 1 };
  if (cooldown("hunt", "r", 25)) return { err: "Your ruler needs rest" };
  if (h.cost && !canPay(h.cost)) return { err: `Needs ${h.cost} gold` };
  if (h.cost) gold(-h.cost, "Hunting");
  use("hunt", "r");
  const bonus = where && where.poi != null && poi(where.poi)?.type === "hunting" ? 3 : 0;
  const roll = c.skills.prw + g.horse + g.weapon * 0.6 + G.rng.range(0, 10) + bonus;
  const ok = roll > 7 + h.diff;
  let txt = "";
  const pos = rulerPos();
  if (ok) {
    const sn = seasonIdx(G.s.day);
    if (kind === "deer") { goods("food", 60, pos?.x, pos?.y); renown(4); txt = ["A fallow buck, flushed from the bracken among the bluebells. Venison for the whole household.", "A twelve-point stag after a long chase through the summer woods. Venison for the whole household.", "The rut is on and the stags are bold: a royal of twelve points, taken at the edge of the beech wood. Venison for the whole household.", "Tracks in the fresh snow lead you to a hind in the hollow. Venison for the whole household, in the hungry season."][sn]; }
    if (kind === "boar") { renown(12); goods("luxury", 1, pos?.x, pos?.y); txt = "The boar charges; your spear holds. Its tusks will hang in the hall."; }
    if (kind === "wolves") { renown(18); for (const st of G.s.settlements) if (st.owner === G.s.player.kid && pos && dist(st.x, st.y, pos.x, pos.y) < 12) addMod(st, "happy", 5, 360, "The wolves were hunted"); txt = sn === 3 ? "Hunger had brought the pack down to the folds. Now it is broken, and the shepherds bring you cheese and blessings." : "The pack is broken. Shepherds bring you cheese and blessings."; }
    if (kind === "royal") { renown(6); for (const cc of courtiers(PK().id)) remember(cc.id, PK().ruler, 10, "A splendid hunt", 24); txt = "Hawks, hounds and a feast under the oaks. Your lords will remember it."; }
  } else txt = kind === "royal" ? (seasonIdx(G.s.day) === 3 ? "Sleet all day and no game; still, the mulled wine was good." : "Rain all day and no game; still, the wine was good.") : seasonIdx(G.s.day) === 3 ? "The trail is lost where the snow gives way to bare rock. A long, cold ride home empty-handed." : "The quarry escapes into the thicket. A long ride home empty-handed.";
  if (G.rng.chance(h.risk * (ok ? 0.6 : 1.4))) { c.wounds = (c.wounds || 0) + 1; c.health = Math.max(0.3, (c.health || 1) - 0.08); txt += ` ${kind === "boar" ? "A tusk opens your thigh" : "Your horse falls at a ditch"}: you are wounded.`; }
  return { text: txt, ok };
}

/* ---------------- fishing ---------------- */
export const FISHING = {
  line: { name: "Fish quietly from the bank", desc: "Rest and reflection: better health, +1 legitimacy." },
  nets: { name: "Haul nets with the fishermen", desc: "+80 food and the locals' affection." },
  sea: { name: "Sail out to the deep banks", desc: "Coast only. Big catches, sometimes pearls; storms are dangerous.", coast: true },
};
export function fish(kind, st) {
  if (cooldown("fish", "r", 20)) return { err: "Your ruler needs rest" };
  const f = FISHING[kind], c = PC();
  if (f.coast && st && !st.coastal) return { err: "Only from a coastal town" };
  use("fish", "r");
  const pos = rulerPos();
  const sn = seasonIdx(G.s.day);
  if (kind === "line") { c.health = Math.min(1, (c.health || 0.8) + 0.05); legit(1); return { text: sn === 3 && !(st && st.coastal) ? "A hole cut in the ice, a stool, a fur and a flask. Two pike and a clearer head." : sn === 0 ? "The mayfly are hatching and the trout rising to them. Three fat fish and a clearer head." : "A quiet afternoon. Three trout and a clearer head." }; }
  if (kind === "nets") { goods("food", 80, pos?.x, pos?.y); if (st && st.owner === G.s.player.kid) addMod(st, "happy", 4, 180, "The ruler hauled nets with us"); return { text: sn === 3 && st && !st.coastal ? "Hauling nets with frozen hands beside the fishermen, through a gap in the ice. Eels and bream by the basket, and the fishwives will talk of you for years." : "Silver herring by the barrel. The fishwives will talk of you for years." }; }
  const storm = G.s.weather.type === "storm";
  if (storm && G.rng.chance(0.35)) { c.wounds = (c.wounds || 0) + 1; c.health = Math.max(0.3, (c.health || 1) - 0.1); return { text: "A squall nearly capsizes the boat. You are hauled out half-drowned." }; }
  goods("food", 140, pos?.x, pos?.y);
  if (G.rng.chance(0.18)) { gold(150, "Treasure"); goods("luxury", 4, pos?.x, pos?.y); return { text: "A great catch, and in one oyster bed: pearls! (+150 gold, +4 luxuries)" }; }
  return { text: "Cod as long as a man's arm. +140 food." };
}
export { revealRegion, myArmies, armySize, kname, homeTown };
