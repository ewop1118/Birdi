/* Sovereign · ui/title.js
   The title screen (over a living 3D world) and the new-game setup: world, start, ruler, house and
   heraldry. */
import { G } from "../sim/state.js";
import { newGame, startOptions, randomArms } from "../sim/newgame.js";
import { generateWorld, LAYOUTS, W, H } from "../world/worldgen.js";
import { CULTURES, TINCTURES, METALS, COLOURS, DIVISIONS, CHARGES, personName, dynastyName } from "../data/names.js";
import { TRAITS } from "../data/defs.js";
import { randomLook } from "../sim/chars.js";
import { RNG } from "../core/util.js";
import { h, btn, clear, modal, toast } from "./dom.js";
import { portraitSVG } from "./portrait.js";
import { armsURL } from "./heraldry.js";
import { startGame, loadGame, listSaves } from "../main.js";
import { graphicsBlock } from "./graphics.js";
import { soundBlock } from "./sound.js";
function soundMenu() { const m = modal(soundBlock(() => { m.close(); soundMenu(); }), { title: "Sound" }); }
import { PROFILES } from "../render/quality.js";

const BIOME_COL = ["#1d3550", "#2c5a7a", "#d8c890", "#8aa65a", "#a6b25e", "#4a7a3a", "#3a6040", "#8a8a5a", "#7a7068", "#eeeeee", "#5a7a5a", "#b8b070", "#a8b0a0", "#c8a870"];
const LAYOUT_INFO = { continents: "Two or three great continents divided by seas.", archipelago: "Many islands: a world of fleets.", inland: "One vast land with inland seas.", pangaea: "A single supercontinent.", isles: "A great isle and its neighbours." };
const START_INFO = {
  free: ["Free Count", "Rule a small independent county. Grow it into a kingdom."],
  vassal: ["Loyal Vassal", "Hold a fief under a great king. Rise, or break free."],
  pretender: ["Pretender", "Landless, with a fleet and a claim: take a throne by sea."],
};

function graphicsMenu(app, button) {
  const m = modal(graphicsBlock(app, () => { m.close(); graphicsMenu(app, button); }), { title: "Graphics", cls: "wide", onclose: () => { if (button) button.textContent = "Graphics: " + PROFILES[app.prefs.quality].label; } });
}
export async function showTitle(app) {
  // a living world behind the title
  const seed = Math.floor(Math.random() * 1e6);
  newGame({ seed, layout: "continents", startType: "free", ruler: { name: "Nobody" } });
  // the backdrop shows the whole world, not one count's corner of it under the fog of the unknown
  if (G.explored) { G.explored.fill(1); for (const x of G.s.settlements) x.known = true; for (const p of G.s.pois || []) if (!p.hidden) p.found = true; G.exploreDirty = true; }
  app.mode = "title";
  app.world3d.buildWorld();
  const st = G.s.settlements.filter((x) => x.type === "city").sort((a, b) => b.pop - a.pop)[0];
  app.world3d.jumpTo(st.x + 0.5, st.y + 0.5, 22);
  app.world3d.tod = 0.64; // the long gold of a late afternoon
  const spin = setInterval(() => { if (app.mode === "title") app.world3d.cam.tyaw += 0.0025; }, 16);
  const ui = clear(document.getElementById("ui"));
  const saves = listSaves();
  const scr = h("div.title-screen", {},
    h("h1.title-logo", {}, "Sovereign"),
    h("div.title-sub", {}, "A medieval kingdom sandbox. Build, rule, conquer, endure."),
    h("div.title-menu", {},
      btn("New Kingdom", () => { clearInterval(spin); setup(app); }, { cls: "gold big" }),
      saves.length ? btn("Continue", () => { clearInterval(spin); if (!loadGame(saves[0].slot)) setup(app); }, { tip: `${saves[0].name} · day ${saves[0].day}` }) : null,
      saves.length ? btn("Load Game", () => loadMenu(app, spin)) : null,
      btn("Graphics: " + PROFILES[app.prefs.quality].label, (e) => graphicsMenu(app, e.currentTarget), { tip: "Low (Chromebook), Medium or High" }),
      btn("Sound", () => soundMenu()),
      btn("How to Play", () => help())),
    h("div.title-foot", {}, "Drag to pan · right-drag or Q/E to rotate · wheel to zoom · ", h("a", { href: "../" }, "back to the arcade")));
  ui.appendChild(scr);
}

function loadMenu(app, spin) {
  const m = modal(h("div.col", {}, listSaves().map((s) => h("div.card.click", { onclick: () => { clearInterval(spin); m.close(); loadGame(s.slot); } },
    h("h4", {}, s.name), h("div.small", {}, `${s.ruler} · day ${s.day} · ${s.slot} · ${new Date(s.saved).toLocaleString()}`)))), { title: "Load a Game" });
}

