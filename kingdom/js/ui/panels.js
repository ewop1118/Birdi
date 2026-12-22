/* Sovereign · ui/panels.js
   The great panels behind the sidebar: Realm, Court, Economy, Army, Navy, Diplomacy, War and the
   Chronicle. Each one reads the live state and acts through the simulation's own functions. */
import { greeting, answer, ambition, temperament } from "../data/voices.js";
import { G, K, ST, CH, AR, FL, PK, PC, ctrl, isPlayer, hostile, kname, cname, atWar, ageOf, dateStr, shortDate, ownedBy, heldBy, living, warBetween, rulerTitle } from "../sim/state.js";
import { LAWS, COUNCIL, RES, RES_INFO, UNITS, UNIT_ORDER, SHIPS, TRAITS } from "../data/defs.js";
import { lawChangeError, changeLaw, setTax, councilSeats, appoint, demesne, demesneLimit, vassalLords, proclaimError, proclaimKingdom, empireError, proclaimEmpire } from "../sim/realm.js";
import { courtiers, heirs, opinion, skill, memories, SKILLS } from "../sim/chars.js";
import { realmStock, balance, takeLoan, repayLoan, loanLimit, routeInfo, routeError, maxRoutes, openRoute, closeRoute, garrisonSize, lawVal } from "../sim/economy.js";
import { armySize, avgMorale, supplyStatus, power } from "../sim/military.js";
import { fleetSize, capacity, loaded, fleetPower } from "../sim/naval.js";
import { relation, relationReasons, strength, evalAlliance, evalTrade, evalNap, evalVassalize, evalTribute, evalMarriage, makeAlliance, breakAlliance, makeTrade, makeNap, sendGift, makeVassal, demandTribute, arrangeMarriage, eligible, GOALS, goalText, warError, declareWar, evalPeace, makePeace, whitePeace, termsCost, settlementValue, borders } from "../sim/diplomacy.js";
import { ethosOf } from "../sim/identity.js";
import { inGoldenAge, goldenTests, GOLDEN_NEED } from "../sim/goldenage.js";
import { DECREES, decreeError, proclaim, decreeCostText } from "../sim/decrees.js";
import { CHARTERS } from "../sim/charters.js";
import { MEDIATE_COST, STIR_COST, mediateError, mediateFeud, stirError, stirFeud, stirChance } from "../sim/intrigue.js";
import { bestTerms } from "../sim/ai.js";
import { brief, createCampaign, cancelCampaign, beachesNear } from "../sim/campaign.js";
import { siegeOf, siegeSummary, assaultError, assault } from "../sim/siege.js";
import { freeArmies, daysTo, besiege, besiegeError, attackArmy, attackArmyError, reinforce, quickWar, quickWarError, warProgress, realmBrief } from "../sim/warcommand.js";
import { inspectTab } from "./inspector.js";
import { wallLevel } from "../sim/city.js";
import { h, btn, clear, num, signed, bar, stat, section, tabs, toast, modal, confirmBox, promptBox, select, slider } from "./dom.js";
import { armsURL } from "./heraldry.js";
import { portraitSVG } from "./portrait.js";
import { compText, titleOf } from "./hud.js";
import { journalPanel } from "./adventure.js";
import { lawsSection } from "./laws.js";
import { dynastyBlock, openMatch } from "./dynasty.js";

let panel = null, current = null, sub = {};
const hud = () => window.__sov.hud;

export function currentPanel() { return current; }
export function closePanel() { if (panel) panel.remove(); panel = null; current = null; markSide(); }
export function openPanel(id, opts = {}) { current = id; Object.assign(sub, opts); if (G.s && G.s.guide) G.s.guide[id] = true; render(); markSide(); }
export function refreshPanel() { if (current && panel && document.body.contains(panel) && !panel.matches(":hover")) render(); }
function markSide() { for (const b of document.querySelectorAll(".sbtn")) b.classList.toggle("on", b.dataset.p === current); }

const TITLES = { realm: "The Realm", court: "The Court", economy: "Treasury & Trade", military: "The Army", navy: "The Navy", diplomacy: "Diplomacy", war: "War Room", chronicle: "The Chronicle", journal: "Journal" };
/* the news of the realm and the world, the decisions you have taken, and the matters still open */
const NEWS_CATS = [["all", "All"], ["Politics", "Political"], ["Military", "Military"], ["Economy", "Economic"], ["Naval", "Naval"], ["World", "Foreign"], ["People", "People"]];
const STYLE_CAT = { royal: "Politics", military: "Military", economic: "Economy", naval: "Naval", road: "People", civic: "People" };
function newsTab(el) {
  const ev = G.s.events, cat = sub.newsCat || "all";
  // matters still open: sequels you know are coming, and envoys waiting to be heard
  const open = (ev.chains || []).filter((c) => c.note).map((c) => h("div.ce.open", {}, h("span.cd", {}, "⏳"), c.note));
  for (const q of ev.queue || []) { const k = q.ctx && K(q.ctx.from ?? q.ctx.kid); if (k) open.push(h("div.ce.open", {}, h("span.cd", {}, "📯"), `An envoy from ${k.name} waits to be received (${q.id.replace(/^ai_|_/g, " ").trim()}).`)); }
  if (open.length) el.appendChild(section("Unresolved matters", h("div.chron", {}, open)));
  el.appendChild(h("div.row", { style: { gap: "4px", flexWrap: "wrap", margin: "6px 0" } }, NEWS_CATS.map(([id, l]) => btn(l, () => { sub.newsCat = id; render(); }, { cls: "small" + (cat === id ? " on" : "") }))));
  // decisions taken: click one to read the whole page again
  const hist = (ev.hist || []).filter((x) => cat === "all" || STYLE_CAT[x.cat] === cat || (cat === "World" && x.cat === "road")).slice().reverse();
  el.appendChild(section(`Your decisions · ${hist.length}`, hist.length ? h("div.chron", {}, hist.slice(0, 60).map((x) => h("div.ce.dec", { onclick: () => reread(x), tip: "Read it again" }, h("span.cd", {}, shortDate(x.day)), h("b", {}, x.title), x.choice ? ` — you chose: ${x.choice}` : "", x.tier === "major" ? " ✦" : ""))) : h("p.small.muted", {}, "Nothing has been laid before you yet.")));
  const news = G.s.chronicle.filter((e) => e.kind === "news" && (cat === "all" || e.cat === cat || (cat === "People" && e.cat === "Seasons") || (cat === "Politics" && e.cat === "Diplomacy"))).slice(-80).reverse();
  el.appendChild(section("News", news.length ? h("div.chron", {}, news.map((e) => h("div.ce." + e.kind, {}, h("span.cd", {}, shortDate(e.day)), e.text))) : h("p.small.muted", {}, "No news yet: merchants, messengers and travellers will bring it.")));
}
function reread(x) {
  modal(h("div", {}, h("div.event-cat", {}, shortDate(x.day)), h("div.event-text", {}, x.text || ""), x.choice ? h("p", {}, h("b", {}, "You chose: "), x.choice) : null, x.out ? h("p.small", {}, x.out) : null), { title: x.title });
}
const WIDE = new Set(["diplomacy", "war", "economy", "court", "journal"]);
function render() {
  const scroll = panel ? panel.querySelector(".pbody")?.scrollTop : 0;
  if (panel) panel.remove();
  const body = h("div.pbody");
  panel = h("div.panel.parch" + (WIDE.has(current) ? ".wide" : ""), {}, h("div.phead", {}, h("h2", {}, TITLES[current])), body, h("button.x", { onclick: closePanel }, "✕"));
  document.getElementById("ui").appendChild(panel);
  try { ({ realm, court, economy, military, navy, diplomacy, war, chronicle, journal: (el) => journalPanel(el, sub, render) })[current](body); }
  catch (e) { console.error(e); body.appendChild(h("p.bad", {}, "This panel hit an error: " + e.message)); }
  body.scrollTop = scroll || 0;
}
const rerender = () => { hud().refresh(); render(); };
const act = (fn, ok) => () => { const e = fn(); if (e) toast(e, "bad"); else if (ok) toast(ok, "good"); rerender(); };
// like el.append, but skipping the null/false left by conditional parts (append would print "null")
const app = (el, ...k) => el.append(...k.flat().filter((x) => x != null && x !== false && x !== ""));
const costText = (c, mult = 1) => Object.entries(c).filter(([, v]) => v).map(([r, v]) => `${r === "gold" ? "🪙" : RES_INFO[r].icon} ${num(v * mult)}`).join(" ");
const portrait = (c, size = 64, extra = {}) => { const k = c.kingdom != null ? K(c.kingdom) : null; const rank = k && k.ruler === c.id ? (k.rank === "king" && /^Republic of/.test(k.name) ? "doge" : k.rank) : null; return h("div.portrait-box", { style: { width: size + "px", height: size * 1.1667 + "px" }, html: portraitSVG(c, { age: ageOf(c), color: k ? k.color : "#555", color2: k ? k.color2 : "#ccc", rank, wounded: c.wounds > 0, armor: extra.armor, role: k && k.council ? (Object.entries(k.council).find(([, id]) => id === c.id) || [])[0] : null }) }); };

