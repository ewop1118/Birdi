/* Sovereign · sim/siege.js
   Sieges are campaigns of their own. The besieger sets up a camp, builds engines (ladders, rams,
   towers, mangonels, trebuchets, sapping tunnels) with work from engineers and timber from the
   realm; engines batter the walls until a breach opens. Inside, the garrison eats the town's
   stores; a port that isn't blockaded at sea keeps getting food. Hunger, bombardment, disease and
   hope of relief move both sides' morale. Defenders sally against weak camps. The besieger can
   assault (needs ladders, a breach, a ram or a tower), offer terms, or wait them out. */
import { deed } from "./bynames.js";
import { SIEGE_ENGINES, UNITS } from "../data/defs.js";
import { clamp, dist } from "../core/util.js";
import { G, K, ST, CH, AR, ctrl, hostile, isPlayer, chron, notify, warBetween, cname, kname, emit } from "./state.js";
import { wallLevel, bcount, has } from "./city.js";
import { armySize, addUnits, resolveBattle, applyResult, afterBattle, addScore, leaveSiege, unitsSize, orderMove, avgMorale } from "./military.js";
import { garrisonSize, income, canAfford, pay, missing } from "./economy.js";
import { skill, remember } from "./chars.js";
import { newId } from "./newgame.js";

export function siegeOf(sid) { return G.s.sieges.find((x) => x.sid === sid); }
export const wallMax = (st) => [80, 260, 520, 820, 1100][wallLevel(st)];

export function startSiege(a, st) {
  const s = G.s;
  let sg = siegeOf(st.id);
  if (sg && sg.kingdom !== a.kingdom && !K(a.kingdom).allies.includes(sg.kingdom)) return;
  if (!sg) {
    sg = {
      id: newId(), sid: st.id, kingdom: a.kingdom, armies: [], day0: s.day, engines: {}, build: [], work: 0,
      // walls still broken from an earlier siege start the siege that much weaker
      wall: wallMax(st) * (1 - (st.wallDmg || 0)), wallMax: wallMax(st), gate: has(st, "gatehouse") ? 2 : 1, breach: wallLevel(st) === 0 || (st.wallDmg || 0) > 0.65, defMor: 0.85 + bcount(st, "keep") * 0.1, log: [], refused: 0, mine: 0,
    };
    s.sieges.push(sg);
    st.siege = sg.id;
    chron(`${kname(a.kingdom)} lays siege to ${st.name}.`, "siege", [a.kingdom, ctrl(st)]);
    if (isPlayer(ctrl(st))) notify(`${st.name} is under siege by ${kname(a.kingdom)}!`, "bad", { sid: st.id });
    sg.log.push(`Day 1: the besiegers dig in around ${st.name}.`);
    if (wallLevel(st) === 0) sg.log.push("The town has no walls worth the name: it can be stormed at once.");
  }
  if (!sg.armies.includes(a.id)) sg.armies.push(a.id);
  a.siegeId = sg.id;
  a.task = { type: "besieging", sid: st.id };
  a.path = null;
  emit("siege", sg);
}

export function orderEngine(kid, sg, type) {
  const e = SIEGE_ENGINES[type];
  const cost = { wood: e.wood || 0 };
  if (e.stone) cost.stone = e.stone;
  if (e.iron) cost.iron = e.iron;
  if (e.tools) cost.tools = e.tools;
  if (!canAfford(kid, cost)) return "Not enough materials: " + missing(kid, cost).join(", ");
  if (type === "mine" && (sg.engines.mine || sg.build.includes("mine"))) return "Already digging a tunnel";
  pay(kid, cost, 1, null, "Siege works");
  sg.build.push(type);
  return null;
}
export function siegeWorkRate(sg) {
  let eng = 0, n = 0;
  for (const id of sg.armies) { const a = AR(id); if (!a) continue; n += armySize(a); if (a.units.engineer) eng += a.units.engineer.n; }
  return 4 + n * 0.006 + eng * 0.25;
}
export function siegeForces(sg) {
  const A = {};
  for (const id of sg.armies) { const a = AR(id); if (!a) continue; for (const u in a.units) addUnits(A, u, a.units[u].n, a.units[u].xp); }
  return A;
}
export function defenders(st) {
  const D = {};
  for (const u in st.garrison) addUnits(D, u, st.garrison[u].n, st.garrison[u].xp);
  for (const a of G.s.armies) if (a.inTown === st.id && ctrl(st) === a.kingdom && dist(a.x, a.y, st.x + 0.5, st.y + 0.5) < 1.5) for (const u in a.units) addUnits(D, u, a.units[u].n, a.units[u].xp);
  return D;
}

