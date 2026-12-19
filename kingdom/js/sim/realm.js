/* Sovereign · sim/realm.js
   Ruling a realm: laws, taxes, the council, governors, granting and revoking land, the demesne
   limit, authority and legitimacy, noble factions and their ultimatums, civil wars, peasant
   revolts, succession (with disputes) and titles: from count to duke, king and emperor. */
import { eulogy } from "./bynames.js";
import { LAWS, COUNCIL, BUILDINGS } from "../data/defs.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, ctrl, isPlayer, chron, notify, cname, kname, ownedBy, ageOf, rulerTitle, living, emit } from "./state.js";
import { skill, opinion, remember, heirs, courtiers, makeChar, die } from "./chars.js";
import { councilSkill, addMod, income, expense, garrisonSize } from "./economy.js";
import { bcount, has } from "./city.js";
import { declareWar, kill, remK, makePeace, strength, relation } from "./diplomacy.js";
import { makeArmy, blankKingdom, autoCouncil, randomArms, newId } from "./newgame.js";
import { armySize, power } from "./military.js";

/* ---------------- Laws ---------------- */
export function lawChangeError(k, cat, opt) {
  if (k.laws[cat] === opt) return "Already in force";
  const o = LAWS[cat].opts[opt];
  if (o.minAuthority && k.authority < o.minAuthority) return `Needs ${o.minAuthority} authority`;
  if (k.lawCooldown && k.lawCooldown[cat] > G.s.day) return `Changed recently: wait until ${Math.ceil((k.lawCooldown[cat] - G.s.day) / 30)} more months`;
  if (cat === "succession" && k.minor) return "Only a crowned ruler can change the succession";
  if (k.authority < 20) return "Needs 20 authority to pass a law";
  return null;
}
export function changeLaw(k, cat, opt) {
  const e = lawChangeError(k, cat, opt);
  if (e) return e;
  k.laws[cat] = opt;
  k.authority = Math.max(0, k.authority - 15);
  (k.lawCooldown = k.lawCooldown || {})[cat] = G.s.day + 360;
  // lords react to laws that touch their power
  const nobles = courtiers(k.id).filter((c) => c.id !== k.ruler);
  if (cat === "authority") for (const n of nobles) remember(n.id, k.ruler, opt === "high" ? -25 : opt === "low" ? 15 : 0, "Changed crown authority", 60);
  if (cat === "succession") for (const n of nobles) remember(n.id, k.ruler, opt === "elective" ? 10 : -8, "Changed the succession", 60);
  if (cat === "serfdom" && opt === "free") for (const n of nobles) remember(n.id, k.ruler, -10, "Freed the serfs", 36);
  chron(`${k.name} enacts a new law: ${LAWS[cat].name}: ${LAWS[cat].opts[opt].name}.`, "realm", [k.id]);
  emit("realm");
  return null;
}
export function setTax(k, rate) { k.taxRate = clamp(rate, 0, 0.35); emit("realm"); }

