/* Sovereign · sim/poi.js
   Places worth travelling to, beyond the towns: abandoned villages and ruined castles, ancient
   battlefields, bandit camps (real armies of outlaws who raid the countryside until someone
   clears them out), hunting chases and fishing banks, monasteries, remote hamlets, old
   watchtowers, the outposts of other realms, wolf dens, played-out mines, and hidden places
   (buried hoards, standing stones, holy wells) that only rumours or a passing army will find.
   Each site has things to do when one of your armies is there, with real costs and rewards. */
import { G, K, ST, CH, PK, PC, ctrl, notify, chron, emit, hostile, atWar } from "./state.js";
import { RNG, clamp, dist } from "../core/util.js";
import { W, H, idx, B } from "../world/worldgen.js";
import { placeName, personName, CULTURES } from "../data/names.js";
import { blankKingdom, makeArmy, newId } from "./newgame.js";
import { makeChar, remember, courtiers } from "./chars.js";
import { armySize, addUnits, disband } from "./military.js";
import { addMod } from "./economy.js";
import { remK } from "./diplomacy.js";
import { revealRegion, isExplored, syncKnown } from "./explore.js";
import { armyNear, gold, canPay, renown, legit, goods, happyNear, provinceOf, ownLand, homeTown, rulerArmy, realmHas, takeGoods } from "./adventure.js";

export const POI_TYPES = {
  ruins: { name: "Abandoned village", icon: "🏚", desc: "A village emptied by plague, war or famine. Roofs fallen in, fields gone to weed." },
  castle_ruin: { name: "Ruined castle", icon: "🏰", desc: "The broken shell of an old fortress. Its vaults have not been searched in living memory." },
  battlefield: { name: "Ancient battlefield", icon: "⚔", desc: "Grassy mounds and rusted iron where two hosts met long ago." },
  bandits: { name: "Bandit camp", icon: "☠", desc: "Outlaws preying on travellers and villages. They grow bolder every season they are left alone." },
  hunting: { name: "Hunting grounds", icon: "🦌", desc: "Old woodland thick with deer and boar." },
  fishing: { name: "Fishing grounds", icon: "🐟", desc: "Rich waters where shoals gather." },
  monastery: { name: "Monastery", icon: "⛪", desc: "A quiet house of monks: a library, a guesthouse, and maps of the country around." },
  hamlet: { name: "Remote village", icon: "🛖", desc: "A handful of families far from any lord's hall." },
  tower: { name: "Old watchtower", icon: "🗼", desc: "A stone tower with a view for leagues in every direction." },
  outpost: { name: "Military outpost", icon: "⛺", desc: "A fortified camp watching the border." },
  den: { name: "Beast's lair", icon: "🐺", desc: "Wolves (or worse) that carry off sheep and frighten the villages." },
  mine: { name: "Abandoned mine", icon: "⛏", desc: "A played-out shaft. Or is it?" },
  hoard: { name: "Hidden hoard", icon: "💰", desc: "Something buried here long ago.", hidden: true },
  shrine: { name: "Sacred site", icon: "✨", desc: "An ancient holy place, known only to a few.", hidden: true },
};
const COUNTS = { ruins: 7, castle_ruin: 5, battlefield: 4, bandits: 8, hunting: 7, fishing: 6, monastery: 5, hamlet: 8, tower: 6, outpost: 5, den: 5, mine: 4, hoard: 6, shrine: 3 };

export const poi = (id) => (G.s.pois || []).find((p) => p.id === id);
export const poiType = (p) => POI_TYPES[p.type];

