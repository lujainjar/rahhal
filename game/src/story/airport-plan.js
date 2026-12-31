// The airport as numbers: where the walls, belts, desks, seats, people and cars are. No pictures in here, so tools/check-airport.mjs can walk through it without a browser.
// Local metres: x along the building, z away from it. The arrivals hall is x -45 to 45, z -30 to 8.5 (the glass front); the kerb is z = 15, the road 15 to 30, the car park 46 to 84.
export const X = 2000, Z = 15500, ZR = 18500; // the hall; the highway
export const HALL = { x: 45, back: -30, front: 8.5, door: 3, high: 3.45, split: -10, gap: 3.2 }, D = 18;
export const START = [0, 1.6], ABU = [2.2, 13.2], TAXI = [3.4, 16.5], BAG = [5.1, 14.45], CROSS = { x: -14.6, w: 8.6 }, ROAD = [15, 30], LOT = { x: 62, z0: 46, z1: 84 }, GATE = [64, 72];
export const BEDS = [...Array(28)].map((_, i) => -7.1 + (i - 13) * 15).filter((x) => Math.abs(x) < 204 && Math.abs(x - 68) > 9), BED = { z: 38.7, hw: 5.5, hl: 2.3 }, PITS = [-49.5, -25.5, -1.5, 22.5, 46.5].map((x) => [x, 63.6]); // planting beds on the far pavement (one gap is the way over the crossing), and square ones for the palms of the car park
// the roof: shallow domes, 18 m each. The height of the shell over a place
export const roofY = (x, z) => { const u = Math.abs(x / D - Math.round(x / D)) * 2, v = Math.abs((z - 6) / D - Math.round((z - 6) / D)) * 2, r = Math.min(1, Math.hypot(u, v) / 1.32); return 8.1 + 4.2 * Math.sqrt(1 - r * r) * (1 - 0.25 * Math.max(u, v) ** 6); };
export const COLUMNS = [...Array(10)].flatMap((_, i) => [15, -3, -21].map((z) => [(i - 5) * D + D / 2, z]));

/* ---------- inside ---------- */
export const BELTS = [{ x: -17, z: -16.2, n: 1 }, { x: 17, z: -16.2, n: 2 }], RING = { l: 6, r: 1.62, w: 1.05, out: 2.32 }; // half the straight part, the middle of the belt, its width, the outer edge
export const RINGLEN = 4 * RING.l + Math.PI * 2 * RING.r;
// a place on a belt: s metres along it -> x, z and the direction
export function ring(s) {
  const { l, r } = RING, h = Math.PI * r; s = ((s % RINGLEN) + RINGLEN) % RINGLEN;
  if (s < 2 * l) return [-l + s, r, 0]; s -= 2 * l; if (s < h) { const a = s / r; return [l + Math.sin(a) * r, Math.cos(a) * r, a]; } s -= h;
  if (s < 2 * l) return [l - s, -r, Math.PI]; s -= 2 * l; const a = s / r; return [-l - Math.sin(a) * r, -Math.cos(a) * r, Math.PI + a];
}
export const BOOTHS = [-15, -9, -3, 3, 9, 15].map((x) => [x, -24.5]); // open cabins: a counter to the back wall, where the passengers come from, and room for one officer
// rows of five seats: middle, and the way they look (1: to the street, -1: to the belts)
export const SEATS = [[-15.5, -6.6, -1], [-15.5, -5.5, 1], [-23, -6.6, -1], [-23, -5.5, 1], [15.5, -6.6, -1], [15.5, -5.5, 1], [-20, 4.6, -1], [-27, 4.6, -1], [14.5, 5.4, -1], [21.5, 5.4, -1]];
export const CAFE = { x: 39.6, z0: -7.4, z1: 1.4, tables: [[33.6, -5.6], [30, -3], [34.2, -0.8], [30.4, 1.4], [34.4, 3.6]] };
export const chairs = CAFE.tables.flatMap(([x, z], i) => [0, 1].map((k) => { const a = i * 0.9 + k * Math.PI + 0.4; return [x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a + Math.PI]; }));
export const INFO = { x: -39.4, z0: -7, z1: -1.6 };
export const RAILS = [-4.2, 4.2]; // low rails beside the way out of the baggage hall, z -9.6 to -6.4
export const BINS = [[-11, -8.9], [11, -8.9], [-7.4, 7.6], [26.6, 6.9]];
export const TROLLEYS = [...[0, 1, 2, 3, 4].map((i) => [-6.2 - i * 0.34, -21.6, Math.PI / 2]), ...[0, 1, 2, 3].map((i) => [10.6 + i * 0.36, 11.2, Math.PI / 2])];
export const BENCHES = [[-20, 10.4], [20, 10.4], [-38, 10.4], [38, 10.4], [54, 4], [-54, 4]];
export const POSTS = [...Array(45)].map((_, i) => (i - 22) * 3).filter((x) => (x < -0.5 || x > 7) && Math.abs(x - CROSS.x) > CROSS.w / 2); // steel posts along the kerb, not at the crossing and not where the bag goes into the car
export const TAXIS = [[10.4, 16.5], [16.4, 16.5], [22.6, 16.5]], DROP = [[-23, 16.55, 'suv', '#e9eaea'], [-30, 16.6, 'van', '#c3c6c8']];
// parked cars in the car park: x, z, looking up or down, number
export const LOTCARS = (() => { const l = []; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (const [z, d] of [[50, 0], [61, 1], [66.2, 0], [77.4, 1]]) for (let x = -57; x <= 57; x += 3) if (r() < 0.36) l.push([x + r() * 0.2, z, d * Math.PI, Math.floor(r() * 97)]); return l; })();

