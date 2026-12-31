// The people inside the buses: a driver in every bus, passengers in a part of the seats, and the player and a friend who ride along.
// Close by they are real people (their skin is put in a sitting pose once and then copied), farther away one cheap figure stands for each of them.
//   const F = makeFolk({ scene, low, base })      F.crew(bus, shape) -> { seats: [...], full }      F.begin(), F.draw(bus, shape, matrix, real), F.end()
//   sitOn(b, root, at, face, { floor, hands, turn })      puts a skeleton on a seat: hips on the cushion, knees bent, feet on the floor
//   holdOn(b, root, at, face, pole, up, side)                 stands and grips a pole
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { limb, turnTo, grasp, lean } from '../moves/ik.js';
import { bar, hold, shut, EASY } from '../moves/hold.js';
import { skeleton } from '../moves/layer.js';
import { CUSHION, DRIVER } from './busshape.js';
import { hash } from './geo.js';

const v = () => new T.Vector3(), HIP = v(), F = v(), S = v(), A = v(), B = v(), C = v(), D = v(), POLE = v(), UP = new T.Vector3(0, 1, 0), HIPS = 0.095, POLE_R = 0.018, SIDES = [['L', 1], ['R', -1]];
const dirs = (face) => { F.set(Math.sin(face), 0, Math.cos(face)); S.set(Math.cos(face), 0, -Math.sin(face)); }; // ahead, and to the person's left
const curl = (b, s, a) => { for (let i = 1; i < 5; i++) for (const [j, k] of [['', 1], ['1', 1.15], ['2', 0.8]]) { const o = b[`${s}Finger${i}${j}`]; if (o) o.rotateZ(a * k); } };
// at: the point on the floor under the middle of the seat (world)
export function sitOn(b, root, at, face, { hands = 'lap', turn = 0, k = 1, wheel = null, wide = 0.1, back = 0.05 } = {}) {
  dirs(face); root.position.copy(at); root.rotation.set(0, face, 0); root.updateWorldMatrix(true, true); const scale = root.scale.y, toes = {};
  for (const [s] of SIDES) { b[s + 'Foot'].getWorldPosition(A); (b[s + 'Toe0'] ?? b[s + 'Foot']).getWorldPosition(B).sub(A); toes[s] = [A.y - root.position.y, B.dot(F), B.y]; }
  b.Pelvis.getWorldPosition(HIP); A.copy(at).addScaledVector(F, -0.1); root.position.x += A.x - HIP.x; root.position.z += A.z - HIP.z; root.position.y += at.y + CUSHION + HIPS * scale - HIP.y; root.updateWorldMatrix(true, true); lean(b.Spine, face, -back);
  POLE.copy(F).addScaledVector(UP, 0.7).normalize();
  for (const [s, e] of SIDES) { b[s + 'Thigh'].getWorldPosition(A); const p = C.copy(A).addScaledVector(F, 0.41 * scale).addScaledVector(S, e * (wide - 0.09)); p.y = at.y + toes[s][0]; limb(b[s + 'Thigh'], b[s + 'Calf'], b[s + 'Foot'], p, k, POLE.clone()); if (b[s + 'Toe0']) { b[s + 'Foot'].getWorldPosition(A); turnTo(b[s + 'Foot'], b[s + 'Toe0'], B.copy(A).addScaledVector(F, Math.max(0.05, toes[s][1])).addScaledVector(S, e * 0.02).addScaledVector(UP, toes[s][2])); } }
  if (turn) { lean(b.Neck, face, 0, 0, turn * 0.45); lean(b.Head, face, 0, 0, turn * 0.55); }
  if (hands === 'wheel') for (const [s, e] of SIDES) { const g = bar(b, s, 0.0165); hold(b, s, wheel[s].at, wheel[s].up, 1, g, { face, pole: C.copy(S).multiplyScalar(e * 0.6).addScaledVector(UP, -1) }); shut(b, s, g.shape); }
  else if (hands) for (const [s, e] of SIDES) {
    b[s + 'Thigh'].getWorldPosition(A); b[s + 'Calf'].getWorldPosition(B); if (hands === 'phone') { A.copy(HIP.copy(b.Pelvis.getWorldPosition(HIP))).addScaledVector(F, 0.33).addScaledVector(S, e * 0.045); A.y += 0.27; grasp(b, s, A, B.copy(UP).multiplyScalar(0.55).addScaledVector(F, 0.5).addScaledVector(S, -e * 0.1), 1, { fwd: C.copy(S).multiplyScalar(-e).addScaledVector(F, 0.6), face }); curl(b, s, 0.45); continue; }
    A.lerp(B, hands === 'fold' ? 0.62 : 0.64); A.y += 0.088 * scale; if (hands === 'fold') { A.addScaledVector(S, -e * 0.075); if (e > 0) { A.y += 0.03; A.addScaledVector(F, -0.02); } } // the palm lies on the thigh, or on the other hand
    grasp(b, s, A, B.copy(S).multiplyScalar(-e), 1, { fwd: C.copy(F).addScaledVector(S, -e * (hands === 'fold' ? 1.7 : 0.2)).addScaledVector(UP, -0.5), face, pole: D.copy(S).multiplyScalar(e * 0.7).addScaledVector(UP, -1).addScaledVector(F, -0.35).clone() }); shut(b, s, EASY, hands === 'fold' ? 1 : 0.6);
  }
}
export function holdOn(b, root, at, face, pole, up = UP, side = 'L') { // pole: the place of the hand on it, in the world; up: along the pole, which leans with the bus on a hill
  root.position.copy(at); root.rotation.set(0, face, 0); root.updateWorldMatrix(true, true); const g = bar(b, side, POLE_R), e = side === 'L' ? 1 : -1; dirs(face); hold(b, side, pole, up, 1, g, { face, pole: C.copy(S).multiplyScalar(e * 0.5).addScaledVector(UP, -1) }); if (b.hands) b.hands[side] = g.shape; else shut(b, side, g.shape);
}

