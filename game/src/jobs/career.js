// The job market: real jobs, experience, fame. Each finished shift pays one month (payday) and nothing else.
// Harder jobs open with experience; the older ones stay open.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hud } from '../ui/hud.js';
import { payday, jobPay, onPay } from '../game/pay.js';
import { desk } from '../game/desk.js';
import { garage } from '../game/garage.js';
import { QUIZ, tourQ } from './quiz.js';

// xp: needed to get the job. gives: xp for one finished shift
export const JOBS = [
  { id: 'cashier', xp: 0, gives: 10, type: 'counter', at: 'market', rounds: 10, what: 'Give the right change at Faris Mini Market' },
  { id: 'barista', xp: 0, gives: 10, type: 'counter', at: 'coffee', rounds: 10, what: 'Make the orders at VLK Coffee' },
  { id: 'rider', xp: 0, gives: 10, type: 'delivery', what: '4 orders on foot' },
  { id: 'shop', xp: 10, gives: 10, type: 'counter', at: 'veg', rounds: 10, what: 'Serve customers at Abu Mahmoud’s' },
  { id: 'guard', xp: 20, gives: 12, type: 'patrol', stops: 8, what: 'Walk your patrol and check each point' },
  { id: 'driver', xp: 40, gives: 15, type: 'car', car: 'saloon', stops: 4, what: 'Drive your passenger around, no crashes' },
  { id: 'taxi', xp: 55, gives: 15, type: 'car', car: 'taxi', stops: 4, what: '4 fares in a yellow taxi' },
  { id: 'cleaner', xp: 75, gives: 15, type: 'litter', stops: 12, what: 'Collect the rubbish bags' },
  { id: 'guide', xp: 95, gives: 20, type: 'tour', stops: 4, what: 'Show a visitor around and answer them' },
  { id: 'developer', xp: 130, gives: 20, type: 'desk', rounds: 6, what: 'Freelance bug fixing on your phone' },
  { id: 'car-delivery', xp: 170, gives: 25, type: 'car', needsCar: true, stops: 6, what: '6 deliveries with a car you own' },
];
export const LEVELS = [[0, 'Newcomer'], [20, 'Worker'], [55, 'Trusted'], [95, 'Skilled'], [170, 'Professional'], [300, 'Name in town']];

const KEY = 'ammanCareer';
export const state = (() => { const d = { xp: 0, followers: 3, done: {}, posts: [], chat: [], log: [], photos: [], unread: 0 }; try { return { ...d, ...JSON.parse(localStorage[KEY]) }; } catch { return d; } })();
export const save = () => { try { localStorage[KEY] = JSON.stringify(state); } catch {} };
const subs = new Set(); export const onChange = (f) => subs.add(f); const changed = () => { save(); for (const f of subs) f(); };
export const title = () => LEVELS.filter(([n]) => state.xp >= n).at(-1)[1];
export const next = () => JOBS.find((j) => j.xp > state.xp);
export const post = (who, text) => { state.posts.unshift({ who, text }); state.posts.length = Math.min(state.posts.length, 20); changed(); };
export const message = (who, text) => { state.chat.unshift({ who, text }); state.chat.length = Math.min(state.chat.length, 20); state.unread++; changed(); };
const BOSS = { cashier: 'Faris', barista: 'Yazan', rider: 'Rima', shop: 'Abu Mahmoud', guard: 'Um Khaled', driver: 'Salem', taxi: 'Abu Laith', cleaner: 'The municipality', guide: 'Dana', developer: 'Omar', 'car-delivery': 'Hamzeh' };

// every finished shift, also the walking delivery of src/game/jobs.js, comes through payday()
onPay.push((id) => {
  const j = JOBS.find((j) => j.id === id); if (!j) return;
  const before = state.xp; state.xp += j.gives; state.followers += j.gives * 2; state.done[id] = (state.done[id] ?? 0) + 1;
  message(BOSS[id], `Good work. ${jobPay(id)} JD is in your wallet.`);
  for (const n of JOBS) if (n.xp > before && n.xp <= state.xp) { message('Shughl', `You can now apply: ${jobName(n.id)}, ${jobPay(n.id)} JD a month.`); hud.toast(`New job open: ${jobName(n.id)}`, 'good'); }
  if (state.done[id] === 1) post('You', `First shift as ${jobName(id).toLowerCase()} done. الحمد لله`);
  changed();
});
const NAMES = { cashier: 'Cashier', barista: 'Barista', rider: 'Delivery rider', shop: 'Shop worker', guard: 'Security guard', taxi: 'Taxi driver', driver: 'Private driver', cleaner: 'Street cleaner', guide: 'Tour guide', developer: 'Software developer', 'car-delivery': 'Delivery driver with own car' };
export const jobName = (id) => NAMES[id];

let w = null, cur = null, ui = null;
export const current = () => (cur ? { job: cur.job, done: cur.n, of: cur.of } : w?.delivery?.on ? { job: JOBS.find((j) => j.id === 'rider') } : null);

