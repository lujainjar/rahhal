// Checks every street, bridge and bus way of the whole city, as a car or bus meets them.
// node tools/check-roads.mjs <src/city> <public> [out.json: the worst places of every kind]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [src, pub, out] = process.argv.slice(2);
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo } = await import(pathToFileURL(path.resolve(src, 'geo.js'))), geo = await new Geo(path.resolve(pub) + '/').open(), m = geo.meta;
await geo.need(m.x0 * m.region, m.z0 * m.region, (m.x1 + 1) * m.region - 1, (m.z1 + 1) * m.region - 1);
const hyp = Math.hypot, T = {}, all = new Set(); for (const l of geo.nodes.values()) for (const [r] of l) all.add(r);
const X0 = m.x0 * m.region + 60, X1 = (m.x1 + 1) * m.region - 60, Z0 = m.z0 * m.region + 60, Z1 = (m.z1 + 1) * m.region - 60;
const hit = (k, v, x, z, c) => { const t = (T[k] ??= { n: 0, l: [] }); t.n++; t.l.push([+v.toFixed(2), Math.round(x * 10) / 10, Math.round(z * 10) / 10, c]); if (t.l.length > 4000) { t.l.sort((a, b) => b[0] - a[0]); t.l.length = 2000; } };
const SPEED = { motorway: 100, trunk: 80, primary: 70, secondary: 60, tertiary: 50, residential: 40, living_street: 25, unclassified: 40, service: 25, unknown: 25 };
const len = (r) => { if (r.L) return r.L; let s = 0; for (let i = 2; i < r.p.length; i += 2) s += hyp(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]); return (r.L = s); };
const walk = (r, step, f) => { let run = 0; const p = r.p; for (let i = 0, c = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = hyp(dx, dz); if (!L) continue; for (; c < L; c += step) f(p[i] + dx * c / L, p[i + 1] + dz * c / L, dx / L, dz / L, run + c); c -= L; run += L; } };
const roads = [...all].filter((r) => r.drive), bridges = roads.filter((r) => r.bridge); let km = 0, points = 0;
const key = (x, z) => Math.round(x * 10) * 1e6 + Math.round(z * 10);
/* ---------- the surface under the wheels ---------- */
for (const r of roads) {
  const L = len(r); km += L / 1000; if (r.bridge) continue;
  const v = SPEED[r.c] / 3.6, off = r.w > 6 ? r.w / 4 : 0, side_ = (s) => Math.min(off, geo.half ? geo.half(r, s) - 1.1 : off), H = [[], []], P = [];
  walk(r, 1, (x, z, tx, tz, s) => { P.push([x, z]); for (const k of [0, 1]) { const o = side_(s) * (k ? -1 : 1), a = x - tz * o, b = z + tx * o; const near = geo.roadsAt(a, b); let g = geo.ground(a, b, near); if (near.some((q) => q.r.bridge && q.e < 0.1)) { const me = near.find((q) => q.r === r), y = me ? geo.level(me) : g; for (const q of near) if (q.r.bridge && q.r.drive && q.e < 0.1) { const d = geo.level(q) + 0.05; if (d > g && Math.abs(d - y) < 1) g = d; } } H[k].push(g); } });
  points += P.length * 2;
  const n = P.length; let bad = null, steep = null, side = null, step = null;
  for (let i = 0; i < n; i++) { const [x, z] = P[i]; if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
    for (const h of H) {
      if (i) { const d = Math.abs(h[i] - h[i - 1]); if (d > 0.3 && (!step || d > step[0])) step = [d, x, z]; }
      if (i > 2 && i < n - 3) { const g = Math.abs(h[i + 3] - 2 * h[i] + h[i - 3]) / 9 * v * v; if (g > 6 && (!bad || g > bad[0])) bad = [g, x, z]; }
      if (i > 4 && i < n - 5) { const s = Math.abs(h[i + 5] - h[i - 5]) / 10; if (s > 0.25 && (!steep || s > steep[0])) steep = [s, x, z]; }
    }
    if (off) { const s = Math.abs(H[0][i] - H[1][i]) / (2 * off); if (s > 0.1 && (!side || s > side[0])) side = [s, x, z]; } }
  if (step) hit('step in the street', ...step, r.c); if (bad) hit('bump: car lifts off (over 6 m/s2)', ...bad, r.c); if (steep) hit('steeper than 25%', ...steep, r.c); if (side) hit('street leans over 10% sideways', ...side, r.c);
  // houses in the street
  walk(r, 2, (x, z, tx, tz) => { for (const o of [-1, -0.5, 0, 0.5, 1]) { const w = (r.w / 2 - 0.1) * o; if (geo.inside(x - tz * w, z + tx * w)) { hit('house in the street', r.w, x, z, r.c); return; } } });
}
/* ---------- ends ---------- */
for (const r of roads) for (const [i, k] of [[0, 2], [r.p.length - 2, r.p.length - 4]]) {
  const x = r.p[i], z = r.p[i + 1], met = (geo.nodes.get(key(x, z)) ?? []).filter(([o]) => o !== r && o.drive); if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
  if (met.length) { if (r.bridge) { if (met.every(([o]) => o.bridge)) continue; const g = Math.abs(geo.deck(r, i ? len(r) : 0, len(r)) - geo.ground(x, z)); if (g > 0.12) hit('step onto a bridge', g, x, z, r.c); } else if (met.length === 1 && !met[0][0].bridge && Math.abs(met[0][0].w - r.w) > 2.5 && (met[0][1] === 0 || met[0][1] === met[0][0].p.length / 2 - 1)) hit('width jumps', Math.abs(met[0][0].w - r.w), x, z, r.c + '>' + met[0][0].c); continue; }
  let L = hyp(x - r.p[k], z - r.p[k + 1]) || 1, tx = (x - r.p[k]) / L, tz = (z - r.p[k + 1]) / L;
  if (r.bridge) hit('bridge ends in the air', 1, x, z, r.c); else if (!/service|unknown/.test(r.c)) {
    // does the same street go on a little further?
    for (const d of [3, 6, 9]) { const q = geo.roadsAt(x + tx * d, z + tz * d).find((q) => q.r !== r && q.r.drive && !q.r.bridge && q.e < 0); if (q) { if (d > 3 || q.e < 0) { let gap = 0; for (let e = 0; e < d; e += 0.5) if (geo.street(x + tx * e, z + tz * e).d > 0) gap = 1; if (gap) hit('street stops just before another', d, x, z, r.c); } break; } }
    if (/motorway|trunk|primary|secondary|tertiary/.test(r.c)) hit('big street ends at nothing', r.w, x, z, r.c);
  }
}
/* ---------- bridges ---------- */
for (const r of bridges) { const L = len(r); let low = 9, at = null, bury = 0, ba = null, st = 0, sa = null, hs = null;
  walk(r, 1, (x, z, tx, tz, s) => { if (x < X0 || x > X1 || z < Z0 || z > Z1) return;
    const y = geo.deck(r, s, L), g = geo.ground(x, z), e0 = Math.min(s, L - s), y2 = geo.deck(r, Math.min(L, s + 1), L), sl = Math.abs(y2 - y); if (r.drive && sl > st) { st = sl; sa = [x, z]; }
    if (e0 > 6 && g - y > bury) { bury = g - y; ba = [x, z]; }
    for (const q of geo.roadsAt(x, z)) if (q.r !== r && q.r.drive && q.e < 0) { const P = q.r.p, end = Math.min(...[[r.p[0], r.p[1]], [r.p[r.p.length - 2], r.p[r.p.length - 1]]].map(([a, b]) => hyp(a - x, b - z))); const l = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, c = Math.abs(((q.s.bx - q.s.ax) * tz - (q.s.bz - q.s.az) * tx) / l); if (c < 0.45 || end < q.r.w / 2 + 2) continue; if (q.r.bridge) { const d = Math.abs(geo.level(q) + 0.05 - y); if (d > 0.6 && d < 4.4) hit('two bridges cut each other', Math.min(d, 4.4 - d), x, z, r.c); continue; } const h = y - 0.8 - g; if (h > -0.2 && h < low) { low = h; at = [x, z, q.r.c]; } }
    const b = geo.inside(x, z); if (b) { const f = geo.floorOf(b); if (f.top > y - 0.8 && (!hs || f.top - y > hs[0])) hs = [f.top - y, x, z]; } });
  if (at && low < 4.2) hit('too low over the street below', 4.2 - low, at[0], at[1], r.c + ' over ' + at[2] + ' L' + Math.round(L) + ' room ' + low.toFixed(1));
  if (bury > 0.15) hit('ground comes through the bridge', bury, ...ba, r.c + ' L' + Math.round(L)); if (st > 0.16) hit('bridge too steep', st, ...sa, r.c + ' L' + Math.round(L)); if (hs) hit('house through a bridge', ...hs, r.c);
}
/* ---------- the ways of the buses ---------- */
const lines = JSON.parse(fs.readFileSync(path.join(pub, 'bus/lines.json'))), stops = JSON.parse(fs.readFileSync(path.join(pub, 'bus/stops.json'))); let bkm = 0;
const done = new Set(), box = stops.filter((q) => q.w && q.kind !== 'pole'), bin = new Map(); for (const q of box) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(q.x / 30) + a) + ',' + (Math.floor(q.z / 30) + b); (bin.get(k) ?? bin.set(k, []).get(k)).push(q); }
for (const r of lines.routes) for (const w of r.ways) { const p = []; for (let i = 0, a = 0, b = 0; i < w.p.length; i += 2) p.push((a += w.p[i]) / 10, (b += w.p[i + 1]) / 10); const W = { p }; bkm += len(W) / 1000; let last = {}, py = null;
  const br = (i) => { let v = 0; for (let q = 0; q < w.v.length; q += 2) if (w.v[q] <= i) v = w.v[q + 1]; return v >= 100; }; let seg = 0, run = 0;
  walk(W, 2, (x, z, tx, tz, s) => { while (seg < p.length / 2 - 2 && run + hyp(p[seg * 2 + 2] - p[seg * 2], p[seg * 2 + 3] - p[seg * 2 + 1]) <= s) { run += hyp(p[seg * 2 + 2] - p[seg * 2], p[seg * 2 + 3] - p[seg * 2 + 1]); seg++; }
    const near = geo.roadsAt(x, z), onb = near.some((q) => q.r.bridge && q.e < 0.6), k = Math.round(x / 2) + ',' + Math.round(z / 2) + ',' + Math.round(Math.atan2(tx, tz) * 2), first = !done.has(k); done.add(k);
    const one = (n, v) => { if (first && !(s - (last[n] ?? -99) < 25)) { last[n] = s; hit(n, v, x, z, r.no); } };
    let worst = -9; for (const o of [-1.25, 0, 1.25]) { const a = x - tz * o, b = z + tx * o; if (geo.inside(a, b)) one('bus drives through a house', 1); if (!onb) worst = Math.max(worst, geo.street(a, b).d); }
    if (worst > 0.6) one('bus drives over the kerb or off the street', worst);
    for (const q of bin.get(Math.floor(x / 30) + ',' + Math.floor(z / 30)) ?? []) { const c = Math.cos(q.t), sn = Math.sin(q.t), dx = x - q.x, dz = z - q.z, u = Math.abs(dx * c - dz * sn), v = Math.abs(dx * sn + dz * c); if (v < q.d && u < q.w + 1.27) one('bus scrapes a station', q.w + 1.27 - u); }
    let y = geo.ground(x, z), b = null; y = geo.ride(x, z, tx, tz, py, near, br(seg));
    if (py !== null && Math.abs(y - py) > 0.5) one('bus jumps up or down', Math.abs(y - py)); py = y; }); }
for (const q of box) { let d = 9; for (const u of [-1, 0, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) d = Math.min(d, geo.street(q.x + u * q.w * Math.cos(q.t) + v * q.d * Math.sin(q.t), q.z - u * q.w * Math.sin(q.t) + v * q.d * Math.cos(q.t)).d); if (d < 0) hit('station stands in the street', -d, q.x, q.z, q.en); }
console.log(roads.length, 'streets,', bridges.length, 'bridges,', Math.round(km), 'km,', points, 'points under the wheels;', Math.round(bkm), 'km of bus ways,', box.length, 'stations and shelters');
for (const k in T) { T[k].l.sort((a, b) => b[0] - a[0]); console.log(String(T[k].n).padStart(6), k, '|', T[k].l.slice(0, 5).map((v) => v.join(' ')).join(' ; ')); }
if (out) fs.writeFileSync(out, JSON.stringify(T));
