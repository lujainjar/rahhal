// The car you sit in, drawn in full: a door that opens, wheels that turn and steer, the wheel in your hands, glass you can see through, and dents.
import * as T from 'three';
import { bar, hold, shut, EASY } from '../moves/hold.js';
import { grasp } from '../moves/ik.js';
import { skeleton } from '../moves/layer.js';
import { loadHero, melt, tint } from '../city/cars.js';

export function makeHero(w) {
  const { scene, city, low } = w, cache = new Map(), glass = new T.MeshStandardMaterial({ color: '#0c1114', transparent: true, opacity: 0.6, roughness: 0.04, metalness: 0.6, depthWrite: false }), paintM = Object.assign(city.carM.clone(), { side: T.DoubleSide, onBeforeCompile: (s, r) => { city.carM.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.035,.036,.04);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(!gl_FrontFacing){material.roughness=.9;material.specularColor*=.2;}').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.4));\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(1.4));\n#endif'); /* the sun on the paint shines, but does not hide the car */ }, customProgramCacheKey: () => 'carInside' }), I = new T.Matrix4(), col = new T.Color();
  function piece(list, root, mat, kind) {
    if (!list.length) return null; const m = new T.InstancedMesh(melt(list, root, kind), mat, 1); m.setMatrixAt(0, I); m.setColorAt(0, new T.Color(1, 1, 1)); m.frustumCulled = false; m.castShadow = !mat.transparent; m.receiveShadow = !mat.transparent; if (mat.transparent) m.renderOrder = 3; return m;
  }
  const parts = (o, deep = true) => { const l = []; const go = (n) => { if (n !== o && /^(door|steer|wheel_..|hang|cabin.*)$/.test(n.name)) return; if (n.isMesh) l.push(n); n.children.forEach(go); }; go(o); return [l.filter((m) => !/^Glass/.test(m.material.name)), l.filter((m) => /^Glass/.test(m.material.name))]; };
  // a special car (Abu Laith's taxi) has a real inside with its own picture: pieces called cabin..., and things that hang from the mirror
  const clear = Object.assign(glass.clone(), { opacity: 0.2, metalness: 0.3, onBeforeCompile: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.5));\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(.5));\n#endif'); }, customProgramCacheKey: () => 'taxiGlass' }); let small = null;
  const inside = (to, from) => { for (const m of [...from.children]) if (/^cabin/.test(m.name) && m.isMesh) { const t = m.material.map; if (low && t && small !== t.source) { small = t.source; createImageBitmap(t.image, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }).then((b) => { t.source.data = b; t.dispose(); t.needsUpdate = true; }).catch(() => {}); } m.receiveShadow = !low; m.frustumCulled = false; to.add(m); } };
  async function load(kind) {
    if (!cache.has(kind)) cache.set(kind, loadHero(w.base, kind).then((g) => {
      const root = new T.Group(), body = new T.Group(), paint = [], [solid, panes] = parts(g.scene), own = g.scene.getObjectByName('cabin'), hook = g.scene.getObjectByName('hang'), pane = own ? clear : glass; root.rotation.order = 'YXZ'; root.add(body);
      const put = (to, list, from, mat) => { const m = piece(list, from, mat, kind); if (m) { to.add(m); if (mat !== pane) paint.push(m); } return m; };
      const shell = put(body, solid, g.scene, paintM); put(body, panes, g.scene, pane); let hang = null;
      const door = new T.Group(); door.position.copy(g.by.door.position); { const [a, b] = parts(g.by.door); put(door, a, g.by.door, paintM); put(door, b, g.by.door, pane); } body.add(door);
      const steer = new T.Group(); steer.position.copy(g.by.steer.position); steer.quaternion.copy(g.by.steer.quaternion); const turn = new T.Group(); steer.add(turn); put(turn, parts(g.by.steer)[0], g.by.steer, paintM); body.add(steer);
      if (own) { inside(door, g.by.door); inside(turn, g.by.steer); if (hook) { hang = new T.Group(); hang.position.copy(hook.position); inside(hang, hook); body.add(hang); } inside(body, own.parent); }
      const wheels = ['FL', 'FR', 'RL', 'RR'].map((k) => { const n = g.by['wheel_' + k], p = new T.Group(), q = new T.Group(); p.position.copy(n.position); p.rotation.order = 'YXZ'; q.quaternion.copy(n.quaternion); p.add(q); put(q, parts(n)[0], n, paintM); root.add(p); return p; });
      const pos = shell.geometry.attributes.position; return { root, body, door, turn, steer, wheels, hang, paint, shell, info: g.info, clean: pos.array.slice(), kind };
    }).catch((e) => { cache.delete(kind); throw e; }));
    return cache.get(kind);
  }
  let now = null, of = null, sway = 0;
  const api = {
    get car() { return of; }, get model() { return now; }, load,
    async show(o) { // o: the body to draw in full; null: none
      if (of === o) return now; const g = o ? await load(o.k) : null; if (of) of.hero = false; if (now) scene.remove(now.root); now = g; of = o; if (!o) return null;
      const p = g.shell.geometry.attributes.position; p.array.set(g.clean); p.needsUpdate = true; for (const d of o.dents ?? []) dent(...d); g.door.rotation.y = 0; scene.add(g.root); o.hero = true; api.update(0); return g;
    },
    // a dent where it was hit: the place in the car's own space, and how hard
    dent(o, x, z, v) { const dx = x - o.x, dz = z - o.z, si = Math.sin(o.yaw), co = Math.cos(o.yaw), d = [dx * co - dz * si, dx * si + dz * co, Math.min(0.16, (v - 3) * 0.013)]; if (d[2] <= 0) return; (o.dents ??= []).push(d); if (o.dents.length > 14) return; if (of === o) dent(...d); },
    update(dt) {
      if (!now || !of) return; const o = of, g = now; g.root.position.set(o.x, o.y, o.z); g.root.rotation.set(-(o.slope ?? o.tilt), o.yaw, o.bank ?? 0); g.body.rotation.set(o.dive, 0, o.lean);
      g.wheels.forEach((p, i) => p.rotation.set(i > 1 && o.lock ? p.rotation.x : o.spin, i < 2 ? o.steer : 0, 0)); g.turn.rotation.z = -o.steer * 6.5;
      if (g.hang) { const t = (sway += dt); g.hang.rotation.set(o.dive * 4 + 0.035 * Math.sin(t * 5.1), 0.25 * Math.sin(t * 1.3), -o.lean * 5 - o.steer * 0.8 + 0.05 * Math.sin(t * 4.3)); }
      tint(col, o); for (const m of g.paint) { m.setColorAt(0, col); m.instanceColor.needsUpdate = true; }
    },
  };
  function dent(x, z, deep) {
    const g = now.shell.geometry, p = g.attributes.position, a = p.array, c = now.clean, R = 0.75, l = Math.hypot(x, z) || 1, nx = -x / l, nz = -z / l;
    for (let i = 0; i < a.length; i += 3) { const d = Math.hypot(a[i] - x, (a[i + 1] - 0.62) * 0.8, a[i + 2] - z); if (d > R) continue; const k = (1 - d / R) ** 1.5 * deep * (0.75 + 0.5 * Math.sin(a[i] * 23 + a[i + 1] * 31 + a[i + 2] * 19)), q = Math.hypot(a[i] - c[i], a[i + 2] - c[i + 2]); if (q > 0.22) continue; a[i] += nx * k; a[i + 1] -= k * 0.25; a[i + 2] += nz * k; }
    p.needsUpdate = true; if (!low) g.computeVertexNormals();
  }
  return api;
}

