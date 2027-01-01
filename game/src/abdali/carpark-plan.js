// Basement two of the mall, the car park: where its walls, bays, columns, lobby and cars stand, and how you walk there. No drawing here. How it looks: carpark.js.
// Metres of the mall: a along the north wall, b to the south. Heights are metres over the floor of this level.
// You reach it by the two lifts, or by car: parking.js puts your car in a free bay. The ramp down here stays closed.
export const DROP = 9.4, HIGH = 3.3; // DROP: metres under the ground floor
export const BOX = { a0: 22, b0: 82, a1: 92, b1: 132 }, LIFT2 = [{ a: 58.2, b: 104.5 }, { a: 58.6, b: 109.2 }], LIFT_R = 1.75; // the lifts must be the same as LIFTS in mall.js
export const BAY = { w: 2.5, l: 5, a0: 27, n: 24 };
// six rows of bays. open: the side of the lane, 1 to the south, -1 to the north. skip: no bay there
const MID = [8, 9, 10, 11, 12, 13, 14, 15];
export const ROWS = [
  { b0: 82, b1: 87, open: 1, wall: true, skip: [] }, { b0: 93.5, b1: 98.5, open: -1, skip: [9] }, { b0: 98.5, b1: 103.5, open: 1, skip: MID },
  { b0: 110.5, b1: 115.5, open: -1, skip: MID }, { b0: 115.5, b1: 120.5, open: 1, skip: [9] }, { b0: 127, b1: 132, open: -1, wall: true, skip: [] },
];
export const LANES = [90.25, 107, 123.75]; // the middle of the three lanes
export const ZEBRA = { a0: 49.5, a1: 52 }; // the way for walkers, from lane to lane
// the columns: four lines, each with its letter and colour
export const ZONES = [{ letter: 'A', b: 86.6, color: '#2b7a78' }, { letter: 'B', b: 98.5, color: '#c1903a' }, { letter: 'C', b: 115.5, color: '#a9563c' }, { letter: 'D', b: 127.4, color: '#3d6390' }];
export const COLUMN = 0.26, COLUMNS = ZONES.flatMap((z, k) => Array.from({ length: 9 }, (_, i) => ({ a: BAY.a0 + i * 7.5, b: z.b, zone: k, name: z.letter + (i + 1) })));
// the glass lobby round the lifts. core: the wall the lifts stand in
export const LOBBY = { a0: 51.6, a1: 61.4, b0: 101.6, b1: 112.1, core: 58.4, high: 2.85, door: [105.7, 108.1] };
export const RAMP = { a0: 92, a1: 97, b0: 103.5, b1: 110.5, high: 2.8, up: 0.9 };
export const MACHINE = { a: 54.2, b: 102.02 }, BIN = { a: 52.15, b: 109.4 };
// the parked cars: row, bay, model, nose to the lane or not, colour
const hy = 'hybrid', sa = 'saloon', mi = 'mini', su = 'suv';
export const CARS = [
  [0, 3, hy, 0, '#d8dadb'], [0, 4, sa, 1, '#54595e'], [0, 8, su, 0, '#e9eaea'], [0, 13, mi, 0, '#7c1f22'], [0, 14, hy, 0, '#23262a'], [0, 19, sa, 1, '#c3c6c8'],
  [1, 6, su, 1, '#27406b'], [1, 7, hy, 0, '#f1f1ee'], [1, 12, sa, 0, '#9fa4a6'], [1, 17, mi, 1, '#e6e7e6'],
  [2, 2, sa, 0, '#e9eaea'], [2, 6, mi, 0, '#b9ad97'], [2, 18, hy, 1, '#8d9296'], [3, 5, su, 0, '#23262a'], [3, 19, hy, 0, '#e9eaea'], [3, 20, sa, 0, '#27406b'],
  [4, 11, su, 1, '#8d9296'], [4, 14, hy, 0, '#c3c6c8'], [5, 7, sa, 0, '#d8dadb'], [5, 16, su, 0, '#f1f1ee'],
].map(([row, bay, kind, out, color], i) => { const r = ROWS[row], j = (k) => ((i * k) % 7) / 7 - 0.5; return { row, bay, kind, color, a: BAY.a0 + (bay + 0.5) * BAY.w + j(3) * 0.16, b: (r.b0 + r.b1) / 2 + j(5) * 0.16, yaw: ((r.open > 0) === !!out ? 0 : Math.PI) + j(2) * 0.03 }; }); // yaw 0: the nose looks south

