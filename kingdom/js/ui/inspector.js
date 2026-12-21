/* Sovereign · ui/inspector.js
   The right-hand inspector for whatever is selected on the map: a settlement (overview, buildings,
   recruitment, shipyard, market, siege), an army (troops, supply, orders, siege works) or a fleet. */
import { describeTown, rumours } from "./describe.js";
import { G, K, ST, CH, AR, FL, PK, ctrl, isPlayer, hostile, kname, cname, atWar, warBetween } from "../sim/state.js";
import { BUILDINGS, BUILD_ORDER, UNITS, UNIT_ORDER, SHIPS, SHIP_ORDER, SIEGE_ENGINES, RES, RES_INFO } from "../data/defs.js";
import { canBuild, startBuild, buildCost, buildDays, canUpgrade, upgrade, garrisonSize, sellGoods, buyGoods, maxManpower } from "../sim/economy.js";
import { autoSpot, housing, storage, wallLevel, garrisonCap, unlocks, has } from "../sim/city.js";
import { armySize, recruit, recruitError, recruitDays, raiseArmy, garrisonArmy, splitArmy, mergeArmies, disband, orderMove, avgMorale, supplyStatus, estimate, sendScouts, armySpeed, UNIT_ICON } from "../sim/military.js";
import { fleetSize, capacity, loaded, orderShip, shipError, orderSail, landError, landArmy, embarkError, embark, scuttle, fleetPower } from "../sim/naval.js";
import { siegeOf, siegeSummary, orderEngine, assaultError, assault, offerTerms, defenders, TERMS, termsChance, ransomOf, sallyError, orderSally, setRation, buyOffPrice, buyOff } from "../sim/siege.js";
import { courtiers } from "../sim/chars.js";
import { grantLand, setGovernor, revokeLand } from "../sim/realm.js";
import { CHARTERS, charterError, charterCost, sealCharter } from "../sim/charters.js";
import { CITY_POP, CITY_PROSPERITY } from "../sim/boroughs.js";
import { h, btn, clear, num, bar, stat, section, tabs, toast, modal, confirmBox, select } from "./dom.js";
import { armsURL } from "./heraldry.js";
import { compText } from "./hud.js";
import { poiView, caravanView, activitiesTab, travelTo } from "./adventure.js";
import { poi } from "../sim/poi.js";
import { CV } from "../sim/caravans.js";
import { settlementActivities } from "../sim/activities.js";
import { knownSettlement } from "../sim/explore.js";
import { realmBrief, quickWar, quickWarError, freeArmies, daysTo, besiege, besiegeError, attackArmy, attackArmyError, reinforce, OCC_ACTS, occError, occAct, setOccGovernor, annexError, annex } from "../sim/warcommand.js";
import { openPanel } from "./panels.js";
import { settlementValue } from "../sim/diplomacy.js";

let box = null, cur = null, hud = null, tab = "overview";

export function inspect(obj, theHud) {
  hud = theHud;
  if (!cur || cur.type !== obj.type || cur.id !== obj.id) tab = "overview";
  cur = obj;
  render();
}
/** open a tab of whatever is inspected now (e.g. a town's Recruit tab from the War Command) */
export function inspectTab(t) { tab = t; if (cur && box) render(); }
export function closeInspector() { if (box) box.remove(); box = null; cur = null; }
export function refreshInspector() { if (cur && box && document.body.contains(box)) render(); }

function render() {
  const scroll = box ? box.querySelector(".pbody")?.scrollTop : 0;
  if (!box) { box = h("div.inspector.parch"); document.getElementById("ui").appendChild(box); }
  clear(box);
  if (cur.type === "settlement") settlement(ST(cur.id));
  else if (cur.type === "army") { const a = AR(cur.id); if (!a) return closeInspector(); army(a); }
  else if (cur.type === "fleet") { const f = FL(cur.id); if (!f) return closeInspector(); fleet(f); }
  else if (cur.type === "poi") { const p = poi(cur.id); if (!p) return closeInspector(); poiView(box, p, () => render()); }
  else if (cur.type === "caravan") { const c = CV(cur.id); if (!c) return closeInspector(); caravanView(box, c, () => render()); }
  box.appendChild(h("button.x", { onclick: () => { hud.select(null); }, tip: "Close" }, "✕"));
  const pb = box.querySelector(".pbody"); if (pb) pb.scrollTop = scroll || 0;
}
const costText = (c, mult = 1) => Object.entries(c).filter(([, v]) => v).map(([r, v]) => `${r === "gold" ? "🪙" : RES_INFO[r] ? RES_INFO[r].icon : r} ${num(v * mult)}`).join(" ");
// like el.append, but skipping the null/false/0 left by conditional parts (append would print "null")
const app = (el, ...k) => el.append(...k.flat().filter((x) => x != null && x !== false && x !== "" && x !== 0));
const act = (fn) => () => { const e = fn(); if (e) toast(e, "bad"); else hud.refresh(); render(); };

