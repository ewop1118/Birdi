/* Sovereign · data/defs.js
   Every tunable definition in one place: goods, buildings, troops, ships, siege engines, traits,
   laws and council seats. Systems read these; nothing here has behaviour of its own. */

/* ---------------- Goods ---------------- */
export const RES = ["food", "wood", "stone", "iron", "steel", "horses", "livestock", "tools", "weapons", "armor", "luxury", "naval"];
export const RES_INFO = {
  food: { name: "Food", base: 2, icon: "🌾", desc: "Grain, fish and meat. Feeds towns, garrisons and armies." },
  wood: { name: "Timber", base: 3, icon: "🪵", desc: "Building, siege engines and hulls." },
  stone: { name: "Stone", base: 5, icon: "🪨", desc: "Walls, towers, castles and churches." },
  iron: { name: "Iron", base: 8, icon: "⛏", desc: "Ore from mines. Smithed into tools and weapons." },
  steel: { name: "Steel", base: 22, icon: "🔩", desc: "Forged from iron. Plate armour and fine blades." },
  horses: { name: "Horses", base: 45, icon: "🐎", desc: "Mounts for cavalry and knights." },
  livestock: { name: "Livestock", base: 12, icon: "🐄", desc: "Cattle and sheep: meat, wool and leather." },
  tools: { name: "Tools", base: 16, icon: "🔨", desc: "Speed up construction and production." },
  weapons: { name: "Weapons", base: 26, icon: "⚔", desc: "Spears, swords, bows. Needed to raise troops." },
  armor: { name: "Armour", base: 38, icon: "🛡", desc: "Mail and plate. Needed for heavy troops." },
  luxury: { name: "Luxuries", base: 32, icon: "💎", desc: "Wine, silk, spice and jewels. Nobles and merchants crave them." },
  naval: { name: "Naval stores", base: 11, icon: "⚓", desc: "Pitch, rope and canvas for ships." },
};

/* ---------------- Buildings ----------------
   cost: gold and goods; days: construction time; prod: per day at level 1 (scaled by level);
   conv: converts inputs to outputs per day; tags drive placement and effects. */
