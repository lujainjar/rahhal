// Four towers of Abdali: T3 (pale stone, steps up like a screw), T4 (deep blue glass on a wide low block), T5 (glass with small light and dark pieces), T6 (white upright strips).
// All four share one picture and one material, `t3wall`. How sure we are of each side: notes/parts/t3456.md
import * as T from 'three';
import { canvas, night } from './make.js';

// colours, all in one place so they can be tuned after the first pictures
const STONE = '#cabfab', SHADE = '#aa9f8d', FOOT = '#a59e93', WHITE = '#d9d5ca', WHITE2 = '#bfbbb1', GREY = '#c6c6c1', STEEL = '#aeb5b8', DARK = '#2c3236', ROOF = '#bdbbb5';
const FAR = { rect: '#36567c', block: '#34587c', pix: '#60757b', dark: '#3d525a', face: '#a09d98', pane: '#46535f' }; // what each part of the picture looks like from far away
const luck = (seed) => { let s = (Math.abs(seed) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }; // its own luck, never rnd() of make.js

/* ---------- the picture: 64 cells wide, 8 floors high. Each part is [first cell, how many] ---------- */
const PART = { rect: [0, 10], block: [10, 8], pix: [18, 10], dark: [28, 8], strip: [36, 8], face: [44, 10], pane: [54, 4], slat: [58, 4] };
const LINE = '#c6c6bd';
function paint(g, W) {
  const r = luck(3456), C = 32, F = 128, z = W / 2048, R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, pick = (a) => a[Math.floor(r() * a.length)]; g.scale(z, z);
  const glass = (cols, x, y, w, h) => { const [a, b] = pick(cols), s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(x, y, w, h); };
  const BLUE = [['#24466c', '#345d85'], ['#213f61', '#2f557c'], ['#294e76', '#3c688f']], INK = [['#33444f', '#4b606c'], ['#2c3b46', '#425662'], ['#3a4d59', '#566c78']], SEA = [['#2b464f', '#3d5e67'], ['#26404a', '#35545e'], ['#34525b', '#4b6e76']];
  for (let j = 0; j < 8; j++) {
    const y = j * F; let x = PART.rect[0] * C;
    for (let i = 0; i < 5; i++, x += 64) { // T4: pale lines, no two fields the same
      glass(BLUE, x, y, 64, F); const v = Math.floor(r() * 6), h = pick([42, 84]), L = (a, b, c, d) => R(LINE, x + a, y + b, c, d);
      if (v === 1 || v === 3) L(0, h, 64, 3); if (v === 2) L(31, 0, 3, F); if (v === 3) L(31, h === 42 ? 42 : 0, 3, h === 42 ? 86 : 84); if (v === 4) { L(0, 42, 64, 3); L(0, 84, 64, 3); } if (v === 5) { L(21, 0, 3, F); L(21, h, 43, 3); } L(0, 0, 3, F); L(0, F - 3, 64, 3);
    }
    for (let i = 0; i < 8; i++) { const X = (PART.block[0] + i) * C; glass(BLUE, X, y, C, F); R('rgba(150,170,190,.35)', X, y, 1, F); R('rgba(150,165,180,.6)', X, y + F - 2, C, 2); R('rgba(12,28,56,.35)', X, y + F * 0.72, C, F * 0.28 - 2); }
    for (let q = 0; q < 4; q++) for (let i = 0; i < 10; ) { const n = Math.min(10 - i, 1 + Math.floor(r() * 3)), X = (PART.pix[0] + i) * C, Y = y + q * 32, v = r(); glass(SEA, X, Y, n * C, 32); if (v < 0.2) R(pick(['#cdcfc9', '#b9bdb7', '#dcddd7']), X, Y + 6, n * C, 18); else if (v < 0.36) R(pick(['#7fa0a6', '#6a8c94']), X, Y + 4, n * C, 24); R('rgba(120,130,130,.5)', X, Y, n * C, 2); R('rgba(20,28,32,.5)', X, Y, 2, 32); i += n; }
    for (let i = 0; i < 8; i++) { const X = (PART.dark[0] + i) * C; glass(SEA, X, y, C, F); R('rgba(20,30,34,.6)', X, y, 2, F); R('#59686b', X, y + F - 6, C, 6); }
    { const X = PART.strip[0] * C; R('#e2e1dc', X, y, 4 * C, F); for (const i of [0, 1, 2]) glass(INK, X + 12 + i * 35, y + 18, 34, 84); R('#d9d8d2', X + 12, y + 80, 104, 5); R('rgba(60,60,60,.4)', X + 12, y + 18, 104, 6); for (let i = 0; i < 4; i++) glass(INK, X + (4 + i) * C, y, C, F); R('rgba(15,20,26,.4)', X + 4 * C, y, 12, F); R('#4b5559', X + 4 * C, y + F - 6, 4 * C, 6); }
    { const X = PART.face[0] * C; R('#c7bca8', X, y, 10 * C, F); R('#33373a', X + 62, y, 5, F); for (const i of [3, 4, 5]) { glass(INK, X + i * C + 4, y + 26, 24, 78); R('rgba(20,20,20,.45)', X + i * C + 4, y + 26, 24, 12); } for (let i = 6; i < 10; i++) glass(INK, X + i * C, y + 22, C, 82); R('rgba(20,20,20,.4)', X + 6 * C, y + 22, 4 * C, 8); }
    for (let i = 0; i < 4; i++) { const X = (PART.pane[0] + i) * C; glass(INK, X, y, C, F); const v = r(); if (v < 0.3) R('rgba(205,198,184,.75)', X, y, C, F * (0.2 + r() * 0.4)); else if (v < 0.45) { R('rgba(200,190,172,.6)', X, y, 9, F); R('rgba(200,190,172,.6)', X + 23, y, 9, F); } R('rgba(16,20,24,.5)', X, y, C, 9); R('#262a2d', X, y, 2, F); R('#262a2d', X + C - 2, y, 2, F); R('#262a2d', X, y + F - 5, C, 5); }
    for (let q = 0; q < 8; q++) { R('#c4c5c0', PART.slat[0] * C, y + q * 16, 4 * C, 10); R('#56595a', PART.slat[0] * C, y + q * 16 + 10, 4 * C, 6); }
    R('#c7bca8', 62 * C, y, 2 * C, F);
  }
}
const made = {}; // one material for all four towers: each tower gives the same one back
function materials(low) {
  if (made[!!low]) return made[!!low];
  const m = new T.MeshStandardMaterial({ vertexColors: true, map: canvas(low ? 1024 : 2048, low ? 512 : 1024, paint), roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (s) => { // what is bluer than it is red is glass: it shines by day and has some lit rooms at night. Stone and white stay matt
    s.uniforms.nightN = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCell=uv*vec2(64.,8.);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;varying vec2 vCell;\nvoid main() {').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nfloat tGlass=smoothstep(1.15,1.6,diffuseColor.b/max(diffuseColor.r,.002));roughnessFactor=mix(.82,.12,tGlass);metalnessFactor=mix(0.,.42,tGlass);')
      .replace('#include <opaque_fragment>', 'if(nightN>0.){vec2 q=floor(vCell);float h=fract(sin(dot(q,vec2(12.98,78.2)))*43758.5);outgoingLight+=(mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.2)*.8+.09)*vec3(1.95,1.3,.7)*nightN*step(.76,h)*(.3+h)*tGlass;}\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 't3wall'; return (made[!!low] = { t3wall: m });
}

/* ---------- outlines ---------- */
const inset = (P, d) => P.map((_, i) => { const n = P.length, L = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { t, o: [a[0] - t[1] * d, a[1] + t[0] * d] }; }, A = L(P[(i + n - 1) % n], P[i]), B = L(P[i], P[(i + 1) % n]), c = A.t[0] * B.t[1] - A.t[1] * B.t[0]; if (Math.abs(c) < 0.03) return B.o; const k = ((B.o[0] - A.o[0]) * B.t[1] - (B.o[1] - A.o[1]) * B.t[0]) / c; return [A.o[0] + A.t[0] * k, A.o[1] + A.t[1] * k]; });
const cut = (P, f) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
const round = (P, f) => P.forEach((a, i) => { const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.05) f(a, b, L, i); });
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// a point u metres along the wall a-b and d metres inside it
const along = (a, b) => { const L = len(a, b), x = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L; return Object.assign((u, d = 0) => [a[0] + x * u - z * d, a[1] + z * u + x * d], { L, yaw: Math.atan2(-z, x) }); };
const lid = (k, m, P, y, col) => { for (const t of T.ShapeUtils.triangulateShape(P.map((q) => new T.Vector2(...q)), [])) { const q = t.map((i) => [P[i][0], y, P[i][1]]); if ((q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) > 0) q.reverse(); k.tri(m, ...q, col, q.map((c) => [c[0], c[2]]), [0, 1, 0]); } };
const flat = (k, m, a, b, y, d0, d1, u0, u1, up, col) => { const A = along(a, b), P = (u, d) => { const q = A(u, d); return [q[0], y, q[1]]; }, Q = [P(u0, d0), P(u1, d0), P(u1, d1), P(u0, d1)]; if (up) Q.reverse(); k.quad(m, ...Q, col, [[u0, d0], [u1, d0], [u1, d1], [u0, d1]], [0, up ? 1 : -1, 0]); };

/* ---------- walls ---------- */
// one piece of the picture on a wall: part, from f0 to f1 of its width. K: a whole number, so that the lit rooms differ
const piece = (k, a, b, y0, y1, part, { f0 = 0, f1 = 1, base = 0, fh = 3.7, K = 0, shift = 0, col = '#fff' } = {}) => { const [s, n] = PART[part], e = 0.03, u = (f) => (s + Math.min(n - e, Math.max(e, f * n))) / 64 + K, v = (y) => ((y - base) / fh + shift) / 8; k.wall('t3wall', a, b, y0, y1, col, [[u(f1), v(y0)], [u(f0), v(y0)], [u(f0), v(y1)], [u(f1), v(y1)]]); };
// a whole wall of it, about w metres for one repeat, each repeat moved by some floors
const pic = (k, a, b, y0, y1, part, { w = 14, seed = 1, ...o } = {}) => { const A = along(a, b), n = Math.max(1, Math.round(A.L / w)), r = luck(seed * 97 + 5); for (let i = 0; i < n; i++) piece(k, A((i * A.L) / n), A(((i + 1) * A.L) / n), y0, y1, part, { ...o, K: Math.floor(r() * 40), shift: Math.floor(r() * 8) }); return A.L / n; };
const pane = (k, a, b, y0, y1, r) => { const c = Math.floor(r() * 4), K = Math.floor(r() * 40), j = Math.floor(r() * 8), u = (54 + c) / 64 + K, v = j / 8; k.wall('t3wall', a, b, y0, y1, '#fff', [[u + 0.0154, v + 0.001], [u + 0.0002, v + 0.001], [u + 0.0002, v + 0.124], [u + 0.0154, v + 0.124]]); };
// a wall with holes. cols: { u0, u1, rows: [[bottom, top, kind and depth if not the column's own], ...], d: how deep, n: panes, kind: 'dark' | 'door' }
function cells(k, a, b, yl, yh, m, col, cols, r, shade = SHADE) {
  const A = along(a, b), W = (u, v, y0, y1) => v - u > 0.01 && y1 - y0 > 0.01 && k.wall(m, A(u), A(v), y0, y1, col, [[v, y0], [u, y0], [u, y1], [v, y1]]); let u = 0;
  for (const c of cols) {
    W(u, c.u0, yl, yh); u = c.u1; let y = yl;
    for (const [s, t, kind = c.kind, d = c.d ?? 0.35] of c.rows) {
      W(c.u0, c.u1, y, s); y = t; k.wall(m, A(c.u0), A(c.u0, d), s, t, shade); k.wall(m, A(c.u1, d), A(c.u1), s, t, shade); flat(k, m, a, b, t, 0, d, c.u0, c.u1, false, shade); flat(k, m, a, b, s, 0, d, c.u0, c.u1, true, col);
      if (kind === 'dark') k.wall('tdark', A(c.u0, d), A(c.u1, d), s, t, DARK); else if (kind === 'door') entrance(k, A, c, s, t, d, r); else { const n = c.n ?? 1, w = (c.u1 - c.u0) / n; for (let i = 0; i < n; i++) pane(k, A(c.u0 + i * w, d), A(c.u0 + (i + 1) * w, d), s, t, r); }
    }
    W(c.u0, c.u1, y, yh);
  }
  W(u, A.L, yl, yh);
}
// closed doors at the back of a porch, a canopy over them that stays inside the wall, lamps
function entrance(k, A, c, s, t, d, r) {
  const mid = (c.u0 + c.u1) / 2, w = c.u1 - c.u0, n = Math.max(4, Math.round(w / 1.6)), box = (m, W, h, D, u, y, q, col) => { const p = A(u, q); k.box(m, W, h, D, p[0], y, p[1], col, A.yaw); };
  for (let i = 0; i < n; i++) { const u = c.u0 + (i * w) / n; pane(k, A(u, d), A(u + w / n, d), s, t, r); box('tdark', 0.09, t - s, 0.12, u, s, d - 0.05, DARK); }
  box('tdark', w, 0.14, 0.14, c.u0 + w / 2, s + 2.45, d - 0.06, DARK); box('tstone', w, 0.12, 0.1, c.u0 + w / 2, s, d - 0.05, FOOT);
  for (const g of [-1, 1]) { const u = mid + g * 0.62; box('tdark', 1.2, 2.42, 0.1, u, s + 0.02, d - 0.09, DARK); pane(k, A(u - 0.48, d - 0.15), A(u + 0.48, d - 0.15), s + 0.25, s + 2.3, r); box('tmetal', 0.05, 1.1, 0.06, mid + g * 0.14, s + 0.65, d - 0.2, '#d5d9da'); }
  box('tmetal', w - 0.06, 0.26, d - 0.12, c.u0 + w / 2, s + 3.05, (d - 0.12) / 2 + 0.06, STEEL); // the canopy
  for (const g of [-0.32, 0, 0.32]) box('tglow', 0.5, 0.05, 0.22, mid + g * w, s + 3.0, d * 0.55, '#ffe6bd');
}
// a solid block with plain walls
const prism = (k, P, y0, y1, m, col, roof = ROOF) => { round(P, (a, b) => k.wall(m, a, b, y0, y1, col)); if (roof) lid(k, 'tplain', P, y1, roof); };
// a low wall round a roof: outside comes with the wall below it, here its inside and its top
const rim = (k, P, y, h, m, col, d = 0.3) => { const I = inset(P, d); round(P, (a, b, L, i) => { const j = (i + 1) % P.length; k.wall(m, a, b, y, y + h, col); k.wall(m, I[j], I[i], y, y + h, col); k.quad(m, [b[0], y + h, b[1]], [a[0], y + h, a[1]], [I[i][0], y + h, I[i][1]], [I[j][0], y + h, I[j][1]], col, null, [0, 1, 0]); }); };
// grey stone at the foot, follows the land
const foot = (k, P, ground, out = 0.12, skip) => round(P, (a, b, L, e) => { const A = along(a, b), n = Math.max(1, Math.round(L / 6)); for (let i = 0; i < n; i++) { let u = (i * L) / n, v = ((i + 1) * L) / n; if (skip && skip[0] === e) { if (u >= skip[1] && v <= skip[2]) continue; if (u < skip[1] && v > skip[1]) v = skip[1]; else if (u < skip[2] && v > skip[2]) u = skip[2]; } const p = A(u, -out), q = A(v, -out), g0 = ground(...p) + 0.8, g1 = ground(...q) + 0.8, s = A(u, 0), t = A(v, 0); k.quad('tstone', [q[0], -6, q[1]], [p[0], -6, p[1]], [p[0], g0, p[1]], [q[0], g1, q[1]], FOOT); k.quad('tstone', [q[0], g1, q[1]], [p[0], g0, p[1]], [s[0], g0, s[1]], [t[0], g1, t[1]], '#b5aea2', null, [0, 1, 0]); } });
// a thin bar on a wall: front and two sides
const fin = (k, m, a, b, u, w, y0, y1, out, col) => { const A = along(a, b); k.wall(m, A(u - w / 2, -out), A(u + w / 2, -out), y0, y1, col); k.wall(m, A(u - w / 2, 0), A(u - w / 2, -out), y0, y1, col); k.wall(m, A(u + w / 2, -out), A(u + w / 2, 0), y0, y1, col); };
const ledge = (k, m, a, b, y, h, out, col) => { const A = along(a, b); k.wall(m, A(-out, -out), A(A.L + out, -out), y, y + h, col); flat(k, m, a, b, y + h, -out, 0, 0, A.L, true, col); flat(k, m, a, b, y, -out, 0, 0, A.L, false, col); };
const lamp = (k, x, y, z, near) => { k.box('tmetal', 0.16, 2, 0.16, x, y, z, STEEL); if (near) k.geo('beacon', new T.SphereGeometry(0.32, 8, 6), '#ff3020', x, y + 2.2, z); else k.box('beacon', 0.7, 0.7, 0.7, x, y + 1.9, z, '#ff3020'); };
// a rectangle from a corner: P(s, t) metres along the first and the second side, and pieces of it in the right order round
const frame = (o, e1, e2) => { const P = (s, t) => [o[0] + e1[0] * s + e2[0] * t, o[1] + e1[1] * s + e2[1] * t]; return { P, rect: (s0, s1, t0, t1) => { const q = [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)], a = q.reduce((n, p, i) => { const b = q[(i + 1) % 4]; return n + p[0] * b[1] - b[0] * p[1]; }, 0); return a < 0 ? q.reverse() : q; } }; };
const porchLevel = (ground, A, u0, u1) => Math.max(...[u0, (u0 + u1) / 2, u1].map((u) => ground(...A(u, 0)))) + 0.1;

/* ---------- T3: pale stone. Four wings of different height go up round a glass core like a screw ---------- */
const O3 = [[-1702.6, -1470.0], [-1719.7, -1451.0], [-1743.8, -1471.0], [-1725.4, -1491.6]]; // east, south, west, north
const T3 = (() => {
  const Q = inset(O3, 0.25), D = 5.5, [E, S, W, N] = Q, fu = D / 26.4, fv = D / 31, cu = [0, fu, 1 - fu, 1], cv = [0, fv, 1 - fv, 1];
  // u from the south-west side to the north-east side, v from the south-east side to the north-west side
  const at = (u, v) => [0, 1].map((i) => (S[i] * (1 - u) + E[i] * u) * (1 - v) + (W[i] * (1 - u) + N[i] * u) * v), cell = (i, j) => [at(cu[i + 1], cv[j]), at(cu[i], cv[j]), at(cu[i], cv[j + 1]), at(cu[i + 1], cv[j + 1])];
  const H = [[110, 89.5, 97.5], [102, 125, 68], [119, 119, 119]]; // H[i][j]: roofs of the nine fields
  // sides in the order of the outline: field heights from its first to its last corner, pier: is the plain stone at the first corner?
  const sides = [{ a: E, b: S, h: [119, 102, 110], pier: true, top: 110 }, { a: S, b: W, h: [110, 89.5, 97.5], pier: false, top: 97.5 }, { a: W, b: N, h: [97.5, 68, 119], pier: true, top: 76 }, { a: N, b: E, h: [119, 119, 119], pier: false, top: 119 }];
  return { Q, D, cell, H, sides };
})();
function buildT3({ k, level, low, ground }) {
  const near = level === 'near', { Q, D, cell, H, sides } = T3, r = luck(301), y0 = 8, fh = 3.75, stone = near ? 'tstone' : 'tplain';
  sides.forEach((s, e) => {
    const A = along(s.a, s.b), L = A.L, X = (t) => (s.pier ? t : L - t), run = (p, q, f) => { const u = Math.min(X(p), X(q)), v = Math.max(X(p), X(q)); f(A(u), A(v), v - u, (t) => X(t) - u); }; // t: metres from the corner with the plain stone
    const h = s.pier ? s.h : [...s.h].reverse(), bands = 0.61 * L, end = L - D;
    if (level === 'far') { [[0, D, h[0]], [D, end, h[1]], [end, L, h[2]]].forEach(([p, q, t], i) => run(p, q, (a, b) => { const w = i === 1 && h[1] === 119 ? 111 : i === 1 ? t : t - 8; if (i) { k.wall('tplain', a, b, -6, w, i === 1 ? '#a8a49d' : '#7d8186'); if (t > w) k.wall('tplain', a, b, w, t, STONE); } else k.wall('tplain', a, b, -6, t, STONE); })); return; }
    // the three fields of a side: plain stone with a dark slot, square windows, wide bands of glass to the corner
    [[0, D, h[0]], [D, end, h[1]], [end, L, h[2]]].forEach(([p, q, top], i) => run(p, q, (a, b, w, loc) => {
      const roofed = i === 1 && top !== 119, wt = roofed ? top : top - 8, n = Math.floor((wt - y0) / fh + 0.01), rows = Array.from({ length: n }, (_, f) => [y0 + f * fh + 0.7, y0 + f * fh + 3.05]), C = (u, v, o) => { const m = Math.min(loc(u), loc(v)), M = Math.max(loc(u), loc(v)); return { u0: m, u1: M, ...o }; };
      if (!near) { const g0 = p / L, g1 = q / L, W0 = Math.min(wt, y0 + n * fh); piece(k, a, b, y0, i ? W0 : top, 'face', { f0: s.pier ? g0 : g1, f1: s.pier ? g1 : g0, base: y0, fh, K: e * 5 + i, shift: 0 }); if (i && top > W0) k.wall('tplain', a, b, W0, top, STONE); return; }
      let cols = []; if (i === 0) cols = [C(D - 0.9, D - 0.2, { rows: [[y0, top - 1.5]], d: 0.5, kind: 'dark' })];
      if (i === 1) { const s0 = 0.3 * L, c = (bands - s0) / 3; for (let j = 0; j < 3; j++) cols.push(C(s0 + j * c + 0.45, s0 + (j + 1) * c - 0.45, { rows, d: 0.6 })); if (end - bands > 1) cols.push(C(bands + 0.2, end, { rows, d: 0.3, n: 2 })); }
      if (i === 2) cols = [C(end, L - 0.35, { rows, d: 0.3, n: 3 })];
      cells(k, a, b, y0, top, stone, STONE, cols.sort((x, y) => x.u0 - y.u0), r);
      if (!low && i === 1) for (const c of cols.filter((c) => !c.n)) for (const [y] of rows) { const B = along(a, b); k.wall('tmetal', B(c.u0, 0.12), B(c.u1, 0.12), y + 0.85, y + 0.93, '#8f989b'); } // a rail in front of the square windows
    }));
    // the foot: tall glass between stone, the porch looks to the mall
    if (!near) { k.wall('tplain', s.a, s.b, -6, y0, STONE); k.wall('tplain', A(1, -0.06), A(L - 1, -0.06), 1.6, 6.4, '#6d7478'); return; }
    const g = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((f) => ground(...A(f * L)))), door = e === 2, cols = [], n = 5, c = L / n; for (let i = 0; i < n; i++) { if (door && i === 2) { const u0 = 2 * c + 0.1, u1 = 3 * c - 0.1, y = porchLevel(ground, A, u0, u1); cols.push({ u0, u1, rows: [[y, Math.max(y + 3.6, 5.6)]], d: 2.6, kind: 'door' }); } else if (g + 1.2 < 5) cols.push({ u0: i * c + 0.7, u1: (i + 1) * c - 0.7, rows: [[g + 1.2, 6.4]], d: 0.4, n: 3 }); }
    cells(k, s.a, s.b, -6, y0, 'tstone', STONE, cols, r); ledge(k, 'tstone', s.a, s.b, y0 - 0.5, 0.4, 0.15, WHITE2);
  });
  if (near) { const L = len(Q[2], Q[3]), c = L / 5; foot(k, Q, ground, 0.12, [2, 2 * c + 0.1, 3 * c - 0.1]); }
  // roofs, and the walls where a higher field stands behind a lower one
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const P = cell(i, j), y = H[i][j]; if (level !== 'far' || y > 60) lid(k, 'tplain', P, y - (near ? 0.02 : 0), ROOF);
    [[0, -1], [-1, 0], [0, 1], [1, 0]].forEach(([di, dj], q) => { const o = H[i + di]?.[j + dj]; if (o === undefined || o >= y) return; const a = P[q], b = P[(q + 1) % 4]; if (i === 1 && j === 1) { if (level === 'far') k.wall('tplain', a, b, o, y, FAR.pane); else { pic(k, a, b, o, y - 1, 'dark', { w: 11, seed: 31 + q, fh: 3.75, col: '#e2e6ff' }); k.wall(near ? 'tmetal' : 'tplain', a, b, y - 1, y, STEEL); if (near) for (let u = 0; u <= len(a, b); u += len(a, b) / 6) fin(k, 'tmetal', a, b, u, 0.12, o, y, 0.14, '#7f888c'); } } else k.wall(stone, a, b, o, y, STONE); });
  }
  if (level === 'far') return;
  // the plain stone goes on beside the terrace as a pier, glass rail on the terraces
  for (const s of sides) if (s.top !== 119) { const A = along(s.a, s.b), y = s.h[1], u0 = s.pier ? D : A.L - 0.3 * A.L, u1 = s.pier ? 0.3 * A.L : A.L - D; prism(k, [A(u0), A(u1), A(u1, D - 0.4), A(u0, D - 0.4)], y, s.top, stone, STONE); const v0 = s.pier ? u1 : D, v1 = s.pier ? A.L - D : u0; if (near) { const h = 1.05; k.wall('tmetal', A(v0, 0.1), A(v1, 0.1), y, y + h, '#8ea3a8'); k.wall('tmetal', A(v1, 0.14), A(v0, 0.14), y, y + h, '#8ea3a8'); } }
  const c = cell(1, 1), x = (c[0][0] + c[2][0]) / 2, z = (c[0][1] + c[2][1]) / 2; lamp(k, x, 125, z, near);
  if (near) { rim(k, inset(c, 0.02), 125, 0.5, 'tmetal', STEEL); k.box('tmetal', 2.4, 1.5, 1.8, x + 3, 125, z + 2, STEEL, 0.7); k.bar('tmetal', [x + 3, 126.5, z + 2], [x - 5, 129, z + 5], 0.18, STEEL, 5); k.box('tplain', 4.5, 2.2, 3, x - 2, 125, z - 4, GREY, 0.75); } // the crane for cleaning windows
}

