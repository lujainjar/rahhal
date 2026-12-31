// "Give me the bag": he takes your suitcase out of your hand, feels how heavy it is, and puts it in the boot of his taxi. A short scene, nothing to press, about 15 seconds.
//   await handover(k, w, { abu, bag, air, taxi, stop })      afterwards you two stand beside the car, 1.5 m apart, face to face, hands free. The suitcase lies in the boot (not drawn any more), the taxi is the full model
// Before you call it: your own code no longer moves the suitcase. stop: () => true ends it at once.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { voice } from '../game/voice.js';
import { soon } from '../game/safe.js';
import { NAMES } from '../missions/kit.js';
import { lean, dirTo, limb } from '../moves/ik.js';
import { bar, hold, round } from '../moves/hold.js';
import { speak } from './mouth.js';
import { bootOf } from './boot.js';

// the words. The recordings are cut out of the first one, t-arr-bag
const SAY = {
  give: { id: 't-arr-bag-give', ar: 'هات الشنطة.', arF: 'هاتي الشنطة.', en: 'Give me the bag.', enF: 'Give me the bag, miss.' },
  stones: { id: 't-arr-bag-stones', ar: 'يا رجل، شو حاطط فيها، حجار؟', arF: 'يا بنت الحلال، شو حاطّة فيها، حجار؟', en: 'Man, what did you put in it, stones?', enF: 'Miss, what did you put in it, stones?' },
  never: { id: 't-arr-bag-never', ar: 'أقلّك، خلص، انسى، مش مهم.', arF: 'أقلّك، خلص، انسي، مش مهم.', en: 'You know what, forget it, never mind.' },
};
const v = () => new T.Vector3(), clamp = T.MathUtils.clamp, soft = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, UP = v().set(0, 1, 0), A = v(), B = v(), C = v(), D = v(), Q = new T.Quaternion();

