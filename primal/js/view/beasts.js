/* PRIMAL · view/beasts.js · loads the sculpted animals (assets/beasts, made by tools/bake_beasts.mjs) and their coats of fur. */
import * as THREE from "three";
import { MeshoptDecoder } from "../../vendor/meshopt_decoder.js";
import { SPECIES } from "../data/species.js";
import { dinoSpec } from "./dinobody.js";

const DIR = new URL("../../assets/beasts/", import.meta.url).href, V = "b9e127fa", got = new Map(), cache = new Map();
/** Fetch every animal. step(k) reports progress 0..1. */
export async function loadBeasts(step) {
  await MeshoptDecoder.ready; const ids = Object.keys(SPECIES); let n = 0;
  await Promise.all(ids.map(async (id) => { if (!got.has(id)) for (let t = 0; ; t++) { try { const r = await fetch(`${DIR}${id}.bin?v=${V}`); if (!r.ok) throw new Error(r.status); got.set(id, await r.arrayBuffer()); break; } catch (e) { if (t > 2) throw new Error(`Could not load ${id}`, { cause: e }); await new Promise((r) => setTimeout(r, 400 * (t + 1))); } } step?.(++n / ids.length); }));
}
const attr = (A, n, norm) => new THREE.BufferAttribute(A, n, norm);
function mesh(q, buf, base, grow) {
  const n = q.n, s = q.s, raw = new Uint8Array(n * s), at = (r) => new Uint8Array(buf, base + r[0], r[1]); MeshoptDecoder.decodeVertexBuffer(raw, n, s, at(q.V)); const idx = new Uint8Array(q.i * 4); MeshoptDecoder.decodeIndexBuffer(idx, q.i, 4, at(q.I)); const I32 = new Uint32Array(idx.buffer), D = new DataView(raw.buffer);
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), F = q.mx ? new Uint8Array(n) : null, G = q.mx ? new Int8Array(n * 4) : null;
  for (let v = 0, o = 0; v < n; v++, o += s) { for (let i = 0; i < 3; i++) { P[v * 3 + i] = q.lo[i] + D.getUint16(o + i * 2, true) * q.e; N[v * 4 + i] = D.getInt8(o + 8 + i); } for (let i = 0; i < 4; i++) { C[v * 4 + i] = raw[o + 12 + i]; SI[v * 4 + i] = raw[o + 16 + i]; SW[v * 4 + i] = raw[o + 20 + i]; } if (F) { F[v] = raw[o + 24]; for (let i = 0; i < 3; i++) G[v * 4 + i] = D.getInt8(o + 25 + i); } }
  const g = F ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); g.setAttribute("position", attr(P, 3)); g.setAttribute("normal", attr(N, 4, true)); g.setAttribute("aC", attr(C, 4, true)); g.setAttribute("skinIndex", attr(SI, 4)); g.setAttribute("skinWeight", attr(SW, 4, true)); if (F) { g.setAttribute("aL", attr(F, 1, true)); g.setAttribute("aD", attr(G, 4, true)); g.userData.len = q.mx; }
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(I32) : I32, 1)); g.computeBoundingSphere(); g.boundingSphere.radius *= grow; return g;
}
/** {lods: [near, middle, far], fur, bones, spec}. Unpacked once per species. */
export function beast(id) {
  let g = cache.get(id); if (g) return g; const buf = got.get(id); if (!buf) throw new Error(`${id} is not loaded`); const D = new DataView(buf), hl = D.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), base = 8 + hl, spec = dinoSpec(id), m = head.m;
  g = { id, spec, bones: spec.bones, eye: head.eye || 0, lods: [mesh(m.hi, buf, base, 1.35), mesh(m.mid, buf, base, 1.35), mesh(m.lo, buf, base, 1.35)], fur: m.fur ? mesh(m.fur, buf, base, 1.4) : null }; g.hi = g.lods[0]; spec.shut = head.shut || 0; cache.set(id, g); got.delete(id); return g;
}
/** The same coat drawn in n layers. Each count shares the buffers of the first. */
const coats = new Map();
export function coat(G, n) { const k = G.id + n; let c = coats.get(k); if (c) return c; c = new THREE.InstancedBufferGeometry(); for (const a in G.fur.attributes) c.setAttribute(a, G.fur.attributes[a]); c.setIndex(G.fur.index); const T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = (i + 1) / n; c.setAttribute("aT", new THREE.InstancedBufferAttribute(T, 1)); c.instanceCount = n; c.boundingSphere = G.fur.boundingSphere; coats.set(k, c); return c; }
