// the two rides of the story, from stop to stop, with the player inside: does the bus get there, does it stay in its lane, is anybody hit
import { world, hits } from './s7w.mjs';
const w = await world({ low: process.env.LOW === '1' }), { life, buses, cam, geo, T } = w, tick = () => new Promise((r) => setImmediate(r));
for (const [no, A, B] of [[process.env.NO, +process.env.A, +process.env.B]]) {
  const r = buses.routes.find((r) => r.no === no), way = r.ways[0], n = way.stops.findIndex((s) => s[1] === A), S0 = way.stops.find((s) => s[1] === B)[0], c = buses.list.find((c) => c.r === r), q = buses.stops[A], P = { x: q.x, z: q.z, y: geo.foot(q.x, q.z), speed: 0 };
  cam.position.set(P.x, P.y + 4, P.z - 11); cam.lookAt(P.x, P.y, P.z); buses.update(1 / 60, P, cam); for (let i = 0; i < 500; i++) { buses.lanes.step(); await tick(); }
  Object.assign(c, { w: way, s: way.stops[n][0] - 95, next: n, v: 7, hold: 0, door: 0, pull: undefined, fresh: 1, jam: 10, stuck: 0, full: false }); let t = 0, on = 0, slow = 0, bb = 0, cb = 0, laneOff = 0, lf = 0, side = 9, worst = 0, sum = 0, f = 0, jumpMax = 0, last = null; const v = new T.Vector3();
  while (t < 900 && !(on && c.s >= S0 - 1)) {
    t += 1 / 60; geo.lights.t += 1 / 60; if (on) { c.jam = Math.max(c.jam ?? 0, 10); c.pull = undefined; if (c.hold > 4) c.hold = 4; buses.seat(v); P.x = v.x; P.y = v.y; P.z = v.z; if (last && Math.hypot(v.x - last.x, v.z - last.z) > 1) jumpMax++; last = v.clone(); cam.position.set(P.x - Math.sin(c.yaw) * 10, P.y + 3, P.z - Math.cos(c.yaw) * 10); cam.lookAt(P.x, P.y, P.z); } else c.jam = 10;
    const t0 = performance.now(); life.update(1 / 60, P, cam); buses.update(1 / 60, P, cam); const ms = performance.now() - t0; sum += ms; f++; worst = Math.max(worst, ms); if (f % 10 === 0) await tick();
    if (!on && c.hold > 1.3 && c.door > 0.5 && c.next === n) { on = t; buses.board(c); }
    if (on && c.v < 0.3 && !(c.hold > 0) && !c.red) slow++;
    if (f % 6 === 0) { for (const o of life.cars) if (Math.hypot(o.x - c.x, o.z - c.z) < 12 && Math.abs(o.y - c.y) < 3 && hits(o, c) > 0.05) cb++; for (const o of buses.near) if (o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 14 && Math.abs(o.y - c.y) < 3 && hits(o, c) > 0.05) { if (bb++ % 6 === 0) console.log("  BB", t.toFixed(0), "s", c.s.toFixed(0), "v", c.v.toFixed(1), "stuck", c.stuck?.toFixed(1), "with", o.r.no, o.w.k, "v", o.v.toFixed(1), "hold", o.hold.toFixed(1), "deep", hits(o, c).toFixed(2), "cos", Math.cos(o.yaw - c.yaw).toFixed(2), Math.hypot(o.x - c.x, o.z - c.z).toFixed(1)); }
      let b = null; for (const o of geo.roadsAt(c.x, c.z)) if (o.r.drive && (!b || o.e < b.e)) b = o; if (b) { lf++; if (-b.e < 1.29) laneOff++; side = Math.min(side, -b.e); } }
  }
  console.log(no, `boarded ${on.toFixed(0)} s, arrived ${t.toFixed(0)} s for ${(S0 - way.stops[n][0]).toFixed(0)} m, stood still for others ${(slow / 60).toFixed(0)} s, car-bus ${cb}, bus-bus ${bb}, wheels over the edge of the street ${(100 * laneOff / lf).toFixed(1)}%, ms/frame ${(sum / f).toFixed(2)} worst ${worst.toFixed(0)}, jumps ${jumpMax}`); buses.leave();
}
process.exit(0);
