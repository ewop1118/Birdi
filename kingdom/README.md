# Sovereign — a medieval kingdom sandbox

A 3D medieval sandbox that runs in the browser: rule a realm, build cities, raise armies, fight battles in person, besiege castles, sail invasion fleets, and outlast rival AI kingdoms. It has no build step: three.js is vendored in `vendor/` and every file is an ES module.

Play: https://ewop1118.github.io/Birdi/kingdom/ (or run `npm start` at the repo root and open `/kingdom/`).

## What's in it
- **World**: a procedural continent with heightmapped terrain, rivers, coasts, forests, mountains and snow, plus a day/night cycle, seasons, weather (rain, fog, snow, storms), animated water and clouds. Map modes show realms, relations, economy and supply.
- **Becoming a ruler**: three starts (a landless count, an established duke, a pretender) and a ruler editor (traits, upbringing, culture). You design your own heraldry, which then flies on every banner, flag and sail.
- **Realm**: taxes, laws, a council of advisors, vassals and lordships, factions and rebellions, succession, and ranks from count to emperor.
- **Cities**: each town has its own plan, and buildings appear in it as you build them (walls, keep, farms, mills, docks, markets, workshops, barracks). Enter a city to place buildings yourself, and watch citizens walk the roads.
- **Economy**: 15+ goods, production chains, markets, trade routes by land and sea (with pirate risk), loans and a monthly ledger.
- **Military**: unit types with upkeep, morale and supply; generals with skills; scouting, stances, splitting and merging armies.
- **Battles**: auto-resolve, or command a battle in real time. You get formations, attack, hold and free orders, and can ride with the general in third person (WASD).
- **Sieges**: siege camps, engines and attrition, offering terms, or storming the walls in a tactical assault (ladders, ram, breach).
- **Navy**: fleets, ship types, escorts, naval battles, embarking armies and beach landings.
- **Diplomacy and AI**: rival realms with personalities and memory, plus alliances, marriages, wars with goals, peace terms and tribute. The AI builds, recruits, campaigns and makes deals on its own.
- **Events**: a library of dynamic events with choices that have consequences, and a chronicle of your reign.
- **Saves**: several save slots and an autosave every 90 days, stored in localStorage.

## Layout
```
js/core      util, RNG, event bus
js/data      definitions (units, buildings, goods, laws, traits) and name lists
js/world     world generation and pathfinding
js/sim       the simulation (economy, military, siege, naval, diplomacy, realm, AI, events, campaign, save)
js/render    three.js world renderer, terrain, models, environment
js/city      the city view
js/battle    the tactical battle view
js/ui        HUD, panels, inspector, title/setup, heraldry, portraits
tests        headless simulation test (node tests/sim.test.js)
```

## Debug
`?quick=<seed>` skips the menus and starts a game at once. `window.__sov` (the app) and `window.__G` (the state) are exposed in the console.
