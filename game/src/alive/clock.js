// The clock of the city. One game minute is one real second, so a day takes 24 minutes.
//   clock.min 0 to 1440, clock.hour 16.5, clock.dow 0 Sunday ... 5 Friday, clock.now('Fri', 12) ...
//   clock.to(hour, dow?)   jump forward to that hour (and day)      clock.on(f)   f('hour') each new hour, f('jump') after a jump
// A mission stops the clock and keeps the light that it asked for.
import { lang } from '../ui/lang.js';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
// when the light looks like what
const KEYS = [[0, 'night'], [4.7, 'night'], [5.7, 'dawn'], [7.3, 'day'], [15.8, 'day'], [17.5, 'gold'], [18.8, 'dusk'], [19.7, 'night'], [24, 'night']];
const HOURS = { day: 10, gold: 17.5, night: 20.5, drive: 10 }, KEY = 'ammanClock';

export function makeClock(w, { held, grey }) {
  const old = (() => { try { return JSON.parse(localStorage[KEY]) || {}; } catch { return {}; } })(), fixed = new URLSearchParams(location.search).has('time');
  const heard = [], tell = (...a) => { for (const f of [...heard]) f(...a); };
  let day = Number.isFinite(old.day) ? old.day : 4, min = Number.isFinite(old.min) ? old.min : 16.3 * 60, last = null, wait = 0, was = -1, mine = false, kept = 0; // the first evening is a Thursday
  const box = document.createElement('div'); box.id = 'clock'; box.dataset.asis = ''; document.getElementById('where').before(box);
  const api = {
    speed: 1, stopped: fixed, ramadan: !!old.ramadan,
    get day() { return day; }, get dow() { return day % 7; }, get min() { return min; }, get hour() { return min / 60; }, get friday() { return day % 7 === 5; },
    between: (a, b) => { const h = min / 60; return a <= b ? h >= a && h < b : h >= a || h < b; },
    on(f) { heard.push(f); },
    name: (ar = lang.ar) => (ar ? AR : DAYS)[day % 7],
    text(ar = lang.ar) { const h = Math.floor(min / 60), m = String(Math.floor((min % 60) / 10) * 10).padStart(2, '0'); return `${h % 12 || 12}:${m} ${ar ? (h < 12 ? 'ص' : 'م') : h < 12 ? 'am' : 'pm'}`; },
    to(h, dow = null) { if (h * 60 <= min || (dow !== null && dow !== day % 7)) { do day++; while (dow !== null && dow !== day % 7); } min = h * 60; last = null; was = Math.floor(h); save(); tell('jump'); },
    save: () => save(),
    update(dt) {
      if (!held() && !api.stopped) { min += dt * api.speed; if (min >= 1440) { min -= 1440; day++; } const h = Math.floor(min / 60); if (h !== was) { was = h; tell('hour', h); } if ((kept += dt) > 20) { kept = 0; save(); } }
      light(dt); const t = `${api.name()} ${api.text()}`, icon = api.icon?.() ?? ''; if (box.textContent !== icon + t) box.textContent = icon + t;
    },
  };
  function save() { try { localStorage[KEY] = JSON.stringify({ day, min: Math.round(min), ramadan: api.ramadan }); } catch {} }
  // the sun, the sky and the lamps
  function light(dt) {
    if ((wait -= dt) > 0) return; const g = grey(); if (held() && g === 0 && last && last.mission) return;
    if (held() && !(last?.g > 0) && g === 0) { last = { mission: true, g: 0 }; return; } // the mission chose its light
    if (fixed && g === 0 && !(last?.g > 0)) return;
    const h = min / 60; let i = 0; while (KEYS[i + 1][0] <= h) i++; const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], k = a === b ? 0 : (h - h0) / (h1 - h0);
    const now = { a, b, k, g }; if (last && last.a === a && last.b === b && Math.abs(last.k - k) < 0.03 && Math.abs(last.g - g) < 0.04 && !(g === 0 && last.g > 0) && !(g === 1 && last.g < 1)) return;
    last = now; wait = w.low ? 1.2 : 0.7; mine = true; const more = a !== b || (g > 0 && g < 1); w.time.mix(a, b, k, g, more); w.buses.night = w.time.name === 'night' ? 1 : 0;
    document.getElementById('time').textContent = { day: 'Sunset', gold: 'Night', night: 'Day' }[w.time.name]; mine = false;
  }
  // the button "Time of day", the key T and the missions set the light: the clock follows
  w.time.told = (n) => { if (mine) return; const h = HOURS[n]; if (h === undefined) return; last = { mission: true, g: 0 }; if (held()) { min = h * 60; was = Math.floor(h); return; } if (fixed) { min = h * 60; last = null; return; } api.to(h); };
  if (fixed) { min = (HOURS[w.time.name] ?? 10) * 60; } was = Math.floor(min / 60);
  return api;
}
