/* Sovereign · sim/newgame.js
   Turns a generated world into a living political map: settlement types, kingdoms grown over the
   province graph, independent counties, cultures, names, coats of arms, dynasties and nobles,
   starting towns, garrisons, armies and fleets, corsairs, and the player's chosen start. */
import { RNG, clamp, setUid } from "../core/util.js";
import { generateWorld, GEN_VERSION, W, idx } from "../world/worldgen.js";
import { CULTURES, CULTURE_IDS, placeName, TINCTURES, METALS, COLOURS, DIVISIONS, CHARGES } from "../data/names.js";
import { RES, RES_INFO } from "../data/defs.js";
import { G, K, ST, CH } from "./state.js";
import { makeChar, marry, randomLook } from "./chars.js";
import { seedTown, clearGridCache } from "./city.js";
import { ensureAdventure } from "./poi.js";
import { initExplore } from "./explore.js";

export function randomArms(rng) {
  const metalFirst = rng.chance(0.4);
  const a = metalFirst ? rng.pick(METALS) : rng.pick(COLOURS);
  const b = metalFirst ? rng.pick(COLOURS) : rng.pick(METALS);
  return { div: rng.pick(DIVISIONS), t1: a, t2: b, charge: rng.pick(CHARGES.slice(1)), tc: rng.chance(0.5) ? b : rng.pick(metalFirst ? COLOURS : METALS) };
}

export function blankKingdom(id, o) {
  return Object.assign({
    id, name: "", region: "", culture: "anglic", color: "#888", color2: "#ddd", arms: null, ruler: null, capital: null,
    gold: 500, alive: true, minor: false, rank: "count", pirate: false, rebel: null,
    allies: [], truces: {}, trades: [], naps: [], overlord: null, mem: {}, claims: [],
    laws: { succession: "primogeniture", authority: "medium", conscription: "levy", serfdom: "tenants", trade: "tolls", faith: "orthodox", justice: "mixed", service: "service" },
    council: { chancellor: null, marshal: null, steward: null, spymaster: null, chaplain: null, admiral: null },
    authority: 50, legitimacy: 60, infamy: 0, taxRate: 0.12, exhaustion: 0, renown: 0,
    policy: {}, ai: { agg: 0.5, greed: 0.5, honor: 0.5, naval: 0.5, build: 0.5 },
    ledger: [], month: { inc: {}, exp: {} }, lastWarDay: -9999, founded: 0, history: [],
  }, o);
}

function kingdomColor(rng, used) {
  for (let t = 0; t < 30; t++) {
    const hue = rng.int(0, 359);
    if (used.every((u) => Math.min(Math.abs(u - hue), 360 - Math.abs(u - hue)) > 26)) { used.push(hue); return hue; }
  }
  return rng.int(0, 359);
}
const hsl = (h, s, l) => {
  s /= 100; l /= 100;
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))); };
  const x = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
  return "#" + x(f(0)) + x(f(8)) + x(f(4));
};

/* Candidate starting places for the new-game screen. */
export function startOptions(world, seed, startType) {
  const prev = { s: G.s, world: G.world, rng: G.rng };
  const s = buildPolitics(world, seed);
  const out = pickStarts(s, startType, new RNG(seed + 99)).map((sid) => {
    const st = s.settlements[sid];
    const k = s.kingdoms[st.owner];
    return { sid, name: st.name, type: st.type, coastal: st.coastal, owner: k.name, minor: k.minor, culture: st.culture, deposits: st.deposits, x: st.x, y: st.y };
  });
  Object.assign(G, prev);
  return out;
}

function pickStarts(s, startType, rng) {
  if (startType === "pretender") {
    return s.kingdoms.filter((k) => !k.minor && !k.pirate && k.alive).map((k) => k.capital).slice(0, 6);
  }
  const pool = s.settlements.filter((st) => {
    const k = s.kingdoms[st.owner];
    if (startType === "free") return k.minor && st.type !== "city";
    return !k.minor && !k.pirate && k.capital !== st.id && st.type !== "city";
  });
  pool.sort((a, b) => (b.coastal ? 1 : 0) - (a.coastal ? 1 : 0) || b.score - a.score);
  return rng.shuffle(pool.slice(0, 14)).slice(0, 5).map((st) => st.id);
}

