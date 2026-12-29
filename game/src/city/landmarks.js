// The famous places of Amman, built by hand from simple shapes and cut stone.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneMaterial } from './facade.js';
import { greenMat } from './time.js';
import { lampLight } from './facade.js';
import { THEATRE, THEATRE_R, seat, SITES } from './sites.js';

let sd = 3;
const rnd = () => ((sd = (sd * 16807) % 2147483647), sd / 2147483647);
class Build {
  constructor() { this.l = {}; }
  add(mat, g, color, m) {
    const q = g.index ? g.toNonIndexed() : g.clone(), c = new T.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3);
    if (m) q.applyMatrix4(m);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    q.setAttribute('color', new T.BufferAttribute(a, 3));
    (this.l[mat] ??= []).push(q);
  }
  out(mats) {
    const g = new T.Group();
    for (const k in this.l) { const m = new T.Mesh(mergeGeometries(this.l[k]), mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
}
const mat = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z),
  box = (w, h, d) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
// a Roman column: base, shaft that thins, leafy top
function column(B, m, h, r, c, broken) {
  const p = [[r * 1.5, 0], [r * 1.5, r * 0.3], [r * 1.3, r * 0.4], [r * 1.35, r * 0.6], [r * 1.05, r * 0.75], [r, r]];
  if (broken) p.push([r * 0.96, h * 0.98], [r * 0.5, h], [0, h * 0.97]);
  else p.push([r * 0.98, h * 0.4], [r * 0.86, h * 0.86], [r * 0.95, h * 0.865], [r * 0.9, h * 0.88], [r * 1.05, h * 0.92], [r * 1.0, h * 0.925], [r * 1.25, h * 0.965], [r * 1.15, h * 0.97], [r * 1.5, h * 0.985]);
  const g = new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), 20);
  B.add('ruin', g, c, m);
  if (!broken) B.add('ruin', box(r * 2.7, h * 0.018, r * 2.7), c, m.clone().multiply(mat(0, h * 0.983, 0)));
}
// a wall with a round or pointed arch cut in it (flat shape pushed out)
function archWall(w, h, d, holes) {
  const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(w / 2, h), new T.Vector2(-w / 2, h)]);
  for (const [x, y, a, b, pointed] of holes) {
    const p = new T.Path(), r = a / 2;
    p.moveTo(x - r, y); p.lineTo(x + r, y); p.lineTo(x + r, y + b - r);
    if (pointed) { p.quadraticCurveTo(x + r, y + b + r * 0.1, x, y + b + r * 0.45); p.quadraticCurveTo(x - r, y + b + r * 0.1, x - r, y + b - r); } else p.absarc(x, y + b - r, r, 0, Math.PI);
    p.lineTo(x - r, y);
    s.holes.push(p);
  }
  return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2);
}
const LIME = '#e9dcc2', WARM = '#d9c4a0', PALE = '#f3ead8', PINK = '#d9b5a0';

