// Full harakat for every spoken line. Run inside game/:  node tools/harakat.mjs
// Writes content/say.json { recording id: { ar, say } } from content/harakat-words.json (word as written -> word with harakat),
// and lists words that are new or still have a letter without a mark. Run it again whenever lines change.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { recordings, moreRecordings } from '../src/story/flat.js';
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url)), json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const words = json('content/harakat-words.json'), lines = ['voice', 'gang', 'opening', 'story'].flatMap((f) => json(`content/${f}-lines.json`)).flatMap((l) => (l.arF ? [l, { ...l, id: `${l.id}-f`, ar: l.arF }] : [l])).concat(recordings(json('content/talks.json')), moreRecordings(json('content/more.json')));

// letters that may stay bare: alif, long waw and ya, the silent lam of the article, a final ta marbuta
function bare(word) {
  const t = [...word.matchAll(/([\u0621-\u064a])([\u064b-\u0652\u0670]*)/g)].map((m) => [m[1], m[2]]);
  return t.some(([c, m], i) => {
    const [pc, pm] = t[i - 1] ?? ['', ''];
    if (m || 'اىآ'.includes(c)) return false;
    if (c === 'و' && (pm.includes('\u064f') || pc === 'و' || (i === t.length - 2 && t.at(-1)[0] === 'ا'))) return false;
    if (c === 'ي' && pm.includes('\u0650')) return false;
    if (c === 'ل' && (pc === 'ا' || pc === 'ل') && t[i + 1]?.[1].includes('\u0651')) return false;
    return !(c === 'ة' && i === t.length - 1);
  });
}

const say = {}, unknown = new Set(), gaps = new Set();
for (const l of lines) say[l.id] = { ar: l.ar, say: l.ar.replace(/[\u0621-\u0652\u0670]+/g, (w) => {
  const v = words[w];
  if (!/[\u0621-\u064a]/.test(w)) return w;
  if (!v) unknown.add(w); else if (bare(v)) gaps.add(v);
  return v ?? w;
}) };
fs.writeFileSync(at('content/say.json'), JSON.stringify(say, null, 1));
console.log(`${lines.length} recordings, ${Object.values(say).reduce((n, s) => n + s.say.length, 0)} characters with harakat.`);
if (unknown.size) console.log(`${unknown.size} words with no harakat yet (add them to content/harakat-words.json): ${[...unknown].join(' ')}`);
if (gaps.size) console.log(`Words with a letter still unmarked: ${[...gaps].join(' ')}`);
if (unknown.size || gaps.size) process.exitCode = 1;
