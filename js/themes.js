/* Birdi · themes.js
   Each theme has: a name, the dates it switches on automatically, a canvas palette for the
   field and crowd, ambient effects, and a touchdown sound. Page colours live in css/themes.css
   under body[data-skin="<id>"]. To add a theme: add an entry here and a block there. */
window.B = window.B || {};
{
  const THEMES = {
    retro: {
      name: "Retro",
      dates: null,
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
    },
    christmas: {
      name: "Snow Bowl",
      dates: [[12, 1], [12, 31]],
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
    },
    halloween: {
      name: "Fright Night",
      dates: [[10, 1], [10, 31]],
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
      side: ["pumpkin"],
      tdSound: "spooky",
    },
  };

  function autoTheme(d = new Date()) {
    const md = (d.getMonth() + 1) * 100 + d.getDate();
    for (const [id, t] of Object.entries(THEMES)) {
      if (!t.dates) continue;
      const [[m1, d1], [m2, d2]] = t.dates;
      if (md >= m1 * 100 + d1 && md <= m2 * 100 + d2) return id;
    }
    return "retro";
  }
  let pref = B.store.get("theme", "auto");
  if (pref === "football") pref = "retro";
  if (pref !== "auto" && !THEMES[pref]) pref = "auto";

  B.themes = {
    list: THEMES,
    get pref() { return pref; },
    set pref(v) { pref = THEMES[v] ? v : "auto"; B.store.set("theme", pref); },
    id: () => (pref === "auto" ? autoTheme() : pref),
    current: () => THEMES[pref === "auto" ? autoTheme() : pref],
  };
}
