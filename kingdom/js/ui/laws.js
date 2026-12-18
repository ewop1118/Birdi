/* Sovereign · ui/laws.js
   The realm's laws and the council chamber: each law in force by category, the bill before the
   lords with every voice and the reasons for it, the means of winning them over, the vote, and the
   record of legislation. */
import { G, CH, shortDate, cname } from "../sim/state.js";
import { LAWS, LAW_GROUPS } from "../data/defs.js";
import { current, ensureLaws, propose, billError, voters, influence, crownWeight, stanceOf, tally, lobby, actError, ACTS, favourCost, voteError, callVote, withdraw, DEBATE_DAYS } from "../sim/laws.js";
import { h, btn, section, toast, modal } from "./dom.js";

/* what a change does, as gains and losses */
const KEYS = {
  happy: ["Happiness", 1], growth: ["Population growth", 1], food: ["Food from farms", 1], trade: ["Trade", 1], tariff: ["Tariff income", 1], manpower: ["Recruits", 1],
  revolt: ["Unrest", -1], work: ["Work output", 1], nobleOpinion: ["Lords' opinion of you", 1], foreignOpinion: ["Foreign opinion", 1], vassalTax: ["Vassal taxes", 1],
  piety: ["Piety", 1], stab: ["Stable succession", 1], morale: ["Troop morale", 1], conqueredUnrest: ["Unrest in conquered land", -1],
};
const pct = (k, v) => (["happy", "nobleOpinion", "foreignOpinion", "stab", "conqueredUnrest"].includes(k) ? (v > 0 ? "+" : "") + Math.round(v) : (v > 0 ? "+" : "") + Math.round(v * 100) + "%");
export function effects(cat, from, to) {
  const A = LAWS[cat].opts[from] || {}, B = LAWS[cat].opts[to] || {};
  const out = [];
  for (const key in KEYS) {
    const d = (B[key] || 0) - (A[key] || 0);
    if (Math.abs(d) > 1e-6) out.push({ label: KEYS[key][0], text: pct(key, d), good: d * KEYS[key][1] > 0 });
  }
  return out;
}
const effectList = (cat, from, to) => {
  const ef = effects(cat, from, to);
  return h("div.row", { style: { flexWrap: "wrap", gap: "10px" } },
    h("div.grow", {}, h("div.small", {}, h("b", {}, "Benefits")), ...(ef.filter((e) => e.good).map((e) => h("div.small.good", {}, `${e.label} ${e.text}`))), ef.some((e) => e.good) ? null : h("div.small.muted", {}, "none to speak of")),
    h("div.grow", {}, h("div.small", {}, h("b", {}, "Drawbacks")), ...(ef.filter((e) => !e.good).map((e) => h("div.small.bad", {}, `${e.label} ${e.text}`))), ef.some((e) => !e.good) ? null : h("div.small.muted", {}, "none to speak of")));
};
const sideChip = (side) => h("b.small", { style: { color: side === "for" ? "#2e6b2a" : side === "against" ? "#8a2a1a" : "#6a5a3a", width: "70px", display: "inline-block" } }, side === "for" ? "For" : side === "against" ? "Against" : "Undecided");
const whyTip = (r) => r.why.map(([t, v]) => `${v > 0 ? "+" : ""}${v} ${t}`).join("<br>") || "No strong feelings";

/* the balance of the council: crown, for, undecided, against */
function balanceBar(t) {
  const total = Math.max(0.1, t.forW + t.againstW + t.undecidedW);
  return h("div", {},
    h("div", { style: { display: "flex", height: "12px", borderRadius: "3px", overflow: "hidden", border: "1px solid rgba(90,60,30,.4)", margin: "4px 0" } },
      h("i", { style: { width: (t.forW / total) * 100 + "%", background: "#4a8a3a" } }), h("i", { style: { width: (t.undecidedW / total) * 100 + "%", background: "#b8a878" } }), h("i", { style: { width: (t.againstW / total) * 100 + "%", background: "#a83a2a" } })),
    h("div.small", {}, `For ${t.forW} (crown ${t.crown}) · Undecided ${t.undecidedW} · Against ${t.againstW}`));
}