/* ---------------- realm ---------------- */
function realm(el) {
  const k = PK(), c = PC();
  el.append(h("div.row", { style: { alignItems: "flex-start" } },
    h("img", { src: armsURL(k.arms, 80, 96), style: { height: "96px" } }),
    h("div.grow", {}, h("h3", { style: { marginTop: 0 } }, k.name), h("div", {}, `${c.name} ${c.dynasty || ""}${c.byname ? " " + c.byname : ""}, ${titleOf(k, c)} · age ${ageOf(c)}`),
      h("div.stats2", {}, stat("Authority", Math.round(k.authority), "Needed to pass laws and keep lords in line"), stat("Legitimacy", Math.round(k.legitimacy), "How rightful your rule seems"),
        stat("Renown", Math.round(c.renown || 0), "Fame from battles, building and diplomacy. Needed for a crown."), stat("Infamy", Math.round(k.infamy), "Aggressive expansion: high infamy unites others against you"),
        stat("War weariness", Math.round(k.exhaustion) + "%"), stat("Settlements", ownedBy(k.id).length))),
    portrait(c, 84)));
  el.appendChild(lineOf(k, c));
  // crown
  if (k.rank === "count" || k.rank === "duke") {
    const e = proclaimError(k);
    el.appendChild(section("A Crown", h("p.small", {}, "Proclaim a kingdom: a royal title, more council seats, more authority, and respect abroad."),
      btn("👑 Proclaim a Kingdom", () => crownDialog(k), { cls: "gold", disabled: e || false })));
  } else if (k.rank === "king") {
    const e = empireError(k);
    el.appendChild(section("An Empire", btn("Proclaim an Empire", () => promptBox("Name your empire", k.name.replace(/^Kingdom/, "Empire"), (n) => { const er = proclaimEmpire(k, n); if (er) toast(er, "bad"); rerender(); }), { cls: "gold", disabled: e || false })));
  }
  if (k.overlord != null) el.appendChild(section("Liege", h("p.small", {}, `You are a vassal of ${kname(k.overlord)} and pay 15% of your income in tribute. You share their wars. Seek independence through Diplomacy → declare war for independence.`)));
  // taxes
  const taxOut = h("b", {}, Math.round(k.taxRate * 100) + "%");
  el.appendChild(section("Taxation", h("div.row", {}, h("span", {}, "Tax rate"), h("div.grow", {}, slider(0, 35, 1, Math.round(k.taxRate * 100), (v) => { setTax(k, v / 100); taxOut.textContent = v + "%"; })), taxOut),
    h("p.small.muted", {}, "Higher taxes fill the treasury but lower happiness; unhappy towns grow restless and may revolt.")));
  // the golden age: a goal to steer toward, or the good years themselves
  {
    const g = k.golden || { n: 0 };
    if (inGoldenAge(k)) el.appendChild(section("✨ " + g.name.replace(/^the /, "The "), h("p.small", {}, `Trade +15%, taxes +10%, faster growth and +4 happiness in every town for another ${Math.ceil((g.until - G.s.day) / 360)} years.`)));
    else el.appendChild(section("Towards a golden age", h("p.small.muted", {}, `Keep the realm content, at peace and rightfully ruled for ${GOLDEN_NEED} months together and it enters a golden age of ten years: more trade, taxes, growth and happiness.`),
      h("div.row", {}, h("span.small", { style: { width: "130px", flex: "none" } }, `${g.n || 0} of ${GOLDEN_NEED} months`), h("div.grow", {}, bar(g.n || 0, GOLDEN_NEED))),
      h("div.small", {}, goldenTests(k).map(([t, ok]) => h("span.chip" + (ok ? "" : ".bad"), {}, `${ok ? "✓" : "✗"} ${t}`)))));
  }
  // royal decrees: realm-wide acts with a price and a year's wait
  el.appendChild(section("Royal decrees", h("p.small.muted", {}, "Acts of the crown that reach every town at once. Each has a price, and the same decree can't be cried again for a year."),
    h("div.col", {}, Object.entries(DECREES).map(([id, d]) => {
      const e = decreeError(k, id);
      return h("div.row", { style: { alignItems: "center", gap: "8px", marginBottom: "4px" } },
        btn(`${d.icon} ${d.name}`, act(() => proclaim(k, id)), { cls: "small", disabled: e || false, tip: d.desc }),
        h("span.small" + (e ? ".muted" : ""), { style: { flex: "1" } }, e ? e : `${d.desc} Costs ${decreeCostText(k, id)}.`));
    }))));
  // laws, the bill before the council, and the record of legislation
  el.appendChild(lawsSection(k, { portrait, rerender }));
  // council
  const pool = courtiers(k.id).filter((x) => x.id !== k.ruler);
  const coun = section("The Council", h("p.small.muted", {}, k.rank === "count" ? "A count keeps three councillors; a duke five; a king all six." : ""));
  for (const seat of councilSeats(k)) {
    const d = COUNCIL[seat], cur = CH(k.council[seat]);
    coun.appendChild(h("div.row", { style: { marginBottom: "4px" }, tip: d.desc },
      h("b", { style: { width: "120px" } }, d.name),
      select([["", "— vacant —"], ...pool.map((x) => [x.id, `${x.name} ${x.dynasty || ""} (${SKILLS[d.skill].slice(0, 3)} ${skill(x, d.skill)})`])], cur ? cur.id : "", (v) => { appoint(k, seat, v === "" ? null : +v); rerender(); }),
      cur ? h("span.small", {}, `skill ${skill(cur, d.skill)} · opinion ${opinion(cur.id, k.ruler)}`) : null));
  }
  el.appendChild(coun);
  // holdings and vassals
  const dem = demesne(k);
  el.appendChild(section("Holdings",
    h("p.small", {}, `Your demesne: ${dem.length} of ${Math.floor(demesneLimit(k))} you can rule directly. Beyond that, grant land to lords (open a town and choose Lordship).`),
    h("table.tbl", {}, ownedBy(k.id).map((st) => h("tr.click", { onclick: () => hud().focus({ sid: st.id }) }, h("td", {}, (k.capital === st.id ? "♛ " : "") + st.name), h("td.small", {}, st.type), h("td.small", {}, st.holder != null ? cname(st.holder) : "demesne"), h("td.r.small", {}, num(st.pop)), h("td.r.small" + (st.unrest > 30 ? ".bad" : ""), {}, Math.round(st.unrest) + "% unrest"))))));
  if (k.faction) el.appendChild(section("⚠ A faction stirs", h("p.small.bad", {}, `${cname(k.faction.leader)} leads ${k.faction.members.length} discontented lords demanding ${k.faction.demand}. Their strength is ${Math.round(k.faction.ratio * 100)}% of yours. Win them over with gifts, land and offices, or prepare for war.`)));
  // succession
  const hs = heirs(k.id).slice(0, 4);
  el.appendChild(section("Succession", h("p.small", {}, `Law: ${LAWS.succession.opts[k.laws.succession].name}.`),
    hs.length ? h("div.row", {}, hs.map((x, i) => h("div.card", { style: { width: "120px", textAlign: "center" } }, portrait(x, 60), h("div.small", {}, `${i + 1}. ${x.name}`), h("div.small.muted", {}, `age ${ageOf(x)}`)))) : h("p.small.bad", {}, "You have no heir! If you die without one, your house ends. Marry and have children (Diplomacy → marriage).")));
}
function crownDialog(k) {
  const name = h("input.inp", { value: k.name.replace(/^(County|Duchy|Jarldom) of/, "Kingdom of") });
  const m = modal(h("div.col", {}, h("p", {}, "The bishops are ready, the crown is forged. What shall your kingdom be called?"), name,
    h("div.row.end", {}, btn("Not yet", () => m.close()), btn("Crown me", () => { const e = proclaimKingdom(k, name.value.trim(), null, null, null, null); m.close(); if (e) toast(e, "bad"); else toast("Long live the King!", "good"); rerender(); }, { cls: "gold" }))), { title: "Coronation" });
}

