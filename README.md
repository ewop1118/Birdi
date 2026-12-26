# birdi

birdi is a retro sports-arcade study game with six sports: Football, Basketball, Baseball, Soccer, Lacrosse and Golf. You pick General Knowledge or a school class, get a prompt, name an answer, and your play gains more ground the fewer players would give that answer. It runs as plain HTML, CSS and JavaScript, so you can host it on GitHub Pages with no build step.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer. It's free, and it's only for the local server and the checks; the game itself has no dependencies.

```
npm install        # once: dev tools only (ESLint)
npm start          # http://localhost:8080
```

Opening `index.html` straight from disk won't work, because the questions are loaded with `fetch`. Any static server works too, e.g. `python3 -m http.server 8080`.

| Command | What it does |
|---|---|
| `npm start` | local server for the source files |
| `npm test` | all tests: answer matching, typo autocorrect, scoring, suggestions, the daily seed and midnight-Eastern reset, the data layer, and the question validator |
| `npm run lint` | ESLint |
| `npm run validate` | checks every question file (unique ids, enough answers, every answer has odds, no duplicates) and prints each class's rarity spread |
| `npm run build` | production copy in `dist/` (version-stamped so browsers pick up updates, compact JSON, fails on missing files) |
| `npm run preview` | serves `dist/` |
| `npm run check` | lint + tests + validate + build: run it before you push |

## Deploy

The game is static files, so any free host works.

- **GitHub Pages (current):** Settings → Pages → "Deploy from branch", `main`, `/ (root)`. No build needed; it serves the repo as is. Live at https://ewop1118.github.io/Birdi/.
- **Netlify:** "Add new site" → import the repo. `netlify.toml` already sets `npm run build` and the `dist` folder.
- **Vercel:** "Add New Project" → import the repo. `vercel.json` already sets the build command and the `dist` output.

If the address changes, update the 4 `og:`/`twitter:` URLs near the top of `index.html` so link previews keep working. `tools/make-images.js` regenerates the preview picture and icons in `assets/` (needs Playwright; dev only).

## Lucky City (bonus game)

`lucky-city/` holds a separate, self-contained casino & life simulator played only with fictional currency (no real money of any kind). It is served at https://ewop1118.github.io/Birdi/lucky-city/ and has its own saves, so it doesn't touch birdi's. See [lucky-city/README.md](lucky-city/README.md).

`kingdom/` holds **Sovereign**, a 3D medieval kingdom sandbox (three.js, ES modules, no build step): rule a realm, build cities, raise armies, fight battles in person, besiege castles, sail invasion fleets and deal with rival AI kingdoms. It is served at https://ewop1118.github.io/Birdi/kingdom/ and keeps its own saves. See [kingdom/README.md](kingdom/README.md).

`gladiator/` holds **Gladiator: Rise of the Arena**, a Roman career game drawn on canvas: start as a slave in Capua, fight in real time, buy your freedom, then run schools, politics and games across the empire. It is served at https://ewop1118.github.io/Birdi/gladiator/ and keeps its own saves. See [gladiator/README.md](gladiator/README.md).

`wyrmcrown/` holds **Wyrmcrown**, a medieval story game in the look of Gladiator: begin as a farmhand, a hired sword or a king's bastard, fight duels, command sieges, hear the people at your door, raise a dragon and face the ones that other kingdoms own. It is served at https://ewop1118.github.io/Birdi/wyrmcrown/, keeps its own saves, and loads Gladiator's drawing and fighting files, so the two folders must stay side by side. See [wyrmcrown/README.md](wyrmcrown/README.md).

`primal/` holds **PRIMAL: Before Civilization**, a 3D prehistoric survival simulator (three.js, ES modules, no build step), made for iPad and touch: live as a human whose people argue, decide and outlive them, or as one of ten dinosaurs or five Ice Age mammals. It is served at https://ewop1118.github.io/Birdi/primal/ and keeps its own saves. See [primal/README.md](primal/README.md).

## Project structure

