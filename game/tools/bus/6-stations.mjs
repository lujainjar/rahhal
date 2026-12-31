// Room for the raised stations of the fast bus: every stop of a fast line gets a platform right beside the bus, as long and as wide as the place allows.
// Run it after 3-stop-heights.mjs or 5-fit-ways.mjs. Writes public/bus/stops.json. The shape and the heights are made in the game (src/city/bus-lane.js).
//   node tools/bus/6-stations.mjs        PUB: another public folder to read, OUT: another place to write
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Geo } from '../../src/city/geo.js';
const pub = process.env.PUB ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/'), out = process.env.OUT ?? pub + 'bus/stops.json'; globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const geo = await new Geo(pub).open(), S = JSON.parse(fs.readFileSync(pub + 'bus/stops.json')), D = JSON.parse(fs.readFileSync(pub + 'bus/lines.json')), EDGE = 1.42, none = [], small = []; let moved = 0; let n = 0; const done = new Set();
// Stations that stand somewhere else on their street than the operator's point, on wide flat ground: stop number, x, z. Again and again it gives the same place
const MOVED = { 46: [-1020.6, 262.6], 47: [-457.5, 506.7] };
for (const r of D.routes) if (r.brt) for (const w of r.ways) {
  const P = []; let a = 0, b = 0, s = 0; for (let i = 0; i < w.p.length; i += 2) { const x = (a += w.p[i]) / 10, z = (b += w.p[i + 1]) / 10; if (P.length) s += Math.hypot(x - P.at(-1).x, z - P.at(-1).z); P.push({ x, z, s }); }
  const at = (s) => { let i = 0; while (i < P.length - 2 && P[i + 1].s < s) i++; const l = P[i + 1].s - P[i].s || 1, tx = (P[i + 1].x - P[i].x) / l, tz = (P[i + 1].z - P[i].z) / l; return { x: P[i].x + tx * (s - P[i].s), z: P[i].z + tz * (s - P[i].s), tx, tz }; };
  for (const o of w.stops) if (MOVED[o[1]]) { const [X, Z] = MOVED[o[1]]; let best = 1e9, to = o[0]; for (let v = Math.max(0, o[0] - 260); v < o[0] + 260 && v < s; v += 0.5) { const p = at(v), d = Math.hypot(p.x - X, p.z - Z); if (d < best) { best = d; to = v; } } if (best < 6 && Math.abs(to - o[0]) > 2) { o[0] = +to.toFixed(1); moved++; } S[o[1]].d = Math.max(S[o[1]].d ?? 0, 14); S[o[1]].h = 14; S[o[1]].brt = 1; }
  for (const [s, i] of w.stops) {
    if (done.has(i)) continue; done.add(i); const q = S[i]; await geo.need(at(s).x - 60, at(s).z - 60, at(s).x + 60, at(s).z + 60);
    // free metres to the right of the bus: no other street, no house, no other stop
    const free = (v) => { const p = at(s + v); let ok = 0, off = false; for (let u = 0; u <= 4.6; u += 0.2) { const x = p.x - p.tz * (EDGE + u), z = p.z + p.tx * (EDGE + u), d = geo.street(x, z).d; if (d > 0) off = true; if ((off ? d < -0.05 : u > 1.6 && d < -0.05) || geo.wallDist(x, z, 1) < 0.5 || S.some((o, k) => k !== i && o.w && !o.brt && Math.abs((o.x - x) * Math.sin(o.t) + (o.z - z) * Math.cos(o.t)) < o.d + 0.4 && Math.abs((o.x - x) * Math.cos(o.t) - (o.z - z) * Math.sin(o.t)) < o.w + 0.3)) break; ok = u; } return ok; };
    const width = (h) => { let m = 9; for (let v = -h; v <= h; v++) m = Math.min(m, free(v)); return m; }; const long = Math.max(7, q.h ?? q.d ?? 0); let h = 0, W = 0; for (const k of [long, 10, 9, 8, 7].filter((k) => k <= long)) { const m = Math.min(4.3, width(k)); if (m > W + 0.7 || !h) { h = k; W = m; } if (W >= 3) break; }
    const p = at(s), t = Math.atan2(p.tx, p.tz), over = Math.abs(geo.floor(p.x - p.tz * 3, p.z + p.tx * 3) - geo.ride(p.x, p.z, p.tx, p.tz)); let high = -9; for (let v = -h; v <= h; v++) { const o = at(s + v), g = geo.ride(o.x, o.z, o.tx, o.tz); for (let u = 0.9; u <= W; u += 0.5) high = Math.max(high, geo.walkY(o.x - o.tz * (EDGE + u), o.z + o.tx * (EDGE + u)) - g); }
    // the land beside the street is much higher than the floor of the bus: a station there would be a step nobody can climb
    if (W < 1.4 || over > 2.5 || high > 0.62) { none.push(`${i} ${q.en}${high > 0.62 ? ` (land ${high.toFixed(1)} m up)` : ''}`); delete q.h; delete q.ramp; if (q.kind === 'platform') { q.kind = 'pole'; q.w = q.d = 0.25; } continue; }
    if (W < 2.6) small.push(`${q.en} ${W.toFixed(1)}`); const ramp = [-1, 1].map((e) => { let l = 0; for (let v = 0.5; v <= 6; v += 0.5) { if (free(e * (h + v)) < W) break; l = v; } return l < 2.5 ? 0 : l; }), c = EDGE + W / 2, d = h + Math.max(...ramp);
    let lo = 1e9; for (let v = -h; v <= h; v += 2) { const o = at(s + v); for (const u of [0.2, W]) lo = Math.min(lo, geo.ground(o.x - o.tz * (EDGE + u), o.z + o.tx * (EDGE + u))); }
    Object.assign(q, { kind: 'platform', x: +(p.x - p.tz * c).toFixed(2), z: +(p.z + p.tx * c).toFixed(2), t: +t.toFixed(4), w: +(W / 2).toFixed(2), d, h, ramp, y: +(geo.ride(p.x, p.z, p.tx, p.tz) + 0.4).toFixed(2), lo: +lo.toFixed(2) }); n++;
  }
}
if (moved && !process.env.OUT) fs.writeFileSync(pub + 'bus/lines.json', JSON.stringify(D)); console.log('stops moved along their line', moved); fs.writeFileSync(out, JSON.stringify(S)); console.log('stations', n, '| no room:', none.join(', ') || '-', '| narrow:', small.join(', ') || '-', '| without a ramp:', S.filter((q) => q.h && !q.ramp[0] && !q.ramp[1]).map((q) => q.en).join(', ') || '-');
for (const i of [46, 47, 45, 48, 51]) console.log(i, JSON.stringify(S[i]).slice(0, 330));
