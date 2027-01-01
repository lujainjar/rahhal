// Abdali Mall and the Boulevard: the plan. Where the floors, blocks, openings, escalators, gates and shops are, and how you walk there.
// Used by the page and by the worker, so no drawing here. How it looks: mall.js, front.js, street.js.
// The outline comes from the open map. The order of the blocks, gates and floors follows the mall's own public floor maps, drawn again by hand
// in simple shapes. Every name in it is invented.
// Inside the mall we measure from its north-west corner: a = metres along the north wall, b = metres to the south.
import { SIZE, furnish } from './arcade-plan.js';
import { B1 } from './basement-plan.js';
import { B2 } from './carpark-plan.js';
export const BASE = { B1, B2 }; // the levels under the ground floor, by name, the highest first
export const MALL = -1730332432; // the mall in public/city
const PH = 0.12217, C = Math.cos(PH), S = Math.sin(PH), OX = -1868.68, OZ = -1624.93;
export const TURN = -PH, ORIGIN = [OX, OZ];
export const toWorld = (a, b) => [OX + a * C - b * S, OZ + a * S + b * C];
export const toLocal = (x, z) => { const p = x - OX, q = z - OZ; return [p * C + q * S, q * C - p * S]; };
export const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
// nearest point on an outline: [distance, x, z, edge]
export function nearest(p, x, z) {
  let o = [1e9, 0, 0, 0];
  for (let i = 0, n = p.length; i < n; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % n], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz); if (d < o[0]) o = [d, qx, qz, i]; }
  return o;
}
// a smooth closed line through points, cut into pieces of about `step` metres. Goes clockwise seen from above (x right, z down)
function smoothRing(p, step) {
  const n = p.length, l = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]]; for (let k = 0; k < 24; k++) { const t = k / 24, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); l.push([f(0), f(1)]); } }
  let L = 0; const s = [0]; for (let i = 0; i < l.length; i++) s.push((L += Math.hypot(l[(i + 1) % l.length][0] - l[i][0], l[(i + 1) % l.length][1] - l[i][1])));
  const m = Math.max(6, Math.round(L / step)), o = []; for (let k = 0, i = 0; k < m; k++) { const at = (k / m) * L; while (s[i + 1] < at) i++; const t = (at - s[i]) / (s[i + 1] - s[i] || 1), a = l[i], b = l[(i + 1) % l.length]; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  let A = 0; o.forEach((q, i) => { const w = o[(i + 1) % m]; A += q[0] * w[1] - w[0] * q[1]; }); return A > 0 ? o : o.reverse();
}
const oval = (x, z, rx, rz, turn = 0, n = 12) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, u = Math.cos(t) * rx, v = Math.sin(t) * rz, c = Math.cos(turn), s = Math.sin(turn); return [x + u * c - v * s, z + u * s + v * c]; });
// the outer wall
export const WALLS = [[2, 8], [9, 1], [180, 1], [188, 9], [186.5, 24], [160, 79.5], [117.5, 143.5], [83, 203], [76, 205], [52, 198], [0.5, 177.5], [1, 38]];
// the blocks of shops, the same on every floor
export const BLOCKS = {
  N: smoothRing([[3, 9], [9, 4], [50, 3], [100, 4], [111, 12], [111, 22], [101, 28.5], [50, 28.5], [9, 28.5], [3, 23]], 10.4),
  NE: smoothRing([[128, 13], [135, 5], [160, 3], [181, 4], [185, 12], [181, 26], [170, 48], [158, 58], [146, 57], [142, 42], [139, 28]], 10.4),
  W: smoothRing([[4, 56], [8, 47], [24, 44], [40, 47], [46, 60], [45, 82], [36, 97], [18, 99], [6, 93], [3, 75]], 10.4),
  E: smoothRing([[108, 70], [124, 67], [137, 74], [143, 88], [136, 106], [120, 125], [103, 128], [88, 119], [84, 102], [92, 82]], 10.4),
  SW: smoothRing([[5, 126], [16, 118], [30, 119], [39, 130], [40, 150], [38, 172], [29, 184], [14, 179], [4, 168], [3, 145]], 10.4),
  S: smoothRing([[74, 137], [88, 139], [96, 151], [94, 168], [83, 188], [74, 199], [61, 195], [50, 184], [50, 172], [58, 152]], 10.4),
};
// floor heights over the ground floor. The real first floor opens to the Boulevard, so the hill decides the rest
export const UP = 5.1, FLOORS = 4;
const pit = (p) => smoothRing(p, 2.2);
export const HOLES = [
  [],
  [pit(oval(63, 39.5, 22, 5.5)), pit(oval(108, 50, 13.5, 13)), pit(oval(67, 107, 12.5, 12.5))],
  ...[0, 1].map(() => [pit([[37, 36.5], [70, 35], [105, 36], [120, 40], [120, 52], [108, 61], [91, 74], [79, 92], [73, 112], [60, 117], [55, 103], [58, 82], [64, 66], [55, 52], [44, 44]])]),
];
// escalators: middle of the lower end, way up on the ground floor, length, half width. From floor to floor they turn round and change sides
export const STAIRS = [[49.7, 70, 0, -1], [130.2, 53.5, 0, -1], [48.2, 143, 0, -1]].map(([a, b, da, db]) => ({ a, b, da, db, len: 11, w: 1.25 }));
export const SIDE = 2.75, lane = (s, k) => s.a + (k % 2 ? SIDE : 0); // k: the floor it starts from
const onLane = (s, k, a, b) => { const [u, v] = strip(s, a, b); return [u, v - (k % 2 ? SIDE : 0)]; };
const strip = (s, a, b) => { const p = a - s.a, q = b - s.b; return [p * s.da + q * s.db, p * -s.db + q * s.da]; }; // along, to the side
// gates: where, way in, width, floor, number
export const GATES = [
  { n: 1, a: 104, b: 166.8, floor: 0, w: 9 }, { n: 2, a: 151.5, b: 92.3, floor: 0, w: 9 }, { n: 3, a: 119.5, b: 1, floor: 0, w: 9 }, { n: 4, a: 1, b: 37.5, floor: 1, w: 9 }, { n: 5, a: 0.8, b: 109, floor: 1, w: 9 },
].map((g) => { const [, a, b, e] = nearest(WALLS, g.a, g.b), p = WALLS[e], q = WALLS[(e + 1) % WALLS.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ta = (q[0] - p[0]) / L, tb = (q[1] - p[1]) / L; return { ...g, a, b, ta, tb, ia: -tb, ib: ta }; });
const gateAt = (g, a, b) => { const p = a - g.a, q = b - g.b; return [p * g.ia + q * g.ib, p * g.ta + q * g.tb]; }; // metres inside, to the side

/* ---------- the shops ---------- */
// what is where, block by block, floor by floor; the same mix as in the real one. A number: so many windows of the shop before it.
// Words in capitals are the big places, see play.js. They take the whole row, or, further down a row, only their own windows
const MIX = {
  N: ['clothes 2 gifts optics gifts perfume gifts clothes 1', 'perfume food phones clothes shoes 1 gifts optics clothes', 'clothes 2 shoes clothes gifts shoes clothes', 'CINEMA'],
  NE: ['clothes 3 clothes', 'clothes gifts clothes clothes', 'clothes 3', 'FOOTBALL'],
  W: ['shoes shoes optics clothes gifts optics', 'phones 1 gifts perfume clothes 1 clothes', 'gifts clothes laundry sweets clothes 1', 'food grill food food grill food food food'],
  E: ['cafe perfume clothes 1 clothes food sweets phones clothes 1', 'shoes clothes shoes 1 clothes 1 shoes clothes', 'shoes 1 clothes clothes shoes 1 clothes', 'CLIMB'],
  SW: ['market 1 perfume gifts clothes 1 shoes', 'clothes shoes gifts 1 clothes', 'clothes gifts clothes shoes', 'food cafe 1 food food ARCADE 1 cafe food cafe 1 food'],
  S: ['bakery phones clothes 1 shoes gold', 'clothes barber gifts gifts salon clothes', 'clothes 1 books gifts clothes', 'sweets grill food food juice'],
};
const DEEP = { market: 10, cafe: 9, food: 7.5, grill: 7, clothes: 8, barber: 7, salon: 7 };
let units = null;
export function shops() {
  if (units) return units; units = [];
  for (const [name, p] of Object.entries(BLOCKS)) for (let f = 0; f < FLOORS; f++) {
    const n = p.length, l = [], used = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ta = (bx - ax) / L, tb = (bz - az) / L, na = tb, nb = -ta, x = (ax + bx) / 2, z = (az + bz) / 2, e = { block: name, floor: f, i, x, z, L, na, nb, ta, tb, kind: null };
      l.push(e); e.see = [1.6, 3].every((d) => plate(x + na * d, z + nb * d, f, 0.8)) && !STAIRS.some((s) => f && Math.abs(strip(s, x + na * 2, z + nb * 2)[1]) < 1.6 && Math.abs(strip(s, x + na * 2, z + nb * 2)[0] - 5.5) < 5);
    }
    // start where the seen part begins
    let k = l.findIndex((e, i) => e.see && !l[(i + n - 1) % n].see); if (k < 0) k = 0; const row = l.map((_, i) => l[(i + k) % n]).filter((e) => e.see), mix = MIX[name][f].split(' '); let kind = null, more = 0, big = 0, q = 0, seed = 0, first = null;
    if (/^[A-Z]/.test(mix[0])) { for (const e of row) { e.kind = 'big'; e.big = mix[0]; } row[Math.floor(row.length / 2)].main = true; }
    else for (const e of row) {
      if (more) { more--; e.kind = 'window'; e.of = first; e.seed = seed; continue; }
      if (big) { big--; e.kind = 'big'; e.big = first; continue; }
      kind = mix[q % mix.length]; q++; if (+mix[q % mix.length]) { more = +mix[q % mix.length]; q++; }
      if (/^[A-Z]/.test(kind)) { e.kind = 'big'; e.big = first = kind; big = more; more = 0; continue; }
      seed = 211 + units.length * 97 + f * 13 + q * 31; e.kind = kind; e.seed = seed; first = e;
      for (let d = DEEP[kind] ?? 7; d >= 5 && !e.room; d -= 0.5) { // the room behind it
        const th = Math.min(0.5, (Math.PI * 2) / n), w = Math.min(9, e.L - 2 * Math.min(d, 6) * Math.tan(th / 2) - 0.3), at = (u, v) => [e.x + e.ta * u - e.na * v, e.z + e.tb * u - e.nb * v]; let ok = w > 4.6;
        const pts = []; for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) pts.push(at((u / 4 - 0.5) * w, 0.1 + (v / 4) * d));
        if (ok) ok = pts.every(([s, t]) => inPoly(p, s, t)) && !used.some((o) => pts.some(([s, t]) => { const g = s - o.x, h = t - o.z, u = g * o.ta + h * o.tb, v = -(g * o.na + h * o.nb); return Math.abs(u) < o.w / 2 && v > 0 && v < o.d; }) || [0, 0.5, 1].some((u) => [0.2, 0.6, 1].some((v) => { const s = o.x + o.ta * (u - 0.5) * o.w - o.na * v * o.d, t = o.z + o.tb * (u - 0.5) * o.w - o.nb * v * o.d, g = s - e.x, h = t - e.z, a = g * e.ta + h * e.tb, b = -(g * e.na + h * e.nb); return Math.abs(a) < w / 2 && b > 0 && b < d; })));
        if (ok) { e.room = true; e.w = w; e.d = d; used.push(e); }
      }
      if (!e.room) e.kind = 'window';
    }
    units.push(...l);
  }
  return units;
}
// is there a floor to stand on? m: metres kept from every edge
export function plate(a, b, f, m = 0) {
  if (BASE[f]) return BASE[f].floor(a, b, m) && !(m && BASE[f].quiet?.(a, b)); // a basement
  if (f === 0) for (const n in BASE) if (BASE[n].esc) { const s = BASE[n].esc, [u, v] = strip(s, a, b); if (u > -m && u < s.len + m && Math.abs(v) < s.w + m) return false; } // the opening of the escalator that goes down
  if (!inPoly(WALLS, a, b) || (m && nearest(WALLS, a, b)[0] < m)) return false;
  for (const p of Object.values(BLOCKS)) if (inPoly(p, a, b) || (m && nearest(p, a, b)[0] < m)) return false;
  for (const p of HOLES[f] ?? []) if (inPoly(p, a, b) || (m && nearest(p, a, b)[0] < m)) return false;
  for (const s of STAIRS) for (const k of [f - 1, f]) if (k >= 0 && k < FLOORS - 1) { const [u, v] = onLane(s, k, a, b); if (u > -m && u < s.len + m && Math.abs(v) < s.w + m) return false; }
  return true;
}

