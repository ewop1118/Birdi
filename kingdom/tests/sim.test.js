/* Sovereign · tests/sim.test.js
   Headless checks: worlds generate for every layout, a new game starts for each start type, and the
   simulation runs years of history without errors while staying sane. Run: node kingdom/tests/sim.test.js */
import { newGame } from "../js/sim/newgame.js";
import { tick, resolvePendingBattle } from "../js/sim/sim.js";
import { G, K as K0 } from "../js/sim/state.js";
import { resolveEvent, eventDef, eventOptions, rollEvents, followUp, eventText } from "../js/sim/events.js";
import { poiActions, doPoiAction, bandOf } from "../js/sim/poi.js";
import { makeQuest, acceptQuest, activeQuests } from "../js/sim/quests.js";
import { caravanActions } from "../js/sim/caravans.js";
import { settlementActivities, tavernRumour, startTournament, tourneyRound, hunt, fish, marketBuy, holdFestival, upgradeGear } from "../js/sim/activities.js";
import { exploredShare, isExplored } from "../js/sim/explore.js";
import { generateWorld, LAYOUTS } from "../js/world/worldgen.js";
import { save, load } from "../js/sim/save.js";
import { startBuild, canBuild } from "../js/sim/economy.js";
import { autoSpot } from "../js/sim/city.js";
import { recruit, battleHonour } from "../js/sim/military.js";
import { stirFeud, mediateFeud } from "../js/sim/intrigue.js";
import { heirs as heirsOf, die as dieChar } from "../js/sim/chars.js";
import { processDeaths } from "../js/sim/realm.js";
import { sealCharter, charterError, charterCost } from "../js/sim/charters.js";
import { monthlySettlements } from "../js/sim/economy.js";
import { ETHOS, ensureIdentity, makeRivals, endRivalry, isRival, monthlyWorld } from "../js/sim/identity.js";
import { relation, remK } from "../js/sim/diplomacy.js";
import { connected, occupant } from "../js/sim/city.js";
import { BUILDINGS } from "../js/data/defs.js";
import { monthlyPromotions, cityError } from "../js/sim/boroughs.js";
import { proclaim, decreeError } from "../js/sim/decrees.js";
import { monthlyGolden, inGoldenAge, goldenTests } from "../js/sim/goldenage.js";
import { grid } from "../js/sim/city.js";
import { ST as ST0, ctrl as ctrl0, atWar as atWar0, warBetween as warBetween0 } from "../js/sim/state.js";
import { capture as captureT } from "../js/sim/siege.js";
import { quickWar, quickWarError, realmBrief, freeArmies, besiege, battleOdds, parleyChance, occAct, occError, annex } from "../js/sim/warcommand.js";

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error("FAIL:", m); } else console.log("ok -", m); };

for (const l of Object.keys(LAYOUTS)) {
  const w = generateWorld(4242, l);
  ok(w.settlements.length >= 40, `${l}: ${w.settlements.length} settlements`);
}


