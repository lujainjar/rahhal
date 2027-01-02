// What to do next when no mission runs: the name of the place you are in, and the thing near you that you have not done yet. hud.idle() shows it, Enter or a tap starts it.
import places from '../../content/places.json';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { desk } from './desk.js';
import { wallet } from './wallet.js';
import { QUESTS } from '../south/quests.js';
import { start as shift, current, refuse, JOBS } from '../jobs/career.js';

const read = () => { try { return JSON.parse(localStorage.ammanSeen) ?? {}; } catch { return {}; } }, seen = read(), keep = () => { try { localStorage.ammanSeen = JSON.stringify(seen); } catch {} };
// places worth a visit: the words for the suggestion. Where they are: content/places.json
const VISIT = { 'Roman Theatre': 'See the Roman Theatre', 'Amman Citadel, Temple of Hercules': 'Climb up to the Citadel', 'Downtown, Grand Husseini Mosque': 'Walk through Downtown', 'King Abdullah I Mosque': 'See the blue dome of the King Abdullah I Mosque', 'Abu Darwish Mosque': 'See the Abu Darwish Mosque', 'Paris Circle, Weibdeh': 'Have a look at Paris Circle', 'Abdali Boulevard': 'Walk down the Abdali Boulevard', 'Taj Mall': 'Go into Taj Mall', 'South Bus Station: buses to Petra and Wadi Rum': 'Take a bus to Petra or Wadi Rum' };

// missions(): [{ title, at: [x, z], start }] that are not done yet
export function makeNext(w, missions) {
  const { geo, pos } = w; let now = null, going = null;
  const d = (at) => Math.hypot(at[0] - pos.x, at[1] - pos.z), far = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
  function area() {
    if (w.south?.name) return w.south.spot ?? { petra: 'Petra', rum: 'Wadi Rum', sea: 'The Dead Sea', aqaba: 'Aqaba', jerash: 'Jerash', ajloun: 'Ajloun' }[w.south.name];
    const p = places.map((q) => [d([q.x, q.z]), q]).sort((a, b) => a[0] - b[0])[0]; if (p[0] < 420) return p[1].en.split(/[:,]/)[0];
    const h = geo.meta.hoods.reduce((a, c) => { const e = d(c); return e < a[0] ? [e, c] : a; }, [1500, null])[1]; if (!h) return 'Amman'; if (h[3]) { lang.learn(h[3], h[2]); return h[3]; } return lang.ar ? h[2] : 'Amman';
  }
  function all() {
    const S = w.south; if (S?.name) { const P = S.place, Q = P?.quests, F = P?.folk; if (!Q || !F) return []; return QUESTS.filter((q) => q.place === S.name && !Q.done(q.id)).map((q) => { const p = F.people.find((e) => e.id === q.by); return p && { id: q.id, text: q.name[0], at: S.world(p.x, p.z), pull: 1, go: () => Q.begin(q.id) }; }).filter(Boolean); }
    const l = missions().map((m) => ({ id: m.title, text: m.title, at: m.at, pull: m.first && d(m.at) < 900 ? 0.05 : 0.6, go: m.start }));
    for (const p of places) if (VISIT[p.en] && !seen[p.en]) l.push({ id: p.en, text: VISIT[p.en], at: [p.x, p.z], pull: 1, go: () => visit(p) });
    const j = JOBS[0], s = w.rooms?.get?.(j.at); if (wallet.jd < 12 && s?.door && !current() && !refuse(j)) l.push({ id: 'work', text: 'Work a shift at Faris Mini Market', at: s.door, pull: 0.3, go: () => shift(j.id) });
    return l;
  }
  function visit(p) { going = p; hud.goal(p.en, VISIT[p.en], [p.x, p.z]); }
  function suggest() {
    if (w.mission || desk.who) { now = null; return { title: '', text: '' }; } // a mission or a job is on: no other one
    const l = all(); if (!l.length) { now = null; return { title: area(), text: w.south?.name ? 'Look around as long as you like' : 'You did them all. Open the menu and play one again' }; }
    for (const q of l) q.cost = (d(q.at) + 30) * q.pull; l.sort((a, b) => a.cost - b.cost); const same = now && l.find((q) => q.id === now.id); now = same && same.cost < l[0].cost * 1.5 + 20 ? same : l[0];
    const m = d(now.at); lang.learn('Near you: {}', 'قريب منك: {}'); return { title: area(), text: `${m < 700 ? 'Near you' : 'Next'}: ${now.text}`, far: far(m), go: now.go };
  }
  hud.home(suggest);
  setInterval(() => {
    if (document.hidden) return; for (const p of places) if (VISIT[p.en] && !seen[p.en] && !w.flying && !w.south?.name && d([p.x, p.z]) < 45) { seen[p.en] = 1; keep(); }
    if (going && d([going.x, going.z]) < 45) { const p = going; going = null; if (!desk.who) { hud.toast(`You are here: ${p.en}`, 'good'); hud.idle(); } } else if (going && (desk.who || hud.heading?.[0] !== going.x)) going = null;
    if (hud.resting) hud.idle();
  }, 1200);
  return { get now() { return now; }, suggest };
}