// put somebody on the driver's seat, whatever the person is doing: the bones are turned after the ordinary movement
const A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(), Q = new T.Quaternion(), P = new T.Quaternion(), H = new T.Vector3(), CQ = new T.Quaternion();
const bones = new WeakMap();
const get = (me) => { let b = bones.get(me); if (!b) { b = {}; me.traverse((o) => { if (o.isBone || /^Bip01/.test(o.name)) b[o.name.replace(/[ _]/g, '')] = o; }); bones.set(me, b); } return b; };
function aim(bone, child, dir, k = 1) { // turn a bone so that it points along dir (world)
  bone.getWorldPosition(A); child.getWorldPosition(B); B.sub(A).normalize(); Q.setFromUnitVectors(B, dir); if (k < 1) Q.slerp(CQ.identity(), 1 - k);
  bone.parent.getWorldQuaternion(P); bone.quaternion.premultiply(CQ.copy(P).invert().multiply(Q).multiply(P)); bone.updateWorldMatrix(false, true);
}
function reach(up, low_, hand, to, side, k) { // arm: shoulder, elbow and hand to a point
  up.getWorldPosition(A); low_.getWorldPosition(B); const l1 = A.distanceTo(B); hand.getWorldPosition(D); const l2 = B.distanceTo(D), d = Math.min(l1 + l2 - 0.01, to.distanceTo(A)), a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const dir = to.clone().sub(A).normalize(), bend = side.clone().sub(dir.clone().multiplyScalar(side.dot(dir))).normalize(); aim(up, low_, dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(bend, Math.sin(a)).normalize(), k);
  low_.getWorldPosition(A); aim(low_, hand, to.clone().sub(A).normalize(), k);
}
// the ring you hold: how big it is and how far it stands out of the column, measured on the model once
const rims = new WeakMap(), rim = (g) => { let o = rims.get(g); if (o) return o; const V = new T.Vector3(), l = []; g.steer.updateWorldMatrix(true, true); const M = new T.Matrix4().copy(g.steer.matrixWorld).invert(); g.turn.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(M); l.push([Math.hypot(V.x, V.y), V.z]); } }); const R = l.reduce((a, q) => Math.max(a, q[0]), 0), edge = l.filter((q) => q[0] > R - 0.034), z = edge.map((q) => q[1]); o = edge.length ? { r: R - 0.015, z: (Math.min(...z) + Math.max(...z)) / 2 } : { r: 0.17, z: 0 }; rims.set(g, o); return o; };
const sk = new WeakMap(), UPW = new T.Vector3(), AT = new T.Vector3();
export function sit(me, g, o, k = 1, r = 0.17) { // k: 0 standing, 1 seated. r: how far the hands are from the middle of the wheel
  const b = get(me), s = g.info.seat, at = (x, y, z) => g.body.localToWorld(new T.Vector3(x, y, z)), dir = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(CQ.copy(g.body.getWorldQuaternion(new T.Quaternion()))).normalize();
  g.root.updateWorldMatrix(true, true); g.body.getWorldQuaternion(me.quaternion); me.updateWorldMatrix(true, true);
  aim(b.Bip01Spine, b.Bip01Neck, dir(0, 1, -0.42), k); aim(b.Bip01Neck, b.Bip01Head, dir(0, 1, 0.3), k);
  for (const [S, x] of [['L', 0.13], ['R', -0.1]]) { aim(b[`Bip01${S}Thigh`], b[`Bip01${S}Calf`], dir(x * 0.6, 0.2, 1), k); aim(b[`Bip01${S}Calf`], b[`Bip01${S}Foot`], dir(x * 0.1, -0.85, 0.55), k); }
  b.Bip01Pelvis.getWorldPosition(H); me.position.add(at(s[0], s[1] - (g.kind === 'classic' ? 0.07 : 0.02), s[2] + 0.02).sub(H).multiplyScalar(k)); me.updateWorldMatrix(true, true);
  // the hands stay at ten to three; when it turns they go along a little and slide back
  let q = sk.get(me); if (!q) sk.set(me, (q = skeleton(me))); const wheel = g.steer.isObject3D, R = wheel ? rim(g) : null, turn = T.MathUtils.clamp(-(o?.steer ?? 0) * 2.2, -1.1, 1.1); if (wheel) g.steer.updateWorldMatrix(true, false);
  if (q.LFinger1 && !wheel) for (const [S, x] of [['L', 1], ['R', -1]]) { // beside the driver: the hands lie on the thighs, the fingers a little bent
    q[S + 'Thigh'].getWorldPosition(AT); q[S + 'Calf'].getWorldPosition(UPW); AT.lerp(UPW, x > 0 ? 0.6 : 0.52).add(dir(0, 1, 0).multiplyScalar(0.074)); grasp(q, S, AT, dir(-x, 0.12, 0), k, { fwd: dir(-x * 0.32, -0.05, 1), pole: dir(x * 0.7, -1, -0.35) }); shut(q, S, EASY, 0.55 * k);
  } else if (q.LFinger1) for (const [S, x] of [['L', 1], ['R', -1]]) { const a = (x > 0 ? 0.12 : Math.PI - 0.12) + turn; AT.set(Math.cos(a) * R.r, Math.sin(a) * R.r, R.z).applyMatrix4(g.steer.matrixWorld); UPW.set(-Math.sin(a) * x, Math.cos(a) * x, 0).transformDirection(g.steer.matrixWorld); if (UPW.y < 0 && Math.abs(turn) < 0.8) UPW.negate(); const c = bar(q, S, 0.0145); hold(q, S, AT, UPW, k, c, { pole: dir(x * 0.75, -1, -0.1) }); shut(q, S, c.shape, k); }
  else { const st = g.steer.position, c = Math.cos(turn), n = Math.sin(turn); for (const [S, x] of [['L', 1], ['R', -1]]) reach(b[`Bip01${S}UpperArm`], b[`Bip01${S}Forearm`], b[`Bip01${S}Hand`], at(st.x + x * r * c, st.y + 0.05 + x * r * n, st.z - 0.07), dir(x * 0.7, -1, -0.1), k); }
}
