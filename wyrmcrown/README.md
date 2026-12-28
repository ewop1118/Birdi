# Wyrmcrown

A medieval story game in the look of Gladiator. You begin with nothing, or nearly, and somebody has to sit in the chair.

- **Four beginnings**: somebody who is owned, a farmhand, a hired sword, a king's bastard. The first starts in the Cut, a slate quarry with a daily count, and has seven ways out: buy it, find it in the tallyman's book, dig up the deed, fight, run, rise with the others, or be sold and make the best of the cart. Which one it was comes back when you rule. Each has its own opening, then four days in Thornwick in three chapters, with a home to lose.
- **A summer before the castle.** You walk about in a vale of nine places, work, trade, learn, and get to know two dozen people who have days and opinions of their own. Eighty days of quarrels between two houses lead, by several roads, to Ravenhall. You can also leave the ring on the table, and live another life.
- **Six ways of fighting**: knight, berserker, archer, rogue, spearman, man-at-arms. Six trainers teach them, you can change, and you keep what you learned in each.
- **A journal** says what each task is, why, where, and what came of it, and pins it on the map.
- **Three keys.** The crown lies in a box with three locks. Between being a lord and being a king there are years, a dying king, and people who hold the other two keys and remember what you did that summer.
- **Decisions that come back.** People come to your door with small and terrible things. Some answers return years later, with a gift or with a knife.
- **Duels** use Gladiator's own fighting. **Sieges, field battles and dragon hunts** are new: you fight among your men and shout orders at the same time.
- **Five kingdoms and six dragons.** Some crowns own several, one owns none and sells great bows instead. Learn a dragon's legend and you learn how to hurt it. Raise your own from an egg, and ride it. It has five ages, a temper, a history, and a yard to live in. It comes when it trusts you, not when you press a button, and if nobody feeds it, it leaves.
- **A town that shows what you built**, with books that say where every coin goes. A council whose lords help you, or plot. Envoys, marriages, tribute, claims, and crowns that quarrel with each other.
- **A castle you walk through**: throne room, chamber, kitchen, armoury, yard, stables and cells, with people in them who change how they speak as you rise, and prisoners waiting for your judgement.
- **Laws.** Your lords vote on them, for reasons of their own. Influence buys a conversation, not a hand.
- **A battle has a place that matters**, a ford or a well or their wagons, and an evening afterwards: prisoners, the wounded, the dead.
- **Sieges go week by week.** Walls, bread and courage run down on both sides, until you storm the city or it opens the gate. A city you take has to be fed, rebuilt and governed, or it rises.
- **People stay dead.** If you die, a child of yours goes on. Without one, a nobody begins again in the same country, which remembers. On *Kinder* you may fight a lost fight again; everybody else still dies.

Play at https://ewop1118.github.io/Birdi/wyrmcrown/ or run `npm start` and open `/wyrmcrown/`.

## Controls

| | Touch | Keys |
|---|---|---|
| In the vale and your town | tap the ground to walk, tap a person to talk, drag to look, pinch to look closer | |
| Walk in a battle | stick, bottom left | WASD or arrows |
| Strike, heavy, block, roll | buttons, bottom right | J, K, L, Space |
| Orders in a battle | buttons, bottom middle | 1 to 9 and 0, in the order on the screen |
| On horseback | up and down to steer, forward to gallop, Jump, Strike | the same, with Space and J |

In a battle, answer what you see: arrows with **Shields**, stones or fire with **Scatter**, horses with **To me**, a ram with **Volley** and oil, a dragon flying low with **Volley** if you have scorpions.

## Files

Plain scripts, no build step. `index.html` loads what it borrows from `../gladiator/` and then its own files, which share `window.WY`.

