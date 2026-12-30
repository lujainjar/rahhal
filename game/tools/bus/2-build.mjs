// Puts the real bus lines of Amman on the game's streets and finds room for the stops. Writes public/bus/lines.json and stops.json.
// node tools/bus/2-build.mjs <lines.json> <stops.json> [route numbers, for a test]
// lines.json: { names: [[no, text with the Arabic name, English name, fare]], R: [[no, colour, [out line, back line]]] },
// read from the operator's public route map, https://www.ammanbus.jo/en/routes
// stops.json: { S: { id: [English, Arabic, lat, lon] }, R: { "no|direction": { s: "id id ...", t: [trips on a working day, first, last] } } },
// read from the operator's trip site, https://online.ammanbus.jo/#/routes
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Geo } from '../../src/city/geo.js';
import { rim, cross } from '../../src/city/space.js';
const here = path.dirname(fileURLToPath(import.meta.url)), pub = path.join(here, '../../public/');
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const src = JSON.parse(fs.readFileSync(process.argv[2])), OP = JSON.parse(fs.readFileSync(process.argv[3])), only = process.argv.slice(4), osm = JSON.parse(fs.readFileSync(path.join(here, 'osm-stops.json'))), ST = JSON.parse(fs.readFileSync(path.join(here, 'stations.json')));
const LON = 35.9275, LAT = 31.95, xz = ([a, b]) => [(a - LON) * 94460, (LAT - b) * 110868], W = 35.803, E = 36.018, S = 31.868, N = 32.053, on = ([a, b]) => a > W && a < E && b > S && b < N;
const geo = await new Geo(pub).open(), m = geo.meta;
await geo.need(m.x0 * m.region, m.z0 * m.region, m.x1 * m.region, m.z1 * m.region);
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- streets as a graph ---------- */
const DRIVE = /motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified|service|unknown/, SPEED = { motorway: 17, trunk: 14, primary: 12, secondary: 10, tertiary: 8.5, residential: 6, living_street: 4, unclassified: 6.5, service: 7, unknown: 5 };
const V = new Map(), verts = [], edges = [], HC = 60, grid = new Map(), seen = new Set();
const vid = (x, z) => { const k = Math.round(x * 10) + ',' + Math.round(z * 10); let i = V.get(k); if (i === undefined) { V.set(k, (i = verts.length)); verts.push({ x, z, o: [] }); } return i; };
for (const l of geo.nodes.values()) for (const [r] of l) {
  if (seen.has(r)) continue; seen.add(r);
  if (!DRIVE.test(r.c)) continue;
  r.brt = m.names[r.n]?.[0] === 'Bus Rapid Transport';
  for (let i = 0; i + 3 < r.p.length; i += 2) {
    const a = vid(r.p[i], r.p[i + 1]), b = vid(r.p[i + 2], r.p[i + 3]); if (a === b) continue;
    const A = verts[a], B = verts[b], len = hyp(B.x - A.x, B.z - A.z);
    for (const [s, t] of r.one ? [[a, b]] : [[a, b], [b, a]]) {
      const e = { id: edges.length, a: s, b: t, len, r }; edges.push(e); verts[s].o.push(e);
      const P = verts[s], Q = verts[t];
      for (let u = Math.floor((Math.min(P.x, Q.x) - 45) / HC); u <= Math.floor((Math.max(P.x, Q.x) + 45) / HC); u++) for (let v = Math.floor((Math.min(P.z, Q.z) - 45) / HC); v <= Math.floor((Math.max(P.z, Q.z) + 45) / HC); v++) { const k = u * 9973 + v; (grid.get(k) ?? grid.set(k, []).get(k)).push(e); }
    }
  }
}
console.log('streets', seen.size, 'corners', verts.length, 'pieces', edges.length);
const cost = (e, brt) => e.len * (e.r.brt ? (brt ? 0.8 : 3) : 1);
function near(x, z, tx, tz, brt) {
  const l = [];
  for (const e of grid.get(Math.floor(x / HC) * 9973 + Math.floor(z / HC)) ?? []) {
    const A = verts[e.a], B = verts[e.b], ux = (B.x - A.x) / e.len, uz = (B.z - A.z) / e.len, t = clamp((x - A.x) * ux + (z - A.z) * uz, 0, e.len), d = hyp(x - A.x - ux * t, z - A.z - uz * t);
    if (d > 42) continue;
    const c = ux * tx + uz * tz; if (c < -0.2) continue;
    l.push({ e, t, cost: (d / 9) ** 2 + (1 - c) * 2.5 + (e.r.brt && !brt ? 5 : 0) + (e.r.brt && brt ? -1 : 0) });
  }
  return l.sort((a, b) => a.cost - b.cost).slice(0, 10);
}
// shortest ways from the end of a piece, not longer than `max`
function reach(v, max, brt) {
  const D = new Map([[v, { d: 0, w: 0, e: null }]]), q = [[0, v]];
  while (q.length) {
    let k = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[k][0]) k = i;
    const [w, u] = q.splice(k, 1)[0], o = D.get(u); if (o.done) continue; o.done = 1;
    for (const e of verts[u].o) { const d = o.d + e.len, nw = w + cost(e, brt); if (d > max) continue; const p = D.get(e.b); if (!p || nw < p.w - 1e-6) { D.set(e.b, { d, w: nw, e }); q.push([nw, e.b]); } }
  }
  return D;
}
function match(line, brt) {
  const P = [], step = 30;
  for (let i = 0, c = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], L = hyp(bx - ax, bz - az); if (!L) continue; for (; c < L; c += step) P.push([ax + (bx - ax) * c / L, az + (bz - az) * c / L]); c -= L; }
  P.push(line[line.length - 1]);
  for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; P[i].tx = (b[0] - a[0]) / l; P[i].tz = (b[1] - a[1]) / l; }
  let prev = null, chains = [], gaps = 0;
  const finish = (l) => { if (!l) return; let c = l.reduce((a, b) => (a.sum < b.sum ? a : b)); const out = []; for (; c; c = c.from) out.push(c); chains.push(out.reverse()); };
  for (let i = 0; i < P.length; i++) {
    const [x, z] = P[i], C = near(x, z, P[i].tx, P[i].tz, brt).map((c) => ({ ...c, sum: Infinity }));
    if (!C.length) { P[i].skip = 1; continue; }
    if (!prev) { for (const c of C) c.sum = c.cost; prev = C; prev.i = i; continue; }
    const gc = hyp(x - P[prev.i][0], z - P[prev.i][1]), max = gc * 2 + 120;
    for (const p of prev) {
      const D = reach(p.e.b, max, brt), rest = p.e.len - p.t;
      for (const c of C) {
        let d = null, via = null;
        if (c.e === p.e && c.t >= p.t - 3) d = c.t - p.t, via = 0;
        else { const o = D.get(c.e.a); if (o) { d = rest + o.d + c.t; via = D; } }
        if (d === null) continue;
        const s = p.sum + c.cost + Math.abs(d - gc) / 9 + (via ? 0.05 : 0);
        if (s < c.sum) { c.sum = s; c.from = p; c.via = via; }
      }
    }
    let ok = C.filter((c) => c.sum < Infinity);
    if (!ok.length) { // the map has a hole here (a tunnel, or streets that do not touch): cross it along the operator's own line
      gaps++; const p = prev.reduce((a, b) => (a.sum < b.sum ? a : b)), mid = P.slice(prev.i + 1, i);
      for (const c of C) { const A = verts[c.e.a], B = verts[c.e.b], f = c.t / c.e.len, h = hyp(A.x + (B.x - A.x) * f - P[prev.i][0], A.z + (B.z - A.z) * f - P[prev.i][1]); c.sum = p.sum + c.cost + 4 + h / 30; c.from = p; c.via = mid; }
      ok = C;
    }
    prev = ok; prev.i = i;
  }
  finish(prev);
  // back to a list of street pieces
  return { gaps, runs: chains.filter((c) => c.length > 3).map((c) => {
    const at = (q) => { const A = verts[q.e.a], B = verts[q.e.b], f = q.t / q.e.len; return [A.x + (B.x - A.x) * f, A.z + (B.z - A.z) * f]; };
    const l = [{ e: c[0].e, s0: c[0].t }];
    for (let i = 1; i < c.length; i++) {
      if (c[i].via === 0) continue;
      if (Array.isArray(c[i].via)) { l[l.length - 1].s1 = c[i - 1].t; l.push({ jump: [at(c[i - 1]), ...c[i].via, at(c[i])] }, { e: c[i].e, s0: c[i].t }); continue; }
      const w = [], D = c[i].via; let v = c[i].e.a; while (D.get(v).e) { w.push({ e: D.get(v).e }); v = D.get(v).e.a; } l.push(...w.reverse(), { e: c[i].e });
    }
    l[l.length - 1].s1 = c[c.length - 1].t; return l;
  }) };
}
/* ---------- from street pieces to the way a bus drives ---------- */
const lane = (r) => (r.brt || r.w < 5 ? 0 : r.one ? Math.max(0, r.w / 2 - 2.1) : Math.max(1, r.w / 2 - 1.75));
function way(l, brt) {
  // sample every 2 m, keep to the right side of the street, then smooth the corners
  let P = [];
  const piece = (ax, az, bx, bz, len, s0, s1, r) => { const ux = (bx - ax) / len, uz = (bz - az) / len, o = lane(r); for (let s = s0; s <= s1; s += 2) P.push({ x: ax + ux * s, z: az + uz * s, nx: -uz, nz: ux, o, v: r.brt ? 13 : brt && r.c === 'service' ? 11 : SPEED[r.c], b: r.bridge ? 1 : 0, w: r.w }); };
  for (const { e, s0 = 0, s1, jump } of l) {
    if (jump) { for (let i = 0; i + 1 < jump.length; i++) { const [a, b] = [jump[i], jump[i + 1]], L = hyp(b[0] - a[0], b[1] - a[1]); if (L > 0.5) piece(a[0], a[1], b[0], b[1], L, 0, L, { c: 'service', w: 4 }); } continue; }
    const A = verts[e.a], B = verts[e.b]; piece(A.x, A.z, B.x, B.z, e.len, s0, s1 ?? e.len, e.r);
  }
  const smooth = (P, keys, r, rounds) => { for (let q = 0; q < rounds; q++) { const c = P.map((p) => keys.map((k) => p[k])); for (let i = 0; i < P.length; i++) { const a = Math.max(0, i - r), b = Math.min(P.length - 1, i + r), h = Math.min(i - a, b - i); keys.forEach((k, m) => { let s = 0; for (let j = i - h; j <= i + h; j++) s += c[j][m]; P[i][k] = s / (2 * h + 1); }); } } };
  smooth(P, ['o'], 6, 2); smooth(P, ['nx', 'nz'], 2, 1);
  for (const p of P) { const q = hyp(p.nx, p.nz) || 1; p.x += (p.nx / q) * p.o; p.z += (p.nz / q) * p.o; }
  smooth(P, ['x', 'z'], 2, 2);
  P = P.filter((p, i) => !i || hyp(p.x - P[i - 1].x, p.z - P[i - 1].z) > 0.25);
  return P;
}
const lengthen = (P) => { let s = 0; P.forEach((p, i) => { if (i) s += hyp(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = s; }); return s; };
function thin(P) { // leave out points that change nothing
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
  while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const A = P[a], B = P[b], L = hyp(B.x - A.x, B.z - A.z) || 1; let w = 0, k = -1; for (let i = a + 1; i < b; i++) { const p = P[i], t = clamp(((p.x - A.x) * (B.x - A.x) + (p.z - A.z) * (B.z - A.z)) / L / L, 0, 1), d = hyp(p.x - A.x - (B.x - A.x) * t, p.z - A.z - (B.z - A.z) * t) + (p.b !== P[i - 1].b || Math.abs(p.v - P[i - 1].v) > 0 ? 1 : 0); if (d > w) { w = d; k = i; } } if (w > 0.18) { keep[k] = 1; st.push([a, k], [k, b]); } }
  return P.filter((_, i) => keep[i]);
}
/* ---------- stops ---------- */
const line = (no) => src.R.find((r) => r[0] === no)[2][0].map(xz);
const atKm = ([no, km]) => { const l = line(no); let s = km * 1000; for (let i = 0; i + 1 < l.length; i++) { const L = hyp(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); if (s <= L) return [l[i][0] + (l[i + 1][0] - l[i][0]) * s / L, l[i][1] + (l[i + 1][1] - l[i][1]) * s / L]; s -= L; } return l[l.length - 1]; };
const group = {}; for (const k of ['trunk', 'west', 'east', 'raghadan']) group[k] = ST[k].map(([en, ar, at, how]) => { const [x, z] = typeof at[0] === 'string' ? atKm(at) : xz(at); return { en, ar, x, z, how, brt: 1 }; });
// the operator's own stops. Fast bus stations keep our cleaned English names
const stations = [...group.trunk, ...group.west, ...group.east, ...group.raghadan], opStop = new Map();
for (const [id, [en, ar, lat, lon]] of Object.entries(OP.S)) { const [x, z] = xz([+lon, +lat]); opStop.set(id, { id, en: en.trim().replace(/\s+/g, ' ').replace(/Collage/, 'College').replace(/\bST\b/, 'St'), ar: ar.trim().replace(/\s+/g, ' ').replace(/^م\.\s*/, 'مجمع '), x, z, how: 'operator' }); }
const FLIP = ['98', '104', '107', '58']; // lines that the trip site names the other way round
function realStops(no, d, brt) { // the stops of this way, in riding order
  const R = OP.R[`${no}|${d}`]; if (!R) return null; const q = { t: R.t, l: R.s.split(' ').map((i) => opStop.get(i)) };
  return { t: q.t, l: q.l.filter((s) => s.x > xz([W, 0])[0] && s.x < xz([E, 0])[0] && s.z < xz([0, S])[1] && s.z > xz([0, N])[1]).map((s) => { if (!brt) return s; const m = stations.map((g) => [hyp(g.x - s.x, g.z - s.z), g]).sort((a, b) => a[0] - b[0])[0]; return { ...s, en: m[0] < 220 ? m[1].en : s.en, brt: 1 }; }) };
}
// where along the way each stop is: near its real place, and always further on than the stop before
function along(P, l) {
  let prev = [{ s: -1, c: 0, from: null }];
  l.forEach((q, i) => {
    const C = []; let m = null; for (let k = 0; k + 1 < P.length; k++) { const p = P[k], d = hyp(p.x - q.x, p.z - q.z), nx = P[k + 1].x - p.x, nz = P[k + 1].z - p.z, right = ((q.x - p.x) * -nz + (q.z - p.z) * nx) > 0; if (d > 160) { if (m) C.push(m); m = null; continue; } const c = d + (right || d < 6 ? 0 : 6); if (!m || c < m.c0) { if (m && p.s - m.s > 250) { C.push(m); } m = { s: p.s, c0: c, d }; } else if (p.s - m.s > 250) { C.push(m); m = { s: p.s, c0: c, d }; } } if (m) C.push(m);
    const next = [];
    for (const c of C) { let b = null; for (const p of prev) if (p.s < c.s + 1 && (!b || p.c < b.c)) b = p; if (b) next.push({ s: c.s, d: c.d, q, c: b.c + c.c0, from: b }); }
    for (const p of prev) next.push({ ...p, c: p.c + 200 }); // or leave it out
    prev = next.sort((a, b) => a.c - b.c).slice(0, 24);
  });
  const o = []; for (let c = prev[0]; c?.q; c = c.from) o.push([c.s, c.q, c.d]); return o.reverse();
}
const NOT = /Nazareth|Jerash|Petra|Dead Sea|Madaba|Serviis|سرفيس|سرافيس|GJU|الألمانية|مطار|Airport|JETT|كراج|جرش|share taxi|اربد/i;
const ours = [...group.trunk, ...group.west, ...group.east];
const plain = osm.filter((o) => o.kind !== 'bus_station' && !(NOT.test(o.en + o.ar + o.who)) && !/[ﺸﺮﻛﺔ]/.test(o.who) && !o.tactile && on([o.lon, o.lat])).map((o) => { const [x, z] = xz([o.lon, o.lat]); return { x, z, en: /^(bus sto|brt|bus$)/i.test(o.en) ? '' : o.en, ar: /^(موقف باصات?|موقف حافلة)$/.test(o.ar.trim()) ? '' : o.ar, how: 'map' }; }).filter((o) => !ours.some((s) => s.how !== 'street' && hyp(s.x - o.x, s.z - o.z) < 12));
const out = { about: 'Bus lines of Amman on the game streets. Route numbers, names, fares and lines: Vision City Bus public route map, read 29 Dec 2026. Stops, their names and order, and trips per day: Vision City Bus trip site, read 30 Dec 2026. Stops without a line: OpenStreetMap contributors (ODbL). Some English station names: Wikipedia. Made by tools/bus/2-build.mjs.', stops: [], routes: [] }, stats = { shelter: 0, platform: 0, pole: 0, none: 0 };
const boxes = [];
function room(x, z, tx, tz, w, d, len) { // is this place free: off every street, off every house, level enough?
  const o = { x, z, w, d, t: Math.atan2(tx, tz), y0: 0, y1: 1 }, n = Math.ceil(d / 2), ys = [];
  if (boxes.some((b) => cross(b, { ...o, w: w + 0.3, d: d + 0.5 }))) return null;
  for (let i = -n; i <= n; i++) for (const s of [-1, 0, 1]) { const px = x + tx * d * i / n - tz * w * s, pz = z + tz * d * i / n + tx * w * s; if (geo.street(px, pz).d < 0.3 || geo.wallDist(px, pz, 0.7) < 0.6) return null; for (const q of geo.roadsAt(px, pz)) if (q.r.bridge && q.e < 0.6) return null; ys.push(geo.ground(px, pz)); }
  if (geo.ledge(x, z, 1.2)) return null;
  const hi = Math.max(...ys), lo = Math.min(...ys); return hi - lo > (len > 8 ? 1.1 : 0.55) ? null : { hi, lo };
}
function build(st, P, s, side = 1) { // the shape that fits best beside the way at s
  const K = st.brt ? [['platform', 1.5, 14], ['platform', 1.4, 9], ['platform', 1.2, 6], ['shelter', 0.75, 2]] : [['shelter', 0.75, 2]];
  for (const [kind, w, d] of [...K, ['pole', 0.25, 0.25]]) for (let k = 0; k <= 36; k += 3) for (const g of k ? [-1, 1] : [1]) {
    const S2 = s + k * g, i = P.findIndex((p) => p.s >= S2); if (i < 1 || i > P.length - 2) continue;
    const p = P[i], q = P[i + 1], L = hyp(q.x - p.x, q.z - p.z) || 1, tx = (q.x - p.x) / L, tz = (q.z - p.z) / L;
    if (d > 3) { const a = P[Math.max(0, i - 6)], b = P[Math.min(P.length - 1, i + 6)], l = hyp(b.x - a.x, b.z - a.z) || 1; if (((b.x - a.x) * tx + (b.z - a.z) * tz) / l < 0.985) continue; }
    if (p.b) continue;
    for (let off = 1.9 + w; off < (kind === 'platform' ? 5.5 : 9); off += 0.35) { const x = p.x - tz * off * side, z = p.z + tx * off * side, r = room(x, z, tx, tz, w, d, d * 2); if (r) return { kind, x, z, t: Math.atan2(tx * side, tz * side), w, d, y: +(r.hi + (kind === 'platform' ? 0.22 : 0.12)).toFixed(2), lo: +r.lo.toFixed(2), s: S2 }; }
  }
  return null;
}
function stop(st, P, s, no) {
  // one real stop used by several lines in the same direction is one thing in the city
  const i = Math.max(1, P.findIndex((p) => p.s >= s)), a = P[i - 1], b = P[i], t = Math.atan2(b.x - a.x, b.z - a.z);
  let k = out.stops.findIndex((o) => o.en === st.en && o.ar === st.ar && (o.id === undefined || o.id === st.id || st.brt) && Math.abs(Math.atan2(Math.sin(o.t - t), Math.cos(o.t - t))) < 0.9 && hyp(o.x - b.x, o.z - b.z) < (st.id && !st.brt ? 30 : 48) && !!o.brt === !!st.brt);
  if (k < 0) {
    const f = build(st, P, s); stats[f?.kind ?? 'none']++;
    if (!f) { k = out.stops.push({ en: st.en, ar: st.ar, x: +b.x.toFixed(1), z: +b.z.toFixed(1), t: +t.toFixed(3), kind: 'none', how: st.how, brt: st.brt, routes: [] }) - 1; } else {
      boxes.push({ x: f.x, z: f.z, w: f.w, d: f.d, t: f.t, y0: 0, y1: 1 });
      k = out.stops.push({ en: st.en, ar: st.ar, x: +f.x.toFixed(2), z: +f.z.toFixed(2), t: +f.t.toFixed(4), kind: f.kind, w: f.w, d: f.d, y: f.y, lo: f.lo, how: st.how, brt: st.brt, routes: [] }) - 1; }
  }
  const o = out.stops[k]; if (st.id) o.id ??= st.id; if (!o.routes.includes(no)) o.routes.push(no);
  return k;
}
const proj = (P, x, z) => { let best = null; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = hyp(b.x - a.x, b.z - a.z) || 1, t = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / L / L, 0, 1), px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t, d = hyp(x - px, z - pz); if (!best || d < best.d) best = { d, s: a.s + t * L, right: ((x - px) * -(b.z - a.z) + (z - pz) * (b.x - a.x)) / L }; } return best; };

