// One blow: a recorded punch or kick that is bent, at the last moment, so that the fist really ends on the other one.
//   const s = blow(m, 'jab', { aim: (v) => v or null, hit: () => ..., travel })     m: the body, src/moves/layer.js
//   s.pose() after every mixer.update();  s.on is false when it is over;  s.stop() when somebody hits them first
import * as T from 'three';
import { limb } from './ik.js';
// from: where the recorded move starts, so that the hit comes about a quarter of a second after the key. rest: seconds after the hit before the next one
export const BLOWS = {
  jab: { from: 0.1, limb: 'L', rest: 0.13, near: 0.86, power: 0.8, side: 0.2 }, cross: { from: 0.12, limb: 'R', rest: 0.17, near: 0.84, power: 1, side: -0.3 }, hook: { from: 0.14, limb: 'R', rest: 0.32, near: 0.78, power: 1.35, side: 1.1 },
  upper: { from: 0.14, limb: 'R', rest: 0.32, near: 0.72, power: 1.4, side: 0 }, kick: { from: 0.18, limb: 'RF', low: true, rest: 0.42, near: 0.98, power: 1.5, side: 0 }, over: { from: 0.1, limb: null, rest: 0.26, near: 1.05, power: 1.3, side: 0.2 },
};
const V = new T.Vector3(), S = new T.Vector3(), D = new T.Vector3();
export function blow(m, name, { aim = null, hit = null, speed = 1.05, travel = null, legs = 1, free = true } = {}) {
  const B = BLOWS[name], h = m.play(name, { from: B.from, speed, fade: 0.09, out: 0.26, legs, travel }); if (!h) return null; const at = h.clip.hit; h.to = Math.min(h.clip.len, at + B.rest + 0.34);
  const s = {
    name, h, B, done: false, get on() { return h.on; }, get left() { return (at - h.t) / speed; }, wait: (at - B.from) / speed + B.rest, stop(t = 0.12) { h.stop(t); s.done = true; },
    pose() {
      const d = h.t - at; if (!s.done && d >= 0) { s.done = true; s.landed = hit?.(s); } if (!aim || !B.limb || !free) return; const k = d < 0 ? 1 + d / 0.13 : s.landed === false ? 0 : 1 - d / 0.17; if (k <= 0 || !h.on) return;
      const t = aim(V, B); if (!t) return; const foot = B.limb === 'RF', [u, f, e] = foot ? ['RThigh', 'RCalf', 'RFoot'] : [B.limb + 'UpperArm', B.limb + 'Forearm', B.limb + 'Hand'], b = m.b; b[u].getWorldPosition(S); D.copy(t).sub(S); const l = D.length(); if (l > (foot ? 1.35 : 1.05)) return;
      t.addScaledVector(D, -(foot ? 0.2 : 0.17) / l); limb(b[u], b[f], b[e], t, k * k * (3 - 2 * k) * h.w);
    },
  };
  return s;
}