/* ---------------- Council and offices ---------------- */
export function councilSeats(k) {
  const all = Object.keys(COUNCIL);
  if (k.rank === "count") return all.slice(0, 3);
  if (k.rank === "duke") return all.slice(0, 5);
  return all;
}
export function appoint(k, seat, cid) {
  for (const s2 in k.council) if (k.council[s2] === cid) k.council[s2] = null;
  const prev = k.council[seat];
  k.council[seat] = cid;
  if (prev != null && prev !== cid) remember(prev, k.ruler, -15, "Dismissed from the council", 24);
  if (cid != null) remember(cid, k.ruler, 10, "Appointed to the council", 24);
  emit("realm");
}
export function setGovernor(st, cid) { st.governor = cid; if (cid != null) remember(cid, K(st.owner).ruler, 5, "Made governor", 12); emit("realm"); }
export function grantLand(k, st, cid) {
  if (st.owner !== k.id) return "Not yours";
  if (k.capital === st.id) return "You can't give away your capital";
  const c = CH(cid);
  if (!c || c.kingdom !== k.id) return "Not one of your courtiers";
  st.holder = cid;
  remember(cid, k.ruler, 35, "Granted me land", 120);
  for (const n of courtiers(k.id)) if (n.id !== cid && n.id !== k.ruler && n.traits.includes("ambitious")) remember(n.id, k.ruler, -5, "Favoured a rival", 24);
  chron(`${cname(k.ruler)} grants ${st.name} to ${cname(cid)}.`, "realm", [k.id]);
  emit("realm");
  return null;
}
export function revokeLand(k, st) {
  const c = CH(st.holder);
  if (!c) return "Nobody holds it";
  st.holder = null;
  remember(c.id, k.ruler, -60, "Took my lands", 180);
  for (const n of courtiers(k.id)) if (n.id !== c.id && n.id !== k.ruler) remember(n.id, k.ruler, -8, "Tyrannical revocation", 36);
  k.legitimacy = Math.max(0, k.legitimacy - 6);
  chron(`${cname(k.ruler)} strips ${cname(c.id)} of ${st.name}.`, "realm", [k.id]);
  emit("realm");
  return null;
}
export function demesneLimit(k) { return 3 + Math.floor(skill(CH(k.ruler), "ste") / 4) + (k.rank === "king" ? 1 : k.rank === "emperor" ? 2 : 0) + councilSkill(k, "steward") / 10; }
export const demesne = (k) => G.s.settlements.filter((st) => st.owner === k.id && st.holder == null);
export function vassalLords(k) {
  const ids = new Set(G.s.settlements.filter((st) => st.owner === k.id && st.holder != null).map((st) => st.holder));
  return [...ids].map(CH).filter((c) => c && c.alive);
}

/* ---------------- Ranks ---------------- */
export function proclaimError(k) {
  if (k.rank === "king" || k.rank === "emperor") return "You are already crowned";
  if (k.overlord != null) return "A vassal can't take a crown (win your independence first)";
  const n = ownedBy(k.id).length, city = ownedBy(k.id).some((st) => st.type === "city");
  if (n < 3) return `Hold at least 3 settlements (you hold ${n})`;
  if (!city && n < 5) return "Hold a city, or 5 settlements";
  if ((CH(k.ruler).renown || 0) < 150) return `Needs 150 renown (you have ${Math.round(CH(k.ruler).renown || 0)})`;
  if (k.gold < 1000) return "The coronation costs 1,000 gold";
  return null;
}
export function proclaimKingdom(k, name, arms, color, color2, capitalSid) {
  const e = proclaimError(k);
  if (e) return e;
  expense(k, "Coronation", 1000);
  k.rank = "king"; k.minor = false;
  if (name) k.name = name;
  if (arms) k.arms = arms;
  if (color) k.color = color;
  if (color2) k.color2 = color2;
  if (capitalSid != null && ST(capitalSid).owner === k.id) k.capital = capitalSid;
  k.legitimacy = Math.min(100, k.legitimacy + 15); k.authority = Math.min(100, k.authority + 10);
  CH(k.ruler).renown += 100;
  k.crowned = G.s.day;
  chron(`${cname(k.ruler)} is crowned ${rulerTitle(k.id)} of ${k.name}! A new kingdom is born.`, "world", [k.id]);
  for (const o of living()) if (o.id !== k.id && !o.pirate) remK(o.id, k.id, -5, "Upstart crown", 36);
  emit("realm"); emit("borders");
  return null;
}
export function empireError(k) {
  if (k.rank !== "king") return "Only a king can found an empire";
  if (ownedBy(k.id).length < 18) return `Hold 18 settlements (you hold ${ownedBy(k.id).length})`;
  if (k.gold < 5000) return "Needs 5,000 gold";
  return null;
}
export function proclaimEmpire(k, name) {
  const e = empireError(k);
  if (e) return e;
  expense(k, "Coronation", 5000);
  k.rank = "emperor";
  if (name) k.name = name;
  chron(`${cname(k.ruler)} proclaims the ${k.name}. An emperor rules!`, "world", [k.id]);
  emit("realm");
  return null;
}
function updateRanks() {
  for (const k of G.s.kingdoms) {
    if (!k.alive || k.pirate || k.isPlayer) continue;
    const n = ownedBy(k.id).length;
    if (k.rank === "count" && n >= 3) { k.rank = "duke"; if (k.minor && /^County|^Free City/.test(k.name)) k.name = "Duchy of " + k.region; }
    if (k.minor && n >= 7 && k.rebel == null && k.overlord == null && G.rng.chance(0.1)) {
      k.minor = false; k.rank = "king"; k.name = "Kingdom of " + k.region;
      chron(`The ${k.region} lords crown ${cname(k.ruler)} as their king.`, "world", [k.id]);
    }
  }
}