/* ---------------- court ---------------- */
function court(el) {
  const k = PK();
  const list = G.s.chars.filter((c) => c.alive && c.kingdom === k.id).sort((a, b) => (b.id === k.ruler) - (a.id === k.ruler) || (a.role === "child") - (b.role === "child") || b.renown - a.renown);
  el.append(dynastyBlock(k, { portrait, charSheet, rerender }));
  el.append(h("p.small", {}, "Your family, your lords and your knights. Their skills make better councillors, generals and governors; their opinion of you decides whether they serve or plot."),
    h("div.bgrid", { style: { gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))" } }, list.map((c) => {
      const op = c.id === k.ruler ? null : opinion(c.id, k.ruler);
      const job = jobOf(c, k);
      return h("div.card.click", { onclick: () => charSheet(c) }, h("div.row", { style: { flexWrap: "nowrap" } }, portrait(c, 48), h("div", {},
        h("b", {}, c.name), h("div.small", {}, `${c.dynasty || ""} · ${ageOf(c)}`), h("div.small.muted", {}, job),
        op != null ? h("div.small" + (op < -10 ? ".bad" : op > 20 ? ".good" : ""), {}, `Opinion ${op > 0 ? "+" : ""}${op}`) : h("div.small.good", {}, "You"))));
    })));
}
function jobOf(c, k) {
  if (c.id === k.ruler) return titleOf(k, c);
  for (const s in k.council) if (k.council[s] === c.id) return COUNCIL[s].name;
  const st = G.s.settlements.find((x) => x.holder === c.id); if (st) return "Lord of " + st.name;
  const a = G.s.armies.find((x) => x.commander === c.id); if (a) return "Commands " + a.name;
  const g = G.s.settlements.find((x) => x.governor === c.id); if (g) return "Governor of " + g.name;
  if (c.role === "child") return "Child";
  if (c.spouse != null && CH(c.spouse).id === k.ruler) return "Consort";
  return "Courtier";
}
/* the line of rulers, the living one last */
function lineOf(k, c) {
  const yrs = (a, b) => { const n = Math.max(0, Math.round((b - a) / 360)); return n < 1 ? "less than a year" : n === 1 ? "a year" : `${n} years`; };
  const rows = (k.line || []).slice(-8).map((r) => h("div.line-r", {}, h("span.line-n", {}, `${r.name}${r.byname ? " " + r.byname : ""}`), h("span.small.muted", {}, r.from != null ? `reigned ${yrs(r.from, r.to)}, died ${r.how}` : `died ${r.how}`)));
  rows.push(h("div.line-r.now", {}, h("span.line-n", {}, `${c.name}${c.byname ? " " + c.byname : ""}`), h("span.small", {}, c.reignFrom != null ? `reigning ${yrs(c.reignFrom, G.s.day)}` : "reigning")));
  return section(`The line of House ${c.dynasty || k.dynasty || ""}`.trim(), h("div.line", {}, rows), (k.line || []).length ? null : h("p.small.muted", {}, "The chroniclers keep the names of every ruler and what the people called them. Yours is the first page."));
}
/* the deeds of a reign, and the name they have earned (or will) */
const DEED_LABEL = [["won", "⚔", "battle won", "battles won"], ["lost", "🏳", "battle lost", "battles lost"], ["towns", "🏰", "town taken", "towns taken"], ["lostTowns", "🔥", "town lost", "towns lost"], ["built", "🔨", "work raised", "works raised"], ["feasts", "🎪", "great feast", "great feasts"], ["peace", "🕊", "peace made", "peaces made"], ["landings", "⛵", "landing", "landings"]];
function deedsOf(c, mine) {
  const d = c.deeds || {}, years = c.reignFrom != null ? Math.floor((G.s.day - c.reignFrom) / 360) : 0;
  const chips = DEED_LABEL.filter(([key]) => d[key]).map(([key, icon, one, many]) => h("span.deed", {}, `${icon} ${num(d[key])} ${d[key] === 1 ? one : many}`));
  const line = c.byname
    ? `${mine ? "You are" : c.female ? "She is" : "He is"} known as ${c.name} ${c.byname}.`
    : years < 2 ? `${mine ? "Your" : "This"} reign is young; the people have not settled on a name yet.` : "No byname has stuck yet: the people wait for something to remember.";
  return section(`Deeds of the reign${years ? ` · ${years} year${years > 1 ? "s" : ""}` : ""}`, h("div.small", {}, line), chips.length ? h("div.deeds", {}, chips) : h("div.small.muted", {}, "Nothing yet for the chroniclers."));
}
export function charSheet(c) {
  const k = c.kingdom != null ? K(c.kingdom) : null;
  const pk = PK();
  const mem = c.id !== pk.ruler ? memories(c.id, pk.ruler) : [];
  const fam = [];
  if (c.spouse != null) fam.push(["Spouse", CH(c.spouse)]);
  for (const id of c.children) fam.push(["Child", CH(id)]);
  if (c.father != null) fam.push(["Father", CH(c.father)]);
  if (c.mother != null) fam.push(["Mother", CH(c.mother)]);
  modal(h("div", {},
    h("div.row", { style: { alignItems: "flex-start" } }, portrait(c, 110, { armor: c.gear.armor > 2 }), h("div.grow", {},
      h("h3", { style: { marginTop: 0 } }, `${c.name} ${c.dynasty || ""}`, c.byname ? h("span.byname", {}, " " + c.byname) : null),
      h("div.small", {}, `${c.female ? "Woman" : "Man"} of ${ageOf(c)} · ${k ? k.name : "landless"}${c.alive ? "" : " · deceased"}`),
      h("div", {}, c.traits.map((t) => TRAITS[t] ? h("span.trait", { tip: TRAITS[t].desc }, TRAITS[t].name) : null)),
      h("div.stats2", { style: { marginTop: "6px" } }, Object.keys(SKILLS).map((s) => stat(SKILLS[s], skill(c, s)))),
      h("div.small", { style: { marginTop: "4px" } }, `Renown ${Math.round(c.renown || 0)} · Health ${Math.round(c.health * 100)}%${c.wounds ? ` · ${c.wounds} wound${c.wounds > 1 ? "s" : ""}` : ""} · Arms ${"★".repeat(c.gear.weapon)} Armour ${"★".repeat(c.gear.armor)} Horse ${"★".repeat(c.gear.horse)}`))),
    c.alive ? h("p.small.voice-line", {}, h("b", {}, "Ambition: "), `${ambition(c)}.`) : null,
    k && k.ruler === c.id && c.alive ? deedsOf(c, c.id === pk.ruler) : null,
    c.alive && c.id !== pk.ruler ? h("blockquote.voice", {}, h("span", {}, "“" + greeting(c, opinion(c.id, pk.ruler), Math.floor(G.s.day / 30)) + "”")) : null,
    c.id !== pk.ruler ? section(`Opinion of you: ${opinion(c.id, pk.ruler)}`, mem.length ? mem.map((m) => h("div.small", {}, `${m.why}: ${m.v > 0 ? "+" : ""}${Math.round(m.v)}`)) : h("div.small.muted", {}, "No strong memories either way.")) : null,
    fam.length ? section("Family", h("div.row", {}, fam.filter(([, x]) => x).map(([r, x]) => h("div.card.small", {}, `${r}: ${x.name}${x.alive ? ", " + ageOf(x) : " †"}`)))) : null,
    c.kingdom === pk.id && c.id !== pk.ruler && c.alive ? section("Favour", h("div.row", {},
      btn("Gift 100 gold", act(() => { if (pk.gold < 100) return "Not enough gold"; pk.gold -= 100; c.gold = (c.gold || 0) + 100; (c.op[pk.ruler] = c.op[pk.ruler] || []).push({ v: 15, v0: 15, why: "A generous gift", left: 24 * 30, full: 24 * 30 }); return null; }, "A gift well received.")),
      btn("Better arms (150)", act(() => { if (pk.gold < 150) return "Not enough gold"; if (c.gear.weapon >= 4 && c.gear.armor >= 4) return "Already the finest"; pk.gold -= 150; if (c.gear.armor <= c.gear.weapon) c.gear.armor++; else c.gear.weapon++; (c.op[pk.ruler] = c.op[pk.ruler] || []).push({ v: 8, v0: 8, why: "Gave me fine arms", left: 24 * 30, full: 24 * 30 }); return null; }, "Fresh steel from the armoury.")))) : null,
    c.id === pk.ruler ? section("Your arms", h("div.row", {}, btn("Commission plate (400)", act(() => { if (pk.gold < 400) return "Not enough gold"; if (c.gear.armor >= 4) return "The finest already"; pk.gold -= 400; c.gear.armor++; return null; }, "The armourer delivers.")), btn("A finer sword (250)", act(() => { if (pk.gold < 250) return "Not enough gold"; if (c.gear.weapon >= 4) return "The finest already"; pk.gold -= 250; c.gear.weapon++; return null; }, "A blade worthy of a ruler.")), btn("A warhorse (300)", act(() => { if (pk.gold < 300) return "Not enough gold"; if (c.gear.horse >= 4) return "The finest already"; pk.gold -= 300; c.gear.horse++; return null; }, "A destrier from the royal stud.")))) : null),
    { title: c.id === pk.ruler ? "Your Ruler" : "Character" });
}

