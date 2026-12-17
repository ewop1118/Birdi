/* Sovereign · sim/quests.js
   Quests and missions: offered on tavern boards, by villagers, by travellers met on the road.
   Clear an outlaw camp, kill a beast, deliver goods to a town in need, escort a caravan, find a
   lost place, carry a letter to a foreign court. Each has a target on the map, a deadline, and a
   reward paid in gold, renown, legitimacy or a realm's good opinion. */
import { G, K, ST, PK, PC, ctrl, notify, chron, emit, on, kname, cname, atWar, hostile } from "./state.js";
import { dist } from "../core/util.js";
import { RES_INFO } from "../data/defs.js";
import { remK } from "./diplomacy.js";
import { newId } from "./newgame.js";
import { poi, bandOf, POI_TYPES } from "./poi.js";
import { spawnCaravan, CV } from "./caravans.js";
import { armyNear, gold, renown, legit, realmHas, takeGoods, compass, leagues, myArmies, happyNear } from "./adventure.js";
import { isExplored, revealRegion } from "./explore.js";

export const MAX_QUESTS = 6;
export const activeQuests = () => (G.s.quests || []).filter((q) => q.status === "active");
export const Q = (id) => (G.s.quests || []).find((q) => q.id === id);

/* Where a quest points on the map right now. */
export function questTarget(q) {
  if (q.type === "escort") { const c = CV(q.cid); return c ? { x: c.x, y: c.y, label: "the caravan" } : null; }
  if (q.poi != null) { const p = poi(q.poi); if (p) return { x: p.x, y: p.y, poi: p.id, label: p.name, area: !p.found || p.hidden ? 5 : 0 }; }
  if (q.sid != null) { const st = ST(q.sid); return { x: st.x + 0.5, y: st.y + 0.5, sid: st.id, label: st.name }; }
  return null;
}
export function questStep(q) {
  const t = questTarget(q);
  switch (q.type) {
    case "bandits": return `Destroy the outlaws of ${t ? t.label : "the camp"}`;
    case "beast": return `Kill the beast at ${t ? t.label : "its lair"}`;
    case "deliver": return `Bring ${q.n} ${RES_INFO[q.res].name.toLowerCase()} to ${ST(q.sid).name}${realmHas(q.res, q.n) ? "" : " (you have too little)"}`;
    case "escort": return t ? `Stay close to ${q.master}'s caravan until it reaches ${ST(q.to).name} (${Math.round((q.near || 0) / Math.max(1, q.days || 1) * 100)}% escorted)` : "Caravan gone";
    case "explore": return `Find ${t ? t.label : "the lost place"}, somewhere ${q.hint || "near the mark"}`;
    case "letter": return `Carry the letter to ${ST(q.sid).name}, seat of ${kname(q.kid)}`;
  }
  return q.title;
}

