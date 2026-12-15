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
| **Neon Plinko** | 8, 12 or 16 rows × low/medium/high risk (9 payout tables, each returning about 97–98%), animated ball physics, glowing pegs and slots, many balls at once (1, ×5, ×10 or ×25 per drop, or hold DROP to keep dropping; each ball is its own bet and you can't drop more than you can afford), last 10 drops, potential payouts, tap a slot for its exact odds |
| **Golden Reels** (slots) | 5 reels × 3 rows, 10 paylines, Wild symbol, paytable, Auto ×10, about 95% return |
| **Blackjack** | 6-deck shoe, 3:2 blackjack, dealer stands on all 17s, dealer peek, double, split |
| **Roulette** | European single zero; numbers, red/black, odd/even, low/high, dozens, columns; undo/rebet/double |
| **Video Poker** | Jacks or Better 9/6: hold and draw, winning cards highlighted |
| **High Roll Dice** | Under / exactly / over a target 2–12; multipliers come from the true odds less a 4% edge |
| **Jobs** | 5 skill-based mini-games: a burger kitchen with a customer queue, patience and combos; a speeding grocery conveyor (tap or drag to sort); a hotel front desk (match bookings, pick a clean room that fits requests, spot fake IDs); a delivery van on a city map with road works, traffic and deadlines; and a casino camera watch with observation checks. Shifts are graded S–F |
| **Careers** | Job XP, 5 job-specific titles per job (e.g. Trainee → Cashier → Shift Leader → Assistant Manager → Restaurant Manager), rising pay, rush and night shifts unlocked by rank, 4 career goals per job, career dashboard |
| **Celebrations** | Every game has its own win and loss moments; a shared system scales them: small (glow and count-up), medium (banner, burst, coins), big and jackpot (full-screen with coin rain). Big wins go to the Hall of Fame in Statistics |
| **LCX Stock Exchange** | 10 fictional companies (NIKO Athletics, APPLIQ, AMZONIC, VOLTARA, McBITE, COCA NOVA, STREAMLY, GAMECORE, SKYNETIC, GREENVALE) with original logos and made-up tickers. A living market on the city clock: news, monthly earnings reports, dividends, bull and bear phases, a year of history. Charts (1D/1W/1M/3M/1Y/ALL), watchlist, search, filters, market and limit orders, fractional shares, a cost breakdown and confirmation on every trade, and a portfolio with unrealized and realized P/L, an industry mix and a transaction history |
| **Learn to Trade** | 16 lessons, from "What is a stock?" to dollar-cost averaging, each with a hands-on activity and a 2-question quiz. A practice account trades the real LCX prices with $10,000 of pretend money that can never reach the wallet. Rewards are XP and achievements |
| **Sports Exchange** | 4 fictional leagues (football LPL, basketball LBA, baseball LBL, soccer LSL), 24 teams with generated crests and players. Seasons, standings, form, team pages, playoffs and a championship history. Each sport has its own simulator, with a live broadcast-style scoreboard. Predictions (winner, exact score, first to score, overtime, champion) use free **practice credits** that can't be bought, sold or moved, never casino or stock money. Odds come from 500 simulations per game, with the implied probability explained, plus prediction history and accuracy by type |
| **Holdings** | Vending machines ($500, at a school, mall, hotel, gym, office or train station), laundromats, car washes, restaurants, hotels, rental houses, short-term rentals, apartment buildings, warehouses, commercial units, office towers and shopping centers (multi-unit buildings lease unit by unit). Each has its own management page: restock, pricing, maintenance and breakdowns, upgrades and renovations, rent and tenants, nightly prices, interiors and reviews, seasons, mortgages with a minimum 20% down, appreciation, collecting profits and selling. Ownership levels run Beginner → Entrepreneur → Investor → Business Owner → Tycoon |
| **My Empire** | An isometric, living map of Lucky City drawn on a canvas (no images or libraries). Six districts (Downtown, Shopping, University, Suburbs, Boardwalk, Industrial), each with its own look and economics. Every building you own stands on its saved lot and changes appearance with each upgrade. Click a dotted gold for-sale lot to construct something new (cheaper than buying one already open, but it takes city hours, and bigger buildings take longer), click a landmark to install vending machines, and click your own buildings to manage, upgrade, see finances or sell them. Drag, scroll or pinch to move and zoom. Cars, pedestrians going in and out of businesses, smoke, signs, the Ferris wheel and a day/night cycle with lit windows and street lights, plus seasons. The rest of the city fills in as your empire grows. Empire stats, district breakdown and growth charts sit in a side panel |
| **City clock** | One in-game clock for the whole game, always in the top bar: 12-hour time, day of the week, date (day 1 is Monday, January 1, Year 1) and the part of the day (morning, afternoon, evening, night). Click it for a sky timeline, upcoming city events and speed controls (pause, 1×, 2×). The lobby shows a live City Clock card. Light, sky, windows, streetlights, neon, traffic and crowds on the My Empire map change smoothly through the day. Businesses keep opening hours (choose standard, extended or 24-hour where offered: more late customers, more wages), customers follow hourly and weekday rhythms, hotels and rentals show tonight's guests, the casino earns +25% XP on Night Owl hours (+50% on Friday and Saturday nights; odds never change), rush-hour and night shifts pay extra at the right time, the daily reward resets at city midnight and challenges run for a city week |
| **City Milestones** | Five chapters of goals (New in Town → Lucky City Tycoon) that lead through every part of the game: jobs, casino, vault, lessons, stocks, holdings, sports and net worth. Each goal pays cash and XP when claimed and finishing a chapter pays a bigger bonus and opens the next. The lobby shows the current chapter with Go and Claim buttons next to an at-a-glance view of your empire (passive income, holdings, stocks, city ranking, ready to collect). Level-ups, chapters, new businesses and ownership levels get a celebration card that says what was unlocked and what's next. Statistics opens with a progress overview |
| **Net worth** | Cash + vault + stocks + businesses + property − loans, each counted once, with a daily chart and combined transaction histories |
| **Progression** | XP and levels, 27 achievements, daily login streak, 3 daily challenges, VIP tiers (which raise table limits), 6 themes, 10 titles |
| **Economy** | One shared wallet, City Vault savings, lifetime stats, history of the last 120 rounds, simulated local leaderboard |
| **Polish** | Synthesized sound effects with mute, reduced-motion support, tutorial, confirmations, keyboard shortcuts, responsive layout |

## Rebalancing

Every number lives in **`js/config.js`**: starting balance, minimum bet, VIP tiers and table limits, XP curve, slot symbol weights and pays, blackjack rules, roulette and poker paytables, dice house edge, job wages, shift lengths and promotion thresholds. After changing slot or dice numbers, run the tests: they check the return-to-player stays sensible.

## Code map

```
index.html            app shell: sidebar, top bar (balance always visible), screens, bottom nav
css/style.css         design system, themes, shell, dashboard and menu screens
css/games.css         casino games, cards, paycheck, broke screen
css/arcade.css        Plinko, celebrations, career dashboard and the five job mini-games
css/exchange.css      charts, LCX terminal, Learn to Trade, Sports Exchange, Holdings, Net Worth
css/empire.css        My Empire map screen and its floating panels
css/clock.css         the city clock chip, popover, lobby card and opening-hours strips
js/core.js            LC namespace, event bus, utilities, motion preference
js/config.js          the whole economy (edit this to rebalance)
js/storage.js         save/load with validation and corruption recovery, export/import
js/economy.js         the single wallet: bet checks, settling, stats, vault
js/audio.js           Web Audio sound effects (no files)
js/ui.js              toasts, modals, bet control, history lists, result banners, effects
js/celebrate.js       win tiers: banners, coins flying to the balance, full-screen big wins
js/cards.js           deck and card rendering (blackjack and poker)
js/progression.js     XP, achievements, daily reward and challenges, VIP, leaderboard
js/navigation.js      hash router, sidebar and mobile navigation
js/job-games.js       the five job mini-games (kitchen, conveyor, front desk, drive, patrol)
js/jobs.js            career dashboard, shifts, grades, goals, promotions, paychecks, broke screen
js/games/*.js         plinko, slots, blackjack, roulette, video poker, dice (logic + UI)
js/citytime.js        the city calendar, parts of the day, sky colours, opening hours, customer curves and timed events (no DOM)
js/clock.js           the city clock: 1 city hour = 10 s at 1×, smooth between hours, pause/1×/2× saved; catches up (max 5 days, at 1×) after a break
js/clockui.js         the top-bar clock, its popover, the lobby City Clock card and the casino Night Owl banner
js/milestones.js      City Milestones (chapters, goals, rewards) and the level-up / chapter celebration card
js/charts.js          lightweight SVG line, bar and sparkline charts
js/market.js          LCX market engine, accounts, orders, dividends (no DOM in the engine)
js/market-ui.js       LCX screens: overview, company pages, trade ticket, portfolio
js/learn.js           Learn to Trade lessons, quizzes and the practice account
js/sports.js          leagues, match simulators, odds, predictions and the sports screens
js/holdings.js        businesses and property, the daily simulation, Holdings and Net Worth screens
js/empire-map.js      My Empire: districts, street grid, lots and lot rules, empire totals (no DOM)
js/empire.js          My Empire: the canvas city renderer, camera, picking, and its panels
js/screens.js         lobby, casino floor, vault, rewards, leaderboard, stats, profile, settings
js/tutorial.js        first-visit welcome and spotlight tour
js/main.js            boot
tests/logic.test.js   Node tests for game logic, payouts, economy and save validation
```

Scripts are classic `<script>` tags that share `window.LC`, so the game works from `file://` and on any static host. The game-logic parts have no DOM access and are tested in Node.

## Fairness and saving

- Every bet is checked against the balance, the minimum bet and your VIP table limit before any money moves.
- Animated games (Plinko, slots, roulette, dice) decide and save the result the moment you bet, then reveal it. If the tab closes mid-spin, the saved result is settled on your next visit. Blackjack and video poker save the hand in progress. Reloading can never change an outcome or lose a bet.
- The My Empire map has no data of its own: each building is a saved holdings asset with its lot and construction finish time stored on it, so buying, building, upgrading, selling and income all go through the one holdings simulation. On load, every building is checked to have exactly one valid lot (older saves are placed automatically).
- Time of day changes when customers come, not how many come over a week: weekday demand factors average to 1 and standard opening hours earn exactly what they did before, so existing saves keep their economy. Time spent away always counts at 1× speed, and the speed (with the exact paused moment) is saved.
- Stocks and holdings are paid for out of the same wallet and can never cost more than it holds. You can't sell shares you don't own, and limit orders reserve their cash or shares up front. Sports predictions use separate practice credits with no cash value.
- All companies, teams, players, prices and results are simulated. Nothing is real market or sports data, and holdings income figures are labelled as estimates.
- Saves are validated field by field on load. A save that can't be read is set aside (kept under `luckycity:v1:save:corrupt`) and a fresh game starts instead of crashing.
- Settings → Your save lets you export a backup code and restore it in another browser. Settings → Reset game erases everything, after you type RESET to confirm.

## Tests

```
node lucky-city/tests/logic.test.js   # or `npm test` from the repo root (runs Birdi's tests too)
```