/* ---------------- generation ---------------- */
export function ensureAdventure() {
  const s = G.s;
  if (!s.brigands) makeBrigands();
  if (!s.pois) generatePOIs();
  s.caravans = s.caravans || [];
  s.quests = s.quests || [];
  s.questLog = s.questLog || [];
  s.rumours = s.rumours || [];
  s.guide = s.guide || {};
  s.acts = s.acts || {};
}
function makeBrigands() {
  const s = G.s;
  const id = s.kingdoms.length;
  const k = blankKingdom(id, {
    name: "Outlaws and Brigands", region: "Outlaws", culture: "anglic", pirate: true, brigand: true, minor: true, rank: "count", capital: null,
    color: "#5a3a26", color2: "#c8b48a", gold: 99999, arms: { div: "bend", t1: "sable", t2: "vert", charge: "boar", tc: "argent" },
    ai: { agg: 1, greed: 1, honor: 0, naval: 0, build: 0 },
  });
  s.kingdoms.push(k);
  const r = makeChar({ culture: "anglic", kingdom: id, role: "ruler", age: 38, female: false });
  r.traits = ["cruel", "brave"];
  k.ruler = r.id;
  s.brigands = id;
}
export function generatePOIs() {
  const s = G.s, w = G.world;
  const rng = new RNG((w.seed * 7919 + 4242) >>> 0);
  s.pois = [];
  const used = new Set(s.settlements.map((st) => st.name));
  const near = (x, y, r) => s.settlements.some((st) => Math.abs(st.x - x) < r && dist(st.x, st.y, x, y) < r) || s.pois.some((p) => Math.abs(p.x - x) < r && dist(p.x, p.y, x, y) < r);
  const roadNear = (x, y, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && w.road[idx(nx, ny)]) return true; } return false; };
  const coastal = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && w.ocean[idx(nx, ny)]) return true; } return false; };
  const ok = (type, x, y) => {
    const i = idx(x, y), b = w.biome[i], h = w.h[i];
    if (h <= 0.03 || w.river[i] || b === B.PEAK || w.prov[i] < 0) return false;
    if (b === B.MOUNTAIN && type !== "tower" && type !== "mine" && type !== "shrine" && type !== "den") return false;
    if (type === "fishing") return coastal(x, y) && !w.road[i];
    if (type === "hunting") return b === B.FOREST || b === B.PINE;
    if (type === "den") return b === B.FOREST || b === B.PINE || b === B.HILLS || b === B.MOUNTAIN;
    if (type === "mine") return b === B.HILLS || b === B.MOUNTAIN;
    if (type === "tower") return b === B.HILLS || h > 0.3 || rng.chance(0.25);
    if (type === "bandits") return !roadNear(x, y, 2) && (b === B.FOREST || b === B.PINE || b === B.HILLS || b === B.MARSH || rng.chance(0.3));
    if (type === "outpost") { const st = ST(w.prov[i]); return st.neighbors.some((n) => ST(n).owner !== st.owner); }
    return !w.road[i];
  };
  for (const type of Object.keys(COUNTS)) {
    let made = 0;
    for (let t = 0; t < 3000 && made < COUNTS[type]; t++) {
      const x = rng.int(3, W - 4), y = rng.int(3, H - 4);
      if (!ok(type, x, y)) continue;
      const minD = type === "hamlet" || type === "monastery" ? 6 : type === "fishing" ? 4 : 5;
      if (near(x, y, minD)) continue;
      const st = ST(w.prov[idx(x, y)]);
      const p = { id: newId(), type, x: x + 0.5, y: y + 0.5, name: "", found: false, hidden: !!POI_TYPES[type].hidden, done: {}, next: 0, culture: st.culture, kid: type === "outpost" ? st.owner : null };
      p.name = poiName(type, rng, st.culture, used);
      s.pois.push(p);
      made++;
    }
  }
  // outlaws in their camps: real armies of the brigand band, so attacking them is a real battle
  for (const p of s.pois) if (p.type === "bandits") spawnBand(p, rng.int(70, 220));
}
function poiName(type, rng, culture, used) {
  const pl = () => placeName(rng, culture, used).replace(/ \d$/, "");
  const saint = () => rng.pick(CULTURES[culture].male.concat(CULTURES[culture].female));
  switch (type) {
    case "ruins": return "Ruins of " + pl();
    case "castle_ruin": return rng.pick(["Old Castle of ", "The Broken Keep of ", "Ruined Fort of "]) + pl();
    case "battlefield": return rng.pick(["Field of ", "The Barrows of ", "Bloodmoor of "]) + pl();
    case "bandits": return personName(rng, culture, false) + rng.pick(["'s Band", "'s Outlaws", " the Red's Camp", "'s Hideout"]);
    case "hunting": return rng.pick(["The Chase of ", "Royal Forest of ", "Deerwood of "]) + pl();
    case "fishing": return pl() + rng.pick([" Banks", " Shoals", " Cove"]);
    case "monastery": return rng.chance(0.5) ? "Monastery of St. " + saint() : "Abbey of " + pl();
    case "hamlet": return pl();
    case "tower": return pl() + rng.pick([" Watch", " Beacon", " Tower"]);
    case "outpost": return pl() + " Outpost";
    case "den": return rng.pick(["Wolf Den of ", "The Beast of ", "Bear Caves of "]) + pl();
    case "mine": return "Old Mine of " + pl();
    case "hoard": return rng.pick(["Smugglers' Cache", "The Buried Hoard", "A Raider's Treasure"]);
    case "shrine": return rng.pick(["The Standing Stones", "The Holy Well", "The Hermit's Grotto"]);
  }
  return pl();
}
function spawnBand(p, n) {
  const a = makeArmy(G.s.brigands, p.x, p.y, { levy: { n: Math.round(n * 0.55), xp: 0.2 }, militia: { n: Math.round(n * 0.3), xp: 0.2 }, merc: { n: Math.round(n * 0.15), xp: 0.4 } }, K(G.s.brigands).ruler, p.name);
  a.bandit = p.id;
  a.task = { type: "camp" };
  p.army = a.id;
  p.str = n;
  return a;
}
export const bandOf = (p) => (p.army != null ? G.s.armies.find((a) => a.id === p.army && armySize(a) > 0) : null);

