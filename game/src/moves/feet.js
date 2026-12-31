// Feet on the ground. The clips are made for a flat floor; here every foot is put on the step or the slope that is really under it, and the leg bends to fit.
// One solver for everybody: the player and the people with bones of their own (stand(), called by layer.js) and the crowds that the graphics card poses (crowd(), called by life.js).
//   soles(meshes)          where hip, knee, ankle and the sole of the shoe are in a model, read from its skin. Once for each model
//   makeFeet()             the memory of one person: how high each foot is, where it stands
//   feet.solve(P, dt, k)   P: the pose in the world, P.L and P.R = { H, K, A, T: toe joint, out: the outline, S: [heel, inner ball, outer ball, toe] }. Fills in p (the hips go up or down), and for each leg K1, A1 (new knee and ankle), tilt (sole on the slope) and R (heel up)
// How it works: a foot in the air knows where it will come down, aims for the flat of a step and rises before the edge; a foot that carries the body stays where it came down;
// no part of the sole may be under the surface; on an even slope the foot lies on it, on a step it stays level; the hips sink so far that the lower leg still reaches.
import * as T from 'three';
import { top } from './ground.js';

const V3 = () => new T.Vector3(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const short = (n) => n.replace(/^Bip01/, '').replace(/[ _]/g, ''), SIDES = ['L', 'R'];

export function soles(meshes) {
  const sk = meshes[0].skeleton, id = (n) => sk.bones.findIndex((b) => short(b.name) === n), at = (n) => V3().setFromMatrixPosition(sk.boneInverses[id(n)].clone().invert()); if (id('LFoot') < 0 || id('LToe0') < 0) return null;
  const J = {}; for (const n of ['LThigh', 'LCalf', 'LFoot', 'LToe0', 'RThigh', 'RCalf', 'RFoot', 'RToe0']) J[n] = at(n);
  const up = J.LThigh.clone().add(J.RThigh).sub(J.LFoot).sub(J.RFoot).normalize(), left = J.LThigh.clone().sub(J.RThigh); left.addScaledVector(up, -left.dot(up)).normalize(); const fwd = V3().crossVectors(left, up); // left x up = the way the person looks
  const o = { L: null, R: null }, v = V3();
  for (const s of SIDES) {
    const l = []; for (const m of meshes) { const g = m.geometry.attributes, F = [s + 'Foot', s + 'Toe0'].map((n) => m.skeleton.bones.findIndex((b) => short(b.name) === n)); for (let i = 0; i < g.position.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (F.includes(g.skinIndex.getComponent(i, k))) w += g.skinWeight.getComponent(i, k); if (w > 0.6) { v.fromBufferAttribute(g.position, i).applyMatrix4(m.bindMatrix); l.push([v.dot(up), v.dot(fwd), v.dot(left)]); } } }
    if (l.length < 6) return null; const size = J.LThigh.distanceTo(J.LFoot), lo = Math.min(...l.map((q) => q[0])), b = l.filter((q) => q[0] < lo + size * 0.02), ball = J[s + 'Toe0'].dot(fwd), mid = b.filter((q) => Math.abs(q[1] - ball) < size * 0.07), side = (mid.length > 1 ? mid : b).map((q) => q[2]), e = l.filter((q) => q[0] < lo + size * 0.05).map((q) => q[1]), heel = Math.min(...e), tip = Math.max(...e);
    const rise = (f) => Math.min(...l.filter((q) => Math.abs(q[1] - f) < size * 0.02).map((q) => q[0])) - lo; // shoes turn up a little at both ends
    const P = (f, l, y = 0) => V3().addScaledVector(up, lo + y).addScaledVector(fwd, f).addScaledVector(left, l), c = (Math.min(...side) + Math.max(...side)) / 2, h = Math.max(size * 0.02, (Math.max(...side) - Math.min(...side)) / 2);
    // the outline of the sole seen from above: [part of the way from heel to toe, metres to the left], the outermost point in 12 directions
    const h0 = J[s + 'Foot'].dot(left), sl = Math.hypot(tip - heel, c - h0), ef = (tip - heel) / sl, el = (c - h0) / sl, E = l.filter((q) => q[0] < lo + size * 0.055).map((q) => { const f = q[1] - heel, w = q[2] - h0; return [(f * ef + w * el) / sl, w * ef - f * el]; }), out = [];
    for (let i = 0; i < 16; i++) { const x = Math.cos((i * Math.PI) / 8), y = Math.sin((i * Math.PI) / 8); let b = E[0], m = -9; for (const q of E) { const v = q[0] * sl * x + q[1] * y; if (v > m) { m = v; b = q; } } if (!out.includes(b)) out.push(b); }
    o[s] = { out, thigh: id(s + 'Thigh'), calf: id(s + 'Calf'), foot: id(s + 'Foot'), toe: id(s + 'Toe0'), H: J[s + 'Thigh'], K: J[s + 'Calf'], A: J[s + 'Foot'], T: J[s + 'Toe0'], S: [P(heel - size * 0.003, J[s + 'Foot'].dot(left), rise(heel)), P(ball, c - h), P(ball, c + h), P(tip + size * 0.003, c, rise(tip))] };
  }
  return o;
}

// how much slower people go on a slope or a stairway: up is metres up for each metre forwards
export const stride = (up) => Math.max(0.55, 1 - 0.75 * Math.abs(clamp(up, -1, 1)));

const short1 = (up) => Math.max(0.62, 1 - 0.65 * Math.abs(clamp(up, -1, 1)));
const leg = () => ({ d: 0, c: 1, tilt: new T.Quaternion(), N: new T.Vector3(0, 1, 0), ox: 0, oz: 0, on: -1, bx: 0, bz: 0, ax: 0, az: 0, hx: 0, hz: 0, h: 0, t: 0, T: 0.4, lf: null, ls: 0, px: null, pz: 0, up: 0, b0: 0, dr: 0, roll: 0, R: new T.Quaternion(), rx: 0, rz: 0, oqx: 0, oqz: 0, qx: 0, qz: 0, lev: -1e9, up1: 0, free: false, K1: V3(), A1: V3() });
export const pose = () => ({ x: 0, y: 0, z: 0, yaw: 0, size: 1, L: { H: V3(), K: V3(), A: V3(), S: [V3(), V3(), V3(), V3()], T: V3(), out: [] }, R: { H: V3(), K: V3(), A: V3(), S: [V3(), V3(), V3(), V3()], T: V3(), out: [] } });
const H0 = V3(), N = V3(), D = V3(), O = V3(), F = V3(), Q = new T.Quaternion(), I = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), g = [0, 0, 0, 0], X = [V3(), V3(), V3(), V3()];
const under = (P, x, z, y = P.y) => top(x, z, y, Math.hypot(x - P.x, z - P.z));
const NL = 18, U = new Float32Array(NL * 3), G = new Float32Array(NL * 3); let nl = 0; // the ground along the middle of a shoe: metres from the heel, height
// reads that line from a to b. Where two neighbours differ by a step, the edge itself is looked for, so the height never jumps when the shoe moves on by a hair
function line(P, x, z, dx, dz, a, b, step, y) {
  nl = 0; const n = Math.min(NL - 1, Math.ceil((b - a) / step)); let u0 = 0, g0 = 0;
  for (let i = 0; i <= n; i++) {
    const u = a + ((b - a) * i) / n, h = under(P, x + dx * u, z + dz * u, y);
    if (i && Math.abs(h - g0) > 0.05) { let p = u0, q = u; for (let j = 0; j < 4; j++) { const c = (p + q) / 2; if (Math.abs(under(P, x + dx * c, z + dz * c, y) - g0) > 0.05) q = c; else p = c; } U[nl] = p; G[nl++] = g0; U[nl] = q; G[nl++] = h; }
    U[nl] = u; G[nl++] = h; u0 = u; g0 = h;
  }
}
const AHEAD = 0.17, STEEP = 1.15; // a foot in the air begins to rise this far before a step, along a line this steep
export function makeFeet() {
  const s = { sink: 0, q: 1, p: 0, lift: 0, k: 0, rest: 0, L: leg(), R: leg(), x: 1e9, z: 0, y: 0, vx: 0, vy: 0, vz: 0, new: true, split: 0, solve };
  // where will this foot come down? People repeat themselves: as far before the body as last time, after as long in the air as last time.
  // If only the last centimetres of the shoe would be on a step there, it goes a little further or less far
  function plan(l, P, sl, dx, dz, fx, fz) {
    if (l.lf === null) return; const left = Math.max(0, l.T - l.t), x0 = P.x + s.vx * left + fx * l.lf + fz * l.ls, z0 = P.z + s.vz * left + fz * l.lf - fx * l.ls, size = P.size, x = x0 - (fx * l.dr) / 2, z = z0 - (fz * l.dr) / 2; // the clip lets a standing foot slide by dr: half of it before, half after
    if (l.px === null || left > 0.1) {
      const m = 0.12 * size; line(P, x, z, dx, dz, -m, sl + m, 0.05, P.y + s.vy * left); let best = 0, most = -1;
      for (let i = 0; i <= 12; i++) { const o = (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.02 * size; let hi = -1e9, on = 0; for (let j = 0; j < nl; j++) if (U[j] >= o - 0.028 && U[j] <= o + sl + 0.028) hi = Math.max(hi, G[j]); for (let j = 1; j < nl; j++) if (G[j] > hi - 0.04 && G[j - 1] > hi - 0.04) on += Math.max(0, Math.min(U[j], o + sl) - Math.max(U[j - 1], o)); on = Math.min(0.62, on / sl) - Math.abs(o / size) * 0.5; if (on > most + 0.01) { most = on; best = o; } }
      l.px = x + dx * best; l.pz = z + dz * best;
    }
    O.set(l.px - x0, 0, l.pz - z0); const d = O.length(), m = 0.17 * size; if (d > m) O.multiplyScalar(m / d);
  }
  function solve(P, dt, want = 1) {
    // k: how much of all this counts now. It fades when somebody jumps, sits or falls
    s.k = clamp(s.k + (want > s.k ? dt * 7 : -dt * 9), Math.min(want, s.k), Math.max(want, s.k)); const moved = Math.hypot(P.x - s.x, P.z - s.z, P.y - s.y), size = P.size;
    if (moved > 1.2) { s.new = true; if (want) s.k = want; } if (s.new) s.vx = s.vy = s.vz = 0; else { const m = Math.min(1, dt * 12); s.vx += ((P.x - s.x) / dt - s.vx) * m; s.vy += ((P.y - s.y) / dt - s.vy) * m; s.vz += ((P.z - s.z) / dt - s.vz) * m; }
    s.x = P.x; s.y = P.y; s.z = P.z; if (s.k <= 0) { s.new = true; s.p = 0; s.split = 0; return false; }
    // how high the clip itself keeps the sole over its floor (the children: 2 cm)
    let low = 9; for (const e of SIDES) { let m = 9; for (const q of P[e].S) m = Math.min(m, q.y - P.y); s[e].h = m; low = Math.min(low, m); } if (low < 0.045) s.rest = s.new ? clamp(low, -0.03, 0.03) : s.rest + (clamp(low, -0.03, 0.03) - s.rest) * Math.min(1, dt * 4);
    const speed = Math.hypot(s.vx, s.vz), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    // on stairs and steep streets people make shorter steps (and more of them: whoever plays the clip divides its speed by q)
    if (s.new) s.q = 1; s.q += ((speed > 0.3 ? short1(s.vy / speed) : 1) - s.q) * Math.min(1, dt * 5);
    for (const e of SIDES) { const B = P[e]; B.a = B.H.distanceTo(B.K); B.c = B.K.distanceTo(B.A); const m = -((B.A.x - B.H.x) * fx + (B.A.z - B.H.z) * fz) * (1 - s.q); if (m) for (const v of [B.A, B.T, ...B.S]) { v.x += fx * m; v.z += fz * m; } }
    for (const e of SIDES) {
      const l = s[e], B = P[e], S = B.S, r = l.h - s.rest, i = S[0].y < Math.min(S[1].y, S[2].y) ? 0 : 1;
      // does it carry the body? It is low and it does not move over the ground. (Low alone is not enough: in a walk a swinging shoe is only 4 cm up)
      const go = s.new ? 0 : Math.hypot((S[1].x - l.ax) / dt, (S[1].z - l.az) / dt), go0 = s.new ? 0 : Math.hypot((S[0].x - l.hx) / dt, (S[0].z - l.hz) / dt); l.ax = S[1].x; l.az = S[1].z; l.hx = S[0].x; l.hz = S[0].z;
      let c = (1 - ease(0.016, 0.05, r / size)) * (1 - ease(0.4 + 0.12 * speed, 1 + 0.25 * speed, Math.min(go, go0))); if (c < 0.3 || s.new) l.free = false; else if (l.free) c = 0; l.c = s.new ? c : l.c + clamp(c - l.c, -dt * 14, dt * 14);
      // the line of the shoe on the ground, from heel to toe
      const sx = S[3].x - S[0].x, sz = S[3].z - S[0].z, sl = Math.hypot(sx, sz) || 0.2, dx = sx / sl, dz = sz / sl, rx = S[0].x - P.x, rz = S[0].z - P.z;
      if (s.new) { l.ox = l.oz = l.oqx = l.oqz = l.qx = l.qz = 0; l.lev = -1e9; l.on = -1; l.lf = null; l.t = l.dr = l.roll = 0; }
      if (l.c > 0.5) {
        // a foot that carries the body stays where it is; the clip would let it slide a little
        if (l.on < 0) { if (l.t > 0.12 && l.t < 1) { l.T += (l.t - l.T) * (l.lf === null ? 1 : 0.7); const f = rx * fx + rz * fz, q = rx * fz - rz * fx; if (l.lf === null) { l.lf = f; l.ls = q; } else { l.lf += (f - l.lf) * 0.7; l.ls += (q - l.ls) * 0.7; } } l.t = 0; l.px = null; l.b0 = l.ox * fx + l.oz * fz; }
        if (l.on !== i) { l.on = i; l.bx = S[i].x + l.ox; l.bz = S[i].z + l.oz; } l.ox = l.bx - S[i].x; l.oz = l.bz - S[i].z; const d = Math.hypot(l.ox, l.oz), m = 0.36 * size; if (d > m) { l.ox *= m / d; l.oz *= m / d; l.bx = S[i].x + l.ox; l.bz = S[i].z + l.oz; }
      } else { if (l.on >= 0) { l.dr += (clamp(l.ox * fx + l.oz * fz - l.b0, -0.36 * size, 0.36 * size) - l.dr) * 0.5; l.oqx = l.ox; l.oqz = l.oz; l.qx = l.qz = 0; l.lev = -1e9; l.on = -1; l.t = 0; l.px = null; } l.t += dt; O.set(0, 0, 0); if (speed > 0.3) plan(l, P, sl, dx, dz, fx, fz); const w = ease(0.08, 0.92, l.t / l.T), m = Math.min(1, dt * 22); l.qx += (O.x - l.qx) * m; l.qz += (O.z - l.qz) * m; l.ox = l.oqx * (1 - w) + l.qx * w; l.oz = l.oqz * (1 - w) + l.qz * w; }
      // a hair of the shoe over the edge of a higher step: it moves on by that hair, and stays a finger away from it
      if (l.c > 0.2) {
        const m = 0.07 * size, at = (u, q) => under(P, S[0].x + l.ox + dx * u + dz * q, S[0].z + l.oz + dz * u - dx * q), mid = at(sl * 0.6, 0) + 0.05, air = 0.024 * size; let push = 0;
        let hi = -1e9; for (const [f, q] of B.out) hi = Math.max(hi, at(f * sl, q * size)); if (hi > l.lev + 0.05) for (const [f, q] of B.out) { const up = f > 0.5, u = f * sl + (up ? air : -air), w = up ? -m : m; if (at(u, q * size) < mid || at(u + w, q * size) > mid) continue; let a = 0, b = w; for (let j = 0; j < 4; j++) { const c = (a + b) / 2; if (at(u + c, q * size) > mid) a = c; else b = c; } if (Math.abs(b) > Math.abs(push)) push = b; }
        if (l.on >= 0 && l.lev < -1e8) l.lev = hi; // the step it came down on: there it stays
        if (push) { l.lev = -1e9; l.ox += dx * push; l.oz += dz * push; l.bx += dx * push; l.bz += dz * push; }
      }
      const ox = l.ox, oz = l.oz;
      // the ground under heel, both sides of the ball, toe
      for (let j = 0; j < 4; j++) g[j] = under(P, S[j].x + ox, S[j].z + oz);
      const ball = (g[1] + g[2]) / 2, lb = Math.hypot((S[1].x + S[2].x) / 2 - S[0].x, (S[1].z + S[2].z) / 2 - S[0].z) || 0.1, w = Math.hypot(S[1].x - S[2].x, S[1].z - S[2].z) || 0.05, up = (ball - g[0]) / lb, side = (g[1] - g[2]) / w;
      // even slope: lie on it. A step: stay level
      const even = Math.abs(up) < 0.5 && Math.abs(g[0] + up * sl - g[3]) < 0.028 && Math.abs(side) < 0.45, near = 1 - ease(0.06, 0.22, r / size);
      if (even) { const x1 = (S[1].x + S[2].x) / 2 - S[0].x, z1 = (S[1].z + S[2].z) / 2 - S[0].z, x2 = (S[1].x - S[2].x) / w, z2 = (S[1].z - S[2].z) / w; O.set(x1 / lb, up, z1 / lb); D.set(x2, side, z2); N.crossVectors(O, D).normalize(); if (N.y < 0) N.negate(); N.lerp(UP, 1 - near * Math.min(1, s.k)).normalize(); } else N.copy(UP);
      l.N.lerp(N, s.new ? 1 : Math.min(1, dt * 16)).normalize(); l.tilt.setFromUnitVectors(UP, l.N);
      // need: no part of the sole under the surface. air: what a foot in the air keeps over, the steps just before and behind it too
      let need = -9; for (let j = 0; j < 4; j++) { X[j].copy(S[j]).sub(B.A).applyQuaternion(l.tilt).add(B.A); need = Math.max(need, g[j] - X[j].y); }
      const yb = (X[1].y + X[2].y) / 2, y0 = X[0].y, y1 = X[3].y, pad = 0.002, more = (1 - l.c) * AHEAD, slope = even ? up : 0; let air = -9; line(P, S[0].x + ox, S[0].z + oz, dx, dz, -pad - more, sl + pad + more, 0.045);
      for (let j = 0; j < nl; j++) { const u = U[j], out = Math.max(0, -pad - u, u - sl - pad), v = clamp(u, 0, sl), y = v < lb ? y0 + ((yb - y0) * v) / lb : yb + ((y1 - yb) * (v - lb)) / Math.max(0.01, sl - lb); if (u > 0.004 && u < sl - 0.004) need = Math.max(need, G[j] - y); air = Math.max(air, G[j] - slope * u - out * STEEP); }
      if (!even) for (const [f, q0] of B.out) { const u = f * sl, q = q0 * size, h = under(P, S[0].x + ox + dx * u + dz * q, S[0].z + oz + dz * u - dx * q), v = clamp(u, 0, sl); need = Math.max(need, h - (v < lb ? y0 + ((yb - y0) * v) / lb : yb + ((y1 - yb) * (v - lb)) / Math.max(0.01, sl - lb))); air = Math.max(air, h); }
      const goal = clamp(even ? Math.max(need + Math.max(0, r), air + slope * sl * 0.5 - P.y - s.rest) : air - P.y - s.rest - 0.45 * Math.max(0, r), -0.6, 0.7); need = Math.min(need, 0.7); l.up = s.new ? goal : l.up + (goal - l.up) * (1 - Math.exp(-dt * 40));
      l.d = need + Math.max(0, l.up - need) * (1 - l.c); // while it carries the body: exactly on the ground
    }
    // the hips keep to the even line the body follows (when both feet are higher or both lower they go along), but never so high that a leg which carries cannot reach
    const a0 = Math.min(s.L.d, s.R.d), a1 = Math.max(s.L.d, s.R.d); let lim = 9, wantP = a0 > 0 ? a0 : a1 < 0 ? a1 : 0; const reach = (e) => { const l = s[e], B = P[e], x = B.A.x + l.ox + l.rx - B.H.x, z = B.A.z + l.oz + l.rz - B.H.z, m = Math.max((B.a + B.c) * 0.975, Math.min(B.H.distanceTo(B.A), (B.a + B.c) * 0.996)), y = Math.sqrt(Math.max(0.01, m * m - x * x - z * z)); return B.A.y + l.d + l.up1 + y - B.H.y + (1 - l.c) * 0.25 * size; };
    // the foot behind the body: before the hips sink, its heel comes up and it stands on the ball
    for (const e of SIDES) {
      const l = s[e], B = P[e]; O.copy(B.T).sub(B.A).applyQuaternion(l.tilt); const far = Math.hypot(O.x, O.z) || 0.1, behind = ease(0, 0.12 * size, (B.H.x - B.A.x - l.ox) * fx + (B.H.z - B.A.z - l.oz) * fz); l.up1 = 0; l.rx = l.rz = 0;
      const to = l.c > 0.3 ? Math.asin(clamp((wantP - reach(e)) / far, 0, 0.72)) * behind : 0; l.roll += (to - l.roll) * (s.new ? 1 : 1 - Math.exp(-dt * (to > l.roll ? 16 : 9)));
      if (l.roll > 0.004) { D.set(O.z, 0, -O.x).normalize(); l.R.setFromAxisAngle(D, l.roll); D.copy(O).negate().applyQuaternion(l.R).add(O); l.rx = D.x; l.up1 = D.y; l.rz = D.z; } else l.R.identity();
    }
    // too far behind even so (steep stairs, a clip that is slower than the person): it leaves the ground a little earlier
    for (const e of SIDES) { const l = s[e], B = P[e], o = s[e === 'L' ? 'R' : 'L']; if (l.c > 0.8 && o.c > 0.8 && speed > 0.3 && (B.A.x + l.ox - B.H.x) * fx + (B.A.z + l.oz - B.H.z) * fz < -0.1 * size && (wantP - reach(e) > 0.07 * size || Math.hypot(l.ox, l.oz) > 0.24 * size)) l.free = true; }
    for (const e of SIDES) lim = Math.min(lim, reach(e)); lim = Math.max(lim, wantP - 0.36 * size); wantP = Math.min(wantP, lim) - s.sink; // sink: the knees take a landing
    s.p = s.new ? wantP : s.p + (wantP - s.p) * (1 - Math.exp(-dt * 13)); if (s.p > lim) s.p = lim + (s.p - lim) * Math.exp(-dt * 30); s.split = Math.abs(s.L.d - s.R.d); s.new = false;
    // the knees
    const k = s.k * s.k * (3 - 2 * s.k); s.lift = s.p * k; F.set(fx, 0, fz);
    for (const e of SIDES) {
      const l = s[e], B = P[e], A1 = l.A1.set(B.A.x + (l.ox + l.rx) * k, B.A.y + (l.d + l.up1) * k, B.A.z + (l.oz + l.rz) * k), hy = B.H.y + s.lift, a = B.a, c = B.c; if (k < 1) { l.tilt.slerp(I, 1 - k); l.R.slerp(I, 1 - k); }
      D.set(B.A.x - B.H.x, B.A.y - B.H.y, B.A.z - B.H.z).normalize(); O.copy(B.K).sub(B.H).addScaledVector(F, a * 0.12); O.addScaledVector(D, -O.dot(D)); H0.copy(D); // which way the knee points: as in the clip, and forwards when the leg is straight
      const far = (a + c) * 0.9985, hh = Math.hypot(A1.x - B.H.x, A1.z - B.H.z); if (hh < far) A1.y = Math.max(A1.y, hy - Math.sqrt(far * far - hh * hh)); // out of reach for a moment: the foot comes up, it does not slide into the next step
      D.set(A1.x - B.H.x, A1.y - hy, A1.z - B.H.z); let L = D.length(); D.divideScalar(L || 1); L = clamp(L, Math.abs(a - c) + 0.03, far); A1.set(B.H.x, hy, B.H.z).addScaledVector(D, L);
      O.applyQuaternion(Q.setFromUnitVectors(H0, D)).normalize(); const x = (a * a - c * c + L * L) / (2 * L); l.K1.set(B.H.x, hy, B.H.z).addScaledVector(D, x).addScaledVector(O, Math.sqrt(Math.max(0, a * a - x * x)));
    }
    return true;
  }
  return s;
}

/* ---------- people with bones ---------- */
const M = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), Z = new T.Vector3(), E = new T.Euler(), QT = new T.Quaternion(), QC = new T.Quaternion(), QF = new T.Quaternion(), QE = new T.Quaternion();
const face = (o, q) => { o.parent.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q)); o.updateWorldMatrix(false, true); };
// root: the whole person, b: the bones by short name (layer.js). Returns step(dt, on): moves the root up or down and bends the legs
export function stand(root, b) {
  const P = pose(), f = makeFeet(); let I0 = null, key = '', look = 0, inv = null, mine = null;
  const read = () => { const l = []; root.traverse((o) => { if (o.isSkinnedMesh && o.visible && o.geometry.attributes.skinIndex) l.push(o); }); const k = l.map((o) => o.geometry.uuid).join(); if (k === key) return; key = k; const sk = l.find((o) => o.skeleton.bones.some((q) => q === b.LFoot)); I0 = sk ? soles([sk, ...l.filter((o) => o !== sk)]) : null; inv = sk?.skeleton.boneInverses; }; // other shoes, another sole
  f.step = (dt, on) => {
    if (mine !== null && root.position.y === mine) root.position.y -= f.lift; mine = null; // nobody has placed the person anew since our last change
    if (dt <= 0 || (!on && f.k <= 0)) { if (!on) f.solve(P, 0.001, 0); return false; } if ((look -= dt) < 0) { look = 2; read(); } if (!I0) return false;
    root.updateWorldMatrix(true, true); P.x = root.position.x; P.y = root.position.y; P.z = root.position.z; P.size = root.scale.x; E.setFromQuaternion(root.quaternion, 'YXZ'); P.yaw = E.y;
    for (const s of SIDES) { const L = I0[s], B = P[s]; B.out = L.out; b[s + 'Thigh'].getWorldPosition(B.H); b[s + 'Calf'].getWorldPosition(B.K); b[s + 'Foot'].getWorldPosition(B.A); b[s + 'Toe0'].getWorldPosition(B.T); (B.A0 ??= V3()).copy(B.A); for (let j = 0; j < 4; j++) { const toe = j === 3, o = b[s + (toe ? 'Toe0' : 'Foot')]; B.S[j].copy(L.S[j]).applyMatrix4(M.multiplyMatrices(o.matrixWorld, inv[toe ? L.toe : L.foot])); } }
    if (!f.solve(P, dt, on ? 1 : 0)) return false;
    root.position.y += f.lift; mine = root.position.y; root.updateWorldMatrix(false, true);
    for (const s of SIDES) {
      const l = f[s], B = P[s], t = b[s + 'Thigh'], c = b[s + 'Calf'], o = b[s + 'Foot']; t.getWorldQuaternion(QT); c.getWorldQuaternion(QC); o.getWorldQuaternion(QF); const e = b[s + 'Toe0']; e.getWorldQuaternion(QE);
      Z.set(B.H.x, B.H.y + f.lift, B.H.z); q1.setFromUnitVectors(D.copy(B.K).sub(B.H).normalize(), O.copy(l.K1).sub(Z).normalize()); q2.setFromUnitVectors(D.copy(B.A0).sub(B.K).normalize(), O.copy(l.A1).sub(l.K1).normalize());
      face(t, q1.multiply(QT)); face(c, q2.multiply(QC)); face(o, q1.copy(l.R).multiply(l.tilt).multiply(QF)); if (l.roll > 0.004) face(e, q1.copy(l.tilt).multiply(QE)); // the toes stay flat
    }
    return true;
  };
  return f;
}

