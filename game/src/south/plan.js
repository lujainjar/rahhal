// Petra and Wadi Rum: where they stand in our world, and how high the ground is. No pictures in here.
// Both are made at their real size from real heights (tools/build-south.py). They stand outside the map of Amman:
//   petra  the zero point is the front of the Treasury    rum  the zero point is the village of Rum
// stop: where the bus stands: x, z, the way the counter looks, and how far the ground is level there. fog: where the haze begins and ends
// Local metres: x to the east, z to the south. In the world: x + P.x, z + P.z. Heights are metres above the sea.
export const PLACES = {
  petra: { x: -7000, z: 17000, fog: [500, 7500], stop: [1540, -190, 2.6, 15] },
  rum: { x: 19600, z: 0, fog: [1400, 15000], stop: [0, 260, 0.4, 15] },
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
// soft noise, -1 to 1
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
  return (p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b) * 2 - 1;
}
// heights packed by tools/build-south.py: the change of the change, low bytes first, then high bytes
export function unpack(buf, D) {
  const { nx, nz, base } = D, n = nx * nz, b = new Uint8Array(buf), out = new Float32Array(n), v = new Int32Array(n);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0, d = 0; i < nx; i++, k++) {
    let q = b[k] | (b[k + n] << 8); if (q > 32767) q -= 65536;
    d = q + (j ? v[k - nx] - (i ? v[k - nx - 1] : 0) : 0); v[k] = d + (i ? v[k - 1] : 0); out[k] = base + v[k] / 20;
  }
  return out;
}

export class Land {
  constructor(name, D, H) { this.name = name; this.D = D; this.H = H; this.at = PLACES[name]; this.gx = this.gz = 0; this.flat = []; }
  inside(x, z, m = 0) { const { x0, z0, step, nx, nz } = this.D; return x > x0 + m && z > z0 + m && x < x0 + (nx - 1) * step - m && z < z0 + (nz - 1) * step - m; }
  // the measured height, rounded. gx, gz: how steep it is there
  bare(x, z) {
    const { x0, z0, step, nx, nz } = this.D, H = this.H, u = (x - x0) / step, v = (z - z0) / step, i = clamp(Math.round(u), 1, nx - 2), j = clamp(Math.round(v), 1, nz - 2), a = clamp(u - i, -0.5, 0.5), b = clamp(v - j, -0.5, 0.5);
    const a0 = 0.5 * (0.5 - a) * (0.5 - a), a1 = 0.75 - a * a, a2 = 0.5 * (0.5 + a) * (0.5 + a), b0 = 0.5 * (0.5 - b) * (0.5 - b), b1 = 0.75 - b * b, b2 = 0.5 * (0.5 + b) * (0.5 + b), k = (j - 1) * nx + i - 1, l = k + nx, m = l + nx;
    const r0 = H[k] * a0 + H[k + 1] * a1 + H[k + 2] * a2, r1 = H[l] * a0 + H[l + 1] * a1 + H[l + 2] * a2, r2 = H[m] * a0 + H[m + 1] * a1 + H[m + 2] * a2;
    const d0 = a - 0.5, d1 = -2 * a, d2 = a + 0.5, s = (q) => H[q] * d0 + H[q + 1] * d1 + H[q + 2] * d2;
    this.gx = (s(k) * b0 + s(l) * b1 + s(m) * b2) / step; this.gz = (r0 * (b - 0.5) + r1 * -2 * b + r2 * (b + 0.5)) / step;
    return r0 * b0 + r1 * b1 + r2 * b2;
  }
  // with what 30 m data cannot see: ledges, cracks and domes in the rock, low waves in the sand. fine: metres between the points that ask
  height(x, z, fine = 1) {
    this.deep = 0; let h = this.bare(x, z); const s = Math.hypot(this.gx, this.gz), rum = this.name === 'rum'; let r = smooth(0.34, 0.72, s), quiet = 1;
    for (const f of this.flat) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.soft) { const k = 1 - smooth(f.r, f.r + f.soft, d); h += (f.y - h) * k; quiet = Math.min(quiet, 1 - k); } } r *= quiet;
    if (r > 0.01) {
      if (rum) { // upright cracks between round pillars, and thin level ledges
        const w = noise(x / 90, z / 90) * 16, c = 1 - Math.abs(noise((x + w) / 52, (z - w) / 52)), c2 = c * c, d = fine < 13 ? 1 - Math.abs(noise((x - w) / 21 + 9, (z + w) / 21)) : 0.5, d3 = d * d * d, e = fine < 7 ? 1 - Math.abs(noise((x - w) / 9 + 7, (z + w) / 9)) : 0.5;
        h -= r * (c2 * c2 * c2 * 26 + d3 * d * 9 + e * e * e * 2.4 - 8); this.deep = r * Math.min(1, c2 * c2 * c2 * 0.8 + d3 * d * 0.45);
        if (fine < 7) for (const [p, k] of [[13, 0.8], [4.6, 0.75]]) { const t = (h + noise(x / 60, z / 60) * 5) / p, q = t - Math.floor(t); h += r * k * p * (smooth(0.3, 0.72, q) - q) * smooth(7, 3, fine * (p > 9 ? 0.5 : 1)); }
      } else { // round weathered backs with deep creases
        const w = noise(x / 70, z / 70) * 12, a = Math.abs(noise((x + w) / 26, (z + w * 0.6) / 26)), b = fine < 7 ? Math.abs(noise((x - w) / 10 + 3, z / 10)) : 0.4;
        h += r * (Math.sqrt(a) * 9 + Math.sqrt(b) * 2.6 - 7); if (fine < 5) { const t = (h + noise(x / 40, z / 40) * 4) / 5.5, q = t - Math.floor(t); h += r * 2.6 * (smooth(0.25, 0.8, q) - q); }
      }
    }
    const g = (1 - r) * quiet; if (g > 0.01) h += g * (rum ? noise(x / 47, z / 38) * 0.75 + (fine < 7 ? noise(x / 13, z / 9) * 0.16 : 0) : noise(x / 30, z / 30) * 0.4 + (fine < 5 ? noise(x / 7, z / 7) * 0.13 : 0));
    return h;
  }
  // exactly what is drawn under your feet: the same small triangles as the picture
  foot(x, z) {
    const q = this.cell ?? 1.5, i = Math.floor(x / q), j = Math.floor(z / q), u = x / q - i, v = z / q - j, a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1);
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  node(i, j) { const k = (i + 40000) * 100000 + j + 40000, m = (this.memo ??= new Map()); let h = m.get(k); if (h === undefined) { if (m.size > 60000) m.clear(); const q = this.cell ?? 1.5; m.set(k, (h = this.height(i * q, j * q))); } return h; }
  steep(x, z) { const e = 1.2, a = (this.foot(x + e, z) - this.foot(x - e, z)) / (2 * e), b = (this.foot(x, z + e) - this.foot(x, z - e)) / (2 * e); return [a, b]; }
}
