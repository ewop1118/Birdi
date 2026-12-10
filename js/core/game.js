/* Birdi · core/game.js
   Game rules only (no drawing). Each sport turns an accepted answer (its tier and points, from
   js/odds.js), or a miss, into progress.
   Every play in a game uses a NEW prompt; a prompt never repeats within one game.

   Sport interface:
     init() → state
     play(state, tier|null, points) → { gain, val, msg, sfx, banner, bad, ctx }
       tier: broad (Common) · medium (Solid) · niche (Rare) · legend (Legendary)
     done(state) → bool
     result(state, plays) → { title, sub, score, unit, win, rank, stats:[[label, value]] }
     board(state) → [[label, value, wide?]] for the scoreboard
     chart: "field" (football drive chart) or "bars" */
window.B = window.B || {};
{
  const ord = (n) => ["1st", "2nd", "3rd", "4th"][n - 1] || "4th";
  const TIER = B.odds.LABEL;
  const CFG = B.CONFIG;
  // Points for a tier when no points are given (the simulated field of other players)
  const PTS = { broad: 22, medium: 48, niche: 72, legend: 96 };
  // Legendary plays like Rare in sports without distance (the celebration is what's bigger)
  const eff = (t) => (t === "legend" ? "niche" : t);
  const fbYards = (pts) => Math.max(CFG.football.min, Math.round(pts * CFG.football.perPoint + CFG.football.offset));
  const gfYards = (pts) => Math.round(CFG.golf.base + pts * CFG.golf.perPoint);

  // A seeded 0–1 roll for one play, so the same answers give the same result (daily games stay fair).
  const roll = (s, k) => B.seed.rng(B.seed.hash(`${s.seed || "birdi"}|${s.n}|${k}`))();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Soccer and lacrosse share a pass-up-the-field model. x = where the ball is, from 0 (your goal
     line) to 100 (theirs). Every right answer is a pass that gains ground by its points; a very
     common answer is a back pass (loses ground) or gets picked off. Inside shooting range the
     next answer is the shot, and its points set the chance to beat the goalie. */
  function attack(s, t, pts, C) {
    const from = s.x;
    s.n++;
    if (s.x >= C.range) {
      s.shots++;
      if (!t) { s.lost++; s.x = C.reset; return { kind: "block", from, gain: "BLK", val: 0, bad: true, msg: C.say.block }; }
      const chance = t === "legend" ? 1 : clamp(C.c0 + pts * C.c1, 0.1, 0.95);
      if (roll(s, "shot") < chance) {
        s.goals++; s.x = C.kickoff;
        return { kind: "goal", goal: true, from, gain: "GOAL", val: 100 - from, msg: `${C.say.goal[t]} GOAL! ${C.say.after}`, banner: null };
      }
      s.saves++; s.x = C.reset;
      return { kind: "save", from, gain: "SAVE", val: 0, msg: `${C.say.save} A rarer answer beats the goalie more often.` };
    }
    if (!t || (t === "broad" && pts < C.intMax)) {
      s.lost++; s.x = C.reset;
      return { kind: "int", from, gain: t ? "INT" : "LOST", val: 0, bad: true, msg: t ? C.say.weak : C.say.lost };
    }
    if (t === "broad" && pts < C.backMax) {
      s.x = Math.max(C.min, s.x - C.back);
      return { kind: "back", from, gain: `-${from - s.x}`, val: 0, msg: C.say.back };
    }
    s.x = Math.min(C.max, s.x + Math.round(pts * C.perPt + C.base));
    s.passes++; s.longest = Math.max(s.longest, s.x - from);
    const inRange = s.x >= C.range;
    return { kind: "pass", from, gain: `+${s.x - from}`, val: s.x - from, msg: `${C.say.pass[t]}${inRange ? ` ${C.say.range}` : ""}`, banner: inRange ? C.say.rangeBanner : null };
  }
  const SOC_C = {
    range: 65, kickoff: 40, reset: 35, min: 25, max: 88, perPt: 0.42, base: 4, intMax: 8, backMax: 15, back: 6, c0: 0.32, c1: 0.0072,
    say: {
      pass: { broad: "Short pass.", medium: "Pass into space.", niche: "Through ball!", legend: "Defense-splitting through ball!" },
      goal: { broad: "Scuffed shot...", medium: "Low drive...", niche: "Curler to the top corner...", legend: "Unstoppable strike..." },
      after: "They kick off and you win it back.", save: "Saved by the goalie.", block: "Blocked! They clear it.",
      weak: "Too obvious: that pass gets intercepted.", lost: "Lost the ball. You win it back in your half.",
      back: "Safe pass back. You lose a little ground.", range: "Attacking third: next answer is a shot!", rangeBanner: "ATTACKING THIRD",
    },
  };
  const LAX_C = {
    range: 72, kickoff: 50, reset: 40, min: 30, max: 90, perPt: 0.4, base: 4, intMax: 8, backMax: 15, back: 6, c0: 0.35, c1: 0.0075,
    say: {
      pass: { broad: "Short feed.", medium: "Clean pass up the field.", niche: "Long cross-field feed!", legend: "Full-field outlet pass!" },
      goal: { broad: "Bounce shot...", medium: "Overhand rip...", niche: "Behind-the-back finish...", legend: "Top-shelf laser..." },
      after: "Faceoff at midfield.", save: "Stopped by the goalie.", block: "Checked! They clear it.",
      weak: "Too obvious: that pass gets picked off.", lost: "Ground ball lost. You clear it from your end.",
      back: "Pass back to the midfield. You lose a little ground.", range: "In shooting range: next answer is a shot!", rangeBanner: "SHOOTING RANGE",
    },
  };
  const socZone = (x) => (x >= 65 ? "ATT THIRD" : x >= 33 ? "MIDFIELD" : "OWN THIRD");
  const laxZone = (x) => (x >= 72 ? "SHOOTING" : x >= 60 ? "ATTACK" : x >= 40 ? "MIDFIELD" : "DEFENSE");
  const BK_SPOT = ["BACKCOURT", "HALF COURT", "WING", "ELBOW", "PAINT"];

  const SPORTS = {
    football: {
      name: "Football", icon: "football", chart: "field", emoji: "🏈",
      rule: "Rarer answers gain more yards: Common about 5, Solid 15, Rare 25, Legendary 35+. Four downs to gain 10.",
      rules: [
        "You start on your own 20 with 4 downs. Gain 10+ yards for a fresh set of downs.",
        "Every answer is worth 0–100 points by how few players give it, and yards follow points: Common about 5, Solid 15, Rare 25, Legendary 35+.",
        "A miss is an incomplete pass and costs a down.",
        "Touchdown = 7. Stall inside the opponent's 40 and you kick a field goal for 3.",
      ],
      init: () => ({ yl: 20, down: 1, fd: 30, gained: 0, series: 20 }),
      play(s, t, pts = PTS[t]) {
        const ctx = `${ord(s.down)} & ${s.fd >= 100 ? "G" : s.fd - s.yl}`;
        let out;
        if (t) {
          const from = s.yl;
          s.yl = Math.min(100, s.yl + fbYards(pts));
          const g = s.yl - from;
          s.gained += g;
          if (s.yl >= 100) { s.done = "td"; out = { gain: `+${g}`, val: g, msg: "Touchdown!" }; }
          else if (s.yl >= s.fd) { s.down = 1; s.series = s.yl; s.fd = Math.min(100, s.yl + 10); s.firstDown = true; out = { gain: `+${g}`, val: g, msg: "First down!", banner: "FIRST DOWN" }; }
          else { s.down++; out = { gain: `+${g}`, val: g, msg: "" }; }
        } else { s.down++; out = { gain: "Inc", val: 0, msg: "Incomplete pass.", bad: true }; }
        if (!s.done && s.down > 4) s.done = s.yl >= 60 ? "fg" : "downs";
        else if (!s.done && out.banner !== "FIRST DOWN") {
          out.msg += ` ${ord(s.down)} & ${s.fd >= 100 ? "goal" : s.fd - s.yl}.`;
          if (s.down === 4) out.banner = "4TH DOWN";
        }
        return { ...out, ctx };
      },
      done: (s) => !!s.done,
      result(s, plays) {
        const stats = [["Plays", plays.length], ["Yards", s.gained], ["Yds/play", (s.gained / Math.max(1, plays.length)).toFixed(1)], ["Rare+", plays.filter((p) => p.tier === "niche" || p.tier === "legend").length]];
        if (s.done === "td") return { stats, unit: "PTS", title: "Touchdown!", sub: "Drive complete. Six plus the extra point.", score: 7, rank: 7, win: true };
        if (s.done === "fg") return { stats, unit: "PTS", title: "Field goal", sub: `Stalled on 4th down. The kick is good from ${100 - s.yl + 17} yards.`, score: 3, rank: 3, win: false };
        return { stats, unit: "PTS", title: "Turnover on downs", sub: "Four downs without a first down.", score: 0, rank: 0, win: false };
      },
      board: (s) => [
        ["Down", s.done ? "--" : ord(s.down).toUpperCase()],
        ["To go", s.done ? "--" : s.fd >= 100 ? "GOAL" : s.fd - s.yl],
        ["Ball on", s.yl >= 100 ? "END ZONE" : s.yl < 50 ? `OWN ${s.yl}` : s.yl === 50 ? "50" : `OPP ${100 - s.yl}`, true],
      ],
    },

    basketball: {
      name: "Basketball", icon: "basketball", chart: "bars", emoji: "🏀",
      rule: "Answers move the ball to the hoop, then the next one is the shot: Rare = three or and-one, Solid = jumper, Common might miss. First to 10.",
      rules: [
        "Each possession starts at half court. Answers are passes and dribbles: Common moves the ball one spot, Solid two, Rare or Legendary three (wing, elbow, paint).",
        "Once you're at the wing or closer, your next answer is the shot. Rare or Legendary = a three-pointer from the arc or a dunk plus the foul shot (3). Solid = a mid-range jumper (2). Common = a contested shot that can miss or get blocked.",
        "A wrong answer is a steal or a block. Steals, blocks and missed shots are empty possessions: four and the game is over.",
        "Reach 10 points to win.",
      ],
      SPOT: BK_SPOT,
      init: () => ({ pts: 0, to: 0, shots: 0, made: 0, threes: 0, spot: 1, n: 0, last: "start" }),
      play(s, t, pts = PTS[t]) {
        const ctx = `${s.pts}-${s.to}`;
        const from = s.spot;
        s.n++;
        let out;
        if (s.spot < 2) {
          if (!t) { s.to++; s.spot = 1; s.last = "steal"; out = { kind: "steal", gain: "STL", val: 0, bad: true, msg: `Stolen! Empty possession ${s.to} of 4.` }; }
          else {
            s.spot = Math.min(4, s.spot + { broad: 1, medium: 2, niche: 3, legend: 3 }[t]);
            s.last = "move";
            const how = { broad: "Swing pass", medium: "Drive", niche: "Crossover", legend: "Behind-the-back" }[t];
            out = { kind: "move", gain: this.SPOT[s.spot].split(" ")[0], val: s.spot - from, msg: `${how} to the ${this.SPOT[s.spot].toLowerCase()}. Next answer is the shot.`, banner: "SHOOTING RANGE" };
          }
        } else {
          s.shots++;
          if (!t) { s.to++; s.last = "block"; out = { kind: "block", gain: "BLK", val: 0, bad: true, msg: `Blocked! Empty possession ${s.to} of 4.` }; }
          else {
            let v, name, kind;
            if (t === "niche" || t === "legend") {
              v = 3; kind = s.spot === 2 ? "three" : "dunk";
              name = s.spot === 2 ? (t === "legend" ? "Deep three" : "Three-pointer") : t === "legend" ? "Slam dunk and one" : "Layup and one";
              if (s.spot === 2) s.threes++;
            } else if (t === "medium") { v = 2; kind = "jumper"; name = "Mid-range jumper"; }
            else {
              const chance = Math.min(0.85, 0.35 + pts * 0.01 + (s.spot - 2) * 0.1);
              if (roll(s, "shot") < chance) { v = 2; kind = "floater"; name = s.spot === 4 ? "Putback" : "Floater"; }
              else {
                const blk = roll(s, "blk") < 0.4;
                s.to++; s.last = "miss";
                out = { kind: blk ? "block" : "miss", gain: blk ? "BLK" : "MISS", val: 0, bad: true, msg: `${blk ? "Contested and blocked" : "Rims out"}. A rarer answer gets a cleaner look. Empty possession ${s.to} of 4.` };
              }
            }
            if (!out) {
              s.pts += v; s.made++; s.last = kind;
              out = { kind, gain: `+${v}`, val: v, msg: `${name}! ${s.pts >= 10 ? "Game!" : `${10 - s.pts} to win.`}` };
              if (s.pts >= 10) s.done = "win";
            }
          }
          s.spot = 1;
        }
        if (!s.done && s.to >= 4) s.done = "lose";
        else if (!s.done && out.bad && s.to === 3) out.banner = "LAST CHANCE";
        if (s.n >= 40 && !s.done) s.done = "lose";
        return { ...out, from, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const stats = [["Answers", s.n], ["Points", s.pts], ["Shots made", `${s.made}/${s.shots}`], ["Threes", s.threes]];
        return s.done === "win"
          ? { title: "Game! You hit 10", sub: `Won with ${s.made} baskets in ${s.n} answers.`, score: s.pts, rank: 100 - s.n, unit: "PTS", win: true, stats }
          : { title: "Four empty trips", sub: `You finished with ${s.pts} of 10.`, score: s.pts, rank: s.pts, unit: "PTS", win: false, stats };
      },
      board: (s) => [["Points", `${s.pts}/10`], ["Empty", `${s.to}/4`], ["Ball", s.done ? "--" : BK_SPOT[s.spot], true]],
    },

    baseball: {
      name: "Baseball", icon: "baseball", chart: "bars", emoji: "⚾",
      rule: "Common single · Solid double · Rare home run. Three outs ends the inning. Score 3+ runs.",
      rules: ["Every valid answer is a hit: Common = single, Solid = double, Rare or Legendary = home run. Runners advance as far as the batter.", "A miss is an out. Three outs ends your inning.", "Score 3 or more runs for a big inning. 10 runs ends it early (mercy rule)."],
      init: () => ({ runs: 0, outs: 0, bases: [0, 0, 0], ab: 0, hits: 0, hr: 0 }),
      play(s, t0) {
        const ctx = `${s.outs} out`;
        const t = eff(t0);
        s.ab++;
        if (t) {
          const n = { broad: 1, medium: 2, niche: 4 }[t];
          let scored = 0;
          const nb = [0, 0, 0];
          for (let i = 2; i >= 0; i--) if (s.bases[i]) { const d = i + n; if (d >= 3) scored++; else nb[d] = 1; }
          if (n >= 4) scored++; else nb[n - 1] = 1;
          s.bases = nb; s.runs += scored; s.hits++;
          if (n === 4) s.hr++;
          if (s.runs >= 10) s.done = "mercy";
          const name = { broad: "Single", medium: "Double", niche: "Home run" }[t];
          return { gain: { broad: "1B", medium: "2B", niche: "HR" }[t], val: n, scored, msg: `${name}!${scored ? ` ${scored} run${scored > 1 ? "s" : ""} in.` : ""}`, banner: n === 4 ? (scored === 4 ? "GRAND SLAM" : null) : null, ctx };
        }
        s.outs++;
        if (s.outs >= 3) s.done = "outs";
        return { gain: "OUT", val: 0, msg: `Out ${s.outs}.`, bad: true, banner: s.outs === 2 ? "TWO OUTS" : null, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const stats = [["At bats", s.ab], ["Hits", s.hits], ["Runs", s.runs], ["Homers", s.hr]];
        const win = s.runs >= 3;
        const title = s.done === "mercy" ? "Mercy rule!" : s.runs >= 3 ? "Big inning!" : s.runs > 0 ? "On the board" : "Three up, three down";
        return { title, sub: `${s.runs} run${s.runs === 1 ? "" : "s"} on ${s.hits} hit${s.hits === 1 ? "" : "s"}.`, score: s.runs, rank: s.runs, unit: s.runs === 1 ? "RUN" : "RUNS", win, stats };
      },
      board: (s) => [["Runs", s.runs], ["Outs", `${s.outs}/3`], ["On base", s.bases.some(Boolean) ? ["1B", "2B", "3B"].filter((_, i) => s.bases[i]).join(" ") : "EMPTY", true]],
    },

    soccer: {
      name: "Soccer", icon: "soccer", chart: "bars", emoji: "⚽",
      rule: "Answers are passes: rarer ones go farther up the field. In the attacking third your next answer is a shot. 12 plays, score 2+.",
      rules: [
        "Your team of six moves the ball up a full field. Every answer is a pass: Common goes about 13 yards, Solid 24, Rare 34, Legendary 44+. Very common answers get passed back or intercepted.",
        "Reach the attacking third and your next answer is a shot. The more points it's worth, the better the chance to beat the goalie (Legendary always scores).",
        "A miss loses the ball, and you win it back in your own half.",
        "12 plays make a 90-minute match. Score 2 or more goals to win.",
      ],
      init: () => ({ goals: 0, x: 40, n: 0, lost: 0, passes: 0, shots: 0, saves: 0, longest: 0 }),
      play(s, t, pts = PTS[t]) {
        const ctx = `${Math.round(s.n * 7.5)}'`;
        const out = attack(s, t, pts, SOC_C);
        if (s.n >= 12) s.done = "ft";
        return { ...out, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const win = s.goals >= 2;
        const title = s.goals >= 3 ? "Hat trick!" : s.goals === 2 ? "Match won" : s.goals === 1 ? "One goal" : "Goalless";
        return { title, sub: `Full time: ${s.goals} goal${s.goals === 1 ? "" : "s"} from ${s.shots} shot${s.shots === 1 ? "" : "s"}.`, score: s.goals, rank: s.goals, unit: s.goals === 1 ? "GOAL" : "GOALS", win, stats: [["Plays", s.n], ["Goals", s.goals], ["Shots", s.shots], ["Passes", s.passes]] };
      },
      board: (s) => [["Goals", s.goals], ["Min", `${Math.round(s.n * 7.5)}'`], ["Ball in", s.done ? "--" : socZone(s.x), true]],
    },

    lacrosse: {
      name: "Lacrosse", icon: "lacrosse", chart: "bars", emoji: "🥍",
      rule: "Answers are passes: rarer ones carry the ball farther toward the crease. In shooting range your next answer is a shot. 4 quarters, score 3+.",
      rules: [
        "You win the faceoff at midfield. Every answer is a pass: Common about 13 yards, Solid 23, Rare 33, Legendary 42+. Very common answers get passed back or picked off.",
        "Get inside shooting range (near the crease) and your next answer is the shot. More points = a better chance past the goalie (Legendary always scores).",
        "A miss is a lost ground ball: you clear it from your own end.",
        "Four quarters of 4 plays each. Score 3 or more goals to win.",
      ],
      init: () => ({ goals: 0, x: 50, n: 0, lost: 0, passes: 0, shots: 0, saves: 0, longest: 0 }),
      play(s, t, pts = PTS[t]) {
        const ctx = `Q${Math.min(4, Math.floor(s.n / 4) + 1)}`;
        const out = attack(s, t, pts, LAX_C);
        if (s.n >= 16) s.done = "ft";
        else if (s.n % 4 === 0 && !out.banner && out.kind !== "goal") out.banner = `END OF Q${s.n / 4}`;
        return { ...out, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const win = s.goals >= 3;
        const title = s.goals >= 5 ? "Blowout!" : s.goals >= 3 ? "Game won" : s.goals > 0 ? "On the board" : "Shut out";
        return { title, sub: `Final: ${s.goals} goal${s.goals === 1 ? "" : "s"} on ${s.shots} shot${s.shots === 1 ? "" : "s"}.`, score: s.goals, rank: s.goals, unit: s.goals === 1 ? "GOAL" : "GOALS", win, stats: [["Plays", s.n], ["Goals", s.goals], ["Shots", s.shots], ["Passes", s.passes]] };
      },
      board: (s) => [["Goals", s.goals], ["Qtr", s.done ? "F" : `Q${Math.min(4, Math.floor(s.n / 4) + 1)}`], ["Ball in", s.done ? "--" : laxZone(s.x), true]],
    },

    golf: {
      name: "Golf", icon: "golf", chart: "bars", emoji: "⛳",
      rule: "Rarer answers hit farther: Common about 90 yds, Solid 150, Rare 200, Legendary 260+. Par 5, 540 yards.",
      rules: ["One hole: a 540-yard par 5. Every answer is a stroke.", "Distance follows the answer's points: Common about 90 yds (wedge), Solid 150 (iron), Rare 200 (wood), Legendary 260+ (driver). Reach the cup to hole out.", "A miss finds the water: the stroke counts and the ball doesn't move.", "Par or better wins. Pick up after 10 strokes."],
      init: () => ({ left: 540, strokes: 0, par: 5, water: 0, longest: 0 }),
      play(s, t, pts = PTS[t]) {
        const ctx = `Shot ${s.strokes + 1}`;
        s.strokes++;
        let out;
        if (t) {
          const from = s.left;
          s.left = Math.max(0, s.left - gfYards(pts));
          s.longest = Math.max(s.longest, from - s.left);
          const club = { broad: "Wedge", medium: "Iron", niche: "Wood", legend: "Driver" }[t];
          if (s.left === 0) { s.done = "holed"; out = { gain: "Cup", val: from, msg: `${club}... in the cup!` }; }
          else out = { gain: `${from - s.left}y`, val: from - s.left, msg: `${club}. ${s.left} yards to the pin.`, banner: s.left <= 70 ? "ON THE GREEN" : null };
        } else { s.water++; out = { gain: "H2O", val: 0, msg: "In the water. The stroke counts.", bad: true }; }
        if (!s.done && s.strokes >= 10) s.done = "pickup";
        return { ...out, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const stats = [["Strokes", s.strokes], ["Yards", 540 - s.left], ["Longest", s.longest], ["Water", s.water]];
        if (s.done === "pickup") return { title: "Picked up", sub: "Ten strokes is the limit on this hole.", score: "+5", rank: 0, unit: "TO PAR", win: false, stats };
        const d = s.strokes - s.par;
        const name = s.strokes === 1 ? "Hole in one!" : d <= -3 ? "Albatross!" : d === -2 ? "Eagle!" : d === -1 ? "Birdie!" : d === 0 ? "Par" : d === 1 ? "Bogey" : d === 2 ? "Double bogey" : "Triple bogey+";
        return { title: name, sub: `Holed out in ${s.strokes} on a par 5.`, score: d === 0 ? "E" : d > 0 ? `+${d}` : String(d), rank: 20 - s.strokes, unit: "TO PAR", win: d <= 0, stats };
      },
      board: (s) => [["Strokes", s.strokes], ["Par", s.par], ["To pin", s.left ? `${s.left} YDS` : "IN", true]],
    },
  };

  /* ---------- One game: a sport, a mode and a deck of prompts ---------- */
  class Game {
    constructor({ sport, mode, set, saved = null }) {
      this.sport = sport;
      this.sp = SPORTS[sport];
      this.mode = mode;
      this.set = set;          // question set: "general" or a class id
      this.date = B.time.dateKey();
      this.s = this.sp.init();
      // seeds the few chance rolls (shots): the same in a daily game for everyone, fresh in practice
      this.s.seed = B.data.hash(`${this.date}|${set}|${sport}|${mode === "daily" ? "" : Math.random()}`);
      this.plays = [];
      this.used = [];          // prompt ids already shown in this game
      this.cursor = 0;         // position in today's daily deck
      this.audible = false;    // one audible per game
      this.elapsed = 0;
      this.over = false;
      this.result = null;
      if (saved) Object.assign(this, saved, { sp: SPORTS[sport] });
      // a game saved by an older version: fill in anything the current rules track
      if (saved) this.s = { ...this.sp.init(), seed: this.s.seed, ...saved.s };
      if (this.mode === "daily") this.deck = B.data.dailyDeck(this.set, sport, this.date);
      if (!this.pid || !B.data.get(this.pid)) this.draw();
    }
    get prompt() { return B.data.get(this.pid); }
    // Practice only: rises with each miss, falls with each accepted answer, so a player who keeps
    // missing gets prompts with more accepted answers. Daily decks stay the same for everyone.
    get struggle() {
      if (this.mode === "daily") return 0;
      const A = B.CONFIG.adaptive;
      let s = 0;
      for (const p of this.plays) s = p.tier === "inc" ? Math.min(A.max, s + 1) : Math.max(0, s - A.relief);
      return s;
    }
    draw() {
      let id;
      if (this.mode === "daily") {
        while (this.cursor < this.deck.length && this.used.includes(this.deck[this.cursor])) this.cursor++;
        id = this.deck[this.cursor++ % this.deck.length];
      } else {
        id = B.data.practiceNext(this.set, this.used, this.struggle);
      }
      this.pid = id;
      this.used.push(id);
      return this.prompt;
    }
    useAudible() {
      if (this.audible || this.over) return false;
      this.audible = true;
      this.draw();
      return true;
    }
    // a = matched answer (or null for a miss). how = "exact" | "plural" | "typo" | "clock"
    submit(a, typed, how) {
      const p = this.prompt;
      const prev = JSON.parse(JSON.stringify(this.s));
      const sc = a ? B.data.scoreAnswer(p, a) : null;
      const r = this.sp.play(this.s, sc ? sc.tier : null, sc ? sc.points : 0);
      const play = {
        pid: p.id, subject: p.subject, area: p.area, prompt: p.prompt,
        name: a ? a.name : typed, typed, ai: a ? a.i : -1, tier: sc ? sc.tier : "inc", how,
        pts: sc ? sc.points : 0, p: sc ? Number(sc.p.toPrecision(3)) : null,
        gain: r.gain, val: r.val || 0, ctx: r.ctx,
        from: this.sport === "football" ? prev.yl : null, to: this.sport === "football" ? this.s.yl : null,
      };
      this.plays.push(play);
      if (this.sp.done(this.s)) this.finish();
      else this.draw();
      return { r, play, prev, sc };
    }
    finish() {
      this.over = true;
      const r = this.sp.result(this.s, this.plays);
      r.chain = this.plays.map((p) => p.tier);
      r.time = Math.round(this.elapsed);
      r.plays = this.plays.length;
      this.result = r;
    }
    snapshot() {
      const { sp, deck, ...rest } = this;
      return JSON.parse(JSON.stringify(rest));
    }
    // Three rare answers the player didn't give, the same three each time for a prompt:
    // picked from the rarer half of the list, so they are real deep cuts but not the very rarest.
    missedNiche(play, n = 3) {
      const p = B.data.get(play.pid);
      if (!p) return [];
      const byP = p.answers.filter((a) => a.i !== play.ai).sort((a, b) => B.odds.estimate(a) - B.odds.estimate(b));
      const pool = byP.slice(0, Math.max(n, Math.ceil(byP.length / 2)));
      const r = B.data.rng(B.data.hash(p.id));
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      return pool.slice(0, n).map((a) => a.name);
    }
    // The rarest answer given in this game (most points)
    deepestCut() {
      const order = { legend: 4, niche: 3, medium: 2, broad: 1 };
      return this.plays.filter((p) => order[p.tier]).sort((a, b) => (b.pts || 0) - (a.pts || 0) || order[b.tier] - order[a.tier])[0] || null;
    }
  }

  B.SPORTS = SPORTS;
  B.SPORT_IDS = Object.keys(SPORTS);
  B.TIER = TIER;
  B.Game = Game;
}
