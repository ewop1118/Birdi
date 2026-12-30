# Hushfall

Playable chapters I–III lead through First Hunger to repeatable six-minute hunts in Chapter IV. Start New story or use Chapters to test a section. Tap a name or objective to walk there, or move manually and press the action button. Tap Pour and stop inside the marked zone. Choose and name a pet, then fill its bowl and pet it. Over three nights decide who to trust. Follow the drops to the lair. Walk back injured, deal with the wound and make it through the following day before the change. Story progress saves locally in this browser. Chapters starts a temporary replay. Exit replay or reload to return to the main campaign. New game asks for confirmation before character creation and replaces the campaign on job selection. Continue restores your last stable position and facing during a hunt. The clock, blood and street activity still restart as before.

## Borrow a voice · isolated prototype on Build 131

The current build still needs a physical iPhone or iPad playthrough. Keep this patch on a separate local origin with disposable saves while reviewing it. No release or repository change is approved.

Once you know Lure and Calm, equip **Borrow a voice** under **Pause → Quick powers**. Finish a feed that gives blood. Back on the street, tap **Voice** or press its number (1–3). Read the speaker, listener and humanity cost. Press again within four seconds to call. A changed listener needs a fresh confirmation. The offer expires for free. Calls cost 2 humanity for a survivor or 5 for the dead, even if exposed. Recovery takes 20 seconds.

A friend within 24 m runs to you with their guard down. Without a friend, the nearest calm passer-by within 10 m responds. The listener follows your movements for up to 12 seconds. Running, visible violence and evidence can break the spell. A living double within 8 m of either of you, or discovery of the body, can cause panic and gossip. Using the voice leaves a ledger entry. Only the latest rumour carries into the next shift. Feeding on someone else replaces the voice once you gain blood. Restarting a hunt, including on reload, clears it along with the other street effects.

## Play

Open the hosted page in landscape Safari with WebGL enabled. For a full-screen launch on iPhone or iPad, use Safari’s Share menu, choose Add to Home Screen, enable Open as Web App if shown, then launch Hushfall from its icon. Tap The Hunt to start the clock and unlock sound. On a computer, open index.html directly or run `python3 -m http.server 8000` in this directory and open http://localhost:8000 in a browser. There is no build step or CDN.

The game lives in `Birdi/hushfall/`. From the repository root run `python3 -m http.server 8000` and open http://localhost:8000/hushfall/. When the repository root containing this folder is published by Pages, the game lives at https://ewop1118.github.io/Birdi/hushfall/. Keep the trailing slash. Creating the branch does not publish it. Leave the existing Pages source intact and include this folder in the deployed site when ready.

## Build 131 · The way home

At **150 blood**, the map draws a walking route home if you have no other destination. You still steer. Clear it once to keep hunting without the line. A route you picked takes priority.

Mark a **Third Whistle** clue or parcel and the campaign remembers it, including when you transfer the save. The line returns when you can pursue that lead on foot. Finishing the delivery, reaching a wait for the next shift, clearing the route or marking another place ends tracking. Ordinary shop and district pins stay temporary.

The map waits until you finish a feed, pounce, lock or wall climb. Switching apps with the map open closes it and pauses the game. **Sound** and **Reduced blood** now stay on this device across launches, alongside the stick and detail settings. Importing a campaign leaves these four settings alone.

## Build 130 · Walking routes and mobile controls

Tap the minimap or press **N**. Choose a row marked **↗** and follow the mint line. The distance counts the turns along the walking route. Take another street and the map redraws the path. You still steer, and the route does not account for witnesses or patrols. **Clear route** removes it. Ordinary place markers clear at the start of a new hunt.

- Choose the envelope to follow The Third Whistle. The pin moves to the next clue or delivery address when the story advances. In a hunt, you can also pick **Mark route** from a clue. Open the map when you arrive and select **Inspect**.
- On PC, while the map is open, press **R** for the current clue, **H** for home or **X** to clear the route. Use **J** to read the case.
- In the main or pause menu, switch **Hunt stick · Run** to **Hunt stick · Walk** to prevent accidental sprints at full thumb reach. A shorter push still creeps. The switch leaves keyboard sprint, wall climbing and feeding controls alone.
- **Detail · Auto** lowers the render resolution during sustained slowdowns and restores it gradually after smooth play. **Detail · Light** holds the lower resolution and uses fewer rain effects. Both switches stay on this device, separate from the campaign.