/* ---------------- daily life of the sites ---------------- */
export function dailyPOIs() {
  const s = G.s;
  if (!s.pois) return;
  // hidden sites are stumbled upon by armies passing right by
  for (const p of s.pois) {
    if (!p.hidden) continue;
    for (const a of s.armies) if (a.kingdom === s.player.kid && a.fleet == null && dist(a.x, a.y, p.x, p.y) < 1.6) { p.hidden = false; p.found = true; notify(`Your men have found something: ${p.name}!`, "discover", { poi: p.id }); emit("explore"); break; }
  }
  for (const p of s.pois) {
    if (p.type !== "bandits") continue;
    const band = bandOf(p);
    if (!band && !p.cleared) {
      p.cleared = s.day;
      // who broke them? the reward goes to whoever is standing on the camp
      const a = armyNear(p.x, p.y, 3.5);
      if (a) {
        const loot = 60 + Math.round((p.str || 100) * G.rng.range(0.8, 1.6));
        gold(loot, "Plunder");
        renown(8);
        happyNear(p.x, p.y, 6, 180, "Outlaws cleared");
        notify(`${p.name} is broken. Your men plunder the camp: ${loot} gold.`, "good", { poi: p.id });
        chron(`${a.name} destroyed the outlaws of ${p.name}.`, "military", [s.player.kid]);
      }
      emit("quest", { kind: "bandits", poi: p.id });
    }
    if (band) {
      band.food = 60; band.morale = Math.max(band.morale, 0.75);
      // an outlaw band left alone grows, and preys on the country around it
      if (s.day % 30 === 15) {
        const n = armySize(band);
        if (n < 420) addUnits(band.units, G.rng.chance(0.7) ? "levy" : "militia", Math.round(4 + n * 0.04), 0.2);
        const st = provinceOf(p.x, p.y);
        if (st) {
          addMod(st, "prosperity", -1, 30, "Outlaws in the hills");
          st.prosperity = Math.max(0, st.prosperity - 0.6);
          if (st.owner === s.player.kid && G.rng.chance(0.3)) notify(`Outlaws from ${p.name} raid the farms around ${st.name}.`, "bad", { poi: p.id });
        }
      }
    }
  }
  // cleared camps are reoccupied after a few years somewhere wild
  if (s.day % 90 === 45) {
    const old = s.pois.filter((p) => p.type === "bandits" && p.cleared && s.day - p.cleared > 540);
    if (old.length && G.rng.chance(0.6)) {
      const p = G.rng.pick(old);
      p.cleared = null; p.name = personName(G.rng, p.culture, false) + "'s Band";
      spawnBand(p, G.rng.int(60, 160));
      if (isExplored(p.x, p.y)) notify(`Outlaws have moved into the old camp: ${p.name}.`, "warn", { poi: p.id });
    }
  }
}
/* Garrisoned watchtowers watch for their owner. */
export function poiEyes(kid) { return (G.s.pois || []).filter((p) => p.type === "tower" && p.garrison === kid).map((p) => [p.x, p.y, 14]); }

