// Walks through the Civil Status office without a browser: in and out of the door, to every window, every seat row, the desks, and into every wall.
// node tools/check-civil.mjs   -> "stuck 0, jumps 0, outside 0" is what you want
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), im = (f) => import(pathToFileURL(path.join(root, f)));
const { Geo } = await im('src/city/geo.js'), P = await im('src/civil/plan.js'), geo = await new Geo(path.join(root, 'public') + '/').open(); await geo.need(-260, -5080, 20, -4880); const m = (geo.civil = new P.Civil(geo));
let a = 0, b = 6, y = 0, stuck = 0, jumps = 0, n = 0, outside = 0; const Y = () => geo.foot(...P.toWorld(a, b));
function walk(ta, tb, near = 0.45) { let still = 0; y = Y(); for (let i = 0; i < 6000; i++) { const d = Math.hypot(ta - a, tb - b); if (d < near) return true; const s = Math.min(0.06, d), [x, z] = geo.push(...P.toWorld(a + ((ta - a) / d) * s, b + ((tb - b) / d) * s), 0.36), [p, q] = P.toLocal(x, z); still = Math.hypot(p - a, q - b) < 0.002 ? still + 1 : 0; a = p; b = q; const h = Y(); if (Math.abs(h - y) > 0.5) { jumps++; console.log('jump', (h - y).toFixed(2), 'at', a.toFixed(1), b.toFixed(1)); } y = h; if (still > 3) return false; } return false; }
const go = (what, ...l) => { n++; for (const q of l) if (!walk(...q)) { stuck++; console.log('stuck:', what, 'at', a.toFixed(1), b.toFixed(1), 'on the way to', q.join()); [a, b] = q; return; } };
console.log('floor', m.Y.toFixed(2), 'street at the door', geo.ground(...P.toWorld(0, 1.5)).toFixed(2));
for (const v of [-1.3, 0, 1.3]) { a = v; b = 6; go('in', [v, 1], [0, -1], [0, -4]); go('out', [0, -1], [v, 1], [v, 6]); }
a = 0; b = -4; for (const w of P.WINDOWS) { go('window ' + w.n, [0, -9], [0, -21], [w.a, -23.9], [w.a, w.b]); go('back from ' + w.n, [w.a, -23.9], [0, -21], [0, -9]); }
go('machine', [-3.4, -4.3]); go('desk', [0, -4], [6.4, -4.9]); go('copies', [12.5, -5], [15.5, -9.4]); go('photos', [12.5, -5], [0, -4], [-14.5, -5], [-15.9, -9.4]);
for (const r of P.ROWS) { a = Math.sign(r.a) * 5.3; b = r.b - 0.95; go('between the benches', [r.a, r.b - 0.95]); }
for (let i = 0; i < 400; i++) { const t = i * 2.4; a = Math.cos(i) * 5; b = -21.3; walk(a + Math.cos(t) * 40, b + Math.sin(t) * 40); n++; if (b > 0.5) continue; if (Math.abs(a) > P.HALL.w || b < -P.HALL.d || (b > -0.4 && Math.abs(a) > P.GATE)) { outside++; console.log('through a wall', a.toFixed(1), b.toFixed(1)); } }
// the manager's office and the archive: from the door to every box, the desks, and into every wall
for (const k in P.ROOMS) { const R = P.ROOMS[k], [ia, ib] = R.in, B = k === 'archive' ? P.BOXES.map((q) => q.stand) : [[-14.4, -35.6]]; m.room = k;
  for (const [x, z] of B) { a = ia; b = ib; go(k, [ia, ib - 1.1], ...(k === 'archive' ? [[9.6, -34.6], [x, -34.6]] : []), [x, z]); go('back to the door', ...(k === 'archive' ? [[x, -34.6], [9.6, -34.6]] : []), [ia, ib]); }
  for (let i = 0; i < 200; i++) { const t = i * 2.4; a = ia; b = ib - 0.8; walk(a + Math.cos(t) * 60, b + Math.sin(t) * 60); n++; if (a < R.a0 || a > R.a1 || b < R.b0 || b > R.b1) { outside++; console.log('through a wall of', k, a.toFixed(1), b.toFixed(1)); } } m.room = null; }
console.log(`${n} walks: stuck ${stuck}, jumps ${jumps}, outside ${outside}`);
