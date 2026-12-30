// Basement one of the mall: where its corridor, shops, lifts, escalator and the laser tag hall stand, and how you walk there.
// No drawing and nothing from the page: the worker reads this too. How it looks: basement.js, lasertag.js. Playing: laser-play.js.
// a: metres along the north wall of the mall, b: metres to the south, as in plan.js. Heights: metres above this floor.
export const CEIL = 3.7; // height of the ceiling in the corridor
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const edge = (p, x, z) => { let o = [1e9, 0, 0]; for (let i = 0, n = p.length; i < n; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % n], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz); if (d < o[0]) o = [d, qx, qz]; } return o; };

/* ---------- the escalator: its lower end, the way up, length, half width. Same form as STAIRS in plan.js ---------- */
export const ESC = { a: 52.45, b: 70, da: 0, db: -1, len: 11, w: 1.25 };
// the openings in the ground floor: over the escalator and round the two lifts (their places are LIFTS in mall.js)
export const WELL = [[ESC.a - ESC.w, ESC.b], [ESC.a - ESC.w, ESC.b - ESC.len], [ESC.a + ESC.w, ESC.b - ESC.len], [ESC.a + ESC.w, ESC.b]];
const LIFT = [[58.2, 104.5], [58.6, 109.2]].map(([a, b]) => ({ a, b, r: 1.75 }));
export const SHAFTS = LIFT.map((l) => Array.from({ length: 20 }, (_, i) => { const t = (i / 20) * Math.PI * 2; return [l.a + Math.cos(t) * l.r, l.b + Math.sin(t) * l.r]; }));

/* ---------- the laser tag hall, 24 x 18 m ---------- */
export const HALL = { a0: 12, a1: 36, b0: 96.5, b1: 114.5, top: 4.2, door: { a: 36, b: 100, w: 2.4 }, mid: [24, 105.5] };
const twin = (l, f) => [...l, ...l.map(f)], M = HALL.mid, turn = ([a, b]) => [2 * M[0] - a, 2 * M[1] - b]; // the hall is the same when you turn it half round: fair for both sides
export const START = [[[33.8, 112.8], [31.6, 113.3], [34.6, 110.4]]]; START.push(START[0].map(turn)); // blue, orange. The first one of blue is the player
// things to hide behind: middle, half width, half depth, height. The two high ones hide the door
export const WALLS = twin([{ a: 33, b: 100, w: 0.15, d: 2, h: 3.4, high: true }, { a: 28.6, b: 100.2, w: 0.2, d: 1.4, h: 1.38 }, { a: 28, b: 109.4, w: 1.6, d: 0.2, h: 1.38 }, { a: 32.4, b: 106.6, w: 1.5, d: 0.2, h: 1.38 }, { a: 24.2, b: 99.6, w: 1.5, d: 0.2, h: 1.38 }, { a: 28.4, b: 112.6, w: 0.2, d: 1, h: 1.38 }, { a: 28.8, b: 105.4, w: 0.2, d: 1.2, h: 1.38 }], (o) => { const [a, b] = turn([o.a, o.b]); return { ...o, a, b, two: true }; })
  .concat({ a: M[0], b: M[1], w: 0.8, d: 0.8, h: 2.3, mid: true });

