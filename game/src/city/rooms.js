// Real rooms inside real houses: where you can walk, stand and look in them. The page and the worker both use this.
// How it looks is in src/shops/. Which houses: roomlist.js.
// Inside a room, x goes to the right when you look out to the street, z = 0 is the front wall and gets smaller to the back, y = 0 is the floor.
import { ROOMS } from './roomlist.js';
export const WALL = 0.25, HIGH = 3.4, CEIL = 3.05, DOOR = 0.8; // front wall thickness, height of the shop front, height of the ceiling, half the door

// The rooms of the whole city come with the map (public/city/rooms.json, made by tools/shops-2-rooms.mjs). The first eight, made by hand, are in roomlist.js.
// One room there: [house in its region, wall, first window, last window + 1, depth in dm, door in dm, kind, number for its looks]
export const KINDS = ['cafe', 'food', 'grill', 'bakery', 'sweets', 'juice', 'veg', 'market', 'butcher', 'spices', 'clothes', 'shoes', 'gold', 'optics', 'perfume', 'gifts', 'pharmacy', 'phones', 'books', 'hardware', 'barber', 'salon', 'laundry', 'cars'];
export function roomOf(b, a, k0, k1, d, door, kind, seed) {
  const p = b.p, q = (a + 2) % p.length, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]), tx = (p[q] - p[a]) / L, tz = (p[q + 1] - p[a + 1]) / L, w = L / Math.max(1, Math.floor(L / 3.3 + 0.5)), u = ((k0 + k1) / 2) * w;
  const x = p[a] + tx * u, z = p[a + 1] + tz * u;
  return { id: `${kind}_${Math.round(x)}_${Math.round(z)}`, kind, seed, b: b.id, a, k0, k1, x, z, yaw: Math.atan2(tz, -tx), w: (k1 - k0) * w, d, door };
}
const byHouse = new Map(); for (const r of ROOMS) byHouse.set(r.b, [...(byHouse.get(r.b) ?? []), r]);
const none = [];
// a number that says which room a piece of wall belongs to: 100 to 99900 in steps of 100
export const roomKey = (r) => (1 + ((Math.abs(Math.round(r.x * 7)) * 31 + Math.abs(Math.round(r.z * 7)) * 17) % 999)) * 100;
export const roomsOf = (b) => (b.rooms ? (byHouse.has(b.id) ? [...byHouse.get(b.id), ...b.rooms] : b.rooms) : byHouse.get(b.id) ?? none);
const SQ = 24, sq = (x, z) => Math.floor(x / SQ) * 100003 + Math.floor(z / SQ);
// where the floor is: level with the pavement at the door
export function floorAt(geo, r) {
  if (r.floor !== undefined) return r.floor;
  const [x, z] = out(r, r.door, 0.7);
  return (r.floor = geo.ground(x, z) + 0.17);
}
export const out = (r, x, z) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [r.x + x * c + z * s, r.z - x * s + z * c]; };
export const into = (r, x, z) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw), a = x - r.x, b = z - r.z; return [a * c - b * s, a * s + b * c]; };

