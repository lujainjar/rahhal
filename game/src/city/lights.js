// The traffic lights: which street has green now, and where cars have to stop. No drawing here (that is lightposts.js),
// so the page, the worker and the tools can all use it. The places come from city/lights.json, made by tools/lights.mjs.
// One side of a junction after the other gets green, as in Amman, so cars that turn never meet cars that go straight.
import { hash } from './geo.js';
const C = 32, key = (i, j) => (i + 4096) * 8192 + (j + 4096), YELLOW = 2.6, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const GREEN = 0, AMBER = 1, RED = 2;

export class Lights {
  constructor(data) {
    this.t = 0; this.arms = []; this.grid = new Map(); this.roads = new WeakMap();
    this.junctions = data.list.map((q, n) => {
      const at = []; let T = 0; for (const g of q.green) { at.push(T); T += g + YELLOW + q.clear; }
      const j = { n, x: q.x, z: q.z, r: q.r, real: q.real, at, T, green: q.green, off: hash(n, 7) * T, arms: [] };
      for (const [x, z, h, w, one, k, px, pz, side, len] of q.arms) {
        const a = { i: this.arms.length, j, k, x, z, h, s: Math.sin(h), c: Math.cos(h), w, one, pole: px === undefined ? null : { x: px, z: pz, side, len } }, g = key(Math.floor(x / C), Math.floor(z / C)), l = this.grid.get(g);
        this.arms.push(a); j.arms.push(a); l ? l.push(a) : this.grid.set(g, [a]);
      }
      return j;
    });
  }
  // the lights within r metres
  near(x, z, r) {
    const l = [];
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const a of this.grid.get(key(i, j)) ?? []) if (Math.hypot(a.x - x, a.z - z) <= r) l.push(a);
    return l;
  }
  state(a) {
    const { j } = a, t = (((this.t + j.off - j.at[a.k]) % j.T) + j.T) % j.T;
    return t < j.green[a.k] ? GREEN : t < j.green[a.k] + YELLOW ? AMBER : RED;
  }
  // The stop lines on one street: [{ s: metres along it, d: 1 or -1, a }]
  on(r) {
    let l = this.roads.get(r);
    if (l) return l;
    this.roads.set(r, (l = []));
    for (let i = 0, run = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], dx = r.p[i + 2] - ax, dz = r.p[i + 3] - az, L = Math.hypot(dx, dz);
      if (L > 0.01) for (const a of this.near(ax + dx / 2, az + dz / 2, L / 2 + 1)) {
        const f = ((a.x - ax) * dx + (a.z - az) * dz) / L, e = Math.abs((a.x - ax) * dz - (a.z - az) * dx) / L, g = (dx * a.s + dz * a.c) / L;
        if (e < 0.5 && Math.abs(g) > 0.98 && f > -0.3 && f < L + 0.3 && !l.some((q) => q.a === a)) l.push({ s: run + f, d: Math.sign(g), a });
      }
      run += L;
    }
    return l;
  }
  // The next stop line for a car s metres along street r, going in direction d: { m: metres to it, a }. nodes: the streets that meet at a corner
  ahead(r, S, s, d, far, nodes) {
    let b = null;
    for (const q of this.on(r)) if (q.d === d) { const m = (q.s - s) * d; if (m > 0 && m < far && (!b || m < b.m)) b = { m, a: q.a }; }
    if (b) return b;
    const L = S[S.length - 1], rest = d > 0 ? L - s : s; if (rest > far) return null;
    // the line can lie just after the end of this street, on the one that goes on
    const n = r.p.length, e = d > 0 ? n - 2 : 0, f = d > 0 ? n - 4 : 2, h = Math.atan2(r.p[e] - r.p[f], r.p[e + 1] - r.p[f + 1]);
    for (const [o, i] of nodes(r.p[e], r.p[e + 1])) if (o !== r) { let at = 0; for (let k = 0; k < i; k++) at += Math.hypot(o.p[k * 2 + 2] - o.p[k * 2], o.p[k * 2 + 3] - o.p[k * 2 + 1]); for (const q of this.on(o)) { const m = rest + (q.s - at) * q.d; if (m > rest && m < far && Math.abs(wrap(q.a.h - h)) < 0.8 && (!b || m < b.m)) b = { m, a: q.a }; } }
    return b;
  }
  // Must something with speed v that is m metres before the line stop? soft, hard: how strongly it can brake (m/s2)
  stop(a, m, v, soft, hard) { const s = this.state(a); return s !== GREEN && m > (v * v) / (2 * (s === AMBER ? soft : hard)); }
  // The stop lines on a bus way (x, z, S: metres along, B: 1 on a bridge): [[metres, light], ...] in order
  way({ x, z, S, B }) {
    const l = [];
    for (let i = 0; i + 1 < x.length; i++) {
      const dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], L = Math.hypot(dx, dz); if (L < 0.01 || B?.[i]) continue;
      for (const a of this.near(x[i] + dx / 2, z[i] + dz / 2, L / 2 + a_W)) {
        if ((dx * a.s + dz * a.c) / L < 0.85) continue;
        const u = (a.x - x[i]) * a.s + (a.z - z[i]) * a.c, k = (dx * a.s + dz * a.c), t = u / k; if (t < 0 || t >= 1) continue; // here the way crosses the line
        const e = Math.abs((x[i] + dx * t - a.x) * a.c - (z[i] + dz * t - a.z) * a.s); if (e < a.w / 2 + 0.2) l.push([S[i] + L * t, a, e]);
      }
    }
    l.sort((a, b) => a[0] - b[0]);
    return l.filter((q, i) => !l.some((o, k) => k !== i && Math.abs(o[0] - q[0]) < 3 && (o[2] < q[2] || (o[2] === q[2] && k < i))));
  }
  // Somebody walks from (x, z) to (nx, nz) and is about to step onto a street with a light: do they have to wait?
  wait(x, z, nx, nz, street) {
    const l = this.near(nx, nz, 12); if (!l.length) return false;
    for (const a of l) { const f = (nx - a.x) * a.s + (nz - a.z) * a.c, e = (nx - a.x) * a.c - (nz - a.z) * a.s; if (f > -3 && f < 7 && Math.abs(e) < a.w / 2 + 0.3 && this.state(a) !== RED) return street(x, z).d > 0 && street(nx, nz).d <= 0; }
    return false;
  }
}
const a_W = 7;

