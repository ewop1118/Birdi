/* Gladiator · data/skills.js: skill trees, class mastery, the owner's tree, personality traits. */
(function (GL) {
  "use strict";
  /* Each node: id, name, max ranks, mods per rank, needs (points already spent in the branch), text */
  const N = (id, name, max, mods, need, desc) => ({ id, name, max, mods, need, desc });
  GL.TREES = {
    ferrum: { name: "Ferrum", sub: "The art of the blade", nodes: [
      N("f1", "Iron Wrist", 3, { dmg: 0.04 }, 0, "Every blow lands harder."),
      N("f2", "Quick Hand", 3, { aspd: 0.03 }, 0, "Attacks come faster."),
      N("f3", "Butcher's Eye", 3, { crit: 0.04 }, 2, "You see where the armour ends."),
      N("f4", "Heavy Arm", 2, { heavy: 0.1, poise: 0.08 }, 3, "Heavy blows break men's balance."),
      N("f5", "Gap Finder", 2, { pierce: 0.08 }, 5, "Points slide between plates."),
      N("f6", "Red Work", 2, { bleed: 0.09 }, 6, "Cuts keep bleeding."),
      N("f7", "Death Stroke", 1, { critDmg: 0.35, spDmg: 0.2 }, 9, "Critical hits and specials become terrible things."),
    ] },
    scutum: { name: "Scutum", sub: "The art of staying alive", nodes: [
      N("s1", "Thick Hide", 3, { hp: 0.05 }, 0, "You can take more."),
      N("s2", "Second Wind", 3, { stRegen: 0.05, stMax: 0.03 }, 0, "Breath returns sooner."),
      N("s3", "Rooted", 2, { drainRes: 0.1, poiseRes: 0.08 }, 2, "Blocks cost less, and you are hard to shove."),
      N("s4", "Riposte", 2, { parryWin: 0.12, riposte: 0.15 }, 3, "Turn a blade, then answer it."),
      N("s5", "Light Feet", 2, { dodgeCost: -0.12, iframes: 0.12, speed: 0.02 }, 5, "Gone before the blow arrives."),
      N("s6", "Scar Tissue", 2, { woundRes: 0.2, heal: 0.15 }, 6, "Old wounds have taught your body how to close."),
      N("s7", "Last Man Standing", 1, { lowHp: 0.25, armor: 0.06 }, 9, "Badly hurt, you become dangerous."),
    ] },
    gloria: { name: "Gloria", sub: "The art of the crowd", nodes: [
      N("g1", "Showman", 3, { favor: 0.08 }, 0, "The stands warm to you quickly."),
      N("g2", "Hot Blood", 3, { furor: 0.08 }, 0, "Furor builds faster."),
      N("g3", "Name on the Walls", 2, { purse: 0.06 }, 2, "Editors pay more for you."),
      N("g4", "Mockery", 2, { taunt: 0.3 }, 3, "Taunts enrage the enemy and delight the crowd."),
      N("g5", "Student of War", 2, { xp: 0.1 }, 5, "Every bout teaches you more."),
      N("g6", "Signature Move", 2, { spCost: -0.12, spDmg: 0.08 }, 6, "Your special comes more often and hits harder."),
      N("g7", "Darling of Rome", 1, { favor: 0.2, purse: 0.12 }, 9, "They came to see you, and everybody knows it."),
    ] },
  };
  const M = (a, b, c) => [N("m1", a[0], 2, a[1], 0, a[2]), N("m2", b[0], 2, b[1], 2, b[2]), N("m3", c[0], 1, c[1], 4, c[2])];
  GL.MASTERY = {
    crupellarius: M(["Iron Skin", { armor: 0.03, woundRes: 0.1 }, "The plates sit where the blows land."], ["Shield Breaker", { bash: 0.15, poise: 0.1 }, "Nobody blocks you twice."], ["Walking Tower", { poiseRes: 0.3, stRegen: 0.08 }, "You have learned to breathe in there."]),
    murmillo: M(["Scutum Drill", { drainRes: 0.1, block: 0.02 }, "The wall gets thicker."], ["Gate Crasher", { bash: 0.2, poise: 0.08 }, "Shield bashes throw men open."], ["Immovable", { poiseRes: 0.35, armor: 0.06 }, "Almost nothing moves you."]),
    thraex: M(["Hooked Edge", { bleed: 0.1 }, "Your cuts tear."], ["Mountain Goat", { speed: 0.04, dodgeCost: -0.1 }, "Never where they left you."], ["Fangs", { crit: 0.1, critDmg: 0.2 }, "Two bites are enough."]),
    retiarius: M(["Long Arm", { reach: 0.04 }, "A hand's breadth more reach."], ["Master of Knots", { netT: 0.2 }, "Nets hold for longer."], ["Drowning Sea", { spDmg: 0.25, dmg: 0.06 }, "Nobody surfaces twice."]),
    secutor: M(["Trained Lungs", { stRegen: 0.08 }, "You learn to breathe inside the helm."], ["Hunter", { speed: 0.05, light: 0.04 }, "Distance means nothing."], ["Faceless", { poiseRes: 0.2, dmg: 0.08 }, "They see only bronze."]),
    hoplomachus: M(["Phalanx Drill", { reach: 0.03, light: 0.04 }, "Point first, always."], ["Bronze Rim", { bash: 0.2, parryWin: 0.08 }, "The shield is a weapon too."], ["Perfect Thrust", { crit: 0.08, pierce: 0.12 }, "One opening, one thrust."]),
    dimachaerus: M(["Twin Rhythm", { aspd: 0.04 }, "Left, right, left."], ["Crossed Blades", { parryWin: 0.15, riposte: 0.15 }, "Every parry is an attack."], ["Blade Dancer", { favor: 0.15, light: 0.1 }, "The crowd forgets to breathe."]),
  };
  /* Owner's tree, opened with the first ludus. Effects read by name in the school simulation. */
  GL.DOMINUS = {
    mercator: { name: "Mercator", sub: "Trade and coin", nodes: [
      N("d1", "Hard Bargain", 3, { buy: -0.05 }, 0, "Everything you buy for the school costs less."),
      N("d2", "Box Office", 3, { gate: 0.08 }, 1, "Your fighters earn larger purses, and your games earn more."),
      N("d3", "Tight Ledger", 2, { upkeep: -0.08 }, 3, "Lower wages and food bills."),
      N("d4", "House Brand", 1, { spons: 0.35 }, 5, "Sponsors pay much more to be seen with you."),
    ] },
    magister: { name: "Magister", sub: "Training and discipline", nodes: [
      N("d5", "Drill Master", 3, { train: 0.08 }, 0, "Fighters improve faster."),
      N("d6", "Sharp Eye", 2, { scout: 1 }, 1, "Better recruits come to market, and you can read their potential."),
      N("d7", "Clean Bandages", 2, { mend: 0.15 }, 3, "Injured fighters recover sooner."),
      N("d8", "Champion Maker", 1, { train: 0.15, champ: 1 }, 5, "Fighters of level 10 and above train much faster."),
    ] },
    patronus: { name: "Patronus", sub: "Loyalty and influence", nodes: [
      N("d9", "Open Table", 3, { morale: 2 }, 0, "Morale settles at a higher level."),
      N("d10", "Clientela", 2, { inf: 0.15 }, 1, "You gain influence faster."),
      N("d11", "Sworn Brothers", 2, { loyal: 0.2 }, 3, "Loyalty grows faster and fades more slowly."),
      N("d12", "Voice in the Curia", 1, { inf: 0.25, favor: 1 }, 5, "Political favours cost a quarter less."),
    ] },
  };

  /* Personalities. ai: shifts for the combat brain. mods: always on. tr: training speed. */
  GL.TRAITS = {
    proud: { name: "Proud", d: "Wants the last bout of the day and the best bread.", ai: { aggro: 0.1, show: 0.2 }, mods: { favor: 0.05 } },
    loyal: { name: "Loyal", d: "Slow to trust, impossible to shift afterwards.", ai: { guard: 0.05 }, mods: { poiseRes: 0.05 }, loyal: 1.5 },
    hothead: { name: "Hot-headed", d: "Starts fights he does not need and finishes most of them.", ai: { aggro: 0.3, patience: -0.3, guard: -0.1 }, mods: { dmg: 0.05 } },
    stoic: { name: "Stoic", d: "Pain is weather.", ai: { patience: 0.2, guard: 0.1 }, mods: { woundRes: 0.15 } },
    showman: { name: "Showman", d: "Would bow to an empty arena.", ai: { show: 0.5 }, mods: { favor: 0.15 } },
    melancholy: { name: "Melancholic", d: "Speaks of home, then does not speak at all.", ai: { patience: 0.1 }, mods: { lowHp: 0.12 }, mood: -4 },
    greedy: { name: "Greedy", d: "Counts the purse before the bout.", ai: { aggro: 0.05 }, mods: { purse: 0.05 }, loyal: 0.7 },
    kind: { name: "Kind", d: "Feeds the yard dogs. Hates the last blow.", ai: { aggro: -0.1, guard: 0.1 }, mods: { stRegen: 0.05 }, bond: 1.5 },
    cunning: { name: "Cunning", d: "Has watched you since you came in.", ai: { trick: 0.3, patience: 0.2, parry: 0.1 }, mods: { crit: 0.03 }, loyal: 0.8 },
    devout: { name: "Devout", d: "Never fights without a word to Nemesis.", ai: {}, mods: { hp: 0.04 }, mood: 2 },
    nervous: { name: "Nervous", d: "Shakes before every bout, and dodges like a hare in it.", ai: { dodge: 0.25, aggro: -0.2 }, mods: { dodgeCost: -0.1 } },
    brutal: { name: "Brutal", d: "Enjoys it.", ai: { aggro: 0.25, guard: -0.05 }, mods: { heavy: 0.08 }, bond: 0.4 },
    diligent: { name: "Diligent", d: "First at the palus, last to leave it.", ai: { patience: 0.1 }, mods: {}, tr: 1.25 },
    lazy: { name: "Idle", d: "Gifted, and knows it.", ai: {}, mods: { crit: 0.03 }, tr: 0.75 },
  };
  GL.TRAIT_IDS = Object.keys(GL.TRAITS);
  GL.ATTRS = {
    str: ["Strength", "Damage and stagger power"], agi: ["Agility", "Movement, attack speed and dodging"], end: ["Endurance", "Health and stamina"],
    tec: ["Technique", "Critical hits, parries and guard"], cha: ["Showmanship", "Crowd favour and furor"],
  };
  GL.ATTR_IDS = Object.keys(GL.ATTRS);
  GL.WOUNDS = {
    arm: ["Gashed sword arm", "Torn shoulder", "Cracked wrist"], legs: ["Deep thigh cut", "Twisted knee", "Split shin"], head: ["Concussion", "Cut above the eye", "Broken nose"], torso: ["Cracked ribs", "Cut across the belly", "Bruised lung"],
  };
})(globalThis.GL);