export const BUILDINGS = {
  house: { name: "Residences", cat: "Civic", icon: "🏠", cost: { gold: 60, wood: 20 }, days: 6, max: 3, desc: "Homes for 140 people per level. More people pay more tax and work more buildings.", housing: 140, tax: 0.4 },
  farm: { name: "Farmstead", cat: "Food", icon: "🌾", cost: { gold: 50, wood: 15 }, days: 6, max: 3, desc: "Fields and barns. Food scales with the land's fertility and the season.", prod: { food: 7 }, workers: 40, fert: true },
  mill: { name: "Windmill", cat: "Food", icon: "🌬", cost: { gold: 120, wood: 30, stone: 10 }, days: 10, max: 2, desc: "Grinds grain: every farm here makes 20% more food per level.", farmBoost: 0.2, needs: ["farm"] },
  pasture: { name: "Pasture", cat: "Food", icon: "🐄", cost: { gold: 70, wood: 10 }, days: 6, max: 3, desc: "Raises livestock (and some food).", prod: { livestock: 0.8, food: 1.5 }, workers: 20 },
  fishery: { name: "Fishing village", cat: "Food", icon: "🐟", cost: { gold: 80, wood: 25 }, days: 8, max: 3, desc: "Boats and drying racks. Steady food from the sea.", prod: { food: 6 }, workers: 30, coast: true },
  lumber: { name: "Lumber camp", cat: "Industry", icon: "🪵", cost: { gold: 50 }, days: 5, max: 3, desc: "Fells timber. More in forested land.", prod: { wood: 4 }, workers: 25, res: "wood" },
  quarry: { name: "Quarry", cat: "Industry", icon: "🪨", cost: { gold: 90, wood: 20 }, days: 8, max: 3, desc: "Cuts stone. More in hills and mountains.", prod: { stone: 3 }, workers: 30, res: "stone" },
  mine: { name: "Iron mine", cat: "Industry", icon: "⛏", cost: { gold: 160, wood: 40 }, days: 12, max: 3, desc: "Digs iron ore. Needs an iron deposit in the province.", prod: { iron: 2.5 }, workers: 35, res: "iron", needsDeposit: "iron" },
  blacksmith: { name: "Blacksmith", cat: "Industry", icon: "⚒", cost: { gold: 140, wood: 20, stone: 20 }, days: 9, max: 3, desc: "Turns 2 iron into 1 weapons and 0.5 tools a day per level. Equips your levies.", conv: { in: { iron: 2 }, out: { weapons: 1, tools: 0.5 } }, workers: 15 },
  foundry: { name: "Foundry", cat: "Industry", icon: "🔥", cost: { gold: 260, stone: 40, iron: 10 }, days: 14, max: 2, desc: "Smelts 2 iron and 1 timber into 1 steel a day per level.", conv: { in: { iron: 2, wood: 1 }, out: { steel: 1 } }, workers: 20 },
  armorer: { name: "Armourer", cat: "Industry", icon: "🛡", cost: { gold: 240, stone: 20, steel: 5 }, days: 12, max: 2, desc: "Hammers 1 steel and 1 iron into 1 armour a day per level.", conv: { in: { steel: 1, iron: 1 }, out: { armor: 1 } }, workers: 15 },
  workshop: { name: "Workshops", cat: "Industry", icon: "🧵", cost: { gold: 150, wood: 30 }, days: 9, max: 3, desc: "Craftsmen turn timber and livestock into tools and fine goods.", conv: { in: { wood: 2, livestock: 0.5 }, out: { tools: 0.8, luxury: 0.4 } }, workers: 25 },
  stable: { name: "Stables", cat: "Military", icon: "🐎", cost: { gold: 180, wood: 40 }, days: 10, max: 3, desc: "Breeds horses from livestock and lets you raise cavalry here. Better on grassland.", conv: { in: { livestock: 0.6 }, out: { horses: 0.5 } }, workers: 10, unlocks: "cavalry" },
  barracks: { name: "Barracks", cat: "Military", icon: "🏰", cost: { gold: 200, wood: 30, stone: 40 }, days: 12, max: 3, desc: "+150 recruits a month per level, trains men-at-arms and pikes, and drills new troops (+experience).", manpower: 150, unlocks: "infantry" },
  range: { name: "Archery range", cat: "Military", icon: "🏹", cost: { gold: 120, wood: 40 }, days: 8, max: 2, desc: "Trains crossbowmen and longbowmen here.", unlocks: "ranged" },
  market: { name: "Market square", cat: "Trade", icon: "⚖", cost: { gold: 150, wood: 30 }, days: 8, max: 3, desc: "+25% trade income per level, steadier prices and a happier town.", trade: 0.25, happy: 2 },
  warehouse: { name: "Warehouse", cat: "Trade", icon: "📦", cost: { gold: 100, wood: 40 }, days: 7, max: 3, desc: "+600 storage per level for every good; stockpiles above the cap spoil.", storage: 600 },
  tavern: { name: "Tavern", cat: "Civic", icon: "🍺", cost: { gold: 90, wood: 25 }, days: 6, max: 2, desc: "+4 happiness per level, brings rumours (enemy movements) and lets you hire mercenaries here.", happy: 4, intel: 1 },
  church: { name: "Church", cat: "Civic", icon: "⛪", cost: { gold: 200, stone: 60, wood: 20 }, days: 16, max: 3, desc: "+5 happiness and +0.2 legitimacy a month per level; halves the spread of plague.", happy: 5, piety: 0.2 },
  cathedral: { name: "Cathedral", cat: "Civic", icon: "⛪", cost: { gold: 1400, stone: 400, wood: 80, luxury: 15 }, days: 70, max: 1, size: 2, needs: ["church"], notVillage: true, desc: "A great church that takes years to raise: +10 happiness, +1 legitimacy a month, keeps plague out of the town half the time, and pilgrims bring trade. Needs a church; towns and cities only.", happy: 10, piety: 1, trade: 0.1 },
  guild: { name: "Trade district", cat: "Trade", icon: "🏦", cost: { gold: 400, stone: 40, wood: 40 }, days: 18, max: 2, desc: "Merchant guilds: +40% trade income and 1 luxury a day per level. Needs a market.", trade: 0.4, prod: { luxury: 1 }, needs: ["market"] },
  harbor: { name: "Harbour", cat: "Naval", icon: "⚓", cost: { gold: 300, wood: 60, stone: 40 }, days: 16, max: 3, desc: "Quays and cranes: +35% sea trade per level, ships resupply and repair here, and docked fleets defend the port.", seaTrade: 0.35, coast: true },
  docks: { name: "Docks", cat: "Naval", icon: "🛶", cost: { gold: 160, wood: 60 }, days: 10, max: 2, desc: "Builds longships and cogs, and 0.8 naval stores a day per level.", coast: true, prod: { naval: 0.8 }, unlocks: "smallships" },
  shipyard: { name: "Shipyard", cat: "Naval", icon: "⛵", cost: { gold: 500, wood: 120, stone: 40 }, days: 24, max: 2, desc: "Dry docks for galleys, hulks and carracks; builds every ship 25% faster per level. Needs a harbour.", coast: true, needs: ["harbor"], unlocks: "bigships", shipSpeed: 0.25 },
  walls: { name: "Walls", cat: "Defence", icon: "🧱", cost: { gold: 300, stone: 150, wood: 40 }, days: 25, max: 3, desc: "Palisade, then stone curtain, then great walls. Each level adds 1 wall level for sieges.", walls: 1 },
  tower: { name: "Defensive tower", cat: "Defence", icon: "🗼", cost: { gold: 160, stone: 60 }, days: 12, max: 4, desc: "Archers on the walls: defenders shoot harder in sieges and coastal towers fire on blockading ships.", towerDef: 1 },
  gatehouse: { name: "Gatehouse", cat: "Defence", icon: "🚪", cost: { gold: 220, stone: 80, iron: 10 }, days: 14, max: 1, desc: "A barbican and portcullis: the gate takes twice as long to batter down.", gate: 1 },
  keep: { name: "Castle keep", cat: "Defence", icon: "🏯", cost: { gold: 600, stone: 200, wood: 50 }, days: 30, max: 2, desc: "+150 garrison capacity, +1 wall level and +10% defender morale per level. Seat of a lord.", garrison: 150, walls: 1, morale: 0.1, size: 2 },
  palace: { name: "Royal palace", cat: "Royal", icon: "👑", cost: { gold: 1500, stone: 300, luxury: 30 }, days: 45, max: 1, desc: "The throne room. +20 authority cap, +1 council seat, and nobles visiting court like you more. Capital only.", authority: 20, size: 2, capitalOnly: true },
  road: { name: "Road", cat: "Civic", icon: "🛣", cost: { gold: 10 }, days: 1, max: 1, desc: "Paved streets. Buildings must touch a road to work.", isRoad: true },
  bridge: { name: "Bridge", cat: "Civic", icon: "🌉", cost: { gold: 60, stone: 30, wood: 10 }, days: 6, max: 1, desc: "Carries a road over the river.", isRoad: true, river: true },
};
export const BUILD_ORDER = ["road", "bridge", "house", "farm", "mill", "pasture", "fishery", "lumber", "quarry", "mine", "blacksmith", "foundry", "armorer", "workshop", "market", "warehouse", "guild", "tavern", "church", "cathedral", "barracks", "range", "stable", "harbor", "docks", "shipyard", "walls", "tower", "gatehouse", "keep", "palace"];

