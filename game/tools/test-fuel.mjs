// node tools/test-fuel.mjs : tanks, prices and what the pump offers
import assert from 'node:assert'; import { PRICE, burn, first, offers, tankOf, kindsFor, FUEL_KINDS } from '../src/fuel/tank.js';
for (const k of FUEL_KINDS) { const S = tankOf(k); assert(S.size > 20 && S.per > 3); for (const r of [0, 1]) assert(first({ k }, r) <= S.size && first({ k }, r) > 0);
  for (const jd of [0, 0.04, 0.5, 3, 7.3, 10, 40, 500]) for (const f of [0, 1.7, S.size * 0.5, S.size - 0.6, S.size]) for (const o of offers(k, f, jd)) { assert(o.jd <= jd + 1e-9 && o.jd > 0, `${k} ${jd} ${o.jd}`); assert(f + o.much <= S.size + 1e-6); assert(Math.abs(o.much * PRICE[o.kind] - o.jd) < 0.011); assert(kindsFor(k).includes(o.kind)); } }
assert.equal(offers('saloon', 0, 100)[0].jd, 51.5); assert.equal(offers('saloon', 40, 0).length, 0);
let l = 0; for (let t = 0; t < 1000; t++) l += burn('saloon', 14, 0.3, 1); console.log('a saloon: 14 km at 50 km/h uses', l.toFixed(1), 'L, a full tank goes', ((50 / l) * 14).toFixed(0), 'km'); console.log('ok');
