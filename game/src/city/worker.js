// Builds the 3D shape of one square of the city, away from the page so that walking never stutters.
import { DataUtils, ShapeUtils, Vector2 } from 'three';
import { RISE, Geo, hash, inPoly } from './geo.js';
import { tidy as clear, siteAt } from './sites.js';
import { Space, rim } from './space.js';
import { openingAt, looks, shopLook, pick, seedOf } from './openings.js';
import { zoned, hipOf } from './zones.js';
import { roomsOf, floorAt, cutFloor, roomKey, out as roomOut } from './rooms.js';
import { KIND_SIGN } from './facade-kinds.js';
import { streetSurface, streetLines, KERB, CLASS } from './streets.js';
import { lightPaint, lit } from './lights.js';
import { CUT, STRIP, onStreet, WEST, EAST } from '../abdali/plan.js';
let geo, ready, busStops = [];
const FH = 3.4; // floor height
// solid parts of house fronts, see kit.js: x, y, z, turn, half width, half height, two numbers for the colour
let kerbs = []; // places along the kerb where posts, benches and planters may stand
let OLD = false; // the look before the Blender parts, only to compare
const KIT = ['wflat', 'wtall', 'warch', 'wdoor', 'shutter', 'grille', 'juliet', 'cornice', 'band', 'coping', 'nose', 'rainpipe', 'baluster', 'cooler', 'shopfront', 'sign', 'quoinl', 'quoinr', 'pila', 'fdoor'];

class Buf {
  constructor(names) {
    this.n = 0;
    this.i = [];
    this.a = Object.fromEntries(Object.entries(names).map(([k, s]) => [k, { s, v: [] }]));
  }
  // small numbers instead of big ones (mesh quantization): normals and colours in 1 byte, places of walls and roofs in 2 bytes
  out(T, { pos = false, half = '' } = {}) {
    const o = { index: this.n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), n: this.n };
    T.push(o.index.buffer);
    for (const k in this.a) {
      const { s, v } = this.a[k], N = v.length / s;
      if (k === 'normal' || k === 'color' || k === 'ao') { // 4 bytes for each point, the cards want it that way
        const q = k === 'normal' ? new Int8Array(N * 4) : new Uint8Array(N * 4), m = k === 'normal' ? 127 : 255;
        for (let i = 0; i < N; i++) for (let c = 0; c < s; c++) q[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, v[i * s + c])) * m);
        o[k] = q;
      } else if (k === 'position' && pos && N) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (let i = 0; i < v.length; i++) { const c = i % 3; if (v[i] < lo[c]) lo[c] = v[i]; if (v[i] > hi[c]) hi[c] = v[i]; }
        const w = lo.map((a, c) => Math.max(hi[c] - a, 0.01)), q = new Uint16Array(N * 4);
        for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) q[i * 4 + c] = Math.round(((v[i * 3 + c] - lo[c]) / w[c]) * 65535);
        o[k] = q; o.box = [...lo, ...w];
      } else if (half.includes(k)) { const q = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) q[i] = DataUtils.toHalfFloat(v[i]); o[k] = q; }
      else o[k] = new Float32Array(v);
      T.push(o[k].buffer);
    }
    return o;
  }
}