/* ---------------- Troops ----------------
   atk: melee, def: armour, hp, rng: ranged strength (0 = none), spd: map & field speed, chg: charge,
   mor: base morale. cost: per soldier; up: gold upkeep per soldier per month. */
export const UNITS = {
  levy: { name: "Levy spearmen", short: "Levy", cls: "inf", atk: 3, def: 2, hp: 10, rng: 0, spd: 1.0, chg: 1, mor: 0.55, antiCav: 1.3, cost: { gold: 3, weapons: 0.05 }, up: 0.15, desc: "Peasants with spears and shields. Cheap and many, they break easily." },
  militia: { name: "Militia archers", short: "Archers", cls: "rng", atk: 2, def: 1, hp: 9, rng: 4, spd: 1.0, chg: 0, mor: 0.5, cost: { gold: 4, weapons: 0.08 }, up: 0.2, desc: "Hunters with short bows. They thin an enemy line before it arrives." },
  menat: { name: "Men-at-arms", short: "Men-at-arms", cls: "inf", atk: 7, def: 6, hp: 14, rng: 0, spd: 0.9, chg: 2, mor: 0.8, cost: { gold: 14, weapons: 0.2, armor: 0.2 }, up: 0.6, req: "infantry", desc: "Professional soldiers in mail with sword and shield. The backbone of any army." },
  pike: { name: "Pikemen", short: "Pikes", cls: "inf", atk: 5, def: 4, hp: 12, rng: 0, spd: 0.85, chg: 1, mor: 0.75, antiCav: 2.2, cost: { gold: 10, weapons: 0.2, armor: 0.1 }, up: 0.45, req: "infantry", desc: "A hedge of five-metre pikes. Cavalry that charges them dies." },
  xbow: { name: "Crossbowmen", short: "Crossbows", cls: "rng", atk: 3, def: 4, hp: 11, rng: 7, spd: 0.85, chg: 0, mor: 0.7, pierce: 1.5, cost: { gold: 12, weapons: 0.25, armor: 0.1, steel: 0.03 }, up: 0.5, req: "ranged", desc: "Slow to reload, but a bolt punches through mail. Strong on walls." },
  longbow: { name: "Longbowmen", short: "Longbows", cls: "rng", atk: 4, def: 2, hp: 11, rng: 8, spd: 1.0, chg: 0, mor: 0.72, cost: { gold: 13, weapons: 0.2 }, up: 0.55, req: "ranged", desc: "Yew bows and years of practice. The deadliest archers in the field." },
  hobelar: { name: "Light horse", short: "Light horse", cls: "cav", atk: 5, def: 3, hp: 14, rng: 0, spd: 1.7, chg: 4, mor: 0.65, scout: 2, cost: { gold: 18, weapons: 0.1, horses: 1 }, up: 0.7, req: "cavalry", desc: "Fast riders for scouting, foraging and running down archers." },
  sergeant: { name: "Mounted sergeants", short: "Sergeants", cls: "cav", atk: 7, def: 6, hp: 18, rng: 0, spd: 1.4, chg: 7, mor: 0.78, cost: { gold: 28, weapons: 0.2, armor: 0.3, horses: 1 }, up: 1.0, req: "cavalry", desc: "Armoured horsemen. A hammer against infantry caught in the open." },
  knight: { name: "Knights", short: "Knights", cls: "cav", atk: 11, def: 10, hp: 24, rng: 0, spd: 1.3, chg: 12, mor: 0.95, cost: { gold: 60, weapons: 0.3, armor: 0.5, steel: 0.2, horses: 1 }, up: 2.2, req: "cavalry", desc: "Nobles in full plate on warhorses. Their charge decides battles." },
  marine: { name: "Marines", short: "Marines", cls: "inf", atk: 6, def: 4, hp: 13, rng: 1, spd: 1.0, chg: 2, mor: 0.78, naval: 2, cost: { gold: 12, weapons: 0.2, armor: 0.1 }, up: 0.5, req: "smallships", desc: "Boarding troops. Double strength in sea battles and beach landings." },
  engineer: { name: "Siege engineers", short: "Engineers", cls: "sup", atk: 2, def: 2, hp: 9, rng: 0, spd: 0.9, chg: 0, mor: 0.5, siege: 1, cost: { gold: 15, tools: 0.3 }, up: 0.6, req: "infantry", desc: "Sappers and carpenters. Siege engines are built far faster with them." },
  merc: { name: "Mercenary company", short: "Mercenaries", cls: "inf", atk: 8, def: 6, hp: 15, rng: 0, spd: 1.0, chg: 3, mor: 0.8, cost: { gold: 32 }, up: 1.4, merc: true, desc: "Veteran sell-swords from a tavern. Ready at once, needs no goods, and expensive to keep." },
};
export const UNIT_ORDER = ["levy", "militia", "pike", "menat", "xbow", "longbow", "hobelar", "sergeant", "knight", "marine", "engineer", "merc"];