// a real person in a pose, as an ordinary shape
function freeze(g, act) {
  const root = g.scene, b = skeleton(root), mx = new T.AnimationMixer(root), clip = g.animations.find((a) => /idle/i.test(a.name)); if (clip) { mx.clipAction(clip).play(); mx.setTime(0.4); } root.updateWorldMatrix(true, true); if (b.Pelvis) act(b, root); root.updateMatrixWorld(true);
  const out = []; root.traverse((m) => {
    if (!m.isSkinnedMesh) return; const src = m.geometry, n = src.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), M = new T.Matrix4(), X = new T.Matrix4(), bones = m.skeleton.bones.map((o, i) => new T.Matrix4().multiplyMatrices(o.matrixWorld, m.skeleton.boneInverses[i]).multiply(m.bindMatrix)), si = src.attributes.skinIndex, sw = src.attributes.skinWeight;
    for (let i = 0; i < n; i++) { X.elements.fill(0); let t = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; t += w; const e = bones[si.getComponent(i, k)].elements; for (let j = 0; j < 16; j++) X.elements[j] += e[j] * w; } if (t && Math.abs(t - 1) > 1e-3) for (let j = 0; j < 16; j++) X.elements[j] /= t; A.fromBufferAttribute(src.attributes.position, i).applyMatrix4(X).toArray(P, i * 3); if (src.attributes.normal) B.fromBufferAttribute(src.attributes.normal, i).transformDirection(X).toArray(N, i * 3); }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('normal', new T.BufferAttribute(N, 3)); if (src.attributes.uv) q.setAttribute('uv', src.attributes.uv); if (src.index) q.setIndex(src.index); const mt = m.material.clone(); mt.vertexColors = false; /* the colours of these models are masks for the clothes, not colours */ if (mt.transparent) { mt.transparent = false; mt.alphaTest = 0.5; } void M; out.push([q, mt]);
  });
  return out;
}
// one sitting figure for far away: white parts take the colour of the clothes
function figure() {
  const paint = (g, h) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color(h); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; }, Y = CUSHION;
  const tube = (r0, r1, a, b, h, n = 6) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r1, r0, d.length(), n, 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return paint(g, h); }, ball = (r, x, y, z, h, sx = 1, sy = 1, sz = 1) => paint(new T.SphereGeometry(r, 8, 6).scale(sx, sy, sz).translate(x, y, z), h);
  const P = [ball(0.2, 0, Y + 0.38, -0.12, '#ffffff', 0.95, 1.45, 0.62), ball(0.17, 0, Y + 0.12, -0.08, '#33363d', 1.05, 0.7, 0.9), tube(0.05, 0.045, [0, Y + 0.6, -0.12], [0, Y + 0.7, -0.1], '#a97a5c'), ball(0.105, 0, Y + 0.78, -0.09, '#b3835f', 0.82, 1.12, 0.98), ball(0.108, 0, Y + 0.815, -0.112, '#1c1714', 0.88, 1.02, 0.95)];
  for (const s of [-1, 1]) P.push(tube(0.082, 0.062, [s * 0.09, Y + 0.09, -0.08], [s * 0.11, Y + 0.08, 0.33], '#33363d'), tube(0.058, 0.044, [s * 0.11, Y + 0.08, 0.33], [s * 0.11, 0.08, 0.31], '#33363d'), ball(0.055, s * 0.11, 0.05, 0.37, '#17181a', 0.85, 0.8, 2), tube(0.055, 0.045, [s * 0.2, Y + 0.54, -0.12], [s * 0.235, Y + 0.27, -0.02], '#ffffff'), tube(0.042, 0.034, [s * 0.235, Y + 0.27, -0.02], [s * 0.12, Y + 0.18, 0.2], '#ffffff'), ball(0.045, s * 0.11, Y + 0.17, 0.23, '#b3835f', 0.9, 0.6, 1.3));
  return mergeGeometries(P);
}