export class Rooms {
  constructor(geo) {
    this.geo = geo;
    this.list = []; this.byId = new Map(); this.sq = new Map();
    for (const r of ROOMS) this.add({ ...r, kind: r.id });
    for (const r of geo.found) this.add(r);
    geo.onRoom = (r) => this.add(r); // the rest comes while the map loads
  }
  add(r) {
    if (this.byId.has(r.id)) return;
    Object.assign(r, { shut: true, solid: [], tall: [], owner: null, R: Math.hypot(r.w / 2, r.d) + 3 }); this.list.push(r); this.byId.set(r.id, r);
    for (let i = Math.floor((r.x - r.R) / SQ); i <= Math.floor((r.x + r.R) / SQ); i++) for (let j = Math.floor((r.z - r.R) / SQ); j <= Math.floor((r.z + r.R) / SQ); j++) { const k = i * 100003 + j, l = this.sq.get(k); l ? l.push(r) : this.sq.set(k, [r]); }
  }
  here(x, z) { return this.sq.get(sq(x, z)) ?? none; }
  // rooms with their door less than d metres away
  round(x, z, d) { const o = new Set(); for (let i = Math.floor((x - d) / SQ); i <= Math.floor((x + d) / SQ); i++) for (let j = Math.floor((z - d) / SQ); j <= Math.floor((z + d) / SQ); j++) for (const r of this.sq.get(i * 100003 + j) ?? none) if (Math.hypot(r.x - x, r.z - z) < d) o.add(r); return o; }
  // for missions: { door: [x, z], owner: [x, z], floor }
  get(id) {
    const r = this.byId.get(id);
    if (!r) return null;
    return { id, room: r, door: out(r, r.door, 0.9), owner: r.owner ? out(r, r.owner[0], r.owner[1]) : out(r, 0, -r.d / 2), floor: floorAt(this.geo, r), out: (x, z) => out(r, x, z) };
  }
  // the room you are in, or null
  in(x, z) {
    for (const r of this.here(x, z)) {
      if (Math.abs(x - r.x) > r.R || Math.abs(z - r.z) > r.R) continue;
      const [a, b] = into(r, x, z);
      if (b < -0.1 && b > -r.d - 0.1 && Math.abs(a) < r.w / 2) return r;
    }
    return null;
  }
  at(x, z) { return this.in(x, z)?.id ?? null; }
  // height of the floor, null outside. In the doorway it goes gently to the pavement.
  foot(x, z) {
    for (const r of this.here(x, z)) {
      if (Math.abs(x - r.x) > r.R || Math.abs(z - r.z) > r.R) continue;
      const [a, b] = into(r, x, z);
      if (b < 0 && b > -r.d - 0.3 && Math.abs(a) < r.w / 2) return floorAt(this.geo, r);
    }
    return null;
  }
  // keep a person inside the walls and out of the furniture. null: not in a room
  push(x, z, r) {
    for (const o of this.here(x, z)) {
      if (o.shut) continue;
      if (Math.abs(x - o.x) > o.R || Math.abs(z - o.z) > o.R) continue;
      let [a, b] = into(o, x, z);
      const W = o.w / 2 - 0.12;
      if (b >= r || b < -o.d - 0.4 || Math.abs(a) > o.w / 2 + 0.3) continue;
      if (b > -WALL - r) {
        if (Math.abs(a - o.door) < DOOR) { a = Math.max(o.door - DOOR + r, Math.min(o.door + DOOR - r, a)); return out(o, a, b); }
        if (b > -0.1) return null; // outside, at the window
        b = -WALL - r;
      }
      for (let k = 0; k < 3; k++) {
        for (const s of o.solid) {
          if (s.off) continue;
          const dx = a - s.x, dz = b - s.z;
          if (s.r) { const d = Math.hypot(dx, dz) || 0.01, m = s.r + r - d; if (m > 0) { a += (dx / d) * m; b += (dz / d) * m; } continue; }
          const qx = Math.max(-s.w, Math.min(s.w, dx)), qz = Math.max(-s.d, Math.min(s.d, dz)), ex = dx - qx, ez = dz - qz, e = Math.hypot(ex, ez);
          if (e >= r) continue;
          if (e > 1e-4) { a += (ex / e) * (r - e); b += (ez / e) * (r - e); } else { const px = s.w + r - Math.abs(dx), pz = s.d + r - Math.abs(dz); if (px < pz) a += Math.sign(dx || 1) * px; else b += Math.sign(dz || 1) * pz; }
        }
        a = Math.max(-W + r, Math.min(W - r, a)); b = Math.max(-o.d + 0.1 + r, b);
        if (b > -WALL - r && Math.abs(a - o.door) > DOOR - r) b = -WALL - r;
      }
      return out(o, a, b);
    }
    return null;
  }
  // may the camera be here? Only inside the same room, under the ceiling and not in a tall shelf
  clear(r, x, y, z) {
    const [a, b] = into(r, x, z), h = y - floorAt(this.geo, r);
    if (Math.abs(a) > r.w / 2 - 0.32 || b > -WALL - 0.12 || b < -r.d + 0.28 || h < 0.2 || h > CEIL - 0.18) return false;
    for (const t of r.tall) if (h < t.h && Math.abs(a - t.x) < t.w + 0.15 && Math.abs(b - t.z) < t.d + 0.15) return false;
    return true;
  }
}

