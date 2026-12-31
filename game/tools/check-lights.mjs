// The traffic lights: never green for two directions, poles on the pavement, enough of them where the story goes, and do cars, buses and people obey?
//   node tools/check-lights.mjs [public folder] [lights.json]     the map only, a few seconds. Run it after tools/lights.mjs
//   node tools/check-lights.mjs page [1-5] [phone]    in a hidden Chrome, the game must run: 45 seconds of traffic at one of the five places, or at all
//   node tools/check-lights.mjs look [1-5] [phone]    pictures by day and by night, red and green: pictures/lights/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), has = (a) => args.includes(a), phone = has('phone'), mode = has('page') ? 'page' : has('look') ? 'look' : 'map', only = +args.find((a) => /^[1-5]$/.test(a)) || 0;
let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'BAD ', t); };
// where to stand to see one: name, x, z, yaw, and the light (x, z of its junction)
export const LOOK = [
  ['Rainbow Street, where the game starts', -388.7, -54.7, 1.15, -330, -31],
  ['King Talal Street, beside the bus stop of the story', 646.1, -11.6, -0.16, 642, 29],
  ['Downtown, King Faisal Street and Al Hashimi Street', 703.3, -98.3, 0.7, 743, -79],
  ['Omar Matar Street, between bus 36 and the fast bus', -1060.3, 241.6, -2.06, -1099, 223],
  ['Abdali, King Al-Hussein Street', -1586.6, -1723.4, 0.93, -1545, -1694],
];
if (mode === 'map') {
  const here = path.dirname(fileURLToPath(import.meta.url)), pub = path.resolve(args[0] ?? path.join(here, '../public')) + '/', own = args[1] && path.resolve(args[1]);
  globalThis.fetch = async (u) => { const b = fs.readFileSync(own && /city\/lights\.json$/.test(u) ? own : u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
  const { Geo } = await import('../src/city/geo.js'), { GREEN, AMBER, RED } = await import('../src/city/lights.js'), geo = await new Geo(pub).open(), m = geo.meta, L = geo.lights; await geo.need(m.x0 * m.region, m.z0 * m.region, m.x1 * m.region, m.z1 * m.region);
  const list = JSON.parse(await fs.promises.readFile(own ?? pub + 'city/lights.json')).list, name = (j) => `${list[j.n].name ?? ''} ${Math.round(j.x)},${Math.round(j.z)}`, hyp = Math.hypot;
  // 1. one whole turn at every junction, ten times a second
  const two = [], man = [], dull = [], long = [];
  for (const j of L.junctions) {
    const seen = j.arms.map(() => new Set()), wait = j.arms.map(() => 0), most = j.arms.map(() => 0); L.t = 0;
    for (let t = 0; t < j.T * 2; t += 0.1) {
      L.t = t; const go = new Set();
      j.arms.forEach((a, i) => { const s = L.state(a), w = L.walk(a); seen[i].add(s); if (s !== RED) go.add(a.k); if (w && s !== RED) man.push(name(j)); if (w === 2 && L.since(a) > j.green[a.k] + 6) { L.t = t + a.w / 1.2 - 0.2; if (L.state(a) !== RED) man.push('too short ' + name(j)); L.t = t; } wait[i] = w === 2 ? 0 : wait[i] + 0.1; most[i] = Math.max(most[i], wait[i]); });
      if (go.size > 1) two.push(name(j));
    }
    if (seen.some((s) => ![GREEN, AMBER, RED].every((k) => s.has(k)))) dull.push(name(j)); if (Math.max(...most) > 49 || Math.max(...j.arms.map((a) => j.T - j.green[a.k])) > 58) long.push(`${name(j)} ${Math.max(...most).toFixed(0)} s`);
  }
  say(!two.length, `never green or yellow for two directions, ${L.junctions.length} junctions ${[...new Set(two)].slice(0, 5).join('; ')}`); say(!man.length, 'the green man only when the cars have red, and long enough to cross ' + [...new Set(man)].slice(0, 5).join('; ')); say(!dull.length, 'every light shows green, yellow and red ' + dull.slice(0, 5).join('; ')); say(!long.length, 'nobody waits long: people under 50 s, cars and buses under 58 s ' + long.slice(0, 5).join('; '));
  // 2. the poles
  const stops = JSON.parse(fs.readFileSync(pub + 'bus/stops.json')).filter((q) => q.w), off = [], posts = [];
  for (const a of L.arms) for (const [k, p] of [['pole', a.pole], ['across', a.far], ['people', a.man]]) if (p) {
    const s = geo.street(p.x, p.z), t = `${k} ${p.x},${p.z} `; if (s.d < 0.2) off.push(t + 'in a lane'); if (geo.inside(p.x, p.z)) off.push(t + 'in a house'); if (geo.onStair(p.x, p.z) !== null) off.push(t + 'on stairs'); if (posts.some((q) => hyp(q.x - p.x, q.z - p.z) < 0.85)) off.push(t + 'on another pole'); posts.push(p);
    if (stops.some((q) => { const x = p.x - q.x, z = p.z - q.z, u = Math.sin(q.t), v = Math.cos(q.t); return Math.abs(x * v - z * u) < q.w && Math.abs(x * u + z * v) < q.d; })) off.push(t + 'in a bus stop');
    if (p.len) for (const f of [0.35, 0.7, 1]) if (geo.inside(p.x + a.c * p.side * p.len * f, p.z - a.s * p.side * p.len * f)) off.push(t + 'arm in a house');
  }
  say(!off.length, `${posts.length} poles stand free on the pavement ${off.length} ${off.slice(0, 8).join('; ')}`);
  const own_ = L.junctions.filter((j) => list[j.n].name), none = own_.flatMap((j) => j.arms.filter((a) => !a.pole && !a.far).map(() => name(j))); say(own_.length >= 14 && !none.length, `${own_.length} places of our own list, each line with a light ${none.join('; ')}`);
  // 3. where the player is
  const near = (x, z, r) => L.junctions.filter((j) => hyp(j.x - x, j.z - z) < r), lines = JSON.parse(fs.readFileSync(pub + 'bus/lines.json')).routes;
  for (const [t, x, z, r, n] of [['Rainbow Street, start', -388, -62, 120, 1], ['Rainbow Street, tea room', 151, 84, 250, 2], ['Downtown, bus stop 411', 666, -21, 150, 3], ['Omar Matar, stop 514', -1078, 229, 120, 2], ['fast bus, stop 47', -353, 444, 120, 1], ['Abdali, the mall', -1725, -1511, 350, 3], ['Boulevard', -2080, -1605, 250, 2]]) { const l = near(x, z, r); say(l.length >= n, `${t}: ${l.length} within ${r} m, the nearest at ${Math.round(Math.min(...l.map((j) => hyp(j.x - x, j.z - z))))} m`); }
  { const w = lines.find((q) => String(q.no) === '36').ways[0], n = w.p.length / 2, x = [], z = [], S = []; for (let i = 0, a = 0, b = 0; i < n; i++) { x[i] = (a += w.p[i * 2]) / 10; z[i] = (b += w.p[i * 2 + 1]) / 10; S[i] = i ? S[i - 1] + hyp(x[i] - x[i - 1], z[i] - z[i - 1]) : 0; } const at = (k) => w.stops.find((q) => q[1] === k)[0], l = L.way({ x, z, S }).filter((q) => q[0] > at(411) && q[0] < at(514) + 60), slow = l.reduce((s, [, a]) => { const r = a.j.T - a.j.green[a.k]; return s + (r * r) / 2 / a.j.T; }, 0); say(l.length >= 4 && slow < 60, `bus 36 of the story passes ${l.length} lights and waits about ${Math.round(slow)} s in all`); }
  for (const [t, x, z, , X, Z] of LOOK) { const j = L.junctions.find((q) => hyp(q.x - X, q.z - Z) < 15), s = geo.street(x, z), free = (p) => { const d = hyp(p.x - x, p.z - z); for (let k = 0; k < d; k += 0.7) if (geo.inside(x + ((p.x - x) * k) / d, z + ((p.z - z) * k) / d)) return false; return true; }, see = j?.arms.some((a) => a.pole && Math.cos(a.h - Math.atan2(a.x - x, a.z - z)) > 0.75 && free(a.pole)); say(see && s.d > 0 && !geo.inside(x, z), `place to look, no house in the way: ${t}`); }
} else {
  const { open } = await import('../../../tools/browser.mjs'), dir = '../../pictures/lights/';
  const b = await open({ q: `?hero=man&time=day${phone ? '&low' : ''}&at=${LOOK[(only || 1) - 1].slice(1, 4)}`, w: phone ? 390 : 1280, h: phone ? 780 : 720, phone, ready: '!!window.world&&!!world.buses' });
  try {
    await b.ev(() => {
      const w = world; window.run = (s, d = 1 / 20, f) => { for (let i = 0; i < s / d; i++) { w.step(d); f?.(d); } };
      window.settle = async () => { const t = Date.now(); let u = 0; while (Date.now() - t < 25000 && u < 5) { run(0.05); if (!w.city.left && !w.city.stats.busy && w.life.ready) u++; await new Promise((r) => setTimeout(r, 8)); } };
      window.arms = (X, Z) => { const G = w.geo.lights, j = G.junctions.reduce((a, q) => (Math.hypot(q.x - X, q.z - Z) < Math.hypot(a.x - X, a.z - Z) ? q : a)); return j.arms; };
      // a bus of a line that passes here, 70 m before the light
      window.bus = (X, Z) => { const A = arms(X, Z), B = w.buses; for (const r of B.routes) for (const q of r.ways) for (const [s, a] of q.lights) if (A.includes(a) && s > 80) { const c = B.list.find((o) => o.r === r); Object.assign(c, { w: q, s: s - 70, v: 7, hold: 0, door: 0, pull: undefined, fresh: 1, jam: 0, next: q.stops.findIndex((o) => o[0] > s - 69) }); B.at(q, c.s, c); return r.no; } return null; };
      window.watch = (X, Z) => { // everybody who comes to a line here: stopped at red? went at green? or drove over it at red
        const G = w.geo.lights, A = G.near(X, Z, 90).filter((a) => !a.post), M = new Map(), o = { car: [0, 0, 0], bus: [0, 0, 0], people: [0, 0, 0], tones: [new Set(), new Set()], say: [] }, front = (c) => (c.fx !== undefined ? [c.fx, c.fz] : [c.x + Math.sin(c.yaw) * (c.hl ?? 5.5), c.z + Math.cos(c.yaw) * (c.hl ?? 5.5)]);
        const f = (d) => {
          for (const a of arms(X, Z)) { o.tones[0].add(G.state(a)); o.tones[1].add(G.walk(a)); }
          for (const [k, l] of [['car', w.life.cars], ['bus', w.buses.near]]) for (const c of l) {
            const [x, z] = front(c), m = M.get(c) ?? M.set(c, { f: new Map() }).get(c);
            for (const a of A) {
              const p = (x - a.x) * a.s + (z - a.z) * a.c, e = Math.abs((x - a.x) * a.c - (z - a.z) * a.s), was = m.f.get(a); m.f.delete(a); if (e > a.w / 2 + 0.3 || Math.sin(c.yaw) * a.s + Math.cos(c.yaw) * a.c < 0.8 || Math.abs(p) > 16) continue; m.f.set(a, p);
              const s = G.state(a), red = s === 2 && G.since(a) > a.j.green[a.k] + 3.6; if (p < 0 && c.v < 0.3 && c.red && s === 2 && m.stop !== a) { m.stop = a; o[k][0]++; }
              if (was < 0 && p >= 0) { if (red && c.v > 0.6 && !(c.fear > 0)) { o[k][2]++; o.say.push(`${k} at ${a.x},${a.z} ${G.since(a).toFixed(1)} s`); } else if (m.stop === a && s !== 2) o[k][1]++; }
            }
          }
          for (const p of w.life.people) { const m = M.get(p) ?? M.set(p, { d: 1 }).get(p), D = w.geo.street(p.x, p.z).d, a = A.find((a) => { const q = (p.x - a.x) * a.s + (p.z - a.z) * a.c, e = Math.abs((p.x - a.x) * a.c - (p.z - a.z) * a.s); return q > -3 && q < 7 && e < a.w / 2 + 1.5; }); if (a && p.red && !m.stop) { m.stop = 1; o.people[0]++; } if (a && m.d > 0 && D <= 0 && !p.flee && !p.down && !p.goto) { if (G.walk(a) === 0 && G.state(a) !== 2) { o.people[2]++; o.say.push(`person at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } else if (m.stop) o.people[1]++; } m.d = D; }
        }; return { o, f };
      };
    });
    const sum = { car: [0, 0, 0], bus: [0, 0, 0], people: [0, 0, 0] };
    for (const [i, [t, x, z, yaw, X, Z]] of LOOK.entries()) {
      if (only && only !== i + 1) continue; await b.ev(async (x, z, yaw) => { await world.go(x, z, yaw); await settle(); world.look(yaw, 0.04, 4); }, x, z, yaw);
      if (mode === 'look') {
        for (const time of ['Day', 'Night']) for (const [k, tone] of [['green', 0], ['red', 2]]) {
          await b.ev(async (time, k, X, Z, yaw) => { const w = world, G = w.geo.lights; w.setTime(time === 'Day' ? 'day' : 'night'); await settle(); const A = arms(X, Z), P = w.pos, a = A.filter((q) => (q.x - P.x) * q.s + (q.z - P.z) * q.c > 0).sort((p, q) => Math.hypot(p.x - P.x, p.z - P.z) - Math.hypot(q.x - P.x, q.z - P.z))[0]; for (let n = 0; n < 1400 && !(G.state(a) === k && G.since(a) > (k ? a.j.green[a.k] + 4 : 1.5)); n++) run(0.05); w.look(yaw, 0.04, 4); run(0.1); }, time, tone, X, Z, yaw);
          await b.ev("world.paint(1)"); await b.shot(`${dir}${phone ? 'phone' : 'computer'}-${i + 1}-${time.toLowerCase()}-${k}.jpg`);
        } console.log('pictures of', t); continue;
      }
      const no = await b.ev((X, Z) => bus(X, Z), X, Z); let r; await b.ev((X, Z) => { window.W = watch(X, Z); }, X, Z);
      for (let k = 0; k < 9; k++) r = await b.ev(() => { run(5, 1 / 20, W.f); const { o } = W; return { ...o, tones: o.tones.map((s) => [...s].sort()), cars: world.life.cars.length, all: world.life.people.length }; });
      for (const k in sum) r[k].forEach((v, n) => (sum[k][n] += v)); say(r.tones[0].length === 3 && r.car[2] + r.bus[2] + r.people[2] === 0, `${t}: colours ${r.tones[0].length}, stopped / went on / at red: cars ${r.car.join('/')}, buses ${r.bus.join('/')} (line ${no ?? 'none'}), people ${r.people.join('/')}; ${r.cars} cars and ${r.all} people here ${r.say.slice(0, 3).join('; ')}`);
    }
    if (mode === 'page' && !only) for (const k in sum) say(sum[k][0] > 0 && sum[k][1] > 0, `${k}: somebody stopped at red and went on later`);
    const e = b.errors().filter((q) => /^ERROR/.test(q)); say(!e.length, 'no errors ' + e.join('; ').slice(0, 600));
  } catch (e) { say(false, String(e).slice(0, 700)); } finally { await b.close(); }
}
console.log(bad ? `NOT GOOD: ${bad}` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