/* ---------------- settlements ---------------- */
function settlement(st) {
  const k = K(ctrl(st)), mine = ctrl(st) === G.s.player.kid, own = st.owner === G.s.player.kid && st.occ == null;
  const seen = mine || st.seen;
  const sg = siegeOf(st.id);
  box.append(h("div.ihead", {}, h("img", { src: armsURL(k.arms, 46, 54) }), h("div", {},
    h("h2", {}, st.name), h("div.small", {}, `${cap(st.type)} · ${kname(ctrl(st))}${st.occ != null ? ` (occupied; rightful owner ${kname(st.owner)})` : ""}`),
    st.holder != null ? h("div.small", {}, "Held by " + cname(st.holder)) : null)));
  const body = h("div.pbody");
  box.appendChild(body);
  const list = [["overview", "Overview"]];
  const foe = hostile(G.s.player.kid, ctrl(st));
  if (!foe) list.push(["todo", "Things to do"]);
  if (own) list.push(["build", "Build"], ["recruit", "Recruit"]);
  if (own && st.coastal) list.push(["ships", "Shipyard"]);
  if (mine) list.push(["market", "Market"]);
  if (sg) list.push(["siege", "⚔ Siege"]);
  body.appendChild(tabs(list, tab, (t) => { tab = t; render(); }));
  if (tab === "overview" || !list.some((l) => l[0] === tab)) {
    const todo = foe ? [] : settlementActivities(st);
    if (!mine && !K(ctrl(st)).pirate) body.appendChild(warBlock(st, sg));
    if (st.occ === G.s.player.kid) body.appendChild(occupationBlock(st));
    if (sg && (isPlayer(sg.kingdom) || mine)) body.appendChild(h("div.row", { style: { marginBottom: "6px" } }, btn(isPlayer(sg.kingdom) ? "⚔ Command the siege" : "🛡 Defend the town", () => { tab = "siege"; render(); }, { cls: "red", tip: "Engines, assault, parley and reinforcements" })));
    app(body, 
      todo.length ? h("div.todo-line", { onclick: () => { tab = "todo"; render(); }, tip: "Open the Things to do tab" }, h("b", {}, "Things to do: "), todo.map((a) => h("span.tchip" + (a.ok === true ? "" : ".off"), {}, a.icon + " " + a.name))) : "",
      h("div.row", { style: { marginBottom: "6px" } },
        btn("🏰 Enter City", () => hud.app.enterCity(st.id), { cls: "gold", tip: "See the town up close and lay out its buildings" }),
        !foe && !(todo[0] && todo[0].ok !== "Your ruler must be here") ? btn("🧭 Travel here", () => travelTo({ x: st.x + 0.5, y: st.y + 0.5, label: st.name, sid: st.id }), { tip: "Send your ruler's army here, to visit in person" }) : null,
        mine ? btn("Raise Army", () => raiseDialog(st), { tip: "Form an army from the garrison" }) : null,
        !mine ? btn("Send scouts", act(() => sendScouts(G.s.player.kid, ST(PK().capital ?? st.id), st.x, st.y)), { tip: "40 gold: reveal what is here for a while" }) : null),
      h("p.town-desc", {}, seen ? describeTown(st) : `Little is known of ${st.name} beyond its name and the smoke of its chimneys. Send scouts, or go there yourself.`),
      seen ? h("div.rumours", {}, h("div.rumours-h", {}, "Talk in the taverns"), rumours(st).map((r) => h("p", {}, "“" + r + "”"))) : null,
      h("div.stats2", {},
        stat("Population", seen ? num(st.pop) : "?", "Housing " + num(housing(st))),
        stat("Prosperity", seen ? Math.round(st.prosperity) : "?"),
        stat("Happiness", seen ? Math.round(st.happy) : "?"),
        stat("Unrest", seen ? Math.round(st.unrest) + "%" : "?"),
        stat("Walls", ["None", "Palisade", "Stone", "Great", "Mighty"][wallLevel(st)] + (st.wallDmg > 0.02 && !st.siege ? ` (${Math.round(st.wallDmg * 100)}% broken, mending)` : "")),
        stat("Garrison", estimate(garrisonSize(st), seen).text, "Capacity " + garrisonCap(st)),
        mine ? stat("Recruits", `${Math.floor(st.manpower)} / ${Math.round(maxManpower(st))}`) : null,
        mine ? stat("Food", `${num(st.stock.food)} (${st.foodNeed ? Math.round(st.stock.food / st.foodNeed) + "d" : "—"})`) : null,
        mine ? stat("Tax", "🪙 " + num(st.income.tax, 0) + "/mo") : null,
        mine ? stat("Trade", "🪙 " + num(st.income.trade, 0) + "/mo") : null),
      seen ? h("div.small", { style: { marginTop: "6px" } }, `Terrain: ${terrainText(st)}${st.deposits.length ? " · Deposits: " + st.deposits.join(", ") : ""}${st.plague > 0 ? " · ☠ plague" : ""}`) : null,
      (st.mods || []).length && mine ? h("div", {}, st.mods.map((m) => h("span.chip" + (m.v > 0 ? ".good" : ".bad"), { tip: `${m.why} (${Math.ceil(m.left / 30)} months)` }, m.why))) : null,
      mine ? section("Garrison", unitsTable(st.garrison)) : null,
      mine && st.queue.length ? section("In training", h("div.small", {}, st.queue.map((q) => `${q.n} ${UNITS[q.u].name} (${q.days}d)`).join(" · "))) : null,
      own ? section("Lordship", lordship(st)) : null,
      own && st.type !== "city" ? cityPath(st) : null,
      own ? section("Town charter", charterBox(st)) : st.charter && seen ? h("div.small", { style: { marginTop: "6px" } }, `${CHARTERS[st.charter].icon} ${CHARTERS[st.charter].name}`) : null,
      mine ? section("Goods in store", h("div.small", {}, RES.filter((r) => st.stock[r] >= 1).map((r) => h("span.chip", { tip: RES_INFO[r].name }, `${RES_INFO[r].icon} ${num(st.stock[r])}`)), h("div.muted", {}, `Storage ${num(storage(st))}`))) : null,
      section("Buildings", h("div.small", {}, summarizeBuildings(st))));
  } else if (tab === "todo") body.appendChild(activitiesTab(st, () => render()));
  else if (tab === "build") body.appendChild(buildTab(st));
  else if (tab === "recruit") body.appendChild(recruitTab(st));
  else if (tab === "ships") body.appendChild(shipTab(st));
  else if (tab === "market") body.appendChild(marketTab(st));
  else if (tab === "siege") body.appendChild(siegeBox(sg));
}
function terrainText(st) {
  const t = st.terrain, out = [];
  if (t.fert > 0.6) out.push("fertile"); if (t.forest > 0.25) out.push("wooded"); if (t.hills > 0.25) out.push("hilly"); if (st.coastal) out.push("coastal"); if (st.onRiver) out.push("river");
  return out.join(", ") || "open land";
}
function summarizeBuildings(st) {
  const c = {};
  for (const b of st.b) if (b.t !== "road") { const key = b.t; c[key] = c[key] || { n: 0, lvl: 0, prog: 0 }; c[key].n++; c[key].lvl = Math.max(c[key].lvl, b.lvl); if (b.prog) c[key].prog++; }
  return Object.entries(c).map(([t, v]) => h("span.chip", { tip: BUILDINGS[t].desc }, `${BUILDINGS[t].icon} ${BUILDINGS[t].name}${v.n > 1 ? " ×" + v.n : ""}${v.lvl > 1 ? " " + "I".repeat(v.lvl) : ""}${v.prog ? " 🔨" : ""}`));
}
/* how near a town is to being raised to a city, which happens by itself when it gets there */
function cityPath(st) {
  const p = Math.min(1, st.pop / CITY_POP), q = Math.min(1, (st.prosperity || 0) / CITY_PROSPERITY);
  return h("div.small", { style: { marginTop: "6px" }, title: "A town with a market and a church that reaches both marks, and is fed and content, is raised to a city (a realm can raise one every two years): more housing, storage, garrison and trade. Its streets stay as they are." },
    h("div.muted", {}, "🏙 Growing towards a city" + (has(st, "market") ? "" : " · needs a market") + (has(st, "church") || has(st, "cathedral") ? "" : " · needs a church")),
    h("div.row", {}, h("span", { style: { width: "130px", flex: "none" } }, `People ${Math.round(st.pop)}/${CITY_POP}`), h("div.grow", {}, bar(p, 1))),
    h("div.row", {}, h("span", { style: { width: "130px", flex: "none" } }, `Prosperity ${Math.round(st.prosperity || 0)}/${CITY_PROSPERITY}`), h("div.grow", {}, bar(q, 1))));
}
function charterBox(st) {
  const c = st.charter && CHARTERS[st.charter];
  return h("div.col", {},
    c ? h("div.small", {}, h("b", {}, `${c.icon} ${c.name}: `), c.desc) : h("div.small.muted", {}, "No charter yet. Each town may hold one; a new one can be sealed a year after the last."),
    h("div.row", { style: { flexWrap: "wrap", gap: "4px" } }, Object.entries(CHARTERS).filter(([id]) => id !== st.charter).map(([id, d]) => {
      const e = charterError(G.s.player.kid, st, id);
      return btn(`${d.icon} ${d.name} · ${charterCost(st, id)}🪙`, act(() => sealCharter(G.s.player.kid, st, id)), { cls: "small", tip: d.desc, disabled: e ? `${d.desc} (${e})` : false });
    })));
}
function lordship(st) {
  const k = PK();
  const pool = courtiers(k.id).filter((c) => c.id !== k.ruler && c.role !== "child");
  return h("div.col", {},
    h("div.row", {}, h("span.small", {}, "Governor:"), select([["", "— none —"], ...pool.map((c) => [c.id, `${c.name} ${c.dynasty || ""} (stw ${c.skills.ste})`])], st.governor ?? "", (v) => { setGovernor(st, v === "" ? null : +v); render(); })),
    k.capital === st.id ? h("div.small.muted", {}, "Your capital: always in your own hands.") :
      st.holder != null ? h("div.row", {}, h("span.small", {}, "Held by " + cname(st.holder)), btn("Revoke", () => confirmBox(`Take ${st.name} back from ${cname(st.holder)}? They will hate you for it, and others will fear you.`, act(() => revokeLand(k, st))), { cls: "small red" })) :
        h("div.row", {}, h("span.small", {}, "Grant to a lord:"), select([["", "— keep in your demesne —"], ...pool.filter((c) => !G.s.settlements.some((o) => o.holder === c.id)).map((c) => [c.id, `${c.name} ${c.dynasty || ""}`])], "", (v) => { if (v !== "") { const e = grantLand(k, st, +v); if (e) toast(e, "bad"); render(); } }, { tip: "Granted land pays you a share of its taxes and levies; the lord loves you for it." })));
}
function buildTab(st) {
  const kid = G.s.player.kid, el = h("div");
  const inProg = st.b.filter((b) => b.prog);
  if (inProg.length) el.appendChild(section("Under construction", inProg.map((b) => h("div.row", {}, h("span.grow", {}, `${BUILDINGS[b.t].icon} ${BUILDINGS[b.t].name}${b.lvl > 1 ? " (level " + b.lvl + ")" : ""}`), h("div", { style: { width: "120px" } }, bar(1 - b.prog / Math.max(1, b.total || b.prog))), h("span.small", {}, `${b.prog}d`)))));
  el.appendChild(h("p.small.muted", {}, "Build here quickly, or Enter City to choose exactly where each building goes."));
  const grid = h("div.bgrid");
  for (const t of BUILD_ORDER) {
    const d = BUILDINGS[t];
    if (t === "road" || t === "bridge") continue;
    if (d.capitalOnly && PK().capital !== st.id) continue;
    const ex = st.b.filter((b) => b.t === t);
    let err;
    const spot = autoSpot(st, t);
    if (!spot) err = "No room in the town plan";
    else err = canBuild(kid, st, t, spot.x, spot.y);
    if (err && /Upgrade it instead|Fully built/.test(err)) continue;
    grid.appendChild(h("div.bcard" + (err ? ".off" : ""), {
      tip: `<b>${d.name}</b><br>${d.desc}<br>Cost: ${costText(buildCost(kid, t))} · ${buildDays(st, t)} days${err ? `<br><span style="color:#f88">${err}</span>` : ""}`,
      onclick: () => {
        if (err) return toast(err, "bad");
        if (spot.road) { const e = startBuild(kid, st, "road", spot.road.x, spot.road.y); if (e) return toast(e, "bad"); }
        const e = startBuild(kid, st, t, spot.x, spot.y);
        if (e) toast(e, "bad"); else toast(`Work begins on a ${d.name.toLowerCase()} in ${st.name}.`, "good");
        hud.refresh(); render();
      },
    }, h("b", {}, `${d.icon} ${d.name}`), h("div.cost", {}, costText(buildCost(kid, t))), ex.length ? h("div.small.muted", {}, `Have ${ex.length}`) : null));
  }
  el.appendChild(grid);
  const up = st.b.filter((b) => b.t !== "road" && BUILDINGS[b.t].max > b.lvl && !b.prog);
  if (up.length) el.appendChild(section("Upgrades", up.map((b) => {
    const e = canUpgrade(kid, st, b);
    return h("div.row", {}, h("span.grow", {}, `${BUILDINGS[b.t].icon} ${BUILDINGS[b.t].name} → level ${b.lvl + 1}`), h("span.cost", {}, costText(buildCost(kid, b.t, b.lvl + 1))), btn("Upgrade", act(() => upgrade(kid, st, b)), { cls: "small", disabled: e || false }));
  })));
  return el;
}
function recruitTab(st) {
  const kid = G.s.player.kid, el = h("div");
  el.appendChild(h("p.small", {}, `${Math.floor(st.manpower)} men ready to be recruited. Garrison ${garrisonSize(st)} / ${garrisonCap(st)}. Upkeep is paid monthly.`));
  const t = h("table.tbl", {}, h("tr", {}, h("th", {}, "Unit"), h("th", {}, "Atk/Def"), h("th", {}, "Cost each"), h("th", {}, "Days"), h("th", {})));
  for (const u of UNIT_ORDER) {
    const d = UNITS[u];
    const n = d.cls === "cav" ? 20 : 50;
    const err = recruitError(kid, st, u, n);
    t.appendChild(h("tr", { tip: `<b>${d.name}</b><br>${d.desc || ""}<br>Speed ${d.spd} · Morale ${d.mor}${d.rng ? " · Ranged " + d.rng : ""}${d.chg ? " · Charge " + d.chg : ""}${d.antiCav ? " · Anti-cavalry" : ""}${d.pierce ? " · Pierces armour" : ""}<br>Upkeep ${d.up} gold/soldier/month` },
      h("td", {}, `${UNIT_ICON[d.cls]} ${d.name}`), h("td", {}, `${d.atk}/${d.def}`), h("td.small", {}, costText(d.cost)), h("td", {}, d.merc ? "now" : recruitDays(u)),
      h("td.r", {}, btn("+" + n, act(() => recruit(kid, st, u, n)), { cls: "small", disabled: err || false }), " ", btn("+" + n * 4, act(() => recruit(kid, st, u, n * 4)), { cls: "small", disabled: recruitError(kid, st, u, n * 4) || false }))));
  }
  el.appendChild(t);
  return el;
}
function shipTab(st) {
  const kid = G.s.player.kid, el = h("div");
  if (st.shipQueue.length) el.appendChild(section("On the slipways", st.shipQueue.map((q) => h("div.row", {}, h("span.grow", {}, SHIPS[q.t].name), h("div", { style: { width: "120px" } }, bar(1 - q.days / q.total)), h("span.small", {}, q.days + "d")))));
  const t = h("table.tbl", {}, h("tr", {}, h("th", {}, "Ship"), h("th", {}, "Hull/Atk"), h("th", {}, "Carries"), h("th", {}, "Cost"), h("th", {})));
  for (const s of SHIP_ORDER) {
    const d = SHIPS[s];
    const err = shipError(kid, st, s, 1);
    t.appendChild(h("tr", { tip: `<b>${d.name}</b><br>${d.desc || ""}<br>Crew ${d.crew} · speed ${d.spd} · upkeep ${d.up}/month` },
      h("td", {}, d.name), h("td", {}, `${d.hull}/${d.atk}`), h("td.small", {}, `${d.troops} men${d.horses ? ", " + d.horses + " horses" : ""}`), h("td.small", {}, costText(d.cost)),
      h("td.r", {}, btn("Build", act(() => orderShip(kid, st, s, 1)), { cls: "small", disabled: err || false }))));
  }
  el.appendChild(t);
  el.appendChild(h("p.small.muted", {}, "Finished ships join a fleet anchored here, or form a new one."));
  return el;
}
function marketTab(st) {
  const kid = G.s.player.kid, el = h("div");
  el.appendChild(h("p.small", {}, "Prices follow supply and demand across the region. Buy low, sell high, or set standing orders in the Economy panel."));
  const t = h("table.tbl", {}, h("tr", {}, h("th", {}, "Good"), h("th.r", {}, "Stock"), h("th.r", {}, "Price"), h("th.r", {}, "Made/Used"), h("th", {})));
  for (const r of RES) {
    const p = st.prices[r] || RES_INFO[r].base;
    const trend = p / RES_INFO[r].base;
    t.appendChild(h("tr", {}, h("td", {}, `${RES_INFO[r].icon} ${RES_INFO[r].name}`), h("td.r", {}, num(st.stock[r] || 0)),
      h("td.r" + (trend > 1.25 ? ".bad" : trend < 0.8 ? ".good" : ""), { tip: `Base price ${RES_INFO[r].base}` }, p.toFixed(1)),
      h("td.r.small", {}, `${num((st.prod && st.prod[r]) || 0, 1)} / ${num((st.cons && st.cons[r]) || 0, 1)}`),
      h("td.r", {}, btn("Buy 20", act(() => buyGoods(kid, st.id, r, 20)), { cls: "small" }), " ", btn("Sell 20", act(() => sellGoods(kid, st.id, r, 20)), { cls: "small", disabled: (st.stock[r] || 0) < 20 ? "Not enough in store" : false }))));
  }
  el.appendChild(t);
  return el;
}
export function unitsTable(units, opts = {}) {
  const rows = Object.keys(units).filter((u) => units[u].n > 0);
  if (!rows.length) return h("div.small.muted", {}, "None");
  return h("table.tbl", {}, h("tr", {}, h("th", {}, "Troops"), h("th.r", {}, "Men"), h("th", {}, "Experience")),
    rows.map((u) => h("tr", { tip: `<b>${UNITS[u].name}</b><br>Atk ${UNITS[u].atk} · Def ${UNITS[u].def} · Morale ${UNITS[u].mor}` }, h("td", {}, `${UNIT_ICON[UNITS[u].cls]} ${UNITS[u].name}`), h("td.r", {}, opts.est ? estimate(units[u].n, false).text : num(units[u].n)), h("td", { style: { width: "90px" } }, bar(units[u].xp, 1, "blue")))));
}
function raiseDialog(st) {
  const take = {};
  for (const u in st.garrison) take[u] = st.garrison[u].n;
  const k = PK();
  const gens = courtiers(k.id).filter((c) => c.role !== "child" && !G.s.armies.some((a) => a.commander === c.id));
  let cmd = gens.length ? gens.sort((a, b) => b.skills.mar - a.skills.mar)[0].id : null;
  const rows = Object.keys(st.garrison).map((u) => {
    const out = h("b", {}, take[u]);
    return h("div.row", {}, h("span.grow", {}, UNITS[u].name), h("input.slider", { type: "range", min: 0, max: st.garrison[u].n, value: take[u], style: { width: "160px" }, oninput: (e) => { take[u] = +e.target.value; out.textContent = take[u]; } }), out, h("span.small.muted", {}, "/ " + st.garrison[u].n));
  });
  const m = modal(h("div.col", {}, rows.length ? rows : h("p", {}, "The garrison is empty. Recruit troops first."),
    h("div.row", {}, h("span", {}, "Commander:"), select([["", "— none —"], ...gens.map((c) => [c.id, `${c.name} ${c.dynasty || ""} (martial ${c.skills.mar})`])], cmd ?? "", (v) => (cmd = v === "" ? null : +v))),
    h("p.small.muted", {}, "Troops left behind defend the town. An army in the field needs food and pay; inside your borders it is supplied."),
    h("div.row.end", {}, btn("Cancel", () => m.close()), btn("Raise", () => { const a = raiseArmy(k.id, st, take, cmd); m.close(); if (a) { toast(`${a.name} stands ready.`, "good"); hud.select({ type: "army", id: a.id }); } }, { cls: "gold" }))), { title: "Raise an Army at " + st.name });
}

