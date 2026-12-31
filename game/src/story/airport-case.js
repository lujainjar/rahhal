// Suitcases, and the hand that pulls one. The hand holds the handle, the arm hangs down and back, the case leans on its two wheels and follows round every corner.
// Who stands still gets it upright beside them; who talks lets go of it.
//   const c = roller('#23485c'); scene.add(c.group);   c.step(b, { x, z, face, speed, hold }, dt, foot)   after the walking animation. b: the bones (mover().b), foot(x, z): height of the ground
//   c.set(x, y, z, yaw)       it stands there by itself          c.to(x, z)   the person at x, z takes it over
import * as T from 'three';
import { dirTo } from '../moves/ik.js';
import { bar, hold as grab } from '../moves/hold.js';
import { box, rod, soft, join } from './airport-make.js';

const wrap = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI, soft_ = (k) => k * k * (3 - 2 * k), near = (dt, k) => 1 - Math.exp(-dt * k);
const S = new T.Vector3(), E = new T.Vector3(), H = new T.Vector3(), AT = new T.Vector3(), UP = new T.Vector3(), FWD = new T.Vector3(), POLE = new T.Vector3(), IN = new T.Vector3(), ROD = 0.05;
let mat = null, shapes = new Map();
const surface = () => (mat ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 }));
// the place 0,0,0 is on the ground between the wheels, on the side of the person who pulls. The case stands behind it (z minus), the handle comes out of the top
export function shell(color, w = 0.44, h = 0.62, d = 0.25) {
  const dark = '#17191b', trim = new T.Color(color).multiplyScalar(0.62), y = 0.075 + h / 2, z = -0.012 - d / 2, l = [soft(w, h, d, 0, y, z, color, 0.055, 0, 3), soft(w + 0.006, h + 0.006, 0.012, 0, y, z, dark, 0.005, 0, 1)];
  for (let i = -2; i <= 2; i++) l.push(soft(0.026, h - 0.15, d + 0.016, i * w * 0.17, y, z, trim, 0.008, 0, 1)); // ribs
  for (const s of [-1, 1]) { l.push(new T.CylinderGeometry(0.036, 0.036, 0.03, 14).rotateZ(Math.PI / 2).translate(s * (w / 2 - 0.05), 0.036, -0.036)); l.push(box(0.05, 0.05, 0.07, s * (w / 2 - 0.05), 0.075, -0.045, dark)); l.push(new T.CylinderGeometry(0.026, 0.026, 0.026, 12).rotateZ(Math.PI / 2).translate(s * (w / 2 - 0.05), 0.026, -d + 0.02)); l.push(box(0.03, 0.05, 0.03, s * (w / 2 - 0.05), 0.06, -d + 0.02, dark)); }
  l.push(soft(0.16, 0.022, 0.03, 0, 0.075 + h + 0.018, z, dark, 0.009, 0, 1), soft(0.03, 0.022, 0.16, w / 2 + 0.014, y, z, dark, 0.009, 0, 1), soft(0.11, 0.05, 0.012, 0, y + h * 0.27, z - d / 2 - 0.008, '#c9ccce', 0.004, 0, 1)); // two grips and the lock
  return join(l.map((g) => (g.attributes.color ? g : tyre(g))));
}
const tyre = (g) => { const q = g.toNonIndexed(), n = q.attributes.position.count; q.deleteAttribute('uv'); q.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(0.012), 3)); return q; };
const pull = () => join([soft(0.2, 0.034, 0.03, 0, 0, 0, '#141517', 0.013, 0, 2), ...[-1, 1].flatMap((s) => [rod(0.0075, 0.0075, 0.52, 7, s * 0.078, -0.525, 0, '#a9adb0'), soft(0.03, 0.04, 0.028, s * 0.078, -0.016, 0, '#141517', 0.009, 0, 1)])]); // 0,0,0: the middle of the grip

