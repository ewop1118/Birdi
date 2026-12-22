# Gladiator: Rise of the Arena

AD 79. You are sold in Capua to the lanista Corvus. Fight, earn 6,000 sesterces for your freedom, then build a school of your own and take it as far as Rome.

Plain HTML, CSS and JavaScript. There is no build step and there are no dependencies: open `index.html`, or run `npm start` in the repository root and go to `/gladiator/`.

## Controls

| Key | Action |
| --- | --- |
| WASD or arrows | Move |
| J / K | Strike / heavy blow |
| L | Guard; press it late to parry |
| Space | Dodge |
| U / I / T | Class move / special (full furor) / taunt |
| Esc | Pause a fight, or close a window |
| 1 to 0 | Open a section |
| E | End the day |

On a touch screen, a stick and buttons appear.

## How the code is laid out

All scripts share one global, `GL`. `index.html` loads them in this order.

- `js/data/`: gear, skills, cities, people, story scenes and events
- `js/combat/`: fighter numbers, AI, the fight engine, and `view.js`, which draws it
- `js/sim/`: the game state, matchmaking and pay, schools, the daily tick, and things you can do in a day
- `js/render/`: the figures, scenery and portraits, all drawn in code
- `js/ui/`: windows, story, the main screen and the twelve sections

The engine and simulation never touch the page, so they also run in Node. The game state, `GL.G`, is plain JSON. Three saves are kept in localStorage under `gladiator-saves-v1`, and Settings can export and import them.

## Tests

`node gladiator/tests/sim.test.js` runs the unit checks, then plays six careers of 480 days each. Add `-v` for the numbers.

Fonts: Cinzel, Alegreya and Alegreya Sans, under the SIL Open Font License (`fonts/LICENSE-OFL.txt`).

On an iPhone or iPad, Safari's Share menu, then "Add to Home Screen", opens the game full screen. Home Screen saves are separate from Safari's, so move a career across with export and import.