/* ---------- T4: blue tower on the west corner, wide low block over the rest ---------- */
const O4 = [[-1671.3, -1518.1], [-1691.2, -1534.4], [-1637.6, -1591.1], [-1624.9, -1589.8], [-1592.6, -1541.8], [-1635.8, -1488.9], [-1650.0, -1500.6], [-1665.8, -1515.5], [-1668.5, -1517.2]];
const T4 = (() => {
  const w = [-1691.2, -1534.4], e1 = [0.7735, 0.6338], e2 = [0.687, -0.7267], F = frame([w[0] + e1[0] * 0.7 + e2[0] * 1.9, w[1] + e1[1] * 0.7 + e2[1] * 1.9], e1, e2);
  // the block: outline without its small corners, pulled in on the north-west (the tower stands out there) and on the north-east (room for the canopy)
  let B = inset([w, O4[2], O4[3], O4[4], O4[5]], 1.75); const nx = -0.7267, nz = -0.687, ex = 0.8297, ez = -0.5583; B = cut(B, (q) => -((q[0] - w[0]) * nx + (q[1] - w[1]) * nz) - 5); B = cut(B, (q) => -((q[0] - O4[3][0]) * ex + (q[1] - O4[3][1]) * ez) - 3.6);
  return { F, B: B.filter((q, i) => len(q, B[(i + 1) % B.length]) > 0.1), tower: F.rect(0, 36, 0, 28), shoulder: F.rect(1, 35, 1, 27), screen: F.rect(9, 28, 3, 23.5) };
})();
const TOP4 = 110, LOW4 = 32.5;
function buildT4({ k, level, low, ground }) {
  const near = level === 'near', { B, tower, shoulder, screen, F } = T4, r = luck(401), fh = TOP4 / 30;
  if (level === 'far') { prism(k, tower, -6, TOP4, 'tplain', FAR.rect); prism(k, shoulder, TOP4, 118, 'tplain', GREY); prism(k, screen, 118, 125, 'tplain', '#a4a6a4'); prism(k, B, -6, 29, 'tplain', FAR.block, null); prism(k, inset(B, -0.4), 29, LOW4, 'tplain', '#a4a6a4'); return; }
  // the tower
  round(tower, (a, b, L, i) => { const w = pic(k, a, b, 0, TOP4, 'rect', { w: 14.5, seed: 41 + i, fh }); k.wall('tdark', a, b, -6, 0, DARK); if (!near) return; for (let u = 0; u < L + 0.1; u += (w / 10) * 2) fin(k, 'tmetal', a, b, Math.min(L - 0.05, Math.max(0.05, u)), 0.09, 0, TOP4, 0.12, LINE); if (!low) for (let f = 1; f < 30; f++) ledge(k, 'tmetal', a, b, f * fh - 0.04, 0.08, 0.09, LINE); });
  lid(k, 'tplain', tower, TOP4, ROOF);
  // the crown: pale stone with two openings to a side, a higher box of slats on it
  const stone = near ? 'tstone' : 'tplain'; round(shoulder, (a, b, L) => { if (near) cells(k, a, b, TOP4, 118, stone, GREY, [{ u0: L * 0.16, u1: L * 0.34, rows: [[111.6, 116]], d: 0.8, n: 4 }, { u0: L * 0.46, u1: L * 0.64, rows: [[111.6, 116]], d: 0.8, n: 4 }], r); else { k.wall('tplain', a, b, TOP4, 118, GREY); const A = along(a, b); for (const f of [0.16, 0.46]) k.wall('tplain', A(L * f, -0.08), A(L * (f + 0.18), -0.08), 111.6, 116, FAR.pane); } }); lid(k, 'tplain', shoulder, 118, ROOF);
  const slats = (P, y0, y1, step, back) => round(P, (a, b, L) => { if (!near) { pic(k, a, b, y0, y1, 'slat', { w: 9, fh: 4 }); return; } if (back) k.wall('tdark', along(a, b)(0, 0.15), along(a, b)(L, 0.15), y0, y1, '#6d7272'); for (let y = y0; y < y1 - 0.1; y += low ? step * 2 : step) ledge(k, 'tmetal', a, b, y, step * 0.55, 0.12, '#c2c4c0'); for (let i = 0; i <= Math.round(L / 4); i++) fin(k, 'tmetal', a, b, (i * L) / Math.round(L / 4), 0.14, y0, y1, 0.2, '#d2d3cf'); });
  slats(screen, 118, 125, 0.6, true); lid(k, 'tplain', screen, 124.4, ROOF); if (near) round(inset(screen, 0.2), (a, b) => k.wall('tmetal', b, a, 124.4, 125, STEEL));
  if (near) { ledge4(k, tower); foot(k, tower, ground, 0.2); }
  const c = F.P(18.5, 13); lamp(k, c[0], 124.4, c[1], near);
  // the block
  const door = B.reduce((m, a, i) => { const b = B[(i + 1) % B.length], d = Math.abs(((a[0] + b[0]) / 2) + 1611) + Math.abs(((a[1] + b[1]) / 2) + 1563); return d < m[0] ? [d, i] : m; }, [1e9, 0])[1]; // the north-east side
  round(B, (a, b, L, i) => {
    const w = pic(k, a, b, 5, 29, L < 16 ? 'rect' : 'block', { w: L < 16 ? 13 : 12, seed: 45 + i, fh: 3.43, base: 5 }), A = along(a, b);
    if (!near) { pic(k, a, b, 0, 5, 'dark', { fh: 5, seed: 49 + i }); k.wall('tplain', a, b, -6, 0, FOOT); return; }
    const g = Math.max(...[0, 0.5, 1].map((f) => ground(...A(f * L)))), n = Math.max(1, Math.round(L / 6)), q = L / n, cols = []; for (let j = 0; j < n; j++) { if (i === door && j === n >> 1) { const u0 = j * q + 0.1, u1 = (j + 1) * q - 0.1, y = porchLevel(ground, A, u0, u1); cols.push({ u0, u1, rows: [[y, Math.max(y + 3.4, 4.6)]], d: 2, kind: 'door' }); } else if (g + 0.9 < 3.4) cols.push({ u0: j * q + 0.25, u1: (j + 1) * q - 0.25, rows: [[g + 0.9, 4.6]], d: 0.5, n: 3 }); }
    cells(k, a, b, -6, 5, 'tstone', STONE, cols, r); if (i !== door) ledge(k, 'tmetal', a, b, 4.75, 0.3, 0.7, WHITE); else { const c = A(L / 2, -1.2); k.box('tmetal', L, 0.35, 2.4, c[0], 4.7, c[1], WHITE, A.yaw); for (let j = 0; j <= n; j++) { const p = A(j * q, -2.1); k.bar('tplain', [p[0], -4, p[1]], [p[0], 4.7, p[1]], 0.2, WHITE, 8); } } // white roof over the way in, on round columns
    if (!low) { const s = L < 16 ? 2 : 4; for (let u = 0; u < L + 0.1; u += (w / (L < 16 ? 10 : 8)) * s) fin(k, 'tmetal', a, b, Math.min(L - 0.05, Math.max(0.05, u)), 0.07, 5, 29, 0.08, L < 16 ? LINE : '#5f7da0'); for (let f = 1; f < 7; f++) ledge(k, 'tmetal', a, b, 5 + f * 3.43 - 0.03, 0.06, 0.06, '#7f98b4'); }
  });
  lid(k, 'tplain', B, 31.6, ROOF); const R = inset(B, -0.4); slats(R, 29.3, LOW4, 0.55, true); round(R, (a, b, L) => { flat(k, near ? 'tmetal' : 'tplain', a, b, 29.3, 0, 0.45, 0, L, false, GREY); k.wall(near ? 'tmetal' : 'tplain', along(a, b)(L, 0.35), along(a, b)(0, 0.35), 31.6, LOW4, GREY); });
  if (near) { round(B, (a, b) => k.wall('tmetal', a, b, 29, 29.32, WHITE)); const u = [[-1622, -1546, 9, 5], [-1636, -1562, 7, 4], [-1632, -1524, 8, 4]]; for (const [x, z, w, d] of u) { k.box('tplain', w, 2.1, d, x, 31.6, z, GREY, 0.75); k.box('tdark', w * 0.8, 0.2, d * 0.7, x, 33.7, z, '#4d5355', 0.75); } } else round(B, (a, b) => k.wall('tplain', a, b, 29, 29.32, WHITE));
}
const ledge4 = (k, P) => round(P, (a, b) => ledge(k, 'tmetal', a, b, TOP4 - 0.1, 0.45, 0.25, GREY)); // the rail for the window cleaners

