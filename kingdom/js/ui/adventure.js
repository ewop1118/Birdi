/* Sovereign · ui/adventure.js
   The interface for exploring and for the ruler's own life: inspectors for sites and caravans,
   the "Things to do" tab of a town, the activity dialogs (tavern, market, smith, tournament,
   hunt, fishing, festival), quest offers, the quest tracker, the Journal panel, the search box,
   the "where am I" marker and the new player's guide. */
import { FEATS, reached } from "../sim/feats.js";
import { G, K, ST, CH, PK, PC, ctrl, hostile, kname, cname, shortDate, isPlayer } from "../sim/state.js";
import { RES, RES_INFO } from "../data/defs.js";
import { POI_TYPES, poi, poiActions, doPoiAction, bandOf } from "../sim/poi.js";
import { CV, caravanActions, doCaravanAction } from "../sim/caravans.js";
import { activeQuests, questStep, questTarget, acceptQuest, abandonQuest, boardFor, makeQuest, rewardText, focusOf, canHandIn, questHandIn, MAX_QUESTS } from "../sim/quests.js";
import { settlementActivities, tavernRumour, tavernRound, tavernDice, mercOffer, hireMercs, buyPrice, sellPrice, marketBuy, marketSell, marketTips, GEAR, gearCost, upgradeGear, FESTIVALS, holdFestival, audience, startTournament, TOURNEY_ROUNDS, tourneyRound, HUNTS, hunt, FISHING, fish, cooldown } from "../sim/activities.js";
import { rulerArmy, rulerPos, myArmies, armyNear, provinceOf, controllerAt, realmHas } from "../sim/adventure.js";
import { exploredShare, knownSettlement, isExplored } from "../sim/explore.js";
const isExploredAt = (q) => isExplored(Math.floor(q.x), Math.floor(q.y));
import { armySize, orderMove } from "../sim/military.js";
import { dist } from "../core/util.js";
import { h, btn, clear, num, section, tabs, toast, modal } from "./dom.js";
import { armsURL } from "./heraldry.js";

const hud = () => window.__sov.hud;

/* ---------------- travel ---------------- */
/* Send the ruler's army (or the nearest army) to a place. */
export function travelTo(target) {
  const a = rulerArmy() || myArmies().sort((x, y) => dist(x.x, x.y, target.x, target.y) - dist(y.x, y.y, target.x, target.y))[0];
  if (!a) { toast("You have no army in the field. Raise one from a town's garrison (Raise Army) to travel.", "bad"); return; }
  const e = orderMove(a, target.x, target.y, { type: "visit", label: target.label, poi: target.poi, sid: target.sid });
  if (e) { toast(e, "bad"); return; }
  const days = Math.max(1, Math.round((a.path.length * 0.9) / 2));
  toast(`${a.name} sets out for ${target.label} (about ${days} days).`, "good");
  hud().select({ type: "army", id: a.id });
  G.s.guide.travel = true;
}
const armyHint = (x, y) => { const a = armyNear(x, y); return a ? h("div.here", {}, `✔ ${a.name} is here`) : h("div.small.muted", {}, "None of your armies is here."); };

/* Element.append writes null as the text "null": skip empty children */
const put = (el, ...xs) => el.append(...xs.flat().filter((x) => x != null && x !== false));

