/* Wyrmcrown · js/heraldry.js: the arms people bleed for. Drawn as flat shapes, so they work on cloth, shields, banners and seals. */
(function (GL, WY) {
  "use strict";
  const A = {
    dragon: "M-9 5 Q-11 1 -8 -1 Q-7 2 -4 2 Q-6 -4 -10 -9 Q-3 -9 1 -3 Q0 -7 3 -10 L4.6 -8 L9 -9 L10 -6.4 L6 -5 Q6 -2 4 0 Q6 3 9 2.6 L7 5 Q4 5.6 2 3.6 Q1 6 3 9 L-0.6 8.6 Q-2.4 7 -2.4 5 Q-6 7.6 -9 5 Z",
    stag: "M-3 10 L-3 4 Q-6 0 -4 -3 L-8 -4 L-10 -9 L-7 -6 L-6 -10 L-4.4 -5 L0 -3.6 L4.4 -5 L6 -10 L7 -6 L10 -9 L8 -4 L4 -3 Q6 0 3 4 L3 10 L0 8 Z",
    tower: "M-7 10 L-6 -3 L-8 -4 L-8 -10 L-5 -10 L-5 -7 L-1.6 -7 L-1.6 -10 L1.6 -10 L1.6 -7 L5 -7 L5 -10 L8 -10 L8 -4 L6 -3 L7 10 L2 10 L2 5 Q0 2 -2 5 L-2 10 Z",
    fish: "M-10 0 Q-4 -7 4 -3 L10 -7 L8 0 L10 7 L4 3 Q-4 7 -10 0 Z M-6 -1 L-4.4 -1 L-4.4 0.6 L-6 0.6 Z",
    sword: "M-1.4 -10 L0 -12 L1.4 -10 L1.8 3 L6 3 L6 5.4 L1.4 5.4 L1.4 9 L-1.4 9 L-1.4 5.4 L-6 5.4 L-6 3 L-1.8 3 Z",
    tree: "M-1.4 10 L-1.4 4 Q-9 5 -8 -1 Q-11 -5 -5 -7 Q-3 -12 2 -9.4 Q8 -10 8 -4 Q11 1 5 3.6 L1.4 4 L1.4 10 Z",
    crown: "M-9 7 L-10 -5 L-5 0 L0 -8 L5 0 L10 -5 L9 7 Z", skull: "M-7 -3 Q-7 -10 0 -10 Q7 -10 7 -3 Q7 1 4 3 L4 8 L-4 8 L-4 3 Q-7 1 -7 -3 Z M-4.6 -3 L-1.4 -3 L-1.4 0.6 L-4.6 0.6 Z M4.6 -3 L1.4 -3 L1.4 0.6 L4.6 0.6 Z",
    wolf: "M-9 -9 L-5 -4 Q0 -7 5 -4 L9 -9 L8 1 L3 5 L1.6 9 L-1.6 9 L-3 5 L-8 1 Z M-5 -1 L-2 1 L-5 1.4 Z M5 -1 L2 1 L5 1.4 Z", plough: "M-10 4 L-2 0 L4 -8 L6 -7 L2 1 L10 2 L9 5 L0 4 L-4 9 L-7 9 L-4 4 Z",
    boar: "M-10 3 Q-11 -3 -6 -5 L-5 -8 L-2 -5.6 Q4 -8 9 -3 L10 -5 L10.4 -2 Q10 2 8 3 L8 8 L5.6 8 L5 4 L-1 4 L-1.6 8 L-4 8 L-4.4 3.6 L-7 3 L-8 5.4 L-9 3.4 Z",
  }, made = {};
  WY.ARMS = Object.keys(A).filter((k) => k !== "boar");
  WY.arms = (c, id, x, y, r, col) => { const p = made[id] || (made[id] = new Path2D(A[id] || A.sword)); c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.fillStyle = col; c.fill(p, "evenodd"); c.restore(); };
  /* a banner that moves: x, y is the top of the pole's cloth */
  WY.banner = (c, x, y, w, h, a, b, emb, t = 0, hang = 1) => { c.save(); c.translate(x, y); if (hang) { const s = Math.sin(t * 1.3 + x) * w * 0.05; c.fillStyle = "rgba(10,6,4,.35)"; c.fillRect(-w / 2 + 6, 6, w, h); c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.quadraticCurveTo(w / 2 + s, h * 0.5, w / 2 + s, h * 0.86); c.lineTo(s, h); c.lineTo(-w / 2 + s, h * 0.86); c.quadraticCurveTo(-w / 2 + s, h * 0.5, -w / 2, 0); c.fillStyle = a; c.fill(); c.strokeStyle = b; c.lineWidth = w * 0.05; c.stroke(); const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, "rgba(0,0,0,.3)"); g.addColorStop(0.35, "rgba(255,255,255,.1)"); g.addColorStop(0.7, "rgba(0,0,0,.22)"); g.addColorStop(1, "rgba(255,255,255,.05)"); c.fillStyle = g; c.fill(); WY.arms(c, emb, s * 0.6, h * 0.42, w * 0.33, b); }
    else { c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 8; i++) c.lineTo((w * i) / 8, Math.sin(t * 5 + i * 0.9 + x) * i * h * 0.02); for (let i = 8; i >= 0; i--) c.lineTo((w * i) / 8 - (i === 8 ? w * 0.18 : 0), h * (1 - i * 0.03) + Math.sin(t * 5 + i * 0.9 + x) * i * h * 0.02); c.fillStyle = a; c.fill(); c.strokeStyle = "rgba(20,10,4,.5)"; c.lineWidth = 1; c.stroke(); WY.arms(c, emb, w * 0.42, h * 0.48 + Math.sin(t * 5 + 3) * h * 0.06, h * 0.32, b); } c.restore(); };
})(globalThis.GL, globalThis.WY);
