/* Sovereign · sim/campaign.js
   War planning for the player. A campaign names a target, gathers armies at a staging area,
   and then runs itself: overland (assemble → march → siege) or overseas (assemble at a port →
   embark on a fleet → sail → land on a chosen beach → beachhead → march → siege). The planner
   also produces an intelligence brief: the target's estimated garrison and walls, the route,
   travel time, sea transport capacity and supply outlook. */
import { dist } from "../core/util.js";
import { G, K, ST, AR, FL, ctrl, hostile, notify, chron, emit } from "./state.js";
import { W, idx } from "../world/worldgen.js";
import { findPath } from "../world/path.js";
import { armySize, armyHorses, orderMove, landCost, estimate, armySpeed } from "./military.js";
import { capacity, loaded, embark, embarkError, orderSail, landArmy, landingSite, seaCost, fleetSpeed } from "./naval.js";
import { wallLevel } from "./city.js";
import { garrisonSize } from "./economy.js";
import { defenders } from "./siege.js";
import { newId } from "./newgame.js";

export function beachesNear(sid, radius = 12) {
  const st = ST(sid), w = G.world, out = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const x = st.x + dx, y = st.y + dy;
    if (x < 1 || y < 1 || x >= W - 1 || y >= w.H - 1) continue;
    const i = idx(x, y);
    if (w.coast[i] !== 1) continue;
    if (out.some((b) => dist(b.x, b.y, x, y) < 4)) continue;
    out.push({ x, y, d: Math.hypot(dx, dy) });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 6);
}

/* Intelligence brief for a plan (before or after it starts). */
export function brief(plan) {
  const st = ST(plan.target);
  const armies = plan.armies.map(AR).filter(Boolean);
  const men = armies.reduce((a, x) => a + armySize(x), 0), horses = armies.reduce((a, x) => a + armyHorses(x), 0);
  const D = defenders(st);
  const defN = Object.values(D).reduce((a, u) => a + u.n, 0);
  const nearby = G.s.armies.filter((a) => hostile(a.kingdom, G.s.player.kid) && a.kingdom === ctrl(st) && dist(a.x, a.y, st.x, st.y) < 15);
  const field = nearby.reduce((a, x) => a + armySize(x), 0);
  const out = {
    target: st.name, owner: K(ctrl(st)).name, walls: wallLevel(st), garrison: estimate(defN, st.seen), field: estimate(field, nearby.every((a) => a.seen)),
    men, horses, coastal: st.coastal, food: Math.round(st.stock.food), days: null, warnings: [],
  };
  const stage = plan.staging != null ? ST(plan.staging) : null;
  if (plan.mode === "sea") {
    const f = FL(plan.fleet);
    if (!f) out.warnings.push("Choose a fleet to carry the army.");
    else {
      const cap = capacity(f);
      out.capacity = cap;
      if (cap.troops < men) out.warnings.push(`The fleet carries ${cap.troops} men; the armies have ${men}. Add cogs or hulks, or leave some behind.`);
      if (cap.horses < horses) out.warnings.push(`Only ${cap.horses} horse stalls for ${horses} cavalry.`);
      if (plan.landing && stage && stage.dock) {
        const p = findPath(W, G.world.H, idx(stage.dock.x, stage.dock.y), idx(plan.landing.x, plan.landing.y), seaCostNearLand, 90000, 1);
        if (!p) out.warnings.push("No sea route from the staging port to that beach.");
        else out.days = Math.round(p.cost / fleetSpeed(f)) + 3;
      }
    }
    if (!stage || !stage.dock) out.warnings.push("The staging area must be one of your ports.");
    if (!plan.landing) out.warnings.push("Choose a landing beach.");
    out.warnings.push("Landed troops live off the beachhead camp, then by foraging. Capture a port to secure supplies.");
  } else if (armies.length && stage) {
    const p = findPath(W, G.world.H, idx(stage.x, stage.y), idx(st.x, st.y), landCost, 70000, 0.42);
    if (!p) out.warnings.push("No land route: this target needs a sea campaign.");
    else out.days = Math.round(p.cost / Math.max(0.5, Math.min(...armies.map(armySpeed)))) + 2;
  }
  if (out.walls >= 2) out.warnings.push(`Stone walls (level ${out.walls}): bring engineers and plan for a long siege or trebuchets.`);
  if (field > men) out.warnings.push("Enemy field armies nearby may outnumber you.");
  const ratio = men / Math.max(1, defN + field);
  out.odds = ratio > 3 ? "Overwhelming" : ratio > 1.8 ? "Favourable" : ratio > 1.1 ? "Even" : "Unfavourable";
  return out;
}
function seaCostNearLand(i) { return G.world.ocean[i] || G.world.coast[i] === 1 ? (G.world.ocean[i] ? 1 : 2) : Infinity; }

