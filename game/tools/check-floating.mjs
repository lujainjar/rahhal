// Do parked cars and bushes stand on the ground that is drawn? Compares them with the triangles themselves.
// node tools/check-floating.mjs <src/city folder> <public folder> [squares] [seed]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [src, pub, N = 12, SEED = 5] = process.argv.slice(2);
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.onmessage = null; let got; globalThis.postMessage = (o) => got(o);
await import(pathToFileURL(path.resolve(src, 'worker.js')));
globalThis.onmessage({ data: { open: path.resolve(pub) + '/' } });
const cells = [[-5, -5], [-1, 0], [-7, -5], [-2, -2]]; let s = +SEED; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; while (cells.length < +N) cells.push([Math.floor(r() * 30 - 18), Math.floor(r() * 30 - 16)]);
const gaps = { car: [], lotcar: [], bush: [], tree: [] }; let tri = 0, ms = 0; const bad = [];
for (const [i, j] of cells) {
  const o = await new Promise((f) => { got = f; globalThis.onmessage({ data: { i, j, detail: true, dbg: true } }); }); if (o.error) { console.log(i, j, o.error); continue; } ms += o.ms;
  const G = new Map(), T = [];
  for (const k of ['ground', 'road', 'pave']) { const b = o[k] ?? o.bufs?.[k]; if (!b) { console.log('no', k, Object.keys(o)); continue; } const P = b.position ?? b.a.position, I = b.index ?? b.i, box = b.box; const at = (q, c) => (box ? box[c] + (P[q * (P.length / b.n | 0 || 3) + c] / 65535) * box[c + 3] : P[q * 3 + c]); tri += I.length / 3;
    for (let q = 0; q < I.length; q += 3) { const t = [0, 1, 2].map((e) => [0, 1, 2].map((c) => at(I[q + e], c))); const n = T.push(t) - 1; for (let a = Math.floor(Math.min(t[0][0], t[1][0], t[2][0]) / 4); a <= Math.floor(Math.max(t[0][0], t[1][0], t[2][0]) / 4); a++) for (let c = Math.floor(Math.min(t[0][2], t[1][2], t[2][2]) / 4); c <= Math.floor(Math.max(t[0][2], t[1][2], t[2][2]) / 4); c++) { const h = a * 1000 + c; G.has(h) ? G.get(h).push(n) : G.set(h, [n]); } } }
  const top = (x, z, y) => { let b = null; for (const n of G.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) ?? []) { const [A, B, C] = T[n], d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-6) continue; const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / d, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const h = u * A[1] + v * B[1] + (1 - u - v) * C[1]; if (b === null || Math.abs(h - y) < Math.abs(b - y)) b = h; } return b; };
  for (const k of ['car', 'lotcar']) for (let q = 0, a = o.inst[k]; q < a.length; q += 6) { const [x, y, z, t, , p] = a.slice(q, q + 6), S = Math.sin(t), C = Math.cos(t); let m = 0; for (const [f, l] of [[1.35, 0.75], [1.35, -0.75], [-1.35, 0.75], [-1.35, -0.75]]) { const h = top(x + S * f + C * l, z + C * f - S * l, y); if (h === null) continue; const g = y + Math.tan(p) * f - h; if (Math.abs(g) > Math.abs(m)) m = g; } gaps[k].push(m); if (Math.abs(m) > 0.25) bad.push([k, +m.toFixed(2), Math.round(x + i * 400), Math.round(z + j * 400)]); }
  for (const [k, n] of [['bush', 5], ['tree', 6]]) for (let q = 0, a = o.inst[k]; q < a.length; q += n) { const h = top(a[q], a[q + 2], a[q + 1]); if (h !== null) gaps[k].push(a[q + 1] - h); }
}
for (const k in gaps) { const l = gaps[k].map(Math.abs).sort((a, b) => a - b); console.log(k, l.length, 'over 12 cm', l.filter((v) => v > 0.12).length, 'over 25 cm', l.filter((v) => v > 0.25).length, 'most', (l.at(-1) ?? 0).toFixed(2)); }
console.log('triangles', Math.round(tri), 'ms', Math.round(ms), 'worst', JSON.stringify(bad.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8)));
