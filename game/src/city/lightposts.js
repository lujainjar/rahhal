// The traffic lights you see: a grey pole at the stop line, an arm over wide streets, black boxes with three lamps.
// Only the ones near you are drawn: one shape for each part, repeated.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GREEN, AMBER } from './lights.js';

const paintIt = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new T.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const box = (w, h, d, x, y, z, c) => paintIt(new T.BoxGeometry(w, h, d).translate(x, y, z), c);
const GAP = 0.33, LAMP = 0.13, BIG = 1.25; // the lamps: red on top
// front of the box: +z
function head(low) {
  const l = [box(0.36, 1.08, 0.17, 0, 0, 0, '#15171a'), box(0.56, 1.28, 0.02, 0, 0, -0.03, '#0c0d0f')];
  for (const [x, y, w, h] of [[-0.285, 0, 0.025, 1.3], [0.285, 0, 0.025, 1.3], [0, 0.645, 0.59, 0.025], [0, -0.645, 0.59, 0.025]]) l.push(box(w, h, 0.024, x, y, -0.03, '#d9dad6')); // pale edge
  for (const k of [1, 0, -1]) { const g = new T.CylinderGeometry(LAMP + 0.03, LAMP + 0.03, 0.2, low ? 7 : 14, 1, true, -Math.PI * 0.62, Math.PI * 1.24).rotateX(Math.PI / 2).rotateZ(Math.PI); g.translate(0, k * GAP, 0.18); l.push(paintIt(g, '#0c0d0f')); } // hoods against the sun
  return mergeGeometries(l);
}
export function makeLightPosts({ scene, geo, low }) {
  const L = geo.lights; if (!L) return { update() {}, hide() {} };
  const R = low ? 150 : 300, N = low ? 26 : 64, dark = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide }), grey = new T.MeshStandardMaterial({ color: '#8d9192', roughness: 0.5, metalness: 0.45 });
  const inst = (g, m, n, sh) => { const q = new T.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = sh; scene.add(q); return q; }, side = low ? 7 : 12;
  const pole = inst(new T.CylinderGeometry(0.065, 0.095, 1, side).translate(0, 0.5, 0), grey, N, true), foot = inst(new T.CylinderGeometry(0.17, 0.2, 0.32, side).translate(0, 0.16, 0), grey, N, true),
    arm = inst(new T.CylinderGeometry(0.045, 0.06, 1, side).translate(0, 0.5, 0).rotateZ(-Math.PI / 2), grey, N, true), heads = inst(head(low), dark, N * 2, true),
    lamps = inst(new T.CircleGeometry(LAMP, low ? 10 : 20), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), N * 6, false), all = [pole, foot, arm, heads, lamps];
  // [off, on] for red, yellow, green. More than 1 is a light that shines
  const ON = [[1.6, 0, 0.07], [2.2, 0.95, 0], [0, 1.7, 0.62]], OFF = [[0.075, 0.012, 0.01], [0.07, 0.045, 0.008], [0.01, 0.055, 0.03]], col = new T.Color();
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), put = (m, x, y, z, yaw, a = 1, b = 1, c = 1) => { m.setMatrixAt(m.count, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(a, b, c))); return m.count++; };
  let px = 1e9, pz = 0, shown = [];
  function place(P) {
    px = P.x; pz = P.z; shown = L.near(P.x, P.z, R).filter((a) => a.pole).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, N);
    for (const m of all) m.count = 0;
    for (const a of shown) {
      const p = a.pole, y = geo.ground(p.x, p.z) + 0.1, h = p.len ? 5.9 : 3.5, yaw = a.h + Math.PI, f = (x, y, z) => { put(heads, x, y, z, yaw, BIG, BIG, BIG); for (const k of [1, 0, -1]) put(lamps, x - a.s * 0.11, y + k * GAP * BIG, z - a.c * 0.11, yaw, BIG, BIG, 1); };
      a.tone = -1; a.first = lamps.count; put(pole, p.x, y, p.z, 0, p.len ? 1.35 : 1, h, p.len ? 1.35 : 1); put(foot, p.x, y - 0.12, p.z, 0);
      f(p.x - a.s * 0.2, y + 2.95, p.z - a.c * 0.2);
      if (p.len) { // the arm points from the pole over the street
        const ux = a.c * p.side, uz = -a.s * p.side; put(arm, p.x, y + h - 0.12, p.z, Math.atan2(-uz, ux), p.len + 0.3); f(p.x + ux * p.len - a.s * 0.17, y + h - 0.12, p.z + uz * p.len - a.c * 0.17);
      }
      a.heads = p.len ? 2 : 1;
    }
    for (const m of all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  return {
    get shown() { return shown; },
    update(dt, P, show = true) {
      L.t += dt; if (!show) { this.hide(); return; }
      if (Math.hypot(P.x - px, P.z - pz) > 20) place(P); else if (shown.length && !pole.visible) for (const m of all) m.visible = m.count > 0;
      let any = false;
      for (const a of shown) { const s = L.state(a); if (s === a.tone) continue; a.tone = s; any = true; const on = s === GREEN ? 2 : s === AMBER ? 1 : 0; for (let k = 0; k < a.heads * 3; k++) lamps.setColorAt(a.first + k, col.setRGB(...(k % 3 === on ? ON : OFF)[k % 3])); }
      if (any) lamps.instanceColor.needsUpdate = true;
    },
    hide() { for (const m of all) m.visible = false; },
  };
}
