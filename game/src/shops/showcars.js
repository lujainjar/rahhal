// The cars that stand inside a showroom: the full models, lit by the lamps of the room.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as cars from '../city/cars.js';
import { lit } from './kit.js';
const cache = new Map(), glassy = (m) => /^Glass/.test(m.material.name);
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const shape = (base, k, low) => cache.get(k) ?? cache.set(k, L.loadAsync(`${base}cars/${k}${low ? '-mid' : ''}.glb`).then((g) => { g.scene.updateMatrixWorld(true); const l = []; g.scene.traverse((m) => m.isMesh && l.push(m)); const clear = low ? [] : l.filter(glassy); return [cars.melt(l.filter((m) => !clear.includes(m)), g.scene, k), clear.length ? cars.melt(clear, g.scene, k) : null]; })).get(k);
export async function showCars(s, spots, list, { base, low, carM, ok }) {
  const chain = (m, env) => { const a = m.onBeforeCompile; lit(m, s.U, env); const b = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { a.call(m, q, r); b.call(m, q, r); }; m.customProgramCacheKey = () => 'showcar' + env; return m; };
  const paint = carM.clone(); paint.onBeforeCompile = carM.onBeforeCompile; paint.side = T.DoubleSide; chain(paint, 0.55); const glass = lit(new T.MeshStandardMaterial({ color: '#0c1114', transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.5, depthWrite: false }), s.U, 0.6) ?? null;
  const M = new T.Matrix4(); (s.extra ??= []).push(paint); if (glass) s.extra.push(glass);
  for (let i = 0; i < spots.length; i++) {
    const [body, clear] = await shape(base, list[i].k, low); if (!ok()) return; const p = spots[i]; M.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z);
    for (const [g, m] of [[body, paint], [clear, glass]]) if (g && m) { const o = new T.InstancedMesh(g.clone(), m, 1); o.setMatrixAt(0, M); o.setColorAt(0, m !== paint ? new T.Color('#ffffff') : cars.tint ? cars.tint(new T.Color(), { color: list[i].color, plate: (i * 37 + 11) % 240 }) : new T.Color(list[i].color)); o.receiveShadow = true; o.computeBoundingSphere(); if (m === glass) o.renderOrder = 3; s.inside.add(o); await 0; }
  }
}
