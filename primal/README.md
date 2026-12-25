# PRIMAL: Before Civilization

A single-player prehistoric survival simulator that runs in the browser, made first for iPad in landscape. It is plain ES modules plus a vendored copy of three.js: no build step, no accounts, no downloads. Animals, plants, buildings and sounds are generated in code; the human body and the ground, bark and leaf photographs are CC0 (see `assets/CREDITS.md`). Play at https://ewop1118.github.io/Birdi/primal/. On an iPad, use Share → Add to Home Screen for full screen.

## Two ways to live

**Human.** Start alone. Gather, craft, hunt, fish, build, meet people and win them over. Everyone has a name, a face, traits, wits, an aim in life, skills, needs, memories, friends and partners. They build, cook, hunt, keep the fire, feed the hungry, teach children and defend the camp without being told. When you die, you carry on as someone from your people.

**Animal.** Ten dinosaurs, and a smilodon, dire wolf, cave bear, woolly mammoth or giant deer. Each has its own body, gait, voice, food, attacks and social life. Hunt or graze, drink, mark territory, join a group, court, nest or den, and raise young. Giant sloths, giant beavers and three small dinosaurs also live on the island.

## How a people decides

Worries turn into proposals, and proposals are argued over at the evening fire: move camp, raise a fence, keep a night watch, who eats first, hunt something big together, make peace or an alliance, send a scout, take in strangers, or follow someone else. Everyone speaks from their own temper, needs and memories. A sharp mind may offer a better place than the one proposed. Votes weigh more for those the others look up to. You can speak for or against, call a council yourself, and overrule it if you lead, which costs you goodwill. Other tribes decide for themselves. People also fall out, make up, tell the young what happened, or leave.

Camps grow around fire, water and shade. When a people moves on, the old camp stays behind as a ruin. Heavy animals leave tracks that rain washes away; reading them tells what passed, how long ago and which way.

## Controls

| | Touch | Keyboard and mouse |
|---|---|---|
| Move | drag on the left side; push past the ring to sprint | WASD, Shift to sprint, C to sneak |
| Look | drag on the right side, pinch to zoom | click once, then move the mouse; wheel to zoom |
| Act | the button that appears near something | E, F, V |
| Fight | big round button, with the others around it | left button; 1–4 for animal abilities |
| Aim or block | hold the shield/sight button | right button |
| Pages | icons at the top right | Tab bag, K craft, B build, T tribe, M map, Esc pause |

There is also gamepad support. Saves are kept in this browser (three lives). The game saves each day, on waking, when a child is born, every couple of minutes and when you leave.

## How the code is laid out

```
js/core    maths, random numbers, noise, events, storage
js/world   the island: height, rivers, lakes, caves, biomes, trees and things to gather
js/data    items, recipes, buildings, species
js/sim     the whole simulation, no graphics; runs in Node (sim, beasts, folk, player, society, tracks, events, goals)
js/view    drawing: renderer, sky, terrain, water, forest, bodies, animation, buildings
js/audio   sound made with Web Audio
js/ui      menus, HUD, pages, icons
js/game    touch, keyboard, gamepad and camera
tools      bakes the pictures, people and animals; stamp.mjs versions the files
tests      sim.test.mjs (parts: person, dino, days, tribe, society) and viewers for looking at models
```

The simulation never touches the view. It sends events on `sim.bus`; the view, sound and interface listen. Creatures and people near you are simulated in full detail. Those far away are simulated in larger, simpler steps with the same rules, so herds, tribes, births and deaths carry on without you.

```
node primal/tests/sim.test.mjs          # everything
node primal/tests/sim.test.mjs tribe    # one part
```

## Animals, and publishing a change

Each animal is sculpted ahead of time by `tools/sculpt` (muscle, folds, scutes, feathers, teeth, claws) into `assets/beasts`, in three levels of detail plus a base for fur. `js/view/hide.js` draws scales and fur on top. After changing a sculpt, or the proportions in `dinobody.js` or `mammals.js`, bake again with the npm package `meshoptimizer` unpacked somewhere outside the project:

```
cd primal && MESHOPT=/path/to/meshoptimizer node tools/bake_beasts.mjs rex wolf   # or no names for all
```

After any change to Primal's scripts, styles or animals, run `node primal/tools/stamp.mjs`. It writes a version taken from each file's contents into `index.html`, so a browser never mixes old and new files. `npm run build` stops if this was forgotten.

## What has and has not been checked

Checked by automated play in Chromium with simulated touch: both modes, movement, gathering, crafting, building, fishing, thrown and shot weapons, hunting, eating, sleeping, talking, trading, passing time, dying and choosing an heir, saving and loading, weather, fire, caves, councils, playing as a mammal, and the layouts for iPad and phone sizes. The simulation tests cover several days of ecology and tribe life.

Not checked:

- **A real iPad.** Frame rate, heat, battery use and Safari behaviour have not been measured on a device. If it feels slow, pick a lower quality in Settings; "Adapt sharpness" also lowers resolution by itself.
- **Sound by ear.** Levels and tone were measured, not listened to.
- **Gamepads.** The support is written but no pad has been tried.
- **Balance over very long lives.** Tribes were followed for about 30 days (three or four generations).

Known limits: wildfires burn a circular area; there is one island, the same for every life.
