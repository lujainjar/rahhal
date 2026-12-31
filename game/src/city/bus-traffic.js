// Ordinary traffic round the buses. The cars of life.js know their streets, the lights and the people in front of them; this adds
//   more of them, all kinds, on the main streets round you        lanes: they leave the lane of the bus free
//   and a rule that holds in every picture: no car ever moves into another car or into a bus. Who would, waits.
//   const T = makeTraffic({ life, city, low })     T.step(dt, P, cam, buses) after both have moved, T.clear(bus) takes cars out of the way of a stuck bus
import * as T from 'three';
import { along } from './life.js';
import { colourOf, movingKind, newPlate } from './cars.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), KEEP = ['r', 'd', 's', 'fx', 'fz', 'bx', 'bz', 'x', 'z', 'y', 'yaw', 'tilt'];
// two boxes on the street: how deep they are inside each other, 0 when they are apart. m: metres of air round the first
export function deep(a, b, m = 0) {
  let least = 9; for (let i = 0; i < 4; i++) { const f = (i < 2 ? a.yaw : b.yaw) + (i & 1) * Math.PI / 2, ux = Math.sin(f), uz = Math.cos(f), as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), d = Math.abs(as * ux + ac * uz) * (a.hl + m) + Math.abs(ac * ux - as * uz) * (a.hw + m) + Math.abs(bs * ux + bc * uz) * b.hl + Math.abs(bc * ux - bs * uz) * b.hw - Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz); if (d <= 0) return 0; least = Math.min(least, d); } return least;
}
export function makeTraffic({ life, city, low }) {
  const { geo, K } = city, { cars } = life, WANT = low ? 15 : 42, RC = low ? 130 : 240, F = new T.Vector3(), a = {}, A = {}, B = {}, off = { hidden: 0 }; let tick = 0;
  // the lanes left of the bus on a wide one-way street, as a part of its width
  const lanes = (r, bus) => { const R = bus - 1.75, L = -r.w / 2 + 0.35, w = R - L; return w >= 4.4 ? [(L + w * 0.25) / r.w, (L + w * 0.75) / r.w] : [(L + R) / 2 / r.w, (L + R) / 2 / r.w]; };
  const laneOf = (c) => (c.r.one ? c.r.w * (c.r.w > 6.5 ? c.pick : 0) : c.r.w < 7.6 ? (c.r.w > 5.9 ? -0.62 * c.d : 0) : c.r.w > 9.4 ? c.r.w / 4 : Math.max(1, c.r.w / 2 - 3.05)); // as in life.js
  const keepLeft = (c, now) => { c.pick0 ??= c.pick; const o = c.r.bus ?? (now - (c.r.busT ?? -9) < 6 ? c.r.busNow : undefined); if (c.r.one && c.r.w > 8 && o > 0.8) c.pick = lanes(c.r, o)[c.pick0 > 0 ? 1 : 0]; else c.pick = c.pick0; };
  const fits = (x, z, y, r) => !cars.some((o) => Math.hypot(o.x - x, o.z - z) < r && Math.abs((o.y ?? y) - y) < 4) && !life.extra.some((o) => Math.hypot(o.x - x, o.z - z) < r) && !life.others.some((o) => Math.hypot(o.x - x, o.z - z) < r + 3) && !city.parkedNear(x, z, 9).some((q) => Math.hypot(q.x - x, q.z - z) < 3);
  function add(x, z) {
    const q = life.place(x, z, (r) => life.drivable(r, 1) && r.c !== 'living_street' && !geo.lane?.(r)); if (!q) return; const d = q.r.one || Math.random() < 0.5 ? 1 : -1; if (!life.drivable(q.r, d)) return;
    const k = movingKind(Math.random()), c = { ...q, d, pick: Math.random() < 0.5 ? -0.2 : 0.2, v: 5, hold: 0, k, calm: rnd(0.85, 1.1), color: colourOf(k, Math.random() * 1e3), plate: newPlate(), hw: K[k].dim.wide, hl: K[k].dim.long, jam: 0 }, S = along(c.r), L = S[S.length - 1]; if (c.s < 3 || c.s > L - 3) return;
    keepLeft(c, clock); life.spot(c.r, c.s, c.d, laneOf(c), a); const y = geo.ride(a.x, a.z, a.tx, a.tz); if (!fits(a.x, a.z, y, 10)) return;
    Object.assign(c, { fx: a.x, fz: a.z, bx: a.x - a.tx * 2.7, bz: a.z - a.tz * 2.7, tx: a.tx, tz: a.tz, x: a.x - a.tx * 1.35, z: a.z - a.tz * 1.35, yaw: Math.atan2(a.tx, a.tz) }); if (!c.r.bridge) c.y = y + 0.04; else c.y = geo.deck(c.r, c.s) + 0.03; c.tilt = 0; cars.push(c);
  }
  let clock = 0; const box = (o, q, m = 0) => { o.x = q.x + Math.sin(q.yaw) * m; o.z = q.z + Math.cos(q.yaw) * m; o.yaw = q.yaw; o.hl = q.hl ?? 2.3; o.hw = q.hw ?? 0.9; return o; };
  const api = {
    WANT, off,
    step(dt, P, cam, buses) {
      clock += dt;
      if ((tick -= dt) < 0) {
        tick = 0.25; cam.getWorldDirection(F); const hidden = (x, z) => { const ax = x - cam.position.x, az = z - cam.position.z, d = Math.hypot(ax, az); return life.fresh > 0 || d > RC * 0.62 || (d > 14 && ax * F.x + az * F.z < -5); };
        for (const b of buses) { let q = null; for (const o of geo.roadsAt(b.x, b.z)) if (o.r.drive && o.r.one && o.r.w > 8 && o.e < 0 && (!q || o.e < q.e)) q = o; if (q) { const l = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, tx = (q.s.bx - q.s.ax) / l, tz = (q.s.bz - q.s.az) / l; if (tx * Math.sin(b.yaw) + tz * Math.cos(b.yaw) > 0.9) { q.r.busNow = (q.x - b.x) * tz - (q.z - b.z) * tx; q.r.busT = clock; } } }
        for (let n = life.fresh > 0 ? 9 : 6; n-- && cars.length < WANT; ) { const f = Math.random() * 6.283, r = Math.sqrt(rnd(0.02, 1)) * RC, x = P.x + Math.sin(f) * r, z = P.z + Math.cos(f) * r; if (r > 16 && hidden(x, z)) add(x, z); }
      }
      const near = (p, q, r) => Math.abs(p.x - q.x) < r && Math.abs(p.z - q.z) < r && Math.abs((p.y ?? q.y) - (q.y ?? p.y)) < 2.6;
      // two ways that cross: whoever is farther from the crossing brakes in time
      for (let i = 0; i < cars.length; i++) {
        const p = cars[i]; keepLeft(p, clock); if (p.v < 0.6) continue;
        for (const l of [cars, buses]) for (let j = l === cars ? i + 1 : 0; j < l.length; j++) {
          const q = l[j]; if (!near(p, q, 22) || Math.abs(Math.sin(p.yaw - q.yaw)) < 0.3) continue; box(A, p); box(B, q); if (deep(A, B)) continue; let hit = 0;
          for (let t = 0.35; t < 2.2 && !hit; t += 0.3) { box(A, p, Math.max(p.v, 1.2) * t); box(B, q, (l === buses ? q.v : Math.max(q.v, 1.2)) * t); if (deep(A, B, 0.25)) hit = t; } if (!hit) continue;
          const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2, lose = l === buses || (q.v > 0.6 && Math.hypot(p.x - x, p.z - z) > Math.hypot(q.x - x, q.z - z)) ? p : q.v > 0.6 ? q : p; if (lose.red) continue; lose.v = Math.max(0, lose.v - (hit < 1 ? 10 : 6.5) * dt); lose.brake = true;
        }
      }
      // one after the other takes its step, if nobody stands there
      for (const c of cars) { if (!c.was) continue; const n = (c.now ??= {}); for (const k of KEEP) { n[k] = c[k]; c[k] = c.was[k]; } }
      for (const c of cars) {
        const w = c.was; box(A, c); if (w) for (const k of KEEP) c[k] = c.now[k]; box(B, c); let bad = 0;
        for (const l of [cars, buses, life.extra]) { for (const o of l) if (o !== c && near(c, o, l === buses ? 10 : 6.5)) { const O = o.hl ? o : box({}, o), d = deep(c, O, 0.12); if (d > 0 && (!w || d > deep(A, O, 0.12) + 1e-4)) { bad = 1; break; } } if (bad) break; }
        if (bad) { if (!w) { c.gone = true; continue; } for (const k of KEEP) c[k] = w[k]; c.v = 0; c.brake = true; } const s = (c.was ??= {}); for (const k of KEEP) s[k] = c[k];
      }
    },
    // the cars that hold up a bus for a long time turn off somewhere
    clear(b, far = 17) { const ux = Math.sin(b.yaw), uz = Math.cos(b.yaw); let n = 0; for (const c of cars) { const x = c.x - b.x, z = c.z - b.z, f = x * ux + z * uz; if (Math.abs((c.y ?? b.y) - b.y) < 3 && f > -b.hl - 1 && f < b.hl + far && Math.abs(x * uz - z * ux) < 2.6) { c.gone = true; n++; } } return n; },
  };
  return api;
}
