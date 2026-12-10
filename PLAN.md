# Birdi overnight plan

## Stack (as found)

- A static site: plain HTML, CSS and JavaScript. No framework, no bundler, no npm dependencies.
- It is hosted on GitHub Pages from the repo root (`index.html`). Scripts load with `<script>` tags in a fixed order and share one global namespace, `window.B`.
- Data is JSON in `data/`:
  - `subjects.json` lists the categories and classes;
  - `questions/<class>.json` holds about 50 prompts per class;
  - `answer-stats.json` holds real answer counts (empty for now).
- Progress is saved in `localStorage` under the `birdi:v1:` key prefix.
- Node is used only by the dev tools and tests in `tools/` and `tests/`. The node scripts in `tests/` and `tools/` load browser modules through a UMD wrapper.

## Structure (as found)

```
index.html                     every screen in one page; screens are <section class="screen">
css/style.css, landing.css, themes.css
js/storage.js                  localStorage wrapper + date helpers (local time zone)
js/audio.js, themes.js, skins.js
js/config.js, match.js, odds.js     answer checking + odds scoring (UMD, tested)
js/data.js                     question loading, suggestions, daily/practice decks
js/game.js, field.js, badges.js     sport rules, simulated field, trophies/stats
js/render.js, home.js          pixel canvas + landing-page stadium
js/ui.js                       ~900 lines: every screen and event handler
tests/match.test.js            answer-checker tests
tools/                         odds estimator, simulator, stats merger
```

## What's broken or missing (against the brief)

1. **No navigation.**
   - There is no router, so the browser Back button leaves the site. Screens aren't linkable, there is no 404, and Settings and How to Play are overlays.
   - The header has no Daily, Practice, Subjects or How to Play links.
2. **Daily reset uses the player's local midnight.** It should be midnight Eastern.
3. **Settings are incomplete.** There is no text-size setting and no auto-seasonal theme. The Halloween theme was removed earlier at your request; the brief lists it again.
4. **No data layer.** Storage calls are scattered across five files, and there's no premium flag.
5. **No stats page.** Some stats sit in Profile, but there's no per-subject breakdown.
6. **Tutorial.** How to Play opens automatically the first time. There's no short tutorial that can be skipped.
7. **SEO.** There's no meta description, favicon or social preview image. There's an unusual `claude:search` meta tag.
8. **Build and deploy.**
   - There's no package.json, lint, test runner or build step.
   - There are no deploy docs for Netlify or Vercel, and no 404.html.
   - The `?v=` cache-busting is bumped by hand.
9. **Question files.**
   - Prompts have no stored `id` (it's derived from the prompt text) and no `category` field.
   - The schema isn't validated.
10. **Tests.** Only the matcher has tests. Scoring and the daily seed have none.
11. **Folder names.** They don't follow the requested components/pages/data/styles/utils layout.

Nothing is crashing today: the app loads and plays, there's no console spam, and no links are broken. Most of the work is structure and missing features.

## Status (end of the night)

All 14 steps are done and committed on the `overnight` branch, and all 11 broken or missing items above are fixed. See NIGHT_LOG.md for details and the "Wrap-up" section for what's left.

## Order of work (one commit per step, the app runs after each)

1. PLAN.md + NIGHT_LOG.md.
2. Tooling: package.json scripts (`start`, `test`, `lint`, `build`), ESLint, a tiny static server, and a test runner. Fix lint errors.
3. Restructure folders (`styles/`, `js/utils`, `js/data`, `js/core`, `js/components`, `js/pages`) and update every path.
4. `utils/time.js` (Eastern dates) and `core/seed.js` (daily shuffle), both testable. Tests for scoring and the seed.
5. `data/db.js` data layer: profile, settings, progress, stats and a premium flag. Move every storage call onto it.
6. Question files: explicit `id` + `category` on every prompt, plus a `validate-questions` tool.
7. Hash router, top nav (Home, Play Daily, Practice, Subjects, Profile, Settings, How to Play), back buttons, and pages for Settings, How to Play, Stats and 404.
8. Settings: text size, Auto (seasonal) theme, Halloween back.
9. First-time tutorial (skippable).
10. Premium hooks: Plus flag, two cosmetic gates, no payments.
11. SEO, favicon, social image, 404.html, build to `dist/`, Netlify and Vercel configs.
12. Accessibility and phone (375px) pass, plus loading, error and empty states.
13. Polish if there's time.
14. README + final NIGHT_LOG.

## Decisions kept from you

Sports-themed rarity game; golf distance by rarity; General Knowledge or school classes; Daily + Practice; typed answers with autocorrect; at most 3 suggestions that never give away the answer; Retro look; no mascot; big timer; all sports on the landing page; 15 skin tones (9 human + 6 rainbow, already in `js/skins.js`).
