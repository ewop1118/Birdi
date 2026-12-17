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
| **Pilot** | A separate game mode (More → Pilot). Fly a fictional aircraft in third person over large generated maps (islands, mountain passes, a coastline) with clouds, airfields and capture points, and command an army on an overhead tactical map. 5 aircraft with their own handling (multirole, light dogfighter, heavy ground attacker, interceptor, experimental jet), 6 unit classes (recon, armor, transport, support, air support wing, defensive battery) and 7 commands (advance, hold, defend, capture, retreat, regroup, support). Every battle opens with a push for the line, then 3 of 6 objectives drawn at random (escort a convoy, defend the airfield, hold supply caches, reconnaissance sweep, protect a stranded column, clear the skies) against an AI commander that is aggressive, defensive or flanking. Opponents are computer-controlled and the game says so. Ranks, XP and **Merit** (a fictional currency earned only in battle, never bought and never Lucky City money) unlock aircraft, units, maps, paint schemes and tail emblems. Daily challenges, 12 achievements, a service record, match history and a results screen. Keyboard, mouse or touch controls, and a graphics setting (auto lowers the detail when frames slow down). **Multiplayer**: classroom team battles (Blue against Red, up to 20 pilots in a room, 32 at most) on a small included game server, joined with a 5-letter room code |
| **Headquarters** (Corporate Empire) | Found a company once you own 1 holding and $5,000 of net worth (founding fee $1,000), then grow from a Home Office to a Headquarters Tower (the office sets how many executive seats you have). Recruit fictional executives for 8 roles (CEO, CFO, COO, CMO, CTO, HR Director, Chief Revenue Officer, Property Director), each with a portrait, age, background, experience, skills, traits, strengths and weaknesses, salary, signing bonus and rating. They change the real numbers: the CFO cuts operating costs, the COO slows wear and breakdowns, the CMO raises demand, the CTO automates staff hours and speeds R&D, HR keeps staff happy, the CRO lifts prices and rents, the Property Director cuts building costs and leases faster, and the CEO multiplies everyone else. Every card shows the estimated daily impact against the salary, and pay rises with the size of your company, so a small company loses money on a big team. Executives learn, lose morale when underpaid, ask for raises and promotions, get headhunted and can quit; you give raises, bonuses, training and monthly reviews. Every business has its own staff (cooks, servers, receptionists, housekeeping, attendants, sales associates…) with headcount, wage level, training, satisfaction, turnover, promotions and shifts: too few people lose sales, too many only add cost. An animated org chart, a financial dashboard (revenue, operating costs, employee and executive payroll, net operating income, margin, growth, cash reserves, valuation, divisions and monthly reports), regional offices, R&D projects, 10 acquirable fictional companies with their own staff and division bonuses, and decisions with real consequences (raise requests, rival offers, promotions, rushes, missed targets, buyout offers, staff shortages, wage demands, sponsorships, mergers) |
| **Net worth** | Cash + vault + stocks + businesses + property + your corporation (offices, acquired companies, corporate account) − loans and unpaid payroll, each counted once, with a daily chart and combined transaction histories |
| **Progression** | XP and levels, 27 achievements, daily login streak, 3 daily challenges, VIP tiers (which raise table limits), 6 themes, 10 titles |
| **Economy** | One shared wallet, City Vault savings, a ledger that records every dollar in and out by category (earned, spent, invested, back from sales, casino kept separate), playtime, history of the last 120 rounds |
| **Leaderboard** | An honest local board for the players who share this browser (each has their own save slot; add, switch and remove players). 7 categories: net worth, level, businesses owned, passive income, achievements, stock performance and job progression. Weekly, monthly and all-time views, a top-three podium, rank movement since yesterday, search, your standings in every category, and update timestamps. Numbers come from each player's real save; nobody is invented |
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
css/corp.css          Headquarters (Corporate Empire) screens
css/clock.css         the city clock chip, popover, lobby card and opening-hours strips
css/leaderboard.css   the Leaderboard screen
css/command.css       Pilot (loaded only when the mode opens)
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
js/charts.js          lightweight SVG line, bar and sparkline charts
js/market.js          LCX market engine, accounts, orders, dividends (no DOM in the engine)
js/market-ui.js       LCX screens: overview, company pages, trade ticket, portfolio
js/learn.js           Learn to Trade lessons, quizzes and the practice account
js/sports.js          leagues, match simulators, odds, predictions and the sports screens
js/holdings.js        businesses and property, the daily simulation, Holdings and Net Worth screens
js/corp.js            Corporate Empire logic: company, offices, executives, staff, acquisitions, R&D, events, books (no DOM)
js/corp-ui.js         Headquarters screens: overview, org chart, recruitment, profiles, employees, finances, expansion
js/empire-map.js      My Empire: districts, street grid, lots and lot rules, empire totals (no DOM)
js/empire.js          My Empire: the canvas city renderer, camera, picking, and its panels
js/stats.js           player statistics from the save: ledger totals, ownership, passive income, stocks, careers, casino, playtime
js/board.js           the local leaderboard: entries per player slot, daily history, periods, ranking, movement, tamper checks (no DOM)
js/leaderboard-ui.js  the Leaderboard screen and the players-on-this-device panel
js/agc/data.js        Pilot: aircraft, units, maps, ranks, cosmetics, challenges, achievements, its save section, rewards (paid once per battle id) and the lazy loader
js/agc/world.js       terrain generation (value noise heightmaps, islands, ridges, coast), colours, airfields, capture points, roads and path finding (no DOM)
js/agc/sim.js         the battle simulation: flight model, guns and ordnance, AI pilots, ground units and orders, capture, objectives, strength and the result (no DOM)
js/agc/models3d.js    procedural 3D models built in code: 5 aircraft (lofted fuselages, airfoil wings with hinged ailerons, elevators and rudders, propellers, gear, ordnance), ground units, trees, town buildings and airfield hangars
js/agc/render3d.js    the WebGL renderer: terrain with level of detail, sun shadows and occlusion, water, sky, clouds and cloud shadows, fog, weather and time of day, trees, towns, airfields, aircraft with liveries and markings, particles; also the hangar viewer
js/agc/render.js      the 2D-canvas fallback view (used when WebGL is missing), plus the HUD, radar and tactical map drawn on the overlay
js/agc/ui.js          hangar, matchmaking, briefing, battle loop and controls, tactical commands, pause and results (solo and multiplayer)
js/agc/net.js         the multiplayer protocol shared by server and browser: limits, room codes, display-name rules, compact snapshots
js/agc/mpclient.js    the multiplayer client: the connection (with automatic reconnection) and the battle as this device sees it
js/agc/mpui.js        the multiplayer screens: call sign, join with a code, host a room, the room (teams, ready-up, host settings)
server/server.js      the game server (Node 18+, no dependencies): serves the game and runs rooms over WebSocket at /mp
server/rooms.js       rooms, lobby and the server-run battle (uses sim.js); everything that decides a score happens here
server/ws.js          a small WebSocket implementation (RFC 6455) so the server needs no packages
tests/mp.test.js      Node tests: a real server and real WebSocket clients, including a 20-pilot load test
js/screens.js         lobby, casino floor, vault, rewards, stats, profile, settings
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

