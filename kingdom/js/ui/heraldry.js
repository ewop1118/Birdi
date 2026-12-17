/* Sovereign · ui/heraldry.js
   Coats of arms: a field (plain or divided by an ordinary), a tincture pair, and a charge drawn from
   vector paths. Rendered to canvas for shields in the UI and for banners, flags and sails in 3D. */
import { TINCTURES } from "../data/names.js";

const T = (t) => TINCTURES[t] || t || "#888";

function fieldPath(ctx, shape, w, h) {
  ctx.beginPath();
  if (shape === "shield") {
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.55);
    ctx.quadraticCurveTo(w, h * 0.88, w / 2, h); ctx.quadraticCurveTo(0, h * 0.88, 0, h * 0.55); ctx.closePath();
  } else if (shape === "banner") {
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(w / 2, h * 0.82); ctx.lineTo(0, h); ctx.closePath();
  } else ctx.rect(0, 0, w, h);
}

const CH = {
  star: (c) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.17 : 0.4; c.lineTo(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r); } c.closePath(); c.fill(); },
  cross: (c) => { c.beginPath(); c.moveTo(0.42, 0.12); c.lineTo(0.58, 0.12); c.lineTo(0.55, 0.42); c.lineTo(0.88, 0.4); c.lineTo(0.88, 0.56); c.lineTo(0.55, 0.54); c.lineTo(0.58, 0.88); c.lineTo(0.42, 0.88); c.lineTo(0.45, 0.54); c.lineTo(0.12, 0.56); c.lineTo(0.12, 0.4); c.lineTo(0.45, 0.42); c.closePath(); c.fill(); },
  crown: (c) => { c.beginPath(); c.moveTo(0.18, 0.7); c.lineTo(0.14, 0.32); c.lineTo(0.32, 0.5); c.lineTo(0.5, 0.24); c.lineTo(0.68, 0.5); c.lineTo(0.86, 0.32); c.lineTo(0.82, 0.7); c.closePath(); c.fill(); c.fillRect(0.18, 0.72, 0.64, 0.08); for (const x of [0.14, 0.5, 0.86]) { c.beginPath(); c.arc(x, x === 0.5 ? 0.22 : 0.3, 0.045, 0, 7); c.fill(); } },
  tower: (c) => { c.fillRect(0.3, 0.32, 0.4, 0.52); c.fillRect(0.24, 0.84, 0.52, 0.06); for (let i = 0; i < 4; i++) c.fillRect(0.26 + i * 0.13, 0.2, 0.08, 0.14); c.save(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(0.5, 0.7, 0.07, Math.PI, 0); c.lineTo(0.57, 0.84); c.lineTo(0.43, 0.84); c.fill(); c.restore(); },
  fleur: (c) => { c.beginPath(); c.moveTo(0.5, 0.12); c.bezierCurveTo(0.62, 0.28, 0.6, 0.45, 0.5, 0.58); c.bezierCurveTo(0.4, 0.45, 0.38, 0.28, 0.5, 0.12); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5, 0.55); c.bezierCurveTo(0.5 + s * 0.15, 0.3, 0.5 + s * 0.42, 0.32, 0.5 + s * 0.34, 0.52); c.bezierCurveTo(0.5 + s * 0.28, 0.42, 0.5 + s * 0.18, 0.5, 0.5, 0.6); c.fill(); } c.fillRect(0.3, 0.58, 0.4, 0.07); c.beginPath(); c.moveTo(0.44, 0.65); c.lineTo(0.56, 0.65); c.lineTo(0.5, 0.88); c.fill(); },
  sword: (c) => { c.beginPath(); c.moveTo(0.5, 0.08); c.lineTo(0.55, 0.2); c.lineTo(0.55, 0.66); c.lineTo(0.45, 0.66); c.lineTo(0.45, 0.2); c.closePath(); c.fill(); c.fillRect(0.3, 0.66, 0.4, 0.06); c.fillRect(0.47, 0.72, 0.06, 0.14); c.beginPath(); c.arc(0.5, 0.89, 0.04, 0, 7); c.fill(); },
  moon: (c) => { c.beginPath(); c.arc(0.5, 0.5, 0.32, 0, Math.PI * 2); c.fill(); c.save(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(0.6, 0.42, 0.27, 0, Math.PI * 2); c.fill(); c.restore(); },
  tree: (c) => { c.fillRect(0.45, 0.55, 0.1, 0.32); c.fillRect(0.3, 0.84, 0.4, 0.05); for (const [x, y, r] of [[0.5, 0.32, 0.2], [0.34, 0.45, 0.15], [0.66, 0.45, 0.15], [0.5, 0.5, 0.15]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
  ship: (c) => { c.beginPath(); c.moveTo(0.14, 0.62); c.lineTo(0.86, 0.62); c.lineTo(0.74, 0.8); c.lineTo(0.26, 0.8); c.closePath(); c.fill(); c.fillRect(0.48, 0.18, 0.04, 0.45); c.beginPath(); c.moveTo(0.28, 0.24); c.quadraticCurveTo(0.5, 0.3, 0.72, 0.24); c.lineTo(0.7, 0.54); c.quadraticCurveTo(0.5, 0.6, 0.3, 0.54); c.closePath(); c.fill(); },
  key: (c) => { c.lineWidth = 0.07; c.strokeStyle = c.fillStyle; c.beginPath(); c.arc(0.5, 0.26, 0.12, 0, 7); c.stroke(); c.fillRect(0.465, 0.36, 0.07, 0.5); c.fillRect(0.53, 0.68, 0.14, 0.06); c.fillRect(0.53, 0.79, 0.1, 0.06); },
  rose: (c) => { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; c.beginPath(); c.arc(0.5 + Math.cos(a) * 0.19, 0.5 + Math.sin(a) * 0.19, 0.16, 0, 7); c.fill(); } c.save(); c.fillStyle = "#d8a826"; c.beginPath(); c.arc(0.5, 0.5, 0.09, 0, 7); c.fill(); c.restore(); },
  eagle: (c) => { c.beginPath(); c.ellipse(0.5, 0.5, 0.1, 0.22, 0, 0, 7); c.fill(); c.beginPath(); c.arc(0.5, 0.24, 0.07, 0, 7); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0.5, 0.42); c.lineTo(0.5 + s * 0.42, 0.22); c.lineTo(0.5 + s * 0.38, 0.34); c.lineTo(0.5 + s * 0.42, 0.4); c.lineTo(0.5 + s * 0.34, 0.48); c.lineTo(0.5 + s * 0.36, 0.56); c.lineTo(0.5, 0.6); c.fill(); c.beginPath(); c.moveTo(0.5 + s * 0.04, 0.7); c.lineTo(0.5 + s * 0.16, 0.86); c.lineTo(0.5 + s * 0.08, 0.86); c.lineTo(0.5, 0.74); c.fill(); } c.beginPath(); c.moveTo(0.42, 0.7); c.lineTo(0.5, 0.88); c.lineTo(0.58, 0.7); c.fill(); },
  lion: (c) => { c.beginPath(); const p = [[0.38, 0.86], [0.42, 0.62], [0.34, 0.5], [0.3, 0.34], [0.22, 0.3], [0.3, 0.22], [0.36, 0.14], [0.48, 0.14], [0.56, 0.24], [0.66, 0.2], [0.74, 0.14], [0.7, 0.26], [0.6, 0.32], [0.62, 0.44], [0.74, 0.4], [0.82, 0.3], [0.8, 0.44], [0.66, 0.54], [0.62, 0.66], [0.72, 0.78], [0.7, 0.88], [0.6, 0.8], [0.52, 0.7], [0.5, 0.86]]; c.moveTo(p[0][0], p[0][1]); for (const q of p) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); c.beginPath(); c.moveTo(0.58, 0.7); c.quadraticCurveTo(0.9, 0.7, 0.86, 0.5); c.lineTo(0.9, 0.46); c.quadraticCurveTo(0.94, 0.78, 0.6, 0.76); c.fill(); },
  boar: (c) => { c.beginPath(); c.ellipse(0.48, 0.52, 0.28, 0.16, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(0.72, 0.44); c.lineTo(0.9, 0.52); c.lineTo(0.74, 0.62); c.fill(); for (const x of [0.3, 0.4, 0.56, 0.64]) c.fillRect(x, 0.62, 0.05, 0.18); for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0.26 + i * 0.07, 0.38); c.lineTo(0.29 + i * 0.07, 0.28); c.lineTo(0.32 + i * 0.07, 0.38); c.fill(); } },
  stag: (c) => { c.beginPath(); c.ellipse(0.46, 0.56, 0.24, 0.12, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(0.64, 0.5); c.lineTo(0.72, 0.32); c.lineTo(0.8, 0.34); c.lineTo(0.72, 0.52); c.fill(); for (const x of [0.28, 0.36, 0.54, 0.62]) c.fillRect(x, 0.64, 0.04, 0.22); c.lineWidth = 0.035; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(0.74, 0.32); c.lineTo(0.7, 0.12); c.moveTo(0.72, 0.22); c.lineTo(0.62, 0.16); c.moveTo(0.76, 0.32); c.lineTo(0.86, 0.14); c.moveTo(0.82, 0.22); c.lineTo(0.92, 0.2); c.stroke(); },
};

