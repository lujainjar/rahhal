// Slopes: are car parks and pavements folded, does the ground stick out of a street, do walls stand upright, and do feet stand on what is drawn?
// node tools/check-slopes.mjs <src/city> <public> [worst: how many places of each kind to print]
import { openGeo, openWorker } from './slopes-lib.mjs';
const [src, pub, WORST = 4] = process.argv.slice(2), geo = await openGeo(src, pub), build = await openWorker(src, pub), S = geo.meta.cell;
// Omar Matar Street (3 squares), Rainbow Street, Downtown, Jabal Amman, Abdali, Jabal al-Weibdeh, two hills in the south, one in the east
const CELLS = [[-2, 1], [-1, 1], [-3, 0], [-1, 0], [1, 0], [0, -1], [-3, -4], [-1, -2], [0, 1], [3, 3], [2, 2], [3, -1]];
const half = (h) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
const T = {}, hit = (k, v, x, z) => { const t = (T[k] ??= { n: 0, l: [] }); t.n++; t.l.push([v, Math.round(x), Math.round(z)]); if (t.l.length > 3000) { t.l.sort((a, b) => b[0] - a[0]); t.l.length = 1000; } };
const count = {}, add = (k, n) => (count[k] = (count[k] ?? 0) + n); let ms = 0, slow = 0, tris = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
await build(...CELLS[0]); // the first one is slow because the program is still warming up
for (const [i, j] of CELLS) {
  const X = i * S, Z = j * S, o = await build(i, j); await geo.need(X - 60, Z - 60, X + S + 60, Z + S + 60); ms += o.ms; slow = Math.max(slow, o.ms); let own = 0;
  const G = new Map(), all = [];
  for (const k of ['ground', 'pave', 'road']) {
    const b = o[k], P = b.position, I = b.index, edges = new Map(); own += I.length / 3; add(k + ' triangles', I.length / 3);
    for (let q = 0; q < I.length; q += 3) {
      const v = [I[q], I[q + 1], I[q + 2]], p = v.map((e) => [P[e * 3], P[e * 3 + 1], P[e * 3 + 2]]); if (k === 'pave' && v.some((e) => b.r[e * 4 + 2] > 0.5)) continue; // kerb faces
      const u = p[1].map((a, c) => a - p[0][c]), w = p[2].map((a, c) => a - p[0][c]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 0.02) continue; const s = n[1] < 0 ? -1 : 1; for (let c = 0; c < 3; c++) n[c] *= s / l;
      let kind = k; if (k === 'ground') { const K = [0, 1, 2, 3].map((c) => v.reduce((a, e) => a + half(b.kind[e * 4 + c]), 0) / 3), pl = v.reduce((a, e) => a + half(b.yd[e * 4 + 2]), 0) / 3; kind = K[3] > 0 ? 'car park' : K[0] > 0 ? 'park' : K[1] > 0 || pl > 0 ? 'yard' : 'open land'; }
      const cx = (p[0][0] + p[1][0] + p[2][0]) / 3 + X, cz = (p[0][2] + p[1][2] + p[2][2]) / 3 + Z, tilt = Math.hypot(n[0], n[2]) / Math.max(0.001, n[1]), A = (l / 2) * n[1];
      add(kind + ' m2', A); if (tilt > 0.35 && kind !== 'open land' && kind !== 'park') { add(kind + ' m2 steeper than 35%', A); hit(kind + ' steep', tilt, cx, cz); }
      const t = { p, n, k, kind, cx, cz }; all.push(t);
      for (let a = Math.floor(Math.min(p[0][0], p[1][0], p[2][0]) / 4); a <= Math.floor(Math.max(p[0][0], p[1][0], p[2][0]) / 4); a++) for (let c = Math.floor(Math.min(p[0][2], p[1][2], p[2][2]) / 4); c <= Math.floor(Math.max(p[0][2], p[1][2], p[2][2]) / 4); c++) { const h = a * 1000 + c, g = G.get(h); g ? g.push(t) : G.set(h, [t]); }
      if (kind === 'car park' || kind === 'pave') for (let e = 0; e < 3; e++) { const a = v[e], c = v[(e + 1) % 3], h = a < c ? a * 1e6 + c : c * 1e6 + a, g = edges.get(h); if (g) { const d = g.n[0] * n[0] + g.n[1] * n[1] + g.n[2] * n[2]; if (d < 0.966) hit(kind + ': fold over 15 degrees', (Math.acos(Math.max(-1, d)) * 180) / Math.PI, cx, cz); } else edges.set(h, t); }
    }
  }
  for (const k of ['wall', 'extra']) { own += o[k].index.length / 3; add(k + ' triangles', o[k].index.length / 3); }
  tris += own;
  const at = (t, x, z) => { const [A, B, C] = t.p, d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-7) return null; const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / d, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / d; return u < -1e-4 || v < -1e-4 || u + v > 1.0001 ? null : u * A[1] + v * B[1] + (1 - u - v) * C[1]; };
  { // a step in the ground without a wall in it: you look through under the land
    const W = new Map(), V = (b) => { const P = b.position, bx = b.box, st = P.length / b.n; return (q) => [0, 1, 2].map((a) => (bx ? bx[a] + (P[q * st + a] / 65535) * bx[a + 3] : P[q * st + a])); };
    for (const k of ['wall', 'extra', 'pave']) { const b = o[k], pt = V(b), I = b.index; for (let q = 0; q < I.length; q += 3) { const p = [0, 1, 2].map((e) => pt(I[q + e])), u = p[1].map((a, c) => a - p[0][c]), w = p[2].map((a, c) => a - p[0][c]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 0.01 || Math.abs(n[1] / l) > 0.1) continue; const s = { p, y0: Math.min(p[0][1], p[1][1], p[2][1]), y1: Math.max(p[0][1], p[1][1], p[2][1]) }; const x0 = Math.min(p[0][0], p[1][0], p[2][0]) - 0.2, x1 = Math.max(p[0][0], p[1][0], p[2][0]) + 0.2, z0 = Math.min(p[0][2], p[1][2], p[2][2]) - 0.2, z1 = Math.max(p[0][2], p[1][2], p[2][2]) + 0.2; for (let a = Math.floor(x0 / 4); a <= Math.floor(x1 / 4); a++) for (let c = Math.floor(z0 / 4); c <= Math.floor(z1 / 4); c++) { const h = a * 1000 + c, g = W.get(h); g ? g.push(s) : W.set(h, [s]); } } }
    const top = (x, z) => { let y = null; for (const t of G.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) ?? []) { const h = at(t, x, z); if (h !== null && (y === null || h > y)) y = h; } return y; };
    const onLine = (s, x, z) => [[0, 1], [1, 2], [2, 0]].some(([a, b]) => { const A = s.p[a], B = s.p[b], dx = B[0] - A[0], dz = B[2] - A[2], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - A[0] - dx * t, z - A[2] - dz * t) < 0.16; });
    for (const t of all) for (let e = 0; e < 3; e++) { const A = t.p[e], B = t.p[(e + 1) % 3], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz); if (l < 0.1) continue; const x = (A[0] + B[0]) / 2, z = (A[2] + B[2]) / 2, nx = (dz / l) * 0.02, nz = (-dx / l) * 0.02; if (x < 0.1 || z < 0.1 || x > S - 0.1 || z > S - 0.1) continue; const p = top(x + nx, z + nz), q = top(x - nx, z - nz); if (p === null || q === null || Math.abs(p - q) < 0.3) continue; if (geo.inside(x + X, z + Z)) continue; const lo = Math.min(p, q), hi = Math.max(p, q); if (!(W.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) ?? []).some((s) => s.y0 < hi - 0.1 && s.y1 > lo + 0.1 && onLine(s, x, z))) { hit('step without a wall', hi - lo, x + X, z + Z); add('metres of steps without a wall', l / 2); } }
  }
  for (let k = 0; k < 6000; k++) {
    const x = rnd() * S, z = rnd() * S; if (geo.inside(x + X, z + Z)) continue; let top = null, street = null, land = null;
    for (const t of G.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) ?? []) { const y = at(t, x, z); if (y === null) continue; if (top === null || y > top[0]) top = [y, t.kind]; if (t.k === 'road') street = Math.max(street ?? -1e9, y); else land = Math.max(land ?? -1e9, y); }
    if (!top) continue; add('points', 1); if (street !== null && land !== null && land > street + 0.02) hit('ground above the street', land - street, x + X, z + Z);
    const n = geo.roadsAt(x + X, z + Z); if (geo.pad(x + X, z + Z, 1) || n.some((q) => q.r.c === 'steps' && q.e < 3.2) || geo.onStair(x + X, z + Z) !== null) continue;
    const f = geo.floor(x + X, z + Z), d = Math.abs(f - top[0]); add('points on foot', 1); add('sum foot', d);
    if (d > 0.1) hit(`foot not where it is drawn: ${top[1]}`, d, x + X, z + Z);
  }
  for (const k of ['extra', 'wall']) { const b = o[k], P = b.position, N = b.normal, I = b.index, bx = b.box, st = P.length / b.n, ns = N.length / b.n, q8 = N instanceof Int8Array ? 127 : 1, pt = (q) => [0, 1, 2].map((a) => (bx ? bx[a] + (P[q * st + a] / 65535) * bx[a + 3] : P[q * st + a]));
    for (let q = 0; q < I.length; q += 3) { const ny = N[I[q] * ns + 1] / q8; if (Math.abs(ny) > 0.02) continue; const p = [0, 1, 2].map((e) => pt(I[q + e])), u = p[1].map((a, c) => a - p[0][c]), w = p[2].map((a, c) => a - p[0][c]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 0.06) continue; if (Math.abs(n[1] / l) > 0.05) hit('wall not upright', Math.abs(n[1] / l), p[0][0] + X, p[0][2] + Z); } }
}
console.log(`${CELLS.length} squares, ${Math.round(tris / CELLS.length)} triangles and ${Math.round(ms / CELLS.length)} ms for each, slowest ${Math.round(slow)} ms`);
console.log(Object.entries(count).filter(([k]) => !/sum/.test(k)).map(([k, v]) => `${k}: ${Math.round(v)}`).join(', '), ', middle distance foot to ground:', (count['sum foot'] / count['points on foot']).toFixed(3));
for (const k of Object.keys(T).sort()) console.log(String(T[k].n).padStart(7), k, ' worst:', T[k].l.sort((a, b) => b[0] - a[0]).slice(0, +WORST).map((v) => v.map((q) => +q.toFixed(2)).join(',')).join('  '));