export function dailySieges() {
  const s = G.s, rng = G.rng;
  // broken walls are mended, a little each day, once the enemy has gone
  for (const st of s.settlements) if (st.wallDmg && !st.siege) { st.wallDmg = Math.max(0, st.wallDmg - (has(st, "quarry") ? 0.009 : 0.006)); if (st.wallDmg < 0.01) st.wallDmg = 0; }
  for (const sg of s.sieges.slice()) {
    const st = ST(sg.sid);
    st.wallDmg = sg.wallMax ? clamp(1 - sg.wall / sg.wallMax, 0, 1) : 0;
    sg.armies = sg.armies.filter((id) => { const a = AR(id); return a && armySize(a) > 0 && dist(a.x, a.y, st.x + 0.5, st.y + 0.5) < 2.5; });
    if (!sg.armies.length || !hostile(sg.kingdom, ctrl(st))) { endSiege(sg, "lifted"); continue; }
    const days = s.day - sg.day0;
    // engine construction
    if (sg.build.length) {
      sg.work += siegeWorkRate(sg);
      const t = sg.build[0], need = SIEGE_ENGINES[t].work;
      if (sg.work >= need) {
        sg.work -= need; sg.build.shift();
        if (t === "mine") { sg.mine = 1; sg.log.push(`Day ${days}: the sappers' tunnel brings down a section of wall!`); sg.breach = true; sg.wall = Math.min(sg.wall, sg.wallMax * 0.3); }
        else sg.engines[t] = (sg.engines[t] || 0) + 1;
        if (t !== "mine") sg.log.push(`Day ${days}: a ${SIEGE_ENGINES[t].name.toLowerCase()} is ready.`);
        if (isPlayer(sg.kingdom)) notify(`Siege of ${st.name}: ${SIEGE_ENGINES[t].name} ready.`, "military", { sid: st.id });
      }
    } else sg.work = 0;
    // bombardment
    let bomb = 0;
    for (const t in sg.engines) if (SIEGE_ENGINES[t].bombard) bomb += SIEGE_ENGINES[t].bombard * sg.engines[t];
    if (bomb) {
      sg.wall = Math.max(0, sg.wall - bomb * 5 * (0.7 + rng.next() * 0.6));
      sg.defMor -= 0.004 * bomb;
      if (!sg.breach && sg.wall < sg.wallMax * 0.35) { sg.breach = true; sg.log.push(`Day ${days}: the walls are breached!`); if (isPlayer(sg.kingdom) || isPlayer(ctrl(st))) notify(`The walls of ${st.name} are breached!`, "military", { sid: st.id }); }
    }
    // supplies inside: a port that isn't blockaded is fed by sea
    const blockaded = st.coastal ? st.blockaded : true;
    sg.seaSupplied = st.coastal && !blockaded;
    if (sg.seaSupplied) st.stock.food += st.pop / 100 * 0.6;
    // rationing: the stores last longer, at a cost to the garrison's spirit
    if (sg.ration && st.foodNeed) { st.stock.food += st.foodNeed * 0.4; sg.defMor -= 0.003; st.happy = Math.max(0, (st.happy || 50) - 0.15); }
    const starving = st.stock.food <= 1;
    if (starving) {
      sg.defMor -= 0.03;
      for (const u in st.garrison) st.garrison[u].n = Math.floor(st.garrison[u].n * 0.99);
      st.pop = Math.floor(st.pop * 0.997);
      if (!sg.starveLogged) { sg.starveLogged = true; sg.log.push(`Day ${days}: the granaries are empty. ${st.name} is starving.`); }
    }
    // hope: a friendly army on its way lifts spirits
    const relief = s.armies.some((a) => a.kingdom === ctrl(st) && a.task.type === "relieve" && a.task.sid === st.id);
    sg.defMor = clamp(sg.defMor + (relief ? 0.01 : 0.004) - (days > 60 ? 0.003 : 0), 0, 1.2);
    // disease in the camp
    const winter = Math.floor((s.day % 360) / 90) === 3;
    for (const id of sg.armies) {
      const a = AR(id);
      const rate = (winter ? 0.004 : 0.0012) * (days > 90 ? 1.6 : 1);
      for (const u in a.units) a.units[u].n = Math.max(0, a.units[u].n - Math.round(a.units[u].n * rate + (rng.chance(a.units[u].n * rate % 1) ? 1 : 0)));
      a.morale = Math.max(0.15, a.morale - (winter ? 0.004 : 0.001));
    }
    // sally: a strong garrison attacks a weak camp
    const D = defenders(st), A = siegeForces(sg);
    if (rng.chance(0.06) && unitsSize(D) > unitsSize(A) * 0.75 && sg.defMor > 0.6) { sally(sg, st); continue; }
    // surrender when hope is gone
    if ((sg.defMor < 0.12 || (starving && days > 40 && rng.chance(0.05))) && rng.chance(0.25)) {
      sg.log.push(`Day ${days}: the garrison surrenders.`);
      capture(st, sg.kingdom, "surrender", sg);
      continue;
    }
    // AI besiegers decide when to storm
    if (!isPlayer(sg.kingdom)) aiSiege(sg, st, A, D, days);
  }
}

