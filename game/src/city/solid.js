// Every vehicle is solid: cars, taxis, trucks, buses, parked cars, police and the car of the player. Nothing drives through anything.
//   deep(a, b, m)      two bodies on the street: how many metres they are inside each other, 0 when they are apart. A body: { x, z, yaw, hl, hw } half length and half width.
//                      Something that bends has `parts`: a list of such bodies
//   makeSolid(...)     .hit(o, m, skip)  the first thing that o would stand in, or null      .free(o, m)  is there room for a new vehicle
//                      .step(dt, P, cam, buses)  after everybody has moved: a step into another vehicle is taken back, and vehicles that block each other are sorted out
//   makeDriver(...)    how an ordinary car drives: it looks along its own way, also round the corner, keeps its distance, waits, goes round what stands there, backs up when nothing else helps
//   clearWays(...)     no parked cars where a bus has to pass
import { nodeKey } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BASE = 2.7;
export function deep(a, b, m = 0) {
  if (a.parts || b.parts) { let d = 0; for (const p of a.parts ?? [a]) for (const q of b.parts ?? [b]) d = Math.max(d, two(p, q, m)); return d; }
  return two(a, b, m);
}
function two(a, b, m) {
  const dx = b.x - a.x, dz = b.z - a.z, al = a.hl + m, aw = a.hw + m, R = al + aw + b.hl + b.hw; if (dx * dx + dz * dz > R * R) return 0;
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), c = Math.abs(as * bs + ac * bc), s = Math.abs(as * bc - ac * bs);
  const p = al + b.hl * c + b.hw * s - Math.abs(dx * as + dz * ac); if (p <= 0) return 0; const q = aw + b.hl * s + b.hw * c - Math.abs(dx * ac - dz * as); if (q <= 0) return 0;
  const t = b.hl + al * c + aw * s - Math.abs(dx * bs + dz * bc); if (t <= 0) return 0; const u = b.hw + al * s + aw * c - Math.abs(dx * bc - dz * bs); return u <= 0 ? 0 : Math.min(p, q, t, u);
}
// the shortest way out of b for a: [x, z, metres]
export function outOf(a, b, m = 0) {
  if (b.parts) { let l = null; for (const p of b.parts) { const o = outOf(a, p, m); if (o && !(l && l[2] > o[2])) l = o; } return l; }
  const dx = a.x - b.x, dz = a.z - b.z, as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), c = Math.abs(as * bs + ac * bc), s = Math.abs(as * bc - ac * bs), al = a.hl + m, aw = a.hw + m; let l = null;
  for (const [x, z, R] of [[as, ac, al + b.hl * c + b.hw * s], [ac, -as, aw + b.hl * s + b.hw * c], [bs, bc, b.hl + al * c + aw * s], [bc, -bs, b.hw + al * s + aw * c]]) { const e = dx * x + dz * z, d = R - Math.abs(e); if (d <= 0) return null; if (!l || d < l[2]) l = e < 0 ? [-x, -z, d] : [x, z, d]; }
  return l;
}
const DRIVE = /motorway|trunk|primary|secondary|tertiary|residential|unclassified/, level = (a, b) => !(Math.abs((a.y ?? b.y) - (b.y ?? a.y)) > 2.5);

