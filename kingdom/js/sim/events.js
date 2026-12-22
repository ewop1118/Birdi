/* Sovereign · sim/events.js
   The decision library. Events fire from the real state of the realm (a drought only where farms
   are, a corsair warning only on a coast, a tax protest only when taxes are high...). Every option
   has immediate effects and many leave lasting ones: modifiers, memories, armies, fleets, plague. */
import { eulogy, rankWord } from "./bynames.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, PK, PC, ctrl, heldBy, ownedBy, chron, notify, cname, kname, living, atWar, inWar, enemiesOf, ageOf, WAR, emit } from "./state.js";
import { addMod, income, expense, garrisonSize, balance, realmStock } from "./economy.js";
import { has, bcount } from "./city.js";
import { relation, remK, makeAlliance, makeTrade, demandTribute, strength, declareWar, makePeace, whitePeace, evalPeace, termsCost, answerAllyCall } from "./diplomacy.js";
import { remember, opinion, courtiers, makeChar, skill, heirs, die } from "./chars.js";
import { civilWar, changeLaw } from "./realm.js";
import { makeArmy, makeFleet, randomOpenSea, nearestSea } from "./newgame.js";
import { armySize, addUnits } from "./military.js";
import { bestTerms } from "./ai.js";
import { RES_INFO, TRAITS } from "../data/defs.js";

const rng = () => G.rng;
const pick = (a) => G.rng.pick(a);
const mine = () => heldBy(G.s.player.kid).filter((st) => st.owner === G.s.player.kid);
const cap = () => (PK().capital != null ? ST(PK().capital) : null);
const g = (v) => (v >= 0 ? `+${Math.round(v)}` : `${Math.round(v)}`) + " gold";
function gold(v) { if (v >= 0) income(PK(), "Events", v); else expense(PK(), "Events", -v); }
function happyAll(v, days, why) { for (const st of mine()) addMod(st, "happy", v, days, why); }
function legit(v) { PK().legitimacy = clamp(PK().legitimacy + v, 0, 100); }
function auth(v) { PK().authority = clamp(PK().authority + v, 0, 100); }
/* The best-stocked of your other towns, if it has grain to spare. */
function granary(c) { return mine().filter((s) => s.id !== c.sid && s.stock.food > 100).sort((a, b) => b.stock.food - a.stock.food)[0] || null; }
/* Give a trait with a chance, unless the character already has it or its opposite. */
function addTrait(c, t, p = 1) { if (c.traits.includes(t) || c.traits.some((x) => TRAITS[x]?.opp === t) || !rng().chance(p)) return; c.traits.push(t); }
function renown(v) { PC().renown = Math.max(0, (PC().renown || 0) + v); }