/* ---------------- economy ---------------- */
function economy(el) {
  const k = PK();
  const t = sub.econ || "ledger";
  el.appendChild(tabs([["ledger", "Ledger"], ["towns", "Towns"], ["goods", "Goods & Policies"], ["routes", "Trade Routes"], ["loans", "Loans"]], t, (v) => { sub.econ = v; render(); }));
  if (t === "towns") {
    // every town at a glance: what it yields, how it fares, and the charter it holds
    const towns = ownedBy(k.id).slice().sort((a, b) => (b.income.tax + b.income.trade) - (a.income.tax + a.income.trade));
    const ch = (st) => (st.charter ? `${CHARTERS[st.charter].icon} ${CHARTERS[st.charter].name}` : "—");
    el.append(h("p.small", {}, "Click a town to go there. Charters are sealed from the town's own inspector (Overview, Town charter)."),
      h("table.tbl", {}, h("tr", {}, h("th", {}, "Town"), h("th.r", {}, "People"), h("th.r", {}, "Prosp."), h("th.r", {}, "Happy"), h("th.r", {}, "Unrest"), h("th.r", {}, "Food"), h("th.r", {}, "🪙/mo"), h("th", {}, "Charter")),
        towns.map((st) => h("tr.click", { onclick: () => hud().focus({ sid: st.id }) },
          h("td", {}, (k.capital === st.id ? "♛ " : "") + st.name + (st.siege ? " ⚔" : "") + (st.plague ? " ☠" : "")),
          h("td.r", {}, num(st.pop)), h("td.r", {}, Math.round(st.prosperity)),
          h("td.r" + (st.happy < 35 ? ".bad" : st.happy > 65 ? ".good" : ""), {}, Math.round(st.happy)),
          h("td.r" + (st.unrest > 30 ? ".bad" : ""), {}, Math.round(st.unrest) + "%"),
          h("td.r" + (st.starving ? ".bad" : ""), {}, st.foodNeed ? Math.round(st.stock.food / st.foodNeed) + "d" : "—"),
          h("td.r", {}, num(st.income.tax + st.income.trade)),
          h("td.small", {}, ch(st))))));
  } else if (t === "ledger") {
    const last = k.ledger[k.ledger.length - 1];
    const inc = last ? last.inc : k.month.inc, exp = last ? last.exp : k.month.exp;
    const ti = Object.values(inc).reduce((a, b) => a + b, 0), te = Object.values(exp).reduce((a, b) => a + b, 0);
    el.append(h("div.stats2", {}, stat("Treasury", "🪙 " + num(k.gold)), stat("Average balance", signed(balance(k)) + "/mo"), stat("Debt", num(k.debt || 0)), stat("Tax rate", Math.round(k.taxRate * 100) + "%")),
      h("div.row", { style: { alignItems: "flex-start", gap: "18px" } },
        h("div.grow", {}, h("h3", {}, `Income ${last ? "(last month)" : "(this month so far)"}: ${num(ti)}`), h("table.tbl", {}, Object.entries(inc).sort((a, b) => b[1] - a[1]).map(([c, v]) => h("tr", {}, h("td", {}, c), h("td.r.good", {}, num(v)))))),
        h("div.grow", {}, h("h3", {}, `Expenses: ${num(te)}`), h("table.tbl", {}, Object.entries(exp).sort((a, b) => b[1] - a[1]).map(([c, v]) => h("tr", {}, h("td", {}, c), h("td.r.bad", {}, num(v))))))),
      section("Treasury over time", sparkline(k.ledger.map((l) => l.gold))));
  } else if (t === "goods") {
    el.append(h("p.small", {}, "Standing orders run each month in every town you hold: sell anything above the first number, buy up to the second. Leave blank for none."),
      h("table.tbl", {}, h("tr", {}, h("th", {}, "Good"), h("th.r", {}, "Stock"), h("th.r", {}, "Avg price"), h("th", {}, "Sell above"), h("th", {}, "Buy up to")),
        RES.map((r) => {
          const pol = k.policy[r] || {};
          const towns = heldBy(k.id);
          const avg = towns.length ? towns.reduce((a, st) => a + (st.prices[r] || 0), 0) / towns.length : RES_INFO[r].base;
          const inp = (key) => h("input.inp", { style: { width: "80px" }, value: pol[key] ?? "", placeholder: "—", onchange: (e) => { const v = e.target.value.trim(); k.policy[r] = { ...(k.policy[r] || {}), [key]: v === "" ? null : Math.max(0, +v) }; } });
          return h("tr", {}, h("td", {}, `${RES_INFO[r].icon} ${RES_INFO[r].name}`), h("td.r", {}, num(realmStock(k.id, r))), h("td.r", {}, avg.toFixed(1)), h("td", {}, inp("sell")), h("td", {}, inp("buy")));
        })));
  } else if (t === "routes") {
    const mine = G.s.routes.filter((r) => r.kid === k.id);
    el.append(h("p.small", {}, `Merchant charters: ${mine.length} of ${maxRoutes(k.id)} (markets, harbours and guilds grant more). Goods move each month from your town to a market that pays more. Sea routes carry more but risk corsairs unless a fleet escorts them.`),
      mine.length ? h("table.tbl", {}, h("tr", {}, h("th", {}, "Route"), h("th", {}, "Goods"), h("th", {}, "Status"), h("th.r", {}, "Last"), h("th", {})),
        mine.map((rt) => h("tr", {}, h("td", {}, `${ST(rt.from).name} → ${ST(rt.to).name} ${rt.sea ? "⛵" : "🐴"}`), h("td", {}, `${RES_INFO[rt.res].icon} ${rt.amt}/mo`), h("td.small", {}, (rt.escorted ? "🛡 " : "") + (rt.status || "")), h("td.r" + (rt.last >= 0 ? ".good" : ".bad"), {}, num(rt.last || 0)), h("td", {}, btn("Close", act(() => closeRoute(rt)), { cls: "small" }))))) : h("p.small.muted", {}, "No routes yet."),
      routeForm(k));
  } else {
    const lim = loanLimit(k.id);
    el.append(h("p.small", {}, `The Lombard bankers will lend up to ${num(lim)} gold at 2% interest a month. Unpaid wages make armies desert; a loan can save a war.`),
      h("div.stats2", {}, stat("Debt", num(k.debt || 0)), stat("Limit", num(lim)), stat("Interest", num((k.debt || 0) * 0.02) + "/mo")),
      h("div.row", { style: { marginTop: "8px" } }, [250, 500, 1000].map((v) => btn("Borrow " + v, act(() => takeLoan(k.id, v), "The bankers count out the coin."), { disabled: (k.debt || 0) + v > lim ? "Over the limit" : false })),
        btn("Repay 250", act(() => repayLoan(k.id, 250))), btn("Repay all", act(() => repayLoan(k.id, k.debt || 0)))));
  }
}
function routeForm(k) {
  const mine = heldBy(k.id);
  const all = G.s.settlements.filter((st) => !hostile(k.id, ctrl(st)));
  const o = { from: mine[0] ? mine[0].id : null, to: null, res: "food", amt: 30, sea: false };
  const info = h("div.small");
  const upd = () => {
    clear(info);
    if (o.from == null || o.to == null) return;
    const e = routeError(k.id, o.from, o.to, o.res, o.sea);
    const ri = routeInfo({ from: o.from, to: o.to, res: o.res, sea: o.sea });
    info.append(e ? h("span.bad", {}, e) : h("span" + (ri.margin > 0 ? ".good" : ".bad"), {}, `Profit about ${ri.margin.toFixed(2)} gold per unit (${Math.round(ri.dist)} leagues).`));
  };
  const sorted = all.slice().sort((a, b) => a.name.localeCompare(b.name));
  return section("Charter a new route", h("div.row", {},
    select(mine.map((st) => [st.id, st.name]), o.from, (v) => { o.from = +v; upd(); }), "→",
    select([["", "destination…"], ...sorted.map((st) => [st.id, `${st.name} (${kname(ctrl(st))})`])], "", (v) => { o.to = v === "" ? null : +v; upd(); }),
    select(RES.map((r) => [r, RES_INFO[r].name]), o.res, (v) => { o.res = v; upd(); }),
    h("input.inp", { style: { width: "70px" }, value: o.amt, onchange: (e) => (o.amt = +e.target.value || 30) }),
    select([["0", "Overland"], ["1", "By sea"]], "0", (v) => { o.sea = v === "1"; upd(); }),
    btn("Open", act(() => (o.to == null ? "Choose a destination" : openRoute(k.id, o.from, o.to, o.res, o.amt, o.sea)), "The merchants set out."), { cls: "gold small" })), info);
}
function sparkline(vals) {
  if (vals.length < 2) return h("p.small.muted", {}, "A few months of accounts are needed.");
  const w = 480, hh = 70, mn = Math.min(...vals, 0), mx = Math.max(...vals, 1);
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${hh - ((v - mn) / (mx - mn)) * (hh - 6) - 3}`).join(" ");
  return h("div", { html: `<svg viewBox="0 0 ${w} ${hh}" style="width:100%;height:${hh}px"><polyline points="${pts}" fill="none" stroke="#8a6420" stroke-width="2.5"/><line x1="0" x2="${w}" y1="${hh - ((0 - mn) / (mx - mn)) * (hh - 6) - 3}" y2="${hh - ((0 - mn) / (mx - mn)) * (hh - 6) - 3}" stroke="#9a2a22" stroke-dasharray="4 4" opacity=".5"/></svg>` });
}

/* ---------------- army ---------------- */
function military(el) {
  const k = PK();
  const armies = G.s.armies.filter((a) => a.kingdom === k.id);
  let up = 0;
  for (const a of armies) for (const u in a.units) up += a.units[u].n * UNITS[u].up;
  let gar = 0, gup = 0;
  for (const st of heldBy(k.id)) for (const u in st.garrison) { gar += st.garrison[u].n; gup += st.garrison[u].n * UNITS[u].up * 0.5; }
  el.append(h("div.stats2", {}, stat("Men in the field", num(armies.reduce((a, x) => a + armySize(x), 0))), stat("In garrisons", num(gar)), stat("Field upkeep", "🪙 " + num(up) + "/mo"), stat("Garrison upkeep", "🪙 " + num(gup) + "/mo")),
    section("Armies", armies.length ? armies.map((a) => h("div.card.click", { onclick: () => hud().focus(a.fleet != null ? { fleet: a.fleet } : { army: a.id }) },
      h("div.row.between", {}, h("h4", {}, a.name), h("span.small", {}, num(armySize(a)) + " men")),
      h("div.small", {}, compText([a])),
      h("div.small.muted", {}, `${a.commander != null ? "Led by " + cname(a.commander) : "No commander"} · morale ${Math.round(avgMorale(a) * 100)}% · food ${Math.round(a.food)}d · ${a.fleet != null ? "at sea" : supplyStatus(a)}`))) : h("p.small.muted", {}, "No armies in the field. Open a town and choose Raise Army.")),
    section("Troop types", h("table.tbl", {}, h("tr", {}, h("th", {}, "Unit"), h("th", {}, "Atk"), h("th", {}, "Def"), h("th", {}, "Spd"), h("th", {}, "Mor"), h("th", {}, "Special"), h("th", {}, "Needs")),
      UNIT_ORDER.map((u) => { const d = UNITS[u]; return h("tr", { tip: d.desc }, h("td", {}, d.name), h("td", {}, d.atk), h("td", {}, d.def), h("td", {}, d.spd), h("td", {}, d.mor), h("td.small", {}, [d.rng ? "ranged " + d.rng : "", d.chg > 2 ? "charge " + d.chg : "", d.antiCav ? "anti-cavalry" : "", d.pierce ? "pierces armour" : "", d.siege ? "siege works" : "", d.naval ? "marines" : ""].filter(Boolean).join(", ")), h("td.small", {}, d.merc ? "tavern" : d.req ? { infantry: "barracks", ranged: "range", cavalry: "stables", naval: "docks" }[d.req] || d.req : "—")); }))));
}

/* ---------------- navy ---------------- */
function navy(el) {
  const k = PK();
  const fleets = G.s.fleets.filter((f) => f.kingdom === k.id);
  const seaRoutes = G.s.routes.filter((r) => r.kid === k.id && r.sea);
  let up = 0; for (const f of fleets) for (const t in f.ships) up += f.ships[t].n * SHIPS[t].up;
  const ports = heldBy(k.id).filter((st) => st.coastal);
  el.append(h("div.stats2", {}, stat("Fleets", fleets.length), stat("Ships", fleets.reduce((a, f) => a + fleetSize(f), 0)), stat("Upkeep", "🪙 " + num(up) + "/mo"), stat("Naval stores", num(realmStock(k.id, "naval")))),
    section("Fleets", fleets.length ? fleets.map((f) => { const c = capacity(f), l = loaded(f); return h("div.card.click", { onclick: () => hud().focus({ fleet: f.id }) },
      h("div.row.between", {}, h("h4", {}, f.name), h("span.small", {}, fleetSize(f) + " ships")),
      h("div.small", {}, Object.keys(f.ships).filter((t) => f.ships[t].n).map((t) => `${f.ships[t].n} ${SHIPS[t].name}`).join(", ")),
      h("div.small.muted", {}, `Condition ${Math.round(f.condition * 100)}% · supplies ${Math.round(f.supplies)}d · troops ${l.troops}/${c.troops} · ${f.task.type === "blockade" ? "blockading " + ST(f.task.sid).name : f.docked != null ? "docked at " + ST(f.docked).name : f.task.type}`)); }) : h("p.small.muted", {}, "No fleets. Build docks or a shipyard in a port, then order ships from its Shipyard tab.")),
    section("Ports", ports.length ? h("table.tbl", {}, ports.map((st) => h("tr.click", { onclick: () => hud().focus({ sid: st.id }) }, h("td", {}, st.name), h("td.small", {}, st.b.some((b) => b.t === "shipyard") ? "shipyard" : st.b.some((b) => b.t === "docks") ? "docks" : "no yard"), h("td.small", {}, st.shipQueue.length ? `${st.shipQueue.length} on the slips` : ""), h("td.small" + (st.blockaded ? ".bad" : ""), {}, st.blockaded ? "BLOCKADED" : "")))) : h("p.small.muted", {}, "You hold no ports.")),
    section("Escorts", h("p.small", {}, seaRoutes.length ? "Sea trade routes risk corsairs. Escort one with a fleet of two or more ships:" : "Sea trade routes risk corsairs, and a fleet of two or more ships can escort them. You have no sea routes yet: open one from the Economy panel's Trade Routes tab."),
      seaRoutes.map((rt) => h("div.row", {}, h("span.grow", {}, `${ST(rt.from).name} → ${ST(rt.to).name}`), select([["", "— no escort —"], ...fleets.map((f) => [f.id, f.name])], fleets.find((f) => f.task.type === "escort" && f.task.route === rt.id)?.id ?? "", (v) => { for (const f of fleets) if (f.task.type === "escort" && f.task.route === rt.id) f.task = { type: "idle" }; if (v !== "") { const f = FL(+v); f.task = { type: "escort", route: rt.id }; f.path = null; } rerender(); })))));
}

/* ---------------- diplomacy ---------------- */
function diplomacy(el) {
  const k = PK();
  const others = living().filter((o) => o.id !== k.id && !o.pirate).sort((a, b) => (b.id === sub.dip) - (a.id === sub.dip) || borders(k.id, b.id) - borders(k.id, a.id) || strength(b.id) - strength(a.id));
  if (sub.dip == null || !K(sub.dip)?.alive) sub.dip = others[0] && others[0].id;
  // your rival is the realm whose rulers hate you most; old friends are those who love you
  let rival = null, rv = -25;
  for (const o of others) { const r = relation(o.id, k.id); if (r < rv) { rv = r; rival = o.id; } }
  const sworn = new Set(k.rivals || []);
  if (sworn.size) rival = null;
  const list = h("div", { style: { width: "280px", flex: "none", maxHeight: "calc(100vh - 170px)", overflow: "auto" } }, others.map((o) => {
    const r = relation(o.id, k.id);
    const e = ethosOf(o);
    const tag = (sworn.has(o.id) ? " · ⚔ sworn rival" : o.id === rival ? " · ⚔ your rival" : r >= 50 ? " · old friends" : "") + (e ? ` · ${e.icon} ${e.tag}` : "") + (inGoldenAge(o) ? " · ✨ golden age" : "");
    return h("div.card.click", { style: o.id === sub.dip ? { background: "rgba(216,172,72,.35)" } : {}, onclick: () => { sub.dip = o.id; render(); } },
      h("div.row", { style: { flexWrap: "nowrap" } }, h("img", { src: armsURL(o.arms, 26, 31) }), h("div.grow", {}, h("b.small", {}, o.name), h("div.small.muted", {}, `${rulerTitle(o.id).toLowerCase()}${atWar(k.id, o.id) ? " · ⚔ WAR" : k.allies.includes(o.id) ? " · ally" : ""}${borders(k.id, o.id) ? " · neighbour" : ""}${tag}`)),
        h("span.small" + (r < -20 ? ".bad" : r > 20 ? ".good" : ""), {}, (r > 0 ? "+" : "") + r)));
  }));
  const detail = h("div.grow");
  el.appendChild(h("div.row", { style: { alignItems: "flex-start", flexWrap: "nowrap" } }, list, detail));
  if (sub.dip == null) return;
  const o = K(sub.dip), oc = CH(o.ruler);
  const r = relation(o.id, k.id), war0 = atWar(k.id, o.id);
  app(detail, h("div.row", { style: { alignItems: "flex-start" } }, h("img", { src: armsURL(o.arms, 64, 76) }), h("div.grow", {},
    h("h3", { style: { marginTop: 0 } }, o.name), h("div.small", {}, `${oc ? `${oc.name} ${oc.dynasty || ""}, ${titleOf(o, oc)}, age ${ageOf(oc)}` : ""}`),
    h("div.small", {}, `${ownedBy(o.id).length} settlements · strength ${num(strength(o.id))} (yours ${num(strength(k.id))})${o.overlord != null ? " · vassal of " + kname(o.overlord) : ""}`),
    h("div", {}, oc ? oc.traits.map((t) => TRAITS[t] ? h("span.trait", { tip: TRAITS[t].desc }, TRAITS[t].name) : null) : null)), oc ? portrait(oc, 64) : null),
  oc ? h("blockquote.voice", {}, h("span", {}, "“" + greeting(oc, war0 ? Math.min(r, -10) : r, Math.floor(G.s.day / 30)) + "”"), h("cite", {}, `${oc.name}, ${temperament(oc)}`)) : null,
  ethosOf(o) ? h("div.card.ethos", {}, h("b", {}, `${ethosOf(o).icon} ${ethosOf(o).name}`), h("div.small", {}, ethosOf(o).desc),
    (o.rivals || []).length ? h("div.small" + (sworn.has(o.id) ? ".bad" : ".muted"), {}, `Sworn rival${o.rivals.length > 1 ? "s" : ""}: ${o.rivals.map((x) => (x === k.id ? "you" : kname(x))).join(", ")}${o.rivalSince && o.rivalSince[o.rivals[0]] != null ? ` (since ${shortDate(Math.max(0, o.rivalSince[o.rivals[0]]))})` : ""}. Rivals never ally, quarrel on the border and go to war over less.`) : null) : null,
  sworn.has(o.id) ? h("p.small.bad", {}, `${o.name} has sworn a feud against your house. Border incidents will sour relations further, and they are far likelier to declare war on you.`) :
  o.id === rival ? h("p.small.bad", {}, `${o.name} is your rival: of all the realms, they wish you the most harm. Expect their armies on your borders whenever you are weak.`) : r >= 50 ? h("p.small.good", {}, `You and ${o.name} are old friends. Their court speaks well of you.`) : null,
  section(`Their opinion of you: ${r > 0 ? "+" : ""}${r}`, h("div", {}, relationReasons(o.id, k.id).map(([why, v]) => h("span.chip" + (v > 0 ? ".good" : ".bad"), {}, `${why} ${v > 0 ? "+" : ""}${v}`)))),
  h("div.small", {}, [k.allies.includes(o.id) ? "Allied" : "", k.trades.includes(o.id) ? "Trade agreement" : "", k.naps.includes(o.id) ? "Non-aggression pact" : "", k.truces[o.id] > G.s.day ? `Truce until ${shortDate(k.truces[o.id])}` : ""].filter(Boolean).join(" · ")));
  const war = warBetween(k.id, o.id);
  const prop = (label, ev, fn, ok, tip) => {
    const e = ev();
    return btn(label, () => {
      const res = ev();
      if (!res.yes) return modal(h("div", {}, oc ? h("blockquote.voice", {}, h("span", {}, "“" + answer(oc, false, G.s.day) + "”"), h("cite", {}, oc.name)) : null, h("p", {}, `${o.name} refuses.`), h("div", {}, res.reasons.map(([w, v]) => h("span.chip" + (v > 0 ? ".good" : ".bad"), {}, `${w} ${v > 0 ? "+" : ""}${v}`))), h("p.small", {}, `Score ${res.score}, needed ${res.need}.`)), { title: "Rejected" });
      const er = fn(); if (er) toast(er, "bad"); else toast(oc ? `${oc.name}: “${answer(oc, true, G.s.day)}” ${ok}` : ok, "good"); rerender();
    }, { tip: `${tip}<br>Likely answer: <b>${e.yes ? "yes" : "no"}</b> (${e.score} vs ${e.need})` });
  };
  const acts = section("Proposals");
  if (!war) {
    acts.appendChild(h("div.row", {},
      !k.allies.includes(o.id) ? prop("Alliance", () => evalAlliance(k.id, o.id), () => makeAlliance(k.id, o.id), `${o.name} is now your ally.`, "Allies join each other's defensive wars") : btn("End alliance", () => confirmBox(`End the alliance with ${o.name}?`, act(() => breakAlliance(k.id, o.id)))),
      !k.trades.includes(o.id) ? prop("Trade agreement", () => evalTrade(k.id, o.id), () => makeTrade(k.id, o.id), "A trade agreement is signed.", "Lets your merchants run routes to their towns, +relations") : null,
      !k.naps.includes(o.id) ? prop("Non-aggression pact", () => evalNap(k.id, o.id), () => makeNap(k.id, o.id), "A pact of peace is signed.", "Breaking it later costs infamy and honour") : null,
      btn("Gift 200 gold", act(() => sendGift(k.id, o.id, 200), "Your gift is received."), { tip: "Improves relations" }),
      o.overlord == null && !o.vassals?.includes(k.id) ? prop("Demand vassalage", () => evalVassalize(k.id, o.id), () => makeVassal(k.id, o.id), `${o.name} bends the knee!`, "Only the weak and the frightened accept") : null,
      prop("Demand tribute", () => evalTribute(k.id, o.id), () => demandTribute(k.id, o.id, Math.round(Math.max(20, strength(o.id) / 200))), "They will pay tribute.", "Force a monthly payment for 5 years")));
    acts.appendChild(marriageBox(k, o));
    acts.appendChild(warBox(k, o));
  } else acts.appendChild(peaceBox(k, war));
  detail.appendChild(acts);
  if (!o.pirate) detail.appendChild(feudBox(k, o));
}
/* other realms' feuds: broker peace between rivals, or set two neighbours against each other */
function feudBox(k, o) {
  const rivals = (o.rivals || []).filter((r) => r !== k.id && K(r) && K(r).alive);
  const others = living().filter((x) => x.id !== o.id && x.id !== k.id && !x.pirate && !(o.rivals || []).includes(x.id)).sort((a, b) => a.name.localeCompare(b.name));
  const pick = { id: others[0] ? others[0].id : null };
  const el = section("Feuds and intrigue");
  for (const r of rivals) {
    const e = mediateError(k.id, o.id, r);
    el.appendChild(h("div.row", { style: { alignItems: "center", gap: "8px", marginBottom: "4px" } },
      h("span.small", {}, `⚔ Sworn rival of ${kname(r)}`),
      btn(`🕊 Mediate · ${MEDIATE_COST}🪙`, act(() => mediateFeud(k.id, o.id, r), "The feud is laid to rest."), { cls: "small", tip: "End their feud: both sides think better of you (+15), and your ruler gains renown.", disabled: e ? `End their feud (${e})` : false })));
  }
  if (others.length) {
    const sel = select(others.map((x) => [x.id, x.name]), pick.id, (v) => { pick.id = +v; });
    el.appendChild(h("div.row", { style: { alignItems: "center", gap: "6px", flexWrap: "wrap" } },
      h("span.small", {}, "Set them against"), sel,
      btn(`🗡 Stir a feud · ${STIR_COST}🪙`, () => {
        const e = stirError(k.id, o.id, pick.id);
        if (e) return toast(e, "bad");
        confirmBox(`Have your agents forge letters between ${o.name} and ${K(pick.id).name}? About a ${Math.round(stirChance(k.id) * 100)}% chance it works; if they are caught, both realms (and others) will think worse of you.`, act(() => stirFeud(k.id, o.id, pick.id)));
      }, { cls: "small", tip: `Your spymaster's skill decides the odds (now ${Math.round(stirChance(k.id) * 100)}%). Sworn rivals fight each other and court you less.` })));
  }
  if (!rivals.length && !others.length) el.appendChild(h("p.small.muted", {}, "No feuds to meddle in."));
  return el;
}
function marriageBox(k, o) {
  return section("A Royal Marriage", h("p.small.muted", {}, `Matches are made through courtship: pay court to someone of ${o.name}, then negotiate the terms with their family. A marriage binds the houses and can carry an alliance.`),
    btn("💍 Seek a match", () => openMatch(k, { portrait, charSheet, rerender }), { cls: "small" }));
}
function warBox(k, o) {
  const goals = [];
  if (k.overlord === o.id) goals.push(["independence", GOALS.independence.replace("{kingdom}", o.name)]);
  else {
    goals.push(["conquest", "Conquer one of their towns"]);
    goals.push(["subjugate", GOALS.subjugate.replace("{kingdom}", o.name)]);
    goals.push(["tribute", GOALS.tribute.replace("{kingdom}", o.name)]);
  }
  const g = { type: goals[0][0], sid: null };
  const theirs = G.s.settlements.filter((st) => ctrl(st) === o.id || st.owner === o.id);
  g.sid = theirs[0] ? theirs[0].id : null;
  return section("War", h("div.row", {},
    select(goals, g.type, (v) => (g.type = v)),
    select(theirs.map((st) => [st.id, st.name + (k.claims.includes(st.id) ? " (claim)" : "")]), g.sid, (v) => (g.sid = +v)),
    btn("Declare war", () => {
      const e = warError(k.id, o.id, g);
      if (e) return toast(e, "bad");
      const trucep = k.truces[o.id] > G.s.day;
      confirmBox(`Declare war on ${o.name}?${trucep ? " You have a truce: breaking it costs legitimacy and infamy, and every court will remember." : ""}${k.naps.includes(o.id) ? " You will break your pact." : ""} Their allies may join them.`, act(() => declareWar(k.id, o.id, g), "War is declared!"), { yes: "To war!", title: "Declare War" });
    }, { cls: "red" })), h("div.small.muted", {}, "Conquest and subjugation raise infamy. Allies are called in on both sides."));
}
function peaceBox(k, w) {
  const enemyLead = w.attackers.includes(k.id) ? w.defenders[0] : w.attackers[0];
  const myScore = w.attackers.includes(k.id) ? w.score : -w.score;
  const t = sub.terms && sub.terms.war === w.id ? sub.terms : (sub.terms = { war: w.id, cede: [], gold: 0, vassal: false, tribute: false });
  const occ = G.s.settlements.filter((st) => st.occ === k.id && (w.attackers.includes(st.owner) || w.defenders.includes(st.owner)));
  const el = h("div");
  el.append(h("h3", {}, `${w.name}`), h("div.small", {}, `${goalText(w)} · since ${shortDate(w.start)}`),
    h("div.row", {}, h("span.small", {}, "War score"), h("div.grow", {}, h("div.odds", { style: { margin: "4px 0" } }, h("i", { style: { width: (50 + myScore / 2) + "%", background: K(k.id).color } }), h("i", { style: { flex: 1, background: K(enemyLead).color } }))), h("b", {}, (myScore > 0 ? "+" : "") + Math.round(myScore))),
    h("div.small", {}, `Attackers: ${w.attackers.map(kname).join(", ")} · Defenders: ${w.defenders.map(kname).join(", ")}`));
  const terms = { cede: t.cede, gold: t.gold || 0, vassal: t.vassal, tribute: t.tribute, independence: w.goal.type === "independence" && w.attackers.includes(k.id) ? t.independence : false, throne: w.goal.type === "throne" && w.attackers.includes(k.id) ? t.throne : false };
  const ev = evalPeace(w, k.id, terms);
  el.append(section("Your demands",
    occ.length ? h("div", {}, h("div.small", {}, "Towns you occupy:"), occ.map((st) => h("label.chip", {}, h("input", { type: "checkbox", checked: t.cede.includes(st.id), onchange: (e) => { t.cede = e.target.checked ? [...t.cede, st.id] : t.cede.filter((x) => x !== st.id); render(); } }), ` ${st.name} (${settlementValue(st)})`))) : h("div.small.muted", {}, "You occupy none of their towns."),
    h("div.row", {}, h("span.small", {}, "Gold:"), h("input.inp", { style: { width: "90px" }, value: t.gold || 0, onchange: (e) => { t.gold = Math.max(0, +e.target.value || 0); render(); } }),
      h("label.chip", {}, h("input", { type: "checkbox", checked: t.vassal, onchange: (e) => { t.vassal = e.target.checked; render(); } }), " Vassalage (55)"),
      h("label.chip", {}, h("input", { type: "checkbox", checked: t.tribute, onchange: (e) => { t.tribute = e.target.checked; render(); } }), " Tribute (25)"),
      w.goal.type === "independence" && w.attackers.includes(k.id) ? h("label.chip", {}, h("input", { type: "checkbox", checked: t.independence, onchange: (e) => { t.independence = e.target.checked; render(); } }), " Independence (45)") : null,
      w.goal.type === "throne" && w.attackers.includes(k.id) ? h("label.chip", {}, h("input", { type: "checkbox", checked: t.throne, onchange: (e) => { t.throne = e.target.checked; render(); } }), " The throne (80)") : null),
    h("div.small", {}, `Cost of these terms: ${termsCost(terms)} · their answer: `, h("b" + (ev.yes ? ".good" : ".bad"), {}, ev.yes ? "they would accept" : "they would refuse"), ` (${ev.score} vs ${ev.need})`),
    h("div.row", { style: { marginTop: "6px" } },
      btn("Send the envoy", () => { const e = evalPeace(w, k.id, terms); if (!e.yes) return toast("They refuse your terms.", "bad"); makePeace(w, k.id, terms); sub.terms = null; toast("Peace is signed on your terms!", "good"); rerender(); }, { cls: "gold" }),
      btn("White peace", () => { const e = evalPeace(w, k.id, {}); if (!e.yes) return toast("They will not settle for a white peace.", "bad"); whitePeace(w); toast("The war ends with nothing gained.", "info"); rerender(); }),
      btn("Concede defeat", () => { const bt = bestTerms(w, enemyLead, Math.max(20, -myScore + 20)); confirmBox(`Accept their terms? ${describe(bt)}`, act(() => { makePeace(w, enemyLead, bt); }, "The war is over.")); }, { cls: "red" }))));
  return el;
}
const describe = (t) => [t.cede && t.cede.length ? "Cede " + t.cede.map((x) => ST(x).name).join(", ") : "", t.gold ? `pay ${t.gold} gold` : "", t.vassal ? "become their vassal" : "", t.tribute ? "pay tribute" : "", t.throne ? "give up your throne" : "", t.independence ? "grant independence" : ""].filter(Boolean).join("; ") || "Nothing.";

