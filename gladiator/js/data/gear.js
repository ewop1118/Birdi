/* Gladiator · data/gear.js: fighting classes, weapons, armor, item generation.
   "mods" keys are shared by skills, traits and gear; combat/stats.js folds them together. */
(function (GL) {
  "use strict";
  const R = GL.R;
  /* passive: mods always on for the class. guard: how the block button behaves. bash: what the "break" button does. */
  GL.CLASSES = {
    murmillo: {
      name: "Murmillo", wt: "Heavy", icon: "shield",
      desc: "The wall. A great scutum, a short sword and a fish-crested helm. Slow to tire an enemy, hard to hurt, and ruinous once a guard is broken.",
      plus: "Best block in the arena. Heavy blows cannot be interrupted.", minus: "Slow feet. Tires when chasing.",
      attr: { str: 6, agi: -3, end: 6, tec: 0, cha: 1 }, weapons: ["gladius", "gladius_long", "spatha"], off: ["scutum"], heads: ["h_murm"], arms: ["manica", "manica_seg"], legs: ["ocrea", "fascia"],
      passive: { drainRes: 0.16, heavyArmor: 1, hp: 0.1, dmg: 0.08 }, range: 0.82, bash: "shield", good: ["secutor", "provocator"], bad: ["thraex", "hoplomachus"],
      special: { id: "crush", name: "Wall of Iron", desc: "Charge behind the scutum, scattering anyone in the way, and finish with an overhead cut." },
    },
    thraex: {
      name: "Thraex", wt: "Medium", icon: "sica",
      desc: "The serpent. A curved sica that reaches around shields, a small square parma and quick feet.",
      plus: "Cuts slip past shields, and nobody opens deeper wounds. Forgiving parries.", minus: "The little parma soaks up stamina if you hide behind it.",
      attr: { str: 1, agi: 5, end: 0, tec: 4, cha: 1 }, weapons: ["sica", "sica_long"], off: ["parmula"], heads: ["h_thra"], arms: ["manica", "manica_seg"], legs: ["ocrea_high", "ocrea"],
      passive: { parryWin: 0.2, bleed: 0.12 }, range: 0.85, bash: "kick", good: ["murmillo", "crupellarius"], bad: ["hoplomachus", "sagittarius"],
      special: { id: "arc", name: "Serpent's Arc", desc: "A leaping hooked cut that ignores shields and opens a deep, bleeding wound." },
    },
    retiarius: {
      name: "Retiarius", wt: "Light", icon: "trident",
      desc: "The fisherman. Bare-headed, with trident, net and dagger. Kills from a distance and lives by never being caught.",
      plus: "Longest reach. Throws a net that leaves enemies helpless.", minus: "Almost no armor, and weak when crowded.",
      attr: { str: 0, agi: 6, end: 2, tec: 2, cha: 1 }, weapons: ["trident", "trident_war"], off: ["net", "net_lead"], heads: ["h_band"], arms: ["galerus"], legs: ["fascia"],
      passive: { speed: 0.12, dodgeCost: -0.2, stRegen: 0.04, hp: 0.02 }, range: 0.93, bash: "net", good: ["dimachaerus", "laquearius"], bad: ["secutor", "scissor"],
      special: { id: "fury", name: "Neptune's Fury", desc: "Three driving trident thrusts, each reaching further than the last." },
    },
    secutor: {
      name: "Secutor", wt: "Heavy", icon: "helm",
      desc: "The pursuer. A smooth, eyeless helm that no net can catch. Built to run a retiarius down.",
      plus: "Shrugs off nets. Closes ground at frightening speed.", minus: "The closed helm starves the lungs: stamina returns slowly.",
      attr: { str: 2, agi: 1, end: 4, tec: 0, cha: -1 }, weapons: ["gladius", "gladius_long", "pugio"], off: ["scutum"], heads: ["h_secu"], arms: ["manica", "manica_seg"], legs: ["ocrea", "fascia"],
      passive: { netRes: 0.6, stRegen: -0.06, armorHead: 0.1, hp: 0.08, dmg: 0.03 }, range: 0.8, bash: "shield", good: ["retiarius"], bad: ["murmillo", "provocator"],
      special: { id: "pursuit", name: "Relentless", desc: "An unstoppable rush that ends in a driving thrust. Nothing staggers you until it lands." },
    },
    hoplomachus: {
      name: "Hoplomachus", wt: "Medium", icon: "spear",
      desc: "The hoplite. A thrusting spear, a small round bronze shield and plumes. Measured, patient and precise.",
      plus: "Holds enemies at spear's length. Thrusts pierce armor.", minus: "Weak when an enemy gets inside the point.",
      attr: { str: 2, agi: 2, end: 2, tec: 5, cha: 1 }, weapons: ["hasta", "hasta_long"], off: ["clipeus"], heads: ["h_hopl"], arms: ["manica", "manica_seg"], legs: ["ocrea_high", "ocrea"],
      passive: { pierce: 0.15, drainRes: 0.15, hp: 0.05 }, range: 0.92, bash: "shield", good: ["murmillo", "thraex"], bad: ["sagittarius", "dimachaerus"],
      special: { id: "lance", name: "Phalanx Lance", desc: "One long, perfect lunge that punches through guard and armor alike." },
    },
    dimachaerus: {
      name: "Dimachaerus", wt: "Light", icon: "twin",
      desc: "The storm. Two blades and no shield. All attack, all nerve, and adored by the crowd.",
      plus: "Fastest attacks. The crowd loves every exchange.", minus: "No shield: survive by parrying and by footwork.",
      attr: { str: 2, agi: 4, end: -1, tec: 4, cha: 3 }, weapons: ["gladius", "sica", "pugio"], off: ["off_gladius", "off_sica", "off_pugio"], heads: ["h_open"], arms: ["manica", "manica_seg"], legs: ["ocrea", "fascia"],
      passive: { aspd: 0.05, favor: 0.15, parryWin: 0.35, hp: 0.08 }, range: 0.8, bash: "kick", good: ["hoplomachus", "scissor"], bad: ["sagittarius", "retiarius"],
      special: { id: "whirl", name: "Whirlwind", desc: "Spin through five cuts that strike everyone within reach." },
    },
  };
  GL.CLASSES.crupellarius = {
    name: "Crupellarius", wt: "Heavy", icon: "hammer",
    desc: "The iron man. A Gaul locked in plate from crown to ankle, with an iron-bound club. Slow as a cart, and about as easy to argue with.",
    plus: "Armor everywhere. The club breaks guards and ignores half of any armor.", minus: "The slowest feet in the arena, and no real shield.",
    attr: { str: 7, agi: -5, end: 6, tec: 0, cha: 0 }, weapons: ["clava", "clava_iron"], off: ["bracchium"], heads: ["h_crup"], arms: ["manica_seg", "manica"], legs: ["ocrea_high", "ocrea"],
    passive: { armor: 0.15, hp: 0.1, poiseRes: 0.25, drainRes: 0.15, stRegen: 0.12 }, range: 0.86, bash: "shield", good: ["dimachaerus", "retiarius"], bad: ["hoplomachus", "thraex"],
    special: { id: "quake", name: "Hammer of Taranis", desc: "The club comes down on the ground, and everyone standing near it lies down." },
  };
  GL.CLASS_IDS = Object.keys(GL.CLASSES);

  /* slot: weapon | off | head | arm | legs | charm. prot = share of a hit to that body part that is stopped. */
  GL.BASES = {
    gladius: { slot: "weapon", name: "Gladius", dmg: 11, spd: 1.08, reach: 80, st: 9, wt: 3, mv: "sword", price: 160, desc: "Short, balanced, honest. Quick thrusts and few openings." },
    gladius_long: { slot: "weapon", name: "Mainz Gladius", dmg: 12.6, spd: 0.99, reach: 87, st: 10.5, wt: 4, mv: "sword", price: 260, lvl: 4, desc: "The old broad-bladed legion pattern. Slower, with a wicked taper." },
    spatha: { slot: "weapon", name: "Spatha", dmg: 14.6, spd: 1.0, reach: 100, st: 10.4, wt: 5, mv: "long", price: 420, lvl: 8, desc: "A cavalry sword. Wide sweeping cuts that keep men away." },
    sica: { slot: "weapon", name: "Sica", dmg: 10.4, spd: 1.12, reach: 78, st: 8.5, wt: 3, mv: "sica", hook: 0.4, mods: { bleed: 0.1 }, price: 170, desc: "Curved to reach behind a shield. Part of every blow slips past a block." },
    sica_long: { slot: "weapon", name: "Sica Supina", dmg: 11.8, spd: 1.03, reach: 86, st: 10, wt: 3.5, mv: "sica", hook: 0.5, mods: { bleed: 0.14 }, price: 300, lvl: 5, desc: "Sharply bent, almost a sickle. Shields mean very little to it." },
    trident: { slot: "weapon", name: "Fuscina", dmg: 13.6, spd: 0.92, reach: 136, st: 11, wt: 4, mv: "pole", min: 58, mods: { poise: 0.1 }, price: 180, desc: "Three points and a long ash shaft. Keep the enemy at the end of it." },
    trident_war: { slot: "weapon", name: "War Trident", dmg: 15.6, spd: 0.91, reach: 144, st: 12, wt: 5.5, mv: "pole", min: 64, mods: { poise: 0.2 }, price: 380, lvl: 7, desc: "Heavier tines on a longer shaft. It knocks men off balance." },
    hasta: { slot: "weapon", name: "Hasta", dmg: 13.2, spd: 0.99, reach: 128, st: 10, wt: 3.5, mv: "pole", min: 54, pierce: 0.2, price: 180, desc: "A leaf-bladed thrusting spear that finds the gaps in armor." },
    hasta_long: { slot: "weapon", name: "Hoplite Dory", dmg: 15, spd: 0.97, reach: 140, st: 10.8, wt: 4.5, mv: "pole", min: 60, pierce: 0.25, price: 360, lvl: 6, desc: "The spear of Marathon. Unmatched reach behind a shield." },
    pugio: { slot: "weapon", name: "Pugio", dmg: 6.4, spd: 1.32, reach: 62, st: 6, wt: 1.5, mv: "dagger", pierce: 0.25, mods: { crit: 0.06 }, price: 120, desc: "A soldier's dagger. No reach at all, but it strikes before a sword can turn." },
    clava: { slot: "weapon", name: "Clava", dmg: 14.4, spd: 0.97, reach: 93, st: 9.6, wt: 4.4, mv: "maul", crush: 0.3, pierce: 0.25, mods: { poise: 0.12 }, price: 170, desc: "An oak club, bound and studded with iron. It does not care what you are wearing." },
    clava_iron: { slot: "weapon", name: "Iron-Headed Clava", dmg: 16.6, spd: 0.92, reach: 98, st: 11, wt: 5.4, mv: "maul", crush: 0.4, pierce: 0.32, mods: { poise: 0.2 }, price: 400, lvl: 6, desc: "Six flanges of black iron on an ash haft. Shields crack. So does everything else." },
    bracchium: { slot: "off", name: "Iron Bracchium", block: 0.6, stab: 0.9, wt: 4, shape: "gaunt", mods: { bash: 0.1 }, price: 150, desc: "A plated sleeve and fist for the left arm. You catch the blade and keep it." },
    h_crup: { slot: "head", name: "Crupellarian Helm", prot: 0.6, wt: 5, shape: "crup", price: 200, desc: "A riveted iron bucket with a slit and breathing holes. The world is very small in there." },
    scutum: { slot: "off", name: "Scutum", block: 0.86, stab: 0.62, wt: 8, shape: "scutum", price: 150, desc: "A curved wall of plywood and hide. Covers the body from chin to shin." },
    parmula: { slot: "off", name: "Parmula", block: 0.66, stab: 0.95, wt: 3, shape: "parmula", mods: { parryWin: 0.2 }, price: 120, desc: "A small square shield, quick enough to knock a blade aside." },
    clipeus: { slot: "off", name: "Clipeus", block: 0.7, stab: 0.85, wt: 4, shape: "clipeus", mods: { bash: 0.15 }, price: 140, desc: "A small, thick bronze bowl. Its rim breaks teeth." },
    net: { slot: "off", name: "Rete", block: 0.3, stab: 1.3, wt: 1.5, shape: "net", netT: 2.3, netCd: 7.5, price: 90, desc: "A weighted casting net. It catches, trips and tangles." },
    net_lead: { slot: "off", name: "Leaded Rete", block: 0.3, stab: 1.3, wt: 3, shape: "net", netT: 2.9, netCd: 9, price: 260, lvl: 6, desc: "More lead along the rim: slower to recover, much harder to escape." },
    off_gladius: { slot: "off", name: "Second Gladius", block: 0.46, stab: 1.1, wt: 3, shape: "blade", twin: "gladius", mods: { dmg: 0.08 }, price: 160, desc: "A matched sword for the left hand." },
    off_sica: { slot: "off", name: "Second Sica", block: 0.42, stab: 1.15, wt: 3, shape: "blade", twin: "sica", mods: { bleed: 0.14, dmg: 0.05 }, price: 170, desc: "Twin curves, like a bull's horns." },
    off_pugio: { slot: "off", name: "Parrying Pugio", block: 0.4, stab: 1.05, wt: 1.5, shape: "blade", twin: "pugio", mods: { parryWin: 0.3, crit: 0.05 }, price: 130, desc: "Light and quick, meant for turning blades aside." },
    h_murm: { slot: "head", name: "Murmillo Helm", prot: 0.55, wt: 4, shape: "murm", price: 180, desc: "A broad brim and a tall angular crest, like a fish breaking water." },
    h_thra: { slot: "head", name: "Griffin Helm", prot: 0.5, wt: 3.5, shape: "thra", price: 180, desc: "The griffin of Nemesis rides on the crest." },
    h_secu: { slot: "head", name: "Secutor Helm", prot: 0.62, wt: 4.5, shape: "secu", price: 190, desc: "A smooth egg of bronze with two small eyeholes. Nothing catches on it." },
    h_hopl: { slot: "head", name: "Plumed Helm", prot: 0.5, wt: 3.5, shape: "hopl", price: 180, desc: "A visored helm with feathers at either side." },
    h_open: { slot: "head", name: "Open Helm", prot: 0.36, wt: 2, shape: "open", mods: { stRegen: 0.05 }, price: 140, desc: "Light bronze, with clear sight and easy breath." },
    h_band: { slot: "head", name: "Headband", prot: 0.06, wt: 0, shape: "band", mods: { stRegen: 0.08, favor: 0.05 }, price: 30, desc: "A strip of dyed wool. The crowd can see your face." },
    manica: { slot: "arm", name: "Padded Manica", prot: 0.28, wt: 1.5, shape: "cloth", price: 90, desc: "Quilted linen strapped from wrist to shoulder." },
    manica_seg: { slot: "arm", name: "Segmented Manica", prot: 0.46, wt: 3.5, shape: "seg", price: 260, lvl: 4, desc: "Overlapping bronze plates on the sword arm." },
    galerus: { slot: "arm", name: "Galerus", prot: 0.4, wt: 2.5, shape: "galerus", mods: { armorHead: 0.15 }, price: 160, desc: "A flaring bronze shoulder guard that shields arm and neck." },
    ocrea: { slot: "legs", name: "Ocrea", prot: 0.32, wt: 2, shape: "greave", price: 90, desc: "A short bronze greave for the leading leg." },
    ocrea_high: { slot: "legs", name: "High Ocreae", prot: 0.45, wt: 3.5, shape: "high", price: 170, desc: "A pair of tall greaves, reaching above the knee." },
    fascia: { slot: "legs", name: "Fasciae", prot: 0.15, wt: 0.5, shape: "wrap", price: 40, desc: "Linen wrappings. Light and quick." },
    bulla: { slot: "charm", name: "Bulla", wt: 0, price: 120, desc: "A child's amulet, worn against the evil eye." },
    fist: { slot: "charm", name: "Fig-Hand Charm", wt: 0, price: 140, desc: "A rude little gesture in bronze that keeps bad luck away." },
    nemesis: { slot: "charm", name: "Token of Nemesis", wt: 0, price: 180, desc: "The goddess of the arena, stamped in lead." },
  };
  GL.SLOTS = [["weapon", "Weapon"], ["off", "Off hand"], ["head", "Helmet"], ["arm", "Arm guard"], ["legs", "Greaves"], ["charm", "Charm"]];

  GL.QUAL = [
    { name: "Worn", m: 0.88, price: 0.5, c: "#a89f8d" }, { name: "Sound", m: 1, price: 1, c: "#e8dcc0" },
    { name: "Fine", m: 1.12, price: 2.6, c: "#9fc08a" }, { name: "Master", m: 1.26, price: 7, c: "#8db4d8" },
    { name: "Legendary", m: 1.42, price: 20, c: "#f0b94a" },
  ];
  GL.AFFIX = {
    keen: { n: "Keen", s: ["weapon"], mods: { crit: 0.06 } }, savage: { n: "Savage", s: ["weapon"], mods: { bleed: 0.12 } },
    heavy: { n: "Weighted", s: ["weapon"], mods: { poise: 0.18 } }, swift: { n: "Balanced", s: ["weapon"], mods: { aspd: 0.06 } },
    piercing: { n: "Needle-pointed", s: ["weapon"], mods: { pierce: 0.12 } }, gilded: { n: "Gilded", s: ["weapon", "head", "off", "arm", "legs"], mods: { favor: 0.1 } },
    sturdy: { n: "Reinforced", s: ["off"], mods: { drainRes: 0.12 } }, light: { n: "Light", s: ["off", "head", "arm", "legs"], mods: { stCost: -0.04 } },
    veteran: { n: "Veteran's", s: ["head", "arm", "legs"], mods: { woundRes: 0.15 } }, runner: { n: "Runner's", s: ["legs"], mods: { speed: 0.05 } },
    mars: { n: "of Mars", s: ["charm"], mods: { dmg: 0.05 }, post: 1 }, minerva: { n: "of Minerva", s: ["charm"], mods: { parryWin: 0.2 }, post: 1 },
    hercules: { n: "of Hercules", s: ["charm"], mods: { hp: 0.06 }, post: 1 }, mercury: { n: "of Mercury", s: ["charm"], mods: { stRegen: 0.08 }, post: 1 },
    venus: { n: "of Venus", s: ["charm"], mods: { favor: 0.15 }, post: 1 }, fortuna: { n: "of Fortuna", s: ["charm"], mods: { purse: 0.1 }, post: 1 },
  };
  /* Unique pieces, each with a history. src says where they come from. */
  GL.UNIQUE = {
    u_oathkeeper: { base: "gladius_long", name: "Oathkeeper", mods: { crit: 0.08, dmg: 0.08 }, lore: "Carried by the first gladiator of Capua to walk out of the gate with the rudis in his hand." },
    u_adder: { base: "sica_long", name: "The Adder", mods: { bleed: 0.2, aspd: 0.06 }, lore: "Forged in the Haemus mountains. The blade has never been straightened, and neither was its maker." },
    u_tidebreaker: { base: "trident_war", name: "Tidebreaker", mods: { poise: 0.2, reach: 0.06 }, lore: "Pulled from the harbor at Puteoli in a fisherman's net. He swore it was already bloody." },
    u_taranis: { base: "clava_iron", name: "Taranis", mods: { poise: 0.2, dmg: 0.06 }, lore: "The smith who made the head was struck by lightning a week later. He lived, and asked for more money." },
    u_leonidas: { base: "hasta_long", name: "Spear of the Ephor", mods: { pierce: 0.15, heavy: 0.1 }, lore: "A Spartan family sold it to pay a debt, and wept." },
    u_whisper: { base: "pugio", name: "Whisper", mods: { crit: 0.15, critDmg: 0.2 }, lore: "One of twenty-three, if you believe the dealer." },
    u_twinhorn: { base: "off_sica", name: "The Left Horn", mods: { dmg: 0.1, bleed: 0.12 }, lore: "The right horn was lost with its owner." },
    u_aegis: { base: "scutum", name: "The Door of Janus", mods: { drainRes: 0.2, parryWin: 0.15 }, lore: "Open in war, closed in peace. It has never once been closed." },
    u_net: { base: "net_lead", name: "Arachne's Pride", mods: { netT: 0.25 }, lore: "The knots have no beginning. Weavers have tried to find one." },
    u_orcus: { base: "h_secu", name: "Mask of Orcus", mods: { armorHead: 0.12, poiseRes: 0.2 }, lore: "A black helm with no crest. The crowd falls silent when it enters." },
    u_griffin: { base: "h_thra", name: "Nemesis Ascendant", mods: { riposte: 0.25, favor: 0.1 }, lore: "The griffin's eyes are garnets. They seem to follow the other man." },
    u_lion: { base: "manica_seg", name: "Lionskin Manica", mods: { hp: 0.06, woundRes: 0.25 }, lore: "Lined with the hide of a Libyan lion, taken by the wearer." },
    u_rudis: { base: "bulla", name: "Splinter of the Rudis", mods: { hp: 0.05, dmg: 0.05, favor: 0.1 }, lore: "A chip from the wooden sword that made you free." },
  };
  let nid = 1;
  GL.newId = (p) => p + (GL.G ? GL.G.nid++ : nid++);
  GL.makeItem = (base, q = 1, affix) => ({ id: GL.newId("i"), base, q, ...(affix ? { affix } : {}) });
  GL.makeUnique = (u) => ({ id: GL.newId("i"), base: GL.UNIQUE[u].base, q: 4, u });
  GL.itemName = (it) => {
    if (it.u) return GL.UNIQUE[it.u].name;
    const b = GL.BASES[it.base].name, a = it.affix && GL.AFFIX[it.affix];
    return !a ? b : a.post ? b + " " + a.n : a.n + " " + b;
  };
  GL.itemMods = (it) => {
    const m = {};
    [GL.BASES[it.base].mods, it.affix && GL.AFFIX[it.affix].mods, it.u && GL.UNIQUE[it.u].mods].forEach((s) => { if (s) for (const k in s) m[k] = (m[k] || 0) + s[k]; });
    return m;
  };
  /* Final numbers of a piece after quality */
  GL.itemStat = (it) => {
    const b = GL.BASES[it.base], m = GL.QUAL[it.q].m, o = { ...b };
    if (b.dmg) o.dmg = b.dmg * m;
    if (b.block) o.block = Math.min(0.95, b.block * (0.75 + 0.25 * m));
    if (b.stab) o.stab = b.stab / (0.5 + 0.5 * m);
    if (b.prot) o.prot = Math.min(0.8, b.prot * m);
    /* a good smith fits the piece to the body, and a fitted piece weighs less */ if (b.prot && b.wt) o.wt = b.wt * (1 - it.q * 0.05);
    if (b.netT) o.netT = b.netT * (0.6 + 0.4 * m);
    return o;
  };
  GL.itemPrice = (it) => Math.round((GL.BASES[it.base].price * GL.QUAL[it.q].price * (it.affix ? 1.35 : 1) * (it.u ? 1.6 : 1)) / 5) * 5;
  /* A random piece for a buyer around `lvl`; opts.slot / opts.cls narrow it */
  GL.rollItem = (lvl, opts = {}) => {
    let pool = Object.keys(GL.BASES).filter((k) => (GL.BASES[k].lvl || 0) <= lvl + 1 && (!GL.BASES[k].poor || (lvl < 4 && !opts.luck)));
    if (opts.cls) { const ok = [...GL.kitOf(opts.cls), "bulla", "fist", "nemesis"]; pool = pool.filter((k) => ok.includes(k)); }
    if (opts.slot) pool = pool.filter((k) => GL.BASES[k].slot === opts.slot);
    const base = R.pick(pool), x = lvl / 26 + R.f(-0.28, 0.3) + (opts.luck || 0);
    const q = x < 0.02 ? 0 : x < 0.38 ? 1 : x < 0.74 ? 2 : 3;
    const slot = GL.BASES[base].slot, af = Object.keys(GL.AFFIX).filter((a) => GL.AFFIX[a].s.includes(slot));
    return GL.makeItem(base, q, slot === "charm" || (af.length && R.chance(0.12 + q * 0.18)) ? R.pick(af) : undefined);
  };
  /* everything a class is trained to carry */
  GL.kitOf = (cls) => { const c = GL.CLASSES[cls]; return c.kit || (c.kit = Object.values(GL.LISTS).flatMap((k) => c[k])); };
  GL.canUse = (cls, it) => GL.BASES[it.base].slot === "charm" || GL.kitOf(cls).includes(it.base);
  /* what somebody of this level would own. Beginners carry what the school hands out; taste decides between pieces that are equally good.
     want: "heavy", "light" or "show", from a fighter's temper */
  GL.gearFor = (cls, lvl, want) => {
    const c = GL.CLASSES[cls], g = {}, of = (k) => GL.BASES[k].lvl || 0;
    const best = (slot, ids) => {
      const poor = ids.filter((k) => GL.BASES[k].poor), good = ids.filter((k) => !GL.BASES[k].poor && of(k) <= lvl); if (!good.length || (poor.length && R.chance(lvl <= 1 ? 0.85 : lvl === 2 ? 0.6 : lvl === 3 ? 0.3 : 0))) return R.pick(poor.length ? poor : ids);
      const w = good.map((k) => { const b = GL.BASES[k]; return (1 + of(k) * (lvl > 5 ? 0.16 : 0.08)) * (slot === "weapon" || slot === "off" ? 1 : want === "heavy" ? 0.6 + b.wt * 0.35 : want === "light" ? 1.6 / (0.6 + b.wt * 0.4) : want === "show" && b.mods && b.mods.favor > 0 ? 2.4 : 1); }); let x = R.f(0, w.reduce((a, b) => a + b, 0)); for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0) return good[i]; return good[good.length - 1];
    };
    const q = () => { const x = lvl / 24 + R.f(-0.25, 0.2); return x < 0.05 ? 0 : x < 0.42 ? 1 : x < 0.85 ? 2 : 3; };
    for (const slot in GL.LISTS) { if (slot === "hands" && R.chance(lvl < 4 ? 0.7 : 0.35)) continue; if (slot === "head" && lvl < 2 && R.chance(0.4)) continue; const af = Object.keys(GL.AFFIX).filter((a) => GL.AFFIX[a].s.includes(slot)); g[slot] = GL.makeItem(best(slot, c[GL.LISTS[slot]]), q(), af.length && R.chance(lvl / 50) ? R.pick(af) : undefined); }
    if (lvl > 9 && R.chance(0.5)) g.charm = GL.makeItem("nemesis", 1, R.pick(["mars", "minerva", "hercules", "mercury", "venus"]));
    return g;
  };
  /* a record from before there were belts and boots: fill what is missing with something plain, once */
  GL.dressOld = (f) => { const g = f && f.gear; if (!g || g.body !== undefined || !GL.CLASSES[f.cls]) return; const l = f.lvl || 1, li = !GL.CLASSES[f.cls].bodies.includes("b_plate"), it = (b) => GL.makeItem(b, l > 12 ? 2 : l > 3 ? 1 : 0); g.body = it(l < 6 ? "b_strap" : li ? "b_leather" : l < 10 ? "b_plate" : "b_mail"); g.belt = it(l < 3 ? "c_strap" : "c_wide"); g.feet = it(l < 3 ? "f_sandal" : "f_caliga"); g.hands = l < 5 ? null : it("m_glove"); };
  GL.MODNAMES = {
    dmg: "damage", light: "quick attack damage", heavy: "heavy attack damage", crit: "critical chance", critDmg: "critical damage", bleed: "chance of a deep, bleeding wound", poise: "stagger power", pierce: "armor ignored",
    aspd: "attack speed", reach: "reach", hp: "health", block: "damage blocked", drainRes: "less stamina lost blocking", parryWin: "parry window", armor: "armor", armorHead: "head protection", woundRes: "wound resistance",
    poiseRes: "steadiness", stMax: "stamina", stRegen: "stamina recovery", stCost: "stamina cost", speed: "movement speed", dodgeCost: "dodge cost", iframes: "dodge safety", favor: "crowd favor", furor: "furor gained",
    taunt: "taunt effect", purse: "prize money", spCost: "special cost", spDmg: "special damage", bash: "guard-break power", netT: "net duration", netRes: "net resistance", riposte: "riposte damage", lowHp: "damage when badly hurt", xp: "experience", heal: "recovery from injury",
  };
  GL.modText = (m) => Object.keys(m).filter((k) => GL.MODNAMES[k]).map((k) => (m[k] > 0 ? "+" : "−") + Math.round(Math.abs(m[k]) * 100) + "% " + GL.MODNAMES[k]).join(", ");
})(globalThis.GL);
