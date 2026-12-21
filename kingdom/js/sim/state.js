/* Sovereign · sim/state.js
   The one live game state (G.s) and the world geometry (G.world), plus lookups and the chronicle.
   Every simulation module reads and writes through these helpers. */
import { MONTHS, SEASONS, DAYS_PER_MONTH } from "../data/defs.js";

export const G = { s: null, world: null, rng: null, listeners: new Set() };

export const K = (id) => G.s.kingdoms[id];
export const ST = (id) => G.s.settlements[id];
export const CH = (id) => (id == null ? null : G.s.chars[id]);
export const AR = (id) => G.s.armies.find((a) => a.id === id);
export const FL = (id) => G.s.fleets.find((f) => f.id === id);
export const WAR = (id) => G.s.wars.find((w) => w.id === id);
export const PK = () => G.s.kingdoms[G.s.player.kid];
export const PC = () => G.s.chars[PK().ruler];
export const isPlayer = (kid) => G.s && kid === G.s.player.kid;

export const ctrl = (st) => (st.occ != null ? st.occ : st.owner);
export const ownedBy = (kid) => G.s.settlements.filter((s) => s.owner === kid);
export const heldBy = (kid) => G.s.settlements.filter((s) => ctrl(s) === kid);
export const kArmies = (kid) => G.s.armies.filter((a) => a.kingdom === kid);
export const kFleets = (kid) => G.s.fleets.filter((f) => f.kingdom === kid);
export const living = () => G.s.kingdoms.filter((k) => k.alive);

export function warBetween(a, b) {
  for (const w of G.s.wars) {
    if ((w.attackers.includes(a) && w.defenders.includes(b)) || (w.attackers.includes(b) && w.defenders.includes(a))) return w;
  }
  return null;
}
export const atWar = (a, b) => a !== b && !!warBetween(a, b);
export const hostile = (a, b) => a !== b && (atWar(a, b) || K(a).pirate || K(b).pirate || K(a).rebel === b || K(b).rebel === a);
export const allied = (a, b) => K(a).allies.includes(b);
export const inWar = (kid) => G.s.wars.some((w) => w.attackers.includes(kid) || w.defenders.includes(kid));
export const enemiesOf = (kid) => {
  const out = new Set();
  for (const w of G.s.wars) {
    if (w.attackers.includes(kid)) w.defenders.forEach((d) => out.add(d));
    if (w.defenders.includes(kid)) w.attackers.forEach((d) => out.add(d));
  }
  for (const k of G.s.kingdoms) if (k.alive && k.pirate && k.id !== kid) out.add(k.id);
  return [...out];
};

/* ---- Time ---- */
export const monthOf = (day) => Math.floor(day / DAYS_PER_MONTH) % 12;
export const yearOf = (day) => 1100 + Math.floor((day + DAYS_PER_MONTH * 2) / (DAYS_PER_MONTH * 12)); // the calendar opens in March; the year turns on 1 January
export const seasonIdx = (day) => Math.floor(monthOf(day) / 3);
export const season = (day) => SEASONS[seasonIdx(day)];
export const dateStr = (day) => `${(day % DAYS_PER_MONTH) + 1} ${MONTHS[monthOf(day)]} ${yearOf(day)}`;
export const shortDate = (day) => `${MONTHS[monthOf(day)].slice(0, 3)} ${yearOf(day)}`;
export const ageOf = (c) => Math.floor((G.s.day - c.born) / 360);

/* ---- Chronicle and notifications ---- */
export function chron(text, kind = "info", kids = [], cat = null) {
  const s = G.s;
  const entry = { day: s.day, text, kind, kids };
  if (cat) entry.cat = cat;
  s.chronicle.push(entry);
  if (s.chronicle.length > 600) s.chronicle.splice(0, s.chronicle.length - 600);
  if (kids.includes(s.player.kid) || kind === "world") notify(text, kind);
}
export function notify(text, kind = "info", focus = null) {
  const s = G.s;
  s.toasts.push({ id: s.toastSeq = (s.toastSeq || 0) + 1, day: s.day, text, kind, focus });
  if (s.toasts.length > 40) s.toasts.shift();
  emit("toast");
}
export const emit = (what, data) => { for (const f of G.listeners) f(what, data); };
export const on = (f) => { G.listeners.add(f); return () => G.listeners.delete(f); };

export function kname(kid) { const k = K(kid); return k ? k.name : "Unknown"; }
export function cname(cid) {
  const c = CH(cid);
  if (!c) return "Nobody";
  return c.name + (c.dynasty ? " " + c.dynasty : "") + (c.byname ? " " + c.byname : "");
}
/* A crowned realm's ruler takes the style of its land: the doge of a republic, the tsar of a
   tsardom. [male, female], or null for the plain King and Queen. */
const STYLES = [[/^Republic of/, "Doge", "Dogaressa"], [/^Tsardom of/, "Tsar", "Tsaritsa"], [/^Principality of/, "Grand Prince", "Grand Princess"], [/^Jarldom of/, "Jarl", "Jarl"], [/^High Kingdom of/, "High King", "High Queen"]];
export function rankStyle(k, rank = k && k.rank) {
  const RK = { emperor: ["Emperor", "Empress"], king: ["King", "Queen"], duke: ["Duke", "Duchess"], count: ["Count", "Countess"] };
  if (rank === "king" && k && k.name) for (const [re, m, f] of STYLES) if (re.test(k.name)) return [m, f];
  return RK[rank] || ["Lord", "Lady"];
}
export function rulerTitle(kid) {
  const k = K(kid);
  if (k.pirate) return "Corsair Captain";
  if (k.rebel != null) return "Rebel Leader";
  const r = CH(k.ruler);
  const f = r && r.female;
  return rankStyle(k)[f ? 1 : 0];
}
