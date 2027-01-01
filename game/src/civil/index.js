// The Civil Status and Passports office in Tabarbour. plan.js: places and walking. look.js: how it looks. play.js: what you can do there.
import * as T from 'three';
import { Make, night, inside as lamp } from '../abdali/make.js';
import { Civil, MID, YAW, POTS, POLE, CART, TABLE, GATE, toWorld } from './plan.js';
import { materials, outside, inside, rooms, signs, caller } from './look.js';
import { deco } from './deco.js';

const FAR = 1100, NEAR = 60;
export function makeCivil({ scene, city, low }) {
  const geo = city.geo, g = new T.Group(), cv = { group: g, ready: false, hall: null, rooms: null, cut: false, blocks: null }, out = [...POTS.map(([a, b]) => [...toWorld(a, b), 0.75]), [...toWorld(POLE.a, POLE.b), 1.15], [...toWorld(CART.a - 0.5, CART.b), 0.5], [...toWorld(CART.a + 0.5, CART.b), 0.5], [...toWorld(TABLE.a - 0.3, TABLE.b), 0.42], [...toWorld(TABLE.a + 0.3, TABLE.b), 0.42]], leaves = []; let busy = false, mats = null, o = null, t = 0;
  g.position.set(MID[0], 0, MID[1]); g.rotation.y = YAW; g.visible = false; scene.add(g);
  cv.push = (x, z, r) => { if (!cv.ready || geo.civil.me) return [x, z]; for (const [a, b, s] of out) { const d = Math.hypot(x - a, z - b) || 0.01, m = s + r - d; if (m > 0) { x += ((x - a) / d) * m; z += ((z - b) / d) * m; } } for (const q of cv.blocks?.() ?? []) { const [a, b] = toWorld(q.a, q.b), d = Math.hypot(x - a, z - b) || 0.01, m = 0.26 + r - d; if (m > 0) { x += ((x - a) / d) * m; z += ((z - b) / d) * m; } } return [x, z]; };
  async function open() {
    busy = true; await geo.need(-260, -5080, 20, -4880); if (document.fonts?.load) await Promise.all(['700 30px Tajawal', '800 30px Tajawal'].map((f) => document.fonts.load(f, 'أحوال').catch(() => 0)));
    mats = materials(); geo.civil = new Civil(geo); const k = new Make(); o = outside(k, geo.civil); g.add(k.out(mats, /stone|white|metal/), signs(o.list), o.cloth); for (const e of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(GATE, 2.8, 0.05), new T.MeshStandardMaterial({ color: '#a9cdd4', transparent: true, opacity: 0.42, roughness: 0.05, depthWrite: false })); m.position.set(0, geo.civil.Y + 1.45, -0.28); m.userData.e = e; m.renderOrder = 4; leaves.push(m); g.add(m); } g.updateMatrixWorld(true); cv.ready = true; busy = false; city.changed = true;
  }
  function room() { const k = new Make(), i = inside(k, geo.civil), h = k.out(mats, /^$/); cv.caller = caller(geo.civil); h.add(signs(i.list), cv.caller.mesh); g.add(h); h.updateMatrixWorld(true); cv.hall = h; cv.deco = deco(geo.civil, h, low); city.changed = true; }
  // the manager's office and the archive, made when somebody opens a door
  cv.openRooms = () => { if (cv.rooms) return cv.rooms; const k = new Make(), i = rooms(k, geo.civil, low), h = k.out(mats, /^$/); h.add(signs(i.list)); g.add(h); h.updateMatrixWorld(true); cv.rooms = h; return h; };
  cv.update = (dt, at, alt) => {
    const d = Math.hypot(at.x - MID[0], at.z - MID[1] + 25); if (!cv.ready) { if (d < FAR && !busy) open().catch((e) => console.error('civil', e)); return; }
    g.visible = d < (low ? 1000 : 1900) && alt < 1500; if (!g.visible) return; t += dt; if (d < 260) { o.wave(t); } const shut = (geo.civil.shut = !!cv.night?.()); cv.door = (cv.door ?? (shut ? 1 : 0)) + ((shut ? 1 : 0) - (cv.door ?? 0)) * Math.min(1, dt * 2.5); for (const m of leaves) { m.visible = cv.door > 0.03; m.position.x = m.userData.e * GATE * (1.5 - cv.door); } if (d < NEAR * 2) { lamp.value = cv.cut ? 0.015 : shut ? 0.1 : 0.2 + night.value * 0.55; mats.glow.color.setScalar(cv.cut ? 0.06 : shut ? 0.3 : 1); if (cv.caller) cv.caller.mesh.visible = !cv.cut; if (cv.hall) cv.deco.update(dt, { hour: cv.hour?.() ?? 10, rain: cv.rain?.() ?? false, cut: cv.cut }); }
    if (d < NEAR && !cv.hall) room(); if (cv.hall) cv.hall.visible = d < NEAR * 2 && alt < 200 && !geo.civil.room; if (cv.rooms) cv.rooms.visible = !!geo.civil.room;
  };
  return cv;
}
