// The ground of one 400 m square, close up: street, kerb, pavement and land cut out of ONE surface.
// Because it is one surface, land can never show through the street and there are no cracks.
// The edge of the street is a line at distance 0 (geo.street), rounded at every corner.
import { GONE, beside, hash, LV, terrace, gapOf, GAP, apart } from './geo.js';
import { siteAt } from './sites.js';
import { C1, nearCircle } from './firstcircle.js';
import { lit } from './lights.js';

const G = 2, B = 4; // small squares of 2 m, checked in blocks of 4
export const KERB = 0.15;

export const CLASS = { 1: 'park', 2: 'wild', 3: 'wild', 4: 'plaza', 5: 'pitch', 6: 'plaza', 7: 'cars' };
export function streetSurface({ geo, X, Z, S, areas, road, pave, land, ledge, plan }) {
  for (const p of areas) if (p.x0 === undefined) { p.x0 = p.z0 = 1e9; p.x1 = p.z1 = -1e9; for (let k = 0; k < p.p.length; k += 2) { p.x0 = Math.min(p.x0, p.p[k]); p.x1 = Math.max(p.x1, p.p[k]); p.z0 = Math.min(p.z0, p.p[k + 1]); p.z1 = Math.max(p.z1, p.p[k + 1]); } }
  const N = S / G, V = new Map(), near = new Map(), out = {};
  const vert = (i, j) => {
    const k = i * 4096 + j;
    let v = V.get(k);
    if (v) return v;
    const x = X + i * G, z = Z + j * G, n = geo.roadsAt(x, z), q = geo.street(x, z, n, out);
    // how far inside each kind of ground this point is, in metres (below 0: outside). The edge is cut exactly at 0.
    const A = { park: -4, wild: -4, plaza: -4, pitch: -4, cars: -4 };
    if (q.d > -3) for (const p of areas) if (x > p.x0 - 4 && x < p.x1 + 4 && z > p.z0 - 4 && z < p.z1 + 4) { const k = CLASS[p.c]; A[k] = Math.max(A[k], geo.edge(p.p, x, z)); }
    // the thin end of an island, too narrow for a kerb on both sides, is street. A strip between two lanes is drawn by between()
    if (geo.thin(x, z, q.d, n)) { q.d = -0.05; q.p = Math.min(q.p, -0.05); }
    const pc = Math.hypot(x - 40.6, z + 639.7); if (pc < 28) { A.park = Math.max(-4, Math.min(4, 9.2 - pc)); A.plaza = Math.max(A.plaza, Math.min(4, 24 - pc)); } // Paris Circle: lawn inside the wall, paved round it
    // the banks beside ramps and underpasses are planted, not bare sand
    if (q.p > -3) for (const r of n) if (r.r.drive && r.r.up) { const up = Math.abs(geo.level(r) - geo.hill(r.x, r.z)) * (r.r.bridge ? 0.35 : 1); if (up > 0.7) A.park = Math.max(A.park, Math.min(4, (up - 1.2) * 5, 11 - r.e)); }
    const y0 = geo.ground(x, z, n), w = geo.tw, h = geo.th, sw = geo.sw, l0 = geo.l0, bk = geo.bk, raw = geo.r0; // bk: a wall between a high and a low street
    if (bk && bk.w > 0.3 && bk.f < 0.2) { A.park = -4; A.plaza = Math.max(A.plaza, Math.min(4, 0.6 - bk.f)); } // the strip at the foot of the wall is paved
    let yard = q.d > -3 ? geo.paved(x, z, n, q.p, sw) : 0;
    if (plan && q.d > -3) { const w = plan.w(x, z); if (w > 0) { const l = Math.min(plan.lawn(x, z), q.p - 0.6), m = (a, b) => a + (b - a) * w; A.park = m(A.park, bk && bk.w > 0.3 && bk.f < 0.2 ? -4 : l); A.wild = m(A.wild, -4); if (A.cars > -4) A.cars = Math.min(A.cars, Math.max(-4, plan.round(x, z))); yard = m(yard, 4); A.plaza = m(A.plaza, 4); } }
    { // First Circle: every corner is one clean pavement, and the garden between Rainbow Street and Al-Farabi one clean lawn behind it
      const X = x - C1.x, Z = z - C1.z, fc = Math.hypot(X, Z), an = Math.atan2(Z, X), g = an > 0.36 && an < 2.05;
      if (fc < (g ? 66 : 44)) { const lawn = g && q.d > -3 ? Math.max(-4, Math.min(4, fc - 31.5, q.p - 0.2, geo.wallDist(x, z, 6) - 2.4, 62 - fc)) : -4; A.pitch = A.cars = A.wild = -4; A.park = lawn; A.plaza = Math.max(-4, Math.min(4, -lawn)); yard = -lawn; }
    }
    v = { x, z, y: y0 - w * terrace(h, geo.stepNo(x, z, h)), bf: bk ? bk.f : 1, bs: bk ? (bk.f > 0 ? 0 : bk.up - bk.lo) : 0, bt: bk ? (bk.f > 0 ? bk.lo - bk.up : 0) : 0, bw: bk ? bk.w : 0, h, w, f: 0, lm: geo.dbl(x, z), d: q.d, p: q.p, cob: q.cob, s: q.s, paint: q.paint, yard, ...A };
    V.set(k, v);
    let b = null; for (const r of n) if (r.tx !== undefined && r.r.drive && !r.r.bridge && (!b || r.e < b.e)) b = r;
    near.set(v, { n, b, l0, raw, c: bk?.c, x, z, q: v.d, r: v.p });
    return v;
  };
  const STRIP = ['e0', 'e1', 'g', 'm']; // only in between()
  let oneSide = false; // true while a piece that lies on one side of a wall is worked on: its height is a plain slope
  const mix = (a, b, t) => {
    const o = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, bf: a.bf + (b.bf - a.bf) * t, bs: a.bs + (b.bs - a.bs) * t, bt: a.bt + (b.bt - a.bt) * t, bw: a.bw + (b.bw - a.bw) * t, h: a.h + (b.h - a.h) * t, w: a.w + (b.w - a.w) * t, f: a.f + (b.f - a.f) * t, lm: a.lm + (b.lm - a.lm) * t, d: a.d + (b.d - a.d) * t, p: a.p + (b.p - a.p) * t, cob: a.cob + (b.cob - a.cob) * t, s: a.s + (b.s - a.s) * t, paint: t < 0.5 ? a.paint : b.paint, yard: a.yard + (b.yard - a.yard) * t, park: a.park + (b.park - a.park) * t, wild: a.wild + (b.wild - a.wild) * t, plaza: a.plaza + (b.plaza - a.plaza) * t, pitch: a.pitch + (b.pitch - a.pitch) * t, cars: a.cars + (b.cars - a.cars) * t };
    if (a.g !== undefined) for (const k of STRIP) o[k] = a[k] + (b[k] - a[k]) * t;
    if (!oneSide && a.bw + b.bw > 0) { // on two sides of a wall: the upper and the lower ground each go on for themselves
      const up = a.y + a.bs + (b.y + b.bs - a.y - a.bs) * t, lo = a.y + a.bt + (b.y + b.bt - a.y - a.bt) * t;
      o.y = o.bf >= 0 ? up : lo; o.bs = o.bf >= 0 ? 0 : up - lo; o.bt = o.bf >= 0 ? lo - up : 0;
    }
    // the length along the street jumps where two streets meet
    if (Math.abs(a.s - b.s) > 6) o.s = t < 0.5 ? a.s : b.s;
    return o;
  };
  // where the wall stands between two corners. The distance to it is not even on the way (pavements get narrow, a street ends), so look again in between: a straight wall stays straight
  const zero = (a, b) => {
    if (a.x > b.x || (a.x === b.x && a.z > b.z)) return 1 - zero(b, a);
    let fa = a.bf, fb = b.bf, t0 = 0, t1 = 1, t = fa / (fa - fb); const c = near.get(a)?.c ?? near.get(b)?.c;
    if (!c || !near.has(a) || !near.has(b)) return t;
    for (let k = 0; k < 3; k++) {
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, n = geo.roadsAt(x, z), l0 = geo.land(x, z, n), q = geo.bank(x, z, n, l0, geo.raw, c); if (!q || !(q.w > 0)) break;
      if (Math.abs(q.f) < 0.03) break;
      if (q.f < 0 === fa < 0) { t0 = t; fa = q.f; } else { t1 = t; fb = q.f; }
      t = t0 + (t1 - t0) * (fa / (fa - fb));
    }
    return Math.max(0.01, Math.min(0.99, t));
  };
  // the same for the walls between terraces: where the hill has the height l
  const done = new Map(); // both squares beside a line ask the same
  const zeroH = (a, b, l) => {
    if (a.x > b.x || (a.x === b.x && a.z > b.z)) return 1 - zeroH(b, a, l);
    let fa = a.h - l, fb = b.h - l, t0 = 0, t1 = 1, t = fa / (fa - fb); if (a.w + b.w < 0.1 || Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 0.5) return t;
    let had = done.get(a); if (!had) done.set(a, (had = [])); for (const q of had) if (q[0] === b && q[1] === l) return q[2];
    for (let k = 0; k < 1; k++) {
      const f = geo.tf(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) - l; if (Math.abs(f) < 0.04) break;
      if (f < 0 === fa < 0) { t0 = t; fa = f; } else { t1 = t; fb = f; }
      t = t0 + (t1 - t0) * (fa / (fa - fb));
    }
    t = Math.max(0.01, Math.min(0.99, t)); had.push([b, l, t]);
    return t;
  };
  // (a point that is copied is a new point: only corners of the squares are kept, so all pieces share them)
  // cut a shape in two where f is zero; cut points come back in `edge`
  function split(poly, f, edge, wall, l) {
    const neg = [], pos = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], fa = a[f], fb = b[f];
      (fa < 0 ? neg : pos).push(a);
      if (fa < 0 !== fb < 0) {
        const cut = wall || l !== undefined, u = wall ? zero(a, b) : cut ? zeroH(a, b, l) : 0, m = cut ? (a.x < b.x || (a.x === b.x && a.z < b.z) ? mix(a, b, u) : mix(b, a, 1 - u)) : a.x < b.x || (a.x === b.x && a.z < b.z) ? mix(a, b, fa / (fa - fb)) : mix(b, a, fb / (fb - fa));
        if (!cut && (f === 'd' || f === 'p') && near.has(a) && near.has(b)) { // the distance to a street is not even on the way round a corner: look once more where the kerb really is
          const v0 = f === 'd' ? near.get(a).q : near.get(a).r, v1 = f === 'd' ? near.get(b).q : near.get(b).r, q = geo.street(m.x, m.z, geo.roadsAt(m.x, m.z), {})[f];
          if (v0 === fa && v1 === fb && Math.abs(q) > 0.03 && Math.abs(q) < 1) { const t0 = Math.hypot(m.x - a.x, m.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z), t = Math.max(0.02, Math.min(0.98, q < 0 === fa < 0 ? t0 + (1 - t0) * (q / (q - fb)) : t0 * (fa / (fa - q)))); Object.assign(m, a.x < b.x || (a.x === b.x && a.z < b.z) ? mix(a, b, t) : mix(b, a, 1 - t)); }
        }
        m[f] = 0;
        if (l !== undefined) { m.y += m.w * (l - m.h); m.h = l; }
        if (wall) { m.y += m.bt; m.bs = Math.max(0, m.bs - m.bt); m.bt = 0; }
        else if (Math.abs(a.y - b.y) > 0.45 && !m.w && !(m.bw > 0)) m.y = geo.ground(m.x, m.z); // at the edge of a deep or a raised street the height is worked out again
        neg.push(m); pos.push(m);
        edge.push([m, fa < 0 ? 1 : 0]);
      }
    }
    return [neg, pos];
  }
  const lift = (v) => (KERB - 0.02 * (1 - Math.max(0, Math.min(1, v.yard * 2, 1 - v.park * 2)))) * Math.max(0, Math.min(1, 1 - v.cars * 2)) * Math.max(0, Math.min(1, (v.d - v.p) / 0.8)); // land beside a pavement is level with it
  const putRoad = (v) => { road.a.position.v.push(v.x - X, v.y, v.z - Z); road.a.r.v.push(v.d, v.cob, 0, 0); return road.n++; };
  // baked light: how much sky a point on the ground sees. Close to walls it is less. Worked out once, kept with the point
  const seen = new Map(), sky = (v) => { let a = seen.get(v); if (a === undefined) seen.set(v, (a = 1 - 0.5 * (1 - geo.wallDist(v.x, v.z, 5) / 5) ** 1.6)); return a; };
  const putPave = (v, y, k) => { pave.a.ao.v.push(sky(v)); pave.a.position.v.push(v.x - X, y, v.z - Z); pave.a.r.v.push(k === 1 ? 0 : v.d, v.s, k, v.paint); return pave.n++; };
  const putLand = (v) => {
    land.a.ao.v.push(sky(v));
    land.a.position.v.push(v.x - X, v.y + lift(v), v.z - Z);
    land.a.yd.v.push(Math.min(14, v.p), v.wild, v.plaza, plan ? plan.dry(v.x, v.z, v.p) : 0);
    land.a.kind.v.push(v.park, v.yard, v.pitch, v.cars);
    return land.n++;
  };
  const seenFromAbove = (a, b, c) => Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) > 0.002; // splinters where two walls meet: thin as a hair and metres high
  const cache = [new Map(), new Map(), new Map()];
  const fan = (b, poly, put, k) => {
    if (poly.length < 3) return;
    const id = poly.map((v) => { let q = cache[k].get(v); if (q === undefined) cache[k].set(v, (q = put(v))); return q; });
    for (let i = 1; i + 1 < id.length; i++) if (seenFromAbove(poly[0], poly[i], poly[i + 1])) b.i.push(id[0], id[i], id[i + 1]);
  };
  // land: cut where one terrace ends and the next begins, with a stone wall in between
  const putOn = new Map(), high = (v, n) => v.y + v.w * terrace(v.h, n);
  const flat = (poly, n) => { if (poly.length < 3) return; let c = putOn.get(n); if (!c) putOn.set(n, (c = new Map())); const id = poly.map((v) => { if (!v.w) return plain(v); let q = c.get(v); if (q === undefined) { const y = v.y; v.y = high(v, n); c.set(v, (q = putLand(v))); v.y = y; } return q; }); for (let i = 1; i + 1 < id.length; i++) if (seenFromAbove(poly[0], poly[i], poly[i + 1])) land.i.push(id[0], id[i], id[i + 1]); };
  // land at a wall between two heights: cut along the wall, the upper piece and the lower piece each at their own height
  // (bf: such a point stays on its side when the piece is looked at again)
  const step = new Map(), at2 = (v, up) => { const d = up ? v.bs : v.bt, k = up ? 'u' : 'l'; let c = step.get(v); if (!c) step.set(v, (c = {})); return (c[k] ??= { ...v, y: v.y + d, bf: up ? 1e-6 : -1e-6, bs: 0, bt: 0 }); };
  // Two neighbours can cut a wall differently (where one ends, or where three streets meet). What each of them has along their common side is kept,
  // and where the two are not the same the opening is closed at the end
  const sides = new Map(), side = (u, v, pu, pv) => { // u, v: the corners. pu, pv: how this piece sees them
    if (!(u.bw > 0 || v.bw > 0)) return;
    const turn = u.x > v.x || (u.x === v.x && u.z > v.z); if (turn) { [u, v] = [v, u]; [pu, pv] = [pv, pu]; }
    const l = [[0, pu.y]]; if (pu.bf < 0 !== pv.bf < 0) { const t = zero(pu, pv), m = mix(pu, pv, t), lo = m.y + m.bt, up = m.y + m.bs; l.push([t, pu.bf < 0 ? lo : up], [t, pu.bf < 0 ? up : lo]); } l.push([1, pv.y]);
    let o = sides.get(u); if (!o) sides.set(u, (o = new Map())); const old = o.get(v); if (!old) return void o.set(v, l);
    o.delete(v); const T = [...new Set([...l, ...old].map((p) => p[0]))].sort((a, b) => a - b), at = (L, t, end) => { for (let i = 0; i + 1 < L.length; i++) { const [a, ya] = L[i], [b, yb] = L[i + 1]; if (a === b) continue; if (end ? t > a && t <= b : t >= a && t < b) return ya + ((yb - ya) * (t - a)) / (b - a); } return L.at(-1)[1]; };
    for (let i = 0; i + 1 < T.length; i++) { const a = T[i], b = T[i + 1], a1 = at(l, a), a2 = at(old, a), b1 = at(l, b, 1), b2 = at(old, b, 1); if (Math.max(Math.abs(a1 - a2), Math.abs(b1 - b2)) < 0.03) continue; const A = mix(u, v, a), B = mix(u, v, b), q = pave.n; putPave(A, Math.min(a1, a2) - 0.05, 2); putPave(B, Math.min(b1, b2) - 0.05, 2); putPave(B, Math.max(b1, b2) + KERB, 2); putPave(A, Math.max(a1, a2) + KERB, 2); pave.i.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  };
  const bankCut = (poly, to, first) => {
    const go = (p) => { const was = oneSide; oneSide = true; to(p); oneSide = was; };
    const was = poly, keep = () => { if (first) for (let i = 0; i < was.length; i++) { const j = (i + 1) % was.length; side(was[i], was[j], poly[i], poly[j]); } };
    if (poly.length < 3) return;
    if (first && was.some((v) => v.bw > 0) && was.every((v) => v.d < 0)) { poly = was.map((v) => ({ ...v, bf: 1, bs: 0, bt: 0, bw: 0 })); keep(); const flatOne = poly; return go(flatOne); } // no wall stands on a street: its two heights meet in a slope
    { // points that mean different walls: look at them again for one wall, the highest that really runs through here
      const N = poly.map((v) => near.get(v)), C = new Set(N.map((q) => q?.c).filter(Boolean));
      if (C.size > 1 && N.every(Boolean)) {
        let best = 0.3, take = null;
        for (const c of C) {
          const P = poly.map((v, i) => { const q = N[i], b = geo.bank(q.x, q.z, q.n, q.l0, q.raw, c), o = { ...v, bf: 1, bs: 0, bt: 0, bw: 0 }; if (b) { o.bf = b.f; o.bw = b.w; if (b.f > 0) o.bt = Math.min(0, b.lo - v.y); else o.bs = Math.max(0, b.up - v.y); } near.set(o, q); return o; });
          let a = 0, n = 0, d = 0, m = 0; for (const v of P) if (v.bw > 0) v.bf < 0 ? ((a += v.y), n++) : ((d += v.y), m++);
          if (n && m && d / m - a / n > best) { best = d / m - a / n; take = P; }
        }
        if (!take) { poly = poly.map((v) => ({ ...v, bf: 1, bs: 0, bt: 0, bw: 0 })); keep(); return go(was); }
        poly = take;
      }
    }
    const has = poly.filter((v) => v.bw > 0); // a point where no wall is near counts to the side of the others
    if (has.length && has.length < poly.length) { const f = has.every((v) => v.bf < 0) ? -1 : has.every((v) => v.bf >= 0) ? 1 : 0; poly = poly.map((v) => (v.bw > 0 ? v : { ...v })); for (const v of poly) if (!(v.bw > 0)) v.bf = f || (Math.abs(v.y - has[0].y) < 0.5 === has[0].bf < 0 ? -1 : 1); }
    keep();
    const P = poly.some((v) => v.bf < 0) && poly.some((v) => v.bf >= 0);
    if (!P) return go(was);
    const e = [], [lo, up] = split(poly.map((v) => v), 'bf', e, 1);
    go(lo.map((v) => (v.bf === 0 ? at2(v, 0) : v))); go(up.map((v) => (v.bf === 0 ? at2(v, 1) : v)));
    if (e.length === 2) {
      const [a, b] = [e[0][0], e[1][0]], c = up.reduce((s, v) => [s[0] + v.x / up.length, s[1] + v.z / up.length], [0, 0]), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; let nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      if (nx * (c[0] - a.x) + nz * (c[1] - a.z) < 0) { nx = -nx; nz = -nz; }
      ledge(a, b, (v) => v.y + v.bt, (v) => v.y + v.bs, [nx, nz], true);
    }
  };
  const plain = (v) => { let q = cache[2].get(v); if (q === undefined) cache[2].set(v, (q = putLand(v))); return q; };
  const ground = (poly, first) => bankCut(poly, ground1, first);
  // A car park on a steep hill has steps of double height. Along its edge they meet the single steps of the hill: cut there, with a wall where the heights differ
  const ground1 = (poly) => {
    if (poly.length < 3) return;
    if (!poly.some((v) => v.w > 0)) return fan(land, poly, putLand, 2);
    const A = poly.some((v) => v.lm < 0), B = poly.some((v) => v.lm >= 0);
    if (!A || !B) return steps(poly, B ? 2 : 1);
    const e = [], [out, inn] = split(poly, 'lm', e);
    steps(out, 1); steps(inn, 2);
    if (e.length !== 2) return;
    const [a, b] = [e[0][0], e[1][0]], c = inn.reduce((s, v) => [s[0] + v.x / inn.length, s[1] + v.z / inn.length], [0, 0]), l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.02) return;
    let nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l; if (nx * (c[0] - a.x) + nz * (c[1] - a.z) < 0) { nx = -nx; nz = -nz; } // into the car park
    const T = [0, 1]; for (let n = Math.ceil(Math.min(a.h, b.h) / LV - 0.5); (n + 0.5) * LV < Math.max(a.h, b.h); n++) T.push(((n + 0.5) * LV - a.h) / (b.h - a.h)); for (let n = Math.ceil((Math.min(a.h, b.h) / LV - 1) / 2); (2 * n + 1) * LV < Math.max(a.h, b.h); n++) T.push(((2 * n + 1) * LV - a.h) / (b.h - a.h));
    T.sort((p, q) => p - q);
    for (let k = 0; k + 1 < T.length; k++) { if (T[k + 1] - T[k] < 1e-3) continue; const p = mix(a, b, T[k]), q = mix(a, b, T[k + 1]), h = (p.h + q.h) / 2, n1 = Math.round(h / LV), n2 = 2 * Math.round(h / LV / 2); if (n1 !== n2) ledge(p, q, (v) => high(v, Math.min(n1, n2)), (v) => high(v, Math.max(n1, n2)), n2 > n1 ? [nx, nz] : [-nx, -nz]); }
  };
  const steps = (poly, m) => {
    if (poly.length < 3) return;
    const U = LV * m;
    let lo = 1e9, hi = -1e9;
    for (const v of poly) { lo = Math.min(lo, v.h); hi = Math.max(hi, v.h); }
    const a = Math.round(lo / U), b = Math.round(hi / U);
    let rest = poly;
    for (let n = a; n < b; n++) {
      for (const v of rest) v.f = v.h - (n + 0.5) * U;
      const e = [], [down, up] = split(rest, 'f', e, 0, (n + 0.5) * U);
      flat(down, n * m);
      if (e.length === 2 && e[0][0].w + e[1][0].w > 0.1) { // the wall looks to the lower side
        const [p, q] = [e[0][0], e[1][0]], c = up.reduce((s, v) => [s[0] + v.x / up.length, s[1] + v.z / up.length], [0, 0]), nx = q.z - p.z, nz = p.x - q.x, k = nx * (c[0] - p.x) + nz * (c[1] - p.z) < 0 ? -1 : 1;
        ledge(p, q, (v) => high(v, n * m), (v) => high(v, (n + 1) * m), [nx * k, nz * k]);
      }
      rest = up;
      if (rest.length < 3) return;
    }
    flat(rest, b * m);
  };
  const face = (a, b, ya, yb, k, h) => {
    // an upright strip under the line a-b
    const o = pave.n;
    putPave(a, ya - h, k); putPave(b, yb - h, k); putPave(b, yb, k); putPave(a, ya, k);
    pave.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  // The strip between two streets side by side is often narrower than the 2 m squares. The distance to each of the two streets
  // is still a straight slope, so cut by one street, then by the other: a clean line on both sides at any width.
  const pair = (u, v) => {
    const a = near.get(u), c = near.get(v);
    if (!a.b || !c.b || a.b.r === c.b.r) return null;
    const a2 = c.n.find((q) => q.r === a.b.r), c2 = a.n.find((q) => q.r === c.b.r);
    if (!a2 || !c2 || !beside(a.b, c2) || !beside(a2, c.b) || gapOf(a.b, c2) === null || gapOf(a2, c.b) === null) return null;
    if (apart(Math.abs(geo.level(a.b) - geo.level(c2))) > 0 || apart(Math.abs(geo.level(a2) - geo.level(c.b))) > 0) return null; // at different heights there is a wall between them, not a strip of paving
    return a.b.r.id < c.b.r.id ? [a.b.r, c.b.r] : [c.b.r, a.b.r];
  };
  function between(t, [r0, r1]) {
    if (nearCircle(t[0].x, t[0].z, 30)) return false; // no loose strips in the ring of the First Circle
    const q = t.map((v) => [near.get(v).n.find((k) => k.r === r0), near.get(v).n.find((k) => k.r === r1)]);
    if (q.some((k) => !k[0] || !k[1])) return false;
    const gaps = q.map((k) => gapOf(k[0], k[1]));
    if (gaps.includes(null) || Math.max(...gaps) > 7) return false; // a wide strip has land in the middle
    if (GONE.some(([a, b, r]) => t.every((v) => Math.hypot(v.x - a, v.z - b) < r + 3)) || (Math.max(...gaps) < GAP + 0.25 && q.every((k) => Math.abs(geo.level(k[0]) - geo.level(k[1])) < 0.3))) { fan(road, t.map((v) => ({ ...v, d: Math.min(v.d, -0.01) })), putRoad, 0); return true; } // hardly a gap: all street
    const T = t.map((v, i) => ({ ...v, e0: q[i][0].e, e1: q[i][1].e, g: gaps[i] - GAP, m: q[i][0].e - q[i][1].e, s: q[i][0].s.s0 + Math.hypot(q[i][0].x - q[i][0].s.ax, q[i][0].z - q[i][0].s.az) }));
    let rest = T;
    for (const f of ['e0', 'e1', 'g']) {
      const [st, on] = split(rest, f, []);
      for (const v of st) v.d = Math.min(v.d, -0.01);
      fan(road, st, putRoad, 0);
      rest = on;
      if (rest.length < 3) return true;
    }
    for (const [half, f] of [[0, 'e0'], [1, 'e1']]) {
      const part = split(rest, 'm', [])[half].map((v) => ({ ...v, d: Math.max(0, v[f]), p: -1 }));
      if (part.length < 3) continue;
      const top = (v) => v.y + KERB * Math.min(1, Math.max(0, v.g) / 0.45); // the end of an island runs down to the street, no sharp raised point
      fan(pave, part, (v) => putPave(v, top(v), 0), 1);
      for (let i = 0; i < part.length; i++) {
        const a = part[i], b = part[(i + 1) % part.length];
        if ([f, 'g'].some((k) => Math.abs(a[k]) < 1e-6 && Math.abs(b[k]) < 1e-6)) face(a, b, top(a), top(b), 1, KERB + 0.02);
      }
    }
    return true;
  }
  function tri(a, b, c) {
    const two = pair(a, b) ?? pair(b, c) ?? pair(a, c);
    if (two && between([a, b, c], two)) { for (const [u, v] of [[a, b], [b, c], [c, a]]) side(u, v, { ...u, bf: 1 }, { ...v, bf: 1 }); return; }
    bankCut([a, b, c], surface, true); // first the wall, then what lies on each side of it: the strip may be narrower than one small square
  }
  function surface(t) {
    const [a, b, c] = t;
    if (t.length > 3) return cutSurface(t);
    if (a.d >= 0 && b.d >= 0 && c.d >= 0 && a.p >= 0 && b.p >= 0 && c.p >= 0) return ground([a, b, c]);
    if (a.d < 0 && b.d < 0 && c.d < 0) return fan(road, [a, b, c], putRoad, 0);
    cutSurface(t);
  }
  function cutSurface(t) {
    if (t.every((v) => v.d < 0)) return fan(road, t, putRoad, 0);
    const e1 = [], e2 = [], [st, rest] = split(t, 'd', e1);
    fan(road, st, putRoad, 0);
    if (rest.length < 3) return;
    const [pv, ld] = split(rest, 'p', e2);
    fan(pave, pv, (v) => putPave(v, v.y + KERB, 0), 1);
    ground(ld);
    if (e1.length === 2 && Math.min(e1[0][0].cars, e1[1][0].cars) > 0.25 && e1[0][0].p > -0.05 && e1[1][0].p > -0.05); // a lane in a car park has no kerb
    else if (e1.length === 2 && e1[0][0].p < 0.05 && e1[1][0].p < 0.05) face(e1[0][0], e1[1][0], e1[0][0].y + KERB, e1[1][0].y + KERB, 1, KERB + 0.02);
    if (e2.length === 2) face(e2[0][0], e2[1][0], e2[0][0].y + KERB, e2[1][0].y + KERB, 2, KERB + 0.05);
  }
  const BUMP = 0.2, more = []; const M = N / B, fine = new Uint8Array(M * M);
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const x = X + (i + 0.5) * B * G, z = Z + (j + 0.5) * B * G;
      let m = 99;
      for (const q of geo.roadsAt(x, z)) if (q.r.drive) { if (!q.r.bridge) m = Math.min(m, q.e - q.r.pave); if (q.r.up && Math.abs(geo.level(q) - geo.hill(q.x, q.z)) > 0.7) m = Math.min(m, q.e - 8); }
      fine[j * M + i] = m < B * G * 0.71 + 2 || siteAt(x, z, 12) || areas.some((p) => CLASS[p.c] !== 'wild' && x > p.x0 - 7 && x < p.x1 + 7 && z > p.z0 - 7 && z < p.z1 + 7 && Math.abs(geo.edge(p.p, x, z)) < 4) ? 1 : 0;
    }
  // open land is drawn with one point every 8 m. Where the ground is not even there, it gets the small squares too: else cars, bushes and people float over it or sink in
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (!fine[j * M + i]) {
    const H = (a, b) => geo.ground(X + (i + a) * B * G, Z + (j + b) * B * G), a = H(0, 0), b = H(1, 0), c = H(0, 1), d = H(1, 1), m = H(0.5, 0.5);
    if ([[(a + b) / 2, 0.5, 0], [(c + d) / 2, 0.5, 1], [(a + c) / 2, 0, 0.5], [(b + d) / 2, 1, 0.5], [(a + m) / 2, 0.25, 0.25], [(b + m) / 2, 0.75, 0.25], [(c + m) / 2, 0.25, 0.75], [(d + m) / 2, 0.75, 0.75]].some(([y, u, v]) => Math.abs(H(u, v) - y) > BUMP)) more.push(j * M + i);
  }
  for (const k of more) fine[k] = 1;
  const isFine = (i, j) => i < 0 || j < 0 || i >= M || j >= M || fine[j * M + i];
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const a = i * B, b = j * B;
      if (fine[j * M + i]) {
        for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
          const A = vert(a + p, b + q), C = vert(a + p, b + q + 1), D = vert(a + p + 1, b + q), F = vert(a + p + 1, b + q + 1);
          tri(A, C, D); tri(D, C, F);
        }
      } else {
        // open land: one fan, with the small steps only on the sides that touch small squares
        const ring = [];
        const sideOf = (f, n) => { for (let t = 0; t < B; t += n ? 1 : B) ring.push(f(t)); };
        sideOf((t) => vert(a, b + t), isFine(i - 1, j));
        sideOf((t) => vert(a + t, b + B), isFine(i, j + 1));
        sideOf((t) => vert(a + B, b + B - t), isFine(i + 1, j));
        sideOf((t) => vert(a + B - t, b), isFine(i, j - 1));
        const m = vert(a + B / 2, b + B / 2);
        for (let k = 0; k < ring.length; k++) ground([m, ring[k], ring[(k + 1) % ring.length]], true);
      }
    }
}