/* Each event: id, cat, title, icon, when(ctx) → context or null, text(ctx), options [{t, tip, ok?(c), fx(c) → text}] */
export const EVENTS = [
  /* ---------------- Economy ---------------- */
  {
    id: "merchant_company", cat: "Economy", icon: "⚖", title: "A Merchant Company",
    when: () => { const st = mine().filter((s) => s.type !== "castle").sort((a, b) => b.pop - a.pop)[0]; return st && PK().gold > 300 ? { sid: st.id, cost: 400 } : null; },
    text: (c) => `Master Aldo Benvenuti of the Golden Ledger company kneels before you. "Grant us a charter in ${ST(c.sid).name}: warehouses, a counting house, the right to trade under your seal. We will make your market the envy of the coast." The charter costs ${c.cost} gold in fees and favours.`,
    options: [
      { t: "Grant the charter", tip: "−400 gold. +30% trade in the town for 5 years, prosperity grows.", ok: () => PK().gold >= 400, fx: (c) => { gold(-400); addMod(ST(c.sid), "trade", 0.3, 1800, "Golden Ledger charter"); ST(c.sid).prosperity += 8; return "Within a season, laden carts crowd the town gates."; } },
      { t: "Demand a share of their profits", tip: "+25 gold a month as tolls for 3 years; merchants grumble (−5% trade).", fx: (c) => { addMod(ST(c.sid), "tax", 0.15, 1080, "Company tolls"); addMod(ST(c.sid), "trade", -0.05, 1080, "Grumbling merchants"); return "They pay, and complain to anyone who will listen."; } },
      { t: "Send them away", tip: "Nothing happens.", fx: () => "Benvenuti bows stiffly and takes his business to your rivals." },
    ],
  },
  {
    id: "drought", cat: "Economy", icon: "☀", title: "Drought",
    when: () => { const d = G.s.day % 360; if (d < 60 || d > 220) return null; const farms = mine().filter((s) => has(s, "farm")); return farms.length ? { sids: farms.map((s) => s.id) } : null; },
    text: () => `The rains have not come for six weeks. The wheat stands yellow and stunted, wells run low and the reeve warns that this year's harvest will be half of last year's. The village priests ask you to lead a procession for rain.`,
    options: [
      { t: "Open the royal granaries", tip: "Food prices calm: −half of a month's food from the capital, +5 happiness everywhere for a year.", fx: () => { const c = cap(); if (c) c.stock.food *= 0.7; happyAll(5, 360, "The ruler fed us in the drought"); return "The people will not forget who fed them."; } },
      { t: "Dig irrigation channels", tip: "−250 gold, −30 timber. Farms here are protected from the next drought; +10% food for 5 years.", ok: () => PK().gold >= 250, fx: (c) => { gold(-250); for (const sid of c.sids) addMod(ST(sid), "prod", 0.1, 1800, "Irrigation channels"); return "Peasants dig through the summer. The channels will serve for generations."; } },
      { t: "Lead the procession yourself", tip: "+5 legitimacy. Farms produce 50% less for 2 months.", fx: () => { legit(5); G.s.events.mods.push({ key: "drought", v: 1, left: 60, why: "Drought" }); return "You walk barefoot behind the relics. The sky stays clear, but the people saw their ruler pray."; } },
    ],
  },
  {
    id: "iron_find", cat: "Economy", icon: "⛏", title: "A Seam of Ore",
    when: () => { const st = mine().find((s) => !s.deposits.includes("iron") && s.terrain.hills > 0.08); return st ? { sid: st.id } : null; },
    text: (c) => `Shepherds above ${ST(c.sid).name} found red rock where a landslide tore the hillside open. Your steward's men say it is iron ore, and a good seam.`,
    options: [
      { t: "Open a mine at once", tip: "The province gains an iron deposit; −150 gold to start digging (an iron mine can be built).", ok: () => PK().gold >= 150, fx: (c) => { gold(-150); ST(c.sid).deposits.push("iron"); return "The first carts of ore rattle down to the smithies."; } },
      { t: "Sell the rights to a guild", tip: "+300 gold now. The deposit is yours too, but the guild takes 20% of the town's tax for 2 years.", fx: (c) => { gold(300); ST(c.sid).deposits.push("iron"); addMod(ST(c.sid), "tax", -0.2, 720, "Guild mining rights"); return "The miners' guild pays handsomely for the privilege."; } },
    ],
  },
  {
    id: "merchants_tax", cat: "Economy", icon: "📜", title: "The Merchants' Petition",
    when: () => (PK().taxRate >= 0.14 && mine().some((s) => has(s, "market")) ? {} : null),
    text: () => `The guild masters of your towns present a petition sealed with forty seals. Your tolls and taxes, they say, drive caravans to your neighbours' markets. They ask for relief.`,
    options: [
      { t: "Lower the taxes", tip: "Tax rate −3%. +15% trade for 2 years and merchants are pleased.", fx: () => { PK().taxRate = Math.max(0, PK().taxRate - 0.03); for (const st of mine()) addMod(st, "trade", 0.15, 720, "Merchants' relief"); return "The guilds toast your name in every tavern."; } },
      { t: "Offer a two-year exemption on luxury goods", tip: "−200 gold; +10% trade for 2 years.", ok: () => PK().gold >= 200, fx: () => { gold(-200); for (const st of mine()) addMod(st, "trade", 0.1, 720, "Luxury exemption"); return "A clever compromise. The silk merchants are especially grateful."; } },
      { t: "Refuse", tip: "−10% trade for a year; +3 authority.", fx: () => { auth(3); for (const st of mine()) addMod(st, "trade", -0.1, 360, "Snubbed merchants"); return "Some merchants pack up and leave."; } },
    ],
  },
  {
    id: "frost_fair", cat: "Seasons", icon: "⛸", title: "The Water Has Frozen",
    when: () => {
      const d = G.s.day % 360; if (d < 285 || d > 345) return null;
      const w = G.world, W = w.W;
      // a town beside a lake, or on a river, where the ice is thick enough to bear a crowd
      const near = (st) => { if (!w.lake) return false; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const x = st.x + a, y = st.y + b; if (x >= 0 && y >= 0 && x < W && y < w.H && w.lake[y * W + x]) return true; } return false; };
      const st = mine().filter((t) => near(t) || (t.terrain && t.terrain.river)).sort((a, b2) => b2.pop - a.pop)[0];
      return st ? { sid: st.id, lake: near(st) } : null;
    },
    text: (c) => `A hard frost has gripped ${ST(c.sid).name} for three weeks, and the ${c.lake ? "mere" : "river"} is frozen from bank to bank. Boys are already sliding on it with bones strapped to their boots; the alewives eye the ice and see a market. The old ferryman says it will hold. The old ferryman has said many things.`,
    options: [
      { t: "Proclaim a frost fair (100 gold)", tip: "−100 gold. +8 happiness in the town for three months, +renown. The ice may not hold everywhere.", ok: () => PK().gold >= 100, fx: (c) => {
        gold(-100); const st = ST(c.sid); addMod(st, "happy", 8, 90, "The frost fair"); renown(10);
        if (rng().chance(0.18)) { st.pop = Math.max(50, st.pop - 6); addMod(st, "happy", -3, 60, "Drowned at the fair"); return `Booths and braziers crowd the ice: roast ox, hot ale, a pie stall, skittles, even a fiddler. On the third day the ice gives way by the mill and six souls are lost. The fair goes on, quieter.`; }
        return `For a week ${st.name} lives on the ice: tents and braziers, an ox roasted whole, skaters racing for a ham, and a bear that dances (badly). Songs about your fair will be sung for years.`; } },
      { t: "Let the people make their own merriment", tip: "+3 happiness in the town.", fx: (c) => { addMod(ST(c.sid), "happy", 3, 60, "Skating on the ice"); return "Nobody waits for a proclamation. By nightfall half the town is on the ice, falling over and laughing about it."; } },
      { t: "Forbid anyone to set foot on the ice", tip: "No danger, but −2 happiness in the town.", fx: (c) => { addMod(ST(c.sid), "happy", -2, 60, "Forbidden the ice"); return "Watchmen are posted on the banks. The children find a pond the watchmen don't know about."; } },
    ],
  },
  {
    id: "may_day", cat: "Seasons", icon: "🌸", title: "May Morning",
    when: () => {
      const d = G.s.day % 360; if (d < 55 || d > 68) return null;
      const st = mine().sort((a, b2) => b2.pop - a.pop)[0];
      return st ? { sid: st.id } : null;
    },
    text: (c) => `Before dawn the young folk of ${ST(c.sid).name} went out to the woods to bring in the may, and came back with hawthorn in their hair and a birch trunk on their shoulders for a maypole. The priest has preached twice against it already. The guilds ask whether you will crown a May Queen.`,
    options: [
      { t: "Crown a May Queen and pay for the feast (60 gold)", tip: "−60 gold. +6 happiness in the town for four months, +renown.", ok: () => PK().gold >= 60, fx: (c) => { gold(-60); const st = ST(c.sid); addMod(st, "happy", 6, 120, "May Day feast"); renown(6); return `A miller's daughter is crowned with cowslips and walks the streets on a white mare. The maypole goes up in the square, the ribbons tangle exactly as they always do, and ${st.name} dances until the candles are out.`; } },
      { t: "Let the villages keep the old custom", tip: "+3 happiness in the town.", fx: (c) => { addMod(ST(c.sid), "happy", 3, 60, "Dancing round the maypole"); return "The maypole goes up without anyone's leave, as it has for three hundred years."; } },
      { t: "Side with the priest and ban the maypole", tip: "+3 legitimacy (the Church approves), −4 happiness in the town.", fx: (c) => { legit(3); addMod(ST(c.sid), "happy", -4, 90, "The maypole banned"); return "The birch is sawn up for firewood. The bishop writes to thank you. The young folk go to the woods anyway, and now they don't come back until morning."; } },
    ],
  },
  {
    id: "spring_flood", cat: "Seasons", icon: "🌊", title: "The River in Spate",
    when: () => {
      const d = G.s.day % 360; if (d < 5 || d > 50) return null;
      const st = mine().filter((t) => t.terrain && t.terrain.river).sort((a, b2) => b2.pop - a.pop)[0];
      return st ? { sid: st.id } : null;
    },
    text: (c) => `The snow is melting in the hills all at once, and the river at ${ST(c.sid).name} has risen a yard in a night. It is brown and fast and full of branches, and it is already over the lowest meadows. The reeve says the bridge will stand. He wants to know about the warehouses by the water.`,
    options: [
      { t: "Bank up the river with timber and stone (40 wood, 30 stone)", tip: "−40 wood, −30 stone from the town. The low town is saved.", ok: (c) => ST(c.sid).stock.wood >= 40 && ST(c.sid).stock.stone >= 30, fx: (c) => { const st = ST(c.sid); st.stock.wood -= 40; st.stock.stone -= 30; addMod(st, "happy", 2, 60, "Saved from the flood"); return "Every cart in the town hauls stone for two days and nights. The water licks the top of the new bank and goes no further. The reeve gets drunk and makes a speech."; } },
      { t: "Empty the warehouses and let the water have the meadows", tip: "Lose a fifth of the town's food; nobody is hurt.", fx: (c) => { const st = ST(c.sid); st.stock.food = Math.max(0, st.stock.food * 0.8); return `The sacks go up to the church loft and the cattle to the high pasture. The flood takes the low meadows, two haystacks and a mill wheel, then goes down, leaving a fine fat layer of mud that the farmers say will make a good hay year.`; } },
      { t: "Trust the reeve and do nothing", tip: "Probably nothing happens.", fx: (c) => {
        const st = ST(c.sid);
        if (rng().chance(0.4)) { st.stock.food = Math.max(0, st.stock.food * 0.55); addMod(st, "happy", -5, 120, "The flood"); st.pop = Math.max(50, st.pop - 4); return "The reeve was wrong. The water comes through the lower town at night: the warehouses, the tannery, the alehouse. Four are drowned, and half the grain is spoiled."; }
        return "The river rises to the third step of the quay and stops there, as though it had thought better of it. The reeve is unbearable for a week."; } },
    ],
  },
  {
    id: "midsummer", cat: "Seasons", icon: "🔥", title: "Midsummer Fires",
    when: () => {
      const d = G.s.day % 360; if (d < 105 || d > 118) return null;
      const st = mine().filter((t) => t.stock.wood > 40).sort((a, b2) => b2.pop - a.pop)[0];
      return st ? { sid: st.id } : null;
    },
    text: (c) => `It is Saint John's Eve, the shortest night of the year. On the hills around ${ST(c.sid).name} the people are piling brushwood for the bonfires, to leap over for luck and drive cartwheels of fire down the slopes. The woodwardens point out that the summer has been dry.`,
    options: [
      { t: "Give wood from the town's stores for great fires (30 wood)", tip: "−30 wood. +5 happiness in the town for three months. A dry year: the fire may spread.", fx: (c) => {
        const st = ST(c.sid); st.stock.wood = Math.max(0, st.stock.wood - 30); addMod(st, "happy", 5, 90, "Midsummer fires");
        if (rng().chance(0.12)) { st.stock.food = Math.max(0, st.stock.food - 40); addMod(st, "happy", -2, 60, "The barn fire"); return "The fires blaze on every hill and the wheels roll burning to the river. One does not reach it: it finds a tithe barn instead. The harvest of two farms goes up with it."; }
        return "Fires on every hill as far as the eye can see. Couples leap the embers hand in hand, the cattle are driven through the smoke for health, and the sun comes up on a town that has not slept."; } },
      { t: "Small fires, well watched", tip: "+2 happiness in the town.", fx: (c) => { addMod(ST(c.sid), "happy", 2, 60, "Midsummer Eve"); return "A bonfire in the square with a watchman and two buckets beside it. Not the stuff of legend, but nobody's barn burns."; } },
    ],
  },
  {
    id: "bumper_harvest", cat: "Economy", icon: "🌾", title: "A Golden Harvest",
    when: () => { const d = G.s.day % 360; return d > 150 && d < 240 && mine().some((s) => has(s, "farm")) ? {} : null; },
    text: () => `The best harvest in living memory: the barns overflow and grain is stacked in churches. What should be done with the surplus?`,
    options: [
      { t: "Store it in the granaries", tip: "+food in every settlement.", fx: () => { for (const st of mine()) st.stock.food += st.pop * 0.15; return "Every granary is full to the rafters."; } },
      { t: "Sell it abroad", tip: "+gold from the surplus.", fx: () => { const v = mine().reduce((a, st) => a + st.pop * 0.12, 0); gold(v); return `Grain ships sail for foreign markets. The treasury gains ${Math.round(v)} gold.`; } },
      { t: "Hold a harvest feast", tip: "−100 gold. +8 happiness for a year, the nobles like you more.", ok: () => PK().gold >= 100, fx: () => { gold(-100); happyAll(8, 360, "Harvest feast"); for (const c of courtiers(PK().id)) remember(c.id, PK().ruler, 8, "A splendid feast", 24); return "Three days of dancing, ale and roasted oxen."; } },
    ],
  },
  {
    id: "shipyard_funds", cat: "Naval", icon: "⛵", title: "The Shipwrights Want Funds",
    when: () => { const st = mine().find((s) => has(s, "shipyard") || has(s, "docks")); return st ? { sid: st.id } : null; },
    text: (c) => `The master shipwright of ${ST(c.sid).name} has seen the new carvel-built hulls of the south. "Give me 300 gold for seasoned oak and two foreign masters, and I'll build you ships faster than any yard in the world."`,
    options: [
      { t: "Fund the yard", tip: "−300 gold; ships in the queue here finish much faster, +40 naval stores.", ok: () => PK().gold >= 300, fx: (c) => { gold(-300); const st = ST(c.sid); for (const q of st.shipQueue) q.days = Math.ceil(q.days * 0.5); st.stock.naval += 40; return "Adzes ring day and night on the slipways."; } },
      { t: "Not now", tip: "Nothing happens.", fx: () => "The shipwright sighs and goes back to his caulking." },
    ],
  },
  {
    id: "luxury_fair", cat: "Economy", icon: "💎", title: "The Great Fair",
    when: () => { const st = mine().find((s) => s.type === "city" && has(s, "market")); return st ? { sid: st.id } : null; },
    text: (c) => `Merchants from six realms propose holding a great fair in ${ST(c.sid).name}: spices, silks, horses and jugglers. They need the crown's protection and a field outside the walls.`,
    options: [
      { t: "Host the fair", tip: "−150 gold. +250 gold of tolls next month, +20 luxuries, relations with trade partners improve.", ok: () => PK().gold >= 150, fx: (c) => { gold(100); ST(c.sid).stock.luxury += 20; for (const t of PK().trades) remK(t, PK().id, 10, "Hosted the Great Fair", 24); return "The fair is a triumph. Even foreign princes attend."; } },
      { t: "Decline", tip: "Nothing happens.", fx: () => "The merchants take the fair elsewhere." },
    ],
  },
  /* ---------------- Political ---------------- */
  {
    id: "noble_challenge", who: (c) => c.cid, cat: "Politics", icon: "⚔", title: "A Lord's Defiance",
    when: () => { const c = courtiers(PK().id).filter((x) => x.id !== PK().ruler && opinion(x.id, PK().ruler) < 0)[0]; return c ? { cid: c.id } : null; },
    text: (c) => `At the high table, before the whole court, ${cname(c.cid)} refuses to kneel. "I owe my sword to the realm, not to a ${PC().female ? "woman" : "man"} who ${pick(["cannot hold a harbour", "hides behind clerks", "squeezes honest lords dry", "has never seen a battle"])}." The hall falls silent.`,
    options: [
      { t: "Challenge them to a duel", tip: "Your prowess against theirs. Win: +renown and authority. Lose: wounded and humiliated.", fx: (c) => { const me = skill(PC(), "prw") + rng().range(0, 10), them = skill(CH(c.cid), "prw") + rng().range(0, 10); if (me >= them) { renown(40); auth(10); remember(c.cid, PK().ruler, 20, "Bested me in a duel", 60); return `Steel rings in the great hall. You disarm ${cname(c.cid)}, who yields on one knee.`; } PC().wounds++; auth(-10); renown(-10); return "You are cut and must yield. The court whispers for weeks."; } },
      { t: "Have them arrested", tip: "+authority, −legitimacy; the other nobles fear you (−opinion).", fx: (c) => { auth(8); legit(-6); remember(c.cid, PK().ruler, -40, "Threw me in a cell", 120); for (const n of courtiers(PK().id)) remember(n.id, PK().ruler, -6, "Tyranny", 24); return `${cname(c.cid)} is dragged to the tower.`; } },
      { t: "Win them over with gifts", tip: "−150 gold. They like you much more.", ok: () => PK().gold >= 150, fx: (c) => { gold(-150); remember(c.cid, PK().ruler, 30, "Generous ruler", 60); return "A fine horse and a purse of gold soften the proudest heart."; } },
    ],
  },
  {
    id: "corrupt_advisor", who: (c) => c.cid, cat: "Politics", icon: "🪙", title: "Accusations of Corruption",
    when: () => { const seat = Object.keys(PK().council).find((s) => PK().council[s] != null); return seat ? { seat, cid: PK().council[seat] } : null; },
    text: (c) => `An anonymous letter claims your ${c.seat}, ${cname(c.cid)}, has been skimming from the treasury: false ledgers, phantom suppliers and a new manor nobody can account for.`,
    options: [
      { t: "Investigate quietly", tip: "Your intrigue decides: guilty means gold recovered; innocent means no harm.", fx: (c) => { const ok = skill(PC(), "int") + rng().range(0, 12) > 10; if (ok && rng().chance(0.6)) { gold(250); PK().council[c.seat] = null; return `The ledgers don't lie. ${cname(c.cid)} is dismissed and 250 gold recovered.`; } return "Your agents find nothing. The letter was spite."; } },
      { t: "Dismiss them at once", tip: "They leave the council and hate you.", fx: (c) => { PK().council[c.seat] = null; remember(c.cid, PK().ruler, -40, "Dismissed in disgrace", 120); return "Whether guilty or not, they are gone."; } },
      { t: "Ignore the letter", tip: "−3% tax for a year (if it was true, the theft goes on).", fx: () => { for (const st of mine()) addMod(st, "tax", -0.03, 360, "Missing funds"); return "You burn the letter. The accounts stay a little light."; } },
    ],
  },
  {
    id: "alliance_proposal", cat: "Diplomacy", icon: "🤝", title: "An Envoy Proposes an Alliance",
    when: () => { const k = living().filter((x) => !x.pirate && x.id !== PK().id && !PK().allies.includes(x.id) && !atWar(x.id, PK().id) && relation(x.id, PK().id) > 15)[0]; return k ? { kid: k.id } : null; },
    text: (c) => `An envoy of ${kname(c.kid)} arrives with gifts of ${pick(["falcons", "Rhenish wine", "a jewelled reliquary", "white horses"])}. "${cname(K(c.kid).ruler)} believes our houses should stand together. An alliance, sealed by oath."`,
    options: [
      { t: "Swear the alliance", tip: "You become allies: each answers the other's call to war.", fx: (c) => { makeAlliance(PK().id, c.kid); return "Oaths are sworn over the relics."; } },
      { t: "Offer friendship, but no oath", tip: "+15 relations.", fx: (c) => { remK(c.kid, PK().id, 15, "Warm words", 36); return "The envoy leaves satisfied, if not triumphant."; } },
      { t: "Refuse", tip: "−10 relations.", fx: (c) => { remK(c.kid, PK().id, -10, "Spurned our alliance", 36); return "The envoy's smile turns to stone."; } },
    ],
  },
  {
    id: "independence_demand", who: (c) => c.cid, cat: "Politics", icon: "🏰", title: "A Lord Demands Independence",
    when: () => { const st = ownedBy(PK().id).find((s) => s.holder != null && opinion(s.holder, PK().ruler) < -20); return st ? { sid: st.id, cid: st.holder } : null; },
    text: (c) => `${cname(c.cid)}, lord of ${ST(c.sid).name}, sends a herald: "My family held this land before your house was born. We will rule ourselves." Behind the herald, the castle's banners are already lowered.`,
    options: [
      { t: "Let them go", tip: "Lose the settlement peacefully.", fx: (c) => { civilWar(PK(), [ST(c.sid)], CH(c.cid)); const w = G.s.wars[G.s.wars.length - 1]; if (w) whitePeace(w); return `${ST(c.sid).name} leaves your realm without bloodshed.`; } },
      { t: "Buy their loyalty", tip: "−300 gold; their opinion improves a lot.", ok: () => PK().gold >= 300, fx: (c) => { gold(-300); remember(c.cid, PK().ruler, 45, "Paid for my loyalty", 60); return "Gold speaks louder than history."; } },
      { t: "Crush the rebellion", tip: "Civil war: they rise with their levies.", fx: (c) => { civilWar(PK(), [ST(c.sid)], CH(c.cid)); return "So be it. Steel will decide."; } },
    ],
  },
  {
    id: "faction_ultimatum", cat: "Politics", icon: "⚔", title: "The Lords' Ultimatum", forced: true,
    when: () => (PK().faction ? { ...PK().faction } : null),
    text: (c) => `${cname(c.leader)} speaks for ${c.members.length} of your lords. "${c.demand === "independence" ? "We will govern our own lands, free of your crown." : "The crown grows too strong. Lower its authority, or we will lower it for you."}" Their combined levies are ${Math.round(c.ratio * 100)}% as strong as your own forces.`,
    options: [
      { t: "Accept their demands", tip: "Crown authority drops a step (or the lords leave with their lands).", fx: (c) => { const k = PK(); if (c.demand === "independence") { civilWar(k, c.lands.map(ST), CH(c.leader)); const w = G.s.wars[G.s.wars.length - 1]; if (w) whitePeace(w); return "The lords depart with their lands."; } k.laws.authority = k.laws.authority === "high" ? "medium" : "low"; for (const m of c.members) remember(m, k.ruler, 25, "Accepted our demands", 36); legit(-5); return "You yield. The lords are pleased; your power is less."; } },
      { t: "Refuse: let them come", tip: "Civil war.", fx: (c) => { civilWar(PK(), c.lands.map(ST), CH(c.leader)); return "The lords ride out to raise their banners."; } },
      { t: "Arrest the leader (intrigue)", tip: "If your intrigue succeeds the faction collapses; if not, war at once.", fx: (c) => { if (skill(PC(), "int") + rng().range(0, 12) > 14) { remember(c.leader, PK().ruler, -60, "Imprisoned", 180); const st = ST(c.lands[0]); if (st) st.holder = null; return `${cname(c.leader)} is seized in the night. Without a head, the faction scatters.`; } civilWar(PK(), c.lands.map(ST), CH(c.leader)); return "The arrest fails. Rebellion!"; } },
    ],
  },
  {
    id: "succession", who: (c) => c.heir, cat: "Succession", icon: "👑", title: (c) => `The ${rankWord(PK().rank, CH(c.dead)?.female, PK())} Is Dead. Long Live the ${rankWord(PK().rank, CH(c.heir)?.female, PK())}!`, forced: true,
    when: () => null,
    text: (c) => `${cname(c.dead)} has died ${CH(c.dead).deathCause}. The bells toll across ${/ of /.test(PK().name) ? "the " + PK().name : PK().name}. ${eulogy(CH(c.dead), CH(c.dead).died ?? G.s.day)} Now ${cname(c.heir)} takes up the ${PK().rank === "count" || PK().rank === "duke" ? "coronet" : "crown"} and the burden of the realm. Legitimacy is ${Math.round(PK().legitimacy)}.`,
    options: [
      { t: "Hold a grand coronation", tip: "−400 gold; +15 legitimacy, +renown.", ok: () => PK().gold >= 400, fx: () => { gold(-400); legit(15); renown(40); return "Crowned beneath the vaulted nave, the new ruler is cheered through the streets."; } },
      { t: "A modest ceremony", tip: "+5 legitimacy.", fx: () => { legit(5); return "A short service, a quiet oath. There is work to be done."; } },
    ],
  },
  {
    id: "comet", cat: "Omens", icon: "☄", title: "A Star with a Tail", forced: true,
    when: () => null,
    text: () => `Every night for a week a comet has burned low over ${cap() ? cap().name : "the realm"}, its tail stretched across half the sky. Crowds gather on the walls to stare. Some say it foretells the death of a ${PK().rank === "king" || PK().rank === "emperor" ? "king" : "great lord"}; others, a great victory. Everyone is waiting to hear what you will say.`,
    options: [
      { t: "Proclaim it a sign of heaven's favour", tip: "+legitimacy; the doubters may not be convinced.", fx: () => { const z = PC().traits.includes("zealous") || PC().traits.includes("charismatic"); legit(z ? 10 : 6); if (!z && rng().chance(0.35)) { happyAll(-3, 90, "Dread of the comet"); return "The heralds cry it from every cross. Half the realm believes them; the other half bolts its doors at night."; } return "From the cathedral steps you name it heaven's banner over your house. The crowd roars, and believes."; } },
      { t: "Pay the astrologers to read it (150 gold)", tip: "−150 gold; their reading could go either way.", ok: () => PK().gold >= 150, fx: () => { gold(-150); if (rng().chance(0.65)) { renown(15); happyAll(4, 180, "A lucky star"); return "The astrologers pore over their tables for three days and declare it a lucky star for your house. The news spreads faster than the comet."; } happyAll(-2, 90, "A grim reading"); return "The astrologers find nothing good in the stars and are foolish enough to say so in public."; } },
      { t: "Order processions and prayers (80 gold)", tip: "−80 gold; calms the people.", ok: () => PK().gold >= 80, fx: () => { gold(-80); happyAll(3, 120, "Processions against the comet"); return "Relics are carried through the streets by candlelight, and the people sleep a little easier."; } },
    ],
  },
  {
    id: "succession_dispute", who: (c) => c.rival, cat: "Succession", icon: "⚖", title: "A Disputed Succession", forced: true,
    when: () => null,
    text: (c) => `${cname(c.rival)} claims the crown is rightfully theirs and gathers supporters among the lords.`,
    options: [
      { t: "Buy them off with land and gold", tip: "−300 gold; they accept your rule.", ok: () => PK().gold >= 300, fx: (c) => { gold(-300); remember(c.rival, PK().ruler, 40, "Bought my loyalty", 60); PK().claimant = null; return "Your rival kneels, for now."; } },
      { t: "Exile them", tip: "They leave the realm. −5 legitimacy.", fx: (c) => { const r = CH(c.rival); r.kingdom = null; r.role = "exile"; legit(-5); PK().claimant = null; return `${cname(c.rival)} sails into exile.`; } },
      { t: "Let them try", tip: "If they find support, civil war.", fx: (c) => { const lands = ownedBy(PK().id).filter((st) => st.holder != null && opinion(st.holder, PK().ruler) < 0).slice(0, 3); if (lands.length) { civilWar(PK(), lands, CH(c.rival), "throne"); return "The pretender raises their standard!"; } return "Nobody rallies to the pretender. The claim dies quietly."; } },
    ],
  },
  {
    id: "marriage_offer", who: (c) => c.cid, cat: "Family", icon: "💍", title: "A Marriage Proposal",
    when: () => { const me = PC(); if (me.spouse != null || ageOf(me) > 55) return null; const k = living().filter((x) => !x.pirate && x.id !== PK().id && relation(x.id, PK().id) > 0)[0]; if (!k) return null; const cand = G.s.chars.find((c) => c.alive && c.kingdom === k.id && c.spouse == null && c.female !== me.female && ageOf(c) >= 16 && ageOf(c) < 40 && c.id !== k.ruler); return cand ? { kid: k.id, cid: cand.id } : null; },
    text: (c) => `${kname(c.kid)} proposes a match: ${cname(c.cid)}, aged ${ageOf(CH(c.cid))}, known to be ${CH(c.cid).traits.map((t) => t).slice(0, 2).join(" and ")}. Your realm needs heirs, and an alliance of blood binds houses together.`,
    options: [
      { t: "Accept the match", tip: "You marry; relations with their realm improve greatly. Children may follow.", fx: (c) => { import("./diplomacy.js").then((m) => m.arrangeMarriage(PK().ruler, c.cid)); return "The wedding is celebrated with a week of feasting."; } },
      { t: "Decline politely", tip: "−5 relations.", fx: (c) => { remK(c.kid, PK().id, -5, "Declined a marriage", 24); return "Their envoy hides his disappointment."; } },
    ],
  },
  {
    id: "tutor", who: (c) => c.cid, cat: "Family", icon: "📜", title: "A Tutor for the Child",
    when: () => { const ch = PC().children.map(CH).find((c) => c && c.alive && !c.tutored && ageOf(c) >= 6 && ageOf(c) <= 12); return ch ? { cid: ch.id } : null; },
    text: (c) => { const ch = CH(c.cid); return `${ch.name} is ${ageOf(ch)}, and the household argues over ${ch.female ? "her" : "his"} schooling. Your marshal wants a wooden sword in the child's hand by Easter; the chaplain wants a psalter; your steward, who has seen the accounts, wants someone to learn to count.`; },
    options: [
      { t: "Arms and horsemanship", tip: "+3 martial, +2 prowess; may make the child brave.", fx: (c) => { const ch = CH(c.cid); ch.tutored = "arms"; ch.skills.mar = Math.min(20, ch.skills.mar + 3); ch.skills.prw = Math.min(20, ch.skills.prw + 2); addTrait(ch, "brave", 0.4); return `${ch.name} is put up on a pony too big for ${ch.female ? "her" : "him"} and falls off eleven times. On the twelfth ${ch.female ? "she" : "he"} stays on.`; } },
      { t: "Letters, Latin and the law", tip: "+3 learning, +2 diplomacy; may make the child a scholar.", fx: (c) => { const ch = CH(c.cid); ch.tutored = "letters"; ch.skills.lea = Math.min(20, ch.skills.lea + 3); ch.skills.dip = Math.min(20, ch.skills.dip + 2); addTrait(ch, "scholar", 0.25); return `A tutor arrives from the cathedral school with a satchel of books and a cane. ${ch.name} learns to read in a winter.`; } },
      { t: "The counting-house (50 gold)", tip: "−50 gold. +4 stewardship; may make the child an administrator.", ok: () => PK().gold >= 50, fx: (c) => { const ch = CH(c.cid); gold(-50); ch.tutored = "ledger"; ch.skills.ste = Math.min(20, ch.skills.ste + 4); addTrait(ch, "administrator", 0.3); return `${ch.name} spends mornings with the clerks of the exchequer, and by summer can find a missing penny in a page of figures.`; } },
    ],
  },
  {
    id: "coming_of_age", who: (c) => c.cid, cat: "Family", icon: "🗡", title: "Coming of Age",
    when: () => { const ch = PC().children.map(CH).find((c) => c && c.alive && !c.ofAge && ageOf(c) >= 16 && ageOf(c) <= 18 && c.kingdom === PK().id); return ch ? { cid: ch.id } : null; },
    text: (c) => { const ch = CH(c.cid); return `${ch.name} has turned ${ageOf(ch)}. ${ch.female ? "She" : "He"} is a grown ${ch.female ? "woman" : "man"} now in the eyes of the court, and the court is watching how you mark it.`; },
    options: [
      { t: "A feast and a tourney in their honour (150 gold)", tip: "−150 gold. +renown, the court warms to the child; +4 happiness in the capital.", ok: () => PK().gold >= 150, fx: (c) => { const ch = CH(c.cid); ch.ofAge = true; gold(-150); renown(10); ch.renown = (ch.renown || 0) + 15; for (const k2 of courtiers(PK().id)) remember(k2.id, ch.id, 10, "Feasted at their coming of age", 36); if (cap()) addMod(cap(), "happy", 4, 90, "A coming-of-age feast"); return `Three days of feasting. ${ch.name} rides in the tourney, does not disgrace ${ch.female ? "herself" : "himself"}, and dances until the candles gutter.`; } },
      { t: "Give them a seat at the council table", tip: "They learn statecraft: +2 to their two best skills.", fx: (c) => { const ch = CH(c.cid); ch.ofAge = true; const top = Object.entries(ch.skills).sort((a, b) => b[1] - a[1]).slice(0, 2); for (const [k2] of top) ch.skills[k2] = Math.min(20, ch.skills[k2] + 2); return `${ch.name} sits at the foot of the council table, says nothing for a month, and then says something sensible.`; } },
      { t: "A quiet blessing in the chapel", tip: "Nothing more.", fx: (c) => { CH(c.cid).ofAge = true; return "A blessing, a ring, and back to work."; } },
    ],
  },
  {
    id: "fever", who: () => PK().ruler, cat: "Family", icon: "🤒", title: "A Fever at Court",
    when: () => { const me = PC(); return ageOf(me) >= 35 && !me.wounds && G.rng.chance(0.5) ? {} : null; },
    text: () => `You wake soaked and shivering, and by noon you cannot stand. The court physician talks of humours; your confessor talks of your soul; your steward quietly asks where the seal is kept.`,
    options: [
      { t: "Send for a physician from the south (120 gold)", tip: "−120 gold. Most likely a quick recovery.", ok: () => PK().gold >= 120, fx: () => { gold(-120); const me = PC(); if (rng().chance(0.85)) return "The physician bleeds you, feeds you barley water and forbids wine. Infuriatingly, it works. You are on your feet within the week."; me.health = Math.max(0.3, me.health - 0.1); return "The fever breaks at last, but it leaves you weaker than before."; } },
      { t: "Prayers and the relics of the chapel", tip: "+legitimacy if you recover; a risk to your health.", fx: () => { const me = PC(); if (rng().chance(0.65)) { legit(4); return "On the third night the fever breaks. The chaplain calls it a miracle, loudly, in the market square."; } me.health = Math.max(0.3, me.health - 0.15); return "You recover, slowly. Something of the fever stays in your chest on cold mornings."; } },
      { t: "Rest, broth, and no visitors", tip: "A little risk; nothing spent.", fx: () => { const me = PC(); if (rng().chance(0.75)) return "Two weeks in bed, a great deal of broth, and you are yourself again."; me.health = Math.max(0.3, me.health - 0.1); return "It takes a month to shake off, and longer to stop coughing."; } },
    ],
  },
  /* ---------------- Military ---------------- */
  {
    id: "border_scouts", cat: "Military", icon: "👁", title: "Scouts Report Movement",
    when: () => { const e = G.s.armies.find((a) => a.kingdom !== PK().id && !K(a.kingdom).pirate && mine().some((st) => dist(st.x, st.y, a.x, a.y) < 16) && relation(a.kingdom, PK().id) < 0); return e ? { aid: e.id, kid: e.kingdom } : null; },
    text: (c) => `Riders come in lathered and grim: a host flying the banners of ${kname(c.kid)} has been seen near your border, perhaps ${Math.round(armySize(G.s.armies.find((a) => a.id === c.aid) || { units: {} }) / 100) * 100} strong. They have not crossed. Yet.`,
    options: [
      { t: "Raise the levies", tip: "+150 levies in your capital's garrison, −5 happiness for 6 months.", fx: () => { const c2 = cap(); if (c2) addUnits(c2.garrison, "levy", 150, 0.05); happyAll(-5, 180, "Levies called up"); return "The church bells ring the muster."; } },
      { t: "Strengthen the walls", tip: "−120 gold; garrisons in border towns get +60 militia archers.", ok: () => PK().gold >= 120, fx: (c) => { gold(-120); for (const st of mine()) if (G.s.armies.some((a) => a.kingdom === c.kid && dist(a.x, a.y, st.x, st.y) < 20)) addUnits(st.garrison, "militia", 60, 0.1); return "Masons and archers hurry to the border towns."; } },
      { t: "Send an envoy", tip: "+10 relations with them.", fx: (c) => { remK(c.kid, PK().id, 10, "A courteous envoy", 12); return "Your envoy is received with cold courtesy."; } },
    ],
  },
  {
    id: "enemy_raising", cat: "Military", icon: "🛡", title: "War Drums Abroad",
    when: () => { const k = living().find((x) => !x.pirate && x.id !== PK().id && !atWar(x.id, PK().id) && relation(x.id, PK().id) < -20 && strength(x.id) > strength(PK().id)); return k ? { kid: k.id } : null; },
    text: (c) => `Your spies in ${kname(c.kid)} report smiths working through the night and new companies drilling in every town square. ${cname(K(c.kid).ruler)} speaks openly of your realm as "a ripe fruit".`,
    options: [
      { t: "Seek allies", tip: "+15 relations with every realm that dislikes them.", fx: (c) => { for (const o of living()) if (o.id !== c.kid && !o.pirate && relation(o.id, c.kid) < 0) remK(o.id, PK().id, 15, "Common enemy", 36); return "Your envoys ride to every court that fears them."; } },
      { t: "Hire mercenaries", tip: "−400 gold: +150 veteran mercenaries in your capital.", ok: () => PK().gold >= 400 && cap(), fx: () => { gold(-400); addUnits(cap().garrison, "merc", 150, 0.5); return "The Free Company of the Grey Lance signs your contract."; } },
      { t: "Bribe their court", tip: "−200 gold; their relations with you +20.", ok: () => PK().gold >= 200, fx: (c) => { gold(-200); remK(c.kid, PK().id, 20, "Well-placed gifts", 24); return "Coin finds its way into the right pockets."; } },
    ],
  },
  {
    id: "commander_reinforce", cat: "Military", icon: "📯", title: "A Commander Asks for Reinforcements",
    when: () => { const a = G.s.armies.find((x) => x.kingdom === PK().id && (x.siegeId != null || x.supply === "enemy") && armySize(x) > 50); return a ? { aid: a.id } : null; },
    text: (c) => { const a = G.s.armies.find((x) => x.id === c.aid); return `A rider from ${a ? a.name : "the front"}: "${a && a.siegeId != null ? "The siege drags on and the men sicken." : "We are deep in enemy country and the men are weary."} Send fresh troops and supplies, or we cannot hold."`; },
    options: [
      { t: "Send money for supplies", tip: "−150 gold: the army gets 30 days of food and +20% morale.", ok: () => PK().gold >= 150, fx: (c) => { const a = G.s.armies.find((x) => x.id === c.aid); gold(-150); if (a) { a.food += 30; a.morale = Math.min(1.2, a.morale + 0.2); } return "Wagons of bread, beer and arrows roll to the front."; } },
      { t: "Hire mercenaries to join them", tip: "−350 gold: +100 mercenaries join the army.", ok: () => PK().gold >= 350, fx: (c) => { const a = G.s.armies.find((x) => x.id === c.aid); gold(-350); if (a) addUnits(a.units, "merc", 100, 0.5); return "A company of sell-swords rides out to join them."; } },
      { t: "They must make do", tip: "The army loses morale.", fx: (c) => { const a = G.s.armies.find((x) => x.id === c.aid); if (a) a.morale = Math.max(0.2, a.morale - 0.15); return "The rider leaves without hope."; } },
    ],
  },
  {
    id: "fortress_supplies", cat: "Military", icon: "🏰", title: "A Fortress Asks for Supplies",
    when: () => { const st = mine().find((s) => s.type === "castle" && s.id !== PK().capital && s.stock.food < s.pop * 0.1); return st ? { sid: st.id } : null; },
    text: (c) => `The castellan of ${ST(c.sid).name} writes: "Our cellars hold barely a month of bread. If the enemy comes, we cannot endure a siege."`,
    options: [
      { t: "Send grain from your fullest granary", tip: "Moves food from your best-stocked town to the fortress.", ok: (c) => !!granary(c), fx: (c) => { const src = granary(c); const t = Math.min(src.stock.food * 0.3, 400); src.stock.food -= t; ST(c.sid).stock.food += t; return `${Math.round(t)} measures of grain arrive by wagon from ${src.name}.`; } },
      { t: "Buy food locally", tip: "−120 gold: +250 food at the fortress.", ok: () => PK().gold >= 120, fx: (c) => { gold(-120); ST(c.sid).stock.food += 250; return "The castellan buys up every sack in the valley."; } },
      { t: "Ignore it", tip: "Nothing happens now.", fx: () => "The castellan's next letter is shorter." },
    ],
  },
  {
    id: "veterans", cat: "Military", icon: "🎖", title: "Veterans Return",
    when: () => (G.s.stats.battlesWon > 0 && cap() ? {} : null),
    text: () => `Veterans of your wars crowd the taverns, telling tales of your battles. Some want land; some want to serve again; all want to be paid.`,
    options: [
      { t: "Grant them land", tip: "+population and happiness in your capital.", fx: () => { cap().pop += 120; addMod(cap(), "happy", 5, 360, "Veterans settled"); return "Old soldiers become farmers, and grateful ones."; } },
      { t: "Form a veteran company", tip: "−150 gold: +80 men-at-arms with high experience.", ok: () => PK().gold >= 150, fx: () => { gold(-150); addUnits(cap().garrison, "menat", 80, 0.8); return "The Old Company forms beneath your banner."; } },
    ],
  },
  {
    id: "ally_needs_help", cat: "Military", icon: "📯", title: "An Ally Calls for Aid",
    when: () => { const al = PK().allies.find((a) => inWar(a)); return al ? { kid: al } : null; },
    text: (c) => `${cname(K(c.kid).ruler)} writes: "Our enemies press us hard. In the name of our oath, send men, or gold, or both."`,
    options: [
      { t: "Send gold", tip: "−300 gold; +25 relations.", ok: () => PK().gold >= 300, fx: (c) => { gold(-300); income(K(c.kid), "Gifts", 300); remK(c.kid, PK().id, 25, "Sent aid in war", 60); return "Your gold buys them mercenaries."; } },
      { t: "Promise help soon", tip: "+5 relations now; your ally will expect action.", fx: (c) => { remK(c.kid, PK().id, 5, "Promised aid", 12); return "Words cost nothing. For now."; } },
      { t: "Refuse", tip: "−25 relations.", fx: (c) => { remK(c.kid, PK().id, -25, "Abandoned us", 60); return "Your ally will remember this."; } },
    ],
  },
  /* ---------------- Naval ---------------- */
  {
    id: "pirates_report", cat: "Naval", icon: "🏴", title: "Corsairs Sighted",
    when: () => { const st = mine().find((s) => s.coastal && s.pirateThreat); return st ? { sid: st.id } : null; },
    text: (c) => `Fishermen of ${ST(c.sid).name} report black sails on the horizon: corsairs, three ships at least. Merchants refuse to sail without escort.`,
    options: [
      { t: "Put a bounty on their heads", tip: "−150 gold: hired privateers fight them (corsair fleets nearby lose ships).", ok: () => PK().gold >= 150, fx: (c) => { gold(-150); const st = ST(c.sid); for (const f of G.s.fleets) if (K(f.kingdom).pirate && dist(f.x, f.y, st.x, st.y) < 20) { const t = Object.keys(f.ships)[0]; if (t) { f.ships[t].n = Math.max(0, f.ships[t].n - 2); if (!f.ships[t].n) delete f.ships[t]; } } return "Privateers sail out. Two corsair ships burn on the horizon."; } },
      { t: "Build a watchtower and chain", tip: "−200 gold, −40 stone: a defensive tower in the town.", ok: () => PK().gold >= 200, fx: (c) => { gold(-200); const st = ST(c.sid); const t = st.b.find((b) => b.t === "tower"); if (t) t.lvl = Math.min(4, t.lvl + 1); else st.b.push({ t: "tower", x: -1, y: -1, lvl: 1, prog: 8, total: 8 }); return "A tower and a harbour chain will keep raiders out."; } },
      { t: "Accept the risk", tip: "Sea trade here suffers until they go.", fx: () => "The merchants mutter about the crown's protection." },
    ],
  },
  {
    id: "foreign_fleet", cat: "Naval", icon: "⚓", title: "A Foreign Fleet Off the Coast",
    when: () => { const f = G.s.fleets.find((x) => x.kingdom !== PK().id && !K(x.kingdom).pirate && mine().some((st) => st.coastal && dist(st.x, st.y, x.x, x.y) < 10)); return f ? { fid: f.id, kid: f.kingdom } : null; },
    text: (c) => `Sails flying the colours of ${kname(c.kid)} have been seen off your shore, anchored just beyond bowshot. ${atWar(c.kid, PK().id) ? "They are enemies; they may be looking for a beach to land on." : "They claim to be hunting corsairs."}`,
    options: [
      { t: "Man the coast", tip: "+80 militia archers in each coastal town.", fx: () => { for (const st of mine()) if (st.coastal) addUnits(st.garrison, "militia", 80, 0.05); return "Archers line the dunes and harbour walls."; } },
      { t: "Send a pilot boat with greetings", tip: "+8 relations.", fx: (c) => { remK(c.kid, PK().id, 8, "Courteous hosts", 12); return "Wine and fresh bread are rowed out to their flagship."; } },
    ],
  },
  {
    id: "maritime_treaty", cat: "Naval", icon: "📜", title: "A Maritime Treaty",
    when: () => { if (!mine().some((s) => s.coastal)) return null; const k = living().find((x) => !x.pirate && x.id !== PK().id && !PK().trades.includes(x.id) && !atWar(x.id, PK().id) && G.s.settlements.some((s) => s.owner === x.id && s.coastal)); return k ? { kid: k.id } : null; },
    text: (c) => `${kname(c.kid)} proposes a maritime treaty: free passage for merchant ships, shared hunting of corsairs, and the right to shelter in each other's harbours.`,
    options: [
      { t: "Sign the treaty", tip: "A trade agreement, +10 relations.", fx: (c) => { makeTrade(PK().id, c.kid); remK(c.kid, PK().id, 10, "Maritime treaty", 60); return "Seals are pressed; merchant ships hoist both flags."; } },
      { t: "Ask for harbour fees in return", tip: "Trade agreement and +150 gold, but −5 relations.", fx: (c) => { makeTrade(PK().id, c.kid); gold(150); remK(c.kid, PK().id, -5, "Hard bargaining", 24); return "They pay, grudgingly."; } },
      { t: "Decline", tip: "Nothing happens.", fx: () => "Their ambassador sails home." },
    ],
  },
  {
    id: "storm_route", cat: "Naval", icon: "🌊", title: "Storm on the Trade Lanes",
    when: () => { const rt = G.s.routes.find((r) => r.kid === PK().id && r.sea); return rt && G.s.weather.type === "storm" ? { rid: rt.id } : null; },
    text: () => `A great storm has scattered your merchant convoy. Two ships are missing and the rest limp into port with sprung timbers.`,
    options: [
      { t: "Compensate the merchants", tip: "−150 gold; trade confidence holds (+10% trade for a year).", ok: () => PK().gold >= 150, fx: () => { gold(-150); for (const st of mine()) addMod(st, "trade", 0.1, 360, "Insured merchants"); return "Merchants learn that the crown stands behind them."; } },
      { t: "Search for survivors", tip: "+5 happiness in coastal towns.", fx: () => { for (const st of mine()) if (st.coastal) addMod(st, "happy", 5, 180, "Saved sailors"); return "A dozen sailors are pulled from the wreckage."; } },
    ],
  },
  /* ---------------- Civilian ---------------- */
  {
    id: "tax_protest", cat: "People", icon: "✊", title: "Tax Riots",
    when: () => { const st = mine().find((s) => s.happy < 40); return st && PK().taxRate >= 0.12 ? { sid: st.id } : null; },
    text: (c) => `A crowd gathers in the market of ${ST(c.sid).name}, waving pitchforks and burning an effigy of your tax collector. "Bread, not tithes!"`,
    options: [
      { t: "Cut taxes in the town for a year", tip: "−20% tax here for a year, +12 happiness.", fx: (c) => { addMod(ST(c.sid), "tax", -0.2, 360, "Tax relief"); addMod(ST(c.sid), "happy", 12, 360, "Tax relief"); ST(c.sid).unrest = Math.max(0, ST(c.sid).unrest - 30); return "The crowd disperses, cheering."; } },
      { t: "Send in the guard", tip: "Unrest falls, happiness falls further, +authority.", fx: (c) => { ST(c.sid).unrest = Math.max(0, ST(c.sid).unrest - 50); addMod(ST(c.sid), "happy", -8, 360, "Crushed protest"); auth(5); return "Order is restored at spear-point."; } },
      { t: "Hear their grievances", tip: "Your diplomacy decides how it goes.", fx: (c) => { if (skill(PC(), "dip") + rng().range(0, 10) > 12) { addMod(ST(c.sid), "happy", 10, 360, "The ruler listened"); return "You speak to them yourself. They go home calmer."; } addMod(ST(c.sid), "happy", -3, 180, "Empty promises"); return "Your words fall flat."; } },
    ],
  },
  {
    id: "refugees", cat: "People", icon: "🧳", title: "Refugees at the Gates",
    when: () => (G.s.wars.length && cap() ? { from: pick(G.s.wars).defenders[0] } : null),
    text: (c) => `Hundreds of families flee the war in ${kname(c.from)}. They camp outside the walls of ${cap().name} with their carts and cattle, begging entry.`,
    options: [
      { t: "Welcome them", tip: "+300 population, −food, a little unrest at first.", fx: () => { cap().pop += 300; cap().stock.food -= 80; addMod(cap(), "happy", -3, 180, "Crowded streets"); return "New hands for the fields and workshops."; } },
      { t: "Let only craftsmen in", tip: "+80 population and +10% production for a year.", fx: () => { cap().pop += 80; addMod(cap(), "prod", 0.1, 360, "Skilled refugees"); return "Smiths, weavers and masons are let through."; } },
      { t: "Turn them away", tip: "−3 legitimacy.", fx: () => { legit(-3); return "The gates stay closed. Some say the priests wept."; } },
    ],
  },
  {
    id: "village_protection", cat: "People", icon: "🛖", title: "A Village Asks for Protection",
    when: () => { const st = mine().find((s) => s.type === "village" && garrisonSize(s) < 120); return st ? { sid: st.id } : null; },
    text: (c) => `The elders of ${ST(c.sid).name} come with their caps in their hands: bandits burned two farms last week. "We pay our dues, lord. Who protects us?"`,
    options: [
      { t: "Station soldiers", tip: "+60 levies and +20 men-at-arms garrisoned there; −60 gold.", ok: () => PK().gold >= 60, fx: (c) => { gold(-60); addUnits(ST(c.sid).garrison, "levy", 60, 0.1); addUnits(ST(c.sid).garrison, "menat", 20, 0.3); addMod(ST(c.sid), "happy", 6, 360, "Protected by the crown"); return "Soldiers ride in. The bandits melt away."; } },
      { t: "Arm the villagers", tip: "−20 weapons: +40 levies there, a tougher village.", ok: () => realmStock(PK().id, "weapons") >= 20, fx: (c) => { const src = mine().find((s) => s.stock.weapons >= 20); src.stock.weapons -= 20; addUnits(ST(c.sid).garrison, "levy", 40, 0.1); return "Spears are handed out from the armoury."; } },
      { t: "They must fend for themselves", tip: "−8 happiness there.", fx: (c) => { addMod(ST(c.sid), "happy", -8, 360, "Abandoned"); return "The elders leave in silence."; } },
    ],
  },
  {
    id: "plague", cat: "People", icon: "☠", title: "Plague!",
    when: () => { const st = mine().filter((s) => !s.plague && s.pop > 1200)[0]; return st && G.s.day > 300 ? { sid: st.id } : null; },
    text: (c) => `Black boils and fever in the poor quarter of ${ST(c.sid).name}. Physicians are helpless; the priests call it a judgement. Within days it will be everywhere.`,
    options: [
      { t: "Quarantine the town", tip: "Plague is short and contained; trade there collapses for 4 months.", fx: (c) => { ST(c.sid).plague = 2; addMod(ST(c.sid), "trade", -0.8, 120, "Quarantine"); return "Gates are chained. No one enters, no one leaves."; } },
      { t: "Fund physicians and alms", tip: "−200 gold; plague is milder (shorter), +happiness.", ok: () => PK().gold >= 200, fx: (c) => { gold(-200); ST(c.sid).plague = 2; addMod(ST(c.sid), "happy", 6, 360, "The ruler cared for the sick"); return "Herbalists and monks tend the dying."; } },
      { t: "Pray", tip: "The plague runs its course and may spread.", fx: (c) => { ST(c.sid).plague = 4; legit(2); return "Processions wind through the streets."; } },
    ],
  },
  {
    id: "new_district", cat: "People", icon: "🏘", title: "Citizens Petition for a New Quarter",
    when: () => { const st = mine().find((s) => s.pop > 0.9 * (s.type === "city" ? 1800 + bcount(s, "house") * 140 : 450 + bcount(s, "house") * 140)); return st ? { sid: st.id } : null; },
    text: (c) => `${ST(c.sid).name} is bursting at the seams. Families sleep three to a bed. The guilds ask you to fund a new quarter of houses.`,
    options: [
      { t: "Fund a new quarter", tip: "−200 gold: a residential block is built at once.", ok: () => PK().gold >= 200, fx: (c) => { gold(-200); const st = ST(c.sid); const h = st.b.find((b) => b.t === "house" && b.lvl < 3); if (h) h.lvl++; else st.b.push({ t: "house", x: -1, y: -1, lvl: 1, prog: 0 }); import("./city.js").then((m) => { const sp = m.autoSpot(st, "house"); const nb = st.b[st.b.length - 1]; if (sp && nb.x < 0) { nb.x = sp.x; nb.y = sp.y; } else if (!sp && nb.x < 0) st.b.pop(); }); return "Masons and carpenters fill the new streets."; } },
      { t: "Let them build it themselves", tip: "+happiness; nothing else.", fx: (c) => { addMod(ST(c.sid), "happy", 3, 180, "Freedom to build"); return "Ramshackle houses spring up outside the walls."; } },
    ],
  },
  {
    id: "tournament", cat: "People", icon: "🏇", title: "A Grand Tournament",
    when: () => (PK().gold > 400 && !inWar(PK().id) ? {} : null),
    text: () => `Knights from across the world would come to a tournament in your capital: jousting, melee and archery, with a golden falcon for the champion.`,
    options: [
      { t: "Host it and ride in the lists", tip: "−300 gold. Your prowess may win great renown.", fx: () => { gold(-300); const p = skill(PC(), "prw") + rng().range(0, 12); if (p > 16) { renown(80); for (const c of courtiers(PK().id)) remember(c.id, PK().ruler, 10, "A champion ruler", 36); return "You unhorse champion after champion and take the golden falcon!"; } renown(20); if (rng().chance(0.3)) PC().wounds++; return "You ride well but fall in the semi-final."; } },
      { t: "Host it and watch", tip: "−250 gold; +30 renown, nobles like you more.", fx: () => { gold(-250); renown(30); for (const c of courtiers(PK().id)) remember(c.id, PK().ruler, 8, "A splendid tournament", 24); return "A splendid spectacle. Foreign lords speak of your court with envy."; } },
      { t: "Not this year", tip: "Nothing happens.", fx: () => "The heralds are sent home." },
    ],
  },
  {
    id: "heresy", cat: "People", icon: "🔥", title: "A Wandering Preacher",
    when: () => { const st = mine().find((s) => s.happy < 55); return st ? { sid: st.id } : null; },
    text: (c) => `A barefoot preacher draws huge crowds in ${ST(c.sid).name}, saying the rich and the bishops have betrayed God. The bishop demands his arrest.`,
    options: [
      { t: "Arrest him", tip: "+legitimacy, −happiness there.", fx: (c) => { legit(4); addMod(ST(c.sid), "happy", -6, 360, "Arrested preacher"); return "He goes to the dungeon singing hymns."; } },
      { t: "Let him preach", tip: "+happiness there, −legitimacy.", fx: (c) => { legit(-4); addMod(ST(c.sid), "happy", 6, 360, "Tolerated preacher"); return "The crowds grow. The bishop sulks."; } },
    ],
  },
  /* ---------------- Responses to AI diplomacy (queued) ---------------- */
  {
    id: "ai_alliance_offer", cat: "Diplomacy", icon: "🤝", title: "An Offer of Alliance", forced: true, when: () => null,
    text: (c) => `${cname(K(c.from).ruler)} of ${kname(c.from)} offers to bind your realms in alliance.`,
    options: [
      { t: "Accept", tip: "You become allies.", fx: (c) => { makeAlliance(PK().id, c.from); return "The alliance is sealed."; } },
      { t: "Decline", tip: "−10 relations.", fx: (c) => { remK(c.from, PK().id, -10, "Refused our alliance", 24); return "They take it badly."; } },
    ],
  },
  {
    id: "ai_trade_offer", cat: "Diplomacy", icon: "⚖", title: "A Trade Agreement", forced: true, when: () => null,
    text: (c) => `Merchants of ${kname(c.from)} want open markets with your realm.`,
    options: [
      { t: "Sign", tip: "Trade agreement: routes to their towns become possible.", fx: (c) => { makeTrade(PK().id, c.from); return "Merchant caravans set off."; } },
      { t: "Decline", tip: "Nothing happens.", fx: () => "Perhaps another time." },
    ],
  },
  {
    id: "ai_tribute_demand", cat: "Diplomacy", icon: "💰", title: "A Demand for Tribute", forced: true, when: () => null,
    text: (c) => `${cname(K(c.from).ruler)} of ${kname(c.from)} demands tribute: "Pay 40 gold a month for five years, or we will take it ourselves."`,
    options: [
      { t: "Pay", tip: "−40 gold a month for 5 years; −5 legitimacy.", fx: (c) => { demandTribute(c.from, PK().id, 40); legit(-5); return "You pay. For now."; } },
      { t: "Refuse", tip: "They may declare war.", fx: (c) => { remK(c.from, PK().id, -20, "Refused tribute", 36); if (rng().chance(0.6)) { const t = heldBy(PK().id)[0]; if (t) declareWar(c.from, PK().id, { type: "conquest", sid: t.id }); return "They declare war!"; } return "They bluster, but do nothing yet."; } },
    ],
  },
  {
    id: "peace_offer", cat: "War", icon: "🕊", title: "An Envoy Under a White Flag", forced: true, when: () => null,
    text: (c) => { const w = WAR(c.war); if (!w) return "The war is already over."; const t = bestTerms(w, c.score >= 0 ? c.from : G.s.player.kid, Math.abs(c.score)); return `${kname(c.from)} ${c.score >= 0 ? "demands your submission" : "sues for peace"} in the ${w.name}. Terms: ${describeTerms(t, c.score >= 0 ? c.from : G.s.player.kid)}.`; },
    options: [
      { t: "Accept the terms", tip: "The war ends on these terms.", ok: (c) => !!WAR(c.war), fx: (c) => { const w = WAR(c.war); const winner = c.score >= 0 ? c.from : G.s.player.kid; makePeace(w, winner, bestTerms(w, winner, Math.abs(c.score))); return "Peace is signed."; } },
      { t: "Fight on", tip: "The war continues.", fx: () => "The envoy is sent back. The war goes on." },
    ],
  },
  {
    id: "ally_call", cat: "War", icon: "📯", title: "A Call to Arms", forced: true, when: () => null,
    text: (c) => `${kname(c.from)}, your ally, calls you to war: the ${(WAR(c.war) || { name: "war" }).name}. Honour the alliance?`,
    options: [
      { t: "Answer the call", tip: "You join the war on their side.", fx: (c) => { answerAllyCall(c, true); return "Your banners are raised."; } },
      { t: "Refuse", tip: "The alliance breaks; −8 legitimacy.", fx: (c) => { answerAllyCall(c, false); return "Your ally curses your name."; } },
    ],
  },
  {
    id: "heir_named", cat: "Succession", icon: "👑", title: "The Liege's Favour",
    when: () => { const k = PK(); if (k.overlord == null) return null; const L = K(k.overlord); if (heirs(L.id).length || relation(L.id, k.id) < 40) return null; return { lord: L.id }; },
    text: (c) => `${cname(K(c.lord).ruler)}, your liege, is old and childless. In a private audience they say: "Of all my lords, you have served best. I mean to name you my heir."`,
    options: [
      { t: "Accept with gratitude", tip: "When your liege dies, you inherit their whole realm.", fx: (c) => { K(c.lord).namedHeir = PK().id; return "A parchment is sealed. You are heir to the crown."; } },
      { t: "Decline humbly", tip: "+20 relations.", fx: (c) => { remK(c.lord, PK().id, 20, "Humble and loyal", 60); return "Your humility is noted."; } },
    ],
  },
];

