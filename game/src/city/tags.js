// Names floating over the city, the country and the planet. Only a few at a time, never on top of each other.
import * as T from 'three';
import { onEarth, SEA } from './earth.js';

const JORDAN = [['عمّان', 'Amman', 31.95, 35.9275, 1], ['الزرقاء', 'Zarqa', 32.07, 36.09], ['السلط', 'Salt', 32.04, 35.73], ['مادبا', 'Madaba', 31.716, 35.794], ['جرش', 'Jerash', 32.276, 35.893], ['عجلون', 'Ajloun', 32.333, 35.752],
  ['إربد', 'Irbid', 32.556, 35.85], ['البحر الميت', 'Dead Sea', 31.6, 35.49], ['الكرك', 'Karak', 31.185, 35.705], ['الأزرق', 'Azraq', 31.88, 36.83], ['البتراء', 'Petra', 30.3285, 35.444], ['وادي رم', 'Wadi Rum', 29.576, 35.42], ['العقبة', 'Aqaba', 29.53, 35.006]];

export function makeTags(root, { geo, places, high }) {
  const all = [], v = new T.Vector3();
  const add = (ar, en, p, lo, hi, big) => {
    window.lang?.learn(en, ar); // the same names stand in other places on the screen
    const e = document.createElement('span'); e.className = big ? 'big' : ''; e.dir = 'auto';
    e.append(ar || en); if (ar && en) { const s = document.createElement('small'); s.textContent = en; s.dir = 'ltr'; e.append(s); }
    e.append(document.createElement('i')); e.style.opacity = 0; root.append(e); all.push({ e, p, lo, hi, w: Math.max((ar || en).length * (big ? 15 : 9), (en || '').length * 8) + 14, h: big ? 62 : 44, on: false });
  };
  for (const [ar, en, a, o, big] of JORDAN) { const q = onEarth(a, o, 0).multiplyScalar(1000); q.y += SEA; add(ar, en, q, big ? 14000 : 20000, big ? 1e9 : 1.6e6, big); }
  for (const p of places) add(p.ar, p.en, new T.Vector3(p.x, geo.hill(p.x, p.z) + 25, p.z), 90, 9000);
  for (const [x, z, ar, en] of geo.meta.hoods) add(ar, en, new T.Vector3(x, geo.hill(x, z) + 20, z), 700, 15000);
  let last = -1;
  return {
    update(cam, alt) {
      cam.updateMatrixWorld();
      const W = innerWidth, H = innerHeight, put = [], reach = Math.max(1500, alt * 5);
      if (alt > 60 || last > 60) for (const t of all) {
        let on = alt > t.lo && alt < t.hi;
        if (on) {
          const d = v.copy(t.p).distanceTo(cam.position);
          v.project(cam);
          const x = (v.x / 2 + 0.5) * W, y = (0.5 - v.y / 2) * H;
          on = v.z < 1 && d < reach && x > 40 && x < W - 40 && y > 60 && y < H - 90 && !put.some((q) => Math.abs(q[0] - x) < (q[2] + t.w) / 2 && Math.abs(q[1] - y) < (q[3] + t.h) / 2);
          if (on) { put.push([x, y, t.w, t.h]); t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; if (put.length > 22) break; }
        }
        if (on !== t.on) { t.on = on; t.e.style.opacity = on ? 1 : 0; }
      }
      const s = alt < 40 ? '' : alt < 1000 ? `${Math.round(alt / 10) * 10} m up` : alt < 1e4 ? `${(alt / 1000).toFixed(1)} km up` : `${Math.round(alt / 1000).toLocaleString('en')} km up`;
      if (high.textContent !== s) high.textContent = s;
      last = alt;
    },
  };
}