/* ---------------- site inspector ---------------- */
export function poiView(box, p, close) {
  const T = POI_TYPES[p.type];
  const kid = p.kid != null ? p.kid : controllerAt(p.x, p.y);
  const land = provinceOf(p.x, p.y);
  box.append(h("div.ihead", {}, h("div.poi-ic", {}, T.icon), h("div", {},
    h("h2", {}, p.name), h("div.small", {}, `${T.name}${kid != null && K(kid) ? " · " + (p.type === "outpost" ? "held by " : "in the lands of ") + K(kid).name : ""}`))));
  const body = h("div.pbody");
  box.appendChild(body);
  const band = p.type === "bandits" ? bandOf(p) : null;
  put(body, h("p.small", {}, T.desc), band ? h("p", {}, `☠ About ${Math.round(armySize(band) / 10) * 10} outlaws. They raid ${land ? land.name : "the district"} every month.`) : null,
    p.type === "bandits" && !band ? h("p.good", {}, "✔ Cleared") : null,
    p.cleared && p.type === "den" ? h("p.good", {}, "✔ The beast is dead") : null,
    armyHint(p.x, p.y));
  const acts = poiActions(p);
  const list = h("div.acts");
  acts.forEach((o, i) => {
    const ok = o.ok();
    list.appendChild(h("button.act" + (ok === true ? "" : ".off"), { type: "button", disabled: ok !== true && !/army here/.test(ok), tip: ok === true ? o.tip : `${o.tip}<br><b>${ok}</b>`, onclick: () => {
      if (ok !== true) { travelTo({ x: p.x, y: p.y, label: p.name, poi: p.id }); return; }
      const r = doPoiAction(p, i);
      if (r.err) toast(r.err, "bad");
      else if (r.text) resultModal(p.name, T.icon, r.text);
      hud().refresh(); close();
    } }, h("b", {}, o.t), h("small", {}, ok === true ? o.tip : ok)));
  });
  body.appendChild(section("What you can do here", list));
  if (!armyNear(p.x, p.y)) body.appendChild(h("div.row", {}, btn("🧭 Travel here", () => travelTo({ x: p.x, y: p.y, label: p.name, poi: p.id }), { cls: "gold", tip: "Send your ruler's army (or your nearest army) here" })));
  const qs = activeQuests().filter((q) => q.poi === p.id);
  if (qs.length) body.appendChild(section("Quest", qs.map((q) => h("div.small", {}, "📜 " + q.title + ": " + questStep(q)))));
}
function resultModal(title, icon, text) {
  modal(h("div", { style: { textAlign: "center" } }, h("div.event-art", {}, icon), h("p.event-text", {}, text)), { title });
}

/* ---------------- caravan inspector ---------------- */
export function caravanTitle(c) {
  return c.kind === "peddler" ? `${c.master}, peddler` : c.kind === "procession" ? `The progress of ${c.master}` : c.kind === "envoy" ? `${c.master}, envoy` : `${c.master}'s caravan`;
}
export function caravanView(box, c, close) {
  const k = K(c.kid);
  box.append(h("div.ihead", {}, k ? h("img", { src: armsURL(k.arms, 46, 54) }) : h("div.poi-ic", {}, "🐂"), h("div", {},
    h("h2", {}, caravanTitle(c)),
    h("div.small", {}, `${{ peddler: "A travelling merchant", procession: "A progress", envoy: "An embassy" }[c.kind] || "Merchant caravan"} of ${k ? k.name : "unknown"} · bound for ${ST(c.to)?.name || "?"}`))));
  const body = h("div.pbody");
  box.appendChild(body);
  put(body, 
    c.kind === "procession" ? h("p", {}, `Heralds, knights and a wagon of gifts. When the progress reaches ${ST(c.to)?.name || "the town"} its people will be gladdened (+happiness, +prosperity) and the crown's standing will grow (+legitimacy).`) :
    c.kind === "envoy" ? h("p", {}, `An envoy with gifts for your court. When they are received, ${k ? k.name : "their realm"} will think better of you.`) :
    c.kind === "caravan" ? h("p", {}, `Carrying ${num(c.n)} ${RES_INFO[c.res].icon} ${RES_INFO[c.res].name.toLowerCase()} · ${c.guards} guards${c.escort != null ? " · under your escort" : ""}`) : h("p", {}, "Maps, rumours, fine gear and curiosities for sale."),
    c.state === "attacked" ? h("p.bad", {}, "🔥 Under attack by outlaws!") : null,
    armyHint(c.x, c.y));
  const list = h("div.acts");
  caravanActions(c).forEach((o, i) => {
    const ok = o.ok();
    list.appendChild(h("button.act" + (ok === true ? "" : ".off"), { type: "button", disabled: ok !== true, tip: o.tip, onclick: () => {
      const r = doCaravanAction(c, i);
      if (r.err) toast(r.err, "bad"); else if (r.text) resultModal("On the road", "🐂", r.text);
      hud().refresh(); close();
    } }, h("b", {}, o.t), h("small", {}, ok === true ? o.tip : ok)));
  });
  if (list.childNodes.length) body.appendChild(section("Dealings", list));
  if (!armyNear(c.x, c.y) && c.kind !== "procession" && c.kind !== "envoy") body.appendChild(h("div.row", {}, btn("🧭 Ride to meet them", () => travelTo({ x: c.x, y: c.y, label: c.master + "'s caravan" }), { cls: "gold" })));
}