export function lawsSection(k, { portrait, rerender }) {
  ensureLaws(k);
  const el = section("Laws & the Council");
  if (k.bill) el.appendChild(billCard(k, { portrait, rerender }));
  el.appendChild(h("p.small.muted", {}, "Laws are not decreed: a bill is tabled, the lords take their views, the crown works on them during the debate, and the council votes, each lord weighed by his power and the crown by its authority."));
  for (const g of LAW_GROUPS) {
    const cats = Object.keys(LAWS).filter((c) => LAWS[c].group === g);
    if (!cats.length) continue;
    el.appendChild(h("div.small", { style: { marginTop: "6px", fontFamily: "var(--cap)", color: "#5a3a1a" } }, g));
    for (const cat of cats) {
      const L = LAWS[cat], cur = current(k, cat);
      el.appendChild(h("div", { style: { margin: "2px 0 6px 6px" } },
        h("div.row", {}, h("b.small", { tip: L.desc }, L.name + ": "), h("span.small", { tip: L.opts[cur].desc }, L.opts[cur].name)),
        h("div.row", { style: { flexWrap: "wrap" } }, Object.entries(L.opts).filter(([o]) => o !== cur).map(([o, d]) => {
          const e = billError(k, cat, o);
          return btn("Propose " + d.name, () => proposeDialog(k, cat, o, { rerender }), { cls: "small", disabled: e || false, tip: `<b>${d.name}</b><br>${d.desc}${e ? `<br><i>${e}</i>` : ""}` });
        }))));
    }
  }
  el.appendChild(historyBlock(k));
  return el;
}

/* the review: what the bill does and how the lords are likely to take it, before it is tabled */
function proposeDialog(k, cat, opt, { rerender }) {
  const L = LAWS[cat], O = L.opts[opt], cur = current(k, cat);
  const rows = voters(k).map((c) => ({ c, w: influence(k, c), ...stanceOf(k, c, cat, opt) }));
  const t = { forW: crownWeight(k) + rows.filter((r) => r.side === "for").reduce((a, r) => a + r.w, 0), againstW: rows.filter((r) => r.side === "against").reduce((a, r) => a + r.w, 0), undecidedW: rows.filter((r) => r.side === "undecided").reduce((a, r) => a + r.w, 0), crown: crownWeight(k) };
  for (const x of ["forW", "againstW", "undecidedW"]) t[x] = Math.round(t[x] * 10) / 10;
  const m = modal(h("div.col", {},
    h("p", {}, h("b", {}, `${L.name}: ${LAWS[cat].opts[cur].name} → ${O.name}`)), h("p.small", {}, O.desc),
    effectList(cat, cur, opt),
    h("div.small", { style: { marginTop: "6px" } }, h("b", {}, "How the council is likely to take it")), balanceBar(t),
    h("table.tbl", {}, rows.map((r) => h("tr", { tip: whyTip(r) }, h("td.small", {}, cname(r.c.id)), h("td", {}, sideChip(r.side)), h("td.small.r", {}, `influence ${r.w}`)))),
    h("p.small.muted", {}, `Tabling the bill costs 5 authority. The debate runs at least ${DEBATE_DAYS} days; passing costs 10 more, failing 5.`),
    h("div.row.end", {}, btn("Not now", () => m.close()), btn("Table the bill", () => { const e = propose(k, cat, opt); if (e) toast(e, "bad"); else toast("The bill is read before the council.", "good"); m.close(); rerender(); }, { cls: "gold" }))),
  { title: "A Bill for the Council" });
}

