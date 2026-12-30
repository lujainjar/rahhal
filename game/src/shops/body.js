// Puts a person in a chair and moves their arm, on top of whatever animation is playing. Works for every person with Bip01 bones.
import * as T from 'three';
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), P = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
export function bones(root) {
  const o = {}; root.traverse((b) => { if (b.isBone || /^Bip01/.test(b.name)) o[b.name.replace(/^Bip01[_ ]?/, '').replace(/[_ ]/g, '')] = b; });
  return o.LThigh && o.RThigh && o.LCalf && o.RCalf && o.RUpperArm && o.RForearm && o.RHand ? o : null;
}
// turn a bone so that the next one lies in this direction
function aim(bone, next, dir) {
  bone.getWorldPosition(A); next.getWorldPosition(B); B.sub(A).normalize(); q0.setFromUnitVectors(B, C.copy(dir).normalize());
  bone.getWorldQuaternion(q1); q0.multiply(q1); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q0)); bone.updateWorldMatrix(false, true);
}
const dir = (face, f, u, s, v = D) => v.set(Math.sin(face) * f + Math.cos(face) * s, u, Math.cos(face) * f - Math.sin(face) * s); // forward, up, to the person's left
export const hipOf = (b, root) => { root.updateWorldMatrix(true, true); return b.LThigh.getWorldPosition(A).y - root.position.y; };
export function sit(b, root, face, { drop = 0, feet = -1 } = {}) {
  root.updateWorldMatrix(true, true);
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    aim(b[s + 'Thigh'], b[s + 'Calf'], dir(face, 1, -0.06 - drop, k * 0.13));
    aim(b[s + 'Calf'], b[s + 'Foot'], dir(face, feet < 0 ? 0.1 : feet, -1, k * 0.02));
    const toe = b[s + 'Toe0']; if (toe) aim(b[s + 'Foot'], toe, dir(face, 1, -0.28, k * 0.16));
  }
}
// bring a hand to a point in the world; the elbow points out and down
export function reach(b, side, to, face, amount = 1, grab = null) {
  const u = b[side + 'UpperArm'], f = b[side + 'Forearm'], h = b[side + 'Hand']; if (!u || !f || !h) return;
  u.updateWorldMatrix(true, true); const S = u.getWorldPosition(new T.Vector3()), E = f.getWorldPosition(new T.Vector3()), W = h.getWorldPosition(new T.Vector3()), a = S.distanceTo(E), c = E.distanceTo(W);
  P.copy(W).lerp(to, amount); const d = P.clone().sub(S), l = Math.min(d.length(), (a + c) * 0.985); d.normalize(); const x = (a * a - c * c + l * l) / (2 * l), y = Math.sqrt(Math.max(0, a * a - x * x));
  const pole = dir(face, grab ? 0.1 : -0.25, -1, (grab ? 0.85 : 0.55) * (side === 'L' ? 1 : -1), new T.Vector3()); pole.addScaledVector(d, -pole.dot(d)).normalize();
  const el = S.clone().addScaledVector(d, x).addScaledVector(pole, y); aim(u, f, el.clone().sub(S)); f.getWorldPosition(E); aim(f, h, S.clone().addScaledVector(d, l).sub(E));
  const g = b[side + 'Finger2'] ?? b[side + 'Finger1']; if (grab && g) { h.getWorldPosition(W); aim(h, g, grab.clone().sub(W)); } // the fingers point at the cup
}
export { dir };
