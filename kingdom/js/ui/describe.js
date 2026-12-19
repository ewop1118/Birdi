/* Sovereign · ui/describe.js
   A town described in words, as a traveller might describe it: what it lives by, the land around
   it, how it is faring, what it is proud of and the feast it keeps. Written from the live state,
   so a town that grows rich, falls on hard times or is taken in war reads differently. */
import { G, K, CH, ctrl, seasonIdx } from "../sim/state.js";
import { townCharacter, has } from "../sim/city.js";
import { feastOf, festival } from "../sim/spectacles.js";

const SEASONS = ["spring", "summer", "autumn", "winter"];
const pick = (arr, seed) => arr[Math.abs(seed | 0) % arr.length];

const TRADE = {
  fishing: ["Its people live by the sea: nets dry on poles along the shore and the smell of the smokehouse never quite leaves the streets.", "Boats are drawn up on the shingle and the talk in the alehouse is of weather, shoals and drowned men."],
  mining: ["Spoil heaps scar the hillside above it, and ore carts rumble down to the smelters at every hour.", "Its folk are miners and quarrymen, grey with dust by noon, and proud of the iron and stone they send down the roads."],
  military: ["It is a garrison town: straw men stand in the drilling yards, and the clatter of the armourers carries over the walls.", "Soldiers outnumber merchants here. Archery butts line the fields, and a horn sounds at the changing of the watch."],
  trade: ["It is a town of merchants: crates stack up under the awnings, wagons crowd the gates, and every third house is a shop.", "Its market draws buyers from far away, and its guildsmen wear more fur than many lords."],
  farming: ["It is a farming place, ringed by strip fields and orchards, where the year turns on the plough and the harvest.", "Hay ricks stand behind the houses and sheep graze right up to the church door."],
};
const LAND = (st) => {
  const t = st.terrain || {};
  if (st.coastal && st.onRiver) return "where a river meets the sea";
  if (st.coastal) return "on a windy stretch of coast";
  if (st.onRiver) return "on the banks of a river";
  if (t.hills > 0.3) return "among steep hills";
  if (t.forest > 0.3) return "on the edge of deep woods";
  return "in open, rolling country";
};
const SIZE = (st) => (st.pop > 5000 ? "a great city" : st.pop > 2500 ? "a large town" : st.pop > 1000 ? "a market town" : st.type === "castle" ? "a castle and its village" : "a small village");

export function describeTown(st) {
  const k = K(ctrl(st));
  const out = [];
  const capital = k && k.capital === st.id;
  out.push(`${st.name} is ${SIZE(st)} of some ${(Math.round(st.pop / 10) * 10).toLocaleString("en-GB")} souls ${LAND(st)}${capital ? `, and the seat of ${/^[A-Z][\w-]* of /.test(k.name) ? "the " + k.name : k.name}` : ""}.`);
  out.push(pick(TRADE[townCharacter(st)] || TRADE.farming, st.id));
  // fortunes
  const w = st.prosperity || 50;
  if (st.siege) out.push("It is under siege. Smoke hangs over the walls and the gates are shut.");
  else if (st.occ != null) out.push(`Foreign soldiers hold its gates, and its people keep their heads down and their doors barred.`);
  else if (st.plague) out.push("Plague is in the town. Crosses are daubed on doors and the bells ring for the dead.");
  else if (st.starving) out.push("The granaries are empty. People queue for bread at the church door, and some have already taken to the roads.");
  else if (w > 70) out.push("It is prospering: new houses are going up, the streets are paved, and flower boxes hang beneath the windows.");
  else if (w > 50) out.push("It is doing well enough. The market is busy and the alehouses are full.");
  else if (w > 35) out.push("Times are lean. Some shops stand shuttered and the market is thin.");
  else out.push("It has fallen on hard times: houses stand empty and roofless, weeds grow in the lanes, and the young are leaving.");
  if ((st.unrest || 0) > 50) out.push("Its people are angry, and the watch does not walk alone after dark.");
  // what it is proud of
  const pride = [];
  if (has(st, "church")) pride.push("its church");
  if (has(st, "palace")) pride.push("the royal palace");
  if (has(st, "cathedral")) pride.push("the cathedral");
  else if (has(st, "keep")) pride.push("the keep");
  if (has(st, "harbor")) pride.push("its harbour");
  if (has(st, "guild")) pride.push("its guild halls");
  if (has(st, "walls")) pride.push("its walls");
  if (pride.length) out.push(`The townsfolk are proud of ${pride.length > 1 ? pride.slice(0, -1).join(", ") + " and " + pride[pride.length - 1] : pride[0]}.`);
  // the feast
  const F = feastOf(st), f = festival(st.id);
  if (f) out.push(`${f.rich ? "Today the town keeps" : "Today the town quietly marks"} ${f.name}${f.rich ? ": bunting is strung across the square and the streets are full." : "."}`);
  else out.push(`Every ${SEASONS[seasonIdx(F.day)]} it keeps ${F.name}.`);
  return out.join(" ");
}

