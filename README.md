# Birdi

Birdi is a 16-bit study game with five sports: Football, Basketball, Baseball, Soccer and Golf. You get a prompt, name an answer, and your play gains more ground the more niche your answer is. It runs as plain HTML, CSS and JavaScript, so you can host it on GitHub Pages with no build step.

## Files

```
index.html          the screens and overlays
css/style.css       16-bit look: panels, buttons, scoreboard, animations
css/themes.css      page colours for each theme
js/storage.js       localStorage wrapper (try/catch) and date helpers
js/audio.js         chiptune sound effects (Web Audio)
js/themes.js        theme definitions: Retro, Christmas, Halloween
js/data.js          prompt loading, answer matching, daily and practice decks
js/game.js          the 5 sports' rules and the Game class
js/badges.js        badges and lifetime stats
js/render.js        the pixel canvas: field, sprites, animations
js/ui.js            screens, setup, input, results, profile, trophies
data/prompts.json   the prompt bank
```

## Run it locally

```
python3 -m http.server 8080
```

Then open http://localhost:8080. Opening index.html directly won't work, because the prompts are loaded with `fetch`.

## Deploy to GitHub Pages

Push the folder to a repository. Then go to Settings → Pages and choose "Deploy from branch", using `main` and `/ (root)`.

## Add a prompt

Add an object to `data/prompts.json`:

```json
{
  "id": "sci-planets",
  "area": "Science",
  "subject": "Astronomy",
  "prompt": "Name a planet or dwarf planet.",
  "answers": [
    { "name": "Mars", "tier": "broad" },
    { "name": "Neptune", "tier": "medium" },
    { "name": "Haumea", "tier": "niche", "aliases": ["haumea dwarf planet"] }
  ]
}
```

- `id` must be unique. Adding or changing prompts changes the daily shuffle from that day on.
- `area` is one of Science, History, Geography, English or Math. A new area name also works and shows up in the Practice filter.
- `tier`:
  - `broad` is an answer most people would say;
  - `medium` is a solid answer;
  - `niche` is a deep cut.
- Aim for 15 or more answers per prompt, with a few in each tier.
- `aliases` are other accepted spellings. Case, accents and punctuation are ignored, and close typos trigger the "Did you mean" chip.

## Add a badge

Add an entry to the `BADGES` array at the top of `js/badges.js`:

```js
{ id: "geo10", name: "Globetrotter", desc: "Give 10 valid Geography answers.",
  tier: "silver", test: (s) => (s.areas.Geography?.valid || 0) >= 10 },
```

- `test(stats, game, ctx)` runs after every finished game. Return `true` to unlock the badge.
- `stats` holds lifetime totals: `games`, `wins`, `tds`, `ans.niche`, `sports`, `areas`, `subj`. See `record()` in the same file, and add a counter there if you need a new one.
- `game` is the game that just finished: its `sport`, `plays`, `result` and `s` (sport state).
- `ctx` holds streaks (`longest`), `dailyToday` and `themeId`.
- `tier` is one of `bronze`, `silver` or `gold`.

## Add a theme

1. **`js/themes.js`:** add an entry to `THEMES`. Copy `retro` and change:
   - `name`;
   - `dates`: the month/day range when it switches on automatically, e.g. `[[2, 10], [2, 14]]`;
   - `pal`: the canvas colours;
   - `ambient`: `"clouds"`, `"snow"` or `"night"`;
   - `side`: the sideline sprites;
   - `tdSound`.
2. **`css/themes.css`:** add a `body[data-skin="yourid"] { ... }` block with the same variables as the others.
3. The theme then appears in Settings, next to "Auto".

## Performance notes

Birdi is built to run smoothly on a school Chromebook:

- **One small canvas.** It is 320×144, scaled up with pixelated rendering.
- **Pre-rendered art.** Backgrounds are drawn once per scene. Sprites and text are drawn once and cached.
- **Low idle frame rate.** The animation loop drops to about 12 fps when nothing is moving and pauses when the tab is hidden.
- **Light CSS.** There are no blur or backdrop filters.
- **Reduced motion.** The "Reduce motion" setting, or your system's reduced-motion preference, turns off shake, particles and long tweens.
