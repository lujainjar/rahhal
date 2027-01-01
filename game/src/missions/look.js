// Looking past the player at whoever speaks. In a room the camera stays clear of the walls and of the open door, which would fill half of the picture.
import { into } from '../city/rooms.js';

// f: the way to the one who speaks, turn: how far the camera stands to the side, dist: metres behind the player, at: [x, z] of the one who speaks.
// Just inside a door there is no room for the camera: then the player takes a step or two towards the other
export function roomLook(w, f, turn = 0.5, dist = 2.7, at = null) {
  const r = w.rooms?.in(w.pos.x, w.pos.z); if (w.cam.aspect < 1) turn *= 0.8; // a phone held upright is narrow: both of you have to fit
  if (!r) { w.look(f + turn, 0.1, dist); return; }
  const gap = at ? Math.hypot(at[0] - w.pos.x, at[1] - w.pos.z) : 0, X = w.pos.x, Z = w.pos.z, most = w.cam.aspect < 1 ? 0.5 : 0.85; let best = null;
  const free = (a, b) => Math.min(r.w / 2 - Math.abs(a), b + r.d, -1.15 - b, Math.abs(a - r.door) < 1.3 ? -1.75 - b : 9); // metres to the walls and to the leaves of the door
  for (let s = 0; s <= Math.max(0, gap - 1.45); s += 0.25) { const x = X + Math.sin(f) * s, z = Z + Math.cos(f) * s, q = w.city.push(x, z, 0.3); if (s && Math.hypot(q[0] - x, q[1] - z) > 0.05) break; // not through the table
    for (let d = dist; d >= 1.7; d -= 0.25) for (const t of [turn, -turn, turn * 1.35, -turn * 1.35, most, -most]) { const a = f + t; let e = 9; for (const k of [1, 0.6]) e = Math.min(e, free(...into(r, x - Math.sin(a) * d * k, z - Math.cos(a) * d * k))); const bad = Math.max(0, 0.25 - e) * 9 + (Math.abs(t) - Math.abs(turn)) * 0.5 + (dist - d) * 0.6 + s * 0.25; if (!best || bad < best[0]) best = [bad, a, d, x, z]; } }
  if (best[3] !== X || best[4] !== Z) w.place(best[3], best[4], f); w.look(best[1], 0.1, best[2]);
}