/* ---------------- armies ---------------- */
function army(a) {
  const k = K(a.kingdom), mine = isPlayer(a.kingdom), seen = mine || a.seen;
  box.append(h("div.ihead", {}, h("img", { src: armsURL(k.arms, 46, 54) }), h("div", {}, h("h2", {}, a.name), h("div.small", {}, kname(a.kingdom) + (a.commander != null ? " · led by " + cname(a.commander) : " · no commander")))));
  const body = h("div.pbody"); box.appendChild(body);
  const size = armySize(a);
  const sup = mine ? supplyStatus(a) : null;
  const SUP = { friendly: "Supplied at home", line: "On a supply line", camp: "Supplied from camp", enemy: "Foraging in enemy land", neutral: "Foraging", sea: "At sea" };
  app(body, h("div.stats2", {},
    stat("Men", estimate(size, seen).text), stat("Morale", seen ? Math.round(avgMorale(a) * 100) + "%" : "?"),
    mine ? stat("Food", Math.round(a.food) + " days") : null, mine ? stat("Supply", SUP[sup] || sup) : null,
    mine ? stat("Speed", armySpeed(a).toFixed(1)) : null, stat("Task", taskText(a))),
  h("div.small", { style: { margin: "4px 0" } }, compText([a])),
  a.title || (a.honours && a.honours.length) ? h("div.honours", { tip: a.title ? "A named army: morale recovers faster and it breaks less badly in defeat." : "Battles this army has won. Three victories earn it a name." },
    a.title ? h("b", {}, `🎖 ${a.title[0].toUpperCase() + a.title.slice(1)} `) : null,
    h("span.small", {}, (a.honours || []).map((n) => "⚔ " + n).join(" · "))) : null,
  seen ? unitsTable(a.units, { est: !mine }) : h("p.small.muted", {}, "Send scouts or a spymaster to learn more."));
  if (!mine) { if (!a.band || hostile(G.s.player.kid, a.kingdom)) body.appendChild(attackBlock(a)); return; }
  const kid = a.kingdom;
  const here = G.s.settlements.find((st) => Math.hypot(st.x + 0.5 - a.x, st.y + 0.5 - a.y) < 1.3);
  const others = G.s.armies.filter((b) => b !== a && b.kingdom === kid && b.fleet == null && Math.hypot(b.x - a.x, b.y - a.y) < 1.5);
  const gens = courtiers(kid).filter((c) => c.role !== "child" && (!G.s.armies.some((x) => x.commander === c.id) || a.commander === c.id));
  app(body, section("Orders",
    h("p.small.muted", {}, "Select the army and right-click the map: a place to march, an enemy town to besiege, an enemy army to attack, one of your fleets to embark."),
    h("div.row", {},
      btn("Halt", act(() => { a.path = null; a.task = { type: "idle" }; })),
      here && ctrl(here) === kid ? btn("Join garrison", () => confirmBox(`Put ${a.name} into the garrison of ${here.name}?`, act(() => garrisonArmy(a, here))), { tip: "Troops in a garrison cost less and defend the town" }) : null,
      btn("Split", () => splitDialog(a)),
      others.length ? btn("Merge", act(() => { for (const b of others) mergeArmies(a, b); })) : null,
      btn("Disband", () => confirmBox(`Disband ${a.name}? The men go home.`, act(() => disband(a))), { cls: "red" })),
    h("div.row", { style: { marginTop: "6px" } }, h("span.small", {}, "Commander:"), select([["", "— none —"], ...gens.map((c) => [c.id, `${c.name} ${c.dynasty || ""} (martial ${c.skills.mar})`])], a.commander ?? "", (v) => { a.commander = v === "" ? null : +v; render(); })),
    h("div.row", { style: { marginTop: "4px" } }, h("span.small", {}, "Stance:"), select([["normal", "Normal"], ["cautious", "Cautious (avoids stronger foes)"], ["aggressive", "Aggressive (seeks battle)"]], a.stance || "normal", (v) => { a.stance = v; }))));
  if (a.siegeId != null) { const sg = G.s.sieges.find((x) => x.id === a.siegeId); if (sg) body.appendChild(section("The siege of " + ST(sg.sid).name, siegeBox(sg))); }
}
function taskText(a) {
  const t = a.task || {};
  if (a.fleet != null) return "Aboard " + (FL(a.fleet) ? FL(a.fleet).name : "ship");
  if (t.type === "siege") return "Marching to besiege " + ST(t.sid).name;
  if (t.type === "besieging") return "Besieging " + ST(t.sid).name;
  if (t.type === "station") return "To " + ST(t.sid).name;
  if (t.type === "intercept") return "Hunting " + (AR(t.target) ? AR(t.target).name : "the enemy");
  if (t.type === "embark") return "Marching to embark";
  if (t.type === "raiding") return "Raiding " + ST(t.sid).name;
  if (a.path && a.pathI < a.path.length - 1) return "Marching";
  return "Holding";
}
function splitDialog(a) {
  const take = {};
  for (const u in a.units) take[u] = Math.floor(a.units[u].n / 2);
  const rows = Object.keys(a.units).map((u) => { const out = h("b", {}, take[u]); return h("div.row", {}, h("span.grow", {}, UNITS[u].name), h("input.slider", { type: "range", min: 0, max: a.units[u].n, value: take[u], style: { width: "160px" }, oninput: (e) => { take[u] = +e.target.value; out.textContent = take[u]; } }), out); });
  const m = modal(h("div.col", {}, h("p.small", {}, "Choose the troops that form the new army."), rows, h("div.row.end", {}, btn("Cancel", () => m.close()), btn("Split", () => { const b = splitArmy(a, take); m.close(); if (b) hud.select({ type: "army", id: b.id }); }, { cls: "gold" }))), { title: "Split " + a.name });
}

