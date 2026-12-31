// Finds every junction that gets traffic lights and works out, for each street that leads in, where cars stop, when they have green and where the pole stands.
// Run it again after ANY change to the streets, houses or bus stops:   node tools/lights.mjs [public folder] [file to write]
// In: the city files, bus/stops.json and tools/lights-osm.json (places of the real lights, from tools/lights-osm.py). Out: city/lights.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Geo, nodeKey } from '../src/city/geo.js';
const here = path.dirname(fileURLToPath(import.meta.url)), pub = path.resolve(process.argv[2] ?? path.join(here, '../public')) + '/', file_ = path.resolve(process.argv[3] ?? pub + 'city/lights.json');
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const geo = await new Geo(pub).open(), m = geo.meta;
await geo.need(m.x0 * m.region, m.z0 * m.region, m.x1 * m.region, m.z1 * m.region);
const real = JSON.parse(fs.readFileSync(path.join(here, 'lights-osm.json'))), stops = JSON.parse(fs.readFileSync(pub + 'bus/stops.json'));
// Places where the game needs a light and the map shows none (our guess, real 0). x, z may be 25 m off: the light goes to the nearest corner, or with 'walk' to
// the nearest wide street, both halves of it, as a light for people who cross. The tool says it when one of them finds no place after the streets changed.
const MORE = [
  [645, 30, 'walk', 'King Talal Street, the market'], [407, 409, '', 'King Talal Street and Abu Ali Al Qali'], [104, 450, 'walk', 'Omar Matar, start of the hill'], // bus 36
  [-340, 440, 'walk', 'Omar Matar, fast bus stop of the city hall'], [-1099, 223, 'walk', 'Omar Matar, between bus 36 and the fast bus'],
  [-330, -32, 'walk', 'Rainbow Street, upper end'], [264, 81, '', 'Rainbow Street, lower end'], [382, 57, '', 'Rainbow Street and Omar Bin Al-Khattab'], [-476, -87, '', 'First Circle, west side'],
  [850, -30, 'walk', 'Quraysh Street'], [621, -44, '', 'Basman Street'],
  [-1717, -1511, '', 'Abdali, in front of the mall'], [-2060, -1569, 'walk', 'Abdali, Rafiq Al-Hariri Avenue'], [-2028, -1382, '', 'Abdali, Sulayman Al-Nabulsi'], [-2024, -1390, '', 'Abdali, Sulayman Al-Nabulsi'], [-1538, -1700, '', 'Abdali, King Al-Hussein Street'],
];
const RANK = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, unclassified: 1, living_street: 1 }, FULL = { motorway: 11, trunk: 10.5, primary: 10, secondary: 9, tertiary: 8 };
const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), brt = (r) => m.names[r.n]?.[0] === 'Bus Rapid Transport';
const rank = (r) => RANK[r.c] ?? (brt(r) ? 1 : 0), link = (r) => r.w < (FULL[r.c] ?? 0) - 0.5;
const turning = (r) => /دو[اّ]*ر |circle|roundabout/i.test((m.names[r.n] ?? []).join(' '));

/* ---------- the streets as a graph ---------- */
const V = new Map(), node = (x, z) => { const k = nodeKey(x, z); let v = V.get(k); if (!v) V.set(k, (v = { k, x, z, in: [], out: [], near: new Set() })); return v; }, seen = new Set();
for (const l of geo.nodes.values()) for (const [r] of l) {
  if (seen.has(r) || !rank(r)) continue; seen.add(r);
  for (let i = 0; i + 3 < r.p.length; i += 2) {
    const a = node(r.p[i], r.p[i + 1]), b = node(r.p[i + 2], r.p[i + 3]); if (a === b) continue;
    a.near.add(b); b.near.add(a); const len = hyp(b.x - a.x, b.z - a.z);
    for (const [s, t] of r.one ? [[a, b]] : [[a, b], [b, a]]) { const e = { r, a: s, b: t, len, h: Math.atan2(t.x - s.x, t.z - s.z) }; s.out.push(e); t.in.push(e); }
  }
}
const meet = (v) => v.near.size >= 3;
// a place where two real streets cross or join, not a lane that leaves or a side street
const major = (v) => meet(v) && new Set([...v.in, ...v.out].filter((e) => rank(e.r) >= 2).map((e) => (e.a === v ? e.b : e.a))).size >= 3;
const angles = (l) => { const g = []; for (const e of l) if (!g.some((h) => Math.abs(wrap(h - e.h)) < 0.75)) g.push(e.h); return g.length; };

