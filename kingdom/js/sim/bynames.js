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
  const all = {};
  const years = Math.max(1, reignDays / YEAR);
  for (const [name, key, need, w, test, rate] of DEEDS) {
    const v = d[key] || 0;
    if (v < need || (test && !test(d))) continue;
    const sc = Math.min(3, rate ? v / (years * Math.max(1, towns) * rate) : v / need) * w;
    if (rate && sc < w) continue;
    all[name] = sc;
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
  if (best && all[best] == null) all[best] = score;
  return { name: best, score, all };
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
    // a name, once given, holds unless something clearly greater has been done since; and a name
    // the people have already given up is not given again
    const held = c.byname ? Math.max(c.bynameScore || 0, e.all[c.byname] || 0) : 0;
    if (!e.name || e.name === c.byname || e.score < held + 0.25 || (c.oldNames || []).includes(e.name)) continue;
    if (c.byname) (c.oldNames = c.oldNames || []).push(c.byname);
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

/* a few words over the grave: the reign in numbers, and the name it leaves */
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const say = (n, one, many) => `${n <= 12 ? NUM[n] : n} ${n === 1 ? one : many}`;
export function eulogy(c, to = G.s.day) {
  const d = c.deeds || {}, parts = [];
  if (d.won) parts.push(`won ${say(d.won, "battle", "battles")}`);
  if (d.towns) parts.push(`took ${say(d.towns, "town", "towns")}`);
  if (d.built) parts.push(`raised ${say(d.built, "work", "works")} of stone and timber`);
  if (d.peace) parts.push(`made ${say(d.peace, "peace", "peaces")}`);
  if (d.feasts) parts.push(`gave ${say(d.feasts, "great feast", "great feasts")}`);
  const yrs = c.reignFrom != null ? ((to - c.reignFrom) / YEAR < 0.75 ? 0 : Math.max(1, Math.round((to - c.reignFrom) / YEAR))) : null;
  const pron = c.female ? "she" : "he";
  let t = yrs != null ? `${yrs < 1 ? "In less than a year" : yrs === 1 ? "In a single year" : `In ${say(yrs, "year", "years")}`} on the throne ${pron}` : `In ${c.female ? "her" : "his"} reign ${pron}`;
  if (parts.length) t += " " + (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0]) + ".";
  else t += " kept the realm and little more; the chroniclers found few lines to write.";
  if (d.lostTowns) t += ` ${d.lostTowns === 1 ? "One town was" : `${say(d.lostTowns, "", "towns were").replace(/^./, (x) => x.toUpperCase())}`} lost.`;
  if (c.byname) t += ` History will remember ${c.female ? "her" : "him"} as ${c.name} ${c.byname}.`;
  return t.replace(/^./, (x) => x.toUpperCase());
}
const RANKS = { emperor: ["Emperor", "Empress"], king: ["King", "Queen"], duke: ["Duke", "Duchess"], count: ["Count", "Countess"] };
export function rankWord(rank, female) { const r = RANKS[rank] || ["Lord", "Lady"]; return r[female ? 1 : 0]; }