/* ---------------- making quests ---------------- */
/* origin: {x, y, name, sid?} ; returns a quest object (not yet accepted) or null */
export function makeQuest(origin, prefer = null) {
  const s = G.s, rng = G.rng;
  const pois = s.pois || [];
  const near = (list, r) => list.filter((p) => dist(p.x, p.y, origin.x, origin.y) < r).sort((a, b) => dist(a.x, a.y, origin.x, origin.y) - dist(b.x, b.y, origin.x, origin.y));
  const taken = new Set(activeQuests().map((q) => (q.poi != null ? "p" + q.poi : q.sid != null ? "s" + q.sid + q.type : "")));
  const opts = [];
  const bands = near(pois.filter((p) => p.type === "bandits" && bandOf(p) && !taken.has("p" + p.id)), 36);
  if (bands.length) opts.push(["bandits", 3]);
  const dens = near(pois.filter((p) => p.type === "den" && !p.cleared && !taken.has("p" + p.id)), 36);
  if (dens.length) opts.push(["beast", 2]);
  const towns = s.settlements.filter((st) => st.id !== origin.sid && dist(st.x, st.y, origin.x, origin.y) < 34 && !hostile(s.player.kid, ctrl(st)) && !taken.has("s" + st.id + "deliver"));
  if (towns.length) opts.push(["deliver", 3]);
  if (towns.filter((t) => t.type !== "castle").length) opts.push(["escort", 2]);
  const lost = near(pois.filter((p) => (!p.found || p.hidden) && !taken.has("p" + p.id)), 40);
  if (lost.length) opts.push(["explore", 2]);
  const courts = s.kingdoms.filter((k) => k.alive && !k.pirate && k.id !== s.player.kid && k.capital != null && !atWar(k.id, s.player.kid) && dist(ST(k.capital).x, ST(k.capital).y, origin.x, origin.y) < 70 && !taken.has("s" + k.capital + "letter"));
  if (courts.length) opts.push(["letter", 1]);
  if (!opts.length) return null;
  const type = prefer && opts.some((o) => o[0] === prefer) ? prefer : rng.weighted(opts, (o) => o[1])[0];
  const q = { id: newId(), type, from: origin.name, fromSid: origin.sid ?? null, status: "offer", start: s.day };
  const days = (d) => Math.round(d / 1.2 + 25);
  switch (type) {
    case "bandits": {
      const p = bands[0];
      q.poi = p.id; q.title = `The Outlaws of ${p.name.replace(/'s.*/, "")}`;
      q.desc = `"Outlaws from ${p.name} have been robbing every cart on the road. Kill them or drive them off, and the reward is yours."`;
      q.reward = { gold: 160 + Math.round((p.str || 120) * 0.8), renown: 12 };
      q.deadline = s.day + days(dist(p.x, p.y, origin.x, origin.y)) + 60;
      break;
    }
    case "beast": {
      const p = dens[0];
      q.poi = p.id; q.title = "The Beast in the Woods";
      q.desc = `"Something lairs at ${p.name}. Three shepherds dead since the spring. Nobody will go near the place."`;
      q.reward = { gold: 120, renown: 15 };
      q.deadline = s.day + days(dist(p.x, p.y, origin.x, origin.y)) + 60;
      break;
    }
    case "deliver": {
      const st = rng.pick(towns);
      const res = rng.pick(["food", "food", "wood", "tools", "weapons", "livestock", "stone"]);
      q.sid = st.id; q.res = res; q.n = res === "food" ? rng.int(120, 300) : rng.int(25, 70);
      q.title = res === "food" ? `Bread for ${st.name}` : `Supplies for ${st.name}`;
      q.desc = res === "food" ? `"The granaries of ${st.name} are nearly empty and winter is coming. Bring grain and they will pay well."` : `"${st.name} needs ${RES_INFO[res].name.toLowerCase()} for repairs and will pay more than the market."`;
      q.reward = { gold: Math.round(q.n * RES_INFO[res].base * 1.7), renown: 5, rel: ctrl(st) !== s.player.kid ? { kid: ctrl(st), v: 12 } : null, happy: ctrl(st) === s.player.kid ? st.id : null };
      q.deadline = s.day + days(dist(st.x, st.y, origin.x, origin.y)) + 45;
      break;
    }
    case "escort": {
      const dests = towns.filter((t) => t.type !== "castle").sort(() => rng.next() - 0.5);
      const fromSt = origin.sid != null ? ST(origin.sid) : s.settlements.slice().sort((a, b) => dist(a.x, a.y, origin.x, origin.y) - dist(b.x, b.y, origin.x, origin.y))[0];
      const to = dests.find((t) => t.id !== fromSt.id);
      if (!to) return null;
      q.fromTown = fromSt.id; q.to = to.id; q.master = rng.pick(["Master Ugo", "Dame Isolde", "Old Barnabas", "Jakob the Fleming", "Mistress Hild", "Signor Pazzi"]);
      q.title = `Escort to ${to.name}`;
      q.desc = `"${q.master} is taking a train of wagons from ${fromSt.name} to ${to.name} and fears the outlaws. Ride with them, and be paid at the end."`;
      q.reward = { gold: 140 + Math.round(dist(to.x, to.y, fromSt.x, fromSt.y) * 6), renown: 6 };
      q.deadline = s.day + 120;
      break;
    }
    case "explore": {
      const p = lost[0];
      q.poi = p.id; q.title = `The Lost ${POI_TYPES[p.type].name.replace(/^(Old |Hidden |Abandoned |Ancient |Ruined )/, "")}`;
      q.hint = `${leagues(dist(p.x, p.y, origin.x, origin.y))} leagues ${compass(origin.x, origin.y, p.x, p.y)} of ${origin.name}`;
      q.desc = `"There's a place the old folk talk about, ${q.hint}. Nobody's been there in years. Find it and tell me what you see."`;
      q.reward = { gold: 90, renown: 10 };
      q.deadline = s.day + days(dist(p.x, p.y, origin.x, origin.y)) + 80;
      break;
    }
    case "letter": {
      const k = rng.pick(courts);
      q.sid = k.capital; q.kid = k.id; q.title = `A Letter for ${k.name}`;
      q.desc = `"Carry this sealed letter to the court of ${kname(k.id)} at ${ST(k.capital).name}. Deliver it into the ruler's own hands."`;
      q.reward = { gold: 80, renown: 4, rel: { kid: k.id, v: 15 } };
      q.deadline = s.day + days(dist(ST(k.capital).x, ST(k.capital).y, origin.x, origin.y)) + 60;
      break;
    }
  }
  return q;
}
export function acceptQuest(q) {
  const s = G.s;
  if (activeQuests().length >= MAX_QUESTS) return `You already have ${MAX_QUESTS} quests. Finish or abandon one first.`;
  q.status = "active"; q.start = s.day;
  if (q.type === "escort") {
    const c = spawnCaravan("caravan", ST(q.fromTown), ST(q.to));
    if (!c) return "There is no road for that caravan";
    c.escort = q.id; c.master = q.master; c.wait = 2; c.speed = 1.1; q.cid = c.id; q.days = 0; q.near = 0;
    q.deadline = s.day + Math.round(c.path.length / 0.8) + 40;
  }
  if (q.type === "explore") { const p = poi(q.poi); if (p) revealRegion(p.x + G.rng.range(-3, 3), p.y + G.rng.range(-3, 3), 2); }
  s.quests.push(q);
  emit("quest", { kind: "accepted", q: q.id });
  notify(`New quest: ${q.title}.`, "quest", focusOf(q));
  return null;
}
export function abandonQuest(q) { finish(q, "failed", "Abandoned."); }
export function focusOf(q) { const t = questTarget(q); return t ? (t.sid != null ? { sid: t.sid } : t.poi != null ? { poi: t.poi } : { x: t.x, y: t.y }) : null; }

