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
  };

  // Retro is the base theme. Others are picked by hand in Settings.
  let pref = B.db.settings.get("theme");
  if (!THEMES[pref]) pref = "retro";   // old saves: "auto", "football", or the removed Halloween theme

  B.themes = {
    list: THEMES,
    get pref() { return pref; },
    set pref(v) { pref = THEMES[v] ? v : "retro"; B.db.settings.set("theme", pref); },
    id: () => pref,
    current: () => THEMES[pref],
  };
}