## Build 129 · Rain cover

During outdoor hunts, watch for **Rain cover** above the controls. When a shower gets heavy, ordinary footsteps on dry paving travel 45% less far. Use the downpour to close in behind a walker. Light and sight still matter. Running, dragging, impacts and splashing through pools stay loud. A nearby walker who already heard you will still investigate.

Look for broken streaks of light on puddles. A noisy step sends ripples across the water. Hush and Snake suppress those ripples along with your footfalls. The existing controls and save format stay the same.

**Last Ferry** plays around the Ropewalk and Kiln Yard during hunts. Listen for the change in its second half after you burn the page or sell the ledger in The Third Whistle. The sound switch also controls the rain, drops and crackling coal. All sounds are generated locally.

## Build 128 · In motion

Open **Body** or **Clothes** in the character creator or wardrobe. Tap or click **Walk** in the upper left. The same button cycles through **Run**, **Stalk** and **Stop**. Drag the figure to see each movement from the side or behind. Try **After the bite** to see the lower stance and the split coat. Changing tabs stops the preview. It costs nothing and leaves the character in place.

Walkers and the player now move their feet according to distance travelled. Shoulders turn against the stride, knees flex and shoes pivot at the ankle. Long hems lift with the knees. In a hunt, footsteps follow the moment each foot lands. Hush and Snake still silence them.

## Build 127 · Hush and Lure

After the 1861 lessons, choose **Pause → Quick powers** and put either technique on a button. Tap it or press the corresponding number (1–3). Your existing loadout stays in place. Both work on the streets. Practise them under **Evolution → Movement**.

- **Hush** comes from Snake. For 7 seconds you can run through puddles without a footfall. Light, witnesses, hounds and close contact still give you away. Attacking, climbing, carrying a body, becoming bats or going inside ends it. Costs 4 hunger, or 3 after practice.
- **Lure** combines Pulse and Snake. Face a calm walker 3–12 metres away across a clear stretch of pavement. Look for “Lure” beside their name or symbol. Cast, then slip aside. The walker investigates the glimmer where you stood. They can still see you, hear you and panic. You can call again after 16 seconds. Costs 5 hunger, or 4 after practice.

The buttons count down active Hush, Pulse and Bats effects and Lure’s recovery time. A failed cast costs nothing.

## Build 126 · The Third Whistle

On an evening before work or outside during a Chapter IV hunt, open the corner map and tap **Third whistle**. Follow the turquoise envelope to the Ropewalk. On ordinary evenings **Walk there** takes you to each clue. During hunts, steer there yourself and choose **Inspect** on the map. On PC press N for the map, J for the story and 1–4 for the numbered choices. Close with N or Escape.

The signal box shows the call in writing, so the bells can be solved with sound off. You can change your mind until the page burns or the book changes hands. Check the Ropewalk on a later day or hunt for Ada’s answer. Afterward, pick up a paid round from the signal box or the print works. There are five addresses, and you can finish one delivery per day or hunt. The story is optional and travels with the campaign save.

## Build 125 · The south works

Follow Market Street south and slip past either side of the road tunnel to find the Ropewalk. Cross behind the rope drums to Kiln Yard, then come out beside the Third Street tunnel. The works are open from the beginning. The map names both yards. The kiln blocks the view across the yard, but anyone crossing in front of its fire is easy to see. During a hunt, look for two new crates and watch the shift doors for people heading home.

## Build 123 · Offline play

1. After deployment, open the game in Safari while online. To bring an existing campaign over, tap **Offline & saves → Export save** and save the JSON in Files.
2. Choose **Share → Add to Home Screen**. Open the Home Screen icon online, in landscape. Wait for **Ready to play offline** in that copy of the game. A Safari tab and an installed app can have separate storage.
3. Use **Import save** in the app, choose the JSON and confirm. **Restore previous save** recovers the last replaced campaign. Updates never clear saved games. Keep an exported copy outside the app in case the device clears site storage or you remove the app.
4. If a download stops, reconnect, free storage if needed and select **Check files**. New releases download separately. Select **Update & reopen** to switch immediately. There is no automatic refresh during play. A waiting worker can activate normally once all game windows close.

