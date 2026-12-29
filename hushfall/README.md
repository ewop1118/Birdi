# Hushfall

Playable chapters I–III lead through First Hunger to repeatable six-minute hunts in Chapter IV. Start New story or use Chapters to test a section. Tap a name or objective to walk there, or move manually and press the action button. Tap Pour and stop inside the marked zone. Choose and name a pet, then fill its bowl and pet it. Over three nights decide who to trust. Follow the drops to the lair and tap Rise to wake up changed. Story progress saves locally in this browser. Chapters starts a temporary replay. Exit replay or reload to return to the main campaign. New game asks for confirmation before character creation and replaces the campaign on job selection. Reloading during the hunt starts that night again.

## Play

Open the hosted page in landscape Safari with WebGL enabled. For a full-screen launch on iPhone or iPad, use Safari’s Share menu, choose Add to Home Screen, enable Open as Web App if shown, then launch Hushfall from its icon. Tap The Hunt to start the clock and unlock sound. On a computer, open index.html directly or run `python3 -m http.server 8000` in this directory and open http://localhost:8000 in a browser. There is no build step or CDN.

The game lives in `Birdi/hushfall/`. From the repository root run `python3 -m http.server 8000` and open http://localhost:8000/hushfall/. When the repository root containing this folder is published by Pages, the game lives at https://ewop1118.github.io/Birdi/hushfall/. Keep the trailing slash. Creating the branch does not publish it. Leave the existing Pages source intact and include this folder in the deployed site when ready.

## First Hunger

Choose First Hunger from Chapters or tap Rise after the bite. Eat the sandwich, listen for Nell’s heartbeat and stay out of direct light. Lamplight raises hunger, which affects the next hunt. Tap Crouch and steer with the stick or WASD. Tapping the animal cannot walk you into range. Freeze when ears go up. Approach pigeons from behind, avoid startling the stray near Nell, and wait for the wind to turn before striking the deer. Pounce within 3.5 m with a clear path. Hold Feed (Space or E) until full. Carry the remains to the marked drain and tap Hide. Follow fleeing animals to their new positions. In Yew Park, watch the wind cue even when the deer is grazing. The rat retreats to its drain hole. Reduced blood also limits animal strike and feeding sprays.

The rat, pigeon, stray and deer in Yew Park relieve 24, 14, 8 and 3 hunger. Walk Nell home, stopping together at two lights to press Resist. At her door decide whether to let Nell go, feed without killing her or drain her. Her fate carries into the town and changes starting hunger. The interlude uses save ID 3.5 so existing Chapter IV saves still go straight to The Hunt. first-hunger.js holds the chapter, animal rigs and park.

## Chapter IV

Your shift ended. You need 150 blood before you can go home. Follow the heartbeat and keep the person in view. Their icon shows calm (◇), uneasy (?), searching (⌕) or fleeing (!). Freeze if someone gets nervous. A partial push creeps, a stronger push walks and a full push runs. Tap Crouch outside pounce range to stay low. Swipe on the right to aim. Water splashes, even when creeping.

The first pedestrian is 27 metres from the dark alley. Close to 3.5 metres, or 2.5 metres at a run. Running makes people turn and flee. Wait for Clean strike behind the person, then tap Pounce. Press again and hold Feed. Release when the meter reaches the pale mark for 26 blood and a living witness. Releasing earlier gives less. Past the mark, the display shows your current blood yield and the chance that releasing will still kill your victim. At 80% full you get 34 blood with a 25% chance of death. The risk is rolled once when you let go. Reaching the end kills for 42. Hunger makes the meter faster. Spared pedestrians collapse for 15 seconds, stumble away and leave through a side door. They cannot be targeted again. They can scream once if they see you. Three full feeds and one at the mark give 152. If fewer than two people are left before you reach 150, up to five late walkers arrive one at a time, so sparing everyone can still win.

Tap Drag near a body. Walk where you like and the body trails behind you. A marker shows the nearest hiding place: crates, dumpsters, car trunks, sewers, cellars, skips and trash piles. Tap Hide when you reach one, or Drop to let go. Crates, trunks and trash piles hold one body, dumpsters and cellars two, sewers and skips three. Dragging after a messy attack leaves additional evidence. Blood remains. Reduced blood shrinks the visuals and leaves detection unchanged. An incident adds at most 25 suspicion, including its screams, witnesses and evidence. Stay quiet and hidden to lose suspicion. At 60, the hunter arrives. An amber glow and a double warning sound signal the approaching beam. His flashlight marks the area he can see. Capture takes about four seconds up close and longer at a distance. Let go of Feed to move immediately. Escape his beam before the capture meter fills and hide while he searches your last known location. After collecting 150 blood, follow the arrow around buildings to the marked door. Reaching it ends the night. Each new feed started after reaching 150 awards 10 bonus points per blood. It alerts the hunter to your location and can add up to 20 suspicion within the incident cap. The rank rewards quiet play and mercy. Starvation, sunrise or capture ends the run.

