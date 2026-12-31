// Walks through the famous places without a browser: into and out of each one, over each stair, round each building.
// node tools/check-landmarks.mjs   -> "stuck 0, jumps 0, holes 0" is what you want
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), im = (f) => import(pathToFileURL(path.join(root, f)));
const { Geo } = await im('src/city/geo.js'), S = await im('src/city/sites.js'), geo = await new Geo(path.join(root, 'public') + '/').open();
let stuck = 0, jumps = 0, holes = 0, n = 0;
const bad = (what, more) => { stuck++; if (stuck < 30) console.log('BAD ', what, more ?? ''); }, say = (what, ok, more) => { n++; if (!ok) bad(what, more); };
await geo.need?.(540, -740, 900, -340);
let C = null; try { C = await im('src/landmarks/citadel.js'); } catch (e) { bad('src/landmarks/citadel.js', e.message.slice(0, 90)); }
for (const s of ['theatre', 'odeon', 'husseini', 'citadel']) say('site ' + s, S.SITES.some((q) => q.id === s));
for (const id of ['temple', 'hall', 'oldmosque']) say('site ' + id + ' is on the map', S.SITES.some((q) => q.id === id));
if (C) {
  let walls = []; try { ({ landmarkWalls: walls } = await im('src/landmarks/walls.js')); walls = walls(); } catch (e) { bad('walls of the landmarks', e.message.slice(0, 90)); }
  for (const p of walls) { const o = geo.block(p); if (p.h) o.h = p.h; }
  const me = { x: 0, y: 0, z: 0 };
  const step = (tx, tz) => { // as in main.js: push, then no step higher than 55 cm
    const d = Math.hypot(tx - me.x, tz - me.z), s = Math.min(0.06, d); let [x, z] = geo.push(me.x + ((tx - me.x) / d) * s, me.z + ((tz - me.z) / d) * s, 0.36), g = geo.foot(x, z, me.y);
    if (g - me.y > 0.55) { if (geo.foot(x, me.z, me.y) - me.y < 0.55) z = me.z; else if (geo.foot(me.x, z, me.y) - me.y < 0.55) x = me.x; else { x = me.x; z = me.z; } g = geo.foot(x, z, me.y); }
    if (Math.abs(g - me.y) > 0.6) me.fell = Math.max(me.fell ?? 0, me.y - g); me.x = x; me.z = z; me.y = g; if (!Number.isFinite(g)) holes++;
  };
  const go = (tx, tz) => { for (let i = 0; i < 9000; i++) { const d = Math.hypot(tx - me.x, tz - me.z); if (d < 0.5) return 0; const was = [me.x, me.z]; step(tx, tz); if (Math.hypot(me.x - was[0], me.z - was[1]) < 0.001 && i > 30) break; } return Math.hypot(tx - me.x, tz - me.z); };
  // a walk through points in a place's own metres; falls: may it go down a ledge?
  const walk = (name, id, pts, end) => { const o = C.N[id], P = pts.map((p) => C.outOf(o, ...p)); [me.x, me.z] = P[0]; me.y = geo.foot(me.x, me.z); me.fell = 0; for (const p of P.slice(1)) { const d = go(...p); say(`${name}`, !d, `${d.toFixed(1)} m away, at ${C.into(o, me.x, me.z).map((v) => v.toFixed(1))}`); if (d) return; } if (me.fell > 0) { jumps++; console.log('JUMP', name, me.fell.toFixed(2)); } if (end !== undefined) say(name + ', height at the end', Math.abs(me.y - C.yOf(o, geo) - end) < 0.06, (me.y - C.yOf(o, geo)).toFixed(2)); };
  const wall = (name, id, a, b, stop) => { const o = C.N[id]; [me.x, me.z] = C.outOf(o, ...a); me.y = geo.foot(me.x, me.z); go(...C.outOf(o, ...b)); say(name + ' is solid', !stop(...C.into(o, me.x, me.z)), C.into(o, me.x, me.z).map((v) => v.toFixed(1)).join()); };
  const back = (l) => [...l].reverse();
  // the temple: up the bank, between the columns, down the steps to the lower part and back; round the whole thing
  for (const s of [-1.3, 0, 1.3]) { const w = [[s, 33], [s, 28], [s, 22], [0, 15], [0, 10]]; walk('temple, up the bank at ' + s, 'temple', w, 2.3); walk('temple, down the bank at ' + s, 'temple', back(w)); }
  walk('temple, to the lower part', 'temple', [[0, 14], [0, 9], [0, 5], [5, 0], [0, -15], [-8, -10], [0, 4], [0, 12]], 2.3); walk('temple, between the tall columns', 'temple', [[4.9, 10], [4.9, 19]], 2.3);
  walk('round the temple', 'temple', [[0, 33], [16, 30], [16, -24], [-16, -24], [-16, 30], [0, 33]]);
  for (const [s, l] of C.N.temple.front) wall('temple column ' + s, 'temple', [s, l - 3], [s, l + 2.5], (x, z) => Math.hypot(x - s, z - l) < 1 || z > l + 1); wall('temple side', 'temple', [15, 0], [8, 0], (x) => x < 12.4);
  // the hall: through both gates, into the four arms; its corners and closed ends hold
  const t = [[0, 20], [0, 15], [0, 9], [0, 0], [0, -9], [0, -15], [0, -20]]; walk('hall, south to north', 'hall', t); walk('hall, north to south', 'hall', back(t)); for (const s of [-0.6, 0.6]) walk('hall, gate at ' + s, 'hall', [[s, 17], [s, 8]], 0.3);
  walk('hall, all four arms', 'hall', [[0, 0], [8.5, 0], [8.5, 2.5], [0, 2], [-8.5, 2], [-8.5, -2.5], [0, 0], [3, 9], [-3, 9], [0, 0], [3, -9], [-3, -9], [0, 0]], 0.3);
  wall('hall, east end', 'hall', [0, 0], [14, 0], (x) => x > 10.4); wall('hall, west end', 'hall', [0, 0], [-14, 0], (x) => x < -10.4); wall('hall, corner', 'hall', [0, 0], [9, 9], (x, z) => x > 5.3 && z > 5.3); wall('hall, front wall', 'hall', [7, 18], [7, 8], (x, z) => z < 13.4);
  walk('hall, small arched door at the east end', 'hall', [[13.3, 17], [13.3, 13], [13.3, 8], [13.3, 0]]); walk('hall, small arched door, back', 'hall', [[13.3, 0], [13.3, 8], [13.3, 13], [13.3, 17]]); wall('hall, small wall', 'hall', [17, 15], [17, 6], (x, z) => z < 11.2);
  walk('round the hall', 'hall', [[0, 16.5], [23, 16.5], [23, 5], [15.5, 0], [15.5, -16.5], [-15.5, -16.5], [-15.5, 16.5], [0, 16.5]]);
  // the old mosque: across, along, through the gate piece and back
  const m = C.N.oldmosque, d = (m.gate.door[0] + m.gate.door[1]) / 2, w = [[d, -20], [d, -16.5], [d, -14], [2.35, -14], [2.35, 13.8], [2.35, 17]]; walk('old mosque, through the gate', 'oldmosque', w); walk('old mosque, back out', 'oldmosque', back(w)); walk('old mosque, across', 'oldmosque', [[-19, -9.2], [-15, -9.2], [15, -9.2], [19, -9.2]]);
  wall('old mosque, gate piece', 'oldmosque', [-3, -20], [-3, -12], (x, z) => z > -15.5);
  // from the entrance along the path to the temple, the hall and the old mosque, on the map
  me.x = 853; me.z = -489; me.y = geo.foot(me.x, me.z); for (const p of [[816, -482], [786, -484], [766, -469], [731, -462], [727, -400], [719, -409]]) { const q = go(...p); say('from the entrance to the temple, at ' + p, !q, q.toFixed(1)); }
  me.x = 699; me.z = -445; me.y = geo.foot(me.x, me.z); for (const p of [[706, -501], [692, -521], [675, -549], [656, -551], [640, -579.5], [630.9, -597.4]]) { const q = go(...p); say('from the temple to the hall, at ' + p, !q, q.toFixed(1)); }
  // the church, through its door to the round end; the pit, down its stair and up again; the palace street; the museum door
  walk('church, to the round end', 'church', [[0, -16], [0, -11], [0, 0], [0, 6], [0, 8], [0, 12.5]]); walk('church, aisles', 'church', [[0, -8.5], [5.2, -8.5], [5.2, 9], [5.2, 0]], 0.25); wall('church, side', 'church', [0, 3], [10, 3], (x) => x > 7.2);
  { const t = C.N.cistern, on = (a, r) => [Math.sin(a) * r, Math.cos(a) * r], m = t.r - 0.6, s = [on(t.a0 - 0.02, t.r + 3), on(t.a0 - 0.02, t.r + 0.6), on(t.a0 - 0.01, m)]; for (let k = 1; k <= 12; k++) s.push(on(t.a0 + ((t.a1 - t.a0 + 0.12) * k) / 12, m)); s.push([0, 3]);
    walk('pit, down the stair', 'cistern', s, -5.24); walk('pit, up the stair', 'cistern', back(s)); wall('pit, railing', 'cistern', [0, 13], [0, 5], (x, z) => z < 9); walk('round the pit', 'cistern', [...Array(17)].map((_, k) => on(k * 0.3927, 11))); }
  for (let k = 0; k < 16; k++) { const p = C.outOf(C.N.cistern, Math.sin(k * 0.3927) * 14.6, Math.cos(k * 0.3927) * 14.6), g = geo.ground(...p) - C.yOf(C.N.cistern, geo); say('pit, ground at the edge', Math.abs(g) < 0.3, g.toFixed(2)); }
  walk('palace street', 'palace', [[0, 30], [0, 20], [0, 0], [0, -26], [4, -29], [4, -34], [4, -40], [4, -34], [4, -29], [0, -26]]); walk('small shops', 'souq', [[0, 16], [0, 0], [0, -14]]);
  walk('museum, to the door', 'museum', [[0.45, 20], [0.45, 13.4], [0.45, 20]]); wall('museum', 'museum', [0.45, 16], [0.45, 5], (x, z) => z < 12.6); walk('round the museum', 'museum', [[0, 18], [15.5, 16.5], [15.5, -15.5], [-15.5, -15.5], [-15.5, 16.5], [0, 18]]);
  // the two mosques: through the gate of the yard to the door; up to the front of Abu Darwish
  { const Q = await im('src/landmarks/mosques.js'); await geo.need(-1500, -1350, -1270, -1130); await geo.need(860, 850, 1050, 1040); Object.assign(C.N, Q.M);
    walk('King Abdullah mosque, through the gate', 'kamosque', [[1, 60], [1, 49], [0, 40], [0, 29], [0, 40], [1, 49], [1, 60]]); wall('King Abdullah mosque', 'kamosque', [0, 40], [0, 10], (x, z) => z < 25); wall('its yard wall', 'kamosque', [15, 60], [15, 40], (x, z) => z < 48.5);
    walk('Abu Darwish, to the door', 'darwish', [[0, 27], [0, 20], [0, 16], [0, 27]]); walk('Abu Darwish, along the terrace', 'darwish', [[0, 16.5], [11, 16.5], [-11, 16.5], [0, 16.5]]); wall('Abu Darwish', 'darwish', [0, 17], [0, 5], (x, z) => z < 13.5); wall('Abu Darwish, terrace wall', 'darwish', [8, 24], [8, 15], (x, z) => z < 18.5); }
  // the model stands on the ground: at the outer edge of each place the ground is not above its floor, and not far below
  for (const [id, r, up, low] of [['hall', 13, 0.3, -0.35], ['oldmosque', 14, 0.12, -0.35], ['church', 10, 0.3, -0.5], ['museum', 14, 0.4, -0.6]]) for (let k = 0; k < 24; k++) { const o = C.N[id], a = k * 0.2618, p = C.outOf(o, Math.sin(a) * (o.w ?? 12.5), Math.cos(a) * (o.l ?? 12.6)), g = geo.ground(...p) - C.yOf(o, geo); say(id + ', ground at the edge', g < up && g > low, g.toFixed(2)); }
}
console.log(`${n} tests in the famous places: stuck ${stuck}, jumps ${jumps}, holes ${holes}`); process.exit(stuck || jumps || holes ? 1 : 0);