/* ---------------- talk in the taverns ----------------
   One or two pieces of gossip, drawn from what is really going on around the town: outlaws in the
   woods, a war, a feast coming, the price of bread, what they call the ruler. Changes month by month. */
const DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
const dirTo = (a, b) => DIRS[((Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) % 8) + 8) % 8];
const theK = (n) => (/^[A-Z][\w-]* of /.test(n) ? "the " + n : n);
const LOCAL = {
  fishing: ["The boatmen swear the herring are running early this year, and swear worse when they are not.", "A drowned man's boat came ashore empty last week. Nobody will buy it."],
  mining: ["A new seam has been struck in the upper workings, or so the foreman says after his third cup.", "The miners say they heard knocking in the deep galleries, where no one was working."],
  military: ["The sergeant-at-arms is looking for likely lads, and the alewife is hiding her sons.", "There was a brawl between the archers and the men-at-arms over a dice game. Two teeth lost."],
  trade: ["A Flemish cloth merchant is in town buying everything blue.", "The guild has raised its fees again, and the small traders curse it into their ale."],
  farming: ["The old men say a wet spring means a dry harvest, and the young men say the old men say everything.", "A two-headed calf was born at a farm up the valley. The priest has been to see it."],
};
export function rumours(st) {
  const s = G.s, out = [], kid = ctrl(st), k = K(kid), seed = Math.floor(s.day / 30) * 7 + st.id;
  // outlaws nearby
  const camp = (s.pois || []).filter((p) => p.type === "bandits" && !p.cleared && Math.hypot(p.x - st.x, p.y - st.y) < 22).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0];
  if (camp) out.push(pick([`Nobody takes the ${dirTo(st, camp)} road after dark: there are outlaws in the woods out that way${camp.found ? `, at ${camp.name}` : ""}.`, `A pedlar was robbed to his shirt on the way in, ${dirTo(st, camp)} of here. The reeve says he will do something. The reeve always says that.`], seed));
  // war
  const war = (s.wars || []).find((w) => w.attackers.includes(kid) || w.defenders.includes(kid));
  if (war) { const foe = K(war.attackers.includes(kid) ? war.defenders[0] : war.attackers[0]); if (foe) out.push(pick([`Every table argues about the war with ${theK(foe.name)}. The smith has doubled his prices.`, `Widows are already being counted in the parish. Nobody here can say what the war with ${theK(foe.name)} is for.`], seed + 1)); }
  // hard times
  if (st.starving) out.push(pick(["Bread is dear and getting dearer; the bakers' shutters are watched at night.", "The granary keeper has been seen with a new cloak. People have noticed."], seed + 2));
  else if (st.plague) out.push("They speak of the sickness in whispers, and nobody shakes hands.");
  else if ((st.unrest || 0) > 45) out.push("Men talk low in the corners and fall silent when a stranger comes in.");
  // a feast coming
  if (!st.occ && st.pop >= 120 && !festival(st.id)) { const F = feastOf(st), d = (F.day - (s.day % 360) + 360) % 360; if (d > 0 && d <= 25) out.push(`Everyone is talking about ${F.name}, ${d === 1 ? "tomorrow" : d < 8 ? "in a few days" : "this month"}. ${(st.prosperity || 50) > 38 ? "The brewers are already at work." : "Whether there will be anything to eat at it is another matter."}`); }
  // the ruler
  const r = k && CH(k.ruler);
  if (r && r.byname && out.length < 2) out.push((st.happy ?? 50) >= 45 ? `They drink to ${r.name} ${r.byname} here, and mean it.` : `They call ${r.name} "${r.byname}" here too, though not always kindly.`);
  // news from over the border
  if (out.length < 2) {
    const near = G.s.settlements.filter((o) => ctrl(o) !== kid && Math.hypot(o.x - st.x, o.y - st.y) < 30).sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y));
    const fk = near.map((o) => K(ctrl(o))).find((x) => x && !x.pirate && x.rebel == null && CH(x.ruler)?.byname);
    if (fk && (seed % 3 !== 0)) { const fr = CH(fk.ruler); out.push(pick([`Carters from ${theK(fk.name)} say their ruler is called ${fr.name} ${fr.byname} these days, and not for nothing.`, `"${fr.name} ${fr.byname}," the pedlar said, and spat. "You'll hear more of that one."`], seed + 4)); }
  }
  // and when nothing much is happening, the small talk of the place
  if (out.length < 2) out.push(pick(LOCAL[townCharacter(st, false).replace("capital:", "")] || LOCAL.farming, seed + 3));
  return out.slice(0, 2);
}
