/* Sovereign · sim/encounters.js
   What happens on the road. When your armies march, now and then they meet someone: a merchant
   asking for an escort, a village in trouble, a foreign noble, a caravan under attack, a hooded
   stranger with secrets to sell, deserters, pilgrims, a hedge knight spoiling for a fight, an
   outlaw toll on a lonely road. Petitions at court (feuding lords, guild privileges, peasants'
   grievances) come the same way when the ruler holds an audience. Every choice has a cost. */
import { G, K, ST, CH, PK, PC, ctrl, notify, emit, kname, cname, atWar, hostile } from "./state.js";
import { dist, clamp } from "../core/util.js";
import { registerEvents } from "./events.js";
import { addMod } from "./economy.js";
import { remK, relation } from "./diplomacy.js";
import { remember, courtiers, makeChar } from "./chars.js";
import { armySize, addUnits, orderMove } from "./military.js";
import { makeQuest, acceptQuest, activeQuests, MAX_QUESTS } from "./quests.js";
import { CV, caravanActions, doCaravanAction, lost } from "./caravans.js";
import { poi, bandOf } from "./poi.js";
import { revealRegion } from "./explore.js";
import { gold, canPay, renown, legit, auth, goods, realmHas, takeGoods, happyNear, myArmies, rulerArmy, provinceOf } from "./adventure.js";
import { personName } from "../data/names.js";

const A = (id) => G.s.armies.find((a) => a.id === id);
const nearestTown = (x, y, pred = () => true) => G.s.settlements.filter(pred).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
const commanderName = (a) => (a && a.commander != null ? cname(a.commander) : "your captain");

/* ---------------- roll an encounter for a marching army ---------------- */
export function dailyEncounters() {
  const s = G.s, ev = s.events;
  if (ev.pending.length || (ev.queue && ev.queue.length)) return;
  s.encT = s.encT || 0;
  if (s.day - s.encT < 9) return;
  const movers = myArmies().filter((a) => a.moving);
  if (!movers.length || !G.rng.chance(0.045 * Math.min(2, movers.length))) return;
  const a = G.rng.pick(movers);
  const elig = [];
  for (const e of ENCOUNTERS) {
    if (!e.where) continue;
    let ctx;
    try { ctx = e.where(a); } catch { ctx = null; }
    if (ctx) elig.push([e, ctx, e.weight || 1]);
  }
  if (!elig.length) return;
  const [e, ctx] = G.rng.weighted(elig, (x) => x[2]);
  s.encT = s.day;
  ev.pending.push({ id: e.id, ctx: { aid: a.id, ...ctx } });
}