/* ---------------- a town's "Things to do" ---------------- */
export function activitiesTab(st, rerender) {
  const el = h("div");
  const acts = settlementActivities(st);
  const p = rulerPos();
  const here = acts.length && acts[0].ok !== "Your ruler must be here";
  if (!here) {
    el.appendChild(h("div.notice", {}, h("p", {}, `${PC().name} is ${p ? (p.where === "court" ? "at court in " + ST(p.sid).name : "in the field") : "nowhere to be found"}. To visit ${st.name} in person, travel here.`),
      btn("🧭 Travel to " + st.name, () => travelTo({ x: st.x + 0.5, y: st.y + 0.5, label: st.name, sid: st.id }), { cls: "gold", disabled: hostile(G.s.player.kid, ctrl(st)) ? "An enemy town" : false })));
  }
  const grid = h("div.act-grid");
  for (const a of acts) {
    const ok = a.ok === true;
    grid.appendChild(h("button.act-card" + (ok ? "" : ".off"), { type: "button", tip: ok ? a.desc : `${a.desc}<br><b>${a.ok}</b>`, onclick: () => { if (ok) openActivity(a.id, st, rerender); else toast(a.ok, "bad"); } },
      h("div.aic", {}, a.icon), h("b", {}, a.name), h("small", {}, ok ? a.desc : a.ok)));
  }
  el.appendChild(grid);
  const qs = activeQuests().filter((q) => q.sid === st.id && (q.type === "deliver" || q.type === "letter"));
  for (const q of qs) el.appendChild(h("div.notice", {}, h("p", {}, "📜 " + q.title + ": " + questStep(q)), btn(q.type === "letter" ? "Deliver the letter" : "Hand over the goods", () => { const e = questHandIn(q); if (e) toast(e, "bad"); rerender(); }, { cls: "gold", disabled: canHandIn(q) ? false : "One of your armies must be here" })));
  return el;
}

