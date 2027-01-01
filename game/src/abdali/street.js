// The Boulevard: grey stone paving with small lights, the houses on both sides, sails, palms, café seats, the stepped fountain, winter market huts.
import * as T from 'three';
import { across, HOUSES, BAY, WEST, EAST } from './plan.js';
import { floorAt } from '../city/rooms.js';
import { rnd } from './make.js';
import { places, stalls, HALF } from './market.js';
import { side, crown, SAND, PALE, SHADE, UNDER } from './houses.js';

const STEEL = '#8f979c', GLASS = '#dcd3d3'; // GLASS takes a little of the blue-green out of the street side, so it goes with the backs
// a clipped tree crown: a box with soft corners and an uneven skin
export function bush(w, h, d, n = 5) { const g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, v = new T.Vector3(), h3 = (a, b, c) => { const s = Math.sin(a * 91.7 + b * 47.3 + c * 13.1) * 4375.5; return s - Math.floor(s) - 0.5; }, o = rnd() * 9; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const e = h3(Math.round(v.x * 9) + o, Math.round(v.y * 9), Math.round(v.z * 9)), l = v.length(); v.lerp(v.clone().multiplyScalar(0.56 / l), 0.38).multiplyScalar(1 + e * 0.16); p.setXYZ(i, v.x * w, v.y * h, v.z * d); } const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 0.6, u.getY(i) * h * 0.6); g.computeVertexNormals(); return g; }
export function street({ geo, k, fronts, low }) {
  const solid = [], palms = [], seats = [], put = (x, z, r) => solid.push({ x, z, r }), Y = (x, z) => (steps.some((s) => s.has(x, z, 0.5)) ? geo.floor(x, z) : geo.foot(x, z)), steps = geo.mall.steps;

  /* ---------- paving ---------- */
  const NX = low ? 118 : 176, NT = 14, P = (i, j) => { const x = WEST + ((EAST - WEST) * i) / NX, z = across(x, j / NT); return [x, Y(x, Math.min(across(x, 0.985), Math.max(across(x, 0.015), z))) + 0.045, z]; };
  const rows = Array.from({ length: NX + 1 }, (_, i) => Array.from({ length: NT + 1 }, (_, j) => P(i, j)));
  const N = (i, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(NX, i + 1)][j], c = rows[i][Math.max(0, j - 1)], d = rows[i][Math.min(NT, j + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1; return n.map((q) => q / l); };
  // round the stone steps the paving is cut in small pieces, and there is none under the steps
  const fine = (i, j) => i >= 0 && j >= 0 && i < NX && j < NT && steps.some((s) => [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(([a, b]) => s.has(rows[a][b][0], rows[a][b][2], 1.6)));
  const small = (i, j, col) => { const M = 8, d = rows[i][j], c = rows[i + 1][j], a = rows[i][j + 1], b = rows[i + 1][j + 1], mix = (u, v) => [0, 1, 2].map((q) => (d[q] * (1 - u) + c[q] * u) * (1 - v) + (a[q] * (1 - u) + b[q] * u) * v), at = (p, q) => mix(p / M, q / M);
    for (let p = 0; p < M; p++) for (let q = 0; q < M; q++) { const e = at(p, q + 1), f = at(p + 1, q + 1), g = at(p + 1, q), h = at(p, q); if (steps.some((s) => s.has((e[0] + g[0]) / 2, (e[2] + g[2]) / 2, -0.05))) continue; k.quad('pave', e, f, g, h, col, [e, f, g, h].map((o) => [o[0], o[2]])); } };
  const ns = rows.map((r, i) => r.map((_, j) => N(i, j))), uv = (p) => [p[0], p[2]];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NT; j++) { const a = rows[i][j + 1], b = rows[i + 1][j + 1], c = rows[i + 1][j], d = rows[i][j], col = j > 4 && j < 9 ? '#c9c8c6' : '#ffffff'; if (fine(i, j)) { small(i, j, col); continue; } k.quad('pave', a, b, c, d, col, [uv(a), uv(b), uv(c), uv(d)], [ns[i][j + 1], ns[i + 1][j + 1], ns[i + 1][j], ns[i][j]]); }
  const paved = (x, z) => { const i = Math.min(NX - 1, Math.floor(((x - WEST) / (EAST - WEST)) * NX)), u = ((x - WEST) / (EAST - WEST)) * NX - i, z0 = across(x, 0), t = ((z - z0) / (across(x, 1) - z0)) * NT, j = Math.min(NT - 1, Math.floor(t)), v = t - j, a = rows[i][j + 1][1], b = rows[i + 1][j + 1][1], c = rows[i + 1][j][1], d = rows[i][j][1]; return u + v > 1 && v > 1 - u ? Math.max(a + (b - a) * u + (1 - v) * (c - b), a * v * (1 - u) + b * u * v + c * u * (1 - v) + d * (1 - u) * (1 - v)) : Math.max(d + (c - d) * u + v * (a - d), a * v * (1 - u) + b * u * v + c * u * (1 - v) + d * (1 - u) * (1 - v)); }; // the height of the stones themselves
  for (let x = WEST + 4; x < EAST - 3; x += 2.2) for (const t of [0.4, 0.5, 0.6]) { if (rnd() < 0.35) continue; const X = x + rnd(), z = across(X, t + rnd() * 0.05), y = paved(X, z) + 0.006; // a small lamp let into the stone: a steel ring, a pale glass
    k.geo('metal', new T.RingGeometry(0.045, 0.07, 14).rotateX(-Math.PI / 2), '#6d7174', X, y, z); k.geo('glow', new T.CircleGeometry(0.045, 12).rotateX(-Math.PI / 2), '#d8ccae', X, y, z); }

  /* ---------- the houses ---------- */
  for (const o of geo.mine) {
    const type = HOUSES[o.id]; if (!type) continue; const p = o.p, n = p.length, lows = [], by = new Map((o.rooms ?? []).map((r) => [r.edge + ':' + r.k0, r])); for (const r of o.rooms ?? []) floorAt(geo, r);
    for (let a = 0; a < n; a += 2) lows.push(geo.ground(p[a], p[a + 1])); const fl = (o.rooms ?? []).map((r) => r.floor), base = Math.max(...(fl.length ? fl : lows)) + 4.5, top = base + (type === 'stone' ? 4 + 3.5 * 6 : 3.7 * 5), under = Math.min(...lows) - 3;
    geo.floorOf(o); o.top = top; // floorOf() guesses a height the first time it is asked and would write over ours
    crown({ geo, k, o, type, top, low, seed: Math.abs(o.id) % 9973 });
    for (let a = 0; a < n; a += 2) {
      const q = (a + 2) % n, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]), tx = (p[q] - p[a]) / L, tz = (p[q + 1] - p[a + 1]) / L, nx = tz, nz = -tx, yaw = Math.atan2(nx, nz), at = (u, d = 0) => [p[a] + tx * u + nx * d, p[a + 1] + tz * u + nz * d], m = Math.max(1, Math.floor(L / BAY)), c = L / m;
      const W = (mt, u, v, y0, y1, d, col, tuv) => { const A = at(u, d), B = at(v, d); k.wall(mt, A, B, y0, y1, col, tuv); }, box = (mt, u, w, y, h, d, dep, col) => { const [x, z] = at(u, d); k.box(mt, w, h, dep, x, y, z, col, yaw); };
      const main = [...by.keys()].some((s) => s.startsWith(a + ':'));
      if (!main) { // sides and backs. A corner is free for glass when it points outwards and no shops or short wall come next
        const free = (e, w) => { const f = (e + 2) % n, X = p[f] - p[e], Z = p[f + 1] - p[e + 1]; return ![...by.keys()].some((s) => s.startsWith(e + ':')) && Math.hypot(X, Z) > 6 && w * (X * nx + Z * nz) < 0; }; side({ geo, k, id: o.id, type, at, L, yaw, base, top, under, low, open: [free((a + n - 2) % n, -1), free(q, 1)], seed: Math.abs(o.id + a * 131) % 9973 }); continue; }
      for (let i = 0; i < m; i++) {
        const r = by.get(a + ':' + i), u = (i + 0.5) * c, w = r?.w ?? Math.min(6.4, c - 1.15), [mx, mz] = at(u), f = r?.floor ?? geo.foot(...at(u, 0.8)) + 0.05, e = (c - w) / 2;
        // stone columns down into the ground, two shop floors
        for (const s of [-1, 1]) { const x = u + s * (c / 2 - e / 2); box('stoneA', x, e, under, base + (type === 'glass' ? 4 : 3.6) - under, 0.1, 0.35, SAND); }
        W('stoneA', u - w / 2, u + w / 2, under, f, 0, '#9d958a');
        if (r) { fronts.add({ x: mx, y: f, z: mz, yaw, w, kind: r.kind, seed: r.seed, id: r.id }); r.front = true; }
        else { box('dark', u, w, f, 3.4, -0.1, 0.2, '#35312d'); box('louvre', u, w - 0.4, f + 0.05, 3.1, 0.02, 0.06, '#c9beb0'); }
        W('stoneA', u - w / 2, u + w / 2, f + 3.4, base, 0.02, PALE); for (let s = -1; s <= 1; s++) box('louvre', u + s * w * 0.31, w * 0.24, base - 0.95, 0.6, 0.04, 0.06, '#d8d0c6');
        // glass canopy over the door
        { const [x, z] = at(u, 1.05); k.box('glass', w + 0.3, 0.05, 2, x, f + 3.52, z, '#bfe0d6', yaw, -0.08); for (const s of [-1, 1]) { const A = at(u + s * w * 0.4, 0), B = at(u + s * w * 0.4, 2); k.bar('metal', [A[0], f + 3.5, A[1]], [B[0], f + 3.65, B[1]], 0.05, STEEL, 5); k.bar('metal', [A[0], f + 4.4, A[1]], [B[0], f + 3.65, B[1]], 0.02, STEEL, 4); } }
        // second floor: shop windows behind a glass rail
        const h2 = type === 'glass' ? 3.9 : 3.5; fronts.add({ x: mx, y: base, z: mz, yaw, w, kind: 'window', seed: Math.abs(Math.round(mx * 5 + mz)) }); box('stoneA', u, c, base - 0.12, 0.24, 0.35, 0.7, PALE);
        { const A = at(u - c / 2, 0.66), B = at(u + c / 2, 0.66); k.wall('glass', A, B, base + 0.12, base + 1.15, '#7fc4a8'); k.bar('metal', [A[0], base + 1.17, A[1]], [B[0], base + 1.17, B[1]], 0.035, STEEL, 5); }
        const b2 = base + h2; if (type === 'glass') W('stoneA', u - c / 2, u + c / 2, base + 3.3, b2 + 0.1, -0.04, PALE); // no slit to look through above the windows
        if (type === 'glass') {
          W('curtain', u - c / 2, u + c / 2, b2, top, 0.25, GLASS, [[i + 1, 0], [i, 0], [i, (top - b2) / 14.4], [i + 1, (top - b2) / 14.4]]); box('metal', u, c, b2 - 0.1, 0.5, 0.2, 0.5, '#dfe3e2');
          for (let y = b2 + 3.6; y < top - 1; y += 3.6) box('metal', u, c, y, 0.12, 0.6, 0.7, '#e6e9e8'); // light shelves
          box('metal', u - c / 2, 0.28, b2, top - b2 + 0.8, 0.55, 0.7, '#e9ecea'); if (i % 3 === 1) { const A = at(u - c / 2, 0.75), B = at(u + c / 2, 0.75); for (let y = b2; y < top - 7; y += 7.2) { k.bar('metal', [A[0], y, A[1]], [B[0], y + 7.2, B[1]], 0.07, STEEL, 5); k.bar('metal', [B[0], y, B[1]], [A[0], y + 7.2, A[1]], 0.07, STEEL, 5); } }
        } else { // sand stone with brown shutters, stone slats and deep balconies, shifted from floor to floor
          const rowsN = 6, sh = (top - b2 - 0.6) / rowsN; box('stoneA', u, c, b2 - 0.1, 0.4, 0.12, 0.4, PALE);
          for (let j = 0; j < rowsN; j++) { const y = b2 + 0.3 + j * sh, cells = 4, cw = c / cells; for (let s = 0; s < cells; s++) { const v = u - c / 2 + (s + 0.5) * cw, g = (s + i * 4 + j * 2 + (j >> 1)) % 4;
            if (g === 0) { // balcony
              const D = -1.1, l = v - cw / 2, R = v + cw / 2, y1 = y + sh - 0.35, wl = (A, B, y0, yy, m2, col) => k.wall(m2, A, B, y0, yy, col); W('stoneA', l, R, y1, y + sh, 0, SAND); wl(at(l, 0), at(l, D), y, y1, 'stoneA', SHADE); wl(at(R, D), at(R, 0), y, y1, 'stoneA', SHADE); W('curtain', l, R, y, y1, D, '#8fa3a4', [[0.32, 0], [0, 0], [0, 0.24], [0.32, 0.24]]); { const A = at(l, 0), B = at(R, 0), C = at(R, D), E = at(l, D); k.quad('stoneA', [B[0], y, B[1]], [A[0], y, A[1]], [E[0], y, E[1]], [C[0], y, C[1]], SHADE, null, [0, 1, 0]); k.quad('stoneA', [E[0], y1, E[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], UNDER, null, [0, -1, 0]); }
              W('glass', l, R, y, y + 1.1, 0.02, '#8fd0c0');
            } else { W('stoneA', v - cw / 2, v + cw / 2, y, y + sh, 0, SAND); const wd = cw * (g === 2 ? 0.72 : 0.6), mt = g === 2 ? 'slat' : 'louvre'; box(mt, v, wd, y + 0.1, sh - 0.55, 0.04, 0.09, '#ffffff'); }
          } }
          if (i % 4 === 1) for (const s of [-1, 1]) { const x = u + s * c / 2; box('metal', x, 0.18, b2, top - b2 + 1.2, 1.1, 0.18, '#b9c0c4'); for (let j = 0; j <= rowsN; j++) { const y = b2 + 0.3 + j * sh; box('metal', x, 0.12, y, 0.12, 0.55, 1.1, '#b9c0c4'); if (s > 0) box('metal', u, c, y, 0.1, 1.1, 0.1, '#b9c0c4'); } }
        }
      }
      box(type === 'glass' ? 'metal' : 'stoneA', L / 2, L, top - 0.6, 0.7, type === 'glass' ? 0.4 : 0.15, type === 'glass' ? 0.9 : 0.5, type === 'glass' ? '#e3e6e5' : PALE);
      if (type === 'glass') for (let u = 3, i = 0; u < L - 2; u += 2.1, i++) { const h = 0.7 + rnd() * 0.6; if (i % 7 < 3) { box('stoneB', u, 2.1, top - 0.5, 0.6, -1.3, 0.9, '#a7a197'); box('leaf', u, 1.95, top + 0.05, h * 0.8, -1.3, 0.75, '#cfe0b8'); } } // green roof edge
    }
  }

  /* ---------- things in the street ---------- */
  const lampAt = (x, t) => { const z = across(x, t), y = Y(x, z); k.bar('metal', [x, y, z], [x, y + 4.6, z], 0.06, '#54585b', 6, 0.045); k.box('dark', 0.5, 0.1, 0.5, x, y + 4.6, z, '#3b3e40'); k.box('glow', 0.36, 0.05, 0.36, x, y + 4.55, z, '#ffe9c0'); put(x, z, 0.12); };
  const bench = (x, z, yaw) => { const y = Y(x, z); k.box('wood', 2, 0.07, 0.5, x, y + 0.44, z, '#8a5d38', yaw); k.box('stoneB', 1.7, 0.44, 0.36, x, y, z, '#8e8a84', yaw); seats.push({ x, z, yaw, h: 0.51 }); put(x, z, 0.5); };
  const planter = (x, z, w, d, tree) => { const y = Y(x, z), yaw = 0; k.box('stoneB', w, 0.7, d, x, y - 0.15, z, '#9c968d', yaw); k.box('leaf', w - 0.2, 0.35, d - 0.2, x, y + 0.5, z, '#dfeccc', yaw); if (tree) { k.bar('wood', [x, y + 0.5, z], [x, y + 2.5, z], 0.09, '#6a5642', 6); k.geo('leaf', bush(2.2, 1.8, 2.2), '#d3e6ba', x, y + 3.1, z, rnd() * 0.3); } put(x, z, Math.max(w, d) / 2); };
  // café seats in front of a room
  const terraces = []; // for the waiters: the door, and the tables
  const terrace = (r) => {
    const s = Math.sin(r.yaw), c = Math.cos(r.yaw), at = (u, d) => [r.x + c * u + s * d, r.z - s * u + c * d], kinds = ['#2f6f6a', '#efe7d8', '#b0552f'], cloth = kinds[r.seed % 3], T_ = { id: r.id, door: at(r.door, 0.75), tables: [] }; terraces.push(T_);
    for (const [u, d] of [[-r.w / 2 + 0.9 + (r.door < 0 ? 2.6 : 0), 3.6], [r.w / 2 - 0.9 - (r.door > 0 ? 2.6 : 0), 3.6], [0, 5.4]]) { const [x, z] = at(u, d), y = Y(x, z); T_.tables.push([x, z]); k.geo('wood', new T.CylinderGeometry(0.38, 0.38, 0.04, 12), '#7c5636', x, y + 0.74, z); k.bar('dark', [x, y, z], [x, y + 0.74, z], 0.04, '#2a2a2a', 5); put(x, z, 0.4);
      for (const g of [-1, 1]) { const X = x + c * g * 0.78, Z = z - s * g * 0.78, yw = Math.atan2(-c * g, s * g); k.box('wood', 0.46, 0.05, 0.46, X, y + 0.44, Z, '#a1764b', yw); k.box('wood', 0.46, 0.45, 0.05, X - Math.sin(yw) * 0.22, y + 0.5, Z - Math.cos(yw) * 0.22, '#a1764b', yw); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box('dark', 0.04, 0.44, 0.04, X + i * 0.19, y, Z + j * 0.19, '#33302d'); seats.push({ x: X, z: Z, yaw: yw, h: 0.49, of: r.id }); }
      if (d < 5) { k.bar('wood', [x, y, z], [x, y + 2.7, z], 0.035, '#d8c7a8', 6); k.geo('cloth', new T.CylinderGeometry(0.06, 1.45, 0.6, 8, 1, true), cloth, x, y + 2.55, z, Math.PI / 8); } }
    const [x, z] = at(r.door > 0 ? r.w / 2 - 0.2 : -r.w / 2 + 0.2, 2.1), y = Y(x, z); k.box('wood', 0.7, 1.15, 0.06, x, y, z, '#4a3423', r.yaw, -0.12); k.box('dark', 0.58, 0.9, 0.07, x, y + 0.14, z, '#14181a', r.yaw, -0.12); put(x, z, 0.3);
  };
  for (const o of geo.mine) for (const r of o.rooms ?? []) if (/cafe|food|grill|juice|sweets/.test(r.kind)) terrace(r);
  const FOUNT = -2010, MARKET = [-1972, -1926], busy = (x, m = 0) => Math.abs(x - FOUNT) < 13 + m || (x > MARKET[0] - 4 - m && x < MARKET[1] + 4 + m);
  let n = 0;
  for (let x = WEST + 9; x < EAST - 5; x += 9, n++) {
    if (n % 2 === 0) for (const [X, t] of [[x, 0.34], [x + 4, 0.66]]) if (X < MARKET[0] - 4 || X > MARKET[1] + 6) lampAt(X, t); // in the market: further down
    if (busy(x)) continue;
    if (n % 3 === 0) for (const t of [0.35, 0.65]) { const z = across(x + 2, t); palms.push([x + 2, Y(x + 2, z), z, rnd() * 6, 0.85 + rnd() * 0.3]); planter(x + 2, z, 1.5, 1.5); }
    else for (const t of [0.35, 0.65]) { if ([1.5, 4.4].some((e) => steps.some((s) => s.has(x + e, across(x + e, t), 0.6)))) { rnd(); rnd(); continue; } /* the foot of the stone steps stays free; the two numbers are still taken */ planter(x + 1.5, across(x + 1.5, t), 2, 2, true); bench(x + 4.4, across(x + 4.4, t), t < 0.5 ? 0 : Math.PI); }
  }
  // sails on leaning masts
  for (let x = WEST + 30, i = 0; x < EAST - 14; x += 44, i++) {
    const s = i % 2, tz = (t) => across(x, t), g = Y(x, tz(0.5)), m = [x, tz(s ? 0.72 : 0.28)], y = Y(...m); k.bar('metal', [m[0], y, m[1]], [m[0], y + 15, m[1]], 0.24, '#d9dcdc', 10, 0.14); k.geo('metal', new T.CylinderGeometry(0.38, 0.38, 0.25, 12), '#c3c8c9', m[0], y + 11, m[1]); put(...m, 0.3);
    for (const dir of [-1, 1]) { // a twisted cloth from the mast to the other side
      const A = [m[0], y + 13, m[1]], B = [x + dir * 15, g + 5.6, tz(s ? 0.62 : 0.38)], C = [x + dir * 13, g + 10.5, tz(s ? 0.12 : 0.88)], M = 8, pt = (u, v) => { const e = [A[0] * (1 - u) + (B[0] * (1 - v) + C[0] * v) * u, 0, A[2] * (1 - u) + (B[2] * (1 - v) + C[2] * v) * u]; e[1] = A[1] * (1 - u) + (B[1] * (1 - v) + C[1] * v) * u - Math.sin(Math.PI * u) * 1.5 - Math.sin(Math.PI * v) * u * 0.9; const pull = Math.sin(Math.PI * v) * u * 1.6; e[0] -= dir * pull; return e; };
      for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) { const q = [pt(a / M, b / M), pt((a + 1) / M, b / M), pt((a + 1) / M, (b + 1) / M), pt(a / M, (b + 1) / M)]; k.quad('sail', ...(dir > 0 === !s ? q : q.reverse()), '#f4f0e6'); }
      k.bar('metal', A, [m[0], y + 14.8, m[1]], 0.03, STEEL, 4); for (const e of [B, C]) { const gy = Y(e[0], e[2]); if (e === B) { k.bar('metal', [e[0], gy, e[2]], [e[0], e[1] + 0.3, e[2]], 0.1, '#d9dcdc', 8); put(e[0], e[2], 0.15); } }
    }
  }
  // the stepped fountain: dark stone steps with water running down, jets in the floor
  const jets = []; { const x = FOUNT, z = across(x, 0.2), y = Y(x, across(x, 0.36)); for (let i = 0; i < 6; i++) { const w = 13 - i * 0.7, h = 0.38 * (i + 1); k.box('stoneB', w, h, 0.62, x, y, z + 2.2 - i * 0.6, '#5d5650'); k.wall('water', [x + w / 2 - 1.4, z + 2.52 - i * 0.6], [x - w / 2 + 1.4, z + 2.52 - i * 0.6], y + h - 0.38, y + h + 0.01, '#fff'); k.quad('water', [x - w / 2 + 1.4, y + h + 0.012, z + 2.52 - i * 0.6], [x + w / 2 - 1.4, y + h + 0.012, z + 2.52 - i * 0.6], [x + w / 2 - 1.4, y + h + 0.012, z + 1.9 - i * 0.6], [x - w / 2 + 1.4, y + h + 0.012, z + 1.9 - i * 0.6], '#fff'); }
    for (const s of [-1, 1]) { k.box('stoneA', 0.6, 2.9, 4.4, x + s * 6.8, y - 0.3, z + 0.6, SAND); k.bar('metal', [x + s * 6.8, y + 3.4, z - 1.5], [x + s * 6.8, y + 3.4, z + 2.7], 0.04, STEEL, 5); } for (let i = -6; i <= 6; i += 0.8) put(x + i, z + 0.8, 1.8);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const X = x - 4 + i * 2, Z = across(x, 0.42) + j * 1.7; jets.push([X, Y(X, Z), Z]); k.geo('metal', new T.CylinderGeometry(0.14, 0.14, 0.03, 10), '#6d7275', X, Y(X, Z) + 0.06, Z); } }
  // the winter market: market.js. The stalls look for a place that is free of masts, lamps and tables; the lamps of this part stand in the gaps between them
  const list = places({ across, from: MARKET[0], to: MARKET[1], taken: solid }), { huts, hot } = stalls({ k, list, Y, put: (x, z, r, i) => solid.push({ x, z, r, stall: i }), low });
  for (const t of [0.34, 0.66]) { let was = -1e9; for (let x = MARKET[0] - 3; x <= MARKET[1] + 5; x += 0.25) { const z = across(x, t); if (x - was > 13 && list.every((s) => s.t < 0.5 !== t < 0.5 || Math.abs(s.x - x) > HALF[0] + 0.7) && solid.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 0.6)) { lampAt(x, t); was = x; } } }
  // strings of small lamps from side to side
  for (let x = MARKET[0] - 2; x < MARKET[1] + 6; x += 6) { const A = across(x, 0.03), B = across(x + 3, 0.97), y0 = Y(x, A) + 7, y1 = Y(x, B) + 8; let was = null; for (let i = 0; i <= 18; i++) { const t = i / 18, q = [x + 3 * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * 1.7, A + (B - A) * t]; if (was) k.bar('dark', was, q, 0.012, '#222', 3); k.box('glow', 0.09, 0.12, 0.09, q[0], q[1] - 0.14, q[2], '#ffe2a0'); was = q; } }
  // the height of the stones, for the feet beside the steps: the ground under them has a ledge there that nobody sees
  const stones = (x, z) => { const e = ((x - WEST) / (EAST - WEST)) * NX, i = Math.max(0, Math.min(NX - 1, Math.floor(e))), u = e - i, z0 = across(x, 0), f = ((z - z0) / (across(x, 1) - z0)) * NT, j = Math.max(0, Math.min(NT - 1, Math.floor(f))), v = f - j, a = rows[i][j + 1][1], b = rows[i + 1][j + 1][1], c = rows[i + 1][j][1], d = rows[i][j][1]; return u + v > 1 ? b + (1 - u) * (a - b) + (1 - v) * (c - b) : d + u * (c - d) + v * (a - d); };
  return { solid, palms, terraces, seats, jets, huts, hot, stones };
}
