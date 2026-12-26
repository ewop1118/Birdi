# Development log

The working list for this game. Newest work first. Update it at the end of every round.

## The aimed duel

A practice fight that asks whether combat is more fun when you aim every blow yourself. It is kept apart: ordinary bouts, saves and the career do not use it.

### Done

- **Strikes** go high, middle or low, and are drawn back as far as you like. Pull on the sand and let go, use the mouse the same way, or hold J with W or S. The line can be changed until the moment you let go.
- **The shield** covers the line it is held in. A big one half covers the line next to it. Getting there late is a parry. A kick opens any guard.
- **Armor** comes off piece by piece, and is seen to be gone. What was under it can be hurt: a bad arm is slower, bad legs move less, a bare head rings.
- **Three opponents.** The better ones watch for a favorite line, change their own late, and interrupt long swings.
- **Eight lessons**, and one line of advice after every duel.
- Reached from the title screen and from Fighters, Train, Sparring.

### Known problems

- Arrows, ropes, nets and horses are left out. Those classes duel as a murmillo.
- A big shield is worth more than anything else here: a murmillo beats a secutor about three times in four.
- The balance was measured with simple computer players, not with people. Not tried on a real iPad.

### Next

1. Find out whether it is more fun. If it is, decide how much of it belongs in ordinary bouts.

## Animals

### Done

- **The body that folded into one point.** Blocking an animal used a number animals did not have. Stamina stopped being a number, and the pose is worked out from stamina. Fixed at the source, with guards in the engine and the face, and a check that holds a shield against every animal with every class.
- **One painter for every animal** (`js/render/fauna.js`): wolf, boar, lion, leopard, bear, bull, dog, cat, pig, ox, goat, sheep, donkey and camel. Horses on the road are the horse of the eques. Birds are repainted. The old drawings are gone.
- **Six ways to fight** (`js/combat/wild.js`). Wolves take turns and go round. A boar charges and rips. A lion waits, swipes three times and pounces. A leopard is in, twice, and gone. A bear stands up before it slams. A bull scrapes, runs, and is sorry when it meets the wall.
- **Names, faces and voices.** The hunt card shows who is waiting, and one line on how to live through it. Odds for a hunt depend on what is in it.
- Hunts are harder than they were: a computer fighter used to win nearly all of them.

### Worth another look

- The animal voices are made by rule and not judged by ear. Three animals at once cost some frames in a browser without a graphics card (46 against 56 a second).

## Thirteen ways to fight, and an afternoon in each of them

### Done

- **A technique for every class** (`js/combat/feats.js`). The special stays what it was: paid with Furor, one big moment. The technique costs breath, has its own timer, and changes how the class is played: saved-up blows behind the scutum, a step round the back, a vault on the trident, a run with the head down, a planted spear, fighting with no guard, a throw, a line in the sand, a whistle for the horse, iron thorns, a humming rope, a step on the javelin, a caught blade. Same breath, poise, guard and dodge as everything else.
- **The computer uses them and answers them.** Clever ones stop hitting the boards, wait out a planted spear, walk round the thorns, and hold back when the iron arm is out.
- **Trying a class** (`js/ui/trial.js`), from the class page at the gate and in training, and by borrowing the arms of somebody in the yard: a lesson with every blow, a practice bout, or two masters to watch. The career is put aside and a copy steps in. Nothing is saved while a trial runs, not even if the page is closed.
- **The class page** plays both abilities on the stage, says what they are for and how people get round them, and whom you know who fights like that.
- **Every weapon bleeds a little.** A clean hit leaves a small cut that closes after two and a half seconds. Deep wounds are still a matter of chance and of the right weapon, and the thraex opens the worst of them.
- **Guests.** A master of another class asks for a bed. While they stay, changing to that class takes an hour. Classes you have met on the sand can be watched.
- **Changing class starts the numbers over.** Every attribute and skill point ever spent comes back. They can be spent one by one, five at a time, or the way the class spends them.

### Worth another look