const ENCOUNTERS = [
  {
    id: "enc_escort", cat: "On the Road", icon: "🐂", title: "A Merchant Asks for an Escort", weight: 3, forced: true,
    where: (a) => { if (activeQuests().length >= MAX_QUESTS) return null; const st = nearestTown(a.x, a.y, (t) => t.type !== "castle" && !hostile(G.s.player.kid, ctrl(t))); if (!st || dist(st.x, st.y, a.x, a.y) > 14) return null; const q = makeQuest({ x: st.x + 0.5, y: st.y + 0.5, name: st.name, sid: st.id }, "escort"); return q && q.type === "escort" ? { q } : null; },
    text: (c) => `By the roadside near ${ST(c.q.fromTown).name}, a merchant flags down your column. ${c.q.desc}<br><br><i>Reward: ${c.q.reward.gold} gold, +${c.q.reward.renown} renown.</i>`,
    options: [
      { t: "Agree to the escort", tip: "A new quest: stay close to the wagons until they reach their destination.", fx: (c) => acceptQuest(c.q) || "The merchant bows low. Wagons creak into line behind your banners." },
      { t: "Decline politely", tip: "Nothing happens.", fx: () => "You have more pressing business." },
    ],
  },
  {
    id: "enc_village", cat: "On the Road", icon: "🛖", title: (c) => `${ST(c.sid).name} Asks for Help`, weight: 3, forced: true,
    where: (a) => { const st = nearestTown(a.x, a.y, (t) => t.type === "village" && !hostile(G.s.player.kid, ctrl(t))); if (!st || dist(st.x, st.y, a.x, a.y) > 10) return null; return { sid: st.id, trouble: G.rng.pick(["harvest", "mill", "wolves"]) }; },
    text: (c) => `The headman of ${ST(c.sid).name} stands in the road, cap in hand. ${{ harvest: "Blight took half the harvest and the children are already thin.", mill: "The spring flood smashed the mill-race; there will be no flour this year without it.", wolves: "Wolves have taken a dozen sheep and a shepherd boy." }[c.trouble]} ${ctrl(ST(c.sid)) === G.s.player.kid ? "They are your people." : `They are subjects of ${kname(ctrl(ST(c.sid)))}, but their lord is far away.`}`,
    options: (c) => [
      { t: c.trouble === "harvest" ? "Give them grain (−100 food)" : "Pay for repairs and hunters (−90 gold)", tip: "+8 renown, the village prospers; its realm thinks better of you.", ok: () => (c.trouble === "harvest" ? realmHas("food", 100) : canPay(90)), fx: () => { if (c.trouble === "harvest") takeGoods("food", 100); else gold(-90); const st = ST(c.sid); st.prosperity = Math.min(100, st.prosperity + 4); addMod(st, "happy", 8, 360, "The ruler helped us"); renown(8); if (ctrl(st) !== G.s.player.kid && K(ctrl(st)).alive) remK(ctrl(st), G.s.player.kid, 8, "Helped our village", 36); return "They will tell their grandchildren about the day you stopped."; } },
      { t: "Lend them your men for a few days", tip: "The army halts for 4 days. +12 renown, +6 prosperity there.", fx: () => { const a = A(c.aid); if (a) { a.path = null; a.task = { type: "idle" }; } const st = ST(c.sid); st.prosperity = Math.min(100, st.prosperity + 6); addMod(st, "happy", 10, 360, "Soldiers helped us"); renown(12); return "Soldiers dig, haul and hunt. Your column moves on four days later, to cheers."; } },
      { t: "Ride on", tip: ctrl(ST(c.sid)) === G.s.player.kid ? "−6 happiness there for a year." : "Nothing happens.", fx: () => { const st = ST(c.sid); if (ctrl(st) === G.s.player.kid) addMod(st, "happy", -6, 360, "The ruler ignored us"); return "The headman watches you go."; } },
    ],
  },
  {
    id: "enc_noble", cat: "On the Road", icon: "🏇", title: "A Noble Traveller", weight: 2, forced: true,
    where: () => { const ks = G.s.kingdoms.filter((k) => k.alive && !k.pirate && !k.isPlayer && !atWar(k.id, G.s.player.kid) && k.capital != null); if (!ks.length) return null; const k = G.rng.pick(ks); const c = courtiers(k.id).find((x) => x.role !== "child"); return c ? { kid: k.id, cid: c.id } : null; },
    text: (c) => `A well-mounted party flying the colours of ${kname(c.kid)} shares the road with you: ${cname(c.cid)} and their household, returning from a pilgrimage. They would be glad of company and a fire tonight.`,
    options: [
      { t: "Feast them in your camp (−40 gold)", tip: `+15 relations with ${"their realm"}; they may speak for you at court.`, ok: () => canPay(40), fx: (c) => { gold(-40); remK(c.kid, G.s.player.kid, 15, "A gracious host", 36); remember(c.cid, PK().ruler, 15, "Feasted me on the road", 36); return `${cname(c.cid)} toasts your health and promises to speak well of you in ${ST(K(c.kid).capital).name}.`; } },
      { t: "Ask them about their realm", tip: "Their maps and news: the country around their capital appears on your map.", fx: (c) => { revealRegion(ST(K(c.kid).capital).x, ST(K(c.kid).capital).y, 14); return `They talk freely of ${kname(c.kid)}: its roads, its towns, its quarrels.`; } },
      { t: "Exchange courtesies and part", tip: "+3 relations.", fx: (c) => { remK(c.kid, G.s.player.kid, 3, "Courteous", 12); return "Bows from the saddle, and each goes their way."; } },
    ],
  },
  {
    id: "enc_stranger", cat: "On the Road", icon: "🧙", title: "A Hooded Stranger", weight: 2, forced: true,
    where: () => ({}),
    text: () => `A figure in a travel-stained cloak waits at a crossroads shrine. "I know things, my lord. Where the old kings buried their gold. Whose armies are on the move. Thirty pieces of silver, and you'll know them too."`,
    options: [
      { t: "Pay for the secret (−60 gold)", tip: "It may be true. It may not.", ok: () => canPay(60), fx: () => {
        gold(-60);
        const r = G.rng.next();
        const h = (G.s.pois || []).filter((p) => p.hidden).sort(() => G.rng.next() - 0.5)[0];
        if (r < 0.6 && h) { h.hidden = false; h.found = true; emit("explore"); return `The stranger draws a map in the dust. ${h.name} is now marked on your map.`; }
        if (r < 0.85) { const foe = G.s.armies.filter((x) => hostile(G.s.player.kid, x.kingdom) && !K(x.kingdom).brigand && armySize(x) > 200).sort(() => G.rng.next() - 0.5)[0]; if (foe) { revealRegion(foe.x, foe.y, 9); return `"${foe.name} camps here, ${armySize(foe)} strong." The country around it is now on your map.`; } }
        return "When you look up from your purse, the stranger is gone, and so is your silver.";
      } },
      { t: "Have them seized", tip: "They may be a spy. Or a holy man.", fx: () => { if (G.rng.chance(0.5)) { auth(3); return "Under the cloak: a spy's cipher and letters. Your spymaster is delighted (+3 authority)."; } legit(-2); return "Only a mad old hermit. Word spreads that you bully holy men (−2 legitimacy)."; } },
      { t: "Ride past", tip: "Nothing happens.", fx: () => "The stranger's laughter follows you down the road." },
    ],
  },
  {
    id: "enc_warprep", cat: "Intelligence", icon: "🥁", title: "Rumours of War", weight: 2, forced: true,
    where: () => { const pk = G.s.player.kid; const ks = G.s.kingdoms.filter((k) => k.alive && !k.pirate && k.id !== pk && !atWar(k.id, pk) && relation(k.id, pk) < -10); if (!ks.length) return null; const k = G.rng.pick(ks); return { kid: k.id }; },
    text: (c) => `Wool merchants coming from the east tell your sergeants that ${kname(c.kid)} is buying horses and arrows in every market, and that its lords have been summoned. ${K(c.kid).name}'s opinion of you is cold (${relation(c.kid, G.s.player.kid)}).`,
    options: [
      { t: "Send an envoy with gifts (−120 gold)", tip: "+20 relations: war becomes less likely.", ok: () => canPay(120), fx: (c) => { gold(-120); remK(c.kid, G.s.player.kid, 20, "Generous gifts", 36); return "Your envoy returns with smiles and promises. For now."; } },
      { t: "Strengthen the border", tip: "−80 gold: +60 levies in the garrison nearest them; +3 authority.", ok: () => canPay(80), fx: (c) => { gold(-80); const cap = ST(K(c.kid).capital); const mine = nearestTown(cap.x, cap.y, (t) => t.owner === G.s.player.kid); if (mine) addUnits(mine.garrison, "levy", 60, 0.1); auth(3); return mine ? `Fresh levies march into ${mine.name}.` : "There is no border town to strengthen."; } },
      { t: "Warn your allies", tip: "+8 relations with every ally.", fx: () => { for (const id of PK().allies) remK(id, G.s.player.kid, 8, "Shared intelligence", 24); return PK().allies.length ? "Riders carry the warning to your allies." : "You have no allies to warn."; } },
    ],
  },
  {
    id: "enc_deserters", cat: "On the Road", icon: "🏳", title: "Deserters", weight: 1, forced: true,
    where: () => { const ks = G.s.kingdoms.filter((k) => k.alive && !k.pirate && !k.isPlayer); return ks.length ? { kid: G.rng.pick(ks).id, n: G.rng.int(30, 80) } : null; },
    text: (c) => `${c.n} ragged soldiers wearing the colours of ${kname(c.kid)} throw down their spears at your approach. Unpaid for a year, they say. They would serve you, for bread.`,
    options: [
      { t: "Take them into your army", tip: `+${"veteran men-at-arms"}; ${"their realm"} is angered (−8 relations).`, fx: (c) => { const a = A(c.aid); if (a) addUnits(a.units, "menat", c.n, 0.45); remK(c.kid, G.s.player.kid, -8, "Took our deserters", 24); return `${c.n} hardened soldiers join your ranks.`; } },
      { t: "Send them home", tip: "+6 relations with their realm.", fx: (c) => { remK(c.kid, G.s.player.kid, 6, "Returned our deserters", 24); return "They trudge back east, cursing."; } },
      { t: "Hang them as an example", tip: "+3 authority, −3 legitimacy.", fx: () => { auth(3); legit(-3); return "The crows feast. Your own men march very straight for a week."; } },
    ],
  },
  {
    id: "enc_knight", cat: "On the Road", icon: "🛡", title: "A Hedge Knight's Challenge", weight: 2, forced: true,
    where: (a) => (a.commander === PK().ruler ? { name: personName(G.rng, PC().culture, false) + " the " + G.rng.pick(["Black", "Bold", "Landless", "Grey", "Tall"]), prw: G.rng.int(7, 16) } : null),
    text: (c) => `A knight in battered harness blocks the bridge. "I am ${c.name}, and no one crosses until they break a lance with me!" Your men look at you. (Your prowess ${PC().skills.prw}, theirs about ${c.prw}.)`,
    options: [
      { t: "Accept the challenge yourself", tip: "Win: +20 renown and their horse. Lose: a wound and wounded pride.", fx: (c) => { const me = PC(); const g = me.gear || {}; const sc = me.skills.prw + (g.horse || 1) * 1.2 + (g.weapon || 1) + G.rng.range(0, 10), them = c.prw + 3 + G.rng.range(0, 10); if (sc >= them) { renown(20); goods("horses", 1); return `Your lance takes ${c.name} square on the shield and they go over their horse's tail. The horse is yours.`; } me.wounds = (me.wounds || 0) + 1; me.health = Math.max(0.3, (me.health || 1) - 0.08); renown(-5); return `${c.name}'s lance splinters on your helm and you wake on the grass. The knight is gone with a laugh.`; } },
      { t: "Send your champion", tip: "+8 renown if they win.", fx: (c) => { if (G.rng.chance(0.6)) { renown(8); return "Your champion unhorses the stranger. The men cheer."; } return "Your champion is unhorsed. You ride around by the ford instead."; } },
      { t: "Pay the knight to stand aside (−20 gold)", tip: "−3 renown.", ok: () => canPay(20), fx: () => { gold(-20); renown(-3); return "The knight bites the coin and waves you across."; } },
    ],
  },
  {
    id: "enc_pilgrims", cat: "On the Road", icon: "🙏", title: "Pilgrims", weight: 1, forced: true,
    where: () => ({}),
    text: () => `A band of pilgrims, footsore and frightened of outlaws, begs to walk under the protection of your banners as far as the next town.`,
    options: [
      { t: "Let them walk with you", tip: "+3 legitimacy, +4 renown.", fx: () => { legit(3); renown(4); return "Hymns at every halt. The priests will hear of this."; } },
      { t: "Give them alms (−20 gold)", tip: "+2 legitimacy.", ok: () => canPay(20), fx: () => { gold(-20); legit(2); return "They bless you and go on their way."; } },
      { t: "Tell them to keep up or fall behind", tip: "Nothing happens.", fx: () => "They fall behind." },
    ],
  },
  {
    id: "enc_toll", cat: "On the Road", icon: "☠", title: "An Outlaw Toll", weight: 2, forced: true,
    where: (a) => { const p = (G.s.pois || []).filter((x) => x.type === "bandits" && bandOf(x)).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0]; if (!p || dist(p.x, p.y, a.x, a.y) > 12 || armySize(a) > armySize(bandOf(p)) * 4) return null; return { poi: p.id }; },
    text: (c) => `Arrows thud into the road ahead. Men in green and brown rise from the bracken: the outlaws of ${poi(c.poi).name}. "Toll for the road, friends. Fifty gold, and nobody gets hurt."`,
    options: [
      { t: "Pay the toll (−50 gold)", tip: "−4 renown. You learn where their camp is.", ok: () => canPay(50), fx: (c) => { gold(-50); renown(-4); const p = poi(c.poi); p.found = true; revealRegion(p.x, p.y, 4); return "They take the purse and melt away. One of your scouts follows them home."; } },
      { t: "Fight your way through", tip: "Battle with the outlaw band.", fx: (c) => { const p = poi(c.poi); const band = bandOf(p); const a = A(c.aid); p.found = true; revealRegion(p.x, p.y, 5); if (band && a) { band.x = a.x + 0.4; band.y = a.y + 0.3; G.s.pendingBattle = { attackers: [band.id], defenders: [a.id], where: { x: a.x, y: a.y } }; emit("battlePrompt"); } return "Steel rings in the bracken!"; } },
    ],
  },
  /* queued by the caravans module when outlaws attack a caravan near your armies */
  {
    id: "caravan_attacked", cat: "On the Road", icon: "🔥", title: "A Caravan Under Attack!", forced: true,
    text: (c) => { const cv = CV(c.cid); return cv ? `Smoke and screams on the road ahead: the wagons of ${cv.master}, ${cv.kid === G.s.player.kid ? "one of your own merchants" : "a merchant of " + kname(cv.kid)}, are under attack by the outlaws of ${poi(c.poi)?.name || "the hills"}.` : "The caravan is already lost."; },
    options: (c) => {
      const cv = CV(c.cid);
      if (!cv) return [{ t: "Too late", tip: "", fx: () => "" }];
      const acts = caravanActions(cv);
      const drive = acts[0];
      const ok = drive.ok() === true;
      return [
        { t: ok ? "Charge the outlaws" : "Send your nearest army to help", tip: ok ? drive.tip : "Your nearest army marches to the wagons. If it arrives in time, you can drive the outlaws off.", fx: () => { if (ok) return doCaravanAction(cv, 0).text || ""; const a = myArmies().sort((x, y) => dist(x.x, x.y, cv.x, cv.y) - dist(y.x, y.y, cv.x, cv.y))[0]; if (a) orderMove(a, cv.x, cv.y, { type: "move" }); return a ? `${a.name} turns towards the smoke.` : "You have no army to send."; } },
        { t: "Leave them to their fate", tip: "The caravan will likely be lost.", fx: () => { lost(cv, "taken by outlaws"); return "The smoke rises, then thins. Nobody comes out of the woods."; } },
      ];
    },
  },
  /* ---- petitions at court (Hold an audience) ---- */
  {
    id: "pet_feud", cat: "Audience", icon: "⚖", title: "Two Lords Quarrel", forced: true,
    text: (c) => `${cname(c.a)} and ${cname(c.b)} have both claimed the mill and fishponds at ${c.place}. Each brings witnesses; each swears the other is a thief. The court waits for your judgement.`,
    options: (c) => [
      { t: `Side with ${CH(c.a).name}`, tip: `${CH(c.a).name} +20 opinion, ${CH(c.b).name} −20.`, fx: () => { remember(c.a, PK().ruler, 20, "Judged in my favour", 36); remember(c.b, PK().ruler, -20, "Judged against me", 36); return `${CH(c.a).name} kisses your ring. ${CH(c.b).name} leaves the hall white-faced.`; } },
      { t: `Side with ${CH(c.b).name}`, tip: `${CH(c.b).name} +20 opinion, ${CH(c.a).name} −20.`, fx: () => { remember(c.b, PK().ruler, 20, "Judged in my favour", 36); remember(c.a, PK().ruler, -20, "Judged against me", 36); return `${CH(c.b).name} bows deeply. ${CH(c.a).name} mutters about injustice.`; } },
      { t: "Split it between them", tip: "Both +5 opinion; +2 authority.", fx: () => { remember(c.a, PK().ruler, 5, "A fair judge", 24); remember(c.b, PK().ruler, 5, "A fair judge", 24); auth(2); return "Neither is happy; both accept. That is justice."; } },
      { t: "Seize the mill for the crown", tip: "+60 gold a year in tolls (now +60), both −15 opinion, +3 authority.", fx: () => { gold(60); remember(c.a, PK().ruler, -15, "Stole my mill", 36); remember(c.b, PK().ruler, -15, "Stole my mill", 36); auth(3); return "The crown's miller moves in that afternoon."; } },
    ],
  },
  {
    id: "pet_guild", cat: "Audience", icon: "🧵", title: "The Guilds Ask for Privileges", forced: true,
    text: (c) => `The weavers' and dyers' guilds of ${ST(c.sid).name} ask for a royal charter: the sole right to sell cloth in the town, and freedom from the market toll.`,
    options: [
      { t: "Grant the charter", tip: "+15% trade in the town for 3 years; −5 happiness among the poor.", fx: (c) => { addMod(ST(c.sid), "trade", 0.15, 1080, "Guild charter"); addMod(ST(c.sid), "happy", -5, 720, "Guild prices"); return "The guild masters walk out in their best furs."; } },
      { t: "Sell them the charter (+200 gold)", tip: "+200 gold, +8% trade for 3 years, −8 happiness.", fx: (c) => { gold(200); addMod(ST(c.sid), "trade", 0.08, 1080, "Guild charter"); addMod(ST(c.sid), "happy", -8, 720, "Guild prices"); return "They pay without blinking. They will make it back."; } },
      { t: "Refuse", tip: "+4 happiness; the guilds sulk (−5% trade for a year).", fx: (c) => { addMod(ST(c.sid), "happy", 4, 360, "Fair markets"); addMod(ST(c.sid), "trade", -0.05, 360, "Sulking guilds"); return "The market stays open to all."; } },
    ],
  },
  {
    id: "pet_peasants", cat: "Audience", icon: "🌾", title: "The Peasants' Grievance", forced: true,
    text: (c) => `A delegation of villeins from around ${ST(c.sid).name}, mud on their boots, complains that the reeve takes double the customary labour and beats those who protest.`,
    options: [
      { t: "Dismiss the reeve", tip: "+10 happiness there for 2 years, +2 legitimacy.", fx: (c) => { addMod(ST(c.sid), "happy", 10, 720, "A cruel reeve dismissed"); legit(2); return "The reeve is turned out of his house, to cheers."; } },
      { t: "Lower their labour dues", tip: "−10% production there for a year, +14 happiness for 2 years.", fx: (c) => { addMod(ST(c.sid), "prod", -0.1, 360, "Lighter labour dues"); addMod(ST(c.sid), "happy", 14, 720, "Lighter dues"); return "Bells ring in the villages."; } },
      { t: "Send them home", tip: "−8 happiness, +2 authority.", fx: (c) => { addMod(ST(c.sid), "happy", -8, 360, "Grievance ignored"); auth(2); return "They trudge back, muttering of rebellion."; } },
    ],
  },
  {
    id: "pet_widow", cat: "Audience", icon: "🕯", title: "A Widow's Plea", forced: true,
    text: () => `A soldier's widow, three children clinging to her skirts, kneels before the throne. Her husband died in your service; his pay was never sent home.`,
    options: [
      { t: "Pay her a pension (−50 gold)", tip: "+3 legitimacy; your soldiers hear of it (+morale).", ok: () => canPay(50), fx: () => { gold(-50); legit(3); for (const a of myArmies()) a.morale = Math.min(1, a.morale + 0.05); return "Word spreads through every camp: this ruler looks after their own."; } },
      { t: "Take her eldest into your household", tip: "+2 legitimacy, +4 renown.", fx: () => { legit(2); renown(4); return "The boy will be a page, and perhaps one day a knight."; } },
      { t: "Refer her to the treasurer", tip: "Nothing happens.", fx: () => "She waits in the treasurer's corridor for a month, and then goes home." },
    ],
  },
];
registerEvents(ENCOUNTERS);

/* Hold an audience at court: a petition comes before the throne. */
export function holdAudience() {
  const s = G.s, k = PK();
  const lords = courtiers(k.id).filter((c) => c.alive && c.role !== "child" && c.id !== k.ruler);
  const towns = s.settlements.filter((st) => st.owner === k.id);
  const list = [];
  if (lords.length >= 2) { const [a, b] = G.rng.shuffle(lords.slice()).slice(0, 2); list.push({ id: "pet_feud", ctx: { a: a.id, b: b.id, place: G.rng.pick(towns)?.name || "the river" } }); }
  const town = towns.filter((t) => t.type === "city" || t.pop > 1500)[0] || towns[0];
  if (town) list.push({ id: "pet_guild", ctx: { sid: town.id } }, { id: "pet_peasants", ctx: { sid: G.rng.pick(towns).id } });
  list.push({ id: "pet_widow", ctx: {} });
  const pick = G.rng.pick(list);
  s.events.pending.push(pick);
  return null;
}
export { ENCOUNTERS };