/* ---------- the big places on the top floor: real halls behind their doors ---------- */
// name, the edge with the door, from u0 to u1 along it, d deep. u: along the front, v: metres behind it
let big = null; const WANT = { CINEMA: { w: 23, d: 15, left: 7 }, FOOTBALL: { w: 30, d: 20 }, CLIMB: { w: 24, d: 18 }, ARCADE: SIZE };
export const DOOR = 1.6;
export const inHall = (h, a, b) => { const p = a - h.e.x, q = b - h.e.z; return [p * h.e.ta + q * h.e.tb, -(p * h.e.na + q * h.e.nb)]; };
export function halls() {
  if (big) return big; big = [];
  for (const name in WANT) { const o = WANT[name]; let best = null;
    for (const e of shops()) if (e.big === name && e.see) for (let k = 1; k > 0.4; k -= 0.06) for (const s of [0.5, 0.3, 0.7, 0.2]) {
      const w = o.w * k, d = Math.max(o.d * k, 11), u0 = o.left ? -o.left : -w * s, at = (u, v) => [e.x + e.ta * u - e.na * v, e.z + e.tb * u - e.nb * v]; if (u0 > -2.5 || u0 + w < 2.5) continue; let ok = true;
      for (let i = 0; i <= 8 && ok; i++) for (const p of [at(u0 + (w * i) / 8, 0.35), at(u0 + (w * i) / 8, d), at(u0, 0.35 + ((d - 0.35) * i) / 8), at(u0 + w, 0.35 + ((d - 0.35) * i) / 8)]) if (!inPoly(BLOCKS[e.block], ...p)) { ok = false; break; }
      if (ok && (!best || w * d > best.w * best.d)) best = { name, e, u0, u1: u0 + w, w, d, at, in: Math.atan2(-e.na, -e.nb) + TURN };
    }
    for (const e of shops()) if (e.big === name) e.main = e === best?.e;
    if (best) { best.solid = []; if (name === 'CLIMB') best.pads = [-1, 0, 1].map((i) => [(best.u0 + best.u1) / 2 + i * 3.4 + (best.w > 16 ? best.w / 4 : 0), 6.2]).filter((p) => p[0] < best.u1 - 1.6); if (name === 'ARCADE') furnish(best); big.push(best); }
  }
  return big;
}
// which hall is this, with m metres of its walls
export const hallAt = (a, b, f, m = 0) => (f === 3 ? halls().find((h) => { const [u, v] = inHall(h, a, b); return u > h.u0 - m && u < h.u1 + m && v > 0.2 - m && v < h.d + m; }) : null) ?? null;
export const ROW = { u: 2.4, step: 1.25, up: 0.28 }; // the steps of the cinema
const tier = (h, u) => (h.name === 'CINEMA' && u > ROW.u ? (Math.floor((Math.min(u, h.u1 - 0.1) - ROW.u) / ROW.step) + 1) * ROW.up : 0);

