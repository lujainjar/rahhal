// The mall of Abdoun (Taj Mall on the map). plan.js: where everything is and how you walk. things.js: what stands on the floors.
// outside.js, inside.js: how it looks. play.js: what you can do. The materials, shop fronts and boards are those of src/abdali.
import * as T from 'three';
import { Make, Fronts, materials, night, clock, inside as lamp, boards, aside, canvas, lampy } from '../abdali/make.js';
import { Taj, ORIGIN } from './plan.js';
import { outside } from './outside.js';
import { inside } from './inside.js';
import { things } from './things.js';

const FAR = 1700, NEAR = 70;
// the ceiling: white boards, a thin joint every three metres, round lamps
const white = () => canvas(512, 512, (g, W) => { g.fillStyle = '#efebe4'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(120,115,105,.22)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, W); for (const [x, y] of [[128, 128], [384, 128], [128, 384], [384, 384]]) { const s = g.createRadialGradient(x, y, 3, x, y, 26); s.addColorStop(0, '#ffffff'); s.addColorStop(0.5, '#fffaf0'); s.addColorStop(0.62, '#b9b4aa'); s.addColorStop(0.72, 'rgba(228,223,214,0)'); g.fillStyle = s; g.fillRect(x - 30, y - 30, 60, 60); } }, { repeat: new T.Vector2(1 / 6, 1 / 6) });
export function makeTaj({ scene, city, tex, low, abdali }) {
  const geo = city.geo, hall = new T.Group(), tj = { hall, ready: false, mall: null }, cells = new Map(); let busy = false, mats = null, gen = null, made = null, F = null, steps = null, tick = 0;
  hall.position.set(ORIGIN[0], 0, ORIGIN[1]); scene.add(hall);
  const far = (x, z) => Math.hypot(Math.max(Math.abs(x + 3728) - 84, 0), Math.max(Math.abs(z - 973) - 90, 0));
  // a person walks round the posts and bushes in front of the doors
  tj.push = (x, z, r) => { if (!tj.ready || geo.taj.me) return [x, z]; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const s of cells.get(a * 9999 + b) ?? []) { const d = Math.hypot(x - s.x, z - s.z), m = s.r + r - d; if (m > 0) { x += ((x - s.x) / (d || 1)) * m; z += ((z - s.z) / (d || 1)) * m; } } return [x, z]; };
  const palms = (l, parent) => { const q = new T.Object3D(); for (const [g, m] of city.K.palm.parts) { const o = new T.InstancedMesh(g, m, l.length); l.forEach(([x, y, z, r, s], i) => { q.position.set(x, y, z); q.rotation.set(0, r, 0); q.scale.setScalar(s); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.castShadow = true; o.computeBoundingSphere(); parent.add(o); } };
  async function open() {
    busy = true; await geo.need(-3900, 800, -3560, 1150); if (document.fonts?.load) await Promise.all(['700 30px Tajawal', '800 30px Tajawal'].map((f) => document.fonts.load(f, 'عبدون').catch(() => 0)));
    mats = aside(() => materials(tex, low)); mats.ceil = lampy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: white() }), 1.35, 'c'); mats.pool = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.3 });
    const mall = (geo.taj = tj.mall = new Taj(geo)); mall.solid.push(...things().solid); for (const r of mall.rooms) { geo.found.push(r); geo.onRoom?.(r); }
    const k = new Make(), l = [], o = outside({ geo, mall, k, boards: l }); for (const s of o.solid) { const q = Math.floor(s.x / 8) * 9999 + Math.floor(s.z / 8); (cells.get(q) ?? cells.set(q, []).get(q)).push(s); }
    hall.add(k.out(mats), boards(l)); palms(mall.palms, hall); hall.updateMatrixWorld(true); tj.ready = true; busy = false; city.changed = true;
  }
  function* build() {
    const k = new Make(), words = []; F = new Fronts(tj.mall.rooms.length + 4, hall, 52 * Math.ceil((tj.mall.rooms.length + 4) / 4)); F.m.visible = false; const o = yield* inside({ mall: tj.mall, k, fronts: F, words }); yield; F.done(); yield;
    made = k.out(mats, /^$/); steps = mats.steps.map; palms(o.palms, made); made.add(boards(words), F.m); F.m.visible = true; const p = o.play; made.add(...p.cabins, p.screen); if (p.carousel) made.add(p.carousel); Object.assign(tj, { seats: o.seats, cars: p.cabins, film: p.film, carousel: p.carousel, horses: p.horses }); hall.add(made); made.updateMatrixWorld(true); abdali.dummies.add(F, made);
  }
  tj.update = (dt, at, cam, alt) => {
    const d = far(at.x, at.z); if (!tj.ready) { if (d < FAR && !busy) open().catch((e) => console.error('taj', e)); return; }
    hall.visible = d < (low ? 1300 : 2600) && alt < 1500; if (!hall.visible) return; if (!abdali.ready || !abdali.group.visible) clock.value += dt;
    lamp.value = 0.16 + night.value * 0.6; for (const n of ['floor', 'white', 'ceil', 'wood', 'cloth', 'dark']) { const q = mats[n]; if (q.envMap !== scene.environment) { q.envMap = scene.environment; q.needsUpdate = true; } q.envMapIntensity = scene.environmentIntensity * (n === 'floor' ? 0.75 : 0.62); q.envMapRotation.copy(scene.environmentRotation); }
    if (d < NEAR && !made) { gen ??= build(); const t = performance.now(); let q; do q = gen.next(); while (!q.done && performance.now() - t < 6); city.changed = true; }
    if (!made) return; made.visible = d < NEAR * 1.7 && alt < 300; if (!made.visible) return; if (steps) steps.offset.y -= dt * 0.32;
    if (d < 40) { abdali.dummies.load(); if (!abdali.ready && tick % 6 === 0) abdali.dummies.update(cam.position, lamp.value); }
    if (tick++ % 6 === 0) for (const r of tj.mall.rooms) F.show(r.id, r.shut !== false);
  };
  return tj;
}
