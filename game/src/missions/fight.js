// Fighting on foot: fists, slipper, and whatever you hold from the bag (src/fight/arms.js).
// Works all the time, also outside missions: whoever hits people in the street gets the police.
// Children can never be aimed at or hurt, by nobody and by nothing.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import { bag } from '../game/bag.js';
import { wallet } from '../game/wallet.js';
import { blows } from './blows.js';
import { ARMS, grip, model, owned } from '../fight/arms.js';
import { makeNoise } from '../fight/noise.js';

const turn = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI, KID = /-kid$/;
export function makeFight(w, people) {
  const { pos, geo, life, city } = w, touch = matchMedia('(pointer:coarse)').matches || w.low, noise = makeNoise(w), hand = grip(w.scene);
  let hp = 100, vest = 0, rest = 0, row = 0, last = 0, cool = 0, slip = 0, on = false, showing = false, foe = null, foeT = 0, mark = null, aim = 0, aimT = 0, kick = 0, loading = 0, look = 0, empty = 0;
  const flying = [], notes = [], heard = [], full = { pistol: 0, hunting: 0 }, tell = { down: null, dead: null }, say = (...a) => { for (const f of [...heard]) f(...a); };
  try { Object.assign(full, JSON.parse(localStorage.ammanGuns)); } catch {}
  const free = () => !w.ride && !w.hold && !w.flying && !w.buses?.riding && !document.body.classList.contains('talking') && !window.indoors;
  const mine = () => { const a = w.act?.idle; return a ? blows(w.me, a.getMixer(), a.getClip()) : null; };
  const foes = () => people.list.filter((p) => p.foe && !p.down), arm = () => (bag.hand && owned(bag.hand) ? bag.hand : 'hands'), cops = () => (w.drive?.law.men ?? []).filter((m) => !m.down);
  const all = () => [...people.list.filter((q) => q.foe || q.prey), ...cops(), ...life.people].filter((p) => !p.down && !KID.test(p.w ?? p.model ?? ''));
  // nothing but air between two places
  const sight = (ax, ay, az, bx, by, bz) => { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.8); for (let i = 1; i < n; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, y = ay + (by - ay) * k, b = geo.inside(x, z); if (b && (b.top === undefined || b.top > y) && !w.rooms?.at(x, z) || geo.foot(x, z) > y) return false; } return true; };
  // who is in front of you
  function target(reach, wide) {
    let best = null, bd = reach; for (const p of all()) { const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(p.y - pos.y) < 1.6 && Math.abs(turn(w.face, Math.atan2(dx, dz))) < (p.foe ? wide : Math.min(1, wide))) { bd = d; best = p; } } return best;
  }
  // the one a gun would hit: near the middle of the picture, enemies first
  function lock(far) {
    let best = null, bs = 1; for (const p of all()) { const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz); if (d > far || d < 0.4) continue; const a = Math.abs(turn(w.yaw, Math.atan2(dx, dz))); if (a > 0.5 && d > 2.5 || a > 1.4) continue; const s = a * 1.3 + (d / far) * 0.5 - (p.foe || p.act ? 0.45 : 0); if (s < bs && sight(pos.x, pos.y + 1.5, pos.z, p.x, p.y + 1.3, p.z)) { bs = s; best = p; } } return best;
  }
  /* ---------- the law ---------- */
  const seen = (p, loud) => { const r = loud ? 70 : 35; return life.people.some((q) => q !== p && !q.down && !q.dead && Math.hypot(q.x - pos.x, q.z - pos.z) < r) || cops().some((m) => Math.hypot(m.x - pos.x, m.z - pos.z) < 60); };
  const crime = (what, k = 1) => { if (!w.jail?.inside) w.drive?.law.crime(what, k); };
  /* ---------- hurting somebody ---------- */
  function harm(p, n, from, how = 'hit') {
    if (KID.test(p.w ?? p.model ?? '') || p.down) return; const push = Math.atan2(p.x - from.x, p.z - from.z); thud(p.x, p.y + 1.3, p.z);
    if (p.act && p.car) { w.drive.law.hurt(p, n, push); crime(p.down ? 'copKill' : 'cop'); say('hit', p, how); if (p.down) { drop(p, 8); say('dead', p, how); } return; }
    if (p.w) { street(p, n, push, how); return; }
    p.hp = Math.max(p.floor ?? -1e9, p.hp - n); p.push = push; p.daze = 0.42; p.angry = true; foe = p; foeT = 6; if (p.prey && p.brave) { p.prey = false; p.foe = true; } say('hit', p, how);
    if (p.street) { if (p.voice) voice.react(p.voice, 'hit', p); crime(p.hp <= 0 ? 'kill' : 'blow'); }
    if (p.hp <= 0) { p.down = true; p.dead = performance.now(); p.v = 3; p.play('idle'); for (const k in p.acts) p.acts[k].timeScale = 0.25; if (p.street) drop(p, p.cash ?? 5); tell.down?.(p); say('dead', p, how); }
  }
  // one of the crowd. Some run away, some hit back
  function street(p, n, push, how) {
    const first = p.hp === undefined; p.hp ??= p.w === 'um-khaled' ? 45 : 60; p.hp -= n; voice.react(p.w, 'hit', p); life.scare(pos.x, pos.z, how === 'shot' ? 50 : 18, 8); say('hit', p, how); foe = { get x() { return p.x; }, get z() { return p.z; }, title: 'Passer-by', get hp() { return Math.max(0, p.hp); }, max: 60, get down() { return !!p.dead; } }; foeT = 4;
    const dead = p.hp <= 0, saw = !dead || seen(p, how === 'shot'); if (saw) crime(dead ? 'kill' : first ? 'person' : 'blow'); else hud.toast('Nobody saw it', '');
    if (dead) { fell(p, push, 1.6); say('dead', p, how); return; }
    p.stand = p.wait = 0; p.flinch = 0.3; p.speed = 0; p.x += Math.sin(push) * 0.15; p.z += Math.cos(push) * 0.15; p.flee = { x: pos.x, z: pos.z, t: 14, v: 4.4 };
    if (first && how !== 'shot' && p.w !== 'um-khaled' && Math.random() < 0.45 && people.list.filter((q) => q.street).length < 4) back(p);
  }
  function fell(p, push, v) { p.dead = performance.now(); life.knock(p, Math.sin(push) * v, Math.cos(push) * v, true); p.down.stay = 1e9; p.down.vy = 0.6; drop(p, 1 + Math.floor(Math.random() * 9)); }
  // a car ran somebody over
  const run = (p, v) => { if (!KID.test(p.w ?? '') && v > 12 && !p.dead) { fell(p, Math.atan2(p.x - pos.x, p.z - pos.z), 5); crime('kill'); say('dead', p, 'car'); } };
  // that one hits back: a full person takes the place of the one in the crowd
  async function back(p) {
    try { const q = await people.add(p.w, p.x, p.z, p.yaw, { title: 'Angry passer-by', hp: p.hp, max: 60, street: true, voice: p.w, foe: true, angry: true, hit: 6, cash: 3 + Math.floor(Math.random() * 9) }); if (p.dead || p.gone) { q.remove(); return; } q.x = p.x; q.z = p.z; q.yaw = p.yaw; q.root.scale.setScalar(p.scale ?? 1); p.gone = true; p.x += 1e4; } catch (e) { console.warn(e); }
  }
  // the money they had on them
  function drop(p, n) { const m = new T.Mesh(new T.BoxGeometry(0.15, 0.012, 0.07), new T.MeshStandardMaterial({ color: '#4f8a5b', roughness: 0.8, emissive: '#1f5b33', emissiveIntensity: 0.5 })), a = Math.random() * 6.28, [x, z] = city.push(p.x + Math.sin(a) * 0.7, p.z + Math.cos(a) * 0.7, 0.3); m.position.set(x, geo.foot(x, z) + 0.05, z); m.rotation.y = a; w.scene.add(m); notes.push({ m, x, z, t: 0, get: () => wallet.earn(n, 'Found on the ground') }); }
  const thud = (x, y, z) => w.drive?.snd.thud(x, y, z);

  /* ---------- your turn ---------- */
  const face = (p) => w.place(pos.x, pos.z, Math.atan2(p.x - pos.x, p.z - pos.z));
  function strike() {
    if (cool > 0 || !free()) return; const id = arm(), a = ARMS[id]; if (id === 'slipper') return toss(); if (a.toss) return hurl(id); if (a.gun) return shoot(id);
    const now = performance.now(), bare = id === 'hands'; row = now - last < 1100 ? (row + 1) % 3 : 0; last = now; cool = bare && row === 2 ? 0.62 : a.rest;
    const p = target(a.far + 0.55, 3.2); if (p) face(p); mine()?.play(bare ? ['right', 'left', 'slap'][row] : a.move); noise.swing(); const n = bare ? a.hit[row] : a.hit;
    pending.push([bare ? (row === 2 ? 0.27 : 0.2) : a.move === 'chop' ? 0.26 : 0.2, () => { const q = target(a.far, 1.2); if (q) harm(q, n, pos, id); }]);
  }
  const pending = [];
  function throwIt(o, n, keep) {
    const p = target(15, 1.6); if (p) face(p); mine()?.play('throw');
    pending.push([0.3, async () => { const m = await o(), a = p ? Math.atan2(p.x - pos.x, p.z - pos.z) : w.face, d = p ? Math.hypot(p.x - pos.x, p.z - pos.z) : 9, t = Math.max(0.15, d / 15); m.position.set(pos.x + Math.sin(a) * 0.5, pos.y + 1.6, pos.z + Math.cos(a) * 0.5); w.scene.add(m); flying.push({ o: m, n, keep, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, vy: 4.9 * t - 0.2 / t, t: 0 }); }]);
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
    if (miss) return; const car = w.drive?.car; if (car) { car.hurt = Math.min(1, car.hurt + 0.025); return; } hurt(9);
  }
  function hurt(n) { if (hp <= 0 || w.safe) return; if (vest > 0) { const k = Math.min(vest, n * 0.7); vest -= k; n -= k; } hp -= n; rest = 0; showing = true; flashRed(); if (hp <= 0) { hp = 0; tell.dead?.(); } }
  const red = document.createElement('div'); red.id = 'ouch'; red.setAttribute('aria-hidden', 'true'); document.body.append(red); const flashRed = () => { red.classList.remove('on'); void red.offsetWidth; red.classList.add('on'); };
  // what the others do: come close, two at a time, and hit
  function think(p, dt) {
    if (p.daze > 0 || p.held) return; const d = Math.hypot(pos.x - p.x, pos.z - p.z), away = !!w.ride;
    if (p.street && d > 26) { p.foe = false; p.prey = true; p.go(null); return; }
    if (!p.angry) { if (d < (p.see ?? 9)) { p.angry = true; for (const q of foes()) if (Math.hypot(q.x - p.x, q.z - p.z) < 16) q.angry = true; } else return; }
    p.beat = (p.beat ?? 0.7 + Math.random()) - dt; const near = foes().filter((q) => q.angry).sort((a, b) => Math.hypot(pos.x - a.x, pos.z - a.z) - Math.hypot(pos.x - b.x, pos.z - b.z)).indexOf(p), room = near < 2 ? 1.15 : 3.1;
    // something in the way, a parked car for example: go round it, the other way if that does not work
    const far = d > room + 0.35, gone = Math.hypot(p.x - (p.ox ?? p.x), p.z - (p.oz ?? p.z)); p.ox = p.x; p.oz = p.z; p.jam = far && gone < dt * 0.4 ? (p.jam ?? 0) + dt : Math.max(0, (p.jam ?? 0) - dt * 2);
    if (p.jam > 0.5) { p.jam = 0; p.turn = p.turn ? -p.turn : Math.random() < 0.5 ? 1 : -1; p.round = (p.tries = (p.tries ?? 0) + 1) % 2 ? 1.3 : 2.2; }
    if (p.round > 0 && far) { p.round -= dt; const a = Math.atan2(pos.x - p.x, pos.z - p.z) + p.turn * 1.45; p.near = 0.3; p.go([p.x + Math.sin(a) * 2, p.z + Math.cos(a) * 2], true); return; } p.round = 0;
    if (d > room + 0.35) { const a = Math.atan2(p.x - pos.x, p.z - pos.z); p.near = 0.3; p.go([pos.x + Math.sin(a) * room, pos.z + Math.cos(a) * room], d > 4); } else { p.go(null); p.look(pos.x, pos.z); p.base = p.acts.angry ? 'angry' : 'idle'; }
    if (d < 1.75 && near < 2 && p.beat < 0 && !away) { p.beat = (p.pace ?? 1.35) + Math.random() * 0.7; p.moves.play(Math.random() < 0.5 ? 'right' : 'left'); pending.push([0.22, () => { if (!p.down && !(p.daze > 0) && Math.hypot(pos.x - p.x, pos.z - p.z) < 1.9 && Math.abs(p.y - pos.y) < 1.6 && !w.ride) { hurt(p.hit ?? 8); thud(pos.x, pos.y + 1.3, pos.z); } }]); }
  }
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || window.indoors) return; if (e.code === 'KeyX') strike(); if (e.code === 'KeyC') toss(); if (e.code === 'KeyR' && free()) reload(); });
  // a click that does not turn the camera is a blow, while there is somebody to fight or something in your hand
  let px = 0, py = 0; const cv = w.renderer.domElement; cv.addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; }); cv.addEventListener('pointerup', (e) => { if ((on || arm() !== 'hands') && !touch && !e.button && !document.body.classList.contains('wheel') && Math.hypot(e.clientX - px, e.clientY - py) < 5) strike(); });
  // the ring round the one you aim at
  const ring = document.createElement('div'); ring.id = 'aim'; ring.hidden = true; ring.setAttribute('aria-hidden', 'true'); document.body.append(ring);
  const HP = new T.Vector3(); w.pose.push((me, dt) => {
    const id = arm(), a = ARMS[id], idle = !free(); hand.show(id === 'hands' || (id === 'slipper' && slip > 0) || (a.toss && cool > 0) ? null : id); const p = mark && !mark.down ? mark : null, up = a.gun && !idle && (p || aimT > 0) && loading <= 0 && w.alt < 60 ? 1 : 0; aim += (up - aim) * Math.min(1, dt * 9); kick *= Math.exp(-dt * 12);
    const d = p ? Math.hypot(p.x - pos.x, p.z - pos.z) : 9; hand.pose(me, me.rotation.y, dt, { aim: aim < 0.02 ? 0 : aim, yaw: p && Math.abs(turn(w.face, Math.atan2(p.x - pos.x, p.z - pos.z))) < 1.1 ? Math.atan2(p.x - pos.x, p.z - pos.z) : me.rotation.y, pitch: p ? Math.atan2(p.y + 0.0 - pos.y, d) : 0, kick, hide: idle && !!(w.ride || w.hold || w.flying || w.buses?.riding) });
  });
  return {
    get hp() { return hp; }, set hp(v) { hp = v; showing = v < 100; }, get vest() { return vest; }, set vest(v) { vest = v; showing = showing || v > 0; }, tell, strike, toss, hurt, harm, foes, arm, reload, shotAt, run, noise, target, lock, get loaded() { return full; }, get loading() { return loading; }, get mark() { return mark; },
    // f(what, person, how): 'hit' and 'dead'. how: the weapon id, 'shot' or 'car'
    on(f) { heard.push(f); return () => heard.splice(heard.indexOf(f), 1); },
    heal(n) { hp = Math.min(100, hp + n); showing = true; }, disarm() { bag.hand = null; full.pistol = full.hunting = 0; vest = 0; keep(); },
    update(dt) {
      cool -= dt; slip -= dt; rest += dt; foeT -= dt; aimT -= dt; empty -= dt;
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