### How the corporate books avoid double counting

- Business and property income is only ever simulated once, by Holdings. The company's effects (executives, staff, research) are multipliers applied inside that same daily simulation, and the finance dashboard only reads the holdings' own daily logs.
- The standard staff at each business is already part of its daily costs. With default staff and no executives, every business earns exactly what it did before (a test checks this).
- Acquired companies pay into the corporate account. Executive salaries and office costs come out of it first, then out of the wallet (ledger category "payroll"). Moving the account to the wallet is recorded once as income.
- Net worth counts the office at 80% of what it cost, the acquired companies and the corporate account, minus unpaid payroll. The "valuation" on the dashboard adds goodwill for display only; net worth never includes it.

## Leaderboard accuracy

- Lucky City is a static site with no server, so there is no global online leaderboard and the game doesn't pretend to have one. The board ranks the players on this device.
- Each entry is computed from that player's live save (`LC.Stats.snapshot()`), rewritten at most every 5 seconds and when the tab is hidden, and stamped with the time. Refreshing only overwrites the same entry.
- Net worth is cash + vault + stocks (plus cash held in open buy orders) + businesses + property − loans. Collecting from a business moves money from the business's value to the wallet, so it is never counted twice.
- The ledger balances: wallet + vault + bets on the table = opening balance + all money in − all money out. Tests check this after casino rounds, wages, stock trades, limit orders, cancels, business purchases, collections and sales.
- Unknown achievement ids don't count, entries with impossible numbers or a broken checksum are left out, and a reset or restored save starts its history again so imported wealth never counts as a weekly gain. (Saves in localStorage can always be edited by someone determined; the checks stop casual edits.)

## Pilot

- The 3D view is plain WebGL 1 with no libraries, images or downloads: every model, texture and sound is generated in code. The mode's code and styles (about 390 KB, uncompressed) load only when it is opened. Without WebGL the game falls back to the older 2D-canvas renderer.
- Graphics settings: **low**, **medium**, **high** or **auto**. They change the render resolution, view distance, terrain detail, tree density, cloud count, particle budget and shadows. Auto starts from the device's size and drops the render resolution, then the preset, when frames run slow. On low the hangar uses a lightweight 2D preview.
- Each battle draws its weather (clear, fair, hazy, overcast or rain showers) and uses the map's time of day; the briefing shows the conditions. Your first battles on Saltmere are always clear or fair.
- The hangar shows your aircraft in 3D: drag to rotate, scroll or pinch to zoom; paint schemes and tail emblems apply live. Owned aircraft take three upgrades (engine, airframe, guns), three levels each, bought with Merit. Upgrades are modest so a new aircraft still feels different.
- Battles open and close with a short cinematic. Hold <kbd>Tab</kbd> (or tap ≡) for the scoreboard; every AI pilot has a callsign and is marked BOT.
- The simulation runs in fixed 1/30 s steps and never touches the page, so the tests play whole battles in Node.
- Rewards are paid once: a battle gets an id when it launches, and `finishBattle` pays only while that id is the active battle. Leaving or abandoning a battle pays nothing, and a battle left open when the tab closed is cleared on the next visit.
- While you command from the map, your aircraft holds over the home airfield and enemy pilots leave it alone.

