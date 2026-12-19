/* Sovereign · ui/dynasty.js
   The house: a family tree with portraits, the search for a match (candidates, courtship, the
   negotiation of terms), the naming of an heir and the schooling of children. */
import { G, K, CH, ageOf, kname, cname } from "../sim/state.js";
import { TRAITS } from "../data/defs.js";
import { heirs, opinion } from "../sim/chars.js";
import { relation } from "../sim/diplomacy.js";
import { suitors, candidates, titleOfChar, reputation, compatibility, interest, courtship, COURT_ACTS, courtError, payCourt, DOWRIES, familyView, lordsView, proposalError, propose, designate, designateError, EDUCATION, canEducate, setEducation, MIN_AGE } from "../sim/dynasty.js";
import { h, btn, clear, bar, section, toast, modal, select } from "./dom.js";

let ctx = null; // { portrait, charSheet, rerender }
const traitsOf = (c) => h("div", {}, c.traits.map((t) => (TRAITS[t] ? h("span.trait", { tip: TRAITS[t].desc }, TRAITS[t].name) : null)));
const sgn = (v) => (v > 0 ? "+" : "") + v;
const whyTip = (why) => why.map(([t, v]) => `${sgn(v)} ${t}`).join("<br>");

/* the house block in the Court panel */
export function dynastyBlock(k, c) {
  ctx = c;
  const el = section("Your House");
  const H = heirs(k.id).slice(0, 5);
  el.append(h("div.row", {}, btn("🌳 Family tree", () => familyTree(k), { cls: "gold small" }), btn("💍 Seek a match", () => matchScreen(k), { cls: "small", tip: `Find a husband or wife for someone of your house (aged ${MIN_AGE} or over)` })));
  // the succession, and naming an heir
  el.append(h("div.small", { style: { marginTop: "6px" } }, h("b", {}, "The succession")),
    H.length ? h("table.tbl", {}, H.map((c2, i) => {
      const e = designateError(k, c2.id);
      return h("tr", {}, h("td", { style: { width: "34px" } }, ctx.portrait(c2, 30)), h("td.small", {}, `${i + 1}. ${cname(c2.id)}`, h("div.muted", {}, `age ${ageOf(c2)}${k.designated === c2.id ? " · named heir" : ""}${c2.passedOver === k.id ? " · passed over, resentful" : ""}`)),
        h("td.r", {}, i > 0 ? btn("Name as heir", () => { const er = designate(k, c2.id); if (er) toast(er, "bad"); else toast(`${c2.name} is named heir.`, "good"); ctx.rerender(); }, { cls: "small", disabled: e || false, tip: (e || "Costs 25 authority.") + " Whoever is passed over will resent it and may press a claim when you die." }) : null));
    })) : h("p.small.bad", {}, "No heir! Seek a match. " + (k.cousinCalled ? "The house has already been saved once by a distant kinsman: if your ruler dies now, the game ends." : "If your ruler dies now, a kinsman of a cadet branch can take the throne, but only once, and at a heavy cost in legitimacy.")));
  // schooling
  const kids = G.s.chars.filter((c2) => canEducate(c2) && c2.kingdom === k.id && CH(k.ruler) && c2.dynasty === CH(k.ruler).dynasty);
  if (kids.length) el.append(h("div.small", { style: { marginTop: "6px" } }, h("b", {}, "Schooling")),
    h("table.tbl", {}, kids.map((c2) => h("tr", {}, h("td", { style: { width: "34px" } }, ctx.portrait(c2, 30)), h("td.small", {}, `${c2.name}, ${ageOf(c2)}`),
      h("td.r", {}, select([["", "— no tutor —"], ...Object.entries(EDUCATION).map(([v, d]) => [v, d.name])], c2.edu || "", (v) => { if (v) { const er = setEducation(c2.id, v); if (er) toast(er, "bad"); } else c2.edu = null; ctx.rerender(); }))))),
    h("p.small.muted", {}, "A schooled child learns the skills of their training each month, and may take on its character when they come of age."));
  return el;
}

