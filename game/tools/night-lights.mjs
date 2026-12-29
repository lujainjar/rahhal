// The city's lights seen from high above, drawn from our own streets and houses: public/earth/lights.webp
// red: streets, green: houses. node tools/night-lights.mjs /tmp/lights.ppm && convert /tmp/lights.ppm -quality 70 public/earth/lights.webp
import fs from 'node:fs';
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo } = await import('../src/city/geo.js');
const geo = await new Geo('public/').open(), W = 1664, H = 1536, X0 = -14000, Z0 = -12000, M = 26000 / W, R = new Float32Array(W * H), G = new Float32Array(W * H);
const put = (a, x, z, v) => { const i = (x - X0) / M - 0.5, j = (z - Z0) / M - 0.5, a0 = Math.floor(i), b0 = Math.floor(j); for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = a0 + p, n = b0 + q; if (m >= 0 && n >= 0 && m < W && n < H) a[n * W + m] += v * (p ? i - a0 : 1 - i + a0) * (q ? j - b0 : 1 - j + b0); } };
const seen = new Set(), did = new Set(); let nr = 0, nb = 0;
for (let i = -7; i <= 5; i++) for (let j = -6; j <= 5; j++) {
  await geo.need(i * 2000 + 1, j * 2000 + 1, i * 2000 + 1999, j * 2000 + 1999);
  for (let x = i * 2000; x < i * 2000 + 2000; x += 12) for (let z = j * 2000; z < j * 2000 + 2000; z += 12) {
    for (const b of geo.buildingsAt(x, z)) if (!did.has(b)) { did.add(b); nb++; put(G, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0.25 + Math.min(1.2, (b.floors ?? 2) * 0.12)); }
    for (const q of geo.roadsAt(x, z)) { const s = q.s; if (!q.r.drive || seen.has(s)) continue; seen.add(s); nr++;
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az), n = Math.max(1, Math.ceil(L / 7)), v = (/trunk|motorway|primary/.test(q.r.c) ? 1 : /secondary/.test(q.r.c) ? 0.75 : /tertiary/.test(q.r.c) ? 0.45 : 0.2) * (L / n) / M;
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; put(R, s.ax + (s.bx - s.ax) * t, s.az + (s.bz - s.az) * t, v); } }
  }
}
const o = Buffer.alloc(W * H * 3); for (let k = 0; k < W * H; k++) { o[k * 3] = Math.min(255, R[k] * 235); o[k * 3 + 1] = Math.min(255, G[k] * 200); }
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), o])); console.log(nr, 'street pieces', nb, 'houses');
