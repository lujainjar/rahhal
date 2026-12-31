// Finds the stairways and the steep streets to walk on: the steepest of each part of the city, always the same ones.
import { geo } from './city.mjs';
const m = geo.meta, all = new Set(), S = m.cell;
for (let i = m.x0; i <= m.x1; i++) for (let j = m.z0; j <= m.z1; j++) { const r = await geo.region(i, j); for (const o of r?.roads ?? []) all.add(o); }
const cut = (p, a, b) => { const o = []; let s = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 0.25)); for (let k = 0; k < n; k++) { const u = s + (l * k) / n; if (u >= a && u <= b) o.push([p[i] + (dx * k) / n, p[i + 1] + (dz * k) / n, dx / l, dz / l]); } s += l; } return o; };
const len = (p) => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return s; };
const same = (l) => { const q = Math.floor(l[0][0] / S), w = Math.floor(l[0][1] / S); return l.every(([x, z]) => Math.floor(x / S) === q && Math.floor(z / S) === w && Math.abs(x) < 9000 && Math.abs(z) < 9000); };
const pick = (l, n, far) => { const o = []; l.sort((a, b) => b.grade - a.grade); for (const q of l) { if (o.length >= n) break; if (o.every((p) => Math.hypot(p.x - q.x, p.z - q.z) > far)) o.push(q); } return o; };
const done = (line, extra) => { const a = line[0], b = line[line.length >> 1]; return { line: line.map((q) => [q[0], q[1]]), x: b[0], z: b[1], yaw: Math.atan2(b[2], b[3]), at: a, ...extra }; };
const named = (o) => geo.meta.names[o.n]?.[1] || geo.meta.names[o.n]?.[0] || '', hood = (x, z) => m.hoods.reduce((a, c) => { const d = Math.hypot(c[0] - x, c[1] - z); return d < a[0] ? [d, c] : a; }, [1e9, null])[1]?.[2] ?? '';
export function stairways(n = 12) {
  const l = []; for (const o of all) if (o.c === 'steps' && !o.bridge) { const L = len(o.p); if (L < 8) continue; const line = cut(o.p, 0.3, Math.min(L - 0.3, 14)); if (line.length < 20 || !same(line)) continue; const a = line[0], b = line.at(-1); if (line.some(([x, z]) => geo.inside(x, z) || geo.street(x, z).p < 0.7)) continue; const h = Math.abs(geo.slope(o, 0.3) - geo.slope(o, Math.min(L - 0.3, 14))), grade = h / Math.min(L, 14); if (grade < 0.15 || grade > 0.7) continue; const q = done(line, { grade, wide: o.w, name: named(o) }); q.hood = hood(q.x, q.z); l.push(q); void b; }
  return pick(l, n, 500);
}
export function streets(n = 12) {
  const l = []; for (const o of all) if (o.drive && !o.bridge && /residential|tertiary|secondary|unclassified/.test(o.c)) { const L = len(o.p); for (let s = 8; s + 20 < L; s += 14) { const c = cut(o.p, s, s + 12); if (c.length < 30) continue; const a = c[0], b = c.at(-1), h = Math.abs(geo.hill(a[0], a[1]) - geo.hill(b[0], b[1])), grade = h / 12; if (grade < 0.12 || grade > 0.4) continue; const off = o.w / 2 + o.pave * 0.7, line = c.map(([x, z, dx, dz]) => [x - dz * off, z + dx * off, dx, dz]); if (!same(line) || line.some(([x, z]) => geo.inside(x, z))) continue; l.push({ o, c, line, grade, x: line[20][0], z: line[20][1] }); } }
  return pick(l, n * 2, 700).filter((q) => q.line.every(([x, z]) => { const e = geo.street(x, z); return e.d > 0 && e.p < 0; })).slice(0, n).map((q) => { const r = done(q.line, { grade: q.grade, name: named(q.o), mid: q.c.map((v) => [v[0], v[1]]) }); r.hood = hood(r.x, r.z); return r; });
}
export { hood, geo };