/* World + kingdoms + people, without the player's start. */
function buildPolitics(world, seed) {
  const rng = new RNG(seed ^ 0x5bd1e995);
  G.world = world; G.rng = rng;
  const s = (G.s = {
    version: 1, seed, layout: world.layout, day: 0, settlements: [], kingdoms: [], chars: [], armies: [], fleets: [], wars: [],
    sieges: [], campaigns: [], routes: [], camps: [], battles: [], chronicle: [], toasts: [], pendingDeaths: [],
    events: { pending: [], last: {}, flags: {}, mods: [] }, weather: { type: "clear", until: 10, wind: 0.3 },
    player: { kid: null }, nextId: 1, stats: { battlesWon: 0, battlesLost: 0, sieges: 0, landings: 0, shipsCaptured: 0 },
  });
  clearGridCache();
  // ---- settlement types
  const sts = world.settlements.map((w) => ({ ...w }));
  const byScore = sts.slice().sort((a, b) => b.score - a.score);
  const nCity = Math.round(sts.length * 0.2);
  byScore.slice(0, nCity).forEach((st) => (st.type = "city"));
  for (const st of sts) {
    if (st.type) continue;
    if (st.terrain.hills > 0.25 || (st.biome === 7 && rng.chance(0.7)) || rng.chance(0.18)) st.type = "castle";
    else st.type = "village";
  }
  s.settlements = sts.map((st) => ({
    id: st.id, name: "", x: st.x, y: st.y, type: st.type, culture: "anglic", owner: null, occ: null, holder: null, governor: null,
    score: st.score, coastal: st.coastal, dock: st.dock, deposits: st.deposits, terrain: st.terrain, area: st.area, neighbors: st.neighbors, biome: st.biome, onRiver: st.onRiver,
    pop: 0, prosperity: 50, happy: 60, unrest: 0, stock: {}, b: [], garrison: {}, manpower: 0, dev: 0, queue: [], shipQueue: [], mods: [], plague: 0, siege: null,
    income: { tax: 0, trade: 0 }, prod: {}, cons: {}, prices: {}, founded: true,
  }));

  // ---- kingdoms grown over the province graph
  const nK = clamp(Math.round(sts.length / 9), 5, 9);
  const cities = s.settlements.filter((st) => st.type === "city").sort((a, b) => b.score - a.score);
  const caps = [];
  for (const c of cities) {
    if (caps.length >= nK) break;
    if (caps.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > 38)) caps.push(c);
  }
  for (const c of cities) { if (caps.length >= nK) break; if (!caps.includes(c) && caps.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > 24)) caps.push(c); }
  const cultures = rng.shuffle(CULTURE_IDS.slice());
  const hues = [];
  const target = Math.floor((sts.length * 0.8) / caps.length);
  const front = caps.map((c, i) => ({ k: i, list: [c.id] }));
  caps.forEach((c, i) => {
    const culture = cultures[i % cultures.length];
    const hue = kingdomColor(rng, hues);
    const k = blankKingdom(i, {
      culture, rank: "king", capital: c.id, color: hsl(hue, 62, 42), color2: hsl((hue + 180) % 360, 45, 78), hue,
      gold: rng.int(1200, 2600), ai: { agg: rng.range(0.15, 0.95), greed: rng.next(), honor: rng.next(), naval: rng.next(), build: rng.range(0.3, 0.9) },
      arms: randomArms(rng),
    });
    s.kingdoms.push(k);
    c.owner = i;
  });
  // round-robin growth to nearest unclaimed neighbours
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of front) {
      const owned = s.settlements.filter((st) => st.owner === f.k);
      if (owned.length >= target) continue;
      let best = null, bd = 1e9;
      for (const st of owned) for (const nid of st.neighbors) {
        const n = s.settlements[nid];
        if (n.owner != null) continue;
        const cap = s.settlements[s.kingdoms[f.k].capital];
        const d = Math.hypot(n.x - cap.x, n.y - cap.y) + rng.range(0, 8);
        if (d < bd) { bd = d; best = n; }
      }
      if (best && bd < 70) { best.owner = f.k; grew = true; }
    }
  }
  // leftover settlements: independent counties (neighbours merged up to 3) and island realms
  for (const st of s.settlements) {
    if (st.owner != null) continue;
    const id = s.kingdoms.length;
    const hue = kingdomColor(rng, hues);
    const near = s.kingdoms.filter((k) => !k.minor).sort((a, b) => Math.hypot(ST(a.capital).x - st.x, ST(a.capital).y - st.y) - Math.hypot(ST(b.capital).x - st.x, ST(b.capital).y - st.y))[0];
    const k = blankKingdom(id, {
      minor: true, rank: "count", capital: st.id, culture: rng.chance(0.7) && near ? near.culture : rng.pick(CULTURE_IDS),
      color: hsl(hue, 40, 48), color2: hsl((hue + 160) % 360, 35, 80), hue, gold: rng.int(300, 700), arms: randomArms(rng),
      ai: { agg: rng.range(0.1, 0.6), greed: rng.next(), honor: rng.next(), naval: rng.next(), build: rng.range(0.3, 0.8) },
    });
    s.kingdoms.push(k);
    st.owner = id;
    const queue = [st];
    while (queue.length && s.settlements.filter((x) => x.owner === id).length < 3) {
      const cur = queue.shift();
      for (const nid of cur.neighbors) { const n = s.settlements[nid]; if (n.owner == null && rng.chance(0.6)) { n.owner = id; queue.push(n); } }
    }
    const n = s.settlements.filter((x) => x.owner === id).length;
    if (n >= 3) k.rank = "duke";
    // the most important settlement is the seat
    const best = s.settlements.filter((x) => x.owner === id).sort((a, b) => (b.type === "city") - (a.type === "city") || b.score - a.score)[0];
    k.capital = best.id;
  }
  // cultures and names
  const used = new Set();
  for (const st of s.settlements) { st.culture = s.kingdoms[st.owner].culture; st.name = placeName(rng, st.culture, used); }
  for (const k of s.kingdoms) {
    k.region = placeName(rng, k.culture, used).replace(/ \d$/, "");
    const C = CULTURES[k.culture];
    if (k.minor) k.name = (k.rank === "duke" ? "Duchy of " : ST(k.capital).type === "city" ? "Free City of " : "County of ") + (ST(k.capital).type === "city" && k.rank !== "duke" ? ST(k.capital).name : k.region);
    else k.name = rng.pick(C.realm) + " " + k.region;
    k.adj = k.region;
  }
  // corsairs: a landless faction of sea raiders
  const pid = s.kingdoms.length;
  s.kingdoms.push(blankKingdom(pid, {
    name: "The Corsair Brotherhood", region: "Corsairs", culture: "norse", pirate: true, minor: true, rank: "count", capital: null,
    color: "#2a2a2a", color2: "#c9c2b0", gold: 99999, arms: { div: "plain", t1: "sable", t2: "argent", charge: "moon", tc: "argent" },
    ai: { agg: 1, greed: 1, honor: 0, naval: 1, build: 0 },
  }));

  // ---- people
  for (const k of s.kingdoms) {
    const ruler = makeChar({ culture: k.culture, kingdom: k.id, role: "ruler", age: rng.int(24, 58), female: rng.chance(0.2) });
    k.ruler = ruler.id;
    k.dynasty = ruler.dynasty;
    if (k.pirate) { ruler.traits = ["cruel", "brave", "seafarer"]; ruler.skills.sea = 16; continue; }
    if (rng.chance(0.85)) {
      const sp = makeChar({ culture: rng.chance(0.7) ? k.culture : rng.pick(CULTURE_IDS), kingdom: k.id, role: "spouse", age: clamp(Math.round(-ruler.born / 360 + rng.gauss() * 6 - 2), 18, 60), female: !ruler.female });
      marry(ruler.id, sp.id, false);
      const nkids = rng.int(0, 4);
      for (let i = 0; i < nkids; i++) {
        const age = clamp(Math.floor((-ruler.born) / 360) - 18 - rng.int(0, 14), 0, 30);
        const kid = makeChar({ culture: k.culture, kingdom: k.id, dynasty: ruler.dynasty, father: ruler.female ? sp.id : ruler.id, mother: ruler.female ? ruler.id : sp.id, age });
        ruler.children.push(kid.id); sp.children.push(kid.id);
      }
    }
    // nobles hold most non-capital settlements of major kingdoms
    for (const st of s.settlements) {
      if (st.owner !== k.id || st.id === k.capital) continue;
      if (k.minor || (st.type === "village" && rng.chance(0.4))) continue;
      const lord = makeChar({ culture: k.culture, kingdom: k.id, role: "noble", age: rng.int(20, 62), female: rng.chance(0.15) });
      st.holder = lord.id;
    }
    // a few landless courtiers
    for (let i = 0; i < (k.minor ? 1 : 3); i++) makeChar({ culture: k.culture, kingdom: k.id, role: "noble", age: rng.int(20, 55), female: rng.chance(0.25) });
  }

  // ---- towns, stocks, garrisons
  for (const st of s.settlements) initSettlement(st, rng);
  // AI councils
  for (const k of s.kingdoms) if (!k.pirate) autoCouncil(k);
  return s;
}

