// Keeps the right pieces of Amman loaded: full detail close by, plain houses further out.
import { nearCircle, ballsAt } from './firstcircle.js';
import { glowMat, greenMat } from './time.js';
import * as T from 'three';
import { Geo } from './geo.js';
import { facadeMaterial, surfaceMaterials, BOUNCE } from './facade.js';
import { makeProps } from './props.js';
import { makeKit, kitColour } from './kit.js';
import { KINDS, colourOf, loadCars, parkedKind, tint } from './cars.js';
import { makeImpostors } from './impostor.js';
import { oldLook } from './oldlook.js';
import { dress, loadParts, useParts } from './parts.js';
import { makeOcclusion } from './occlusion.js';
import { rough as coarse } from './rough.js';
import { lightKinds, shadowShape, noShadowShape, once } from './lighter.js';

// upright iron bars with two rails, drawn once and repeated
function railing() {
  const k = document.createElement('canvas'); k.width = 64; k.height = 128; const g = k.getContext('2d');
  g.fillStyle = '#fff'; for (const x of [12, 44]) { g.fillRect(x, 6, 8, 122); g.beginPath(); g.moveTo(x - 3, 12); g.lineTo(x + 4, 0); g.lineTo(x + 11, 12); g.fill(); } g.fillRect(0, 22, 64, 7); g.fillRect(0, 112, 64, 8);
  const t = new T.CanvasTexture(k); t.wrapS = T.RepeatWrapping; t.repeat.set(3.6, 1); t.anisotropy = 8;
  return new T.MeshStandardMaterial({ color: '#1a1b1d', alphaMap: t, alphaTest: 0.35, side: T.DoubleSide, roughness: 0.6 });
}
// cut one mesh into 3 x 3 parts that share their points, so parts behind you, far away or behind houses cost nothing
const third = (v, S) => Math.max(0, Math.min(2, Math.floor((v / S) * 3)));
function tiles(ge, S, box) {
  const I = ge.index.array, A = ge.attributes.position, P = A.array, n = A.itemSize, big = P.length / n > 65535, bin = Array.from({ length: 9 }, () => []),
    at = box ? (i, c) => box[c] + (P[i * n + c] / 65535) * box[c + 3] : (i, c) => P[i * n + c];
  for (let q = 0; q < I.length; q += 3) bin[third(at(I[q], 0), S) + 3 * third(at(I[q], 2), S)].push(I[q], I[q + 1], I[q + 2]);
  return bin.map((l, k) => {
    if (!l.length) return null;
    const g = new T.BufferGeometry(), B = new T.Box3(), v = new T.Vector3();
    for (const k in ge.attributes) g.setAttribute(k, ge.attributes[k]);
    g.setIndex(new T.BufferAttribute(big ? new Uint32Array(l) : new Uint16Array(l), 1));
    for (const i of l) B.expandByPoint(v.set(at(i, 0), at(i, 1), at(i, 2)));
    g.userData = { box: B, tile: k };
    if (box) { const m = new T.Matrix4().makeTranslation(box[0], box[1], box[2]).scale(v.set(box[3], box[4], box[5])).invert(); g.boundingBox = B.clone().applyMatrix4(m); } else g.boundingBox = B;
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere());
    return g;
  }).filter(Boolean);
}
export async function makeCity({ shadows, scene, renderer, cam, base, tex, low, near = low ? 240 : 620, far = low ? 1000 : 3600 }) {
  const old = oldLook, FAR = far, NEAR = near; let reach = 1;
  const [geo, carShapes, P0] = await Promise.all([new Geo(base).open(), loadCars(base), old ? null : loadParts(base)]),
    S = geo.meta.cell,
    mats = { wall: facadeMaterial(tex, low), ...surfaceMaterials(tex), extra: extraMat(tex), rail: railing(), wire: new T.LineBasicMaterial({ color: '#17181a', transparent: true, opacity: 0.8 }) },
    { K, lampU, carM, siren } = makeProps(low, carShapes),
    kit = makeKit({ tex, low, wall: mats.wall, simple: !old }),
    cells = new Map(),
    root = new T.Group(),
    stats = { made: 0, ms: 0, busy: 0 };
  scene.add(root); shadows?.still(root); Object.assign(K, kit); const pool = P0 && useParts({ K, P: P0, fine: kit.fine, low, tex, scene, still: (o) => shadows?.front(shadows.still(o)) ?? o, gone: shadows?.gone }); delete K.fine; if (!old) lightKinds(K, low);
  const flat = makeImpostors({ K, low }), occ = makeOcclusion({ renderer, cam }), TREE = low ? 70 : 150;
  flat.bake(renderer);
  // the builder of the streets runs beside the game. It leaves hundreds of MB of used-up lists behind, and a phone does not clean them up in time: there it is closed after some squares and a fresh one takes over
  let w = null, built = 0;
  const hire = () => {
    w?.terminate(); built = 0; w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    w.postMessage({ open: new URL(base, location.href).href, old: oldLook }); w.onmessage = got;
  };
  hire();
  // directions in 4 bytes instead of 12
  const slim = (g) => { const a = g.attributes.normal?.array; if (!a) return; const n = a.length / 3, d = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(a[i * 3 + c] * 127); g.setAttribute('normal', new T.BufferAttribute(d, 4, true)); };
  const geom = (o, keys) => {
    const g = new T.BufferGeometry();
    for (const [k, n] of keys) { // numbers from the worker come in several sizes, see Buf.out there
      const a = o[k], small = a instanceof Int8Array || a instanceof Uint8Array || (k === 'position' && a instanceof Uint16Array);
      g.setAttribute(k, small ? new T.BufferAttribute(a, 4, true) : a instanceof Uint16Array ? new T.Float16BufferAttribute(a, n) : new T.BufferAttribute(a, n));
    }
    g.setIndex(new T.BufferAttribute(o.index, 1));
    if (g.index.count) g.computeBoundingSphere();
    return g;
  };
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), P = new T.Vector3(), col = new T.Color();
  // object pool: when a square of the city is left behind, its lists of trees, cars and tanks go back on a shelf and are filled again
  const shelf = new Map(), CARS = low ? 32 : 90, STEP = low ? 6 : 12,
    SMALL = /^(boug|shrub|trough|lantern|seats|bed|bin|post|board|crates|bench|vine|plate|leaf|roller|cooler|baluster|rainpipe|juliet|grille|sign|rock|bush|blue|noentry|nose|shutter)$/; // their shadows are only seen close by, and mirrors leave them out
  const shade = new Map(); for (const k in K) K[k].light?.parts.forEach(([g], i) => shade.set(K[k].parts[i][0], g)); // the shadow of a thing close by comes from its light shape
  function take(ge, mt, n) {
    const cap = 2 ** Math.ceil(Math.log2(Math.max(n, 8))), key = ge.uuid + cap, l = shelf.get(key), m = l?.pop() ?? shadowShape(new T.InstancedMesh(ge, mt, cap), shade.get(ge));
    m.userData = { key, n }; m.count = n; m.visible = true; m.boundingSphere = m.boundingBox = null; m.instanceMatrix.clearUpdateRanges(); m.instanceColor?.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true;
    if (mt.userData.depth) m.customDepthMaterial = mt.userData.depth;
    api.pool[l && m.parent === null && m.used ? 'again' : 'made']++; m.used = true;
    return m;
  }
  function give(m) { const l = shelf.get(m.userData.key) ?? shelf.set(m.userData.key, []).get(m.userData.key); if (l.length < (low ? 3 : 12)) l.push(m); else { noShadowShape(m); m.dispose(); } }
  // things that have a full shape for close by: remember where they stand
  function keep(g, kind, list, set) {
    const m = new Float32Array(list.length * 16), c = list[0].color ? new Float32Array(list.length * 3) : null;
    list.forEach((q, i) => { set(q); M.toArray(m, i * 16); if (c) tint(col, q).toArray(c, i * 3); });
    ((g.userData.hi ??= {})[kind] ??= []).push({ m, c });
  }
  function instances(g, kind, all, set) {
    const by = {}, few = !g.userData.detail || /blue|noentry|solar|lamp|pole|mdome|minaret/.test(kind); // thin or few things stay in one draw call
    for (const q of all) (by[few ? 9 : third(q[0], S) + 3 * third(q[2], S)] ??= []).push(q);
    for (const k in by) block(g, kind, by[k], set, +k);
  }
  function block(g, kind, list, set, tile) {
    if (pool) pool.kind = K[kind].hi?.r;
    const n = list.length;
    // a to b: how far away it is drawn. thin: every single one is checked, not only the whole square (see thin below)
    const add = (geo_, mat, a, b, sh, thin_ = true, hard = false) => {
      const m = take(geo_, mat, n);
      list.forEach((q, i) => {
        set(q);
        m.setMatrixAt(i, M);
        if (q.color) m.setColorAt(i, tint(col, q));
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = sh;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      Object.assign(m.userData, { a, b, bs: m.boundingSphere, tile, tall: true, sh, cast: SMALL.test(kind) ? (low ? 14 : 50) : 1e9, small: SMALL.test(kind) });
      // end: without a partner for further away, a little later than asked, so nothing disappears close to you
      if (thin_) Object.assign(m.userData, { end: hard ? b : low ? (b > 100 ? b * 0.6 : b) + STEP : b * 1.25 + STEP, all: m.instanceMatrix.array.slice(0, n * 16), tint: m.instanceColor?.array.slice(0, n * 3), src: K[kind].dim ? list : null, at: null });
      g.add(m);
    };
    if (K[kind].lod) { // parked cars: the light shape close by, a very rough one beyond
      add(K[kind].lod[0], K[kind].parts[0][1], 0, CARS, true, true, true); add((K[kind].coarse ??= coarse(K[kind].lod[0], 0.42)), K[kind].parts[0][1], CARS, K[kind].lod[1], true);
    }
    else if (flat.geo[kind]) {
      // close: the real tree. Further: one flat picture for each tree
      const hi = g.userData.detail && K[kind].hi;
      if (hi) keep(g, kind, list, set); else if (g.userData.detail) for (const [ge, mt] of K[kind].parts) add(ge, mt, 0, TREE, true, false);
      add(flat.geo[kind], hi ? pool.far(flat.mat) : flat.mat, g.userData.detail && !hi ? TREE : 0, low ? 900 : 2200, false, false);
    } else {
      const sh = K[kind].shadow ?? kind !== 'dish', hi = g.userData.detail && K[kind].hi; // hi: close by, the full shape is drawn by the pool in parts.js and this simple one steps aside
      const light = g.userData.detail && !hi ? K[kind].light : null, cut = light?.at ?? K[kind].plain?.[1]; // plain, light: a lighter shape from that distance on
      if (light) for (const [ge, mt] of light.parts) add(ge, mt, cut, K[kind].far, sh); else if (cut) add(K[kind].plain[0], K[kind].parts[0][1], cut, K[kind].far, sh && !(hi && kit[kind]));
      for (const [ge, mt] of K[kind].parts) add(ge, hi ? pool.far(mt) : mt, 0, cut ?? K[kind].far, sh && !(hi && kit[kind] && kind !== 'cornice'), true, !!cut); // the shadow of a window frame is only seen close by
      if (hi) keep(g, kind, list, set);
    }
  }
  function got({ data: o }) {
    stats.busy = 0; built++;
    const key = o.i + ',' + o.j, c = cells.get(key);
    if (o.error) console.error('city piece failed', key, o.error);
    if (!c || o.error) return;
    stats.made++;
    stats.ms += o.ms;
    const g = new T.Group();
    g.position.set(o.i * S, 0, o.j * S);
    g.userData.detail = o.detail;
    const mesh = (ge, mt, cast) => {
      if (!ge.index.count) return;
      const m = new T.Mesh(ge, mt);
      m.castShadow = !!cast;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const gg = geom(o.ground, [['position', 3], ['kind', 4], ['yd', 4], ['ao', 1]]);
    gg.computeVertexNormals(); slim(gg);
    for (const t of o.detail ? tiles(gg, S) : [gg]) mesh(t, mats.ground); // cut in parts, so what is behind you costs nothing
    { const rg = geom(o.road, [['position', 3], ['r', 4]]); rg.computeVertexNormals(); slim(rg); if (rg.index.count) for (const t of o.detail ? tiles(rg, S) : [rg]) mesh(t, mats.road); }
    for (const [ge, mt] of [[geom(o.paint, [['position', 3], ['r', 4]]), mats.paint], [geom(o.pave, [['position', 3], ['r', 4], ['ao', 1]]), mats.pave]]) {
      if (!ge.index.count) continue;
      ge.setAttribute('normal', new T.BufferAttribute(new Int8Array(ge.attributes.position.count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true)); // flat, shared by all parts
      for (const t of o.detail ? tiles(ge, S) : [ge]) mesh(t, mt); // cut in parts, so what is behind you costs nothing
    }
    // walls, roofs and balconies: cut in 9 parts close by, one part further out
    for (const [k, keys, mt] of [['wall', [['position', 3], ['normal', 3], ['fa', 4], ['fb', 4], ['fg', 4]], mats.wall], ['roof', [['position', 3], ['r', 4]], mats.roof], ['extra', [['position', 3], ['normal', 3], ['color', 3]], mats.extra]]) {
      if (!o[k].index.length) continue;
      const ge = geom(o[k], keys), box = o[k].box, cut = o.detail && !(low && k === 'roof'), list = cut ? tiles(ge, S, box) : [ge];
      for (const t of list) {
        const m = mesh(t, mt, 1);
        if (box) { m.position.set(box[0], box[1], box[2]); m.scale.set(box[3], box[4], box[5]); }
        m.userData = { a: 0, b: k === 'extra' && low ? 400 : 1e5, bs: t.userData.box ? t.userData.box.getBoundingSphere(new T.Sphere()) : null, box: t.userData.box ?? (box && new T.Box3(V.set(box[0], box[1], box[2]).clone(), V.set(box[0] + box[3], box[1] + box[4], box[2] + box[5]).clone())), tile: cut ? t.userData.tile : 9, tall: true };
      }
    }
    { const r = geom(o.rail, [['position', 3], ['uv', 2]]); if (r.index.count) { r.computeVertexNormals(); for (const t of o.detail && !low ? tiles(r, S) : [r]) { const m = mesh(t, mats.rail, 1); m.receiveShadow = false; if (o.detail && !low) m.userData = { a: 0, b: 1e5, bs: t.boundingSphere, box: t.boundingBox, tile: t.userData.tile, tall: true }; } } }
    if (o.wires.length) { const w = new T.BufferGeometry(); w.setAttribute('position', new T.BufferAttribute(o.wires, 3)); w.setAttribute('normal', new T.BufferAttribute(new Float32Array(o.wires.length), 3)); g.add(new T.LineSegments(w, mats.wire)); }
    for (const m of g.children) if (!m.isInstancedMesh && !m.geometry.attributes.normal) m.geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const each = (a, n, f) => { const l = []; for (let i = 0; i < a.length; i += n) l.push(f(a.subarray(i, i + n))); return l; };
    const plain = (q) => M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(0, q[3], 0)), V.set(q[4], q[5] ?? q[4], q[4]));
    for (const k of ['bush', 'rock', 'lamp', 'pole', 'tree', 'cypress', 'palm', 'blue', 'noentry', 'dish', 'solar'])
      instances(g, k, each(o.inst[k], o.detail && /tree|cypress|palm/.test(k) ? 6 : 5, (a) => { const q = [...a]; if (k === 'bush') q.color = ['#c9b987', '#b9c08a', '#d8c99a', '#9fae78'][Math.floor(a[3] * 10) % 4]; if (k === 'tree' || k === 'cypress') q.color = ['#ffffff', '#e4f0d0', '#cfe0b8', '#f3ecc8'][Math.floor(a[3] * 40) % 4]; return q; }), plain);
    instances(g, 'tank', each(o.inst.tank, 6, (a) => { const q = [...a]; q.color = a[5] ? '#f1f1ec' : '#26282b'; return q; }), (q) => M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(0, q[3], 0)), V.setScalar(q[4])));
    for (const k in kit) if (k !== 'fine') instances(g, k, each(o.inst[k], 8, (a) => { const q = [...a]; q.color = kitColour(k, a[6], a[7]); return q; }), (q) => M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(0, q[3], 0)), V.set(q[4], q[5], 1)));
    c.extra = null;
    if (P0 && o.detail) { // door leaves, awnings, plants and bins
      const d = dress(o.inst, (a, b) => { const x = a + o.i * S, z = b + o.j * S; try { return geo.street(x, z).d > 0.35 ? geo.foot(x, z) : null; } catch { return null; } });
      c.extra = d.solid;
      for (const k in d.L) if (d.L[k].length) instances(g, k, d.L[k], plain);
    }
    { // the light of every street lamp, seen from far away at night
      const l = [];
      for (let i = 0, a = o.inst.lamp; i < a.length; i += 5) l.push(a[i], a[i + 1] + 3.72, a[i + 2]);
      for (let i = 0, a = o.inst.pole; i < a.length; i += 5) l.push(a[i] - 2 * Math.cos(a[i + 3]), a[i + 1] + 6.7, a[i + 2] + 2 * Math.sin(a[i + 3]));
      c.lamps = l.map((v, k) => v + (k % 3 === 0 ? o.i * S : k % 3 === 2 ? o.j * S : 0));
      if (l.length) { const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(l, 3)); const m = new T.Points(w, glowMat); m.renderOrder = 5; g.add(m); }
    }
    { // mosques: colour of the dome from its own number; green light round the balcony at night
      const DC = ['#7fa394', '#e9e6dc', '#b9bfbd', '#4f8a6b', '#d9d2bd', '#8fa9b8'], l = [];
      instances(g, 'mdome', each(o.inst.mdome, 5, (a) => { const q = [...a]; q.color = DC[a[3] % 6]; return q; }), (q) => M.compose(P.set(q[0], q[1], q[2]), Q.identity(), V.setScalar(q[4])));
      instances(g, 'minaret', each(o.inst.minaret, 5, (a) => [...a]), (q) => M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(0, q[3], 0)), V.set(q[4], 0.82 + (q[3] % 7) * 0.06, q[4])));
      for (let i = 0, a = o.inst.minaret; i < a.length; i += 5) { const h = 0.82 + (a[i + 3] % 7) * 0.06; for (const [d, e] of [[1.75, 19.9], [0, 25.4]]) for (let k = 0; k < (d ? 4 : 1); k++) l.push(a[i] + Math.sin(k * 1.571) * d * a[i + 4], a[i + 1] + e * h, a[i + 2] + Math.cos(k * 1.571) * d * a[i + 4]); }
      if (l.length) { const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(l, 3)); const m = new T.Points(w, greenMat); m.renderOrder = 5; g.add(m); }
    }
    const cars = Object.fromEntries(KINDS.map((k) => [k, []]));
    for (const q of [...each(o.inst.car, 6, (a) => [...a]), ...each(o.inst.lotcar, 6, (a) => [...a])]) {
      if (taken.has(spotKey(q[0] + o.i * S, q[2] + o.j * S))) continue; // somebody drove it away
      if (api.standing?.().some((e) => { const dx = q[0] + o.i * S - e.x, dz = q[2] + o.j * S - e.z; return dx * dx + dz * dz < 36 && boxes(e, { x: e.x + dx, z: e.z + dz, yaw: q[3], hw: 0.95, hl: 2.4 }); })) continue; // another car stands there now: a bought one, a taxi, one that somebody left
      const u = q[4], k = parkedKind(((u * 0.618034) % 1 + 1) % 1);
      if (geo.busOn?.({ x: q[0] + o.i * S, y: q[1], z: q[2] + o.j * S, yaw: q[3], hw: K[k].dim.wide, hl: K[k].dim.long })) continue; // a bus drives here (solid.js)
      q.color = colourOf(k, u / 7); q.plate = Math.floor(Math.abs(u) * 13.7) % 240;
      cars[k].push(q);
    }
    c.cars = Object.entries(cars).flatMap(([k, l]) => l.map((q) => ({ k, x: q[0] + o.i * S, y: q[1], z: q[2] + o.j * S, yaw: q[3], tilt: -q[5], color: q.color, plate: q.plate, hw: K[k].dim.wide, hl: K[k].dim.long, src: q })));
    for (const k in cars) if (cars[k].length) instances(g, k, cars[k], (q) => M.compose(P.set(q[0], q[1], q[2]), Q.setFromEuler(E.set(-q[5] * (Math.cos(q[3]) < 2 ? 1 : 1), q[3], 0, 'YXZ')), V.setScalar(1)));
    g.traverse((m) => { m.matrixAutoUpdate = false; m.updateMatrix(); });
    if (low) for (const m of g.children) if (!m.isInstancedMesh) once(m.geometry);
    drop(c);
    solids(c, o);
    c.g = g;
    // one box for each part, so the graphics card can tell if any of it is seen (occlusion.js)
    c.parts = [];
    for (const m of g.children) if (m.userData.tall) {
      const t = m.userData.tile, p = (c.parts[t] ??= { box: new T.Box3(), it: null });
      if (m.userData.box) p.box.union(m.userData.box); else if (m.userData.bs) p.box.union(m.userData.bs.getBoundingBox(new T.Box3()));
    }
    for (const p of c.parts) if (p) p.it = occ.add(p.box.translate(g.position));
    if (!o.detail && c.parts[9]) for (const m of g.children) if (m.userData.tile === undefined) m.userData.tile = 9; // far away the ground hides with the houses
    c.is = o.detail ? 2 : 1; c.y0 = geo.hill((o.i + 0.5) * S, (o.j + 0.5) * S);
    root.add(g);
    root.updateMatrixWorld(true);
    api.changed = true;
  };
  // the few cars next to you: full shape drawn over the simple one
  let recount = false, seenAt = [1e9, 0];
  const HERO = low ? 6 : 12, shown = new Set(), hero = Object.fromEntries(KINDS.map((k) => {
    const m = new T.InstancedMesh(K[k].parts[0][0], K[k].parts[0][1], HERO);
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; scene.add(shadowShape(m, K[k].lod?.[0])); shadows?.front(m);
    return [k, m];
  }));
  // hide or show the simple car, so two shapes never stand in one place
  const plainCar = (q, on) => {
    q.src.off = !on; recount = true;
  };
  const taken = new Set(), spotKey = (x, z) => `${Math.round(x * 5)},${Math.round(z * 5)}`;
  let heroAt = [1e9, 0];
  function heroes(x, z) {
    if (Math.hypot(x - heroAt[0], z - heroAt[1]) < 2 && !api.changed) return;
    heroAt = [x, z];
    const l = [];
    for (const c of cells.values()) if (c.is === 2 && c.cars && c.d < 60) for (const q of c.cars) { const d = Math.hypot(q.x - x, q.z - z); if (d < 44) l.push([d, q]); }
    l.sort((a, b) => a[0] - b[0]);
    for (const k in hero) hero[k].count = 0;
    const now = new Set(l.slice(0, HERO).map((a) => a[1]));
    for (const q of shown) if (!now.has(q) && !q.gone) plainCar(q, true);
    for (const q of now) if (!shown.has(q)) plainCar(q, false);
    shown.clear(); for (const q of now) shown.add(q);
    for (const [, q] of l.slice(0, HERO)) {
      const m = hero[q.k], i = m.count++;
      m.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.tilt, q.yaw, 0, 'YXZ')), V.setScalar(1)));
      m.setColorAt(i, tint(col, q));
    }
    for (const k in hero) { hero[k].visible = hero[k].count > 0; hero[k].instanceMatrix.needsUpdate = true; if (hero[k].instanceColor) hero[k].instanceColor.needsUpdate = true; }
  }
  // what people bump into: trunks, poles, signs and parked cars, kept in squares of 4 m
  const bins = new Map(), bk = (i, j) => i * 65536 + j;
  function solids(c, o) {
    if (!o.detail) return;
    const put = (q, m) => { for (let i = Math.floor((q.x - m) / 4); i <= Math.floor((q.x + m) / 4); i++) for (let j = Math.floor((q.z - m) / 4); j <= Math.floor((q.z + m) / 4); j++) { const k = bk(i, j), l = bins.get(k); l ? l.push(q) : bins.set(k, [q]); c.bins.add(k); } };
    c.bins = new Set();
    for (const [k, n, r] of [['tree', 6, 0.18], ['cypress', 6, 0.45], ['palm', 6, 0.24], ['lamp', 5, 0.14], ['pole', 5, 0.16], ['blue', 5, 0.06], ['noentry', 5, 0.06]]) for (let i = 0, a = o.inst[k]; i < a.length; i += n) put({ c, x: a[i] + o.i * S, z: a[i + 2] + o.j * S, r }, r + 0.6);
    for (const { pole: p } of geo.lights?.near((o.i + 0.5) * S, (o.j + 0.5) * S, S) ?? []) if (p && Math.floor(p.x / S) === o.i && Math.floor(p.z / S) === o.j) put({ c, x: p.x, z: p.z, r: 0.16 }, 0.76);
    for (const [x, z, r] of c.extra ?? []) put({ c, x: x + o.i * S, z: z + o.j * S, r }, r + 0.6);
    if (nearCircle((o.i + 0.5) * S, (o.j + 0.5) * S, S + 40)) for (const [x, z] of ballsAt(geo)) if (Math.floor(x / S) === o.i && Math.floor(z / S) === o.j) put({ c, x, z, r: 0.28 }, 0.9); // stone balls of the First Circle
    for (const q of c.cars) put({ c, x: q.x, z: q.z, s: Math.sin(q.yaw), k: Math.cos(q.yaw), hw: q.hw, hl: q.hl, car: q }, 3);
  }
  const drop = (c) => {
    if (c.bins) { for (const k of c.bins) { const l = bins.get(k).filter((q) => q.c !== c); l.length ? bins.set(k, l) : bins.delete(k); } c.bins = null; }
    if (!c.g) return;
    root.remove(c.g);
    for (const p of c.parts ?? []) if (p) occ.remove(p.it);
    c.parts = null;
    for (const m of [...c.g.children]) if (m.isInstancedMesh) { c.g.remove(m); give(m); }
    c.g.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh || m.isLine || m.isPoints) m.geometry.dispose(); });
    c.g = null;
  };
  // draw only the ones that are near enough: their numbers are packed to the front of the list, and the rest is not sent to be drawn
  function thin(m, gx, gz) {
    const u = m.userData, A = u.all, C = u.tint, B = m.instanceMatrix.array, D = m.instanceColor?.array, lo = u.a ? (u.a * reach) ** 2 : -1, hi = (u.end * reach) ** 2;
    let n = 0;
    for (let i = 0, e = 0; e < A.length; i++, e += 16) {
      const d = (A[e + 12] + gx) ** 2 + (A[e + 14] + gz) ** 2;
      if (d < lo || d >= hi || u.src?.[i].off) continue;
      for (let k = 0; k < 16; k++) B[n * 16 + k] = A[e + k];
      if (C) for (let k = 0; k < 3; k++) D[n * 3 + k] = C[i * 3 + k];
      n++;
    }
    m.count = n;
    if (!n) return;
    m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
    if (C) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; }
  }
  // the place you will be next (the story sets it while a film plays): its near squares are made too, and stay until you are there
  let next = null, asked = 0; const away = low ? 420 : 1100, off = (i, j, x, z) => Math.hypot(Math.max(i * S - x, 0, x - (i + 1) * S), Math.max(j * S - z, 0, z - (j + 1) * S));
  const around = (x, z, f) => { for (let i = Math.floor((x - away) / S); i <= Math.floor((x + away) / S); i++) for (let j = Math.floor((z - away) / S); j <= Math.floor((z + away) / S); j++) { const d = off(i, j, x, z); if (d < away) f(i, j, d, d < near * 0.6 ? 2 : 1); } };
  const api = {
    ahead(x, z) { next = x === undefined ? null : [x, z]; },
    // how many squares are still missing around a place, without the ones on the horizon
    missing(x, z) { let n = 0; around(x, z, (i, j, d, want) => { if ((cells.get(i + ',' + j)?.is ?? 0) < want) n++; }); return n; },
    fineCars: carShapes.later,
    occ, pool: { made: 0, again: 0 },
    geo, K, mats, root, stats, cells, changed: false,
    get far() { return far; }, bins,
    // how far everything is drawn, 1 is all of it: small things, the whole city, houses with details (quality.js)
    draws(view = 1, whole = 1, fine = 1) { if (reach === view && far === FAR * whole && near === NEAR * fine) return; reach = view; far = FAR * whole; near = NEAR * fine; seenAt = [1e9, 0]; for (const c of cells.values()) if (c.g) for (const m of c.g.children) if (m.userData.all) m.userData.at = null; api.changed = true; },
    // you went somewhere else: what waits on the shelf for new squares is thrown away
    tidy() { for (const l of shelf.values()) while (l.length > 2) { const m = l.pop(); noShadowShape(m); m.dispose(); } },
    lamps: lampU, carM, siren, bk,
    // parked cars near a place, and driving one of them away
    parkedNear(x, z, r) { const l = []; for (const c of cells.values()) if (c.is === 2 && c.cars && x > c.i * S - r && x < (c.i + 1) * S + r && z > c.j * S - r && z < (c.j + 1) * S + r) for (const q of c.cars) if (Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) l.push(q); return l; },
    takeCar(q) {
      for (const c of cells.values()) if (c.cars?.includes(q)) {
        c.cars.splice(c.cars.indexOf(q), 1); q.gone = true; plainCar(q, false); taken.add(spotKey(q.x, q.z)); shown.delete(q);
        for (const k of c.bins ?? []) { const l = bins.get(k), i = l ? l.findIndex((o) => o.car === q) : -1; if (i >= 0) l.splice(i, 1); }
        heroAt = [1e9, 0]; api.changed = true; return q;
      }
      return null;
    },
    lampsNear(x, z, r) {
      const l = [];
      for (const c of cells.values()) if (c.is === 2 && c.lamps && c.d < r) for (let i = 0, a = c.lamps; i < a.length; i += 3) { const d = Math.hypot(a[i] - x, a[i + 2] - z); if (d < r) l.push([a[i], a[i + 1], a[i + 2], d]); }
      return l.sort((a, b) => a[3] - b[3]);
    },
    // keep a person out of houses, trunks, poles and parked cars; slides to the side, so nobody gets stuck
    push(x, z, r) {
      [x, z] = geo.push(x, z, r);
      for (const q of bins.get(bk(Math.floor(x / 4), Math.floor(z / 4))) ?? []) {
        const dx = x - q.x, dz = z - q.z;
        if (q.r) { const d = Math.hypot(dx, dz) || 0.01, m = q.r + r - d; if (m > 0) { x += (dx / d - (dz / d) * 0.45) * m; z += (dz / d + (dx / d) * 0.45) * m; } } else {
          const a = dx * q.k - dz * q.s, b = dx * q.s + dz * q.k, w = q.hw + r - Math.abs(a), l = q.hl + r - Math.abs(b);
          if (w > 0 && l > 0) { if (w < l) { const m = Math.sign(a || 1) * w; x += q.k * m; z -= q.s * m; } else { const m = Math.sign(b || 1) * l; x += q.s * m; z += q.k * m; } }
        }
      }
      return [x, z];
    },
    // just before the picture is drawn: what is close enough and not behind something
    // for mirror.js: every shape in its simple form
    simple(on, was) { return pool?.simple(on, was); },
    cull() {
      occ.read();
      for (const c of cells.values()) if (c.g) for (const m of c.g.children) m.visible = m.userData.near !== false && !(m.userData.tile !== undefined && c.parts?.[m.userData.tile]?.it.off);
    },
    update(x, z, cam, rough, shade = 180) {
      heroes(x, z); pool?.update(x, z, cells, S, api.changed);
      const r = Math.ceil(far / S), ci = Math.floor(x / S), cj = Math.floor(z / S);
      let best = null, bd = 1e9, left = 0;
      for (let i = ci - r; i <= ci + r; i++)
        for (let j = cj - r; j <= cj + r; j++) {
          const dx = Math.max(i * S - x, 0, x - (i + 1) * S), dz = Math.max(j * S - z, 0, z - (j + 1) * S), d = Math.hypot(dx, dz);
          if (d > far) continue;
          const key = i + ',' + j;
          let c = cells.get(key);
          if (!c) cells.set(key, (c = { i, j, is: 0, g: null }));
          const want = rough ? (c.is || 1) : d < near * 0.6 ? 2 : c.is === 2 && d < near * 0.9 ? 2 : next && off(i, j, ...next) < near * 0.6 ? 2 : 1;
          c.d = d;
          if (c.is !== want && !(c.asked === want)) {
            left++;
            // what is close and in view comes first; far pieces wait until the near ones are there
            const p = want === 1 && c.is === 2 && d > near * 1.3 ? 120 : d + (want === 1 && c.is === 0 ? 150 : 0); // a place you left with all its details is the heaviest thing there is: it goes early
            if (p < bd) { bd = p; best = [c, want]; }
          }
        }
      api.left = left;
      // four a second at most, so the film on the screen does not stutter; what is close to you goes first
      if (next && !stats.busy && (!best || bd > 400) && performance.now() - asked > 250) {
        let to = null, nd = 1e9; around(...next, (i, j, d, want) => { const key = i + ',' + j, c = cells.get(key); if (c && (c.is >= want || c.asked >= want)) return; if (d < nd) { nd = d; to = [i, j, key, want]; } });
        if (to) { const [i, j, key, want] = to; let c = cells.get(key); if (!c) cells.set(key, (c = { i, j, is: 0, g: null, d: off(i, j, x, z) })); best = [c, want]; asked = performance.now(); }
      }
      if (low && !stats.busy && (built >= 20 || (built >= 10 && !best))) hire();
      if (!stats.busy && best) {
        stats.busy = 1;
        best[0].asked = best[1];
        w.postMessage({ i: best[0].i, j: best[0].j, detail: best[1] === 2 });
      }
      if (!api.changed && !recount && (x - seenAt[0]) ** 2 + (z - seenAt[1]) ** 2 < 0.5) return; // nothing new to work out while you stand still
      seenAt = [x, z];
      const qx = Math.round(x / STEP) * STEP, qz = Math.round(z / STEP) * STEP, here = qx + ',' + qz; // all lists are counted from the same place, so a car is never in two of them
      for (const [k, c] of cells) {
        const d = Math.hypot(Math.max(c.i * S - x, 0, x - (c.i + 1) * S), Math.max(c.j * S - z, 0, z - (c.j + 1) * S));
        if (d > far + S) { if (next && off(c.i, c.j, ...next) < away + S) { if (c.g) c.g.visible = false; } else { drop(c); cells.delete(k); } continue; }
        if (!c.g) continue; c.g.visible = true;
        const gx = c.i * S - x, gz = c.j * S - z;
        // never hide what stands inside the shadow box: its shadow can be seen when the house is not
        for (const p of c.parts) if (p) p.it.never = p.it.box.distanceToPoint(P.set(x, p.it.box.min.y, z)) < shade;
        for (const m of c.g.children) {
          const u = m.userData, b = u.bs;
          let v = true;
          if (b) {
            const d = Math.sqrt((gx + b.center.x) ** 2 + (gz + b.center.z) ** 2) - b.radius;
            if (u.all) {
              v = d < u.end * reach + STEP;
              if (v && (u.at !== here || (recount && u.src))) { thin(m, c.i * S - qx, c.j * S - qz); u.at = here; }
              v &&= m.count > 0; m.castShadow = u.sh && d < u.cast * reach;
            } else v = (!u.a || d >= u.a * reach) && d < u.b * (u.b < 1e4 ? reach : 1) * (low && !u.a && u.b !== TREE && c.is === 2 && u.b < 700 ? 0.55 : 1);
          }
          if (c.is === 1 && m.material === mats.road && cam.position.y - c.y0 < 60 && d > 1400 * reach) v = false; // from the street nobody sees the roads of a far hill
          u.near = v;
        }
      }
      recount = false;
    },
  };
  return api;
}

