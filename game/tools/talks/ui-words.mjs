// Finds the English words the player can see on the screen, for content/ui-ar.json. Run inside game/: node tools/talks/ui-words.mjs [all]
// It reads the text pieces in src/, index.html and the content files. Prints what has no Arabic yet (all: everything it found).
import fs from 'node:fs'; import path from 'node:path'; import { parseAst } from 'vite';
const files = []; (function go(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name).replaceAll('\\', '/'); if (f.isDirectory()) { if (!/src\/intro$/.test(p)) go(p); } else if (/\.js$/.test(p)) files.push(p); } })('src');
const found = new Map(), put = (s, f) => { s = s.replace(/\s+/g, ' ').trim(); if (!s || !/[A-Za-z]{2}/.test(s)) return; (found.get(s) ?? found.set(s, new Set()).get(s)).add(f); };
const looks = (s) => /[A-Za-z]{2}/.test(s) && !/[;{}<>=]|\/\/|https?:|\.(js|json|glb|bin|webp|mp3|jpg)|^#|^[a-z][\w-]*$|^[a-z]+([A-Z][a-z]+)+$|px|vec[234]|texture2D|^\.|gl_|\b(sans-serif|rgba?|hsla?)\b|^(Key|Digit|Arrow|Shift|Control|Alt|Meta|Num)[A-Z0-9]|^Bip01|^[MLR][A-Z]|^\(|translate|^M ?-?\d|uniform|attribute|varying|varying|float|localStorage|application\/|^[\w-]+:[\w-]|^[a-z-]+ [a-z-]+$/.test(s) && (/^[A-Z0-9"“‘(+$]/.test(s) || /[a-z] [a-z]/.test(s) || /\{\}/.test(s));
for (const f of files) {
  const visit = (n, up) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => visit(x, up)); return; }
    if (n.type === 'ImportDeclaration' || n.type === 'ThrowStatement') return; if (n.type === 'CallExpression' && /^(console|warn)/.test(n.callee.object?.name ?? '')) return;
    if (n.type === 'Property' && n.key?.type === 'Literal') { visit(n.value, n); return; } if (n.type === 'BinaryExpression' && /^[=!]=/.test(n.operator)) { return; }
    if (n.type === 'Literal' && typeof n.value === 'string') { if (looks(n.value)) put(n.value, f); return; }
    if (n.type === 'TemplateLiteral') { const s = n.quasis.map((q) => q.value.cooked).join('{}'); if (looks(s.replaceAll('{}', '0')) && /[A-Za-z]{2}/.test(s.replaceAll('{}', ''))) put(s, f); n.expressions.forEach((x) => visit(x, n)); return; }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') visit(n[k], n); };
  visit(parseAst(fs.readFileSync(f, 'utf8')), null);
}
const html = fs.readFileSync('index.html', 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ''); for (const m of html.matchAll(/>([^<>]+)</g)) put(m[1].replace(/&amp;/g, '&').replace(/&copy;/g, '©'), 'index.html');
fs.writeFileSync(process.argv[3] ?? '.cache-words.json', JSON.stringify([...found].map(([s, f]) => [s, [...f].join()]), null, 0)); console.log(found.size);
