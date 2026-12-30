// The solid parts of house fronts (src/city/kit.js): is any of them inside another house, in the ground, or in another part?
// node tools/check-parts.mjs <src/city> <public> [how many squares] [seed]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [src, pub, N = 8, SEED = 11] = process.argv.slice(2);
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.onmessage = null; let got; globalThis.postMessage = (o) => got(o);
const im = (f) => import(pathToFileURL(path.resolve(src, f))); await im('worker.js');
const { Geo } = await im('geo.js'), { cross, rim } = await im('space.js'), geo = await new Geo(path.resolve(pub) + '/').open();
globalThis.onmessage({ data: { open: path.resolve(pub) + '/' } });
// metres: [wider than its opening, below, above, from the wall, to]
const D = { wflat: [0.2, 0.13, 0.27, 0, 0.13], wtall: [0.19, 0, 0.27, 0, 0.1], warch: [0.2, 0.13, 0.24, 0, 0.13], wdoor: [0.2, 0, 0.24, 0, 0.1], shutter: [0.6, 0, 0, 0.03, 0.08], grille: [0.03, 0, 0, 0.06, 0.09], juliet: [0.12, 0, 0, 0, 0.19], rainpipe: [0, 0, 0, 0, 0.18], cooler: [0, 0, 0, 0, 0.36], shopfront: [0.13, 0, 0, 0, 0.092], sign: [0, 0, 0, 0, 0.165], cornice: [0, 0, 0, 0, 0.24], band: [0, 0, 0, 0, 0.07], coping: [0, 0, 0, -0.26, 0.065], nose: [0, 0, 0, 0, 0.06], baluster: [0, 0, 0, 0, 0] };
const FIX = { cooler: [0.4, -0.25, 0.55], cornice: [0, 0, 0.36], band: [0, 0, 0.18], coping: [0, -0.09, 0.03], nose: [0, -0.17, 0.02], baluster: [0.075, 0, 0.72] };
const box = (k, X, Z, a, q) => {
  const [x, y, z, t, hx, hy] = a.slice(q, q + 6), [w, dn, up, z0, z1] = D[k], c = Math.cos(t), s = Math.sin(t), d = (z0 + z1) / 2, f = FIX[k];
  return { k, x: x + X + s * d, z: z + Z + c * d, w: k === 'rainpipe' ? 0.075 : f ? f[0] || hx : hx + w, d: k === 'baluster' ? 0.075 : (z1 - z0) / 2, t, y0: f ? y + f[1] : y - hy - dn, y1: f ? y + f[2] : y + hy + up, front: [x + X, z + Z, s, c] };
};
// parts that are made to meet
const OK = new Set(['cornice cornice', 'band band', 'coping coping', 'nose nose', 'band nose', 'band wflat', 'band wtall', 'band warch', 'band juliet', 'baluster nose', 'baluster baluster', 'juliet wtall', 'juliet warch', 'awning sign', 'awning shopfront', 'grille wflat', 'shutter warch', 'shutter wflat', 'shopfront sign', 'band rainpipe', 'nose wtall', 'nose wflat', 'nose warch', 'band shutter', 'band grille']);
const cells = [[-1, 0], [0, 0], [2, -1], [1, 0]]; let s = +SEED; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
while (cells.length < +N) { const i = Math.floor(r() * 50 - 30), j = Math.floor(r() * 46 - 24); await geo.need(i * 400 - 60, j * 400 - 60, i * 400 + 460, j * 400 + 460); let n = 0; for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) n += geo.buildingsAt(i * 400 + a * 80, j * 400 + b * 80).length; if (n > 60) cells.push([i, j]); }
const T = {}, C = {}, add = (k, q) => (T[k] ??= []).push([+q.x.toFixed(1), +q.z.toFixed(1), +q.y0.toFixed(1)]);
for (const [i, j] of cells) {
  await geo.need(i * 400 - 60, j * 400 - 60, i * 400 + 460, j * 400 + 460);
  const o = await new Promise((f) => { got = f; globalThis.onmessage({ data: { i, j, detail: true, dbg: true } }); }); if (o.error) { console.log(o.error); process.exitCode = 1; continue; }
  const L = [], X = i * 400, Z = j * 400, g = new Map(), done = new Set();
  for (const k in D) { const a = o.inst[k]; for (let q = 0; q < a.length; q += 8) { C[k] = (C[k] ?? 0) + 1; L.push(box(k, X, Z, a, q)); } }
  for (const q of o.space) if (/balcony|awning|shopdoor|steps|pole|lamp|tree|trunk/.test(q.k)) L.push({ ...q });
  L.forEach((q, n) => {
    if (q.front) {
      const own = geo.inside(q.front[0] - q.front[2] * 0.05, q.front[1] - q.front[3] * 0.05);
      for (const [x, z] of rim({ ...q, x: q.x + q.front[2] * 0.02, z: q.z + q.front[3] * 0.02, d: Math.max(q.d - 0.03, 0.01), w: Math.max(q.w - (q.k === 'coping' ? 0.15 : 0.03), 0.01) })) { const b = geo.inside(x, z); if (b && own && b !== own && b.id !== undefined && geo.floorOf(b).top > q.y0 + (q.k === 'coping' ? 0.12 : 0)) { add(q.k + ' in another house', q); break; } }
      if (!/rainpipe|nose|baluster|coping|band|cornice|shopfront/.test(q.k) && geo.ground(q.x, q.z) > q.y0 + 0.2) add(q.k + ' in the ground', q);
    }
    const e = Math.hypot(q.w, q.d); for (let a = Math.floor((q.x - e) / 6); a <= Math.floor((q.x + e) / 6); a++) for (let b = Math.floor((q.z - e) / 6); b <= Math.floor((q.z + e) / 6); b++) { const K = a * 65536 + b; (g.get(K) ?? g.set(K, []).get(K)).push(n); }
  });
  for (const l of g.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
    const p = L[l[a]], q = L[l[b]]; if (!(p.front || q.front) || p.y0 > q.y1 - 0.02 || q.y0 > p.y1 - 0.02) continue;
    const k = [p.k, q.k].sort().join(' '), id = l[a] * 1e6 + l[b]; if (OK.has(k) || (/balcony/.test(k) && /nose|baluster|band|wflat|wtall|warch|wdoor|shutter|grille/.test(k)) || done.has(id)) continue;
    done.add(id); const u = (o) => ({ ...o, w: Math.max(0.01, o.w - 0.015), d: Math.max(0.01, o.d - 0.01) }); if (cross(u(p), u(q))) add(k, p);
  }
}
console.log(JSON.stringify(C)); console.log('PARTS TROUBLE', Object.values(T).reduce((a, b) => a + b.length, 0));
for (const [k, l] of Object.entries(T).sort((a, b) => b[1].length - a[1].length)) console.log(String(l.length).padStart(6), k, JSON.stringify(l.slice(0, 3)));
if (Object.keys(T).length) process.exitCode = 1;
