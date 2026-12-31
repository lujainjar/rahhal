// The body of one person: recorded clips on top of their ordinary walking, fists and gripping fingers, a body that gives way when it is hit,
// cloth that follows the legs, and a body that falls by itself.
//   const m = mover(root, mixer, { ground: (x, z, y) => height, push: (x, z, r) => [x, z] })      one for each person, always the same object
//   m.play('jab', { from, to, speed, fade, legs })  -> { t, len, on, stop(seconds) }     legs: 0 only the upper body, 1 all of it
//   m.hit(yaw, 1)          the upper body jerks towards yaw        m.hands.R = 'fist'      fingers: 'fist', 'cup', 'food', 'spoon', 'flat' or null
//   m.after.push((dt) => ...)   runs after all that, for hands that must reach something
//   play(..., { travel: (left, ahead) => ... })   the steps of the clip, in metres, for whoever moves the person
//   env.feet: () => bool   may the feet be put on the ground now (feet.js)? Not in a car, on a chair, in the air. Without it: always, when env.push is there; then nobody sits by code
//   env.shape: () => ...   changes the length of the legs before that (the player, characters/body.js)
//   m.fall(yaw, 3)         the body falls by itself (ragdoll.js)    m.rise() -> { x, z, yaw, len }     and gets up again
// It hangs itself behind mixer.update(), so whoever moves the mixer moves all of it.
import * as T from 'three';
import { loadMoves, place, sample } from './clips.js';
import { skirt } from './cloth.js';
import { ragdoll } from './ragdoll.js';
import { stand } from './feet.js';

const all = new WeakMap(), clamp = T.MathUtils.clamp, ease = (x) => x * x * (3 - 2 * x);
const q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), AX = new T.Vector3();
const LEG = /^(L|R)(Calf|Foot|Toe0)$/;
// how far each finger closes, in radians, at its three joints: [thumb, first, second, third, little]. The thumb: how it turns at its root (x, y, z), then the bend
const GRIP = { fist: [[0.38, 0.17, 0.21, 0.28], [1.45, 1.7, 1.1], [1.5, 1.7, 1.1], [1.5, 1.7, 1.1], [1.5, 1.7, 1.1]], cup: [[1.1, 0.14, -0.15, 0.55], [1.0, 1.12, 0.75], [1.02, 1.12, 0.8], [1.05, 1.15, 0.8], [1.08, 1.2, 0.85]], food: [[1.1, 0.14, -0.15, 0.6], [1.1, 1.22, 0.8], [1.12, 1.22, 0.85], [1.15, 1.25, 0.85], [1.18, 1.3, 0.9]], spoon: [[0.35, 0.3, 0.42, 0], [0.75, 1.3, 0.55], [1.15, 1.4, 0.8], [1.35, 1.5, 0.9], [1.4, 1.5, 0.9]], flat: [[0, 0, 0, 0], [0.12, 0.15, 0.1], [0.12, 0.15, 0.1], [0.14, 0.18, 0.1], [0.16, 0.2, 0.1]] }, EU = new T.Euler(); GRIP.pinch = [[0.95, 0.15, -0.1, 0.25], [0.8, 0.7, 0.3], [0.85, 0.8, 0.35], [1.0, 1.0, 0.5], [1.1, 1.1, 0.6]];

export function skeleton(root) { const b = {}; root.traverse((o) => { if (o.isBone || /^(Bip01|s[kl])/.test(o.name)) b[o.name.replace(/^Bip01[_ ]?/, '').replace(/[_ ]/g, (c) => (/^s[kl]/.test(o.name) ? '_' : ''))] ??= o; }); return b; }