// ways: [{ x: [...], z: [...] }]. Fills geo.busOn(q): does the parked car q stand where a bus drives? And drives away the ones that are there already
export function clearWays(city, ways, hw = 1.29) {
  const C = 32, grid = new Map(), { geo } = city;
  ways.forEach((w, n) => { for (let i = 1; i < w.x.length; i++) { const x0 = Math.min(w.x[i], w.x[i - 1]) - 4, x1 = Math.max(w.x[i], w.x[i - 1]) + 4, z0 = Math.min(w.z[i], w.z[i - 1]) - 4, z1 = Math.max(w.z[i], w.z[i - 1]) + 4; for (let a = Math.floor(x0 / C); a <= x1 / C; a++) for (let b = Math.floor(z0 / C); b <= z1 / C; b++) { const k = a * 65536 + b, l = grid.get(k), v = n * 65536 + i; l ? l.push(v) : grid.set(k, [v]); } } });
  const s = { x: 0, z: 0, yaw: 0, hl: 0, hw: hw + 0.32 }; // the ends of a long bus swing out in a bend
  // or does it leave less than 2.2 m of a street free, on both sides of it?
  const corners = new Map(), corner = (x, z) => { // nobody parks where streets turn or meet
    const k = nodeKey(x, z); let v = corners.get(k); if (v !== undefined) return v; const l = []; v = false;
    for (const [r, j] of geo.nodes.get(k) ?? []) if (DRIVE.test(r.c) && r.drive) for (const i of [j - 1, j + 1]) { const a = r.p[i * 2], b = r.p[i * 2 + 1]; if (a === undefined || b === undefined) continue; const d = Math.hypot(a - x, b - z) || 1; for (const [c, e] of l) if ((c * (a - x) + e * (b - z)) / d > -0.7) v = true; l.push([(a - x) / d, (b - z) / d]); }
    corners.set(k, v); return v; };
  const shuts = (q) => { for (const o of geo.roadsAt(q.x, q.z)) { const r = o.r; if (!r.drive || r.w < 4.5 || r.walk || o.e > 3 || !DRIVE.test(r.c) || Math.abs(geo.level(o) + (r.bridge ? 0.3 : 0) - q.y) > 2) continue; const dx = o.s.bx - o.s.ax, dz = o.s.bz - o.s.az, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, e = Math.abs((q.z - o.z) * tx - (q.x - o.x) * tz), t = Math.abs(Math.sin(q.yaw) * tz - Math.cos(q.yaw) * tx), m = q.hw * Math.sqrt(Math.max(0, 1 - t * t)) + q.hl * t; if (r.w / 2 + e - m < 2.4) return true; for (let i = 0, p = r.p; i < p.length; i += 2) if (Math.abs(p[i] - q.x) < 12 && Math.abs(p[i + 1] - q.z) < 12 && Math.hypot(p[i] - q.x, p[i + 1] - q.z) < 12 && corner(p[i], p[i + 1])) return true; } return false; };
  geo.busOn = (q) => { if (shuts(q)) return true; for (const v of grid.get(Math.floor(q.x / C) * 65536 + Math.floor(q.z / C)) ?? []) { const w = ways[Math.floor(v / 65536)], i = v % 65536, dx = w.x[i] - w.x[i - 1], dz = w.z[i] - w.z[i - 1]; s.x = (w.x[i] + w.x[i - 1]) / 2; s.z = (w.z[i] + w.z[i - 1]) / 2; s.yaw = Math.atan2(dx, dz); s.hl = Math.hypot(dx, dz) / 2 + 0.4; if (two(s, q, 0)) return true; } return false; };
  for (const c of city.cells.values()) for (const q of [...(c.cars ?? [])]) if (geo.busOn(q)) city.takeCar(q);
}