The scoped worker verifies every file after writing it to Cache Storage. Three.js, the fonts, icons, styles, scripts and manifest are local. The game builds its 3D assets, textures and sound in code. HTTPS or localhost is required for installation. A direct file launch only supports ordinary play. After changing shipped files, refresh the checked-in inventory with `node offline-test.cjs --stamp`. No bundling, server or compilation is needed to run the game. Run `node offline-test.cjs` to check the deployed asset list and simulate a cold start and save transfer without network. Run `node regression.cjs` for game scenarios. Neither harness replaces testing a real iOS Home Screen launch.

## Home and the change

Lock up and check the window each night. Use the **My flat** marker for the desk journal, phone, mirror, closet, sink, fridge, TV and furnishings. Later, **Visit flat** on the pay slip offers a stop at home before hunting. Use the fridge to move banked blood into storage. The new wounded walk has no deadline. Tap Home for the next stretch or steer by hand. The walk and the following day stay in chapter III until the last choice. Earlier vampire saves remain in their existing chapters.

## The first six days

The story starts on a Tuesday, not with a bite. Each day has a flat to wake up in, an evening on the streets, a shift, a walk home and a bed. The rent is £70 and Mrs. Okafor collects on Saturday. Shifts pay £58 to £66 plus tips, and mistakes at the bench cost you tips. Ten customers come and go on their own days, remember what you said and carry their stories on. Things go wrong a little at a time until Sunday night. Restart day in the pause menu begins the current day again.

Six shops open off the pavement: the Pet shop, The Late Shop, Second Skin, Crown & Coil, Quill’s Pawn & Loan and Vesper & Daughters. Walk in, browse a rail, try things on, then buy or put them back. What you buy stays in the wardrobe for good, including after the bite. Everything the creator offered before is still free.

The Pet shop is on Friday Street, two doors from home, under a lit sign with a paw at each end. Hettie sells Cat food and Dog food at £5 a sack. Each fills the bowl of that animal only, and she warns you before taking money for the wrong one. Tinned pilchards from an older save still feed either. While the bowl at home is empty and there is nothing to put in it, the shop stays marked wherever you are.

The corner map follows you. Tap it, or press N, for the whole quay. It is drawn from the walls you walk into, marks shops once you have passed their windows (the Pet shop is marked from the start), and only shows people you can see. B opens your bag.

## Working a shift

Before and after the bite, each shift has one or two chores. Tap the named marker to walk over, or use the stick and press Start. The close-up opens straight away with one instruction at the top: what to touch and where it goes. A gold frame marks the thing to pick up, a green frame marks where it belongs, and anything you do not need is dimmed. Use one finger to tap, hold or drag.

The first time you meet a chore, a pointing hand shows the movement until you have done that step, and it comes back whenever you pause for four seconds. Tap **?** to see the current step again. If you make a mistake, the instruction says what went wrong. Once you know a chore, the ones that ask for judgement (crates, letters, the cabinet, the cameras, the noise) let you decide for yourself first. Skip asks once before it leaves the chore for the next shift.

The shift list shows what is done, what is next, which way it is and how far. While you serve someone it turns into the steps of their order.

- **Butcher** — scrub blood and water off the tiles and rinse the mop in the bucket. Stock the cabinet by cut, with the older cut of each kind at the front first. Follow the stone at a steady speed to sharpen the blade. Check five crates against the list and reject green spots. Scrape frost up and down and drag each joint back to its hook.
- **Bartender** — scrub glasses in the suds, rinse and rack them. Shut the valve, disconnect the hose, swap kegs, reconnect, reopen and bleed the line. Pick up coasters and rub the rings away in circles.
- **Taxi driver** — separate litter from lost property and lift the cushions. Fit the nozzle and release Fill in the gold band. Hold each highlighted nut, pull the flat onto the mat, fit the spare and tighten in sequence.
- **Mail carrier** — sort letters by street, ink and press the stamp on parcel labels, and ease the latch right while the dog rests. Release when it stirs and tap the bolt at the end.
- **Night guard** — spot movement and log the feed’s time, isolate the supply and replace a fuse before restoring circuits in order, or follow the sound reading and hold the torch on its source.