// painted lines: lane lines, edge lines, zebra crossings and speed bumps, laid just above the street
export function streetLines({ geo, X, Z, inCell, P, o, rank, paint, deck, lights = [] }) {
  const hw = o.w / 2, n = P.length, q0 = {};
  const at = (q, c, up = 0.03) => {
    if (q.hw) c *= q.hw / hw; // the street is narrower here
    const x = q.x + q.nx * c, z = q.z + q.nz * c;
    return [x, deck ? deck(q.s) + up : geo.ground(x, z) + up, z];
  };
  // clear = no other street in the way. kinds: 0 line, 1 dashed, 2 zebra, 3 speed bump
  const clear = (q) => {
    let m = 99;
    for (const k of geo.roadsAt(q.x, q.z)) if (k.r !== o && k.r.drive && (deck ? Math.abs(geo.level(k) - deck(q.s)) < 1.2 : !k.r.bridge)) {
      const end = Math.min(Math.hypot(q.x - P[0].x, q.z - P[0].z), Math.hypot(q.x - P[n - 1].x, q.z - P[n - 1].z));
      // the same street going on under another number is not a crossing
      const l = Math.hypot(k.s.bx - k.s.ax, k.s.bz - k.s.az) || 1, cross = Math.abs(((k.s.bx - k.s.ax) * q.nx + (k.s.bz - k.s.az) * q.nz) / l);
      const K = k.r.p, m2 = K.length; // it must begin where this one ends. Where two streets run together into one, both stop their lines, or they cross
      if (cross < 0.35 && end < 12 && k.r.w > o.w - 3 && Math.min(Math.hypot(k.x - K[0], k.z - K[1]), Math.hypot(k.x - K[m2 - 2], k.z - K[m2 - 1])) < 0.6) continue;
      if (deck && cross < 0.15 && end < 3) continue;
      m = Math.min(m, k.e);
    }
    return m;
  };
  const free = P.map(clear);
  const strip = (k, c, w, kind) => {
    const A = P[k], B = P[k + 1], id = paint.n;
    for (const [q, d] of [[A, c - w], [A, c + w], [B, c + w], [B, c - w]]) {
      const v = at(q, d);
      paint.a.position.v.push(v[0] - X, v[1], v[2] - Z);
      paint.a.r.v.push(d - c, q.s, kind, w);
      paint.n++;
    }
    paint.i.push(id, id + 2, id + 1, id, id + 3, id + 2);
  };
  const lanes = Math.max(1, Math.round(o.w / 3.4));
  for (let k = 0; k + 1 < n; k++) {
    if (!inCell((P[k].x + P[k + 1].x) / 2, (P[k].z + P[k + 1].z) / 2)) continue;
    if (lights.length && lit(lights, (P[k].x + P[k + 1].x) / 2, (P[k].z + P[k + 1].z) / 2, 0.5, 7)) continue; // the crossing at a light
    const f = Math.min(free[k], free[k + 1]);
    if (rank >= 2 && f > hw * 0.4 + 2.2) {
      if (!o.one) strip(k, 0, 0.07, rank > 2 ? 0 : 1);
      if (o.one || lanes >= 4) for (let l = 1; l < lanes; l++) { const c = -hw + (o.w * l) / lanes; if (o.one || Math.abs(c) > 0.6) strip(k, c, 0.06, 1); }
      if (rank >= 4) for (const s of [-1, 1]) strip(k, s * (hw - 0.35), 0.06, 0);
    }
  }
  // a crossing for people a little before each junction, and bumps on small streets
  const cross = (q, half, kind) => {
    if (deck || !inCell(q.x, q.z) || lit(lights, q.x, q.z, 24, 14)) return;
    const st = 0.9, id = paint.n, m = Math.max(2, Math.round((o.w - 0.6) / st));
    for (const e of [-1, 1]) for (let c = 0; c <= m; c++) {
      const u = -hw + 0.3 + ((o.w - 0.6) * c) / m, x = q.x + q.nx * u + -q.nz * half * e, z = q.z + q.nz * u + q.nx * half * e;
      paint.a.position.v.push(x - X, geo.ground(x, z) + 0.035, z - Z);
      paint.a.r.v.push(u, e * half, kind, 0);
      paint.n++;
    }
    for (let c = 0; c < m; c++) {
      const a = id + c, b = id + m + 1 + c;
      paint.i.push(a, a + 1, b + 1, a, b + 1, b);
    }
  };
  const seen = (paint.zebras ??= []); // where two lanes meet, one crossing is enough
  const mid = (k, t) => ({ x: P[k].x + (P[k + 1].x - P[k].x) * t, z: P[k].z + (P[k + 1].z - P[k].z) * t, nx: P[k].nx, nz: P[k].nz });
  if (rank >= 2 && rank < 6) for (let k = 1; k + 2 < n; k++) {
    if (free[k] > 4.5 && free[k + 1] > 4.5 && (free[k - 1] < 3 || free[k + 2] < 3) && hash(o.id, k, 3) < 0.75) { const q = mid(k, 0.5); if (!seen.some(([x, z, a, b]) => Math.hypot(x - q.x, z - q.z) < 9 && Math.abs(a * q.nz - b * q.nx) > 0.05)) { cross(q, 1.5, 2); seen.push([q.x, q.z, q.nx, q.nz]); } k += 6; }
  }
  if (rank === 1) for (let k = 3; k + 4 < n; k++) if (Math.floor(P[k].s / 70) !== Math.floor(P[k + 1].s / 70) && free[k] > 9 && hash(o.id, k, 9) < 0.6) cross(mid(k, 0.5), 0.45, 3);
  void q0;
}