const KEEP = ['r', 'd', 's', 'fx', 'fz', 'bx', 'bz', 'x', 'z', 'y', 'yaw', 'tilt', 'side', 'plan', 'seen'];
export function makeSolid({ life, city }) {
  const { cars } = life, A = {}, B = {}, stats = { back: 0, taken: 0, hard: 0, gone: 0 }; let buses = [], tick = 0;
  const box = (o, q) => { o.x = q.x; o.z = q.z; o.y = q.y; o.yaw = q.yaw; o.hl = q.hl; o.hw = q.hw; return o; };
  // the parked cars round a place, out of the squares of 4 m of city.js
  function parked(o, f) { const s = Math.sin(o.yaw), k = Math.cos(o.yaw), n = Math.ceil(o.hl / 1.6); let last = null, one = null; for (let i = -n; i <= n; i++) for (const e of [-o.hw, o.hw]) { const x = o.x + (s * o.hl * i) / n + k * e, z = o.z + (k * o.hl * i) / n - s * e, l = city.bins.get(city.bk(Math.floor(x / 4), Math.floor(z / 4))); if (!l || l === last || l === one) continue; one = last; last = l; for (const q of l) if (q.car && f(q.car)) return q.car; } return null; }
  function hit(o, m = 0.05, skip) {
    for (const l of [cars, buses, life.extra]) for (const q of l) if (q !== o && q !== skip && q.hl && !(l === buses && !q.near) && level(o, q) && deep(o, q, m)) return q;
    return parked(o, (q) => q !== skip && level(o, q) && deep(o, q, m) > 0);
  }
  // did the step from w to o bring it deeper into something? Then: into what
  function worse(o, w, m) {
    for (const l of [cars, buses, life.extra]) for (const q of l) { if (q === o || !q.hl || Math.abs(q.x - o.x) > o.hl + q.hl + 2.4 || Math.abs(q.z - o.z) > o.hl + q.hl + 2.4 || !level(o, q)) continue; const d = deep(o, q, m); if (d > 0 && d > deep(w, q, m) + 1e-4) return q; }
    return parked(o, (q) => { if (!level(o, q)) return false; const d = deep(o, q, 0.02); return d > 0 && d > deep(w, q, 0.02) + 1e-4; });
  }
  // along the side of something: a hand's breadth to the side instead of standing still
  function slide(c, q) { const o = outOf(c, q, 0.045); if (!o || o[2] > 0.25 || Math.abs(o[0] * Math.sin(c.yaw) + o[1] * Math.cos(c.yaw)) > 0.6) return false; const x = o[0] * o[2], z = o[1] * o[2]; c.fx += x; c.bx += x; c.x += x; c.fz += z; c.bz += z; c.z += z; return true; }
  // cars with their own weight (the player, police, crashed ones) that still touch after the blow: apart, the light one gives way more
  function apart() {
    const l = life.extra; for (let n = 0; n < 2; n++) for (let i = 0; i < l.length; i++) {
      const p = l[i], P = Math.hypot(p.hl, p.hw); for (const k of [l, buses, cars]) for (let j = k === l ? i + 1 : 0; j < k.length; j++) {
        const q = k[j]; if (!q.hl || (k === buses && !q.near) || Math.abs(q.x - p.x) > P + q.hl + 1 || Math.abs(q.z - p.z) > P + q.hl + 1 || Math.abs(q.y - p.y) > 1.7) continue; const o = outOf(p, q); if (!o || o[2] < 0.02) continue;
        const m = Math.min(o[2] - 0.01, 0.25), e = k === l ? q.mass / (p.mass + q.mass) : 1; p.x += o[0] * m * e; p.z += o[1] * m * e; if (e < 1) { q.x -= o[0] * m * (1 - e); q.z -= o[1] * m * (1 - e); }
      }
    }
  }
  // people walk round a vehicle, not through it
  function round(dt) {
    for (const p of life.people) { if (p.pin > 0) p.pin -= dt * 0.5; if (!p.goto && !p.down) for (const l of [cars, buses, life.extra]) for (const c of l) {
      const dx = p.x - c.x, dz = p.z - c.z; if (!c.hl || Math.abs(dx) > c.hl + 0.4 || Math.abs(dz) > c.hl + 0.4 || Math.abs(p.y - c.y) > 2 || (l === buses && !c.near)) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = dx * s + dz * k, e = dx * k - dz * s, L = c.hl + 0.25 - Math.abs(f), W = c.hw + 0.25 - Math.abs(e); if (L <= 0 || W <= 0) continue;
      let nf = 0, ne = 0; if (W < L) { ne = Math.sign(e || 1) * Math.min(W, W < 0.4 ? 1 : 4 * dt); nf = Math.sign(f || 1) * 1.1 * dt; } else { nf = Math.sign(f || 1) * Math.min(L, L < 0.4 ? 1 : 4 * dt); ne = Math.sign(e || 1) * 1.1 * dt; }
      p.x += nf * s + ne * k; p.z += nf * k - ne * s;
      if ((p.pin = (p.pin ?? 0) + dt * 1.5) > 3) { p.pin = 0; p.d *= -1; p.side *= -1; } // cannot get past it: turns round and walks back
    } }
  }
  // who waits for whom: c.by. Round in a circle, or behind something that never moves: somebody has to back up
  function sort(P, hidden) {
    for (const c of cars) {
      if (!(c.still > 1.6) || c.red || c.back || c.rest > 0 || !c.by) continue;
      let n = c.by, k = 0, ring = false; while (n && k++ < 9) { if (n === c) { ring = true; break; } if (n.back || n.rest > 0 || n.red || n.hold > 0 || !(n.still > 1)) break; if (!n.by) break; n = n.by; }
      const stands = n && n !== c && !cars.includes(n) && !(n.v > 0.3) && !n.r?.ways; // a parked car, or one that somebody left on the road
      if (ring || (stands && c.by === n && c.still > 3) || (c.by?.r?.ways && c.by.by === c)) {
        const free = !blockedBehind(c); if (free && !(c.trail?.length > 5)) life.behind?.(c); const room = free && c.trail?.length > 5;
        if (room) { c.back = c.trail.length; c.tries = (c.tries ?? 0) + 1; stats.back++; if (c.tries > 1) c.plan = c.seen = undefined; }
        else if (c.still > 9 && c.r && !c.r.one && c.r.w > 5.5 && !(c.turned > 0)) { c.d *= -1; c.plan = c.seen = undefined; c.turned = 12; }
      }
      if (c.still > 14 && hidden(c.x, c.z) && Math.hypot(c.x - P.x, c.z - P.z) > 14 || c.still > 45 && Math.hypot(c.x - P.x, c.z - P.z) > 25) { c.gone = true; stats.gone++; }
    }
  }
  function sortBuses(riding) {
    for (const c of buses) {
      if (!(c.still > 3) || c === riding || !c.by || c.back > 0 || c.rest > 0 || c.hold > 0) continue; let n = c.by, k = 0, ring = false; while (n && k++ < 7) { if (n === c) { ring = true; break; } if (n.back || n.rest > 0 || n.red || n.hold > 0 || !(n.still > 1)) break; n = n.by; }
      if (!ring) continue; let first = c; for (let o = c.by; o !== c; o = o.by) if (o.r?.ways && o !== riding && o.id > first.id) first = o;
      if (first === c || c.still > 9) { c.back = 14; stats.busBack = (stats.busBack ?? 0) + 1; }
    }
  }
  function blockedBehind(c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); Object.assign(A, { x: c.x - s * 1.6, z: c.z - k * 1.6, y: c.y, yaw: c.yaw, hl: c.hl, hw: c.hw }); return hit(A, 0.05, c) && worse(A, c, 0.05); }
  const api = {
    hit, worse, stats, riding: null, get buses() { return buses; }, set buses(l) { buses = l; },
    free(o, m = 0.6) { const s = Math.sin(o.yaw), k = Math.cos(o.yaw); Object.assign(B, { x: o.x + s * 1.5, z: o.z + k * 1.5, y: o.y, yaw: o.yaw, hl: o.hl + 1.5, hw: o.hw }); return !hit(B, m, o); }, // and it can drive off
    step(dt, P, cam, near) {
      buses = near; if (life.extra.length) apart(); round(dt);
      // one after the other takes its step, if nobody stands there
      for (const c of cars) { if (!c.was) continue; const n = (c.now ??= {}); for (const k of KEEP) { n[k] = c[k]; c[k] = c.was[k]; } }
      for (const c of cars) {
        const w = c.was; if (w) { box(A, c); for (const k of KEEP) c[k] = c.now[k]; let q = worse(c, A, 0.04); if (q && c.v > 0.3 && slide(c, q)) q = worse(c, A, 0.04); if (q) { for (const k of KEEP) c[k] = w[k]; if (c.v > 1.5) stats.hard++; c.v = 0; c.brake = true; c.by = q; c.eyes = 0; stats.taken++; if (c.back) { c.back = 0; c.rest = 1.5; } } }
        else if (hit(c, 0.02)) { c.gone = true; c.v = 0; continue; }
        const s = (c.was ??= {}); for (const k of KEEP) s[k] = c[k];
        // the last metres, to go back the same way
        const t = (c.trail ??= []), e = t[t.length - 1]; if (!c.back && (!e || Math.hypot(c.fx - e.fx, c.fz - e.fz) > 0.35)) { const o = t.length > 15 ? t.shift() : {}; for (const k of KEEP) o[k] = c[k]; t.push(o); }
        if (c.v > 3) c.tries = 0;
      }
      if ((tick -= dt) < 0) { tick = 0.4; sortBuses(api.riding); const fx = cam.matrixWorld.elements; sort(P, (x, z) => { const ax = x - cam.position.x, az = z - cam.position.z; return Math.hypot(ax, az) > 150 || -(ax * fx[8] + az * fx[10]) < -4; }); }
    },
  };
  return api;
}