/* ---------------- Monthly ---------------- */
export function monthlyRealm() {
  const s = G.s, rng = G.rng;
  for (const k of s.kingdoms) {
    if (!k.alive || k.pirate) continue;
    if (k.mods) { for (const m of k.mods) m.left -= 30; k.mods = k.mods.filter((m) => m.left > 0 && m.why !== "Over the demesne limit"); }
    // demesne limit
    const over = demesne(k).length - Math.floor(demesneLimit(k));
    if (over > 0) addMod(k, "tax", -0.12 * over, 31, "Over the demesne limit");
    // authority and legitimacy
    let piety = 0;
    for (const st of ownedBy(k.id)) piety += bcount(st, "church") * BUILDINGS.church.piety + bcount(st, "cathedral") * BUILDINGS.cathedral.piety;
    const lawP = LAWS.faith.opts[k.laws.faith].piety || 0;
    const capAuth = 60 + (k.palaceBonus ? 20 : 0) + (k.rank === "king" ? 10 : k.rank === "emperor" ? 20 : 0);
    k.authority = clamp(k.authority + (capAuth - k.authority) * 0.05 + skill(CH(k.ruler), "int") * 0.02, 0, 100);
    k.legitimacy = clamp(k.legitimacy + 0.3 + piety * 0.5 + lawP * 2 + councilSkill(k, "chaplain") * 0.03 - (k.gold < 0 ? 1 : 0), 0, 100);
    // a council member's tasks
    if (k.council.chancellor != null) for (const o of living()) if (o.id !== k.id && rng.chance(0.08)) remK(o.id, k.id, 2 + councilSkill(k, "chancellor") * 0.2, "Chancellor's diplomacy", 12);
    if (!k.isPlayer) autoCouncil(k);
    factions(k);
  }
  updateRanks();
  // ruler deaths are processed daily (see sim.js)
}

