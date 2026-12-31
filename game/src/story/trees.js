// Trees and grass for the road scene: cards with a painted picture of leaves, turned outwards from the middle of the tree so that the light falls softly on them.
// makeGreens({ keep, canvas, low }) -> { kinds: { pine, cypress, young, olive, tuft, bush }, each a list of [shape, surface] }. One unit is one metre.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './airport-make.js';

export function makeGreens({ keep, canvas, low }) {
  const TAU = Math.PI * 2, col = new T.Color();
  // four pictures side by side: needles, dense cypress green, round leaves, dry grass
  const S = low ? 256 : 512, pic = canvas(S * 4, S, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = seeded(77), k = h / 512, blade = (x, y, a, len, wide, c) => { g.strokeStyle = c; g.lineWidth = wide * k; g.beginPath(); g.moveTo(x * k, y * k); g.lineTo((x + Math.cos(a) * len) * k, (y + Math.sin(a) * len) * k); g.stroke(); }, pick = (l) => l[Math.floor(r() * l.length)];
    const blob = () => { const a = r() * TAU, d = r() ** 0.62 * (165 + 45 * Math.sin(a * 3) + 25 * Math.sin(a * 7 + 1)); return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a, d]; };
    for (let i = 0; i < 520; i++) { const [x, y, a, d] = blob(), c = pick(['#34412a', '#3d4c30', '#485838', '#526241', '#5d6c4a']); for (let j = 0; j < 11; j++) blade(x, y, a + (r() - 0.5) * 2.3, 26 + r() * 40, 2.2, c); }
    for (let i = 0; i < 900; i++) { const [x, y] = blob(), c = pick(['#22301d', '#2b3b24', '#33452a', '#3d5130']); for (let j = 0; j < 5; j++) blade(512 + x, y + 10, -Math.PI / 2 + (r() - 0.5) * 1.3, 18 + r() * 22, 4.5, c); }
    for (let i = 0; i < 1100; i++) { const [x, y, a] = blob(); g.fillStyle = pick(['#46572f', '#566a38', '#677b44', '#788a52', '#3b4a29']); g.beginPath(); g.ellipse((1024 + x) * k, y * k, (9 + r() * 7) * k, (5 + r() * 3) * k, a + r() * 2, 0, TAU); g.fill(); }
    g.save(); g.beginPath(); g.rect(1540 * k, 0, 504 * k, h); g.clip();
    for (let i = 0; i < 170; i++) { const q = (r() + r() + r()) / 1.5 - 1, x = 256 + q * 60 + (r() - 0.5) * 60, a = -Math.PI / 2 + q * 1.15 + (r() - 0.5) * 0.35, len = (150 + r() ** 1.5 * 330) * (1 - 0.35 * Math.abs(q)), c = pick(['#b9a377', '#a58f64', '#c9b68c', '#8f7a52', '#d3c39d', '#9a9468']); blade(1536 + x, 510, a, len * 0.62, 5, c); blade(1536 + x + Math.cos(a) * len * 0.6, 510 + Math.sin(a) * len * 0.6, a + (r() - 0.5) * 0.7 + q * 0.25, len * 0.4, 3, c); } // from a narrow foot outwards, uneven at the top
    g.restore();
  }); pic.anisotropy = low ? 2 : 8; pic.premultiplyAlpha = false;
  const leaf = keep(new T.MeshStandardMaterial({ map: pic, vertexColors: true, alphaTest: 0.38, side: T.DoubleSide, roughness: 0.95 }));
  // both sides of a card take the light from outside the tree, and small far pictures keep their leaves
  leaf.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 lf=texture2D(map,vMapUv,-.7);{vec2 tx=fwidth(vMapUv)*vec2(2048.,512.);lf.a*=1.+.16*max(0.,log2(max(max(tx.x,tx.y),1.)));}diffuseColor*=lf;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'); };
  leaf.customProgramCacheKey = () => 'road-leaf'; const wood = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  const N = new T.Vector3(), up = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  const card = (n, w, h, x, y, z, turn, tilt, centre, shade) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (n + 0.02 + u.getX(i) * 0.96) / 4, u.getY(i)); g.applyMatrix4(M.makeRotationFromQuaternion(Q.setFromEuler(E.set(tilt, turn, 0, 'YXZ')))); g.translate(x, y, z);
    const p = g.attributes.position, q = g.attributes.normal, c = new Float32Array(12); for (let i = 0; i < 4; i++) { N.fromBufferAttribute(p, i).sub(centre).normalize().addScaledVector(up, 0.9).normalize(); q.setXYZ(i, N.x, N.y, N.z); c.fill(shade, i * 3, i * 3 + 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const trunk = (r0, r1, h, hex, n = 6) => { const g = new T.CylinderGeometry(r1, r0, h, n, 1, true).translate(0, h / 2, 0), c = new Float32Array(g.attributes.position.count * 3); col.set(hex); for (let i = 0; i < c.length; i += 3) c.set([col.r, col.g, col.b], i); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
  const crown = (seed, n, f) => { const r = seeded(seed), l = []; for (let i = 0; i < n; i++) l.push(f(i / n, r, i)); return keep(mergeGeometries(l)); }, C = (x, y, z) => new T.Vector3(x, y, z), q = low ? 0.6 : 1;
  const pine = (seed) => crown(seed, Math.round(30 * q), (k, r, i) => { const y = 1.9 + k * 5.6, wide = (1.9 * (1 - k) ** 0.65 + 0.35) * (0.75 + r() * 0.5), a = i * 2.4 + r(), d = wide * 0.62, s = 2.3 * (1 - k * 0.45) * (low ? 1.25 : 1); return card(0, s, s * 0.8, Math.cos(a) * d, y, Math.sin(a) * d, -a + Math.PI / 2 + (r() - 0.5), -0.35 + (r() - 0.5) * 0.7, C(0, y - 0.6, 0), 0.62 + 0.45 * k + 0.12 * r()); });
  const kinds = {
    pine: [[pine(5), leaf], [keep(trunk(0.17, 0.07, 6.4, '#5b4a3a')), wood]], pine2: [[pine(29), leaf], [keep(trunk(0.19, 0.07, 6.2, '#665444')), wood]],
    cypress: [[crown(11, Math.round(22 * q), (k, r, i) => { const y = 0.7 + k * 6.6, d = 0.36 * Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.8)), a = i * 2.4, s = (1.45 * (1 - k * 0.55)) * (low ? 1.2 : 1); return card(1, s, s * 1.55, Math.cos(a) * d, y, Math.sin(a) * d, -a + Math.PI / 2, 0, C(0, y - 0.2, 0), 0.7 + 0.4 * k); }), leaf], [keep(trunk(0.12, 0.08, 1, '#54463a', 5)), wood]],
    young: [[crown(3, low ? 5 : 9, (k, r, i) => { const a = i * 2.4; return card(2, 1.25, 1.1, Math.cos(a) * 0.32, 1.75 + (r() - 0.4) * 0.6, Math.sin(a) * 0.32, -a + Math.PI / 2, (r() - 0.5) * 0.9, C(0, 1.5, 0), 0.85 + 0.25 * r()); }), leaf], [keep(trunk(0.035, 0.025, 1.6, '#6d5a47', 4)), wood]],
    olive: [[crown(8, low ? 5 : 10, (k, r, i) => { const a = i * 2.4; return card(2, 2.7, 2.2, Math.cos(a) * 0.85, 2 + (r() - 0.4) * 0.9, Math.sin(a) * 0.85, -a + Math.PI / 2, (r() - 0.5) * 0.8, C(0, 1.4, 0), 0.72 + 0.3 * r()); }), leaf], [keep(trunk(0.16, 0.1, 1.5, '#5e5040', 5)), wood]],
    bush: [[crown(6, low ? 4 : 7, (k, r, i) => { const a = i * 2.4; return card(2, 1.3, 1, Math.cos(a) * 0.35, 0.42, Math.sin(a) * 0.35, -a + Math.PI / 2, (r() - 0.5) * 0.6, C(0, 0.1, 0), 0.8 + 0.25 * r()); }), leaf]],
    tuft: [[crown(4, 3, (k, r, i) => card(3, 1.05, 0.72, 0, 0.34, 0, (i * Math.PI) / 3, 0, C(0, -1.5, 0), 1)), leaf]],
  };
  return kinds;
}
