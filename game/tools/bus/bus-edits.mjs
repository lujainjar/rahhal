// The bus lines for the shared files main.js and life.js, as small old/new edits. node tools/bus/bus-edits.mjs [path to rahhal/game]
// Safe to run again: an edit that is already in is skipped; one whose old text is not there exactly once is reported and nothing is written.
import fs from 'node:fs'; import path from 'node:path';
const game = path.resolve(process.argv[2] ?? '.');
const EDITS = {
  'src/city/main.js': [
    ["const b = geo.inside(x, z); if (b) return y < topOf(b, x, z) + 0.4; if (y < geo.floor(x, z) + 0.2) return true;", "if (walk && buses.lanes.blocks(pos, x, y, z)) return true; const b = geo.inside(x, z); if (b) return y < topOf(b, x, z) + 0.4; if (y < geo.floor(x, z) + 0.2) return true;"],
    ["mixer.update(0); body.pose(me);\n  if (old) {", "{ const m = move, o = me; m?.after.push(() => buses.sit(o, m)); } mixer.update(0); body.pose(me);\n  if (old) {"],
  ],
  'src/city/life.js': (await import(path.join(game, 'tools/life-lines.mjs'))).default,
};
let bad = 0; const out = {};
for (const [f, list] of Object.entries(EDITS)) { let s = fs.readFileSync(path.join(game, f), 'utf8').replace(/\r\n/g, '\n'), n = 0; for (const [a, b] of list) { if (s.includes(b)) continue; if (s.split(a).length !== 2) { bad++; console.log('NOT FOUND ONCE', f, a.slice(0, 90)); continue; } s = s.replace(a, () => b); n++; } out[f] = s; console.log(f, n, 'edits'); }
// The story's rides (src/story/index.js) are films since 31 December 2026 and hold their own bus lines.
// Arabic for the texts and names of the bus rides
const AR = { 'Get on {} ({} JOD)': 'اركب{|ي} {} ({} دينار)', 'Wait for the fast bus {}': 'استن{ّى|ّي} الباص السريع {}', 'Wait for bus {}': 'استن{ّى|ّي} باص {}', 'Bus Rapid Transport': 'مسار الباص السريع', 'Al Mahatta Terminal': 'مجمع المحطة', 'K.Talal St': 'شارع الملك طلال' };
{ const f = 'content/ui-ar.json', raw = fs.readFileSync(path.join(game, f), 'utf8'), U = JSON.parse(raw), add = Object.entries(AR).filter(([k]) => !(k in U)); if (add.length) out[f] = raw.replace(/\s*\}\s*$/, add.map(([k, v]) => `,\n ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join('') + '\n}\n'); console.log(f, add.length, 'words'); }
if (bad) process.exit(1); for (const f in out) fs.writeFileSync(path.join(game, f), out[f]);