On desktop use WASD, Shift to run, C to creep, mouse drag to look, Space for the main action, E to drag or drop and Escape to pause. Restart is in the pause menu. Portrait or leaving the tab pauses play.

### Hunting styles

Tap Jaguar or Snake (Q) to switch on open ground. Jaguar uses normal walking noise with a short burst on impact or landing. Near a crate or brass ladder, tap Climb (F). Walk along the roof, face the street and drop on a target within six metres. Down (F) returns to the spot you climbed from. The seven fire escapes have new roof decks with amber corner lights.

Snake slips silently along walls and squeezes through smaller gaps. Stand still in shadow for 0.8 seconds until Coiled appears. Strike within four metres before moving. An uncoiled strike is risky and needs 1.65 metres. Slide clear of narrow gaps before switching or dragging. predator.js handles both styles, traversal, and impact timing.

### Evolution

Getting home banks the night’s blood. Open Evolution after a win or from the title to spend it. Each path unlocks in order. Body adds claws (+2 hunger on a grip), two extra metres of reach (+4 when needed), wall holds (+5 via Climb), then wings. Face another roof while perched and choose Wings from Powers (R). Shadow grants a forward dash from darkness, four seconds as bats and a lamp blackout lasting until dawn. Mind reveals hearts through walls for twelve seconds, calms frightened people and removes a nearby witness’s memory. The Powers menu shows hunger costs. Changes to fangs, hands, veins, eyes and wings attach to the saved character during hunts. Progress lives under evolution in the story save.

### Humanity

Returning home records each person spared or killed by name. Evolution → Humanity shows the last six encounters. Kills cost twelve humanity, mercy restores two. Work the next shift with the surviving regulars. Missing customers leave empty seats, locked doors and canceled fares. Trust, your appearance and what they remember affect how they respond to a confession. Covering up costs more hunger as you evolve. An ally can redirect a hunter and lower suspicion once per night. Enemies recognize you. After a death, visit Yew Park for the funeral before hunting again. The existing town posters and searching friends follow the same missing list. Returning shifts use save ID 4.5 and humanity.js.

### City response

The Gazette reports heat after successful hunts. Rumors begin at 20, curfew at 40, police at 60 and UV teams with hounds and silver snares at 80. Avoid running under lamps after curfew. The violet rings around drains slow you briefly. Messy attacks, discoveries, witnesses and exposed bodies raise heat. A clean night lowers it by 16. Defeat cools heat by 6 and starting suspicion caps at 30. Once each night, hide quietly for 12 seconds or approach an ally for 5 heat relief each. Giving Rook a false address removes 8 heat once per night. Rook warns for three seconds before identification adds 6 suspicion. Break sight for 1.5 seconds to lose pursuit. Detective Ada Rook follows incident locations. Avoid her or get close and tap Detective (T) to misdirect, turn or kill her. watch.js stores case history in the watch field.

### The old quay

After each returning shift, examine the brass fare, ribbon and watch in order. Feeding on Oren, Bea or Ivo respectively triggers the corresponding memory automatically when the shift ends. Each memory checkpoints at every stop. Steer manually with the stick or WASD. In 1849 drive nine fares and clues along the quay. Push forward to trot, steer sideways around stopped coaches, and pull back to reverse. Brake by the marker before interacting. The coach turns toward the next stop.

In 1876 sneak past the bell keepers and free Silas. In 1898 steal the tongue while Sabine patrols, then escape to the ferry. Crouch near the side walls to hide from the red beams. Being spotted returns you to the last checkpoint. In the tower, tap the action during a bell strike to mask the sound. The HUD also shows the timing for silent play. echoes.js bakes a gaslit version of the first street and keeps the contemporary streets and traffic out of view.

### The cathedral

After three memories, accept Sabine’s invitation. Follow the bearing into both side chapels. Coil in Snake form in each green ring. Use Pulse at the crypt tomb, then carry the heartbeat back along a shadowed aisle to the choir. Renew Pulse if needed. Sabine hunts noisy movement, borrows familiar voices and sends bats through the dark. Allies distract her. Pulse quiets apparitions of the dead.

