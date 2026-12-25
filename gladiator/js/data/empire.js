/* Gladiator · data/empire.js: life after the wooden sword. The eight stages, courses, ambitions, pasts, rare fighters,
   what can be built in an arena, and how the other owners behave at an auction. */
(function (GL) {
  "use strict";
  const U = GL.U;
  /* ---- the eight stages. if: what it takes; got: what opens ---- */
  GL.STAGES = [
    { n: "Enslaved fighter", d: "You own nothing, not even the wound.", need: "", got: "Fight, save, and pay for the wooden sword.", ic: "lock" },
    { n: "Free gladiator", d: "The same sand, but now you may leave it.", need: "Win or buy your freedom", got: "Bookmakers take your money. You may buy a school.", ic: "hand" },
    { n: "Independent fighter", d: "You choose the fights, and you read the contracts.", need: "Free, with 80 fame and wealth of 5,000", got: "Bookmakers accept larger stakes.", ic: "sword", money: 300 },
    { n: "Owner of a small school", d: "A gate, a yard, and people who look at you when the bread is late.", need: "Buy a school", got: "The auction, courses for your fighters, contracts and transfers.", ic: "gate" },
    { n: "Owner of a successful school", d: "Other owners have begun to ask who you are. They already know.", need: "Five fighters, school reputation 40, ten wins by your team", got: "Challenge rival schools for a stake, and make offers for their fighters.", ic: "laurel", money: 1500 },
    { n: "Wealthy lanista", d: "Senators do not greet you in the street. They write to you instead.", need: "Wealth of 60,000 and 25 wins by your team", got: "Rare fighters come up for auction more often. Your arenas can stage a night of champions.", ic: "coin", money: 3000 },
    { n: "Master of schools and arenas", d: "You need a map to visit everything that belongs to you.", need: "Two schools and two arenas", got: "Tournaments of eight with the great purse.", ic: "map", money: 6000 },
    { n: "The name behind the games", d: "When Rome says “the games”, it means you.", need: "Three schools, three arenas, 800 reputation and wealth of 250,000", got: "Your name is cut over the gate. A fifth more people come to everything you give.", ic: "eagle", money: 15000 },
  ];
  /* ---- courses: three grades each, and each grade is for good ---- */
  GL.COURSES = {
    sword: { name: "Swordsmanship", ic: "sword", attr: "tec", d: "Cleaner cuts, from better places.", mods: { dmg: 0.025, crit: 0.012 }, fx: "+2.5% damage, +1.2% critical" },
    shield: { name: "Shield defense", ic: "shield", attr: "end", d: "The shield does half of the thinking.", mods: { block: 0.025, drainRes: 0.05 }, fx: "+2.5% guard, blocking tires less" },
    wind: { name: "Endurance", ic: "heal", attr: "end", d: "Still breathing when the other one is not.", mods: { hp: 0.025, stMax: 0.04, stRegen: 0.03 }, fx: "+2.5% health, +4% stamina" },
    power: { name: "Strength", ic: "flame", attr: "str", d: "Stones first, then bigger stones.", mods: { heavy: 0.05, poiseRes: 0.05 }, fx: "+5% heavy blows, harder to stagger" },
    foot: { name: "Agility", ic: "arrow", attr: "agi", d: "The best parry is to be somewhere else.", mods: { speed: 0.025, dodgeCost: -0.05, aspd: 0.01 }, fx: "+2.5% speed, dodging costs less" },
    own: { name: "Weapon mastery", ic: "spear", attr: "tec", d: "One weapon, until it answers to its name.", mods: { spDmg: 0.06, aspd: 0.015, reach: 0.01 }, fx: "+6% special, +1.5% attack speed" },
    crowd: { name: "Showmanship", ic: "star", attr: "cha", d: "How to lose blood in the right direction.", mods: { favor: 0.07, furor: 0.05 }, fx: "+7% crowd favor. Popularity grows faster" },
  };
  GL.COURSE = { days: [10, 18, 30], cost: [150, 400, 950], ranks: ["Untaught", "Practiced", "Skilled", "Master"] };
  /* ---- what somebody wants. t: how it is written; ok: when it has happened ---- */
  GL.WANTS = {
    free: { t: "To be free, on paper, with a seal.", on: (f) => f.status === "slave", ok: (f) => f.status !== "slave", say: "holds the paper with both hands, and reads the name on it three times." },
    title: { t: "To be champion of a city, any city.", ok: (f, G) => Object.values(G.titles).includes(f.id), say: "has not taken the laurel off since, not even to sleep." },
    wins: { t: "To win six bouts for you.", ok: (f) => (f.rec || []).length && (f.won || 0) >= 6, say: "stops counting aloud. You had not known that anybody was counting." },
    friend: { t: "To have one real friend here.", ok: (f) => Object.keys(f.bonds).some((k) => f.bonds[k] >= 45), say: "laughs at breakfast. The whole table looks up." },
    rich: { t: "To earn 2,500 in the arena and send it home.", ok: (f) => (f.earn || 0) >= 2500, say: "sends a sealed jar to a village that is not on your map." },
    master: { t: "To be a master of something.", ok: (f) => Object.values(f.crs || {}).some((n) => n >= 3), say: "is asked for advice, and gives it slowly, enjoying every word." },
    loved: { t: "To hear a whole arena shout one name.", ok: (f) => (f.pop || 0) >= 60, say: "comes home with flowers in the helmet, and keeps them until they are hay." },
  };
  /* ---- who they were before. Two halves, so that hardly anybody has the same life ---- */
  GL.PASTS = ["Shod mules for the army", "Rowed grain ships until the oar broke", "Was the third child of a priest", "Kept bees above the snow line", "Carried stone for somebody else's temple", "Wrestled at fairs for bread", "Sang in taverns, badly and for years", "Deserted a legion that no longer exists", "Hunted wolves for the bounty", "Taught a rich man's sons to ride", "Was a baker, and still wakes before dawn", "Dug wells in dry country", "Guarded a bridge that nobody attacked", "Walked behind a circus elephant with a shovel", "Dived for sponges", "Was sold to pay a brother's debt", "Cut reeds in the marshes", "Broke horses that others had given up on", "Made nets, and mended them, and cursed them", "Buried a whole village in one winter", "Won a goat in a boxing match, and lost it in the next", "Drove geese to Rome, on foot"];
  GL.QUIRKS = ["counts steps under the breath", "will not fight without touching the gate first", "keeps a dead cricket in a box, for luck", "talks to the training post by name", "never finishes a cup", "sleeps with one foot on the floor", "laughs when hit", "draws ships in the sand", "saves the crusts for the dog", "cannot whistle, and does", "writes letters and does not send them", "hates the sound of flutes", "remembers every face and no names", "washes twice, always twice", "knows all the constellations", "always gives the first blow away", "hums before a bout", "cheats at dice and says so", "carries a child's sandal and will not explain it"];
  /* ---- rare fighters: each appears once in a career ---- */
  GL.STARS = [
    { name: "Aemilia Nox", f: 1, or: "italy", cls: "dimachaerus", tr: ["cunning", "stoic"], bio: "Fought masked in private houses for three years. No guest ever learned who was under it." },
    { name: "Brennos", or: "gaul", cls: "crupellarius", tr: ["kind", "stoic"], bio: "Walked away from a rockslide with the rock still on his shoulder. Apologizes when he breaks a shield." },
    { name: "Kallias", or: "greece", cls: "hoplomachus", tr: ["proud", "diligent"], bio: "An Olympic victor who was told that there is no second prize in life either." },
    { name: "Tamsin Red-Hand", f: 1, or: "britannia", cls: "thraex", tr: ["hothead", "loyal"], bio: "Four owners have returned her. None of them asked for the money back." },
    { name: "Juba", or: "numidia", cls: "retiarius", tr: ["showman", "cunning"], bio: "Can throw a net over a sparrow and let it go again unhurt. Does this at dinner." },
    { name: "Decebal's Shadow", or: "dacia", cls: "secutor", tr: ["brutal", "loyal"], bio: "Guarded a king who does not admit to having lost him." },
    { name: "Nitocris", f: 1, or: "egypt", cls: "retiarius", tr: ["devout", "diligent"], bio: "Raised in a temple of Sekhmet. Prays before the bout, and for the other one after it." },
    { name: "Gannicus the Younger", or: "gaul", cls: "dimachaerus", tr: ["showman", "hothead"], bio: "Claims a famous grandfather. Fights as if it were true." },
    { name: "Zenobas", or: "syria", cls: "sagittarius", tr: ["melancholy", "diligent"], bio: "Shot the lamp out of a king's hand, for a bet. The king had not been told about the bet." },
    { name: "Tascova", f: 1, or: "britannia", cls: "essedarius", tr: ["proud", "hothead"], bio: "Her grandmother burned Londinium. She has asked for directions." },
    { name: "Masintha", or: "numidia", cls: "eques", tr: ["showman", "loyal"], bio: "Rides without a bridle, talks to the horse in verse, and is answered." },
    { name: "Old Philon", or: "greece", cls: "laquearius", tr: ["cunning", "kind"], bio: "Forty-four, and has never been hit twice by the same person. Nobody who is tied up hits twice." },
  ];
  /* ---- an arena of your own. Four grades of everything ---- */
  GL.VEN = {
    seat: { name: "Seating", ic: "people", base: 1400, d: "Wood, then stone, then stone that somebody has carved.", fx: (n) => "+" + n * 25 + "% seats" },
    sand: { name: "Sand and cellars", ic: "gate", base: 1200, d: "Lifts, cages, and a floor that drains.", fx: (n) => "+" + n * 5 + "% interest, bouts cost " + n * 6 + "% less" },
    shade: { name: "Awnings and fountains", ic: "sun", base: 1000, d: "Nobody ever left early because of shade.", fx: (n) => "+" + n * 5 + "% interest, and hot days do no harm" },
    boxes: { name: "Boxes for the great", ic: "eagle", base: 1700, d: "Cushions, wine, and people worth sitting next to.", fx: (n) => "+" + n + " influence a week, and box rent" },
    look: { name: "Statues and marble", ic: "column", base: 1300, d: "It should look as if it had always been there.", fx: (n) => "Reputation grows " + n * 20 + "% faster" },
  };
  GL.SEATS = [0, 5000, 12000, 18000, 24000, 50000];
  GL.FORMATS = {
    blunt: { name: "Wooden swords", d: "Families come. Nobody is carried out.", cost: 45, pull: -0.04, rep: 0.6 }, pairs: { name: "Classic pairs", d: "What the poster promises, and nothing else.", cost: 100, pull: 0.04, rep: 1 },
    hunt: { name: "Beast hunts", d: "Dear to feed, and dearer to replace.", cost: 210, pull: 0.12, rep: 1.2 }, troops: { name: "Battle in troops", d: "Three against three, and a great deal of dust.", cost: 270, pull: 0.17, rep: 1.4 },
    myth: { name: "An old story", d: "Hercules, with a real club. The ending has been improved.", cost: 330, pull: 0.21, rep: 1.7, stage: 4 },
    champ: { name: "Night of champions", d: "Known names, by torchlight.", cost: 460, pull: 0.29, rep: 2.2, stage: 5 }, sea: { name: "Sea battle", d: "Fill it with water. Add ships. Do not ask what it costs.", cost: 900, pull: 0.46, rep: 3.6, stage: 6 },
  };
  GL.TICKETS = [["Free", 0, 0.16], ["Cheap", 0.065, 0.02], ["Fair", 0.115, -0.07], ["Dear", 0.18, -0.2]];
  GL.CRIERS = [["Nobody", 0, 0], ["A loud cousin", 15, 0.04], ["A trained herald", 45, 0.09], ["Florus, the voice of Campania", 110, 0.16]];
  /* what you can give a city. Each stands in its streets for good, brings a few more people to your arena there, and a little influence every week */
  GL.GIFTS = {
    fount: { n: "A fountain", a: "a fountain", d: "Clean water at the end of a dusty street.", cost: 5000, ic: "drop", fx: { fame: 15, inf: 6, fac: { plebs: 6 } }, say: "Forty children test it at once. It works." },
    grain: { n: "A grain store", a: "a grain store", d: "So that a late ship does not mean an empty bowl.", cost: 11000, ic: "bowl", fx: { fame: 20, inf: 8, human: 8, fac: { plebs: 14 } }, say: "An old woman puts her hand on the door, and keeps it there for a while." },
    school: { n: "A school for children", a: "a school for children", d: "The kind with tablets. Not the kind with swords.", cost: 20000, ic: "scroll", fx: { rep: 15, inf: 10, human: 10 }, say: "The first word they learn to write is your name. They spell it four different ways." },
    shrine: { n: "A temple", a: "a temple", d: "For the gods who were watching, and for the ones who looked away.", cost: 38000, ic: "column", fx: { fame: 40, rep: 25, inf: 16 }, say: "The priests argue for a week about which god it belongs to. The pigeons do not wait." },
    colossus: { n: "A golden giant", a: "a golden giant", d: "You, but taller.", cost: 90000, ic: "sun", fx: { fame: 160, rep: 50, inf: 25 }, say: "Ships can see it. You walk past quickly, and look at your feet, and then you go back and look." },
  };
  /* the people who work in an arena, by the week */
  GL.FOLK = {
    medic: { n: "A gate surgeon", d: "Your own fighters are hurt much less often on market days.", cost: 22, ic: "heal" }, band: { n: "Horn and water organ", d: "Every bout has a tune. The name of the arena grows faster.", cost: 32, ic: "star" },
    usher: { n: "Ushers with sticks", d: "Nobody climbs the wall any more. 8% more at the gate.", cost: 18, ic: "gate" }, poet: { n: "A writer of shows", d: "People tire of the same show only half as fast.", cost: 26, ic: "scroll" },
  };
  /* what the town asks for, and who does the asking */
  GL.ASKS = [["The bakers' guild", "has saved for a year"], ["The harbor master", "has a birthday, and will not say which"], ["The priests of Mars", "had a dream about it, all of them, on the same night"], ["The town council", "voted on it, and nobody was hurt"], ["A rich widow", "would like to see it once before she dies, and again after that"], ["The fullers", "have washed everybody's clothes for the occasion"]];
  /* where the other owners have rings of their own */
  GL.RINGS = {
    neronian: { c: "capua", n: "The Old Ring in Capua" }, suranus: { c: "pompeii", n: "Sura's Ring in Pompeii" }, neptuni: { c: "puteoli", n: "The Harbor Ring in Puteoli" }, syracus: { c: "syracuse", n: "The Quarry in Syracuse" }, gallicus: { c: "nemausus", n: "The Timber Ring in Nemausus" },
    barca: { c: "carthage", n: "The Lion Yard in Carthage" }, artemis: { c: "ephesus", n: "The Garden Ring in Ephesus" }, pharos: { c: "alexandria", n: "The Lighthouse Ring in Alexandria" }, thamesis: { c: "londinium", n: "The Wet Ring in Londinium" },
  };
  GL.CUPS = [{ name: "Town cup", prize: 600, pull: 1.5, rep: 3 }, { name: "Provincial cup", prize: 2000, pull: 2, rep: 6 }, { name: "The great purse", prize: 6500, pull: 2.8, rep: 12, stage: 6 }];
  /* ---- how each owner bids: nerve (how far past the sensible price), pace (how quickly), and what they say ---- */
  GL.BIDDERS = {
    def: { nerve: 1, pace: 0.5, up: ["{l} lifts one finger.", "{l} nods to the crier."], out: ["{l} looks at the ceiling.", "{l} shakes his head."] },
    hard: { nerve: 1.15, pace: 0.7, up: ["{l} bids before the crier has finished.", "{l} says the number without looking up."], out: ["{l} snaps a stylus in two.", "{l} pretends to have come for the wine."] },
    sly: { nerve: 0.95, pace: 0.35, up: ["{l} waits, and waits, and raises a hand.", "{l} whispers to a slave, who bids."], out: ["{l} smiles, as if that had been the plan.", "{l} makes a small mark on a tablet."] },
    vain: { nerve: 1.25, pace: 0.6, up: ["{l} stands up to bid, so that everybody can see the toga.", "{l} bids, and looks round for applause."], out: ["{l} announces that the fighter has bad teeth.", "{l} sits down slowly."] },
  };
  GL.STAFF.manager = { name: "Steward", icon: "scroll", wage: 55, desc: "Keeps the accounts, renews contracts in time, and sends tired fighters to bed." };
  Object.assign(GL.TRAITS, {
    joker: { name: "Joker", d: "The yard is louder with this one in it, and better.", ai: { show: 0.25 }, mods: { furor: 0.05 }, mood: 4, bond: 1.6 }, ambitious: { name: "Ambitious", d: "Has a plan, and you are a step in it.", ai: { aggro: 0.1 }, mods: { favor: 0.04 }, tr: 1.12, loyal: 0.75 },
    superstitious: { name: "Superstitious", d: "Reads the birds. Argues with them.", ai: { guard: 0.05 }, mods: { crit: 0.02, woundRes: 0.05 }, mood: -1 }, patient: { name: "Patient", d: "Would wait for a glacier.", ai: { patience: 0.35, parry: 0.12, aggro: -0.1 }, mods: { parryWin: 0.12 } },
  });
  Object.assign(GL.TRAITS, {
    generous: { name: "Generous", d: "Owns nothing for longer than a day.", ai: { show: 0.1 }, mods: { favor: 0.04 }, mood: 2, bond: 1.5 }, jealous: { name: "Jealous", d: "Knows exactly what everybody else was paid.", ai: { aggro: 0.15 }, mods: { dmg: 0.03 }, bond: 0.6, loyal: 0.85 },
    stubborn: { name: "Stubborn", d: "Has been told to fall down before, and by bigger men.", ai: { guard: 0.1, patience: 0.1 }, mods: { poiseRes: 0.1 }, tr: 0.92, loyal: 1.2 }, dreamer: { name: "Dreamer", d: "Looks at clouds. Sees the opening before you do.", ai: { patience: 0.15, trick: 0.1 }, mods: { crit: 0.03 }, mood: 1 },
    restless: { name: "Restless", d: "Has never finished a night's sleep or a sentence.", ai: { aggro: 0.15, dodge: 0.15, patience: -0.2 }, mods: { stRegen: 0.06 }, tr: 1.05 }, tidy: { name: "Tidy", d: "Folds the loincloth. Folds yours.", ai: { guard: 0.1, parry: 0.06 }, mods: { woundRes: 0.08 }, tr: 1.06 },
  });
  GL.TRAIT_IDS = Object.keys(GL.TRAITS);
  const seed = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  /* the past belongs to the person, so it is worked out from who they are and never has to be saved */
  GL.pastOf = (f) => { const r = U.make(seed(f.id + f.name)); return [Math.floor(r() * GL.PASTS.length), Math.floor(r() * GL.QUIRKS.length)]; };
  GL.past = (f) => { if (f.bio) return f.bio; const r = U.make(seed(f.id + f.name)); return GL.PASTS[Math.floor(r() * GL.PASTS.length)] + ". " + GL.QUIRKS[Math.floor(r() * GL.QUIRKS.length)].replace(/^./, (c) => c.toUpperCase()) + "."; };
  GL.idSeed = seed;
})(globalThis.GL);