/* ---------- people ---------- */
// who, x, z, where they look, what they hold, and the round they walk. The first ones stand where you see them at once. desk: an officer in his cabin, in a plain dark uniform
const to = (x, z, a, b) => Math.atan2(a - x, b - z), OUT = [0, -9];
const inChair = (i) => ({ x: chairs[i][0], z: chairs[i][1], f: chairs[i][2] }), inRow = (r, i) => ({ x: SEATS[r][0] + (i - 2) * 0.6, z: SEATS[r][1], f: SEATS[r][2] > 0 ? 0 : Math.PI });
export const FOLK = [
  { m: 'dana', x: 5.1, z: 4.4, f: to(5.1, 4.4, ...OUT), has: 'flowers' }, { m: 'zaid-kid', x: 6, z: 5, f: to(6, 5, ...OUT), has: 'balloons' }, { m: 'hamzeh', x: -13, z: 11.6, f: 1.6, has: 'case', walk: [[-32, 12.2], [-6, 12.2]] },
  { m: 'omar-student', x: -8.6, z: 3.6, f: to(-8.6, 3.6, ...OUT), has: 'sign' }, { m: 'leen-student', x: 1.6, z: -12.4, f: 0, has: 'case', walk: [[1.4, -5.6], [7.4, 1.4], [24, 1.6], [24, -4.2], [6, -4.9], [1.4, -5.6], [1.4, -12.6]] }, { m: 'salma-kid', x: -9.5, z: 3, f: to(-9.5, 3, ...OUT) },
  { m: 'abu-samer-bus-driver', x: -2.8, z: -24.35, f: Math.PI, desk: 1 }, { m: 'salem', x: -2.9, z: -25.95, f: 0 }, // from here on: not on phones
  { m: 'hamzeh', x: 3.2, z: -24.35, f: Math.PI, desk: 1 }, { m: 'abu-mahmoud-vegetables', x: 3.1, z: -25.95, f: 0, has: 'case' }, { m: 'um-khaled', x: 6.9, z: 4.3, f: to(6.9, 4.3, ...OUT) }, { m: 'yazan-coffee-seller', phone: 1, x: 41.6, z: -3, f: -Math.PI / 2 }, { m: 'rima-baker', x: 38.4, z: -3.4, f: Math.PI / 2 }, { m: 'faris-cashier', x: -41.4, z: -4.3, f: Math.PI / 2 },
  // sit: in a chair of the cafe (chairs) or on a row of seats; cup: a coffee in the hand; dye: another colour for the clothes, so that nobody looks the same
  { m: 'raneem', phone: 1, ...inChair(2), sit: 1, cup: 1 }, { m: 'omar-student', ...inChair(3), sit: 1, dye: [120, 52, 44] }, { m: 'abu-mahmoud-vegetables', ...inChair(4), sit: 1, cup: 1, dye: [112, 104, 86] }, { m: 'salem', ...inChair(5), sit: 1 }, { m: 'leen-student', ...inChair(7), sit: 1, cup: 1, dye: [58, 92, 84] },
  { m: 'doctor', x: 38.4, z: -1.7, f: Math.PI / 2 }, { m: 'salma-kid', ...inRow(8, 3), sit: 1 }, { m: 'abu-samer-bus-driver', phone: 1, ...inRow(8, 1), sit: 1, dye: [96, 84, 66] }, { m: 'omar-student', ...inRow(6, 2), sit: 1, dye: [52, 78, 112] }, { m: 'dana', ...inRow(1, 3), sit: 1, dye: [146, 118, 60] },
  { m: 'faris-cashier', x: 14, z: 1.2, f: 0, has: 'case', dye: [70, 78, 84], walk: [[-13, 0.8], [-30, 0.6], [-13, -1.6], [14, 1.2]] }, { m: 'raneem', x: 30, z: 11.9, f: 0, has: 'case', walk: [[8, 12.1], [30, 11.9]] }, { m: 'yazan-coffee-seller', x: -20, z: -12.6, f: Math.PI, dye: [64, 66, 72] },
];

