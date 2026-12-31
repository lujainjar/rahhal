// The Citadel (Jabal al-Qal'a): where its places stand, how high the feet are in them and what stops you.
// No three.js here: the worker and the tests read this file too. The shapes: tools/landmarks/citadel.py. The numbers for both: citadel-numbers.js
import N from './citadel-numbers.js';

export { N };
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
for (const k in N) { N[k].s = Math.sin(N[k].yaw); N[k].c = Math.cos(N[k].yaw); }
// from the map to a place's own metres (sideways, outwards) and back
export const into = (o, x, z) => { const X = x - o.x, Z = z - o.z; return [X * o.c - Z * o.s, X * o.s + Z * o.c]; };
export const outOf = (o, s, l) => [o.x + o.s * l + o.c * s, o.z + o.c * l - o.s * s];
// level ground of radius r round a place, back to the hill at radius R
const flat = (o, r, R) => (x, z, h, geo) => { const d = Math.hypot(x - o.x, z - o.z); if (d > R) return h; const t = smooth(r, R, d); return (o.flat ??= geo.hill(o.x, o.z)) * (1 - t) + h * t; };
export const yOf = (o, geo) => (o.y ??= geo.hill(o.x, o.z));

// ---------- the temple: a high front with the columns, a lower broken part behind it, and a bank of earth to walk up
export const bank = (s, l) => N.temple.top * (1 - smooth(20, 29, l)) * (1 - smooth(7.5, 12.5, Math.abs(s))) - 0.25 * smooth(8, 13, Math.abs(s)) - 0.25 * smooth(27, 30, l);
function templeFoot(s, l) {
  const t = N.temple;
  if (Math.abs(s) < t.w && Math.abs(l) < t.l) {
    if (l > t.step) return t.top;
    if (l > t.step - 1.05 && Math.abs(s) < 1.7) return t.rear + (Math.floor((l - t.step + 1.05) / 0.35) + 1) * 0.25; // three steps between the two
    return t.rear;
  }
  if (l >= t.l && l < 30 && Math.abs(s) < 13) { const h = bank(s, l); return h > 0 ? h : null; }
  return null;
}
// ---------- the hall: one floor, with a ramp at both gates
function hallFoot(s, l) {
  const t = N.hall, a = Math.abs(l);
  if (Math.abs(s) < t.w && a < t.l) return t.floor;
  if (Math.abs(s) < 1.25 && a < t.l + 1.3) return Math.max(0.03, t.floor * (1 - (a - t.l) / 1.3));
  return null;
}
// ---------- the floor of the old mosque with the feet of its columns
function mosqueFoot(s, l) {
  const t = N.oldmosque;
  if (Math.abs(s) > t.w || l > t.l || l < t.gate.z0 - 0.4) return null;
  if (l < -t.l && (s < t.gate.x0 - 0.4 || s > t.gate.x1 + 0.4)) return null;
  for (const [x, z, h] of t.stubs) if (h < 1.5 && Math.abs(s - x) < 0.62 && Math.abs(l - z) < 0.62) return t.floor + 0.32 + h;
  return t.floor;
}
const place = (id, r, foot, ground) => { const o = N[id]; return { id, x: o.x, z: o.z, r, ground, foot: foot && ((x, z, geo) => { const X = x - o.x, Z = z - o.z; if (X * X + Z * Z > 1200) return null; const h = foot(...into(o, x, z), geo); return h === null ? null : yOf(o, geo) + h; }) }; };
export const CITADEL = [
  place('temple', 12, templeFoot), // its ground is made level by the site 'citadel' in sites.js
  place('hall', 12, hallFoot, flat(N.hall, 20, 34)),
  place('oldmosque', 12, mosqueFoot, flat(N.oldmosque, 24, 37)),
];
// where nothing wild grows
export function citadelTidy(x, z) {
  if (x < 560 || x > 800 || z < -700 || z > -370) return false;
  const near = (id, w, a, b) => { const [s, l] = into(N[id], x, z); return Math.abs(s) < w && l > a && l < b; };
  return near('temple', 16, -24, 32) || near('hall', 15, -17, 19) || near('hall', 22.5, 8, 13) || near('oldmosque', 19, -20, 17) || near('hand', 5, -5, 5) || near('caps', 3, -3, 3);
}
// what nobody can walk through: outlines on the map, each with its height for the camera
export function citadelBlocks() {
  const out = [], poly = (id, h, pts) => { const p = pts.flatMap(([s, l]) => outOf(N[id], s, l)); p.h = h; out.push(p); },
    box = (id, h, s, l, w, d, a = 0) => poly(id, h, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = (i * w) / 2, v = (j * d) / 2; return [s + u * Math.cos(a) + v * Math.sin(a), l - u * Math.sin(a) + v * Math.cos(a)]; })),
    round = (id, h, s, l, r) => poly(id, h, [...Array(8)].map((_, k) => [s + Math.sin(k * 0.7854) * r, l + Math.cos(k * 0.7854) * r]));
  const t = N.temple, q = N.hall, m = N.oldmosque;
  for (const [s, l, h] of [...t.front, ...t.back]) round('temple', h || t.H, s, l, 1.05);
  for (const [s, l, w, d, h] of t.piers) box('temple', h + 1, s, l, w, d);
  for (const [s, l, a, w] of [...t.drums, ...t.beams]) box('temple', 4.1, s, l, w, 1.4, a);
  // the hall: four thick corners round a room like a cross, two closed ends, two gates
  for (const i of [-1, 1]) for (const j of [-1, 1]) poly('hall', q.h, [[q.arm, q.nz], [q.arm, q.mid], [q.mid, q.mid], [q.mid, q.arm], [q.w, q.arm], [q.w, q.l], [q.door, q.l], [q.door, q.nz]].map(([s, l]) => [s * i, l * j]));
  for (const i of [-1, 1]) box('hall', q.h, i * (q.w + q.ex) / 2, 0, q.w - q.ex, q.arm * 2);
  box('hall', 4.1, (q.annex.door[1] + q.annex.s1) / 2, (q.annex.z0 + q.annex.z1) / 2, q.annex.s1 - q.annex.door[1], q.annex.z1 - q.annex.z0); // the small wall at the east end; its arched door is on the path
  const g = m.gate; for (const [a, b] of [[g.x0, g.door[0]], [g.door[1], g.x1]]) box('oldmosque', 4.7, (a + b) / 2, (g.z0 + g.z1) / 2, b - a, g.z1 - g.z0);
  for (const [x, z, h] of m.stubs) if (h > 1.5) round('oldmosque', 4.1, x, z, 0.5);
  round('hand', 4.1, 0, 0, 0.62); box('hand', 4.1, -2.9, -1.3, 2.1, 1.4, 0.3); box('caps', 4.1, 0, 0, 3.4, 1.5);
  return out;
}
