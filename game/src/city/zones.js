// Which part of Amman a house stands in, and how houses look there. The look of a house comes from one number (its seed, openings.js):
// here we try a few numbers and keep the first one that suits the area. So an area gets its own style and nothing more has to be drawn.
import { seedOf, pick } from './openings.js';
const OLD_TOWN = [[0, 60, 950], [900, -300, 900], [-150, -900, 650], [1100, 300, 700], [966, 993, 650], [2150, 73, 450]]; // Jabal Amman, Downtown, Weibdeh, Ashrafiyeh, Jabal al-Taj
const VILLAS = [[-3291, 129, 1100], [-3924, 970, 900], [-4700, 500, 800], [-10753, -3963, 1700], [-9486, -1756, 700], [-5350, -1930, 700], [-6777, -1740, 700], [-7807, -4441, 1000], [-7321, -3696, 700], [-4134, -2645, 700]]; // Abdoun, Deir Ghbar, Dabouq, Al-Kursi, Um Uthaina, Al-Rawabi, Khalda, Um al-Summaq, Rabyeh
const PLAIN = [[1046, 2177, 900], [-229, -1987, 500], [-108, 1425, 450], [8739, -6364, 1300]]; // the camps and Al-Nadhif
const inside = (l, x, z) => l.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2]);
export const zoneAt = (x, z) => (inside(OLD_TOWN, x, z) ? 'old' : inside(VILLAS, x, z) ? 'villa' : inside(PLAIN, x, z) || x > 1700 ? 'plain' : '');
// 0 to 1: the numbers a house can have for quarry (30), kind of stone (1), window width (2), arches (3), second colour (4), columns (5), roof edge (13), floor line (14)
const WANT = {
  old: (p) => [p(30) > 0.34 && p(30) < 0.88, p(1) < 0.4, p(2) > 0.36, p(3) >= 0.25 && p(3) < 0.86, p(13) > 0.3],
  villa: (p) => [p(30) < 0.34, p(1) > 0.56, p(2) > 0.55, p(3) < 0.2 || p(3) > 0.9, p(4) >= 0.5, p(13) > 0.3],
  plain: (p) => [p(30) < 0.34 || p(30) > 0.88, p(1) > 0.3 && p(1) < 0.56, p(2) < 0.5, p(3) < 0.86, p(4) >= 0.5, p(13) < 0.3 && p(14) < 0.45],
};
// H: the house's own dice
export function zoned(b, H, area) {
  const zone = zoneAt(b.cx, b.cz), first = seedOf(H(1));
  if (!zone || b.style > 2) return { zone: b.style > 2 ? '' : zone, seed: first, style: b.style };
  const style = zone === 'old' ? (area < 900 && H(70) < 0.75 ? 2 : b.style) : b.style;
  if (H(71) < 0.2) return { zone, seed: first, style }; // some houses are different everywhere
  let best = first, most = -1;
  for (let k = 0; k < 14; k++) {
    const s = k ? seedOf(H(100 + k)) : first, w = WANT[zone]((n) => pick(s, 0, n)), got = w.reduce((a, v, i) => a + (v ? (i ? 1 : 2) : 0), 0);
    if (got > most) { most = got; best = s; if (got === w.length + 1) break; }
  }
  return { zone, seed: best, style };
}
// a roof of tiles over a house with four corners: [corners, ridge, how high] or null
export function hipOf(p, over) {
  const q = []; const n = p.length / 2;
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, c = (i + 1) % n, ux = p[i * 2] - p[a * 2], uz = p[i * 2 + 1] - p[a * 2 + 1], vx = p[c * 2] - p[i * 2], vz = p[c * 2 + 1] - p[i * 2 + 1], s = (ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1); if (Math.abs(s) > 0.2) q.push([p[i * 2], p[i * 2 + 1], s]); }
  if (q.length !== 4 || q.some((c) => c[2] * q[0][2] < 0 || Math.abs(c[2]) < 0.93)) return null; // only houses that are nearly a rectangle
  const len = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]); if (len(0, 1) < len(1, 2)) q.push(q.shift());
  const L = len(0, 1), W = (len(1, 2) + len(3, 0)) / 2; if (W < 6 || W > 18) return null;
  const tx = (q[1][0] - q[0][0]) / L, tz = (q[1][1] - q[0][1]) / L, wx = (q[3][0] - q[0][0]) / len(3, 0), wz = (q[3][1] - q[0][1]) / len(3, 0);
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => [q[i][0] + tx * a * over + wx * b * over, q[i][1] + tz * a * over + wz * b * over]);
  const mid = (a, b, k) => [(C[a][0] + C[b][0]) / 2 + tx * k, (C[a][1] + C[b][1]) / 2 + tz * k], h = W / 2 + over;
  return { C, ridge: [mid(0, 3, h), mid(1, 2, -h)], h };
}