// ---- how an ordinary car drives. The rest (places, lanes, drawing, people) comes from life.js
export function makeDriver({ geo, city, life, solid, low, SPEED, along, spot, drivable, lane, pose }) {
  const { cars, people, others } = life, a = {}, b = {}, g = {}, probe = { x: 0, z: 0, y: 0, yaw: 0, hl: 0.9, hw: 1 };
  // the choice at the next crossings, made before the car gets there, so that it can look round the corner
  function plan(c, S, far = 26) {
    const p = c.plan; if (p && p.from === c.r && p.d === c.d && (p.at - c.s) * c.d > 0) return p; if (p) { c.plan = undefined; c.seen = undefined; }
    let from = c.seen ?? c.s;
    for (let i = c.d > 0 ? 0 : S.length - 1; i >= 0 && i < S.length; i += c.d) {
      const m = (S[i] - c.s) * c.d; if (m <= 0 || (S[i] - from) * c.d <= 0) continue; if (m > far) break; c.seen = S[i];
      const end = c.d > 0 ? i === S.length - 1 : i === 0, key = c.party && nodeKey(c.r.p[i * 2], c.r.p[i * 2 + 1]), same = key ? c.party.turns.get(key) : undefined; // a convoy: all take the same way
      if (same && same[0] !== c.r) return (c.plan = { from: c.r, d: c.d, at: S[i], i, to: same, end }); if (!end && (same === null || Math.random() > 0.3)) { if (key) c.party.turns.set(key, null); continue; }
      const to = exits(c, i, end); if (key && to) c.party.turns.set(key, to); if (to || end) return (c.plan = { from: c.r, d: c.d, at: S[i], i, to, end });
    }
    return null;
  }
  // does a street lead anywhere from its point j in direction d? Three streets deep
  const known = new Map(), okay = (r, d) => !!SPEED[r.c] && !r.walk && r.w >= 4.5 && !(r.one && d < 0);
  function leads(r, j, d, n = 0) {
    let m = known.get(r); if (!m) known.set(r, (m = new Map())); const k = (j * 2 + (d > 0 ? 1 : 0)) * 4 + n; if (m.has(k)) return m.get(k); m.set(k, true); const N = r.p.length / 2, S = along(r); let ok = false;
    for (let i = j + d; i >= 0 && i < N && !ok; i += d) { if (Math.abs(S[i] - S[j]) > 260) ok = true; for (const [q, e] of geo.nodes.get(nodeKey(r.p[i * 2], r.p[i * 2 + 1])) ?? []) if (q !== r && !ok) for (const f of [1, -1]) if (okay(q, f) && q.p[(e + f) * 2] !== undefined && (n >= 3 || leads(q, e, f, n + 1))) { ok = true; break; } }
    m.set(k, ok); return ok;
  }
  life.leads = (q, d) => { const S = along(q.r); let i = 0; while (i < S.length - 2 && S[i + 1] < q.s) i++; return leads(q.r, d > 0 ? i : i + 1, d); };
  // no way back remembered any more: the last metres of its street, so that it can still make room
  life.behind = (c) => {
    if (!c.r) return; const L = along(c.r).at(-1), t = [], o = {}, side = lane(c) + (c.side ?? 0);
    for (let m = 9; m > 0; m -= 0.5) { const s = c.s - c.d * m, q = s - c.d * BASE; if (Math.min(s, q) < 0 || Math.max(s, q) > L) continue; const p = { r: c.r, d: c.d, s, side: c.side }; spot(c.r, s, c.d, side, o); p.fx = o.x; p.fz = o.z; spot(c.r, q, c.d, side, o); p.bx = o.x; p.bz = o.z; t.push(p); }
    if (t.length > 5) c.trail = t;
  };
  function exits(c, i) {
    const l = [], key = nodeKey(c.r.p[i * 2], c.r.p[i * 2 + 1]), ux = Math.sin(c.yaw), uz = Math.cos(c.yaw);
    for (const [r, j] of geo.nodes.get(key) ?? []) { if (r === c.r) continue; const n = r.p.length / 2; for (const d of [1, -1]) { const q = j + d; if (q < 0 || q >= n || !drivable(r, d)) continue; const x = r.p[q * 2] - r.p[j * 2], z = r.p[q * 2 + 1] - r.p[j * 2 + 1], t = (x * ux + z * uz) / (Math.hypot(x, z) || 1); if (t < -0.75) continue; l.push([r, j, d]); } } // nobody turns back on the spot
    const g = l.filter(([r, j, d]) => leads(r, j, d)), u = g.length ? g : l; return u.length ? u[Math.floor(Math.random() * u.length)] : null; // not into a dead end
  }
  // the place m metres further along its way
  const next = { r: null, d: 1, pick: 0 };
  function ahead(c, m, o) {
    const p = c.plan, side = (c.side ?? 0) + ((c.aside ?? 0) - (c.side ?? 0)) * Math.min(1, m / 6), left = p ? (p.at - c.s) * c.d : 1e9;
    if (m <= left || !p.to) return spot(c.r, c.s + c.d * m, c.d, lane(c) + side, o);
    const [r, j, d] = p.to; next.r = r; next.d = d; next.pick = c.pick; return spot(r, along(r)[j] + d * (m - left), d, lane(next), o);
  }
  // false: the street ends here
  function advance(c, ds, S) {
    const p = c.plan, L = S[S.length - 1]; c.s += ds * c.d;
    if (p && p.from === c.r && (c.s - p.at) * c.d >= 0) {
      if (p.to) { const [r, j, d] = p.to, over = Math.abs(c.s - p.at); c.r = r; c.d = d; c.s = along(r)[j] + d * (over + 0.01); c.plan = c.seen = undefined; return true; }
      if (p.end) { if (!c.r.one && c.r.w > 9) { c.d *= -1; c.s = clamp(p.at + c.d * 0.5, 0, L); c.plan = c.seen = undefined; return true; } c.s = p.at; return false; }
      c.plan = undefined;
    }
    if (c.s < 0 || c.s > L) { c.s = clamp(c.s, 0, L); return false; } return true;
  }
  // round what stands at the side or on the lane: how far to the side it keeps. Looked up four times a second
  function dodge(c, dt) {
    if ((c.eye = (c.eye ?? Math.random() * 0.25) - dt) < 0) {
      c.eye = 0.25; const at = lane(c); spot(c.r, c.s, c.d, at, b); let lo = -9, hi = 9; const half = geo.half(c.r, c.s), R = half - at - c.hw + 0.1, L = -half - at + c.hw - 0.1;
      const see = (q, loose) => {
        if (Math.abs(q.y - c.y) > 2.5) return; const dx = q.x - b.x, dz = q.z - b.z, f = dx * b.tx + dz * b.tz; if (f < -6 || f > (loose ? 12 : 6) + c.v * 1.3) return;
        const l = dz * b.tx - dx * b.tz, t = Math.abs(Math.sin(q.yaw) * b.tz - Math.cos(q.yaw) * b.tx), m = c.hw + q.hw * Math.sqrt(Math.max(0, 1 - t * t)) + q.hl * t + (loose ? 0.4 : 0.22); if (Math.abs(l) > m + 1.5) return;
        if (loose ? l + m > R || (l > 0 && l - m > L) : l > 0) hi = Math.min(hi, l - m); else lo = Math.max(lo, l + m);
      };
      for (const q of city.parkedNear(c.x + b.tx * 5, c.z + b.tz * 5, 13)) see(q, false);
      for (const q of cars) { // somebody comes the other way: both keep a little more to the right
        if (q === c || Math.abs(q.x - c.x) > 40 || Math.abs(q.z - c.z) > 40 || !level(q, c)) continue; const dx = q.x - b.x, dz = q.z - b.z, f = dx * b.tx + dz * b.tz; if (f < -5 || f > 9 + (c.v + q.v) * 1.4 || Math.sin(q.yaw) * b.tx + Math.cos(q.yaw) * b.tz > -0.8) continue;
        const l = dz * b.tx - dx * b.tz, m = c.hw + q.hw + 0.3; if (l < 0 && l > -m - 0.8) lo = Math.max(lo, Math.min(l + m, Math.max(0, R)));
      }
      for (const q of life.extra) if (q.v < 0.4 && !(q.driver && q.age < 3)) see(q, true);
      c.around = false; if (c.polite > 3 && !you_.car && Math.hypot(you_.x - c.x, you_.z - c.z) < 11) { you_.hw = you_.hl = 0.35; you_.yaw = 0; see(you_, true); c.around = Math.abs(clamp(0, lo, hi)) > 0.3; }
      c.aside = lo > hi ? (lo + hi) / 2 : clamp(0, lo, hi); c.tight = lo > hi + 0.5;
    }
    return (c.side = (c.side ?? 0) + clamp((c.aside ?? 0) - (c.side ?? 0), -1.1 * dt * Math.min(1, c.v), 1.1 * dt * Math.min(1, c.v)));
  }
  // the first thing on its way: { m: free metres, o: what, v: how fast that moves along }
  const close = [], you_ = {};
  function look(c) {
    const far = Math.min(low ? 18 : 22, 6 + c.v * 0.5 + (c.v * c.v) / 5), R = far + 9; close.length = 0;
    for (const l of [cars, solid.buses, life.extra]) for (const o of l) if (o !== c && o.hl && Math.abs(o.x - c.x) < R && Math.abs(o.z - c.z) < R && !(Math.abs((o.y ?? c.y) - c.y) > 3)) close.push(o);
    c.gap = 99; c.by = null; c.lead = 0; probe.y = c.y; probe.hw = c.hw + 0.14; if (!close.length) return;
    const front = c.hl - BASE / 2; ahead(c, 0.01, g); let yaw = Math.atan2(g.tx, g.tz); // from the front axle to the bumper
    for (let m = front; m < far + front; m += 1.5) {
      ahead(c, m, g); probe.x = g.x; probe.z = g.z; probe.yaw = yaw = Math.atan2(g.tx, g.tz);
      for (const o of close) { probe.hw = c.hw + (Math.cos((o.yaw ?? 0) - yaw) < -0.8 ? 0.02 : 0.14); if (!deep(probe, o)) continue; const lv = (o.v ?? 0) * Math.cos((o.yaw ?? 0) - yaw); c.gap = Math.max(0, m - front - 0.9); c.by = o; c.lead = Math.max(0, lv); return; }
    }
  }
  const inside = { car: true };
  return function drive(c, dt, P) {
    if (solid.riding && !P.car) { inside.x = P.x; inside.y = P.y; inside.z = P.z; P = inside; } // you sit in a bus: nobody on the road
    if (c.turned > 0) c.turned -= dt; you_.x = P.x; you_.z = P.z; you_.y = P.y ?? c.y; you_.car = P.car;
    if (c.back) { // back the way it came, slowly
      if (!P.car && Math.hypot(P.x - c.x, P.z - c.z) < c.hl + 2.2 && (P.x - c.x) * Math.sin(c.yaw) + (P.z - c.z) * Math.cos(c.yaw) < 0) { c.v = 0; c.brake = true; pose(c); return; } // not over you
      c.brake = true; c.v = 0; c.still = 0; const t = c.trail, o = t[t.length - 1]; if (!o || t.length < 2) { c.back = 0; c.rest = 2 + Math.random() * 3; return; }
      const l = Math.hypot(o.fx - c.fx, o.fz - c.fz), k = Math.min(1, (1.5 * dt) / (l || 0.01)); for (const q of ['fx', 'fz', 'bx', 'bz']) c[q] += (o[q] - c[q]) * k; c.r = o.r; c.d = o.d; c.s = o.s; c.side = o.side; c.plan = undefined; c.seen = undefined; if (k === 1) t.pop(); pose(c); return;
    }
    if (c.rest > 0) { c.rest -= dt; c.v = 0; c.brake = true; c.still = 0; c.by = null; pose(c); return; }
    const S = along(c.r), ux = Math.sin(c.yaw), uz = Math.cos(c.yaw), p = plan(c, S);
    let want = (SPEED[c.r.c] ?? 5) * c.calm;
    // slower before a bend or a turn
    ahead(c, 7, b); want *= clamp(0.25 + 0.75 * (b.tx * ux + b.tz * uz), 0.28, 1); if (p && (p.to || p.end) && Math.abs(p.at - c.s) < 9) want = Math.min(want, 5);
    if ((c.eyes = (c.eyes ?? 0) - dt) <= 0) { c.eyes = low ? 0.12 : 0.07; look(c); } else c.gap = Math.max(0, c.gap - Math.max(0, c.v - c.lead) * dt);
    if (c.fear > 0) { c.fear -= dt; want = Math.max(want, 13); } // somebody drives like mad here
    if (c.gap < 90) want = Math.min(want, c.gap < 1 ? Math.min(c.lead, Math.max(0, c.gap - 0.4)) : Math.sqrt(5.2 * (c.gap - 1) + c.lead * c.lead));
    const see = (x, z, len, wide) => { const ax = x - c.x, az = z - c.z, f = ax * ux + az * uz; return f > 0 && f < len && Math.abs(ax * uz - az * ux) < wide ? f : 0; };
    const you = P.car || Math.abs((P.y ?? c.y) - c.y) > 3 ? 0 : see(P.x, P.z, 11, 1.6);
    const long = (c.polite ?? 0) > 4; // waited long enough for somebody: people get out of the way, and it drives round you
    let who = 0; if (you) { const l = Math.abs((P.x - c.x) * uz - (P.z - c.z) * ux); if (!long || l < c.hw + 0.45) { want = Math.min(want, long && c.around ? (you - c.hl > 1.3 ? 1.2 : 0) : Math.max(0, you - 4.6) * 0.8); who = 1; } else want = Math.min(want, 1.6); }
    for (const q of people) { const f = Math.abs(q.x - c.x) < 9 && Math.abs(q.y - c.y) < 3 && see(q.x, q.z, 8, 1.15); if (f) { want = Math.min(want, Math.max(0, f - 4.2)); who = 1; if (long && !q.own && !q.flee && !q.down && !q.goto && f < 6) { q.stand = q.wait = 0; q.flee = { x: c.x, z: c.z, t: 1.6, v: 1.7 }; } } }
    c.polite = who && c.v < 1.3 ? (c.polite ?? 0) + dt : c.v > 2 ? 0 : c.polite;
    // traffic lights: stop at the line, and wait behind the others who wait
    c.red = false;
    if (geo.lights && !(c.fear > 0)) {
      const l = geo.lights.ahead(c.r, S, c.s, c.d, 34, (x, z) => geo.nodes.get(nodeKey(x, z)) ?? []), m = l ? l.m - 1.5 : 0;
      if (l && (geo.lights.stop(l.a, m, c.v, 3.5, 8) || (c.v < 1.5 && geo.lights.stop(l.a, l.m, 0, 1, 1)))) { want = Math.min(want, m < 0.25 ? 0 : Math.sqrt(5 * m)); c.red = m < 12; }
      if (!c.red && c.v < 3 && c.by?.red && c.gap < 8) c.red = true;
    }
    if (c.party?.stop) { want = 0; c.still = 0; }
    c.brake = want < c.v - 0.35 || c.v < 0.2;
    c.v += clamp(want - c.v, -9 * dt, 2.6 * dt);
    c.still = c.v < 0.3 && !c.red ? (c.still ?? 0) + dt : 0; if (who && c.still) c.still = Math.min(c.still, 1);
    c.jam = 0; if (c.party) c.still = 0;
    if (!advance(c, c.v * dt, S)) c.gone = true;
    spot(c.r, c.s, c.d, lane(c) + dodge(c, dt), a);
    if (c.tight && c.v < 0.5 && Math.hypot(P.x - c.x, P.z - c.z) > 60) c.gone = true; // no way through between the parked cars
    const e = 1 - Math.exp(-dt * (1.5 + c.v * 0.55)), px = c.fx, pz = c.fz;
    c.fx += (a.x - c.fx) * e; c.fz += (a.z - c.fz) * e;
    const m = Math.hypot(c.fx - px, c.fz - pz), lim = c.v * dt * 1.25; // a car that stands does not slide
    if (m > lim) { const k = lim / (m || 1); c.fx = px + (c.fx - px) * k; c.fz = pz + (c.fz - pz) * k; }
    // the back wheels follow the front ones
    const dx = c.fx - c.bx, dz = c.fz - c.bz, l = Math.hypot(dx, dz) || 1;
    c.bx = c.fx - (dx / l) * BASE; c.bz = c.fz - (dz / l) * BASE;
    pose(c);
  };
}
