/* Sovereign · ui/eventscene.js
   The painted strip across the top of an event: a throne hall for matters of state, a campaign
   table for war, market stalls for trade, ships for the sea, a road through the hills for
   meetings abroad, a skyline for the towns. Each is a few dozen SVG shapes (cheap on a
   Chromebook) in the realm's own colours, and varied a little by the event so two petitions
   in a row do not look identical. */
const W = 600, H = 120;
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };

function royal(r, c1, c2) {
  let s = `<defs><linearGradient id="rf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2418"/><stop offset="1" stop-color="#1c100a"/></linearGradient>
  <radialGradient id="rg" cx=".5" cy=".75" r=".5"><stop offset="0" stop-color="#ffcf70" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#rf)"/><rect y="92" width="${W}" height="28" fill="#2a1a10"/>`;
  // a long carpet to the throne
  s += `<path d="M262 ${H} L286 74 L314 74 L338 ${H}Z" fill="${c1}" opacity=".85"/>`;
  // columns with banners between them
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 104 + (i > 2 ? 0 : 0), side = i < 3 ? -1 : 1;
    if (Math.abs(x - 300) < 60) continue;
    s += `<rect x="${x - 9}" y="8" width="18" height="90" fill="#5a4030"/><rect x="${x - 12}" y="4" width="24" height="7" fill="#6e5038"/><rect x="${x - 12}" y="94" width="24" height="6" fill="#6e5038"/>`;
    const bx = x + side * 0 + 26;
    if (bx < W - 20) s += `<path d="M${bx} 14 h24 v46 l-12 -9 l-12 9z" fill="${i % 2 ? c2 : c1}" stroke="#c9a24a" stroke-width="1.2"/>`;
  }
  // throne on its dais, candles
  s += `<rect x="250" y="84" width="100" height="10" fill="#4a3020"/><rect x="270" y="78" width="60" height="7" fill="#5a3a26"/>
  <path d="M284 78 v-40 q16 -14 32 0 v40z" fill="#8a6420" stroke="#e0b85a" stroke-width="1.5"/><rect x="290" y="56" width="20" height="22" fill="${c1}"/>
  <ellipse cx="300" cy="88" rx="170" ry="40" fill="url(#rg)"/>`;
  for (const x of [232, 368, 150 + r() * 20, 430 + r() * 20]) s += `<rect x="${x - 2}" y="70" width="4" height="22" fill="#e8dcc0"/><ellipse cx="${x}" cy="66" rx="3" ry="6" fill="#ffd36a"/><circle cx="${x}" cy="66" r="11" fill="#ffcf70" opacity=".18"/>`;
  return s;
}
function military(r, c1) {
  let s = `<rect width="${W}" height="${H}" fill="#3b2a1c"/><rect x="20" y="10" width="560" height="100" rx="4" fill="#d9c08a"/>`;
  // coast and hills on the war map
  s += `<path d="M20 80 q60 -30 120 -10 t140 -20 t160 10 t140 -15 V110 H20z" fill="#c4a870"/><path d="M380 10 q20 40 -10 60 t40 40 h170 V10z" fill="#9fb4b8" opacity=".7"/>`;
  for (let i = 0; i < 9; i++) { const x = 40 + r() * 320, y = 30 + r() * 60; s += `<path d="M${x} ${y} l7 -10 l7 10" fill="none" stroke="#7a5a30" stroke-width="1.4"/>`; }
  // two towns, a march and a battle
  s += `<g fill="#5a3a1a"><rect x="96" y="50" width="12" height="12"/><rect x="100" y="44" width="4" height="8"/><rect x="420" y="38" width="16" height="14"/><rect x="424" y="30" width="5" height="10"/><rect x="431" y="30" width="5" height="10"/></g>`;
  s += `<path d="M112 58 C180 ${40 + r() * 40} 300 ${30 + r() * 40} 410 46" fill="none" stroke="${c1}" stroke-width="3" stroke-dasharray="9 6"/><path d="M402 38 l12 8 l-13 6z" fill="${c1}"/>`;
  s += `<path d="M300 60 l14 14 M314 60 l-14 14" stroke="#8a1a10" stroke-width="3"/>`;
  // tokens: a commander's pieces on the table edge, and a dagger holding the map down
  for (let i = 0; i < 4; i++) s += `<circle cx="${60 + i * 18}" cy="100" r="6" fill="${i % 2 ? "#2a2a2a" : c1}" stroke="#1a1008"/>`;
  s += `<path d="M520 96 l50 -60" stroke="#9aa0a8" stroke-width="4"/><path d="M516 100 l10 -10" stroke="#5a3a1a" stroke-width="6"/>`;
  return s;
}
function economic(r, c1, c2) {
  let s = `<defs><linearGradient id="es" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8c8d8"/><stop offset="1" stop-color="#e8dcc0"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#es)"/><rect y="92" width="${W}" height="28" fill="#a08660"/>`;
  // houses behind the market
  for (let x = 0; x < W; x += 50 + r() * 20) { const hgt = 34 + r() * 30; s += `<rect x="${x}" y="${92 - hgt}" width="46" height="${hgt}" fill="#d8c4a0" stroke="#6a4a2a"/><path d="M${x - 3} ${92 - hgt} l26 -18 l26 18z" fill="#8a4a2a"/>`; }
  // stalls with striped awnings
  const cols = [c1, c2, "#b8342a", "#2a6a3a", "#c9a24a"];
  for (let i = 0; i < 5; i++) {
    const x = 20 + i * 120 + r() * 10, col = cols[i % cols.length];
    s += `<rect x="${x}" y="70" width="86" height="26" fill="#7a5230"/>`;
    for (let j = 0; j < 6; j++) s += `<path d="M${x - 6 + j * 16.3} 52 h16.3 l-2 14 h-16.3z" fill="${j % 2 ? "#f0e6cc" : col}"/>`;
    s += `<rect x="${x}" y="52" width="3" height="44" fill="#4a3020"/><rect x="${x + 83}" y="52" width="3" height="44" fill="#4a3020"/>`;
    for (let j = 0; j < 4; j++) s += `<circle cx="${x + 14 + j * 19}" cy="70" r="6" fill="${["#c9302a", "#e0b85a", "#6a8a2a", "#8a5a9a"][(i + j) % 4]}"/>`;
  }
  // the scales
  s += `<path d="M300 20 v30 M276 26 h48" stroke="#5a3a1a" stroke-width="2.5"/><path d="M270 26 l-6 14 h24z M330 26 l-6 14 h24z" fill="#c9a24a" stroke="#5a3a1a"/>`;
  return s;
}
function naval(r, c1, c2) {
  let s = `<defs><linearGradient id="ns" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fa6c0"/><stop offset="1" stop-color="#d8e0d8"/></linearGradient>
  <linearGradient id="nw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5d78"/><stop offset="1" stop-color="#173246"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#ns)"/><circle cx="${480 + r() * 60}" cy="30" r="16" fill="#fff4cc" opacity=".9"/>
  <path d="M0 64 q40 -10 90 -4 t110 0 V70 H0z" fill="#6a8a7a" opacity=".6"/><rect y="66" width="${W}" height="54" fill="url(#nw)"/>`;
  const ship = (x, y, sc, col) => `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M-40 0 h80 l-12 16 h-56z" fill="#5a3a1a"/><rect x="-2" y="-58" width="4" height="58" fill="#3a2410"/>
    <path d="M-26 -52 q26 8 52 0 v40 q-26 8 -52 0z" fill="#f0e6cc" stroke="#8a6a40"/><path d="M-26 -36 q26 8 52 0" stroke="${col}" stroke-width="7" fill="none"/><path d="M2 -58 l16 5 l-16 5z" fill="${col}"/></g>`;
  s += ship(190 + r() * 40, 82, 1, c1) + ship(380 + r() * 60, 76, 0.6, c2) + ship(80, 72, 0.35, "#5a5a5a");
  for (let i = 0; i < 14; i++) { const x = r() * W, y = 74 + r() * 42; s += `<path d="M${x} ${y} q8 -4 16 0" stroke="#bcd6e2" stroke-width="1.5" fill="none" opacity=".7"/>`; }
  return s;
}
function road(r, c1) {
  let s = `<defs><linearGradient id="rs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8c4d0"/><stop offset="1" stop-color="#f0e2c0"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#rs)"/>
  <path d="M0 60 q100 -30 200 -6 t200 -12 t200 8 V120 H0z" fill="#8aa070"/><path d="M0 80 q150 -24 300 -4 t300 -8 V120 H0z" fill="#6f8a52"/>`;
  s += `<path d="M300 120 C280 100 340 90 320 76 S260 62 290 54" fill="none" stroke="#d8c49a" stroke-width="14" stroke-linecap="round"/>`;
  for (let i = 0; i < 16; i++) { const x = r() * W, y = 60 + r() * 50, sz = 6 + r() * 8; if (Math.abs(x - 300) < 40) continue; s += `<rect x="${x - 1}" y="${y}" width="2" height="${sz * 0.7}" fill="#4a3020"/><circle cx="${x}" cy="${y - sz * 0.2}" r="${sz * 0.6}" fill="#3f6a3a"/>`; }
  s += `<g transform="translate(${470 + r() * 40} 46)"><rect x="-10" y="-10" width="20" height="14" fill="#c8b890"/><path d="M-12 -10 l12 -10 l12 10z" fill="#7a3a2a"/><rect x="-2" y="-30" width="2" height="12" fill="#4a3020"/><path d="M0 -30 l10 3 l-10 3z" fill="${c1}"/></g>`;
  return s;
}
function civic(r, c1) {
  let s = `<defs><linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b880"/><stop offset="1" stop-color="#f3e2bc"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#cs)"/>`;
  // a far skyline, then the near one with a spire and a keep
  for (let x = 0; x < W; x += 24) { const hgt = 20 + r() * 20; s += `<rect x="${x}" y="${84 - hgt}" width="22" height="${hgt + 40}" fill="#b89a7a"/><path d="M${x - 2} ${84 - hgt} l13 -10 l13 10z" fill="#9a6a50"/>`; }
  for (let x = 0; x < W; x += 40 + r() * 16) {
    const hgt = 26 + r() * 26;
    s += `<rect x="${x}" y="${110 - hgt}" width="38" height="${hgt + 10}" fill="#e0cca4" stroke="#5a3a1a"/><path d="M${x - 3} ${110 - hgt} l22 -16 l22 16z" fill="#8a3e26"/>`;
    s += `<rect x="${x + 8}" y="${118 - hgt}" width="6" height="8" fill="#ffd36a" opacity="${r() > 0.5 ? 0.9 : 0.25}"/><rect x="${x + 22}" y="${118 - hgt}" width="6" height="8" fill="#ffd36a" opacity="${r() > 0.5 ? 0.9 : 0.25}"/>`;
  }
  const cx = 140 + r() * 320;
  s += `<rect x="${cx - 16}" y="44" width="32" height="70" fill="#d8c8a8" stroke="#5a3a1a"/><path d="M${cx - 18} 44 L${cx} 4 L${cx + 18} 44z" fill="#6a6a78"/><circle cx="${cx}" cy="62" r="7" fill="#7aa0c8" stroke="#5a3a1a"/>`;
  s += `<rect x="${cx + 120}" y="30" width="44" height="84" fill="#b8aa90" stroke="#4a3a2a"/>`;
  for (let i = 0; i < 4; i++) s += `<rect x="${cx + 121 + i * 12}" y="22" width="8" height="10" fill="#b8aa90" stroke="#4a3a2a"/>`;
  s += `<rect x="${cx + 140}" y="4" width="2" height="20" fill="#3a2a1a"/><path d="M${cx + 142} 4 h16 v9 h-16z" fill="${c1}"/>`;
  return s;
}
const SCENES = { royal, military, economic, naval, road, civic };
/** an SVG string for the strip at the top of an event pop-up */
export function sceneSVG(style, key, c1 = "#7a1f1f", c2 = "#d8b84a") {
  const f = SCENES[style] || civic;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${f(rnd(hash(String(key))), c1, c2)}</svg>`;
}
export const SCENE_LABEL = { royal: "Affairs of State", military: "Dispatch from the Field", economic: "Matters of Trade", naval: "News from the Sea", road: "On the Road", civic: "The Towns and People" };
