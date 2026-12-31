// The coloured baskets over the first stretch of Rainbow Street, as they hang there today: thin iron arches from pavement to pavement, woven lamp shades in many colours, lit in the evening.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lampLight } from './facade.js';
import { C1 } from './firstcircle.js';

const FROM = 44, TO = 132, STEP = 6.2; // metres from the middle of the First Circle
export function baskets({ scene, geo, low }) {
  // the middle line of the street, from the circle on
  const line = []; for (const r of [...geo.seen.values()]) if (geo.meta.names[r.n]?.[1] === 'Rainbow Street') for (let i = 0; i + 3 < r.p.length; i += 2) { const [ax, az, bx, bz] = r.p.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az); for (let q = 0; q < l; q += 0.4) { const x = ax + ((bx - ax) * q) / l, z = az + ((bz - az) * q) / l, d = Math.hypot(x - C1.x, z - C1.z); if (d > FROM && d < TO && x > C1.x) line.push({ d, x, z, tx: (bx - ax) / l, tz: (bz - az) / l }); } }
  line.sort((a, b) => a.d - b.d); if (!line.length) return;
  const iron = [], at = [], cols = []; let q0 = 91; const rnd = () => (q0 = (q0 * 16807) % 2147483647) / 2147483647;
  const COL = ['#c8252f', '#e6a81e', '#2a7fc0', '#7fb53a', '#d8447f', '#e8702a', '#1f9a8a', '#8a3f9a', '#f0d23c'].map((c) => new T.Color(c));
  const doors = geo.found.filter((r) => Math.abs(r.x - line[0].x) < 160), clearAt = (x, z) => !geo.inside(x, z) && geo.wallDist(x, z, 1) > 0.12 && !doors.some((r) => { const a = Math.cos(r.yaw), b = Math.sin(r.yaw), X = r.x + r.door * a, Z = r.z - r.door * b; return Math.hypot(X - x, Z - z) < 1.7; });
  const posts = (geo.lights?.arms ?? []).map((q) => q.pole).filter(Boolean); // nothing hangs in front of a traffic light
  let next = FROM; const arches = [];
  for (const p of line) {
    if (p.d < next || posts.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 13)) continue; const n = [-p.tz, p.tx], foot = [-1, 1].map((s) => { for (let u = 1.5; u < 9; u += 0.1) { const x = p.x + n[0] * s * u, z = p.z + n[1] * s * u; if (geo.street(x, z).d > 0.35) return clearAt(x, z) ? [x, z, geo.foot(x, z)] : null; } return null; });
    if (!foot[0] || !foot[1] || Math.abs(foot[0][2] - foot[1][2]) > 1.6) { next = p.d + 0.8; continue; }
    const [A, B] = foot, w = Math.hypot(A[0] - B[0], A[1] - B[1]); if (w > 15) { next = p.d + 0.8; continue; }
    const curve = (t) => { const e = Math.sin(t * Math.PI), y = A[2] + (B[2] - A[2]) * t; return new T.Vector3(A[0] + (B[0] - A[0]) * t, y + 4.55 + 1.25 * Math.pow(e, 0.75), A[1] + (B[1] - A[1]) * t); };
    for (const P of [A, B]) { iron.push(new T.CylinderGeometry(0.035, 0.045, 4.62, 7).translate(P[0], P[2] + 2.29, P[1]), new T.CylinderGeometry(0.11, 0.12, 0.05, 10).translate(P[0], P[2] + 0.02, P[1])); }
    iron.push(new T.TubeGeometry(new T.CatmullRomCurve3([...Array(9)].map((_, i) => curve(i / 8))), low ? 10 : 18, 0.024, 5)); arches.push({ curve, w }); next = p.d + STEP;
  }
  // wires from arch to arch, and the baskets on them
  for (let i = 1; i < arches.length; i++) { const a = arches[i - 1], b = arches[i], gap = a.curve(0.5).distanceTo(b.curve(0.5)); if (gap > STEP * 1.9) continue; const flip = a.curve(0).distanceTo(b.curve(0)) > a.curve(0).distanceTo(b.curve(1));
    for (let j = 1; j <= 6; j++) { const t = 0.1 + (j / 7) * 0.8, P = a.curve(t), Q = b.curve(flip ? 1 - t : t), M = P.clone().lerp(Q, 0.5); M.y -= 0.22; iron.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(P, M, Q), 6, 0.007, 3));
      for (let u = 0; u < 3; u++) { const v = (u + 0.25 + rnd() * 0.5) / 3, X = P.clone().multiplyScalar((1 - v) * (1 - v)).addScaledVector(M, 2 * v * (1 - v)).addScaledVector(Q, v * v), s = 0.85 + rnd() * 0.4, drop = 0.1 + rnd() * 0.35; at.push([X.x, X.y - drop, X.z, rnd() * 6.3, s]); cols.push(COL[Math.floor(rnd() * COL.length)]); } }
  }
  if (!at.length) return; const root = new T.Group(); root.name = 'baskets'; scene.add(root); const m4 = new T.Matrix4(), add = (o, shade) => { o.castShadow = shade; o.receiveShadow = false; root.add(o); return o; };
  const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }; add(new T.Mesh(mergeGeometries(iron.map(flat)), new T.MeshStandardMaterial({ color: '#1c1e20', roughness: 0.5, metalness: 0.6 })), true);
  // one basket: a woven bell. The gaps between the straws are holes in the picture
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 7, 128); for (let j = 0; j < 9; j++) g.fillRect(0, j * 15 - 1, 256, 7); g.fillRect(0, 0, 256, 14); g.fillRect(0, 112, 256, 16);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) { g.fillStyle = 'rgba(120,120,120,.55)'; g.fillRect(i * 16, j * 15 - 1, 7, 7); }
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  const bell = new T.LatheGeometry([[0.225, -0.36], [0.215, -0.22], [0.185, -0.08], [0.11, 0], [0.02, 0.015]].map((p) => new T.Vector2(...p)), low ? 8 : 12);
  const mat = new T.MeshStandardMaterial({ map: tx, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8 }); mat.onBeforeCompile = (s) => { s.uniforms.lampN = lampLight; s.fragmentShader = 'uniform float lampN;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * (.12 + 1.5 * lampN);\n#include <opaque_fragment>'); }; mat.customProgramCacheKey = () => 'basket';
  const B = add(new T.InstancedMesh(bell, mat, at.length), true), L = add(new T.InstancedMesh(new T.SphereGeometry(0.045, 6, 4), new T.MeshBasicMaterial({ color: '#ffdf9e' }), at.length), false), W = add(new T.InstancedMesh(new T.CylinderGeometry(0.004, 0.004, 0.5, 3), new T.MeshBasicMaterial({ color: '#15171a' }), at.length), false), qn = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  at.forEach(([x, y, z, a, s], i) => { m4.compose(new T.Vector3(x, y, z), qn.setFromAxisAngle(up, a), new T.Vector3(s, s, s)); B.setMatrixAt(i, m4); B.setColorAt(i, cols[i]); L.setMatrixAt(i, m4.makeTranslation(x, y - 0.17 * s, z)); W.setMatrixAt(i, m4.makeTranslation(x, y + 0.24, z)); });
  for (const o of [B, L, W]) o.computeBoundingSphere();
  return root;
}
