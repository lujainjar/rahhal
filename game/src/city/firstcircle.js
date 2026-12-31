// The First Circle (Jabal Amman), where Rainbow Street begins. The streets are the map's own; here the ring road gets one clean round shape,
// and the island, the stone balls, crossings, signs, lamps and trees stand where photos show them. Own design in the details, no real names.
// Used by the page and by the workers: nothing from three.js up here, the shapes are in circleShapes().
export const C1 = { x: -425.3, z: -76.1, in: 8.6, out: 17.2, far: 34 };
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const nearCircle = (x, z, r = C1.far) => Math.abs(x - C1.x) < r && Math.abs(z - C1.z) < r && Math.hypot(x - C1.x, z - C1.z) < r;
// q: what geo.street found (d, p, cob). One round island, one round ring, all arms joined to it with soft corners and no splinters
export function circleStreet(x, z, q) {
  const r = Math.hypot(x - C1.x, z - C1.z); if (r > C1.far) return q;
  const a = r - C1.out, b = q.d, k = 3 + 4 * sm(4, 9, Math.hypot(x + 443.8, z + 69.4)), /* less at the bus stop, which stands on the corner */ h = Math.max(0, k - Math.abs(a - b)) / k; let d = Math.min(a, b) - (h * h * k) / 4;
  // the map has a short link just outside the ring in the east: no loose corner of pavement between the two
  if (r > 12.5 && r < 25.5 && Math.abs(Math.atan2(z - C1.z, x - C1.x)) < 0.52) d = Math.min(d, -1.5);
  const w = 3.8 - 9 * sm(25, C1.far, r); // the island itself is street here: its stone disc lies on top (circle3d.js)
  q.p = Math.min(q.p, d - w, d); q.d = d; q.paint = 0;
  q.cob *= sm(26, 26.5, (x - C1.x) * 0.913 + (z - C1.z) * 0.408); // the cobbles of Rainbow Street begin at its mouth, in one straight line
  return q;
}
// The middle of the circle: the streets round it pull the map's ground into ripples there. An even, gently bent surface through the heights of the ring instead.
export function circleGround(geo, x, z, y) {
  let q = geo.circ; if (!q) {
    if (!geo.roadsAt(C1.x + 13, C1.z).length) return y; // the streets are not loaded yet
    const tw = geo.tw, th = geo.th, sw = geo.sw, raw = geo.raw, N = 32, R = 12.6, h = [...Array(N)].map((_, k) => { const X = C1.x + Math.cos(k * 6.28319 / N) * R, Z = C1.z + Math.sin(k * 6.28319 / N) * R; return geo.land(X, Z, geo.roadsAt(X, Z)); }), f = (g) => h.reduce((s, v, k) => s + v * g(k * 6.28319 / N), 0) / N;
    q = geo.circ = [f(() => 1), 2 * f(Math.cos) / R, 2 * f(Math.sin) / R, 2 * f((a) => Math.cos(2 * a)) / R / R, 2 * f((a) => Math.sin(2 * a)) / R / R];
    Object.assign(geo, { tw, th, sw, raw });
  }
  const X = x - C1.x, Z = z - C1.z, s = q[0] + q[1] * X + q[2] * Z + q[3] * (X * X - Z * Z) + q[4] * 2 * X * Z;
  return s + (y - s) * sm(9.6, 12.5, Math.hypot(X, Z));
}
// the arms, from the middle outwards: angle (0 = east, towards +z), half width, where the crossing lies
export const ARMS = [
  { name: 'Zahran', a: 3.43, r: 23 }, { name: 'Thaqafi', a: 4.46, r: 24 }, { name: '9 Shaban', a: 5.86, r: 30 }, { name: 'Rainbow', a: 0.42, r: 31 }, { name: 'Farabi', a: 1.75, r: 24 },
];
// trees and lamps: [kind, angle, radius, size]
export const CIRCLE_THINGS = [
  ...[2.35, 2.95, 3.95, 4.18, 4.85, 5.35, 1.1, 0.12, -0.12, 2.12].map((a) => ['lamp', a, 0.9, 1]),
  ...[[3.86, 3.2, 1.35], [3.94, 6.2, 1.5], [3.78, 6.0, 1.2], [2.55, 5.2, 1.3], [2.72, 7.4, 1.45], [4.72, 4.2, 1.1]].map(([a, d, s]) => ['cypress', a, d, s]),
  ...[[0.2, 8.2, 0.95], [0.04, 8.6, 1.05], [-0.13, 8.4, 0.9], [2.45, 3.0, 0.8], [2.85, 3.4, 0.9], [0.9, 4.2, 0.95], [1.15, 5.6, 0.85], [5.15, 3.6, 0.8]].map(([a, d, s]) => ['tree', a, d, s]),
];
// the point d metres outside the street edge, along the ray with angle a
export function edgeAt(geo, a, d, from = 13) {
  for (let r = from; r < 40; r += 0.25) { const x = C1.x + Math.cos(a) * r, z = C1.z + Math.sin(a) * r; if (geo.street(x, z).d > d) return [x, z, r]; }
  return null;
}

// the white stone balls: round the island, and on the edge of the pavements
export function ballsAt(geo) {
  const out = [], busy = (a, r) => ARMS.some((m) => Math.abs(Math.atan2(Math.sin(a - m.a), Math.cos(a - m.a))) * r < 7.5);
  for (let k = 0; k < 22; k++) { const a = (k / 22) * 6.2832; out.push([C1.x + Math.cos(a) * 7.55, C1.z + Math.sin(a) * 7.55, 1]); }
  for (let a = 0, last = null; a < 6.2832; a += 0.01) { const e = edgeAt(geo, a, 0.55); if (!e || e[2] > 27 || busy(a, e[2])) continue; if (last && Math.hypot(e[0] - last[0], e[1] - last[1]) < 1.9) continue; last = e; out.push([e[0], e[1], 0]); }
  return out;
}