export function roller(color = '#23485c', { hand = 'R' } = {}) {
  if (!shapes.has(color)) shapes.set(color, shell(color)); if (!shapes.has('pull')) shapes.set('pull', pull());
  const group = new T.Group(), body = new T.Mesh(shapes.get(color), surface()), grip = new T.Mesh(shapes.get('pull'), surface()), sd = hand === 'L' ? 1 : -1; group.rotation.order = 'YXZ'; group.add(body, grip); for (const m of [body, grip]) m.castShadow = m.receiveShadow = true;
  let L = 1, low = 0, a = null, r = 0, yaw = 0, lean = 0, rest = 1, k = 0, y = 0, lx = 0, lz = 0, bump = 0, last = [0, 0], gx = 0, gz = 0; grip.position.set(0, L, -ROD);
  const api = {
    group, grip, slide: 0, /* metres along the handle, when two hands are on it */ handle(o, along = 0) { group.updateMatrixWorld(true); return o.set(along, grip.position.y, -ROD).applyMatrix4(group.matrixWorld); }, get held() { return k; }, get lean() { return lean; }, get length() { return L; },
    set(x, h, z, f) { group.position.set(x, h, z); group.rotation.set(0, f, 0); a = null; k = 0; lean = 0; },
    // somebody else takes it: from where the handle is now it comes to them
    to(x, z) { const [hx, hz] = last; a = Math.atan2(hx - x, hz - z); r = Math.hypot(hx - x, hz - z); lx = x; lz = z; k = 0; low = 0; },
    step(b, { x, z, face, speed, hold = true }, dt, foot) {
      const u = b[hand + 'UpperArm'], f = b[hand + 'Forearm'], h = b[hand + 'Hand']; u.updateWorldMatrix(true, true); u.getWorldPosition(S); f.getWorldPosition(E); h.getWorldPosition(H); const arm = S.distanceTo(E) + E.distanceTo(H), ground = foot(x, z), sx = S.x - x, sz = S.z - z, side = Math.abs(sx * Math.cos(face) - sz * Math.sin(face)); // how far the shoulder is out
      const far = a === null || Math.hypot(x - lx, z - lz) > 3; const cold = !low; lx = x; lz = z;
      // walking: the hand is a little behind the hip, as low as an almost straight arm reaches. The handle is pulled out as far as this person needs it
      const back = 0.36 * arm + 0.07, out = side + 0.07, want = S.y - ground - Math.sqrt(Math.max(0.01, (0.955 * arm) ** 2 - (0.36 * arm) ** 2 - 0.07 ** 2)) - 0.09; if (far || cold) low = want; low += (want - low) * near(dt, 1.5);
      L = T.MathUtils.clamp(low * 1.1, 0.74, 1.08); grip.position.y = L;
      rest = speed > 0.22 ? 0 : rest + dt; const go = rest < 0.22 ? 1 : 0; if (far) lean = go; lean += (go - lean) * near(dt, go ? 7 : 5); const e = soft_(T.MathUtils.clamp(lean, 0, 1));
      // upright it stands beside the foot; pulled, the hand goes back
      const ox = out + 0.13 * (1 - e), oz = back * e + 0.03, A = face + Math.PI + sd * -Math.atan2(ox, oz), R = Math.hypot(ox, oz); // seen from the person: straight back, turned to the side of the hand
      if (far) { a = A; r = R; yaw = face; y = ground; } a += wrap(A - a) * near(dt, 11); r += (R - r) * near(dt, r > 0.7 ? 3.5 : 9);
      const hx = x + Math.sin(a) * r, hz = z + Math.cos(a) * r; last = [hx, hz]; const tilt = e * Math.acos(T.MathUtils.clamp(low / L, 0.55, 1)), d = L * Math.sin(tilt) - ROD * Math.cos(tilt);
      // like a trailer: the wheels follow where the hand has been. Behind a sharp turn it swings round on the outside, never through the legs
      if (d > 0.12 && !far) { const cx = hx - gx, cz = hz - gz; if (Math.hypot(cx, cz) > 0.05) yaw += wrap(Math.atan2(cx, cz) - yaw) * near(dt, 26 * e); }
      let q = wrap(yaw - face); if (sd * q > 1.1) q -= sd * Math.PI * 2; const turn = Math.abs(q) > 0.7 ? 5 : 1.1; if (speed > 0.22 || e < 0.5) yaw -= q * near(dt, turn * (e < 0.5 ? 1.4 : Math.min(1.6, 0.4 + speed * 0.5)));
      const px = hx - Math.sin(yaw) * d, pz = hz - Math.cos(yaw) * d, g = foot(px, pz); y += (g - y) * near(dt, 18); bump += dt * speed * 9; gx = px; gz = pz; group.position.set(px, y, pz); group.rotation.set(tilt + 0.006 * e * Math.sin(bump * 2.3), yaw, 0);
      // the hand
      group.updateMatrixWorld(true); AT.set(api.slide, L, -ROD).applyMatrix4(group.matrixWorld);
      // in a very sharp turn the arm is a few centimetres too short: the case is drawn that much nearer, so the fingers never leave the handle (gx, gz: where it really rolls)
      if (hold && !far && k > 0.5) { const most = 0.955 * arm + 0.092, dx = AT.x - S.x, dz = AT.z - S.z, flat = Math.hypot(dx, dz), may = Math.sqrt(Math.max(0.0001, most * most - (AT.y - S.y) ** 2)); if (flat > may) { const m = Math.min(0.12, flat - may) / flat; group.position.x -= dx * m; group.position.z -= dz * m; group.updateMatrixWorld(true); AT.set(api.slide, L, -ROD).applyMatrix4(group.matrixWorld); } }
      const reach = S.distanceTo(AT) - 0.115; k += ((hold && reach < arm * 1.12 ? 1 : 0) - k) * near(dt, hold ? 9 : 7); if (far && hold) k = 1;
      if (k > 0.01) { UP.set(-sd * Math.cos(yaw), 0, sd * Math.sin(yaw)); if (UP.x * Math.cos(face) * -sd + UP.z * Math.sin(face) * sd < 0) UP.negate(); dirTo(face, -1, -0.3, -sd * -0.3, POLE); const g = bar(b, hand, 0.0155), q = soft_(Math.min(1, k)); grab(b, hand, AT, UP, q, g, { face, pole: POLE });
        // some bodies are stretched (Hamzeh is 5% taller, not wider): there the hand lands a centimetre or two beside the handle, so the case and its pull-out handle come to the hand
        if (q > 0.95) { IN.set(0, 0, 0).addScaledVector(g.F, g.along / g.sc).addScaledVector(g.O, g.out / g.sc); h.localToWorld(IN).sub(AT); if (IN.lengthSq() > 9e-6) { IN.clampLength(0, 0.04); const up = IN.y / Math.cos(tilt); L += up; grip.position.y = L; group.position.x += IN.x - Math.sin(yaw) * up * Math.sin(tilt); group.position.z += IN.z - Math.cos(yaw) * up * Math.sin(tilt); group.updateMatrixWorld(true); } } }
      return k;
    },
    free() { group.removeFromParent(); },
  };
  return api;
}
