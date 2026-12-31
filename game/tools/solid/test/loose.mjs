// the car of the player and two wild cars race through the traffic without looking
import { world, reseed } from './world.mjs'; import { route } from 'G/drive/police.js';
const SEC = +(process.env.SEC ?? 60), low = process.env.LOW === '1', dt = 1 / 30, w = await world({ low }), { life, buses, cam, geo, city, G } = w;
const dp = (a, b) => { let least = 9; for (let i = 0; i < 4; i++) { const f = (i < 2 ? a.yaw : b.yaw) + (i & 1) * Math.PI / 2, x = Math.sin(f), z = Math.cos(f), h = (q) => Math.abs(Math.sin(q.yaw) * x + Math.cos(q.yaw) * z) * q.hl + Math.abs(Math.cos(q.yaw) * x - Math.sin(q.yaw) * z) * q.hw, d = h(a) + h(b) - Math.abs((a.x - b.x) * x + (a.z - b.z) * z); if (d <= 0) return 0; least = Math.min(least, d); } return least; };
for (const [x, z] of JSON.parse(process.env.AT ?? '[[667,-22],[1400,-4600],[-900,330]]')) {
  reseed(7); await w.load(x, z, 400); life.extra.length = 0; const s = life.place(x, z, (r) => r.w >= 6 && r.drive && life.drivable(r, 1)), a = life.spot(s.r, s.s, 1, 0, {}); const R = [];
  for (let i = 0; i < 3; i++) { const o = G.body(['saloon', 'suv', 'pickup'][i], { x: a.x - a.tx * 9 * i, z: a.z - a.tz * 9 * i, y: geo.foot(a.x, a.z), yaw: Math.atan2(a.tx, a.tz) }); o.off = false; o.mine = !i; life.extra.push(o); R.push({ o, P: null, i: 0, stuck: 0, back: 0 }); }
  const pairs = {}, bump = { n: 0 }; let ms = 0, n = 0, far = 0; const id = new Map(), I = (o) => (id.has(o) || id.set(o, id.size), id.get(o));
  for (let f = 0; f < SEC * 30; f++) {
    geo.lights.t += dt; const t0 = performance.now();
    for (const b of R) { const { o } = b; if (!b.P || b.i >= b.P.length) { for (let k = 0; k < 30; k++) { const q = Math.random() * 6.28, r = 40 + Math.random() * 180; b.P = route(geo, life, o.x, o.z, x + Math.sin(q) * r, z + Math.cos(q) * r); if (b.P?.length > 2) break; } b.i = 0; if (!b.P) continue; }
      while (b.i < b.P.length && Math.hypot(b.P[b.i][0] - o.x, b.P[b.i][1] - o.z) < 5) b.i++; const q = b.P[Math.min(b.i, b.P.length - 1)], e = Math.atan2(Math.sin(Math.atan2(q[0] - o.x, q[1] - o.z) - o.yaw), Math.cos(Math.atan2(q[0] - o.x, q[1] - o.z) - o.yaw)); let c = { gas: Math.abs(e) > 0.6 && o.v > 5 ? -0.5 : o.v < 13 ? 1 : 0, steer: Math.max(-1, Math.min(1, e * 2.5)), hand: 0 };
      if (o.v < 0.7) { if ((b.stuck += dt) > 1.2) { b.back = 1.3; b.stuck = 0; } } else b.stuck = 0; if (b.back > 0) { b.back -= dt; c = { gas: -1, steer: -c.steer, hand: 0 }; } o.hurt = 0; G.move(o, dt, c); }
    for (const o of [...life.extra]) if (!R.some((b) => b.o === o)) { o.age = (o.age ?? 0) + dt; G.move(o, dt, { gas: 0, steer: 0, hand: 0, off: true }); if (life.extra.length > 24 && o.age > 20) life.extra.splice(life.extra.indexOf(o), 1); }
    const me = R[0].o, P = { x: me.x, y: me.y, z: me.z, speed: 0, car: true }; cam.position.set(me.x - Math.sin(me.yaw) * 7, me.y + 3, me.z - Math.cos(me.yaw) * 7); cam.lookAt(me.x, me.y + 1, me.z); cam.updateMatrixWorld();
    life.update(dt, P, cam); buses.update(dt, P, cam); ms += performance.now() - t0; if (f % 60 === 0) await 0; n++;
    const V = [...life.extra.map((o) => ['loose', o]), ...life.cars.map((o) => ['car', o]), ...buses.near.map((o) => ['bus', o])];
    for (let i = 0; i < V.length; i++) { for (let j = i + 1; j < V.length; j++) test(V[i], V[j]); for (const q of V[i][0] === 'bus' ? [] : city.parkedNear(V[i][1].x, V[i][1].z, 6)) test(V[i], ['parked', q]); }
    function test([ka, A], [kb, B]) { if (Math.abs(A.x - B.x) > 12 || Math.abs(A.z - B.z) > 12 || Math.abs(A.y - B.y) > 2) return; const d = dp(A, B); if (d < 0.05) return; const k = ka + '-' + kb, o = (pairs[k] ??= { p: new Set(), f: 0, deep: 0, long: new Map() }), h = I(A) + ':' + I(B); o.p.add(h); o.f++; o.long.set(h, (o.long.get(h) ?? 0) + 1); if (d > o.deep) { o.deep = d; o.at = `${(f * dt).toFixed(1)}s ${A.x.toFixed(0)},${A.z.toFixed(0)} v${A.v?.toFixed(1)} ${B.v?.toFixed(1)}`; } }
  }
  console.log(x, z, 'extras', life.extra.length, (ms / n).toFixed(2), 'ms', Object.entries(pairs).map(([k, o]) => `\n   ${k}: ${o.p.size} pairs, ${(o.f / n).toFixed(3)}/picture, deepest ${o.deep.toFixed(2)} (${o.at}), longest ${(Math.max(...o.long.values()) * dt).toFixed(1)} s`).join(''));
} process.exit(0);
