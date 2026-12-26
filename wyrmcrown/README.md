# Wyrmcrown

A medieval story game in the look of Gladiator. You begin with nothing, or nearly, and somebody has to sit in the chair.

- **Three beginnings**: a farmhand, a hired sword, a king's bastard. Each has its own opening, and all of them meet at Ravenhall.
- **Decisions that come back.** People come to your door with small and terrible things. Some answers return years later, with a gift or with a knife.
- **Duels** use Gladiator's own fighting. **Sieges, field battles and dragon hunts** are new: you fight among your men and shout orders at the same time.
- **Five kingdoms and six dragons.** Some crowns own several, one owns none and sells great bows instead. Learn a dragon's legend and you learn how to hurt it. Raise your own from an egg, and ride it. It has five ages, a temper, a history, and a yard to live in.
- **A town that shows what you built**, with books that say where every coin goes. A council whose lords help you, or plot. Envoys, marriages, tribute, claims, and crowns that quarrel with each other.
- **Sieges go week by week.** Walls, bread and courage run down on both sides, until you storm the city or it opens the gate. A city you take has to be fed, rebuilt and governed, or it rises.
- **People stay dead.** If you die, a child of yours goes on. Without one, a nobody begins again in the same country, which remembers. On *Kinder* you may fight a lost fight again; everybody else still dies.

Play at https://ewop1118.github.io/Birdi/wyrmcrown/ or run `npm start` and open `/wyrmcrown/`.

## Controls

| | Touch | Keys |
|---|---|---|
| Walk | stick, bottom left | WASD or arrows |
| Strike, heavy, block, roll | buttons, bottom right | J, K, L, Space |
| Orders in a battle | buttons, bottom middle | 1 to 9 and 0, in the order on the screen |
| On horseback | up and down to steer, forward to gallop, Jump, Strike | the same, with Space and J |

In a battle, answer what you see: arrows with **Shields**, stones or fire with **Scatter**, horses with **To me**, a ram with **Volley** and oil, a dragon flying low with **Volley** if you have scorpions.

## Files

Plain scripts, no build step. `index.html` loads what it borrows from `../gladiator/` and then its own files, which share `window.WY`.

- `js/shim.js`: what the borrowed files expect to find. Own saves and settings; nothing of Gladiator's is read or written.
- `js/heraldry.js`, `js/gear.js`, `js/dragon.js`, `js/paint.js`: arms, armour, dragons, places.
- `js/battle.js` (rules, no screen) and `js/battleview.js` (the screen). `js/ride.js` has both halves.
- `js/lore.js`: kingdoms, dragons, people. `js/world.js`: a life, its half years, its heirs. `js/story.js`: the story, one node after another. `js/court.js`: who comes to the door, and what comes back.
- `js/realm.js` (town, books, council, cities, envoys, dragon care), `js/siege.js` (the weeks outside a city), `js/events.js` (what happens because of them). No screen in any of them.
- `js/cities.js`: how each kingdom builds, whole and broken, and the ground battles stand on. `js/town.js`: your own hill, the siege camp, and a dragon with nothing to do. `js/sound.js`: what it all sounds like.
- `js/rule.js`: the windows you rule from, the plan before a battle, the siege screen.
- `js/ui.js`: talk, windows, the hall, the title.
- `tests/sim.test.js`: battles, rides, whole lives and every link in the story, without a screen.