Street jobs keep chores at the office before or after the route. The bar and butcher can also have chores between customers. The same set cannot occur on consecutive shifts. The butcher has up to one prepacked order per chore. Choose Hand over to serve it and talk as usual. Sharpening gives 65% more margin for error on the next two cutting orders that shift.

A clean chore adds £3 at clock-out. Mistakes reduce that by £1 apiece, down to a £1 deduction. The first time you do a chore there is no clock, and neither mistakes nor skipping can cost you anything. After that you have 75 seconds, counted from the first thing you do right. Running out, or skipping, costs the same £1. Most chores take 10 to 30 seconds. Pause stops the clock. Customer tips stay separate. Continuing a save keeps finished chores, pay and customers. An interrupted chore restarts with the same arrangement.

## First Hunger

Four nights, one animal at a time, with a day at home between them. Lamplight stings and raises hunger, which carries into the next hunt.

- First night of hunting: a rat in the lane by the crossing. Direct chapter replays and earlier saves retain the old opening at the door.
- Monday: ask Nell, Oren or the chemist what is wrong with you. Then tap Listen and keep still until you hear wings.
- Tuesday: Bea knows a story about the Common. Climb the Yew Park gate, read the prints and the bark, and stalk the deer. Move while its head is down, freeze when it looks up, and stay out of the wind. The leaves show which way it blows.
- Wednesday: Nell. Walk her home and decide.

Tap Crouch, steer with the stick or WASD and Pounce within 3.5 m. Hold Feed (Space or E). Hide what is left. A startled animal runs, tires and settles somewhere else, so the hunt cannot be lost. Nell’s fate carries into the town. The interlude keeps save ID 3.5, and older saves join the night they had reached.

## Chapter IV

Your shift ended. You need 150 blood before you can go home. Follow the heartbeat and keep the person in view. Their icon shows calm (◇), uneasy (?), searching (⌕) or fleeing (!). Freeze if someone gets nervous. A partial push creeps, a stronger push walks and a full push runs. Tap Crouch outside pounce range to stay low. Swipe on the right to aim. Water splashes, even when creeping.

Every hunt, retries included, starts in a different shadowed spot away from your last five. People are dealt out across town each time and keep to their own streets. Leaving partway through and coming back returns you to where you were. Use Heartbeat to find a first target. Close to 3.5 metres, or 2.5 metres at a run. Running makes people turn and flee. Wait for Clean strike behind the person, then tap Pounce. Hold Feed as you land. The arrow shows where the victim is about to lunge. Push the left stick the other way or use A/D before they move. A counter speeds the next swallow and recovers half a grip. A miss costs one grip and makes noise. At zero they break free. A clean strike starts with three grip and only one or two lunges. A risky strike starts with two grip and the fight continues until you let go or finish. The more you drink, the slower they react.

Release at the pale mark for 26 blood and a living witness. Releasing earlier gives less. Past the mark, the display shows your current blood yield and the chance that releasing will still kill your victim. At 80% full you get 34 blood with a 25% chance of death. The risk is rolled once when you let go. Reaching the end kills for 42. Hunger makes the meter faster. Spared pedestrians collapse for 15 seconds, stumble away and leave through a side door. They cannot be targeted again. They can scream once if they see you. Three full feeds and one at the mark give 152. Walkers head to real doors. A warning appears at least six seconds before entry and a window lights up. New arrivals keep a merciful route to 150 open.

Crouch to lower the camera and hear the footsteps and breathing of the person ahead. Stop when you see “Uneasy” to avoid drawing attention. Slip into a bush, doorway or dark corner, or crouch beside the middle of a parked car to slide under it. Watch for Hidden, Noticed or Seen above the edge of the screen. Someone who watched you hide or comes very close can still spot you. Pounce straight out of cover.

### Takedowns and feeding scenes (Build 122)

Your six attack animations depend on how you land. A clean rear strike covers the mouth; Snake winds around the victim; a rooftop drop takes them to the ground with a crouched pin; a risky strike close to masonry pins them against it (half an extra grip, with additional noise inside the existing incident cap); a clean strike out of a bush, door or dark corner pulls them back toward the cover when the path is open; and other risky strikes turn into a front-on fight, with the victim trying to grab your coat. The game chooses a collision-checked alternative pose in cramped areas. Regular feeding, the grip counter, the spare mark and the blood yield are unchanged. You can release Feed at any time during play.

