// Gives every street of the city its height: room between streets that cross above each other, ramps that a car can drive,
// and no bumps. Writes [metres x10, height over the hill in cm, ...] behind each street in public/city/p_*.json.
// node --max-old-space-size=10000 tools/bridges-2-heights.mjs crossings.json      (after bridges-1-split.py; can be run again)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Geo } from '../src/city/geo.js';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/'), CR = JSON.parse(fs.readFileSync(process.argv[2]));
globalThis.fetch = async (u) => { const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const geo = await new Geo(pub).open(), m = geo.meta, hyp = Math.hypot; await geo.need(m.x0 * m.region, m.z0 * m.region, (m.x1 + 1) * m.region - 1, (m.z1 + 1) * m.region - 1);
const key = (x, z) => Math.round(x * 10) * 1e6 + Math.round(z * 10), all = new Set(); for (const l of geo.nodes.values()) for (const [r] of l) all.add(r);
const roads = [...all].filter((r) => r.drive), foot = [...all].filter((r) => !r.drive && r.bridge); for (const r of all) r.up = r.nar = undefined;
const GRADE = { motorway: 0.075, trunk: 0.085, primary: 0.095, secondary: 0.11, tertiary: 0.14, residential: 0.2, living_street: 0.2, unclassified: 0.18, service: 0.2, unknown: 0.2, pedestrian: 0.12 }, SPEED = { motorway: 100, trunk: 85, primary: 75, secondary: 65, tertiary: 55, residential: 40, living_street: 30, unclassified: 40, service: 28, unknown: 28, pedestrian: 30 };
// the map says that these cross above each other, but the streets there are joined too close by for a ramp: level junctions
const FLAT = []; // [x, z, metres round it]
const ROOM = 5.25, H = 8;
/* ---------- points on the streets ---------- */
const X = [], Z = [], Y0 = [], big = [], at = new Map();
const point = (x, z, k) => { if (k !== undefined && at.has(k)) return at.get(k); const i = X.push(x) - 1; Z.push(z); Y0.push(geo.hill(x, z)); big.push(0); if (k !== undefined) at.set(k, i); return i; };
const RANK = ['pedestrian', 'service', 'unknown', 'living_street', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'], rk = (r) => RANK.indexOf(r.c) + r.w / 100;
// which streets go straight on at a junction, and which ones only join: a joining street stays level until it has left the other one
const JOIN = new Map();
const joins = (r, k) => {
  let J = JOIN.get(k); if (!J) {
    const arms = []; for (const [o, i] of geo.nodes.get(k) ?? []) if (o.drive) { const p = o.p; for (const j of [i - 1, i + 1]) if (j >= 0 && j < p.length / 2) { const dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], l = hyp(dx, dz) || 1; arms.push({ o, x: dx / l, z: dz / l }); } }
    const top = Math.max(...arms.map((a) => rk(a.o))), T = arms.filter((a) => rk(a.o) > top - 0.001); let main = new Set(T.map((a) => a.o));
    if (T.length > 2) { let b = null; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const c = T[i].x * T[j].x + T[i].z * T[j].z; if (!b || c < b[0]) b = [c, T[i].o, T[j].o]; } main = new Set([b[1], b[2]]); }
    JOIN.set(k, (J = { main, w: Math.max(...[...main].map((o) => o.w / 2)) })); }
  return J.main.has(r) ? null : J;
};
const NEAR = [];
const where = (r, s) => { const p = r.p; for (let i = 0; i + 3 < p.length; i += 2) { const L = hyp(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (s <= L || i + 5 >= p.length) return [p[i] + (p[i + 2] - p[i]) * s / (L || 1), p[i + 1] + (p[i + 3] - p[i + 1]) * s / (L || 1)]; s -= L; } };
for (const r of roads) {
  const p = r.p, n = p.length / 2; let V = [], S = [], s = 0, last = 0; const land = [];
  for (let i = 0; i < n; i++) {
    const x = p[i * 2], z = p[i * 2 + 1], L = i ? hyp(x - p[i * 2 - 2], z - p[i * 2 - 1]) : 0, k = key(x, z), end = !i || i === n - 1;
    const others = (geo.nodes.get(k) ?? []).filter(([o]) => o.drive && o !== r), met = others.length > 0; { const J = met && joins(r, k); if (J) { land.push([s + L, J.w + 0.7]); NEAR.push([r, s + L, J]); } }
    if (i) { const c = Math.max(1, Math.round(L / (/motorway|trunk|primary|secondary|tertiary/.test(r.c) && (i === 1 || i === n - 1) && L < 60 ? H / +(process.env.DENSE ?? 1) : H))); for (let q = 1; q < c; q++) { V.push(point(p[i * 2 - 2] + (x - p[i * 2 - 2]) * q / c, p[i * 2 - 1] + (z - p[i * 2 - 1]) * q / c)); S.push(s + (L * q) / c); last = s + (L * q) / c; } }
    s += L; if (end || met || s - last > H * 0.6) { V.push(point(x, z, end || met ? k : undefined)); S.push(s); last = s; }
  }
  // a point of its own where a side street leaves the edge of a bigger one
  const more = land.flatMap(([a, w]) => [a - w, a + w]).filter((q) => q > 1.5 && q < s - 1.5 && !S.some((t) => Math.abs(t - q) < 1.2));
  if (more.length) { const all = [...S.map((q, i) => [q, V[i]]), ...more.map((q) => { let i = 0; while (i + 2 < S.length && S[i + 1] < q) i++; const pt = where(r, q); return [q, point(pt[0], pt[1])]; })].sort((a, b) => a[0] - b[0]); S = all.map((q) => q[0]); V = all.map((q) => q[1]); }
  r.V = V; r.S = S; r.L = s;
}
// and a point wherever a street runs onto, or off, a bigger one without joining it in that place
for (const r of roads) if (!r.bridge) {
  const more = []; let was = null; for (let s = 0; s <= r.L; s += 1.5) { const [x, z] = where(r, s), i = geo.roadsAt(x, z).some((q) => q.r !== r && q.r.drive && !q.r.bridge && q.e < 0.6 && rk(q.r) > rk(r)); if (was !== null && i !== was) more.push(i ? s : s - 1.5); was = i; }
  const add = more.filter((q, i) => q > 1 && q < r.L - 1 && !r.S.some((t) => Math.abs(t - q) < 1) && !more.slice(0, i).some((t) => Math.abs(t - q) < 1)); if (!add.length) continue;
  const all = [...r.S.map((q, i) => [q, r.V[i]]), ...add.map((q) => { const [x, z] = where(r, q); return [q, point(x, z)]; })].sort((a, b) => a[0] - b[0]); r.S = all.map((q) => q[0]); r.V = all.map((q) => q[1]);
}
const N = X.length, Y = Float64Array.from(Y0), adj = Array.from({ length: N }, () => []);
for (const r of roads) for (let i = 0; i + 1 < r.V.length; i++) { const d = r.S[i + 1] - r.S[i]; adj[r.V[i]].push([r.V[i + 1], d, r]); adj[r.V[i + 1]].push([r.V[i], d, r]); }
/* ---------- crossings: which two streets, and where on them ---------- */
const on = (q) => { const r = q.r, s = q.s.s0 + hyp(q.x - q.s.ax, q.z - q.s.az); let i = 0; while (i + 2 < r.S.length && r.S[i + 1] < s) i++; const t = Math.max(0, Math.min(1, (s - r.S[i]) / (r.S[i + 1] - r.S[i] || 1))); return [r.V[i], r.V[i + 1], t]; };
const C = [], feet = [], flat = []; let lost = 0;
for (const [x, z, , , br, tu, , [cu, cl], [au, al]] of CR) {
  if (FLAT.some(([a, b, d]) => hyp(a - x, b - z) < d)) { flat.push([x, z]); continue; }
  const dir = (q, a) => Math.abs(Math.sin(Math.atan2(q.s.bz - q.s.az, q.s.bx - q.s.ax) - a)) < 0.35;
  const l = geo.roadsAt(x, z).filter((q) => q.e + q.r.w / 2 < 1.6).sort((a, b) => a.e + a.r.w / 2 - b.e - b.r.w / 2), up = l.find((q) => q.r.bridge && q.r.c === cu && dir(q, au)) ?? l.find((q) => q.r.bridge && q.r.c === cu); if (!up) { lost++; continue; }
  const lo = l.find((q) => q.r !== up.r && q.r.c === cl && !q.r.bridge && dir(q, al)) ?? l.find((q) => q.r !== up.r && q.r.c === cl && dir(q, al)) ?? l.find((q) => q.r !== up.r && q.r.c === cl && !q.r.bridge); if (!lo || (!lo.r.drive && !up.r.drive)) { lost++; continue; }
  if (!lo.r.drive) continue;
  if (up.r.drive) { const w = tu && !br ? 0.12 : br && !tu ? 0.72 : 0.45; C.push([on(up), on(lo), w, x, z]); } else feet.push([up.r, on(lo), tu, x, z]);
}
const D = new Float32Array(N).fill(1e9), Q = []; for (const [a, b] of C) for (const v of [a[0], a[1], b[0], b[1]]) if (D[v]) { D[v] = 0; Q.push(v); } for (const [, b] of feet) for (const v of [b[0], b[1]]) if (D[v]) { D[v] = 0; Q.push(v); }
for (let h = 0; h < Q.length; h++) { const v = Q[h]; if (D[v] > 260) continue; for (const [u, d] of adj[v]) if (D[v] + d < D[u] - 0.01) { D[u] = D[v] + d; Q.push(u); } }
/* ---------- a side street is level with the big street until it has left it ---------- */
const LAND = []; for (const [r, s, J] of NEAR) r.V.forEach((v, i) => { const d = Math.abs(r.S[i] - s); if (d < 0.1 || d > J.w * 2.2 + 1 || r.bridge || !adj[v].every((a) => a[2] === r)) return;
  let q = null; for (const o of geo.roadsAt(X[v], Z[v])) if (J.main.has(o.r) && !o.r.bridge && (!q || o.e < q.e)) q = o; if (q && q.e < 0.9) LAND.push([v, on(q)]); });
/* ---------- streets that lie side by side have the same height ---------- */
// can you drive from point v to one of the points `to` within `max` metres? Streets that cross above each other are close, but not joined
const joined = (v, to, max) => { const d = new Map([[v, 0]]), q = [v]; for (let h = 0; h < q.length; h++) { const a = q[h], s = d.get(a); if (to.includes(a)) return true; for (const [b, l] of adj[a]) if (s + l < max && !(d.get(b) <= s + l)) { d.set(b, s + l); q.push(b); } } return false; };
{ const had = new Set(LAND.map((l) => l[0])); // also where it lies on a bigger street without a shared point of its own
  for (const r of roads) if (!r.bridge) for (const v of r.V) { if (had.has(v)) continue; let q = null; for (const o of geo.roadsAt(X[v], Z[v])) if (o.r !== r && o.r.drive && !o.r.bridge && o.e < 0.9 && rk(o.r) > rk(r) && (!q || o.e < q.e)) q = o; if (!q) continue; const o = on(q); if (o[0] === v || o[1] === v || adj[v].some((a) => a[2] === q.r) || (D[v] < 200 && !joined(v, o, 75))) continue; had.add(v); LAND.push([v, o]); } }
// two named streets that cross above each other here are never tied to each other, also not by another piece of the same street
const PAIR = new Map(); for (const [a, b, , x, z] of C) { const p = roadOf(a)?.n, q = roadOf(b)?.n; if (!p || !q || p === q) continue; const k = Math.min(p, q) + ',' + Math.max(p, q); (PAIR.get(k) ?? PAIR.set(k, []).get(k)).push([x, z]); }
const apart = (r, q, x, z) => r.n && q.n && r.n !== q.n && (PAIR.get(Math.min(r.n, q.n) + ',' + Math.max(r.n, q.n)) ?? []).some(([a, b]) => hyp(a - x, b - z) < 50);
const P = []; for (const r of roads) for (let i = 0; i < r.V.length; i++) {
  const v = r.V[i], x = X[v], z = Z[v], a = r.V[Math.max(0, i - 1)], b = r.V[Math.min(r.V.length - 1, i + 1)], l = hyp(X[b] - X[a], Z[b] - Z[a]) || 1, tx = (X[b] - X[a]) / l, tz = (Z[b] - Z[a]) / l, end = !i || i === r.V.length - 1;
  for (const q of geo.roadsAt(x, z)) { if (q.r === r || !q.r.drive || q.e > r.w / 2 + 2) continue; const mixed = !!q.r.bridge !== !!r.bridge;
    const gap = q.e - r.w / 2, L = hyp(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, c = Math.abs((tx * (q.s.bx - q.s.ax) + tz * (q.s.bz - q.s.az)) / L), o = on(q); if (o[0] === v || o[1] === v) continue;
    if (end && q.e < 0.3 && adj[v].length === 1 && D[v] > 30) { P.push([v, o, 1]); continue; } // it ends on the other street
    const near = mixed || D[v] < 110; if (c < (near && Math.min(r.S[i], r.L - r.S[i]) < 14 ? 0.4 : 0.8) || (near && apart(r, q.r, x, z))) continue; const w = near ? (gap + r.w / 2 + q.r.w / 2 < 6.4 ? 0.9 : gap < -0.2 ? 0.95 : 0) : gap < 0.8 ? 0.8 : gap < 2 ? (2 - gap) / 1.5 : 0; if (w && (!near || joined(v, o, w === 0.9 ? 200 : 75))) P.push([v, o, w]); }
}
for (const r of roads) for (const v of r.V) if (flat.some(([x, z]) => hyp(X[v] - x, Z[v] - z) < 30)) for (const q of geo.roadsAt(X[v], Z[v])) { if (q.r === r || !q.r.drive || q.e > 1) continue; const o = on(q); if (o[0] !== v && o[1] !== v) P.push([v, o, 0.95]); }
/* ---------- places where check-roads.mjs still found a step: the streets there get one height, unless one really goes over the other ---------- */
const SPOTS = process.argv[5] && fs.existsSync(process.argv[5]) ? JSON.parse(fs.readFileSync(process.argv[5])) : []; let fixed = 0;
if (SPOTS.length) { const G = new Map(); SPOTS.forEach(([x, z]) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(x / 16) + a) + ',' + (Math.floor(z / 16) + b); (G.get(k) ?? G.set(k, []).get(k)).push([x, z]); } });
  const over = new Set(); for (const [a, b] of C) for (const i of [a[0], a[1]]) for (const j of [b[0], b[1]]) over.add(i + ',' + j).add(j + ',' + i);
  for (const r of roads) for (const v of r.V) { if (D[v] < 45 || !(G.get(Math.floor(X[v] / 16) + ',' + Math.floor(Z[v] / 16)) ?? []).some(([x, z]) => hyp(x - X[v], z - Z[v]) < 14)) continue;
    for (const q of geo.roadsAt(X[v], Z[v])) { if (q.r === r || !q.r.drive || q.e > 1.5) continue; const o = on(q); if (o[0] === v || o[1] === v || C.some(([a, b, , x, z]) => hyp(x - X[v], z - Z[v]) < 30 && ((roadOf(a) === r && roadOf(b) === q.r) || (roadOf(b) === r && roadOf(a) === q.r))) || !joined(v, o, 160)) continue; P.push([v, o, 0.92]); fixed++; } } }