/* ---------- T5: slim tower with small light and dark pieces, open frame on top, long low base. Where the tower stands on the outline is our guess ---------- */
const O5 = [[-1915.1, -1394.3], [-1916.3, -1378.9], [-1919.4, -1365.1], [-1928.5, -1366.5], [-1941.3, -1370.6], [-2011.7, -1400.9], [-2002.2, -1426.5]];
const T5 = (() => { const e1 = [0.9292, 0.3695], e2 = [-0.3695, 0.9292], c = [-1950, -1391], F = frame([c[0] - e1[0] * 16 - e2[0] * 12.5, c[1] - e1[1] * 16 - e2[1] * 12.5], e1, e2); return { F, tower: F.rect(0, 32, 0, 25), base: inset(O5, 0.25) }; })();
const LOW5 = 15, GLASS5 = 72;
function buildT5({ k, level, low, ground }) {
  const near = level === 'near', { tower, base, F } = T5, r = luck(501), fh = 3.6;
  const mid5 = tower.map((a, i) => { const b = tower[(i + 1) % 4], n = [b[1] - a[1], a[0] - b[0]]; return n[0] > 0 && len(a, b) < 28; }); // the short side to the east: plain dark glass with a light strip in its middle
  if (level === 'far') { round(tower, (a, b, L, i) => k.wall('tplain', a, b, 10, GLASS5 + 3, mid5[i] ? FAR.dark : FAR.pix)); lid(k, 'tplain', tower, GLASS5 + 3, ROOF); round(tower, (a, b, L) => { const A = along(a, b); k.wall('tplain', a, b, 79, 80, STEEL); k.wall('tplain', b, a, 79, 80, STEEL); for (const u of [0, L / 2, L - 1]) { k.wall('tplain', A(u), A(u + 1), 75, 79, STEEL); k.wall('tplain', A(u + 1), A(u), 75, 79, STEEL); } }); round(base, (a, b) => { k.wall('tplain', a, b, -6, LOW5, '#9c9a94'); }); lid(k, 'tplain', base, LOW5, ROOF); return; }
  round(tower, (a, b, L, i) => {
    const A = along(a, b), n = Math.max(1, Math.round(L / 11.5)), c = L / n / 10; if (mid5[i]) { pic(k, a, b, 12, GLASS5, 'dark', { w: 12, seed: 51 + i, fh }); const s = near ? 'tmetal' : 'tplain'; pic(k, A(L * 0.42, -0.25), A(L * 0.58, -0.25), 16, 62, 'pix', { w: 8, seed: 57, fh: fh * 1.4 }); for (const u of [0.42, 0.58]) fin(k, s, a, b, L * u, 0.3, 16, 62, 0.4, GREY); }
    else { pic(k, a, b, 12, GLASS5, 'pix', { w: L / n, seed: 51 + i, fh }); if (near) for (let y = 0; y < 60 * (low ? 0.5 : 1); y++) for (let j = 0; j < n * 10; j++) if (r() < (low ? 0.05 : 0.085)) { const w = c * (1 + Math.floor(r() * 2)), u = Math.min(L - w, j * c), h = GLASS5 - 0.9 - y * 0.9; if (h < 16) continue; k.wall('tplain', A(u + 0.05, -0.16), A(u + w - 0.05, -0.16), h, h + 0.5, r() < 0.7 ? '#d8dad5' : '#a9b3b2'); flat(k, 'tplain', a, b, h, -0.16, 0, u + 0.05, u + w - 0.05, false, '#8f9896'); flat(k, 'tplain', a, b, h + 0.5, -0.16, 0, u + 0.05, u + w - 0.05, true, '#d8dad5'); } }
    if (near && !low) for (let f = 1; f < 16; f++) ledge(k, 'tmetal', a, b, 14.4 + f * fh, 0.07, 0.07, '#6e7b7e');
    // the open frame: posts, beams, a few pieces left in it
    const m = near ? 'tmetal' : 'tplain', P = near ? Math.round(L / 3.2) : 4, B = (u, y, w, h, col) => { const p = A(u, 0.15); k.box(m, w, h, 0.28, p[0], y, p[1], col, A.yaw); }; for (let j = 0; j < P; j++) B((j * L) / P, GLASS5, near ? 0.26 : 0.5, 8, STEEL); for (const y of near ? [74, 76, 78] : [76]) B(L / 2, y, L, near ? 0.16 : 0.4, STEEL); B(L / 2, 79.5, L + 0.3, 0.5, STEEL);
    const q = L / (near ? Math.round(L / 3.2) : 4); for (let j = 0; j < Math.round(L / q); j++) for (const y of [72, 74, 76, 78]) if (r() < (y < 75 ? 0.5 : 0.22)) { const col = r() < 0.5 ? '#c9ccc7' : '#7d8e92'; k.wall('tplain', A(j * q, 0.1), A((j + 1) * q, 0.1), y + 0.2, y + 1.6, col); k.wall('tplain', A((j + 1) * q, 0.12), A(j * q, 0.12), y + 0.2, y + 1.6, col); }
    fin(k, m, a, b, 0.15, 0.3, 12, 80, 0.18, '#cfd3d2');
  });
  lid(k, 'tplain', tower, GLASS5, ROOF); const c = F.P(16, 12.5), yaw = Math.atan2(-0.3695, 0.9292); k.box('tplain', 12, 4.2, 8, c[0], GLASS5, c[1], GREY, yaw); lamp(k, ...[c[0], GLASS5 + 4.2, c[1]], near); if (near) for (const g of [-9, 9]) { const p = F.P(16 + g, 12.5); k.box('tplain', 3.4, 1.8, 5, p[0], GLASS5, p[1], '#d6d8d4', yaw); k.box('tdark', 2.6, 0.2, 4, p[0], GLASS5 + 1.8, p[1], '#4d5355', yaw); }
  // the base: stone with wide windows, four floors
  let skip; round(base, (a, b, L, i) => {
    const A = along(a, b), door = i === 6; if (!near) { pic(k, a, b, 0, LOW5, 'dark', { w: 12, seed: 61 + i, fh: 3.75 }); k.wall('tplain', a, b, -6, 0.8, STONE); for (let f = 1; f <= 4; f++) k.wall('tplain', A(0, -0.06), A(L, -0.06), f * 3.75 - 0.75, f * 3.75 + (f < 4 ? 0.45 : 0.9), STONE); return; }
    const g = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((f) => ground(...A(f * L)))), n = Math.max(1, Math.round(L / 6.2)), q = L / n, cols = []; for (let j = 0; j < n; j++) { const rows = [1, 2, 3].map((f) => [f * 3.75 + 0.75, f * 3.75 + 3.05]).filter((y) => y[0] > g + 0.9), u0 = j * q + 0.6, u1 = (j + 1) * q - 0.6; if (door && j === n >> 1) { const y = porchLevel(ground, A, u0 - 0.4, u1 + 0.4), t = Math.max(y + 3.4, 3.7); skip = [i, u0, u1]; cols.push({ u0, u1, rows: [[y, t, 'door', 2.6], ...rows.filter((q) => q[0] > t + 0.5)], d: 0.4, n: 3 }); continue; } if (g + 0.9 < 2) rows.unshift([g + 0.9, 3.1]); cols.push({ u0, u1, rows, d: 0.4, n: 3 }); }
    cells(k, a, b, -6, LOW5 + 0.9, 'tstone', STONE, cols, r);
  });
  lid(k, 'tplain', base, LOW5, ROOF); if (near) { foot(k, base, ground, 0.12, skip); const I = inset(base, 0.3); round(I, (a, b) => k.wall('tstone', b, a, LOW5, LOW5 + 0.9, STONE)); round(base, (a, b, L, i) => { const j = (i + 1) % base.length; k.quad('tstone', [b[0], LOW5 + 0.9, b[1]], [a[0], LOW5 + 0.9, a[1]], [I[i][0], LOW5 + 0.9, I[i][1]], [I[j][0], LOW5 + 0.9, I[j][1]], STONE, null, [0, 1, 0]); }); for (const [x, z] of [[-1985, -1406], [-1975, -1402], [-1926, -1382]]) { k.box('tplain', 6, 2, 3.4, x, LOW5, z, GREY, yaw); k.box('tdark', 5, 0.2, 2.6, x, LOW5 + 2, z, '#4d5355', yaw); } }
}

