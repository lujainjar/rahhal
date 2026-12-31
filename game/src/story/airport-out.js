// Outside the arrivals hall: kerb, road with cars that drive past and stop for people, taxis in a row, car park, palms, and land that goes on into low hills and haze.
import * as T from 'three';
import { BED, BEDS, BENCHES, CROSS, DROP, GATE, HALL, LOT, LOTCARS, PITS, POSTS, ROAD, TAXI, TAXIS, TROLLEYS } from './airport-plan.js';
import { box, join, rod, seeded, slab, turned } from './airport-make.js';
import { trolley } from './airport-hall.js';
import { rough } from '../city/rough.js';
import { tint } from '../city/cars.js';

const PI = Math.PI, TAU = PI * 2;
// land from r0 out to r1: flat close by, low hills from about 900 m on that sink into the haze. Never an edge that you can see
export function land(r0, r1, low, { near = 900, square = true, seed = 0 } = {}) {
  const N = low ? 80 : 144, K = low ? 18 : 30, p = [], u = [], ix = [];
  for (let k = 0; k <= K; k++) { const f = k / K, r = r0 * (r1 / r0) ** f; for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), q = square ? 1 / Math.max(Math.abs(c), Math.abs(s)) : 1, m = q + (1 - q) * Math.min(1, f * 4), x = c * r * m, z = s * r * m, d = Math.hypot(x, z), g = a + seed;
    const wave = 0.55 + 0.25 * Math.sin(g * 3 + 1) + 0.17 * Math.sin(g * 7 + 2 + d * 0.0011) + 0.09 * Math.sin(g * 17 + d * 0.002) + 0.05 * Math.sin(g * 41), h = T.MathUtils.smoothstep(d, near, near + 700) * 16 * (0.5 + 0.5 * Math.sin(g * 5 + d * 0.004)) + T.MathUtils.smoothstep(d, 1300, 3000) * 105 * Math.max(0.12, wave) * (1 - 0.6 * T.MathUtils.smoothstep(d, 3300, r1));
    p.push(x, -0.06 + h, z); u.push(x / 40, -z / 40); if (k < K && i < N) { const b = k * (N + 1) + i; ix.push(b, b + N + 1, b + 1, b + 1, b + N + 1, b + N + 2); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); if (g.index.count) { g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } } return g;
}

