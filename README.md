# Birdi

Birdi is a retro sports-arcade study game with five sports: Football, Basketball, Baseball, Soccer and Golf. You pick General Knowledge or a school class, get a prompt, name an answer, and your play gains more ground the fewer players would give that answer. It runs as plain HTML, CSS and JavaScript, so you can host it on GitHub Pages with no build step.

## Files

```
index.html          the screens and overlays
css/style.css       16-bit look: panels, buttons, LED scoreboard, game screen, animations
css/landing.css     landing page, playbook picker, class trading cards
css/themes.css      page colours for each theme (CSS variables)
js/storage.js       localStorage wrapper (try/catch) and date helpers
js/audio.js         chiptune sound effects (Web Audio)
js/themes.js        theme definitions: Retro (the default) and Snow Bowl
js/config.js        every tunable number: odds blend, points, tier cutoffs, grace window, typo rules
js/match.js         answer checking (normalising, plurals, typos, aliases, last names, numbers)
js/odds.js          odds-based scoring: p → points → Common / Solid / Rare / Legendary
js/data.js          subject/question loading, suggestions, daily and practice decks, answer counts
js/game.js          the 5 sports' rules and the Game class
js/badges.js        badges and lifetime stats
js/skins.js         the 15 skin tones for your player (edit this one list)
js/render.js        the pixel canvas: field, sprites, animations
js/home.js          the landing page's rotating pixel stadiums
js/ui.js            screens, setup, input, results, profile, trophies
data/subjects.json  General Knowledge plus every category and class (the one config file)
data/questions/     one question bank per class, e.g. biology.json, plus general.json
data/answer-stats.json  real answer counts blended into the odds (empty until you merge some in)
tests/match.test.js     answer-checker tests: node tests/match.test.js
tools/estimate-odds.js  fills in "p" for new answers from a rough hint
tools/simulate-odds.js  dev only: 10,000 fake players, prints how often each tier comes up
tools/merge-stats.js    adds exported answer counts into data/answer-stats.json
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
    { "main": "Mars", "p": 0.3 },
    { "main": "Neptune", "p": 0.06 },
    { "main": "Haumea", "aliases": ["haumea dwarf planet"], "p": 0.004 }
  ],
  "decoys": ["Pluto's moon"]
}
```

- `topic` is the unit shown on the prompt card.
- `main` is the answer as shown. `aliases` are other accepted spellings (nicknames, abbreviations, other names).
- `p` is the estimated share of players who'd give this answer: about 0.30 for the most common, 0.01 for obscure, 0.001 or less for real deep cuts. Don't want to guess numbers? Write `"tier": "broad"`, `"medium"` or `"niche"` instead of `p`, then run `node tools/estimate-odds.js`. It fills in `p` for you.
- Aim for 15 or more answers per prompt, from common to rare.
- `"people": true` on a question makes a last name alone count (e.g. "Lincoln"). Prompts that mention presidents, scientists, authors and so on get this automatically. `"people": false` turns it off.
- `decoys` (optional, per question or for the whole file) are believable wrong answers. After 3 letters, up to 3 spelling suggestions appear, drawn from the question's answers and decoys plus other questions on the same `topic`, sorted only by how closely they match. So a suggestion never gives away whether it's right or how rare it is. More decoys make the suggestions harder to read into.
- Adding or changing questions changes the daily shuffle for that class from that day on.
- The existing `p` values were estimated from the old broad/medium/niche tiers and each answer's place in its list, so treat them as a first guess. Real counts (below) correct them over time.

## Answer checking

`js/match.js` decides whether a typed answer counts. It ignores capitals, accents, punctuation, extra spaces and a leading "the/a/an", and it accepts:

- plurals and singulars (cells/cell, mitochondria/mitochondrion, teeth/tooth);
- typos: none for 1–3 letters, one for 4–7 letters, two for 8 or more (a typo is an added, missing, wrong or swapped letter). A typo is not accepted when the typing is just as close to another known term from the subject, such as Iran for Iraq or Austria for Australia, or when two answers are equally close. Numbers must match exactly;
- shared short forms, listed in `GROUPS` in `js/match.js`: USA/US/United States/America, UK/Britain, FDR, JFK, MLK, WWII, H2O/water, CO2, DNA and more. Add a group there to apply it to every question;
- names without middle initials or Jr. (Franklin Roosevelt), and a last name alone on people prompts when no other answer shares it ("Lincoln" works; "Roosevelt" doesn't if both Roosevelts are answers);
- numbers as digits or words (twenty-one = 21, fifth = 5th, World War II = World War 2).

Run the tests after changing it: `node tests/match.test.js`.

**Wrong-answer log.** Every wrong answer is saved on the device with its question id, the typed text and the date. Open **Settings → Answer log**, or go to the site with `#admin` at the end of the address, to see the list, download it as CSV, or clear it. Use it to find right answers that were marked wrong, and add them as `aliases`.

## Scoring

Each accepted answer is scored from its odds, with every number set in `js/config.js`:

- `p = (timesGiven + estimate × 20) / (totalPlays + 20)`: the estimate from the question file, blended with real counts from `data/answer-stats.json` (20 is `blendWeight`).
- `points = round(100 × min(1, log10(1/p) / 2.5))` (2.5 is `pointsDivisor`).
- Tiers: **Common** above 0.10, **Solid** up to 0.10, **Rare** up to 0.03, **Legendary** up to 0.005. Legendary also needs at least 50 real plays of the question (`legendaryMinPlays`); until then such answers score as Rare.
- Football yards and golf distance scale with points. Basketball, baseball and soccer use the tier (Common 1 pt / single / short pass, up to Rare and Legendary 3 pts / home run / goal). Only Legendary gets the big LEGENDARY SHOT! celebration.
- `node tools/simulate-odds.js` plays 10,000 fake players through every question and prints how often each tier comes up (now: Common ≈67%, Solid ≈24%, Rare ≈8%, Legendary ≈1.6% once enough plays exist).

**Real counts.** GitHub Pages has no server, so answer counts are kept on each device. To use them, export them from **Settings → Answer log → Export answer counts**, then run `node tools/merge-stats.js birdi-answer-counts-*.json`. That adds them to `data/answer-stats.json`; commit that file. Merge each export only once.

## Add a badge

Add an entry to the `BADGES` array at the top of `js/badges.js`:

```js
{ id: "sci10", name: "Lab Partner", desc: "Give 10 valid Science answers.",
  tier: "silver", test: (s) => (s.areas.Science?.valid || 0) >= 10 },
```

- `test(stats, game, ctx)` runs after every finished game. Return `true` to unlock the badge.
- `stats` holds lifetime totals: `games`, `wins`, `tds`, `ans` (answers by tier: `broad` = Common, `medium` = Solid, `niche` = Rare, `legend` = Legendary, `inc` = miss), `sports`, `areas` (by category name, or General Knowledge), `subj` (by class). See `record()` in the same file, and add a counter there if you need a new one.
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