export function initSettlement(st, rng) {
  const big = st.type === "city", castle = st.type === "castle";
  st.pop = Math.round((big ? rng.int(2400, 4200) : castle ? rng.int(500, 900) : rng.int(500, 1000)) * (0.8 + st.terrain.fert * 0.3));
  st.prosperity = rng.int(35, 65);
  st.happy = rng.int(50, 70);
  const L = [["house", big ? 2 : 1], ["farm", 1], ["farm", 1]];
  if (big) L.push(["house", 2], ["house", 2], ["house", 1], ["market", 1], ["church", 1], ["farm", 2], ["blacksmith", 1], ["warehouse", 1], ["walls", 2], ["tower", 2], ["barracks", 1], ["tavern", 1], ["mill", 1], ["workshop", 1], ["keep", 1]);
  if (castle) L.push(["keep", 1], ["walls", 1], ["tower", 1], ["barracks", 1], ["house", 1], ["stable", 1]);
  if (!big && !castle) L.push(["house", 1], ["pasture", 1], ["lumber", 1]);
  if (st.terrain.forest > 0.2) L.push(["lumber", 1]);
  if (st.terrain.hills > 0.2) L.push(["quarry", 1]);
  if (st.deposits.includes("iron") && (big || castle)) L.push(["mine", 1]);
  if (st.deposits.includes("horses") && !L.some((x) => x[0] === "stable")) L.push(["stable", 1]);
  if (st.coastal) { L.push(["fishery", 1]); if (big) L.push(["harbor", 1], ["docks", 1]); else if (rng.chance(0.35)) L.push(["docks", 1]); }
  seedTown(st, L);
  for (const r of RES) st.stock[r] = 0;
  Object.assign(st.stock, { food: st.pop * 0.25, wood: 120, stone: 80, iron: 25, tools: 20, weapons: big ? 80 : 30, armor: big ? 30 : 8, livestock: 30, horses: castle || big ? 20 : 4, luxury: big ? 25 : 2, naval: st.coastal ? 30 : 0, steel: big ? 8 : 0 });
  for (const r of RES) st.prices[r] = RES_INFO[r].base;
  const g = {};
  if (big) Object.assign(g, { levy: { n: 160, xp: 0.1 }, militia: { n: 100, xp: 0.1 }, menat: { n: 70, xp: 0.3 }, xbow: { n: 40, xp: 0.3 } });
  else if (castle) Object.assign(g, { levy: { n: 90, xp: 0.1 }, militia: { n: 60, xp: 0.1 }, menat: { n: 50, xp: 0.3 }, sergeant: { n: 15, xp: 0.3 } });
  else Object.assign(g, { levy: { n: 50, xp: 0 }, militia: { n: 25, xp: 0 } });
  st.garrison = g;
  st.manpower = Math.round(st.pop * 0.05);
}

