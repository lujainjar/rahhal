// Hands that arrive exactly where they should: a fist on a face, a cup at the lips, a note in somebody's fingers.
//   limb(u, f, h, to, k)                 shoulder, elbow, wrist (or hip, knee, foot) reach for `to`; the elbow stays on the side where it was
//   grasp(b, 'R', at, up, k, { fwd })    the palm closes round the place `at`; the thumb side points along `up`
//   palm(b, 'R')                         { at, up, fwd, out, q }: where the palm is and how it is turned. fit(object, palm) puts an object in it
import * as T from 'three';
const v = () => new T.Vector3(), S = v(), E = v(), W = v(), P = v(), D = v(), O = v(), A = v(), B = v(), C = v(), L = v(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), M = new T.Matrix4();
export function turnTo(bone, next, to) {
  bone.getWorldPosition(A); next.getWorldPosition(B); B.sub(A).normalize(); C.copy(to).sub(A); if (C.lengthSq() < 1e-8) return; q0.setFromUnitVectors(B, C.normalize());
  bone.getWorldQuaternion(q1); q0.multiply(q1); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q0)); bone.updateWorldMatrix(false, true);
}
export function limb(u, f, h, to, k = 1, pole = null) {
  if (k <= 0) return; u.updateWorldMatrix(true, true); u.getWorldPosition(S); f.getWorldPosition(E); h.getWorldPosition(W); const a = S.distanceTo(E), c = E.distanceTo(W);
  P.copy(W).lerp(to, k); D.copy(P).sub(S); const l = Math.max(Math.abs(a - c) + 0.02, Math.min(D.length(), (a + c) * 0.992)); D.normalize();
  O.copy(E).sub(S); O.addScaledVector(D, -O.dot(D)); const m = O.length(); if (m > 1e-4) O.divideScalar(m); if (pole) { L.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); O.multiplyScalar(Math.min(1, m * 8) * (1 - k)).addScaledVector(L, k + 0.02); } O.normalize();
  const x = (a * a - c * c + l * l) / (2 * l), y = Math.sqrt(Math.max(0, a * a - x * x)); E.copy(S).addScaledVector(D, x).addScaledVector(O, y); const T1 = D.multiplyScalar(l).add(S).clone(); turnTo(u, f, E.clone()); turnTo(f, h, T1);
}
const mark = {};
// the palm of a hand: up is the side of the thumb, fwd where the fingers go, out away from the palm
export function palm(b, s, o = (mark[s] ??= { at: v(), up: v(), fwd: v(), out: v(), q: new T.Quaternion() })) {
  const h = b[s + 'Hand']; h.updateWorldMatrix(true, true); h.getWorldPosition(A); (b[s + 'Finger2'] ?? h).getWorldPosition(o.fwd).sub(A).normalize(); (b[s + 'Finger1'] ?? h).getWorldPosition(o.up).sub((b[s + 'Finger4'] ?? h).getWorldPosition(B)); o.up.addScaledVector(o.fwd, -o.up.dot(o.fwd)).normalize();
  o.out.crossVectors(o.up, o.fwd); if (s === 'L') o.out.negate(); const g = b.hands?.[s]; o.at.copy(A).addScaledVector(o.fwd, g?.along ?? 0.096).addScaledVector(o.out, g?.out ?? 0.041); /* hold.js knows how thick the thing in the hand is */ C.crossVectors(o.up, o.fwd); o.q.setFromRotationMatrix(M.makeBasis(C, o.up, o.fwd)); return o;
}
const w0 = v(), w1 = v(), w2 = v(), w3 = v(), Q = new T.Quaternion(), Q3 = new T.Quaternion(), HQ = new T.Quaternion();
export function grasp(b, s, at, up, k = 1, { fwd = null, face = 0, pole = null } = {}) {
  if (k <= 0) return; const sd = s === 'L' ? 1 : -1, h = b[s + 'Hand'], p = palm(b, s); h.getWorldQuaternion(HQ);
  // the fingers follow the forearm and turn a little inwards
  if (fwd) w0.copy(fwd); else { b[s + 'UpperArm'].getWorldPosition(w0); w0.subVectors(at, w0); w0.y *= 0.4; w0.normalize(); w0.x += -Math.cos(face) * sd * 0.75; w0.z += Math.sin(face) * sd * 0.75; }
  w1.copy(up).normalize(); w0.addScaledVector(w1, -w0.dot(w1)).normalize(); w2.crossVectors(w1, w0); Q.setFromRotationMatrix(M.makeBasis(w2, w1, w0)); if (s === 'L') w2.negate();
  Q3.copy(Q).multiply(p.q.clone().invert()).multiply(HQ); const g = b.hands?.[s]; w3.copy(at).addScaledVector(w0, -(g?.along ?? 0.096)).addScaledVector(w2, -(g?.out ?? 0.041));
  limb(b[s + 'UpperArm'], b[s + 'Forearm'], h, w3, k, pole ?? L2.set(Math.cos(face) * sd * 0.6 - Math.sin(face) * 0.25, -1, -Math.sin(face) * sd * 0.6 - Math.cos(face) * 0.25));
  h.getWorldQuaternion(HQ).slerp(Q3, k); h.parent.getWorldQuaternion(q2).invert(); h.quaternion.copy(q2.multiply(HQ)); h.updateWorldMatrix(false, true);
}
const L2 = v();
export function fit(o, p) { o.position.copy(p.at); o.quaternion.copy(p.q); }
export const dirTo = (face, f, u, s, o = v()) => o.set(Math.sin(face) * f + Math.cos(face) * s, u, Math.cos(face) * f - Math.sin(face) * s); // ahead, up, to the person's left
// lean a bone in the world: p forwards, r to the left, y turned to the left, seen by somebody who looks along `face`
export function lean(o, face, p, r = 0, y = 0) { if (!o) return; o.updateWorldMatrix(true, false); const s = Math.sin(face), c = Math.cos(face); q0.setFromAxisAngle(A.set(c, 0, -s), p).multiply(q1.setFromAxisAngle(A.set(s, 0, c), -r)).multiply(q2.setFromAxisAngle(A.set(0, 1, 0), y)); o.getWorldQuaternion(q1); q0.multiply(q1); o.parent.getWorldQuaternion(q2).invert(); o.quaternion.copy(q2.multiply(q0)); o.updateWorldMatrix(false, true); }
