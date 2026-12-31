// Where both directions of a bus line lie on top of each other on the map, two buses would have to drive through each other.
// This puts each of them a little to the right, so that they pass. node tools/bus/7-apart.mjs   writes public/bus/apart.json
// Where there is no room for that (two stations facing each other), it writes a tight piece: only one direction at a time drives in.
// Run it after any change of lines.json or stops.json. In the file, move: for each way: [first sample, dx, dz, dx, dz, ...] in cm, one sample every 4 m; tight: [way, from metre, to metre, number of the place]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const bus = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/bus/'), data = JSON.parse(fs.readFileSync(bus + 'lines.json')), stops = JSON.parse(fs.readFileSync(bus + 'stops.json'));
const STEP = 4, NEED = 2.74, MOST = 1.46, C = 6, L = [];
for (const r of data.routes) for (const w of r.ways) {
  const n = w.p.length / 2, x = [], z = [], S = [0]; for (let i = 0, a = 0, b = 0; i < n; i++) { x.push((a += w.p[i * 2]) / 10); z.push((b += w.p[i * 2 + 1]) / 10); if (i) S.push(S[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])); }
  const B = new Uint8Array(n); for (let q = 0; q < w.v.length; q += 2) for (let i = w.v[q]; i < (w.v[q + 2] ?? n); i++) B[i] = w.v[q + 1] >= 100 ? 1 : 0;
  const len = S[n - 1], at = (s) => { s = Math.max(0, Math.min(len, s)); let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? (a = m) : (b = m); } const t = (s - S[a]) / (S[b] - S[a] || 1); return [x[a] + (x[b] - x[a]) * t, z[a] + (z[b] - z[a]) * t, B[a]]; };
  const m = Math.floor(len / STEP) + 1, P = []; for (let k = 0; k < m; k++) { const s = k * STEP, a = at(s - 3), b = at(s + 3), p = at(s), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; P.push({ x: p[0], z: p[1], b: p[2], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, o: 0, free: 1 }); }
  for (const [s, i] of w.stops) if (stops[i]?.h) for (let k = Math.max(0, Math.floor((s - 10) / STEP)); k < Math.min(m, (s + 10) / STEP); k++) P[k].free = 0; // beside a raised station the door has to meet the platform
  P.forEach((p, k) => { const a = P[Math.max(0, k - 2)], b = P[Math.min(m - 1, k + 2)]; p.need = a.ux * b.ux + a.uz * b.uz < 0.9985 ? NEED + 0.2 : NEED; }); // more room in a bend, the corners of a long bus reach out
  L.push(P);
}
let left = 0, moved = 0;
for (let round = 0; round < 4; round++) {
  const G = new Map(), X = (p) => p.x - p.uz * p.o, Z = (p) => p.z + p.ux * p.o, key = (a, b) => a * 65536 + b; for (const P of L) for (const p of P) { const k = key(Math.floor(X(p) / C), Math.floor(Z(p) / C)); G.has(k) ? G.get(k).push(p) : G.set(k, [p]); }
  left = 0; for (const P of L) { const add = P.map((p) => { const x = X(p), z = Z(p), i = Math.floor(x / C), j = Math.floor(z / C); let worst = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of G.get(key(i + a, j + b)) ?? []) { if (q.b !== p.b || p.ux * q.ux + p.uz * q.uz > -0.8) continue; const dx = X(q) - x, dz = Z(q) - z; if (Math.abs(dx * p.ux + dz * p.uz) > 3) continue; const l = dz * p.ux - dx * p.uz; const N = Math.max(p.need, q.need); if (l > -N && l < 1) { worst = Math.max(worst, (N + l) / (p.free && q.free ? 2 : 1)); if (!q.free) p.most = NEED; } } if (worst > 0.05) left++; return p.free ? worst : 0; });
    const wide = add.map((_, k) => Math.max(...add.slice(Math.max(0, k - 2), k + 3))); P.forEach((p, k) => { p.want = Math.min(Math.max(...P.slice(Math.max(0, k - 2), k + 3).map((q) => q.most ?? MOST)), p.o + wide[k]); }); }
  // slowly out and slowly back: 5 cm for each metre
  for (const P of L) { for (let k = 1; k < P.length; k++) P[k].want = Math.max(P[k].want, P[k - 1].want - 0.06 * STEP); for (let k = P.length - 2; k >= 0; k--) P[k].want = Math.max(P[k].want, P[k + 1].want - 0.06 * STEP); for (const p of P) p.o = p.free ? p.want : 0; for (let k = 1; k < P.length; k++) if (P[k].free) P[k].o = Math.min(P[k].o, P[k - 1].o + 0.09 * STEP); for (let k = P.length - 2; k >= 0; k--) if (P[k].free) P[k].o = Math.min(P[k].o, P[k + 1].o + 0.09 * STEP); }
  console.log('round', round, 'places too close', left);
}
const out = L.map((P) => { const runs = []; let run = null; P.forEach((p, k) => { if (p.o > 0.03) { if (!run) runs.push((run = [k])); run.push(Math.round(-p.uz * p.o * 100), Math.round(p.ux * p.o * 100)); moved++; } else run = null; }); return runs; });
// what is still too close: tight pieces. Pieces that are near each other get the same number
const G = new Map(), X = (p) => p.x - p.uz * p.o, Z = (p) => p.z + p.ux * p.o; L.forEach((P) => P.forEach((p) => { const k = Math.floor(X(p) / C) * 65536 + Math.floor(Z(p) / C); G.has(k) ? G.get(k).push(p) : G.set(k, [p]); }));
const tight = [], places = []; L.forEach((P, n) => { let run = null; P.forEach((p, k) => { const x = X(p), z = Z(p), i = Math.floor(x / C), j = Math.floor(z / C); let bad = false; for (let a = -1; a < 2 && !bad; a++) for (let b = -1; b < 2 && !bad; b++) for (const q of G.get((i + a) * 65536 + j + b) ?? []) { if (q.b !== p.b || p.ux * q.ux + p.uz * q.uz > -0.8) continue; const dx = X(q) - x, dz = Z(q) - z, l = dz * p.ux - dx * p.uz; if (Math.abs(dx * p.ux + dz * p.uz) < 3 && l > -2.64 && l < 1) { bad = true; break; } } if (!bad) return; if (run && k * STEP - run[2] < 36) run[2] = k * STEP; else tight.push((run = [n, k * STEP, k * STEP, 0])); run.p ??= []; run.p.push([x, z]); }); });
for (const t of tight) { const l = places.filter((q) => q.some(([a, b]) => t.p.some(([c, d]) => Math.hypot(a - c, b - d) < 22))); const one = l[0] ?? []; if (!l.length) places.push(one); for (const q of l.slice(1)) { one.push(...q); places.splice(places.indexOf(q), 1); } one.push(...t.p); }
for (const t of tight) t[3] = places.findIndex((q) => q.some(([a, b]) => a === t.p[0][0] && b === t.p[0][1]));
console.log('tight pieces', tight.length, 'at places', places.length, places.map((q) => q[0].map(Math.round).join()).join(' ; '), 'longest', Math.max(0, ...tight.map((t) => t[2] - t[1])), 'm');
fs.writeFileSync(bus + 'apart.json', JSON.stringify({ move: out, tight: tight.map(([n, a, b, k]) => [n, a - 10, b + 10, k]) })); console.log('ways', L.length, 'samples moved', moved, 'of', L.reduce((s, P) => s + P.length, 0), 'KB', (fs.statSync(bus + 'apart.json').size / 1024) | 0);