/* ---------- T6: white upright strips with windows, dark glass set back between them ---------- */
const O6 = [[-1850.0, -1334.8], [-1854.2, -1346.4], [-1843.8, -1359.4], [-1841.9, -1358.4], [-1841.2, -1359.9], [-1822.6, -1349.9], [-1822.6, -1344.8], [-1778.0, -1324.1], [-1793.3, -1309.9]];
const T6 = { Q: inset(O6, 0.25), h: 84, roof: 80.5 }; // 24 floors of 3.35 m and a crown. The map says 70 m: change h, the rest follows
function buildT6({ k, level, low, ground }) {
  const near = level === 'near', { Q, h, roof } = T6, r = luck(601), fh = roof / 24, white = 'tplain', y0 = fh * 2; let skip;
  round(Q, (a, b, L, e) => {
    const A = along(a, b), n = L < 9 ? 0 : Math.max(1, Math.round((L - 4.4) / 7.8)), d = 3.3, w = (L - n * d) / (n + 1), door = e === 6;
    if (L < 9) { k.wall(white, a, b, -6, h - 0.6, WHITE); return; }
    for (let i = 0; i <= n; i++) {
      const u = i * (w + d), v = u + w, p = A(u), q = A(v);
      if (level === 'far') { k.wall('tplain', p, q, -6, h, '#a9acac'); if (i < n) k.wall('tplain', q, A(v + d), -6, roof, FAR.pane); continue; }
      const base = y0, back = near ? 1.1 : 0; if (!near) { piece(k, p, q, base, roof, 'strip', { f0: 0, f1: 0.5, base, fh, K: i + e * 7, shift: (i * 3) % 8 }); k.wall('tplain', p, q, -6, base, WHITE2); if (i < n) { piece(k, q, A(v + d), base, roof, 'strip', { f0: 0.5, f1: 1, base, fh, K: i + e * 7, shift: (i * 5) % 8 }); k.wall('tplain', q, A(v + d), -6, base, WHITE2); } }
      else {
        const rows = Array.from({ length: 22 }, (_, f) => [base + f * fh + 0.5, base + f * fh + fh - 0.35]); cells(k, p, q, base, roof, white, WHITE, [{ u0: 0.35, u1: w - 0.35, rows, d: 0.55, n: 3 }], r, WHITE2);
        if (!low) for (const [y] of rows) { const B = along(p, q); k.wall('tmetal', B(0.35, 0.15), B(w - 0.35, 0.15), y + 0.8, y + 0.9, '#8a9296'); }
        if (i < n) { const s = A(v, back), t = A(v + d, back); pic(k, s, t, base, roof, 'dark', { w: d, f1: 0.375, seed: 71 + e * 9 + i, fh, col: '#dfe3ea', base }); k.wall(white, q, s, base, roof, WHITE2); k.wall(white, t, A(v + d), base, roof, WHITE2); flat(k, white, a, b, base, 0, back, v, v + d, true, WHITE2); if (!low) for (let f = 1; f < 22; f += 1) { const y = base + f * fh; k.wall('tmetal', A(v, back - 0.08), A(v + d, back - 0.08), y - 0.12, y + 0.12, '#5b666a'); } }
      }
      // the crown: each strip ends in an open white frame
      const m = 0.45, B = (x, y, W, H) => { const o = A(x, 0.25); k.box(white, W, H, 0.5, o[0], y, o[1], WHITE, A.yaw); }; B(u + m / 2, roof, m, h - roof); B(v - m / 2, roof, m, h - roof); B((u + v) / 2, h - 0.5, w - m, 0.5); if (near && w > 4) B((u + v) / 2, roof, 0.3, h - roof - 0.5);
    }
    if (level === 'mid') k.wall('tplain', A(0.5, -0.06), A(L - 0.5, -0.06), 1.4, 5.4, '#6d7478');
    if (!near) return;
    // two floors of stone at the foot
    const g = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((f) => ground(...A(f * L)))), m = Math.max(2, Math.round(L / 5.4)), c = L / m, cols = []; for (let j = 0; j < m; j++) { const u0 = j * c + 0.5, u1 = (j + 1) * c - 0.5; if (door && j === m >> 1) { const y = porchLevel(ground, A, u0, u1); skip = [e, u0, u1]; cols.push({ u0, u1, rows: [[y, Math.max(y + 3.5, 4.4)]], d: 2.4, kind: 'door' }); } else if (g + 1 < 3.6) cols.push({ u0, u1, rows: [[g + 1, 5.4]], d: 0.4, n: 3 }); }
    cells(k, a, b, -6, y0, 'tstone', STONE, cols, r); ledge(k, 'tstone', a, b, y0 - 0.4, 0.4, 0.15, WHITE2);
  });
  lid(k, 'tplain', Q, roof, ROOF); if (level === 'far') return;
  if (near) { foot(k, Q, ground, 0.12, skip); round(inset(Q, 0.5), (a, b) => k.wall('tplain', b, a, roof, roof + 0.9, WHITE2)); round(Q, (a, b) => k.wall('tplain', a, b, roof, roof + 0.9, WHITE)); }
  const yaw = Math.atan2(-0.42, 0.907); k.box('tplain', 11, 3.4, 7, -1815, roof, -1333.5, WHITE, yaw); lamp(k, -1815, h, -1333.5, near); if (near) for (const [x, z] of [[-1836, -1344], [-1829, -1341], [-1800, -1325]]) { k.box('tplain', 4.4, 1.9, 3, x, roof, z, GREY, yaw); k.box('tdark', 3.4, 0.2, 2.2, x, roof + 1.9, z, '#4d5355', yaw); }
}