export function help() {
  modal(h("div.small", { html: `
<p><b>You rule a realm.</b> Time runs day by day; pause with <b>Space</b> and change speed with <b>1–4</b>.</p>
<p><b>World map:</b> drag to pan, right-drag or <b>Q/E</b> to rotate, wheel to zoom towards the cursor, <b>double-click</b> to swoop down onto a town, <b>WASD</b> to move. Click a town, army or fleet to inspect it. With your army or fleet selected, <b>right-click</b> to give orders: march, besiege, attack, embark, land or blockade.</p>
<p><b>Towns</b> grow from what you build. Open a town and choose <b>Enter City</b> to place buildings on its plan: farms feed it, houses grow it, workshops turn iron into tools and weapons, harbours and shipyards open the sea. Roads must connect.</p>
<p><b>The realm:</b> set laws and taxes, appoint the council, grant land to nobles, keep their opinion up and unrest down. With three towns and renown you can proclaim a kingdom.</p>
<p><b>War:</b> declare with a goal, recruit and raise armies, watch supply and morale, besiege towns (build engines, starve them, offer terms or storm the breach). The war planner lets you stage campaigns, including landings by sea.</p>
<p><b>Battles:</b> when your army meets the enemy, command it in 3D, let your general fight, or retreat.</p>
<p><b>Events</b> arrive with choices that matter. The <b>chronicle</b> remembers everything.</p>` }), { title: "How to Play" });
}

