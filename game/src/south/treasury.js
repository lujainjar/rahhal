// The Treasury (Al-Khazneh), cut into the rock at its real size: 24.9 m wide, 38.77 m to the top of the urn (sources: docs/SOUTH.md).
// Six columns below, the middle four carry a low gable; above, a round temple with a tent roof and the urn, between two half gables. The figures are worn, as they are today.
// Metres here: a to the right, y up, b out of the rock. The place on the map: gorge.js
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREASURY as F } from './gorge.js';

export function makeTreasury({ mat, y, low }) {
  const G = [], M4 = new T.Matrix4(), seg = low ? 14 : 26; let dark = 1, open = 0.78;
  const add = (g, a = 0, h = 0, b = 0, r = 0) => { g = g.index ? g.toNonIndexed() : g; if (r) g.rotateY(r); g.translate(a, h, b); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = open; c[i * 3 + 1] = dark; c[i * 3 + 2] = 1; } g.setAttribute('color', new T.BufferAttribute(c, 3)); G.push(g); return g; };
  const box = (a0, a1, y0, y1, b0, b1) => add(new T.BoxGeometry(a1 - a0, y1 - y0, b1 - b0), (a0 + a1) / 2, (y0 + y1) / 2, (b0 + b1) / 2), both = (f) => { f(1); f(-1); }, span = (q, a0, a1) => (q > 0 ? [a0, a1] : [-a1, -a0]);
  const turn = (p, a, h, b, n = seg) => add(new T.LatheGeometry(p.map(([r, v]) => new T.Vector2(r, v)), n), a, h, b);
  const shape = (p, deep, h, b) => { const s = new T.Shape(p.map(([u, v]) => new T.Vector2(u, v))); add(new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }), 0, h, b); };
  // a cornice: thin boards that come out further and further
  const ledge = (a0, a1, h, b0, b1, steps) => { let v = h; for (const [t, o] of steps) { box(a0 - o, a1 + o, v, v + t, b0, b1 + o); v += t; } return v; };
  function column(a, b, h0, h1, r, n = seg) { // foot, shaft that swells a little, and a leafy capital
    const H = h1 - h0, c = r * 2.05, s = H - c; box(a - r * 1.38, a + r * 1.38, h0, h0 + r * 0.3, b - r * 1.38, b + r * 1.38);
    const sh = [[0, r * 0.3], [r * 1.3, r * 0.3], [r * 1.34, r * 0.42], [r * 1.16, r * 0.56], [r * 1.2, r * 0.68], [r * 1.02, r * 0.84]]; for (let i = 0; i <= 8; i++) { const t = i / 8; sh.push([r * (1 - 0.13 * t * t + 0.02 * Math.sin(t * Math.PI)), r * 0.84 + (s - r * 0.84) * t]); } turn(sh, a, h0, b, n);
    turn([[r * 0.95, 0], [r * 0.86, r * 0.1], [r * 0.9, r * 0.9], [r * 1.25, r * 1.72], [0, r * 1.72]], a, h0 + s, b, n); const q = low ? 8 : 10;
    for (let row = 0; row < 2; row++) for (let i = 0; i < q; i++) { const t = ((i + row * 0.5) / q) * Math.PI * 2, e = new T.SphereGeometry(r * 0.3, 6, 5); e.scale(0.85, 1.55, 0.5); e.rotateX(0.3); e.translate(0, r * (0.5 + row * 0.55), r * (0.98 + row * 0.1)); add(e, a, h0 + s, b, t); }
    both((u) => both((v) => { const e = new T.SphereGeometry(r * 0.27, 7, 6); add(e, a + u * r * 1.1, h0 + s + r * 1.48, b + v * r * 1.1); })); box(a - r * 1.32, a + r * 1.32, h0 + s + r * 1.72, h1, b - r * 1.32, b + r * 1.32);
  }
  const blob = (l, a, h, b, k = 1) => { for (const [x, v, z, rx, ry, rz, t = 0] of l) { const e = new T.SphereGeometry(1, low ? 7 : 11, low ? 6 : 9); e.scale(rx * k, ry * k, rz * k); e.rotateZ(t); add(e, a + x * k, h + v * k, b + z * k); } };
  const figure = (a, h, b, k) => { box(a - 0.9 * k, a + 0.9 * k, h, h + 1.1 * k, b - 0.35, b + 0.35 * k); blob([[0, 2.1, 0, 0.42, 1.0, 0.3], [0.05, 3.15, 0.04, 0.42, 0.6, 0.3, 0.1], [0.02, 3.95, 0.02, 0.2, 0.24, 0.18], [-0.5, 3.35, 0.05, 0.16, 0.5, 0.15, 0.9], [0.52, 3.0, 0.05, 0.15, 0.55, 0.15, -0.5], [-0.2, 1.6, 0.1, 0.3, 0.7, 0.2, 0.15]], a, h, b, k); };
  const rider = (q, h, b) => { box(...span(q, 7.7, 10.2), h, h + 1.0, b - 0.4, b + 0.5); blob([[0, 2.5, 0, 1.0, 0.6, 0.36, q * 0.12], [q * -0.75, 3.35, 0.05, 0.3, 0.75, 0.24, q * 0.5], [q * -0.98, 4.05, 0.08, 0.34, 0.2, 0.17, q * 0.3], [q * 0.62, 1.7, 0.03, 0.17, 0.8, 0.17, q * 0.1], [q * -0.55, 1.7, 0.05, 0.16, 0.85, 0.16, q * -0.12], [q * 0.2, 3.7, 0.18, 0.34, 0.85, 0.25, 0.05], [q * 0.2, 4.7, 0.18, 0.2, 0.25, 0.19]], q * 8.95, h, b, 0.98); };

  /* ---------- the cutting in the cliff ---------- */
  const W = 12.45, D = F.deep; open = 0.7;
  both((q) => { box(...span(q, F.half - 0.35, F.half + 1.1), -0.6, F.high + 0.9, -D - 0.6, 0.35); box(...span(q, W - 0.05, F.half), -0.4, F.high, -D - 0.5, -2.9);
    dark = 0.34; for (let i = 0; i < 24; i++) for (const s of [0, 1]) box(...span(q, W + 0.45 + s * 0.95, W + 0.8 + s * 0.95), 4 + i * 1.5 + s * 0.3, 4.34 + i * 1.5 + s * 0.3, -2.95, -2.87); dark = 1; }); // rows of holes: how the workers climbed
  box(-F.half - 0.6, F.half + 0.6, F.high, F.high + 1.4, -D - 0.6, 0.1); box(-F.half, F.half, 30.2, F.high, -D - 0.6, -D + 0.2);

  /* ---------- below ---------- */
  box(-W, W, -0.5, 0.3, -D, 0.25); box(-W, W, 0.3, 0.62, -D, -0.05); box(-W, W, 0.62, 0.95, -D, -0.35); const y0 = 0.95, y1 = 13.2, r = 0.78, B = -1.35;
  for (const a of [2.55, 6.25]) both((q) => column(q * a, B, y0, y1, r)); both((q) => column(q * 11.45, B - 0.3, y0, y1, r));
  open = 0.5; both((q) => { box(...span(q, 7.15, W), y0, y1, -D, -2.55); box(...span(q, 7.05, 7.5), y0, y1, -12, -2.5); rider(q, y0 + 1.6, -2.3); });
  // the porch: 5 m deep, with three doors
  open = 0.3; box(-7.2, 7.2, y0 - 0.5, y0, -12, -1); box(-7.2, 7.2, y1 - 0.2, y1 + 0.3, -12, -1.6); dark = 0.92; box(-7.2, -2.1, y0, y1, -12.2, -10.6); box(2.1, 7.2, y0, y1, -12.2, -10.6); box(-2.1, 2.1, 10.2, y1, -12.2, -10.6);
  for (const [o, t] of [[2.95, 0.34], [2.55, 0.5]]) { both((q) => box(...span(q, 2.1, o), y0, 10.4, -10.7, -10.6 + t)); box(-o, o, 10.1, 10.1 + (o - 2.1) * 1.3, -10.7, -10.6 + t); } dark = 0.05; box(-2.1, 2.1, y0, 10.2, -12.3, -11.9);
  both((q) => { dark = 0.06; box(...span(q, 6.95, 7.06), y0, 6.3, -8.6, -5.9); dark = 0.95; box(...span(q, 6.8, 7.06), 6.3, 6.9, -9, -5.5); }); dark = 1;
  // what the columns carry: beam, frieze with pairs of worn creatures and vases, cornice
  open = 0.74; box(-W, W, y1, y1 + 0.85, -D, -0.5); let v = ledge(-W, W, y1 + 0.85, -D, -0.5, [[0.1, 0.12], [0.08, 0.2]]); box(-W, W, v, v + 0.85, -D, -0.52);
  for (let i = -8; i <= 8; i++) blob(i % 2 ? [[0, 0.4, 0, 0.5, 0.2, 0.1], [0.42, 0.56, 0, 0.17, 0.2, 0.1], [-0.3, 0.5, 0, 0.26, 0.1, 0.08, 0.7]] : [[0, 0.3, 0, 0.18, 0.26, 0.1], [0, 0.6, 0, 0.1, 0.12, 0.09]], i * 1.42, v, -0.5); v = ledge(-W, W, v + 0.85, -D, -0.45, [[0.12, 0.1], [0.14, 0.34], [0.16, 0.52], [0.1, 0.62]]);
  // the low gable over the middle four
  const gable = (p, h, b, deep, t = 0.34) => { shape(p, deep, h, b); for (let i = 0; i < p.length - 2; i++) { const [a0, h0] = p[i + 1], [a1, h1] = p[i + 2] ?? p[0]; if (Math.abs(a1 - a0) < 0.2) continue; const l = Math.hypot(a1 - a0, h1 - h0), g = new T.BoxGeometry(l + 0.5, t, deep + 0.62); g.rotateZ(Math.atan2(h1 - h0, a1 - a0)); add(g, (a0 + a1) / 2, h + (h0 + h1) / 2 + t * 0.35, b + deep / 2 + 0.28); } };
  gable([[-7.7, 0], [7.7, 0], [0, 2.75]], v, -2.3, 1.55); blob([[0, 0.95, 0, 0.5, 0.55, 0.12], [1.5, 0.6, 0, 0.9, 0.12, 0.08, -0.15], [-1.5, 0.6, 0, 0.9, 0.12, 0.08, 0.15], [3, 0.4, 0, 0.7, 0.1, 0.08, 0.1], [-3, 0.4, 0, 0.7, 0.1, 0.08, -0.1]], 0, v, -0.72);
  box(-W, W, v, 19.1, -D, -1.9); both((q) => blob([[0, 0.9, 0, 0.9, 0.42, 0.3], [q * 0.8, 1.5, 0, 0.35, 0.4, 0.24], [0, 0.3, 0, 1.2, 0.3, 0.3]], q * 10.6, v, -1.4)); v = ledge(-W, W, 19.1, -D, -1.5, [[0.16, 0.1], [0.14, 0.3], [0.14, 0.44]]);

  /* ---------- above ---------- */
  const u0 = v + 0.9, u1 = 28.3, s = 0.56; open = 0.8; box(-W, W, v, v + 0.9, -D, -1.55); box(-W, W, u0, u1 + 2, -D - 0.2, -D + 0.25);
  const top = (a0, a1, b0, b1) => { box(a0, a1, u1, u1 + 0.55, b0, b1); const t = ledge(a0, a1, u1 + 0.55, b0, b1, [[0.08, 0.1]]); box(a0, a1, t, t + 0.62, b0, b1); return ledge(a0, a1, t + 0.62, b0, b1, [[0.1, 0.1], [0.12, 0.3], [0.14, 0.44]]); };
  both((q) => { // the two towers at the sides, each with half a gable
    for (const a of [7.75, 11.75]) column(q * a, -1.95, u0, u1, s); column(q * 7.35, -3.7, u0, u1, s * 0.92); box(...span(q, 8.1, 11.9), u0, u1, -D, -2.55); figure(q * 9.75, u0, -2.3, 1.22);
    const t = top(...span(q, 7.1, 12.4), -D, -1.3); shape(q > 0 ? [[7.0, 0], [12.5, 0], [7.0, 2.55]] : [[-12.5, 0], [-7.0, 0], [-7.0, 2.55]], 2.2, t, -3.5); { const l = Math.hypot(5.5, 2.55), g = new T.BoxGeometry(l + 0.4, 0.36, 2.9); g.rotateZ(q * -Math.atan2(2.55, 5.5)); add(g, q * 9.75, t + 1.42, -2.3); }
    box(...span(q, 6.9, 7.9), t, t + 2.9, -3.5, -1.4); blob([[0, 0.55, 0, 0.5, 0.6, 0.4], [q * 0.3, 1.1, 0, 0.25, 0.3, 0.25], [q * 0.55, 0.5, 0, 0.5, 0.25, 0.3, q * -0.4]], q * 7.5, t + 2.9, -2.3); blob([[0, 0.35, 0, 0.45, 0.45, 0.4]], q * 12.1, t + 0.3, -2);
    box(...span(q, 4.6, 7.0), u0, u1, -D, -D + 0.5); figure(q * 5.5, u0, -3.9, 1.1); box(...span(q, 3.9, 7.2), u1, u1 + 1.7, -D, -3.5);
  });
  { // the round temple
    const b = -3.0, R = 2.75; turn([[R + 0.35, 0], [R + 0.35, 0.35], [R + 0.1, 0.35], [0, 0.35]], 0, u0 - 0.3, b, 36); turn([[R - 0.95, 0], [R - 0.95, u1 - u0]], 0, u0, b, 30); for (const t of [-1.57, -0.94, -0.31, 0.31, 0.94, 1.57]) column(Math.sin(t) * R, b + Math.cos(t) * R, u0, u1, s * 0.96); figure(0, u0, b + 1.75, 1.22);
    const k = R + 0.55; turn([[0, 0], [k, 0], [k, 0.55], [k + 0.12, 0.6], [k + 0.02, 0.7], [k + 0.02, 1.25], [k + 0.2, 1.33], [k + 0.42, 1.5], [k + 0.48, 1.66], [0, 1.66]], 0, u1, b, 40); const t = u1 + 1.66; for (let i = -3; i <= 3; i++) blob([[0, 0, 0, 0.3, 0.16, 0.12], [0, -0.08, 0, 0.12, 0.2, 0.14]], Math.sin(i * 0.42) * (k + 0.05), t - 0.68, b + Math.cos(i * 0.42) * (k + 0.05));
    turn([[k + 0.2, 0], [k * 0.78, 0.62], [k * 0.52, 1.45], [k * 0.32, 2.4], [0.72, 3.25]], 0, t, b, 32); const c = t + 3.15; turn([[0.68, 0], [0.62, 0.15], [0.66, 0.8], [0.98, 1.35], [1.02, 1.5], [0, 1.5]], 0, c, b); for (let i = 0; i < 9; i++) { const e = new T.SphereGeometry(0.22, 6, 5); e.scale(0.8, 1.5, 0.5); e.translate(0, 0.55, 0.78); add(e, 0, c, b, (i / 9) * Math.PI * 2); }
    const z = 38.77 - (c + 1.5); turn([[0.3, 0], [0.62, 0.05], [0.58, 0.2], [0.26, 0.42], [0.3, 0.55], [0.95, 1.15], [1.22, 1.75], [1.16, 2.25], [0.62, 2.6], [0.42, 2.75], [0.52, 2.9], [0.5, 3.0], [0, 3.25]].map(([a, h]) => [a, (h / 3.25) * z]), 0, c + 1.5, b, 30); }
  const geo = mergeGeometries(G); { const p = geo.attributes.position.array, c = geo.attributes.color.array; for (let i = 0; i < p.length; i += 3) c[i] *= 0.42 + 0.58 * Math.min(1, Math.max(0, (p[i + 2] + 4.4) / 3.9)); const q = geo.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] > 30) { c[i + 2] = 0.1; continue; } let g = 0; for (const [a, b] of [[-9, 8.5], [-3, 8.5], [3, 8.5], [9, 8.5], [-6, 13.5], [0, 13.5], [6, 13.5]]) { const u = a - p[i], v = 0.3 - p[i + 1], w = b - p[i + 2], d = Math.hypot(u, v, w); g += (Math.max(0, (u * q[i] + v * q[i + 1] + w * q[i + 2]) / d) * 0.85 + 0.15) * 7 / (12 + d * d); } c[i + 2] = Math.min(1, Math.sqrt(g * 0.16)); } } // the deeper in the rock, the less sky it sees
  for (const g of G) g.dispose(); const o = new T.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; o.position.set(F.x, y, F.z); o.rotation.y = Math.atan2(F.nx, F.nz); return o;
}
