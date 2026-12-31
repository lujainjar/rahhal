// The map itself, without any drawing: streets, building outlines and the height of the ground.
// Used by the page (walking, bumping into walls) and by the worker (building the 3D pieces).
// Metres everywhere. x = east, z = south, y = up. The middle (0,0) is on Rainbow Street.
import { SITES, dropped } from './sites.js';
import { ROOMS } from './roomlist.js';
import { roomOf, KINDS } from './rooms.js';
import { Lights } from './lights.js';
import { SIZES } from '../fuel/brands.js';
import { own, streetRooms, MALL, onStreet } from '../abdali/plan.js';
const HC = 32; // size of the squares used to find nearby things quickly
const hk = (i, j) => (i + 4096) * 8192 + (j + 4096);
export const smooth = (a, b, v) => {
  v = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return v * v * (3 - 2 * v);
};
export const hash = (a, b = 0, c = 0) => {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 0x5bd1e995);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
// pavement width for each kind of road (0 = none)
export const PAVE = { motorway: 0, trunk: 2, primary: 3, secondary: 2.8, tertiary: 2.3, residential: 1.6, living_street: 1.4, unclassified: 1.6 };

export const nodeKey = (x, z) => Math.round(x * 10) * 1e6 + Math.round(z * 10);

// terraces: LV metres of hill for each; the ground on them keeps a quarter of its slope
export const LV = 1.8;
// Two streets side by side (a road in two halves, a bus lane): the width of the strip between them. null: they are not side by side.
export const GAP = 0.9;
export function gapOf(a, c) {
  if (Math.abs(a.tx * c.tz - a.tz * c.tx) > 0.35) return null;
  const g = Math.abs((c.x - a.x) * a.tz - (c.z - a.z) * a.tx) - (a.r.w + c.r.w) / 2;
  return g > -1.2 && g < 9 ? g : null;
}
export const PAD = 8, SLAB = 0.2, RAMP = 0.6; // gas stations: metres until the ground is the hill again, height of the yard over the street, length of the ramp up to it
// does the outline p reach into the yard q?
export function padHits(q, p, m = 0.4) {
  const W = q.w / 2 - m, to = (x, z) => { const dx = x - q.x, dz = z - q.z; return [dx * q.c - dz * q.s, dx * q.s + dz * q.c]; };
  for (let i = 0; i < p.length; i += 2) { const [a, b] = to(p[i], p[i + 1]); if (Math.abs(a) < W && b < 0 && b > -q.d + m) return true; }
  for (let a = -W; a <= W + 0.01; a += W / 10) for (let b = -m; b > -q.d + m; b -= 1.4) if (inPoly(p, q.x + a * q.c + b * q.s, q.z - a * q.s + b * q.c)) return true;
  return false;
}
export const RISE = 0.16; // height of one step of a stairway
export const YARD = 14; // so many metres round every house are paved
export const DECK = 0.05; // a bridge lies this much over the end of the street, so that the two do not flicker
export const terrace = (h, n) => (LV * n - h) * 0.75;
export class Geo {
  constructor(base) {
    this.base = base;
    this.regions = new Map();
    this.rh = new Map(); // road pieces by square
    this.bh = new Map(); // buildings by square
    this.nodes = new Map(); // which streets meet at a point
    this.found = []; // walk-in shops of the regions loaded so far
  }
  async open() {
    const [m, g, rooms, lights, fuel] = await Promise.all([
      fetch(this.base + 'city/city.json').then((r) => r.json()),
      fetch(this.base + 'city/ground.bin').then((r) => r.arrayBuffer()),
      fetch(this.base + 'city/rooms.json').then((r) => r.json()).catch(() => ({})),
      Promise.resolve().then(() => fetch(this.base + 'city/lights.json')).then((r) => r.json()).catch(() => null),
      Promise.resolve().then(() => fetch(this.base + 'city/fuel.json')).then((r) => r.json()).catch(() => []),
    ]);
    this.meta = m; this.shops = rooms; this.lights = lights && new Lights(lights);
    this.setPads(fuel);
    const d = new Int16Array(g),
      H = (this.H = new Float32Array(d.length));
    for (let j = 0, k = 0; j < m.nz; j++) for (let i = 0, s = 0; i < m.nx; i++, k++) H[k] = (s += d[k]) / 10;
    this.have = new Set(m.files.map((f) => f.join()));
    return this;
  }
  region(i, j) {
    const key = i + ',' + j;
    let p = this.regions.get(key);
    if (!p) this.regions.set(key, (p = this.have.has(key) ? this.load(i, j) : Promise.resolve(null)));
    return p;
  }
  // everything needed to answer questions about this box
  need(x0, z0, x1, z1) {
    const R = this.meta.region,
      l = [];
    for (let i = Math.floor(x0 / R); i <= Math.floor(x1 / R); i++)
      for (let j = Math.floor(z0 / R); j <= Math.floor(z1 / R); j++) l.push(this.region(i, j));
    return Promise.all(l);
  }
  async load(ri, rj) {
    // four neighbouring regions share one file
    const pk = `${Math.floor(ri / 2)}_${Math.floor(rj / 2)}`,
      pack = ((this.packs ??= new Map()).get(pk) ?? this.packs.set(pk, fetch(`${this.base}city/p_${pk}.json`).then((r) => r.json())).get(pk));
    const r = (await pack)[`${ri},${rj}`],
      ox = ri * this.meta.region,
      oz = rj * this.meta.region,
      dec = (a) => {
        const p = new Float64Array(a.length);
        let x = 0,
          z = 0;
        for (let i = 0; i < a.length; i += 2) {
          p[i] = (x += a[i]) / 10 + ox;
          p[i + 1] = (z += a[i + 1]) / 10 + oz;
        }
        return p;
      };
    const C = this.meta.classes,
      out = { roads: [], buildings: [], areas: [], trees: r.trees.map((t) => [t[0] / 10 + ox, t[1] / 10 + oz]), walls: [] };
    r.roads.forEach(([c, w, n, f, p, up, nar], id) => {
      const o = { c: C[c], w: w / 10, n, bridge: f & 1, one: f & 2, p: dec(p), up: up || undefined, nar, pave: 0, id: 0 };
      o.pave = f & 1 ? 0 : (PAVE[o.c] ?? 0);
      o.drive = !/footway|path|steps|track|cycleway/.test(o.c);
      { const n = o.p.length / 2, at = (t) => { const i = Math.min(n - 2, Math.floor(t * (n - 1))), f = t * (n - 1) - i; return onStreet(o.p[i * 2] + (o.p[i * 2 + 2] - o.p[i * 2]) * f, o.p[i * 2 + 1] + (o.p[i * 2 + 3] - o.p[i * 2 + 1]) * f); }; o.walk = n > 1 && at(0.5) && (at(0.25) || at(0.75)); } // the Boulevard: no cars
      o.id = Math.round(o.p[0] * 10) * 31 + Math.round(o.p[1] * 10) * 17 + o.p.length;
      // the same street sits in two files when it crosses their border: keep one
      o.key = `${o.p[0].toFixed(1)},${o.p[1].toFixed(1)},${o.p[2].toFixed(1)},${o.p[3].toFixed(1)},${o.p.length}`;
      // (the same object in both lists: with two copies, one would stand in the way of the other and the street got no lamps, trees or cars)
      const twin = (this.seen ??= new Map()).get(o.key);
      if (!twin) {
        this.seen.set(o.key, o);
        this.addRoad(o);
      }
      out.roads.push(twin ?? o);
    });
    const kept = [];
    r.buildings.forEach(([s, f, b, h, p], no) => {
      const o = { style: s, floors: f, shop: b & 1, rank: b >> 1, h: h / 10, p: dec(p) };
      let x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9;
      for (let i = 0; i < o.p.length; i += 2) {
        x0 = Math.min(x0, o.p[i]);
        x1 = Math.max(x1, o.p[i]);
        z0 = Math.min(z0, o.p[i + 1]);
        z1 = Math.max(z1, o.p[i + 1]);
      }
      Object.assign(o, { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
      if (dropped(o) || this.underPad(o)) return;
      o.id = (Math.round(o.cx * 10) * 7919 + Math.round(o.cz * 10) * 104729) | 0;
      for (let i = Math.floor((x0 - 1) / HC); i <= Math.floor((x1 + 1) / HC); i++)
        for (let j = Math.floor((z0 - 1) / HC); j <= Math.floor((z1 + 1) / HC); j++) {
          const k = hk(i, j),
            l = this.bh.get(k);
          l ? l.push(o) : this.bh.set(k, [o]);
        }
      if (own(o.id)) { // Abdali Mall and the Boulevard are drawn by src/abdali; here they are only outlines
        o.own = true; o.h = o.id === MALL ? 27 : 26; if (o.id !== MALL) for (const q of streetRooms(o)) { (o.rooms ??= []).push(q); this.found.push(q); this.onRoom?.(q); }
        (this.mine ??= []).push(o); return;
      }
      out.buildings.push(o); kept[no] = o;
    });
    for (const [no, a, k0, k1, d, door, kind, seed] of this.shops[`${ri},${rj}`] ?? []) {
      const o = kept[no]; if (!o || a >= o.p.length) continue;
      const q = roomOf(o, a, k0, k1, d / 10, door / 10, KINDS[kind], seed); (o.rooms ??= []).push(q); this.found.push(q); this.onRoom?.(q);
    }
    r.areas.forEach(([c, p]) => out.areas.push({ c, p: dec(p) }));
    r.walls.forEach(([c, p]) => out.walls.push({ c, p: dec(p) }));
    return out;
  }
  addRoad(o) {
    const p = o.p,
      m = o.w / 2 + 14;
    for (let i = 0; i < p.length; i += 2) {
      const k = nodeKey(p[i], p[i + 1]),
        l = this.nodes.get(k);
      l ? l.push([o, i / 2]) : this.nodes.set(k, [[o, i / 2]]);
    }
    let run = 0;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const s = { r: o, ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], s0: run };
      run += Math.hypot(s.bx - s.ax, s.bz - s.az);
      const x0 = Math.min(s.ax, s.bx) - m,
        x1 = Math.max(s.ax, s.bx) + m,
        z0 = Math.min(s.az, s.bz) - m,
        z1 = Math.max(s.az, s.bz) + m;
      const dx = s.bx - s.ax,
        dz = s.bz - s.az,
        L = Math.hypot(dx, dz) || 1;
      for (let a = Math.floor(x0 / HC); a <= Math.floor(x1 / HC); a++)
        for (let b = Math.floor(z0 / HC); b <= Math.floor(z1 / HC); b++) {
          // long slanted pieces: skip squares they only pass by
          const cx = (a + 0.5) * HC - s.ax,
            cz = (b + 0.5) * HC - s.az;
          if (Math.abs(cx * dz - cz * dx) / L > m + HC * 0.71) continue;
          const k = hk(a, b),
            l = this.rh.get(k);
          l ? l.push(s) : this.rh.set(k, [s]);
        }
    }
  }
  // the hill, reshaped where a famous place needs it
  hill(x, z) {
    let h = this.bare(x, z);
    for (const s of SITES) if (s.ground && Math.abs(x - s.x) < 160 && Math.abs(z - s.z) < 160) h = s.ground(x, z, h, { hill: (a, b) => this.bare(a, b) });
    return h;
  }
  bare(x, z) {
    const { x0, z0, region, step, nx, nz, base } = this.meta,
      u = (x - x0 * region) / step,
      v = (z - z0 * region) / step,
      i = Math.max(1, Math.min(nx - 2, Math.round(u))),
      j = Math.max(1, Math.min(nz - 2, Math.round(v))),
      a = Math.max(-0.5, Math.min(0.5, u - i)),
      b = Math.max(-0.5, Math.min(0.5, v - j)),
      H = this.H,
      wa = [0.5 * (0.5 - a) ** 2, 0.75 - a * a, 0.5 * (0.5 + a) ** 2],
      wb = [0.5 * (0.5 - b) ** 2, 0.75 - b * b, 0.5 * (0.5 + b) ** 2];
    let s = 0;
    for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) s += H[(j + q - 1) * nx + i + p - 1] * wa[p] * wb[q];
    return s + base;
  }
  // A street does not always lie on the hill: it is smoothed, climbs to a bridge or dips under one (tools/bridges-2-heights.mjs).
  // up = [metres along (x10), height over the hill (x100), ...]. A smooth line runs through these points.
  lift(o, s) {
    const u = o.up;
    if (!u) return 0;
    const n = u.length;
    s *= 10;
    if (s <= u[0]) return u[1] / 100;
    if (s >= u[n - 2]) return u[n - 1] / 100;
    let a = 0, b = n / 2 - 1;
    while (b - a > 1) { const m = (a + b) >> 1; u[m * 2] <= s ? (a = m) : (b = m); }
    const sl = (i) => { const p = Math.max(0, i - 1), q = Math.min(n / 2 - 1, i + 1); return (u[q * 2 + 1] - u[p * 2 + 1]) / (u[q * 2] - u[p * 2] || 1); },
      L = u[b * 2] - u[a * 2] || 1, t = (s - u[a * 2]) / L, t2 = t * t, t3 = t2 * t;
    return ((2 * t3 - 3 * t2 + 1) * u[a * 2 + 1] + (t3 - 2 * t2 + t) * L * sl(a) + (3 * t2 - 2 * t3) * u[b * 2 + 1] + (t3 - t2) * L * sl(b)) / 100;
  }
  // Half the width of a street at s metres. Two ramps side by side at different heights are narrower there, so that neither lies in the other:
  // nar = [metres along (x10), so much less on each side (x100), ...]
  half(o, s) {
    const u = o.nar;
    if (!u) return o.w / 2;
    const n = u.length; s *= 10;
    if (s <= u[0]) return o.w / 2 - u[1] / 100;
    if (s >= u[n - 2]) return o.w / 2 - u[n - 1] / 100;
    let a = 0, b = n / 2 - 1;
    while (b - a > 1) { const m = (a + b) >> 1; u[m * 2] <= s ? (a = m) : (b = m); }
    return o.w / 2 - (u[a * 2 + 1] + (u[b * 2 + 1] - u[a * 2 + 1]) * (s - u[a * 2]) / (u[b * 2] - u[a * 2] || 1)) / 100;
  }
  // height of the street itself at a place found by roadsAt
  level(q) { return this.hill(q.x, q.z) + (q.r.up ? this.lift(q.r, q.s.s0 + Math.hypot(q.x - q.s.ax, q.z - q.s.az)) : 0); }
  // the bridge at this place that is nearest to height y: { r, e, x, z, s, y }
  deckAt(x, z, y, near = this.roadsAt(x, z), out = 0) {
    let b = null;
    for (const q of near) if (q.r.bridge && q.e < out) { q.y = this.level(q) + DECK; if (!b || Math.abs(q.y - y) < Math.abs(b.y - y)) b = q; }
    return b;
  }
  // The height for something that drives along a street at (x, z) in the direction (tx, tz): on the bridge if the bridge goes its way.
  // y: where it was a moment ago, if known.
  // up: 1 if its way is known to go over a bridge here, 0 if not.
  ride(x, z, tx, tz, y, near = this.roadsAt(x, z), up) {
    let b = null, c = 0;
    for (const q of near) {
      if (!q.r.drive || q.e > 0.5) continue;
      const l = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, a = Math.abs(((q.s.bx - q.s.ax) * tx + (q.s.bz - q.s.az) * tz) / l), h = q.r.bridge ? this.level(q) + DECK : this.level(q), w = a * 3 - Math.max(0, q.e + q.r.w / 2) * 0.12 - (y === undefined || y === null ? 0 : Math.min(3, Math.abs(h - y)) * 1.5) + (up === undefined || !!q.r.bridge !== !!up ? 0 : 1.2);
      if (!b || w > c) { b = q; c = w; b.y = h; }
    }
    if (b && b.r.bridge) return b.y;
    let g = this.ground(x, z, near);
    if (b) for (const q of near) if (q.r.bridge && q.r.drive && q.e < 0.3) { const h = this.level(q) + DECK; if (Math.abs(h - b.y) < 1.2) g = Math.max(g, h); } // where a street runs into a bridge
    return g;
  }
  // nearest roads: e = metres outside the road edge (negative: on the road)
  roadsAt(x, z) {
    const l = this.rh.get(hk(Math.floor(x / HC), Math.floor(z / HC)));
    if (!l) return [];
    const best = new Map();
    for (const s of l) {
      const dx = s.bx - s.ax,
        dz = s.bz - s.az,
        t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1))),
        qx = s.ax + dx * t,
        qz = s.az + dz * t,
        e = Math.hypot(x - qx, z - qz) - (s.r.nar ? this.half(s.r, s.s0 + Math.hypot(qx - s.ax, qz - s.az)) : s.r.w / 2),
        o = best.get(s.r);
      if (e < 14 && (!o || e < o.e)) best.set(s.r, { r: s.r, e, x: qx, z: qz, s });
    }
    return [...best.values()];
  }
  // walk-in shops with their door in this box
  roomsIn(x0, z0, x1, z1) { return [...ROOMS, ...this.found].filter((r) => r.x > x0 && r.x < x1 && r.z > z0 && r.z < z1); }
  // height of the ground: level across every road, the hill elsewhere, stone walls between streets at different heights, and even slopes under stairways
  ground(x, z, near = this.roadsAt(x, z)) {
    let y = this.land(x, z, near);
    const cap = this.cap, b = this.bank(x, z, near, y, this.raw);
    if (b && !b.on) y = Math.min(cap, b.f > 0 ? b.up : b.lo);
    const s = this.flight(x, z, near);
    return s ? y + (s.y - 0.42 * (1 - smooth(1.6, 2.9, s.e)) - y) * s.k : y; // it lies a little lower than the steps, which are built on top (worker.js)
  }
  // Where a street lies much lower than what is beside it, a wall holds the upper ground. f: metres behind the wall (below 0: the lower side),
  // up, lo: the height of the ground on each side. Where there is room enough it is a slope, and up and lo are the same.
  bank(x, z, near, y0, y) {
    let cap = 1e9; // nothing comes up through a bridge
    let c = null, c2 = null;
    const l = [];
    for (const q of near) {
      if (!q.r.drive) continue;
      const v = this.level(q);
      if (q.r.bridge && v > y - 0.7) { if (q.e < 0.3) cap = Math.min(cap, v - 0.3); continue; } // a real bridge: the ground does not know it
      l.push({ e: q.r.bridge ? q.e : q.e - q.r.pave, v, b: q.r.bridge, r: q.r });
    }
    if (!l.length) return null;
    const higher = (q) => { let t = null; for (const o of l) if (!o.b && o.v > q.v + 1 && (!t || o.e < t.e)) t = o; if (t) return t; return y > q.v + 1 ? { e: 8, v: y } : null; };
    l.sort((a, b) => a.e - b.e);
    let t = null;
    for (const q of l) if ((t = higher(q))) { c = q; break; }
    if (!c) return null;
    for (const q of l) if (q !== c && Math.abs(q.v - c.v) < 2.5 && higher(q)) { c2 = q; break; }
    if (this.pad(x, z, PAD + 2)) return null; // the yard of a gas station has its own slopes
    const dy = t.v - c.v, ec = Math.max(0, c.e), g = Math.max(0.4, ec + Math.max(0, t.e)), w = smooth(1, 1.7, dy) * smooth(0.42, 0.75, dy / g);
    const at = Math.min(0.5, g * 0.4), on = near.some((q) => q.r.drive && !q.r.bridge && q.e < q.r.pave + 0.02) || l.some((q) => q.e < 0) ? (y0 < (c.v + t.v) / 2 ? 1 : 2) : 0, f0 = (c.e < 0 ? c.e : ec) - at - (c2 ? Math.max(0, 7 - ec - Math.max(0, c2.e)) : 0);
    const s = smooth(1, 1.7, dy), mid = y + (c.v + dy * Math.min(1, ec / g) - y) * s, low = c2 ? c.v + (c2.v - c.v) * (ec / (ec + Math.max(0.01, c2.e))) : c.v;
    return { f: on === 2 ? Math.max(0.05, f0) : on ? Math.min(-0.05, f0) : f0, up: on === 2 ? y0 : Math.min(cap, mid + (t.v - mid) * w), lo: on === 1 ? y0 : Math.min(cap, mid + (low - 0.05 + Math.min(0.5, ec * 0.08) - mid) * w), w, on };
  }
  // A stairway close by. y: its even slope here, k: how much the ground follows it, e: metres outside its edge, s: metres along it
  flight(x, z, near) {
    let b = null;
    for (const q of near) if (q.r.c === 'steps' && q.e < 3 && (!b || q.e < b.e)) b = q;
    if (!b) return null;
    const p = this.street(x, z, near).p; // stops at the pavement
    if (p <= 0) return null;
    const s = b.s.s0 + Math.hypot(b.x - b.s.ax, b.z - b.s.az);
    return { q: b, s, e: b.e, y: this.slope(b.r, s), k: (1 - smooth(1.4, 3, b.e)) * smooth(0, 0.6, p) };
  }
  // the slope of a stairway: the hill along its middle, made even
  slope(o, s) {
    if (!o.sl || o.slN !== this.regions.size) {
      const p = o.p, h = []; o.slN = this.regions.size; let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const n = Math.max(2, Math.round(L)), at = (s) => { let i = 0, l; for (; ; i += 2) { l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (s <= l || i + 5 >= p.length) break; s -= l; } const t = Math.min(1, s / (l || 1)); return [p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t]; };
      for (let i = 0; i <= n; i++) { const [a, b] = at((L * i) / n), q = this.roadsAt(a, b).filter((r) => r.r.c !== 'steps' && r.r.drive); h.push(this.land(a, b, q, 1)); }
      let v = h; for (let k = 0; k < 14; k++) v = v.map((y, i) => (i && i < n ? (v[i - 1] + 2 * y + v[i + 1]) / 4 : y));
      o.sl = v; o.slL = L;
    }
    const n = o.sl.length - 1, t = Math.max(0, Math.min(n - 1e-6, (s / (o.slL || 1)) * n)), i = Math.floor(t);
    return o.sl[i] + (o.sl[i + 1] - o.sl[i]) * (t - i);
  }
  // the ground before walls and stairways are put in
  land(x, z, near, even) {
    const h = this.hill(x, z);
    let s = 0,
      w = 0,
      m = 99;
    let hi = -1e9, lo = 1e9;
    for (const q of near) if (q.r.drive && !q.r.bridge) { q.y = this.level(q); if (q.e < 0.5) { hi = Math.max(hi, q.y); lo = Math.min(lo, q.y); } }
    const big = smooth(0.4, 1, hi - lo); // streets at different heights: the wide one has no say on the narrow one
    for (const q of near) {
      if (q.r.bridge || q.r.c === 'steps') continue;
      const y1 = q.r.drive ? q.y : this.level(q);
      // each street keeps its own height up to its edge, a wide street before a narrow one; what is between two streets makes up the difference
      // and past its end a street has little to say: the one that goes on decides
      const p = q.r.p, n = p.length; let over = 0;
      if (q.x === p[0] && q.z === p[1]) over = ((p[0] - p[2]) * (x - q.x) + (p[1] - p[3]) * (z - q.z)) / (Math.hypot(p[0] - p[2], p[1] - p[3]) || 1);
      else if (Math.abs(q.x - p[n - 2]) + Math.abs(q.z - p[n - 1]) < 1e-6) over = ((p[n - 2] - p[n - 4]) * (x - q.x) + (p[n - 1] - p[n - 3]) * (z - q.z)) / (Math.hypot(p[n - 2] - p[n - 4], p[n - 1] - p[n - 3]) || 1);
      const k = (q.r.drive ? big + (1 - big) * (q.r.w / 10) ** 4 : 0.0002) / (Math.max(q.e + 1, 0) + 1 + Math.max(0, over) * 1.6) ** 5;
      s += y1 * k;
      w += k;
      m = Math.min(m, q.e - q.r.pave);
    }
    // the land never comes up through a bridge
    let cap = 1e9;
    for (const q of near) if (q.r.bridge && q.r.drive && q.e < 0) { const p = q.r.p, n = p.length, d = Math.min(Math.hypot(q.x - p[0], q.z - p[1]), Math.hypot(q.x - p[n - 2], q.z - p[n - 1])); cap = Math.min(cap, this.level(q) - Math.min(0.3, d * 0.04)); }
    let y = h, on = 0;
    if (w) {
      const t = smooth(2, 10, m); // level with the street for the first metres, so that shops and doors stand on flat paving
      y = (s / w) * (1 - t) + h * t;
      for (const q of near) if (q.r.drive && !q.r.bridge && q.e < 0.3 && q.y > cap + 0.25) on = 1;
    }
    const k = this.pad(x, z, PAD);
    if (k) { const e = this.padEdge(near); if (e.d >= 0) { const u = 1 - (1 - smooth(0, PAD, k.o)) * (k.o ? smooth(0, 3, e.p) : 1); y = this.padY(k.q, k.a) * (1 - u) + y * u; } }
    if (!even) y = this.ter(x, z, y, h, near);
    this.cap = on ? 1e9 : cap; this.raw = y; // as if there was no bridge or underpass
    return y > cap && !on ? cap : y; // a street that joins the bridge, or lies above it, stays as it is
  }
  // ---- gas stations: public/city/fuel.json, made by tools/fuel-2-pads.mjs. Each is a level yard beside a street; the ground round it goes back to the hill in PAD metres.
  // One there: [x, z, yaw, size, company, real x, real z]. x, z: middle of its street side. Inside, a goes to the right when you look out to the street, b = 0 is the street and gets smaller to the back.
  setPads(list) {
    this.pads = list.map(([x, z, yaw, size, brand], id) => ({ id, x, z, yaw, size, brand, ...SIZES[size], s: Math.sin(yaw), c: Math.cos(yaw) })); this.ph = new Map();
    for (const q of this.pads) { const R = Math.hypot(q.w / 2, q.d) + PAD + 2; for (let i = Math.floor((q.x - R) / HC); i <= Math.floor((q.x + R) / HC); i++) for (let j = Math.floor((q.z - R) / HC); j <= Math.floor((q.z + R) / HC); j++) { const k = hk(i, j), l = this.ph.get(k); l ? l.push(q) : this.ph.set(k, [q]); } }
  }
  // the station whose yard is here, or less than m metres away: { q, a, b, o: metres outside it }
  pad(x, z, m = 0) {
    const l = this.ph?.get(hk(Math.floor(x / HC), Math.floor(z / HC))); if (!l) return null; let best = null;
    for (const q of l) { const dx = x - q.x, dz = z - q.z, a = dx * q.c - dz * q.s, b = dx * q.s + dz * q.c, o = Math.hypot(Math.max(0, Math.abs(a) - q.w / 2), Math.max(0, b - 3, -q.d - b)); if (o <= m && (!best || o < best.o)) best = { q, a, b, o }; }
    return best;
  }
  // metres to the edge of the real streets (the small service lanes of the station itself do not count), and to the edge of their pavement
  padEdge(near) { let d = 99, p = 99; for (const e of near) if (e.r.drive && !e.r.bridge && e.r.c !== 'service') { d = Math.min(d, e.e); p = Math.min(p, e.e - e.r.pave); } return { d, p }; }
  // the yard follows the street in front of it, and is level from there to the back
  padY(q, a) {
    if (q.n !== this.regions.size || !q.ys) { q.n = this.regions.size; q.ys = Array.from({ length: 9 }, (_, i) => { const u = (i / 8 - 0.5) * q.w, x = q.x + u * q.c, z = q.z - u * q.s; let b = null; for (const e of this.roadsAt(x, z)) if (e.r.drive && !e.r.bridge && e.r.c !== 'service' && (!b || e.e < b.e)) b = e; return b ? this.level(b) : this.hill(x, z); }); }
    const t = Math.max(0, Math.min(7.999, (a / q.w + 0.5) * 8)), i = Math.floor(t); return q.ys[i] + (q.ys[i + 1] - q.ys[i]) * (t - i);
  }
  // a house of the map that stands in the yard is the station's own: src/fuel draws that
  underPad(o) {
    const l = new Set(); for (let i = Math.floor(o.x0 / HC); i <= Math.floor(o.x1 / HC); i++) for (let j = Math.floor(o.z0 / HC); j <= Math.floor(o.z1 / HC); j++) for (const q of this.ph?.get(hk(i, j)) ?? []) l.add(q);
    for (const q of l) if (padHits(q, o.p)) return true; return false;
  }
  // Terraces. On a steep hill, away from the streets, the ground goes up in steps of LV metres with a stone wall at each.
  // Nobody builds along a perfect line, so the lines wander a little: tf is the hill with that added.
  tf(x, z) { return this.bare(x, z) + 0.75 * Math.sin(x * 0.075 + 2 * Math.sin(z * 0.043)) * Math.cos(z * 0.068 + 1.7 * Math.sin(x * 0.039)); }
  // How strongly (0: natural slope, 1: full terrace):
  steep(x, z, near) {
    let m = 99;
    for (const q of near) if (!q.r.bridge) m = Math.min(m, q.e - q.r.pave);
    if (m < 2.5) return 0;
    const a = (this.bare(x + 5, z) - this.bare(x - 5, z)) / 10, b = (this.bare(x, z + 5) - this.bare(x, z - 5)) / 10;
    let w = smooth(0.15, 0.23, Math.hypot(a, b)) * smooth(2.5, 6, m);
    if (w) { const k = this.pad(x, z, PAD); if (k) w *= smooth(0, PAD, k.o); }
    // and some of the hill is left as it is
    if (w) w *= smooth(-0.42, -0.12, Math.sin(x * 0.031 + 1.9 * Math.sin(z * 0.023 + 1)) * Math.cos(z * 0.037 + 1.6 * Math.sin(x * 0.019)));
    if (w) for (const s of SITES) { const d = Math.hypot(x - s.x, z - s.z) - s.r; if (d < 45) w *= smooth(8, 45, d); }
    return w;
  }
  ter(x, z, y, h, near) {
    const w = this.steep(x, z, near);
    if (!w) return y;
    h = this.tf(x, z);
    return y + w * terrace(h, Math.round(h / LV));
  }
  // is there a terrace wall within r metres?
  ledge(x, z, r) {
    const near = this.roadsAt(x, z);
    const l = this.land(x, z, near), w = this.bank(x, z, near, l, this.raw); if (w && w.w > 0.15 && Math.abs(w.f) < r) return true;
    if (this.steep(x, z, near) < 0.05) return false;
    const n = Math.round(this.tf(x, z) / LV);
    for (let k = 0; k < 8; k++) if (Math.round(this.tf(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r) / LV) !== n) return true;
    return false;
  }
  // stairs from one terrace to the next: at most one in every square of 17 m
  stair(i, j) {
    const n = this.regions.size;
    if (this.stN !== n) { this.stN = n; this.st = new Map(); }
    const key = i * 100003 + j;
    let o = this.st.get(key);
    if (o !== undefined) return o;
    o = null;
    let x = (i + 0.2 + hash(i, j, 301) * 0.6) * 17, z = (j + 0.2 + hash(i, j, 302) * 0.6) * 17;
    const x0 = x, z0 = z, lv = (Math.floor(this.tf(x, z) / LV) + 0.5) * LV;
    let gx = 0, gz = 0, g = 0;
    for (let k = 0; k < 5; k++) {
      gx = (this.tf(x + 2, z) - this.tf(x - 2, z)) / 4; gz = (this.tf(x, z + 2) - this.tf(x, z - 2)) / 4; g = Math.hypot(gx, gz);
      if (g < 0.12) break;
      const d = (lv - this.tf(x, z)) / (g * g);
      x += gx * d; z += gz * d;
    }
    if (g >= 0.12 && Math.hypot(x - x0, z - z0) < 9) {
      const dx = -gx / g, dz = -gz / g, at = (u) => this.ground(x + dx * u, z + dz * u), up = at(-0.12), run = 2.6, lo = Math.min(at(run), at(run + 0.4)), h = up - lo;
      if (h > 0.8 && h < 2.6 && this.steep(x, z, this.roadsAt(x, z)) > 0.6 && !this.ledge(x + dx * (run / 2 + 0.5), z + dz * (run / 2 + 0.5), 0.8) && this.wallDist(x + dx * 1.4, z + dz * 1.4, 3) > 2.4 && this.wallDist(x - dx, z - dz, 1.5) > 1.2 && this.street(x + dx * 3, z + dz * 3).p > 0.6) o = { x, z, dx, dz, run, lo, up, w: 0.75 };
    }
    this.st.set(key, o);
    return o;
  }
  onStair(x, z) {
    const a = Math.floor(x / 17), b = Math.floor(z / 17);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) {
      const s = this.stair(i, j);
      if (!s) continue;
      const u = (x - s.x) * s.dx + (z - s.z) * s.dz, v = Math.abs((x - s.x) * s.dz - (z - s.z) * s.dx);
      if (v < s.w && u > -0.3 && u < s.run) return s.up + (s.lo - s.up) * Math.max(0, u) / s.run;
    }
    return null;
  }
  // height of a bridge, s metres along it
  deck(o, s) {
    const p = o.p;
    let i = 0, r = Math.max(0, s), L = 0;
    for (; i + 3 < p.length; i += 2) { L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (r <= L || i + 5 >= p.length) break; r -= L; }
    const t = Math.min(1, r / (L || 1));
    return this.hill(p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t) + this.lift(o, s) + DECK;
  }
  // What this place is. d: metres outside the street edge (below 0: on the street), p: the same for the
  // outer edge of the pavement. Corners are rounded, as real kerbs are.
  street(x, z, near = this.roadsAt(x, z), out = {}) {
    let d = 99, p = 99, b = null;
    const l = [];
    for (const q of near) {
      if (!q.r.drive || q.r.bridge) continue;
      const P = q.r.p, n = P.length;
      // where a street goes on as a bridge, nothing of it is left on the ground below
      for (const [i, k] of [[0, 2], [n - 2, n - 4]]) if (Math.abs(q.x - P[i]) + Math.abs(q.z - P[i + 1]) < 1e-6) {
        const over = ((P[i] - P[k]) * (x - q.x) + (P[i + 1] - P[k + 1]) * (z - q.z)) / (Math.hypot(P[i] - P[k], P[i + 1] - P[k + 1]) || 1);
        if (over > 0.05 && (this.nodes.get(nodeKey(P[i], P[i + 1])) ?? []).some(([o]) => o.bridge && o.drive)) q.e = Math.max(q.e, over);
      }
      q.end = Math.min(Math.hypot(q.x - P[0], q.z - P[1]), Math.hypot(q.x - P[n - 2], q.z - P[n - 1]));
      const len = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1;
      q.tx = (q.s.bx - q.s.ax) / len; q.tz = (q.s.bz - q.s.az) / len;
      l.push(q);
      if (q.e < d) { d = q.e; b = q; }
      p = Math.min(p, q.e - q.r.pave);
    }
    if (d > -1.5) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], c = l[j];
      if (a.e > 8 || c.e > 8) continue;
      const g = gapOf(a, c);
      if (g !== null && a.e + c.e < g + 0.6) { d = Math.min(d, g - GAP); p = Math.min(p, g - 7); } // between two lanes side by side: all kerb and paving, or all street if there is hardly a gap
      const k = 5.5 * Math.min(1, Math.abs(a.tx * c.tz - a.tz * c.tx) * 1.3) * smooth(0.5, 3.5, a.end) * smooth(0.5, 3.5, c.end);
      if (k < 0.2) continue;
      const m = (u, v) => { const h = Math.max(0, k - Math.abs(u - v)) / k; return Math.min(u, v) - (h * h * k) / 4; };
      d = Math.min(d, m(a.e, c.e));
      p = Math.min(p, m(a.e - a.r.pave, c.e - c.r.pave));
    }
    out.d = d; out.p = Math.min(p, d);
    out.s = b ? b.s.s0 + Math.hypot(b.x - b.s.ax, b.z - b.s.az) : 0;
    let rb = 9;
    for (const q of l) if ((q.r.rb ??= this.meta.names[q.r.n]?.[1] === 'Rainbow Street')) rb = Math.min(rb, q.e);
    out.cob = Math.max(0, Math.min(1, 0.5 - rb / 12));
    out.paint = b && /trunk|primary|secondary/.test(b.r.c) ? 1 : 0;
    return out;
  }
  // the height of the pavement, without rooms, stations and stairs
  walkY(x, z) { const n = this.roadsAt(x, z), s = this.flight(x, z, n); if (s && s.e < 0.05) return s.y + (Math.floor(s.y / RISE) * RISE + RISE * 0.5 - s.y) * s.k; const q = this.street(x, z, n), d = q.d, p = q.p; return this.ground(x, z, n) + (d < 0 ? 0.02 : 0.15 * Math.max(0, Math.min(1, p < 0 ? 1 : (d - p) / 0.8))); }
  // Where feet and wheels stand. y: how high they are now, so that somebody on a bridge stays on it and somebody below stays below.
  foot(x, z, y, wheels) { // wheels: cars do not climb on bridges for walking
    if (this.mall) { const r = this.rooms?.foot(x, z) ?? null, y = r ?? this.mall.foot(x, z); if (y !== null) return y; } // Abdali Mall, all floors
    let g = this.floor(x, z);
    if (y === undefined) return g;
    for (const q of this.roadsAt(x, z)) if (q.r.bridge && q.e < 0.1 && (q.r.drive || !wheels)) {
      const d = this.level(q) + DECK;
      if (d > g && (d <= y + 0.6 || (d > g + 0.6 && d - 0.9 < y + 1.6))) g = d; // on it, or bumping into its low end
    }
    return g;
  }
  // is somebody at height y about to step off the side of a bridge?
  rail(x, z, y, nx, nz) {
    const b = this.deckAt(x, z, y, undefined, 0.1);
    return !!b && Math.abs(b.y - y) < 0.7 && this.foot(nx, nz, y) < y - 0.9;
  }
  // the ground itself, below every bridge
  floor(x, z) {
    if (this.rooms) { const y = this.rooms.foot(x, z); if (y !== null) return y; } // inside a shop
    if (this.raised) { const y = this.raised(x, z); if (y !== null) return y; } // bus stations
    for (const s of SITES)
      if (s.foot && Math.abs(x - s.x) < 80 && Math.abs(z - s.z) < 80) {
        this.hill(x, z);
        const y = s.foot(x, z, this);
        if (y !== null) return y;
      }
    const n = this.roadsAt(x, z),
      g = this.ground(x, z, n), k = this.pad(x, z);
    if (k) { const d = this.padEdge(n).d; if (d >= -RAMP) return g + 0.02 + (SLAB - 0.02) * Math.min(1, d / RAMP + 1); } // the yard of a gas station, with a ramp up from the street
    const q = this.street(x, z, n);
    if (q.p > 0.6) { const s = this.onStair(x, z); if (s !== null) return s; }
    return g + (q.d < 0 ? 0.02 : 0.15 * Math.max(0, Math.min(1, q.p < 0 ? 1 : (q.d - q.p) / 0.8)));
  }
  // an invisible house: keeps people from walking through a famous place
  block(p) {
    const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2),
      o = { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    for (let i = Math.floor((o.x0 - 1) / HC); i <= Math.floor((o.x1 + 1) / HC); i++)
      for (let j = Math.floor((o.z0 - 1) / HC); j <= Math.floor((o.z1 + 1) / HC); j++) {
        const k = hk(i, j), l = this.bh.get(k);
        l ? l.push(o) : this.bh.set(k, [o]);
      }
    return o;
  }
  // How a house stands on its slope. y: the floor level at its front, by the street. top: the roof edge.
  // lo and hi: lowest and highest ground round it. The uphill side is cut into the hill, the downhill side gets a stone base and lower floors.
  floorOf(b) {
    if (b.y !== undefined) return b;
    const p = b.p, n = p.length, mids = [];
    let lo = 1e9, hi = -1e9, best = 50, y = null, wall = 0;
    for (let a = 0; a < n; a += 2) {
      const q = (a + 2) % n, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]), x = (p[a] + p[q]) / 2, z = (p[a + 1] + p[q + 1]) / 2, near = this.roadsAt(x, z), g = this.ground(x, z, near), c = this.ground(p[a], p[a + 1]);
      lo = Math.min(lo, g, c); hi = Math.max(hi, g, c);
      for (let u = 3; u < L; u += 3) { const e = this.ground(p[a] + (p[q] - p[a]) * u / L, p[a + 1] + (p[q + 1] - p[a + 1]) * u / L); lo = Math.min(lo, e); hi = Math.max(hi, e); }
      if (L > 2.4) mids.push([g, a]);
      for (const e of near) if (e.r.drive && !e.r.bridge && L > 2.4 && e.e < best) { best = e.e; y = g; wall = a; }
    }
    if (y === null) { const m = (lo + hi) / 2; [y, wall] = mids.sort((s, t) => Math.abs(s[0] - m) - Math.abs(t[0] - m))[0] ?? [m, 0]; } // no street: the side at middle height
    y += 0.16;
    const tall = b.h && b.h > 4 ? b.h : b.floors * 3.4 + (b.floors > 1 ? 0.9 : 0.6);
    return Object.assign(b, { y, lo, hi, door: wall, best, top: Math.max(y + tall, hi + (b.floors > 1 ? 3.2 : 2.2)) });
  }
  // metres inside the paving round the houses (below 0: open ground). On terraces, away from the street, only a narrow strip is paved.
  paved(x, z, near = this.roadsAt(x, z), p = this.street(x, z, near).p) {
    return YARD - (this.inside(x, z) ? 0 : this.wallDist(x, z, YARD + 4)) - 4 * this.steep(x, z, near) * smooth(6, 12, p);
  }
  // metres to the edge of an area: above 0 inside, never more than 4 either way
  edge(p, x, z) {
    let d = 16, inn = false;
    for (let a = 0, n = p.length, b = n - 2; a < n; b = a, a += 2) {
      const ax = p[b], az = p[b + 1], dx = p[a] - ax, dz = p[a + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
      if (p[a + 1] > z !== az > z && x < (dx * (z - az)) / dz + ax) inn = !inn;
    }
    return inn ? Math.sqrt(d) : -Math.sqrt(d);
  }
  buildingsAt(x, z) {
    return this.bh.get(hk(Math.floor(x / HC), Math.floor(z / HC))) ?? [];
  }
  inside(x, z, skip) {
    for (const b of this.buildingsAt(x, z))
      if (b !== skip && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inPoly(b.p, x, z)) return b;
    return null;
  }
  // metres to the nearest house wall, up to `max` (0 inside a house)
  wallDist(x, z, max, skip) {
    let d = max;
    const done = new Set();
    for (let i = Math.floor((x - max) / HC); i <= Math.floor((x + max) / HC); i++)
      for (let j = Math.floor((z - max) / HC); j <= Math.floor((z + max) / HC); j++)
        for (const b of this.bh.get(hk(i, j)) ?? []) {
          if (b === skip || done.has(b) || x < b.x0 - d || x > b.x1 + d || z < b.z0 - d || z > b.z1 + d) continue;
          done.add(b);
          const p = b.p, n = p.length;
          if (inPoly(p, x, z)) return 0;
          for (let a = 0; a < n; a += 2) {
            const q = (a + 2) % n, dx = p[q] - p[a], dz = p[q + 1] - p[a + 1], t = Math.max(0, Math.min(1, ((x - p[a]) * dx + (z - p[a + 1]) * dz) / (dx * dx + dz * dz || 1)));
            d = Math.min(d, Math.hypot(x - p[a] - dx * t, z - p[a + 1] - dz * t));
          }
        }
    return d;
  }
  // keep a person (circle) out of the houses. solid: for cars, a shop you can walk into is a house like any other
  push(x, z, r, solid) {
    if (this.rooms && !solid) { const q = this.rooms.push(x, z, r); if (q) return q; } // rooms you can walk into
    if (this.mall && !solid) { const q = this.mall.push(x, z, r); if (q) return q; }
    for (let k = 0; k < 3; k++)
      for (const b of this.buildingsAt(x, z)) {
        if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
        const p = b.p,
          n = p.length;
        let d = 1e9,
          qx = 0,
          qz = 0;
        for (let i = 0; i < n; i += 2) {
          const j = (i + 2) % n,
            dx = p[j] - p[i],
            dz = p[j + 1] - p[i + 1],
            t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))),
            cx = p[i] + dx * t,
            cz = p[i + 1] + dz * t,
            e = Math.hypot(x - cx, z - cz);
          if (e < d) {
            d = e;
            qx = cx;
            qz = cz;
          }
        }
        const s = inPoly(p, x, z) ? -1 : 1;
        if (s < 0 || d < r) {
          const l = d || 1,
            m = s < 0 ? r + d : r - d;
          x += ((x - qx) / l) * s * m;
          z += ((z - qz) / l) * s * m;
        }
      }
    return [x, z];
  }
}
export function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
}