/* ---------------- activities ---------------- */
export function openActivity(id, st, rerender = () => {}) {
  const done = () => { hud().refresh(); rerender(); };
  if (id === "tavern") return tavern(st, done);
  if (id === "market") return market(st, done);
  if (id === "smith") return smith(st, done);
  if (id === "tournament") return tournament(st, done);
  if (id === "hunt") return huntDialog({ sid: st.id }, done);
  if (id === "fish") return fishDialog(st, done);
  if (id === "festival") return festival(st, done);
  if (id === "audience") { const r = audience(); if (r.err) toast(r.err, "bad"); done(); }
}
function say(out, box) {
  if (!out) return;
  if (out.err) { toast(out.err, "bad"); return; }
  if (out.text && box) { box.prepend(h("p.event-text.fresh", {}, out.text)); }
  else if (out.text) toast(out.text, "good");
}
function tavern(st, done) {
  const log = h("div.tlog");
  const body = h("div");
  const m = modal(h("div", {}, h("div.event-art", {}, "🍺"), h("p.small", {}, `The ${["Crossed Keys", "Green Man", "Bell", "Saracen's Head", "Drowned Sailor", "Golden Fleece"][st.id % 6]} in ${st.name}: smoke, song and gossip.`), log, body), { title: "The Tavern", cls: "wide", onclose: done });
  const draw = () => {
    clear(body);
    const offers = boardFor(st);
    const mo = mercOffer(st);
    put(body, 
      section("Listen and talk",
        h("div.acts", {},
          actBtn("Hear the rumours (−10 gold)", "Gossip about hidden places, outlaws and far towns.", () => { const r = tavernRumour(st); say(r, log); if (r.focus) addFocus(log, r.focus, m); draw(); }),
          actBtn("Buy a round for the house (−30 gold)", "+3 renown; your own towns are happier.", () => { say(tavernRound(st), log); draw(); }))),
      section(`Work on the notice board (${activeQuests().length}/${MAX_QUESTS} quests taken)`,
        offers.length ? h("div.col", {}, offers.map((q) => questCard(q, () => { const e = acceptQuest(q); if (e) toast(e, "bad"); else { G.s.guide.quest = true; log.prepend(h("p.event-text.fresh", {}, `You take the job: ${q.title}. It is in your journal and on the map.`)); } draw(); }))) : h("p.small.muted", {}, "Nothing pinned up this month.")),
      section("Mercenaries",
        h("div.acts", {}, actBtn(`Hire ${mo.n} mercenaries (−${mo.total} gold)`, mo.ok === true ? "Veterans join the ruler's army at once." : mo.ok, () => { say(hireMercs(st), log); draw(); }, mo.ok !== true))),
      section("Dice",
        h("div.row", {}, [20, 50, 100].map((b) => btn(`Bet ${b}`, () => { const r = tavernDice(st, b); say(r, log); draw(); }, { tip: "Your intrigue gives you an edge. A little." })))));
  };
  draw();
}
function addFocus(log, f, m) { log.firstChild?.appendChild(btn("Show on map", () => { m.close(); hud().focus(f); }, { cls: "small" })); }
function actBtn(t, tip, fn, off = false) { return h("button.act" + (off ? ".off" : ""), { type: "button", disabled: !!off, onclick: fn }, h("b", {}, t), h("small", {}, tip)); }
export function questCard(q, onAccept) {
  const t = questTarget(q);
  return h("div.qcard", {}, h("div.qt", {}, "📜 " + q.title), h("div.small", {}, q.desc), h("div.small", {}, `Reward: ${rewardText(q.reward)} · ${Math.max(0, q.deadline - G.s.day)} days`),
    h("div.row", {}, onAccept ? btn("Accept", onAccept, { cls: "gold small" }) : null, t ? btn("Show on map", () => hud().focus(focusOf(q)), { cls: "small" }) : null));
}
function market(st, done) {
  const body = h("div"), log = h("div.tlog");
  modal(h("div", {}, h("p.small", {}, `Buy and sell in ${st.name} with your own treasury. Goods you buy go to your nearest town; goods you sell come from your towns' stores. Big deals move prices.`), log, body), { title: `Market of ${st.name}`, cls: "wide", onclose: done });
  const draw = () => {
    clear(body);
    const tips = marketTips(st);
    if (tips.length) body.appendChild(h("div.notice", {}, "Merchant's tip: ", tips.map(([r, q]) => h("span.chip" + (q > 1 ? ".good" : ".bad"), {}, `${RES_INFO[r].icon} ${q > 1 ? "sells high here" : "cheap here"} (${Math.round(q * 100)}% of home)`))));
    const tbl = h("table.tbl.market", {}, h("tr", {}, h("th", {}, "Goods"), h("th.r", {}, "For sale"), h("th.r", {}, "Buy"), h("th.r", {}, "Sell"), h("th", {}, "")));
    for (const r of RES) {
      const bp = buyPrice(st, r), sp = sellPrice(st, r);
      tbl.appendChild(h("tr", {}, h("td", {}, `${RES_INFO[r].icon} ${RES_INFO[r].name}`), h("td.r", {}, num(st.stock[r] || 0)), h("td.r", {}, bp.toFixed(1)), h("td.r", {}, sp.toFixed(1)),
        h("td", {}, [10, 50].map((n) => btn("Buy " + n, () => { say(marketBuy(st, r, n), log); draw(); hud().refresh(); }, { cls: "small", disabled: (st.stock[r] || 0) < n ? "Not enough for sale" : G.s.kingdoms[G.s.player.kid].gold < bp * n ? "Not enough gold" : false })),
          [10, 50].map((n) => btn("Sell " + n, () => { say(marketSell(st, r, n), log); draw(); hud().refresh(); }, { cls: "small", disabled: realmHas(r, n) ? false : "You don't have that much" })))));
    }
    body.appendChild(tbl);
  };
  draw();
}
function smith(st, done) {
  const body = h("div"), log = h("div.tlog");
  modal(h("div", {}, h("div.event-art", {}, "⚒"), h("p.small", {}, "Better arms, armour and horses help your ruler in tournaments, duels and hunts."), log, body), { title: `The Smithy of ${st.name}`, onclose: done });
  const draw = () => {
    clear(body);
    const c = PC(); c.gear = c.gear || { armor: 1, weapon: 1, horse: 1 };
    for (const slot of ["weapon", "armor", "horse"]) {
      const lvl = c.gear[slot], cost = gearCost(lvl);
      body.appendChild(h("div.row.gear", {}, h("div.grow", {}, h("b", {}, { weapon: "⚔ Weapon", armor: "🛡 Armour", horse: "🐎 Horse" }[slot]), h("div.small", {}, `${GEAR[slot][lvl]} (grade ${lvl})`)),
        lvl >= 5 ? h("span.small.good", {}, "The finest") : btn(`Upgrade: ${GEAR[slot][lvl + 1]}`, () => { say(upgradeGear(slot), log); draw(); hud().refresh(); }, { tip: `🪙 ${cost.gold} · ${slot === "horse" ? "🐎 1 horse" : `⛏ ${cost.iron} iron${cost.steel ? ` · 🔩 ${cost.steel} steel` : ""}`}`, cls: "gold small" })));
    }
  };
  draw();
}
function festival(st, done) {
  const body = h("div"), log = h("div.tlog");
  modal(h("div", {}, h("div.event-art", {}, "🎉"), log, body), { title: `A Festival in ${st.name}`, onclose: done });
  const draw = () => { clear(body); body.appendChild(h("div.acts", {}, Object.entries(FESTIVALS).map(([id, f]) => actBtn(`${f.name} (−${f.cost} gold${f.food ? `, −${f.food} food` : ""})`, f.desc, () => { say(holdFestival(st, id), log); draw(); })))); };
  draw();
}
function tournament(st, done) {
  const r = startTournament(st);
  if (r.err) { toast(r.err, "bad"); return; }
  const t = r.t;
  const body = h("div");
  const m = modal(body, { title: `The Tournament of ${st.name}`, cls: "wide", close: false, onclose: done });
  const draw = () => {
    clear(body);
    body.appendChild(h("div.tourney-log", {}, t.log.map((l) => h("p", {}, l))));
    if (t.round >= 3) {
      put(body, h("div.event-art", {}, t.wins >= 2 ? "🏆" : "🎖"), h("p.event-text", {}, t.result), h("div.row", { style: { justifyContent: "center" } }, btn("Leave the lists", () => m.close(), { cls: "gold" })));
      return;
    }
    const R = TOURNEY_ROUNDS[t.round], rival = t.rivals[t.round];
    const c = PC(), g = c.gear || {};
    put(body, h("div.event-art", {}, ["🏇", "⚔", "🏹"][t.round]), h("h3", {}, `Round ${t.round + 1}: ${R.name}`),
      h("p", {}, `Your opponent: ${rival.name} (skill about ${rival.skill}). You: prowess ${c.skills.prw}, ${R.stat} grade ${g[R.stat] || 1}. Wins so far: ${t.wins}.`),
      h("div.event-opts", {}, R.opts.map((o, i) => h("button.opt", { type: "button", onclick: () => { tourneyRound(t, i); draw(); hud().refresh(); } }, o[0], h("small", {}, o[1])))));
  };
  draw();
}
export function huntDialog(where, done = () => {}) {
  const body = h("div"), log = h("div.tlog");
  modal(h("div", {}, h("div.event-art", {}, "🦌"), h("p.small", {}, `Prowess ${PC().skills.prw}, horse grade ${(PC().gear || {}).horse || 1}. ${where.poi != null ? "These are fine hunting grounds: better chances." : ""}`), log, body), { title: "The Hunt", onclose: done });
  const draw = () => { clear(body); const cd = cooldown("hunt", "r", 25); body.appendChild(cd ? h("p.small.muted", {}, `Your ruler is resting from the last hunt (${cd} days).`) : h("div.acts", {}, Object.entries(HUNTS).map(([id, x]) => actBtn(x.name, x.desc, () => { say(hunt(id, where), log); draw(); hud().refresh(); })))); };
  draw();
}
export function fishDialog(st, done = () => {}) {
  const body = h("div"), log = h("div.tlog");
  modal(h("div", {}, h("div.event-art", {}, "🎣"), log, body), { title: "Fishing", onclose: done });
  const draw = () => { clear(body); const cd = cooldown("fish", "r", 20); body.appendChild(cd ? h("p.small.muted", {}, `Rest first (${cd} days).`) : h("div.acts", {}, Object.entries(FISHING).filter(([, f]) => !f.coast || !st || st.coastal).map(([id, f]) => actBtn(f.name, f.desc, () => { say(fish(id, st), log); draw(); hud().refresh(); })))); };
  draw();
}
/* A quest offered by villagers at a remote hamlet. */
export function offerQuestFrom(p) {
  const q = makeQuest({ x: p.x, y: p.y, name: p.name });
  if (!q) { toast("The villagers thank you for listening, but have no task for you.", "info"); return; }
  const m = modal(h("div", {}, h("p.event-text", {}, `The elders of ${p.name} gather round.`), questCard(q, null),
    h("div.row.end", {}, btn("Decline", () => m.close()), btn("Accept", () => { const e = acceptQuest(q); if (e) toast(e, "bad"); m.close(); hud().refresh(); }, { cls: "gold" }))), { title: "A Request" });
}