// Cuts the ground away under the rooms. b: a Buf from worker.js, X and Z: the corner of its square
export function cutFloor(b, rooms, X, Z) {
  if (!rooms.length) return;
  const G = 8, grid = new Map(), names = Object.keys(b.a), P = b.a.position.v, idx = b.i, keep = [], got = new Set();
  for (const r of rooms) { const R = Math.hypot(r.w / 2, r.d) + 0.1; for (let i = Math.floor((r.x - R) / G); i <= Math.floor((r.x + R) / G); i++) for (let j = Math.floor((r.z - R) / G); j <= Math.floor((r.z + R) / G); j++) { const k = i * 100003 + j, l = grid.get(k); l ? l.push(r) : grid.set(k, [r]); } }
  const mix = (p, q, t) => ({ v: p.v.map((a, k) => a.map((x, c) => x + (q.v[k][c] - x) * t)), i: -1 }), at = names.indexOf('position');
  const read = (i) => ({ v: names.map((k) => { const { s, v } = b.a[k]; return v.slice(i * s, i * s + s); }), i });
  const put = (p) => { if (p.i < 0) { names.forEach((k, j) => b.a[k].v.push(...p.v[j])); p.i = b.n++; } return p.i; };
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q] * 3, c = idx[q + 1] * 3, e = idx[q + 2] * 3, x0 = Math.min(P[a], P[c], P[e]) + X, x1 = Math.max(P[a], P[c], P[e]) + X, z0 = Math.min(P[a + 2], P[c + 2], P[e + 2]) + Z, z1 = Math.max(P[a + 2], P[c + 2], P[e + 2]) + Z;
    got.clear(); for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) { const l = grid.get(i * 100003 + j); if (l) for (const r of l) got.add(r); }
    if (!got.size) { keep.push(idx[q], idx[q + 1], idx[q + 2]); continue; }
    let polys = [[read(idx[q]), read(idx[q + 1]), read(idx[q + 2])]], cut = false;
    for (const r of got) {
      const W = r.w / 2 - 0.02, side = [(l) => -W - l[0], (l) => l[0] - W, (l) => l[1], (l) => -r.d - 0.05 - l[1]], next = [], loc = (p) => into(r, p.v[at][0] + X, p.v[at][2] + Z);
      for (let poly of polys) {
        const L = poly.map(loc); if (side.some((f) => L.every((l) => f(l) >= 0))) { next.push(poly); continue; }
        cut = true;
        for (const f of side) { // what is outside this side stays, the rest goes on to the next side
          const outer = [], inner = [];
          for (let k = 0; k < poly.length; k++) {
            const p = poly[k], n = poly[(k + 1) % poly.length], u = f(loc(p)), v = f(loc(n));
            (u >= 0 ? outer : inner).push(p);
            if (u >= 0 !== v >= 0) { const m = mix(p, n, u / (u - v)); outer.push(m); inner.push(m); }
          }
          if (outer.length > 2) next.push(outer);
          poly = inner; if (poly.length < 3) break;
        }
      }
      polys = next;
    }
    if (!cut) keep.push(idx[q], idx[q + 1], idx[q + 2]); else for (const poly of polys) for (let k = 2; k < poly.length; k++) keep.push(put(poly[0]), put(poly[k - 1]), put(poly[k]));
  }
  b.i = keep;
}