/* ---------------- war room ---------------- */
function war(el) {
  const k = PK();
  const t = sub.war || "command";
  el.appendChild(tabs([["command", "⚔ War Command"], ["wars", "Wars"], ["plan", "Plan a Campaign"], ["campaigns", "Campaigns"], ["sieges", "Sieges"]], t, (v) => { sub.war = v; render(); }));
  if (t === "command") commandTab(el, k);
  else if (t === "wars") {
    const ws = G.s.wars.filter((w) => w.attackers.includes(k.id) || w.defenders.includes(k.id));
    if (!ws.length) el.appendChild(h("p.small.muted", {}, "The realm is at peace. To declare war, open Diplomacy."));
    for (const w of ws) {
      const enemy = w.attackers.includes(k.id) ? w.defenders : w.attackers;
      const mySide = w.attackers.includes(k.id) ? w.attackers : w.defenders;
      const P = warProgress(w, k.id);
      el.appendChild(h("div.card", {}, h("div.row.between", {}, h("h4", {}, w.name), h("b" + (P.score > 0 ? ".good" : P.score < 0 ? ".bad" : ""), {}, `War score ${P.score > 0 ? "+" : ""}${P.score}`)),
        h("div.odds", { style: { margin: "4px 0" } }, h("i", { style: { width: (50 + P.score / 2) + "%", background: k.color } }), h("i", { style: { flex: 1, background: K(enemy[0]).color } })),
        h("div.small", {}, `Aim: ${goalText(w)} · since ${shortDate(w.start)}`),
        h("div.wtiles", {},
          wt("Our side", num(mySide.reduce((a, x) => a + strength(x), 0)), P.allies.length ? "with " + P.allies.map(kname).join(", ") : "alone"),
          wt("Enemies", num(enemy.reduce((a, x) => a + strength(x), 0)), enemy.map(kname).join(", ")),
          wt("Towns taken", `${P.taken.length}`, P.taken.length ? P.taken.map((st) => st.name).join(", ") : P.lost.length ? `${P.lost.length} of ours lost` : "none yet"),
          wt("Enemy losses", num(P.theirLoss), `ours ${num(P.ourLoss)}`),
          wt("Our morale", P.morale == null ? "—" : Math.round(P.morale * 100) + "%", `${num(P.field)} men in the field`),
          wt("Reinforcements", num(P.reserves), `recruits ready · weariness ${P.exhaustion}%`)),
        P.targets.length ? h("div.small", {}, "Next targets: ", P.targets.slice(0, 4).map((st) => h("a.lnk", { onclick: () => hud().focus({ sid: st.id }) }, `${st.name} `))) : null,
        h("div.row", { style: { gap: "6px" } },
          btn("⚔ Besiege a town", () => { sub.war = "command"; sub.cmd = "siege"; render(); }, { cls: "small red" }),
          btn("🗺 Plan an invasion", () => { sub.war = "plan"; render(); }, { cls: "small" }),
          btn("🕊 Negotiate peace", () => { sub.dip = enemy[0]; openPanel("diplomacy"); }, { cls: "small gold", tip: "Demand towns, gold, tribute or vassalage, or settle" }))));
    }
    // the wider picture: the strength of your neighbours, and the wars others are fighting
    const mine = strength(k.id);
    const near = living().filter((o) => o.id !== k.id && !o.pirate && borders(k.id, o.id)).sort((a, b) => strength(b.id) - strength(a.id));
    if (near.length) el.appendChild(section("Your neighbours", h("table.tbl", {},
      h("tr", {}, h("th", {}, "Realm"), h("th.r", {}, "Strength"), h("th.r", {}, "vs ours"), h("th.r", {}, "Opinion"), h("th", {})),
      near.map((o) => {
        const st = strength(o.id), ratio = st / Math.max(1, mine), r = relation(o.id, k.id);
        return h("tr.click", { onclick: () => { sub.dip = o.id; openPanel("diplomacy"); } },
          h("td", {}, o.name + ((k.rivals || []).includes(o.id) ? " ⚔" : "") + (k.allies.includes(o.id) ? " 🤝" : "")),
          h("td.r", {}, num(st)), h("td.r" + (ratio > 1.4 ? ".bad" : ratio < 0.7 ? ".good" : ""), {}, `×${ratio.toFixed(1)}`),
          h("td.r" + (r < -20 ? ".bad" : r > 20 ? ".good" : ""), {}, (r > 0 ? "+" : "") + r),
          h("td.small.muted", {}, atWar(k.id, o.id) ? "at war" : r < -30 && ratio > 1 ? "a threat" : ""));
      })), h("p.small.muted", {}, "Strength weighs field armies, garrisons, fleets and vassals. Click a realm to treat with it.")));
    const abroad = G.s.wars.filter((w) => !w.attackers.includes(k.id) && !w.defenders.includes(k.id));
    if (abroad.length) el.appendChild(section("Wars abroad", abroad.slice(0, 10).map((w) => h("div.small", {}, `⚔ ${w.name}: ${w.attackers.map(kname).join(", ")} against ${w.defenders.map(kname).join(", ")} · ${Math.abs(Math.round(w.score)) < 10 ? "evenly fought" : (w.score > 0 ? "the attackers lead" : "the defenders lead")}`))));
    const battles = G.s.battles.filter((b) => isPlayer(b.winner) || isPlayer(b.loser)).slice(-8).reverse();
    if (battles.length) el.appendChild(section("Recent battles", battles.map((b) => h("div.small", { style: { cursor: "pointer" }, onclick: () => hud().focus({ x: b.x, y: b.y }) }, `${shortDate(b.day)} · ${b.name}: ${isPlayer(b.winner) ? "victory" : "defeat"} (${num(b.dead)} fell)`))));
  } else if (t === "plan") planner(el, k);
  else if (t === "campaigns") {
    if (!G.s.campaigns.length) el.appendChild(h("p.small.muted", {}, "No campaigns under way."));
    for (const c of G.s.campaigns) {
      const b = brief(c);
      el.appendChild(h("div.card", {}, h("div.row.between", {}, h("h4", {}, c.name), btn("Call off", act(() => cancelCampaign(c)), { cls: "small red" })),
        h("div.small", {}, `${c.mode === "sea" ? "⛵ Amphibious" : "🐴 Overland"} · stage: ${c.stage} · target ${b.target} (${b.owner}) · odds ${b.odds}`),
        h("div.small.muted", { style: { maxHeight: "90px", overflow: "auto" } }, c.log.slice(-6).reverse().map((l) => h("div", {}, l)))));
    }
  } else {
    const sgs = G.s.sieges.filter((sg) => isPlayer(sg.kingdom) || isPlayer(ctrl(ST(sg.sid))));
    if (!sgs.length) el.appendChild(h("p.small.muted", {}, "No sieges."));
    for (const sg of sgs) {
      const S = siegeSummary(sg);
      el.appendChild(h("div.card.click", { onclick: () => hud().focus({ sid: sg.sid }) }, h("h4", {}, `${isPlayer(sg.kingdom) ? "⚔ Our siege of" : "🛡 Defending"} ${S.st.name}`),
        h("div.small", {}, `Day ${S.days} · besiegers ${num(S.att)} · defenders ${num(S.def)} · walls ${S.breach ? "BREACHED" : Math.round(S.wallPct * 100) + "%"} · food ${Math.round(S.foodDays)}d`)));
    }
  }
}
/* ---------------- war command: every act of war a click or two away ---------------- */
const wt = (label, value, sub2) => h("div.wtile", {}, h("span", {}, label), h("b", {}, value), sub2 ? h("small", {}, sub2) : null);
const WALLN = ["none", "palisade", "stone", "great", "mighty"];
function armyPick(key, x, y) {
  const pool = freeArmies(PK().id, x, y);
  sub.pick = sub.pick || {};
  if (!pool.some((a) => a.id === sub.pick[key])) sub.pick[key] = pool[0] ? pool[0].id : null;
  return { pool, a: AR(sub.pick[key]), el: pool.length ? select(pool.map((a) => [a.id, `${a.name} · ${num(armySize(a))} · ${daysTo(a, x, y)}d`]), sub.pick[key], (v) => { sub.pick[key] = +v; render(); }) : h("span.small.muted", {}, "no free army") };
}
function commandTab(el, k) {
  const wars = G.s.wars.filter((w) => w.attackers.includes(k.id) || w.defenders.includes(k.id));
  const foes = [...new Set(wars.flatMap((w) => (w.attackers.includes(k.id) ? w.defenders : w.attackers)))];
  const targets = G.s.settlements.filter((st) => hostile(k.id, ctrl(st)) && !K(ctrl(st)).pirate && (foes.includes(ctrl(st))));
  const foeArmies = G.s.armies.filter((a) => hostile(k.id, a.kingdom) && a.fleet == null && armySize(a) > 0 && (a.seen || !a.band) && foes.includes(a.kingdom));
  const ourSieges = G.s.sieges.filter((sg) => sg.kingdom === k.id);
  const underSiege = G.s.sieges.filter((sg) => ctrl(ST(sg.sid)) === k.id);
  const cap = ST(k.capital);
  const tiles = [
    ["declare", "⚔", "Declare War", "Pick a realm and a town to fight for", true],
    ["invade", "🗺", "Launch Invasion", targets.length ? "Armies, approach, target: one plan" : "Declare a war first", targets.length > 0],
    ["army", "🐎", "Attack Army", foeArmies.length ? `${foeArmies.length} enemy hosts in sight` : "No enemy host in sight", foeArmies.length > 0],
    ["siege", "🏰", "Besiege Settlement", targets.length ? `${targets.length} enemy towns` : "No enemy towns", targets.length > 0],
    ["assault", "🪜", "Assault Fortress", ourSieges.length ? `${ourSieges.length} siege${ourSieges.length > 1 ? "s" : ""} under way` : "No siege under way", ourSieges.length > 0],
    ["reinf", "📯", "Request Reinforcements", ourSieges.length + underSiege.length ? `${ourSieges.length + underSiege.length} siege${ourSieges.length + underSiege.length > 1 ? "s" : ""} to reinforce` : "Nothing to reinforce", ourSieges.length + underSiege.length > 0],
    ["recruit", "🛡", "Recruit Soldiers", cap ? `At ${cap.name} and your towns` : "You hold no town", !!cap],
    ["manage", "📜", "Manage War", wars.length ? `${wars.length} war${wars.length > 1 ? "s" : ""}: score, losses, towns` : "At peace", wars.length > 0],
    ["peace", "🕊", "Negotiate Peace", wars.length ? "Demand towns, tribute or surrender" : "At peace", wars.length > 0],
  ];
  const cur = sub.cmd && tiles.find((t) => t[0] === sub.cmd && t[4]) ? sub.cmd : wars.length ? (targets.length ? "siege" : "manage") : "declare";
  el.appendChild(h("div.cmdgrid", {}, tiles.map(([id, icon, name, sub2, ok]) => h("button.cmdtile" + (id === cur ? ".hot" : ""), { type: "button", disabled: !ok, onclick: () => {
    if (id === "invade") { sub.war = "plan"; return render(); }
    if (id === "manage") { sub.war = "wars"; return render(); }
    if (id === "recruit") { if (cap) { hud().focus({ sid: cap.id }); inspectTab("recruit"); } return; }
    if (id === "peace") { const w = wars[0]; sub.dip = w.attackers.includes(k.id) ? w.defenders[0] : w.attackers[0]; return openPanel("diplomacy"); }
    sub.cmd = id; render();
  } }, h("b", {}, `${icon} ${name}`), h("small", {}, sub2)))));
  const box = h("div");
  el.appendChild(box);
  if (cur === "declare") {
    const others = living().filter((o) => o.id !== k.id && !o.pirate && !atWar(k.id, o.id)).sort((a, b) => borders(k.id, b.id) - borders(k.id, a.id) || relation(a.id, k.id) - relation(b.id, k.id));
    if (!others.length) { box.appendChild(h("p.small.muted", {}, "There is no one left to fight.")); return; }
    if (sub.dw == null || !others.some((o) => o.id === sub.dw)) sub.dw = others[0].id;
    const o = K(sub.dw), B = realmBrief(o.id, k.id);
    const towns = B.towns.slice().sort((a, b) => (k.claims.includes(b.id) - k.claims.includes(a.id)) || b.pop - a.pop);
    if (sub.dwt == null || !towns.some((st) => st.id === sub.dwt)) sub.dwt = towns[0] ? towns[0].id : null;
    const st = ST(sub.dwt);
    box.append(section("Declare war",
      h("div.row", { style: { gap: "6px", flexWrap: "wrap" } }, h("b", {}, "Realm"), select(others.map((x) => [x.id, `${x.name}${borders(k.id, x.id) ? " (neighbour)" : ""} · ${relation(x.id, k.id) > 0 ? "+" : ""}${relation(x.id, k.id)}`]), sub.dw, (v) => { sub.dw = +v; sub.dwt = null; render(); }),
        h("b", {}, "For"), towns.length ? select(towns.map((x) => [x.id, `${x.name} (${x.type}${k.claims.includes(x.id) ? ", our claim" : ""})`]), sub.dwt, (v) => { sub.dwt = +v; render(); }) : h("span.small.muted", {}, "they hold no towns"),
        st ? btn("Show", () => hud().focus({ sid: st.id }), { cls: "small" }) : null),
      h("div.wtiles", {},
        wt("Ruler", B.ruler ? B.ruler.name : "—", rulerTitle(o.id)), wt("Settlements", `${B.towns.length}`, `${num(B.land)} people`),
        wt("Strength", num(B.strength), `×${(B.strength / Math.max(1, B.ours)).toFixed(1)} yours`), wt("Fortifications", `${B.walled} walled`, `average ${WALLN[Math.round(B.walls)]}`),
        wt("Treasury", `≈${num(Math.round(B.gold / 100) * 100)}`, `${num(B.manpower)} recruits`), wt("Allies", B.allies.length ? B.allies.map(kname).join(", ") : "none", `opinion of us ${B.relation > 0 ? "+" : ""}${B.relation}`)),
      st ? h("div.row", { style: { gap: "8px", marginTop: "6px" } },
        btn(`⚔ Declare war for ${st.name}`, () => {
          const e = quickWarError(k.id, st); if (e) return toast(e, "bad");
          confirmBox(`Declare war on ${o.name} to conquer ${st.name}?${k.truces[o.id] > G.s.day ? " You have a truce: breaking it costs legitimacy and infamy." : ""}${B.allies.length ? ` Their allies (${B.allies.map(kname).join(", ")}) may join them.` : ""}`,
            () => { const e2 = quickWar(k.id, st); if (e2) return toast(e2, "bad"); toast("War is declared! Now send an army against their towns.", "good"); sub.cmd = "siege"; rerender(); }, { yes: "To war!", title: "Declare War" });
        }, { cls: "red", disabled: quickWarError(k.id, st) || false }),
        btn("Other war aims (diplomacy)", () => { sub.dip = o.id; openPanel("diplomacy"); }, { cls: "small" })) : null));
  } else if (cur === "siege") {
    const list = targets.slice().sort((a, b) => { const fa = freeArmies(k.id, a.x, a.y)[0], fb = freeArmies(k.id, b.x, b.y)[0]; return (fa ? Math.hypot(fa.x - a.x, fa.y - a.y) : 1e9) - (fb ? Math.hypot(fb.x - b.x, fb.y - b.y) : 1e9); }).slice(0, 12);
    box.append(section("Besiege a settlement", h("p.small.muted", {}, "Nearest first. The army marches there and digs in the day it arrives; then storm the walls, starve them out or offer terms from the town's Siege tab."),
      h("table.tbl", {}, h("tr", {}, h("th", {}, "Town"), h("th", {}, "Walls"), h("th.r", {}, "Garrison"), h("th", {}, "Army"), h("th", {})),
        list.map((st) => { const P = armyPick("s" + st.id, st.x, st.y), sg = siegeOf(st.id);
          return h("tr", {}, h("td", {}, h("a.lnk", { onclick: () => hud().focus({ sid: st.id }) }, st.name), h("div.small.muted", {}, `${st.type} · ${kname(ctrl(st))}${sg ? (sg.kingdom === k.id ? " · our siege" : " · besieged") : ""}`)),
            h("td", {}, WALLN[wallLevel(st)]), h("td.r", {}, st.seen ? num(garrisonSize(st)) : "?"), h("td", {}, P.el),
            h("td", {}, btn(sg && sg.kingdom === k.id ? "Join" : "⚔ Besiege", act(() => besiege(P.a, st), "The army marches."), { cls: "small red", disabled: (P.a ? besiegeError(P.a, st) : "No free army") || false }))); }))));
  } else if (cur === "army") {
    box.append(section("Attack an enemy army", h("p.small.muted", {}, "Your army hunts the enemy down. When they meet you choose the plan, treat with them, or command the battle in 3D."),
      h("table.tbl", {}, h("tr", {}, h("th", {}, "Enemy host"), h("th.r", {}, "Men"), h("th", {}, "Your army"), h("th", {})),
        foeArmies.slice(0, 12).map((t) => { const P = armyPick("a" + t.id, t.x, t.y);
          return h("tr", {}, h("td", {}, h("a.lnk", { onclick: () => hud().focus({ army: t.id }) }, t.name), h("div.small.muted", {}, kname(t.kingdom))), h("td.r", {}, t.seen ? num(armySize(t)) : "?"), h("td", {}, P.el),
            h("td", {}, btn("⚔ Attack", act(() => attackArmy(P.a, t), "The army sets out after them."), { cls: "small red", disabled: (P.a ? attackArmyError(P.a, t) : "No free army") || false }))); }))));
  } else if (cur === "assault") {
    box.append(section("Assault a fortress", ourSieges.map((sg) => { const S = siegeSummary(sg), ae = assaultError(sg);
      return h("div.card", {}, h("div.row.between", {}, h("h4", {}, `⚔ ${S.st.name}`), h("span.small", {}, `day ${S.days}`)),
        h("div.small", {}, `Besiegers ${num(S.att)} · defenders ${num(S.def)} · walls ${S.breach ? "BREACHED" : Math.round(S.wallPct * 100) + "%"} · food inside ${Math.round(S.foodDays)} days · their morale ${Math.round(S.defMor * 100)}%`),
        h("div.row", { style: { gap: "6px", marginTop: "4px" } },
          btn("⚔ Storm the walls (3D)", () => hud().app.startAssault(sg), { cls: "small red", disabled: ae || false }),
          btn("Auto-assault", act(() => assault(sg)), { cls: "small", disabled: ae || false }),
          btn("Engines, terms…", () => { hud().focus({ sid: sg.sid }); inspectTab("siege"); }, { cls: "small" }),
          ae ? h("span.small.muted", {}, ae) : null)); })));
  } else if (cur === "reinf") {
    box.append(section("Reinforcements", [...ourSieges, ...underSiege].map((sg) => { const st = ST(sg.sid), P = armyPick("r" + sg.id, st.x, st.y), S = siegeSummary(sg), ours = sg.kingdom === k.id;
      return h("div.card", {}, h("h4", {}, `${ours ? "⚔ Our siege of" : "🛡 Relieve"} ${st.name}`), h("div.small", {}, `Besiegers ${num(S.att)} · defenders ${num(S.def)} · walls ${S.breach ? "BREACHED" : Math.round(S.wallPct * 100) + "%"}`),
        h("div.row", { style: { gap: "6px" } }, P.el, btn(ours ? "📯 Send" : "📯 March to relieve", act(() => reinforce(sg, P.a), "The army is on its way."), { cls: "small gold", disabled: P.a ? false : "No free army" }),
          btn("Raise an army", () => { if (cap) { hud().focus({ sid: cap.id }); } }, { cls: "small" }))); })));
  }
}
function planner(el, k) {
  const p = sub.plan || (sub.plan = { target: null, armies: [], staging: k.capital, mode: "land", fleet: null, landing: null, name: "" });
  const enemies = G.s.settlements.filter((st) => hostile(k.id, ctrl(st)) && !K(ctrl(st)).pirate).sort((a, b) => a.name.localeCompare(b.name));
  if (!enemies.length) { el.appendChild(h("p.small.muted", {}, "You are at war with no one. Campaigns target enemy towns: declare a war first.")); return; }
  if (p.target == null || !enemies.some((st) => st.id === p.target)) p.target = enemies[0].id;
  const armies = G.s.armies.filter((a) => a.kingdom === k.id && a.fleet == null && !a.campaignId);
  const ports = heldBy(k.id).filter((st) => st.coastal && st.dock);
  const fleets = G.s.fleets.filter((f) => f.kingdom === k.id && !f.campaignId);
  el.append(h("p.small", {}, "Choose a target, assign armies and a staging area. For a landing, choose a fleet and a beach. Your generals carry out the plan: assemble, march (or embark, sail and land), then besiege."),
    h("div.row", {}, h("b", {}, "Target"), select(enemies.map((st) => [st.id, `${st.name} (${kname(ctrl(st))})`]), p.target, (v) => { p.target = +v; p.landing = null; render(); }), btn("Show", () => hud().focus({ sid: p.target }), { cls: "small" })),
    h("div.row", {}, h("b", {}, "Mode"), select([["land", "Overland"], ["sea", "By sea (landing)"]], p.mode, (v) => { p.mode = v; render(); })),
    h("div", {}, h("b", {}, "Armies"), armies.length ? armies.map((a) => h("label.chip", {}, h("input", { type: "checkbox", checked: p.armies.includes(a.id), onchange: (e) => { p.armies = e.target.checked ? [...p.armies, a.id] : p.armies.filter((x) => x !== a.id); render(); } }), ` ${a.name} (${num(armySize(a))})`)) : h("span.small.muted", {}, " none free")),
    h("div.row", {}, h("b", {}, "Staging"), select((p.mode === "sea" ? ports : heldBy(k.id)).map((st) => [st.id, st.name]), p.staging, (v) => { p.staging = +v; render(); })));
  if (p.mode === "sea") {
    const beaches = beachesNear(p.target);
    el.append(h("div.row", {}, h("b", {}, "Fleet"), select([["", "choose…"], ...fleets.map((f) => [f.id, `${f.name} (${capacity(f).troops} men)`])], p.fleet ?? "", (v) => { p.fleet = v === "" ? null : +v; render(); })),
      h("div.row", {}, h("b", {}, "Landing"), beaches.length ? beaches.map((b, i) => btn(`Beach ${i + 1} (${Math.round(b.d)} leagues)`, () => { p.landing = { x: b.x, y: b.y }; hud().focus({ x: b.x + 0.5, y: b.y + 0.5 }); render(); }, { cls: "small" + (p.landing && p.landing.x === b.x && p.landing.y === b.y ? " on" : "") })) : h("span.small.bad", {}, "No beaches near this target: cliffs all round.")));
  }
  const b = brief(p);
  el.appendChild(section("Intelligence brief",
    h("div.stats2", {}, stat("Target", `${b.target} (${b.owner})`), stat("Walls", ["none", "palisade", "stone", "great", "mighty"][b.walls]), stat("Garrison", b.garrison.text), stat("Enemy field armies near", b.field.text), stat("Our men", num(b.men)), stat("Days to arrive", b.days ?? "?"), stat("Food in the town", b.food), stat("Odds", b.odds)),
    b.warnings.length ? h("ul.small", {}, b.warnings.map((w) => h("li", {}, w))) : null,
    h("div.row", { style: { marginTop: "6px" } }, h("input.inp", { placeholder: "Campaign name (optional)", value: p.name, style: { width: "240px" }, oninput: (e) => (p.name = e.target.value) }),
      btn("Launch the campaign", act(() => { const e = createCampaign({ ...p, name: p.name.trim() || null }); if (!e) sub.plan = null; return e; }, "The campaign begins."), { cls: "gold" }))));
}