// why the job cannot start now, or ''
export function refuse(j) {
  if (!w) return 'The city is still loading';
  if (state.xp < j.xp) return `Needs ${j.xp} experience. You have ${state.xp}`;
  if (current()) return 'Finish or quit your current job first';
  if (w.mission || (desk.who && desk.who !== 'job')) return 'Finish your mission first';
  if (j.needsCar && !garage.cars.length) return 'Buy a car first';
  if (j.type !== 'counter' && j.type !== 'desk' && j.type !== 'delivery' && w.ride) return 'Get out of the car first';
  return '';
}

/* ---------- places and people ---------- */
const spotNear = (lo, hi, road) => {
  const { life, city, geo, pos } = w, p = {};
  for (let n = 0; n < 200; n++) {
    const a = Math.random() * 6.28, d = lo + Math.random() * (hi - lo), q = life.place(pos.x + Math.sin(a) * d, pos.z + Math.cos(a) * d, (r) => !r.bridge && (road ? life.drivable(r, 1) : r.pave > 0));
    if (!q) continue;
    const s = life.spot(q.r, q.s, 1, road ? 0 : q.r.w / 2 + q.r.pave * 0.6, p), c = road ? [s.x, s.z] : city.push(s.x, s.z, 0.4);
    if (Math.hypot(c[0] - s.x, c[1] - s.z) < 0.8 && !geo.inside(c[0], c[1]) && Math.hypot(c[0] - pos.x, c[1] - pos.z) > lo * 0.7) return c;
  }
  return null;
};
let beam, bag, people = [];
const WHO = ['dana', 'hamzeh', 'salem', 'um-khaled', 'omar-student', 'leen-student'];
function person([x, z]) {
  const p = { m: null, gone: false }; people.push(p);
  new GLTFLoader().loadAsync(`${w.base}people/${WHO[Math.floor(Math.random() * WHO.length)]}.glb`).then((g) => {
    if (p.gone) return; p.m = g.scene; p.m.position.set(x, w.geo.foot(x, z), z); w.scene.add(p.m);
    const idle = g.animations.find((a) => /idle/i.test(a.name)); if (idle) { p.mix = new T.AnimationMixer(p.m); p.mix.clipAction(idle).play(); }
  }).catch(console.warn);
  return p;
}
const drop = (p) => { if (!p) return; p.gone = true; if (p.m) w.scene.remove(p.m); people = people.filter((q) => q !== p); };
function mark(at, color) {
  if (!at) { beam.visible = false; hud.blip('work', null); return; }
  beam.visible = true; beam.position.set(at[0], w.geo.foot(...at) + 6, at[1]); beam.material.color.set(color);
  hud.blip('work', { x: at[0], z: at[1], color, icon: 'star', rim: true });
}

/* ---------- a shift ---------- */
export function start(id) {
  const j = JOBS.find((j) => j.id === id), why = refuse(j);
  if (why) { hud.toast(why, 'bad'); return false; }
  if (j.type === 'delivery') return w.delivery.start();
  cur = { job: j, n: 0, of: j.stops ?? j.rounds, strikes: 0, stay: 0, at: null, person: null, car: null, bags: 0 };
  desk.take('job', () => end());
  if (j.type === 'desk') { quiz(); return true; }
  if (j.type === 'counter') { cur.at = w.rooms.get(j.at).door; aim('Walk to work, then press E at the door'); return true; }
  if (j.type === 'car' && !j.needsCar) {
    const at = spotNear(6, 25, true);
    if (at) { cur.car = w.drive.spawn(j.car, { x: at[0], z: at[1], color: j.car === 'taxi' ? '#e8b92e' : '#23282d' }); w.fuel?.set(cur.car, 999); hud.blip('work-car', { x: at[0], z: at[1], color: '#ffffff', icon: 'car', rim: true }); }
  }
  leg(); changed(); hud.toast(`${jobName(j.id)}: your shift started`, 'good'); return true;
}
function aim(text) { hud.goal(jobName(cur.job.id), text, cur.at); mark(cur.at, '#8bdcff'); changed(); }
function leg() {
  const c = cur, j = c.job; c.stay = 0;
  if (j.type === 'car') {
    const pickup = !c.carrying; c.at = spotNear(pickup ? 60 : 250, pickup ? 160 : 500, true) ?? spotNear(30, 700, true);
    if (!c.at) return fail('No street found here. Try from another place');
    if (pickup && j.id !== 'car-delivery') c.person = person(sidewalk(c.at));
    aim(`${pickup ? (j.id === 'car-delivery' ? 'Load the parcel' : 'Pick up your passenger') : 'Drive to the drop-off'} and stop there (${c.n + 1}/${c.of})`);
  } else {
    c.at = spotNear(j.type === 'litter' ? 8 : 30, j.type === 'litter' ? 45 : 90, false) ?? spotNear(5, 300, false);
    if (!c.at) return fail('No pavement found here. Try from another place');
    if (j.type === 'tour' && !c.person) c.person = person(sidewalk([w.pos.x, w.pos.z]));
    bag.visible = j.type === 'litter'; if (bag.visible) bag.position.set(c.at[0], w.geo.foot(...c.at) + 0.2, c.at[1]);
    aim(`${{ patrol: 'Check the point', litter: 'Pick up the bag', tour: 'Walk to the next sight' }[j.type]} (${c.n + 1}/${c.of})`);
  }
}
const sidewalk = ([x, z]) => w.city.push(x + 3.5, z + 1.5, 0.4);
function end() {
  if (!cur) return; const c = cur; cur = null; drop(c.person); bag.visible = false; mark(null); hud.blip('work-car', null); hud.action('shift', null); hud.goal('Rainbow Street', ''); ui?.close(); desk.free('job'); changed();
}
function fail(why) { const c = cur; if (!c) return; end(); message(BOSS[c.job.id], `${why}. No pay this time.`); hud.banner('Shift failed', [why], [], true); }
export const resume = () => cur?.job.type === 'desk' && quiz();
export function quit() { if (cur) { end(); hud.toast('You left the shift. No pay'); } else w?.delivery?.stop(); changed(); }
function done() { const id = cur.job.id; end(); payday(id); }
function count() { cur.n++; if (cur.n >= cur.of) done(); else { leg(); hud.toast(`${cur.n} of ${cur.of} done`, 'good'); } }

