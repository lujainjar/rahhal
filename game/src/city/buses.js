// The real bus lines of Amman: the fast bus (BRT) and the city bus. The lines and stops are in public/bus/, made by tools/bus/.
// Every bus of the city is always on its way: far ones only as a number on their line, near ones with doors, wheels and passengers.
// The lane and the raised stations: bus-lane.js. The driver and the passengers: bus-people.js. The cars round them: bus-traffic.js. The camera inside: bus-camera.js
// For other parts of the game: world.buses.routes, .stops, .list (every bus: x, z, yaw, route), .riding, .board(), .leave(), .on(f), .sit(root, mover, who)
import * as T from 'three';
import { furniture, WHEEL, CUSHION } from './busshape.js';
import { busShapes, busMeshes } from './bus-model.js';
import { makeLanes } from './bus-lane.js';
import { makeFolk, sitOn, holdOn } from './bus-people.js';
import { makeTraffic } from './bus-traffic.js';
import { hash } from './geo.js';
import { clearWays, deep } from './solid.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RED = '#8e1029', BLUE = '#1c659f';
export async function makeBuses({ scene, city, life, low, base, loadModel, begun = Promise.resolve() }) {
  const { geo } = city, [data, stops, places, apart] = await Promise.all(['lines', 'stops', 'places', 'apart'].map((f) => fetch(`${base}bus/${f}.json`).then((r) => r.json())));
  const NEAR = low ? 170 : 330, FINE = low ? 32 : 60, tell = new Set(), say = (what, bus) => { for (const f of tell) f(what, bus); };

  /* ---------- the ways ---------- */
  const routes = data.routes, rows = []; let ways = 0;
  for (const r of routes) {
    const ar = r.ar.split(/\s*[/–]\s*/), en = r.en.split(' – ');
    r.ways.forEach((w, k) => {
      const n = w.p.length / 2, x = new Float32Array(n), z = new Float32Array(n), S = new Float32Array(n), V = new Float32Array(n), B = new Uint8Array(n);
      for (let i = 0, a = 0, b = 0; i < n; i++) { x[i] = (a += w.p[i * 2]) / 10; z[i] = (b += w.p[i * 2 + 1]) / 10; if (i) S[i] = S[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); }
      for (let q = 0; q < w.v.length; q += 2) for (let i = w.v[q]; i < (w.v[q + 2] ?? n); i++) { V[i] = (w.v[q + 1] % 100) / 2; B[i] = w.v[q + 1] >= 100 ? 1 : 0; }
      // slower where the way bends: look 8 m back and ahead
      for (let i = 1; i < n - 1; i++) { let a = i, b = i; while (a > 0 && S[i] - S[a] < 8) a--; while (b < n - 1 && S[b] - S[i] < 8) b++; const t = Math.abs(Math.atan2(Math.sin(Math.atan2(x[b] - x[i], z[b] - z[i]) - Math.atan2(x[i] - x[a], z[i] - z[a])), Math.cos(Math.atan2(x[b] - x[i], z[b] - z[i]) - Math.atan2(x[i] - x[a], z[i] - z[a])))); if (t > 0.08) V[i] = Math.min(V[i], Math.max(2.6, Math.sqrt(1.5 * (S[b] - S[a]) / 2 / t))); }
      for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 0.9 * (S[i + 1] - S[i]))); // brake in time
      const last = k ? 0 : ar.length - 1; // where it goes, for the sign
      w.lights = geo.lights?.way({ x, z, S, B }) ?? []; // the stop lines it passes: [metres, light]
      w.row = rows.push([r.no, ar[last], en[k ? 0 : en.length - 1]]) - 1; w.to = { ar: ar[last], en: en[k ? 0 : en.length - 1] };
      Object.assign(w, { x, z, S, V, B, len: S[n - 1], r, k }); delete w.p; delete w.v;
      // a little to the right where both directions lie on one line, so that two buses can pass: tools/bus/7-apart.mjs, one sample every 4 m
      w.tight = apart.tight.filter((q) => q[0] === ways).map((q) => q.slice(1)); for (const q of apart.move[ways++] ?? []) { w.off ??= new Int16Array((Math.floor(w.len / 4) + 3) * 2); w.off.set(q.slice(1, 1 + w.off.length - q[0] * 2), q[0] * 2); }
    });
  }
  // the place s metres along a way
  function at(w, s, o) {
    s = clamp(s, 0, w.len); let a = 0, b = w.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; w.S[m] <= s ? (a = m) : (b = m); }
    const l = w.S[b] - w.S[a] || 1, t = (s - w.S[a]) / l; o.x = w.x[a] + (w.x[b] - w.x[a]) * t; o.z = w.z[a] + (w.z[b] - w.z[a]) * t; o.v = w.V[a] + (w.V[b] - w.V[a]) * t; o.b = w.B[a]; if (w.off) { const k = Math.floor(s / 4), u = s / 4 - k, f = w.off, i = k * 2; if (f[i] || f[i + 1] || f[i + 2] || f[i + 3]) { o.x += (f[i] + (f[i + 2] - f[i]) * u) / 100; o.z += (f[i + 1] + (f[i + 3] - f[i + 1]) * u) / 100; } } return o;
  }

  { const o = {}; clearWays(city, routes.flatMap((r) => r.ways.map((w) => { if (!w.off) return w; const x = [], z = []; for (const s of w.S) { at(w, s, o); x.push(o.x); z.push(o.z); } return { x, z }; }))); } // no parked cars where a bus drives
  const lanes = makeLanes({ base, scene, geo, low, routes, stops, at }), folk = makeFolk({ scene, low, base, loadModel }), traffic = makeTraffic({ life, city, low });
  // nobody, the player or a walker, goes through the glass, the rails and the benches of a stop
  { const old = city.push; city.push = (x, z, r, ...more) => { const o = old.call(city, x, z, r, ...more), [a, b] = lanes.push(o[0], o[1], r ?? 0.3); o[0] = a; o[1] = b; return o; }; }

  /* ---------- the buses ---------- */
  const list = [], min = (t) => t.split(':').reduce((h, m) => h * 60 + +m, 0);
  const every = (r) => (r.t?.[0] > 1 ? ((min(r.t[2]) - min(r.t[1])) * 60) / (r.t[0] - 1) : 1200); // seconds between two buses
  for (const r of routes) r.every = Math.round(every(r) / 60);
  for (const r of routes) {
    const L = r.ways.reduce((s, w) => s + w.len, 0); if (!L) continue;
    const n = Math.max(1, Math.round(L / (r.brt ? 6.5 : 5.5) / every(r))); // as many as the real timetable of a working day needs
    for (let i = 0; i < n; i++) { let s = ((i + ((+r.no * 0.37) % 1)) * L) / n, k = 0; while (s > r.ways[k].len) s -= r.ways[k++].len; const w = r.ways[k]; list.push({ id: list.length, r, w, s, v: 6, hold: 0, door: 0, next: w.stops.findIndex((q) => q[0] > s), x: 0, z: 0, y: 0, yaw: 0, roll: 0, near: false, full: hash(list.length, 1) < 0.12 }); }
  }
  const a = {}, b = {}, near = [];
  function turnRound(c) { c.w = c.r.ways[(c.w.k + 1) % c.r.ways.length]; c.s = 0; c.next = c.w.stops.length ? 0 : -1; c.fresh = 1; }
  // is there room for the body of this bus at s metres on way w? For buses that come into sight or start their way back
  const room = {}, roomAt = (c, w, s) => { const f = base_(c).axles; at(w, Math.max(0, s + f[0]), a); at(w, Math.max(0, s + f[1]), b); if (s + f[1] < 0) { at(w, 6, a); at(w, 0, b); } const l = Math.hypot(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l, back = s + f[1] < 0 ? s : -f[1]; Object.assign(room, { x: b.x + ux * back, z: b.z + uz * back, yaw: Math.atan2(ux, uz), hl: base_(c).H + 0.5, hw: base_(c).W + 0.015 }); for (const o of list) if (o !== c && o.near && o.hl && Math.abs(o.x - room.x) < 16 && Math.abs(o.z - room.z) < 16 && deep(room, o)) return false; return true; };
  const nextStop = (c) => { const i = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); return i < 0 ? -1 : i; };
  function far(c, dt) {
    c.near = false;
    if (c.hold > 0) { c.hold -= dt; return; }
    at(c.w, c.s, a); c.v = Math.max(2.5, a.v * 0.85); const to = c.s + c.v * dt, q = c.w.stops[c.next];
    if (q && to >= q[0]) { c.s = q[0]; c.hold = 11; c.next = c.next + 1 < c.w.stops.length ? c.next + 1 : -1; } else c.s = to;
    if (c.s >= c.w.len - 0.5) turnRound(c); at(c.w, c.s, a); c.x = a.x; c.z = a.z;
  }
  const height = (o, c, ux, uz) => geo.ride(o.x, o.z, ux, uz, c.near && !c.fresh ? c.y : undefined, undefined, o.b) + 0.04;
  const base_ = (c) => (c.r.brt ? shapes.brt : shapes.city);
  function pose(c, dt) {
    const f = base_(c).axles, back = c.w.len < 20 ? 0 : 1, jumped = c.fresh || !c.near;
    at(c.w, c.s + f[0], a); at(c.w, c.s + f[1], b);
    if (c.s + f[1] < 0) { at(c.w, 6, a); at(c.w, 0, b); const l = Math.hypot(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l; at(c.w, 0, b); a.x = b.x + ux * (c.s + f[0]); a.z = b.z + uz * (c.s + f[0]); b.x += ux * (c.s + f[1]); b.z += uz * (c.s + f[1]); }
    if (c.s + f[0] > c.w.len && back) { const w = c.w, n = w.S.length - 1; at(w, w.len - 6, a); const l = Math.hypot(w.x[n] - a.x, w.z[n] - a.z) || 1, e = c.s + f[0] - w.len; a.x = w.x[n] + ((w.x[n] - a.x) / l) * e; a.z = w.z[n] + ((w.z[n] - a.z) / l) * e; }
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1, ya = height(a, c, (a.x - b.x) / l, (a.z - b.z) / l), yb = height(b, c, (a.x - b.x) / l, (a.z - b.z) / l), k = !c.near || c.fresh ? 1 : Math.min(1, dt * 7), yaw = Math.atan2(a.x - b.x, a.z - b.z), W = f[0] - f[1], m = -f[1] / W;
    c.near = true; c.fresh = 0; c.px = c.x; c.pz = c.z;
    c.x = b.x + (a.x - b.x) * m; c.z = b.z + (a.z - b.z) * m; const y = yb + (ya - yb) * m, t = Math.atan2(ya - yb, l);
    c.y = c.y0 = k === 1 ? y : c.y0 + (y - c.y0) * k; c.tilt = k === 1 ? t : c.tilt + (t - c.tilt) * k;
    let d = yaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.steer = k === 1 ? 0 : clamp((c.steer ?? 0) + (clamp((d / Math.max(0.02, c.v * dt)) * W, -0.7, 0.7) - (c.steer ?? 0)) * Math.min(1, dt * 5), -0.7, 0.7);
    c.dyaw = k === 1 ? 0 : d; c.yaw = yaw; c.roll += (c.v * dt) / WHEEL; if (jumped && (c.jam ?? 0) > 9) for (const o of near) if (o !== c && o !== api.riding && o.x && deep(o, c, 3)) { o.s = Math.max(0, o.s - 50); o.fresh = 1; o.next = nextStop(o); o.hold = 0; } // the bus of the story needs the place
    if (jumped) traffic.clear({ x: c.x, z: c.z, y: c.y, yaw, hl: base_(c).H }, 5);
  }
  const gates = []; let clock = 0;
  const path = [], was = {}, keep = (c) => { was.x = c.x; was.z = c.z; was.y = c.y; was.yaw = c.yaw; was.hl = c.hl; was.hw = c.hw; return was; };
  function drive(c, dt, P) {
    c.by = null;
    if (c.back > 0 && c.back0 !== c.back) { for (const [from, to] of c.w.tight) if (c.s + base_(c).H > from && c.s < to + 20) c.back = Math.max(c.back, c.s + base_(c).H - from + 6); } // out of the narrow piece
    if (c.back > 0 && P && api.riding !== c && Math.hypot(P.x - c.x, P.z - c.z) < c.hl + 3 && (P.x - c.x) * Math.sin(c.yaw) + (P.z - c.z) * Math.cos(c.yaw) < 0) { c.v = 0; return pose(c, dt); } // not over you
    if (c.back > 0) { // two that block each other: this one goes back a few metres and lets the other pass
      const s0 = c.s, w = keep(c); c.back -= 1.4 * dt; c.s = Math.max(0, c.s - 1.4 * dt); c.v = 0; c.stuck = c.still = 0; pose(c, dt); const q = life.solid.worse(c, w, 0.04); if (q || c.s <= 0) { c.s = s0; pose(c, 0); c.back = 0; } if (!(c.back > 0)) { c.back = 0; c.rest = 6; } c.back0 = c.back; return;
    }
    if (c.rest > 0) { c.rest -= dt; c.v = 0; c.still = 0; return pose(c, dt); }
    at(c.w, c.s, a); let want = a.v, stopAt = null;
    const ux = Math.sin(c.yaw), uz = Math.cos(c.yaw), H = base_(c).H, q = c.w.stops[c.next];
    if (q) stopAt = q[0]; if (c.pull !== undefined && (stopAt === null || c.pull < stopAt - 30)) stopAt = c.pull;
    if (c.hold > 0) {
      c.hold -= dt; c.v = 0; c.door = clamp(c.door + dt * (c.hold > 1.3 ? 0.9 : -1), 0, 1);
      if (c.hold <= 0) { if (c.door > 0) { c.hold = 0.2; } else { c.pull = undefined; c.next = nextStop(c); say('go', c); } }
      if (P && c.hold > 0 && c.hold < 2 && api.riding !== c && inWay(c, P)) c.hold = 2; // never on top of you
      return pose(c, dt);
    }
    if (stopAt !== null) { const d = stopAt - c.s; if (d < 0.35) { c.hold = c.pull !== undefined ? 9 : 10; c.at = c.pull === undefined || !q ? c.w.stops[c.next]?.[1] : (Math.abs(q[0] - c.s) < 3 ? q[1] : undefined); if (q && Math.abs(q[0] - c.s) < 3) c.at = q[1]; c.v = 0; arrive(c); say('stop', c); return pose(c, dt); } want = Math.min(want, Math.sqrt(2 * 1.0 * Math.max(0.02, d))); }
    let block = 0;
    const see = (x, z, len, wide, r) => { const ax = x - c.x, az = z - c.z, f = ax * ux + az * uz - H - r; if (f > -1.5 && f < len && Math.abs(ax * uz - az * ux) < wide) { want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, f - 1.6))); block = 1; } };
    // stuck for a while: the cars in front turn off, and a car that somebody left on the road is pushed aside slowly
    const long = c.stuck ?? 0, hurry = (c.jam ?? 0) > 9, shove = long > (hurry ? 5 : 14); if (long > (hurry ? 4 : 9)) traffic.clear(c);
    { // what is on its way: the place it will take up, two metres after two metres, also round a bend
      let n = 0, best = 1e9; const far = Math.min(26, (c.v * c.v) / 3 + 7); for (const l of [life.cars, near, life.extra]) for (const o of l) { if (o === c || !o.hl || (l === near && (!o.near || (o.v > 1 && o.id > c.id))) || (l === life.extra && shove && o.v < 1) || Math.abs(o.y - c.y) > 3 || Math.hypot(o.x - c.x, o.z - c.z) > H + far + 8) continue;
        if (!n) for (let d = 0; d <= far; d += 2, n++) { const p = (path[n] ??= { hl: 1.1 }); p.hw = c.hw + 0.07; at(c.w, c.s + H + d - 2, a); at(c.w, c.s + H + d, b); if (Math.hypot(b.x - a.x, b.z - a.z) > 0.5) { p.yaw = Math.atan2(b.x - a.x, b.z - a.z); p.x = b.x; p.z = b.z; } else { p.yaw = c.yaw; p.x = c.x + ux * (H + d); p.z = c.z + uz * (H + d); } }
        for (let i = 0; i < n; i++) if (deep(path[i], o)) { if (i < best) { best = i; c.by = o; } want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, i * 2 - 1.6))); block = 1; break; } } }
    for (const p of life.people) if (Math.abs(p.x - c.x) < 22 && Math.abs(p.y - c.y) < 3 && !p.goto) { see(p.x, p.z, 12, 1.5, 0.3);
      if (long > 3 && !p.flee && !p.down) { const ax = p.x - c.x, az = p.z - c.z, f = ax * ux + az * uz, e = ax * uz - az * ux; if (f > H - 1 && f < H + 5 && Math.abs(e) < 1.6) { const g = e < 0 ? 0.5 : -0.5; p.stand = p.wait = 0; p.flee = { x: c.x + ux * f + uz * (e + g), z: c.z + uz * f - ux * (e + g), t: 1.8, v: 1.7 }; } } } // it has waited: people step aside
    if (P && api.riding !== c) see(P.x, P.z, 16, lanes.foot(P.x, P.z) === null ? 1.6 : 1.34, 0.4); // on a station you may stand close to the edge
    if (shove) { if (!block && !life.extra.some((o) => o.hl && !(o.v > 1) && Math.abs(o.y - c.y) < 3 && Math.hypot(o.x - c.x, o.z - c.z) < H + o.hl + 3)) c.stuck = c.jam = 0; else want = Math.min(want, 1.2); } // the way is free again: normal speed
    // a piece where two buses cannot pass: only one direction at a time, and nobody waits there for ever
    c.queue = 0; for (const [from, to, n] of c.w.tight) { if (c.s - H > to || from - c.s - H > 30) continue; const g = (gates[n] ??= { k: null, in: new Map(), ask: null, t: 0 });
      const m = from - c.s - H - 5; if (g.in.has(c) || m < -3) { g.in.set(c, clock); break; } let others = 0; for (const [o, t] of g.in) if (clock - t > 0.5 || !o.near) g.in.delete(o); else if (Math.cos(o.yaw - c.yaw) < 0) others++;
      const ask = g.ask && clock - g.t < 0.5 && Math.cos(g.ask.yaw - c.yaw) < 0 && g.ask.queued > 15; if (!others && !(ask && g.in.size)) { if (m < 14) g.in.set(c, clock); } else { want = Math.min(want, m < 0.3 ? 0 : Math.sqrt(2 * m)); c.queue = 1; if (!g.ask || clock - g.t > 0.5 || (c.queued ?? 0) >= (g.ask.queued ?? 0)) { g.ask = c; g.t = clock; } } break; }
    c.queued = c.queue ? (c.queued ?? 0) + dt : 0;
    c.red = false; // traffic lights
    for (const [s, a] of c.w.lights) { const m = s - c.s - H - 0.7; if (m < -0.6) continue; if (m > 45) break; if (geo.lights.stop(a, m, c.v, 2.8, 4)) { want = Math.min(want, m < 0.2 ? 0 : Math.sqrt(2.4 * m)); c.red = m < 14; } break; }
    if (!c.red && c.v < 3) for (const l of [life.cars, near]) for (const o of l) if (o !== c && o.red) { const ax = o.x - c.x, az = o.z - c.z, f = ax * ux + az * uz; if (f > 0 && f < H + 12 && Math.abs(ax * uz - az * ux) < 1.95) c.red = true; }
    c.jam = c.red ? 0 : c.v < 0.3 && block ? (c.jam ?? 0) + dt : c.v > 2 ? 0 : c.jam;
    c.stuck = c.red ? 0 : c.v < 0.3 && block ? (c.stuck ?? 0) + dt : c.v > 2 ? 0 : c.stuck ?? 0;
    c.still = c.v < 0.3 && !c.red ? (c.still ?? 0) + dt : 0;
    c.v = Math.max(0, c.v + clamp(want - c.v, -4.5 * dt, 1.15 * dt)); const s0 = c.s, w0 = c.w, w = keep(c); c.s += c.v * dt; c.door = 0;
    if (c.s >= c.w.len - 0.6) { if (api.riding === c) { c.hold = 9; c.end = 1; say('end', c); api.leave(); } else if (roomAt(c, c.r.ways[(c.w.k + 1) % c.r.ways.length], 0)) turnRound(c); else { c.s = s0; c.v = 0; } }
    pose(c, dt); if (c.w === w0 && c.s > s0 && c.s - s0 < 2) { const q = life.solid.worse(c, w, 0.04); if (q && !(shove && q.mass && q.v < 2)) { c.s = s0; c.v = 0; c.by = q; c.stuck = (c.stuck ?? 0) + dt; pose(c, 0); } } // never into another vehicle: solid.js
  }
  const inWay = (c, P) => { const dx = P.x - c.x, dz = P.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = dx * s + dz * k, e = dx * k - dz * s; return Math.abs(e) < (lanes.foot(P.x, P.z) === null ? 1.7 : 1.34) && f > 0 && f < base_(c).H + 2.5; };
  const local = (c, x, y, z) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return [c.x + x * k + z * s, c.y + y - z * Math.sin(c.tilt) * -1, c.z - x * s + z * k]; };

  /* ---------- people who wait ---------- */
  const waiting = new Map();
  function arrive(c) { // those who wait here get in
    const D = base_(c).doors; for (const [k, l] of waiting) { const q = stops[k]; if (Math.hypot(q.x - c.x, q.z - c.z) > 16) continue; l.forEach((p, i) => { if (p.gone) return; const d = D[i % Math.min(2, D.length)], t = local(c, -1.0, 0.4, (d[0] + d[1]) / 2); setTimeout(() => (p.goto = [t[0], t[2], t[1]]), 1300 + i * 700); }); waiting.delete(k); q.empty = 25; }
  }
  function crowd(P, dt) {
    for (const q of close) if (q.empty > 0) q.empty -= dt;
    if (!life.ready) return;
    for (const [k, l] of waiting) if (Math.hypot(stops[k].x - P.x, stops[k].z - P.z) > 90 || l.every((p) => p.gone)) { for (const p of l) if (!p.goto) p.gone = true; waiting.delete(k); }
    for (const q of close) if (q.w && q.kind !== 'pole' && !waiting.has(q.i) && !(q.empty > 0) && q.routes.length) {
      const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > (low ? 45 : 75) || (d < 14 && !life.fresh)) continue;
      if (q.h && !lanes.live.has(q)) continue; // beside the bench and before it, never in it: u is towards the road
      const l = [], n = low ? 1 : 2 + (q.i % 2); for (let i = 0; i < n; i++) { const v = q.h ? (i - 1) * 1.7 + 0.6 : (i - 0.8) * 1.1, u = 0.36, t = q.h ? lanes.beside(q, v, Math.min(1.5, q.w * 2 - 1.1)) : [q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c]; const p = life.wait(t[0], t[1], q.t + Math.PI / 2, 1e6); if (p) l.push(p); }
      if (l.length) waiting.set(q.i, l); else q.empty = 4;
    }
  }

  /* ---------- drawing ---------- */
  const shapes = busShapes(places), night = { value: 0, lamps: [] }, dull = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    clear = new T.MeshStandardMaterial({ color: '#b9d0d2', roughness: 0.06, transparent: true, opacity: 0.28, depthWrite: false });
  const inst = (g, m, n, sh = true) => { const q = new T.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.castShadow = sh; q.receiveShadow = true; scene.add(q); return q; };
  const F = low ? 3 : 8, A = low ? 14 : 40, I = {};
  // the models come while the city is still being built: the first bus of a kind shows when its file is there
  for (const k of ['brt', 'city']) begun.then(() => busMeshes(base, k, { low, night, ...shapes[k] })).then((m) => {
    const all = (l, n, sh = false) => l.map(([g, mt]) => { const q = inst(g, mt, n, sh && !mt.transparent && !mt.emissiveMap); if (mt.transparent) q.renderOrder = 3; return q; }), D = F * shapes[k].doors.length;
    const cast = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    // the shadow of a bus comes from its light version; only the bus you sit in throws its own, with the sun through the windows. mid: the outside with a simple inside, when the model has one
    I[k] = { mine: all(m.body, 1, true), body: all(m.body, F), mid: m.mid ? all(m.mid, F) : null, shade: all([[m.far[0][0], cast]], F, true), glass: all(m.glass, F), leafA: all(m.leafA, D), leafB: all(m.leafB, D), paneA: all(m.paneA, D), paneB: all(m.paneB, D), wheel: all(m.wheel, (F + A) * 4), far: all(m.far, A, true), steer: all(m.steer, F) };
  }).catch((e) => console.error('bus model', k, e));
  const drawn = () => [signs, ...Object.values(I).flatMap((o) => Object.values(o).flat().filter(Boolean))], more = (l, m) => { for (const q of l) if (q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, m); };
  // the signs: one picture with a line of text for every way, in amber like the real ones
  const SW = 384, SH = 58, cv = document.createElement('canvas'); const fit = low ? 0.5 : 1; cv.width = SW * fit; cv.height = SH * rows.length * fit;
  { const g = cv.getContext('2d'), all = SH * rows.length; g.scale(fit, fit); g.fillStyle = '#060504'; g.fillRect(0, 0, SW, all); g.fillStyle = '#ffa51f'; g.textBaseline = 'middle'; rows.forEach(([no, ar], i) => { const y = (i + 0.55) * SH; g.font = '800 48px Tajawal, sans-serif'; g.textAlign = 'right'; g.direction = 'ltr'; g.fillText(no, SW - 10, y); const w = g.measureText(no).width; g.font = '800 42px Tajawal, sans-serif'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText(ar, (SW - 22 - w) / 2, y, SW - 44 - w); }); g.fillStyle = '#0604048c'; if (!low) for (let y = 0; y < all; y += 3) g.fillRect(0, y, SW, 1); }
  const led = new T.CanvasTexture(cv); led.colorSpace = T.SRGBColorSpace; led.anisotropy = 8; led.generateMipmaps = !low; if (low) led.minFilter = T.LinearFilter;
  const signG = (() => { const g = new T.PlaneGeometry(1, 0.24); return g; })(), signM = new T.MeshBasicMaterial({ map: led, toneMapped: false }), signN = (F + A) * 3, signs = inst(signG, signM, signN, false), row = new T.InstancedBufferAttribute(new Float32Array(signN), 1); signG.setAttribute('row', row); signs.receiveShadow = false;
  signM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float row;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y=1.-(row+1.-uv.y)/${rows.length.toFixed(1)};`); };

  const G = furniture(), few = (g, m, n, sh) => inst(g, m, n, sh), n0 = low ? 26 : 60, X = { slab: few(G.slab, dull, n0), shelter: few(G.shelter, dull, n0), top: few(G.top, dull, n0), pane: few(G.pane, clear, n0, false), pole: few(G.pole, dull, n0) };
  // name boards of the stops near you
  const boards = Array.from({ length: low ? 4 : 8 }, () => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.BoxGeometry(1.12, 0.7, 0.1), new T.MeshStandardMaterial({ map: t, roughness: 0.5, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12 })); m.castShadow = true; m.visible = false; scene.add(m); return { m, c, t, q: null }; });
  stops.forEach((q, i) => { q.i = i; if (q.w) { q.s = Math.sin(q.t); q.c = Math.cos(q.t); } });
  const byNo = new Map(routes.map((r) => [r.no, r]));
  function write(b, q) {
    b.q = q; const g = b.c.getContext('2d'), col = q.brt ? RED : BLUE; g.fillStyle = col; g.fillRect(0, 0, 512, 320); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl'; g.font = '800 58px Tajawal, sans-serif'; g.fillText(q.ar || 'موقف باص', 256, 72, 480); g.direction = 'ltr'; g.font = '700 32px Changa, sans-serif'; g.fillText(q.en || 'Bus stop', 256, 136, 480);
    const l = q.routes.slice(0, 12); g.font = '800 34px Changa, sans-serif'; g.fillStyle = '#f7f3ea'; g.fillRect(0, 180, 512, 140); const w = Math.min(84, 480 / Math.max(1, Math.min(6, l.length)));
    l.forEach((no, i) => { const y = l.length > 6 ? 216 + Math.floor(i / 6) * 62 : 250, n = l.length > 6 ? (i < 6 ? 6 : l.length - 6) : l.length, x = 256 + ((i % 6) - (n - 1) / 2) * w; g.fillStyle = byNo.get(no).brt ? RED : BLUE; g.beginPath(); g.roundRect(x - w / 2 + 4, y - 24, w - 8, 48, 10); g.fill(); g.fillStyle = '#fff'; g.fillText(no, x, y + 2, w - 16); });
    b.t.needsUpdate = true;
  }
  const M = new T.Matrix4(), M2 = new T.Matrix4(), M3 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), U = new T.Vector3(1, 1, 1), col = new T.Vector3();
  const put = (m, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => { if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), col.set(sx, sy, sz))); };
  let close = [], spotX = 1e9, spotZ = 0;
  // the small roof over you turns to glass when the camera looks down on it (the big ones: bus-lane.js)
  const lid = new T.Mesh(G.top, Object.assign(dull.clone(), { transparent: true, opacity: 0.13, depthWrite: false })); lid.visible = false; lid.renderOrder = 4; scene.add(lid); let under = null;
  function seeThrough(P, cam) {
    let hit = null; const hy = P.y + 1.5, cy = cam.position.y; if (cy > hy) for (const q of close) { if (q.kind !== 'shelter' || q.h || Math.abs(q.x - P.x) > 12 || Math.abs(q.z - P.z) > 12) continue; const t = (q.y + 2.5 - hy) / (cy - hy); if (!(t > 0 && t < 1)) continue; const x = P.x + (cam.position.x - P.x) * t - q.x, z = P.z + (cam.position.z - P.z) * t - q.z; if (Math.abs(x * q.c - z * q.s - 0.1) < 1.1 && Math.abs(x * q.s + z * q.c) < 2.3) hit = q; }
    if (hit === under) return; const show = (q, on) => { if (q && close.includes(q) && q.lid !== undefined) { X.top.setMatrixAt(q.lid, M.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(E.set(0, q.t, 0)), col.setScalar(on ? 1 : 0))); X.top.instanceMatrix.needsUpdate = true; } };
    show(under, true); show(hit, false); under = hit; lid.visible = !!hit; if (hit) { lid.position.set(hit.x, hit.y, hit.z); lid.rotation.y = hit.t; }
  }
  function placeStops(P) {
    spotX = P.x; spotZ = P.z; const R = low ? 240 : 480; close = stops.filter((q) => Math.hypot(q.x - P.x, q.z - P.z) < R).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, n0);
    for (const k in X) X[k].count = 0; lanes.extra.length = 0; under = null; lid.visible = false;
    for (const q of close) {
      if (!q.w || q.h) continue; const { s, c } = q, off = (u, v) => [q.x + u * c + v * s, q.z - u * s + v * c]; // u: to the left, towards the road; v: along
      if (q.kind === 'pole') { put(X.pole, q.x, q.lo, q.z, q.t); continue; }
      put(X.slab, q.x, q.y, q.z, q.t, q.w * 2, q.y - q.lo + 0.45, q.d * 2);
      put(X.shelter, q.x, q.y, q.z, q.t); q.lid = X.top.count; put(X.top, q.x, q.y, q.z, q.t); put(X.pane, q.x, q.y, q.z, q.t); const e = off(0.35, q.d - 0.12); put(X.pole, e[0], q.y, e[1], q.t);
      for (const [u, v0, v1, w] of [[-0.6, -1.9, 1.9, 0.08], [-0.3, -1.35, 0.65, 0.2]]) lanes.extra.push([...off(u, v0), ...off(u, v1), w]); // the glass and the bench
    }
    for (const k in X) { X[k].visible = X[k].count > 0; X[k].instanceMatrix.needsUpdate = true; }
    lanes.near(P, close); const l = close.filter((q) => q.w && !q.h).slice(0, boards.length);
    for (const b of boards) if (b.q && !l.includes(b.q)) { b.q = null; b.m.visible = false; }
    for (const q of l) if (!boards.some((b) => b.q === q)) { const b = boards.find((b) => !b.q); write(b, q); const [u, v] = q.kind === 'pole' ? [0, 0] : [0.35, q.d - 0.12]; b.m.position.set(q.x + u * q.c + v * q.s, (q.kind === 'pole' ? q.lo : q.y) + 2.65, q.z - u * q.s + v * q.c); b.m.rotation.y = q.t; b.m.visible = true; }
  }
  // people can stand on the stations
  geo.raised = (x, z) => { const y = lanes.foot(x, z); if (y !== null) return y; for (const q of close) if (q.kind === 'shelter' && Math.abs(x - q.x) < 15 && Math.abs(z - q.z) < 15) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.c - dz * q.s) < q.w && Math.abs(dx * q.s + dz * q.c) < q.d) return q.y; } return null; };
  const SIGNS = [[1.75, 1.15], [1.3, 0.85], [1.2, 0.8]]; // front, side, back: width in metres, and how high
  const boxed = low ? 1 : 2; // so many buses have real people in them, not figures
  function draw(cam, dt) {
    folk.begin(dt); let real = 0;
    for (const m of drawn()) m.count = 0;
    near.sort((p, q) => (q === api.riding) - (p === api.riding) || Math.hypot(p.x - cam.position.x, p.z - cam.position.z) - Math.hypot(q.x - cam.position.x, q.z - cam.position.z));
    for (const c of near) {
      const k = c.r.brt ? 'brt' : 'city', o = I[k], s = shapes[k]; if (!o) continue; const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z), fine = (d < FINE || api.riding === c) && o.glass[0].count < F;
      M2.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(-c.tilt, c.yaw, 0, 'YXZ')), U);
      if (fine) {
        folk.draw(c, s, M2, (api.riding === c || d < (low ? 18 : 30)) && real++ < boxed);
        if (api.riding === c) more(o.mine, M2); else { more(o.mid && d > (low ? 9 : 22) ? o.mid : o.body, M2); more(o.shade, M2); } more(o.glass, M2);
        more(o.steer, M3.compose(V.set(s.steer.x, s.steer.y, s.steer.z), Q.setFromEuler(E.set(s.steer.tilt, 0, -(c.steer ?? 0) * 0.5, 'XYZ')), U).premultiply(M2)); // the hands stay on it: it turns only a little
        for (const [z0, z1] of s.doors) for (const g of ['A', 'B']) { // two leaves for each door: out a little, then to the side
          const e = c.door * c.door * (3 - 2 * c.door), w = ((z1 - z0) / 2) * 0.92 * e; M3.makeTranslation(s.doorX + 0.03 - Math.min(1, e * 3) * 0.08, 0, g === 'A' ? z0 - w : z1 + w).premultiply(M2); more(o['leaf' + g], M3); more(o['pane' + g], M3); }
      } else if (o.far[0].count < A) more(o.far, M2); else continue;
      if (d < 160) s.axles.forEach((z, i) => { for (const x of [-s.wheelX, s.wheelX]) more(o.wheel, M3.compose(V.set(x, WHEEL, z), Q.setFromEuler(E.set(c.roll, i ? 0 : c.steer ?? 0, 0, 'YXZ')), U).premultiply(M2)); });
      if (d < 200) s.signs.forEach((q, i) => { if (signs.count >= signN) return; row.array[signs.count] = c.w.row; const [w, h] = SIGNS[i]; M3.compose(V.set(q.x + Math.sin(q.yaw) * 0.006, q.y, q.z + Math.cos(q.yaw) * 0.006), Q.setFromEuler(E.set(0, q.yaw, 0)), col.set(w, h, 1)).premultiply(M2); signs.setMatrixAt(signs.count++, M3); });
    }
    for (const m of drawn()) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } row.needsUpdate = true; folk.end();
  }

  /* ---------- the player and a friend inside ---------- */
  const N0 = new T.Matrix4(), N1 = new T.Matrix4(), riders = [], AT = new T.Vector3(), POLE0 = new T.Vector3(), POLE1 = new T.Vector3(), QT = new T.Quaternion();
  const frameOf = (c, m) => m.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(-c.tilt, c.yaw, 0, 'YXZ')), U);
  // two seats side by side, the window for the player; in a full bus two places at a pole: [x, y, z, the way they look]
  function spotOf(c, who) { const s = base_(c); if (!c.full) { const q = s.pair[who === 'me' ? 0 : 1]; return [q.x, q.y, q.z, 0]; } const q = s.stand[who]; return [q.x, q.y, q.z, q.yaw]; }

  /* ---------- every picture ---------- */
  let turn = 0, tick = 0;
  const pseudo = [];
  const api = {
    routes, stops, list, near, lanes, folk, traffic, shapes, riding: null, credit: data.about, at, get close() { return close; },
    on(f) { tell.add(f); return () => tell.delete(f); },
    set night(v) { night.value = v; for (const m of night.lamps) m.emissiveIntensity = 0.35 + v * 1.4; for (const b of boards) b.m.material.emissiveIntensity = 0.12 + v * 0.75; lanes.dark = v; },
    update(dt, P, cam, show = true) {
      // far buses take turns: an eighth of them in every picture
      turn = (turn + 1) % 8; near.length = 0; const R = NEAR;
      for (const c of list) { const d = Math.hypot(c.x - P.x, c.z - P.z); c.hl = base_(c).H; c.hw = base_(c).W + 0.015; if (show && (d < R || api.riding === c) && c.x && (c.near || c.fresh || api.riding === c || c.jam > 9 || roomAt(c, c.w, c.s))) near.push(c); else if (c.id % 8 === turn || !c.x) far(c, c.x ? dt * 8 : 0.01); }
      clock += dt; const on = (life.solid.riding = api.riding); if (on) frameOf(on, N0).invert();
      for (const c of near) drive(c, dt, P);
      // who sits inside was placed before the bus moved: they, and the camera in there, come along
      if (on && riders.length) { frameOf(on, N1).multiply(N0); QT.setFromRotationMatrix(N1); for (const o of riders) { o.position.applyMatrix4(N1); o.quaternion.premultiply(QT); } } riders.length = 0;
      // for the cars a bus is three things in a row
      let n = 0; for (const c of near) for (const f of [base_(c).H - 2, 0, 2 - base_(c).H]) { const o = (pseudo[n] ??= {}); n++; o.x = c.x + Math.sin(c.yaw) * f; o.z = c.z + Math.cos(c.yaw) * f; o.yaw = c.yaw; o.v = c.v; o.y = c.y; o.red = c.red; } life.others.length = 0; for (let i = 0; i < n; i++) life.others.push(pseudo[i]);
      if (show) traffic.step(dt, P, cam, near); lanes.step(dt, P, cam); seeThrough(P, cam);
      if (Math.hypot(P.x - spotX, P.z - spotZ) > 25) placeStops(P);
      if ((tick -= dt) < 0) { tick = 0.5; crowd(P, 0.5); }
      if (show) draw(cam, dt);
    },
    hide() { folk.hide(); for (const m of drawn()) m.visible = false; },
    // keep the player out of the buses (the stops: city.push)
    push(x, z, r) {
      for (const c of near) { if (c === api.riding || Math.abs(c.x - x) > 9 || Math.abs(c.z - z) > 9) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z, f = dx * s + dz * k, e = dx * k - dz * s, L = base_(c).H + r, W = base_(c).W + 0.015 + r; if (Math.abs(f) > L || Math.abs(e) > W) continue; let nf = f, ne = e; if (W - Math.abs(e) < L - Math.abs(f)) ne = Math.sign(e || 1) * W; else nf = Math.sign(f || 1) * L; x = c.x + nf * s + ne * k; z = c.z + nf * k - ne * s; }
      return [x, z];
    },
    // the bus you can get into or wave at from here: { bus, open }
    offer(P) {
      let best = null; for (const c of near) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = P.x - c.x, dz = P.z - c.z, f = dx * s + dz * k, e = dx * k - dz * s, H = base_(c).H, open = c.hold > 1.3 && c.door > 0.5; if (open && Math.abs(f) < H + 1 && e < 0 && e > -5.8) return { bus: c, open: true }; if (!open && c.hold <= 0 && f > H + 6 && f < 75 && e < 2 && e > -9 && c.pull === undefined && (!best || f < best.f)) best = { bus: c, open: false, f }; }
      return best;
    },
    wave(c, P) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = (P.x - c.x) * s + (P.z - c.z) * k; let best = null; for (let q = c.s + 8; q < Math.min(c.w.len - 8, c.s + f + 30); q += 1) { at(c.w, q, a); const d = Math.hypot(a.x - P.x, a.z - P.z); if (!best || d < best[0]) best = [d, q]; } if (best) c.pull = Math.max(c.s + (c.v * c.v) / 2 + 2, best[1] - base_(c).doors[0][0] + 0.6); },
    board(c) { api.riding = c; riders.length = 0; folk.load(); c.hold = Math.max(c.hold, 2.6); c.ring = false; say('board', c); },
    // ask for the next stop; without one close by the driver stops at the side
    ring() { const c = api.riding, q = c?.w.stops[c.next]; if (!c || c.hold > 0) return; c.ring = true; if (!q || q[0] - c.s > 260) c.pull = c.s + (c.v * c.v) / 1.6 + 12; say('ring', c); },
    leave() { const c = api.riding; if (!c) return null; api.riding = null; c.hold = Math.max(c.hold, 3); const D = base_(c).doors[1], p = local(c, -2.25, 0, (D[0] + D[1]) / 2); say('leave', c); return (api.out = [p[0], p[2]]); },
    // the floor under the player's place
    seat(v) { const c = api.riding, [x, y, z] = spotOf(c, 'me'); return api.outside(c, v.set(x, y, z)); },
    stands: (c = api.riding) => !!c?.full,
    // from the bus to the world and back; o moves along with the bus in this picture
    outside: (c, v) => v.applyMatrix4(frameOf(c, M3)), inside: (c, v) => v.applyMatrix4(frameOf(c, M3).invert()), carry: (o) => { riders.push(o); return o; },
    // puts a body in its place in the bus, after its ordinary movement: who = 'me' or 'him'. Call it in every picture; off the bus it gives the body back
    sit(root, m, who = 'me') {
      const c = api.riding; if (!m?.b?.Pelvis) return false;
      if (!c) { if (m.bus) { m.bus = 0; m.seat = null; m.drape = false; m.hands.L = m.hands.R = null; } return false; }
      const [x, y, z, f] = spotOf(c, who), face = c.yaw + f; api.outside(c, AT.set(x, y, z)); m.bus = 1;
      if (c.full) { const h = base_(c).hold, s = (h.x - x) * Math.cos(f) - (h.z - z) * Math.sin(f) > 0 ? 'L' : 'R', high = y + (who === 'me' ? 1.36 : 1.5), low = api.outside(c, POLE0.set(h.x, y, h.z)), g = api.outside(c, POLE1.set(h.x, high, h.z)); low.subVectors(g, low).normalize(); /* the hand on the side of the pole. On a hill the bus leans, and the pole with it */ m.hands[s] = 'fist'; m.seat = null; m.drape = false; holdOn(m.b, root, AT, face, g, low, s); }
      else { sitOn(m.b, root, AT, face, { hands: 'lap', turn: who === 'me' ? -0.22 : 0.26, wide: 0.1 }); m.drape = true; const e = (m.seat = m.seat ?? {}); e.x = AT.x - Math.sin(face) * 0.02; e.z = AT.z - Math.cos(face) * 0.02; e.face = face; e.front = 0.24; e.arms = 0; e.y = AT.y + CUSHION + 0.015; }
      api.carry(root); return true;
    },
    nextStop(c = api.riding) { const q = c?.w.stops[c.next]; return q ? { stop: stops[q[1]], in: q[0] - c.s } : null; },
  };
  for (const c of list) far(c, 0.01);
  return api;
}
