// The walk-in shops: builds the ones near you, and everything you can do inside: talk, sit, order, eat and drink.
//   makeShops(world, { quest })   quest(id) -> true while a mission is talking to the owner of that shop
//   shops.get(id)                 { door, owner, floor, room } in world metres, see src/city/rooms.js
//   shops.carry('togo', '#24120a') / shops.carry(null)   something in the player's hand while walking
//   shops.on((what, id, data) => ...)   'in', 'out', 'sit', 'stand', 'order', 'served', 'finished'
import { has } from '../city/moonlit.js';
import { closeUp } from '../missions/people.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Rooms, into, out, floorAt, roomKey, CEIL } from '../city/rooms.js';
import { lights, lit, LAMPS } from './kit.js';
import { buildShop, squeezeTo } from './build.js';
import { meal } from './meals.js';
import { bones, sit, reach, hipOf, dir } from './body.js';
import { palm as palmOf, lean } from '../moves/ik.js';
import { mover } from '../moves/layer.js';
import { place as clipAt } from '../moves/clips.js';
import { sip, carry as walkWith, both, tray, rest, handAt, setTable, clearTable, put as stand, LONG } from './eat.js';
import { deal, shopBag } from './deal.js';
import menus from '../../content/menus.json';
import info from '../../content/shops.json';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { wallet } from '../game/wallet.js';
import { bag } from '../game/bag.js';
import { sellerOf } from './kinds.js';
import { cafesFrom } from './cafes.js';
import { care } from './care.js';
import { garage, startGarage } from '../game/garage.js';
import { carName, carTitle, priceOf, yearOf, tint } from './carstock.js';
import { plan, refuse } from '../game/pay.js';
import { showCars } from './showcars.js';
import { change, cuts, outfits } from './look.js';
import { clockText } from '../alive/hours.js';
import { lang } from '../ui/lang.js';
import { openTrade, closeTrade, trades, wants } from './trade.js';

const base = import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL, loader = new GLTFLoader(), files = new Map();
const glb = (f) => files.get(f) ?? files.set(f, loader.loadAsync(base + f)).get(f);
const turn = (a, b, k) => a + ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k;
const GR = new T.Vector3(), V = new T.Vector3(), W = new T.Vector3(), M = new T.Matrix4();
const DAY = { day: ['#fff1dc', 1.0], gold: ['#ffc78a', 1.05], night: ['#6f86c0', 0.07] };

