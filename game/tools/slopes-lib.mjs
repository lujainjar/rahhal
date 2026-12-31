// Shared by the slope checks: opens the map in node, and builds squares with the worker as the page does.
import fs from 'node:fs'; import path from 'node:path'; import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url';
// a copy of the game without its own node_modules takes three.js from the game itself
const home = [path.resolve('.'), path.resolve('../../../rahhal/game')].find((d) => fs.existsSync(path.join(d, 'node_modules/three')));
if (home) registerHooks({ resolve: (s, c, next) => next(s, /^three(\/|$)/.test(s) ? { ...c, parentURL: pathToFileURL(path.join(home, 'package.json')).href } : c) });
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
export async function openGeo(src, pub) { const { Geo } = await import(pathToFileURL(path.resolve(src, 'geo.js'))); return new Geo(path.resolve(pub) + '/').open(); }
export async function openWorker(src, pub) {
  globalThis.onmessage = null; let got; globalThis.postMessage = (o) => got(o); globalThis.performance ??= { now: () => Date.now() };
  await import(pathToFileURL(path.resolve(src, 'worker.js'))); const on = globalThis.onmessage; on({ data: { open: path.resolve(pub) + '/' } });
  return (i, j, detail = true) => new Promise((f, no) => { got = (o) => (o.error ? no(new Error(o.error)) : f(o)); on({ data: { i, j, detail, dbg: true } }); });
}
