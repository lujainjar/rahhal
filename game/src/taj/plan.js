// The mall of Abdoun (Taj Mall on the map): the plan. Where the floors, openings, escalators, doors and shops are, and how you walk there.
// Used by the page and by the worker, so no drawing here. How it looks: outside.js and inside.js. What you can do: play.js.
// The outline comes from the open map. The round hall, the curved arms, the doors on four heights of the hill and the terrace follow photos
// and what visitors wrote, drawn again by hand in simple shapes. It is not a copy of the real floor plan. Every name in it is invented.
// Inside we measure from a corner north-west of it: a = metres to the east, b = metres to the south.
import { inPoly, nearest } from '../abdali/plan.js';
export { inPoly, nearest };
export const TAJ = 724532090; // the house in public/city
const OX = -3810, OZ = 885;
export const ORIGIN = [OX, OZ];
export const toWorld = (a, b) => [OX + a, OZ + b], toLocal = (x, z) => [x - OX, z - OZ];
// the outer wall, clockwise seen from above
export const WALLS = [[23.4, 84], [8.4, 16.3], [63, 1.4], [77.5, 40.8], [118.2, 35.9], [125.7, 23.4], [158.8, 36.3], [164.9, 49.9], [153.7, 80.7], [147.3, 82.6], [130.3, 121.2], [131.4, 131.4], [118.8, 151.7], [108.2, 153.8], [103.1, 161.6], [102.9, 172.2], [73.7, 175.7], [12.9, 155.8], [1.8, 137.4], [18.7, 98.2]];
export const FLOORS = 5, TOP = 4;
export const MID = [80, 88], R = 21, EYE = 12.5; // the round hall: its middle, its size, the size of the opening in the floors above
// the arms that leave it: the middle line, half the width, and the floor with a door to the street
const ARMS = [
  { name: 'NE', p: [[104, 76], [126, 62], [148, 51]], w: 8 },
  { name: 'E', p: [[112, 94], [138.9, 101.6]], w: 5, gate: 1 },
  { name: 'S', p: [[84, 114], [82, 142], [88, 173.9]], w: 8, gate: 0 },
  { name: 'W', p: [[50, 96], [13.6, 110]], w: 5, gate: 1 },
  { name: 'NW', p: [[62, 66], [46, 46], [37, 22]], w: 8 },
  { name: 'N', p: [[90, 62], [98, 38.3]], w: 5, gate: 2 },
];
// the terrace on the top floor: open to the sky, over the valley
export const OPEN = [[115, 92.2], [142.3, 94], [129.7, 121.2], [130.8, 131.2], [118.5, 151.1], [107.9, 153.2], [104, 149], [104, 126], [108, 111], [113.4, 102.2]];
const cross = (p, d, q, e) => { const k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 0.05) return null; const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k; return [p[0] + d[0] * t, p[1] + d[1] * t]; };
const cut = (p, q, step) => { const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); return Array.from({ length: n }, (_, i) => [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]); };
const STEP = 8.6;
// one side of an arm, s: -1 the side you come to first when you go round clockwise
function side(o, s) {
  const l = [MID, ...o.p], n = l.length, D = []; for (let i = 0; i + 1 < n; i++) { const x = l[i + 1][0] - l[i][0], z = l[i + 1][1] - l[i][1], L = Math.hypot(x, z); D.push([x / L, z / L]); }
  const off = (p, d) => [p[0] - d[1] * s * o.w, p[1] + d[0] * s * o.w], far = Math.sqrt(R * R - o.w * o.w), q = [off([MID[0] + D[0][0] * far, MID[1] + D[0][1] * far], D[0])];
  for (let i = 1; i < n - 1; i++) q.push(cross(off(l[i], D[i - 1]), D[i - 1], off(l[i], D[i]), D[i]) ?? off(l[i], D[i]));
  const d = D[n - 2], e = off(l[n - 1], d); if (o.gate === undefined) q.push(e); else { const w = nearest(WALLS, ...l[n - 1])[3], a = WALLS[w], b = WALLS[(w + 1) % WALLS.length]; q.push(cross(e, d, a, [b[0] - a[0], b[1] - a[1]])); }
  return q;
}
const rings = [];
// the edge of the floor you walk on, storey f, clockwise. Every piece of it is a shop front, a wall or a door
export function ring(f) {
  const top = f === TOP ? 1 : 0; if (rings[top]) return rings[top]; const o = [], ang = ([a, b]) => Math.atan2(b - MID[1], a - MID[0]);
  ARMS.forEach((m, i) => {
    const A = side(m, -1), B = side(m, 1).reverse(), C = side(ARMS[(i + 1) % ARMS.length], -1)[0];
    if (top && m.name === 'E') { o.push(...cut(A[0], OPEN[0], STEP), ...OPEN, ...cut(OPEN.at(-1), B.at(-1), STEP)); }
    else { for (let k = 0; k + 1 < A.length; k++) o.push(...cut(A[k], A[k + 1], STEP)); o.push(...(m.gate === undefined ? cut(A.at(-1), B[0], STEP) : [A.at(-1)])); for (let k = 0; k + 1 < B.length; k++) o.push(...cut(B[k], B[k + 1], STEP)); }
    const a0 = ang(B.at(-1)); let a1 = ang(C); while (a1 < a0) a1 += Math.PI * 2; const n = Math.max(1, Math.round(((a1 - a0) * R) / 8)); for (let k = 0; k < n; k++) { const t = a0 + ((a1 - a0) * k) / n; o.push([MID[0] + Math.cos(t) * R, MID[1] + Math.sin(t) * R]); }
  });
  return (rings[top] = o);
}
// the escalators: two lanes side by side in an arm; from floor to floor they turn round and change sides
export const SIDE = 2.75;
export const STAIRS = [['NE', 0], ['S', 1], ['NW', 0]].map(([name]) => { const p = ARMS.find((o) => o.name === name).p, [x, z] = p[0], L = Math.hypot(p[1][0] - x, p[1][1] - z), da = (p[1][0] - x) / L, db = (p[1][1] - z) / L, u = (L - 11.5) / 2 + 1; return { name, a: x + da * u + (db * SIDE) / 2, b: z + db * u - (da * SIDE) / 2, da, db, len: 11.5, w: 1.25 }; });
export const strip = (s, a, b) => { const p = a - s.a, q = b - s.b; return [p * s.da + q * s.db, p * -s.db + q * s.da]; }; // along, to the side
export const onLane = (s, k, a, b) => { const [u, v] = strip(s, a, b); return [u, v - (k % 2 ? SIDE : 0)]; };
export const laneAt = (s, k, u, v = 0) => { const w = v + (k % 2 ? SIDE : 0); return [s.a + s.da * u - s.db * w, s.b + s.db * u + s.da * w]; };
// the openings in the floors: the round one, and long ones in the arms
const long = (name, w = 2.6) => { const p = ARMS.find((o) => o.name === name).p, [x, z] = p.at(-2), [X, Z] = p.at(-1), L = Math.hypot(X - x, Z - z), d = [(X - x) / L, (Z - z) / L], at = (u, v) => [x + d[0] * u - d[1] * v, z + d[1] * u + d[0] * v], u0 = 5, u1 = L - 6.5; return [[u0, -w], [u1 - 1, -w], [u1, 0], [u1 - 1, w], [u0, w], [u0 - 1, 0]].map((q) => at(...q)); };
const eye = Array.from({ length: 32 }, (_, i) => { const t = ((i + 0.5) / 32) * Math.PI * 2; return [MID[0] + Math.cos(t) * EYE, MID[1] + Math.sin(t) * EYE]; });
export const HOLES = [[], ...[1, 2, 3, 4].map((f) => [eye, long('NE'), long('S'), ...(f < TOP ? [long('NW')] : [])])];
// two round glass lifts at the edge of the round opening; you step out away from the middle
export const LIFTS = [0.84, 3.52].map((t) => ({ a: MID[0] + Math.cos(t) * 11.2, b: MID[1] + Math.sin(t) * 11.2, da: Math.cos(t), db: Math.sin(t), r: 1.7 }));
// the doors to the street: where, way in, width, floor
export const GATES = ARMS.filter((o) => o.gate !== undefined).map((o) => { const [a, b, , e] = (() => { const q = nearest(WALLS, ...o.p.at(-1)); return [q[1], q[2], 0, q[3]]; })(), p = WALLS[e], q = WALLS[(e + 1) % WALLS.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ta = (q[0] - p[0]) / L, tb = (q[1] - p[1]) / L; return { name: o.name, floor: o.gate, w: 8.4, a, b, e, ta, tb, ia: -tb, ib: ta }; });
const gateAt = (g, a, b) => { const p = a - g.a, q = b - g.b; return [p * g.ia + q * g.ib, p * g.ta + q * g.tb]; }; // metres inside, to the side
// the square stone tower beside the east door. Nothing else may stand in it
export const TOWER = { a: 144.2, b: 89.6, s: 7.4, yaw: Math.atan2(17, 38.6) };
const inTower = (a, b, m = 0) => { const p = a - TOWER.a, q = b - TOWER.b, c = Math.cos(TOWER.yaw), s = Math.sin(TOWER.yaw); return Math.max(Math.abs(p * c + q * s), Math.abs(q * c - p * s)) < TOWER.s / 2 + m; };
// the roof: everything but the terrace
export const ROOF = (() => { const i = WALLS.findIndex((p) => p[0] === 130.3), j = WALLS.findIndex((p) => p[0] === 108.2); return [...WALLS.slice(0, i), [142.6, 93.3], [115, 92.2], [113.4, 102.2], [108, 111], [104, 126], [104, 149], [107.3, 154.9], ...WALLS.slice(j + 1)]; })();

/* ---------- the shops ---------- */
const MIX = [
  'market market bakery pharmacy spices sweets juice phones cafe gifts laundry hardware optics books market gold',
  'clothes perfume shoes cafe gifts clothes optics gold phones clothes sweets perfume shoes clothes salon barber',
  'perfume gold clothes shoes clothes cafe optics perfume clothes gifts shoes clothes phones clothes sweets books',
  'clothes books gifts shoes clothes phones cafe clothes barber salon shoes gifts clothes optics clothes juice',
  'food grill food cafe food sweets juice food grill cafe food bakery food cafe grill juice',
].map((s) => s.split(' '));
const DEEP = { market: 11, cafe: 9, food: 7.5, grill: 7, clothes: 9, barber: 7, salon: 7 };
export const DOOR = 1.6, ROW = { u: 2.4, step: 1.25, up: 0.28 };
let units = null, hall = null;
// every piece of every ring: { floor, i, x, z, L, ta, tb (along), na, nb (towards the floor), kind, room }
export function shops() {
  if (units) return units; units = [];
  for (let f = 0; f < FLOORS; f++) {
    const p = ring(f), n = p.length, used = [], l = []; let q = 0;
    for (let i = 0; i < n; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ta = (bx - ax) / L, tb = (bz - az) / L, x = (ax + bx) / 2, z = (az + bz) / 2;
      l.push({ floor: f, i, x, z, L, ta, tb, na: -tb, nb: ta, kind: null, gate: GATES.find((g) => Math.hypot(g.a - x, g.b - z) < 1.5) ?? null, sky: f === TOP && OPEN.some((o, k) => Math.hypot((o[0] + OPEN[(k + 1) % OPEN.length][0]) / 2 - x, (o[1] + OPEN[(k + 1) % OPEN.length][1]) / 2 - z) < 0.3) });
    }
    if (f === 3) { // the cinema: behind the west side of the south arm
      const s = STAIRS.find((o) => o.name === 'S'), e = l.filter((o) => o.na > 0.9 && o.z > 112 && o.z < 145).sort((u, v) => u.z - v.z)[2], at = (u, v) => [e.x + e.ta * u - e.na * v, e.z + e.tb * u - e.nb * v];
      hall = { name: 'CINEMA', e, u0: -7, u1: 13.5, d: 15.5, at, in: Math.atan2(-e.na, -e.nb), solid: [], s };
      for (const o of l) { const [u, v] = inHall(hall, o.x, o.z); if (Math.abs(v) < 0.6 && u > hall.u0 - 2 && u < hall.u1 + 2) o.kind = 'big'; } e.main = true;
    }
    for (const e of l) {
      if (e.kind || e.gate || e.sky || e.L < 5.2) continue; const mix = MIX[f], kind = mix[q++ % mix.length], seed = 331 + f * 101 + e.i * 37;
      for (let d = DEEP[kind] ?? 7.5; d >= 5 && !e.room; d -= 0.5) for (const c of [0.5, 1.4, 2.4]) {
        const w = Math.min(9, e.L - c), at = (u, v) => [e.x + e.ta * u - e.na * v, e.z + e.tb * u - e.nb * v]; if (w < 4.7) continue; const pts = []; for (let u = 0; u <= 6; u++) for (let v = 0; v <= 5; v++) pts.push(at((u / 6 - 0.5) * (w + 0.3), 0.15 + (v / 5) * d));
        if (pts.some(([s, t]) => !inPoly(WALLS, s, t) || nearest(WALLS, s, t)[0] < 0.45 || inPoly(p, s, t) || inTower(s, t, 0.3) || (f === 3 && (() => { const [u, v] = inHall(hall, s, t); return u > hall.u0 - 0.4 && u < hall.u1 + 0.4 && v > -0.2 && v < hall.d + 0.4; })()))) continue;
        const inn = (o, s, t) => { const g = s - o.x, h = t - o.z; return Math.abs(g * o.ta + h * o.tb) < o.w / 2 + 0.15 && -(g * o.na + h * o.nb) > 0 && -(g * o.na + h * o.nb) < o.d + 0.15; }, me = { ...e, w, d };
        if (used.some((o) => pts.some((s) => inn(o, ...s)) || o.pts.some((s) => inn(me, ...s)))) continue;
        Object.assign(e, { room: true, w, d, pts, kind, seed }); used.push(e); break;
      }
      if (!e.room) q--;
    }
    units.push(...l);
  }
  return units;
}
export const cinema = () => (shops(), hall);
export const inHall = (h, a, b) => { const p = a - h.e.x, q = b - h.e.z; return [p * h.e.ta + q * h.e.tb, -(p * h.e.na + q * h.e.nb)]; };
export const hallAt = (a, b, f, m = 0) => { if (f !== 3) return null; const h = cinema(), [u, v] = inHall(h, a, b); return u > h.u0 - m && u < h.u1 + m && v > 0.2 - m && v < h.d + m ? h : null; };
const tier = (h, u) => (u > ROW.u ? (Math.floor((Math.min(u, h.u1 - 0.1) - ROW.u) / ROW.step) + 1) * ROW.up : 0);

/* ---------- walking ---------- */
// is there a floor to stand on? m: metres kept from every edge
export function plate(a, b, f, m = 0) {
  const p = ring(f); if (!inPoly(p, a, b) || (m && nearest(p, a, b)[0] < m)) return false;
  for (const h of HOLES[f]) if (inPoly(h, a, b) || (m && nearest(h, a, b)[0] < m)) return false;
  for (const s of STAIRS) for (const k of [f - 1, f]) if (k >= 0 && k < FLOORS - 1) { const [u, v] = onLane(s, k, a, b); if (u > -m && u < s.len + m && Math.abs(v) < s.w + m) return false; }
  return true;
}
// a floor here (shops too) or an opening
const closed = (a, b, f) => { for (const p of HOLES[f]) if (inPoly(p, a, b)) return false; if (f) for (const s of STAIRS) { const [u, v] = onLane(s, f - 1, a, b); if (u > 0 && u < s.len && Math.abs(v) < s.w) return false; } return true; };
export class Taj {
  constructor(geo) {
    this.geo = geo; this.me = false; this.solid = [];
    for (const g of GATES) { let y = 1e9; for (const s of [-3, 0, 3]) y = Math.min(y, geo.ground(...toWorld(g.a - g.ia * 1.4 + g.ta * s, g.b - g.ib * 1.4 + g.tb * s))); g.y = y + 0.14; }
    const low = (f) => Math.min(...GATES.filter((g) => g.floor === f).map((g) => g.y)), y1 = low(1), y2 = Math.min(low(2), y1 + 5.4), y0 = Math.min(low(0), y1 - 4.9);
    this.Y = [y0, y1, y2, y2 + 5.1, y2 + 10.2]; this.y0 = y0; this.roof = this.Y[TOP] + 6;
    for (const g of GATES) g.ramp = Math.max(1, (g.y - this.Y[g.floor]) * 7.5);
    this.rooms = shops().filter((e) => e.room).map((e) => { const [x, z] = toWorld(e.x, e.z), r = { id: `taj_${e.floor}_${e.i}`, kind: e.kind, seed: e.seed, x, z, yaw: Math.atan2(e.na, e.nb), w: e.w, d: e.d, door: Math.round((e.seed % 2 ? 1 : -1) * (e.w / 2 - 1.7) * 5) / 10, floor: this.Y[e.floor], level: e.floor, mall: true, unit: { block: 'taj', floor: e.floor, kind: e.kind } }; e.r = r; return r; });
  }
  near(x, z) { return x > -3822 && x < -3634 && z > 876 && z < 1071; }
  gate(a, b, y) { for (const g of GATES) { const [u, v] = gateAt(g, a, b); if (u > -3.6 && u < g.ramp + 0.5 && Math.abs(v) < g.w / 2 + 0.3 && Math.abs(y - this.Y[g.floor]) < Math.max(1.6, g.y - this.Y[g.floor] + 1.2)) return [g, u, v]; } return null; }
  level(y) { let k = 0; for (let i = 1; i < FLOORS; i++) if (this.Y[i] <= y + 1) k = i; return k; }
  on(a, b, y) { let best = null; for (const s of STAIRS) for (let k = 0; k < FLOORS - 1; k++) { const [u, v] = onLane(s, k, a, b); if (u < 0 || u > s.len || Math.abs(v) > s.w) continue; const t = k % 2 ? 1 - u / s.len : u / s.len, h = this.Y[k] + (this.Y[k + 1] - this.Y[k]) * t, e = Math.abs(h - y); if (e < 1.3 && (!best || e < best[3])) best = [h, s, k, e, u, v]; } return best; }
  foot(x, z, y = this.geo.py ?? 0) {
    if (!this.near(x, z)) return null; const [a, b] = toLocal(x, z); if (!inPoly(WALLS, a, b)) { for (const g of GATES) { const [u, v] = gateAt(g, a, b); if (u > -0.9 && u < 0.1 && Math.abs(v) < g.w / 2 && Math.abs(y - g.y) < 1.6) return g.y; } return null; } // the stone sill of a door
    const e = this.on(a, b, y); if (e) return e[0];
    let k = this.level(y); while (k && !closed(a, b, k)) k--;
    const g = this.gate(a, b, y); if (g && g[0].floor === k) return this.floorAt(a, b, k);
    const h = hallAt(a, b, k); return this.Y[k] + (h ? tier(h, inHall(h, a, b)[0]) : 0);
  }
  floorAt(a, b, f) { for (const g of GATES) if (g.floor === f) { const [u, v] = gateAt(g, a, b); if (u > -3.6 && u < g.ramp && Math.abs(v) <= g.w / 2 + 0.8) return this.Y[f] + (g.y - this.Y[f]) * Math.max(0, Math.min(1, 1 - u / g.ramp)); } return this.Y[f]; }
  // every picture: is the player inside?
  step(x, y, z) { this.geo.py = y; this.px = x; this.pz = z; const was = this.me; this.me = this.near(x, z) && y > this.y0 - 3 && y < this.roof - 1 && inPoly(WALLS, ...toLocal(x, z)); return was !== this.me; }
  // keep the player on the floors. null: not our business
  push(x, z, r) {
    if (!this.near(x, z) || Math.hypot(x - (this.px ?? 1e9), z - (this.pz ?? 0)) > 1.6) return null;
    const y = this.geo.py; let [a, b] = toLocal(x, z); const g = this.gate(a, b, y); if (!g && !(this.me && (inPoly(WALLS, a, b) || nearest(WALLS, a, b)[0] < 1))) return null;
    if (g && g[1] < r + 0.5) { const [q, u, v] = g, w = Math.max(-q.w / 2 + 0.7 + r, Math.min(q.w / 2 - 0.7 - r, v)); return toWorld(q.a + q.ia * u + q.ta * w, q.b + q.ib * u + q.tb * w); }
    const e = this.on(a, b, y), k = this.level(y);
    if (e) { const [h, s, f, , , v] = e, t = (h - this.Y[f]) / (this.Y[f + 1] - this.Y[f]); if (t > 0.01 && t < 0.99) { const d = Math.max(-s.w + r, Math.min(s.w - r, v)) - v; return toWorld(a - s.db * d, b + s.da * d); } }
    if (k === 3) { const c = cinema(); let [u, v] = inHall(c, a, b); const D = DOOR - r; if (u > c.u0 - 1 && u < c.u1 + 1 && v > -r && v < c.d + 1) { if (v < 0.35 + r && Math.abs(u) < DOOR) return toWorld(...c.at(Math.max(-D, Math.min(D, u)), v)); if (v > 0.2) return toWorld(...c.at(Math.max(c.u0 + r, Math.min(c.u1 - r, u)), Math.max(0.35 + r, Math.min(c.d - r, v)))); } }
    const off = (p, out) => { const d = inPoly(p, a, b), [l, qa, qb] = nearest(p, a, b); if (!(out ? d || l < r : !d || l < r)) return; const s = d === out ? -1 : 1, m = l || 1e-3; a = qa + ((a - qa) / m) * s * (r + 0.001); b = qb + ((b - qb) / m) * s * (r + 0.001); };
    for (let n = 0; n < 3; n++) {
      off(ring(k), false); for (const p of HOLES[k]) off(p, true);
      for (const s of STAIRS) for (const j of [k - 1, k]) { if (j < 0 || j > FLOORS - 2) continue; const [u, v] = onLane(s, j, a, b), R = r + 0.08; if (u < -R || u > s.len + R || Math.abs(v) > s.w + R) continue; const ends = j === k ? [k % 2 === 0, k % 2 === 1] : [j % 2 === 1, j % 2 === 0]; // the end where you step on or off
        if (((u < 0.9 && ends[0]) || (u > s.len - 0.9 && ends[1])) && Math.abs(v) < s.w - r * 0.6) continue;
        const l = [[s.w + R - Math.abs(v), 0, Math.sign(v) || 1], [u + R, -1, 0], [s.len + R - u, 1, 0]].sort((p, q) => p[0] - q[0])[0]; a += (s.da * l[1] - s.db * l[2]) * l[0]; b += (s.db * l[1] + s.da * l[2]) * l[0]; }
      for (const o of this.solid) if (o.f === k) { const d = Math.hypot(a - o.a, b - o.b), m = o.r + r - d; if (m > 0) { a += ((a - o.a) / (d || 1)) * m; b += ((b - o.b) / (d || 1)) * m; } }
    }
    return toWorld(a, b);
  }
  // may the camera be here?
  clear(x, y, z) {
    const [a, b] = toLocal(x, z), me = toLocal(this.px, this.pz), k = this.level(this.geo.py), g = this.gate(a, b, this.geo.py), inn = inPoly(WALLS, a, b);
    if (g && g[1] < 1) return y > g[0].y + 0.2 && y < g[0].y + 3.6;
    if (k === TOP && inPoly(OPEN, ...me)) return y > this.Y[TOP] + (inPoly(OPEN, a, b) ? 0.2 : 1.3) && (!inn || inPoly(OPEN, a, b) || (inPoly(ring(TOP), a, b) && y < this.Y[TOP] + 4));
    const h = hallAt(...me, k); if (h) { const [u, v] = inHall(h, a, b); return u > h.u0 + 0.2 && u < h.u1 - 0.2 && v > 0.5 && v < h.d - 0.2 && y > this.Y[3] + tier(h, u) + 0.2 && y < this.Y[3] + 4.3; }
    const e = this.on(...me, this.geo.py), ride = e && Math.abs(e[0] - this.geo.py) < 0.6;
    if (!inn || !inPoly(ring(k), a, b) || nearest(ring(k), a, b)[0] < 0.3 || y > this.roof - 1) return false;
    if (ride) { if (y < this.Y[0] + 0.2) return false; const [u, v] = onLane(e[1], e[2], a, b), t = u / e[1].len; if (Math.abs(v) < e[1].w + 0.2 && t > 0 && t < 1 && y < this.Y[e[2]] + (this.Y[e[2] + 1] - this.Y[e[2]]) * (e[2] % 2 ? 1 - t : t) + 0.5) return false; for (let f = 1; f < FLOORS; f++) if (y > this.Y[f] - 0.8 && y < this.Y[f] + 0.2 && closed(a, b, f)) return false; return true; }
    if (y < this.Y[k] + 0.2) return false; for (let f = k + 1; f < FLOORS; f++) if (y > this.Y[f] - 0.8 && closed(a, b, f)) return false; return true;
  }
}
// the ground is cut away under the mall, in pieces without inner corners (triangles)
export const CUTS = (() => {
  const l = WALLS.map((p) => p), o = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (l.length > 2) { const n = l.length, i = l.findIndex((b, i) => { const a = l[(i + n - 1) % n], c = l[(i + 1) % n]; return turn(a, b, c) > 0 && !l.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0); }); if (i < 0) break; const t = [l[(i + n - 1) % n], l[i], l[(i + 1) % n]]; l.splice(i, 1);
    const x = (Math.min(...t.map((p) => p[0])) + Math.max(...t.map((p) => p[0]))) / 2, z = (Math.min(...t.map((p) => p[1])) + Math.max(...t.map((p) => p[1]))) / 2, r = Math.max(...t.map((p) => Math.hypot(p[0] - x, p[1] - z))); const [X, Z] = toWorld(x, z); o.push({ x: X, z: Z, w: r * 2, d: 1, poly: t.map((p) => toWorld(...p)) }); }
  return o;
})();
// in front of every door: no retaining wall, tree or pot of the city stands here
export const APRONS = GATES.map((g) => { const at = (u, v) => toWorld(g.a + g.ia * u + g.ta * v, g.b + g.ib * u + g.tb * v), [x, z] = at(-1.8, 0); return { x, z, w: 11, d: 5, poly: [at(0.6, 4.9), at(0.6, -4.9), at(-4.4, -4.9), at(-4.4, 4.9)] }; }).map((q) => { const p = q.poly, k = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); return k > 0 ? q : { ...q, poly: [...p].reverse() }; });
// the paved yard in front of the upper door, where cars set people down
export const YARD = [[64.2, 2.6], [80, -9], [100, 1], [119, 12], [125, 22.6], [117.9, 35.2], [78, 40]];
export const clearOf = (x, z) => { const a = x - OX, b = z - OZ; if (a < -4 || a > 172 || b < -12 || b > 184) return false; return inPoly(YARD, a, b) || inPoly(WALLS, a, b) || APRONS.some((q) => inPoly(q.poly, x, z)); };
