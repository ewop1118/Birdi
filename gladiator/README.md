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
| O | Technique: the second ability of your class, on a timer |
| Esc | Pause a fight, or close a window |
| 1 to 6 | Open a section |
| E | End the day |

On a touch screen, tap the ground to walk, tap a person or a building to use it, and drag to look around. In a fight a stick and buttons appear, and a swipe across the sand dodges.

## How the code is laid out

All scripts share one global, `GL`. `index.html` loads them in this order.

- `js/data/`: gear, skills, cities, people, story scenes and events
- `js/data/marks.js`: the signature moves of the famous fighters and of your rival, and the bonuses for fighting well
- `js/combat/`: fighter numbers, AI, the fight engine, fighting styles (`arts.js`), `body.js`, which gives fighters weight and each class its way of fighting, `arena.js` and `setting.js`, which paint the ten arenas, `view.js`, which draws the fight, and `fx.js`, which draws blood, dust, sparks and marks on the sand (the number on screen is capped)
- `js/combat/aim.js`, `js/combat/aimview.js`, `js/ui/duel.js`: the aimed duel, a practice fight apart from everything else. High, middle or low, how far a blow is drawn back, where the shield waits, and armor that comes off. The rules, the controls and signs, and the way in with its lessons. It runs inside the ordinary engine when `cfg.aim` is set; no other bout uses it
- `js/sim/`: the game state, matchmaking and pay, schools, the daily tick, things you can do in a day, and `life.js`: next steps, visitors, chatter
- `js/sim/season.js`: the school league, yard ranks and quarrels, town days, hidden places and the lifelong rival
- `js/data/voices.js`, `js/data/nooks.js`, `js/data/hearth.js`, `js/data/yard.js`: what everybody says. A voice for each of the 24 traits, 41 corners to look into, the wall, the dog, evenings by the fire, the song, the shelf and the trainers
- `js/sim/life.js`, `js/sim/heart.js`, `js/ui/heart.js`: how all of that is used, remembered and shown. `js/render/habits.js`: how people stand when nobody is looking. `js/combat/chat.js`: words, heckles and banners during a fight. `js/render/trinkets.js`: keepsakes and small props
- `js/ui/prologue.js`, `js/data/origins.js`: the playable life before the arena, one story for each origin. `js/render/homes.js`, `lands.js`, `folk.js`: the ten homelands, their roads, clothes and animals. `js/data/echo.js`: what comes back later. `js/render/mien.js`: faces in combat
- `js/data/people2.js`: a day for each kind of person, and what they say about it weeks later. `js/data/younger.js`: the story of the successor. `js/data/drivers.js`: rival drivers and horses
- `js/data/pears.js`: the story of the rival driver, and the race at dawn. `js/data/town2.js`: the days of the townspeople
- `js/data/pairs.js`: friends and enemies among your fighters. `js/data/dogs.js`: tricks, a favorite and trouble
- `js/data/year.js`: seasons and feasts, drawn by `js/render/yeardress.js`. `js/data/corners.js`: corners and wall writing in the cities, drawn by `js/render/corners.js`
- `js/render/trinkets.js`: a shape for every keepsake on the shelf
- `js/sim/market.js`, `js/sim/empire.js`, `js/sim/affairs.js`: life as an owner. Prices, auctions and transfers; stages, contracts, courses, arenas, bets and rivals; and the events that go with them. Their screens are `js/ui/market.js` and `js/ui/business.js`, their data is `js/data/empire.js`
- `js/sim/shows.js`, `js/ui/shows.js`: rival rings, arena staff, best of three, market days from your own box, retirement and the honors of the year. `js/data/days.js`: the small events of the early years
- `js/sim/chains.js`, `js/ui/chains.js`, `js/data/chains.js`: the slave months. Four posts to win in the yard, the wagers of Corvus, the last bout before freedom, and more events. Also Last One Standing, and whole troop battles seen from your box
- `js/render/ludus.js`: the painted training yard, one long strip closed into a ring, and what is hit, dodged and jumped in it
- `js/sim/ash.js`, `js/render/ash.js`, `js/ui/ash.js`: the run out of Pompeii. `js/sim/heirs.js`, `js/ui/heirs.js`: handing the sword to a successor. `js/data/after.js`: the events that follow from both, and from the races
- `js/sim/race.js`, `js/render/race.js`, `js/ui/race.js`: the chariot races. The rules and the computer drivers, the horses and the circus, and the screen with the reins
- `js/sim/roads.js`, `js/ui/roads.js`, `js/data/roads.js`: the Cup of Three, the second half of the rival's story, and the events between freedom and the first school
- `js/sim/relics.js`: ten relics, their trails, keepers, powers and pairs
- `js/render/`: the figures, scenery and portraits, all drawn in code (`places.js` paints the school and the city streets, `wear.js` remembers the dirt, dents and wounds they pick up and `gore.js` paints them into the body, `scars.js` the healed wounds, mixed from the skin they sit on, `folk.js` the townspeople and animals, `feel.js` the expressions, `air.js` roofs, walls, light and everything that moves in the wind)
- How a fighter is painted: `js/render/relief.js` lights each part from a height map, so skin, leather, cloth and metal catch light differently. `anatomy.js` draws bodies, faces, hair and scars; `armor.js`, `helms.js`, `arsenal.js` and `armory.js` what is worn and held; `figure.js` puts it on a moving skeleton. `bust.js` paints portraits, `folk.js` the townspeople, from the same parts
- `js/render/hair.js`: every head of hair and every beard, grown from the scalp, from the side and from the front
- Techniques, one for each class: `js/data/feats.js` (names, costs, what they are good for), `js/combat/feats.js` (the rules, and how the computer uses and answers them), `js/combat/featview.js` (poses, effects, sounds, the button)
- `js/ui/trial.js`: trying a class. It runs in a copy of the career, and nothing in it is ever saved
- Animals: `js/render/fauna.js` paints them all, `js/render/wildart.js` poses them (arena, yard, road, birds). `js/combat/wild.js` is how the arena animals fight, `js/combat/wildview.js` how that looks and sounds.
- The six newer classes: `js/data/six.js` (classes, gear, what is known about them), `js/combat/six.js` (horse, bow, rope, javelin, chariot, hook), `js/combat/sixview.js` (how that looks on the sand), `js/render/six.js` and `steed.js` (stances, gear and the horse), `js/ui/classes.js` (the page where a class is chosen)
- `js/data/arms.js`: most weapons, shields and armor, and the ten places to wear something. `js/ui/kit.js`: the equipment screen and its mirror
- `js/ui/`: windows, story, the six sections, and `realm.js`: the world you walk around in, `errands.js`: what people there do all day, `style.js`: the character creator, `season.js`: the league and yard screens, `drills.js`: the rules of the five training games, and `train.js`: the training yard they are played in (stage, cards, rewards)

The engine and simulation never touch the page, so they also run in Node. The game state, `GL.G`, is plain JSON. Three saves are kept in localStorage under `gladiator-saves-v1`, and Settings can export and import them.

What was done lately, what is known to be wrong and what comes next: `DEVELOPMENT_LOG.md`.

## Tests

`node gladiator/tests/sim.test.js` runs the unit checks, then plays six careers of 480 days each. Add `-v` for the numbers, or `--only relics` to run just the checks with that word in their name.

Fonts: Cinzel, Alegreya and Alegreya Sans, under the SIL Open Font License (`fonts/LICENSE-OFL.txt`).

On an iPhone or iPad, Safari's Share menu, then "Add to Home Screen", opens the game full screen. Home Screen saves are separate from Safari's, so move a career across with export and import.

## Sound

There are no audio files. `js/core/audio.js` makes the blows, the music and the city beds, and holds the master chain. `js/core/crowd.js` builds the crowd: voices, claps, whistles and chants are sung into short buffers once, in a worker, and then mixed live by how the fight is going. The crowd has its own volume in the settings.
