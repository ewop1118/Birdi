/* Birdi · components/stage.js
   The playing field: one 320×144 canvas, scaled up with crisp pixels.
   Built to run smoothly on low-power Chromebooks:
   - the background (sky, crowd, field, lines) is drawn once into an off-screen canvas;
   - sprites are pre-rendered once per colour scheme and stamped with drawImage;
   - the loop runs at full speed only while something moves, ~12 fps when idle, and stops in hidden tabs. */
window.B = window.B || {};
{
  const W = 320, H = 144;
  const SKY = 12, WALL = 38, FIELD_T = 41, FIELD_B = 130;
  let cv, g, bg = null, crowdB = null, worldW = W;
  let RM = false; // reduced motion

  /* ---------- Colour helpers ---------- */
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const toHex = (r, gg, b) => "#" + [r, gg, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const shade = (c, f) => { const [r, gg, b] = hex(c); return f < 0 ? toHex(r * (1 + f), gg * (1 + f), b * (1 + f)) : toHex(r + (255 - r) * f, gg + (255 - gg) * f, b + (255 - b) * f); };
  const lum = (c) => { const [r, gg, b] = hex(c); return (0.299 * r + 0.587 * gg + 0.114 * b) / 255; };

  /* ---------- 5×7 pixel font (original) ---------- */
  const GL = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    "!": [4, 4, 4, 4, 4, 0, 4], "?": [14, 17, 1, 2, 4, 0, 4], ".": [0, 0, 0, 0, 0, 12, 12], "'": [4, 4, 8, 0, 0, 0, 0],
    "-": [0, 0, 0, 31, 0, 0, 0], ":": [0, 12, 12, 0, 12, 12, 0], "/": [1, 1, 2, 4, 8, 16, 16], "+": [0, 4, 4, 31, 4, 4, 0],
    "&": [12, 18, 20, 8, 21, 18, 13], " ": [0, 0, 0, 0, 0, 0, 0],
  };
  const textCache = new Map();
  // Text → small canvas (with a 1px outline), cached.
  function textImg(str, color, outline = "#14101c", scale = 1) {
    str = String(str).toUpperCase();
    const key = str + color + outline + scale;
    if (textCache.has(key)) return textCache.get(key);
    const cw = 6, w = Math.max(1, str.length * cw - 1) + 2, h = 9;
    const c = document.createElement("canvas");
    c.width = w * scale; c.height = h * scale;
    const x = c.getContext("2d");
    const plot = (col, ox, oy) => {
      x.fillStyle = col;
      [...str].forEach((ch, i) => {
        const gl = GL[ch] || GL["?"];
        for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) if (gl[r] & (16 >> b)) x.fillRect((1 + i * cw + b + ox) * scale, (1 + r + oy) * scale, scale, scale);
      });
    };
    if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) plot(outline, ox, oy);
    plot(color, 0, 0);
    if (textCache.size > 300) textCache.clear();
    textCache.set(key, c);
    return c;
  }

  /* ---------- Sprites: one string per row, one letter per pixel ("." = empty) ---------- */
  const TOP = ["....oooo....", "...ohhhhoo..", "..ohhsshhho.", "..ohhhhhffo.", "..ohhhhkkfo.", "..oHhhhkKfo.", "...ooookoo..", "..ojjjjjjo..", ".ojjjnnjjjo.", ".okjjnnjjko.", ".oKJjjjjJKo.", "..otttttto.."];
  const SPR = {
    stand: [...TOP, "..opppPPpo..", "..opPo.oPpo.", "..ocoo.ooco.", ".occo...occo"],
    run1: [...TOP, "..opppPPpo..", ".opPo...oPpo", "occo.....oco", "oo........oo"],
    run2: [...TOP, "..opppPPpo..", "...opPPpo...", "...ocoooc...", "..occo.occ.."],
    football: [".ooooo.", "obwwwbo", "oBbbbBo", ".ooooo."],
    basketball: [".oooo.", "oaAaao", "oAAAAo", "oaAaao", ".oooo."],
    soccer: [".ooo.", "owdwo", "odwdo", "owdwo", ".ooo."],
    lacrosse: [".oo.", "oyyo", "oyyo", ".oo."],
    baseball: [".oo.", "owro", "orwo", ".oo."],
    golfball: ["ww", "ww"],
    flag: ["rrrr..", "rrrrrr", "rrrr..", "l.....", "l.....", "l.....", "l.....", "l.....", "l.....", "l.....", "l.....", "l....."],
    tree: ["...y...", "..ggg..", ".ggrgg.", "..ggg..", ".grggg.", "ggggrgg", "...t...", "...t..."],
    snowman: ["..www..", ".wkwkw.", "..wnw..", ".wwwww.", "wwwkwww", "wwwwwww", ".wwwww."],
    ghost: ["..www...", ".wwwww..", "wwkwkww.", "wwwwwww.", "wwwkwww.", "wwwwwww.", "wwwwwww.", "w.ww.w.."],
    pumpkin: ["...gg...", "..aaaa..", ".aaaaaa.", "aakaakaa", "aaaaaaaa", "aakkkkaa", ".aaaaaa.", "..aaaa.."],
    fan: ["..kk..", ".kkkk.", "..ss..", ".jjjj.", "jjjjjj", "j.jj.j", ".o..o."],
    kbd: ["oooooooooooo", "owwowwowwowo", "oooooooooooo", "owowwowwowwo", "oooooooooooo", "owwwwwwwwwwo", "oooooooooooo"],
    target: ["...oooooo...", "..orrrrrro..", ".orrwwwwrro.", "orrwwrrwwrro", "orwwrrrrwwro", "orwrrnnrrwro", "orwrrnnrrwro", "orwwrrrrwwro", "orrwwrrwwrro", ".orrwwwwrro.", "..orrrrrro..", "...oooooo..."],
    star: [".....oo.....", ".....yo.....", "....oyyo....", "oooooyyooooo", "oyyyyyyyyyyo", ".oyyyyyyyyo.", "..oyyyyyyo..", "..oyyyyyyo..", ".oyyyooyyyo.", ".oyyo..oyyo.", "oyoo....ooyo", "oo........oo"],
    trophy: ["..oooooooo..", "oooyyyyyyooo", "oyoyyyyyyoyo", "oyoyywyyyoyo", ".ooyywyyyoo.", "...oyyyyo...", "....oyyo....", ".....oo.....", "....oyyo....", "...oooooo...", "..oyyyyyyo..", "..oooooooo.."],
  };
  const BASE_PAL = { o: "#14101c", w: "#ffffff", b: "#8a4b22", B: "#5a2c10", a: "#f08a24", A: "#9a4a08", d: "#222", r: "#d8303a", l: "#d9d9d9", g: "#2f8a33", y: "#ffd84a", t: "#6b4226", k: "#1b1b1b", n: "#ff8a1e", s: "#f0b07a" };
  const sprCache = new Map(), palKeys = new WeakMap();
  const EMPTY = {};
  function sprImg(name, pal = EMPTY) {
    let pk = palKeys.get(pal);
    if (pk === undefined) { pk = JSON.stringify(pal); palKeys.set(pal, pk); }
    const key = name + pk;
    if (sprCache.has(key)) return sprCache.get(key);
    const rows = SPR[name], c = document.createElement("canvas");
    c.width = rows[0].length; c.height = rows.length;
    const x = c.getContext("2d");
    const P = { ...BASE_PAL, ...pal };
    rows.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch !== "." && P[ch]) { x.fillStyle = P[ch]; x.fillRect(xx, yy, 1, 1); } }));
    if (sprCache.size > 400) sprCache.clear();
    sprCache.set(key, c);
    return c;
  }
  // Data URL for using a sprite in the page (menus, badges, setup previews).
  function sprURL(name, pal, scale = 4) {
    const s = sprImg(name, pal), c = document.createElement("canvas");
    c.width = s.width * scale; c.height = s.height * scale;
    const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
    x.drawImage(s, 0, 0, c.width, c.height);
    return c.toDataURL();
  }

  /* ---------- Team colours → sprite palettes ---------- */
  // Crowd, teammates and opponents use the realistic tones; your player uses the tone you picked (js/skins.js).
  const SKINS = B.SKIN_TONES.filter((t) => t.kind === "real").map((t) => t.hex);
  let TEAM = { team: "birdi", city: "Hometown", c1: "#d23a2a", c2: "#f2c14e", celeb: "spike", skin: "#E0A579" };
  let THEME = null;
  function playerPal(kind, i = 0) {
    const helmet = SPORT === "football" || SPORT === "lacrosse", pads = SPORT === "football";
    const opp = kind === "opp";
    const j = opp ? THEME.pal.oppJersey : TEAM.c1, t = opp ? THEME.pal.oppTrim : TEAM.c2;
    const skin = kind === "me" ? B.skinHex(TEAM.skin) : SKINS[(i * 3 + 2) % SKINS.length];
    const hair = ["#2a1a10", "#5a3418", "#1b1b1b", "#8a5a2b"][i % 4];
    return {
      h: helmet ? j : hair, H: helmet ? shade(j, -0.35) : shade(hair, -0.3), s: helmet ? t : hair, f: helmet ? "#c9c9d1" : skin,
      k: skin, K: shade(skin, -0.2), j, J: shade(j, -0.3), t, n: lum(j) > 0.6 ? "#14101c" : "#ffffff",
      p: pads ? (lum(t) > 0.5 ? t : "#ece7da") : shade(t, -0.1), P: pads ? shade(lum(t) > 0.5 ? t : "#ece7da", -0.25) : shade(t, -0.35), c: "#1d1d24",
    };
  }

  /* ---------- Tweens, timers, particles ---------- */
  const tweens = [];
  const ease = { lin: (t) => t, out: (t) => 1 - (1 - t) * (1 - t), in: (t) => t * t, inout: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)) };
  function tween(o, to, ms, e = "inout") {
    return new Promise((res) => {
      if (RM || ms <= 0) { Object.assign(o, to); return res(); }
      const from = {};
      for (const k in to) from[k] = o[k];
      tweens.push({ o, from, to, ms, t: 0, e: ease[e] || ease.inout, res });
      kick();
    });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, RM ? Math.min(ms, 120) : ms));
  let parts = [];
  function burst(x, y, n, colors, { speed = 1.6, grav = 0.05, life = 50, screen = false, size = 1 } = {}) {
    if (RM) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, grav, life: life * (0.6 + Math.random() * 0.6), max: life, c: colors[i % colors.length], screen, size });
    }
    kick();
  }
  function confetti(n = 80) {
    if (RM) return;
    const cols = [TEAM.c1, TEAM.c2, "#ffffff", "#ffd84a", "#7fe0ff", "#ff7ab6"];
    for (let i = 0; i < n; i++) parts.push({ x: Math.random() * W, y: -Math.random() * 60, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.8, grav: 0.004, life: 220, max: 220, c: cols[i % cols.length], screen: true, size: 2, flutter: Math.random() * 6 });
    kick();
  }
  async function fireworks(k = 4) {
    if (RM) return;
    const cols = [[TEAM.c1, "#ffffff"], [TEAM.c2, "#ffd84a"], ["#7fe0ff", "#ffffff"], ["#ff7ab6", "#ffd84a"]];
    for (let i = 0; i < k; i++) {
      const x = 40 + Math.random() * (W - 80), y = 10 + Math.random() * 30;
      burst(x, y, 26, cols[i % cols.length], { speed: 1.4, grav: 0.02, life: 45, screen: true });
      B.sfx.play("pop");
      await wait(260);
    }
  }

  /* ---------- Stage state ---------- */
  let SPORT = "football", ST = null;
  let cam = { x: 0, tx: 0, follow: null }, shakeT = 0;
  let actors = [], ball = null, banners = [], pops = [];
  let crowd = { cheer: 0, wave: -1 }, chains = { a: 0, b: 0 };
  let flakes = [];

  const actor = (o) => ({ spr: "stand", pal: playerPal("me"), x: 0, y: 100, flip: false, run: false, rot: 0, sy: 0, vis: true, ...o });

  /* ---------- Background (drawn once per scene) ---------- */
  function rngFor(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function drawSkyAndStands(x, w) {
    const P = THEME.pal;
    P.sky.forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 3, w, 3); });
    // dither between sky bands
    for (let i = 1; i < P.sky.length; i++) { x.fillStyle = P.sky[i]; for (let px = (i % 2); px < w; px += 2) x.fillRect(px, i * 3 - 1, 1, 1); }
    const r = rngFor(7);
    if (THEME.ambient === "night") {
      x.fillStyle = "#fff7d6";
      for (let i = 0; i < w / 6; i++) x.fillRect(Math.floor(r() * w), Math.floor(r() * 11), 1, 1);
      for (let mx = 40; mx < w; mx += 420) { x.fillStyle = "#ffe9a8"; x.fillRect(mx, 2, 6, 6); x.fillRect(mx - 1, 3, 8, 4); x.fillStyle = P.sky[0]; x.fillRect(mx + 3, 2, 4, 4); }
    } else {
      x.fillStyle = THEME.ambient === "snow" ? "#e6edf5" : "#ffffff";
      for (let cx = 20; cx < w; cx += 90 + Math.floor(r() * 60)) { const cy = 2 + Math.floor(r() * 5); x.fillRect(cx, cy + 2, 18, 3); x.fillRect(cx + 4, cy, 9, 3); x.fillRect(cx + 12, cy + 1, 4, 2); }
    }
    // stands: stepped tiers
    for (let yy = SKY; yy < WALL; yy++) { x.fillStyle = P.stands[(yy >> 2) % 2]; x.fillRect(0, yy, w, 1); }
    // light towers
    for (let lx = 60; lx < w; lx += 240) { x.fillStyle = "#555a6a"; x.fillRect(lx, 0, 1, WALL); x.fillStyle = "#fff6c8"; x.fillRect(lx - 3, 0, 7, 3); }
    // wall with team stripe
    x.fillStyle = shade(TEAM.c1, -0.45); x.fillRect(0, WALL, w, 3);
    x.fillStyle = TEAM.c2; x.fillRect(0, WALL + 1, w, 1);
  }
  // People in the stands; frame B = everyone up, arms raised.
  function drawCrowd(x, w, up) {
    const P = THEME.pal, r = rngFor(11);
    for (let row = 0; row < 6; row++) {
      const yy = SKY + 2 + row * 4;
      for (let px = (row % 2) * 2; px < w; px += 4) {
        if (r() < 0.08) continue;
        const shirt = P.crowd[Math.floor(r() * P.crowd.length)];
        const skin = SKINS[Math.floor(r() * SKINS.length)];
        const ghost = P.ghosts && r() < 0.05;
        const dy = up ? -1 : 0;
        x.fillStyle = ghost ? "#f2f2f2" : skin; x.fillRect(px, yy + dy, 2, 2);
        x.fillStyle = ghost ? "#f2f2f2" : shirt; x.fillRect(px, yy + 2 + dy, 2, 2);
        if (up) { x.fillRect(px - 1, yy - 2, 1, 2); x.fillRect(px + 2, yy - 2, 1, 2); }
      }
    }
  }
  function sideline(x, w, y) {
    const P = THEME.pal;
    x.fillStyle = shade(P.grass[1], -0.25); x.fillRect(0, y, w, H - y);
    x.fillStyle = P.line; x.fillRect(0, y, w, 1);
    const side = THEME.side;
    for (let px = 30, i = 0; px < w; px += 52, i++) {
      const n = side[i % side.length];
      const img = sprImg(n, n === "fan" ? { j: i % 2 ? TEAM.c1 : TEAM.c2, k: ["#2a1a10", "#5a3418", "#1b1b1b"][i % 3], s: SKINS[(i * 2) % SKINS.length] } : {});
      x.drawImage(img, px, H - img.height - 1);
    }
  }
  function buildBG() {
    const P = THEME.pal;
    bg = document.createElement("canvas"); bg.width = worldW; bg.height = H;
    crowdB = document.createElement("canvas"); crowdB.width = worldW; crowdB.height = WALL;
    const x = bg.getContext("2d");
    drawSkyAndStands(x, worldW);
    drawCrowd(x, worldW, false);
    const cb = crowdB.getContext("2d");
    drawSkyAndStands(cb, worldW);
    drawCrowd(cb, worldW, true);
    const r = rngFor(3);
    const grassDots = (x0, w0, y0, h0) => { x.fillStyle = P.grassDot; for (let i = 0; i < (w0 * h0) / 40; i++) x.fillRect(x0 + Math.floor(r() * w0), y0 + Math.floor(r() * h0), 1, 1); };

    if (SPORT === "football") {
      const Y = 8; // px per yard
      for (let yd = 0; yd < 120; yd += 5) { x.fillStyle = P.grass[(yd / 5) % 2]; x.fillRect(yd * Y, FIELD_T, 5 * Y, FIELD_B - FIELD_T); }
      grassDots(0, worldW, FIELD_T, FIELD_B - FIELD_T);
      // end zones in team colours
      const ez = (x0, fill, ink, label) => {
        x.fillStyle = fill; x.fillRect(x0, FIELD_T, 10 * Y, FIELD_B - FIELD_T);
        if (P.candy) { x.fillStyle = "#ffffff"; for (let d = -100; d < 120; d += 8) for (let k = 0; k < 3; k++) for (let yy = FIELD_T; yy < FIELD_B; yy++) { const px = x0 + d + (yy - FIELD_T) + k; if (px >= x0 && px < x0 + 10 * Y) x.fillRect(px, yy, 1, 1); } }
        const t = textImg(label.slice(0, 14), ink, lum(ink) > 0.5 ? "#14101c" : "#ffffff", 1);
        x.save(); x.translate(x0 + 40, (FIELD_T + FIELD_B) / 2); x.rotate(-Math.PI / 2); x.drawImage(t, -Math.floor(t.width / 2), -4); x.restore();
      };
      ez(0, TEAM.c1, TEAM.c2, TEAM.team || "HOME");
      ez(110 * Y, TEAM.c2, TEAM.c1, TEAM.city || "BIRDI");
      // yard lines, hashes, numbers
      x.fillStyle = P.line;
      for (let yd = 10; yd <= 110; yd += 5) x.fillRect(yd * Y, FIELD_T, yd % 10 === 0 ? 1 : 1, FIELD_B - FIELD_T);
      for (let yd = 11; yd < 110; yd++) if (yd % 5) { x.fillRect(yd * Y, 70, 1, 2); x.fillRect(yd * Y, 100, 1, 2); x.fillRect(yd * Y, FIELD_T + 1, 1, 2); x.fillRect(yd * Y, FIELD_B - 3, 1, 2); }
      x.fillRect(0, FIELD_T, worldW, 1); x.fillRect(0, FIELD_B - 1, worldW, 1);
      for (let yd = 20; yd <= 100; yd += 10) {
        const n = yd - 10 <= 50 ? yd - 10 : 110 - yd;
        const t = textImg(String(n), P.line, null, 1);
        x.drawImage(t, yd * Y - Math.floor(t.width / 2), FIELD_T + 6);
        x.drawImage(t, yd * Y - Math.floor(t.width / 2), FIELD_B - 15);
      }
      // goal posts
      for (const gx of [3, worldW - 4]) { x.fillStyle = "#ffd84a"; x.fillRect(gx, 70, 1, 32); x.fillRect(gx - 1, 70, 3, 1); x.fillRect(gx - 1, 101, 3, 1); x.fillStyle = "#b89a20"; x.fillRect(gx + 1, 86, 2, 6); }
      sideline(x, worldW, FIELD_B);
    } else if (SPORT === "basketball") {
      // Full court: wood planks, both keys, free-throw circles, three-point arcs, half-court line
      // and center circle. The hoops (backboard, rim, net) are drawn live so the net can swish.
      for (let yy = FIELD_T; yy < H; yy++) { x.fillStyle = P.wood[Math.floor((yy - FIELD_T) / 3) % 3]; x.fillRect(0, yy, W, 1); }
      x.fillStyle = shade(P.wood[2], -0.18);
      for (let row = 0; row * 3 + FIELD_T < H; row++) { const yy = FIELD_T + row * 3; x.fillRect(0, yy, W, 1); for (let px = (row * 37) % 48; px < W; px += 48) x.fillRect(px, yy, 1, 3); }
      const L = 6, R = 313, T = 46, Bt = 137, CY = 92;
      x.fillStyle = shade(TEAM.c1, -0.1); x.fillRect(264, 74, R - 264, 36); x.fillRect(L + 1, 74, 56 - L - 1, 36);
      x.fillStyle = "#fff6e0";
      const box = (x0, y0, w0, h0) => { x.fillRect(x0, y0, w0, 1); x.fillRect(x0, y0 + h0 - 1, w0, 1); x.fillRect(x0, y0, 1, h0); x.fillRect(x0 + w0 - 1, y0, 1, h0); };
      box(L, T, R - L + 1, Bt - T + 1);
      box(264, 74, R - 264 + 1, 36); box(L, 74, 56 - L + 1, 36);
      x.fillRect(160, T, 1, Bt - T);
      const ring = (cx, cy, rx, ry, a0, a1, step, dash) => { for (let a = a0; a <= a1; a += step) { if (dash && Math.floor(a / step) % 2) continue; const rd = (a * Math.PI) / 180; x.fillRect(Math.round(cx + Math.cos(rd) * rx), Math.round(cy + Math.sin(rd) * ry), 1, 1); } };
      ring(160, CY, 14, 14, 0, 360, 3);
      x.fillStyle = TEAM.c1; for (let yy = -9; yy <= 9; yy++) { const hw = Math.round(Math.sqrt(81 - yy * yy)); x.fillRect(160 - hw, CY + yy, hw * 2 + 1, 1); }
      x.fillStyle = "#fff6e0";
      // free-throw circles: solid half facing mid-court, dashed half inside the key
      ring(264, CY, 18, 18, 90, 270, 4); ring(264, CY, 18, 18, -90, 90, 4, true);
      ring(56, CY, 18, 18, -90, 90, 4); ring(56, CY, 18, 18, 90, 270, 4, true);
      // three-point arcs
      ring(304, CY, 96, 44, 90, 270, 2); ring(16, CY, 96, 44, -90, 90, 2);
      const t = textImg(TEAM.team.slice(0, 10), TEAM.c2, shade(TEAM.c1, -0.4), 1);
      x.drawImage(t, 160 - Math.floor(t.width / 2), 112);
      sideline(x, W, 138);
    } else if (SPORT === "baseball") {
      for (let px = 0; px < W; px += 16) { x.fillStyle = P.grass[(px / 16) % 2]; x.fillRect(px, FIELD_T, 16, H - FIELD_T); }
      grassDots(0, W, FIELD_T, H - FIELD_T);
      // warning track & foul lines
      x.fillStyle = P.dirt[1]; x.fillRect(0, FIELD_T, W, 4);
      // infield dirt diamond through home, 1B, 2B and 3B, with the infield grass inside
      x.fillStyle = P.dirt[0];
      for (let yy = 56; yy < 141; yy++) { const half = yy <= 98 ? ((yy - 56) * 55) / 42 : ((141 - yy) * 55) / 43 + 6; x.fillRect(Math.round(160 - half), yy, Math.round(half * 2), 1); }
      x.fillStyle = P.grass[0];
      for (let yy = 74; yy < 128; yy++) { const half = yy <= 100 ? ((yy - 74) * 30) / 26 : ((128 - yy) * 30) / 28; x.fillRect(Math.round(160 - half), yy, Math.round(half * 2), 1); }
      // pitcher's mound with the rubber
      x.fillStyle = P.dirt[0]; for (let yy = -4; yy <= 4; yy++) { const hw = Math.round(9 * Math.sqrt(1 - (yy * yy) / 16)); x.fillRect(160 - hw, 92 + yy, hw * 2, 1); }
      x.fillStyle = shade(P.dirt[0], 0.12); x.fillRect(155, 90, 10, 3);
      x.fillStyle = "#ffffff"; x.fillRect(158, 91, 4, 1);
      x.fillStyle = P.line;
      for (let i = 0; i < 94; i++) { x.fillRect(Math.round(160 - i * 1.125), 138 - i, 1, 1); x.fillRect(Math.round(160 + i * 1.125), 138 - i, 1, 1); }
      for (const [bx, by] of [[205, 98], [160, 66], [115, 98]]) x.fillRect(bx - 2, by - 2, 4, 4);
      x.fillRect(158, 134, 4, 3);
      sideline(x, W, 141);
    } else if (SPORT === "soccer") {
      // Full pitch: halfway line and center circle, a box and goal with a net at each end.
      for (let px = 0; px < W; px += 20) { x.fillStyle = P.grass[(px / 20) % 2]; x.fillRect(px, FIELD_T, 20, H - FIELD_T); }
      grassDots(0, W, FIELD_T, H - FIELD_T);
      x.fillStyle = P.line;
      const box = (x0, y0, w0, h0) => { x.fillRect(x0, y0, w0, 1); x.fillRect(x0, y0 + h0 - 1, w0, 1); x.fillRect(x0, y0, 1, h0); x.fillRect(x0 + w0 - 1, y0, 1, h0); };
      box(6, 46, 306, 90); box(262, 66, 50, 50); box(292, 80, 20, 22); box(6, 66, 50, 50); box(6, 80, 20, 22);
      x.fillRect(159, 46, 1, 90);
      for (let a = 0; a < 360; a += 4) { const rd = (a * Math.PI) / 180; x.fillRect(Math.round(159 + Math.cos(rd) * 16), Math.round(91 + Math.sin(rd) * 16), 1, 1); }
      x.fillRect(158, 90, 3, 3);
      const goal = (gx, dir) => {
        x.fillStyle = "#ffffff"; x.fillRect(gx, 80, 1, 22); x.fillRect(Math.min(gx, gx + dir * 6), 80, 6, 1); x.fillRect(Math.min(gx, gx + dir * 6), 101, 6, 1);
        x.fillStyle = "rgba(255,255,255,.5)";
        for (let yy = 82; yy < 101; yy += 2) x.fillRect(Math.min(gx + dir, gx + dir * 5), yy, 5, 1);
        for (let k = 2; k < 6; k += 2) x.fillRect(gx + dir * k, 81, 1, 20);
      };
      goal(312, 1); goal(6, -1);
      sideline(x, W, 138);
    } else if (SPORT === "lacrosse") {
      // Lacrosse: mowing stripes across the field, the midline with its faceoff X and wing lines,
      // restraining lines and attack boxes, and a goal set in from each end line inside a round crease.
      for (let yy = FIELD_T; yy < H; yy += 6) { x.fillStyle = P.grass[((yy - FIELD_T) / 6) % 2]; x.fillRect(0, yy, W, 6); }
      grassDots(0, W, FIELD_T, H - FIELD_T);
      const box = (x0, y0, w0, h0) => { x.fillRect(x0, y0, w0, 1); x.fillRect(x0, y0 + h0 - 1, w0, 1); x.fillRect(x0, y0, 1, h0); x.fillRect(x0 + w0 - 1, y0, 1, h0); };
      const ell = (cx, cy, rx, ry, c) => { x.fillStyle = c; for (let yy = -ry; yy <= ry; yy++) { const hw = Math.round(rx * Math.sqrt(1 - (yy * yy) / (ry * ry))); x.fillRect(cx - hw, cy + yy, hw * 2 + 1, 1); } };
      ell(285, 92, 11, 9, shade(P.grass[0], 0.1)); ell(35, 92, 11, 9, shade(P.grass[0], 0.1));
      x.fillStyle = P.line;
      box(6, 46, 306, 90);
      x.fillRect(159, 46, 1, 90);
      for (let k = -2; k <= 2; k++) { x.fillRect(159 + k, 91 + k, 1, 1); x.fillRect(159 + k, 91 - k, 1, 1); }
      x.fillRect(146, 56, 27, 1); x.fillRect(146, 126, 27, 1);           // wing lines
      x.fillRect(215, 46, 1, 90); x.fillRect(104, 46, 1, 90);            // restraining lines
      x.fillRect(215, 56, 97, 1); x.fillRect(215, 126, 97, 1);           // attack boxes
      x.fillRect(6, 56, 99, 1); x.fillRect(6, 126, 99, 1);
      for (const cx of [285, 35]) for (let a = 0; a < 360; a += 6) { const rd = (a * Math.PI) / 180; x.fillRect(Math.round(cx + Math.cos(rd) * 11), Math.round(92 + Math.sin(rd) * 9), 1, 1); }
      // goals: orange pipes with a pyramid net behind
      const goal = (gx, dir) => {
        x.fillStyle = "rgba(255,255,255,.55)";
        for (let k = 1; k <= 7; k++) { const half = Math.round(6 * (1 - k / 8)); for (let yy = 92 - half; yy <= 92 + half; yy += 2) x.fillRect(gx + dir * k, yy, 1, 1); }
        x.fillStyle = "#ff7a1a"; x.fillRect(gx, 86, 1, 13); x.fillRect(Math.min(gx, gx + dir * 7), 92, 7, 1);
        for (let k = 0; k < 7; k++) { x.fillRect(gx + dir * k, 86 + Math.round(k * 0.85), 1, 1); x.fillRect(gx + dir * k, 98 - Math.round(k * 0.85), 1, 1); }
      };
      goal(285, 1); goal(35, -1);
      sideline(x, W, 138);
    } else if (SPORT === "golf") {
      x.fillStyle = P.rough[0]; x.fillRect(0, FIELD_T, W, H - FIELD_T);
      x.fillStyle = P.rough[1]; for (let i = 0; i < 300; i++) x.fillRect(Math.floor(r() * W), FIELD_T + Math.floor(r() * (H - FIELD_T)), 1, 2);
      // fairway (wavy band)
      x.fillStyle = P.grass[0];
      for (let px = 6; px < 290; px++) { const top = 70 + Math.round(Math.sin(px / 30) * 6), bot = 108 + Math.round(Math.cos(px / 26) * 5); x.fillRect(px, top, 1, bot - top); }
      x.fillStyle = P.grass[1]; for (let px = 10; px < 285; px += 12) x.fillRect(px, 72, 6, 34);
      const ell = (cx, cy, rx, ry, c) => { x.fillStyle = c; for (let yy = -ry; yy <= ry; yy++) { const hw = Math.round(rx * Math.sqrt(1 - (yy * yy) / (ry * ry))); x.fillRect(cx - hw, cy + yy, hw * 2, 1); } };
      ell(150, 120, 26, 8, P.water[0]); ell(150, 118, 18, 4, P.water[1]);
      ell(236, 64, 12, 5, P.sand[0]); ell(110, 64, 10, 4, P.sand[0]);
      ell(290, 90, 22, 15, P.grass[1]); ell(290, 90, 20, 13, shade(P.grass[0], 0.12));
      x.fillStyle = "#111"; x.fillRect(291, 92, 5, 2); x.fillRect(292, 91, 3, 1); x.fillStyle = "#3a3a3a"; x.fillRect(292, 94, 3, 1);
      x.fillStyle = "#d9d9d9"; x.fillRect(16, 86, 6, 4);
      for (const d of [100, 200, 300, 400]) { const px = Math.round(20 + ((540 - d) / 540) * 272); const t = textImg(String(d), P.line, null, 1); x.drawImage(t, px - Math.floor(t.width / 2), 47); }
      sideline(x, W, 140);
    }
  }

  /* ---------- Scenes: place actors from the game state ---------- */
  const FB = { X: (yl) => (10 + yl) * 8 };
  const BASES = [[160, 136], [205, 98], [160, 66], [115, 98]]; // home, 1B, 2B, 3B
  const GX = (left) => Math.round(20 + ((540 - left) / 540) * 272);
  // Soccer and lacrosse: six a side on a full field. PX maps the ball position (0–100) to pixels;
  // S = where your five outfield players stand around the ball; M = how tight defenders mark.
  const FD = {
    soccer: { PX: (x) => 10 + x * 2.98, goal: 311, gk: 301, own: 18, top: 82, bot: 100, max: 296, ball: "soccer", S: [[0, 92], [-36, 62], [-36, 122], [30, 70], [30, 114]], M: [19, -5] },
    lacrosse: { PX: (x) => 36 + x * 2.48, goal: 285, gk: 278, own: 42, top: 86, bot: 98, max: 300, ball: "lacrosse", S: [[0, 92], [-30, 68], [-30, 120], [30, 66], [30, 126]], M: [17, -5] },
  };
  // Basketball: point guard, right wing, high post, left wing, corner; and where the ball handler shoots from.
  const BKO = [[172, 96], [224, 124], [258, 72], [222, 58], [298, 132]];
  const BKS = { 3: [258, 82], 4: [286, 104] };
  const BALLS = { football: "football", basketball: "basketball", baseball: "baseball", soccer: "soccer", lacrosse: "lacrosse", golf: "golfball" };
  let carrier = null; // who has the ball (soccer, lacrosse, basketball)
  const mates = () => actors.filter((a) => a.slot !== undefined).sort((a, b) => a.slot - b.slot);
  function slots(px, ri) {
    const F = FD[SPORT], ax = px - F.S[ri][0];
    return F.S.map(([dx, y]) => [Math.max(22, Math.min(F.max, ax + dx)), y]);
  }
  // Where the ball sits (bottom centre of its sprite) when this player has it.
  function held(a) {
    const d = a.flip ? -1 : 1;
    if (SPORT === "soccer") return [a.x + d * 6, a.y + 1];
    if (SPORT === "lacrosse") return [a.x + d * 7, a.y - 16];
    return [a.x + d * 5, a.y - 5];
  }
  // Two lines of six or five players marked man to man by the other team.
  function addTeams(pos, me, mdx, mdy) {
    const team = pos.map(([x0, y0], i) => (i === 0 ? Object.assign(me, { role: "me", slot: 0, x: x0, y: y0 }) : actor({ role: "mate", slot: i, pal: playerPal("mate", i), x: x0, y: y0 })));
    team.slice(1).forEach((a) => actors.push(a));
    team.forEach((m, i) => actors.push(actor({ role: "def", pal: playerPal("opp", i), x: Math.min(306, m.x + mdx), y: m.y + mdy, flip: true, mark: m, mdx, mdy })));
    return team;
  }
  function bkHome(spot) {
    const P = BKO.map((p) => [...p]);
    if (spot >= 3) { P[0] = [...BKS[spot]]; P[2] = [280, 58]; }
    return P;
  }

  function setScene(sport, state, team, themeId) {
    for (const tw of tweens.splice(0)) tw.res(); // finish anything left over from the last game
    cam.follow = null;
    SPORT = sport; ST = JSON.parse(JSON.stringify(state));
    if (team) TEAM = { ...TEAM, ...team };
    THEME = B.themes.list[themeId] || B.themes.current();
    worldW = sport === "football" ? 960 : W;
    buildBG();
    actors = []; ball = null; banners = []; pops = []; parts = []; carrier = null;
    const me = actor({ pal: playerPal("me"), hasBall: true });
    if (sport === "football") {
      const b = FB.X(state.yl);
      for (let i = 0; i < 3; i++) actors.push(actor({ role: "line", i, pal: playerPal("mate", i), x: b - 6, y: 80 + i * 13 }));
      for (let i = 0; i < 3; i++) actors.push(actor({ role: "def", i, pal: playerPal("opp", i + 2), x: b + 12, y: 80 + i * 13, flip: true }));
      actors.push(actor({ role: "lb", pal: playerPal("opp", 4), x: b + 40, y: 98, flip: true }));
      Object.assign(me, { role: "me", x: b - 24, y: 100 });
      chains = { a: FB.X(state.series ?? state.yl), b: FB.X(state.fd) };
      cam.x = cam.tx = clampCam(b - 120);
    } else if (sport === "basketball") {
      const spot = Math.max(1, Math.min(4, state.spot || 1));
      const team = addTeams(bkHome(spot), me, 13, -4);
      me.hasBall = spot !== 2;
      carrier = spot === 2 ? team[1] : me;
      carrier.hasBall = true;
      cam.x = cam.tx = 0;
    } else if (sport === "baseball") {
      Object.assign(me, { role: "me", x: 150, y: 140, hasBall: false });
      actors.push(actor({ role: "pitch", pal: playerPal("opp", 1), x: 160, y: 96, flip: true }));
      actors.push(actor({ role: "f", pal: playerPal("opp", 2), x: 186, y: 76, flip: true }));
      actors.push(actor({ role: "f", pal: playerPal("opp", 3), x: 80, y: 60, flip: false }));
      actors.push(actor({ role: "f", pal: playerPal("opp", 0), x: 250, y: 56, flip: true }));
      state.bases.forEach((on, i) => { if (on) actors.push(actor({ role: "run", base: i + 1, pal: playerPal("mate", i), x: BASES[i + 1][0], y: BASES[i + 1][1] + 2 })); });
      cam.x = cam.tx = 0;
    } else if (sport === "soccer" || sport === "lacrosse") {
      const F = FD[sport], lax = sport === "lacrosse";
      addTeams(slots(F.PX(state.x ?? 40), 0), me, F.M[0], F.M[1]);
      const gkPal = lax ? { ...playerPal("opp", 5), j: shade(THEME.pal.oppJersey, -0.35), h: shade(THEME.pal.oppJersey, -0.35) } : { ...playerPal("opp", 5), j: "#ffd84a", J: "#c8a420" };
      actors.push(actor({ role: "keeper", big: lax, pal: gkPal, x: F.gk, y: 92, flip: true, homeX: F.gk, trackY: [F.top + 4, F.bot] }));
      actors.push(actor({ role: "gk0", big: lax, pal: lax ? { ...playerPal("mate", 5), j: shade(TEAM.c1, -0.35), h: shade(TEAM.c1, -0.35) } : { ...playerPal("mate", 5), j: "#7fe0ff", J: "#3a9ac0" }, x: F.own, y: 92 }));
      carrier = me;
      cam.x = cam.tx = 0;
    } else if (sport === "golf") {
      Object.assign(me, { role: "me", x: GX(state.left) - 6, y: 92, hasBall: false });
      actors.push(actor({ role: "flag", spr: "flag", pal: {}, x: 293, y: 92 }));
      ball = { x: GX(state.left), y: 91, h: 0, spr: "golfball", vis: true };
      cam.x = cam.tx = 0;
    }
    actors.push(me);
    crowd = { cheer: 0, wave: -1 };
    initFlakes();
    kick(true);
  }
  const me = () => actors.find((a) => a.role === "me");
  const clampCam = (x) => Math.max(0, Math.min(worldW - W, x));

  /* ---------- Shared effects ---------- */
  function banner(text, color = "#ffd84a", ms = 1300) { banners.push({ text, color, t: 0, ms }); kick(); }
  function pop(text, x, y, color = "#ffffff", screen = false) { pops.push({ text, x, y, color, t: 0, screen }); kick(); }
  function shake(ms = 400) { if (!RM) { shakeT = ms; kick(); } }
  function cheer(ms = 1600, sound = "cheer") { crowd.cheer = ms; B.sfx.play(sound); kick(); }
  function wave(fromX) { crowd.wave = fromX; kick(); }
  // BIG: this play is Legendary (shake, roar, fireworks). Rare plays use the "niche" moves without those.
  let BIG = false;
  let FIRE = false;   // set by the page when the player has 3+ right answers in a row
  const tierColor = (t) => (BIG && t === "niche" ? "#ffe14d" : ({ broad: "#9be37b", medium: "#ffd84a", niche: "#ff86d4", inc: "#ff7a6b" })[t] || "#fff");

  // Ball flight along an arc. h = peak height in px. spin rotates the sprite.
  function flyBall(spr, x0, y0, x1, y1, h, ms, spin = true) {
    ball = { spr, x: x0, y: y0, h: 0, vis: true, rot: 0, shadow: true };
    const o = { t: 0 };
    return new Promise((res) => {
      if (RM) { Object.assign(ball, { x: x1, y: y1, h: 0 }); return res(); }
      const step = () => {
        ball.x = x0 + (x1 - x0) * o.t; ball.y = y0 + (y1 - y0) * o.t; ball.h = 4 * h * o.t * (1 - o.t);
        if (spin) ball.rot = o.t * 10;
      };
      tweens.push({ o, from: { t: 0 }, to: { t: 1 }, ms, t: 0, e: ease.lin, res, step });
      kick();
    });
  }

  /* ---------- Celebrations (chosen in team setup) ---------- */
  async function celebrate(a = me(), kind = TEAM.celeb) {
    if (!a || RM) return;
    if (kind === "backflip") {
      await tween(a, { sy: 22, rot: Math.PI }, 320, "out");
      await tween(a, { sy: 0, rot: Math.PI * 2 }, 320, "in");
      a.rot = 0;
    } else if (kind === "dance") {
      for (let i = 0; i < 8; i++) { a.flip = !a.flip; a.x += i % 2 ? -2 : 2; a.sy = i % 2 ? 0 : 3; await wait(120); }
      a.sy = 0; a.flip = false;
    } else if (kind === "leap") {
      const y0 = a.y;
      cheer(1800, "roar");
      await tween(a, { y: FIELD_T + 14, sy: 16 }, 420, "out");
      wave(a.x - cam.x);
      await wait(500);
      await tween(a, { y: y0, sy: 0 }, 380, "in");
    } else if (kind === "spin") {
      // unlocked at LV 3: a hopping double spin
      await tween(a, { sy: 10, rot: Math.PI * 2 }, 360, "out");
      await tween(a, { sy: 0, rot: Math.PI * 4 }, 360, "in");
      a.rot = 0;
    } else if (kind === "slide") {
      // unlocked at LV 6: knee slide toward the crowd, arms up
      const x0 = a.x;
      await tween(a, { sy: 6 }, 120, "out");
      await tween(a, { x: x0 + 34, sy: -2 }, 520, "out");
      cheer(1400);
      await wait(350);
      await tween(a, { sy: 0 }, 160, "in");
    } else if (kind === "fireworks") {
      // unlocked at LV 10: a jump that sets off the stadium fireworks
      await tween(a, { sy: 18 }, 260, "out");
      fireworks(3); cheer(2000, "roar");
      await tween(a, { sy: 0 }, 260, "in");
      await wait(400);
    } else {
      // spike: slam the ball, it bounces
      const bx = a.x + 6, by = a.y;
      a.hasBall = false;
      ball = { spr: SPORT === "golf" ? "golfball" : SPORT, x: bx, y: by, h: 10, vis: true, rot: 0 };
      B.sfx.play("thud");
      for (const hh of [10, 6, 3, 1]) { await tween(ball, { h: 0 }, 110, "in"); await tween(ball, { h: hh * 0.6, x: ball.x + 3 }, 110, "out"); }
      await tween(ball, { h: 0 }, 90, "in");
      await wait(200);
    }
  }

  /* ---------- Per-sport play animations ---------- */
  async function fbPlay(prev, s, tier, r) {
    const p = me(), b0 = FB.X(prev.yl), b1 = FB.X(s.yl);
    cam.follow = p;
    B.sfx.play("hike");
    await wait(160);
    if (tier) {
      const gained = s.yl - prev.yl, slow = BIG ? 2.1 : tier === "niche" ? 1.4 : 1;
      if (BIG) { shake(500); cheer(2000, "roar"); } else if (tier === "niche") cheer(1400);
      p.run = true;
      const ms = (260 + gained * 24) * slow;
      // defenders chase and (on big plays) get left on the turf
      for (const d of actors.filter((a) => a.role === "def" || a.role === "lb")) {
        d.run = true;
        tween(d, { x: Math.min(b1 - 14 - Math.random() * 20, worldW - 20), y: d.y + (p.y - d.y) * 0.5 }, ms * 0.9, "out").then(() => { d.run = false; if (tier === "niche") tween(d, { rot: Math.PI / 2 }, 160, "out"); });
      }
      await tween(p, { x: b1 + (s.done === "td" ? 34 : 0), y: s.done === "td" ? 86 : p.y }, ms, tier === "niche" ? "inout" : "out");
      p.run = false;
      pop(r.gain, p.x, p.y - 22, tierColor(tier));
      if (s.done === "td") return touchdown();
      if (r.banner === "FIRST DOWN") {
        banner("FIRST DOWN", "#ffd84a"); B.sfx.play("whistle");
        await wait(200); B.sfx.play("chains");
        await tween(chains, { a: FB.X(s.series), b: FB.X(s.fd) }, 600, "inout");
      } else if (r.banner) banner(r.banner, "#ffd84a");
      if (tier !== "niche" && !BIG) cheer(900);
    } else {
      // incomplete: drop back, throw, wobble, drop
      p.hasBall = false;
      await tween(p, { x: b0 - 34 }, 220, "out");
      const tx = b0 + 50 + Math.random() * 40;
      B.sfx.play("kick");
      await flyBall("football", p.x + 6, p.y - 10, tx, 96, 34, 640, false);
      for (let i = 0; i < 6; i++) { ball.rot = (i % 2 ? -0.5 : 0.5); await wait(50); }
      B.sfx.play("miss"); B.sfx.play("aww");
      await tween(ball, { h: 5, x: tx + 6 }, 120, "out"); await tween(ball, { h: 0 }, 120, "in");
      await tween(ball, { h: 2, x: tx + 10 }, 90, "out"); await tween(ball, { h: 0, rot: 1.57 }, 90, "in");
      pop("INC", tx, 84, "#ff7a6b");
      crowd.cheer = 0;
      if (r.banner) banner(r.banner, "#ff7a6b");
      await wait(450);
      ball = null; p.hasBall = true;
    }
    if (s.done === "fg") {
      banner("FIELD GOAL TRY", "#ffffff", 900);
      await wait(700);
      B.sfx.play("kick");
      await flyBall("football", p.x + 6, p.y - 4, worldW - 4, 86, 40, 900);
      cam.follow = null; cam.tx = clampCam(worldW - W);
      banner("IT'S GOOD!", "#9be37b"); cheer(1500); B.sfx.play("good");
      return;
    }
    if (s.done === "downs") { banner("TURNOVER", "#ff7a6b", 1600); B.sfx.play("lose"); return; }
    await wait(250);
    await fbReset(s);
  }
  async function fbReset(s) {
    const b = FB.X(s.yl), p = me();
    const jobs = [];
    for (const a of actors) {
      a.rot = 0;
      if (a.role === "line") jobs.push(tween(a, { x: b - 6, y: 80 + a.i * 13 }, 360, "inout"));
      if (a.role === "def") jobs.push(tween(a, { x: b + 12, y: 80 + a.i * 13 }, 360, "inout"));
      if (a.role === "lb") jobs.push(tween(a, { x: b + 40, y: 98 }, 360, "inout"));
    }
    jobs.push(tween(p, { x: b - 24, y: 100 }, 360, "inout"));
    await Promise.all(jobs);
    cam.follow = null; cam.tx = clampCam(b - 120);
  }
  async function touchdown() {
    const p = me();
    banner("TOUCHDOWN!", "#ffd84a", 2200);
    B.sfx.play(THEME.tdSound);
    cheer(2600, "roar");
    shake(300);
    confetti(90);
    fireworks(4);
    await wait(300);
    await celebrate(p);
    await wait(600);
  }

  async function bbPlay(prev, s, tier, r) {
    const p = me(), pitcher = actors.find((a) => a.role === "pitch");
    // pitch
    pitcher.sy = 2; await wait(140); pitcher.sy = 0;
    await flyBall("baseball", 160, 92, 154, 132, 4, 380);
    p.sy = 2;
    if (tier) {
      B.sfx.play("crack");
      const target = { broad: [86, 66, 18], medium: [252, 52, 26], niche: [200, 6, 46] }[tier];
      if (tier === "niche") { banner(r.banner || "HOME RUN!", BIG ? "#ffe14d" : "#ff86d4", 1800); if (BIG) { shake(400); cheer(2200, "roar"); fireworks(3); } else cheer(1400); }
      const fly = flyBall("baseball", 156, 128, target[0], target[1], target[2], tier === "niche" ? 1000 : 700);
      // runners advance around the bases
      const n = { broad: 1, medium: 2, niche: 4 }[tier];
      const runners = actors.filter((a) => a.role === "run");
      const batter = actor({ role: "run", base: 0, pal: playerPal("me"), x: BASES[0][0], y: BASES[0][1] });
      actors.push(batter);
      p.vis = false;
      const jobs = [...runners, batter].map(async (rn) => {
        rn.run = true;
        for (let k = 0; k < n; k++) {
          const nb = rn.base + 1;
          const [bx, by] = BASES[nb % 4];
          await tween(rn, { x: bx, y: by + 2 }, 360, "lin");
          rn.base = nb;
          if (nb >= 4) { pop("+1", bx, by - 18, "#9be37b"); B.sfx.play("good"); rn.vis = false; break; }
        }
        rn.run = false;
      });
      await fly;
      if (tier !== "niche") ball = null;
      await Promise.all(jobs);
      actors = actors.filter((a) => a.vis || a.role !== "run");
      ball = null;
      pop(r.gain, 160, 120, tierColor(tier));
      if (tier !== "niche") cheer(900);
      await wait(250);
      p.vis = true; p.sy = 0;
    } else {
      B.sfx.play("crack");
      await flyBall("baseball", 156, 128, 186, 78, 40, 900, false);
      B.sfx.play("thud"); B.sfx.play("aww");
      pop("OUT", 186, 60, "#ff7a6b");
      if (r.banner) banner(r.banner, "#ff7a6b");
      await wait(400);
      ball = null; p.sy = 0;
    }
    if (s.done) { banner(s.runs >= 3 ? "BIG INNING!" : "SIDE RETIRED", s.runs >= 3 ? "#9be37b" : "#ffffff", 1800); if (s.runs >= 3) { confetti(70); B.sfx.play("win"); await celebrate(p); } else B.sfx.play("lose"); }
  }

  // Defenders and goalies that were chasing the play go back to marking; everyone stands up.
  function regroup() {
    for (const a of actors) { a.hasBall = false; a.free = false; a.rot = 0; a.sy = 0; }
  }
  const nearestDef = (c) => actors.filter((a) => a.role === "def").sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
  const markerOf = (c) => actors.find((a) => a.role === "def" && a.mark === c) || nearestDef(c);

  // Soccer and lacrosse: back to shape around the ball at x. `from` = where a loose ball comes back from.
  async function fdReset(x, ms = 600, from = null) {
    const F = FD[SPORT], M = mates(), pos = slots(F.PX(x), 0);
    regroup();
    const gk = actors.find((a) => a.role === "keeper");
    const jobs = M.map((m, i) => { m.run = true; m.flip = false; return tween(m, { x: pos[i][0], y: pos[i][1] }, ms, "inout").then(() => { m.run = false; }); });
    if (gk) jobs.push(tween(gk, { x: F.gk }, ms, "inout"));
    if (from) { const [tx, ty] = held({ x: pos[0][0], y: pos[0][1] }); jobs.push(flyBall(F.ball, from[0], from[1], tx, ty, 18, ms, SPORT !== "lacrosse")); }
    await Promise.all(jobs);
    ball = null; carrier = M[0]; carrier.hasBall = true;
  }

  async function fdPlay(prev, s, tier, r) {
    const F = FD[SPORT], lax = SPORT === "lacrosse", M = mates();
    const gk = actors.find((a) => a.role === "keeper");
    const c = carrier && M.includes(carrier) ? carrier : M[0];
    const shoot = () => B.sfx.play(lax ? "clack" : "kick");
    const k = r.kind;
    if (k === "pass" || k === "back") {
      // the team moves up (or back) together while the ball travels to a teammate
      const cands = (k === "back" ? [1, 2] : [3, 4, 0]).filter((i) => M[i] !== c);
      const ri = cands[Math.floor(Math.random() * cands.length)];
      const rec = M[ri], pos = slots(F.PX(s.x), ri);
      const dist = Math.hypot(pos[ri][0] - c.x, pos[ri][1] - c.y);
      const ms = Math.min(1300, 480 + dist * 5) * (BIG ? 1.25 : 1);
      if (BIG) { shake(300); cheer(1800, "roar"); } else if (tier === "niche") cheer(1200);
      M.forEach((m, i) => { m.run = true; m.flip = pos[i][0] < m.x - 4; tween(m, { x: pos[i][0], y: pos[i][1] }, ms, "inout").then(() => { m.run = false; m.flip = false; }); });
      await wait(ms * 0.3);
      const [hx, hy] = held(c); c.hasBall = false; shoot();
      const [tx, ty] = held({ x: pos[ri][0], y: pos[ri][1] });
      await flyBall(F.ball, hx, hy, tx, ty, lax ? 6 + dist * 0.07 : Math.min(16, 2 + dist * 0.08), ms * 0.7, !lax);
      ball = null; rec.hasBall = true; carrier = rec;
      if (lax) B.sfx.play("clack");
      pop(r.gain, rec.x, rec.y - 26, k === "back" ? "#ff7a6b" : tierColor(tier));
      if (k === "back") B.sfx.play("miss");
      if (r.banner) { banner(r.banner, s.x >= (lax ? 72 : 65) ? "#ffd84a" : "#ffffff", 1200); if (tier !== "niche") cheer(900); }
    } else if (k === "int") {
      // a defender steps into the passing lane, picks it off and runs the other way
      const rec = M[[3, 4].find((i) => M[i] !== c)];
      const d = markerOf(rec), P = [(c.x + rec.x) / 2, (c.y + rec.y) / 2];
      d.free = true; d.run = true; d.flip = true;
      tween(d, { x: P[0], y: P[1] }, 380, "out").then(() => { d.run = false; });
      await wait(120);
      const [hx, hy] = held(c); c.hasBall = false; shoot();
      const [tx, ty] = held({ x: P[0], y: P[1], flip: true });
      await flyBall(F.ball, hx, hy, tx, ty, 6, 420, !lax);
      ball = null; d.hasBall = true;
      B.sfx.play(lax ? "clack" : "thud"); B.sfx.play("aww");
      pop(r.gain, P[0], P[1] - 26, "#ff7a6b");
      d.run = true; await tween(d, { x: Math.max(30, P[0] - 44) }, 520, "out"); d.run = false;
      const from = held(d);
      await fdReset(s.x, 700, from);
    } else {
      // a shot: wind up, then goal, save or block
      c.run = true; await tween(c, { x: c.x + 6 }, 160, "out"); c.run = false;
      const [hx, hy] = held(c);
      const gy = F.top + 2 + Math.random() * (F.bot - F.top - 4);
      if (k === "block") {
        const d = nearestDef(c);
        d.free = true; tween(d, { x: c.x + 10, y: c.y, sy: 5 }, 180, "out");
        c.hasBall = false; shoot();
        await flyBall(F.ball, hx, hy, c.x + 10, hy - 2, 3, 180, !lax);
        B.sfx.play("thud"); B.sfx.play("aww");
        pop(r.gain, c.x + 10, c.y - 28, "#ff7a6b");
        await flyBall(F.ball, c.x + 10, hy - 2, c.x - 34, FIELD_B - 6, 22, 520, true);
        d.sy = 0;
        await fdReset(s.x, 650, [ball.x, ball.y]);
      } else if (k === "goal") {
        if (BIG) shake(400);
        c.hasBall = false; shoot();
        gk.free = true;
        const dive = gy < 92 ? 1 : -1; // the goalie guesses wrong
        tween(gk, { y: 92 + dive * 7, rot: dive * 1.3 }, 360, "out");
        await flyBall(F.ball, hx, hy, F.goal + 3, gy, lax ? 5 : BIG ? 14 : 8, BIG ? 640 : 500, !lax);
        burst(F.goal + 3, gy - 2, 12, ["#ffffff", "#dddddd"], { speed: 0.7, grav: 0.04, life: 26 });
        B.sfx.play("swish");
        banner("GOAL!", "#ffd84a", 2000); cheer(2400, "roar"); confetti(80); fireworks(BIG ? 4 : 2); B.sfx.play("win");
        pop(r.gain, F.goal - 10, 70, tierColor(tier));
        await celebrate(c);
        await fdReset(s.x, 650);
      } else {
        c.hasBall = false; shoot();
        gk.free = true;
        tween(gk, { y: gy + 2 }, 280, "out");
        const [kx, ky] = held({ x: gk.x, y: gy + 2, flip: true });
        await flyBall(F.ball, hx, hy, kx, ky, lax ? 5 : 8, 480, !lax);
        ball = null; gk.hasBall = true;
        B.sfx.play("thud"); B.sfx.play("aww");
        pop("SAVE", gk.x, gk.y - 28, "#ff7a6b");
        await wait(500);
        await fdReset(s.x, 750, held(gk));
      }
    }
    if (s.done) {
      banner(lax ? "FINAL" : "FULL TIME", "#ffffff", 1800); B.sfx.play("whistle");
      if (s.goals >= (lax ? 3 : 2)) { confetti(60); B.sfx.play("win"); } else B.sfx.play("lose");
    }
  }

  // Basketball: back to half court with the ball in the point guard's hands.
  async function bkReset(from = null) {
    const M = mates(), P = bkHome(1);
    regroup();
    const jobs = M.map((m, i) => { m.run = true; return tween(m, { x: P[i][0], y: P[i][1] }, 600, "inout").then(() => { m.run = false; }); });
    if (from) { const [tx, ty] = held({ x: P[0][0], y: P[0][1] }); jobs.push(flyBall("basketball", from[0], from[1], tx, ty, 14, 600)); }
    await Promise.all(jobs);
    ball = null; carrier = M[0]; carrier.hasBall = true;
  }
  const dribbles = (n, ms) => { for (let i = 0; i < n; i++) setTimeout(() => B.sfx.play("dribble"), (i * ms) / n); };

  async function bkPlay(prev, s, tier, r) {
    const M = mates(), k = r.kind;
    const c = carrier && M.includes(carrier) ? carrier : M[0];
    if (k === "move") {
      if (s.spot === 2) {
        // swing pass to the right wing
        const rec = M[1], [hx, hy] = held(c);
        c.hasBall = false; B.sfx.play("thud");
        await flyBall("basketball", hx, hy, ...held(rec), 6, 420);
        ball = null; rec.hasBall = true; carrier = rec;
      } else {
        const P = bkHome(s.spot);
        c.run = true;
        if (s.spot === 4) {
          // crossover: cut one way, then the other, and the defender's ankles give out
          const d = markerOf(c);
          dribbles(3, 520);
          await tween(c, { x: c.x + 30, y: c.y + 12 }, 260, "inout");
          d.free = true; tween(d, { rot: -1.2, x: d.x + 6, y: d.y + 6 }, 240, "out");
          if (BIG) { shake(250); cheer(1800, "roar"); } else cheer(1200);
          await tween(c, { x: c.x + 24, y: c.y - 18 }, 260, "inout");
        } else dribbles(4, 640);
        M.forEach((m, i) => { if (m !== c) { m.run = true; tween(m, { x: P[i][0], y: P[i][1] }, 560, "inout").then(() => { m.run = false; }); } });
        await tween(c, { x: P[0][0], y: P[0][1] }, 560, "out");
        c.run = false;
      }
      pop(r.gain, carrier.x, carrier.y - 26, tierColor(tier));
      if (r.banner) banner(r.banner, "#ffd84a", 900);
      return;
    }
    if (k === "steal") {
      const d = markerOf(c);
      d.free = true; d.run = true;
      await tween(d, { x: c.x + 6, y: c.y }, 260, "out");
      c.hasBall = false; d.hasBall = true;
      B.sfx.play("thud"); B.sfx.play("aww");
      pop("STEAL", c.x, c.y - 28, "#ff7a6b");
      d.flip = true; dribbles(4, 700);
      await tween(d, { x: 70, y: 96 }, 700, "in");
      d.run = false;
      const from = held(d);
      if (r.banner) banner(r.banner, "#ff7a6b");
      if (s.done) { banner("GAME OVER", "#ff7a6b", 1800); B.sfx.play("lose"); return; }
      await bkReset(from);
      return;
    }
    // the shot
    let from = null;
    if (k === "dunk") {
      c.run = true; dribbles(2, 300);
      await tween(c, { x: 292, y: 98 }, 300, "in"); c.run = false;
      await tween(c, { sy: BIG ? 20 : 15 }, 180, "out");
      c.hasBall = false;
      await flyBall("basketball", c.x + 5, c.y - c.sy - 8, 303, 90, 2, 140, false);
      B.sfx.play("swish"); netT = RM ? 0 : 600; shake(BIG ? 450 : 180);
      burst(303, 94, 12, ["#ffffff", "#ffd84a"], { speed: 0.9, grav: 0.06, life: 26 });
      await tween(ball, { y: 106 }, 200, "in");
      await tween(c, { sy: 0 }, 220, "in");
      pop("AND ONE", c.x - 4, c.y - 30, "#ffd84a");
    } else if (k === "block") {
      const d = markerOf(c);
      d.free = true; tween(d, { x: c.x + 9, y: c.y - 1, sy: 12 }, 200, "out");
      await tween(c, { sy: 8 }, 160, "out");
      c.hasBall = false;
      await flyBall("basketball", c.x + 5, c.y - c.sy - 8, c.x + 9, c.y - 26, 2, 120, false);
      B.sfx.play("thud"); B.sfx.play("aww");
      pop("BLOCKED", c.x, c.y - 34, "#ff7a6b");
      c.sy = 0; d.sy = 0;
      await flyBall("basketball", c.x + 9, c.y - 26, c.x - 50, 134, 16, 520);
      from = [ball.x, ball.y];
    } else {
      const arc = { three: [48, 1000], jumper: [36, 820], floater: [22, 640], miss: [34, 800] }[k] || [34, 800];
      await tween(c, { sy: 7 }, 150, "out");
      c.hasBall = false;
      const fly = flyBall("basketball", c.x + 5, c.y - c.sy - 8, 303, k === "miss" ? 86 : 88, arc[0], arc[1]);
      await wait(120); tween(c, { sy: 0 }, 200, "in");
      await fly;
      if (k === "miss") {
        B.sfx.play("clank"); B.sfx.play("aww");
        pop("MISS", 296, 64, "#ff7a6b");
        const reb = nearestDef({ x: 284, y: 112 });
        reb.free = true; tween(reb, { x: 282, y: 112 }, 400, "out");
        await flyBall("basketball", 303, 86, 286, 107, 16, 480);
        ball = null; reb.hasBall = true;
        await wait(250);
        from = held(reb);
      } else {
        B.sfx.play("swish"); netT = RM ? 0 : 500;
        burst(303, 94, 10, ["#ffffff", "#e8e8e8"], { speed: 0.8, grav: 0.06, life: 24 });
        await tween(ball, { y: 104 }, 200, "in");
      }
    }
    if (!r.bad) {
      pop(r.gain, 296, 60, tierColor(tier));
      // announcer callouts for the big shots (the game-winner gets GAME! instead)
      if (!s.done && (k === "dunk" || k === "three")) banner(k === "dunk" ? "SLAM DUNK!" : "FROM DOWNTOWN!", BIG ? "#ffe14d" : "#ff86d4", 1100);
      cheer(BIG ? 1800 : tier === "niche" ? 1200 : 900, BIG ? "roar" : "cheer");
      if (BIG) fireworks(2);
      from = [ball ? ball.x : 303, ball ? ball.y : 104];
    } else if (r.banner) banner(r.banner, "#ff7a6b");
    if (s.done === "win") { banner("GAME!", "#ffd84a", 2000); confetti(90); fireworks(3); B.sfx.play("win"); ball = null; await celebrate(c); return; }
    if (s.done) { banner("GAME OVER", "#ff7a6b", 1800); B.sfx.play("lose"); return; }
    await wait(250);
    await bkReset(from);
  }

  async function gfPlay(prev, s, tier, r) {
    const p = me();
    const x0 = GX(prev.left);
    p.sy = 1; await wait(120); p.sy = 0;
    B.sfx.play("kick");
    if (tier) {
      const x1 = GX(s.left), h = Math.max(8, (x1 - x0) * 0.35);
      if (BIG) { shake(250); }
      await flyBall("golfball", x0, 91, s.done === "holed" ? 293 : x1, s.done === "holed" ? 92 : 91, h, 500 + (x1 - x0) * 4, false);
      if (s.done === "holed") {
        ball.vis = false;
        // name the score like a golf broadcast; par or worse keeps the plain call
        const d = s.strokes - (s.par || 5);
        const call = s.strokes === 1 ? "HOLE IN ONE!" : d <= -3 ? "ALBATROSS!" : d === -2 ? "EAGLE!" : d === -1 ? "BIRDIE!" : "IN THE CUP!";
        banner(call, "#ffd84a", 2000); cheer(2200, "roar"); confetti(80); fireworks(d < 0 ? 3 : 2); B.sfx.play("win");
        p.run = true; await tween(p, { x: 280 }, 600, "inout"); p.run = false;
        await celebrate(p);
        return;
      }
      pop(r.gain, x1, 72, tierColor(tier));
      if (r.banner) banner(r.banner, "#9be37b");
      p.run = true; await tween(p, { x: x1 - 6 }, 300 + (x1 - x0) * 2.5, "inout"); p.run = false;
    } else {
      await flyBall("golfball", x0, 91, 150, 120, 26, 700, false);
      ball.vis = false;
      B.sfx.play("splash"); B.sfx.play("aww");
      burst(150, 118, 18, [THEME.pal.water[1], "#ffffff"], { speed: 1.2, grav: 0.08, life: 30 });
      pop("SPLASH", 150, 104, "#7fd0ff");
      await wait(500);
      ball = { x: x0, y: 91, h: 0, spr: "golfball", vis: true };
    }
    if (s.done === "pickup") { banner("PICKED UP", "#ff7a6b", 1600); B.sfx.play("lose"); }
  }

  async function play(prev, s, tier, r) {
    // the in-stadium scoreboard (soccer, lacrosse, basketball) changes once the play is over
    const late = !!SCOREBOARD[SPORT];
    if (!late) ST = JSON.parse(JSON.stringify(s));
    BIG = tier === "legend";
    if (BIG) tier = "niche";
    const fn = { football: fbPlay, basketball: bkPlay, baseball: bbPlay, soccer: fdPlay, lacrosse: fdPlay, golf: gfPlay }[SPORT];
    try { await fn(prev, s, tier, r); } catch (e) { console.error(e); }
    if (late) ST = JSON.parse(JSON.stringify(s));
    BIG = false;
    kick();
  }

  /* ---------- Interactions: tap the crowd or your player ---------- */
  function tap(px, py) {
    if (py >= SKY && py <= WALL + 2) {
      wave(px); cheer(1300);
      burst(px, py, 8, [TEAM.c1, TEAM.c2, "#ffffff"], { speed: 0.9, life: 26, screen: true });
      return "crowd";
    }
    const p = me();
    if (p && Math.abs(px - (p.x - cam.x)) < 14 && py > p.y - 24 && py < p.y + 4) {
      celebrate(p, ["spike", "dance", "backflip"][Math.floor(Math.random() * 3)]);
      return "player";
    }
    return null;
  }

  /* ---------- Ambient: snow ---------- */
  function initFlakes() {
    flakes = [];
    if (THEME.ambient !== "snow" || RM) return;
    for (let i = 0; i < 36; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.15 + Math.random() * 0.25, d: Math.random() * 6 });
  }

  /* ---------- Frame loop ---------- */
  let raf = 0, last = 0, idleTimer = 0, clock = 0;
  const busy = () => actors.some((a) => a.auto) || netT > 0 || tweens.length || parts.length || banners.length || pops.length || shakeT > 0 || crowd.cheer > 0 || crowd.wave >= 0 || Math.abs(cam.x - cam.tx) > 0.5 || actors.some((a) => a.run);
  function kick(now) {
    if (document.hidden || !g) return;
    if (now) { cancelAnimationFrame(raf); clearTimeout(idleTimer); raf = requestAnimationFrame(frame); return; }
    if (!raf) { clearTimeout(idleTimer); idleTimer = 0; raf = requestAnimationFrame(frame); }
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(50, last ? t - last : 16);
    last = t; clock += dt;
    update(dt);
    draw();
    if (busy()) raf = requestAnimationFrame(frame);
    else idleTimer = setTimeout(() => { idleTimer = 0; raf = requestAnimationFrame(frame); }, 83); // ~12 fps idle
  }
  function update(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.ms), e = tw.e(k);
      for (const key in tw.to) tw.o[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (tw.step) tw.step();
      if (k >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    for (const p of parts) {
      p.x += p.vx * (dt / 16); p.y += p.vy * (dt / 16); p.vy += p.grav * (dt / 16); p.life -= dt / 16;
      if (p.flutter) p.x += Math.sin((clock / 200) + p.flutter) * 0.3;
    }
    parts = parts.filter((p) => p.life > 0 && p.y < H + 10);
    for (const b of banners) b.t += dt;
    banners = banners.filter((b) => b.t < b.ms);
    for (const p of pops) p.t += dt;
    pops = pops.filter((p) => p.t < 900);
    if (shakeT > 0) shakeT -= dt;
    if (crowd.cheer > 0) crowd.cheer -= dt;
    if (netT > 0) netT = Math.max(0, netT - dt);
    if (crowd.wave >= 0) { crowd.wave += dt * 0.35; if (crowd.wave > W + 400) crowd.wave = -1; }
    // markers shadow the player they guard; goalies slide across the goal mouth with the ball
    for (const a of actors) {
      if (a.free) { a.auto = false; continue; }
      let tx, ty;
      if (a.mark) { tx = Math.min(306, a.mark.x + a.mdx); ty = a.mark.y + a.mdy; }
      else if (a.trackY) { const src = ball && ball.vis ? ball : carrier; tx = a.homeX; ty = Math.max(a.trackY[0], Math.min(a.trackY[1], src ? src.y : 92)); }
      else continue;
      const dx = tx - a.x, dy = ty - a.y, dd = Math.hypot(dx, dy);
      if (RM) { a.x = tx; a.y = ty; continue; }
      if (dd < 0.7) { if (a.auto) { a.run = false; a.auto = false; } continue; }
      const k = Math.min(1, (0.085 * dt) / dd);
      a.x += dx * k; a.y += dy * k; a.auto = true; a.run = dd > 2;
    }
    if (cam.follow) cam.tx = clampCam(cam.follow.x - 130);
    cam.x += (cam.tx - cam.x) * Math.min(1, dt / 120);
    for (const f of flakes) { f.y += f.v * (dt / 16); f.x += Math.sin((clock / 700) + f.d) * 0.15; if (f.y > H) { f.y = -2; f.x = Math.random() * W; } }
  }
  function drawSprite(img, x, y, { flip = false, rot = 0 } = {}) {
    // (x, y) = bottom centre
    const w = img.width, h = img.height;
    if (!flip && !rot) return g.drawImage(img, Math.round(x - w / 2), Math.round(y - h));
    g.save();
    g.translate(Math.round(x), Math.round(y - h / 2));
    if (rot) g.rotate(rot);
    if (flip) g.scale(-1, 1);
    g.drawImage(img, -Math.round(w / 2), -Math.round(h / 2));
    g.restore();
  }
  // Basketball hoop: pole, backboard, orange rim and a white net that wiggles after a make.
  // side 1 = right end (where you shoot), -1 = left end.
  let netT = 0;
  function drawHoop(side, swish) {
    const bx = side > 0 ? 309 : 10, rim = side > 0 ? 299 : 13;
    g.fillStyle = "#2a2a33"; g.fillRect(side > 0 ? 312 : 7, 80, 2, 26);
    g.fillStyle = "#ffffff"; g.fillRect(bx, 80, 2, 16);
    g.fillStyle = "#d8d8e0"; g.fillRect(bx + (side > 0 ? 1 : 0), 84, 1, 6);
    const k = swish > 0 ? swish / 500 : 0;
    const wig = k ? Math.round(Math.sin(clock / 30) * 2 * k) : 0, len = 7 + Math.round(k * 3);
    g.fillStyle = "#f4f4f4";
    for (let i = 0; i < 4; i++) {
      const top = rim + 1 + i * 2, bot = rim + 2 + i + wig;
      for (let yy = 0; yy < len; yy++) g.fillRect(Math.round(top + ((bot - top) * yy) / len), 92 + yy, 1, 1);
    }
    for (let yy = 94; yy < 92 + len; yy += 3) g.fillRect(rim + 2 + (wig >> 1), yy, 5, 1);
    g.fillStyle = "#ff6a1a"; g.fillRect(rim, 90, 9, 2); g.fillStyle = "#b8400c"; g.fillRect(rim, 91, 9, 1);
  }
  // Lacrosse stick: a shaft from the hand up to a head with a mesh pocket (goalies carry a wider one).
  function drawStick(c, bx, by, flip, big) {
    const d = flip ? -1 : 1;
    c.fillStyle = "#3a3a46";
    for (let i = 0; i < 11; i++) c.fillRect(Math.round(bx + d * (4 + i * 0.3)), Math.round(by - 6 - i), 1, 1);
    const hx = Math.round(bx + d * 7), hy = Math.round(by - 21), w = big ? 3 : 2;
    c.fillStyle = "#c4c8d0"; c.fillRect(hx - w + 1, hy + 1, w * 2 - 1, 3);
    c.fillStyle = "#f4f4f4"; c.fillRect(hx - w + 1, hy, w * 2 - 1, 1); c.fillRect(hx - w, hy + 1, 1, 3); c.fillRect(hx + w, hy + 1, 1, 3); c.fillRect(hx - w + 1, hy + 4, w * 2 - 1, 1);
  }
  // An LED scoreboard hanging over the stands for soccer, lacrosse and basketball.
  const SCOREBOARD = {
    soccer: (s) => [`${s.goals}`, s.done ? "FULL TIME" : `${Math.round(s.n * 7.5)}' ${s.x >= 65 ? "ATTACK" : s.x >= 33 ? "MIDFIELD" : "DEFENSE"}`],
    lacrosse: (s) => [`${s.goals}`, s.done ? "FINAL" : `Q${Math.min(4, Math.floor(s.n / 4) + 1)} ${s.x >= 72 ? "SHOOT" : s.x >= 50 ? "ATTACK" : "CLEAR"}`],
    basketball: (s) => [`${s.pts}`, s.done ? "FINAL" : `NEED ${Math.max(0, 10 - s.pts)} EMPTY ${s.to}/4`],
  };
  function drawBoard() {
    if (!ST || !SCOREBOARD[SPORT]) return;
    const name = String(TEAM.team || "HOME").toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim().slice(0, 8) || "HOME";
    const [sc, l2] = SCOREBOARD[SPORT](ST);
    const a = textImg(`${name} ${sc}`, "#ffd84a", null), b = textImg(l2, "#ff9a3a", null);
    const w = Math.max(a.width, b.width) + 8, x0 = Math.round((W - w) / 2);
    g.fillStyle = "#555a6a"; g.fillRect(x0 + 6, 34, 1, 4); g.fillRect(x0 + w - 7, 34, 1, 4);
    g.fillStyle = "#14101c"; g.fillRect(x0 - 1, 12, w + 2, 23);
    g.fillStyle = "#0b0a10"; g.fillRect(x0, 13, w, 21);
    g.drawImage(a, x0 + Math.round((w - a.width) / 2), 14);
    g.drawImage(b, x0 + Math.round((w - b.width) / 2), 24);
  }
  function draw() {
    const cx = Math.round(cam.x);
    let sx = 0, sy = 0;
    if (shakeT > 0) { sx = Math.round((Math.random() - 0.5) * 3); sy = Math.round((Math.random() - 0.5) * 2); }
    g.save();
    g.translate(sx, sy);
    g.drawImage(bg, cx, 0, W, H, 0, 0, W, H);
    // crowd: cheering = jumping frames; wave = a moving band of standing fans
    if (crowd.cheer > 0 && Math.floor(clock / 140) % 2 === 0) g.drawImage(crowdB, cx, 0, W, WALL, 0, 0, W, WALL);
    else if (crowd.wave >= 0) { const wx = Math.round(crowd.wave) % (W + 60) - 30; g.drawImage(crowdB, cx + Math.max(0, wx), 0, 30, WALL, Math.max(0, wx), 0, 30, WALL); }
    else if (Math.floor(clock / 900) % 7 === 3) { const ix = (Math.floor(clock / 900) * 53) % (W - 20); g.drawImage(crowdB, cx + ix, 0, 12, WALL, ix, 0, 12, WALL); }
    if (THEME.pal.light) { g.fillStyle = THEME.pal.light; g.fillRect(0, FIELD_T, W, H - FIELD_T); }
    g.translate(-cx, 0);
    if (SPORT === "football" && ST && !ST.done) {
      g.fillStyle = "#4fb3ff"; g.fillRect(Math.round(FB.X(ST.yl)), FIELD_T + 1, 1, FIELD_B - FIELD_T - 2);
      if (ST.fd < 100) { g.fillStyle = "#ffd84a"; g.fillRect(Math.round(chains.b), FIELD_T + 1, 1, FIELD_B - FIELD_T - 2); }
    }
    if (SPORT === "football") {
      // chain crew on the sideline
      const a = Math.round(chains.a), b = Math.round(chains.b), cy = FIELD_B + 4;
      g.fillStyle = "#ff7a1a"; g.fillRect(a, cy - 2, 1, 9); g.fillRect(b, cy - 2, 1, 9); g.fillRect(a - 1, cy - 3, 3, 2); g.fillRect(b - 1, cy - 3, 3, 2);
      g.fillStyle = "#d9d9d9"; for (let px = a + 2; px < b; px += 3) g.fillRect(px, cy + 1 + ((px >> 2) % 2), 2, 1);
    }
    if (SPORT === "basketball") { drawHoop(1, netT); drawHoop(-1, 0); }
    if (FD[SPORT] && ST && !ST.done) {
      // the attacking third (soccer) or shooting range (lacrosse) lights up once you're in it
      const R = SPORT === "soccer" ? 65 : 72, x0 = Math.round(FD[SPORT].PX(R));
      g.fillStyle = ST.x >= R ? "rgba(255,216,74,.16)" : "rgba(255,255,255,.05)"; g.fillRect(x0 + 1, 47, 311 - x0, 88);
    }
    // shadows then actors, back to front
    const list = actors.filter((a) => a.vis).sort((a, b) => a.y - b.y);
    g.fillStyle = "rgba(0,0,0,.25)";
    for (const a of list) if (a.spr !== "flag") g.fillRect(Math.round(a.x - 5), Math.round(a.y - 1), 10, 2);
    if (ball && ball.vis && ball.shadow !== false && ball.h > 1) g.fillRect(Math.round(ball.x - 2), Math.round(ball.y), 4, 1);
    for (const a of list) {
      let spr = a.spr;
      if (spr === "stand" && a.run) spr = ["run1", "stand", "run2", "stand"][Math.floor(clock / 75) % 4];
      const img = sprImg(spr, a.pal);
      const bob = spr === "stand" && !a.run && a.role === "me" && Math.floor(clock / 500) % 2 ? 1 : 0;
      drawSprite(img, a.x, a.y - a.sy + bob, { flip: a.flip, rot: a.rot });
      if (SPORT === "lacrosse" && !a.rot && a.spr === "stand") drawStick(g, a.x, a.y - a.sy + bob, a.flip, a.big);
      if (a.hasBall && !a.rot) {
        const [hx, hy] = held(a);
        // a basketball handler on the move dribbles: the ball bounces between hand and floor
        const by = SPORT === "basketball" && a.run ? a.y + 1 - Math.abs(Math.sin(clock / 95)) * 8 : hy - a.sy + bob;
        drawSprite(sprImg(BALLS[SPORT] || "football"), hx, by);
      }
    }
    // on fire (3+ right in a row): the ball in flight sheds a flame trail
    if (FIRE && !RM && ball && ball.vis && Math.random() < 0.7) {
      const fy = ball.y - (ball.h || 0);
      parts.push({ x: ball.x + (Math.random() * 4 - 2), y: fy + (Math.random() * 4 - 2), vx: (Math.random() - 0.5) * 0.4, vy: -0.25 - Math.random() * 0.3, grav: -0.01, life: 12 + Math.random() * 10, max: 22, c: ["#ffd84a", "#ff9f1c", "#ff4d4d"][Math.floor(Math.random() * 3)], screen: false, size: 2 });
    }
    if (ball && ball.vis) drawSprite(sprImg(ball.spr), ball.x, ball.y - (ball.h || 0), { rot: ball.rot || 0 });
    for (const p of parts) if (!p.screen) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    for (const p of pops) if (!p.screen) { const im = textImg(p.text, p.color); g.globalAlpha = Math.min(1, (900 - p.t) / 300); g.drawImage(im, Math.round(p.x - im.width / 2), Math.round(p.y - p.t / 40)); g.globalAlpha = 1; }
    g.translate(cx, 0);
    drawBoard();
    // screen-space: particles, snow, banners
    for (const p of parts) if (p.screen) { g.globalAlpha = Math.min(1, p.life / 20); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); }
    g.globalAlpha = 1;
    for (const p of pops) if (p.screen) { const im = textImg(p.text, p.color); g.globalAlpha = Math.min(1, (900 - p.t) / 300); g.drawImage(im, Math.round(p.x - im.width / 2), Math.round(p.y - p.t / 40)); g.globalAlpha = 1; }
    g.fillStyle = "#ffffff";
    for (const f of flakes) g.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    const bn = banners[0];
    if (bn) {
      const scale = bn.text.length > 12 ? 2 : 3;
      const im = textImg(bn.text, bn.color, "#14101c", scale);
      const inT = Math.min(1, bn.t / 160), outT = Math.max(0, (bn.t - (bn.ms - 200)) / 200);
      const x = Math.round((W - im.width) / 2 + (1 - inT) * 120 - outT * 120);
      const y = 52 - Math.round(im.height / 2);
      g.globalAlpha = 1 - outT;
      g.fillStyle = "rgba(20,16,28,.55)"; g.fillRect(0, y - 3, W, im.height + 6);
      g.drawImage(im, x, y);
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // A still 320×144 picture of a sport's stadium with your player, for the landing page.
  // Builds the scene's background off-screen and puts the live stage back exactly as it was.
  function snapshot(sport, themeId, team) {
    const keep = { SPORT, THEME, worldW, bg, crowdB, TEAM };
    SPORT = sport; THEME = B.themes.list[themeId] || B.themes.current(); if (team) TEAM = { ...TEAM, ...team };
    worldW = sport === "football" ? 960 : W;
    buildBG();
    const ox = sport === "football" ? 640 : 0;   // football: the end zone and goal posts
    const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return [c, x]; };
    const [still, sx] = mk(), [up, ux] = mk();
    sx.drawImage(bg, ox, 0, W, H, 0, 0, W, H);
    ux.drawImage(crowdB, ox, 0, W, WALL, 0, 0, W, WALL);
    const P = (k, i) => playerPal(k, i);
    const put = (spr, pal, x, y, flip) => { const im = sprImg(spr, pal); sx.save(); if (flip) { sx.translate(x + im.width, y); sx.scale(-1, 1); sx.drawImage(im, 0, 0); } else sx.drawImage(im, x, y); sx.restore(); };
    const spots = { football: [[150, 84, "run1"], [206, 86, "stand", 1]], basketball: [[150, 88, "run2"], [182, 84, "stand", 1]], baseball: [[146, 112, "stand"], [156, 78, "stand", 1]], soccer: [[140, 80, "run1"], [196, 78, "stand", 1]], lacrosse: [[140, 82, "run1"], [196, 78, "stand", 1]], golf: [[60, 100, "stand"]] }[sport] || [];
    spots.forEach(([x, y, spr, opp], i) => { put(spr, opp ? P("opp", i + 1) : P("me"), x, y, !!opp); if (sport === "lacrosse") drawStick(sx, x + 6, y + 16, !!opp); });
    const ballSpr = BALLS[sport];
    if (sport === "golf") put("flag", {}, 293, 80);
    if (sport === "basketball") { const keepG = g; g = sx; drawHoop(1, 0); drawHoop(-1, 0); g = keepG; }
    if (ballSpr) { const bi = sprImg(ballSpr); const [bx, by] = { football: [166, 82], basketball: [164, 86], baseball: [170, 70], soccer: [156, 94], lacrosse: [151, 78], golf: [74, 114] }[sport]; sx.drawImage(bi, bx, by); }
    ({ SPORT, THEME, worldW, bg, crowdB, TEAM } = keep);
    return { still, up, wall: WALL };
  }

  B.stage = {
    snapshot,
    fire(on) { FIRE = !!on; },
    init(canvas) {
      cv = canvas; cv.width = W; cv.height = H;
      g = cv.getContext("2d", { alpha: false });
      g.imageSmoothingEnabled = false;
      RM = matchMedia("(prefers-reduced-motion: reduce)").matches || B.db.settings.get("reduceMotion");
      cv.addEventListener("pointerdown", (e) => {
        const r = cv.getBoundingClientRect();
        const hit = tap(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
        if (hit) e.preventDefault();
      });
      document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = 0; kick(); } });
    },
    setScene, play, celebrate: () => celebrate(me()), banner, cheer,
    setReducedMotion(v) { RM = v || matchMedia("(prefers-reduced-motion: reduce)").matches; initFlakes(); },
    get reduced() { return RM; },
    sprURL, playerPal: (kind) => playerPal(kind),
    setTeam(t) { TEAM = { ...TEAM, ...t }; },
    shade, lum, SKINS,
  };
}
