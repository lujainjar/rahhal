// How every house in the city meets the ground and the streets.
// node tools/check-ground.mjs <src/city> <public> [every n-th house]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [src, pub, STEP = 1] = process.argv.slice(2);
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo } = await import(pathToFileURL(path.resolve(src, 'geo.js'))), geo = await new Geo(path.resolve(pub) + '/').open(), m = geo.meta;
const T = {}, ex = {}, hit = (k, b, v) => { T[k] = (T[k] ?? 0) + 1; const l = (ex[k] ??= []); l.push([v, Math.round((b.x0 + b.x1) / 2), Math.round((b.z0 + b.z1) / 2)]); if (l.length > 400) { l.sort((a, b) => b[0] - a[0]); l.length = 200; } };
let n = 0, bays = 0, shops = 0; const drops = [];
for (let i = m.x0; i <= m.x1; i++) for (let j = m.z0; j <= m.z1; j++) {
  const X = i * m.region, Z = j * m.region; await geo.need(X + 1, Z + 1, X + m.region - 1, Z + m.region - 1);
  const seen = new Set();
  for (const l of geo.bh.values()) for (const b of l) {
    if (seen.has(b) || b.id === undefined) continue; seen.add(b);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; if (cx < X || cx >= X + m.region || cz < Z || cz >= Z + m.region || b.style === 7) continue;
    if ((n++ % STEP) !== 0) continue;
    const f = geo.floorOf ? geo.floorOf(b) : null, p = b.p; let lo = 1e9, hi = -1e9, road = 0, door = 0;
    for (let a = 0; a < p.length; a += 2) { const q = (a + 2) % p.length, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]), k = Math.max(1, Math.round(L / 4)); for (let s = 0; s < k; s++) { const t = s / k, x = p[a] + (p[q] - p[a]) * t, z = p[a + 1] + (p[q + 1] - p[a + 1]) * t, near = geo.roadsAt(x, z), g = geo.ground(x, z, near); lo = Math.min(lo, g); hi = Math.max(hi, g); for (const e of near) if (e.r.drive && !e.r.bridge) road = Math.max(road, -e.e); } }
    if (b.shop) for (let a = 0; a < p.length; a += 2) { // the way from a shop front to the pavement: is it paved all along?
      const q = (a + 2) % p.length, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]); if (L < 2.6) continue;
      const nx = (p[q + 1] - p[a + 1]) / L, nz = -(p[q] - p[a]) / L, mx = (p[a] + p[q]) / 2, mz = (p[a + 1] + p[q + 1]) / 2;
      let front = 50; for (const e of geo.roadsAt(mx, mz)) if (e.r.drive && !e.r.bridge) front = Math.min(front, e.e);
      if (front >= 9) continue;
      for (let d = 0.5; d < 9; d += 1) { const x = mx + nx * d, z = mz + nz * d, near = geo.roadsAt(x, z), s = geo.street(x, z, near); if (s.p < 0 || geo.inside(x, z)) break; shops++; if (geo.paved(x, z, near, s.p) < 0) { hit('bare ground in front of a shop', b, d); break; } }
    }
    drops.push(hi - lo); if (road > 0.05) hit('cut by a street', b, road);
    if (f) { // the new rule: windows are left out where the hill is. Is the real ground ever above a window that stays?
      if (f.top - hi < 2) hit('roof under or almost under the ground', b, hi - f.top);
      if (hi - f.y > 0.9) hit('cut into the hill, no windows there (fine)', b, hi - f.y);
      for (let a = 0; a < p.length; a += 2) { const q = (a + 2) % p.length, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]); if (L < 1.7) continue;
        const nb = Math.max(1, Math.floor(L / 3.3 + 0.5)), at = (u) => geo.ground(p[a] + (p[q] - p[a]) * u / L, p[a + 1] + (p[q + 1] - p[a + 1]) * u / L) - f.y, w = L / nb;
        for (let k = 0; k < nb; ) { const m = Math.min(nb - k, 3), ua = k * w, ub = (k + m) * w, ga = at(ua), gb = at(ub), up = Math.max(...Array.from({ length: 12 }, (_, s) => at(ua + (ub - ua) * s / 12) - ga - (gb - ga) * s / 12));
          for (let c = k; c < k + m; c++) { const G = (u) => ga + up + (gb - ga) * (u - ua) / (ub - ua), gh = Math.max(G(c * w + 0.05), G((c + 1) * w - 0.05)), sill = Math.ceil((gh + 0.14 - 0.85) / 3.4) * 3.4 + 0.85; let t = -99; for (const s of [0.25, 0.5, 0.75]) t = Math.max(t, at((c + s) * w)); bays++; if (t > sill + 0.1) hit('window in the ground', b, t - sill); }
          k += m; } } }
    else { // the old rule: floor at the wall nearest to the street, at most 3 m under the highest ground
      let best = 50, y = 0; for (let a = 0; a < p.length; a += 2) { const q = (a + 2) % p.length, x = (p[a] + p[q]) / 2, z = (p[a + 1] + p[q + 1]) / 2, near = geo.roadsAt(x, z); for (const e of near) if (e.r.drive && e.e < best) { best = e.e; y = geo.ground(x, z, near); } }
      if (best >= 50) y = (lo + hi) / 2; if (hi - y > 3) y = hi - 3; y += 0.16;
      if (hi - y > 0.9) hit('ground floor buried over 0.9 m', b, hi - y);
      if (y - lo > 1.2) hit('stands more than 1.2 m in the air on one side', b, y - lo); }
  }
  geo.free?.(i, j);
}
drops.sort((a, b) => a - b); const pc = (q) => drops[Math.floor(q * (drops.length - 1))].toFixed(1);
console.log(shops, 'places in front of shops checked.', bays, 'windows checked.', drops.length, 'houses. Ground drop under one house, metres: half', pc(0.5), '80%', pc(0.8), '95%', pc(0.95), 'most', pc(1));
for (const k in T) console.log(String(T[k]).padStart(7), k, ' worst:', ex[k].sort((a, b) => b[0] - a[0]).slice(0, 6).map((v) => v.map((q) => +q.toFixed(1)).join(',')).join('  '));
