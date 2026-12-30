// Missions, on top of the city and the walk-in shops (src/shops). The city never imports from here.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import main from '../../content/mission.json';
import side from '../../content/side.json';
import shops from '../../content/shops.json';
import places from '../../content/places.json';
import { voice } from './voice.js';
import { startJobs } from './jobs.js';
import { startPhoneContacts } from './phone.js';
import { hud } from '../ui/hud.js';
import { makeShops } from '../shops/index.js';
import { startAbdali } from '../abdali/play.js';
import { makeOpening } from '../opening/index.js';
// one mission at a time in the whole game, when src/game/desk.js is there
const desk = Object.values(import.meta.glob('./desk.js', { eager: true }))[0]?.desk ?? null;

const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };
const load = (who) => new GLTFLoader().loadAsync(`${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}people/${who === 'raneem' ? 'raneem-lite' : who}.glb`);
async function person(who, scene, x, y, z, mixers) {
  const g = await load(who); g.scene.position.set(x, y, z); scene.add(g.scene);
  const idle = g.animations.find((a) => /idle/i.test(a.name));
  if (idle) { const m = new T.AnimationMixer(g.scene); m.clipAction(idle).play(); mixers.push(m); }
}
const store = { get: () => { try { return JSON.parse(localStorage.amman) || {}; } catch { return {}; } }, set: (v) => { try { localStorage.amman = JSON.stringify(v); } catch {} } };