export async function handover(k, w, { abu, bag, air, taxi, stop = () => false }) {
  const woman = hero.id === 'woman', m = abu.m, b = m?.b, me = w.move, foot = air.foot, done = []; const fov = w.cam.fov, name = abu.title || NAMES[abu.model];
  if (!b || !me?.b) return; let mine = null, his = null, view = null, talk = null, you_ = null, dt = 0, before = k.t;
  // every picture: you, him, the camera
  const pose = (root, d) => mine?.(root, d), tick = () => { if (!view) return; const [p, q, f] = view(); w.cam.position.copy(p); w.cam.lookAt(q); if (w.cam.fov !== f) { w.cam.fov = f; w.cam.updateProjectionMatrix(); } w.me.visible = true; };
  w.pose.push(pose); w.tick.push(tick); const old = { after: abu.after, near: abu.near, base: abu.base, rest: abu.rest };
  abu.after = () => { dt = Math.min(0.05, Math.max(0, k.t - before)); before = k.t; abu.root.updateMatrixWorld(true); his?.(dt); };
  const clear = () => { for (const [l, f] of [[w.pose, pose], [w.tick, tick]]) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); } for (const f of done.splice(0)) f(); w.cam.fov = fov; w.cam.updateProjectionMatrix(); w.hold = null; Object.assign(abu, old); m.hands.L = m.hands.R = null; if (w.move) w.move.hands.L = w.move.hands.R = null; talk?.end(); document.body.classList.remove('film'); };
  const once = () => { clear(); once_ = () => {}; }; let once_ = once; k.own(() => once_());
  const OUT = {}, on = (f) => k.until(() => stop() || f()).then(() => { if (stop()) throw OUT; }), rest = (s) => { const e = k.t + s; return on(() => k.t >= e); }, over = (s, f) => { const t = k.t; return on(() => { const q = Math.min(1, (k.t - t) / s); f(q); return q >= 1; }); };
  const knees = (d) => { if (m.feet) m.feet.sink = d; }; done.push(() => knees(0)); // how far the hips go down: the feet stay where they are, so the knees bend (src/moves/feet.js)
  const say = (l) => { talk?.end(); const r = voice.line(l, abu.model), ar = (woman && l.arF) || l.ar; const s = (talk = speak(w, abu, { text: ar, sound: r.level })), t = k.t; let len = s.len; r.length.then((x) => { if (x) len = x; }); hud.say({ name, ar, text: (woman && l.enF) || l.en, answers: [] }); return { get over() { return k.t - t > len; }, at: (x) => k.t - t > x, end: () => s.end() }; };
  // the last steps to an exact place: other people and cars would keep him a hand's width away from it
  const glide = (x, z, yaw, s) => { const x0 = abu.x, z0 = abu.z, t = k.t; abu.go(null); done.push(k.rule(() => { const q = soft(0, 1, (k.t - t) / s); if (q < 1 || k.t - t < s + 0.05) { abu.x = x0 + (x - x0) * q; abu.z = z0 + (z - z0) * q; abu.want = yaw; } return null; })); };
  try {
    document.body.classList.add('film'); await soon(w.drive.hero.show(taxi), 12); const model = w.drive.hero.model; if (!model) return clear(); const boot = bootOf(model); done.push(() => boot.free()); const car = (x, y, z, o = v()) => model.body.localToWorld(o.set(x, y, z));

    /* ---------- 1. he comes up to the suitcase and takes the handle; you let go ---------- */
    const f = Math.atan2(abu.x - w.pos.x, abu.z - w.pos.z), F = v().set(Math.sin(f), 0, Math.cos(f)), R = v().set(-Math.cos(f), 0, Math.sin(f)), you = { x: w.pos.x, y: foot(w.pos.x, w.pos.z), z: w.pos.z, face: f }; // R: to your right, where the suitcase stands
    w.place(you.x, you.z, f); w.hold = you_ = you; let keep = true, slide = 0; const G = bar(me.b, 'R', 0.0155), GH = bar(b, 'R', 0.0155);
    mine = (root, d) => { root.updateMatrixWorld(true); bag.slide = slide; if (parked) { grab(me.b, 'R', -0.052, giving, G, f); me.hands.R = giving > 0.5 ? G.shape : null; } else { me.hands.R = G.shape; bag.step(me.b, { x: you.x, z: you.z, face: f, speed: 0, hold: keep }, d, foot); } };
    let parked = false, giving = 1; const grab = (bones, s, along, amount, g, face, bend = 0.12) => { if (amount <= 0) return; bag.handle(A, along); B.set(1, 0, 0).applyQuaternion(bag.group.quaternion); D.set(Math.cos(face), 0, -Math.sin(face)); if ((s === 'R' ? 1 : -1) * B.dot(D) < 0) B.negate(); hold(bones, s, A, B, amount, g, { face, bend, pole: dirTo(face, -0.8, -0.5, s === 'R' ? -0.35 : 0.35, C) }); };
    await rest(0.05); const H = bag.handle(v()), mid = v().set(H.x, 0, H.z).addScaledVector(F, 0.2), spot = v().copy(H).addScaledVector(F, 0.5).addScaledVector(R, 0.24), gy = foot(H.x, H.z);
    const shot = (from, to, lens, move = null) => { const t = k.t, p = v(), q = v(); view = () => { p.copy(from); q.copy(to); move?.(p, q, k.t - t); return [p, q, lens]; }; };
    const side = (d, h, along = 0.2) => v().copy(H).setY(gy + h).addScaledVector(R, d).addScaledVector(F, along);
    shot(side(2.7, 1.45, 1.0), v().copy(mid).setY(gy + 1.12), 40, (p, q, t) => p.addScaledVector(R, -0.12 * Math.min(t, 3)));
    abu.base = 'idle'; abu.rest = 'idle'; abu.near = 0.12; abu.go([spot.x, spot.z]); const ask = say(SAY.give); let reach = 0; const back = f + Math.PI;
    his = () => { if (reach > 0) { stoop(0.16 * reach, 0, 0.1 * reach); round(m, 'R', 0.0155, reach < 0.8); grab(b, 'R', 0.05, reach, GH, abu.yaw); } };
    const stoop = (p, r = 0, y = 0) => { lean(b.Spine, abu.yaw, p * 0.5, r * 0.5, y * 0.4); lean(b.Spine1, abu.yaw, p * 0.5, r * 0.5, y * 0.6); lean(b.Neck, abu.yaw, -p * 0.3); };
    { const e = k.t + 3; await on(() => Math.hypot(abu.x - spot.x, abu.z - spot.z) < 0.75 || k.t > e); } glide(spot.x, spot.z, back, 0.75);
    await over(0.6, (q) => { reach = soft(0, 1, q); slide = -0.052 * reach; }); ask.end(); hud.quiet();
    // close: two hands on one handle, yours lets go
    shot(side(0.85, H.y - gy + 0.22, 0.42), v().copy(H).setY(H.y - 0.03), 34, (p, q, t) => p.addScaledVector(F, -0.05 * t));
    await rest(0.35); parked = true; await over(0.45, (q) => (giving = 1 - soft(0, 1, q))); keep = false; await rest(0.1);

    /* ---------- 2. he lifts it: the first time it hardly moves ---------- */
    const p0 = bag.group.position.clone(), r0 = bag.group.rotation.y, long = bag.grip.position.y; let up = 0, strain = 0, shake = 0, eyes = 0;
    his = () => { const t = k.t; knees(0.03 + 0.17 * strain * (1 - 0.6 * up)); stoop(0.16 + 0.32 * strain - 0.16 * up, -0.24 * strain, 0.1); bag.group.position.set(p0.x, p0.y + 0.13 * up + 0.004 * shake * Math.sin(t * 41), p0.z).addScaledVector(F, 0.07 * up); bag.group.rotation.set(0.1 * up + 0.012 * shake * Math.sin(t * 27), r0 + 0.05 * up, 0.05 * up); bag.grip.position.y = long - 0.12 * soft(0, 1, strain); m.hands.R = GH.shape; if (up > 0.05) m.hands.L = 'fist'; grab(b, 'R', 0.0, 1, GH, abu.yaw, 0.02); lean(b.Neck, abu.yaw, 0, 0, -0.35 * eyes); lean(b.Head, abu.yaw, -0.2 * eyes, 0, -0.4 * eyes); }; // he looks at you when he asks
    shot(side(2.1, 1.35, -0.75), v().copy(H).addScaledVector(F, 0.42).setY(gy + 1.17), 42, (p, q, t) => p.addScaledVector(F, 0.03 * t));
    await over(0.3, (q) => { strain = 0.75 * soft(0, 1, q); up = 0.12 * Math.sin(Math.PI * soft(0.4, 1, q)); }); await over(0.28, (q) => { strain = 0.75 - 0.35 * soft(0, 1, q); up = 0; }); // it stays where it is
    const stones = say(SAY.stones); await over(0.6, (q) => { strain = 0.4 + 0.6 * soft(0, 0.5, q); up = soft(0.25, 1, q); shake = up; eyes = soft(0.5, 1, q); }); await on(() => stones.at(1.5)); await over(0.22, (q) => { up = 1 - q * q; shake = up; strain = 1 - 0.5 * q; }); thud(p0, 0.6); await over(0.3, (q) => { strain = 0.5 * (1 - soft(0, 1, q)); }); await on(() => stones.over);

    /* ---------- 3. so he rolls it to the boot ---------- */
    const never = say(SAY.never), S = car(0.05, 0, boot.lip.z - 0.62), kerb = car(-1.35, 0, boot.lip.z - 0.75), park = car(0.56, 0, boot.lip.z - 0.4); m.hands.L = null; const set = k.t; bag.slide = 0; bag.to(abu.x, abu.z);
    his = (d) => { knees(0); m.hands.R = GH.shape; bag.step(b, { x: abu.x, z: abu.z, face: abu.yaw, speed: abu.v }, d, foot); }; mine = null; me.hands.R = null;
    { const c = v().copy(S).lerp(p0, 0.45).setY(gy); const n = v().subVectors(S, p0).setY(0).normalize(), cx = v().crossVectors(UP, n); const s = cx.dot(R) > 0 ? 1 : -1; shot(v().copy(c).addScaledVector(cx, s * 4.4).setY(gy + 1.25), v().copy(p0).setY(gy + 0.95), 38, (p, q) => { q.set(abu.x, gy + 0.95, abu.z); }); }
    abu.near = 0.3; abu.go([kerb.x, kerb.z]); await rest(0.4); await on(() => never.over && k.t - set > 2.4); never.end(); hud.quiet(); abu.go(null); abu.near = 0.1; const face = taxi.yaw; abu.want = face;
    // you came along: you stand at your side of the car. The cut hides the way
    { const at = car(-1.55, 0, -1.2); Object.assign(you, { x: at.x, z: at.z, y: foot(at.x, at.z), face: face - Math.PI / 2 - 1.0 + Math.PI }); you.face = Math.atan2(S.x - at.x, S.z - at.z); w.pos.set(you.x, you.y, you.z); }
    const eye = (x, y, z) => car(x, y, z);
    shot(eye(2.35, 1.6, boot.lip.z - 1.75), eye(0.1, 0.85, boot.lip.z - 0.1), 44, (p, q, t) => p.addScaledVector(UP, -0.03 * t));
    Object.assign(abu, { x: S.x, z: S.z }); abu.yaw = abu.want = face;

    /* ---------- 4. the boot opens, the suitcase goes in, the boot shuts ---------- */
    bag.set(park.x, foot(park.x, park.z), park.z, face); bag.grip.position.y = 0.76; let lift = 0, hand = 0; const flat = bar(b, 'L', 0.03), top = bar(b, 'R', 0.012), P = v(), QA = new T.Quaternion(), QB = new T.Quaternion(), QT = new T.Quaternion();
    const lidHand = (s, x) => { boot.edge(P, x); m.hands[s] = 'flat'; if (hand > 0) limb(b[s + 'UpperArm'], b[s + 'Forearm'], b[s + 'Hand'], P.addScaledVector(A.copy(dirTo(face, -0.12, 0.0, 0, A)), 1), hand, dirTo(face, -0.3, -1, s === 'L' ? 0.6 : -0.6, C)); };
    his = () => { stoop(0.32 * hand * (1 - boot.k)); lidHand('R', -0.12); };
    await over(0.35, (q) => (hand = soft(0, 1, q))); thud(S, 0.25, 1); await over(0.65, (q) => boot.open(soft(0, 1, q))); await over(0.25, (q) => (hand = 1 - soft(0, 1, q)));
    // from the road, up in front of him, over the edge, down on its back
    const from = bag.group.position.clone(), fromQ = QA.setFromAxisAngle(UP, face).clone(), lie = QB.setFromAxisAngle(UP, face).multiply(QT.setFromAxisAngle(A.set(0, 0, 1), Math.PI / 2)).multiply(QT.setFromAxisAngle(A.set(0, 1, 0), 0)).clone(), high = car(0.34, 0.86, boot.lip.z - 0.16), inn = car(0.34, boot.floor + 0.24, boot.mid.z + 0.13); let take = 0;
    his = () => {
      const a = soft(0, 0.5, lift), c = soft(0.5, 1, lift), g = bag.group; g.position.copy(from).lerp(high, a).lerp(inn, c); g.position.y += 0.1 * Math.sin(Math.PI * a); g.quaternion.copy(fromQ).slerp(lie, soft(0.12, 0.62, lift)); bag.grip.position.y = 0.7; g.updateMatrixWorld(true);
      knees(take * (0.34 * (1 - soft(0, 0.42, lift)) + 0.1 * c)); stoop(take * (0.55 * (1 - a) + 0.08 * a * (1 - c) + 0.46 * c), 0, 0); lean(b.Head, abu.yaw, 0.2 * take * (1 - a)); m.hands.R = top.shape; m.hands.L = flat.shape;
      const grips = [['R', A.set(0, 0.715, -0.137), 1], ['L', B.set(0, 0.09, -0.137), 0]]; if (take > 0) for (const [s, q] of grips) { const at = g.localToWorld(q.clone()), ax = v().set(0, 0, s === 'R' ? 1 : 1).applyQuaternion(g.quaternion); if (ax.dot(dirTo(face, 1, 0.35, 0, C)) < 0) ax.negate(); hold(b, s, at, ax, take, s === 'R' ? top : flat, { face, pole: dirTo(face, -0.5, -0.8, s === 'R' ? -0.6 : 0.6, v()) }); }
    };
    abu.want = face + 0.75; await over(0.5, (q) => (take = soft(0, 1, q))); await rest(0.1); await over(1.5, (q) => { lift = q; abu.want = face + 0.75 * (1 - soft(0.15, 0.5, q)); }); thud(car(0, 0.5, boot.mid.z), 0.7); taxi.dive = -0.014; await over(0.35, (q) => { take = 1 - soft(0, 1, q); taxi.dive = -0.014 * (1 - 0.5 * q); });
    his = () => { knees(0); stoop(0.3 * hand * (1 - boot.k)); lidHand('R', -0.12); }; hand = 0;
    await over(0.3, (q) => (hand = soft(0, 1, q))); await over(0.42, (q) => boot.open(1 - q * q)); thud(S, 1); bag.group.visible = false; await over(0.25, (q) => { hand = 1 - q; taxi.dive = -0.007 * (1 - q) + 0.006 * Math.sin(q * Math.PI); }); taxi.dive = 0; his = null; m.hands.R = m.hands.L = null;

    /* ---------- 5. he comes to you at the side of the car. You stand face to face, about 1.5 m apart ---------- */
    const P1 = car(-1.75, 0, -0.75), P2 = car(-1.75, 0, -2.2), near_ = Math.atan2(P2.x - P1.x, P2.z - P1.z); Object.assign(you, { x: P1.x, y: foot(P1.x, P1.z), z: P1.z, face: near_ });
    shot(eye(-4.3, 1.5, -0.6), eye(-1.6, 1.22, -1.5), 42, (p, q, t) => p.addScaledVector(UP, -0.03 * t)); const P0 = car(-1.0, 0, boot.lip.z - 0.65); Object.assign(abu, { x: P0.x, z: P0.z }); abu.yaw = abu.want = Math.atan2(P2.x - P0.x, P2.z - P0.z);
    abu.near = 0.35; abu.go([P2.x, P2.z]); { const e = k.t + 2; await on(() => !abu.to || k.t > e); } glide(P2.x, P2.z, near_ + Math.PI, 0.45); await rest(0.55);
  } catch (e) { if (e !== OUT) throw e; } finally { const y = you_; taxi.dive = 0; hud.quiet(); once_(); once_ = () => {}; bag.group.visible = false; if (y && k.on) w.place(y.x, y.z, y.face); }
  function thud(at, force = 1, click = 0) { knock(w, at, force, click); }
}
// a dull knock: a suitcase on stone, a lid that shuts; click: a lock
let noise = null;
function knock(w, at, force, click) {
  const c = w.sound?.on && w.sound.context?.state === 'running' ? w.sound.context : null; if (!c) return; const t = c.currentTime, p = c.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 5; p.positionX.value = at.x; p.positionY.value = at.y + 0.4; p.positionZ.value = at.z; p.connect(w.sound.out);
  if (!noise) { noise = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), h = c.createGain(), len = click ? 0.05 : 0.16; n.buffer = noise; f.type = click ? 'bandpass' : 'lowpass'; f.frequency.value = click ? 2600 : 520; n.connect(f); f.connect(g); g.connect(p); o.frequency.setValueAtTime(click ? 420 : 105, t); o.frequency.exponentialRampToValueAtTime(click ? 300 : 52, t + len); o.connect(h); h.connect(p);
  for (const [q, a] of [[g, 0.5], [h, click ? 0.05 : 0.6]]) { q.gain.setValueAtTime(a * force, t); q.gain.exponentialRampToValueAtTime(0.001, t + len); } n.start(); o.start(); n.stop(t + 0.3); o.stop(t + 0.3); setTimeout(() => p.disconnect(), 600);
}
