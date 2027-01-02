// A long-distance bus stop: the coach, a ticket counter with its shade and price board, a bench, and the man who sells the tickets. The same in Amman, Petra and Wadi Rum; the board says where you are.
// No real bus company: the name and the colours are made up.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, x, y, z, c, r = 0) => { const g = new T.BoxGeometry(w, h, d); if (r) g.rotateY(r); return paint(g.translate(x, y, z), c); };
const join = (l) => { const g = mergeGeometries(l); for (const q of l) q.dispose(); return g; };
function board(w, h, draw) { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); draw(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: 0.7, side: T.DoubleSide })); }

const WALL = { h: 3.2, floors: 1, p: [] };

// local metres: the counter looks to +z, the coach stands on the left of it with its door towards you
export function makeStop({ x, z, yaw, foot, title, prices, load, model = 'hamzeh' }) {
  const g = new T.Group(), c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], y = foot(x, z), h = (a, b) => foot(...at(a, b)) - y; g.position.set(x, y, z); g.rotation.y = yaw; let mix = null;
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), shiny = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.1 }), glass = new T.MeshStandardMaterial({ color: '#10181c', roughness: 0.08, metalness: 0.4 });
  const mesh = (geo, m, to = g) => { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  // the counter
  const W = '#d9cfba', D = '#6d2a22', I = '#4a4d50', hx = [0, 0].map((_, i) => h(i ? 1.6 : -1.6, 0)); const low_ = Math.min(0, ...hx, h(0, -1), h(0, 1.2)) - 0.3;
  mesh(join([box(3.2, 1 - low_, 0.18, 0, (1 + low_) / 2, 0.9, W), box(3.5, 0.07, 0.62, 0, 1.03, 0.95, '#8a6a48'), box(0.16, 2.7 - low_, 2, -1.6, (2.7 + low_) / 2, 0, W), box(0.16, 2.7 - low_, 2, 1.6, (2.7 + low_) / 2, 0, W), box(3.36, 2.7 - low_, 0.16, 0, (2.7 + low_) / 2, -1, W), box(4.2, 0.1, 4.2, 0, 2.76, 0.7, '#c9bfa8'), box(4.2, 0.42, 0.08, 0, 2.62, 2.8, D), box(0.09, 2.8, 0.09, -1.95, 1.3, 2.65, I), box(0.09, 2.8, 0.09, 1.95, 1.3, 2.65, I), box(0.5, 0.3, 0.3, 0.9, 1.2, 0.85, '#2c3034'), box(0.32, 0.02, 0.24, -0.6, 1.08, 1.05, '#f2efe6')]), solid);
  const name = board(4.1, 0.4, (k, w, v) => { k.fillStyle = D; k.fillRect(0, 0, w, v); k.fillStyle = '#fff4dc'; k.textBaseline = 'middle'; k.font = `800 ${v * 0.66}px Tajawal`; k.textAlign = 'right'; k.fillText(title.ar, w - 26, v * 0.54); k.textAlign = 'left'; k.font = `800 ${v * 0.5}px Tajawal`; k.fillText(title.en, 26, v * 0.54); }); name.position.set(0, 2.62, 2.85); g.add(name);
  const list = board(1.5, 1, (k, w, v) => { k.fillStyle = '#123a33'; k.fillRect(0, 0, w, v); k.fillStyle = '#ffffff'; k.textBaseline = 'middle'; const many = prices.length > 3, step = many ? 0.92 / prices.length : 0.3, z = many ? 0.1 : 0.14; prices.forEach((p, i) => { const q = v * (many ? 0.04 + step * (i + 0.5) : 0.2 + i * 0.3); k.font = `800 ${v * z}px Tajawal`; k.fillStyle = '#ffffff'; k.textAlign = 'right'; k.fillText(p.ar, w - 40, q); k.textAlign = 'left'; k.fillText(p.en, 40, q); k.fillStyle = '#ffd35a'; k.textAlign = 'center'; k.fillText(p.jd ? `${p.jd} JD` : '', w * (many ? 0.56 : 0.5), q + (many ? 0 : v * 0.13)); }); }); list.position.set(0, 1.95, -0.9); g.add(list);
  mesh(join([box(2.4, 0.07, 0.42, 4.1, 0.46 + h(4.1, 1), 0.9, '#8a6a48'), box(0.08, 0.5, 0.4, 3.1, 0.2 + h(3.1, 1), 0.9, I), box(0.08, 0.5, 0.4, 5.1, 0.2 + h(5.1, 1), 0.9, I)]), solid);
  // the coach: 12 m, high windows, a wide front
  const bus = new T.Group(), f = h(-5.6, 5.6), r = h(-5.6, -3.2); bus.position.set(-5.6, (f + r) / 2, 1.2); bus.rotation.x = -Math.atan2(f - r, 8.8); g.add(bus); const B = '#f1ede2', R = '#a8322a', K = '#202427';
  mesh(join([box(2.5, 0.95, 11.9, 0, 0.9, 0, B), box(2.52, 0.3, 11.92, 0, 1.28, 0, R), box(2.5, 0.28, 11.7, 0, 3.22, -0.05, B), box(1.9, 0.24, 3, 0, 3.45, -1.5, '#d8d3c6'), box(2.2, 0.35, 0.1, 0, 0.62, 6, K), box(2.2, 0.35, 0.1, 0, 0.62, -6, K), ...[-1.05, 1.05].flatMap((a) => [box(0.42, 0.2, 0.06, a * 0.86, 0.95, 5.98, '#fff8e0'), box(0.3, 0.34, 0.06, a, 1.05, -5.97, '#c02418'), box(0.1, 0.45, 0.24, a * 1.38, 2.3, 6.1, K)])]), shiny, bus);
  mesh(join([[2.42, 1.72, 11.5, 0, 2.24, 0]].map((q) => box(...q, '#ffffff'))), glass, bus); mesh(join([...[-5.4, -3.6, -1.8, 0, 1.8, 3.6].flatMap((b) => [-1, 1].map((a) => box(0.03, 1.7, 0.09, a * 1.225, 2.24, b, K)))]), solid, bus);
  mesh(box(0.05, 2.2, 1, 1.24, 1.75, 4.85, '#2e3a40'), shiny, bus); mesh(join([-1, 1].flatMap((a) => [[4.0], [-3.4], [-4.5]].map(([b]) => paint(new T.CylinderGeometry(0.5, 0.5, 0.3, 22).rotateZ(Math.PI / 2).translate(a * 1.13, 0.5, b), '#1b1c1e'))).concat([-1, 1].flatMap((a) => [4.0, -3.4, -4.5].map((b) => paint(new T.CylinderGeometry(0.27, 0.27, 0.32, 14).rotateZ(Math.PI / 2).translate(a * 1.13, 0.5, b), '#b9bdbf'))))), solid, bus);
  const side = board(6, 0.62, (k, w, v) => { k.clearRect(0, 0, w, v); k.fillStyle = B; k.fillRect(0, 0, w, v); k.fillStyle = R; k.font = `800 ${v * 0.72}px Tajawal`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('باصات الأردن', w / 2, v * 0.55); }); for (const a of [1, -1]) { const o = a > 0 ? side : side.clone(); o.position.set(a * 1.262, 0.82, -0.2); o.rotation.y = (a * Math.PI) / 2; bus.add(o); }
  load(model).then((q) => { const m = clone(q.scene); m.position.set(0, h(0, 0.1), 0.12); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); g.add(m); const a = q.animations.find((n) => /idle/i.test(n.name)); if (a) { mix = new T.AnimationMixer(m); mix.clipAction(a).play(); } }).catch((e) => console.warn('ticket man', e));
  const walls = [[-1.75, 1.75, -1.1, 1.3], [-7, -4.2, -4.9, 7.3], [2.9, 5.3, 0.65, 1.15]];
  return {
    group: g, desk: at(0, 1.9), door: at(-3.7, 6.05), out: [...at(-2.7, 6.6), yaw], face: yaw + Math.PI, x, z,
    // is this place in the counter or in the coach? The camera stays out of them
    inside(px, pz) { const u = px - x, v = pz - z; if (Math.hypot(u, v) > 12) return null; const a = u * c - v * s, b = u * s + v * c; return walls.slice(0, 2).some(([a0, a1, b0, b1]) => a > a0 - 0.15 && a < a1 + 0.15 && b > b0 - 0.15 && b < b1 + 0.15) ? WALL : null; },
    push(px, pz, rad) { const u = px - x, v = pz - z; if (Math.hypot(u, v) > 14) return [px, pz]; let a = u * c - v * s, b = u * s + v * c; for (const [a0, a1, b0, b1] of walls) { if (a <= a0 - rad || a >= a1 + rad || b <= b0 - rad || b >= b1 + rad) continue; const d = [a - a0 + rad, a1 + rad - a, b - b0 + rad, b1 + rad - b], m = Math.min(...d); if (m === d[0]) a = a0 - rad; else if (m === d[1]) a = a1 + rad; else if (m === d[2]) b = b0 - rad; else b = b1 + rad; } return at(a, b); },
    update(dt) { mix?.update(dt); },
    free() { g.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); g.removeFromParent(); },
  };
}