// counter, desk and tour questions, shown on the phone screen
function quiz() {
  const c = cur, j = c.job, q = j.type === 'tour' ? tourQ(c.n) : QUIZ[j.id]();
  ui.work(`${jobName(j.id)} · ${c.n + 1}/${c.of} · mistakes ${c.strikes}/3`, q, (i) => {
    if (cur !== c) return;
    if (i !== q.right) { c.strikes++; hud.toast('Wrong', 'bad'); if (c.strikes >= 3) return fail('3 mistakes'); if (j.type !== 'tour') return quiz(); }
    if (j.type === 'tour') { hud.action('shift', null); ui.close(); return count(); }
    if (++c.n >= c.of) return done();
    changed(); quiz();
  });
}

function tick(dt) {
  for (const p of people) p.mix?.update(dt);
  const c = cur; if (!c) return;
  const j = c.job, car = w.drive.car, d = c.at ? Math.hypot(w.pos.x - c.at[0], w.pos.z - c.at[1]) : 1e9, foot = !w.ride && !w.flying && !w.buses.riding;
  if (bag.visible) bag.rotation.y += dt;
  if (j.type === 'counter') {
    const here = foot && d < 3;
    hud.action('shift', here ? { key: 'KeyE', label: c.n ? 'Back to work' : 'Start working', press: () => quiz() } : null);
    return;
  }
  if (j.type === 'desk') return;
  if (car) hud.blip('work-car', null);
  if (j.type === 'car') {
    if (d < 9 && car && car.v < 1 && !w.drive.act) {
      if ((c.stay += dt) > 1) {
        if (!c.carrying) { c.carrying = true; drop(c.person); c.person = null; leg(); hud.toast(j.id === 'car-delivery' ? 'Loaded' : 'Passenger is in', 'good'); }
        else { c.carrying = false; count(); }
      }
    } else c.stay = 0;
  } else if (j.type === 'tour') hud.action('shift', foot && d < 3.5 ? { key: 'KeyE', label: 'Answer your visitor', press: () => quiz() } : null);
  else if (foot && d < (j.type === 'litter' ? 1.8 : 3.5)) {
    if (j.type !== 'patrol' || (c.stay += dt) > 2) count();
  }
  if (c.person?.m && j.type === 'tour') { // the visitor follows you
    const m = c.person.m, dx = w.pos.x - m.position.x, dz = w.pos.z - m.position.z, e = Math.hypot(dx, dz);
    if (e > 2.5) { const s = Math.min(e - 2.5, dt * (e > 8 ? 5 : 1.7)), x = m.position.x + (dx / e) * s, z = m.position.z + (dz / e) * s; m.position.set(x, w.geo.foot(x, z), z); }
    m.rotation.y = Math.atan2(dx, dz);
  }
}

export function begin(world, screen) {
  w = world; ui = screen;
  beam = new T.Mesh(new T.CylinderGeometry(1, 1, 12, 20, 1, true), new T.MeshBasicMaterial({ transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false })); beam.visible = false;
  bag = new T.Mesh(new T.DodecahedronGeometry(0.28), new T.MeshStandardMaterial({ color: '#1c2b22', roughness: 0.6 })); bag.castShadow = true; bag.visible = false; w.scene.add(beam, bag);
  w.tick.push(tick);
  w.drive.on((what, a, b) => {
    if (what === 'busted') { state.followers = Math.max(0, state.followers - 15); post('Amman Now', 'Police catch a driver after a chase. شو صار؟'); }
    if (what === 'person') post('Um Khaled', 'Somebody just hit a person with a car! Where are your eyes?');
    if (!cur || cur.job.type !== 'car') return;
    if (what === 'busted') fail('You were arrested');
    else if (what === 'person') fail('You hit a person');
    else if (what === 'crash' && b > 4 && a === w.drive.car) { const now = performance.now(); if (now - (cur.bump ?? 0) < 3000) return; cur.bump = now; if (++cur.strikes >= 3) fail('3 crashes'); else hud.toast(`Careful! Crash ${cur.strikes} of 3`, 'bad'); }
  });
}