/* ---------------- quest tracker (top right) ---------------- */
export class Tracker {
  constructor(root) { this.el = h("div.tracker"); root.appendChild(this.el); this.key = ""; }
  update(force = false) {
    const qs = activeQuests();
    const key = qs.map((q) => q.id + questStep(q)).join("|") + G.s.day;
    if (!force && key === this.key) return;
    this.key = key;
    clear(this.el);
    if (!qs.length) { this.el.style.display = "none"; return; }
    this.el.style.display = "";
    this.el.append(h("div.trk-h", { onclick: () => window.__sov.openJournal("quests") }, `📜 Quests (${qs.length})`));
    for (const q of qs.slice(0, 4)) {
      const left = q.deadline - G.s.day;
      this.el.appendChild(h("div.trk-q", { onclick: () => { const f = focusOf(q); if (f) hud().focus(f); }, tip: "Click to show on the map" },
        h("b", {}, q.title), h("div", {}, questStep(q)), h("span.trk-d" + (left < 15 ? ".bad" : ""), {}, `${left} days left`)));
    }
  }
}

/* ---------------- the Journal panel ---------------- */
export function journalPanel(el, sub, rerender) {
  const tab = sub.journal || "quests";
  el.appendChild(tabs([["quests", "Quests"], ["legacy", "Legacy"], ["places", "Discoveries"], ["done", "Finished"], ["guide", "Guide"]], tab, (v) => { sub.journal = v; rerender(); }));
  if (tab === "quests") {
    const qs = activeQuests();
    if (!qs.length) {
      el.appendChild(h("p.muted", {}, "No quests. Visit a tavern (in a town's Things to do tab), listen to villagers, or help travellers on the road."));
      // somewhere to start: the nearest taverns where work is to be had, and travellers on the roads
      const p = rulerPos(), from = p ? { x: p.x, y: p.y } : null;
      const near = (a) => (from ? dist(a.x, a.y, from.x, from.y) : 0);
      const taverns = G.s.settlements.filter((st) => knownSettlement(st) && st.b.some((b) => b.t === "tavern" && !b.prog) && !hostile(G.s.player.kid, ctrl(st))).sort((a, b) => near(a) - near(b)).slice(0, 5);
      if (taverns.length) el.appendChild(section("Where work is to be found", h("div.col", {}, taverns.map((st) => h("div.row", { style: { alignItems: "center", gap: "8px" } },
        h("span.grow", {}, `🍺 The tavern at ${st.name}`, h("span.small.muted", {}, ` · ${kname(ctrl(st))}${from ? ` · ${Math.round(near(st))} leagues` : ""}`)),
        btn("Show", () => hud().focus({ sid: st.id }), { cls: "small" }),
        btn("🧭 Travel there", () => travelTo({ x: st.x, y: st.y, label: st.name, sid: st.id }), { cls: "small gold" }))))));
      const roads = (G.s.caravans || []).filter((c) => from && near(c) < 25).length, camps = (G.s.pois || []).filter((q) => (q.type === "bandits" || q.type === "den") && !q.cleared && isExploredAt(q) && from && near(q) < 25).length;
      if (roads || camps) el.appendChild(h("p.small", {}, `Within a few days' ride: ${roads ? `${roads} caravan${roads > 1 ? "s" : ""} and peddler${roads > 1 ? "s" : ""} on the roads` : ""}${roads && camps ? ", " : ""}${camps ? `${camps} outlaw camp${camps > 1 ? "s" : ""}` : ""}. Click them on the map to deal with them.`));
    }
    for (const q of qs) el.appendChild(h("div.qcard", {}, h("div.qt", {}, "📜 " + q.title), h("div", {}, "➤ " + questStep(q)), h("div.small.muted", {}, `From ${q.from} · reward ${rewardText(q.reward)} · ${q.deadline - G.s.day} days left`),
      h("div.row", {}, btn("Show on map", () => { const f = focusOf(q); if (f) hud().focus(f); }, { cls: "small" }), questTarget(q) ? btn("🧭 Travel there", () => { const t = questTarget(q); travelTo({ x: t.x, y: t.y, label: t.label, poi: t.poi, sid: t.sid }); }, { cls: "small gold" }) : null,
        btn("Abandon", () => { abandonQuest(q); rerender(); }, { cls: "small red" }))));
  } else if (tab === "legacy") {
    const all = FEATS.reduce((n, f) => n + f.tiers.length, 0), got = FEATS.reduce((n, f) => n + reached(f), 0);
    el.appendChild(h("p.small", {}, `The feats of your house: ${got} of ${all}. Each is won once, for renown and a line in the chronicle, and they carry on from one ruler to the next.`));
    for (const f of FEATS) {
      const r = reached(f), v = f.val(), next = f.tiers[r];
      el.appendChild(h("div.feat", {},
        h("span.feat-i", {}, f.icon),
        h("div.grow", {},
          h("div.feat-n", {}, f.name, r ? h("span.feat-t", {}, " · " + f.tiers[r - 1][1]) : null),
          h("div.small.muted", {}, next ? `Next: ${next[1]}, ${f.show ? "" : f.fmt ? f.fmt(v, next[0]) : `${num(v)} of ${num(next[0])} ${f.unit}`}`.replace(/, $/, "") : "Every rung climbed.")),
        h("span.feat-pips", {}, f.tiers.map((t, i) => h("span.pip" + (i < r ? ".on" : ""), { tip: t[1] })))));
    }
  } else if (tab === "places") {
    el.appendChild(h("p.small", {}, `You know ${Math.round(exploredShare() * 100)}% of the land · ${G.s.settlements.filter(knownSettlement).length} of ${G.s.settlements.length} settlements · ${(G.s.pois || []).filter((p) => p.found && !p.hidden).length} sites.`));
    const byType = {};
    for (const p of (G.s.pois || []).filter((x) => x.found && !x.hidden)) (byType[p.type] = byType[p.type] || []).push(p);
    for (const [type, list] of Object.entries(byType)) el.appendChild(section(`${POI_TYPES[type].icon} ${POI_TYPES[type].name} (${list.length})`, h("div", {}, list.map((p) => h("span.chip.link", { onclick: () => hud().focus({ poi: p.id }), tip: POI_TYPES[type].desc }, p.name + (p.cleared || (p.type === "bandits" && !bandOf(p)) ? " ✔" : ""))))));
    if (!Object.keys(byType).length) el.appendChild(h("p.muted", {}, "No sites found yet. March your armies into the unknown (the parchment-coloured land) to discover them."));
  } else if (tab === "done") {
    const log = G.s.questLog || [];
    if (!log.length) el.appendChild(h("p.muted", {}, "Nothing finished yet."));
    for (const q of log) el.appendChild(h("div.ce." + (q.status === "done" ? "good" : "bad"), {}, h("span.cd", {}, shortDate(q.end)), `${q.status === "done" ? "✔" : "✘"} ${q.title}: ${q.result}`));
  } else guideList(el);
}
export const GUIDE = [
  ["select", "Click your capital on the map", "Every town, army and site opens an inspector on the right.", (s) => !!s.guide.select],
  ["realm", "Open the Realm panel (👑)", "Taxes, laws and your council of advisors.", (s) => !!s.guide.realm],
  ["build", "Start a building", "In your town's Build tab, or Enter City to place it yourself.", (s) => s.settlements.some((st) => st.owner === s.player.kid && st.b.some((b) => b.prog))],
  ["tavern", "Visit a tavern", "In a town's Things to do tab. Rumours reveal hidden places.", (s) => !!s.guide.act_rumour || !!s.guide.act_round || !!s.guide.act_dice],
  ["quest", "Take a quest", "From a tavern's notice board, a village or a traveller.", (s) => !!s.guide.quest || (s.quests || []).length > 0 || (s.questLog || []).length > 0],
  ["travel", "Travel somewhere", "Use 🧭 Travel, or select an army and right-click the map.", (s) => !!s.guide.travel],
  ["explore", "Discover a new place", "March into the parchment-coloured unknown.", (s) => (s.discovered || 0) > 0],
  ["trade", "Trade in a market", "Buy cheap, sell dear, in any friendly town's market.", (s) => !!s.guide.trade],
  ["recruit", "Recruit soldiers", "In your town's Recruit tab.", (s) => s.settlements.some((st) => st.owner === s.player.kid && st.queue.length) || !!s.guide.recruit],
  ["fight", "Win a battle", "Attack an outlaw camp: you can command the battle yourself.", (s) => s.stats.battlesWon > 0],
];
function guideList(el) {
  const s = G.s;
  el.appendChild(h("p.small", {}, "A short path through the game. Each step ticks itself off when you do it."));
  for (const [id, t, d, test] of GUIDE) { const ok = test(s); el.appendChild(h("div.guide-step" + (ok ? ".ok" : ""), {}, h("span.gk", {}, ok ? "✔" : "○"), h("div", {}, h("b", {}, t), h("div.small", {}, d)))); }
  el.appendChild(section("Controls", h("div.small", {}, "Drag to pan · wheel or pinch to zoom (towards the cursor) · double-click to swoop down onto a town · right-drag or Q/E to rotate · WASD to move · Space to pause · 1–4 for speed · Tab cycles your armies · H returns home · / or Ctrl+F to search · J opens this journal · L toggles labels")));
}
/* The small checklist card for new players. */
export class GuideCard {
  constructor(root) { this.el = h("div.guide-card"); root.appendChild(this.el); this.update(); this._t = setInterval(() => this.update(), 1500); }
  update() {
    const s = G.s;
    if (this.key && !this.el.isConnected) { clearInterval(this._t); return; }
    if (!s || !s.guide) return;
    const key = s.guide.hidden + ":" + GUIDE.map((g) => (g[3](s) ? 1 : 0)).join("");
    if (key === this.key && this.el.childNodes.length) return;
    this.key = key;
    clear(this.el);
    if (s.guide.hidden) { this.el.style.display = "none"; return; }
    const next = GUIDE.find((g) => !g[3](s));
    if (!next) { this.el.style.display = "none"; return; }
    const doneN = GUIDE.filter((g) => g[3](s)).length;
    this.el.style.display = "";
    this.el.append(h("div.gc-h", {}, h("span", {}, `🧭 Getting started ${doneN}/${GUIDE.length}`), h("button.x2", { onclick: () => { s.guide.hidden = true; this.update(); }, tip: "Hide the guide (it stays in the Journal)" }, "✕")),
      h("div.gc-t", { onclick: () => window.__sov.openJournal("guide") }, h("b", {}, next[1]), h("div.small", {}, next[2])));
  }
}