/* ---------- what you bump into ---------- */
const R = (x0, x1, z0, z1, wall = 0) => ({ x0, x1, z0, z1, wall }), C = (x, z, r) => ({ x, z, r }), at = (x, z, hw, hl) => R(x - hw, x + hw, z - hl, z + hl), W = HALL.x, F = HALL.front;
export const SOLID = [
  R(-W, -HALL.door, F - 0.5, F + 0.15), R(HALL.door, W, F - 0.5, F + 0.15), R(-W - 0.4, -W + 0.4, HALL.back - 0.4, F + 0.15, 1), R(W - 0.4, W + 0.4, HALL.back - 0.4, F + 0.15, 1), R(-W - 0.4, W + 0.4, HALL.back - 0.4, HALL.back + 0.35, 1),
  R(-W, -HALL.gap, HALL.split - 0.12, HALL.split + 0.12), R(HALL.gap, W, HALL.split - 0.12, HALL.split + 0.12),
  ...BELTS.flatMap((b) => [at(b.x, b.z, RING.l, RING.out), C(b.x - RING.l, b.z, RING.out), C(b.x + RING.l, b.z, RING.out)]), ...BOOTHS.map(([x, z]) => at(x, z, 1.2, 0.95)),
  ...SEATS.map(([x, z]) => at(x, z, 1.6, 0.36)), R(CAFE.x - 0.42, CAFE.x + 0.42, CAFE.z0, CAFE.z1), R(43.4, 45, CAFE.z0, CAFE.z1), ...CAFE.tables.map(([x, z]) => C(x, z, 0.4)), ...chairs.map(([x, z]) => C(x, z, 0.24)),
  R(INFO.x - 0.4, INFO.x + 0.4, INFO.z0, INFO.z1), ...RAILS.map((x) => R(x - 0.06, x + 0.06, -9.8, -6.4)), ...BINS.map(([x, z]) => C(x, z, 0.3)),
  ...COLUMNS.map(([x, z]) => C(x, z, 0.5)), R(-8.1, -5.8, -22, -21.2), R(10.2, 12.2, 10.8, 11.6), ...BENCHES.map(([x, z]) => at(x, z, 1.7, 0.32)), ...POSTS.map((x) => C(x, 14.3, 0.1)), C(9, 13.6, 0.08),
  ...TAXIS.map(([x, z]) => at(x, z, 2.42, 0.95)), ...DROP.map(([x, z]) => at(x, z, 2.5, 0.98)), ...LOTCARS.map(([x, z]) => at(x, z, 0.95, 2.35)), ...BEDS.map((x) => at(x, BED.z, BED.hw, BED.hl)), ...PITS.map(([x, z]) => at(x, z, 0.45, 0.45)),
];
// out of everything solid: a person is a circle. more: cars that drive past
export function push(x, z, r, more = []) {
  if (x < -230 || x > 230 || z < -40 || z > 90) return [x, z];
  for (let n = 0; n < 3; n++) { let hit = false; for (const l of [SOLID, more]) for (const s of l) {
    if (s.r) { const dx = x - s.x, dz = z - s.z, m = s.r + r; if (Math.abs(dx) >= m || Math.abs(dz) >= m) continue; const d = Math.hypot(dx, dz) || 0.01; if (d < m) { x = s.x + (dx / d) * m; z = s.z + (dz / d) * m; hit = true; } continue; }
    if (x <= s.x0 - r || x >= s.x1 + r || z <= s.z0 - r || z >= s.z1 + r) continue; const a = Math.max(s.x0, Math.min(s.x1, x)), b = Math.max(s.z0, Math.min(s.z1, z)), dx = x - a, dz = z - b, d = Math.hypot(dx, dz);
    if (d >= r) continue; hit = true; if (d > 1e-6) { x = a + (dx / d) * r; z = b + (dz / d) * r; continue; } // round the corners
    const o = [x - s.x0, s.x1 - x, z - s.z0, s.z1 - z], i = o.indexOf(Math.min(...o)); if (i === 0) x = s.x0 - r; else if (i === 1) x = s.x1 + r; else if (i === 2) z = s.z0 - r; else z = s.z1 + r;
  } if (!hit) break; }
  return [x, z];
}
export const wall = (x, z) => SOLID.some((s) => s.wall && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1); // where the camera stops
export const inHall = (x, z) => Math.abs(x) < HALL.x && z > HALL.back && z < HALL.front;
// the paving is 15 cm over the road
export const paved = (x, z) => (z > -60 && z < ROAD[0]) || (z > ROAD[1] && z < 42 && !(x > GATE[0] && x < GATE[1])), foot = (x, z) => (Math.abs(x) < 700 && paved(x, z) ? 0.15 : 0);
// is a camera free here? Not in a car, a wall or a desk
export const clear = (x, z, r = 0.35) => { const [a, b] = push(x, z, r, [at(TAXI[0], TAXI[1], 2.5, 1)]); return Math.hypot(a - x, b - z) < 0.02; };
// ways to walk, for the check: [name, from, ...places]
export const WAYS = [
  ['start, Abu Laith', START, ABU], ['Abu Laith, taxi', ABU, [3.4, 15.1]], ['start, taxi', START, [2.6, 14.8]], ['start, the way out of the baggage hall', START, [0, -6], [0, -12]],
  ['round belt 1', [0, -12.4], [-9.6, -12.6], [-26.6, -12.6], [-26.6, -19.8], [-8, -19.8], [0, -19]], ['round belt 2', [0, -12.4], [9, -12.6], [26.6, -12.6], [26.6, -19.8], [8, -19.8], [0, -19]],
  ['through the passport desks', [0, -19], [0, -27.6], [6, -27.6], [6, -20], [12, -20], [12, -27.6], [-12, -27.6], [-12, -20.6], [-9.2, -19.9]], ['to the cafe', START, [8, 1.6], [27.4, 1.6], [32, -3.2], [38.4, -3]], ['to the seats', START, [-8, -1.2], [-15.5, -4.4], [-23, -4.4], [-31, -4.4]], ['to the information desk', START, [-12, 1.2], [-38, 1.2], [-38, -4.3]],
  ['out and along the kerb', START, [0, 11.8], [-34, 12.6], [34, 12.6], [0, 12]], ['over the crossing', [-14.6, 12.6], [-14.6, 14.9], [-14.6, 33]], ...FOLK.filter((p) => p.walk).map((p) => [p.m + ' walks', [p.x, p.z], ...p.walk, p.walk[0]]),
];