- Sounds were made by rule and not judged by ear. Real iPhones, iPads and Chromebooks have not been tried.

## Hair that grows, and thirteen schools

### Done

- **Hair** (`js/render/hair.js`). Every style is grown from the scalp: roots, hairline, strands, partings, braids, beards. The same head of hair is used from the side and from the front. Long hair moves in a fight. Under a helmet only what would hang out is shown, and it is all there again when the helmet comes off.
- **Six more classes** (`js/data/six.js`, `js/combat/six.js`): provocator, eques, sagittarius, laquearius, essedarius, scissor. Each has its own helmets, shields, armor, stances, blows, defense, special, mastery and way of being played by the computer. A horse that can be lost, arrows that run out and can be picked up, a noose that holds and pulls, javelins that stay in the shield, a chariot, and a hook that drags a guard down.
- **What is known and what is guessed.** Every class says how well it is documented, and which parts of it are our guess (`GL.LORE`).
- **Weapons.** At least five for each class. No two weapons have the same numbers and handling, and there is a check for it.
- **The class page** (`js/ui/classes.js`): all thirteen drawn as they fight, a large one who shows real blows, and weapons that can be tapped to see them used. The same page is used for a new game and in Training.
- **People.** Six new famous fighters with looks and signature moves, and four rare ones at auction. Careers that began earlier hear of the famous six once.
- **A bug that was already there.** The famous fighters never wore the looks made for them, because two lists had the same name. They do now.
- **Drawing** is in `js/render/six.js` (stances, gear), `steed.js` (the horse) and `js/combat/sixview.js` (arrows, ropes, horse and chariot on the sand).

### Tested

- All checks, and nine whole careers, three of them in new classes. Every weapon of every class is fought with to the end.
- Balance: all thirteen against each other at levels 1, 7 and 14. Each won between about 40% and 61%.
- Looked at in Chromium on desktop, tablet and phone sizes: the class page, fights with the new controls, bridge, hunt, troop battle, equipment, wardrobe, portraits. A save made by the last version was loaded and played on.
- The class page in WebKitGTK, which is close to Safari but is not Safari.
- A duel runs as fast as before on the test machine. A battle with four horses in it is slower: 29 frames a second, where the same kind of battle on foot had 33 to 44.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. Nobody has listened to the new sounds.

### Next

- The horses in the circus and the beasts in the arena are still painted the old flat way.
- The older places could get the depth that the ten homelands have.

## A life before the arena, bare hands and living faces

### Done

- **A playable beginning** (`js/ui/prologue.js`, `js/data/origins.js`). A new game starts at home: a morning with family and friends, two pieces of work, two choices, a quarrel, an evening by the fire, the night of the capture, the road, the ship, the clerk's table, and Corvus. The two choices set the two starting traits, and all 24 traits can be reached.
- **Ten homelands** (`js/render/homes.js`, `lands.js`, `folk.js`, `herd.js`), each with its own land, houses, plants, clothes, animals, work, people, sounds, night and road.
- **Bare hands** (`engine.js`, `stats.js`, `body.js`, `ai.js`). Own moves, guard and stance. The quarrel teaches one thing at a time. Winning and losing both go on, and people remember which it was.
- **Faces in combat** (`js/render/mien.js`). Brows, lids, eyes, mouth and jaw move separately with pain, anger, fear, shock, tiredness and luck. Every trait changes how. Closed helms show no face: the head, the arms and the back speak instead.
- **Echoes** (`js/data/echo.js`). Corvus, seven later events and yard talk depend on where you are from and on what you did.
- **Saves.** The beginning is saved as it goes (`G.pro`) and can be left and resumed. Old saves never see it. Whoever has reached the end of it once may skip it.
- **People without armor** stand and walk upright everywhere in the game.

### Tested

- Every origin, from the morning to Corvus, in parts, with a script in Chromium: mouse and touch, desktop, tablet and phone sizes. All three answers, winning and losing. Most quarrels were ended by the script; five were fought out with real key presses.
- Four scenes in WebKitGTK, which is close to Safari but is not Safari.
- Fights run as fast as in the last version on the test machine.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. Nobody has listened to the new sounds.

