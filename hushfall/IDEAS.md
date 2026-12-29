# Saved ideas

Written after Build 121. Nothing here is built yet. The owner expects to start with the two under Next.

## Next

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