People you spare slump into a seated position against reachable masonry, or sit on the pavement when no wall is close. Corpses go limp and can immediately be dragged or hidden as before. A person who escapes pushes away and flees. Humanity affects the speed and gentleness of the choreography rather than adding a new penalty.

Rare close-ups last 3.3 seconds, or up to 5.5 seconds for a familiar-person choice. The six first takedowns, first kill, first mercy, first familiar person and the feed that first reaches 150 each get one scene per campaign. Events occurring on the same release share one scene. The night clock, hunger, witnesses and hunter stop during the shot; the heartbeat replaces the street ambience. Tap Skip or the picture (Space, Enter or Escape on a computer). When a familiar person recognizes you, choose Let go (E on a computer) for an immediate partial, safe release, or Keep feeding. If you lifted your thumb during that choice, hold Feed again to continue. Choosing nothing returns you to the hold without an automatic kill. The menu and Pause menu have a persistent Feed scenes on/off preference. Switching it off leaves all six gameplay animations in place. Existing saves gain optional scene flags only when a shot is seen. Reduced blood is respected.

### Walls and windows

From your first Chapter IV hunt, approach tall masonry in your upright form and tap Climb (F). Move up, down or sideways with the stick or WASD. Release the stick to cling. Push up onto a fire escape or over a roof edge. Tap Climb down (F) to come down. From a ledge, a roof edge or a stack of crates you can also wait. Keep still, turn to choose somebody below, and Jump down on them when the ring closes. The dotted arc shows the fall and the mark shows where you land. A drop that would hit a wall is refused. Watchers usually look along the street, but light, noise and an active chase can give you away.

Climbing consumes stamina. Moving drains it faster than staying still. At 20% you get a warning. At zero you slide down loudly. Rest on the ground or feed to recover. Evolution → Climbing offers Endurance for 55 blood and Quiet hands for 65. The 1898 memory increases speed and endurance. Earlier owners keep mastery, and previous Wall climb practice counts as Quiet hands.

### Houses

Try any residential door in an open district with Enter (E). Shops stay closed. Following someone improves the chance of finding an unlocked door. The first lock result lasts the night, and picked doors stay open. There is no entry deadline. On a marked window, climb to the sill and tap Window (E). This quiet route costs 16% of a full stamina bar.

For a locked door, slide the needle into gold with a finger or A/D. Hold Turn or Space until the pin clicks. Release and repeat for each of the two to four pins. Cancel or E backs away. Mistakes stir residents and can bring a watcher. The clock continues.

Inside, use normal movement, camera, powers and feeding controls. Listen for movement and avoid the pale board across the sitting room. Crouch behind the settee or in a dark corner. Tap the lamp control (E) nearby. A scream can bring a watcher to the door. Leave by the front door or a marked window with E or the matching button. There is no indoor timer. Residents, lamps, locks and bodies are remembered during the hunt. Bodies can be discovered after you leave. Reloading uses the last outdoor checkpoint.

Tap Drag near a body. Walk where you like and the body trails behind you. A marker shows the nearest hiding place: crates, dumpsters, car trunks, sewers, cellars, skips and trash piles. Tap Hide when you reach one, or Drop to let go. Crates, trunks and trash piles hold one body, dumpsters and cellars two, sewers and skips three. At a dumpster you lift the lid, heave the body over the edge and shut it in. It takes about five seconds, so check the street first. Dragging after a messy attack leaves additional evidence. Blood remains. Reduced blood shrinks the visuals and leaves detection unchanged. An incident adds at most 25 suspicion, including its screams, witnesses and evidence. Stay quiet and hidden to lose suspicion. At 60, the hunter arrives. An amber glow and a double warning sound signal the approaching beam. His flashlight marks the area he can see. Capture takes about four seconds up close and longer at a distance. Let go of Feed to move immediately. Escape his beam before the capture meter fills and hide while he searches your last known location. After collecting 150 blood, follow the arrow around buildings to the marked door. Reaching it ends the night. Each new feed started after reaching 150 awards 10 bonus points per blood. It alerts the hunter to your location and can add up to 20 suspicion within the incident cap. The rank rewards quiet play and mercy. Starvation, sunrise or capture ends the run.

On desktop use WASD, Shift to run, C to creep, mouse drag to look, Space for the main action, E to drag or drop and Escape to pause. Restart is in the pause menu. Portrait or leaving the tab pauses play.

