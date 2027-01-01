// Ramadan: lanterns and crescents over Rainbow Street, the cannon at sunset, a qatayef stand at night, and the musaharati who wakes the street before dawn.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import { wallet } from '../game/wallet.js';
import { IFTAR, SUHOOR } from './hours.js';

export function makeRamadan(w, { clock, path, spot, fx, busy, respect }) {
  const { scene, geo, pos } = w, lit = []; let g = null, stand = null, man = null, t = 0, ate = false; const glow = (c, k = 2.2) => { const m = new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.15, roughness: 0.5 }); m.userData.k = k; lit.push(m); return m; };
  function build() {
    g = new T.Group(); scene.add(g); const gold = glow('#ffc65a'), warm = glow('#ffd9a0', 3), red = glow('#e0533a', 1.3), teal = glow('#2f9c8c', 1.3), wire = new T.MeshStandardMaterial({ color: '#22201d' }), rows = path.filter((_, i) => i > 1 && i % 3 === 0).slice(0, 14);
    const moon = new T.Shape(); moon.absarc(0, 0, 0.42, 0.55, 5.73, false); moon.absarc(0.17, 0, 0.3, 5.45, 0.83, true); const crescent = new T.ExtrudeGeometry(moon, { depth: 0.05, bevelEnabled: false }), bulb = new T.SphereGeometry(0.045, 8, 6), body = new T.CylinderGeometry(0.11, 0.15, 0.3, 6), cap = new T.ConeGeometry(0.15, 0.14, 6).translate(0, 0.22, 0), rope = new T.CylinderGeometry(0.008, 0.008, 1, 4);
    const all = { bulb: [], body: [], cap: [], moon: [], rope: [], body2: [] }, O = new T.Object3D(), put = (k, x, y, z, yaw = 0, s = 1) => { O.position.set(x, y, z); O.rotation.set(0, yaw, 0); O.scale.setScalar(s); O.updateMatrix(); all[k].push(O.matrix.clone()); };
    rows.forEach((a, n) => { const half = a.off + 1.6, yaw = Math.atan2(a.dx, a.dz), y0 = geo.ground(a.x, a.z) + 6.1, N = 14; let last = null; for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, x = a.x + a.dz * half * u, z = a.z - a.dx * half * u, y = y0 + u * u * 0.75; if (last) { O.position.set((x + last[0]) / 2, (y + last[1]) / 2, (z + last[2]) / 2); O.scale.set(1, Math.hypot(x - last[0], y - last[1], z - last[2]), 1); O.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x - last[0], y - last[1], z - last[2]).normalize()); O.updateMatrix(); all.rope.push(O.matrix.clone()); } last = [x, y, z]; if (i % 7 === 0 && i !== 7) continue; if (i === 7) put('moon', x, y - 0.55, z, yaw, 1.15); else if (i % 3 === 0) { put(n % 2 ? 'body' : 'body2', x, y - 0.3, z); put('cap', x, y - 0.3, z); } else put('bulb', x, y - 0.06, z); } });
    for (const [k, ge, m] of [['bulb', bulb, warm], ['body', body, red], ['body2', body, teal], ['cap', cap, gold], ['moon', crescent, gold], ['rope', rope, wire]]) { const q = new T.InstancedMesh(ge, m, all[k].length); all[k].forEach((x, i) => q.setMatrixAt(i, x)); q.castShadow = false; q.computeBoundingSphere(); g.add(q); }
    { // the stand: a round hot plate on a table, with the little pancakes on it
      const [x, z] = spot(70, 1), a = path[14], s = (stand = new T.Group()); s.position.set(x, geo.foot(x, z), z); s.rotation.y = Math.atan2(a.x - x, a.z - z); const wood = new T.MeshStandardMaterial({ color: '#6a4326', roughness: 0.8 }), iron = new T.MeshStandardMaterial({ color: '#2b2b2d', metalness: 0.7, roughness: 0.4 }), dough = new T.MeshStandardMaterial({ color: '#e6bd7c', roughness: 0.85 }), add = (ge, m, X, Y, Z) => { const q = new T.Mesh(ge, m); q.position.set(X, Y, Z); q.castShadow = q.receiveShadow = true; s.add(q); return q; };
      add(new T.BoxGeometry(1.7, 0.07, 0.7), wood, 0, 0.86, 0); for (const u of [-0.78, 0.78]) for (const v of [-0.28, 0.28]) add(new T.BoxGeometry(0.06, 0.84, 0.06), wood, u, 0.42, v); add(new T.BoxGeometry(1.62, 0.5, 0.03), new T.MeshStandardMaterial({ color: '#8a2b1b', roughness: 0.8 }), 0, 0.58, 0.34); add(new T.CylinderGeometry(0.31, 0.31, 0.04, 30), iron, -0.4, 0.92, 0); add(new T.CylinderGeometry(0.28, 0.26, 0.03, 30), iron, 0.45, 0.91, 0);
      for (let i = 0; i < 7; i++) { const r = i ? 0.19 : 0, f = i * 1.047; add(new T.CylinderGeometry(0.075, 0.075, 0.012, 16), dough, -0.4 + Math.sin(f) * r, 0.947, Math.cos(f) * r); } for (let i = 0; i < 11; i++) add(new T.SphereGeometry(0.065, 12, 8, 0, 6.3, 0, 1.57).scale(1, 0.75, 0.62), dough, 0.45 + Math.sin(i * 2.4) * 0.17 * Math.sqrt(i / 11), 0.925, Math.cos(i * 2.4) * 0.17 * Math.sqrt(i / 11)); add(new T.SphereGeometry(0.07, 10, 8), warm, 0, 2.05, 0); add(new T.CylinderGeometry(0.014, 0.014, 1.2, 6), wood, 0, 1.47, -0.1); g.add(s);
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#8a2b1b'; q.fillRect(0, 0, 512, 128); q.fillStyle = '#ffeccb'; q.font = '800 84px Tajawal, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('قطايف رمضان', 256, 70); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const b = add(new T.PlaneGeometry(1.5, 0.375), new T.MeshStandardMaterial({ map: tx, roughness: 0.8 }), 0, 0.6, 0.36); b.castShadow = false; s.at = { x, z, yaw: s.rotation.y };
    }
  }
  const open = () => clock.ramadan && clock.between(IFTAR + 0.6, 3);
  function seller() { const a = stand.at, p = w.life.people.find((q) => q.qat); if (open() && !busy()) { if (!p && Math.hypot(a.x - pos.x, a.z - pos.z) < 60 && w.life.ready) { const q = w.life.add(['abu-mahmoud-vegetables', 'faris-cashier', 'salem', 'hamzeh'], a.x - Math.sin(a.yaw) * 0.75, a.z - Math.cos(a.yaw) * 0.75); if (q) { q.qat = true; q.yaw = a.yaw; q.own = (o, dt) => { o.speed = 0; o.yaw = a.yaw; o.y = geo.foot(o.x, o.z); o.t3 = (o.t3 ?? 0) + dt; o.play(o.t3 % 9 < 6 ? 'work' : 'idle'); }; } } } else if (p) p.gone = true; }
  // he walks down the street with his drum, before the last meal of the night
  function drummer(dt) {
    const on = clock.ramadan && !busy() && clock.between(SUHOOR - 1.2, SUHOOR + 0.2); if (man && !w.life.people.includes(man)) { man = null; drum.visible = false; } if (!on) { if (man) { man.gone = true; } return; }
    if (!man) { if (!w.life.ready || Math.hypot(path[10].x - pos.x, path[10].z - pos.z) > 130) return; man = w.life.add(['abu-samer-bus-driver', 'salem', 'hamzeh'], path[2].x, path[2].z); if (!man) return; man.m = 10; man.dir = 1; man.beat = 0;
      man.own = (p, dt) => { p.m += p.dir * 1.05 * dt; if (p.m > 200) p.dir = -1; if (p.m < 8) p.dir = 1; const i = Math.min(path.length - 2, Math.floor(p.m / 5)), k = p.m / 5 - i, a = path[i], b = path[i + 1]; p.x = a.x + (b.x - a.x) * k + a.dz * 1.1; p.z = a.z + (b.z - a.z) * k - a.dx * 1.1; const y = Math.atan2(b.x - a.x, b.z - a.z) + (p.dir < 0 ? Math.PI : 0); p.yaw += ((((y - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * Math.min(1, dt * 4); p.y = geo.foot(p.x, p.z); p.speed = 1.05; p.play('walk'); }; }
    drum.visible = true; drum.position.set(man.x + Math.sin(man.yaw) * 0.3, man.y + 1.02, man.z + Math.cos(man.yaw) * 0.3); drum.rotation.set(0.5, man.yaw, 0, 'YXZ');
    if ((man.beat -= dt) < 0) { man.n = ((man.n ?? -1) + 1) % 8; man.beat = [0.32, 0.32, 0.5, 0.25, 0.25, 0.32, 0.32, 1.6][man.n]; fx.drum(man, man.n % 3 === 0 ? 1 : 0.55); } const d = Math.hypot(man.x - pos.x, man.z - pos.z); if (d < 28 && (man.call = (man.call ?? 0) - dt) < 0) { man.call = 17; voice.react('musaharati', 'call', man); hud.toast('The musaharati: \u2068يا نايم، وحّد الدايم!\u2069 \u2066Wake up, it is time for suhoor!\u2069'); }
  }
  const drum = new T.Group(); { const skin = new T.MeshStandardMaterial({ color: '#e9dcc0', roughness: 0.8 }), wood = new T.MeshStandardMaterial({ color: '#7a3b1e', roughness: 0.6 }); drum.add(new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.2, 22), wood), new T.Mesh(new T.CylinderGeometry(0.172, 0.172, 0.012, 22), skin)); drum.children[1].position.y = 0.105; drum.visible = false; scene.add(drum); }
  let last = clock.hour;
  return {
    get group() { return g; }, get man() { return man; }, get stand() { return stand; },
    set(on) { clock.ramadan = on; clock.save(); hud.toast(on ? 'Ramadan kareem! The lights are up on Rainbow Street' : 'Ramadan is over. Eid mubarak!', 'good'); },
    update(dt) {
      const h = clock.hour; if (clock.ramadan && !g && !busy()) build(); if (g) { g.visible = clock.ramadan; const k = w.time.dark ?? 0; for (const m of lit) m.emissiveIntensity = 0.15 + k * m.userData.k; }
      if (clock.ramadan && !busy() && last < IFTAR && h >= IFTAR && h - last < 0.5) { fx.cannon(); hud.banner('Iftar', ['The cannon! Everybody is at the table now', 'صحتين وعافية']); ate = false; } last = h;
      if (g) { if ((t -= dt) < 0) { t = 0.5; seller(); } } drummer(dt);
      const s = stand?.at, close = s && open() && !busy() && !w.ride && w.life.people.some((q) => q.qat) && Math.hypot(s.x + Math.sin(s.yaw) * 1 - pos.x, s.z + Math.cos(s.yaw) * 1 - pos.z) < 1.9;
      hud.action('qatayef', close ? { label: 'Buy qatayef, 1 JD', press: () => { if (!wallet.pay(1, 'Qatayef')) return; fx.sizzle(); hud.toast('Hot qatayef with walnuts. Ramadan kareem!', 'good'); if (!ate) { ate = true; respect(1); } } } : null);
    },
  };
}
