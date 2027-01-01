// What a foot stands on: the surface that is really drawn there, not the height the body follows.
//   use(city)          once. From then on
//   top(x, z, y, r)    the height under a shoe at (x, z) for somebody who stands at about y, r metres from there
//   tick(x, z)         each picture: reads the squares near the player into a table, a little at a time
// geo.foot() is one smooth height, good for the body. The streets, kerbs and stairs are triangles made by worker.js and streets.js, with a point every 2 m
// and real steps of 16 cm, so the two differ by up to 20 cm. Here the triangles themselves are asked, so it stays right when somebody changes the streets.
import { SITES } from '../city/sites.js';
import { RISE } from '../city/geo.js';

const T4 = 4, tables = new WeakMap(); // squares of 4 m
let city = null, geo = null, job = null;

export function use(c) {
  if (city === c) return; city = c; geo = c.geo; job = last = null;
  if (geo.stepsKnown) return; // geo.js does it by itself
  // the ground under a stairway lies 42 cm lower than its steps (geo.ground), and geo.floor forgot to put that back: everybody walked knee-deep in the stone
  const floor = geo.floor; geo.stepsKnown = true;
  geo.floor = function (x, z) {
    const g = floor.call(this, x, z), n = this.roadsAt(x, z); let on = false; for (const q of n) if (q.r.c === 'steps' && q.e < 0.05) on = true; if (!on || own(x, z, g) !== null) return g;
    const s = this.flight(x, z, n); return s && s.e < 0.05 ? g + (0.42 + this.ground(x, z, n) - g) * s.k : g;
  };
}
// places with a floor of their own, drawn by others: the mall, shops, stations, famous places, petrol stations. There the function is exact
function own(x, z, y) {
  if (geo.civil) { const h = geo.civil.foot(x, z); if (h !== null) return h; }
  if (geo.mall || geo.taj) { const h = geo.rooms?.foot(x, z) ?? geo.mall?.foot(x, z) ?? geo.taj?.foot(x, z); if (h !== null && h !== undefined) return h; }
  if (geo.rooms) { const h = geo.rooms.foot(x, z); if (h !== null) return h; }
  if (geo.raised) { const h = geo.raised(x, z); if (h !== null) return h; }
  for (const s of SITES) if (s.foot && Math.abs(x - s.x) < 80 && Math.abs(z - s.z) < 80) { geo.hill(x, z); const h = s.foot(x, z, geo); if (h !== null) return h; }
  return geo.pad?.(x, z) ? geo.foot(x, z, y) : null;
}
// the step of a stairway, as worker.js builds it: every 8 cm it looks how high the slope is, and a new step starts there
function step(x, z) {
  const n = geo.roadsAt(x, z); if (!n.some((q) => q.r.c === 'steps' && q.e < 0)) return null; const s = geo.flight(x, z, n);
  return s && s.e < -0.2 ? Math.floor(geo.slope(s.q.r, Math.floor(s.s / 0.08 + 1e-6) * 0.08) / RISE) * RISE + RISE / 2 : null;
}

