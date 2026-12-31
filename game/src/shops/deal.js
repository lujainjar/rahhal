// Buying, hand to hand: a note out of the pocket, the seller takes it, puts it away, reaches down for what you bought and hands it over.
//   const d = deal({ pay: true, give: thing, at: () => place between the two })      thing: { group, hold(m, hand, place, face, k), took() }
//   d.me(m, face, dt)  after your own animation      d.seller(m, face)  after that of the seller      d.over
import * as T from 'three';
import { round } from '../moves/hold.js';
import { grasp, palm, lean, dirTo, fit } from '../moves/ik.js';
const v = () => new T.Vector3(), UP = new T.Vector3(0, 1, 0), A = v(), B = v(), C = v(), P = v(), N = v();
const soft = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * k * (k * (6 * k - 15) + 10); };
let paper = null;
function note() { // a folded banknote, invented: no real one is copied
  if (!paper) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c9b48c'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#7a5a34'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 54); g.lineWidth = 1; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(94, 32, 4 + i * 1.3, 0, 6.3); g.stroke(); } g.fillStyle = '#5c4022'; g.font = '700 26px sans-serif'; g.fillText('10', 16, 42); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const ge = new T.PlaneGeometry(0.135, 0.066, 8, 1), p = ge.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.005); ge.computeVertexNormals(); paper = [ge, new T.MeshStandardMaterial({ map: t, roughness: 0.85, side: T.DoubleSide, emissive: '#6b5a3c', emissiveIntensity: 0.25 })]; }
  const m = new T.Mesh(...paper); m.frustumCulled = false; return m;
}
// a bag with handles; it hangs under the hand and swings a little
export function shopBag(color = '#efe9dc', stripe = '#2f7d5b') {
  const g = new T.Group(), mt = new T.MeshStandardMaterial({ color, roughness: 0.75, side: T.DoubleSide }), W = 0.24, H = 0.27, D = 0.11, ge = new T.BoxGeometry(W, H, D, 8, 8, 4), p = ge.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (y + H / 2) / H, pinch = 1 - 0.62 * u ** 3, belly = 1 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.2)); p.setXYZ(i, x * belly * (1 - 0.12 * u ** 2) + 0.004 * Math.sin(y * 60 + z * 40), y - 0.012 * Math.abs(Math.sin(x * 34)) * (1 - u), z * belly * pinch + 0.005 * Math.sin(x * 47 + y * 31)); }
  ge.computeVertexNormals(); ge.translate(0, -0.12 - H / 2, 0); const body = new T.Mesh(ge, mt); g.add(body); const band = ge.clone().scale(1.012, 0.16, 1.03).translate(0, -0.2, 0); g.add(new T.Mesh(band, new T.MeshStandardMaterial({ color: stripe, roughness: 0.75, side: T.DoubleSide })));
  for (const z of [-0.016, 0.016]) g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-0.07, -0.13, z], [-0.05, -0.05, z * 0.7], [-0.022, -0.004, 0], [0.022, -0.004, 0], [0.05, -0.05, z * 0.7], [0.07, -0.13, z]].map((q) => new T.Vector3(...q))), 18, 0.0045, 6), mt));
  g.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = true; } }); const last = v(); let sx = 0, vx = 0, sz = 0, vz = 0;
  return { group: g, bag: true, materials: () => { const l = new Set(); g.traverse((m) => m.isMesh && l.add(m.material)); return l; },
    hang(at, face, dt) { if (dt > 0) { if (last.distanceTo(at) > 1) last.copy(at); const ax = (at.x - last.x) / dt, az = (at.z - last.z) / dt; last.copy(at); const n = 3, h = Math.min(dt, 0.05) / n; for (let i = 0; i < n; i++) { vx += (-55 * sx - 4 * vx + (az * 5)) * h; sx += vx * h; vz += (-55 * sz - 4 * vz - (ax * 5)) * h; sz += vz * h; } sx = Math.max(-0.5, Math.min(0.5, sx)); sz = Math.max(-0.5, Math.min(0.5, sz)); } g.position.copy(at); g.rotation.set(-sx * 0.35, 0, -sz * 0.35, 'YXZ'); g.rotateOnWorldAxis(UP, face); },
    free() { g.removeFromParent(); g.traverse((m) => m.isMesh && m.geometry.dispose()); } };
}
// hand: where your hand goes with it afterwards. thing: a bag (shopBag) or a meal with put(at, up, face)
export function deal({ scene, pay = true, give = null, y = 1.12, between, sound = () => {}, done = () => {} }) {
  const n = pay ? note() : null; if (n) { n.visible = false; scene.add(n); } if (give) { give.group.visible = false; scene.add(give.group); }
  const T1 = pay ? 1.75 : 0, END = T1 + (give ? 1.65 : 0), hang = give?.bag, side = hang ? 'L' : 'R'; let t = 0, over = false, passed = false, paid = false, dtNow = 0; const mid = v();
  const pocket = (m, face, s, o) => { m.b[s + 'Thigh'].getWorldPosition(o); return o.add(dirTo(face, 0.06, 0.0, s === 'R' ? -0.09 : 0.09, C)); };
  // a hand goes from one place to another, with a small curve, and what it holds goes along
  const go = (m, face, s, from, to, k, up, fwd, amount = 1) => { P.copy(from).lerp(to, k); P.y += Math.sin(Math.PI * k) * 0.06; grasp(m.b, s, P, up, amount, { face, fwd }); return palm(m.b, s); };
  const pinch = (h, face) => { fit(n, h); n.position.addScaledVector(h.fwd, 0.055).addScaledVector(h.up, 0.02).addScaledVector(h.out, -0.02); n.quaternion.setFromAxisAngle(UP, face + Math.PI / 2); n.rotateX(-0.9); };
  const stretch = (m, face, k, s) => { m.b[s + 'UpperArm'].getWorldPosition(A); const far = Math.max(0, Math.min(0.42, (Math.hypot(mid.x - A.x, mid.z - A.z) - 0.5) * 1.15)); lean(m.b.Spine, face, far * k * 0.5); lean(m.b.Spine1, face, far * k * 0.5, 0, (s === 'R' ? 0.25 : -0.25) * k); lean(m.b.Head, face, -far * k * 0.5); };
  const FL = (face, s, o = v()) => dirTo(face, 1, -0.06, s === 'R' ? 0.22 : -0.22, o), start = v(), upPay = (face, s) => dirTo(face, 0, 1, s === 'R' ? 0.55 : -0.55, N).normalize();
  const api = {
    get over() { return over; }, get t() { return t; }, get left() { return Math.max(0, END - t); }, give,
    stop() { if (over) return; over = true; n?.removeFromParent(); if (give) give.group.visible = true; done(); },
    me(m, face, dt) {
      if (over) return; dtNow = dt; t += dt; between(mid, y); mid.y = y; if (t >= END) { api.stop(); return; }
      if (pay && t < 1.45) { const a = soft(0, 0.32, t), b = soft(0.36, 0.78, t), c = soft(1.0, 1.42, t), k = a * (1 - c); stretch(m, face, b * (1 - c), 'R'); pocket(m, face, 'R', start); m.hands.R = t < 1 ? 'pinch' : null; const to = B.copy(mid).add(dirTo(face, -0.05, 0, -0.02, C)).clone(), h = go(m, face, 'R', start, to, b, upPay(face, 'R').clone().lerp(UP, 1 - b), FL(face, 'R').lerp(dirTo(face, 0.25, -1, 0, C), 1 - b).clone().normalize(), k); if (t > 0.34 && t < 0.98) { n.visible = true; pinch(h, face); } if (!paid && t > 0.36) { paid = true; sound('note'); } }
      if (give) { const q = t - T1, b = soft(0.55, 0.98, q), c = soft(1.12, 1.6, q), k = b * (1 - (hang ? c : 0)); if (b > 0) { stretch(m, face, b * (1 - c), side); round(m, side, hang ? 0.009 : give.m?.girth ?? 0.036); if (hang) { m.b[side + 'Hand'].getWorldPosition(start); const h = go(m, face, side, start, mid, b, upPay(face, side).clone(), FL(face, side), k); if (q > 1.04) { give.hang(h.at, face, dt); } } else { m.b[side + 'Hand'].getWorldPosition(start); const to = api.home?.(v()) ?? start.clone(), g = B.copy(mid).add(dirTo(face, -0.05, 0, 0, C)).clone().lerp(to, c); const h = go(m, face, side, start, g, b, UP, null, b); if (q > 1.04) { give.put(h, face); } } if (q > 1.04 && !passed) { passed = true; sound(hang ? 'bag' : 'cup'); } } }
    },
    seller(m, face) {
      if (over) return; if (mid.lengthSq() === 0) return; m.hands.L = m.hands.R = null;
      if (pay && t < T1 + 0.1) { const b = soft(0.5, 0.92, t), c = soft(1.0, 1.42, t), d = soft(1.45, 1.75, t); if (b > 0 && d < 1) { stretch(m, face, b * (1 - c), 'R'); m.b.RHand.getWorldPosition(start); pocket(m, face, 'R', A); const till = A.clone().add(dirTo(face, 0.26, 0.12, 0.1, C)), h = go(m, face, 'R', B.copy(mid).add(dirTo(face, -0.05, 0, 0.02, C)).clone(), till, c, upPay(face, 'R').clone(), FL(face, 'R'), b * (1 - d)); m.hands.R = t > 0.9 ? 'pinch' : 'flat'; if (t >= 0.98) { n.visible = t < 1.42; pinch(h, face); } } }
      if (give) { const q = t - T1; if (q > 0) { const a = soft(0, 0.36, q), b = soft(0.42, 0.92, q), c = soft(1.12, 1.5, q), k = a * (1 - c); stretch(m, face, b * (1 - c), 'R'); lean(m.b.Spine1, face, 0.3 * a * (1 - b)); pocket(m, face, 'R', A); const low = A.clone().add(dirTo(face, 0.27, hang ? 0.34 : 0.16, 0.12, C)), h = go(m, face, 'R', low, B.copy(mid).add(dirTo(face, -0.04, hang ? 0.02 : 0, 0.03, C)).clone(), b, hang ? upPay(face, 'R').clone() : UP, hang ? FL(face, 'R') : null, k); round(m, 'R', hang ? 0.009 : give.m?.girth ?? 0.036, q >= 1.08); give.group.visible = q > 0.3; if (q > 0.3 && q <= 1.04) hang ? give.hang(h.at, face, dtNow) : give.put(h, face); } }
    },
  };
  return api;
}