### Next

- Animals in the arena are still painted the old flat way.
- The older places could get the depth that the ten homelands have.

## Blood, wounds and last blows

### Done

- **Wounds are painted into the body** (`js/render/gore.js`, `wear.js`). Cuts have lips, depth, muscle, fat and, on limbs, bone. Thrusts leave holes, clubs burst the skin. Cloth soaks and tears, plates are dented and scored, bruises come up as health goes down. Every mark belongs to the part it hit, is lit like it and moves with it. The kind of wound follows the weapon and the angle follows the blow.
- **Blood** (`js/combat/fx.js`) comes out in glossy splashes, pumps with the heart from deep wounds, drips from people and blades, lands on whoever stands close, spreads into pools and gets carried off on sandals. Pieces fly and stay on the sand. A few drops reach the glass.
- **Last blows** (`js/combat/view.js`, `ENDS`). In a match to the death, and when the player chooses death, the weapon decides: a head, an arm, an opened belly, a throat, a thrust right through, a broken skull. Animals bleed too. Somebody who may still live only gets a deep wound and holds it while raising a finger. None of this changes who wins or who dies.
- **Portraits** show a split brow, a broken nose, a swollen eye and a split lip.
- **The crowd** has lines for each kind of last blow (`GL.GORE`). New sounds: squelch, bone, gush.
- **Settings.** "Gore" is new and on by default; off, it keeps the blood but not the lost limbs, bone and bowels. "Blood" off removes all of it. Training and blunt bouts stay bloodless.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. Nobody has listened to the new sounds yet.

### Next

- Animals are still painted the old flat way, so their wounds look finer than they do.
- The body of the loser is not carried out through the gate.

## Character art, equipment and the way up from rags

### Done

- **One way of painting** (`js/render/relief.js`). Every part of a body and everything on it is painted twice: once in color, once as height. The light is worked out from the height, by material. A strap presses into the chest, a scar is a groove in the skin, mail is made of rings, and wear sits in the surface. Each part is painted once, kept, and moved by the skeleton.
- **Bodies and faces** (`anatomy.js`, `figure.js`). Neck, shoulders, hips and hands join under the skin. Faces have a brow, eyelids, a nose, lips and ears, and they talk. Hair and beards are combed from strands along the skull.
- **Portraits** (`bust.js`) replace `face.js`, and **townspeople** (`folk.js`) are built from the same parts as fighters. Each keeps a finished picture and is painted again a few times a second.
- **Equipment** (`js/data/arms.js`). Ten places: weapon, off hand, helmet, body, arm guard, hands, belt, greaves, footwear, charm. 120 pieces in all, 32 of them weapons, each with a shape of its own.
- **From rags.** A slave starts in a torn tunic with foot rags and a poor blade. Each win while owned brings one real piece from the school's armorer (`B.issue`), with a word. Temper and level decide what other fighters put on (`GL.gearFor`, `GL.tasteOf`).
- **Trade-offs.** Layers of armor each stop part of what is left. Weight costs footwork, breath, dodging and pace. What sits on shoulders and hips weighs less than what hangs on an arm. Better work is lighter.
- **Balance.** Classes win 46 to 55 percent at levels 1, 6, 13 and 20 (`HARDY` in `js/combat/stats.js`, fitted to simulated bouts). The dagger was far too strong; the long sword, the rhomphaia and the long spears too weak.
- **Equipment screen** (`js/ui/kit.js`). Ten places around the figure, what a piece gives and costs in percent, a mirror to try things on standing, striking, guarding and turned, and "Wear the best I own".
- **Old saves** open dressed: whatever is missing is filled in once with something plain (`GL.dressOld`), and nothing is taken away.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. Checks ran in Chromium at the sizes of those screens, and partly in WebKit on Linux.

### Next

