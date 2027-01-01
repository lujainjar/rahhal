// The Siq: the real line of the gorge (OpenStreetMap), walls made from noise. Numbers only, no pictures: gorge.js can be walked through without a browser.
// Two lines of points are the feet of the two walls. Everything between them is the floor. All in local metres of Petra (plan.js).
import { noise } from './plan.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
// the front of the Treasury: its middle, the way it looks (towards the Siq), and along it
export const TREASURY = { x: -3.07, z: 0, nx: 0.9346, nz: -0.3558, half: 14.8, deep: 4.6, high: 43 };
const T = TREASURY; export const front = (a, b) => [T.x + T.nz * a + T.nx * b, T.z - T.nx * a + T.nz * b]; // a: along the front, to the right when you look at it. b: out of it
export const BACK = 11; // metres of ground behind the walls that belong to the gorge and not to the land

function along(P, step) { // a line with the same distance between its points
  const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const n = Math.max(2, Math.round(d.at(-1) / step)), out = []; for (let i = 0, k = 0; i <= n; i++) { const s = (d.at(-1) * i) / n; while (k < d.length - 2 && d[k + 1] < s) k++; const t = (s - d[k]) / (d[k + 1] - d[k] || 1); out.push(P[k].map((v, a) => v + (P[k + 1][a] - v) * t)); } return out;
}
const soft = (P, n) => { for (let q = 0; q < n; q++) P = P.map((p, i) => (i && i < P.length - 1 ? p.map((v, a) => (P[i - 1][a] + 2 * v + P[i + 1][a]) / 4) : p)); return P; };

