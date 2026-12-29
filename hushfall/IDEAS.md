# Saved ideas

Written after Build 121. Nothing here is built yet. The owner wants takedowns first, then weather and the hunter.

## Next

### Takedown animations (first)

Every bite ends in the same hold from behind today, however it began. Let the attack decide the animation:

- **Clean, from behind:** hand over the mouth, head tilted aside.
- **Snake lunge:** wrap around them and sink down together.
- **Rooftop drop:** they land underneath, and you drink crouched over them.
- **Against a wall:** pinned to the bricks. Easier to hold, louder.
- **From cover:** two hands pull them into the bush or doorway. Hides the feeding.
- **Risky, from the front:** they grab your coat and you both stumble.

Endings: spared people are lowered gently and sat against a wall, the dead go limp and slide down, and anyone who breaks free shoves you off. High humanity is careful, low humanity is rough, using the same moves.

Start with four: snake wrap, rooftop pin, pull into cover, gentle release.

Rules: no added waiting on ordinary feeds, the lunge arrows and the release mark stay readable, and control is never taken away.

**Short cutscenes for rare moments only**, about three to six seconds: the first kill, the first person spared, the first time each takedown is used, feeding on a regular you know, and the last feed that reaches 150. Closer camera, black bars, street sound drops to a heartbeat. A tap skips it, each plays once per story, a setting turns them off, and the clock, witnesses and hunter pause meanwhile. Reduced blood applies.

Where it connects: `strike`, `drink`, `finishFeed` and `breakGrip` in hunger.js; the paired pose (`held`, `clutch`, `lockBite`) in world.js; `leap` in player.js and predator.js already knows how the attack began. heave.js is the pattern for keyframes, hands that reach a target, and its camera.

Watch for: people of different heights, walls behind either body, and the seated or lying body still being draggable.

### 3. Weather that changes the hunt

One kind of weather per night, picked when the night starts and kept in the save. Most nights stay as they are now.

- **Rain:** hides footsteps, leaves wet prints for a while, makes puddles larger, and washes blood away sooner.
- **Thick fog:** shortens how far everyone sees, the player included.
- **Full moon:** fewer dark places, longer shadows, and people on the street notice rooftops more.

Say it in the world first (sound, sky, windows, a line from a regular), not in a message. Rain has to be cheap on a phone: one batch of streaks around the camera, no per-drop objects.

Where it connects: `puddles` and `p.wet` (player.js, senses.js) already make water louder. `S.fog` and `NIGHT.fogDistance` (settings.js) set the look, and senses.js uses `S.fog` for sight. `lightField.exposed` decides what counts as dark. blood.js handles washing. first-hunger.js already changes the mist for one night, so copy how it restores it.

Watch for: the pace to 150 blood must stay possible in every weather, coiling needs darkness, and the scripted story nights should keep their own weather.

### 4. A hunter who learns

The flashlight hunter becomes one named person who remembers how you work between nights.

- Bodies often go in dumpsters: he opens dumpsters.
- You often drop from above: he stops and looks up at ledges.
- You often hide in the same kind of place: he checks that kind first.

Each habit needs a clear sign the first time (a line in the Gazette, a chalk mark on a lid, him looking up), and each can be undone by changing habits for a few nights. He should have a beaten state too, such as being fooled by a false trail.

Where it connects: `deployHunter`, `hunterSight` and `search` in suspicion.js. What he remembers belongs in `saveData.watch`, next to heat and leads, as optional fields so older saves load.

Watch for: Detective Ada Rook (watch.js) is already a named pursuer with her own leads and endings. Decide first whether he works for her or against her, so they do not feel like the same character.

## Later

- **1. People who notice who is missing.** Partly there already: `town().missing`, empty seats after the bite, locked doors and posters. What is left is people asking about a particular person, and friends of theirs changing.
- **2. A reason to go home after the bite.** The pet reacts to what you have become, and feeding and gentle nights win it back.
- **5. Small stories inside the chores.** A letter addressed to you, a face on camera three, a wallet belonging to someone you fed on.
- **6. A night journal.** One page after each night: who you met, who you spared, what the town is whispering.

Before new features, play the current build on a real iPhone or iPad. It has only been tested in Chromium with touch emulation.
