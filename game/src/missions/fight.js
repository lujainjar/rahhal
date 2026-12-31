// Fighting on foot: fists, slipper, and whatever you hold from the bag (src/fight/arms.js).
// Works all the time, also outside missions: whoever hits people in the street gets the police.
// Children can never be aimed at or hurt, by nobody and by nothing.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import { bag } from '../game/bag.js';
import { wallet } from '../game/wallet.js';
import { blow, BLOWS } from '../moves/blow.js';
import { ARMS, grip, model, owned } from '../fight/arms.js';
import { makeNoise } from '../fight/noise.js';

const turn = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI, KID = /-kid$/;
export function makeFight(w, people) {
  const { pos, geo, life, city } = w, touch = matchMedia('(pointer:coarse)').matches || w.low, noise = makeNoise(w), hand = grip(w.scene);
  let hp = 100, vest = 0, rest = 0, row = 0, last = 0, cool = 0, slip = 0, on = false, showing = false, foe = null, foeT = 0, mark = null, aim = 0, aimT = 0, kick = 0, loading = 0, look = 0, empty = 0;
  let soon = 0;
  const flying = [], notes = [], heard = [], full = { pistol: 0, hunting: 0 }, tell = { down: null, dead: null }, say = (...a) => { for (const f of [...heard]) f(...a); };
  try { Object.assign(full, JSON.parse(localStorage.ammanGuns)); } catch {}
  const free = () => !w.ride && !w.hold && !w.flying && !w.buses?.riding && !document.body.classList.contains('talking') && !window.indoors;
  const foes = () => people.list.filter((p) => p.foe && !p.down), arm = () => (bag.hand && owned(bag.hand) ? bag.hand : 'hands'), cops = () => (w.drive?.law.men ?? []).filter((m) => !m.down);
  const all = () => [...people.list.filter((q) => q.foe || q.prey), ...cops(), ...life.people].filter((p) => !p.down && !KID.test(p.w ?? p.model ?? ''));
  // nothing but air between two places
  const sight = (ax, ay, az, bx, by, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.8); for (let i = 1; i < n; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, y = ay + (by - ay) * k, b = geo.inside(x, z); if (b && (b.top === undefined || b.top > y) && !w.rooms?.at(x, z) || geo.foot(x, z) > y) return false; } return true; };
  // who is in front of you
  function target(reach, wide) {
    // the one you are after comes before people who only stand there
    let best = null, bd = 1e9; for (const p of all()) { const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz), k = d + (p.foe || (p.prey && !p.street) ? 0 : 100);
      if (d < reach && k < bd && Math.abs(p.y - pos.y) < 1.6 && Math.abs(turn(w.face, Math.atan2(dx, dz))) < (p.foe ? wide : Math.min(1, wide))) { bd = k; best = p; } } return best;
  }
  // the one a gun would hit: near the middle of the picture, enemies first
  function lock(far) {
    let best = null, bs = 1; for (const p of all()) { const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz); if (d > far || d < 0.4) continue; const a = Math.abs(turn(w.yaw, Math.atan2(dx, dz))); if (a > 0.5 && d > 2.5 || a > 1.4) continue; const s = a * 1.3 + (d / far) * 0.5 - (p.foe || p.act ? 0.45 : 0); if (s < bs && sight(pos.x, pos.y + 1.5, pos.z, p.x, p.y + 1.3, p.z)) { bs = s; best = p; } } return best;
  }
  /* ---------- the law ---------- */
  const seen = (p, loud) => { const r = loud ? 70 : 35; return life.people.some((q) => q !== p && !q.down && !q.dead && Math.hypot(q.x - pos.x, q.z - pos.z) < r) || cops().some((m) => Math.hypot(m.x - pos.x, m.z - pos.z) < 60); };
  const crime = (what, k = 1) => { if (!w.jail?.inside) w.drive?.law.crime(what, k); };
  /* ---------- hurting somebody ---------- */
  function harm(p, n, from, how = 'hit', power = 1, side = 0) {
    if (KID.test(p.w ?? p.model ?? '') || p.down) return; const push = Math.atan2(p.x - from.x, p.z - from.z); how === 'shot' ? null : how === 'car' ? thud(p.x, p.y + 1.3, p.z) : noise.punch(p, 0.7 + power * 0.3);
    if (p.act && p.car) { w.drive.law.hurt(p, n, push, power, side); crime(p.down ? 'copKill' : 'cop'); say('hit', p, how); if (p.down) { drop(p, 8); say('dead', p, how); } return; }
    if (p.w) { street(p, n, push, how, power, side); return; }
    p.hp = Math.max(p.floor ?? -1e9, p.hp - n); p.push = push; p.daze = Math.max(p.daze ?? 0, 0.3 + 0.12 * power); p.swing?.stop(); p.swing = null; p.beat = Math.max(p.beat ?? 0, 0.55); p.m?.hit(push, 0.8 * power, side); p.v0 = how === 'car' ? Math.min(7, n / 7) : 1.7 + power; p.v1 = how === 'car' ? 2.6 : 0.3 + power * 0.3; if (p.hp > 0 && p.m && !p.held && (how === 'car' || power > 1.25 && Math.random() < 0.3)) p.ko = true; p.angry = true; foe = p; foeT = 6; if (p.prey && p.brave) { p.prey = false; p.foe = true; } say('hit', p, how);
    if (p.street) { if (p.voice) voice.react(p.voice, 'hit', p); crime(p.hp <= 0 ? 'kill' : 'blow'); }
    if (p.hp <= 0) { p.down = true; p.dead = performance.now(); p.v = 3; p.play('idle'); for (const k in p.acts) p.acts[k].timeScale = 0.25; setTimeout(() => noise.fall(p), 420); if (p.street) drop(p, p.cash ?? 5); tell.down?.(p); say('dead', p, how); }
  }
  // one of the crowd. Some run away, some hit back
  function street(p, n, push, how, power, side) {
    const first = p.hp === undefined; p.hp ??= p.w === 'um-khaled' ? 45 : 60; p.hp -= n; voice.react(p.w, 'hit', p); life.scare(pos.x, pos.z, how === 'shot' ? 50 : 18, 8); say('hit', p, how); foe = { get x() { return p.x; }, get z() { return p.z; }, title: 'Passer-by', get hp() { return Math.max(0, p.hp); }, max: 60, get down() { return !!p.dead; }, of: p }; foeT = 4;
    const dead = p.hp <= 0, saw = !dead || seen(p, how === 'shot'); if (saw) crime(dead ? 'kill' : first ? 'person' : 'blow'); else hud.toast('Nobody saw it', '');
    // a full body takes the place of the one in the crowd, so that it can stagger, fall and hit back
    if (people.ready(p.w) && people.list.filter((q) => q.street).length < 7) { const angry = !dead && first && how !== 'shot' && p.w !== 'um-khaled' && Math.random() < 0.45 && people.list.filter((q) => q.street && q.foe).length < 4; full_(p, angry, { push, power, side, dead, how }); if (dead) say('dead', p, how); return; }
    people.load(p.w).catch(() => {});
    if (dead) { fell(p, push, 1.6); say('dead', p, how); return; }
    p.stand = p.wait = 0; p.flinch = 0.3; p.speed = 0; p.x += Math.sin(push) * 0.15; p.z += Math.cos(push) * 0.15; p.flee = { x: pos.x, z: pos.z, t: 14, v: 4.4 };
    if (first && how !== 'shot' && p.w !== 'um-khaled' && Math.random() < 0.45 && people.list.filter((q) => q.street).length < 4) back(p);
  }
  function fell(p, push, v) { p.dead = performance.now(); life.knock(p, Math.sin(push) * v, Math.cos(push) * v, true); p.down.stay = 1e9; p.down.vy = 0.6; drop(p, 1 + Math.floor(Math.random() * 9)); }
  // a car ran somebody over
  const run = (p, v) => { if (!KID.test(p.w ?? '') && v > 12 && !p.dead) { fell(p, Math.atan2(p.x - pos.x, p.z - pos.z), 5); crime('kill'); say('dead', p, 'car'); } };
  // a full person takes the place of the one in the crowd. foe: hits back; the others run away
  async function full_(p, foe_, b = null) {
    if (p.taken) return; p.taken = true; const hp = Math.max(0, p.hp);
    try {
      const q = await people.add(p.w, p.x, p.z, p.yaw, { title: foe_ ? 'Angry passer-by' : 'Passer-by', hp: Math.max(1, hp), max: 60, street: true, voice: p.w, foe: foe_, prey: !foe_, angry: foe_, hit: 6, cash: 3 + Math.floor(Math.random() * 9), run: foe_ ? 0 : 14, speed: foe_ ? 4.4 : 4.2 });
      if (p.gone || (p.dead && !b)) { q.remove(); return; } q.x = p.x; q.z = p.z; q.yaw = q.want = p.yaw; q.root.scale.setScalar(p.scale ?? 1); p.gone = true; p.x += 1e4; q.m?.load.catch(() => {}); if (foe?.of === p) foe = q;
      if (b) { q.push = b.push; q.v0 = b.how === 'shot' ? 1.9 : 1.7 + b.power; q.v1 = 0.3 + b.power * 0.3; if (b.dead) { q.hp = 0; q.down = true; q.dead = performance.now(); drop(q, 1 + Math.floor(Math.random() * 9)); setTimeout(() => noise.fall(q), 420); } else { q.daze = 0.35 + 0.12 * b.power; q.m?.hit(b.push, 0.8 * b.power, b.side); if (b.power > 1.25 && Math.random() < 0.3) q.ko = true; } }
    } catch (e) { p.taken = false; console.warn(e); }
  }
  const back = (p) => full_(p, true);
  // the money they had on them
  function drop(p, n) { const m = new T.Mesh(new T.BoxGeometry(0.15, 0.012, 0.07), new T.MeshStandardMaterial({ color: '#4f8a5b', roughness: 0.8, emissive: '#1f5b33', emissiveIntensity: 0.5 })), a = Math.random() * 6.28, [x, z] = city.push(p.x + Math.sin(a) * 0.7, p.z + Math.cos(a) * 0.7, 0.3); m.position.set(x, geo.foot(x, z) + 0.05, z); m.rotation.y = a; w.scene.add(m); notes.push({ m, x, z, t: 0, get: () => wallet.earn(n, 'Found on the ground') }); }
  const thud = (x, y, z) => w.drive?.snd.thud(x, y, z);

  /* ---------- your turn ---------- */
  const HEAD = new T.Vector3(), M = () => w.move, face = (p) => w.shift(0, 0, Math.atan2(p.x - pos.x, p.z - pos.z));
  // where to hit them: the head, or the stomach with a foot
  const spot = (p, v, low) => { const b = p.m?.b ?? p.mv?.b; if (b && !p.gone) { (low ? b.Spine1 : b.Head).getWorldPosition(v); if (!low) v.y += 0.04; return v; } return v.set(p.x, p.y + (low ? 1.05 : 1.58) * (p.scale ?? 1), p.z); };
  let swing = null, again = 0, watch = 0, guard = null, shake = 0, gone_ = false;
  // the blow turns you to the one you hit and carries you the last step, so it lands where it should
  function hitWith(name, q, id, n, far) {
    const m = M(); if (!m?.clips) { m?.load; return null; }
    const s = blow(m, name, { free: id === 'hands', legs: w.speedOf() > 2.4 ? 0.35 : 1, travel: (l, a) => { const f = w.face, si = Math.sin(f), co = Math.cos(f); w.shift(si * a * 0.8 + co * l * 0.5, co * a * 0.8 - si * l * 0.5); },
      aim: (v, B) => (s?.q && !s.q.down ? spot(s.q, v, B.low) : null),
      hit: () => { const p = s.q && !s.q.down && !s.q.gone && Math.hypot(s.q.x - pos.x, s.q.z - pos.z) < far && Math.abs(s.q.y - pos.y) < 1.6 ? s.q : target(far, 1.2); if (!p) return false; const B = s.B; harm(p, n, pos, id, B.power, B.side * (name === 'over' ? 1 : 1)); m.stopped = 0.045 + B.power * 0.025; const o = p.m ?? p.mv; if (o) o.stopped = m.stopped; shake = 0.05 + B.power * 0.035; return true; } });
    if (s) { s.q = q; w.pace = 0.25; } return s;
  }
  function strike() {
    if (!free() || M()?.falling) return; if (cool > 0) { if (cool < 0.34) again = 0.4; return; } again = 0; const id = arm(), a = ARMS[id]; if (id === 'slipper') return toss(); if (a.toss) return hurl(id); if (a.gun) return shoot(id);
    const now = performance.now(), bare = id === 'hands'; row = now - last < 1300 ? (row + 1) % 3 : 0; last = now; watch = 3;
    const p = target(a.far + 0.7, 3.2), name = bare ? (row === 2 ? ['hook', 'kick', 'upper'][(turns = (turns + 1) % 3)] : ['jab', 'cross'][row]) : a.move === 'chop' ? 'over' : 'cross', n = bare ? a.hit[row] : a.hit; if (p?.w) people.load(p.w).catch(() => {});
    swing?.stop(0.1); swing = hitWith(name, p, id, n, a.far); cool = swing ? Math.max(swing.wait, bare ? 0 : a.rest) : a.rest; noise.swing();
    if (!swing) { if (p) face(p); pending.push([0.2, () => { const q = target(a.far, 1.2); if (q) harm(q, n, pos, id); }]); } // the moves are still on their way over the network
  }
  let turns = 0;
  const pending = [];
  function throwIt(o, n, keep) {
    const p = target(15, 1.6), m = M(), s = m?.clips ? blow(m, 'over', { speed: 1.15, legs: w.speedOf() > 1 ? 0.2 : 1 }) : null; swing?.stop(0.1); swing = s; if (s) { s.q = p; s.far = true; } else if (p) face(p); gone_ = false; watch = 2;
    pending.push([s ? s.left : 0.3, async () => { gone_ = true; const m = await o(), a = p ? Math.atan2(p.x - pos.x, p.z - pos.z) : w.face, d = p ? Math.hypot(p.x - pos.x, p.z - pos.z) : 9, t = Math.max(0.15, d / 15); m.position.set(pos.x + Math.sin(a) * 0.5, pos.y + 1.6, pos.z + Math.cos(a) * 0.5); w.scene.add(m); flying.push({ o: m, n, keep, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, vy: 4.9 * t - 0.2 / t, t: 0 }); }]);
  }
  function toss() { if (slip > 0 || !free()) return; slip = bag.hand === 'slipper' ? 1.6 : 4; cool = 0.5; throwIt(() => people.thing('slipper').catch(() => model('slipper')), 28); }
  function hurl(id) { if (!bag.take(id)) return; cool = ARMS[id].rest; throwIt(() => Promise.resolve(model(id)), ARMS[id].hit, id); if (!bag.count(id)) bag.hand = null; }
  /* ---------- guns ---------- */
  const V = new T.Vector3(), lines = [], keep = () => { try { localStorage.ammanGuns = JSON.stringify(full); } catch {} };
  function reload() { const id = arm(), a = ARMS[id]; if (!a.gun || loading > 0 || full[id] >= a.clip) return; if (!bag.count(a.uses)) { if (empty <= 0) { empty = 2.5; hud.toast(`No ${bag.info(a.uses).en.toLowerCase()}`, 'bad'); } noise.click(); return; } loading = a.load; noise.click(); }
  function trace(ax, ay, az, bx, by, bz) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(ax, ay, az), new T.Vector3(bx, by, bz)]), l = new T.Line(g, new T.LineBasicMaterial({ color: '#ffe2a8', transparent: true, opacity: 0.7, depthWrite: false })); l.frustumCulled = false; w.scene.add(l); lines.push({ l, t: 0.07 }); }
  function shoot(id) {
    const a = ARMS[id]; if (loading > 0) return; if (!full[id]) { cool = 0.3; reload(); return; } full[id]--; keep(); cool = a.rest; aimT = 2.4; const p = lock(a.far) ?? null, yaw = p ? Math.atan2(p.x - pos.x, p.z - pos.z) : w.yaw; mark = p; w.place(pos.x, pos.z, yaw); aim = Math.max(aim, 0.75); kick = 1; hand.fire(); noise.shot(null, a.both);
    const d = p ? Math.hypot(p.x - pos.x, p.z - pos.z) : a.far; hand.muzzle(V); if (V.distanceTo(pos) > 3) V.set(pos.x, pos.y + 1.45, pos.z); trace(V.x, V.y, V.z, p ? p.x : pos.x + Math.sin(yaw) * a.far, p ? p.y + 1.2 : pos.y + 1.4, p ? p.z : pos.z + Math.cos(yaw) * a.far);
    life.scare(pos.x, pos.z, 45, 10); if (!p && seen(null, true)) crime('shot'); if (p) { const n = a.both ? a.hit * Math.max(0.3, 1 - Math.max(0, d - 6) / 26) : a.hit; harm(p, n, pos, 'shot'); }
    if (!full[id]) reload();
  }
  // an officer shoots at you. Running and distance make them miss
  function shotAt(m) {
    const d = Math.hypot(m.x - pos.x, m.z - pos.z), miss = Math.random() > Math.max(0.12, 0.85 - d / 45 - (w.speedOf?.() ?? 0) * 0.05), e = miss ? 1.2 : 0.1, y = m.y + 1.42, s = Math.sin(m.yaw), c = Math.cos(m.yaw); noise.shot(m); m.gun?.fire(); trace(m.x + s * 0.7, y, m.z + c * 0.7, pos.x + (Math.random() - 0.5) * e, pos.y + 1.2 + (Math.random() - 0.5) * e, pos.z + (Math.random() - 0.5) * e);
    if (miss) return; const car = w.drive?.car; if (car) { car.hurt = Math.min(1, car.hurt + 0.025); return; } hurt(9, m, 0.7);
  }
  function hurt(n, from = null, power = 0.8, side = 0) { if (hp <= 0 || w.safe) return; const push = from ? Math.atan2(pos.x - from.x, pos.z - from.z) : w.face + Math.PI, m = M(); if (!w.ride && m) { m.hit(push, power, side); shake = 0.05 + power * 0.04; if (!w.hold) w.shift(Math.sin(push) * 0.1, Math.cos(push) * 0.1); } if (vest > 0) { const k = Math.min(vest, n * 0.7); vest -= k; n -= k; } hp -= n; rest = 0; showing = true; flashRed(); if (hp <= 0) { hp = 0; if (m && free()) { swing?.stop(); swing = null; const h = { x: pos.x, y: pos.y, z: pos.z, face: w.face, off() {} }; m.fall(push, 2.6, 0.6); w.hold = h; lying = h; setTimeout(() => noise.fall(), 420); } tell.dead?.(); } }
  let lying = null; const standUp = () => { if (!lying) return; if (w.hold === lying) w.hold = null; lying = null; M()?.up(); };
  const red = document.createElement('div'); red.id = 'ouch'; red.setAttribute('aria-hidden', 'true'); document.body.append(red); const flashRed = () => { red.classList.remove('on'); void red.offsetWidth; red.classList.add('on'); };
  // what the others do: come close, two at a time, and hit
  function think(p, dt) {
    if (p.daze > 0 || p.held || p.ko || p.up > 0) return; const d = Math.hypot(pos.x - p.x, pos.z - p.z), away = !!w.ride;
    if (p.street && d > 26) { p.foe = false; p.prey = true; p.go(null); return; }
    if (!p.angry) { if (d < (p.see ?? 9)) { p.angry = true; for (const q of foes()) if (Math.hypot(q.x - p.x, q.z - p.z) < 16) q.angry = true; } else return; }
    p.beat = (p.beat ?? 0.7 + Math.random()) - dt; const near = foes().filter((q) => q.angry).sort((a, b) => Math.hypot(pos.x - a.x, pos.z - a.z) - Math.hypot(pos.x - b.x, pos.z - b.z)).indexOf(p), room = near < 2 ? 1.15 : 3.1;
    // something in the way, a parked car for example: go round it, the other way if that does not work
    const far = d > room + 0.35, gone = Math.hypot(p.x - (p.ox ?? p.x), p.z - (p.oz ?? p.z)); p.ox = p.x; p.oz = p.z; p.jam = far && gone < dt * 0.4 ? (p.jam ?? 0) + dt : Math.max(0, (p.jam ?? 0) - dt * 2);
    if (p.jam > 0.5) { p.jam = 0; p.turn = p.turn ? -p.turn : Math.random() < 0.5 ? 1 : -1; p.round = (p.tries = (p.tries ?? 0) + 1) % 2 ? 1.3 : 2.2; }
    if (p.round > 0 && far) { p.round -= dt; const a = Math.atan2(pos.x - p.x, pos.z - p.z) + p.turn * 1.45; p.near = 0.3; p.go([p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2], true); return; } p.round = 0;
    if (d > room + 0.35) { const a = Math.atan2(p.x - pos.x, p.z - pos.z); p.near = 0.3; p.go([pos.x + Math.sin(a) * room, pos.z + Math.cos(a) * room], d > 4); } else { p.go(null); p.look(pos.x, pos.z); p.base = p.acts.angry ? 'angry' : 'idle'; }
    if (d < 1.75 && near < 2 && p.beat < 0 && !away && hp > 0 && !(p.up > 0)) {
      p.beat = (p.pace ?? 1.35) + Math.random() * 0.7; const name = ['jab', 'cross', 'hook', 'kick', 'jab', 'cross', 'upper'][Math.floor(Math.random() * 7)], land = () => { if (p.down || p.ko || p.daze > 0 || w.ride || Math.hypot(pos.x - p.x, pos.z - p.z) > 1.3 || Math.abs(p.y - pos.y) > 1.6) return false; const B = BLOWS[name]; hurt(p.hit ?? 8, p, B.power * 0.8, B.side); noise.punch(null, 0.6 + B.power * 0.3); if (p.m) p.m.stopped = 0.06; if (M()) M().stopped = 0.05; return true; };
      p.swing = p.m?.clips ? blow(p.m, name, { speed: 0.88, aim: (v, B) => { const b = M()?.b; if (!b || w.ride) return null; return (B.low ? b.Spine1 : b.Head).getWorldPosition(v); }, hit: land, travel: (l, a) => { const si = Math.sin(p.yaw), co = Math.cos(p.yaw); [p.x, p.z] = city.push(p.x + si * a * 0.7 + co * l * 0.4, p.z + co * a * 0.7 - si * l * 0.4, 0.3); } }) : null;
      if (!p.swing) pending.push([0.22, land]);
    }
  }
  // fists up while somebody dangerous is close; the legs only stand like that when they do not walk
  function fists(m, g, up, v, bare = true) {
    if (!m?.clips) return null; if (up && !g?.on) g = m.play('guard', { fade: 0.25, out: 0.3, loop: true, legs: 0 }); if (!up && g?.on) g.stop(0.35); if (up && g) g.legs = v < 0.25 ? 1 : 0;
    const k = up || m.now('jab') || m.now('cross') || m.now('hook') || m.now('upper') || m.now('kick'); if (k) { m.fisted = true; m.hands.L = 'fist'; m.hands.R = bare ? 'fist' : null; } else if (m.fisted) { m.fisted = false; m.hands.L = m.hands.R = null; } return g;
  }
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || window.indoors) return; if (e.code === 'KeyX') strike(); if (e.code === 'KeyC') toss(); if (e.code === 'KeyR' && free()) reload(); });
  // a click that does not turn the camera is a blow, while there is somebody to fight or something in your hand
  let px = 0, py = 0; const cv = w.renderer.domElement; cv.addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; }); cv.addEventListener('pointerup', (e) => { if ((on || arm() !== 'hands') && !touch && !e.button && !document.body.classList.contains('wheel') && Math.hypot(e.clientX - px, e.clientY - py) < 5) strike(); });
  // the ring round the one you aim at
  const ring = document.createElement('div'); ring.id = 'aim'; ring.hidden = true; ring.setAttribute('aria-hidden', 'true'); document.body.append(ring);
  const HP = new T.Vector3(); let shook = 0; w.tick.push((dt) => { if (shake > 0.002) { shook += dt * 46; w.cam.position.x += Math.sin(shook) * shake * 0.6; w.cam.position.y += Math.sin(shook * 1.31) * shake; w.cam.rotation.z += Math.sin(shook * 0.9) * shake * 0.12; w.cam.updateMatrixWorld(); shake *= Math.exp(-dt * 11); } });
  w.pose.push((me, dt) => {
    { const m = w.move, b = arm() === 'hands', gun = ARMS[arm()].gun, close = watch > 0 || people.list.some((p) => p.foe && p.angry && !p.down && Math.hypot(p.x - pos.x, p.z - pos.z) < 5); guard = fists(m, guard, free() && !gun && close && !m?.falling && w.speedOf() < 3, w.speedOf(), b); if (m) swing?.pose(); if (swing && !swing.on) swing = null; }
    const id = arm(), a = ARMS[id], idle = !free(); hand.show(id === 'hands' || (id === 'slipper' && slip > 0 && (gone_ || !swing)) || (a.toss && cool > 0 && (gone_ || !swing)) ? null : id); const p = mark && !mark.down ? mark : null, up = a.gun && !idle && (p || aimT > 0) && loading <= 0 && w.alt < 60 ? 1 : 0; aim += (up - aim) * Math.min(1, dt * 9); kick *= Math.exp(-dt * 12);
    const d = p ? Math.hypot(p.x - pos.x, p.z - pos.z) : 9; hand.pose(me, me.rotation.y, dt, { aim: aim < 0.02 ? 0 : aim, yaw: p && Math.abs(turn(w.face, Math.atan2(p.x - pos.x, p.z - pos.z))) < 1.1 ? Math.atan2(p.x - pos.x, p.z - pos.z) : me.rotation.y, pitch: p ? Math.atan2(p.y + 0.0 - pos.y, d) : 0, kick, hide: idle && !!(w.ride || w.hold || w.flying || w.buses?.riding) });
  });
  return {
    get hp() { return hp; }, set hp(v) { hp = v; showing = v < 100; }, get vest() { return vest; }, set vest(v) { vest = v; showing = showing || v > 0; }, tell, strike, standUp, get swing() { return swing; }, toss, hurt, harm, foes, arm, reload, shotAt, run, noise, target, lock, get loaded() { return full; }, get loading() { return loading; }, get mark() { return mark; },
    // f(what, person, how): 'hit' and 'dead'. how: the weapon id, 'shot' or 'car'
    on(f) { heard.push(f); return () => heard.splice(heard.indexOf(f), 1); },
    heal(n) { hp = Math.min(100, hp + n); showing = true; }, disarm() { bag.hand = null; full.pistol = full.hunting = 0; vest = 0; keep(); },
    update(dt) {
      cool -= dt; again -= dt; watch -= dt; if (again > 0 && cool <= 0) strike();
      // turn to the one you hit and take the last step
      if (swing) { const q = swing.q, B = swing.B; w.pace = swing.far ? 1 : swing.done ? 0.6 : 0.2; if (q && !q.down && !q.gone && !swing.done && !w.hold) { const dx = q.x - pos.x, dz = q.z - pos.z, d = Math.hypot(dx, dz), f = w.face + turn(w.face, Math.atan2(dx, dz)) * Math.min(1, dt * 18), go = swing.far ? 0 : Math.max(-2.2 * dt, Math.min(6 * dt, (d - B.near) * Math.min(1, dt / Math.max(0.03, swing.left)))); w.shift((dx / (d || 1)) * go, (dz / (d || 1)) * go, f); } }
      else { if (w.pace !== 1) w.pace = 1; if (watch > 0 && w.speedOf() < 0.3 && free() && arm() === 'hands') { const q = target(3, 3.2); if (q && (q.foe || q.act)) { const f = turn(w.face, Math.atan2(q.x - pos.x, q.z - pos.z)); if (Math.abs(f) > 0.05) w.shift(0, 0, w.face + f * Math.min(1, dt * 6)); } } }
      if ((soon -= dt) < 0) { soon = 0.4; if (watch > 0 || on) for (const p of life.people) if (Math.hypot(p.x - pos.x, p.z - pos.z) < 4 && !KID.test(p.w)) { people.load(p.w).catch(() => {}); break; } }
      for (const p of people.list) if (p.m && !p.down && !p.held) { if (p.swing && !p.swing.done && !w.ride) { const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz) || 1, go = Math.max(-2 * dt, Math.min(4.5 * dt, (d - p.swing.B.near) * Math.min(1, dt / Math.max(0.03, p.swing.left)))); [p.x, p.z] = city.push(p.x + (dx / d) * go, p.z + (dz / d) * go, 0.3); p.look(pos.x, pos.z); } if (p.swing && !p.swing.on) p.swing = null; p.guard = fists(p.m, p.guard, !!(p.foe && p.angry && !(p.up > 0) && !p.ko && Math.hypot(p.x - pos.x, p.z - pos.z) < 4.5), p.v); if (p.run > 0 && !p.foe && !(p.daze > 0) && !p.ko && !(p.up > 0)) { p.run -= dt; if (!p.to || p.v < 0.3) { const a = Math.atan2(p.x - pos.x, p.z - pos.z) + (Math.random() - 0.5) * 1.1; p.go([p.x + Math.sin(a) * 9, p.z + Math.cos(a) * 9], true); } if (p.run <= 0) p.go(null); } }
      slip -= dt; rest += dt; foeT -= dt; aimT -= dt; empty -= dt;
      if (loading > 0) { const id = arm(), a = ARMS[id]; if (!a.gun) loading = 0; else if ((loading -= dt) <= 0) { const n = Math.min(a.clip - full[id], bag.count(a.uses)); if (n > 0 && bag.take(a.uses, n)) full[id] += n; keep(); noise.click(); say('loaded', null, id); } }
      for (let i = pending.length; i--; ) if ((pending[i][0] -= dt) < 0) pending.splice(i, 1)[0][1]();
      for (let i = lines.length; i--; ) if ((lines[i].t -= dt) < 0) { const { l } = lines.splice(i, 1)[0]; w.scene.remove(l); l.geometry.dispose(); l.material.dispose(); }
      for (const p of people.list) if (p.foe && !p.down) think(p, dt);
      for (const m of cops()) if (!m.gun && w.police.stars >= 3) { const g = (m.gun = grip(w.scene)); g.show('pistol'); m.after = (d) => { const up = w.police.stars >= 3 && !m.back && Math.hypot(m.x - pos.x, m.z - pos.z) < 40; g.pose(m.o, m.yaw, d, { aim: up ? 1 : 0, yaw: m.yaw, pitch: 0, kick: 0, hide: !m.o.visible }); }; } // officers with a gun in the hand
      for (const p of [...people.list]) if (p.street) { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (d > 75 || p.dead && d > 25 && performance.now() - p.dead > 60000) p.remove(); }
      for (const p of life.people) { if (p.flinch > 0 && !p.down) { p.flinch -= dt; p.fall = Math.max(0, p.flinch) * 0.35; p.speed = Math.min(p.speed, 0.6); } if (p.dead && performance.now() - p.dead > 60000 && Math.hypot(p.x - pos.x, p.z - pos.z) > 25) p.gone = true; }
      for (let i = notes.length; i--; ) { const n = notes[i]; n.t += dt; n.m.rotation.y += dt; const d = Math.hypot(n.x - pos.x, n.z - pos.z); if (n.t > 0.6 && d < 0.95 && Math.abs(n.m.position.y - pos.y) < 1.5 && !w.ride) n.get(); else if (n.t < 180 && d < 150) continue; w.scene.remove(n.m); n.m.geometry?.dispose(); notes.splice(i, 1); }
      // your car against them
      const c = w.drive?.car; if (c && c.v > 2.5) for (const p of people.list) if ((p.foe || p.prey) && !p.down && !KID.test(p.model)) { const dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw); if (Math.abs(dx * s + dz * k) < c.hl + 0.3 && Math.abs(dx * k - dz * s) < c.hw + 0.3) harm(p, c.v * 6, c, 'car'); }
      for (let i = flying.length; i--; ) { const f = flying[i], o = f.o.position; f.t += dt; f.vy -= 9.8 * dt; o.x += f.vx * dt; o.y += f.vy * dt; o.z += f.vz * dt; if (!f.done) { f.o.rotation.x += dt * 14; f.o.rotation.y += dt * 5; } let gone = f.t > 4;
        if (!f.done) for (const p of all()) if (Math.hypot(p.x - o.x, p.z - o.z) < 0.6 && o.y < p.y + 2 && o.y > p.y) { harm(p, f.n, pos, f.keep ?? 'slipper'); f.done = true; f.vx *= -0.2; f.vz *= -0.2; f.vy = 2; break; }
        const g = geo.foot(o.x, o.z) + 0.04; if (o.y < g) { o.y = g; f.vx = f.vz = f.vy = 0; f.done = true; if (f.keep) { flying.splice(i, 1); const id = f.keep; notes.push({ m: f.o, x: o.x, z: o.z, t: 0, get: () => bag.add(id) }); continue; } if (f.t > 2.5) gone = true; } if (gone) { w.scene.remove(f.o); flying.splice(i, 1); } }
      if (rest > 6 && hp < 100 && hp > 0) hp = Math.min(100, hp + dt * 9);
      const id = arm(), a = ARMS[id]; if ((look -= dt) < 0) { look = 0.12; mark = a.gun && free() ? lock(a.far) : null; }
      if (mark?.down) mark = null; const show = mark && !w.flying && w.alt < 40; if (show) { HP.set(mark.x, mark.y + 1.25, mark.z).project(w.cam); ring.style.transform = `translate(${((HP.x / 2 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - HP.y / 2) * innerHeight).toFixed(1)}px)`; ring.classList.toggle('foe', !!(mark.foe || mark.act)); } if (ring.hidden === !!show) ring.hidden = !show;
      const l = foes().filter((p) => p.angry && Math.hypot(p.x - pos.x, p.z - pos.z) < 30), fight = !w.ride && !w.hold && !w.flying && (l.length > 0 || id !== 'hands' || cops().some((m) => Math.hypot(m.x - pos.x, m.z - pos.z) < 12));
      if (fight !== on) { on = fight; if (!on) { hud.action('hit', null); hud.action('slipper', null); } } if (on) { hud.action('hit', { label: a.gun ? 'Shoot' : a.toss ? 'Throw' : 'Hit', key: 'KeyX', round: touch, press: strike }); hud.action('slipper', l.length && id === 'hands' ? { label: 'Slipper · شحاطة', key: 'KeyC', round: touch, press: toss } : null); }
      if (hp >= 100 && !on && vest <= 0) showing = false; hud.health(on || showing ? hp : null); hud.bar('vest', vest > 0 ? 'Vest' : null, vest * 2, '#6fb1ff');
      const f = foe && !foe.down && foeT > 0 ? foe : null; f ? hud.foe(f.title ?? f.name, (f.hp / f.max) * 100) : hud.foe(null);
    },
  };
}
