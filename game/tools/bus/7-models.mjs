// The Blender buses: takes brt.glb and city.glb, copies them to public/bus/ and writes their places (seats, doors, driver, signs) to public/bus/places.json, so that the
// game knows the buses before the big files are there.   node tools/bus/7-models.mjs <folder with the .glb files>       Names of the places: BUS-MODEL.md
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/bus/'), from = process.argv[2] ?? pub, out = {}, r = (v) => +v.toFixed(3);
const FIX = { brt: { H: 6, W: 1.275, axles: [3.3, -2.6], wheelX: 1.1 }, city: { H: 4.635, W: 1.175, axles: [2.05, -2.35], wheelX: 1.0 } }; // what the models have no mark for
for (const k of ['brt', 'city']) {
  const b = fs.readFileSync(path.join(from, k + '.glb')), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), at = {}; for (const o of j.nodes) at[o.name] = o;
  for (const n of ['body', 'glass', 'leaf', 'leaf_glass', 'wheel', 'far']) if (at[n]?.mesh === undefined) throw Error(`${k}: no object ${n}`);
  const P = (n) => { const o = at[n]; if (!o) throw Error(`${k}: no place ${n}`); const [x, y, z] = o.translation ?? [0, 0, 0], [a, b_, c, d] = o.rotation ?? [0, 0, 0, 1]; return { x: r(x), y: r(y), z: r(z), yaw: r(Math.atan2(2 * (a * c + b_ * d), 1 - 2 * (a * a + b_ * b_))), tilt: r(2 * Math.atan2(a, d)) }; }, spot = (n) => { const { tilt, ...q } = P(n); return q; };
  const me = spot('seat_me'), him = spot('seat_him'), seat = (q, more) => ({ x: q.x, y: q.y, z: q.z, side: Math.sign(q.x) || 1, window: Math.abs(q.x) > 0.7, ...more }), seats = [seat(me, { pair: 1 }), seat(him, { pair: 1 })];
  for (const n of Object.keys(at).filter((n) => /^seat_\d+$/.test(n)).sort()) { const q = spot(n); seats.push(seat(q, q.x > 0 && q.z > me.z + 0.3 && q.z < me.z + 1.2 ? { before: 1 } : {})); }
  const doors = Object.keys(at).filter((n) => /^door_\d$/.test(n)).sort().map((n) => spot(n)), S = P('steer');
  out[k] = { ...FIX[k], doors: doors.map((q) => [r(q.z - 0.61), r(q.z + 0.61)]), doorX: doors[0].x, seats, stand: { me: spot('stand_me'), him: spot('stand_him') }, hold: spot('hold'), driver: spot('driver'), steer: { x: S.x, y: S.y, z: S.z, tilt: S.tilt }, signs: ['sign_front', 'sign_side', 'sign_back'].map(spot) };
  if (path.resolve(from) !== path.resolve(pub)) for (const e of ['.glb', '-1k.glb']) fs.copyFileSync(path.join(from, k + e), pub + k + e); // -1k: a smaller picture, for phones
  console.log(k, seats.length, 'seats', doors.length, 'doors', Math.round(b.length / 1024), 'KB');
}
fs.writeFileSync(pub + 'places.json', JSON.stringify(out));
