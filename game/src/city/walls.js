// Stone walls that hold the ground: between two terraces, round a car park, between two streets at different heights.
// streets.js gives them as many short pieces. Here the pieces are joined to long lines, made straight, and built as one wall:
// upright cut stone with level courses, and a flat coping of smooth stone that lies a little over the face.
import { hash } from './geo.js';

const SEEDS = [175, 270, 313, 197, 416].map((s) => s / 4096), ROW = 2.35 * 2.2 * 100; // the stones of these numbers in facade.js; ROW: after so many metres both pictures of stone start again
const COPE = 0.13, OVER = 0.06, DEEP = 0.42, TOP = [0.53, 0.49, 0.42], LIP = [0.46, 0.425, 0.36];
const near = 0.09; // metres: how far a straightened line may leave the real one

export function makeWalls({ geo, X, Z, wall, extra }) {
  const list = [], knots = new Map();
  const knot = (v) => { const k = Math.round(v.x * 20) + ',' + Math.round(v.z * 20); let o = knots.get(k); if (!o) knots.set(k, (o = { x: v.x, z: v.z, to: [] })); return o; };
  // a to b: the foot of the wall. dir: to the upper side. street: between two streets, with a low wall on top where it is high
  function add(a, b, low, up, dir, street) {
    const l = Math.hypot(a.x - b.x, a.z - b.z), h = Math.max(up(a) - low(a), up(b) - low(b)); if (l < 0.02 || h < 0.005) return;
    if (h < 0.12) { const o = extra.n; for (const [v, y] of [[a, low(a) - 0.05], [b, low(b) - 0.05], [b, up(b)], [a, up(a)]]) { extra.a.position.v.push(v.x - X, y + (v.d > 0.05 ? 0.14 : 0), v.z - Z); extra.a.normal.v.push(0, 1, 0); extra.a.color.v.push(0.3, 0.28, 0.25); extra.n++; } extra.i.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); return; } // hardly a step: only closed
    if ((b.x - a.x) * dir[1] - (b.z - a.z) * dir[0] > 0) [a, b] = [b, a]; // the upper side is always on the same hand
    const p = { a: knot(a), b: knot(b), l, street, h: [low(a), low(b), up(a), up(b)] }; if (p.a === p.b) return;
    list.push(p); p.a.to.push(p); p.b.to.push(p);
  }
  // under a bridge the top stays lower
  const under = (x, z, y) => { for (const q of geo.roadsAt(x, z)) if (q.r.bridge && q.e < 0.6) y = Math.min(y, geo.level(q) - 0.9); return y; };
  function line(first) {
    // walk along the pieces, all in the same direction. A line ends where a wall ends or three meet
    const L = [first]; first.done = true; let closed = false;
    for (let k = first.b; ;) { const n = k.to.length === 2 ? k.to.find((p) => !p.done && p.a === k && p.street === first.street) : null; if (!n) { closed = k === first.a; break; } n.done = true; L.push(n); k = n.b; }
    if (!closed) for (let k = first.a; ;) { const n = k.to.length === 2 ? k.to.find((p) => !p.done && p.b === k && p.street === first.street) : null; if (!n) break; n.done = true; L.unshift(n); k = n.a; }
    const P = L.map((p) => ({ x: p.a.x, z: p.a.z, lo: p.h[0], up: p.h[2] })), e = L.at(-1); P.push({ x: e.b.x, z: e.b.z, lo: e.h[1], up: e.h[3] });
    for (let i = 1; i < L.length; i++) { P[i].lo = Math.min(P[i].lo, L[i - 1].h[1]); P[i].up = Math.max(P[i].up, L[i - 1].h[3]); }
    return P;
  }
  // leave out every point that lies on the straight line between its neighbours, seen from above and from the side
  function straight(P) {
    const keep = new Uint8Array(P.length), todo = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1;
    while (todo.length) {
      const [i, j] = todo.pop(); if (j - i < 2) continue; const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; let w = near, m = 0;
      for (let k = i + 1; k < j; k++) { const p = P[k], t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0, d = Math.max(Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t), Math.abs(p.lo - a.lo - (b.lo - a.lo) * t) * 0.6, Math.abs(p.up - a.up - (b.up - a.up) * t)); if (d > w) { w = d; m = k; } }
      if (m) { keep[m] = 1; todo.push([i, m], [m, j]); } else if (l2 > 256) { const k = (i + j) >> 1; keep[k] = 1; } // not longer than 16 m, for the shade of the stones
    }
    return P.filter((_, i) => keep[i]);
  }
  function build(P, street) {
    let s = 0; const n = P.length; P.forEach((p, i) => { if (i) s += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.s = s; });
    // the top: level with the upper ground and a little over it; beside a street with a drop, a wall to lean on. Smooth, without teeth
    for (const p of P) { const h = p.up - p.lo; p.t = Math.max(p.up + 0.02, under(p.x, p.z, p.up + (street && s > 3 ? 0.14 + 0.7 * Math.max(0, Math.min(1, h - 1)) : 0.24 * Math.min(1, h * 1.5)))); }
    for (let r = 0; r < 4; r++) { const t = P.map((p, i) => (i && i < n - 1 ? (P[i - 1].t + 2 * p.t + P[i + 1].t) / 4 : p.t)); P.forEach((p, i) => { p.t = Math.max(p.up + 0.02, Math.min(p.t + 0.3, t[i])); }); }
    // sideways direction at each point, to the lower side; at a corner both walls meet
    const N = P.slice(1).map((p, i) => { const q = P[i], l = Math.hypot(p.x - q.x, p.z - q.z) || 1; return [-(p.z - q.z) / l, (p.x - q.x) / l]; }), loop = n > 3 && Math.hypot(P[0].x - P[n - 1].x, P[0].z - P[n - 1].z) < 0.06;
    P.forEach((p, i) => { const a = N[i - 1] ?? (loop ? N[n - 2] : N[i]), b = N[i] ?? (loop ? N[0] : N[i - 1]), x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1, c = Math.max(0.6, (x * a[0] + z * a[1]) / l); p.m = [x / l / c, z / l / c]; });
    const high = P.reduce((m, p) => Math.max(m, p.up - p.lo), 0), crumb = high < 0.32 || (s < 7 && high < 0.9); if (crumb) for (const p of P) p.t = p.up; // a short low piece only closes the ground: no wall that stands about
    const seed = SEEDS[Math.floor(hash(Math.round(P[0].x / 60), Math.round(P[0].z / 60), 17) * SEEDS.length)];
    const E = (x, y, z, m, c) => { extra.a.position.v.push(x - X, y, z - Z); extra.a.normal.v.push(...m); extra.a.color.v.push(...c); return extra.n++; }, quad = (b, o) => b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    for (let i = 0; i + 1 < n; i++) {
      const a = P[i], b = P[i + 1], [nx, nz] = N[i], ref = Math.floor(Math.min(a.lo, b.lo) / 5.17) * 5.17, u0 = a.s % ROW, u1 = u0 + b.s - a.s, top = Math.max(a.t, b.t) - ref, o = wall.n, flat = crumb || (a.up - a.lo < 0.22 && b.up - b.lo < 0.22); // where a wall runs out into the ground it has no flat stone on top
      for (const [p, y, u] of [[a, a.lo - 0.3, u0], [b, b.lo - 0.3, u1], [b, flat ? b.up : b.t - COPE + 0.01, u1], [a, flat ? a.up : a.t - COPE + 0.01, u0]]) {
        wall.a.position.v.push(p.x - X, y, p.z - Z); wall.a.normal.v.push(nx, 0, nz); wall.a.fa.v.push(u, y - ref, 60, top); wall.a.fb.v.push(seed, 9, 0, 1); wall.a.fg.v.push(a.lo - ref, b.lo - ref, u0, u1); wall.n++;
      }
      quad(wall, o); if (flat) continue;
      const at = (p, d) => [p.x + p.m[0] * d, p.z + p.m[1] * d], [ax, az] = at(a, OVER), [bx, bz] = at(b, OVER), [cx, cz] = at(b, -DEEP), [dx, dz] = at(a, -DEEP), up = [0, 1, 0], f = [nx, 0, nz], k = [-nx, 0, -nz];
      { const q = E(ax, a.t - COPE, az, f, LIP); E(bx, b.t - COPE, bz, f, LIP); E(bx, b.t, bz, f, LIP); E(ax, a.t, az, f, LIP); quad(extra, q); }
      { const q = E(ax, a.t, az, up, TOP); E(bx, b.t, bz, up, TOP); E(cx, b.t, cz, up, TOP); E(dx, a.t, dz, up, TOP); quad(extra, q); }
      { const q = E(cx, b.up - 0.15, cz, k, LIP); E(dx, a.up - 0.15, dz, k, LIP); E(dx, a.t, dz, k, LIP); E(cx, b.t, cz, k, LIP); quad(extra, q); }
      for (const [p, s] of [[i ? null : a, -1], [i + 2 < n ? null : b, 1]]) if (p && !loop && p.t - p.lo > 0.3) { // the end of the wall is closed
        const e = [(-nz) * -s, 0, nx * -s], [vx, vz] = at(p, OVER), [wx, wz] = at(p, -DEEP), q = E(vx, p.lo - 0.3, vz, e, LIP); E(wx, p.lo - 0.3, wz, e, LIP); E(wx, p.t, wz, e, LIP); E(vx, p.t, vz, e, LIP); s < 0 ? extra.i.push(q, q + 2, q + 1, q, q + 3, q + 2) : quad(extra, q);
      }
    }
  }
  return { add, done() { for (const p of list) if (!p.done && !p.a.to.some((q) => q.b === p.a && q.street === p.street && !q.done)) build(straight(line(p)), p.street); for (const p of list) if (!p.done) build(straight(line(p)), p.street); } };
}