/* ---------- outline, going clockwise seen from above ---------- */
const OUT = [[51.15, 58.9], [53.75, 58.9], [53.75, 70], [56, 70], [56, 79.6], [60.6, 79.6], [60.6, 88.4], [56, 88.4], [56, 101], [60.6, 101], [60.6, 113], [47, 113], [47, 95], [46.2, 95], [46.2, 104], [37.5, 104], [37.5, 101.2], [36, 101.2], [36, 114.5], [12, 114.5], [12, 96.5], [36, 96.5], [36, 98.8], [37.5, 98.8], [37.5, 95], [5, 95], [5, 88], [47, 88], [47, 70], [51.15, 70]];
export const LOBBY = { a0: 37.5, a1: 46.2, b0: 95, b1: 104 }, TRAVEL = { a0: 56, a1: 60.6, b0: 79.6, b1: 88.4 }, PARK = { a: 5, b0: 88, b1: 95 };
export const PAY = { a: 41.8, b: 101 }; // where you stand to pay for a round
export const DESK = { a: 41.8, b: 102.6, w: 2.1, d: 0.36, h: 1.05 };
// other things with corners: the counter of the laser tag, the desk of the travel office, benches
export const BENCH = [{ a: 47.62, b: 80, w: 0.28, d: 1.2 }, { a: 47.62, b: 99.6, w: 0.28, d: 1.2 }, { a: 22, b: 94.4, w: 1.2, d: 0.28 }];
const BOX = [...WALLS, DESK, { a: 59, b: 84, w: 0.4, d: 1.5, h: 0.78 }, ...BENCH.map((q) => ({ ...q, h: 0.45 }))];
export const COLUMNS = [[55.35, 74], [55.35, 93], [9, 94.4], [15.5, 94.4], [29, 94.4]].map(([a, b]) => ({ a, b, r: 0.3 }));
export const BIN = { a: 55.6, b: 95.6, r: 0.24 };
const solid = [...LIFT, ...COLUMNS, BIN, { a: 57.7, b: 83.2, r: 0.3 }, { a: 57.7, b: 84.9, r: 0.3 }].map((s) => ({ a: s.a, b: s.b, r: s.r, f: 'B1' })); // the last two: chairs of the travel office

// the shops you walk into. n: the way the front looks, [a, b]. The rest works like the shops upstairs (Mall in plan.js)
const rooms = [{ kind: 'pharmacy', seed: 25, a: 40.6, w: 8.4 }, { kind: 'phones', seed: 83, a: 29.6, w: 6.4 }, { kind: 'gifts', seed: 84, a: 20, w: 6.4 }].map((r) => ({ ...r, id: 'mall_B1_' + r.kind, b: 88, n: [0, 1], d: 7.5, door: (r.seed % 2 ? 1 : -1) * Math.round((r.w / 2 - 1.7) * 5) / 5 }));
const seats = BENCH.flatMap((q) => [-0.8, 0, 0.8].map((e) => (q.d > q.w ? { a: q.a + 0.04, b: q.b + e, f: 'B1', yaw: Math.PI / 2, h: 0.45 } : { a: q.a + e, b: q.b - 0.04, f: 'B1', yaw: Math.PI, h: 0.45 })));

