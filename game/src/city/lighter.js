// Things that make the game lighter without a change you can see: smaller pictures in the memory of a phone, simple shapes further away, simple shapes for shadows.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { rough } from './rough.js';

// one picture from a file, however many materials ask for it: they share it, so it is in the memory once. max: phones make it this wide (0: as it is)
const files = new Map();
export function picture(url, max) {
  const t = new T.Texture(), had = files.get(url);
  if (had) { t.source = had.source; if (had.done) t.needsUpdate = true; else had.wait.push(t); return t; }
  const o = { source: t.source, wait: [t], done: false }; files.set(url, o);
  new T.ImageLoader().load(url, (i) => {
    const k = max / Math.max(i.width, i.height); let d = i;
    if (max && k < 1) { d = document.createElement('canvas'); d.width = Math.round(i.width * k); d.height = Math.round(i.height * k); const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, d.width, d.height); }
    o.source.data = d; o.done = true; for (const q of o.wait) q.needsUpdate = true; o.wait = null;
  }, undefined, () => { files.delete(url); console.warn('picture', url); });
  return t;
}

// phones: every picture inside a model is made smaller while it loads, wherever in the game the model is asked for: colours at most `max` dots wide, bumps and shine half of that
const models = new Set();
export function smallPictures(max) {
  const parse = GLTFLoader.prototype.parse, small = async (g) => {
    const all = new Map(), jobs = [];
    for (const s of g.scenes ?? []) s.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k]?.isTexture) { all.set(m[k].source, Math.max(all.get(m[k].source) ?? 0, k === 'map' ? max : max / 2)); models.add(new WeakRef(m[k])); } if (o.geometry) models.add(new WeakRef(o.geometry)); });
    for (const [s, most] of all) {
      const i = s.data, k = most / Math.max(i?.width ?? 0, i?.height ?? 0); if (!(k < 1)) continue;
      jobs.push(createImageBitmap(i, { resizeWidth: Math.round(i.width * k), resizeHeight: Math.round(i.height * k), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then((b) => { s.data = b; s.needsUpdate = true; i.close?.(); }, () => {})); // an old browser that cannot do this keeps the big one
    }
    await Promise.all(jobs);
  };
  GLTFLoader.prototype.parse = function (data, path, ok, no) { return parse.call(this, data, path, (g) => small(g).then(() => ok(g)), no); };
}
// phones: models that stood in no scene for a while (people of the airport, a bus that is gone) leave the graphics memory. If one comes back, it is sent there again by itself
export function makeSweeper(scene) {
  let t = 0; const out = new WeakMap();
  return (dt) => {
    if ((t += dt) < 6) return; t = 0; const used = new Set();
    scene.traverse((o) => { if (o.isInstancedMesh && !o.count) return; if (o.geometry) used.add(o.geometry); for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k]?.isTexture) used.add(m[k].source); });
    for (const r of models) { const x = r.deref(); if (!x) { models.delete(r); continue; } if (used.has(x.isTexture ? x.source : x)) { out.delete(x); continue; } const n = (out.get(x) ?? 0) + 1; out.set(x, n); if (n === 2) x.dispose(); }
  };
}

// phones: once a shape is in the graphics memory, its copy in the normal memory is thrown away. Only for shapes nobody reads or changes later
const gone = function () { this.array = new this.array.constructor(0); };
export const once = (g) => { for (const k in g.attributes) g.attributes[k].onUpload(gone); g.index?.onUpload(gone); return g; };

// leaves are single cards of 4 points: keep one in every `n` and make it bigger, so a bush stays as full
function cards(g, n, grow) {
  const out = new T.BufferGeometry(), I = g.index.array, pick = [], idx = [];
  for (let c = 0; c * 6 < I.length; c += n) { const v = [...new Set(I.slice(c * 6, c * 6 + 6))], at = pick.length; pick.push(...v); for (let e = 0; e < 6; e++) idx.push(at + v.indexOf(I[c * 6 + e])); }
  for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize, A = new a.array.constructor(pick.length * s); pick.forEach((v, i) => { for (let e = 0; e < s; e++) A[i * s + e] = a.array[v * s + e]; }); out.setAttribute(k, new T.BufferAttribute(A, s, a.normalized)); }
  const P = out.attributes.position.array;
  for (let c = 0; c < P.length; c += 12) for (let e = 0; e < 3; e++) { const m = (P[c + e] + P[c + 3 + e] + P[c + 6 + e] + P[c + 9 + e]) / 4; for (let v = 0; v < 4; v++) P[c + v * 3 + e] = m + (P[c + v * 3 + e] - m) * grow; }
  out.setIndex(idx); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}

// K[kind].light: what is drawn from `at` metres on. Also joins pieces that have the same material, so they cost one draw call instead of two
export function lightKinds(K, low) {
  const at = low ? 11 : 24;
  for (const k of ['boug', 'shrub', 'vine', 'trough', 'bed']) {
    if (!K[k]) continue; const p = K[k].parts, leaf = p.at(-1), wood = p.slice(0, -1), one = wood.length > 1 ? mergeGeometries(wood.map((q) => q[0])) : wood[0][0];
    one.computeBoundingSphere(); one.computeBoundingBox();
    K[k].parts = [[one, wood[0][1]], leaf];
    K[k].light = { at, parts: [[rough(one, k === 'trough' || k === 'bed' ? 0.09 : 0.07), wood[0][1]], [cards(leaf[0], 3, 1.62), leaf[1]]] };
  }
  for (const [k, size] of [['leaf', 0.07], ['roller', 0.05], ['seats', 0.07], ['bin', 0.09], ['bench', 0.06], ['crates', 0.08], ['post', 0.05], ['awning', 0.1]]) if (K[k]) { const p = K[k].parts; K[k].light = { at: low ? 14 : 30, parts: p.map(([g, m]) => [rough(g, size), m]) }; }
}

// Shadows: a dot of the shadow picture is about 6 cm on the ground, so a shape with fewer corners throws the same shadow
const simple = new Map();
export const shadowShape = (mesh, g) => { if (g && g !== mesh.geometry) simple.set(mesh, g); return mesh; };
export const noShadowShape = (mesh) => simple.delete(mesh);
export function lightShadows(renderer) {
  const s = renderer.shadowMap, draw = s.render, was = new Map();
  s.render = (...a) => {
    if (!s.enabled || (!s.autoUpdate && !s.needsUpdate)) return draw.apply(s, a);
    for (const [m, g] of simple) { was.set(m, m.geometry); m.geometry = g; }
    try { draw.apply(s, a); } finally { for (const [m, g] of was) m.geometry = g; was.clear(); }
  };
}