In Jaguar form climb the east bell tower and stay by the rope to cut it. Descend and climb the west gallery, or aim Wings across the nave. Drop when Sabine passes below. Claws cut faster, Bound extends drop reach and Wall climb widens ladder access. Slip and Bats help cross the nave. Blackout extends cover, Calm suppresses the swarm and gaze, and Forget sends Sabine back to the choir during pursuit. Each final choice plays a short scene. Killing and joining are always available. Freedom needs at least 50 humanity, one ally and city heat below 75. You can leave and try again after another shift. cathedral.js manages the room and outcomes.

### Empire

All endings unlock Empire in later hunts. Tap Empire (M) near a living regular to turn them for 12 hunger. Recruits stand at successive fronts, one per corner. Visit a corner to change that person’s role. Guards defend against raids, brokers bring money home and lookouts reduce starting suspicion. Use Streets to track a sign. Claim a front on foot for £30. Lit mint signs mark your territory. Collect once per night for £10 plus a benefit. The bar reduces suspicion, the butcher feeds you, the taxi office diverts pursuit and the hotel banks evolution blood. Rival crews raid after 55 seconds. Get to the threatened corner and use Empire to drive them off before time expires. empire.js saves crew, cash and ownership in the existing story slot.

## Source

The labeled settings.js section controls movement, vision, fog, pounce, feeding, suspicion thresholds and night length. world.js builds the city, materials, camera renderer and articulated figures. player.js handles movement and the grab. people.js handles routes and reactions. senses.js determines sight, noise and strike quality. hunger.js handles blood and evidence. suspicion.js runs the hunter. upgrades.js contains level-one heartbeat sense. audio.js synthesizes the street, bar and flat, a slow piano, footsteps for you, passers-by and the hunter, screams and the heartbeat. Bodies are built in person() in world.js from the named shapes above it, and drawn in one batch per shape. In game.js, use show() and hide() for anything updated every frame. game.js coordinates input, clock, HUD and outcomes. Scripts load in the order in index.html.

Three.js r160 (0.160.1) is included as three.min.js with its MIT license in LICENSE. All models, geometry, textures and sounds are generated locally in code. The web manifest and three PNG icons support Home Screen launch. No analytics, downloads or external requests are needed during play.

- index.html contains the game shell and script order. style.css handles hunt controls, phone safe areas and rotation. story.css handles dialogue, objectives and the pouring meter.
- interiors.js builds the bar, apartment and pets. story.js runs the chapter menus, saves, service and pet care.
- town.js holds everyone's name, age, job and worry, their routines, conversations, the dog, and what the town remembers between nights (saveData.town). blood.js draws flying, landing and worn blood.
- city.js furnishes the streets (towers, shops, hideKinds and hideSpots). hides.js draws and opens the lids. life.js runs traffic, the night bus, pedestrians, animals, neon and what passes the windows.
- jobs.js holds the five jobs, first conversations and hunting perks (hasPerk). work.js is the work: openBench() sets up a close-up with items you pick up and drop, and drive() runs the taxi. workWall() in interiors.js draws each workplace.
- haunt.js places the vampire along your actual walk home. Edit plans to change what happens on each night and how far from home it happens.
- The town has three streets. Alleys and their walking nodes are in world.js and people.js, so add nodes for any new narrow passage.
- talk.js holds what the regulars say. Nobody gives away a routine or a secret on a first meeting. Players get small talk and one thing to notice, then earn the rest over later shifts.
- walks.js controls the three walks, sightings, calls and trust. trail.js handles the silent apartment, pursuit, lair and transformation.
- look.js holds every appearance option and builds faces, hair, beards, details and outfits from the shared shapes. The saved look lives in local storage under hushfall.look.1. creator.js and creator.css run the character screen and the wardrobe. To add an option, extend its list in look.js and handle it in the matching build function.
- carry.js handles grabbing, pulling, smears, dropping and hiding bodies.
- manifest.webmanifest defines the standalone launch. hushfall-180.png is the Apple touch icon. hushfall-192.png and hushfall-512.png supply launcher sizes.

## Night streets and wardrobe

A cart on Third Street and a guitarist and arguing neighbors near the flat are in after-hours.js. The guitarist plays a short original phrase on the existing synthesizer. The creator adds a Fulani crown, cuffed coil hawk, varsity jacket and double-breasted pea coat. New choices are appended to preserve existing appearance indices.

## Verification

Run `node regression.cjs` from this folder for game logic checks. This optional development script uses the bundled Three.js with mock DOM, audio and renderer objects. It does not load in the game. It cannot measure layout, touch, WebGL, audio or mobile performance. Verify the landscape safe areas, sound, touch, frame rate and Home Screen launch in Safari on physical iPhones and iPads before release.
