// How you get to the places outside Amman (Petra, Wadi Rum, the Dead Sea, Aqaba, Jerash, Ajloun), and back.
//   by bus   the South Bus Station in Amman: pay at the counter, get on the coach, and you get off at the stop of that place. The same way back
//   by menu  Places: pick it, and you start at a good place at once
// Both show the loading screen with a real fact about the place (content/south-facts.json).
import facts from '../../content/south-facts.json';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { wallet } from '../game/wallet.js';
import { desk } from '../game/desk.js';
import { makeStop } from './stop.js';
import { voice } from '../game/voice.js';
import lines from '../../content/south-lines.json';

export const STATION = { x: 248, z: 3624, yaw: 1.96 }; // the real South Bus Station of Amman (OpenStreetMap node 2101413958)
const NAME = { amman: { en: 'Amman', ar: 'عمّان' }, petra: { en: 'Petra', ar: 'البتراء' }, rum: { en: 'Wadi Rum', ar: 'وادي رم' }, sea: { en: 'The Dead Sea', ar: 'البحر الميت' }, aqaba: { en: 'Aqaba', ar: 'العقبة' }, jerash: { en: 'Jerash', ar: 'جرش' }, ajloun: { en: 'Ajloun', ar: 'عجلون' } }, JD = { petra: 11, rum: 12, sea: 5, aqaba: 12, jerash: 4, ajloun: 5 }, HOURS = { petra: 3, rum: 4, sea: 1, aqaba: 4, jerash: 1, ajloun: 2 };
const ROUTES = ['petra', 'rum', 'sea', 'aqaba', 'jerash'], KEY = 'ammanTicket', MAN = 'The ticket man';
export function makeTravel(w, S) {
  const el = document.createElement('div'); el.id = 'trip'; el.dataset.asis = ''; el.hidden = true; el.innerHTML = '<div><h2 dir="auto"></h2><p></p><p class="too"></p><div class="band"></div><i></i></div>'; document.body.append(el);
  let on = false, last = -1, home = null, ticket = null, shown = ''; try { ticket = localStorage[KEY] || null; } catch {}
  const keep = (t) => { ticket = t; try { t ? (localStorage[KEY] = t) : delete localStorage[KEY]; } catch {} }, here = () => S.name ?? 'amman', wait = (ms) => new Promise((r) => setTimeout(r, ms)), load = (who) => w.gang.people.load(who);
  const free = () => !on && !w.ride && !w.buses?.riding && !w.flying && !document.body.classList.contains('talking');

  // the journey with its screen. how: 'bus' or 'menu'
  async function go(to, start, how = 'menu') {
    if (on || S.busy) return false;
    if (w.ride) { hud.toast('Get out of the car first', 'bad'); return false; } if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return false; }
    if (w.hold) w.hold.off?.(); if (w.flying) w.setFly(false);
    on = true; hud.quiet(); for (const k in w.key) w.key[k] = 0;
    const l = facts.filter((f) => f.where === (to === 'amman' ? here() : to)); last = (last + 1 + Math.floor(Math.random() * Math.max(1, l.length - 1))) % Math.max(1, l.length); const f = l[last], n = NAME[to];
    el.className = to; el.querySelector('h2').textContent = lang.ar ? n.ar : n.en; const two = lang.ar ? ['ar', 'en'] : ['en', 'ar']; [...el.querySelectorAll('p')].forEach((p, i) => { p.textContent = f ? `${f.title[two[i]]}: ${f.sign[two[i]]}` : ''; p.lang = two[i]; p.dir = two[i] === 'ar' ? 'rtl' : 'ltr'; }); /* always in both languages */ const bar = el.querySelector('i'); bar.style.width = '4%'; el.hidden = false; void el.offsetWidth; el.classList.add('on'); document.body.classList.add('away'); const t0 = performance.now(); await wait(420);
    try {
      await S.to(to, start, (k) => (bar.style.width = `${Math.round(k * 100)}%`)); if (how === 'bus') { const c = w.alive?.clock; if (c && !c.stopped && !desk.who) c.to((c.hour + HOURS[to === 'amman' ? from : to]) % 24); }
      await wait(Math.max(0, 5000 - (performance.now() - t0)));
    } catch (e) { console.error('travel', e); hud.toast('The road is closed: no connection. Try again', 'bad'); await wait(500); }
    el.classList.remove('on'); document.body.classList.remove('away'); on = false; setTimeout(() => (el.hidden = true), 500);
    if (here() === 'petra' && start === 'stop') hud.toast('The Siq begins 700 metres down the road'); return here() === to;
  }
  let from = 'petra';
  // the counter
  function buy() {
    { const s = A.stop, o = S.name ? S.world(0, 0) : [0, 0]; w.place(s.desk[0] + o[0], s.desk[1] + o[1], s.face); w.look(s.face + (w.cam.aspect < 1 ? 0.62 : 0.5), 0.08, 2.6); }
    const man = here() === 'amman' ? 'so-ticket' : `so-ticket-${here()}`, say = (k, answers) => { const l = lines.find((q) => q.id === `${man}-${k}`); voice.stop(); voice.line(l, l.who); hud.say({ name: MAN, ar: l.ar, text: l.en, answers: answers.map(([t, f]) => [t, () => { voice.stop(); hud.quiet(); f?.(); }]) }); };
    if (ticket && ((here() === 'amman') !== (ticket === 'amman'))) return say('has', [[{ en: 'Thanks', ar: 'شكراً' }]]);
    const pay = (to, jd) => () => { if (!wallet.pay(jd, 'Bus ticket')) return; keep(to); say('pay', [[{ en: 'Thanks', ar: 'شكراً' }]]); };
    const row = (k) => [{ en: `${NAME[k].en}, ${JD[k]} JD`, ar: `${NAME[k].ar}، ${JD[k]} ${JD[k] > 10 ? 'دينار' : 'دنانير'}` }, pay(k, JD[k])], page = (n) => say('hi', [...ROUTES.slice(n * 3, n * 3 + 3).map(row), n ? [{ en: 'Back to the south', ar: 'رجوع للجنوب' }, () => page(0)] : [{ en: 'More places', ar: 'أماكن ثانية' }, () => page(1)], [{ en: 'Not today', ar: 'مش اليوم' }]]);
    if (here() === 'amman') page(0);
    else say('hi', [[{ en: `Yes, ${JD[here()]} JD`, ar: `آه، ${JD[here()]} دينار` }, pay('amman', JD[here()])], [{ en: 'Not yet', ar: 'لسا' }]]);
  }
  async function board() { const to = ticket; from = here(); if (to === 'amman') { const o = home?.out ?? [STATION.x, STATION.z, 0]; if (await go('amman', o, 'bus')) keep(null); } else if (await go(to, 'stop', 'bus')) keep(null); }

  // the stops. In Amman it is made when you come near, and it goes away again
  const push = w.geo.push, own = Object.hasOwn(w.geo, 'push'); w.geo.push = function (x, z, r, solid) { [x, z] = (own ? push : Object.getPrototypeOf(w.geo).push).call(w.geo, x, z, r, solid); return home && !S.name ? home.push(x, z, r) : [x, z]; };
  const inside = w.geo.inside, mineToo = Object.hasOwn(w.geo, 'inside'); w.geo.inside = function (x, z, skip) { const o = S.name ? S.place.at : null, b = o ? S.place.stop.inside(x - o.x, z - o.z) : home?.inside(x, z); return b ?? (mineToo ? inside : Object.getPrototypeOf(w.geo).inside).call(w.geo, x, z, skip); };
  // what to do now, when no mission runs
  let told = null, seen = null, look = 0; const tell = (k) => { told = k; if (k === 'petra' && S.spot && S.spot !== 'Petra Visitor Centre') { told = 'seen'; seen = 1; hud.idle(); } else if (k === 'petra') { const a = S.world(14, -8); hud.goal('Petra', 'Walk through the Siq to the Treasury', a); } else hud.idle(); };
  hud.blip('south-bus', { x: STATION.x, z: STATION.z, color: '#ff9d5c', icon: 'bus' });
  const price = (k) => ({ ...NAME[k], jd: JD[k] });
  const A = { again() { const n = S.name; seen = null; tell(n); if (n === 'petra') { told = 'seen'; look = 0; } }, go, buy, board, get ticket() { return ticket; }, get stop() { return S.name ? S.place?.stop : home; },
    // the stop of Petra and of Wadi Rum: index.js asks for it when the place is built
    stopFor(P, x, z, yaw) { const s = makeStop({ x, z, yaw, foot: (a, b) => P.land.foot(a, b), title: { petra: { ar: 'البتراء · مركز الزوار', en: 'Petra Visitor Centre' }, rum: { ar: 'قرية رم', en: 'Rum Village' }, sea: { ar: 'البحر الميت', en: 'The Dead Sea' } }[P.name] ?? NAME[P.name], prices: [{ ...NAME.amman, jd: JD[P.name] }], load, model: 'salem' }); return s; } };
  w.tick.push((dt) => {
    const d = Math.hypot(w.pos.x - STATION.x, w.pos.z - STATION.z); if (!S.name && d < 260 && !home && w.gang) { home = makeStop({ ...STATION, foot: (a, b) => w.geo.floor(a, b), title: { ar: 'باصات الجنوب والشمال', en: 'Buses south and north' }, prices: ROUTES.map(price), load }); w.scene.add(home.group); } else if (home && (S.name || d > 420)) { home.free(); home = null; }
    if (!desk.who && !on && (S.name ?? '') !== (told ? told.replace('seen', 'petra') : '')) tell(S.name); if (told === 'petra' && !desk.who) { const [a, b] = S.local(w.pos.x, w.pos.z); if (Math.hypot(a - 14, b + 8) < 16) { told = 'seen'; seen = null; } }
    if ((told === 'seen' || ROUTES.includes(told)) && !desk.who && !w.mission && (look -= dt) < 0) { look = 0.5; if (!hud.resting && (!hud.heading || (told === 'seen' && !seen))) { seen = 1; hud.idle(); } }
    const s = A.stop; s?.update(dt); let what = null;
    if (s && free()) { const o = S.name ? S.world(0, 0) : [0, 0], x = w.pos.x - o[0], z = w.pos.z - o[1], near = (p, r) => Math.hypot(p[0] - x, p[1] - z) < r; if (ticket && ((here() === 'amman') !== (ticket === 'amman')) && near(s.door, 1.7)) what = { label: ticket === 'amman' ? 'Get on: Amman' : `Get on: ${NAME[ticket].en}`, key: 'KeyE', press: board }; else if (!ticket && near(s.door, 1.7)) what = { label: 'No ticket? Buy one at the counter', key: 'KeyE', press: () => hud.toast(lang.ar ? 'ما بتطلع عالباص بلا تذكرة. الشباك هون جنبك' : 'Nobody gets on without a ticket. The counter is right here', 'bad') }; else if (near(s.desk, 1.5)) what = { label: 'Buy a bus ticket', key: 'KeyE', press: buy }; }
    if ((what?.label ?? '') !== shown) { shown = what?.label ?? ''; hud.action('south', what); }
  });
  return A;
}
