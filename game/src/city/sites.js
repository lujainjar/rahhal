// The famous places: where they are, which ordinary houses to leave out there, and how the ground is shaped.
// The 3D shapes are in landmarks.js. Positions and outlines come from the open map; sizes in the notes beside them.
import { smooth } from './geo.js';
import { C1, nearCircle } from './firstcircle.js';
import { CITADEL, citadelTidy } from '../landmarks/citadel.js';
import { darwishFoot, mosqueTidy } from '../landmarks/mosques.js';

export const THEATRE = { x: 1117.4, z: -191, dx: 0.24, dz: 0.971, orch: 8.6, rows: [14, 20, 10], tread: 0.76, rise: 0.46, walk: 2.4, wall: 1.3 };
// height above the stage floor at distance r from the middle of the theatre
export function seat(r) {
  const t = THEATRE;
  let a = t.orch, y = 0.6;
  if (r < a) return 0;
  for (const n of t.rows) {
    const w = n * t.tread;
    if (r < a + w) return y + (Math.floor((r - a) / t.tread) + 1) * t.rise;
    a += w;
    y += n * t.rise;
    if (r < a + t.walk) return y;
    a += t.walk;
    y += t.wall;
  }
  return y;
}
export const THEATRE_R = THEATRE.orch + 44 * THEATRE.tread + 3 * THEATRE.walk;
const FLOOR = 0.14; // just above the footpaths of the map
const local = (x, z) => {
  const t = THEATRE, X = x - t.x, Z = z - t.z;
  return { a: X * t.dx + Z * t.dz, b: X * t.dz - Z * t.dx, r: Math.hypot(X, Z) };
};
// level ground of radius r, back to the hill at radius R
const level = (cx, cz, r, R, from) =>
  function (x, z, h, geo) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > R) return h;
    const t = smooth(r, R, d);
    return (this.y ??= geo.hill(...from())) * (1 - t) + h * t;
  };
