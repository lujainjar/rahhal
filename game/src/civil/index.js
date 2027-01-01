// The Civil Status and Passports office in Tabarbour. plan.js: places and walking. look.js: how it looks. play.js: what you can do there.
import * as T from 'three';
import { Make, night, inside as lamp } from '../abdali/make.js';
import { Civil, MID, YAW, POTS, POLE, toWorld } from './plan.js';
import { materials, outside, inside, signs, caller } from './look.js';

const FAR = 1100, NEAR = 60;
export function makeCivil({ scene, city, low }) {
  const geo = city.geo, g = new T.Group(), cv = { group: g, ready: false, hall: null }, out = [...POTS.map(([a, b]) => [...toWorld(a, b), 0.75]), [...toWorld(POLE.a, POLE.b), 1.15]]; let busy = false, mats = null, o = null, t = 0;
  g.position.set(MID[0], 0, MID[1]); g.rotation.y = YAW; g.visible = false; scene.add(g);
  cv.push = (x, z, r) => { if (!cv.ready || geo.civil.me) return [x, z]; for (const [a, b, s] of out) { const d = Math.hypot(x - a, z - b) || 0.01, m = s + r - d; if (m > 0) { x += ((x - a) / d) * m; z += ((z - b) / d) * m; } } return [x, z]; };
  async function open() {
    busy = true; await geo.need(-260, -5080, 20, -4880); if (document.fonts?.load) await Promise.all(['700 30px Tajawal', '800 30px Tajawal'].map((f) => document.fonts.load(f, 'أحوال').catch(() => 0)));
    mats = materials(); geo.civil = new Civil(geo); const k = new Make(); o = outside(k, geo.civil); g.add(k.out(mats, /stone|white|metal/), signs(o.list), o.cloth); g.updateMatrixWorld(true); cv.ready = true; busy = false; city.changed = true;
  }
  function room() { const k = new Make(), i = inside(k, geo.civil), h = k.out(mats, /^$/); cv.caller = caller(geo.civil); h.add(signs(i.list), cv.caller.mesh); g.add(h); h.updateMatrixWorld(true); cv.hall = h; city.changed = true; }
  cv.update = (dt, at, alt) => {
    const d = Math.hypot(at.x - MID[0], at.z - MID[1] + 25); if (!cv.ready) { if (d < FAR && !busy) open().catch((e) => console.error('civil', e)); return; }
    g.visible = d < (low ? 1000 : 1900) && alt < 1500; if (!g.visible) return; t += dt; if (d < 260) { o.wave(t); } if (d < NEAR * 2) lamp.value = 0.2 + night.value * 0.55;
    if (d < NEAR && !cv.hall) room(); if (cv.hall) cv.hall.visible = d < NEAR * 2 && alt < 200;
  };
  return cv;
}
