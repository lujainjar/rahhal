// The races by the Dead Sea: the hill climb on the real road up to the Panorama, and drifting at night on a lot by the shore.
// race(w, { mode: 'climb' | 'drift', car: { kind, color }, rival: { name, kind, color, skill } }) takes over the picture until it is over,
// and resolves to { how: 'finish' | 'quit' | 'wrecked', time, score, medal, won }. See window.indoors in src/city/main.js.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { hud } from '../ui/hud.js';
import '../ui/meters.js'; // hud.clock
import { CARS_ } from '../city/cars.js';
import { Body, specOf, wall, clash } from '../drive/physics.js';
import { makeHero, sit } from '../drive/hero.js';
import { makeCarSound } from '../drive/carsound.js';
import { makeGround, makeTrack, drive, HALF, RAIL, ROCK } from './track.js';
import { makePlace, LOT } from './scene.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const RECORD = '2:23.639'; // the real record of the yearly hill climb on this road
// seconds for the climb (a scripted driver in the coupe needs about 180), points for drifting (it makes about 6300)
const MEDALS = { climb: { gold: 183, silver: 205, bronze: 238 }, drift: { gold: 6000, silver: 4000, bronze: 2000 } };
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

let kept = null, auto = false, seen = true, now = null;
export const test = {
  drive(on = true) { auto = on; }, // a scripted driver takes the wheel
  picture(on) { seen = on; }, // off: only the rules run, to get through a race fast
  get state() { return now?.state() ?? null; },
  get place() { return kept; },
};

async function load(w) {
  if (kept) return kept;
  const [data, grid] = await Promise.all([fetch(`${w.base}deadsea/road.json`).then((r) => r.json()), fetch(`${w.base}deadsea/height.bin`).then((r) => r.arrayBuffer())]);
  const dem = makeGround(data, new Int16Array(grid)), track = makeTrack(data, dem), place = await makePlace(w, data, dem, track);
  return (kept = { data, track, place });
}

