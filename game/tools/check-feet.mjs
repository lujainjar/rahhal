// Walks people over real stairways and steep streets and measures every point of their soles against the triangles that are drawn.
// node tools/check-feet.mjs [places, e.g. 0-5 or 1,12] [who, e.g. man,kid] [old]     places 0-11 stairways, 12-23 streets. `old`: without the feet
// deep: how far a sole is in the stone; gap: air under a foot that carries the body; jerk: how much a knee jumps between two pictures (95% of them stay under it); all in cm
// node tools/check-feet.mjs all      everything, on 4 cores, in about 2 minutes; prints only what is wrong and ends with "bad 0". Run it after a change to streets, stairs or ground heights
// FPS=15 before it: for a slow phone
import { spawn } from 'node:child_process';
if (process.argv[2] === 'all') {
  const run = (a) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, [process.argv[1], a], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (d) => (o += d)); c.on('close', (e) => ok([o, e])); });
  const r = await Promise.all([0, 1, 2, 3].map((k) => run(Array.from({ length: 6 }, (_, i) => i * 4 + k).join()))); let n = 0, m = 0;
  for (const [o, e] of r) for (const l of o.split('\n')) { if (/pictures/.test(l)) m++; if (/ BAD/.test(l)) { n++; console.log(l); } } const dead = r.filter(([, e]) => e).length;
  console.log(`${m} walks, bad ${n}${dead ? `, ${dead} parts stopped with an error` : ''}`); process.exit(n || dead ? 1 : 0);
}
const { cell, geo } = await import('./feet/city.mjs'); const { stairways, streets } = await import('./feet/places.mjs'); const { walk, bones, many, surface, settle } = await import('./feet/walk.mjs');
const P = [...stairways(), ...streets()], [a = '0-23', w = '', old] = process.argv.slice(2), n = a.includes('-') ? P.map((_, i) => i).slice(+a.split('-')[0], +a.split('-')[1] + 1) : a.split(',').map(Number);
const WHO = { man: ['main-man', 1.6], run: ['main-man', 5.2], lady: ['main-woman', 1.6], dana: ['dana', 1.2], kid: ['zaid-kid', 1.1] }, cm = (v) => (v * 100).toFixed(1).padStart(5), got = {}; let bad = 0;
for (const i of n) {
  const p = P[i], S = geo.meta.cell; await cell(Math.floor(p.x / S), Math.floor(p.z / S)); settle(p.x, p.z); const top = surface(p.line), back = [...p.line].reverse();
  for (const k of w && w !== 'all' ? w.split(',') : Object.keys(WHO)) { const [m, v] = WHO[k], q = (got[k] ??= await (m.startsWith('main') ? bones(m) : many(m, { pace: k === 'kid' ? 1 : 1.3 })));
    for (const [d, l] of [['a', p.line], ['b', back]]) { q.on = !old; const r = walk(q, l, v, top, { fps: +(process.env.FPS ?? 30) }), J = r.J.sort((a, b) => a - b)[(r.J.length * 0.95) | 0], no = (r.nd ?? 0) > r.n * 0.03 || (r.ng ?? 0) > r.n * 0.03; if (no) bad++; console.log(String(i).padStart(2), i < 12 ? 'stairs' : 'street', k.padEnd(5), d, geo.foot(...l[0]) < geo.foot(...l.at(-1)) ? 'up  ' : 'down', 'deep', cm(r.deep), 'gap', cm(r.gap), `pictures ${r.n}, deep over 3: ${r.nd ?? 0}, gap over 5: ${r.ng ?? 0}`.padEnd(48), 'jerk', cm(r.jerk), cm(J), no ? 'BAD ' + r.where + ' | ' + r.gapAt : ''); } }
}
console.log('bad', bad);
