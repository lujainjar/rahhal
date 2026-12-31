// The King Abdullah I Mosque and the Abu Darwish Mosque: how high they stand and what nobody can walk through. Shapes: tools/landmarks/mosques.py
import M from './mosque-numbers.js';
import { outOf } from './citadel.js';

export { M };
for (const k in M) { M[k].s = Math.sin(M[k].yaw); M[k].c = Math.cos(M[k].yaw); }
export const mosqueHeight = {
  kamosque: (geo) => (M.kamosque.y ??= Math.max(...[[-22, 0], [22, 0], [0, -22], [0, 22]].map(([a, b]) => geo.ground(M.kamosque.x + a, M.kamosque.z + b))) + 0.5),
  darwish: (geo) => (M.darwish.y ??= Math.max(...[[937, 931], [961, 924], [945, 957], [969, 950]].map((p) => geo.ground(...p))) + 0.25),
};
export function mosqueBlocks() {
  const out = [], poly = (o, h, pts) => { const p = pts.flatMap(([s, l]) => outOf(o, s, l)); p.h = h; out.push(p); },
    box = (o, h, s, l, w, d) => poly(o, h, [[s - w / 2, l - d / 2], [s + w / 2, l - d / 2], [s + w / 2, l + d / 2], [s - w / 2, l + d / 2]]),
    wall = (o, h, a, b, w0, w1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; poly(o, h, [[a[0] + nx * w0, a[1] + nz * w0], [b[0] + nx * w0, b[1] + nz * w0], [b[0] + nx * w1, b[1] + nz * w1], [a[0] + nx * w1, a[1] + nz * w1]]); },
    ring = (o, h, s, l, r) => poly(o, h, [...Array(8)].map((_, k) => [s + Math.sin((k + 0.5) * 0.7854) * r, l + Math.cos((k + 0.5) * 0.7854) * r]));
  const k = M.kamosque, d = M.darwish, Y = k.yard, [gs, gl, gw] = k.gate;
  ring(k, 11, 0, 0, 27); for (const [s, l] of k.towers) box(k, 34, s, l, 4.8, 4.8);
  for (let i = 0; i < Y.length - 1; i++) {
    const a = Y[i], b = Y[i + 1]; if (i !== 1) { wall(k, 5, a, b, -0.35, 0.35); continue; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((gs - a[0]) * (b[0] - a[0]) + (gl - a[1]) * (b[1] - a[1])) / L, at = (q) => [a[0] + ((b[0] - a[0]) * q) / L, a[1] + ((b[1] - a[1]) * q) / L];
    wall(k, 5, a, at(t - gw - 1.5), -0.35, 0.35); wall(k, 5, at(t + gw + 1.5), b, -0.35, 0.35);
  }
  for (const e of [-1, 1]) for (const z of [-2.2, 2]) box(k, 6, gs + e * (gw + 0.75), gl + z, 1.6, 1.6);
  for (const [s, l] of [Y[1], Y[2], [gs + 13, gl + 3]]) ring(k, 6, s, l, 3.7);
  // Abu Darwish: the house, its minaret and the wall of the terrace with its steps in the middle
  box(d, d.h, 0, 0, d.w + 0.4, d.d + 0.4); box(d, 20, d.tower[0], d.tower[1], 4, 4);
  const X = d.w / 2 + 1.5, z1 = d.d / 2 + d.fence; for (const e of [-1, 1]) { box(d, 2.2, (e * (X + d.gate)) / 2, z1, X - d.gate, 0.5); box(d, 2.2, e * X, d.d / 2 + (d.fence - 1.5) / 2, 0.5, d.fence + 1.5); }
  return out;
}
// the terrace of Abu Darwish is level
export function darwishFoot(x, z, geo) {
  const o = M.darwish, a = x - o.x, b = z - o.z, s = a * o.c - b * o.s, l = a * o.s + b * o.c;
  return Math.abs(s) < o.w / 2 + 1.5 && l > o.d / 2 && l < o.d / 2 + o.fence ? mosqueHeight.darwish(geo) + 0.02 : null;
}
// where nothing wild grows: on that terrace and round the minaret, and in the yard of the King Abdullah I Mosque
export function mosqueTidy(x, z) {
  for (const o of [M.darwish, M.kamosque]) {
    const a = x - o.x, b = z - o.z; if (a * a + b * b > 4900) continue;
    const s = a * o.c - b * o.s, l = a * o.s + b * o.c;
    if (o === M.darwish ? (Math.abs(s) < o.w / 2 + 2.5 && Math.abs(l) < o.d / 2 + o.fence + 1) || Math.hypot(s - o.tower[0], l - o.tower[1]) < 4 : Math.hypot(s, l) < 28 || (l > 0 && l < 54 && s > -42 && s < 33)) return true;
  }
  return false;
}