export const TOWERS_T3456 = [
  { id: '-1677337985', name: 'T3', h: 125, outline: O3, tops: [{ p: T3.cell(1, 1).flat(), top: 125 }, ...[0, 1, 2].map((j) => ({ p: T3.cell(2, j).flat(), top: 119 })), { p: T3.cell(0, 0).flat(), top: 110 }, { p: T3.cell(1, 0).flat(), top: 110 }, { p: T3.cell(0, 2).flat(), top: 97.5 }, { p: T3.cell(0, 1).flat(), top: 97.5 }, { p: O3.flat(), top: 68 }], materials, build: buildT3 },
  { id: '-1742848661', name: 'T4', h: 125, outline: O4, tops: [{ p: T4.screen.flat(), top: 125 }, { p: T4.shoulder.flat(), top: 118 }, { p: T4.tower.flat(), top: TOP4 }, { p: O4.flat(), top: LOW4 }], materials, build: buildT4 },
  { id: '-1617289028', name: 'T5', h: 80, outline: O5, tops: [{ p: T5.tower.flat(), top: 80 }, { p: O5.flat(), top: LOW5 }], materials, build: buildT5 },
  { id: '-1541844380', name: 'T6', h: T6.h, outline: O6, tops: [{ p: O6.flat(), top: T6.roof + 0.5 }], materials, build: buildT6 },
];
