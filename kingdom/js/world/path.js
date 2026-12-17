/* Sovereign · world/path.js
   A* on the world grid (8 directions). cost(i) returns the cost of entering cell i (Infinity = blocked).
   Used for roads at world creation, army marches over land and fleet voyages over water. */
import { Heap } from "../core/util.js";

let G = null, CAME = null, STAMP = null, stamp = 0;

export function findPath(W, H, start, goal, cost, maxExpand = 60000, minStep = 0.3) {
  const N = W * H;
  if (!G || G.length !== N) { G = new Float32Array(N); CAME = new Int32Array(N); STAMP = new Uint32Array(N); }
  stamp++;
  const gx = goal % W, gy = (goal / W) | 0;
  const hfun = (i) => { const dx = Math.abs((i % W) - gx), dy = Math.abs(((i / W) | 0) - gy); return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * minStep; };
  const heap = new Heap();
  G[start] = 0; CAME[start] = -1; STAMP[start] = stamp;
  heap.push(start, hfun(start));
  let expanded = 0;
  while (heap.size) {
    const i = heap.pop();
    if (i === goal) break;
    if (++expanded > maxExpand) return null;
    const x = i % W, y = (i / W) | 0, g = G[i];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      let c = j === goal ? Math.min(cost(j), 1) : cost(j);
      if (!(c < Infinity)) continue;
      if (dx && dy) {
        // no corner cutting through blocked cells
        if (!(cost(y * W + nx) < Infinity) || !(cost(ny * W + x) < Infinity)) continue;
        c *= 1.414;
      }
      const ng = g + c;
      if (STAMP[j] !== stamp || ng < G[j]) { STAMP[j] = stamp; G[j] = ng; CAME[j] = i; heap.push(j, ng + hfun(j)); }
    }
  }
  if (STAMP[goal] !== stamp) return null;
  const cells = [];
  for (let c = goal; c !== -1; c = CAME[c]) cells.push(c);
  cells.reverse();
  return { cells, cost: G[goal] };
}