export function describeTerms(t, winner) {
  const parts = [];
  if (t.cede && t.cede.length) parts.push("cede " + t.cede.map((s) => ST(s).name).join(", "));
  if (t.gold) parts.push(`${t.gold} gold`);
  if (t.vassal) parts.push("vassalage");
  if (t.independence) parts.push("independence");
  if (t.throne) parts.push("the throne");
  if (t.tribute) parts.push("tribute");
  return parts.join(", ") || "white peace";
}

const BYID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
export const eventDef = (id) => BYID[id];
/* Other modules (encounters on the road, petitions at court) add their own events. */
export function registerEvents(list) { for (const e of list) { if (!BYID[e.id]) EVENTS.push(e); BYID[e.id] = e; } }
/* An event's options may depend on its context (a function of ctx) or be a fixed list. */
export const eventOptions = (e, ctx) => (typeof e.options === "function" ? e.options(ctx) : e.options);

/* ---------------- The event director ----------------
   Events come in three weights. Minor ones are news: a line in the chronicle and, if they touch the
   realm, a small notice, never a pop-up. Important ones ask for a decision. Major ones are rare and can
   turn the reign. The director spaces the decisions out with a random gap in game days (and, when a
   person is watching, a minimum of real time too), sometimes lets two or three come close together,
   keeps the same event and the same kind of event from coming back too soon, waits while you are in a
   battle or a city, and lets a decision send a sequel months or years later. */