export async function race(w, { mode = 'climb', car = { kind: 'coupe', color: '#a01414' }, rival = null } = {}) {
  if (now) throw new Error('a race is already on');
  now = { state: () => ({ phase: 'loading' }) };
  const drifting = mode === 'drift'; if (drifting) rival = null;
  let K, heroes, me;
  try {
    hud.toast('Going down to the Dead Sea…');
    if (w.drive?.car) await w.drive.leave();
    if (w.buses?.riding) w.buses.leave();
    if (w.flying) w.setFly(false);
    K = await load(w);
    while (document.body.classList.contains('menu')) await new Promise((r) => setTimeout(r, 100));
    heroes = [car, rival].filter(Boolean).map(() => makeHero({ scene: K.place.scene, city: w.city, low: w.low, base: w.base }));
    await Promise.all([car, rival].filter(Boolean).map((c, i) => heroes[i].load(c.kind)));
  } catch (e) { now = null; throw e; }
  const { track, place } = K, { scene } = place, low = w.low, renderer = w.renderer, snd = makeCarSound(w);
  place.night(drifting);

  /* ---------- the cars ---------- */
  const make = (c, at) => new Body(specOf(CARS_, c.kind), w.city.K[c.kind].dim, { ...at, color: c.color });
  const startAt = (lat) => { const a = track.spot(track.start - 1, lat); return { ...a, seg: track.start - 1 }; };
  const first = drifting ? { x: place.lot.x + place.loop[24][0], z: place.lot.z + place.loop[24][1], y: place.lot.y, yaw: -Math.PI / 2 } : startAt(rival ? -1.8 : 0);
  const o = make(car, first); o.seg = drifting ? 0 : track.start - 1;
  const other = rival && make(rival, startAt(1.8)); if (other) other.seg = track.start - 1;
  const cars = [o, other].filter(Boolean);
  await Promise.all(cars.map((c, i) => heroes[i].show(c)));
  const skill = clamp(rival?.skill ?? 0.9, 0.8, 1), v0 = drifting ? null : track.speeds(o.S, 1), v1 = other && track.speeds(other.S, 0.45 + 0.55 * skill);

  const at = {}, floorAt = {};
  const env = (b) => drifting ? { floor: () => place.lot.y + 0.05, road: () => 1 } : {
    floor(x, z) { const l = track.locate(x, z, b.seg, 10, floorAt), a = Math.abs(l.lat); return a < 5 ? l.h + (a < 3.9 ? 0.03 : 0) : place.height(x, z); },
    road(x, z) { return Math.abs(track.locate(x, z, b.seg, 6, floorAt).lat) < HALF + 0.3 ? 1 : 0; },
  };
  cars.forEach((c) => (c.env = env(c)));

  /* ---------- the player in the seat ---------- */
  me = w.me;
  const was = me && { parent: me.parent, p: me.position.clone(), q: me.quaternion.clone(), visible: me.visible };
  if (me) { scene.add(me); me.visible = true; }

  /* ---------- the picture ---------- */
  const keep = { tone: renderer.toneMapping, exposure: renderer.toneMappingExposure, auto: renderer.shadowMap.autoUpdate };
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = drifting ? 1.05 : 0.9; renderer.shadowMap.autoUpdate = false;
  const cam = new T.PerspectiveCamera(58, 1, 0.3, place.far), size = new T.Vector2();
  let comp = null;
  if (!low) { comp = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new RenderPass(scene, cam)); comp.addPass(new OutputPass()); }
  let wide = 0, high = 0;
  function picture() {
    if (innerWidth !== wide || innerHeight !== high) { wide = innerWidth; high = innerHeight; cam.aspect = wide / high; cam.updateProjectionMatrix(); renderer.getDrawingBufferSize(size); comp?.setPixelRatio(1); comp?.setSize(size.x, size.y); }
    comp ? comp.render() : (renderer.setRenderTarget(null), renderer.render(scene, cam));
  }
  let camYaw = o.yaw, camY = null;
  function chase(dt) {
    const v = o.v, back = o.vx * Math.sin(o.yaw) + o.vz * Math.cos(o.yaw) < -2;
    // behind the car, looking a little into the bend ahead
    let want = v > 6 && !back ? o.yaw + clamp(wrap(Math.atan2(o.vx, o.vz) - o.yaw), -0.5, 0.5) * 0.5 : o.yaw;
    if (!drifting) { const p = track.spot(o.seg + 5 + v * 0.1); want += clamp(wrap(Math.atan2(p.x - o.x, p.z - o.z) - want), -0.6, 0.6) * 0.3; }
    camYaw += wrap(want - camYaw) * Math.min(1, dt * 4.5);
    const tall = cam.aspect < 1, d = (tall ? 7.4 : 6.1) + v * 0.018 + (drifting ? 2.5 : 0), h = (tall ? 2.9 : 2.3) + (drifting ? 2.2 : 0);
    const x = o.x - Math.sin(camYaw) * d, z = o.z - Math.cos(camYaw) * d, ground = drifting ? place.lot.y : place.height(x, z), y = Math.max(o.y + h, ground + 0.9);
    camY = camY === null || Math.abs(camY - y) > 6 ? y : camY + (y - camY) * Math.min(1, dt * 7);
    cam.position.set(x, camY, z); cam.lookAt(o.x + Math.sin(camYaw) * 4, o.y + 1.05 + Math.sin(o.tilt) * 4, o.z + Math.cos(camYaw) * 4);
    const fov = (tall ? 72 : 56) + Math.min(14, v * 0.22); if (Math.abs(fov - cam.fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }
  let lamp = null;
  if (drifting) { lamp = new T.SpotLight('#fff1d0', 500, 45, 0.55, 0.6, 1.6); scene.add(lamp, lamp.target); }

  /* ---------- the screen ---------- */
  const body = document.body.classList, goalBox = document.getElementById('goal'), goalWas = goalBox && [...goalBox.children].map((e) => e.textContent);
  body.add('away'); body.remove('talking'); hud.quiet(); for (const id of ['car', 'enter', 'steal']) hud.action(id, null);
  const touch = matchMedia('(pointer:coarse)').matches || low, held = { gas: 0, back: 0, hand: 0, horn: 0 }, stick = { x: 0, y: 0 };
  const pad = document.getElementById('pad'), padMove = (e) => { if (e.type !== 'pointerdown' && !pad.hasPointerCapture(e.pointerId)) return; const r = pad.getBoundingClientRect(), a = (e.clientX - r.left - 60) / 50, b = (e.clientY - r.top - 60) / 50, l = Math.max(1, Math.hypot(a, b)); stick.x = a / l; stick.y = b / l; }, padEnd = () => (stick.x = stick.y = 0);
  const PAD = { pointerdown: padMove, pointermove: padMove, pointerup: padEnd, pointercancel: padEnd };
  for (const k in PAD) pad?.addEventListener(k, PAD[k]);
  if (touch) for (const [id, label] of [['gas', 'Gas'], ['back', 'Brake'], ['hand', 'Slide'], ['horn', 'Horn']]) hud.action('race-pad-' + id, { label, key: 'none-' + id, round: true, press: () => (held[id] = 1), release: () => (held[id] = 0) });
  const map = document.querySelector('#map canvas');
  function drawMap() {
    if (!map) return; const n = Math.round((map.clientWidth || 160) * Math.min(2, devicePixelRatio)); if (map.width !== n) map.width = map.height = n;
    const g = map.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#262c30'; g.fillRect(0, 0, n, n);
    const pts = drifting ? place.loop.map(([x, z]) => [place.lot.x + x, place.lot.z + z]) : track.P.slice(track.start, track.finish + 1).map((p) => [p.x, p.z]);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = (n * 0.66) / Math.max(x1 - x0, z1 - z0);
    const to = (x, z) => [n / 2 + (x - (x0 + x1) / 2) * k, n / 2 + (z - (z0 + z1) / 2) * k], dot = ([x, z], color, r) => { g.beginPath(); g.arc(...to(x, z), r * n, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = n * 0.012; g.strokeStyle = '#101416'; g.stroke(); };
    g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...to(...p))); if (drifting) g.closePath(); g.lineJoin = 'round'; g.lineWidth = n * 0.028; g.strokeStyle = '#e9e4d6'; g.stroke();
    if (!drifting) { dot(pts[0], '#4cc16a', 0.036); dot(pts.at(-1), '#ffc91f', 0.042); }
    if (other) dot([other.x, other.z], '#ff5148', 0.034);
    dot([o.x, o.z], '#3fa9ff', 0.038);
  }
  let shown = '';
  const tell = (label, secs, title, text) => { hud.clock(secs, label); const k = `${title}|${text}`; if (k !== shown) { shown = k; hud.goal(title, text); } };

  /* ---------- the rules ---------- */
  let phase = 'count', t = -3.2, time = 0, penalty = 0, end = 0, result = null, said = 0, frames = 0, points = 0, mult = 1, sliding = 0, calm = 9, side = 0, nextMark = 0, rivalTime = null, done;
  const finished = new Promise((r) => (done = r)), medalFor = (v) => Object.entries(MEDALS[drifting ? 'drift' : 'climb']).find(([, m]) => (drifting ? v >= m : v <= m))?.[0] ?? null;
  const resolve = (how) => ({ how, time: Math.round(time * 1000) / 1000, score: Math.round(drifting ? points : how === 'finish' ? (track.length / time) * 36 : 0), medal: how === 'finish' ? medalFor(drifting ? points : time) : null, won: false });
  function over(how) {
    if (result) return; result = resolve(how); phase = 'done'; end = 0;
    result.won = how === 'finish' && (rival ? rivalTime === null : !!result.medal);
    if (how === 'quit') return leave();
    const m = result.medal ? `${result.medal[0].toUpperCase()}${result.medal.slice(1)} medal` : 'No medal';
    const lines = how === 'wrecked' ? ['The car is wrecked.'] : drifting ? [`${result.score} points`, m] : [`Time ${clock(time)}`, m, rival ? (result.won ? `You beat ${rival.name}` : `${rival.name} got there first`) : '', `Real record on this road: ${RECORD}`];
    hud.banner(how === 'wrecked' ? 'Wrecked' : drifting ? 'Time is up' : 'Finish', lines, [['Continue', leave]], how === 'wrecked');
  }
  function reset(c, seg) {
    const p = drifting ? { x: place.lot.x + place.loop[24][0], z: place.lot.z + place.loop[24][1], y: place.lot.y, yaw: -Math.PI / 2 } : track.spot(seg, c === o ? 0 : 1.2);
    Object.assign(c, { x: p.x, z: p.z, y: p.y + 0.05, yaw: p.yaw, vx: 0, vz: 0, vy: 0, w: 0, stuck: 0, air: false, slope: undefined, wait: c === o ? 0 : 3 });
    if (c === o) { camY = null; camYaw = p.yaw; }
  }
  const back = () => { if (phase !== 'run' || drifting) return reset(o, o.seg); penalty += 3; reset(o, o.seg); hud.toast('Back on the road: 3 seconds lost', 'bad'); };
    hud.action('race-quit', { label: 'Leave the race', key: 'KeyQ', press: () => (result ? leave() : over('quit')) });
  hud.action('race-return', { label: drifting ? 'Back to the loop' : 'Back to the road', key: 'KeyR', press: back });

  function rails(c, i) {
    if (drifting) {
      for (const f of [1, -1]) for (const l of [1, -1]) {
        const si = Math.sin(c.yaw), co = Math.cos(c.yaw), x = c.x + si * c.hl * f + co * c.hw * l, z = c.z + co * c.hl * f - si * c.hw * l, dx = x - place.lot.x, dz = z - place.lot.z;
        if (Math.abs(dx) > LOT.x) bump(c, i, x, z, wall(c, x, z, -Math.sign(dx), 0, Math.abs(dx) - LOT.x));
        if (Math.abs(dz) > LOT.z) bump(c, i, x, z, wall(c, x, z, 0, -Math.sign(dz), Math.abs(dz) - LOT.z));
      }
      return;
    }
    for (const f of [1, -1]) for (const l of [1, -1]) {
      const si = Math.sin(c.yaw), co = Math.cos(c.yaw), x = c.x + si * c.hl * f + co * c.hw * l, z = c.z + co * c.hl * f - si * c.hw * l, q = track.locate(x, z, c.seg, 6, at), p = track.P[q.i], kind = p.side[q.lat > 0 ? 0 : 1];
      const lim = kind === 'rail' ? RAIL : kind === 'rock' ? ROCK : 0, deep = Math.abs(q.lat) - lim;
      if (lim && deep > 0 && deep < 2.5) { const d = -Math.sign(q.lat); bump(c, i, x, z, wall(c, x, z, p.tz * d, -p.tx * d, Math.min(deep, 0.4))); }
    }
  }
  function bump(c, i, x, z, v) {
    if (v < 2.5 || (c.boom ?? 0) > time + t) return; c.boom = time + t + 0.25;
    snd.crash(w.cam.position.x, w.cam.position.y, w.cam.position.z, v * (c === o ? 1 : 0.5)); if (v > 4) heroes[i].dent(c, x, z, v);
    if (c === o) c.hurt = Math.min(1, c.hurt + Math.max(0, v - 9) * 0.022);
  }

  const inputs = () => {
    const k = w.key; let f = (k.ArrowUp || k.KeyW || 0) - (k.ArrowDown || k.KeyS || 0) - stick.y, r = (k.ArrowRight || k.KeyD || 0) - (k.ArrowLeft || k.KeyA || 0) + stick.x;
    if (touch && Math.abs(f) < 0.6) f = 0;
    return { gas: clamp(f + held.gas - held.back, -1, 1), steer: clamp(-r, -1, 1), hand: k.Space || held.hand ? 1 : 0 };
  };
  // the scripted drifter: round an oval, full power, a pull on the handbrake to start each slide (numbers found by trying many)
  let aim = 0, stall = 0, reversing = 0;
  function drifter(dt) {
    const rel = () => { const q = Math.PI / 2 + (aim / 48) * Math.PI * 2; return [place.lot.x + Math.cos(q) * 27.13 - o.x, place.lot.z + Math.sin(q) * 25.42 - o.z]; };
    for (let n = 0; n < 48 && Math.hypot(...rel()) < 21.4; n++) aim++;
    const [dx, dz] = rel(), a = wrap(Math.atan2(dx, dz) - o.yaw), slip = wrap(Math.atan2(o.vx, o.vz) - o.yaw), bend = Math.abs(a) > 0.3 && o.v > 7;
    stall = o.v < 2 && time > 3 ? stall + dt : 0; if (stall > 1) { reversing = 1.2; stall = 0; }
    if ((reversing -= dt) > 0) return { gas: -1, steer: -Math.sign(a), hand: 0 };
    return { gas: o.v > 20 ? 0.2 : Math.abs(slip) > 0.9 ? 0.3 : 0.97, steer: clamp(a * 2.01 + (Math.abs(slip) > 0.4 ? slip * 0.87 : 0), -1, 1), hand: bend && time % 0.31 < 0.46 ? 1 : 0 };
  }

  function step(dt) {
    if (!dt) return picture(); // the menu is open
    t += dt; frames++;
    if (phase === 'count') {
      const n = Math.ceil(-t);
      if (t >= 0) { phase = 'run'; hud.banner('GO', [], []); said = 1.0; } else if (n <= 3 && n !== said) { said = n; hud.banner(String(n)); }
    } else if (said > 0 && phase === 'run' && (said -= dt) <= 0) hud.unbanner();
    if (phase === 'run') time += dt;
    const mine = auto ? (drifting ? drifter(dt) : drive(track, o, v0, o.seg, other ? -0.9 : 0)) : inputs();
    cars.forEach((c, i) => {
      let ctl;
      if (phase === 'count') ctl = { gas: 0, steer: 0, hand: 1 };
      else if (c === o) ctl = phase === 'done' || o.over ? { gas: o.u > 1 ? -0.7 : 0, steer: auto && !drifting ? drive(track, o, v0, o.seg).steer : mine.steer * 0.5, hand: o.u > 1 ? 0 : 1 } : mine;
      else ctl = (c.wait = (c.wait ?? 0) - dt) > 0 || c.seg > track.finish + 40 ? { gas: c.u > 1 ? -1 : 0, steer: 0, hand: 1 } : drive(track, c, v1, c.seg, Math.hypot(o.x - c.x, o.z - c.z) < 14 ? (track.locate(o.x, o.z, c.seg, 8, at).lat > 0 ? -1.6 : 1.6) : 0);
      if (phase === 'count') { c.stand(dt, c.env); return; }
      c.step(dt, ctl, c.env);
      if (!drifting) c.seg = track.locate(c.x, c.z, c.seg, 12, at).i;
      rails(c, i);
      // off the road for good, or lying stuck
      if (drifting && !auto) { c.stuck = c.v < 1.2 && Math.abs(ctl.gas) > 0.2 && phase === 'run' ? (c.stuck ?? 0) + dt : 0; if (c.stuck > 4) reset(c); }
      if (!drifting && !c.over) {
        const q = track.locate(c.x, c.z, c.seg, 6, at), off = Math.abs(q.lat);
        c.stuck = c.v < 1.2 && (Math.abs(ctl.gas) > 0.2 || off > 6) ? (c.stuck ?? 0) + dt : 0;
        if (c.stuck > 4 || off > 16 || c.y < q.h - 5) { if (c === o) back(); else reset(c, c.seg); }
      }
      c.was = ctl;
    });
    if (other) { const hit = clash(o, other); if (hit && hit.v > 1.5) { bump(o, 0, hit.x, hit.z, hit.v); bump(other, 1, hit.x, hit.z, hit.v); } }

    if (phase === 'run' && !drifting) {
      const total = () => time + penalty;
      if (nextMark < place.marks.length && o.seg >= place.marks[nextMark][1]) { hud.toast(`${place.marks[nextMark][0]} km  ${clock(total())}`, 'good'); nextMark++; }
      if (other && rivalTime === null && other.seg >= track.finish) rivalTime = time;
      if (o.seg >= track.finish) { time = total(); o.over = true; over('finish'); }
      else if (o.hurt >= 1) over('wrecked');
      else { const gone = clamp(track.P[o.seg].s - track.P[track.start].s, 0, track.length); tell('Time', total(), 'Hill climb', `${(gone / 1000).toFixed(1)} of ${(track.length / 1000).toFixed(1)} km · ${Math.round(track.P[o.seg].h)} m${other ? (track.P[other.seg].s > track.P[o.seg].s ? ` · ${rival.name} leads` : ' · you lead') : ''}`); }
    }
    if (drifting) {
      if (phase === 'run') {
        const slip = Math.atan2(Math.abs(o.s), o.u), on = o.v > 6 && slip > 0.22 && slip < 2;
        if (on) {
          const dir = Math.sign(o.s);
          if (calm > 0 && (calm < 2 && sliding > 0.5 || side && dir !== side && calm < 2)) { mult = Math.min(5, mult + 1); sliding = 0; }
          points += Math.min(slip, 1.2) * 57.3 * o.v * dt * 0.06 * mult; sliding += dt; calm = 0; side = dir;
        } else if ((calm += dt) > 2) { mult = 1; sliding = 0; }
        const left = Math.max(0, 90 - time); tell('Time left', left, 'Drift', `${Math.round(points)} points · ×${mult}`);
        if (time >= 90) { time = 90; over('finish'); }
      }
      for (const c of place.cones) {
        if (c.fly) { c.fly.t += dt; if (c.fly.t < 1.5) { c.position.x += c.fly.vx * dt; c.position.z += c.fly.vz * dt; c.fly.vy -= 9.8 * dt; c.position.y = Math.max(0.2, c.position.y + c.fly.vy * dt); if (c.position.y > 0.21) c.rotation.x += 9 * dt; else { c.fly.vx *= 0.9; c.fly.vz *= 0.9; c.rotation.x = Math.PI / 2; } } continue; }
        const dx = place.lot.x + c.position.x - o.x, dz = place.lot.z + c.position.z - o.z, si = Math.sin(o.yaw), co = Math.cos(o.yaw);
        if (Math.abs(dx * si + dz * co) < o.hl + 0.2 && Math.abs(dx * co - dz * si) < o.hw + 0.2) { c.fly = { t: 0, vx: o.vx * 0.9 + dx * 2, vz: o.vz * 0.9 + dz * 2, vy: 3 }; if (phase === 'run') { points = Math.max(0, points - 150); mult = 1; hud.toast('Cone: −150', 'bad'); } }
      }
    }
    if (phase === 'done' && (end += dt) > (auto ? 3 : 20)) return leave();

    cars.forEach((c, i) => heroes[i].update(dt));
    const g = heroes[0].model;
    if (me && g) { me.position.set(o.x, o.y, o.z); sit(me, g, o); }
    chase(dt);
    if (lamp) { lamp.position.set(o.x + Math.sin(o.yaw) * o.hl, o.y + 0.8, o.z + Math.cos(o.yaw) * o.hl); lamp.target.position.set(o.x + Math.sin(o.yaw) * 14, o.y, o.z + Math.cos(o.yaw) * 14); }
    place.update(dt, o, cam, renderer);
    snd.drive(o, phase === 'run' ? mine.gas : 0); snd.horn(!!(w.key.KeyH || held.horn), false);
    hud.speed(o.u * 3.6, { name: `${CARS_[o.k].name} · ${CARS_[o.k].ar}`, max: CARS_[o.k].top });
    if (frames % 4 === 1) drawMap();
    if (now && seen) picture();
  }

  /* ---------- home again ---------- */
  function leave() {
    if (!now) return; now = null; result ??= resolve('quit');
    window.indoors = null; body.remove('away');
    for (const k in PAD) pad?.removeEventListener(k, PAD[k]);
    for (const id of ['pad-gas', 'pad-back', 'pad-hand', 'pad-horn', 'quit', 'return']) hud.action('race-' + id, null);
    snd.drive(null); snd.horn(false); hud.speed(null); hud.clock(null); hud.unbanner(); if (goalWas) hud.goal(goalWas[0], goalWas[1]);
    for (const c of cars) c.hero = false;
    heroes.forEach((h) => h.show(null));
    if (me && was) { was.parent?.add(me); me.position.copy(was.p); me.quaternion.copy(was.q); me.visible = was.visible; }
    if (lamp) { scene.remove(lamp, lamp.target); lamp.dispose(); }
    for (const c of place.cones) { c.fly = null; c.position.set(c.home[0], 0, c.home[1]); c.rotation.set(0, 0, 0); }
    comp?.renderTarget1.dispose(); comp?.renderTarget2.dispose(); comp?.passes.forEach((p) => p.dispose?.());
    renderer.toneMapping = keep.tone; renderer.toneMappingExposure = keep.exposure; renderer.shadowMap.autoUpdate = keep.auto; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(null);
    for (const k in w.key) w.key[k] = 0;
    w.city.changed = true;
    if (low) { place.dispose(); kept = null; }
    done(result);
  }

  now = { state: () => ({ phase, time, penalty, points, mult, seg: o.seg, x: o.x, y: o.y, z: o.z, v: o.v, hurt: o.hurt, rivalTime, rivalSeg: other?.seg, under: drifting ? 0 : o.y - track.locate(o.x, o.z, o.seg, 6, {}).h, info: renderer.info.render }) };
  camY = null; step(0.001);
  window.indoors = step;
  return finished;
}
window.deadsea = { race, test, clock };