/* ---------- where the lights are ---------- */
const seeds = new Map(), cross = []; let lost = 0;
for (const [x, z] of real) {
  let q = null; for (const o of geo.roadsAt(x, z)) if (rank(o.r) && !o.r.bridge && (!q || hyp(o.x - x, o.z - z) < hyp(q.x - x, q.z - z))) q = o;
  if (!q || hyp(q.x - x, q.z - z) > 8) { lost++; continue; }
  // walk on from here to the first junction, 55 m at most
  const A = node(q.s.ax, q.s.az), B = node(q.s.bx, q.s.bz), list = [[B, hyp(B.x - x, B.z - z)]]; if (!q.r.one) list.push([A, hyp(A.x - x, A.z - z)]);
  if (hyp(A.x - x, A.z - z) < 1) list.unshift([A, 0]);
  const done = new Set(); let hit = null;
  while (list.length && !hit) { list.sort((a, b) => a[1] - b[1]); const [v, d] = list.shift(); if (done.has(v) || d > 55) continue; done.add(v); if (meet(v) && (v.in.length > 1 && angles(v.in) > 1 || d < 1)) { hit = v; break; } for (const e of v.out) if (e.r === q.r || rank(e.r) >= 2) list.push([e.b, d + e.len]); }
  if (hit) seeds.set(hit, 1); else cross.push({ x: q.x, z: q.z, q });
}
const nReal = seeds.size;
// the map does not know every light. Where two big streets cross and the map shows none, we put one (a guess, marked 0)
const roundabout = (v) => [...v.in, ...v.out].some((e) => turning(e.r)) || ring(v);
function ring(v) { // can you drive round in a one-way circle, always bending gently to the left?
  const go = (e, len, t) => { if (len > 330) return false; if (e.b === v) return t > 3.6; return e.b.out.some((o) => { const w = wrap(o.h - e.h); return o.r.one && o.b !== e.a && w > -0.3 && w < 1.05 && go(o, len + o.len, t + w); }); };
  return v.out.some((s) => s.r.one && go(s, s.len, 0));
}
const realAt = [...real]; let guess = 0;
for (const v of V.values()) {
  if (seeds.has(v) || !major(v) || v.in.some((e) => e.r.bridge) || realAt.some(([x, z]) => Math.abs(x - v.x) < 130 && hyp(x - v.x, z - v.z) < 130)) continue;
  const I = v.in.filter((e) => rank(e.r) >= 2 && !link(e.r) && e.r.c !== 'motorway'), O = v.out.filter((e) => rank(e.r) >= 2 && !link(e.r));
  const top = I.map((e) => rank(e.r)).sort((a, b) => b - a), two = new Set(I.filter((e) => rank(e.r) >= 3).map((e) => e.r.n));
  if (angles(I) < 2 || O.length < 2 || top[1] < 3 && !(top[0] >= 3 && angles(I) >= 3) || two.size < 1 || roundabout(v)) continue;
  // a street that only joins one half of a wide road needs no light: something must cross
  if (angles(I) < 3 && I.some((e) => !e.r.one) && O.some((o) => o.r.one)) continue;
  seeds.set(v, 0); guess++;
}
for (const [x, z, kind, name] of MORE) {
  if (kind === 'walk') { // all halves of the street
    const l = geo.roadsAt(x, z).filter((o) => rank(o.r) && !brt(o.r) && !o.r.bridge && !o.r.walk).sort((a, b) => rank(b.r) - rank(a.r) || a.e - b.e), h = (o) => Math.atan2(o.s.bx - o.s.ax, o.s.bz - o.s.az);
    const k = l.filter((o) => rank(o.r) === rank(l[0].r) && Math.abs(Math.sin(h(o) - h(l[0]))) < 0.3); if (!k.length) { console.log('NO PLACE for', name); continue; }
    for (const q of k) if (!cross.some((c) => hyp(c.x - q.x, c.z - q.z) < (c.q.r === q.r ? 40 : 3))) cross.push({ x: q.x, z: q.z, q, more: name }); continue;
  }
  let b = null; for (const v of V.values()) if (meet(v) && !v.in.some((e) => e.r.bridge || e.r.walk) && angles(v.in) > 1) { const d = hyp(v.x - x, v.z - z); if (d < 25 && (!b || d < b[0])) b = [d, v]; }
  if (!b) console.log('NO PLACE for', name); else { if (!seeds.has(b[1])) seeds.set(b[1], 2); b[1].more = name; }
}
/* ---------- one junction: all corners that belong together ---------- */
const up = new Map(), top = (v) => { while (up.get(v) !== v) v = up.get(v); return v; }; for (const v of seeds.keys()) up.set(v, v);
const reach = (v, far, f) => { const D = new Map([[v, 0]]), l = [v]; while (l.length) { const a = l.shift(), d = D.get(a); for (const b of a.near) { const e = d + hyp(a.x - b.x, a.z - b.z); if (e <= far && !(D.get(b) <= e) && ![...a.in, ...a.out].some((q) => (q.a === b || q.b === b) && q.r.bridge)) { D.set(b, e); l.push(b); f(b, e); } } } };
for (const v of [...seeds.keys()]) reach(v, 34, (b, d) => { if (b === v || !(up.has(b) || major(b) || (v.more && d < 14 && meet(b)))) return; if (!up.has(b)) up.set(b, b); up.set(top(b), top(v)); });
for (const a of up.keys()) for (const b of up.keys()) if (a !== b && top(a) !== top(b) && hyp(a.x - b.x, a.z - b.z) < 27) up.set(top(b), top(a)); // two junctions almost in one place would fight each other
const J = new Map(); for (const v of up.keys()) { const t = top(v); (J.get(t) ?? J.set(t, new Set()).get(t)).add(v); }
// what lies between the corners belongs to the junction too
for (const core of J.values()) for (const v of [...core]) for (const e of v.out) { let q = e, len = e.len, way = []; while (!core.has(q.b) && q.b.near.size === 2 && len < 34) { way.push(q.b); q = q.b.out.find((o) => o.b !== q.a); if (!q) break; len += q.len; } if (q && core.has(q.b)) for (const w of way) core.add(w); }

