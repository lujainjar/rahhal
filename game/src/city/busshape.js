// The city bus and the things at its stops, all drawn in code. The front looks along +z, the doors are on the right (-x), as in Jordan.
// Shapes and colours follow photos of the real buses (Wikimedia Commons); there are no logos on them.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const AXLE = 5.9, WHEEL = 0.48;
const rgb = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const paint = (g, hex) => {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), c = rgb(hex);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q;
};
const box = (w, h, d, x, y, z, c, ry = 0, rx = 0) => paint(new T.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z), c),
  rod = (r, h, x, y, z, c, rx = 0, rz = 0, n = 6) => paint(new T.CylinderGeometry(r, r, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), c);

// L: length, one: colour of the sides. simple: the version for far away
export function busShape({ L = 12, one = '#8e1029', simple = false }) {
  const H = L / 2, W = 1.275, front = H - 2.7, axles = [front, front - (L > 10 ? AXLE : 4.4)], arch = 0.6;
  const doors = L > 10 ? [[H - 1.75, H - 0.55], [front - 3.75, front - 2.45], [axles[1] - 2.35, axles[1] - 1.1]] : [[H - 1.75, H - 0.55], [front - 2.9, front - 1.6]];
  // the outline seen from above, from the middle of the back round the left side to the front and back down the right side
  const R = 0.32, out = [], cuts = new Set();
  const side = [-H + R]; for (const d of doors) side.push(...d); for (const a of axles) for (const k of simple ? [-1, 0, 1] : [-1, -0.85, -0.55, 0, 0.55, 0.85, 1]) side.push(a + arch * k);
  for (let z = -H + 1.4, k = 0; z < H - 0.6; z += 1.42, k++) { side.push(z - 0.05, z + 0.05); cuts.add(k); }
  side.push(H - 0.5); const zs = [...new Set(side.map((z) => +z.toFixed(2)))].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.03);
  const N = simple ? 2 : 5, bow = (x) => H - 0.2 * (x / W) ** 2; // the front is a little round
  for (const x of [0, 0.5, W - R]) out.push([x, -H]);
  for (let i = 1; i < N; i++) { const a = (i / N) * 1.5708; out.push([W - R + Math.sin(a) * R, -H + R - Math.cos(a) * R]); }
  for (const z of zs) out.push([W, z]);
  for (let i = 1; i < N; i++) { const a = (i / N) * 1.5708; out.push([W - 0.42 + Math.cos(a) * 0.42, H - 0.5 + Math.sin(a) * (bow(W - 0.42) - H + 0.5)]); }
  for (const x of [W - 0.42, 0.5, 0]) out.push([x, bow(x)]);
  for (let i = out.length - 2; i > 0; i--) out.push([-out[i][0], out[i][1]]);
  // heights: [y, how far the wall leans in]
  const ring = [[0.3, 0.05], [0.42, 0.005], [0.78, 0], [1.16, 0], [1.24, 0.004], [2.3, 0.035], [2.38, 0.04], [2.74, 0.06], [2.9, 0.12], [2.97, 0.24]],
    BLACK = rgb('#0e1012'), RED = rgb(one), WHITE = rgb('#eceeee'), IN = rgb('#8f969c'), GL = rgb('#0c1216');
  const S = { body: { p: [], n: [], c: [] }, glass: { p: [], n: [], c: [] } }, n = out.length;
  const nor = out.map((_, i) => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const at = (i, k) => { const [x, z] = out[i], [y, d] = ring[k]; let h = y; if (Math.abs(Math.abs(x) - W) < 0.02 && k < 4) for (const a of axles) { const q = Math.abs(z - a); if (q < arch) h = Math.max(h, WHEEL + Math.sqrt(arch * arch - q * q)); } const f = z > H - 0.6 && k > 3 ? (y - 1.2) * 0.13 * Math.min(1, (z - H + 0.6) / 0.3) : 0; return [x - nor[i][0] * d, h, z - nor[i][1] * d - f]; };
  const quad = (o, a, b, c, d, na, nb, col, flip) => { for (const [v, m] of !flip ? [[a, na], [c, nb], [b, nb], [a, na], [d, na], [c, nb]] : [[a, na], [b, nb], [c, nb], [a, na], [c, nb], [d, na]]) { o.p.push(...v); const s = flip ? -1 : 1; o.n.push(m[0] * s, 0.04, m[1] * s); o.c.push(...col); } };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, zm = (out[i][1] + out[j][1]) / 2, xm = (out[i][0] + out[j][0]) / 2, flat = Math.abs(xm) > W - 0.05, isFront = zm > H - 0.52, back = zm < -H + 0.33,
      door = xm < -W + 0.05 && doors.some(([a, b]) => zm > a && zm < b), post = flat && !door && Math.abs(out[i][1] - out[j][1]) < 0.12;
    for (let k = 0; k + 1 < ring.length; k++) {
      let col = k < 4 ? RED : k < 7 ? BLACK : WHITE, glass = false;
      if (k < 1) col = rgb('#17181b');
      if (k === 4) glass = !post && !(back && Math.abs(xm) > 0.97);
      if (isFront && k === 5 && Math.abs(xm) < W - 0.1) glass = true;
      if (back && k === 3) col = RED;
      if (door && k < 6) { if (simple) { glass = true; } else continue; }
      const A = at(i, k), B = at(j, k), C = at(j, k + 1), D = at(i, k + 1);
      if (glass && !simple) { quad(S.glass, A, B, C, D, nor[i], nor[j], [1, 1, 1]); continue; }
      quad(S.body, A, B, C, D, nor[i], nor[j], glass ? GL : col);
      if (!simple) { const q = (v, m) => [v[0] - m[0] * 0.045, v[1], v[2] - m[1] * 0.045]; quad(S.body, q(A, nor[i]), q(B, nor[j]), q(C, nor[j]), q(D, nor[i]), nor[i], nor[j], k > 3 && k < 8 ? BLACK : IN, true); }
    }
  }
  const geo = (o) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); return g; };
  const cap = (k, y, col, up) => { const s = new T.Shape(out.map((_, i) => { const q = at(i, k); return new T.Vector2(q[0], up ? -q[2] : q[2]); })); return paint(new T.ShapeGeometry(s).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(0, y, 0), col); };
  const P = [geo(S.body), cap(9, 2.97, '#eceeee', true), cap(0, 0.3, '#101113', false)];
  // on the roof: the cooler and two hatches
  P.push(box(1.7, 0.2, 2.3, 0, 3.06, H * 0.42, '#dfe2e3'), box(0.8, 0.07, 0.8, 0, 3.0, -H * 0.15, '#c9cdcf'), box(0.8, 0.07, 0.8, 0, 3.0, -H * 0.62, '#c9cdcf'));
  // lamps, number plates, bumper line
  for (const s of [-1, 1]) P.push(box(0.34, 0.17, 0.12, s * 0.9, 0.74, H - 0.17, '#fff6dc', s * 0.32), box(0.12, 0.12, 0.1, s * 1.12, 0.74, H - 0.3, '#ff9b2e', s * 0.7), box(0.16, 0.42, 0.05, s * 1.06, 0.95, -H + 0.02, '#c01016'), box(0.16, 0.14, 0.05, s * 1.06, 1.24, -H + 0.02, '#ff9b2e'));
  P.push(box(0.52, 0.12, 0.03, 0, 0.52, H + 0.01, '#f1f1ea'), box(0.52, 0.12, 0.03, 0, 0.62, -H - 0.02, '#f1f1ea'));
  if (simple) return { body: mergeGeometries(P.map((g) => (g.index ? g.toNonIndexed() : g))), axles, doors, H };
  // mirrors and wipers
  for (const s of [-1, 1]) P.push(rod(0.025, 0.5, s * 1.36, 2.62, H - 0.12, '#101113', 0, 1.1 * s), box(0.2, 0.46, 0.12, s * 1.56, 2.3, H - 0.02, '#141517'), rod(0.012, 0.95, s * 0.42, 1.42, H + 0.0, '#0a0a0b', 0, 1.25));
  // inside: floor, seats, yellow poles, driver's place
  P.push(box(2.4, 0.04, L - 0.7, 0, 0.36, 0, '#4e545b'), box(2.3, 0.03, L - 1.2, 0, 2.84, -0.1, '#d6dade'), box(0.12, 0.03, L - 2, 0.62, 2.82, -0.1, '#ffffff'), box(0.12, 0.03, L - 2, -0.62, 2.82, -0.1, '#ffffff'));
  const seat = (x, z, y = 0.36, back = -1) => { P.push(box(0.44, 0.07, 0.42, x, y + 0.44, z, '#6d757e'), box(0.44, 0.62, 0.06, x, y + 0.78, z + back * 0.2, '#7b838c', 0, back * 0.1), box(0.1, 0.42, 0.3, x, y + 0.22, z, '#33373c'), rod(0.016, 0.44, x, y + 1.12, z + back * 0.23, '#4d545b', 0, 1.5708)); };
  for (const s of [-1, 1]) for (let z = -H + 0.95, k = 0; z < front - 1.1; z += 0.8, k++) { if (s < 0 && doors.some(([a, b]) => z > a - 0.45 && z < b + 0.45)) continue; const hi = axles.some((a) => Math.abs(z - a) < 0.85) || z < axles[1] - 0.2; if (hi) P.push(box(1.0, 0.24, 0.8, s * 0.74, 0.48, z, '#3f454b')); for (const x of [0.99, 0.52]) seat(s * x, z, hi ? 0.6 : 0.36); if (k % 2) P.push(rod(0.018, 2.4, s * 0.28, 1.62, z - 0.2, '#f2b91c')); }
  for (const d of doors) for (const z of d) P.push(rod(0.018, 2.4, -0.86, 1.62, z, '#f2b91c'));
  for (const s of [-1, 1]) P.push(rod(0.016, L - 2.4, s * 0.42, 2.32, -0.2, '#f2b91c', 1.5708));
  seat(0.62, H - 1.45, 0.5); P.push(box(2.1, 0.5, 0.42, 0, 0.98, H - 0.42, '#1d2023'), rod(0.23, 0.03, 0.62, 1.28, H - 0.78, '#0c0d0e', 0.9, 0, 14), box(0.05, 1.3, 1.1, 0.14, 1.0, H - 1.55, '#2c3034'), box(0.18, 0.5, 0.12, -0.35, 1.15, H - 1.75, '#d8a21c'));
  // one leaf of a door, its hinge side at z = 0, half a door wide
  const leaf = (w) => { const g = mergeGeometries([box(0.05, 1.98, 0.05, 0, 1.33, 0.03, '#0d0e10'), box(0.05, 1.98, 0.05, 0, 1.33, w - 0.03, '#0d0e10'), box(0.05, 0.1, w, 0, 0.37, w / 2, '#0d0e10'), box(0.05, 0.08, w, 0, 2.28, w / 2, '#0d0e10'), rod(0.014, 1.1, 0.06, 1.3, w - 0.12, '#f2b91c')].map((q) => q)); return g; };
  const w = (doors[0][1] - doors[0][0]) / 2;
  return { body: mergeGeometries(P), glass: geo(S.glass), leaf: leaf(w), pane: paint(new T.BoxGeometry(0.02, 1.86, w - 0.08).translate(0, 1.33, w / 2), '#ffffff'), axles, doors, H };
}
export function wheel(low) {
  const n = low ? 12 : 22, g = [paint(new T.CylinderGeometry(WHEEL, WHEEL, 0.28, n).rotateZ(Math.PI / 2), '#141416'), paint(new T.CylinderGeometry(0.29, 0.29, 0.29, n).rotateZ(Math.PI / 2), '#a9adb0'), paint(new T.CylinderGeometry(0.12, 0.14, 0.33, 10).rotateZ(Math.PI / 2), '#6b7073')];
  if (!low) for (let k = 0; k < 8; k++) { const a = k * 0.785; g.push(paint(new T.BoxGeometry(0.3, 0.06, 0.06).translate(0, Math.cos(a) * 0.21, Math.sin(a) * 0.21), '#3b3e41')); }
  return mergeGeometries(g);
}
// street furniture. x: towards the road is +1 * -x here, so that the open side looks at the bus
export function furniture() {
  const DK = '#2f3437', WD = '#a9793f';
  // the shelter: back wall of glass, wooden bench, light roof. Its open side looks to +x (the road)
  const shelter = mergeGeometries([box(1.5, 0.09, 3.9, 0.1, 2.52, 0, '#e4e6e4'), box(1.56, 0.05, 3.96, 0.1, 2.46, 0, DK), ...[-1.85, 0, 1.85].map((z) => box(0.07, 2.45, 0.07, -0.6, 1.23, z, DK)), box(0.06, 0.07, 3.75, -0.6, 0.35, 0, DK), box(0.06, 0.07, 3.75, -0.6, 2.1, 0, DK),
    box(0.42, 0.06, 2.3, -0.3, 0.48, -0.35, WD), ...[-1.3, 0.6].map((z) => box(0.34, 0.45, 0.06, -0.3, 0.23, z, DK)), box(0.05, 1.7, 0.05, 0.62, 0.0, 0, DK)].slice(0, -1)),
    pane = paint(new T.BoxGeometry(0.02, 1.66, 3.6).translate(-0.6, 1.23, 0), '#ffffff');
  const pole = mergeGeometries([rod(0.04, 2.9, 0, 1.45, 0, '#8b8f91', 0, 0, 8), rod(0.14, 0.05, 0, 0.03, 0, '#5a5e60', 0, 0, 10)]);
  // station parts, one metre long: the floor, the yellow line at the edge, the railing at the back
  const slab = paint(new T.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), '#cfc6b2'), line = paint(new T.BoxGeometry(0.22, 0.012, 1), '#e8a81e'),
    rail = mergeGeometries([box(0.04, 0.05, 1, 0, 1.08, 0, '#7d8386'), box(0.03, 0.04, 1, 0, 0.12, 0, '#7d8386'), ...[-0.375, -0.25, -0.125, 0, 0.125, 0.25, 0.375, 0.5].map((z) => box(0.02, 0.95, 0.012, 0, 0.6, z, '#8d9396'))]),
    mast = mergeGeometries([box(0.16, 5.6, 0.16, 0, 2.8, 0, '#6d7173', 0, 0), box(1.9, 0.1, 0.12, 0.8, 5.2, 0, '#6d7173')]);
  return { shelter, pane, pole, slab, line, rail, mast };
}