/* Nobles who dislike their ruler band together. */
export function factions(k) {
  const lords = vassalLords(k).filter((c) => c.id !== k.ruler);
  const disc = lords.filter((c) => opinion(c.id, k.ruler) < -15 && (c.traits.includes("ambitious") || opinion(c.id, k.ruler) < -35));
  k.faction = null;
  if (!disc.length) return;
  const lands = G.s.settlements.filter((st) => st.owner === k.id && disc.some((c) => c.id === st.holder));
  const fpow = lands.reduce((a, st) => a + power(st.garrison) + st.manpower * 6, 0);
  const rpow = strength(k.id) - fpow * 0.5;
  const leader = disc.sort((a, b) => opinion(a.id, k.ruler) - opinion(b.id, k.ruler))[0];
  const demand = leader.traits.includes("ambitious") && lands.length >= 2 ? "independence" : "authority";
  k.faction = { members: disc.map((c) => c.id), leader: leader.id, power: fpow, ratio: fpow / Math.max(1, rpow), demand, lands: lands.map((st) => st.id) };
  const discontent = disc.reduce((a, c) => a + opinion(c.id, k.ruler), 0) / disc.length;
  if (k.faction.ratio > 0.55 && discontent < -25 && G.rng.chance(0.25)) {
    if (k.isPlayer) G.s.events.forced = { id: "faction_ultimatum", ctx: { kid: k.id } };
    else if (demand === "authority" && k.laws.authority !== "low") { k.laws.authority = k.laws.authority === "high" ? "medium" : "low"; chron(`The lords of ${k.name} force their ruler to reduce crown authority.`, "realm", [k.id]); for (const c of disc) remember(c.id, k.ruler, 25, "Gave in to our demands", 36); }
    else civilWar(k, lands, leader);
  }
}
/* Lords take their lands and rise. */
export function civilWar(k, lands, leader, goalType = "independence") {
  const s = G.s, rng = G.rng;
  if (!lands.length) return null;
  const id = s.kingdoms.length;
  const capital = lands.slice().sort((a, b) => b.pop - a.pop)[0];
  const rk = blankKingdom(id, {
    name: `${capital.name} Rebellion`, region: capital.name, culture: k.culture, minor: true, rank: lands.length >= 3 ? "duke" : "count", capital: capital.id,
    color: "#7a1f1f", color2: "#e8d8a0", arms: randomArms(rng), gold: 300 + lands.length * 150, rebel: k.id, ai: { agg: 0.9, greed: 0.5, honor: 0.3, naval: 0.3, build: 0.2 },
  });
  s.kingdoms.push(rk);
  rk.ruler = leader.id; leader.kingdom = id; leader.role = "ruler"; rk.dynasty = leader.dynasty;
  for (const st of lands) { if (st.holder != null && CH(st.holder)) CH(st.holder).kingdom = id; st.owner = id; st.holder = null; st.occ = null; }
  for (const c of s.chars) if (c.alive && k.faction && k.faction.members.includes(c.id)) c.kingdom = id;
  // rebels raise their levies at once
  const units = { levy: { n: 150 + lands.length * 120, xp: 0.1 }, militia: { n: 80 + lands.length * 50, xp: 0.1 }, menat: { n: 40 + lands.length * 30, xp: 0.3 }, sergeant: { n: 20 + lands.length * 10, xp: 0.3 } };
  makeArmy(id, capital.x + 0.5, capital.y + 0.5, units, leader.id, `${capital.name} rebel host`);
  autoCouncil(rk);
  declareWar(id, k.id, { type: goalType === "independence" ? "rebellion" : goalType }, true);
  chron(`Civil war! ${cname(leader.id)} leads the lords of ${lands.map((x) => x.name).join(", ")} in rebellion against ${cname(k.ruler)}.`, "war", [k.id, id]);
  if (k.isPlayer) notify(`${cname(leader.id)} has raised the banner of rebellion! Defeat the rebels or lose ${lands.length} settlements.`, "bad");
  emit("borders");
  return rk;
}
/* Peasants rise when unrest boils over. */
export function peasantRevolt(st) {
  const s = G.s, k = K(st.owner);
  if (k.pirate || st.siege) return;
  const id = s.kingdoms.length;
  const rk = blankKingdom(id, { name: `${st.name} Peasant Revolt`, region: st.name, culture: st.culture, minor: true, rank: "count", capital: null, color: "#5a4a2a", color2: "#d8c8a0", arms: { div: "plain", t1: "tenne", t2: "or", charge: "tree", tc: "or" }, gold: 50, rebel: k.id, landless: true, peasant: true, ai: { agg: 1, greed: 0, honor: 0, naval: 0, build: 0 } });
  s.kingdoms.push(rk);
  const leader = makeChar({ culture: st.culture, kingdom: id, role: "ruler", age: G.rng.int(25, 45), female: G.rng.chance(0.2), dynasty: "" });
  leader.name = G.rng.pick(["Wat", "Jack", "Piers", "Guillaume", "Jacques", "Ivo", "Bertrand", "Tomas", "Agnes", "Mag"]) + " " + G.rng.pick(["the Tyler", "Straw", "Cade", "the Smith", "Longbeard", "of the Fields", "Ironhand"]);
  rk.ruler = leader.id;
  const n = Math.round(st.pop * 0.12 + 80);
  const a = makeArmy(id, st.x + 0.5 + 1.2, st.y + 0.5, { levy: { n, xp: 0 }, militia: { n: Math.round(n * 0.3), xp: 0 } }, leader.id, "Peasant mob");
  a.task = { type: "siege", sid: st.id };
  s.siegeRequests.push([a.id, st.id]);
  s.wars.push({ id: newId(), attackers: [id], defenders: [k.id], goal: { type: "rebellion", kid: k.id, sid: st.id }, score: 0, start: s.day, name: `${st.name} Peasant Revolt` });
  st.unrest = 30;
  chron(`The peasants of ${st.name} rise in revolt against ${k.name}!`, "war", [k.id]);
  if (k.isPlayer) notify(`Revolt in ${st.name}! An angry mob of ${n} marches on the town. Crush it or lower taxes.`, "bad", { sid: st.id });
}