function aiSiege(sg, st, A, D, days) {
  const k = K(sg.kingdom);
  const canStorm = assaultError(sg) == null;
  const ratio = unitsSize(A) / Math.max(1, unitsSize(D));
  if (canStorm && (sg.breach ? ratio > 1.6 : ratio > 3) && (days > 8 || wallLevel(st) === 0)) { assault(sg); return; }
  if (!sg.build.length && days % 5 === 0) {
    const want = wallLevel(st) >= 2 ? ["ladders", "ram", "trebuchet", "tower"] : ["ladders", "ram", "mangonel"];
    for (const t of want) if (!sg.engines[t]) { if (orderEngine(k.id, sg, t) == null) break; }
  }
  if (days % 20 === 19 && G.rng.chance(0.3)) offerTerms(sg);
}

export function assaultError(sg) {
  const st = ST(sg.sid);
  if (wallLevel(st) === 0 || sg.breach) return null;
  if (sg.engines.ladders || sg.engines.tower || sg.engines.ram) return null;
  return "Build ladders, a ram or a siege tower first, or open a breach";
}
/* Storm the walls (auto-resolved). The 3D assault calls finishAssault with its own result. */
export function assault(sg) {
  const st = ST(sg.sid);
  const err = assaultError(sg);
  if (err) return err;
  const armies = sg.armies.map(AR).filter(Boolean);
  const A = siegeForces(sg), D = defenders(st);
  const ctx = assaultCtx(sg, st, armies);
  const r = resolveBattle(A, D, ctx);
  finishAssault(sg, r, A, D);
  return null;
}
export function assaultCtx(sg, st, armies) {
  return {
    walls: sg.breach ? Math.max(0, wallLevel(st) - 2) : wallLevel(st), breach: sg.breach, ladders: !!(sg.engines.ladders || sg.engines.tower), towers: bcount(st, "tower"),
    aCmd: Math.max(0, ...armies.map((a) => skill(CH(a.commander), "mar"))), aMor: armies.length ? armies.reduce((x, a) => x + a.morale, 0) / armies.length : 0.7,
    bMor: sg.defMor, bCmd: st.holder != null ? skill(CH(st.holder), "mar") : 5,
  };
}
export function finishAssault(sg, r, A, D) {
  const st = ST(sg.sid);
  const armies = sg.armies.map(AR).filter(Boolean);
  applyResult(armies, A, r.aLoss);
  // defender losses come out of the garrison first, then stationed armies
  const inside = G.s.armies.filter((a) => a.inTown === st.id && a.kingdom === ctrl(st));
  const pseudo = { units: st.garrison, kingdom: ctrl(st) };
  applyResult([pseudo, ...inside], D, r.bLoss);
  const days = G.s.day - sg.day0;
  const dead = Object.values(r.aLoss).reduce((a, b) => a + b, 0) + Object.values(r.bLoss).reduce((a, b) => a + b, 0);
  if (r.winner === "a") {
    sg.log.push(`Day ${days}: the assault carries the walls! (${dead} dead)`);
    afterBattle(armies, inside, r, { x: st.x, y: st.y }, st.name);
    for (const a of inside) { for (const u in a.units) delete a.units[u]; }
    capture(st, sg.kingdom, "storm", sg);
  } else {
    sg.log.push(`Day ${days}: the assault is thrown back from the walls. (${dead} dead)`);
    sg.defMor = Math.min(1.2, sg.defMor + 0.15);
    for (const a of armies) a.morale = Math.max(0.1, a.morale - 0.2);
    if (sg.engines.ladders) sg.engines.ladders = Math.max(0, sg.engines.ladders - 1);
    if (sg.engines.ram && G.rng.chance(0.5)) sg.engines.ram--;
    chron(`The assault on ${st.name} fails. ${dead.toLocaleString("en-US")} fell beneath the walls.`, "siege", [sg.kingdom, ctrl(st)]);
    const war = warBetween(sg.kingdom, ctrl(st));
    if (war) addScore(war, ctrl(st), 6);
    if (armies.every((a) => armySize(a) < 30)) endSiege(sg, "broken");
  }
  emit("siege", sg);
}
function sally(sg, st) {
  const armies = sg.armies.map(AR).filter(Boolean);
  const A = siegeForces(sg), D = defenders(st);
  const r = resolveBattle(D, A, { aMor: sg.defMor, bMor: armies.reduce((x, a) => x + a.morale, 0) / armies.length });
  const inside = G.s.armies.filter((a) => a.inTown === st.id && a.kingdom === ctrl(st));
  applyResult([{ units: st.garrison }, ...inside], D, r.aLoss);
  applyResult(armies, A, r.bLoss);
  const days = G.s.day - sg.day0;
  if (r.winner === "a") {
    sg.log.push(`Day ${days}: the garrison sallies out and burns the siege works!`);
    sg.engines = {}; sg.build = []; sg.defMor = Math.min(1.2, sg.defMor + 0.2);
    for (const a of armies) a.morale = Math.max(0.1, a.morale - 0.25);
    if (isPlayer(sg.kingdom)) notify(`The defenders of ${st.name} sallied and burned your siege engines!`, "bad", { sid: st.id });
    const war = warBetween(sg.kingdom, ctrl(st));
    if (war) addScore(war, ctrl(st), 5);
  } else { sg.log.push(`Day ${days}: a sally is beaten back.`); sg.defMor -= 0.1; }
}