/* ---------------- sieges ---------------- */
function siegeBox(sg) {
  const S = siegeSummary(sg), st = S.st;
  const mine = isPlayer(sg.kingdom), defending = isPlayer(ctrl(st));
  const el = h("div");
  el.append(h("div.stats2", {},
    stat("Day of siege", S.days), stat("Besiegers", num(S.att)), stat("Defenders", estimate(S.def, mine ? st.seen || true : true).text),
    stat("Walls", S.breach ? "BREACHED" : Math.round(S.wallPct * 100) + "%"), stat("Food inside", mine && !st.seen ? "?" : Math.round(S.foodDays) + " days"),
    stat("Defenders' morale", Math.round(S.defMor * 100) + "%"), stat("Resupply by sea", S.sea ? "Yes: blockade the port!" : "No")),
  h("div", { style: { margin: "4px 0" } }, bar(S.wallPct, 1, "red")));
  if (Object.keys(S.engines).length) el.appendChild(h("div.small", {}, "Engines: " + Object.entries(S.engines).map(([t, n]) => `${SIEGE_ENGINES[t].name} ×${n}`).join(", ")));
  if (S.build.length) el.appendChild(h("div.small", {}, `Building: ${S.build.map((t) => SIEGE_ENGINES[t].name).join(", ")} (${Math.round(S.work)}/${SIEGE_ENGINES[S.build[0]].work} work, ${S.rate.toFixed(1)}/day)`));
  if (mine) {
    el.appendChild(h("div.bgrid", { style: { marginTop: "6px" } }, Object.keys(SIEGE_ENGINES).map((t) => {
      const d = SIEGE_ENGINES[t];
      return h("div.bcard", { tip: `<b>${d.name}</b><br>${d.desc}<br>${d.work} work`, onclick: act(() => orderEngine(sg.kingdom, sg, t)) }, h("b", {}, d.name), h("div.cost", {}, costText({ wood: d.wood, stone: d.stone, iron: d.iron, tools: d.tools })));
    })));
    const ae = assaultError(sg);
    el.appendChild(h("div.row", { style: { marginTop: "8px" } },
      btn("⚔ Storm the walls", () => hud.app.startAssault(sg), { cls: "red", disabled: ae || false, tip: "Lead the assault on the 3D battlefield" }),
      btn("Auto-assault", act(() => assault(sg)), { disabled: ae || false, tip: "Let the commander lead the assault" }),
    ));
    // the parley: what the garrison is offered, and how likely they are to take it
    el.appendChild(h("div.small", { style: { marginTop: "8px" } }, h("b", {}, "Parley with the garrison"), " · each refusal stiffens them"));
    el.appendChild(h("div.row", { style: { flexWrap: "wrap" } }, Object.entries(TERMS).map(([k, t]) => btn(`${t.name} (${Math.round(termsChance(sg, k) * 100)}%)`, () => {
      const r = offerTerms(sg, k);
      toast(r.ok ? `${st.name} opens its gates!` : `The garrison refuses (chance was ${Math.round(r.chance * 100)}%).`, r.ok ? "good" : "warn");
      hud.refresh(); if (cur && cur.type === "army" && !AR(cur.id)) closeInspector(); else render();
    }, { cls: "small", tip: t.desc + (k === "ransom" ? ` Ransom: about ${ransomOf(st)} gold.` : "") + " Better odds when they starve, are breached or demoralised." }))));
  }
  if (defending) {
    el.appendChild(h("p.small", {}, "Your town is besieged! Raise a relief army, send a fleet to break any blockade, or act from within the walls:"));
    const se = sallyError(sg), price = buyOffPrice(sg);
    el.appendChild(h("div.row", { style: { flexWrap: "wrap" } },
      btn("⚔ Sally out", act(() => orderSally(sg)), { cls: "small red", disabled: se || false, tip: "The garrison attacks the siege camp. Victory burns their engines; defeat costs men and heart." }),
      btn(sg.ration ? "Restore full rations" : "Put the town on rations", () => { setRation(sg, !sg.ration); render(); }, { cls: "small" + (sg.ration ? " on" : ""), tip: "Rations make the food last much longer, but wear down the garrison's morale and the townsfolk's mood." }),
      btn(`Buy them off (${num(price)} gold)`, act(() => buyOff(sg)), { cls: "small gold", disabled: K(ctrl(st)).gold < price, tip: "Pay the besiegers to leave. The price rises when they are winning. Counts toward their war score." })));
  }
  if (mine || defending) {
    // more men for the siege lines, or a relief army for a town of ours under siege
    const pool = freeArmies(G.s.player.kid, st.x, st.y).filter((x) => x.siegeId !== sg.id);
    const pick = { id: pool[0] ? pool[0].id : null };
    el.appendChild(h("div.small", { style: { marginTop: "8px" } }, h("b", {}, mine ? "Request reinforcements" : "Send a relief army")));
    el.appendChild(pool.length ? h("div.row", { style: { flexWrap: "wrap", gap: "6px" } },
      select(pool.map((x) => [x.id, `${x.name} · ${num(armySize(x))} men · ${daysTo(x, st.x, st.y)}d`]), pick.id, (v) => (pick.id = +v)),
      btn(mine ? "📯 Send to the siege" : "📯 March to relieve it", act(() => reinforce(sg, AR(pick.id))), { cls: "small gold", tip: mine ? "The army marches to the siege lines and joins them" : "The army marches on the besiegers" }),
      btn("Recruit more", () => { const cap = ST(PK().capital ?? st.id); hud.select({ type: "settlement", id: cap.id }); tab = "recruit"; render(); }, { cls: "small" }))
      : h("div.row", {}, h("span.small.muted", {}, "No free army. "), btn("Raise one", () => { const cap = ST(PK().capital ?? st.id); hud.select({ type: "settlement", id: cap.id }); raiseDialog(cap); }, { cls: "small" })));
  }
  if (S.log.length) el.appendChild(h("div.small.muted", { style: { marginTop: "6px", maxHeight: "110px", overflow: "auto" } }, S.log.slice(-8).reverse().map((l) => h("div", {}, l))));
  return el;
}

