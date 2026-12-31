// The moving city: people on the pavements and cars on the streets, only around the player.
// They follow the real streets from the map. At a corner they pick one of the streets that meet there.
import * as T from 'three';
import { bake, frame } from '../street/people.js';
import { crowd, stride } from '../moves/feet.js';
import { tick as readGround, top, use } from '../moves/ground.js';
import { nodeKey } from './geo.js';
import { KINDS, colourOf, movingKind, newPlate, tint } from './cars.js';
import cast from '../../content/people.json';

const FOOT = /footway|path|steps|pedestrian|living_street/,
  SPEED = { motorway: 19, trunk: 15, primary: 11, secondary: 9.5, tertiary: 8, residential: 5.5, living_street: 3, unclassified: 6 },
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  turn = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI,
  rnd = (a, b) => a + Math.random() * (b - a);

// distances along a street, worked out once
export function along(r) {
  if (r.S) return r.S;
  const n = r.p.length / 2, S = (r.S = new Float32Array(n));
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]);
  return S;
}
// the place s metres along, `off` metres to the right of someone going in direction d
function spot(r, s, d, off, o) {
  const S = along(r), n = S.length;
  let i = 0;
  while (i < n - 2 && S[i + 1] < s) i++;
  const l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, ax = r.p[i * 2], az = r.p[i * 2 + 1],
    tx = ((r.p[i * 2 + 2] - ax) / l) * d, tz = ((r.p[i * 2 + 3] - az) / l) * d;
  o.x = ax + tx * d * t * l - tz * off;
  o.z = az + tz * d * t * l + tx * off;
  o.tx = tx; o.tz = tz; o.i = i;
  return o;
}

