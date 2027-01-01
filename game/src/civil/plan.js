// The Civil Status and Passports office in Tabarbour: where everything is and how you walk. The page, the map worker and the test use this.
// The house is the real one on the map (Al-Shahid Street); its look and its rooms are our own idea.
// a goes to the right when you look out of the front door, b = 0 is the front wall, smaller to the back (like the rooms of src/city/rooms.js). Metres.
export const CIVIL = -949612544, MID = [-125.3, -4973.35], YAW = -0.10871;
export const HALF = 19.8, DEEP = 50.6, HALL = { w: 19.3, d: 25.6, h: 4.7 }, GATE = 1.8; // GATE: half the front door
const s = Math.sin(YAW), c = Math.cos(YAW);
export const toWorld = (a, b) => [MID[0] + a * c + b * s, MID[1] - a * s + b * c];
export const toLocal = (x, z) => { const p = x - MID[0], q = z - MID[1]; return [p * c - q * s, p * s + q * c]; };
// the windows of the long counter. what: which papers, see play.js
const AT = [-15.4, -11, -6.6, -2.2, 2.2, 6.6, 11, 15.4], SERVE = ['birth', 'birth', 'family', 'id', 'id', 'passport', 'passport', 'pay'];
export const COUNTER = -26.05, WINDOWS = AT.map((a, i) => ({ n: i + 1, a, b: COUNTER + 1.05, clerk: [a, COUNTER - 1.05], what: SERVE[i] }));
export const MACHINE = { a: -3.4, b: -5.2 }, DESK = { a: 6.4, b: -6.2 }, GUARD = { a: 3.1, b: -2.3 }, COPY = { a: 16.4, b: -9.4 }, PHOTO = { a: -17.6, b: -9.4 }, POLE = { a: 1, b: 13.4 };
export const COLUMNS = [-10.6, 10.6].flatMap((a) => [-8.4, -15.2, -22].map((b) => [a, b]));
// the metal benches: rows of four seats that look at the counter
export const ROWS = [-10.6, -12.6, -14.6, -16.6, -18.6].flatMap((b) => [-7.2, -3.4, 3.4, 7.2].map((a) => ({ a, b })));
export const SEAT = 0.62, SEATS = ROWS.flatMap((r) => [-1.5, -0.5, 0.5, 1.5].map((i) => ({ a: r.a + i * SEAT, b: r.b, h: 0.44 })));
// the other places where you can do something: { a, b } is where you stand
export const SPOTS = { guard: { a: 2.5, b: -3.7, r: 1.3 }, machine: { a: -3.4, b: -4.3, r: 1.2 }, desk: { a: 6.4, b: -5.1, r: 1.5 }, copy: { a: 15.5, b: -9.4, r: 1.5 }, photo: { a: -15.9, b: -9.4, r: 1.3 }, cooler: { a: -18.2, b: -13.1, r: 0.9 }, manager: { a: -18.5, b: -16.5, r: 1.1 }, archive: { a: -18.5, b: -21.5, r: 1.1 }, accounts: { a: 18.5, b: -15.5, r: 1.1 }, toilets: { a: 18.5, b: -23, r: 1.1 }, tourist: { a: 9.9, b: -4.6, r: 1.6 }, tea: { a: 9.4, b: 2.3, r: 1.7 }, form: { a: -9.4, b: 2.3, r: 1.7 } };
export const CART = { a: 9.4, b: 1.15 }, TABLE = { a: -9.4, b: 1.15 }, TAXIS = [[17.5, 9.5], [17.5, 15.5]];
export const POTS = [[-6.4, 0.75], [6.4, 0.75], [-12.4, 0.75], [12.4, 0.75]];
// what you walk round in the hall: w, d are half sizes
export const SOLID = [
  ...ROWS.map((r) => ({ a: r.a, b: r.b, w: SEAT * 2 + 0.02, d: 0.3 })), ...COLUMNS.map(([a, b]) => ({ a, b, w: 0.34, d: 0.34 })),
  { ...MACHINE, w: 0.3, d: 0.26 }, { ...DESK, w: 1.7, d: 0.42 }, { a: GUARD.a + 0.9, b: GUARD.b, w: 0.5, d: 0.35 }, { a: -1.05, b: -2.3, w: 0.09, d: 0.3 }, { a: 1.05, b: -2.3, w: 0.09, d: 0.3 },
  { ...COPY, w: 0.4, d: 2.1 }, { a: PHOTO.a, b: PHOTO.b, w: 1.1, d: 0.95 }, { a: -18.9, b: -14, w: 0.3, d: 0.3 }, { a: 18.9, b: -20, w: 0.3, d: 0.3 },
];
// the rooms behind the doors: the manager's office and the archive. They lie behind the counter; you come in and go out through a door that is dark for a moment
// in: where you stand when you come in. solid: [a, b, half width, half depth, height]
const SHELF = [-6.2, -3.4, -0.6, 2.2, 5, 7.8];
export const ROOMS = {
  manager: { a0: -18.6, a1: -9.4, b0: -39.8, b1: -32.2, h: 3.1, in: [-10.6, -33.3], solid: [[-14.4, -36.9, 1.25, 0.5, 1], [-12.9, -35.2, 0.3, 0.3, 0.9], [-15.9, -35.2, 0.3, 0.3, 0.9], [-18.05, -34.9, 0.5, 1.35, 0.8], [-14.4, -39.5, 2.2, 0.3, 2], [-9.9, -38.6, 0.4, 0.5, 1.4]] },
  archive: { a0: -8.6, a1: 13.8, b0: -48.8, b1: -32.2, h: 3.3, in: [11.6, -33.3], solid: [...SHELF.flatMap((a) => [[a, -38.4, 0.42, 2.7, 2.5], [a, -45.2, 0.42, 2.7, 2.5]]), [11.4, -38.2, 1, 0.45, 1], [13.3, -42.6, 0.4, 1.3, 1.5]] },
};
export const SHELVES = SHELF, ABED = { a: 11.4, b: -39.1 }, BOSS = { a: -14.4, b: -37.9 };
// the boxes with the name of your grandfather: on which shelf, at which side, and where
export const BOXES = [{ n: 2, side: 1, b: -37.4, y: 1.28 }, { n: 5, side: -1, b: -44.3, y: 0.78 }, { n: 1, side: 1, b: -46.4, y: 1.28 }, { n: 4, side: 1, b: -39.6, y: 1.78 }].map((q) => ({ ...q, a: SHELF[q.n - 1] + q.side * 0.3, stand: [SHELF[q.n - 1] + q.side * 1, q.b] }));
export const roomAt = (a, b, m = 0) => { for (const k in ROOMS) { const r = ROOMS[k]; if (a > r.a0 - m && a < r.a1 + m && b > r.b0 - m && b < r.b1 + m) return k; } return null; };
// open from half past eight to half past three, closed on Friday, shorter in Ramadan
export const OFFICE = (c) => (c.friday ? null : c.ramadan ? [10, 15] : [8.5, 15.5]);
// how full it is, 0 to 1: a crowd in the morning, a quiet noon, a rush before closing
const BUSY = [[0, 1], [0.12, 1], [0.35, 0.6], [0.55, 0.35], [0.75, 0.55], [0.9, 1], [1, 1]];
export const busy = (c) => { const o = OFFICE(c); if (!o) return 0; const t = (c.hour - o[0]) / (o[1] - o[0]); if (t < 0 || t > 1) return 0; let i = 0; while (BUSY[i + 1][0] < t) i++; const [p, q] = BUSY[i], [x, y] = BUSY[i + 1]; return q + ((y - q) * (t - p)) / (x - p || 1); };
// where people stand when the seats are full, and in front of the closed door before it opens
export const STANDING = [[-13.4, -5.6, 2.4], [-12.6, -5.2, -2], [13.6, -12.9, -1.2], [13.2, -13.7, 2], [-13.3, -19.6, 1.3], [-12.6, -19.1, -1.9], [13.2, -18.8, -2.4], [-10.2, -23.6, 3.1], [9.4, -23.5, 3.1], [-7.2, -23.2, 3.3], [5.2, -23.4, 2.9], [11.9, -4.6, 3.9], [-14.4, -12.8, 1.8], [12.9, -21.4, -1.5]];
export const QUEUE = [[-0.5, 1.5], [-0.75, 2.4], [-0.5, 3.35], [-1.3, 2.9], [-0.7, 4.2], [-1.5, 4.6], [0.35, 3.9], [-0.9, 5.3]];
const people = []; // who stands in the hall: { a, b }
export const stand = (p) => people.push(p);

