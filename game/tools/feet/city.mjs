// A piece of the real city in node: the page's map (Geo) and the triangles of the worker, as city.js keeps them.
import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { GAME, PUBLIC } from './hooks.mjs';
const T = await import('three');
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1').replaceAll('%20', ' ')), '../..');
export const src = (f) => import(pathToFileURL(path.join(ROOT, 'src', f)));
let got; globalThis.onmessage = null; globalThis.postMessage = (o) => got(o);
const { Geo } = await src('city/geo.js'); await src('city/worker.js'); const work = globalThis.onmessage; work({ data: { open: PUBLIC } });
export const geo = await new Geo(PUBLIC).open();
const mats = Object.fromEntries(['ground', 'road', 'pave', 'paint', 'extra'].map((k) => [k, { name: k }]));
export const city = { geo, mats, cells: new Map(), push: (x, z, r) => geo.push(x, z, r), parkedNear: () => [] };
export async function cell(i, j) {
  const key = i + ',' + j; if (city.cells.has(key)) return city.cells.get(key);
  const S = geo.meta.cell; await geo.need(i * S - 60, j * S - 60, (i + 1) * S + 60, (j + 1) * S + 60);
  const o = await new Promise((f) => { got = f; work({ data: { i, j, detail: true } }); }); if (o.error) throw Error(o.error);
  const g = new T.Group(); for (const k in mats) { const b = o[k], G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(b.position, 3)); G.setIndex(new T.BufferAttribute(b.index, 1)); const m = new T.Mesh(G); m.material = mats[k]; g.add(m); }
  const c = { i, j, is: 2, d: 0, g }; city.cells.set(key, c); return c;
}
export { GAME, PUBLIC, T };