/* ---------------- Ships ---------------- */
export const SHIPS = {
  longship: { name: "Longship", icon: "🛶", hull: 60, atk: 6, crew: 30, troops: 40, horses: 0, cargo: 40, spd: 2.4, cost: { gold: 140, wood: 60, naval: 10 }, days: 12, up: 6, req: "smallships", desc: "Fast oared raider. Lands its troops on any beach." },
  cog: { name: "Cog", icon: "⛵", hull: 90, atk: 4, crew: 20, troops: 100, horses: 20, cargo: 150, spd: 1.6, cost: { gold: 200, wood: 90, naval: 20 }, days: 16, up: 7, req: "smallships", desc: "Round-bellied transport with castles fore and aft. Carries men, horses and supplies." },
  galley: { name: "War galley", icon: "🚣", hull: 120, atk: 14, crew: 80, troops: 60, horses: 0, cargo: 50, spd: 2.0, calm: true, cost: { gold: 380, wood: 120, naval: 30, iron: 10 }, days: 22, up: 14, req: "bigships", desc: "Rows into battle and rams. Fearsome in calm water, struggles in storms." },
  hulk: { name: "Hulk", icon: "🚢", hull: 140, atk: 5, crew: 30, troops: 220, horses: 60, cargo: 400, spd: 1.3, cost: { gold: 420, wood: 160, naval: 40 }, days: 26, up: 12, req: "bigships", desc: "Huge cargo ship. Moves a whole army and its horses, or triples a trade route." },
  carrack: { name: "Carrack", icon: "🛳", hull: 220, atk: 18, crew: 70, troops: 160, horses: 30, cargo: 250, spd: 1.8, cost: { gold: 800, wood: 220, naval: 60, iron: 20 }, days: 34, up: 24, req: "bigships", desc: "Ocean-going warship with high castles and many crossbows. Queen of the sea." },
};
export const SHIP_ORDER = ["longship", "cog", "galley", "hulk", "carrack"];