function offerHardTerms(sg, kind) {
  const st = ST(sg.sid), days = G.s.day - sg.day0, chance = termsChance(sg, kind);
  if (G.rng.chance(chance)) {
    if (kind === "ransom") {
      const r = ransomOf(st), owner = K(ctrl(st));
      const paid = Math.min(r, Math.max(0, Math.round(owner.gold)));
      owner.gold -= paid; income(K(sg.kingdom), "Ransoms", paid);
      sg.log.push(`Day ${days}: the town pays ${paid} gold and the garrison leaves unarmed.`);
    } else {
      sg.log.push(`Day ${days}: the garrison lays down its arms without conditions.`);
      const lord = CH(st.holder != null ? st.holder : K(ctrl(st)).ruler);
      if (lord) remember(lord.id, K(sg.kingdom).ruler, -25, "Humbled my garrison", 240);
      for (const id of sg.armies) { const c = CH(AR(id)?.commander); if (c) c.renown = (c.renown || 0) + 10; }
    }
    st.garrison = {};
    capture(st, sg.kingdom, "terms", sg);
    return { ok: true, chance };
  }
  sg.refused++;
  sg.defMor = Math.min(1.2, sg.defMor + (kind === "unconditional" ? 0.07 : 0.05));
  sg.log.push(`Day ${days}: ${TERMS[kind].name.toLowerCase()} is refused with contempt.`);
  return { ok: false, chance };
}