- Opening a bout is slower than before on one core without graphics hardware: about 5 seconds for the first 60 frames against 3.7. The bout itself runs as fast as before.
- The crowd in the seats is still flat, and so are animals and the things townspeople carry.
- Within a class some weapons are still clearly better than others: the plain trident is weak, the short sword is strong for a murmillo.

## The big overhaul: one world, weight, ten arenas

### Done

- **World.** School, streets and rooms are repainted as solid places (`js/render/places.js`, `rooms.js`, `props.js`). Names of places are painted boards on the buildings (`GL.Boards`), things stand on the ground and can be walked around, people get smaller with distance, and a person's name never lies across a board.
- **Living school** (`js/ui/errands.js`). Fighters have somewhere to go: they drink, clean weapons, lift stones, stretch, bind a wound, rest, watch, or talk to a friend, by trait and by injury. After a bout up to four come to meet you, with lines by temperament and result (`G.home`). The dog sits by people who eat; hens run from you.
- **Combat** (`js/combat/body.js`). Mass, momentum, balance, blades that reach as they sweep, bodies that push each other, a way out for anyone pinned at the wall, and steps allowed in the last third of getting up. A blow pressed just before that comes at once.
- **Seven classes** (`GL.Body.WAY`). Each has its own gait, stance, blows, distance, rhythm and one knack, shown when you choose a class.
- **Ten arenas** (`js/combat/setting.js`). Each city has its own gallery in the seats, its own things standing by the wall, its own crowd clothes and its own sounds. All painted once per bout.
- **Temperament in the arena.** Five kinds of taunt, victory and waiting habit, chosen by trait. The crowd answers a comeback and a bout that is one blow from ending. Fighters walk in at the start.
- **Standing you can see** (`js/render/dress.js`). An iron tag for the enslaved, undyed cloth and a rope belt for beginners, a gold torc for the best, and the wooden sword at your own belt once you run a school.
- **Interface.** One set of materials for every button, tab, tip, message, bar and window, at the end of `css/style.css` (`--rim`, `--face`, `--note`).
- **Sound.** Every play of a sound differs a little from the last. Shields sound of wood or bronze, heavy armor is heard in the steps, and a full arena answers with a soft echo.
- **Slow machines.** The school and the streets now lower their picture size when they cannot keep up, as bouts already did. On one processor core without graphics hardware the streets went from 19 to 50 frames a second.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. Checks ran in Chromium at the sizes of those screens, and partly in WebKit on Linux.
- The new sounds were not judged by ear.

### Next

- The school yard is still the heaviest place: about 20 frames a second on one core without graphics hardware.

## Fix: buttons that did not answer

- Seen on an iPad: the mercy buttons after a bout did nothing. With another finger on the glass, such as a thumb resting on the stick, the browser sends no click. `js/ui/core.js` now makes the click itself when a finger lifts from a button and none has come.
- The mercy buttons ignore the first half second, so a thumb that is still striking does not decide.
- WebKit, the engine of Safari, can be installed for tests from Ubuntu as `webkit2gtk-driver`. The title, a bout and the mercy buttons work there.

## Round of the year

### Done

- A rival driver, Thallus, has a story of seven scenes with different ends. It includes a race at dawn on an empty track.
- The smith, the innkeeper, the doctor and the priest have days of their own, and remember what you did.
- Friends and enemies: seen in the yard, named in the match preview, and felt in pair fights. In 120 bouts with the same fighters, friends won about 62% and enemies about 40%.
- The dog learns five tricks in three lessons each, picks a favorite fighter, and gets into six kinds of trouble.
- Seasons in the yard: leaves, snow, heat, winter cloaks, and decorations for the feasts.
- Eight kinds of arena weather (`GL.CONDS`) that change how a fight goes, each with one way to prepare.
- 18 corners in the other cities, with wall writing for each. Every keepsake has its own shape.
- Training yard: the background is kept as one picture while nobody walks, and one slow second no longer lowers the picture quality. On a single processor core this gave a few more frames per second.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. All checks ran in Chromium, at the sizes of those screens.

### Next

- The training yard still takes a few seconds to reach full speed on a slow machine, while the small pictures on the cards are painted.

