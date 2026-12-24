/* Gladiator · data/arts.js: fighting styles taught by masters, arena conditions, what a crowd shouts for, and the
   plans an opponent can follow. Styles change what the same six buttons do; the engine reads tech flags. */
(function (GL) {
  "use strict";
  const has = (c) => (G) => G.st.wins >= c;
  /* city and who: where it is taught. need: [text, test]. tech: read by the engine. trick: what is new, in one line */
  GL.ARTS = {
    capuan: { name: "Capuan Drill", who: "Hamilcar Maro", city: "capua", cost: 0, mods: { stRegen: 0.04 }, tech: {}, d: "What every beginner learns at the post: breathe, step, strike, breathe.", trick: "Breath returns a little sooner.", col: "#8a5a2a" },
    tide: { name: "The Tide", who: "Zosime of Puteoli", city: "puteoli", cost: 900, need: ["Win 3 bouts", has(3)], mods: { stCost: -0.08 }, tech: { tide: 1 }, d: "Come in, go out, come in again. Fishermen fight as the sea does, and the sea is never out of breath.", trick: "The last strike of a chain costs no breath and drives them back.", col: "#1f6a7a" },
    doric: { name: "Doric Wall", who: "Archias", city: "syracuse", cost: 1400, need: ["Block or parry 25 blows", (G) => (G.st.guards || 0) + G.st.parries >= 25], mods: { drainRes: 0.12, poiseRes: 0.1 }, tech: { wall: 1 }, d: "Archias talks about Thermopylae until you hold the shield properly, just to make him stop.", trick: "After you block three blows, your next strike cannot be stopped.", col: "#294a7a" },
    vesuvian: { name: "Vesuvian Temper", who: "Numerius Sura's old doctor", city: "pompeii", cost: 1600, need: ["Win 8 bouts", has(8)], mods: { heavy: 0.1 }, tech: { rage: 1 }, d: "A style for people who have been hit already. It gets better the worse things go.", trick: "Below half health you strike faster and harder.", col: "#a3321f" },
    hare: { name: "The Hare", who: "Vercatus", city: "nemausus", cost: 2000, need: ["Dodge 20 blows", (G) => (G.st.dodges || 0) >= 20], mods: { dodgeCost: -0.15 }, tech: { hare: 1 }, d: "The big men of Nemausus invented it, after a small one had beaten all of them.", trick: "A strike straight out of a dodge is always a critical hit.", col: "#3c5a2a" },
    desert: { name: "Desert Wind", who: "Himilis", city: "carthage", cost: 2200, need: ["Win a beast hunt", (G) => (G.st.hunts || 0) >= 1], mods: { speed: 0.04 }, tech: { sand: 1 }, d: "Not honorable. Himilis has buried a great many honorable men.", trick: "Taunt becomes a handful of sand in the eyes at close range.", col: "#b07a24" },
    legion: { name: "Legion Step", who: "Decimus Pertax", city: "londinium", cost: 1800, need: ["Reach level 8", (G) => G.me.lvl >= 8], mods: { poise: 0.12 }, tech: { step: 1 }, d: "One foot, then the other, and nobody in the front rank steps back. Ever.", trick: "Heavy blows cannot be interrupted, and closing strikes break a guard.", col: "#5a5a5a" },
    mirror: { name: "Mirror of Artemis", who: "Doctora Thessala", city: "ephesus", cost: 3200, need: ["Parry 30 blows", (G) => G.st.parries >= 30], mods: { parryWin: 0.18 }, tech: { mirror: 1 }, d: "She teaches it with a real mirror. You spend the first day being hit by yourself.", trick: "The blow after a parry throws them to the ground.", col: "#6a4b8a" },
    serpent: { name: "Lighthouse Serpent", who: "Nefer of the Lighthouse", city: "alexandria", cost: 3600, need: ["Fool 10 opponents with a feint", (G) => (G.st.feints || 0) >= 10], mods: { crit: 0.03 }, tech: { snake: 1 }, d: "Half of it is theatre. The other half happens while you are watching the theatre.", trick: "Feints are free, and the strike after one lands far harder.", col: "#b8912a" },
    imperial: { name: "Imperial Finish", who: "Procurator Laetus", city: "rome", cost: 5200, need: ["Reach level 18", (G) => G.me.lvl >= 18], mods: { favor: 0.12, spDmg: 0.08 }, tech: { imperial: 1 }, d: "The Emperor's school does not teach you how to win. It teaches you how to be seen winning.", trick: "Finishers refill your breath, and every knockdown fills the gold bar.", col: "#7a1f4a" },
  };
  GL.ART_IDS = Object.keys(GL.ARTS);
  /* what the rival schools teach their better fighters */
  const HOUSE = { neptuni: "tide", syracus: "doric", suranus: "vesuvian", gallicus: "hare", barca: "desert", thamesis: "legion", artemis: "mirror", pharos: "serpent", magnus: "imperial" };
  GL.artOf = (f) => (GL.ARTS[f.art] ? f.art : f.id !== "me" && f.lvl >= 6 && HOUSE[f.house]) || "capuan";

  /* the state of the sand on the day. in: cities where it is usual */
  /* sea: seasons in which it happens (all of them if left out). prep: what you can do about it before you walk out. It halves the trouble */
  GL.CONDS = {
    soft: { name: "Deep sand", ic: "hand", d: "Fresh, deep sand. Everybody is slower, and dodging costs more breath.", in: ["alexandria", "carthage", "puteoli"], prep: { n: "Tie on flat soles", d: "Two bits of board and a strap. You look like a duck.", cost: 6 } },
    sun: { name: "Low sun", ic: "sun", d: "Whoever faces the sun finds parries harder to judge. Dodge past them, and give it back.", in: ["syracuse", "carthage", "capua", "pompeii", "rome"], prep: { n: "Ash under the eyes", d: "It takes the edge off the glare. You look as if you had been crying in a chimney.", cost: 2 } },
    wind: { name: "Hard wind", ic: "arrow", d: "Gusts push everybody about, and a blow struck with the wind behind it lands harder. Watch the flags.", in: ["puteoli", "londinium", "ephesus", "nemausus", "syracuse"], prep: { n: "Lead in the belt", d: "Four fishing weights. The fishmonger wants them back.", cost: 5 } },
    heat: { name: "Great heat", ic: "flame", d: "Breath comes back slowly. Do not waste it.", in: ["alexandria", "carthage", "syracuse", "rome", "capua", "pompeii"], sea: ["Summer"], prep: { n: "A wet cloth under the helmet", d: "The boy with the bucket pours the rest down your back, and runs.", cost: 2 } },
    slick: { name: "Wet ground", ic: "drop", d: "Dodges slide further. A heavy blow that misses leaves you stumbling.", in: ["londinium", "nemausus"], prep: { n: "New nails in your sandals", d: "Eleven in each. They click on the stone, and you feel two fingers taller.", cost: 8 } },
    mud: { name: "Mud", ic: "drop", d: "It rained all night. Feet are heavy, running in is slow, and whoever goes down is slow to get up.", in: ["londinium", "nemausus", "rome", "capua", "puteoli"], sea: ["Autumn", "Winter", "Spring"], prep: { n: "Fight barefoot", d: "Toes hold better than leather. It is also extremely cold.", cost: 0 } },
    cold: { name: "Bitter cold", ic: "eye", d: "Stiff at first: for a while breath comes back slowly. Once you are warm it comes back faster than on any other day.", in: ["londinium", "nemausus", "rome", "capua"], sea: ["Winter"], prep: { n: "Run ten times round the wall", d: "Maro's cure for winter. By the tenth you are steaming like soup.", cost: 0 } },
    mist: { name: "Morning mist", ic: "eye", d: "They cannot see you coming, and you cannot see them. A blow at the end of a run does a third more, whoever strikes it.", in: ["londinium", "nemausus", "puteoli", "rome"], sea: ["Autumn", "Winter", "Spring"], prep: { n: "Take off the visor, and listen", d: "You hear them breathe before you see them. A run at you loses half of its surprise.", cost: 0 } },
  };
  /* what can happen in that city at that time of year */
  GL.condsAt = (city, day) => { const s = GL.U.date(day).season; return Object.keys(GL.CONDS).filter((k) => GL.CONDS[k].in.includes(city) && (!GL.CONDS[k].sea || GL.CONDS[k].sea.includes(s))); };
  /* what the stands shout for in the middle of a bout */
  GL.WISHES = {
    parry: ["Turn a blade!", "Raise your guard late, and parry"], fin: ["Knock them down!", "Two strikes, then Heavy"], dodge: ["Make them miss!", "Dodge just as they strike"], brk: ["Open that guard!", "Break a raised guard"],
    special: ["Show us your best!", "Use your special"], taunt: ["Play to us!", "Taunt, when it is safe"], feint: ["Fool them!", "Start a Heavy, then tap Guard"], heavy: ["Hit them properly!", "Land a heavy blow"], dash: ["Run them down!", "Run in, and strike"],
  };
  /* how an opponent means to win, and what it does to the numbers of the combat brain */
  GL.PLANS = {
    rush: { name: "Attacks without pause", d: { aggro: 0.35, patience: -0.3, guard: -0.12 }, for: ["secutor", "dimachaerus", "crupellarius"], tr: ["hothead", "brutal"] },
    wall: { name: "Hides behind the shield", d: { aggro: -0.15, guard: 0.35, patience: 0.2, dodge: -0.1 }, for: ["murmillo", "hoplomachus"], tr: ["stoic", "loyal"] },
    counter: { name: "Waits for your mistake", d: { aggro: -0.3, patience: 0.35, parry: 0.16, guard: 0.1 }, for: ["hoplomachus", "thraex"], tr: ["cunning", "stoic"] },
    skirmish: { name: "Darts in and out", d: { aggro: 0.05, dodge: 0.28, guard: -0.15 }, for: ["retiarius", "thraex"], tr: ["nervous", "kind"] },
    bully: { name: "Breaks your guard", d: { aggro: 0.2, trick: 0.25 }, for: ["murmillo", "secutor"], tr: ["brutal", "greedy"] },
    trick: { name: "Fights with tricks", d: { trick: 0.45, dodge: 0.1 }, for: ["retiarius", "dimachaerus"], tr: ["cunning", "showman"] },
    show: { name: "Plays to the crowd", d: { show: 0.5, aggro: 0.1 }, for: [], tr: ["showman", "proud"] },
    last: { name: "Has nothing left to lose", d: { aggro: 0.55, patience: -0.45, guard: -0.25, dodge: 0.05 }, for: [], tr: [], w: 0 },
  };
  GL.HABIT = { light: "your strikes", heavy: "your heavy blows", bash: "your kicks", dodge: "your dodges", guard: "your guard" };
})(globalThis.GL);
