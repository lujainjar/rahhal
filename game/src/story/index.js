// Chapters 1 and 2 of the story: the airport, Abu Laith's taxi, his questions, the bus, the missed stop, the fast bus. Then src/opening goes on.
//   makeStory(w).begin() plays it; src/opening starts it for a new player. What the player answers is kept: story.state.said, and .from, .why, .married for the later chapters
// Words: content/talks.json, played by src/story/talks.js. The later chapters come by phone: src/story/inbox.js.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { sit } from '../drive/hero.js';
import { makeAirport, X, ZR } from './airport.js';
import { story } from './state.js';
import { converse, forget } from './talks.js';
import { gesture, speaking } from './mouth.js';
import { busCamera } from '../city/bus-camera.js';
import { ABU, BAG, START, TAXI } from './airport-plan.js';
import { roller } from './airport-case.js';
import { meet } from './airport-folk.js';
import { LANES } from './desert.js';
import { makeFilm } from './film.js';

const $ = (i) => document.getElementById(i), touch = matchMedia('(pointer:coarse)').matches, V = new T.Vector3(), L = new T.Vector3();
export const FROM = ['Dubai', 'America', 'Germany'];

export function makeStory(w, { after, list }) {
  let on = false, air = null, pose = null;
  w.pose.push((me, dt) => pose?.(me, dt));
  const words = (text) => { const d = $('dark'); d.className = 'on words'; d.textContent = text; }, light = () => { const d = $('dark'); d.className = ''; d.textContent = ''; };

  async function run(k) {
    const { until, goal, wait } = k; let skip = false;
    const offer = (label) => { skip = false; hud.action('skip', label ? { key: 'KeyK', label, press: () => (skip = true) } : null); };
    k.own(() => { pose = null; w.calm = false; w.hold = null; w.fly(false); offer(null); light(); document.body.classList.remove('film'); air?.free(); air = null; });
    w.calm = true; w.intro = 0; document.body.classList.remove('intro'); w.zoomTo(3.6);

    /* ---------- 1. the airport ---------- */
    words('Amman airport. You have not been here since you were a child.');
    if (w.flying) w.setFly(false); if (k.inCar()) await w.drive.leave(); w.setTime('day');
    air ??= makeAirport(w); air.outside(); await w.go(...air.at(...START), 0); w.look(0, 0.06, 3.6); await until(() => w.drive);
    const taxi = await k.car('taxi', { x: air.at(TAXI[0], 0)[0], z: air.at(0, TAXI[1])[1], yaw: -Math.PI / 2 }, '#f0c22e'); taxi.free = false;
    const abu = await k.npc('abu-laith', ...air.at(...ABU), Math.PI, { hp: 9999, max: 9999 }); abu.base = abu.rest = abu.acts.wave ? 'wave' : 'idle';
    const folk = await meet(k, air, { low: w.low }); k.own(() => folk.stop());
    const plane = k.rule((dt) => { air?.step(dt); folk.step(dt); return null; });
    // your suitcase: the hand holds it, and lets go while you talk with your hands and when he takes it
    const bag = roller(), first = w.move; w.scene.add(bag.group); k.own(() => { bag.free(); drop(); }); let own = true; const drop = () => { for (const m of [first, w.move]) if (m?.hands.R === 'fist') m.hands.R = null; };
    pose = (me, dt) => { const m = w.move; if (!own || !m?.b) return; me.updateMatrixWorld(true); const hold = !speaking(w) && !w.flying; m.hands.R = hold ? 'fist' : null; bag.group.visible = !w.flying; bag.step(m.b, { x: w.pos.x, z: w.pos.z, face: w.face, speed: w.speedOf(), hold }, dt, air.foot); };
    // the camera while you talk: over the shoulder, on the side where no car and no wall is
    const over = (who, him) => { const f = Math.atan2(him.x - w.pos.x, him.z - w.pos.z), me = who === 'me', d = me ? 2.1 : 2.7; w.place(w.pos.x, w.pos.z, f); const y = (me ? [-0.55, 0.55, -0.9, 0.9, -1.3, 1.3] : [0.62, -0.62, 0.95, -0.95, 0.35, -0.35]).map((o) => f + (me ? Math.PI : 0) + o), free = (a) => [d, d * 0.6].every((l) => air.clear(w.pos.x - Math.sin(a) * l, w.pos.z - Math.cos(a) * l)); w.look(y.find(free) ?? y[0], me ? 0.05 : 0.1, d); };
    await wait(1.6); light(); goal(''); const test = new URLSearchParams(location.search).get('arrival'), quick = test === 'bus' || test === 'fast'; // for tests: straight to the bus
    if (!quick) {
    { const t = k.t, f = 0; await until(() => { const q = Math.min(1, (k.t - t) / 4.5), e = q * q * (3 - 2 * q); w.look(f + 2.5 * (1 - e), 0.2 - 0.1 * e, 7 - 3.4 * e); return q >= 1; }); }
    await k.go([abu.x, abu.z], touch ? 'Somebody is waving. Walk to him' : 'Somebody is waving. Walk to him with W A S D', { r: 2.5 }); abu.rest = 'idle';
    forget(); await converse(k, abu, 'arr-sign', { shot: over }); await converse(k, abu, 'arr-bag', { shot: over }); own = false; pose = null; drop();
    // he pulls it to the boot of his taxi and leaves it there
    if (abu.m?.b) { let was = k.t; bag.to(abu.x, abu.z); abu.after = () => { const dt = Math.min(0.05, k.t - was); was = k.t; abu.root.updateMatrixWorld(true); bag.step(abu.m.b, { x: abu.x, z: abu.z, face: abu.yaw, speed: abu.v }, dt, air.foot); }; abu.m.hands.R = 'fist'; abu.near = 0.35; abu.go(air.at(BAG[0] + 0.1, BAG[1] - 0.75)); const e = k.t + 4; await until(() => !abu.to || k.t > e); abu.go(null); await wait(0.35); abu.after = null; abu.m.hands.R = null; abu.near = undefined; }
    bag.set(air.at(BAG[0], 0)[0], w.geo.foot(...air.at(...BAG)), air.at(...BAG)[1], 0.3);
    await converse(k, abu, 'arr-in', { shot: over }); } else { own = false; pose = null; drop(); }

    /* ---------- 2. his taxi: he talks, you answer ---------- */
    words('The road to Amman'); await wait(1); plane(); folk.stop(); bag.group.visible = false; air.road(); w.setTime('drive');
    Object.assign(taxi, { x: X + LANES[2], z: ZR, y: air.Y, yaw: Math.PI, vx: 0, vz: 0 }); w.hold = { x: taxi.x, y: air.Y, z: ZR, face: Math.PI }; abu.held = abu.seated = true; abu.x = taxi.x; abu.z = taxi.z; abu.y = air.Y;
    w.pos.set(taxi.x, air.Y, ZR); /* you first: src/drive drops the full car, with clear windows and people in it, when you are over 45 m away */ await w.drive.hero.show(taxi); const g = w.drive.hero.model, other = { ...g, info: { seat: [-g.info.seat[0], g.info.seat[1], g.info.seat[2]] }, steer: { position: L.set(-g.steer.position.x, g.steer.position.y - 0.16, g.steer.position.z - 0.12).clone() } };
    // the others on the road: a few overtake you, more come towards you on the far side
    const mates = await Promise.all([['suv', '#e9eaea', 1, 34], ['saloon', '#d9dcde', -1, 27], ['pickup', '#f1f1ee', -2, 24], ['hybrid', '#5a6066', 0, 38], ['van', '#efefec', -1, 25], ['classic', '#e2ab1c', 1, 31], ['suv', '#23262a', -2, 29]].slice(0, w.low ? 3 : 7).map(([c, color, lane, speed], i) => k.car(c, { x: X + (lane < 0 ? -LANES[lane + 3] : LANES[lane]), z: ZR - 90 - i * 85, yaw: lane < 0 ? 0 : Math.PI }, color).then((o) => Object.assign(o, { lane, speed, free: false }))));
    let v = 0, bob = 0;
    w.fly(true); document.body.classList.add('film'); const film = makeFilm(w, { taxi, model: g, him: () => ({ root: abu.root, b: abu.m?.b }), me: () => ({ root: w.me, b: w.move?.b }) }); k.own(film.free); w.film = film;
    abu.after = () => { abu.root.position.set(taxi.x, taxi.y, taxi.z); sit(abu.root, g, taxi); gesture(w, abu, abu.root, { hands: [g.info.seat[0] > 0 ? 'R' : 'L'], face: taxi.yaw, size: 0.9 }); };
    pose = (me, dt) => {
      me.visible = true; me.position.set(taxi.x, taxi.y, taxi.z); sit(me, other, null, 1, 0.09); gesture(w, null, me, { face: taxi.yaw });
      film.pose(dt);
    };
    const roll = k.rule((dt) => { if (w.drive.hero.car !== taxi) w.drive.hero.show(taxi); v += (25 - v) * Math.min(1, dt * 0.7); air?.step(dt, v); taxi.spin += (v * dt) / 0.32; bob += dt; taxi.dive = 0.006 * Math.sin(bob * 7) ; taxi.lean = 0.006 * Math.sin(bob * 3.1); taxi.steer = 0.03 * Math.sin(bob * 0.9); for (const c of mates) { const there = c.lane < 0; c.z += (there ? v + c.speed : v - c.speed) * dt; c.spin += dt * 80; if (there ? c.z > ZR + 120 : c.z < ZR - 900) c.z += there ? -1150 : 1010; c.x = X + (there ? -LANES[c.lane + 3] : LANES[c.lane]); c.y = air.Y; c.vx = c.vz = 0; } film.step(dt, v); return null; });
    goal('Talk to Abu Laith'); await wait(1.2); light(); offer('Skip the ride'); if (quick) skip = true; const S = story.state; await wait(1.4);
    // he and you, one after the other; between two talks you see the road
    const shot = (who) => film.speaks(who), see = async (n, s) => { if (skip) return; film.show(n); const e = k.t + s; await until(() => skip || k.t > e); };
    let told = 0; const talk = async (id) => { if (skip) return null; air.near = Math.min(1, told++ / 13); return converse(k, abu, id, { shot, stop: () => skip }); };
    await see('drone', 5);
    const from = await talk('ride-where'); if (from !== null) S.from = FROM[from]; await talk('ride-where-2');
    await see('pass', 2.8); await talk('jo-bread'); await see('low', 2.6); await talk('jo-quiz');
    await see('far', 3.4); const why = await talk('ride-why'); if (why !== null) S.why = why; await talk('ride-grandpa');
    await see('chase', 3.2); await talk('ride-hills'); await see('nose', 2.6); await talk('ride-roman'); await talk('jo-empty'); await see('side', 3); await talk('jo-capital'); await talk('jo-circles'); await see('drone', 4); await talk('jo-pipe');
    await see('pass', 2.8); const m = await talk('ride-married'); if (m !== null) S.married = [false, true, null][m]; await talk('ride-married-2'); await see('far', 3.2); await talk('jo-water');
    await see('low', 2.6); taxi.hurt = 0.72; await see('chase', 3); story.save(); offer(null);

    /* ---------- 3. downtown: the taxi "rests" ---------- */
    words('Downtown Amman'); await wait(1); roll(); pose = null; abu.after = null; w.fly(false); film.free(); w.setTime('day'); document.body.classList.remove('film'); w.hold = null; for (const c of mates) w.drive.remove(c); await w.drive.hero.show(null); air.hide();
    const B = w.buses, stop = (id) => B.stops[id], s1 = stop(411); await k.load(s1.x, s1.z, 200);
    const park = k.lot(s1.x - Math.sin(s1.t) * 20, s1.z - Math.cos(s1.t) * 20); Object.assign(taxi, { x: park.x, z: park.z, yaw: park.yaw, y: w.geo.foot(park.x, park.z), hurt: 0.72, spin: 0, dive: 0, lean: 0, steer: 0, sleep: 0, slope: undefined });
    for (const c of B.near) { c.s = Math.max(0, c.s - 600); c.fresh = 1; c.hold = 0; c.next = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); } const spot = k.free(...k.pave(s1.x - Math.sin(s1.t) * 9, s1.z - Math.cos(s1.t) * 9)); await w.go(...spot, Math.atan2(park.x - spot[0], park.z - spot[1])); abu.held = abu.seated = false; [abu.x, abu.z] = k.free(spot[0] + 1.6, spot[1] + 1); abu.root.rotation.set(0, 0, 0); abu.y = w.geo.foot(abu.x, abu.z);
    { const t = k.t; await wait(1.4); await until(() => k.t - t > 14 || !(w.city.left > 0 || w.city.stats.busy)); } light(); goal('');
    for (const id of ['down-smoke', 'down-middle', 'jo-theatre', 'down-bus']) await converse(k, abu, id);

    /* ---------- 4. the city bus, and the stop you miss ---------- */
    const inside = busCamera(w); k.own(() => { inside.end(); abu.after = null; abu.seated = false; }); let yaw0 = 0;
    // off the bus he stands beside you, on the same station and not in the street
    const beside = () => { const s = Math.sin(yaw0), c = Math.cos(yaw0), y = w.geo.foot(w.pos.x, w.pos.z); for (const [f, l] of [[1.3, -0.2], [-1.3, -0.2], [1.7, -0.6], [-1.7, -0.6], [0, -1.2]]) { const X = w.pos.x + s * f + c * l, Z = w.pos.z + c * f - s * l, q = B.lanes.foot(X, Z) === null ? k.free(X, Z) : w.city.push(X, Z, 0.34); if (Math.abs(w.geo.foot(...q) - y) < 0.12 && w.geo.street(...q).d > (B.lanes.foot(...q) === null ? 0.2 : -99)) return q; } return k.free(w.pos.x + 1.3, w.pos.z + 0.6); };
    const follow = () => { const r = B.riding; if (!r) { if (abu.held) { inside.end(); abu.held = abu.seated = false; [abu.x, abu.z] = beside(); abu.y = w.geo.foot(abu.x, abu.z); } else if (k.far([abu.x, abu.z]) > 2.4) abu.go([w.pos.x, w.pos.z], k.far([abu.x, abu.z]) > 6); else abu.go(null); return null; } abu.held = abu.seated = true; yaw0 = r.yaw; abu.to = null; abu.x = w.pos.x; abu.z = w.pos.z; abu.y = w.pos.y; abu.play(abu.base); return null; };
    abu.near = 1.6; k.rule(follow);
    // he sits beside you (buses.sit), and the hands talk along; during a talk the camera is in there with you
    abu.after = () => { B.sit(abu.root, abu.m, 'him'); if (B.riding) gesture(w, abu, abu.root, { hands: ['L'], face: B.riding.yaw, size: 0.8 }); };
    pose = (me, dt) => { if (!B.riding) return; gesture(w, null, me, { hands: ['R'], face: B.riding.yaw, size: 0.8 }); inside.step(dt, me, abu); };
    // a bus of this line comes round the corner; it waits for you, and nobody has to run
    const call = (no, i) => {
      const r = B.routes.find((q) => q.no === no), way = r.ways[0], n = way.stops.findIndex((q) => q[1] === i), c = B.list.find((q) => q.r === r && !q.near) ?? B.list.find((q) => q.r === r);
      Object.assign(c, { w: way, s: way.stops[n][0] - 95, next: n, v: 7, hold: 0, door: 0, pull: undefined, fresh: 1, jam: 10, stuck: 0, full: false }); let there = false, warned = k.t + 12;
      k.rule(() => { if (B.riding === c) { c.jam = Math.max(c.jam ?? 0, 10); c.pull = undefined; } else if (!there && c.next === n) { c.jam = Math.max(c.jam ?? 0, 10); there = c.hold > 0; if (c.v < 0.2 && k.far([c.x, c.z]) < 20 && k.t > warned) { warned = k.t + 6; hud.toast('Step back from the road, the bus wants to stop'); } } else if (there && !c.used) { c.hold = Math.max(c.hold, 3); } return null; }); return c;
    };
    let mine = null; k.rule(() => { if (B.riding && B.riding !== mine) { B.leave(); hud.toast('Wrong bus. It happens to everybody'); } return null; });
    const board = async (no, i, text) => {
      const q = stop(i), near = q.kind === 'platform' ? 1.7 : 3; if (k.far([q.x, q.z]) > near) await k.go([q.x, q.z], text, { r: near }); goal(`Wait for ${no === '99' ? 'the fast bus' : 'bus'} ${no}`, [q.x, q.z]); const c = (mine = call(no, i)); c.used = false; let said = false, seen = false;
      await until(() => { if (!seen && !w.flying && k.far([c.x, c.z]) < 34) { seen = true; w.look(c.yaw + Math.PI - 0.5, 0.14, 4.2); } /* along the stop, with the bus coming: never from the street, where the bus would stop between you and the camera */ if (!said && c.hold > 0) { said = true; goal(touch ? `Get on bus ${no}` : `Get on bus ${no} with B`, [q.x, q.z]); } return B.riding === c; }); c.used = true; goal(''); w.zoomTo(10); return c;
    };
    // the stops on the way are short, and you can sleep until yours
    const until_ = async (c, i, s) => { const n = c.w.stops.findIndex((q) => q[1] === i), S0 = c.w.stops[n][0]; await until(() => skip || !B.riding || c.s > S0 + s); if (skip && B.riding && c.s < S0 + s) { words('You close your eyes for a minute'); await wait(0.9); c.s = S0 + s; c.next = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); c.hold = 0; c.fresh = 1; await wait(0.8); light(); } skip = false; };
    // the bus is never faster than the talk: in Amman there is always traffic. left: talks still to come before place `at`
    let left = 0, at = null; k.rule(() => { const c = B.riding; if (c && at !== null && left > 0 && !skip) c.v = Math.min(c.v, Math.max(0, at - c.s) / (left * 24)); return null; });
    const aboard = (who) => { if (B.riding) inside.shot(who); }, gone = () => skip || !B.riding;
    const chat = async (c, i, s, ids) => { at = c.w.stops.find((q) => q[1] === i)[0] + s; left = ids.length; for (const id of ids) { if (!gone()) { await pause(4.5); if (!gone()) await converse(k, abu, id, { shot: aboard, stop: gone }); inside.end(); if (B.riding) w.zoomTo(10); } left--; } at = null; };
    const pause = async (s) => { const e = k.t + s; await until(() => skip || !B.riding || k.t > e); };

    for (let done = test === 'fast'; !done;) {
      const c = await board('36', 411, 'Go to the bus stop'); const short = k.rule(() => { if (B.riding === c && c.hold > 4 && c.at !== 514) c.hold = 4; if (c.next >= 0 && c.w.stops[c.next]?.[1] === 501) c.next++; return null; });
      offer('Sleep until the stop'); await chat(c, 501, -25, ['bus-old', 'bus-water', 'jo-statues', 'jo-gas', 'bus-age', 'bus-age-2', 'jo-petra', 'jo-mansaf']);
      await until_(c, 501, 30); offer(null); if (B.riding) { await converse(k, abu, 'bus-missed', { shot: aboard, stop: gone }); inside.end(); goal('Get off at the next stop'); offer('Sleep until the stop'); await chat(c, 514, -70, ['jo-five', 'jo-invite', 'jo-1946', 'jo-horn', 'jo-tomorrow', 'jo-door']); await until_(c, 514, -45); offer(null); }
      await until(() => !B.riding); mine = null; c.hold = Math.min(c.hold, 1.5); short(); done = k.far([stop(514).x, stop(514).z]) < 260; if (!done) { hud.toast('You got off too early. Back to the bus stop'); await k.dark(() => w.go(...k.free(...k.pave(s1.x, s1.z)), 0)); }
    }

    /* ---------- 5. the fast bus, back ---------- */
    if (test === 'fast') await w.go(stop(514).x, stop(514).z, 0);
    for (let done = false; !done;) {
      const c = await board('99', 46, 'Cross to the fast bus stop'); offer('Sleep until the stop'); await chat(c, 47, -85, ['fast-lane', 'jo-brt', 'jo-train', 'ride-stone', 'jo-rainbow', 'fast-lunch']); await until_(c, 47, -60); offer(null); goal(touch ? 'Get off when the door opens' : 'Get off with B when the door opens');
      await until(() => !B.riding); done = k.far([stop(47).x, stop(47).z]) < 420; if (!done) await k.dark(() => w.go(...k.free(...k.pave(stop(46).x, stop(46).z)), 0));
    }
    await wait(0.6); await converse(k, abu, 'fast-here'); await converse(k, abu, 'recap'); words('214 steps later. Rainbow Street.'); await wait(2.2);
  }

  async function begin() {
    if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return; } if (!w.gang) return;
    const kit = w.gang.kit; hud.unbanner(); kit.stop(); desk.take('arrival', stop); on = true; w.mission = 'Welcome home'; list();
    const r = await kit.run({ id: 'arrival', title: 'Welcome home', run }); if (r.how === 'stopped' && !on) return; on = false; w.mission = null; desk.free('arrival');
    if (r.how === 'done') { story.state.arrived = 1; story.save(); after(true); } else if (r.how === 'failed') hud.banner('Something went wrong', [r.why], [['Go to Rainbow Street', () => { hud.unbanner(); after(true); }], ['Try again', begin]], true); else list();
  }
  function stop() { if (!on) return; on = false; story.state.left = 1; story.save(); // the player stopped it: it does not start by itself again
    w.mission = null; w.gang.kit.stop(); if (w.buses.riding) w.buses.leave(); desk.free('arrival'); const lost = w.pos.z > 13000; if (lost) w.go(-388, -62, 1.1); list(); }
  return { get on() { return on; }, begin, stop, title: 'Welcome home' };
}
