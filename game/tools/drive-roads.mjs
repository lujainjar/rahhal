// Drives a car with the real driving code over the main roads, bridges and underpasses, and says where it hits something, flies, falls off or gets stuck.
// node --max-old-space-size=10000 tools/drive-roads.mjs [how many] [out.json]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Geo, nodeKey } from '../src/city/geo.js'; import { makeGround } from '../src/drive/ground.js';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/'), MANY = +(process.argv[2] ?? 300); globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const geo = await new Geo(pub).open(), m = geo.meta, hyp = Math.hypot; await geo.need(m.x0 * m.region, m.z0 * m.region, (m.x1 + 1) * m.region - 1, (m.z1 + 1) * m.region - 1);
const all = new Set(); for (const l of geo.nodes.values()) for (const [r] of l) all.add(r); const BIG = /motorway|trunk|primary|secondary|tertiary/, SPEED = { motorway: 95, trunk: 80, primary: 65, secondary: 55, tertiary: 45 };
const dim = { wide: 0.92, long: 2.3, high: 1.45, axles: [1.35, -1.35], R: 0.33 }, log = [];
const G = makeGround({ geo, city: { bins: new Map(), bk: (a, b) => a + ',' + b, K: { saloon: { dim } }, push: (x, z) => [x, z] }, life: { cars: [], extra: [], people: [] } }, { crash: (o, v, x, z, what) => log.push([what, v, x, z]) });
const pts = (r, back) => { const l = []; for (let i = 0; i < r.p.length; i += 2) l.push([r.p[i], r.p[i + 1]]); return back ? l.reverse() : l; };
function route(r0) { // the straightest way on, about 600 m
  let l = [], r = r0, back = false, L = 0; const used = new Set();
  while (r && L < 600) { used.add(r); const q = pts(r, back); for (const [x, z] of q) { const e = l.at(-1); if (e && hyp(x - e[0], z - e[1]) < 0.3) continue; if (e) L += hyp(x - e[0], z - e[1]); l.push([x, z, r]); }
    const a = l.at(-2), b = l.at(-1); if (!a) break; const d = Math.atan2(b[0] - a[0], b[1] - a[1]); let best = null;
    for (const [o, i] of geo.nodes.get(nodeKey(b[0], b[1])) ?? []) { if (used.has(o) || !BIG.test(o.c)) continue; const n = o.p.length / 2, e = i === 0 ? 0 : i === n - 1 ? 1 : -1; if (e < 0 || (e && o.one)) continue; const k = e ? n - 2 : 1, t = Math.atan2(o.p[k * 2] - b[0], o.p[k * 2 + 1] - b[1]) - d, c = Math.cos(t); if (c > 0.7 && (!best || c > best[0])) best = [c, o, !!e]; }
    r = best?.[1]; back = best?.[2]; }
  return l;
}
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, list = [...all].filter((r) => r.drive && BIG.test(r.c) && !r.bridge && r.p.length > 3);
// half of the drives begin at a street that leads to a bridge or dips
const ramp = list.filter((r) => r.up && r.up.some((v, i) => i % 2 && Math.abs(v) > 200)); const bad = []; let km = 0, n = 0, slow = 0;
for (let i = 0; i < MANY; i++) { const from = i % 2 ? list : ramp, P = route(from[Math.floor(R() * from.length)]); if (P.length < 2) continue; let len = 0; const S = P.map((p, k) => (len += k ? hyp(p[0] - P[k - 1][0], p[1] - P[k - 1][1]) : 0)); if (len < 80) continue; n++;
  const at = (s) => { let k = 0; while (k + 2 < P.length && S[k + 1] < s) k++; const [ax, az] = P[k], [bx, bz, r] = P[k + 1], l = S[k + 1] - S[k] || 1, t = (s - S[k]) / l, tx = (bx - ax) / l, tz = (bz - az) / l, h = r.nar ? geo.half(r, 0) : r.w / 2, w = r.one ? 0 : Math.min(r.w / 4, h - 1.1); return { x: ax + (bx - ax) * t - tz * w, z: az + (bz - az) * t + tx * w, r, yaw: Math.atan2(tx, tz) }; };
  const a = at(1), near = geo.roadsAt(a.x, a.z).find((q) => q.r === a.r), y = near ? geo.level(near) + 0.05 : geo.foot(a.x, a.z), o = G.body('saloon', { x: a.x, z: a.z, y, yaw: a.yaw, vx: Math.sin(a.yaw) * 8, vz: Math.cos(a.yaw) * 8 }); let s = 1, stuck = 0, air = 0, e0 = 0; log.length = 0; const say = (k, v) => bad.push([k, +v.toFixed(1), Math.round(o.x), Math.round(o.z), P.find((_, j) => S[j] >= s)?.[2].c]);
  for (let t = 0; t < 90 && s < len - 8; t += 1 / 30) {
    while (s < len) { const q = at(s), d = (q.x - o.x) * Math.sin(o.yaw) + (q.z - o.z) * Math.cos(o.yaw); if (d > Math.max(5, o.v * 0.55)) break; s += 0.5; }
    const q = at(Math.min(len, s)); let turn = Math.atan2(q.x - o.x, q.z - o.z) - o.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); const f = at(Math.min(len, s + o.v * 1.3)); let bend = f.yaw - o.yaw; bend = Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend)));
    const want = (SPEED[q.r.c] / 3.6) * Math.max(0.3, 1 - bend * 1.1); G.move(o, 1 / 30, { gas: Math.max(-1, Math.min(1, (want - o.v) * 0.5)), steer: Math.max(-1, Math.min(1, turn * 2.4)), hand: 0 });
    air = o.air ? air + 1 / 30 : 0; if (air > 0.35 && !e0) { say('flies', air); e0 = 1; } if (!o.air) e0 = 0;
    if (log.length) { say('hits ' + log[0][0], log[0][1]); log.length = 0; break; }
    if (o.v < 0.8) { if ((stuck += 1 / 30) > 3) { say('stuck', 1); break; } } else stuck = 0;
  }
  km += Math.min(s, len) / 1000; }
const c = {}; for (const b of bad) (c[b[0]] ??= []).push(b); console.log(n, 'drives,', km.toFixed(0), 'km'); for (const k in c) console.log(String(c[k].length).padStart(5), k, '|', c[k].slice(0, 14).map((b) => b.slice(1).join(' ')).join(' ; ')); if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(bad));