/* ---------------- Succession ---------------- */
export function processDeaths() {
  const s = G.s;
  const ids = s.pendingDeaths.splice(0);
  for (const id of ids) {
    for (const k of s.kingdoms) {
      if (!k.alive || k.ruler !== id) continue;
      succeed(k, CH(id));
    }
    // a dead lord's land passes to an heir in the realm, or back to the crown
    for (const st of s.settlements) {
      if (st.holder !== id) continue;
      const dead = CH(id);
      const heir = dead.children.map(CH).find((c) => c && c.alive && c.kingdom === st.owner && ageOf(c) >= 16);
      st.holder = heir ? heir.id : null;
    }
  }
}
function succeed(k, dead) {
  const s = G.s;
  // the line of rulers: who reigned, for how long, what they were called, and how it ended
  (k.line = k.line || []).push({ name: dead.name, dynasty: dead.dynasty, byname: dead.byname || null, from: dead.reignFrom ?? null, to: s.day, how: dead.deathCause || "", deeds: dead.deeds || null });
  if (k.line.length > 24) k.line.shift();
  const H = heirs(k.id);
  const heir = H[0];
  if (!heir) {
    // once in a reign's story the house is saved by a kinsman from a cadet branch: a lord of the
    // court with the old blood in him, who takes the name and the crown, but not its full respect
    if (k.isPlayer && !k.cousinCalled) {
      const lord = courtiers(k.id).filter((c) => c.alive && ageOf(c) >= 16).sort((a, b) => (b.renown || 0) + skill(b, "dip") + skill(b, "mar") - (a.renown || 0) - skill(a, "dip") - skill(a, "mar"))[0];
      if (lord) {
        k.cousinCalled = true;
        const was = cname(lord.id);
        lord.dynasty = dead.dynasty;
        k.ruler = lord.id; lord.role = "ruler"; lord.kingdom = k.id; lord.reignFrom = s.day;
        for (const seat in k.council) if (k.council[seat] === lord.id) k.council[seat] = null;
        for (const st of s.settlements) if (st.holder === lord.id && st.owner === k.id) st.holder = null;
        k.legitimacy = Math.min(k.legitimacy, 20); k.authority = Math.max(0, (k.authority || 0) - 15);
        for (const a of s.armies) if (a.commander === dead.id) a.commander = lord.id;
        chron(`${cname(dead.id)} dies ${dead.deathCause} with no child to follow. The council finds the old blood in ${was}, of a cadet branch, who takes the name of House ${dead.dynasty} and the throne of ${k.name}. Many whisper that the line is broken.`, "death", [k.id]);
        chron(eulogy(dead, dead.died ?? s.day), "annals", [k.id]);
        notify(`👑 ${cname(dead.id)} is dead without an heir. A kinsman, ${cname(lord.id)}, takes the throne: legitimacy has fallen to ${Math.round(k.legitimacy)}. Marry and have children: this will not happen twice.`, "bad");
        emit("succession");
        return;
      }
    }
    if (k.isPlayer) { s.gameOver = { reason: "dynasty", text: `${cname(dead.id)} died ${dead.deathCause}, leaving no heir. House ${dead.dynasty} is extinct, and ${k.name} passes to strangers.` }; emit("gameover"); return; }
    if (k.rebel != null || k.peasant) { kill(k.id, `With its leader dead, the ${k.name} collapses.`); for (const st of ownedBy(k.id)) { st.owner = k.rebel; } return; }
    // a lord of the realm takes the crown: a new dynasty
    const lord = courtiers(k.id).sort((a, b) => (b.renown || 0) + skill(b, "mar") - (a.renown || 0) - skill(a, "mar"))[0];
    if (lord) { k.ruler = lord.id; lord.role = "ruler"; k.dynasty = lord.dynasty; k.legitimacy = 30; chron(`${cname(dead.id)} dies ${dead.deathCause} without heirs. ${cname(lord.id)} takes the throne of ${k.name}.`, "world", [k.id]); }
    else kill(k.id, `${k.name} dissolves after the death of its last ruler.`);
    return;
  }
  k.ruler = heir.id; heir.role = "ruler"; heir.kingdom = k.id;
  k.designated = null;
  for (const seat in k.council) if (k.council[seat] === heir.id) k.council[seat] = null;
  for (const st of s.settlements) if (st.holder === heir.id && st.owner === k.id) st.holder = null;
  const minor = ageOf(heir) < 16;
  k.legitimacy = clamp(k.legitimacy * 0.6 + 25 - (minor ? 15 : 0), 0, 100);
  chron(`${cname(dead.id)} dies ${dead.deathCause}. ${cname(heir.id)}${minor ? ", still a child," : ""} succeeds as ${rulerTitle(k.id)} of ${k.name}.`, k.isPlayer ? "death" : "world", [k.id]);
  // armies the old ruler led need a new commander
  for (const a of s.armies) if (a.commander === dead.id) a.commander = heir.id && !minor ? heir.id : null;
  if (k.isPlayer) {
    chron(eulogy(dead, dead.died ?? s.day), "annals", [k.id]);
    s.events.forced = s.events.forced || { id: "succession", ctx: { kid: k.id, dead: dead.id, heir: heir.id } };
    emit("succession");
  }
  // disputes: a sibling with a better claim, an elective council, a child heir
  const rival = H.slice(1).find((c) => ageOf(c) >= 18 && (c.traits.includes("ambitious") || c.passedOver === k.id) && opinion(c.id, heir.id) < 0);
  if (rival && (minor || k.laws.succession === "elective" || G.rng.chance(0.3))) {
    k.claimant = rival.id;
    if (k.isPlayer) G.s.events.queue = (G.s.events.queue || []).concat([{ id: "succession_dispute", ctx: { kid: k.id, rival: rival.id } }]);
    else if (G.rng.chance(0.5)) {
      const lands = G.s.settlements.filter((st) => st.owner === k.id && st.holder != null && opinion(st.holder, heir.id) < opinion(st.holder, rival.id)).slice(0, 4);
      if (lands.length >= 1) { k.faction = { members: lands.map((x) => x.holder) }; const rk = civilWar(k, lands, rival, "throne"); if (rk) rk.name = `Supporters of ${rival.name}`; }
    }
  }
}

/* Rebel kingdoms with no land or army left fizzle out. */
export function cleanupRealms() {
  for (const k of G.s.kingdoms) {
    if (!k.alive || k.pirate) continue;
    const land = G.s.settlements.some((st) => st.owner === k.id || ctrl(st) === k.id);
    const army = G.s.armies.some((a) => a.kingdom === k.id && armySize(a) > 0);
    if (!land && !army) {
      if (k.isPlayer) { G.s.gameOver = { reason: "conquered", text: `${k.name} has fallen. With no land and no army, House ${CH(k.ruler)?.dynasty || ""} fades into exile.` }; emit("gameover"); continue; }
      kill(k.id, k.rebel != null ? `The ${k.name} has been crushed.` : `${k.name} is destroyed.`);
    } else if (!land && !k.landless && k.rebel == null) {
      k.landless = true;
    }
  }
}
export { COUNCIL, LAWS };
