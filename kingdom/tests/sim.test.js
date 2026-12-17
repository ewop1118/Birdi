/* Sovereign · tests/sim.test.js
   Headless checks: worlds generate for every layout, a new game starts for each start type, and the
   simulation runs years of history without errors while staying sane. Run: node kingdom/tests/sim.test.js */
import { newGame } from "../js/sim/newgame.js";
import { tick, resolvePendingBattle } from "../js/sim/sim.js";
import { G } from "../js/sim/state.js";
import { resolveEvent, eventDef } from "../js/sim/events.js";
import { generateWorld, LAYOUTS } from "../js/world/worldgen.js";
import { save, load } from "../js/sim/save.js";
import { startBuild, canBuild } from "../js/sim/economy.js";
import { autoSpot } from "../js/sim/city.js";
import { recruit } from "../js/sim/military.js";

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error("FAIL:", m); } else console.log("ok -", m); };

for (const l of Object.keys(LAYOUTS)) {
  const w = generateWorld(4242, l);
  ok(w.settlements.length >= 40, `${l}: ${w.settlements.length} settlements`);
}

function run(startType, seed, years) {
  newGame({ seed, layout: "continents", startType, ruler: { name: "Test", focus: "warrior" } });
  const s = G.s;
  ok(s.kingdoms[s.player.kid].isPlayer, `${startType}: player realm exists`);
  // the player builds and recruits a little
  const cap = s.kingdoms[s.player.kid].capital;
  if (cap != null) {
    const st = s.settlements[cap];
    const spot = autoSpot(st, "farm");
    ok(spot && !canBuild(s.player.kid, st, "farm", spot.x, spot.y), `${startType}: a farm can be placed`);
    if (spot) startBuild(s.player.kid, st, "farm", spot.x, spot.y);
    recruit(s.player.kid, st, "levy", 30);
  }
  const t0 = Date.now();
  let battles = 0, events = 0;
  for (let d = 0; d < years * 360; d++) {
    if (s.gameOver) break;
    if (s.pendingBattle) { resolvePendingBattle("auto"); battles++; }
    while (s.events.pending.length) { const p = s.events.pending[0], e = eventDef(p.id); const i = e.options.findIndex((o) => !o.ok || o.ok(p.ctx)); if (i < 0) s.events.pending.shift(); else resolveEvent(i); events++; }
    tick();
  }
  const ms = Date.now() - t0;
  const alive = s.kingdoms.filter((k) => k.alive).length;
  console.log(`  ${startType}: ${years}y in ${ms}ms · wars ${s.wars.length} · armies ${s.armies.length} · fleets ${s.fleets.length} · alive realms ${alive} · player battles ${battles} · events ${events} · chronicle ${s.chronicle.length}${s.gameOver ? " · GAME OVER: " + s.gameOver.reason : ""}`);
  ok(s.armies.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y)), `${startType}: army positions finite`);
  ok(s.kingdoms.every((k) => Number.isFinite(k.gold)), `${startType}: treasuries finite`);
  ok(s.settlements.every((st) => Number.isFinite(st.pop) && st.pop > 0), `${startType}: populations sane`);
  ok(s.chronicle.some((c) => c.kind === "war" || c.kind === "battle" || c.kind === "siege"), `${startType}: the world has wars`);
  const e = save("test");
  ok(!e, `${startType}: saves (${e || "ok"})`);
  const day = s.day;
  ok(!load("test") && G.s.day === day, `${startType}: loads`);
  tick();
}
run("free", 101, 6);
run("vassal", 202, 4);
run("pretender", 303, 3);
console.log(fails ? `${fails} failures` : "All simulation tests passed");
process.exit(fails ? 1 : 0);