async function start(w) {
  const { geo, city, pos, scene } = w, p0 = places[0], save = { done: {}, mine: {}, ...store.get() };
  await geo.need(p0.x - 320, p0.z - 320, p0.x + 320, p0.z + 320);
  const path = []; let x = p0.x, z = p0.z, dx = Math.sin(p0.yaw), dz = Math.cos(p0.yaw);
  for (let s = 0; s <= 220; s += 5) {
    const q = geo.roadsAt(x, z).filter((o) => geo.meta.names[o.r.n]?.[1] === 'Rainbow Street').sort((a, b) => a.e - b.e)[0];
    if (q) { const tx = q.s.bx - q.s.ax, tz = q.s.bz - q.s.az, l = (Math.hypot(tx, tz) || 1) * (tx * dx + tz * dz < 0 ? -1 : 1); dx = tx / l; dz = tz / l; x = q.x; z = q.z; }
    path.push({ s, x, z, dx, dz, off: q ? q.r.w / 2 + 0.8 : 4 }); x += dx * 5; z += dz * 5;
  }
  const spot = (at, sd = 1) => { const a = path[Math.min(path.length - 1, Math.round(at / 5))]; return city.push(a.x + a.dz * a.off * sd, a.z - a.dx * a.off * sd, 0.4); };
  const marker = (color, r, h) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 24, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })); scene.add(m); return m; };
  const sign = (text, width, options = {}) => {
    const c = document.createElement('canvas'); c.width = 768; c.height = 160;
    const g = c.getContext('2d'); g.fillStyle = options.bg ?? '#1d1712'; g.fillRect(0, 0, c.width, c.height);
    if (options.accent) { g.fillStyle = options.accent; g.fillRect(0, 142, c.width, 18); }
    g.fillStyle = options.fg ?? '#f1d9a5'; g.font = `800 ${options.fontSize ?? 54}px Tajawal, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 384, 76, 730);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true }));
    s.scale.set(width, width * 160 / 768, 1); return s;
  };
  const atOffset = (at, side, offset) => { const a = path[Math.min(path.length - 1, Math.round(at / 5))]; return city.push(a.x + a.dz * offset * side, a.z - a.dx * offset * side, 0.4); };
  // the shops are real rooms in the street: you walk in through the door
  let opening = null;
  const walkIn = makeShops(w, { quest: (id) => (talking && mission?.steps[i]?.shop === id) || opening?.at === id });
  for (const [id, s] of Object.entries(shops)) [s.x, s.z] = walkIn.get(id).door;
  startAbdali(w);
  startJobs(w, walkIn);
  startPhoneContacts(walkIn, shops);

  // Abu Laith's yellow service taxi: a parked, recognisable street vehicle beside his stand.
  const taxiSpot = atOffset(67, 1, 5.6), taxiY = geo.foot(...taxiSpot), taxi = new T.Group();
  const taxiMat = (color, roughness = 0.72, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const yellow = taxiMat('#e8b92e'), dark = taxiMat('#20252a'), glass = new T.MeshStandardMaterial({ color: '#6c929d', roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.78 }), chrome = taxiMat('#b9c1c4', 0.28, 0.7);
  const taxiBox = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; taxi.add(m); return m; };
  taxiBox(1.9, 0.62, 3.75, yellow, 0, 0.78, 0);
  taxiBox(1.68, 0.66, 1.85, yellow, 0, 1.34, -0.12);
  taxiBox(1.52, 0.48, 1.65, glass, 0, 1.39, -0.13);
  taxiBox(1.95, 0.12, 0.34, dark, 0, 0.42, 1.58);
  taxiBox(1.95, 0.12, 0.34, dark, 0, 0.42, -1.58);
  taxiBox(0.72, 0.2, 0.34, yellow, 0, 1.76, -0.15);
  taxiBox(0.56, 0.16, 0.26, chrome, 0, 1.91, -0.15);
  taxiBox(0.42, 0.13, 0.25, taxiMat('#f7f0d0'), 0, 1.83, 0.98);
  for (const xw of [-0.98, 0.98]) for (const zw of [-1.18, 1.18]) {
    const wheel = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.2, 18), dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(xw, 0.42, zw); wheel.castShadow = true; taxi.add(wheel);
    const hub = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.205, 16), chrome); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); taxi.add(hub);
  }
  const taxiSign = sign('TAXI · تاكسي', 1.15, { bg: '#f3d65b', fg: '#202020', fontSize: 58 }); taxiSign.position.set(0, 2.2, -0.12); taxi.add(taxiSign);
  const plate = sign('AMMAN  TAXI', 1.25, { bg: '#f5f0df', fg: '#202020', fontSize: 42 }); plate.position.set(0, 0.88, 1.91); taxi.add(plate);
  taxi.position.set(taxiSpot[0], taxiY, taxiSpot[1]); const taxiPath = path[Math.round(67 / 5)]; taxi.rotation.y = Math.atan2(taxiPath.dx, taxiPath.dz); scene.add(taxi);

  // A football is staged with the existing four kid characters near Kareem's play area.
  const ballSpot = atOffset(88, -1, 9.1), ball = new T.Group();
  const ballCore = new T.Mesh(new T.SphereGeometry(0.23, 20, 16), new T.MeshStandardMaterial({ color: '#f4f0e7', roughness: 0.55 })); ballCore.castShadow = true; ball.add(ballCore);
  const patchMat = new T.MeshStandardMaterial({ color: '#20242a', roughness: 0.8 });
  for (let j = 0; j < 5; j++) { const a = j * Math.PI * 2 / 5; const patch = new T.Mesh(new T.CircleGeometry(0.075, 5), patchMat); patch.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.08, Math.sin(a) * 0.17); patch.lookAt(patch.position.clone().multiplyScalar(2)); ball.add(patch); }
  ball.position.set(ballSpot[0], geo.foot(...ballSpot) + 0.24, ballSpot[1]); ball.visible = false; scene.add(ball);
  let ballPass = null;

  const beam = marker('#ffc44d', 0.9, 30); beam.visible = false;
  const mixers = [], met = {};
  let mission = null, i = 0, score = 0, talking = false, target = null;
  // Keep the football group visible and animated rather than relying on random crowd spawning.
  const kidSpots = [atOffset(84, -1, 7.2), atOffset(91, -1, 8.5), atOffset(88, -1, 11.3)];
  Promise.all([
    person('kareem-kid', scene, kidSpots[0][0], geo.foot(...kidSpots[0]), kidSpots[0][1], mixers),
    person('layan-kid', scene, kidSpots[1][0], geo.foot(...kidSpots[1]), kidSpots[1][1], mixers),
    person('zaid-kid', scene, kidSpots[2][0], geo.foot(...kidSpots[2]), kidSpots[2][1], mixers)
  ]).catch(console.warn);
  const button = (parent, text, f) => (el('button', parent, text).onclick = f);
  const wasta = () => Object.values(save.done).reduce((a, b) => a + b, 0) + (w.respect ?? 0), all = [main, ...side];
  // the shops, as pins on the round map
  const PIN = { bakery: 'bread', coffee: 'cup', veg: 'leaf', market: 'cart', jackets: 'hanger', falafel: 'bread', home: 'star' };
  for (const [id, s] of Object.entries(shops)) hud.blip(`shop-${id}`, { x: s.x, z: s.z, color: '#7fe0cf', icon: PIN[id] ?? 'star' });

  function list() {
    hud.wasta(wasta());
    hud.missions([...(mission || opening?.on ? [{ title: 'Stop this mission', note: mission?.title ?? main.title, start: () => (opening?.on ? opening.stop() : board()) }] : []),
      ...all.map((m) => ({ title: m.title, note: m === main ? 'The first mission. About five minutes' : m.steps[0].goal, result: m.title in save.done ? `Passed, +${save.done[m.title]}` : '', start: () => (m === main ? opening.begin() : begin(m)) }))]);
  }
  // no jumping to another place: you walk there, the map and the yellow light show the way
  function begin(m) {
    if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return; }
    desk?.take('local', board); mission = m; i = 0; score = 0; list(); go();
    const d = target ? Math.hypot(target[0] - pos.x, target[1] - pos.z) : 0;
    if (d > 500) hud.toast(`It starts ${(d / 1000).toFixed(1)} km from here. Menu, Places takes you to Rainbow Street.`);
  }
  function board() {
    walkIn.carry(null); desk?.free('local'); voice.stop(); hud.quiet(); hud.unbanner();
    mission = target = null; w.mission = null; talking = false; beam.visible = false; ball.visible = false; list();
    const n = Object.keys(save.done).length;
    hud.goal('Rainbow Street', n < all.length ? 'Pick a mission' : 'You did them all', null);
  }
  function go() {
    const step = mission.steps[i]; w.mission = mission.title; talking = false; voice.stop(); hud.quiet(); hud.unbanner();
    ball.visible = mission?.title === "The kids' football";
    if (ball.visible && !ballPass) ball.position.set(ballSpot[0], geo.foot(...ballSpot) + 0.24, ballSpot[1]);
    walkIn.carry(...(step?.carry ?? [null]));
    if (!step) {
      const max = mission.steps.length * 3, rank = main.ranks.find((r) => score / max >= r[0] / 15)[1], title = mission.title, got = score;
      save.done[title] = Math.max(got, save.done[title] ?? 0); store.set(save); target = null; list();
      hud.goal('', '');
      hud.banner('Mission passed', [title, rank, `Respect ${got} of ${max}`], [
        ['Next mission', () => { board(); hud.menu('missions'); }],
        ['Copy my result', (b) => navigator.clipboard?.writeText(`${title}: ${rank}, ${got}/${max}. ${location.href}`).then(() => (b.textContent = 'Copied'))],
        ['Keep walking', board]]);
      return;
    }
    const s = shops[step.shop];
    target = s ? [s.x, s.z] : spot(step.at);
    if (!s && !met[step.who]) met[step.who] = person(step.who, scene, target[0], geo.foot(...target), target[1], mixers).catch(console.warn);
    beam.visible = true; beam.position.set(target[0], geo.foot(...target) + 15, target[1]);
    hud.goal(mission.title, step.goal, target);
  }
  function talk(step) {
    talking = true; beam.visible = false;
    const who = step.who ?? shops[step.shop].owner, name = step.name ?? shops[step.shop].name_owner;
    voice.say(who, step.say);
    hud.say({ name, ar: voice.ar(who, step.say) ?? step.ar, text: step.say, answers: step.choices.map(([text, points, reply], choiceIndex) => [text, () => {
      score += points;
      if (mission?.title === "The kids' football" && choiceIndex === 0) {
        const end = atOffset(94, -1, 9.4); ballPass = { from: ball.position.clone(), to: new T.Vector3(end[0], geo.foot(...end) + 0.24, end[1]), t: 0 };
      }
      voice.say(who, reply);
      if (points) hud.toast(`+${points} respect`, 'good');
      hud.say({ name, ar: voice.ar(who, reply), text: reply, answers: [['Continue', () => { i++; go(); }]] });
    }]) });
  }

  // the first mission is a story of its own: src/opening
  opening = makeOpening(w, walkIn, { list, idle: () => { list(); if (!desk?.who) hud.goal('Rainbow Street', 'Pick a mission'); }, ranks: main.ranks, title: main.title,
    done(points) { save.done[main.title] = Math.max(points, save.done[main.title] ?? 0); store.set(save); }, get seen() { return main.title in save.done || !!save.skipped; }, skipped() { save.skipped = 1; store.set(save); } });
  board(); opening.first();
  setInterval(() => {
    if (document.body.classList.contains('away')) return; // at the Dead Sea
    if (ballPass) {
      ballPass.t = Math.min(1, ballPass.t + 0.035);
      const t = ballPass.t, smooth = t * t * (3 - 2 * t);
      ball.position.lerpVectors(ballPass.from, ballPass.to, smooth); ball.position.y += Math.sin(t * Math.PI) * 0.7;
      ball.rotation.x += 0.18; ball.rotation.z += 0.11;
      if (t >= 1) ballPass = null;
    }
    if (target && !talking) {
      const step = mission.steps[i], inside = step.shop && walkIn.at() === step.shop, to = inside ? walkIn.get(step.shop).owner : target, d = Math.hypot(to[0] - pos.x, to[1] - pos.z);
      if (inside) { beam.visible = false; if (d < 2.4) talk(step); return; }
      beam.visible = d > 8; // the map and the ring show the last steps
      if (d < 2.5 && !step.shop) talk(step);
    }
  }, 150);
  let t0 = performance.now();
  (function tick(t) { const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; for (const m of mixers) m.update(dt); requestAnimationFrame(tick); })(t0);
}
const wait = setInterval(() => { if (window.world) { clearInterval(wait); start(window.world); } }, 200);
