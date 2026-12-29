// Builds the 3D shape of one square of the city, away from the page so that walking never stutters.
import { DataUtils, ShapeUtils, Vector2 } from 'three';
import { Geo, hash, inPoly } from './geo.js';
import { Space, rim } from './space.js';
import { streetSurface, streetLines, KERB } from './streets.js';
let geo, ready;
const FH = 3.4; // floor height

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
  const step = detail ? 5 : 25,
    N = S / step,
    gp = [],
    gk = [],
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
      gp.push(x - X, y, z - Z);
      let k = 0;
      for (const p of areas) if (inPoly(p.p, x, z)) k = p.c;
      gk.push(k === 1 ? 1 : k === 2 || k === 3 ? 0.62 : 0, k === 6 ? 2.2 : k === 4 ? 1 : 0, k === 5 ? 1 : 0, k === 7 ? 1 : 0);
    }
  if (!detail) for (let b = 0; b < N; b++)
    for (let a = 0; a < N; a++) {
      const q = b * (N + 1) + a;
      gi.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
    }
  const land = new Buf({ position: 3, kind: 4, ao: 1 });
  land.a.position.v = gp;
  land.a.kind.v = gk;
  land.a.ao.v = gk.filter((_, q) => q % 4 === 0).fill(1);
  land.i = gi;

  // ---------- streets ----------
  const road = new Buf({ position: 3, r: 4 }), // r: metres from the edge, cobbles, 0 street 7 path 9 steps, width
    paint = new Buf({ position: 3, r: 4 }), // painted lines, see streets.js
    pave = new Buf({ position: 3, r: 4, ao: 1 }), // r: across, along, 0 top 1 kerb 2 skirt, painted
    inst = { minaret: [], mdome: [], bush: [], rock: [], lotcar: [], lamp: [], pole: [], tree: [], cypress: [], car: [], tank: [], dish: [], solar: [], palm: [], blue: [], noentry: [] },
    wire = [], // overhead wires, as pairs of points
    rail_ = new Buf({ position: 3, uv: 2 }), // iron railings on top of walls
    wall = new Buf({ position: 3, normal: 3, fa: 4, fb: 4, fg: 4 }), // see facade.js
    extra = new Buf({ position: 3, normal: 3, color: 3 }),
    space = new Space(),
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
    streetSurface({ geo, X, Z, S, areas, road, pave, land, ledge: (a, b, low, up) => {
      if (Math.hypot(a.x - b.x, a.z - b.z) < 0.02 || Math.max(up(a) - low(a), up(b) - low(b)) < 0.12) return;
      const [ax, az] = uphill(a), [bx, bz] = uphill(b);
      if ((b.x - a.x) * az - (b.z - a.z) * ax > 0) return void put(b, bx, bz, a, ax, az); put(a, ax, az, b, bx, bz);
      function put(a, ax, az, b, bx, bz) {
        const alongZ = Math.abs(ax + bx) > Math.abs(az + bz);
        const P = (v, nx, ny, nz, d, y, gx, gz, t) => { wall.a.position.v.push(v.x + gx * d - X, y, v.z + gz * d - Z); wall.a.normal.v.push(nx, ny, nz); wall.a.fa.v.push(alongZ ? v.z : v.x, t, 60, 1.72); wall.a.fb.v.push(0.31, 9, 0, 1); wall.a.fg.v.push(-99, -99, 0, 1); return wall.n++; };
        const Q = (...q) => wall.i.push(q[0], q[1], q[2], q[0], q[2], q[3]), ca = 0.16 * Math.min(1, a.w * 2), cb = 0.16 * Math.min(1, b.w * 2), H = up(a), K = up(b), h = low(a), k = low(b);
        Q(P(a, -ax, 0, -az, 0, h - 0.25, ax, az, -0.25), P(a, -ax, 0, -az, 0, H + ca, ax, az, H + ca - h), P(b, -bx, 0, -bz, 0, K + cb, bx, bz, K + cb - k), P(b, -bx, 0, -bz, 0, k - 0.25, bx, bz, -0.25));
        Q(P(a, 0, 1, 0, 0, H + ca, ax, az, 0.5), P(a, 0, 1, 0, 0.42, H - 0.04, ax, az, 0.84), P(b, 0, 1, 0, 0.42, K - 0.04, bx, bz, 0.84), P(b, 0, 1, 0, 0, K + cb, bx, bz, 0.5));
      }
    } });
    for (let p = Math.floor(X / 17) - 1; p <= Math.ceil((X + S) / 17); p++) for (let q = Math.floor(Z / 17) - 1; q <= Math.ceil((Z + S) / 17); q++) {
      const s = geo.stair(p, q);
      if (!s || !inCell(s.x, s.z)) continue;
      const h = s.up - s.lo + 0.18, n = Math.max(4, Math.ceil(h / 0.18)), d = s.run / n, yaw = Math.atan2(s.dx, s.dz);
      for (let k = 0; k < n; k++) boxAt(extra, s.x + s.dx * (k + 0.5) * d, s.lo - 0.4, s.z + s.dz * (k + 0.5) * d, 1.5, 0.4 + h * (1 - k / n) - 0.1, d, yaw, k % 2 ? [0.46, 0.42, 0.35] : [0.34, 0.31, 0.26], X, Z);
      space.take({ k: 'stairs', x: s.x + s.dx * (s.run / 2 + 0.4), z: s.z + s.dz * (s.run / 2 + 0.4), w: 0.75, d: s.run / 2 + 0.4, t: yaw, y0: s.lo - 0.3, y1: s.up + 2 });
    }
  }
  const seen = new Set(),
    roads = [];
  for (const r of regs)
    for (const o of r.roads)
      if (!seen.has(o.key) && boxHit(o.p, X - 12, Z - 12, S + 24)) {
        seen.add(o.key);
        roads.push(o);
      }
  const vtx = (b, x, y, z, ...r) => {
    b.a.position.v.push(x - X, y, z - Z);
    b.a.r.v.push(...r);
    return b.n++;
  };
  const RK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, living_street: 1, unclassified: 1 };
  for (const o of roads) {
    if (!detail && (RK[o.c] ?? 0) < 2) continue;
    const P = resample(o.p, detail ? 3 : 14),
      n = P.length,
      hw = o.w / 2,
      kind = o.c === 'steps' ? 9 : o.drive ? (geo.meta.names[o.n]?.[1] === 'Rainbow Street' ? 8 : (RK[o.c] ?? 0)) : 7,
      lift = kind === 7 || kind === 9 ? 0.05 : 0.02 + (RK[o.c] ?? 0) * 0.008;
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
    let prev = null;
    // close up, the streets themselves come from streets.js; here only bridges and paths
    if (!detail || o.bridge || !o.drive) for (let k = 0; k < n; k++) {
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
        const x = q.x + q.nx * hw * c,
          z = q.z + q.nz * hw * c,
          y = o.bridge ? deck(q.s) : geo.ground(x, z) + lift + beside + (detail ? 0 : 0.25);
        row.push(o.drive ? vtx(road, x, y, z, detail ? Math.abs(c) * hw - hw : -2, cob, 0, o.w) : vtx(road, x, y, z, c * hw, q.s, kind, o.w));
      }
      if (prev && inCell((q.x + P[k - 1].x) / 2, (q.z + P[k - 1].z) / 2)) for (let c = 0; c + 1 < row.length; c++) quad(road, prev[c], prev[c + 1], row[c + 1], row[c]);
      if (o.bridge && detail && prev && k) {
        const A = P[k - 1],
          ya = deck(A.s),
          yb = deck(q.s);
        for (const s of [-1, 1]) {
          const e = [A.x + A.nx * hw * s, A.z + A.nz * hw * s, q.x + q.nx * hw * s, q.z + q.nz * hw * s];
          slab(extra, e[0], e[1], e[2], e[3], ya - 1.1, yb - 1.1, 2, 0.3, [0.72, 0.7, 0.66], X, Z);
        }
        if (k % 8 === 0 && ya - geo.hill(q.x, q.z) > 3) boxAt(extra, q.x, geo.hill(q.x, q.z) - 1, q.z, 1.2, yb - geo.hill(q.x, q.z), 1.2, 0, [0.66, 0.65, 0.62], X, Z);
      }
      prev = row;
    }
    if (detail && !o.bridge && o.drive) streetLines({ geo, X, Z, inCell, P, o, rank: cob ? 0 : (RK[o.c] ?? 0), paint });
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
            inst.car.push(x - X, geo.ground(x, z) + 0.04, z - Z, yaw + (s > 0 || o.one ? 0 : Math.PI) + (R(7) - 0.5) * 0.06, Math.floor(R(8) * 1000), Math.atan2(geo.hill(B.x, B.z) - geo.hill(A.x, A.z), B.s - A.s));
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
            if ([1, 3, 6].some((d) => geo.inside(bx(hw + pw + d), bz(hw + pw + d))?.shop)) gap = 1; // shops stay open to the street
            if (!gap) {
              const d = hw + pw + 0.12,
                hgt = (house ? 1.1 : 0.45) + hash(o.id, Math.floor(A.s / 22), s) * (house ? 1.1 : 0.35),
                e = [A.x + A.nx * d * s, A.z + A.nz * d * s, B.x + B.nx * d * s, B.z + B.nz * d * s];
              if ((house || hash(o.id, Math.floor(A.s / 22), 51 + s) < 0.75) && geo.street(e[0], e[1]).p > 0.03 && geo.street(e[2], e[3]).p > 0.03 && [0, 0.33, 0.67, 1].every((t) => geo.wallDist(e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t, 0.5) > 0.4)) {
                const iron = house && hash(o.id, Math.floor(A.s / 22), 77) < 0.42, tallw = iron ? Math.min(hgt, 1.25) : hgt;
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
                if (R(11) < (house ? 0.3 : 0.12)) (R(12) < 0.25 ? inst.cypress : inst.tree).push(bx(hw + pw + 1.8) - X, geo.ground(bx(hw + pw + 1.8), bz(hw + pw + 1.8)) - 0.1, bz(hw + pw + 1.8) - Z, R(13) * 6.28, 0.5 + R(14) * 0.6);
              }
            }
          }
        }
      }
    }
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
    return space.take(o);
  }
  // the ground along a wall, in pieces of up to 3 windows, so that the wall knows where it goes into the hill
  function along(x0, z0, tx, tz, len, y0) {
    const n = Math.max(1, Math.floor(len / 3.3 + 0.5)), w = len / n, o = [], at = (u) => (detail ? geo.ground(x0 + tx * u, z0 + tz * u) : geo.hill(x0 + tx * u, z0 + tz * u)) - y0;
    for (let k = 0, ga = at(0); k < n; ) { const m = detail ? Math.min(n - k, 3) : n, ua = k * w, ub = (k + m) * w, gb = at(ub); let up = 0; for (let s = 1; s < (detail ? 12 : 2); s++) { const f = s / (detail ? 12 : 2); up = Math.max(up, at(ua + (ub - ua) * f) - ga - (gb - ga) * f); } o.push([ua, ub, ga + up, gb + up]); ga = gb; k += m; }
    return o;
  }
  function house(b) {
    const p = b.p,
      n = p.length,
      H = (s) => hash(b.id, s),
      seed = H(1);
    const { y: yy0, lo, top: topY } = geo.floorOf(b), y0 = yy0, top = topY, bot = lo - 0.6, q0 = (b.door + 2) % n, ax = p[q0] - p[b.door], az = p[q0 + 1] - p[b.door + 1],
      open = b.style === 7;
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
          shop = b.shop && front && len > 2.6 ? 1 : 0,
          st = shared || len < 1.7 ? 8 : b.style;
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
        const steps = [];
        if (shop && detail && st === b.style) {
          const c = Math.max(1, Math.floor(len / 3.3 + 0.5)), w = len / c;
          for (let k = 0; k < c; k++) {
            const g = (u) => geo.foot(x0 + tx * u + nx * 0.7, z0 + tz * u + nz * 0.7), a = Math.min(g((k + 0.15) * w), g((k + 0.5) * w), g((k + 0.85) * w)) + 0.06,
              yb = Math.max(a, y0 - 3.2), blind = yb > y0 + 0.75, yt = blind ? y0 + FH : Math.max(y0 + FH, yb + FH);
            steps.push(blind ? null : yb);
            const G0 = g(k * w) - 0.02, G1 = g((k + 1) * w) - 0.02;
            const P = (u0, u1, lo, hi, base, l, t, sh, sd, sty) => {
              const o = wall.n;
              for (const [u, v] of [[k * w, u0], [(k + 1) * w, u1]]) for (const y of [lo, hi]) {
                wall.a.position.v.push(x0 + tx * u - X, y, z0 + tz * u - Z); wall.a.normal.v.push(nx, 0, nz); wall.a.fa.v.push(v, y - base, l, t - base); wall.a.fb.v.push(sd, sty, sh, b.floors); wall.a.fg.v.push(G0 - base, G1 - base, u0, u1); wall.n++;
              }
              wall.i.push(o, o + 1, o + 3, o, o + 3, o + 2);
            };
            P(0, w, bot, yt, yb, w, yt + 4, blind ? 0 : 1, (seed + hash(b.id, (a * 10) | 0, k + 5) * 0.37) % 1, blind ? 8 : st);
            if (top > yt + 0.05) P(k * w, (k + 1) * w, yt, top, y0, len, top, 0, seed, st);
          }
        } else for (const [ua, ub, ga, gb] of along(x0, z0, tx, tz, len, y0)) face(wall, x0 + tx * ua, z0 + tz * ua, x0 + tx * ub, z0 + tz * ub, bot, top, y0, nx, nz, len, seed, st < 2 && detail && e > 16 && H(16) < 0.5 ? st + 0.3 : st, shop || door - 1, b.floors, X, Z, [ga, gb, ua, ub]); // +0.3: a plain side wall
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
                const [cx, cz] = at(u, 0.6),
                  y = y0 + f * FH;
                if (y < geo.ground(cx, cz) + 1.9) continue; // the hill is here
                if (!fits('balcony', cx, cz, bw * 0.46, 0.62, Math.atan2(nx, nz), y - 0.16, y + 1.1, b)) continue;
                boxAt(extra, cx, y - 0.16, cz, bw * 0.92, 0.16, 1.25, Math.atan2(nx, nz), tint, X, Z);
                const closed = b.style < 2 && b.floors > 2 && hash(b.id, a, c + 40) < 0.42, roofed = closed || (f === b.floors - 1 && H(12) < 0.5),
                  tw = Math.atan2(nx, nz), solid = closed || H(9) < 0.5;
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
                if (hash(b.id, a * 31 + c, f + 50) < 0.16) {
                  const [cx, cz] = at(u + bw * 0.5, 0.2);
                  if (y0 + f * FH < geo.ground(cx, cz) + 1.5) continue;
                  if (!fits('cooler', cx, cz, 0.39, 0.17, Math.atan2(nx, nz), y0 + f * FH + 0.35, y0 + f * FH + 0.9, b)) continue;
                  boxAt(extra, cx, y0 + f * FH + 0.35, cz, 0.72, 0.55, 0.32, Math.atan2(nx, nz), [0.86, 0.86, 0.84], X, Z);
                  boxAt(extra, cx + nx * 0.165, y0 + f * FH + 0.42, cz + nz * 0.165, 0.42, 0.41, 0.01, Math.atan2(nx, nz), [0.2, 0.2, 0.21], X, Z);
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
              const C = [[0.55, 0.12, 0.1], [0.1, 0.32, 0.22], [0.12, 0.2, 0.42], [0.75, 0.68, 0.5], [0.4, 0.13, 0.22]][Math.floor(hash(b.id, a, c + 9) * 5)];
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
    // a tree grows as wide as the space it has: s wide, h high
    each('tree', (x, y, z, t, s) => {
      const q = geo.street(x, z), h = Math.max(s, q.d < 2.6 ? 0.92 : 0.6);
      if (q.d < 0.2) return null;
      const w = Math.min(s, (geo.wallDist(x, z, 3.4) - 0.15) / 2.45, h * 1.25);
      if (w < 0.42) return null;
      for (const f of [1, 0.75, 0.55]) {
        const v = w * f;
        if (v < 0.42) break;
        if (space.take({ k: 'tree', x, z, w: 1.75 * v, d: 1.75 * v, t: 0, y0: y + 2.7 * h, y1: y + 6.6 * h })) { if (!space.take({ k: 'trunk', x, z, w: 0.18, d: 0.18, t: 0, y0: y, y1: y + 2.6 * h })) return null; return [v, h]; }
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
      const flat = areas.filter((a) => a.c > 3), other = (x, z) => flat.some((a) => inPoly(a.p, x, z)), D = 15;
      for (let a = 0; a < S; a += D) for (let b = 0; b < S; b += D) {
        const u = hash(X + a, Z + b, 71), x = X + a + u * D, z = Z + b + hash(X + a, Z + b, 72) * D;
        if (u > 0.6 || !inCell(x, z)) continue;
        const n = geo.roadsAt(x, z), q = geo.street(x, z, n);
        if (q.p < 2.8 || q.p > 13 || geo.wallDist(x, z, 4.5) < 4.4 || other(x, z)) continue;
        const nr = n.filter((r) => r.r.drive).sort((e, f) => e.e - f.e)[0];
        if (!nr) continue;
        const face = Math.atan2(nr.x - x, nr.z - z), rx = Math.cos(face), rz = -Math.sin(face), many = 2 + Math.floor(hash(X + a, Z + b, 73) * 5);
        for (let k = 0; k < many; k++) {
          const v = hash(X + a, Z + b, 80 + k), cx = x + rx * k * 2.75, cz = z + rz * k * 2.75, t = face + (v < 0.4 ? Math.PI : 0) + (v - 0.5) * 0.16, s = Math.sin(t), c = Math.cos(t),
            h = [[0, 2], [0, -2], [0.8, 0], [-0.8, 0]].map(([p, r]) => geo.ground(cx + c * p + s * r, cz - s * p + c * r)), o = { k: 'car', x: cx, z: cz, w: 1.05, d: 2.45, t, y0: Math.min(...h), y1: Math.max(...h) + 1.9 };
          if (v > 0.86) continue; // a free space
          if (!inCell(cx, cz) || Math.abs(h[2] - h[3]) > 0.16 || Math.abs(h[0] - h[1]) > 0.7 || other(cx, cz) || !rim(o).every(([p, r]) => geo.street(p, r).p > 0.3 && geo.wallDist(p, r, 0.6) > 0.5) || !space.take(o)) break;
          inst.lotcar.push(cx - X, (h[0] + h[1]) / 2 + 0.02, cz - Z, t, Math.floor(v * 1000), Math.atan2(h[0] - h[1], 4));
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
        const w = geo.wallDist(x, z, 1.8);
        if (w < 0.8 * s + 0.65 || other(x, z)) continue;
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
  const wires = new Float32Array(wire);
  T.push(wires.buffer);
  const out = { i, j, detail, wires, rail: rail_.out(T), space: data.dbg ? space.all : undefined, ground: land.out(T, { half: 'kind' }), paint: paint.out(T), road: road.out(T), pave: pave.out(T), wall: wall.out(T, { pos: true, half: 'fg' }), roof: roof.out(T, { pos: true, half: 'r' }), extra: extra.out(T), inst: {} };
  for (const k in inst) {
    out.inst[k] = new Float32Array(inst[k]);
    T.push(out.inst[k].buffer);
  }
  return [out, T];
}

/* ---------- helpers ---------- */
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
    light = [0.88, 0.84, 0.74];
  for (let k = 0; k < n; k++) {
    const f = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t],
      p = f(k / n),
      q = f((k + 1) / n),
      cc = k % 2 ? col : light;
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
    geo = new Geo(data.open);
    ready = geo.open();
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
