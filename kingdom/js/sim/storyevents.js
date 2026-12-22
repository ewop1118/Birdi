/* Sovereign · sim/storyevents.js
   Decisions with a memory. Each of these situations comes from the realm as it is (a lord who wants a
   particular town, a governor with a particular reputation, a general camped within reach of a
   particular enemy fortress) and leaves something behind: a lord's grudge that can grow into an
   opposition and then a defection, a trading house that can grow into the richest in the kingdom,
   a debt that may or may not be repaid. Sequels are scheduled with followUp and arrive months or
   years later, if what they need is still true.
   Event fields beyond the basics: tier (minor | important | major), who(ctx) → a character to show,
   info(ctx) → [label, value] facts for the pop-up, inspect(ctx) → [{t, sid | army | city}] buttons
   that look without deciding, still(ctx) → whether a scheduled sequel still makes sense. */
import { G, K, ST, CH, AR, FL, PK, ctrl, hostile, kname, cname, chron, atWar, inWar, living, ageOf } from "./state.js";
import { registerEvents, registerNews, followUp } from "./events.js";
import { addMod, buildCost, startBuild, canBuild, garrisonSize } from "./economy.js";
import { has, autoSpot, wallLevel } from "./city.js";
import { relation, remK, makeTrade, makeAlliance, strength, borders } from "./diplomacy.js";
import { remember, opinion, courtiers, skill } from "./chars.js";
import { grantLand, revokeLand, setGovernor, demesne } from "./realm.js";
import { armySize, avgMorale } from "./military.js";
import { transfer } from "./siege.js";
import { besiege, freeArmies, daysTo } from "./warcommand.js";
import { revealRegion, isExplored } from "./explore.js";
import { gold, canPay, legit, auth, renown } from "./adventure.js";
import { BUILDINGS, TRAITS } from "../data/defs.js";

const pk = () => G.s.player.kid;
const mine = () => G.s.settlements.filter((st) => st.owner === pk() && st.occ == null);
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const lords = () => courtiers(pk()).filter((c) => c.id !== PK().ruler && ageOf(c) >= 18);
const has1 = (c, ...t) => t.some((x) => c.traits.includes(x));
const nm = (cid) => cname(cid);
const op = (cid) => opinion(cid, PK().ruler);
const traitText = (c) => c.traits.map((t) => (TRAITS[t] ? TRAITS[t].name : t)).join(", ") || "none of note";
const grudge = (c, v) => { c.grudge = Math.max(0, (c.grudge || 0) + v); return c.grudge; };
const P = (cid) => (CH(cid) && CH(cid).female ? { Hc: "She", hc: "she", Hs: "Her", hs: "her", hm: "her", hf: "herself" } : { Hc: "He", hc: "he", Hs: "His", hs: "his", hm: "him", hf: "himself" });
const alive = (cid) => { const c = CH(cid); return c && c.alive && c.kingdom === pk(); };