export class Gorge {
  constructor(siq, land, step = 1, own = null) { // own: { wide(s, side), rise }: another gorge, without the place of the Treasury
    this.land = land; this.own = own; const P = siq, n = P.length, S = (this.S = [0]); for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.line = P; this.length = S.at(-1); let e = 0, m = 1e9; P.forEach(([x, z], i) => { const d = Math.hypot(x - 36.4, z + 18.2); if (d < m) { m = d; e = i; } }); this.exit = own ? 1e6 : S[e];
    const y0 = land.bare(...P[0]), y1 = own ? y0 + own.rise : land.bare(...P.at(-1)); const e0 = this.exit - 8, e1 = this.exit + 66, run = (s) => (own ? s / this.length : (s < e0 ? s : s < e1 ? e0 : s - (e1 - e0)) / (this.length - (e1 - e0))); // the place before the Treasury is level
    this.y = (s) => mix(y0, y1, clamp(run(s), 0, 1)) + noise(s / 23, 4) * 0.16 * smooth(0, 20, s) * (smooth(e0, e0 - 15, s) + smooth(e1, e1 + 15, s));
    this.plaza = this.y(this.exit + 26);
    // half the width: 1.7 to 4 m in the Siq, wide in front of the Treasury and wider and wider after it
    const wide = (s, side) => { const q = own ? own.wide(s, side) : s < this.exit ? 2.65 + 0.95 * noise(s / 31, 1 + side) + 0.75 * noise(s / 83, 9) + 5 * (1 - smooth(0, 45, s)) + 2.4 * smooth(0.55, 0.9, noise(s / 47, 33)) : 7 + 9 * smooth(60, 230, s - this.exit) + 2.2 * noise(s / 17, 5 + side); return Math.max(1.6, q); };
    const dir = P.map((_, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }); this.dir = dir;
    const off = (i, d) => [P[i][0] + dir[i][1] * d, P[i][1] - dir[i][0] * d, S[i]], L = [], R = [];
    for (let i = 0; i < n; i++) { const s = S[i], k = s - this.exit; if (k < -2) { L.push(off(i, wide(s, 0))); R.push(off(i, -wide(s, 1))); } else if (k > 62) { L.push(off(i, wide(s, 0))); R.push(off(i, -wide(s, 1))); } }
    // the open place before the Treasury, by hand: out of the Siq, round to its front, along it, and on to the north
    const cut = (A, l) => { const i = A.findIndex((p) => p[2] > this.exit); A.splice(i, 0, ...l.map((p, j) => [...p, this.exit + (62 * (j + 1)) / (l.length + 1)])); };
    if (!own) { cut(L, [front(-15, 31), front(-20, 22), front(-20.5, 11), front(-18, 3.5), front(-15.4, 0), front(15.4, 0), front(18.5, 1.6), front(26, 4)]);
    cut(R, [front(8.2, 37.5), front(13, 31), front(19, 26.5), front(28, 22), front(38, 21)]); }
    this.walls = [L, R].map((W, side) => { W = along(soft(along(W, 1), 2), step); return W.map((p, i) => { const a = W[Math.max(0, i - 1)], b = W[Math.min(W.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, q = side ? 1 : -1; return { x: p[0], z: p[1], s: p[2], nx: tz * q, nz: -tx * q, tx, tz }; }); }); // n looks into the gorge
    this.bins = new Map(); this.walls.forEach((W, side) => W.forEach((p, i) => { const k = this.key(p.x, p.z); if (!this.bins.has(k)) this.bins.set(k, []); this.bins.get(k).push([p, i, side]); }));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const W of this.walls) for (const p of W) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } this.box = [x0 - 16, z0 - 16, x1 + 16, z1 + 16];
    const a = P[0], b = P.at(-1); this.ends = [[a[0], a[1], dir[0][0], dir[0][1]], [b[0], b[1], -dir.at(-1)[0], -dir.at(-1)[1]]];
  }
  key(x, z) { return Math.floor(x / 12) * 4096 + Math.floor(z / 12); }
  // the nearest wall: d metres in front of it (negative: inside the rock). null: not in the gorge
  near(x, z) {
    const B = this.box; if (x < B[0] || z < B[1] || x > B[2] || z > B[3]) return null; for (const [a, b, u, v] of this.ends) { const k = (x - a) * u + (z - b) * v; if (k < 0 && Math.hypot(x - a, z - b) < 60) return null; }
    const i = Math.floor(x / 12), j = Math.floor(z / 12); let m = 1e9, o = null; for (let q = 1; q < 3 && !o; q++) for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) for (const c of this.bins.get((i + a) * 4096 + j + b) ?? []) { const d = (c[0].x - x) ** 2 + (c[0].z - z) ** 2; if (d < m) { m = d; o = c; } }
    if (!o) return null; const p = o[0], d = (x - p.x) * p.nx + (z - p.z) * p.nz, t = Math.sqrt(m); return { d: d < 0 ? -t : t, p, i: o[1], side: o[2] };
  }
  floor(p) { return this.y(p.s); }
  // how high a wall is at a point of its foot
  top(p) { const h = this.land.height(p.x - p.nx * BACK, p.z - p.nz * BACK, 3), y = this.y(p.s), e = Math.min(smooth(0, 26, p.s), smooth(0, 34, this.length - p.s)); const H = Math.max(h - y, mix(2.5, 34, e)); return y + (this.own ? 0.15 + H * smooth(0.5, 10, p.s) : H); }
  // the shape of the wall: metres back from its foot (negative: it hangs over), h metres up, of H
  lean(p, side, h, H) {
    const s = p.s, k = h / H, calm = smooth(3, 9, h), far = 1 - smooth(0, 60, s - this.exit) * 0.45, q = s + h * 0.35;
    let o = -0.5 * smooth(0, 0.8, 0.8 - h) * 0 + 0.35 * Math.sin(clamp(h / 3.2, 0, 1) * Math.PI); // a little worn at the height of the old floods
    const way = noise(q / 19, h / 15 + 2) * 2.1 + noise(q / 44, h / 30) * 2.2; // the water went from side to side: one wall goes back where the other comes out
    o += calm * ((side ? -way : way) * 0.85 * far + 1.5 * smooth(5, 16, h) * (1 - smooth(18, 34, h)) + noise(q / 6.5 + side * 50, h / 3.4) * 0.5 + noise(q / 60 + side * 9, h / 1.9) * 0.28);
    const pit = smooth(0.42, 0.8, noise(q / 3.1 + side * 31, h / 4.6)) * smooth(0.05, 0.5, noise(s / 38 + side * 5, h / 26)); o += pit * 1.5 * smooth(4, 8, h); // hollows
    o += Math.pow(k, 3) * 5.5; for (const f of this.calm ?? []) if (f.side === side && Math.abs(f.s - s) < f.w / 2 + 3 && h > f.up - 4 && h < f.up + f.h + 4) { const q = Math.min(smooth(f.w / 2 + 3, f.w / 2 + 0.4, Math.abs(f.s - s)), smooth(f.up - 4, f.up - 0.5, h + (f.up < 1 ? 4 : 0)), smooth(f.up + f.h + 4, f.up + f.h, h)); o += (0.75 - o) * q; } // rock made flat for a tomb front
    return Math.max(o, s < this.exit ? -0.95 : -2);
  }
  // heights for feet: the floor, or the top of the rock
  foot(x, z) { const o = this.near(x, z); if (!o || o.d < -BACK) return null; return o.d >= 0 ? this.ground(x, z, o) : this.top(o.p); }
  ground(x, z, o) { const e = smooth(0.9, 0, o.d) * 0.22; return this.y(o.p.s) + e + noise(x / 2.3, z / 2.3) * 0.035; }
  push(x, z, r) { for (let k = 0; k < 3; k++) { const o = this.near(x, z); if (!o || o.d < -BACK || o.d >= r) break; const m = r - o.d; x += o.p.nx * m; z += o.p.nz * m; } return [x, z]; }
}