## Round of small things

### Done

- People: each of the 24 traits has its own way of standing, talking, daring, being hit, winning and losing. They greet you, mutter, talk to each other, come to you with a small day of their own, and bring it up weeks later (`G.recall`).
- Places: 41 corners to look into, with three things to find in each. A wall to read and write on, a yard dog to befriend and name, hens, a donkey, a stork, a washing line, a shelf of keepsakes.
- Evenings by the fire: ask about somebody's past, tell a tall or a true story, add a verse to the song of your own career, arm wrestle, or say nothing.
- Fights: a stare-down where the right words give a small edge, bubbles, heckles, cloth banners, and a last word on the result screen. On tall screens the bubbles stand below the fighters.
- Training yard: a mate shows each drill first, trainers comment, and fighters in the background can be praised, corrected or dared.
- The successor has a story of six scenes, with one bout and four ends.
- Races: rain with puddles, torchlight and heat. Rival drivers who talk and remember, and two horses to name and look after.
- Pompeii: a second way out, by the harbor and in a boat.
- Fixed: a driver of your own with the best horses paid slightly more than they should. The bookmaker now refuses that bet.

### Not tested

- Real Safari, iPhone, iPad and Chromebook. All checks ran in Chromium, at the sizes of those screens.

### Next

- A story for a rival driver. Weather in the arena that matters as much as it does on the track. More seasons in the yard.

## Round of the training yard

### Done

- Training happens in a real place now: one long painted courtyard with covered walks, racks, posts, straw men, a track and the owner's box, in the light of the hour. Fighters of your school spar, run and hit posts behind you, and the trainer follows, talks and reacts.
- All five drills are played in it with your own fighter, in your own gear with a wooden sword. The post shakes and splinters, the straw man spins, the sandbag swings, logs come along the track, petals fall. Rules, timing, scores and costs are untouched (`D.train` and the grades in `drills.js`).
- Cards with small moving pictures of your own fighter. A result plaque that fills the bars, counts the experience and offers the drill once more.
- Bronze, leather and papyrus for all four tabs. Sparring shows a live bout, and every class is shown on your own fighter.
- 14 new sounds, and a new ambience while you are in the yard.
- Fixed: ducking, bowing and being hit never showed. A drill went on unseen when the panel was closed. On laptops the stage was cut off at the bottom.

### Known problems

- With the processor slowed to a quarter, and without a graphics card, the yard starts at 8 to 16 pictures a second. It lowers its own detail within a few seconds, and reaches about 20 to 30.

## Round of the last street and the next name

### Done

- The eruption can be played. When the mountain opens, you may ride toward it and run the last open street of Pompeii: three lanes, falling stones, smoke, fountains, and the dark coming up behind. Run past people and they follow you; hold the shield over them. Your own fighters who were in the city can be brought out alive. It can also be told without playing. A computer runner with average hands gets out a bit more than half the time, with three or four people.
- The next name. Once your own story is told, you may hand your sword to one of your free, loyal fighters and go on as them. The schools, the money and the arenas stay, the old one becomes a trainer without wages, and leaves one of four gifts for good. It can be done again after 40 days.
- Races: a season of six races with a table and a prize, a bookmaker with prices from 20 trial races, races that you only watch, and your own fighters as drivers, who learn with every race. You can shout one order to them, for eight seconds, and then not again for a while.
- The odds shown for fights in pairs and for duos now count the partner. Shown against won: 78 and 73 of 100, 88 and 82, 88 and 90.
- 11 new events (what became of the people from Pompeii, the old one at the fence, the stable) and 7 achievements.

### Known problems

- Nothing has been measured on a real Chromebook, iPad, iPhone or in Safari, and sound has not been judged by ear.
- A bet on your own driver pays a little more than it costs if you have the best horses. The stake is limited.

### Next ideas

- A successor with a story of their own, not only the old one's shadow.
- Weather and night races. A second way out of Pompeii, by the harbor.

## Round of the four colors and the bench