/* ---------------- warfare from the map ---------------- */
const wt = (label, value, sub) => h("div.wtile", {}, h("span", {}, label), h("b", {}, value), sub ? h("small", {}, sub) : null);
const WALLS = ["none", "palisade", "stone", "great", "mighty"];
const pickArmy = {};
/* An enemy (or foreign) town: who rules it and how strong they are, and the one or two buttons that
   take you from peace to a siege: declare war, then send an army. */
function warBlock(st, sg) {
  const pk = G.s.player.kid, o = ctrl(st), B = realmBrief(o, pk), war = atWar(pk, o);
  const ratio = B.strength / Math.max(1, B.ours);
  const seen = st.seen;
  const el = h("div.warblock" + (war ? ".atwar" : ""));
  el.append(h("div.row", { style: { flexWrap: "nowrap", alignItems: "center", gap: "8px" } },
    h("img", { src: armsURL(B.k.arms, 34, 40) }),
    h("div.grow", {}, h("b", {}, B.k.name), h("div.small", {}, `${B.ruler ? cname(B.ruler.id) : "no ruler"}${B.overlord != null ? " · vassal of " + kname(B.overlord) : ""}`)),
    h("span.chip" + (B.relation < -20 ? ".bad" : B.relation > 20 ? ".good" : ""), { tip: "Their opinion of you" }, (B.relation > 0 ? "+" : "") + B.relation),
    war ? h("span.chip.bad", {}, "⚔ AT WAR") : null),
  h("div.wtiles", {},
    wt("Territory", `${B.towns.length} settlements`, `${B.cities} cities · ${B.castles} castles · ${num(B.land)} people`),
    wt("Strength", num(B.strength), `×${ratio.toFixed(1)} yours`),
    wt("Field armies", `${B.armies}`, `≈${num(B.field)} men`),
    wt("Treasury", `≈${num(Math.round(B.gold / 100) * 100)}`, `recruits ${num(B.manpower)}`),
    wt("Fortifications", `${B.walled} walled`, `average ${WALLS[Math.round(B.walls)]}`),
    wt("Alliances", B.allies.length ? B.allies.map(kname).join(", ") : "none", B.vassals.length ? `${B.vassals.length} vassals` : "")),
  h("div.small", { style: { margin: "4px 0" } }, h("b", {}, `${st.name}: `), `walls ${WALLS[wallLevel(st)]}${st.wallDmg > 0.05 ? ` (${Math.round(st.wallDmg * 100)}% broken)` : ""} · garrison ${estimate(garrisonSize(st), seen).text} · food ${seen && st.foodNeed ? Math.round(st.stock.food / st.foodNeed) + " days" : "?"}${st.coastal ? " · port: can be supplied by sea" : ""}`));
  if (!war) {
    const e = quickWarError(pk, st);
    el.append(h("div.row", { style: { gap: "6px" } },
      btn("⚔ Declare War", () => {
        const e2 = quickWarError(pk, st); if (e2) return toast(e2, "bad");
        const k = PK(), trucep = k.truces[o] > G.s.day;
        confirmBox(`Declare war on ${B.k.name} for ${st.name}?${trucep ? " You have a truce: breaking it costs legitimacy and infamy." : ""}${k.naps.includes(o) ? " You will break your pact." : ""}${B.allies.length ? ` Their allies (${B.allies.map(kname).join(", ")}) may join them.` : ""} Once war is declared you can besiege their towns at once.`,
          act(() => quickWar(pk, st)), { yes: "To war!", title: "Declare War" });
      }, { cls: "red big", disabled: e || false, tip: `War to conquer ${st.name}. Ratio of strength ×${ratio.toFixed(1)}.` }),
      btn("Other war aims…", () => openPanel("diplomacy", { dip: o }), { cls: "small", tip: "Subjugation, tribute, and all the treaties" })));
    return el;
  }
  // at war: choose an army, choose how, go
  const pool = freeArmies(pk, st.x, st.y);
  const key = "s" + st.id;
  if (!pool.some((a) => a.id === pickArmy[key])) pickArmy[key] = pool[0] ? pool[0].id : null;
  const a = AR(pickArmy[key]);
  const w = warBetween(pk, o);
  const coming = G.s.armies.filter((x) => x.kingdom === pk && x.task && (x.task.type === "siege" || x.task.type === "besieging") && x.task.sid === st.id);
  if (coming.length) el.append(h("div.small.good", {}, coming.map((x) => `${x.task.type === "besieging" ? "⚔ Besieging" : "🐴 Marching here"}: ${x.name} (${num(armySize(x))}${x.task.type === "siege" ? `, ${daysTo(x, st.x, st.y)} days` : ""})`).join(" · ")));
  el.append(pool.length ? h("div.row", { style: { gap: "6px", flexWrap: "wrap" } },
    select(pool.map((x) => [x.id, `${x.name} · ${num(armySize(x))} men · ${daysTo(x, st.x, st.y)} days away`]), pickArmy[key], (v) => { pickArmy[key] = +v; render(); }),
    btn(sg && isPlayer(sg.kingdom) ? "⚔ Join the siege" : "⚔ Besiege", act(() => { const e = besiege(a, st); if (!e) toast(`${a.name} marches on ${st.name}.`, "good"); return e; }), { cls: "red", disabled: besiegeError(a, st) || false, tip: "March straight there and dig in. The siege starts the day it arrives." }),
    btn("🗺 Plan an invasion", () => openPanel("war", { war: "plan", plan: { target: st.id, armies: a ? [a.id] : [], staging: PK().capital, mode: "land", fleet: null, landing: null, name: "" } }), { tip: "Assemble several armies, march overland or land from the sea, then besiege" }),
    st.coastal ? btn("⛵ By sea", () => openPanel("war", { war: "plan", plan: { target: st.id, armies: a ? [a.id] : [], staging: PK().capital, mode: "sea", fleet: null, landing: null, name: "" } }), { cls: "small", tip: "An amphibious landing on a beach near the town" }) : null)
    : h("div.row", {}, h("span.small.muted", {}, "No army free to send. "), btn("Raise an army", () => { const cap = ST(PK().capital); if (cap) { hud.select({ type: "settlement", id: cap.id }); raiseDialog(cap); } }, { cls: "small gold" })),
  w ? h("div.row", { style: { gap: "6px", marginTop: "4px" } }, h("span.small", {}, `War score ${Math.round(w.attackers.includes(pk) ? w.score : -w.score)}`), btn("🕊 Negotiate peace", () => openPanel("diplomacy", { dip: o }), { cls: "small" }), btn("War Command", () => openPanel("war", { war: "command" }), { cls: "small" })) : null);
  return el;
}
/* an enemy host on the map: send one of ours after it */
function attackBlock(t) {
  const pk = G.s.player.kid, el = h("div.warblock" + (hostile(pk, t.kingdom) ? ".atwar" : ""));
  if (!hostile(pk, t.kingdom)) {
    el.append(h("div.small.muted", {}, `You are not at war with ${kname(t.kingdom)}. `), btn("Declare war in Diplomacy", () => openPanel("diplomacy", { dip: t.kingdom }), { cls: "small" }));
    return el;
  }
  const pool = freeArmies(pk, t.x, t.y), key = "a" + t.id;
  if (!pool.some((a) => a.id === pickArmy[key])) pickArmy[key] = pool[0] ? pool[0].id : null;
  const a = AR(pickArmy[key]);
  el.append(h("b", {}, "⚔ Attack this army"),
    pool.length ? h("div.row", { style: { gap: "6px", flexWrap: "wrap", marginTop: "4px" } },
      select(pool.map((x) => [x.id, `${x.name} · ${num(armySize(x))} men · ${daysTo(x, t.x, t.y)}d`]), pickArmy[key], (v) => { pickArmy[key] = +v; render(); }),
      btn("⚔ Attack", act(() => { const e = attackArmy(a, t); if (!e) toast(`${a.name} rides to bring ${t.name} to battle.`, "good"); return e; }), { cls: "red", disabled: attackArmyError(a, t) || false, tip: "Hunt the enemy down. When the armies meet you choose how to fight, or command the battle yourself." }))
      : h("div.small.muted", {}, "No army free to send."));
  return el;
}
/* a town we have taken but that the treaty has not yet given us */
function occupationBlock(st) {
  const pk = G.s.player.kid, k = PK();
  const gens = courtiers(pk).filter((c) => c.role !== "child" && c.id !== k.ruler);
  const ae = annexError(pk, st), w = warBetween(pk, st.owner);
  return section("🏴 Occupied territory",
    h("p.small.muted", {}, `${st.name} is held by your soldiers but is still ${kname(st.owner)}'s by right. It pays you half its taxes. Annex it, or have it ceded in the peace, to make it fully yours: then you can build, recruit and grant it to a noble.`),
    h("div.row", {}, h("span.small", {}, "Military governor:"), select([["", "— none —"], ...gens.map((c) => [c.id, `${c.name} ${c.dynasty || ""} (martial ${c.skills.mar})`])], st.occGov ?? "", (v) => { setOccGovernor(st, v === "" ? null : +v); render(); }, { tip: "Each month he holds it, unrest falls" })),
    h("div.row", { style: { flexWrap: "wrap", gap: "4px", marginTop: "4px" } }, Object.entries(OCC_ACTS).map(([id, d]) => {
      const e = occError(pk, st, id), c = d.cost(st);
      return btn(`${d.icon} ${d.name}${c ? ` · ${c}🪙` : ""}`, act(() => occAct(pk, st, id)), { cls: "small", tip: d.desc, disabled: e ? `${d.desc} (${e})` : false });
    })),
    h("div.row", { style: { gap: "6px", marginTop: "6px" } },
      btn(`👑 Annex it (${settlementValue(st)} war score)`, () => confirmBox(`Make ${st.name} part of your realm now? It spends ${settlementValue(st)} war score, adds infamy, and ${kname(st.owner)} will not forget it.`, act(() => annex(pk, st))), { cls: "gold", disabled: ae || false, tip: "Spend war score to take it outright, without waiting for a treaty" }),
      w ? btn("Demand it in the peace", () => openPanel("diplomacy", { dip: st.owner, terms: { war: w.id, cede: [st.id], gold: 0, vassal: false, tribute: false } }), { cls: "small" }) : null));
}

