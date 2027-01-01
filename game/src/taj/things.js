// What stands on the floors of the mall of Abdoun: lifts, columns, the fountain, kiosks, tables, benches, the carousel. Only places, no drawing,
// so that the walking test (tools/check-taj.mjs) walks round the same things as the player.
import { MID, EYE, LIFTS, FLOORS, TOP, OPEN, HOLES, GATES, plate, shops, cinema, ROW, inPoly, nearest } from './plan.js';

let all = null;
export function things() {
  if (all) return all; const o = (all = { columns: [], kiosks: [], tables: [], rings: [], pots: [], solid: [] }), put = (a, b, f, r) => o.solid.push({ a, b, f, r });
  for (let f = 0; f < FLOORS; f++) for (const l of LIFTS) put(l.a, l.b, f, l.r);
  o.fountain = { a: MID[0], b: MID[1], r: 3.3 }; put(...MID, 0, 3.3);
  for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2 + 0.12, a = MID[0] + Math.cos(t) * (EYE + 1.15), b = MID[1] + Math.sin(t) * (EYE + 1.15); if (LIFTS.some((l) => Math.hypot(l.a + l.da * 2.4 - a, l.b + l.db * 2.4 - b) < 2.6)) continue; o.columns.push({ a, b, f }); put(a, b, f, 0.45); }
  const doors = shops().filter((e) => e.room).map((e) => { const u = (e.seed % 2 ? 1 : -1) * (e.w / 2 - 1.7); return { f: e.floor, a: e.x + e.ta * u + e.na * 1.2, b: e.z + e.tb * u + e.nb * 1.2 }; }), c = cinema(); doors.push({ f: 3, a: c.at(0, -1.2)[0], b: c.at(0, -1.2)[1] });
  const free = (a, b, f, m) => plate(a, b, f, m) && !o.solid.some((s) => s.f === f && Math.hypot(s.a - a, s.b - b) < s.r + m) && !doors.some((d) => d.f === f && Math.hypot(d.a - a, d.b - b) < m + 0.9) && !GATES.some((g) => g.floor === f && Math.hypot(g.a + g.ia * 2 - a, g.b + g.ib * 2 - b) < 6.5) && !LIFTS.some((l) => Math.hypot(l.a + l.da * 3.4 - a, l.b + l.db * 3.4 - b) < 2.2 + m);
  // the long openings of the upper floors: on the ground floor kiosks stand under them, at their ends a round bench with a palm
  const long = HOLES[1].slice(1).map((h) => { const s = [(h[0][0] + h[4][0]) / 2, (h[0][1] + h[4][1]) / 2], e = h[2], L = Math.hypot(e[0] - s[0], e[1] - s[1]), d = [(e[0] - s[0]) / L, (e[1] - s[1]) / L]; return { L, at: (u, v) => [s[0] + d[0] * u - d[1] * v, s[1] + d[1] * u + d[0] * v], yaw: Math.atan2(d[0], d[1]) }; });
  const kiosk = (a, b, f, yaw) => { if (free(a, b, f, 2.2)) { o.kiosks.push({ a, b, f, yaw, n: o.kiosks.length % 5 }); put(a, b, f, 1.95); } }, ring = (a, b, f) => { if (free(a, b, f, 1.5)) { o.rings.push({ a, b, f, r: 1.3 }); put(a, b, f, 1.3); } };
  long.forEach((l) => { for (const t of [0.15, 0.75]) kiosk(...l.at(l.L * t, 0), 0, l.yaw); for (let f = 0; f < FLOORS; f++) { ring(...l.at(l.L + 2.9, 0), f); } });
  { const l = long[2], [a, b] = l.at(l.L * 0.45, 0); if (free(a, b, TOP, 3.4)) { o.carousel = { a, b, f: TOP, r: 3 }; put(a, b, TOP, 3.2); } }
  // tables: a cafe with umbrellas round the fountain, the food court on top, the terrace
  const table = (a, b, f, kind, m = 1.35) => { if (!free(a, b, f, m)) return; o.tables.push({ a, b, f, kind }); put(a, b, f, 0.45); };
  for (let i = 0; i < 9; i++) { const t = 1.5 + i * 0.42; table(MID[0] + Math.cos(t) * 7.6, MID[1] + Math.sin(t) * 7.6, 0, 'umbrella', 1.2); }
  for (const l of long) for (const s of [-1, 1]) for (let u = -1; u < l.L + 1; u += 3.5) table(...l.at(u, s * 5.25), TOP, 'court', 1.3);
  for (let a = 106.5; a < 142; a += 5.4) for (let b = 97.5; b < 152; b += 5.2) { if (!inPoly(OPEN, a, b) || nearest(OPEN, a, b)[0] < 2.2 || (a < 121 && b < 104)) continue; table(a, b, TOP, 'terrace', 1.4); }
  for (let i = 1; i < 6; i++) { const p = OPEN[i], q = OPEN[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(L / 5); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, a = p[0] + (q[0] - p[0]) * t - ((q[1] - p[1]) / L) * 0.75, b = p[1] + (q[1] - p[1]) * t + ((q[0] - p[0]) / L) * 0.75; if (inPoly(OPEN, a, b) && k % 2 === 0) { o.pots.push({ a, b, f: TOP }); put(a, b, TOP, 0.55); } } }
  // where you can sit. yaw: where you look
  o.seats = []; for (const t of o.tables) for (let i = 0; i < 4; i++) { const w = (i / 4) * Math.PI * 2 + 0.5; o.seats.push({ a: t.a + Math.sin(w) * 0.9, b: t.b + Math.cos(w) * 0.9, f: t.f, yaw: w + Math.PI, h: 0.5, eat: t.kind }); }
  for (const r of o.rings) for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; o.seats.push({ a: r.a + Math.cos(t) * r.r * 0.82, b: r.b + Math.sin(t) * r.r * 0.82, f: r.f, yaw: Math.atan2(Math.cos(t), Math.sin(t)), h: 0.44 }); }
  const n = Math.floor((c.u1 - ROW.u) / ROW.step); for (let r = 0; r < n; r++) for (let v = 2.6; v < c.d - 0.8; v += 0.72) { const q = c.at(ROW.u + r * ROW.step + 0.78, v); o.seats.push({ a: q[0], b: q[1], f: 3, up: (r + 1) * ROW.up, yaw: Math.atan2(-c.e.ta, -c.e.tb), h: 0.5, film: true }); }
  return o;
}
export const solids = () => things().solid;
