// The camera of the taxi ride. It cuts when the speaker changes and when one picture stands too long, moves a little all the time, and keeps the faces in the upper half, above the words.
//   const film = makeFilm(w, { taxi, model, him, me, low })     him, me: () => { root, b }: the two bodies and their bones
//   film.speaks('him' | 'me')   film.show('drone', seconds)   film.step(dt, v)   film.pose() after the bodies sit   film.free()
// Places are in the car's own space: x to the driver's side (left), y up, z to the front.
import * as T from 'three';

const V = new T.Vector3(), L = new T.Vector3(), A = new T.Vector3(), Q = new T.Quaternion(), QP = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
// at: camera, to: a head ('him', 'me', 'both') or a place, move: metres a second, f: angle of the lens, talk: leave room for the words
const SHOTS = {
  himclose: { at: [-0.16, 1.21, 0.8], to: 'him', move: [0.008, 0, -0.012], f: 40, talk: 1 },
  himshoulder: { at: [-0.34, 1.21, 0.62], to: 'him', move: [0.012, 0, 0.008], f: 34, talk: 1 },
  himwindow: { at: [1.95, 1.2, 0.85], to: 'him', move: [-0.012, 0, -0.018], f: 34, talk: 1 },
  meclose: { at: [0.16, 1.21, 0.8], to: 'me', move: [-0.008, 0, -0.012], f: 40, talk: 1 },
  meshoulder: { at: [0.34, 1.21, 0.62], to: 'me', move: [-0.012, 0, 0.008], f: 34, talk: 1 },
  mewindow: { at: [-1.95, 1.2, 0.85], to: 'me', move: [0.012, 0, -0.018], f: 34, talk: 1 },
  both: { at: [0.1, 1.42, 2.75], to: 'both', move: [-0.012, 0, -0.03], f: 33, talk: 1 },
  road: { at: [0.03, 1.24, -1.12], to: [0, 1.02, 3], move: [0, 0, 0.02], f: 56, talk: 1 },
  side: { at: [3.9, 0.95, 3.4], to: [0, 0.85, 0], move: [-0.05, 0, -0.55], f: 40 },
  low: { at: [-2.3, 0.5, -4.6], to: [-0.7, 0.75, 2.4], move: [0, 0.01, 0.2], f: 52 },
  nose: { at: [1.9, 0.62, 6.6], to: [0, 0.8, 0], move: [-0.2, 0.02, -0.1], f: 36 },
  chase: { at: [1.2, 2.1, -9.5], to: [0, 1.1, 12], move: [-0.12, 0.03, 0.25], f: 48 },
  drone: { at: [8, 17, -27], to: [1, 0, 24], move: [-0.5, -0.45, 0.6], f: 50 },
  // far away beside the road with a long lens: the land runs fast behind the car
  far: { at: [-23.5, 2.2, 9], to: [0, 1.15, 1.2], move: [0, 0, -0.9], f: 17 },
  // the camera stands on the ground and the car comes past
  pass: { at: [-3.6, 0.8, 46], to: [0, 0.8, 0], still: 1, f: 34 },
};
const HIM = ['both', 'himclose', 'himshoulder', 'himwindow', 'himclose', 'road'], ME = ['meclose', 'meshoulder', 'meclose', 'mewindow'];