export function autoCouncil(k) {
  const pool = G.s.chars.filter((c) => c.alive && c.kingdom === k.id && c.role !== "child" && c.id !== k.ruler);
  const usedC = new Set(Object.values(k.council).filter((x) => x != null));
  const skillOf = { chancellor: "dip", marshal: "mar", steward: "ste", spymaster: "int", chaplain: "lea", admiral: "sea" };
  for (const seat of Object.keys(k.council)) {
    if (k.council[seat] != null && CH(k.council[seat])?.alive) continue;
    const best = pool.filter((c) => !usedC.has(c.id)).sort((a, b) => b.skills[skillOf[seat]] - a.skills[skillOf[seat]])[0];
    if (best) { k.council[seat] = best.id; usedC.add(best.id); }
  }
}

export function newId() { return G.s.nextId++; }

export function makeArmy(kid, x, y, units, commander = null, name = null) {
  const s = G.s;
  const a = {
    id: newId(), kingdom: kid, name: name || armyName(kid), commander, x, y, path: null, pathI: 0, units,
    food: 60, morale: 0.85, task: { type: "idle" }, fleet: null, home: null, moved: 0, paid: true, xpGain: 0, stance: "normal",
  };
  s.armies.push(a);
  return a;
}
const ORD = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
export function armyName(kid) {
  const n = G.s.armies.filter((a) => a.kingdom === kid).length;
  const k = K(kid);
  return k.pirate ? "Corsair band" : `${ORD[n % 10]} Host of ${k.region}`;
}
export function makeFleet(kid, x, y, ships, admiral = null, name = null) {
  const f = { id: newId(), kingdom: kid, name: name || fleetName(kid), admiral, x, y, path: null, pathI: 0, ships, supplies: 90, condition: 1, task: { type: "idle" }, cargo: [], home: null };
  G.s.fleets.push(f);
  return f;
}
export function fleetName(kid) {
  const k = K(kid);
  const n = G.s.fleets.filter((f) => f.kingdom === kid).length;
  return k.pirate ? G.rng.pick(["Black Sails", "Red Tide", "Wolves of the Sea", "Kraken's Teeth", "Salt Reavers"]) : `${ORD[n % 10]} Fleet of ${k.region}`;
}

