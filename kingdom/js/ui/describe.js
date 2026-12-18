/* Sovereign · ui/describe.js
   A town described in words, as a traveller might describe it: what it lives by, the land around
   it, how it is faring, what it is proud of and the feast it keeps. Written from the live state,
   so a town that grows rich, falls on hard times or is taken in war reads differently. */
import { K, ctrl, seasonIdx } from "../sim/state.js";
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