/* ---- the defenders' choices, when the besieged town is the player's ---- */
export function sallyError(sg) {
  const st = ST(sg.sid);
  if (unitsSize(defenders(st)) < 20) return "Too few men in the garrison";
  if (sg.sallyDay != null && G.s.day - sg.sallyDay < 10) return "The garrison is still recovering from the last sally";
  return null;
}
export function orderSally(sg) {
  const e = sallyError(sg);
  if (e) return e;
  sg.sallyDay = G.s.day;
  sally(sg, ST(sg.sid));
  return null;
}
export function setRation(sg, on) {
  sg.ration = !!on;
  sg.log.push(`Day ${G.s.day - sg.day0}: ${on ? "the stores are put on short rations" : "full rations are restored"}.`);
}
/* the price the besiegers would take to go away: more when they are winning */
export function buyOffPrice(sg) {
  const st = ST(sg.sid);
  const ratio = unitsSize(siegeForces(sg)) / Math.max(1, unitsSize(defenders(st)));
  return Math.round((st.pop * 0.3 + 100) * clamp(0.6 + ratio * 0.15 + (sg.breach ? 0.6 : 0) + (st.stock.food <= 1 ? 0.4 : 0) - Math.min(0.3, (G.s.day - sg.day0) / 300), 0.5, 3));
}
export function buyOff(sg) {
  const st = ST(sg.sid), kid = ctrl(st), price = buyOffPrice(sg);
  if (K(kid).gold < price) return `Not enough gold (${price} needed)`;
  K(kid).gold -= price;
  income(K(sg.kingdom), "Tribute", price);
  const war = warBetween(sg.kingdom, kid);
  if (war) addScore(war, sg.kingdom, 4);
  chron(`${st.name} buys off the besiegers of ${kname(sg.kingdom)} for ${price} gold.`, "siege", [sg.kingdom, kid]);
  const armies = sg.armies.map(AR).filter(Boolean);
  endSiege(sg, "bought");
  for (const a of armies) {
    const home = G.s.settlements.filter((o) => ctrl(o) === a.kingdom && !o.siege).sort((x, y) => dist(x.x, x.y, a.x, a.y) - dist(y.x, y.y, a.x, a.y))[0];
    if (home) orderMove(a, home.x, home.y, { type: "station", sid: home.id });
  }
  return null;
}

/* ---- after the fall: what the victor does with the town ---- */
export const FATES = {
  sack: { name: "Sack the town", desc: "Let the men loose. Rich plunder, a broken and hateful town, and a name for cruelty." },
  occupy: { name: "Occupy it in good order", desc: "Post guards, hang looters. The town is sullen but whole." },
  mercy: { name: "Show mercy", desc: "Hand back half the plunder and feed the hungry. The town warms to you and the tale travels." },
};
export function decideFate(sid, fate) {
  const s = G.s, f = s.pendingFate;
  if (!f || f.sid !== sid) return;
  s.pendingFate = null;
  const st = ST(sid), k = K(f.kid);
  if (!st || !k) return;
  if (fate === "sack") {
    const extra = Math.round(st.pop * 0.4 + (st.stock.luxury || 0) * 6);
    income(k, "Plunder", extra);
    st.pop = Math.round(st.pop * 0.9); st.happy = Math.max(0, (st.happy || 50) - 30); st.unrest = Math.min(100, (st.unrest || 0) + 25);
    st.prosperity = Math.max(0, (st.prosperity || 50) - 15); st.stock.luxury = 0;
    if (st.stock.food) st.stock.food *= 0.5;
    const ruler = CH(k.ruler); if (ruler) ruler.renown = (ruler.renown || 0) + 6;
    for (const c of G.s.chars) if (c && c.alive && c.kingdom === f.prev && c.id !== k.ruler) { if (G.rng.chance(0.3)) remember(c.id, k.ruler, -20, `Sacked ${st.name}`, 360); }
    chron(`${st.name} is sacked by the soldiers of ${k.name}. ${extra} gold is carried off.`, "siege", [k.id, f.prev]);
    return `${extra} gold more in plunder. ${st.name} will not forget.`;
  }
  if (fate === "mercy") {
    const back = Math.round(f.loot * 0.5);
    k.gold -= back;
    st.happy = Math.min(100, (st.happy || 50) + 20); st.unrest = Math.max(0, (st.unrest || 0) - 15);
    const ruler = CH(k.ruler); if (ruler) ruler.renown = (ruler.renown || 0) + 10;
    chron(`${k.name} spares ${st.name} and feeds its hungry.`, "siege", [k.id, f.prev]);
    return `${back} gold returned to the townsfolk. They cheer your banners.`;
  }
  st.unrest = Math.max(0, (st.unrest || 0) - 5);
  return "The town is held in good order.";
}