function roadOf(a) { const x = adj[a[0]].find((t) => t[0] === a[1]); return x && x[2]; }
console.log('places with a step', SPOTS.length, 'ties there', fixed);
/* ---------- straight on through a junction ---------- */
const E = [], tri = (a, b, c, d, e, r) => E.push(a, b, c, d, e, 2.2 / (SPEED[r.c] / 3.6) ** 2);
for (const r of roads) for (let i = 1; i + 1 < r.V.length; i++) tri(r.V[i - 1], r.V[i], r.V[i + 1], r.S[i] - r.S[i - 1], r.S[i + 1] - r.S[i], r);
for (let v = 0; v < N; v++) if (adj[v].length > 1) for (let i = 0; i < adj[v].length; i++) for (let j = i + 1; j < adj[v].length; j++) { const [a, d, r] = adj[v][i], [b, e, q] = adj[v][j]; if (r === q || a === b) continue; const ux = (X[v] - X[a]) / d, uz = (Z[v] - Z[a]) / d, wx = (X[b] - X[v]) / e, wz = (Z[b] - Z[v]) / e; if (ux * wx + uz * wz > 0.85) tri(a, v, b, d, e, SPEED[r.c] < SPEED[q.c] ? r : q); }
console.log('points', N, 'crossings', C.length, 'footbridges', feet.length, 'lost', lost, 'side by side', P.length, 'bends', E.length / 6, 'landings', LAND.length);
const FREE = Float32Array.from(Y0, (_, v) => (D[v] < 260 ? 14 : 3.2)), n6 = E.length, Ea = Float64Array.from(E);
const grade = (rounds, k) => { for (const r of roads) { const g0 = GRADE[r.c]; const one = (i) => { const a = r.V[i], b = r.V[i + 1], d = (r.S[i + 1] - r.S[i]) * (D[a] < 160 ? Math.max(g0 * k, 0.06 + 0.06 * k) : g0), e = Y[b] - Y[a]; if (Math.abs(e) > d) { const m = (Math.abs(e) - d) / 2 * Math.sign(e); Y[a] += m; Y[b] -= m; } }; for (let i = 0; i + 1 < r.V.length; i++) one(i); for (let i = r.V.length - 2; i >= 0; i--) one(i); } };
const cross = (f) => { for (const [a, b, w] of C) { const u = Y[a[0]] * (1 - a[2]) + Y[a[1]] * a[2], l = Y[b[0]] * (1 - b[2]) + Y[b[1]] * b[2], e = ROOM - (u - l); if (e <= 0) continue; const A = 1 / ((1 - a[2]) ** 2 + a[2] ** 2), B = 1 / ((1 - b[2]) ** 2 + b[2] ** 2); Y[a[0]] += e * w * f * (1 - a[2]) * A; Y[a[1]] += e * w * f * a[2] * A; Y[b[0]] -= e * (1 - w) * f * (1 - b[2]) * B; Y[b[1]] -= e * (1 - w) * f * b[2] * B; }
  for (const [r, b, tu] of feet) if (tu) { const p = r.p, n = p.length, g = Math.min(geo.hill(p[0], p[1]), geo.hill(p[n - 2], p[n - 1])), l = Y[b[0]] * (1 - b[2]) + Y[b[1]] * b[2], e = 4.6 - (g - l); if (e > 0) { Y[b[0]] -= e * f; Y[b[1]] -= e * f; } } };
