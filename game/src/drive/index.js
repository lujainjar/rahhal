// Cars you can use: get in, drive, steal, crash, and the police that comes after you.
// index.html loads this file. It works beside the missions: while a mission runs, nobody steals cars.
//   physics.js  how a car moves        ground.js  streets, walls, other cars    hero.js   the car you sit in, and sitting
//   police.js   stars and chases       carsound.js  engine, siren, horn, crash
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import { CARS_, coloursOf } from '../city/cars.js';
import { fullName } from '../city/showroom.js';
import { boxes } from '../city/city.js';
import { makeGround } from './ground.js';
import { makeHero, sit } from './hero.js';
import { makePolice } from './police.js';
import { makePath } from './path.js';
import { makeCarSound } from './carsound.js';
import '../fuel/index.js'; // gas stations and the tank

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), body = document.body.classList, wrap = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI, soft = (k) => k * k * (3 - 2 * k);
export function start(w) {
  const { geo, city, life, pos, key, low } = w, snd = makeCarSound(w), touch = matchMedia('(pointer:coarse)').matches || low;
  let car = null, act = null, gas = 0, near = null, look = 0, tick = 0, flash = 0, lights = false, busy = false, jacked = 0, buttons = { gas: 0, back: 0, hand: 0, horn: 0 };
  const G = makeGround(w, {
    crash(o, v, x, z, what, q) {
      const d = Math.hypot(x - pos.x, z - pos.z); if (d < 70 && (o.boom ?? 0) < performance.now()) { o.boom = performance.now() + 160; snd.crash(x, o.y + 0.6, z, v); if (v > 5) sparks(x, o.y + 0.55, z, v); }
      if (v > 4) { hero.dent(o, x, z, v); if (q) hero.dent(q, x, z, v); } if (o === car && v > 7 && !low) shake = Math.min(1, v / 22);
      if (v > 9) life.scare(x, z, 14, 6);
      if (o === car && q?.police && v > 3) law.crime('police');
      if (v > 3) tell('crash', o, v);
    },
    traffic(o, q, v) { if (o === car && v > 3) { law.crime('crash', v > 9 ? 3 : 1); angry(q); } },
    parked(o, q, v) { if (o === car && v > 5) law.crime('crash'); if (v > 3 && Math.random() < 0.6) alarm(q, 9); },
    person(o, p, v) { snd.thud(p.x, p.y + 0.5, p.z); voice.react(p.w, 'hit', p); life.scare(p.x, p.z, 22, 9); if (o === car) { law.crime(v > 9 ? 'hard' : 'person'); tell('person', p, v); w.gang?.fight.run(p, v); } },
  }), hero = makeHero(w), path = makePath(w);
  const told = [], tell = (...a) => { for (const f of [...told]) f(...a); }; let shake = 0; const alarms = new Map();
  const alarm = (o, s) => { alarms.set(o, performance.now() + s * 1000); snd.alarm(o); };
  // the driver of a car that was hit
  const angry = (q) => { const e = [...life.people].filter((p) => !p.down).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; if (e && Math.hypot(e.x - q.x, e.z - q.z) < 12) voice.react(e.w, 'hit', e); };

  /* ---------- smoke, sparks and tyre marks ---------- */
  const N = low ? 40 : 110, dots = [], buf = new Float32Array(N * 3), cb = new Float32Array(N * 4), sb = new Float32Array(N), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(buf, 3)); pg.setAttribute('tint', new T.BufferAttribute(cb, 4)); pg.setAttribute('size', new T.BufferAttribute(sb, 1));
  const cloud = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 tint;attribute float size;varying vec4 c;uniform float h;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*h/max(.5,-p.z);}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*(1.-smoothstep(.1,1.,d)));}' })); cloud.frustumCulled = false; w.scene.add(cloud);
  const puff = (x, y, z, vx, vy, vz, life_, size, grow, c, a) => { if (dots.length >= N) dots.shift(); dots.push({ x, y, z, vx, vy, vz, t: 0, L: life_, size, grow, c, a }); };
  const sparks = (x, y, z, v) => { for (let i = 0; i < Math.min(12, v); i++) puff(x, y, z, (Math.random() - 0.5) * 7, 1 + Math.random() * 3.5, (Math.random() - 0.5) * 7, 0.45, 0.05, 0, [3, 1.7, 0.6], 1); };
  const MARKS = low ? 90 : 320, marks = new T.InstancedMesh(new T.PlaneGeometry(0.19, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#08080a', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MARKS), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), U = new T.Vector3(); let mark = 0; marks.count = 0; marks.frustumCulled = false; w.scene.add(marks);
  function trail(o, dt) {
    if (o.air || o.slip < 0.25 || !o.hard) { o.mk = null; } else {
      const si = Math.sin(o.yaw), co = Math.cos(o.yaw), l = [-1, 1].map((s) => { const e = (o.hw - 0.14) * s; return [o.x - si * o.b + co * e, o.z - co * o.b - si * e]; });
      if (!o.mk) o.mk = l; else if (Math.hypot(l[0][0] - o.mk[0][0], l[0][1] - o.mk[0][1]) > 0.45) {
        l.forEach(([x, z], i) => { const [a, b] = o.mk[i], d = Math.hypot(x - a, z - b); if (d < 3) { const ya = o.up ? o.y : geo.foot(a, b), yb = o.up ? o.y : geo.foot(x, z); marks.setMatrixAt(mark, M.compose(V.set((x + a) / 2, (ya + yb) / 2 + 0.025, (z + b) / 2), Q.setFromEuler(E.set(-Math.atan2(yb - ya, d), Math.atan2(x - a, z - b), 0, 'YXZ')), U.set(1, 1, d + 0.06))); mark = (mark + 1) % MARKS; marks.count = Math.max(marks.count, mark || MARKS); } }); marks.instanceMatrix.needsUpdate = true; o.mk = l;
      }
      if ((o.dust = (o.dust ?? 0) - dt) < 0) { o.dust = 0.05; for (const [x, z] of l) puff(x, o.y + 0.15, z, o.vx * 0.15, 0.5, o.vz * 0.15, 1.1, 0.5, 1.5, [0.75, 0.75, 0.76], 0.16 * Math.min(1, o.slip)); }
    }
    if (!o.hard && o.v > 6 && !o.air && (o.dust = (o.dust ?? 0) - dt) < 0) { o.dust = 0.06; puff(o.x - Math.sin(o.yaw) * o.b, o.y + 0.2, o.z - Math.cos(o.yaw) * o.b, 0, 0.6, 0, 1.5, 0.8, 1.8, [0.62, 0.53, 0.4], 0.2); }
    if (o.hurt > 0.55 && (o.fume = (o.fume ?? 0) - dt) < 0) { o.fume = 0.14 - o.hurt * 0.07; const g = o.hurt > 0.85 ? 0.02 : 0.12; puff(o.x + Math.sin(o.yaw) * (o.hl - 0.7), o.y + 0.95, o.z + Math.cos(o.yaw) * (o.hl - 0.7), (Math.random() - 0.5) * 0.4, 1.5, (Math.random() - 0.5) * 0.4, 2, 0.3, 0.8, [g, g, g * 1.04], 0.42); }
  }
  function smoke(dt) {
    for (let i = dots.length; i--; ) { const d = dots[i]; if ((d.t += dt) > d.L) { dots.splice(i, 1); continue; } d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (!d.grow) d.vy -= 9 * dt; }
    for (let i = 0; i < N; i++) { const d = dots[i]; if (!d) { sb[i] = 0; cb[i * 4 + 3] = 0; continue; } buf.set([d.x, d.y, d.z], i * 3); cb.set([...d.c, d.a * (1 - d.t / d.L)], i * 4); sb[i] = d.size + d.grow * d.t; }
    pg.setDrawRange(0, dots.length); for (const k of ['position', 'tint', 'size']) pg.attributes[k].needsUpdate = true; cloud.visible = dots.length > 0; cloud.material.uniforms.h.value = w.renderer.domElement.height;
  }

  /* ---------- police ---------- */
  const me = () => (car ? { x: car.x, y: car.y, z: car.z, vx: car.vx, vz: car.vz, v: car.v, car } : { x: pos.x, y: pos.y, z: pos.z, vx: 0, vz: 0, v: walked, car: null }); let walked = 0, ox = pos.x, oz = pos.z;
  const law = makePolice(w, G, { me, sound: snd, hud, lights: () => lights, lost: () => hud.toast('You lost the police', 'good'), busted, shoot: (m) => w.gang?.fight.shotAt(m) });
  const dark = document.createElement('div'); dark.id = 'dark'; document.body.append(dark);
  async function busted() {
    if (busy) return; busy = true; tell('busted'); hud.action('car', null); hud.banner('Busted', ['The police caught you.', w.jail ? 'You are going to jail.' : car?.bought ? 'Your car stays where it is.' : 'The car goes back to its owner.'], [], true); snd.horn(false); if (car) car.stopped = true;
    await new Promise((r) => setTimeout(r, 2600)); dark.className = 'on'; await new Promise((r) => setTimeout(r, 900));
    const old = car, stars = law.stars; if (car) await out(true); if (old && !old.bought) forget(old); if (old) old.stopped = false; law.clear(); law.remove();
    if (w.jail) { try { await w.jail.enter(stars); } finally { dark.className = ''; hud.unbanner(); busy = false; } return; } // src/fight/jail.js
    // set free on the pavement of a street not far away
    let at = null; for (let n = 0; n < 60 && !at; n++) { const a = Math.random() * 6.28, d = 60 + n * 3, q = life.place(pos.x + Math.sin(a) * d, pos.z + Math.cos(a) * d, (r) => r.pave > 0 && !r.bridge); if (!q) continue; const s = life.spot(q.r, q.s, 1, q.r.w / 2 + q.r.pave * 0.6, {}), [x, z] = city.push(s.x, s.z, 0.4); if (Math.hypot(x - s.x, z - s.z) < 0.8 && !geo.inside(x, z)) at = [x, z, Math.atan2(s.tx, s.tz)]; }
    if (at) await w.go(...at); await new Promise((r) => setTimeout(r, 500)); dark.className = ''; hud.unbanner(); hud.toast('The police let you go. Behave!', ''); busy = false;
  }
  const forget = (o) => { if (hero.car === o) hero.show(null); const i = life.extra.indexOf(o); if (i >= 0) life.extra.splice(i, 1); snd.alarm(o, false); alarms.delete(o); };

  // what a car is called on the screen: taxis and police cars by what they are, all others by maker and model
  const title = (k) => (CARS_[k].color ? { en: CARS_[k].name, ar: CARS_[k].ar } : fullName(k));

  /* ---------- in and out ---------- */
  const doorOf = (o, d = 0.62) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), e = o.hw + d; return [o.x + c * e + s * 0.35, o.z - s * e + c * 0.35]; };
  function find() { // the car next to you
    let best = null, bd = 1.35; const see = (o, how) => { if (Math.abs(o.y - pos.y) > 1.6) return; const dx = pos.x - o.x, dz = pos.z - o.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw), f = Math.max(0, Math.abs(dx * s + dz * c) - o.hl), l = Math.max(0, Math.abs(dx * c - dz * s) - o.hw), d = Math.hypot(f, l) + (f > 0 ? 0.3 : 0); if (d < bd) { bd = d; best = { o, how }; } };
    for (const q of city.parkedNear(pos.x, pos.z, 8)) see(q, 'parked'); for (const c of life.cars) if (c.v < 3.2) see(c, 'driver'); for (const o of life.extra) if (o.v < 2 && o.hurt < 1) see(o, o.driver || bots.has(o) ? 'driver' : o.police ? 'police' : o.own ? 'own' : 'free');
    return best;
  }
  async function getIn(pick, mission) {
    if (busy || car || !pick || (w.mission && !mission && !pick.o.own && !pick.o.free)) return; busy = true; hud.action('car', null); const { how } = pick; let o = pick.o;
    try {
      if (how === 'parked') { const g = hero.load(o.k); o = G.loosen(o, true); if (!o) return; o.driver = false; await g; } else if (!(life.extra.includes(o))) { const g = hero.load(o.k); if (o.v > 3.2 || !life.cars.includes(o)) return; o = G.loosen(o, false); o.vx = o.vz = 0; await g; }
      bots.delete(o); if (how === 'police') { law.stole(o); o.wasPolice = true; }
      o.off = true; await hero.show(o); const [dx, dz] = doorOf(o), [px, pz] = city.push(dx, dz, 0.3), left = Math.hypot(px - dx, pz - dz) < 0.35;
      act = { o, t: 0, how, left, from: [pos.x, pos.y, pos.z, w.face], to: [dx, dz], stage: 0, break: how === 'parked' ? 1.3 : 0 }; car = o; o.mine = true; w.setRide(ride, 6.4); w.look(w.yaw, 0.16, w.dist); body.add('incar');
    } finally { busy = false; }
  }
  // the seconds between the pavement and the seat
  function boarding(dt) {
    const a = act, o = a.o; a.t += dt; const T0 = 0.35, T1 = T0 + a.break, T2 = T1 + 0.4, T3 = T2 + 0.75, T4 = T3 + 0.45, m = hero.model;
    if (a.t > T0 && a.stage === 0) { a.stage = 1; if (a.how === 'driver') { const [x, z] = doorOf(o, 1.1), p = life.step_out(x, z); if (p) { p.yaw = o.yaw + Math.PI / 2; p.flee = { x: o.x, z: o.z, t: 10 }; voice.react(p.w, 'theft', p); } o.driver = false; life.scare(o.x, o.z, 13, 6); law.crime('driver'); } }
    if (a.t > T1 && a.stage === 1) { a.stage = 2; snd.thud(o.x, o.y + 0.8, o.z); if (a.how === 'parked') { alarm(o, 8); const saw = life.people.filter((p) => !p.down && Math.hypot(p.x - o.x, p.z - o.z) < 28)[0]; if (saw) { voice.react(saw.w, 'theft', saw); law.crime('parked'); life.scare(o.x, o.z, 9, 5); } else hud.toast('Nobody saw you', 'good'); } if (a.how === 'police') law.crime('policeCar'); }
    m.door.rotation.y = -1.12 * (a.left ? soft(clamp((a.t - T1) / 0.4, 0, 1)) * (1 - soft(clamp((a.t - T3) / 0.4, 0, 1))) : 0);
    a.k = soft(clamp((a.t - T2) / 0.75, 0, 1)); a.w = soft(clamp(a.t / T0, 0, 1));
    if (a.t > T4) { act = null; m.door.rotation.y = 0; snd.thud(o.x, o.y + 0.6, o.z); o.off = false; o.own = true; o.sleep = 0; const S = CARS_[o.k], N = title(o.k); hud.speed(0, { name: `${N.en} · ${N.ar}`, max: S.top }); hud.follow(() => ({ x: o.x, z: o.z, face: o.yaw })); keys(true); padButtons(true); tell('enter', o, a.how); }
  }
  async function out(now = false) {
    const o = car; if (!o || act && !now) return; if (!now && (o.v > 2.5 || o.up)) { hud.toast(o.up ? 'Not on the bridge' : 'Stop the car first', 'bad'); return; }
    let [x, z] = doorOf(o); const okay = (a, b) => { const [c, d] = city.push(a, b, 0.3); return Math.hypot(c - a, d - b) < 0.3 && Math.abs(geo.foot(a, b, o.y) - o.y) < 1 && !geo.inside(a, b); };
    if (!okay(x, z)) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); for (const [f, l] of [[0, -(o.hw + 0.62)], [o.hl + 0.6, 0], [-o.hl - 0.6, 0], [0, o.hw + 1.2], [0, -(o.hw + 1.2)]]) { const a = o.x + s * f + c * l, b = o.z + c * f - s * l; if (okay(a, b)) { x = a; z = b; break; } } }
    act = null; car = null; o.mine = false; o.off = true; o.left = performance.now(); snd.drive(null); snd.horn(false); hud.speed(null); hud.follow(null); w.setRide(null, 3.6); w.place(x, z, o.yaw + Math.PI / 2); body.remove('incar'); keys(false); padButtons(false); lights = false; tell('leave', o); if (!now) { snd.thud(o.x, o.y + 0.6, o.z); if (hero.model) { hero.model.door.rotation.y = -0.9; o.close = 0.9; } }
  }

  /* ---------- cars that follow points ---------- */
  function robot(o, b, dt) {
    const { P } = b; while (Math.hypot(P[b.i][0] - o.x, P[b.i][1] - o.z) < 5 + o.v * 0.3 || (b.i + 1 < P.length && (o.x - P[b.i][0]) * (P[b.i + 1][0] - P[b.i][0]) + (o.z - P[b.i][1]) * (P[b.i + 1][1] - P[b.i][1]) > 0 && Math.hypot(P[b.i][0] - o.x, P[b.i][1] - o.z) < 14)) { if (b.i + 1 < P.length) b.i++; else if (b.loop) b.i = 0; else { bots.delete(o); o.off = true; b.done?.(o); return { gas: 0, steer: 0, hand: 1 }; } }
    if (b.back > 0) { b.back -= dt; return { gas: -0.8, steer: b.side, hand: 0 }; }
    const q = P[b.i], p = P[b.i - 1] ?? [o.x, o.z], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = clamp(((o.x - p[0]) * (q[0] - p[0]) + (o.z - p[1]) * (q[1] - p[1])) / l + 7 + o.v * 0.45, 0, l), tx = p[0] + ((q[0] - p[0]) * s) / l, tz = p[1] + ((q[1] - p[1]) * s) / l; let a = wrap(Math.atan2(tx - o.x, tz - o.z) - o.yaw), want = b.speed;
    let x = o.x, z = o.z, h = o.yaw, run = 0; for (let i = b.i; i < P.length && run < 50; i++) { const e = Math.hypot(P[i][0] - x, P[i][1] - z); if (e < 1) continue; const g = Math.atan2(P[i][0] - x, P[i][1] - z), t = Math.abs(wrap(g - h)); want = Math.min(want, Math.sqrt(clamp(32 / (t * t + 0.02), 16, 1400) + 11 * run)); run += e; x = P[i][0]; z = P[i][1]; h = g; }
    if ((b.see -= dt) < 0) { b.see = 0.09; const c = G.clear(o, a, 10 + o.v); b.off = wrap(c[0] - a); b.free = c[1]; } if (Math.abs(a) < 1.5) { a += b.off; want = Math.min(want, 2.5 + Math.sqrt(b.free * 9)); }
    if (o.v < 0.8) { if ((b.stuck += dt) > 1.4) { b.stuck = 0; b.back = 1.1; b.side = a > 0 ? -1 : 1; } } else b.stuck = 0;
    return { gas: clamp((want - o.u) * 0.5, -1, 1), steer: clamp(a * 2.4, -1, 1), hand: 0 };
  }

  /* ---------- driving ---------- */
  function ride(dt, f, r) {
    const o = car; if (!o) return { x: pos.x, y: pos.y, z: pos.z, face: w.face, v: 0 };
    if (act) boarding(dt); else {
      if (touch && Math.abs(f) < 0.6) f = 0; f = clamp(f + buttons.gas - buttons.back, -1, 1); const stop = o.stopped || busy;
      gas = stop ? 0 : f; o.sleep = 0; const dry = w.fuel?.use(o, dt, gas) === false; if (dry) gas = 0; // no fuel, no engine: src/fuel
      G.move(o, dt, bots.has(o) && !stop ? robot(o, bots.get(o), dt) : { gas: stop ? (o.u > 0.5 ? -1 : 0) : f, steer: stop ? 0 : clamp(-r, -1, 1), hand: stop || key.Space || buttons.hand ? 1 : 0, off: o.hurt >= 1 || dry });
      if (o.hurt >= 1 && !o.told) { o.told = true; tell('wrecked', o); hud.toast('The engine is broken. Find another car', 'bad'); }
      snd.drive(dry ? null : o, gas); snd.horn(!!(key.KeyH || buttons.horn), /van|pickup|offroad/.test(o.k)); hud.speed(o.u * 3.6); if (key.KeyH || buttons.horn) for (const p of life.people) if (!p.flee && !p.down && Math.hypot(p.x - o.x, p.z - o.z) < 9 && (p.x - o.x) * Math.sin(o.yaw) + (p.z - o.z) * Math.cos(o.yaw) > 0) p.flee = { x: o.x, z: o.z, t: 1.6 };
      if (o.v > 11) { if ((tick -= dt) < 0) { tick = 0.4; const s = Math.sin(o.yaw), c = Math.cos(o.yaw); for (const p of life.people) { const dx = p.x - o.x, dz = p.z - o.z, a = dx * s + dz * c, b = Math.abs(dx * c - dz * s); if (!p.flee && !p.down && a > 0 && a < o.v * 1.3 && b < 2.2 && Math.random() < 0.75) p.flee = { x: o.x + s * a, z: o.z + c * a, t: 2, v: 4.6 }; } } } // people jump out of the way
    }
    hero.update(dt); shake *= Math.exp(-dt * 7); const j = shake > 0.02 ? (Math.random() - 0.5) * shake * 0.25 : 0;
    return { x: o.x, y: o.y + j, z: o.z, face: o.yaw, v: o.v, look: act ? undefined : o.u < -2.5 ? o.yaw + Math.PI : o.v > 1.5 ? o.yaw : undefined };
  }
  const S0 = new T.Vector3(), HQ = new T.Quaternion();
  ride.pose = (m) => { // the player: walks to the door, sits down, holds the wheel
    const o = car, g = hero.model; if (!o || !g || hero.car !== o) return; if (!act) { m.position.set(o.x, o.y, o.z); sit(m, g, o); return; }
    const a = act, k = a.k ?? 0, u = a.w ?? 0, [fx, fy, fz, ff] = a.from, x = fx + (a.to[0] - fx) * u, z = fz + (a.to[1] - fz) * u, face = ff + wrap(o.yaw - 0.25 - ff) * u; S0.set(x, fy + (geo.foot(x, z) - fy) * u, z);
    if (k <= 0) { m.position.copy(S0); m.rotation.set(0, face, 0); return; } HQ.setFromAxisAngle(U.set(0, 1, 0), face); m.position.set(o.x, o.y, o.z); sit(m, g, o, k); if (k < 1) { m.position.lerpVectors(S0, m.position, k); m.quaternion.slerpQuaternions(HQ, m.quaternion, k); }
  };
  Object.defineProperty(ride, 'hide', { get: () => false });

  /* ---------- every picture ---------- */
  w.each.push((dt) => {
    if (window.indoors) return; walked += (Math.hypot(pos.x - ox, pos.z - oz) / dt - walked) * Math.min(1, dt * 8); if (walked > 30) walked = 0; ox = pos.x; oz = pos.z;
    for (const o of [...life.extra]) {
      const d = Math.hypot(o.x - pos.x, o.z - pos.z); if (d < 60) trail(o, dt); if (o === car || o.police) continue; o.age = (o.age ?? 0) + dt;
      const b = bots.get(o); if (b) G.move(o, dt, o.hurt < 1 ? robot(o, b, dt) : { gas: 0, steer: 0, hand: 1, off: true }); else if (d < 130) G.move(o, dt, { gas: 0, steer: 0, hand: 0, off: true });
      if (hero.car === o) { if (o.close > 0) { o.close = Math.max(0, o.close - dt * 1.4); hero.model.door.rotation.y = -Math.min(0.9, o.close * 1.4); if (!o.close) snd.thud(o.x, o.y + 0.6, o.z); } hero.update(dt); if (d > 45) hero.show(null); }
      if (o.driver && !bots.has(o) && o.v < 0.1 && o.age > 3) { o.driver = false; if (d < 90) { const [x, z] = doorOf(o, 0.9), p = life.step_out(x, z); if (p) { p.yaw = o.yaw; p.flee = { x: o.x, z: o.z, t: 5, v: 1.5 }; if (d < 35) voice.react(p.w, 'hit', p); } } }
      if (o.keep || o.bought) continue;
      if (d > (o.own ? 420 : 170) || (!o.own && life.extra.length > (low ? 9 : 24) && d > 50 && o.age > 20)) forget(o);
    }
    for (const [o, t] of alarms) if (performance.now() > t || o === car && !act && o.age > 6) { snd.alarm(o, false); alarms.delete(o); o.brake = false; } else if (o !== car) o.brake = (performance.now() % 700) < 350;
    law.update(dt); smoke(dt); if (!act) path.update(dt, w.buses?.riding ? null : car);
    if ((look -= dt) < 0) { look = 0.12; near = car || busy || w.flying || w.buses?.riding || window.indoors ? null : find(); if (near && w.mission && !near.o.own && !near.o.free) near = null;
      if (near) { const n = CARS_[near.o.k].color ? CARS_[near.o.k].name.toLowerCase() : title(near.o.k).en, label = near.o.bought ? `Drive your ${n}` : near.how === 'own' ? `Drive the ${n}` : near.how === 'driver' ? `Take the ${n} from its driver` : near.how === 'free' ? `Get in the ${n}` : `Steal the ${n}`; hud.action('car', { label, key: 'KeyG', press: () => getIn(near) }); }
      else if (car && !act && !busy) hud.action('car', car.v < 2.5 ? { label: 'Get out', key: 'KeyG', press: () => out() } : null); else hud.action('car', null); }
  });
  addEventListener('keydown', (e) => { if (e.code === 'KeyL' && car?.wasPolice && !e.repeat && !e.ctrlKey) lights = !lights; });
  // the phone: the round pad steers, the buttons do the rest
  function padButtons(on) { if (!touch) return; for (const [id, label, k] of [['gas', 'Gas', 'gas'], ['back', 'Brake', 'back'], ['hand', 'Slide', 'hand'], ['horn', 'Horn', 'horn']]) hud.action('drive-' + id, on ? { label, key: 'none-' + id, round: true, press: () => (buttons[k] = 1), release: () => (buttons[k] = 0) } : null); if (!on) buttons = { gas: 0, back: 0, hand: 0, horn: 0 }; }
  const list = document.getElementById('keys'), walk = list?.innerHTML; // the row of keys at the bottom left
  function keys(on) { if (!list) return; list.innerHTML = on ? '<li><kbd>W</kbd><kbd>S</kbd> Gas, brake</li><li><kbd>A</kbd><kbd>D</kbd> Steer</li><li><kbd>Space</kbd> Handbrake</li><li><kbd>H</kbd> Horn</li><li><kbd>G</kbd> Get out</li>' : walk; body.remove('quiet'); clearTimeout(flash); flash = setTimeout(() => body.add('quiet'), 14000); }
  // for the missions, on window.world.drive. A Body is a car, see physics.js
  city.standing = () => life.extra.filter((o) => o.v < 1 && o !== car);
  // a car that is put somewhere: what was parked or drove there is gone, so two cars never stand in each other
  const only = (o) => { for (const q of city.parkedNear(o.x, o.z, 8)) if (Math.abs(q.y - o.y) < 2 && boxes(o, q, 0.25)) city.takeCar(q); for (const q of [...life.cars]) if (Math.hypot(q.x - o.x, q.z - o.z) < 7 && Math.abs(q.y - o.y) < 2) life.take(q); return o; };
  const bots = new Map(), api = {
    // a parked, empty car that belongs to nobody
    spawn(kind, { x, z, yaw = 0, color = '#c3c6c8' }) { const o = G.body(kind, { x, z, y: geo.foot(x, z), yaw, color }); o.driver = false; o.free = o.keep = true; only(o); life.extra.push(o); return o; },
    // a car the player has bought: it is theirs, no police, and it stays where they leave it, also after an arrest.
    // kinds, makers and prices are in src/city/showroom.js. plate: 0 to 239, leave it out for a new one. The caller takes the money.
    buy(kind, { x, z, yaw = 0, color = coloursOf(kind)[0], plate }) { const o = G.body(kind, { x, z, y: geo.foot(x, z), yaw, color, plate }); o.driver = false; o.own = o.bought = true; only(o); life.extra.push(o); return o; },
    get bought() { return life.extra.filter((o) => o.bought).map(({ k, x, z, yaw, color, plate }) => ({ kind: k, x, z, yaw, color, plate })); }, // to save the game: give each one to buy() again
    async enter(o) { if (car) await out(true); if (!life.extra.includes(o)) return false; busy = false; await getIn({ o, how: 'free' }, true); if (!car) return false; if (act) { act.t = 9; boarding(0.01); } return true; },
    async leave() { await out(true); },
    remove(o) { bots.delete(o); if (o === car) out(true); forget(o); },
    on(f) { told.push(f); return () => told.splice(told.indexOf(f), 1); }, // f(what, a, b): enter, leave, crash, person, busted, wrecked
    // o drives by itself along points [[x, z], ...] at speed (metres a second); loop: again and again. null points: it stops
    bot(o, points, speed = 14, { loop = false, done } = {}) { if (!points) { bots.delete(o); o.off = true; return; } bots.set(o, { P: points, i: 0, speed, loop, done, see: 0, off: 0, free: 30, stuck: 0, back: 0 }); o.keep = true; o.off = false; },
    pace(o, v) { const b = bots.get(o); if (b) b.speed = v; }, // a new speed for a car that follows points
    route: (x, z, tx, tz) => law.route(x, z, tx, tz), // the way over the streets, for bot()
    get car() { return car; }, get act() { return act; }, path, G, hero, law, getIn, out, find, snd, get near() { return near; } }; w.drive = api; w.police = { get stars() { return law.stars; }, set: law.set }; return api;
}
const wait = setInterval(() => { if (window.world?.each) { clearInterval(wait); start(window.world); } }, 100);