export function makeFilm(w, { taxi, model, him, me }) {
  let own = 0, name = 'drone', t = 0, clock = 0, ran = 0, v = 0, who = null, iHim = -1, iMe = -1, hold = 0; const fov = w.cam.fov, heads = { him: new T.Vector3(0.37, 1.18, -0.08), me: new T.Vector3(-0.37, 1.18, -0.08) }, turned = new Map();
  const cut = (n) => { if (n === name) return; name = n; t = 0; ran = 0; };
  // glass you can look through, and soft light on the two faces, as if a white cloth stood outside the window
  const undo = []; model.body.traverse((o) => { const m = o.material; if (m?.transparent && !undo.some((u) => u.m === m)) { undo.push({ m, opacity: m.opacity }); m.opacity = 0.16; } });
  for (const p of [him(), me()]) p.root.traverse((o) => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && m.map && !undo.some((u) => u.m === m)) { undo.push({ m, e: m.emissive.clone(), i: m.emissiveIntensity, map: m.emissiveMap }); m.emissive.set('#ffe9d2'); m.emissiveMap = m.map; m.emissiveIntensity = 0.24; m.needsUpdate = true; } });
  // long clothes and shoes end at the floor of the car: what would hang out below it is not drawn
  const floor = new T.Plane(), renderer = w.renderer, clipped = renderer.localClippingEnabled; renderer.localClippingEnabled = true;
  for (const p of [him(), me()]) p.root.traverse((o) => { if (!o.isMesh) return; for (const m of [o.material].flat()) if (!undo.some((u) => u.cut === m)) { undo.push({ cut: m, planes: m.clippingPlanes }); m.clippingPlanes = [floor]; m.needsUpdate = true; } });
  // they look at each other: turn the neck and the head round the upright axis, on top of what the body does. The movement does not write a bone that did not change, so put back what we turned before
  function look(b, angle, nod = 0) { for (const [k, part] of [['Neck', 0.45], ['Head', 0.55]]) { const o = b[k]; if (!o) continue; const was = turned.get(o); if (was && o.quaternion.equals(was.after)) o.quaternion.copy(was.before); const before = o.quaternion.clone(); o.parent.getWorldQuaternion(QP); Q.setFromAxisAngle(UP, angle * part); o.quaternion.premultiply(QP.clone().invert().multiply(Q).multiply(QP)); if (nod) { model.body.getWorldQuaternion(QP); A.set(1, 0, 0).applyQuaternion(QP); o.parent.getWorldQuaternion(QP); Q.setFromAxisAngle(A, nod * part); o.quaternion.premultiply(QP.clone().invert().multiply(Q).multiply(QP)); } turned.set(o, { before, after: o.quaternion.clone() }); o.updateWorldMatrix(false, true); } }
  let turnHim = 0, turnMe = 0;
  return {
    get shot() { return name; },
    speaks(k) { const change = k !== who; who = k; hold = 0; if (!change && t < 3) return; if (k === 'me') cut(ME[(iMe = (iMe + 1) % ME.length)]); else cut(HIM[(iHim = (iHim + 1) % HIM.length)]); },
    show(n) { who = null; cut(n); },
    talks(n) { who = /^him|both|road/.test(n) ? 'him' : /^me/.test(n) ? 'me' : null; hold = -99; own = 1; }, // the script chose this picture: heads turn, but no cut of its own
    step(dt, speed) { v = speed; t += dt; clock += dt; ran += speed * dt; hold += dt;
      // a long line: another picture of the same man, and once in a while the one who listens
      if (who && !own && t > 6.5) { if (who === 'him') cut(hold > 11 && hold < 14 ? 'meclose' : HIM[(iHim = (iHim + 1) % HIM.length)]); else cut(ME[(iMe = (iMe + 1) % ME.length)]); }
    },
    pose(dt = 1 / 60) {
      // who listens looks at the other; the driver looks back at the road again and again
      const glance = name === 'himshoulder' ? 0.6 : who === 'him' ? (clock % 5.2 < 1.7 ? 0.75 : 0.08) : who === 'me' ? (clock % 4 < 2.4 ? 0.8 : 0.15) : 0.05, mine = name === 'meshoulder' ? 0.6 : who ? (clock % 7 < 5.2 ? 0.78 : 0.2) : 0.12 + 0.3 * Math.sin(clock * 0.4), k = 1 - Math.exp(-dt * 5);
      turnHim += (-glance - turnHim) * k; turnMe += (mine - turnMe) * k; const a = him(), b = me(); model.body.updateWorldMatrix(true, false);
      floor.normal.set(0, 1, 0).transformDirection(model.body.matrixWorld); floor.constant = -floor.normal.dot(V.set(0, 0.215, 0).applyMatrix4(model.body.matrixWorld));
      if (a.b) look(a.b, turnHim, 0.03 * Math.sin(clock * 1.9)); if (b.b) look(b.b, turnMe, 0.025 * Math.sin(clock * 1.6 + 1));
      for (const [k_, p] of [['him', a], ['me', b]]) if (p.b?.Head) { p.b.Head.getWorldPosition(V); model.body.worldToLocal(V); V.y += 0.06; if (V.length() < 3) heads[k_].lerp(V, 0.15); }
      if (model.hang) model.hang.visible = !/close|shoulder/.test(name); // the beads on the mirror would hang in front of the faces
      const s = SHOTS[name], C = w.cam, tall = C.aspect < 1, f = tall ? Math.min(80, s.f * (s.talk ? 1.35 : 1.6)) : s.f, m = s.move ?? [0, 0, 0], n = 0.0035 * (s.talk ? 1 : 2.2), e = Math.min(t, 12);
      V.set(s.at[0] + m[0] * e + n * (Math.sin(clock * 2.3) + 0.6 * Math.sin(clock * 5.1)), s.at[1] + m[1] * e + n * (Math.sin(clock * 3.1 + 1) + 0.7 * Math.sin(clock * 7.3)), s.at[2] + m[2] * e - (s.still ? ran : 0));
      if (tall && name === 'both') V.z += 0.9;
      if (typeof s.to === 'string') { if (s.to === 'both') L.copy(heads.him).add(heads.me).multiplyScalar(0.5); else L.copy(heads[s.to]); L.y -= Math.tan((f * Math.PI) / 360) * V.distanceTo(L) * (tall ? 0.36 : 0.26); } else L.set(...s.to);
      if (s.talk || !s.still) L.x += n * 1.4 * Math.sin(clock * 1.3);
      const g = s.talk ? model.body : model.root; g.updateWorldMatrix(true, false); g.localToWorld(V); g.localToWorld(L); C.position.copy(V); C.lookAt(L); if (Math.abs(C.fov - f) > 0.01) { C.fov = f; C.updateProjectionMatrix(); }
    },
    free() { renderer.localClippingEnabled = clipped; if (model.hang) model.hang.visible = true; for (const [o, q] of turned) if (o.quaternion.equals(q.after)) o.quaternion.copy(q.before); turned.clear(); for (const u of undo.splice(0)) { if (u.cut) { u.cut.clippingPlanes = u.planes; u.cut.needsUpdate = true; } else if (u.opacity !== undefined) u.m.opacity = u.opacity; else { u.m.emissive.copy(u.e); u.m.emissiveMap = u.map; u.m.emissiveIntensity = u.i; u.m.needsUpdate = true; } } w.cam.fov = fov; w.cam.updateProjectionMatrix(); },
  };
}
