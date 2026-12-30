// Abdali Mall and the Boulevard. plan.js: where everything is. street.js, front.js, mall.js: how it looks. make.js: materials.
import * as T from 'three';
import { Mall, ORIGIN, TURN, GATES, halls, toWorld } from './plan.js';
import { Make, Fronts, materials, night, clock, inside as lamp } from './make.js';
import { street } from './street.js';
import { houseMaterials } from './houses.js';
import { front, screen } from './front.js';
import { inside } from './mall.js';
import { WORDS, brighten } from './arcade.js';

const FAR = 1500, NEAR = 95, BIG = { CINEMA: ['سينما القمر', 'QAMAR CINEMA'], FOOTBALL: ['ملعب الكرة', 'FOOTBALL ZONE'], CLIMB: ['حيط التسلق', 'CLIMB & JUMP'], ARCADE: [WORDS.name.ar, WORDS.name.en] };
export function makeAbdali({ scene, city, tex, low }) {
  const geo = city.geo, hall = new T.Group(), ab = { hall, ready: false, mall: null, group: new T.Group() }; let outer = null, gen = null, made = null, mats = null, busy = false, cellsOf = new Map(), F = null, FS = null, face = null, tick = 0, steps = null;
  scene.add(ab.group); hall.position.set(ORIGIN[0], 0, ORIGIN[1]); hall.rotation.y = TURN;
  const near = (x, z) => Math.max(Math.abs(x + 1970) - 310, Math.abs(z + 1530) - 150, 0);
  const add = (l) => { for (const s of l) { const k = Math.floor(s.x / 8) * 9999 + Math.floor(s.z / 8); (cellsOf.get(k) ?? cellsOf.set(k, []).get(k)).push(s); } };
  // a person walks round benches, trees and masts
  ab.push = (x, z, r) => { if (!ab.ready || geo.mall?.me) return [x, z]; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const s of cellsOf.get(a * 9999 + b) ?? []) { const d = Math.hypot(x - s.x, z - s.z), m = s.r + r - d; if (m > 0) { x += ((x - s.x) / (d || 1)) * m; z += ((z - s.z) / (d || 1)) * m; } } return [x, z]; };
  const palms = (l, parent) => { const parts = city.K.palm.parts, o = new T.Object3D(); for (const [g, m] of parts) { const q = new T.InstancedMesh(g, m, l.length); l.forEach(([x, y, z, r, s], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); q.castShadow = true; q.receiveShadow = true; q.computeBoundingSphere(); parent.add(q); } };
  const sheetOf = (l) => { // boards with writing: one picture for all of them
    const c = document.createElement('canvas'), H = 96; c.width = 1024; c.height = H * Math.ceil(l.length / 2); const g = c.getContext('2d'), P = [], U = [], I = []; g.textBaseline = 'middle'; g.textAlign = 'center';
    l.forEach((b, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * H, [ar, en] = b.words ?? BIG[b.big]; g.fillStyle = b.back ?? '#0d0d10'; g.fillRect(x, y, 512, H); g.fillStyle = b.ink ?? '#fff'; g.font = '800 52px Tajawal, sans-serif'; g.fillText(ar, x + 372, y + 50, 250 * (b.fit ?? 1)); g.font = '700 36px Tajawal, sans-serif'; g.fillText(en, x + 130, y + 52, 240 * (b.fit ?? 1));
      const s = Math.sin(b.yaw), k = Math.cos(b.yaw), n = P.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(b.a + (k * u * b.w) / 2, b.y + v * b.h, b.b - (s * u * b.w) / 2); U.push((x + (u + 1) * 256) / 1024, 1 - (y + (1 - v) * H) / c.height); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const t = new T.CanvasTexture(c), e = new T.BufferGeometry(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; e.setAttribute('position', new T.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); e.setIndex(I); return new T.Mesh(e, new T.MeshBasicMaterial({ map: t })); };
  async function open() {
    busy = true; await geo.need(-2290, -1700, -1660, -1390); if (document.fonts?.load) await Promise.all(['700 30px Tajawal', '800 30px Tajawal'].map((f) => document.fonts.load(f, 'العبدلي').catch(() => 0)));
    mats = { ...materials(tex, low), ...houseMaterials() }; const mall = (geo.mall = ab.mall = new Mall(geo)); for (const r of mall.rooms) { geo.found.push(r); geo.onRoom?.(r); }
    let k = new Make(); FS = new Fronts(170, ab.group, 1040); const s = street({ geo, k, fronts: FS, low }); FS.done(); ab.street = s; const g = k.out(mats, /stone|white|metal|dark|pane|curtain|casing/); palms(s.palms, g); ab.group.add(g);
    k = new Make(); outer = front({ geo, mall, k }); add(s.solid); add(outer.solid); const o = k.out(mats); hall.add(o); face = screen(mall); hall.add(face); hall.add(sheetOf(GATES.map((q) => ({ ...q.board, w: 5.2, h: 0.86, back: '#e9dcc4', ink: '#3a2c20' }))));
    // jets of water in the floor
    { const q = new T.InstancedMesh(new T.CylinderGeometry(0.05, 0.11, 1, 6, 1, true).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: '#dfeef2', transparent: true, opacity: 0.55, depthWrite: false }), s.jets.length); q.frustumCulled = false; ab.group.add(q); ab.jets = q; }
    ab.group.add(hall); hall.updateMatrixWorld(true); ab.ready = true; busy = false; city.changed = true;
  }
  function* build() { const k = new Make(), words = []; F = new Fronts(420, hall, 2496); F.m.visible = false; const o = yield* inside({ mall: ab.mall, k, fronts: F, words }); F.done(); made = k.out(mats, /^$/); steps = mats.steps.map; palms(o.palms, made); made.add(sheetOf(words)); made.add(F.m); F.m.visible = true; ab.seats = o.seats; const p = o.play; ab.film = p.film; ab.ball = p.ball; ab.train = p.train; ab.arcade = p.arcade; made.add(p.arcade.group); ab.cars = p.cabins; if (p.screen) made.add(p.screen); if (p.ball) made.add(p.ball.mesh, p.ball.keeper); if (p.train) made.add(...p.train.cars); made.add(...p.cabins); hall.add(made); made.updateMatrixWorld(true); }
  const O = new T.Object3D();
  ab.update = (dt, at, cam, time, alt) => {
    const d = near(at.x, at.z); if (!ab.ready) { if (d < FAR && !busy) open().catch((e) => console.error('abdali', e)); return; }
    ab.group.visible = d < 2600 && alt < 1500; if (!ab.group.visible) return; clock.value += dt; const me = ab.mall.me; lamp.value = 0.16 + night.value * 0.6; for (const n of ['floor', 'white', 'ceil', 'wood', 'cloth', 'dark']) { const q = mats[n]; if (q.envMap !== scene.environment) { q.envMap = scene.environment; q.needsUpdate = true; } q.envMapIntensity = scene.environmentIntensity * (n === 'floor' ? 0.75 : 0.62); q.envMapRotation.copy(scene.environmentRotation); }
    const dm = Math.max(Math.abs(at.x + 1786) - 105, Math.abs(at.z + 1517) - 107, 0); if (dm < NEAR && !made) { gen ??= build(); const t = performance.now(); let q; do q = gen.next(); while (!q.done && performance.now() - t < 6); city.changed = true; }
    if (made) made.visible = dm < NEAR * 1.6 && alt < 300; if (steps) steps.offset.y -= dt * 0.32;
    if (made && ab.arcade) { const h = halls().find((q) => q.name === 'ARCADE'), [a, b] = h.at(0, 0), [x, z] = toWorld(a, b), on = me && ab.mall.level(at.y) === 3; ab.arcade.group.visible = on; if (on) brighten(low); if (on && Math.hypot(x - at.x, z - at.z) < 60) ab.arcade.load(import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL); }
    face.userData.draw(clock.value);
    if (d < 60 && ab.jets) { ab.street.jets.forEach(([x, y, z], i) => { O.position.set(x, y + 0.05, z); O.scale.set(1, 0.25 + 1.5 * Math.max(0, Math.sin(clock.value * 1.3 + i * 0.9)) ** 2, 1); O.updateMatrix(); ab.jets.setMatrixAt(i, O.matrix); }); ab.jets.instanceMatrix.needsUpdate = true; }
    if (tick++ % 6 === 0) { if (F && made) for (const r of ab.mall.rooms) F.show(r.id, r.shut !== false); for (const o of geo.mine) for (const r of o.rooms ?? []) FS.show(r.id, r.shut !== false); }
  };
  return ab;
}
