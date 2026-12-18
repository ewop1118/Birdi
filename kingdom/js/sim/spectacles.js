/* Sovereign · sim/spectacles.js
   The little surprises that make a realm feel lived in. None of them asks anything of the player;
   each changes something small and real, and each is rare enough to be noticed:
   - every town keeps a feast of its own, set by its trade and the season: the Blessing of the Boats
     in a fishing village, the Lantern Wake of the miners, the Michaelmas Fair of the merchants,
     Harvest Home in farming country, the Tourney in garrison towns and Crown Day in a capital.
     A prosperous town keeps it with music and bunting (happiness, a little trade); a poor one
     barely marks it. The town is hung with bunting on the map and the streets fill.
   - a royal procession rides out from the capital to one of the ruler's towns, banners up, and
     is seen on the roads; the town it reaches is gladdened and the crown's standing grows.
   - an envoy of a friendly realm rides to the capital with gifts.
   - foreign ships tie up at a harbour to trade, and ride at its quay for a few days.
   - a famous visitor comes to court: a troubadour, a master mason, a scholar, a pilgrim abbot.
   - towns that grow past a milestone are written into the chronicle. */
import { deed } from "./bynames.js";
import { G, K, ST, PK, PC, chron, notify, atWar, inWar, kname, emit, rulerTitle, monthOf, yearOf, cname } from "./state.js";
import { dist } from "../core/util.js";
import { personName } from "../data/names.js";
import { RES_INFO } from "../data/defs.js";
import { addMod, income } from "./economy.js";
import { has, townCharacter } from "./city.js";
import { spawnCaravan } from "./caravans.js";
import { remK } from "./diplomacy.js";
import { legit, renown } from "./adventure.js";

/* The feast each kind of town keeps, in which season, and how it is told. */
const FEASTS = {
  fishing: { season: 0, name: "the Blessing of the Boats", icon: "⛵",
    rich: (n) => `In ${n} the priest walks the quay with holy water and the boats put out together, hung with garlands. Tonight there is herring and ale for anyone who sits down.`,
    poor: (n) => `The boats of ${n} are blessed as custom demands, but half of them are laid up for want of nets. It is a quiet day on the quay.` },
  mining: { season: 3, name: "the Lantern Wake", icon: "🏮",
    rich: (n) => `The miners of ${n} carry their lamps up from the pits and set them in every window, one for each man the hill has taken. Then they drink to the living until dawn.`,
    poor: (n) => `In ${n} a few lanterns burn for the dead of the pits. There is not much to drink to this year.` },
  military: { season: 1, name: "the Summer Tourney", icon: "🏇",
    rich: (n) => `The lists are raised outside ${n} and young squires break lances before a crowd of hundreds. The garrison takes the purse, as it does most years.`,
    poor: (n) => `A tourney is held at ${n}, after a fashion: two knights, one lame horse and a crowd of boys.` },
  trade: { season: 2, name: "the Michaelmas Fair", icon: "🎪",
    rich: (n) => `Merchants from three realms crowd into ${n} for the Michaelmas Fair. Cloth, spice, horses and gossip change hands, and the tolls fill the town chest.`,
    poor: (n) => `The Michaelmas Fair comes to ${n}, but only the local men set up stalls. Buyers are few.` },
  farming: { season: 2, name: "Harvest Home", icon: "🌾",
    rich: (n) => `The last sheaf is brought into ${n} on a garlanded cart. There is a feast in the barn, a fiddler, and dancing till the candles gutter.`,
    poor: (n) => `${n} brings in a thin harvest. The last sheaf is carried home, but nobody has the heart for dancing.` },
  seat: { season: 1, name: "the Feast of the House", icon: "🍖",
    rich: (n) => `The lord's household keeps its feast day at ${n}: oxen roast in the castle yard, the gates stand open, and every tenant is fed at the lord's table.`,
    poor: (n) => `The feast of the house is kept at ${n} with a single ox and a short grace. Times are lean.` },
  capital: { season: 1, name: "Crown Day", icon: "👑",
    rich: (n) => `${n} keeps Crown Day: the bells ring from every tower, the court rides through streets hung with banners, and bread is thrown to the crowd from the castle gate.`,
    poor: (n) => `${n} marks Crown Day with a mass and a short procession. The crowd is thin and quiet.` },
};
export function feastOf(st) {
  const k = K(st.owner);
  const cap = k && k.capital === st.id;
  const kind = cap ? (k.minor ? "seat" : "capital") : townCharacter(st);
  const F = FEASTS[kind] || FEASTS.farming;
  // the day of the feast inside its season is fixed for each town, so it comes round every year
  const day = F.season * 90 + ((st.id * 37 + 11) % 80) + 5;
  return { kind, ...F, day };
}
export const festival = (sid) => (G.s.fests || []).find((f) => f.sid === sid);
export const visitors = (sid) => (G.s.visits || []).filter((v) => v.sid === sid);