// painted metal, stone and wood; the dark blue-grey parts are glass and mirror the sky
function extraMat(tex) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), sG = { value: tex('plaster_d', 1) };
  m.onBeforeCompile = (s) => {
    s.uniforms.sG = sG;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 xP,xN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nxP=(modelMatrix*vec4(position,1.)).xyz;xN=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 xP,xN;uniform sampler2D sG;').replace('#include <color_fragment>', `#include <color_fragment>
float gl=step(vColor.r+.015,vColor.b)*step(vColor.b,.125);
{vec3 n=abs(normalize(xN));vec2 q=n.y>.6?xP.xz:n.x>n.z?xP.zy:xP.xy;float a=dot(texture2D(sG,q/2.3).rgb,vec3(.33)),b=dot(texture2D(sG,q/9.+.4).rgb,vec3(.33));float k=mix(.66,1.16,smoothstep(.03,.3,a))*mix(.82,1.1,smoothstep(.06,.25,b));diffuseColor.rgb*=mix(k,1.,gl);}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${BOUNCE}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.05,gl);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gl*.35;');
  };
  return m;
}

// do two cars stand in each other? o: { x, z, yaw, hw, hl }
export function boxes(o, c, gap = 0) {
  const dx = c.x - o.x, dz = c.z - o.z, A = [Math.sin(o.yaw), Math.cos(o.yaw)], B = [Math.sin(c.yaw), Math.cos(c.yaw)], P = [A[1], -A[0]], Q = [B[1], -B[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  return [A, P, B, Q].every((e) => Math.abs(dot(A, e)) * o.hl + Math.abs(dot(P, e)) * o.hw + Math.abs(dot(B, e)) * c.hl + Math.abs(dot(Q, e)) * c.hw + gap - Math.abs(dx * e[0] + dz * e[1]) > 0);
}