### Done

- Chariot races, from the square, in every city on fixed race days, once you are free. Three laps, four cars, four stables. Change lane, whip, rein in for the turns, ram. Horses and cars to buy. With hired horses a computer driver wins about one race in four in Capua and hardly ever in Rome; with the best of everything, about two in three in Rome.
- The Cup of Three: three of your own people against three schools, all on the sand at once, wounds carried from round to round. Lead them, watch, or hear the result.
- The rival comes back. About a month after the first story ends, and once you own a school, they buy one of the old houses. Eight scenes, a fight between the two schools, a last bout at dawn and an ending. Their name can no longer be the same as that of one of your fighters.
- 19 new events: a rented room in three parts, an agent in two, single days on the road, the first nights as an owner, and race days.
- Big battles draw faster on slow machines: about 35 frames a second in the first seconds and 47 after that, without a graphics chip (before: 31).
- Checked: every event with every answer, for a slave, a free fighter and an owner; every kind of fight, the odds shown against the results of 40 to 60 fights at three levels. No other crashes found, and no unfair fights. Where the odds are off, they mostly understate the player's chances (pair fights the most).

### Known problems

- Nothing has been measured on a real Chromebook, iPad or in Safari, and sound has not been judged by ear.
- The odds shown for pair fights are too gloomy: 60 percent shown, 73 to 90 percent won with a partner of your own level.

### Next, in this order

1. Ask the player how the races feel on a phone.
2. Count the partner when the odds of a pair fight are shown.

## Round of the four posts and the last bout

### Done

- Freedom takes longer, and there is more to do on the way. The price is 12,000 instead of 6,000 for new games (old saves keep theirs). After day 130 Corvus lowers it for somebody who is struggling. In test careers a strong player is now free between day 64 and 108 (before: 40 to 86), and a decent one between day 69 and 199 (before: 53 to 169).
- Four posts in the yard, each won in a bout with wooden swords, each with a lasting reward. Weekly wagers for Corvus that put money into your box. When the box is full there is one last bout in Capua, for the whole purse, and the next scene is the gate.
- 15 new events for the slave months, two of them in several parts (a tunnel; a girl with a ladle).
- Last One Standing: four fighters, everybody against everybody. Leopards and bulls in beast hunts.
- Troop battles and sea battles on your own market day can be watched whole, three against three.
- Fixed: hired opponents were far stronger than intended. In Against the Odds and Survival a computer player of level 12 or more never won (0 of 40), while the game called the bout fair. It now wins about half, and the odds shown are closer to the truth. The Against the Odds card was also laid out wrongly. Talking to a fighter with one of the six newest personalities crashed.

### Known problems

- A battle in troops is still about 21 frames a second without a graphics chip. Nothing has been measured on a real Chromebook, iPad or in Safari, and sound has not been judged by ear.

### Next, in this order

1. Ask the player whether the slave months now feel right.
2. Make troop battles lighter to draw.
3. Play a troop battle on a real iPad and a Chromebook.

### How it was checked

42 checks and six careers, 24 more careers for the pace of freedom, random tapping on phone, tablet and desktop shapes, every new screen on phone and desktop sizes, and an old save.

## Round of the rival rings and the small days

### Done

- Nine rival owners have rings of their own and take a share of your crowd when they are near and better known. Answer with criers, a stolen act, a peace, three bouts against three, or buy the ring. They act on their own too.
- Best of three between schools, a seat in your own box on market days with the last word on every bout, guilds that pay for a certain kind of show, four kinds of arena staff, two new shows (an old story, a sea battle).
- Your own arena is drawn in your colors, with the improvements that you have bought. A sea battle is fought on a deck between ships. A hired water organ can be heard.
- Honors at the end of every year, and a look back at your own. The wooden sword for your own fighters: they stay as trainers or go home, and their names stay on a wall.
- 25 small events for the years as a slave and the first months of freedom, some in several parts. Before this only about six could happen to a slave, and three to somebody newly free. Ten more for arena owners, and six new personalities.
- Fixed: a famous fighter who did not sell at auction was erased even when a school owned them. A fighter sold the same day could still be sent to a challenge. A test now stops two events from sharing one name.

