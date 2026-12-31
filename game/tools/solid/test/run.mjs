// node run.mjs <game dir> <script.mjs> [args]   Bundles the game's own files and runs the script in node, no browser
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const game = path.resolve(process.argv[2]), script = path.resolve(process.argv[3]);
const { rolldown } = await import(pathToFileURL(game + '/node_modules/rolldown/dist/index.mjs'));
const out = `/tmp/sim-${process.pid}.mjs`;
process.env.GAME = game; globalThis.onmessage = null; globalThis.postMessage = (o) => globalThis.gotCell?.(o);
globalThis.matchMedia ??= () => ({ matches: false }); globalThis.addEventListener ??= () => {}; globalThis.window ??= globalThis;
const b = await rolldown({ input: script, platform: 'node', plugins: [{ name: 'm', transform(c, id) { if (/bus-model\.js$/.test(id)) { const a = '{ low, night, W, H }) {'; if (!c.includes(a)) throw 1; return c.replace(a, a + " { const l = [[new T.BoxGeometry(), new T.MeshBasicMaterial()]]; return { body: l, mid: l, glass: l, leafA: l, leafB: l, paneA: l, paneB: l, wheel: l, far: l, steer: l }; }"); } } }, ...(process.env.ALLBUS ? [{ name: 'n', transform(c, id) { if (/city.buses\.js$/.test(id)) { if (!c.includes('NEAR = low ? 170 : 330')) throw 1; return c.replace('NEAR = low ? 170 : 330', 'NEAR = 1e9'); } } }] : [])], resolve: { modules: [game + '/node_modules'], alias: { G: game + '/src' } }, transform: { define: { 'import.meta.env.VITE_DATA': 'undefined', 'import.meta.env.BASE_URL': '"/"' } }, logLevel: 'silent' });
await b.write({ file: out, format: 'esm', codeSplitting: false }); try { await import(pathToFileURL(out)); } finally { fs.unlinkSync(out); }