/* ---------- new game setup ---------- */
function setup(app) {
  const ui = clear(document.getElementById("ui"));
  const rng = new RNG(Math.floor(Math.random() * 1e9));
  const o = {
    seed: Math.floor(Math.random() * 1e6), layout: "continents", startType: "free", startSid: null, difficulty: "normal",
    culture: "anglic", female: false, age: 26, focus: "warrior", traits: ["ambitious", "brave", "diligent"],
    name: null, dynasty: null, look: null, arms: randomArms(rng), color: "#8a2a2a", color2: "#d8b860", realmName: "",
  };
  const reroll = () => {
    o.name = personName(rng, o.culture, o.female);
    o.dynasty = dynastyName(rng, o.culture).replace(/^(of |de |d')/, "");
    o.look = randomLook(rng, o.culture);
  };
  reroll();
  let world = null, starts = [];
  const left = h("div.pane.parch"), mid = h("div.pane.parch.setup-map"), right = h("div.pane.parch");
  const root = h("div.setup", {}, left, mid, right);
  ui.appendChild(root);
  const cvs = h("canvas", { width: W * 4, height: H * 4 });
  const legend = h("div.maplegend");
  mid.append(cvs, legend);
  cvs.addEventListener("click", (e) => {
    const r = cvs.getBoundingClientRect();
    const sc = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * sc) / 2, oy = (r.height - H * sc) / 2;
    const x = (e.clientX - r.left - ox) / sc, y = (e.clientY - r.top - oy) / sc;
    let best = null, bd = 8;
    for (const s of starts) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
    if (best) { o.startSid = best.sid; drawRight(); drawMap(); }
  });

  function regen() {
    world = generateWorld(o.seed, o.layout);
    starts = startOptions(world, o.seed, o.startType);
    if (!starts.some((s) => s.sid === o.startSid)) o.startSid = starts[0] && starts[0].sid;
    drawMap();
    drawRight();
  }
  function drawMap() {
    const ctx = cvs.getContext("2d");
    const img = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      let c = BIOME_COL[world.biome[i]];
      if (world.river[i] && world.h[i] > 0) c = "#3a6a9a";
      if (world.road[i]) c = "#9a7a4a";
      const n = parseInt(c.slice(1), 16);
      const sh = world.h[i] > 0 ? 0.85 + world.h[i] * 0.3 : 0.75 + (world.h[i] + 1) * 0.3;
      img.data[i * 4] = ((n >> 16) & 255) * sh; img.data[i * 4 + 1] = ((n >> 8) & 255) * sh; img.data[i * 4 + 2] = (n & 255) * sh; img.data[i * 4 + 3] = 255;
    }
    const tmp = document.createElement("canvas"); tmp.width = W; tmp.height = H;
    tmp.getContext("2d").putImageData(img, 0, 0);
    // fit to the pane
    const r = mid.getBoundingClientRect();
    cvs.width = Math.max(300, r.width * devicePixelRatio); cvs.height = Math.max(200, r.height * devicePixelRatio);
    const sc = Math.min(cvs.width / W, cvs.height / H);
    const ox = (cvs.width - W * sc) / 2, oy = (cvs.height - H * sc) / 2;
    ctx.fillStyle = "#10161c"; ctx.fillRect(0, 0, cvs.width, cvs.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmp, ox, oy, W * sc, H * sc);
    for (const st of world.settlements) {
      ctx.fillStyle = "rgba(40,25,10,.8)";
      ctx.beginPath(); ctx.arc(ox + (st.x + 0.5) * sc, oy + (st.y + 0.5) * sc, sc * 0.6, 0, 7); ctx.fill();
    }
    for (const s of starts) {
      const on = s.sid === o.startSid;
      const x = ox + (s.x + 0.5) * sc, y = oy + (s.y + 0.5) * sc;
      ctx.strokeStyle = on ? "#ffe9a0" : "#fff"; ctx.lineWidth = on ? 4 : 2;
      ctx.fillStyle = on ? "#d8ac48" : "rgba(160,40,30,.9)";
      ctx.beginPath(); ctx.arc(x, y, on ? sc * 2.4 : sc * 1.6, 0, 7); ctx.fill(); ctx.stroke();
      ctx.font = `600 ${Math.round(sc * 4.2)}px "EB Garamond", Georgia, serif`;
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
      ctx.strokeText(s.name, x + sc * 3, y + sc * 1.4); ctx.fillText(s.name, x + sc * 3, y + sc * 1.4);
    }
    legend.textContent = `${world.settlements.length} settlements · ${LAYOUTS[o.layout] ? o.layout : ""} · seed ${o.seed} — click a marker to choose where you begin.`;
  }
  function drawLeft() {
    clear(left);
    const cult = Object.keys(CULTURES);
    left.append(
      h("h2", {}, "Your Ruler"),
      h("div.row", { style: { alignItems: "flex-start" } },
        h("div.portrait-box", { html: portraitSVG({ look: o.look, female: o.female }, { age: o.age, color: o.color, color2: o.color2, rank: "count" }) }),
        h("div.col.grow", {},
          h("label", {}, "Name"), h("input.inp", { value: o.name, oninput: (e) => (o.name = e.target.value) }),
          h("label", {}, "House"), h("input.inp", { value: o.dynasty, oninput: (e) => (o.dynasty = e.target.value) }),
          h("div.row", { style: { marginTop: "6px" } }, btn("🎲 Reroll", () => { reroll(); drawLeft(); }, { cls: "small" }), btn(o.female ? "♀ Queen" : "♂ King", () => { o.female = !o.female; reroll(); drawLeft(); }, { cls: "small", tip: "Switch the ruler's sex" })))),
      h("label", {}, "Age: " + o.age), h("input.slider", { type: "range", min: 16, max: 60, value: o.age, oninput: (e) => { o.age = +e.target.value; drawLeft(); } }),
      h("label", {}, "Culture"),
      h("div.choice-grid", {}, cult.map((c) => h("div.choice" + (o.culture === c ? ".on" : ""), { onclick: () => { o.culture = c; reroll(); drawLeft(); } }, CULTURES[c].name))),
      h("label", {}, "Upbringing"),
      h("div.choice-grid", {}, [["warrior", "Warrior", "Martial & prowess"], ["steward", "Steward", "Stewardship"], ["diplomat", "Diplomat", "Diplomacy"], ["schemer", "Schemer", "Intrigue"], ["mariner", "Mariner", "Seamanship"]].map(([k, n, d]) => h("div.choice" + (o.focus === k ? ".on" : ""), { onclick: () => { o.focus = k; drawLeft(); } }, n, h("small", {}, d)))),
      h("label", {}, `Traits (${o.traits.length}/3)`),
      h("div.choice-grid", {}, Object.keys(TRAITS).filter((t) => !["frail"].includes(t)).map((t) => h("div.choice" + (o.traits.includes(t) ? ".on" : ""), {
        tip: `<b>${TRAITS[t].name}</b><br>${TRAITS[t].desc}`,
        onclick: () => {
          if (o.traits.includes(t)) o.traits = o.traits.filter((x) => x !== t);
          else { const opp = TRAITS[t].opp; o.traits = o.traits.filter((x) => x !== opp); o.traits.push(t); if (o.traits.length > 3) o.traits.shift(); }
          drawLeft();
        },
      }, TRAITS[t].name))));
  }
  function drawRight() {
    clear(right);
    const sel = starts.find((s) => s.sid === o.startSid);
    const armsImgEl = h("img", { src: armsURL(o.arms, 88, 104) });
    right.append(
      h("h2", {}, "Your Realm"),
      h("label", {}, "Beginning"),
      h("div.choice-grid", {}, Object.keys(START_INFO).map((k) => h("div.choice" + (o.startType === k ? ".on" : ""), { tip: START_INFO[k][1], onclick: () => { o.startType = k; o.startSid = null; regen(); } }, START_INFO[k][0]))),
      h("p.small", {}, START_INFO[o.startType][1]),
      h("label", {}, o.startType === "pretender" ? "The throne you claim" : "Your seat"),
      h("div.start-list", {}, starts.map((s) => h("div.start-item" + (s.sid === o.startSid ? ".on" : ""), { onclick: () => { o.startSid = s.sid; drawRight(); drawMap(); } },
        h("b", {}, s.name), ` · ${s.type}${s.coastal ? " · coast" : ""}`, h("div.small", {}, `${o.startType === "free" ? "Free county" : (o.startType === "pretender" ? "Seat of " : "Under ") + s.owner} · ${CULTURES[s.culture].name}${s.deposits.length ? " · " + s.deposits.join(", ") : ""}`)))),
      h("label", {}, "World"),
      h("div.row", {},
        h("select.inp", { onchange: (e) => { o.layout = e.target.value; regen(); } }, Object.keys(LAYOUTS).map((l) => h("option", { value: l, selected: l === o.layout }, l[0].toUpperCase() + l.slice(1)))),
        h("input.inp", { value: o.seed, style: { width: "100px" }, onchange: (e) => { o.seed = (+e.target.value | 0) || 1; regen(); }, tip: "World seed: the same seed makes the same world" }),
        btn("🎲", () => { o.seed = Math.floor(Math.random() * 1e6); regen(); }, { cls: "small", tip: "A new world" })),
      h("div.small.muted", {}, LAYOUT_INFO[o.layout]),
      h("label", {}, "Realm name (optional)"),
      h("input.inp", { value: o.realmName, placeholder: sel ? (o.startType === "pretender" ? `House ${o.dynasty} in Exile` : `County of ${sel.name}`) : "", oninput: (e) => (o.realmName = e.target.value) }),
      h("label", {}, "Coat of arms & colours"),
      h("div.row", { style: { alignItems: "flex-start" } },
        h("div.arms-box", {}, armsImgEl),
        h("div.col.grow", {},
          h("div.row", {}, sel_(DIVISIONS, o.arms.div, (v) => { o.arms.div = v; drawRight(); }), sel_(CHARGES, o.arms.charge, (v) => { o.arms.charge = v; drawRight(); })),
          h("div.swatches", { tip: "Field" }, [...METALS, ...COLOURS].map((t) => h("div.sw" + (o.arms.t1 === t ? ".on" : ""), { style: { background: TINCTURES[t] }, onclick: () => { o.arms.t1 = t; drawRight(); } }))),
          h("div.swatches", { tip: "Division" }, [...METALS, ...COLOURS].map((t) => h("div.sw" + (o.arms.t2 === t ? ".on" : ""), { style: { background: TINCTURES[t] }, onclick: () => { o.arms.t2 = t; drawRight(); } }))),
          h("div.swatches", { tip: "Charge" }, [...METALS, ...COLOURS].map((t) => h("div.sw" + (o.arms.tc === t ? ".on" : ""), { style: { background: TINCTURES[t] }, onclick: () => { o.arms.tc = t; drawRight(); } }))),
          h("div.row", {}, h("span.small", {}, "Map colour"), h("input", { type: "color", value: o.color, oninput: (e) => { o.color = e.target.value; drawLeft(); } }), h("input", { type: "color", value: o.color2, oninput: (e) => (o.color2 = e.target.value) }), btn("🎲", () => { o.arms = randomArms(rng); drawRight(); }, { cls: "small", tip: "Random arms" })))),
      h("label", {}, "Difficulty"),
      h("div.choice-grid", {}, [["easy", "Gentle"], ["normal", "Fair"], ["hard", "Cruel"]].map(([k, n]) => h("div.choice" + (o.difficulty === k ? ".on" : ""), { onclick: () => { o.difficulty = k; drawRight(); } }, n))),
      h("div.row.end", { style: { marginTop: "16px" } },
        btn("Back", () => showTitle(app)),
        btn("Begin your reign", () => {
          if (!o.name.trim()) return toast("Your ruler needs a name.", "bad");
          if (o.traits.length < 1) return toast("Choose at least one trait.", "bad");
          startGame({ seed: o.seed, layout: o.layout, startType: o.startType, startSid: o.startSid, difficulty: o.difficulty, arms: o.arms, color: o.color, color2: o.color2, realmName: o.realmName.trim() || null, ruler: { name: o.name.trim(), female: o.female, age: o.age, culture: o.culture, look: o.look, focus: o.focus, traits: o.traits, dynasty: o.dynasty.trim() || undefined } });
        }, { cls: "gold big" })));
  }
  drawLeft();
  regen();
  window.addEventListener("resize", () => world && document.body.contains(cvs) && drawMap());
}
const sel_ = (list, v, cb) => h("select.inp", { onchange: (e) => cb(e.target.value) }, list.map((x) => h("option", { value: x, selected: x === v }, x.replace(/([A-Z])/g, " $1").toLowerCase())));