/* ---------- every line ---------- */
// stations first, so the big platforms get their room
let lost = 0, kept = 0; const offs = [];
const order = src.R.filter((r) => !only.length || only.includes(r[0])).sort((a, b) => (+b[0] >= 98) - (+a[0] >= 98) || +a[0] - +b[0]);
for (const [no, color, g] of order) {
  const nm = src.names.find((n) => n[0] === no), ar = nm[1].slice(no.length + 1).replace(nm[2], '').trim(), brt = +no >= 98, r = { no, ar, en: nm[2], fare: nm[3].replace(/[^\d.]/g, ''), color, brt, ways: [] };
  if (!g) { console.log(no, 'no line published'); r.missing = 1; out.routes.push(r); continue; }
  // the trip site draws each direction by itself, so its two lines are used. Way 0 goes to the last name of the line
  const DIR = FLIP.includes(no) ? [1, 0] : [0, 1], [A, B] = DIR.map((d) => OP.P[`${no}|${d}`].split(' ').map((q) => q.split(',').map(Number)));
  r.cut = !(A.every(on) && B.every(on));
  const info = [];
  for (const [w, L] of [A, B].entries()) {
    // the part that is inside the game's map
    let best = [], cur = []; for (const p of L) { if (on(p)) { cur.push(p); if (cur.length > best.length) best = cur; } else cur = []; }
    if (best.length < 3) continue;
    const { runs, gaps } = match(best.map(xz), brt), l = runs.sort((a, b) => b.length - a.length)[0]; if (!l) { info.push('NO MATCH'); continue; }
    const P = way(l, brt), total = lengthen(P), real = best.map(xz).reduce((s, p, i, a) => s + (i ? hyp(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0);
    // how far the way is from the operator's line, every 50 m
    let off = 0, n = 0, far = 0; const R0 = best.map(xz).map(([x, z]) => ({ x, z, s: 0 })); for (let s = 0, i = 0; i < P.length; i++) if (P[i].s >= s) { s += 50; const d = proj(R0, P[i].x, P[i].z).d; off += d; n++; if (d > 30) far++; }
    const first = L[0] === best[0], last = L[L.length - 1] === best[best.length - 1], ends = ar.split(/\s*[/–]\s*/), endsEn = nm[2].split(' – ');
    const op = realStops(no, DIR[w], brt), S_ = op ? along(P, op.l) : []; if (op) { r.t ??= op.t; const miss = op.l.filter((q) => !S_.some((s) => s[1] === q)); lost += miss.length; kept += S_.length; for (const s of S_) offs.push(s[2]); if (miss.length) info.push('LOST ' + miss.map((q) => q.en).join(', ')); }
    // the two ends of the line, as the operator draws them
    const term = (name, en, s) => { if (!S_.some(([k]) => Math.abs(k - s) < (op ? 400 : 160))) S_.push([s, { en, ar: name, x: 0, z: 0, how: 'end', brt: brt ? 1 : undefined }]); };
    if (first) term(ends[w ? ends.length - 1 : 0], endsEn[w ? endsEn.length - 1 : 0], 14);
    if (last) term(ends[w ? 0 : ends.length - 1], endsEn[w ? 0 : endsEn.length - 1], total - 14);
    S_.sort((a, b) => a[0] - b[0]);
    const stops = []; for (const [s, q] of S_) { const k = stop(q, P, s, no), f = out.stops[k], at = clamp(proj(P, f.x, f.z).s, 8, total - 4); if (!stops.length || (at - stops[stops.length - 1][0] > 45 && k !== stops[stops.length - 1][1])) stops.push([Math.round(at * 10) / 10, k]); }
    stops.sort((a, b) => a[0] - b[0]);
    const T2 = thin(P); lengthen(T2); let px = 0, pz = 0; const p = []; for (const q of T2) { const x = Math.round(q.x * 10), z = Math.round(q.z * 10); p.push(x - px, z - pz); px = x; pz = z; }
    const v = []; T2.forEach((q, i) => { const k = q.v * 2 + q.b * 100; if (!v.length || v[v.length - 1] !== k) v.push(i, k); });
    r.ways.push({ p, v, stops });
    info.push(`${(total / 1000).toFixed(1)}km/${(real / 1000).toFixed(1)} gaps${gaps} off${(off / n).toFixed(1)}m far${far}/${n} stops${stops.length}`);
  }
  out.routes.push(r); console.log(no, r.cut ? 'cut' : '', info.join(' | '));
}
// real mapped stops that no line passes are still there in the street
let alone = 0; if (!only.length) for (const q of plain) {
  if (out.stops.some((o) => hyp(o.x - q.x, o.z - q.z) < 70)) continue;
  let b = null; for (const e of geo.roadsAt(q.x, q.z)) if (e.r.drive && !e.r.bridge && (!b || e.e < b.e)) b = e; if (!b) continue;
  const L = hyp(b.s.bx - b.s.ax, b.s.bz - b.s.az), sg = ((q.x - b.x) * -(b.s.bz - b.s.az) + (q.z - b.z) * (b.s.bx - b.s.ax)) >= 0 ? 1 : -1, tx = (b.s.bx - b.s.ax) / L * sg, tz = (b.s.bz - b.s.az) / L * sg, o = Math.max(0, b.r.w / 2 - 1.75), P = []; for (let s = -40; s <= 40; s += 2) P.push({ x: b.x + tx * s - tz * o, z: b.z + tz * s + tx * o, b: 0 }); lengthen(P);
  const f = build(q, P, 40); if (f && hyp(f.x - q.x, f.z - q.z) < 45) { boxes.push(f); alone++; out.stops.push({ en: q.en, ar: q.ar, x: +f.x.toFixed(2), z: +f.z.toFixed(2), t: +f.t.toFixed(4), kind: f.kind, w: f.w, d: f.d, y: f.y, lo: f.lo, how: 'map', routes: [] }); }
}
out.routes.sort((a, b) => a.no - b.no);
const file = path.join(pub, 'bus', only.length ? 'test.json' : 'lines.json');
// the stops have their own file, because the city builder reads it too, to keep poles, trees and parked cars off them

fs.writeFileSync(file, JSON.stringify({ about: out.about, routes: out.routes }));
offs.sort((a, b) => a - b); console.log('operator stops kept', kept, 'lost', lost, 'metres from the way, half', Math.round(offs[offs.length >> 1]), '95%', Math.round(offs[Math.floor(offs.length * 0.95)]));
for (const o of out.stops) delete o.id;
if (!only.length) fs.writeFileSync(path.join(pub, 'bus/stops.json'), JSON.stringify(out.stops));
console.log('stops', out.stops.length, JSON.stringify(stats), 'alone', alone, 'size', Math.round(fs.statSync(file).size / 1024), 'KB');
