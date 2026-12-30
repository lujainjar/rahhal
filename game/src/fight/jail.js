// Jail. When the police catch you, you come here, and there are four ways out: wait, work, pay, or dig.
//   jail.enter(stars)   takes your weapons and locks you up          jail.inside   true while you are a prisoner
//   jail.release(why)   opens the gate                               jail.left     seconds that are left
// The place is where the real prison of south Amman stands. Everything inside, and the name, is invented.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import '../ui/meters.js';
import { bag } from '../game/bag.js';
import { wallet } from '../game/wallet.js';
import { desk } from '../game/desk.js';
import { JAIL } from '../city/sites.js';
import { reach, bones } from '../shops/body.js';
import { ILLEGAL } from './arms.js';
import { buildJail, W, D, SPOTS, GUARDS, MINE, HOLE, cell } from './jailbuild.js';

export const TIME = (stars) => 45 + 25 * Math.max(1, stars), BAIL = (stars) => 50 * Math.max(1, stars), WORK = 15; // seconds, dinars, seconds off for one job
const TALK = [['صارلي هون من زمان. الشاي بارد والأخبار أبرد.', 'I have been here a long time. The tea is cold and the news is colder.'], ['المعلقة بتعمل أكثر من الأكل، إذا فهمت عليّ.', 'A spoon does more than eat, if you understand me.'], ['ورا المطبخ في حجار مش ثابتة. أنا ما حكيت إشي.', 'Behind the kitchen there are loose stones. I said nothing.'], ['اشتغل، بيمشي الوقت أسرع.', 'Work. The time goes faster.']];