### Learning the powers

The hunts begin with Pounce and basic wall climbing. Every other ability is learned by watching one of Sabine’s people use it in a memory, and once in each memory you do it yourself. The main route takes about 50 nights including the six prologue evenings and four hunger nights. Investigate objects after work, earn a descendant’s trust or taste their blood to reach the next memory. Miss a lead and a second clue follows. Each later memory breaks between lessons. Try your new ability in a hunt or rehearse it before returning. Vigils, missed clues and postponed lessons can extend the route. You can leave one in your coat for another night.

| Memory | Whose night | What it teaches |
|---|---|---|
| 1849 | Josiah Pike, driver | Nothing yet |
| 1861 | Tom Ashby, lamplighter | Pulse, Snake |
| 1876 | Ada Marlow, seamstress | Jaguar, Claws |
| 1888 | Mateo Reyes, stagehand | Slip, Bound, Bats |
| 1893 | Sister Okoye, night nurse | Calm, Forget |
| 1898 | Emil Lind, clockmaker | Blackout, Wall climb mastery, Wings |

Snake (Q) slips silently along walls and through smaller gaps. Stand still in shadow and it coils: a ring closes around you, and a mark settles on whoever you would hit. When the ring is full, tap Lunge to strike up to four metres. Turning the camera does not break the coil. Moving does. An uncoiled strike is risky and needs 1.65 metres. Jaguar climbs crates and brass ladders (Climb, F). Walk along the roof, face the street and drop on a target within six metres. Down (F) returns to the spot you climbed from.

Claws give one extra grip, or one and a half after practice (+2 hunger on a grip). Bound adds two metres of reach (+4 when needed). Wall climbing never costs hunger. Choose Quick powers from Evolution at home or while paused. Learned powers fill unused slots. Tap a button or press 1, 2 or 3. A plus sign shows hunger cost. Voice shows its humanity cost and asks for a second press. Tap a dim button for the reason it is unavailable. The cathedral supplies Pulse for the tomb and prioritizes learned Wings on roofs.

Before practice, Pulse costs 3, Slip and Calm cost 4, Blackout costs 5, Wings costs 6, Forget costs 8 and Bats costs 10. Slip dashes out of darkness, Bats is four seconds nobody can see, Blackout puts a lamp out until dawn, Pulse shows hearts through walls for twelve seconds, Calm settles a frightened person, Forget removes a witness’s memory, and Wings glide to another roof while perched.

Getting home banks the night’s blood. In Evolution, blood pays for practising what you have already learned, which makes it cheaper or better. It never buys a new power. Older saves keep the powers they had bought, and can still see the five new memories.

In 1876 and 1898 the bell is guarded. Stay out of the red lantern light, stand behind crates to duck, and move while the bell hums, because the keepers all turn to look at it. Being caught only walks you back to the last place you reached.

witness.js holds the five scenes as lists of steps, predator.js both hunting styles, and evolution.js what is known and practised.

### Humanity

Returning home records each person spared or killed by name. Evolution → Humanity shows the last six encounters. Kills cost twelve humanity, mercy restores two. Work the next shift with the surviving regulars. A recent death leaves a vacancy for a shift. Walk-ins can become regulars, with their own orders, faces, trust and routines. Even if every original customer is gone, someone still comes in. These same people can turn up in hunts. Trust, your appearance and what they remember affect how they respond to a confession. Covering up costs more hunger as you evolve. An ally can redirect a hunter and lower suspicion once per night. Enemies recognize you. After a death, visit Yew Park for the funeral before hunting again. The existing town posters and searching friends follow the same missing list. Returning shifts use save ID 4.5 and humanity.js.

### City response