const mine = () => G.s.settlements.filter((st) => st.owner === G.s.player.kid && st.occ == null);
const DAYS_YEAR = 360;
// "the Kingdom of Roulon", but plain "Venmark"
const the = (n) => (/^[A-Z][\w-]* of /.test(n) ? "the " + n : n);

export function dailySpectacles() {
  const s = G.s, rng = G.rng;
  s.fests = (s.fests || []).filter((f) => f.until > s.day);
  s.visits = (s.visits || []).filter((v) => v.until > s.day);
  const doy = s.day % DAYS_YEAR;
  // ---- the feasts of the towns
  for (const st of s.settlements) {
    if (st.siege || st.occ != null || st.pop < 120) continue;
    const F = feastOf(st);
    if (F.day !== doy) continue;
    const wealth = (st.prosperity || 50) / 100;
    const rich = wealth > 0.38 && !st.starving && (st.unrest || 0) < 45;
    s.fests.push({ sid: st.id, kind: F.kind, name: F.name, icon: F.icon, rich, until: s.day + (rich ? 4 : 2) });
    addMod(st, "happy", rich ? 4 : 1, rich ? 90 : 30, F.name);
    if (rich) addMod(st, "trade", 0.12, 10, F.name);
    if (rich && wealth > 0.62) deed(st.owner, "feasts"); // only a splendid feast makes a name
    if (st.owner === s.player.kid) { notify(`${F.icon} ${(rich ? F.rich : F.poor)(st.name)}`, rich ? "good" : "info", { sid: st.id }); tally(rich ? "feasts" : "leanFeasts"); }
  }
  // ---- a ship from abroad at one of the player's harbours
  if (rng.chance(1 / 150)) {
    const ports = mine().filter((st) => st.coastal && (has(st, "harbor") || has(st, "docks")) && !st.blockaded && !visitors(st.id).length && !(st.lastShip > s.day - 120));
    const port = rng.pick(ports);
    const from = port && rng.pick(s.kingdoms.filter((k) => k.alive && !k.pirate && !k.rebel && k.id !== s.player.kid && !atWar(k.id, s.player.kid) && s.settlements.some((o) => o.owner === k.id && o.coastal)));
    if (port && from) {
      const res = rng.pick(["luxury", "wood", "iron", "naval", "livestock", "food"]);
      const v = Math.round(60 + port.pop / 40);
      s.visits.push({ sid: port.id, kid: from.id, res, until: s.day + 8 });
      port.lastShip = s.day;
      port.stock[res] = (port.stock[res] || 0) + 25;
      income(PK(), "Trade", v);
      notify(`⚓ A cog out of ${from.name.replace(/^(Kingdom|Duchy|County|Jarldom|Crown|Republic|Principality|Emirate|Grand Duchy) of /, "") } ties up at the quay of ${port.name}, low in the water with ${RES_INFO[res].name.toLowerCase()}. Her master pays the harbour dues (+${v} gold) and the alehouses fill with strange accents.`, "good", { sid: port.id });
    }
  }
}

