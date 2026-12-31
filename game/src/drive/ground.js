// What the cars drive on and bump into: streets, bridges, houses, trees, poles, parked cars, traffic, people.
import { inPoly, DECK } from '../city/geo.js';
import { Body, specOf, wall, clash } from './physics.js';
import { CARS_ } from '../city/cars.js';

export function makeGround(w, on) {
  const { geo, city, life } = w;
  const deckAt = (q) => geo.level(q) + DECK;
  // the bridge under (or round) this place, if the car is on it and not below it
  function bridge(x, z, y) {
    let b = null;
    for (const q of geo.roadsAt(x, z)) if (q.r.bridge && q.r.drive && q.e < 1.2) { const d = deckAt(q); if (Math.abs(d - y) < 1.3 && (!b || q.e < b.e)) b = { ...q, d }; }
    return b;
  }
  const env = {
    floor(x, z, y, o) {
      const g = geo.foot(x, z, y, 1);
      if (g <= y + 0.8) return g;
      return g < y + 2.2 && geo.street(x, z).d < -0.4 ? y + 0.45 : y; // a terrace wall is not a ramp: hold() stops the car there. In a street the car climbs over it
    },
    road(x, z, y) { const s = geo.street(x, z); return s.p < 0.4 || bridge(x, z, y) ? 1 : 0; },
  };
  const spec = (k) => specOf(CARS_, k), body = (k, at) => Object.assign(new Body(spec(k), city.K[k].dim, at), { n: ++count, off: true });
  let count = 0;
  // points round the car, about every metre
  const rim = (o) => o.rim ??= (() => { const l = [], a = o.hw - 0.05, b = o.hl - 0.05, n = Math.ceil(o.hl * 1.7); for (let i = 0; i <= n; i++) { const f = -b + (2 * b * i) / n; l.push([f, a], [f, -a]); } l.push([b, 0], [-b, 0]); return l; })();
  const hurt = (o, v, x, z, what) => { if (v > 2.2) { if (v > 4) o.hurt = Math.min(1, o.hurt + (v * v) / (what === 'pole' ? 1500 : 1900)); on.crash?.(o, v, x, z, what); } };
  // out of everything that stands still
  function hold(o) {
    const si = Math.sin(o.yaw), co = Math.cos(o.yaw), R = Math.hypot(o.hw, o.hl);
    o.near = false; for (const q of geo.roadsAt(o.x, o.z)) if (q.r.bridge && q.e < 8) o.near = true;
    const up = o.near && bridge(o.x, o.z, o.y); o.up = up && up.d - geo.foot(o.x, o.z) > 0.9 ? up : null;
    if (o.up) { // the rails of the bridge
      for (const [f, l] of rim(o)) {
        const x = o.x + si * f + co * l, z = o.z + co * f - si * l; let e = 99, b = null;
        for (const q of geo.roadsAt(x, z)) { if (q.r.bridge ? Math.abs(deckAt(q) - o.y) < 1.6 : geo.foot(x, z) > o.y - 0.9) if (q.e < e) { e = q.e; b = q; } }
        if (b && e > -0.15) { const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 1; hurt(o, wall(o, x, z, dx / d, dz / d, Math.min(0.4, e + 0.15)), x, z, 'rail'); }
      }
    } else {
      const seen = new Set(); let close = false;
      for (const [a, b] of [[0, 0], [R, R], [R, -R], [-R, R], [-R, -R]]) for (const h of geo.buildingsAt(o.x + a, o.z + b)) if (!seen.has(h)) { seen.add(h); if (o.x > h.x0 - R && o.x < h.x1 + R && o.z > h.z0 - R && o.z < h.z1 + R) close = true; }
      if (close) {
        for (const [f, l] of rim(o)) {
          const x = o.x + si * f + co * l, z = o.z + co * f - si * l, [a, b] = geo.push(x, z, 0.06, true), d = Math.hypot(a - x, b - z);
          if (d > 0.001) hurt(o, wall(o, x, z, (a - x) / d, (b - z) / d, Math.min(d, 0.6)), x, z, 'house');
        }
        for (const h of seen) for (let i = 0; i < h.p.length; i += 2) { // corners of houses between two points of the car
          const dx = h.p[i] - o.x, dz = h.p[i + 1] - o.z, f = dx * si + dz * co, l = dx * co - dz * si, a = o.hl - Math.abs(f), b = o.hw - Math.abs(l);
          if (a > 0 && b > 0) { const s = b < a ? -Math.sign(l || 1) : 0, t = b < a ? 0 : -Math.sign(f || 1); hurt(o, wall(o, h.p[i], h.p[i + 1], si * t + co * s, co * t - si * s, Math.min(a, b, 0.5)), h.p[i], h.p[i + 1], 'house'); }
        }
      }
      // terrace walls: the ground in front is much higher
      for (const [f, l] of [[o.hl, 0.6], [o.hl, -0.6], [-o.hl, 0.6], [-o.hl, -0.6], [0, o.hw], [0, -o.hw]]) {
        const x = o.x + si * f + co * l, z = o.z + co * f - si * l; if (geo.foot(x, z, o.y, 1) - o.y - Math.sin(o.slope ?? 0) * f < (geo.street(x, z).d < -0.4 ? 2.2 : 0.75)) continue;
        const e = 0.4; let gx = geo.foot(x - e, z, o.y, 1) - geo.foot(x + e, z, o.y, 1), gz = geo.foot(x, z - e, o.y, 1) - geo.foot(x, z + e, o.y, 1), d = Math.hypot(gx, gz); if (d < 0.3) { gx = o.x - x; gz = o.z - z; d = Math.hypot(gx, gz) || 1; }
        hurt(o, wall(o, x, z, gx / d, gz / d, 0.12), x, z, 'house');
      }
    }
    // trunks and poles
    if (!o.up) for (const q of around(o)) if (q.r) {
      const dx = q.x - o.x, dz = q.z - o.z, f = dx * si + dz * co, l = dx * co - dz * si, cf = Math.max(-o.hl, Math.min(o.hl, f)), cl = Math.max(-o.hw, Math.min(o.hw, l)); let ef = f - cf, el = l - cl, d = Math.hypot(ef, el);
      if (d >= q.r) continue;
      let nf, nl, deep; if (d > 1e-4) { nf = -ef / d; nl = -el / d; deep = q.r - d; } else if (o.hl - Math.abs(f) < o.hw - Math.abs(l)) { nf = -Math.sign(f || 1); nl = 0; deep = o.hl - Math.abs(f) + q.r; } else { nf = 0; nl = -Math.sign(l || 1); deep = o.hw - Math.abs(l) + q.r; }
      hurt(o, wall(o, q.x, q.z, si * nf + co * nl, co * nf - si * nl, deep), q.x, q.z, 'pole');
    }
  }
  function around(o) {
    const s = new Set(), i = Math.floor(o.x / 4), j = Math.floor(o.z / 4);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of city.bins.get(city.bk(a, b)) ?? []) s.add(q);
    return s;
  }
  // a car of the city that is hit, stolen or stopped becomes a car with its own weight
  function loosen(c, parked) {
    if (parked) { if (!city.takeCar(c)) return null; } else life.take(c);
    const o = body(c.k, { x: c.x, y: c.y, z: c.z, yaw: c.yaw, tilt: parked ? -c.tilt : c.tilt, color: c.color, plate: c.plate, vx: parked ? 0 : Math.sin(c.yaw) * c.v, vz: parked ? 0 : Math.cos(c.yaw) * c.v });
    o.driver = !parked; o.age = 0; life.extra.push(o); return o;
  }
  // cars against cars. `strong`: bodies that move by themselves
  function hits(o) {
    for (const q of life.extra) if (q !== o && !(q.n < o.n && q.v > 0.3)) { const h = clash(o, q); if (h && h.v > 0.3) { q.sleep = 0; bang(o, q, h); } }
    if (o.v < 0.4) return;
    if (!o.up) for (const s of around(o)) if (s.car && Math.abs(s.car.y - o.y) < 1.7) { const c = s.car; if (!touch(o, c)) continue; const q = loosen(c, true); if (q) { const h = clash(o, q); if (h) bang(o, q, h); on.parked?.(o, q, h?.v ?? 0); } }
    for (const c of [...life.cars]) if (Math.abs(c.x - o.x) < 7 && Math.abs(c.z - o.z) < 7 && Math.abs(c.y - o.y) < 1.7 && touch(o, c)) { const q = loosen(c, false); if (q) { const h = clash(o, q); if (h) bang(o, q, h); on.traffic?.(o, q, h?.v ?? 0); } }
  }
  const bang = (o, q, h) => { if (h.v < 2.2) return; const e = (h.v * h.v) / 1900; if (h.v > 4) { o.hurt = Math.min(1, o.hurt + e * (q.mass / (o.mass + q.mass)) * 1.6); q.hurt = Math.min(1, q.hurt + e * (o.mass / (o.mass + q.mass)) * 1.6); } on.crash?.(o, h.v, h.x, h.z, 'car', q); };
  function touch(o, c) { // quick test of two boxes, without moving anything
    const dx = c.x - o.x, dz = c.z - o.z, A = [Math.sin(o.yaw), Math.cos(o.yaw)], B = [Math.sin(c.yaw), Math.cos(c.yaw)], P = [A[1], -A[0]], Q = [B[1], -B[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    for (const e of [A, P, B, Q]) if (Math.abs(dot(A, e)) * o.hl + Math.abs(dot(P, e)) * o.hw + Math.abs(dot(B, e)) * c.hl + Math.abs(dot(Q, e)) * c.hw - Math.abs(dx * e[0] + dz * e[1]) <= 0) return false;
    return true;
  }
  // buses, or other big things that somebody else drives: they do not give way
  function heavy(o) { for (const b of w.buses?.near ?? []) { if (b.hl === undefined || b.x === undefined || Math.abs((b.y ?? o.y) - o.y) > 2) continue; const q = { x: b.x, z: b.z, y: o.y, yaw: b.yaw ?? 0, hw: b.hw, hl: b.hl, vx: Math.sin(b.yaw ?? 0) * (b.v ?? 0), vz: Math.cos(b.yaw ?? 0) * (b.v ?? 0), w: 0, mass: 1e7, I: 1e9, hit() {} }, h = clash(o, q); if (h) hurt(o, h.v, h.x, h.z, 'car'); } }
  // people in front of the car
  function people(o) {
    if (o.v < 1.2) return; const si = Math.sin(o.yaw), co = Math.cos(o.yaw);
    for (const p of life.people) {
      const dx = p.x - o.x, dz = p.z - o.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || Math.abs(p.y - o.y) > 1.5) continue;
      const f = dx * si + dz * co, l = dx * co - dz * si; if (Math.abs(f) > o.hl + 0.25 || Math.abs(l) > o.hw + 0.22) continue;
      if (p.down) { if (p.down.t > 0.5) { const m = (Math.sign(l || 1) * (o.hw + 0.35) - l) * 0.3; [p.x, p.z] = city.push(p.x + co * m, p.z - si * m, 0.3); } continue; } // somebody lying there is pushed to the side, never driven over
      if (/-kid$/.test(p.w)) { const m = Math.sign(l || 1) * (o.hw + 0.7) - l; [p.x, p.z] = city.push(p.x + co * m, p.z - si * m, 0.3); p.stand = p.wait = 0; p.flee = { x: o.x, z: o.z, t: 6 }; continue; } // children always jump away in time
      const v = Math.abs(o.vx * si + o.vz * co), out = Math.sign(l || 1) * 1.6; life.knock(p, o.vx * 0.75 + co * out, o.vz * 0.75 - si * out, v > 9); o.vx *= 0.96; o.vz *= 0.96; on.person?.(o, p, v);
    }
  }
  // for cars that drive themselves: the way round everything in front. a: where it wants to go (angle from straight on). Returns [angle, free metres]
  const TRY = [0, 0.14, -0.14, 0.3, -0.3, 0.5, -0.5, 0.75, -0.75, 1.05, -1.05];
  function clear(o, a, len, skip) {
    const l = [], add = (q, hl, hw, v) => { if (q === o || q === skip) return; const dx = q.x - o.x, dz = q.z - o.z; if (Math.abs(dx) > len + 4 || Math.abs(dz) > len + 4) return; if (Math.abs((q.y ?? o.y) - o.y) > 3.5) return; if (!hl) { l.push([dx, dz, q.r + 0.15]); return; } const s = Math.sin(q.yaw), c = Math.cos(q.yaw), t = v ? 0.35 : 0; for (const k of [-1, 0, 1]) l.push([dx + s * k * (hl - hw) + s * (v ?? 0) * t, dz + c * k * (hl - hw) + c * (v ?? 0) * t, hw * 1.12]); };
    for (const q of life.cars) add(q, q.hl, q.hw, q.v); for (const q of life.extra) add(q, q.hl, q.hw, q.v); for (const q of w.buses?.near ?? []) if (q.hl) add(q, q.hl, q.hw, q.v);
    const done = new Set(); for (let i = -1; i <= Math.ceil(len / 4); i++) for (const j of [-1, 0, 1]) { const f = i * 4, e = j * 4, x = o.x + Math.sin(o.yaw) * f + Math.cos(o.yaw) * e, z = o.z + Math.cos(o.yaw) * f - Math.sin(o.yaw) * e; for (const q of city.bins.get(city.bk(Math.floor(x / 4), Math.floor(z / 4))) ?? []) if (!done.has(q)) { done.add(q); q.r ? add({ x: q.x, z: q.z, r: q.r }) : add({ x: q.x, z: q.z, yaw: Math.atan2(q.s, q.k) }, q.hl, q.hw); } }
    let best = [a, 0], low_ = 1e9; const A = Math.max(-1.1, Math.min(1.1, a));
    for (const t of TRY) {
      const b = Math.max(-1.2, Math.min(1.2, A + t)), h = o.yaw + b, s = Math.sin(h), c = Math.cos(h), fx = Math.sin(o.yaw) * o.a, fz = Math.cos(o.yaw) * o.a; let run = len;
      for (const [x, z, r] of l) { const dx = x - fx, dz = z - fz, f = dx * s + dz * c, e = Math.abs(dx * c - dz * s), R = r + o.hw + 0.18; if (f > -0.5 && e < R) run = Math.min(run, Math.max(0, f - Math.sqrt(R * R - e * e) - 0.6)); }
      if (!o.up) for (let d = 3; d < Math.min(run, 22); d += 3) if (geo.inside(o.x + fx + s * d, o.z + fz + c * d) || geo.foot(o.x + fx + s * d, o.z + fz + c * d, o.y, 1) - o.y > 1.2 + d * 0.3) { run = Math.max(0, d - 2.5); break; }
      const cost = Math.abs(t) * 0.9 + (1 - run / len) * 3.2 + Math.abs(b - (o.plan ?? b)) * 0.25; if (cost < low_) { low_ = cost; best = [b, run]; }
    }
    o.plan = best[0]; return best;
  }
  function move(o, dt, c) { o.step(dt, c, env); if (o.v > 0.05 || Math.abs(o.w) > 0.02 || !o.sleep) { hold(o); hits(o); heavy(o); people(o); } }
  return { env, body, spec, move, clear, loosen, bridge, around, inPoly };
}
