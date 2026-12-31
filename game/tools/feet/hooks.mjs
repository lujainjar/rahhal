// Lets node read the game's own files: finds three, reads .json like Vite does, and knows import.meta.env.
import { registerHooks } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const GAME = [path.resolve(here, '../..'), path.resolve(here, '../../../../../rahhal/game')].find((d) => fs.existsSync(path.join(d, 'node_modules/three'))), PUBLIC = path.join(GAME, 'public') + '/';
const from = pathToFileURL(path.join(GAME, 'package.json')).href;
globalThis.self ??= globalThis; globalThis.ProgressEvent ??= class {}; globalThis.ENV = { BASE_URL: PUBLIC };
globalThis.fetch = async (u) => { u = String(u); if (!/^[A-Za-z]:|^\//.test(u)) throw Error('not a file: ' + u); const b = fs.readFileSync(u); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
registerHooks({
  resolve(s, c, next) { return /^(three|n8ao)(\/|$)/.test(s) ? next(s, { ...c, parentURL: from }) : next(s, c); },
  load(u, c, next) {
    if (u.endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(fileURLToPath(u), 'utf8') };
    if (/\/src\/.*\.js$/.test(u)) return { format: 'module', shortCircuit: true, source: fs.readFileSync(fileURLToPath(u), 'utf8').replaceAll('import.meta.env', 'globalThis.ENV') };
    return next(u, c);
  },
});
