// A hand round a bar: the handle of a suitcase, a pole in the bus, the rim of a steering wheel, a phone's edge.
//   const g = bar(b, 'R', 0.017)      how this person's fingers close round a bar of that radius (metres). Worked out once for each hand: every finger bends until it touches
//   m.hands.R = g.shape               the fingers (layer.js)
//   hold(b, 'R', at, up, k, g, { face, pole, bend })    brings the hand there: `at` the middle of the bar, `up` along the bar, on the side of the thumb.
//                                     The hand goes on in the line of the forearm, so the wrist is never broken. bend: radians the wrist bends back
import * as T from 'three';
import { limb, palm } from './ik.js';

const v = () => new T.Vector3(), known = new WeakMap(), THICK = [0.0105, 0.0088, 0.0088, 0.0085, 0.0076], MAX = [1.5, 1.75, 1.15], clamp = T.MathUtils.clamp;
const rests = new WeakMap(); // the fingers as the model was made: straight
export function straight(root) {
  let o = rests.get(root); if (o) return o; o = {}; let sk = null; root.traverse((m) => { if (m.isSkinnedMesh) sk ??= m.skeleton; }); const p0 = v(), s0 = v();
  sk?.bones.forEach((f, i) => { const p = /Finger/.test(f.name) ? sk.bones.indexOf(f.parent) : -1; if (p >= 0) sk.boneInverses[p].clone().multiply(sk.boneInverses[i].clone().invert()).decompose(p0, (o[f.name] = new T.Quaternion()), s0); }); rests.set(root, o); return o;
}
const AX = new T.Vector3(0, 0, 1);
// round a cup, a bottle, a sandwich of radius r. The palm (ik.js) then lies as far from the middle of the thing as it is thick. open: the same hand before it closes
export const round = (m, s, r, open = false) => { const g = bar(m.b, s, r); if (!open) return (m.hands[s] = g.shape); if (!g.open) { g.open = [g.shape[0].map((x, i) => (i === 3 ? 0 : x * 0.6)), ...g.shape.slice(1).map((a) => a.map((x) => x * 0.35 + 0.06))]; g.open.along = g.along; g.open.out = g.out; } return (m.hands[s] = g.open); };
export function bar(b, s, r = 0.017) {
  const h = b[s + 'Hand']; let m = known.get(h); if (!m) known.set(h, (m = new Map())); const key = Math.round(r * 1000); if (m.has(key)) return m.get(key);
  let root = h; while (root.parent && !root.parent.isScene) root = root.parent; const rest = straight(root), sc = h.getWorldScale(v()).x;
  // everything seen from the hand, in metres. p: the three joints and the tip of a finger with these bends
  const chain = (f, a) => { const M = new T.Matrix4(), N = new T.Matrix4(), q = new T.Quaternion(), o = []; let len = 0.02; for (let j = 0; j < 3; j++) { const e = b[`${s}Finger${f}${j || ''}`]; q.copy(rest[e.name] ?? e.quaternion).multiply(new T.Quaternion().setFromAxisAngle(AX, a[j])); M.multiply(N.compose(e.position, q, e.scale)); o.push(v().setFromMatrixPosition(M).multiplyScalar(sc)); if (j === 1) len = b[`${s}Finger${f}2`].position.length() * sc; } o.push(v().setFromMatrixColumn(M, 0).normalize().multiplyScalar(len * 0.95).add(o[2])); return o; };
  const zero = [1, 2, 3, 4].map((f) => chain(f, [0, 0, 0])), F = zero[1][0].clone().normalize(), U = zero[0][0].clone().sub(zero[3][0]); U.addScaledVector(F, -U.dot(F)).normalize(); const O = v().crossVectors(U, F); if (s === 'L') O.negate(); // ahead, to the thumb, out of the palm
  const mid = zero.reduce((a, z) => a + z[0].dot(F), 0) / 4, deep = zero.reduce((a, z) => a + z[0].dot(O), 0) / 4, A = mid + 0.004, B = deep + r + 0.013; // the bar lies where the fingers begin
  const far = (x, y, X, Y) => { const dx = X - x, dy = Y - y, t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x + dx * t, y + dy * t); }, miss = (d, w, x, y) => 4 * Math.max(0, w - d) + Math.max(0, Math.hypot(x, y) - w); // not into the bar, and the end of each stick close to it
  // seen along the bar a finger is three sticks: the bends that bring all three nearest to it, without going into it
  const shape = []; for (let f = 1; f < 5; f++) { const z = zero[f - 1].map((p) => [p.dot(F) - A, p.dot(O) - B]), len = [], a0 = [], want = r + THICK[f]; for (let j = 0; j < 3; j++) { const x = z[j + 1][0] - z[j][0], y = z[j + 1][1] - z[j][1]; len.push(Math.hypot(x, y)); a0.push(Math.atan2(y, x)); }
    let best = 9, at = null; for (let p = 0; p <= MAX[0]; p += 0.08) { const x1 = z[0][0] + Math.cos(a0[0] + p) * len[0], y1 = z[0][1] + Math.sin(a0[0] + p) * len[0], c1 = miss(far(z[0][0], z[0][1], x1, y1), want, x1, y1) + 2 * Math.max(0, 0.004 - x1); for (let q = 0.2; q <= MAX[1]; q += 0.08) { const x2 = x1 + Math.cos(a0[1] + p + q) * len[1], y2 = y1 + Math.sin(a0[1] + p + q) * len[1], c2 = c1 + miss(far(x1, y1, x2, y2), want, x2, y2); if (c2 > best) continue; for (let t = 0.15; t <= MAX[2]; t += 0.08) { const x3 = x2 + Math.cos(a0[2] + p + q + t) * len[2], y3 = y2 + Math.sin(a0[2] + p + q + t) * len[2], c = c2 + miss(far(x2, y2, x3, y3), want, x3, y3) + 0.0006 * Math.abs(t - q * 0.6); if (c < best) { best = c; at = [p, q, t]; } } } } shape.push(at); }
  // the thumb comes round from the other side and lies next to the first finger
  const w0_ = r + THICK[0], turn = Math.min(Math.PI + 0.45, 0.078 / w0_), goal = v().addScaledVector(F, A - Math.sin(turn) * w0_).addScaledVector(U, zero[0][0].dot(U) + 0.012).addScaledVector(O, B - Math.cos(turn) * w0_), TH = [1, 1, 0, 0.5]; let least = 9;
  const eu = new T.Euler(), sign = s === 'L' ? -1 : 1, thumb = (h4) => { const Mx = new T.Matrix4(), N = new T.Matrix4(), q = new T.Quaternion(), qq = new T.Quaternion(), o = []; let last = 0.025; for (let j = 0; j < 3; j++) { const e = b[`${s}Finger0${j || ''}`]; if (j) qq.setFromAxisAngle(AX, h4[3] * (j > 1 ? 0.8 : 1)); else qq.setFromEuler(eu.set(sign * h4[0], sign * h4[1], h4[2])); Mx.multiply(N.compose(e.position, q.copy(rest[e.name] ?? e.quaternion).multiply(qq), e.scale)); o.push(v().setFromMatrixPosition(Mx).multiplyScalar(sc)); if (j === 2) last = e.position.length() * sc * 0.9; } o.push(v().setFromMatrixColumn(Mx, 0).normalize().multiplyScalar(last).add(o[2])); return o; };
  const score = (h4) => { const o = thumb(h4); let c = o[3].distanceTo(goal); for (let j = 0; j < 3; j++) { const d = far(o[j].dot(F) - A, o[j].dot(O) - B, o[j + 1].dot(F) - A, o[j + 1].dot(O) - B), w = r + THICK[0] - (j ? 0 : 0.004); if (d < w) c += 3 * (w - d); } return c + 0.002 * (Math.abs(h4[0]) + Math.abs(h4[1]) + Math.abs(h4[2]) + Math.abs(h4[3] + 0.3)); };
  const tryIt = (h4) => { const c = score(h4); if (c < least) { least = c; h4.forEach((x, i) => { TH[i] = x; }); } };
  for (let x = -0.4; x <= 1.6; x += 0.4) for (let y = -0.8; y <= 0.8; y += 0.4) for (let zz = -0.8; zz <= 0.8; zz += 0.4) for (let e = -1; e <= 1; e += 0.5) tryIt([x, y, zz, e]);
  for (let st = 0.2; st > 0.02; st /= 2) for (let n = 0; n < 3; n++) for (let i = 0; i < 4; i++) for (const d of [-st, st]) { const h4 = [...TH]; h4[i] += d; tryIt(h4); }
  shape.unshift(TH);
  shape.along = A; shape.out = B; const g = { r, shape, along: A, out: B, F, U, O, sc, miss: least }; m.set(key, g); return g;
}
// the same without layer.js: turns the finger bones at once. For bodies that are posed by hand (bus drivers, the one at the wheel)
const E0 = new T.Euler(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion();
export function shut(b, s, shape, k = 1) { let root = b[s + 'Hand']; while (root.parent && !root.parent.isScene) root = root.parent; const rest = straight(root), e = s === 'L' ? -1 : 1; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const o = b[`${s}Finger${i}${j || ''}`], a = shape[i]; if (!o) continue; if (i) Q0.setFromAxisAngle(AX, a[j]); else if (j) Q0.setFromAxisAngle(AX, a[3] * (j > 1 ? 0.8 : 1)); else Q0.setFromEuler(E0.set(e * a[0], e * a[1], a[2])); o.quaternion.slerp(Q1.copy(rest[o.name] ?? o.quaternion).multiply(Q0), k); } }
export const EASY = [[0.25, 0.1, 0, 0.2], [0.3, 0.42, 0.22], [0.38, 0.5, 0.26], [0.46, 0.56, 0.3], [0.52, 0.6, 0.32]]; // a hand that does nothing: the fingers hang a little bent, the little one most
const S = v(), E = v(), W = v(), D = v(), P = v(), w0 = v(), w1 = v(), w2 = v(), w3 = v(), Q = new T.Quaternion(), HQ = new T.Quaternion(), PQ = new T.Quaternion(), M = new T.Matrix4(), POLE = v();
export function hold(b, s, at, up, k, g, { face = 0, pole = null, bend = 0.12 } = {}) {
  if (k <= 0) return; const sd = s === 'L' ? 1 : -1, u = b[s + 'UpperArm'], f = b[s + 'Forearm'], h = b[s + 'Hand'], p = palm(b, s); u.getWorldPosition(S); f.getWorldPosition(E); h.getWorldPosition(W); const a = S.distanceTo(E), c = E.distanceTo(W);
  if (pole) POLE.copy(pole); else POLE.set(Math.cos(face) * sd * 0.35 - Math.sin(face) * 0.8, -0.6, -Math.sin(face) * sd * 0.35 - Math.cos(face) * 0.8);
  w1.copy(up).normalize(); w0.copy(at).sub(E).normalize();
  for (let i = 0; i < 5; i++) { // where the elbow is depends on the wrist, and the wrist lies on the line from the elbow
    w0.addScaledVector(w1, -w0.dot(w1)).normalize(); w2.crossVectors(w1, w0); if (s === 'L') w2.negate(); if (bend) { w3.copy(w0); w0.addScaledVector(w2, -Math.tan(bend)).normalize(); w2.crossVectors(w1, w0); if (s === 'L') w2.negate(); }
    w3.copy(at).addScaledVector(w0, -g.along).addScaledVector(w2, -g.out); if (i === 4) break;
    D.copy(w3).sub(S); const l = clamp(D.length(), Math.abs(a - c) + 0.02, (a + c) * 0.992); D.normalize(); P.copy(POLE).addScaledVector(D, -POLE.dot(D)).normalize(); const x = (a * a - c * c + l * l) / (2 * l); E.copy(S).addScaledVector(D, x).addScaledVector(P, Math.sqrt(Math.max(0, a * a - x * x))); w0.lerp(D.copy(w3).sub(E).normalize(), 0.8).normalize();
  }
  h.getWorldQuaternion(HQ); w2.crossVectors(w1, w0); Q.setFromRotationMatrix(M.makeBasis(w2, w1, w0)).multiply(PQ.copy(p.q).invert()).multiply(HQ);
  limb(u, f, h, w3, k, POLE); h.getWorldQuaternion(HQ).slerp(Q, k); h.parent.getWorldQuaternion(PQ).invert(); h.quaternion.copy(PQ.multiply(HQ)); h.updateWorldMatrix(false, true);
}
