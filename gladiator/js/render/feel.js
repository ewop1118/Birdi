/* Gladiator · render/feel.js: what a face is doing, and why. One table of expressions serves the portraits, the fighters and the townspeople.
   i, o: inner and outer end of the brow, down is positive; e: how open the eyes are; m: mouth corners, up is positive; j: jaw open; t: teeth */
(function (GL) {
  "use strict";
  const F = (GL.Feel = {}), N = { i: 0, o: 0, e: 1, m: 0, j: 0, t: 0, n: 0 };
  F.K = {
    glad: { i: -1, o: 0, e: 0.78, m: 5, j: 0, n: 1 }, laugh: { i: -2, o: 0, e: 0.45, m: 6, j: 8, t: 1, n: 1 }, angry: { i: 6, o: -3, e: 0.72, m: -4, n: -1 }, shout: { i: 6, o: -3, e: 0.9, m: -3, j: 10, t: 1, n: -1 },
    sad: { i: -6, o: 4, e: 0.66, m: -5, n: -1 }, pain: { i: 4, o: 2, e: 0.32, m: -3, j: 5, t: 1, n: -1 }, proud: { i: -2, o: -4, e: 0.74, m: 3, n: 0.5 }, shock: { i: -5, o: -4, e: 1.4, m: -1, j: 8, n: -0.6 }, worry: { i: -5, o: 1, e: 1.08, m: -3, n: -0.6 },
    tired: { i: -1.4, o: 3, e: 0.46, m: -2, j: 4, n: -0.6 }, daze: { i: -3.6, o: 3, e: 0.44, m: -1, j: 3, n: -1 }, smirk: { i: -1, o: -3.6, e: 0.76, m: 3.4, w: 1, n: 0.6 }, focus: { i: 2.4, o: -1, e: 0.86, m: -0.8 }, strain: { i: 6, o: -2, e: 0.66, m: -3, j: 6, t: 1, n: -0.6 },
  };
  F.of = (k) => (k && F.K[k] ? { ...N, ...F.K[k] } : N);
  /* how somebody of your world feels today */
  F.fighter = (f) => {
    const G = GL.G; if (!f || !f.gear) return ""; const bad = (f.inj || []).reduce((m, x) => Math.max(m, x.sev), 0);
    if (bad >= 2) return "pain"; if ((f.morale ?? 60) < 28) return "sad"; if (f.id !== "me" && G && GL.isMine(f.id) && (f.loyalty ?? 60) < 22) return "angry"; if (f.id !== "me" && G && !GL.isMine(f.id) && (G.nem[f.id] || 0) >= 2) return "angry"; if ((f.cond ?? 100) < 22) return "worry"; if (f.streak >= 4) return "proud"; return (f.morale ?? 60) > 82 ? "glad" : "";
  };
  F.npc = (id) => { const r = GL.G ? GL.npcRel(id) : 0; return r > 45 ? "glad" : r < -25 ? "angry" : ""; };
  /* read a line of speech for its feeling. Order matters: the strongest signs come first */
  const S = [
    ["laugh", /\b(ha+|hah|haha|laughs?|laughing|funny|joke|hilarious)\b/i], ["shout", /[A-Z][^.?]{0,40}!.*!|\b(kill (him|her|them)|enough|silence|get up|move|again)!/], ["pain", /\b(it hurts|bleeding|my (leg|arm|ribs|shoulder)|the wound|stitch)/i],
    ["shock", /\?!|\b(impossible|by the gods|what have you done|alive\?|you are alive)\b/i], ["sad", /\b(died|dead|death|buried|bury|grave|funeral|lost (him|her|them|my)|sorry|weep|wept|cried|tears|goodbye|farewell|never came back|alone|my (son|daughter|brother|sister|mother|father))\b/i],
    ["angry", /\b(liar|lies|coward|thief|traitor|betray|hate|insult|revenge|fool|dare you|property|chains?|owe me|shame|pay for)\b/i], ["worry", /\b(careful|afraid|danger|poison|watch (your|out)|be quiet|they know|trouble|worse|warn|run|hide|trap|nobody must)\b/i],
    ["proud", /\b(champion|best|glory|win|won|victory|legend|honou?r|remember my name|Rome will|undefeated|proud)\b/i], ["glad", /\b(good|well done|thank|friend|welcome|free|freedom|smiles?|happy|glad|love|drink|wine|beautiful|congratulations)\b/i],
  ];
  F.tone = (t) => { for (const [k, r] of S) if (r.test(t)) return k; return /!/.test(t) ? "proud" : ""; };
})(globalThis.GL);