/* every story event: its situation can be found, described and decided without an error; sequels arrive; the director paces itself */
function storyTest() {
  const ids = ["noble_land", "noble_audience", "noble_motives", "noble_gratitude", "noble_opposition", "noble_defects", "governor_corrupt", "governor_verdict", "governor_scandal",
    "merchant_delegation", "company_rises", "investor_district", "patron_honour", "general_attack", "soldiers_wages", "wages_due", "naval_expedition", "expedition_return",
    "religious_movement", "movement_grows", "ambassador_audience", "loan_repaid"];
  const errs = [];
  let found = 0;
  const pk = G.s.player.kid, k = G.s.kingdoms[pk];
  k.gold = 5000;
  // contexts for sequels, borrowed from the situations that lead to them
  const base = {};
  for (const id of ids) {
    const e = eventDef(id);
    if (!e) { errs.push(id + ": missing"); continue; }
    let ctx = null;
    try { ctx = e.when ? e.when() : null; } catch (x) { errs.push(id + " when: " + x.message); }
    if (ctx) { found++; base[id] = ctx; }
  }
  const lord = G.s.chars.find((c) => c && c.alive && c.kingdom === pk && c.id !== k.ruler);
  const town = G.s.settlements.find((st) => st.owner === pk && st.id !== k.capital) || G.s.settlements[k.capital];
  const other = G.s.kingdoms.find((x) => x.alive && x.id !== pk && !x.pirate);
  const fleet = G.s.fleets.find((f) => f.kingdom === pk);
  const fake = { cid: lord && lord.id, sid: town.id, guilty: true, kid: other.id, house: "House of Test", t: "tavern", x: 0, y: 0, name: "Master Test", cost: 100, fid: fleet && fleet.id, aid: (G.s.armies.find((a) => a.kingdom === pk) || {}).id, stake: 1, roll: 0.7, favoured: true, sum: 100, held: [], to: other.id };
  for (const id of ids) {
    const e = eventDef(id); if (!e) continue;
    for (let i = 0; ; i++) {
      const ctx = { ...fake, ...(base[id] || {}) };
      let opts;
      try {
        if (typeof e.title === "function") e.title(ctx);
        e.text(ctx); if (e.info) e.info(ctx); if (e.inspect) e.inspect(ctx); if (e.still) e.still(ctx); if (e.who) e.who(ctx);
        opts = eventOptions(e, ctx);
      } catch (x) { errs.push(id + " show: " + x.message); break; }
      if (i >= opts.length) break;
      try { if (!opts[i].ok || opts[i].ok()) opts[i].fx(ctx); } catch (x) { errs.push(`${id} option ${i}: ${x.message}`); }
      k.gold = 5000;
    }
  }
  ok(!errs.length, `story events: ${ids.length} shown and decided, ${found} arose from the realm as it is${errs.length ? " — " + errs.join("; ") : ""}`);
  // a sequel arrives when it is due, and through the pop-up queue
  G.s.events.pending = []; G.s.events.lastDay = -100;
  followUp("wages_due", 3, { cost: 50 });
  for (let d = 0; d < 5 && !G.s.events.pending.length; d++) { G.s.day++; rollEvents(); }
  ok(G.s.events.pending.some((p) => p.id === "wages_due" && p.chain), "a sequel of an earlier decision arrives when it falls due");
  if (G.s.events.pending.length) { const t = eventText(G.s.events.pending[0]); resolveEvent(0); ok(G.s.events.hist.at(-1).id === "wages_due" && t, "the decision is remembered in the event history"); }
  // pacing: never two chance events within a few days of each other, and no repeats in a row
  G.s.events.pending = []; G.s.events.chains = []; G.s.events.queue = [];
  const days = [];
  for (let d = 0; d < 720; d++) {
    G.s.day++; rollEvents();
    if (G.s.events.pending.length) { days.push(G.s.day); try { resolveEvent(0); } catch { G.s.events.pending = []; } }
  }
  const gaps = days.slice(1).map((d, i) => d - days[i]);
  const ids2 = G.s.events.hist.slice(-days.length).map((h) => h.id);
  ok(days.length >= 3 && days.length <= 30 && gaps.every((g) => g >= 5), `the event director paces itself: ${days.length} decisions in two years, shortest gap ${Math.min(...gaps)} days`);
  ok(ids2.every((id, i) => i === 0 || id !== ids2[i - 1]), "no event comes twice in a row");
}

