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
  // stone round windows, corners and dishes: fewer corners from `far` metres on, where you cannot tell
  if (!low) for (const [k, size, far] of [['quoinl', 0.1, 62], ['quoinr', 0.1, 62], ['warch', 0.11, 62], ['wflat', 0.09, 62], ['wtall', 0.09, 62], ['dish', 0.2, 95], ['solar', 0.25, 95], ['shutter', 0.06, 62], ['pila', 0.1, 80]]) if (K[k] && !K[k].plain) { const g = K[k].parts[0][0], r = rough(g, size), n = (q) => q.index?.count ?? q.attributes.position.count; if (K[k].parts.length === 1 && n(r) < n(g) * 0.7) K[k].plain = [r, far]; }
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
// The shadows of what never moves (houses, trees, parked cars) are kept in a picture of their own. In between only what moves is drawn on top of a copy of it.
//   S.still(object)   this never moves (or says so itself with city.changed)      S.again()   draw the still ones again: the sun or the box has moved, or something was built
export function lightShadows(renderer, scene) {
  const s = renderer.shadowMap, draw = s.render, was = new Map(), still = new Set(), hid = [], fronts = new Set(), full = new Map(), F = new T.Vector3(); let fresh = true, keep = null, off = false;
  const S = { still(o) { still.add(o); fresh = true; return o; }, again() { fresh = true; }, gone(o) { still.delete(o); fronts.delete(o); },
    // lists of things all around you: the ones you can see go to the front of the list, and the picture takes only those. Shadows still take all of them
    front(m) { fronts.add(m); return m; },
    aim(cam) {
      cam.getWorldDirection(F); const steep = Math.abs(F.y) > 0.5, l = Math.hypot(F.x, F.z) || 1, fx = F.x / l, fz = F.z / l, half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.12 + Math.abs(F.y) * 0.5, lim = Math.cos(Math.min(3.1, half)), cx = cam.position.x, cz = cam.position.z;
      for (const m of fronts) {
        const all = m.count; if (!all || !m.visible || steep) continue; const A = m.instanceMatrix.array, C = m.instanceColor?.array, see = (i) => { const x = A[i * 16 + 12] - cx, z = A[i * 16 + 14] - cz, d = Math.hypot(x, z); return d < 9 || x * fx + z * fz > d * lim - 3; };
        let a = 0, b = all - 1, moved = false; for (;;) { while (a <= b && see(a)) a++; while (a <= b && !see(b)) b--; if (a >= b) break; for (let k = 0; k < 16; k++) { const t = A[a * 16 + k]; A[a * 16 + k] = A[b * 16 + k]; A[b * 16 + k] = t; } if (C) for (let k = 0; k < 3; k++) { const t = C[a * 3 + k]; C[a * 3 + k] = C[b * 3 + k]; C[b * 3 + k] = t; } moved = true; }
        if (moved) { m.instanceMatrix.needsUpdate = true; if (C) m.instanceColor.needsUpdate = true; } full.set(m, all); m.count = a;
      }
    },
    rest() { for (const [m, n] of full) m.count = n; full.clear(); }, get count() { return S.n; }, n: [0, 0], free() { keep?.dispose(); keep = null; fresh = true; } };
  const away = (o) => { if (o.visible) { o.visible = false; hid.push(o); } }, back = () => { for (const o of hid) o.visible = true; hid.length = 0; };
  const onlyStill = () => { const path = new Set(); for (const o of still) for (let q = o; q; q = q.parent) path.add(q); const go = (o) => { for (const c of o.children) { if (still.has(c)) continue; if (path.has(c)) go(c); else away(c); } }; go(scene); };
  const copy = (from, to) => { const gl = renderer.getContext(), P = renderer.properties, a = P.get(from).__webglFramebuffer, b = P.get(to).__webglFramebuffer, w = from.width, h = from.height; renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, a); renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); };
  s.render = (lights, sc, cam) => {
    if (!s.enabled || (!s.autoUpdate && !s.needsUpdate)) return draw.call(s, lights, sc, cam);
    for (const [m, g] of simple) { was.set(m, m.geometry); m.geometry = g; } const part = [...full.keys()].map((m) => [m, m.count]); for (const [m, n] of full) m.count = n;
    try {
      const l = lights.length === 1 && lights[0].isDirectionalLight && sc === scene && !off ? lights[0].shadow : null, had = l?.map;
      if (!l || !had) { fresh = true; return draw.call(s, lights, sc, cam); }
      if (had.width !== l.mapSize.x) { had.dispose(); l.map = null; fresh = true; return draw.call(s, lights, sc, cam); }
      const one = s.needsUpdate, auto = s.autoUpdate;
      if (fresh || !keep || keep.width !== had.width) {
        if (keep?.width !== had.width) { keep?.dispose(); keep = new T.WebGLRenderTarget(had.width, had.height, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); renderer.initRenderTarget(keep); }
        onlyStill(); try { draw.call(s, lights, sc, cam); } finally { back(); } copy(had, keep); s.needsUpdate = one; s.autoUpdate = auto; fresh = false; S.n[0]++;
      }
      const clear = renderer.clear; renderer.clear = () => { copy(keep, had); }; for (const o of still) away(o); S.n[1]++;
      try { draw.call(s, lights, sc, cam); } finally { renderer.clear = clear; back(); }
    } finally { for (const [m, g] of was) m.geometry = g; was.clear(); for (const [m, n] of part) m.count = n; }
  };
  S.off = (v) => { off = v; fresh = true; }; return S;
}
// computers: a place you left (Abdali Mall, Taj Mall, the office) stays ready, but its shapes and pictures leave the graphics card. They go back there by themselves when you return
export function makeTidy(scene, places) {
  let t = 0; const out = new Map();
  return (dt) => {
    if ((t += dt) < 5) return; t = 0; const used = new Set(), idle = new Set(), pics = (o, f) => { for (const m of [o.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) f(m[k]); for (const k in m.userData?.U ?? {}) { const v = m.userData.U[k]?.value; if (v?.isTexture) f(v); } } };
    const all = (o) => { if (o.geometry) used.add(o.geometry); pics(o, (q) => used.add(q)); for (const c of o.children) if (!places().includes(c)) all(c); }, rest = (o, hidden) => { hidden ||= !o.visible; if (o.geometry) (hidden ? idle : used).add(o.geometry); pics(o, (q) => (hidden ? idle : used).add(q)); for (const c of o.children) rest(c, hidden); };
    all(scene); for (const g of places()) rest(g, false);
    for (const q of idle) { if (used.has(q)) { out.delete(q); continue; } const n = (out.get(q) ?? 0) + 1; out.set(q, n); if (n === 4) q.dispose(); } for (const q of out.keys()) if (!idle.has(q)) out.delete(q);
  };
}
