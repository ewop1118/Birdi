/* Lucky City · empire-map.js
   The layout of Lucky City for the My Empire map: six districts, a street grid, and the lots
   that buildings stand on. This file holds no state of its own. Which lot a building stands on
   is saved on the holdings asset itself (asset.lot), so buying, building, upgrading and selling
   all go through LC.Holdings, and the map simply draws what the save says.
   No DOM here: the lot rules and the empire totals are tested in Node. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  /* ---------- Grid ---------- */
  // 36 × 36 tiles. Roads run along every 7th tile; between them sit 5 × 5 city blocks of 6 × 6 tiles.
  // The sea lies past the last road (y > 35): beach, then water.
  const N = 36, BLOCK = 6, STEP = 7;
  const ROADS = [0, 7, 14, 21, 28, 35];
  const SEA_Y = 36;

  /* ---------- Districts ---------- */
  const DISTRICTS = {
    downtown: { name: "Downtown", short: "DT", color: "#e8c25a", areas: ["downtown", "oldtown"],
      desc: "Skyscrapers, office towers and the city's priciest commercial real estate. The most foot traffic in Lucky City." },
    suburbs: { name: "Suburbs", short: "SB", color: "#7bd88f", areas: ["suburbs", "lakeside"],
      desc: "Family neighborhoods, houses and apartments around Mirror Lake. Cheaper land and steady tenants." },
    boardwalk: { name: "Boardwalk", short: "BW", color: "#4fd1ff", areas: ["harbor"],
      desc: "Hotels, vacation rentals, restaurants and the Wonder Wheel by the sea. Packed in summer, quiet in winter." },
    industrial: { name: "Industrial District", short: "IN", color: "#f2b134", areas: ["highway"],
      desc: "Warehouses, factories and distribution centers off Route 7. Cheap land, big lots, heavy traffic." },
    shopping: { name: "Shopping District", short: "SH", color: "#ff7ad9", areas: ["shopping"],
      desc: "Malls, shops, restaurants and car washes along the Golden Mile. Crowds all year round." },
    university: { name: "University District", short: "UN", color: "#a78bfa", areas: ["uni"],
      desc: "Student apartments, cheap eats and laundromats. Vending machines sell fast here." },
  };
  const DISTRICT_ORDER = ["downtown", "shopping", "university", "suburbs", "boardwalk", "industrial"];
  const AREA_DISTRICT = {};
  Object.keys(DISTRICTS).forEach((d) => DISTRICTS[d].areas.forEach((a) => (AREA_DISTRICT[a] = d)));
  // vending machine spots stand outside these landmarks
  const SPOT_DISTRICT = { school: "university", mall: "shopping", hotel: "boardwalk", gym: "suburbs", office: "downtown", station: "downtown" };

  // City landmarks: not for sale. The first six are where vending machines can be placed.
  const LANDMARKS = {
    school: { name: "Lucky City High", style: "school", spot: true },
    mall: { name: "Golden Mile Mall", style: "bigmall", spot: true },
    hotel: { name: "Grand Meridian Hotel", style: "grandhotel", spot: true },
    gym: { name: "IronWorks Gym", style: "gym", spot: true },
    office: { name: "Crown Plaza Offices", style: "crown", spot: true },
    station: { name: "Central Station", style: "station", spot: true },
    casino: { name: "Lucky City Casino", style: "casino" },
    ferris: { name: "Wonder Wheel", style: "ferris" },
  };

  /* ---------- Blocks and lots ---------- */
  // Lot patterns inside a block, as [x, y, size] in block tiles.
  const PATTERNS = {
    A: [[0, 0, 3], [3, 0, 3], [0, 3, 3], [3, 3, 3]],
    B: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [(i % 3) * 2, Math.floor(i / 3) * 2, 2]),
    C: [[0, 0, 3], [3, 0, 3], [0, 3, 2], [2, 3, 2], [4, 3, 2]],
  };
  // [bx, by, district, area, pattern, roles]. Roles: p = for sale, f = someone else's, or a landmark id.
  const B9 = ["p", "f", "p", "f", "f", "f", "p", "f", "p"];
  const BLOCKS = [
    [0, 0, "university", "uni", "C", ["school", "p", "p", "p", "f"]],
    [1, 0, "university", "uni", "B", B9],
    [0, 1, "university", "uni", "A", ["p", "f", "f", "p"]],
    [2, 0, "shopping", "shopping", "C", ["p", "f", "p", "p", "p"]],
    [3, 0, "shopping", "shopping", "A", ["mall", "p", "f", "p"]],
    [3, 1, "shopping", "shopping", "B", B9],
    [1, 1, "downtown", "downtown", "A", ["station", "p", "p", "f"]],
    [2, 1, "downtown", "downtown", "C", ["office", "p", "p", "f", "p"]],
    [1, 2, "downtown", "downtown", "B", B9],
    [2, 2, "downtown", "oldtown", "C", ["casino", "p", "p", "f", "p"]],
    [4, 0, "industrial", "highway", "A", ["p", "f", "f", "p"]],
    [4, 1, "industrial", "highway", "A", ["f", "p", "p", "f"]],
    [4, 2, "industrial", "highway", "C", ["p", "f", "p", "f", "p"]],
    [4, 3, "industrial", "highway", "B", B9],
    [4, 4, "industrial", "highway", "A", ["p", "f", "f", "p"]],
    [0, 2, "suburbs", "suburbs", "B", B9],
    [0, 3, "suburbs", "suburbs", "C", ["gym", "p", "p", "f", "p"]],
    [1, 3, "suburbs", "lakeside", "C", ["p", "f", "p", "f", "p"]],
    [2, 3, "suburbs", "lakeside", "C", ["lake", "p", "p", "f", "p"]],
    [0, 4, "boardwalk", "harbor", "B", B9],
    [1, 4, "boardwalk", "harbor", "C", ["p", "f", "p", "f", "p"]],
    [2, 4, "boardwalk", "harbor", "A", ["hotel", "p", "p", "f"]],
    [3, 4, "boardwalk", "harbor", "B", B9],
    [3, 3, "boardwalk", "harbor", "C", ["p", "ferris", "p", "f", "p"]],
    [3, 2, "park", "", "P", ["park"]],
  ];

  const LOTS = [], LOT = {};
  const perDistrict = {};
  BLOCKS.forEach(([bx, by, district, area, pat, roles]) => {
    const ox = 1 + bx * STEP, oy = 1 + by * STEP;
    const list = pat === "P" ? [[0, 0, BLOCK]] : PATTERNS[pat];
    list.forEach(([x, y, s], i) => {
      const role = roles[i];
      const id = "L" + bx + by + i;
      const kind = role === "p" ? "p" : role === "f" ? "f" : role === "park" || role === "lake" ? role : "landmark";
      const seed = U.hash(id);
      const lot = { id, x: ox + x, y: oy + y, s, size: s === 3 ? "l" : s === 2 ? "s" : "x", bx, by, district, area, kind, landmark: kind === "landmark" ? role : null, seed, rank: (seed % 1000) / 1000, label: "" };
      if (kind === "p") { perDistrict[district] = (perDistrict[district] || 0) + 1; lot.label = DISTRICTS[district].short + "-" + String(perDistrict[district]).padStart(2, "0"); }
      LOTS.push(lot); LOT[id] = lot;
    });
  });
  const SPOT_LOT = {};
  LOTS.forEach((l) => { if (l.landmark && LANDMARKS[l.landmark].spot) SPOT_LOT[l.landmark] = l; });

  /* ---------- Lot rules ---------- */
  const T = () => LC.Holdings.TYPES;
  const lotSize = (type) => T()[type].lot || null;
  function occupant(lotId, assets) { return assets.find((a) => a.lot === lotId) || null; }
  /** Why this type can't go on this lot right now ("" if it can). */
  function lotProblem(lotId, type, place, assets) {
    const lot = LOT[lotId], t = T()[type];
    if (!lot || lot.kind !== "p") return "That lot isn't for sale.";
    if (!t || !t.lot) return "That can't be built on a lot.";
    if (lot.size !== t.lot) return "A " + t.name.toLowerCase() + " needs a " + (t.lot === "l" ? "large" : "small") + " lot.";
    if (lot.area !== place) return "That lot is in " + LC.Holdings.AREAS[lot.area].name + ".";
    if (!t.places.includes(place)) return "You can't build a " + t.name.toLowerCase() + " in this area.";
    if (occupant(lotId, assets)) return "Someone already owns that lot.";
    return "";
  }
  /** The first free lot for a type in an area, or "". */
  function freeLot(type, place, assets) {
    const size = lotSize(type); if (!size) return "";
    const lot = LOTS.find((l) => l.kind === "p" && l.area === place && l.size === size && !occupant(l.id, assets));
    return lot ? lot.id : "";
  }
  /** What can be built on a lot: every type that fits its size and area. */
  function typesFor(lotId) {
    const lot = LOT[lotId]; if (!lot || lot.kind !== "p") return [];
    return LC.Holdings.ORDER.filter((k) => T()[k].lot === lot.size && T()[k].places.includes(lot.area));
  }
  /** Give every building exactly one lot. Keeps valid lots (first come first served), then places the
      rest: same area first, then the same district, then anywhere with a lot of the right size. */
  function assignLots(assets) {
    const used = new Set(), todo = [];
    assets.forEach((a) => {
      const t = T()[a.type];
      if (!t || !t.lot) { a.lot = ""; return; }
      const lot = LOT[a.lot];
      if (lot && lot.kind === "p" && lot.size === t.lot && !used.has(lot.id)) used.add(lot.id);
      else { a.lot = ""; todo.push(a); }
    });
    todo.forEach((a) => {
      const t = T()[a.type], d = AREA_DISTRICT[a.place];
      const free = (f) => LOTS.find((l) => l.kind === "p" && l.size === t.lot && !used.has(l.id) && f(l));
      const lot = free((l) => l.area === a.place) || free((l) => l.district === d) || free(() => true);
      if (lot) { a.lot = lot.id; used.add(lot.id); }
    });
    return assets;
  }

  /* ---------- Where things are ---------- */
  function districtOf(a) {
    if (a.type === "vending") return SPOT_DISTRICT[a.place] || "downtown";
    if (a.lot && LOT[a.lot]) return LOT[a.lot].district;
    return AREA_DISTRICT[a.place] || "downtown";
  }
  function districtName(type, place) { const d = type === "vending" ? SPOT_DISTRICT[place] : AREA_DISTRICT[place]; return d ? DISTRICTS[d].name : ""; }
  /** Vending machines at one spot, in the order they stand outside the landmark. */
  function machinesAt(spot, assets) { return assets.filter((a) => a.type === "vending" && a.place === spot).sort((a, b) => a.no - b.no); }

  /* ---------- How built-up the city looks ---------- */
  const STAGES = ["Starting out", "Growing entrepreneur", "Successful investor", "Business owner", "City tycoon"];
  /** Share of other people's lots that have buildings on them: the city grows with your empire. */
  function development(district, stage, ownedHere) { return U.clamp(0.2 + stage * 0.16 + ownedHere * 0.05, 0.2, 1); }
  function fillerBuilt(lot, frac) { return lot.rank < frac; }

  /* ---------- Empire totals (all from the holdings simulation) ---------- */
  function summary(assets) {
    const Hd = LC.Holdings;
    const out = { n: assets.length, building: 0, bizValue: 0, propValue: 0, debt: 0, rev: 0, exp: 0, net: 0, till: 0, districts: {}, districtCount: 0, byType: {} };
    DISTRICT_ORDER.forEach((d) => (out.districts[d] = { n: 0, value: 0, rev: 0, exp: 0, net: 0 }));
    assets.forEach((a) => {
      const t = Hd.TYPES[a.type], v = Hd.value(a), es = Hd.estimate(a), d = out.districts[districtOf(a)];
      if (t.kind === "business") out.bizValue += v; else out.propValue += v;
      out.debt += a.loan || 0; out.till += a.till;
      out.rev += es.rev; out.exp += es.exp; out.net += es.net;
      if (es.building) out.building++;
      d.n++; d.value += v - (a.loan || 0); d.rev += es.rev; d.exp += es.exp; d.net += es.net;
      out.byType[a.type] = (out.byType[a.type] || 0) + 1;
    });
    out.districtCount = DISTRICT_ORDER.filter((d) => out.districts[d].n).length;
    out.value = out.bizValue + out.propValue;
    out.equity = out.value - out.debt;
    out.monthly = out.net * 30;
    return out;
  }
  /** District economics for the info panels, averaged from its areas. */
  function districtEcon(id) {
    const A = LC.Holdings.AREAS, ar = DISTRICTS[id].areas.map((k) => A[k]);
    const avg = (f) => ar.reduce((s, x) => s + x[f], 0) / ar.length;
    return { price: avg("price"), rent: avg("rent"), traffic: avg("traffic"), tourist: avg("tourist"), app: avg("app"), areas: DISTRICTS[id].areas.map((k) => A[k].name) };
  }

  const EmpireMap = {
    N, BLOCK, STEP, ROADS, SEA_Y, DISTRICTS, DISTRICT_ORDER, AREA_DISTRICT, SPOT_DISTRICT, LANDMARKS, BLOCKS, LOTS, LOT, SPOT_LOT, STAGES,
    lotSize, occupant, lotProblem, freeLot, typesFor, assignLots, districtOf, districtName, machinesAt, development, fillerBuilt, summary, districtEcon,
  };
  LC.EmpireMap = EmpireMap;
  if (typeof module !== "undefined" && module.exports) module.exports = EmpireMap;
})(typeof window !== "undefined" ? window : globalThis);
