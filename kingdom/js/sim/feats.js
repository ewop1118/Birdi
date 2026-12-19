/* Feats of the house: long ladders of achievement that run across reigns, so a game has a shape you
   can see. Each rung is won once, with renown for the ruler and a line in the chronicle, and the
   journal shows how far up each ladder the house has climbed and what the next rung is. */
import { G, PK, PC, chron, notify } from "./state.js";
import { exploredShare } from "./explore.js";

const mine = () => G.s.settlements.filter((st) => st.owner === G.s.player.kid);
const RANK = { count: 1, duke: 2, king: 3, emperor: 4 };

export const FEATS = [
  { id: "lands", icon: "🏰", name: "Lands", unit: "settlements held", val: () => mine().length,
    tiers: [[3, "A Handful of Manors"], [6, "A Lord of Many Halls"], [12, "Broad Domains"], [20, "Half the Map"]] },
  { id: "people", icon: "👥", name: "People", unit: "souls under your rule", val: () => mine().reduce((n, st) => n + st.pop, 0),
    tiers: [[2000, "Two Thousand Souls"], [5000, "A Populous Realm"], [12000, "A Great People"], [25000, "A Nation"]] },
  { id: "city", icon: "🏙", name: "A Great Town", unit: "people in your largest town", val: () => Math.max(0, ...mine().map((st) => st.pop)),
    tiers: [[1000, "A Market Town"], [2500, "A Thriving Borough"], [5000, "A Great City"]] },
  { id: "battles", icon: "⚔", name: "Battles", unit: "battles won", val: () => G.s.stats.battlesWon || 0,
    tiers: [[1, "First Blood"], [5, "Seasoned in War"], [15, "Terror of the Field"], [40, "A Name Sung in Battle"]] },
  { id: "sieges", icon: "🔥", name: "Sieges", unit: "towns taken", val: () => G.s.stats.sieges || 0,
    tiers: [[1, "Over the Walls"], [5, "Taker of Towns"], [15, "No Wall Will Hold"]] },
  { id: "gold", icon: "🪙", name: "Treasury", unit: "gold in the treasury", val: () => Math.max(0, Math.floor(PK().gold)),
    tiers: [[2000, "A Full Chest"], [10000, "A Rich House"], [30000, "Gold Beyond Counting"]] },
  { id: "known", icon: "🧭", name: "The Known World", unit: "", fmt: (v, n) => `${v}% of the land explored, ${n}% wanted`, val: () => (G.explored ? Math.round(exploredShare() * 100) : 100),
    tiers: [[25, "Beyond the Hills"], [50, "Half the World Mapped"], [80, "Nothing Left Unknown"]] },
  { id: "quests", icon: "📜", name: "Deeds", unit: "quests completed", val: () => (G.s.questLog || []).filter((q) => q.status === "done").length,
    tiers: [[1, "A Favour Done"], [5, "Friend of the Common Folk"], [15, "The Realm's Champion"]] },
  { id: "line", icon: "👑", name: "Dynasty", unit: "rulers of the house", val: () => ((PK().line || []).length + 1),
    tiers: [[2, "The Line Continues"], [3, "Three Generations"], [5, "An Ancient House"]] },
  { id: "rank", icon: "⚜", name: "Rank", unit: "", val: () => RANK[PK().rank] || 1, show: () => PK().rank,
    tiers: [[2, "A Duke's Coronet"], [3, "A Royal Crown"], [4, "An Imperial Diadem"]] },
  { id: "works", icon: "⛪", name: "Great Works", unit: "great buildings standing", val: () => mine().reduce((n, st) => n + st.b.filter((b) => !b.prog && (b.t === "cathedral" || b.t === "palace" || (b.t === "keep" && b.lvl >= 2) || (b.t === "walls" && b.lvl >= 3))).length, 0),
    tiers: [[1, "A Monument Raised"], [3, "A Builder's Reign"], [6, "Stones That Outlast Kings"]] },
];

/* the rungs climbed so far on one ladder */
export const reached = (f) => f.tiers.filter(([n]) => (G.s.feats || {})[`${f.id}:${n}`] != null).length;

export function monthlyFeats() {
  const s = G.s;
  if (!s.feats) s.feats = {};
  if (!PK() || !PC()) return;
  for (const f of FEATS) {
    const v = f.val();
    f.tiers.forEach(([n, title], i) => {
      const key = `${f.id}:${n}`;
      if (s.feats[key] != null || v < n) return;
      s.feats[key] = s.day;
      if (s.day < 31) return; // what you start with is not a feat
      const r = 4 + i * 4;
      PC().renown = (PC().renown || 0) + r;
      chron(`🏅 A feat of the house: ${title}.`, "feat", [s.player.kid]);
      notify(`🏅 ${title}: a feat of the house (+${r} renown).`, "feat");
    });
  }
}
