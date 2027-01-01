// What you can do at Abdali: ride the lifts and escalators, sit, order at the terraces and the food court, buy at the kiosks,
// see a film, play football, climb, jump, ride the little train. Money is the wallet, food goes in the hand (src/shops).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hud } from '../ui/hud.js';
import { wallet } from '../game/wallet.js';
import { bones, sit, reach, hipOf, dir } from '../shops/body.js';
import menus from '../../content/menus.json';
import { toWorld, toLocal, TURN, plate, halls, hallAt, inHall } from './plan.js';
import { LIFTS } from './mall.js';
import { startArcade } from './arcade-play.js';
import { startLaser } from './laser-play.js';
import { startEvent } from './events.js';
import { inside as lamp, night, lampy } from './make.js';
import { shiny } from './stone.js';
import { startMarket } from './market-play.js';
import { startParking } from './parking.js';
import { startWaiters } from './waiters.js';

const STANDS = [[['Popcorn', 'bowl', '#f0dca0', 1.5], ['Corn in a cup', 'bowl', '#e8b93a', 1.25]], [['Orange juice', 'glass', '#e8951c', 1.5], ['Lemon with mint', 'glass', '#b7c95a', 1.5]], [['A small gift: a key ring', null, '', 2]], [['A plain watch', null, '', 15]], [['Pistachio ice cream', 'mug', '#a9c47f', 1.75], ['Mango ice cream', 'mug', '#f0b03a', 1.75]]];
const FLOOR = ['Ground floor: supermarket, water wall', 'First floor: Boulevard gates, open café', 'Second floor: fashion, books, laundry', 'Third floor: cinema, arcade, football, climbing, food'];
const LOWER = [['Basement one: laser tag, pharmacy, travel', 'B1'], ['Basement two: car park', 'B2']]; // the levels under the ground floor that the lifts go to
export function startAbdali(w) {
  const { geo, pos, scene } = w, ab = w.abdali, low = w.low, V = new T.Vector3(), W3 = new T.Vector3(); let now = null, act = null, t = 0, body = null, of = null, hip = 0.93, tickets = 0, film = null, ball = null, train = null, people = [], load = 0, evt = null;
  const mall = () => (ab.ready ? geo.mall : null), look = (yaw, p, d) => w.look?.(yaw, p, d), who = () => { if (w.me !== of) { of = w.me; body = bones(of); if (body) hip = Math.max(0.5, Math.min(1.2, hipOf(body, of))); } return body; };
  const hold = (x, y, z, face, off) => (w.hold = { x, y, z, face, off }), leave = (x, z, y) => { w.hold = null; now = null; if (x !== undefined) pos.set(x, y ?? geo.foot(x, z), z); };
  const sound = (f, len = 0.12, vol = 0.05, type = 'sine', slide = 1) => { const S = w.sound, C = S?.context; if (!C || !S.on) return; const o = C.createOscillator(), g = C.createGain(), n = C.currentTime; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f * slide, n + len); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(1e-4, n + len); o.connect(g).connect(C.destination); o.start(n); o.stop(n + len); };
  const menu = (title, ar, text, list) => { const done = (f) => () => { hud.quiet(); f?.(); }; hud.say({ name: title, ar, text, answers: [...list.map(([l, f]) => [l, done(f)]), ['Nothing, thank you', done()]] }); };
  const food = (name, ar, text, list) => menu(name, ar, text, list.map(([en, kind, color, price]) => [`${en}, ${price.toFixed(2)} JD`, () => { if (!wallet.pay(price, en)) return; if (kind) { w.shops.carry(kind, color, { en, kind, color }); hud.toast(`Enjoy your ${en.toLowerCase()}. ⁨صحتين⁩`, 'good'); } else hud.toast(`${en}: yours.`, 'good'); }]));

  const market = startMarket({ w, food }), parking = startParking(w), waiters = startWaiters(w);
  const arc = startArcade({ w, hud, wallet, menu, sound, hold, setNow: (v) => (now = v) }); // the arcade: arcade-play.js
  const laser = startLaser({ w, hud, wallet, sound, setNow: (v) => (now = v) }); // laser tag in basement one: laser-play.js
  /* ---------- sitting ---------- */
  const Q = 4, grid = new Map(); let filled = false, inner = null;
  const place = (s) => { const k = Math.floor(s.x / Q) * 9999 + Math.floor(s.z / Q); (grid.get(k) ?? grid.set(k, []).get(k)).push(s); };
  function seats() { if (!filled && ab.ready) { filled = true; for (const s of ab.street.seats) place({ ...s, y: null }); } if (ab.seats && inner !== ab.seats) { inner = ab.seats; const m = mall(); for (const s of inner) { const [x, z] = toWorld(s.a, s.b); place({ x, z, y: m.Y[s.f] + (s.up ?? 0), yaw: s.yaw + TURN, h: s.h, film: s.film, court: !s.film && s.f === 3, a: s.a, b: s.b, f: s.f }); } } }
  const seatNear = () => { let b = null, bd = 0.95; const i = Math.floor(pos.x / Q), j = Math.floor(pos.z / Q); for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) for (const s of grid.get(a * 9999 + c) ?? []) { const d = Math.hypot(s.x - pos.x, s.z - pos.z); if (d < bd && (s.y === null || Math.abs(s.y - pos.y) < 1)) { bd = d; b = s; } } return b; };
  function sitOn(s) { who(); const from = [pos.x, pos.z], y = (s.y ?? geo.foot(s.x, s.z)) + s.h + 0.1 - hip; now = { kind: 'seat', s, t: 0 }; hold(s.x, y, s.z, s.yaw, () => { leave(...(s.film ? [s.x, s.z] : from)); if (s.film && film) film.on = false; look(w.yaw, 0.12, 3.2); });
    look(s.film ? s.yaw + 0.12 : s.yaw + 0.8, s.film ? 0.02 : 0.2, s.film ? 1.1 : 2.6); if (s.film) { if (tickets > 0) { tickets--; startFilm(); } else hud.toast('No ticket yet. Buy one at the desk outside the cinema.', 'bad'); } }

  /* ---------- the film: drawn here, a small story without words ---------- */
  function startFilm() { film ??= ab.film; if (film) { film.on = true; film.t = 0; hud.toast('The lights go down. ⁨فيلم: آخر باص على جرش⁩', 'good'); } }
  function drawFilm(dt) {
    const f = film ?? (film = ab.film); if (!f) return; f.t += dt; if ((f.wait = (f.wait ?? 0) - dt) > 0) return; f.wait = 1 / 12; const g = f.g, W = 768, H = 320, s = f.on ? f.t : -1, wave = (x, k, p, h) => { g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= W; i += 16) g.lineTo(i, h + Math.sin((i + x) * k + p) * 18 + Math.sin((i + x) * k * 2.7) * 8); g.lineTo(W, H); g.fill(); };
    const words = (a, b, c = '#f4e6c8') => { g.fillStyle = c; g.textAlign = 'center'; g.font = '800 54px Tajawal, sans-serif'; g.fillText(a, W / 2, H / 2 - 8); g.font = '700 28px Tajawal, sans-serif'; g.fillText(b, W / 2, H / 2 + 42); };
    if (s < 0 || s > 64) { g.fillStyle = '#0b0b12'; g.fillRect(0, 0, W, H); words('سينما القمر', 'QAMAR CINEMA', '#c9a76a'); if (s > 64) { f.on = false; if (now?.s?.film) hud.toast('The End. That was the last bus to Jerash.', 'good'); } }
    else if (s < 5) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); words('آخر باص على جرش', 'THE LAST BUS TO JERASH'); }
    else if (s > 58) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); words('النهاية', 'THE END'); }
    else { const k = (s - 5) / 53, day = Math.sin(Math.PI * Math.min(1, k * 1.25)), sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, `hsl(${230 - day * 20},55%,${8 + day * 40}%)`); sky.addColorStop(1, `hsl(${28 + day * 10},80%,${22 + day * 48}%)`); g.fillStyle = sky; g.fillRect(0, 0, W, H); const x = s * 70;
      g.fillStyle = `hsl(42,90%,${60 + day * 25}%)`; g.beginPath(); g.arc(W * (0.1 + k * 0.85), 190 - day * 130, 26, 0, 7); g.fill(); if (day < 0.35) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,240,${(0.35 - day) * 2})`; g.fillRect((i * 173) % W, (i * 67) % 150, 2, 2); }
      g.fillStyle = `hsl(20,35%,${10 + day * 26}%)`; wave(x * 0.15, 0.007, 1, 180); g.fillStyle = `hsl(24,40%,${8 + day * 20}%)`; wave(x * 0.4, 0.011, 3, 215);
      for (let i = 0; i < 9; i++) { const c = ((i * 260 - x * 0.7) % 2340 + 2340) % 2340 - 60; g.fillStyle = `hsl(35,30%,${14 + day * 30}%)`; if (k > 0.6) { g.fillRect(c, 130, 14, 110); g.fillRect(c - 5, 124, 24, 9); if (i % 2) g.fillRect(c, 122, 270, 8); } else { g.fillRect(c + 6, 170, 5, 60); for (let q = 0; q < 6; q++) { g.beginPath(); g.ellipse(c + 8 + Math.cos(q) * 18, 168 + Math.sin(q) * 7, 18, 4, q, 0, 7); g.fill(); } } }
      g.fillStyle = '#1b1a1c'; g.fillRect(0, 250, W, 70); g.fillStyle = '#d8c890'; for (let i = 0; i < 9; i++) g.fillRect(((i * 110 - x * 2.4) % 990 + 990) % 990 - 90, 282, 54, 5); const bx = 250 + Math.sin(s * 0.5) * 60, by = 198 + Math.abs(Math.sin(s * 9)) * 2; g.fillStyle = '#c8402c'; g.fillRect(bx, by, 190, 58); g.fillStyle = '#f0e2c4'; g.fillRect(bx, by + 36, 190, 7); g.fillStyle = day < 0.4 ? '#ffe2a0' : '#26333a'; for (let i = 0; i < 6; i++) g.fillRect(bx + 10 + i * 30, by + 9, 22, 20); g.fillStyle = '#0c0c0e'; for (const o of [40, 150]) { g.beginPath(); g.arc(bx + o, by + 60, 14, 0, 7); g.fill(); } if (day < 0.4) { g.fillStyle = 'rgba(255,230,160,.25)'; g.beginPath(); g.moveTo(bx + 190, by + 40); g.lineTo(bx + 380, by + 20); g.lineTo(bx + 380, by + 85); g.fill(); }
      const line = [[7, 'وين رايحين يا عم؟', 'Where to, uncle?'], [15, 'على جرش. آخر باص.', 'To Jerash. The last bus.'], [26, 'نسيت حقيبتي!', 'I forgot my suitcase!'], [36, 'كلنا نسينا شي بعمّان.', 'We all forgot something in Amman.'], [48, 'وصلنا مع الشمس.', 'We got here with the sun.']].filter((l) => s > l[0] && s < l[0] + 6)[0]; if (line) { g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 24px Tajawal, sans-serif'; g.fillText(line[1], W / 2, 276); g.font = '500 19px Tajawal, sans-serif'; g.fillText(line[2], W / 2, 302); } }
    f.map.needsUpdate = true;
  }

  /* ---------- lifts ---------- */
  const cars = LIFTS.map(() => ({ y: null, m: null }));
  function lift(i, to) { const m = mall(), l = LIFTS[i], [x, z] = toWorld(l.a, l.b), y0 = pos.y; cars[i].y = y0; now = { kind: 'lift', i, y: y0, to: m.Y[to], t: 0 }; sound(880, 0.25); hold(x, y0, z, w.face, null); look(-Math.PI / 2 + TURN + Math.PI, 0.12, 2.2); }
  /* ---------- football ---------- */
  const pit = () => ab.ball && (ball ??= { ...ab.ball, a: 0, b: 0, y: 0.12, va: 0, vb: 0, vy: 0, goals: 0, left: 0, ready: false });
  function football(dt, a, b) {
    const o = pit(); if (!o) return; const h = o.h, [u, v] = inHall(h, a, b), up = mall().Y[3]; if (!o.ready) { o.u = (h.u0 + h.u1) / 2; o.v = h.d / 2; o.ready = true; } const on = hallAt(a, b, 3, 0)?.name === 'FOOTBALL';
    if (on) { const du = o.u - u, dv = o.v - v, d = Math.hypot(du, dv), sp = Math.hypot(a - (o.pa ?? a), b - (o.pb ?? b)) / Math.max(dt, 1e-3); if (d < 0.55 && o.y < 0.6) { const k = Math.min(7, 1.5 + sp * 1.3); o.vu = (du / (d || 1)) * k; o.vv = (dv / (d || 1)) * k; o.u = u + (du / (d || 1)) * 0.56; o.v = v + (dv / (d || 1)) * 0.56; } o.near = d < 1.3; } else o.near = false; o.pa = a; o.pb = b;
    o.vu ??= 0; o.vv ??= 0; o.vy -= 9.8 * dt; o.u += o.vu * dt; o.v += o.vv * dt; o.y += o.vy * dt; if (o.y < 0.12) { o.y = 0.12; if (o.vy < -1.5) sound(140, 0.06, 0.05); o.vy = o.vy < -0.8 ? -o.vy * 0.55 : 0; } const f = Math.exp(-dt * (o.y < 0.13 ? 0.75 : 0.1)); o.vu *= f; o.vv *= f;
    const mid = h.d / 2, inn = Math.abs(o.v - mid) < 1.9 && o.y < 2; o.k = mid + Math.sin(t * 1.35) * 1.3; const line = h.u1 - 1.3; if (o.u > line - 0.35 && o.u < line && Math.abs(o.v - o.k) < 0.55 && o.y < 1.5 && o.vu > 0) { o.vu *= -0.6; sound(200, 0.08, 0.07); }
    for (const [s, e] of [[1, h.u1 - 1.2], [-1, h.u0 + 1.2]]) if ((o.u - e) * s > 0) { if (inn) { if (s > 0 && on && o.left > 0) { o.goals++; hud.toast(`GOAL! ${o.goals}`, 'good'); sound(660, 0.3, 0.08, 'triangle', 1.5); } o.u = (h.u0 + h.u1) / 2; o.v = mid; o.y = 1.5; o.vu = o.vv = o.vy = 0; } else { o.u = e; o.vu *= -0.7; } }
    for (const [s, e] of [[1, h.d - 0.8], [-1, 0.9]]) if ((o.v - e) * s > 0) { o.v = e; o.vv *= -0.7; }
    const p = h.at(o.u, o.v), q = h.at(line, o.k); o.mesh.position.set(p[0], up + o.y, p[1]); o.mesh.rotation.x += o.vv * dt * 7; o.mesh.rotation.z -= o.vu * dt * 7; o.keeper.position.set(q[0], up, q[1]);
    if (o.left > 0 && (o.left -= dt) <= 0) { hud.banner('Full time', [`${o.goals} goal${o.goals === 1 ? '' : 's'} in one minute`]); if (o.goals >= 6) wallet.earn(5, 'Best scorer today'); }
  }
  /* ---------- climbing and jumping ---------- */
  function climb(h, u) { const p = h.at(u, h.d - 0.62), [x, z] = toWorld(...p); now = { kind: 'climb', h, u, y: 0, x, z, arm: 1, t: 0 }; hold(x, mall().Y[3], z, h.in, () => { leave(...toWorld(...h.at(u, h.d - 1.6))); }); look(h.in + 0.5, 0.25, 3.4); hud.toast('Press quickly to climb. Wait too long and you slip.'); }
  function jump(h, u, v) { const [x, z] = toWorld(...h.at(u, v)); now = { kind: 'jump', x, z, y: 0.35, vy: 3.5, best: 0, t: 0 }; hold(x, mall().Y[3] + 0.35, z, w.face, () => { const b = now?.best ?? 0; leave(...toWorld(...h.at(u, v - 1.9))); if (b > 1.6) hud.toast(`Highest jump: ${b.toFixed(1)} metres`, 'good'); }); hud.toast('Press just as you land to jump higher.'); }

  /* ---------- the little train on the ground floor ---------- */
  const wagon = (s) => { const r = ab.train, a = (s / r.L) * Math.PI * 2, x = r.a + Math.cos(a) * r.ra, z = r.b + Math.sin(a) * r.rb; return [x, z, Math.atan2(-Math.sin(a) * r.ra, Math.cos(a) * r.rb)]; };
  function trains(dt) { const r = ab.train; if (!r) return; train ??= { s: 0, v: 0, ride: 0 }; train.v += ((Math.sin(t * 0.12) > -0.6 || train.ride > 0 ? 1.5 : 0) - train.v) * Math.min(1, dt); train.s += train.v * dt; r.cars.forEach((m, i) => { const [a, b, y] = wagon(train.s - i * 2.05); m.position.set(a, mall().Y[0] + 0.05, b); m.rotation.y = y; });
    if (now?.kind === 'train') { const [a, b, y] = wagon(train.s - 2.05), [x, z] = toWorld(a, b); who(); Object.assign(w.hold ?? {}, { x, z, y: mall().Y[0] + 0.62 - hip + 0.1, face: y + TURN }); if ((train.ride -= dt) <= 0) { w.hold?.off(); hud.toast('End of the ride. Again?'); } } }

  /* ---------- shoppers ---------- */
  const NAMES = ['leen-student', 'omar-student', 'dana', 'hamzeh', 'um-khaled', 'salem', 'yazan-coffee-seller', 'rima-baker'], loader = new GLTFLoader(), ways = new Map();
  const chairs = new Map(), chair = (a, b, f) => { let l = chairs.get(f); if (!l) chairs.set(f, (l = (ab.seats ?? []).filter((s) => s.f === f))); return l.some((s) => Math.abs(s.a - a) < 0.6 && Math.abs(s.b - b) < 0.6); };
  const okay = (a, b, f) => plate(a, b, f, 1) && !mall().beside(a, b, f) && !mall().solid.some((s) => s.f === f && Math.hypot(s.a - a, s.b - b) < s.r + 0.5) && !chair(a, b, f), line = (p, q, f) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(d / 0.8); for (let i = 1; i <= n; i++) if (!okay(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, f)) return false; return true; };
  // nobody is put, or sent, to where another shopper stands or is going, or where the player is
  const taken = (a, b, f) => { const at = toLocal(pos.x, pos.z); return Math.hypot(at[0] - a, at[1] - b) < 1 || people.some((q) => q.f === f && (Math.hypot(q.a - a, q.b - b) < 1 || (q.to && Math.hypot(q.to[0] - a, q.to[1] - b) < 1))); };
  // two who still touch each other step apart
  const apart = (p, dt) => { for (const q of people) { if (q === p || q.f !== p.f) continue; let x = p.a - q.a, y = p.b - q.b, d = Math.hypot(x, y); if (d >= 0.62) continue; if (d < 0.01) { x = Math.cos(people.indexOf(p) * 2.4); y = Math.sin(people.indexOf(p) * 2.4); d = 1; } const s = Math.min(0.9 * dt, 0.62 - (d === 1 ? 0 : d)), a = p.a + (x / d) * s, b = p.b + (y / d) * s; if (okay(a, b, p.f)) { p.a = a; p.b = b; } } };
  const some = (a, b, f, r0, r1) => { for (let k = 0; k < 14; k++) { const s = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0), p = [a + Math.cos(s) * r, b + Math.sin(s) * r]; if (okay(...p, f) && !taken(...p, f)) return p; } return null; };
  let mirrored = 0;
  function shoppers(dt, a, b) {
    if (!low && w.me && (mirrored += dt) > 1) { mirrored = 0; shiny(w.me); } // the player shows in the polished floor too
    const m = mall(), f = m.level(pos.y), max = low ? 4 : 8, hall = ab.hall; if (m.me && people.length + load < max && Math.random() < 0.05) { const who = NAMES[(people.length + load) % NAMES.length]; load++; loader.loadAsync(`${w.base}people/${who}.glb`).then((g) => { load--; const root = g.scene, mix = new T.AnimationMixer(root), c = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = false; lampy(q.material, 0.8, 'p'); } }); shiny(root); /* the lamps of the hall light them too */ hall.add(root); people.push({ root, mix, c, a: 1e9, b: 0, f: 0, yaw: 0, to: null, wait: 0, v: 1 + Math.random() * 0.3 }); }).catch(() => load--); }
    const inside = f === 3 && hallAt(a, b, 3, 0)?.name === 'ARCADE'; // on a phone the arcade has its own visitors, so the others rest
    for (const p of people) { p.root.visible = m.me && f !== 'B2' && !(low && inside) && !(f === 'B1' && laser.busy(a, b)); if (!p.root.visible) continue; if (p.f !== f || Math.hypot(p.a - a, p.b - b) > 45) { const q = some(a, b, f, 9, 34); if (q) { [p.a, p.b] = q; p.f = f; p.to = null; p.wait = 0; } }
      let go = 0; if (p.to) { const da = p.to[0] - p.a, db = p.to[1] - p.b, d = Math.hypot(da, db), me = Math.hypot(a - p.a - (da / d) * 0.6, b - p.b - (db / d) * 0.6) < 0.7 || people.some((q) => q !== p && q.root.visible && q.f === p.f && Math.hypot(q.a - p.a - (da / d) * 0.55, q.b - p.b - (db / d) * 0.55) < 0.6); if (me && (p.held = (p.held ?? 0) + dt) > 1.2) { p.held = 0; p.to = null; p.wait = 0; } if (!me) p.held = 0; if (!p.to) ; else if (d < 0.3) { p.to = null; p.wait = Math.random() < 0.4 ? 3 + Math.random() * 6 : 0; } else if (!me) { go = p.v; p.a += (da / d) * go * dt; p.b += (db / d) * go * dt; p.want = Math.atan2(da, db); } } else if ((p.wait -= dt) < 0) { const q = some(p.a, p.b, f, 4, 18); if (q && line([p.a, p.b], q, f)) p.to = q; else p.wait = 0.3; }
      apart(p, dt);
      p.yaw += (((((p.want ?? 0) - p.yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 6); const n = go ? 'walk' : 'idle'; if (p.is !== n && p.c[n]) { p.c[p.is]?.fadeOut(0.25); p.c[n].reset().fadeIn(p.is ? 0.25 : 0).play(); p.is = n; } p.mix.update(dt); p.root.position.set(p.a, m.floorAt(p.a, p.b, p.f), p.b); p.root.rotation.y = p.yaw; }
  }

  /* ---------- the one thing to do here ---------- */
  function near(a, b, f) {
    if (w.flying || document.body.classList.contains('talking') || w.shops?.here || w.shops?.seated) return null; const m = mall();
    if (now?.kind === 'arcade') return arc.button(); if (now?.kind === 'laser') return null; // its own button: laser-play.js
    if (now) { if (now.kind === 'climb') return { label: 'Climb', press: () => { if (!now) return; now.y = Math.min(5, now.y + 0.42); now.arm *= -1; now.t = 0; sound(300 + now.y * 60, 0.05, 0.03); } }; if (now.kind === 'jump') return { label: 'Jump!', press: () => { if (now && now.y < 0.75 && now.vy < 0) now.boost = true; } };
      if (now.kind === 'seat' && !now.s.film) { if (now.s.of || now.s.court || now.s.f === 1 && now.s.h > 0.46) { const kind = w.shops.rooms.byId.get(now.s.of)?.kind ?? (now.s.court ? 'grill' : 'cafe'), k = menus[kind]?.items?.length ? kind : 'cafe'; return { label: 'Order', press: () => food('The waiter', 'تفضلوا', 'What can I bring you?', menus[k].items.map((i) => [i.en, i.kind, i.color, i.price])) }; } } return null; }
    if (m.me) {
      if (f === 'B1') { const q = laser.near(a, b); if (q) return q; }
      if (f === 0) { const e = evt?.near(a, b); if (e) return e; }
      if (f === 'B2') { const c = ab.carpark?.near(a, b, { hud, wallet }); if (c) return c; }
      const [x, y] = [a, b]; for (let i = 0; i < 2; i++) { const l = LIFTS[i]; if (Math.hypot(l.a - x, l.b - y) < l.r + 1.9) return { label: 'Take the lift', press: () => menu('The lift', 'أي طابق؟', 'Which floor?', [...FLOOR.map((s, k) => [s, k]), ...LOWER].filter(([, k]) => k !== f).map(([s, k]) => [s, () => lift(i, k)])) }; }
      for (const k of m.kiosks ?? []) if (k.f === f && Math.hypot(k.a - a, k.b - b) < 2.75) return { label: 'Buy something', press: () => food('Kiosk', 'أهلين، شو بتحب؟', 'Hello! What would you like?', STANDS[k.n]) };
      if (f === 0 && ab.train && Math.abs(Math.hypot((a - ab.train.a) / ab.train.ra, (b - ab.train.b) / ab.train.rb) - 1) < 0.45) return { label: 'Ride the little train, 2 JD', press: () => { if (!wallet.pay(2, 'Train ride')) return; const from = [pos.x, pos.z]; train.ride = 45; now = { kind: 'train', t: 0 }; hold(pos.x, pos.y, pos.z, w.face, () => { train.ride = 0; leave(...from); }); sound(740, 0.3, 0.06, 'triangle'); } };
      if (f === 3) { const h = hallAt(a, b, 3, 0), door = halls().find((q) => { const [u, v] = inHall(q, a, b); return v < 0 && v > -2.6 && Math.abs(u) < 4; });
        if (h?.name === 'FOOTBALL') { const o = pit(); if (o?.near) return { label: 'Shoot', press: () => { const F = w.face - TURN, da = Math.sin(F), db = Math.cos(F); o.vu = (da * h.e.ta + db * h.e.tb) * 13; o.vv = -(da * h.e.na + db * h.e.nb) * 13; o.vy = 2.6; sound(120, 0.1, 0.12, 'triangle', 0.5); } }; if (o && !(o.left > 0)) return { label: 'One minute, one goalkeeper, 2 JD', press: () => { if (wallet.pay(2, 'Football')) { o.left = 60; o.goals = 0; hud.toast('Go! Six goals win 5 JD.', 'good'); } } }; }
        if (h?.name === 'ARCADE') return arc.near(a, b);
        if (h?.name === 'CLIMB') { const [u, v] = inHall(h, a, b); if (v > h.d - 2.6) return { label: 'Climb the wall, 3 JD', press: () => wallet.pay(3, 'Climbing') && climb(h, Math.max(h.u0 + 1, Math.min(h.u1 - 1, u))) }; for (const [pu, pv] of h.pads) if (Math.hypot(pu - u, pv - v) < 2) return { label: 'Jump on the trampoline', press: () => jump(h, pu, pv) }; }
        if (door?.name === 'CINEMA') return { label: tickets ? 'Your ticket is ready: go in and sit' : 'Buy a cinema ticket', press: () => !tickets && menu('Ticket desk', 'مساء الخير', 'Good evening! "The Last Bus to Jerash" is on now.', [['2D ticket, 8 JD', () => { if (wallet.pay(8, 'Cinema ticket')) tickets++; }], ['3D ticket, 9 JD', () => { if (wallet.pay(9, 'Cinema ticket')) tickets++; }], ['Ticket and popcorn, 10 JD', () => { if (wallet.pay(10, 'Ticket and popcorn')) { tickets++; w.shops.carry('bowl', '#f0dca0', { en: 'Popcorn', kind: 'bowl', color: '#f0dca0' }); } }]]) }; }
    } else { const q = market.button(); if (q) return q; } // the stalls of the winter market: market-play.js
    const s = seatNear(); return s ? { label: 'Sit here', press: () => sitOn(s) } : null;
  }

  w.pose.push((me) => { if (!now || !w.hold || !who()) return; const f = w.hold.face; if (now.kind === 'seat' || now.kind === 'train') sit(body, me, f, { feet: 0.1 }); if (now.kind === 'climb') for (const [s, k] of [['L', 1], ['R', -1]]) { V.copy(me.position); V.y += 1.75 + (now.arm === k ? 0.25 : -0.12); V.add(dir(f, 0.38, 0, k * 0.25, W3)); reach(body, s, V, f); } });
  w.tick.push((dt) => {
    if (!ab.ready || w.alt > 200) { if (act) hud.action('abdali', (act = null)); return; } dt = Math.min(dt, 0.1); t += dt; seats(); const m = mall(), [a, b] = toLocal(pos.x, pos.z), f = m.level(pos.y), close = Math.hypot(pos.x + 1786, pos.z + 1517) < 160;
    if (now) { now.t += dt; if (!w.hold && now.kind !== 'done' && now.kind !== 'laser') now = null; }
    if (now?.kind === 'lift') { const d = now.to - now.y, v = Math.min(2.4, 0.4 + Math.abs(d) * 1.2, 0.3 + now.t * 1.6) * Math.sign(d); now.y = Math.abs(d) < Math.abs(v * dt) ? now.to : now.y + v * dt; w.hold.y = cars[now.i].y = now.y; if (now.y === now.to) { const l = LIFTS[now.i], [x, z] = toWorld(l.a - l.r - 1.1, l.b); geo.mall.step(x, now.to, z); sound(1175, 0.3); leave(x, z, now.to); look(w.yaw, 0.12, 3.2); } }
    else if (now?.kind === 'climb') { if (now.t > 0.55) now.y -= dt * 0.7; if (now.y < 0) now.y = 0; w.hold.y += (m.Y[3] + now.y - w.hold.y) * Math.min(1, dt * 9); if (now.y > 4.25) { sound(1568, 0.5, 0.1); hud.toast('You rang the bell at the top!', 'good'); w.hold.off(); } }
    else if (now?.kind === 'jump') { now.vy -= 9.8 * dt; now.y += now.vy * dt; if (now.y < 0.35) { now.y = 0.35; now.vy = now.boost ? Math.min(7.8, -now.vy + 1.3) : Math.max(2.8, -now.vy * 0.86); now.boost = false; sound(180, 0.18, 0.06, 'sine', 2); } now.best = Math.max(now.best, now.y - 0.35); w.hold.y = m.Y[3] + now.y; }
    arc.tick(dt, m.me && f === 3 && hallAt(a, b, 3, 9)?.name === 'ARCADE');
    laser.tick(dt, m.me && f === 'B1', a, b); market.update(dt);
    if (!evt && ab.event) evt = startEvent({ w, ev: ab.event.ev, hud, wallet, menu, sound, hold, setNow: (v) => (now = v) }); evt?.tick(dt, m.me && f === 0);
    // an escalator carries you
    if (m.me && !w.hold) { const e = m.on(a, b, pos.y); if (e && Math.abs(e[0] - pos.y) < 0.4) { const up = e[5] > 0 ? 1 : -1, d = (e[2] % 2 ? -1 : 1) * up, s = e[1]; const [x, z] = toWorld(a + s.da * d * dt * 0.95, b + s.db * d * dt * 0.95); pos.x = x; pos.z = z; } }
    if (close && ab.seats) { if (ab.cars && !ab.cars.done) { ab.cars.done = 1; } LIFTS.forEach((l, i) => { const q = ab.cars?.[i]; if (q) q.position.y = cars[i].y ?? m.Y[i]; }); shoppers(dt, a, b); trains(dt); if (f === 3 && m.me) { football(dt, a, b); drawFilm(dt); } }
    const place = m.me ? 'mall' : null; if (w.sound && (w.sound.place === 'mall' || place)) w.sound.place = place;
    const n = near(a, b, f); act = n; hud.action('abdali', n ? { key: 'KeyE', ...n } : null); hud.action('abdaliUp', now && (w.hold?.off || now.kind === 'laser') && !document.body.classList.contains('talking') ? { label: now.kind === 'laser' ? 'Leave the round' : now.kind === 'seat' ? 'Get up' : now.kind === 'arcade' ? 'Exit' : 'Stop', key: 'KeyX', press: () => (now?.kind === 'arcade' ? arc.end(false) : now?.kind === 'laser' ? laser.end(false) : w.hold?.off?.()) } : null);
  });
  w.abdaliPlay = { market, parking, waiters, arcade: arc, get event() { return evt; }, laser, get now() { return now; }, get ball() { return ball; }, get tickets() { return tickets; }, set tickets(v) { tickets = v; }, sitOn, lift, seatNear, people: () => people };
}