export const inHall = (a, b, m = 0) => a > HALL.a0 - m && a < HALL.a1 + m && b > HALL.b0 - m && b < HALL.b1 + m;
const nook = (a, b) => Math.abs(a - ESC.a) < ESC.w + 0.06 && b < ESC.b && b > ESC.b - ESC.len - 0.2, ramp = (b) => (B1.drop * Math.max(0, Math.min(ESC.len, ESC.b - b))) / ESC.len;
export const B1 = {
  name: 'B1', drop: 5.2, head: 4.2, // head: this level begins so many metres over its floor (you come down an escalator)
  outline: OUT, solid, rooms, seats, esc: ESC, well: WELL, shafts: SHAFTS, lifts: LIFT.map(({ a, b }) => ({ a, b })),
  floor(a, b, m = 0) { return inside(OUT, a, b) && (!m || edge(OUT, a, b)[0] >= m) && !BOX.some((o) => Math.abs(a - o.a) < o.w + m && Math.abs(b - o.b) < o.d + m) && !(m && nook(a, b)); },
  // shoppers stay out of here
  quiet: (a, b) => inHall(a, b, 2) || (a > LOBBY.a0 - 0.5 && a < LOBBY.a1 + 0.5 && b > LOBBY.b0),
  push(a, b, r) {
    for (let n = 0; n < 4; n++) {
      { const inn = inside(OUT, a, b), [l, qa, qb] = edge(OUT, a, b); if (!inn || l < r) { const s = inn ? 1 : -1, m = l || 1e-3; a = qa + ((a - qa) / m) * s * (r + 0.001); b = qb + ((b - qb) / m) * s * (r + 0.001); } }
      for (const o of BOX) { const p = a - o.a, q = b - o.b, ca = Math.max(-o.w, Math.min(o.w, p)), cb = Math.max(-o.d, Math.min(o.d, q)), ea = p - ca, eb = q - cb, e = Math.hypot(ea, eb); if (e >= r) continue; if (e > 1e-4) { a += (ea / e) * (r - e); b += (eb / e) * (r - e); } else if (o.w - Math.abs(p) < o.d - Math.abs(q)) a = o.a + (Math.sign(p) || 1) * (o.w + r); else b = o.b + (Math.sign(q) || 1) * (o.d + r); }
      for (const o of solid) { const d = Math.hypot(a - o.a, b - o.b), m = o.r + r - d; if (m > 0) { a += ((a - o.a) / (d || 1)) * m; b += ((b - o.b) / (d || 1)) * m; } }
    }
    return [a, b];
  },
  // may the camera be here? h: metres above this floor
  clear(a, b, h) {
    if (h < 0.2) return false;
    if (h > B1.drop + 0.2) return a > 51 && a < 54.5 && b > 54 && b < 70.5 && h < B1.drop + 3.4; // it follows you down from the ground floor
    if (nook(a, b)) return Math.abs(a - ESC.a) < ESC.w - 0.1 && b > ESC.b - ESC.len + 0.2 && h > ramp(b) + 0.35;
    for (const l of LIFT) { const d = Math.hypot(a - l.a, b - l.b); if (d < l.r - 0.15) return true; if (d < l.r + 0.15) return false; }
    if (!inside(OUT, a, b) || edge(OUT, a, b)[0] < 0.3 || h > (inHall(a, b) ? HALL.top : CEIL) - 0.25) return false;
    if (a > HALL.a1 - 0.3 && a < LOBBY.a0 + 0.3 && b < HALL.b1 && b > HALL.b0 && h > 2.4 && Math.abs(b - HALL.door.b) < HALL.door.w / 2) return false; // over the door
    for (const o of BOX) if (Math.abs(a - o.a) < o.w + 0.2 && Math.abs(b - o.b) < o.d + 0.2 && h < o.h + 0.2) return false;
    return !COLUMNS.some((o) => Math.hypot(a - o.a, b - o.b) < o.r + 0.2);
  },
  // walks for check-mall: a name, then points. Each walk starts at its first point
  ways: [
    ['basement: along the corridor to the parking wall', [52.4, 72], [51.5, 91.5], [6, 91.5], [51.5, 91.5], [55, 104.5]],
    ['basement: from the escalator to both lifts', [52.4, 72], [51.5, 100], [55.2, 104.5], [55.2, 109.2], [51.5, 100]],
    ['basement: travel office, in and out', [53, 84], [57, 81.2], [59, 81.2], [57, 81.2], [57, 87], [53, 87]],
    ['basement: laser tag, to the counter and back', [44, 92], [42, 98], [PAY.a, PAY.b], [42, 98], [44, 92]],
    ['laser tag: in, all round the hall, out', [39, 100], [35, 100], [34.6, 103.6], [30.6, 104.2], [30.6, 108], [33.8, 112.8], [30, 113.4], [26, 111.2], [21.4, 113.4], [13.2, 113.4], [13.2, 107.2], [17.4, 106.8], [17.4, 103], [13.2, 98.2], [18, 97.6], [18, 100.4], [22.1, 100.4], [22.2, 103], [24, 103.6], [26.8, 104], [26.6, 98.2], [30.6, 98], [34.6, 97.4], [35, 100], [39, 100]],
  ],
};
