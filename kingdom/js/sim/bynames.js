/* Bynames: what the people come to call a ruler. Every ruler keeps a tally of the deeds of their reign
   (works finished, battles won and lost, towns taken and lost, feasts given, peaces made, landings);
   after a few years the strongest of them becomes a byname, "the Builder", "Lionheart", "Lackland",
   and a long reign without great deeds falls back on character: "the Just", "the Cruel", "the Old".
   A greater deed later can replace an earlier name. */
import { G, K, CH, chron, notify, ageOf, rulerTitle } from "./state.js";

/* count a deed for the ruler of realm kid */
export function deed(kid, key, n = 1) {
  const k = K(kid);
  const c = k && CH(k.ruler);
  if (!c || !c.alive) return;
  const d = c.deeds || (c.deeds = {});
  d[key] = (d[key] || 0) + n;
}

const DEEDS = [
  // [byname, deed, needed, weight, extra test, per town per year: works and feasts grow with the
  //  size of the realm, so they are judged against it, while a battle won is a battle won]
  ["the Lionheart", "won", 10, 1.5],
  ["the Conqueror", "towns", 4, 1.35],
  ["the Bold", "won", 4, 1.05],
  ["the Builder", "built", 12, 1.1, null, 3.5],
  ["the Sea-Wolf", "landings", 3, 1.05],
  ["the Peacemaker", "peace", 3, 1.0, (d) => (d.won || 0) <= (d.peace || 0) * 2],
  ["the Merry", "feasts", 8, 0.8, null, 0.75],
  ["Lackland", "lostTowns", 3, 1.2, (d) => (d.lostTowns || 0) > (d.towns || 0)],
  ["the Unlucky", "lost", 4, 1.0, (d) => (d.lost || 0) > (d.won || 0) * 2],
];
const BY_TRAIT = {
  just: "the Just", cruel: "the Cruel", zealous: "the Pious", kind: "the Good", generous: "the Open-Handed",
  wrathful: "the Wrathful", lazy: "the Idle", scholar: "the Learned", giant: "the Tall", frail: "the Sickly",
  greedy: "the Grasping", schemer: "the Spider", charismatic: "the Fair-Spoken", paranoid: "the Watchful",
  strategist: "the Wise", administrator: "the Steward", seafarer: "the Seafarer", calm: "the Calm",
};
const YEAR = 360;

/* the byname a ruler has earned so far, with its strength (0 if none) */
export function earned(c, reignDays, towns = 1) {
  const d = c.deeds || {};
  let best = null, score = 0;
  const years = Math.max(1, reignDays / YEAR);
  for (const [name, key, need, w, test, rate] of DEEDS) {
    const v = d[key] || 0;
    if (v < need || (test && !test(d))) continue;
    const sc = Math.min(3, rate ? v / (years * Math.max(1, towns) * rate) : v / need) * w;
    if (rate && sc < w) continue;
    if (sc > score) { best = name; score = sc; }
  }
  if (reignDays >= 5 * YEAR && score < 0.9) {
    if (ageOf(c) >= 68 && reignDays >= 20 * YEAR) { best = "the Old"; score = 0.95; }
    else {
      const t = c.traits.find((x) => BY_TRAIT[x]);
      if (t) { best = BY_TRAIT[t]; score = 0.9; }
      else if (reignDays >= 8 * YEAR) { best = "the Steadfast"; score = 0.6; }
    }
  }
  return { name: best, score };
}

export function monthlyBynames() {
  const s = G.s;
  for (const k of s.kingdoms) {
    if (!k.alive || k.pirate || k.rebel != null || k.peasant) continue;
    const c = CH(k.ruler);
    if (!c || !c.alive) continue;
    if (c.reignFrom == null) c.reignFrom = s.day;
    const reign = s.day - c.reignFrom;
    if (reign < 2 * YEAR + (c.id % 13) * 30) continue; // talk takes its time, and not everywhere at once
    const e = earned(c, reign, s.settlements.reduce((n, st) => n + (st.owner === k.id ? 1 : 0), 0));
    if (!e.name || e.name === c.byname || e.score < (c.bynameScore || 0) + 0.25) continue;
    const old = c.byname;
    c.byname = e.name; c.bynameScore = e.score;
    const who = `${c.name} ${c.dynasty || ""}`.trim();
    const title = rulerTitle(k.id).toLowerCase();
    if (k.isPlayer) {
      const why = WHY[e.name] || "";
      const text = old
        ? `They no longer call you ${old} in the taverns. Now you are ${c.name} ${e.name}${why}.`
        : `The people have begun to call their ${title} ${c.name} ${e.name}${why}.`;
      chron(text, "byname", [k.id]);
      notify(`🏷 ${c.name} ${e.name}: ${old ? "a new name" : "a name"} the realm has given you.`, "good");
    } else chron(`In ${/ of /.test(k.name) ? "the " + k.name : k.name} they have begun to call their ${title} ${who} "${e.name}".`, "byname", [k.id]);
  }
}
const WHY = {
  "the Lionheart": ", for victories no one can count on one hand",
  "the Conqueror": ", for the towns that now fly your banner",
  "the Bold": ", for the battles won in the front rank",
  "the Builder": ", for the works raised in every town",
  "the Sea-Wolf": ", for the landings on foreign shores",
  "the Peacemaker": ", for the wars ended at the table",
  "the Merry": ", for the feasts that fill the squares",
  "Lackland": ", for the towns that slipped from your hand",
  "the Unlucky": ", for the battles that went the other way",
  "the Old": ", for a reign longer than most men's lives",
};
