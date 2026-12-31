// Chapters 1 and 2 of the story: the airport, Abu Laith's taxi, his questions, the bus, the missed stop, the fast bus. Then src/opening goes on.
//   makeStory(w).begin() plays it; src/opening starts it for a new player. What the player answers is kept: story.state.from, .why, .married
// Words: content/story-lines.json. The later chapters come by phone: src/story/inbox.js.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { sit } from '../drive/hero.js';
import { makeAirport, X, ZR } from './airport.js';
import { story } from './state.js';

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
    air ??= makeAirport(w); air.outside(); await w.go(...air.at(0, 1.6), 0); w.look(0, 0.06, 3.6); await until(() => w.drive);
    const taxi = await k.car('taxi', { x: air.at(3.4, 0)[0], z: air.at(0, 16.5)[1], yaw: -Math.PI / 2 }, '#f2b80c'); taxi.free = false;
    const abu = await k.npc('abu-laith', ...air.at(2.2, 13.2), Math.PI, { hp: 9999, max: 9999 }); abu.base = abu.rest = abu.acts.wave ? 'wave' : 'idle';
    const crowd = [['omar-student', -5, 9, 2.6, 'idle'], ['leen-student', -5.9, 10, 1.6, 'idle'], ['salem', 12, 6, -2.2, 'idle'], ['dana', 10.9, 5.2, 1, 'idle'], ['faris-cashier', -13, 10, 0, 'walk'], ['hamzeh', 17, 9.4, 0, 'walk']].slice(0, w.low ? 3 : 6);
    const folk = await Promise.all(crowd.map(([m, x, z, f]) => k.npc(m, ...air.at(x, z), f, { title: '', hp: 9999, max: 9999 }))); let turnAt = 0;
    const plane = k.rule((dt) => { air?.step(dt); if (k.t > turnAt) { turnAt = k.t + 14; folk.forEach((p, i) => { if (crowd[i][4] === 'walk') p.go(air.at(crowd[i][1] + (Math.floor(k.t / 14) % 2 ? 0 : -26), crowd[i][2])); }); } return null; });
    const bag = suitcase(); w.scene.add(bag); k.own(() => bag.removeFromParent()); let own = true;
    pose = () => { if (!own) return; const f = w.face, x = w.pos.x - Math.sin(f) * 0.62 - Math.cos(f) * 0.22, z = w.pos.z - Math.cos(f) * 0.62 + Math.sin(f) * 0.22; bag.position.set(x, w.geo.foot(x, z), z); bag.rotation.set(-0.42, f, 0, 'YXZ'); };
    await wait(1.6); light(); goal(''); const test = new URLSearchParams(location.search).get('arrival'), quick = test === 'bus' || test === 'fast'; // for tests: straight to the bus
    if (!quick) {
    { const t = k.t, f = 0; await until(() => { const q = Math.min(1, (k.t - t) / 4.5), e = q * q * (3 - 2 * q); w.look(f + 2.5 * (1 - e), 0.2 - 0.1 * e, 7 - 3.4 * e); return q >= 1; }); }
    await k.go([abu.x, abu.z], touch ? 'Somebody is waving. Walk to him' : 'Somebody is waving. Walk to him with W A S D', { r: 2.5 }); abu.rest = 'idle';
    await k.talk('arr-sign', ['How did you know?', 'Do I look lost?'], abu);
    await k.talk('arr-bag', ['Rainbow Street, please'], abu); own = false; pose = null;
    bag.position.set(air.at(6.4, 0)[0], w.geo.foot(...air.at(6.4, 14.4)), air.at(0, 14.4)[1]); bag.rotation.set(0, 0.4, 0);
    await k.talk('arr-rainbow', ['The meter works?', 'Everything? Oh no'], abu); } else { own = false; pose = null; }

    /* ---------- 2. his taxi: he talks, you answer ---------- */
    words('The road to Amman'); await wait(1); plane(); for (const p of folk) p.remove(); bag.visible = false; air.road();
    Object.assign(taxi, { x: X + 10.9, z: ZR, y: air.Y, yaw: Math.PI, vx: 0, vz: 0 }); w.hold = { x: taxi.x, y: air.Y, z: ZR, face: Math.PI }; abu.held = abu.seated = true; abu.x = taxi.x; abu.z = taxi.z; abu.y = air.Y;
    await w.drive.hero.show(taxi); const g = w.drive.hero.model, other = { ...g, info: { seat: [-g.info.seat[0], g.info.seat[1], g.info.seat[2]] }, steer: { position: L.set(-g.steer.position.x, g.steer.position.y - 0.16, g.steer.position.z - 0.12).clone() } };
    const mates = await Promise.all([['saloon', '#d9dcde'], ['classic', '#6d2230'], ['mini', '#2f6fb0'], ['hybrid', '#efefec']].slice(0, w.low ? 2 : 4).map(([c, color], i) => k.car(c, { x: X + (i % 2 ? 7.1 : -9), z: ZR - 60 - i * 70, yaw: i % 2 ? Math.PI : 0 }, color))); for (const c of mates) c.free = false;
    let v = 0, view = 0, since = 0, bob = 0; const SHOTS = [
      [[2.6, 1.25, 3.3], [0, 0.95, 0.2], 40], [[0, 1.24, 0.98], [0, 1.02, -0.4], 62], [[0.02, 1.24, -1.02], [-0.12, 1.08, 1.2], 58], [[-3.1, 1.0, 1.1], [0.1, 1.1, 0.1], 38], [[5.5, 3.4, -8.5], [0, 0.9, 4], 46]];
    const cut = (n) => { view = n; since = k.t; };
    w.fly(true); document.body.classList.add('film'); const fov = w.cam.fov; k.own(() => { w.cam.fov = fov; w.cam.updateProjectionMatrix(); });
    abu.after = () => { abu.root.position.set(taxi.x, taxi.y, taxi.z); sit(abu.root, g, taxi); };
    pose = (me) => {
      me.visible = true; me.position.set(taxi.x, taxi.y, taxi.z); sit(me, other, null, 1, 0.09);
      const [a, b, f] = SHOTS[view], q = (k.t - since) * 0.02, tall = w.cam.aspect < 1; g.body.updateWorldMatrix(true, false); g.body.localToWorld(V.set(a[0] + q, a[1], a[2])); g.body.localToWorld(L.set(...b)); w.cam.position.copy(V); w.cam.lookAt(L); const n = tall ? Math.min(82, f * 1.45) : f; if (w.cam.fov !== n) { w.cam.fov = n; w.cam.updateProjectionMatrix(); }
    };
    const roll = k.rule((dt) => { v += (25 - v) * Math.min(1, dt * 0.7); air?.step(dt, v); taxi.spin += (v * dt) / 0.32; bob += dt; taxi.dive = 0.006 * Math.sin(bob * 7) ; taxi.lean = 0.006 * Math.sin(bob * 3.1); taxi.steer = 0.03 * Math.sin(bob * 0.9); mates.forEach((c, i) => { const same = i % 2, s = same ? 25 - 19 : 25 + 23; c.z += s * dt; c.spin += dt * 60; c.x = X + (same ? 7.1 : -9); if (c.z > ZR + 90) c.z -= 330 + i * 37; c.y = air.Y; c.vx = c.vz = 0; }); return null; });
    goal('Talk to Abu Laith'); await wait(1.2); light(); offer('Skip the ride'); if (quick) skip = true; const S = story.state; await wait(1.4);
    const talk = async (shot, id, answers) => { if (skip) return 0; cut(shot); return k.talk(id, answers, abu); }, see = async (shot, s) => { if (skip) return; cut(shot); const e = k.t + s; await until(() => skip || k.t > e); };
    await see(4, 1.8);
    const from = await talk(1, 'ride-where', FROM); if (!skip) S.from = FROM[from]; await talk(1, ['ride-gulf', 'ride-america', 'ride-germany'][from], [['Yours too?', "It's a big country", "I'm never late"][from]]);
    await see(0, 3); await talk(2, 'ride-hills', ['Seven?']);
    const why = await talk(1, 'ride-why', ['My grandfather left me his house', 'For the food', "It's a long story"]); if (!skip) S.why = why;
    await see(3, 1.6); await talk(1, 'ride-grandpa', [['You knew him?', 'And for Abu Saleem, my grandfather', 'It begins with Abu Saleem'][why], 'I am not paying that']);
    await see(4, 3); await talk(2, 'ride-roman', ['Copied. Sure']);
    const m = await talk(1, 'ride-married', ['No', 'Yes', 'Is that on the meter?']); if (!skip) S.married = m === 1; await talk(1, m === 1 ? 'ride-taken' : 'ride-single', [m === 1 ? 'Can we go back to history?' : 'Please, no list']);
    await see(0, 2.6); taxi.hurt = 0.72; await see(3, 2.2); story.save(); offer(null);

    /* ---------- 3. downtown: the taxi "rests" ---------- */
    words('Downtown Amman'); await wait(1); roll(); pose = null; abu.after = null; w.fly(false); w.cam.fov = fov; w.cam.updateProjectionMatrix(); document.body.classList.remove('film'); w.hold = null; for (const c of mates) w.drive.remove(c); await w.drive.hero.show(null); air.hide();
    const B = w.buses, stop = (id) => B.stops[id], s1 = stop(411); await k.load(s1.x, s1.z, 200);
    const park = k.lot(s1.x - Math.sin(s1.t) * 20, s1.z - Math.cos(s1.t) * 20); Object.assign(taxi, { x: park.x, z: park.z, yaw: park.yaw, y: w.geo.foot(park.x, park.z), hurt: 0.72, spin: 0, dive: 0, lean: 0, steer: 0, sleep: 0, slope: undefined });
    for (const c of B.near) { c.s = Math.max(0, c.s - 600); c.fresh = 1; c.hold = 0; c.next = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); } const spot = k.free(...k.pave(s1.x - Math.sin(s1.t) * 9, s1.z - Math.cos(s1.t) * 9)); await w.go(...spot, Math.atan2(park.x - spot[0], park.z - spot[1])); abu.held = abu.seated = false; [abu.x, abu.z] = k.free(spot[0] + 1.6, spot[1] + 1); abu.root.rotation.set(0, 0, 0); abu.y = w.geo.foot(abu.x, abu.z);
    { const t = k.t; await wait(1.4); await until(() => k.t - t > 14 || !(w.city.left > 0 || w.city.stats.busy)); } light(); goal('');
    await k.talk('down-smoke', ['It is on fire', 'Resting. Of course'], abu); await k.talk('down-middle', ['It smells like bread and coffee'], abu); await k.talk('down-bus', ['How long is "later"?'], abu);

    /* ---------- 4. the city bus, and the stop you miss ---------- */
    const follow = () => { const r = B.riding; if (!r) { if (abu.held) { abu.held = false; [abu.x, abu.z] = k.free(w.pos.x + 1.3, w.pos.z + 0.6); abu.y = w.geo.foot(abu.x, abu.z); } else if (k.far([abu.x, abu.z]) > 2.4) abu.go([w.pos.x, w.pos.z], k.far([abu.x, abu.z]) > 6); else abu.go(null); return null; } abu.held = true; abu.to = null; abu.x = w.pos.x; abu.z = w.pos.z; abu.y = w.pos.y; abu.play(abu.base); return null; };
    abu.near = 1.6; k.rule(follow);
    pose = () => { const r = B.riding; if (!r) return; const f = r.yaw; abu.root.position.set(w.pos.x + Math.sin(f) * 0.95 - Math.cos(f) * 0.12, w.pos.y, w.pos.z + Math.cos(f) * 0.95 + Math.sin(f) * 0.12); abu.root.rotation.set(0, f + Math.PI, 0); };
    // a bus of this line comes round the corner; it waits for you, and nobody has to run
    const call = (no, i) => {
      const r = B.routes.find((q) => q.no === no), way = r.ways[0], n = way.stops.findIndex((q) => q[1] === i), c = B.list.find((q) => q.r === r && !q.near) ?? B.list.find((q) => q.r === r);
      Object.assign(c, { w: way, s: way.stops[n][0] - 95, next: n, v: 7, hold: 0, door: 0, pull: undefined, fresh: 1, jam: 10 }); let there = false, warned = k.t + 12;
      k.rule(() => { if (B.riding === c) { c.jam = Math.max(c.jam ?? 0, 10); c.pull = undefined; } else if (!there && c.next === n) { c.jam = Math.max(c.jam ?? 0, 10); there = c.hold > 0; if (c.v < 0.2 && k.far([c.x, c.z]) < 20 && k.t > warned) { warned = k.t + 6; hud.toast('Step back from the road, the bus wants to stop'); } } else if (there && !c.used) { c.hold = Math.max(c.hold, 3); } return null; }); return c;
    };
    let mine = null; k.rule(() => { if (B.riding && B.riding !== mine) { B.leave(); hud.toast('Wrong bus. It happens to everybody'); } return null; });
    const board = async (no, i, text) => {
      const q = stop(i), near = q.kind === 'platform' ? 1.7 : 3; if (k.far([q.x, q.z]) > near) await k.go([q.x, q.z], text, { r: near }); goal(`Wait for ${no === '99' ? 'the fast bus' : 'bus'} ${no}`, [q.x, q.z]); const c = (mine = call(no, i)); c.used = false; let said = false;
      await until(() => { if (!said && c.hold > 0) { said = true; goal(touch ? `Get on bus ${no}` : `Get on bus ${no} with B`, [q.x, q.z]); } return B.riding === c; }); c.used = true; goal(''); w.zoomTo(10); return c;
    };
    // the stops on the way are short, and you can sleep until yours
    const until_ = async (c, i, s) => { const n = c.w.stops.findIndex((q) => q[1] === i), S0 = c.w.stops[n][0]; await until(() => skip || !B.riding || c.s > S0 + s); if (skip && B.riding && c.s < S0 + s) { words('You close your eyes for a minute'); await wait(0.9); c.s = S0 + s; c.next = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); c.hold = 0; c.fresh = 1; await wait(0.8); light(); } skip = false; };
    const say = async (id, answers) => { if (skip || !B.riding) return 0; const q = k.talk(id, answers, abu); w.look(B.riding.yaw + 3.74, 0.16, 8.5); const r = await q; if (B.riding) w.zoomTo(10); return r; }, pause = async (s) => { const e = k.t + s; await until(() => skip || !B.riding || k.t > e); };

    for (let done = test === 'fast'; !done;) {
      const c = await board('36', 411, 'Go to the bus stop'); const short = k.rule(() => { if (B.riding === c && c.hold > 4 && c.at !== 514) c.hold = 4; if (c.next >= 0 && c.w.stops[c.next]?.[1] === 501) c.next++; return null; });
      await pause(5); offer('Sleep until the stop'); await say('bus-old', ['Full of people?', 'And now?']); await pause(7); await say('bus-water', ['A river? Here?']); await pause(7);
      if (!skip) { const a = await say('bus-age', ['Thirty', 'Sixty?']); await say(a ? 'bus-rude' : 'bus-young', [a ? 'Sorry!' : 'Thank you']); }
      await until_(c, 501, 30); offer(null); if (B.riding) { await say('bus-missed', ['ME?!']); goal('Get off at the next stop'); offer('Sleep until the stop'); await until_(c, 514, -45); offer(null); }
      await until(() => !B.riding); mine = null; c.hold = Math.min(c.hold, 1.5); short(); done = k.far([stop(514).x, stop(514).z]) < 260; if (!done) { hud.toast('You got off too early. Back to the bus stop'); await k.dark(() => w.go(...k.free(...k.pave(s1.x, s1.z)), 0)); }
    }

    /* ---------- 5. the fast bus, back ---------- */
    if (test === 'fast') await w.go(stop(514).x, stop(514).z, 0);
    for (let done = false; !done;) {
      const c = await board('99', 46, 'Cross to the fast bus stop'); await pause(3); offer('Sleep until the stop'); await say('fast-lane', ['It is so quiet']); await pause(5); await say('ride-stone', ['Which one is mine?']); await pause(5); await say('fast-lunch', ['My grandfather\'s key?', 'I am already hungry']); await until_(c, 47, -60); offer(null); goal(touch ? 'Get off when the door opens' : 'Get off with B when the door opens');
      await until(() => !B.riding); done = k.far([stop(47).x, stop(47).z]) < 420; if (!done) await k.dark(() => w.go(...k.free(...k.pave(stop(46).x, stop(46).z)), 0));
    }
    await wait(0.6); await k.talk('fast-here', ['Close. Right'], abu); words('214 steps later. Rainbow Street.'); await wait(2.2);
  }

  function suitcase() {
    const g = new T.Group(), a = new T.MeshStandardMaterial({ color: '#23485c', roughness: 0.45 }), b = new T.MeshStandardMaterial({ color: '#1a1c1e', roughness: 0.6 }), add = (q, m) => { const o = new T.Mesh(q, m); o.castShadow = true; g.add(o); };
    add(new T.BoxGeometry(0.42, 0.62, 0.24, 1, 1, 1).translate(0, 0.38, 0), a); for (const x of [-0.12, 0, 0.12]) add(new T.BoxGeometry(0.02, 0.6, 0.26).translate(x, 0.38, 0), b); for (const x of [-0.13, 0.13]) add(new T.CylinderGeometry(0.008, 0.008, 0.42, 6).translate(x, 0.88, -0.09), b); add(new T.BoxGeometry(0.28, 0.03, 0.03).translate(0, 1.09, -0.09), b); for (const x of [-0.17, 0.17]) add(new T.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateZ(Math.PI / 2).translate(x, 0.035, -0.06), b); return g;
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
