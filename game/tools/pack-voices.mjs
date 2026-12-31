// Puts the voice recordings of a BUILT page together: one file for each person, and one more for the lines said to a woman.
//   node tools/pack-voices.mjs <built page>/voice        never run it on public/voice
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { recordings, moreRecordings } from '../src/story/flat.js';
const talks = JSON.parse(fs.readFileSync(new URL('../content/talks.json', import.meta.url), 'utf8'));
const dir = process.argv[2].replace(/\/$/, '') + '/', read = (f) => JSON.parse(fs.readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
if (/public\/voice\/$/.test(dir)) throw new Error('This would delete the recordings themselves');
const list = JSON.parse(fs.readFileSync(dir + 'list.json', 'utf8')), groups = {}; list._packs = {};
for (const l of ['voice-lines.json', 'gang-lines.json', 'opening-lines.json', 'story-lines.json'].flatMap(read)) for (const id of [l.id, l.id + '-f']) if (list[id]) (groups[(l.by ?? l.who) + (id === l.id ? '' : '-f')] ??= []).push(id);
for (const r of [...recordings(talks), ...moreRecordings(read('more.json'))]) if (list[r.id]) (groups[(r.by ?? r.who) + (r.id.endsWith('-f') && !r.by ? '-f' : '')] ??= []).push(r.id);
for (const [g, ids] of Object.entries(groups)) {
  let at = 0; const parts = ids.map((id) => { const b = fs.readFileSync(`${dir}${id}.mp3`); list._packs[id] = [`${g}.bin`, at, b.length]; at += b.length; return b; }), all = Buffer.concat(parts), v = createHash('sha1').update(all).digest('hex').slice(0, 8);
  fs.writeFileSync(`${dir}${g}.bin`, all); for (const id of ids) { list._packs[id][0] = `${g}.bin?${v}`; fs.rmSync(`${dir}${id}.mp3`); }
}
fs.writeFileSync(dir + 'list.json', JSON.stringify(list));
