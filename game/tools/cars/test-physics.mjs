// node tools/cars/test-physics.mjs : does every car drive like the real kind? Speeds, brakes, bends, hills and hits, without a browser.
import fs from 'node:fs';
import { Body, specOf, clash, wall } from '../../src/drive/physics.js';
// the table is read as text, because cars.js also loads three.js
const src = fs.readFileSync(new URL('../../src/city/cars.js', import.meta.url), 'utf8'), all = eval(`(${src.match(/export const CARS_ = (\{[\s\S]*?\n\});/)[1]})`);
const dim = { wide: 0.9, long: 2.25, high: 1.45, axles: [1.35, -1.35], R: 0.32 }, flat = { floor: () => 0, road: () => 1 }; let bad = 0;
const ok = (t, what) => { if (!t) { bad++; console.log('  WRONG:', what); } };
const rows = [];
for (const k of Object.keys(all)) for (const hz of [60, 25]) {
  const S = specOf(all, k), h = 1 / hz, go = (o, c, n) => { for (let i = 0; i < n * hz; i++) o.step(h, c, flat); }, make = (v = 0) => Object.assign(new Body(S, dim, { x: 0, z: 0, vz: v }), { u: v });
  let a = make(), t = 0; while (a.u < 27.78 && t < 40) { a.step(h, { gas: 1, steer: 0, hand: 0 }, flat); t += h; } const t100 = t; go(a, { gas: 1, steer: 0, hand: 0 }, 70); const top = a.u * 3.6;
  const b = make(27.78), z0 = b.z; t = 0; while (b.u > 0.3 && t < 12) { b.step(h, { gas: -1, steer: 0, hand: 0 }, flat); t += h; } const stop = b.z - z0;
  const c = make(5); let turn = 0; for (let i = 0; i < 12 * hz; i++) { const y = c.yaw; c.step(h, { gas: c.u < 4 ? 0.4 : 0, steer: 1, hand: 0 }, flat); turn += c.yaw - y; } const circle = (2 * 4 * 12) / turn;
  const d = make(22); let lat = 0, slip = 0; for (let i = 0; i < 4 * hz; i++) { d.step(h, { gas: 0.35, steer: 1, hand: 0 }, flat); if (i > hz) { lat = Math.max(lat, Math.abs(d.ay)); slip = Math.max(slip, Math.abs(Math.atan2(d.s, d.u))); } }
  const e = make(16); for (let i = 0; i < 1.2 * hz; i++) e.step(h, { gas: 0, steer: 1, hand: 1 }, flat); const drift = Math.abs(Math.atan2(e.s, e.u));
  const w = make(30); w.w = 0.6; go(w, { gas: 0.3, steer: 0, hand: 0 }, 4); // a knock at speed must calm down
  rows.push({ car: k, hz, '0-100 s': +t100.toFixed(1), real: S.t100, 'top km/h': Math.round(top), said: S.top, 'stop from 100, m': Math.round(stop), 'circle, m': +circle.toFixed(1), 'bend g': +(lat / 9.81).toFixed(2), 'slide deg': Math.round(slip * 57), 'handbrake deg': Math.round(drift * 57) });
  ok(Math.abs(t100 - S.t100) < 0.6, `${k} 0-100 ${t100}`); ok(Math.abs(top - S.top) < 9, `${k} top ${top}`); ok(stop > 30 && stop < 60, `${k} stops in ${stop}`); ok(circle > 6 && circle < 14, `${k} circle ${circle}`); ok(slip < 0.45, `${k} spins in a bend`); ok(drift > 0.2, `${k} no handbrake turn`); ok(Math.abs(w.w) < 0.08, `${k} does not calm down ${w.w}`); ok(c.yaw > 0, `${k} left is left`);
  const r = make(); go(r, { gas: -1, steer: 0, hand: 0 }, 6); ok(r.u < -5 && r.u > -13, `${k} reverse ${r.u}`);
  const hill = { floor: (x, z) => z * 0.22, road: () => 1 }, up = make(); for (let i = 0; i < 8 * hz; i++) up.step(h, { gas: 1, steer: 0, hand: 0 }, hill); ok(up.u > 6, `${k} cannot climb 22 %: ${up.u}`);
  const park = make(); for (let i = 0; i < 6 * hz; i++) park.step(h, { gas: 0, steer: 0, hand: 0 }, hill); ok(Math.abs(park.z) < 0.7, `${k} rolls away on a hill ${park.z}`);
}
console.table(rows.filter((r) => r.hz === 60)); 
{ // hits
  const S = specOf(all, 'saloon'), p = new Body(S, dim, { x: 0, z: 0, vz: 15 }), q = new Body(S, dim, { x: 0.5, z: 4.4 }), E0 = 0.5 * S.mass * 225, h = clash(p, q); const E1 = 0.5 * S.mass * (p.v ** 2 + q.v ** 2) + 0.5 * p.I * (p.w ** 2 + q.w ** 2);
  ok(h?.v > 14 && q.vz > 5 && E1 <= E0, `crash ${JSON.stringify(h)} ${E1 / E0}`); ok(!clash(p, new Body(S, dim, { x: 5, z: 0 })), 'cars far apart hit');
  const o = new Body(S, dim, { x: 0, z: 0, vz: 12 }); const v = wall(o, 0.6, 2.25, 0, -1, 0.1); ok(v > 11 && o.vz < 6, `wall ${v} ${o.vz}`);
}
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
