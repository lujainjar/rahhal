// The famous places: where they are, which ordinary houses to leave out there, and how the ground is shaped.
// The 3D shapes are in landmarks.js. Positions and outlines come from the open map; sizes in the notes beside them.
import { smooth } from './geo.js';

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
export const SITES = [
  {
    id: 'theatre', x: 1115, z: -186, r: 58,
    ground(x, z, h, geo) {
      const l = local(x, z), base = (this.y ??= geo.hill(THEATRE.x, THEATRE.z - 14)), R = THEATRE_R;
      if (l.r > R + 40) return h;
      if (l.a > -1.5 && l.r < R + 1) return base - (l.r < THEATRE.orch ? 0 : 0.4); // hidden under the seats
      if (l.a > -1.5) {
        // the hill climbs round the back; at the two ends it stays low
        const back = smooth(4, 34, l.a), y = base + seat(R) * back, t = smooth(1, 34, l.r - R);
        return y * (1 - t) + h * t;
      }
      const k = Math.max(smooth(46, 62, Math.abs(l.b)), smooth(12, 40, -l.a));
      return (base - 0.05) * (1 - k) + h * k;
    },
    foot(x, z, geo) {
      const l = local(x, z);
      if (l.a > -1 && l.r < THEATRE_R) return this.y + seat(l.r);
      if (l.a < -9 && l.a > -15.5 && Math.abs(l.b) < 24) return this.y + 1.45;
      return null;
    },
  },
  { id: 'odeon', x: 1171, z: -260, r: 26 },
  { id: 'citadel', x: 690, z: -520, r: 185, ground: level(696, -416, 25, 50, () => [696, -416]), keep: [[641, -458, 8]] },
  { id: 'husseini', x: 677, z: 37, r: 16, ground: level(677, 37, 24, 60, () => [677, 8]) },
  { id: 'darwish', x: 953, z: 941, r: 11, ground: level(953, 941, 21, 40, () => [953, 941]) },
  { id: 'paris', x: 40.6, z: -639.7, r: 15 },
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