The Gazette reports heat after successful hunts. Rumors begin at 20, curfew at 40, police at 60 and UV teams with hounds and silver snares at 80. Each also waits for you to have played enough of the six memories, however high the heat: curfew needs two, police three and UV teams four. One watcher patrols until your second memory, then one more joins with each memory up to five. Police heat adds one, still five at most. The first starts at the post farthest from you. firstMemory and officerCount at the top of watch.js set these. At 60 suspicion a separate hunter comes in from out of sight, at least 22 metres away, and rests 30 seconds after giving up. Avoid running under lamps after curfew. The violet rings around drains slow you briefly. Messy attacks, discoveries, witnesses and exposed bodies raise heat. A clean night lowers it by 16. Defeat cools heat by 6 and starting suspicion caps at 30. Once each night, hide quietly for 12 seconds or approach an ally for 5 heat relief each. Giving Rook a false address removes 8 heat once per night. Rook warns for three seconds before identification adds 6 suspicion. Break sight for 1.5 seconds to lose pursuit. Detective Ada Rook follows incident locations. Avoid her or get close and tap Detective (T) to misdirect, turn or kill her. watch.js stores case history in the watch field.

### The old quay

The woman in grey left a brass fare on the bar. After a returning shift it is warm. Close your hand on it to spend a night in 1849 as Josiah Pike, a carriage driver who is offered a job. Steer the carriage left and right, push forward to hurry and pull back to slow. Traffic only makes the horse shy. She stops by herself at the toll, the infirmary, the watch house and the hotel, and the drive is saved at each door. The later memories each arrive with something new in the lining of the coat. Feeding on the descendant of whoever is in the next one marks it. echoes.js bakes a gaslit version of the first street, keeps the contemporary streets out of view and holds the 1849 ride.

### The cathedral

After all six memories, accept Sabine’s invitation. Follow the bearing into both side chapels. Coil in Snake form in each green ring. Use Pulse at the crypt tomb, then carry the heartbeat back along a shadowed aisle to the choir. Renew Pulse if needed. Sabine hunts noisy movement, borrows familiar voices and sends bats through the dark. Allies distract her. Pulse quiets apparitions of the dead.

In Jaguar form climb the east bell tower and stay by the rope to cut it. Descend and climb the west gallery, or aim Wings across the nave. Drop when Sabine passes below. Claws cut faster, Bound extends drop reach and Wall climb widens ladder access. Slip and Bats help cross the nave. Blackout extends cover, Calm suppresses the swarm and gaze, and Forget sends Sabine back to the choir during pursuit. Each final choice plays a short scene. Killing and joining are always available. Freedom needs at least 50 humanity, one ally and city heat below 75. You can leave and try again after another shift. cathedral.js manages the room and outcomes.

### Empire

All endings unlock Empire in later hunts. Tap Empire (M) near a living regular to turn them for 12 hunger. Recruits stand at successive fronts, one per corner. Visit a corner to change that person’s role. Guards defend against raids, brokers bring money home and lookouts reduce starting suspicion. Use Streets to track a sign. Claim a front on foot for £30. Lit mint signs mark your territory. Collect once per night for £10 plus a benefit. The bar reduces suspicion, the butcher feeds you, the taxi office diverts pursuit and the hotel banks evolution blood. Rival crews raid after 55 seconds. Get to the threatened corner and use Empire to drive them off before time expires. empire.js saves crew, cash and ownership in the existing story slot.

## Source

At the top of settings.js, NIGHT.darkness controls the night tint (.14 by default, lower for brighter streets), NIGHT.fogDistance sets mist distance in metres, and NIGHT.starts names the places a hunt can begin near. The S section controls movement, vision, base fog, pounce, feeding, suspicion thresholds and night length. world.js builds the city, materials, camera renderer and articulated figures. player.js handles movement and the grab. people.js handles routes and reactions. senses.js determines sight, noise and strike quality. hunger.js handles blood and evidence. takedowns.js chooses the paired choreography, finish poses and rare scene clock. suspicion.js runs the hunter. upgrades.js contains level-one heartbeat sense. audio.js synthesizes the street, bar and flat, a slow piano, footsteps for you, passers-by and the hunter, screams and the heartbeat. Bodies are built in person() in world.js from the named shapes above it, and drawn in one batch per shape. In game.js, use show() and hide() for anything updated every frame. game.js coordinates input, clock, HUD and outcomes. Scripts load in the order in index.html.

Three.js r160 (0.160.1) is included as three.min.js with its MIT license in LICENSE. All models, geometry, textures and sounds are generated locally in code. The web manifest and three PNG icons support Home Screen launch. No analytics, downloads or external requests are needed during play.

