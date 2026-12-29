// Cars in plain shapes: an ordinary saloon, a small hatchback and a minibus. No real make is copied.
// carParts() gives a list of [material, shape, place, colour]; the front of the car looks along +z.
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const lerp = (a, b, t) => a + (b - a) * t,
  curve = (pts, z) => {
    for (let i = 1; i < pts.length; i++)
      if (z <= pts[i][0]) {
        const [a, b] = [pts[i - 1], pts[i]];
        return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0] || 1));
      }
    return pts.at(-1)[1];
  };
const KIND = {
  saloon: {
    L: 2.22,
    W: 0.87,
    belt: [
      [-2.22, 0.86],
      [-2.1, 0.95],
      [-1.5, 0.99],
      [0.9, 0.97],
      [1.9, 0.82],
      [2.12, 0.72],
      [2.22, 0.6],
    ],
    roof: [
      [-1.62, 0],
      [-1.02, 0.36],
      [-0.5, 0.45],
      [0.05, 0.46],
      [0.3, 0.43],
      [1.05, 0],
    ],
    wheels: [-1.33, 1.36],
    post: [-0.28, -1.02],
  },
  hatch: {
    L: 1.98,
    W: 0.84,
    belt: [
      [-1.98, 0.9],
      [-1.88, 0.98],
      [0.8, 0.96],
      [1.62, 0.84],
      [1.88, 0.72],
      [1.98, 0.6],
    ],
    roof: [
      [-1.9, 0],
      [-1.55, 0.42],
      [-1, 0.5],
      [-0.1, 0.52],
      [0.2, 0.48],
      [1.0, 0],
    ],
    wheels: [-1.2, 1.24],
    post: [-0.3, -1.2],
  },
  van: {
    L: 2.35,
    W: 0.88,
    belt: [
      [-2.35, 1.02],
      [-2.28, 1.08],
      [1.4, 1.08],
      [2.0, 0.98],
      [2.28, 0.8],
      [2.35, 0.62],
    ],
    roof: [
      [-2.3, 0],
      [-2.18, 0.78],
      [-1.8, 0.86],
      [1.0, 0.86],
      [1.3, 0.78],
      [1.98, 0],
    ],
    wheels: [-1.45, 1.5],
    post: [0.35, -0.7, -1.6],
  },
};
const memo = {};
function shell(kind) {
  if (memo[kind]) return memo[kind];
  const K = KIND[kind],
    zs = new Set();
  for (let i = 0; i <= 44; i++) zs.add(+lerp(-K.L, K.L, i / 44).toFixed(3));
  for (const p of [...K.belt, ...K.roof]) zs.add(p[0]);
  for (const p of K.post) {
    zs.add(p - 0.045);
    zs.add(p + 0.045);
  }
  const Z = [...zs].sort((a, b) => a - b),
    r0 = K.roof[0][0],
    r1 = K.roof.at(-1)[0];
  const sec = (z) => {
    const e = Math.abs(z) / K.L,
      w = K.W * (1 - 0.05 * e ** 3 - (0.12 * Math.max(0, e - 0.9)) / 0.1),
      b = curve(K.belt, z),
      h = z > r0 && z < r1 ? curve(K.roof, z) : 0,
      lift = 0.2 + (0.1 * Math.max(0, e - 0.85)) / 0.15,
      k = Math.min(1, h / 0.3);
    return [
      [w * 0.93, lift],
      [w * 0.985, lift + 0.1],
      [w, 0.46],
      [w * 1.004, 0.56],
      [w * 0.985, lerp(0.56, b, 0.6)],
      [w * 0.965, b - 0.035],
      [w * 0.925, b],
      [lerp(w * 0.84, w * 0.79, k), b + h * 0.55 + 0.006],
      [lerp(w * 0.72, w * 0.72, k), b + Math.max(h - 0.05, h * 0.8) + 0.012],
      [w * 0.6, b + h + 0.018],
      [w * 0.3, b + h + 0.034],
      [0, b + h + 0.04],
    ];
  };
  const out = { low: [], paint: [], glass: [] },
    tri = (l, ...v) => v.forEach((p) => out[l].push(...p));
  for (let i = 0; i < Z.length - 1; i++) {
    const z0 = Z[i],
      z1 = Z[i + 1],
      A = sec(z0),
      B = sec(z1),
      mid = (z0 + z1) / 2,
      h = mid > r0 && mid < r1 ? curve(K.roof, mid) : 0,
      top = Math.max(...K.roof.map((p) => p[1])),
      slope = h > 0.02 && Math.abs(curve(K.roof, z1 - 0.0001) - curve(K.roof, z0 + 0.0001)) / (z1 - z0) > 0.3,
      post = K.post.some((p) => Math.abs(mid - p) < 0.05);
    for (let j = 0; j < A.length - 1; j++)
      for (const s of [1, -1]) {
        const a = [A[j][0] * s, A[j][1], z0],
          b = [B[j][0] * s, B[j][1], z1],
          c = [B[j + 1][0] * s, B[j + 1][1], z1],
          d = [A[j + 1][0] * s, A[j + 1][1], z0];
        let l = j < 3 ? 'low' : 'paint';
        if (h > 0.1 && (j === 6 || j === 7) && !post) l = 'glass';
        if (slope && j >= 8 && h > 0.03) l = 'glass';
        s > 0 ? (tri(l, a, c, b), tri(l, a, d, c)) : (tri(l, a, b, c), tri(l, a, c, d));
      }
  }
  for (const [z, f] of [
    [Z[0], -1],
    [Z.at(-1), 1],
  ]) {
    const S = sec(z);
    for (let j = 0; j < S.length - 1; j++)
      for (const s of [1, -1]) {
        const a = [S[j][0] * s, S[j][1], z],
          b = [S[j + 1][0] * s, S[j + 1][1], z],
          o = [0, S[j][1], z],
          o2 = [0, S[j + 1][1], z],
          l = j < 3 ? 'low' : 'paint';
        f * s > 0 ? (tri(l, a, b, o2), tri(l, a, o2, o)) : (tri(l, a, o2, b), tri(l, a, o, o2));
      }
  }
  // smooth the whole body together, then split it, so that no seams show
  const geo = {};
  for (const l in out) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(out[l], 3));
    geo[l] = toCreasedNormals(g, 0.62);
  }
  return (memo[kind] = { geo, K, sec });
}
export function carParts(kind, colour, taxi) {
  const { geo, K, sec } = shell(kind),
    I = new T.Matrix4(),
    P = [],
    C = (h) => new T.Color(h),
    M = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z),
    B = (x, y, z) => (memo['b' + [x, y, z]] ??= new T.BoxGeometry(x, y, z).toNonIndexed()),
    Y = (a, b, h, n = 22) => (memo['y' + [a, b, h, n]] ??= new T.CylinderGeometry(a, b, h, n).toNonIndexed());
  const body = C(colour),
    dark = C('#101112'),
    low = taxi ? C('#1f7a3d') : body;
  P.push(
    ['car', geo.paint, I, body],
    ['car', geo.low, I, low],
    ['carglass', geo.glass, I, C('#ffffff')],
    ['iron', B(K.W * 1.7, 0.16, K.L * 1.86), M(0, 0.27, 0), dark],
  );
  for (const z of K.wheels)
    for (const s of [-1, 1]) {
      const x = s * sec(z)[2][0],
        q = Math.PI / 2;
      P.push(
        ['rubber', Y(0.37, 0.37, 0.03), M(x + s * 0.004, 0.36, z, 0, 0, q), dark],
        ['rubber', Y(0.312, 0.312, 0.2), M(x - s * 0.075, 0.312, z, 0, 0, q), C('#1a1a1b')],
        ['chrome', Y(0.2, 0.2, 0.205), M(x - s * 0.075, 0.312, z, 0, 0, q), C('#a9adb0')],
        ['rubber', Y(0.05, 0.05, 0.215, 10), M(x - s * 0.075, 0.312, z, 0, 0, q), C('#55585a')],
      );
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        P.push([
          'rubber',
          Y(0.042, 0.042, 0.212, 8),
          M(x - s * 0.075, 0.312 + Math.cos(a) * 0.128, z + Math.sin(a) * 0.128, 0, 0, q),
          dark,
        ]);
      }
    }
  const f = K.L,
    wF = sec(f - 0.1)[4][0],
    yF = curve(K.belt, f - 0.1);
  for (const s of [-1, 1]) {
    P.push(
      ['lampwhite', B(0.34, 0.13, 0.2), M(s * (wF - 0.2), yF - 0.1, f - 0.1, -0.25, s * 0.32), C('#f3f6f8')],
      ['lampred', B(0.28, 0.17, 0.12), M(s * (wF - 0.15), curve(K.belt, -f + 0.08) - 0.1, -f + 0.05, 0, -s * 0.25), C('#a3121a')],
      ['car', B(0.17, 0.11, 0.1), M(s * (K.W + 0.08), curve(K.belt, 0.72) + 0.05, 0.78), body],
    );
  }
  P.push(
    ['iron', B(0.72, 0.12, 0.06), M(0, yF - 0.14, f - 0.012), dark],
    ['iron', B(1.2, 0.1, 0.05), M(0, 0.36, f - 0.005), dark],
    ['iron', B(1.25, 0.1, 0.05), M(0, 0.36, -f + 0.005), dark],
    ['plastic', B(0.5, 0.11, 0.03), M(0, 0.48, f + 0.02), C('#f4f4f0')],
    ['plastic', B(0.5, 0.11, 0.03), M(0, kind === 'van' ? 0.62 : 0.66, -f - 0.012), C('#f4f4f0')],
  );
  const doors = kind === 'van' ? [1.05, 0.35, -0.7] : [0.86, K.post[0], K.post[1] - 0.08];
  for (const z of doors)
    for (const s of [-1, 1]) {
      P.push(['iron', B(0.012, 0.46, 0.012), M(s * (sec(z)[4][0] + 0.002), 0.7, z), dark]);
    }
  for (const z of doors.slice(1))
    for (const s of [-1, 1])
      P.push(['chrome', B(0.02, 0.025, 0.15), M(s * (sec(z)[4][0] + 0.012), 0.83, z + 0.14), taxi ? body : C('#b8bbbd')]);
  if (taxi)
    P.push(
      ['lampwhite', B(0.52, 0.17, 0.16), M(0, 1.52, -0.2), C('#ffe15a')],
      ['iron', B(0.56, 0.03, 0.2), M(0, 1.43, -0.2), dark],
    );
  return P;
}
