// One command after unzipping the bus files, and again after ANY change to streets, houses or ground heights:   node tools/bus/join.mjs
// 1 the lines in main.js, story/index.js and life.js (skipped when they are in), then the lines for solid vehicles   2 every stop on the ground again   3 room for the raised stations   4 both directions a little apart   5 traffic lights and poles round them
import { spawnSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const env = { ...process.env }; delete env.OUT; delete env.PUB; // other tools use these names too
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '../..');
for (const [f, ...a] of [['bus/bus-edits.mjs', game], ['solid/join.mjs'], ['bus/3-stop-heights.mjs'], ['bus/6-stations.mjs'], ['bus/7-apart.mjs'], ['lights.mjs']]) { console.log('==', f); const r = spawnSync(process.execPath, [path.join(here, '..', f), ...a], { cwd: game, stdio: 'inherit', env }); if (r.status) { console.log('STOPPED at', f); process.exit(1); } }
console.log('ALL DONE. Now: node tools/check-buses.mjs bus, and node tools/check-buses.mjs fast phone woman');
