/* Gladiator · combat/six.js: what the later schools do that nobody did before: a horse, a bow, a rope, javelins, a chariot, an iron arm; and the way each of the
   newer weapons moves. No drawing. engine.js asks this file at a few fixed points, and everything here goes back through the engine's own rules for blows. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, E = GL.Engine, M = GL.MOVES, SP = E.SPECIAL, B = GL.Body, X = (GL.Six = {}), K = E.kit, { ev, stagger, favor, furor, spend, resolve, begin, floor, alive } = K;
  const m = (n, w, a, r, d, rc, s, p, l, k, o) => ({ n, w, a, r, d, rc, s, p, l, k, ...o }), T = "thrust", S = "slash";

  /* ---- one way of moving for each kind of weapon ---- */
  Object.assign(M, {
    /* the wide old legion blade: made to cut */
    broad: { light: [m("slash", 0.23, 0.12, 0.22, 1.05, 1, 1, 12, 22, S), m("back", 0.22, 0.12, 0.23, 1, 1, 1, 12, 18, S), m("over", 0.3, 0.13, 0.36, 1.45, 1.02, 1.3, 20, 26, S)], heavy: m("over", 0.52, 0.14, 0.42, 2.15, 1.08, 2.2, 34, 36, S, { hv: 1 }) },
    /* the light parallel one: four small thrusts to the wide one's three cuts */
    fence: { light: [m("thrust", 0.16, 0.09, 0.16, 0.9, 1.04, 0.85, 7, 26, T), m("thrust", 0.15, 0.09, 0.16, 0.9, 1.06, 0.85, 7, 22, T), m("slash", 0.17, 0.1, 0.18, 0.95, 0.98, 0.9, 8, 18, S), m("lunge", 0.2, 0.11, 0.34, 1.4, 1.16, 1.2, 14, 54, T)], heavy: m("lunge", 0.42, 0.12, 0.4, 1.85, 1.22, 2, 24, 74, T, { hv: 1 }) },
    /* leaf blade: up from below, down again, and in */
    leaf: { light: [m("back", 0.19, 0.11, 0.2, 1, 1, 1, 10, 22, S), m("slash", 0.2, 0.12, 0.21, 1.05, 1, 1, 11, 20, S), m("lunge", 0.24, 0.11, 0.34, 1.35, 1.14, 1.2, 15, 48, T)], heavy: m("hook", 0.48, 0.14, 0.4, 2.05, 1.08, 2.1, 28, 44, S, { hv: 1, bleed: 1 }) },
    /* cleavers: two chops, and each one that is stopped still costs the shield something */
    cleave: { light: [m("chop", 0.27, 0.12, 0.25, 1.1, 0.98, 1.05, 17, 24, S, { bite: 6 }), m("chop", 0.27, 0.12, 0.38, 1.25, 1, 1.15, 20, 26, S, { bite: 8 })], heavy: m("fell", 0.58, 0.15, 0.46, 2.35, 1.04, 2.3, 42, 36, S, { hv: 1, bite: 22 }) },
    /* one long edge, made for use on the move */
    rider: { light: [m("slash", 0.2, 0.13, 0.2, 1, 1.02, 1, 10, 44, S, { move: 1 }), m("back", 0.2, 0.13, 0.32, 1.1, 1.04, 1.05, 12, 50, S, { move: 1 })], heavy: m("sweep", 0.46, 0.2, 0.4, 1.95, 1.1, 2.1, 28, 90, S, { hv: 1, move: 1 }) },
    /* a spit with a hilt: always the point, always a little further */
    point: { light: [m("thrust", 0.17, 0.09, 0.18, 0.95, 1, 0.9, 7, 22, T), m("poke", 0.17, 0.09, 0.18, 1, 1.08, 0.95, 8, 28, T), m("lunge", 0.2, 0.1, 0.34, 1.3, 1.2, 1.2, 13, 56, T)], heavy: m("lunge", 0.56, 0.12, 0.46, 1.95, 1.3, 2.1, 24, 84, T, { hv: 1, pierceAll: 1 }) },
    /* two hands on a scythe: they cut on the way back, so whoever is hit comes closer */
    reap: { light: [m("reap", 0.27, 0.15, 0.24, 1.05, 1.04, 1.1, 13, 14, S, { pull: 34 }), m("back", 0.26, 0.14, 0.36, 1.2, 1, 1.15, 16, 20, S)], heavy: m("reap", 0.56, 0.17, 0.44, 2.15, 1.1, 2.2, 34, 18, S, { hv: 1, pull: 90 }) },
    sickle: { light: [m("hook", 0.18, 0.11, 0.18, 0.95, 1, 0.9, 8, 26, S), m("back", 0.17, 0.11, 0.18, 0.95, 0.98, 0.9, 8, 20, S), m("reap", 0.22, 0.12, 0.32, 1.35, 1.04, 1.2, 14, 14, S, { pull: 40, bleed: 1 })], heavy: m("reap", 0.46, 0.14, 0.4, 1.9, 1.06, 2, 28, 26, S, { hv: 1, pull: 70 }) },
    /* boar spears and war tridents: stop it, turn it, throw it back */
    boar: { light: [m("poke", 0.23, 0.12, 0.24, 1.05, 1, 1, 17, 18, T), m("sweep", 0.28, 0.16, 0.36, 1, 0.94, 1.1, 24, 12, S)], heavy: m("lunge", 0.58, 0.15, 0.5, 1.95, 1.12, 2.2, 44, 60, T, { hv: 1, push: 170 }) },
    /* a light spear that pecks */
    peck: { light: [m("poke", 0.15, 0.09, 0.15, 0.85, 1, 0.8, 7, 12, T), m("poke", 0.14, 0.09, 0.15, 0.85, 1.02, 0.8, 7, 14, T), m("poke", 0.14, 0.09, 0.16, 0.9, 1.04, 0.85, 8, 16, T), m("lunge", 0.2, 0.11, 0.36, 1.4, 1.14, 1.2, 16, 44, T)], heavy: m("lunge", 0.46, 0.12, 0.42, 1.85, 1.2, 2, 24, 78, T, { hv: 1 }) },
    /* two points and a gap between them. Whoever swings into the gap has lent you their sword */
    fork: { light: [m("poke", 0.18, 0.11, 0.18, 0.95, 1, 0.9, 10, 20, T), m("poke", 0.17, 0.11, 0.18, 1, 1.04, 0.95, 11, 22, T), m("twist", 0.22, 0.12, 0.32, 1.1, 1, 1.1, 18, 20, T, { lock: 1 })], heavy: m("twist", 0.4, 0.2, 0.42, 1.8, 1.08, 2.1, 30, 40, T, { hv: 1, lock: 1 }) },
    /* one barb. The way out is worse than the way in */
    harpoon: { light: [m("poke", 0.21, 0.12, 0.22, 1.05, 1, 0.95, 13, 16, T), m("poke", 0.21, 0.12, 0.32, 1.15, 1.04, 1.05, 14, 20, T, { pull: 40 })], heavy: m("lunge", 0.54, 0.13, 0.46, 1.9, 1.16, 2.1, 26, 40, T, { hv: 1, pull: 150, bleed: 1 }) },
    axe: { light: [m("chop", 0.27, 0.13, 0.25, 1.05, 1, 1, 18, 22, S, { bite: 6 }), m("reap", 0.26, 0.13, 0.36, 1.1, 1, 1.1, 19, 16, S, { pull: 26, open: 2 })], heavy: m("fell", 0.6, 0.15, 0.46, 2.25, 1.06, 2.3, 44, 34, S, { hv: 1, bite: 20, open: 3 }) },
    /* there is only one blow in a sledge, but it is a good one */
    sledge: { light: [m("sweep", 0.38, 0.17, 0.44, 1.4, 1.02, 1.25, 34, 24, S)], heavy: m("fell", 0.74, 0.16, 0.54, 2.6, 1.06, 2.5, 80, 34, S, { hv: 1, kd: 1, bite: 30 }) },
    /* the second stick arrives after the first has been stopped */
    flail: { light: [m("whip", 0.27, 0.16, 0.24, 1, 1.02, 1, 15, 16, S), m("whip2", 0.25, 0.16, 0.34, 1.1, 1.02, 1.1, 17, 18, S)], heavy: m("fell", 0.6, 0.2, 0.46, 2.1, 1.08, 2.2, 38, 28, S, { hv: 1, over: 1 }) },
    great: { light: [m("sweep", 0.33, 0.17, 0.28, 1.1, 1, 1.05, 20, 24, S), m("back", 0.3, 0.16, 0.4, 1.2, 1, 1.15, 22, 24, S)], heavy: m("sweep", 0.62, 0.22, 0.5, 2.1, 1.1, 2.3, 44, 46, S, { hv: 1, aoe: 1 }) },
    gaff: { light: [m("poke", 0.2, 0.11, 0.2, 0.95, 1, 0.95, 10, 18, T), m("reap", 0.22, 0.13, 0.32, 1.15, 1.02, 1.05, 14, 10, S, { pull: 60 })], heavy: m("reap", 0.48, 0.16, 0.42, 1.85, 1.1, 2, 32, 10, S, { hv: 1, pull: 170, open: 2.5 }) },
    lash: { light: [m("lash", 0.24, 0.12, 0.2, 1, 1, 0.9, 7, 8, S), m("lash2", 0.22, 0.12, 0.3, 1.15, 1, 1, 9, 10, S)], heavy: m("coil", 0.46, 0.16, 0.42, 1.7, 1.06, 1.9, 52, 6, S, { hv: 1, kd: 1, low: 1 }) },
    /* from the saddle */
    /* overhand, twice in passing; and the long one, which has to be aimed early and is then hard to argue with */
    lanceq: { light: [m("rideover", 0.12, 0.12, 0.1, 0.85, 1, 0.75, 8, 0, T), m("rideover", 0.11, 0.12, 0.2, 0.95, 1, 0.8, 9, 0, T)], heavy: m("couch", 0.3, 0.42, 0.26, 1.65, 1.02, 1.7, 34, 300, T, { hv: 1, armor: 1 }) },
    lanceh: { light: [m("couch", 0.26, 0.24, 0.3, 1.1, 1.02, 1, 30, 0, T, { push: 70 })], heavy: m("couch", 0.56, 0.62, 0.36, 2.05, 1.1, 2.2, 74, 360, T, { hv: 1, armor: 1, kd: 1, breaks: 1 }) },
    lance: { light: [m("ride", 0.16, 0.18, 0.2, 1, 1, 0.8, 16, 0, T)], heavy: m("couch", 0.42, 0.5, 0.3, 1.9, 1.06, 2, 52, 330, T, { hv: 1, armor: 1, kd: 1 }) },
    saddle: { light: [m("ridecut", 0.18, 0.18, 0.18, 1.05, 1.1, 0.9, 13, 0, S), m("ridecut2", 0.18, 0.18, 0.22, 1.1, 1.1, 0.9, 14, 0, S)], heavy: m("ridecut", 0.4, 0.34, 0.3, 2, 1.14, 2, 40, 200, S, { hv: 1, armor: 1 }) },
    /* two hands, two tools: each pair has a beat of its own */
    twinq: { light: [m("slash", 0.14, 0.09, 0.13, 0.5, 1.02, 0.8, 5, 24, S), m("off", 0.12, 0.09, 0.13, 0.5, 1.02, 0.8, 5, 22, S), m("thrust", 0.12, 0.08, 0.13, 0.52, 1.08, 0.8, 5, 24, T), m("off", 0.12, 0.09, 0.14, 0.52, 1.02, 0.8, 6, 20, S), m("cross", 0.2, 0.11, 0.34, 1, 1.08, 1.3, 13, 40, S)], heavy: m("cross", 0.4, 0.13, 0.42, 1.65, 1.12, 2, 24, 62, S, { hv: 1 }) },
    twinc: { light: [m("chop", 0.23, 0.11, 0.18, 0.68, 1, 1.05, 10, 22, S, { bite: 4 }), m("off", 0.2, 0.11, 0.2, 0.7, 1, 1.05, 11, 22, S, { bite: 4 }), m("cross", 0.3, 0.13, 0.4, 1.3, 1.04, 1.5, 22, 34, S, { bite: 10 })], heavy: m("fell", 0.54, 0.15, 0.46, 1.95, 1.06, 2.3, 38, 40, S, { hv: 1, bite: 18 }) },
    twinh: { light: [m("hook", 0.17, 0.1, 0.16, 0.56, 1, 0.95, 6, 22, S), m("off", 0.15, 0.1, 0.16, 0.56, 1, 0.95, 6, 20, S), m("scythe", 0.24, 0.13, 0.34, 1.2, 1.06, 1.4, 14, 16, S, { pull: 50 })], heavy: m("scythe", 0.46, 0.15, 0.42, 1.7, 1.08, 2, 26, 20, S, { hv: 1, pull: 110, open: 2 }) },
    /* bows. The heavy one is held until it hurts */
    bow: { light: [m("loose", 0.4, 0.06, 0.24, 1, 1, 0.9, 10, 0, "arrow")], heavy: m("drawn", 0.86, 0.06, 0.32, 2, 1.2, 1.9, 34, 0, "arrow", { hv: 1, breaks: 1 }) },
    bowq: { light: [m("loose", 0.3, 0.06, 0.12, 0.9, 1, 0.8, 7, 0, "arrow"), m("loose", 0.2, 0.06, 0.12, 0.85, 1, 0.8, 7, 0, "arrow"), m("loose", 0.2, 0.06, 0.4, 0.95, 1, 0.9, 9, 0, "arrow")], heavy: m("drawn", 0.7, 0.06, 0.3, 1.9, 1.2, 1.8, 24, 0, "arrow", { hv: 1, breaks: 1 }) },
    bowm: { light: [m("loose", 0.38, 0.06, 0.24, 0.94, 1, 0.9, 9, 0, "arrow", { move: 1 })], heavy: m("drawn", 0.82, 0.06, 0.32, 1.9, 1.2, 1.9, 30, 0, "arrow", { hv: 1, breaks: 1, move: 1 }) },
    bowh: { light: [m("loose", 0.54, 0.06, 0.28, 1, 1, 1, 18, 0, "arrow")], heavy: m("drawn", 1.05, 0.06, 0.4, 2, 1.2, 2.1, 60, 0, "arrow", { hv: 1, breaks: 1, kd: 1 }) },
  });
  /* the iron arm works together with whatever the other hand is holding */
  const shears = {}, shear = (mv) => shears[mv] || (shears[mv] = (() => { const L = (M[mv] || M.sword).light; return { light: [L[0], m("carve", 0.19, 0.11, 0.18, 0.8, 0.94, 0.9, 11, 20, S, { bite: 4 }), L[1], m("snip", 0.24, 0.12, 0.36, 1.18, 1, 1.2, 16, 34, S)], heavy: m("snip", 0.52, 0.14, 0.44, 1.85, 1.02, 2.1, 32, 46, S, { hv: 1, bleed: 1 }) }; })());

  const BASH = { snag: m("snag", 0.19, 0.12, 0.3, 0.45, 1, 1.5, 22, 40, "bash", { rcAbs: 80, breaks: 1, pull: 60, open: 4 }), back: m("kick", 0.17, 0.1, 0.24, 0.35, 1, 1.4, 26, 26, "bash", { rcAbs: 74, breaks: 1, push: 90, away: 1 }), cast: m("cast", 0.34, 0.06, 0.3, 1.2, 1, 1.3, 24, 0, "javelin", { rcAbs: 560 }), rope: m("lasso", 0.42, 0.08, 0.34, 0, 1, 0, 0, 0, "noose", { rcAbs: 330 }), yank: m("yank", 0.2, 0.12, 0.3, 0, 1, 0, 0, 0, "yank", { rcAbs: 0 }), vault: m("vault", 0.24, 0.16, 0.3, 1.25, 1.15, 1.2, 30, 90, S, { hop: 1, armor: 1 }) };
  SP.defy = [m("brace", 0.5, 0.12, 0.05, 0.3, 1, 0, 40, 40, "bash", { rcAbs: 82, breaks: 1, armor: 1, hold: 0.25, push: 30 }), m("thrust", 0.14, 0.1, 0.08, 1.35, 1.12, 0, 20, 40, T, { armor: 1 }), m("over", 0.22, 0.13, 0.4, 1.9, 1.1, 0, 44, 40, S, { armor: 1 })];
  SP.charge = [m("ram", 0.16, 0.36, 0.03, 0.4, 1, 0, 34, 250, "bash", { rcAbs: 74, breaks: 1, armor: 1 }), m("slash", 0.15, 0.12, 0.06, 1.2, 1.1, 0, 18, 30, S, { armor: 1 }), m("over", 0.2, 0.13, 0.4, 1.8, 1.14, 0, 38, 40, S, { armor: 1 })];
  SP.gallop = [m("couch", 0.36, 0.85, 0.3, 2.5, 1.06, 0, 99, 700, T, { armor: 1, unblock: 1, kd: 1 })];
  SP.volley = [m("loose", 0.3, 0.05, 0.05, 1.05, 1, 0, 14, 0, "arrow", { armor: 1, free: 1 }), m("loose", 0.13, 0.05, 0.05, 1.05, 1, 0, 14, 0, "arrow", { armor: 1, free: 1 }), m("drawn", 0.26, 0.05, 0.34, 1.5, 1, 0, 24, 0, "arrow", { armor: 1, free: 1, unblock: 1, nail: 1 })];
  SP.haul = [m("lasso", 0.34, 0.1, 0.3, 0.7, 1, 0, 99, 0, "haul", { armor: 1 }), m("over", 0.3, 0.14, 0.36, 2.2, 1.3, 0, 40, 70, S, { armor: 1, ground: 1 })];
  SP.essedum = [m("whistle", 0.32, 0.08, 0.24, 0, 1, 0, 0, 0, "call", { armor: 1 })];
  SP.leapdown = [m("leap", 0.24, 0.22, 0.36, 2.6, 1.2, 0, 50, 150, S, { armor: 1, hop: 1, breaks: 1, kd: 1 })];
  SP.shears = [m("snag", 0.2, 0.12, 0.05, 0.5, 1, 0, 30, 60, "bash", { rcAbs: 96, breaks: 1, armor: 1, pull: 70, open: 5, unblock: 1 }), m("carve", 0.13, 0.11, 0.06, 1, 1.05, 0, 14, 26, S, { armor: 1 }), m("snip", 0.2, 0.14, 0.42, 1.7, 1.12, 0, 34, 44, S, { armor: 1, bleed: 1 })];

  const way = (ac, br, back, side, guard, mass, circ, gap, burst, knack, tip) => ({ ac, br, back, side, guard, mass, circ, gap, burst, knack, tip });
  Object.assign(B.WAY, {
    provocator: way(950, 1500, 0.6, 0.64, 0.66, 1.18, 0.12, -6, 0, "Holds the line", "Stay close and do not step back: every moment there makes your blows heavier. Taunt somebody, and it goes faster."),
    eques: way(1500, 1500, 0.8, 0.82, 0.52, 1, 0.5, 8, 0.35, "In the saddle", "Ride through, not up to. Strike as you pass, turn wide, come again. The Dismount button takes you down swinging."),
    sagittarius: way(1850, 1800, 0.94, 0.92, 0.5, 0.86, 0.6, 30, 0.9, "Counts the arrows", "They lie where they landed. Walk over one and it goes back into the quiver. Up close the knife comes out by itself."),
    laquearius: way(1800, 1600, 0.94, 0.9, 0.5, 0.88, 0.75, 16, 0.6, "Reels them in", "Throw the noose from far off. Once it holds, press the same button again and they come to you, off balance."),
    essedarius: way(1300, 1150, 0.76, 0.8, 0.56, 1.08, 0.4, 6, 0.25, "Down at a run", "You land already running, so use it. The javelins are for whoever backs away."),
    scissor: way(1000, 1200, 0.72, 0.72, 0.58, 1.14, 0.2, -2, 0, "Cuts loose", "Hook a shield and it hangs low for a while. Nets and ropes do not hold you for long."),
    horse: way(620, 420, 0.5, 0.62, 0.8, 2, 0.1, 0, 0),
  });
  Object.assign(B.FEEL, { broad: { m: 0.36, a: 0.35, b: 1.2, k: 1.05 }, fence: { m: 0.2, a: 0.3, b: 1.2, k: 1.02 }, leaf: { m: 0.3, a: 0.45, b: 1.2, k: 1.06 }, cleave: { m: 0.5, a: 0.4, b: 1.1, k: 1.08 }, rider: { m: 0.4, a: 0.5, b: 1.2, k: 1.05 }, point: { m: 0.22, a: 0.6, b: 1.35, k: 1.08 }, reap: { m: 0.52, a: 0.5, b: 1.2, k: 1.08 }, sickle: { m: 0.22, a: 0.1, b: 0.95, k: 1.06 }, boar: { m: 0.5, a: 0.6, b: 1.25, k: 1.08 }, peck: { m: 0.26, a: 0.6, b: 1.3, k: 1.05 }, fork: { m: 0.3, a: 0.4, b: 1.2, k: 1.05 }, harpoon: { m: 0.42, a: 0.6, b: 1.25, k: 1.08 }, axe: { m: 0.66, a: 0.5, b: 1.2, k: 1.1 }, sledge: { m: 1, a: 0.5, b: 1.2, k: 1.12 }, flail: { m: 0.7, a: 0.5, b: 1.2, k: 1.06 }, great: { m: 0.72, a: 0.58, b: 1.2, k: 1.1 }, gaff: { m: 0.34, a: 0.4, b: 1.2, k: 1.05 }, lash: { m: 0.16, a: 0.55, b: 1.2, k: 1.12 }, lance: { m: 0.1, a: 0, b: 2, k: 1 }, lanceq: { m: 0.08, a: 0, b: 2, k: 1 }, lanceh: { m: 0.16, a: 0, b: 2, k: 1 }, bow: { m: 0, a: 0, b: 9, k: 1 }, bowq: { m: 0, a: 0, b: 9, k: 1 }, bowh: { m: 0, a: 0, b: 9, k: 1 }, bowm: { m: 0, a: 0, b: 9, k: 1 } });

  /* ---- which moves the hands know right now ---- */
  const TWIN = { fence: "twinq", dagger: "twinq", cleave: "twinc", axe: "twinc", sickle: "twinh", reap: "twinh" };
  X.set = (c) => { const s = c.st; return c.mount ? (s.pole ? M[s.mv in M && s.mv.startsWith("lance") ? s.mv : "lance"] : M.saddle) : s.twin ? M[TWIN[s.mv] || "twin"] : s.shear && s.mv !== "fist" ? shear(s.mv) : s.mv.startsWith("lance") ? M.peck : M[s.mv] || M.sword; };
  const ARM = ["dmg", "aspd", "reach", "crush", "min", "hook", "pierce", "stCost", "mv", "pole", "bow"];
  X.wield = (g, c, side) => { const to = side ? 1 : 0; if (!c.st.side || c.hand === to) return; if (!c.arms) c.arms = [Object.fromEntries(ARM.map((k) => [k, c.st[k]])), c.st.side]; Object.assign(c.st, c.arms[to]); const was = c.hand; c.hand = to; c.combo = 0; if (was !== undefined && g.t > 0.1) ev(g, "draw", { c, side: to }); };

  X.init = (g, c) => {
    const s = c.st; c.hand = 0; c.openT = 0; c.nerve = 0; if (c.beast || s.mv === "fist") return; c.ammo = c.ammoMax = s.ammo || 0; c.jav = c.javMax = s.jav || 0; c.fresh = s.cls === "essedarius" ? 4.5 : 0;
    if (GL.CLASSES[s.cls].mount) { if (g.ring || g.cfg.noHorse) X.wield(g, c, 1); else { c.mount = { hp: s.maxHp * 0.72, max: s.maxHp * 0.72 }; c.foot = c.way; c.way = { ...c.way, ...B.WAY.horse, knack: c.way.knack, tip: c.way.tip }; c.mass *= 1.7; } }
  };
  /* down from the horse, one way or the other. The horse goes home by itself, unhurt and rather pleased */
  X.unhorse = (g, c, thrown, a) => { if (!c.mount) return; c.mount = null; c.way = c.foot; c.mass /= 1.7; X.wield(g, c, 1); g.loose = { x: c.x, z: c.z, dir: c.ux < 0 || (!c.ux && c.face < 0) ? -1 : 1, t: 0, v: Math.max(160, Math.abs(c.ux)) }; ev(g, "unhorse", { c, thrown: thrown ? 1 : 0 }); if (thrown && alive(c)) { c.lieT = -9; c.ux *= 0.4; floor(g, c, a); } };

  /* ---- how fast, how guarded ---- */
  X.speed = (c) => (c.mount ? 1.95 : 1) * (c.bound ? 0.58 : 1) * (c.fresh > 0 ? 1.2 : 1) * (c.state === "attack" ? 1 : c.st.bow && c.buf ? 0.6 : 1);
  X.block = (d) => d.st.block * (d.openT > 0 ? 0.55 : 1);
  /* what the state of the bodies adds to a blow */
  X.power = (g, a, d, mv) => {
    let k = 1; const v = Math.abs(a.ux);
    if (a.mount && !mv.shot) k *= 0.72 + 0.62 * clamp(v / (a.st.speed * 1.7), 0, 1.15); if (mv.move) k *= 1 + 0.16 * clamp((a.ux * a.face) / 160, 0, 1);
    if (a.nerve && mv.k !== "bash") k *= 1 + 0.17 * a.nerve; if (d.marked && d.marked.by === a) k *= 1.12; if (d.bound && d.bound.by === a) k *= 1.16; if (d.why === "yank" && d.state === "stagger") k *= 1.2;
    if (d.state === "attack" && d.mv && d.mv.hold && d.t < d.mv.w + d.mv.a) { k *= d.mv.hold; ev(g, "absorb", { c: d, a }); }
    return k;
  };
  X.steady = (d) => 1 - 0.36 * (d.nerve || 0);
  /* a blow has been stopped by a guard: some of them take something with them */
  X.stopped = (g, a, d, mv) => { if (mv.bite) { d.stam = Math.max(0, d.stam - mv.bite); d.capSt = Math.max(d.st.maxSt * 0.5, d.capSt - mv.bite * 0.12); } if (mv.open) X.open(g, a, d, mv.open); if (mv.pull) d.kx -= a.face * mv.pull * 2.4; if (mv.k === "javelin") { d.openT = Math.max(d.openT, 3.4); ev(g, "stuck", { c: d }); } };
  X.open = (g, a, d, t) => { if (d.beast) return; if (d.openT <= 0 && d.st.block > 0.35) ev(g, a.st.cls === "scissor" ? "knack" : "hooked", { c: a, d, k: "open" }); d.openT = Math.max(d.openT, t); };
  /* and what comes after a clean one */
  X.landed = (g, a, d, mv) => {
    if (mv.open) X.open(g, a, d, mv.open); if (mv.away) a.kx -= a.face * 560;
    if (mv.lock && d.was === "attack" && alive(d) && !d.beast) { stagger(g, d, mv.hv ? 1.05 : 0.7, "lock"); a.rip = Math.max(a.rip, 0.8); ev(g, "lock", { c: a, d }); }
    if (mv.nail && alive(d) && !d.beast) { stagger(g, d, 1.25, "nail"); ev(g, "nailed", { c: d }); }
    if (a.bound && a.bound.by === d) a.bound.t -= 0.7;
  };
  /* the horse takes its share, and has its own opinion about staying. A set spear is the worst thing it knows */
  X.share = (g, a, d, dmg, info) => { if (!d.mount) return dmg; const set = a && a.st.pole && info.mv && info.mv.k === T ? 1.5 : 1; d.mount.hp -= dmg * 0.9 * set; ev(g, "shy", { c: d }); if (d.mount.hp <= 0) d.throwBy = a || d; return dmg * 0.6; };

  /* ---- the button that is different for everybody ---- */
  X.bash = (g, c, gap) => {
    if (c.beast) return null; const s = c.st, k = GL.CLASSES[s.cls].bash; if (s.mv === "fist") return null;
    if (c.mount) { if (c.stam < 8) return "none"; X.unhorse(g, c); spend(c, 8); begin(g, c, BASH.vault); c.kindMove = "bash"; return "done"; }
    if (k === "noose") { if (c.rope) { if (c.stam < 8) return "none"; spend(c, 11); begin(g, c, BASH.yank); c.kindMove = "bash"; return "done"; } if (c.netCd > 0 || c.stam < 8) return "none"; spend(c, 13); begin(g, c, BASH.rope); c.netCd = s.noose.cd; c.kindMove = "net"; return "done"; }
    if (k === "javelin") return c.jav > 0 && gap > 118 ? BASH.cast : null; if (k === "snag") return BASH.snag; if (s.cls === "sagittarius") return BASH.back; return null;
  };
  X.label = (c) => { const k = GL.CLASSES[c.st.cls].bash; return c.mount ? "Dismount" : k === "noose" ? (c.rope ? "Pull" : "Noose") : k === "javelin" ? (c.jav > 0 ? "Javelin" : "Bash") : { net: "Net", kick: "Kick", shield: "Bash", snag: "Hook" }[k] || "Bash"; };
  X.count = (c, b) => (b === "bash" ? (GL.CLASSES[c.st.cls].bash === "javelin" ? c.jav : null) : b === "light" && c.ammoMax ? c.ammo : null);
  /* bows and the knife behind them: whatever suits the distance */
  X.ready = (g, c, gap) => { if (!c.ammoMax || c.beast) return; const to = c.ammo <= 0 || gap < (c.hand ? 138 : 88) ? 1 : 0; if (to === c.hand || g.t < (c.handT || 0)) return; c.handT = g.t + (to ? 0.9 : 0.5); X.wield(g, c, to); };
  X.special = (g, c) => { const id = GL.CLASSES[c.st.cls].special.id; if (id === "charge" && c.mount) return SP.gallop; if (id === "essedum" && (g.ring || g.cfg.noHorse)) return SP.leapdown; if (id === "volley") { if (c.hand) X.wield(g, c, 0); c.ammo = Math.max(c.ammo, 1); } return SP[id]; };
  X.taunted = (g, c) => { if (c.st.cls !== "provocator") return; for (const o of E.foes(g, c)) if (Math.abs(o.x - c.x) < 420) { o.marked = { by: c, t: 8 }; } c.nerve = Math.min(1, (c.nerve || 0) + 0.45); };

  /* ---- things that leave the hand ---- */
  const FLY = (X.FLY = { arrow: 900, javelin: 740, noose: 640 });
  X.active = (g, c, v) => {
    const k = v.k; if (!(k in FLY) && k !== "yank" && k !== "haul" && k !== "call") return false; if (v.done) return true; v.done = 1; const t = c.tgt, dist = t ? Math.abs(t.x - c.x) : 300, sp = (FLY[k] || 1) * (v.hv ? 1.2 : 1);
    if (k in FLY) {
      if (k === "arrow" && !v.free) { c.ammo = Math.max(0, c.ammo - 1); } if (k === "javelin") c.jav--; const tt = dist / sp, rng = k === "noose" ? c.st.noose.rng : k === "arrow" ? 820 : 600;
      g.shots.push({ kind: k, x: c.x + c.face * (k === "arrow" ? 30 : 24), z: c.z, face: c.face, sp, t: 0, life: rng / sp, a: c, mv: { ...v, shot: 1 }, vz: t ? clamp((t.z - c.z) / Math.max(0.12, tt), -190, 190) : 0, met: new Set(), low: v.nail }); ev(g, "loose", { c, k, hv: v.hv });
    } else if (k === "yank") { const o = c.rope; if (o && o.bound) pull(g, c, o, 1); }
    else if (k === "haul") { const o = t; ev(g, "loose", { c, k: "noose" }); if (o && alive(o) && dist < 380 && Math.abs(o.z - c.z) < 80 && (o.x - c.x) * c.face > 0) { if (o.state === "dodge" && o.t < o.st.iframes + 0.06) { ev(g, "evade", { c: o }); return true; } if (o.st.netRes > 0.4 && g.rnd() < 0.5 && !o.beast) { ev(g, "cut", { c: o }); return true; } X.unhorse(g, o, 0); o.lieT = -9; resolve(g, c, o, { ...v, k: S, unblock: 1, kd: 1, shot: 1 }); if (alive(o)) { o.kx = -c.face * Math.max(0, dist - 84) * 6.1; ev(g, "hauled", { c: o, by: c }); } } }
    else if (k === "call") { g.car = { x: c.face > 0 ? -160 : g.W + 160, dir: c.face, z: t ? t.z : c.z, by: c, hit: new Set(), t: 0 }; ev(g, "chariot", { c }); }
    return true;
  };
  const pull = (g, c, o) => { if (o.state === "dodge" && o.t < o.st.iframes) { ev(g, "evade", { c: o }); return; } const dist = Math.abs(o.x - c.x), D = clamp(dist - 74, 0, 210) / Math.sqrt(o.mass); if (o.mount) X.unhorse(g, o, 1, c); o.kx = Math.sign(c.x - o.x) * D * 6.2; o.guard = 0; if (o.state !== "floor") stagger(g, o, (0.72 + (c.st.mods.bash || 0) * 0.5) * (o.beast ? 0.7 : 1), "yank"); if (o.bound) o.bound.t -= 1.2; favor(g, c, 5); furor(c, 6); ev(g, "yank", { c, d: o }); };
  const loose = (g, o, why) => { const b = o.bound; if (!b) return; o.bound = null; if (b.by.rope === o) b.by.rope = null; ev(g, why === "cut" ? "cut" : "unbound", { c: o }); };
  /* one step of a shot. true: the engine's own net rules do not apply to it */
  X.shot = (g, n, dt) => {
    if (!n.kind) return false; n.t += dt; n.x += (n.face * n.sp + g.gust * 60) * dt; n.z += n.vz * dt; const land = (x) => { n.dead = 1; if (n.kind === "arrow" && !n.mv.free && !g.ring) (g.drops = g.drops || []).push({ x: clamp(x ?? n.x, 60, g.W - 60), z: clamp(n.z + (g.rnd() - 0.5) * 16, 14, g.D - 14), k: n.kind, face: n.face }); if (n.kind === "javelin") ev(g, "stick", { x: n.x, z: n.z, k: n.kind, face: n.face }); else if (n.kind === "arrow") ev(g, "stick", { x: n.x, z: n.z, k: "arrow", face: n.face, quiet: 1 }); };
    if (n.t > n.life || n.x < 20 || n.x > g.W - 20) { land(); return true; }
    for (const o of g.list) if (o.team !== n.a.team && alive(o) && !n.met.has(o) && Math.abs(o.x - n.x) < 30 && Math.abs(o.z - n.z) < (o.mount ? 44 : 32)) {
      n.met.add(o); if (o.state === "floor" || o.safe > 0) continue; if (GL.Feats.deflect(g, o, n)) { n.dead = 1; break; }
      if (n.kind === "noose") {
        if (o.state === "dodge" && o.t < o.st.iframes + 0.08) { ev(g, "evade", { c: o }); favor(g, o, 5); continue; } n.dead = 1; if (o.bound) break;
        const res = o.st.netRes || 0; if (res > 0.4 && g.rnd() < 0.35) { ev(g, "cut", { c: o }); break; } if (o.guard && o.face !== n.face && g.rnd() < 0.3) { ev(g, "slid", { c: o }); break; }
        o.bound = { by: n.a, t: n.a.st.noose.t * (1 - res * 0.6), max: n.a.st.noose.t }; n.a.rope = o; favor(g, n.a, 7); furor(n.a, 9); if (o.state === "attack" && !(o.mv && o.mv.armor)) stagger(g, o, 0.3, "yank"); ev(g, "noosed", { c: o, by: n.a }); break;
      }
      const gone = o.state === "dodge" && o.t < o.st.iframes, hp = o.hp; resolve(g, n.a, o, n.mv); if (gone) continue; n.dead = 1; if (n.kind === "arrow" && !n.mv.free && (o.hp === hp || g.rnd() < 0.55)) land(o.x + n.face * (20 + g.rnd() * 50)); break;
    }
    return true;
  };

  /* ---- everything that goes on by itself ---- */
  X.tick = (g, c, dt) => {
    if (c.beast && !c.bound) return; const s = c.st; c.openT = Math.max(0, (c.openT || 0) - dt); c.fresh = Math.max(0, (c.fresh || 0) - dt); c.was = c.state; if (c.marked && (c.marked.t -= dt) <= 0) c.marked = null;
    if (c.throwBy) { const a = c.throwBy; c.throwBy = null; if (c.mount) X.unhorse(g, c, 1, a === c ? null : a); }
    if (c.mount) { c.mount.hp -= (c.mount.max / 48) * dt; if (c.mount.hp <= 0 && c.state === "idle") { X.unhorse(g, c); ev(g, "enough", { c }); } }
    if (c.bound) { const b = c.bound, by = b.by, d = c.x - by.x; b.t -= dt * (s.cls === "scissor" ? 1.9 : 1); if (b.t <= 0 || !alive(by) || by.state === "floor" || c.state === "floor") loose(g, c); else if (s.shear && c.state === "attack" && c.mv.sw) { loose(g, c, "cut"); ev(g, "knack", { c, k: "cut" }); } else if (Math.abs(d) > by.st.noose.rng + 10) c.kx -= Math.sign(d) * 900 * dt; }
    if (c.rope && (!c.rope.bound || c.rope.bound.by !== c)) c.rope = null; if (c.state === "netted" && s.shear) c.netT -= dt * 0.6;
    if (s.cls === "provocator") { const t = c.tgt, near = t && Math.abs(t.x - c.x) < 132, v = c.ux * c.face, was = c.nerve; c.nerve = clamp(c.nerve + dt * (c.state === "dodge" || c.state === "floor" || v < -70 ? -0.9 : near ? 0.2 : -0.1), 0, 1); if (was < 1 && c.nerve >= 1) { ev(g, "knack", { c, k: "line" }); favor(g, c, 4); } }
    if (c.ammoMax && g.drops && c.state !== "floor" && c.ammo < c.ammoMax) for (const q of g.drops) if (Math.abs(q.x - c.x) < 30 && Math.abs(q.z - c.z) < 26) { q.dead = 1; c.ammo++; ev(g, "pick", { c }); break; }
    if (g.drops && g.drops.some((q) => q.dead)) g.drops = g.drops.filter((q) => !q.dead);
  };
  X.dodge = (g, c) => { if (c.bound) { c.bound.t -= 1; c.dvx *= 0.62; } };
  X.world = (g, dt) => {
    const L = g.loose; if (L) { L.t += dt; L.v = Math.min(420, L.v + 260 * dt); L.x += L.dir * L.v * dt; if (L.x < -260 || L.x > g.W + 260) g.loose = null; }
    const q = g.car; if (!q) return; q.t += dt; q.x += q.dir * 780 * dt; const c = q.by;
    for (const o of g.list) if (!q.hit.has(o) && alive(o) && Math.abs(o.x - (q.x + q.dir * 70)) < 74 && Math.abs(o.z - q.z) < 42) {
      if (o === c) { q.hit.add(o); if (c.jav < c.javMax) { c.jav = c.javMax; ev(g, "supply", { c }); } c.fresh = Math.max(c.fresh, 3); continue; } if (o.team === c.team) { q.hit.add(o); continue; } if (o.state === "dodge") { q.hit.add(o); ev(g, "evade", { c: o }); favor(g, o, 6); continue; }
      q.hit.add(o); o.lieT = -9; const f = c.face; c.face = q.dir; resolve(g, c, o, m("car", 0, 0, 0, 2.5 * c.st.spDmg, 1, 0, 120, 0, "bash", { unblock: 1, kd: 1, push: 150, shot: 1 })); c.face = f;
    }
    if (c && !q.fed && alive(c) && (q.x - c.x) * q.dir > 0) { q.fed = 1; if (c.jav < c.javMax) { c.jav = c.javMax; ev(g, "supply", { c }); } } if (q.x < -420 || q.x > g.W + 420) g.car = null;
  };
  /* a horse does not stop because somebody is standing there */
  X.ride = (g, a, b) => {
    const r = a.mount ? a : b.mount ? b : null; if (!r) return false; const o = r === a ? b : a, v = Math.abs(r.ux); if (v < 150 || r.team === o.team) return r.team === o.team || r.state === "attack"; const dir = Math.sign(r.ux); if ((o.x - r.x) * dir < -30) return true;
    if (!o.mount && g.t > (o.trod || 0) && o.safe <= 0) { o.trod = g.t + 1.7; const held = o.guard && o.face !== dir; o.kx += dir * (held ? 150 : 240) / Math.sqrt(o.mass); B.push(o, dir * (held ? 0.5 : 1)); if (!held && o.state !== "attack") stagger(g, o, 0.32, "trod"); if (held) r.ux *= 0.72; ev(g, "trample", { a: r, d: o, x: o.x, z: o.z, held }); }
    if (Math.abs(o.z - r.z) < 26) o.z += (o.z >= r.z ? 1 : -1) * 1.6; return true;
  };

  /* ================= thinking ================= */
  X.think = (g, c, dt, w, a, p, t) => {
    const S2 = c.st, rnd = g.rnd, dx = t.x - c.x, ad = Math.abs(dx), dz = t.z - c.z, dir = Math.sign(dx) || 1; if (a.tame) return false;
    if (c.mount) {
      if (!a.way) a.way = dir; const past = (c.x - t.x) * a.way; if (past > 250 + rnd() * 60 || (a.way > 0 ? c.x > g.W - 130 : c.x < 130)) a.way = -a.way; w.mx = a.way; const lane = t.z + (c.z >= t.z ? 20 : -20); w.mz = clamp((clamp(lane, 16, g.D - 16) - c.z) / 24, -1, 1);
      if (past > 30 || c.state !== "idle") return true; const v = Math.max(120, Math.abs(c.ux)), lead = S2.reach + v * 0.2; if (t.state === "floor") return true;
      if (c.furor >= S2.spCost && ad > 220 && ad < 520 && Math.abs(dz) < 34 && rnd() < dt * 3) { w.press = "special"; return true; } if (ad < 70 && v < 130 && c.mount.hp < c.mount.max * 0.35 && rnd() < dt * 4) { w.press = "bash"; return true; }
      if (Math.abs(dz) < 32 && c.stam > 18) { if (a.cd <= 0 && ad > lead + 90 && ad < lead + 190 && c.stam > 46 && rnd() < dt * 2.2) { w.press = "heavy"; a.cd = 2.4; return true; } if (a.cd <= 0 && ad < lead && ad > 26) { w.press = "light"; a.cd = 0.45 + rnd() * 0.4; return true; } }
      if (t.state === "attack" && t.st.pole && ad < t.st.reach + 60 && rnd() < dt * p.skill * 5) { w.press = "dodge"; w.mx = a.way; w.mz = c.z > g.D / 2 ? -1 : 1; } else if (t.state === "attack" && ad < t.st.reach + 40) w.block = 1; return true;
    }
    if (c.ammoMax) {
      X.ready(g, c, ad); if (c.hand && c.ammo > 0) { /* somebody is standing on your toes */ if (c.state === "idle" && c.stam > 22 && ad < 96 && rnd() < dt * (0.8 + p.skill * 1.4)) { w.press = rnd() < 0.6 ? "bash" : "dodge"; w.mx = -dir; w.mz = rnd() < 0.5 ? 0.6 : -0.6; return true; } return false; }
      if (c.hand) { const L = (g.drops || []).slice().sort((q, r) => Math.abs(q.x - c.x) - Math.abs(r.x - c.x)); const q = L.find((q) => Math.abs(q.x - t.x) > 80 || (q.x - c.x) * dir < 0); if (!q || ad < 110) return false; w.mx = clamp((q.x - c.x) / 20, -1, 1); w.mz = clamp((q.z - c.z) / 14, -1, 1); return true; }
      if (a.hold > 0) w.block = 1; const room = dir > 0 ? c.x : g.W - c.x, want = 300, far = Math.min(560, S2.reach); if (c.state === "attack") { if (c.mv && c.mv.move && ad < 340 && room > 130) w.mx = -dir; return true; }
      const danger = ad < 150; if (danger && c.stam > 26 && rnd() < dt * (1 + p.skill * 3 + (t.state === "attack" ? 3 : 0))) { w.press = "dodge"; w.mx = room < 170 ? dir : -dir; w.mz = c.z > g.D / 2 ? -1 : 1; return true; }
      if (c.furor >= S2.spCost && ad < 460 && ad > 120 && Math.abs(dz) < 60 && rnd() < dt * 1.2) { w.press = "special"; return true; }
      if (Math.abs(dz) < 70 && ad < far && ad > 96 && a.cd <= 0 && c.stam > 14 && t.state !== "floor") { const slow = t.guard || t.state === "stagger" || t.state === "netted" || ad > 330; w.press = c.stam > 34 && rnd() < (slow ? 0.45 : 0.14) ? "heavy" : "light"; a.cd = (ad < 200 ? 0.5 : 0.28) + (1 - p.aggro) * 0.45 + rnd() * 0.5; return true; }
      if (ad < want && room > 120) w.mx = -dir; else if (ad > far) w.mx = dir; else if (c.ammo < c.ammoMax * 0.5 && g.drops && g.drops.length) { const q = g.drops.find((q) => Math.abs(q.x - t.x) > 170); if (q) { w.mx = clamp((q.x - c.x) / 20, -1, 1); w.mz = clamp((q.z - c.z) / 14, -1, 1); return true; } } w.mz = room < 130 ? (c.z > g.D / 2 ? -1 : 1) : Math.abs(dz) > 50 ? Math.sign(dz) : a.strafe * 0.6; if ((c.z < 24 && a.strafe < 0) || (c.z > g.D - 24 && a.strafe > 0)) a.strafe *= -1; return true;
    }
    if (c.state !== "idle" || t.state === "dodge") return false;
    if (S2.noose) { if (c.rope) { if (ad > 110 && c.stam > 20 && rnd() < dt * (1.4 + p.trick * 2)) { w.press = "bash"; a.cd = 0; return true; } } else if (c.netCd <= 0 && c.stam > 26 && ad > 110 && ad < S2.noose.rng - 30 && Math.abs(dz) < 46 && t.state !== "floor" && rnd() < dt * (1 + p.trick * 2)) { w.press = "bash"; return true; } }
    if (c.jav > 0 && ad > 150 && ad < 470 && Math.abs(dz) < 50 && c.stam > 26 && t.state !== "floor" && a.cd < 0.5 && rnd() < dt * (0.7 + p.trick + (t.ammoMax ? 1 : 0))) { w.press = "bash"; a.cd = 0.3; return true; }
    if (c.furor >= S2.spCost && Math.abs(dz) < 60 && t.state !== "floor" && ((S2.cls === "essedarius" && ad < 520) || (S2.cls === "laquearius" && ad < 350 && ad > 90)) && rnd() < dt * (0.7 + p.trick)) { w.press = "special"; return true; }
    return false;
  };
  const LEAN = { provocator: { guard: 0.12, aggro: 0.14, dodge: -0.14, patience: -0.05, show: 0.14 }, eques: { aggro: 0.12, dodge: 0.08, show: 0.06 }, sagittarius: { dodge: 0.2, guard: -0.2, patience: 0.1 }, laquearius: { dodge: 0.2, guard: -0.2, trick: 0.25 }, essedarius: { aggro: 0.12, guard: 0.05 }, scissor: { aggro: 0.14, guard: 0.05, trick: 0.15 } };
  X.lean = (cls, b) => { for (const k in LEAN[cls] || {}) b[k] += LEAN[cls][k]; };
})(globalThis.GL);