/* ---------- walking ---------- */
import { PASSAGES, Stairs } from './steps-plan.js';
export class Mall {
  constructor(geo) {
    this.steps = PASSAGES.map((q) => new Stairs(geo, q)); // the stone steps down to the Boulevard: steps-plan.js
    this.geo = geo; this.me = false; this.solid = [];
    for (const g of GATES) { const [x, z] = toWorld(g.a - g.ia * 1.2, g.b - g.ib * 1.2); g.y = geo.ground(x, z) + 0.12; }
    this.y0 = Math.min(...GATES.filter((g) => !g.floor).map((g) => g.y)); this.y1 = Math.min(...GATES.filter((g) => g.floor).map((g) => g.y));
    this.Y = [this.y0, this.y1, this.y1 + UP, this.y1 + UP * 2]; this.roof = this.Y[3] + 6.2; for (const n in BASE) { this.Y[n] = this.y0 - BASE[n].drop; this.solid.push(...BASE[n].solid); } // Y.B1: a name, not a number, so the floors 0 to 3 stay as they are
    for (const g of GATES) { let u = 3; while (u < 16 && plate(g.a + g.ia * (u + 3), g.b + g.ib * (u + 3), g.floor, 0.5)) u += 0.5; g.ramp = Math.max(1, Math.min(u, (g.y - this.Y[g.floor]) * 6.5)); }
    this.rooms = shops().filter((e) => e.room).map((e) => { const [x, z] = toWorld(e.x, e.z), r = { id: `mall_${e.floor}_${e.block}_${e.i}`, kind: e.kind, seed: e.seed, x, z, yaw: Math.atan2(e.na, e.nb) + TURN, w: e.w, d: e.d, door: Math.round((e.seed % 2 ? 1 : -1) * (e.w / 2 - 1.7) * 5) / 10, floor: this.Y[e.floor], level: e.floor, mall: true, unit: e }; e.r = r; return r; });
    for (const n in BASE) for (const q of BASE[n].rooms) { const [x, z] = toWorld(q.a, q.b); this.rooms.push({ id: q.id, kind: q.kind, seed: q.seed, x, z, yaw: Math.atan2(...q.n) + TURN, w: q.w, d: q.d, door: q.door, floor: this.Y[n], level: n, mall: true, unit: { block: n, floor: n, kind: q.kind } }); }
  }
  local(x, z) { return toLocal(x, z); }
  // the way out through a gate: height between the street and the floor
  gate(a, b, y) { if (y < this.y0 - 1) return null; for (const g of GATES) { const [u, v] = gateAt(g, a, b); if (u > -3.6 && u < g.ramp + 0.5 && Math.abs(v) < g.w / 2 + 0.3 && Math.abs(y - this.Y[g.floor]) < Math.max(1.6, g.y - this.Y[g.floor] + 1.2)) return [g, u, v]; } return null; }
  base(y) { let o = null; for (const n in BASE) if (this.y0 - y > BASE[n].drop - (BASE[n].head ?? 3.2) && (!o || BASE[n].drop > o.drop)) o = BASE[n]; return o; } // the basement at this height, or null
  level(y) { const under = this.base(y); if (under) return under.name; let k = 0; for (let i = 1; i < FLOORS; i++) if (this.Y[i] <= y + 1) k = i; return k; }
  on(a, b, y) { // on an escalator? [height, stairs, from floor]
    let best = null; for (const s of STAIRS) for (let k = 0; k < FLOORS - 1; k++) { const [u, v] = onLane(s, k, a, b); if (u < 0 || u > s.len || Math.abs(v) > s.w) continue; { const t = k % 2 ? 1 - u / s.len : u / s.len, h = this.Y[k] + (this.Y[k + 1] - this.Y[k]) * t, e = Math.abs(h - y); if (e < 1.3 && (!best || e < best[3])) best = [h, s, k, e, u, v]; } }
    for (const n in BASE) { const s = BASE[n].esc; if (!s) continue; const [u, v] = strip(s, a, b), h = this.Y[n] + (this.y0 - this.Y[n]) * (u / s.len), e = Math.abs(h - y); if (u >= 0 && u <= s.len && Math.abs(v) <= s.w && e < 1.3 && (!best || e < best[3])) best = [h, s, n, e, u, v]; } // down to the basement
    return best;
  }
  foot(x, z, y = this.geo.py ?? 0) {
    for (const s of this.steps) { const h = s.foot(x, z); if (h !== null) return h; }
    if (this.stones) for (const s of this.steps) if (Math.abs(x - s.at(0, s.last)[0]) < 24 && onStreet(x, z, -0.05)) return this.stones(x, z); // beside the foot of the steps: on the paving you see
    if (!this.near(x, z)) return null; const [a, b] = toLocal(x, z); if (!inPoly(WALLS, a, b)) return null;
    const e = this.on(a, b, y); if (e) return e[0];
    let k = this.level(y); if (BASE[k]) return this.Y[k]; while (k && !plateHole(a, b, k)) k--;
    const g = this.gate(a, b, y); if (g && g[0].floor === k) return this.Y[k] + (g[0].y - this.Y[k]) * Math.max(0, Math.min(1, 1 - g[1] / g[0].ramp));
    if (k === 3) { const h = hallAt(a, b, 3); if (h) return this.Y[3] + tier(h, inHall(h, a, b)[0]); }
    return this.Y[k];
  }
  // the height of the floor of storey f at a, b, for people who are not the player: a way down from a gate is not flat
  floorAt(a, b, f) { if (typeof f === 'number') for (const g of GATES) if (g.floor === f) { const [u, v] = gateAt(g, a, b); if (u > -3.6 && u < g.ramp && Math.abs(v) <= g.w / 2) return this.Y[f] + (g.y - this.Y[f]) * Math.min(1, 1 - u / g.ramp); } return this.Y[f]; }
  // is this place too near the side of a way down (its rail, or the wall under it)?
  beside(a, b, f, m = 0.6) { return GATES.some((g) => { if (g.floor !== f || g.y - this.Y[f] < 0.1) return false; const [u, v] = gateAt(g, a, b); return u < g.ramp + m && Math.abs(Math.abs(v) - g.w / 2) < m; }); }
  near(x, z) { return x > -1900 && x < -1676 && z > -1632 && z < -1402; }
  // every picture: is the player inside?
  step(x, y, z) { this.geo.py = y; this.px = x; this.pz = z; const was = this.me; if (!this.near(x, z)) this.me = false; else { const [a, b] = toLocal(x, z); this.me = inPoly(WALLS, a, b) && (y > this.y0 - 3 || !!this.base(y)?.floor(a, b) || !!this.on(a, b, y)); } return was !== this.me; }
  // keep the player on the floors. null: not our business
  push(x, z, r) {
    for (const s of this.steps) { const q = s.push(x, z, r); if (q) return q; }
    if (!this.near(x, z) || Math.hypot(x - (this.px ?? 1e9), z - (this.pz ?? 0)) > 1.6) return null;
    const y = this.geo.py; let [a, b] = toLocal(x, z); const g = this.gate(a, b, y), inn = inPoly(WALLS, a, b); if (!g && !(this.me && (inn || nearest(WALLS, a, b)[0] < 1))) return null;
    if (g && g[1] < r + 0.5) { const [q, u, v] = g, w = Math.max(-q.w / 2 + r, Math.min(q.w / 2 - r, v)); a = q.a + q.ia * u + q.ta * w; b = q.b + q.ib * u + q.tb * w; return toWorld(a, b); }
    if (g) { // the sides of a way down have a rail: from above you stay on it, from below you stay off
      const [q, u, v] = g, up = (q.y - this.Y[q.floor]) * (1 - u / q.ramp); if (up > 0.35) { const W = Math.sign(v) * (Math.abs(y - this.Y[q.floor] - up) < 0.6 ? Math.min(Math.abs(v), q.w / 2 - r) : Math.max(Math.abs(v), q.w / 2 + 0.31 + r)); a += q.ta * (W - v); b += q.tb * (W - v); }
    }
    const e = this.on(a, b, y), k = this.level(y);
    if (e) { const [h, s, , , u, v] = e, t = (h - this.Y[e[2]]) / ((this.Y[e[2] + 1] ?? this.y0) - this.Y[e[2]]); if (t > 0.01 && t < 0.99) { const w = Math.max(-s.w + r, Math.min(s.w - r, v)), d = w - v; a += -s.db * d; b += s.da * d; return toWorld(a, b); } }
    if (BASE[k]) return toWorld(...BASE[k].push(a, b, r));
    if (k === 3) for (const h of halls()) { // through the door of a hall, and inside it
      let [u, v] = inHall(h, a, b); const D = DOOR - r; if (u < h.u0 - 1 || u > h.u1 + 1 || v < -r || v > h.d + 1) continue; if (v < 0.35 + r && Math.abs(u) < DOOR) { u = Math.max(-D, Math.min(D, u)); return toWorld(...h.at(u, v)); } if (v < 0.2) continue;
      u = Math.max(h.u0 + r, Math.min(h.u1 - r, u)); v = Math.max(0.35 + r, Math.min(h.d - r, v)); for (const o of h.solid) { const d = Math.hypot(u - o.u, v - o.v), m = o.r + r - d; if (m > 0) { u += ((u - o.u) / (d || 1)) * m; v += ((v - o.v) / (d || 1)) * m; } } return toWorld(...h.at(u, v));
    }
    const off = (p, out) => { const d = inPoly(p, a, b), [l, qa, qb] = nearest(p, a, b), bad = out ? d || l < r : !d || l < r; if (!bad) return; const s = d === out ? -1 : 1, m = l || 1e-3; a = qa + ((a - qa) / m) * s * (r + 0.001); b = qb + ((b - qb) / m) * s * (r + 0.001); };
    for (let n = 0; n < 3; n++) {
      if (!g) off(WALLS, false);
      for (const p of Object.values(BLOCKS)) off(p, true);
      for (const p of HOLES[k] ?? []) off(p, true);
      // the rails round an escalator: open at the end where you step on
      for (const [s, j] of [...STAIRS.flatMap((s) => [[s, k - 1], [s, k]]), ...(k ? [] : Object.values(BASE).filter((q) => q.esc).map((q) => [q.esc, q.name]))]) { if (j < 0 || j > FLOORS - 2) continue; const [u, v] = onLane(s, j, a, b), R = r + 0.08; if (u < -R || u > s.len + R || Math.abs(v) > s.w + R) continue; const ends = BASE[j] ? [false, true] : j === k ? [k % 2 === 0, k % 2 === 1] : [j % 2 === 1, j % 2 === 0]; // the end where you step on or off
         if ((u < 0.9 && ends[0] || u > s.len - 0.9 && ends[1]) && Math.abs(v) < s.w - r * 0.6) continue;
        const l = [[s.w + R - Math.abs(v), 0, Math.sign(v) || 1], [u + R, -1, 0], [s.len + R - u, 1, 0]].sort((p, q) => p[0] - q[0])[0]; a += (s.da * l[1] - s.db * l[2]) * l[0]; b += (s.db * l[1] + s.da * l[2]) * l[0]; }
      for (const o of this.solid) if (o.f === k) { const d = Math.hypot(a - o.a, b - o.b), m = o.r + r - d; if (m > 0) { a += ((a - o.a) / (d || 1)) * m; b += ((b - o.b) / (d || 1)) * m; } }
    }
    return toWorld(a, b);
  }
  // may the camera be here?
  clear(x, y, z) {
    const [a, b] = toLocal(x, z), k = this.level(this.geo.py), g = this.gate(a, b, this.geo.py); if (g && g[1] < 1) return y > g[0].y + 0.2 && y < g[0].y + 4; if (BASE[k]) return BASE[k].clear(a, b, y - this.Y[k]);
    { // on an escalator: the camera may be over the floor you leave or the one you come to, but not in a floor. Else it jumps to your neck at the top
      const e = this.on(...toLocal(this.px, this.pz), this.geo.py); if (e && typeof e[2] === 'number' && Math.abs(e[0] - this.geo.py) < 0.6) {
        if (!inPoly(WALLS, a, b) || nearest(WALLS, a, b)[0] < 0.4 || y < this.Y[0] + 0.2 || y > this.roof - 1) return false; for (const p of Object.values(BLOCKS)) if (inPoly(p, a, b) || nearest(p, a, b)[0] < 0.3) return false;
        const u = onLane(e[1], e[2], a, b); if (Math.abs(u[1]) < e[1].w + 0.2 && u[0] > 0 && u[0] < e[1].len && y < this.Y[e[2]] + (this.Y[e[2] + 1] - this.Y[e[2]]) * (e[2] % 2 ? 1 - u[0] / e[1].len : u[0] / e[1].len) + 0.5) return false;
        for (let f = 1; f < FLOORS; f++) if (y > this.Y[f] - 0.8 && y < this.Y[f] + 0.2 && plateHole(a, b, f)) return false; return true;
      }
    }
    if (k === 3) { const h = hallAt(...toLocal(this.px, this.pz), 3); if (h) { const [u, v] = inHall(h, a, b); return u > h.u0 + 0.2 && u < h.u1 - 0.2 && v > 0.5 && v < h.d - 0.2 && y > this.Y[3] + tier(h, u) + 0.2 && y < (h.top ? this.Y[3] + h.top - 0.2 : this.roof - 0.9); } }
    if (!inPoly(WALLS, a, b) || nearest(WALLS, a, b)[0] < 0.4 || y < this.Y[k] + 0.2) return false;
    for (const p of Object.values(BLOCKS)) if (inPoly(p, a, b) || nearest(p, a, b)[0] < 0.3) return false;
    for (let f = k + 1; f < FLOORS; f++) if (y > this.Y[f] - 0.8 && plateHole(a, b, f)) return false;
    return y < this.roof - 1;
  }
}
// a floor here, blocks included (true) or an opening (false)
function plateHole(a, b, f) { for (const p of HOLES[f]) if (inPoly(p, a, b)) return false; if (f) for (const s of STAIRS) { const [u, v] = onLane(s, f - 1, a, b); if (u > 0 && u < s.len && Math.abs(v) < s.w) return false; } return true; }
export { strip };
// the ground is cut away under the mall
export const CUT = { x: -1790, z: -1515, w: 240, d: 30, poly: WALLS.map(([a, b]) => toWorld(a, b)) };