// dry ground: pale earth with soft light and dark patches. It repeats without a seam
export const dust = (canvas) => { const t = canvas(256, 256, (g) => { const d = g.createImageData(256, 256), r = seeded(5), W = [...Array(26)].map((_, i) => [Math.round((r() - 0.5) * (4 + i)), Math.round((r() - 0.5) * (4 + i)), r() * TAU, 1 / (1 + i * 0.12)]); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let s = 0; for (const [a, b, p, k] of W) s += k * Math.sin(((a * x + b * y) / 256) * TAU + p); const v = 1 + s * 0.022 + (r() - 0.5) * 0.1, i = (y * 256 + x) * 4; d.data[i] = 186 * v; d.data[i + 1] = 165 * v; d.data[i + 2] = 135 * v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

export function buildOutside({ hall, keep, low, mat, tex, canvas, city, grow, moving, metal, people, movers }) {
  const across = new T.Group(); hall.add(across); // what stands on the far side of the road
  const add = (g, m, sh = false) => { const o = new T.Mesh(keep(g), m); o.castShadow = sh; o.receiveShadow = true; hall.add(o); return o; }, rnd = seeded(11), W = HALL.x, E = 700;
  /* ---------- the ground. It has a hole under the hall: there lies the mirror of the floor ---------- */
  const R = 300, sand = mat('#ffffff', 1, { map: dust(canvas) }), y = -0.06; add(join([slab(-R, -W, -R, R, y, 40), slab(W, R, -R, R, y, 40), slab(-W, W, -R, HALL.back, y, 40), slab(-W, W, HALL.front, R, y, 40)]), sand); add(land(R, 6200, low), sand);
  const asphalt = mat('#8d8b88', 0.95, { map: tex('asphalt_d', 1, 1), normalMap: tex('asphalt_n', 1, 1, false) }); add(join([slab(-E, E, ROAD[0], ROAD[1], 0.01), slab(-LOT.x, GATE[1] + 4, 42, LOT.z1, 0.015), slab(GATE[0], GATE[1], ROAD[1], 42, 0.013)]), asphalt);
  const tiles = mat('#d8cfc2', 0.7, { map: tex('walk_d', 1, 1), normalMap: tex('walk_n', 1, 1, false) }), T0 = 0.15; add(join([slab(-E, E, HALL.front, ROAD[0], T0), slab(-E, -W, -60, HALL.front, T0), slab(W, E, -60, HALL.front, T0), slab(-W, W, -60, HALL.back, T0), slab(-E, GATE[0], ROAD[1], 42, T0), slab(GATE[1], E, ROAD[1], 42, T0)]), tiles);
  const S = [], P = [], kerb = '#b9b2a5'; S.push(box(2 * E, 0.24, 0.3, 0, 0.05, ROAD[0] - 0.1, kerb), box(E + GATE[0], 0.24, 0.3, (GATE[0] - E) / 2, 0.05, ROAD[1] + 0.1, kerb), box(E - GATE[1], 0.24, 0.3, (GATE[1] + E) / 2, 0.05, ROAD[1] + 0.1, kerb), box(E + GATE[0], 0.24, 0.3, (GATE[0] - E) / 2, 0.05, 41.9, kerb), box(E - GATE[1], 0.24, 0.3, (GATE[1] + E) / 2, 0.05, 41.9, kerb));
  { const x0 = -LOT.x, x1 = GATE[1] + 4, z1 = LOT.z1; S.push(box(0.3, 0.24, z1 - 42, x0, 0.03, (42 + z1) / 2, kerb), box(0.3, 0.24, z1 - 42, x1, 0.03, (42 + z1) / 2, kerb), box(x1 - x0 + 0.3, 0.24, 0.3, (x0 + x1) / 2, 0.03, z1, kerb)); } // round the car park
  /* ---------- paint on the road ---------- */
  for (let i = 0; i < 8; i++) P.push(box(0.55, 0.01, 14, CROSS.x - CROSS.w / 2 + 0.5 + i * 1.09, 0.022, 22.5, '#efece4')); const zebra = (x) => Math.abs(x - CROSS.x) < CROSS.w / 2 + 3.4;
  for (let x = -E + 2; x < E; x += 7) for (const z of [21.2, 24.9]) if (!zebra(x)) P.push(box(2.6, 0.01, 0.13, x, 0.022, z, '#efece4')); for (const [a, b] of [[-E, CROSS.x - CROSS.w / 2 - 1], [CROSS.x + CROSS.w / 2 + 1, E]]) P.push(box(b - a, 0.01, 0.12, (a + b) / 2, 0.022, 17.7, '#e7b52c')); P.push(box(0.35, 0.01, 11.6, CROSS.x + CROSS.w / 2 + 1.7, 0.022, 23.8, '#efece4')); // where cars stop
  for (const [z, d] of [[50, 5], [61, 5], [66.2, 5], [77.4, 5]]) for (let x = -58.5; x <= 58.6; x += 3) P.push(box(0.1, 0.01, d, x, 0.026, z, '#e6e3da')); add(join(P), mat('#ffffff', 0.7, { vertexColors: true }));
  /* ---------- posts, benches, trolleys, lamps ---------- */
  const M = []; for (const x of POSTS) M.push(rod(0.055, 0.055, 0.85, 10, x, 0.13, 14.3, '#a4abaf'), rod(0.058, 0.058, 0.06, 10, x, 0.86, 14.3, '#e7b52c')); for (const [x, z] of BENCHES) { S.push(...[-0.2, -0.05, 0.1, 0.25].map((d) => box(3.3, 0.05, 0.12, x, 0.62, z - 0.03 + d, '#8a6442'))); for (const s of [-1.3, 1.3]) M.push(box(0.08, 0.46, 0.5, x + s, 0.38, z, '#5d656a')); } for (const [x, z, r] of TROLLEYS) if (z > HALL.front) M.push(...turned(trolley(), r, x, T0, z));
  for (const z of [55.5, 71.8]) for (let x = -48; x <= 48; x += 32) M.push(rod(0.07, 0.13, 9, 8, x, 0, z, '#8b9296'), box(3.4, 0.08, 0.1, x, 9, z, '#8b9296'), ...[-1.6, 1.6].map((s) => box(0.7, 0.1, 0.3, x + s, 8.98, z, '#c9cdd0'))); for (let x = -189; x <= 189; x += 27) M.push(rod(0.08, 0.14, 8, 8, x, 0.13, 31.2, '#8b9296'), box(0.1, 0.09, 2.6, x, 8.1, 30, '#8b9296'), box(0.32, 0.1, 0.7, x, 8.06, 28.6, '#c9cdd0'));
  add(join(S), mat('#ffffff', 0.85, { vertexColors: true }), true); add(join(M), metal, true);
  /* ---------- palms and low plants, only on the far side of the road. On the paving they stand in beds of earth with a kerb ---------- */
  { const l = [], bed = (x, z, hw, hl, y, t) => l.push(box(2 * hw, 0.05, 2 * hl, x, y, z, '#6b563f'), ...[-1, 1].flatMap((s) => [box(2 * hw, 0.3, t, x, y - 0.05, z + s * (hl - t / 2), '#c2bbae'), box(t, 0.3, 2 * hl - 2 * t, x + s * (hw - t / 2), y - 0.05, z, '#c2bbae')])); for (const x of BEDS) bed(x, BED.z, BED.hw, BED.hl, 0.2, 0.2); for (const [x, z] of PITS) bed(x, z, 0.45, 0.45, 0.1, 0.1);
    const o = new T.Mesh(keep(join(l)), mat('#ffffff', 0.95, { vertexColors: true })); o.receiveShadow = true; across.add(o); }
  const palms = [], bush = []; for (const x of BEDS) palms.push([x + (rnd() - 0.5) * 3, BED.z + (rnd() - 0.5), 0.95 + rnd() * 0.3, 0.16]); for (const [x, z] of PITS) palms.push([x, z, 0.85 + rnd() * 0.25, 0.06]); grow('palm', palms, across, !low);
  for (const x of BEDS) for (const u of low ? [-3.4, 3.2] : [-4.2, -2.3, 2.2, 4.1]) bush.push([x + u + (rnd() - 0.5) * 0.7, BED.z + (rnd() - 0.5) * 2, 0.55 + rnd() * 0.4, 0.16]); for (let i = 0; i < (low ? 30 : 70); i++) { const a = rnd() * TAU, d = 110 + rnd() * 190, z = Math.sin(a) * d; if (z > 88 || z < -70) bush.push([Math.cos(a) * d * 1.3, z, 0.5 + rnd() * 0.8, -0.1]); } grow('bush', bush, across, false); const stone = []; for (let i = 0; i < (low ? 24 : 60); i++) stone.push([(rnd() - 0.5) * 500, 90 + rnd() * 160, 0.6 + rnd() * 1.4, -0.12]); grow('rock', stone, across, false);

  /* ---------- cars ---------- */
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), P3 = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), col = new T.Color(), COL = ['#e9eaea', '#d8dadb', '#8d9296', '#54595e', '#23262a', '#f1f1ee', '#7c1f22', '#27406b', '#b9ad97', '#c3c6c8'];
  const put = (o, i, x, z, yaw, h = 0.01) => o.setMatrixAt(i, M4.compose(P3.set(x, h, z), Q.setFromAxisAngle(UP, yaw), ONE)), many = (geo, mt, n, sh = true, to = hall, still = true) => { const o = new T.InstancedMesh(geo, mt, n); o.castShadow = sh; o.receiveShadow = true; o.frustumCulled = still; to.add(o); return o; }, paintOf = (kind) => city.K[kind].parts[0][1], far = (kind) => city.K[kind].lod[0];
  { const l = TAXIS, o = many(far('taxi'), paintOf('taxi'), l.length); l.forEach(([x, z], i) => { put(o, i, x, z, -PI / 2); o.setColorAt(i, tint(col, { color: '#f0c22e', plate: Math.floor(x * 3.7) })); }); }
  for (const [x, z, kind, color] of DROP) { const o = many(far(kind), paintOf(kind), 1); put(o, 0, x, z, -PI / 2); o.setColorAt(0, tint(col, { color, plate: 12 })); }
  // parked cars: the first row, which you see from the road, in a good shape, the rows behind it in the simplest. No shadow from the sun, but a soft dark one under each
  const lot = LOTCARS.filter((_, i) => !low || i % 2 === 0); for (const near of [true, false]) ['saloon', 'suv', 'hybrid'].forEach((kind, k, all) => { const l = lot.filter((c, i) => c[1] < 55 === near && i % all.length === k); if (!l.length) return; const g = near ? keep(rough(far(kind), low ? 0.15 : 0.1)) : (city.K[kind].coarse ??= rough(far(kind), 0.42)), o = many(g, paintOf(kind), l.length, false, across); l.forEach(([x, z, yaw, n], i) => { put(o, i, x, z, yaw, 0.015); o.setColorAt(i, tint(col, { color: COL[n % 10], plate: n })); }); });
  { const pic = canvas(64, 64, (g) => { const d = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const f = (v) => T.MathUtils.smoothstep(Math.min(v, 63 - v), 0, 20); d.data[i * 4 + 3] = 255 * f(i % 64) * f(i >> 6); } g.putImageData(d, 0, 0); }); across.add(new T.Mesh(keep(join(lot.map(([x, z]) => new T.PlaneGeometry(2.5, 5.2).rotateX(-PI / 2).translate(x, 0.036, z)))), keep(new T.MeshBasicMaterial({ map: pic, color: '#000', transparent: true, opacity: 0.62, depthWrite: false })))); }
  // the ones that drive: three lanes, all towards minus x. They keep their distance, and they stop for whoever crosses
  const kinds = ['saloon', 'suv', 'hybrid', 'taxi'], n = low ? 2 : 3, SPAN = low ? 240 : 300, lanes = [[19.5, 8], [23.05, 10], [27.2, 11.5]], cars = lanes.flatMap(([z, v], j) => [...Array(n)].map((_, i) => ({ z, max: v * (0.92 + rnd() * 0.16), v, j, x: -SPAN + ((i + rnd() * 0.5) * 2 * SPAN) / n, k: (i * 3 + j) % 4 }))), sets = kinds.map((kind, k) => { const l = cars.filter((c) => c.k === k), o = many(low ? (city.K[kind].coarse ??= rough(far(kind), 0.42)) : far(kind), paintOf(kind), Math.max(1, l.length), !low, hall, false); o.count = l.length; l.forEach((c, i) => { c.o = o; c.i = i; o.setColorAt(i, tint(col, { color: kind === 'taxi' ? '#f0c22e' : COL[Math.floor(rnd() * 10)], plate: Math.floor(rnd() * 200) })); }); return o; });
  movers.push(...cars.map((c) => (c.box = { x0: 0, x1: 0, z0: c.z - 0.95, z1: c.z + 0.95, wall: 0 })));
  moving.push((dt) => { const who = people(), stopAt = CROSS.x + CROSS.w / 2 + 2.2 + 2.4; // the front of the car on the line
    for (const c of cars) {
      let free = 60; for (const q of cars) if (q !== c && q.j === c.j) { const d = c.x - q.x; if (d > 0 && d < 60) free = Math.min(free, d - 7.4); }
      for (const [x, z] of who) { const d = c.x - x; if (Math.abs(z - c.z) < 1.9 && d > -2.4 && d < 45) free = Math.min(free, Math.max(0, d - 4.6)); if (Math.abs(x - CROSS.x) < CROSS.w / 2 + 0.8 && z > ROAD[0] - 1.2 && z < ROAD[1] + 0.4 && c.x > stopAt - 0.6) free = Math.min(free, Math.max(0, c.x - stopAt)); }
      const want = Math.min(c.max, Math.sqrt(2 * 4.2 * Math.max(0, free - 0.2))); c.v += Math.max(-9 * dt, Math.min(2.2 * dt, want - c.v)); if (free < 0.1) c.v = 0; c.x -= c.v * dt; if (c.x < -SPAN) { const last = Math.max(...cars.filter((q) => q.j === c.j && q !== c).map((q) => q.x)); c.x = Math.max(SPAN, last + 14); }
      c.box.x0 = c.x - 2.4; c.box.x1 = c.x + 2.4; put(c.o, c.i, c.x, c.z, -PI / 2);
    } for (const o of sets) o.instanceMatrix.needsUpdate = true; });
  return across;
}