/* ---------------- what you can do there ---------------- */
const done = (p, key) => !!p.done[key];
const mark = (p, key) => { p.done[key] = G.s.day; };
const cool = (p, key, days) => p.done[key] != null && G.s.day - p.done[key] < days;
const coolTip = (p, key, days) => (cool(p, key, days) ? ` (again in ${days - (G.s.day - p.done[key])} days)` : "");

/* The actions available at a site. Each: {t, tip, ok() → true | reason string, fx() → result text}.
   `a` is the player's army on the spot (null when no army is there). */
export function poiActions(p) {
  const a = armyNear(p.x, p.y);
  const need = (cond, why) => (cond ? true : why);
  const there = a ? true : "Send an army here first";
  const L = [];
  const add = (t, tip, ok, fx) => L.push({ t, tip, ok, fx });
  switch (p.type) {
    case "ruins":
      add("Search the ruins", "Your men turn over the rubble. Anything could be under it.", () => (done(p, "search") ? "Already searched" : there), () => {
        mark(p, "search");
        const r = G.rng.next();
        if (r < 0.45) { const v = G.rng.int(40, 140); gold(v, "Plunder"); return `Under a hearthstone: a clay pot of old coins. ${v} gold.`; }
        if (r < 0.7) { const v = G.rng.int(10, 25); goods("tools", v, p.x, p.y); return `A smithy's tools, rusty but sound: ${v} tools sent home.`; }
        if (r < 0.85) { const st = homeTown(p.x, p.y); if (st) st.manpower += 25; return `A family of survivors hiding in the church. They gladly follow you home (+25 manpower${st ? " in " + st.name : ""}).`; }
        const h = hiddenSite(p.x, p.y);
        if (h) { h.hidden = false; h.found = true; emit("explore"); return `A hidden map scratched into a beam points to ${h.name}, ${Math.round(dist(p.x, p.y, h.x, h.y))} leagues off. It is marked on your map.`; }
        return "Nothing but ashes and the bones of sheep.";
      });
      add("Resettle the village", "Bring families back to work the land: −250 gold, −150 food. The nearest town grows (+200 people, +5 prosperity) and the village lives again.", () => (!ownLand(p.x, p.y) ? "Only on your own land" : !canPay(250) ? "Needs 250 gold" : !realmHas("food", 150) ? "Needs 150 food" : true), () => {
        gold(-250); takeGoods("food", 150);
        const st = provinceOf(p.x, p.y); if (st) { st.pop += 200; st.prosperity = Math.min(100, st.prosperity + 5); }
        p.type = "hamlet"; p.name = p.name.replace("Ruins of ", ""); p.done = {};
        legit(2);
        return `Carts of settlers roll in. Within a season smoke rises again from the chimneys of ${p.name}.`;
      });
      break;
    case "castle_ruin":
      add("Explore the vaults", "Dangerous: a collapse can kill men, but old castles hide old treasure. Needs 60 men.", () => (done(p, "vault") ? "Already explored" : !a ? there : armySize(a) < 60 ? "Needs at least 60 men" : true), () => {
        mark(p, "vault");
        const r = G.rng.next();
        if (r < 0.35) { goods("weapons", 60, p.x, p.y); goods("armor", 30, p.x, p.y); return "A sealed armoury, the blades still oiled: 60 weapons and 30 armour sent home."; }
        if (r < 0.65) { const v = G.rng.int(200, 520); gold(v, "Plunder"); return `The lord's strongroom, untouched: ${v} gold.`; }
        if (r < 0.85) { const k = Math.round(armySize(a) * G.rng.range(0.04, 0.1)); lose(a, k); return `A tunnel gives way. ${k} men are lost under the stones.`; }
        legit(8); renown(20); return "In the chapel crypt: the sword of a king from the old songs. Your legitimacy grows as the tale spreads (+8 legitimacy, +20 renown).";
      });
      add("Quarry the stones", "Cart the dressed stone away: +200 stone. Only on your land.", () => (done(p, "stone") ? "Nothing left worth taking" : !ownLand(p.x, p.y) ? "Only on your own land" : there), () => { mark(p, "stone"); goods("stone", 200, p.x, p.y); return "Ox-carts carry the old walls off to build new ones."; });
      break;
    case "battlefield":
      add("Bury the dead", "−40 gold for priests and gravediggers. +3 legitimacy, +4 happiness nearby for a year, +5 renown.", () => (done(p, "bury") ? "The dead rest in peace" : !canPay(40) ? "Needs 40 gold" : there), () => { mark(p, "bury"); gold(-40); legit(3); renown(5); happyNear(p.x, p.y, 4, 360, "The old dead were buried"); return "Priests sing over the mounds. The country folk say the fields feel lighter."; });
      add("Scavenge the field", "+40 weapons and +12 armour. Robbing the dead: −2 legitimacy.", () => (done(p, "scav") || done(p, "bury") ? "Nothing left to take" : there), () => { mark(p, "scav"); goods("weapons", 40, p.x, p.y); goods("armor", 12, p.x, p.y); legit(-2); return "Rusted but serviceable. The smiths will make something of it."; });
      add("Study the ground", "Your commander walks the field and learns from the old battle (+1 martial, once).", () => (done(p, "study") ? "Already studied" : !a ? there : a.commander == null ? "The army has no commander" : true), () => { mark(p, "study"); const c = CH(a.commander); c.skills.mar = Math.min(20, c.skills.mar + 1); return `${c.name} traces how the old lines broke, and will not make the same mistake (+1 martial).`; });
      break;
    case "bandits": {
      const band = bandOf(p);
      if (band) {
        add("Attack the camp", `About ${Math.round(armySize(band) / 10) * 10} outlaws. A real battle: command it yourself or let your general fight.`, () => there, () => {
          G.s.pendingBattle = { attackers: [a.id], defenders: [band.id], where: { x: p.x, y: p.y } };
          emit("battlePrompt");
          return null;
        });
        const bribe = Math.round(armySize(band) * 1.4);
        add("Pay them to disperse", `−${bribe} gold. They scatter (and may come back one day).`, () => (!canPay(bribe) ? `Needs ${bribe} gold` : there), () => { gold(-bribe); disband(band, true); p.cleared = G.s.day; return "The outlaws take the silver and melt into the woods."; });
        const hire = Math.round(armySize(band) * 2.2);
        add("Hire them as soldiers", `−${hire} gold: half of them join your army as mercenaries. Needs 40 renown.`, () => ((PC().renown || 0) < 40 ? "They won't follow someone with under 40 renown" : !canPay(hire) ? `Needs ${hire} gold` : there), () => {
          gold(-hire); addUnits(a.units, "merc", Math.round(armySize(band) * 0.5), 0.4); disband(band, true); p.cleared = G.s.day; legit(-1);
          return "Their captain spits in his palm and shakes yours. Hard men, but they can fight.";
        });
      } else add("The camp is abandoned", "The outlaws are gone.", () => "Cleared", () => "");
      break;
    }
    case "hunting":
      add("Hunt here", "A personal activity: the ruler must be here. Opens the hunt.", () => (rulerArmy() && armyNear(p.x, p.y) === rulerArmy() ? true : "Your ruler must lead an army here"), () => { emit("activity", { act: "hunt", poi: p.id }); return null; });
      add("Let the soldiers hunt for the pot", "+25 days of food for the army.", () => (cool(p, "pot", 60) ? "The game is thin" + coolTip(p, "pot", 60) : there), () => { mark(p, "pot"); a.food = Math.min(90, a.food + 25); return "Venison stew for every man tonight."; });
      break;
    case "fishing":
      add("Fish here", "A personal activity: the ruler must be here. Opens the fishing.", () => (rulerArmy() && armyNear(p.x, p.y) === rulerArmy() ? true : "Your ruler must lead an army here"), () => { emit("activity", { act: "fish", poi: p.id }); return null; });
      add("Cast the nets", "+120 food to your nearest town.", () => (cool(p, "nets", 45) ? "The shoals have moved on" + coolTip(p, "nets", 45) : there), () => { mark(p, "nets"); goods("food", 120, p.x, p.y); return "The nets come up silver. Barrels of salted fish go home."; });
      break;
    case "monastery":
      add("Make a donation", "−100 gold: +4 legitimacy, +5 renown.", () => (cool(p, "don", 120) ? "The abbot thanks you; come again later" + coolTip(p, "don", 120) : !canPay(100) ? "Needs 100 gold" : there), () => { mark(p, "don"); gold(-100); legit(4); renown(5); return "The monks will pray for you at every office."; });
      add("Consult the monks' maps", "The library holds charts of the country around: reveals a wide area.", () => (done(p, "maps") ? "You have copied their maps" : there), () => { mark(p, "maps"); const n = revealRegion(p.x, p.y, 28); return `Brother librarian unrolls charts older than your house. ${n > 0 ? "Much of the country around is now on your map." : "You knew most of it already."}`; });
      add("Ask for a learned clerk", "−150 gold: a scholar joins your court (high learning and stewardship).", () => (done(p, "clerk") ? "The abbot has no one else to spare" : !canPay(150) ? "Needs 150 gold" : there), () => {
        mark(p, "clerk"); gold(-150);
        const c = makeChar({ culture: p.culture, kingdom: G.s.player.kid, role: "noble", age: G.rng.int(26, 44), female: G.rng.chance(0.3) });
        c.skills.lea = Math.max(c.skills.lea, 14); c.skills.ste = Math.max(c.skills.ste, 11); c.traits = (c.traits || []).filter((t) => t !== "lazy"); if (!c.traits.includes("scholar")) c.traits.push("scholar");
        return `${c.name}, who reads Greek and keeps accounts like a Lombard, joins your court. Appoint them to your council.`;
      });
      add("Rest in the guesthouse", "The army's food is restored and morale recovers.", () => (cool(p, "rest", 60) ? "The guesthouse is full" + coolTip(p, "rest", 60) : there), () => { mark(p, "rest"); a.food = Math.max(a.food, 60); a.morale = Math.min(1, a.morale + 0.12); return "Bread, beer and a dry roof. The men are grateful."; });
      break;
    case "hamlet":
      add("Buy provisions", "−40 gold: +30 days of food for the army.", () => (cool(p, "prov", 30) ? "They have nothing more to sell" + coolTip(p, "prov", 30) : !canPay(40) ? "Needs 40 gold" : there), () => { mark(p, "prov"); gold(-40); a.food = Math.min(90, a.food + 30); return "Cheese, bacon and black bread, at an honest price."; });
      add("Recruit volunteers", "−60 gold: 30 to 60 young men join as levies.", () => (cool(p, "vol", 180) ? "No more young men to spare" + coolTip(p, "vol", 180) : !canPay(60) ? "Needs 60 gold" : there), () => { mark(p, "vol"); gold(-60); const n = G.rng.int(30, 60); addUnits(a.units, "levy", n, 0.05); return `${n} farm lads take the shilling.`; });
      add("Listen to their troubles", "The villagers may ask for your help (a new quest).", () => (cool(p, "talk", 90) ? "They have nothing new to say" + coolTip(p, "talk", 90) : there), () => { mark(p, "talk"); emit("questOffer", { from: "poi", poi: p.id }); return null; });
      if (ownLand(p.x, p.y)) add("Grant a market charter", "−200 gold: the nearest town gains +6 prosperity and the people of the district are pleased.", () => (done(p, "charter") ? "Already granted" : !canPay(200) ? "Needs 200 gold" : there), () => { mark(p, "charter"); gold(-200); const st = provinceOf(p.x, p.y); if (st) st.prosperity = Math.min(100, st.prosperity + 6); happyNear(p.x, p.y, 5, 720, "A market charter"); return "Every Thursday, a market. The village will grow."; });
      break;
    case "tower":
      add("Climb the tower", "See for leagues: reveals the country around.", () => (done(p, "climb") ? "You have seen all there is to see" : there), () => { mark(p, "climb"); const n = revealRegion(p.x, p.y, 24); return n ? "From the top you can see three valleys and the sea. Your scribes sketch it all." : "Familiar country in every direction."; });
      add("Garrison the tower", "−120 gold: a permanent lookout watches the country around for you.", () => (p.garrison === G.s.player.kid ? "Already yours" : !ownLand(p.x, p.y) ? "Only on your own land" : !canPay(120) ? "Needs 120 gold" : there), () => { p.garrison = G.s.player.kid; gold(-120); return "A sergeant and six men take up residence. Nothing will move near here unseen."; });
      break;
    case "outpost": {
      const kid = p.kid, k = K(kid);
      if (!k || !k.alive) { add("Deserted", "The realm that built this outpost is gone.", () => "Abandoned", () => ""); break; }
      if (kid === G.s.player.kid) add("Resupply the army", "Food and rest for your men.", () => (cool(p, "sup", 30) ? "Stores are low" + coolTip(p, "sup", 30) : there), () => { mark(p, "sup"); a.food = Math.max(a.food, 70); a.morale = Math.min(1, a.morale + 0.05); return "The quartermaster opens the stores."; });
      else if (hostile(G.s.player.kid, kid)) add("Burn the outpost", `An outpost of ${k.name}, an enemy. Needs 150 men: +80 gold in plunder, +6 renown.`, () => (done(p, "burn") ? "Already burnt" : !a ? there : armySize(a) < 150 ? "Needs 150 men" : true), () => { mark(p, "burn"); gold(80, "Plunder"); renown(6); remK(kid, G.s.player.kid, -6, "Burnt our outpost", 24); p.kid = null; return "The palisade goes up in flames. Their border lies open."; });
      else {
        add("Exchange news", `The men of ${k.name} share what they know of the roads (reveals the area, +2 relations).`, () => (done(p, "news") ? "No more news" : there), () => { mark(p, "news"); revealRegion(p.x, p.y, 18); remK(kid, G.s.player.kid, 2, "Friendly visit", 12); return "Over ale, their captain draws the roads in spilt beer."; });
        add("Buy supplies", "−50 gold: +30 days of food.", () => (cool(p, "buy", 30) ? "They have nothing to spare" + coolTip(p, "buy", 30) : !canPay(50) ? "Needs 50 gold" : there), () => { mark(p, "buy"); gold(-50); a.food = Math.min(90, a.food + 30); return "Salt pork and biscuit. Expensive, but it fills bellies."; });
      }
      break;
    }
    case "den":
      add("Hunt the beast", "Your men (and you, if present) go in. Success: +20 renown, pelts (+6 luxuries), grateful villages. Failure costs men, or wounds.", () => (p.cleared ? "The lair is empty" : there), () => {
        const c = rulerArmy() === a ? PC() : a.commander != null ? CH(a.commander) : null;
        const chance = 0.45 + (c ? c.skills.prw * 0.025 : 0) + Math.min(0.2, armySize(a) / 2000);
        if (G.rng.next() < chance) { p.cleared = G.s.day; renown(20); goods("luxury", 6, p.x, p.y); happyNear(p.x, p.y, 6, 360, "The beast is dead"); return `${c ? c.name : "Your captain"} drives a spear home. The villages ring their bells for a week.`; }
        if (c && G.rng.chance(0.4)) { c.wounds = (c.wounds || 0) + 1; c.health = Math.max(0.3, (c.health || 1) - 0.1); return `The beast mauls ${c.name} before fleeing into the dark. The wound will heal, slowly.`; }
        const k = G.rng.int(4, 14); lose(a, k); return `The pack turns on the hunters. ${k} men are lost and the wolves escape.`;
      });
      break;
    case "mine":
      add("Reopen the mine", "−200 gold: the province gains an iron deposit (an iron mine can be built in the town).", () => (done(p, "open") ? "Already reopened" : !ownLand(p.x, p.y) ? "Only on your own land" : !canPay(200) ? "Needs 200 gold" : there), () => {
        mark(p, "open"); gold(-200); const st = provinceOf(p.x, p.y);
        if (st && !st.deposits.includes("iron")) st.deposits.push("iron");
        return `New shafts find the old seam again. ${st ? st.name + " can now build an iron mine." : ""}`;
      });
      add("Scavenge ore", "+40 iron from the old spoil heaps.", () => (done(p, "scav") ? "Nothing left" : there), () => { mark(p, "scav"); goods("iron", 40, p.x, p.y); return "Sacks of ore that the old miners left behind."; });
      break;
    case "hoard":
      add("Dig for the hoard", "Whatever is buried here is yours.", () => (done(p, "dig") ? "Already dug up" : there), () => { mark(p, "dig"); const v = G.rng.int(300, 800); gold(v, "Treasure"); renown(5); return `Iron-bound chests under a cairn: ${v} gold!`; });
      break;
    case "shrine":
      add("Seek the blessing", "Something unique happens here, once.", () => (done(p, "bless") ? "The place is silent now" : there), () => {
        mark(p, "bless");
        const c = rulerArmy() === a ? PC() : null;
        if (p.name.includes("Stones")) { if (c) { c.skills.lea = Math.min(20, c.skills.lea + 1); c.skills.prw = Math.min(20, c.skills.prw + 1); } renown(15); return c ? `At dawn the shadow of the tallest stone touches ${c.name}. They feel changed (+1 learning, +1 prowess, +15 renown).` : "The men feel watched. Only the ruler could take this blessing (+15 renown)."; }
        if (p.name.includes("Well")) { legit(5); if (c) c.health = Math.min(1, (c.health || 0.8) + 0.15); return "The water is cold and sweet. Pilgrims will hear you drank here (+5 legitimacy" + (c ? ", better health" : "") + ")."; }
        let n = 0; for (const o of G.s.pois) if (o.hidden) { o.hidden = false; o.found = true; n++; }
        emit("explore");
        return n ? `The hermit speaks of hidden things: ${n} secret place${n > 1 ? "s" : ""} now marked on your map.` : "The hermit smiles and says nothing at all.";
      });
      break;
  }
  return L;
}
function lose(a, k) {
  const units = Object.keys(a.units);
  for (let i = 0; i < k; i++) { const u = G.rng.pick(units); if (a.units[u] && a.units[u].n > 0) a.units[u].n--; }
}
function hiddenSite(x, y) { return (G.s.pois || []).filter((p) => p.hidden).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0]; }

export function doPoiAction(p, i) {
  const acts = poiActions(p);
  const o = acts[i];
  if (!o) return "Nothing to do";
  const ok = o.ok();
  if (ok !== true) return { err: ok };
  const out = o.fx();
  if (out) chron(`${p.name}: ${o.t}. ${out}`, "explore", [G.s.player.kid]);
  emit("realm");
  emit("quest", { kind: "poi", poi: p.id, act: o.t });
  return { text: out };
}
export { revealRegion, syncKnown, remember, courtiers, atWar };
