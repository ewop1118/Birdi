# The voices of Wyrmcrown

Every line is a small MP3 that was made beforehand and is served by GitHub Pages like any picture. The game never asks a voice service for anything while you play.

**These are computer voices.** They were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) by the script in `tools/`. No actor was recorded and nobody's performance was copied. Anger, grief and whispering are done with pace, pitch, loudness and pauses, so a good actor will always be better. Any line can be replaced by one, one file at a time (below).

## What is here

| | |
|---|---|
| `lines.json` | Every line that can be spoken: `[file name, voice, feeling, words, where it comes from]`. Written by `collect.js`. Do not edit it by hand |
| `index.json` | What has been recorded, and how long it is, in tenths of a second. The game reads this first, and never asks for a file that is not in it |
| `ab/abc123xyz.mp3` | A line. The folder is the first two letters of the name. Mono, 24 kHz, 40-56 kbit/s |
| `tools/collect.js` | Finds every line in the game's own files |
| `tools/record.py` | Records the ones that are missing |

The file name is made from the voice and the words (`Cast.key`). If the words change, the name changes, and the old recording can never be played over new words. The feeling is not part of the name.

## Is everything there?

`node voice/tools/check.js` compares every line with every recording and writes `voice/REPORT.md`: valid references, missing audio, unused audio, duplicate identifiers, missing subtitles, broken speaker references, playback errors. It takes a second. `--decode` also plays every file through from beginning to end. It ends with an error if there is anything to repair.

## Adding a line

1. Write it where it belongs: a story page (`js/story.js`, `tale.js`, `crown.js`, `quests.js`), a person (`js/voices.js`), a petition (`js/troubles.js`, `court.js`), a stranger (`js/hearsay.js`), a battle (`js/warcry.js`). On a page, what stands between curly quotes “ ” is spoken, and the rest is only read.
2. `node voice/tools/collect.js`
3. `python voice/tools/record.py MODEL_DIR --jobs 3` (needs `pip install kokoro-onnx`, `ffmpeg`, and the two model files `kokoro-v1.0.onnx` and `voices-v1.0.bin`)
4. `node tests/sim.test.js` says so if a line has no voice, no feeling, or is not on the list.

Until step 3 is done the game still works: the words appear for as long as it would take to say them.

If a page gives a line to the wrong person, add the page to `C.AT` in `js/cast.js`.

## Adding somebody who speaks

1. Add the person to `WY.WHO` in `js/lore.js`.
2. Give them a voice in `C.V` in `js/cast.js`:

```js
rook: { v: { am_liam: 0.6, bm_fable: 0.4 }, a: "march", s: 1.05, p: -0.5, how: "Tired. Funny when he is afraid" },
```

`v` is a mixture of Kokoro voices, `a` an accent (see `C.TONGUE`), `s` the pace, `p` the pitch in semitones, and `how` is the note for an actor. Without an entry they get the voice of their trade, age and country.

3. For promises, threats and apologies, put their id into one of the five tempers in `js/memory.js`.

## Using a real actor

1. In `lines.json`, find the lines with that voice. The fourth entry is what to say, the third is the feeling, and `how` in `js/cast.js` is the person.
2. Record dry (no room, no music), leave less than a tenth of a second of silence at each end, and bring it to about -19 LUFS: `ffmpeg -i take.wav -ac 1 -ar 24000 -af loudnorm=I=-19:TP=-2 -b:a 56k NAME.mp3`
3. Put it over the file with the same name, and run `python voice/tools/record.py MODEL_DIR --index`.

Only use recordings that you have the right to publish.

## How it is played (`js/speech.js`)

- One page at a time, three shouts in a battle, one conversation in a street. Something more important stops something less important: story, somebody you are talking to, your own order, danger, news, noise.
- Files are fetched when somebody is about to speak, the next few lines a little ahead. 36 stay ready in memory, about 900 on the device.
- Music and the world step back while somebody talks, and come forward again.
- Nothing plays before the first touch, because an iPad does not allow it.