/* ---------- Public: new game ---------- */
export function newGame(o) {
  const world = generateWorld(o.seed, o.layout, { version: o.genVersion });
  const s = buildPolitics(world, o.seed);
  s.genV = o.genVersion || GEN_VERSION;
  const rng = G.rng;
  s.difficulty = o.difficulty || "normal";
  s.startType = o.startType || "free";

  // initial armies and fleets for AI realms
  for (const k of s.kingdoms) {
    if (k.pirate) continue;
    const cap = ST(k.capital);
    const size = s.settlements.filter((st) => st.owner === k.id).length;
    if (!k.minor) {
      const gen = G.s.chars.filter((c) => c.kingdom === k.id && c.role === "noble" && c.alive).sort((a, b) => b.skills.mar - a.skills.mar)[0];
      makeArmy(k.id, cap.x + 0.5, cap.y + 0.5, { levy: { n: 180 + size * 30, xp: 0.1 }, militia: { n: 100 + size * 15, xp: 0.1 }, menat: { n: 60 + size * 15, xp: 0.3 }, pike: { n: 40, xp: 0.2 }, sergeant: { n: 20 + size * 4, xp: 0.3 }, knight: { n: 10 + size * 2, xp: 0.5 } }, gen ? gen.id : k.ruler);
      const port = s.settlements.find((st) => st.owner === k.id && st.coastal && st.dock);
      if (port && rng.chance(0.4 + k.ai.naval * 0.6)) {
        const f = makeFleet(k.id, port.dock.x + 0.5, port.dock.y + 0.5, { cog: { n: rng.int(2, 4), hp: 1 }, longship: { n: rng.int(1, 4), hp: 1 }, galley: { n: rng.int(0, 2), hp: 1 } });
        f.home = port.id;
      }
    }
  }
  // corsair fleets roam the open sea
  const pk = s.kingdoms.find((k) => k.pirate);
  for (let i = 0; i < 3; i++) {
    const sea = randomOpenSea(rng);
    if (sea) {
      const f = makeFleet(pk.id, sea.x + 0.5, sea.y + 0.5, { longship: { n: rng.int(3, 6), hp: 1 }, galley: { n: rng.int(0, 1), hp: 1 } }, pk.ruler);
      f.task = { type: "raid" };
      f.marines = rng.int(80, 160);
    }
  }

  // initial relations and a few alliances and grudges
  for (const a of s.kingdoms) for (const b of s.kingdoms) {
    if (a.id >= b.id || a.pirate || b.pirate) continue;
    const v = (a.culture === b.culture ? 12 : 0) + rng.int(-25, 25);
    a.mem[b.id] = [{ v, v0: v, why: v >= 0 ? "Old friendship" : "Old grudge", left: 9999, full: 9999 }];
    b.mem[a.id] = [{ v, v0: v, why: v >= 0 ? "Old friendship" : "Old grudge", left: 9999, full: 9999 }];
  }

  setupPlayer(o, s, rng);
  s.playerName = o.ruler && o.ruler.name;
  setUid(1);
  // the world beyond the towns: ruins, outlaws, monasteries, caravans; and what the player knows of it
  ensureAdventure();
  initExplore(true);
  return s;
}