export function monthlySpectacles() {
  const s = G.s, rng = G.rng, k = PK();
  if (!k || !k.alive) return;
  const own = mine();
  const cap = ST(k.capital);
  const peace = !inWar(k.id);
  // ---- a royal progress to one of the ruler's towns
  if (cap && peace && own.length >= 2 && rng.chance(1 / 14) && !(s.caravans || []).some((c) => c.kind === "procession")) {
    const to = rng.pick(own.filter((st) => st.id !== cap.id && dist(st.x, st.y, cap.x, cap.y) > 6));
    const c = to && spawnCaravan("procession", cap, to);
    if (c) {
      c.kid = k.id; c.master = PC().name; c.speed = 1.2; c.guards = 30;
      notify(`🎺 The ${rulerWord()} rides out of ${cap.name} on a progress to ${to.name}, with heralds, knights and a wagon of gifts. The road will be lined all the way.`, "realm", { sid: to.id });
    }
  }
  // ---- an envoy of a friendly realm comes to court
  if (cap && rng.chance(1 / 20) && !(s.caravans || []).some((c) => c.kind === "envoy")) {
    const friends = s.kingdoms.filter((o) => o.alive && o.id !== k.id && !o.pirate && !o.rebel && !atWar(o.id, k.id) && ST(o.capital) && dist(ST(o.capital).x, ST(o.capital).y, cap.x, cap.y) < 70);
    const o = rng.pick(friends);
    const from = o && ST(o.capital);
    const c = from && spawnCaravan("envoy", from, cap);
    if (c) {
      c.kid = o.id; c.guards = 12;
      c.master = personName(rng, from.culture, rng.chance(0.25));
      chron(`An envoy of ${the(o.name)}, ${c.master}, sets out for ${cap.name} with gifts for the court.`, "diplo", [k.id]);
    }
  }
  // ---- a famous visitor at court
  if (cap && rng.chance(1 / 16)) visitor(cap);
  // ---- a comet: once in a generation, if that
  if (!(s.comet && s.comet.until > s.day) && s.day > 360 && s.day - (s.lastComet ?? -1e6) > 360 * 30 && rng.chance(1 / 240)) {
    s.comet = { until: s.day + 40, from: s.day };
    s.lastComet = s.day;
    // into everyone's chronicle (the player's included) without a toast: the omen's own scene follows
    s.chronicle.push({ day: s.day, text: "☄ A comet with a burning tail hangs in the night sky over all the kingdoms. Preachers cry doom from the market crosses; astrologers have never been so busy.", kind: "omen", kids: s.kingdoms.filter((x) => x.alive).map((x) => x.id) });
    s.events.pending.push({ id: "comet", ctx: {} });
  }
  // ---- the annals of the year, written on the first of January
  if (!s.annalsBase) { s.annalsBase = realmNow(); s.year = s.year || {}; }
  else if (monthOf(s.day) === 10) annals();
  // ---- towns that pass a milestone
  for (const st of own) {
    const marks = st.marks || (st.marks = []);
    for (const [n, text] of [
      [1000, (x) => `${x.name} now counts a thousand souls. A weekly market is held by custom, and the town has begun to call itself a town.`],
      [2500, (x) => `${x.name} has grown past two and a half thousand people. Its streets spill outside the old bounds and new parishes are being drawn.`],
      [5000, (x) => `${x.name} is now a great city of five thousand. Travellers see its smoke from a day's ride away.`],
    ]) if (st.pop >= n && !marks.includes(n)) { marks.push(n); if (s.day > 60) chron(`🏘 ${text(st)}`, "realm", [k.id]); }
  }
}

function rulerWord() { return rulerTitle(PK().id).toLowerCase(); }
const progress = () => (PK().minor ? "the lord's progress" : "the royal progress");

/* A famous visitor comes to court. Each one does something real. */
function visitor(cap) {
  const s = G.s, rng = G.rng, k = PK();
  const female = rng.chance(0.3);
  const who = personName(rng, rng.pick(s.settlements).culture, female), their = female ? "her" : "his";
  const r = rng.next();
  if (r < 0.3) {
    renown(4);
    addMod(cap, "happy", 4, 120, "A troubadour's songs");
    notify(`🎻 ${who}, a troubadour whose songs are sung in three tongues, comes to ${cap.name} and makes a ballad of ${PC().byname ? `${PC().name} ${PC().byname}` : "your deeds"}. Within a month it is sung in every tavern of the realm.`, "good", { sid: cap.id });
  } else if (r < 0.55) {
    const b = s.settlements.filter((st) => st.owner === k.id).flatMap((st) => st.b.filter((x) => x.prog > 2).map((x) => [st, x]))[0];
    if (b) {
      b[1].prog = Math.max(1, Math.round(b[1].prog * 0.6));
      notify(`📐 ${who}, a master mason who raised the towers of a distant cathedral, offers ${their} craft. The works at ${b[0].name} go up faster under ${their} eye.`, "good", { sid: b[0].id });
    } else {
      renown(2);
      notify(`📐 ${who}, a master mason of great repute, passes through ${cap.name}. Finding nothing being built, the mason leaves a sketch of a bridge and moves on.`, "info", { sid: cap.id });
    }
  } else if (r < 0.8) {
    legit(2);
    notify(`📜 ${who}, a scholar from the southern schools, comes to court with a chronicle of your house that traces it back to the old kings. Your heralds are delighted.`, "good", { sid: cap.id });
  } else {
    for (const st of s.settlements) if (st.owner === k.id) addMod(st, "happy", 2, 90, "A holy man's blessing");
    notify(`🕯 ${female ? "The abbess" : "The abbot"} ${who} comes barefoot to ${cap.name} on pilgrimage and blesses the realm from the castle steps. The people take it as a sign.`, "good", { sid: cap.id });
  }
  emit("realm");
}

