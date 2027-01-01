// What makes the drive with the coffee hard: Rainbow Street is dug up, so the way goes round through the small streets. There are speed bumps,
// a cat, and children after a ball. const way = await obstacles(w, k, { taxi, spill, abu, toast }); way.step(dt) every picture.
// Nobody can be hurt: when it gets too close Abu Laith pulls the handbrake, and that costs coffee.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import TALKS from '../../content/talks.json';
import { hero } from '../ui/hero.js';

const WORKS = [-262, 2.4], SHUT = [-250, 7.3]; // the hole; a place on the piece of street that is closed
const BUMPS = [[-293.5, 121], [-214, 196.6], [-117, 148]], CAT = [-288, 86], KIDS = [-166, 196.8];
const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });

export async function obstacles(w, k, { taxi, spill, abu, sound }) {
  const { geo, city, life } = w, all = new T.Group(), bins = []; await k.load(-200, 100, 260); w.scene.add(all);
  // the street is closed: traffic, and the yellow path, take another way (life.js and police.js look at r.works)
  const shut = () => { for (const q of geo.roadsAt(...SHUT)) if (q.r.drive && q.e < 0 && !q.r.works && q.r.w > 6.5) q.r.works = true; };
  shut(); const road = geo.roadsAt(...SHUT).find((q) => q.r.works)?.r;
  // where on a street: the middle, and the way it runs
  const on = (x, z) => { const q = geo.roadsAt(x, z).filter((q) => q.r.drive).sort((a, b) => a.e - b.e)[0]; if (!q) return null; const L = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az), tx = (q.s.bx - q.s.ax) / L, tz = (q.s.bz - q.s.az) / L; return { x: q.x, z: q.z, tx, tz, w: q.r.w, yaw: Math.atan2(tx, tz) }; };
  const put = (m, x, y, z, yaw = 0) => { m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; all.add(m); return m; };
  const block = (x, z, r) => { const q = { x, z, r }, key = city.bk(Math.floor(x / 4), Math.floor(z / 4)), l = city.bins.get(key); l ? l.push(q) : city.bins.set(key, [q]); bins.push([key, q]); };
  k.own(() => { all.removeFromParent(); all.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); for (const [key, q] of bins) { const l = city.bins.get(key), i = l?.indexOf(q) ?? -1; if (i >= 0) l.splice(i, 1); } for (const q of geo.roadsAt(...SHUT)) delete q.r.works; if (road) delete road.works; });

  /* ---------- the street that is dug up ---------- */
  { const o = on(...WORKS), at = (f, s) => [o.x + o.tx * f - o.tz * s, o.z + o.tz * f + o.tx * s], n = Math.round(o.w / 1.15), red = mat('#d8402c'), white = mat('#f4f1ea'), orange = mat('#f07a1c'), dirt = mat('#8a6a48'), dark = mat('#2c241d');
    for (let i = 0; i <= n; i++) { const s = (i / n - 0.5) * o.w, [x, z] = at(-5, s); block(x, z, 0.5); } // no car gets through
    for (const s of [-1, 1]) { const [x, z] = at(-5, s * o.w * 0.25), y = geo.foot(x, z), L = o.w * 0.46; for (let j = 0; j < 6; j++) { const [a, b] = at(-5, s * o.w * 0.25 + (j - 2.5) * (L / 6)); for (const h of [0.95, 0.55]) put(new T.Mesh(new T.BoxGeometry(L / 6, 0.22, 0.05), j % 2 ? white : red), a, y + h, b, o.yaw); } for (const e of [-1, 1]) { const [a, b] = at(-5, s * o.w * 0.25 + e * L * 0.46); put(new T.Mesh(new T.BoxGeometry(0.07, 1.15, 0.5), dark), a, y + 0.57, b, o.yaw); } put(new T.Mesh(new T.SphereGeometry(0.1, 10, 8), mat('#ffb020', { emissive: '#ff9a10', emissiveIntensity: 1.4 })), x, y + 1.2, z); }
    for (const [f, s] of [[-7.5, -3], [-7.8, 0], [-7.5, 3], [0, -3.6], [0, 3.6], [6, -3], [6, 3]]) { const [x, z] = at(f, s), y = geo.foot(x, z); put(new T.Mesh(new T.ConeGeometry(0.2, 0.62, 14), orange), x, y + 0.34, z); put(new T.Mesh(new T.BoxGeometry(0.44, 0.05, 0.44), dark), x, y + 0.025, z); put(new T.Mesh(new T.CylinderGeometry(0.095, 0.13, 0.12, 14), white), x, y + 0.4, z); }
    { const [x, z] = at(0.5, 0.6), y = geo.foot(x, z); put(new T.Mesh(new T.BoxGeometry(2.1, 0.05, 5), dark), x, y + 0.03, z, o.yaw); const p = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 4.6, 16), mat('#4d86a8')); p.rotation.set(Math.PI / 2, 0, -o.yaw, 'YXZ'); put(p, x, y + 0.16, z, o.yaw); }
    for (const [f, s, r] of [[-0.6, -1.9, 1.15], [1.1, -2.2, 0.95], [2.6, -1.8, 1.05]]) { const [x, z] = at(f, s), m = put(new T.Mesh(new T.SphereGeometry(r, 14, 7, 0, 6.3, 0, 1.57), dirt), x, geo.foot(x, z), z, f); m.scale.y = 0.75; }
  }

  /* ---------- speed bumps ---------- */
  const bumps = BUMPS.map(([x, z]) => { const o = on(x, z), N = Math.round((o.w - 0.3) / 0.5), W = (o.w - 0.3) / N, g = new T.CylinderGeometry(0.42, 0.42, W - 0.01, 14, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), A = mat('#1e1f21'), B = mat('#f2c230', { emissive: '#f2c230', emissiveIntensity: 0.18 });
    for (let i = 0; i < N; i++) { const s = (i + 0.5 - N / 2) * W, a = o.x - o.tz * s, b = o.z + o.tx * s, m = put(new T.Mesh(g, i % 2 ? A : B), a, geo.street(a, b).y ?? geo.foot(a, b), b, o.yaw); m.scale.y = 0.24; }
    // a yellow sign a little before it
    for (const e of [-1]) { const d = e * 13, a = o.x + o.tx * d + o.tz * (o.w / 2 + 0.5), b = o.z + o.tz * d - o.tx * (o.w / 2 + 0.5), [X, Z] = city.push(a, b, 0.2), y = geo.foot(X, Z); put(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.2, 8), mat('#8d9396')), X, y + 1.1, Z); const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.translate(64, 64); q.rotate(Math.PI / 4); q.fillStyle = '#1e1f21'; q.fillRect(-44, -44, 88, 88); q.fillStyle = '#f2c230'; q.fillRect(-38, -38, 76, 76); q.rotate(-Math.PI / 4); q.fillStyle = '#1e1f21'; q.beginPath(); q.moveTo(-34, 14); for (let i = 0; i <= 20; i++) q.lineTo(-34 + i * 3.4, 14 - Math.max(0, Math.sin(((i - 4) / 12) * Math.PI)) * 24); q.lineTo(34, 20); q.lineTo(-34, 20); q.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; put(new T.Mesh(new T.PlaneGeometry(0.95, 0.95), new T.MeshStandardMaterial({ map: t, transparent: true, side: T.DoubleSide })), X, y + 2.3, Z, o.yaw + Math.PI); }
    return { ...o, was: null }; });

  /* ---------- a cat, and children after a ball ---------- */
  const tom = cat(); all.add(tom); const C = on(...CAT), K = on(...KIDS);
  const side = (o, s) => [o.x - o.tz * s * (o.w / 2 + 0.55), o.z + o.tx * s * (o.w / 2 + 0.55)];
  const ball = new T.Mesh(new T.IcosahedronGeometry(0.13, 2), mat('#f5f3ee')); ball.castShadow = true; all.add(ball);
  const kids = await Promise.all([['kareem-kid', 0], ['zaid-kid', 1.5]].map(async ([m, d]) => { const [x, z] = side(K, 1), p = await k.npc(m, x + K.tx * d, z + K.tz * d, Math.atan2(K.tz, -K.tx), { hp: 9999, max: 9999, kid: true }); return Object.assign(p, { d }); }));
  const cross = [{ o: C, s0: -1, t: -1, len: 1.7, see: 17 }, { o: K, s0: 1, t: -1, len: 3, see: 31 }]; // t: seconds since they ran, -1: waiting
  const place = (c, s) => { const a = (c.o.w / 2 + 0.55) * s; return [c.o.x - c.o.tz * a, c.o.z + c.o.tx * a]; }, W3 = (m, x, z, h = 0) => m.position.set(x, geo.foot(x, z) + h, z);
  W3(tom, ...place(cross[0], -1)); W3(ball, ...place(cross[1], 1), 0.13);
  // how far in front of the taxi is this place, and how far beside it?
  const seen = (x, z) => { const dx = x - taxi.x, dz = z - taxi.z, s = Math.sin(taxi.yaw), c = Math.cos(taxi.yaw); return [dx * s + dz * c, Math.abs(dx * c - dz * s)]; };
  const stop = (what, n) => { taxi.vx = taxi.vz = 0; spill(n); hud.toast(`Abu Laith pulled the handbrake! ${what}`, 'bad'); };
  let spoke = 0, clock = 0, slow = 0, stood = 0, queue = 0;
  return {
    step(dt) {
      if ((clock -= dt) < 0) { clock = 1.5; shut(); }
      // a car you hit does not stand in the way for ever: when you cannot go on, its driver leaves
      stood = taxi.v < 1.2 ? stood + dt : Math.max(0, stood - dt * 0.5); if (stood > 3) { const l = life.extra.filter((o) => o !== taxi && !o.mine && o.driver !== undefined && Math.hypot(o.x - taxi.x, o.z - taxi.z) < 8); if (l.length) { for (const o of l) w.drive.remove(o); stood = 0; hud.toast('The other driver shouted something and left'); } }
      queue = taxi.v < 1.2 ? queue + dt : 0; if (queue > 16) { queue = 0; const c = life.cars.filter((c) => c.v < 0.4).map((c) => [seen(c.x, c.z), c]).filter(([[f, s]]) => f > 0 && f < 11 && s < 2.2).sort((a, b) => a[0][0] - b[0][0])[0]; if (c) life.take(c[1]); } // a jam that does not move
      // he sees the works and explains them
      if (!spoke && Math.hypot(taxi.x - WORKS[0], taxi.z - WORKS[1]) < 62) { spoke = 1; const l = TALKS['jo-pipe'].he; voice.line(l, 'abu-laith'); hud.toast(`Abu Laith: \u2068${(hero.id === 'woman' && l.arF) || l.ar}\u2069`); hud.toast('We finish a street, and then we remember a pipe under it. Go round!'); }
      for (const b of bumps) { const f = (taxi.x - b.x) * b.tx + (taxi.z - b.z) * b.tz, s = Math.abs((taxi.x - b.x) * -b.tz + (taxi.z - b.z) * b.tx), d = Math.cos(taxi.yaw - b.yaw) >= 0 ? 1 : -1;
        if (s < b.w / 2 + 1) { if (!slow && Math.abs(f) < 30 && f * d < 0) { slow = 1; hud.toast('Speed bumps! Slow down, under 15 km/h'); }
          for (const e of [1.35, -1.35]) { const q = f + e * d, was = b.was; if (was !== null && Math.abs(q) < 4 && Math.sign(q) !== Math.sign(was + e * d)) { taxi.dive += (e > 0 ? -1 : 1) * Math.min(0.075, 0.012 + taxi.v * 0.006); sound?.(Math.min(1, taxi.v / 9)); if (e > 0) b.v = taxi.v; else if (Math.max(b.v ?? 0, taxi.v) > 5) spill(Math.min(24, 4 + (Math.max(b.v ?? 0, taxi.v) - 5) * 3.6)); } } }
        b.was = f; }
      for (const c of cross) {
        if (c.done) continue; const [f, l] = seen(c.o.x, c.o.z);
        if (c.t < 0) { if (f > 4 && f < Math.max(c.see, taxi.v * 2.4) && l < 6) { c.t = 0; if (c.o === K) for (const p of kids) { const a = (K.w / 2 + 0.7) * -1; p.speed = 4; p.go([K.x - K.tz * a + K.tx * p.d, K.z + K.tx * a + K.tz * p.d], true); } } continue; }
        c.t += dt; const q = Math.min(1, c.t / c.len), s = c.s0 * (1 - 2 * q), [x, z] = place(c, s);
        if (c.o === C) { W3(tom, x, z, Math.abs(Math.sin(c.t * 15)) * 0.07); tom.rotation.y = Math.atan2(-C.tz * -c.s0, C.tx * -c.s0); tom.legs.forEach((m, i) => (m.rotation.x = q < 1 ? Math.sin(c.t * 24 + (i % 2) * 2.4) * 0.8 : 0)); tom.tail.rotation.x = -0.7 + Math.sin(c.t * 9) * 0.2; }
        else { const g = Math.min(1, c.t / 2.1), [a, b] = place(c, c.s0 * (1 - 2.05 * g)); W3(ball, a, b, 0.13 + Math.abs(Math.sin(c.t * 7)) * 0.35 * (1 - g)); ball.rotation.x += dt * 9 * (1 - g); }
        // too close: the handbrake
        if (!c.saved && taxi.v > 1) for (const p of c.o === C ? [{ x, z }] : kids) { const [e, n] = seen(p.x, p.z); if (e > 0 && e < taxi.hl + 1.3 + taxi.v * 0.34 && n < taxi.hw + 0.75 && geo.roadsAt(p.x, p.z).some((r) => r.e < 0.2)) { c.saved = 1; stop(c.o === C ? 'A cat!' : 'Children!', c.o === C ? 14 : 22); break; } }
        if (c.t > c.len + 4) { c.done = 1; if (!c.saved && c.o !== C) hud.toast('You waited for the children', 'good'); }
      }
    },
    // did you wait for the children?
    get kind() { return cross[1].done && !cross[1].saved; },
  };
}
// a small street cat, built from a few round shapes. It looks along +z
function cat() {
  const g = new T.Group(), fur = mat('#c98a4b'), pale = mat('#f1e2c9'), add = (geo, m, x, y, z, rx = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  add(new T.CapsuleGeometry(0.085, 0.24, 4, 12).rotateX(Math.PI / 2), fur, 0, 0.24, 0); add(new T.SphereGeometry(0.085, 14, 10), fur, 0, 0.34, 0.23); add(new T.SphereGeometry(0.04, 10, 8), pale, 0, 0.32, 0.3); for (const s of [-1, 1]) add(new T.ConeGeometry(0.032, 0.07, 4), fur, s * 0.045, 0.425, 0.22);
  g.legs = [[-0.05, 0.13], [0.05, 0.13], [0.05, -0.13], [-0.05, -0.13]].map(([x, z]) => add(new T.CylinderGeometry(0.022, 0.018, 0.2, 6).translate(0, -0.1, 0), fur, x, 0.2, z)); g.tail = add(new T.CapsuleGeometry(0.018, 0.26, 3, 8).translate(0, 0.14, 0), fur, 0, 0.27, -0.2, -0.7); g.scale.setScalar(1.25); return g;
}
