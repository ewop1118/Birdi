# Saved ideas

Written after Build 121. Everything under Next was picked by the owner. Takedowns come first.

Build 122 implements the takedown and rare feeding-scene ideas below. Device/browser visual verification remains outstanding; complete that before moving on to Lure people, then Borrow a voice, Weather, The hunter who learns, Hungry shifts, and finally the second vampire. The original notes are retained for reference.

## Next

### Takedown animations (first)

Every bite ends in the same hold from behind today, however it began. Let the attack decide the animation:

- **Clean, from behind:** a hand over the mouth, their head tilted aside, almost quiet.
- **Snake lunge:** you wrap around them and take them down slowly, still coiled.
- **Rooftop drop:** they hit the ground under you, and you drink crouched over them.
- **Against a wall:** you pin them to the bricks. Easier to hold, louder.
- **From cover:** two hands come out of the bush or doorway and pull them in. Hides the feeding.
- **Risky, from the front:** an ugly struggle. They grab your coat and you both stumble.

Endings: spared people are lowered gently and sat against a wall, the dead go limp and slide down, and anyone who breaks free shoves you off. High humanity is careful, low humanity is rough, using the same moves.

All six are wanted. Suggested order: snake wrap, rooftop pin, pull into cover and the gentle release, then the rest.

Rules: no added waiting on ordinary feeds, the lunge arrows and the release mark stay readable, and control is never taken away.

**Short cutscenes for rare moments only**, about three to six seconds: the first kill, the first person spared, the first time each takedown is used, feeding on a regular you know, and the last feed that reaches 150. Closer camera, black bars, street sound drops to a heartbeat. A tap skips it, each plays once per story, a setting turns them off, and the clock, witnesses and hunter pause meanwhile. Reduced blood applies.

Still to ask the owner: when you feed on someone you know, is there a choice in the middle (let go when they say your name), or does it play out? Suggested: give the choice.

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

### Lure people

Knock on a wall, whistle or drop a coin, and someone wanders over to look. Meant to pair with rooftops and coiling.

- The person stops, turns, then walks to the sound. They look around for a few seconds and leave if nothing happens.
- Each use on the same person works less well, and a frightened person will not come. A hunter or officer in earshot comes too, so it carries a risk.
- Needs one thumb-sized button that never covers Lunge or Jump, and a key on the computer.

Smallest of the new ideas, and useful to every hunt.

### Borrow a voice

Call out as the last person you fed on. Someone who knew them comes running. Builds on luring, so do that first.

- **Stronger than a lure:** they come from farther away, straight to you, with their guard down.
- **The cost:** humanity every time, and more if the person whose voice it is died. The price is shown before you use it.
- **One voice at a time:** it lasts for that night, or until you feed on somebody else.
- **It can go wrong:** if the real person is alive and nearby, or the body has been found, the listener knows something is wrong and runs. Friends talk about it afterwards.
- **How it feels:** your mouth moves, the words are theirs, and the sound is slightly off. Show what is said as a short line, since the game has no recorded speech.

Where it connects: Sabine already borrows familiar voices in the cathedral (cathedral.js), so she could be where you learn it. Humanity costs go through humanity.js, and regulars.js knows who people are.

Watch for: strangers with no friends in the street. Let the nearest person come out of ordinary concern, at a shorter range.

### Hungry shifts

Come to work starving and you hear customers' heartbeats over what they are saying.

- Words in the conversation drop out as the heartbeat rises. The replies you can give stay readable.
- It should tempt, not punish: pay and orders work as normal, and eating before work prevents it.
- Only after the bite. The shift instructions must never be hidden.

### A second vampire

Someone messier than you, and you get blamed for their kills. You could hunt them, teach them or frame them.

- **Hunt:** follow bodies that are not yours, then face them on the rooftops.
- **Teach:** show them how to spare people. They become an ally, or a mistake you made.
- **Frame:** leave their trail where the hunter will find it.

The largest idea, close to a chapter of its own. Build it after the hunter who learns, because he would chase both of you and not be able to tell you apart. Check it against Sabine and the vampires you can already turn (empire.js), so this one has their own reason to be here.

## Later

- **1. People who notice who is missing.** Partly there already: `town().missing`, empty seats after the bite, locked doors and posters. What is left is people asking about a particular person, and friends of theirs changing.
- **2. A reason to go home after the bite.** The pet reacts to what you have become, and feeding and gentle nights win it back.
- **5. Small stories inside the chores.** A letter addressed to you, a face on camera three, a wallet belonging to someone you fed on.
- **6. A night journal.** One page after each night: who you met, who you spared, what the town is whispering.

Before new features, play the current build on a real iPhone or iPad. It has only been tested in Chromium with touch emulation.
