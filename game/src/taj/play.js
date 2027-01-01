// What you can do in the mall of Abdoun: ride the lifts and escalators, sit, order at the cafes, the food court and the terrace, buy at the kiosks,
// see the film, ride the carousel. Shoppers walk round. Money is the wallet, food goes in the hand (src/shops).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hud } from '../ui/hud.js';
import { wallet } from '../game/wallet.js';
import { bones, sit, hipOf } from '../shops/body.js';
import menus from '../../content/menus.json';
import { paintFilm } from '../abdali/film.js';
import { lampy } from '../abdali/make.js';
import { STANDS } from '../abdali/stands.js';
import { LIFTS, TOP, toWorld, toLocal, plate, cinema, inHall, hallAt, inPoly, OPEN } from './plan.js';
import { things } from './things.js';

const FLOOR = ['Ground floor: south door, market, fountain', 'First floor: east and west doors, fashion', 'Second floor: upper door, fashion, gold', 'Third floor: cinema, books, salons', 'Fourth floor: food court, carousel, terrace'], NAMES = ['dana', 'omar-student', 'leen-student', 'hamzeh', 'um-khaled', 'salem', 'rima-baker', 'yazan-coffee-seller'];
export function startTaj(w) {
  const { geo, pos } = w, tj = w.taj, low = w.low, o = things(), people = [], grid = new Map(), chairs = new Set(); let now = null, t = 0, body = null, of = null, hip = 0.93, tickets = 0, load = 0, filled = false, turn = 0, was = false;
  const mall = () => geo.taj, look = (...q) => w.look?.(...q), who = () => { if (w.me !== of) { of = w.me; body = bones(of); if (body) hip = Math.max(0.5, Math.min(1.2, hipOf(body, of))); } return body; };
  const hold = (x, y, z, face, off) => (w.hold = { x, y, z, face, off }), leave = (x, z, y) => { w.hold = null; now = null; if (x !== undefined) pos.set(x, y ?? geo.foot(x, z), z); };
  const sound = (f, len = 0.25, vol = 0.05) => { const S = w.sound, C = S?.context; if (!C || !S.on) return; const a = C.createOscillator(), g = C.createGain(), n = C.currentTime; a.frequency.value = f; g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(1e-4, n + len); a.connect(g).connect(C.destination); a.start(n); a.stop(n + len); };
  const menu = (name, ar, text, list) => { const done = (f) => () => { hud.quiet(); f?.(); }; hud.say({ name, ar, text, answers: [...list.map(([l, f]) => [l, done(f)]), ['Nothing, thank you', done()]] }); };
  const food = (name, ar, text, list) => menu(name, ar, text, list.map(([en, kind, color, price]) => [`${en}, ${price.toFixed(2)} JD`, () => { if (!wallet.pay(price, en)) return; if (kind) { w.shops.carry(kind, color, { en, kind, color }); hud.toast(`Enjoy your ${en.toLowerCase()}. ⁨صحتين⁩`, 'good'); } else hud.toast(`${en}: yours.`, 'good'); }]));
  const key = (a, b) => Math.floor(a / 4) * 9999 + Math.floor(b / 4);
  const fill = () => { filled = true; for (const s of o.seats) { const k = key(s.a, s.b); (grid.get(k) ?? grid.set(k, []).get(k)).push(s); } };
  const seatY = (s) => mall().Y[s.f] + (s.up ?? 0), seatNear = (a, b) => { let best = null, bd = 0.95; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of grid.get(key(a + i * 4, b + j * 4)) ?? []) { const d = Math.hypot(s.a - a, s.b - b); if (d < bd && Math.abs(seatY(s) - pos.y) < 1) { bd = d; best = s; } } return best; };
  function sitOn(s) { who(); const from = [pos.x, pos.z], [x, z] = toWorld(s.a, s.b); now = { kind: 'seat', s, t: 0 }; hold(x, seatY(s) + s.h + 0.1 - hip, z, s.yaw, () => { if (s.film) tj.film.on = false; leave(...(s.film ? [x, z] : from), s.film ? undefined : mall().Y[s.f]); look(w.yaw, 0.12, 3.2); }); look(s.film ? s.yaw + 0.12 : s.yaw + 0.8, s.film ? 0.02 : 0.2, s.film ? 1.1 : 2.6);
    if (!s.film) return; if (tickets > 0) { tickets--; tj.film.on = true; tj.film.t = 0; hud.toast('The lights go down. ⁨فيلم: آخر باص على جرش⁩', 'good'); } else hud.toast('No ticket yet. Buy one at the desk outside the cinema.', 'bad'); }
  function film(dt) { const f = tj.film; f.t += dt; if ((f.wait = (f.wait ?? 0) - dt) > 0) return; f.wait = 1 / 12; const s = f.on ? f.t : -1; if (s > 64) { f.on = false; if (now?.s?.film) hud.toast('The End. That was the last bus to Jerash.', 'good'); } paintFilm(f.g, 768, 320, s); f.map.needsUpdate = true; }
  const cars = LIFTS.map(() => ({ y: null }));
  function lift(i, to) { const l = LIFTS[i], [x, z] = toWorld(l.a, l.b); now = { kind: 'lift', i, y: pos.y, to: mall().Y[to], t: 0 }; sound(880); hold(x, pos.y, z, w.face, null); look(Math.atan2(l.da, l.db), 0.12, 2.2); }
  function ride() { const from = [pos.x, pos.z], y = pos.y; now = { kind: 'horse', i: 0, t: 0 }; const c = o.carousel, [x, z] = toWorld(c.a, c.b); hold(x, y, z, 0, () => { leave(...from, y); look(w.yaw, 0.12, 3.2); }); look(w.yaw, 0.2, 5); sound(740, 0.3, 0.06); }

  /* ---------- shoppers ---------- */
  const loader = new GLTFLoader(), okay = (a, b, f) => plate(a, b, f, 1) && !o.solid.some((s) => s.f === f && Math.hypot(s.a - a, s.b - b) < s.r + 0.5) && !(chairs.size && chairs.has(f * 1e6 + Math.round(a) * 1000 + Math.round(b)));
  const some = (a, b, f, r0, r1) => { for (let k = 0; k < 14; k++) { const s = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0), p = [a + Math.cos(s) * r, b + Math.sin(s) * r]; if (okay(...p, f) && !people.some((q) => q.f === f && Math.hypot(q.a - p[0], q.b - p[1]) < 1.2)) return p; } return null; }, line = (p, q, f) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(d / 0.8); for (let i = 1; i <= n; i++) if (!okay(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, f)) return false; return true; };
  function shoppers(dt, a, b) {
    const m = mall(), f = m.level(pos.y); if (m.me && people.length + load < (low ? 4 : 10) && Math.random() < 0.05) { const name = NAMES[(people.length + load) % NAMES.length]; load++; loader.loadAsync(`${w.base}people/${name}.glb`).then((g) => { load--; const root = g.scene, mix = new T.AnimationMixer(root), c = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = false; lampy(q.material, 0.8, 'p'); } }); tj.hall.add(root); people.push({ root, mix, c, a: 1e9, b: 0, f: 0, yaw: 0, to: null, wait: 0, v: 1 + Math.random() * 0.3 }); }).catch(() => load--); }
    for (const p of people) {
      p.root.visible = m.me; if (!m.me) continue; if (p.f !== f || Math.hypot(p.a - a, p.b - b) > 42) { const q = some(a, b, f, 8, 30); if (q) { [p.a, p.b] = q; p.f = f; p.to = null; p.wait = 0; } else if (p.f !== f) { p.root.visible = false; continue; } }
      let go = 0; if (p.to) { const da = p.to[0] - p.a, db = p.to[1] - p.b, d = Math.hypot(da, db), stop = Math.hypot(a - p.a - (da / d) * 0.6, b - p.b - (db / d) * 0.6) < 0.7 || people.some((q) => q !== p && q.f === p.f && Math.hypot(q.a - p.a - (da / d) * 0.55, q.b - p.b - (db / d) * 0.55) < 0.6); if (d < 0.3 || (stop && (p.held = (p.held ?? 0) + dt) > 1.2)) { p.to = null; p.held = 0; p.wait = d < 0.3 && Math.random() < 0.4 ? 3 + Math.random() * 6 : 0; } else if (!stop) { p.held = 0; go = p.v; p.a += (da / d) * go * dt; p.b += (db / d) * go * dt; p.want = Math.atan2(da, db); } }
      else if ((p.wait -= dt) < 0) { const q = some(p.a, p.b, f, 4, 18); if (q && line([p.a, p.b], q, f)) p.to = q; else p.wait = 0.3; }
      p.yaw += (((((p.want ?? 0) - p.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 6); const n = go ? 'walk' : 'idle'; if (p.is !== n && p.c[n]) { p.c[p.is]?.fadeOut(0.25); p.c[n].reset().fadeIn(p.is ? 0.25 : 0).play(); p.is = n; } p.mix.update(dt); p.root.position.set(p.a, m.floorAt(p.a, p.b, p.f), p.b); p.root.rotation.y = p.yaw;
    }
  }

  /* ---------- the one thing to do here ---------- */
  function near(a, b, f) {
    if (w.flying || document.body.classList.contains('talking') || w.shops?.here || w.shops?.seated) return null;
    if (now) { if (now.kind === 'seat' && now.s.eat) { const k = now.s.eat === 'court' ? 'grill' : 'cafe'; return { label: 'Order', press: () => food('The waiter', 'تفضلوا', 'What can I bring you?', menus[k].items.map((i) => [i.en, i.kind, i.color, i.price])) }; } return null; }
    for (let i = 0; i < LIFTS.length; i++) { const l = LIFTS[i]; if (Math.hypot(l.a - a, l.b - b) < l.r + 1.9) return { label: 'Take the lift', press: () => menu('The lift', 'أي طابق؟', 'Which floor?', FLOOR.map((s, k) => [s, k]).filter(([, k]) => k !== f).map(([s, k]) => [s, () => lift(i, k)])) }; }
    for (const k of o.kiosks) if (k.f === f && Math.hypot(k.a - a, k.b - b) < 2.75) return { label: 'Buy something', press: () => food('Kiosk', 'أهلين، شو بتحب؟', 'Hello! What would you like?', STANDS[k.n]) };
    if (o.carousel && f === TOP && Math.hypot(o.carousel.a - a, o.carousel.b - b) < 4.3) return { label: 'Ride the carousel, 2 JD', press: () => wallet.pay(2, 'Carousel') && ride() };
    if (f === 3) { const [u, v] = inHall(cinema(), a, b); if (v < 0 && v > -2.6 && Math.abs(u) < 4) return { label: tickets ? 'Your ticket is ready: go in and sit' : 'Buy a cinema ticket', press: () => !tickets && menu('Ticket desk', 'مساء الخير', 'Good evening! "The Last Bus to Jerash" is on now.', [['2D ticket, 8 JD', () => { if (wallet.pay(8, 'Cinema ticket')) tickets++; }], ['Ticket and popcorn, 10 JD', () => { if (wallet.pay(10, 'Ticket and popcorn')) { tickets++; w.shops.carry('bowl', '#f0dca0', { en: 'Popcorn', kind: 'bowl', color: '#f0dca0' }); } }]]) }; }
    const s = seatNear(a, b); return s ? { label: 'Sit here', press: () => sitOn(s) } : null;
  }

  w.pose.push((me) => { if (now && w.hold && (now.kind === 'seat' || now.kind === 'horse') && who()) sit(body, me, w.hold.face, { feet: 0.1 }); });
  w.tick.push((dt) => {
    const m = mall(); if (!tj.ready || !m || !tj.seats || w.alt > 200 || (!m.me && !was && !now)) return; dt = Math.min(dt, 0.1); t += dt; if (!filled) fill(); const [a, b] = toLocal(pos.x, pos.z), f = m.level(pos.y);
    if (now) { now.t += dt; if (!w.hold) now = null; }
    if (now?.kind === 'lift') { const d = now.to - now.y, v = Math.min(2.6, 0.4 + Math.abs(d) * 1.2, 0.3 + now.t * 1.6) * Math.sign(d); now.y = Math.abs(d) < Math.abs(v * dt) ? now.to : now.y + v * dt; w.hold.y = cars[now.i].y = now.y; if (now.y === now.to) { const l = LIFTS[now.i], [x, z] = toWorld(l.a + l.da * (l.r + 1.1), l.b + l.db * (l.r + 1.1)); m.step(x, now.to, z); sound(1175, 0.3); leave(x, z, now.to); look(w.yaw, 0.12, 3.2); } }
    if (m.me && !w.hold) { const e = m.on(a, b, pos.y); if (e && Math.abs(e[0] - pos.y) < 0.4) { const s = e[1], d = (e[2] % 2 ? -1 : 1) * (e[5] > 0 ? 1 : -1); pos.x += s.da * d * dt * 0.95; pos.z += s.db * d * dt * 0.95; } } // an escalator carries you: the right side up, the left side down
    LIFTS.forEach((l, i) => { tj.cars[i].position.y = cars[i].y ?? m.Y[i]; }); shoppers(dt, a, b); if (f === 3 && hallAt(a, b, 3, 3)) film(dt);
    if (tj.carousel && f >= 3) { turn += dt * 0.55; tj.carousel.rotation.y = -turn; for (const h of tj.horses) h.q.position.y = 1.05 + Math.sin(turn * 3.2 + h.t * 2) * 0.18;
      if (now?.kind === 'horse') { const h = tj.horses[0], c = o.carousel, s = h.t + turn, [x, z] = toWorld(c.a + Math.cos(s) * 2.2, c.b + Math.sin(s) * 2.2); who(); Object.assign(w.hold, { x, z, y: m.Y[TOP] + h.q.position.y + 0.3 - hip + 0.1, face: -s }); if (now.t > 40) { w.hold.off(); hud.toast('End of the ride. Again?'); } } }
    if (w.sound) { if (m.me) w.sound.place = m.me && f === TOP && inPoly(OPEN, a, b) ? null : 'mall'; else if (was) w.sound.place = null; }
    const n = m.me || now ? near(a, b, f) : null; hud.action('taj', n ? { key: 'KeyE', ...n } : null); hud.action('tajUp', now && w.hold?.off && !document.body.classList.contains('talking') ? { label: now.kind === 'seat' ? 'Get up' : 'Stop', key: 'KeyX', press: () => w.hold?.off?.() } : null); was = m.me;
  });
  w.tajPlay = { sitOn, lift, ride, seatNear, things: o, people, get now() { return now; }, set tickets(v) { tickets = v; } };
}