/* Offer terms: the garrison may march out with honour. */
export const TERMS = {
  passage: { name: "Safe passage", desc: "The garrison marches out under arms to their nearest town.", mod: 0 },
  ransom: { name: "Ransom", desc: "The garrison leaves unarmed and the town buys its safety with a ransom.", mod: -0.08 },
  unconditional: { name: "Unconditional surrender", desc: "The garrison lays down its arms and is taken. Hard to accept, and remembered.", mod: -0.2 },
};
export function termsChance(sg, kind = "passage") {
  const st = ST(sg.sid);
  const A = siegeForces(sg), D = defenders(st);
  const ratio = unitsSize(A) / Math.max(1, unitsSize(D));
  const days = G.s.day - sg.day0;
  let p = (1 - sg.defMor) * 0.6 + Math.min(0.3, (ratio - 1) * 0.06) + (st.stock.food <= 1 ? 0.35 : 0) + (sg.breach ? 0.15 : 0) + Math.min(0.15, days / 400) - sg.refused * 0.1 + (TERMS[kind] || TERMS.passage).mod;
  const lord = CH(st.holder != null ? st.holder : K(ctrl(st)).ruler);
  if (lord && lord.traits.includes("brave")) p -= 0.15;
  if (lord && lord.traits.includes("craven")) p += 0.2;
  return clamp(p, 0.02, 0.95);
}
export const ransomOf = (st) => Math.round(st.pop * 0.25 + 40);
export function offerTerms(sg, kind = "passage") {
  if (kind !== "passage") return offerHardTerms(sg, kind);
  const st = ST(sg.sid);
  const days = G.s.day - sg.day0;
  const chance = termsChance(sg, "passage");
  if (G.rng.chance(chance)) {
    sg.log.push(`Day ${days}: the defenders accept terms and march out with their arms.`);
    // the garrison walks to the nearest friendly town
    const to = G.s.settlements.filter((o) => ctrl(o) === ctrl(st) && o.id !== st.id && !o.siege).sort((a, b) => dist(a.x, a.y, st.x, st.y) - dist(b.x, b.y, st.x, st.y))[0];
    if (to) for (const u in st.garrison) addUnits(to.garrison, u, Math.round(st.garrison[u].n * 0.8), st.garrison[u].xp);
    st.garrison = {};
    capture(st, sg.kingdom, "terms", sg);
    return { ok: true, chance };
  }
  sg.refused++;
  sg.defMor = Math.min(1.2, sg.defMor + 0.04);
  sg.log.push(`Day ${days}: terms are refused. "${G.rng.pick(["We'd sooner eat our boots.", "Come and take it.", "Our lord will relieve us.", "The walls are strong and so are we."])}"`);
  return { ok: false, chance };
}

export function endSiege(sg, why) {
  const s = G.s;
  const st = ST(sg.sid);
  s.sieges.splice(s.sieges.indexOf(sg), 1);
  st.siege = null;
  for (const id of sg.armies) { const a = AR(id); if (a) { a.siegeId = null; if (a.task.type === "besieging") a.task = { type: "idle" }; } }
  if (why === "lifted" || why === "broken") {
    chron(`The siege of ${st.name} is lifted.`, "siege", [sg.kingdom, ctrl(st)]);
  }
  emit("siege", null);
}