registerEvents([
  /* ================= a lord who wants land ================= */
  {
    id: "noble_land", cat: "Politics", tier: "important", icon: "🏰", weight: 3,
    title: (c) => `${CH(c.cid).name} Asks for ${ST(c.sid).name}`,
    when: () => {
      const k = PK(), free = demesne(k).filter((st) => st.id !== k.capital && st.occ == null);
      if (!free.length) return null;
      const ls = lords().filter((c) => has1(c, "ambitious", "greedy", "proud") || (c.grudge || 0) > 0 || G.s.settlements.some((st) => st.holder === c.id));
      if (!ls.length) return null;
      const c = G.rng.pick(ls);
      const st = free.slice().sort((a, b) => b.pop - a.pop)[Math.min(free.length - 1, G.rng.int(0, 1))];
      const alt = free.filter((x) => x.id !== st.id).sort((a, b) => a.pop - b.pop)[0];
      return { cid: c.id, sid: st.id, alt: alt ? alt.id : null };
    },
    still: (c) => alive(c.cid) && ST(c.sid).owner === pk() && ST(c.sid).holder == null,
    who: (c) => c.cid,
    info: (c) => { const ch = CH(c.cid), st = ST(c.sid); return [["Petitioner", nm(c.cid)], [`${P(c.cid).Hs} opinion of you`, op(c.cid)], ["Traits", traitText(ch)], ["Holds", G.s.settlements.filter((x) => x.holder === c.cid).map((x) => x.name).join(", ") || "no land"], [`${P(c.cid).Hc} asks for`, `${st.name} (${st.type}, ${Math.round(st.pop)} people)`], ["Old grudges", ch.grudge ? `${ch.grudge}` : "none"]]; },
    inspect: (c) => [{ t: `Show ${ST(c.sid).name}`, sid: c.sid }],
    text: (c) => { const ch = CH(c.cid), st = ST(c.sid); return `The doors of the hall open and ${nm(c.cid)} strides in with a dozen of ${P(c.cid).hs} household at ${P(c.cid).hs} back. ${P(c.cid).Hc} kneels, but not for long. "${PK().name} has been well served by my house. ${st.name} has no lord but you, and you cannot be everywhere. Give it to me, and its people will have a lord who lives among them." ${c.promised ? `You promised ${P(c.cid).hm} land a year ago, before witnesses. ${P(c.cid).Hc} has come to collect.` : ch.grudge ? `It is not the first time ${P(c.cid).hc} has asked for something, and ${P(c.cid).hc} has not forgotten the last answer.` : "The court watches to see how you will answer."}`; },
    options: (c) => {
      const st = ST(c.sid), alt = c.alt != null ? ST(c.alt) : null, fee = Math.round(60 + st.pop * 0.15);
      return [
        { t: `Grant ${P(c.cid).hm} ${st.name}`, tip: `${P(c.cid).Hc} becomes its lord (+35 opinion). Other ambitious lords resent the favour. ${P(c.cid).Hc} will remember it.`, fx: () => { grantLand(PK(), st, c.cid); CH(c.cid).grudge = 0; followUp("noble_gratitude", 300 + G.rng.int(0, 200), { cid: c.cid, sid: c.sid }); return `${nm(c.cid)} swears homage for ${st.name} with ${P(c.cid).hs} hands between yours.`; } },
        alt ? { t: `Offer ${P(c.cid).hm} ${alt.name} instead`, tip: `A lesser holding: ${P(c.cid).hc} accepts, but grumbles (net +15 opinion).`, fx: () => { grantLand(PK(), alt, c.cid); remember(c.cid, PK().ruler, -20, "Fobbed me off", 60); return `${P(c.cid).Hc} takes ${alt.name}. "It will do," ${P(c.cid).hc} says, "for now."`; } } : null,
        { t: `Sell ${P(c.cid).hm} the lordship (+${fee} gold)`, tip: `${P(c.cid).Hc} pays a relief of ${fee} gold for ${st.name}. ${P(c.cid).Hc} gets the land but not your gratitude (net +10 opinion).`, fx: () => { grantLand(PK(), st, c.cid); remember(c.cid, PK().ruler, -25, "Made me pay", 60); gold(fee, "Events"); return `The relief is counted out on the table, coin by coin.`; } },
        { t: `Summon ${P(c.cid).hm} to a royal audience`, tip: `Hear ${P(c.cid).hm} out in private: flatter ${P(c.cid).hm}, face ${P(c.cid).hm} down or promise ${P(c.cid).hm} something later. Your diplomacy and authority will tell.`, fx: () => { followUp("noble_audience", 1, c, null, true); return "The chamberlain sets a day for the audience."; } },
        { t: `Have the spymaster look into ${P(c.cid).hm} (−50 gold)`, tip: `Learn why ${P(c.cid).hc} wants it before deciding. The answer comes in a few weeks.`, ok: () => canPay(50), fx: () => { gold(-50, "Events"); const ch = CH(c.cid); const guilty = G.rng.chance(has1(ch, "deceitful", "ambitious", "greedy") ? 0.6 : 0.2); followUp("noble_motives", 20 + G.rng.int(0, 20), { ...c, guilty }, `Your spymaster is looking into ${nm(c.cid)}.`); return `Quiet men begin asking questions in the taverns near ${P(c.cid).hs} manor.`; } },
        { t: c.promised ? "Break your promise" : "Refuse", tip: c.promised ? "−40 opinion, −3 legitimacy: the whole court heard you promise." : `${P(c.cid).Hc} takes it badly (−25 opinion). A lord refused often enough turns against you.`, fx: () => { const ch = CH(c.cid); remember(c.cid, PK().ruler, c.promised ? -40 : -25, c.promised ? "Broke a royal promise" : "Refused my petition", 60); if (c.promised) { legit(-3); grudge(ch, 1); } const gr = grudge(ch, 1); if (gr >= 2) followUp("noble_opposition", 150 + G.rng.int(0, 200), { cid: c.cid }, `${nm(c.cid)} has been refused once too often.`); return `${nm(c.cid)} bows stiffly and leaves without a word.`; } },
      ].filter(Boolean);
    },
  },
  {
    id: "noble_audience", cat: "Audience", tier: "important", icon: "👑", forced: true,
    title: (c) => `An Audience with ${CH(c.cid).name}`,
    still: (c) => alive(c.cid) && ST(c.sid).owner === pk() && ST(c.sid).holder == null,
    who: (c) => c.cid,
    info: (c) => [[`${P(c.cid).Hs} opinion of you`, op(c.cid)], ["Traits", traitText(CH(c.cid))], ["Your diplomacy", skill(CH(PK().ruler), "dip")], ["Your authority", Math.round(PK().authority)]],
    text: (c) => `In the privacy of the solar, with only a clerk and a jug of wine between you, ${nm(c.cid)} sets out ${P(c.cid).hs} case again for ${ST(c.sid).name}. ${P(c.cid).Hc} is ${traitText(CH(c.cid)).toLowerCase()}. Choose your approach carefully: what works on one lord insults another.`,
    options: (c) => {
      const ch = CH(c.cid), ruler = CH(PK().ruler);
      const charm = Math.min(0.9, 0.25 + skill(ruler, "dip") * 0.04 + (has1(ch, "proud") ? 0.15 : 0) - (has1(ch, "ambitious") ? 0.1 : 0));
      const fear = Math.min(0.9, 0.15 + PK().authority / 120 + skill(ruler, "mar") * 0.02 - (has1(ch, "brave") ? 0.15 : 0));
      return [
        { t: `Flatter and reassure ${P(c.cid).hm} (${Math.round(charm * 100)}%)`, tip: `If it works ${P(c.cid).hc} withdraws content (+10 opinion). If not, ${P(c.cid).hc} feels mocked.`, fx: () => { if (G.rng.chance(charm)) { remember(c.cid, PK().ruler, 10, "Honoured me in private", 36); return `${P(c.cid).Hc} leaves glowing, and talks no more of land this year.`; } remember(c.cid, PK().ruler, -10, "Mocked me", 36); grudge(ch, 1); return `${P(c.cid).Hc} sees through the honey and leaves colder than ${P(c.cid).hc} came.`; } },
        { t: `Face ${P(c.cid).hm} down (${Math.round(fear * 100)}%)`, tip: `Remind ${P(c.cid).hm} who rules. If it works: +3 authority and ${P(c.cid).hc} drops it (−15 opinion). If not, ${P(c.cid).hc} leaves an enemy.`, fx: () => { if (G.rng.chance(fear)) { auth(3); remember(c.cid, PK().ruler, -15, "Humbled me", 48); return `${P(c.cid).Hc} drops ${P(c.cid).hs} eyes first. The court hears of it by supper.`; } remember(c.cid, PK().ruler, -25, "Threatened me", 60); if (grudge(ch, 2) >= 2) followUp("noble_opposition", 120 + G.rng.int(0, 160), { cid: c.cid }, `${nm(c.cid)} left the audience an enemy.`); return `${P(c.cid).Hc} does not drop ${P(c.cid).hs} eyes. ${P(c.cid).Hc} leaves, and does not bow at the door.`; } },
        { t: `Promise ${P(c.cid).hm} land when it can be spared`, tip: `+5 opinion now. ${P(c.cid).Hc} will come back in a year or so to collect, and a broken promise costs far more.`, fx: () => { remember(c.cid, PK().ruler, 5, "A royal promise", 24); followUp("noble_land", 300 + G.rng.int(0, 150), { ...c, promised: true }, `You promised ${nm(c.cid)} land.`); return `${P(c.cid).Hc} takes your hand on it.`; } },
        { t: `Grant ${P(c.cid).hm} ${ST(c.sid).name} after all`, tip: `${P(c.cid).Hc} becomes its lord.`, fx: () => { grantLand(PK(), ST(c.sid), c.cid); ch.grudge = 0; return "The clerk draws up the charter there and then."; } },
      ];
    },
  },
  {
    id: "noble_motives", cat: "Intelligence", tier: "important", icon: "🕵", forced: true,
    title: (c) => (c.guilty ? `What ${CH(c.cid).name} Is Hiding` : `The Truth about ${CH(c.cid).name}`),
    still: (c) => alive(c.cid),
    who: (c) => c.cid,
    text: (c) => {
      const rival = living().filter((k) => k.id !== pk() && !k.pirate).sort((a, b) => relation(a.id, pk()) - relation(b.id, pk()))[0];
      c.rival = rival ? rival.id : null;
      return c.guilty ? `Your spymaster lays a bundle of letters on the table, the seals carefully lifted. ${nm(c.cid)} has been corresponding with ${rival ? rival.name : "a foreign court"}. ${ST(c.sid).name} would give ${P(c.cid).hm} a walled town on the border, and a base for whoever ${P(c.cid).hc} decides to serve next.` : `Your spymaster's report is almost dull. ${nm(c.cid)}'s house is drowning in debt: three bad harvests, a daughter's dowry, a lawsuit. ${P(c.cid).Hc} wants ${ST(c.sid).name} to save ${P(c.cid).hs} family, not to betray you.`;
    },
    options: (c) => c.guilty ? [
      { t: `Arrest ${P(c.cid).hm} and take ${P(c.cid).hs} lands`, tip: `${P(c.cid).Hc} loses every holding. +5 authority; −4 legitimacy, and the other lords are uneasy (−8 opinion).`, fx: () => { for (const st of G.s.settlements.filter((x) => x.holder === c.cid && x.owner === pk())) revokeLand(PK(), st); auth(5); CH(c.cid).grudge = 9; return `${P(c.cid).Hc} is taken at dawn, still in ${P(c.cid).hs} nightshirt.`; } },
      { t: `Keep the letters, and let ${P(c.cid).hm} know you have them`, tip: `${P(c.cid).Hc} drops ${P(c.cid).hs} demand and serves you faithfully from fear (+20 opinion as long as you hold them).`, fx: () => { remember(c.cid, PK().ruler, 20, "Holds my letters", 240); CH(c.cid).grudge = 0; CH(c.cid).leash = true; return `One letter, returned to ${P(c.cid).hm} with your seal on it, is enough.`; } },
      { t: `Expose ${P(c.cid).hm} before the court`, tip: `+3 legitimacy; ${P(c.cid).hc} is disgraced (−40 opinion) and may flee to ${P(c.cid).hs} friends abroad.`, fx: () => { legit(3); remember(c.cid, PK().ruler, -40, "Shamed me", 120); grudge(CH(c.cid), 3); followUp("noble_defects", 60 + G.rng.int(0, 90), { cid: c.cid, to: c.rival }); return "The letters are read aloud in the great hall."; } },
    ] : [
      { t: `Pay ${P(c.cid).hs} debts yourself (−150 gold)`, tip: `+30 opinion, and ${P(c.cid).hs} gratitude outlasts most men's.`, ok: () => canPay(150), fx: () => { gold(-150, "Events"); remember(c.cid, PK().ruler, 30, "Saved my house", 240); CH(c.cid).grudge = 0; return `${P(c.cid).Hs} creditors are paid off within the month.`; } },
      { t: `Grant ${P(c.cid).hm} ${ST(c.sid).name} after all`, tip: `${P(c.cid).Hc} becomes its lord.`, ok: () => ST(c.sid).holder == null && ST(c.sid).owner === pk(), fx: () => { grantLand(PK(), ST(c.sid), c.cid); return `${P(c.cid).Hc} weeps when the charter is read.`; } },
      { t: `Leave ${P(c.cid).hm} to ${P(c.cid).hs} troubles`, tip: `Nothing changes, but ${P(c.cid).hc} will ask again.`, fx: () => `${P(c.cid).Hs} troubles are ${P(c.cid).hs} own.` },
    ],
  },
  {
    id: "noble_gratitude", cat: "Politics", tier: "important", icon: "🎁", forced: true,
    title: (c) => `${CH(c.cid).name} Repays the Favour`,
    still: (c) => alive(c.cid) && ST(c.sid).holder === c.cid && op(c.cid) > 0,
    who: (c) => c.cid,
    text: (c) => `${nm(c.cid)} has not forgotten that you gave ${P(c.cid).hm} ${ST(c.sid).name}. The town prospers under ${P(c.cid).hm}, and ${P(c.cid).hc} sends word: what does ${P(c.cid).hs} liege need?`,
    options: (c) => [
      { t: "Men for the garrison", tip: `+60 trained levies in ${P(c.cid).hs} town.`, fx: () => { const st = ST(c.sid); st.garrison.levy = st.garrison.levy || { n: 0, xp: 0.1 }; st.garrison.levy.n += 60; return `Sixty of ${P(c.cid).hs} tenants march to the walls.`; } },
      { t: "A gift for the treasury", tip: "+250 gold.", fx: () => { gold(250, "Events"); return "A chest arrives under guard."; } },
      { t: `${P(c.cid).Hs} voice in council`, tip: `+5 authority: ${P(c.cid).hc} speaks for you among the lords.`, fx: () => { auth(5); return `When the lords grumble, ${P(c.cid).hc} answers them.`; } },
    ],
  },
  {
    id: "noble_opposition", cat: "Politics", tier: "important", icon: "🗡", forced: true,
    title: (c) => `${CH(c.cid).name} Gathers the Malcontents`,
    still: (c) => alive(c.cid) && op(c.cid) < 15,
    who: (c) => c.cid,
    info: (c) => [[`${P(c.cid).Hs} opinion of you`, op(c.cid)], ["Grudges", CH(c.cid).grudge || 0], ["Lords who dislike you", lords().filter((x) => op(x.id) < 0).length]],
    text: (c) => `${nm(c.cid)} no longer asks for anything. Instead ${P(c.cid).hc} dines with every lord who has a complaint, and there are more of them than you would like. They say ${P(c.cid).hs} hall rings with toasts to "the old customs" and "lords who are not ignored".`,
    options: (c) => [
      { t: `Buy ${P(c.cid).hm} back (−250 gold)`, tip: `+30 opinion, ${P(c.cid).hs} grudges forgotten.`, ok: () => canPay(250), fx: () => { gold(-250, "Events"); remember(c.cid, PK().ruler, 30, "Made amends", 120); CH(c.cid).grudge = 0; return "Gold, and a seat at your right hand at the Easter feast."; } },
      { t: `Strip ${P(c.cid).hm} of ${P(c.cid).hs} lands`, tip: `If ${P(c.cid).hc} holds land ${P(c.cid).hc} loses it all. +4 authority, −5 legitimacy, the lords are afraid. ${P(c.cid).Hc} will surely flee abroad.`, fx: () => { for (const st of G.s.settlements.filter((x) => x.holder === c.cid && x.owner === pk())) revokeLand(PK(), st); auth(4); followUp("noble_defects", 30 + G.rng.int(0, 40), { cid: c.cid }); return `Your sergeants ride to ${P(c.cid).hs} manor with the writ.`; } },
      { t: `Ignore ${P(c.cid).hm}`, tip: `${P(c.cid).Hc} keeps plotting. Expect worse.`, fx: () => { followUp("noble_defects", 120 + G.rng.int(0, 160), { cid: c.cid }); for (const l of lords()) if (l.id !== c.cid && G.rng.chance(0.3)) remember(l.id, PK().ruler, -6, "Let the malcontents talk", 24); return `You let ${P(c.cid).hm} talk. Others listen.`; } },
    ],
  },
  {
    id: "noble_defects", cat: "Politics", tier: "major", icon: "🏳", forced: true,
    title: (c) => `${CH(c.cid).name} Renounces ${P(c.cid).Hs} Oath`,
    still: (c) => alive(c.cid) && op(c.cid) < 10,
    who: (c) => c.cid,
    text: (c) => {
      const held = G.s.settlements.filter((x) => x.holder === c.cid && x.owner === pk() && x.id !== PK().capital);
      const to = K(c.to) && K(c.to).alive ? K(c.to) : living().filter((k) => k.id !== pk() && !k.pirate).sort((a, b) => borders(pk(), b.id) - borders(pk(), a.id) || relation(a.id, pk()) - relation(b.id, pk()))[0];
      c.to = to ? to.id : null; c.held = held.map((x) => x.id);
      return `A herald in ${nm(c.cid)}'s colours throws down a gauntlet in your hall. ${P(c.cid).Hs} lord renounces ${P(c.cid).hs} oath of fealty ${to ? `and offers it to ${to.name}` : "and will serve no one"}.${held.length ? ` ${P(c.cid).Hc} means to take ${held.map((x) => x.name).join(" and ")} with ${P(c.cid).hm}.` : ""}`;
    },
    options: (c) => [
      { t: `Let ${P(c.cid).hm} go`, tip: c.held && c.held.length && c.to != null ? `${P(c.cid).Hs} towns pass to ${kname(c.to)}. −3 legitimacy.` : `${P(c.cid).Hc} leaves the realm with ${P(c.cid).hs} household. −3 legitimacy.`, fx: () => { legit(-3); const ch = CH(c.cid); if (c.to != null) { for (const sid of c.held || []) { const st = ST(sid); if (st && st.holder === c.cid) { transfer(st, c.to); st.holder = c.cid; } } ch.kingdom = c.to; remK(c.to, pk(), -10, "Sheltered a traitor", 60); } else ch.kingdom = null; chron(`${nm(c.cid)} renounces ${P(c.cid).hs} oath to ${PK().name}.`, "realm", [pk()]); return `${P(c.cid).Hs} banner is taken down from the hall.`; } },
      { t: `Make a last offer (−300 gold, ${P(c.cid).hs} lands secured)`, tip: `About ${Math.round(Math.min(0.85, 0.3 + skill(CH(PK().ruler), "dip") * 0.03) * 100)}% ${P(c.cid).hc} accepts and stays (+40 opinion).`, ok: () => canPay(300), fx: () => { gold(-300, "Events"); if (G.rng.chance(Math.min(0.85, 0.3 + skill(CH(PK().ruler), "dip") * 0.03))) { remember(c.cid, PK().ruler, 40, "Was won back", 120); CH(c.cid).grudge = 0; return `${P(c.cid).Hc} takes the gold, and the oath again.`; } legit(-3); for (const sid of c.held || []) { const st = ST(sid); if (st && st.holder === c.cid) revokeLand(PK(), st); } CH(c.cid).kingdom = c.to ?? null; return `${P(c.cid).Hc} takes the gold and leaves anyway. ${P(c.cid).Hs} lands, at least, stay yours.`; } },
      { t: `Seize ${P(c.cid).hs} lands before ${P(c.cid).hc} can move`, tip: `${P(c.cid).Hs} towns stay yours. ${P(c.cid).Hc} flees alone. +2 authority.`, fx: () => { for (const sid of c.held || []) { const st = ST(sid); if (st && st.holder === c.cid) revokeLand(PK(), st); } auth(2); CH(c.cid).kingdom = c.to ?? null; return `Your men are at ${P(c.cid).hs} gates before ${P(c.cid).hs} own know ${P(c.cid).hc} has gone.`; } },
    ],
  },

  /* ================= a governor's honesty ================= */
  {
    id: "governor_corrupt", cat: "Politics", tier: "important", icon: "💰", weight: 2,
    title: (c) => `Accusations against the Governor of ${ST(c.sid).name}`,
    when: () => {
      const st = G.rng.pick(mine().filter((x) => x.governor != null && CH(x.governor) && CH(x.governor).alive) || []);
      if (!st) return null;
      const g = CH(st.governor);
      return { sid: st.id, cid: g.id, guilty: G.rng.chance((has1(g, "greedy", "deceitful") ? 0.55 : 0.15) + (skill(g, "ste") < 5 ? 0.15 : 0)) };
    },
    who: (c) => c.cid,
    info: (c) => [["Governor", nm(c.cid)], ["Stewardship", skill(CH(c.cid), "ste")], ["Traits", traitText(CH(c.cid))], ["Town's taxes", `${Math.round(ST(c.sid).income?.tax || 0)} gold a month`]],
    inspect: (c) => [{ t: `Show ${ST(c.sid).name}`, sid: c.sid }],
    text: (c) => `A delegation of ${ST(c.sid).name}'s burghers brings a ledger, kept in secret for two years. They swear that ${nm(c.cid)}, your governor, takes a tenth of every toll for ${P(c.cid).hf} and sells exemptions from the watch. ${P(c.cid).Hc} calls it the slander of men who don't like paying their taxes.`,
    options: (c) => [
      { t: "Open an inquiry (−40 gold)", tip: "Royal auditors go through the books. The verdict comes in a month or two.", ok: () => canPay(40), fx: () => { gold(-40, "Events"); followUp("governor_verdict", 30 + G.rng.int(0, 25), c, `Auditors are examining ${ST(c.sid).name}'s books.`); return "The auditors arrive with their abacus and their suspicion."; } },
      { t: `Dismiss ${P(c.cid).hm} at once`, tip: `${P(c.cid).Hc} loses the post (−30 opinion). If ${P(c.cid).hc} was innocent, the other courtiers think you unjust.`, fx: () => { setGovernor(ST(c.sid), null); remember(c.cid, PK().ruler, -30, "Dismissed in disgrace", 60); if (!c.guilty) for (const l of lords()) if (G.rng.chance(0.4)) remember(l.id, PK().ruler, -5, "An unjust dismissal", 24); return `${P(c.cid).Hc} hands back the seals of office without a word.`; } },
      { t: "Trust your governor", tip: `+10 opinion from ${P(c.cid).hm}. If ${P(c.cid).hc} is a thief, it will come out later and cost you more.`, fx: () => { remember(c.cid, PK().ruler, 10, "Stood by me", 36); if (c.guilty) followUp("governor_scandal", 200 + G.rng.int(0, 200), c); return "The burghers leave with their ledger, muttering."; } },
      { t: `Fine ${P(c.cid).hm} on suspicion (+100 gold)`, tip: `${P(c.cid).Hc} pays and stays, resentful (−20 opinion).`, fx: () => { gold(100, "Events"); remember(c.cid, PK().ruler, -20, "Fined on hearsay", 48); return `${P(c.cid).Hc} pays, and makes a note of who complained.`; } },
    ],
  },
  {
    id: "governor_verdict", cat: "Politics", tier: "important", icon: "⚖", forced: true,
    title: (c) => `The Audit of ${ST(c.sid).name}`,
    still: (c) => ST(c.sid).owner === pk() && alive(c.cid),
    who: (c) => c.cid,
    text: (c) => (c.guilty ? `The auditors have found it all: false entries, a second ledger, a strongbox under the floor of the counting house. ${nm(c.cid)} has stolen nearly 300 gold from the crown.` : `The auditors found nothing worse than careless arithmetic. ${nm(c.cid)}'s accounts are honest; ${P(c.cid).hs} accusers owed ${P(c.cid).hm} money.`),
    options: (c) => c.guilty ? [
      { t: `Dismiss ${P(c.cid).hm} and seize ${P(c.cid).hs} fortune`, tip: `+250 gold, +3 legitimacy; ${P(c.cid).hc} becomes an enemy.`, fx: () => { gold(250, "Events"); legit(3); setGovernor(ST(c.sid), null); remember(c.cid, PK().ruler, -50, "Ruined me", 120); return `${P(c.cid).Hs} strongbox goes to the treasury, and ${P(c.cid).hc} goes to the stocks.`; } },
      { t: `Pardon ${P(c.cid).hm} once ${P(c.cid).hc} repays`, tip: `+120 gold, ${P(c.cid).hc} keeps the post and is grateful (+15 opinion).`, fx: () => { gold(120, "Events"); remember(c.cid, PK().ruler, 15, "Pardoned me", 120); return `${P(c.cid).Hc} repays every penny, and ${P(c.cid).hs} books are the neatest in the realm from then on.`; } },
    ] : [
      { t: `Apologise to ${P(c.cid).hm} publicly`, tip: "+15 opinion; −1 authority.", fx: () => { remember(c.cid, PK().ruler, 15, "Cleared my name", 60); auth(-1); return `${P(c.cid).Hc} accepts with grace.`; } },
      { t: "Punish the false accusers", tip: "+2 authority; the town's merchants are cowed (−4 happiness there).", fx: () => { auth(2); addMod(ST(c.sid), "happy", -4, 180, "Accusers punished"); return "The accusers are fined and put in the stocks for a day."; } },
    ],
  },
  {
    id: "governor_scandal", cat: "Politics", tier: "important", icon: "🔥", forced: true,
    title: (c) => `Scandal in ${ST(c.sid).name}`,
    still: (c) => ST(c.sid).owner === pk(),
    text: (c) => `It has all come out, as such things do: ${nm(c.cid)}, the governor you stood by, has been robbing ${ST(c.sid).name} for years, and the whole realm knows you were told and did nothing.`,
    options: (c) => [
      { t: `Hang ${P(c.cid).hm} in the market square`, tip: "−3 legitimacy for the scandal, but +4 authority and the town is satisfied.", fx: () => { legit(-3); auth(4); setGovernor(ST(c.sid), null); return "Justice, late but loud."; } },
      { t: `Quietly retire ${P(c.cid).hm}`, tip: "−6 legitimacy; −20% taxes in the town for a year while the books are put right.", fx: () => { legit(-6); setGovernor(ST(c.sid), null); addMod(ST(c.sid), "tax", -0.2, 360, "Plundered treasury"); return `${P(c.cid).Hc} retires to ${P(c.cid).hs} estates. Nobody is fooled.`; } },
    ],
  },

  /* ================= a foreign merchant house ================= */
  {
    id: "merchant_delegation", cat: "Economy", tier: "important", icon: "🧾", weight: 2,
    title: (c) => `The ${c.house}, from ${K(c.kid).name}`,
    when: () => {
      if (G.s.events.flags?.company) return null;
      const st = mine().filter((x) => has(x, "market")).sort((a, b) => b.pop - a.pop)[0];
      const k = living().filter((x) => x.id !== pk() && !x.pirate && relation(x.id, pk()) > -20 && !atWar(pk(), x.id)).sort((a, b) => strength(b.id) - strength(a.id))[0];
      if (!st || !k) return null;
      return { sid: st.id, kid: k.id, house: G.rng.pick(["House of Bardi", "Company of the Silver Scale", "Hanse of the Seven Towns", "Society of the Lily", "House of Fugari", "Brotherhood of the Cog"]), cost: Math.round(250 + st.pop * 0.12), trade: 0.2 };
    },
    info: (c) => [["From", K(c.kid).name], ["Their realm's opinion of you", relation(c.kid, pk())], ["They ask", `${c.cost} gold for the charter`], ["They offer", `+${Math.round(c.trade * 100)}% trade in ${ST(c.sid).name} for 4 years`], ["Trade agreement with them", PK().trades.includes(c.kid) ? "yes" : "no"]],
    inspect: (c) => [{ t: `Show ${ST(c.sid).name}`, sid: c.sid }],
    text: (c) => `Factors of the ${c.house}, the great merchant house of ${K(c.kid).name}, have taken rooms at the best inn in ${ST(c.sid).name} and sent you a proposal on vellum. They will build a counting house, a bonded warehouse and a weigh-house, and bring their ships and caravans to your market, in return for a royal charter. The fee they offer to pay is modest; the fee they expect to pay, they say, is negotiable.`,
    options: (c) => {
      const ste = skill(CH(PK().ruler), "ste"), chance = Math.min(0.85, 0.3 + ste * 0.035);
      const accept = (cost, extra) => () => { gold(-cost, "Events"); addMod(ST(c.sid), "trade", c.trade, 1440, c.house); remK(c.kid, pk(), 10, "Chartered our merchants", 60); G.s.events.flags = G.s.events.flags || {}; G.s.events.flags.company = { sid: c.sid, kid: c.kid, house: c.house, day: G.s.day }; followUp("company_rises", 600 + G.rng.int(0, 400), { sid: c.sid, kid: c.kid, house: c.house }, `The ${c.house} is growing in ${ST(c.sid).name}.`); return extra || `The ${c.house} raises its sign over the market of ${ST(c.sid).name}.`; };
      return [
        { t: `Accept their terms (−${c.cost} gold)`, tip: `+${Math.round(c.trade * 100)}% trade in ${ST(c.sid).name} for 4 years; their realm likes you better. The house may grow great.`, ok: () => canPay(c.cost), fx: accept(c.cost) },
        { t: `Haggle over the fee (${Math.round(chance * 100)}%)`, tip: "Your stewardship decides it. Success: they pay most of the fee themselves. Failure: they take offence and leave.", ok: () => canPay(Math.round(c.cost * 0.4)), fx: () => { if (G.rng.chance(chance)) return accept(Math.round(c.cost * 0.4), "After three days of argument they agree to bear most of the cost themselves.")(); remK(c.kid, pk(), -5, "Haggled us out of the room", 24); return "They pack their ledgers and leave for a more reasonable court."; } },
        { t: "Demand a trade treaty with their realm as well", tip: `They push their king for a trade agreement with you; the charter costs ${c.cost + 100} gold.`, ok: () => canPay(c.cost + 100) && !PK().trades.includes(c.kid), fx: () => { makeTrade(pk(), c.kid); return accept(c.cost + 100, `The house brings its king's seal on a trade treaty along with its own.`)(); } },
        { t: "Reject them", tip: "Your own merchants are pleased (+2 happiness in the town for a while).", fx: () => { addMod(ST(c.sid), "happy", 2, 180, "Foreigners sent packing"); return "Your own guildsmen toast your good sense."; } },
      ];
    },
  },
  {
    id: "company_rises", cat: "Economy", tier: "important", icon: "🏦", forced: true,
    title: (c) => `The ${c.house} Grows Rich`,
    still: (c) => ST(c.sid).owner === pk() && G.s.events.flags?.company,
    info: (c) => [["Town", ST(c.sid).name], ["Prosperity", Math.round(ST(c.sid).prosperity || 0)]],
    text: (c) => `The ${c.house} has done better than anyone guessed. Its warehouses in ${ST(c.sid).name} now cover a street, its ships carry your wool and wine across the sea, and its master lends money to half your lords. Now it wants something more.`,
    options: (c) => [
      { t: "Buy a share for the crown (−300 gold)", tip: "+15% taxes and +5 prosperity in the town for 5 years: the crown takes a cut of the profits.", ok: () => canPay(300), fx: () => { gold(-300, "Events"); addMod(ST(c.sid), "tax", 0.15, 1800, `Crown share in the ${c.house}`); ST(c.sid).prosperity = Math.min(100, (ST(c.sid).prosperity || 50) + 5); return "The crown becomes the house's sleeping partner."; } },
      { t: "Grant them a royal monopoly (+400 gold)", tip: "+25% trade in the town for 5 years, but your other towns' guilds are furious (−4 happiness there).", fx: () => { gold(400, "Events"); addMod(ST(c.sid), "trade", 0.25, 1800, "Royal monopoly"); for (const st of mine()) if (st.id !== c.sid) addMod(st, "happy", -4, 720, "The monopoly"); return "The monopoly is sealed. Rival merchants curse your name."; } },
      { t: "Tax their profits heavily (+250 gold)", tip: "Gold now, but the house moves much of its business away (−15% trade there for 2 years).", fx: () => { gold(250, "Events"); addMod(ST(c.sid), "trade", -0.15, 720, "Heavy levies on the house"); G.s.events.flags.company = null; return "They pay, and move their headquarters to friendlier ports."; } },
    ],
  },

  /* ================= a burgher funds a building ================= */
  {
    id: "investor_district", cat: "Economy", tier: "important", icon: "🏗", weight: 2,
    title: (c) => `${c.name} Offers to Build in ${ST(c.sid).name}`,
    when: () => {
      for (const st of G.rng.shuffle(mine())) {
        if (st.siege || st.pop < 500) continue;
        for (const t of ["market", "warehouse", "tavern", "workshop", "guild", "church"]) {
          if (st.b.some((b) => b.t === t)) continue;
          const sp = autoSpot(st, t); if (!sp) continue;
          const e = canBuild(pk(), st, t, sp.x, sp.y);
          if (e && !/afford/i.test(e)) continue;
          return { sid: st.id, t, x: sp.x, y: sp.y, name: G.rng.pick(["Master Giles the Draper", "Dame Alys Fairweather", "Master Hugo of the Bridge", "Master Osric the Vintner", "Widow Matilda Crane"]) };
        }
      }
      return null;
    },
    info: (c) => { const cost = buildCost(pk(), c.t); return [["Building", BUILDINGS[c.t].name], ["Full cost", Object.entries(cost).filter(([, v]) => v).map(([r, v]) => `${v} ${r}`).join(", ")], ["They pay", `${Math.round((cost.gold || 0) * 0.75)} gold of it`], ["Purpose", BUILDINGS[c.t].desc || ""]]; },
    inspect: (c) => [{ t: "See the site in the city", city: c.sid }, { t: `Show ${ST(c.sid).name} on the map`, sid: c.sid }],
    text: (c) => `${c.name}, one of the richest citizens of ${ST(c.sid).name}, asks leave to build a ${BUILDINGS[c.t].name.toLowerCase()} on the empty ground the surveyors have marked out. Three quarters of the cost will come from their own purse; the crown need only find the rest and grant its blessing. In return they would like their name carved over the door.`,
    options: (c) => {
      const cost = buildCost(pk(), c.t), share = Math.round((cost.gold || 0) * 0.75);
      return [
        { t: `Approve the building`, tip: `Building starts at once. They pay ${share} gold of it; you pay the rest and any materials. +3 happiness in the town.`, ok: () => { const st = ST(c.sid); return !canBuild(pk(), st, c.t, c.x, c.y) || (PK().gold + share >= (cost.gold || 0)); }, fx: () => { const st = ST(c.sid); gold(share, "Events"); const e = startBuild(pk(), st, c.t, c.x, c.y); if (e) { gold(-share, "Events"); return `The builders find the work impossible: ${e}.`; } addMod(st, "happy", 3, 360, `${c.name}'s gift`); followUp("patron_honour", 400 + G.rng.int(0, 300), c); return "The foundations are dug within the week."; } },
        { t: "Approve, and give them a seat on the town council", tip: "As above, and they pay 90%. The town council grows more independent (−5% taxes there for 3 years).", ok: () => PK().gold + Math.round((cost.gold || 0) * 0.9) >= (cost.gold || 0), fx: () => { const st = ST(c.sid); const sh = Math.round((cost.gold || 0) * 0.9); gold(sh, "Events"); const e = startBuild(pk(), st, c.t, c.x, c.y); if (e) { gold(-sh, "Events"); return `The builders find the work impossible: ${e}.`; } addMod(st, "tax", -0.05, 1080, "Burghers on the council"); return "Their name goes over the door, and their seat on the council."; } },
        { t: "Decline politely", tip: "Nothing happens.", fx: () => "They take their purse elsewhere." },
      ];
    },
  },
  {
    id: "patron_honour", cat: "People", tier: "important", icon: "🎖", forced: true,
    title: (c) => `${c.name} Seeks a Knighthood`,
    still: (c) => ST(c.sid).owner === pk(),
    text: (c) => `${c.name}'s ${BUILDINGS[c.t].name.toLowerCase()} has been good for ${ST(c.sid).name}, and everyone says so. Now the patron would like something in return: a coat of arms, and the right to be called noble.`,
    options: () => [
      { t: "Ennoble them (+200 gold for the patent)", tip: "The burghers of every town admire it (+3 happiness), the old lords sniff (−5 opinion among the ambitious).", fx: () => { gold(200, "Events"); for (const st of mine()) addMod(st, "happy", 3, 360, "A burgher ennobled"); for (const l of lords()) if (has1(l, "proud", "ambitious")) remember(l.id, PK().ruler, -5, "Ennobled a shopkeeper", 24); return "The heralds draw up the arms: a gold purse on blue."; } },
      { t: "Thank them, but no", tip: "−3 happiness in their town.", fx: (c) => { addMod(ST(c.sid), "happy", -3, 360, "Snubbed patron"); return "They take the refusal with a thin smile."; } },
    ],
  },

  /* ================= a general wants to attack ================= */
  {
    id: "general_attack", cat: "Military", tier: "important", icon: "🗺", weight: 3,
    title: (c) => `${CH(c.cid).name} Proposes an Attack on ${ST(c.sid).name}`,
    when: () => {
      if (!inWar(pk())) return null;
      for (const a of freeArmies(pk())) {
        if (a.commander == null || a.commander === PK().ruler || armySize(a) < 120 || a.siegeId != null || (a.task && a.task.type === "siege")) continue;
        const t = G.s.settlements.filter((st) => hostile(pk(), ctrl(st)) && !K(ctrl(st)).pirate && !st.siege && dist(st.x, st.y, a.x, a.y) < 22).sort((p, q) => dist(p.x, p.y, a.x, a.y) - dist(q.x, q.y, a.x, a.y))[0];
        if (t) return { aid: a.id, cid: a.commander, sid: t.id };
      }
      return null;
    },
    still: (c) => AR(c.aid) && ST(c.sid) && hostile(pk(), ctrl(ST(c.sid))) && !ST(c.sid).siege,
    who: (c) => c.cid,
    info: (c) => {
      const a = AR(c.aid), st = ST(c.sid), g = garrisonSize(st), ours = armySize(a);
      const odds = ours / Math.max(1, g * (1 + wallLevel(st) * 0.6));
      return [[`${P(c.cid).Hs} army`, `${a.name}: ${ours} men, morale ${Math.round(avgMorale(a) * 100)}%, food ${Math.round(a.food)} days`],
        ["The target", `${st.name} (${st.type}), walls ${["none", "palisade", "stone", "great", "mighty"][wallLevel(st)]}`],
        ["Garrison", isExplored(st.x, st.y) ? `${g} men` : `about ${Math.round(g / 50) * 50} men (unscouted)`], ["Food inside", isExplored(st.x, st.y) && st.foodNeed ? `${Math.round(st.stock.food / st.foodNeed)} days` : "unknown"],
        ["March", `about ${daysTo(a, st.x, st.y)} days`], [`${P(c.cid).Hs} estimate`, odds > 2.5 ? "a sure thing" : odds > 1.4 ? "good odds" : odds > 0.8 ? "a hard fight" : "a gamble"],
        ["If it falls", `about ${Math.round(st.pop * 0.35)} gold in plunder and +${st.type === "city" ? 20 : st.type === "castle" ? 14 : 8} war score`]];
    },
    inspect: (c) => [{ t: `Show ${P(c.cid).hs} army`, army: c.aid }, { t: `Show ${ST(c.sid).name}`, sid: c.sid }],
    text: (c) => `A rider brings a letter from ${nm(c.cid)}, camped with ${AR(c.aid).name}. "My liege, ${ST(c.sid).name} lies ${daysTo(AR(c.aid), ST(c.sid).x, ST(c.sid).y)} days' march from here. My scouts have been round its walls. Give me leave and I will have it surrounded before the enemy can reinforce it." ${P(c.cid).Hc} has sent a sketch of the walls with the letter.`,
    options: (c) => {
      const a = AR(c.aid), st = ST(c.sid), second = freeArmies(pk(), st.x, st.y).find((x) => x.id !== c.aid);
      return [
        { t: "Approve the attack", tip: `${P(c.cid).Hc} marches at once and lays siege on arrival (+5 opinion).`, fx: () => { const e = besiege(a, st); if (e) return e; remember(c.cid, PK().ruler, 5, "Trusted my judgement", 24); return `${a.name} breaks camp and marches on ${st.name}.`; } },
        second ? { t: `Approve, and send ${second.name} to join him`, tip: `${armySize(second)} more men, ${daysTo(second, st.x, st.y)} days away.`, fx: () => { besiege(a, st); besiege(second, st); return "Two hosts converge on the town."; } } : null,
        { t: "I will lead it myself", tip: `You take command of the army (+renown if it succeeds). ${P(c.cid).Hc} serves under you (−5 opinion).`, ok: () => !G.s.armies.some((x) => x.commander === PK().ruler && x.id !== c.aid), fx: () => { a.commander = PK().ruler; remember(c.cid, PK().ruler, -5, "Took my command", 24); besiege(a, st); renown(5); return "The royal standard is raised over the camp."; } },
        { t: "Wait until the army is stronger", tip: `${P(c.cid).Hc} holds ${P(c.cid).hs} ground. ${P(c.cid).Hc}'ll ask again in a month or so, if the chance is still there.`, fx: () => { followUp("general_attack", 30 + G.rng.int(0, 30), c, `${nm(c.cid)} awaits your leave to attack ${st.name}.`); return `${P(c.cid).Hc} acknowledges the order, without enthusiasm.`; } },
        { t: "Forbid it", tip: `${P(c.cid).Hc} is disappointed (−10 opinion); ${P(c.cid).hs} men lose some heart.`, fx: () => { remember(c.cid, PK().ruler, -10, "Held me back", 24); a.morale = Math.max(0.3, (a.morale || 0.8) - 0.05); return "The letter goes back with a single word on it."; } },
      ].filter(Boolean);
    },
  },

  /* ================= the soldiers want paying ================= */
  {
    id: "soldiers_wages", cat: "Military", tier: "important", icon: "🪙", weight: 2,
    title: "The Soldiers Want Their Pay",
    when: () => {
      const ours = G.s.armies.filter((a) => a.kingdom === pk() && armySize(a) > 0);
      const men = ours.reduce((n, a) => n + armySize(a), 0);
      if (men < 300 || !(PK().gold < 300 || (inWar(pk()) && G.rng.chance(0.4)))) return null;
      return { cost: Math.round(men * 0.5) };
    },
    info: (c) => [["Men under arms", G.s.armies.filter((a) => a.kingdom === pk()).reduce((n, a) => n + armySize(a), 0)], ["Bonus asked", `${c.cost} gold`], ["Treasury", Math.round(PK().gold)]],
    text: () => `The captains of your companies come to you together, which is never a good sign. Pay has been late, they say; the men are eating their boots and selling their kit, and the mercenaries are listening to offers from the other side. They want a bonus, and they want it now.`,
    options: (c) => [
      { t: `Pay the bonus (−${c.cost} gold)`, tip: "+10% morale in every army.", ok: () => canPay(c.cost), fx: () => { gold(-c.cost, "Events"); for (const a of G.s.armies.filter((x) => x.kingdom === pk())) a.morale = Math.min(1.2, (a.morale || 0.8) + 0.1); return "Silver is counted out at every camp. The men cheer you by name."; } },
      { t: "Promise them double after the campaign", tip: "+5% morale now. In a few months they will come back for it, and the debt will be larger.", fx: () => { for (const a of G.s.armies.filter((x) => x.kingdom === pk())) a.morale = Math.min(1.2, (a.morale || 0.8) + 0.05); followUp("wages_due", 120 + G.rng.int(0, 80), { cost: Math.round(c.cost * 1.4) }, "You owe the army its back pay."); return "The captains accept your word. For now."; } },
      { t: "Hang the ringleaders", tip: "+2 authority; −5% morale; your generals think less of you.", fx: () => { auth(2); for (const a of G.s.armies.filter((x) => x.kingdom === pk())) a.morale = Math.max(0.3, (a.morale || 0.8) - 0.05); for (const a of G.s.armies.filter((x) => x.kingdom === pk() && x.commander != null && x.commander !== PK().ruler)) remember(a.commander, PK().ruler, -5, "Hanged my sergeants", 24); return "Three men swing at the camp gate. Nobody else complains, aloud."; } },
      { t: "Refuse", tip: "−15% morale; some men desert (8%).", fx: () => { for (const a of G.s.armies.filter((x) => x.kingdom === pk())) { a.morale = Math.max(0.3, (a.morale || 0.8) - 0.15); for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * 0.92); } return "By morning there are empty tents in every camp."; } },
    ],
  },
  {
    id: "wages_due", cat: "Military", tier: "important", icon: "📜", forced: true,
    title: "The Army Remembers Your Promise",
    still: () => G.s.armies.some((a) => a.kingdom === pk()),
    text: (c) => `The captains are back, with your promise written out in a clerk's hand. Back pay, doubled as you swore: ${c.cost} gold.`,
    options: (c) => [
      { t: `Keep your word (−${c.cost} gold)`, tip: "+10% morale, +2 legitimacy.", ok: () => canPay(c.cost), fx: () => { gold(-c.cost, "Events"); legit(2); for (const a of G.s.armies.filter((x) => x.kingdom === pk())) a.morale = Math.min(1.2, (a.morale || 0.8) + 0.1); return "A ruler whose word is good. The men will follow you anywhere."; } },
      { t: "Break it", tip: "−20% morale, 15% of the men desert, −3 legitimacy.", fx: () => { legit(-3); for (const a of G.s.armies.filter((x) => x.kingdom === pk())) { a.morale = Math.max(0.25, (a.morale || 0.8) - 0.2); for (const u in a.units) a.units[u].n = Math.floor(a.units[u].n * 0.85); } return "They curse you in every camp, and many simply walk home."; } },
    ],
  },

  /* ================= at sea ================= */
  {
    id: "naval_expedition", cat: "Naval", tier: "important", icon: "🧭", weight: 2,
    title: "A Voyage beyond the Charts",
    when: () => {
      const f = G.s.fleets.find((x) => x.kingdom === pk() && x.docked != null && Object.values(x.ships).reduce((n, s) => n + s.n, 0) >= 2 && !x.cargo.length);
      return f ? { fid: f.id, cost: 220 } : null;
    },
    who: () => { const f = G.s.fleets.find((x) => x.kingdom === pk() && x.admiral != null); return f ? f.admiral : null; },
    info: (c) => [["Fleet", FL(c.fid) ? FL(c.fid).name : "?"], ["Cost", `${c.cost} gold for stores and pay`], ["Away for", "about four to eight months (the fleet stays at your service)"]],
    text: () => `A weather-beaten captain who has sailed further than anyone in your harbours begs a commission. Beyond the last headland on your charts, he swears, there are islands with spice, a coast of amber, and harbours no one has claimed. He needs ships, stores and your letters patent.`,
    options: (c) => [
      { t: `Fund the expedition (−${c.cost} gold)`, tip: "In some months he returns: with treasure, with new charts, or not at all.", ok: () => canPay(c.cost), fx: () => { gold(-c.cost, "Events"); followUp("expedition_return", 120 + G.rng.int(0, 120), { fid: c.fid, stake: 1 }, "An expedition is at sea beyond the charts."); return "The ships slip out on the morning tide."; } },
      { t: `A smaller venture (−${Math.round(c.cost / 2)} gold)`, tip: "Half the stake, half the reward.", ok: () => canPay(Math.round(c.cost / 2)), fx: () => { gold(-Math.round(c.cost / 2), "Events"); followUp("expedition_return", 100 + G.rng.int(0, 100), { fid: c.fid, stake: 0.5 }, "A small expedition is at sea."); return "One ship sails, with a cautious captain."; } },
      { t: "Refuse", tip: "Nothing ventured.", fx: () => "The captain takes his charts to a richer court." },
    ],
  },
  {
    id: "expedition_return", cat: "Naval", tier: "important", icon: "⛵", forced: true,
    title: "The Expedition Returns",
    text: (c) => { c.roll = c.roll ?? G.rng.next(); return c.roll < 0.2 ? "Only one battered ship limps into harbour, half its crew lost to fever and storm. The captain is not aboard." : c.roll < 0.55 ? "The ships return low in the water: amber, spices, strange woods. The captain has new charts of coasts no one in your court has seen." : "The ships return with their holds full and their captain grinning: a fortune in spice and silver, and charts of a whole new coast."; },
    options: (c) => [
      { t: c.roll < 0.2 ? "Mourn the lost" : "Welcome them home", tip: c.roll < 0.2 ? "The venture is lost." : "Treasure for the crown, and new lands on your charts.", fx: () => {
        if (c.roll < 0.2) { const f = FL(c.fid); if (f) for (const t in f.ships) f.ships[t].hp = Math.max(0.3, (f.ships[t].hp || 1) - 0.3); return "Candles are lit for the drowned."; }
        const g = Math.round((c.roll < 0.55 ? 350 : 800) * c.stake); gold(g, "Events");
        const cap = ST(PK().capital); if (cap) { cap.stock.luxury = (cap.stock.luxury || 0) + Math.round(30 * c.stake); }
        // the charts: a stretch of coast you had never seen
        const far = G.s.settlements.filter((st) => st.coastal && !isExplored(st.x, st.y))[0];
        if (far) revealRegion(far.x, far.y, 7);
        renown(c.roll < 0.55 ? 4 : 10);
        return `${g} gold and spices for the treasury${far ? `, and charts of the coast around ${far.name}` : ""}.`;
      } },
    ],
  },

  /* ================= faith ================= */
  {
    id: "religious_movement", cat: "Faith", tier: "important", icon: "🕯", weight: 1,
    title: (c) => `The Barefoot Preachers of ${ST(c.sid).name}`,
    when: () => { const st = mine().filter((x) => x.pop > 600 && (x.happy < 55 || G.rng.chance(0.3))).sort((a, b) => b.pop - a.pop)[0]; return st ? { sid: st.id } : null; },
    text: (c) => `A wandering friar has been preaching in the square of ${ST(c.sid).name} for a month: the rich will not enter heaven, the bishops are fat, and the end of the world is near. Crowds follow him from street to street, and his followers have started to go barefoot and share their bread. The bishop wants him silenced. The poor want him to stay.`,
    options: (c) => [
      { t: "Protect and endow the movement (−100 gold)", tip: "+6 happiness in the town for 2 years; −3 authority (the bishops are offended). The movement will grow.", ok: () => canPay(100), fx: () => { gold(-100, "Events"); addMod(ST(c.sid), "happy", 6, 720, "The barefoot preachers"); auth(-3); followUp("movement_grows", 360 + G.rng.int(0, 200), { sid: c.sid, favoured: true }); return "The friar blesses your name from the steps of the town cross."; } },
      { t: "Have him arrested", tip: "+3 authority; unrest +15 in the town; he may become a martyr.", fx: () => { auth(3); ST(c.sid).unrest = Math.min(100, (ST(c.sid).unrest || 0) + 15); return "He is taken in the night. His followers keep vigil outside the gaol."; } },
      { t: "Let it run its course", tip: "Nothing now. Movements like this tend to grow.", fx: () => { followUp("movement_grows", 300 + G.rng.int(0, 200), { sid: c.sid, favoured: false }); return "You watch, and wait."; } },
    ],
  },
  {
    id: "movement_grows", cat: "Faith", tier: "important", icon: "⛪", forced: true,
    title: "The Movement Spreads",
    still: (c) => ST(c.sid).owner === pk(),
    text: (c) => (c.favoured ? `The barefoot brothers of ${ST(c.sid).name} have founded hospitals in three towns, and they ask you to lay the first stone of a house of their own.` : `What began as one friar in ${ST(c.sid).name} is now a movement in every town of the realm, and it has started to say that a ruler who ignores the poor is no ruler at all.`),
    options: (c) => [
      { t: "Endow a friary (−250 gold)", tip: "+5 happiness everywhere for 2 years, +4 legitimacy.", ok: () => canPay(250), fx: () => { gold(-250, "Events"); for (const st of mine()) addMod(st, "happy", 5, 720, "The royal friary"); legit(4); return "You lay the first stone yourself, barefoot."; } },
      { t: "Hold them at arm's length", tip: c.favoured ? "−3 happiness everywhere for a year." : "−5 happiness and +10 unrest everywhere for a year.", fx: () => { for (const st of mine()) { addMod(st, "happy", c.favoured ? -3 : -5, 360, "The movement scorned"); if (!c.favoured) st.unrest = Math.min(100, (st.unrest || 0) + 10); } return "They preach against you now."; } },
    ],
  },

  /* ================= an envoy ================= */
  {
    id: "ambassador_audience", cat: "Diplomacy", tier: "important", icon: "📯", weight: 2,
    title: (c) => `An Envoy from ${K(c.kid).name}`,
    when: () => {
      const k = G.rng.pick(living().filter((x) => x.id !== pk() && !x.pirate && !atWar(pk(), x.id) && relation(x.id, pk()) >= 0) || []);
      if (!k) return null;
      const kind = !PK().trades.includes(k.id) ? "trade" : !PK().allies.includes(k.id) && relation(k.id, pk()) >= 30 && !PK().allies.length ? "alliance" : "loan";
      return { kid: k.id, kind, loan: Math.round(200 + strength(k.id) / 80) };
    },
    who: (c) => K(c.kid).ruler,
    info: (c) => [["Realm", K(c.kid).name], ["Their opinion of you", relation(c.kid, pk())], ["Their strength", `${Math.round(strength(c.kid))} (yours ${Math.round(strength(pk()))})`], ["Neighbour", borders(pk(), c.kid) ? "yes" : "no"], ["Their allies", (K(c.kid).allies || []).map(kname).join(", ") || "none"]],
    text: (c) => `An envoy in the colours of ${K(c.kid).name} is announced, with a train of servants and a gift of hawks. After the courtesies, he comes to the point: ${c.kind === "trade" ? "his master wishes your merchants and his to trade freely, without tolls at the border." : c.kind === "alliance" ? "his master proposes an alliance, each to come to the other's aid in war." : `his master's treasury is strained by bad harvests, and he asks a loan of ${c.loan} gold, to be repaid with interest within the year.`}`,
    options: (c) => {
      const yes = c.kind === "trade" ? () => makeTrade(pk(), c.kid) : c.kind === "alliance" ? () => makeAlliance(pk(), c.kid) : null;
      return [
        c.kind !== "loan" ? { t: "Accept", tip: c.kind === "trade" ? "A trade agreement: your merchants can run routes to their towns." : "An alliance: each joins the other's defensive wars.", fx: () => { yes(); remK(c.kid, pk(), 10, "Welcomed our envoy", 36); return "The treaty is sealed with both your seals."; } } :
          { t: `Lend the gold (−${c.loan})`, tip: `+25 opinion. They should repay ${Math.round(c.loan * 1.3)} within the year, if they can and will.`, ok: () => canPay(c.loan), fx: () => { gold(-c.loan, "Events"); remK(c.kid, pk(), 25, "Lent us gold", 60); followUp("loan_repaid", 300 + G.rng.int(0, 120), { kid: c.kid, sum: Math.round(c.loan * 1.3) }, `${K(c.kid).name} owes you ${Math.round(c.loan * 1.3)} gold.`); return "The chests are loaded onto his wagons."; } },
        { t: "Feast the envoy first (−80 gold)", tip: "+10 opinion, then accept.", ok: () => canPay(80 + (c.kind === "loan" ? c.loan : 0)), fx: () => { gold(-80, "Events"); remK(c.kid, pk(), 10, "A splendid welcome", 36); if (yes) { yes(); return "Three days of feasting, then the treaty."; } gold(-c.loan, "Events"); remK(c.kid, pk(), 25, "Lent us gold", 60); followUp("loan_repaid", 300 + G.rng.int(0, 120), { kid: c.kid, sum: Math.round(c.loan * 1.3) }, `${K(c.kid).name} owes you gold.`); return "Three days of feasting, then the loan."; } },
        { t: "Decline politely", tip: "−5 opinion.", fx: () => { remK(c.kid, pk(), -5, "Turned away our envoy", 24); return "The envoy bows and takes his hawks home."; } },
        { t: "Insult the envoy", tip: "−30 opinion; +2 authority at home.", fx: () => { remK(c.kid, pk(), -30, "Insulted our envoy", 120); auth(2); return "He is sent home with his beard shaved on one side."; } },
      ];
    },
  },
  {
    id: "loan_repaid", cat: "Diplomacy", tier: "important", icon: "💰", forced: true,
    title: (c) => `${K(c.kid).name} and the Loan`,
    still: (c) => K(c.kid) && K(c.kid).alive,
    text: (c) => { c.pays = c.pays ?? (relation(c.kid, pk()) >= 0 && K(c.kid).gold > c.sum * 0.6 && G.rng.chance(0.8)); return c.pays ? `A strongbox arrives from ${K(c.kid).name} with ${c.sum} gold and a letter of thanks. They are good for their word.` : `The day of repayment comes and goes. ${K(c.kid).name}'s chancellor writes that the treasury is empty, and asks for patience.`; },
    options: (c) => c.pays ? [
      { t: "Receive it gladly", tip: `+${c.sum} gold, +5 opinion.`, fx: () => { gold(c.sum, "Events"); remK(c.kid, pk(), 5, "Honest dealings", 36); return "Every coin accounted for."; } },
    ] : [
      { t: "Forgive the debt", tip: "+20 opinion, +3 renown: a generous ruler.", fx: () => { remK(c.kid, pk(), 20, "Forgave our debt", 120); renown(3); return "Their ruler writes you a letter of thanks in his own hand."; } },
      { t: "Demand payment, or else", tip: "−20 opinion. Their next quarrel with you will be easier to start.", fx: () => { remK(c.kid, pk(), -20, "Threatened us over a debt", 60); PK().claims = PK().claims || []; return "Your letter is not polite."; } },
    ],
  },
]);

