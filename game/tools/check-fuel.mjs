// Can a car get from the street to every pump of every station, and is the yard free? node tools/check-fuel.mjs
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const G = fileURLToPath(new URL('..', import.meta.url)); globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo } = await import(G + 'src/city/geo.js'), geo = await new Geo(G + 'public/').open(), stops = JSON.parse(fs.readFileSync(G + 'public/bus/stops.json')); let bad = 0, pumps = 0, worst = 0, houses = 0;
const say = (q, t) => { bad++; console.log(`station ${q.id} at ${Math.round(q.x)}, ${Math.round(q.z)}: ${t}`); };
for (const q of geo.pads) {
  await geo.need(q.x - 80, q.z - 80, q.x + 80, q.z + 80); const P = (a, b) => [q.x + a * q.c + b * q.s, q.z - a * q.s + b * q.c];
  for (const d of q.islands) for (const px of q.pumps) for (const side of [2.2, -2.2]) { // in from both ends of the front, then along the pumps
    pumps++; const z = -d + side; let ok = false, why = '';
    for (const e of [1, -1]) { const x0 = e * (q.w / 2 - 2.6), way = [[x0, 1.8], [x0, z], [px, z]]; let last = null, step = 0, hit = false; for (let k = 0; k < 2; k++) { const [a, b] = way[k], [c, f] = way[k + 1], n = Math.ceil(Math.hypot(c - a, f - b) / 0.5); for (let i = 0; i <= n; i++) { const [x, y] = P(a + ((c - a) * i) / n, b + ((f - b) * i) / n), h = geo.foot(x, y); if (geo.wallDist(x, y, 1) < 0.95) hit = true; if (last !== null) step = Math.max(step, Math.abs(h - last)); last = h; } }
      if (!hit && step < 0.4) { ok = true; worst = Math.max(worst, step); } else why = hit ? 'a house in the way' : `a step of ${step.toFixed(2)} m`; }
    if (!ok) say(q, why);
  }
  for (let a = -q.w / 2 + 0.6; a < q.w / 2 - 0.5; a += 1.5) for (let b = -0.8; b > -q.d + 0.5; b -= 1.5) if (geo.inside(...P(a, b))) { houses++; say(q, 'a house in the yard'); a = 99; break; }
  for (const s of stops) if (geo.pad(s.x, s.z)?.q === q && geo.pad(s.x, s.z).b < 0) say(q, 'a bus stop in the yard');
}
console.log(geo.pads.length, 'stations,', pumps, 'places to fill. Biggest step on the way in', worst.toFixed(2), 'm per half metre. TROUBLE', bad); process.exitCode = bad ? 1 : 0;
