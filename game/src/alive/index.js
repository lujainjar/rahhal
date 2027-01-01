// Amman is alive: a clock, rain, people with a day of their own, opening hours, Friday, Ramadan and a wedding. Started by src/game/index.js.
// For missions and tests: world.alive = { clock, weather, people, ramadan, wedding, show(name) }. While a mission runs the clock stands, it does not rain and all shops are open.
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { current } from '../jobs/career.js';
import { makeClock } from './clock.js';
import { makeWeather } from './weather.js';
import { makePeople } from './people.js';
import { makeRamadan } from './ramadan.js';
import { makeWedding } from './wedding.js';
import { makeAdhan } from './adhan.js';
import { makeFx } from './sounds.js';
import { hours, FRIDAY } from './hours.js';
import { lang } from '../ui/lang.js';

export function startAlive(w, { path, spot, shops, respect }) {
  const body = document.body.classList, held = () => !!desk.who || body.contains('away') || body.contains('intro') || !!w.jail?.inside || w.time.name === 'drive', fx = makeFx(w); let weather = null, rolled = -1, wed = -1, told = -1, last = 0;
  const clock = makeClock(w, { held, grey: () => weather?.rain ?? 0 }); weather = makeWeather(w, { held });
  const people = makePeople(w, { clock, weather, path, spot, busy: held, shops }), ramadan = makeRamadan(w, { clock, path, spot, fx, busy: held, respect }), wedding = makeWedding(w, { clock, fx, busy: held, respect }), adhan = makeAdhan(w, { clock, busy: held, mosque: people.goal });
  clock.icon = () => (weather.rain > 0.3 ? '🌧 ' : clock.ramadan ? '🌙 ' : '');
  // the shops ask: open? [yes or no, when it opens]. During a mission or a job every door is open
  shops.hours = (r) => (held() || current() || clock.stopped ? [true, 0] : hours(r, clock)); shops.rattle = fx.shutter;
  const show = {
    rain() { weather.on ? weather.stop() : weather.start(240); hud.toast(weather.on ? 'Clouds are coming' : 'The rain is stopping'); },
    adhan() { clock.to(11.95); weather.stop(); }, friday() { clock.to(11.5, 5); weather.stop(); }, ramadan() { ramadan.set(!clock.ramadan); },
    iftar() { if (!clock.ramadan) ramadan.set(true); clock.to(18.55); }, suhoor() { if (!clock.ramadan) ramadan.set(true); clock.to(3.1); },
    wedding() { if (!clock.between(9, 23)) clock.to(18); const ok = wedding.start(); if (!ok) hud.toast('Not here. Stand next to a street with cars, and try again', 'bad'); return ok; },
    morning() { clock.to(7.5); }, noon() { clock.to(13.5); }, evening() { clock.to(17.3); }, night() { clock.to(21); },
  };
  function calendar() {
    const d = clock.day, h = clock.hour; if (clock.stopped || held()) return;
    if (rolled !== d) { rolled = d; w.alive.rainAt = Math.random() < 0.4 ? 8 + Math.random() * 13 : 99; }
    if (h >= w.alive.rainAt && h < w.alive.rainAt + 0.4) { w.alive.rainAt = 99; weather.start(120 + Math.random() * 160); }
    if (clock.friday && h >= FRIDAY[0] && h < 12.3 && told !== d) { told = d; hud.toast('Friday prayer. The shops close until 1:15'); } if (clock.friday && h >= FRIDAY[1] && h < 13.6 && last < FRIDAY[1] && told === d) hud.toast('The prayer is over. The shops open again', 'good'); last = h;
    // Thursday and Friday evening: weddings
    if (wed !== d && (clock.dow === 4 || clock.dow === 5) && clock.between(17.8, 21) && !clock.ramadan && Math.random() < 0.02) { if (wedding.start()) wed = d; }
  }
  let n = 0; w.alive = { clock, weather, people, ramadan, wedding, fx, show, held, adhan, rainAt: 99 };
  w.tick.push((dt) => { clock.update(dt); weather.update(dt); people.update(dt); ramadan.update(dt); wedding.update(dt); adhan.update(dt); if ((n -= dt) < 0) { n = 1; calendar(); } });
  return w.alive;
}
