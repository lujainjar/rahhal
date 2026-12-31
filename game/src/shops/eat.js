// Eating and drinking: the hand takes the thing, brings it to the lips, the mouth opens, bites and chews.
//   lips(b, v)                          where the mouth is
//   sip(m, meal, { home, t, face, left })     one sip or bite, t from 0 to 1; home: where it stands on the table, or null when it is in the hand anyway
//   carry(m, meal, face)                in the hand while walking        both(m, meal, face)  a box in two hands
//   rest(m, at, face, side)             a hand that lies on the table
// m is a body of src/moves/layer.js. All places are in the world.
import * as T from 'three';
import { grasp, palm, lean, dirTo, limb } from '../moves/ik.js';
import { round } from '../moves/hold.js';
import { cutlery } from './meals.js';
const v = () => new T.Vector3(), UP = new T.Vector3(0, 1, 0), A = v(), B = v(), C = v(), H = v(), X = v(), Y = v(), Z = v(), W = v(), M = new T.Matrix4(), Q = new T.Quaternion(), PQ = new T.Quaternion();
const soft = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); }; // a hand that starts and stops softly
export const LONG = (meal) => (meal.tool || meal.kind === 'falafel' ? 3.1 : meal.eat ? 2.7 : 3.2); // seconds for one bite or sip
export function lips(b, o) { const u = b.MUpperLip, l = b.MBottomLip; if (u && l) { u.updateWorldMatrix(true, false); l.updateWorldMatrix(true, false); u.getWorldPosition(o); l.getWorldPosition(W); return o.add(W).multiplyScalar(0.5); } (b.Head ?? b.Neck).getWorldPosition(o); o.y += 0.03; return o; }
// turn an object so that its own up lies along `axis` and its front stays towards `face`
function stand(o, at, axis, face) { Y.copy(axis).normalize(); Z.copy(dirTo(face, 1, 0, 0, C)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); if (o.parent) { o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(PQ).invert(); o.quaternion.copy(PQ.multiply(Q)); o.position.copy(at); o.parent.worldToLocal(o.position); } else { o.quaternion.copy(Q); o.position.copy(at); } }
export const put = stand;
const axis = v(), at = v(), P1 = v();
// how a cup or a sandwich is turned at the mouth, and where its foot is then
function atMouth(b, meal, face, tilt, a, o) {
  lips(b, P1); const s = Math.sin(tilt), c = Math.cos(tilt); dirTo(face, -s, c, 0, a); const back = dirTo(face, -c, -s, 0, B);
  if (meal.eat) return o.copy(P1).addScaledVector(a, -meal.top + 0.012).add(dirTo(face, 0.004, 0, 0, B)); // the end you bite goes a little way in
  return o.copy(P1).addScaledVector(back, -meal.wide).addScaledVector(a, -meal.rim + 0.004); // the edge of the cup touches the lips
}
export function sip(m, meal, { home = null, t, face, left = 1, hand = 'R', carry: from = null }) {
  const b = m.b, spoon = meal.tool || meal.kind === 'falafel'; if (spoon) return pick(m, meal, { home: home ?? from, t, face, hand });
  const out = home ? soft(0, 0.17, t) : 1, up = soft(0.17, 0.42, t) * (1 - soft(0.64, 0.88, t)), back = home ? 1 - soft(0.9, 1, t) : 1, drink = soft(0.4, 0.48, t) * (1 - soft(0.58, 0.68, t)), full = home ?? from;
  // the back leans to the food, the head goes back to drink
  const S = b.Spine1; { A.copy(full); b.UpperArm; b[hand + 'UpperArm'].getWorldPosition(B); const far = A.distanceTo(B); const p = Math.max(0, Math.min(0.34, (far - 0.56) * 1.1)) * Math.max(out * back * (1 - up), 0) + 0.07 * up; lean(b.Spine, face, p * 0.5); lean(S, face, p * 0.5); }
  lean(b.Neck, face, meal.eat ? 0.1 * up : 0.1 * up - 0.2 * drink); lean(b.Head, face, meal.eat ? 0.08 * up + 0.1 * drink : -0.24 * drink);
  if (meal.eat) { m.jaw(t < 0.52 ? soft(0.33, 0.43, t) * 0.9 * (1 - soft(0.47, 0.53, t)) : 0); if (t > 0.53 && t < 0.56) m.chew(2.1); } else m.jaw(0.16 * drink);
  const tilt = meal.eat ? 0.5 : meal.kind === 'glass' ? 0.12 : 0.12 + (0.5 + 0.55 * (1 - left)) * drink; atMouth(b, meal, face, tilt, axis, at);
  // on the way: a curve that swings out a little, not a straight line
  A.copy(full); if (!home) { A.copy(from); } const g = meal.grip; P1.copy(A).lerp(at, up); const bow = Math.sin(Math.PI * up) * 0.045; P1.add(dirTo(face, bow, bow * 0.4, 0, B)); axis.lerp(home ? UP : dirTo(face, -0.16, 1, 0.1, B), 1 - up).normalize();
  const k = out * back, hold = P1.clone().addScaledVector(axis, g); if (k < 1) hold.add(dirTo(face, 0, 0.02 * Math.sin(Math.PI * k), (hand === 'R' ? -1 : 1) * 0.05 * (1 - k), B)); round(m, hand, meal.girth, k < 0.75); grasp(b, hand, hold, axis, k, { face });
  const inHand = !home || (t > 0.17 && t < 0.89); meal.lift(inHand); if (inHand) { const p = palm(b, hand); stand(meal.group, p.at.clone().addScaledVector(p.up, -g), p.up, face); } else stand(meal.group, home, UP, face);
  return { took: t > 0.5, crumbs: meal.eat && t > 0.5 && t < 0.53 };
}
// with a spoon, a fork or two fingers: the plate stays where it is
function pick(m, meal, { home, t, face, hand }) {
  const b = m.b, tool = meal.tool ? (meal.spoon ??= cutlery(meal.tool)) : null; if (tool && !tool.parent && meal.group.parent) { let q = meal.group.parent; while (q.parent) q = q.parent; q.add(tool); }
  const out = soft(0, 0.16, t), up = soft(0.27, 0.47, t) * (1 - soft(0.58, 0.8, t)), back = 1 - soft(0.88, 1, t), k = out * back, full = t > 0.25 && t < 0.53;
  b[hand + 'UpperArm'].getWorldPosition(B); const far = Math.max(0, Math.min(0.32, (B.distanceTo(home) - 0.6) * 1.0)), p = 0.1 * k + far * k * (1 - up) + 0.1 * up; lean(b.Spine, face, p * 0.5); lean(b.Spine1, face, p * 0.5); lean(b.Neck, face, 0.12 * up); lean(b.Head, face, 0.1 * up + 0.1 * k * (1 - up));
  m.jaw(soft(0.36, 0.45, t) * 0.75 * (1 - soft(0.51, 0.57, t))); if (t > 0.57 && t < 0.6) m.chew(1.9);
  const dig = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.14) / 0.14))), R = hand === 'R' ? 1 : -1, food = A.copy(home).add(dirTo(face, -0.03 + 0.05 * soft(0.14, 0.26, t), meal.kind === 'bowl' ? 0.05 - 0.018 * dig : 0.066 - 0.026 * dig, -0.02 * R, B)).clone();
  // the spoon: which way it points, and where its tip is
  const dish = dirTo(face, 0.8, -0.5, 0.35 * R, v()), mouth = dirTo(face, -0.42, 0.05, 0.9 * R, v()), dir = dish.lerp(mouth, up).normalize(); lips(b, P1); if (tool) P1.addScaledVector(dir, 0.008); const tip = food.lerp(P1, up).add(dirTo(face, 0.05 * Math.sin(Math.PI * up), 0, 0, B)), L = tool ? 0.125 : 0.02;
  if (k < 1) tip.add(dirTo(face, 0, 0.05 * (1 - k), 0, B)); const wrist = tip.clone().addScaledVector(dir, -L); m.hands[hand] = tool ? 'spoon' : 'food';
  grasp(b, hand, wrist.addScaledVector(dir, tool ? 0 : -0.065), dirTo(face, -0.12, 1, -0.25 * R, axis), k, { face, fwd: dir });
  const h = palm(b, hand); if (tool) { tool.visible = true; const d = h.fwd, at2 = H.copy(h.at).addScaledVector(h.up, 0.012).addScaledVector(h.out, -0.012); if (k > 0.35) { X.crossVectors(UP, d).normalize(); Y.crossVectors(d, X); tool.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, d)); tool.position.copy(at2); } else lay(tool, home, face, R); }
  if (meal.morsel) { meal.morsel.visible = full; if (full) { const o = tool ? tool.localToWorld(W.set(0, 0.006, 0.12)) : W.copy(h.at).addScaledVector(h.fwd, 0.055).addScaledVector(h.out, 0.004); meal.morsel.parent.updateWorldMatrix(true, false); meal.morsel.position.copy(meal.morsel.parent.worldToLocal(o)); } }
  return { took: t > 0.26, crumbs: false };
}
// the spoon next to the plate
function lay(tool, home, face, R) { tool.position.copy(home).add(dirTo(face, -0.02, 0.006, -0.16 * R, B)); tool.rotation.set(0, face, 0); }
export function setTable(meal, face, scene) { if (!meal.tool) return; const s = (meal.spoon ??= cutlery(meal.tool)); if (!s.parent) scene.add(s); lay(s, meal.group.getWorldPosition(new T.Vector3()), face, 1); }
export function clearTable(meal) { meal.spoon?.removeFromParent(); meal.spoon = null; }
// while walking: in front of the chest, a little lower when you run. It moves with the body
export function handAt(m, meal, face, o, hand = 'R') { const b = m.b, R = hand === 'R' ? -1 : 1; b.Spine2.updateWorldMatrix(true, false); b.Spine2.getWorldPosition(A); b.Pelvis.getWorldPosition(B); o.copy(A).lerp(B, 0.42); o.add(dirTo(face, meal.eat ? 0.27 : 0.3, meal.eat ? 0.02 : -0.03, R * 0.16, C)); return o; }
export function carry(m, meal, face, hand = 'R') { const p = handAt(m, meal, face, v(), hand); round(m, hand, meal.girth); grasp(m.b, hand, p.addScaledVector(dirTo(face, -0.16, 1, hand === 'R' ? 0.1 : -0.1, axis).normalize(), meal.grip), axis, 1, { face }); const h = palm(m.b, hand); stand(meal.group, h.at.clone().addScaledVector(h.up, -meal.grip), h.up, face); }
export function both(m, meal, face, lift = 0) {
  const b = m.b, w = meal.kind === 'box' ? 0.12 : 0.086, h = meal.kind === 'box' ? 0.035 : 0.05; b.Spine2.getWorldPosition(A); b.Pelvis.getWorldPosition(B); const c = v().copy(A).lerp(B, 0.55).add(dirTo(face, 0.31, lift, 0, C)); m.hands.L = m.hands.R = 'flat';
  for (const [s, k] of [['R', -1], ['L', 1]]) grasp(b, s, c.clone().add(dirTo(face, -0.02, h, k * (w + 0.004), C)), dirTo(face, 0.1, 1, k * -0.25, axis), 1, { face, fwd: dirTo(face, 1, -0.05, k * -0.25, v()) }); stand(meal.group, c, UP, face);
}
// a plate or a saucer on the open hand of the one who serves: palm up, thumb outside
export function tray(m, meal, face, to = null, k = 0, hand = 'R') {
  const R = hand === 'R' ? -1 : 1, b = m.b; b.Spine2.getWorldPosition(A); b.Pelvis.getWorldPosition(B); const c = v().copy(A).lerp(B, 0.35).add(dirTo(face, 0.36, 0, R * 0.13, C)); if (to) c.lerp(to, k); const upright = !meal.eat && !/cup|mug/.test(meal.kind) || meal.hand;
  if (upright) { round(m, hand, meal.girth); grasp(b, hand, c.addScaledVector(UP, meal.grip), UP, 1, { face }); const h = palm(b, hand); stand(meal.group, h.at.clone().addScaledVector(UP, -meal.grip), UP, face); return; }
  if (k > 0) lean(b.Spine1, face, 0.25 * k); m.hands[hand] = 'flat'; const r = meal.eat ? 0.07 : 0.03; grasp(b, hand, c.clone().add(dirTo(face, -r, 0, R * 0.01, C)), dirTo(face, 0, 0.05, R, axis), 1, { face, fwd: dirTo(face, 1, 0.05, 0, v()) }); const h = palm(b, hand); stand(meal.group, h.at.clone().add(dirTo(face, r, -0.012, 0, C)), UP, face);
}
export function rest(m, p, face, s, k = 1) { const b = m.b, h = b[s + 'Hand']; limb(b[s + 'UpperArm'], b[s + 'Forearm'], h, p, k); m.hands[s] ??= 'flat'; }
