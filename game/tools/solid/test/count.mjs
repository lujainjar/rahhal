// how many pairs of vehicles are inside each other. argv: seconds, low, places
import { world, reseed } from './world.mjs';
const SEC = +(process.env.SEC ?? 60), low = process.env.LOW === '1', M = 0.05, dt = 1 / 30;
const dp = (a, b) => { let least = 9; for (let i = 0; i < 4; i++) { const f = (i < 2 ? a.yaw : b.yaw) + (i & 1) * Math.PI / 2, x = Math.sin(f), z = Math.cos(f), h = (q) => Math.abs(Math.sin(q.yaw) * x + Math.cos(q.yaw) * z) * q.hl + Math.abs(Math.cos(q.yaw) * x - Math.sin(q.yaw) * z) * q.hw, d = h(a) + h(b) - Math.abs((a.x - b.x) * x + (a.z - b.z) * z); if (d <= 0) return 0; least = Math.min(least, d); } return least; };
const parts = (v) => (v.r?.ways ? w.buses.shapes?.[v.r.brt ? 'brt' : 'city']?.parts?.(v) : null) ?? [v];
const deep = (a, b) => { let m = 0; for (const p of parts(a)) for (const q of parts(b)) m = Math.max(m, dp(p, q)); return m; };
const w = await world({ low }), { life, buses, cam, geo, city } = w, all = { 'Husseini Mosque': [667, -22], 'Omar Matar': [-900, 330], 'Ras al-Ain': [-353, 445], 'Rainbow Street': [-388, -62], 'Princess Basma': [-2877, -190] };
if (process.env.EXTRA) Object.assign(all, JSON.parse(process.env.EXTRA));
let idn = 0; const only = process.env.ONLY?.split(','), sum = {}; const tot = { frames: 0 };
for (const [name, [x, z]] of Object.entries(all)) { if (only && !only.some((o) => name.startsWith(o))) continue;
  reseed(+(process.env.SEED ?? 7)); await w.load(x, z, low ? 160 : 270); const P = { x, z, y: geo.foot(x, z), speed: 0 }; cam.position.set(x, P.y + 30, z - 20); cam.lookAt(x, P.y, z + 30); cam.updateMatrixWorld();
  const why = {}; let dist = 0; const seen = new Map(), n = { cars: 0, buses: 0, bad: 0, frames: 0 }, kinds = {}, H = {}; let mine = 0, pin = 0, worst = 0, ms = 0, moved = 0, lastN = new Map(), stops = 0, stand = 0, gone = 0, prev = new Set(), jumps = 0, maxJam = 0;
  for (let i = 0; i < SEC * 30; i++) {
    geo.lights.t += dt; const t0 = performance.now(); life.update(dt, P, cam); buses.update(dt, P, cam); ms += performance.now() - t0; if (i % 60 === 0) await 0;
    const inC = (c) => Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < 70;
    for (const c of [...life.cars, ...buses.near]) { const l = lastN.get(c); if (l && i > 300) { if (l.v - c.v > 1.2) stops++; const j = Math.hypot(c.x - l.x, c.z - l.z); if (j > Math.max(1.0, l.v * dt * 3) && j) jumps++; } dist += c.v * dt; if (c.v < 0.3 && !c.red && !(c.hold > 0) && i > 300) { stand++; const q = c.w ? 'BUS' + (c.back ? 'back' : '') : c.back ? 'back' : c.rest > 0 ? 'rest' : c.by ? (c.by.w ? (c.by.hold > 0 ? 'by bus at stop' : 'by bus') : c.by.back ? 'by backing' : c.by.rest > 0 ? 'by rest' : c.by.red ? 'by red' : life.cars.includes(c.by) ? (c.by.by === c ? 'by each other' : 'by car') : life.extra.includes(c.by) ? 'by loose' : c.by.src === undefined && !c.by.r ? 'by parked' : 'by ?') : 'nobody'; why[q] = (why[q] ?? 0) + 1; } if (i > 300) moved++; lastN.set(c, { v: c.v, x: c.x, z: c.z, i }); c.T = c.v < 0.3 ? (c.T ?? 0) + dt : 0; maxJam = Math.max(maxJam, c.T); }
    const now = new Set(life.cars); for (const c of prev) if (!now.has(c) && inC(c) && i > 300) gone++; prev = now;
    if (i < 300 || i % 3) continue; n.frames++; n.cars += life.cars.length; n.buses += buses.near.length;
    const V = [...life.cars.map((c) => ['car', c]), ...buses.near.map((c) => ['bus', c]), ...life.extra.map((c) => ['loose', c])];
    for (let a = 0; a < V.length; a++) { const [ka, A] = V[a]; if (ka !== 'loose') for (const q of city.parkedNear(A.x, A.z, 11)) if (Math.abs(q.y - A.y) < 2) hit(ka + '-parked', A, q); for (let b = a + 1; b < V.length; b++) { const [kb, B] = V[b]; if (Math.abs(A.x - B.x) < 20 && Math.abs(A.z - B.z) < 20 && Math.abs(A.y - B.y) < 2) hit([ka, kb].sort().join('-'), A, B); } }
    for (const p of life.people) if (!p.goto) for (const [, c] of V) { const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) < 7 && Math.abs(dz) < 7 && Math.abs(p.y - c.y) < 2) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); if (Math.abs(dx * s + dz * q) < c.hl && Math.abs(dx * q - dz * s) < c.hw) pin++; } }
    for (const [, c] of V) { const dx = P.x - c.x, dz = P.z - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw); if (Math.abs(P.y - c.y) < 2 && Math.abs(dx * s + dz * q) < c.hl + 0.2 && Math.abs(dx * q - dz * s) < c.hw + 0.2) mine++; }
    function hit(k, A, B) { const d = deep(A, B); if (d > M) { (kinds[k] ??= { frames: 0, pairs: new Set(), deep: 0 }); const o = kinds[k]; A.$ ??= ++idn; B.$ ??= ++idn; o.frames++; o.pairs.add(A.$ + ':' + B.$); if (d > o.deep) { o.deep = d; o.at = [Math.round(A.x), Math.round(A.z), 'cos', +Math.cos(A.yaw - B.yaw).toFixed(2), 'v', +A.v?.toFixed(1), +(B.v ?? 0).toFixed(1), 't', (i / 30) | 0]; } } }
  }
  const pk = pin / n.frames; const k = Object.fromEntries(Object.entries(kinds).map(([k, o]) => [k, `${o.pairs.size} pairs, ${(o.frames / n.frames).toFixed(2)}/picture, deep ${o.deep.toFixed(2)} ${o.at.join(' ')}`]));
  console.log(`${name}: cars ${(n.cars / n.frames).toFixed(0)} buses ${(n.buses / n.frames).toFixed(0)} | hard stops ${stops}, vanished near ${gone}, jumps ${jumps}, standing not at red ${(100 * stand / moved).toFixed(0)}%, longest standing ${maxJam.toFixed(0)} s, ${(ms / SEC / 30).toFixed(2)} ms, people in vehicles ${pk.toFixed(3)}/picture, over the player ${mine}, mean ${(dist / (SEC * dt * 30) / (n.cars / n.frames)).toFixed(1)} m/s`, JSON.stringify(Object.fromEntries(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => [k, +(100 * v / moved).toFixed(1)]))), JSON.stringify(life.solid?.stats ?? ''), k); for (const [q, o] of Object.entries(kinds)) tot[q] = (tot[q] ?? 0) + o.pairs.size;
}
console.log('TOTAL pairs', tot); process.exit(0);

