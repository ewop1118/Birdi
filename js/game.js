/* Birdi · game.js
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
      rule: "Common 1 pt · Solid 2 pts · Rare 3 pts. First to 21. Three turnovers and it's over.",
      rules: ["Every valid answer is a made basket: Common = free throw (1), Solid = jump shot (2), Rare or Legendary = three-pointer (3).", "A miss is a turnover. Three turnovers ends the game.", "Reach 21 points to win."],
      P: { broad: 1, medium: 2, niche: 3 },
      init: () => ({ pts: 0, to: 0, shots: 0, threes: 0, last: "start" }),
      play(s, t0) {
        const ctx = `${s.pts}-${s.to}TO`;
        const t = eff(t0);
        s.shots++;
        if (t) {
          const v = this.P[t];
          s.pts += v; s.last = t;
          if (t === "niche") s.threes++;
          const name = { broad: "Free throw", medium: "Jump shot", niche: "Three-pointer" }[t];
          if (s.pts >= 21) { s.done = "win"; return { gain: `+${v}`, val: v, msg: `${name}. Game!`, ctx }; }
          return { gain: `+${v}`, val: v, msg: `${name}! ${21 - s.pts} to win.`, ctx };
        }
        s.to++; s.last = "miss";
        if (s.to >= 3) s.done = "lose";
        return { gain: "TO", val: 0, msg: `Turnover ${s.to} of 3.`, bad: true, banner: s.to === 2 ? "LAST CHANCE" : null, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const stats = [["Shots", s.shots], ["Points", s.pts], ["Pts/shot", (s.pts / Math.max(1, s.shots)).toFixed(1)], ["Threes", s.threes]];
        return s.done === "win"
          ? { title: "Game! You hit 21", sub: `Won in ${s.shots} possessions.`, score: s.pts, rank: 100 - s.shots, unit: "PTS", win: true, stats }
          : { title: "Three turnovers", sub: `You finished with ${s.pts} of 21.`, score: s.pts, rank: s.pts, unit: "PTS", win: false, stats };
      },
      board: (s) => [["Points", s.pts], ["To win", Math.max(0, 21 - s.pts)], ["TO", `${s.to}/3`]],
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
      rule: "Common short pass · Solid through ball · Rare shot (always scores). 10 plays. Score 2+ goals.",
      rules: ["You attack from midfield. Common moves the ball one zone, Solid two, and Rare or Legendary is a long-range strike that scores from anywhere.", "Get the ball past the box and it's a goal. Then you restart from midfield.", "A miss loses the ball, which goes back to midfield.", "10 plays make a 90-minute match. Score 2 or more goals to win."],
      init: () => ({ goals: 0, zone: 0, n: 0, lost: 0, passes: 0 }),
      play(s, t0) {
        const ctx = `${s.n * 9}'`;
        const t = eff(t0);
        s.n++;
        let out;
        if (t) {
          const adv = { broad: 1, medium: 2, niche: 4 }[t];
          s.zone += adv;
          if (t !== "niche") s.passes++;
          const name = { broad: "Short pass", medium: "Through ball", niche: "Long-range strike" }[t];
          if (s.zone >= 4) { s.goals++; s.zone = 0; out = { gain: "GOAL", val: adv, goal: true, msg: `${name}... GOAL! Back to the center circle.` }; }
          else out = { gain: ["Mid", "3rd", "Edge", "Box"][s.zone], val: adv, msg: `${name}. Ball ${["at midfield", "in the final third", "at the edge of the box", "in the box"][s.zone]}.` };
        } else { s.zone = 0; s.lost++; out = { gain: "Lost", val: 0, msg: "Lost the ball. Back to midfield.", bad: true }; }
        if (s.n >= 10) s.done = "ft";
        return { ...out, ctx };
      },
      done: (s) => !!s.done,
      result(s) {
        const win = s.goals >= 2;
        const title = s.goals >= 3 ? "Hat trick!" : s.goals === 2 ? "Match won" : s.goals === 1 ? "One goal" : "Goalless";
        return { title, sub: `Full time: ${s.goals} goal${s.goals === 1 ? "" : "s"} in 90 minutes.`, score: s.goals, rank: s.goals, unit: s.goals === 1 ? "GOAL" : "GOALS", win, stats: [["Plays", s.n], ["Goals", s.goals], ["Passes", s.passes], ["Lost", s.lost]] };
      },
      board: (s) => [["Goals", s.goals], ["Min", `${s.n * 9}'`], ["Ball in", s.done ? "--" : ["MIDFIELD", "FINAL 3RD", "EDGE", "THE BOX"][s.zone], true]],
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
      this.plays = [];
      this.used = [];          // prompt ids already shown in this game
      this.cursor = 0;         // position in today's daily deck
      this.audible = false;    // one audible per game
      this.elapsed = 0;
      this.over = false;
      this.result = null;
      if (saved) Object.assign(this, saved, { sp: SPORTS[sport] });
      if (this.mode === "daily") this.deck = B.data.dailyDeck(this.set, sport, this.date);
      if (!this.pid || !B.data.get(this.pid)) this.draw();
    }
    get prompt() { return B.data.get(this.pid); }
    draw() {
      let id = null;
      if (this.mode === "daily") {
        while (this.cursor < this.deck.length && this.used.includes(this.deck[this.cursor])) this.cursor++;
        id = this.deck[this.cursor++ % this.deck.length];
      } else {
        id = B.data.practiceNext(this.set, this.used);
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