- `js/shim.js`: what the borrowed files expect to find. Own saves and settings; nothing of Gladiator's is read or written.
- `js/heraldry.js`, `js/gear.js`, `js/dragon.js`, `js/paint.js`: arms, armour, dragons, the places behind a duel. `js/nature.js`: trees, peaks, ground, light. `js/rooms.js`: every room, painted. `js/dressing.js`: what is in them, painted over ten of them.
- `js/landmarks.js`: what makes each place itself. `WY.Vale.dress` for the nine places of the vale (it knows about the burnt ferry and the rebuilt village), then the pictures and castle rooms.
- `js/battle.js` (rules, no screen) and `js/battleview.js` (the screen). Men keep files and ranks (`ranks`, `goal`). `js/livery.js`: what each side has on; three or four outfits per kind of soldier, always in the army's two colours. `js/rampart.js`: the wall, towers and gatehouse of a siege, in layers, so that men stand in it. `js/war.js`: smoke, wrecks, the dead, and other people's battles far off. `js/ride.js` has both halves.
- `js/alive.js` puts life into it: the people who watch a duel and the fence they stand behind, the dragon's yard with its keepers and its supper, cloud shadows over the town, and the two heads on the walls.
- The world is painted by `js/brush.js`, so that it belongs with the dragons: mountains, hills, ground, clouds, trees and stones are worked out once by the graphics chip and kept as pictures; castles go through a finishing pass that takes the pen lines off and puts stone on; people lose their ink outlines and are lit from one side. Rooms, streets, duelling grounds, the ride, the work games, small pictures and portraits all go through the same pass (`Br.finish`), then lose some colour (`Br.gloom`). Nothing in it runs per frame. Without WebGL2 the older painters in `js/nature.js` do the work.
- The dragons you see are `js/drake.js`: a sculpted, painted and rigged body, [Ashwing Drake by Literock Studios](https://literock-studios.itch.io/), packed for this game as `assets/drake.bin` and then given its own head, teeth, horns, spines, colours and build for each name and age. The model is used under its own licence and is not part of this repository's: do not take it out of the game and pass it on. `Dragon.draw` is still the only thing anybody calls. If the file cannot be had, or the machine cannot draw it, the older dragons below step in.
- You never see that body directly. `js/wyrmflip.js` turns it into flat, inked 2D pictures: a battle paints the ones it needs while it loads (up to a memory limit), a bite or a stamp as it happens, and then only draws pictures. Elsewhere a dragon is redrawn about twelve times a second.
- In a battle held sideways the field is lifted (`up0` in `js/battleview.js`) so nobody fights behind the buttons.
- The older bodies, for when the sculpted one cannot be had: `js/wyrmform.js` sculpts one (every age and every blood its own shape), `js/wyrmpose.js` holds its bones, `js/wyrmgl.js` lights it on a hidden WebGL canvas and copies it into the painting, `js/wyrmfire.js` is its fire, `js/wyrmlife.js` decides what it does and what it sounds like. Where WebGL2 is missing, `js/dragon.js` still draws the flat one.
- `js/lore.js`: kingdoms, dragons, people. `js/world.js`: a life, its half years, its heirs. `js/story.js`: the story, one node after another. `js/court.js`: who comes to the door, and what comes back.
- `js/road.js` (rules of the summer: days, places, work, trade, journal), `js/voices.js` (what people say, and think of you), `js/tale.js` (its story), `js/vale.js` (its places, painted), `js/roam.js` (walking about in it). `js/crown.js`: the keys, the laws, other endings, the field after a battle.
- `js/realm.js` (town, books, council, cities, envoys, dragon care), `js/siege.js` (the weeks outside a city), `js/events.js` (what happens because of them). No screen in any of them.
- `js/cities.js`: how each kingdom builds, whole and broken, and the ground battles stand on. `js/town.js`: your own hill, the siege camp, and a dragon with nothing to do. `js/sound.js`: what it all sounds like.
- `js/rule.js`: the windows you rule from, the plan before a battle, the siege screen.
- `js/craft.js`: the six classes. `js/quests.js`: journal and errands. `js/hearth.js`: the opening. `js/thrall.js`: the Cut, before it. `js/keep.js` (rules) and `js/castle.js` (screen): the castle inside.
- What people say: `js/cast.js` (whose voice, which feeling, and how a page is cut into spoken pieces), `js/hearsay.js` (strangers, and what they know about the war), `js/memory.js` (what each person and each group remembers about you), `js/warcry.js` (a battle, and speeches), `js/troubles.js` (people at the door because of something true).
- How it is heard: `js/speech.js` is the only thing that plays a voice (queue, rank, mouths, words on the glass). `js/street.js`: talk that nobody stops for, and which tune goes with which place. The recordings, and how to add to them: `voice/README.md`.
- `js/ui.js`: talk, windows, the hall, the title.
- `tests/sim.test.js`: battles, rides, whole lives and every link in the story, without a screen.
