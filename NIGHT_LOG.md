# Night log

Running notes from the overnight session. The newest step is at the bottom.
All work is on the **`overnight`** branch. `main` (your live GitHub Pages site) was not touched.

## Step 0: Read the codebase, write PLAN.md
- I read every file. The app runs today, with no console spam and no broken links. The gaps are structure and missing features (see PLAN.md).
- **Decision:** I'm working on a branch so a half-finished step can never reach the live site. The branch is pushed to GitHub as I go, as a backup.

## Step 1: Folder structure
- I moved the files into the layout you asked for. Nothing was deleted; every move was done with `git mv`, so history is kept.
  - `styles/`: base.css (was css/style.css), themes.css, landing.css
  - `js/utils/`: helpers (store.js, the localStorage wrapper)
  - `js/data/`: questions.js (was data.js), skins.js, themes.js
  - `js/core/`: game rules and logic (config, match, odds, game, field, badges)
  - `js/components/`: audio.js, stage.js (the pixel canvas, was render.js), hero.js (the landing stadium, was home.js)
  - `js/pages/`: app.js (the screens, was ui.js)
- `index.html`, the tools and the tests now use the new paths.
- **Decision:** I kept plain `<script>` files with no bundler. GitHub Pages can keep serving the repo as it is, and you don't need any build step to play.

## Step 2: Tooling
- `package.json` scripts:
  - `npm start`: local server (`tools/serve.js`, no dependencies);
  - `npm test`: all tests;
  - `npm run lint`: ESLint;
  - `npm run build`, `npm run validate`.
- ESLint 10 is added as a dev-only dependency (free). It found 4 small issues: 2 values that were set and never used, and 2 variables flagged as unused when they're only there to drop properties from a copy. All fixed.
- `.gitignore` now covers node_modules and dist.
- Checked: lint passes, tests pass, and the browser smoke test (desktop and a 375px phone: first-time setup → subject → a game → results, no console errors) passes.

## Step 3: Daily reset at midnight Eastern + daily seed + tests
- New `js/utils/time.js`: "today" is now the **date in New York** for every player, and the countdown runs to midnight Eastern. Daylight-saving days (23 and 25 hours long) are handled.
- New `js/core/seed.js`: the date-seeded shuffle. It's the same function as before, so today's prompt order hasn't changed for anyone. It now lives in its own file so it can be tested.
- New `js/utils/dom.js`: small shared helpers.
- Streaks now step back one calendar day at a time instead of using the device clock.
- New tests (`npm test`):
  - `daily.test.js`: Eastern dates, daylight-saving countdowns, the same deck on every device, and Practice never repeating until the whole set has been seen (run against the real Biology bank);
  - `scoring.test.js`: the points formula, tiers, the Legendary cap, blending real counts, yards and golf distance growing with points;
  - `suggest.test.js`: nothing under 3 letters, at most 3 suggestions, lists that mix in wrong answers, spelling-first order, nothing for nonsense, typos offered the right spelling.
- **Decide:** a player in California now gets the new daily at 9 pm their time, which matches the brief. Streaks saved before tonight were keyed by local date; the gap is a few hours at most, so I didn't convert them.

## Step 4: One data layer (`js/data/db.js`)
- Every saved thing now goes through `B.db`: team, settings, daily results and unfinished dailies, practice "seen" lists, stats, trophies, best scores, the answer log and the premium flag. No other file touches localStorage keys anymore.
- It keeps the **same storage keys**, so everyone's existing team, streaks and stats carry over.
- How to add accounts later is written at the top of `db.js`: keep the interface and swap the storage behind it. It also has an `account` stub with `exportAll()` and `resetAll()`.
- Premium hook: `B.db.premium.isPremium()` / `has(feature)`. It's off by default and nothing uses it yet; the gated features come in a later step.
- New `tests/db.test.js`. Lint, tests and the browser smoke test all pass.
