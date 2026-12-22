/* Sovereign · render/mesher.js
   Builds one vertex-coloured mesh out of many transformed primitives, so a whole town or ship is a
   single draw call. Also: a gable-roof prism, a hull shape and small colour helpers. */
import * as THREE from "three";

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const cache = new Map();
function base(key, make) { let g = cache.get(key); if (!g) { g = make(); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); cache.set(key, g); } return g; }

export class Mesher {
  /* lod > 0 builds a lighter version for distant views: rounder shapes get fewer sides and
     small details (crenels, crates, fence posts) are left out. */
  constructor(lod = 0) { this.pos = []; this.nor = []; this.col = []; this.lod = lod ? 1 : 0; this.minSize = lod ? 0.085 : 0; }
  _seg(seg, min) { return this.lod ? Math.max(min, Math.ceil(seg / 2)) : seg; }
  _tiny(a, b, c) { return this.lod && Math.max(a, b, c) < this.minSize; }
  addGeo(g, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, jitter = 0) {
    _p.set(x, y, z); _s.set(sx, sy, sz); _q.setFromEuler(_e.set(rx, ry, rz));
    _m.compose(_p, _q, _s);
    const nm = new THREE.Matrix3().getNormalMatrix(_m);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    _c.set(color);
    if (jitter) _c.offsetHSL(0, 0, (Math.random() - 0.5) * jitter);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.length; i += 3) {
      v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(_m);
      n.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(nm).normalize();
      this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(_c.r, _c.g, _c.b);
    }
    return this;
  }
  /* centred on x,z with its base at y */
  box(x, y, z, w, h, d, color, ry = 0, j = 0) { if (this._tiny(w, h, d)) return this; return this.addGeo(base("box", () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), color, x, y, z, w, h, d, 0, ry, 0, j); }
  cyl(x, y, z, r, h, color, seg = 8, r2 = null) { if (this._tiny(r * 2, h, 0)) return this; seg = this._seg(seg, 4); return this.addGeo(base("cyl" + seg + (r2 != null ? "t" + (r2 / r).toFixed(2) : ""), () => new THREE.CylinderGeometry(r2 != null ? r2 / r : 1, 1, 1, seg).translate(0, 0.5, 0)), color, x, y, z, r, h, r); }
  cone(x, y, z, r, h, color, seg = 8, ry = 0) { if (this._tiny(r * 2, h, 0)) return this; seg = this._seg(seg, 4); return this.addGeo(base("cone" + seg, () => new THREE.ConeGeometry(1, 1, seg).translate(0, 0.5, 0)), color, x, y, z, r, h, r, 0, ry); }
  sphere(x, y, z, r, color, seg = 6, sy = 1) { if (this._tiny(r * 2, 0, 0)) return this; seg = this._seg(seg, 4); return this.addGeo(base("sph" + seg, () => new THREE.SphereGeometry(1, seg, Math.max(3, seg - 2))), color, x, y, z, r, r * sy, r); }
  /* gable roof: ridge along local x */
  gable(x, y, z, w, h, d, color, ry = 0) { return this.addGeo(base("gable", prism), color, x, y, z, w, h, d, 0, ry, 0); }
  hip(x, y, z, w, h, d, color, ry = 0) { return this.addGeo(base("hip", () => new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)), color, x, y, z, w, h, d, 0, ry, 0); }
  /** one flat-shaded triangle in world space (for ground draped over terrain: fields, yards) */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, color) {
    _c.set(color);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; [bx, by, bz, cx, cy, cz] = [cx, cy, cz, bx, by, bz]; }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) { this.nor.push(nx, ny, nz); this.col.push(_c.r, _c.g, _c.b); }
    return this;
  }
  /** a cylinder lying on its side along the local x axis (a mill wheel, a barrel on its flank) */
  cylX(x, y, z, r, len, color, seg = 8, ry = 0) { seg = this._seg(seg, 4); return this.addGeo(base("cylx" + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg).rotateZ(Math.PI / 2)), color, x, y, z, len, r, r, 0, ry, 0); }
  plane(x, y, z, w, d, color, ry = 0) { return this.addGeo(base("plane", () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), color, x, y, z, w, 1, d, 0, ry, 0); }
  quadV(x, y, z, w, h, color, ry = 0) { return this.addGeo(base("quadv", () => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)), color, x, y, z, w, h, 1, 0, ry, 0); }
  hull(x, y, z, len, beam, depth, color, ry = 0) { return this.addGeo(base("hull", hullGeo), color, x, y, z, len, depth, beam, 0, ry, 0); }
  merlons(cx, y, cz, len, ry, thick, size, color) {
    // far away a row of crenels reads as a single parapet strip
    if (this.lod) return this.addGeo(base("box", () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), color, cx, y, cz, len, size * 0.6, thick, 0, ry, 0);
    const n = Math.max(2, Math.floor(len / (size * 2)));
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * len - len / 2; this.box(cx + c * t, y, cz - s * t, size, size, thick, color, ry); }
    return this;
  }
  get count() { return this.pos.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

function prism() {
  // unit gable: width 1 (x, ridge direction), depth 1 (z), height 1, base at y=0
  const v = [
    -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0, // front slope
    0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0, // back slope
    -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0, // gable left
    0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0, // gable right
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
function hullGeo() {
  // a boat hull: length along x (1), beam along z (1), depth (1), deck at y=0, keel at y=-1
  const seg = 10, out = [];
  const shape = (t) => { const a = Math.abs(t - 0.5) * 2; return 1 - Math.pow(a, 2.2); };
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, x = t - 0.5, w = shape(t) * 0.5, sheer = Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.35;
    pts.push({ x, w, top: sheer, bot: -0.85 * (0.3 + 0.7 * shape(t)) });
  }
  for (let i = 0; i < seg; i++) {
    const a = pts[i], b = pts[i + 1];
    for (const side of [1, -1]) {
      // side panel: top edge to keel
      const A = [a.x, a.top, a.w * side], Bv = [b.x, b.top, b.w * side], C = [b.x, b.bot, 0], D = [a.x, a.bot, 0];
      if (side > 0) out.push(...A, ...D, ...C, ...A, ...C, ...Bv); else out.push(...A, ...C, ...D, ...A, ...Bv, ...C);
    }
    // deck
    out.push(a.x, a.top * 0.6, -a.w, a.x, a.top * 0.6, a.w, b.x, b.top * 0.6, b.w, a.x, a.top * 0.6, -a.w, b.x, b.top * 0.6, b.w, b.x, b.top * 0.6, -b.w);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

export const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); };
export const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