/* A settlement falls. During a war it is occupied until the peace; independents and rebels are annexed at once. */
export function capture(st, kid, how, sg = null) {
  const s = G.s;
  const prev = ctrl(st), owner = st.owner;
  if (sg) endSiege(sg, "taken");
  const k = K(kid), ok = K(owner);
  const loot = Math.round(st.pop * (how === "storm" ? 0.35 : 0.12) + (st.stock.luxury || 0) * 4);
  income(k, "Plunder", loot);
  if (how === "storm") { st.pop = Math.round(st.pop * 0.88); st.happy = Math.max(0, st.happy - 25); st.dev = Math.min(1, st.dev + 0.3); st.stock.luxury *= 0.3; }
  st.queue = []; st.shipQueue = [];
  for (const b of st.b) if (b.prog) b.prog = Math.max(b.prog, 3);
  // the victors leave a garrison behind
  const armies = G.s.armies.filter((a) => a.kingdom === kid && dist(a.x, a.y, st.x + 0.5, st.y + 0.5) < 2.5);
  st.garrison = {};
  for (const a of armies) for (const u in a.units) {
    const n = Math.floor(a.units[u].n * 0.12);
    if (n > 0) { a.units[u].n -= n; addUnits(st.garrison, u, n, a.units[u].xp); }
  }
  const annex = owner === kid || ok.minor && ok.rebel == null && ownedCount(owner) <= 1 || ok.rebel != null || ok.pirate || k.rebel === owner || (ok.landless);
  if (owner === kid) { st.occ = null; }
  else if (annex || !warBetween(kid, owner)) transfer(st, kid);
  else st.occ = kid;
  if (owner !== kid) { deed(kid, "towns"); deed(prev, "lostTowns"); }
  const war = warBetween(kid, prev);
  if (war) addScore(war, kid, st.type === "city" ? 20 : st.type === "castle" ? 14 : 8);
  if (isPlayer(kid)) { s.stats.sieges++; notify(`${st.name} has fallen to your forces! (${loot} gold plundered)`, "good", { sid: st.id }); s.pendingFate = { sid: st.id, kid, prev, how, loot }; }
  // the walls stay as the siege left them until they are mended
  if (sg && sg.wallMax) st.wallDmg = clamp(1 - sg.wall / sg.wallMax, 0, 1);
  chron(`${st.name} falls to ${k.name}${how === "terms" ? " on terms" : how === "storm" ? " by storm" : how === "surrender" ? ": the starving garrison surrenders" : ""}.`, "siege", [kid, prev]);
  // capitulation: no land left under its own control
  if (ok && ok.alive && owner !== kid && !G.s.settlements.some((o) => ctrl(o) === owner)) s.capitulations.push([owner, kid]);
  emit("borders");
}
const ownedCount = (kid) => G.s.settlements.filter((o) => o.owner === kid).length;
export function transfer(st, kid) {
  const old = st.owner;
  st.owner = kid; st.occ = null;
  const k = K(kid);
  // the old lord loses the fief; the new ruler holds it directly
  if (st.holder != null) { const c = CH(st.holder); if (c && c.kingdom !== kid) { remember(c.id, k.ruler, -40, "Took my lands", 120); } st.holder = null; }
  st.governor = null;
  if (st.culture !== k.culture) st.happy = Math.max(0, st.happy - 10);
  if (K(old).capital === st.id) {
    const next = G.s.settlements.filter((o) => o.owner === old).sort((a, b) => (b.type === "city") - (a.type === "city") || b.pop - a.pop)[0];
    K(old).capital = next ? next.id : null;
  }
  if (k.capital == null) { k.capital = st.id; k.landless = false; k.region = k.region || st.name; }
  for (const rt of G.s.routes) if (rt.from === st.id && rt.kid !== kid) rt.status = "Lost";
  G.s.routes = G.s.routes.filter((rt) => !(rt.from === st.id && rt.kid !== kid));
  emit("borders");
}

export function siegeSummary(sg) {
  const st = ST(sg.sid);
  const A = siegeForces(sg), D = defenders(st);
  return {
    st, days: G.s.day - sg.day0, att: unitsSize(A), def: unitsSize(D), wallPct: sg.wallMax ? sg.wall / sg.wallMax : 0, breach: sg.breach,
    food: st.stock.food, foodDays: st.stock.food / Math.max(0.1, st.foodNeed || 1), defMor: sg.defMor, sea: sg.seaSupplied,
    build: sg.build, work: sg.work, rate: siegeWorkRate(sg), engines: sg.engines, log: sg.log,
  };
}
export { UNITS, avgMorale, orderMove, leaveSiege };