/* ---------- crowds: posed by the graphics card from a picture of all poses ---------- */
// A near person gets a line of its own in a second small picture (k.live, made by bake() in people.js): the pose of this moment, worked out here, with the legs on the ground.
const half = T.DataUtils.fromHalfFloat, W = new T.Matrix4(), J = V3(), K1 = V3(), A1 = V3(), H1 = V3(), Y = new T.Quaternion(), P0 = pose(); let mix = new Float32Array(0);
const put = (m, o, x, y, z, into) => into.set(m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3], m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7], m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11]);
// turn one bone (3 rows of 4 numbers) by q round `from`, and carry it to `to`
function carry(m, o, q, from, to) {
  W.makeRotationFromQuaternion(q); const e = W.elements;
  for (let c = 0; c < 4; c++) { const x = m[o + c] - (c === 3 ? from.x : 0), y = m[o + 4 + c] - (c === 3 ? from.y : 0), z = m[o + 8 + c] - (c === 3 ? from.z : 0); m[o + c] = e[0] * x + e[4] * y + e[8] * z + (c === 3 ? to.x : 0); m[o + 4 + c] = e[1] * x + e[5] * y + e[9] * z + (c === 3 ? to.y : 0); m[o + 8 + c] = e[2] * x + e[6] * y + e[10] * z + (c === 3 ? to.z : 0); }
}
// p: { x, y, z, yaw, scale, feet }, k: the baked model, A and B: the pictures to mix as frame() wrote them (at offset i), row: its line in k.live. Returns how far the person goes up, or null
export function crowd(p, k, i, row, dt, on = 1) {
  const I0 = k.soles; if (!I0) return null; const n = k.bones * 12, A = k.A.array, B = k.B.array, f = (p.feet ??= makeFeet()), m = mix.length < n ? (mix = new Float32Array(n)) : mix; m.fill(0, 0, n);
  const add = (r, w) => { if (w < 0.002) return; for (let j = 0, o = r * n; j < n; j++) m[j] += half(k.data[o + j]) * w; }, w = A[i + 3];
  add(A[i], (1 - A[i + 2]) * (1 - w)); add(A[i + 1], A[i + 2] * (1 - w)); if (w > 0.01) { add(B[i], (1 - B[i + 2]) * w); add(B[i + 1], B[i + 2] * w); } else if (w > 0) for (let j = 0; j < n; j++) m[j] /= 1 - w;
  const s = p.scale, si = Math.sin(p.yaw), co = Math.cos(p.yaw), out = (v) => v.set(p.x + (v.x * co + v.z * si) * s, p.y + v.y * s, p.z + (-v.x * si + v.z * co) * s), back = (v, l) => { const x = (v.x - p.x) / s, z = (v.z - p.z) / s; return l.set(x * co - z * si, (v.y - p.y - f.lift) / s, x * si + z * co); };
  P0.x = p.x; P0.y = p.y; P0.z = p.z; P0.yaw = p.yaw; P0.size = s;
  for (const e of SIDES) { const L = I0[e], Q0 = P0[e]; Q0.out = L.out; out(put(m, L.thigh * 12, L.H.x, L.H.y, L.H.z, Q0.H)); out(put(m, L.calf * 12, L.K.x, L.K.y, L.K.z, Q0.K)); out(put(m, L.foot * 12, L.A.x, L.A.y, L.A.z, Q0.A)); out(put(m, L.toe * 12, L.T.x, L.T.y, L.T.z, Q0.T)); for (let j = 0; j < 4; j++) { const q = L.S[j]; out(put(m, (j === 3 ? L.toe : L.foot) * 12, q.x, q.y, q.z, Q0.S[j])); } }
  if (!f.solve(P0, dt, on)) return null; Y.setFromAxisAngle(UP, p.yaw);
  for (const e of SIDES) {
    const L = I0[e], l = f[e]; put(m, L.thigh * 12, L.H.x, L.H.y, L.H.z, Z); put(m, L.calf * 12, L.K.x, L.K.y, L.K.z, J); put(m, L.foot * 12, L.A.x, L.A.y, L.A.z, F); back(l.K1, K1); back(l.A1, A1);
    q1.setFromUnitVectors(D.copy(J).sub(Z).normalize(), O.copy(K1).sub(Z).normalize()); q2.setFromUnitVectors(D.copy(F).sub(J).normalize(), O.copy(A1).sub(K1).normalize()); q3.copy(Y).invert().multiply(l.tilt).multiply(Y);
    carry(m, L.thigh * 12, q1, Z, Z); carry(m, L.calf * 12, q2, J, K1); put(m, L.toe * 12, L.T.x, L.T.y, L.T.z, H1); q1.copy(Y).invert().multiply(l.R).multiply(l.tilt).multiply(Y); carry(m, L.foot * 12, q1, F, A1); carry(m, L.toe * 12, q3, H1, O.copy(H1).sub(F).applyQuaternion(q1).add(A1));
  }
  k.live.image.data.set(m.subarray(0, n), row * n); A[i] = A[i + 1] = -1 - row; A[i + 2] = A[i + 3] = 0; return f.lift;
}