/* ---------- streets that lead in ---------- */
const right = (h) => [-Math.cos(h), Math.sin(h)]; // to the right of somebody looking along h (sin h, cos h)
const dist = (r, x, z) => { let d = 1e9; for (let i = 0; i + 3 < r.p.length; i += 2) { const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, hyp(x - ax - dx * t, z - az - dz * t)); } return d; };
const CLEAR = 6.2, why = {}, note = (k) => (why[k] = (why[k] ?? 0) + 1), arms = [], out = [];
function lineOf(e, core, id) { // from the corner back along the street until the crossing street is far enough away
  const res = [], go = (e, far, big) => {
    const n = Math.max(1, Math.ceil(e.len / 0.5));
    for (let k = 0; k <= n; k++) {
      const t = 1 - k / n, x = e.a.x + (e.b.x - e.a.x) * t, z = e.a.z + (e.b.z - e.a.z) * t, d = far + e.len * (1 - t); if (d > 34) break;
      let c = 99; for (const q of geo.roadsAt(x, z)) if (rank(q.r) && !q.r.bridge && q.r !== e.r && id.has(q.r)) { const l = hyp(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, s = Math.abs(((q.s.bx - q.s.ax) * Math.cos(e.h) - (q.s.bz - q.s.az) * Math.sin(e.h)) / l); if (s > 0.5) c = Math.min(c, q.e); }
      if (c >= CLEAR && d >= 5) { res.push({ x, z, h: e.h, r: e.r, d }); return; }
    }
    if (far + e.len > 34) { note('no room for a line'); return; }
    const prev = e.a.in.filter((o) => o.a !== e.b && Math.abs(wrap(o.h - e.h)) < 1.05 && !core.has(o.a)); if (!prev.length) { const w = Math.min(e.len * 0.5, 6); res.push({ x: e.a.x + Math.sin(e.h) * 0.6, z: e.a.z + Math.cos(e.h) * 0.6, h: e.h, r: e.r, d: far + e.len, end: w }); return; }
    for (const o of prev) go(o, far + e.len);
  };
  go(e, 0); return res;
}
const near = (x, z) => stops.some((q) => q.w && Math.abs(q.x - x) < 20 && Math.abs(q.z - z) < 20 && (() => { const dx = x - q.x, dz = z - q.z, s = Math.sin(q.t), c = Math.cos(q.t); return Math.abs(dx * c - dz * s) < q.w + 0.3 && Math.abs(dx * s + dz * c) < q.d + 0.3; })());
const rooms = geo.roomsIn(-1e6, -1e6, 1e6, 1e6), door = (x, z) => rooms.some((r) => Math.abs(r.x - x) < 9 && Math.abs(r.z - z) < 9 && hyp(r.x - x, r.z - z) < Math.min(4, r.w / 2));
// free pavement: not on a street or bridge, in or at a house, on stairs, in a gas station, at a bus stop or in front of a shop
const stand = (x, z) => { const s = geo.street(x, z); return s.d > 0.22 && !geo.inside(x, z) && geo.wallDist(x, z, 0.6) > 0.35 && !near(x, z) && !geo.roadsAt(x, z).some((q) => q.r.bridge && q.e < 0.6) && geo.onStair(x, z) === null && !geo.pad(x, z, 0.5) && !door(x, z); };
// and beside the street, not up on a wall: for the posts across the junction and the ones for people
const beside = (x, z, y) => stand(x, z) && geo.street(x, z).p < 0.6 && Math.abs(geo.ground(x, z) - y) < 1.2;
for (const core of J.values()) {
  const id = new Set(); for (const v of core) for (const e of [...v.in, ...v.out]) id.add(e.r);
  let A = []; for (const v of core) for (const e of v.in) if (!core.has(e.a)) for (const l of lineOf(e, core, id)) if (!A.some((q) => hyp(q.x - l.x, q.z - l.z) < 0.8 && Math.abs(wrap(q.h - l.h)) < 0.5)) A.push(l);
  if (A.length < 2) { note('only one street leads in'); continue; }
  // streets that come from the same side have green together: one side after the other, as in Amman
  let G = []; for (const a of A.sort((p, q) => rank(q.r) - rank(p.r))) { const g = G.find((g) => Math.abs(wrap(g.h - a.h)) < 0.8); g ? g.l.push(a) : G.push({ h: a.h, l: [a] }); }
  while (G.length > 4) { let b = null; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const d = Math.abs(wrap(G[i].h - G[j].h)); if (!b || d < b[0]) b = [d, i, j]; } G[b[1]].l.push(...G[b[2]].l); G.splice(b[2], 1); }
  if (G.length < 2) { note('all streets come from one side'); continue; }
  G.sort((a, b) => a.h - b.h);
  let cx = 0, cz = 0; for (const v of core) { cx += v.x / core.size; cz += v.z / core.size; } const R = Math.max(...A.map((a) => hyp(a.x - cx, a.z - cz)));
  const sure = [...core].some((v) => seeds.get(v) === 1), more = [...core].find((v) => v.more)?.more; if (!sure && !more && (R > 40 || A.length > 6)) { note('a guess at a big circle'); continue; }
  out.push({ x: cx, z: cz, R, real: sure ? 1 : 0, clear: Math.min(3.2, 1.2 + R * 0.05), G, id, more });
}
// lights in the middle of a street, for people who cross
for (const c of cross) {
  if (out.some((j) => !j.walk && (c.more ? j.G.some((g) => g.l.some((a) => hyp(a.x - c.x, a.z - c.z) < 25)) : hyp(j.x - c.x, j.z - c.z) < 60))) { if (c.more) console.log('TOO NEAR another light:', c.more); note('real light beside another junction'); continue; }
  const { q } = c, h = Math.atan2(q.s.bx - q.s.ax, q.s.bz - q.s.az), l = (q.r.one ? [h] : [h, h + Math.PI]).map((h) => ({ x: c.x - Math.sin(h) * 2.6, z: c.z - Math.cos(h) * 2.6, h, r: q.r })), o = out.find((j) => j.walk && j.G[0].l.some((a) => hyp(a.x - c.x, a.z - c.z) < 34));
  if (o) o.G[0].l.push(...l); else out.push({ x: c.x, z: c.z, R: 5, real: c.more ? 0 : 1, walk: 1, more: c.more, clear: 9, G: [{ h, l, walk: 1 }] }); // both halves of a wide road change together
}

