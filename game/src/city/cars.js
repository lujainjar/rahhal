// All cars of the game: the models made in Blender (tools/cars), and how each kind drives.
// The numbers are those of the real kinds of cars seen in Amman. Makers, model names and prices are made up, see showroom.js.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { PLATE_TURNS, badgeAt, nameAt, outline, plateOf } from './plates.js';

// mass kg, power kW, top km/h, t100: seconds from 0 to 100 km/h, drive: driven wheels, grip: tyres, cd: drag area m2, tall: height of the middle of the weight, rough: how well it goes off the road (0 to 1)
// part: how many of 100 parked cars, go: how many of 100 moving cars. Long cars do not fit in the parking places, so they only drive.
export const CARS_ = {
  hybrid: { name: 'Hybrid', ar: 'هايبرد', mass: 1390, power: 96, top: 180, t100: 10.6, drive: 'front', grip: 0.92, cd: 0.58, tall: 0.52, rough: 0.25, sound: 'hybrid', park: 24, go: 22 },
  saloon: { name: 'Saloon', ar: 'سيدان', mass: 1440, power: 121, top: 205, t100: 9.3, drive: 'front', grip: 0.95, cd: 0.62, tall: 0.53, rough: 0.25, sound: 'four', park: 22, go: 18 },
  mini: { name: 'Small hatchback', ar: 'سيارة صغيرة', mass: 960, power: 57, top: 160, t100: 14, drive: 'front', grip: 0.88, cd: 0.66, tall: 0.54, rough: 0.25, sound: 'small', park: 13, go: 9 },
  classic: { name: 'Old German saloon', ar: 'سيدان قديمة', mass: 1430, power: 86, top: 178, t100: 13, drive: 'rear', grip: 0.8, cd: 0.86, tall: 0.55, rough: 0.35, sound: 'diesel', park: 9, go: 6 },
  electric: { name: 'Electric saloon', ar: 'كهربائية', mass: 1760, power: 205, top: 225, t100: 5.8, drive: 'rear', grip: 1.0, cd: 0.51, tall: 0.45, rough: 0.2, sound: 'electric', park: 9, go: 8 },
  suv: { name: 'Family 4x4', ar: 'جيب عائلي', mass: 1610, power: 132, top: 192, t100: 10, drive: 'all', grip: 0.92, cd: 0.86, tall: 0.65, rough: 0.6, sound: 'four', park: 13, go: 11 },
  offroad: { name: 'Desert 4x4', ar: 'جيب صحراوي', mass: 2230, power: 195, top: 178, t100: 10.5, drive: 'all', grip: 0.84, cd: 1.3, tall: 0.8, rough: 0.95, sound: 'six', park: 4, go: 4 },
  pickup: { name: 'Pickup', ar: 'بكب', mass: 2010, power: 132, top: 175, t100: 12, drive: 'rear', grip: 0.8, cd: 1.15, tall: 0.75, rough: 0.85, sound: 'diesel', park: 0, go: 7 },
  van: { name: 'Van', ar: 'فان', mass: 2150, power: 125, top: 168, t100: 14, drive: 'rear', grip: 0.8, cd: 1.2, tall: 0.8, rough: 0.35, sound: 'diesel', park: 0, go: 5 },
  coupe: { name: 'Sports coupe', ar: 'كوبيه رياضية', mass: 1720, power: 335, top: 250, t100: 4.6, drive: 'rear', grip: 1.06, cd: 0.72, tall: 0.47, rough: 0.1, sound: 'eight', park: 2, go: 2 },
  taxi: { name: 'Taxi', ar: 'تاكسي', mass: 1440, power: 100, top: 185, t100: 10.5, drive: 'front', grip: 0.92, cd: 0.64, tall: 0.53, rough: 0.25, sound: 'four', park: 4, go: 24, color: '#f0c22e' },
  police: { name: 'Police car', ar: 'شرطة', mass: 1520, power: 165, top: 225, t100: 7.2, drive: 'front', grip: 1.02, cd: 0.66, tall: 0.52, rough: 0.4, sound: 'four', park: 0, go: 0, color: '#eef0f0' },
  'police-suv': { name: 'Police 4x4', ar: 'شرطة', mass: 1700, power: 180, top: 212, t100: 7.8, drive: 'all', grip: 1.0, cd: 0.88, tall: 0.62, rough: 0.8, sound: 'six', park: 0, go: 0, color: '#eef0f0' },
};
export const KINDS = Object.keys(CARS_);
const COLOURS = { classic: ['#c9bb98', '#8a2a22', '#e6e2d6', '#3c5a4a', '#5a6f8a', '#2b2a28'], coupe: ['#a01414', '#101214', '#e3b012', '#1d3f8f', '#d9dcde'], offroad: ['#e8e4da', '#b8a77f', '#2c3a2c', '#c9ccce', '#1c1d1f'] },
  COMMON = ['#e9eaea', '#d8dadb', '#c3c6c8', '#8d9296', '#54595e', '#23262a', '#f1f1ee', '#7c1f22', '#27406b', '#b9ad97', '#e6e7e6', '#9fa4a6'];