export function makeLandmarks({ scene, geo, tex, extra }) {
  const mats = {
    ruin: stoneMaterial(tex, 'wallA', 2.6), cut: stoneMaterial(tex, 'wallB', 2.6), paint: extra,
    lead: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 }),
    dark: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4 }),
    check: new T.MeshStandardMaterial({ map: ablaq(), roughness: 0.85 }), chess: new T.MeshStandardMaterial({ map: chess(), roughness: 0.55 }),
    blue: new T.MeshStandardMaterial({ map: domeTexture(), vertexColors: true, roughness: 0.32, metalness: 0.05 }),
  };
  // floodlights on the monuments at night: warm light, stronger on the sides than on top
  for (const k of ['ruin', 'cut', 'check', 'chess', 'blue']) {
    const m = mats[k], was = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
    m.onBeforeCompile = (s, r) => { was?.call(m, s, r); s.uniforms.flood = lampLight; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float flood;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.,.6,.27) * flood * .75;\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => key + 'flood' + k;
  }
  const root = new T.Group(), done = [], green = []; let flag;
  scene.add(root);
  const site = (f) => { const B = new Build(); f(B); const g = B.out(mats); root.add(g); done.push(g); };
  const G = (x, z) => geo.hill(x, z);
  geo.hill(SITES[0].x, SITES[0].z);

  /* ---- Roman Theatre: 44 rows in three tiers, faces north ---- */
  site((B) => {
    const t = THEATRE, y0 = SITES[0].y, yaw = Math.atan2(t.dx, t.dz), A = 1.62, N = 84, P = [], I = [];
    const v = (r, a, y) => { P.push(t.x + Math.sin(yaw + a) * r, y0 + y, t.z + Math.cos(yaw + a) * r); return P.length / 3 - 1; };
    const ring = (r0, y0_, r1, y1) => { let p = null; for (let k = 0; k <= N; k++) { const a = -A + (2 * A * k) / N, q = [v(r0, a, y0_), v(r1, a, y1)]; if (p) I.push(p[0], p[1], q[1], p[0], q[1], q[0]); p = q; } };
    let r = t.orch, y = 0.6; ring(r, -0.3, r, y);
    t.rows.forEach((n, s) => {
      for (let k = 0; k < n; k++) { ring(r, y, r, y + t.rise); y += t.rise; ring(r, y, r + t.tread, y); r += t.tread; }
      ring(r, y, r + t.walk, y); r += t.walk;
      if (s < 2) { ring(r, y, r, y + t.wall); y += t.wall; } else { ring(r, y, r, y + 2.6); ring(r, y + 2.6, r + 0.9, y + 2.6); ring(r + 0.9, y + 2.6, r + 0.9, y - 3); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setAttribute('uv', new T.BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
    B.add('ruin', flat, LIME);
    // stairs between the blocks of seats, and the two end walls
    for (let k = 0; k <= 8; k++) { const a = -A + 0.03 + ((2 * A - 0.06) * k) / 8; for (let q = t.orch; q < THEATRE_R - 2.4; q += 0.38) B.add('ruin', box(0.85, 0.24, 0.4), '#cbbd9f', mat(t.x + Math.sin(yaw + a) * q, y0 + seat(q + 0.02), t.z + Math.cos(yaw + a) * q, yaw + a)); }
    for (const s of [-1, 1]) for (let q = t.orch; q < THEATRE_R; q += 2) { const a = yaw + s * (A + 0.6 / q); B.add('ruin', box(1.1, seat(q + 1.9) + 1.6, 2.05), WARM, mat(t.x + Math.sin(a) * (q + 1), y0 - 0.6, t.z + Math.cos(a) * (q + 1), a)); }
    // stage and the broken wall behind it
    const S = (b, a, h = 0, turn = 0) => mat(t.x + t.dx * a + t.dz * b, y0 + h, t.z + t.dz * a - t.dx * b, yaw + turn);
    B.add('ruin', box(47, 1.45, 6.5), LIME, S(0, -12.2));
    for (let k = -4; k <= 4; k++) B.add('ruin', box(1.5, 0.9, 0.2), '#a8977a', S(k * 5, -8.9, 0.2));
    for (const [b, w, h] of [[-19, 9, 6.5], [-9.5, 5, 3.2], [0, 5, 2.4], [9.5, 5, 3.6], [19, 9, 7.2]]) B.add('ruin', box(w, h, 1.6), WARM, S(b, -16.4));
    for (const b of [-15, -12, -6.2, -3.2, 3.2, 6.2, 12, 15]) column(B, S(b, -14.6, 1.45), Math.abs(b) > 10 ? 6.2 : 3 + rnd() * 2, 0.36, PALE, Math.abs(b) < 10);
    // colonnade of the old forum, on the plaza in front
    const cx = 1113, cz = -221, ux = 0.971, uz = -0.24;
    for (let k = -7; k <= 7; k++) { const x = cx + ux * k * 5.2 - 0.24 * 9, z = cz + uz * k * 5.2 - 0.97 * 9, m = mat(x, geo.ground(x, z), z, yaw); if (Math.abs(k) !== 3) column(B, m, k % 5 === 0 ? 4.6 : 8.2, 0.46, PALE, k % 5 === 0); }
    for (const k of [-6, -2, 1, 5]) { const q = k + 0.5; B.add('ruin', box(5.9, 0.75, 0.9), LIME, mat(cx + ux * q * 5.2 - 2.16, geo.ground(cx, cz) + 8.2, cz + uz * q * 5.2 - 8.7, yaw)); }
  });

  /* ---- Odeon: the small covered theatre beside it ---- */
  site((B) => {
    const c = [1172, -259], yaw = Math.atan2(16, -4) , y = geo.ground(c[0], c[1]);
    const N = 30, R = 19;
    for (let k = 0; k < N; k++) { const a = yaw - 1.5 + (3 * (k + 0.5)) / N; B.add('ruin', box((3 * R) / N + 0.1, 9.5, 1.3), WARM, mat(c[0] + Math.sin(a) * R, y - 1, c[1] + Math.cos(a) * R, a)); }
    for (let r = 0; r < 14; r++) for (let k = 0; k < N; k++) { const a = yaw - 1.45 + (2.9 * (k + 0.5)) / N, q = 6 + r * 0.85; B.add('ruin', box((2.9 * q) / N + 0.12, 0.44 * (r + 1), 0.86), LIME, mat(c[0] + Math.sin(a) * q, y, c[1] + Math.cos(a) * q, a)); }
    B.add('ruin', archWall(40, 9, 1.5, [[0, 0, 3, 5], [-9, 0, 2.2, 3.8], [9, 0, 2.2, 3.8], [-16, 0, 2, 3.4], [16, 0, 2, 3.4]]), WARM, mat(c[0] - Math.sin(yaw) * 6, y - 0.3, c[1] - Math.cos(yaw) * 6, yaw));
  });

  /* ---- the Citadel ---- */
  site((B) => {
    // Temple of Hercules: base 43 x 27 m, columns about 13.5 m
    const A = [695.5, -415.5], yaw = Math.atan2(39, -11) , y = Math.max(...[[712, -433], [673, -422], [679, -398], [716, -408]].map((p) => geo.ground(...p))) + 0.2,
      at = (l, s, h = 0, r = 0) => mat(A[0] + Math.sin(yaw) * l + Math.cos(yaw) * s, y + h, A[1] + Math.cos(yaw) * l - Math.sin(yaw) * s, yaw + r);
    B.add('ruin', box(26, 6, 41), WARM, at(0, 0, -4)); B.add('ruin', box(24.6, 0.4, 39.6), LIME, at(0, 0, 2));
    for (let k = 0; k < 9; k++) B.add('ruin', box(14, 0.28 + 0.24 * (8 - k), 0.5), LIME, at(20.7 + k * 0.45, 0, -0.1));
    const H = 13.5;
    column(B, at(17.5, -9.5, 2.4), H, 0.85, PALE); column(B, at(17.5, -5.2, 2.4), H, 0.85, PALE); column(B, at(11.5, -9.5, 2.4), H, 0.85, PALE);
    B.add('ruin', box(6.2, 1.5, 1.7), LIME, at(17.5, -7.35, 2.4 + H)); B.add('ruin', box(1.7, 1.5, 7.7), LIME, at(14.5, -9.5, 2.4 + H));
    for (const [l, s, h] of [[17.5, 5.2, 1.6], [17.5, 9.5, 2.6], [11.5, 9.5, 1.2], [4, -9.8, 1.4], [-6, 9.8, 1]]) column(B, at(l, s, 2.4), h, 0.85, PALE, 1);
    for (let k = 0; k < 12; k++) { const x = 672 + rnd() * 55, z = -392 + rnd() * 9; B.add('ruin', cyl(0.8, 0.82, 1.5).rotateZ(Math.PI / 2).translate(0, 0.8, 0), LIME, mat(x, geo.ground(x, z), z, rnd() * 6)); }
    for (let k = -12; k <= 12; k += 4) for (const e of [[-19.4, 1.5], [-15, 1]]) B.add('ruin', box(3.6, e[1] + rnd(), 1), WARM, at(e[0], k, 2.4));
    // the giant marble hand
    const hx = 654, hz = -427, hy = geo.ground(hx, hz), f = (x, z, r, l, tilt) => B.add('cut', new T.CapsuleGeometry(r, l, 6, 14).rotateX(Math.PI / 2 + tilt), '#f4efe4', mat(hx + x, hy + 1.05 + tilt, hz + z, 0.5));
    B.add('cut', box(3.4, 0.5, 2.6), '#cdbf9f', mat(hx, hy, hz, 0.5)); f(-0.75, 0, 0.36, 1.5, 0.1); f(0, 0.05, 0.38, 1.6, 0); f(0.75, 0, 0.34, 1.3, 0.12);

    // Umayyad audience hall with its wooden, lead-grey dome
    const U = [631, -597.5], ya = Math.atan2(22, 11), w = 25, uy = Math.max(...[[648, -591], [636, -615], [614, -604], [626, -580]].map((p) => geo.ground(...p))),
      a2 = (l, s, h = 0, r = 0) => mat(U[0] + Math.sin(ya) * l + Math.cos(ya) * s, uy + h, U[1] + Math.cos(ya) * l - Math.sin(ya) * s, ya + r);
    for (const r of [0, 1, 2, 3]) {
      const door = r % 2 === 0, m = a2(Math.sin((r * Math.PI) / 2 + Math.PI / 2) * 11.8, Math.cos((r * Math.PI) / 2 + Math.PI / 2) * -11.8, -1.5, (r * Math.PI) / 2);
      B.add('ruin', archWall(w, 10.5, 1.4, [...(door ? [[0, 1.5, 3.6, 5.2, 1]] : []), [-7, 5.5, 0.9, 2], [7, 5.5, 0.9, 2]]), WARM, m);
      for (let k = -5; k <= 5; k++) if (!door || Math.abs(k) > 1) { B.add('ruin', archWall(1.7, 2.6, 0.25, [[0, 0.25, 1, 1.9]]), LIME, m.clone().multiply(mat(k * 2.1, 2.2, 0.78))); }
      B.add('ruin', box(w + 0.8, 0.5, 1.9), LIME, m.clone().multiply(mat(0, 10.5, 0)));
    }
    B.add('ruin', box(23.4, 0.4, 23.4), WARM, a2(0, 0, 8.4)); B.add('ruin', cyl(7.2, 7.4, 2.6, 32), LIME, a2(0, 0, 8.7));
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; B.add('dark', box(0.8, 1.4, 0.2), '#15181a', a2(Math.cos(a) * 7.3, Math.sin(a) * 7.3, 9.3, Math.PI / 2 - a)); }
    B.add('lead', new T.SphereGeometry(7.5, 40, 16, 0, 6.2832, 0, 1.5708).scale(1, 0.72, 1), '#8f989c', a2(0, 0, 11.3)); B.add('lead', cyl(0.05, 0.3, 1.6, 8), '#8f989c', a2(0, 0, 16.6));

    // Byzantine church: low walls and two rows of columns
    const Q = [725, -500.5], yc = Math.atan2(19, 13), cy = geo.ground(...Q), a3 = (l, s, h = 0, r = 0) => mat(Q[0] + Math.sin(yc) * l + Math.cos(yc) * s, cy + h, Q[1] + Math.cos(yc) * l - Math.sin(yc) * s, yc + r);
    B.add('ruin', box(14, 0.6, 23), LIME, a3(0, 0, -0.4));
    for (const s of [-7, 7]) for (let l = -10; l <= 10; l += 4) B.add('ruin', box(0.7, 0.8 + rnd() * 1.3, 4.1), WARM, a3(l, s, 0.1));
    for (const l of [-11.5, 11.5]) for (const s of [-4.6, 4.6]) B.add('ruin', box(5, 0.9 + rnd(), 0.7), WARM, a3(l, s, 0.1));
    for (const s of [-3.2, 3.2]) for (let l = -8; l <= 8; l += 3.2) rnd() < 0.25 ? column(B, a3(l, s, 0.2), 1.4, 0.28, PALE, 1) : column(B, a3(l, s, 0.2), 4.2, 0.28, PALE);

    // round cistern, and the low walls of the palace town
    const Z = [672, -618], zy = geo.ground(...Z);
    for (let k = 0; k < 30; k++) { const a = (k / 30) * 6.283; B.add('ruin', box(2, 1.7, 1), WARM, mat(Z[0] + Math.sin(a) * 9, geo.ground(Z[0] + Math.sin(a) * 9, Z[1] + Math.cos(a) * 9) - 0.6, Z[1] + Math.cos(a) * 9, a)); }
    B.add('dark', new T.CircleGeometry(8.6, 30).rotateX(-Math.PI / 2), '#8d7d60', mat(Z[0], zy + 0.12, Z[1]));
    const low = (x, z, a, l, h) => { for (let k = 0; k < l; k += 2.1) { const px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k; B.add('ruin', box(0.75, 0.5 + h * (0.5 + rnd()), 2.2), rnd() < 0.5 ? WARM : LIME, mat(px, geo.ground(px, pz) - 0.35, pz, a)); } };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const c = [606 - i * 7.5 + j * 13, -628 - i * 12.5 - j * 6], s = 10 + rnd() * 2, h = 0.7 + rnd() * 1.6;
      low(c[0], c[1], ya, s, h); low(c[0], c[1], ya + Math.PI / 2, s * 0.9, h);
    }
    for (let k = 0; k < 14; k++) low(660 + rnd() * 110, -580 + rnd() * 130, ya + (rnd() < 0.5 ? 0 : 1.57), 6 + rnd() * 12, 0.5 + rnd());
  });

  /* ---- Grand Husseini Mosque, Downtown ---- */
  site((B) => {
    const a = [651, 21], b = [691, 10], c = [703, 53], C = [677, 37], yaw = Math.atan2(11, 40) + Math.PI, y = Math.max(geo.ground(...a), geo.ground(...b)) + 0.1, w = 41.5, d = 44.6,
      at = (s, l, h = 0, r = 0) => mat(C[0] + Math.sin(yaw) * l + Math.cos(yaw) * s, y + h, C[1] + Math.cos(yaw) * l - Math.sin(yaw) * s, yaw + r);
    const F = d / 2 - 0.5;
    // front: bands of pink and white stone
    for (let k = 0; k < 13; k++) {
      const h0 = k * 0.75, holes = []; const top = k === 12 ? 1 : 0;
      for (const s of [-1, 1]) B.add('cut', box(w / 2 - 2.6, 0.75, 1.2), k % 2 ? PINK : PALE, at(s * (w / 4 + 1.3), F, h0));
      if (h0 > 6) B.add('cut', box(5.4, 0.75, 1.2), k % 2 ? PINK : PALE, at(0, F, h0));
    }
    B.add('cut', archWall(7.4, 12.2, 1.9, [[0, 0, 4, 6.4, 1]]), PALE, at(0, F + 0.2, 0));
    B.add('dark', box(4, 6.6, 0.2), '#1c120c', at(0, F - 0.3));
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) for (const h of [1.1, 5.6]) { const x = s * (5.8 + k * 3.35); B.add('cut', archWall(1.9, 3.5, 0.35, [[0, 0.35, 1.1, 2.4, 1]]), PALE, at(x, F + 0.72, h - 0.35)); B.add('dark', box(1.1, 2.5, 0.1), '#16232a', at(x, F + 0.62, h)); }
    for (let k = 0; k < 26; k++) B.add('cut', new T.ConeGeometry(0.62, 1.25, 4).translate(0, 0.6, 0), k % 2 ? PINK : PALE, at(-w / 2 + 0.8 + k * 1.596, F, 9.75, Math.PI / 4));
    // sides, prayer hall roof and yard
    for (let k = 0; k < 11; k++) { const c = k % 2 ? PINK : PALE; for (const s of [-1, 1]) B.add('ruin', box(1, 0.75, d), c, at(s * (w / 2 - 0.5), 0, k * 0.75 - 0.3)); B.add('ruin', box(w, 0.75, 1), c, at(0, -d / 2 + 0.5, k * 0.75 - 0.3)); }
    for (const s of [-1, 1]) { B.add('ruin', box(1.5, 0.4, d + 0.5), PALE, at(s * (w / 2 - 0.5), 0, 7.95)); for (let k = -5; k <= 5; k++) { const m = at(s * (w / 2 + 0.02), k * 3.9, 2.6, (s * Math.PI) / 2); B.add('cut', archWall(2.1, 4.2, 0.3, [[0, 0.5, 1.2, 2.9, 1]]), PALE, m); B.add('dark', box(1.3, 3.2, 0.06), '#1a2226', m.clone().multiply(mat(0, 0.4, 0.02))); } }
    B.add('cut', box(w - 1, 7.4, 21), '#e4d8c2', at(0, -11.4)); B.add('cut', box(w - 1, 6.5, 7), '#e4d8c2', at(0, F - 4));
    for (const s of [-1, 0, 1]) { B.add('cut', cyl(2.6, 2.7, 1.2, 24), PALE, at(s * 9, -12, 7.4)); B.add('lead', new T.SphereGeometry(2.6, 24, 12, 0, 6.2832, 0, 1.571), '#b9bdb6', at(s * 9, -12, 8.6)); }
    minaret(B, at(-w / 2 + 3.2, F - 1.6), 34, 1.7, [PALE, PINK], 1); minaret(B, at(w / 2 - 3.2, F - 1.6), 24, 1.5, [PALE, PINK], 0);
  });

  /* ---- King Abdullah I Mosque: blue dome 35 m wide, 31 m high ---- */
  site((B) => {
    const C = [-1386, -1239], y = Math.max(...[[-22, 0], [22, 0], [0, -22], [0, 22]].map((d) => geo.ground(C[0] + d[0], C[1] + d[1]))) + 0.5, at = (x, z, h = 0, r = 0) => mat(C[0] + x, y + h, C[1] + z, r), R = 23.4;
    B.add('cut', cyl(R + 4, R + 4.6, 5, 8), '#d8cfbd', at(0, 0, -4.6, Math.PI / 8));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.2832, m = at(Math.sin(a) * R * 0.924, Math.cos(a) * R * 0.924, 0, a);
      B.add('cut', archWall(18, 12.5, 1.2, [-6, -2, 2, 6].map((x) => [x, 2.6, 1.9, 6.4, 1])), PALE, m); B.add('dark', box(16, 9.5, 0.2), '#12283a', m.clone().multiply(mat(0, 1.5, -0.3)));
      B.add('blue', box(18.2, 0.9, 1.5), '#2f86b8', m.clone().multiply(mat(0, 11, 0.05)));
    }
    B.add('cut', cyl(19, 22, 1.4, 8), PALE, at(0, 0, 12.4, Math.PI / 8));
    const dome = new T.SphereGeometry(17.5, 72, 30, 0, 6.2832, 0, 1.5708).scale(1, 1.0, 1);
    B.add('blue', dome, '#ffffff', at(0, 0, 13.4)); B.add('lead', cyl(0.06, 0.5, 4.4, 10), '#caa544', at(0, 0, 30.7));
    B.add('lead', new T.TorusGeometry(0.75, 0.12, 8, 24, 5).rotateZ(-4.07), '#caa544', at(0, 0, 35.7, 0.6));
    // arcade round the yard on the south-east side
    for (const [x0, z0, x1, z1] of [[24, -32, 50, -30], [50, -30, 48, 28], [48, 28, 30, 50], [30, 50, -2, 38]]) {
      const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(2, Math.round(l / 4.4)), gx = C[0] + (x0 + x1) / 2, gz = C[1] + (z0 + z1) / 2;
      B.add('cut', archWall(l, 6.4, 0.9, [...Array(n)].map((_, i) => [(i + 0.5 - n / 2) * (l / n), 0.6, (l / n) * 0.68, 4.4, 1])), PALE, mat(gx, geo.ground(gx, gz) - 0.6, gz, a));
      B.add('blue', box(l, 0.4, 1.1), '#2f86b8', mat(gx, geo.ground(gx, gz) + 5.8, gz, a));
    }
    minaret(B, at(38, -30, -3), 46, 2, [PALE, '#e6ddca'], 1, 8); minaret(B, at(34, 40, -3), 46, 2, [PALE, '#e6ddca'], 1, 8);
  });
  /* ---- Abu Darwish Mosque: black basalt and white limestone, six domes, one minaret 36 m high.
     Outline and minaret foot from the map; colours, domes and height from written descriptions; the rest is our own ---- */
  site((B) => {
    const C = [952.95, 940.7], yaw = Math.atan2(8.1, 26.3), W = 24.9, D = 27.5, H = 9.6, y = Math.max(...[[937, 931], [961, 924], [945, 957], [969, 950]].map((p) => geo.ground(...p))) + 0.25,
      at = (s, l, h = 0, r = 0) => mat(C[0] + Math.sin(yaw) * l + Math.cos(yaw) * s, y + h, C[1] + Math.cos(yaw) * l - Math.sin(yaw) * s, yaw + r), WH = '#f1ede2', BK = '#23221f';
    const uv = (g, a, b) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * a, t.getY(i) * b); return g; };
    B.add('cut', box(W + 5, 3.4, D + 5), '#cfc6b2', at(0, 0, -3.3));
    // four walls: patterned stone, tall arched windows framed in stripes
    for (const [s, l, w, r] of [[0, D / 2, W, 0], [0, -D / 2, W, Math.PI], [W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2]]) {
      const m = at(s, l, 0, r), on = (x, h, d, t = 0) => m.clone().multiply(mat(x, h, d, 0, 0, t)), front = r === 0;
      B.add('check', uv(new T.PlaneGeometry(w, H), w / 4.8, H / 4.8).translate(0, H / 2, 0), '#ffffff', on(0, 0, 0.02));
      const n = Math.floor(w / 5.2);
      for (let k = 0; k < n; k++) {
        const x = (k + 0.5 - n / 2) * (w / n), mid = front && k === (n - 1) / 2; if (front && Math.abs(x) < 2) continue;
        B.add('cut', archWall(2.5, 5.7, 0.4, [[0, 0.3, 1.5, 4.5, 1]]), WH, on(x, 1.6, 0.12)); B.add('dark', box(1.5, 4.9, 0.05), '#152028', on(x, 1.95, 0.06));
        for (let q = 0; q < 6; q++) for (const e of [-1, 1]) if (q % 2) B.add('cut', box(0.46, 0.66, 0.06), BK, on(x + e * 1.0, 1.9 + q * 0.66, 0.35));
      }
      B.add('cut', box(w + 0.7, 0.45, 0.8), WH, on(0, H, 0)); B.add('cut', box(w + 0.4, 0.5, 0.7), '#c9b9a0', on(0, -0.3, 0));
      // the famous row of small towers along the top, like pieces of a chess set
      const c = Math.round(w / 1.35);
      for (let k = 0; k < c; k++) { const x = (k + 0.5 - c / 2) * (w / c), col = k % 2 ? BK : WH, o = k % 2 ? WH : BK;
        B.add('cut', cyl(0.3, 0.42, 0.55, 8), col, on(x, H + 0.45, 0)); B.add('cut', cyl(0.24, 0.3, 0.4, 8), o, on(x, H + 1, 0)); B.add('cut', new T.SphereGeometry(0.33, 10, 8).translate(0, 0.25, 0), col, on(x, H + 1.4, 0)); }
    }
    // gate in the middle of the front, with striped arch
    B.add('cut', archWall(5.6, 8.4, 1.4, [[0, 0, 3, 5.6, 1]]), WH, at(0, D / 2 + 0.5)); B.add('dark', box(3, 5.9, 0.1), '#2a1a10', at(0, D / 2 + 0.1));
    for (let q = 0; q < 14; q++) if (q % 2) for (const e of [-1, 1]) B.add('cut', box(1.0, 0.56, 0.06), BK, at(e * 2.2, D / 2 + 1.22, q * 0.56 + 0.1));
    for (let k = 0; k < 5; k++) B.add('cut', box(7 - k * 0.4, 0.17 * (5 - k), 0.36), WH, at(0, D / 2 + 1.5 + k * 0.36, -0.75));
    B.add('ruin', box(W - 0.2, 0.3, D - 0.2), '#b9ad97', at(0, 0, H - 0.6));
    // one big dome and five small ones, all in a chequer of black and white
    const dome = (s, l, r, h) => {
      B.add('check', uv(cyl(r, r * 1.03, h, 40), (6.2832 * r) / 4.8, h / 4.8), '#ffffff', at(s, l, H - 0.4)); B.add('cut', cyl(r * 1.1, r * 1.1, 0.3, 40), WH, at(s, l, H - 0.4 + h));
      B.add('chess', new T.SphereGeometry(r, 48, 24, 0, 6.2832, 0, 1.5708).scale(1, 0.95, 1), '#ffffff', at(s, l, H - 0.1 + h)); B.add('lead', cyl(0.03, 0.14, r * 0.45, 8), '#caa544', at(s, l, H - 0.2 + h + r * 0.95));
    };
    dome(0, -1.5, 5.6, 3.2); for (const s of [-1, 1]) for (const l of [-10.2, 7.6]) dome(s * 8.8, l, 2.1, 1.5); dome(0, 10.2, 1.9, 1.5);
    // the minaret on its own foot beside the mosque
    const M = [973, 953], my = geo.ground(...M) - 0.5, up = (h, t = 0) => mat(M[0], my + h, M[1], yaw + t);
    let q = 0; const part = (g, m, c, h, w) => { if (w) uv(g, w / 4.8, h / 4.8); B.add(m, g, c, up(q)); q += h; };
    part(box(3.9, 9.5, 3.9), 'check', '#ffffff', 9.5, 3.9); part(box(4.4, 0.5, 4.4), 'cut', WH, 0.5);
    part(cyl(1.55, 1.7, 9.5, 8), 'check', '#ffffff', 9.5, 10); part(cyl(2.5, 1.55, 1, 16), 'cut', WH, 1); B.add('cut', cyl(2.6, 2.6, 0.9, 16), BK, up(q));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832; B.add('cut', cyl(0.12, 0.17, 0.5, 6), WH, up(q + 0.9).multiply(mat(Math.sin(a) * 2.45, 0, Math.cos(a) * 2.45))); }
    part(cyl(1.25, 1.35, 6, 8), 'check', '#ffffff', 6, 8); part(cyl(1.9, 1.2, 0.7, 16), 'cut', WH, 0.7); B.add('cut', cyl(1.95, 1.95, 0.7, 16), BK, up(q));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; B.add('cut', cyl(0.13, 0.13, 2.8, 6), WH, up(q).multiply(mat(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05))); }
    q += 2.8; part(cyl(1.35, 1.35, 0.35, 16), 'cut', WH, 0.35);
    B.add('chess', new T.SphereGeometry(1.15, 24, 16, 0, 6.2832, 0, 1.8).scale(1, 1.6, 1).translate(0, 0.4, 0), '#ffffff', up(q)); B.add('lead', cyl(0.03, 0.12, 36 - q - 1.6, 8), '#caa544', up(q + 1.9));
    green.push([M[0], my + 21.4, M[1], 2.7], [M[0], my + 28.2, M[1], 2.1]);
  });

  /* ---- Raghadan flagpole: 126.8 m, flag 60 x 30 m. The place is the one the places list gives; other sources differ ---- */
  {
    const F = [1857, -1618], y = geo.hill(...F);
    site((B) => { B.add('cut', cyl(5, 5.6, 1.6, 24), '#cfc6b2', mat(F[0], y - 0.6, F[1])); B.add('lead', cyl(0.55, 1.3, 126.8, 18), '#e4e6e7', mat(F[0], y, F[1])); B.add('lead', new T.SphereGeometry(1, 16, 12), '#caa544', mat(F[0], y + 127.2, F[1])); });
    const g = new T.PlaneGeometry(60, 30, 48, 16).translate(30, 0, 0), m = new T.MeshStandardMaterial({ map: flagTexture(), side: T.DoubleSide, roughness: 0.8 }), t = { value: 0 };
    m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.06;
    m.onBeforeCompile = (s) => { s.uniforms.time = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `vec3 transformed=position;float k=position.x/60.,a=position.x*.17-time*2.1+position.y*.05;transformed.z+=sin(a)*3.*k+sin(a*2.3+1.)*.7*k;transformed.y+=-k*k*5.+cos(a)*.5*k;transformed.x*=.95;`).replace('#include <beginnormal_vertex>', 'float kn=position.x/60.;vec3 objectNormal=normalize(vec3(-cos(position.x*.17-time*2.1+position.y*.05)*.51*kn,0.,1.));'); };
    const f = new T.Mesh(g, m); f.position.set(F[0], y + 110.5, F[1]); f.rotation.y = 0.25; f.frustumCulled = false; f.onBeforeRender = () => { t.value = performance.now() / 1000; }; root.add(f); done.push(f); flag = m;
    geo.block([F[0] - 5, F[1] - 5, F[0] + 5, F[1] - 5, F[0] + 5, F[1] + 5, F[0] - 5, F[1] + 5]);
  }

  /* ---- Paris Circle: a round garden with a low stone wall to sit on. Size from the map, the rest is our own ---- */
  site((B) => {
    const C = [40.6, -639.7], g = (x, z) => geo.ground(C[0] + x, C[1] + z), R = 9.2;
    for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.2832, x = Math.sin(a) * R, z = Math.cos(a) * R; if (k % 10 === 0) continue; B.add('cut', box(1.5, 0.85, 0.55), k % 2 ? '#e4dac4' : '#d8ccb2', mat(C[0] + x, g(x, z) - 0.3, C[1] + z, a)); }
    const y = g(0, 0); B.add('cut', cyl(2.6, 2.7, 0.9, 24), '#e4dac4', mat(C[0], y - 0.25, C[1])); B.add('dark', cyl(2.3, 2.3, 0.04, 24), '#1d4a5c', mat(C[0], y + 0.64, C[1]));
    B.add('cut', cyl(0.22, 0.34, 1.7, 12), '#efe7d4', mat(C[0], y, C[1])); B.add('cut', cyl(0.95, 0.2, 0.3, 20), '#efe7d4', mat(C[0], y + 1.7, C[1]));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832 + 0.39, x = Math.sin(a) * 6.3, z = Math.cos(a) * 6.3; B.add('paint', box(1.7, 0.07, 0.45), '#6a4428', mat(C[0] + x, g(x, z) + 0.45, C[1] + z, a)); B.add('paint', box(1.7, 0.4, 0.06), '#6a4428', mat(C[0] + x * 1.035, g(x, z) + 0.6, C[1] + z * 1.035, a)); for (const e of [-0.7, 0.7]) B.add('paint', box(0.07, 0.6, 0.4), '#1b1c1d', mat(C[0] + x + Math.cos(a) * e, g(x, z) - 0.12, C[1] + z - Math.sin(a) * e, a)); }
  });
  { const l = []; for (const [x, y, z, r] of green) for (let k = 0; k < 6; k++) l.push(x + Math.sin(k * 1.047) * r, y, z + Math.cos(k * 1.047) * r); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); const m = new T.Points(g, greenMat); m.renderOrder = 5; m.frustumCulled = false; root.add(m); }
  for (const p of [[960.8, 923.9, 937, 931.2, 945.1, 957.5, 968.9, 950.1], [970.7, 950.9, 970.9, 955.2, 975.2, 955.1, 975.1, 950.8], [38, -642.3, 43.2, -642.3, 43.2, -637.1, 38, -637.1],
    [712, -433, 673, -422, 679, -398, 718, -411], [648, -591, 636, -615, 614, -604, 626, -580], [651, 21, 663, 64, 703, 53, 691, 10],
    [...Array(8)].flatMap((_, k) => [-1386 + Math.sin((k + 0.5) * 0.7854) * 24.6, -1239 + Math.cos((k + 0.5) * 0.7854) * 24.6]), [1152, -279, 1163, -238, 1181, -241, 1191, -257, 1184, -277]]) geo.block(p);
  return { root, flag };
}
function minaret(B, m, H, r, [c1, c2], tall, n = 8) {
  const put = (g, c, h, k = 'cut') => B.add(k, g, c, m.clone().multiply(mat(0, h, 0)));
  put(box(r * 2.5, H * 0.34, r * 2.5), c1, 0);
  let y = H * 0.34; const seg = (h, a, c = c1) => { put(cyl(a * 0.96, a, h, n), c, y); y += h; };
  for (let k = 0; k < 6; k++) seg(H * 0.05, r, k % 2 ? c2 : c1);
  put(cyl(r * 1.65, r * 1, H * 0.03, 16), c1, y); y += H * 0.03; put(cyl(r * 1.7, r * 1.7, 0.95, 16), c2, y); 
  seg(H * 0.1, r * 0.8); if (tall) { put(cyl(r * 1.25, r * 0.8, H * 0.02, 16), c1, y); y += H * 0.02; seg(H * 0.07, r * 0.62, c2); }
  put(new T.SphereGeometry(r * 0.78, 20, 12, 0, 6.2832, 0, 1.571).scale(1, 1.35, 1), '#9fb0a8', y, 'lead'); put(cyl(0.03, 0.12, 2.2, 6), '#caa544', y + r, 'lead');
}
const canvas = (w, h, f, rx, ry) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (rx) t.repeat.set(rx, ry); return t; };
// black and white courses with a band of diamonds, 4.8 m each way
function ablaq() {
  return canvas(768, 768, (g) => {
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, W = () => `hsl(${40 + r() * 6},${16 + r() * 10}%,${82 + r() * 9}%)`, K = () => `hsl(30,6%,${12 + r() * 7}%)`, U = 64;
    for (let j = 0; j < 12; j++) for (let i = -1; i < 8; i++) { g.fillStyle = j % 2 ? K() : W(); g.fillRect(i * U * 1.5 + (j % 2) * 48, j * U, U * 1.5, U); }
    for (const y of [2, 8]) { g.fillStyle = W(); g.fillRect(0, y * U, 768, 3 * U); for (let i = 0; i < 4; i++) for (const [q, c] of [[96, K], [64, W], [34, K]]) { const x = i * 192 + 96, z = (y + 1.5) * U; g.fillStyle = c(); g.beginPath(); g.moveTo(x, z - q); g.lineTo(x + q, z); g.lineTo(x, z + q); g.lineTo(x - q, z); g.fill(); } }
    g.strokeStyle = 'rgba(70,60,50,.4)'; g.lineWidth = 2; for (let j = 0; j < 12; j++) { g.beginPath(); g.moveTo(0, j * U); g.lineTo(768, j * U); g.stroke(); }
  });
}
function chess() {
  return canvas(512, 256, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#26241f' : '#ece7da'; g.fillRect(i * 32, j * 32, 32, 32); } }, 2, 1);
}
// the flag of Jordan: black, white, green, a red triangle and a white star with seven points
function flagTexture() {
  return canvas(1024, 512, (g) => {
    ['#0a0a0a', '#f7f7f5', '#007a3d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * 512) / 3, 1024, 512 / 3 + 1); });
    g.fillStyle = '#ce1126'; g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 256); g.lineTo(0, 512); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7 - Math.PI / 2, r = i % 2 ? 17 : 37; g.lineTo(171 + Math.cos(a) * r, 256 + Math.sin(a) * r); } g.fill();
  });
}
function domeTexture() {
  const k = document.createElement('canvas'); k.width = 2048; k.height = 1024;
  const g = k.getContext('2d'); g.fillStyle = '#2a7fae'; g.fillRect(0, 0, 2048, 1024);
  const n = 16, w = 2048 / n;
  const star = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, q = i % 2 ? r * 0.55 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  for (let i = 0; i < n; i++) {
    const x = i * w; g.fillStyle = i % 2 ? '#2f8fbd' : '#2577a6'; g.fillRect(x, 0, w, 1024);
    g.strokeStyle = '#bfe3ea'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke();
    for (let j = 0; j < 7; j++) { const y = 200 + j * 122; star(x + w / 2, y, 40, '#0f4f7d'); star(x + w / 2, y, 26, '#8fd0dc'); star(x + w / 2, y, 13, '#123f68'); }
  }
  g.fillStyle = '#0f4f7d'; g.fillRect(0, 940, 2048, 84); g.strokeStyle = '#d8eef0'; g.lineWidth = 7; g.strokeRect(-9, 944, 2070, 70);
  g.globalAlpha = 0.09; for (let y = 0; y < 1024; y += 6) { g.fillStyle = y % 12 ? '#000' : '#fff'; g.fillRect(0, y, 2048, 1.5); } g.globalAlpha = 1;
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
}