export function mover(root, mixer, env = {}) {
  const old = all.get(root); if (old) { Object.assign(old.env, env); return old; }
  const b = skeleton(root); if (!b.Pelvis || !b.RHand || !b.Spine1) return null;
  const bip = b.Pelvis.parent, sex = Math.abs(b.LUpperArm.position.x) < 12 ? 'f' : 'm', list = [], keep = [], bend = { p: 0, r: 0, vp: 0, vr: 0, y: 0, vy: 0 }, fing = { L: null, R: null }, amount = { L: 0, R: 0 }, shape = { L: null, R: null }, bipM = new T.Matrix4(), bipI = new T.Matrix4();
  for (const n in b) if (n && !/^s[kl]_?/.test(n) && b[n] !== bip) keep.push({ n, o: b[n], q: b[n].quaternion.clone() });
  const hip = b.Pelvis.position.clone(), chest = { q: new T.Quaternion() }; let clips = null, cloth, rag = null, back = null, jaw = 0, chew = 0, chewT = 0;
  const load = loadMoves(sex).then((c) => (clips = c)).catch((e) => console.warn(e));
  bip.updateMatrix(); bipM.copy(bip.matrix); bipI.copy(bipM).invert();

  function apply(dt) {
    // recorded clips, one after the other
    for (const h of [...list]) {
      if (h.on) h.t += dt * h.speed; if (h.loop) { if (h.t >= h.to) h.t = h.from + ((h.t - h.from) % (h.to - h.from)); } else if (h.t >= h.to - h.out && h.on && !h.hold) h.stop(h.out); if (h.hold && h.t > h.to) h.t = h.to; if (h.t > h.to) h.t = h.to;
      h.w = clamp(h.w + (h.on ? dt / Math.max(0.001, h.fade) : -dt / Math.max(0.001, h.gone)), 0, 1); if (!h.on && h.w <= 0) { list.splice(list.indexOf(h), 1); continue; }
      h.legNow += (h.legs - h.legNow) * Math.min(1, dt * 10); one(h, ease(h.w) * h.weight);
    }
    // the body gives way: two springs for the spine, one for the twist
    if (bend.on) {
      const K = 190, D = 17; for (const [x, v] of [['p', 'vp'], ['r', 'vr'], ['y', 'vy']]) { const n = Math.max(1, Math.ceil(dt / 0.008)), d = dt / n; for (let i = 0; i < n; i++) { bend[v] += (-K * bend[x] - D * bend[v]) * d; bend[x] += bend[v] * d; } bend[x] = clamp(bend[x], -0.75, 0.75); }
      if (Math.abs(bend.p) + Math.abs(bend.r) + Math.abs(bend.y) + (Math.abs(bend.vp) + Math.abs(bend.vr) + Math.abs(bend.vy)) * 0.05 < 0.003) bend.on = false;
      root.updateWorldMatrix(true, true); for (const [n, k] of [['Spine1', 0.3], ['Spine2', 0.3], ['Neck', 0.45], ['Head', 0.55]]) if (b[n]) lean(b[n], bend.p * k, bend.r * k, bend.y * k);
    }
    for (const s of ['L', 'R']) { const want = fing[s]; if (want) shape[s] = want; amount[s] += ((want ? 1 : 0) - amount[s]) * Math.min(1, dt * 14); if (amount[s] > 0.01 && shape[s]) grip(s, shape[s], amount[s], dt); else now_[s] = null; }
    const J = b.MJaw; if (J) { chewT = Math.max(0, chewT - dt); chew += dt * 9.5; const open = Math.max(jaw, chewT > 0 ? (0.5 + 0.5 * Math.sin(chew)) * 0.32 * Math.min(1, chewT * 3) : 0); if (open > 0.01) { q0.setFromAxisAngle(AX.set(0, 0, 1), open * 0.32); J.quaternion.multiply(q0); } }
  }
  // turn a bone in the world: p towards `yaw`, r to the side of it, y round the upright
  function lean(o, p, r, y) { o.getWorldQuaternion(q1); const s = Math.sin(bend.yaw), c = Math.cos(bend.yaw); q0.setFromAxisAngle(AX.set(c, 0, -s), p).multiply(q2.setFromAxisAngle(AX.set(s, 0, c), r)).multiply(q3.setFromAxisAngle(AX.set(0, 1, 0), y)); q0.multiply(q1); o.parent.getWorldQuaternion(q2).invert(); o.quaternion.copy(q2.multiply(q0)); o.updateWorldMatrix(false, true); }
  function one(h, w) {
    if (w <= 0) return; const c = h.clip, f = h.t * c.fps, L = h.legNow * w, get = (n, q) => { const t = c.by[n]; return t ? sample(t, f, q) : null; };
    // hips, back and thighs hang on each other, so they are worked out as seen by the whole body
    const P = b.Pelvis, S = b.Spine, ps = P.quaternion.clone(), ss = ps.clone().multiply(S.quaternion), th = ['LThigh', 'RThigh'].map((n) => ss.clone().multiply(b[n].quaternion)), pc = get('Pelvis', new T.Quaternion()), sc = pc.clone().multiply(get('Spine', q0)), tc = ['LThigh', 'RThigh'].map((n) => sc.clone().multiply(get(n, q0)));
    // a clip for the upper body only must not turn the whole person: stay as you are and take half of its twist
    ps.slerp(pc, L); ss.slerp(sc, h.arms ? 0 : w); th[0].slerp(tc[0], L); th[1].slerp(tc[1], L);
    P.quaternion.copy(ps); S.quaternion.copy(ps).invert().multiply(ss); q3.copy(ss).invert(); b.LThigh.quaternion.copy(q3).multiply(th[0]); b.RThigh.quaternion.copy(q3).multiply(th[1]);
    if (L > 0) { place(c, f, v0); if (h.travel) { const x = v0.x, z = v0.z; if (!h.was) { place(c, h.from * c.fps, v2); h.was = [v2.x, v2.z]; } h.travel((x - h.was[0]) * root.scale.x * w, (z - h.was[1]) * root.scale.x * w); h.was = [x, z]; v0.x = v0.z = 0; } if (h.at) { v0.add(h.at); if (h.firm) { v1.copy(P.position).applyMatrix4(bipM).add(h.at); P.position.copy(v1.applyMatrix4(bipI)); } } v0.applyMatrix4(bipI); P.position.lerp(v0, L); }
    for (const t of c.q) { const n = t.key; if (n === 'Pelvis' || n === 'Spine' || n === 'LThigh' || n === 'RThigh') continue; const o = b[n]; if (!o) continue; const k = LEG.test(n) ? L : h.arms && !(h.arms.test(n)) ? 0 : w; if (k > 0) o.quaternion.slerp(sample(t, f, q0), k); }
  }
  const now_ = { L: null, R: null }; // the fingers glide from one shape to the next
  function grip(s, kind, k, dt) { const w = GRIP[kind] ?? kind; let g = now_[s]; if (!g) g = now_[s] = w.map((a) => [...a]); else { const n = Math.min(1, dt * 14); for (let i = 0; i < 5; i++) for (let j = 0; j < w[i].length; j++) g[i][j] += (w[i][j] - g[i][j]) * n; } // kind: a word, or the angles themselves (hold.js)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const o = b[`${s}Finger${i}${j || ''}`]; if (!o) continue; const a = g[i][j]; q1.copy(rest[o.name] ?? o.quaternion); if (i) q0.setFromAxisAngle(AX.set(0, 0, 1), a); else if (j) q0.setFromAxisAngle(AX.set(0, 0, 1), g[0][3] * (j > 1 ? 0.8 : 1)); else q0.setFromEuler(EU.set(s === 'L' ? -g[0][0] : g[0][0], s === 'L' ? -g[0][1] : g[0][1], g[0][2])); q1.multiply(q0); o.quaternion.slerp(q1, k); } }
  const rest = {}; { let sk = null; root.traverse((o) => { if (o.isSkinnedMesh) sk ??= o.skeleton; }); const p0 = new T.Vector3(), s0 = new T.Vector3(); sk?.bones.forEach((o, i) => { const p = /Finger/.test(o.name) ? sk.bones.indexOf(o.parent) : -1; if (p >= 0) sk.boneInverses[p].clone().multiply(sk.boneInverses[i].clone().invert()).decompose(p0, (rest[o.name] = new T.Quaternion()), s0); }); }

  const update = mixer.update.bind(mixer), feet = env.push ? stand(root, b) : null; let loose = 0;
  mixer.update = (dt) => {
    for (const k of keep) k.o.quaternion.copy(k.q); b.Pelvis.position.copy(hip); // a clip that does not move a bone does not write it: put back what we changed
    update(dt); for (const k of keep) k.q.copy(k.o.quaternion); hip.copy(b.Pelvis.position);
    const s = m.stopped > 0 ? 0.04 : 1; m.stopped -= dt; // the short stop when a blow lands
    apply(dt * s); for (const f of m.after) f(dt * s); if (rag) { rag.step(dt); rag.pose(); } else if (back) { back.k -= dt / back.len; if (back.k <= 0) back = null; else { const k = ease(back.k); for (const [o, q, p] of back.list) { o.quaternion.slerp(q, k); if (p) o.position.lerp(p, k); } } }
    const clip = list.some((h) => h.legNow * h.w > 0.02), own = rag || back || clip || m.drape; // a clip or the fall has the legs
    if (feet && dt > 0) { env.shape?.(); feet.step(dt, !(rag || back || m.drape || list.some((h) => !h.ground && h.legNow * h.w > 0.02)) && (env.feet?.() ?? true)); loose = feet.k > 0 && (feet.split > 0.05 || env.pace?.() < 0.93) ? 0.8 : loose - dt; } // one foot higher than the other: the skirt follows the legs
    const legs = own || loose > 0; if (legs && cloth === undefined) cloth = skirt(root, b, env); if (cloth) cloth.step(dt, !!legs, m.seat, rag, !own || (!rag && !back && !m.drape && list.every((h) => h.ground)));
    return mixer;
  };
  b.hands = fing;
  const m = {
    b, env, root, mixer, sex, load, feet, after: [], hands: fing, stopped: 0, seat: null, drape: false, get clips() { return clips; }, get falling() { return rag; }, get busy() { return list.length > 0; }, list,
    play(name, { from = 0, to, speed = 1, fade = 0.12, out = 0.22, legs = 1, loop, hold = false, weight = 1, arms = null, at = null, travel = null } = {}) {
      const c = clips?.[name]; if (!c) return null; if (!c.by) { c.by = {}; for (const t of c.q) { t.key = t.bone.replace(/ /g, ''); c.by[t.key] = t; } }
      const h = { name, clip: c, t: from, from, to: to ?? c.len, speed, fade, out, gone: out, legs, legNow: legs, loop: loop ?? !!c.loop, hold, weight, arms, at, travel, firm: false, w: fade <= 0 ? 1 : 0, on: true, get len() { return (h.to - h.from) / h.speed; }, stop(s = 0.2) { if (!h.on) return; h.on = false; h.gone = Math.max(0.01, s); } };
      list.push(h); return h;
    },
    stop(s = 0.2, but = null) { for (const h of list) if (h.name !== but) h.stop(s); },
    now: (name) => list.find((h) => h.name === name && h.on),
    hit(yaw, k = 1, side = 0) { bend.on = true; bend.yaw = yaw; bend.vp += 9 * k; bend.vr += side * 5 * k; bend.vy += side * 6 * k; },
    chew(s) { chewT = s; }, jaw(k) { jaw = k; }, free() { cloth?.free?.(); },
    up() { rag = null; back = null; list.length = 0; bend.on = false; bend.p = bend.r = bend.y = bend.vp = bend.vr = bend.vy = 0; },
    fall(yaw, v = 2, up = 1) { if (rag) return rag; root.updateWorldMatrix(true, true); back = null; rag = ragdoll(root, b, env, yaw, v, up); list.length = 0; return rag; },
    // up again: where the person stands when the clip is over. The caller moves the root there at once
    rise(name = null) {
      if (!rag || !clips) return null; const n = name ?? (rag.faceUp ? 'getup' : 'getface'), c = clips[n], s = root.scale.x, HP = rag.hips(new T.Vector3()), dirOf = rag.along(); if (!c.head) { // which way the body lies in the first picture of the clip
        c.by ??= Object.fromEntries(c.q.map((t) => [(t.key = t.bone.replace(/ /g, '')), t])); const q = sample(c.by.Pelvis, 0, new T.Quaternion()).premultiply(bip.quaternion); c.head = v0.set(1, 0, 0).applyQuaternion(q).clone(); }
      const yaw = Math.atan2(dirOf.x, dirOf.z) - Math.atan2(c.head.x, c.head.z), p = place(c, 0, v1).multiplyScalar(s), x = HP.x - (Math.cos(yaw) * p.x + Math.sin(yaw) * p.z), z = HP.z - (-Math.sin(yaw) * p.x + Math.cos(yaw) * p.z);
      const saved = keep.map((k) => [k.o, k.o.quaternion.clone(), k.o === b.Pelvis ? 1 : 0]), W = b.Pelvis.getWorldPosition(new T.Vector3()), QW = b.Pelvis.getWorldQuaternion(new T.Quaternion()); rag = null;
      const y = env.ground?.(x, z, root.position.y) ?? root.position.y; root.position.set(x, y, z); root.rotation.set(0, yaw, 0); root.updateWorldMatrix(true, true); for (const l of saved) if (l[2]) { l[2] = b.Pelvis.parent.worldToLocal(W.clone()); l[1] = b.Pelvis.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(QW); }
      back = { k: 1, len: 0.45, list: saved }; const h = m.play(n, { fade: 0, out: 0.5, speed: 1.25 }); return { x, z, yaw, len: h.len };
    },
  };
  all.set(root, m); return m;
}