/* ---------------- minor developments: the news of the realm and the world ---------------- */
const foreign = () => living().filter((k) => k.id !== pk() && !k.pirate);
registerNews([
  { id: "n_caravan", cat: "Economy", mine: () => true, when: () => { const st = G.rng.pick(mine().filter((x) => has(x, "market"))); const k = G.rng.pick(foreign()); return st && k ? { sid: st.id, kid: k.id, good: G.rng.pick(["wine", "salt fish", "dyed cloth", "pepper", "furs", "glassware", "wax", "alum"]) } : null; }, text: (c) => `Merchants from ${K(c.kid).name} reach ${ST(c.sid).name} with a train of mules laden with ${c.good}.` },
  { id: "n_ships", cat: "Naval", mine: () => true, when: () => { const st = mine().find((x) => x.coastal && has(x, "harbor")); return st ? { sid: st.id, n: G.rng.int(2, 7) } : null; }, text: (c) => `${c.n} merchant cogs tie up at ${ST(c.sid).name}'s quay on the evening tide.` },
  { id: "n_build", cat: "Realm", mine: () => true, when: () => { for (const st of mine()) { const b = st.b.find((x) => x.prog && x.t !== "road"); if (b) return { sid: st.id, t: b.t }; } return null; }, text: (c) => `Masons and carpenters crowd the site of the new ${BUILDINGS[c.t].name.toLowerCase()} in ${ST(c.sid).name}.`, cooldown: 120 },
  { id: "n_veterans", cat: "Military", mine: () => true, when: () => { const a = G.s.armies.find((x) => x.kingdom === pk() && x.inTown != null && (x.wins || 0) > 0); return a ? { aid: a.id, sid: a.inTown } : null; }, text: (c) => `The men of ${AR(c.aid).name} are back in ${ST(c.sid).name}, telling their stories in every alehouse.` },
  { id: "n_visit", cat: "Politics", mine: () => true, when: () => { const l = G.rng.pick(lords()); return l && PK().capital != null ? { cid: l.id } : null; }, text: (c) => `${nm(c.cid)} rides into ${ST(PK().capital).name} with ${P(c.cid).hs} household to pay his respects at court.` },
  { id: "n_festival", cat: "People", mine: () => true, when: () => { const st = G.rng.pick(mine().filter((x) => x.type === "village" && x.happy > 55)); return st ? { sid: st.id } : null; }, text: (c) => `The village of ${ST(c.sid).name} dances round a bonfire for its saint's day.` },
  { id: "n_messenger", cat: "Diplomacy", mine: () => true, when: () => { const k = G.rng.pick(foreign()); return k ? { kid: k.id } : null; }, text: (c) => `A messenger in ${K(c.kid).name}'s livery arrives at court with letters for the chancellor.` },
  { id: "n_travellers", cat: "People", mine: () => true, when: () => { const st = G.rng.pick(mine().filter((x) => has(x, "tavern"))); return st ? { sid: st.id, who: G.rng.pick(["a troupe of players", "a band of pilgrims bound for the coast", "a famous jongleur", "a knight errant and his squire", "a pedlar of relics", "two scholars arguing about the stars"]) } : null; }, text: (c) => `${c.who[0].toUpperCase() + c.who.slice(1)} put up at the tavern in ${ST(c.sid).name}.` },
  { id: "n_prices", cat: "Economy", mine: () => true, when: () => { const st = mine().find((x) => x.foodNeed && x.stock.food < x.foodNeed * 25 && !x.starving); return st ? { sid: st.id } : null; }, text: (c) => `The price of bread is climbing in ${ST(c.sid).name}: the granary is running low.` },
  { id: "n_unrest_abroad", cat: "World", when: () => { const st = G.rng.pick(G.s.settlements.filter((x) => x.owner !== pk() && x.unrest > 55)); return st ? { sid: st.id, kids: [] } : null; }, text: (c) => `Travellers say ${ST(c.sid).name} in ${kname(ST(c.sid).owner)} is close to revolt: the sheriff's men dare not walk the streets.` },
  { id: "n_famine_abroad", cat: "World", when: () => { const st = G.rng.pick(G.s.settlements.filter((x) => x.owner !== pk() && x.starving)); return st ? { sid: st.id, kids: [] } : null; }, text: (c) => `Famine grips ${ST(c.sid).name}, in ${kname(ST(c.sid).owner)}. The roads are full of people looking for bread.` },
  { id: "n_rich_city", cat: "World", cooldown: 400, when: () => { const st = G.s.settlements.filter((x) => x.owner !== pk() && x.type === "city").sort((a, b) => (b.prosperity || 0) - (a.prosperity || 0))[0]; return st && (st.prosperity || 0) > 60 ? { sid: st.id, kids: [] } : null; }, text: (c) => `${ST(c.sid).name} grows rich: its merchants are building stone houses with glass in the windows, and every road in ${kname(ST(c.sid).owner)} leads there.` },
  { id: "n_old_ruler", cat: "World", cooldown: 500, when: () => { const k = G.rng.pick(foreign().filter((x) => CH(x.ruler) && ageOf(CH(x.ruler)) > 62)); return k ? { kid: k.id, kids: [] } : null; }, text: (c) => `${cname(K(c.kid).ruler)} of ${K(c.kid).name} is old and ailing; at court they whisper about who comes next.` },
  { id: "n_war_abroad", cat: "World", when: () => { const w = G.rng.pick(G.s.wars.filter((x) => !x.attackers.includes(pk()) && !x.defenders.includes(pk()))); return w ? { a: w.attackers[0], d: w.defenders[0], kids: [] } : null; }, text: (c) => `News from the border: ${kname(c.a)} and ${kname(c.d)} are still at war, and neither will yield.` },
  { id: "n_pirates", cat: "Naval", when: () => { const f = G.s.fleets.find((x) => K(x.kingdom) && K(x.kingdom).pirate); return f ? { kids: [] } : null; }, text: () => `Fishermen report black sails beyond the headlands. Merchants are hiring extra crossbowmen.` },
  { id: "n_weather", cat: "Seasons", mine: () => true, when: () => ({ season: Math.floor((G.s.day % 360) / 90) }), text: (c) => ["Lambing has begun in the hill farms; the shepherds sleep in the folds.", "Haymakers are out in every meadow from dawn to dusk.", "The harvest is coming in; the mills grind day and night.", "Snow on the passes: the last carriers of the year hurry home."][c.season], cooldown: 80 },
]);