/* ---------------- chronicle ---------------- */
function chronicle(el) {
  const f = sub.chron || "news";
  el.appendChild(tabs([["news", "📰 News & Decisions"], ["mine", "Our Realm"], ["great", "Great Moments"], ["world", "The World"], ["battles", "Battles"]], f, (v) => { sub.chron = v; render(); }));
  if (f === "news") return newsTab(el);
  const pk = G.s.player.kid;
  let list = G.s.chronicle;
  if (f === "mine") list = list.filter((e) => e.kids.includes(pk));
  else if (f === "great") {
    // the pages a reader would turn to: deeds, the deaths of rulers, crowns, peaces, falls of cities,
    // sworn feuds, plagues and royal weddings, and the annals of each year
    const big = /sworn rivals|is crowned|proclaim|weds|pestilence|Blight|succeeds as|new cathedral|feud|is destroyed/i;
    const ours = (e) => e.kids.includes(pk);
    list = list.filter((e) => {
      if (/fell in battle|has died in battle/i.test(e.text) && !/succeeds/i.test(e.text)) return false; // the rank and file
      if (e.kind === "siege" || e.kind === "battle") return ours(e); // our own sieges and battles only
      if (e.kind === "peace") return ours(e) || /vassalage/.test(e.text);
      return ["feat", "annals", "byname", "world"].includes(e.kind) || big.test(e.text);
    });
    if (!list.length) el.appendChild(h("p.small.muted", {}, "No great moments yet. The chroniclers are waiting for something worth the ink."));
  }
  else if (f === "battles") list = list.filter((e) => e.kind === "battle" || e.kind === "siege");
  el.appendChild(h("div.chron", {}, list.slice(-200).reverse().map((e) => h("div.ce." + e.kind, {}, h("span.cd", {}, shortDate(e.day)), e.text))));
}
