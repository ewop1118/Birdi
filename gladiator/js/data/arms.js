/* Gladiator · data/arms.js: the rest of the armory. What a slave is handed on the first day, what a champion has made to measure, and everything between.
   A dearer piece is a different piece, not simply a better one: weight, reach, speed and breath are all paid for. "poor" marks what only beginners carry. */
(function (GL) {
  "use strict";
  const B = GL.BASES, C = GL.CLASSES, add = (slot, o) => { for (const k in o) B[k] = { slot, ...o[k] }; };
  add("weapon", {
    ferrum: { name: "Old Iron", dmg: 9.1, spd: 1.03, reach: 77, st: 9.4, wt: 3, mv: "sword", poor: 1, price: 40, desc: "A sword once. Notched, bent at the point, the grip wound with rag. It has outlived four owners." },
    pompeii: { name: "Pompeii Gladius", dmg: 10.1, spd: 1.17, reach: 78, st: 8.6, wt: 2.6, mv: "sword", mods: { crit: 0.03 }, price: 300, lvl: 3, desc: "Straight edges, a short point, an ivory hilt. Light in the hand, and there again before you look." },
    xiphos: { name: "Xiphos", dmg: 11.7, spd: 1.06, reach: 82, st: 9.4, wt: 3, mv: "sword", mods: { bleed: 0.08 }, price: 360, lvl: 5, desc: "The leaf-shaped sword of the Greeks. The weight sits in the last third, where it is wanted." },
    falcata: { name: "Falcata", dmg: 14.4, spd: 0.97, reach: 82, st: 10.9, wt: 4.2, mv: "sword", crush: 0.15, mods: { poise: 0.1 }, price: 480, lvl: 6, desc: "An Iberian cleaver, bent forward like a hawk's beak. It chops as an axe does, and is as slow to come back." },
    machaera: { name: "Machaera", dmg: 13, spd: 0.94, reach: 93, st: 11, wt: 4.4, mv: "sword", mods: { bleed: 0.1 }, price: 450, lvl: 7, desc: "One edge, a broad belly and a long arm. Made to be used from a horse, on people running away." },
    falcula: { name: "Vine Hook", dmg: 9.2, spd: 1.12, reach: 72, st: 8.4, wt: 2.4, mv: "sica", hook: 0.36, poor: 1, price: 40, desc: "It cut grapes last autumn. The curve is right, and the rest you will have to bring yourself." },
    sica_lata: { name: "Broad Sica", dmg: 12.4, spd: 0.99, reach: 79, st: 10, wt: 3.8, mv: "sica", hook: 0.34, mods: { bleed: 0.12, poise: 0.08 }, price: 280, lvl: 4, desc: "Wide in the belly and heavy at the bend. It hooks a little less, and opens a little more." },
    falx: { name: "Falx", dmg: 14, spd: 0.86, reach: 97, st: 12.2, wt: 5, mv: "sica", hook: 0.46, crush: 0.12, mods: { bleed: 0.1 }, price: 520, lvl: 8, desc: "The Dacian scythe, sharp on the inside. Legions riveted bars across their helmets because of it." },
    rhomphaia: { name: "Rhomphaia", dmg: 13.6, spd: 1.02, reach: 107, st: 10.6, wt: 4.6, mv: "long", hook: 0.24, mods: { bleed: 0.1 }, price: 560, lvl: 10, desc: "A long, barely bent blade on a long grip. Thracian hillmen reach a rider's knee with it." },
    furca: { name: "Hay Fork", dmg: 12, spd: 0.93, reach: 130, st: 10.8, wt: 3.6, mv: "pole", min: 58, poor: 1, price: 40, desc: "One ash branch that grew into three, points hardened in the fire. Whoever fights with it was a farmer until recently." },
    bidens: { name: "Bidens", dmg: 12.2, spd: 1, reach: 133, st: 10.2, wt: 3.4, mv: "pole", min: 56, pierce: 0.16, price: 260, lvl: 3, desc: "Two points instead of three. Less to catch a blade with, and more behind each." },
    harpago: { name: "Harpoon", dmg: 13.8, spd: 0.9, reach: 127, st: 11, wt: 4, mv: "pole", min: 54, mods: { bleed: 0.17 }, price: 340, lvl: 5, desc: "One point and one barb, for tunny. It goes in easily. That is not the part people complain about." },
    trident_long: { name: "Neptune's Reach", dmg: 13.2, spd: 0.97, reach: 155, st: 11.2, wt: 5, mv: "pole", min: 66, price: 580, lvl: 9, desc: "Slim tines on a shaft a hand longer than any other. Nobody gets near you, until they do." },
    sudis: { name: "Fire-Hardened Stake", dmg: 11.5, spd: 1, reach: 121, st: 9.8, wt: 3, mv: "pole", min: 50, pierce: 0.1, poor: 1, price: 35, desc: "A palisade stake with a black point. The army makes thousands of these, and expects nothing of them." },
    lancea: { name: "Lancea", dmg: 11.4, spd: 1.13, reach: 118, st: 8.8, wt: 2.6, mv: "pole", min: 46, pierce: 0.16, price: 260, lvl: 3, desc: "A slim horseman's spear with a throwing strap. It pecks, and pecks, and pecks." },
    venabulum: { name: "Venabulum", dmg: 16.6, spd: 0.93, reach: 130, st: 12, wt: 5.4, mv: "pole", min: 56, pierce: 0.2, mods: { poise: 0.2 }, price: 540, lvl: 8, desc: "A boar spear: a blade like a paddle, and two wings to stop the boar from climbing up to you." },
    fustis: { name: "Cudgel", dmg: 12.8, spd: 1, reach: 90, st: 9.4, wt: 3.8, mv: "maul", crush: 0.22, pierce: 0.12, poor: 1, price: 35, desc: "A root, more or less. The knots are where they grew." },
    securis: { name: "Securis", dmg: 14.8, spd: 0.94, reach: 90, st: 10.4, wt: 4.4, mv: "maul", crush: 0.3, pierce: 0.15, mods: { bleed: 0.14 }, price: 300, lvl: 3, desc: "A woodcutter's axe that has changed its trade. Shields split along the grain." },
    clavata: { name: "Morning Club", dmg: 15.4, spd: 0.95, reach: 94, st: 10.2, wt: 4.8, mv: "maul", crush: 0.32, pierce: 0.28, mods: { bleed: 0.08 }, price: 360, lvl: 5, desc: "An iron ball with opinions in all directions." },
    malleus: { name: "Malleus", dmg: 18.4, spd: 0.8, reach: 96, st: 12.6, wt: 6.4, mv: "maul", crush: 0.5, pierce: 0.34, mods: { poise: 0.28 }, price: 560, lvl: 8, desc: "A sledge from the quarries at Luna. Slow to start, and then nobody can stop it, its owner included." },
  });
  add("off", {
    scutum_plank: { name: "Plank Scutum", block: 0.78, stab: 0.68, wt: 7, shape: "scutum", poor: 1, price: 45, desc: "Five boards, two battens and a goat. The patch near the top covers a hole about the size of a spear." },
    scutum_oval: { name: "Oval Scutum", block: 0.81, stab: 0.57, wt: 6, shape: "scutum", mods: { stCost: -0.02 }, price: 300, lvl: 4, desc: "The old pattern with its corners taken off. Lighter on the arm, thinner at the edges." },
    scutum_iron: { name: "Ironbound Scutum", block: 0.92, stab: 0.52, wt: 11, shape: "scutum", mods: { bash: 0.15 }, price: 520, lvl: 8, desc: "Iron at the rim and iron across the face. Nothing goes through it, and nothing goes quickly behind it." },
    parmula_wood: { name: "Board Parmula", block: 0.58, stab: 1, wt: 2.6, shape: "parmula", mods: { parryWin: 0.1 }, poor: 1, price: 35, desc: "Half a door. The hinges have been taken off." },
    parmula_bronze: { name: "Bronze Parmula", block: 0.72, stab: 0.88, wt: 4.2, shape: "parmula", mods: { parryWin: 0.16 }, price: 420, lvl: 6, desc: "Beaten from one sheet. Heavier to throw at a blade, kinder to the arm when one arrives." },
    clipeus_wood: { name: "Wooden Clipeus", block: 0.62, stab: 0.92, wt: 3.4, shape: "clipeus", mods: { bash: 0.08 }, poor: 1, price: 40, desc: "Poplar boards with a hide rim. It hums when it is hit." },
    aspis: { name: "Aspis", block: 0.8, stab: 0.74, wt: 6.4, shape: "clipeus", mods: { bash: 0.12 }, price: 460, lvl: 7, desc: "The great bowl of the hoplites. You hang it on your shoulder, and hide your neighbor with the rest." },
    net_rope: { name: "Fishing Net", block: 0.28, stab: 1.32, wt: 1.4, shape: "net", netT: 2, netCd: 7.6, poor: 1, price: 30, desc: "It smells of Puteoli. Wooden floats, no lead, and a hole somebody meant to mend." },
    net_hook: { name: "Hooked Rete", block: 0.3, stab: 1.3, wt: 2, shape: "net", netT: 2.4, netCd: 8.2, mods: { bleed: 0.08 }, price: 320, lvl: 5, desc: "Forty small hooks where the lead should be. Struggling is a mistake." },
    off_ferrum: { name: "Second Iron", block: 0.42, stab: 1.14, wt: 3, shape: "blade", twin: "ferrum", mods: { dmg: 0.03 }, poor: 1, price: 40, desc: "It does not match the first. Neither of them minds." },
    off_xiphos: { name: "Second Xiphos", block: 0.45, stab: 1.1, wt: 3, shape: "blade", twin: "xiphos", mods: { dmg: 0.06, bleed: 0.08 }, price: 340, lvl: 5, desc: "A pair of leaves, ground on the same stone." },
    off_falcata: { name: "Second Falcata", block: 0.48, stab: 1.1, wt: 4, shape: "blade", twin: "falcata", mods: { dmg: 0.13, stCost: 0.04 }, price: 460, lvl: 7, desc: "Two cleavers are more than most arms can feed for long." },
    scissor: { name: "Scissor Arm", block: 0.6, stab: 0.92, wt: 4, shape: "gaunt", mods: { dmg: 0.06, bleed: 0.06, bash: 0.06 }, price: 420, lvl: 6, desc: "An iron tube over the forearm that ends in a crescent. Nets do not like it. Nobody does." },
    bracchium_wood: { name: "Splinted Arm", block: 0.52, stab: 0.95, wt: 3, shape: "gaunt", poor: 1, price: 40, desc: "Barrel staves, buckled on. The barrel was the better idea." },
    bracchium_spike: { name: "Spiked Bracchium", block: 0.62, stab: 0.9, wt: 4.8, shape: "gaunt", mods: { bash: 0.22, dmg: 0.02 }, price: 400, lvl: 6, desc: "The same iron arm, with something added at the knuckles for emphasis." },
  });
  add("head", {
    h_cap: { name: "Leather Cap", prot: 0.15, wt: 0.8, shape: "cap", mods: { stRegen: 0.04 }, poor: 1, price: 30, desc: "Boiled hide in four pieces. Meant to go under a helmet. You do not have a helmet." },
    h_iron: { name: "Iron Cap", prot: 0.4, wt: 2.4, shape: "ironcap", price: 90, desc: "Two halves, one band and a bar in front of the nose. Honest work by someone paid by the piece." },
    h_brow: { name: "Bronze Brow", prot: 0.2, wt: 0.7, shape: "brow", mods: { stRegen: 0.05, favor: 0.03 }, price: 160, lvl: 3, desc: "A plate across the forehead and one at the temple. The face stays free, for the crowd and for the fists." },
    h_fin: { name: "Low-Finned Helm", prot: 0.46, wt: 3.6, shape: "fin", price: 90, desc: "Plain iron, slits instead of a grille, and a fin that would embarrass a sardine." },
    h_fish: { name: "Mormyr Helm", prot: 0.64, wt: 5.4, shape: "fish", mods: { favor: 0.08, stRegen: -0.02 }, price: 640, lvl: 9, desc: "Every scale cut by hand, garnets along the brim, and the whole weight of the sea on your neck." },
    h_phryg: { name: "Phrygian Helm", prot: 0.44, wt: 2.6, shape: "phryg", mods: { stRegen: 0.03 }, price: 240, lvl: 4, desc: "Bronze beaten into the shape of a cap that fell forward. The face is open, and so is the air." },
    h_gryph: { name: "Winged Griffin", prot: 0.58, wt: 4.6, shape: "gryph", mods: { favor: 0.1 }, price: 640, lvl: 9, desc: "Gilded wings behind, a gilded beak in front. You cannot hide in it, which is the idea." },
    h_orb: { name: "Riveted Orb", prot: 0.52, wt: 4.6, shape: "orb", price: 90, desc: "Two iron shells and a row of rivets. It rings for a while after each blow." },
    h_ridge: { name: "Cutwater Helm", prot: 0.68, wt: 5.4, shape: "ridge", mods: { poiseRes: 0.08 }, price: 620, lvl: 9, desc: "Bands that slide over each other, and a gilded keel down the front. Points slip off it to either side." },
    h_attic: { name: "Attic Helm", prot: 0.42, wt: 2.4, shape: "attic", mods: { stRegen: 0.04, favor: 0.03 }, price: 260, lvl: 4, desc: "Light, open and old-fashioned, with a forehead full of curls that are not yours." },
    h_corinth: { name: "Corinthian Helm", prot: 0.6, wt: 4.2, shape: "corinth", mods: { stRegen: -0.03 }, price: 560, lvl: 8, desc: "One sheet of bronze with a face cut into it. You see what is in front of you, and hear yourself." },
    h_wing: { name: "Winged Helm", prot: 0.45, wt: 2.4, shape: "wing", mods: { favor: 0.12, stRegen: 0.03 }, price: 600, lvl: 9, desc: "Swan's wings in silvered bronze. It has never once helped anybody fly." },
    h_pot: { name: "Iron Pot", prot: 0.48, wt: 4.4, shape: "pot", price: 90, desc: "Not entirely a joke. The dent was there when you got it." },
    h_pugna: { name: "Challenger's Helm", prot: 0.56, wt: 4, shape: "pugna", mods: { stRegen: 0.04 }, price: 380, lvl: 5, desc: "Two round grilles like an owl's eyes. Better air than the bucket, and a neck you can turn." },
  });
  add("arm", {
    a_rags: { name: "Rag Bindings", prot: 0.07, wt: 0.2, shape: "rags", poor: 1, price: 10, desc: "Strips of a dead man's tunic. They keep the sweat out of your palm." },
    a_band: { name: "Leather Bracer", prot: 0.15, wt: 0.5, shape: "band", price: 35, desc: "Laced hide on the forearm. Stops a scratch, thinks about a cut." },
    a_scale: { name: "Scaled Manica", prot: 0.38, wt: 2.6, shape: "scale", price: 220, lvl: 3, desc: "Small bronze leaves sewn on linen. Bends where you bend." },
    a_mail: { name: "Mail Sleeve", prot: 0.36, wt: 2.1, shape: "chain", mods: { woundRes: 0.1 }, price: 320, lvl: 5, desc: "Rings on rings. Edges slide off it. Clubs do not notice." },
    galerus_low: { name: "Hide Spaulder", prot: 0.24, wt: 1.2, shape: "pad", mods: { armorHead: 0.05 }, poor: 1, price: 40, desc: "Ox hide, three layers, stitched by somebody in a hurry." },
    galerus_high: { name: "High Galerus", prot: 0.46, wt: 3.6, shape: "galerus2", mods: { armorHead: 0.22 }, price: 420, lvl: 7, desc: "Tall enough to hide a head behind, with a sleeve of mail below it. The trident gets heavier by the end." },
  });
  add("legs", {
    l_rags: { name: "Shin Rags", prot: 0.05, wt: 0.2, shape: "rags", poor: 1, price: 10, desc: "They were white." },
    l_shin: { name: "Leather Shins", prot: 0.22, wt: 1.2, shape: "shin", price: 45, desc: "Boiled leather over straw. Kicks hurt a little less." },
    l_splint: { name: "Splinted Greaves", prot: 0.4, wt: 2.8, shape: "splint", price: 280, lvl: 5, desc: "Iron strips on leather. Mended more easily than a leg." },
    l_muscle: { name: "Parade Greaves", prot: 0.48, wt: 3.7, shape: "muscle", mods: { favor: 0.06 }, price: 480, lvl: 9, desc: "Somebody gave the bronze better calves than any man has." },
  });
  add("body", {
    b_tunic: { name: "Slave's Tunic", prot: 0.01, wt: 0.3, shape: "rag", poor: 1, price: 10, desc: "Undyed wool, the third owner's stitches still in it. The first thing the school gave you." },
    b_strap: { name: "Baldric", prot: 0.03, wt: 0.4, shape: "strap", mods: { stRegen: 0.02 }, price: 30, desc: "One strap across a bare chest. The oldest boast in the arena." },
    b_padded: { name: "Quilted Vest", prot: 0.14, wt: 1.7, shape: "padded", price: 90, desc: "Linen stuffed with wool, sewn in rows. Hot, dull, and it works." },
    b_harness: { name: "Crossed Harness", prot: 0.07, wt: 0.9, shape: "harness", mods: { stRegen: 0.03, favor: 0.02 }, price: 120, desc: "Two straps and a boss over the heart. The boss is there in case somebody is a very good shot." },
    b_disc: { name: "Triple Disc", prot: 0.18, wt: 2.6, shape: "disc", mods: { favor: 0.06 }, price: 280, lvl: 4, desc: "Three bronze plates in the Samnite manner. What lies between them is up to you." },
    b_leather: { name: "Leather Cuirass", prot: 0.21, wt: 2.8, shape: "leather", price: 260, lvl: 3, desc: "Ox hide shaped wet over a wooden chest. Creaks when you breathe." },
    b_plate: { name: "Cardiophylax", prot: 0.26, wt: 3.2, shape: "plate", price: 320, lvl: 4, desc: "A bronze plate over the heart, and good wishes for the rest." },
    b_mail: { name: "Lorica Hamata", prot: 0.34, wt: 6, shape: "mail", mods: { woundRes: 0.12 }, price: 560, lvl: 7, desc: "Thirty thousand rings. Count them if you have a winter to spare. Your shoulders will." },
    b_scale: { name: "Lorica Squamata", prot: 0.36, wt: 6.8, shape: "scale", mods: { favor: 0.05 }, price: 640, lvl: 8, desc: "Bronze scales, wired in rows. A blow from below finds the way in, so do not let anyone be shorter than you." },
    b_seg: { name: "Lorica Segmentata", prot: 0.44, wt: 8.4, shape: "seg", mods: { poiseRes: 0.1 }, price: 760, lvl: 9, desc: "Bands of iron on leather, as the legions wear them. You will not be cut. You will not be anywhere quickly either." },
    b_muscle: { name: "Muscled Cuirass", prot: 0.38, wt: 6.4, shape: "muscle", mods: { favor: 0.12 }, price: 980, lvl: 11, desc: "A chest of bronze by a man who had seen the statues. Officers wear it. So does anyone who can pay an officer's price." },
  });
  add("belt", {
    c_rope: { name: "Rope Belt", wt: 0.1, shape: "rope", poor: 1, price: 5, desc: "It holds the tunic shut. That is all it promises." },
    c_strap: { name: "Leather Belt", wt: 0.4, shape: "strapb", mods: { stMax: 0.02 }, price: 40, desc: "A plain buckle, a good grip on the breath." },
    c_stud: { name: "Studded Belt", wt: 0.9, shape: "studs", mods: { poiseRes: 0.06 }, prot: 0.02, price: 140, lvl: 3, desc: "Two rows of studs. You stand a little straighter, and a little longer." },
    c_wide: { name: "Bronze Balteus", wt: 1.2, shape: "wide", prot: 0.04, price: 160, lvl: 2, desc: "The broad belt of the gladiators, sheet bronze on leather. To lose it is to lose the bout." },
    c_disc: { name: "Triumph Belt", wt: 1.5, shape: "discs", prot: 0.04, mods: { favor: 0.07, stMax: 0.02 }, price: 460, lvl: 8, desc: "Three bosses with a stone in the middle one. People who know belts will know." },
  });
  add("hands", {
    m_tape: { name: "Hand Wraps", wt: 0.1, shape: "tape", mods: { stCost: -0.015 }, price: 20, desc: "Linen round the palm and over the knuckles, the way boxers do it." },
    m_glove: { name: "Hide Gloves", wt: 0.3, shape: "glove", prot: 0.03, mods: { drainRes: 0.03 }, price: 110, lvl: 2, desc: "The grip is sure when the sand is wet." },
    m_iron: { name: "Iron Gauntlets", wt: 1.3, shape: "iron", prot: 0.08, mods: { aspd: -0.02, bash: 0.05 }, price: 320, lvl: 6, desc: "Plates across the knuckles. Fingers stay on. Rings do not fit any more." },
  });
  add("feet", {
    f_wrap: { name: "Foot Rags", wt: 0.1, shape: "footwrap", poor: 1, price: 5, desc: "Hot sand feels the same through them. It takes a little longer." },
    f_sandal: { name: "Sandals", wt: 0.3, shape: "sandal", mods: { speed: 0.01 }, price: 25, desc: "Two straps and a sole." },
    f_caliga: { name: "Caligae", wt: 0.7, shape: "laced", mods: { speed: 0.02, dodgeCost: -0.03 }, price: 130, lvl: 2, desc: "Soldiers' sandals with nails underneath. They bite into the sand." },
    f_boot: { name: "Hide Boots", wt: 0.9, shape: "boot", prot: 0.05, price: 150, lvl: 3, desc: "Laced to the ankle. Toes appreciate it." },
    f_iron: { name: "Iron-Shod Boots", wt: 2.1, shape: "iron", prot: 0.1, mods: { speed: -0.02, poiseRes: 0.05 }, price: 340, lvl: 6, desc: "Lames over the instep. When you stand somewhere, that is where you stand." },
  });
  /* who may carry what. The first of each old list stays the first: other places rely on it */
  const put = (c, k, l) => l.forEach((x) => { if (!C[c][k].includes(x)) C[c][k].push(x); });
  put("murmillo", "weapons", ["pompeii", "falcata", "ferrum"]); put("murmillo", "off", ["scutum_oval", "scutum_iron", "scutum_plank"]); put("murmillo", "heads", ["h_fin", "h_fish", "h_cap"]);
  put("secutor", "weapons", ["pompeii", "machaera", "ferrum"]); put("secutor", "off", ["scutum_oval", "scutum_iron", "scissor", "scutum_plank"]); put("secutor", "heads", ["h_orb", "h_ridge", "h_cap"]);
  put("thraex", "weapons", ["sica_lata", "falx", "rhomphaia", "falcula"]); put("thraex", "off", ["parmula_bronze", "parmula_wood"]); put("thraex", "heads", ["h_iron", "h_phryg", "h_gryph", "h_cap"]);
  put("retiarius", "weapons", ["bidens", "harpago", "trident_long", "pugio", "furca"]); put("retiarius", "off", ["net_hook", "net_rope"]); put("retiarius", "heads", ["h_brow", "h_cap"]); put("retiarius", "arms", ["galerus_high", "galerus_low"]);
  put("hoplomachus", "weapons", ["lancea", "venabulum", "xiphos", "sudis"]); put("hoplomachus", "off", ["aspis", "clipeus_wood"]); put("hoplomachus", "heads", ["h_iron", "h_attic", "h_corinth", "h_cap"]);
  put("dimachaerus", "weapons", ["pompeii", "xiphos", "falcata", "ferrum"]); put("dimachaerus", "off", ["off_xiphos", "off_falcata", "off_ferrum"]); put("dimachaerus", "heads", ["h_iron", "h_attic", "h_wing", "h_cap"]);
  put("crupellarius", "weapons", ["securis", "clavata", "malleus", "fustis"]); put("crupellarius", "off", ["bracchium_spike", "bracchium_wood"]); put("crupellarius", "heads", ["h_pot", "h_pugna", "h_cap"]);
  const LIGHT = ["retiarius", "dimachaerus"], HEAVY = ["murmillo", "secutor", "crupellarius"];
  for (const c in C) {
    const k = C[c], li = LIGHT.includes(c), he = HEAVY.includes(c); if (c !== "retiarius") put(c, "arms", ["a_band", "a_scale", "a_mail", "a_rags"]); put(c, "legs", ["l_shin", ...(li ? [] : ["l_splint", "l_muscle"]), "l_rags"]);
    k.bodies = ["b_strap", "b_harness", "b_padded", "b_leather", "b_disc", ...(li ? [] : ["b_plate", "b_mail", "b_scale"]), ...(he ? ["b_seg"] : []), ...(li ? [] : ["b_muscle"]), "b_tunic"]; k.belts = ["c_strap", "c_wide", "c_stud", "c_disc", "c_rope"]; k.hands = ["m_tape", "m_glove", ...(he ? ["m_iron"] : [])]; k.feet = ["f_sandal", "f_caliga", "f_boot", ...(he ? ["f_iron"] : []), "f_wrap"];
    k.start = { weapon: k.weapons[k.weapons.length - 1], off: k.off[k.off.length - 1], head: null, arm: c === "retiarius" ? "galerus_low" : "a_rags", legs: "l_rags", body: "b_tunic", belt: "c_rope", hands: null, feet: "f_wrap" };
  }
  /* a whole set, for pictures: what a school likes its people of this class to look like. fine: with something on the chest and the good boots */
  GL.fullKit = (cls, q, fine) => { const c = C[cls], g = {}, it = (b) => (b ? { base: b, q } : null); for (const s in GL.LISTS) g[s] = it(c[GL.LISTS[s]][0]); g.body = it(fine ? { retiarius: "b_harness", dimachaerus: "b_leather", thraex: "b_disc", hoplomachus: "b_muscle", crupellarius: "b_seg", murmillo: "b_scale", secutor: "b_plate" }[cls] : "b_strap"); g.belt = it(fine ? "c_disc" : "c_wide"); g.hands = fine ? it("m_tape") : null; g.feet = it(fine ? "f_caliga" : "f_sandal"); if (fine && c.weapons[1]) g.weapon = it(c.weapons[1]); return g; };
  /* temper shows in what somebody puts on */
  GL.tasteOf = (f) => { const t = f.traits || [], has = (...l) => l.some((x) => t.includes(x)); return has("proud", "showman", "greedy") ? "show" : has("nervous", "stoic", "melancholy") ? "heavy" : has("hothead", "cunning", "brutal") ? "light" : ""; };
  GL.SLOTS = [["weapon", "Weapon"], ["off", "Off hand"], ["head", "Helmet"], ["body", "Body"], ["arm", "Arm guard"], ["hands", "Hands"], ["belt", "Belt"], ["legs", "Greaves"], ["feet", "Footwear"], ["charm", "Charm"]];
  GL.LISTS = { weapon: "weapons", off: "off", head: "heads", body: "bodies", arm: "arms", hands: "hands", belt: "belts", legs: "legs", feet: "feet" };
  const X = GL.AFFIX; X.gilded.s.push("body", "belt"); X.light.s.push("body", "feet"); X.veteran.s.push("body"); X.runner.s.push("feet"); X.sturdy.s.push("hands");
  X.padded = { n: "Lined", s: ["head", "body"], mods: { poiseRes: 0.07 } }; X.breathing = { n: "Vented", s: ["head", "body", "belt"], mods: { stRegen: 0.03 } };
})(globalThis.GL);