/* ---- the family tree: the ruler's parents, the ruler's generation, children and grandchildren ---- */
function familyTree(k) {
  const r = CH(k.ruler);
  if (!r) return;
  const H = heirs(k.id), rank = new Map(H.map((c, i) => [c.id, i + 1]));
  const card = (c, tag) => {
    if (!c) return null;
    const sp = c.spouse != null ? CH(c.spouse) : null;
    const one = (x, t) => h("div.click", { onclick: () => { m.close(); ctx.charSheet(x); }, style: { display: "flex", flexDirection: "column", alignItems: "center", width: "86px", opacity: x.alive ? 1 : 0.55 } },
      ctx.portrait(x, 54), h("b.small", { style: { textAlign: "center" } }, x.name), h("span.small.muted", {}, x.alive ? `${ageOf(x)}` : "†"),
      t ? h("span.small", { style: { color: "#7a4a10" } }, t) : rank.has(x.id) ? h("span.small", { style: { color: "#7a4a10" } }, `${k.designated === x.id ? "Named heir" : "Heir " + rank.get(x.id)}`) : null);
    return h("div", { style: { display: "flex", gap: "2px", padding: "4px", border: "1px solid rgba(120,80,30,.35)", borderRadius: "6px", background: "rgba(255,250,235,.35)" } }, one(c, tag), sp ? h("span", { style: { alignSelf: "center", color: "#a05050" } }, "♥") : null, sp ? one(sp) : null);
  };
  const row = (label, list) => (list.filter(Boolean).length ? h("div", { style: { margin: "6px 0" } }, h("div.small.muted", { style: { textAlign: "center" } }, label), h("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" } }, list)) : null);
  const line = () => h("div", { style: { width: "2px", height: "14px", background: "rgba(120,80,30,.5)", margin: "0 auto" } });
  const parents = [CH(r.father), CH(r.mother)].filter(Boolean);
  const siblings = G.s.chars.filter((c) => c && c.id !== r.id && ((r.father != null && c.father === r.father) || (r.mother != null && c.mother === r.mother)));
  const kids = r.children.map(CH).filter(Boolean).sort((a, b) => a.born - b.born);
  const grand = kids.flatMap((c) => c.children.map(CH).filter(Boolean));
  const m = modal(h("div", { style: { maxHeight: "70vh", overflow: "auto", minWidth: "560px" } },
    parents.length ? row("Parents", [card(parents.find((p) => !p.female) || parents[0])]) : null, parents.length ? line() : null,
    row("Your generation", [card(r, "Ruler"), ...siblings.map((c) => card(c))]),
    kids.length ? line() : null, row("Children", kids.map((c) => card(c))),
    grand.length ? line() : null, row("Grandchildren", grand.map((c) => card(c))),
    h("p.small.muted", { style: { textAlign: "center" } }, "Click anyone to see them.")), { title: `The House of ${r.dynasty || k.name}` });
}

/* ---- the search for a match ---- */
export function openMatch(k, c) { ctx = c; matchScreen(k); }
function matchScreen(k) {
  const S = suitors(k);
  if (!S.length) { toast(`Nobody of your house is free to marry (unmarried and aged ${MIN_AGE} or over).`, "warn"); return; }
  const st = { sid: S[0].id, origin: "all" };
  const list = h("div", { style: { maxHeight: "56vh", overflow: "auto" } });
  const draw = () => {
    clear(list);
    const s = CH(st.sid);
    const C = candidates(k, s).filter((x) => st.origin === "all" || x.origin === st.origin);
    if (!C.length) { list.append(h("p.small.muted", {}, "No one suitable here.")); return; }
    list.append(h("table.tbl", {}, h("tr", {}, ["", "Candidate", "Title", "Personality", "Standing", "Feelings", "Interest"].map((t) => h("th", {}, t))),
      C.map(({ c, origin, comp, inf }) => {
        const it = interest(k, s, c), ck = c.kingdom != null ? K(c.kingdom) : null;
        const kin = [c.father != null && CH(c.father) ? `child of ${CH(c.father).name}` : null, ck && ck.allies.includes(k.id) ? "allied realm" : null].filter(Boolean).join(", ");
        return h("tr.click", { onclick: () => suitDialog(k, s.id, c.id, draw) },
          h("td", { style: { width: "40px" } }, ctx.portrait(c, 36)),
          h("td.small", {}, h("b", {}, `${c.name} ${c.dynasty || ""}`), h("div.muted", {}, `age ${ageOf(c)} · ${origin === "foreign" ? kname(c.kingdom) : origin === "noble" ? "noble house" : "your court"}`), kin ? h("div.muted", {}, kin) : null),
          h("td.small", {}, titleOfChar(c)),
          h("td.small", {}, traitsOf(c)),
          h("td.small", {}, `influence ${inf}`, h("div.muted", {}, reputation(c))),
          h("td.small", { tip: whyTip(comp.why) }, `suits ${s.name}: ${sgn(comp.score)}`, h("div.muted", {}, ck && ck.id !== k.id ? `realm ${sgn(Math.round(relation(ck.id, k.id)))}` : `opinion of you ${sgn(opinion(c.id, k.ruler))}`)),
          h("td", { style: { width: "80px" } }, bar(it, 100, it >= 50 ? "gold" : "blue"), h("div.small", {}, `${it}`)));
      })));
  };
  draw();
  modal(h("div.col", {},
    h("div.row", {}, h("span.small", {}, "Seeking a match for"), select(S.map((c) => [c.id, `${c.name} (${ageOf(c)})`]), st.sid, (v) => { st.sid = +v; draw(); }),
      select([["all", "Everyone"], ["court", "Your court"], ["noble", "Noble houses"], ["foreign", "Foreign courts"]], st.origin, (v) => { st.origin = v; draw(); })),
    h("p.small.muted", {}, "A match needs two willing hearts and a willing family. Pay court until their interest reaches 50, then open negotiations."),
    list), { title: "Seeking a Match" });
}