export function drawArms(ctx, arms, w, h, shape = "shield") {
  if (!arms) return;
  ctx.save();
  fieldPath(ctx, shape, w, h);
  ctx.clip();
  ctx.fillStyle = T(arms.t1);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = T(arms.t2);
  const d = arms.div;
  ctx.beginPath();
  if (d === "perPale") ctx.rect(w / 2, 0, w / 2, h);
  else if (d === "perFess") ctx.rect(0, h / 2, w, h / 2);
  else if (d === "perBend") { ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.lineTo(w, 0); }
  else if (d === "quarterly") { ctx.rect(w / 2, 0, w / 2, h / 2); ctx.rect(0, h / 2, w / 2, h / 2); }
  else if (d === "chevron") { ctx.moveTo(0, h * 0.75); ctx.lineTo(w / 2, h * 0.35); ctx.lineTo(w, h * 0.75); ctx.lineTo(w, h * 0.95); ctx.lineTo(w / 2, h * 0.55); ctx.lineTo(0, h * 0.95); }
  else if (d === "pale") ctx.rect(w * 0.36, 0, w * 0.28, h);
  else if (d === "fess") ctx.rect(0, h * 0.36, w, h * 0.24);
  else if (d === "bend") { ctx.moveTo(0, 0); ctx.lineTo(w * 0.22, 0); ctx.lineTo(w, h * 0.78); ctx.lineTo(w, h); ctx.lineTo(w * 0.78, h); ctx.lineTo(0, h * 0.22); }
  else if (d === "saltire") { const t = 0.12; ctx.moveTo(0, 0); ctx.lineTo(w * t, 0); ctx.lineTo(w, h * (1 - t)); ctx.lineTo(w, h); ctx.lineTo(w * (1 - t), h); ctx.lineTo(0, h * t); ctx.moveTo(w, 0); ctx.lineTo(w, h * t); ctx.lineTo(w * t, h); ctx.lineTo(0, h); ctx.lineTo(0, h * (1 - t)); ctx.lineTo(w * (1 - t), 0); }
  else if (d === "cross") { ctx.rect(w * 0.4, 0, w * 0.2, h); ctx.rect(0, h * 0.38, w, h * 0.18); }
  else if (d === "chief") ctx.rect(0, 0, w, h * 0.3);
  else if (d === "bordure") { ctx.rect(0, 0, w, h); ctx.moveTo(w * 0.1, h * 0.08); ctx.lineTo(w * 0.1, h * 0.55); ctx.quadraticCurveTo(w * 0.12, h * 0.8, w / 2, h * 0.9); ctx.quadraticCurveTo(w * 0.88, h * 0.8, w * 0.9, h * 0.55); ctx.lineTo(w * 0.9, h * 0.08); ctx.closePath(); }
  else if (d === "gyronny") { for (let i = 0; i < 8; i += 2) { const a1 = (i * Math.PI) / 4, a2 = ((i + 1) * Math.PI) / 4; ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + Math.cos(a1) * w * 2, h / 2 + Math.sin(a1) * w * 2); ctx.lineTo(w / 2 + Math.cos(a2) * w * 2, h / 2 + Math.sin(a2) * w * 2); } }
  ctx.fill("evenodd");
  // charge
  const fn = CH[arms.charge];
  if (fn) {
    ctx.save();
    const s = Math.min(w, h) * (d === "plain" || d === "bordure" ? 0.7 : 0.55);
    const cy = d === "chief" ? h * 0.58 : shape === "shield" ? h * 0.45 : h * 0.45;
    ctx.translate(w / 2 - s / 2, cy - s / 2);
    ctx.scale(s, s);
    ctx.fillStyle = T(arms.tc);
    ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 0.02;
    fn(ctx);
    ctx.restore();
  }
  // sheen
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "rgba(255,255,255,0.22)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  // rim
  ctx.save();
  fieldPath(ctx, shape, w, h);
  ctx.lineWidth = Math.max(1, w * 0.035);
  ctx.strokeStyle = "rgba(30,20,10,0.85)";
  ctx.stroke();
  ctx.restore();
}

const urlCache = new Map();
export function armsURL(arms, w = 64, h = 76, shape = "shield") {
  const key = JSON.stringify(arms) + w + h + shape;
  let u = urlCache.get(key);
  if (u) return u;
  const c = document.createElement("canvas");
  c.width = w * 2; c.height = h * 2;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  drawArms(ctx, arms, w, h, shape);
  u = c.toDataURL();
  urlCache.set(key, u);
  return u;
}
export function armsCanvas(arms, w = 128, h = 160, shape = "banner") {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  drawArms(c.getContext("2d"), arms, w, h, shape);
  return c;
}
export function armsImg(arms, size = 28, cls = "arms") {
  return `<img class="${cls}" alt="" src="${armsURL(arms)}" width="${size}" height="${Math.round(size * 1.19)}">`;
}
export const CHARGE_NAMES = Object.keys(CH);
