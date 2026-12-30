// Hitting and carrying, made in code from the bones, because the recorded animations have none.
// It works for every person of the game: they all have the same bones.
import * as T from 'three';

const V = (x, y, z) => new T.Vector3(x, y, z).normalize(), Q = new T.Quaternion(), P = new T.Quaternion(), A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3();
const made = new WeakMap(); // a set of moves for each mixer
export function blows(root, mixer, idle) {
  if (made.has(mixer)) return made.get(mixer);
  const bone = {}; root.traverse((o) => { if (o.isBone) bone[o.name.replace(/[ _]/g, '')] = o; });
  // stand still first, so that all directions are measured from the same pose
  for (const t of idle?.tracks ?? []) { const m = /^(.*)\.quaternion$/.exec(t.name), b = m && root.getObjectByName(m[1]); if (b) b.quaternion.fromArray(t.values, 0); }
  const now = () => root.updateMatrixWorld(true), still = {};
  now(); for (const k in bone) still[k] = bone[k].quaternion.clone();
  const RQ = root.getWorldQuaternion(new T.Quaternion());
  // turn a bone so that it points to `to`, as seen by the person: x left, y up, z ahead
  function aim(name, child, to) {
    const b = bone[name], c = bone[child]; b.getWorldPosition(A); c.getWorldPosition(B); D.copy(to).applyQuaternion(RQ);
    b.getWorldQuaternion(P); Q.setFromUnitVectors(B.sub(A).normalize(), D).multiply(P); b.parent.getWorldQuaternion(P); b.quaternion.copy(P.invert().multiply(Q)); now();
  }
  function twist(name, a) { const b = bone[name]; b.getWorldQuaternion(P); Q.setFromAxisAngle(D.set(0, 1, 0).applyQuaternion(RQ), a).multiply(P); b.parent.getWorldQuaternion(P); b.quaternion.copy(P.invert().multiply(Q)); now(); }
  const rest = () => { for (const k in still) bone[k].quaternion.copy(still[k]); now(); };
  function move(name, times, poses, names) {
    const val = Object.fromEntries(names.map((n) => [n, []]));
    for (const p of poses) { rest(); p?.(); for (const n of names) { const q = bone[n].quaternion, l = val[n]; if (l.length && l.at(-1).dot(q) < 0) l.push(q.clone().set(-q.x, -q.y, -q.z, -q.w)); else l.push(q.clone()); } }
    rest();
    const clip = new T.AnimationClip(name, times.at(-1), names.map((n) => new T.QuaternionKeyframeTrack(`${bone[n].name}.quaternion`, times, val[n].flatMap((q) => q.toArray()))));
    const a = mixer.clipAction(clip); a.setLoop(T.LoopOnce); return a;
  }
  const S = (k) => (k > 0 ? 'L' : 'R'), arm = (k) => [`Bip01${S(k)}UpperArm`, `Bip01${S(k)}Forearm`], use = (k) => ['Bip01Spine1', ...arm(k), `Bip01${S(k)}Hand`];
  // k: 1 the left arm, -1 the right one
  const pose = (k, turn, up, fore) => () => { twist('Bip01Spine1', turn * k); const [u, f] = arm(k); aim(u, f, V(up[0] * k, up[1], up[2])); aim(f, `Bip01${S(k)}Hand`, V(fore[0] * k, fore[1], fore[2])); };
  const hit = (k) => move('hit' + k, [0, 0.11, 0.21, 0.3, 0.52], [null, pose(k, 0.5, [0.75, -0.25, -0.55], [0.1, 0.45, 0.9]), pose(k, -0.6, [-0.12, 0.08, 1], [-0.2, 0.08, 1]), pose(k, -0.65, [-0.3, 0.05, 1], [-0.45, 0, 0.9]), null], use(k));
  const o = { right: hit(-1), left: hit(1),
    slap: move('slap', [0, 0.16, 0.28, 0.4, 0.66], [null, pose(-1, 0.75, [1, 0.12, -0.35], [0.9, 0.35, -0.3]), pose(-1, -0.5, [0.25, 0.12, 1], [0.1, 0.15, 1]), pose(-1, -0.95, [-0.65, 0.05, 0.7], [-0.9, 0, 0.35]), null], use(-1)),
    throw: move('throw', [0, 0.18, 0.32, 0.6], [null, pose(-1, 0.6, [0.5, 0.75, -0.45], [0.1, 0.6, -0.8]), pose(-1, -0.4, [0.05, 0.25, 1], [0, -0.1, 1]), null], use(-1)),
    chop: move('chop', [0, 0.17, 0.29, 0.38, 0.62], [null, pose(-1, 0.55, [0.45, 0.8, -0.3], [0.1, 0.8, -0.6]), pose(-1, -0.45, [0.05, 0.1, 1], [0, -0.15, 1]), pose(-1, -0.6, [-0.15, -0.35, 0.9], [-0.25, -0.6, 0.8]), null], use(-1)),
    // both hands ahead, for a tray; held until stopped
    carry: move('carry', [0, 1], [0, 1].map(() => () => { for (const k of [1, -1]) { const [u, f] = arm(k); aim(u, f, V(0.18 * k, -0.85, 0.35)); aim(f, `Bip01${S(k)}Hand`, V(-0.05 * k, 0.12, 1)); } }), [...arm(1), ...arm(-1), 'Bip01LHand', 'Bip01RHand']) };
  o.carry.setLoop(T.LoopRepeat);
  o.play = (n) => { const a = o[n]; a.reset().setEffectiveWeight(14).play(); return a; }; // heavy: it wins over walking
  made.set(mixer, o); return o;
}