/* ---------------- Siege engines ---------------- */
export const SIEGE_ENGINES = {
  ladders: { name: "Scaling ladders", work: 30, wood: 20, desc: "Let infantry climb the walls in an assault. Costly in lives." },
  ram: { name: "Battering ram", work: 70, wood: 40, iron: 5, desc: "A covered ram that breaks the gate during an assault." },
  tower: { name: "Siege tower", work: 140, wood: 90, desc: "Rolls up to the wall and lands a whole company on the battlements." },
  mangonel: { name: "Mangonel", work: 90, wood: 50, stone: 10, bombard: 1, desc: "Hurls stones every day of the siege: wears down walls and morale." },
  trebuchet: { name: "Trebuchet", work: 200, wood: 120, stone: 20, bombard: 3, desc: "Huge counterweight engine. Opens breaches in stone walls." },
  mine: { name: "Sapping tunnel", work: 260, wood: 40, tools: 10, mine: true, desc: "Undermine a tower: when finished, a section of wall collapses." },
};

/* ---------------- Character traits ---------------- */
export const TRAITS = {
  brave: { name: "Brave", opp: "craven", mar: 2, desc: "Fights in the front rank." },
  craven: { name: "Craven", opp: "brave", mar: -2, int: 1, desc: "Avoids danger." },
  ambitious: { name: "Ambitious", opp: "content", all: 1, desc: "Wants more: land, titles, the throne." },
  content: { name: "Content", opp: "ambitious", desc: "Happy with what they have." },
  greedy: { name: "Greedy", opp: "generous", ste: 1, desc: "Loves gold more than people." },
  generous: { name: "Generous", opp: "greedy", dip: 2, desc: "Gives freely, and is liked for it." },
  honest: { name: "Honest", opp: "deceitful", dip: 1, int: -2, desc: "Speaks the truth, even when it hurts." },
  deceitful: { name: "Deceitful", opp: "honest", int: 3, desc: "Lies easily." },
  just: { name: "Just", opp: "arbitrary", ste: 2, desc: "Rules by the law." },
  arbitrary: { name: "Arbitrary", opp: "just", int: 1, ste: -1, desc: "Rules by whim." },
  wrathful: { name: "Wrathful", opp: "calm", mar: 2, dip: -1, desc: "Quick to anger." },
  calm: { name: "Calm", opp: "wrathful", dip: 1, int: 1, desc: "Hard to provoke." },
  cruel: { name: "Cruel", opp: "kind", int: 1, dip: -2, desc: "Enjoys others' pain." },
  kind: { name: "Kind", opp: "cruel", dip: 2, desc: "Cares for the weak." },
  zealous: { name: "Zealous", opp: "cynical", lea: 2, desc: "Burns with faith." },
  cynical: { name: "Cynical", opp: "zealous", int: 2, lea: -1, desc: "Believes in little." },
  diligent: { name: "Diligent", opp: "lazy", all: 1, desc: "Works hard." },
  lazy: { name: "Lazy", opp: "diligent", all: -1, desc: "Prefers rest." },
  paranoid: { name: "Paranoid", opp: "trusting", int: 2, dip: -1, desc: "Sees plots everywhere." },
  trusting: { name: "Trusting", opp: "paranoid", dip: 1, int: -1, desc: "Believes others." },
  strategist: { name: "Strategist", mar: 4, desc: "Reads a battlefield like a book." },
  administrator: { name: "Administrator", ste: 4, desc: "Keeps the accounts in order." },
  seafarer: { name: "Seafarer", mar: 1, sea: 4, desc: "At home on a pitching deck." },
  scholar: { name: "Scholar", lea: 4, desc: "Reads Latin and Greek." },
  schemer: { name: "Schemer", int: 4, desc: "A web of agents and favours." },
  charismatic: { name: "Charismatic", dip: 4, desc: "People follow them." },
  giant: { name: "Giant", prw: 4, desc: "Towers over other men." },
  frail: { name: "Frail", prw: -3, health: -1, desc: "Often ill." },
};

