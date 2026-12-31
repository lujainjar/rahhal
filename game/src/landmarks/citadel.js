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
export const yOf = (o, geo) => (o.y ??= ((h) => o.flat ?? h)(geo.hill(o.x, o.z))); // flat: the level ground, also over a pit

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
  place('church', 8, churchFoot, flat(N.church, 15.5, 27)),
  place('cistern', 8, cisternFoot, pit),
  place('museum', 14, museumFoot, flat(N.museum, 19, 26)),
];
// ---------- the church: a floor of slabs with a higher part before the round end
function churchFoot(s, l) {
  const t = N.church, a = Math.abs(s);
  if (l > t.l) return Math.hypot(s, l - t.l) < t.apse ? t.floor + 0.2 : null;
  if (a < t.w && l > -t.l - 0.5) return l > t.screen && a < 2.7 ? t.floor + 0.2 : t.floor;
  return a < 1.6 && l > -t.l - 1.1 && l < 0 ? t.floor / 2 : null;
}
// ---------- the water store: a deep round pit. The ground sinks under it (sites.js), a ring of the model covers the edge
const turn = (s, l) => (Math.atan2(s, l) + 6.28319) % 6.28319;
function cisternFoot(s, l) {
  const t = N.cistern, r = Math.hypot(s, l);
  if (r > t.out) return null;
  if (r > t.r - 0.05) return t.floor + (r < t.r + 1.4 ? 0.1 : 0);
  const a = (turn(s, l) - t.a0) / (t.a1 - t.a0);
  if (r > t.r - t.sw && a > -0.03 && a < 1) return t.floor - ((t.deep + t.floor) * Math.max(1, Math.floor(a * t.steps) + 1)) / t.steps;
  return -t.deep - 0.04;
}
function pit(x, z, h, geo) {
  const o = N.cistern, d = Math.hypot(x - o.x, z - o.z); if (d > 24) return h;
  const y = (o.flat ??= geo.hill(o.x, o.z)); return d < 11.6 ? y - o.deep - 0.4 : d < 12 ? y - 0.3 : y * (1 - smooth(15, 24, d)) + h * smooth(15, 24, d);
}
// ---------- the museum: a low plinth and seven steps up to its door
function museumFoot(s, l) {
  const t = N.museum, m = (t.door[0] + t.door[1]) / 2, d = l - t.front[3];
  if (Math.abs(s - m) > 2.75 || d < -0.4 || d > 3.5) return null;
  return t.floor - 0.14 * Math.max(0, Math.min(7, Math.ceil((d - 1.02) / 0.36)));
}
// what stands on a slope moves up and down with it: palace, small shops, town wall (monuments.js)
export const DRAPED = ['palace', 'souq', 'hill'];

// where nothing wild grows
export function citadelTidy(x, z) {
  if (x < 560 || x > 800 || z < -700 || z > -370) return false;
  const near = (id, w, a, b) => { const [s, l] = into(N[id], x, z); return Math.abs(s) < w && l > a && l < b; };
  return near('temple', 16, -24, 32) || near('hall', 15, -17, 19) || near('hall', 22.5, 8, 13) || near('oldmosque', 19, -20, 17) || near('hand', 5, -5, 5) || near('caps', 3, -3, 3)
    || near('church', 9, -14, 17) || near('cistern', 15, -15, 15) || near('palace', 17.5, -45, 23) || near('souq', 9.5, -13, 12.5) || near('museum', 13.5, -14, 16)
    || N.hill.walls.some(([a, b, c, d]) => { const X = x - N.hill.x - (a + c) / 2, Z = z - N.hill.z - (b + d) / 2; return X * X + Z * Z < 16; });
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
  // walls from point to point, w thick
  const wall = (id, h, a, b, c, d, w) => { const L = Math.hypot(c - a, d - b); box(id, h, (a + c) / 2, (b + d) / 2, L, w, -Math.atan2(d - b, c - a)); };
  const c = N.church;
  for (const [a, b, e, d] of [[-c.w, -c.l, -c.w, c.l], [c.w, -c.l, c.w, c.l], [-c.w, -c.l, -4.6, -c.l], [-3.2, -c.l, -c.door, -c.l], [c.door, -c.l, 3.2, -c.l], [4.6, -c.l, c.w, -c.l], [-c.w, c.l, -c.apse, c.l], [c.apse, c.l, c.w, c.l], [-2.7, c.screen, -0.75, c.screen], [0.75, c.screen, 2.7, c.screen]]) wall('church', Math.abs(b - c.screen) < 0.1 ? 0.9 : 1.6, a, b, e, d, Math.abs(b - c.screen) < 0.1 ? 0.2 : 0.8);
  for (let k = 0; k < 9; k++) { const p = (i) => [Math.sin(-1.5708 + (3.1416 * i) / 9) * (c.apse + 0.3), c.l + Math.cos(-1.5708 + (3.1416 * i) / 9) * (c.apse + 0.3)]; wall('church', 1.9, ...p(k), ...p(k + 1), 0.75); }
  for (const [x, z, h] of c.cols) if (h) round('church', h, x, z, 0.4);
  // the railing of the pit, open at the top of the stair, and the stone in its middle
  const w = N.cistern, R = w.r + 0.5; for (let k = 0; k < 40; k++) { const p = (i) => { const a = w.a0 + 0.08 + ((6.28319 - 0.16) * i) / 40; return [Math.sin(a) * R, Math.cos(a) * R]; }; if (k) wall('cistern', 1.1, ...p(k), ...p(k + 1), 0.25); }
  round('cistern', -3.8, 0, 0, 0.45);
  for (const id of ['palace', 'souq', 'hill']) for (const [a, b, e, d, h] of N[id].walls) wall(id, h, a, b, e, d, id === 'hill' ? 1.6 : 0.8);
  const P = N.palace, [a0, a1, al] = P.arch; for (const [a, b] of [[a0 - 1.6, a0], [a1, a1 + 1.6]]) wall('palace', 5, a, al, b, al, 0.95);
  for (const [x, z, h] of P.cols) round('palace', h, x, z, 0.42);
  const u = N.museum; for (const [a, b, e, d] of [u.main, u.front]) box('museum', u.floor + u.h, (a + b) / 2, (e + d) / 2, b - a + 0.5, d - e + 0.5);
  for (const e of [-1, 1]) round('museum', 3.6, (u.door[0] + u.door[1]) / 2 + e * 1.9, u.front[3] + 0.75, 0.3);
  for (const [x, z] of [[-7, 14.4], [4.9, 14.6]]) box('museum', 0.9, x, z, 2.1, 0.9); for (const [x, z] of [[-4.4, 14.6], [7.6, 14.2], [9.4, 9.4], [-10.6, 9.6], [10.4, 11.6]]) round('museum', 1.6, x, z, 0.5);
  return out;
}
