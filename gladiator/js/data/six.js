/* Gladiator · data/six.js: six more schools, and the arms that came with them. What the sources say and what somebody had to guess is kept apart:
   "fact" is what stones, reliefs and writers of the time give us, "guess" is what this game has made up to fill the holes. Moves for the new weapons are in combat/six.js. */
(function (GL) {
  "use strict";
  const C = GL.CLASSES, B = GL.BASES, add = (slot, o) => { for (const k in o) B[k] = { slot, ...o[k] }; };
  Object.assign(C, {
    provocator: {
      name: "Provocator", wt: "Heavy", icon: "crest",
      desc: "The challenger. A bronze plate over the heart, a soldier's helmet and a shield he can see over. Steps up to somebody, says so out loud, and does not step back.",
      plus: "The only school with a proper breastplate. Grows stronger for every moment spent toe to toe.", minus: "Gives all of it up the moment he gives ground. Nothing for a distant enemy.",
      attr: { str: 4, agi: 0, end: 4, tec: 3, cha: 2 }, weapons: ["gladius", "gladius_long", "pompeii", "veru", "spatha", "ferrum"], off: ["scutulum", "scutulum_eagle", "scutulum_iron", "scutulum_plank"], heads: ["h_prov", "h_galea", "h_pugna", "h_crown", "h_cap"], arms: ["manica", "manica_seg", "a_band", "a_scale", "a_mail", "a_rags"], legs: ["ocrea", "fascia", "l_shin", "l_splint", "l_muscle", "l_rags"],
      passive: { drainRes: 0.12, riposte: 0.15, hp: 0.05, taunt: 0.25 }, range: 0.82, bash: "shield", good: ["secutor", "essedarius"], bad: ["thraex", "dimachaerus"],
      special: { id: "defy", name: "Defiance", desc: "Take their best blow on the shield without moving, throw the arm aside, and answer it twice." },
    },
    eques: {
      name: "Eques", wt: "Medium", icon: "horse",
      desc: "The rider. Comes in at a gallop on a white horse to open the games, and finishes on foot with a sword when the horse has seen enough.",
      plus: "Nobody is faster. A lance with a horse behind it throws people down.", minus: "Wide turns, no stopping, and a horse with opinions. On foot, a fair swordsman and no more.",
      attr: { str: 1, agi: 4, end: 1, tec: 2, cha: 3 }, weapons: ["hasta_eq", "hasta_num", "contus", "machaera", "pertica"], off: ["parma_eq", "parma_gilt", "parma_hide"], heads: ["h_eques", "h_petasos", "h_cavmask", "h_cap"], arms: ["manica", "manica_seg", "a_band", "a_scale", "a_mail", "a_rags"], legs: ["fascia", "l_shin", "l_rags"],
      passive: { speed: 0.04, favor: 0.1, hp: 0.06, dmg: 0.12 }, range: 0.9, bash: "shield", good: ["sagittarius", "scissor"], bad: ["secutor"], mount: 1,
      special: { id: "charge", name: "Opening Charge", desc: "In the saddle: one long gallop straight through them, lance first. On foot: a rush behind the round shield and two cuts." },
    },
    sagittarius: {
      name: "Sagittarius", wt: "Light", icon: "bow",
      desc: "The archer. A short horn bow from the East, a handful of arrows, and no wish at all to be introduced to anybody.",
      plus: "Kills from across the sand. A drawn arrow goes through a guard as if it were not there.", minus: "The arrows run out, and have to be fetched. Up close there is only a knife.",
      attr: { str: 0, agi: 4, end: 0, tec: 6, cha: 0 }, weapons: ["arcus", "arcus_num", "arcus_scyth", "arcus_horn", "arcus_boy"], off: ["quiver", "quiver_barb", "quiver_bodkin", "quiver_blunt", "quiver_reed"], heads: ["h_cone", "h_iron", "h_cone_scale", "h_cap"], arms: ["a_band", "a_scale", "manica", "a_mail", "a_rags"], legs: ["fascia", "l_shin", "l_rags"],
      passive: { speed: 0.05, crit: 0.04, dodgeCost: -0.1 }, range: 0.9, bash: "kick", good: ["dimachaerus", "hoplomachus", "thraex"], bad: ["eques", "essedarius"], bow: 1,
      special: { id: "volley", name: "Three on the String", desc: "Three arrows before the first one lands. The last goes low, and nails a sandal to the ground." },
    },
    laquearius: {
      name: "Laquearius", wt: "Light", icon: "noose",
      desc: "The noose. A rope with a loop at the end, and a short blade for whoever has just arrived at the other end of it.",
      plus: "Catches from further off than any net. A second pull brings them to you, whether they are ready or not.", minus: "A caught enemy can still fight, and the rope can be cut. Hardly any armor.",
      attr: { str: 2, agi: 5, end: 1, tec: 3, cha: 2 }, weapons: ["pugio", "uncus", "flagrum", "pompeii", "falcula"], off: ["laqueus", "laqueus_hide", "laqueus_lead", "laqueus_cart"], heads: ["h_band", "h_brow", "h_half", "h_cap"], arms: ["galerus", "galerus_high", "galerus_low"], legs: ["fascia", "l_shin", "l_rags"],
      passive: { speed: 0.09, dodgeCost: -0.16, stRegen: 0.06, hp: 0.06, dmg: 0.2, armor: 0.03 }, range: 0.85, bash: "noose", good: ["hoplomachus", "provocator"], bad: ["retiarius", "murmillo"],
      special: { id: "haul", name: "The Long Haul", desc: "The loop goes round the ankles. They come across the sand on their back, and you are waiting." },
    },
    essedarius: {
      name: "Essedarius", wt: "Medium", icon: "wheel",
      desc: "The charioteer. Rolls in from the edge of the world with paint on his arms, jumps down at a run, and keeps the driver within call.",
      plus: "Javelins on the way in, a long sword after that, and a chariot that comes back when it is called.", minus: "The long sword needs room. When the javelins are gone, so is the surprise.",
      attr: { str: 4, agi: 2, end: 2, tec: 1, cha: 3 }, weapons: ["gallica", "spatha", "lancea", "gallica_long", "ferrum"], off: ["scutum_gaul", "scutum_wheel", "scutum_board"], heads: ["h_gaul", "h_iron", "h_horned", "h_cap"], arms: ["a_band", "a_scale", "manica", "a_mail", "a_rags"], legs: ["fascia", "l_shin", "l_splint", "l_rags"],
      passive: { speed: 0.05, favor: 0.08, hp: 0.06, dmg: 0.13 }, range: 0.88, bash: "javelin", good: ["sagittarius"], bad: ["laquearius", "provocator"], jav: 1,
      special: { id: "essedum", name: "Call the Chariot", desc: "The driver has been waiting for this. Anybody standing in the way will not be standing, and there are fresh javelins on board." },
    },
    scissor: {
      name: "Scissor", wt: "Heavy", icon: "crescent",
      desc: "The carver. A sword in one hand, and for the other an iron sleeve that ends in a half moon. Nobody shakes that hand.",
      plus: "Drags shields aside and cuts whatever is holding him: nets, ropes and straps.", minus: "The iron arm turns blades, but it hides nothing. A long weapon keeps him waiting.",
      attr: { str: 4, agi: 1, end: 4, tec: 2, cha: 0 }, weapons: ["gladius", "gladius_long", "veru", "xiphos", "ferrum"], off: ["luna", "luna_broad", "luna_hook", "luna_farm"], heads: ["h_sciss", "h_orb", "h_ridge", "h_cap"], arms: ["manica", "manica_seg", "a_band", "a_scale", "a_mail", "a_rags"], legs: ["ocrea", "fascia", "l_shin", "l_splint", "l_muscle", "l_rags"],
      passive: { netRes: 0.42, armor: 0.04, hp: 0.04 }, range: 0.8, bash: "snag", good: ["retiarius", "murmillo"], bad: ["dimachaerus", "thraex"],
      special: { id: "shears", name: "The Shears", desc: "Hook the guard down, step in, and close both edges at once." },
    },
  });
  GL.CLASS_IDS = Object.keys(C);
  /* what each manner of house likes to keep */
  GL.SCHOOL_FAV = { nets: ["retiarius", "retiarius", "laquearius"], heavy: ["murmillo", "murmillo", "provocator"], spears: ["hoplomachus", "hoplomachus", "eques"], show: ["dimachaerus", "essedarius"], beasts: ["hoplomachus", "sagittarius"], brutal: ["secutor", "scissor"] };

  add("weapon", {
    /* one for each of the older schools, and what the new ones bring */
    dolabra: { name: "Dolabra", dmg: 14, spd: 0.93, reach: 82, st: 10.8, wt: 4.4, mv: "axe", crush: 0.34, pierce: 0.14, mods: { poise: 0.1 }, price: 340, lvl: 4, desc: "The army's pickaxe: an edge on one side, a beak on the other. It has opened more gates than any key, and hooks a shield by the rim." },
    veru: { name: "Veru", dmg: 9.8, spd: 1.12, reach: 91, st: 8.9, wt: 2.6, mv: "point", pierce: 0.42, mods: { crit: 0.04 }, price: 420, lvl: 5, desc: "A spit with a hilt. It has no edge worth the name and cannot cut bread, but it finds the hole in anybody's armor." },
    fuscinula: { name: "Fuscinula", dmg: 11.4, spd: 1.05, reach: 108, st: 9.4, wt: 3, mv: "fork", min: 34, mods: { parryWin: 0.15 }, price: 320, lvl: 4, desc: "A trident cut down to an arm's length. It loses the distance, and gains something else: a blade caught in the tines stays caught." },
    flagellum: { name: "Threshing Flail", dmg: 13.8, spd: 0.93, reach: 104, st: 10.6, wt: 4.6, mv: "flail", hook: 0.62, crush: 0.2, mods: { poise: 0.08 }, price: 420, lvl: 5, desc: "Two sticks and a strap. The first stick stops at the shield, and the second one goes over it and says hello." },
    messor: { name: "Reaping Hook", dmg: 9.4, spd: 1.12, reach: 70, st: 8.2, wt: 2.2, mv: "sickle", hook: 0.44, mods: { bleed: 0.14 }, price: 320, lvl: 4, desc: "Short, round and very sharp on the inside. Works on barley, and on hamstrings." },
    /* the rider. side: what is drawn once the horse has gone home */
    hasta_eq: { name: "Rider's Hasta", dmg: 13.2, spd: 1, reach: 134, st: 9.8, wt: 3.4, mv: "lance", side: "gladius", pierce: 0.15, price: 180, desc: "A light spear for use from the saddle. There is a gladius on the belt for afterwards." },
    hasta_num: { name: "Numidian Lance", dmg: 11.2, spd: 1.16, reach: 124, st: 8.4, wt: 2.4, mv: "lanceq", side: "pompeii", mods: { speed: 0.03 }, price: 300, lvl: 4, desc: "Thin, quick, and ridden without a bridle at home. The sword that goes with it is as light as the rest." },
    contus: { name: "Contus", dmg: 16.6, spd: 0.86, reach: 158, st: 12.4, wt: 5.8, mv: "lanceh", side: "spatha", pierce: 0.25, mods: { poise: 0.2 }, price: 560, lvl: 8, desc: "The two-handed lance of the Sarmatians. It takes a long run and a brave horse, and then it takes whatever is in the way." },
    pertica: { name: "Drover's Pole", dmg: 11.6, spd: 0.97, reach: 126, st: 9.8, wt: 3.4, mv: "lance", side: "ferrum", poor: 1, price: 40, desc: "It has only ever been used on oxen. The point was filed on yesterday." },
    /* bows. draw: how long, and what it does, is in combat/six.js under the same names */
    arcus: { name: "Syrian Bow", dmg: 11.4, spd: 1, reach: 420, st: 7.4, wt: 1.6, mv: "bow", side: "pugio", price: 200, desc: "Horn on the inside, sinew on the outside, wood somewhere in between. Bends the wrong way until it is strung." },
    arcus_num: { name: "Numidian Bow", dmg: 8.2, spd: 1.12, reach: 360, st: 5.6, wt: 1.1, mv: "bowq", side: "pugio", price: 260, lvl: 3, desc: "Short and quick. The second arrow leaves before the first has been noticed." },
    arcus_scyth: { name: "Scythian Bow", dmg: 12.4, spd: 1.04, reach: 440, st: 7.8, wt: 1.6, mv: "bowm", side: "falcula", mods: { crit: 0.05 }, price: 440, lvl: 6, desc: "Shaped like a pair of lips. The people who invented it shoot it backwards, from a horse, in the dark." },
    arcus_horn: { name: "Great Horn Bow", dmg: 17.4, spd: 0.86, reach: 520, st: 10.6, wt: 2.4, mv: "bowh", side: "ferrum", pierce: 0.2, mods: { poise: 0.2 }, price: 580, lvl: 8, desc: "Two ibexes went into it. Few can string it, and nobody stays on their feet in front of it." },
    arcus_boy: { name: "Boy's Bow", dmg: 9.6, spd: 0.98, reach: 340, st: 7.2, wt: 1, mv: "bow", side: "ferrum", poor: 1, price: 35, desc: "A stick and a string. It was good enough for the pigeons." },
    /* rope work */
    uncus: { name: "Uncus", dmg: 10.6, spd: 1, reach: 98, st: 9.4, wt: 3, mv: "gaff", hook: 0.3, mods: { bleed: 0.1 }, price: 280, lvl: 3, desc: "The hook the arena uses to drag the dead out through the gate. Somebody thought: why wait?" },
    flagrum: { name: "Flagrum", dmg: 7.6, spd: 1.08, reach: 148, st: 7.6, wt: 1.6, mv: "lash", hook: 0.4, mods: { bleed: 0.2, favor: 0.05 }, price: 360, lvl: 5, desc: "Plaited hide with bone knots. It hurts more than it harms, reaches further than it should, and takes the feet away from people who are not looking." },
    /* the long swords of the north */
    gallica: { name: "Gallic Sword", dmg: 14, spd: 0.98, reach: 98, st: 10.2, wt: 4.6, mv: "long", price: 200, desc: "Long, broad and nearly without a point, because pointing was never the idea." },
    gallica_long: { name: "Chieftain's Sword", dmg: 17.4, spd: 0.84, reach: 110, st: 12.6, wt: 6, mv: "great", mods: { poise: 0.16 }, price: 620, lvl: 9, desc: "Enamel on the hilt, somebody's grandfather in the name, and enough weight at the end that it finishes every argument it starts." },
  });
  B.gallica.desc = "Long, broad and nearly without a point. Its owners never saw the need for one.";
  add("off", {
    scutulum: { name: "Challenger's Shield", block: 0.78, stab: 0.7, wt: 5.6, shape: "scutulum", price: 150, desc: "As tall as from the chin to the knee, and curved round the body. You can look over it, and they can see you do it." },
    scutulum_eagle: { name: "Eagle Shield", block: 0.8, stab: 0.66, wt: 5.6, shape: "scutulum", mods: { favor: 0.06, taunt: 0.2 }, price: 380, lvl: 5, desc: "A gilded eagle with its wings to the corners. It says who is calling." },
    scutulum_iron: { name: "Barred Shield", block: 0.86, stab: 0.6, wt: 8, shape: "scutulum", mods: { bash: 0.14 }, price: 520, lvl: 8, desc: "Two iron bars across the face. When it moves forward, so does everything in front of it." },
    scutulum_plank: { name: "Crate-Lid Shield", block: 0.7, stab: 0.76, wt: 5, shape: "scutulum", poor: 1, price: 40, desc: "It still says OLIVES on the inside." },
    parma_eq: { name: "Parma Equestris", block: 0.64, stab: 0.92, wt: 3, shape: "parma", mods: { parryWin: 0.12 }, price: 130, desc: "The round shield of the Roman horse, flat and light. Three layers of hide with a boss like a loaf." },
    parma_gilt: { name: "Gilded Parma", block: 0.68, stab: 0.88, wt: 3.4, shape: "parma", mods: { parryWin: 0.12, favor: 0.08 }, price: 420, lvl: 7, desc: "Made for parades. It has turned out, to general surprise, that it also works." },
    parma_hide: { name: "Oxhide Round", block: 0.56, stab: 1, wt: 2.6, shape: "parma", poor: 1, price: 35, desc: "One ox, dried in the wrong shape and cut into nearly the right one." },
    quiver: { name: "Quiver", block: 0.3, stab: 1.3, wt: 1.4, shape: "quiver", ammo: 8, price: 90, desc: "Eight arrows, goose feathers, three-bladed heads." },
    quiver_barb: { name: "Barbed Arrows", block: 0.3, stab: 1.3, wt: 1.4, shape: "quiver", ammo: 7, mods: { bleed: 0.24 }, price: 260, lvl: 4, desc: "They go in as easily as the others. Ask a surgeon about the rest." },
    quiver_bodkin: { name: "Needle Arrows", block: 0.3, stab: 1.3, wt: 1.6, shape: "quiver", ammo: 7, mods: { pierce: 0.24 }, price: 360, lvl: 6, desc: "Four-sided spikes that slip between two rings of mail and ask what is behind them." },
    quiver_blunt: { name: "Hammerheads", block: 0.3, stab: 1.3, wt: 1.9, shape: "quiver", ammo: 6, mods: { poise: 0.6, dmg: -0.08 }, price: 300, lvl: 5, desc: "Iron knobs for knocking birds out of trees without spoiling them. They work on people the same way." },
    quiver_reed: { name: "Reed Arrows", block: 0.3, stab: 1.3, wt: 0.8, shape: "quiver", ammo: 6, poor: 1, price: 25, desc: "Six, if you count the bent one." },
    laqueus: { name: "Laqueus", block: 0.3, stab: 1.3, wt: 1.4, shape: "noose", noose: 3.8, rng: 330, netCd: 6.4, price: 90, desc: "Twenty feet of hemp with a running loop. Patience goes on one end, and somebody else on the other." },
    laqueus_hide: { name: "Rawhide Loop", block: 0.3, stab: 1.3, wt: 1.2, shape: "noose", noose: 3.4, rng: 410, netCd: 5.6, price: 260, lvl: 4, desc: "Plaited wet, stretched dry, greased every night. It flies straight and a long way." },
    laqueus_lead: { name: "Leaded Loop", block: 0.3, stab: 1.3, wt: 2.6, shape: "noose", noose: 5, rng: 300, netCd: 7.6, mods: { netT: 0.1 }, price: 360, lvl: 6, desc: "Lead beads along the loop. It does not fly far, but it closes, and it stays closed." },
    laqueus_cart: { name: "Cart Rope", block: 0.3, stab: 1.3, wt: 2, shape: "noose", noose: 3, rng: 280, netCd: 6.8, poor: 1, price: 20, desc: "The cart is waiting outside for its rope." },
    scutum_gaul: { name: "Gallic Shield", block: 0.74, stab: 0.74, wt: 5, shape: "gaul", jav: 3, price: 140, desc: "A long oval with a wooden spine. There is room behind it for three javelins and a second thought." },
    scutum_wheel: { name: "Wheel Shield", block: 0.78, stab: 0.7, wt: 6, shape: "gaul", jav: 4, mods: { favor: 0.06 }, price: 480, lvl: 7, desc: "Red bronze on the face, curling like smoke, with a wheel in the middle for the god who drives the sky." },
    scutum_board: { name: "Barn-Door Oval", block: 0.66, stab: 0.8, wt: 4.6, shape: "gaul", jav: 2, poor: 1, price: 40, desc: "The barn is colder now." },
    luna: { name: "Crescent Arm", block: 0.6, stab: 0.86, wt: 4, shape: "gaunt", shear: 1, price: 170, desc: "An iron tube up to the elbow with a half moon at the end of it. The grip is a bar inside. You steer it with your shoulder." },
    luna_broad: { name: "Broad Crescent", block: 0.62, stab: 0.84, wt: 5.4, shape: "gaunt", shear: 1, mods: { dmg: 0.08, stCost: 0.04 }, price: 420, lvl: 6, desc: "A leatherworker's knife for somebody who works in very large leather." },
    luna_hook: { name: "Talon Arm", block: 0.58, stab: 0.88, wt: 4.2, shape: "gaunt", shear: 1, mods: { bash: 0.3 }, price: 480, lvl: 8, desc: "One horn of the moon is longer than the other, and turned inward. What it takes hold of, it keeps." },
    luna_farm: { name: "Strapped Sickle", block: 0.52, stab: 0.94, wt: 3, shape: "gaunt", shear: 1, poor: 1, price: 40, desc: "A bucket without a bottom, two belts and a sickle. It is the thought that counts." },
    off_messor: { name: "Second Hook", block: 0.42, stab: 1.12, wt: 2.2, shape: "blade", twin: "messor", mods: { bleed: 0.12, dmg: 0.05 }, price: 320, lvl: 4, desc: "One to hold the barley, one to cut it." },
  });
  add("head", {
    h_prov: { name: "Provocator's Helm", prot: 0.54, wt: 3.8, shape: "prov", price: 190, desc: "A legionary's helmet with a visor hung in front of it, no crest, and one feather at each temple." },
    h_galea: { name: "Soldier's Galea", prot: 0.4, wt: 2.8, shape: "legion", price: 90, desc: "Lost by the Third Gallica, found by the school. The name inside has been scratched out." },
    h_crown: { name: "Helm of the First Challenge", prot: 0.62, wt: 4.6, shape: "prov2", mods: { favor: 0.1, taunt: 0.2 }, price: 640, lvl: 9, desc: "Silver over bronze, an eagle over the brow, and round grilles that make you look as though you had been expecting them." },
    h_eques: { name: "Rider's Helm", prot: 0.48, wt: 3.2, shape: "eques", price: 180, desc: "A round brim, a visor, two feathers, and no crest. It has to stay on at a gallop." },
    h_petasos: { name: "Traveler's Hat", prot: 0.22, wt: 1, shape: "petas", mods: { stRegen: 0.05 }, price: 60, desc: "Felt with a bronze skull under it. Mercury has the same one, with wings." },
    h_cavmask: { name: "Silver Face", prot: 0.58, wt: 4.2, shape: "cavmask", mods: { favor: 0.14, stRegen: -0.02 }, price: 680, lvl: 9, desc: "The parade mask of the cavalry: a young man in silver who never blinks. Horses do not like it either." },
    h_cone: { name: "Syrian Cone", prot: 0.4, wt: 2.2, shape: "cone", mods: { stRegen: 0.03 }, price: 170, desc: "A tall pointed helmet from the desert forts. The face stays free, since you cannot aim through a grille." },
    h_cone_scale: { name: "Scaled Cone", prot: 0.5, wt: 3.2, shape: "cone2", mods: { crit: 0.02, favor: 0.05 }, price: 600, lvl: 8, desc: "Bronze scales over the bowl and down the neck, as the temple archers of Palmyra wear them." },
    h_half: { name: "Half Visor", prot: 0.32, wt: 1.6, shape: "half", mods: { stRegen: 0.03, favor: 0.04 }, price: 380, lvl: 5, desc: "A bronze lattice over the eyes, tied behind. The mouth stays free, for talking to the end of the rope." },
    h_gaul: { name: "Gallic Helm", prot: 0.42, wt: 2.6, shape: "celt", mods: { stRegen: 0.02 }, price: 170, desc: "Beaten iron with a knob on top and wide cheek plates. The Romans liked it so much that they kept it." },
    h_horned: { name: "Horned Helm", prot: 0.52, wt: 3.6, shape: "horned", mods: { favor: 0.12 }, price: 620, lvl: 8, desc: "Two short bronze horns from the Thames. Whoever threw it into the river did so for a god, and the god has not complained yet." },
    h_sciss: { name: "Carver's Helm", prot: 0.58, wt: 4.4, shape: "sciss", price: 190, desc: "Smooth and round, and pierced all over with holes like a colander. Nothing to catch hold of, which matters when you catch hold of people for a living." },
  });
  add("body", {
    b_moon: { name: "Crescent Plate", prot: 0.3, wt: 3.4, shape: "moon", mods: { favor: 0.05 }, price: 520, lvl: 7, desc: "A half moon of bronze from shoulder to shoulder, with a face on it that is angrier than yours." },
    b_petal: { name: "Rider's Scales", prot: 0.24, wt: 3, shape: "scale", mods: { speed: 0.02 }, price: 300, lvl: 4, desc: "Small thin scales on linen, cut short so that you can sit down in them." },
  });

  /* two hands of the older schools get their new tools; what was one weapon under many names now fights in its own way */
  const put = (c, k, l) => l.forEach((x) => { const L = C[c][k], n = L.findIndex((q) => B[q].poor); if (!L.includes(x)) n < 0 ? L.push(x) : L.splice(n, 0, x); });
  put("murmillo", "weapons", ["dolabra"]); put("secutor", "weapons", ["veru"]); put("retiarius", "weapons", ["fuscinula"]); put("crupellarius", "weapons", ["flagellum", "dolabra"]); put("dimachaerus", "weapons", ["messor"]); put("dimachaerus", "off", ["off_messor"]); put("thraex", "weapons", ["messor"]); put("hoplomachus", "weapons", ["pompeii"]);
  const MV = { gladius_long: "broad", pompeii: "fence", xiphos: "leaf", falcata: "cleave", machaera: "rider", falx: "reap", rhomphaia: "reap", sica_long: "sickle", trident_war: "boar", bidens: "fork", harpago: "harpoon", lancea: "peck", venabulum: "boar", securis: "axe", malleus: "sledge" };
  for (const k in MV) B[k].mv = MV[k];
  /* which ways of moving are done with a long shaft in the hand */
  GL.POLE = { pole: 1, boar: 1, fork: 1, harpoon: 1, peck: 1, lance: 1, lanceq: 1, lanceh: 1, gaff: 1 }; GL.CLUB = { maul: 1, axe: 1, sledge: 1, flail: 1 }; GL.BOW = { bow: 1, bowq: 1, bowh: 1, bowm: 1 };
  /* the large families, for everything that only needs to know what sort of thing it is */
  const FAM = { lash: "whip", sickle: "sica", sica: "sica", dagger: "dagger", beast: "beast", fist: "fist" }; GL.FAM = (mv) => (GL.POLE[mv] ? "pole" : GL.CLUB[mv] ? "maul" : GL.BOW[mv] ? "bow" : FAM[mv] || "sword");

  const NEW = (GL.SIX = ["provocator", "eques", "sagittarius", "laquearius", "essedarius", "scissor"]), HEAVY = ["provocator", "scissor"], LIGHT = ["sagittarius", "laquearius"];
  for (const c of NEW) {
    const k = C[c], he = HEAVY.includes(c), li = LIGHT.includes(c);
    k.bodies = { provocator: ["b_plate", "b_moon", "b_muscle", "b_scale", "b_leather", "b_strap", "b_padded", "b_tunic"], eques: ["b_strap", "b_petal", "b_padded", "b_leather", "b_scale", "b_muscle", "b_tunic"], sagittarius: ["b_padded", "b_petal", "b_leather", "b_strap", "b_harness", "b_tunic"], laquearius: ["b_strap", "b_harness", "b_padded", "b_leather", "b_disc", "b_tunic"], essedarius: ["b_strap", "b_harness", "b_padded", "b_leather", "b_mail", "b_disc", "b_tunic"], scissor: ["b_mail", "b_scale", "b_seg", "b_leather", "b_strap", "b_padded", "b_tunic"] }[c];
    k.belts = ["c_strap", "c_wide", "c_stud", "c_disc", "c_rope"]; k.hands = ["m_tape", "m_glove", ...(he ? ["m_iron"] : [])]; k.feet = ["f_sandal", "f_caliga", "f_boot", ...(he ? ["f_iron"] : []), "f_wrap"];
    k.start = { weapon: k.weapons[k.weapons.length - 1], off: k.off[k.off.length - 1], head: null, arm: c === "laquearius" ? "galerus_low" : "a_rags", legs: "l_rags", body: "b_tunic", belt: "c_rope", hands: null, feet: "f_wrap" }; void li;
  }
  const full = GL.fullKit, FINE = { provocator: "b_moon", eques: "b_petal", sagittarius: "b_petal", laquearius: "b_harness", essedarius: "b_disc", scissor: "b_mail" };
  GL.fullKit = (cls, q, fine) => { const g = full(cls, q, fine); if (FINE[cls]) g.body = { base: fine ? FINE[cls] : { provocator: "b_plate", scissor: "b_mail", sagittarius: "b_padded" }[cls] || "b_strap", q }; return g; };

  const N = (id, name, max, mods, need, desc) => ({ id, name, max, mods, need, desc }), M = (a, b, c) => [N("m1", a[0], 2, a[1], 0, a[2]), N("m2", b[0], 2, b[1], 2, b[2]), N("m3", c[0], 1, c[1], 4, c[2])];
  Object.assign(GL.MASTERY, {
    provocator: M(["Square Shoulders", { drainRes: 0.08, poiseRes: 0.06 }, "The shield stops moving when it is hit."], ["Loud Voice", { taunt: 0.25, furor: 0.06 }, "Your challenges arrive."], ["Not One Step", { dmg: 0.08, riposte: 0.2 }, "You have forgotten how to walk backwards."]),
    eques: M(["Good Seat", { hp: 0.04, speed: 0.02 }, "The horse trusts you, and stays longer."], ["Couched Arm", { poise: 0.1, pierce: 0.06 }, "The weight of the horse goes into the point."], ["Flying Dismount", { light: 0.08, dodgeCost: -0.12 }, "You arrive on the ground already fighting."]),
    sagittarius: M(["Steady Hand", { crit: 0.04 }, "You breathe out, and then you let go."], ["Thumb Ring", { aspd: 0.05 }, "Horn on the thumb, as they do in the East. The string slips off by itself."], ["Eye of Apollo", { pierce: 0.14, critDmg: 0.25 }, "You no longer aim. You decide."]),
    laquearius: M(["Running Knot", { netT: 0.12 }, "It closes faster than it opens."], ["Strong Back", { bash: 0.2, poise: 0.06 }, "When you pull, they come."], ["End of the Rope", { spDmg: 0.2, dmg: 0.07 }, "Whatever arrives there does not leave."]),
    essedarius: M(["Running Board", { speed: 0.03, stRegen: 0.04 }, "You learned to stand on something that moves."], ["Long Throw", { crit: 0.04, pierce: 0.05 }, "The javelin is there before the shield."], ["Blood of the Wheel", { spCost: -0.18, spDmg: 0.2 }, "The driver starts before you call."]),
    scissor: M(["Iron Sleeve", { drainRes: 0.1, armor: 0.02 }, "You learn which part of it to hold in front of the blade."], ["Open Wide", { bash: 0.2, bleed: 0.06 }, "Shields come down, and stay down."], ["Both Edges", { dmg: 0.07, spDmg: 0.15 }, "Left and right close at the same moment."]),
  });
  const FOR = { rush: ["eques", "scissor"], wall: ["provocator"], counter: ["provocator"], skirmish: ["eques", "sagittarius", "laquearius", "essedarius"], bully: ["scissor", "provocator"], trick: ["laquearius", "sagittarius"], show: ["essedarius", "eques"] }; for (const k in FOR) GL.PLANS[k].for.push(...FOR[k]);

  /* ---- for the wall of schools: how hard each is to learn, and where the knowledge comes from. sure: 3 many good sources, 2 attested but thin, 1 one line or one picture ---- */
  GL.LORE = {
    murmillo: { hard: 1, sure: 3, how: "Block, wait, and hit once.", fact: "One of the best known of all: tall shield, short sword, crested helmet with a wide brim, on hundreds of lamps, reliefs and helmets from Pompeii.", guess: "Only the moves." },
    thraex: { hard: 2, sure: 3, how: "Step to the side, cut round the shield.", fact: "Curved sica, small square shield, two high greaves and a griffin on the crest. The murmillo was the usual opponent.", guess: "Hill-country blades like the rhomphaia, which Thracians carried to war but no relief shows in the arena." },
    retiarius: { hard: 2, sure: 3, how: "Net, stab, leave.", fact: "Net, trident, dagger and a tall shoulder guard, no helmet. Fought the secutor above all others.", guess: "The fork cut short for close work." },
    secutor: { hard: 1, sure: 3, how: "Walk them down.", fact: "The pursuer, equipped to chase the net fighter: smooth helm, two small eyeholes, tall shield.", guess: "Only the moves." },
    hoplomachus: { hard: 2, sure: 3, how: "Keep them on the point.", fact: "Thrusting spear, small round bronze shield, feathers on the helmet, armed after the Greek heavy infantry.", guess: "The boar spear, which belongs to the hunters of the morning show." },
    dimachaerus: { hard: 3, sure: 2, how: "Keep hitting. Do not miss.", fact: "Named in a few inscriptions, and in a book on dreams. The name says it: the one with two knives.", guess: "What else was worn. Nobody drew a picture and wrote the name under it." },
    crupellarius: { hard: 1, sure: 1, how: "Let them come, then swing.", fact: "Tacitus describes Gauls in iron from head to foot, who could not be cut and had to be knocked down with axes. A bronze figure from Versigny may show one.", guess: "The club and the flail. We do not know what they fought with." },
    provocator: { hard: 1, sure: 3, how: "Step up, and stay there.", fact: "The challenger is on reliefs from the Republic onward: breastplate, visored helmet without a crest, tall curved shield, short sword, one greave. They fought one another.", guess: "Meeting other schools as a rule, and growing stronger by standing still." },
    eques: { hard: 3, sure: 3, how: "Ride past, strike, ride on. Then get down.", fact: "The riders opened the day, on white horses, with spear and round shield. Isidore says so, and the reliefs show how it ended: on foot, with swords.", guess: "How long the horse stayed. Here it leaves of its own accord, and no horse is ever hurt." },
    sagittarius: { hard: 3, sure: 2, how: "Stay away. Count your arrows.", fact: "A relief in Florence shows two archers in the arena with short double-curved bows and spare arrows in the hand. Syrian archers also shot at beasts.", guess: "The helmet and the mail, borrowed from the eastern archers of the army, and meeting anybody who is not another archer." },
    laquearius: { hard: 3, sure: 1, how: "Catch, pull, cut.", fact: "One writer, Isidore of Seville, says that they threw a noose over running opponents and brought them down with it. He wrote two hundred years after the last of them.", guess: "Nearly everything else: the blade, the armor and the second pull." },
    essedarius: { hard: 2, sure: 2, how: "Throw, jump, swing wide.", fact: "The chariot fighter is on many gravestones and in Petronius, where one fights to the music of a water organ. Named after the war chariot of the Britons.", guess: "What it looked like. No picture is certain, so the sword, the shield and the driver are taken from the peoples who used the chariot." },
    scissor: { hard: 2, sure: 1, how: "Pull the shield down, then cut.", fact: "The name stands on one stone, a list of a gladiator school in Venusia. Several reliefs show a fighter with an iron tube over the arm that ends in a crescent blade.", guess: "That the name and the picture belong together. It is a modern idea, a good one, and not proven." },
  };
  /* for work at arm's length (the post, a friendly bout in the yard) the bow and the lance stay on their pegs, and the blade from the belt comes out */
  GL.atHand = (f) => { const w = f && f.gear && f.gear.weapon, side = w && B[w.base] && B[w.base].side; return side ? { ...f, gear: { ...f.gear, weapon: { base: side, q: w.q }, off: f.gear.off && B[f.gear.off.base].shape === "quiver" ? null : f.gear.off } } : f; };
  /* what somebody has to be told once, on the first day in new arms: [with keys, with fingers] */
  GL.FIRST = {
    provocator: ["Stay close. Every exchange up close makes you stronger, and stepping back loses it"], eques: ["You are mounted. Ride past them and strike. <b>U</b> takes you down swinging", "You are mounted. Ride past them and strike. The Dismount button takes you down swinging"],
    sagittarius: ["<b>J</b> shoots, <b>K</b> draws a heavy arrow. Up close the knife comes out. Walk over arrows in the sand to pick them up", "Strike shoots, Heavy draws a strong arrow. Up close the knife comes out. Walk over arrows in the sand to pick them up"],
    laquearius: ["<b>U</b> throws the noose. When it holds, press it again to pull them off their feet", "The button above Heavy throws the noose. When it holds, tap it again to pull them off their feet"], essedarius: ["<b>U</b> throws a javelin, and you have two. Your special calls the chariot", "The button above Heavy throws a javelin, and you have two. Your special calls the chariot"],
    scissor: ["<b>U</b> hooks the shield down. Strike before they get it up again", "The button above Heavy hooks the shield down. Strike before they get it up again"],
  };
  /* one line on how it handles, for whoever has to choose */
  GL.HANDLE = {
    sword: "Short, quick, forgiving", broad: "Cuts as well as it stabs", long: "Long cuts, slow to stop", sica: "Reaches round a shield", sickle: "Hooks, and pulls the shield along", pole: "Keeps them at a distance", boar: "Slow, heavy, stops a charge", dagger: "Three stabs in one breath", maul: "Breaks guards and balance", fence: "Quick points, a sharp answer",
    leaf: "One cut and one deep thrust", cleave: "Chops through armor", rider: "Long draw cuts on the move", reap: "Sweeps wide, over the shield", fork: "Catches a blade and turns it", harpoon: "Goes in, and drags them closer", peck: "Light and very fast at the tip", axe: "Tires the arm behind the shield", sledge: "One blow, and all your patience",
    point: "Finds the gaps in armor", flail: "Goes over the edge of a guard", lance: "One thrust in passing, best at a gallop", lanceq: "Overhand, two quick stabs in passing", lanceh: "Aim early, and it goes through a guard", bow: "A fair pull, a fair range", bowq: "Two quick arrows, little weight", bowh: "Slow to draw, hard to forget", bowm: "Shoots while you walk", gaff: "Pulls feet and shields away", lash: "Cracks from far off, hurts skin more than iron", great: "Huge arcs that need room",
  };
  GL.SURE = ["", "One source", "Thin sources", "Well known"]; GL.HARD = ["", "Easy to learn", "Takes practice", "Hard to master"];
})(globalThis.GL);