function suitDialog(k, sid, cid, redraw) {
  const s = CH(sid), c = CH(cid);
  const body = h("div.col");
  const draw = () => {
    clear(body);
    const it = interest(k, s, c), cs = courtship(k, sid, cid), comp = compatibility(s, c);
    body.append(h("div.row", { style: { flexWrap: "nowrap", gap: "10px" } }, ctx.portrait(s, 64), h("span", { style: { fontSize: "22px", color: "#a05050" } }, "♥"), ctx.portrait(c, 64),
      h("div.grow", {}, h("b", {}, `${c.name} ${c.dynasty || ""}`), h("div.small", {}, `${titleOfChar(c)} · age ${ageOf(c)} · ${reputation(c)}`), traitsOf(c),
        h("div.small", { tip: whyTip(comp.why) }, `How they suit each other: ${sgn(comp.score)}`))),
      h("div.small", {}, h("b", {}, `Interest in ${s.name}: ${it} / 100`), " (50 to be willing)"), bar(it, 100, it >= 50 ? "gold" : "blue"),
      h("div.row", { style: { flexWrap: "wrap" } }, Object.entries(COURT_ACTS).map(([a, d]) => { const e = courtError(k, s, c, a); return btn(`${d.name}${d.gold ? ` (${d.gold}g)` : ""}`, () => { const r = payCourt(k, sid, cid, a); if (r.err) toast(r.err, "bad"); else toast(`${r.text} (${sgn(r.d)})`, r.d > 0 ? "good" : "warn"); draw(); redraw(); }, { cls: "small", disabled: e || false, tip: d.desc + (e ? `<br><i>${e}</i>` : "") }); })),
      cs && cs.log.length ? h("div.small.muted", {}, cs.log.slice(-4).reverse().map((l) => h("div", {}, l))) : null,
      h("div.row.end", {}, btn("Open negotiations", () => negotiate(k, sid, cid, () => { draw(); redraw(); }), { cls: "gold", disabled: it < 50, tip: it < 50 ? "They are not yet willing" : "Meet their family and agree the terms" })));
  };
  draw();
  modal(body, { title: "Courtship" });
}

function negotiate(k, sid, cid, after) {
  const s = CH(sid), c = CH(cid), foreign = c.kingdom !== k.id;
  const terms = { court: "ours", dowry: 0, alliance: false, trade: false };
  const out = h("div");
  const upd = () => {
    clear(out);
    const fv = familyView(k, s, c, terms), lv = lordsView(k, s, c), e = proposalError(k, s, c, terms);
    out.append(h("div.small", { style: { marginTop: "6px" } }, h("b", {}, `Their family's view: ${fv.score} (needs ${fv.need})`)), h("div.small", { html: whyTip(fv.why) || "—" }),
      h("div.small" + (fv.yes ? ".good" : ".bad"), {}, fv.yes ? "They would accept these terms." : "They would refuse these terms."),
      h("div.small", { style: { marginTop: "4px" } }, `Your lords: ${lv.text}${lv.v ? ` (${sgn(lv.v)} opinion)` : ""}.`),
      h("div.row.end", {}, btn("Propose the match", () => {
        const r = propose(k, sid, cid, terms);
        if (r.err) { toast(r.err, "bad"); return; }
        if (r.ok) { toast(`${s.name} and ${c.name} are to be married!`, "good"); m.close(); ctx.rerender(); for (const b of document.querySelectorAll(".modal-back")) b.remove(); }
        else { toast(`${c.name}'s family declines. Try again in a season, with better terms.`, "bad"); m.close(); after(); }
      }, { cls: "gold", disabled: e || !fv.yes, tip: e || (fv.yes ? "" : "Their family would refuse: sweeten the terms, or court them longer") })));
  };
  const m = modal(h("div.col", {},
    h("p.event-text", {}, foreign ? `${c.name}'s family receives your envoys at the court of ${kname(c.kingdom)}. ${c.name} ${interest(k, s, c) >= 70 ? "makes no secret of their eagerness" : "is willing"}; the family wants to hear your terms.` : `${c.name}'s family comes to court to hear your offer. ${c.name} is willing; the family weighs the terms.`),
    h("div.row", {}, h("span.small", { style: { width: "120px" } }, "The couple lives"), select([["ours", "at your court"], ["theirs", "at their court"]], terms.court, (v) => { terms.court = v; upd(); })),
    h("div.row", {}, h("span.small", { style: { width: "120px" } }, "Dowry"), select(DOWRIES.map((d) => [d, d > 0 ? `you give ${d} gold` : d < 0 ? `they give ${-d} gold` : "none"]), terms.dowry, (v) => { terms.dowry = +v; upd(); })),
    foreign ? h("label.small", {}, h("input", { type: "checkbox", onchange: (e) => { terms.alliance = e.target.checked; upd(); } }), " An alliance between the realms") : null,
    foreign ? h("label.small", {}, h("input", { type: "checkbox", onchange: (e) => { terms.trade = e.target.checked; upd(); } }), " A trade agreement") : null,
    out), { title: "The Marriage Terms" });
  upd();
}
