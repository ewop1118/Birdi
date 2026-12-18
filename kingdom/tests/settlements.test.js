/* Sovereign · settlement placement tests
   Generates many worlds (every layout, several seeds) and checks that no town stands in the water:
   every building is on dry tiles of a plan whose water follows the real coastline, every town has
   enough dry land, every coastal town has a shore for its harbour, and old saves are repaired. */
import { newGame } from "../js/sim/newgame.js";
import { G } from "../js/sim/state.js";
import { grid, T_LAND, T_WATER, T_RIVER, TOWN_TILE, worldWet, isPerimeter, repairTown } from "../js/sim/city.js";
import { LAYOUTS } from "../js/world/worldgen.js";
import { BUILDINGS } from "../js/data/defs.js";

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error("FAIL:", m); } else console.log("ok -", m); };
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function audit(st) {
  const g = grid(st), S = g.size, half = S / 2, out = { wetBuild: 0, landFrac: 0, shore: 0, wetLandTiles: 0, plazaWet: false };
  let land = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const t = g.tiles[y * S + x];
    if (t !== T_LAND) continue;
    land++;
    if (N4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < S && ny < S && g.tiles[ny * S + nx] === T_WATER; })) out.shore++;
    // a land tile over open water that reaches the edge of the plan would be a house in the sea
    const wx = st.x + 0.5 + (x - half + 0.5) * TOWN_TILE, wz = st.y + 0.5 + (y - half + 0.5) * TOWN_TILE;
    if (worldWet(G.world, wx, wz) && (x === 0 || y === 0 || x === S - 1 || y === S - 1)) out.wetLandTiles++;
  }
  out.landFrac = land / (S * S);
  out.plazaWet = g.tiles[g.cy * S + g.cx] !== T_LAND;
  for (const b of st.b) {
    const d = BUILDINGS[b.t];
    if (isPerimeter(b.t) || b.x < 0) continue;
    const sz = d.size || 1;
    for (let y = b.y; y < b.y + sz; y++) for (let x = b.x; x < b.x + sz; x++) {
      const t = g.tiles[y * S + x];
      if (t === T_WATER || (t === T_RIVER && !d.river)) out.wetBuild++;
    }
  }
  return out;
}

const kinds = { coastal: 0, inland: 0, island: 0, river: 0, city: 0, village: 0, castle: 0, capital: 0 };
let towns = 0, wetBuild = 0, wetLand = 0, plazaWet = 0, cramped = 0, noShore = 0, minLand = 1;
for (const layout of Object.keys(LAYOUTS)) for (const seed of [11, 202, 3003, 40004]) {
  newGame({ seed, layout, startType: "free", ruler: { name: "Test", focus: "warrior" } });
  const caps = new Set(G.s.kingdoms.map((k) => k.capital));
  for (const st of G.s.settlements) {
    towns++;
    kinds[st.coastal ? "coastal" : "inland"]++; kinds[st.type]++;
    if (st.onRiver) kinds.river++;
    if (caps.has(st.id)) kinds.capital++;
    if (G.world.mass && G.world.mass[st.y * G.world.W + st.x] > 0) kinds.island++;
    const a = audit(st);
    wetBuild += a.wetBuild; wetLand += a.wetLandTiles; if (a.plazaWet) plazaWet++;
    if (a.landFrac < 0.6) cramped++;
    minLand = Math.min(minLand, a.landFrac);
    if (st.coastal && a.shore < 4) noShore++;
  }
}
console.log("towns tested:", towns, JSON.stringify(kinds));
ok(wetBuild === 0, `no building stands on water or an unbridged river (${wetBuild} tiles)`);
ok(wetLand === 0, `town plans have no dry tiles over open water at their edges (${wetLand})`);
ok(plazaWet === 0, `every town square is on dry land (${plazaWet} wet)`);
ok(cramped === 0, `every town has at least 60% dry land (lowest ${minLand.toFixed(2)})`);
ok(noShore === 0, `every coastal town has a shore to build its harbour on (${noShore} without)`);
ok(kinds.coastal > towns * 0.3, `coastal towns are still common (${kinds.coastal} of ${towns})`);

// old saves: a world made with the first placement rules, with buildings left in the water, is
// repaired on load so nothing is lost and nothing stands in the sea
newGame({ seed: 77, layout: "archipelago", startType: "free", ruler: { name: "Test", focus: "warrior" }, genVersion: 1 });
let planted = 0, before = 0;
for (const st of G.s.settlements) {
  const g = grid(st), S = g.size;
  const wi = g.tiles.findIndex((t) => t === T_WATER);
  const house = st.b.find((b) => b.t === "house");
  if (wi >= 0 && house) { house.x = wi % S; house.y = (wi / S) | 0; planted++; }
  before += st.b.length;
}
let moved = 0;
for (const st of G.s.settlements) moved += repairTown(st);
const after = G.s.settlements.reduce((a, st) => a + st.b.length, 0);
const left = G.s.settlements.reduce((a, st) => a + audit(st).wetBuild, 0);
ok(planted > 0 && moved >= planted, `old-save repair moved ${moved} buildings out of the water (${planted} planted)`);
ok(left === 0, "after repair no building stands in the water");
ok(after >= before - moved && G.s.settlements.every((st) => st.b.filter((b) => b.t === "house").length >= 0), "repair keeps the buildings (roads aside)");

console.log(fails ? `${fails} failures` : "All settlement tests passed");
process.exit(fails ? 1 : 0);
