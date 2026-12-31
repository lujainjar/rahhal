// The two buses made in Blender (public/bus/brt.glb and city.glb). Their places are in places.json (tools/bus/7-models.mjs); the big files come a little later.
//   busShapes(places) -> { brt, city }: H, W, axles, doors, seats, pair...      const M = await busMeshes(base, 'brt', { low, night, W, H }) -> lists of [shape, material]
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRIVER } from './busshape.js';

export function busShapes(D) { for (const k in D) D[k].pair = D[k].seats.slice(0, 2); return D; }
// the other leaf of a door: a mirror picture, with its faces turned round again
function mirror(g) { const q = g.clone(), i = q.index.array; q.scale(1, 1, -1); for (let k = 0; k < i.length; k += 3) { const a = i[k]; i[k] = i[k + 1]; i[k + 1] = a; } return q; }
// the steering wheel turns by itself, so it is not in the model: a ring, a hub and three spokes, the column along z
function steering(low) { const r = DRIVER.r, g = [new T.TorusGeometry(r, 0.0165, low ? 5 : 8, low ? 18 : 32), new T.CylinderGeometry(0.052, 0.06, 0.045, 14).rotateX(Math.PI / 2)]; for (const a of [0, Math.PI, -Math.PI / 2]) g.push(new T.BoxGeometry(r - 0.045, 0.034, 0.014).translate((r + 0.045) / 2, 0, 0).rotateZ(a)); return mergeGeometries(g); }
export async function busMeshes(base, kind, { low, night, W, H }) {
  const g = await new GLTFLoader().loadAsync(`${base}bus/${kind}${low ? '-1k' : ''}.glb`), by = {}, done = new Set();
  g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (!m.isMesh) return; let o = m; while (o.parent !== g.scene) o = o.parent; (by[o.name] ??= []).push([m.geometry, m.material]); });
  for (const l of Object.values(by)) for (const [, m] of l) {
    if (done.has(m)) continue; done.add(m); for (const t of [m.map, m.emissiveMap]) if (t) { t.anisotropy = low ? 2 : 8; t.needsUpdate = true; }
    if (m.transparent) { m.depthWrite = false; continue; } if (m.emissiveMap) { night.lamps.push(m); m.emissiveIntensity = 0.35; continue; }
    // at night the lamps light up the seats and the people see each other
    m.onBeforeCompile = (s) => { s.uniforms.night = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;varying vec3 vL;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*night*step(abs(vL.x),${(W - 0.07).toFixed(3)})*step(.37,vL.y)*step(vL.y,2.86)*(1.-smoothstep(${(H - 2.1).toFixed(2)},${(H - 1.4).toFixed(2)},vL.z))*step(${(0.12 - H).toFixed(2)},vL.z);`); };
    m.customProgramCacheKey = () => 'bus' + kind;
  }
  const flip = (l) => l.map(([q, m]) => [mirror(q), m]);
  return { body: by.body, mid: by.mid, glass: by.glass, leafA: by.leaf, leafB: flip(by.leaf), paneA: by.leaf_glass, paneB: flip(by.leaf_glass), wheel: by.wheel, far: by.far, steer: [[steering(low), new T.MeshStandardMaterial({ color: '#15171a', roughness: 0.55 })]] };
}