/* A procession or envoy reaches the end of its road. */
export function spectacleArrives(c) {
  const s = G.s, to = ST(c.to), k = PK();
  if (!to) return;
  if (c.kind === "procession" && to.owner === s.player.kid) {
    addMod(to, "happy", 8, 180, progress().replace(/^t/, "T"));
    to.prosperity = Math.min(100, to.prosperity + 2);
    legit(2);
    s.fests = s.fests || [];
    s.fests.push({ sid: to.id, kind: "procession", name: progress(), icon: "🎺", rich: true, until: s.day + 3 });
    notify(`🎺 ${progress().replace(/^t/, "T")} reaches ${to.name}. The streets are strewn with rushes, the guilds turn out in their liveries, and petitions are heard on the steps of the church. The town will talk of nothing else for months.`, "good", { sid: to.id });
  } else if (c.kind === "envoy" && K(c.kid)?.alive && k) {
    remK(c.kid, k.id, 10, "Our envoy was received", 36);
    renown(2);
    notify(`🤝 ${c.master}, envoy of ${the(kname(c.kid))}, is received at ${to.name} with a hawk, a bolt of silk and warm words. ${the(kname(c.kid)).replace(/^t/, "T")} thinks better of you.`, "diplo", { sid: to.id });
  }
}
export const isSpectacle = (c) => c.kind === "procession" || c.kind === "envoy";

/* ---------------- the annals ----------------
   A count of the year's doings, kept as it happens, and turned into a paragraph of the realm's
   history when the year turns. */
