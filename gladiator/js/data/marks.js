/* Gladiator · data/marks.js: what the famous are famous for, and what an editor pays extra for. The engine reads the moves; nothing here touches the page. */
(function (GL) {
  "use strict";
  const m = (n, w, a, r, d, o = {}) => ({ n, w, a, r, d, rc: 1.08, p: 22, l: 40, k: /thrust|poke|lunge|rush/.test(n) ? "thrust" : /bash|ram|kick/.test(n) ? "bash" : "slash", armor: 1, ...o });
  /* one signature each: name, what it looks like, how to answer it, and the blows themselves. cd: seconds between two of them; rg: from how far they start */
  GL.SIGNS = {
    ferox: { name: "Raven's Beak", d: "A high cut that wants your shield up, and a thrust underneath it.", tip: "Do not raise the shield early. Dodge the second blow.", cd: 13, rg: 40, seq: [m("over", 0.46, 0.12, 0.05, 0.9, { breaks: 1 }), m("thrust", 0.18, 0.1, 0.4, 1.5, { l: 60 })] },
    bato: { name: "Fisherman's Luck", d: "Two quick jabs and a stumble that lands anyway.", tip: "Step back and let him stumble.", cd: 16, rg: 30, seq: [m("poke", 0.24, 0.1, 0.08, 0.7), m("poke", 0.16, 0.1, 0.08, 0.7), m("lunge", 0.3, 0.12, 0.5, 1.1, { l: 90 })] },
    achillia: { name: "Two Moons", d: "Both swords cross, open, and cross again.", tip: "Parry the first crossing. The second never comes.", cd: 12, rg: 40, seq: [m("cross", 0.34, 0.12, 0.06, 1), m("spin", 0.1, 0.13, 0.05, 0.8, { aoe: 1 }), m("cross", 0.16, 0.12, 0.42, 1.3)] },
    orcus: { name: "The Closed Door", d: "He walks through whatever is in front of him.", tip: "No shield stops it. Be somewhere else.", cd: 12, rg: 170, seq: [m("ram", 0.36, 0.4, 0.04, 0.6, { rcAbs: 76, l: 270, breaks: 1, push: 80 }), m("over", 0.3, 0.14, 0.5, 2.2, { unblock: 1, p: 50 })] },
    murranus: { name: "The Tanner's Hammer", d: "One blow, raised so slowly that you have time to be afraid of it.", tip: "He cannot be stopped. He can be dodged.", cd: 14, rg: 20, seq: [m("over", 0.86, 0.15, 0.6, 3, { unblock: 1, kd: 1, p: 99, rc: 1.14 })] },
    priscus: { name: "Even Match", d: "Shield, point, point. Verus taught him the last one.", tip: "Block the first two with your weight low, and parry the third.", cd: 12, rg: 40, seq: [m("bash", 0.24, 0.1, 0.05, 0.5, { rcAbs: 78, p: 24 }), m("thrust", 0.18, 0.1, 0.06, 1.1), m("thrust", 0.2, 0.1, 0.4, 1.5, { l: 60 })] },
    verus: { name: "The Answer", d: "Hook left, hook right, and then he is above you.", tip: "The leap goes over shields. Dodge through him.", cd: 12, rg: 50, seq: [m("hook", 0.24, 0.12, 0.05, 0.9), m("back", 0.16, 0.12, 0.05, 0.9), m("leap", 0.24, 0.22, 0.42, 1.7, { l: 120, hop: 1, unblock: 1 })] },
    hermes: { name: "Three Arms", d: "Spear, sword and dagger, all with the same weapon.", tip: "Each blow comes sooner than the last. Give ground.", cd: 11, rg: 50, seq: [m("poke", 0.3, 0.11, 0.05, 1), m("back", 0.17, 0.11, 0.05, 1), m("lunge", 0.13, 0.12, 0.44, 1.6, { l: 80 })] },
    carpophorus: { name: "Lion's Leap", d: "He learned it from the lion. The lion had no further use for it.", tip: "He lands where you were. Do not be there.", cd: 11, rg: 180, seq: [m("leap", 0.36, 0.26, 0.5, 2.4, { l: 210, hop: 1, kd: 1, p: 70 })] },
    amazon: { name: "Halicarnassus", d: "A rush, a cut and an overhead. Achillia has seen it once.", tip: "The rush is the bait. Keep your guard for the overhead.", cd: 12, rg: 130, seq: [m("rush", 0.28, 0.16, 0.05, 0.9, { l: 150 }), m("slash", 0.18, 0.12, 0.05, 0.9), m("over", 0.26, 0.14, 0.46, 1.8)] },
    celadus: { name: "The Sigh", d: "A turn on the heel, for the ladies in the top rows, with a sword at the end of it.", tip: "He looks at the stands first. Hit him then.", cd: 13, rg: 40, seq: [m("spin", 0.5, 0.14, 0.05, 1, { aoe: 1 }), m("hook", 0.18, 0.12, 0.5, 1.5)] },
    triton: { name: "Undertow", d: "A long thrust that pulls you in, and another that is waiting.", tip: "Dodge toward him. The trident is useless up close.", cd: 12, rg: 90, seq: [m("poke", 0.34, 0.14, 0.05, 0.8, { rc: 1.28, push: -110 }), m("lunge", 0.22, 0.13, 0.46, 1.7, { l: 70 })] },
    vercass: { name: "Falling Oak", d: "He falls on you on purpose. The whole of him.", tip: "The ground shakes a long way round him. Go further.", cd: 14, rg: 30, seq: [m("over", 0.7, 0.16, 0.62, 2.1, { aoe: 1, kd: 1, p: 99, rcAbs: 118, quake: 1 })] },
    nefer: { name: "Dance of the Mask", d: "Four steps, four cuts, and you will remember only the mask.", tip: "Parry any one of them and the dance is over.", cd: 11, rg: 60, seq: [m("slip", 0.22, 0.1, 0.04, 0.6), m("back", 0.12, 0.1, 0.04, 0.6), m("slip", 0.12, 0.1, 0.04, 0.6), m("cross", 0.18, 0.12, 0.42, 1.4)] },
    leonid: { name: "The Hot Gates", d: "The shield makes a gap, and the spear goes through it.", tip: "Do not stand behind a shield. Leonidas is behind his.", cd: 12, rg: 60, seq: [m("bash", 0.26, 0.1, 0.06, 0.5, { rcAbs: 80, breaks: 1, p: 30 }), m("lunge", 0.24, 0.13, 0.48, 1.9, { l: 90 })] },
    albus: { name: "The Ditch", d: "Sand in the eyes, then iron. He calls it digging.", tip: "Stay out of arm's reach when his hand goes down.", cd: 15, rg: 90, seq: [{ n: "throw", w: 0.24, a: 0.08, r: 0.06, d: 0, rcAbs: 0, p: 0, l: 0, k: "sand" }, m("thrust", 0.22, 0.12, 0.44, 1.7, { l: 90 })] },
    bebryx: { name: "Dismounted Salute", d: "A long step, a draw cut, and the same cut again on its way home.", tip: "He turns his shoulder first. That is your moment.", cd: 13, rg: 110, seq: [m("rush", 0.3, 0.16, 0.05, 0.8, { l: 140 }), m("slash", 0.18, 0.12, 0.06, 1), m("back", 0.2, 0.13, 0.46, 1.5, { l: 60 })] },
    mansuetus: { name: "A Shield for Venus", d: "Three steps forward behind the shield, and at the third one it is your turn.", tip: "He goes straight. Go sideways.", cd: 13, rg: 90, seq: [m("bash", 0.28, 0.12, 0.05, 0.4, { rcAbs: 82, push: 60, p: 24 }), m("bash", 0.18, 0.12, 0.05, 0.4, { rcAbs: 84, push: 60, p: 24 }), m("thrust", 0.2, 0.11, 0.46, 1.8, { l: 80 })] },
    scylax: { name: "Off the Pole", d: "He runs as if there were horses under him, and jumps as if there were not.", tip: "He cannot turn in the air. Dodge, then turn round.", cd: 12, rg: 170, seq: [m("rush", 0.26, 0.16, 0.04, 0.6, { l: 130 }), m("leap", 0.2, 0.24, 0.5, 2, { l: 130, hop: 1, unblock: 1 })] },
    ino: { name: "The Sponge Knife", d: "Low, low, and then along the ribs.", tip: "Keep the guard down with her. The last one can be parried.", cd: 11, rg: 50, seq: [m("thrust", 0.22, 0.09, 0.04, 0.8), m("hook", 0.12, 0.1, 0.04, 0.8), m("slash", 0.18, 0.11, 0.42, 1.5, { l: 80, bleed: 1 })] },
    abgar: { name: "Nine Years on the River", d: "Three arrows on the string at once, one after another, and a fourth that he meant.", tip: "Keep moving across his line. The fourth goes through a shield.", bow: 1, cd: 13, rg: 330, seq: [m("loose", 0.4, 0.06, 0.05, 0.75, { k: "arrow" }), m("loose", 0.16, 0.06, 0.05, 0.75, { k: "arrow" }), m("loose", 0.16, 0.06, 0.08, 0.75, { k: "arrow" }), m("drawn", 0.5, 0.06, 0.44, 1.7, { k: "arrow", breaks: 1, hv: 1 })] },
    myrtilus: { name: "Taken In", d: "He measures you with the crescent, pins the shield, and cuts.", tip: "Do not let him have the shield. Step back at the first touch.", cd: 13, rg: 40, seq: [m("bash", 0.26, 0.11, 0.05, 0.6, { rcAbs: 80, breaks: 1, p: 26 }), m("hook", 0.17, 0.11, 0.05, 0.9), m("cross", 0.2, 0.13, 0.48, 1.7, { bleed: 1 })] },
  };
  /* the signature a fighter was born with, or the one they have taken from somebody and wear as their special */
  /* the one rival who grows up beside you goes home after every meeting and works on something meant for you alone */
  GL.RIVAL_SIGNS = [
    { name: "What You Taught Me", d: "Your own first cut, given back to you twice, and then the shoulder.", tip: "You know the first two. Block them, and dodge the shoulder.", cd: 13, rg: 50, seq: [m("slash", 0.32, 0.12, 0.05, 0.9), m("back", 0.15, 0.12, 0.05, 0.9), m("bash", 0.24, 0.12, 0.5, 1.1, { rcAbs: 82, breaks: 1, push: 90 })] },
    { name: "Every Night Since", d: "One leap, practiced in the dark against a post with your name on it.", tip: "The leap goes where you stood. Dodge late, then punish it.", cd: 13, rg: 170, seq: [m("leap", 0.42, 0.26, 0.55, 2.2, { l: 200, hop: 1, kd: 1 })] },
    { name: "The Empty Hand", d: "A blow that is not there, and one that is.", tip: "Do not answer the first movement. Wait for the second.", cd: 12, rg: 50, seq: [m("over", 0.4, 0.06, 0.04, 0.3), m("thrust", 0.2, 0.11, 0.5, 1.8, { l: 90 })] },
  ];
  /* six famous pairs, who have fought beside each other long enough to finish each other's blows. Beat them in this order */
  GL.DUOS = [
    { id: "ditch", who: ["murranus", "albus"], name: "The Hammer and the Ditch", d: "One digs the hole and the other knocks you into it. Watch the hand with the sand." },
    { id: "sigh", who: ["celadus", "triton"], name: "The Sigh and the Drowned", d: "The whole top row has come for Celadus. While they look at him, nobody looks at the net." },
    { id: "oak", who: ["leonid", "vercass"], name: "The Oak and the Last Spartan", d: "They have beaten each other four times, and drunk to it every time. Tonight they are thirsty." },
    { id: "mask", who: ["amazon", "nefer"], name: "The Queen and the Mask", d: "Neither will say who asked the other. They have not exchanged one word, and they do not need to." },
    { id: "hunter", who: ["carpophorus", "hermes"], name: "The Hunter and the Master", d: "One has killed every beast there is. The other has beaten every man. They have been arguing about which is harder." },
    { id: "match", who: ["priscus", "verus"], name: "The Most Even Match in Rome", d: "Nobody could ever choose between them, so nobody has thought of putting them on the same side. Until today." },
  ];
  GL.signOf = (f) => (f && (GL.SIGNS[f.id] || (f.rival && GL.G && GL.G.riv && GL.G.riv.id === f.id && GL.G.riv.w + GL.G.riv.l > 0 ? GL.RIVAL_SIGNS[(GL.G.seed + GL.G.riv.n) % 3] : null))) || null;
  GL.specialOf = (f, cls) => (f && f.sig && GL.SIGNS[f.sig] ? { ...GL.SIGNS[f.sig], desc: GL.SIGNS[f.sig].d, id: f.sig, own: 1 } : GL.CLASSES[cls || f.cls].special);

  /* worth paying extra for. t(out, match) reads the finished bout */
  GL.FEATS = [
    { id: "clean", name: "Untouched", d: "You left with hardly a scratch.", t: (o) => o.hp > 0.92 },
    { id: "swift", name: "Before the wine was poured", d: "It was over in under twenty-five seconds.", t: (o, m) => o.time < 25 && m.type !== "blood" },
    { id: "wall", name: "Four blades turned", d: "You parried four blows or more.", t: (o) => o.stats.parry >= 4 },
    { id: "ghost", name: "Never where they struck", d: "You slipped five blows or more.", t: (o) => o.stats.dodge >= 5 },
    { id: "edge", name: "Back from the river", d: "You won from the very edge of defeat.", t: (o) => o.low < 0.18 && o.hp > 0 },
    { id: "arts", name: "All the arts", d: "You landed six different kinds of blow.", t: (o) => (o.used || 0) >= 6 },
    { id: "loved", name: "The stands are yours", d: "The crowd's favor reached ninety.", t: (o) => o.favor >= 90 },
    { id: "eye", name: "A butcher's eye", d: "Four critical hits.", t: (o) => o.stats.crit >= 4 },
  ];
  GL.GRADES = ["A plain win", "A good win", "A fine win", "A famous win", "A win they will paint on walls"];
})(globalThis.GL);
