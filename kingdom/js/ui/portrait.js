/* Sovereign · ui/portrait.js
   Painted-style SVG portraits built from a character's look, age, sex, rank and condition. */
const SKIN = ["#f3d6c0", "#e8c3a4", "#d6a682", "#b07c58", "#7e5338"];
const HAIR = ["#2b1d14", "#4a2e1a", "#7a4a26", "#b0773a", "#d9b46a", "#a8401e", "#121010"];
const EYES = ["#3a5a7a", "#4a6a3a", "#5a3a22", "#2a2a2a"];
let uidc = 0;

export function portraitSVG(c, opts = {}) {
  const L = c.look || { skin: 1, hair: 1, hairStyle: 1, beard: 1, eyes: 0, jaw: 1, nose: 0 };
  const id = "p" + uidc++;
  const age = opts.age != null ? opts.age : 30;
  const grey = Math.max(0, Math.min(1, (age - 42) / 25));
  const hair = mix(HAIR[L.hair % HAIR.length], "#c8c4bc", grey);
  const skin = SKIN[L.skin % SKIN.length];
  // each person dresses a little differently: the house colour, dyed toward a cloth of their own
  const hsh = ((c.id ?? 7) * 2654435761) >>> 0;
  const CLOTH = ["#6a2a2a", "#2a4a6a", "#3a5a2a", "#5a3a6a", "#7a5a2a", "#2a2a2a", "#6a6a5a", "#8a3a1a"];
  const robe = opts.color && !crown0(opts) ? mix(opts.color, CLOTH[hsh % CLOTH.length], 0.5) : opts.color || "#7a2a2a", trim = opts.color2 || "#d8b860";
  const role = opts.role;
  const jaw = 30 * (L.jaw || 1);
  const fem = !!c.female;
  const child = age < 14;
  const sc = child ? 0.86 : 1;
  const dead = c.alive === false;
  const crown = opts.rank;
  let s = `<svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg" class="portrait-svg">
<defs><radialGradient id="${id}bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#5c4a36"/><stop offset="1" stop-color="#1e1610"/></radialGradient>
<linearGradient id="${id}sk" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${shade(skin, 1.06)}"/><stop offset="1" stop-color="${shade(skin, 0.86)}"/></linearGradient></defs>
<rect width="120" height="140" fill="url(#${id}bg)"/>
<g transform="translate(60 0) scale(${sc}) translate(-60 ${child ? 22 : 0})" ${dead ? 'filter="grayscale(1)" opacity="0.7"' : ""}>`;
  // long hair falls behind the neck and onto the shoulders (drawn first, so it never covers the chin)
  if (fem || L.hairStyle === 3) s += `<path d="M30 50 Q26 92 34 112 L50 112 L50 84 L70 84 L70 112 L86 112 Q94 92 90 50 Z" fill="${shade(hair, 0.85)}"/>`;
  // shoulders & robe
  s += `<path d="M8 140 Q12 104 40 98 L80 98 Q108 104 112 140 Z" fill="${robe}"/>`;
  s += `<path d="M40 98 L60 122 L80 98" fill="none" stroke="${trim}" stroke-width="4"/>`;
  // a fur collar for the well-to-do
  if (((hsh >> 4) % 3 === 0 || crown0(opts)) && !child) s += `<path d="M30 102 Q44 96 50 104 Q60 110 70 104 Q76 96 90 102 Q84 112 70 110 Q60 116 50 110 Q36 112 30 102 Z" fill="${(hsh >> 6) % 2 ? "#e8e2d4" : "#6a4a2a"}"/>`;
  // badges of office
  if (role === "chancellor" || role === "steward") s += `<path d="M42 100 Q60 ${role === "chancellor" ? 128 : 120} 78 100" fill="none" stroke="#e0b440" stroke-width="2.4" stroke-dasharray="3 1.5"/>` + (role === "chancellor" ? `<circle cx="60" cy="126" r="4.5" fill="#e0b440" stroke="#8a6a20"/>` : `<path d="M58 118 L58 132 M58 128 L63 128 M58 124 L62 124" stroke="#c8a040" stroke-width="2.2" fill="none"/>`);
  if (role === "chaplain") s += `<path d="M50 100 L48 140 M70 100 L72 140" stroke="#f0ead8" stroke-width="6"/><path d="M46 126 L50 126 M70 126 L74 126" stroke="#c8a040" stroke-width="1.6"/>`;
  if (opts.armor || role === "marshal") s += `<path d="M14 140 Q18 110 42 103 L78 103 Q102 110 106 140 Z" fill="#8a9098" opacity="0.85"/><path d="M42 103 L60 118 L78 103" fill="none" stroke="#c8ccd0" stroke-width="2"/>`;
  // neck
  s += `<rect x="50" y="80" width="20" height="22" rx="6" fill="${shade(skin, 0.85)}"/>`;
  // head
  s += `<path d="M34 50 Q34 22 60 22 Q86 22 86 50 Q86 ${62 + jaw * 0.4} 60 ${66 + jaw * 0.5} Q34 ${62 + jaw * 0.4} 34 50 Z" fill="url(#${id}sk)"/>`;
  s += `<ellipse cx="33.5" cy="52" rx="3.5" ry="6" fill="${shade(skin, 0.9)}"/><ellipse cx="86.5" cy="52" rx="3.5" ry="6" fill="${shade(skin, 0.9)}"/>`;
  // eyes
  const ey = 50;
  s += `<ellipse cx="49" cy="${ey}" rx="5" ry="3" fill="#f4efe6"/><ellipse cx="71" cy="${ey}" rx="5" ry="3" fill="#f4efe6"/>`;
  s += `<circle cx="49.5" cy="${ey}" r="2.3" fill="${EYES[L.eyes % 4]}"/><circle cx="71.5" cy="${ey}" r="2.3" fill="${EYES[L.eyes % 4]}"/>`;
  s += `<path d="M43 ${ey - 6} Q49 ${ey - 9} 55 ${ey - 6}" stroke="${shade(hair, 0.8)}" stroke-width="${fem ? 1.4 : 2.4}" fill="none"/><path d="M65 ${ey - 6} Q71 ${ey - 9} 77 ${ey - 6}" stroke="${shade(hair, 0.8)}" stroke-width="${fem ? 1.4 : 2.4}" fill="none"/>`;
  // nose and mouth
  s += L.nose === 1 ? `<path d="M60 52 Q57 61 56 64 Q60 66 63 64" stroke="${shade(skin, 0.7)}" stroke-width="1.6" fill="none"/>` : L.nose === 2 ? `<path d="M60 50 L55 63 Q60 66 64 63" stroke="${shade(skin, 0.7)}" stroke-width="1.8" fill="none"/>` : `<path d="M60 53 Q58 60 57 63 Q60 65 63 63" stroke="${shade(skin, 0.7)}" stroke-width="1.4" fill="none"/>`;
  s += `<path d="M53 71 Q60 ${opts.mood > 0 ? 75 : opts.mood < 0 ? 69 : 73} 67 71" stroke="${fem ? "#a04848" : shade(skin, 0.6)}" stroke-width="${fem ? 2.2 : 1.6}" fill="none" stroke-linecap="round"/>`;
  if (age > 45) s += `<path d="M44 58 Q48 60 52 58 M68 58 Q72 60 76 58" stroke="${shade(skin, 0.75)}" stroke-width="0.8" fill="none"/>`;
  if (age > 58) s += `<path d="M46 34 Q60 31 74 34 M48 38 Q60 36 72 38" stroke="${shade(skin, 0.8)}" stroke-width="0.7" fill="none"/>`;
  // beard
  if (!fem && !child && L.beard > 0) {
    const bh = [0, 6, 12, 18, 26][L.beard % 5];
    s += `<path d="M38 58 Q40 ${70 + bh} 60 ${74 + bh} Q80 ${70 + bh} 82 58 Q76 70 66 68 Q60 66 54 68 Q44 70 38 58 Z" fill="${hair}"/>`;
    s += `<path d="M50 68 Q60 64 70 68 Q66 70 60 69 Q54 70 50 68 Z" fill="${shade(hair, 0.9)}"/>`;
  }
  // hair
  const hs = L.hairStyle % 5;
  if (grey >= 0.95 && !fem && hs === 0) s += `<path d="M34 46 Q34 30 44 28" stroke="${hair}" stroke-width="5" fill="none"/>`;
  else if (fem) s += `<path d="M32 52 Q30 18 60 18 Q90 18 88 52 Q84 34 72 30 Q60 36 46 30 Q36 36 32 52 Z" fill="${hair}"/>`;
  else if (hs === 1) s += `<path d="M33 46 Q32 18 60 18 Q88 18 87 46 Q82 30 60 29 Q38 30 33 46 Z" fill="${hair}"/>`;
  else if (hs === 2) s += `<path d="M33 50 Q30 16 60 16 Q90 16 87 50 L84 40 Q76 26 60 27 Q44 26 36 40 Z" fill="${hair}"/>`;
  else if (hs === 3) s += `<path d="M31 56 Q28 14 60 15 Q92 14 89 56 L86 42 Q80 26 60 28 Q40 26 34 42 Z" fill="${hair}"/>`;
  else if (hs === 4) s += `<path d="M34 44 Q36 22 60 21 Q84 22 86 44 Q80 32 60 31 Q40 32 34 44 Z" fill="${hair}"/>`;
  else s += `<path d="M34 42 Q38 24 60 23 Q82 24 86 42 Q78 30 60 30 Q42 30 34 42 Z" fill="${hair}"/>`;
  // headwear by rank
  if (crown === "emperor") s += `<path d="M36 30 L36 12 L44 20 L52 8 L60 18 L68 8 L76 20 L84 12 L84 30 Z" fill="#e0b440" stroke="#8a6a20" stroke-width="1.2"/><circle cx="60" cy="24" r="3" fill="#b02030"/><circle cx="46" cy="25" r="2" fill="#2050a0"/><circle cx="74" cy="25" r="2" fill="#2050a0"/>`;
  else if (crown === "king") s += `<path d="M38 30 L38 16 L46 23 L53 13 L60 22 L67 13 L74 23 L82 16 L82 30 Z" fill="#d8ac38" stroke="#8a6a20" stroke-width="1.2"/><circle cx="60" cy="26" r="2.4" fill="#b02030"/>`;
  else if (crown === "duke") s += `<path d="M38 30 L38 20 Q49 15 60 20 Q71 15 82 20 L82 30 Z" fill="#d0a640" stroke="#8a6a20" stroke-width="1"/><circle cx="48" cy="20" r="1.8" fill="#f0e0c0"/><circle cx="60" cy="19" r="1.8" fill="#f0e0c0"/><circle cx="72" cy="20" r="1.8" fill="#f0e0c0"/>`;
  // the doge's corno: a stiff cap of red brocade rising to a horn at the back, over a white coif
  else if (crown === "doge") s += `<path d="M34 34 Q34 22 44 18 Q56 13 70 9 Q78 6 82 10 Q86 22 86 34 Z" fill="#b8302a" stroke="#6a1a14" stroke-width="1.2"/><path d="M34 34 L86 34 L86 30 L34 30 Z" fill="#d8ac38"/><path d="M48 22 Q60 18 74 14" stroke="#e0b860" stroke-width="1.4" fill="none"/>`;
  else if (crown === "count") s += `<path d="M39 30 L39 23 L81 23 L81 30 Z" fill="#c09a48" stroke="#7a5a20" stroke-width="1"/>`;
  if (!crown && !child && !dead) {
    const hw = (hsh >> 9) % 6;
    if (role === "spymaster") s += `<path d="M28 60 Q26 12 60 12 Q94 12 92 60 L86 62 Q86 26 60 24 Q34 26 34 62 Z" fill="${shade(robe, 0.55)}"/>`;
    else if (role === "admiral") s += `<path d="M34 30 Q36 18 60 17 Q84 18 86 30 Z" fill="#1e3050"/><path d="M30 31 L90 31" stroke="#1e3050" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="22" r="2.2" fill="#e0b440"/>`;
    else if (fem && hw === 1) s += `<path d="M30 56 Q28 14 60 14 Q92 14 90 56 L94 96 Q86 80 84 46 Q80 26 60 25 Q40 26 36 46 Q34 80 26 96 Z" fill="#ece6da" opacity="0.95"/>`;
    else if (fem && hw === 2) s += `<path d="M38 27 Q60 20 82 27" stroke="#d8b050" stroke-width="2.4" fill="none"/><circle cx="60" cy="23" r="2" fill="#40a080"/>`;
    else if (!fem && hw === 1) s += `<path d="M35 30 Q38 14 60 14 Q82 14 85 30 Q60 24 35 30 Z" fill="${shade(robe, 0.8)}"/><path d="M35 30 Q60 24 85 30" stroke="${shade(robe, 0.6)}" stroke-width="3" fill="none"/>`;
    else if (!fem && hw === 2) s += `<path d="M32 32 Q34 12 62 12 Q90 14 88 30 Q100 34 98 48 Q94 36 84 34 Q60 26 32 32 Z" fill="${shade(CLOTH[(hsh >> 12) % CLOTH.length], 1.1)}"/>`;
  }
  if (opts.wounded) s += `<path d="M70 40 L78 48" stroke="#8a2020" stroke-width="2"/><path d="M38 36 Q46 30 52 36" stroke="#e8e0d0" stroke-width="4" fill="none" opacity="0.8"/>`;
  s += `</g>`;
  if (dead) s += `<path d="M0 0 L120 140 M120 0 L0 140" stroke="#000" stroke-width="2" opacity="0.4"/>`;
  s += `<rect x="1.5" y="1.5" width="117" height="137" fill="none" stroke="#c8a050" stroke-width="3"/><rect x="5" y="5" width="110" height="130" fill="none" stroke="#6a5030" stroke-width="1"/></svg>`;
  return s;
}

function crown0(opts) { return !!opts.rank; }
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex(r, g, b) { return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join(""); }
function shade(c, f) { const [r, g, b] = hex(c); return toHex(r * f, g * f, b * f); }
function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