### Known problems

- Battle in Troops is still about 21 frames a second without a graphics chip. Almost all of that is painting, not game code. Nothing has been measured on a real Chromebook, iPad or in Safari, and sound has not been judged by ear.
- With the new events the test players buy their freedom between day 54 and 93. Before, it was between day 75 and 187. It may now be a little quick.

### Next, in this order

1. Watch a whole battle in troops on market day, three against three.
2. Look at the pace of the slave months again with real players.
3. Play a troop battle on a real iPad and a Chromebook.

### How it was checked

35 checks and six careers, random tapping on four screen shapes, every new screen on phone and desktop sizes, an old save, and the speed of a duel against the version before.

## Round of the rich

### Done

- Tournaments in your own arena can be watched: every bout of your own fighters, with orders from the box, and the final whoever is in it. Or hear how it ends.
- Gifts to cities (School, Climb, Gifts): a fountain, a grain store, a school, a temple and a golden giant. Each stands in the street for good, brings people to your arena there and a little influence every week. Three make you Patron of the city.
- Rivals offer to buy your best arena, and the treasury would like to borrow from you.
- The test careers now buy more schools, arenas and gifts. Three of six reach stage seven between day 408 and 470 and one reaches stage eight, so the last stages can be reached at a sensible pace.
- Fixed: a bet could be tried on a bout whose fighter had just left the game.

### Known problems

- Battle in Troops is still about 21 frames a second without a graphics chip. Nothing has been measured on a real Chromebook, iPad or in Safari, and sound has not been judged by ear.

### Next, in this order

1. Make single bouts of an ordinary market day in your arena watchable, as tournaments are now.
2. Give rival owners arenas of their own, and let them compete with yours for the same crowd.
3. Play a troop battle on a real iPad and a Chromebook.

### How it was checked

28 checks and six careers, random tapping on three screen shapes, a watched tournament on phone and desktop sizes, and an old save.

## Round of the empire

### Done

Blood and combat
- Stains on the sand are painted textures that soak in, dry from red to brown and stay for the whole bout. Sandals carry them away as footprints.
- Blood on people multiplies with the skin, cloth or metal below it, runs, dries, and soaks down through a tunic. Bruises come up one after the other as health falls. On slow devices a cheaper version is drawn.
- Solid hits throw a short warm light and heel dust. A long fight leaves dust hanging in the air.
- Six famous pairs to fight two against two, whose moves answer each other.

After freedom
- Eight stages, from the cells to the name over the gate (School, Climb). Each one opens something.
- Fighters have a past, quirks, a wish, popularity, a bout record and, if they are free, a written contract that runs out.
- Seven courses with three grades each. They take days, and depend on the trainer, the yard, morale and injuries.
- A market: haggling, a live auction hall against owners with their own money and manners, written limits, transfers both ways, price trends and a list of finished deals.
- Your own arenas: five kinds of improvement that all show in the picture, ticket prices, announcers, five kinds of show, your own fighters on the bill, a forecast, and tournaments of eight.
- Bookmakers, with game money only: prices that follow fame and old results, bouts you can go and watch, and a record of what you won and lost.
- Rival schools buy, train, court your people and take challenges for a stake.
- The money page: everything you own, twelve market weeks in a chart, totals by kind, and every payment with a filter.
- 18 new events and 11 achievements. The school yard fills with staff, visitors, guards and flags as you climb, and people on a course practice at the posts.

Fixed
- The crupellarius, the bridge and the six-person battle from the last list (see below for what is left).

### Known problems

- Battle in Troops still runs at about 21 frames a second in a test browser without a graphics chip, the same as before this round. Not measured on a real Chromebook or iPad.
- The test careers never reached stages seven and eight in 480 days, because the test player buys one school and one arena. The pace of the last two stages has only been worked out on paper.
- An arena finished in every way earns several thousand a week, so money stops being a worry late in the game.
- Tournaments in your arena are settled at once and shown as a bracket. You cannot watch the single bouts yet.
- Sound levels are measured, not judged by ear. Nothing has been run in real Safari.

