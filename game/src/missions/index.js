// The Five O'Clock Gang: jobs from the men in the tea room at the end of Rainbow Street. index.html loads this file.
//   jobs.js  the story      kit.js  what a job can do      race.js  the street race      src/deadsea  the races at the Dead Sea
//   people.js  the men      fight.js  fists and the slipper      blows.js  the moves
// They do not set world.mission, so that you can still steal any car on the way. Only one mission runs at a time: src/game/desk.js.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import '../ui/meters.js';
import { clockText } from '../ui/meters.js';
import { desk } from '../game/desk.js';
import { wallet } from '../game/wallet.js';
import { lights, lit } from '../shops/kit.js';
import { bones, sit, hipOf } from '../shops/body.js';
import { makePeople } from './people.js';
import { makeFight } from './fight.js';
import { makeKit, NAMES } from './kit.js';
import { JOBS } from './jobs.js';
import { answer, MORE } from '../story/more.js';
import { story, step } from '../story/state.js';
import { safe } from '../game/safe.js';

const save = { done: {}, best: {}, respect: 0, ending: null }; try { Object.assign(save, JSON.parse(localStorage.ammanGang)); } catch {}
const keep = () => { try { localStorage.ammanGang = JSON.stringify(save); } catch {} };

async function start(w) {
  const { pos, geo, city } = w, room = w.rooms.get('hideout'), people = makePeople(w), fight = makeFight(w, people), lamp = lights(), dressed = new WeakSet(); w.respect = save.respect;
  /* ---------- the men in the tea room ---------- */
  const cast = {}; let calling = false;
  const dress = (p) => p.root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (!dressed.has(m)) { dressed.add(m); lit(m, lamp, 0.5); m.needsUpdate = true; } });
  const chair = (p, x, z, yaw, h) => { const b = bones(p.root); [p.x, p.z] = room.out(x, z); p.yaw = p.want = room.room.yaw + yaw; p.held = p.seated = true; p.y = room.floor + h + 0.1 - (b ? hipOf(b, p.root) : 0.93); if (b) p.after = () => sit(b, p.root, p.yaw, { feet: 0.15 }); };
  async function fill() {
    calling = true; await geo.need(pos.x - 60, pos.z - 60, pos.x + 60, pos.z + 60);
    const add = async (k, m, x, z, yaw) => { const [a, b] = room.out(x, z), p = await people.add(m, a, b, room.room.yaw + yaw, { title: NAMES[m], cast: true }); dress(p); if (w.gang.alone) p.hide = true; cast[k] = p; return p; };
    chair(await add('boss', 'abu-sakhra', -0.55, -5.27, 0), -0.55, -5.27, 0, 0.45); await add('doctor', 'doctor', 1.3, -4.7, -1.5); await add('nos', 'nos-dinar', -2.2, -4.7, 1.2); calling = false;
  }
  const empty = () => { for (const k in cast) { cast[k].remove(); delete cast[k]; } };

  /* ---------- more things a job can do ---------- */
  const kit = makeKit(w, people, fight, (k, j) => ({
    room, thing: people.thing,
    // a free place to stand close to here, on the same level as the street
    free(x, z) {
      const [a, b] = kit.road(x, z), y = Math.hypot(a - x, b - z) < 30 ? geo.foot(a, b) : geo.foot(x, z); let any = null, best = 1e9;
      for (let d = 0; d < 6; d += 0.8) for (let i = 0; i < (d ? 10 : 1); i++) { const f = i * 0.628, p = [x + Math.sin(f) * d, z + Math.cos(f) * d], q = city.push(...p, 0.4), h = Math.abs(geo.foot(...q) - y) + Math.hypot(q[0] - p[0], q[1] - p[1]) + d * 0.08; if (!geo.inside(...q) && h < best && ![...w.life.extra, ...w.life.cars, ...city.parkedNear(x, z, 12)].some((c) => Math.hypot(c.x - q[0], c.z - q[1]) < 2.4)) { best = h; any = q; } }
      return any ?? city.push(x, z, 0.4);
    },
    near(d) { const f = w.face; return city.push(pos.x + Math.sin(f) * d, pos.z + Math.cos(f) * d, 0.4); },
    ending: (v) => { if (v) { save.ending = v; keep(); } return save.ending; },
    respect(n) { w.respect = save.respect = Math.max(save.respect, n); keep(); },
    result(v, won) { if (!won) return; const b = save.best[j.m.id], better = b === undefined || (j.m.id === 'drift' ? v > b : v < b); if (better) { save.best[j.m.id] = v; keep(); if (b !== undefined) hud.toast('Your best so far!', 'good'); } },
    // along the pavement from here to there
    street(a, b) {
      const l = w.drive.route(a[0], a[1], b[0], b[1]) ?? [a, b], out = []; for (let i = 0; i < l.length - 1; i++) { const n = Math.max(1, Math.round(Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) / 9)); for (let q = i ? 1 : 0; q <= n; q++) { const x = l[i][0] + ((l[i + 1][0] - l[i][0]) * q) / n, z = l[i][1] + ((l[i + 1][1] - l[i][1]) * q) / n, e = geo.roadsAt(x, z).sort((c, d) => c.e - d.e)[0], o = e ? e.r.w / 2 + Math.max(0.2, e.r.pave * 0.55) : 0, f = Math.atan2(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
        const s = Math.sign((b[0] - x) * -Math.cos(f) + (b[1] - z) * Math.sin(f)) || 1; out.s ??= s; out.push(city.push(x - Math.cos(f) * o * out.s, z + Math.sin(f) * o * out.s, 0.4)); } }
      while (out.length > 1 && Math.hypot(out[0][0] - a[0], out[0][1] - a[1]) < 3) out.shift(); out.push(b); return out;
    },
    async toBoss(text = 'Go to the tea room at the end of Rainbow Street', guest = null) {
      let g = null; if (guest) hud.toast(`${NAMES[guest]} comes with you`);
      await k.lose('Lose the police first'); await k.go(room.door, text, { r: 2.6, foot: true, when: () => !k.stars });
      await k.until(() => cast.boss && cast.doctor && cast.nos); if (guest) { g = await k.npc(guest, ...room.out(0.6, -3.4), room.room.yaw + Math.PI); dress(g); }
      const b = [cast.boss.x, cast.boss.z]; k.goal(text, b); k.show(null); await k.until(() => w.rooms.at(pos.x, pos.z) === 'hideout' && k.far(b) < 2.9 && !w.hold);
    },
    // any car will do; if you have none, one waits by the tea room
    async lifted() { if (k.inCar()) return; if (k.far([-425, -78]) < 160) return; const c = await k.car('mini', k.lot(pos.x, pos.z), '#b9862c'); c.keep = true; await k.enter(c, 'Take the small car, or any other').catch((e) => { throw e; }); },
    async leaveCar() { const c = k.inCar(); if (!c) return; c.stopped = true; const t = k.t; await k.until(() => c.v < 0.6 || k.t - t > 5); await w.drive.leave(); c.stopped = false; },
    ribbon(car) { // white ribbons and flowers of a wedding car
      const g = new T.Group(), white = new T.MeshStandardMaterial({ color: '#fbf6ee', roughness: 0.6 }), pink = new T.MeshStandardMaterial({ color: '#d8708a', roughness: 0.8 }), y = 0.98, f = car.hl - 0.25;
      for (const s of [-1, 1]) { const m = new T.Mesh(new T.BoxGeometry(0.07, 0.012, 1.25), white); m.position.set(s * 0.32, y - 0.04, f - 0.62); m.rotation.y = s * 0.45; m.rotation.x = 0.1; g.add(m); }
      for (let i = 0; i < 14; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(0.06 + (i % 3) * 0.015, 1), i % 2 ? white : pink), a = i * 2.4, r = 0.03 * Math.sqrt(i) * 2; m.position.set(Math.cos(a) * r, y + 0.02 + (i % 4) * 0.012, f - 0.95 + Math.sin(a) * r); m.castShadow = true; g.add(m); }
      k.ride(g, car); return g;
    },
    ride(g, car, more) { g.rotation.order = 'YXZ'; w.scene.add(g); k.own(() => w.scene.remove(g)); k.rule((dt) => { g.position.set(car.x, car.y, car.z); g.rotation.set(car.pitch ?? 0, car.yaw, car.roll ?? 0); more?.(dt); }); },
    async roof(car, prop) { const o = await people.thing(prop), g = new T.Group(), s = { x: 0, v: 0, y: 0, vy: 0 }; g.add(o); k.ride(g, car, (dt) => { s.v += (-s.x * 60 - s.v * 5) * dt; s.x += s.v * dt; s.vy -= 9.8 * dt; s.y = Math.max(0, s.y + s.vy * dt); if (!s.y) s.vy = 0; o.position.set(s.x, 1.72 + s.y, -0.25); o.rotation.z = s.x * 0.6; }); return { jump(v) { s.vy = Math.min(3.2, 0.6 + v * 0.18); s.v += (Math.random() - 0.5) * v * 0.3; } }; },
    async away(o) { const { race } = await import('../deadsea/index.js'); if (k.inCar()) await w.drive.leave(); document.getElementById('dark').className = ''; busy = true; try { return await race(w, o); } finally { busy = false; } },
  }));

  /* ---------- picking a job ---------- */
  let busy = false, caught = 0; const open = (m) => (m.id === 'envelope' ? true : m.id === 'last' ? Object.keys(save.done).length >= 5 || save.done.last : !!save.done.envelope);
  const best = (m) => (save.best[m.id] === undefined ? '' : m.id === 'drift' ? `Best ${save.best[m.id]}` : `Best ${clockText(save.best[m.id])}`);
  function list() {
    const now = kit.now?.m; hud.missions([...(now ? [{ title: 'Stop this job', note: now.title, start: () => { kit.stop(); idle(); } }] : []),
      ...JOBS.map((m) => ({ title: m.title, note: open(m) ? m.note : m.id === 'last' ? 'Locked. Do five other jobs first' : 'Locked. Do the first job first', result: best(m) || (m.id in save.done ? 'Done' : open(m) ? `${m.pay} JD` : ''), start: () => (open(m) ? begin(m) : hud.toast('Not yet', 'bad')) }))], 'gang');
  }
  function idle() { desk.free('gang'); list(); if (!desk.who) hud.goal('Rainbow Street', 'Pick a mission'); }
  async function begin(m, from = 0) {
    if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return; }
    hud.unbanner(); desk.take('gang', () => { kit.stop(); list(); }); if (fight.hp <= 0) fight.hp = 100; step({ job: { id: m.id, from, title: m.title } }); const p = kit.run(m, from, (n) => step({ job: { id: m.id, from: n, title: m.title } })); list();
    const d = kit.far(room.door); if (d > 600 && !from) hud.toast(`It starts ${(d / 1000).toFixed(1)} km from here. Menu, Places takes you to Rainbow Street.`);
    const r = await p; step({ job: null }); if (r.how === 'stopped') { if (!kit.now) idle(); return; }
    if (r.how === 'done') { save.done[m.id] = (save.done[m.id] ?? 0) + 1; keep(); idle(); hud.wasta(+document.querySelector('#wasta b').textContent || 0); hud.banner('Mission passed', [m.title, `+${r.won} JD`, best(m)], [['Next job', () => { hud.unbanner(); hud.menu('missions'); }], ['Keep walking', hud.unbanner]]); return; }
    idle(); const late = Math.max(0, caught - performance.now()); const ask = () => { if (kit.now || desk.who) return; if (w.jail?.inside || !document.getElementById('banner').hidden) { setTimeout(ask, 700); return; } hud.banner('Mission failed', [m.title, r.why], [['Try again', () => begin(m, r.from)], ['Leave it', hud.unbanner]], true); }; setTimeout(ask, late + 300); // after jail, if they took you there
  }
  let hooked = false; const hook = () => { hooked = true; w.drive.on((what) => { if (what === 'busted') { caught = performance.now() + 5200; kit.lose('The police got you'); } }); };
  fight.tell.dead = async () => {
    caught = performance.now() + 3700; kit.lose('You were knocked out'); await new Promise((r) => setTimeout(r, 1100)); const d = document.getElementById('dark'); d.className = 'on'; await new Promise((r) => setTimeout(r, 1500));
    fight.standUp(); if (w.drive?.car) await w.drive.leave(); const stars = w.police?.stars ?? 0; w.drive?.law.clear(); w.drive?.law.remove();
    try {
      if (w.jail && (stars || w.jail.inside)) { await w.jail.enter(stars, true); return; } // the police were there: you wake up in jail
      await w.go(...kit.pave(pos.x + 45, pos.z + 10), w.yaw); const bill = Math.min(5, Math.floor(wallet.jd)); if (bill) wallet.pay(bill, 'Doctor'); else hud.toast('The doctor did not take money. This time');
    } finally { fight.standUp(); fight.hp = 100; d.className = ''; }
  };
  // the boss, when nothing else is going on
  function chat() {
    const next = JOBS.filter((m) => open(m) && !(m.id in save.done)).slice(0, 3), l = next.length ? next : JOBS.filter((m) => m.race);
    kit.run({ title: 'The tea room', run: async (k) => { const n = await k.talk('boss-idle', [...l.map((m) => m.title), ...MORE.tea.picks.map((p) => ({ en: p.say.en, ar: p.say.ar }))]); if (n >= l.length) await answer('tea', n - l.length, NAMES[n === l.length ? 'abu-sakhra' : 'doctor']); if (l[n]) setTimeout(() => begin(l[n]), 0); } }).then(() => { if (!kit.now) idle(); });
  }

  let t = 0;
  w.each.push((dt) => {
    if (!hooked && w.drive) hook(); if (busy || window.indoors) return; kit.update(dt); people.update(dt); fight.update(dt);
    if (!w.ride && !w.hold && !w.flying) { const [x, z] = people.push(pos.x, pos.z, 0.3); if (x !== pos.x || z !== pos.z) { const [a, b] = city.push(x, z, 0.36); pos.x = a; pos.z = b; } }
    if (dt && (t += dt) > 0.2) {
      t = 0; const d = kit.far(room.door), U = w.shops?.live.get('hideout')?.U; if (U) for (const k in U) lamp[k].value = U[k].value;
      if (d < 100 && !cast.boss && !calling) fill().catch((e) => { calling = false; console.warn(e); }); if (d > 190 && cast.nos) empty();
      if (cast.nos) cast.nos.hide = people.list.some((p) => p !== cast.nos && p.model === 'nos-dinar') || kit.now?.m.id === 'last' && kit.now.from < 2 || (!save.done.envelope && kit.now?.m.id !== 'envelope');
      if (cast.doctor) { const q = people.list.some((p) => p !== cast.doctor && p.model === 'doctor'); cast.doctor.hide = q; }
      if (w.gang.alone) for (const k in cast) cast[k].hide = true; else if (cast.boss) cast.boss.hide = false;
      for (const k of ['doctor', 'nos']) if (cast[k]) { cast[k].rest = 'idle'; if (d < 9 && cast[k].base === 'idle') cast[k].look(pos.x, pos.z); }
      const near = cast.boss && !w.gang.alone && !kit.now && !desk.who && w.rooms.at(pos.x, pos.z) === 'hideout' && kit.far([cast.boss.x, cast.boss.z]) < 3 && !w.hold && !document.body.classList.contains('talking');
      hud.action('boss', near ? { label: 'Talk to Abu Sakhra', key: 'KeyE', press: () => (save.done.envelope ? chat() : begin(JOBS[0])) } : null);
    }
  });
  hud.blip('gang', { x: room.door[0], z: room.door[1], color: '#ff9d3c', icon: 'star' }); list(); wallet.jd;
  w.gang = { kit, people, fight, cast, begin, save, jobs: JOBS, room };
}
const wait = setInterval(() => { if (window.world?.rooms && window.world.drive) { clearInterval(wait); start(window.world).catch((e) => console.error('gang', e)); } }, 150);