/* ---------- walking ---------- */
const outline = [[BOX.a0, BOX.b0], [BOX.a1, BOX.b0], [BOX.a1, BOX.b1], [BOX.a0, BOX.b1]];
// round things
const solid = [...COLUMNS.map((c) => ({ a: c.a, b: c.b, f: 'B2', r: COLUMN })), ...LIFT2.map((l) => ({ a: l.a, b: l.b, f: 'B2', r: LIFT_R })), { ...MACHINE, f: 'B2', r: 0.42 }, { ...BIN, f: 'B2', r: 0.24 }];
// square things: the walls of the lobby, the core with the lifts, and the cars. Cars side by side are one block: nobody gets caught between two doors
const T = 0.06, L = LOBBY, boxes = [
  [L.a0, L.b0 - T, L.core, L.b0 + T], [L.a0, L.b1 - T, L.core, L.b1 + T], [L.a0 - T, L.b0 - T, L.a0 + T, L.door[0]], [L.a0 - T, L.door[1], L.a0 + T, L.b1 + T], [L.core, L.b0 - T, L.a1 + T, L.b1 + T],
];
for (let i = 0; i < CARS.length; i++) { const c = CARS[i], r = ROWS[c.row]; if (CARS[i - 1]?.row === c.row && CARS[i - 1].bay === c.bay - 1) continue; let e = c; for (let j = i + 1; CARS[j]?.row === c.row && CARS[j].bay === e.bay + 1; j++) e = CARS[j]; boxes.push([c.a - 0.96, r.wall && r.open > 0 ? r.b0 - 1 : c.b - 2.42, e.a + 0.96, r.wall && r.open < 0 ? r.b1 + 1 : c.b + 2.42]); }
const floor = (a, b) => a > BOX.a0 && a < BOX.a1 && b > BOX.b0 && b < BOX.b1;
const inBox = (a, b, [p, q, s, t], m) => a > p - m && a < s + m && b > q - m && b < t + m;
export const B2 = {
  name: 'B2', drop: DROP, high: HIGH, outline, solid, boxes, floor, lifts: LIFT2, rooms: [],
  // keeps a person of radius r on the floor, outside walls and things
  push(a, b, r) {
    for (let n = 0; n < 4; n++) {
      for (const q of boxes) { if (!inBox(a, b, q, r)) continue; const l = [[a - q[0] + r, -1, 0], [q[2] + r - a, 1, 0], [b - q[1] + r, 0, -1], [q[3] + r - b, 0, 1]].sort((x, y) => x[0] - y[0])[0]; a += l[1] * l[0]; b += l[2] * l[0]; }
      for (const o of solid) { const d = Math.hypot(a - o.a, b - o.b), m = o.r + r - d; if (m > 0) { a += ((a - o.a) / (d || 1)) * m; b += ((b - o.b) / (d || 1)) * m; } }
      a = Math.max(BOX.a0 + r, Math.min(BOX.a1 - r, a)); b = Math.max(BOX.b0 + r, Math.min(BOX.b1 - r, b));
    }
    return [a, b];
  },
  // may the camera be here? h: metres over this floor. Inside a lift it may, so you see yourself on the way down
  clear(a, b, h) {
    if (LIFT2.some((l) => Math.hypot(l.a - a, l.b - b) < LIFT_R - 0.2)) return h > 0.2;
    if (a < BOX.a0 + 0.25 || a > BOX.a1 - 0.25 || b < BOX.b0 + 0.25 || b > BOX.b1 - 0.25 || h < 0.2 || h > 2.4) return false;
    if (inBox(a, b, boxes[4], 0.2) || (h < 1.8 && boxes.slice(5).some((q) => inBox(a, b, q, 0.15)))) return false;
    return !COLUMNS.some((c) => Math.hypot(c.a - a, c.b - b) < COLUMN + 0.15);
  },
  // walks for check-mall: from the first point to each next one
  ways: [
    ['from lift 1 to the bank machine', [55.35, 104.5], [54.2, 103.2]], ['from lift 2 to the door', [55.75, 109.2], [54, 106.9], [50.4, 106.9]],
    ['round the north lane', [50.4, 106.9], [50.75, 99.8], [50.75, 90.25], [24.5, 90.25], [24.5, 107], [50.4, 106.9]], ['round the north-east', [50.75, 90.25], [89.5, 90.25], [89.5, 107], [64.5, 107], [64.5, 100.1], [50.6, 100.1], [50.4, 106.9]],
    ['round the south lane', [50.4, 106.9], [50.75, 114], [50.75, 123.75], [24.5, 123.75], [24.5, 107], [50.4, 106.9]], ['round the south-east', [50.75, 123.75], [89.5, 123.75], [89.5, 107], [64.5, 107], [64.5, 113.8], [50.6, 113.8], [50.4, 106.9]],
    ['to the closed ramp', [89.5, 107], [91.5, 107], [89.5, 107]], ['back into lift 1', [50.4, 106.9], [54, 106.9], [55.35, 104.5]], ['back into lift 2', [50.4, 106.9], [54, 106.9], [55.75, 109.2]],
  ],
};