const CLOTHES = ['#d8d4c8', '#7c2f35', '#2f4d73', '#49604a', '#c9a35a', '#5b5470', '#e7e7e4', '#38424d', '#8a5a3c', '#9fb2bf'];
export function makeFolk({ scene, low, base, loadModel = (m) => new GLTFLoader().loadAsync(`${base}people/${m}.glb`) }) {
  const RIDERS = low ? [['um-khaled', 'lap'], ['salem', 'lap'], ['leen-student', 'phone']] : [['um-khaled', 'lap'], ['salem', 'lap'], ['leen-student', 'phone'], ['hamzeh', 'lap'], ['dana', 'fold'], ['omar-student', 'phone']], DRIVERS = low ? ['abu-samer-bus-driver'] : ['abu-samer-bus-driver', 'hamzeh'];
  const real = [], men = [], MAX = low ? 6 : 12, M = new T.Matrix4(), X = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = v(), U = v(), col = new T.Color(); let asked = false, t = 0, left = 0;
  const inst = (list, max) => list.map(([g, m]) => { const q = new T.InstancedMesh(g, m, max); q.frustumCulled = false; q.count = 0; q.castShadow = false; q.receiveShadow = true; scene.add(q); return q; });
  const wheel = (s) => { const a = s > 0 ? -0.15 : Math.PI + 0.15, r = DRIVER.r, k = DRIVER.tilt, z = DRIVER.ahead - 0.07, y = DRIVER.up, p = (c, n) => new T.Vector3(c, n * Math.cos(k), n * Math.sin(k)); return { at: p(Math.cos(a) * r, Math.sin(a) * r).add(new T.Vector3(0, y, z)), up: p(-Math.sin(a) * s, Math.cos(a) * s) }; };
  // the models come when the first bus is close, one after the other
  async function load() {
    if (asked) return; asked = true; const O = new T.Vector3();
    for (let i = 0; i < DRIVERS.length; i++) try { const g = await loadModel(DRIVERS[i]); men[i] = inst(freeze(g, (b, root) => sitOn(b, root, O, 0, { hands: 'wheel', wheel: { L: wheel(1), R: wheel(-1) }, back: -0.13, wide: 0.13 })), low ? 3 : 8); } catch (e) { console.warn('bus driver', e); }
    for (let i = 0; i < RIDERS.length; i++) try { const [m, hands] = RIDERS[i], g = await loadModel(m); real[i] = inst(freeze(g, (b, root) => { sitOn(b, root, O, 0, { hands, turn: [0.25, -0.3, 0, 0.12, -0.2, 0][i] }); if (hands === 'phone') lean(b.Neck, 0, 0.35); }), MAX); } catch (e) { console.warn('passenger', e); }
  }
  const cheap = new T.InstancedMesh(figure(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), low ? 60 : 150); cheap.frustumCulled = false; cheap.count = 0; cheap.receiveShadow = true; cheap.setColorAt(0, col.set('#ffffff')); scene.add(cheap);
  cheap.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif(color.r<.98)vColor.xyz=color.xyz;\n#endif'); };
  const add = (list, m) => { for (const q of list) { if (q.count >= q.instanceMatrix.count) return false; q.setMatrixAt(q.count++, m); } return true; }, all = () => [cheap, ...men.flatMap((l) => l ?? []), ...real.flatMap((l) => l ?? [])];
  const api = {
    load, real, men, cheap, RIDERS,
    // who sits where in this bus: always the same people in the same bus
    crew(c, shape) {
      if (c.crew && c.crew.shape === shape && c.crew.packed === !!c.full) return c.crew; const seats = [], id = c.id, share = c.full ? 1 : 0.3 + hash(id, 5) * 0.3, first = Math.floor(hash(id, 9) * 97);
      shape.seats.forEach((q, i) => { if (!c.full && (q.pair || q.before)) return; if (!c.full && hash(id, i, 3) > share * (q.window ? 1.35 : 0.6)) return; seats.push({ q, i, who: (first + seats.length) % 97, turn: (hash(id, i, 7) - 0.5) * 0.14, size: 0.97 + hash(id, i, 11) * 0.06, col: CLOTHES[Math.floor(hash(id, i, 13) * CLOTHES.length)], t: hash(id, i, 17) * 9 }); });
      seats.sort((p, q) => Math.abs(p.q.z - shape.pair[0].z) - Math.abs(q.q.z - shape.pair[0].z)); // the ones near the two who talk are real people first
      return (c.crew = { seats, shape, packed: !!c.full, man: id % DRIVERS.length });
    },
    begin(dt = 0) { t += dt; left = low ? 8 : 30; for (const m of all()) m.count = 0; },
    draw(c, shape, bus, close) { // close: draw them as real people
      const w = api.crew(c, shape), sway = clamp_(((c.v ?? 0) - (c.v0 ?? c.v ?? 0)) * 0.9, 0.05); c.v0 = (c.v0 ?? c.v ?? 0) + ((c.v ?? 0) - (c.v0 ?? c.v ?? 0)) * 0.08; if (close) load();
      M.compose(V.set(shape.driver.x, shape.driver.y, shape.driver.z + 0.07), Q.setFromEuler(E.set(0, 0, 0)), U.setScalar(1)).premultiply(bus); if (!(close && men[w.man] && add(men[w.man], M))) one(M, '#5d7fa3');
      for (const s of w.seats) { M.compose(V.set(s.q.x, s.q.y, s.q.z), Q.setFromEuler(E.set(-sway + 0.006 * Math.sin(t * 1.1 + s.t), s.turn, 0.008 * Math.sin(t * 0.7 + s.t * 2), 'YXZ')), U.setScalar(s.size)).premultiply(bus); const r = real[s.who % RIDERS.length]; if (!(close && r && left-- > 0 && add(r, M))) one(M, s.col); }
    },
    end() { for (const m of all()) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m === cheap) m.instanceColor.needsUpdate = true; } } },
    hide() { for (const m of all()) m.visible = false; },
  };
  function one(m, c) { if (cheap.count >= cheap.instanceMatrix.count) return; cheap.setColorAt(cheap.count, col.set(c)); cheap.setMatrixAt(cheap.count++, m); }
  void X; return api;
}
const clamp_ = (x, m) => Math.max(-m, Math.min(m, x));