/* ---------------- fleets ---------------- */
function fleet(f) {
  const k = K(f.kingdom), mine = isPlayer(f.kingdom);
  box.append(h("div.ihead", {}, h("img", { src: armsURL(k.arms, 46, 54) }), h("div", {}, h("h2", {}, f.name), h("div.small", {}, kname(f.kingdom) + (f.admiral != null ? " · Admiral " + cname(f.admiral) : "")))));
  const body = h("div.pbody"); box.appendChild(body);
  const cap = capacity(f), ld = loaded(f);
  app(body, h("div.stats2", {},
    stat("Ships", fleetSize(f)), stat("Strength", num(fleetPower(f))),
    mine ? stat("Condition", Math.round(f.condition * 100) + "%") : null, mine ? stat("Supplies", Math.round(f.supplies) + " days") : null,
    stat("Troops aboard", `${num(ld.troops)} / ${num(cap.troops)}`), stat("Horses", `${num(ld.horses)} / ${num(cap.horses)}`),
    stat("Task", f.task.type === "blockade" ? "Blockading " + ST(f.task.sid).name : f.docked != null ? "Docked at " + ST(f.docked).name : f.path && f.pathI < f.path.length - 1 ? "Sailing" : f.task.type)),
  h("table.tbl", {}, Object.keys(f.ships).filter((t) => f.ships[t].n > 0).map((t) => h("tr", {}, h("td", {}, SHIPS[t].name), h("td.r", {}, f.ships[t].n), h("td", { style: { width: "90px" } }, bar(f.ships[t].hp, 1, "green"))))));
  if (f.cargo.length) body.appendChild(section("Aboard", f.cargo.map(AR).filter(Boolean).map((a) => h("div.card.click", { onclick: () => hud.select({ type: "army", id: a.id }) }, h("h4", {}, a.name), h("div.small", {}, compText([a]))))));
  if (!mine) return;
  const le = landError(f);
  const near = G.s.armies.filter((a) => a.kingdom === f.kingdom && a.fleet == null && Math.hypot(a.x - f.x, a.y - f.y) < 2.6);
  const gens = courtiers(f.kingdom).filter((c) => c.role !== "child");
  app(body, section("Orders",
    h("p.small.muted", {}, "Right-click the sea to sail, an enemy port to blockade, your port to dock, a beach to land the army aboard, an enemy fleet to attack."),
    h("div.row", {},
      btn("Halt", act(() => { f.path = null; f.task = { type: "idle" }; })),
      f.cargo.length ? btn("Land army here", act(() => { const r = landErrorOr(f); return r; }), { disabled: le || false, cls: "gold" }) : null,
      near.map((a) => btn("Embark " + a.name, act(() => embark(a, f)), { cls: "small", disabled: embarkError(a, f) || false })),
      btn("Scuttle", () => confirmBox(`Scuttle ${f.name}? The ships are lost.`, act(() => scuttle(f))), { cls: "red small" })),
    h("div.row", { style: { marginTop: "6px" } }, h("span.small", {}, "Admiral:"), select([["", "— none —"], ...gens.map((c) => [c.id, `${c.name} ${c.dynasty || ""} (seamanship ${c.skills.sea})`])], f.admiral ?? "", (v) => { f.admiral = v === "" ? null : +v; render(); }))));
}
function landErrorOr(f) {
  const r = landArmy(f, f.x, f.y);
  if (typeof r === "string") return r;
  toast(r && r.battle ? "The landing is contested! Our men fight their way up the beach." : "The army wades ashore and digs a beachhead camp.", r && r.battle ? "war" : "good");
  return null;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
