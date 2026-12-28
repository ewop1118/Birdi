# The voices of Wyrmcrown

Every line is a small MP3 that was made beforehand and is served by GitHub Pages like any picture. The game never asks a voice service for anything while you play.

**These are computer voices, copied from real people who agreed to it.** They were made with [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) by Kyutai (weights CC BY 4.0, through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)) by `tools/act.py`. It hears ten seconds of somebody and then speaks like them. Every person in the story has somebody of their own, and nobody famous was copied. Who is whom is in `tools/refs.json`. Thank you to all of them:

- most of the vale, the court and Dunmarch: volunteers of the [VCTK corpus](https://datashare.ed.ac.uk/handle/10283/3443), University of Edinburgh, Centre for Speech Technology Research, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: cleaned, imitated, and sometimes made older, younger or larger
- Saltreach: the [Unmute Voice Donation Project](https://unmute.sh/voice-donation), CC0
- Ser Aldous, King Aldric and Gammer Hild: Peter Yearsley, Stuart Bell and Caro Davy, readers for [LibriVox](https://librivox.org), CC0, by way of Voice-Zero

All of the clips come from [kyutai/tts-voices](https://huggingface.co/kyutai/tts-voices). Two sets there are for non-commercial use only (Expresso and EARS), and nothing from them is used here. A good actor will always be better. Any line can be replaced by one, one file at a time (below).

## What is here

| | |
|---|---|
| `lines.json` | Every line that can be spoken: `[file name, voice, feeling, words, where it comes from]`. Written by `collect.js`. Do not edit it by hand |
| `index.json` | What has been recorded, and how long it is, in tenths of a second. The game reads this first, and never asks for a file that is not in it |
| `ab/abc123xyz.mp3` | A line. The folder is the first two letters of the name. Mono, 24 kHz, 40-56 kbit/s |
| `tools/collect.js` | Finds every line in the game's own files |
| `tools/act.py` | Records them, listens to each one, and says it again if the words are not the words |
| `tools/refs.json` | Whose voice each person has, and how much older or deeper it is made |
| `tools/record.py` | The first recorder (Kokoro). It still rebuilds the index: `--index` |

The file name is made from the voice and the words (`Cast.key`). If the words change, the name changes, and the old recording can never be played over new words. The feeling is not part of the name.

## Is everything there?

`node voice/tools/check.js` compares every line with every recording and writes `voice/REPORT.md`: valid references, missing audio, unused audio, duplicate identifiers, missing subtitles, broken speaker references, playback errors. It takes a second. `--decode` also plays every file through from beginning to end. It ends with an error if there is anything to repair.

## Adding a line

1. Write it where it belongs: a story page (`js/story.js`, `tale.js`, `crown.js`, `quests.js`), a person (`js/voices.js`), a petition (`js/troubles.js`, `court.js`), a stranger (`js/hearsay.js`), a battle (`js/warcry.js`). On a page, what stands between curly quotes “ ” is spoken, and the rest is only read.
2. `node voice/tools/collect.js`
3. `python voice/tools/act.py POCKET_DIR LISTEN_DIR REFS_DIR --only nan` and then `python voice/tools/record.py x --index` (what the three folders are is written at the top of `act.py`). `act-report.json` remembers what is done: delete an entry to have it said again
4. `node tests/sim.test.js` says so if a line has no voice, no feeling, or is not on the list.

Until step 3 is done the game still works: the words appear for as long as it would take to say them.

If a page gives a line to the wrong person, add the page to `C.AT` in `js/cast.js`.

## Adding somebody who speaks

1. Add the person to `WY.WHO` in `js/lore.js`.
2. Give them a voice in `C.V` in `js/cast.js`:

```js
rook: { v: { am_liam: 0.6, bm_fable: 0.4 }, a: "march", s: 1.05, p: -0.5, how: "Tired. Funny when he is afraid" },
```

`how` is the note for an actor. The voice itself is in `tools/refs.json`: `ref` is the person, `p` the pitch in semitones, `s` the pace. (`v`, `a`, `s` and `p` here are for the first recorder.) Without an entry they get the voice of their trade, age and country.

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