const t0 = Date.now(), ROUNDS = +(process.argv[3] ?? 500);
for (let it = 0; it < ROUNDS; it++) {
  const late = it > ROUNDS * 0.55 ? (it / ROUNDS - 0.55) / 0.45 : 0; // no room yet for a bridge? then its ramps may be steeper
  cross(0.9);
  for (let i = 0; i < n6; i += 6) { const a = Ea[i], v = Ea[i + 1], b = Ea[i + 2], d = Ea[i + 3], e = Ea[i + 4], k = ((Y[b] - Y[v]) / e - (Y[v] - Y[a]) / d) / Math.max(4, (d + e) / 2), max = Ea[i + 5]; if (Math.abs(k) <= max) continue; const g = (k - Math.sign(k) * max) * Math.max(4, (d + e) / 2) / (1 / d + 1 / e) * 0.5; Y[v] += g; Y[a] -= g * e / (d + e); Y[b] -= g * d / (d + e); }
  grade(1, 1 + late * 0.7);
  for (const [v, o, w] of P) { if (late && w < 0.9 && D[v] < 90) continue; const y = Y[o[0]] * (1 - o[2]) + Y[o[1]] * o[2], e = (Y[v] - y) * w * 0.5; Y[v] -= e; Y[o[0]] += e * (1 - o[2]); Y[o[1]] += e * o[2]; }
  for (const [v, o] of LAND) { const e = Y[o[0]] * (1 - o[2]) + Y[o[1]] * o[2] - Y[v]; Y[v] += e * 0.65; Y[o[0]] -= e * 0.3 * (1 - o[2]); Y[o[1]] -= e * 0.3 * o[2]; } // both give way, so that a short street between two big ones is not too steep
  for (let v = 0; v < N; v++) { const o = Y[v] - Y0[v]; if (o > FREE[v]) Y[v] = Y0[v] + FREE[v]; else if (o < -FREE[v]) Y[v] = Y0[v] - FREE[v]; }
}
let bad = 0, low = 0; for (const [a, b, , x, z] of C) { const e = (Y[a[0]] * (1 - a[2]) + Y[a[1]] * a[2]) - (Y[b[0]] * (1 - b[2]) + Y[b[1]] * b[2]); if (e < 4.7) { bad++; const nm = (q) => { for (const r of roads) for (let i = 0; i + 1 < r.V.length; i++) if (r.V[i] === q[0] && r.V[i + 1] === q[1]) return r.c + (r.bridge ? '^' : '') + Math.round(r.L) + ' off ' + (Y[q[0]] - Y0[q[0]]).toFixed(1); }; if (bad % 12 === 1) console.log('  low', e.toFixed(1), x, z, nm(a), '|', nm(b)); } low = Math.min(low, e); }
let steep = 0, st = 0; for (const r of roads) for (let i = 0; i + 1 < r.V.length; i++) { st++; if (Math.abs(Y[r.V[i + 1]] - Y[r.V[i]]) > (r.S[i + 1] - r.S[i]) * GRADE[r.c] * 1.25 + 0.05) steep++; }
console.log('rounds', ROUNDS, 'in', Math.round((Date.now() - t0) / 1000), 's; crossings with less than 4.7 m:', bad, 'of', C.length, 'least', low.toFixed(1), '; too steep pieces', steep, 'of', st);
/* ---------- streets on the ground that lie over each other at different heights: the upper one needs a bridge there too ---------- */
const MORE = []; for (const r of roads) if (!r.bridge) for (const v of r.V) if (D[v] < 200) { const l = geo.roadsAt(X[v], Z[v]); for (const q of l) if (q.r !== r && q.r.drive && q.e < r.w / 2 + 0.3) { const o = on(q), y = Y[o[0]] * (1 - o[2]) + Y[o[1]] * o[2]; if (Y[v] - y > 1.3) { const s = l.find((t) => t.r === r)?.s; if (s) MORE.push([+X[v].toFixed(1), +Z[v].toFixed(1), r.c, +Math.atan2(s.bz - s.az, s.bx - s.ax).toFixed(3)]); break; } } }
console.log('places that need a bridge too', MORE.length); if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify([...(fs.existsSync(process.argv[4]) ? JSON.parse(fs.readFileSync(process.argv[4])) : []), ...MORE]));
/* ---------- two ramps side by side at different heights: both narrower there ---------- */
let nn = 0; const NAR = new Map(); for (const r of roads) NAR.set(r, new Float32Array(r.V.length)); for (const r of roads) { const own = NAR.get(r); r.V.forEach((v, i) => { let m = 0; const a = r.V[Math.max(0, i - 1)], b = r.V[Math.min(r.V.length - 1, i + 1)], l = hyp(X[b] - X[a], Z[b] - Z[a]) || 1, tx = (X[b] - X[a]) / l, tz = (Z[b] - Z[a]) / l;
    if (D[v] < 260) for (const q of geo.roadsAt(X[v], Z[v])) { if (q.r === r || !q.r.drive || q.e > r.w / 2) continue; const L = hyp(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1; if (Math.abs((tx * (q.s.bx - q.s.ax) + tz * (q.s.bz - q.s.az)) / L) < 0.55) continue; if (Math.abs((q.x - X[v]) * tx + (q.z - Z[v]) * tz) > 1) continue;
      const o = on(q), y = Y[o[0]] * (1 - o[2]) + Y[o[1]] * o[2], d = Math.abs(Y[v] - y); if (d < 0.2 || d > 4.4) continue; const k = Math.min(1, (d - 0.2) / 0.25), over = r.w / 2 - q.e + 0.3, a1 = r.w / 2 - Math.min(r.w / 2, 2.3), a2 = q.r.w / 2 - Math.min(q.r.w / 2, 2.3); let n1 = Math.min(over / 2, a1), n2 = Math.min(over - n1, a2); n1 = Math.min(over - n2, a1); // what one cannot give, the other gives
      m = Math.max(m, n1 * k); const l2 = NAR.get(q.r), at_ = q.s.s0 + hyp(q.x - q.s.ax, q.z - q.s.az); let j = 0; while (j + 2 < q.r.S.length && q.r.S[j + 1] < at_) j++; l2[j] = Math.max(l2[j], n2 * k); l2[j + 1] = Math.max(l2[j + 1], n2 * k); }
    own[i] = Math.max(own[i], m); }); }
for (const r of roads) { const c = NAR.get(r);
  if (!c.some((m) => m > 0.1)) continue; // then slowly wider again
  for (let i = 1; i < c.length; i++) c[i] = Math.max(c[i], c[i - 1] - (r.S[i] - r.S[i - 1]) / 12); for (let i = c.length - 2; i >= 0; i--) c[i] = Math.max(c[i], c[i + 1] - (r.S[i + 1] - r.S[i]) / 12);
  r.nar = r.V.flatMap((v, i) => [Math.round(r.S[i] * 10), Math.round(c[i] * 100)]); nn++; }
console.log('streets with a narrow part', nn);
/* ---------- write ---------- */
for (const r of roads) { let o = 0; for (const v of r.V) o = Math.max(o, Math.abs(Y[v] - Y0[v])); if (o > 0.05) r.up = r.V.flatMap((v, i) => [Math.round(r.S[i] * 10), Math.round((Y[v] - Y0[v]) * 100)]); }
// footbridges: up the stairs at both ends, level over the street
let fb = 0; for (const r of foot) {
  let L = 0; const p = r.p, S = [0]; for (let i = 2; i < p.length; i += 2) S.push((L += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1])));
  const g0 = geo.ground(p[0], p[1]), g1 = geo.ground(p[p.length - 2], p[p.length - 1]); let top = Math.max(g0, g1); for (const [q, b] of feet) if (q === r) top = Math.max(top, Y[b[0]] * (1 - b[2]) + Y[b[1]] * b[2] + 5.4);
  let first = 9; // room over every street below it, also where the map does not say that it is a crossing
  for (let i = 0, a = 0; i + 3 < p.length; i += 2) { const l = S[i / 2 + 1] - S[i / 2]; for (let s = 0; s < l; s += 1) { const x = p[i] + (p[i + 2] - p[i]) * s / l, z = p[i + 1] + (p[i + 3] - p[i + 1]) * s / l, at_ = a + s; if (at_ < 1.5 || at_ > L - 1.5) continue; for (const q of geo.roadsAt(x, z)) if (q.r.drive && q.e < 0.6) { const o = on(q), y = Y[o[0]] * (1 - o[2]) + Y[o[1]] * o[2]; if (y > Math.max(g0, g1) + 2.5) continue; top = Math.max(top, y + 5.2); first = Math.min(first, Math.max(1.5, Math.min(at_, L - at_) - 0.5)); } } a += l; }
  const n = Math.max(2, Math.ceil(L / 2)), u = []; for (let i = 0; i <= n; i++) { const s = (L * i) / n; let k = 0; while (k + 2 < S.length && S[k + 1] < s) k++; const t = (s - S[k]) / (S[k + 1] - S[k] || 1), h = geo.hill(p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * t, p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * t), run = Math.min(first, L * 0.3), y = Math.min(top, g0 + (top - g0) * Math.min(1, s / run), g1 + (top - g1) * Math.min(1, (L - s) / run)); u.push(Math.round(s * 10), Math.round((y - h) * 100)); } r.up = u; fb++; }
const by = new Map(); for (const r of all) if (r.up || r.nar) by.set(r.key, r); let n = 0, size = 0;
for (const f of fs.readdirSync(pub + 'city').filter((f) => /^p_/.test(f))) { const d = JSON.parse(fs.readFileSync(pub + 'city/' + f)); for (const k in d) { const [i, j] = k.split(',').map(Number), ox = i * m.region, oz = j * m.region; for (const r of d[k].roads) { const e = r[4], a = e[0] / 10 + ox, b = e[1] / 10 + oz, c = (e[0] + e[2]) / 10 + ox, g = (e[1] + e[3]) / 10 + oz, u = by.get(`${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)},${g.toFixed(1)},${e.length}`); r.length = 5; if (u) { r.push(u.up ?? 0); if (u.nar) r.push(u.nar); n++; } } } const t = JSON.stringify(d); size += t.length; fs.writeFileSync(pub + 'city/' + f, t); }
console.log('streets with their own height', by.size, 'written', n, 'footbridges', fb, 'map files MB', (size / 1e6).toFixed(1));