/* ---------------- Laws ---------------- */
export const LAWS = {
  succession: {
    group: "Succession", name: "Succession", desc: "Who inherits the crown.",
    opts: {
      primogeniture: { name: "Primogeniture", desc: "The eldest child inherits everything. Stable, but younger children may resent it.", stab: 5 },
      seniority: { name: "Seniority", desc: "The oldest member of the dynasty inherits. Experienced, but often short reigns.", stab: 0 },
      elective: { name: "Elective", desc: "The great lords vote for the next ruler from the dynasty. Nobles like having a say.", stab: -2, nobleOpinion: 10 },
    },
  },
  authority: {
    group: "Government", name: "Crown authority", desc: "How much power the crown holds over its lords.",
    opts: {
      low: { name: "Low", desc: "Lords do as they like. They pay little but love you for it.", vassalTax: 0.1, nobleOpinion: 15, revolt: -0.3 },
      medium: { name: "Medium", desc: "A balance between crown and lords.", vassalTax: 0.25, nobleOpinion: 0, revolt: 0 },
      high: { name: "High", desc: "The crown commands. Lords pay a lot more and resent it.", vassalTax: 0.45, nobleOpinion: -20, revolt: 0.4, minAuthority: 60 },
    },
  },
  conscription: {
    group: "Military", name: "Conscription", desc: "How many people can be called to arms.",
    opts: {
      volunteer: { name: "Volunteers", desc: "Only willing men serve. Few recruits, happy people, a busier economy.", manpower: 0.6, happy: 4, work: 0.05 },
      levy: { name: "Feudal levy", desc: "Each village owns its lord a share of men.", manpower: 1, happy: 0, work: 0 },
      mass: { name: "Mass levy", desc: "Every able man is called. Many recruits, angry people, empty fields.", manpower: 1.8, happy: -8, work: -0.15 },
    },
  },
  serfdom: {
    group: "Society", name: "Peasantry", desc: "The status of those who work the land.",
    opts: {
      serfs: { name: "Serfdom", desc: "Peasants are bound to the land: more food, slower growth, unhappy people.", food: 0.15, growth: -0.3, happy: -4 },
      tenants: { name: "Tenant farmers", desc: "Peasants rent their land.", food: 0, growth: 0, happy: 0 },
      free: { name: "Free peasants", desc: "Peasants own their land: fast growth, happy people, a little less food for the lord.", food: -0.08, growth: 0.4, happy: 5 },
    },
  },
  trade: {
    group: "Economy", name: "Trade law", desc: "Tolls and tariffs at your markets and harbours.",
    opts: {
      free: { name: "Free trade", desc: "No tariffs: more merchants come, foreign kingdoms like you.", trade: 0.25, tariff: 0, foreignOpinion: 10 },
      tolls: { name: "Tolls", desc: "Moderate dues on trade.", trade: 0, tariff: 0.1, foreignOpinion: 0 },
      protection: { name: "Protectionism", desc: "Heavy tariffs fill the treasury and choke trade.", trade: -0.3, tariff: 0.25, foreignOpinion: -10 },
    },
  },
  faith: {
    group: "Society", name: "Religious policy", desc: "The crown's relation with the church.",
    opts: {
      tolerant: { name: "Tolerance", desc: "All faiths are welcome. Refugees and merchants settle here.", growth: 0.2, piety: -0.1, happy: 1 },
      orthodox: { name: "Orthodoxy", desc: "The church guides the crown: legitimacy and order.", piety: 0.25, happy: 0, revolt: -0.1 },
      zealotry: { name: "Zealotry", desc: "Faith above all: fierce troops, unrest in conquered land.", piety: 0.4, morale: 0.1, happy: -2, conqueredUnrest: 10 },
    },
  },
  justice: {
    group: "Government", name: "Justice", desc: "Whose courts judge the common folk.", def: "mixed",
    opts: {
      manorial: { name: "Lords' courts", desc: "Each lord judges his own people. The lords are pleased; the people less so, and they grow restless.", nobleOpinion: 8, revolt: 0.1, happy: -1 },
      mixed: { name: "Shared justice", desc: "Lords judge small matters, the crown the great ones.", nobleOpinion: 0 },
      royal: { name: "Royal courts", desc: "Royal judges ride the circuit. Fair dealing calms the towns, but the lords lose a privilege.", nobleOpinion: -6, revolt: -0.15, happy: 1, minAuthority: 40 },
    },
  },
  service: {
    group: "Military", name: "Military service", desc: "What the lords owe the crown in war.", def: "service",
    opts: {
      service: { name: "Knight service", desc: "Lords ride to war with their men when called.", nobleOpinion: 0 },
      scutage: { name: "Scutage", desc: "Lords pay shield-money instead of serving: more gold from vassals, fewer men to call on.", vassalTax: 0.08, manpower: -0.2, nobleOpinion: 3 },
      militia: { name: "Town militias", desc: "Every town keeps armed burghers. More men, at the cost of some work and the lords' monopoly on arms.", manpower: 0.25, work: -0.03, happy: -1, nobleOpinion: -4 },
    },
  },
};
export const LAW_GROUPS = ["Economy", "Military", "Government", "Society", "Succession"];

/* ---------------- Council ---------------- */
export const COUNCIL = {
  chancellor: { name: "Chancellor", skill: "dip", desc: "Diplomacy: +relations each month, better treaty terms." },
  marshal: { name: "Marshal", skill: "mar", desc: "Training: more manpower and stronger troops." },
  steward: { name: "Steward", skill: "ste", desc: "Economy: more tax and cheaper buildings." },
  spymaster: { name: "Spymaster", skill: "int", desc: "Intelligence: see enemy armies, uncover plots." },
  chaplain: { name: "Court chaplain", skill: "lea", desc: "Faith: legitimacy and happiness." },
  admiral: { name: "Lord admiral", skill: "sea", desc: "Navy: faster ships, stronger fleets, safer trade at sea." },
};

/* ---------------- Ranks ---------------- */
export const TITLES = [
  { id: "lord", name: "Lord", minHold: 1, crown: false },
  { id: "count", name: "Count", minHold: 2, crown: false },
  { id: "duke", name: "Duke", minHold: 4, crown: false },
  { id: "king", name: "King", minHold: 1, crown: true },
  { id: "emperor", name: "Emperor", minHold: 18, crown: true },
];

export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
export const MONTHS = ["March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February"];
export const DAYS_PER_MONTH = 30;
