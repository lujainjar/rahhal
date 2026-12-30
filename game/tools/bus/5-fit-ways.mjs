// After the streets got new heights and widths: finds for every piece of a bus way the street or bridge it is on, so that a bus never jumps from one to the
// other, and moves the way inside the street where that is narrower now. Writes public/bus/lines.json.   node tools/bus/5-fit-ways.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Geo, DECK } from '../../src/city/geo.js';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../public/'); globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const geo = await new Geo(pub).open(), m = geo.meta, f = pub + 'bus/lines.json', D = JSON.parse(fs.readFileSync(f)), hyp = Math.hypot; await geo.need(m.x0 * m.region, m.z0 * m.region, (m.x1 + 1) * m.region - 1, (m.z1 + 1) * m.region - 1);
// Where the way hops from a street to a bridge that it cannot reach, the bus goes round by streets that are joined.
const key = (x, z) => Math.round(x * 10) * 1e6 + Math.round(z * 10), lane = (r) => (r.w < 5 ? 0 : r.one ? Math.max(0, r.w / 2 - 2.1) : Math.max(1, r.w / 2 - 1.75));
function detour(P, no, stops) {
  const J = []; P.forEach((p, i) => { if (i && Math.abs(p.on.y - P[i - 1].on.y) > 1.8) J.push(i); }); if (!J.length) return false;
  const G = []; for (const i of J) { const g = G.at(-1); if (g && P[i].s - P[g[1]].s < 250) g[1] = i; else G.push([i, i]); } let done = false;
  for (const [j0, j1] of G.reverse()) for (const d of [30, 60, 100, 150, 220]) {
    let a = j0 - 1, b = j1; while (a > 0 && P[j0].s - P[a].s < d) a--; while (b < P.length - 1 && P[b].s - P[j1].s < d) b++; const A = P[a].on.q, B = P[b].on.q; if (!A || !B) continue;
    const ahead = (p, q) => { const f = (q.s.bx - q.s.ax) * p.tx + (q.s.bz - q.s.az) * p.tz > 0; return [f ? [q.s.bx, q.s.bz] : [q.s.ax, q.s.az], f ? [q.s.ax, q.s.az] : [q.s.bx, q.s.bz], f]; };
    const [from, , f1] = ahead(P[a], A), [, to, f2] = ahead(P[b], B); if ((A.r.one && !f1) || (B.r.one && !f2)) continue;
    const k0 = key(...from), k1 = key(...to), E = new Map([[k0, { c: 0, x: from[0], z: from[1], ux: P[a].tx, uz: P[a].tz }]]), Q = [k0], ok = new Set();
    while (Q.length) { let m = 0; for (let i = 1; i < Q.length; i++) if (E.get(Q[i]).c < E.get(Q[m]).c) m = i; const k = Q.splice(m, 1)[0], o = E.get(k); if (ok.has(k)) continue; ok.add(k); if (k === k1) break; if (o.c > 1500) break;
      for (const [r, i] of geo.nodes.get(k) ?? []) { if (!r.drive) continue; for (const t of r.one ? [1] : [1, -1]) { const n = i + t; if (n < 0 || n >= r.p.length / 2) continue; const x = r.p[n * 2], z = r.p[n * 2 + 1], L = hyp(x - o.x, z - o.z); if (L < 0.05) continue; const ux = (x - o.x) / L, uz = (z - o.z) / L, turn = ux * o.ux + uz * o.uz; if (turn < -0.35) continue; const c = o.c + L * (/service|residential|unknown/.test(r.c) ? 1.4 : 1) + (1 - turn) * 8, k2 = key(x, z), e = E.get(k2); if (!e || c < e.c) { E.set(k2, { c, x, z, ux, uz, r, i, t, from: k }); Q.push(k2); } } } }
    if (!ok.has(k1)) continue; const l = []; for (let e = E.get(k1); e; e = E.get(e.from)) l.push(e); l.reverse();
    const pts = [{ x: A.x, z: A.z }, ...l.map((e) => ({ x: e.x, z: e.z })), { x: B.x, z: B.z }], rs = [A.r, ...l.slice(1).map((e) => e.r), B.r], N = [];
    for (let i = 0; i + 1 < pts.length; i++) { const u = pts[i], v = pts[i + 1], L = hyp(v.x - u.x, v.z - u.z); if (L < 0.1) continue; const n = Math.max(1, Math.round(L / 2)); for (let j = 0; j < n; j++) { const x = u.x + (v.x - u.x) * j / n, z = u.z + (v.z - u.z) * j / n, r = rs[i]; N.push({ x, z, nx: -(v.z - u.z) / L, nz: (v.x - u.x) / L, o: lane(r), v: P[a].v, b: r.bridge ? 1 : 0 }); } }
    if (N.length < 3 || N.length * 2 > (P[b].s - P[a].s) * 4 + 500) continue;
    const sm = (K, R, T) => { for (let t = 0; t < T; t++) { const c = N.map((p) => K.map((k) => p[k])); N.forEach((p, i) => { const h = Math.min(R, i, N.length - 1 - i); K.forEach((k, m) => { let s = 0; for (let j = i - h; j <= i + h; j++) s += c[j][m]; p[k] = s / (2 * h + 1); }); }); } }; sm(['o'], 6, 2); sm(['nx', 'nz'], 2, 1);
    for (const p of N) { const h = hyp(p.nx, p.nz) || 1; p.x += p.nx / h * p.o; p.z += p.nz / h * p.o; } sm(['x', 'z'], 2, 2);
    const s0 = P[a].s, s1 = P[b].s; N.forEach((p, i) => { p.s = s0 + (s1 - s0) * i / N.length; });
    // a stop on this piece must still be beside the way
    const mine = stops.filter((q) => q[0] > s0 && q[0] < s1).map((q) => { const o = P.reduce((u, v) => (Math.abs(v.s - q[0]) < Math.abs(u.s - q[0]) ? v : u)), n = N.reduce((u, v) => (hyp(v.x - o.x, v.z - o.z) < hyp(u.x - o.x, u.z - o.z) ? v : u)); return [q, n.s, hyp(n.x - o.x, n.z - o.z)]; }); if (mine.some((v) => v[2] > 6)) continue; for (const [q, at] of mine) q[0] = at;
    console.log('  detour', no, 'at', Math.round(P[j0].x), Math.round(P[j0].z), Math.round(s1 - s0), 'm now', N.length * 2); P.splice(a, b - a, ...N); done = true; break;
  }
  return done;
}
let moved = 0, marks = 0; const left = [];
for (const r of D.routes) r.ways.forEach((w, wi) => {
  const V = []; let x = 0, z = 0; for (let i = 0, q = 0, k = 0; i < w.p.length / 2; i++) { x += w.p[i * 2]; z += w.p[i * 2 + 1]; while (q < w.v.length && w.v[q] <= i) { k = w.v[q + 1]; q += 2; } V.push({ x: x / 10, z: z / 10, v: k % 100, b: k >= 100 ? 1 : 0 }); }
  const P = []; let s = 0; V.forEach((a, i) => { const b = V[i + 1]; if (!b) { P.push({ ...a, s, old: 1 }); return; } const L = hyp(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 2)); for (let j = 0; j < n; j++) P.push({ x: a.x + (b.x - a.x) * j / n, z: a.z + (b.z - a.z) * j / n, v: a.v, b: a.b, s: s + L * j / n, old: !j }); s += L; });
  const chain = () => {
    // which street: the cheapest chain of streets without jumps in height
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = hyp(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l;
    p.C = geo.roadsAt(p.x, p.z).filter((q) => q.r.drive && q.e < 2.6).map((q) => { const L = hyp(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, al = Math.abs((q.s.bx - q.s.ax) * p.tx + (q.s.bz - q.s.az) * p.tz) / L; return { q, y: geo.level(q) + (q.r.bridge ? DECK : 0), c: 2 * (1 - al) + 0.8 * Math.max(0, q.e) + 0.1 * Math.max(0, q.e + q.r.w / 2) + (!!q.r.bridge === !!p.b ? 0 : 0.2) }; });
    if (!p.C.length) p.C.push({ q: null, y: geo.ground(p.x, p.z), c: 3 });
    const pr = P[i - 1], d = pr ? hyp(p.x - pr.x, p.z - pr.z) : 0; for (const c of p.C) { c.t = Infinity; if (!pr) { c.t = c.c; continue; } for (const o of pr.C) { const j = Math.max(0, Math.abs(c.y - o.y) - 0.16 * d - 0.05), t = o.t + c.c + j * 12 + (o.q?.r === c.q?.r ? 0 : 0.1); if (t < c.t) { c.t = t; c.from = o; } } } });
  let c = P.at(-1).C.reduce((a, b) => (a.t <= b.t ? a : b)); for (let i = P.length - 1; i >= 0; i--) { P[i].on = c; c = c.from; }
  };
  chain(); if (detour(P, r.no, w.stops)) chain();
  // inside its street: how far each point must move to the middle
  for (const p of P) { const q = p.on.q; p.mx = p.mz = 0; if (!q || !q.r.nar) continue; const over = q.e + 1.45; if (over <= 0) continue; const dx = q.x - p.x, dz = q.z - p.z, l = hyp(dx, dz) || 1, k = Math.min(over, l) / l; p.mx = dx * k; p.mz = dz * k; }
  for (let i = 0; i < P.length; i++) { P[i].ax = P[i].mx; P[i].az = P[i].mz; } // and slowly back again: 1 m sideways over 10 m
  for (const d of [1, -1]) for (let i = d > 0 ? 1 : P.length - 2; i >= 0 && i < P.length; i += d) { const p = P[i], o = P[i - d], a = hyp(p.ax, p.az), b = hyp(o.ax, o.az) - hyp(p.x - o.x, p.z - o.z) * 0.1; if (b > a && b > 0.02) { const h = hyp(o.ax, o.az); p.ax = (o.ax / h) * b; p.az = (o.az / h) * b; } }
  for (const p of P) { if (hyp(p.ax, p.az) > 0.05) { moved++; p.x += p.ax; p.z += p.az; } const b = p.on.q?.r.bridge ? 1 : 0; if (b !== p.b) marks++; p.nb = b; }
  P.forEach((p, i) => { if (i && Math.abs(p.on.y - P[i - 1].on.y) > 0.6) left.push([+(p.on.y - P[i - 1].on.y).toFixed(1), r.no, Math.round(p.x), Math.round(p.z)]); });
  // leave out what changes nothing
  const K = [0]; for (let i = 1; i < P.length - 1; i++) { const a = P[K.at(-1)], b = P[i + 1]; let far = P[i].nb !== P[i - 1].nb || P[i].v !== P[i - 1].v || P[i + 1].s - a.s > 120; const L = hyp(b.x - a.x, b.z - a.z) || 1; for (let j = K.at(-1) + 1; !far && j <= i; j++) far = Math.abs((P[j].x - a.x) * (b.z - a.z) - (P[j].z - a.z) * (b.x - a.x)) / L > 0.08; if (far) K.push(i); } if (P.length > 1) K.push(P.length - 1);
  const o = K.map((i) => P[i]); let px = 0, pz = 0, S = 0; const p2 = [], v2 = [], at = []; o.forEach((p, i) => { const X = Math.round(p.x * 10), Z = Math.round(p.z * 10); if (i) S += hyp(X - px, Z - pz) / 10; p2.push(X - px, Z - pz); px = X; pz = Z; at.push([p.s, S]); const k = p.v + p.nb * 100; if (!v2.length || v2.at(-1) !== k) v2.push(i, k); });
  for (const q of w.stops) { let i = 0; while (i + 2 < at.length && at[i + 1][0] < q[0]) i++; const [a, b] = at[i], [c, d] = at[i + 1]; q[0] = Math.round((b + (d - b) * (q[0] - a) / (c - a || 1)) * 10) / 10; }
  w.p = p2; w.v = v2;
});
fs.writeFileSync(f, JSON.stringify(D)); console.log('points moved', moved, 'bridge marks changed', marks, 'jumps left', left.length, left.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 12).map((v) => v.join(' ')).join(' ; '), 'MB', (JSON.stringify(D).length / 1e6).toFixed(2));
