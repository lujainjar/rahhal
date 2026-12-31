// The planned ground along the story way: one paving, and lawns with a smooth kerb. Pieces too small or too thin for a lawn are paved.
//   const P = planGround({ geo, X, Z, S, areas })   null: this square is not near the way
//   P.lawn(x, z)   metres inside a lawn, below 0 in paving, never more than 4
//   P.w(x, z)      1 near the way, 0 far from it, soft in between
import { byWay, onWay } from './storyway.js';
import { CLASS } from './streets.js';

const G = 2, R = 5, SIG = 3.2; // squares of 2 m; how wide it is made smooth
const K = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-(((i - R) * G) ** 2) / (2 * SIG * SIG))), SUM = K.reduce((a, b) => a + b);
export function planGround({ geo, X, Z, S, areas }) {
  const N = S / G, M = N + 1 + 2 * R, a = new Float32Array(M * M), b = new Float32Array(M * M), out = {};
  for (const p of areas) if (p.x0 === undefined) { p.x0 = p.z0 = 1e9; p.x1 = p.z1 = -1e9; for (let k = 0; k < p.p.length; k += 2) { p.x0 = Math.min(p.x0, p.p[k]); p.x1 = Math.max(p.x1, p.p[k]); p.z0 = Math.min(p.z0, p.p[k + 1]); p.z1 = Math.max(p.z1, p.p[k + 1]); } }
  const part = (d) => Math.max(0, Math.min(1, d / 2 + 0.5));
  const green = new Float32Array((N + 1) * (N + 1)); // green: in a park of the map
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = X + (i - R) * G, z = Z + (j - R) * G, n = geo.roadsAt(x, z), q = geo.street(x, z, n, out); if (q.p < -1) continue;
    let park = 0, hard = false; // each is a share of the small square, so slanting edges stay straight
    for (const p of areas) if (x > p.x0 - 1 && x < p.x1 + 1 && z > p.z0 - 1 && z < p.z1 + 1) { const k = CLASS[p.c]; if (k === 'park') { if (park < 1) park = Math.max(park, part(geo.edge(p.p, x, z))); } else if (k !== 'wild' && geo.edge(p.p, x, z) > 0) { hard = true; break; } }
    if (hard) continue;
    const I = i - R, J = j - R, here = I >= 0 && J >= 0 && I <= N && J <= N;
    if (here) green[J * (N + 1) + I] = park;
    const h = geo.inside(x, z) ? 0 : geo.wallDist(x, z, 6);
    a[j * M + i] = part(q.p) * Math.max(park * part(h - 3.6), part(-geo.paved(x, z, n, q.p, 0)) * (h < 5 ? 0 : 1), part(h - 4.8) * part(q.p - 4)); // round every house a paved yard, and between the yards a garden
  }
  for (let j = 0; j < M; j++) for (let i = R; i < M - R; i++) { let s = 0; for (let k = -R; k <= R; k++) s += a[j * M + i + k] * K[k + R]; b[j * M + i] = s / SUM; }
  const f = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { let s = 0; for (let k = -R; k <= R; k++) s += b[(j + R + k) * M + i + R] * K[k + R]; f[j * (N + 1) + i] = Math.max(-4, Math.min(4, (s / SUM - 0.56) * SIG * 2.5)); }
  { // in real metres: divided by how steep it is, so the kerb has one width everywhere
    const o = f.slice(), W = N + 1, at = (i, j) => o[Math.max(0, Math.min(N, j)) * W + Math.max(0, Math.min(N, i))];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const v = at(i, j); if (Math.abs(v) < 3.9) f[j * W + i] = Math.max(-4, Math.min(4, v / Math.max(0.3, Math.min(1, Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * G))))); }
  }
  // room for the two long bus stations: x, z, direction, half length, half depth
  const FREE = [[-1022.6, 265.3, 0.947, 22, 4.5], [-456.3, 510.3, 1.856, 22, 4.5]], free = (x, z, l, H = 0, D = 0) => { for (const [a, b, t, h, d] of FREE) { const u = x - a, v = z - b, s = Math.sin(t), c = Math.cos(t); l = Math.min(l, Math.max(Math.abs(u * s + v * c) - h - H, Math.abs(u * c - v * s) - d - D)); } return Math.max(-4, l); };
  const net = (f) => (x, z) => { const u = Math.max(0, Math.min(N - 1e-6, (x - X) / G)), v = Math.max(0, Math.min(N - 1e-6, (z - Z) / G)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = j * (N + 1) + i; return (f[q] * (1 - s) + f[q + 1] * s) * (1 - t) + (f[q + N + 1] * (1 - s) + f[q + N + 2] * s) * t; }, lawn_ = net(f), green_ = net(green),
    // dry: how brown the grass is (0 to 1). Gardens near a street and parks are green, the open hills of Amman are dry
    dry = (x, z, p) => { const u = Math.max(0, Math.min(1, (p - 7) / 14)); return u ? u * (1 - green_(x, z)) * (1 - byWay(x, z)) * onWay(x, z) : 0; };
  const lawn = (x, z) => (Math.hypot(x + 425.3, z + 76.1) < 66 ? -4 : free(x, z, lawn_(x, z))), // (the First Circle has its own ground)
    station = (x, z) => free(x, z, 4) < 0, round = (x, z) => free(x, z, 40, 24, 7); // round: metres to the strip in which a station stands
  return { lawn, dry, station, round, w: onWay };
}
