/* Birdi · data/themes.js
   Each theme has: a name, a canvas palette for the
   field and crowd, ambient effects, and a touchdown sound. Page colours live in styles/themes.css
   under body[data-skin="<id>"]. To add a theme: add an entry here and a block there. */
window.B = window.B || {};
{
  const THEMES = {
    retro: {
      name: "Retro",
      pal: {
        sky: ["#3f7fd6", "#5d9be6", "#86b9f0", "#b2d6f7"],
        stands: ["#2c2f45", "#3a3e5a", "#24263a"],
        crowd: ["#e8452c", "#f2c14e", "#f2eee0", "#2d5bd1", "#7ac74f", "#ff8fb1", "#8a5cf6", "#ffffff"],
        grass: ["#3c9a3a", "#348a32"], grassDot: "#2f7d2d", line: "#f4f4ec",
        wood: ["#d79e62", "#c98f55", "#b98049"], dirt: ["#c88a4b", "#b77a3f"],
        water: ["#3a7bd5", "#5e98e6"], sand: ["#ecd59f", "#dcc287"], rough: ["#2c7a2a", "#256d24"],
        oppJersey: "#5a5f78", oppTrim: "#d8dbe6", light: null,
      },
      ambient: "clouds",
      side: ["fan"],
      tdSound: "win",
      decor: [],            // sprites either side of the landing-page title
      title: "",           // extra title style: "" | "snow" (see styles/landing.css)
    },
    christmas: {
      name: "Snow Bowl",
      pal: {
        sky: ["#56709a", "#7189b0", "#93a8c8", "#b9c8de"],
        stands: ["#2a3340", "#353f4e", "#202833"],
        crowd: ["#d22f35", "#ffffff", "#1f8a4c", "#ffd84a", "#d22f35", "#ffffff", "#1f8a4c", "#9fd6ff"],
        grass: ["#e9f2f7", "#dbe8f0"], grassDot: "#c7d9e5", line: "#d22f35",
        wood: ["#c99566", "#bb8858", "#aa7a4b"], dirt: ["#ddd0c4", "#cbbcae"],
        water: ["#8fc3e8", "#b4d8f1"], sand: ["#f6f1e8", "#e8e0d2"], rough: ["#cfe0ea", "#c2d6e2"],
        oppJersey: "#3d5a78", oppTrim: "#ffffff", light: null,
        candy: true,
      },
      ambient: "snow",
      side: ["tree", "snowman"],
      tdSound: "jingle",
      decor: ["tree", "snowman"],
      title: "snow",
    },
    halloween: {
      name: "Fright Night",
      season: "Halloween",
      pal: {
        sky: ["#0b0718", "#140c28", "#1f1238", "#2c1a4a"],
        stands: ["#1a1026", "#251733", "#120a1b"],
        crowd: ["#ff7a00", "#8a4fd6", "#ffffff", "#5fd35f", "#ff7a00", "#3b2457", "#e6e6e6", "#ffb347"],
        grass: ["#24452a", "#1e3b24"], grassDot: "#18301d", line: "#ff9a3c",
        wood: ["#4a2e5c", "#3f2650", "#352044"], dirt: ["#5a3a2a", "#4a2f22"],
        water: ["#3b2369", "#4c2e85"], sand: ["#6b5a3a", "#5c4d31"], rough: ["#16301b", "#122817"],
        oppJersey: "#2b2b2b", oppTrim: "#ff7a00", light: "rgba(255,190,90,0.10)",
        ghosts: true,
      },
      ambient: "night",
      side: ["pumpkin", "ghost"],
      tdSound: "spooky",
      decor: ["pumpkin", "ghost"],
      title: "spooky",
    },
    neon: {
      name: "Neon Night",
      plus: true,            // Birdi Plus bonus theme (see B.db.premium)
      pal: {
        sky: ["#0a0420", "#160832", "#260c4a", "#3a1060"],
        stands: ["#140a2a", "#1c0f38", "#0e0620"],
        crowd: ["#ff3ea5", "#2ef2ff", "#fff36b", "#a96bff", "#ff3ea5", "#2ef2ff", "#ffffff", "#7dff8a"],
        grass: ["#10243a", "#0d1f33"], grassDot: "#0a1828", line: "#2ef2ff",
        wood: ["#3a1f5c", "#321a50", "#2a1644"], dirt: ["#3a2350", "#301d44"],
        water: ["#1a3a8a", "#2448a6"], sand: ["#4a3a6a", "#40325c"], rough: ["#0c1c2e", "#0a1726"],
        oppJersey: "#2a2a44", oppTrim: "#ff3ea5", light: "rgba(46,242,255,0.06)",
      },
      ambient: "night",
      side: ["fan"],
      tdSound: "neon",
      decor: [],
      title: "neon",
    },
  };

  /* Auto picks by the date (Eastern, like the daily): Halloween from Oct 15 to Oct 31,
     Snow Bowl for all of December, Retro the rest of the year. */
  function autoTheme(dateKey = B.time.dateKey()) {
    const [, m, d] = dateKey.split("-").map(Number);
    if (m === 10 && d >= 15) return "halloween";
    if (m === 12) return "christmas";
    return "retro";
  }
  const ok = (v) => v === "auto" || !!THEMES[v];
  // A Plus theme falls back to Auto if Plus is off (for example after the preview is turned off).
  const allowed = (v) => ok(v) && !(THEMES[v] && THEMES[v].plus && !B.db.premium.has("themes"));

  let pref = B.db.settings.get("theme");
  if (pref === "football") pref = "retro";
  if (!allowed(pref)) pref = "retro";
  const resolve = () => (pref === "auto" ? autoTheme() : pref);

  B.themes = {
    list: THEMES,
    get pref() { return pref; },
    set pref(v) { pref = allowed(v) ? v : "retro"; B.db.settings.set("theme", pref); },
    id: resolve,
    current: () => THEMES[resolve()],
    auto: autoTheme,
  };
}