```
index.html              every screen (pages are shown and hidden by the router)
404.html                "Out of bounds!" page for unknown URLs
site.webmanifest        name and icons for Add to Home Screen
assets/                 favicon, app icons, social preview image
styles/
  base.css              16-bit look: panels, buttons, LED scoreboard, game screen, animations
  landing.css           landing page, playbook picker, class trading cards
  pages.css             top nav, back bars, Settings, Stats, How to Play, tutorial, 404, text sizes
  themes.css            page colours for each theme (CSS variables)
js/
  utils/   dom.js (tiny $ helpers) · store.js (safe localStorage) · time.js (Eastern dates, midnight countdown)
  data/    db.js (THE data layer: everything saved goes through B.db) · leaderboard.js (daily leaderboard) · questions.js (loading, suggestions,
           daily and practice decks) · themes.js · skins.js (the 15 skin tones)
  core/    config.js (every tunable number) · match.js (answer checking + typo autocorrect) · odds.js (scoring)
           seed.js (date-seeded daily shuffle) · game.js (the 6 sports' rules) · field.js · badges.js (trophies, stats)
           career.js (career XP, levels and titles) · missions.js (three seeded daily missions)
  components/ audio.js (chiptune sounds) · stage.js (pixel field canvas) · hero.js (landing-page stadium)
  pages/   app.js (router, screens, setup, game input, results, profile, stats, settings, tutorial)
data/
  subjects.json         General Knowledge plus every category and class
  questions/<class>.json  one question bank per class
  answer-stats.json     real answer counts blended into the odds
tests/                  npm test (plain Node, no test framework)
tools/                  serve, build, validate-questions, estimate-odds, simulate-odds, merge-stats, make-images
```

Scripts are plain `<script>` tags (no bundler) that share one global, `window.B`. The load order is at the bottom of `index.html`. When you change JS or CSS for GitHub Pages, bump the `?v=` number there (the build does this for you on other hosts).

### Pages (hash router)