function run(startType, seed, years) {
  newGame({ seed, layout: "continents", startType, ruler: { name: "Test", focus: "warrior" } });
  const s = G.s;
  ok(s.kingdoms[s.player.kid].isPlayer, `${startType}: player realm exists`);
  // the player builds and recruits a little
  const cap = s.kingdoms[s.player.kid].capital;
  if (cap != null) {
    const st = s.settlements[cap];
    const spot = autoSpot(st, "farm");
    ok(spot && !canBuild(s.player.kid, st, "farm", spot.x, spot.y), `${startType}: a farm can be placed`);
    if (spot) startBuild(s.player.kid, st, "farm", spot.x, spot.y);
    recruit(s.player.kid, st, "levy", 30);
    charterTest(startType);
    promotionTest();
    decreeTest();
    goldenTest();
    const ar = s.armies.find((a) => a.kingdom === s.player.kid);
    if (ar) { const t0 = ar.title; for (let i = 0; i < 3; i++) battleHonour(ar, "Testfield"); ok(t0 || (ar.title && ar.honours.length === 3), `${startType}: three victories name an army (${ar.title})`); }
  }
  // exploration and the world beyond the towns
  ok(s.pois.length > 40, `${startType}: ${s.pois.length} sites generated`);
  ok(s.pois.filter((p) => p.type === "bandits").every((p) => bandOf(p)), `${startType}: every outlaw camp has its band`);
  const share = exploredShare();
  ok(share > 0.01 && share < 0.6, `${startType}: start knows ${(share * 100).toFixed(1)}% of the land`);
  const pk = s.kingdoms[s.player.kid];
  if (pk.capital != null) {
    const st = s.settlements[pk.capital];
    ok(isExplored(st.x + 0.5, st.y + 0.5), `${startType}: capital is explored`);
    const acts = settlementActivities(st);
    ok(acts.length >= 5, `${startType}: ${acts.filter((a) => a.ok === true).length}/${acts.length} activities open in the capital`);
    const q = makeQuest({ x: st.x + 0.5, y: st.y + 0.5, name: st.name, sid: st.id });
    ok(q && !acceptQuest(q), `${startType}: a quest (${q && q.type}) is offered and accepted`);
    const r1 = tavernRumour(st); ok(r1 && (r1.text || r1.err), `${startType}: tavern rumour: ${(r1.text || r1.err).slice(0, 60)}`);
    const t = startTournament(st).t;
    if (t) { tourneyRound(t, 0); tourneyRound(t, 1); tourneyRound(t, 2); ok(!!t.result, `${startType}: tournament: ${t.result.slice(0, 50)}`); }
    const hr = hunt("deer", null); ok(hr.text || hr.err, `${startType}: hunt`);
    const fr = fish("nets", st); ok(fr.text || fr.err, `${startType}: fishing`);
    const mb = marketBuy(st, "wood", 5); ok(mb.text || mb.err, `${startType}: market: ${mb.text || mb.err}`);
    const fe = holdFestival(st, "feast"); ok(fe.text || fe.err, `${startType}: festival`);
    const ug = upgradeGear("weapon"); ok(ug.text || ug.err, `${startType}: smith: ${ug.text || ug.err}`);
  }
  // every site's actions can be listed and tried without errors
  for (const p of s.pois) { const L = poiActions(p); for (let i = 0; i < L.length; i++) { const r = L[i].ok(); if (r === true && !/Attack|Hunt here|Fish here|Listen/.test(L[i].t)) doPoiAction(p, i); } }
  ok(true, `${startType}: site actions run`);
  // the world events: every option of each one runs against a real town of the player's
  {
    const st = s.settlements.find((x) => x.owner === s.player.kid);
    if (st) {
      const foe = s.armies.find((a) => a.kingdom !== s.player.kid) || s.armies[0];
      for (const id of ["famine", "host_sighted", "guild_charter", "fair_on_the_road", "charter_fair", "muster_day", "liberties_petition", "plot_uncovered", "cathedral_relic", "burgher_council"]) {
        const e = eventDef(id), other = s.kingdoms.find((k) => k.alive && !k.pirate && k.id !== s.player.kid && k.id !== foe.kingdom), ctx = { sid: st.id, aid: foe.id, n: id === "plot_uncovered" ? other.id : 300, kid: foe.kingdom };
        const tx = e.text(ctx), ti = typeof e.title === "function" ? e.title(ctx) : e.title;
        let n = 0; for (const o of eventOptions(e, ctx)) { const out = o.fx(ctx); if (typeof out === "string" && out.length) n++; }
        try { e.when(); } catch (err) { ok(false, id + " when() threw " + err.message); }
        ok(tx.length > 40 && ti && n === eventOptions(e, ctx).length, `${startType}: event ${id}: ${n} options work`);
      }
    }
  }
  const t0 = Date.now();
  let battles = 0, events = 0;
  for (let d = 0; d < years * 360; d++) {
    if (s.gameOver) break;
    if (s.pendingBattle) { resolvePendingBattle("auto"); battles++; }
    while (s.events.pending.length) { const p = s.events.pending[0], e = eventDef(p.id); const i = eventOptions(e, p.ctx).findIndex((o) => !o.ok || o.ok(p.ctx)); if (i < 0) s.events.pending.shift(); else resolveEvent(i); events++; }
    tick();
  }
  const ms = Date.now() - t0;
  ok(s.caravans.length > 0, `${startType}: ${s.caravans.length} caravans on the roads`);
  ok(exploredShare() >= share, `${startType}: exploration grew to ${(exploredShare() * 100).toFixed(1)}%`);
  console.log(`  quests: ${activeQuests().length} active, ${s.questLog.length} finished (${s.questLog.filter((q) => q.status === "done").length} done)`);
  const alive = s.kingdoms.filter((k) => k.alive).length;
  console.log(`  ${startType}: ${years}y in ${ms}ms · wars ${s.wars.length} · armies ${s.armies.length} · fleets ${s.fleets.length} · alive realms ${alive} · player battles ${battles} · events ${events} · chronicle ${s.chronicle.length}${s.gameOver ? " · GAME OVER: " + s.gameOver.reason : ""}`);
  ok(s.armies.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y)), `${startType}: army positions finite`);
  ok(s.kingdoms.every((k) => Number.isFinite(k.gold)), `${startType}: treasuries finite`);
  ok(s.settlements.every((st) => Number.isFinite(st.pop) && st.pop > 0), `${startType}: populations sane`);
  ok(s.chronicle.some((c) => c.kind === "war" || c.kind === "battle" || c.kind === "siege"), `${startType}: the world has wars`);
  const e = save("test");
  ok(!e, `${startType}: saves (${e || "ok"})`);
  const day = s.day;
  ok(!load("test") && G.s.day === day, `${startType}: loads`);
  tick();
  // every realm has a character; rivalries change opinions both ways and can be ended
  const realms = G.s.kingdoms.filter((k) => k.alive && !k.pirate && !k.isPlayer);
  ok(realms.every((k) => ETHOS[ensureIdentity(k)]), `${startType}: every realm has an ethos`);
  const [x, y] = realms.filter((k) => !isRival(k.id, realms[0].id) && k !== realms[0]).concat([realms[0]]).slice(-2).map((k) => k.id);
  if (x !== y && !isRival(x, y)) {
    const r0 = relation(x, y);
    makeRivals(x, y, "Test.");
    ok(isRival(x, y) && isRival(y, x) && relation(x, y) <= Math.max(-100, r0 - 20), `${startType}: rivalry sours relations (${r0} -> ${relation(x, y)})`);
    endRivalry(x, y, "Test.");
    ok(!isRival(x, y) && !isRival(y, x), `${startType}: rivalry can end`);
  }
  // the player can stir up a feud between two realms, and broker an end to one
  {
    const me = G.s.kingdoms.find((k) => k.id === G.s.player.kid), inf0 = me.infamy || 0;
    const [p1, p2] = realms.filter((k) => k.alive && !(me.allies || []).includes(k.id)).slice(0, 2).map((k) => k.id);
    if (p1 != null && p2 != null && !isRival(p1, p2) && !(G.s.kingdoms.find((k) => k.id === p1).allies || []).includes(p2)) {
      me.gold = Math.max(me.gold, 0) + 1000; me.meddled = -1e6;
      const e1 = stirFeud(me.id, p1, p2);
      ok(!e1 && (isRival(p1, p2) || me.infamy > inf0), `${startType}: stirring a feud works or is found out (${e1 || (isRival(p1, p2) ? "rivals" : "caught")})`);
      if (!isRival(p1, p2)) makeRivals(p1, p2, "Test.");
      {
        me.meddled = -1e6; for (const x of [p1, p2]) remK(x, me.id, 60, "Test", 12);
        const e2 = mediateFeud(me.id, p1, p2);
        ok(e2 ? /mistrusts|at war/.test(e2) : !isRival(p1, p2), `${startType}: mediation ends a feud, or is refused by those who mistrust us (${e2 || "ok"})`);
      }
    }
  }
  let worldErr = null;
  try { for (let i = 0; i < 40; i++) monthlyWorld(); } catch (e) { worldErr = e.message; }
  ok(!worldErr, `${startType}: world events run (${worldErr || "ok"})`);
  // the cached road check agrees with a tile-by-tile search
  const slow = (st, b) => { if (b.x < 0 || BUILDINGS[b.t].isRoad) return true; const sz = BUILDINGS[b.t].size || 1;
    for (let yy = b.y - 1; yy <= b.y + sz; yy++) for (let xx = b.x - 1; xx <= b.x + sz; xx++) { if ((xx === b.x - 1 || xx === b.x + sz) === (yy === b.y - 1 || yy === b.y + sz)) continue; const o = occupant(st, xx, yy); if (o && (o.t === "plaza" || (BUILDINGS[o.t] && BUILDINGS[o.t].isRoad && !o.prog))) return true; } return false; };
  ok(G.s.settlements.every((st) => st.b.every((b) => connected(st, b) === slow(st, b))), `${startType}: road connections agree`);
  ok(G.s.settlements.some((st) => st.charter && st.owner !== G.s.player.kid), `${startType}: AI realms charter towns (${G.s.settlements.filter((st) => st.charter).length})`);
}
function warCommandTest(tag) {
  // the short road to war: declare on a town, send an army, treat before battle, hold and annex what is taken
  const pk = G.s.player.kid, me = K0(pk);
  if (!me || !me.alive || me.capital == null) return;
  const cap = ST0(me.capital);
  const st = G.s.settlements.filter((x) => ctrl0(x) !== pk && !K0(ctrl0(x)).pirate && !(me.allies || []).includes(ctrl0(x)) && !atWar0(pk, ctrl0(x)) && !(K0(ctrl0(x)).overlord === pk) && me.overlord == null)
    .sort((a, b) => Math.hypot(a.x - cap.x, a.y - cap.y) - Math.hypot(b.x - cap.x, b.y - cap.y))[0];
  if (!st) return;
  const foeK = ctrl0(st);
  ok(quickWarError(pk, st) == null && quickWar(pk, st) == null && atWar0(pk, foeK), `${tag}: one click declares war for ${st.name}`);
  ok(realmBrief(foeK, pk).towns.length > 0, `${tag}: the enemy realm can be sized up`);
  let a = freeArmies(pk, st.x, st.y)[0];
  if (!a) { me.gold += 2000; const r = G.s.armies.find((x) => x.kingdom === pk); a = r; }
  if (a) {
    const e = besiege(a, st);
    ok(e == null || /route|water|fleet/.test(e), `${tag}: an army can be sent to besiege (${e || a.task.type})`);
    // a battle with a weak enemy host: they may be made to yield
    const foe = G.s.armies.find((x) => x.kingdom === foeK);
    if (foe) {
      for (const u in foe.units) foe.units[u].n = Math.max(1, Math.floor(foe.units[u].n * 0.02));
      G.s.pendingBattle = { attackers: [a.id], defenders: [foe.id], where: { x: a.x, y: a.y } };
      ok(battleOdds(G.s.pendingBattle).share > 0.6 && parleyChance(G.s.pendingBattle, "surrender") > 0, `${tag}: an outmatched host can be asked to yield`);
      const r = resolvePendingBattle("auto", null, "flank");
      ok(r && r.winner, `${tag}: a battle plan can be chosen (${r && r.winner})`);
      G.s.pendingBattle = null;
    }
  }
  // the town falls: it is occupied, can be governed and squeezed, and annexed with war score
  captureT(st, pk, "storm"); G.s.pendingFate = null;
  if (st.occ === pk) {
    const g0 = me.gold;
    ok(occAct(pk, st, "levy") == null && me.gold > g0 && occError(pk, st, "levy") != null, `${tag}: war taxes can be levied once a season`);
    const w = warBetween0(pk, st.owner);
    w.score = w.attackers.includes(pk) ? 100 : -100;
    ok(annex(pk, st) == null && st.owner === pk && st.occ == null, `${tag}: a held town can be annexed for war score`);
  } else ok(st.owner === pk, `${tag}: the town is taken outright`);
}
function goldenTest() {
  // two years content, at peace and rightful bring a golden age; any failing month resets the count
  const k = G.s.kingdoms.find((x) => x.id === G.s.player.kid);
  const towns = G.s.settlements.filter((st) => st.owner === k.id && st.occ == null);
  if (!towns.length) return;
  const set = () => { for (const st of towns) { st.happy = 75; st.unrest = 0; } k.legitimacy = 80; k.gold = Math.max(k.gold, 100); };
  set(); const peace = goldenTests(k).every(([, ok]) => ok);
  if (!peace) { ok(true, "golden age skipped: the realm is at war"); return; }
  k.golden = { n: 10, until: 0 }; k.legitimacy = 10; monthlyGolden();
  ok(k.golden.n === 0, "a month of misrule resets the count toward a golden age");
  k.golden = { n: 35, until: 0 }; set(); monthlyGolden();
  ok(inGoldenAge(k) && (k.mods || []).some((m) => m.why === "A golden age"), "three good years bring a golden age");
}
function decreeTest() {
  // a decree takes its price, does its work, and can't be cried again within the year
  const k = G.s.kingdoms.find((x) => x.id === G.s.player.kid);
  const town = G.s.settlements.find((st) => st.owner === k.id && st.occ == null);
  if (!town) return;
  k.gold += 3000; k.authority = 80; k.legitimacy = 80;
  const g0 = k.gold;
  ok(proclaim(k, "jubilee") == null && k.gold < g0 && (k.mods || []).some((m) => m.why === "The jubilee"), "a jubilee costs gold and gladdens the realm");
  ok(decreeError(k, "jubilee") != null, "the same decree waits a year");
  town.manpower = 0; const a0 = k.authority;
  ok(proclaim(k, "ban") == null && town.manpower > 0 && k.authority < a0, "calling the ban refills the levies for authority");
  town.unrest = 50; proclaim(k, "hue");
  ok(town.unrest <= 25, "the hue and cry puts down unrest");
  const mine = G.s.settlements.filter((st) => st.owner === k.id && st.occ == null);
  if (mine.length > 1) {
    for (const st of mine) { st.foodNeed = st.foodNeed || 5; st.stock.food = st.foodNeed * 200; }
    ok(decreeError(k, "dole") != null, "the granaries stay shut while nobody is hungry");
    mine[0].stock.food = 0; mine[0].starving = true;
    ok(proclaim(k, "dole") == null && mine[0].stock.food >= mine[0].foodNeed * 30 - 1e-6 && !mine[0].starving, "opening the granaries feeds a hungry town from the full ones");
  }
  const gc = k.gold; proclaim(k, "clip");
  ok(k.gold > gc && (k.mods || []).some((m) => m.key === "trade" && m.v < 0), "clipped coin fills the treasury and hurts trade");
}
function promotionTest() {
  // a big, rich, content village becomes a city, keeping its plan and every building in place
  const v = G.s.settlements.find((st) => st.type !== "city" && st.occ == null && !st.siege);
  if (!v) return;
  ok(cityError(v) != null, "a small town is not yet ready to be a city");
  Object.assign(v, { pop: 2600, prosperity: 70, happy: 70 }); v.stock.food = 5000; K0(v.owner).lastRaised = -1e9;
  for (const t of ["market", "church"]) if (!v.b.some((b) => b.t === t)) { const sp = autoSpot(v, t); if (sp) v.b.push({ t, x: sp.x, y: sp.y, lvl: 1, prog: 0 }); }
  const size0 = grid(v).size, spots = v.b.map((b) => b.t + b.x + "," + b.y).join("|"), was = v.type;
  monthlyPromotions();
  ok(v.type === "city" && grid(v).size === size0 && v.b.filter((b) => b.t !== "walls").map((b) => b.t + b.x + "," + b.y).join("|") === spots.split("|").filter((x) => !x.startsWith("walls")).join("|"), `a ${was} grown large is raised to a city, its plan unchanged`);
}
function charterTest(startType) {
  // a town charter costs gold, changes the town and can't be swapped straight back
  const ck = G.s.kingdoms.find((k) => k.id === G.s.player.kid);
  const town = G.s.settlements.find((st) => st.owner === ck.id && st.occ == null && st.charter !== "market" && !st.siege);
  if (town) {
    town.charterDay = -1e6; ck.gold += 2000;
    monthlySettlements(); const before = town.income.trade, g0 = ck.gold;
    const e = sealCharter(ck.id, town, "market");
    monthlySettlements();
    ok(!e && town.charter === "market" && ck.gold <= g0 - charterCost(town, "market") + 2000, `${startType}: market charter sealed (${e || "ok"})`);
    ok(town.income.trade > before * 1.1 || before === 0, `${startType}: market charter raises trade (${before.toFixed(1)} -> ${town.income.trade.toFixed(1)})`);
    ok(!!charterError(ck.id, town, "granary"), `${startType}: charters wait a year`);
  }
}
// a ruler who dies without an heir is followed, once, by a kinsman of a cadet branch
{
  newGame({ seed: 404, layout: "continents", startType: "free", ruler: { name: "Test", focus: "warrior" } });
  const k = G.s.kingdoms.find((x) => x.id === G.s.player.kid), r0 = G.s.chars[k.ruler];
  for (const c of G.s.chars) if (c && c.alive && c.id !== r0.id && heirsOf(k.id).some((h) => h.id === c.id)) c.alive = false;
  const noHeirs = !heirsOf(k.id).length;
  dieChar(r0, "of a fever"); processDeaths();
  ok(!noHeirs || (!G.s.gameOver && k.ruler !== r0.id && k.cousinCalled), `a kinsman takes an heirless throne (${G.s.gameOver ? "game over" : G.s.chars[k.ruler].name})`);
}
run("free", 101, 6);
run("vassal", 202, 4);
run("pretender", 303, 3);
{ newGame({ seed: 606, layout: "continents", startType: "free", ruler: { name: "Test", focus: "warrior" } }); storyTest(); }
for (const seed of [404, 505]) { newGame({ seed, layout: "continents", startType: "free", ruler: { name: "Test", focus: "warrior" } }); warCommandTest("war" + seed); }
console.log(fails ? `${fails} failures` : "All simulation tests passed");
process.exit(fails ? 1 : 0);
