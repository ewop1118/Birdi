# Development log

The working list for this game. Newest work first. Update it at the end of every round.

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
