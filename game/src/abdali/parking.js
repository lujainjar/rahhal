// The way into the car park of the mall, by car: an entrance in the south wall, where the small service street ends on the map.
// Drive in: your car stands in a free bay of basement two and you stand beside it. Get in again and you are back on the street.
// Inside, nobody drives: the lanes of basement two have no walls for cars (carpark-plan.js).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hud } from '../ui/hud.js';
import { toWorld, toLocal, TURN } from './plan.js';
import { ROWS, BAY } from './carpark-plan.js';

// metres of the mall: the middle of the opening on the wall, the way out of it, along the wall
const AT = [48.56, 196.63], N = [-0.37, 0.929], W = 6, H = 3.3, ROAD = [53, 204];
// bays that are free and close to the lobby: [row, bay]. Nearest first
const FREE = [[2, 5], [3, 7], [2, 4], [3, 6], [2, 16], [3, 16], [1, 3], [4, 3], [2, 17], [3, 17], [1, 15], [4, 8], [0, 11], [5, 11]];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function startParking(w) {
  const { geo, pos, scene } = w, ab = w.abdali, mall = () => (ab.ready ? geo.mall : null), door = toWorld(AT[0] + N[0] * 3.4, AT[1] + N[1] * 3.4); let gate = null, busy = false, armed = true, told = 0;
  const bay = ([r, i]) => { const q = ROWS[r]; return { a: BAY.a0 + (i + 0.5) * BAY.w, b: (q.b0 + q.b1) / 2, yaw: q.open > 0 ? 0 : Math.PI, stand: q.open > 0 ? q.b1 + 1.1 : q.b0 - 1.1 }; };
  const put = (o, x, y, z, yaw) => { Object.assign(o, { x, y, z, yaw, vx: 0, vz: 0, w: 0, vy: 0, u: 0, tilt: 0, roll: 0, air: false, sleep: 0 }); };
  const dark = async (f) => { const d = document.getElementById('dark'); busy = true; if (d) d.className = 'on'; await wait(650); try { await f(); } finally { await wait(250); if (d) d.className = ''; busy = false; } };

  async function goIn(o) {
    const m = mall(), spot = FREE.map(bay).find((q) => { const [x, z] = toWorld(q.a, q.b); return !w.life.extra.some((c) => c !== o && Math.abs(c.y - m.Y.B2) < 1.5 && Math.hypot(c.x - x, c.z - z) < 2.2); });
    if (!spot) { hud.toast('The car park is full', 'bad'); armed = false; return; }
    await dark(async () => {
      await w.drive.leave(); const [x, z] = toWorld(spot.a, spot.b), [X, Z] = toWorld(spot.a, spot.stand), y = m.Y.B2; put(o, x, y, z, spot.yaw + TURN); o.keep = true;
      m.step(X, y, Z); pos.set(X, y, Z); w.look(w.yaw, 0.12, 3.2); const t = performance.now(); while (!ab.carpark && performance.now() - t < 20000) await wait(100); // built on the first visit
    });
    hud.toast('Parked in basement two. The lifts go up to the mall', 'good');
  }
  async function goOut(o) {
    await dark(async () => { const m = mall(), [x, z] = toWorld(AT[0] + N[0] * 5.2 + 1.2, AT[1] + N[1] * 5.2), [X, Z] = toWorld(...ROAD), y = geo.ground(x, z); armed = false; put(o, x, y, z, Math.atan2(X - x, Z - z)); m.step(x, y, z); pos.set(x, y, z); w.look(o.yaw, 0.16, 6.4); await wait(200); });
  }

  // the entrance itself: a concrete frame, a dark way down, a sign
  function build() {
    const [x, z] = toWorld(...AT), g = new T.Group(), y = Math.min(...[[0, 1], [-2.6, 2], [2.6, 2]].map(([u, v]) => geo.ground(...toWorld(AT[0] + N[0] * v + N[1] * u, AT[1] + N[1] * v - N[0] * u)))), box = (a, b, c, X, Y, Z) => new T.BoxGeometry(a, b, c).translate(X, Y + b / 2, Z);
    g.position.set(x, y, z); g.rotation.y = Math.atan2(N[0], N[1]) + TURN; const add = (l, m) => { const q = new T.Mesh(mergeGeometries(l), m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    add([box(0.7, H + 1, 1.9, -W / 2 - 0.35, -0.7, 0.75), box(0.7, H + 1, 1.9, W / 2 + 0.35, -0.7, 0.75), box(W + 1.9, 1.15, 2.1, 0, H, 0.8)], new T.MeshStandardMaterial({ color: '#b9b3a6', roughness: 0.9 }));
    add([box(W, H + 0.6, 0.08, 0, -0.6, 0.42)], new T.MeshBasicMaterial({ color: '#0c0d0e' })); // it is dark down there
    add([box(0.3, 1.1, 0.3, W / 2 + 0.35, 0, 2.1), box(0.1, 1.9, 0.1, W / 2 + 0.35, 0.8, 2.1)], new T.MeshStandardMaterial({ color: '#d1a03a', roughness: 0.6 })); // the bar stands open
    const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 1024; c.height = 152; k.fillStyle = '#1c4f8f'; k.fillRect(0, 0, 1024, 152); k.fillStyle = '#fff'; k.textBaseline = 'middle'; k.textAlign = 'center'; k.font = '800 118px Tajawal, sans-serif'; k.fillText('P', 82, 84); k.fillRect(150, 22, 6, 108); k.font = '800 66px Tajawal, sans-serif'; k.fillText('موقف سيارات المول', 720, 84, 540); k.font = '700 46px Tajawal, sans-serif'; k.fillText('MALL CAR PARK', 300, 84, 260);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; const s = new T.Mesh(new T.PlaneGeometry(W, (W * 152) / 1024), new T.MeshBasicMaterial({ map })); s.position.set(0, H + 0.58, 1.86); g.add(s);
    scene.add(g); return g;
  }

  w.tick.push(() => {
    const m = mall(); if (!m || busy) return; gate ??= build(); const far = Math.hypot(pos.x - gate.position.x, pos.z - gate.position.z), under = !!m.me && !!m.base(pos.y); gate.visible = far < 420 && !under;
    const o = w.drive?.car; if (!o || w.drive.act) return;
    if (m.base(o.y)?.name === 'B2' && Math.abs(o.y - m.Y.B2) < 1) { goOut(o); return; }
    const d = Math.hypot(o.x - door[0], o.z - door[1]); if (d > 9) armed = true;
    if (d < 22 && !w.mission && performance.now() - told > 60000) { told = performance.now(); hud.toast('Drive in to park under the mall'); }
    if (armed && d < 3.3 && o.v < 14 && !w.mission && !(w.police?.stars > 0)) { armed = false; goIn(o); }
  });
  return { AT, door, get busy() { return busy; }, toLocal };
}