## Multiplayer (classroom battles)

A web page on its own (GitHub Pages, `file://`) can't connect players to each other, so multiplayer uses a small game server that is part of this repository. It needs only Node 18 or newer, with no packages to install.

**Play in a classroom (one computer runs the server):**

```
node lucky-city/server/server.js
```

It prints addresses such as `http://192.168.1.20:8787/lucky-city/#/command`. Everyone on the same network opens that address, goes to **Multiplayer**, and either hosts a room or types the room code. The same server also serves the game, so nothing else is needed. Options: `--port 8787`, `--no-static` (rooms only), `--origins https://you.github.io` (only accept game pages from these sites). Environment: `PORT`, `ALLOWED_ORIGINS`, `MAX_ROOMS`, `TRUST_PROXY=1` (behind a reverse proxy that sets `X-Forwarded-For`), `DEV=1` (allows 20-second test battles).

**Hosted:** run the server on any Node host behind HTTPS (so the address is `wss://`). Players either type the server's address under *Game server* on the Multiplayer screen (it's remembered), or a build sets `AGC.MP_SERVER` in `js/agc/mpclient.js`. Set `ALLOWED_ORIGINS` to the site that serves the game. The server holds no secrets and the game page contains no keys.

**How a battle works**

- The server runs the battle (the same `sim.js` as solo play) at 30 steps a second: bullets, hits, damage, shoot-downs, ground armies on both sides (AI-commanded), capture points, map events, team strength, the clock and the result. Scores are only ever counted from that record.
- Each pilot's own device flies their aircraft so the controls feel instant, and reports its position 20 times a second. The server checks each report against what that aircraft can do (top speed, distance since the last report, the map, finite numbers) and refuses anything impossible, sending the pilot a correction.
- Other aircraft are drawn 0.12 s in the past and smoothly interpolated between the server's snapshots (15 a second for aircraft; ground units, points and the event 5 a second). Snapshots are compact arrays with rounded numbers. With 20 pilots and AI pilots in one battle a device receives about 20 KB/s and sends about 2 KB/s.
- Victory: break the other team's strength (1,000) or have more when time runs out. Held points drain it; so do shoot-downs and map events (supply drop, air superiority, convoy strike), which take 120 strength from the losing side. Pilots capture points by flying low over them. Scores: 100 for an aircraft shot down, 40 for a ground unit, 50 for a capture, 75 to each pilot on the side that wins a map event, 200 for winning.
- Pick your airfield before the battle and again each time you respawn (the Frontier has two per side). Upgrades are switched off in multiplayer so every aircraft flies the same for everyone. AI pilots (0, 1 or 2 per team, the host's choice) are always marked BOT and don't score.
- XP and Merit for a multiplayer battle are paid once, on this device, from the server's numbers for you.

**Rooms, safety and limits**

- Room codes are 5 characters from a 32-character set without look-alikes (no 0/O, 1/I/L), made with a cryptographic random generator. Rooms are private by default; public rooms are listed on that server only. The host can lock the room, move pilots between teams and remove a pilot.
- Pilots are known only by a call sign: a generated one (e.g. *SwiftHeron42*) or one they choose, 2–16 letters and numbers, filtered for rude words. No accounts, emails or other personal details are asked for or stored, and the server keeps nothing on disk.
- Each connection may send 50 messages a second (bursts of 100), messages are capped at 4 KB, and flooding closes the connection. Each address may hold 80 connections (enough for a classroom behind one school router) and create 40 rooms per 10 minutes. Eight wrong room codes in a row lock joining for 30 seconds. Every message is checked for type and range before anything uses it; a player can only act inside their own room and only the host can change it.
- A dropped connection (school Wi-Fi) reconnects automatically within seconds and rejoins the same seat and aircraft: the browser tab keeps a session token, and the seat is held for 90 seconds in a battle (30 in the lobby). While a pilot is disconnected, or their tab is hidden, an autopilot circles their aircraft over its airfield. If the host leaves, another pilot becomes host. An empty room closes after a minute.

## Tests

```
node lucky-city/tests/logic.test.js   # or `npm test` from the repo root (runs Birdi's tests too)
node lucky-city/tests/mp.test.js      # multiplayer: a real server and WebSocket clients (Node 22+)
```