// The paint at a light: the line where cars stop, and a crossing for people behind it. paint: see streetLines
export function lightPaint({ geo, arms, inCell, X, Z, paint }) {
  for (const a of arms) if (inCell(a.x, a.z)) {
    const at = (f, e) => { const x = a.x + a.s * f - a.c * e, z = a.z + a.c * f + a.s * e; return [x - X, geo.ground(x, z) + 0.036, z - Z]; }; // f: ahead, e: to the right
    const band = (f0, f1, e0, e1, kind, w) => { const n = Math.max(2, Math.round((e1 - e0) / 0.9)), id = paint.n; for (const f of [f0, f1]) for (let k = 0; k <= n; k++) { const e = e0 + ((e1 - e0) * k) / n; paint.a.position.v.push(...at(f, e)); paint.a.r.v.push(kind ? e : f - (f0 + f1) / 2, kind ? f : e, kind, w); paint.n++; } for (let k = 0; k < n; k++) { const p = id + k, q = id + n + 1 + k; paint.i.push(p, p + 1, q + 1, p, q + 1, q); } };
    const h = a.w / 2 - 0.25;
    band(-0.22, 0.22, a.one ? -h : 0.12, h, 0, 0.22);
    band(1.3, 4.1, -h, h, 2, 0);
  }
}
// is this place on the paint of a light, or right beside it? Then nothing else is painted there
export const lit = (arms, x, z, back, on) => arms.some((a) => { const f = (x - a.x) * a.s + (z - a.z) * a.c, e = Math.abs((x - a.x) * a.c - (z - a.z) * a.s); return f > -back && f < on && e < a.w / 2 + 0.5; });