export const TIERS = { minor: 0, important: 1, major: 2 };
const MAJOR = new Set(["plague", "faction_ultimatum", "famine", "comet"]);
// answers to things that are happening now: they skip the pacing
const URGENT = new Set(["ally_call", "caravan_attacked"]);
export const tierOf = (e) => e.tier || (MAJOR.has(e.id) ? "major" : "important");
const COOLDOWN = { important: 720, major: 1440 };
/* the look of an event's pop-up, from its category */
export function styleOf(e) {
  const c = e.cat || "";
  if (/Military|War|Intelligence/.test(c)) return "military";
  if (/Naval/.test(c)) return "naval";
  if (/Economy|Trade/.test(c)) return "economic";
  if (/Politics|Succession|Audience|Family|Diplomacy|Realm|Court/.test(c)) return "royal";
  if (/On the Road/.test(c)) return "road";
  return "civic";
}
/** schedule a sequel: event id fires about `days` from now with ctx (note shows under Unresolved) */
export function followUp(id, days, ctx = {}, note = null, urgent = false) {
  const ev = G.s.events;
  (ev.chains = ev.chains || []).push({ id, day: G.s.day + Math.max(1, Math.round(days)), ctx, note, urgent, from: G.s.day });
}
/** real-time pacing: set by the app while a person plays (absent in tests and soaks) */
function realGap(ms) { return G.realNow == null || G.realNow - (G.lastPopupReal ?? -1e12) >= ms; }
function gapDays(tier) {
  const r = G.rng.next();
  // now and then developments come thick and fast; otherwise a quiet stretch to build and fight in
  if (tier !== "major" && r < 0.12) return 5 + Math.floor(G.rng.next() * 8);
  return tier === "major" ? 90 + Math.floor(G.rng.next() * 60) : 40 + Math.floor(G.rng.next() * 70);
}
function choose(e, ctx) { return { id: e.id, ctx, tier: tierOf(e), day: G.s.day }; }
/* Called daily: brings at most one decision forward (the game waits while one is open). */
export function rollEvents() {
  const s = G.s, ev = s.events;
  ev.queue = ev.queue || []; ev.chains = ev.chains || []; ev.hist = ev.hist || [];
  if (ev.next == null) ev.next = 25 + Math.floor(G.rng.next() * 25);
  if (ev.nextMajor == null) ev.nextMajor = 300 + Math.floor(G.rng.next() * 240);
  rollNews();
  if (ev.pending.length) return;
  // your own doings (a meeting on the road) come at once
  if (ev.forced) { ev.pending.push(ev.forced); ev.forced = null; return; }
  for (const call of s.allyCalls || []) ev.queue.push({ id: "ally_call", ctx: call });
  s.allyCalls = [];
  for (const q of ev.queue) if (q.qday == null) q.qday = s.day;
  // envoys do not wait for ever: an offer left four months unanswered lapses
  ev.queue = ev.queue.filter((q) => URGENT.has(q.id) || s.day - q.qday < 120);
  // the same court does not send the same embassy twice while the first still waits
  const seenQ = new Set();
  ev.queue = ev.queue.filter((q) => { const key = q.id + ":" + (q.ctx && (q.ctx.kid ?? q.ctx.from ?? "")); if (seenQ.has(key)) return false; seenQ.add(key); return true; });
  if (G.uiBusy) return;
  const urgent = ev.queue.findIndex((q) => URGENT.has(q.id));
  if (urgent >= 0) { ev.pending.push(ev.queue.splice(urgent, 1)[0]); return; }
  const since = s.day - (ev.lastDay ?? -1e9);
  // sequels of earlier decisions take precedence over chance
  const due = ev.chains.findIndex((c) => c.day <= s.day && (c.urgent || (since >= 12 && realGap(12000))));
  if (due >= 0) {
    const c = ev.chains.splice(due, 1)[0], e = BYID[c.id];
    let ok = true;
    if (e && e.still) { try { ok = !!e.still(c.ctx); } catch { ok = false; } }
    if (e && ok) { ev.pending.push({ id: c.id, ctx: c.ctx, tier: tierOf(e), day: s.day, chain: true }); ev.lastDay = s.day; ev.next = Math.max(ev.next, s.day + 15); }
    return;
  }
  // envoys from other courts: answered in their turn, a little sooner than chance would bring them
  if (ev.queue.length && since >= 20 && realGap(15000)) { ev.pending.push(ev.queue.shift()); ev.lastDay = s.day; ev.next = Math.max(ev.next, s.day + 12); return; }
  if (s.day < ev.next || !realGap(22000) || !G.rng.chance(1 / 6)) return;
  const recent = ev.hist.slice(-3).map((x) => x.cat);
  const lastIds = new Set(ev.hist.slice(-8).map((x) => x.id));
  const elig = [];
  for (const e of EVENTS) {
    if (e.forced) continue;
    const tier = tierOf(e);
    if (tier === "minor") continue;
    if (tier === "major" && s.day < ev.nextMajor) continue;
    if (lastIds.has(e.id)) continue;
    if (ev.last[e.id] != null && s.day - ev.last[e.id] < (e.cooldown || COOLDOWN[tier])) continue;
    let ctx;
    try { ctx = e.when(); } catch { ctx = null; }
    if (!ctx) continue;
    let w = e.weight || 2;
    // the same kind of trouble twice running is less likely; three times, very unlikely
    const same = recent.filter((c) => c === styleOf(e)).length;
    w *= same === 0 ? 1 : same === 1 ? 0.35 : 0.1;
    if (tier === "major") w *= 1.5; // when a great matter is ripe it tends to come
    elig.push({ e, ctx, w });
  }
  if (!elig.length) { ev.next = s.day + 8; return; }
  let r = G.rng.next() * elig.reduce((a, x) => a + x.w, 0), pickd = elig[0];
  for (const x of elig) { r -= x.w; if (r <= 0) { pickd = x; break; } }
  const { e, ctx } = pickd, tier = tierOf(e);
  ev.last[e.id] = s.day;
  ev.lastDay = s.day;
  ev.next = s.day + gapDays(tier);
  if (tier === "major") ev.nextMajor = s.day + 360 + Math.floor(G.rng.next() * 360);
  ev.pending.push(choose(e, ctx));
}
/* ---------------- Minor events: the news ---------------- */
const NEWS = [];
/** news items: {id, cat, when() → ctx|null, text(ctx), mine?(ctx) → touches the player's realm, weight?} */
export function registerNews(list) { NEWS.push(...list); }
function rollNews() {
  const s = G.s, ev = s.events;
  ev.newsLast = ev.newsLast || {};
  if (s.day - (ev.newsDay ?? -1e9) < 4 || !G.rng.chance(1 / 5)) return;
  const elig = [];
  for (const n of NEWS) {
    if (ev.newsLast[n.id] != null && s.day - ev.newsLast[n.id] < (n.cooldown || 200)) continue;
    let ctx; try { ctx = n.when(); } catch { ctx = null; }
    if (ctx) elig.push({ n, ctx });
  }
  if (!elig.length) return;
  const { n, ctx } = G.rng.pick(elig);
  ev.newsLast[n.id] = s.day; ev.newsDay = s.day;
  let text; try { text = n.text(ctx); } catch { return; }
  let ours; try { ours = n.mine ? !!n.mine(ctx) : false; } catch { ours = false; }
  chron(text, "news", ours ? [s.player.kid] : (ctx.kids || []), n.cat);
}
/** the text of a pending event, as shown (kept with the decision for the news history) */
export function eventText(p) { const e = BYID[p.id]; try { return e.text(p.ctx); } catch { return ""; } }
export function resolveEvent(optIndex) {
  const s = G.s;
  const p = s.events.pending.shift();
  if (!p) return null;
  const e = BYID[p.id];
  const o = eventOptions(e, p.ctx)[optIndex];
  if (!o || (o.ok && !o.ok(p.ctx))) { s.events.pending.unshift(p); return "You can't choose that."; }
  const text = eventText(p), title = typeof e.title === "function" ? e.title(p.ctx) : e.title;
  const out = o.fx(p.ctx);
  if (out) chron(`${title}: ${o.t}. ${out}`, "event", [s.player.kid], e.cat);
  const H = (s.events.hist = s.events.hist || []);
  H.push({ day: s.day, id: e.id, title, cat: styleOf(e), tier: p.tier || tierOf(e), text, choice: o.t, out: out || "" });
  if (H.length > 150) H.splice(0, H.length - 150);
  emit("realm");
  return out;
}
export function monthlyEventMods() {
  const m = G.s.events.mods;
  for (const x of m) x.left -= 30;
  G.s.events.mods = m.filter((x) => x.left > 0);
  for (const st of G.s.settlements) { for (const x of st.mods) x.left -= 30; st.mods = st.mods.filter((x) => x.left > 0); }
}
export { RES_INFO };