export class Civil {
  constructor(geo) { // the floor lies a little above the ground in front of the door
    this.geo = geo; this.me = false; this.room = null; let y = -1e9; for (const a of [-1.8, 0, 1.8]) for (const b of [0.4, 1]) y = Math.max(y, geo.ground(...toWorld(a, b))); this.Y = y + 0.12; this.top = this.Y + 15.9;
  }
  in(x, z, m = 0) { const [a, b] = toLocal(x, z); return Math.abs(a) < HALF + m && b < m && b > -DEEP - m; }
  // in the hall, where visitors may walk
  hall(x, z) { const [a, b] = toLocal(x, z); return Math.abs(a) < HALL.w && b < -0.1 && b > -HALL.d; }
  foot(x, z) { const [a, b] = toLocal(x, z); return (Math.abs(a) < HALF && b <= 0 && b > -DEEP) || (Math.abs(a) < GATE + 0.3 && b > 0 && b < 0.85) ? this.Y : null; }
  step(x, y, z) { const [a, b] = toLocal(x, z); this.pb = b; const was = this.me, near = Math.abs(y - this.Y) < 2.5; this.room = near ? roomAt(a, b) : null; this.me = !!this.room || (near && this.hall(x, z)); return was !== this.me; } // room: 'manager', 'archive' or null
  // keep a person in the hall and out of its furniture. null: not our business
  push(x, z, r) {
    let [a, b] = toLocal(x, z); { const k = this.room && roomAt(a, b, 1); if (k) return this.inRoom(ROOMS[k], a, b, Math.min(r, 0.32)); } if (Math.abs(a) > HALL.w + 0.5 || b > r || b < -HALL.d - 0.6) return null; const q = Math.min(r, 0.34); if (this.shut && !this.me) return null; // at night the door is closed
    if (b > -0.45 - q) { if (Math.abs(a) > GATE + 0.25) { if (b > -0.25) return null; b = -0.45 - q; } else { a = Math.max(-GATE + q, Math.min(GATE - q, a)); return toWorld(a, b); } } // in the door
    for (let k = 0; k < 3; k++) {
      for (const o of SOLID) { const dx = a - o.a, dz = b - o.b, ex = dx - Math.max(-o.w, Math.min(o.w, dx)), ez = dz - Math.max(-o.d, Math.min(o.d, dz)), e = Math.hypot(ex, ez); if (e >= q) continue;
        if (e > 1e-4) { a += (ex / e) * (q - e); b += (ez / e) * (q - e); } else { const px = o.w + q - Math.abs(dx), pz = o.d + q - Math.abs(dz); if (px < pz) a += Math.sign(dx || 1) * px; else b += Math.sign(dz || 1) * pz; } }
      for (const p of people) { if (p.off) continue; const d = Math.hypot(a - p.a, b - p.b) || 0.01, m = 0.26 + q - d; if (m > 0) { a += ((a - p.a) / d) * m; b += ((b - p.b) / d) * m; } }
      a = Math.max(-HALL.w + q, Math.min(HALL.w - q, a)); b = Math.max(-HALL.d + q, b); if (b > -0.45 - q && Math.abs(a) > GATE - q) b = -0.45 - q;
    }
    return toWorld(a, b);
  }
  inRoom(R, a, b, q) {
    for (let k = 0; k < 3; k++) {
      for (const [oa, ob, w, d] of R.solid) { const dx = a - oa, dz = b - ob, ex = dx - Math.max(-w, Math.min(w, dx)), ez = dz - Math.max(-d, Math.min(d, dz)), e = Math.hypot(ex, ez); if (e >= q) continue; if (e > 1e-4) { a += (ex / e) * (q - e); b += (ez / e) * (q - e); } else { const px = w + q - Math.abs(dx), pz = d + q - Math.abs(dz); if (px < pz) a += Math.sign(dx || 1) * px; else b += Math.sign(dz || 1) * pz; } }
      for (const p of people) { if (p.off) continue; const d = Math.hypot(a - p.a, b - p.b) || 0.01, m = 0.26 + q - d; if (m > 0) { a += ((a - p.a) / d) * m; b += ((b - p.b) / d) * m; } }
      a = Math.max(R.a0 + q, Math.min(R.a1 - q, a)); b = Math.max(R.b0 + q, Math.min(R.b1 - q, b));
    }
    return toWorld(a, b);
  }
  // may the camera be here, when the player is in the hall?
  clear(x, y, z) { const [a, b] = toLocal(x, z), h = y - this.Y; if (this.room) { const R = ROOMS[this.room]; return h > 0.2 && h < R.h - 0.2 && a > R.a0 + 0.2 && a < R.a1 - 0.2 && b > R.b0 + 0.2 && b < R.b1 - 0.2 && !R.solid.some(([p, q, w, d, t]) => h < t + 0.1 && Math.abs(a - p) < w + 0.12 && Math.abs(b - q) < d + 0.12); } if (Math.abs(a) < 1.6 && b > -2.8 && this.pb < -2.9) return false; /* not behind the guard's arch */ if (b > -0.6) return Math.abs(a) < GATE - 0.1 && h > 0.2 && h < 2.7 && b < 6; if (h < 0.2 || h > HALL.h - 0.25 || Math.abs(a) > HALL.w - 0.25 || b < -HALL.d + 0.2) return false; return !COLUMNS.some(([p, q]) => Math.abs(a - p) < 0.5 && Math.abs(b - q) < 0.5); }
}
// the way through the front door, for the yellow path: [in the hall, on the street side]
export const DOOR = [toWorld(0, -3.6), toWorld(0, 1.5)];
// from one place in the hall to another, down the middle between the benches: the points on the way
export const aisle = (from, to) => { const p = toLocal(...from)[1], q = toLocal(...to)[1], front = (b) => b > -9.9, back = (b) => b < -19.2, l = [toWorld(0, -9.4), toWorld(0, -20.4)]; if ((front(p) && front(q)) || (back(p) && back(q))) return []; return front(p) ? l : back(p) ? l.reverse() : [toWorld(0, p), ...(front(q) ? [l[0]] : back(q) ? [l[1]] : [toWorld(0, q)])]; };
const box = (w, b0, b1) => { const p = [[-w, b1], [-w, b0], [w, b0], [w, b1]].map((q) => toWorld(...q)), k = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]), [x, z] = toWorld(0, (b0 + b1) / 2); return { x, z, w: w * 2, d: b1 - b0, poly: k > 0 ? p : p.reverse() }; };
export const CUTS = [box(HALF - 0.1, -DEEP + 0.1, -0.1)]; // the ground is cut away under the house
export const APRON = box(4, -0.3, 2.4); // no terrace wall in front of the door
// no tree, pot or parked car of the city here
export const clearOf = (x, z) => { const [a, b] = toLocal(x, z); return (Math.abs(a) < HALF + 1 && b > -DEEP - 1 && b < 7.4) || (a > 14.5 && a < 21 && b > 0 && b < 19); };
export const nearBox = (X, Z, S) => X < -60 && X + S > -190 && Z < -4930 && Z + S > -5060;