export function makeShops(w, { quest = () => false } = {}) {
  const { scene, geo, pos, city } = w, low = w.low,
    rooms = (geo.rooms = w.rooms = new Rooms(geo)), live = new Map(cafesFrom(() => geo.found) && []), heard = [], say = (...a) => { for (const f of heard) f(...a); },
    stone = city.mats.wall.userData.U.bD.value.clone(); stone.repeat.set(0.385, 0.385); stone.needsUpdate = true;
  // the light on the player: that of the room they are in
  const mine = lights(), dressed = new WeakMap();
  // lamp light on top of what the material already does (the painted skin and clothes of src/characters/body.js). New clothes come later: look again
  const dress = (root, U) => root.traverse((m) => { if (m.isMesh) for (const q of [m.material].flat()) if (!has(q.onBeforeCompile, dressed.get(q))) {
    const a = q.onBeforeCompile, key = q.customProgramCacheKey() + '|room'; lit(q, U, 0.5); const b = q.onBeforeCompile, both = (s, r) => { a.call(q, s, r); b.call(q, s, r); };
    both.inner = a; q.onBeforeCompile = both; q.customProgramCacheKey = () => key; dressed.set(q, both); q.needsUpdate = true; } });

  /* ---------- people ---------- */
  async function person(s, who, x, z, yaw, near = !low) { // near: with the clothes for close by (the seller always)
    const g = await loader.loadAsync(`${base}people/${near ? closeUp(who) : who}.glb`), root = g.scene;
    if (!live.has(s.r.id)) return null;
    dress(root, s.U); root.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; } });
    const mixer = new T.AnimationMixer(root), act = Object.fromEntries(g.animations.map((a) => [a.name.toLowerCase(), mixer.clipAction(a)])), p = { who, root, mixer, act, x, z, yaw, b: bones(root), now: null, seat: null, t: Math.random() * 9,
      play(n) { n = act[n] ? n : 'idle'; if (p.now === n) return; act[p.now]?.fadeOut(0.25); act[n]?.reset().fadeIn(p.now ? 0.25 : 0).play(); p.now = n; } };
    p.mv = mover(root, mixer, { ground: () => s.r.floor, push: null }); p.play('idle'); mixer.update(p.t); s.inside.add(root); s.people.push(p); p.hip = p.b ? hipOf(p.b, root) : 0.9;
    p.block = { x, z, r: 0.26 }; s.r.solid.push(p.block); return p;
  }

  startGarage(w);
  /* ---------- a shop appears when you come close: first its front, then the room behind it, a little in every picture ---------- */
  const opened = city.mats.wall.userData.U.opened.value, mark = () => { opened.fill(-1); [...live.values()].slice(0, opened.length).forEach((s, i) => (opened[i] = roomKey(s.r))); }; // the flat shop on the wall folds away, see src/city/facade.js
  function open(r) {
    const U = lights(), t0 = performance.now(), hand = !!info[r.id], s = { r, U, people: [], menu: menus[r.kind] ?? menus[r.id], info: hand ? info[r.id] : sellerOf(r), queue: null, job: null, b: {} };
    floorAt(geo, r); s.b.squeeze = squeezeTo(r, geo.buildingsAt(r.x - Math.sin(r.yaw) * 1.5, r.z - Math.cos(r.yaw) * 1.5).find((h) => h.id === r.b)?.p); s.gen = buildShop(r, U, stone, s.menu?.items ?? [], low, s.b); s.gen.next();
    s.g = new T.Group(); s.g.position.set(r.x, r.floor, r.z); s.g.rotation.y = r.yaw; s.front = s.b.front; s.inside = new T.Group(); s.inside.visible = false; s.mats = s.b.mats;
    s.dark = new T.Mesh(new T.PlaneGeometry(r.w - 0.3, 3.2), new T.MeshBasicMaterial({ color: '#2b2017' })); s.dark.position.set(0, 1.6, -0.34); s.g.add(s.front, s.inside, s.dark);
    s.g.updateMatrixWorld(true); U.rm.value.copy(s.g.matrixWorld).invert(); U.rb.value.set(r.w / 2 + 0.05, r.d + 0.2, CEIL + 0.4);
    r.shut = false; scene.add(s.g); live.set(r.id, s); mark(); s.ms = performance.now() - t0; w.city.changed = true;
  }
  // go on building the room for so many milliseconds
  function go(s, ms) {
    const t0 = performance.now(), { r, U, b } = s; let q; do q = s.gen.next(); while (!q.done && performance.now() - t0 < ms); s.ms += performance.now() - t0; if (!q.done) return; s.gen = null;
    b.inside.traverse((m) => { if (m.isMesh) m.castShadow = false; }); s.inside.add(b.inside); s.inside.updateMatrixWorld(true);
    if (b.lamps.length > LAMPS && info[r.id]) console.warn(r.id, 'has more lamps than fit');
    b.lamps.slice(0, LAMPS).forEach(([x, y, z, p], i) => { V.set(x, y, z).applyMatrix4(s.g.matrixWorld); U.rl.value[i].set(V.x, V.y, V.z, p * 0.5); }); if (b.light) { U.rc.value.set(b.light[0]); U.ra.value.set(b.light[1]); } if (b.cool) { U.rc.value.set('#f2f4f2'); U.ra.value.set('#eef1f0'); }
    r.solid = b.solid; r.tall = b.tall; r.owner = b.owner; w.city.changed = true; s.ready = true; if (b.cars) showCars(s, b.cars, b.list, { base, low, carM: w.city.carM, ok: () => live.get(r.id) === s }).then(() => (w.city.changed = true)).catch(console.warn);
    if (!info[r.id] && b.guests?.length) s.info = { ...s.info, guests: b.guests.map((_, i) => (b.who ?? ['omar-student', 'leen-student', 'hamzeh', 'salem']).filter((p) => p !== s.info.owner)[(r.seed + i) % 2]) };
  }
  async function people(s) {
    s.full = true; const { b, r } = s;
    if (s.info?.owner) person(s, s.info.owner, b.owner[0], b.owner[1], b.owner[2] ?? 0, true).then((p) => { if (!p) return; s.owner = p; p.home = b.owner; r.solid.splice(r.solid.indexOf(p.block), 1); }).catch(console.warn);
    const G = s.info?.guests ?? (s.info?.guest ? [s.info.guest] : []);
    G.forEach((who, i) => { const g = b.guests[i]; if (!g) return; if (b.seats && typeof g[0] === 'number' && g.length === 2) { const q = b.seats[g[0]]; q.taken = who; person(s, who, q.x, q.z, q.yaw).then((p) => { if (!p) return; p.seat = q; p.does = g[1]; r.solid.splice(r.solid.indexOf(p.block), 1); if (g[1]) { p.meal = meal(g[1] === 'eat' ? 'sandwich' : 'cup', g[1] === 'eat' ? '#8a5420' : '#24120a', s.U); s.inside.add(p.meal.group); } s.guest ??= p; }).catch(console.warn); } else person(s, who, g[0], g[1], g[2]).then((p) => { if (p) s.guest ??= p; }).catch(console.warn); });
    if (b.items) fruit(s, b.items).catch(console.warn);
    for (const [x, z, yaw] of b.plastic ?? []) glb('models/plastic_monobloc_chair_01.glb').then((g) => { if (live.get(r.id) !== s) return; const c = g.scene.clone(true); c.position.set(x, 0, z); c.rotation.y = yaw; dress(c, s.U); s.inside.add(c); r.solid.push({ x, z, r: 0.27 }); });
  }
  // heaps of fruit and vegetables: one draw call for each kind
  async function fruit(s, items) {
    const COL = { tomato: ['#c22a1c', 0.038], orange: ['#e88a1e', 0.041], cucumber: ['#4c7a33', 0.02], eggplant: ['#2c1730', 0.036], food_apple_01: ['#a82a20', 0.039], food_lime_01: ['#6f9a2f', 0.028], food_avocado_01: ['#3f4f26', 0.036], food_pomegranate_01: ['#a83038', 0.045], lemon: ['#e8c52e', 0.029], bananas: ['#e3bd35', 0.03], sweet_potato: ['#a5603c', 0.032], yellow_onion: ['#c08a45', 0.036] }, by = {};
    for (const q of items) (by[q.kind] ??= []).push(q);
    for (const kind in by) {
      const [c, r0] = COL[kind]; let ge, mt, r = r0, flat = 1, long = /cucumber/.test(kind) ? 3.6 : /eggplant|sweet/.test(kind) ? 1.9 : kind === 'bananas' ? 2 : 1;
      if (!low && !/tomato|orange|cucumber|eggplant/.test(kind)) { const g = await glb(`models/${kind}.glb`); g.scene.updateMatrixWorld(true); g.scene.traverse((m) => { if (m.isMesh && !ge) { ge = m.geometry.clone(); const P = new Float32Array(ge.attributes.position.count * 3); for (let i = 0; i < P.length / 3; i++) V.fromBufferAttribute(ge.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3); ge.setAttribute('position', new T.BufferAttribute(P, 3)); ge.computeVertexNormals(); ge.center(); ge.computeBoundingBox(); mt = m.material.clone(); } }); const z = ge.boundingBox.getSize(new T.Vector3()); r = (z.x + z.z) / 4; flat = z.y / 2 / r; long = 1; }
      else { ge = new T.SphereGeometry(r, 10, 7).scale(1, 0.94, long); mt = new T.MeshStandardMaterial({ color: c, roughness: 0.35 }); }
      if (live.get(s.r.id) !== s) return;
      lit(mt, s.U, 0.3); const nx = Math.max(2, Math.floor(0.5 / (r * 2.02))), nz = Math.max(1, Math.floor(0.35 / (r * 2.02 * long))), n = nx * nz * 2, m = new T.InstancedMesh(ge, mt, n * by[kind].length), o = new T.Object3D(); o.rotation.order = 'YXZ'; let i = 0;
      for (const q of by[kind]) for (let l = 0; l < 2; l++) for (let a = 0; a < nx - l; a++) for (let e = 0; e < Math.max(1, nz - l); e++) {
        const x = (a - (nx - l - 1) / 2) * r * 2.02, z = (e - (Math.max(1, nz - l) - 1) / 2) * r * 2.02 * long, c0 = Math.cos(q.yaw), s0 = Math.sin(q.yaw), j = Math.sin(i * 12.9) * 0.5;
        o.position.set(q.x + x * c0 + z * s0, q.y + 0.045 + r * flat + l * r * flat * 1.5 + j * 0.006, q.z - x * s0 + z * c0); o.rotation.set(0, q.yaw + (long > 1 ? j * 0.25 : j * 6), 0); o.updateMatrix(); m.setMatrixAt(i++, o.matrix);
      }
      m.count = i; m.receiveShadow = true; m.computeBoundingSphere(); s.inside.add(m); (s.extra ??= []).push(m, ge, mt);
    }
  }
  function close(s) {
    live.delete(s.r.id); s.r.shut = true; mark(); scene.remove(s.g); while (s.gen && !s.gen.next().done); if (s.gen) s.b.inside.traverse((m) => m.geometry?.dispose()); s.g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.isSkinnedMesh) for (const q of [m.material].flat()) { for (const t of Object.values(q)) if (t?.isTexture) t.dispose(); q.dispose(); } } });
    s.mats.free(); s.dark.material.dispose(); s.r.solid = []; s.r.tall = [];
  }

  /* ---------- the player: chair, cup, food ---------- */
  let plate0 = null, chair = null, held = null, eat = null, meB = null, meOf = null, ears = null, step = 0;
  const L = (s, x, z) => out(s.r, x, z);
  function sitDown(s, q) {
    if (chair || w.hold) return; const [x, z] = L(s, q.x, q.z), face = s.r.yaw + q.yaw; body(); if (!meB) return;
    if (q.solid) q.solid.off = true; const y = s.r.floor + q.h + 0.1 - hip;
    const f0 = w.face, y0 = pos.y; chair = { s, q, face, y, from: [pos.x, pos.z], t: 0, k: 0, f0, y0, off: V.set(pos.x - x, 0, pos.z - z).clone() }; w.hold = { x, z, y: y0, face: f0, off: () => getUp() }; rising = null; settle(0, w.me);
    // look from the side that has the most room behind the camera
    let best = null; for (const a of [0.75, -0.75, 1.3, -1.3, 0.2, 2, -2, 2.8]) { const yw = face + a; let d = 0.5; while (d < 2.7 && rooms.clear(s.r, x - Math.sin(yw) * d, y + 1.65 + d * 0.22, z - Math.cos(yw) * d)) d += 0.15; const v = d - Math.abs(a) * 0.22; if (!best || v > best[0]) best = [v, yw, d]; }
    w.look(best[1], 0.24, Math.max(1.5, Math.min(2.6, best[2]))); say('sit', s.r.id, q);
    if (q.chair && !s.hair) { hud.toast('Ask the barber for a haircut, or get up.'); }
    if (s.queue) { const o = s.queue; s.queue = null; serve(s, o, q); } else if (s.menu?.bring && !quest(s.r.id)) setTimeout(() => chair?.q === q && !s.job && !eat && ask(s), 900);
  }
  // the recorded way of sitting down, bent to this chair: from where you stand to the seat, then the quiet sitting
  let rising = null, busyR = false; const QY = new T.Quaternion(), YY = new T.Vector3(0, 1, 0), tabled = (q) => !!q.table && q.table.h >= 0.5 && q.h <= 0.6;
  const local = (o, yaw, root) => o.applyQuaternion(QY.setFromAxisAngle(YY, -yaw)).divideScalar(root.scale.x || 1);
  function settle(dt, me) {
    const c = chair, m = w.move, h = w.hold; if (!c || !h) return; c.t += dt; const e = smooth(c.t / 0.55); h.face = turn(c.f0, c.face, e); h.y = c.y0 + (c.y - c.y0) * e; if (!m?.clips) { m?.load; c.k = 1; return; }
    if (!c.clip && !c.base) { const n = m.clips.sitdown.len; c.clip = m.play('sitdown', { from: 0.25, speed: (n - 0.25) / 1.5, hold: true, fade: 0.16, at: new T.Vector3() }); c.clip.firm = true; m.drape = true; } if (c.t > 0.3 && !m.seat) { const [sx, sz] = L(c.s, c.q.x, c.q.z); m.seat = { x: sx, z: sz, face: c.face, front: c.q.chair ? 0.28 : 0.23, arms: c.q.chair ? 0.245 : 0, y: c.s.r.floor + c.q.h + (c.q.chair ? 0.045 : 0.015) }; }
    const lift = c.s.r.floor - h.y; if (c.clip) { if (c.clip.w >= 1) c.clip.firm = false; c.clip.at.copy(c.off).multiplyScalar(1 - e).add(dir(c.face, 0.46 * e, 0, 0, W)); c.clip.at.y = lift; local(c.clip.at, h.face, me); if (c.clip.t >= c.clip.to - 0.3) { c.base = m.play(tabled(c.q) ? 'attable' : 'sit', { fade: 0.4, loop: true, at: new T.Vector3() }); c.clip.stop(0.45); c.clip = null; } }
    if (c.base) { c.base.at.set(0, lift / (me.scale.x || 1), 0); c.k = Math.min(1, c.k + dt * 2.2); }
  }
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  function getUp() {
    if (!chair || chair.s.hair || api.stay) return; const { s, q, from } = chair; if (q.solid) q.solid.off = false; const seat = chair; chair = null; w.hold = null; busyR = false;
    if (eat && !eat.on) { eat.m.free(); eat = null; } const [a, b] = L(s, q.x + Math.sin(q.yaw) * 0.1, q.z), side = rooms.push(...from, 0.36) ?? [a, b]; pos.set(side[0], geo.foot(side[0], side[1]), side[1]); w.look(w.yaw, 0.12, 3.2); s.asking = false; say('stand', s.r.id);
    { const m = w.move; if (m) { if (seat.base) { seat.base.at.set(L(s, q.x, q.z)[0] - pos.x, 0, L(s, q.x, q.z)[1] - pos.z); local(seat.base.at, w.face, w.me); } m.stop(0.3); m.seat = null; m.drape = false; m.hands.L = m.hands.R = null; const [sx, sz] = L(s, q.x, q.z), f = m.clips && seat.base ? m.play('standup', { from: 0.1, speed: m.clips.standup.len / 1.15, fade: 0.16, out: 0.25, at: new T.Vector3() }) : null; rising = f ? { h: f, off: new T.Vector3(sx - pos.x, 0, sz - pos.z), t: 0 } : null; if (rising) risen(0, w.me); } }
  }
  function risen(dt, me) { const r = rising, m = w.move; r.t += dt; if (!r.h.on || w.speedOf() > 0.4) { r.h.stop(0.22); rising = null; return; } const e = smooth(r.t / 0.95); r.h.at.copy(r.off).multiplyScalar(1 - e); local(r.h.at, w.face, me); clipAt(r.h.clip, r.h.t * r.h.clip.fps, W); r.h.at.x -= W.x; r.h.at.z -= W.z; }
  let hip = 0.93;
  function body() { const me = w.me; if (me !== meOf) { meOf = me; meB = bones(me); if (meB) hip = Math.max(0.5, Math.min(1.2, hipOf(meB, me))); dress(me, mine); } }
  // what the hands and legs do, after the walking animation
  w.pose.push((me, dt) => {
    body(); if (!meB) return; const h = w.hold, face = me.rotation.y;
    const mv = w.move; if (rising) risen(dt, me);
    if (chair && h) { if (dt > 0) settle(dt, me); const t = chair.q.table; if (!mv?.clips) { sit(meB, me, face, { feet: chair.q.h > 0.6 ? 0.3 : 0.1, drop: chair.q.h > 0.6 ? 0.12 : 0 }); lay(meB, me, face, chair, t); } else hands(mv, chair, chair.k, face); }
    if (eat && mv) { if (eat.lock) clearTable(eat.m); if (eat.on) bite(me, face, dt); }
    if (held && mv && !trading) {
      const H = held; if (/box|tub/.test(H.m.kind)) both(mv, H.m, face);
      else { const plate = H.m.tool || H.m.kind === 'falafel'; if (plate) { tray(mv, H.m, face, null, 0, 'L'); H.m.group.getWorldPosition(V); }
        if (H.sip > 0) { const L0 = LONG(H.m), a = plate ? 0 : 0.17, z = plate ? 1 : 0.9; H.t = (H.t ?? a) + dt / L0; const r = sip(mv, H.m, { home: plate ? V.clone() : null, carry: plate ? null : handAt(mv, H.m, face, new T.Vector3()), t: H.t, face, left: H.left + 0.25 }); if (r.took && !H.took) { H.took = true; H.m.left(H.left); munch(H.m, me, face); } if (H.t >= z) { H.sip = 0; H.t = undefined; H.took = false; if (H.left <= 0.02 && H.own) { if (H.item?.bag) bag.take(H.item.bag); hud.toast('Sahtain! \u2068صحتين\u2069', 'good'); say('finished', null, H.item); setTimeout(() => held === H && api.carry(null), 500); } } }
        else if (!plate) walkWith(mv, H.m, face); }
    }
    if (sack && mv) { if ((sack.t += dt) > 90 || w.ride || w.flying) drop(); else if (!trading) { mv.hands.L = 'fist'; const p = palmOf(mv.b, 'L'); sack.b.hang(p.at, face, dt); sack.b.group.visible = me.visible; } }
    if (trading) { trading.me(mv, face, dt); if (trading?.over) trading = null; }
    crumbs(dt);
  });
  // the hands on the table, or in the lap when there is none
  function hands(m, c, k, face, busy = '') { if (tabled(c.q)) { lean(m.b.Spine1, face, -0.15 * k); lean(m.b.Neck, face, -0.08 * k); } if (!tabled(c.q) || k <= 0) { for (const s of ['L', 'R']) if (s !== busy) m.hands[s] = null; return; } for (const [s, d] of [['L', 0.17], ['R', -0.19]]) { if (s === 'R' && eat?.on && c === chair) continue; place(c.s, c.q, V, d); V.y += 0.05; V.add(dir(face, -0.17, 0, 0, W)); m.hands[s] = 'flat'; rest(m, V, face, s, k); } }
  // the crunch, and a few crumbs that fall
  const bits = []; let bitM = null; function munch(m, me, face) { if (!m.eat) { noise(0.12, 700, 0.05); return; } for (let i = 0; i < 5; i++) setTimeout(() => noise(0.05, 1500 + Math.random() * 1500, 0.07 - i * 0.01), i * 190); if (m.tool || !w.move?.b.MBottomLip) return; bitM ??= [new T.BoxGeometry(0.005, 0.004, 0.005), new T.MeshStandardMaterial({ color: '#d9b47a', roughness: 1 })]; w.move.b.MBottomLip.getWorldPosition(V); for (let i = 0; i < 6; i++) { const c = new T.Mesh(...bitM); c.position.copy(V).add(dir(face, 0.015, 0, (Math.random() - 0.5) * 0.03, W)); c.scale.setScalar(0.5 + Math.random() * 0.8); scene.add(c); bits.push({ c, y: me.position.y + 0.01, vx: (Math.random() - 0.5) * 0.25, vz: (Math.random() - 0.5) * 0.25, vy: 0, t: 0 }); } }
  function crumbs(dt) { for (let i = bits.length; i--; ) { const q = bits[i], p = q.c.position; q.t += dt; if (q.t > 6) { q.c.removeFromParent(); bits.splice(i, 1); continue; } if (p.y > q.y) { q.vy -= 9.8 * dt; p.x += q.vx * dt; p.y += q.vy * dt; p.z += q.vz * dt; if (p.y < q.y) p.y = q.y; } } }
  /* ---------- hand to hand ---------- */
  let trading = null, sack = null; const drop = () => { sack?.b.free(); sack = null; if (w.move) w.move.hands.L = null; };
  const clink = (k) => (k === 'note' ? noise(0.12, 3800, 0.05) : k === 'bag' ? (noise(0.2, 2600, 0.09), setTimeout(() => noise(0.15, 3400, 0.06), 130)) : noise(0.04, 2300, 0.1));
  // the seller and you: a note goes over, the thing comes back. give: null, 'bag' or [kind, color, item]
  function trade(s, { pay = true, give = null }, then = () => {}) {
    const o = s.owner, m = w.move; const end = () => { if (give === 'bag') { drop(); const b = shopBag(...BAGS[(s.r.seed ?? s.r.id.length) % BAGS.length]); for (const q of b.materials()) lit(q, mine, 0.2); scene.add(b.group); sack = { b, t: 0 }; } else if (give) api.carry(...give); then(); };
    const [a, b] = into(s.r, pos.x, pos.z), d = o ? Math.hypot(a - o.x, b - o.z) : 9; if (trading || !o?.mv || !m || chair || w.hold || held || d > 2.3 || d < 0.5 || s.job) { end(); return; }
    let thing = null; if (give === 'bag') { drop(); thing = shopBag(...BAGS[(s.r.seed ?? s.r.id.length) % BAGS.length]); for (const q of thing.materials()) lit(q, mine, 0.2); } else if (give) { const g = meal(give[0], give[1], mine); g.held(); thing = { group: g.group, eat: g.eat, m: g, put: (h, f) => stand(g.group, h.at.clone().addScaledVector(h.up, -g.grip), h.up, f) }; }
    const X = out(s.r, o.x, o.z), f1 = Math.atan2(X[0] - pos.x, X[1] - pos.z), f0 = w.face; let ft = 0; o.play('idle'); o.dealing = true; o.want = Math.atan2(a - o.x, b - o.z);
    const h = { x: pos.x, y: pos.y, z: pos.z, face: f0, off: () => trading?.stop() }; w.hold = h; const t = (trading = deal({ scene, pay, give: thing, y: s.r.floor + over(s, o), sound: clink, between: (v) => { const p = out(s.r, o.x, o.z), k = 0.5; v.set(pos.x + (p[0] - pos.x) * k, 0, pos.z + (p[1] - pos.z) * k); },
      done: () => { o.dealing = false; if (o.mv) o.mv.hands.L = o.mv.hands.R = null; m.hands.R = m.hands.L = null; if (w.hold === h) w.hold = null; if (trading === t) trading = null; if (thing?.bag) { sack = { b: thing, t: 0 }; then(); } else { thing?.m.free(); if (give) api.carry(...give); then(); } } }));
    t.home = thing?.m ? (v) => { handAt(m, thing.m, w.face, v); return v; } : null; t.turn = (dt) => { ft += dt; h.face = turn(f0, f1, smooth(ft / 0.35)); };
  }
  // how high the hands meet: over whatever stands between the two, a glass case for example
  const RAY = new T.Raycaster(); function over(s, o) { const p = out(s.r, o.x, o.z); let y = 1.12; for (const k of [0.3, 0.42, 0.5, 0.58, 0.7]) { RAY.set(V.set(pos.x + (p[0] - pos.x) * k, s.r.floor + 1.75, pos.z + (p[1] - pos.z) * k), W.set(0, -1, 0)); RAY.far = 1.2; const h = RAY.intersectObject(s.b.inside, true)[0]; if (h) y = Math.max(y, 1.75 - h.distance + 0.13); } return Math.min(1.5, y); }
  const BAGS = [['#efe9dc', '#2f7d5b'], ['#f4f4f2', '#b8332a'], ['#d9c39a', '#5a3a22'], ['#e8eef2', '#2f5f9e']];
  const mouth = (me, b, face, v) => { (b.Head ?? b.Neck).getWorldPosition(v); v.add(dir(face, 0.135, 0, 0)); v.y += 0.015; return v; };
  const wrist = (v, m, face) => { GR.copy(v); v.add(dir(face, -0.05, 0, -0.1)); v.y -= 0.045; return v; }; // from the cup back to the wrist
  function hold(b, m, face, tilt) { b.RHand.getWorldPosition(W); W.add(dir(face, 0.05, 0, 0.1)); m.group.position.copy(W); m.group.position.y += 0.045 - m.grip; m.group.rotation.set(0, face, 0); if (tilt) { m.group.rotation.order = 'YXZ'; m.group.rotation.x = -tilt * 0.75; } }
  const place = (s, q, v, side = -0.12) => { const t = q.table, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), n = Math.max(0.1, Math.hypot(t.x - q.x, t.z - q.z) - 0.2), d = q.h > 0.6 || t.h < 0.5 ? n * 0.95 : Math.min(n, 0.5); const x = q.x + fx * d + fz * side, z = q.z + fz * d - fx * side; const [a, b] = L(s, x, z); return v.set(a, s.r.floor + t.h, b); };
  function lay(b, me, face, c, t) { if (!t || t.h < 0.5) { for (const [s, k] of [['L', 1], ['R', -1]]) if (!(s === 'R' && eat?.on)) { V.copy(me.position); V.y = c.s.r.floor + c.q.h + 0.2; V.add(dir(face, 0.3, 0, k * 0.14, W)); reach(b, s, V, face); } return; } for (const [s, k] of [['L', 0.17], ['R', -0.2]]) if (!(s === 'R' && eat?.on)) { place(c.s, c.q, V, k); V.y += 0.075; V.add(dir(face, -0.12, 0, 0, W)); reach(b, s, V, face); } }
  // one sip or bite: src/shops/eat.js
  function bite(me, face, dt) {
    const e = eat; e.t += dt / LONG(e.m); const t = Math.min(1, e.t), r = sip(w.move, e.m, { home: e.home, t, face, left: e.left });
    if (r.took && !e.took) { e.took = true; e.left -= 0.25; e.m.left(e.left); munch(e.m, me, face); }
    if (e.t >= 1) { e.on = false; e.took = false; e.t = 0; w.move.hands.R = null; if (!e.m.eat) noise(0.04, 2300, 0.07); e.m.lift(false); e.m.group.position.copy(e.home); e.m.group.rotation.set(0, face, 0); if (e.left <= 0.02) { hud.toast('Sahtain! \u2068صحتين\u2069', 'good'); say('finished', chair?.s.r.id, e.item); const m = e.m; eat = null; m.gone = setTimeout(() => m.free(), 2500); plate0 = m; } }
  }

  /* ---------- ordering ---------- */
  const owner = (s) => s.info?.name_owner ?? 'Owner';
  // paid for a table but never sat down: the order is off and the money comes back
  function refund(s) { const i = s.queue; s.queue = null; if (i?.price) wallet.earn(i.price, 'Money back'); }
  function ask(s) {
    const m = s.menu; if (!m?.items || s.asking || quest(s.r.id)) return; s.asking = true; s.owner?.play('talk');
    const done = () => { hud.quiet(); s.asking = false; s.owner?.play(s.b.serve ? 'work' : 'idle'); };
    const price = (i) => (i.price ? `${i.price.toFixed(2)} JD` : 'on the house');
    hud.say({ name: owner(s), ar: m.helloAr, text: m.hello, answers: [...m.items.map((i) => [`${i.en}, ${price(i)}`, () => {
      const pay = () => !i.price || !wallet || wallet.pay(i.price, i.en) !== false;
      if (chair) { done(); if (pay()) { say('order', s.r.id, i); serve(s, i, chair.q); } }
      else if (!m.bring) { done(); if (pay()) { say('order', s.r.id, i); trade(s, { pay: !!i.price, give: [i.kind, i.color, i] }); } }
      else hud.say({ name: owner(s), ar: 'هون ولا سفري؟', text: 'For here, or to go?', answers: [['For here', () => { done(); refund(s); if (pay()) { say('order', s.r.id, i); s.queue = i; const seat = () => hud.toast('Take a seat. It is coming to your table.'); i.price ? trade(s, {}, seat) : seat(); } }], ['To go', () => { done(); if (pay()) { say('order', s.r.id, i); const drink = /cup|mug|tea|glass/.test(i.kind); trade(s, { pay: !!i.price, give: [drink ? 'togo' : 'sandwich', i.color, i] }); } }]] });
    }]), ...(!chair && wants(s.r).length && m.items.length < 6 ? [['I have something to sell', () => { done(); shop(s, 'sell'); }]] : []), ['Nothing, thank you', done]] });
  }
  // the list to buy from and sell to, and what a barber or a laundry does
  function shop(s, tab = null) {
    const k = s.r.kind, m = s.menu ?? {}, extra = []; s.asking = true; s.owner?.play('talk'); let food = null, goods = 0;
    const doit = (en, ar, price, f) => extra.push({ en, ar, price, press: () => { if (wallet.pay(price, en)) { closeTrade(); f(); } } });
    if (k === 'laundry') { doit(`Wash and press what you wear${care.dirt < 0.12 ? ' (it is clean)' : care.dirt > 0.6 ? ' (very dusty)' : ''}`, 'غسيل وكوي', 1.5, () => wash(s)); doit('Quick press only', 'كوي بس', 0.75, () => wash(s, 0.5)); }
    // cars: a new one waits at the kerb outside
    const door = out(s.r, s.r.door, 3), tabs = s.b.work ? [['cut', k === 'salon' ? 'Hair' : 'Hair and beard', () => cuts(k === 'salon').map((c) => ({ ...c, label: c.quick ? 'Do it' : 'Cut', press: () => { if (c.price && !wallet.pay(c.price, c.en)) return; closeTrade(); c.quick ? change(w.me, c.patch).then(fresh) : hair(s, c.patch); } }))]]
      : k === 'clothes' || k === 'jackets' ? [['wear', 'Wear', () => outfits(s.r.seed ?? 3).map((o) => { const price = Math.round(o.price * (1 - care.off)); return { ...o, price, label: 'Wear', press: () => { if (!wallet.pay(price, o.en)) return; closeTrade(); change(w.me, o.patch).then(() => { fresh(); care.washed(); w.look(w.face + Math.PI + 0.4, 0.08, 2.6); hud.toast('Mabrouk! \u2068مبروك\u2069 It looks good on you', 'good'); say('dressed', s.r.id, o.o); }); } }; })]]
      : k !== 'cars' ? [] : [['cars', 'Pay cash', () => s.b.list.map((q) => { const n = carName(q.k), price = priceOf(q.k, q.used); return { en: `${carTitle(q.k, q.used)}, ${tint(q.color)}`, ar: n.ar, price, label: 'Buy', press: () => buyCar(s, q, price, price, door) }; })],
      ['loan', 'Instalments', () => s.b.list.map((q) => { const n = carName(q.k), price = priceOf(q.k, q.used), year = yearOf(q.k, q.used), p = plan(price), no = refuse(price, year); return { en: `${carTitle(q.k, q.used)}, ${tint(q.color)}. ${no || `Pay ${p.down} JD now, then ${p.month} JD after each work shift`}`, ar: n.ar, price: p.down, label: no ? 'No loan' : 'Sign', can: !no && wallet.jd >= p.down, press: () => buyCar(s, q, price, p.down, door, { left: p.left, month: p.month }) }; })],
      ['mine', 'Your cars', () => garage.cars.flatMap((c) => { const n = carName(c.k), left = c.loan?.left ?? 0, back = Math.round((c.price ?? priceOf(c.k) * 0.04) * (c.hurt > 0.5 ? 0.35 : 0.6)) - left; return [{ en: `${c.hurt > 0.3 ? 'Repair' : 'Bring'} your ${n.en}${c.hurt > 0.3 ? ' and bring it here' : ' here'}`, ar: n.ar, price: c.hurt > 0.3 ? 12 : 3, label: 'Bring', press: () => { const p = c.hurt > 0.3 ? 12 : 3; if (wallet.jd < p) return; if (garage.bring(c.id, door)) { wallet.pay(p, n.en); hud.toast('It is outside now', 'good'); } else hud.toast('No free place to park outside', 'bad'); } }, ...(left ? [{ en: `Pay off your ${n.en}. ${c.loan.month} JD a month until then`, ar: 'تسديد القرض', price: left, label: 'Pay off', press: () => { if (wallet.pay(left, n.en)) { delete c.loan; garage.save(); } } }] : []), { en: `Sell your ${n.en}${left ? (back < 0 ? '. You owe more than it is worth' : ', after paying the bank') : ''}`, ar: 'بيع السيارة', price: Math.max(0, back), label: 'Sell', can: back >= 0, press: () => { if (garage.remove(c.id)) wallet.earn(back, n.en); } }]; }), 'You have no car yet.']];
    openTrade(s.r, { tabs, name: owner(s), ar: m.helloAr ?? 'أهلا وسهلا', text: m.hello ?? 'Welcome!', extra, tab, onBuy: (id, g) => { if (g.eat) food = { id, g }; else goods++; say('bought', s.r.id, id); }, done: () => { s.asking = false; s.owner?.play('idle'); const f = food && bag.count(food.id) ? [food.g.eat[0], food.g.eat[1], { en: food.g.en, bag: food.id }] : null; if (goods) trade(s, { give: 'bag' }, () => f && api.carry(...f)); else if (f) trade(s, { give: f }); } });
  }
  // now: what is paid today. loan: what is left for the bank
  function buyCar(s, q, price, now, door, loan) {
    if (wallet.jd < now) return; const c = garage.add(q.k, q.color, door, loan ? { price, loan } : { price }); if (!c) return hud.toast('No free place to park outside. Come back in a moment', 'bad');
    wallet.pay(now, carName(q.k).en); hud.toast('Mabrouk! \u2068مبروك\u2069 Your car is outside. The blue dot on the map shows it', 'good'); say('car bought', s.r.id, q.k);
  }
  bag.on((id, n) => { if (!n && held?.item?.bag === id && held.left > 0.02) api.carry(null); });
  /* ---------- the barber's chair ---------- */
  const noise = (len, f, vol) => { const S = w.sound, C = S?.context; if (!C || !S.on) return; const b = C.createBuffer(1, C.sampleRate * len, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const n = C.createBufferSource(), g = C.createGain(), q = C.createBiquadFilter(); n.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; n.connect(q).connect(g).connect(S.out ?? C.destination); n.start(); };
  // the sheet over the shoulders: open at the back, so the chair doesn't come through it
  const capeShape = () => { const g = new T.LatheGeometry([[0.075, 0.0], [0.13, -0.03], [0.25, -0.12], [0.3, -0.4], [0.36, -0.66], [0.38, -0.72]].map((p) => new T.Vector2(...p)), 34), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.max(p.getZ(i), -0.085)); g.computeVertexNormals(); return g; };
  function hair(s, patch = null) {
    const q = s.b.seats[s.b.work.seat]; if (chair && chair.q !== q) getUp(); s.hair = { t: 0, len: 11, snip: 0, patch }; if (!chair) sitDown(s, q); if (!chair) { s.hair = null; return; }
    const cape = new T.Mesh(capeShape(), new T.MeshStandardMaterial({ color: s.r.kind === 'salon' ? '#3a2a40' : '#e9e6de', roughness: 0.8, side: T.DoubleSide })); lit(cape.material, s.U, 0.2); s.hair.cape = cape; scene.add(cape); if (patch?.cover === 'off') change(w.me, { cover: 'off' }).then(fresh); say('haircut', s.r.id);
  }
  function cutting(s, dt) {
    const h = s.hair, o = s.owner, { stand } = s.b.work; h.t += dt; body(); if (!meB) return;
    (meB.Neck ?? meB.Head).getWorldPosition(V); h.cape.position.copy(V); h.cape.position.y += 0.02; h.cape.rotation.y = w.face; const f = w.face; h.cape.position.addScaledVector(dir(f, 1, 0, 0, W), 0.03); h.cape.scale.set(1.05, 1, 1.25);
    if (o) { o.x += (stand[0] - o.x) * Math.min(1, dt * 3); o.z += (stand[1] - o.z) * Math.min(1, dt * 3); }
    if ((h.snip -= dt) < 0) { h.snip = 0.28 + Math.random() * 0.5; noise(0.05, 5200, 0.12); setTimeout(() => noise(0.04, 6400, 0.1), 90); }
    if (h.patch && h.t > h.len * 0.55) { change(w.me, h.patch).then(fresh); h.patch = null; }
    if (h.t > h.len) { h.cape.removeFromParent(); h.cape.geometry.dispose(); h.cape.material.dispose(); s.hair = null; care.cut(); hud.toast("Na'eeman! \u2068نعيماً\u2069 You look good: shops take 5% off for a while.", 'good'); say('haircut done', s.r.id); }
  }
  /* ---------- the laundry ---------- */
  const washing = [];
  function wash(s, part = 0) {
    const [x, y, z, yaw] = s.b.spin[Math.floor(s.b.spin.length / 2)], g = new T.Group(), C = ['#f4f0e6', '#c9402c', '#33476b', '#e8d9b8', '#7a8a94']; g.position.set(x, y, z); g.rotation.y = yaw; const drum = new T.Group(); g.add(drum);
    for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.SphereGeometry(0.06, 9, 6), new T.MeshStandardMaterial({ color: C[i % 5], roughness: 0.9 })); lit(m.material, s.U, 0.2); m.scale.set(1.2, 0.8, 0.3); const a = i * 2.4, q = 0.045 * Math.sqrt(i); m.position.set(Math.sin(a) * q, Math.cos(a) * q, 0.004); m.rotation.z = a; drum.add(m); }
    s.inside.add(g); washing.push({ s, g, drum, t: 0, len: part ? 5 : 12, part }); hud.toast(part ? 'He is pressing it. One moment.' : 'In the machine. Take a seat, it does not take long.'); say('wash', s.r.id);
  }
  function machines(dt) {
    for (const j of [...washing]) { j.t += dt; j.drum.rotation.z += dt * (4 + 3 * Math.sin(j.t * 0.8)); if (step % 40 === 0 && here === j.s) noise(0.5, 180, 0.05);
      if (j.t > j.len) { washing.splice(washing.indexOf(j), 1); j.g.removeFromParent(); j.g.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); j.part ? care.pressed() : care.washed(); hud.toast(j.part ? 'Pressed. \u2068تفضل\u2069' : 'Clean and pressed! Shops take 5% off while it stays clean.', 'good'); say('washed', j.s.r.id); } }
  }
  // dust on the clothes
  const fresh = () => { shown = -1; dress(w.me, mine); w.city.changed = true; };
  let shown = -1, shownOn = null, look0 = hero.look, lx = pos.x, lz = pos.z; const DUST = new T.Color('#b79a72'), WHITE = new T.Color('#ffffff');
  function dusty() {
    const d = Math.hypot(pos.x - lx, pos.z - lz); lx = pos.x; lz = pos.z; if (d < 3 && !w.flying) care.walked(d); const me = w.me; if (live.size && step % 30 === 0) dress(me, mine); if (hero.look !== look0) { look0 = hero.look; shown = -1; } if (Math.abs(care.dirt - shown) < 0.02 && me === shownOn) return; shown = care.dirt; shownOn = me;
    me.traverse((m) => { if (m.isMesh) for (const q of [m.material].flat()) if (q.map) { if (!q.userData.clean || !q.color.equals(q.userData.dusted)) q.userData.clean = q.color.clone(); q.color.copy(q.userData.clean).multiply(W2.copy(WHITE).lerp(DUST, Math.max(0, shown - 0.1) * 0.45)); q.userData.dusted = q.color.clone(); } });
  }
  const W2 = new T.Color();
  // a free place to stand beside the table, that can be reached from the aisle in a straight line
  const clear = (s, x, z, r = 0.24) => Math.abs(x) < s.r.w / 2 - 0.3 && z < -0.45 && z > -s.r.d + 0.2 && !s.r.solid.some((o) => (o.r ? Math.hypot(x - o.x, z - o.z) < o.r + r : Math.abs(x - o.x) < o.w + r && Math.abs(z - o.z) < o.d + r));
  function spot(s, a, q, t) {
    let best = null;
    for (let i = 0; i < 24; i++) for (const d of [0.62, 0.74, 0.9]) {
      const g = (i / 24) * Math.PI * 2, x = t.x + Math.sin(g) * d, z = t.z + Math.cos(g) * d; if (Math.hypot(x - q.x, z - q.z) < 0.55 || !clear(s, x, z)) continue;
      let ok = true; for (let k = 1; k < 9 && ok; k++) ok = clear(s, x + ((a - x) * k) / 8, z, 0.2); const v = d + Math.abs(x - a) * 0.3 + (ok ? 0 : 5); if (!best || v < best[0]) best = [v, x, z];
    }
    return best ? [best[1], best[2]] : [t.x + (Math.sign(a - t.x) || 1) * 0.78, t.z];
  }
  // the owner makes it, walks to your table, puts it down and goes back
  function serve(s, item, q) {
    const o = s.owner; if (eat) { eat.m.free(); eat = null; } const m = meal(item.kind, item.color, s.U); m.group.visible = false; scene.add(m.group); s.job = { item, q, m, step: 'make', t: o ? 2.6 : 0.5, path: [], back: [] };
    if (!o) return; o.play('work'); const a = s.b.aisle ?? 0, t = q.table, near = spot(s, a, q, t);
    s.job.path = [...(s.b.serve ?? []), [a, near[1]], near]; s.job.back = [...s.job.path].reverse().slice(1).concat([[o.home[0], o.home[1]]]);
  }
  function work(s, dt) {
    const j = s.job, o = s.owner; j.t -= dt;
    const walk = (l) => { if (!l.length) return true; const [x, z] = l[0], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < 0.07) { l.shift(); return !l.length; } o.play('walk'); const v = Math.min(d, 1.25 * dt); const [pa, pb] = into(s.r, pos.x, pos.z); if (!chair && Math.hypot(pa - o.x - (dx / d) * 0.5, pb - o.z - (dz / d) * 0.5) < 0.42) { o.play('idle'); return false; } o.x += (dx / d) * v; o.z += (dz / d) * v; o.yaw = turn(o.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8)); return false; };
    if (j.step === 'make' && j.t < 0) { j.step = 'bring'; j.m.group.visible = true; }
    else if (j.step === 'bring') { if (!o || walk(j.path)) { j.step = 'put'; j.t = 0.9; o?.play('idle'); } }
    else if (j.step === 'put') { if (o) o.yaw = turn(o.yaw, Math.atan2(j.q.table.x - o.x, j.q.table.z - o.z), Math.min(1, dt * 6)); if (j.t < 0) { place(s, j.q, V, j.item.kind === 'glass' || j.item.kind === 'tea' || j.item.kind === 'cup' || j.item.kind === 'mug' ? -0.1 : 0); if (chair?.q === j.q) { eat = { m: j.m, home: V.clone(), left: 1, t: 0, on: false, item: j.item }; j.m.group.position.copy(V); j.m.group.rotation.set(0, s.r.yaw + j.q.yaw, 0); setTable(j.m, s.r.yaw + j.q.yaw, scene); noise(0.04, 2100, 0.08); hud.toast(`${s.menu.bring} \u2068${s.menu.bringAr}\u2069`, 'good'); say('served', s.r.id, j.item); } else { j.m.group.position.copy(V); const m = j.m; setTimeout(() => m.free(), 20000); } j.step = 'back'; j.done = true; } }
    else if (j.step === 'back' && (!o || walk(j.back))) { if (o) o.yaw = o.home[2] ?? 0; o?.play('idle'); s.job = null; return; }
    if (o && !j.done && (j.step === 'bring' || j.step === 'put')) j.carry = true; else { if (j.carry && o?.mv) o.mv.hands.R = null; j.carry = false; }
  }

  /* ---------- every picture ---------- */
  function near() { // the one thing to do here
    if (api.hours && !w.flying) for (const s of live.values()) if (s.r.locked) { const [a, b] = into(s.r, pos.x, pos.z); if (b > 0 && b < 1.5 && Math.abs(a - s.r.door) < 1.1) { const t = clockText(s.next, lang.ar); return { label: `Closed. Opens at ${t}`, press: () => hud.toast(`Closed. Opens at ${t}`) }; } }
    if (trading) return null;
    const s = live.get(rooms.at(pos.x, pos.z)); if (!s || !s.full || w.flying || document.body.classList.contains('talking')) return null;
    if (chair?.q.chair && !s.hair && !s.asking) return { label: `Ask ${owner(s)} for a haircut`, press: () => shop(s) };
    if (chair) { if (eat) return eat.on || eat.lock ? null : { label: eat.m.eat ? 'Take a bite' : 'Take a sip', press: () => { if (eat && !eat.on) { eat.on = true; eat.t = 0; } } }; if (s.job || !s.menu?.bring || quest(s.r.id)) return null; return { label: 'Order', press: () => ask(s) }; }

    const [a, b] = into(s.r, pos.x, pos.z), l = [];
    if (s.owner && !s.job && !quest(s.r.id) && s.menu?.items) { const d = Math.min(Math.hypot(a - s.b.order[0], b - s.b.order[1]), Math.hypot(a - s.owner.x, b - s.owner.z) - 0.6); if (d < 1.15) l.push([d * 0.8, { label: s.menu.bring ? `Order from ${owner(s)}` : `Talk to ${owner(s)}`, press: () => ask(s) }]); }
    else if (s.owner && !s.hair && !quest(s.r.id) && (trades(s.r.kind) || s.b.work || s.b.spin || s.b.cars) && !s.menu?.items) { const d = Math.min(Math.hypot(a - s.b.order[0], b - s.b.order[1]), Math.hypot(a - s.owner.x, b - s.owner.z) - 0.6); if (d < 1.3) l.push([d * 0.7, { label: s.b.work ? `Ask ${owner(s)} for a haircut` : s.b.cars ? 'Buy a car' : `Talk to ${owner(s)}`, press: () => shop(s) }]); }
    else if (s.owner && !quest(s.r.id) && s.menu && !s.menu.items) { const d = Math.hypot(a - s.b.order[0], b - s.b.order[1]); if (d < 1.15) l.push([d, { label: `Talk to ${owner(s)}`, press: () => { s.owner.play('talk'); hud.say({ name: owner(s), ar: s.menu.helloAr, text: s.menu.hello, answers: [['Thank you', () => { hud.quiet(); s.owner.play('idle'); }]] }); } }]); }
    for (const q of s.b.seats ?? []) if (!q.taken && !(q.chair && q !== s.b.seats[s.b.work.seat])) { const d = Math.hypot(a - q.x, b - q.z); if (d < 1.0) l.push([d, { label: 'Sit here', press: () => sitDown(s, q) }]); }
    if (s.guest && s.info?.review) { const d = Math.hypot(a - s.guest.x, b - s.guest.z); if (d < 1.5) l.push([d + 0.35, { label: 'Ask this customer', press: () => { const [n, t] = s.info.review; if (!s.guest.seat) s.guest.play('talk'); hud.say({ name: `A customer: ${'★'.repeat(n)}${'☆'.repeat(5 - n)}`, text: t, answers: [['Thank you', () => { hud.quiet(); if (!s.guest.seat) s.guest.play('idle'); }]] }); } }]); }
    return l.sort((x, y) => x[0] - y[0])[0]?.[1] ?? null;
  }
  function chime() { const S = w.sound, C = S?.context; if (!C || !S.on) return; for (const [f, t] of [[1568, 0], [2093, 0.11]]) { const o = C.createOscillator(), g = C.createGain(), n = C.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(0.05, n + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, n + 0.9); o.connect(g); g.connect(S.out ?? C.destination); o.start(n); o.stop(n + 1); } }
  const FAR = low ? 38 : 70, IN = low ? 16 : 26, MANY = low ? 5 : 12, ROOMS_IN = low ? 2 : 5; let here = null;
  function update(dt) {
    step++; const c = w.cam.position, night = w.time.name, [dc, dp] = DAY[night] ?? DAY.day;
    if (step % 10 === 0 && w.alt < 200 && !w.intro) {
      const l = [...rooms.round(pos.x, pos.z, FAR)].map((r) => [Math.hypot(r.x - pos.x, r.z - pos.z) - (live.has(r.id) ? 5 : 0), r]).sort((p, q) => p[0] - q[0]), keep = new Set(l.slice(0, MANY).map((p) => p[1].id));
      for (const s of live.values()) if (!keep.has(s.r.id) && chair?.s !== s && here !== s && !s.job && !s.hair) close(s);
      const next = l.slice(0, MANY).find((p) => !live.has(p[1].id)); if (next && live.size < MANY) open(next[1]);
      l.slice(0, ROOMS_IN).forEach(([d, r]) => { const s = live.get(r.id); if (s) s.want = d < IN; if (s?.ready && !s.full && d < IN * 0.8) people(s); });
    }
    { let q = null, qd = 1e9; for (const s of live.values()) if (s.gen && s.want) { const d = Math.hypot(s.r.x - pos.x, s.r.z - pos.z); if (d < qd) { qd = d; q = s; } } if (q) go(q, qd < 5 ? 1e4 : low ? 5 : 4); }
    machines(dt); dusty();
    for (const s of live.values()) {
      const r = s.r, [cx, cz] = into(r, c.x, c.z), d = Math.hypot(cx, cz), show = s.ready && d < IN + 6 && (cz > -0.3 || rooms.in(c.x, c.z) === r); shutter(s, dt); const closed = s.down === 1; s.inside.visible = show && !closed; s.dark.visible = !show || closed; s.g.visible = d < 260;
      s.U.rd.value.set(dc).multiplyScalar(dp); if (!show && !s.job) continue;
      if (s.job) work(s, dt); if (s.hair) cutting(s, dt);
      for (const p of s.people) {
        if (p === s.owner && s.hair) { p.yaw = turn(p.yaw, p.home[2] ?? 0, Math.min(1, dt * 5)); p.play('idle'); }
        else if (p === s.owner && !s.job && !s.asking && !p.dealing && !quest(r.id)) { p.t -= dt; if (p.t < 0) { p.t = 5 + Math.random() * 8; p.play(p.act.work && p.now !== 'work' && Math.random() < 0.6 ? 'work' : 'idle'); } const [a, b] = into(r, pos.x, pos.z); if (here === s && Math.hypot(a - p.x, b - p.z) < 3 && p.now !== 'work') p.yaw = turn(p.yaw, Math.atan2(a - p.x, b - p.z), Math.min(1, dt * 3)); else p.yaw = turn(p.yaw, p.home[2] ?? 0, Math.min(1, dt * 3)); }
        if (quest(r.id) && p === s.owner) { const [a, b] = into(r, pos.x, pos.z); p.yaw = turn(p.yaw, Math.atan2(a - p.x, b - p.z), Math.min(1, dt * 4)); p.play('talk'); }
        if (p.dealing) p.yaw = turn(p.yaw, p.want, Math.min(1, dt * 9));
        p.mixer.update(dt); p.root.position.set(p.x, p.seat ? p.seat.h + 0.1 - p.hip : 0, p.z); p.root.rotation.y = p.yaw;
        if (p === s.owner && s.b.sits) { p.root.position.y = 0.55 - p.hip; if (p.b) sit(p.b, worldly(p), r.yaw + p.yaw); }
        if (p.seat && p.b && p.mv?.clips) { const face = r.yaw + p.yaw; p.base ??= p.mv.play(tabled(p.seat) ? 'attable' : 'sit', { fade: 0, loop: true, at: new T.Vector3() }); p.base.at.set(0, -(p.seat.h + 0.1 - p.hip), 0); p.root.updateWorldMatrix(true, true); const c = { s, q: p.seat }, on = p.meal ? guest2(s, p, face, dt) : false; hands2(p.mv, c, face, on); }
        else if (p.seat && p.b) { const face = r.yaw + p.yaw, o = worldly(p); sit(p.b, o, face, { feet: p.seat.h > 0.6 ? 0.3 : 0.1 }); if (p.meal) guest(s, p, o, face, dt); else if (p.seat.table) lay(p.b, o, face, { s, q: p.seat }, p.seat.table); }
        if (p === s.owner && s.hair && p.b && meB) { const o = worldly(p), f = r.yaw + p.yaw, t = s.hair.t; for (const [q, k] of [['L', 1], ['R', -1]]) { (meB.Head ?? meB.Neck).getWorldPosition(V); V.y += 0.1 + 0.045 * Math.sin(t * 2.1 + k); V.add(dir(f, -0.1 + 0.03 * Math.sin(t * 5 + k * 2), 0, k * (0.13 + 0.02 * Math.sin(t * 7)), W)); GR.copy(V); V.add(dir(f, -0.12, 0, k * 0.03, W)); reach(p.b, q, V, f, Math.min(1, t * 1.5, (s.hair.len - t) * 1.5), GR); } }
        if (p === s.owner && s.job?.carry && p.b) { const face = r.yaw + p.yaw; p.root.updateWorldMatrix(true, true); let k = 0, to = null; if (s.job.step === 'put') { to = place(s, s.job.q, new T.Vector3(), s.job.m.eat ? 0 : -0.1); to.y += 0.012; k = smooth(1.15 - s.job.t); } if (p.mv) tray(p.mv, s.job.m, face, to, k); }
        if (p.dealing && trading && p.mv) { p.root.updateWorldMatrix(true, true); trading.seller(p.mv, r.yaw + p.yaw); }
      }
    }
    const id = rooms.at(pos.x, pos.z), now = id ? live.get(id) : null;
    if (now !== here) { if (!now) closeTrade(); if (here) { say('out', here.r.id); refund(here); } here = now; document.body.classList.toggle('inshop', !!here); if (here) { say('in', id); chime(); } }
    const lightOf = here ?? [...live.values()].find((s) => Math.hypot(s.r.x - pos.x, s.r.z - pos.z) < 12); if (lightOf) for (const k of ['rl', 'rc', 'ra', 'rd', 'rm', 'rb']) mine[k].value = lightOf.U[k].value;
    const n = near(); hud.action('shop', n ? { ...n, key: 'KeyE' } : null); hud.action('up', chair && !api.stay && !document.body.classList.contains('talking') ? { label: 'Get up', key: 'KeyX', press: getUp } : null);
    hud.action('hand', held && !n && !/box|tub/.test(held.m.kind) && !(held.sip > 0) && !document.body.classList.contains('talking') ? { label: held.m.eat ? 'Take a bite' : 'Take a sip', key: 'KeyC', press: () => { held.sip = 1; held.left -= 0.25; } } : null);
  }
  // people inside stand in the turned group of the room; sit() and reach() work in the world, so give them a stand-in with the world place
  const ghost = { position: new T.Vector3(), updateWorldMatrix() {} };
  function worldly(p) { p.root.updateWorldMatrix(true, true); p.root.getWorldPosition(ghost.position); return ghost; }
  // guests eat and drink in the same way
  function guest2(s, p, face, dt) { p.t = (p.t ?? 0) + dt; const c = 10.5, t = (p.t % c) / LONG(p.meal), home = place(s, p.seat, new T.Vector3(), -0.1); if (t >= 1) { if (p.sips) { p.sips = false; p.meal.lift(false); } stand(p.meal.group, home, YY, face); return false; } p.sips = true; hands2(p.mv, { s, q: p.seat }, face, false); sip(p.mv, p.meal, { home, t, face, left: 0.6 }); return true; }
  function hands2(m, c, face, on) { if (!on && tabled(c.q)) lean(m.b.Spine1, face, -0.15); if (on || !tabled(c.q)) return; for (const [s, d] of [['L', 0.17], ['R', -0.19]]) { place(c.s, c.q, V, d); V.y += 0.05; V.add(dir(face, -0.17, 0, 0, W)); m.hands[s] = 'flat'; rest(m, V, face, s, 1); } }
  function guest(s, p, o, face, dt) {
    p.t = (p.t ?? 0) + dt; const c = 9, t = (p.t % c) / 2.6, home = place(s, p.seat, new T.Vector3(), -0.1), m = p.meal, q = s.g.worldToLocal(home.clone());
    lay(p.b, o, face, { s, q: p.seat }, p.seat.table); const up = t < 0.2 || t > 0.86 ? 0 : t < 0.42 ? (t - 0.2) / 0.22 : t < 0.62 ? 1 : 1 - (t - 0.62) / 0.24, e = up * up * (3 - 2 * up);
    if (t < 1) { mouth(o, p.b, face, W); V.copy(home); V.y += m.grip; V.lerp(W, e); wrist(V, m, face); reach(p.b, 'R', V, face, Math.min(1, t * 6, (1 - t) * 6), GR); }
    if (!m.eat) m.lift(t > 0.18 && t < 0.88);
    if (t > 0.18 && t < 0.88) { hold(p.b, m, face, m.eat ? 0 : Math.max(0, e - 0.75) * 2.4); s.g.worldToLocal(m.group.position); m.group.rotation.y = p.yaw; } else { m.group.position.copy(q); m.group.rotation.set(0, p.yaw, 0); }
  }
  w.tick.push(update); w.tick.push((dt) => trading?.turn?.(dt));
  // closed for the night: a roller shutter in front, and the door is locked. Who may be open: api.hours, set by src/alive
  let iron = null; const shutM = () => { if (iron) return iron; const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 64); for (const [k, v] of [[0, '#6f7478'], [0.12, '#b9bec1'], [0.5, '#9ba1a5'], [0.88, '#7b8185'], [1, '#55595c']]) l.addColorStop(k, v); g.fillStyle = l; g.fillRect(0, 0, 8, 64); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1, 1); return (iron = new T.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.55 })); };
  function shutter(s, dt) {
    const r = s.r, [on, next] = api.hours ? api.hours(r) : [true, 0], keep = here === s || !!s.job || !!s.hair || chair?.s === s || rooms.in(pos.x, pos.z) === r; s.next = next; const first = s.down === undefined; if (first) s.down = on || keep ? 0 : 1; const to = on || keep ? 0 : 1; r.locked = to === 1;
    if (s.down !== to) { if (!s.rattled) { s.rattled = true; if (Math.hypot(r.x - pos.x, r.z - pos.z) < 30) api.rattle?.(r.x, r.floor + 1, r.z); } s.down += Math.sign(to - s.down) * Math.min(Math.abs(to - s.down), dt / 1.9); w.city.changed = true; } else s.rattled = false;
    if (s.down > 0 && !s.roll) { const g = new T.PlaneGeometry(r.w - 0.5, 2.66, 1, 1).translate(0, -1.33, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 24); s.roll = new T.Mesh(g, shutM()); s.roll.receiveShadow = true; s.roll.position.set(0, 2.66, 0.045); s.g.add(s.roll); s.roll.updateMatrixWorld(); }
    if (s.roll) { s.roll.visible = s.down > 0; s.roll.scale.y = Math.max(0.01, s.down); }
  }
  const api = {
    rooms, live, update, care, bag, shop: (id, tab) => live.get(id) && shop(live.get(id), tab), open: (id) => { const r = rooms.byId.get(id); if (r && !live.has(id)) open(r); const s = live.get(id); if (s?.gen) go(s, 1e4); if (s && !s.full) people(s); return s; }, get: (id) => rooms.get(id), at: () => rooms.at(pos.x, pos.z), on: (f) => heard.push(f), ask: (id) => live.get(id) && ask(live.get(id)),
    stay: false, // true: the player cannot get up (src/opening)
    get seated() { return chair ? chair.s.r.id : null; }, getUp, sit(id, n) { const s = live.get(id); if (s) sitDown(s, s.b.seats[n]); }, serve(id, n) { const s = live.get(id); if (chair) serve(s, s.menu.items[n], chair.q); },
    get eating() { return eat; }, get dealing() { return trading; }, get held() { return held; },
    // something on the table in front of you at once, without the owner walking. left: 1 is four sips or bites
    put(kind, color, item = {}, left = 1) { if (!chair) return null; if (plate0) { clearTimeout(plate0.gone); plate0.free(); plate0 = null; } if (eat) eat.m.free(); const { s, q } = chair, m = meal(kind, color, s.U); scene.add(m.group); place(s, q, V, m.eat ? 0 : -0.1); eat = { m, home: V.clone(), left, t: 0, on: false, item }; m.group.position.copy(V); m.group.rotation.set(0, s.r.yaw + q.yaw, 0); setTable(m, s.r.yaw + q.yaw, scene); return eat; },
    clear() { if (eat) { eat.m.free(); eat = null; } }, get here() { return here; },
    carry(kind, color = '#24120a', item = null) { if (held) { held.m.free(); held = null; if (w.move) { w.move.hands.R = w.move.hands.L = null; w.move.jaw(0); } } if (kind) { const m = meal(kind, color, mine); scene.add(m.group); m.held(); if (m.tool) setTable(m, w.face, scene); held = { m, left: 1, sip: 0, own: !!item, item }; } },
  };
  return (w.shops = api);
}
