# Wyrmcrown

A medieval story game in the look of Gladiator. You begin with nothing, or nearly, and somebody has to sit in the chair.

- **Three beginnings**: a farmhand, a hired sword, a king's bastard. Each has its own opening, and all of them meet at Ravenhall.
- **Decisions that come back.** People come to your door with small and terrible things. Some answers return years later, with a gift or with a knife.
- **Duels** use Gladiator's own fighting. **Sieges, field battles and dragon hunts** are new: you fight among your men and shout orders at the same time.
- **Five kingdoms and six dragons.** Some crowns own several, one owns none and sells great bows instead. Learn a dragon's legend and you learn how to hurt it. Raise your own from an egg, and ride it.
- **People stay dead.** If you die, a child of yours goes on. Without one, a nobody begins again in the same country, which remembers. On *Kinder* you may fight a lost fight again; everybody else still dies.

Play at https://ewop1118.github.io/Birdi/wyrmcrown/ or run `npm start` and open `/wyrmcrown/`.

## Controls

| | Touch | Keys |
|---|---|---|
| Walk | stick, bottom left | WASD or arrows |
| Strike, heavy, block, roll | buttons, bottom right | J, K, L, Space |
| Orders in a battle | buttons, bottom middle | 1 to 5, oil 6, dragon 7, ride 8 |
| On horseback | up and down to steer, forward to gallop, Jump, Strike | the same, with Space and J |

In a battle, answer what you see: arrows with **Shields**, stones or fire with **Scatter**, horses with **To me**, a ram with **Volley** and oil, a dragon flying low with **Volley** if you have scorpions.

## Files

Plain scripts, no build step. `index.html` loads what it borrows from `../gladiator/` and then its own files, which share `window.WY`.

- `js/shim.js`: what the borrowed files expect to find. Own saves and settings; nothing of Gladiator's is read or written.
- `js/heraldry.js`, `js/gear.js`, `js/dragon.js`, `js/paint.js`: arms, armour, dragons, places.
- `js/battle.js` (rules, no screen) and `js/battleview.js` (the screen). `js/ride.js` has both halves.
- `js/lore.js`: kingdoms, dragons, people. `js/world.js`: a life, its half years, its heirs. `js/story.js`: the story, one node after another. `js/court.js`: who comes to the door, and what comes back.
- `js/ui.js`: talk, windows, the hall, the title.
- `tests/sim.test.js`: battles, rides, whole lives and every link in the story, without a screen.