export function tally(key, n = 1) { const y = G.s.year || (G.s.year = {}); y[key] = (y[key] || 0) + n; }
function realmNow() {
  const s = G.s, k = PK();
  const own = s.settlements.filter((st) => st.owner === k.id);
  return { day: s.day, pop: own.reduce((a, st) => a + st.pop, 0), towns: own.length, gold: Math.round(k.gold || 0), legit: k.legitimacy || 0 };
}
function annals() {
  const s = G.s, k = PK();
  const base = s.annalsBase;
  const now = realmNow();
  if (!base || now.day - base.day < 200) { s.annalsBase = now; s.year = {}; return; }
  const y = s.year || {}, yr = yearOf(s.day) - 1;
  const entries = s.chronicle.filter((e) => e.day > base.day && e.kids.includes(k.id));
  const count = (kind, re) => entries.filter((e) => e.kind === kind && (!re || re.test(e.text))).length;
  const lines = [];
  const dp = now.pop - base.pop, dt = now.towns - base.towns;
  // the shape of the year
  const wars = count("war", /declares war/), peace = count("peace"), battles = count("battle"), sieges = count("siege");
  if (wars || battles > 2 || sieges) lines.push(`It was a year of war${wars ? `: ${wars === 1 ? "a war was declared" : word(wars) + " wars were declared"}` : ""}${battles ? `, ${word(battles)} battle${battles > 1 ? "s were" : " was"} fought` : ""}${sieges ? ` and ${word(sieges)} siege${sieges > 1 ? "s" : ""} laid` : ""}.`);
  else if (peace) lines.push(`No battle was fought, and the ${peace > 1 ? "wars" : "war"} hanging over the realm ${peace > 1 ? "were" : "was"} ended at the treaty table.`);
  else lines.push(pickYear(["It was a quiet year, and the realm was glad of it.", "No army crossed the borders, and the fields were tilled in peace.", "The year passed without war, as the best years do."], yr));
  if (peace && (wars || battles > 2 || sieges)) lines.push(`Peace was made ${peace === 1 ? "once" : peace === 2 ? "twice" : peace + " times"}, and the bells rang for it.`);
  if (dt > 0) lines.push(`The realm grew by ${word(dt)} town${dt > 1 ? "s" : ""}.`);
  else if (dt < 0) lines.push(`${word(-dt, true)} town${dt < -1 ? "s were" : " was"} lost, and their names are spoken bitterly at court.`);
  if (base.pop > 0) {
    const g = dp / base.pop;
    lines.push(g > 0.06 ? `The people multiplied: there are ${Math.round(dp).toLocaleString("en-GB")} more souls in the realm than a year ago.` : g < -0.05 ? `The realm counts ${Math.round(-dp).toLocaleString("en-GB")} fewer souls than it did a year ago.` : "The number of the people held steady.");
  }
  if (y.built) lines.push(`${word(y.built, true)} work${y.built > 1 ? "s were" : " was"} finished by the masons and carpenters.`);
  if (y.feasts) lines.push(`${word(y.feasts, true)} feast${y.feasts > 1 ? "s were" : " was"} kept with music and bunting${y.leanFeasts ? `, and ${word(y.leanFeasts)} more in lean fashion` : ""}.`);
  const births = count("family", /is born/), deaths = count("death");
  if (births) lines.push(`${births === 1 ? "A child was" : word(births, true) + " children were"} born to the ruling house.`);
  if (deaths) lines.push(`${deaths === 1 ? "One of note died" : word(deaths, true) + " people of note died"}, and were mourned.`);
  const dg = now.gold - base.gold;
  lines.push(dg > 300 ? "The treasury ended the year fuller than it began." : dg < -300 ? "The treasury ended the year emptier than it began." : "The treasury neither fattened nor starved.");
  // the chronicler: a monk or nun of the house who keeps the annals for half a lifetime, and sometimes
  // cannot help writing in the margin
  const cap = k.capital != null ? ST(k.capital) : s.settlements.find((st) => st.owner === k.id);
  let ch = s.chronicler, handover = "";
  if (!ch || s.day - ch.from > 360 * (22 + (ch.seed % 12))) {
    const seed = Math.floor(G.rng.next() * 1000), female = G.rng.chance(0.4);
    const fresh = { name: `${female ? "Sister" : "Brother"} ${personName(G.rng, cap ? cap.culture : s.settlements[0].culture, female).split(" ")[0]}`, from: s.day, seed };
    if (ch) handover = ` ${ch.name}, who kept these annals for ${word(Math.round((s.day - ch.from) / 360))} years, has gone to their rest; ${fresh.name} takes up the pen.`;
    ch = s.chronicler = fresh;
  }
  const lost = dt < 0, war = wars || battles > 2 || sieges, quiet = !war && !peace;
  const notes = lost ? ["May God keep us from another such year.", "I write this with a heavy hand."]
    : war ? ["The candles burn low, and there is much to write.", "Pray for the men in the field."]
    : y.feasts > 1 ? ["The ale at the feasts was the best I have tasted in years.", "My ears still ring with the pipes."]
    : quiet ? ["Little to write. Thanks be.", "The ink lasted the whole year."] : ["The year turns, and the house endures."];
  const margin = G.rng.chance(0.45) ? ` (In the margin, in a smaller hand: “${notes[(yr + ch.seed) % notes.length]}”)` : "";
  const ruler = PC();
  const text0 = `The annals of ${yr} for ${/^[A-Z][\w-]* of /.test(k.name) ? "the " + k.name : k.name}, in the reign of ${ruler ? cname(ruler.id) : "the ruler"}. ${lines.join(" ")}`;
  const text = `${text0}${margin} — ${ch.name}, chronicler of the house.${handover}`;
  s.chronicle.push({ day: s.day, text, kind: "annals", kids: [k.id] });
  notify(`📜 The annals of the year ${yr} have been written. Read them in the Chronicle.`, "info");
  s.annalsBase = now; s.year = {};
}
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (n, cap = false) => { const w = n < WORDS.length ? WORDS[n] : String(n); return cap ? w[0].toUpperCase() + w.slice(1) : w; };
function pickYear(arr, yr) { return arr[Math.abs(yr) % arr.length]; }
