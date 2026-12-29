// Wages, a purse and what you own. It lives inside the campaign save, so it
// follows you from the first shift to the last night.
const wallet = (() => {
  const save = () => story || saveData;
  function record() {
    const s = save();
    s.cash ??= 40;
    s.owned ??= {};
    s.goods ??= {};
    return s;
  }
  // A look option is free, bought, or still on a shelf somewhere.
  const has = (key, i) => !(key in freeLook) || i < freeLook[key] || !!save().owned?.[key]?.includes(i);
  function grant(key, i) {
    const o = record().owned;
    if (!has(key, i)) (o[key] ??= []).push(i);
  }
  function pay(n) {
    if (record().cash < n) return false;
    record().cash -= n;
    sound.tone(980, 1320, 0.07, 0.06);
    sound.tone(1320, 1560, 0.08, 0.05, 0.08);
    keepMoney();
    return true;
  }
  function earn(n) {
    record().cash += n;
    if (n > 0) for (let i = 0; i < 3; i++) sound.tone(1100 + i * 210, 1500 + i * 180, 0.05, 0.05, i * 0.07);
    keepMoney();
  }
  function keepMoney() {
    if (story) return persist();
    if (chapterReplay) return;
    try {
      localStorage.setItem(slot, JSON.stringify(saveData));
    } catch (e) {
      canSave = false;
    }
  }
  const count = (id) => record().goods[id] || 0;
  function give(id, n = 1) {
    const g = record().goods;
    g[id] = Math.max(0, (g[id] || 0) + n);
    if (!g[id]) delete g[id];
    keepMoney();
  }
  // Drop anything the current campaign has not paid for.
  function tidy(o = look) {
    for (const key in freeLook) if (!has(key, o[key])) o[key] = 0;
    return o;
  }
  // Whatever in the bag suits the one at home: their own food first, then an old
  // tin of pilchards, which either of them will eat.
  const petFood = (kind = save().pet) => [petFoodFor(kind), "kibble"].find((id) => count(id)) || null;
  const money = (n) => "£" + n;
  return { petFood, record, has, grant, pay, earn, count, give, tidy, money, get cash() { return save().cash ?? 40; } };
})();

const petFoodFor = (kind = (story || saveData).pet) => (kind === "dog" ? "dogfood" : "catfood");
// One supper, out of the bag and into the bowl.
function fillBowl() {
  const id = wallet.petFood();
  if (!id) return false;
  wallet.give(id, -1);
  story.fed = true;
  pouring = id;
  effect = "food";
  effectTime = roomTime + 3.2;
  sound.tone(570, 245, 0.23, 0.14);
  if (id === "kibble") sound.puff(900, 0.5, 0.05, undefined, 2);
  else for (let i = 0; i < 9; i++) sound.puff(2300 + 260 * (i % 3), 0.07, 0.1 - i * 0.006, (sound.ctx?.currentTime || 0) + 0.25 + i * 0.09, 3);
  return true;
}
// The bag holds food, but not food this animal eats.
function wrongBag() {
  say((story.pet === "dog" ? "That’s cat food. " : "That’s dog food. ") + story.name + " sniffs it, and looks at me. The pet shop is two doors along.", 5);
  oops();
}
let pouring = null;

// What a night's work comes to. Tips follow how it went and who you served.
const wages = [58, 66, 60, 62, 64];
function paySlip(done) {
  const s = story,
    base = wages[jobIndex()],
    tips = s.tips || 0,
    slips = s.slips || 0,
    adjustment = s.chorePay || 0,
    total = base + tips + adjustment;
  s.chorePay = 0;
  s.earned = (s.earned || 0) + total;
  s.tips = s.slips = 0;
  wallet.earn(total);
  const word = !slips && tips > 14 ? "“Clean sheet tonight. I noticed.”"
    : slips > 3 ? "“We’ll call the breakages a learning cost.”"
    : ["“Mind how you go.”", "“Same time tomorrow.”", "“Lock the side door, would you?”"][(s.day || 0) % 3];
  panel(jobIndex() ? "End of shift · " + jobs[jobIndex()].name : "End of shift · Dolores, behind the till",
    word + "\nWage " + wallet.money(base) + "   ·   Tips " + wallet.money(tips) +
    (adjustment ? "   ·   Chores " + (adjustment < 0 ? "−" : "+") + wallet.money(Math.abs(adjustment)) : "") + "\nIn my pocket: " + wallet.money(wallet.cash),
    [["Clock out", done], ...(s.ch===4.5?[["Visit flat",()=>room("flat")]]:[])]);
}

// The purse button and the bag behind it.
const purse = document.createElement("button");
purse.id = "purse";
purse.setAttribute("aria-label", "Bag and money");
purse.hidden = true;
document.getElementById("hud").append(purse);
let purseSeen = null;
function purseUI() {
  const on = mode === "story" && !bench && !cab && story.room !== "echo" && story.room !== "vigil";
  hide(purse, !on);
  if (!on) return;
  // Count towards a new total instead of jumping to it.
  const now = wallet.cash;
  purseSeen ??= now;
  if (purseSeen !== now) purseSeen += Math.sign(now - purseSeen) * Math.max(1, Math.floor(Math.abs(now - purseSeen) / 9));
  show(purse, "text", wallet.money(purseSeen));
}
purse.onclick = () => {
  if (storyLocked()) return;
  openBag();
};
function openBag() {
  const g = wallet.record().goods,
    lines = Object.keys(g).filter((id) => goods[id]).map((id) => {
      const o = goods[id];
      return o.name + (g[id] > 1 ? " × " + g[id] : "") + " · " + (o.kind === "home" ? "in the flat" : o.use || "for later");
    });
  const worn = ["hair", "wear", "extra", "outfit", "shoes", "neck", "ears", "hands"]
    .filter((k) => look[k] >= (freeLook[k] ?? 99)).map((k) => itemName(k, look[k]));
  panel("My bag", wallet.money(wallet.cash) + " to my name." +
    (story.owe ? "\nRent owed to Mrs. Okafor: " + wallet.money(story.owe) : "") +
    (lines.length ? "\n\n" + lines.join("\n") : "\n\nKeys, a lighter, half a packet of mints.") +
    (worn.length ? "\n\nWearing: " + worn.join(", ") : ""), [["Close", () => {}]], true);
  $("overlay").classList.add("bag");
}
