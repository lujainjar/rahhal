// A wedding convoy: a car with flowers, the family behind it, horns and a drum. It stops in the street, people get out and dance, and everybody waits.
import * as T from 'three';
import { nodeKey } from '../city/geo.js';
import { along } from '../city/life.js';
import { LEN, GAP, WIDE, gone, beads } from '../moves/dabke.js';
import { voice } from '../game/voice.js';
import { hud } from '../ui/hud.js';

const GUESTS = ['hamzeh', 'dana', 'salem', 'leen-student', 'omar-student', 'um-khaled', 'faris-cashier', 'rima-baker', 'yazan-coffee-seller', 'abu-mahmoud-vegetables']; // all different

export function makeWedding(w, { clock, fx, busy, respect }) {
  const { life, geo, pos, scene, low } = w, N = low ? 4 : 6; let P = null, t = 0;
  const white = new T.MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.45, side: T.DoubleSide }), pink = new T.MeshStandardMaterial({ color: '#e58fa6', roughness: 0.8 }), leaf = new T.MeshStandardMaterial({ color: '#3f6b3a', roughness: 0.9 });
  // where it comes from: back along the street, away from you. And the turns it has to take to reach you
  function way(far) {
    let best = null; for (const d of [1, -1]) {
      const q = life.place(pos.x, pos.z, (r) => life.drivable(r, d) && r.c !== 'living_street'); if (!q) continue; const turns = new Map(), legs = []; let r = q.r, s = q.s, m = 0, D = d, n = 0;
      while (m < far && n++ < 14) {
        const S = along(r), end = D > 0 ? 0 : S[S.length - 1], l = Math.abs(s - end), use = Math.min(l, far - m); legs.push({ r, d: D, from: s, len: use, at: m }); for (let i = 0; i < S.length; i++) turns.set(nodeKey(r.p[i * 2], r.p[i * 2 + 1]), null); m += use; if (m >= far) break;
        const i = D > 0 ? 0 : S.length - 1, x = r.p[i * 2], z = r.p[i * 2 + 1], ax = r.p[(i + D) * 2] - x, az = r.p[(i + D) * 2 + 1] - z; let b = null;
        for (const [o, j] of geo.nodes.get(nodeKey(x, z)) ?? []) { if (o === r || legs.some((g) => g.r === o)) continue; for (const e of [1, -1]) { const k = j - e; if (o.p[k * 2] === undefined || k < 0 || !life.drivable(o, e)) continue; const bx = x - o.p[k * 2], bz = z - o.p[k * 2 + 1], c = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); if (!b || c > b.c) b = { c, o, j, e }; } }
        if (!b || b.c < -0.3) break; const me = [r, i, D]; legs.at(-1).key = nodeKey(x, z); legs.at(-1).turn = me; r = b.o; D = b.e; s = along(r)[b.j];
      }
      for (const g of legs) if (g.key && g.at + g.len < m) turns.set(g.key, g.turn); if (!best || m > best.m) best = { m, legs, turns };
    } return best;
  }
  const spotAt = (o, m) => { const g = o.legs.find((q) => m >= q.at && m <= q.at + q.len); return g && { r: g.r, d: g.d, s: g.from - g.d * (m - g.at) }; };
  function dress(c, lead) {
    const g = new T.Group(), L = c.hl, W = c.hw, y = 0.92, tie = (a, b, wide) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), m = new T.Mesh(new T.BoxGeometry(wide, 0.012, A.distanceTo(B)), white); m.position.copy(A).add(B).multiplyScalar(0.5); m.lookAt(B.clone().sub(A).add(m.position)); g.add(m); }, bow = (x, Y, z, s = 1) => { for (const k of [-1, 1]) { const m = new T.Mesh(new T.SphereGeometry(0.1 * s, 10, 8).scale(1.25, 0.75, 0.45), white); m.position.set(x + k * 0.1 * s, Y, z); g.add(m); } };
    bow(W, 1, 0.15, 0.7); bow(-W, 1, 0.15, 0.7); if (!lead) { bow(0, 0.84, L - 0.12, 0.9); } else {
      tie([0, 0.8, L - 0.1], [W * 0.82, y + 0.08, L - 1.2], 0.07); tie([0, 0.8, L - 0.1], [-W * 0.82, y + 0.08, L - 1.2], 0.07); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt(i / 26) * 0.3, m = new T.Mesh(new T.IcosahedronGeometry(0.062, 1), i % 4 === 3 ? leaf : i % 2 ? pink : white); m.position.set(Math.sin(a) * q * 1.3, y + 0.15 - q * 0.22, L - 0.72 + Math.cos(a) * q); g.add(m); }
      const c2 = document.createElement('canvas'); c2.width = 512; c2.height = 110; const q = c2.getContext('2d'); q.fillStyle = '#fffaf0'; q.fillRect(0, 0, 512, 110); q.strokeStyle = '#c99a3c'; q.lineWidth = 7; q.strokeRect(6, 6, 500, 98); q.fillStyle = '#a3314a'; q.font = '700 62px "Aref Ruqaa", serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('ألف مبروك للعرسان', 256, 56); const tx = new T.CanvasTexture(c2); tx.colorSpace = T.SRGBColorSpace; const s = new T.Mesh(new T.PlaneGeometry(0.95, 0.2), new T.MeshStandardMaterial({ map: tx, roughness: 0.6 })); s.position.set(0, 0.84, -L - 0.03); s.rotation.y = Math.PI; g.add(s);
    } g.traverse((m) => { m.castShadow = false; }); scene.add(g); return g;
  }
  function start() {
    if (P || busy() || w.sound?.hush || w.alt > 120 || w.ride) return false; const o = way(150); if (!o || o.m < 62) return false; const first = Math.min(o.m - 8 * (N - 1) - 5, 90); if (first < 24) return false;
    const party = { turns: o.turns, stop: false }, cars = []; for (const c of [...life.cars]) { const d = Math.hypot(c.x - pos.x, c.z - pos.z); if (o.legs.some((g) => g.r === c.r) && d > 18) c.gone = true; } for (let i = life.cars.length; i--; ) if (life.cars[i].gone) life.cars.splice(i, 1);
    for (let i = 0; i < N; i++) { const q = spotAt(o, first + i * 8); const c = q && life.join({ ...q, k: i ? ['saloon', 'suv', 'hybrid', 'mini', 'saloon', 'suv'][i] : 'saloon' }, party, i === 0 ? [0.92, 0.92, 0.9] : null); if (c) cars.push(c); }
    if (cars.length < 2) { for (const c of cars) c.gone = true; return false; } P = { party, cars, deco: cars.map((c, i) => dress(c, i === 0)), is: 'come', t: 0, folk: [], horn: 0 }; hud.toast('Horns! A wedding is coming down the street', 'good'); return true;
  }
  // the dabke: a line that holds hands, in a half circle round the front of the first car. The steps: src/moves/dabke.js
  const READY = 5, ring = 2.45, bead = new T.Group(); { const m = new T.MeshStandardMaterial({ color: '#b5651d', roughness: 0.3 }), q = new T.InstancedMesh(new T.SphereGeometry(0.011, 8, 6), m, 24), M = new T.Matrix4(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; q.setMatrixAt(i, M.makeTranslation(Math.sin(a) * 0.05, -0.13 - Math.cos(a) * 0.12, 0)); } q.frustumCulled = false; bead.add(q); bead.visible = false; scene.add(bead); }
  const where = (i) => { const T_ = Math.max(0, P.t - READY), a = P.a0 + (Math.floor(T_ / LEN) * WIDE + gone(T_ % LEN) - i * GAP) / ring; return [P.cx + Math.sin(a) * ring, P.cz + Math.cos(a) * ring, a + Math.PI]; };
  function dancers() {
    const c = P.cars[0], n = low ? 5 : 8, s = Math.sin(c.yaw), k = Math.cos(c.yaw); P.cx = c.x + s * (c.hl + 3.3); P.cz = c.z + k * (c.hl + 3.3); P.a0 = c.yaw + Math.PI / 2 + (n * GAP) / ring / 2 - 0.3;
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, p = life.add(GUESTS.slice(i).concat(GUESTS), c.x + k * side * 1.6 - s * (i >> 1), c.z - s * side * 1.6 - k * (i >> 1)); if (!p) continue; p.i = P.folk.length; p.own = (p, dt) => {
      const [x, z, f] = where(p.i), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), on = P.t > READY && l < 0.8, turn = (to, k) => { p.yaw += ((((to - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * Math.min(1, dt * k); };
      if (on) { p.x = x; p.z = z; turn(f, 9); p.board = true; p.speed = 0; p.play(p.i ? 'dabke' : 'lawih'); p.t = (P.t - READY) % LEN; p.mix = Math.min(p.mix, 0.5); } else { p.board = false; const v = Math.min(2.4, l * 3); if (l > 0.06) { p.x += (dx / l) * v * dt; p.z += (dz / l) * v * dt; } turn(l > 0.35 ? Math.atan2(dx, dz) : f, 7); p.speed = v; p.play(l > 0.35 ? 'walk' : 'idle'); }
      const g = geo.foot(p.x, p.z); p.y += (g - p.y) * Math.min(1, dt * 12);
      if (!p.i) { bead.visible = on; if (on) { const [r, h, a] = beads(P.t - READY), q = p.scale, S = Math.sin(p.yaw), C = Math.cos(p.yaw); bead.position.set(p.x + S * a * q - C * r * q, p.y + h * q + 0.03, p.z + C * a * q + S * r * q); bead.rotation.set(0, p.yaw, Math.sin(P.t * 4.2) * 0.9); } }
    }; P.folk.push(p); }
  }
  const home = (p) => { p.own = null; p.board = false; const q = life.place(p.x, p.z, (r) => r.pave > 0); if (q) Object.assign(p, q, { stand: 0, met: 20 }); else p.gone = true; };
  function end() { for (const g of P.deco) { scene.remove(g); g.traverse((m) => m.geometry?.dispose()); } for (const p of P.folk) if (p.own) home(p); for (const c of P.cars) c.party = null; bead.visible = false; fx.quiet(); P = null; hud.action('clap', null); hud.action('pass', null); }
  return {
    start, get on() { return !!P; }, get state() { return P; },
    update(dt) {
      if (!P) return; P.t += dt; t += dt; const live = P.cars.filter((c) => life.cars.includes(c)); if (!live.length || busy()) { P.party.stop = false; return end(); } const c = P.cars[0], d = Math.hypot(c.x - pos.x, c.z - pos.z);
      P.cars.forEach((q, i) => { const g = P.deco[i]; g.visible = life.cars.includes(q); g.position.set(q.x, q.y, q.z); g.rotation.set(-q.tilt, q.yaw, 0, 'YXZ'); });
      if (w.sound?.hush) { P.horn = 2; fx.quiet(); } else if ((P.horn -= dt) < 0) { const q = live[Math.floor(Math.random() * live.length)]; P.horn = P.is === 'dance' ? 3 + Math.random() * 3 : 0.9 + Math.random() * 1.1; fx.party(q); } if (P.folk[0]?.flee || P.folk[0]?.down) bead.visible = false; if (P.is === 'dance' && !w.sound?.hush) fx.dabke(P.cx, c.y + 1, P.cz, P.t - READY);
      if (P.is === 'come' && (d < 15 || P.t > 45)) { P.is = 'halt'; P.party.stop = true; P.t = 0; }
      else if (P.is === 'halt' && P.t > 1.6) { P.is = 'dance'; P.t = 0; dancers(); hud.toast('They stopped in the middle of the street. Of course', 'good'); }
      else if (P.is === 'dance' && P.t > (P.asked ? 0 : 70) && P.t > 6) { P.is = 'go'; P.t = 0; fx.quiet(); bead.visible = false; for (const p of P.folk) { const q = P.cars[p.i % P.cars.length]; p.own = null; p.board = false; p.goto = [q.x + Math.cos(q.yaw) * 1.2, q.z - Math.sin(q.yaw) * 1.2, q.y]; } }
      else if (P.is === 'go' && P.t > 7) P.party.stop = false;
      if (P.is === 'go' && P.t > 90) return end();
      const near = P.is === 'dance' && Math.hypot(P.cx - pos.x, P.cz - pos.z) < 6 && !w.ride && !document.body.classList.contains('talking');
      hud.action('clap', near && !P.clap ? { label: 'Clap with them', press: () => { P.clap = true; fx.clap(); respect(1); voice.line({ id: 'day-groom-mother' }, 'groom-mother'); hud.say({ name: 'The mother of the groom', ar: 'تفضّلوا! اليوم كلكم أهل العريس!', text: 'Welcome! Today you are all family of the groom!', answers: [[{ en: 'A thousand congratulations!', ar: 'ألف مبروك!' }, hud.quiet]] }); } } : null);
      hud.action('pass', near && !P.asked ? { label: 'Ask them to let the cars pass', key: 'KeyG', press: () => { voice.line({ id: 'day-groom-uncle' }, 'groom-uncle'); hud.say({ name: 'The uncle of the groom', ar: 'دقيقة بس! الفرحة ما بتستنّى، والشارع بستنّى.', text: 'Just one minute! Joy cannot wait. The street can.', answers: [[{ en: 'Then one more song', ar: 'خلص، كمان أغنية' }, () => { hud.quiet(); }], [{ en: 'People are late for work', ar: 'الناس متأخرة عالشغل' }, () => { hud.quiet(); if (P) P.asked = true; }]] }); } } : null);
    },
  };
}
