// A mouth that moves with the words, and hands that talk along, for the player and for everybody else.
//   speak(w, who, { text, sound }) -> { done, end() }     who: null for the player, or a person of src/missions/people.js
// With a recording the mouth follows its loudness (sound() gives 0 to 1); without one it follows the letters of the text at the speed people talk.
import * as T from 'three';
import { limb, palm } from '../moves/ik.js';
import { shut } from '../moves/hold.js';

const RATE = 13.5, OPEN = /[اأآإىةويaeiou]/i, SHUT = /[بمفpbmf]/i, talking = new Map(); let hooked = false;
export const seconds = (text) => Math.max(1.1, text.replace(/[^\p{L}\p{N} ]/gu, '').length / RATE + (text.match(/[.!?؟،,]/g)?.length ?? 0) * 0.16);
const target = new T.Vector3(), right = new T.Vector3(), fwd = new T.Vector3(), q = new T.Quaternion();

function hook(w) {
  if (hooked) return; hooked = true;
  w.tick.push((dt) => { for (const s of [...talking.values()]) {
    s.t += dt; let want = 0;
    if (!s.over) {
      const real = s.sound?.();
      if (real != null) want = Math.min(1, real * 1.25);
      else if (s.t < s.len) { const i = Math.floor((s.t / s.len) * s.text.length), c = s.text[i] ?? ' '; want = /[\s.!?؟،,]/.test(c) ? 0.04 : SHUT.test(c) ? 0.08 : OPEN.test(c) ? 0.62 + 0.3 * Math.sin(i * 2.3) : 0.3 + 0.12 * Math.sin(i * 1.7); }
    }
    s.jaw += (want - s.jaw) * Math.min(1, dt * 17); s.k += ((s.over ? 0 : 1) - s.k) * Math.min(1, dt * (s.over ? 5 : 9));
    const m = s.move(); m?.jaw(s.jaw); if (s.over && s.k < 0.02) { m?.jaw(0); s.stand?.fadeOut(0.2); talking.delete(s.key); }
  } });
}
export function speak(w, who, { text, sound = null }) {
  hook(w); const key = who ?? w, old = talking.get(key); if (old) old.over = true;
  const s = { key, who, text, sound, t: 0, len: seconds(text), jaw: old?.jaw ?? 0, k: old?.k ?? 0, over: false, stand: old?.stand ?? null, move: () => (who ? who.m : w.move) };
  // standing, the player uses the recorded "talk" movement, like everybody else does
  if (!who && !w.hold && !w.ride && w.act?.talk) { const a = w.act.talk; a.reset().setEffectiveWeight(4).fadeIn(0.25).play(); s.stand = a; } else if (!who) s.stand = null;
  talking.set(key, s); return { len: s.len, end() { if (!s.over) { s.over = true; s.stand?.fadeOut(0.3); } } };
}
// somebody who sits: the hands leave the knees while they speak. Call it after the seat has placed the body
export function gesture(w, who, body, { hands = ['L', 'R'], face = 0, size = 1 } = {}) {
  const s = talking.get(who ?? w), mv = who ? who.m : w.move, b = mv?.b; if (!s || !b || s.k < 0.02) return;
  body.updateWorldMatrix(true, true); right.set(Math.cos(face), 0, -Math.sin(face)); fwd.set(Math.sin(face), 0, Math.cos(face));
  const held = mv.bus && mv.hands ? (mv.hands.L === 'fist' ? 'L' : mv.hands.R === 'fist' ? 'R' : null) : null; // standing in the bus: that hand stays on the pole, the other one talks
  for (const h of held ? [held === 'L' ? 'R' : 'L'] : hands) {
    const d = h === 'L' ? 1 : -1, t = s.t + (h === 'L' ? 0 : 0.9), up = Math.max(0, Math.sin(t * 2.1) * 0.6 + Math.sin(t * 3.7 + 1) * 0.4), k = s.k * (0.8 + 0.2 * up) * size;
    b.Spine1.getWorldPosition(target).addScaledVector(right, d * (0.25 + 0.06 * Math.sin(t * 1.7))).addScaledVector(fwd, 0.3 + 0.05 * Math.sin(t * 2.6)); target.y += 0.1 + 0.11 * up; // chest height, below the chin: the camera in front sees the hands and the face
    limb(b[h + 'UpperArm'], b[h + 'Forearm'], b[h + 'Hand'], target, k); // the palm looks a little up and to the middle, the wrist goes on in the line of the arm and turns with the words; the fingers open and close loosely
    turnPalm(b, h, face, d, k, t); const o = 0.5 + 0.5 * Math.sin(t * 2.1 + 0.6) * up; for (let i = 1; i < 5; i++) { const c = 0.16 + 0.1 * i - 0.2 * o + 0.07 * Math.sin(t * 2.7 - i * 0.5); LOOSE[i][0] = c * 0.75; LOOSE[i][1] = c * 1.1 + 0.08; LOOSE[i][2] = c * 0.6 + 0.05; } shut(b, h, LOOSE, Math.min(1, k * 1.2)); right.set(Math.cos(face), 0, -Math.sin(face));
  }
}
const LOOSE = [[0.2, 0.1, 0, 0.18], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], M = new T.Matrix4(), F = new T.Vector3(), U = new T.Vector3(), X = new T.Vector3(), W = new T.Vector3(), HQ = new T.Quaternion(), PQ = new T.Quaternion(), GQ = new T.Quaternion();
function turnPalm(b, h, face, d, k, t) {
  const hand = b[h + 'Hand'], p = palm(b, h); hand.getWorldPosition(W); b[h + 'Forearm'].getWorldPosition(F); F.subVectors(W, F).normalize(); F.y += 0.12 * Math.sin(t * 2.9); F.addScaledVector(right, -d * (0.15 + 0.1 * Math.sin(t * 1.9))).normalize();
  U.set(0, 0.75, 0).addScaledVector(right, d * (0.6 + 0.25 * Math.sin(t * 1.3))); U.addScaledVector(F, -U.dot(F)).normalize(); X.crossVectors(U, F); GQ.setFromRotationMatrix(M.makeBasis(X, U, F)).multiply(PQ.copy(p.q).invert()); hand.getWorldQuaternion(HQ); GQ.multiply(HQ); HQ.slerp(GQ, Math.min(1, k)); hand.parent.getWorldQuaternion(PQ).invert(); hand.quaternion.copy(PQ.multiply(HQ)); hand.updateWorldMatrix(false, true);
}
export const speaking = (w, who = null) => talking.has(who ?? w);