export function makeJail(w, people, fight) {
  const { pos, geo, scene } = w, S = Math.sin(JAIL.yaw), C = Math.cos(JAIL.yaw), out = (x, z) => [JAIL.x + x * C + z * S, JAIL.z - x * S + z * C], into = (x, z) => { const a = x - JAIL.x, b = z - JAIL.z; return [a * C - b * S, a * S + b * C]; };
  let b = null, state = null, folk = [], calling = false, working = null, open = 0, wantOpen = 0, dug = 0, freeT = 0, calm = 0, t = 0, cellOpen = 0, moving = false, seenT = 0; const done = {};
  const inYard = (m = 0) => { const [x, z] = into(pos.x, pos.z); return Math.abs(x) < W + m && Math.abs(z) < D + m; };
  const store = () => { try { state ? (localStorage.ammanJail = JSON.stringify(state)) : localStorage.removeItem('ammanJail'); } catch {} };

  /* ---------- the building ---------- */
  const TL = new T.TextureLoader(), tex = (f, srgb) => { const x = TL.load(`${w.base}tex/${f}.webp`); x.wrapS = x.wrapT = T.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = T.SRGBColorSpace; return x; };
  const HC = new Map(); // the walls you can not walk through, by name
  function build() { if (b) return; b = buildJail(tex); geo.hill(JAIL.x, JAIL.z); const y = geo.foot(JAIL.x, JAIL.z); b.group.position.set(JAIL.x, y, JAIL.z); b.group.rotation.y = JAIL.yaw; scene.add(b.group); for (const s of b.solid) { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push(...out(s.p[i], s.p[i + 1])); if (s.id) HC.set(s.id, p); geo.block(p); } w.city.changed = true; }
  function shut(id, on) { const p = HC.get(id); if (!p) return; let has = false; for (const [k, l] of geo.bh) { const i = l.findIndex((o) => o.p === p); if (i >= 0) { has = true; if (!on) { l.splice(i, 1); if (!l.length) geo.bh.delete(k); } } } if (on && !has) geo.block(p); }
  function look() { // near enough to be seen
    const d = Math.hypot(pos.x - JAIL.x, pos.z - JAIL.z); if (d < 700) build(); if (b) b.group.visible = d < 1500 || w.flying; }

  /* ---------- guards and prisoners ---------- */
  async function fill() {
    if (calling || folk.length) return; calling = true;
    try {
      await w.drive.law.dress(); for (let i = 0; i < 100 && !w.drive.law.uniform; i++) await new Promise((r) => setTimeout(r, 100));
      const guard = async (x, z, yaw, more) => { const p = await people.add('abu-samer-bus-driver', ...out(x, z), yaw + JAIL.yaw, { title: 'Guard', guard: true, ...more }), cap = w.drive.law.cap(); let head = null; p.root.traverse((o) => { if (o.isSkinnedMesh && w.drive.law.uniform) o.material = w.drive.law.uniform; if (/Bip01.?Head$/.test(o.name)) head = o; }); scene.add(cap); const V = new T.Vector3(); p.after = () => { p.root.updateMatrixWorld(true); head.getWorldPosition(V); cap.position.set(V.x + Math.sin(p.yaw) * 0.025, V.y + 0.158, V.z + Math.cos(p.yaw) * 0.025); cap.rotation.set(0.06, p.yaw, 0); cap.visible = p.root.visible; }; const r = p.remove; p.remove = () => { scene.remove(cap); r(); }; folk.push(p); return p; };
      for (const g of GUARDS) { const p = await guard(...g.way[0], 0, {}); p.way = g.way; p.i = 0; } folk.desk = await guard(20, 26.6, Math.PI, {});
      const mates = [['salem', -14, 16, Math.PI, 0], ['hamzeh', 33.9, 4.6, -1.57, 1], ['omar-student', 24, -24.6, 2.6, 2], ['faris-cashier', cell(1, true).x + 0.5, cell(1, true).z, 0, 3]];
      for (const [m, x, z, yaw, n] of mates) { const p = await people.add(m, ...out(x, z), yaw + JAIL.yaw, { title: 'Prisoner', prey: true, brave: true, hp: 70, max: 70, hit: 7, line: n, rest: 'idle' }); folk.push(p); }
    } catch (e) { console.warn('jail', e); } finally { calling = false; if (!state && Math.hypot(pos.x - JAIL.x, pos.z - JAIL.z) > 260) empty(); }
  }
  function empty() { for (const p of folk) p.remove(); folk = []; }

  /* ---------- in and out ---------- */
  async function enter(stars, hurt = false, left = null) {
    const again = !!state; state = again ? { left: state.left + 30, stars: state.stars } : { left: left ?? TIME(stars), stars: Math.max(1, stars) }; store(); moving = true; stopWork(); let n = 0;
    for (const id of ILLEGAL) { const k = bag.count(id); if (k) { bag.take(id, k); n += k; } } fight.disarm(); freeT = 0; w.lock = null; w.safe = true;
    try {
      w.hold?.off?.(); for (let i = 0; w.hold && i < 150; i++) await new Promise((r) => setTimeout(r, 100)); // sitting, climbing, or in a lift that has to arrive first
      await geo.need(JAIL.x - 130, JAIL.z - 130, JAIL.x + 130, JAIL.z + 130); build(); reset(); await w.go(...out(MINE.x + 0.5, MINE.z), JAIL.yaw + Math.PI); w.look(JAIL.yaw + Math.PI + 0.25, 0.12, 2.6);
    } finally { moving = false; w.safe = false; } w.lock = (x, z) => { const [a, c] = into(x, z); const ok = Math.abs(a) < W && Math.abs(c) < D; if (!ok) hud.toast('You are in jail', 'bad'); return ok; }; document.body.classList.add('jailed'); fill(); cellOpen = 3.5; fight.noise.clank();
    setTimeout(() => { if (state) hud.banner(hurt ? 'You woke up in jail' : 'Al-Tal’a jail', [`${Math.round(state.left)} seconds. Work makes it shorter, bail ends it.`, n ? 'They took your weapons.' : ''], [], true); }, 900);
  }
  function reset() { dug = 0; wantOpen = open = 0; b.gate.position.x = 0; shut('gate', true); shut('plug', true); b.plug.visible = true; b.plug.children.forEach((m) => (m.visible = true)); shut('cell30', true); door(0); for (const k in done) delete done[k]; }
  const door = (k) => { const d = b.doors.find((q) => q.i === 3 && !q.back); d.g.position.x = d.x + k * 1.25; };
  function release(why) { if (!state) return; state = null; store(); stopWork(); w.lock = null; document.body.classList.remove('jailed'); hud.clock(null); hud.quiet(); wantOpen = 1; freeT = 90; bag.take('spoon', bag.count('spoon')); shut('gate', false); fight.noise.clank(); hud.banner('You are free', [why, 'The gate is open.']); hud.goal('Free again', 'Walk out of the gate', out(0, D + 5)); }
  function escaped() { state = null; store(); w.lock = null; document.body.classList.remove('jailed'); hud.clock(null); bag.take('spoon', bag.count('spoon')); hud.goal('Rainbow Street', 'Pick a mission'); hud.banner('You escaped', ['The whole jail is looking for you.'], [], true); w.police.set(3); }
  const more = (n, why) => { state.left += n; hud.toast(`${why} ${n} seconds more`, 'bad'); store(); };

  /* ---------- work, digging, bail ---------- */
  const guardNear = (r) => folk.find((p) => p.guard && p !== folk.desk && !p.down && Math.hypot(p.x - pos.x, p.z - pos.z) < r && Math.abs((((Math.atan2(pos.x - p.x, pos.z - p.z) - p.yaw + Math.PI) % 6.2832) + 6.2832) % 6.2832 - Math.PI) < 1.3);
  function start(id) { const s = SPOTS[id], [x, z] = out(s.x, s.z), f = s.face + JAIL.yaw; working = { id, s, t: 0, len: id === 'dig' ? 3.5 : 5, beat: 0, face: f }; w.place(x, z, f); w.hold = { x, z, y: geo.foot(x, z), face: f, off: stopWork }; w.look(f + 0.7, 0.16, 3); }
  function stopWork() { if (!working) return; if (working.id === 'sweep' && b) { b.broom.position.set(SPOTS.sweep.x + 0.5, 0, SPOTS.sweep.z + 0.4); b.broom.rotation.set(0, 0, 0); } working = null; w.hold = null; hud.bar('work', null); }
  function finish() {
    const { id } = working; stopWork(); if (id !== 'dig') { done[id] = 20; state.left = Math.max(0, state.left - WORK); hud.toast(`Good work. ${WORK} seconds less`, 'good'); store(); return; }
    dug++; b.plug.children.slice(-dug * 4).forEach((m) => (m.visible = false)); fight.noise.clank(); if (dug >= 3) { b.plug.visible = false; shut('plug', false); hud.toast('There is a hole in the wall. Go, before they see it!', 'good'); } else hud.toast(`${3 - dug} more`, '');
  }
  function officer() {
    const bail = BAIL(state.stars), p = folk.desk; if (p) p.base = 'talk'; const bye = () => { hud.quiet(); if (p) p.base = 'idle'; };
    hud.say({ name: 'Officer at the desk', ar: `كفالتك ${bail} دينار. ولا بتستنى؟`, text: `Bail is ${bail} JD. Or do you want to wait? You have ${Math.round(state.left)} seconds.`, answers: [[`Pay ${bail} JD`, () => { bye(); if (wallet.pay(bail, 'Bail')) release('Bail paid. Your things are yours again, the weapons are not.'); }], ['I will wait', bye]] });
  }
  function near() {
    if (working || document.body.classList.contains('talking') || w.hold || w.flying || !b) return null; const [x, z] = into(pos.x, pos.z), at = (s, r = 1.7) => Math.hypot(x - s.x, z - s.z) < r;
    if (state) {
      for (const id of ['sweep', 'wash', 'peel']) if (at(SPOTS[id]) && !(done[id] > 0)) return { label: `${SPOTS[id].label}: ${WORK} seconds less`, press: () => start(id) };
      if (at(SPOTS.desk, 2)) return { label: SPOTS.desk.label, press: officer };
      if (at(SPOTS.spoon, 1.5) && !bag.count('spoon')) return { label: SPOTS.spoon.label, press: () => { if (guardNear(9)) more(15, 'The guard saw it.'); else { bag.add('spoon'); hud.toast('You have a spoon. Behind the kitchen, some stones are loose', 'good'); } } };
      if (dug < 3 && at(SPOTS.dig, 1.6)) return bag.count('spoon') ? { label: SPOTS.dig.label, press: () => start('dig') } : { label: 'Loose stones. You need a tool', press: () => hud.toast('Maybe something from the kitchen', '') };
      const m = folk.find((p) => p.line !== undefined && !p.down && !p.foe && Math.hypot(p.x - pos.x, p.z - pos.z) < 1.9); if (m) return { label: 'Talk to the prisoner', press: () => { m.look(pos.x, pos.z); m.base = 'talk'; const [ar, en] = TALK[m.line]; hud.say({ name: 'A prisoner', ar, text: en, answers: [['Okay', () => { hud.quiet(); m.base = 'idle'; }]] }); } };
    } else if (freeT > 0 && z > D + 1 && z < D + 16 && Math.abs(x) < 12 && !w.police?.stars && !w.ride) return { label: wallet.jd >= 3 ? 'Taxi to Rainbow Street, 3 JD' : 'Taxi to Rainbow Street. The driver feels sorry for you', press: taxi };
    return null;
  }
  async function taxi() { if (moving) return; moving = true; if (wallet.jd >= 3) wallet.pay(3, 'Taxi'); freeT = 0; const d = document.getElementById('dark'); d.className = 'on'; try { await new Promise((r) => setTimeout(r, 900)); await w.go(-96, 62, 1.3); w.look(1.3, 0.1, 3.6); hud.goal('Rainbow Street', 'Pick a mission'); } finally { d.className = ''; moving = false; } }

  /* ---------- every picture ---------- */
  let mb = null, mo = null; const V = new T.Vector3();
  w.pose.push((me, dt) => { // hands at work
    if (!working) return; if (mo !== me) { mo = me; mb = bones(me); } if (!mb) return; const { s, face, t: q } = working, f = Math.sin(face), c = Math.cos(face), put = (side, a, u, l) => { V.set(me.position.x + f * a + c * l, me.position.y + u, me.position.z + c * a - f * l); reach(mb, side, V, face, Math.min(1, q * 4)); };
    if (s.does === 'sweep') { const k = Math.sin(q * 3.4) * 0.22; put('R', 0.3, 1.18, -0.04 + k * 0.4); put('L', 0.36, 0.9, 0.06 + k * 0.7); const x = me.position.x + f * 0.36 + c * (k * 0.6), z = me.position.z + c * 0.36 - f * (k * 0.6), [a, e] = into(x, z); b.broom.position.set(a, 0, e); b.broom.rotation.set(0.12, s.face, -k * 0.9, 'YXZ'); }
    else { const k = Math.sin(q * 7) * 0.05, h = working.id === 'dig' ? 0.95 : 1.02; put('R', 0.42 + (working.id === 'dig' ? k * 1.5 : 0), h + k, -0.1 + k); put('L', 0.42, h - 0.02, 0.12); }
  });
  let step = 0; function update(dt) {
    if ((step -= dt) < 0) { step = 0.5; look(); } if (!b) return; t += dt; const d = Math.hypot(pos.x - JAIL.x, pos.z - JAIL.z); if (freeT > 0) freeT -= dt; for (const k in done) done[k] -= dt;
    if (d < 130 && !folk.length && !calling && w.drive) fill(); if (d > 260 && folk.length && !calling) empty();
    if (open !== wantOpen) { open += Math.sign(wantOpen - open) * Math.min(Math.abs(wantOpen - open), dt * 0.45); b.gate.position.x = open * 6.5; w.city.changed = true; }
    if (!state && wantOpen && !inYard(1.5) && d > 62) { wantOpen = 0; shut('gate', true); }
    for (const p of folk) { if (p.down) continue; if (p.way && !p.to && !(p.daze > 0)) { if (state && Math.hypot(p.x - pos.x, p.z - pos.z) < 1.6) p.look(pos.x, pos.z); else { p.i = (p.i + 1) % p.way.length; p.go(out(...p.way[p.i])); } } }
    if (!state || moving) { if (state) return; const n = near(); hud.action('jail', n ? { ...n, key: 'KeyE' } : null); return; }
    state.left -= dt; if ((calm += dt) > 5) { calm = 0; store(); hud.goal('Al-Tal’a jail', 'Work, pay bail, or wait'); }
    if (cellOpen > 0) { cellOpen -= dt; if (cellOpen < 1) door(1 - Math.max(0, cellOpen)); if (cellOpen <= 0) { shut('cell30', false); fight.noise.clank(); hud.toast('The guard opened your cell'); hud.goal('Al-Tal’a jail', 'Work, pay bail, or wait'); } }
    hud.clock(state.left, 'Time left');
    if (working) { const q = working; q.t += dt; hud.bar('work', q.s.label.split('.')[0], (q.t / q.len) * 100, '#ffc91f'); if ((q.beat -= dt) < 0) { q.beat = q.id === 'dig' ? 0.45 : 0.9; fight.noise.scrape(); } if (q.id === 'dig' && guardNear(11)) { stopWork(); bag.take('spoon'); more(20, 'The guard took your spoon.'); } else if (q.t > q.len) finish(); }
    if (dug >= 3 && !inYard(1.2)) { escaped(); return; } if (!inYard(3)) { w.lock = null; w.go(...out(MINE.x + 0.5, MINE.z)).then(() => { if (state) enterLock(); }); }
    if (state && state.left <= 0) { release('You did your time.'); return; }
    const n = near(); hud.action('jail', n ? { ...n, key: 'KeyE' } : null);
  }
  const enterLock = () => { w.lock = (x, z) => { const [a, c] = into(x, z); return Math.abs(a) < W && Math.abs(c) < D; }; };
  // hitting people in here costs time
  fight.on((what, p) => { if (state && what === 'hit' && p.line !== undefined && performance.now() - seenT > 4000 && guardNear(22)) { seenT = performance.now(); more(10, 'No fighting!'); } });
  const api = { enter, release, build, out, into, update, folk: () => folk, get inside() { return !!state; }, get left() { return state?.left ?? 0; }, set left(v) { if (state) state.left = v; }, get dug() { return dug; }, get working() { return working; }, start };
  // still in jail from last time
  try { const old = JSON.parse(localStorage.ammanJail ?? 'null'); if (old?.left > 0 && !new URLSearchParams(location.search).has('at')) setTimeout(() => { desk.who || enter(old.stars, false, Math.min(old.left, TIME(5))); }, 1500); else localStorage.removeItem('ammanJail'); } catch {}
  return api;
}