// The jail: where the real prison of south Amman stands. Its walls and inside are invented, see src/fight/jail.js
export const JAIL = { x: 718, z: 6332, yaw: 2.34, w: 46, d: 44 };
// Places with a model from Blender: middle, turn, and the numbers their floors are made from (tools/landmarks/build_landmarks.py has the same ones).
export const SQUARE = { y: 0.16, half: 34, from: -19.5, to: -84 };
export const ODEON = { x: 1168, z: -261, yaw: Math.atan2(41, -11) };
export const MOSQUE = { x: 677, z: 37, yaw: Math.atan2(11, 40) + Math.PI };
export const mosqueY = (geo) => (MOSQUE.y ??= (([x, z]) => geo.ground(x, z) + 0.14)(outside(MOSQUE, -1, 41))); // level with the pavement in front
// from the map to a place's own metres (sideways, outwards) and back
const inside = (o, x, z) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), X = x - o.x, Z = z - o.z; return [X * c - Z * s, X * s + Z * c]; };
export const outside = (o, s, l) => [o.x + Math.sin(o.yaw) * l + Math.cos(o.yaw) * s, o.z + Math.cos(o.yaw) * l - Math.sin(o.yaw) * s];
const EDGE = [[-26, 19.8], [-13, 19.8], [-7, 19.4], [-1, 17.6], [5, 14.8], [10.5, 11.6], [16, 6.2], [21.4, 1.4]];
const forecourt = (s) => { for (let k = 1; k < EDGE.length; k++) if (s <= EDGE[k][0]) { const [a, b] = EDGE[k - 1], [c, d] = EDGE[k]; return b + ((d - b) * (s - a)) / (c - a); } return 0; };
export function odeonSeat(r) {
  let a = 5.6, y = 0.5;
  if (r < a) return 0.05;
  for (const n of [9, 6]) { const w = n * 0.74; if (r < a + w) return y + (Math.floor((r - a) / 0.74) + 1) * 0.44; a += w; y += n * 0.44; if (r < a + 0.9) return y; a += 0.9; }
  return y;
}
// where nothing wild grows and nobody parks: the jail and the stone floors of the old places
export const tidy = (x, z) => {
  if (nearCircle(x, z, 47)) return true;
  if (inJail(x, z, 3) || citadelTidy(x, z) || mosqueTidy(x, z)) return true;
  if (Math.abs(x - 1115) < 130 && Math.abs(z + 225) < 110) { const l = local(x, z); if (l.r < THEATRE_R + 1.5 || (l.a < 2 && l.a > -86 && Math.abs(l.b) < 36) || Math.hypot(x - ODEON.x, z - ODEON.z) < 23) return true; }
  if (Math.hypot(x - MOSQUE.x, z - MOSQUE.z) < 60) { const [s, l] = inside(MOSQUE, x, z); return Math.abs(s) < 27 && l > -24 && l < 43 && l - 22.3 < Math.max(0, forecourt(s)) + 0.5; }
  return false;
};
export const SITES = [
  {
    id: 'theatre', x: 1115, z: -186, r: 58,
    ground(x, z, h, geo) {
      const l = local(x, z), base = (this.y ??= geo.hill(THEATRE.x, THEATRE.z - 14)), R = THEATRE_R;
      if (l.r > R + 40 && !(l.a < 0 && l.a > -103 && Math.abs(l.b) < 63)) return h;
      if (l.a > -1.5 && l.r < R + 1) return base - (l.r < THEATRE.orch ? 0 : 0.4); // hidden under the seats
      if (l.a > -1.5) {
        // the hill climbs round the back; at the two ends it stays low
        const back = smooth(4, 34, l.a), y = base + seat(R) * back, t = smooth(1, 34, l.r - R);
        return y * (1 - t) + h * t;
      }
      const k = Math.max(smooth(36, 48, l.b), smooth(36, 62, -l.b), smooth(86, 102, -l.a)); // the square in front is level too
      return (base - 0.05) * (1 - k) + h * k;
    },
    foot(x, z, geo) {
      const l = local(x, z);
      if (l.a > -1 && l.r < THEATRE_R) return this.y + (l.r < THEATRE.orch ? FLOOR : seat(l.r));
      if (l.a < -8.85 && l.a > -17 && Math.abs(l.b) < 24.4) return this.y + (l.a > -15.75 || Math.abs(l.b) < 11 ? 1.46 : FLOOR);
      if (l.a > -19.5 && Math.abs(l.b) < 24.4 && l.a < 0) return this.y + FLOOR;
      if (l.a <= -19.5 && l.a > -84 && Math.abs(l.b) < 34) return this.y + SQUARE.y;
      return null;
    },
  },
  { id: 'square', x: 1108.8, z: -242.5, r: 32 }, // no houses on the square
  { id: 'odeon', x: 1171, z: -260, r: 26,
    foot(x, z, geo) {
      const [s, l] = inside(ODEON, x, z), r = Math.hypot(s, l), y = (ODEON.y ??= geo.ground(ODEON.x, ODEON.z) + 0.1);
      if (l > 0 && r < 20) return y + odeonSeat(r);
      if (l <= 0 && l > -2.9 && Math.abs(s) < 12) return y + 0.05;
      if (l <= -2.75 && l > -8 && Math.abs(s) < 14) return y + 1.12;
      if (l <= -8 && l > -10.3 && [0, -6.4, 6.4].some((d) => Math.abs(s - d) < 1.2)) return y + 1.05 - (-8 - l) * 0.6; // steps behind the three doors
      return null;
    },
  },
  { id: 'citadel', x: 690, z: -520, r: 185, ground: level(696, -416, 25, 50, () => [696, -416]) },
  ...CITADEL, // the temple, the hall, the old mosque, the church, the water store, the museum: src/landmarks/citadel.js
  { id: 'husseini', x: 677, z: 37, r: 16, ground: level(677, 37, 24, 60, () => [677, 8]),
    foot(x, z, geo) { const [s, l] = inside(MOSQUE, x, z); return l > 22 && l < 42.2 && s > -26 && s < 21.4 && l - 22.3 < forecourt(s) ? mosqueY(geo) : null; } },
  { id: 'darwish', x: 953, z: 941, r: 11, ground: level(953, 941, 21, 40, () => [953, 941]), foot: darwishFoot },
  { id: 'darwish-tower', x: 973, z: 953, r: 5 }, // its minaret stands where the map has a small house
  { id: 'paris', x: 40.6, z: -639.7, r: 15 },
  { id: 'circle1', x: C1.x, z: C1.z, r: 20, foot: (x, z) => C1.top?.(x, z) ?? null }, // the First Circle: firstcircle.js
  { id: 'kamosque', x: -1381, z: -1237, r: 14, ground: level(-1386, -1239, 30, 78, () => [-1370, -1222]) },
  { id: 'jail', x: JAIL.x, z: JAIL.z, r: 72, ground: level(JAIL.x, JAIL.z, 66, 90, () => [JAIL.x, JAIL.z]),
    foot(x, z) { return inJail(x, z, 1) ? this.y + 0.16 : null; } },
];
// inside the jail walls, with m metres around: nothing wild grows there and nobody parks there
export const inJail = (x, z, m = 0) => { const s = Math.sin(JAIL.yaw), c = Math.cos(JAIL.yaw), a = x - JAIL.x, b = z - JAIL.z; return Math.abs(a * c - b * s) < JAIL.w + m && Math.abs(a * s + b * c) < JAIL.d + m; };
export const siteAt = (x, z, m = 0) => SITES.find((s) => Math.hypot(x - s.x, z - s.z) < s.r + m);
export const dropped = (b) => {
  const s = siteAt(b.cx, b.cz);
  return !!s && !(s.keep ?? []).some((k) => Math.hypot(b.cx - k[0], b.cz - k[1]) < k[2]);
};
