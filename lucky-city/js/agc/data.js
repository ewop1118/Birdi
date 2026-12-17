/* Lucky City · Air & Ground Command · data.js
   A separate game mode with its own progression and its own fictional currency (Merit), which
   can't be bought and never touches the Lucky City wallet. This file is small and loads with the
   rest of Lucky City so the mode's save section is validated like everything else; the heavy parts
   (terrain, simulation, renderer, interface) load only when the mode is opened.

   Everything here is original and fictional: aircraft, unit classes, maps, ranks and emblems. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const AGC = (LC.AGC = LC.AGC || {});

  /* ---------- Aircraft ----------
     Units: speeds in cells per second (1 cell = 10 m, so ×36 = km/h); rates in radians per second. */
  const AIRCRAFT = [
    { id: "kestrel", name: "Kestrel K-2", role: "Multirole fighter", rank: 0, cost: 0,
      desc: "A forgiving all-rounder with steady handling, four rockets for ground support and a good climb. The aircraft every Command pilot learns on.",
      stall: 5.5, cruise: 11, max: 16, accel: 0.55, bank: 1.25, pitch: 0.95, roll: 3.2, hp: 100,
      gun: { rate: 11, dmg: 4.5, spread: 0.018, speed: 60, life: 1.15 }, ord: { kind: "rockets", count: 4, dmg: 70, radius: 7, reload: 40 },
      shape: "prop", wing: 1, stats: { speed: 3, agility: 3, climb: 3, armor: 3, fire: 3 } },
    { id: "swiftlet", name: "Swiftlet S-4", role: "Light dogfighter", rank: 2, cost: 900,
      desc: "Tiny, light and astonishingly nimble. It out-turns everything in the sky but can't take many hits, and it carries no ordnance at all.",
      stall: 4.8, cruise: 11.5, max: 16.5, accel: 0.65, bank: 1.6, pitch: 1.25, roll: 4.4, hp: 70,
      gun: { rate: 14, dmg: 3.8, spread: 0.016, speed: 62, life: 1.1 }, ord: { kind: "none", count: 0 },
      shape: "light", wing: 0.85, stats: { speed: 3, agility: 5, climb: 4, armor: 1, fire: 3 } },
    { id: "halberd", name: "Halberd H-7", role: "Ground attacker", rank: 3, cost: 1600,
      desc: "A heavy twin-engine attacker built to support the army. Slow to turn, very hard to bring down, and six bombs that break up any armored column.",
      stall: 6, cruise: 10, max: 14.5, accel: 0.45, bank: 0.95, pitch: 0.75, roll: 2.3, hp: 170,
      gun: { rate: 8, dmg: 6, spread: 0.022, speed: 58, life: 1.2 }, ord: { kind: "bombs", count: 6, dmg: 120, radius: 10, reload: 50 },
      shape: "heavy", wing: 1.35, stats: { speed: 2, agility: 1, climb: 2, armor: 5, fire: 5 } },
    { id: "vantor", name: "Vantor V-9", role: "Interceptor", rank: 5, cost: 2800,
      desc: "Built for one job: get there first. Blistering top speed and climb, heavy guns, and wide turns. Fight it fast, in passes, never in a slow turning circle.",
      stall: 6.5, cruise: 14, max: 20, accel: 0.75, bank: 1.15, pitch: 0.9, roll: 3.4, hp: 110,
      gun: { rate: 10, dmg: 6.5, spread: 0.02, speed: 70, life: 1.05 }, ord: { kind: "rockets", count: 2, dmg: 70, radius: 7, reload: 45 },
      shape: "fast", wing: 0.95, stats: { speed: 5, agility: 2, climb: 5, armor: 3, fire: 4 } },
    { id: "aurora", name: "Aurora X-1", role: "Experimental jet", rank: 8, cost: 5200,
      desc: "The pride of the Command's test wing. A swept-wing jet with outstanding speed and good agility at speed. It loses energy quickly in tight turns at low speed.",
      stall: 8, cruise: 18, max: 25, accel: 0.9, bank: 1.3, pitch: 1.05, roll: 4, hp: 120,
      gun: { rate: 12, dmg: 6, spread: 0.017, speed: 80, life: 1 }, ord: { kind: "rockets", count: 6, dmg: 75, radius: 7, reload: 40 },
      shape: "jet", wing: 1, stats: { speed: 5, agility: 4, climb: 5, armor: 3, fire: 4 } },
  ];

  /* ---------- Ground forces (abstract unit classes) ---------- */
  const UNITS = [
    { id: "recon", name: "Recon Scouts", short: "Recon", rank: 0, cost: 0, deploy: 35, hp: 60, speed: 5.2, atk: 3, range: 22, sight: 90,
      desc: "Fast scouts with long sight. They reveal enemy units for everyone and capture points quickly. Weak in a straight fight." },
    { id: "armor", name: "Armored Column", short: "Armor", rank: 0, cost: 0, deploy: 80, hp: 220, speed: 2.8, atk: 11, range: 28, sight: 50,
      desc: "The backbone of any push: tough and hard-hitting, but slow. Especially strong against light units." },
    { id: "transport", name: "Transport Convoy", short: "Transport", rank: 0, cost: 0, deploy: 45, hp: 110, speed: 4.2, atk: 0, range: 0, sight: 45,
      desc: "Unarmed trucks that capture points twice as fast and carry supplies. Keep them escorted." },
    { id: "support", name: "Support Team", short: "Support", rank: 2, cost: 700, deploy: 55, hp: 100, speed: 3.6, atk: 2.5, range: 18, sight: 50,
      desc: "Repair and resupply: restores friendly units nearby, and keeps a damaged column in the fight." },
    { id: "airwing", name: "Air Support Wing", short: "Air wing", rank: 3, cost: 1200, deploy: 110, hp: 0, speed: 0, atk: 0, range: 0, sight: 0, air: true,
      desc: "Calls in a friendly fighter that hunts enemy aircraft and supports your units. Each call adds one aircraft to the sky." },
    { id: "defense", name: "Defensive Battery", short: "Defense", rank: 4, cost: 1500, deploy: 70, hp: 180, speed: 1.9, atk: 7, range: 34, sight: 55, aa: 70,
      desc: "Slow to move but formidable when dug in: stronger while holding, and it fires at enemy aircraft that fly low overhead." },
  ];

  /* ---------- Maps ---------- */
  // Positions are fractions of the map. Blue starts in the south-west, red in the north-east.
  const MAPS = [
    { id: "saltmere", name: "Saltmere Archipelago", rank: 0, seed: 7714, gen: "islands", time: "day",
      desc: "A chain of green islands joined by sandbars, ringed by open sea. Two airfields, five points, and long sightlines over the water.",
      blue: { base: [0.18, 0.8], field: [0.14, 0.86, 0] }, red: { base: [0.82, 0.2], field: [0.86, 0.14, 0] },
      points: [["A", 0.3, 0.55], ["B", 0.5, 0.5], ["C", 0.7, 0.45], ["D", 0.45, 0.28], ["E", 0.56, 0.74]],
      supply: [[0.36, 0.72], [0.64, 0.3], [0.5, 0.62]],
      islands: [[0.2, 0.8, 0.17], [0.8, 0.2, 0.17], [0.5, 0.5, 0.15], [0.3, 0.56, 0.1], [0.7, 0.44, 0.1], [0.45, 0.28, 0.1], [0.56, 0.74, 0.1], [0.36, 0.7, 0.08], [0.64, 0.3, 0.08], [0.25, 0.68, 0.06], [0.75, 0.32, 0.06], [0.4, 0.4, 0.06], [0.6, 0.6, 0.06]] },
    { id: "granite", name: "Granite Pass", rank: 3, seed: 3391, gen: "mountains", time: "dusk",
      desc: "A high valley between snow-capped ridges. Fly through the passes, use the peaks for cover, and fight for the river crossings.",
      blue: { base: [0.15, 0.75], field: [0.12, 0.82, 0] }, red: { base: [0.85, 0.25], field: [0.88, 0.18, 0] },
      points: [["A", 0.3, 0.62], ["B", 0.5, 0.5], ["C", 0.7, 0.38], ["D", 0.38, 0.38], ["E", 0.62, 0.62]],
      supply: [[0.24, 0.5], [0.76, 0.5], [0.5, 0.34]] },
    { id: "sunmere", name: "Sunmere Coast", rank: 5, seed: 9127, gen: "coast", time: "morning",
      desc: "Farmland and low hills meet a long surf-lined coast. Wide open ground for armor, and a sea flank for low-level attack runs.",
      blue: { base: [0.5, 0.86], field: [0.42, 0.9, 1] }, red: { base: [0.55, 0.14], field: [0.62, 0.1, 1] },
      points: [["A", 0.4, 0.66], ["B", 0.66, 0.6], ["C", 0.5, 0.48], ["D", 0.38, 0.32], ["E", 0.7, 0.34]],
      supply: [[0.28, 0.5], [0.8, 0.5], [0.55, 0.22]] },
    { id: "frontier", name: "The Frontier", rank: 0, seed: 5821, gen: "frontier", time: "day", size: 1536,
      desc: "A whole region 15 km across: an archipelago and open ocean, a river valley with lakes, the city of Port Halden and its works, eastern forests and a snow-capped northern range. Four airfields; pick where you take off.",
      blue: { base: [0.27, 0.8], field: [0.3, 0.88, 2] }, red: { base: [0.8, 0.3], field: [0.88, 0.28, 1] },
      extraFields: [{ key: "blue2", team: "blue", at: [0.36, 0.46, 1], name: "Westvale field" }, { key: "red2", team: "red", at: [0.74, 0.52, 1], name: "Eastwood field" }],
      points: [["A", 0.3, 0.66], ["B", 0.46, 0.4], ["C", 0.6, 0.6], ["D", 0.56, 0.22], ["E", 0.7, 0.78], ["F", 0.12, 0.6], ["G", 0.45, 0.66]],
      supply: [[0.22, 0.48], [0.78, 0.38], [0.55, 0.82]],
      frontier: {
        shore: 0.2, south: 0.93, range: 0.2,
        islands: [[0.11, 0.6, 0.06], [0.06, 0.74, 0.04], [0.13, 0.84, 0.035], [0.05, 0.47, 0.035], [0.1, 0.33, 0.03], [0.18, 0.96, 0.025], [0.04, 0.88, 0.02], [0.08, 0.53, 0.018]],
        river: [[0.62, 0.24], [0.6, 0.36], [0.52, 0.47], [0.5, 0.56], [0.41, 0.6], [0.33, 0.62], [0.22, 0.68], [0.15, 0.7]],
        lakes: [[0.64, 0.47, 0.035], [0.8, 0.67, 0.03], [0.38, 0.3, 0.025]],
        cities: [["Port Halden", 0.4, 0.72, "city", 0.045], ["Halden Works", 0.5, 0.74, "industry", 0.03], ["Kessel", 0.7, 0.4, "city", 0.025]],
      } },
  ];

  /* ---------- Ranks ---------- */
  const RANKS = [
    { name: "Recruit", xp: 0 }, { name: "Cadet", xp: 400 }, { name: "Flight Officer", xp: 1100 }, { name: "Flight Lead", xp: 2200 },
    { name: "Squadron Leader", xp: 3800 }, { name: "Wing Leader", xp: 6000 }, { name: "Group Captain", xp: 9000 },
    { name: "Air Commander", xp: 13000 }, { name: "Sky Marshal", xp: 18500 }, { name: "Legend of the Command", xp: 26000 },
  ];

  /* ---------- Cosmetics: paint schemes and tail emblems ---------- */
  const PAINTS = [
    { id: "field", name: "Field Olive", c: ["#5d6b3a", "#43502a", "#c9c3a0"], rank: 0, cost: 0, pattern: "camo" },
    { id: "sky", name: "Sky Grey", c: ["#8d9aa6", "#6b7886", "#e8eef3"], rank: 0, cost: 0, pattern: "plain" },
    { id: "sea", name: "Navy Blue", c: ["#2f4d78", "#1f3657", "#d6e2ee"], rank: 1, cost: 250, pattern: "plain" },
    { id: "desert", name: "Desert Sand", c: ["#c8a874", "#a4854f", "#f4e7cc"], rank: 2, cost: 400, pattern: "camo" },
    { id: "splinter", name: "Splinter Camo", c: ["#6f7d5a", "#3f4a33", "#b9b28e"], rank: 3, cost: 600, pattern: "splinter" },
    { id: "arctic", name: "Arctic White", c: ["#e3e8ec", "#a7b3bd", "#3d4a55"], rank: 4, cost: 800, pattern: "splinter" },
    { id: "racer", name: "Racer Red", c: ["#b3332f", "#7e1f1c", "#f1d9a8"], rank: 5, cost: 1100, pattern: "stripes" },
    { id: "midnight", name: "Midnight", c: ["#262b38", "#151821", "#6ec3ff"], rank: 6, cost: 1500, pattern: "stripes" },
    { id: "gold", name: "Command Gold", c: ["#c9a23e", "#8a6a1a", "#fff2c4"], rank: 8, cost: 3000, pattern: "metallic" },
  ];
  const EMBLEMS = [
    { id: "star", name: "Lone Star", rank: 0 }, { id: "wing", name: "Silver Wing", rank: 1 }, { id: "bolt", name: "Lightning", rank: 2 },
    { id: "hawk", name: "Hawk's Eye", rank: 4 }, { id: "crown", name: "Crown", rank: 6 }, { id: "comet", name: "Comet", rank: 8 },
  ];

  /* ---------- Aircraft upgrades (bought with Merit, per aircraft, three levels each) ----------
     Each level is a modest, honest improvement: a fully upgraded starter is still not a jet. */
  const UPGRADES = [
    { id: "engine", name: "Engine tuning", desc: "Higher top speed and quicker acceleration.", costs: [300, 750, 1500], per: { max: 0.035, accel: 0.07, cruise: 0.02 } },
    { id: "airframe", name: "Reinforced airframe", desc: "More armour: takes more hits before going down.", costs: [250, 650, 1300], per: { hp: 0.08 } },
    { id: "guns", name: "Gun upgrade", desc: "Harder-hitting rounds and a faster rate of fire.", costs: [300, 700, 1400], per: { dmg: 0.06, rate: 0.04 } },
  ];

  /* ---------- Daily challenges (3 a day, by real date) ---------- */
  const CHALLENGES = [
    { id: "kills3", text: "Shoot down 3 enemy aircraft", stat: "kills", target: 3, xp: 120, merit: 90 },
    { id: "kills6", text: "Shoot down 6 enemy aircraft", stat: "kills", target: 6, xp: 220, merit: 160 },
    { id: "ground5", text: "Knock out 5 ground units from the air", stat: "groundKills", target: 5, xp: 150, merit: 110 },
    { id: "caps4", text: "Capture 4 points with your army", stat: "captures", target: 4, xp: 140, merit: 100 },
    { id: "obj3", text: "Complete 3 battlefield objectives", stat: "objectives", target: 3, xp: 160, merit: 120 },
    { id: "win1", text: "Win a battle", stat: "wins", target: 1, xp: 150, merit: 120 },
    { id: "win2", text: "Win 2 battles", stat: "wins", target: 2, xp: 260, merit: 200 },
    { id: "deploy6", text: "Deploy 6 reinforcements", stat: "deployed", target: 6, xp: 100, merit: 80 },
    { id: "recon2", text: "Complete 2 reconnaissance sweeps", stat: "recon", target: 2, xp: 120, merit: 90 },
    { id: "fly10", text: "Fly for 10 minutes", stat: "flightSecs", target: 600, xp: 100, merit: 80 },
  ];

  /* ---------- Achievements ---------- */
  const ACH = [
    { id: "first_sortie", name: "Wheels Up", desc: "Finish your first battle.", check: (t) => t.matches >= 1, xp: 50, merit: 50 },
    { id: "first_kill", name: "First Victory", desc: "Shoot down an enemy aircraft.", check: (t) => t.kills >= 1, xp: 60, merit: 60 },
    { id: "ace", name: "Ace in a Day", desc: "Shoot down 5 aircraft in one battle.", check: (t, m) => m && m.kills >= 5, xp: 300, merit: 250 },
    { id: "first_win", name: "Field Commander", desc: "Win a battle.", check: (t) => t.wins >= 1, xp: 100, merit: 100 },
    { id: "wins10", name: "Veteran Commander", desc: "Win 10 battles.", check: (t) => t.wins >= 10, xp: 400, merit: 400 },
    { id: "kills50", name: "Fifty Victories", desc: "Shoot down 50 aircraft in total.", check: (t) => t.kills >= 50, xp: 500, merit: 400 },
    { id: "ground25", name: "Close Air Support", desc: "Knock out 25 ground units from the air.", check: (t) => t.groundKills >= 25, xp: 300, merit: 250 },
    { id: "caps25", name: "Map Painter", desc: "Capture 25 points.", check: (t) => t.captures >= 25, xp: 300, merit: 250 },
    { id: "clean", name: "Untouchable", desc: "Win a battle without losing your aircraft.", check: (t, m) => m && m.win && m.deaths === 0, xp: 250, merit: 200 },
    { id: "allobj", name: "By the Book", desc: "Complete every objective in a battle.", check: (t, m) => m && m.objTotal >= 3 && m.objectives === m.objTotal, xp: 300, merit: 250 },
    { id: "hangar3", name: "Growing Hangar", desc: "Own 3 aircraft.", check: () => Object.keys(st().owned).length >= 3, xp: 200, merit: 0 },
    { id: "allmaps", name: "World Traveler", desc: "Fight on every map.", check: (t) => MAPS.every((m) => t.maps[m.id]), xp: 300, merit: 200 },
  ];

  /* ---------- Save section ---------- */
  const STAT_KEYS = ["matches", "wins", "losses", "kills", "groundKills", "deaths", "captures", "objectives", "recon", "deployed", "flightSecs", "bestScore", "score"];
  function defState() {
    const stats = {}; STAT_KEYS.forEach((k) => (stats[k] = 0)); stats.maps = {};
    return {
      xp: 0, merit: 0,
      owned: { kestrel: 1 }, units: { recon: 1, armor: 1, transport: 1 }, paints: { field: 1, sky: 1 },
      selected: "kestrel", map: "saltmere", look: {}, // look[aircraftId] = { paint, emblem }
      upg: {}, // upg[aircraftId] = { engine, airframe, guns } levels 0–3
      settings: { gfx: "auto", invert: false, mouse: false, sens: 1 },
      stats, history: [], ach: {}, daily: { day: "", list: [] },
      active: null, // the battle in progress: { id, map, started } (rewards are paid once, for this id only)
      seq: 0, tutorial: false,
    };
  }
  const posInt = (n) => (typeof n === "number" && isFinite(n) ? Math.max(0, Math.round(n)) : 0);
  function validate(raw) {
    const d = defState();
    if (!raw || typeof raw !== "object") return d;
    d.xp = posInt(raw.xp); d.merit = posInt(raw.merit); d.seq = posInt(raw.seq); d.tutorial = !!raw.tutorial;
    const keep = (src, list) => { const o = {}; if (src && typeof src === "object") list.forEach((x) => { if (src[x.id]) o[x.id] = 1; }); return o; };
    d.owned = Object.assign({ kestrel: 1 }, keep(raw.owned, AIRCRAFT));
    d.units = Object.assign({ recon: 1, armor: 1, transport: 1 }, keep(raw.units, UNITS));
    d.paints = Object.assign({ field: 1, sky: 1 }, keep(raw.paints, PAINTS));
    if (d.owned[raw.selected]) d.selected = raw.selected;
    if (MAPS.some((m) => m.id === raw.map)) d.map = raw.map;
    if (raw.look && typeof raw.look === "object") AIRCRAFT.forEach((a) => {
      const l = raw.look[a.id];
      if (l && typeof l === "object") d.look[a.id] = { paint: d.paints[l.paint] ? l.paint : "field", emblem: EMBLEMS.some((e) => e.id === l.emblem) ? l.emblem : "star" };
    });
    if (raw.upg && typeof raw.upg === "object") AIRCRAFT.forEach((a) => {
      const u = raw.upg[a.id];
      if (u && typeof u === "object" && d.owned[a.id]) { const o = {}; UPGRADES.forEach((g) => { const n = Math.min(3, posInt(u[g.id])); if (n) o[g.id] = n; }); if (Object.keys(o).length) d.upg[a.id] = o; }
    });
    const s = raw.settings || {};
    d.settings = { gfx: ["auto", "low", "medium", "high"].includes(s.gfx) ? s.gfx : "auto", invert: !!s.invert, mouse: !!s.mouse, sens: typeof s.sens === "number" && isFinite(s.sens) ? U.clamp(s.sens, 0.5, 2) : 1 };
    STAT_KEYS.forEach((k) => (d.stats[k] = posInt(raw.stats && raw.stats[k])));
    if (raw.stats && raw.stats.maps && typeof raw.stats.maps === "object") MAPS.forEach((m) => { if (raw.stats.maps[m.id]) d.stats.maps[m.id] = posInt(raw.stats.maps[m.id]); });
    d.history = (Array.isArray(raw.history) ? raw.history : []).filter((h) => h && typeof h === "object" && MAPS.some((m) => m.id === h.map)).slice(0, 15).map((h) => ({
      t: posInt(h.t), map: h.map, ac: AIRCRAFT.some((a) => a.id === h.ac) ? h.ac : "kestrel", win: !!h.win, score: posInt(h.score), kills: posInt(h.kills), groundKills: posInt(h.groundKills),
      captures: posInt(h.captures), objectives: posInt(h.objectives), deaths: posInt(h.deaths), xp: posInt(h.xp), merit: posInt(h.merit), secs: posInt(h.secs),
    }));
    if (raw.ach && typeof raw.ach === "object") ACH.forEach((a) => { if (raw.ach[a.id]) d.ach[a.id] = posInt(raw.ach[a.id]); });
    if (raw.daily && typeof raw.daily.day === "string" && /^\d{4}-\d\d-\d\d$/.test(raw.daily.day)) {
      d.daily.day = raw.daily.day;
      d.daily.list = (Array.isArray(raw.daily.list) ? raw.daily.list : []).filter((c) => c && CHALLENGES.some((x) => x.id === c.id)).slice(0, 3)
        .map((c) => { const def = CHALLENGES.find((x) => x.id === c.id); return { id: c.id, prog: Math.min(def.target, posInt(c.prog)), done: !!c.done, claimed: !!c.claimed }; });
    }
    if (raw.active && typeof raw.active === "object" && posInt(raw.active.id)) d.active = { id: posInt(raw.active.id), map: String(raw.active.map || "").slice(0, 20), started: posInt(raw.active.started) };
    return d;
  }
  if (LC.Storage) LC.Storage.addSection({ key: "agc", def: defState, validate });
  const st = () => S().agc;

  /* ---------- Progression ---------- */
  function rankInfo(xp) {
    xp = xp == null ? st().xp : xp;
    let i = 0;
    RANKS.forEach((r, k) => { if (xp >= r.xp) i = k; });
    const next = RANKS[i + 1] || null;
    return { index: i, name: RANKS[i].name, xp, next, pct: next ? (xp - RANKS[i].xp) / (next.xp - RANKS[i].xp) : 1 };
  }
  const aircraft = (id) => AIRCRAFT.find((a) => a.id === id) || AIRCRAFT[0];
  const unitDef = (id) => UNITS.find((u) => u.id === id);
  const mapDef = (id) => MAPS.find((m) => m.id === id) || MAPS[0];
  const look = (id) => st().look[id] || { paint: "field", emblem: "star" };
  const paintColors = (id) => (PAINTS.find((p) => p.id === look(id).paint) || PAINTS[0]).c;

  const upgLevel = (acId, upgId) => ((st().upg && st().upg[acId]) || {})[upgId] || 0;
  /** An aircraft's flight model with its bought upgrades applied (a copy; the catalogue is unchanged). */
  function upgraded(def) {
    const d = JSON.parse(JSON.stringify(def));
    UPGRADES.forEach((g) => {
      const n = upgLevel(def.id, g.id); if (!n) return;
      const k = (key) => 1 + (g.per[key] || 0) * n;
      if (g.id === "engine") { d.max *= k("max"); d.accel *= k("accel"); d.cruise *= k("cruise"); }
      if (g.id === "airframe") d.hp = Math.round(d.hp * k("hp"));
      if (g.id === "guns") { d.gun.dmg *= k("dmg"); d.gun.rate *= k("rate"); }
    });
    return d;
  }
  /** Buy the next level of an upgrade for an aircraft you own. */
  function buyUpgrade(acId, upgId) {
    const g = UPGRADES.find((x) => x.id === upgId), a = AIRCRAFT.find((x) => x.id === acId);
    if (!g || !a) return { ok: false, reason: "Unknown upgrade." };
    if (!st().owned[acId]) return { ok: false, reason: "You don't own this aircraft." };
    const n = upgLevel(acId, upgId);
    if (n >= 3) return { ok: false, reason: "Already fully upgraded." };
    const cost = g.costs[n];
    if (st().merit < cost) return { ok: false, reason: "You need " + U.num(cost) + " Merit (you have " + U.num(st().merit) + ")." };
    st().merit -= cost;
    st().upg = st().upg || {};
    st().upg[acId] = Object.assign({}, st().upg[acId], { [upgId]: n + 1 });
    if (LC.Storage) LC.Storage.save();
    return { ok: true, level: n + 1 };
  }

  function canUnlock(item, owned) {
    if (owned) return { ok: false, reason: "Already yours." };
    if (rankInfo().index < item.rank) return { ok: false, reason: "Reach " + RANKS[item.rank].name + " rank." };
    if (st().merit < item.cost) return { ok: false, reason: "You need " + U.num(item.cost) + " Merit (you have " + U.num(st().merit) + ")." };
    return { ok: true };
  }
  /** Spend Merit to unlock an aircraft, a unit class or a paint scheme. Merit is earned in battle only. */
  function unlock(kind, id) {
    const list = kind === "aircraft" ? AIRCRAFT : kind === "unit" ? UNITS : PAINTS;
    const book = kind === "aircraft" ? st().owned : kind === "unit" ? st().units : st().paints;
    const item = list.find((x) => x.id === id);
    if (!item) return { ok: false, reason: "Unknown item." };
    const c = canUnlock(item, !!book[id]);
    if (!c.ok) return c;
    st().merit -= item.cost;
    book[id] = 1;
    checkAchievements(null);
    LC.Storage.save();
    return { ok: true, item };
  }
  function setLook(acId, paint, emblem) {
    const l = Object.assign({}, look(acId));
    if (paint && st().paints[paint]) l.paint = paint;
    if (emblem) { const e = EMBLEMS.find((x) => x.id === emblem); if (e && rankInfo().index >= e.rank) l.emblem = emblem; }
    st().look[acId] = l; LC.Storage.save();
  }
  const mapOpen = (m) => rankInfo().index >= m.rank;

  /* ---------- Daily challenges ---------- */
  function ensureDaily() {
    const d = st().daily, today = U.dayKey();
    if (d.day === today && d.list.length) return d.list;
    const rnd = U.seeded(U.hash("agc-daily-" + today + "-" + S().createdAt));
    const pool = CHALLENGES.slice(); U.shuffle(pool, rnd);
    const picked = [];
    pool.forEach((c) => { if (picked.length < 3 && !picked.some((p) => p.stat === c.stat)) picked.push(c); });
    d.day = today; d.list = picked.map((c) => ({ id: c.id, prog: 0, done: false, claimed: false }));
    LC.Storage.save();
    return d.list;
  }
  const challengeDef = (id) => CHALLENGES.find((c) => c.id === id);
  function claimChallenge(id) {
    const c = ensureDaily().find((x) => x.id === id);
    if (!c || !c.done || c.claimed) return null;
    const def = challengeDef(id);
    c.claimed = true;
    addXP(def.xp); st().merit += def.merit;
    LC.Storage.save();
    return def;
  }

  function addXP(n) {
    const before = rankInfo().index;
    st().xp += Math.max(0, Math.round(n));
    const after = rankInfo().index;
    return after > before ? RANKS[after].name : null;
  }
  function checkAchievements(match) {
    const got = [];
    const t = st().stats;
    ACH.forEach((a) => {
      if (st().ach[a.id]) return;
      let ok;
      try { ok = a.check(t, match); } catch (e) { ok = false; }
      if (ok) { st().ach[a.id] = Date.now(); addXP(a.xp); st().merit += a.merit; got.push(a); }
    });
    return got;
  }

  /* ---------- Battles and rewards ----------
     A battle gets an id when it starts. Its rewards are paid once, only while that id is the active
     battle, so reloading the results screen or finishing twice can never pay twice. A battle left
     unfinished (tab closed) is cleared on the next visit and pays nothing. */
  function startBattle(mapId) {
    const a = st();
    a.seq += 1;
    a.active = { id: a.seq, map: mapId, started: Date.now() };
    LC.Storage.saveNow();
    return a.active.id;
  }
  function abandonStale() {
    const a = st();
    if (!a.active) return false;
    a.active = null; LC.Storage.save();
    return true;
  }
  /** Rewards for a finished battle. Scaled from the player's score, with fixed win and participation parts. */
  function rewardsFor(r) {
    const score = Math.max(0, Math.round(r.score));
    const mins = Math.max(0, r.secs) / 60;
    const participation = Math.min(60, Math.round(mins * 8));
    const xp = Math.min(1400, Math.round(score * 0.35 + participation + (r.win ? 180 : 40)));
    const merit = Math.min(1000, Math.round(score * 0.18 + participation * 0.6 + (r.win ? 140 : 30)));
    return { xp, merit, participation };
  }
  function finishBattle(r) {
    const a = st();
    if (!a.active || a.active.id !== r.id) return { ok: false, reason: "This battle's rewards were already paid." };
    a.active = null;
    const rew = rewardsFor(r);
    const before = rankInfo();
    const t = a.stats;
    t.matches++; if (r.win) t.wins++; else t.losses++;
    ["kills", "groundKills", "deaths", "captures", "objectives", "recon", "deployed"].forEach((k) => (t[k] += posInt(r[k])));
    t.flightSecs += posInt(r.flightSecs); t.score += posInt(r.score); t.bestScore = Math.max(t.bestScore, posInt(r.score));
    t.maps[r.map] = (t.maps[r.map] || 0) + 1;
    a.merit += rew.merit;
    addXP(rew.xp);
    // daily challenges
    const prog = { kills: r.kills, groundKills: r.groundKills, captures: r.captures, objectives: r.objectives, wins: r.win ? 1 : 0, deployed: r.deployed, recon: r.recon, flightSecs: r.flightSecs };
    const doneNow = [];
    ensureDaily().forEach((c) => {
      if (c.done) return;
      const def = challengeDef(c.id);
      c.prog = Math.min(def.target, c.prog + posInt(prog[def.stat]));
      if (c.prog >= def.target) { c.done = true; doneNow.push(def); }
    });
    const ach = checkAchievements(r);
    const after = rankInfo();
    a.history.unshift({ t: Date.now(), map: r.map, ac: r.ac, win: !!r.win, score: posInt(r.score), kills: posInt(r.kills), groundKills: posInt(r.groundKills), captures: posInt(r.captures), objectives: posInt(r.objectives), deaths: posInt(r.deaths), xp: rew.xp, merit: rew.merit, secs: posInt(r.secs) });
    if (a.history.length > 15) a.history.length = 15;
    const unlocksNow = after.index > before.index ? unlocksAt(before.index + 1, after.index) : [];
    LC.Storage.saveNow();
    return { ok: true, rewards: rew, before, after, rankUp: after.index > before.index, challenges: doneNow, achievements: ach, unlocks: unlocksNow };
  }
  /** What becomes available between two ranks (inclusive). */
  function unlocksAt(from, to) {
    const out = [];
    for (let i = from; i <= to; i++) {
      AIRCRAFT.filter((x) => x.rank === i).forEach((x) => out.push("Aircraft: " + x.name));
      UNITS.filter((x) => x.rank === i).forEach((x) => out.push("Ground unit: " + x.name));
      MAPS.filter((x) => x.rank === i).forEach((x) => out.push("Map: " + x.name));
      PAINTS.filter((x) => x.rank === i && x.cost).forEach((x) => out.push("Paint: " + x.name));
      EMBLEMS.filter((x) => x.rank === i).forEach((x) => out.push("Emblem: " + x.name));
    }
    return out;
  }

  Object.assign(AGC, {
    AIRCRAFT, UNITS, MAPS, RANKS, PAINTS, EMBLEMS, CHALLENGES, ACH, UPGRADES, upgLevel, upgraded, buyUpgrade,
    state: st, defState, validate, rankInfo, aircraft, unitDef, mapDef, look, paintColors, canUnlock, unlock, setLook, mapOpen,
    ensureDaily, challengeDef, claimChallenge, addXP, checkAchievements, startBattle, abandonStale, rewardsFor, finishBattle, unlocksAt,
  });

  /* ---------- Lazy loader for the rest of the mode ---------- */
  const FILES = ["js/agc/world.js", "js/agc/sim.js", "js/agc/net.js", "js/agc/render.js", "js/agc/models3d.js", "js/agc/render3d.js", "js/agc/ui.js", "js/agc/mpclient.js", "js/agc/mpui.js"];
  let loading = null;
  AGC.load = function () {
    if (AGC.UI) return Promise.resolve();
    if (loading) return loading;
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "css/command.css"; document.head.append(css);
    loading = FILES.reduce((p, src) => p.then(() => new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("Couldn't load " + src)); document.body.append(s);
    })), Promise.resolve());
    return loading;
  };
  if (LC.Nav && root.document) {
    LC.Nav.register("command", {
      render() {},
      onShow(el) {
        document.body.classList.add("agc-mode");
        if (AGC.UI) { AGC.UI.show(el); return; }
        el.innerHTML = '<div class="agc-loading"><div class="agc-load-ring"></div><b>AIR &amp; GROUND COMMAND</b><span>Loading the hangar…</span></div>';
        AGC.load().then(() => AGC.UI.show(el)).catch((e) => { el.innerHTML = '<div class="agc-loading"><b>Couldn\'t load Air &amp; Ground Command.</b><span>' + U.esc(e.message) + '</span><a class="btn btn-gold" href="#/lobby">Back to Lucky City</a></div>'; });
      },
      onHide() { document.body.classList.remove("agc-mode"); if (AGC.UI) AGC.UI.hide(); },
      canLeave() { return AGC.UI && AGC.UI.canLeave ? AGC.UI.canLeave() : Promise.resolve(true); },
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = AGC;
})(typeof window !== "undefined" ? window : globalThis);
