// Counts things that stand inside each other in many parts of the city.
// node tools/check-overlaps.mjs <src/city folder> <public folder> [how many squares] [seed: another number picks other squares]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const [src, pub, N = 40, SEED = 11] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url));
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.onmessage = null; let got; globalThis.postMessage = (o) => got(o);
await import(pathToFileURL(path.resolve(src, 'worker.js')));
const { Geo } = await import(pathToFileURL(path.resolve(src, 'geo.js'))), { cross, rim } = await import(pathToFileURL(path.join(here, '../src/city/space.js')));
const geo = await new Geo(path.resolve(pub) + '/').open();
globalThis.onmessage({ data: { open: path.resolve(pub) + '/' } });
const cells = [[-1, 0], [0, 0], [2, -1], [1, 0], [-4, -4], [-12, 2], [-3, -3], [-2, 0]]; let s = +SEED; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
while (cells.length < +N) { const i = Math.floor(r() * 50 - 30), j = Math.floor(r() * 46 - 24); await geo.need(i * 400 - 60, j * 400 - 60, i * 400 + 460, j * 400 + 460); let n = 0; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) n += geo.buildingsAt(i * 400 + a * 80, j * 400 + b * 80).length; if (n > 60) cells.push([i, j]); }
const T = {}, C = {}, add = (k, x, z) => { (T[k] ??= []).push([Math.round(x), Math.round(z)]); }; let ms = 0, worst = 0;
for (const [i, j] of cells) {
  await geo.need(i * 400 - 60, j * 400 - 60, i * 400 + 460, j * 400 + 460);
  const o = await new Promise((f) => { got = f; globalThis.onmessage({ data: { i, j, detail: true, dbg: true } }); });
  if (o.error) { console.log(i, j, o.error); continue; }
  ms += o.ms; worst = Math.max(worst, o.ms);
  const X = i * 400, Z = j * 400, L = [], I = o.inst, n6 = !!o.space;
  const each = (k, n, f) => { const a = I[k] ?? []; for (let q = 0; q < a.length; q += n) { C[k] = (C[k] ?? 0) + 1; L.push(...f(a[q] + X, a[q + 1], a[q + 2] + Z, a[q + 3], a[q + 4], n === 6 && k !== 'car' ? a[q + 5] : a[q + 4]).map((v) => ({ k, id: k + q, ...v }))); } };
  const post = (w, h) => (x, y, z) => [{ x, z, w, d: w, t: 0, y0: y, y1: y + h }];
  each('lamp', 5, post(0.2, 4)); each('pole', 5, post(0.15, 8.6)); each('blue', 5, post(0.3, 3)); each('noentry', 5, post(0.3, 2.8));
  each('tree', n6 ? 6 : 5, (x, y, z, t, a, h) => [{ x, z, w: 1.7 * a, d: 1.7 * a, t: 0, y0: y + 2.9 * h, y1: y + 6.2 * h }, { x, z, w: 0.15, d: 0.15, t: 0, y0: y, y1: y + 2.9 * h }]);
  each('cypress', n6 ? 6 : 5, (x, y, z, t, a, h) => [{ x, z, w: 0.85 * a, d: 0.85 * a, t: 0, y0: y + 0.5, y1: y + 11 * h }]);
  each('palm', n6 ? 6 : 5, (x, y, z, t, a) => [{ x, z, w: 1.6 * a, d: 1.6 * a, t: 0, y0: y + 7 * a, y1: y + 10 * a }, { x, z, w: 0.2, d: 0.2, t: 0, y0: y, y1: y + 7 * a }]);
  each('car', 6, (x, y, z, t) => [{ x, z, w: 0.88, d: 2.2, t, y0: y, y1: y + 1.4 }]);
  each('lotcar', 6, (x, y, z, t) => [{ x, z, w: 0.88, d: 2.2, t, y0: y, y1: y + 1.4 }]); each('rock', 5, (x, y, z, t, s) => post(0.6 * s, 0.5 * s)(x, y, z)); each('bush', 5, (x, y, z, t, s) => post(0.6 * s, s)(x, y, z));
  const own = (x, z) => geo.inside(x, z);
each('minaret', 5, (x, y, z, u, w) => { const h = 0.82 + (u % 7) * 0.06, b = own(x, z); return [{ x, z, w: 1.18 * w, d: 1.18 * w, t: 0, y0: y, y1: y + 27 * h, b }, { x, z, w: 1.6 * w, d: 1.6 * w, t: 0, y0: y + 17.5 * h, y1: y + 20 * h, b }]; });
  each('mdome', 5, (x, y, z, u, r) => [{ x, z, w: 0.8 * r, d: 0.8 * r, t: 0, y0: y, y1: y + 1.2 * r, b: own(x, z) }]);
  for (const q of L) if (/minaret|mdome/.test(q.k) && !q.b) add(q.k + ' outside its mosque', q.x, q.z);
  if (o.space) for (const q of o.space) if (/balcony|awning|cooler/.test(q.k)) { C[q.k] = (C[q.k] ?? 0) + 1; L.push({ ...q, id: q.k + L.length }); }
  for (const q of L) {
    if (q.b) { if (rim(q).some(([x, z]) => { const b = geo.inside(x, z); return b && b.id !== q.b.id && geo.ground(x, z) + (b.h > 4 ? b.h : b.floors * 3.4) > q.y0; })) add(q.k + ' in a house', q.x, q.z); }
    else if (rim(q).some(([x, z]) => { const b = geo.inside(x, z); return b && geo.ground(x, z) + (b.h > 4 ? b.h : b.floors * 3.4) > q.y0; })) add(q.k + ' in a house', q.x, q.z);
    if (q.k === 'car') { if (rim(q).some(([x, z]) => geo.street(x, z).d > 0.1)) add('car on the pavement', q.x, q.z); } else if (!q.b && q.y0 - geo.ground(q.x, q.z) < 1 && geo.street(q.x, q.z).d < 0.1) add(q.k + ' in the road', q.x, q.z);
  }
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (p.id !== q.id && Math.abs(p.x - q.x) < 6 && Math.abs(p.z - q.z) < 6 && p.y0 < q.y1 && q.y0 < p.y1 && cross(p, q)) add([p.k, q.k].sort().join(' in '), p.x, p.z); }
  const w = o.wires; let bad = 0; for (let q = 0; q < w.length; q += 6) { C.wire = (C.wire ?? 0) + 1; const x = (w[q] + w[q + 3]) / 2 + X, z = (w[q + 2] + w[q + 5]) / 2 + Z, b = geo.inside(x, z); if (b && geo.wallDist?.(x, z, 0.1) !== undefined && geo.ground(x, z) + (b.h > 4 ? b.h : b.floors * 3.4) > w[q + 1]) add('wire in a house', x, z); else if (b && !geo.wallDist) add('wire in a house', x, z); }
}
console.log(cells.length, 'squares; built:', JSON.stringify(C)); console.log('TROUBLE', Object.values(T).reduce((a, b) => a + b.length, 0)); for (const [k, l] of Object.entries(T).sort((a, b) => b[1].length - a[1].length)) console.log(String(l.length).padStart(6), k, JSON.stringify(l.slice(0, 2)));
console.log('build ms', Math.round(ms / cells.length), 'worst', Math.round(worst));

if (Object.keys(T).length || !C.car || !C.balcony) process.exitCode = 1; else console.log('NOTHING OVERLAPS OR STANDS IN A ROAD');