export function createCampaign(plan) {
  const s = G.s;
  if (!plan.armies.length) return "Assign at least one army";
  if (plan.staging == null) return "Choose a staging area";
  if (plan.mode === "sea" && (plan.fleet == null || !plan.landing)) return "A sea campaign needs a fleet and a landing beach";
  const c = { id: newId(), name: plan.name || `Campaign against ${ST(plan.target).name}`, ...plan, stage: "assemble", log: [`Day ${s.day}: orders issued. Armies march to ${ST(plan.staging).name}.`], start: s.day };
  for (const id of c.armies) { const a = AR(id); if (!a) continue; a.campaignId = c.id; orderMove(a, ST(c.staging).x, ST(c.staging).y, { type: "campaign" }); }
  if (c.mode === "sea") { const f = FL(c.fleet); f.campaignId = c.id; const st = ST(c.staging); orderSail(f, st.dock.x, st.dock.y, { type: "dock", sid: st.id }); }
  s.campaigns.push(c);
  chron(`War council: ${c.name} is launched.`, "war", [s.player.kid]);
  emit("campaign");
  return null;
}
export function cancelCampaign(c) {
  const s = G.s;
  for (const id of c.armies) { const a = AR(id); if (a) { a.campaignId = null; if (a.task.type === "campaign") a.task = { type: "idle" }; } }
  const f = c.fleet != null ? FL(c.fleet) : null;
  if (f) f.campaignId = null;
  s.campaigns.splice(s.campaigns.indexOf(c), 1);
  emit("campaign");
}
const log = (c, t) => { c.log.push(`Day ${G.s.day - c.start}: ${t}`); if (c.log.length > 30) c.log.shift(); notify(`${c.name}: ${t}`, "military"); };

export function dailyCampaigns() {
  const s = G.s;
  for (const c of s.campaigns.slice()) {
    const armies = c.armies.map(AR).filter(Boolean);
    const target = ST(c.target);
    if (!armies.length) { log(c, "No armies remain. The campaign is abandoned."); cancelCampaign(c); continue; }
    if (ctrl(target) === s.player.kid) { log(c, `${target.name} is ours. The campaign is complete!`); c.done = true; cancelCampaign(c); continue; }
    const stage = ST(c.staging);
    if (c.stage === "assemble") {
      const ready = armies.every((a) => !a.moving && dist(a.x, a.y, stage.x + 0.5, stage.y + 0.5) < 3);
      const f = c.mode === "sea" ? FL(c.fleet) : null;
      if (c.mode === "sea" && (!f || f.moving)) continue;
      if (!ready) continue;
      if (c.mode === "land") {
        c.stage = "march";
        for (const a of armies) orderMove(a, target.x, target.y, { type: "siege", sid: target.id });
        log(c, `All armies assembled at ${stage.name}. Marching on ${target.name}.`);
      } else {
        for (const a of armies) { a.x = f.x; a.y = f.y; }
        const errs = armies.map((a) => embark(a, f)).filter(Boolean);
        if (errs.length) { log(c, "Embarkation problem: " + errs[0]); c.stage = "stalled"; continue; }
        c.stage = "sail";
        orderSail(f, c.landing.x, c.landing.y, { type: "move" });
        log(c, `The army is aboard. ${f.name} sets sail for the landing beach.`);
      }
    } else if (c.stage === "sail") {
      const f = FL(c.fleet);
      if (!f) { log(c, "The fleet is lost!"); cancelCampaign(c); continue; }
      if (f.moving) continue;
      const r = landArmy(f, c.landing.x, c.landing.y);
      if (typeof r === "string") { log(c, "Cannot land: " + r); c.stage = "stalled"; continue; }
      if (r.battle && r.battle.winner === "b") { log(c, "The landing was thrown back into the sea!"); c.stage = "stalled"; continue; }
      c.stage = "march";
      log(c, `Troops are ashore${r.battle ? " after a fight on the beach" : ""}. A beachhead camp is set up. Marching on ${target.name}.`);
      for (const a of r.armies) if (a.fleet == null && armySize(a)) orderMove(a, target.x, target.y, { type: "siege", sid: target.id });
    } else if (c.stage === "march") {
      if (armies.some((a) => a.siegeId != null)) { c.stage = "siege"; log(c, `The siege of ${target.name} begins.`); }
      for (const a of armies) if (!a.moving && a.siegeId == null && a.fleet == null && a.task.type !== "siege" && armySize(a)) orderMove(a, target.x, target.y, { type: "siege", sid: target.id });
    } else if (c.stage === "siege") {
      if (!armies.some((a) => a.siegeId != null)) { c.stage = "march"; }
    }
  }
}
export { beachesNear as beaches, landingSite, embarkError, loaded, capacity, garrisonSize };
