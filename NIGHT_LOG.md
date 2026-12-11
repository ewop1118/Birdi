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

## Step 5: Structured question files + validator
- Each class file in `data/questions/` now also has `id`, `name`, `category` and `categoryId` at the top, and **every question has a stable `id`** (the same ids the game already used, so saved answer counts and "seen" lists carry over). Nothing was removed or reworded; these are additions only.
- Two questions shared an id with another question in the same file (General #30 and Physics C: E&M #18). Each got a unique id.
- New `tools/validate-questions.js` (`npm run validate`, and part of `npm test`). It checks unique ids, repeated prompts, at least 8 answers, odds on every answer, duplicate answers, and decoys that the matcher would wrongly accept. It also prints each class's rarity spread. Result: 1,005 questions in 20 files, no errors.

## Step 6: Navigation, pages, tutorial, text size
- **Router:** every screen now has its own address: `#/`, `#/daily`, `#/practice`, `#/subjects`, `#/team`, `#/profile`, `#/stats`, `#/trophies`, `#/settings`, `#/how`, `#/results`, `#/admin`. The browser Back button works, and links can be bookmarked. Old links (`#football`, `#admin`) still work. Any unknown address shows a friendly "Out of bounds!" 404 screen with a way home.
- **Top nav on every page:** Home, Play Daily, Practice, Subjects, Profile, Settings, How to Play. On phones it folds into a "Menu" dropdown that Esc closes. The current page is highlighted (and marked for screen readers).
- **Back button on every screen** except home and the game itself (leaving a game goes through the existing quit flow). There are no dead ends.
- **Settings is now a full page:** sound, theme, text size (Small/Normal/Large/Huge, saved), reduce motion, scanlines, play clock, spelling suggestions, edit team, show the tutorial again, answer log, reset all data (asks first), and the Plus card.
- **How to Play page** has the rules plus how each sport turns points into yards, runs, etc.
- **Stats page:** streak, best streak, games, rarity mix, the last 7 days, and a per-subject table. It has an empty state with buttons to start playing.
- **First-time tutorial:** 3 short cards shown before your first game. It's skippable, and the play clock is paused while it's open. You can replay it from Settings or How to Play.
- **Leaving and resuming:** if you leave a daily mid-game and come back, it picks up where you were (this already saved; now navigation respects it).
- **Accessibility:** skip-to-content link, visible focus outlines, focus moves to each page's heading.
- Checked: lint, tests, the smoke test, and a nav test that visits every route on desktop and 375px phone (titles, both back buttons, menu + Esc, text size persists, no sideways scrolling, tutorial and skip, leave and resume a game, reload). No console errors.
- **Decide:** the old settings and help pop-ups were replaced by pages. The old header buttons (profile, trophies, settings) are now in the nav, and Trophies is reached from Profile and Stats.

## Step 7: Seasonal themes (Auto, Halloween back) + a Plus theme
- **Fright Night (Halloween)** is back: a night sky with a moon, pumpkins and ghosts in the stands and beside the title, orange and purple page colors, ghost fans in the crowd, and a new spooky touchdown sting. It reuses the code from before it was removed.
- **Auto (seasonal)** option in Settings: Fright Night from Oct 15 to 31, Snow Bowl in December, Retro the rest of the year. It uses the Eastern date, like the daily.
- **Neon Night**, a new bonus theme for **Birdi Plus** (cyan and pink synthwave, glowing title, its own touchdown arpeggio). It's locked unless the Plus preview is on, and if Plus gets turned off you drop back to Retro. This is premium gate #1.
- **Decide:** **Retro is still the default.** I didn't make Auto the default, because you asked earlier for Retro as the base look. Change `theme: "retro"` to `"auto"` in `js/data/db.js` DEFAULTS if you'd like seasons to switch on their own for everyone.
- **Decide:** earlier you asked to remove Halloween, but tonight's brief lists it as a seasonal theme, so it's back as an *option* (only on if picked or via Auto in late October).

## Step 8: Premium gate #2: any jersey color
- In team setup, Plus players get an **"Any color"** picker next to the 12 jersey and trim swatches. Free players see a locked "Any color · Plus" chip, and tapping it explains what it is. Core play is never blocked.
- Both Plus extras (Neon Night and any color) are listed in `B.db.premium.FEATURES` and shown on the Plus card in Settings. "Preview Plus on this device" is a testing switch; **there is no payment code anywhere.**
- **Decide:** whether these are the right two Plus perks, and whether to keep or hide the preview switch before launch.

## Step 9: SEO, icons, share preview, 404 page
- `index.html`: a real meta description, theme color, favicon, Apple icon, web manifest, and Open Graph and Twitter tags. Links shared in iMessage, Discord and so on now show a big preview picture.
- `assets/favicon.svg`: a pixel football on turf. `icon-180.png` and `icon-512.png` are made from it.
- `assets/og-image.png` (1200×630) is a screenshot of the real title screen. `tools/make-images.js` rebuilds it and the icons (it uses Playwright, which is free and only needed if you want to redo the pictures).
- `site.webmanifest`: "Add to Home Screen" gets a proper name and icon.
- `404.html` at the root: a matching "Out of bounds!" page for mistyped URLs, with a button back. It works both on GitHub Pages under `/Birdi/` and on a root domain.
- I kept the existing `claude:search` meta tag as it was (it's your content).
- **Decide:** the share tags point at `https://ewop1118.github.io/Birdi/`. If you move to Netlify, Vercel or your own domain, update the 4 URLs at the top of `index.html`.

## Step 10: Production build + deploy configs
- `npm run build` creates `dist/` with no dependencies. It checks the questions, copies only what the game needs, stamps a new version on every file (so players don't get stale cached files after an update), shrinks the question files by about 680 KB, and fails if `index.html` points at a missing file or mentions localhost.
- `npm run preview` serves `dist/`. The built copy passes the same browser smoke test.
- `netlify.toml` and `vercel.json` are ready: connect the repo and they build and serve `dist/`. Both free tiers are enough.
- **GitHub Pages keeps working exactly as now** (it serves the repo files directly; there's no build step). The build is optional and only for Netlify, Vercel or anywhere else.

## Step 11: Accessibility pass
- Ran the free axe-core checker on every page in all 4 themes (Retro, Snow Bowl, Fright Night, Neon Night). It found and I fixed:
  - the Sound button's spoken name didn't match its visible text ("Sound" vs "Sound off");
  - two sport headings on How to Play were too low-contrast (football orange, golf purple), so they're lightened a bit;
  - the game screen had no page heading, so it now has a hidden one ("Football · Daily") for screen readers;
  - the playing field canvas is now announced as an image with its description.
- After the fixes there are **0 violations** on every page and theme. Already in place: labels on every input, the autocomplete as a proper combobox (arrow keys, Enter, Esc), focus outlines, the skip link, and alt text on images.

## Step 12: Share link + profile empty state
- The Wordle-style share text (emoji squares for each play's rarity) now ends with the game's link, so friends can tap straight in.
- Profile before your first game shows a "Rookie season!" note with Play Daily and Practice buttons instead of a wall of zeros. Stats already had an empty state, and the trophy case shows all trophies as locked with how to earn them.
- Checked question counts: every class has 50–52 questions, and all four rarity tiers show up in every class.

## Step 13: README
- Rewritten for the new layout: quick start, every npm command, deploying to GitHub Pages, Netlify or Vercel, project structure, routes, the data layer, the daily (midnight Eastern), Plus hooks, and adding questions (with ids and `npm run validate`), themes, badges and skin tones. The older detailed sections (answer checking, scoring, real counts, performance) are kept, with their paths updated.

## Step 14: Error states for question loading
- If a class's questions can't load (offline, a flaky school network), the player now gets a clear message: a toast on start, plus a note on the subject picker saying to check the connection and pick the class again. Before, they were dropped on the picker with no explanation. Tested by blocking the file in the browser.
- Already in place: a loading screen while the game starts, and a "Reload / Reset saved data" screen if the app itself fails to start.
- New `tests/themes.test.js`: Auto season dates, Plus gating for Neon Night, and old saves falling back safely.

---

# Wrap-up (read this first)

**Everything is on the `overnight` branch** (30 commits), pushed to GitHub. `main` and the live site are untouched. To ship it:
```
git checkout main && git merge overnight && git push
```
(or open a pull request from `overnight` on GitHub and merge it there). GitHub Pages then updates in a minute or two.

## What got done
- **Phase 1:**
  - new folder layout (styles / utils / data / core / components / pages);
  - ESLint with 0 errors;
  - no console spam (there wasn't any to begin with) and no dead code I could find, so nothing needed moving to `/archive`;
  - every question has a stable id and category, checked by a validator;
  - README rewritten.
- **Phase 2:**
  - top nav on every page (phone dropdown), back buttons everywhere, and a 404 screen plus `404.html`;
  - How to Play page and a skippable 3-card tutorial;
  - Settings page: sound, theme incl. Auto (seasonal), reduce motion, text size, and more;
  - keyboard: Enter submits, Esc closes menus and the tutorial, arrow keys move through suggestions;
  - loading, error and empty states; works at 375px (tested); progress saves locally;
  - Wordle-style share with a link;
  - axe accessibility checker: 0 violations on every page in every theme.
- **Phase 3:**
  - the daily resets at **midnight Eastern** with a seeded order;
  - Practice never repeats until the whole set is used;
  - Stats page (streaks, bests, rarity mix, last 7 days, per subject);
  - one data layer (`B.db`) with a premium flag gating 2 cosmetic extras;
  - meta description, favicon, icons, social preview picture;
  - `npm run build` to `dist/`, plus Netlify and Vercel configs;
  - 49 tests (matching, autocorrect, suggestions, scoring, the daily seed and Eastern time, the data layer, themes, the question validator, and a check that every one of the 27,000+ answers and aliases matches itself).
- **Phase 4:**
  - Fright Night (Halloween) is back, and the new Neon Night (Plus) theme has its own sounds;
  - every animation respects Reduce motion;
  - every class has 50–52 questions; in simulated play the tier mix is on target (Common 67%, Solid 24%, Rare 8%, Legendary about 1.6% once enough real plays exist).
- **Checked:** the questions and answers are **byte-for-byte the same** as on `main` (only ids and category fields were added).

## Half-done / not done
- **More questions:** I didn't write new questions; every class already has 50–52. Instead, Step 15 fixed the rarity spread in the 6 classes where mid-level answers almost never scored as Rare (by re-estimating odds only). Writing more answers is still the best long-term improvement.
- **Real answer counts** are still per-device (GitHub Pages has no server). Odds stay estimates until you merge exports with `tools/merge-stats.js`. Legendary needs 50 real plays per question, so in practice it can't happen yet. That's intentional and unchanged.
- **Accounts / sign-in:** only a stub (`B.db.account`) with export and reset. `db.js` explains how to plug in a backend later.

- **Later (Steps 21–22):**
  - fairer typo handling for swapped letters (0 wrong matches across 15,189 test typos);
  - Stats page polish;
  - a performance check;
  - a live check that the daily reset at midnight Eastern really happened tonight at 00:00 EST.
- **Answer fixes after the wrap-up (Steps 18–20):**
  - 7 garbled answers repaired (lost parentheses, e.g. `Limit of^n`);
  - element symbols, `inf/inf`-style forms, `Ud.`, `==` and similar are now accepted;
  - the validator flags garbled text;
  - a new test makes sure every alias matches its own answer.

## Bugs I couldn't fix
- None known. One note: full-page screenshots show a darker band where the scanline overlay ends. It's a screenshot artifact of a fixed overlay, not visible in real use.

## Next steps (most important first)
1. **Merge `overnight` into `main`** after a quick play on your phone (try Settings → theme → Auto, text size, and the tutorial).
2. **Collect real answer counts** from friends or classmates (Settings → Answer log → Export) and merge them, so rarity reflects real players and Legendary unlocks.
3. **Add mid-rarity answers** to Statistics, Calculus and Physics C, then run `npm run validate`.
4. **Decide on Plus:** keep or replace the two perks, hide the "Preview Plus" testing switch before launch, and pick a payment provider later (nothing is wired up).
5. **Offline play** (a service worker), useful on school Wi-Fi. I didn't add it tonight because a caching mistake can leave players stuck on an old version.
6. **A small free backend** (e.g. a shared answer-count endpoint) if you want global rarity and leaderboards. `B.db` is the only file that would change.

## Needs your input
- **Merging to `main` (= going live).** I left this to you, even with the go-ahead to not wait for approval: it publishes to every player at once, and the branch is one command away from live. Everything is tested, including an upgrade from the current live save data (Step 17), so it should be safe to merge as is.

## Decisions to double-check
- **Odds re-estimated** for 537 answers in Statistics, Calculus, Physics C (both), CS A and US Gov so mid-level answers score as Rare (Step 15). Revert with `git revert 8bcbe96 1d8d02e` if you prefer the old numbers.
- "No wrong answers" is still handled as before: a wrong answer is a missed play (an incomplete pass, a strike, etc.) rather than being rejected outright. Tell me if you meant something stricter or looser.
- **Halloween is back** as a theme (only when picked, or via Auto from Oct 15 to 31), even though you'd asked earlier to remove it, because tonight's brief lists it.
- **Retro stays the default.** Auto (seasonal) is an option. Switch the default in `js/data/db.js` if you prefer Auto.
- **The daily switches at midnight Eastern for everyone** (9 pm in California). Streaks saved before tonight were keyed by local date; at most a few hours' difference, so not converted.
- **The Settings and Help pop-ups became full pages**, and the old header buttons moved into the top nav.
- **Plus preview switch** in Settings is for testing only, and there's no payment code.
- **Share-preview URLs** point at the GitHub Pages address; update them if the domain changes.

## Step 15 (after the wrap-up): Better rarity spread in Statistics, Calculus and Physics C
- **Problem:** in simulated play these 4 classes gave a Rare answer only about 3% of the time (target about 8%; Biology gets 11%). The cause: the odds were first estimated from the common/medium/niche labels, and these classes have only about 4 "medium" answers per prompt. So the odds dropped straight from about 0.03 to about 0.002, skipping the Rare band, and good mid-level answers like "Prospective study" or "Poisson distribution" scored as if almost nobody would say them.
- **Fix:** on prompts with at most one Rare-band answer, the top 3 niche answers *in your existing order* move to 0.02, 0.013 and 0.008. That's 404 answers' estimated odds across the 4 files. **No answer, alias, prompt or order changed**; only `p` numbers moved, and the diff is `p` lines only.
- **Result:** Rare is now about 6% in these classes, and overall Common 66%, Solid 24%, Rare 8.3%, Legendary 1.5% (target ≈8% / ≤2%).
- **Decide:** if you'd rather keep the original numbers, revert this one commit (`git revert 8bcbe96`). Real answer counts will correct the estimates either way once you merge some in.
- **Same fix for Computer Science A and US Government** (Rare was 4.6% and 5.3%): 133 more answers re-estimated the same way. Every class is now at 6–18% Rare in simulation, and overall Rare is 8.5% and Legendary 1.4%. A few promoted answers are debatable (e.g. `transient` in CS A). Lower them by hand if you disagree; the order you wrote them in decided which moved.

## Step 16: Cache-busting version bump
- Every script and stylesheet link (and the question-file fetch) now ends `?v=20261213` instead of `?v=20261212`. GitHub Pages serves the source files directly, and `main` uses the same old number, so without this, returning players could mix cached old scripts with the new page after the merge and see a broken game. **Bump this number whenever you change JS or CSS** (the README says so too; `npm run build` does it automatically for Netlify and Vercel).

## Step 17: Upgrade test (old saves → new version)
- Played a game on the current live version (`main`), copied its saved data into the new version, and visited every page. Team, theme, stats, best scores, trophies and the answer log all carried over, with no errors.
- Players who had already closed the old How to Play pop-up now skip the new first-game tutorial (it's still in Settings → Show the tutorial again). New players still see it.
- Known one-time effect: on the day you merge, a daily played under the old local date can be replayed once if the player's local date and the Eastern date differ (late evening in the Eastern time zone or anywhere west of it). Not worth special code.

## Step 18: Accept common ways of typing answers on thin prompts
- I tested realistic typings on the prompts with the fewest answers and found correct answers being marked wrong. I added them as **aliases only** (nothing removed or changed):
  - Calculus, indeterminate forms: `inf/inf`, `infinity/infinity`, `0*infinity`, `1^infinity`, `infinity^0` and spoken versions (`0^0` and `infinity - infinity` were removed again in Step 20).
  - Chemistry, gases at room temperature: element symbols and formulas (`O2`, `O`, `He`, `Ne`, `Cl2`, `Rn`…). Checked that wrong symbols like `Na`, `Fe`, `Hg` and `Br` are still rejected.
  - Environmental Science, greenhouse gases: `water`, `H2O`, `laughing gas`, `freon`.
  - Spanish, subject pronouns: `Ud.`, `Uds.`, `Vd.`, `Vds.`
  - CS A, access modifiers: `default` / `default access` / `no modifier` for package-private.
- Known limit: the `∞` symbol isn't recognized (the answer checker drops symbols); typing "infinity" or "inf" works.
- **Element symbols, more broadly:** 57 more symbol aliases on Chemistry and Environmental Science prompts whose answers are element names: `Au`, `Ag`, `Fe`, `Na`, `K`, `Pb`, `Hg`, `U`… on prompts like precious metals, metals that react with water, elements named after places or people, and pollutants. I skipped `No` (Nobelium), `As` and `Be` because they're everyday words a player might type, and the allotrope prompt, where a bare symbol isn't the answer. The validator still passes, including the check that no decoy gets accepted.

## Step 19: Repaired 7 garbled answers (present since the question files were first created)
- Some answers had lost text in parentheses when the files were generated, so they read like `Limit of^n`. Restored to what they clearly meant, with short typed forms added as aliases. The exact before and after:
  - calculus #36: "Limit of^n" → "Limit of (1 + 1/n)^n is e"
  - calculus #45: "Limit of/x equals 0" → "Limit of (1 - cos x)/x equals 0"
  - calculus #45: "Limit of^n equals e" → "Limit of (1 + 1/n)^n equals e"
  - calculus #45: "Limit of/x equals 1" → "Limit of (e^x - 1)/x equals 1"
  - calculus #45: "Limit of^n equals e^k" → "Limit of (1 + k/n)^n equals e^k"
  - statistics #36: "z = / standard deviation" → "z = (x - mean) / standard deviation"
  - computer-science-a #32: "Reference equality (" (aliases [")"]) → "Reference equality (==)"
- The stray `)` alias on "Reference equality" was a leftover of the same bug; it's replaced by `==`.
- Also on Calculus "Name a key value or limit to memorize": short forms like `sin x / x`, `tan x / x`, `1/x` and `x^x` now count.
- **Double-check** my reading of the 4 limit answers: (1 − cos x)/x → 0, (1 + 1/n)^n → e, (eˣ − 1)/x → 1, (1 + k/n)^n → eᵏ. These are the standard ones, and their order and odds fit.
- The validator now flags garbled answers like these (unbalanced parentheses, `of^`, `= /`, punctuation-only), so `npm test` catches it if it happens again. Checked that it catches all 7 old strings and none of the real formulas (`(1 + x)^k`, `omega = 1 / sqrt(LC)`, `==`, `¿Qué?`…).

## Step 20: Every answer must match itself (new test)
- New `tests/selfmatch.test.js` types all 27,224 answers and aliases exactly as written and checks each is accepted as *that* answer. It found 3 problems, all in aliases I'd added in Step 18: the checker treats `-`, `/` and `^` as spaces, so `infinity - infinity` read as "Infinity over infinity" and `0^0` as "0/0". I removed those 3 aliases; spelled-out forms like "infinity minus infinity" and "zero to the zero" still work. Everything else in your files already passed.

## Step 21: Typo sweep + fairer handling of swapped letters
- Swept every answer of 5+ letters with a typical typo (two neighbouring letters swapped), 15,189 cases. **None was accepted as a different answer.** 116 were rejected, though, mostly by the guard that refuses a typo when it's just as close to a known *wrong* answer: `Hrose` (horse) is also one letter from `rose`, `Prero` (perro) from `pero`, and so on.
- Change in `js/core/match.js`: when the typo is a neighbouring-letter swap of the best answer, it wins over a wrong answer that's only as close by a dropped or added letter. Typing a known wrong answer exactly (Iran for Iraq) is still always wrong. Rejections fell from 116 to 38, still with 0 wrong matches, and a new test in `match.test.js` covers it.
- The 38 left are deliberate: misspelled number words (`Seventeenht Amendment`, `Secodn`: numbers must be exact), two answers on the same prompt that are one swap apart (`Carte`/`Craie`, `Manger`/`Gagner`, `Ester`/`Ether`), and 3-letter words (`cos`, `csc`).
- **Decide:** whether misspelled number words should get typo help. I left the existing "numbers must match exactly" rule alone.

## Step 22: Stats page polish (checked with real game data)
- Played games on desktop and phone, then looked at Stats and Profile with data (no errors, no sideways scrolling).
- The 7-day strip labels (`12-04`) wrapped onto two lines on phones; they're now a weekday plus day number ("Thu 10"), with the full date on hover.
- Legendary's color (`#ffd84a`) was nearly the same yellow as Solid (`#ffe14d`). Legendary is now a gold-and-orange stripe everywhere it's drawn as a bar (the Stats rarity bar, the results drive chart), and the legend uses real color swatches.
- Performance check with the CPU slowed 4×, like a cheap Chromebook: home ready in 0.8 s, a game starts in 0.3 s, the title screen runs at 60 fps, and there's one 330 ms task while the stadium pictures are drawn at load. Nothing to fix.

---

# Daytime additions (you asked for these)

## Version number (v1.2.0)
- A footer on every page (except during a game) shows **Birdi v1.2.0**, plus links to How to play, Leaderboard and Settings. Settings shows the full version with the build stamp, e.g. `v1.2.0 · build 20261213`, which tells you exactly which files the browser loaded (handy when checking an update is live).
- The version lives in `js/core/config.js` (`version`) and `package.json`. Bump both for each release.

## Daily leaderboard (`#/leaderboard`, new "Leaderboard" item in the top menu)
- **Today's champions:** for every subject someone played today, the best team in each of the 5 sports.
- **Standings:** pick a subject and a sport to see the full ranking (top 25, plus your own row if you're lower), with time and Rare+ answers. Your row is highlighted with a "You" tag.
- Only Daily games count (everyone gets the same prompts). Ranking: the game result, then faster time, then more Rare+ answers. It resets at midnight Eastern.
- The results screen after a daily says where you placed ("3rd of 41 today in General Knowledge · Football") and links to the board.
- **Needs you, to go live across players:** GitHub Pages can't store data, so until it's connected the board shows only the dailies finished on your own device (and says so). Connecting a free Supabase project takes about 5 minutes: README → "Daily leaderboard" has the SQL to paste and where to put the two values (`js/data/leaderboard.js`, top of the file). No credit card, and the key is a public one meant for web pages.
- **Privacy and safety:** only the team name, score, time, Rare+ count and a random device id are sent; never the city or answers. Names are trimmed to 16 characters and checked against a word list ("Mystery Team" if they fail; tested so names like "Canal Kings", "Essex" and "Scunthorpe FC" still pass). Players can opt out in Settings. The table rules let anyone read and add today's scores, but nobody can edit or delete them.
- **Know:** scores come from the browser, so someone determined could fake one. That's fine for friends and classes; delete bad rows in the Supabase table editor.
- Tested: 7 new unit tests (ranking, champions, name cleaning, local mode, the exact request sent, opting out, re-sending scores that didn't arrive), and a browser run against a stand-in database on desktop and phone (posting, "3rd of 3" on results, subject and sport switching, no console errors, 0 accessibility problems).

## Play clock: 25 seconds
- The play clock is now **25 seconds** per answer (it was 20). Updated everywhere it's mentioned: the clock itself, Settings ("25-second play clock"), How to Play, the tutorial and the "Beat the Clock" trophy. The warning colors still kick in at 14 and 10 seconds, and the ticking at 5. You can still turn the clock off in Settings.

## Question check (v1.2.1): every question, three passes
You asked me to triple-check all the questions. All 1,005 prompts and about 23,000 answers in the 20 subjects.
- **Pass 1, reading:** I read every prompt and every answer, subject by subject, checking that each answer really answers its prompt and that the text isn't cut off or garbled.
- **Pass 2, fixing:** 71 changes, all listed with the reason in `archive/questions/qc-2026-12-10.json` (nothing deleted; removed answers are kept there whole, with their odds).
  - **50 answers removed** because they're wrong for the prompt. Examples: Valley Forge as a Revolutionary War battle (it was a winter camp), "surface area" as something that changes friction and "wave frequency" as something that changes wave speed (both classic misconceptions), a satellite as an object in equilibrium, Beryllium as a metal that reacts with water, Hokusai as a Western painter, Badminton as a ball sport, Shaka Zulu and Yaa Asantewaa under "before 1800", Churchill's "Iron curtain" as an American quote, "Lift Every Voice and Sing" (1900) as a Harlem Renaissance work.
  - **9 answers reworded** because their text was cut off or garbled, e.g. calculus `f'(c) = (f(b) - f(a)) /` → `... / (b - a)`, CS A `Using = instead of =` → `Using = instead of ==`, two E&M current formulas missing their `emf/R`.
  - **10 prompts reworded** so they fit the answers they already accept, instead of removing good answers. E.g. "Name a simple machine" → "Name a simple machine or a simple-machine term" (it accepts Fulcrum, Effort, Mechanical advantage), "Name an amendment to the Constitution and what it does" → "Name an amendment to the Constitution". Question ids are unchanged, so past dailies and stats still line up.
  - **2 duplicates merged** into aliases ("Half-Way Covenant", "Harriet E. Wilson" was listed separately from "Harriet Wilson").
- **Pass 3, machine checks:** the question validator (0 errors, 0 warnings), every answer and alias still matches itself (self-match test), the 15,157-typo sweep (0 typos matched a different answer, same 38 deliberate rejections as before), and all unit, lint and browser smoke tests.
- The validator now also flags answers that end in a dangling `=`, `/` or `^` (it would have caught 3 of the cut-off answers above).
- Version is now **1.2.1** and the file stamp is `?v=20261214`, so browsers fetch the corrected questions instead of a cached copy.
- **Decide (optional):** I was conservative. I left in loosely related answers that a student could reasonably type (e.g. "Related rates" was removed from "derivative rules", but "Activation energy" stays under "factors that affect enzymes"). If you want a stricter pass on any subject, say which.

## Answer checking (v1.2.2): right answers count, wrong ones don't
Goal: what a player types should be marked correct only when it really is a right answer.

**How it was tested.** A new script tries every other answer, alias and decoy from the same subject on each prompt. That is 1,300,926 wrong answers. It lists every one the game accepts.

**What was wrong.** 83 real but wrong words were passing as typos of a right answer: Hoover for Hooker, Plath for Plato, Adams for Jane Addams, Mandarin for Mandolin, colon for codon, LEED for lead. The typo guard only knew each answer's main name, not its aliases and last names. It now knows them all, and wrong-answer typo matches went from 83 to 0.

**Other matcher fixes** (js/core/match.js):
- A trailing "x" is only a Roman numeral (10) after words. "ln x" no longer matches "ln 10", and "1 0" isn't squashed into "10".
- Dropping a middle initial now applies to people's names only. "x^x" no longer matches "x e^x".
- œ, æ, ß and ø are spelled out (oe, ae, ss, o). French "sur" no longer matches "sœur".
- "1,000" equals "1000". "vs"/"versus" equals "v.", and a middle "a" or "v." may be left out ("Override veto", "Roe Wade").
- Questions can now have a `reject` list for look-alikes that are wrong:
  - Spanish: "porque" on the question-word prompt, "por qué" on the connecting-word prompt;
  - French: "leurs" on the pronoun prompt, because the pronoun "leur" never takes an s.

**What was kept on purpose.** The remaining 330 acceptances were all reviewed. They are last names (Tubman, Douglass), singular/plural (Outlier/Outliers), and spacing variants (boxplot). All are fair to accept.

**Results:**
- Typo sweep: 15,157 typos, 0 matched a different answer.
- Every listed spelling still matches its own answer (27,169 checked).
- 4 new matcher tests, 22 in all; all tests and the smoke test pass.

Version 1.2.2, cache stamp `?v=20261215`.

## Sports update (v1.3.0): soccer passing, new Lacrosse, basketball possessions
Same answer scoring in every sport (points 0–100 from how rare the answer is; Common / Solid / Rare / Legendary). What changed is what a play *does*:

**Soccer** (js/core/game.js, js/components/stage.js)
- Full field, six a side (a goalie and five outfield players each), defenders marking man to man and a goalie who slides across the goal mouth.
- Every answer is a pass. The ball travels between teammates while the whole team moves up: Common about 13 yards, Solid 24, Rare 34, Legendary 44+. A very common answer (about 9 points or fewer) is intercepted; 9–15 points is a safe back pass that loses ground.
- In the attacking third (the shaded part of the field) the next answer is a shot. Its points set the chance to beat the goalie: Common about 48%, Solid 66%, Rare 82%, Legendary always. A weak shot is saved; a wrong answer is blocked.
- 12 plays, win with 2+ goals.

**Lacrosse** (new, in every sport list: landing cards, sport pick, help, leaderboard, stats, end-of-game chart)
- Same pass-up-the-field system on its own field: sideways mowing stripes, midline with a faceoff X, wing lines, restraining lines and attack boxes, round creases, orange pipe goals with pyramid nets set in from the end lines. Players wear helmets with cages and carry sticks (goalies have wider heads); the ball is a small yellow one carried in the stick pocket.
- Faceoff at midfield, shooting range just inside the restraining line. Passes: Common about 13, Solid 23, Rare 33. Shot chance a bit higher than soccer (Common ~51%, Rare ~89%, Legendary always).
- 4 quarters of 4 plays (16), win with 3+ goals. New gold trophy "Six-Sport Athlete" for finishing all six dailies; the old "Five-Sport Athlete" still counts five.

**Basketball**
- Each possession starts at half court. The first answer moves the ball: Common = swing pass to the wing, Solid = drive to the elbow, Rare/Legendary = crossover into the paint (the defender falls over).
- The next answer is the shot: Rare/Legendary = 3 (a three from the wing, or a layup/dunk plus the foul shot), Solid = mid-range jumper 2, Common = contested shot that can miss or get blocked (better odds closer to the hoop and with more points). A wrong answer is a steal or a block.
- First to 10 points; four empty possessions (steals, blocks, misses) ends it.
- Five a side with man-to-man defense, a dribbling animation, dunks that shake the rim, and rebounds.

**All three:** an LED scoreboard hangs over the stands (score, clock/quarter, where the ball is). Shot results use a seeded roll, so the same answers give the same result: a daily game is the same for everybody. In-progress games saved by the old version still load.

**Balance** (3,000 simulated games per skill level): a weak player wins about 5–13%, an average one 30–40%, a strong one 70–80% in all three sports.

**Checks:** new rule tests (scoring.test.js: pass distance grows with points, very common answers lose ground or get picked off, shots are goals or saves, Legendary always scores, same answers → same game). Lint, all tests and the browser smoke test pass. I played real games of each sport in a browser and looked at screenshots: no console errors. Also fixed a small chart bug (negative bar heights on tiny bars).

Version 1.3.0, cache stamp `?v=20261216`.

## Accepted answers (v1.3.1): every category, many more ways to type a right answer
Goal: if you type a right answer in a normal way, it counts. That covers another name, an abbreviation, singular or plural, with or without "the", and a common spelling. Rare answers still score as rare: an alias scores the same as its main answer.

**What was added:** 12,638 new accepted spellings, up from 2,698 to 15,336 across all 20 categories. Examples: FDR, Brown v. Board, CBT, SHM, Mercator map, Burma, Spiderman, Doughnut, Fed 10, Type 1 error, Kepler's law, Coulombs. Per category (new / total):

| Category | Added | Now |
|---|---|---|
| African American Studies | +740 | 796 |
| Biology | +701 | 1,084 |
| Calculus | +570 | 672 |
| Chemistry | +732 | 1,202 |
| Computer Science A | +648 | 716 |
| Drawing | +679 | 781 |
| English Language | +668 | 723 |
| English Literature | +380 | 601 |
| Environmental Science | +718 | 909 |
| French Language | +478 | 557 |
| General Knowledge | +818 | 999 |
| Human Geography | +742 | 810 |
| Physics 1 | +590 | 707 |
| Physics C: E&M | +472 | 529 |
| Physics C: Mechanics | +505 | 557 |
| Psychology & Sociology | +607 | 703 |
| Spanish Language | +647 | 708 |
| Statistics | +577 | 672 |
| US Government | +673 | 752 |
| US History | +693 | 858 |

**Smarter matching:** French and Spanish players can type an article in front of an answer ("la gare", "el perro", "l'école"). It is only dropped when the rest is an exact match, so "La météo" can't sneak in as a typo of "Métro".

**Reworded prompts** (they were vague; scoring unchanged): Biology #39, #44, #47, #48; Calculus #42, #49; Drawing #44; English Language #33; English Literature #43, now "Name a famous first line of a novel, or the novel it opens."

**Safety checks, run after every category:**
- Every spelling still matches its own answer (39,807 checked).
- 15,157 made-up typos: 0 matched a different answer.
- 1.86 million wrong-answer tries: no typo-based wrong matches. What's left is the same kind as before: plurals and last names.
- Several old cases where a real answer counted as a typo of a different answer were fixed. Hollywood was matching Bollywood, Inelastic matched Elastic, and Extensive farming matched Intensive agriculture. Each is now exact for its own answer.
- Removed on purpose:
  - Greek-letter or one-letter symbols (μ0, ε0, k, s). The matcher strips Greek letters, so these became bare digits or letters anyone could guess.
  - Look-alikes that are really different things: Crocodile for Alligator, Snooker for Billiards, Mauna Loa for Mauna Kea, false-friend translations in French and Spanish.

Autocomplete is unchanged: it still shows only 2–3 typed-as-you-go suggestions and never shows answers.

Version 1.3.1, cache stamp `?v=20261217`, so browsers fetch the new question files.

## Lowercase name (v1.3.2)
The name is now written "birdi" everywhere players see it: the header logo, the big title, the page and tab titles, the loading screen, the 404 page, the home-screen app name, share text, Settings and messages, the README and the social preview image (regenerated). Web addresses keep their capital B (`/Birdi/`), because GitHub Pages addresses are case-sensitive and changing them would break links. The in-game field and scoreboard use an all-caps pixel font, so team names there stay in capitals as before. The snow-cap holiday decoration now sits on the shorter "r". Cache stamp `?v=20261218`.

## No Plus for now: everything free (v1.3.2)
To get as many people playing as possible, nothing is locked. Neon Night and the any-color jersey picker are open to everyone. The "birdi Plus · coming soon" card is hidden from Settings, and no "Plus" tags or locked buttons appear anywhere. The Plus code is kept, switched off by one line (`FREE_FOR_ALL = true` in js/data/db.js), so it can come back later if you want it.

## v1.3.3: Streaks, hints and personal bests
- **Answer streaks:** a "N in a row" chip shows in the prompt header from 2 correct answers in a row; it glows from 4. At 3 or more there is a pop-up ("3 IN A ROW!", and "ON FIRE!" from 5). The results screen adds "best run N in a row".
- **Practice hints:** after a miss in Practice, the message shows two answers you could have played (one medium, one niche). Daily doesn't show them, so the daily puzzle isn't spoiled.
- **Personal best ribbon:** beating an existing best shows "New personal best!" with the old score.
- **Easier after misses:** after 2 misses in a row in Practice, the next prompt comes from the easier half of the set (prompts with more accepted answers).
- **Phones:** after the first play, the prompt card hides the rules line to save space. The prompt number hides while the streak chip shows, so the header stays on one line.
- Checked:
  - `npm test` all passed (new test for the easier prompts);
  - `npm run validate`: no errors;
  - lint clean;
  - in a phone browser (390×844): the hint shows in Practice and not in Daily, all 6 sports reach results, and there are no console errors.
- **Streak nudge:** if you have a daily streak and haven't played a daily yet today, the home screen says "🔥 Play a daily today to keep your N-day streak!" in gold. Checked in a phone browser with a 2-day streak from the past days: it shows, with no errors.
- **Honest comparison wording:** the "How you stack up" card compares you with 5,000 *simulated* games (there's no server). The small print already said so, but the headline and the share text said "Better than X% of players", which reads like real people. Both now say "simulated games", to keep with your no-fake-player-activity rule. The live leaderboard is unchanged; it only counts real finished games.
- **Share text:** daily shares add your real day streak (for example "🔥2") when it's 2 or more. Checked in the browser: `🟪🟪🟪 🔥2` / `Beat 98% of simulated games`.
- **Phone haptics:** on phones that support vibration (most Android; iPhone Safari ignores it), misses, the shot clock buzzer, rare and legendary answers, and trophies give a short buzz. It follows the sound switch: with sound off, there is no vibration. Checked with a stubbed `navigator.vibrate`: muted gave 0 buzzes; with sound on, a miss and a legendary answer each buzzed, and a click didn't.
- **Sound button:** with sound off, the header button used to show a bare "✕" next to Menu, which looks like a close button on phones. It now shows the music note with a slash through it. Checked in screenshots of both states.
- **Day recap:** when you finish all 6 dailies in a subject, the results screen shows a recap card: every sport's score for the day, with wins outlined in gold, and "N of 6 won today".
- **Trophy toasts:** unlocking many trophies at once used to stack up to 7 pop-ups over the whole phone screen. Now you get at most 2: the first trophy, then "+N more trophies" with their names. They are all still listed on the results screen and in the Trophy case.

## Career levels (v1.4.0 work)
- **Career XP:** every game earns XP. Each answer is worth Common 10, Solid 20, Rare 40, Legendary 80, and a miss 2 (you still tried). A win adds 50, a daily 25, and a new personal best 30.
- **Levels and titles:** Rookie → Starter (LV 3) → Varsity (6) → All-Conference (10) → All-Star (15) → MVP (20) → Hall of Famer (30) → Legend (45) → GOAT (60). Each level needs 50 more XP than the one before (150, 200, 250…).
- **Where it shows:**
  - The home screen has a level bar showing the next title.
  - The results screen shows "+N XP" with a breakdown. The bar fills, and on a level up it flips to the new level with "LEVEL UP!", a fanfare and a "New title" pop-up.
  - The Stats page has Career and Career XP tiles.
- **Returning players** aren't reset to zero. On their first game after this update, XP is backfilled once from their lifetime answers and wins. It's stored under a new `xp` key through B.db, and no old keys changed.
- Checked:
  - new `tests/career.test.js` (curve, game value, backfill without double counting);
  - in a phone browser, a save with 3 games showed LV 2 (84/200). A practice game added 120 + 50 and leveled up to LV 3 Starter. No errors.

## Friend challenges
- **Sharing a daily** now ends with "Can you beat it?" and a challenge link (`#/vs/…`). The link carries your real result: subject, sport, date, score and team name. There's no server and nothing is made up; it's your actual game.
- **Opening the link** shows a pink "⚔️ Challenge" card on the home screen: "Rival Hawks scored −1 TO PAR in today's ⛳ Golf daily (General Knowledge)", with **Beat it** and **Dismiss** buttons.
  - Beat it switches to that playbook if needed and starts that daily.
  - If you already played it, the card shows who won instead.
- **Results** then show "⚔️ You beat Rival Hawks! −2 vs −1" in green, a red "they win this one", or a tie. Your own share link becomes the counter-challenge.
- **Old or broken links:** a link from another day says that day's daily is over and suggests today's. A broken link gets a friendly message. Team names are escaped, so a link can't inject HTML.
- Checked in a phone browser: the card shows; Beat it switched from Biology to General Knowledge and started Golf; a win shows the green line and a fresh link; a garbage link gives the toast; no errors.

## Unlockable celebrations
- Three new touchdown, goal and win celebrations are earned with career levels: **Spin** (LV 3), **Knee slide** (LV 6) and **Fireworks** (LV 10, which sets off the stadium fireworks). Team setup shows the locked ones greyed out with "· LV n". Leveling past a gate shows "Unlocked: Spin celebration · pick it in Team".
- Checked: each of the 3 plays through a football game to Touchdown with no errors, and the lock labels are correct at LV 1. The look of the animations was checked only for errors, not by eye.

Version **1.4.0**, cache stamp `?v=20261220`.

## Daily missions
- **3 missions a day**, the same for everyone, picked from the Eastern date:
  - one "Win a ⟨sport⟩ game";
  - two from a pool: 2 or 3 Rare answers in a game, 4 or 6 right in a row, 4 Solid+ answers in a game, a game with no misses, or finish 2 or 4 dailies today.
- **Each pays 50–90 bonus XP.** The home screen shows a "Today's missions 0/3" panel with checkmarks. Finishing one shows a "Mission complete · +60 XP" pop-up on results, and the XP card lists "Missions +N".
- **Storage:** a new `missions` key through B.db holds only today's date and the finished ids, so yesterday's progress resets on its own.
- Checked:
  - new `tests/missions.test.js` (seeded and shared, completes once, XP included, no carry-over);
  - in a phone browser, the panel shows 3 missions. A golf win finished "Win a Golf game" and "3 Rare answers" (+140 XP shown). No errors.

## New class: World History
- A new class under History & Social Studies has 52 questions and 1,155 accepted answers (14–25 per question, 22 on average), covering the main World History units:
  - early civilizations, Chinese dynasties, Roman emperors, pharaohs and Greek philosophers;
  - the Mongols, Islamic empires, African kingdoms and rulers, Indian and Japanese history, Mesoamerica and the Andes;
  - the Renaissance, the Reformation, the Scientific Revolution, the Enlightenment and the Age of Exploration;
  - revolutions, the Industrial Revolution, colonies and colonial powers;
  - the world wars, the Cold War, decolonization, wars and treaties, ideologies, international organizations, the Silk Road and epidemics.
- Answers are listed from common to rare, with aliases (FDR, Tamerlane, Ch'in, Côte d'Ivoire…). Odds come from `tools/estimate-odds.js`.
- **Accuracy choices:**
  - Julius Caesar is a decoy for Roman emperors (he never was one). Nefertiti and Imhotep are decoys for pharaohs. Poland and East Germany are decoys for Soviet republics.
  - "Chin" was dropped as an alias for the Jin dynasty because the matcher read it as Ch'in (Qin).
  - The Taiping Rebellion was taken off the revolutions prompt.
- Checked:
  - all tests pass, including the self-match test (every answer and alias matches itself);
  - `npm run validate` gives no errors (21 files, 1,057 questions);
  - a World History basketball daily played through to "Game!" in a phone browser with no errors.

## General Knowledge: 50 → 80 questions
- General Knowledge is the default playbook and the one most new players use, so it got 30 new questions (1,119 new answers), leaning into the sports-arcade feel and things students know:
  - NFL, NBA and MLB teams, soccer clubs, famous athletes, sports equipment, martial arts;
  - video game consoles, animated movies, superpowers;
  - dinosaurs, cat breeds, reptiles and amphibians;
  - fast food chains, candy, pasta, cheese, spices, sandwiches, drinks;
  - world capitals, car brands, music genres, dance styles, clothing, tools, gemstones, chemical elements, Shakespeare plays, things in space.
- Team names are current: Washington Commanders, Cleveland Guardians, and the Athletics (with "Oakland A's" also accepted).
- Decoys catch common mix-ups: Pterodactyl and Mammoth for dinosaurs, Sydney and Toronto for capitals, Tabby and Calico for cat breeds (they are coat patterns), Doctor Faustus for Shakespeare.
- Practice now has 80 questions before any repeat.
- Checked: all tests pass (including self-match); validate gives no errors; basketball and soccer practice games play to the end in a phone browser.

Version **1.5.0**, cache stamp `?v=20261221` (daily missions, weekly W-L, World History, 30 new General Knowledge questions).

## 9 new trophies
- **Sport signatures:**
  - Splash Brother: two 3-pointers in a basketball game;
  - Mercy Rule: end a baseball game early;
  - Top Shelf: 3 lacrosse goals;
  - Eagle Eye: eagle or better in golf.
- **Career and social:**
  - Pro Prospect, All-Conference and MVP Season: career LV 5, 10 and 20;
  - Mission Accomplished: all 3 daily missions in a day;
  - Rivalry Week: beat a friend's challenge.
- These are checked again after XP is added, so a level-up game counts right away.
- **Basketball callouts:** "SLAM DUNK!" and "FROM DOWNTOWN!" banners on dunks and threes. The game-winner still gets "GAME!".
- Checked: an eagle golf game unlocked Eagle Eye; tests and lint pass; basketball games play to the end with no errors.

## New class: Art History
- A new class under Arts (which had only Drawing): 49 questions and 1,291 accepted answers.
  - Movements: Renaissance, Baroque, Rococo to Romantic, Impressionist, Post-Impressionist, modern European, Surrealist and Dada, Abstract Expressionist and Pop.
  - Artists by place: American, Latin American, African American, women artists, Dutch and Flemish, Spanish, French.
  - Works: famous paintings and sculptures; works by Leonardo, Michelangelo, Van Gogh and Picasso; ancient art.
  - Architecture: architects, styles, classical features, Gothic cathedral features, famous churches, mosques and temples, museums.
  - Art basics: elements and principles, color theory, media, supplies, prints, genres, techniques, ceramics, pigments.
  - World art: Japanese, Chinese, Islamic, African, Indigenous.
  - Also photographers, contemporary and street artists, cartoonists, animation studios, fashion designers, and art jobs.
- Decoys catch mix-ups: Van Gogh and Cézanne for Impressionists (they're Post-Impressionists), The Birth of Venus for Leonardo or Michelangelo works, and The Scream for Van Gogh or Picasso works.
- Two prompts were reworded so they don't exactly repeat the Drawing class (museums, printmaking).
- Checked: tests pass, validate gives no errors (22 files, 1,136 questions), and an Art History football practice game plays to a touchdown with no errors.
- **Streak bonus XP:** every right answer from the 3rd in a row onward adds 5 career XP ("Streak bonus" on the results XP card). Game scores and sport rules are unchanged, so balance between sports isn't affected. Checked by a new unit test (a run of 4, a miss, then a run of 3 = +15 XP).

## New class: Earth and Space Science
- A new class under Science: 46 questions and 1,193 accepted answers.
  - Rocks and minerals: rocks, minerals, mineral properties.
  - Earth: Earth's layers, plate tectonics and named plates, earthquakes, volcanoes and volcanic features, geologic time, fossils.
  - Earth's surface: weathering and erosion, landforms, glaciers, soil, deserts, caves and canyons.
  - Oceans: ocean features and zones, currents.
  - Weather and climate: atmosphere layers, clouds, weather instruments, fronts and winds, precipitation, severe weather, the water cycle.
  - Space: moons, dwarf planets, asteroids and comets, stars and star life cycles, the Sun, galaxies, sky events, missions, astronauts and astronomers, telescopes, landmarks on other worlds, cosmology.
  - Also Earth-science scales, tools, maps, natural disasters, Moon and tides, Earth's motion, and famous Earth scientists.
- Decoys catch mix-ups: Quartz for rocks (it's a mineral), Granite for minerals, Ceres and Pluto for moons, Jupiter and Venus for stars.
- Greenhouse gases were left out because Environmental Science already has that prompt.
- Checked: tests pass, validate gives no errors, and an Earth and Space Science baseball practice game plays to "Mercy rule!" with no errors.

Version **1.6.0**, cache stamp `?v=20261222` (9 new trophies, streak XP, basketball callouts, Art History, Earth and Space Science).

## Daily bonus play
- In every daily, the 3rd prompt is a **bonus play**. A pulsing gold "★ 2× XP" chip shows on the prompt card, and that answer's career XP counts twice ("Bonus play +N" on the results XP card). The game score is unchanged, so leaderboards and sports stay fair. On phones, the chip takes the place of the play number and the streak chip, so the header stays on one line (checked at 375 px: 30 px tall).
- Veterans (5+ games) no longer see the 3-step "How to play" explainer on home. The Full rules button stays.
- Checked: new unit test; in the browser the chip shows on play 3 and is gone on play 4, and the results XP card showed "Bonus play +40". No errors.

## "Play now" for first-time players
- A brand-new player who tapped Play used to face the full team form, then the playbook picker, before the first snap. The team screen now has a big **▶ Play now** button at the top (first visit only). It saves the default Riverside Hawks, picks General Knowledge and starts today's daily, with the tutorial on top. The full form is still right below for anyone who wants to customize.
- Checked in a phone browser from empty storage: Play → Play now → football daily with the tutorial, team saved, no errors.
- **Golf calls:** holing out now names the score, like a broadcast: "BIRDIE!", "EAGLE!", "ALBATROSS!" or "HOLE IN ONE!", with extra fireworks under par. Par or worse keeps "IN THE CUP!".
- **Wording:** the small print under the comparison chart now says "simulated games … (not real players)".

Version **1.6.1**, cache stamp `?v=20261223` (bonus play, Play now, golf calls).
- **On fire:** from the 3rd right answer in a row, the ball in flight sheds a pixel flame trail (yellow, orange, red) in every sport until the next miss. It's off with reduced motion. Checked in a phone screenshot on the 4th straight answer in baseball; no errors.
- **Personal records:** longest answer run, biggest single play (points) and most Rare+ answers in a game. Beating one shows "New record! Longest answer run: 3 (was 1)". A first game sets them quietly. The Stats page has a "Personal records" card. They're stored under a new `records` key through B.db.
- **Toast queue:** at most 3 pop-ups show at once; the rest wait their turn. A big finish (trophies, new title, record, unlock, missions) now arrives as a short stream instead of 7 boxes covering the phone screen.
- Checked in a phone browser: 3 toasts first, the next 3 about 4 seconds later; the records card shows on Stats; no errors.
- **Mission tag:** the home sport card for today's "Win a ⟨sport⟩ game" mission carries a pink "🎯 MISSION" tag until it's done (checked on the golf card in a phone screenshot).

## General Knowledge: 80 → 100 questions
- 20 more, aimed at what students talk about: U.S. states, world cities, video game series, Pokémon (80+ answers, from Pikachu down to Koraidon), movie franchises, social apps, mythical creatures, villains, wizards and witches, breakfast cereals, breads, nuts and seeds, shoes, hats, boats, farm animals, fish, soups, famous bridges and winter sports.
- Decoys: Puerto Rico and D.C. for states; whale, dolphin and octopus for fish; lion and penguin for farm animals.
- The whole project now has 1,202 questions in 23 class files.
- Checked: tests pass (including self-match), validate gives no errors, and a lacrosse game plays through.

Version **1.7.0**, cache stamp `?v=20261224` (flame trail, personal records, toast queue, mission tag, 100 General Knowledge questions).

## 1.7.1
- Team profile shows career level/title/XP and personal records.
- Earth & Space Science +5 questions (planets, biomes, constellations, oceans, atmosphere gases); Art History +3 (murals, art heists/forgeries, color wheel). Every class now has 50+.

## 1.8.0: bigger banks, more accepted answers
- **Every class now has 150+ questions** (1,210 → 3,459 in all). New questions are tagged easy, medium or hard and spread across each course's units.
- **Every question accepts at least 15 answers** (24.7 distinct answers per question on average; 3,167 have 15–30 and the rest have more). Alternate names, abbreviations and spellings are listed as aliases where the matcher can't work them out by itself (it already handles plurals, "the", accents and small typos).
- **Reworded** prompts that were vague or had too few right answers, e.g. "Name a desert." → "Name a famous desert anywhere in the world.", the Wonders of the World, the "died in office" question, the confidence-interval and power questions, and others; old ids are kept so saved stats still work.
- **Daily never repeats** a prompt until the class's whole bank has been used (seeded passes through the bank, `js/core/seed.js`). **Practice** shuffles each game, goes through the whole class before repeating, and holds back the most recently seen prompts when a new round starts.
- **New tools:** `npm run add -- <file.txt>` (adds questions from a short text format), `npm run dupes` (duplicate/near-duplicate finder). `npm run validate` now also rejects prompts copied between classes and warns below 150 questions or 15 answers.

Version **1.8.0**, cache stamp `?v=20261226`.

## 1.8.1: one overall leaderboard
- The leaderboard is now a single table of every team, ranked by **total points for the day** across all five sports and every subject (General Knowledge and School Subjects together). The champion cards, subject picker and sport tabs are gone.
- Each daily is worth its answers by rarity (Common 10, Solid 20, Rare 40, Legendary 80) plus 50 for a win, so different sports add up fairly. Ties: less total time, then more Rare+ answers.
- Existing scores are combined, not wiped: points on this device come from the answers saved with each daily, and online rows saved before the new `points` column are estimated (40 per Rare+ answer, 50 for a win). The README has a one-line SQL upgrade for an existing Supabase table.
- The results screen shows today's total and overall place.

Version **1.8.1**, cache stamp `?v=20261227`.