/* ---------- the Boulevard ---------- */
// its two sides: the walls that look at it, west to east
export const SIDE_N = [[-2265, -1670], [-2248.3, -1648.2], [-2158.5, -1638.6], [-2146.3, -1635.7], [-2041.4, -1622.3], [-2000, -1621], [-1992.2, -1619.6], [-1917.9, -1611.9], [-1908, -1611]];
export const SIDE_S = [[-2272.3, -1605.8], [-2260.7, -1621.9], [-2162.3, -1610.4], [-2148.5, -1611.1], [-2041.6, -1597.8], [-2028, -1593], [-1991.9, -1593], [-1928.4, -1586.2], [-1908, -1584]];
const yAt = (l, x) => { for (let i = 0; i + 1 < l.length; i++) if (x <= l[i + 1][0]) { const t = Math.max(0, (x - l[i][0]) / (l[i + 1][0] - l[i][0])); return l[i][1] + (l[i + 1][1] - l[i][1]) * t; } return l.at(-1)[1]; };
export const WEST = -2260, EAST = -1909;
// t: 0 the north side, 1 the south side
export const across = (x, t) => { const n = yAt(SIDE_N, x), s = yAt(SIDE_S, x); return n + (s - n) * t; };
export const onStreet = (x, z, m = 0) => x > WEST - m && x < EAST + m && z > yAt(SIDE_N, x) - m && z < yAt(SIDE_S, x) + m;
// and on the Boulevard too, in pieces without inner corners
export const STRIP = (() => { const xs = [WEST, ...new Set([...SIDE_N, ...SIDE_S].map((p) => p[0]).filter((x) => x > WEST + 1 && x < EAST - 1)), EAST].sort((a, b) => a - b), o = []; for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], w = b - a, x = (a + b) / 2; o.push({ x, z: across(x, 0.5), w: Math.max(w, 45), d: 30, poly: [[a, across(a, 0.012)], [b, across(b, 0.012)], [b, across(b, 0.988)], [a, across(a, 0.988)]] }); } return o; })();
// the houses along it: number in public/city, look, storeys
export const HOUSES = { '-1857640456': 'stone', '-1907613018': 'stone', '-1833865609': 'glass', '-1881814862': 'glass', '-1808130805': 'glass', '-1855688463': 'glass' };
// the tall towers, drawn by towers.js: number in public/city, metres high
export const TOWERS = { '-1927442021': 188, '-1815694196': 150, '-1677337985': 125, '-1742848661': 125, '-1617289028': 15, '-1541844380': 70 };
export const own = (id) => id === MALL || HOUSES[id] !== undefined || TOWERS[id] !== undefined;
const FOOD = ['cafe', 'food', 'cafe', 'sweets', 'grill', 'cafe', 'clothes', 'food', 'juice', 'perfume', 'cafe', 'gifts', 'food', 'bakery'];
export const BAY = 7.4;
// shops on the walls that look at the Boulevard
export function streetRooms(o) {
  if (TOWERS[o.id]) return []; // no shops in a tower
  const p = o.p, n = p.length, l = [];
  for (let a = 0; a < n; a += 2) {
    const q = (a + 2) % n, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]), tx = (p[q] - p[a]) / L, tz = (p[q + 1] - p[a + 1]) / L, nx = tz, nz = -tx, k = Math.floor(L / BAY), c = L / Math.max(1, k); if (!k) continue;
    for (let i = 0; i < k; i++) { const u = (i + 0.5) * c, x = p[a] + tx * u, z = p[a + 1] + tz * u; if (!onStreet(x + nx * 2, z + nz * 2) || onStreet(x - nx * 3, z - nz * 3) || i % 5 === 4) continue; const s = Math.abs(Math.round(x * 3 + z * 7)), w = Math.min(6.4, c - 1.15), kind = FOOD[s % FOOD.length], d = [8, 7, 6, 5.4].find((d) => [-1, 0, 1].every((v) => inPoly(ring(p), x + tx * v * w * 0.52 - nx * d, z + tz * v * w * 0.52 - nz * d))); if (!d) continue;
      if (l.some((r) => Math.hypot(r.x - nx * -r.d * 0 - x, r.z - z) < c * 0.9)) continue;
      l.push({ id: `blvd_${Math.round(x)}_${Math.round(z)}`, kind, seed: s, b: o.id, a, k0: i, k1: i + 1, x: x + nx * 0.02, z: z + nz * 0.02, yaw: Math.atan2(nx, nz), w, d, door: Math.round((s % 2 ? 1 : -1) * (w / 2 - 1.8) * 5) / 10, blvd: true, edge: a, u }); }
  }
  // no two rooms in one place inside the house
  return l.filter((r, i) => !l.slice(0, i).some((q) => { const cx = r.x - Math.sin(r.yaw) * r.d / 2, cz = r.z - Math.cos(r.yaw) * r.d / 2, dx = q.x - Math.sin(q.yaw) * q.d / 2, dz = q.z - Math.cos(q.yaw) * q.d / 2; return Math.hypot(cx - dx, cz - dz) < 5.5; }));
}
const ring = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
