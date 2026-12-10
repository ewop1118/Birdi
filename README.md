# Birdi

Birdi is a retro sports-arcade study game with five sports: Football, Basketball, Baseball, Soccer and Golf. You pick General Knowledge or a school class, get a prompt, name an answer, and your play gains more ground the more niche your answer is. It runs as plain HTML, CSS and JavaScript, so you can host it on GitHub Pages with no build step.

## Files

```
index.html          the screens and overlays
css/style.css       16-bit look: panels, buttons, LED scoreboard, game screen, animations
css/landing.css     landing page, playbook picker, class trading cards
css/themes.css      page colours for each theme (CSS variables)
js/storage.js       localStorage wrapper (try/catch) and date helpers
js/audio.js         chiptune sound effects (Web Audio)
js/themes.js        theme definitions: Retro (the default) and Snow Bowl
js/data.js          subject/question loading, answer matching, suggestions, daily and practice decks
js/game.js          the 5 sports' rules and the Game class
js/badges.js        badges and lifetime stats
js/skins.js         the 15 skin tones for your player (edit this one list)
js/render.js        the pixel canvas: field, sprites, animations
js/home.js          the landing page's rotating pixel stadiums
js/ui.js            screens, setup, input, results, profile, trophies
data/subjects.json  General Knowledge plus every category and class (the one config file)
data/questions/     one question bank per class, e.g. biology.json, plus general.json
```

## Run it locally

```
python3 -m http.server 8080
```

Then open http://localhost:8080. Opening index.html directly won't work, because the questions are loaded with `fetch`.

## Deploy to GitHub Pages

Push the folder to a repository. Then go to Settings → Pages and choose "Deploy from branch", using `main` and `/ (root)`.

## Subjects and classes

`data/subjects.json` lists General Knowledge and every category with its classes:

```json
{
  "general": { "id": "general", "name": "General Knowledge", "blurb": "...", "file": "data/questions/general.json" },
  "categories": [
    { "id": "science", "name": "Science", "icon": "🔬", "classes": [
      { "id": "biology", "name": "Biology" }
    ] }
  ]
}
```

- To add a class, add `{ "id": "...", "name": "..." }` to a category and create `data/questions/<id>.json`. (`file` is optional; it defaults to that path.)
- To add a category, add a new object to `categories`.
- Each class gets its own daily (one per sport, the same for everyone, new at local midnight) and its own practice deck. Practice never repeats a question in a class until every question there has been seen.

## Add a question

Add an object to the `questions` array of a class file, e.g. `data/questions/biology.json`:

```json
{
  "prompt": "Name a planet or dwarf planet.",
  "topic": "Astronomy",
  "answers": [
    { "name": "Mars", "tier": "broad" },
    { "name": "Neptune", "tier": "medium" },
    { "name": "Haumea", "tier": "niche", "aliases": ["haumea dwarf planet"] }
  ],
  "decoys": ["Pluto's moon"]
}
```

- `topic` is the unit shown on the prompt card.
- `tier`:
  - `broad` is an answer most people would say;
  - `medium` is a solid answer;
  - `niche` is a deep cut.
- Aim for 15 or more answers per prompt, with a few in each tier.
- `aliases` are other accepted spellings. Case, accents and punctuation are ignored, and close typos trigger the "Did you mean" chip.
- `decoys` (optional, per question or for the whole file) are believable wrong answers. After 3 letters, up to 3 spelling suggestions appear, drawn from the question's answers and decoys plus other questions on the same `topic`, sorted only by how closely they match. So a suggestion never gives away whether it's right or how rare it is. More decoys make the suggestions harder to read into.
- Adding or changing questions changes the daily shuffle for that class from that day on.

## Add a badge

Add an entry to the `BADGES` array at the top of `js/badges.js`:

```js
{ id: "sci10", name: "Lab Partner", desc: "Give 10 valid Science answers.",
  tier: "silver", test: (s) => (s.areas.Science?.valid || 0) >= 10 },
```

- `test(stats, game, ctx)` runs after every finished game. Return `true` to unlock the badge.
- `stats` holds lifetime totals: `games`, `wins`, `tds`, `ans.niche`, `sports`, `areas` (by category name, or General Knowledge), `subj` (by class). See `record()` in the same file, and add a counter there if you need a new one.
- `game` is the game that just finished: its `sport`, `plays`, `result` and `s` (sport state).
- `ctx` holds streaks (`longest`), `dailyToday` and `themeId`.
- `tier` is one of `bronze`, `silver` or `gold`.

## Add a theme

1. **`js/themes.js`:** add an entry to `THEMES`. Copy `retro` and change:
   - `name`;
   - `pal`: the canvas colours;
   - `ambient`: `"clouds"`, `"snow"` or `"night"`;
   - `side`: the sideline sprites;
   - `tdSound`;
   - `decor` and `title`: sprites beside the landing-page title, and an optional title style.
2. **`css/themes.css`:** add a `body[data-skin="yourid"] { ... }` block with the same variables as the others.
3. The theme then appears in Settings. Retro is always the default; other themes are picked by hand.

## Skin tones

Edit the `B.SKIN_TONES` list in `js/skins.js`. Each entry has a `hex` colour, a `name` (read out by screen readers) and a `kind` (`real` or `fun`). Players save the hex value, so you can reorder the list safely.

## Performance notes

Birdi is built to run smoothly on a school Chromebook:

- **One small canvas.** It is 320×144, scaled up with pixelated rendering.
- **Pre-rendered art.** Backgrounds are drawn once per scene. Sprites and text are drawn once and cached.
- **Low idle frame rate.** The animation loop drops to about 12 fps when nothing is moving and pauses when the tab is hidden.
- **Light CSS.** There are no blur or backdrop filters.
- **Reduced motion.** The "Reduce motion" setting, or your system's reduced-motion preference, turns off shake, particles and long tweens.
