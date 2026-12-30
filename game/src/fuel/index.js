// Gas stations and fuel. Drive to a pump, stop, press E, pay, and the tank fills.
//   where they stand     public/city/fuel.json, made by tools/fuel-1-places.py and tools/fuel-2-pads.mjs
//   prices               content/fuel.json        tanks and how much cars use: tank.js        how a station looks: shape.js
//   world.fuel.left(car)   litres in a car         world.fuel.set(car, litres)      world.fuel.stations   every station
//   world.fuel.use(car, dt, gas)   called by src/drive for the car you sit in. false: the tank is empty
// While a mission runs the tank never runs dry, so no mission can fail because of fuel.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hud } from '../ui/hud.js';
import { wallet } from '../game/wallet.js';
import { SLAB } from '../city/geo.js';
import { BRANDS } from './brands.js';
import { buildStation, night, pumpsOf, solids, wallsOf } from './shape.js';
import { CALL, NAME, PRICE, burn, first, offers, tankOf } from './tank.js';
import './style.css';

const el = (id, parent, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; parent.append(e); return e; };
export function startFuel(w) {
  const { geo, scene, pos, low } = w, FAR = low ? 260 : 480, live = new Map(), stations = geo.pads.map((q) => ({ ...q, pad: q, name: BRANDS[q.brand] })), near = [];
  const out = (q, x, z) => [q.x + x * q.c + z * q.s, q.z - x * q.s + z * q.c], into = (q, x, z) => { const a = x - q.x, b = z - q.z; return [a * q.c - b * q.s, a * q.s + b * q.c]; };
  for (const q of geo.pads) for (const [x, z, a, b] of [...solids(q), ...wallsOf(q)]) { const o = geo.block([[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => out(q, x + u, z + v))); o.floors = 0.1; } // nobody walks or drives through them
  const gauge = el('tank', document.getElementById('speed'), '<span><i></i></span><u></u>'), pump = el('pump', document.getElementById('hud'), '<b></b><span></span>'); pump.hidden = true; gauge.title = 'Fuel';
  gauge.parentNode.insertBefore(gauge, gauge.previousElementSibling); // hud.js writes the car's name in the last part
  let job = null, talk = null, warned = null, tick = 0, wasNight = null, shown = '';

  const left = (o) => (o.fuel ??= first(o));
  const api = {
    stations, live, PRICE, left, get job() { return job; }, get talking() { return !!talk; },
    set(o, n) { o.fuel = Math.max(0, Math.min(tankOf(o.k).size, n)); },
    use(o, dt, gas) {
      const n = left(o) - (o.v > 0.3 || gas ? burn(o.k, o.v, gas, dt) : 0); o.fuel = Math.max(w.mission ? Math.min(left(o), 2) : 0, n); const S = tankOf(o.k), f = o.fuel / S.size;
      const t = `${o.fuel < 10 ? o.fuel.toFixed(1) : Math.round(o.fuel)} ${S.unit}`; if (t !== shown) { shown = t; gauge.querySelector('i').style.transform = `scaleX(${f.toFixed(2)})`; gauge.lastChild.textContent = t; gauge.classList.toggle('low', f < 0.15); }
      if (f < 0.15 && warned !== o) { warned = o; hud.toast('Fuel is low. The nearest gas station is on the map', 'bad'); } else if (f > 0.2 && warned === o) warned = null;
      return o.fuel > 0;
    },
    // the pump next to a car: { q, x, z }
    pumpAt(o) { const k = geo.pad(o.x, o.z); if (!k) return null; let best = null; for (const [x, z] of pumpsOf(k.q)) { const d = Math.abs(k.b - z); if (d > 0.9 && d < 3.7 && Math.abs(k.a - x) < 4 && (!best || Math.abs(k.a - x) + d < best.d)) best = { q: k.q, x, z, d: Math.abs(k.a - x) + d }; } return best; },
    nearest(x, z) { let b = null; for (const s of stations) { const d = Math.hypot(s.x - x, s.z - z); if (!b || d < b.d) b = { s, d }; } return b; },
    ask, fill,
  };
  w.fuel = api;

  /* ---------- the man at the pump ---------- */
  const man = { root: null, at: null, act: {}, now: null, face: 0 }; let asked = false;
  function call() { if (asked) return; asked = true; new GLTFLoader().loadAsync(`${w.base}people/faris-cashier.glb`).then((g) => { man.root = g.scene; g.scene.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); man.mixer = new T.AnimationMixer(g.scene); man.act = Object.fromEntries(g.animations.map((a) => [a.name.toLowerCase(), man.mixer.clipAction(a)])); play('idle'); }).catch((e) => console.warn('fuel: no attendant', e)); }
  const play = (n) => { if (!man.act[n]) n = 'idle'; if (man.now === n) return; man.act[man.now]?.fadeOut(0.25); man.act[n]?.reset().fadeIn(man.now ? 0.25 : 0).play(); man.now = n; };
  function attend(dt) {
    const c = w.drive?.car, s = near[0]; if (!s || s.d > 90) { if (man.root?.parent) scene.remove(man.root); man.at = null; return; } call(); if (!man.root) return;
    const q = s.q, p = c && api.pumpAt(c), d = p ? -p.z : q.islands[0], x = q.pumps.length > 1 ? (p ? p.x - Math.sign(p.x) * 1.1 : -0.4) : 1.25, key = `${q.id}|${d}|${x}`; // he stands on the strip between the pumps, where no car can hit him
    if (man.at !== key) { man.at = key; const [X, Z] = out(q, x, -d); man.root.position.set(X, geo.padY(q, x) + SLAB + 0.155, Z); if (!man.root.parent) { scene.add(man.root); man.face = q.yaw; } }
    const want = s.d < 25 ? Math.atan2(pos.x - man.root.position.x, pos.z - man.root.position.z) : q.yaw; man.face += Math.atan2(Math.sin(want - man.face), Math.cos(want - man.face)) * Math.min(1, dt * 4); man.root.rotation.y = man.face; play(talk ? 'talk' : 'idle'); man.mixer.update(dt);
  }

  /* ---------- filling up ---------- */
  const amount = (n, u) => `${n.toFixed(1)} ${u}`;
  function quiet() { if (!talk) return; talk = null; hud.quiet(); }
  function ask(o) {
    if (job || talk) return; const S = tankOf(o.k), jd = wallet.jd, l = offers(o.k, left(o), jd);
    if (S.size - left(o) < 0.5) { hud.toast(S.kind === 'power' ? 'The battery is full' : 'The tank is full', 'good'); return; }
    if (!l.length) { hud.toast(`You have ${jd} JD. ${NAME[S.kind]} costs ${PRICE[S.kind]} JD a ${S.unit === 'L' ? 'litre' : 'kWh'}`, 'bad'); return; }
    talk = o; hud.action('fuel', null);
    hud.say({ name: 'Station attendant', ar: S.kind === 'power' ? 'أهلا! نشحنها؟' : 'أهلا! تفويل ولا بكم؟', text: S.kind === 'power' ? 'Welcome! Shall I plug it in?' : 'Welcome! Full, or for how much?', answers: [...l.map((f) => [`${f.full ? 'Full' : `For ${f.jd} JD`}, ${NAME[f.kind]}: ${amount(f.much, S.unit)}${f.full ? `, ${f.jd.toFixed(2)} JD` : ''}`, () => { quiet(); fill(o, f); }]), ['Not now', () => { quiet(); o.noask = performance.now() + 4000; }]] });
  }
  function fill(o, f) {
    if (job || !wallet.pay(f.jd, `${amount(f.much, tankOf(o.k).unit)} ${NAME[f.kind]}`)) return false;
    job = { o, f, t: 0, T: 2.5 + f.much * 0.12, from: left(o) }; o.stopped = true; pump.hidden = false; return true;
  }
  function filling(dt) {
    const { o, f, T: L, from } = job; job.t += dt; const k = Math.min(1, job.t / L), S = tankOf(o.k); api.set(o, from + f.much * k);
    pump.firstChild.textContent = `${(f.jd * k).toFixed(2)} JD`; pump.lastChild.textContent = `${amount(f.much * k, S.unit)} · ${NAME[f.kind]}`;
    if (k < 1 && w.drive.car === o) return; api.set(o, from + f.much); o.stopped = false; job = null; o.noask = performance.now() + 6000; setTimeout(() => (pump.hidden = true), 1500); hud.toast(S.kind === 'power' ? 'Charged. Drive safely' : 'Filled up. Drive safely', 'good');
  }
  // empty on the road: somebody brings a little
  function rescue(o) {
    const S = tankOf(o.k), jd = Math.round((CALL.much * PRICE[S.kind] + CALL.fee) * 100) / 100, label = `Call for ${CALL.much} ${S.unit}, ${jd.toFixed(2)} JD`;
    hud.action('fuel', { label, key: 'KeyE', press: () => { hud.action('fuel', null); fill(o, { kind: S.kind, much: CALL.much, jd }); } });
  }

  /* ---------- every picture ---------- */
  let mine = null;
  w.each.push((dt) => {
    const c = w.drive?.act ? null : w.drive?.car ?? null; if (job) filling(dt); if (mine !== c) { mine = c; shown = ''; hud.action('fuel', null); if (talk) quiet(); }
    if (talk && talk.v > 1) quiet(); attend(dt);
    if ((tick -= dt) > 0) return; tick = 0.2; const P = w.flying ? w.fp : pos; near.length = 0;
    for (const q of geo.pads) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < FAR) near.push({ q, d }); } near.sort((a, b) => a.d - b.d);
    // build one at a time; the far ones go
    for (const { q } of near) if (!live.has(q.id)) { const R = geo.meta.region, r = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `${Math.floor((q.x + a * 45) / R)},${Math.floor((q.z + b * 45) / R)}`); live.set(q.id, null); Promise.all(r.map((k) => geo.region(...k.split(',').map(Number)))).then(() => { if (live.get(q.id) !== null) return; const g = buildStation(q, geo, low); live.set(q.id, g); scene.add(g); wasNight = null; w.city.changed = true; }).catch((e) => console.warn('station', q.id, e)); break; }
    for (const [id, g] of live) if (g && !near.some((s) => s.q.id === id) && Math.hypot(geo.pads[id].x - P.x, geo.pads[id].z - P.z) > FAR + 60) { scene.remove(g); g.traverse((m) => m.geometry?.dispose()); live.delete(id); }
    const n = w.time?.name === 'night'; if (n !== wasNight) { wasNight = n; night(n); }
    // on the round map: those close by, and the nearest one always when the tank is low
    const lowTank = c && left(c) / tankOf(c.k).size < 0.15 ? api.nearest(pos.x, pos.z)?.s.id : null; for (const s of stations) { const d = Math.hypot(s.x - pos.x, s.z - pos.z), on = d < 900 || s.id === lowTank; if (on !== !!s.on || (s.id === lowTank) !== !!s.rim) { s.on = on; s.rim = s.id === lowTank; const [x, z] = out(s, 0, -7); hud.blip('fuel-' + s.id, on ? { x, z, icon: 'fuel', color: s.rim ? '#ff8a3c' : '#e9d9a8', size: s.rim ? 11 : 9, rim: s.rim } : null); } }
    if (!c || job || talk || document.body.classList.contains('talking')) { hud.action('fuel', null); return; }
    const p = c.v < 0.8 && !(c.noask > performance.now()) && api.pumpAt(c); if (p) hud.action('fuel', { label: tankOf(c.k).kind === 'power' ? 'Charge the car' : 'Fill up', key: 'KeyE', press: () => ask(c) }); else if (left(c) <= 0 && c.v < 0.8) rescue(c); else hud.action('fuel', null);
  });
}
const wait = setInterval(() => { if (window.world?.drive) { clearInterval(wait); startFuel(window.world); } }, 100);