/* ---------- poles ---------- */
let poles = 0, bare = 0, across = 0, men = 0; const put = [], r2 = (v) => Math.round(v * 100) / 100, taken = (x, z, m) => put.some((q) => hyp(q[0] - x, q[1] - z) < m);
const pole = new Map(); // first the big ones for all lines, then the small ones where there is room left
for (const j of out) for (const g of j.G) for (const a of g.l) {
  const [rx, rz] = right(a.h), fx = Math.sin(a.h), fz = Math.cos(a.h), w = a.r.w; let p = null; const free = (x, z) => !a.r.bridge && stand(x, z);
  // on the right, a step past the line; else on the left of a one-way street. Wide streets, and all of our own places, get an arm over the lanes
  for (const s of a.r.one ? [1, -1] : [1]) for (const f of [1.1, 0.4, 1.9, -0.4, 2.8, -1.2, 3.8]) for (const o of [0.5, 0.8, 1.2, 1.7]) { if (p) break; const x = a.x + fx * f + rx * s * (w / 2 + o), z = a.z + fz * f + rz * s * (w / 2 + o); if (free(x, z)) p = [r2(x), r2(z), s, r2(w >= 7.9 || j.more ? (a.r.one ? w / 2 + o - 0.4 : w / 4 + o + 0.4) : 0)]; }
  if (p && taken(p[0], p[1], 2)) p = null; else if (p) put.push(p); // one pole is enough for two lines side by side
  p ? poles++ : bare++; pole.set(a, p);
}
const file = out.map((j) => { const widest = Math.max(...j.G.flatMap((g) => g.l.map((a) => a.r.w))); return { x: r2(j.x), z: r2(j.z), r: r2(j.R), real: j.real, ...(j.more ? { name: j.more } : {}), clear: r2(j.walk ? 5 + widest / 1.2 : j.clear), green: j.G.map((g) => (g.walk ? 20 : Math.max(...g.l.map((a) => rank(a.r))) >= 3 ? 10 : 7)),
  arms: j.G.flatMap((g, k) => g.l.map((a) => {
    const [rx, rz] = right(a.h), fx = Math.sin(a.h), fz = Math.cos(a.h), w = a.r.w, y = geo.ground(a.x, a.z), p = pole.get(a); let far = null, man = null;
    // a second one behind the junction, for the first car in the queue: past the last street that crosses
    if (!j.walk && !a.r.bridge) {
      let last = 0; for (let f = 3; f < 44; f += 0.5) for (const q of geo.roadsAt(a.x + fx * f, a.z + fz * f)) if (rank(q.r) && !q.r.bridge && j.id.has(q.r) && q.e < 0) { const l = hyp(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1; if (Math.abs((q.s.bx - q.s.ax) * fz - (q.s.bz - q.s.az) * fx) / l > 0.5) last = f; }
      if (last) for (let f = last + 0.8; f < last + 9 && !far; f += 0.8) for (const s of [1, -1]) for (const o of [0.5, 1, 1.6, 2.4]) { const x = a.x + fx * f + rx * s * (w / 2 + o), z = a.z + fz * f + rz * s * (w / 2 + o); if (!far && beside(x, z, y) && !taken(x, z, 1.4)) far = [r2(x), r2(z)]; }
      if (far) { put.push(far); across++; }
    }
    // people look at the light on the other side: one hangs on the pole, one stands on the kerb without a pole
    if (p) for (const f of [1.1, 0.6, 4.4, 4.9, 0.1, 5.5]) for (const o of [0.5, 0.8, 1.2]) { const x = a.x + fx * f - rx * p[2] * (w / 2 + o), z = a.z + fz * f - rz * p[2] * (w / 2 + o); if (!man && beside(x, z, y) && !taken(x, z, 0.9)) man = [r2(x), r2(z)]; }
    if (man) { put.push(man); men++; }
    return [r2(a.x), r2(a.z), Math.round(wrap(a.h) * 1000) / 1000, w, a.r.one ? 1 : 0, k, ...(p ? [p] : far || man ? [0] : []), ...(far || man ? [far ?? 0, ...(man ? [man] : [])] : [])];
  })) }; });
fs.writeFileSync(file_, JSON.stringify({ about: 'Traffic lights. real 1: the light is on OpenStreetMap (c) contributors, ODbL. real 0: our guess. arms: x, z of the stop line, direction, width of the street, one-way, turn; then [x, z of the pole, side, length of its arm], [x, z of a second one across the junction], [x, z of the one for people], 0 = none. name: a place on our own list. Made by tools/lights.mjs', list: file }));
console.log('real lights on the map', real.length, 'not on a street', lost, '| junctions', file.length, 'real', file.filter((j) => j.real).length, 'guessed', file.filter((j) => !j.real).length, 'crossings', cross.length);
console.log('stop lines', file.reduce((n, j) => n + j.arms.length, 0), 'with a pole', poles, 'without', bare, 'across the junction', across, 'for people', men, '| turns', JSON.stringify(file.reduce((o, j) => ((o[j.green.length] = (o[j.green.length] ?? 0) + 1), o), {})), 'widest', Math.max(...file.map((j) => j.r)), 'left out', JSON.stringify(why), 'KB', Math.round(fs.statSync(file_).size / 1024));