function build(data) {
  const { i, j, detail } = data;
  const S = geo.meta.cell,
    X = i * S,
    Z = j * S, // everything is stored relative to this corner
    inCell = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
    T = [];
  // ---------- ground ----------
  kerbs = [];
  const step = detail ? 5 : 25,
    N = S / step,
    gp = [],
    gk = [],
    gy = [],
    gi = [];
  const regs = regionsOf(X, Z, S),
    areas = regs.flatMap((r) => r.areas).filter((a) => boxHit(a.p, X, Z, S));
  if (!detail) for (let b = 0; b <= N; b++)
    for (let a = 0; a <= N; a++) {
      const x = X + a * step,
        z = Z + b * step,
        n = geo.roadsAt(x, z);
      let y = geo.ground(x, z, n),
        m = 99;
      for (const q of n) if (!q.r.bridge && q.r.drive) m = Math.min(m, q.e - q.r.pave);
      if (m < 0.4) y -= 0.28;
      if (!detail) y -= m < 14 ? 0.9 : 0.35;
      if (!detail) for (const q of n) if (q.r.up && q.r.drive && !q.r.bridge) y = Math.min(y, geo.level(q) - 0.7); // far away the ground is coarse: it must not cover a street that lies low
      gp.push(x - X, y, z - Z);
      const k = {};
      for (const p of areas) if (inPoly(p.p, x, z)) k[CLASS[p.c]] = 1;
      let yard = -4;
      for (const b of geo.buildingsAt(x, z)) yard = Math.max(yard, 12 - Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)));
      gk.push(k.park ? 4 : -4, Math.min(4, yard), k.pitch ? 4 : -4, k.cars ? 4 : -4);
      gy.push(14, k.wild ? 4 : -4, k.plaza ? 4 : -4, 0);
    }
  if (!detail) for (let b = 0; b < N; b++)
    for (let a = 0; a < N; a++) {
      const q = b * (N + 1) + a;
      gi.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
    }
  const land = new Buf({ position: 3, kind: 4, yd: 4, ao: 1 });
  land.a.yd.v = gy;
  land.a.position.v = gp;
  land.a.kind.v = gk;
  land.a.ao.v = gk.filter((_, q) => q % 4 === 0).fill(1);
  land.i = gi;

  // ---------- streets ----------
  const road = new Buf({ position: 3, r: 4 }), // r: metres from the edge, cobbles, 0 street 7 path 9 steps, width
    paint = new Buf({ position: 3, r: 4 }), // painted lines, see streets.js
    pave = new Buf({ position: 3, r: 4, ao: 1 }), // r: across, along, 0 top 1 kerb 2 skirt, painted
    inst = { minaret: [], mdome: [], bush: [], rock: [], lotcar: [], lamp: [], pole: [], tree: [], cypress: [], car: [], tank: [], dish: [], solar: [], palm: [], blue: [], noentry: [], yard: [], ...Object.fromEntries(KIT.map((k) => [k, []])) },
    wire = [], // overhead wires, as pairs of points
    rail_ = new Buf({ position: 3, uv: 2 }), // iron railings on top of walls
    wall = new Buf({ position: 3, normal: 3, fa: 4, fb: 4, fg: 4 }), // see facade.js
    extra = new Buf({ position: 3, normal: 3, color: 3 }),
    space = new Space(),
    fences = [], // pieces of garden wall
    ends = new Map(), // where garden walls end
    lines = []; // rows of poles, for the wires
  // a hanging wire
  const hang = (a, b, sag) => {
    let p = a;
    for (let k = 1; k <= 7; k++) {
      const t = k / 7, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      wire.push(p[0] - X, p[1], p[2] - Z, q[0] - X, q[1], q[2] - Z);
      p = q;
    }
  };
  if (detail) {
    // a terrace wall: rough stone face, and a flat cap a little above the upper ground
    const uphill = (v) => { const a = geo.tf(v.x + 1.5, v.z) - geo.tf(v.x - 1.5, v.z), b = geo.tf(v.x, v.z + 1.5) - geo.tf(v.x, v.z - 1.5), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    // the concrete walls between two streets are first collected: the line of their top is then drawn smooth, without teeth, and a short loose piece gets no wall on top
    const banks = [], knots = new Map(), knot = (v, top) => { const k = Math.round(v.x * 20) + ',' + Math.round(v.z * 20); let o = knots.get(k); if (!o) knots.set(k, (o = { t: 0, n: 0, to: [], len: 0 })); o.t += top; o.n++; return o; };
    const smoothTops = () => {
      for (const o of knots.values()) o.y = o.y0 = o.t / o.n;
      for (let i = 0; i < 8; i++) { for (const o of knots.values()) if (o.to.length) { let s = 0; for (const q of o.to) s += q.y; o.z = o.y * 0.4 + (s / o.to.length) * 0.6; } else o.z = o.y; for (const o of knots.values()) o.y = o.z; }
      for (const o of knots.values()) if (!o.seen) { const l = [o]; o.seen = 1; let n = 0; for (let i = 0; i < l.length; i++) for (const q of l[i].to) { n += l[i].step; if (!q.seen) { q.seen = 1; l.push(q); } } for (const q of l) q.len = n / 2; }
    };
    streetSurface({ geo, X, Z, S, areas, road, pave, land, ledge: (a, b, low, up, dir) => {
      if (Math.hypot(a.x - b.x, a.z - b.z) < 0.02 || Math.max(up(a) - low(a), up(b) - low(b)) < (dir ? 0.3 : 0.12)) return;
      const [ax, az] = dir ?? uphill(a), [bx, bz] = dir ?? uphill(b);
      if ((b.x - a.x) * az - (b.z - a.z) * ax > 0) return void put(b, bx, bz, a, ax, az); put(a, ax, az, b, bx, bz);
      function put(a, ax, az, b, bx, bz) {
        if (dir) { // between two streets: smooth concrete like the bridges, with a low wall on top
          const H = up(a), K = up(b), h = low(a) - 0.4, k = low(b) - 0.4, over = (v, y) => { for (const q of geo.roadsAt(v.x, v.z)) if (q.r.bridge && q.e < 0.6) y = Math.min(y, geo.level(q) - 0.9); return y; }, cap = (v, y, r) => Math.max(y - 0.02, over(v, y + 0.8 * Math.max(0, Math.min(1, r - 1)))), T = 0.3, C = [0.5, 0.475, 0.43], D = [0.38, 0.365, 0.335];
          const A = knot(a, cap(a, H, H - h)), B = knot(b, cap(b, K, K - k)); A.to.push(B); B.to.push(A); A.step = B.step = Math.hypot(a.x - b.x, a.z - b.z);
          banks.push(() => { const top = (o, y) => (o.len < 3 ? y - 0.02 : Math.max(y - 0.02, o.y)), ca = top(A, H), cb = top(B, K);
          const P = (v, d, y, n, c) => { extra.a.position.v.push(v.x + ax * d - X, y, v.z + az * d - Z); extra.a.normal.v.push(...n); extra.a.color.v.push(...c); return extra.n++; }, Q = (p, q, r, s) => extra.i.push(p, q, r, p, r, s, p, r, q, p, s, r), f = [-ax, 0, -az], g = [ax, 0, az], u = [0, 1, 0];
          Q(P(a, 0, h, f, C), P(a, 0, ca, f, C), P(b, 0, cb, f, C), P(b, 0, k, f, C)); Q(P(a, 0, ca, u, D), P(a, T, ca, u, D), P(b, T, cb, u, D), P(b, 0, cb, u, D)); Q(P(a, T, H - 0.3, g, C), P(a, T, ca, g, C), P(b, T, cb, g, C), P(b, T, K - 0.3, g, C)); });
          return;
        }
        const alongZ = Math.abs(ax + bx) > Math.abs(az + bz);
        const P = (v, nx, ny, nz, d, y, gx, gz, t) => { wall.a.position.v.push(v.x + gx * d - X, y, v.z + gz * d - Z); wall.a.normal.v.push(nx, ny, nz); wall.a.fa.v.push(alongZ ? v.z : v.x, t, 60, 1.72); wall.a.fb.v.push(0.31, 9, 0, 1); wall.a.fg.v.push(-99, -99, 0, 1); return wall.n++; };
        const Q = (...q) => wall.i.push(q[0], q[1], q[2], q[0], q[2], q[3]), H = up(a), K = up(b), h = low(a), k = low(b), ca = 0.16 * Math.min(1, a.w * 2), cb = 0.16 * Math.min(1, b.w * 2);
        Q(P(a, -ax, 0, -az, 0, h - 0.25, ax, az, -0.25), P(a, -ax, 0, -az, 0, H + ca, ax, az, H + ca - h), P(b, -bx, 0, -bz, 0, K + cb, bx, bz, K + cb - k), P(b, -bx, 0, -bz, 0, k - 0.25, bx, bz, -0.25));
        Q(P(a, 0, 1, 0, 0, H + ca, ax, az, 0.5), P(a, 0, 1, 0, 0.42, H - 0.04, ax, az, 0.84), P(b, 0, 1, 0, 0.42, K - 0.04, bx, bz, 0.84), P(b, 0, 1, 0, 0, K + cb, bx, bz, 0.5));
      }
    } });
    smoothTops(); for (const f of banks) f();
    cutFloor(wall, [...geo.roomsIn(X - 30, Z - 30, X + S + 30, Z + S + 30), ...STRIP.filter((s) => boxHit(s.poly.flat(), X, Z, S))], X, Z); // no terrace wall inside a walk-in shop (only terrace walls are in here so far)
    for (let p = Math.floor(X / 17) - 1; p <= Math.ceil((X + S) / 17); p++) for (let q = Math.floor(Z / 17) - 1; q <= Math.ceil((Z + S) / 17); q++) {
      const s = geo.stair(p, q);
      if (!s || !inCell(s.x, s.z)) continue;
      const h = s.up - s.lo + 0.18, n = Math.max(4, Math.ceil(h / 0.18)), d = s.run / n, yaw = Math.atan2(s.dx, s.dz);
      for (let k = 0; k < n; k++) boxAt(extra, s.x + s.dx * (k + 0.5) * d, s.lo - 0.4, s.z + s.dz * (k + 0.5) * d, 1.5, 0.4 + h * (1 - k / n) - 0.1, d, yaw, k % 2 ? [0.46, 0.42, 0.35] : [0.34, 0.31, 0.26], X, Z);
      space.take({ k: 'stairs', x: s.x + s.dx * (s.run / 2 + 0.4), z: s.z + s.dz * (s.run / 2 + 0.4), w: 0.75, d: s.run / 2 + 0.4, t: yaw, y0: s.lo - 0.3, y1: s.up + 2 });
    }
  }
  // bus stops and stations (buses.js draws them) have their place before anything else
  // traffic lights: the poles and their arms take their place first
  const lights = detail ? (geo.lights?.near(X + S / 2, Z + S / 2, S * 0.71 + 40) ?? []) : [];
  for (const { pole: p, s, c } of lights) if (p) { const y = geo.ground(p.x, p.z); space.add({ k: 'light', x: p.x, z: p.z, w: 0.3, d: 0.3, t: 0, y0: y, y1: y + 6.6 }); if (p.len) space.add({ k: 'lightarm', x: p.x + (c * p.side * p.len) / 2, z: p.z - (s * p.side * p.len) / 2, w: p.len / 2 + 0.3, d: 0.3, t: Math.atan2(s, c), y0: y + 5, y1: y + 6.7 }); }
  if (detail) for (const q of busStops) if (q.x > X - 20 && q.x < X + S + 20 && q.z > Z - 20 && q.z < Z + S + 20) space.add({ k: 'busstop', x: q.x, z: q.z, w: q.w + 0.35, d: q.d + 0.6, t: q.t, y0: q.lo - 1, y1: q.y + 3.2 });
  // gas stations (src/fuel draws them): nothing else in the yard, and no parked car in front of it
  if (detail) for (const q of geo.pads) if (q.x > X - 40 && q.x < X + S + 40 && q.z > Z - 40 && q.z < Z + S + 40) { const m = (2.6 - q.d - 0.3) / 2, y = geo.padY(q, 0); space.add({ k: 'fuel', x: q.x + m * q.s, z: q.z + m * q.c, w: q.w / 2 + 0.3, d: (q.d + 2.9) / 2, t: q.yaw, y0: y - 4, y1: y + 14 }); }
  // the doors of the walk-in shops stay free
  if (detail) for (const q of geo.roomsIn(X - 40, Z - 40, X + S + 40, Z + S + 40)) { const [x, z] = roomOut(q, q.door, 0.8); if (x > X - 20 && x < X + S + 20 && z > Z - 20 && z < Z + S + 20) { const y = floorAt(geo, q); space.add({ k: 'shopdoor', x, z, w: 1.1, d: 0.7, t: q.yaw, y0: y - 1, y1: y + 3.4 }); } }
  // a bridge takes its place too: no lamp, tree or balcony goes through it
  const seen = new Set(),
    roads = [];
  for (const r of regs)
    for (const o of r.roads)
      if (!seen.has(o.key) && boxHit(o.p, X - 12, Z - 12, S + 24)) {
        seen.add(o.key);
        roads.push(o);
      }
  if (detail) for (const o of roads) if (o.bridge) for (let i = 0, s = 0; i + 3 < o.p.length; i += 2) {
    const dx = o.p[i + 2] - o.p[i], dz = o.p[i + 3] - o.p[i + 1], L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 10), t = Math.atan2(dx, dz);
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, x = o.p[i] + dx * f, z = o.p[i + 1] + dz * f, y = geo.deck(o, s + L * f); if (o.drive || y - geo.floor(x, z) > 0.5) space.add({ k: 'bridge', x, z, w: geo.half(o, s + L * f) + 0.35, d: L / n / 2, t, y0: y - 1.6, y1: y + 4.8 }); }
    s += L;
  }
  if (detail) for (const o of roads) if (o.c === 'steps') for (let i = 0, s = 0; i + 3 < o.p.length; i += 2) { // and so do the stairways
    const dx = o.p[i + 2] - o.p[i], dz = o.p[i + 3] - o.p[i + 1], L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 3);
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, y = geo.slope(o, s + L * f); space.add({ k: 'stairs', x: o.p[i] + dx * f, z: o.p[i + 1] + dz * f, w: o.w / 2, d: L / n / 2, t: Math.atan2(dx, dz), y0: y - 1, y1: y + 2.4 }); }
    s += L;
  }
  const vtx = (b, x, y, z, ...r) => {
    b.a.position.v.push(x - X, y, z - Z);
    b.a.r.v.push(...r);
    return b.n++;
  };
  // A stairway: real stone steps of 16 cm between two low side walls, with an iron rail on one side
  const stairway = (o, P, L) => {
    const at = (s) => { let k = 0; while (k < P.length - 2 && P[k + 1].s < s) k++; const A = P[k], B = P[k + 1], t = Math.max(0, Math.min(1, (s - A.s) / (B.s - A.s || 1))); return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, nx: A.nx + (B.nx - A.nx) * t, nz: A.nz + (B.nz - A.nz) * t }; };
    const hw = o.w / 2 - 0.22, put = (q, c, y, n, col) => { extra.a.position.v.push(q.x + q.nx * c - X, y, q.z + q.nz * c - Z); extra.a.normal.v.push(...n); extra.a.color.v.push(...col); return extra.n++; };
    const face = (a, b, c, d) => extra.i.push(a, b, c, a, c, d, a, c, b, a, d, c);
    const lev = (s) => Math.floor(geo.slope(o, s) / RISE), D = 0.08, free = (s) => { const q = at(s); return inCell(q.x, q.z) && geo.street(q.x, q.z).p > 0 && !geo.inside(q.x, q.z); };
    let s0 = 0, l0 = lev(0);
    for (let s = D; s <= L + D; s += D) {
      const end = s > L, l = end ? l0 : lev(s); if (!end && l === l0 && s - s0 < 2.4) continue;
      const e = Math.min(s, L);
      if (e - s0 > 0.01 && free((s0 + e) / 2)) {
        const A = at(s0), B = at(e), y = l0 * RISE + RISE / 2, v = hash(Math.round(A.x * 10), Math.round(A.z * 10), 7) * 0.07, col = [0.44 + v, 0.4 + v, 0.33 + v], len = Math.hypot(B.x - A.x, B.z - A.z) || 1, dx = (B.x - A.x) / len, dz = (B.z - A.z) / len;
        face(put(A, -hw, y, [0, 1, 0], col), put(A, hw, y, [0, 1, 0], col), put(B, hw, y, [0, 1, 0], col), put(B, -hw, y, [0, 1, 0], col));
        if (l !== l0) { const up = l > l0, y1 = l * RISE + RISE / 2, n = up ? [-dx, 0, -dz] : [dx, 0, dz], c = [0.24 + v, 0.215 + v, 0.175 + v]; face(put(B, -hw, Math.min(y, y1), n, c), put(B, hw, Math.min(y, y1), n, c), put(B, hw, Math.max(y, y1), n, c), put(B, -hw, Math.max(y, y1), n, c)); }
      }
      s0 = e; l0 = l;
    }
    const steepAt = (a, b) => Math.abs(geo.slope(o, a) - geo.slope(o, b)) / Math.max(0.1, Math.abs(b - a));
    for (let k = 0; k + 1 < P.length; k++) {
      const A = P[k], B = P[k + 1], m = (A.s + B.s) / 2; if (!free(m) || !free(A.s + 0.2) || !free(B.s - 0.2)) continue;
      const ya = geo.slope(o, A.s), yb = geo.slope(o, B.s), W = o.w / 2 - 0.02;
      for (const s of [-1, 1]) {
        const e = [A.x + A.nx * W * s, A.z + A.nz * W * s, B.x + B.nx * W * s, B.z + B.nz * W * s], i = [A.x + A.nx * (W - 0.24) * s, A.z + A.nz * (W - 0.24) * s, B.x + B.nx * (W - 0.24) * s, B.z + B.nz * (W - 0.24) * s], c = [0.4, 0.365, 0.3], top = 0.26;
        const nn = [A.nx * s, 0, A.nz * s], V = (x, z, y, n) => { extra.a.position.v.push(x - X, y, z - Z); extra.a.normal.v.push(...n); extra.a.color.v.push(...c); return extra.n++; };
        face(V(e[0], e[1], ya + top, [0, 1, 0]), V(i[0], i[1], ya + top, [0, 1, 0]), V(i[2], i[3], yb + top, [0, 1, 0]), V(e[2], e[3], yb + top, [0, 1, 0]));
        face(V(e[0], e[1], ya - 0.7, nn), V(e[0], e[1], ya + top, nn), V(e[2], e[3], yb + top, nn), V(e[2], e[3], yb - 0.7, nn));
        const ni = nn.map((v) => -v); face(V(i[0], i[1], ya - 0.3, ni), V(i[0], i[1], ya + top, ni), V(i[2], i[3], yb + top, ni), V(i[2], i[3], yb - 0.3, ni));
        if (s > 0 && steepAt(A.s, B.s) > 0.1) { const r = [(e[0] + i[0]) / 2, (e[1] + i[1]) / 2, (e[2] + i[2]) / 2, (e[3] + i[3]) / 2], I = [0.1, 0.11, 0.12]; for (const h of [0.6, 1.1]) slab(extra, ...r, ya + h, yb + h, 0.05, 0.05, I, X, Z); boxAt(extra, r[0], ya + top - 0.02, r[1], 0.05, 0.9, 0.05, 0, I, X, Z); }
      }
    }
  };
  const RK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, living_street: 1, unclassified: 1 };
  for (const o of roads) {
    if (!detail && (RK[o.c] ?? 0) < 2) continue;
    const P = resample(o.p, detail ? 3 : 14),
      n = P.length,
      hw = o.w / 2,
      kind = o.c === 'steps' ? 9 : o.drive ? (geo.meta.names[o.n]?.[1] === 'Rainbow Street' ? 8 : (RK[o.c] ?? 0)) : 7,
      lift = kind === 7 || kind === 9 ? 0.05 : 0.02 + (RK[o.c] ?? 0) * 0.008;
    for (const q of P) q.hw = geo.half(o, q.s);
    // a bridge climbs over what is below it
    const L = P[n - 1].s,
      deck = (s) => geo.deck(o, s, L);
    const other = (x, z) => {
      // metres to the edge of any other street here
      let m = 99;
      for (const q of geo.roadsAt(x, z)) if (q.r !== o && q.r.drive && !q.r.bridge) m = Math.min(m, q.e);
      return m;
    };
    const cob = kind === 8 ? 1 : 0,
      onLand = (q) => geo.street(q.x, q.z).p > -0.1; // paths stop at the pavement
    // where the solid ends of a bridge stop: beside the first street below it, or where it is high enough
    let foot0 = -1, foot1 = 1e9;
    if (o.bridge && o.drive && detail) {
      const lowAt = (k) => { const q = P[k], y = deck(q.s); if (y - geo.floor(q.x, q.z) < 3.2) return 0; return geo.roadsAt(q.x, q.z).some((r) => r.r !== o && r.r.drive && !r.r.bridge && r.e < Math.max(0.6, r.r.pave * 0.5) + 1.2 && y - geo.level(r) > 3.2) ? 2 : 1; };
      const joins = (k) => geo.roadsAt(P[k].x, P[k].z).some((r) => r.r !== o && r.r.bridge && r.r.drive && r.e < -r.r.w / 2 + 0.3); // goes on as another bridge
      const run = (a, d) => { for (let i = 0; i < n; i++) { const k = a + i * d, w = lowAt(k); if (w === 2) return i ? k - d : k; if (w && i * 3 > 13) return k; } return a + d * n; };
      if (!joins(0)) { foot0 = run(0, 1); if (lowAt(0)) foot0 = 0; }
      if (!joins(n - 1)) { foot1 = run(n - 1, -1); if (lowAt(n - 1)) foot1 = n - 1; }
      if (foot0 >= n) foot0 = n; if (foot1 < 0) foot1 = -1;
    }
    let prev = null;
    // close up, the streets themselves come from streets.js; here only bridges and paths
    if (detail && kind === 9 && !o.bridge) stairway(o, P, L);
    else if (!detail || o.bridge || !o.drive) for (let k = 0; k < n; k++) {
      const q = P[k];
      if (detail && !o.bridge && !onLand(q)) {
        prev = null;
        continue;
      }
      if (!inCell(q.x, q.z) && !(k + 1 < n && inCell((q.x + P[k + 1].x) / 2, (q.z + P[k + 1].z) / 2)) && !(k && inCell((q.x + P[k - 1].x) / 2, (q.z + P[k - 1].z) / 2))) {
        prev = null;
        continue;
      }
      const row = [],
        cols = detail || o.bridge ? [-1, -0.33, 0.33, 1] : [-1, 1],
        beside = detail && !o.bridge ? 0.1 : 0;
      for (const c of cols) {
        const x = q.x + q.nx * q.hw * c,
          z = q.z + q.nz * q.hw * c,
          y = o.bridge ? deck(q.s) : geo.ground(x, z) + lift + beside + (detail ? 0 : 0.25);
        row.push(o.drive ? vtx(road, x, y, z, detail ? Math.abs(c) * q.hw - q.hw : -2, cob, 0, o.w) : vtx(road, x, y, z, c * hw, q.s, kind, o.w));
      }
      if (prev && inCell((q.x + P[k - 1].x) / 2, (q.z + P[k - 1].z) / 2)) for (let c = 0; c + 1 < row.length; c++) quad(road, prev[c], prev[c + 1], row[c + 1], row[c]);
      if (o.bridge && detail && prev && k) {
        const A = P[k - 1],
          ya = deck(A.s),
          yb = deck(q.s), mx = (A.x + q.x) / 2, mz = (A.z + q.z) / 2, ym = (ya + yb) / 2, up = ym - geo.floor(mx, mz), T_ = o.drive ? 0.85 : 0.4, LIGHT = [0.5, 0.475, 0.43], DARK = [0.34, 0.33, 0.31], solid = k <= foot0 || k > foot1;
        for (const s of [-1, 1]) {
          const e = [A.x + A.nx * A.hw * s, A.z + A.nz * A.hw * s, q.x + q.nx * q.hw * s, q.z + q.nz * q.hw * s], ex = (e[0] + e[2]) / 2 + q.nx * s * 0.5, ez = (e[1] + e[3]) / 2 + q.nz * s * 0.5;
          // no rail where another street joins at the same height
          const open_ = geo.roadsAt(ex, ez).some((r) => r.r !== o && r.r.drive && r.e < 0.6 && Math.abs(geo.level(r) - ym) < 0.9);
          slab(extra, e[0], e[1], e[2], e[3], ya - T_, yb - T_, T_ + (open_ ? -0.02 : o.drive ? 0.85 : 0.12), 0.28, LIGHT, X, Z);
          if (!open_ && o.drive) slab(extra, e[0], e[1], e[2], e[3], ya + 0.85, yb + 0.85, 0.09, 0.36, DARK, X, Z);
          if (!open_ && !o.drive) for (const h of [0.55, 1.05]) slab(extra, e[0], e[1], e[2], e[3], ya + h, yb + h, 0.06, 0.06, [0.2, 0.3, 0.42], X, Z);
          // the low end of a bridge stands on a solid wall
          if (o.drive && (solid || up < 1.5)) { const g0 = geo.floor(e[0], e[1]) - 0.6, g1 = geo.floor(e[2], e[3]) - 0.6; if (ya - T_ > g0 && !open_) slab2(extra, e, g0, g1, ya - T_ + 0.05, yb - T_ + 0.05, 0.2, LIGHT, X, Z); }
        }
        // and that wall closes it in front, beside the street below
        for (const v of o.drive ? [k === foot0 || (k === n - 1 && foot1 === n - 1) ? q : 0, k === foot1 + 1 || (k === 1 && foot0 === 0) ? A : 0] : []) if (v) { const y = (v === q ? yb : ya) - T_ + 0.05, e = [v.x - v.nx * v.hw, v.z - v.nz * v.hw, v.x + v.nx * v.hw, v.z + v.nz * v.hw]; slab2(extra, e, Math.min(geo.floor(v.x, v.z), geo.floor(e[0], e[1])) - 1, Math.min(geo.floor(v.x, v.z), geo.floor(e[2], e[3])) - 1, y, y, 0.3, LIGHT, X, Z); }
        // its underside
        { const id = extra.n; for (const [v, s, y] of [[A, -1, ya], [A, 1, ya], [q, 1, yb], [q, -1, yb]]) { extra.a.position.v.push(v.x + v.nx * v.hw * s - X, y - T_ + 0.04, v.z + v.nz * v.hw * s - Z); extra.a.normal.v.push(0, -1, 0); extra.a.color.v.push(...DARK); extra.n++; } extra.i.push(id, id + 1, id + 2, id, id + 2, id + 3, id, id + 2, id + 1, id, id + 3, id + 2); }
        // pillars, never in a street below
        const every_ = Math.floor(A.s / 21) !== Math.floor(q.s / 21);
        if (every_ && up > 3) for (const c of hw > 4 ? [-0.55, 0.55] : [0]) { const x = q.x + q.nx * q.hw * c, z = q.z + q.nz * q.hw * c; if (geo.street(x, z).d > 1.1 && !geo.roadsAt(x, z).some((r) => r.r !== o && r.r.bridge && r.e < 0.8 && geo.level(r) < yb - 1.5) && !geo.inside(x, z)) { const g = geo.floor(x, z); boxAt(extra, x, g - 0.8, z, 0.95, yb - T_ - g + 0.8, 0.95, Math.atan2(q.nx, q.nz), LIGHT, X, Z); } }
      }
      prev = row;
    }
    if (detail && o.drive) streetLines({ geo, X, Z, inCell, P, o, rank: cob ? 0 : (RK[o.c] ?? 0), paint, lights, deck: o.bridge ? deck : null });
    if (!detail || !o.pave || o.bridge) continue;

    // ---------- pavements, and what stands on them ----------
    const pw = o.pave,
      busy = (RK[o.c] ?? 0) >= 3 ? 1 : 0,
      // is this spot really on the pavement? (corners and other streets change it)
      onPave = (x, z) => { const q = geo.street(x, z); return q.d > 0.25 && q.p < 0.1; };
    for (const s of [-1, 1]) {
      let gap = 0,
        poleAt = null;
      const free = (q) => other(q.x + q.nx * (hw + 0.15) * s, q.z + q.nz * (hw + 0.15) * s);
      for (let k = 0; k + 1 < n; k++) {
        const A = P[k],
          B = P[k + 1];
        const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, mine = inCell(mx, mz);
        if (mx < X - 50 || mx > X + S + 50 || mz < Z - 50 || mz > Z + S + 50) { poleAt = null; continue; }
        if (!mine && !(s < 0 && every0(A, B, 32))) continue;
        const fa = free(A),
          fb = free(B);
        if (fa < 0 && fb < 0) continue;
        const R = (z) => hash(o.id, k * 2 + (s > 0), z),
          px = (d) => A.x + A.nx * d * s,
          pz = (d) => A.z + A.nz * d * s,
          yaw = Math.atan2(B.x - A.x, B.z - A.z),
          clear = Math.min(fa, fb);
        const every = (m) => Math.floor(A.s / m) !== Math.floor(B.s / m);
        if (mine && clear > 1 && onPave(px(hw + 0.45), pz(hw + 0.45)) && every(28) && (s > 0) === (Math.floor(B.s / 28) % 2 === 0))
          inst.lamp.push(px(hw + 0.45) - X, geo.ground(px(hw + 0.4), pz(hw + 0.4)) + 0.15, pz(hw + 0.45) - Z, yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2) * 1, 1);
        if (mine && !OLD && pw >= 2 && clear > 1.2 && k > 4 && k < n - 6) kerbs.push([px(hw + 0.5), pz(hw + 0.5), Math.atan2(-A.nx * s, -A.nz * s), hash(o.id, Math.floor(B.s / 17) * 2 + (s > 0), 191), Math.floor((B.s % 17) / 3)]);
        const X1 = px(hw + pw - 0.2),
          Z1 = pz(hw + pw - 0.2);
        if (clear > 1.2 && s < 0 && /residential|tertiary|living|unclassified/.test(o.c) && every(32)) (poleAt ??= (lines.push([]), lines.at(-1))).push([X1, Z1, yaw, A.nx, A.nz, R(20), R(21)]);
        if (!mine) continue;
        // signs near the corners
        if (k === 2 && n > 8 && s > 0 && RK[o.c] >= 1 && R(30) < 0.6 && onPave(px(hw + 0.35), pz(hw + 0.35)))
          (o.one && R(31) < 0.45 ? inst.noentry : inst.blue).push(px(hw + 0.35) - X, geo.ground(px(hw + 0.35), pz(hw + 0.35)) + 0.14, pz(hw + 0.35) - Z, yaw, 1);
        // tall palms along the big streets
        if (RK[o.c] >= 3 && hash(o.n, 5) < 0.45 && clear > 1.5 && every(14) && onPave(px(hw + pw * 0.5), pz(hw + pw * 0.5))) {
          inst.palm.push(px(hw + pw * 0.5) - X, geo.ground(px(hw + 1), pz(hw + 1)) + 0.1, pz(hw + pw * 0.5) - Z, R(2) * 6.28, 0.85 + R(3) * 0.45);
          continue;
        }
        if (clear > 1.5 && onPave(px(hw + pw * 0.55), pz(hw + pw * 0.55)) && every(9) && R(1) < (busy ? 0.42 : 0.16)) (R(5) < 0.12 ? inst.cypress : inst.tree).push(px(hw + pw * 0.55) - X, geo.ground(px(hw + 1), pz(hw + 1)) + 0.1, pz(hw + pw * 0.55) - Z, R(2) * 6.28, 0.55 + R(3) * 0.4);
        if (clear > 5 && o.w > 5.9 && (s > 0 || o.w > 7.5) && every(5.7) && (RK[o.c] ?? 0) < 4 && RK[o.c] && R(6) < (s > 0 ? 0.62 : o.c === 'residential' ? 0.14 : 0.45)) {
          const x = px(hw - 1.02),
            z = pz(hw - 1.02);
          if (geo.street(x, z).d < -0.9)
            inst.car.push(x - X, geo.ground(x, z) + 0.04, z - Z, yaw + (s > 0 || o.one ? 0 : Math.PI) + (R(7) - 0.5) * 0.06, Math.floor(R(8) * 1000), Math.atan2(geo.ground(B.x, B.z) - geo.ground(A.x, A.z), B.s - A.s));
        }
        // garden wall where a house stands back from the street
        gap = Math.max(0, gap - 1);
        if (!busy && clear > 1.2) {
          const bx = (d) => (A.x + B.x) / 2 + A.nx * d * s,
            bz = (d) => (A.z + B.z) / 2 + A.nz * d * s;
          if (!geo.inside(bx(hw + pw + 0.3), bz(hw + pw + 0.3)) ) {
            // tall wall in front of a house, low wall along an empty lot
            const house = [3, 6, 9, 13].some((d) => geo.inside(bx(hw + pw + d), bz(hw + pw + d)));
            if (hash(o.id, k, 40 + s) < 0.13) gap = 2;
            if ([1, 3, 6, 9].some((d) => geo.inside(bx(hw + pw + d), bz(hw + pw + d))?.shop)) gap = 1; // shops stay open to the street
            if (!gap) {
              const d = hw + pw + 0.12,
                hgt = (house ? 1.1 : 0.45) + hash(o.id, Math.floor(A.s / 22), s) * (house ? 1.1 : 0.35),
                e = [A.x + A.nx * d * s, A.z + A.nz * d * s, B.x + B.nx * d * s, B.z + B.nz * d * s];
              if (!geo.ledge(e[0], e[1], 1.6) && !geo.ledge(e[2], e[3], 1.6) && !geo.pad(e[0], e[1], 0.5) && !geo.pad(e[2], e[3], 0.5) && !(Math.hypot(e[0] - 40.6, e[1] + 639.7) < 34) && (house || hash(o.id, Math.floor(A.s / 22), 51 + s) < 0.75) && geo.street(e[0], e[1]).p > 0.03 && geo.street(e[2], e[3]).p > 0.03 && [0, 0.33, 0.67, 1].every((t) => geo.wallDist(e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t, 0.5) > 0.4)) {
                const iron = house && hash(o.id, Math.floor(A.s / 22), 77) < 0.42, tallw = iron ? Math.min(hgt, 1.25) : hgt;
                fences.push({ e, len: Math.hypot(e[2] - e[0], e[3] - e[1]), draw() {
                for (const [x, z] of [[e[0], e[1]], [e[2], e[3]]]) { const key = Math.round(x * 20) + ',' + Math.round(z * 20), o2 = ends.get(key); if (o2) { o2.n++; o2.lo = Math.min(o2.lo, tallw); o2.h = Math.max(o2.h, tallw); } else ends.set(key, { x, z, n: 1, lo: tallw, h: tallw, nx: A.nx * s, nz: A.nz * s, seed: hash(o.id, Math.floor(A.s / 22), 7) }); }
                gardenWall(wall, e, s, tallw, hash(o.id, Math.floor(A.s / 22), 7), X, Z);
                if (iron) {
                  const l = Math.hypot(e[2] - e[0], e[3] - e[1]), ya = geo.ground(e[0], e[1]) + tallw, yb = geo.ground(e[2], e[3]) + tallw, mx = A.nx * s * 0.12, mz = A.nz * s * 0.12, q = rail_.n;
                  for (const [x, y, z, u, v] of [[e[0], ya, e[1], A.s, 0], [e[2], yb, e[3], A.s + l, 0], [e[2], yb + 1, e[3], A.s + l, 1], [e[0], ya + 1, e[1], A.s, 1]]) {
                    rail_.a.position.v.push(x + mx - X, y, z + mz - Z);
                    rail_.a.uv.v.push(u, v);
                    rail_.n++;
                  }
                  rail_.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
                }
                } });
                if (R(11) < (house ? 0.3 : 0.12)) (R(12) < 0.25 ? inst.cypress : inst.tree).push(bx(hw + pw + 1.8) - X, geo.ground(bx(hw + pw + 1.8), bz(hw + pw + 1.8)) - 0.1, bz(hw + pw + 1.8) - Z, R(13) * 6.28, 0.5 + R(14) * 0.6);
              }
            }
          }
        }
      }
    }
  }
  { // a wall needs some length: short leftovers are not built
    const at = new Map(), key = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20), top = (f) => { while (f.up) f = f.up; return f; };
    for (const f of fences) for (const k of [key(f.e[0], f.e[1]), key(f.e[2], f.e[3])]) { const o = at.get(k); if (o) { const p = top(o), q = top(f); if (p !== q) { q.up = p; p.len += q.len; } } else at.set(k, f); }
    for (const f of fences) if (top(f).len > 9 || [[f.e[0], f.e[1]], [f.e[2], f.e[3]]].some(([x, z]) => !(x > X + 6 && x < X + S - 6 && z > Z + 6 && z < Z + S - 6))) f.draw();
  }
  // every garden wall ends in a square stone post, and so does every change in its height
  for (const e of ends.values()) if (e.n === 1 || e.h - e.lo > 0.04) {
    const x = e.x + e.nx * 0.125, z = e.z + e.nz * 0.125, y = geo.ground(x, z), a = 0.21, top = y + e.h + 0.14, c = [[a, a], [a, -a], [-a, -a], [-a, a]].map(([u, v]) => [x + e.nx * u - e.nz * v, z + e.nz * u + e.nx * v]);
    const P = (q, y1, n, u, t) => { wall.a.position.v.push(q[0] - X, y1, q[1] - Z); wall.a.normal.v.push(...n); wall.a.fa.v.push(u, t, 0.42, e.h + 0.14); wall.a.fb.v.push(e.seed, 9, 0, 1); wall.a.fg.v.push(-99, -99, 0, 1); return wall.n++; };
    const quad = (i0, i1, i2, i3) => { const v = wall.a.position.v, g = (i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], [p, q, r] = [g(i0), g(i1), g(i2)], n = wall.a.normal.v.slice(i0 * 3, i0 * 3 + 3), U = q.map((w, k) => w - p[k]), V = r.map((w, k) => w - p[k]), d = (U[1] * V[2] - U[2] * V[1]) * n[0] + (U[2] * V[0] - U[0] * V[2]) * n[1] + (U[0] * V[1] - U[1] * V[0]) * n[2]; d > 0 ? wall.i.push(i0, i1, i2, i0, i2, i3) : wall.i.push(i0, i2, i1, i0, i3, i2); };
    for (let k = 0; k < 4; k++) { const q = c[k], w = c[(k + 1) % 4], m = [(q[0] + w[0]) / 2 - x, (q[1] + w[1]) / 2 - z], n = [m[0] / a, 0, m[1] / a]; quad(P(q, y - 0.6, n, 0, -0.6), P(q, top, n, 0, e.h + 0.14), P(w, top, n, 0.42, e.h + 0.14), P(w, y - 0.6, n, 0.42, -0.6)); }
    quad(...c.map((q) => P(q, top, [0, 1, 0], 0, e.h + 0.14)));
  }
  // ---------- houses ----------
  const roof = new Buf({ position: 3, r: 4 });
  for (const r of regs) for (const b of r.buildings) if (inCell(b.cx, b.cz)) house(b);
  // may this part of house b hang here? not in another house, not over the street, not in another balcony
  function fits(k, x, z, w, d, t, y0, y1, b) {
    const o = { k, x, z, w, d, t, y0, y1, b };
    for (const [a, c] of rim(o)) { if (geo.inside(a, c, b)) return false; if (k !== 'cooler' && geo.street(a, c).d < 0.25) return false; }
    const c = Math.cos(t), s = Math.sin(t);
    if (geo.inside(x + s * 0.3, z + c * 0.3) || geo.inside(x + s * d + c * w * 0.9, z + c * d - s * w * 0.9) || geo.inside(x + s * d - c * w * 0.9, z + c * d + s * w * 0.9)) return false; // an inner corner of its own house
    return space.take(o, (q) => k === 'balcony' && q.k === 'band' && q.b === b);
  }
  // the ground along a wall, in pieces of up to 3 windows, so that the wall knows where it goes into the hill
  function along(x0, z0, tx, tz, len, y0) {
    const n = Math.max(1, Math.floor(len / 3.3 + 0.5)), w = len / n, o = [], at = (u) => (detail ? geo.ground(x0 + tx * u, z0 + tz * u) : geo.hill(x0 + tx * u, z0 + tz * u)) - y0;
    for (let k = 0, ga = at(0); k < n; ) { const m = detail ? Math.min(n - k, 3) : n, ua = k * w, ub = (k + m) * w, gb = at(ub); let up = 0; for (let s = 1; s < (detail ? 12 : 2); s++) { const f = s / (detail ? 12 : 2); up = Math.max(up, at(ua + (ub - ua) * f) - ga - (gb - ga) * f); } o.push([ua, ub, ga + up, gb + up]); ga = gb; k += m; }
    return o;
  }
  function house(b0) {
    const p = b0.p,
      n = p.length,
      H = (s) => hash(b0.id, s),
      zone = OLD ? { zone: '', seed: seedOf(H(1)), style: b0.style } : zoned(b0, H, Math.abs(ShapeUtils.area(ring(p)))),
      seed = zone.seed, look = looks(seed), b = zone.style === b0.style ? b0 : Object.assign(Object.create(b0), { style: zone.style });
    const { y: yy0, lo, top: topY } = geo.floorOf(b), y0 = yy0, top = topY, bot = lo - 0.6, q0 = (b.door + 2) % n, ax = p[q0] - p[b.door], az = p[q0 + 1] - p[b.door + 1],
      open = b.style === 7,
      rooms = detail ? roomsOf(b) : [];
    const area = Math.abs(ShapeUtils.area(ring(p))),
      parapet = open ? 0 : area > 50 ? 0.85 : 0.3;
    if (!open)
      for (let a = 0; a < n; a += 2) {
        const q = (a + 2) % n,
          x0 = p[a],
          z0 = p[a + 1],
          x1 = p[q],
          z1 = p[q + 1],
          len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.2) continue;
        const tx = (x1 - x0) / len,
          tz = (z1 - z0) / len,
          nx = tz,
          nz = -tx,
          mx = (x0 + x1) / 2,
          mz = (z0 + z1) / 2;
        const shared = detail && geo.inside(mx + nx * 0.9, mz + nz * 0.9, b),
          near = detail ? geo.roadsAt(mx + nx * 2, mz + nz * 2) : [];
        let e = 50;
        for (const k of near) if (k.r.drive) e = Math.min(e, k.e);
        const front = e < 9,
          mine = rooms.filter((r) => r.a === a),
          shop = mine.length || (b.shop && front && len > 2.6) ? 1 : 0,
          st = shared || len < 1.7 ? 8 : b.style;
        // solid mouldings along the wall, turned round the corners of the house
        const plain = st < 2 && detail && e > 16 && H(16) < (zone.zone === 'plain' ? 0.8 : zone.zone === 'villa' ? 0.15 : 0.5), tw = Math.atan2(nx, nz);
        const part = (k, u, y, hx, hy, c = seed, d = 0, off = 0) => inst[k].push(x0 + tx * u + nx * off - X, y, z0 + tz * u + nz * off - Z, tw, hx, hy, c, d);
        const corner = (end, out) => { // how much longer a moulding gets, to meet the one round the corner
          const c = end ? q : a, d = end ? (q + 2) % n : (a - 2 + n) % n, vx = p[d] - p[c], vz = p[d + 1] - p[c + 1], l = Math.hypot(vx, vz) || 1, back = -(vx * nx + vz * nz) / l, side = ((vx * tx + vz * tz) / l) * (end ? 1 : -1);
          if (back < 0.15) return 0;
          const m = out * Math.min(1.2, Math.max(0, (1 - side) / back)), s = end ? 1 : -1;
          return [[out, out], [out, 0.04], [out + 0.08, out / 2]].some(([g, h]) => geo.inside(p[c] + tx * s * g + nx * h, p[c + 1] + tz * s * g + nz * h)) ? 0 : m;
        };
        // the pieces of this wall with nothing of another house, or of its own, in front
        const bare = (u, d) => !geo.inside(x0 + tx * u + nx * d, z0 + tz * u + nz * d), runs = [], free = detail && !shared && len > 0.4;
        if (free) { const m = Math.max(2, Math.ceil(len / 0.4)); let r = null; for (let k = 0; k <= m; k++) { const u = Math.max(0.02, Math.min(len - 0.02, (len * k) / m)); if (bare(u, 0.27) && bare(u, 0.08)) r ? (r[1] = u) : runs.push((r = [u, u])); else r = null; } }
        const openTo = (u, w, d = 0.2) => free && u - w > -0.25 && u + w < len + 0.25 && [-1, -0.5, 0, 0.5, 1].every((k) => bare(u + k * w, d)) && [-1, 1].every((k) => bare(u + k * w, 0.04));
        const cap = (r, s, off = 0) => {
          const u = (r + s) / 2;
          const box = { k: 'coping', x: x0 + tx * u + nx * (off - 0.0975),
            z: z0 + tz * u + nz * (off - 0.0975), w: (s - r) / 2,
            d: 0.1625, t: tw, y0: top - 0.09, y1: top + 0.03 };
          if (space.take(box, (q) => q.k === 'coping')) part('coping', u, top, box.w, 1, seed, 0, off);
        };
        const mould = (k, y, out) => {
          for (const [r, s] of runs) {
            if (s - r < 0.3) continue;
            const g = r < 0.03 ? corner(0, out) + r : 0;
            const h = s > len - 0.03 ? corner(1, out) + len - s : 0;
            const u = (r - g + s + h) / 2;
            const w = (s - r + g + h) / 2;
            if (k === 'coping') {
              cap(r - g, s + h);
              continue;
            }
            const depth = k === 'cornice' ? 0.24 : 0.07;
            const box = { k, x: x0 + tx * u + nx * depth / 2, z: z0 + tz * u + nz * depth / 2,
              w, d: depth / 2, t: tw, b, y0: y, y1: y + (k === 'cornice' ? 0.36 : 0.18) };
            if (space.take(box, (q) => q.k === k)) part(k, u, y, w, 1);
          }
        };
        if (detail && area > 30 && b.style < 4) {
          // Keep caps clear of taller neighbouring buildings, including at the ends of each run.
          const higher = (u, d) => {
            const o = geo.inside(x0 + tx * u + nx * d, z0 + tz * u + nz * d, b);
            return o && o.id !== undefined && geo.floorOf(o).top > top - 0.1;
          };
          const m = Math.max(2, Math.ceil(len / 0.25));
          const depths = free ? [0.07, -0.12, -0.27] : [-0.02, -0.2, -0.36];
          let run = null;
          let clear = true;
          const caps = [];
          for (let k = 0; k <= m; k++) {
            const u = Math.max(0.02, Math.min(len - 0.02, len * k / m));
            if (depths.some((d) => higher(u, d))) {
              run = null;
              clear = false;
            } else if (run) run[1] = u;
            else caps.push((run = [u, u]));
          }
          if (free && clear) mould('coping', top, 0.05);
          else for (const [r, s] of caps) if (s - r > 0.3) cap(r, s, free ? 0 : -0.09);
          if (free && !plain && b.style < 3 && b.floors > 1 && look.corn > 0.3 && len > 1) mould('cornice', top - 0.9, 0.24);
          if (free && !plain && b.style < 3 && b.floors > 1 && look.band > 0.45 && len > 1) for (let f = 1; f < b.floors; f++) if (y0 + f * FH > hiOf(b) + 1 && !(shop && f < 2)) mould('band', y0 + f * FH - 0.12, 0.06);
        }
        // cut stones up the corners, and flat columns between the windows (shapes from Blender, see parts.js)
        if (free && !plain && st === b.style && b.style < 3 && b.floors > 1 && len > 2.4 && look.r5 <= 0.72) {
          const under = look.corn > 0.3 ? top - 0.9 : top - 0.12, over = Math.max(y0 + FH, ...mine.map((r) => floorAt(geo, r) + 3.4)) + 0.16, foot = (u) => (shop ? over : Math.max(y0 - 9, geo.foot(x0 + tx * u + nx * 0.15, z0 + tz * u + nz * 0.15)) - 0.1);
          if (pick(seed, 0, 40) < 0.62) for (const [r, e] of runs) for (const [k, u, on] of [['quoinr', 0, r < 0.03], ['quoinl', len, e > len - 0.03]] /* a shape's x runs against the wall's u */) if (on && e - r > 1) {
            const lo_ = foot(u ? len - 0.2 : 0.2); // one shape for each 1.7 m, from the top down
            for (let y = under - 1.7; y + (shop ? 0 : 1.6) > lo_; y -= 1.7) part(k, u, y, 1, 1, seed);
          }
          if (pick(seed, 0, 41) < 0.5) { const nb = Math.max(1, Math.floor(len / 3.3 + 0.5)), bw = len / nb; for (let k = 1; k < nb; k++) { const u = k * bw, lo_ = foot(u); if (under - lo_ < 3 || !runs.some(([r, e]) => r < u - 0.2 && e > u + 0.2)) continue;
            if (space.take({ k: 'pila', x: x0 + tx * u + nx * 0.05, z: z0 + tz * u + nz * 0.05, w: 0.1, d: 0.05, t: tw, b, y0: lo_, y1: under }, (q) => /band|cornice/.test(q.k))) part('pila', u, (lo_ + under) / 2, 0.15, (under - lo_) / 2, seed); } }
        }
        // sills, frames, shutters and bars of the windows in this wall
        const taken = new Set(), wins = new Map(), low = []; // low: windows of the plain house parts between shops
        const dress = (g, cut) => {
          const w = { seed, st, plain, floors: b.floors, len, top: top - y0, shop: shop || door - 1, cut, g }, nb = Math.max(1, Math.floor(len / 3.3 + 0.5)), bw = len / nb;
          for (let i = Math.round(g[2] / bw); i < Math.round(g[3] / bw); i++) for (let f = Math.max(-6, Math.floor(Math.min(g[0], g[1]) / FH)); f * FH < top - y0; f++) {
            const o = openingAt(w, look, i, f);
            if (o) wins.set(i + ',' + f, o);
          }
        };
        // the front door: only where people can reach it, with stone steps when the floor is higher than the ground
        let door = 1;
        if (detail && !shared && !shop && st < 3 && len > 3 && !(st < 2 && e > 16 && H(16) < 0.5)) {
          const nb = Math.max(1, Math.floor(len / 3.3 + 0.5)), u = (Math.floor(nb * 0.5) + 0.5) * (len / nb), at = (d) => [x0 + tx * u + nx * d, z0 + tz * u + nz * d], tw = Math.atan2(nx, nz);
          const g = Math.min(geo.ground(...at(0.35)), geo.ground(...at(0.9))), dy = y0 - g - 0.02, k = Math.ceil(dy / 0.19), out = k * 0.28 + 0.1;
          if (dy > 0.2) {
            door = k < 9 && geo.street(...at(out)).d > 0.4 && fits('steps', ...at(out / 2), 0.8, out / 2, tw, y0 - dy, y0, b) ? 1 : 0;
            if (door) for (let q = 0; q < k; q++) { const [sx, sz] = at(0.16 + q * 0.28); boxAt(extra, sx, y0 - dy - 0.4, sz, 1.6, dy + 0.4 - q * (dy / k), 0.32, tw, [0.6, 0.57, 0.51], X, Z); }
          }
        }
        // on a steep street every shop steps down with the pavement, instead of one long floor in the air
        const steps = [], wallNo = a; // the kind of shop depends on the wall, never on the height of the ground
        if (shop && detail && st === b.style) {
          const c = Math.max(1, Math.floor(len / 3.3 + 0.5)), w = len / c;
          for (let k = 0; k < c; k++) {
            const rm = mine.find((r) => k >= r.k0 && k < r.k1);
            if (rm) { // a real room is behind this part: leave it open, src/shops builds the front
              const f0 = floorAt(geo, rm) + 3.4, f1 = Math.max(y0 + FH, f0), strip = (lo, hi, sty, cut = 0) => { if (hi > lo + 0.02) face(wall, x0 + tx * k * w, z0 + tz * k * w, x0 + tx * (k + 1) * w, z0 + tz * (k + 1) * w, lo, hi, y0, nx, nz, len, seed, sty, cut, b.floors, X, Z, [-99, -99, k * w, (k + 1) * w]); };
              strip(f0, f1, 8); const o = wall.n; strip(f1, top, st, y0 - f1 - 1); if (top > f1 + 0.05) dress([-99, -99, k * w, (k + 1) * w], f1 - y0); for (let q = o; q < wall.n; q++) wall.a.fa.v[q * 4 + 3] = top - y0;
              // and a flat shop to look at from far. It folds away when the real one is there: shop = 2 + picture, see facade.js
              if (k === rm.k0) { const yb = f0 - 3.4, W = (rm.k1 - rm.k0) * w, G0 = geo.foot(x0 + tx * k * w + nx * 0.7, z0 + tz * k * w + nz * 0.7) - 0.02 - yb, G1 = geo.foot(x0 + tx * (k * w + W) + nx * 0.7, z0 + tz * (k * w + W) + nz * 0.7) - 0.02 - yb, n0 = wall.n, sd = seedOf(seed + hash(b.id, wallNo, k + 5) * 0.37);
                for (const [u, v] of [[k * w, 0], [k * w + W, W]]) for (const y of [yb - 2.4, f0]) { wall.a.position.v.push(x0 + tx * u - X, y, z0 + tz * u - Z); wall.a.normal.v.push(nx, 0, nz); wall.a.fa.v.push(v, y - yb, W, f0 + 4 - yb); wall.a.fb.v.push(sd, st, 2 + (KIND_SIGN[rm.kind] ?? 27) + roomKey(rm), b.floors); wall.a.fg.v.push(G0, G1, 0, W); wall.n++; }
                wall.i.push(n0, n0 + 1, n0 + 3, n0, n0 + 3, n0 + 2); }
              steps.push(null);
              continue;
            }
            const g = (u) => geo.foot(x0 + tx * u + nx * 0.7, z0 + tz * u + nz * 0.7), a = Math.min(g((k + 0.15) * w), g((k + 0.5) * w), g((k + 0.85) * w)) + 0.06,
              yb = Math.max(a, y0 - 3.2), blind = yb > y0 + 0.75, house = hash(b.id, wallNo, k + 31) < 0.5, // no room fits here: half are plain house wall, half a closed shutter. An open shop is always one you can enter
              yt = blind ? y0 + FH : Math.max(y0 + FH, yb + FH);
            steps.push(blind || house ? null : yb);
            const G0 = g(k * w) - 0.02, G1 = g((k + 1) * w) - 0.02;
            const P = (u0, u1, lo, hi, base, l, t, sh, sd, sty) => {
              const o = wall.n;
              for (const [u, v] of [[k * w, u0], [(k + 1) * w, u1]]) for (const y of [lo, hi]) {
                wall.a.position.v.push(x0 + tx * u - X, y, z0 + tz * u - Z); wall.a.normal.v.push(nx, 0, nz); wall.a.fa.v.push(v, y - base, l, t - base); wall.a.fb.v.push(sd, sty, sh, b.floors); wall.a.fg.v.push(G0 - base, G1 - base, u0, u1); wall.n++;
              }
              wall.i.push(o, o + 1, o + 3, o, o + 3, o + 2);
            };
            const ss = house && !blind && !OLD ? seed : seedOf(seed + hash(b.id, wallNo, k + 5) * 0.37); // plain house wall between two shops: the same stone and windows as the floors above
            if (house && !blind && !OLD) { const o = openingAt({ seed, st, plain: false, floors: b.floors, len: w, top: yt + 4 - yb, shop: -1, cut: -1e3, g: [G0 - yb, G1 - yb, 0, w] }, look, 0, 0); if (o) low.push([k + ',0', { ...o, u: (k + 0.5) * w }, yb]); }
            const u = (k + 0.5) * w;
            if (!blind && !house && openTo(u, w / 2 - 0.05)) {
              const s = shopLook(ss), hy = (3.24 - s.hs) / 2;
              const bounds = (k, w, depth, y0, y1) => ({ k, w, d: depth / 2, t: tw, y0, y1,
                x: x0 + tx * u + nx * depth / 2, z: z0 + tz * u + nz * depth / 2 });
              const sign = bounds('sign', w / 2 - 0.05, 0.165, yb + 3.32 - s.hs, yb + 3.32);
              const front = bounds('shopframe', w / 2 - 0.03, 0.092, yb + 0.03, yb + 3.27 - s.hs);
              if (!space.hit(sign) && !space.hit(front)) {
                space.add(sign);
                space.add(front);
                part('sign', u, yb + 3.32 - s.hs / 2, sign.w, s.hs / 2, s.kind, pick(ss, 0, 16) < 0.4 ? 1 : 0);
                part('shopfront', u, yb + hy + 0.03, w / 2 - 0.16, hy, s.fk < 0.5 ? 0 : s.fk < 0.68 ? 1 : s.fk < 0.84 ? 2 : 3);
              }
            }
            P(0, w, bot, yt, yb, w, yt + 4, blind ? 0 : house ? -1 : 1.25, ss, blind ? 8 : st);
            if (top > yt + 0.05) P(k * w, (k + 1) * w, yt, top, y0, len, top, y0 - yt - 1, seed, st), dress([G0 - y0, G1 - y0, k * w, (k + 1) * w], yt - y0);
          }
        } else for (const [ua, ub, ga, gb] of along(x0, z0, tx, tz, len, y0)) { if (detail && !shared) dress([ga, gb, ua, ub], -1e3); face(wall, x0 + tx * ua, z0 + tz * ua, x0 + tx * ub, z0 + tz * ub, bot, top, y0, nx, nz, len, seed, st < 2 && detail && e > 16 && H(16) < 0.5 ? st + 0.3 : st, shop || door - 1, b.floors, X, Z, [ga, gb, ua, ub]); } // +0.3: a plain side wall
        if (!detail || shared || len < 3) continue;
        const bays = Math.max(1, Math.floor(len / 3.3 + 0.5)),
          bw = len / bays,
          tint = [0.68 - H(2) * 0.12, 0.62 - H(2) * 0.12, 0.52 - H(2) * 0.12],
          at = (u, d) => [x0 + tx * u + nx * d, z0 + tz * u + nz * d];
        // balconies in columns, air conditioners, shop awnings
        if (b.style < 2 || b.style === 2)
          for (let c = 0; c < bays; c++) {
            const col = hash(b.id, a, c),
              u = (c + 0.5) * bw;
            if (front && b.floors > 1 && len > 6 && bw > 2.6 && col < (b.style === 2 ? 0.16 : 0.32))
              for (let f = 1; f < b.floors; f++) {
                if (free && y0 + f * FH > top - 2.2) continue;
                const [cx, cz] = at(u, 0.6),
                  y = y0 + f * FH;
                if (y < geo.ground(cx, cz) + 1.9) continue; // the hill is here
                if (!fits('balcony', cx, cz, bw * 0.46, 0.62, Math.atan2(nx, nz), y - 0.16, y + 1.1, b)) continue;
                taken.add(c + ',' + f); taken.add(c + '|');
                if (free) {
                  const trim = (u, d, w, t) => {
                    const [x, z] = at(u, d);
                    const box = { k: 'ledgeTrim', x: x + Math.sin(t) * 0.03, z: z + Math.cos(t) * 0.03,
                      w, d: 0.03, t, y0: y - 0.17, y1: y + 0.02 };
                    if (space.take(box, (q) => ['balcony', 'ledgeTrim', 'band'].includes(q.k))) {
                      inst.nose.push(x - X, y, z - Z, t, w, 1, seed, 0);
                    }
                  };
                  trim(u, 1.225, bw * 0.46, Math.atan2(nx, nz));
                  for (const side of [-1, 1]) trim(u + side * bw * 0.46, 0.6, 0.625, Math.atan2(tx * side, tz * side));
                }
                boxAt(extra, cx, y - 0.16, cz, bw * 0.92, 0.16, 1.25, Math.atan2(nx, nz), tint, X, Z);
                const closed = b.style < 2 && b.floors > 2 && hash(b.id, a, c + 40) < 0.42, roofed = closed || (f === b.floors - 1 && H(12) < 0.5),
                  tw = Math.atan2(nx, nz), solid = closed || H(9) < 0.22, turned = !solid && b.style < 2 && H(17) < 0.55;
                // a small roof of red-brown tiles over it, as on many houses in Amman
                if (roofed && fits('canopy', cx, cz, bw * 0.48, 0.78, tw, y + 2.42, y + 2.9, b)) {
                  const C = [[0.36, 0.17, 0.12], [0.42, 0.24, 0.17], [0.3, 0.15, 0.12]][Math.floor(H(13) * 3)], g = [at(u - bw * 0.48, 0.02), at(u + bw * 0.48, 0.02), at(u + bw * 0.52, 1.42), at(u - bw * 0.52, 1.42)], h = [2.9, 2.9, 2.5, 2.5];
                  for (const [dn, col, dy] of [[1, C, 0], [-1, [0.62, 0.59, 0.53], -0.09]]) {
                    const q = extra.n;
                    for (let k = 0; k < 4; k++) vert(extra, g[k][0] - X, y + h[k] + dy, g[k][1] - Z, nx * 0.27 * dn, 0.96 * dn, nz * 0.27 * dn, col);
                    dn < 0 ? extra.i.push(q, q + 2, q + 1, q, q + 3, q + 2) : extra.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
                  }
                  const [ex, ez] = at(u, 1.42); boxAt(extra, ex, y + 2.38, ez, bw * 1.05, 0.13, 0.07, tw, C.map((v) => v * 0.8), X, Z);
                }
                if (closed) { // glass all round, in white frames
                  const F = H(14) < 0.7 ? [0.78, 0.78, 0.75] : [0.2, 0.17, 0.15], w = bw * 0.92;
                  const [gx, gz] = at(u, 0.58); boxAt(extra, gx, y + 0.95, gz, w - 0.06, 1.5, 1.14, tw, [0.075, 0.095, 0.11], X, Z);
                  for (const [yy, hh] of [[0.93, 0.07], [1.86, 0.05], [2.4, 0.08]]) boxAt(extra, gx, y + yy, gz, w, hh, 1.2, tw, F, X, Z);
                  for (const s of [-0.5, -0.17, 0.17, 0.5]) { const [px, pz] = at(u + s * (w - 0.06), 1.155); boxAt(extra, px, y + 0.95, pz, 0.06, 1.5, 0.06, tw, F, X, Z); }
                }
                const rail = solid ? tint : [0.12, 0.12, 0.13];
                const [fx, fz] = at(u, 1.17);
                if (solid) boxAt(extra, fx, y, fz, bw * 0.92, 0.95, 0.1, Math.atan2(nx, nz), rail, X, Z);
                else if (turned) { // a row of turned stone posts under a stone rail
                  const N = Math.max(5, Math.round(bw * 0.92 / 0.27)), post = (u, d) => { const [ex, ez] = at(u, d); inst.baluster.push(ex - X, y + 0.06, ez - Z, tw, 1, 1, seed, 0); };
                  for (let k = 0; k <= N; k++) post(u + (k / N - 0.5) * (bw * 0.92 - 0.2), 1.12); for (let k = 1; k < 4; k++) for (const s of [-1, 1]) post(u + s * (bw * 0.46 - 0.1), 1.12 - k * 0.27);
                  for (const h of [0, 0.78]) { const q = h ? 0.12 : 0.06; const [ax, az] = at(u, 1.12); boxAt(extra, ax, y + h, az, bw * 0.92, q, 0.2, tw, tint, X, Z); for (const s of [-1, 1]) { const [sx, sz] = at(u + s * (bw * 0.46 - 0.1), 0.51); boxAt(extra, sx, y + h, sz, 0.2, q, 1.02, tw, tint, X, Z); } }
                }
                else {
                  // one flat strip of iron bars round three sides
                  const c4 = [at(u - bw * 0.45, 0.02), at(u - bw * 0.45, 1.17), at(u + bw * 0.45, 1.17), at(u + bw * 0.45, 0.02)];
                  for (let k = 0; k < 3; k++) {
                    const [g0, g1] = [c4[k], c4[k + 1]], l = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), q = rail_.n;
                    for (const [g, v, t] of [[g0, 0, 0], [g1, 0, l], [g1, 1, l], [g0, 1, 0]]) {
                      rail_.a.position.v.push(g[0] - X, y + v, g[1] - Z);
                      rail_.a.uv.v.push(t * 1.6, v);
                      rail_.n++;
                    }
                    rail_.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
                  }
                }
                if (solid) for (const s of [-1, 1]) {
                  const [sx, sz] = at(u + s * bw * 0.44, 0.6);
                  boxAt(extra, sx, solid ? y : y + 0.95, sz, 0.07, solid ? 0.95 : 0.05, 1.15, Math.atan2(nx, nz), rail, X, Z);
                }
              }
            else
              for (let f = shop ? 1 : 0; f < Math.min(b.floors, 6); f++)
                if (c < bays - 1 && hash(b.id, a * 31 + c, f + 50) < 0.2) { // between two windows, never over a corner of the house
                  const [cx, cz] = at(u + bw * 0.5, 0.2), clear = [c, c + 1].every((k) => { const o = wins.get(k + ',' + f); return !o || o.hx + (o.shutters ? 0.62 : 0.2) < bw / 2 - 0.43; });
                  if (!clear || taken.has(c + ',' + f) || taken.has(c + 1 + ',' + f) || y0 + f * FH < geo.ground(cx, cz) + 1.5) continue;
                  if (!fits('cooler', cx, cz, 0.42, 0.19, Math.atan2(nx, nz), y0 + f * FH + 0.08, y0 + f * FH + 0.92, b)) continue;
                  part('cooler', u + bw * 0.5, y0 + f * FH + 0.35, 1, 1, hash(b.id, c, f + 71)); taken.add(c + 'c');
                }
          }
        for (const [key, o, yb] of [...wins, ...low]) {
          const [i, f] = key.split(',').map(Number), y = (yb ?? y0 + f * FH) + o.cy, c = pick(seed, 0, 20), [ox, oz] = at(o.u, 0.1);
          const frame = o.arch ? (o.kind === 'door' ? 'wdoor' : 'warch') : o.kind === 'window' || o.kind === 'stairs' ? 'wflat' : 'wtall';
          const width = o.hx + (o.shutters ? 0.6 : 0.2);
          if (!openTo(o.u, width) || (o.kind !== 'door' && geo.ground(ox, oz) > y - o.hy - 0.1)) continue;
          const trim = { k: frame, x: ox, z: oz, w: width, d: 0.08, t: tw,
            y0: y - o.hy - 0.13, y1: y + o.hy + 0.27 };
          if (!space.take(trim, (q) => /band|sign/.test(q.k) || (q.k === 'steps' && q.b === b))) continue;
          part(frame, o.u, y, o.hx, o.hy);
          if (o.kind === 'door' && !o.arch) part('fdoor', o.u, y, o.hx, o.hy, c);
          if (o.shutters) part('shutter', o.u, y, o.hx, o.hy, c);
          else if (o.kind === 'tall' && !taken.has(key) && space.take({ k: 'juliet', x: ox, z: oz, w: o.hx + 0.12, d: 0.09, t: tw, y0: y - o.hy, y1: y - o.hy + 1 }, (q) => q === trim)) part('juliet', o.u, y, o.hx, o.hy, c);
          else if (o.kind === 'window' && !o.arch && o.above < 2.2 && pick(seed, 0, 21) < 0.75) part('grille', o.u, y, o.hx, o.hy, c);
        }
        if (free && st < 2 && !shop && bays > 1.5) { // the rain pipe, from the roof edge to the ground
          const i = Math.floor(bays * look.r2), u = (i + 1) * bw - 0.2, o = [...wins].some(([k, o]) => +k.split(',')[0] === i && o.hx + 0.25 > bw / 2 - 0.2), g = geo.ground(...at(u, 0.12)), t = top - 0.92;
          const [x, z] = at(u, 0.09);
          const pipe = { k: 'rainpipe', x, z, w: 0.075, d: 0.09, t: tw, y0: g, y1: t };
          if (!o && openTo(u, 0.1) && !taken.has(i + '|') && !taken.has(i + 'c') && u < len - 0.1
            && t > g + 1 && space.take(pipe, (q) => q.k === 'band')) {
            part('rainpipe', u, (t + g) / 2, 1, (t - g) / 2, pick(seed, 0, 22));
          }
        }
        // the front door: a few stone steps down to the ground
        if (shop)
          for (let c = 0; c < bays; c++)
            if (H(15) < 0.42 && steps[c] != null) { // old streets: one dark metal roof over the whole pavement edge
              const y = steps[c] + 3.33, [wx, wz] = at((c + 0.5) * bw, 0.62), tw = Math.atan2(nx, nz);
              if (fits('awning', wx, wz, bw * 0.49, 0.6, tw, y, y + 0.2, b)) { boxAt(extra, wx, y + 0.04, wz, bw * 1.0, 0.07, 1.2, tw, [0.16, 0.15, 0.14], X, Z); const [ex, ez] = at((c + 0.5) * bw, 1.2); boxAt(extra, ex, y - 0.06, ez, bw * 1.0, 0.2, 0.05, tw, [0.1, 0.095, 0.09], X, Z); }
            } else if (hash(b.id, a + 3, c) < 0.38 && steps[c] != null) {
              const y0 = steps[c];
              const C = [[0.24, 0.05, 0.045], [0.05, 0.13, 0.09], [0.06, 0.08, 0.135], [0.42, 0.36, 0.26], [0.17, 0.06, 0.08]][Math.floor(hash(b.id, a, c + 9) * 5)];
              const [wx, wz] = at((c + 0.5) * bw, 0.66);
              if (fits('awning', wx, wz, bw * 0.44, 0.64, Math.atan2(nx, nz), y0 + 2.1, y0 + 2.9, b)) awning(extra, at((c + 0.06) * bw, 0.02), at((c + 0.94) * bw, 0.02), nx, nz, y0 + 2.62, C, X, Z);
            }
      }
    // the flat roof and what stands on it
    const R = ring(p),
      tri = ShapeUtils.triangulateShape(R, []),
      ry = top - parapet,
      o = roof.n,
      rk = H(3);
    for (const v of R) vtx(roof, v.x, ry, v.y, v.x, v.y, rk, open ? 1 : 0);
    for (const t of tri) roof.i.push(o + t[0], o + t[2], o + t[1]);
    if (b.style === 5) mosque(b, p, ry, y0, area);
    const hip = zone.zone === 'villa' && !open && b.floors < 5 && area < 420 && H(72) < 0.6 ? hipOf(p, 0.4) : null;
    if (hip && !hip.C.some(([x, z], k) => { const d = hip.C[(k + 1) % 4]; return [0, 0.25, 0.5, 0.75].some((f) => geo.inside(x + (d[0] - x) * f, z + (d[1] - z) * f, b0)); })) {
      // four slopes of red-brown tiles over the whole house. r: along the edge, down the slope, seed, 2 = tiles
      const y = top - 0.04, up = hip.h * 0.4, sl = Math.hypot(hip.h, up), [a, c] = hip.ridge, C = hip.C;
      for (const Q of [[C[0], C[1], c, a], [C[1], C[2], c], [C[2], C[3], a, c], [C[3], C[0], a]]) {
        const s = roof.n, l = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]), ux = (Q[1][0] - Q[0][0]) / l, uz = (Q[1][1] - Q[0][1]) / l;
        Q.forEach((q, k) => vtx(roof, q[0], k > 1 ? y + up : y, q[1], (q[0] - Q[0][0]) * ux + (q[1] - Q[0][1]) * uz, k > 1 ? 0 : sl, rk, 2));
        roof.i.push(s, s + 1, s + 2); if (Q[3]) roof.i.push(s, s + 2, s + 3);
      }
      return;
    }
    if (!detail || open || b.style > 3 || area < 45) return;
    const yaw = Math.atan2(ax, az),
      spots = [];
    const spot = (r) => {
      for (let k = 0; k < 9; k++) {
        const s = spots.length * 17 + k,
          x = b.x0 + (b.x1 - b.x0) * (0.12 + 0.76 * hash(b.id, s, 21)),
          z = b.z0 + (b.z1 - b.z0) * (0.12 + 0.76 * hash(b.id, s, 22));
        if (!inPoly(p, x, z) || ![[r, 0], [-r, 0], [0, r], [0, -r]].every((d) => inPoly(p, x + d[0], z + d[1])) || spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + r)) continue;
        spots.push([x, z, r]);
        return [x, z];
      }
      return null;
    };
    if (area > 110 && b.floors > 1) {
      const s = spot(2.6);
      if (s) hut(s, yaw);
    }
    function hut([x, z], yaw) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        Q = [[-1.6, -2.1], [-1.6, 2.1], [1.6, 2.1], [1.6, -2.1]].map(([a, d]) => [x + a * c + d * s, z - a * s + d * c]);
      const A = ShapeUtils.area(Q.map((q) => new Vector2(q[0], q[1])));
      if (A > 0 !== ShapeUtils.area(R) > 0) Q.reverse();
      Q.forEach((q, k) => {
        const w = Q[(k + 1) % 4],
          l = Math.hypot(w[0] - q[0], w[1] - q[1]);
        face(wall, q[0], q[1], w[0], w[1], ry, ry + 2.7, ry, (w[1] - q[1]) / l, -(w[0] - q[0]) / l, l, seed, 8, 0, 1, X, Z);
      });
      const o = roof.n;
      for (const q of Q) vtx(roof, q[0], ry + 2.7, q[1], q[0], q[1], rk, 0);
      A > 0 !== ShapeUtils.area(R) > 0 ? 0 : 0;
      roof.i.push(o, o + 2, o + 1, o, o + 3, o + 2, o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const nt = Math.min(6, 1 + Math.floor(area / 90) + Math.floor(H(5) * 2));
    for (let k = 0; k < nt; k++) {
      const s = spot(0.85);
      if (s) inst.tank.push(s[0] - X, ry, s[1] - Z, yaw, 0.85 + hash(b.id, k, 60) * 0.35, hash(b.id, k, 61) < 0.68 ? 1 : 0);
    }
    for (let k = 0; k < 1 + H(6) * 2; k++) {
      const s = spot(0.5);
      if (s) inst.dish.push(s[0] - X, ry, s[1] - Z, -0.7 + (H(7) - 0.5) * 0.3, 0.8 + H(8) * 0.5);
    }
    if (H(10) < 0.45) {
      const s = spot(1.2);
      if (s) inst.solar.push(s[0] - X, ry, s[1] - Z, 0, 1);
    }
  }
  // a dome on the roof where there is most room, and a minaret that stands inside one corner
  function mosque(b, p, ry, y0, area) {
    let best = [0, 0, 0];
    for (let k = 0; k <= 10; k++) for (let m = 0; m <= 10; m++) { const x = b.x0 + ((b.x1 - b.x0) * k) / 10, z = b.z0 + ((b.z1 - b.z0) * m) / 10; if (!inPoly(p, x, z)) continue; const d = depth(p, x, z); if (d > best[0] + 0.05) best = [d, x, z]; }
    const [d, dx, dz] = best, r = Math.min(7.5, d * 0.62), u = Math.floor(hash(b.id, 3, 90) * 1000);
    if (r > 1.4) inst.mdome.push(dx - X, ry, dz - Z, u, r);
    const w = Math.min(1.5, Math.max(0.8, Math.sqrt(area) / 18)); let c = null;
    for (let a = 0; a < p.length; a += 2) for (const f of [0.2, 0.3, 0.4]) { const x = p[a] + (dx - p[a]) * f, z = p[a + 1] + (dz - p[a + 1]) * f; if (inPoly(p, x, z) && depth(p, x, z) > w * 1.25 && Math.hypot(x - dx, z - dz) > r + w * 1.4) { const s = Math.hypot(x - dx, z - dz) + hash(b.id, a, 91) * 4; if (!c || s > c[0]) c = [s, x, z]; } }
    if (c) inst.minaret.push(c[1] - X, y0, c[2] - Z, u, w);
  }
  // ---------- parks and mapped trees ----------
  if (detail) {
    const tree = (x, z, big, s) => {
      const n = geo.roadsAt(x, z);
      if (n.some((q) => q.r.drive && q.e < q.r.pave + 0.5) || geo.inside(x, z) || geo.ledge(x, z, 0.8)) return;
      (big < 0.35 ? inst.cypress : inst.tree).push(x - X, geo.ground(x, z, n) - 0.1, z - Z, s * 6.28, 0.7 + s * 0.6);
    };
    for (const r of regs) for (const t of r.trees) if (inCell(t[0], t[1])) tree(t[0], t[1], 1, hash(t[0] | 0, t[1] | 0));
    for (const a of areas) {
      const gapT = { 1: 11, 2: 6.5, 3: 22, 4: 14 }[a.c];
      if (!gapT) continue;
      for (let x = Math.ceil(X / gapT) * gapT; x < X + S; x += gapT)
        for (let z = Math.ceil(Z / gapT) * gapT; z < Z + S; z += gapT) {
          const u = hash(x * 3, z * 3, 5),
            v = hash(x * 3, z * 3, 6),
            q = x + (u - 0.5) * gapT * 0.9,
            w = z + (v - 0.5) * gapT * 0.9;
          if (u < 0.75 && inPoly(a.p, q, w)) tree(q, w, hash(x, z, 8) + (a.c === 2 ? -0.2 : 0.15), v);
        }
    }
    // gardens behind the houses
    for (let k = 0; k < 420; k++) {
      const x = X + hash(i, j, k * 2 + 900) * S,
        z = Z + hash(i, j, k * 2 + 901) * S;
      if ([[7, 0], [-7, 0], [0, 7], [0, -7]].some((d) => geo.inside(x + d[0], z + d[1]))) tree(x, z, hash(i, j, k + 5000) + 0.1, hash(i, j, k + 7000) * 0.6);
    }
  }
  if (lights.length) { lightPaint({ geo, arms: lights, inCell, X, Z, paint }); const l = []; for (let q = 0, a = inst.car; q < a.length; q += 6) if (!lit(lights, a[q] + X, a[q + 2] + Z, 13, 9)) l.push(...a.slice(q, q + 6)); inst.car = l; } // nobody parks at a light
  if (detail && !OLD) for (let k = 0; k < 280; k++) { // more trees in the paved yards
    const x = X + hash(i, j, k * 2 + 11900) * S, z = Z + hash(i, j, k * 2 + 11901) * S, q = geo.street(x, z);
    if (q.p > 1.6 && geo.paved(x, z) > 1 && geo.wallDist(x, z, 3) > 2.2 && !geo.inside(x, z) && !geo.ledge(x, z, 1.2)) inst.tree.push(x - X, geo.ground(x, z) - 0.1, z - Z, k, 0.62 + hash(i, j, k + 12900) * 0.3);
  }
  // Car parks: rows of bays the way the lanes (or the longest side) run, with parked cars, and here and there a planted island instead of a bay
  const onBox = new Set(); // trees in a stone box, not on the ground
  if (detail) for (const a of areas) if (a.c === 7) {
    const g = parking(geo, a); if (!g) continue;
    const { c, s, ox, oz, rows } = g, W = 2.55, at = (u, v) => [ox + u * c - v * s, oz + u * s + v * c], yaw = Math.atan2(-s, c);
    const line = (u0, v0, u1, v1) => { // a white line on the ground, 12 cm wide, in pieces so that it follows the slope
      const n = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 1.8)), l = Math.hypot(u1 - u0, v1 - v0), pu = (-(v1 - v0) / l) * 0.06, pv = ((u1 - u0) / l) * 0.06;
      for (let k = 0; k < n; k++) { const id = paint.n; for (const [t, d] of [[k / n, -1], [k / n, 1], [(k + 1) / n, 1], [(k + 1) / n, -1]]) { const [x, z] = at(u0 + (u1 - u0) * t + pu * d, v0 + (v1 - v0) * t + pv * d); paint.a.position.v.push(x - X, geo.ground(x, z) + 0.045, z - Z); paint.a.r.v.push(d * 0.06, t * l, 0, 0.06); paint.n++; } paint.i.push(id, id + 2, id + 1, id, id + 3, id + 2); }
    };
    for (const [i, v, d] of rows) { // the bay number i, its middle v, d: the side of its lane
      const u = (i + 0.5) * W, [x, z] = at(u, v); if (!inCell(x, z)) continue;
      const back = v - d * 2.5, front = v + d * 2.5, h = hash(Math.round(x * 5), Math.round(z * 5), 61);
      line(u - W / 2, back, u - W / 2, front); line(u + W / 2, back, u + W / 2, front); line(u - W / 2, back, u + W / 2, back);
      if ((i % 9 + 9) % 9 === 4) { // an island with a tree
        const o = { k: 'island', x, z, w: 1.1, d: 2.3, t: yaw, y0: geo.ground(x, z) - 0.5, y1: geo.ground(x, z) + 0.35 }, e = rim(o).map(([p, q]) => geo.ground(p, q));
        if (Math.max(...e) - Math.min(...e) < 0.5 && space.take(o)) { const y = Math.max(...e); boxAt(extra, x, y - 0.6, z, 2.2, 0.78, 4.6, yaw, [0.5, 0.475, 0.43], X, Z); boxAt(extra, x, y + 0.1, z, 1.9, 0.12, 4.3, yaw, [0.1, 0.125, 0.045], X, Z); inst.tree.push(x - X, y + 0.1, z - Z, h * 6.28, 0.62 + h * 0.3); onBox.add(x - X); }
        continue;
      }
      if (h > 0.46) continue;
      const t = yaw + ((h * 1000) % 1 < 0.75 ? 0 : Math.PI) + (d > 0 ? 0 : Math.PI) + (h - 0.23) * 0.12, S1 = Math.sin(t), C1 = Math.cos(t), e = [2, -2].map((r) => geo.ground(x + S1 * r, z + C1 * r)), o = { k: 'car', x, z, w: 1, d: 2.4, t, y0: Math.min(...e), y1: Math.max(...e) + 1.9 };
      if (space.take(o)) inst.lotcar.push(x - X, (e[0] + e[1]) / 2 + 0.02, z - Z, t, Math.floor(hash(Math.round(x * 10), Math.round(z * 10), 91) * 1000), Math.atan2(e[0] - e[1], 4));
    }
  }
  // Everything that stands on the ground finds its place here, the most important first. No free place: it is left out.
  if (detail) {
    const each = (k, f) => { const a = inst[k], l = []; for (let q = 0; q < a.length; q += 5) { const v = f(a[q] + X, a[q + 1], a[q + 2] + Z, a[q + 3], a[q + 4]); if (v) l.push(a[q], a[q + 1], a[q + 2], a[q + 3], ...v); } inst[k] = l; };
    const ok = (x, z) => geo.street(x, z).d > 0.2, post = (k, x, y, z, r, h) => ok(x, z) && geo.wallDist(x, z, r + 0.2) > r + 0.1 && space.take({ k, x, z, w: r, d: r, t: 0, y0: y, y1: y + h });
    // poles in rows, then the wires between the ones that are really there
    for (const l of lines) {
      let last = null;
      for (const [x, z, yaw, nx, nz, r1, r2] of l) {
        const q = geo.street(x, z), y = geo.ground(x, z), here = inCell(x, z);
        if (!(q.d > 0.25 && q.p < 0.1) || geo.wallDist(x, z, 1.6) < 1.5 || (here && !space.take({ k: 'pole', x, z, w: 0.25, d: 0.25, t: 0, y0: y, y1: y + 8.6 }))) { continue; }
        if (here) inst.pole.push(x - X, y, z - Z, yaw, 1);
        const at = [x, y, z];
        if (last && (here || inCell(last[0], last[2])) && Math.hypot(last[0] - x, last[2] - z) < 60 && clearWire([last[0], last[1] + 6.4, last[2]], [x, y + 6.4, z]) && inCell((last[0] + x) / 2, (last[2] + z) / 2))
          for (const [w, h] of [[-0.68, 8.05], [-0.25, 8.05], [0.25, 8.05], [0.68, 8.05], [0.3, 7.45], [0, 6.4]]) hang([last[0] + nx * w, last[1] + h, last[2] + nz * w], [x + nx * w, y + h, z + nz * w], 0.5 + r1 * 0.3);
        // and a wire over the street into the wall of a house, if nothing is in between
        if (here) for (let d = 4; d < 17; d += 0.5) {
          const hx = x + nx * d, hz = z + nz * d, b = geo.inside(hx, hz);
          if (b) { const hy = geo.ground(hx, hz) + 5.2 + r2; if (hy < geo.ground(hx, hz) + (b.h > 4 ? b.h : b.floors * FH)) hang([x, y + 7.4, z], [hx, hy, hz], 0.4); break; }
        }
        last = at;
      }
    }
    each('lamp', (x, y, z, t, s) => post('lamp', x, y, z, 0.3, 4.1) && [s]);
    for (const k of ['blue', 'noentry']) each(k, (x, y, z, t, s) => [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]].every(([a, b]) => geo.street(x + a, z + b).d > 0.12) && post(k, x, y, z, 0.4, 3) && [s]); // not on a rounded corner
    each('palm', (x, y, z, t, s) => ok(x, z) && geo.wallDist(x, z, 2.8) > 2.2 * s && space.take({ k: 'palm', x, z, w: 1.7 * s, d: 1.7 * s, t: 0, y0: y + 6.4 * s, y1: y + 10 * s }) && post('palmfoot', x, y, z, 0.3, 6.3 * s) && [s, s]);
    // a tree in paving stands in a square bed: level with the pavement, or a low stone box in a yard
    const bed = (x, y, z, q, h) => {
      const g = geo.ground(x, z), box = q.p > 0.9 && geo.paved(x, z) > 0, w = box ? 0.62 : 0.45;
      if (!other_(x, z) && (q.p < 0 || box) && geo.wallDist(x, z, 1) > w + 0.2 && geo.street(x, z).d > w + 0.25 && space.take({ k: 'trunk', x, z, w, d: w, t: 0, y0: y, y1: y + h })) {
        if (box) { boxAt(extra, x, g - 0.7, z, 1.24, 1.0, 1.24, 0, [0.5, 0.47, 0.41], X, Z); boxAt(extra, x, g + 0.2, z, 0.96, 0.12, 0.96, 0, [0.085, 0.062, 0.042], X, Z); }
        else { const nr = geo.roadsAt(x, z).filter((r) => r.r.drive).sort((a, b) => a.e - b.e)[0], t = nr ? Math.atan2(nr.x - x, nr.z - z) : 0; boxAt(extra, x, g - 0.3, z, 0.9, 0.3 + 0.175, 0.9, t, [0.085, 0.062, 0.042], X, Z); }
        return true;
      }
      return space.take({ k: 'trunk', x, z, w: 0.18, d: 0.18, t: 0, y0: y, y1: y + h });
    };
    const other_ = (x, z) => areas.some((a) => CLASS[a.c] !== 'plaza' && inPoly(a.p, x, z));
    // a tree grows as wide as the space it has: s wide, h high
    each('tree', (x, y, z, t, s) => {
      const q = geo.street(x, z), h = Math.max(s, q.d < 2.6 ? 0.92 : 0.6);
      if (q.d < 0.2) return null;
      const w = Math.min(s, (geo.wallDist(x, z, 3.4) - 0.15) / 2.45, h * 1.25);
      if (w < 0.42) return null;
      for (const f of [1, 0.75, 0.55]) {
        const v = w * f;
        if (v < 0.42) break;
        if (space.take({ k: 'tree', x, z, w: 1.75 * v, d: 1.75 * v, t: 0, y0: y + 2.7 * h, y1: y + 6.6 * h })) { if (!bed(x, y, z, q, 2.6 * h)) return null; return [v, h]; }
      }
      return null;
    });
    each('cypress', (x, y, z, t, s) => {
      if (!ok(x, z)) return null;
      const w = Math.min(s, (geo.wallDist(x, z, 1.8) - 0.1) / 1.25);
      return w > 0.4 && space.take({ k: 'cypress', x, z, w: 0.95 * w, d: 0.95 * w, t: 0, y0: y, y1: y + 11.4 * s }) ? [w, s] : null;
    });
    { // parked cars: the whole car on the street, and never two in one place
      const l = [];
      for (let q = 0, a = inst.car; q < a.length; q += 6) {
        const o = { k: 'car', x: a[q] + X, z: a[q + 2] + Z, w: 0.95, d: 2.4, t: a[q + 3], y0: a[q + 1], y1: a[q + 1] + 1.9 }, e = rim(o);
        if (e.every(([x, z]) => geo.street(x, z).d < -0.02 && !geo.inside(x, z)) && geo.roadsAt(o.x, o.z).filter((r) => r.r.drive && r.e < 0.5 && !(r.r.id === undefined)).length < 3 && space.take(o)) l.push(...a.slice(q, q + 6));
      }
      inst.car = l;
    }
    { // empty lots: people park on them near the street, and bushes and stones fill the rest
      const flat = areas.filter((a) => a.c > 3), other = (x, z) => clear(x, z) || flat.some((a) => inPoly(a.p, x, z)), D = 15;
      for (let a = 0; a < S; a += D) for (let b = 0; b < S; b += D) {
        const u = hash(X + a, Z + b, 71), x = X + a + u * D, z = Z + b + hash(X + a, Z + b, 72) * D;
        if (u > 0.6 || !inCell(x, z)) continue;
        const n = geo.roadsAt(x, z), q = geo.street(x, z, n);
        if (q.p < 2.8 || q.p > 13 || geo.wallDist(x, z, 4.5) < 4.4 || other(x, z)) continue;
        const nr = n.filter((r) => r.r.drive).sort((e, f) => e.e - f.e)[0];
        if (!nr || n.some((r) => r.r.bridge)) continue; // nobody parks on the slopes beside a bridge
        const face = Math.atan2(nr.x - x, nr.z - z), rx = Math.cos(face), rz = -Math.sin(face), many = 2 + Math.floor(hash(X + a, Z + b, 73) * 5);
        for (let k = 0; k < many; k++) {
          const v = hash(X + a, Z + b, 80 + k), cx = x + rx * k * 2.75, cz = z + rz * k * 2.75, t = face + (v < 0.4 ? Math.PI : 0) + (v - 0.5) * 0.16, s = Math.sin(t), c = Math.cos(t),
            h = [[0, 2], [0, -2], [0.8, 0], [-0.8, 0]].map(([p, r]) => geo.ground(cx + c * p + s * r, cz - s * p + c * r)), o = { k: 'car', x: cx, z: cz, w: 1.05, d: 2.45, t, y0: Math.min(...h), y1: Math.max(...h) + 1.9 };
          if (v > 0.86) continue; // a free space
          if (!inCell(cx, cz) || Math.abs(h[2] - h[3]) > 0.16 || Math.abs(h[0] - h[1]) > 0.7 || other(cx, cz) || !rim(o).every(([p, r]) => geo.street(p, r).p > 0.3 && geo.wallDist(p, r, 0.6) > 0.5) || !space.take(o)) break;
          inst.lotcar.push(cx - X, (h[0] + h[1]) / 2 + 0.02, cz - Z, t, Math.floor((OLD ? v : hash(Math.round(cx * 10), Math.round(cz * 10), 91)) * 1000), Math.atan2(h[0] - h[1], 4));
        }
      }
      if (!OLD) { // yards: plant beds with a bench, pots and troughs along the walls, shrubs in the bare patches. a[4]: 0 bed, 1 bench, 2 trough, 3 pot
        const D2 = 4.6, doors = [inst.wdoor, inst.fdoor].flatMap((l) => { const o = []; for (let q = 0; q < l.length; q += 8) o.push([l[q] + X, l[q + 2] + Z]); return o; });
        const stand = (kind, x, z, w, d, t, h) => {
          if (!inCell(x, z)) return false;
          const o = { k: 'yard', x, z, w, d, t, y0: 0, y1: 0 }, R = rim(o), g = geo.ground(x, z), gs = R.map(([p, r]) => geo.ground(p, r));
          if (Math.max(...gs) - Math.min(...gs) > 0.22 || !R.every(([p, r]) => geo.street(p, r).p > 0.5 && geo.paved(p, r) > 0.1 && !geo.inside(p, r)) || geo.ledge(x, z, w + 0.4) || doors.some(([p, r]) => Math.hypot(p - x, r - z) < w + 1.5)) return false;
          o.y0 = Math.min(...gs); o.y1 = g + h; if (!space.take(o)) return false;
          inst.yard.push(x - X, Math.min(...gs), z - Z, t, kind); return true;
        };
        for (let a = 0; a < S; a += D2) for (let b = 0; b < S; b += D2) {
          const u = hash((X + a) * 10, (Z + b) * 10, 174), v = hash((X + a) * 10, (Z + b) * 10, 175), c = hash((X + a) * 10, (Z + b) * 10, 176), x = X + a + u * D2, z = Z + b + v * D2;
          if (!inCell(x, z) || other(x, z)) continue;
          if (geo.street(x, z).p < 1.2) continue;
          const pv = geo.paved(x, z), W = geo.wallDist(x, z, 17);
          if (pv < 1.5 && pv > -2.5) for (let k = 0; k < 9; k++) { const p = x + Math.sin(k * 2.4 + u * 6) * Math.sqrt(k) * 0.95, r = z + Math.cos(k * 2.4 + u * 6) * Math.sqrt(k) * 0.95, s = 0.45 + hash(p * 10 | 0, r * 10 | 0, 177) * 0.4; if (geo.paved(p, r) < -0.8 * s && geo.street(p, r).p > s + 0.3 && !geo.ledge(p, r, s + 0.8) && inCell(p, r) && space.take({ k: 'bush', x: p, z: r, w: 0.6 * s, d: 0.6 * s, t: 0, y0: geo.ground(p, r), y1: geo.ground(p, r) + s })) inst.bush.push(p - X, geo.ground(p, r) - 0.06, r - Z, u * 40 + k, s); }
          if (c > 0.62 || pv < 0.5 || W > 16 || W < 0.3) continue;
          const nx = geo.wallDist(x + 0.3, z, 17) - geo.wallDist(x - 0.3, z, 17), nz = geo.wallDist(x, z + 0.3, 17) - geo.wallDist(x, z - 0.3, 17), l = Math.hypot(nx, nz); // away from the nearest wall
          if (l < 0.45) continue;
          const t = Math.atan2(nx, nz), ux = nx / l, uz = nz / l;
          if (W < 3.4) { const m = 0.5 - W; if (c < 0.24) stand(2, x + ux * m, z + uz * m, 0.8, 0.24, t, 1.1); else for (let k = 0; k < 1 + Math.floor(v * 3); k++) stand(3, x + ux * m + uz * k * 0.75, z + uz * m - ux * k * 0.75, 0.3, 0.3, t + k * 2, 1.3); }
          else if (c < 0.3 && stand(0, x, z, 1.65, 0.6, t, 1.3) && v < 0.6) stand(1, x + ux * 1.0, z + uz * 1.0, 0.8, 0.27, t, 0.9);
        }
      }
      if (!OLD) { // along the kerb, a stretch of 17 m each: posts, or a bench and a planter. a[4]: 4 post, 5 board, 6 crates, 7 table
        const small = (kind, x, z, w, d, t, h, q) => {
          if (!inCell(x, z) || geo.inside(x, z)) return false;
          const o = { k: 'yard', x, z, w, d, t, y0: 0, y1: 0 }, R = rim(o), gs = R.map(([p, r]) => geo.ground(p, r)), lo = Math.min(...gs), hi = Math.max(...gs);
          if (hi - lo > q || !R.every(([p, r]) => geo.street(p, r).d > 0.12 && !geo.inside(p, r))) return false;
          o.y0 = lo; o.y1 = hi + h; if (!space.take(o)) return false;
          inst.yard.push(x - X, lo, z - Z, t, kind); return true;
        };
        for (const [x, z, t, u, m] of kerbs) {
          if (geo.wallDist(x, z, 2.6) < 2.3 || (lights.length && lit(lights, x, z, 9, 6))) continue;
          if (u < 0.3) small(4, x, z, 0.12, 0.12, t, 1, 0.1);
          else if (u < 0.52 && m === 1) small(1, x, z, 0.8, 0.27, t + Math.PI, 0.9, 0.14);
          else if (u < 0.6 && (m === 2 || m === 4)) small(2, x, z, 0.8, 0.24, t, 1.1, 0.14);
        }
        // in front of the walk-in shops, close to the wall and never before the door
        for (const r of geo.roomsIn(X, Z, X + S, Z + S)) {
          const eat = /coffee|cafe|falafel|food|bakery|juice|sweets|grill/.test(r.kind), sell = /veg|market|spices|gifts/.test(r.kind), v = hash(Math.round(r.x * 10), Math.round(r.z * 10), 192), g = r.door > 0 ? -1 : 1, a = r.yaw;
          const put = (kind, u, d, w, dd, h, q = 0.16) => { if (Math.abs(u) + w > r.w / 2 - 0.1 || Math.abs(u - r.door) < w + 0.95) return; const [x, z] = roomOut(r, u, d); small(kind, x, z, w, dd, a, h, q); };
          if (eat && v < 0.7) for (let u = r.door + g * 2; Math.abs(u) < r.w / 2 - 0.9; u += g * 2.1) put(7, u, 0.62, 0.86, 0.3, 1);
          else if (sell) put(6, r.door + g * 2, 0.5, 0.95, 0.4, 1);
          else if (v < 0.5) { put(3, r.door + g * 1.35, 0.4, 0.28, 0.28, 1.2); put(3, r.door - g * 1.35, 0.4, 0.28, 0.28, 1.2); }
          if (v > 0.35) { const [x, z] = roomOut(r, r.door - g * 1.25, 0.75); small(5, x, z, 0.3, 0.25, a + 0.25 * g, 1, 0.12); }
        }
      }
      const G = 4.2;
      for (let a = 0; a < S; a += G) for (let b = 0; b < S; b += G) {
        const u = hash((X + a) * 10, (Z + b) * 10, 74), v = hash((X + a) * 10, (Z + b) * 10, 75), x = X + a + u * G, z = Z + b + v * G;
        // they grow in groups, not evenly
        const grp = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13 + Math.sin(x * 0.05) * 2);
        if (hash((X + a) * 10, (Z + b) * 10, 76) > grp * 0.8 || !inCell(x, z)) continue;
        const q = geo.street(x, z), s = 0.55 + v * 0.75;
        if (q.p < 0.9 * s + 0.3) continue;
        if (geo.paved(x, z) > -0.8 * s || geo.wallDist(x, z, 1.8) < 0.8 * s + 0.65 || other(x, z)) continue; // nothing wild grows out of paving
        if (geo.ledge(x, z, 0.8 * s + 0.8)) continue;
        const y = geo.ground(x, z), rock = u < 0.28;
        if (space.take({ k: rock ? 'rock' : 'bush', x, z, w: 0.75 * s, d: 0.75 * s, t: 0, y0: y, y1: y + 1.2 * s })) (rock ? inst.rock : inst.bush).push(x - X, y - (geo.steep(x, z, geo.roadsAt(x, z)) ? 0.16 : 0.06), z - Z, u * 40, s);
      }
    }
  }
  function clearWire(a, b) {
    for (let k = 1; k < 12; k++) { const t = k / 12, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; if (geo.wallDist(x, z, 1) < 0.8) return false; }
    return true;
  }
  { const l = detail ? geo.roomsIn(X - 30, Z - 30, X + S + 30, Z + S + 30) : []; if (boxHit(CUT.poly.flat(), X, Z, S)) l.push(CUT); for (const s of STRIP) if (boxHit(s.poly.flat(), X, Z, S)) l.push(s); if (l.length) for (const b of [land, pave, road, paint]) cutFloor(b, l, X, Z); } // the mall has its own floors
  if (detail) settle(inst, [land, pave, road], onBox);
  tidy(inst, wire, X, Z, S, detail);
  const wires = new Float32Array(wire);
  T.push(wires.buffer);
  const out = { i, j, detail, wires, rail: rail_.out(T), space: data.dbg ? space.all : undefined, ground: land.out(T, { half: 'kind yd' }), paint: paint.out(T), road: road.out(T), pave: pave.out(T), wall: wall.out(T, { pos: true, half: 'fg' }), roof: roof.out(T, { pos: true, half: 'r' }), extra: extra.out(T), inst: {} };
  for (const k in inst) {
    out.inst[k] = new Float32Array(inst[k]);
    T.push(out.inst[k].buffer);
  }
  return [out, T];
}

