// A body that falls by itself: 15 points tied together, thrown by the blow, stopped by the ground and by walls. The bones follow the points.
import * as T from 'three';
const N = ['Pelvis', 'Spine2', 'Head', 'LUpperArm', 'RUpperArm', 'LForearm', 'RForearm', 'LHand', 'RHand', 'LThigh', 'RThigh', 'LCalf', 'RCalf', 'LFoot', 'RFoot'], I = Object.fromEntries(N.map((n, i) => [n, i])), RAD = [0.12, 0.13, 0.1, 0.08, 0.08, 0.05, 0.05, 0.04, 0.04, 0.1, 0.1, 0.07, 0.07, 0.06, 0.06], MASS = [4, 4, 1.6, 2, 2, 0.9, 0.9, 0.6, 0.6, 3, 3, 1.4, 1.4, 0.9, 0.9];
const HARD = [['Pelvis', 'Spine2'], ['Spine2', 'Head'], ['Spine2', 'LUpperArm'], ['Spine2', 'RUpperArm'], ['LUpperArm', 'RUpperArm'], ['Pelvis', 'LThigh'], ['Pelvis', 'RThigh'], ['LThigh', 'RThigh'], ['Pelvis', 'LUpperArm'], ['Pelvis', 'RUpperArm'], ['LThigh', 'LUpperArm'], ['RThigh', 'RUpperArm'], ['LThigh', 'RUpperArm'], ['RThigh', 'LUpperArm'], ['Head', 'LUpperArm'], ['Head', 'RUpperArm'],
  ['LUpperArm', 'LForearm'], ['LForearm', 'LHand'], ['RUpperArm', 'RForearm'], ['RForearm', 'RHand'], ['LThigh', 'LCalf'], ['LCalf', 'LFoot'], ['RThigh', 'RCalf'], ['RCalf', 'RFoot']];
