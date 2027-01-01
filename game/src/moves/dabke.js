// The dabke, step by step, for every grown-up of the crowd. Six counts, the line moves to the right:
//   1 left foot crosses in front   2 right foot beside it   3 left crosses again   4 right beside it   5 left foot kicks   6 left foot stamps
// Neighbours hold hands. The leader at the right end (lawih) swings his prayer beads.
// makeDabke(gltf) adds the clips "dabke" and "lawih" before the crowd is baked. Whoever dances moves along the line by gone(t).
import * as T from 'three';
import { bones } from '../shops/body.js';
import { limb, lean } from './ik.js';

export const BEAT = 60 / 112, LEN = BEAT * 6, GAP = 0.64, WIDE = 0.84; // seconds of a count, of the six; metres from one dancer to the next, and of the six steps together
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const BODY = [0.2, 0.43, 0.62, 0.86, 0.94, 0.86]; // where the hips are at each count, metres to the right
const body = (i) => BODY[((i % 6) + 6) % 6] + Math.floor(i / 6) * WIDE;
const hips = (u) => { const i = Math.floor(u), t = u - i, a = body(i - 1), b = body(i), c = body(i + 1), d = body(i + 2); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
export const gone = (t) => hips(t / BEAT) - BODY[0];
// [when it lands, metres right, ahead]. Before that it is in the air for half a count
const L = [[-1, -0.11, 0], [0, 0.28, 0.13], [2, 0.7, 0.13], [5, 0.73, 0], [6, 1.12, 0.13]], R = [[-3, 0.11, 0], [1, 0.53, 0], [3, 0.95, 0], [7, 1.37, 0]], AIR = 0.56;
function foot(l, u, left) {
  let i = 0; while (i < l.length - 2 && l[i + 1][0] <= u) i++; const a = l[i], b = l[i + 1];
  if (left && b[0] === 5) { // the kick, and the stamp
    if (u < 3.3) return [a[1], a[2], 0, 0]; const up = ease((u - 3.3) / 0.75), down = ease((u - 4.5) / 0.5), k = up * (1 - down); return [mix(mix(a[1], 0.9, up), b[1], down), mix(mix(a[2], 0.42, up), b[2], down), 0.3 * k, -0.5 * k];
  }
  const k = ease((u - (b[0] - AIR)) / AIR), h = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - (b[0] - AIR)) / AIR))); return [mix(a[1], b[1], k), mix(a[2], b[2], k) + (b[2] > 0.1 ? 0.05 * h : 0), 0.085 * h, 0.35 * h * (1 - k)];
}
// the leader's free hand, seen from him: to his right, up, ahead. Once round in three counts
export const beads = (t) => { const a = (t / BEAT / 3) * Math.PI * 2; return [0.4 + Math.sin(a) * 0.07, 1.66 + Math.cos(a) * 0.07, 0.16]; };

export function makeDabke(g) {
  const root = g.scene, b = bones(root), idle = g.animations.find((a) => /idle/i.test(a.name)); if (!b?.Pelvis || !idle || g.animations.some((a) => a.name === 'dabke')) return;
  const mx = new T.AnimationMixer(root); mx.clipAction(idle).play(); mx.setTime(0.1); root.updateMatrixWorld(true); const all = []; root.traverse((o) => o.isBone && all.push(o));
  const keep = all.map((o) => o.quaternion.clone()), P0 = b.Pelvis.getWorldPosition(new T.Vector3()), pos0 = b.Pelvis.position.clone(), F = {}, V = new T.Vector3(), W = new T.Vector3(), q = new T.Quaternion(), q1 = new T.Quaternion(), X = new T.Vector3(1, 0, 0), AHEAD = new T.Vector3(0, 0, 1), N = Math.round(LEN * 20), size = P0.y / 0.95;
  for (const s of ['L', 'R']) F[s] = { y: b[s + 'Foot'].getWorldPosition(new T.Vector3()).y, q: b[s + 'Foot'].getWorldQuaternion(new T.Quaternion()) };
  for (const name of ['dabke', 'lawih']) {
    const times = new Float32Array(N + 1), rot = all.map(() => new Float32Array((N + 1) * 4)), at = new Float32Array((N + 1) * 3);
    for (let n = 0; n <= N; n++) {
      const t = (n / N) * LEN, u = t / BEAT, x = hips(u), kick = ease((u - 3.3) / 0.6) * (1 - ease((u - 4.5) / 0.4)), stamp = Math.exp(-(((u - 5.08) / 0.16) ** 2)), bob = Math.sin(Math.PI * u) ** 2; times[n] = t;
      all.forEach((o, i) => o.quaternion.copy(keep[i])); b.Pelvis.position.copy(pos0); root.updateMatrixWorld(true);
      V.set(P0.x, P0.y - 0.055 * size + 0.032 * bob + 0.02 * kick - 0.045 * stamp, P0.z - 0.03 * kick); b.Pelvis.position.copy(b.Pelvis.parent.worldToLocal(V)); b.Pelvis.updateWorldMatrix(false, true);
      lean(b.Spine, 0, 0.05 - 0.1 * kick + 0.09 * stamp); lean(b.Spine1, 0, 0.03, 0, (name === 'lawih' ? -0.22 : 0) + 0.06 * Math.sin(Math.PI * u)); lean(b.Head, 0, -0.03 + 0.05 * stamp, 0, name === 'lawih' ? 0.15 : 0);
      for (const [s, l] of [['L', L], ['R', R]]) { const [r, f, h, tip] = foot(l, u, s === 'L'); V.set(-(r - x) * size, F[s].y + h * size, f * size); limb(b[s + 'Thigh'], b[s + 'Calf'], b[s + 'Foot'], V, 1, AHEAD); b[s + 'Foot'].parent.getWorldQuaternion(q1).invert(); b[s + 'Foot'].quaternion.copy(q1.multiply(q.setFromAxisAngle(X, tip).multiply(F[s].q))); b[s + 'Foot'].updateWorldMatrix(false, true); }
      const low = 0.9 + 0.03 * bob - 0.03 * stamp, fwd = 0.05 + 0.1 * kick; limb(b.LUpperArm, b.LForearm, b.LHand, V.set(GAP / 2 - 0.035, low * size, fwd), 1, W.set(0.5, -0.5, -0.7));
      if (name === 'lawih') { const [r, h, f] = beads(t); limb(b.RUpperArm, b.RForearm, b.RHand, V.set(-r, h * size, f), 1, W.set(-0.9, -0.5, -0.1)); } else limb(b.RUpperArm, b.RForearm, b.RHand, V.set(-GAP / 2 + 0.035, low * size, fwd), 1, W.set(-0.5, -0.5, -0.7));
      all.forEach((o, i) => o.quaternion.toArray(rot[i], n * 4)); b.Pelvis.position.toArray(at, n * 3);
    }
    g.animations.push(new T.AnimationClip(name, LEN, [...all.map((o, i) => new T.QuaternionKeyframeTrack(`${o.name}.quaternion`, times, rot[i])), new T.VectorKeyframeTrack(`${b.Pelvis.name}.position`, times, at)]));
  }
  all.forEach((o, i) => o.quaternion.copy(keep[i])); b.Pelvis.position.copy(pos0); mx.stopAllAction(); mx.uncacheRoot(root);
}
