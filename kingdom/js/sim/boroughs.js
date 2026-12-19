/* Towns that outgrow themselves. A village or castle town that grows large and prosperous is
   raised to the rank of a city: it keeps its streets and buildings (the plan does not change size),
   but it houses, stores and garrisons like a city, its trade draws more, and on the map it gets a
   city's fountain, bustle and label. A castle town keeps its fortifications: its walls go up a level
   in place of the castle's own. The player's towns are announced; the world's go into the chronicle. */
import { G, K, PC, ctrl, chron, notify, isPlayer, emit } from "./state.js";
import { BUILDINGS } from "../data/defs.js";
import { has } from "./city.js";

export const CITY_POP = 2400, CITY_PROSPERITY = 60, CITY_GAP = 720;

/** why this town is not ready to become a city, or null */
export function cityError(st) {
  if (st.type === "city") return "Already a city";
  if (st.pop < CITY_POP) return `Needs ${CITY_POP} people (has ${Math.round(st.pop)})`;
  if ((st.prosperity || 0) < CITY_PROSPERITY) return `Needs prosperity ${CITY_PROSPERITY} (has ${Math.round(st.prosperity || 0)})`;
  if (!has(st, "market")) return "Needs a market square";
  if (!has(st, "church") && !has(st, "cathedral")) return "Needs a church";
  if (st.siege || st.occ != null) return "Not while it is besieged or occupied";
  const k = K(st.owner);
  if (k && G.s.day - (k.lastRaised ?? -1e9) < CITY_GAP) return "The realm raised a city too recently";
  return null;
}

export function raiseToCity(st) {
  const was = st.type, k = K(st.owner);
  st.plan = 12;
  st.type = "city";
  st.raisedDay = G.s.day;
  if (k) k.lastRaised = G.s.day;
  if (was === "castle") {
    const w = st.b.find((b) => b.t === "walls");
    if (w) w.lvl = Math.min(BUILDINGS.walls.max, w.lvl + 1);
    else st.b.push({ t: "walls", x: -1, y: -1, lvl: 1, prog: 0 });
  }
  const from = was === "village" ? "village" : "castle town";
  if (isPlayer(st.owner)) {
    chron(`${st.name} has grown from a ${from} into a city. Its burghers ring every bell they have.`, "build", [k.id]);
    notify(`🏙 ${st.name} is now a city: more housing, storage and garrison room, and its trade draws from further off.`, "good", { sid: st.id });
    const pc = PC();
    if (pc) pc.renown = (pc.renown || 0) + 10;
  } else chron(`${st.name} in ${k.name} has grown from a ${from} into a city.`, "world", [k.id]);
  emit("charter", { sid: st.id });
}

export function monthlyPromotions() {
  for (const st of G.s.settlements) {
    if (st.type === "city" || cityError(st)) continue;
    if (!K(ctrl(st)).alive) continue;
    // the burghers must also be well fed and content for a season or so before the charter
    if (st.happy < 50 || st.stock.food < st.pop * 0.05) continue;
    raiseToCity(st);
  }
}