const FAR = [['LThigh', 'LFoot', 0.42], ['RThigh', 'RFoot', 0.42], ['LUpperArm', 'LHand', 0.22], ['RUpperArm', 'RHand', 0.22], ['LCalf', 'RCalf', 0.15], ['LFoot', 'RFoot', 0.14], ['LCalf', 'Spine2', 0.42], ['RCalf', 'Spine2', 0.42], ['LHand', 'Pelvis', 0.2], ['RHand', 'Pelvis', 0.2], ['LHand', 'Head', 0.2], ['RHand', 'Head', 0.2], ['LForearm', 'Spine2', 0.24], ['RForearm', 'Spine2', 0.24]];
const A = new T.Vector3(), B = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
export function ragdoll(root, b, env, yaw, v, up) {
  const P = N.map((n) => b[n].getWorldPosition(new T.Vector3())), O = P.map((p) => p.clone()), hard = HARD.map(([a, c]) => [I[a], I[c], P[I[a]].distanceTo(P[I[c]])]), far = FAR.map(([a, c, l]) => [I[a], I[c], l * root.scale.x]), s = Math.sin(yaw), c = Math.cos(yaw); let t = 0, still = 0; const h = 1 / 90;
  // for the first moment the body is still stiff: it tips over its feet like a plank before it folds
  const plank = [['LThigh', 'LFoot'], ['RThigh', 'RFoot'], ['Spine2', 'LFoot'], ['Spine2', 'RFoot'], ['Pelvis', 'LFoot'], ['Pelvis', 'RFoot'], ['Head', 'Pelvis'], ['LUpperArm', 'RFoot'], ['RUpperArm', 'LFoot']].map(([a, c]) => [I[a], I[c], P[I[a]].distanceTo(P[I[c]])]);
  // the blow throws the head and chest the most; the feet stay behind for a moment
  const kick = [0.55, 1, 1.25, 1, 1, 0.9, 0.9, 0.8, 0.8, 0.45, 0.45, 0.12, 0.12, 0, 0]; P.forEach((p, i) => { O[i].x -= s * v * kick[i] * h; O[i].z -= c * v * kick[i] * h; O[i].y -= up * kick[i] * h * 0.9; }); { const w = (Math.random() - 0.5) * 1.4 * h; O[3].x += c * w; O[3].z -= s * w; O[4].x -= c * w; O[4].z += s * w; }
  const shape = N.map((n) => b[n].quaternion.clone()), knee = [11, 12], frame = (out) => { Y.copy(P[1]).sub(P[0]).normalize(); X.copy(P[3]).sub(P[4]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); return out.makeBasis(X, Y, Z); };
  // how the hips and chest are turned against that frame at the start
  root.updateWorldMatrix(true, true); const F0 = new T.Quaternion().setFromRotationMatrix(frame(M)).invert(), W = {}; for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) W[n] = F0.clone().multiply(b[n].getWorldQuaternion(new T.Quaternion())); const HX = new T.Vector3(), H0 = {}; { X.copy(P[9]).sub(P[10]); Y.copy(P[1]).sub(P[0]).normalize(); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); H0.q = new T.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)).invert().multiply(b.Pelvis.getWorldQuaternion(new T.Quaternion())); }
  let acc = 0; const HZ = new T.Vector3(), CZ = new T.Vector3(), ZZ = () => Z;
  function tick() {
    t += h; let move = 0; const air = Math.exp(-h * 0.5), stiff = Math.max(0, Math.min(1, (0.62 - t) / 0.3)) * 0.8;
    for (let i = 0; i < P.length; i++) { const p = P[i], o = O[i], x = p.x, y = p.y, z = p.z, dx = (p.x - o.x) * air, dy = (p.y - o.y) * air, dz = (p.z - o.z) * air, l = Math.hypot(dx, dy, dz), k = l > 0.11 ? 0.11 / l : 1; p.x += dx * k; p.y += dy * k - 9.8 * h * h; p.z += dz * k; o.set(x, y, z); move += l; }
    for (let n = 0; n < 9; n++) {
      for (const [i, j, l] of hard) { A.copy(P[j]).sub(P[i]); const d = A.length() || 1e-6, f = (d - l) / d, w = MASS[j] / (MASS[i] + MASS[j]); P[i].addScaledVector(A, f * w); P[j].addScaledVector(A, -f * (1 - w)); }
      if (stiff > 0) for (const [i, j, l] of plank) { A.copy(P[j]).sub(P[i]); const d = A.length() || 1e-6, f = ((d - l) / d) * stiff * 0.5; P[i].addScaledVector(A, f); P[j].addScaledVector(A, -f); }
      for (const [i, j, l] of far) { A.copy(P[j]).sub(P[i]); const d = A.length() || 1e-6; if (d < l) { const f = ((d - l) / d) * 0.5; P[i].addScaledVector(A, f); P[j].addScaledVector(A, -f); } }
      // knees bend only forwards, elbows only backwards
      frame(M); HX.copy(P[9]).sub(P[10]); HX.addScaledVector(Y, -HX.dot(Y)).normalize(); HZ.crossVectors(HX, Y); for (const [a, k, e, dir] of [[9, 11, 13, 1], [10, 12, 14, 1], [3, 5, 7, -1], [4, 6, 8, -1]]) { const Z = dir > 0 ? HZ : CZ.copy(ZZ()); A.copy(P[a]).add(P[e]).multiplyScalar(0.5); B.copy(P[k]).sub(A); const d = B.dot(Z) * dir; if (d < 0.01) { P[k].addScaledVector(Z, (0.01 - d) * dir * 0.6); P[a].addScaledVector(Z, -(0.01 - d) * dir * 0.2); P[e].addScaledVector(Z, -(0.01 - d) * dir * 0.2); } }
      for (let i = 0; i < P.length; i++) { const p = P[i], g = ground(p) + RAD[i] * root.scale.x; if (p.y < g) { const o = O[i]; p.y = g; if (o.y > g) o.y = g; o.x += (p.x - o.x) * 0.22; o.z += (p.z - o.z) * 0.22; } }
    }
    if (env.push && ++wall % 3 === 0) for (const i of [0, 1, 2, 7, 8, 13, 14]) { const [x, z] = env.push(P[i].x, P[i].z, RAD[i]); if (Math.hypot(x - P[i].x, z - P[i].z) < 0.6) { P[i].x = x; P[i].z = z; } }
    still = move / P.length < 0.0016 ? still + h : 0;
  }
  let wall = 0, gt = 0; const gs = new Map(), ground = (p) => { const k = Math.round(p.x * 5) * 100003 + Math.round(p.z * 5); let g = gs.get(k); if (g === undefined) { g = env.ground?.(p.x, p.z, root.position.y + 0.4) ?? root.position.y; if (Math.abs(g - root.position.y) > 1.2) g = root.position.y; gs.set(k, g); } return g; };
  function aim(bone, next, i, j) { bone.getWorldPosition(A); next.getWorldPosition(B); B.sub(A).normalize(); X.copy(P[j]).sub(P[i]).normalize(); q0.setFromUnitVectors(B, X); bone.getWorldQuaternion(q1); q0.multiply(q1); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q0)); bone.updateWorldMatrix(false, true); }
  const turn = (bone, q) => { bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2).multiply(q); bone.updateWorldMatrix(false, true); };
  const api = {
    get t() { return t; }, get still() { return still > 0.25; }, P,
    step(dt) { if (still > 0.6) return; acc = Math.min(acc + dt, 0.1); while (acc >= h) { acc -= h; tick(); } },
    pose() {
      N.forEach((n, i) => b[n].quaternion.copy(shape[i])); frame(M); const f = q1.setFromRotationMatrix(M).clone(); X.copy(P[9]).sub(P[10]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); const hq = new T.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(H0.q); root.updateWorldMatrix(true, true);
      A.copy(P[0]); b.Pelvis.parent.worldToLocal(A); b.Pelvis.position.copy(A); b.Pelvis.updateWorldMatrix(false, true); turn(b.Pelvis, hq); for (const n of ['Spine', 'Spine1', 'Spine2', 'Neck']) { const q = f.clone().multiply(W[n]); if (n === 'Spine') q.slerp(hq.clone().multiply(W.Pelvis.clone().invert().multiply(W.Spine)), 0.6); turn(b[n], q); }
      aim(b.Neck, b.Head, 1, 2); turn(b.Head, b.Neck.getWorldQuaternion(new T.Quaternion()).multiply(W.Neck.clone().invert().multiply(W.Head)));
      for (const S of ['L', 'R']) { aim(b[S + 'UpperArm'], b[S + 'Forearm'], I[S + 'UpperArm'], I[S + 'Forearm']); aim(b[S + 'Forearm'], b[S + 'Hand'], I[S + 'Forearm'], I[S + 'Hand']); aim(b[S + 'Thigh'], b[S + 'Calf'], I[S + 'Thigh'], I[S + 'Calf']); aim(b[S + 'Calf'], b[S + 'Foot'], I[S + 'Calf'], I[S + 'Foot']); }
    },
    hips: (v3) => v3.copy(P[0]), along: () => new T.Vector3().copy(P[1]).sub(P[0]), get faceUp() { frame(M); return Z.y > 0; },
  };
  return api;
}