### Next, in this order

1. Play stages five to eight by hand and adjust what they ask for (`GL.STAGES` in `js/data/empire.js`, `E.steps` in `js/sim/empire.js`).
2. Give a rich owner something to spend on: a third yard, a rival who tries to buy your arena.
3. Watch the final of your own tournament.
4. Play a troop battle on a real iPad and a Chromebook.

### How it was checked

`node gladiator/tests/sim.test.js` (27 checks, six careers that now use every new system), random tapping as slave and free on four screen shapes, touch bouts on four shapes, saves from an older version, the wardrobe, and frame rate against the live version.

## Round of the signature moves

### Done

Combat
- 19 signature moves: one for each of the 16 famous fighters, with a warning and a tip, and three for the lifelong rival, who learns one after your first meeting. Beat a famous fighter and you can carry their move as your special (Fighters, You, Skills).
- A seventh class, the crupellarius: a Gaul in full plate with an iron club that breaks guards.
- Getting up: tap to rise sooner, dodge to roll clear, a moment of safety after rising, and no second knockdown within four seconds.
- No endless stagger: the third in a row is short and the fourth is shrugged off. Hitting somebody against the wall pushes the attacker back.
- Three kinds of bout: First Blood, The Bridge (push them into the water; everybody catches the edge once) and Battle in Troops, three against three. The first two leave no lasting wounds.
- Bonuses for fighting well: eight of them, paid in money and fame, with a grade on the result screen and a record.

Sound
- A herald who calls names, the start and the winner. Grunts of effort and pain. Sounds placed left and right. Steps on sand, stone and planks. New music for the title, victory and defeat.

Looks
- New helmets, hair, beards, tattoos, shield patterns, chest pieces and a cape, most of them to be earned.
- Every arena has its own marks in the sand. Blood falls in drops with a tail.
- A gladiator stands on the title screen, and yours stands on the platform while you create them.

Money and freedom
- Milestones at a quarter, half and three quarters of the price, and a ceremony on the day you walk out.

Fixed
- The player's figure was drawn at an impossible position, so it was missing from character creation, from some story scenes and from the ending.
- Notices no longer cover the title of an open window. Several milestones at once open one window, not three.
- In a crowded fight, duels you are not part of no longer shake the picture, slow time or write over the pause button.
- The class picker fits a phone. The orders you shout from the box have room. Advice shows only on the page it is about. One spelling of armor and favor.

### Known problems

- The crupellarius wins only about one fight in four against an equal thraex, and three in ten against a hoplomachus. Both are meant to be hard matchups, but this is a little too hard.
- Most bridge fights end in the water (about nine in ten between computer fighters).
- Battle in Troops draws six fighters and is the heaviest scene: about 20 frames a second in a test browser without a graphics chip, where a duel does 25 to 39. Not measured on a real Chromebook or iPad.
- Sound levels are measured, not judged by ear. Nothing has been run in real Safari.

### Next, in this order

1. Play a troop battle and a bridge fight on a real iPad and a Chromebook. If the troop battle is slow, draw the far fighters without cloth and trim in `Rig.draw` when `GL.Fight.low` is set.
2. Soften the thraex and hoplomachus matchups (`EDGE` in `js/combat/stats.js`, the crupellarius block in `js/combat/ai.js`).
3. Give the computer more reasons to win a bridge fight with the blade (`g.ring` in `js/combat/ai.js`).
4. A pair of famous fighters as a boss bout, two against you and one ally, with signatures that answer each other.
5. Listen to the herald on small speakers and adjust his level in `js/core/crowd.js`.

### How it was checked

`node gladiator/tests/sim.test.js` (17 checks, six careers), touch bouts on four screen shapes, random tapping as slave and free, an old save, wardrobe, sound on, muted and in an old browser without workers, and frame rate against the live version.