export const colourOf = (k, u) => CARS_[k].color ?? (COLOURS[k] ?? COMMON)[Math.floor(u) % (COLOURS[k] ?? COMMON).length];
export const coloursOf = (k) => (CARS_[k].color ? [CARS_[k].color] : [...(COLOURS[k] ?? COMMON)]);
// Every car keeps one number, and it picks the number plate.
export const newPlate = () => Math.floor(Math.random() * PLATE_TURNS);
// The colour of one car for the graphics card. Red above 1: the brake lights are on. Blue also carries the number of the plate.
export const tint = (col, o) => { col.set(o.color); if (o.brake) col.r += 2; col.b += 4 * (o.plate ?? 0); return col; };
const pick = (what) => {
  const all = KINDS.reduce((a, k) => a + CARS_[k][what], 0);
  return (u) => { u *= all; for (const k of KINDS) if ((u -= CARS_[k][what]) < 0) return k; return 'saloon'; };
};
export const parkedKind = pick('park'), movingKind = pick('go'); // u: 0 to 1

// What each Blender material becomes in the one car material of props.js:
// 0 dull, 1 takes the car's colour, 2 glass, 3 lamp, 4 shiny in its own colour, 5 and 6 police lights, 7 rear lamp, 8 metal, 9 number plate, 10 logo, 11 model name
const PART = { Paint: 1, PaintB: 4, Green: 4, Gloss: 4, Glass: 2, LampFront: 3, Sign: 3, LampRear: 7, SirenR: 5, SirenB: 6, Chrome: 8, Alloy: 8, AlloyD: 8, Steel: 8, LampBody: 8, LampReverse: 4, Amber: 4, Plate: 9, Badge: 10, Name: 11, Screen: 4 };
// one shape out of the pieces of a model, each with its colour and part number
export function melt(meshes, root, kind) {
  const pos = [], uv = [], nor = [], col = [], part = [], idx = [], v = new T.Vector3(), M = new T.Matrix4(), N = new T.Matrix3();
  for (const m of meshes) {
    const g = m.geometry, P = g.attributes.position, Q = g.attributes.normal, name = m.material.name.split('.')[0], my = kind === 'taxi' && (name === 'LampBody' ? [4, { r: 0.3, g: 0.32, b: 0.34 }] : name === 'Gloss' && [0, { r: 0.014, g: 0.014, b: 0.015 }]), k = my ? my[0] : PART[name] ?? 0, c = my ? my[1] : name === 'Paint' ? { r: 1, g: 1, b: 1 } : m.material.color, at = pos.length / 3;
    m.updateWorldMatrix(true, false); if (root) M.copy(root.matrixWorld).invert().multiply(m.matrixWorld); else M.identity(); N.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
      if (k === 9) col.push(...plateOf(kind), 0); else col.push(c.r, c.g, c.b); part.push(k); uv.push(0, 0);
    }
    if (k === 10) shape(pos, at, kind);
    if (k > 8) onPicture(pos, uv, at, k === 10 ? badgeAt(kind) : k === 11 ? nameAt(kind) : [0, 0, 1, 1]);
    for (let i = 0; i < g.index.count; i++) idx.push(at + g.index.getX(i));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('part', new T.Float32BufferAttribute(part, 1)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// the round plates for the logo, front and back, get the outline of the maker's badge
const LIFT = { electric: 0.022, coupe: 0.045 }; // metres up at the front: the number plate covered a part
function shape(pos, at, kind) {
  for (const s of [1, -1]) {
    const l = []; for (let i = at; i < pos.length / 3; i++) if (pos[i * 3 + 2] * s > 0) l.push(i * 3); if (l.length < 5) continue;
    const mid = (k) => (Math.min(...l.map((i) => pos[i + k])) + Math.max(...l.map((i) => pos[i + k]))) / 2, C = [0, 1, 2].map(mid), hi = l.reduce((a, i) => (pos[i + 1] > pos[a + 1] ? i : a)), lo = l.reduce((a, i) => (pos[i + 1] < pos[a + 1] ? i : a));
    let uy = pos[hi + 1] - pos[lo + 1], uz = pos[hi + 2] - pos[lo + 2]; const h = Math.hypot(uy, uz); uy /= h; uz /= h; const R = Math.max(...l.map((i) => Math.abs(pos[i] - C[0]))), X_ = (i) => ((pos[i] - C[0]) / R) * s, Y_ = (i) => ((pos[i + 1] - C[1]) * uy + (pos[i + 2] - C[2]) * uz) / R;
    const round = l.filter((i) => Math.hypot(X_(i), Y_(i)) > 0.9).map((i) => Math.atan2(Y_(i), X_(i))).sort((a, b) => a - b), n = round.filter((a, i) => !i || a - round[i - 1] > 0.1).length, to = outline(kind, n), up = s > 0 ? LIFT[kind] ?? 0 : 0;
    for (const [i, x, y] of l.map((i) => [i, X_(i), Y_(i)])) { const [X, Y] = to(x, y), d = (Y - y) * R + up; pos[i] = C[0] + X * R * s; pos[i + 1] += d * uy; pos[i + 2] += d * uz; }
  }
}
// lay a picture over the plates and logos at the front (z > 0) and at the back
function onPicture(pos, uv, at, [u0, v0, w, h]) {
  for (const s of [1, -1]) {
    const l = []; for (let i = at; i < pos.length / 3; i++) if (pos[i * 3 + 2] * s > 0) l.push(i); if (!l.length) continue;
    const X = l.map((i) => pos[i * 3] * s), Y = l.map((i) => pos[i * 3 + 1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    l.forEach((i, n) => { uv[i * 2] = u0 + (w * (X[n] - x0)) / (x1 - x0); uv[i * 2 + 1] = v0 + (h * (y1 - Y[n])) / (y1 - y0); });
  }
}
const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const meshes = (o) => { const l = []; o.traverse((m) => m.isMesh && l.push(m)); return l; };

// the street versions of all kinds: { kind: { mid, far, wide, long, high, axles, R } }
export async function loadCars(base) {
  const L = loader(), out = {};
  await Promise.all(KINDS.map(async (k) => {
    const b = await L.loadAsync(`${base}cars/${k}-far.glb`);
    let info = {}; b.scene.traverse((o) => { if (o.userData.size) info = o.userData; });
    const far = melt(meshes(b.scene), b.scene, k);
    out[k] = { mid: far.clone(), far, wide: info.size[0] / 2, high: info.size[1], long: info.size[2] / 2, axles: info.wheels, R: info.R };
  }));
  // the finer shapes for close by come after the first picture; until then the simple ones stand in for them
  const later = async () => { for (const k of KINDS) try { const a = await L.loadAsync(`${base}cars/${k}-mid.glb`), g = melt(meshes(a.scene), a.scene, k); out[k].mid.dispose(); out[k].mid.copy(g); } catch (e) { console.warn('car', k, e); } };
  Object.defineProperty(out, 'later', { value: later });
  return out;
}
// the one you sit in, as separate pieces: { body, door, steer, wheels } and where the seat is
export async function loadHero(base, kind) {
  const g = await loader().loadAsync(`${base}cars/${kind}.glb`), by = {}; let info = {};
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (o.userData.seat) info = o.userData; if (/^(body|glass|door|door_glass|steer|wheel_..)$/.test(o.name)) by[o.name] = o; });
  return { by, info, scene: g.scene, meshes };
}