// ---- the table of one square of the city: for every 4 m which triangles lie there. Only faces you can stand on
function* read(c) {
  const S = geo.meta.cell, N = Math.ceil(S / T4), M = city.mats, floors = [M.ground, M.road, M.pave, M.paint, M.extra], head = new Int32Array(N * N).fill(-1), parts = []; let next = new Int32Array(1 << 15), ref = new Int32Array(1 << 15), of = new Uint8Array(1 << 15), n = 0, work = 0;
  for (const m of c.g.children) if (m.isMesh && !m.isInstancedMesh && floors.includes(m.material)) {
    const A = m.geometry.attributes.position, P = A.array, w = A.itemSize, I = m.geometry.index.array, k = parts.push({ P, w, I }) - 1;
    for (let q = 0; q < I.length; q += 3) {
      if (++work % 3000 === 0) yield;
      const a = I[q] * w, b = I[q + 1] * w, d = I[q + 2] * w, ax = P[a], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - P[a + 1], uz = P[b + 2] - az, vx = P[d] - ax, vy = P[d + 1] - P[a + 1], vz = P[d + 2] - az, ny = Math.abs(uz * vx - ux * vz);
      if (ny < 1e-6 || ny < 0.45 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) continue; // walls
      const i0 = Math.max(0, Math.floor(Math.min(ax, P[b], P[d]) / T4)), i1 = Math.min(N - 1, Math.floor(Math.max(ax, P[b], P[d]) / T4)), j0 = Math.max(0, Math.floor(Math.min(az, P[b + 2], P[d + 2]) / T4)), j1 = Math.min(N - 1, Math.floor(Math.max(az, P[b + 2], P[d + 2]) / T4));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (n === next.length) { const g = (o, C) => { const t = new C(n * 2); t.set(o); return t; }; next = g(next, Int32Array); ref = g(ref, Int32Array); of = g(of, Uint8Array); }
        next[n] = head[j * N + i]; ref[n] = q; of[n] = k; head[j * N + i] = n++;
      }
    }
  }
  tables.set(c.g, { head, next, ref, of, parts, N, fine: new Map(), x: c.i * S, z: c.j * S });
}
export function tick(x, z, ms = 0.8) {
  if (!city) return; const S = geo.meta.cell;
  if (!job) { let best = null, d0 = 30; for (const c of city.cells.values()) if (c.is === 2 && c.g && !tables.has(c.g)) { const d = Math.hypot(Math.max(c.i * S - x, 0, x - (c.i + 1) * S), Math.max(c.j * S - z, 0, z - (c.j + 1) * S)); if (d < d0) { d0 = d; best = c; } } if (best) job = { g: best.g, c: best, run: read(best) }; }
  if (job) { if (job.c.g !== job.g) { job = null; return; } const t = performance.now(); do if (job.run.next().done) { job = null; break; } while (performance.now() - t < ms); }
}
// The feet ask the same few places again and again. So every half metre that is asked gets a short list of its own: only the triangles that touch it, ready to use
const FINE = 0.5, KEEP = 500;
function near(t, i, j) {
  const k = j * 4096 + i, had = t.fine.get(k); if (had) return had; if (t.fine.size > KEEP) t.fine.clear();
  const x0 = i * FINE - 1e-3, x1 = x0 + FINE + 2e-3, z0 = j * FINE - 1e-3, z1 = z0 + FINE + 2e-3, l = [];
  for (let e = t.head[Math.min(t.N - 1, Math.floor((j * FINE) / T4)) * t.N + Math.min(t.N - 1, Math.floor((i * FINE) / T4))]; e >= 0; e = t.next[e]) {
    const { P, w, I } = t.parts[t.of[e]], q = t.ref[e], a = I[q] * w, b = I[q + 1] * w, d = I[q + 2] * w, cx = P[d], cz = P[d + 2];
    if (Math.min(P[a], P[b], cx) > x1 || Math.max(P[a], P[b], cx) < x0 || Math.min(P[a + 2], P[b + 2], cz) > z1 || Math.max(P[a + 2], P[b + 2], cz) < z0) continue;
    const ax = P[a] - cx, az = P[a + 2] - cz, bx = P[b] - cx, bz = P[b + 2] - cz, D = 1 / (ax * bz - bx * az); l.push(cx, cz, bz * D, -bx * D, -az * D, ax * D, P[a + 1], P[b + 1], P[d + 1]);
  }
  const o = new Float64Array(l); t.fine.set(k, o); return o;
}
// the highest drawn face at (x, z) between lo and hi, or null
let last = null, li = 0, lj = 0; // the square of the city asked last
function drawn(x, z, lo, hi) {
  const S = geo.meta.cell, ci = Math.floor(x / S), cj = Math.floor(z / S); if (!last || ci !== li || cj !== lj || last.g !== last.c.g) { const c = city.cells.get(ci + ',' + cj), t = c?.g && tables.get(c.g); if (!t) return undefined; last = { c, g: c.g, t }; li = ci; lj = cj; }
  const t = last.t, X = x - t.x, Z = z - t.z, l = near(t, Math.floor(X / FINE), Math.floor(Z / FINE)); let best = null;
  for (let e = 0; e < l.length; e += 9) {
    const px = X - l[e], pz = Z - l[e + 1], u = px * l[e + 2] + pz * l[e + 3], v = px * l[e + 4] + pz * l[e + 5]; if (!(u > -1e-4 && v > -1e-4 && u + v < 1.0001)) continue;
    const y = u * l[e + 6] + v * l[e + 7] + (1 - u - v) * l[e + 8]; if (y > lo && y < hi && (best === null || y > best)) best = y;
  }
  return best;
}
export function top(x, z, y, r = 0) { // the further from the body, the higher or lower a step may be; a wall or a bench beside you is never a step
  if (!city) return y; const h = own(x, z, y); if (h !== null) return h;
  return drawn(x, z, y - 0.4 - r * 0.8, y + 0.32 + r * 0.75) ?? step(x, z) ?? geo.foot(x, z, y);
}
