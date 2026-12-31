// Puts the lines for solid vehicles into the files of others: city.js, life.js, ground.js, police.js, kit.js, tools/lights.mjs, tools/check-lights.mjs.
// tools/bus/join.mjs runs this by itself. Alone, in game/:   node tools/solid/join.mjs [only this file]
// Lines that are in already are skipped. It writes nothing if one old line is not found once: then somebody changed it, and it says where.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '../..'), all = JSON.parse(fs.readFileSync(path.join(here, 'edits.json'))), only = process.argv[2], done = []; let bad = 0;
for (const [f, l] of Object.entries(all)) { if (only && !f.endsWith(only)) continue; let s = fs.readFileSync(path.join(game, f), 'utf8').replace(/\r/g, ''), n = 0, had = 0;
  for (const [a, b] of l) { if (s.split(b).length === 2 && (b.includes(a) || !s.includes(a))) { had++; continue; } if (s.split(a).length !== 2) { bad++; console.log('NOT FOUND ONCE in', f, ':', a.slice(0, 160)); continue; } s = s.split(a).join(b); n++; }
  done.push([f, s]); console.log(f, 'new', n, 'in already', had); }
if (bad) { console.log('STOPPED, nothing written'); process.exit(1); } for (const [f, s] of done) fs.writeFileSync(path.join(game, f), s); console.log('DONE');