function finish(q, status, why) {
  const s = G.s;
  q.status = status; q.end = s.day; q.result = why;
  s.quests = s.quests.filter((x) => x !== q);
  s.questLog.unshift(q);
  if (s.questLog.length > 60) s.questLog.length = 60;
  if (status === "done") {
    const r = q.reward || {};
    if (r.gold) gold(r.gold, "Rewards");
    if (r.renown) renown(r.renown);
    if (r.legit) legit(r.legit);
    if (r.rel && K(r.rel.kid)?.alive) remK(r.rel.kid, s.player.kid, r.rel.v, "Did us a service", 48);
    if (r.happy != null) { const st = ST(r.happy); happyNear(st.x, st.y, 6, 360, "The ruler helped us", 3); }
    s.stats.quests = (s.stats.quests || 0) + 1;
    notify(`Quest complete: ${q.title}. ${why} Reward: ${rewardText(r)}.`, "good", focusOf(q));
    chron(`Quest complete: ${q.title}. ${why}`, "quest", [s.player.kid]);
  } else {
    notify(`Quest failed: ${q.title}. ${why}`, "bad");
    chron(`Quest failed: ${q.title}. ${why}`, "quest", [s.player.kid]);
  }
  emit("quest", { kind: status, q: q.id });
}
export function rewardText(r) {
  return [r.gold ? `${r.gold} gold` : "", r.renown ? `+${r.renown} renown` : "", r.legit ? `+${r.legit} legitimacy` : "", r.rel ? `+${r.rel.v} relations with ${kname(r.rel.kid)}` : "", r.happy != null ? "a grateful town" : ""].filter(Boolean).join(", ") || "thanks";
}
/* Hand over goods / a letter when an army is at the place. Returns an error or null. */
export function questHandIn(q) {
  const t = questTarget(q);
  if (!t) return "No target";
  if (!armyNear(t.x, t.y, 2.8)) return "One of your armies must be there";
  if (q.type === "deliver") {
    if (!realmHas(q.res, q.n)) return `You need ${q.n} ${RES_INFO[q.res].name.toLowerCase()} in your towns`;
    takeGoods(q.res, q.n);
    const st = ST(q.sid); st.stock[q.res] = (st.stock[q.res] || 0) + q.n;
    finish(q, "done", `${st.name} receives the goods with thanks.`);
    return null;
  }
  if (q.type === "letter") { finish(q, "done", `The letter is delivered to ${cname(K(q.kid).ruler)}.`); return null; }
  return "Nothing to hand in here";
}
export const canHandIn = (q) => (q.type === "deliver" || q.type === "letter") && !!questTarget(q) && !!armyNear(questTarget(q).x, questTarget(q).y, 2.8);