export function makeLife({ scene, city, low, loadModel }) {
  use(city); // the real surface under every shoe
  const { geo, K } = city, people = [], cars = [], others = [], // others: big things on the road that are not ours (buses)
    kinds = {}, a = {}, b = {};
  const MAXP = low ? 20 : 64, MAXC = low ? 9 : 26, RP = low ? 55 : 95, RC = low ? 130 : 240;

  /* ---------- choosing the way ---------- */
  // move m along its street; at a crossing maybe take another one. false: dead end
  function advance(m, ds, ok, stray) {
    const S = along(m.r), L = S[S.length - 1], before = m.s;
    m.s += ds * m.d;
    for (let i = 0; i < S.length; i++) {
      const passed = m.d > 0 ? S[i] > before && S[i] <= m.s : S[i] < before && S[i] >= m.s;
      if (!passed) continue;
      const end = m.d > 0 ? i === S.length - 1 : i === 0;
      if (!end && Math.random() > stray) continue;
      const list = [];
      for (const [r, j] of geo.nodes.get(nodeKey(m.r.p[i * 2], m.r.p[i * 2 + 1])) ?? []) {
        if (r === m.r) continue;
        const n = r.p.length / 2;
        if (j < n - 1 && ok(r, 1)) list.push([r, j, 1]);
        if (j > 0 && ok(r, -1)) list.push([r, j, -1]);
      }
      if (list.length) {
        const [r, j, d] = list[Math.floor(Math.random() * list.length)];
        m.r = r; m.d = d; m.s = along(r)[j] + d * 0.01;
        return true;
      }
    }
    if (m.s <= 0 || m.s >= L) { m.s = clamp(m.s, 0, L); return false; }
    return true;
  }
  function place(x, z, ok) {
    let q = null;
    for (const o of geo.roadsAt(x, z)) if (ok(o.r) && (!q || o.e < q.e)) q = o;
    if (!q) return null;
    const S = along(q.r), p = q.r.p;
    for (let i = 0; i < S.length - 1; i++) if (p[i * 2] === q.s.ax && p[i * 2 + 1] === q.s.az && p[i * 2 + 2] === q.s.bx) return { r: q.r, s: S[i] + Math.hypot(q.x - q.s.ax, q.z - q.s.az) };
    return null;
  }

  /* ---------- people ---------- */
  const KID = /-kid$/;
  const walkable = (r) => !r.bridge && (r.pave > 0 || FOOT.test(r.c));
  const side = (p) => (p.r.walk ? 1.7 * p.side : p.r.pave ? p.r.w / 2 + p.r.pave * 0.8 : Math.min(0.7, p.r.w / 4)) * p.side;
  // two streets side by side: the pavement of one can lie on the lanes of the other. ahead: where this one will walk, 3 to 12 m on. True when all of that is street, so it is no crossing
  const wet = (x, z) => geo.street(x, z).d < -0.15, swims = (p, from = 3) => { const S = along(p.r), L = S[S.length - 1]; for (let k = from; k <= from + 9; k += 3) { spot(p.r, clamp(p.s + p.d * k, 0, L), p.d, side(p), b); if (!wet(b.x, b.z)) return false; } return true; };
  let who = [];
  (async () => {
    const names = low ? ['hamzeh', 'dana', 'omar-student', 'leen-student', 'salem', 'um-khaled'] : Object.keys(cast.models);
    for (const w of names) {
      try {
        const k = bake(await loadModel(w), low ? 5 : 8, low ? 3 : 6);
        k.max = low ? 5 : 8; k.info = cast.models[w]; k.used = 0;
        scene.add(...k.parts);
        kinds[w] = k; who.push(w);
      } catch (e) { console.warn('no model for', w, e); }
    }
    api.ready = true;
  })();
  function person(x, z, not) {
    const free = who.filter((w) => w !== not && kinds[w].used < kinds[w].max && !people.some((o) => o.w === w && Math.hypot(o.x - x, o.z - z) < 28)); // no twins next to each other
    if (!free.length) return false;
    const q = place(x, z, walkable);
    if (!q) return false;
    const w = free[Math.floor(Math.random() * free.length)], k = kinds[w], scale = (k.info.scale ?? 1) * rnd(0.96, 1.04);
    const p = { ...q, w, k, scale, d: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, want: rnd(1.0, 1.45), pace: (k.info.pace ?? 1.2) * scale, clip: 'idle', prev: 'idle', t: rnd(0, 5), pt: 0, mix: 0, speed: 0, met: 0, wait: 0, yaw: 0, stand: 0 };
    spot(p.r, p.s, p.d, side(p), a);
    [p.x, p.z] = city.push(a.x, a.z, 0.3);
    if (Math.hypot(p.x - a.x, p.z - a.z) > 1.2 || wet(p.x, p.z) || swims(p)) return false;
    if (people.some((o) => o.w === w && Math.hypot(o.x - p.x, o.z - p.z) < 22)) return false;
    p.yaw = Math.atan2(a.tx, a.tz);
    p.y = geo.foot(p.x, p.z);
    k.used++;
    people.push(p);
    return p;
  }
  // two friends who stopped to talk
  function pair(x, z) {
    const p = person(x, z);
    if (!p) return;
    const q = person(p.x, p.z, p.w);
    if (!q) return;
    let f = Math.random() * 6.28, ok = false;
    for (let k = 0; k < 6 && !ok; k++, f += 1.05) {
      [q.x, q.z] = city.push(p.x + Math.sin(f) * 0.95, p.z + Math.cos(f) * 0.95, 0.3);
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      ok = l > 0.75 && l < 1.4 && geo.street(q.x, q.z).d > -0.1;
    }
    if (!ok) { q.gone = true; return; }
    p.yaw = Math.atan2(q.x - p.x, q.z - p.z); q.yaw = p.yaw + Math.PI;
    q.y = geo.foot(q.x, q.z);
    p.stand = q.stand = rnd(25, 70);
  }
  const play = (p, c) => {
    if (!p.k.clips[c]) c = p.k.clips.talk && c === 'wave' ? 'talk' : 'idle';
    if (p.clip === c) return;
    p.prev = p.clip; p.pt = p.t; p.clip = c; p.t = rnd(0, 2); p.mix = 1;
  };
  // hit by a car: thrown, lies there, then gets up and leaves
  function lie(p, dt) {
    const o = p.down; o.t += dt;
    if (o.vy !== null) {
      [p.x, p.z] = city.push(p.x + o.vx * dt, p.z + o.vz * dt, 0.3); o.vy -= 9.8 * dt; p.y += o.vy * dt;
      const g = geo.foot(p.x, p.z); if (p.y <= g && o.t > 0.15) { p.y = g; if (o.vy < -2.5) o.vy *= -0.25; else o.vy = null; o.vx *= 0.5; o.vz *= 0.5; }
    } else { const k = Math.exp(-dt * 5); if (Math.hypot(o.vx, o.vz) > 0.1) { [p.x, p.z] = city.push(p.x + o.vx * dt, p.z + o.vz * dt, 0.3); p.y = geo.foot(p.x, p.z); } o.vx *= k; o.vz *= k; }
    const up = o.t > o.stay ? Math.min(1, (o.t - o.stay) / 1.2) : 0;
    p.fall = Math.min(1, o.t * 4.5) * (1 - up);
    play(p, 'idle');
    if (up === 1) { p.down = null; p.fall = 0; p.flee = { x: o.x, z: o.z, t: 9 }; }
  }
  // away from danger, round the houses
  function run(p, dt) {
    const f = p.flee; f.t -= dt;
    if (f.t < 0) { const q = place(p.x, p.z, walkable); if (!q || Math.hypot(spot(q.r, q.s, p.d, 0, a).x - p.x, a.z - p.z) > 9) p.gone = f.t < -12; else { Object.assign(p, q); p.flee = null; p.stand = p.wait = 0; p.met = 30; } if (!p.flee) return; }
    const go = Math.atan2(p.x - f.x, p.z - f.z) + (f.turn ?? 0); p.yaw += turn(p.yaw, go) * Math.min(1, dt * 7);
    const v = (f.v ?? 3.7) * (KID.test(p.w) ? 0.75 : 1); p.speed += (v - p.speed) * Math.min(1, dt * 5);
    const x = p.x + Math.sin(p.yaw) * p.speed * dt, z = p.z + Math.cos(p.yaw) * p.speed * dt; [p.x, p.z] = api.push(...city.push(x, z, 0.3), 0.3);
    if (Math.hypot(p.x - x, p.z - z) > p.speed * dt * 0.6) f.turn = (f.turn ?? 0) + (f.way ??= Math.random() < 0.5 ? 1 : -1) * dt * 4; else if (f.turn) f.turn *= Math.exp(-dt * 0.5);
    p.y += (geo.foot(p.x, p.z) - p.y) * Math.min(1, dt * 14);
    play(p, 'run');
  }
  function walk(p, dt, P) {
    if (p.down) { lie(p, dt); return; }
    if (p.flee) { run(p, dt); return; }
    const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz);
    p.met -= dt;
    if (p.goto) { // into the bus
      const gx = p.goto[0] - p.x, gz = p.goto[1] - p.z, l = Math.hypot(gx, gz);
      if (l < 0.35 || (p.late = (p.late ?? 0) + dt) > 9) { p.gone = true; return; }
      p.yaw += turn(p.yaw, Math.atan2(gx, gz)) * Math.min(1, dt * 8); p.speed = 1.3;
      p.x += (gx / l) * 1.3 * dt; p.z += (gz / l) * 1.3 * dt; p.y += (Math.max(geo.foot(p.x, p.z), l < 1.2 ? p.goto[2] : -1e9) - p.y) * Math.min(1, dt * 10);
      p.board = l < 1.4; play(p, 'walk'); return;
    }
    if (p.stand > 0) { p.stand -= dt; p.speed = 0; play(p, (p.talk = (p.talk ?? rnd(0, 6)) + dt) % 7 < 4 ? 'talk' : 'idle'); return; }
    if (d < 2.3 && p.met < 0 && P.speed < 2 && !P.car) { p.met = 45; p.wait = 2.6; }
    if (p.wait > 0) { p.wait -= dt; p.speed = 0; p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); play(p, 'wave'); return; }
    // walk towards a point a little further along the pavement
    const alongIt = spot(p.r, p.s, p.d, side(p), a), gap = Math.hypot(alongIt.x - p.x, alongIt.z - p.z);
    if (gap < 1.6) { const { r, d, s } = p; if (!advance(p, (p.speed + 0.2) * dt, walkable, 0.25)) { p.d *= -1; p.side *= -1; } else if (p.r !== r && swims(p, 1)) { p.side *= -1; if (swims(p, 1)) { p.r = r; p.d = -d; p.s = s; } } }
    if ((p.dry = (p.dry ?? Math.random()) - dt) < 0) { p.dry = 0.7; if (swims(p)) { p.d *= -1; p.side *= -1; if (swims(p)) p.gone = true; } } // the pavement ends in the lanes of another street: turn round
    // at a light people wait on the pavement until the cars have red
    if (geo.lights && (p.look = (p.look ?? Math.random() * 0.3) - dt) < 0) { p.look = 0.3; p.red = (p.waited ?? 0) < 50 && geo.lights.wait(p.x, p.z, p.x + Math.sin(p.yaw) * 1.3, p.z + Math.cos(p.yaw) * 1.3, (x, z) => geo.street(x, z)); p.waited = p.red ? (p.waited ?? 0) + 0.3 : 0; }
    if (p.red) { p.speed = 0; play(p, 'idle'); return; }
    let gx = alongIt.x - p.x + alongIt.tx * 0.9, gz = alongIt.z - p.z + alongIt.tz * 0.9;
    if (d < 1.6) { gx -= dx * 1.4; gz -= dz * 1.4; }
    p.yaw += turn(p.yaw, Math.atan2(gx, gz)) * Math.min(1, dt * 5);
    p.speed += (p.want * (p.climb ?? 1) - p.speed) * Math.min(1, dt * 4); const y0 = p.y;
    const x = p.x + Math.sin(p.yaw) * p.speed * dt, z = p.z + Math.cos(p.yaw) * p.speed * dt;
    [p.x, p.z] = city.push(x, z, 0.28);
    for (const o of people) if (o !== p && o.speed < p.speed + 0.01 && Math.abs(o.x - p.x) < 0.6 && Math.abs(o.z - p.z) < 0.6) { const ex = p.x - o.x, ez = p.z - o.z, l = Math.hypot(ex, ez) || 0.01; if (l < 0.6) { p.x += ((ex / l) * 0.8 - (ez / l) * 0.6) * (0.6 - l) * 0.5; p.z += ((ez / l) * 0.8 + (ex / l) * 0.6) * (0.6 - l) * 0.5; } }
    { const ex = p.x - P.x, ez = p.z - P.z, l = Math.hypot(ex, ez) || 0.01; if (l < 0.62) { p.x = P.x + (ex / l) * 0.62; p.z = P.z + (ez / l) * 0.62; } } // never through the player
    p.stuck = Math.hypot(p.x - x, p.z - z) > p.speed * dt * 0.7 ? (p.stuck ?? 0) + dt : 0;
    if (p.stuck > 2 || gap > 9) p.gone = true;
    p.y += (geo.foot(p.x, p.z) - p.y) * Math.min(1, dt * 14); if (p.speed > 0.3) p.climb = (p.climb ?? 1) + (stride((p.y - y0) / (p.speed * dt)) - (p.climb ?? 1)) * Math.min(1, dt * 4);
    play(p, 'walk');
  }

  /* ---------- cars ---------- */
  const NEAR = low ? 4 : 10, shape = {};
  const room = low ? 16 : 44; // moving cars, and the ones that were stolen, hit or belong to the police
  for (const k of KINDS) {
    const mk = (g, n) => { const m = new T.InstancedMesh(g, K[k].parts[0][1], n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(m); return m; };
    shape[k] = [mk(K[k].parts[0][0], NEAR), mk(K[k].lod[0], room)];
  }
  const drivable = (r, d = 1) => !!SPEED[r.c] && !r.walk && r.w >= 4.5 && !(r.one && d < 0) && !(r.w < 7.6 && !r.one && cars.some((c) => c.r === r && c.d !== d));
  const lane = (c) => (c.r.one ? c.r.w * (c.r.w > 6.5 ? c.pick : 0) : c.r.w < 7.6 ? (c.r.w > 5.9 ? -0.62 * c.d : 0) : c.r.w > 9.4 ? c.r.w / 4 : Math.max(1, c.r.w / 2 - 3.05));
  const BASE = 2.7;
  // round the parked cars: how far a car keeps to the side of its lane so that it never drives through one. Looked up four times a second
  function dodge(c, dt) {
    if ((c.eye = (c.eye ?? Math.random() * 0.25) - dt) < 0) {
      c.eye = 0.25; spot(c.r, c.s, c.d, lane(c), b); let lo = -9, hi = 9;
      for (const q of city.parkedNear(c.x + b.tx * 5, c.z + b.tz * 5, 13)) {
        if (Math.abs(q.y - c.y) > 2.5) continue; const dx = q.x - b.x, dz = q.z - b.z, f = dx * b.tx + dz * b.tz; if (f < -6 || f > 6 + c.v * 1.3) continue;
        const l = dz * b.tx - dx * b.tz, t = Math.abs(Math.sin(q.yaw) * b.tz - Math.cos(q.yaw) * b.tx), m = c.hw + q.hw * Math.sqrt(Math.max(0, 1 - t * t)) + q.hl * t + 0.22; if (Math.abs(l) > m + 1.5) continue;
        if (l > 0) hi = Math.min(hi, l - m); else lo = Math.max(lo, l + m);
      }
      c.aside = lo > hi ? (lo + hi) / 2 : clamp(0, lo, hi); c.tight = lo > hi + 0.5;
    }
    return (c.side = (c.side ?? 0) + clamp((c.aside ?? 0) - (c.side ?? 0), -1.1 * dt * Math.min(1, c.v), 1.1 * dt * Math.min(1, c.v)));
  }
  const colour = (c) => { c.color = colourOf(c.k, Math.random() * 1e3); c.plate = newPlate(); };
  function car(x, z) {
    const q = place(x, z, (r) => drivable(r, 1) && r.c !== 'living_street');
    if (!q) return;
    const c = { ...q, d: q.r.one || Math.random() < 0.5 ? 1 : -1, pick: Math.random() < 0.5 ? -0.2 : 0.2, v: 4, hold: 0, k: movingKind(Math.random()), calm: rnd(0.85, 1.1) };
    if (!drivable(c.r, c.d)) return;
    colour(c); c.hw = K[c.k].dim.wide; c.hl = K[c.k].dim.long;
    spot(c.r, c.s, c.d, lane(c), a);
    if (cars.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 9) || others.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 11) || api.extra.some((o) => Math.hypot(o.x - a.x, o.z - a.z) < 9)) return;
    if (city.parkedNear(a.x, a.z, 9).some((q) => Math.hypot(q.x - a.x, q.z - a.z) < 2.6)) return;
    c.fx = a.x; c.fz = a.z; c.bx = a.x - a.tx * BASE; c.bz = a.z - a.tz * BASE; c.tx = a.tx; c.tz = a.tz;
    pose(c);
    cars.push(c);
    return c;
  }
  const road = (c, x, z) => {
    if (c.y === undefined && c.r.bridge) return geo.deck(c.r, c.s) + 0.03;
    return geo.ride(x, z, Math.sin(c.yaw), Math.cos(c.yaw), c.y) + 0.04;
  };
  function pose(c) {
    c.x = (c.fx + c.bx) / 2; c.z = (c.fz + c.bz) / 2;
    c.yaw = Math.atan2(c.fx - c.bx, c.fz - c.bz);
    const f = road(c, c.fx, c.fz), g = road(c, c.bx, c.bz), y = (f + g) / 2, t = Math.atan2(f - g, BASE);
    c.y = c.y === undefined ? y : c.y + (y - c.y) * 0.3;
    c.tilt = c.tilt === undefined ? t : c.tilt + (t - c.tilt) * 0.2;
  }
  function drive(c, dt, P) {
    const S = along(c.r), ux = Math.sin(c.yaw), uz = Math.cos(c.yaw);
    let want = (SPEED[c.r.c] ?? 5) * c.calm;
    // slow down before a bend and near the end of the street
    spot(c.r, clamp(c.s + c.d * 7, 0, S[S.length - 1]), c.d, 0, b);
    want *= clamp(0.25 + 0.75 * (b.tx * ux + b.tz * uz), 0.28, 1);
    if ((c.d > 0 ? S[S.length - 1] - c.s : c.s) < 9) want = Math.min(want, 5);
    const see = (x, z, len, wide) => { const ax = x - c.x, az = z - c.z, f = ax * ux + az * uz; return f > 0 && f < len && Math.abs(ax * uz - az * ux) < wide ? f : 0; };
    let blocked = 0;
    c.hold -= dt;
    if (c.hold < 0) for (const l of [cars, others]) for (const o of l) if (o !== c && !(Math.abs((o.y ?? c.y) - c.y) > 3)) { const f = see(o.x, o.z, 16, 1.7); if (f && (Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz > -0.4 || f < 6)) { want = Math.min(want, Math.max(0, f - 6) * 0.9); blocked = 1; } }
    for (const o of api.extra) if (!(Math.abs(o.y - c.y) > 3)) { const f = see(o.x, o.z, 16, 1.9); if (f) { want = Math.min(want, Math.max(0, f - 6.2) * 0.9); blocked = 1; } }
    if (c.fear > 0) { c.fear -= dt; want = Math.max(want, blocked ? 0 : 13); } // somebody drives like mad here
    const you = P.car || Math.abs((P.y ?? c.y) - c.y) > 3 ? 0 : see(P.x, P.z, 11, 1.6);
    if (you) want = Math.min(want, Math.max(0, you - 4.6) * 0.8);
    for (const p of people) { const f = Math.abs(p.x - c.x) < 9 && Math.abs(p.y - c.y) < 3 && see(p.x, p.z, 8, 1.15); if (f) { want = Math.min(want, Math.max(0, f - 4.2)); blocked = 1; } }
    // traffic lights: stop at the line, and wait behind the others who wait
    c.red = false;
    if (geo.lights && !(c.fear > 0)) {
      const l = geo.lights.ahead(c.r, S, c.s, c.d, 34, (x, z) => geo.nodes.get(nodeKey(x, z)) ?? []), m = l ? l.m - 1.5 : 0;
      if (l && (geo.lights.stop(l.a, m, c.v, 3.5, 8) || (c.v < 1.5 && geo.lights.stop(l.a, l.m, 0, 1, 1)))) { want = Math.min(want, m < 0.25 ? 0 : Math.sqrt(5 * m)); c.red = m < 12; }
      if (!c.red && c.v < 3) c.red = [cars, others].some((k) => k.some((o) => o !== c && o.red && see(o.x, o.z, 10, 1.7)));
    }
    c.brake = want < c.v - 0.35 || c.v < 0.2;
    c.v += clamp(want - c.v, -9 * dt, 2.6 * dt);
    c.still = c.v < 0.3 ? (c.still ?? 0) + dt : 0;
    c.jam = c.red ? 0 : c.v < 0.4 && !you ? (c.jam ?? 0) + dt : Math.max(0, (c.jam ?? 0) - dt);
    if (c.jam > 2.5 && Math.hypot(P.x - c.x, P.z - c.z) > 14 && cars.some((o) => o !== c && !o.gone && Math.hypot(o.x - c.x, o.z - c.z) < 2.6)) c.gone = true;
    if (c.jam > (Math.hypot(P.x - c.x, P.z - c.z) > 30 ? 7 : 13) + c.calm * 4) c.gone = true; // never drive through another car
    if (!advance(c, c.v * dt, drivable, 0.3)) c.gone = true;
    spot(c.r, c.s, c.d, lane(c) + dodge(c, dt), a);
    if (c.tight && Math.hypot(P.x - c.x, P.z - c.z) > 14) c.gone = true; // no way through between the parked cars
    const e = 1 - Math.exp(-dt * (1.5 + c.v * 0.55)), px = c.fx, pz = c.fz;
    c.fx += (a.x - c.fx) * e; c.fz += (a.z - c.fz) * e;
    const m = Math.hypot(c.fx - px, c.fz - pz), lim = (c.v + 1) * dt * 1.25;
    if (m > lim) { c.fx = px + ((c.fx - px) * lim) / m; c.fz = pz + ((c.fz - pz) * lim) / m; }
    // the back wheels follow the front ones
    const dx = c.fx - c.bx, dz = c.fz - c.bz, l = Math.hypot(dx, dz) || 1;
    c.bx = c.fx - (dx / l) * BASE; c.bz = c.fz - (dz / l) * BASE;
    pose(c);
  }

  /* ---------- drawing ---------- */
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), F = new T.Vector3(), col = new T.Color();
  const FEET = low ? 4 : 12, FAR = low ? 13 : 28, seen = []; // so many people, so near, have their feet put on the steps one by one
  function draw(dt, cam) {
    cam.getWorldDirection(F);
    for (const k in kinds) kinds[k].n = kinds[k].own = 0;
    seen.length = 0; for (const p of people) { p.off = Math.hypot(p.x - cam.position.x, p.y + 1 - cam.position.y, p.z - cam.position.z); if (p.off < FAR && !(p.off > 9 && (p.x - cam.position.x) * F.x + (p.z - cam.position.z) * F.z < 0)) seen.push(p.off); }
    seen.sort((a, b) => a - b); const close = seen.length > FEET ? seen[FEET - 1] : FAR;
    for (const p of people) {
      p.t += dt * (p.clip === 'walk' ? clamp(p.speed / p.pace / (p.feet?.q ?? 1), 0.4, 1.8) : 1); p.pt += dt; p.mix = Math.max(0, p.mix - dt * 4);
      const ax = p.x - cam.position.x, az = p.z - cam.position.z;
      if (Math.hypot(ax, az) > 9 && ax * F.x + az * F.z < 0) continue;
      const k = p.k, n = k.n++;
      frame(k.clips[p.clip], p.t, k.A.array, n * 4); k.A.array[n * 4 + 3] = p.mix; frame(k.clips[p.prev], p.pt, k.B.array, n * 4);
      let up = null; if (p.off <= close && k.own < k.rows) { up = crowd(p, k, n * 4, k.own, dt, p.down || p.board ? 0 : 1); if (up !== null) k.own++; } else if (p.feet) p.feet.new = true;
      if (up === null) up = p.down || p.board ? 0 : (p.up = (p.up ?? 0) + (Math.max(0, Math.min(0.3, top(p.x, p.z, p.y) - p.y)) - (p.up ?? 0)) * Math.min(1, dt * 12)); else p.up = Math.max(0, up); // further away: at least not in the stone
      M.compose(V.set(p.x, p.y + up, p.z), Q.setFromEuler(E.set(-(p.fall ?? 0) * 1.5, p.yaw, 0, 'YXZ')), W.setScalar(p.scale)); if (p.fall) M.elements[13] += 0.13 * p.fall;
      for (const m of k.parts) m.setMatrixAt(n, M);
    }
    for (const w in kinds) { const k = kinds[w]; if (k.own) k.live.needsUpdate = true; k.A.needsUpdate = k.B.needsUpdate = true; for (const m of k.parts) { m.count = k.n; m.visible = k.n > 0; m.instanceMatrix.needsUpdate = true; } }
    for (const k in shape) shape[k][0].count = shape[k][1].count = 0;
    for (const list of [cars, api.extra]) for (const c of list) {
      if (c.hero) continue; // drawn in full by src/drive
      { // a car driving through the camera is not drawn
        const ex = cam.position.x - c.x, ez = cam.position.z - c.z, si = Math.sin(c.yaw), co = Math.cos(c.yaw);
        if (list === cars && Math.abs(ex * co - ez * si) < 1.5 && Math.abs(ex * si + ez * co) < 3 && Math.abs(cam.position.y - c.y - 1) < 1.8) continue;
      }
      const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z), s = shape[c.k], m = d < (low ? 26 : 45) && s[0].count < NEAR ? s[0] : s[1]; if (m.count >= room) continue; const i = m.count++;
      m.setMatrixAt(i, M.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(-c.tilt, c.yaw, c.roll ?? 0, 'YXZ')), W.setScalar(1)));
      m.setColorAt(i, tint(col, c));
    }
    for (const k in shape) for (const m of shape[k]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  let tick = 0, last = null;
  const api = {
    people, cars, others, extra: [], kinds, place, spot, drivable, ready: false,
    // someone who stands and waits here, for example for a bus. Later, p.goto = [x, z] sends them there and they are gone
    wait(x, z, yaw, secs) {
      const p = person(x, z);
      if (!p) return null;
      p.x = x; p.z = z; p.y = geo.foot(x, z); p.yaw = yaw; p.stand = secs; p.waits = 1;
      return p;
    },
    // a car leaves the ordinary traffic: it was hit, stolen or stopped
    take(c) { const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); return c; },
    knock(p, vx, vz, hard) { p.stand = p.wait = 0; p.flee = null; p.down = { t: 0, vx, vz, vy: Math.min(5, 1.5 + Math.hypot(vx, vz) * 0.28), stay: hard ? 22 : 4 + Math.random() * 3, x: p.x - vx, z: p.z - vz }; },
    scare(x, z, r, t = 8) { for (const p of people) if (!p.down && Math.hypot(p.x - x, p.z - z) < r) { p.stand = p.wait = 0; p.flee = { x, z, t: t * (0.7 + Math.random() * 0.6) }; } for (const c of cars) if (Math.hypot(c.x - x, c.z - z) < r) c.fear = t; },
    // the driver who has to get out: one more person, standing at x, z
    step_out(x, z) {
      const free = who.filter((w) => !KID.test(w) && kinds[w].used < kinds[w].max), w = free[Math.floor(Math.random() * free.length)]; if (!w) return null;
      const k = kinds[w], scale = k.info.scale ?? 1, p = { r: null, s: 0, w, k, scale, d: 1, side: 1, want: 1.3, pace: (k.info.pace ?? 1.2) * scale, clip: 'idle', prev: 'idle', t: 0, pt: 0, mix: 0, speed: 0, met: 60, wait: 0, yaw: 0, stand: 0 };
      [p.x, p.z] = city.push(x, z, 0.3); p.y = geo.foot(p.x, p.z); k.used++; people.push(p); return p;
    },
    update(dt, P, cam) {
      const jumped = !last || Math.hypot(P.x - last.x, P.z - last.z) > 60;
      last = { x: P.x, z: P.z };
      if (jumped) api.fresh = 90;
      if ((tick -= dt) < 0 || api.fresh > 0) {
        tick = 0.25;
        cam.getWorldDirection(F);
        // new ones appear far away or behind the camera, never in front of your eyes
        const hidden = (x, z, far) => { const ax = x - cam.position.x, az = z - cam.position.z, d = Math.hypot(ax, az); return api.fresh > 0 || d > far || (d > 12 && ax * F.x + az * F.z < -4); };
        for (const [l, R] of [[people, RP + 15], [cars, RC + 30]]) for (let i = l.length; i--; ) if (l[i].gone || (l[i].jam > 9 && hidden(l[i].x, l[i].z, 30)) || Math.hypot(l[i].x - P.x, l[i].z - P.z) > R) { if (l[i].k.used) l[i].k.used--; l.splice(i, 1); }
        for (let n = api.fresh > 0 ? 12 : 6; n--; ) {
          const f = Math.random() * 6.28, r = Math.sqrt(Math.random()), x = P.x + Math.sin(f) * r * RP, z = P.z + Math.cos(f) * r * RP, X = P.x + Math.sin(f) * r * RC, Z = P.z + Math.cos(f) * r * RC;
          if (r * RP > 3 && people.length < MAXP - 1 && who.length && hidden(x, z, RP * 0.7)) Math.random() < 0.16 ? pair(x, z) : person(x, z);
          if (r * RC > 14 && cars.length < MAXC && hidden(X, Z, RC * 0.6)) car(X, Z);
        }
        if (api.fresh > 0 && (api.ready || !who.length)) api.fresh--;
      }
      readGround(P.x, P.z);
      for (const p of people) walk(p, dt, P);
      for (const c of cars) drive(c, dt, P);
      draw(dt, cam);
    },
    // keep the player out of cars, parked or moving
    push(x, z, r, y) {
      const out = (q) => {
        if (y !== undefined && q.y !== undefined && Math.abs(q.y - y) > 2.5) return;
        if (Math.abs(q.x - x) > 4 || Math.abs(q.z - z) > 4) return;
        const s = Math.sin(q.yaw), c = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z, f = dx * s + dz * c, e = dx * c - dz * s, L = (q.hl ?? 2.2) + r, W2 = (q.hw ?? 0.88) + r;
        if (Math.abs(f) > L || Math.abs(e) > W2) return;
        let nf = f, ne = e;
        if (W2 - Math.abs(e) < L - Math.abs(f)) ne = Math.sign(e || 1) * W2; else nf = Math.sign(f || 1) * L;
        x = q.x + nf * s + ne * c; z = q.z + nf * c - ne * s;
      };
      for (const c of cars) out(c);
      for (const c of api.extra) if (!c.mine) out(c);
      for (const c of city.cells.values()) if (c.is === 2 && c.cars && c.d < 5) for (const q of c.cars) out(q);
      return [x, z];
    },
  };
  return api;
}
