// Chapters 1 and 2 of the story: the airport with two questions, and then a film that plays by itself: Abu Laith's taxi, downtown, the bus and the missed stop, the fast bus. Then src/opening goes on.
//   The script of the film is RIDE, DOWN, BUS and FAST below; the talks of content/talks.json that are not in it (30 of them) are recorded too and free for later rides with him.
//   makeStory(w).begin() plays it; src/opening starts it for a new player. What the player answers is kept: story.state.said, and .from, .why, .married for the later chapters
// Words: content/talks.json, played by src/story/talks.js. The later chapters come by phone: src/story/inbox.js.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { sit } from '../drive/hero.js';
import { makeAirport, X, ZR } from './airport.js';
import { story, step } from './state.js';
import { safe, soon } from '../game/safe.js';
import { converse, forget, tell } from './talks.js';
import { makeSmoke } from './smoke.js';
import { makeClips } from './clips.js';
import { gesture, speaking } from './mouth.js';
import { busCamera } from '../city/bus-camera.js';
import { ABU, START, TAXI } from './airport-plan.js';
import { bar } from '../moves/hold.js';
import { handover } from './handover.js';
import { roller } from './airport-case.js';
import { meet } from './airport-folk.js';
import { LANES } from './desert.js';
import { makeFilm } from './film.js';

const $ = (i) => document.getElementById(i), touch = matchMedia('(pointer:coarse)').matches, V = new T.Vector3(), L = new T.Vector3();
// what is said and what you see. A name with # is a scene of Amman (clips.js), the others are cameras of film.js, bus-camera.js or `street` below
const RIDE = [
  ['ride-grandpa', [[0, 'drone'], [0.3, 'himclose'], [0.66, 'both']]], ['ride-grandpa:b', [[0, 'meclose']]], ['ride-grandpa:b>', [[0, 'himshoulder'], [0.55, 'himclose']]],
  ['ride-hills', [[0, 'mewindow'], [0.2, 'far'], [0.42, '#hills'], [0.83, 'himclose']]], ['ride-hills:b', [[0, 'meshoulder']]], ['ride-hills:b>', [[0, '#stairs'], [0.82, 'himclose']]],
  ['ride-roman', [[0, 'himwindow'], [0.17, '#citadel'], [0.52, '#theatre'], [0.87, 'himclose']]],
  ['jo-capital', [[0, '#downtown'], [0.4, 'both'], [0.6, '#abdali']]], ['jo-capital:a', [[0, 'meclose']]], ['jo-capital:a>', [[0, 'himshoulder'], [0.42, 'himclose']]],
];
const DOWN = [['down-smoke', [[0, 'taxi'], [0.55, 'him']]], ['down-smoke:b', [[0, 'me']]], ['down-bus', [[0, 'him'], [0.5, 'two']]], ['down-bus:a', [[0, 'me']]], ['down-bus:a>', [[0, 'him'], [0.4, 'bus']]]];
const BUS = [['bus-old', [[0, 'chase'], [0.3, 'him'], [0.7, 'window']]], ['bus-old:a', [[0, 'me']]], ['bus-old:a>', [[0, 'him'], [0.55, 'two']]], ['bus-missed', [[0, 'side']]], ['bus-missed:a', [[0, 'me']]], ['bus-missed:a>', [[0, 'him'], [0.6, 'chase']]]];
const STOP = [['jo-brt', [[0, 'bus'], [0.68, 'him']]], ['jo-brt:a', [[0, 'me']]]];
const FAST = [['jo-brt:a>', [[0, 'front'], [0.5, 'him']]], ['fast-lunch', [[0, 'two'], [0.35, 'him'], [0.75, 'window']]], ['fast-lunch:b', [[0, 'me']]], ['fast-lunch:b>', [[0, 'him'], [0.6, 'two']]], ['fast-here', [[0, 'front'], [0.45, 'side']]], ['fast-here:a', [[0, 'me']]], ['fast-here:a>', [[0, 'him']]]];
export const FROM = ['Dubai', 'America', 'Germany'];

