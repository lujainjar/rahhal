// Petra, Wadi Rum and the Dead Sea: where they stand in our world, and how high the ground is. No pictures in here.
// Both are made at their real size from real heights (tools/build-south.py). They stand outside the map of Amman:
//   petra  the zero point is the front of the Treasury    rum  the zero point is the village of Rum    sea  the zero point is the edge of the water on the beach; heights are lifted by 900 m (tools/build-sea.py)
// stop: where the bus stands: x, z, the way the counter looks, and how far the ground is level there. fog: where the haze begins and ends
// Local metres: x to the east, z to the south. In the world: x + P.x, z + P.z. Heights are metres above the sea.
export const PLACES = {
  petra: { x: -7000, z: 17000, fog: [500, 7500], stop: [1540, -190, 2.6, 15] },
  rum: { x: 19600, z: 0, fog: [1400, 15000], stop: [0, 260, 0.4, 15] },
  sea: { x: -24000, z: 2000, fog: [1100, 13000], stop: [92, 34, -1.57, 16] },
  aqaba: { x: -24000, z: 34000, fog: [1500, 12000], stop: [150, 30, -1.57, 17] },
  jerash: { x: 24000, z: 30000, fog: [900, 6500], stop: [104, 326, 3.14, 17] },
  ajloun: { x: 46000, z: 16000, fog: [900, 7000], stop: [232, 150, 2.4, 17] },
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

// the small shapes of Aqaba, Jerash and Ajloun. r: how much is rock, quiet: 0 where the ground was made level
const KIND = {
  aqaba(L, x, z, h, r, quiet, fine) { const up = h - L.D.sea; if (up < -0.3) { const reef = smooth(-690, -610, z) * (1 - smooth(-330, -260, z)) * smooth(-9, -5, up); return reef && fine < 7 ? h + reef * quiet * (Math.max(0, noise(x / 9, z / 9)) * 1.5 + Math.max(0, noise(x / 3.7, z / 3.7)) * 0.7 - 0.25) : h + quiet * noise(x / 20, z / 20) * 0.18; }
    if (r > 0.01) { const c = 1 - Math.abs(noise(x / 60, z / 48)), d = 1 - Math.abs(noise(x / 22 + 5, z / 20)); h -= r * (c ** 5 * 17 + (fine < 13 ? d ** 4 * 6 : 2) - 7); L.deep = r * Math.min(1, c ** 5 * 0.75 + d ** 4 * 0.3); } return h + quiet * (1 - r) * smooth(0.6, 3, up) * (noise(x / 24, z / 24) * 0.22 + (fine < 7 ? noise(x / 6, z / 6) * 0.05 : 0)); },
  jerash(L, x, z, h, r, quiet, fine) { if (r > 0.01 && fine < 7) { const t = (h + noise(x / 40, z / 40) * 3) / 2.2, q = t - Math.floor(t); h += r * 1.2 * (smooth(0.3, 0.7, q) - q); } return h + quiet * (noise(x / 34, z / 34) * 0.55 + (fine < 7 ? noise(x / 9, z / 9) * 0.16 : 0)); },
  ajloun(L, x, z, h, r, quiet, fine) { if (r > 0.01 && fine < 7) { const t = (h + noise(x / 30, z / 30) * 4) / 2.8, q = t - Math.floor(t); h += r * 1.6 * (smooth(0.25, 0.75, q) - q); } return h + quiet * (noise(x / 40, z / 40) * 0.9 + (fine < 7 ? noise(x / 11, z / 11) * 0.28 : 0)); },
};
export class Land {
  constructor(name, D, H) { this.name = name; this.D = D; this.H = H; this.at = PLACES[name]; this.gx = this.gz = 0; this.flat = []; this.cuts = []; this.trails = []; this.bowls = []; this.bins = new Map(); }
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
    if (KIND[this.name]) return this.works(x, z, KIND[this.name](this, x, z, h, r, quiet, fine, s), fine);
    if (this.D.sea !== undefined) { const end = smooth(4250, 8200, Math.abs(z)); if (end > 0) h += (this.D.sea - 60 - h) * end; // to the south and the north the sea goes on. The Dead Sea: gullies washed out of soft layers, and a shore in lobes
      const up = h - this.D.sea, near = smooth(-7, -2.5, up) * (1 - smooth(1.6, 4, up)), c = 1 - Math.abs(noise(x / 44, z / 30)), d = 1 - Math.abs(noise(x / 19 + 5, z / 14)); if (r > 0.01) { h -= r * (c * c * c * c * 8 + (fine < 13 ? d * d * d * 3 : 1.2) - 4); this.deep = r * Math.min(1, c * c * c * c * 0.7 + d * d * d * 0.25); if (fine < 7) { const t = (h + noise(x / 50, z / 50) * 4) / 4.2, q = t - Math.floor(t); h += r * 2.4 * (smooth(0.25, 0.75, q) - q); } }
      h += quiet * (near * (noise(x / 23, z / 19) * 0.46 + noise(x / 7.5, z / 7.5) * 0.13) + (1 - near) * (1 - r) * (up > 0 ? noise(x / 26, z / 26) * 0.5 + (fine < 7 ? noise(x / 7, z / 7) * 0.12 : 0) : 0)); return this.works(x, z, h, fine);
    }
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
    return this.works(x, z, h, fine);
  }
  // what people did to the ground: paths, cliffs cut flat for a front, and the bowl of the theatre
  works(x, z, h, fine) {
    const t = this.trailAt(x, z); if (t) h += (t.y - h) * t.k;
    for (const c of this.cuts) { const u = x - c.x, v = z - c.z; if (u * u + v * v > c.far) continue; const a = Math.abs(u * c.nz - v * c.nx), b = u * c.nx + v * c.nz; if (a > c.half + c.side || b > c.apron + 16 || b < -c.deep) continue;
      if (b > -c.back - fine) { const k = (1 - smooth(c.half, c.half + c.side, a)) * (1 - smooth(c.apron, c.apron + 16, b)); const y = c.y - Math.max(0, b - (c.level ?? 12)) * (c.fall ?? 0); h += (y - h) * (t && b > 3 ? k * (1 - t.k) : k); }
      else { const k = (1 - smooth(c.half + 3, c.half + c.side, a)) * (1 - smooth(c.deep * 0.5, c.deep, -b)); const up = smooth(0, 15, -c.back - b); h = Math.max(h, h + (c.y + (c.high + 3 - b * 0.3) * up - h) * k); } }
    for (const c of this.bowls) { const u = x - c.x, v = z - c.z, r = Math.hypot(u, v); if (r > c.r1 + 40) continue; const b = u * c.nx + v * c.nz, a = Math.abs(u * c.nz - v * c.nx); if (b < 2) { if (r < c.r1 + 2.5 + fine) h = c.y - 0.7 * smooth(c.r0 - 1.2, c.r0 + 0.6, r) + Math.max(0, r - c.r0 - 1) * c.rise; else h = Math.max(h, h + (c.y + (c.r1 - c.r0) * c.rise + (c.lip ?? 13) + (r - c.r1) * 0.3 - h) * smooth(c.r1 + 1, c.r1 + 8, r) * smooth(0, -14, b) * (1 - smooth(c.r1 + 12, c.r1 + 40, r))); } else if (b < 34) h += (c.y - h) * (1 - smooth(30, 46, a)) * (1 - smooth(16, 34, b)); }
    return h;
  }
  // a path: points [x, z], flat across, not steeper than `steep`. wide: half the width
  trail(name, P, { wide = 2, soft = 4, steep = 0.5, ends = [], real = false } = {}) {
    let L = [P[0]]; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, d] = P[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 2)); for (let k = 1; k <= n; k++) L.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]); }
    for (let q = 0; q < 6; q++) L = L.map((p, i) => (i && i < L.length - 1 ? [(L[i - 1][0] + 2 * p[0] + L[i + 1][0]) / 4, (L[i - 1][1] + 2 * p[1] + L[i + 1][1]) / 4] : p));
    let Y = L.map(([x, z]) => (real ? this.height(x, z, 7) : this.bare(x, z))); const pin = real ? L.map(([x, z], i) => (this.flat.some((c) => Math.hypot(x - c.x, z - c.z) < c.r) ? Y[i] : null)) : []; if (ends[0] !== undefined) Y[0] = ends[0]; if (ends[1] !== undefined) Y[Y.length - 1] = ends[1];
    for (let q = 0; q < 30; q++) Y = Y.map((y, i) => (i && i < Y.length - 1 ? (Y[i - 1] + 2 * y + Y[i + 1]) / 4 : y)).map((y, i) => pin[i] ?? y); const d = (i) => Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) * steep;
    for (let q = 0; q < 3; q++) { for (let i = 1; i < Y.length; i++) Y[i] = clamp(Y[i], Y[i - 1] - d(i), Y[i - 1] + d(i)); if (ends[1] !== undefined) Y[Y.length - 1] = ends[1]; for (let i = Y.length - 2; i >= 0; i--) Y[i] = clamp(Y[i], Y[i + 1] - d(i + 1), Y[i + 1] + d(i + 1)); if (ends[0] !== undefined) Y[0] = ends[0]; }
    const t = { name, P: L.map(([x, z], i) => [x, z, Y[i]]), wide, soft }; this.trails.push(t); t.P.forEach((p) => { const r = Math.ceil((wide + soft) / 16), i = Math.floor(p[0] / 16), j = Math.floor(p[1] / 16); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const k = (i + a) * 8192 + j + b; if (!this.bins.has(k)) this.bins.set(k, new Set()); this.bins.get(k).add([p, t]); } }); return t;
  }
  trailAt(x, z) { const l = this.bins.get(Math.floor(x / 16) * 8192 + Math.floor(z / 16)); if (!l) return null; let m = 1e9, o = null, w = 0, y = 0; for (const [p, t] of l) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) { m = d; o = t; } if (d < 7) { const q = 1 / (0.3 + d * d); w += q; y += q * p[2]; } } if (!o || m > o.wide + o.soft) return null; return { y: w ? y / w : 0, k: w ? 1 - smooth(o.wide, o.wide + o.soft, m) : 0, t: o, d: m }; }
  // a front cut into a cliff: its place, the way it looks, half the width and the height. apron: level ground before it
  cut(c) { const o = { side: 26, deep: 60, apron: 16, back: 3.6, ...c }; o.far = (o.half + o.side + Math.max(o.deep, o.apron + 16)) ** 2; this.cuts.push(o); return o; }
  // exactly what is drawn under your feet: the same small triangles as the picture
  foot(x, z) {
    const q = this.cell ?? 1.5, i = Math.floor(x / q), j = Math.floor(z / q), u = x / q - i, v = z / q - j, a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1);
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  node(i, j) { const k = (i + 40000) * 100000 + j + 40000, m = (this.memo ??= new Map()); let h = m.get(k); if (h === undefined) { if (m.size > 60000) m.clear(); const q = this.cell ?? 1.5; m.set(k, (h = this.height(i * q, j * q))); } return h; }
  steep(x, z) { const e = 1.2, a = (this.foot(x + e, z) - this.foot(x - e, z)) / (2 * e), b = (this.foot(x, z + e) - this.foot(x, z - e)) / (2 * e); return [a, b]; }
}