/* ---------- helpers ---------- */
// The drawn ground is made of flat triangles, so it is not everywhere exactly as high as the land. Everything that stands on it is put on the triangles themselves:
// cars with their four wheels, trees and bushes with their foot. A car that would still hang in the air is not parked there
function settle(inst, bufs, skip) {
  const G = 3, grid = new Map(), pts = [], want = (x, z, y) => { const o = { x, z, y, h: null }, k = Math.floor(x / G) * 1000 + Math.floor(z / G), l = grid.get(k); l ? l.push(o) : grid.set(k, [o]); pts.push(o); return o; };
  const cars = [], roots = [];
  for (const k of ['car', 'lotcar']) for (let q = 0, a = inst[k]; q < a.length; q += 6) { const s = Math.sin(a[q + 3]), c = Math.cos(a[q + 3]); cars.push([k, q, [[1.35, 0.72], [1.35, -0.72], [-1.35, 0.72], [-1.35, -0.72]].map(([f, l]) => want(a[q] + s * f + c * l, a[q + 2] + c * f - s * l, a[q + 1]))]); }
  for (const k of ['bush', 'rock', 'tree', 'cypress', 'palm']) for (let q = 0, a = inst[k], n = /bush|rock/.test(k) ? 5 : 6; q < a.length; q += n) if (!(k === 'tree' && skip.has(a[q]))) roots.push([a, q, want(a[q], a[q + 2], a[q + 1])]);
  for (const b of bufs) { const P = b.a.position.v, I = b.i;
    for (let q = 0; q < I.length; q += 3) {
      const a = I[q] * 3, c = I[q + 1] * 3, e = I[q + 2] * 3, ax = P[a], az = P[a + 2], bx = P[c], bz = P[c + 2], cx = P[e], cz = P[e + 2], x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-6) continue;
      for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) { const l = grid.get(i * 1000 + j); if (l) for (const o of l) {
        if (o.x < x0 || o.x > x1 || o.z < z0 || o.z > z1) continue; const u = ((bz - cz) * (o.x - cx) + (cx - bx) * (o.z - cz)) / d, v = ((cz - az) * (o.x - cx) + (ax - cx) * (o.z - cz)) / d; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
        const h = u * P[a + 1] + v * P[c + 1] + (1 - u - v) * P[e + 1]; if (o.h === null || Math.abs(h - o.y) < Math.abs(o.h - o.y)) o.h = h; } }
    } }
  const gone = { car: new Set(), lotcar: new Set() };
  for (const [k, q, w] of cars) { if (w.some((o) => o.h === null)) continue; const a = inst[k], f = (w[0].h + w[1].h) / 2, b = (w[2].h + w[3].h) / 2, y = (f + b) / 2;
    if (Math.abs(w[0].h - w[1].h) > 0.4 || Math.abs(w[2].h - w[3].h) > 0.4 || Math.abs(f - b) > 0.95 || Math.abs(y - a[q + 1]) > 1.2) { gone[k].add(q); continue; } a[q + 1] = y + 0.01; a[q + 5] = Math.atan2(f - b, 2.7); }
  for (const k in gone) if (gone[k].size) inst[k] = inst[k].filter((_, i) => !gone[k].has(i - (i % 6)));
  for (const [a, q, o] of roots) if (o.h !== null && Math.abs(o.h - o.y) < 1.5) a[q + 1] = o.h - 0.07;
}
// nothing by chance on the Boulevard: its trees, lamps and seats are in src/abdali/street.js
function tidy(inst, wire, X, Z, S, detail) {
  if (X > EAST + 20 || X + S < WEST - 20 || Z > -1560 || Z + S < -1690) return;
  const N = { tree: detail ? 6 : 5, cypress: detail ? 6 : 5, palm: detail ? 6 : 5, tank: 6, car: 6, lotcar: 6, ...Object.fromEntries(KIT.map((k) => [k, 8])) }, keep = (l, n, far) => { const o = []; for (let i = 0; i < l.length; i += n) if (!onStreet(l[i] + X, l[i + 2] + Z, 0.4) && !(far && onStreet(l[i + 3] + X, l[i + 5] + Z, 0.4))) for (let j = 0; j < n; j++) o.push(l[i + j]); return o; };
  for (const k in inst) if (inst[k].length) inst[k] = keep(inst[k], N[k] ?? 5);
  const o = keep(wire, 6, true); wire.length = 0; for (const v of o) wire.push(v);
}
const every0 = (A, B, m) => Math.floor(A.s / m) !== Math.floor(B.s / m);
const ring = (p) => {
  const o = [];
  for (let i = 0; i < p.length; i += 2) o.push(new Vector2(p[i], p[i + 1]));
  return o;
};
const quad = (b, a, c, d, e) => b.i.push(a, c, d, a, d, e);
const boxHit = (p, X, Z, S) => {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    a = Math.min(a, p[i]);
    b = Math.max(b, p[i]);
    c = Math.min(c, p[i + 1]);
    d = Math.max(d, p[i + 1]);
  }
  return b >= X && a <= X + S && d >= Z && c <= Z + S;
};
let loaded = new Map();
function regionsOf(X, Z, S) {
  const R = geo.meta.region,
    o = [];
  for (let i = Math.floor((X - 20) / R); i <= Math.floor((X + S + 20) / R); i++)
    for (let j = Math.floor((Z - 20) / R); j <= Math.floor((Z + S + 20) / R); j++) if (loaded.get(i + ',' + j)) o.push(loaded.get(i + ',' + j));
  return o;
}
// points along a street with the sideways direction at each
function resample(p, step) {
  const o = [];
  let s = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i],
      dz = p[i + 3] - p[i + 1],
      l = Math.hypot(dx, dz),
      n = Math.max(1, Math.round(l / step));
    for (let k = i ? 1 : 0; k <= n; k++) o.push({ x: p[i] + (dx * k) / n, z: p[i + 1] + (dz * k) / n, s: s + (l * k) / n });
    s += l;
  }
  o.forEach((q, i) => {
    const a = o[Math.max(0, i - 1)],
      b = o[Math.min(o.length - 1, i + 1)],
      ux = q.x - a.x,
      uz = q.z - a.z,
      vx = b.x - q.x,
      vz = b.z - q.z,
      ul = Math.hypot(ux, uz) || 1,
      vl = Math.hypot(vx, vz) || 1;
    let tx = ux / ul + vx / vl,
      tz = uz / ul + vz / vl;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    const c = i && i < o.length - 1 ? Math.max(0.6, (tx * ux + tz * uz) / ul) : 1;
    q.nx = -tz / c;
    q.nz = tx / c;
  });
  return o;
}
function face(b, x0, z0, x1, z1, bot, top, y0, nx, nz, len, seed, style, shop, floors, X, Z, g = [-99, -99, 0, len]) {
  const o = b.n; // g: height of the ground over the floor at both ends, and where this piece starts and ends
  for (const [x, z, u] of [[x0, z0, g[2]], [x1, z1, g[3]]])
    for (const y of [bot, top]) {
      b.a.position.v.push(x - X, y, z - Z);
      b.a.normal.v.push(nx, 0, nz);
      b.a.fa.v.push(u, y - y0, len, top - y0);
      b.a.fb.v.push(seed, style, shop, floors);
      b.a.fg.v.push(...g);
      b.n++;
    }
  b.i.push(o, o + 1, o + 3, o, o + 3, o + 2);
}
// the highest ground round a house
const hiOf = (b) => b.hi;
function gardenWall(b, [x0, z0, x1, z1], s, h, seed, X, Z) {
  const l = Math.hypot(x1 - x0, z1 - z0) || 1,
    nx = (-(z1 - z0) / l) * s,
    nz = ((x1 - x0) / l) * s, // away from the street
    ya = geo.ground(x0, z0),
    yb = geo.ground(x1, z1),
    t = 0.25;
  const P = (x, y, z, n, u, v) => {
    b.a.position.v.push(x - X, y, z - Z);
    b.a.normal.v.push(...n);
    b.a.fa.v.push(u, v, l, h);
    b.a.fb.v.push(seed, 9, 0, 1); b.a.fg.v.push(-99, -99, 0, 1);
    return b.n++;
  };
  const side = (d, n, f) => {
    const a = P(x0 + nx * d, ya - 0.6, z0 + nz * d, n, 0, -0.6),
      c = P(x0 + nx * d, ya + h, z0 + nz * d, n, 0, h),
      e = P(x1 + nx * d, yb + h, z1 + nz * d, n, l, h),
      g = P(x1 + nx * d, yb - 0.6, z1 + nz * d, n, l, -0.6);
    b.i.push(a, c, e, a, e, g);
  };
  side(0, [-nx, 0, -nz]);
  side(t, [nx, 0, nz]);
  const a = P(x0, ya + h, z0, [0, 1, 0], 0, h),
    c = P(x0 + nx * t, ya + h, z0 + nz * t, [0, 1, 0], 0, h),
    e = P(x1 + nx * t, yb + h, z1 + nz * t, [0, 1, 0], l, h),
    g = P(x1, yb + h, z1, [0, 1, 0], l, h);
  b.i.push(a, c, e, a, e, g);
}
const BF = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
// metres from a point inside a house to its nearest own wall
function depth(p, x, z) {
  let d = 1e9;
  for (let a = 0, n = p.length; a < n; a += 2) { const q = (a + 2) % n, dx = p[q] - p[a], dz = p[q + 1] - p[a + 1], t = Math.max(0, Math.min(1, ((x - p[a]) * dx + (z - p[a + 1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - p[a] - dx * t, z - p[a + 1] - dz * t)); }
  return d;
}
function vert(b, x, y, z, nx, ny, nz, c) { b.a.position.v.push(x, y, z); b.a.normal.v.push(nx, ny, nz); b.a.color.v.push(...c); b.n++; }
function boxAt(b, x, y, z, w, h, d, yaw, c, X, Z) {
  const co = Math.cos(yaw),
    si = Math.sin(yaw);
  for (const n of BF) {
    const o = b.n,
      u = n[1] ? [1, 0, 0] : [n[2], 0, -n[0]],
      v = n[1] ? [0, 0, -n[1]] : [0, 1, 0];
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const lx = ((n[0] + u[0] * s + v[0] * t) * w) / 2,
        ly = ((n[1] + u[1] * s + v[1] * t) * h) / 2 + h / 2,
        lz = ((n[2] + u[2] * s + v[2] * t) * d) / 2;
      b.a.position.v.push(x + lx * co + lz * si - X, y + ly, z - lx * si + lz * co - Z);
      b.a.normal.v.push(n[0] * co + n[2] * si, n[1], -n[0] * si + n[2] * co);
      b.a.color.v.push(...c);
      b.n++;
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}
function slab2(b, e, g0, g1, ya, yb, t, c, X, Z) {
  // a wall from the ground up to a sloping edge
  const l = Math.hypot(e[2] - e[0], e[3] - e[1]) || 1, nx = (e[3] - e[1]) / l, nz = -(e[2] - e[0]) / l;
  for (const s of [1, -1]) { const o = b.n; for (const [x, y, z] of [[e[0], g0, e[1]], [e[2], g1, e[3]], [e[2], yb, e[3]], [e[0], ya, e[1]]]) { b.a.position.v.push(x + (nx * s * t) / 2 - X, y, z + (nz * s * t) / 2 - Z); b.a.normal.v.push(nx * s, 0, nz * s); b.a.color.v.push(...c); b.n++; } s > 0 ? b.i.push(o, o + 2, o + 1, o, o + 3, o + 2) : b.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
}
function slab(b, x0, z0, x1, z1, ya, yb, h, t, c, X, Z) {
  // a wall that follows a sloping bridge edge, seen from both sides
  const l = Math.hypot(x1 - x0, z1 - z0) || 1,
    nx = (z1 - z0) / l,
    nz = -(x1 - x0) / l;
  for (const s of [1, -1]) {
    const o = b.n;
    for (const [x, y, z] of [[x0, ya, z0], [x1, yb, z1], [x1, yb + h, z1], [x0, ya + h, z0]]) {
      b.a.position.v.push(x + (nx * s * t) / 2 - X, y, z + (nz * s * t) / 2 - Z);
      b.a.normal.v.push(nx * s, 0, nz * s);
      b.a.color.v.push(...c);
      b.n++;
    }
    s > 0 ? b.i.push(o, o + 2, o + 1, o, o + 3, o + 2) : b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}
function awning(b, a, c, nx, nz, y, col, X, Z) {
  const L = 1.3,
    dr = 0.5,
    n = 8,
    light = [0.5, 0.46, 0.38],
    plain = Math.abs(a[0] * 7.3 + a[1] * 3.1) % 1 < 0.8; // most are one colour, washed out by the sun
  for (let k = 0; k < n; k++) {
    const f = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
      p = f(k / n),
      q = f((k + 1) / n),
      cc = k % 2 || plain ? col : light;
    const P = [
      [p[0], y, p[1]], [q[0], y, q[1]],
      [q[0] + nx * L, y - dr, q[1] + nz * L], [p[0] + nx * L, y - dr, p[1] + nz * L],
      [q[0] + nx * L, y - dr - 0.22, q[1] + nz * L], [p[0] + nx * L, y - dr - 0.22, p[1] + nz * L],
    ];
    for (const s of [1, -1]) {
      const o = b.n;
      P.forEach((v, m) => {
        b.a.position.v.push(v[0] - X, v[1], v[2] - Z);
        m < 4 ? b.a.normal.v.push(nx * 0.36 * s, 0.93 * s, nz * 0.36 * s) : b.a.normal.v.push(nx * s, 0, nz * s);
        b.a.color.v.push(...cc);
        b.n++;
      });
      const T = [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5];
      for (let t = 0; t < 12; t += 3) s > 0 ? b.i.push(o + T[t], o + T[t + 2], o + T[t + 1]) : b.i.push(o + T[t], o + T[t + 1], o + T[t + 2]);
    }
  }
}

onmessage = async ({ data }) => {
  if (data.open) {
    OLD = !!data.old;
    geo = new Geo(data.open);
    ready = Promise.all([geo.open(), fetch(data.open + 'bus/stops.json').then((r) => r.json()).then((l) => (busStops = l.filter((q) => q.w))).catch(() => 0)]);
    return;
  }
  await ready;
  const S = geo.meta.cell,
    x = data.i * S,
    z = data.j * S,
    R = geo.meta.region;
  await geo.need(x - 60, z - 60, x + S + 60, z + S + 60);
  for (const [k, p] of geo.regions) if (!loaded.has(k)) loaded.set(k, await p);
  const t = performance.now();
  try {
    const [o, T] = build(data);
    o.ms = performance.now() - t;
    postMessage(o, T);
  } catch (e) {
    postMessage({ i: data.i, j: data.j, detail: data.detail, error: e.stack });
  }
};
// The bays of one car park, worked out once: rows of [number, middle, side of the lane] in its own directions
const PARKS = new Map();
function parking(geo, a) {
  const p = a.p, key = p[0].toFixed(1) + ',' + p[1].toFixed(1) + ',' + p.length, old = PARKS.get(key);
  if (old && old.n === geo.regions.size) return old.g;
  const W = 2.55, way = new Map(), seen = new Set(), A = Math.abs(p.reduce((s, _, i) => (i % 2 ? s : s + p[i] * p[(i + 3) % p.length] - p[(i + 2) % p.length] * p[i + 1]), 0) / 2);
  let g = null, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  if (A > 160) {
    const vote = (dx, dz, m) => { const l = Math.hypot(dx, dz), t = Math.round((((Math.atan2(dz, dx) % Math.PI) + Math.PI) % Math.PI) / 0.0873) % 36; way.set(t, [(way.get(t)?.[0] ?? 0) + l * m, Math.atan2(dz, dx)]); };
    for (let i = 0; i < p.length; i += 2) vote(p[(i + 2) % p.length] - p[i], p[(i + 3) % p.length] - p[i + 1], 0.45);
    for (let x = x0; x < x1; x += 9) for (let z = z0; z < z1; z += 9) for (const q of geo.roadsAt(x, z)) if (q.r.c === 'service' && !seen.has(q.s)) { seen.add(q.s); if (inPoly(p, (q.s.ax + q.s.bx) / 2, (q.s.az + q.s.bz) / 2)) vote(q.s.bx - q.s.ax, q.s.bz - q.s.az, 1); }
    const t = [...way.values()].sort((a, b) => b[0] - a[0])[0][1], c = Math.cos(t), s = Math.sin(t), ox = p[0], oz = p[1];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { const u = (p[i] - ox) * c + (p[i + 1] - oz) * s, v = -(p[i] - ox) * s + (p[i + 1] - oz) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const good = (u, v, all) => {
      for (const [a, b] of all ? [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]] : [[0, 0], [0, 1], [0, -1]]) {
        const U = u + a * 1.2, V = v + b * 2.5, x = ox + U * c - V * s, z = oz + U * s + V * c;
        if (!inPoly(p, x, z)) return 0;
        for (const q of geo.roadsAt(x, z)) if (q.r.drive ? (q.r.bridge ? q.e < 0.5 : q.e < (q.r.c === 'service' ? 0 : q.r.pave + 0.6)) : q.r.c === 'steps' && q.e < 1) return 0;
        if (all && (geo.edge(p, x, z) < 0.25 || geo.wallDist(x, z, 1) < 0.8 || geo.pad(x, z, 1) || siteAt(x, z, 3))) return 0;
      }
      return 1;
    };
    const list = (f, all) => { const l = []; for (let j = Math.floor((v0 - f) / 16) - 1; j * 16 + f < v1; j++) for (const [m, d] of [[2.5, 1], [13.5, -1]]) for (let i = Math.floor(u0 / W); i * W < u1; i += all ? 1 : 3) { const v = j * 16 + f + m; if (good((i + 0.5) * W, v, all)) l.push([i, v, d]); } return l; };
    let best = 0, n = -1; for (let f = 0; f < 16; f += 2) { const k = list(f, 0).length; if (k > n) { n = k; best = f; } }
    let rows = list(best, 1); const have = new Set(rows.map((r) => r[0] + ',' + r[1])); rows = rows.filter(([i, v]) => have.has(i - 1 + ',' + v) || have.has(i + 1 + ',' + v)); // never one bay alone
    if (rows.length) g = { c, s, ox, oz, rows };
  }
  PARKS.set(key, { n: geo.regions.size, g }); return g;
}