export function randomOpenSea(rng) {
  const w = G.world;
  for (let t = 0; t < 400; t++) {
    const x = rng.int(4, W - 5), y = rng.int(4, w.H - 5);
    const i = idx(x, y);
    if (w.ocean[i] && w.h[i] < -0.12) return { x, y };
  }
  return null;
}

function setupPlayer(o, s, rng) {
  const type = o.startType || "free";
  let sid = o.startSid;
  const starts = pickStarts(s, type, new RNG(o.seed + 99));
  if (sid == null || !starts.includes(sid)) sid = starts[0];
  const r = o.ruler || {};
  const culture = r.culture || (sid != null ? ST(sid).culture : "anglic");
  const focusSkills = { warrior: { mar: 12, prw: 13 }, steward: { ste: 13 }, diplomat: { dip: 13 }, schemer: { int: 13 }, mariner: { sea: 13, mar: 9 } };
  const pc = makeChar({ culture, female: !!r.female, age: r.age || 26, name: r.name || undefined, dynasty: r.dynasty || undefined, role: "ruler", look: r.look || randomLook(rng, culture), traits: r.traits || ["ambitious", "brave", "diligent"] });
  pc.skills = { mar: 8, ste: 8, dip: 8, int: 6, lea: 6, prw: 9, sea: 5, ...(focusSkills[r.focus] || {}) };
  pc.renown = 40;
  pc.gear = { armor: 2, weapon: 2, horse: 2 };

  let kid;
  if (type === "free") {
    const st = ST(sid);
    const k = K(st.owner);
    // the old count retires into your service
    const old = CH(k.ruler); old.role = "noble";
    kid = k.id;
    k.ruler = pc.id;
    // the county is yours: just this settlement
    for (const o2 of s.settlements) if (o2.owner === kid && o2.id !== sid) o2.owner = kid;
    k.capital = sid; k.rank = "count"; k.minor = true;
    k.gold = 900;
  } else if (type === "vassal") {
    const st = ST(sid);
    const lord = K(st.owner);
    kid = s.kingdoms.length;
    const k = blankKingdom(kid, { culture: st.culture, minor: true, rank: "count", capital: sid, color: lightenFrom(lord.color), color2: lord.color2, arms: o.arms || randomArms(rng), gold: 700, overlord: lord.id, ai: { agg: 0.5, greed: 0.5, honor: 0.5, naval: 0.5, build: 0.5 } });
    s.kingdoms.push(k);
    k.ruler = pc.id;
    st.owner = kid; st.holder = null;
    // a neighbouring village comes with the fief
    const extra = st.neighbors.map(ST).find((n) => n.owner === lord.id && n.type === "village" && n.id !== lord.capital);
    if (extra) { extra.owner = kid; extra.holder = null; }
    lord.vassals = lord.vassals || [];
    lord.vassals.push(kid);
    k.mem[lord.id] = [{ v: 25, v0: 25, why: "Sworn liege", left: 9999, full: 9999 }];
    lord.mem[kid] = [{ v: 20, v0: 20, why: "Loyal vassal", left: 9999, full: 9999 }];
  } else {
    // pretender: no land, an army aboard a fleet, and a claim on a throne
    const target = K(ST(sid).owner);
    kid = s.kingdoms.length;
    const k = blankKingdom(kid, { culture, minor: true, rank: "count", capital: null, color: "#6b2a8a", color2: "#e0c060", arms: o.arms || randomArms(rng), gold: 2500, ai: {} });
    s.kingdoms.push(k);
    k.ruler = pc.id;
    k.claimOn = target.id;
    k.landless = true;
    const port = s.settlements.filter((x) => x.owner === target.id && x.coastal && x.dock).sort((a, b) => a.score - b.score)[0] || ST(target.capital);
    const sea = nearestSea(port.dock ? port.dock.x : port.x, port.dock ? port.dock.y : port.y, 9);
    const f = makeFleet(kid, sea.x + 0.5, sea.y + 0.5, { cog: { n: 5, hp: 1 }, longship: { n: 3, hp: 1 } }, null, "Exile Fleet");
    const a = makeArmy(kid, sea.x + 0.5, sea.y + 0.5, { merc: { n: 220, xp: 0.5 }, menat: { n: 120, xp: 0.4 }, longbow: { n: 120, xp: 0.3 }, levy: { n: 160, xp: 0.1 }, sergeant: { n: 30, xp: 0.4 } }, pc.id, "Army of the True Claim");
    a.fleet = f.id; f.cargo = [a.id]; a.food = 90;
    s.pendingWar = { attacker: kid, defender: target.id, goal: { type: "throne", kid: target.id } };
  }
  pc.kingdom = kid;
  const k = K(kid);
  k.isPlayer = true;
  k.dynasty = pc.dynasty;
  if (o.realmName) k.name = o.realmName;
  else if (type !== "pretender") k.name = "County of " + ST(k.capital).name;
  else k.name = "House " + pc.dynasty + " in Exile";
  if (o.arms) k.arms = o.arms;
  if (o.color) k.color = o.color;
  if (o.color2) k.color2 = o.color2;
  k.region = k.capital != null ? ST(k.capital).name : pc.dynasty;
  k.ai = { agg: 0, greed: 0, honor: 1, naval: 0, build: 0 };
  k.taxRate = 0.12;
  s.player = { kid, starts: type };
  // household: a spouse? the player starts unmarried and seeks a match through diplomacy
  // the player's companions: two landless knights for generals and council
  for (let i = 0; i < 2; i++) { const c = makeChar({ culture, kingdom: kid, role: "noble", age: rng.int(22, 45), female: rng.chance(0.2) }); c.skills.mar += 3; }
  const st = k.capital != null ? ST(k.capital) : null;
  if (st) {
    st.stock.weapons += 40; st.stock.armor += 10; st.stock.food += 200;
    const a = makeArmy(kid, st.x + 0.5, st.y + 0.5, { levy: { n: 80, xp: 0.1 }, militia: { n: 40, xp: 0.1 }, menat: { n: 20, xp: 0.3 } }, pc.id, "Household Guard");
    a.home = st.id;
  }
}

function lightenFrom(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 50), g = Math.min(255, ((n >> 8) & 255) + 30), b = Math.min(255, (n & 255) + 10);
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function nearestSea(x, y, minDist = 0) {
  const w = G.world;
  let best = null, bd = 1e9;
  for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) {
    const nx = Math.round(x) + dx, ny = Math.round(y) + dy;
    if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= w.H - 1) continue;
    const i = idx(nx, ny);
    if (!w.ocean[i]) continue;
    const d = Math.hypot(dx, dy);
    if (d >= minDist && d < bd) { bd = d; best = { x: nx, y: ny }; }
  }
  return best || { x, y };
}
