// Which places are already taken. Every balcony, awning, pole, tree and car asks here before it is built,
// so two things never stand in the same spot. A thing is a turned box (x, z, half width, half depth, turn) from y0 to y1.
const C = 8;
export class Space {
  constructor() { this.m = new Map(); this.all = []; }
  cells(o, f) {
    const r = Math.hypot(o.w, o.d);
    for (let i = Math.floor((o.x - r) / C); i <= Math.floor((o.x + r) / C); i++) for (let j = Math.floor((o.z - r) / C); j <= Math.floor((o.z + r) / C); j++) f(i * 65536 + j);
  }
  // the first thing in the way, or null. `pass(other)`: true for things it may touch
  hit(o, pass) {
    let h = null;
    this.cells(o, (k) => { if (!h) for (const q of this.m.get(k) ?? []) if (q.y0 < o.y1 && q.y1 > o.y0 && !(pass && pass(q)) && cross(o, q)) { h = q; break; } });
    return h;
  }
  add(o) { this.all.push(o); this.cells(o, (k) => { const l = this.m.get(k); l ? l.push(o) : this.m.set(k, [o]); }); return o; }
  // take the place if it is free
  take(o, pass) { if (this.hit(o, pass)) return false; this.add(o); return true; }
}
export function cross(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.hypot(dx, dz) > Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) return false;
  for (const [o, q] of [[a, b], [b, a]]) {
    const c = Math.cos(o.t), s = Math.sin(o.t), cr = Math.cos(q.t - o.t), sr = Math.sin(q.t - o.t);
    // the two side directions of a box turned by t: (c, -s) across and (s, c) along
    if (Math.abs(dx * c - dz * s) >= o.w + Math.abs(q.w * cr) + Math.abs(q.d * sr)) return false;
    if (Math.abs(dx * s + dz * c) >= o.d + Math.abs(q.d * cr) + Math.abs(q.w * sr)) return false;
  }
  return true;
}
// the middle of each side and the corners, to test against walls
export const rim = (o) => { const c = Math.cos(o.t), s = Math.sin(o.t); return [[1, 1], [1, 0], [1, -1], [0, 1], [0, -1], [-1, 1], [-1, 0], [-1, -1], [0, 0]].map(([a, b]) => [o.x + a * o.w * c + b * o.d * s, o.z - a * o.w * s + b * o.d * c]); };
