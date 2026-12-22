/* Gladiator · data/world.js: cities, places, facilities, staff, political favours. */
(function (GL) {
  "use strict";
  /* tier: size of its games (1-5). rep: reputation needed to be invited. ludus: price of a school. */
  GL.CITIES = {
    capua: { name: "Capua", lon: 14.2, lat: 41.1, tier: 1, rep: 0, ludus: 9000, arena: "wood", every: 6, likes: "murmillo", title: "Champion of Campania", desc: "The old heart of the gladiator trade. Every lanista in Italy buys, sells or learned his business here.", lx: 1, ly: -1 },
    pompeii: { name: "Pompeii", lon: 14.5, lat: 40.75, tier: 2, rep: 60, ludus: 14000, arena: "stone", every: 9, likes: "thraex", title: "Lion of Pompeii", desc: "Rich, loud and painted to the rooftops. Its stone amphitheatre is older than Rome's.", lx: 1, ly: 1 },
    puteoli: { name: "Puteoli", lon: 14.1, lat: 40.8, tier: 2, rep: 90, ludus: 15000, arena: "stone", every: 10, likes: "retiarius", title: "Harbour Crown", desc: "Rome's great harbour. Grain, spice, marble and people all come off the same ships.", lx: -1, ly: 1 },
    rome: { name: "Rome", lon: 12.5, lat: 41.9, tier: 5, rep: 320, ludus: 45000, arena: "flavian", every: 7, likes: "secutor", title: "Champion of Rome", desc: "The city. A million people, and every one of them has an opinion about your footwork.", lx: -1, ly: 0 },
    syracuse: { name: "Syracuse", lon: 15.3, lat: 37.1, tier: 2, rep: 150, ludus: 16000, arena: "stone", every: 12, likes: "hoplomachus", title: "Laurel of Syracuse", desc: "Still Greek at heart. They applaud skill here, and hiss at butchery.", lx: 1, ly: 1 },
    nemausus: { name: "Nemausus", lon: 4.4, lat: 43.8, tier: 3, rep: 220, ludus: 20000, arena: "stone", every: 12, likes: "murmillo", title: "Gallic Torque", desc: "A veterans' colony in Gaul, with an arena to match its pride.", lx: -1, ly: 0 },
    carthage: { name: "Carthage", lon: 10.3, lat: 36.8, tier: 3, rep: 260, ludus: 22000, arena: "stone", every: 11, likes: "dimachaerus", title: "Lion of Africa", desc: "Rebuilt on its own ashes. The best beast hunts in the empire are held here.", lx: -1, ly: 1 },
    ephesus: { name: "Ephesus", lon: 27.3, lat: 37.9, tier: 4, rep: 360, ludus: 28000, arena: "stone", every: 12, likes: "retiarius", title: "Star of Asia", desc: "The marble city of Artemis. Its gladiators have doctors, clubs and proper tombstones.", lx: 1, ly: 0 },
    alexandria: { name: "Alexandria", lon: 29.9, lat: 31.2, tier: 4, rep: 440, ludus: 32000, arena: "stone", every: 13, likes: "thraex", title: "Pharos Crown", desc: "Second city of the world, and never lets you forget who ranks it second.", lx: 1, ly: 1 },
    londinium: { name: "Londinium", lon: -0.1, lat: 51.5, tier: 2, rep: 200, ludus: 12000, arena: "wood", every: 14, likes: "secutor", title: "Champion of the Edge", desc: "Mud, rain, timber and soldiers. The arena opened nine years ago and still smells of sap.", lx: 0, ly: -1 },
  };
  GL.CITY_IDS = Object.keys(GL.CITIES);
  GL.travelDays = (a, b) => {
    if (a === b) return 0;
    const A = GL.CITIES[a], B = GL.CITIES[b], d = Math.hypot((A.lon - B.lon) * 0.76, A.lat - B.lat);
    return Math.max(1, Math.round(d * 0.75));
  };

  /* Places inside a city. need: 'slave' ok from the start; 'leave' after the oath; 'free'; rep. */
  GL.PLACES = {
    street: { name: "Streets", bg: "street", cities: "*", need: "leave", desc: "Stepping stones, painted walls and too many people." },
    ludus: { name: "Ludus", bg: "yard", cities: "*", need: "slave", desc: "The training yard." },
    arena: { name: "Arena", bg: "gate", cities: "*", need: "slave", desc: "The gate where fighters wait." },
    forum: { name: "Market", bg: "market", cities: "*", need: "leave", desc: "Stalls, shouting and other people's elbows." },
    smith: { name: "Blacksmith", bg: "forge", cities: "*", need: "leave", desc: "Heat, soot and honest work." },
    tavern: { name: "Tavern", bg: "tavern", cities: "*", need: "leave", desc: "Bad wine and good gossip." },
    slaves: { name: "Slave Market", bg: "slaves", cities: ["capua", "puteoli", "rome", "carthage", "ephesus", "alexandria", "londinium"], need: "free", desc: "You know this platform." },
    villa: { name: "Noble Estate", bg: "villa", cities: ["capua", "pompeii", "rome", "syracuse", "nemausus", "ephesus", "alexandria"], need: "rep", rep: 110, desc: "Cool marble, and conversation that means something else." },
    port: { name: "Harbour", bg: "port", cities: ["puteoli", "carthage", "ephesus", "alexandria", "syracuse", "londinium"], need: "free", desc: "Masts, gulls and cargo from everywhere." },
    curia: { name: "Political District", bg: "curia", cities: ["rome"], need: "rep", rep: 300, desc: "Where the empire pretends to decide things." },
    temple: { name: "Temple of Nemesis", bg: "temple", cities: ["capua", "pompeii", "rome", "ephesus"], need: "leave", desc: "Every fighter comes here sooner or later." },
  };

  /* School facilities: effect text uses level n */
  GL.FAC = {
    yard: { name: "Training Yard", icon: "sword", base: 1200, desc: "More posts, better sand, heavier practice swords.", fx: (n) => "+" + n * 12 + "% training speed" },
    cells: { name: "Sleeping Quarters", icon: "bed", base: 1000, desc: "Dry rooms with doors that open from the inside, if you choose.", fx: (n) => "Room for " + (4 + n * 3) + " fighters" + (n ? ", +" + n * 2 + " morale" : "") },
    clinic: { name: "Valetudinarium", icon: "heal", base: 1300, desc: "Clean linen, vinegar, honey and a good table.", fx: (n) => "+" + n * 20 + "% healing, wounds less often fatal" },
    kitchen: { name: "Kitchen", icon: "bowl", base: 800, desc: "Barley, beans and ash-water. Meat on market days.", fx: (n) => "+" + n * 2 + " morale, +" + n * 3 + " condition recovered daily" },
    baths: { name: "Bath House", icon: "drop", base: 1800, desc: "Hot room, cold plunge, an oil flask for everyone.", fx: (n) => "+" + n * 3 + " morale, +" + n * 4 + " condition recovered daily" },
    armoury: { name: "Armoury", icon: "helm", base: 1500, desc: "Racks, whetstones and a man who knows how to use them.", fx: (n) => "Fighters hit " + n * 2 + "% harder. Forge discount " + n * 5 + "%" },
    shrine: { name: "Shrine of Nemesis", icon: "flame", base: 900, desc: "A niche, a lamp and a list of names.", fx: (n) => "Loyalty grows " + n * 15 + "% faster, grief passes sooner" },
    hall: { name: "Tablinum and Gate", icon: "column", base: 1600, desc: "The face your school shows the street. Sponsors judge by it.", fx: (n) => "+" + n * 12 + "% sponsor money, +" + n + " school reputation per market week" },
  };
  GL.FAC_MAX = 5;
  GL.facCost = (id, lvl) => Math.round((GL.FAC[id].base * Math.pow(1.85, lvl)) / 50) * 50;

  GL.STAFF = {
    doctor: { name: "Doctor (trainer)", icon: "sword", wage: 45, desc: "Trains fighters of his own class half as fast again, and everyone else a little faster." },
    medicus: { name: "Medicus", icon: "heal", wage: 50, desc: "Wounds close faster and fewer fighters are lost." },
    cook: { name: "Cook", icon: "bowl", wage: 20, desc: "Lifts morale and condition." },
    smith: { name: "Armourer", icon: "helm", wage: 40, desc: "Now and then forges a piece for your stores." },
    agent: { name: "Agent", icon: "scroll", wage: 40, desc: "Finds better matches and pushes purses up." },
    guard: { name: "Captain of the Watch", icon: "shield", wage: 30, desc: "Prevents brawls, thefts and sabotage." },
  };

  GL.REGIMEN = {
    str: "Stones and sacks", agi: "Footwork", end: "Long runs", tec: "The palus", cha: "Salutes and flourishes", spar: "Sparring", rest: "Rest", class: "Class drill",
  };

  GL.FACTIONS = { plebs: ["The People", "Bigger crowds and warmer ones"], senate: ["The Senate", "Licences, courts and contracts"], palace: ["The Palace", "Imperial games and imperial attention"], legion: ["The Legions", "Recruits, steel and protection"] };

  /* Political favours bought with influence */
  GL.FAVOURS = {
    walls: { name: "Painted notices", cost: 12, cd: 16, who: "plebs", d: "Your name on every wall in the city. +15 fame, and purses rise 15% for 16 days." },
    tax: { name: "A friendly assessor", cost: 25, cd: 48, who: "senate", need: 20, d: "School upkeep falls by a quarter for 32 days." },
    grain: { name: "Grain contract", cost: 45, cd: 64, who: "senate", need: 35, d: "A share of the grain supply: 260 HS every market week for 64 days." },
    levy: { name: "Discharged soldiers", cost: 30, cd: 40, who: "legion", need: 25, d: "Two hardened volunteers present themselves at your recruiting table." },
    steel: { name: "From the legion's armoury", cost: 35, cd: 48, who: "legion", need: 40, d: "A master-quality weapon finds its way into your stores." },
    smear: { name: "Whisper campaign", cost: 30, cd: 32, who: "plebs", need: 20, d: "The strongest rival school loses standing and sponsors." },
    pardon: { name: "Quiet pardon", cost: 40, cd: 60, who: "senate", need: 30, d: "One rival house that hates you agrees to forget why." },
    box: { name: "A seat near the Emperor", cost: 70, cd: 80, who: "palace", need: 45, d: "+40 fame, +12 Palace standing and a guaranteed great match in Rome." },
    knight: { name: "Equestrian ring", cost: 160, cd: 9999, who: "senate", need: 60, money: 40000, d: "The gold ring of a knight. All influence gains rise by a quarter, and doors open for good." },
  };

  /* Coastline for the map, lon/lat, simplified by hand */
  GL.COAST = {
    europe: [[-10, 60], [-9, 43.3], [-8.9, 41], [-9.5, 38.8], [-8.9, 37], [-6.3, 36.7], [-5.4, 36], [-2, 36.8], [-0.7, 37.7], [0.2, 38.8], [-0.3, 39.6], [1, 41], [3.2, 41.9], [3.1, 43.1], [4.6, 43.4], [6.2, 43.1], [7.6, 43.8], [8.8, 44.4], [10.1, 44], [10.6, 42.9], [12.2, 41.8], [13.1, 41.2], [14.1, 40.8], [14.9, 40.2], [15.7, 40], [16.2, 38.8], [15.7, 37.9], [16.6, 38.4], [17.1, 39], [16.5, 39.8], [17, 40.5], [18.4, 39.8], [18.5, 40.2], [16.2, 41.6], [15.3, 41.9], [14.1, 42.5], [13.5, 43.6], [12.4, 44.3], [12.3, 45.4], [13.7, 45.7], [13.9, 44.8], [15.2, 44.2], [16.5, 43.4], [18.5, 42.4], [19.5, 41.7], [19.4, 40.4], [20.8, 38.9], [21.2, 38.3], [21.6, 37], [22.5, 36.5], [23.2, 36.5], [23, 37.4], [24, 37.7], [23.9, 38.3], [22.8, 39.3], [22.8, 40.4], [24, 40.3], [24.4, 40.9], [26.2, 40.8], [27.4, 40.9], [29, 41.1], [28, 42], [27.8, 43.2], [29.6, 45], [31, 46.6], [33.5, 46], [33.8, 44.5], [36.5, 45.2], [39, 47], [45, 47], [45, 60]],
    asia: [[45, 42], [41.5, 41.5], [38, 41], [35, 42], [32, 41.6], [29.2, 41.1], [28.5, 40.4], [26.3, 40], [26.8, 39.2], [26.4, 38.4], [27.2, 37.6], [27.5, 36.8], [29.2, 36.4], [30.6, 36.8], [32.6, 36.1], [34, 36.3], [36, 36.7], [35.8, 35], [35.1, 33], [34.4, 31.4], [32.4, 31.2], [31, 31.6], [29.9, 31.2], [27.2, 31.3], [25, 31.7], [23, 32.6], [21.6, 32.9], [20.1, 32], [19.9, 30.8], [18, 30.6], [15.4, 32.3], [12.4, 32.9], [11, 33.4], [10.1, 34.2], [11, 35.4], [10.7, 36.4], [11, 37], [9.8, 37.3], [6, 36.9], [2.8, 36.8], [-1, 35.7], [-3, 35.2], [-5.4, 35.8], [-6.4, 34.5], [-9.6, 31.4], [-10, 28], [45, 28]],
    sicily: [[12.5, 37.9], [13.4, 38.1], [15.5, 38.2], [15.2, 37.3], [15.1, 36.7], [13.8, 37.1]], sardinia: [[8.3, 40.8], [9.4, 41.2], [9.7, 40], [9.4, 39.1], [8.5, 39]], corsica: [[8.7, 42.5], [9.4, 43], [9.5, 42], [9.1, 41.4]],
    crete: [[23.6, 35.5], [25.8, 35.3], [26.2, 35.1], [24.7, 34.9], [23.6, 35.2]], cyprus: [[32.4, 35], [33.8, 35.3], [34.5, 35.6], [33.7, 34.9], [32.6, 34.6]],
    britain: [[-5.6, 50.1], [-3.5, 50.3], [-1.5, 50.7], [1.3, 51.1], [0.8, 51.5], [1.7, 52.6], [0.2, 53], [-0.2, 54], [-1.6, 55.2], [-3, 56], [-2, 57.5], [-4, 58.5], [-5.6, 58], [-5, 56], [-4.8, 54.8], [-3, 54], [-3.2, 53.4], [-4.6, 52.9], [-4.2, 52.2], [-5.2, 51.8], [-3, 51.4], [-4.6, 50.8]],
    gaulgap: [[-10, 60], [-10, 48.8]],
  };
})(globalThis.GL);