/* ---------------- search ---------------- */
export function openSearch() {
  const inp = h("input.inp", { placeholder: "Search towns, realms, people, places, armies…", autocomplete: "off" });
  const res = h("div.search-res");
  const m = modal(h("div", {}, inp, res), { title: "Find", cls: "search" });
  let items = [];
  const run = () => {
    const q = inp.value.trim().toLowerCase();
    items = searchItems(q);
    clear(res);
    items.slice(0, 40).forEach((it, i) => res.appendChild(h("div.sr" + (i === 0 ? ".on" : ""), { onclick: () => { m.close(); it.go(); } }, h("span.si", {}, it.icon), h("b", {}, it.name), h("span.small.muted", {}, " " + it.sub))));
    if (!items.length) res.appendChild(h("p.small.muted", {}, q ? "Nothing known by that name." : "Type a name."));
  };
  inp.addEventListener("input", run);
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && items[0]) { m.close(); items[0].go(); } if (e.key === "Escape") m.close(); e.stopPropagation(); });
  run();
  setTimeout(() => inp.focus(), 30);
}
function searchItems(q) {
  const s = G.s, out = [];
  const match = (t) => !q || t.toLowerCase().includes(q);
  for (const st of s.settlements) if (knownSettlement(st) && match(st.name + " " + K(ctrl(st)).name)) out.push({ icon: st.type === "city" ? "🏰" : st.type === "castle" ? "🛡" : "🏘", name: st.name, sub: `${st.type} · ${K(ctrl(st)).name}`, go: () => hud().focus({ sid: st.id }), w: st.owner === s.player.kid ? 0 : 1 });
  for (const p of s.pois || []) if (p.found && !p.hidden && match(p.name + " " + POI_TYPES[p.type].name)) out.push({ icon: POI_TYPES[p.type].icon, name: p.name, sub: POI_TYPES[p.type].name, go: () => hud().focus({ poi: p.id }), w: 2 });
  for (const k of s.kingdoms) if (k.alive && !k.pirate && match(k.name)) out.push({ icon: "⚜", name: k.name, sub: k.capital != null ? "capital " + ST(k.capital).name : "landless", go: () => (k.capital != null ? hud().focus({ sid: k.capital }) : null), w: 3 });
  if (q.length >= 2) for (const c of s.chars) if (c.alive && c.kingdom != null && K(c.kingdom)?.alive && match(c.name + " " + (c.dynasty || ""))) out.push({ icon: "👤", name: cname(c.id), sub: `${c.role} · ${kname(c.kingdom)}`, go: () => import("./panels.js").then((m) => m.charSheet(c)), w: 4 });
  for (const a of s.armies) if (a.kingdom === s.player.kid && match(a.name)) out.push({ icon: "⚔", name: a.name, sub: `your army · ${num(armySize(a))} men`, go: () => hud().focus(a.fleet != null ? { fleet: a.fleet } : { army: a.id }), w: 1 });
  for (const qq of activeQuests()) if (match(qq.title)) out.push({ icon: "📜", name: qq.title, sub: "quest", go: () => { const f = focusOf(qq); if (f) hud().focus(f); }, w: 0 });
  out.sort((a, b) => a.w - b.w || (q ? a.name.toLowerCase().indexOf(q) - b.name.toLowerCase().indexOf(q) : 0) || a.name.localeCompare(b.name));
  return out;
}
export { POI_TYPES, poi, CV, isPlayer, hostile };