- days.js runs the six days: mornings, events in the street, the rent, the woman under the lamp and the end of each shift. customers.js holds who comes in on which day, their orders, conversations and notes (story.notes).
- money.js holds the purse, wages and what you own. shops.js holds the stock, interiors, keepers and trying on.
- crowd.js gives everyone in the story chapters a quarter, a place to be and a pace. Edit places, hours and quarters to change where people go.
- light.js traces every lamp and window against walls[] once. The shaders and lightAt() read the same map, so visible shadow is cover.
- map.js draws the corner map and the full map from walls[], lamps and storefronts.
- first-hunger.js holds the four nights and the animals. common.js bakes the wood, its moonlight and its wind.
- index.html contains the game shell and script order. style.css handles hunt controls, phone safe areas and rotation. story.css handles dialogue, objectives and the pouring meter.
- interiors.js builds the bar, apartment and pets. story.js runs the chapter menus, saves, service and pet care.
- town.js holds everyone's name, age, job and worry, their routines, conversations, the dog, and what the town remembers between nights (saveData.town). blood.js draws flying, landing and worn blood.
- city.js furnishes the streets (towers, shops, hideKinds and hideSpots). hides.js draws and opens the lids. life.js runs traffic, the night bus, pedestrians, animals, neon and what passes the windows.
- coach.js turns a bench’s guide() into the instruction, frames, pointing hand, progress and Done card, and draws the shift list. Every chore and order must describe its current step there. The regression suite plays all of them by following guide() alone.
- chores.js schedules each shift, keeps the rota and learned chores in the story save, and uses the work.js bench and items. money.js settles the adjustment at clock-out.
- jobs.js holds the five jobs, first conversations and hunting perks (hasPerk). work.js is the work: openBench() sets up a close-up with items you pick up and drop, and drive() runs the taxi. workWall() in interiors.js draws each workplace.
- haunt.js places the vampire along your actual walk home. Edit plans to change what happens on each night and how far from home it happens.
- east-quay.js adds the harbour, Net Row, the night market and the canal beyond Third Street. They open in that order as the campaign advances. Shaded parts of the map are still closed. The two archways on Third Street connect to the new streets.
- long-night.js schedules discoveries and the next part of a memory. regulars.js assigns the shift and shift-talk.js remembers replies. journeys.js handles the walk to a door and refuge.js runs the timed interior.
- periods.js draws each historical street, first-use.js handles new abilities and nave.js stages the cathedral arrival. Move to skip the entrance.
- talk.js holds what the regulars say. Nobody gives away a routine or a secret on a first meeting. Players get small talk and one thing to notice, then earn the rest over later shifts.
- walks.js controls the three walks, sightings, calls and trust. trail.js handles the silent apartment, pursuit, lair and transformation.
- look.js holds every appearance option and builds faces, hair, beards, details and outfits from the shared shapes. The saved look lives in local storage under hushfall.look.1. creator.js and creator.css run the character screen and the wardrobe. To add an option, extend its list in look.js and handle it in the matching build function.
- carry.js handles grabbing, pulling, smears, dropping and hiding bodies.
- manifest.webmanifest defines the standalone launch. hushfall-180.png is the Apple touch icon. hushfall-192.png and hushfall-512.png supply launcher sizes.

## Night streets and wardrobe

quay-weather.js uses the hunt clock for showers, two reusable instanced meshes for rain, embers and water, and fewer drops at lower rendering detail. The rain cover rule in senses.js and its stance indicator use the same condition. audio.js mixes Last Ferry, rain and the kiln through the existing master gain.

A cart on Third Street and a guitarist and arguing neighbors near the flat are in after-hours.js. The guitarist plays a short original phrase on the existing synthesizer. The creator adds a Fulani crown, cuffed coil hawk, varsity jacket and double-breasted pea coat. New choices are appended to preserve existing appearance indices.

refuge.js keeps a record per address and builds only the active home. The indoor scene borrows the existing character batches, controls and feeding logic. predator.js handles stamina and wall movement. The basic unlock lives in evolution.basicClimb separately from Body levels.

## Verification

Run `node regression.cjs` from this folder (add a scenario name to run one) for game logic checks. This optional development script uses the bundled Three.js with mock DOM, audio and renderer objects. It does not load in the game. It cannot measure layout, touch, WebGL, audio or mobile performance. Verify the landscape safe areas, sound, touch, frame rate and Home Screen launch in Safari on physical iPhones and iPads before release.
