/* Sovereign · data/writing.js
   The words the realm speaks in: what is said when a building is finished, written so that each
   one sounds like a thing that happened in a particular town rather than a status message.
   Each entry takes the town's name (n) and the level just reached (l), and may look at the town. */
const pick = (arr, seed) => arr[Math.abs(seed | 0) % arr.length];

export const BUILT = {
  house: [(n, l) => l > 1 ? `New houses of two storeys rise along the lanes of ${n}, and families who slept in lofts have rooms of their own.` : `A new row of cottages is thatched in ${n}. Smoke rises from fresh chimneys by evening.`],
  farm: [(n) => `New fields are ploughed and fenced outside ${n}. The reeve counts the furrows and expects a better harvest.`, (n) => `A barn is raised outside ${n}, with the whole village at the ropes and ale afterwards.`],
  mill: [(n) => `The sails of the new windmill at ${n} turn for the first time. Grain that went to the next valley is ground at home.`],
  pasture: [(n) => `Hedges are laid and a fold is built on the commons of ${n}. Sheep and cattle graze where there was only scrub.`],
  fishery: [(n) => `New boats are launched at ${n}, nets are hung to dry along the shore, and the smokehouse is never cold.`],
  lumber: [(n) => `Woodcutters set up camp in the forest above ${n}. The sound of axes carries down the valley from dawn.`],
  quarry: [(n) => `The quarrymen of ${n} cut into the hillside. Pale stone stacks up beside the road, waiting for the carts.`],
  mine: [(n) => `A shaft is sunk outside ${n} and the first iron ore is hauled up in baskets. The miners drink to a rich seam.`],
  blacksmith: [(n) => `A forge is lit in ${n}. The ringing of the anvil carries across the square from first light.`],
  foundry: [(n) => `The furnace of the new foundry at ${n} is fired. It roars all night and lights the clouds above the town.`],
  armorer: [(n) => `Master armourers set up shop in ${n}. Mail is riveted ring by ring, and the first breastplate is polished for your inspection.`],
  workshop: [(n) => `Weavers, coopers and joiners take their benches in the new workshops of ${n}.`],
  stable: [(n) => `New stables are finished at ${n}. Grooms lead out the first mares, and the horse-masters begin to breed for war.`],
  barracks: [(n) => `The barracks of ${n} are ready. Sergeants drill the first recruits in the yard until they can tell left from right.`],
  range: [(n) => `Butts are raised outside ${n}, and every Sunday after mass the young men practise at the bow.`],
  market: [(n, l) => l > 1 ? `The market of ${n} is enlarged with a covered hall. Merchants from further afield now make the journey.` : `${n} has a market cross and a charter for a weekly market. The first stalls go up before dawn.`],
  warehouse: [(n) => `A great timber warehouse is finished at ${n}. Its clerks are already arguing over what goes on which floor.`],
  tavern: [(n) => `A new tavern opens its doors in ${n}. By nightfall it is full of drovers, soldiers and rumour.`],
  cathedral: [(n) => `After years of dust and scaffolding the cathedral of ${n} stands finished: towers, spires and a rose window that burns red at sunset. Masons who started it as boys see it done as grey-beards.`],
  church: [(n, l) => l > 2 ? `The great church of ${n} is consecrated, its spire visible from three valleys. Pilgrims are already on the road.` : l > 1 ? `The church of ${n} is rebuilt in stone, with glass in its windows. The bishop comes to bless it.` : `A church is raised in ${n}. On the first Sunday the whole town crowds in, and the bell is rung until the ringers tire.`],
  guild: [(n) => `The guild halls of ${n} open around the market. Merchants in furs hold their first feast and drink to their monopolies.`],
  harbor: [(n) => `The new quays of ${n} are finished, with a crane that lifts a cart's load in one swing. Ships from distant ports can now tie up safely.`],
  docks: [(n) => `Slipways and rope-walks are finished at ${n}. The shipwrights lay the keel of their first hull.`],
  shipyard: [(n) => `The dry docks of ${n} are flooded for the first time. Ships greater than any your realm has built can now be laid down.`],
  walls: [(n, l) => l === 1 ? `A palisade of sharpened stakes now rings ${n}. It will not stop an army, but it will stop a raid.` : l === 2 ? `Stone walls now rise around ${n}. For the first time its people sleep without fear of raiders.` : `The great walls of ${n} are complete, with a walk wide enough for carts. No army will take it quickly.`],
  tower: [(n) => `A new tower stands over the walls of ${n}. Archers on its roof can see a day's ride in every direction.`],
  gatehouse: [(n) => `The gatehouse of ${n} is finished, with a portcullis that drops with a crash that shakes the street.`],
  keep: [(n) => `The keep of ${n} is roofed at last. Your banner is raised over it, and a lord could hold out here for a year.`],
  palace: [(n) => `The royal palace in ${n} is complete. Its great hall is hung with tapestries, and the court gathers beneath them for the first time.`],
  bridge: [(n) => `The new stone bridge at ${n} is complete. Merchants and travellers can cross the river safely, and trade begins to flow more freely through the region.`],
  road: [(n) => `New streets are paved in ${n}.`],
};

/* What to say when a building is finished in a town. */
export function builtText(t, st, lvl, name) {
  const L = BUILT[t];
  if (!L) return `${name}${lvl > 1 ? " (level " + lvl + ")" : ""} finished in ${st.name}.`;
  return pick(L, st.id * 7 + lvl + (st.b ? st.b.length : 0))(st.name, lvl, st);
}