export function makeStory(w, { after, list }) {
  let on = false, air = null, pose = null, lens = null;
  w.pose.push((me, dt) => { pose?.(me, dt); lens?.(me, dt); });
  // the place after a cut: black for a moment, and if the city there is not ready yet, scenes of Amman instead of a black screen
  const arrive = async (k, clips, x, z, shows, wait, until) => {
    await wait(1); const t = performance.now(), ready = () => !w.city.missing(x, z), late = () => performance.now() - t > 16000; await until(() => ready() || performance.now() - t > 1500);
    for (let i = 0, e = 0, on = false; !ready() && !late(); ) { if (clips.show(shows[i % shows.length])) { if (!on) { light(); on = true; } i++; } e = performance.now() + (on ? 4400 : 400); await until(() => ready() || late() || performance.now() > e); }
    if (clips.now) { words(''); await wait(0.9); clips.hide(); } await wait(0.3); w.city.ahead();
  };
  const words = (text) => { const d = $('dark'); d.className = 'on words'; d.textContent = text; }, light = () => { const d = $('dark'); d.className = ''; d.textContent = ''; };

  async function run(k) {
    // which part: from the address (tests), or where the page closed last time. Cut off there twice: the next part, so that nobody is stuck
    let leg = new URLSearchParams(location.search).get('arrival') || (story.state.arrived ? '' : story.state.leg); if (safe.killed || safe.go) { const order = ['', 'taxi', 'bus', 'fast']; if (safe.next('ride ' + leg) > 2) leg = order[order.indexOf(leg) + 1] ?? 'end'; } if (leg === 'end') return;
    const { until, goal, wait } = k; let skip = false;
    // a film: nothing to press but a small Skip in the corner. Keys do nothing, so nobody flies away or leaves the bus
    let clips = null, button = null; const swallow = (e) => { if (e.key === 'Escape' || e.ctrlKey || e.metaKey || (/^(Digit|Numpad)[1-3]$|Enter$/.test(e.code) && document.querySelector('#say li button'))) return; e.stopImmediatePropagation(); if (e.type === 'keydown' && e.code === 'KeyK' && button) skip = true; else if (/Arrow|Space/.test(e.code)) e.preventDefault(); };
    const cinema = (on) => { document.body.classList.toggle('film', on); for (const n of ['keydown', 'keyup']) (on ? addEventListener : removeEventListener)(n, swallow, true); if (on) for (const n in w.key) w.key[n] = 0; w.lock = on ? () => true : null; };
    const offer = (on) => { skip = false; button?.remove(); button = null; if (!on) return; button = document.createElement('button'); button.id = 'filmSkip'; button.textContent = 'Skip'; button.onclick = () => (skip = true); document.body.append(button); };
    k.own(() => { w.city.ahead(); pose = lens = null; w.calm = false; w.hold = null; w.fly(false); offer(false); cinema(false); clips?.free(); clips = null; light(); air?.free(); air = null; });
    const B = w.buses; w.calm = true; w.intro = 0; document.body.classList.remove('intro'); w.zoomTo(3.6);

    /* ---------- 1. the airport ---------- */
    const quick = leg === 'bus' || leg === 'fast', stop = (id) => B.stops[id], s1 = stop(411), s2 = stop(46), first_ = leg === 'fast' ? s2 : s1; step({ leg });
    words(quick ? 'Downtown Amman' : leg ? 'The road to Amman' : 'Amman airport. You have not been here since you were a child.');
    if (w.flying) w.setFly(false); if (k.inCar()) await w.drive.leave(); w.setTime('day');
    if (quick) await w.go(first_.x, first_.z); else { air ??= makeAirport(w); air.outside(); await w.go(...air.at(...START), 0); w.look(0, 0.06, 3.6); } await until(() => w.drive);
    const taxi = await k.car('taxi', quick ? { x: first_.x, z: first_.z, yaw: 0 } : { x: air.at(TAXI[0], 0)[0], z: air.at(0, TAXI[1])[1], yaw: -Math.PI / 2 }, '#f0c22e'); taxi.free = false;
    const abu = await k.npc('abu-laith', ...(quick ? [first_.x + 1, first_.z + 1] : air.at(...ABU)), Math.PI, { hp: 9999, max: 9999 }); abu.base = abu.rest = abu.acts.wave ? 'wave' : 'idle';
    const folk = leg ? { step() {}, stop() {} } : await meet(k, air, { low: w.low }); k.own(() => folk.stop());
    const plane = k.rule((dt) => { air?.step(dt); folk.step(dt); return null; });
    // your suitcase: the hand holds it, and lets go while you talk with your hands and when he takes it
    const bag = roller(), first = w.move; w.scene.add(bag.group); k.own(() => { bag.free(); drop(); }); let own = true; const drop = () => { for (const m of [first, w.move]) if (m) m.hands.R = null; };
    pose = (me, dt) => { const m = w.move; if (!own || !m?.b) return; me.updateMatrixWorld(true); const hold = !speaking(w) && !w.flying; m.hands.R = hold ? bar(m.b, 'R', 0.0155).shape : null; bag.group.visible = !w.flying; bag.step(m.b, { x: w.pos.x, z: w.pos.z, face: w.face, speed: w.speedOf(), hold }, dt, air.foot); };
    /* ---------- the cameras for talks on foot: at a place, looking at a place, moving a little ---------- */
    let view = null; const fov = w.cam.fov, eye = new T.Vector3(), y_ = (x, z) => w.geo.foot(x, z), shut = (x, z) => (w.pos.z > 13000 ? !air.clear(x, z) : w.geo.inside(x, z));
    k.own(() => { view = null; w.cam.fov = fov; w.cam.updateProjectionMatrix(); });
    const open = (x, z, a, b) => { for (let i = 0; i < 10; i++) if (shut(x + ((a - x) * i) / 10, z + ((b - z) * i) / 10)) return false; return true; };
    // the first of these places with nothing between it and what it looks at
    const from_ = (tx, tz, list_) => list_.find(([x, z]) => open(x, z, tx, tz)) ?? list_[0];
    const shoot = (v) => { view = { ...v, t: k.t }; w.fly(true); }, uncut = () => { if (!view) return; view = null; w.fly(false); w.cam.fov = fov; w.cam.updateProjectionMatrix(); };
    const people = (n) => {
      const P = w.pos, A = abu, fx = A.x - P.x, fz = A.z - P.z, l = Math.hypot(fx, fz) || 1, ux = fx / l, uz = fz / l, mx = (P.x + A.x) / 2, mz = (P.z + A.z) / 2; w.place(P.x, P.z, Math.atan2(fx, fz));
      if (n === 'two' && w.cam.aspect < 1) n = 'him'; // too wide for a phone held upright
      if (n === 'two') { const [x, z] = from_(mx, mz, [1, -1, 0.6, -0.6].map((o) => [mx - uz * 3.6 * o - ux * 0.8, mz + ux * 3.6 * o - uz * 0.8])); shoot({ x, z, y: y_(mx, mz) + 1.45, to: [mx, y_(mx, mz) + 1.2, mz], f: 40, push: 0.05 }); return; }
      const me = n === 'me', a = me ? A : P, b = me ? P : A, s = me ? -1 : 1, [x, z] = from_(b.x, b.z, [0.62, -0.62].map((o) => [a.x - ux * s * 0.7 - uz * o, a.z - uz * s * 0.7 + ux * o]));
      shoot({ x, z, y: y_(a.x, a.z) + 1.68, to: [b.x, y_(b.x, b.z) + 1.5, b.z], f: Math.max(26, Math.min(40, 92 / (l + 0.7))), push: 0.02 });
    }, over = (who) => people(who);
    lens = (me) => {
      if (!view || B.riding) return; me.visible = true; const C = w.cam, q = k.t - view.t; if (view.car) L.set(view.car.x, view.car.y + 1.55, view.car.z); else L.set(...view.to); eye.set(view.x, view.y, view.z); V.copy(L).sub(eye).normalize(); eye.addScaledVector(V, view.push * q); L.y += 0.004 * Math.sin(q * 1.9) - (C.aspect < 1 ? 0.12 : 0.04);
      C.position.copy(eye); C.up.set(0, 1, 0); C.lookAt(L); const f = C.aspect < 1 ? Math.min(74, view.f * 1.4) : view.f; if (Math.abs(C.fov - f) > 0.01) { C.fov = f; C.updateProjectionMatrix(); }
    };
    if (!leg) {
    await wait(1.6); light(); goal('');
    { const t = k.t, f = 0; await until(() => { const q = Math.min(1, (k.t - t) / 4.5), e = q * q * (3 - 2 * q); w.look(f + 2.5 * (1 - e), 0.2 - 0.1 * e, 7 - 3.4 * e); return q >= 1; }); }
    await k.go([abu.x, abu.z], touch ? 'Somebody is waving. Walk to him' : 'Somebody is waving. Walk to him with W A S D', { r: 2.5 }); abu.rest = 'idle';
    // he finds you, asks the first of the two questions and takes the bag
    const S = story.state; clips = makeClips(w); forget(); cinema(true); await tell(k, abu, [['arr-sign']], { shot: over }); const from = await converse(k, abu, 'ride-where', { shot: over }); S.from = FROM[from];
    k.load(s1.x, s1.z, 200).catch(() => {}); w.city.ahead(s1.x, s1.z); own = false; pose = null; drop(); uncut(); offer(true); await handover(k, w, { abu, bag, air, taxi, stop: () => skip }); offer(false); cinema(true);
    // the second question ends with your grandfather's name, and with his answer the film begins
    S.why = await converse(k, abu, 'ride-why', { shot: over }); step({ leg: 'taxi' }); } else { own = false; pose = null; drop(); clips = makeClips(w); if (!quick) { k.load(s1.x, s1.z, 200).catch(() => {}); w.city.ahead(s1.x, s1.z); } }

    /* ---------- 2. his taxi ---------- */
    let smoke = null, fume = () => {}, blown = 9, leave = () => {};
    if (!quick) {
    cinema(true); uncut(); words('The road to Amman'); await wait(0.6); plane(); folk.stop(); bag.group.visible = false; air.road(); w.setTime('drive');
    Object.assign(taxi, { x: X + LANES[2], z: ZR, y: air.Y, yaw: Math.PI, vx: 0, vz: 0 }); w.hold = { x: taxi.x, y: air.Y, z: ZR, face: Math.PI }; abu.held = abu.seated = true; abu.x = taxi.x; abu.z = taxi.z; abu.y = air.Y;
    w.pos.set(taxi.x, air.Y, ZR); /* you first: src/drive drops the full car, with clear windows and people in it, when you are over 45 m away */ await soon(w.drive.hero.show(taxi), 12); if (!w.drive.hero.model) { skip = true; } const g = w.drive.hero.model, other = { ...g, info: { seat: [-g.info.seat[0], g.info.seat[1], g.info.seat[2]] }, steer: { position: L.set(-g.steer.position.x, g.steer.position.y - 0.16, g.steer.position.z - 0.12).clone() } };
    // the others on the road: a few overtake you, more come towards you on the far side
    const mates = await Promise.all([['suv', '#e9eaea', 1, 34], ['saloon', '#d9dcde', -1, 27], ['pickup', '#f1f1ee', -2, 24], ['hybrid', '#5a6066', 0, 38], ['van', '#efefec', -1, 25], ['classic', '#e2ab1c', 1, 31], ['suv', '#23262a', -2, 29]].slice(0, w.low ? 3 : 7).map(([c, color, lane, speed], i) => k.car(c, { x: X + (lane < 0 ? -LANES[lane + 3] : LANES[lane]), z: ZR - 90 - i * 85, yaw: lane < 0 ? 0 : Math.PI }, color).then((o) => Object.assign(o, { lane, speed, free: false }))));
    let v = 0, bob = 0;
    w.fly(true); const film = makeFilm(w, { taxi, model: g, him: () => ({ root: abu.root, b: abu.m?.b }), me: () => ({ root: w.me, b: w.move?.b }) }); k.own(film.free); w.film = film;
    abu.after = () => { abu.root.position.set(taxi.x, taxi.y, taxi.z); sit(abu.root, g, taxi); gesture(w, abu, abu.root, { hands: [g.info.seat[0] > 0 ? 'R' : 'L'], face: taxi.yaw, size: 0.9 }); };
    pose = (me, dt) => {
      me.visible = true; me.position.set(taxi.x, taxi.y, taxi.z); sit(me, other, null, 1, 0.09); gesture(w, null, me, { face: taxi.yaw });
      film.pose(dt);
    };
    const roll = k.rule((dt) => { if (w.drive.hero.car !== taxi) w.drive.hero.show(taxi); v += (25 - v) * Math.min(1, dt * 0.7); air?.step(dt, v); taxi.spin += (v * dt) / 0.32; bob += dt; taxi.dive = 0.006 * Math.sin(bob * 7) ; taxi.lean = 0.006 * Math.sin(bob * 3.1); taxi.steer = 0.03 * Math.sin(bob * 0.9); for (const c of mates) { const there = c.lane < 0; c.z += (there ? v + c.speed : v - c.speed) * dt; c.spin += dt * 80; if (there ? c.z > ZR + 120 : c.z < ZR - 900) c.z += there ? -1150 : 1010; c.x = X + (there ? -LANES[c.lane + 3] : LANES[c.lane]); c.y = air.Y; c.vx = c.vz = 0; } film.step(dt, v); return null; });
    goal(''); await wait(0.8); film.show('drone'); light(); offer(true); clips ??= makeClips(w);
    const cue = (n) => { if (n[0] === '#') { if (!clips.show(n.slice(1))) { clips.hide(); film.show('far'); } } else { clips.hide(); film.show(n); film.talks(n); } }, begun = k.t; k.until(() => { air && (air.near = Math.min(1, (k.t - begun) / 75)); return w.film !== film; }).catch(() => {});
    if (!skip) await wait(1.2); await tell(k, abu, RIDE, { cue, stop: () => skip }); clips.hide();
    smoke = makeSmoke(w, taxi); fume = k.rule((dt) => { smoke.step(dt, blown); return null; }); k.own(() => smoke.free());
    if (!skip) { film.show('nose'); const e = k.t + 2.8; await until(() => skip || k.t > e); } offer(false); w.film = null;
    leave = async () => { roll(); pose = null; abu.after = null; w.fly(false); film.free(); w.hold = null; for (const c of mates) w.drive.remove(c); await soon(w.drive.hero.show(null), 5); };
    } else { cinema(true); smoke = makeSmoke(w, taxi); fume = k.rule((dt) => { smoke.step(dt, blown); return null; }); k.own(() => smoke.free()); }

    /* ---------- 3. downtown: the taxi "rests" ---------- */
    // everything of the airport and the road is given back here, before the city needs the memory
    words(leg === 'fast' ? 'The fast bus' : 'Downtown Amman'); await wait(quick ? 0.2 : 1); await leave(); w.setTime('day'); plane(); folk.stop(); bag.free(); const here = leg === 'fast' ? s2 : s1; if (leg !== 'fast') { step({ leg: 'bus' }); }
    await soon(k.load(here.x, here.z, 200), 15);
    const inside = busCamera(w), stopAt = {}; let bus = null;
    if (leg === 'fast') { w.drive.remove(taxi); abu.root.rotation.set(0, 0, 0); goal(''); } else {
    const park = k.lot(s1.x - Math.sin(s1.t) * 20, s1.z - Math.cos(s1.t) * 20); Object.assign(taxi, { x: park.x, z: park.z, yaw: park.yaw, y: w.geo.foot(park.x, park.z), spin: 0, dive: 0, lean: 0, steer: 0, sleep: 0, slope: undefined });
    for (const c of B.near) { c.s = Math.max(0, c.s - 600); c.fresh = 1; c.hold = 0; c.next = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); } const spot = k.free(...k.pave(s1.x - Math.sin(s1.t) * 9, s1.z - Math.cos(s1.t) * 9)); await w.go(...spot, Math.atan2(park.x - spot[0], park.z - spot[1])); abu.held = abu.seated = false; [abu.x, abu.z] = k.free(spot[0] + 1.6, spot[1] + 1); abu.root.rotation.set(0, 0, 0); abu.y = w.geo.foot(abu.x, abu.z);
    air?.free(); air = null;
    await arrive(k, clips, s1.x, s1.z, ['downtown', 'hills', 'stairs', 'theatre'], wait, until); goal(''); }
    blown = 0; k.own(() => { inside.end(); abu.after = null; abu.seated = abu.held = false; });
    pose = (me, dt) => { if (B.riding) { gesture(w, null, me, { hands: ['R'], face: B.riding.yaw, size: 0.8 }); inside.step(dt, me, abu); } };
    abu.after = () => { B.sit(abu.root, abu.m, 'him'); if (B.riding) gesture(w, abu, abu.root, { hands: ['L'], face: B.riding.yaw, size: 0.8 }); };
    k.rule(() => { const r = B.riding; if (!r) return null; abu.held = abu.seated = true; abu.to = null; abu.x = w.pos.x; abu.z = w.pos.z; abu.y = w.pos.y; abu.play(abu.base); return null; });
    const street = (n) => {
      if (n === 'taxi') { const s = Math.sin(taxi.yaw), c = Math.cos(taxi.yaw), [x, z] = from_(taxi.x, taxi.z, [[1, 5.6], [-1, 5.6], [1, -5.6], [-1, -5.6]].map(([a, d]) => [taxi.x + s * d + c * 2.7 * a, taxi.z + c * d - s * 2.7 * a])); shoot({ x, z, y: y_(x, z) + 1.0, to: [taxi.x, taxi.y + 0.95, taxi.z], f: 42, push: 0.12 }); }
      // from the pavement or the platform a few metres on, looking back along the street: over the door side of the bus, or beside it on the street
      else if (n === 'bus') { const [X, Z] = stopAt.p, s = Math.sin(stopAt.yaw), c = Math.cos(stopAt.yaw), [x, z] = from_(X - s * 14, Z - c * 14, (stopAt.no === '99' ? [[17, 1.3], [17, 0]] : [[15, -2.7], [15, -3.4], [16, 2.4], [19, 3]]).map(([d, o]) => [X + s * d + c * o, Z + c * d - s * o])); shoot({ x, z, y: Math.max(y_(x, z), y_(X, Z)) + 1.5, car: bus, f: 40, push: 0.1 }); }
      else people(n);
    };
    // a bus of line `no` comes to stop i: it starts back metres before it
    const call = (no, i, back) => {
      const r = B.routes.find((q) => q.no === no), way = r.ways[0], n = way.stops.findIndex((q) => q[1] === i), c = B.list.find((q) => q.r === r && !q.near) ?? B.list.find((q) => q.r === r);
      Object.assign(c, { w: way, s: way.stops[n][0] - back, next: n, v: 7, hold: 0, door: 0, pull: undefined, fresh: 1, jam: 10, stuck: 0, full: false });
      // its place and direction at once: the camera is set by them before the bus has moved
      const p = {}, q = {}; B.at(way, c.s, p); B.at(way, c.s + 3, q); Object.assign(c, { x: p.x, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z), y: w.geo.foot(p.x, p.z) }); const e = way.stops[n][0]; B.at(way, e - 4, p); B.at(way, e, q); stopAt.yaw = Math.atan2(q.x - p.x, q.z - p.z); stopAt.p = [q.x, q.z];
      B.folk.crew(c, r.brt ? B.shapes.brt : B.shapes.city).seats.splice(w.low ? 8 : 24); /* no more than can be drawn as real people */ return c;
    };
    // in the film a bus drives on: other stops, red lights and the cars in front do not hold it up
    k.rule(() => { const c = bus; if (!c) return null; c.jam = Math.max(c.jam ?? 0, 10); if (B.riding === c) { c.next = -1; c.hold = 0; c.door = 0; c.pull = undefined; if (c.v < 5) c.v = Math.min(5, c.v + 0.1); } return null; });
    const get = (c) => { uncut(); B.board(c); c.hold = 0; c.v = Math.max(c.v, 5); };
    const line = (n) => { if (n === 'bus' && !stopAt.called) { stopAt.called = 1; bus = call(stopAt.no, stopAt.i, stopAt.back); w.step(0); } if (B.riding) inside.show(n); else street(n); }, scene = (list_) => tell(k, abu, list_, { cue: line, stop: () => skip });
    const wait_ = async (c, s) => { const e = k.t + s; await until(() => skip || k.t > e || (c.hold > 0 && c.door > 0.6)); };

    if (leg !== 'fast') {
      w.place(w.pos.x, w.pos.z, Math.atan2(abu.x - w.pos.x, abu.z - w.pos.z)); Object.assign(stopAt, { q: s1, no: '36', i: 411, back: 34, called: 0 }); offer(true); street('taxi'); await wait(0.15); light(); k.load(s2.x, s2.z, 200).catch(() => {}); w.city.ahead(s2.x, s2.z); await scene(DOWN);
      /* ---------- 4. the city bus, and the stop you miss ---------- */
      if (!skip) await wait_(bus, 1.6); offer(true); bus ??= call('36', 411, 0); bus.s = Math.max(bus.s, bus.w.stops.find((q) => q[1] === 411)[0] + 2); get(bus); inside.show('chase'); await scene(BUS);
    }
    /* ---------- 5. the fast bus, back ---------- */
    offer(false); words('Off at the next stop, and back'); await wait(0.5); uncut(); inside.end(); if (B.riding) B.leave(); bus = null; abu.held = abu.seated = false;
    step({ leg: 'fast' }); await soon(k.load(s2.x, s2.z, 200), 15); await w.go(s2.x, s2.z, s2.t); { const [x, z] = [w.pos.x - Math.sin(s2.t) * 1.2, w.pos.z - Math.cos(s2.t) * 1.2]; abu.x = x; abu.z = z; abu.y = w.geo.foot(x, z, w.pos.y); abu.root.rotation.set(0, 0, 0); }
    await arrive(k, clips, s2.x, s2.z, ['citadel', 'abdali', 'hills', 'theatre'], wait, until); clips.free(); clips = null;
    w.place(w.pos.x, w.pos.z, Math.atan2(abu.x - w.pos.x, abu.z - w.pos.z)); Object.assign(stopAt, { q: s2, no: '99', i: 46, back: 38, called: 0 }); offer(true); fume(); smoke.free(); line('bus'); await wait(0.15); light(); await scene(STOP);
    if (!skip) await wait_(bus, 1.2); offer(true); get(bus); await scene(FAST); offer(false);
    words('214 steps later. Rainbow Street.'); await wait(0.6); uncut(); inside.end(); if (B.riding) B.leave(); await wait(1.6);
  }

  async function begin() {
    if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return; } if (!w.gang) return;
    const kit = w.gang.kit; hud.unbanner(); kit.stop(); desk.take('arrival', stop); on = true; w.mission = 'Welcome home'; list();
    const r = await kit.run({ id: 'arrival', title: 'Welcome home', run }); if (r.how === 'stopped' && !on) return; on = false; w.mission = null; desk.free('arrival');
    if (r.how === 'done') { step({ arrived: 1, leg: '' }); after(true); } else if (r.how === 'failed') hud.banner('Something went wrong', [r.why], [['Go to Rainbow Street', () => { hud.unbanner(); after(true); }], ['Try again', begin]], true); else list();
  }
  function stop() { if (!on) return; on = false; story.state.left = 1; story.save(); // the player stopped it: it does not start by itself again
    w.mission = null; w.gang.kit.stop(); if (w.buses.riding) w.buses.leave(); desk.free('arrival'); const lost = w.pos.z > 13000; if (lost) w.go(-388, -62, 1.1); list(); }
  return (w.arrival = { get on() { return on; }, begin, stop, title: 'Welcome home' }); // on w for test scripts
}