function billCard(k, { portrait, rerender }) {
  const b = k.bill, L = LAWS[b.cat], O = L.opts[b.opt], t = tally(k), ve = voteError(k);
  const days = G.s.day - b.day0;
  const card = h("div", { style: { border: "1px solid rgba(160,110,40,.6)", borderRadius: "6px", padding: "8px", background: "rgba(216,172,72,.12)", marginBottom: "8px" } },
    h("div.row", {}, h("b", {}, `${b.kind === "repeal" ? "Repeal" : b.kind === "amend" ? "Amendment" : "Bill"}: ${L.name}: ${O.name}`), h("span.grow"), h("span.small", {}, days < DEBATE_DAYS ? `debate · day ${days + 1} of ${DEBATE_DAYS}` : "ready for the vote")),
    h("p.small", {}, O.desc), effectList(b.cat, b.from, b.opt), balanceBar(t));
  const tbl = h("table.tbl", {});
  for (const r of t.rows.sort((a, c) => c.w - a.w)) {
    const acts = Object.entries(ACTS).map(([a, d]) => { const e = actError(k, r.c, a); return btn(d.name + (a === "favour" ? ` (${favourCost(r.c)}g)` : ""), () => { const out = lobby(k, r.c.id, a); if (out.err) toast(out.err, "bad"); else toast(out.text + ` (${out.d > 0 ? "+" : ""}${out.d})`, out.d > 0 ? "good" : "warn"); rerender(); }, { cls: "small", disabled: e || false, tip: d.desc + (e ? `<br><i>${e}</i>` : "") }); });
    tbl.appendChild(h("tr", {}, h("td", { style: { width: "34px" } }, portrait(r.c, 30)), h("td.small", { tip: whyTip(r) }, cname(r.c.id), h("div.muted", {}, `influence ${r.w} · leaning ${r.score > 0 ? "+" : ""}${r.score}`)), h("td", {}, sideChip(r.side)), h("td", {}, h("div.row", { style: { flexWrap: "wrap", gap: "3px" } }, acts))));
  }
  card.appendChild(tbl);
  if (b.log.length) card.appendChild(h("div.small.muted", { style: { maxHeight: "90px", overflow: "auto", margin: "4px 0" } }, b.log.slice(-6).reverse().map((l) => h("div", {}, l))));
  card.appendChild(h("div.row.end", {},
    btn("Withdraw the bill", () => { withdraw(k); rerender(); }, { cls: "small" }),
    btn("Call the vote", () => {
      const r = callVote(k);
      if (r.err) { toast(r.err, "bad"); return; }
      toast(r.pass ? `The bill passes, ${r.forW} to ${r.againstW}.` : `The council rejects the bill, ${r.againstW} to ${r.forW}.`, r.pass ? "good" : "bad");
      rerender();
    }, { cls: "small gold", disabled: ve || false, tip: ve || "Each lord votes by his leaning; the undecided split their weight or abstain" })));
  return card;
}

function historyBlock(k) {
  const hist = (k.lawHistory || []).slice().reverse();
  if (!hist.length) return h("p.small.muted", { style: { marginTop: "6px" } }, "No laws have yet been brought before this council.");
  return h("div", { style: { marginTop: "8px" } }, h("div.small", {}, h("b", {}, "The record of legislation")),
    h("table.tbl", {}, hist.slice(0, 12).map((x) => {
      const L = LAWS[x.cat], O = L && L.opts[x.opt];
      if (!O) return null;
      const names = (ids) => ids.map((id) => (CH(id) ? CH(id).name : "?")).join(", ") || "none";
      return h("tr", { tip: `<b>${L.name}: ${O.name}</b><br>Tabled ${shortDate(Math.max(0, x.day0))}, ${x.result} ${shortDate(x.day)}<br>For: ${names(x.yes)}<br>Against: ${names(x.no)}<br>${x.effects}` },
        h("td.small", {}, shortDate(x.day)), h("td.small", {}, `${x.kind === "repeal" ? "Repeal: " : x.kind === "amend" ? "Amend: " : ""}${L.name}: ${O.name}`),
        h("td.small" + (x.result === "passed" ? ".good" : x.result === "rejected" ? ".bad" : ".muted"), {}, x.result), h("td.small.r", {}, `${x.yes.length}–${x.no.length}`));
    })));
}