`#/` home · `#/daily[/sport]` · `#/practice[/sport]` · `#/subjects` · `#/leaderboard[/subject]` · `#/team` · `#/profile` · `#/stats` · `#/trophies` · `#/settings` · `#/how` · `#/results` · `#/vs/<code>` (a friend's challenge link) · `#/admin` (answer log). Anything else shows the 404 screen. Browser Back works everywhere.

### Saved data

Everything goes through `B.db` in `js/data/db.js` (localStorage keys start with `birdi:v1:`). Career XP is `xp` (backfilled once from lifetime stats for older saves) and daily missions are `missions` (`{ date, done }`).

### Career, missions and challenges

- **Career XP** (`js/core/career.js`): answers earn 10/20/40/80 XP by tier (2 for a miss), plus win, daily, personal-best, mission and streak bonuses. Levels need 150, 200, 250… XP, with titles from Rookie to GOAT. Levels 3, 6 and 10 unlock the Spin, Knee slide and Fireworks celebrations.
- **Daily missions** (`js/core/missions.js`): three goals a day, seeded by the Eastern date so everyone shares them. To add one, add `{ id, text, xp, test(game, ctx) }` to `POOL`.
- **Friend challenges**: a daily's share text ends with a `#/vs/<code>` link (base64url JSON of the real result). Opening it shows a challenge card on home, and the results screen compares the two scores. To add accounts or a server later, keep that interface and swap what's behind it; nothing else touches storage.

### Daily puzzle

Each class has one daily per sport, the same for everyone. "Today" is the date in New York, and the new daily unlocks at **midnight Eastern** (`js/utils/time.js`). The order comes from `B.seed.dailyOrder(ids, date, class, sport)`, a seeded shuffle of the question ids. Practice never repeats a question until you've seen the whole class.

### Version

The version shows in the footer of every page and at the bottom of Settings (`v1.2.0 · build 20261213`: the release, then the `?v=` stamp of the files the browser actually loaded, handy for checking an update is live). To release, bump `version` in `js/core/config.js` and `package.json`, plus the `?v=` numbers in `index.html` (the build does those for you).

### Daily leaderboard (`#/leaderboard`)

One list for everyone: every daily game finished today, ranked by **total points** (each answer is worth 0–100 by how rare it is), then the faster time, then more Rare+ answers. Only Daily games count, because everyone gets the same prompts. It resets at midnight Eastern with the daily. The results screen shows your place ("3rd of 41 today"). If you connected Supabase before 1.7.4, add the new column once in the SQL Editor: `alter table public.daily_scores add column points int not null default 0 check (points between 0 and 10000);`

Out of the box it only shows dailies finished **on this device**, because GitHub Pages can't store anything. To make it a real leaderboard across every player, connect a free Supabase database (about 5 minutes, no credit card):

1. Make a free account at [supabase.com](https://supabase.com) and create a project (any name; pick the region nearest your players).
2. Open **SQL Editor** → **New query**, paste this and press **Run**:

   ```sql
   create table public.daily_scores (
     date    date    not null,
     set_id  text    not null check (char_length(set_id) between 1 and 40),
     sport   text    not null check (sport in ('football','basketball','baseball','soccer','golf','lacrosse')),
     player  text    not null check (char_length(player) between 8 and 40),
     name    text    not null check (char_length(name) between 1 and 16),
     rank    int     not null check (rank between -100 and 200),
     points  int     not null default 0 check (points between 0 and 10000),
     score   text    not null check (char_length(score) <= 8),
     unit    text    not null check (char_length(unit) <= 8),
     time    int     not null check (time between 0 and 36000),
     rare    int     not null check (rare between 0 and 50),
     win     boolean not null default false,
     created_at timestamptz not null default now(),
     primary key (date, set_id, sport, player)
   );
   alter table public.daily_scores enable row level security;
   grant select, insert on public.daily_scores to anon;
   -- anyone can read the board; anyone can add a score for today (Eastern), nobody can change or delete one
   create policy "read scores" on public.daily_scores for select to anon using (true);
   create policy "add today's score" on public.daily_scores for insert to anon
     with check (date between (now() at time zone 'America/New_York')::date - 1
                          and (now() at time zone 'America/New_York')::date + 1);
   ```
   For **Player stats** (owner only: how many people played, with charts), also run this once. Replace `YOUR-OWNER-CODE` with your owner code **in Supabase only**; never put it in this repo:
   ```sql
   create table public.games (
     date    date    not null,
     player  text    not null check (char_length(player) between 8 and 40),
     set_id  text    not null check (char_length(set_id) between 1 and 40),
     sport   text    not null check (char_length(sport) <= 12),
     mode    text    not null check (mode in ('daily','practice')),
     points  int     not null default 0 check (points between 0 and 10000),
     created_at timestamptz not null default now()
   );
   alter table public.games enable row level security;
   grant insert on public.games to anon;   -- players can add a row but never read the table
   create policy "add today's game" on public.games for insert to anon
     with check (date between (now() at time zone 'America/New_York')::date - 1
                          and (now() at time zone 'America/New_York')::date + 1);
   -- the only way to read it: this function, which checks the owner code
   create function public.games_since(since date, pass text)
     returns setof public.games language sql stable security definer set search_path = public
     as $$ select * from public.games where pass = 'YOUR-OWNER-CODE' and date >= since order by date limit 20000 $$;
   revoke all on function public.games_since(date, text) from public;
   grant execute on function public.games_since(date, text) to anon;
   ```
   Each finished game adds one anonymous row (date, random device id, subject, sport, mode, points). The Player stats page is hidden from players: open `#/players` and enter the owner code once on your own device (Settings then shows a Player stats button there). The site stores only a SHA-256 of the code; the database checks the code itself. Until Supabase is connected, the page shows only the games played on the device you're using.
3. Go to **Project Settings → API Keys**. Copy the **Project URL** and the **publishable** key (older projects call it the `anon` `public` key). This key is meant to be public; the rules above are what protect the table.
4. Paste both into the top of `js/data/leaderboard.js`:
   ```js
   const SUPABASE_URL = "https://abcdefgh.supabase.co";
   const SUPABASE_KEY = "sb_publishable_…";
   ```
5. Commit and push. The leaderboard now says "Live", and new daily scores appear for everyone.

Good to know:
- **Privacy:** the Player stats table gets only a random device id, the date, subject, sport, mode and points. The leaderboard gets only the team name (cleaned and checked against a word list), scores, times, the number of Rare+ answers and a random device id are sent: never the city, the answers or anything personal. Players can opt out in Settings ("Show my team on the online daily leaderboard").
- **Cheating:** scores come from the player's browser, so a determined person could post a fake one. Fine for friends and classes; for anything with prizes you'd want a server that replays the game. To remove a bad row, open **Table Editor → daily_scores** in Supabase and delete it.
- **Free tier:** a free project pauses after a week with no visits (open the dashboard to wake it), and the page loads up to 2,000 scores per day.

### birdi Plus (premium hooks, no payments)

`B.db.premium.has(feature)` gates two extras: the **Neon Night** theme and **any jersey color**. Core play is never gated. There is no payment code; Settings has a "Preview Plus on this device" switch for testing. To sell Plus later, set the flag from your payment provider's callback inside `db.js`.

**Right now Plus is off:** `FREE_FOR_ALL = true` in `js/data/db.js` unlocks both extras for every player and hides the Plus card in Settings. Set it to `false` to bring the Plus gate back.

## Subjects and classes

`data/subjects.json` lists General Knowledge and every category with its classes:

```json
{
  "general": { "id": "general", "name": "General Knowledge", "blurb": "...", "file": "data/questions/general.json" },
  "categories": [
    { "id": "science", "name": "Science", "icon": "🔬", "classes": [
      { "id": "biology", "name": "Biology" }
    ] }
  ]
}
```

- To add a class, add `{ "id": "...", "name": "..." }` to a category and create `data/questions/<id>.json`. (`file` is optional; it defaults to that path.)
- To add a category, add a new object to `categories`.
- Each class gets its own daily (one per sport, the same for everyone, new at midnight Eastern) and its own practice deck. Practice never repeats a question in a class until every question there has been seen.

## Add a question

Add an object to the `questions` array of a class file, e.g. `data/questions/biology.json`:

```json
{
  "id": "biology:planet-or-dwarf-planet",
  "prompt": "Name a planet or dwarf planet.",
  "topic": "Astronomy",
  "answers": [
    { "main": "Mars", "p": 0.3 },
    { "main": "Neptune", "p": 0.06 },
    { "main": "Haumea", "aliases": ["haumea dwarf planet"], "p": 0.004 }
  ],
  "decoys": ["Pluto's moon"]
}
```

- `id` must be unique and should never change once a question is live (saved answer counts and "seen" lists use it). Use `<class>:<short-slug>`.
- `topic` is the unit shown on the prompt card.
- `main` is the answer as shown. `aliases` are other accepted spellings (nicknames, abbreviations, other names).
- `p` is the estimated share of players who'd give this answer: about 0.30 for the most common, 0.01 for obscure, 0.001 or less for real deep cuts. Don't want to guess numbers? Write `"tier": "broad"`, `"medium"` or `"niche"` instead of `p`, then run `node tools/estimate-odds.js`. It fills in `p` for you.
- Aim for 15 or more answers per prompt, from common to rare.
- `"people": true` on a question makes a last name alone count (e.g. "Lincoln"). Prompts that mention presidents, scientists, authors and so on get this automatically. `"people": false` turns it off.
- `decoys` (optional, per question or for the whole file) are believable wrong answers. After 3 letters, up to 3 spelling suggestions appear, drawn from the question's answers and decoys plus other questions on the same `topic`, sorted only by how closely they match. So a suggestion never gives away whether it's right or how rare it is. More decoys make the suggestions harder to read into.
- Adding or changing questions changes the daily shuffle for that class from that day on.
- Run `npm run validate` (or `npm test`) after editing: it catches duplicate ids, missing odds, repeated answers and decoys that would be accepted as right.
- The existing `p` values were estimated from the old broad/medium/niche tiers and each answer's place in its list, so treat them as a first guess. Real counts (below) correct them over time.

## Answer checking

`js/core/match.js` decides whether a typed answer counts. It ignores capitals, accents, punctuation, extra spaces and a leading "the/a/an", and it accepts:

- plurals and singulars (cells/cell, mitochondria/mitochondrion, teeth/tooth);
- typos: none for 1–3 letters, one for 4–7 letters, two for 8 or more (a typo is an added, missing, wrong or swapped letter). A typo is not accepted when the typing is just as close to another known term from the subject, such as Iran for Iraq or Austria for Australia, or when two answers are equally close. Numbers must match exactly;
- shared short forms, listed in `GROUPS` in `js/core/match.js`: USA/US/United States/America, UK/Britain, FDR, JFK, MLK, WWII, H2O/water, CO2, DNA and more. Add a group there to apply it to every question;
- names without middle initials or Jr. (Franklin Roosevelt), and a last name alone on people prompts when no other answer shares it ("Lincoln" works; "Roosevelt" doesn't if both Roosevelts are answers);
- numbers as digits or words (twenty-one = 21, fifth = 5th, World War II = World War 2).

Run the tests after changing it: `npm test`.

**Wrong-answer log.** Every wrong answer is saved on the device with its question id, the typed text and the date. Open **Settings → Answer log**, or go to the site with `#admin` at the end of the address, to see the list, download it as CSV, or clear it. Use it to find right answers that were marked wrong, and add them as `aliases`.

## Scoring

Each accepted answer is scored from its odds, with every number set in `js/core/config.js`:

- `p = (timesGiven + estimate × 20) / (totalPlays + 20)`: the estimate from the question file, blended with real counts from `data/answer-stats.json` (20 is `blendWeight`).
- `points = round(100 × min(1, log10(1/p) / 2.5))` (2.5 is `pointsDivisor`).
- Tiers: **Common** above 0.10, **Solid** up to 0.10, **Rare** up to 0.03, **Legendary** up to 0.005. Legendary also needs at least 50 real plays of the question (`legendaryMinPlays`); until then such answers score as Rare.
- Football yards and golf distance scale with points. Basketball, baseball and soccer use the tier (Common 1 pt / single / short pass, up to Rare and Legendary 3 pts / home run / goal). Only Legendary gets the big LEGENDARY SHOT! celebration.
- `node tools/simulate-odds.js` plays 10,000 fake players through every question and prints how often each tier comes up (now: Common ≈67%, Solid ≈24%, Rare ≈8%, Legendary ≈1.6% once enough plays exist).

**Real counts.** GitHub Pages has no server, so answer counts are kept on each device. To use them, export them from **Settings → Answer log → Export answer counts**, then run `node tools/merge-stats.js birdi-answer-counts-*.json`. That adds them to `data/answer-stats.json`; commit that file. Merge each export only once.

## Add a badge

Add an entry to the `BADGES` array at the top of `js/core/badges.js`:

```js
{ id: "sci10", name: "Lab Partner", desc: "Give 10 valid Science answers.",
  tier: "silver", test: (s) => (s.areas.Science?.valid || 0) >= 10 },
```

- `test(stats, game, ctx)` runs after every finished game. Return `true` to unlock the badge.
- `stats` holds lifetime totals: `games`, `wins`, `tds`, `ans` (answers by tier: `broad` = Common, `medium` = Solid, `niche` = Rare, `legend` = Legendary, `inc` = miss), `sports`, `areas` (by category name, or General Knowledge), `subj` (by class). See `record()` in the same file, and add a counter there if you need a new one.
- `game` is the game that just finished: its `sport`, `plays`, `result` and `s` (sport state).
- `ctx` holds streaks (`longest`), `dailyToday` and `themeId`.
- `tier` is one of `bronze`, `silver` or `gold`.

## Add a theme

1. **`js/data/themes.js`:** add an entry to `THEMES`. Copy `retro` and change:
   - `name`;
   - `pal`: the canvas colours;
   - `ambient`: `"clouds"`, `"snow"` or `"night"`;
   - `side`: the sideline sprites;
   - `tdSound`;
   - `decor` and `title`: sprites beside the landing-page title, and an optional title style.
2. **`styles/themes.css`:** add a `body[data-skin="yourid"] { ... }` block with the same variables as the others.
3. The theme then appears in Settings. Add `plus: true` to make it a birdi Plus theme.

Built in: **Retro** (default), **Snow Bowl**, **Fright Night** (Halloween), and **Neon Night** (a Plus theme, free for everyone while Plus is off). **Auto (seasonal)** picks Fright Night from Oct 15 to 31, Snow Bowl in December and Retro otherwise; change the dates in `autoTheme()`.

## Skin tones

Edit the `B.SKIN_TONES` list in `js/data/skins.js`. Each entry has a `hex` colour, a `name` (read out by screen readers) and a `kind` (`real` or `fun`). Players save the hex value, so you can reorder the list safely.

## Performance notes

birdi is built to run smoothly on a school Chromebook:

- **One small canvas.** It is 320×144, scaled up with pixelated rendering.
- **Pre-rendered art.** Backgrounds are drawn once per scene. Sprites and text are drawn once and cached.
- **Low idle frame rate.** The animation loop drops to about 12 fps when nothing is moving and pauses when the tab is hidden.
- **Light CSS.** There are no blur or backdrop filters.
- **Reduced motion.** The "Reduce motion" setting, or your system's reduced-motion preference, turns off shake, particles and long tweens.