/* ---------------- daily progress ---------------- */
export function dailyQuests() {
  const s = G.s;
  if (!s.quests) return;
  for (const q of s.quests.slice()) {
    if (q.status !== "active") continue;
    if (s.day > q.deadline) { finish(q, "failed", "You ran out of time."); continue; }
    const p = q.poi != null ? poi(q.poi) : null;
    if (q.type === "bandits" && p && (p.cleared || !bandOf(p))) finish(q, "done", "The outlaws are no more.");
    else if (q.type === "beast" && p && p.cleared) finish(q, "done", "The beast is dead.");
    else if (q.type === "explore" && p) {
      if (armyNear(p.x, p.y, 2)) { p.hidden = false; p.found = true; revealRegion(p.x, p.y, 4); finish(q, "done", `You found ${p.name}.`); }
    } else if (q.type === "escort") {
      const c = CV(q.cid);
      if (!c) continue; // arrival or loss is reported by the caravan events below
      q.days = (q.days || 0) + 1;
      if (myArmies().some((a) => dist(a.x, a.y, c.x, c.y) < 3.5)) q.near = (q.near || 0) + 1;
    } else if (q.type === "letter" && K(q.kid) && !K(q.kid).alive) finish(q, "failed", "That court is no more.");
    else if (q.type === "letter" && atWar(q.kid, s.player.kid)) finish(q, "failed", "War has broken out; the letter is worthless now.");
  }
}
on((what, d) => {
  if (!G.s || !G.s.quests || what !== "quest" || !d) return;
  if (d.kind === "caravanArrived" && d.escort != null) {
    const q = Q(d.escort);
    if (q && q.status === "active") {
      if ((q.near || 0) >= Math.max(2, (q.days || 1) * 0.5)) finish(q, "done", `${q.master}'s wagons roll safely into ${ST(q.to).name}.`);
      else finish(q, "failed", `The caravan reached ${ST(q.to).name}, but you were hardly ever with it. ${q.master} refuses to pay.`);
    }
  }
  if (d.kind === "caravanLost" && d.escort != null) { const q = Q(d.escort); if (q && q.status === "active") finish(q, "failed", "The caravan was lost."); }
});

/* Tavern quest boards: a few offers per town, renewed every month. */
export function boardFor(st) {
  const s = G.s;
  s.boards = s.boards || {};
  let b = s.boards[st.id];
  if (!b || s.day - b.day > 30) {
    b = { day: s.day, offers: [] };
    const used = new Set();
    for (let i = 0; i < 3; i++) {
      const q = makeQuest({ x: st.x + 0.5, y: st.y + 0.5, name: st.name, sid: st.id });
      if (q && !used.has(q.type + (q.poi ?? q.sid))) { used.add(q.type + (q.poi ?? q.sid)); b.offers.push(q); }
    }
    s.boards[st.id] = b;
  }
  b.offers = b.offers.filter((q) => q.status === "offer");
  return b.offers;
}
export { isExplored };
