# Lucky City · Casino & Life Simulator

A browser casino and life sim played entirely with **fictional virtual currency**. You start with $1,000. Spin, deal and roll your way up. If you go broke there are no free chips: you get a job, work interactive shifts, collect paychecks, and earn your way back onto the casino floor.

> No real money is involved anywhere. There are no deposits, purchases, withdrawals or payouts, and no external gambling or payment services.

It's plain HTML, CSS and vanilla JavaScript with no build step and no dependencies, and progress saves in `localStorage`. It runs on Chromebooks, school laptops, desktop and mobile browsers.

## Play

- **Live (GitHub Pages):** https://ewop1118.github.io/Birdi/lucky-city/
- **Locally:** from the repo root run `npm start` and open http://localhost:8080/lucky-city/. You can also open `lucky-city/index.html` straight from disk, because nothing is fetched at runtime.

## What's inside

| Area | Details |
|---|---|
| **Golden Reels** (slots) | 5 reels × 3 rows, 10 paylines, Wild symbol, paytable, Auto ×10, about 95% return |
| **Blackjack** | 6-deck shoe, 3:2 blackjack, dealer stands on all 17s, dealer peek, double, split |
| **Roulette** | European single zero; numbers, red/black, odd/even, low/high, dozens, columns; undo/rebet/double |
| **Video Poker** | Jacks or Better 9/6: hold and draw, winning cards highlighted |
| **High Roll Dice** | Under / exactly / over a target 2–12; multipliers come from the true odds less a 4% edge |
| **Jobs** | 5 jobs, each with its own mini-game: order matching, product sorting, guest check-in, route picking, camera watching. Applications, 5 ranks with promotions, paychecks |
| **Progression** | XP and levels, 27 achievements, daily login streak, 3 daily challenges, VIP tiers (which raise table limits), 6 themes, 10 titles |
| **Economy** | One shared wallet, City Vault savings, lifetime stats, history of the last 120 rounds, simulated local leaderboard |
| **Polish** | Synthesized sound effects with mute, reduced-motion support, tutorial, confirmations, keyboard shortcuts, responsive layout |

## Rebalancing

Every number lives in **`js/config.js`**: starting balance, minimum bet, VIP tiers and table limits, XP curve, slot symbol weights and pays, blackjack rules, roulette and poker paytables, dice house edge, job wages, shift lengths and promotion thresholds. After changing slot or dice numbers, run the tests: they check the return-to-player stays sensible.

## Code map

```
index.html            app shell: sidebar, top bar (balance always visible), screens, bottom nav
css/style.css         design system, themes, shell, dashboard and menu screens
css/games.css         casino games, cards, job activities, paycheck, broke screen
js/core.js            LC namespace, event bus, utilities, motion preference
js/config.js          the whole economy (edit this to rebalance)
js/storage.js         save/load with validation and corruption recovery, export/import
js/economy.js         the single wallet: bet checks, settling, stats, vault
js/audio.js           Web Audio sound effects (no files)
js/ui.js              toasts, modals, bet control, history lists, result banners, effects
js/cards.js           deck and card rendering (blackjack and poker)
js/progression.js     XP, achievements, daily reward and challenges, VIP, leaderboard
js/navigation.js      hash router, sidebar and mobile navigation
js/jobs.js            employment office, five work activities, paychecks, broke screen
js/games/*.js         slots, blackjack, roulette, video poker, dice (logic + UI)
js/screens.js         lobby, casino floor, vault, rewards, leaderboard, stats, profile, settings
js/tutorial.js        first-visit welcome and spotlight tour
js/main.js            boot
tests/logic.test.js   Node tests for game logic, payouts, economy and save validation
```

Scripts are classic `<script>` tags that share `window.LC`, so the game works from `file://` and on any static host. The game-logic parts have no DOM access and are tested in Node.

## Fairness and saving

- Every bet is checked against the balance, the minimum bet and your VIP table limit before any money moves.
- Animated games (slots, roulette, dice) decide and save the result the moment you bet, then reveal it. If the tab closes mid-spin, the saved result is settled on your next visit. Blackjack and video poker save the hand in progress. Reloading can never change an outcome or lose a bet.
- Saves are validated field by field on load. A save that can't be read is set aside (kept under `luckycity:v1:save:corrupt`) and a fresh game starts instead of crashing.
- Settings → Your save lets you export a backup code and restore it in another browser. Settings → Reset game erases everything, after you type RESET to confirm.

## Tests

```
node lucky-city/tests/logic.test.js   # or `npm test` from the repo root (runs Birdi's tests too)
```
