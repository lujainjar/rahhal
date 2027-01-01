// The menu (Esc). The city stands still while it is open, but is still drawn, so a new time of day shows at once.
import { heroCards } from './hero.js';
import { STARTS } from '../south/starts.js';
import places from '../../content/places.json';

const $ = (i) => document.getElementById(i);
export function makeMenu({ world }) {
  const root = $('menu'), tabs = [...root.querySelectorAll('[data-tab]')], parts = [...root.querySelectorAll('[data-for]')];
  let list = [], tab = 'missions', before = null, back = null;
  const item = (parent, name, note, right, f) => {
    const b = document.createElement('button'); b.className = 'item';
    for (const [t, s] of [['span', name], ['small', note], ['em', right]]) if (s) { const e = document.createElement(t); e.textContent = s; e.dir = 'auto'; b.append(e); }
    b.onclick = () => { api.close(); f(); }; parent.append(b);
  };
  function draw() {
    const p = parts.find((e) => e.dataset.for === 'missions'); p.innerHTML = '<h3>Missions</h3>';
    for (const m of list) if (m.head) { const h = document.createElement('h4'); h.textContent = m.head; p.append(h); } else item(p, m.title, m.note, m.result, m.start);
  }
  function show(t) { tab = t; for (const b of tabs) b.setAttribute('aria-current', b.dataset.tab === t); for (const e of parts) e.classList.toggle('on', e.dataset.for === t); }
  const api = {
    isOpen: false,
    missions(l) { list = l; draw(); },
    open(t = tab) {
      if (api.isOpen || !world()) return;
      api.isOpen = true; back = document.activeElement; root.hidden = false; document.body.classList.add('menu'); show(t);
      for (const k in world().key) world().key[k] = 0;
      before = window.indoors; window.indoors = () => (before ? before(0) : world().paint(performance.now() / 1000)); // main.js calls this instead of moving the world
      tabs.find((b) => b.dataset.tab === t)?.focus({ focusVisible: false });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false; root.hidden = true; document.body.classList.remove('menu'); window.indoors = before; before = null; back?.blur?.(); document.activeElement?.blur?.();
    },
    start() {
      heroCards($('heroList')); $('designBtn').onclick = () => { api.close(); world().designHero(); };
      const sel = $('places'); places.forEach((p, i) => item($('placeList'), p.en, p.ar, '', () => { if (world().south?.name) { world().south.travel.go('amman', [p.x, p.z, p.yaw ?? 0]); return; } sel.value = i; sel.onchange(); }));
      const h = document.createElement('h4'); h.textContent = 'Outside Amman'; $('placeList').prepend(h); for (const [en, ar, to, start] of [...STARTS].reverse()) { const e = document.createDocumentFragment(); item(e, en, ar, '', () => world().south.travel.go(to, start)); h.after(e); } const k = document.createElement('h4'); k.textContent = 'Amman'; h.parentElement.children[STARTS.length].after(k);
    },
  };
  for (const b of tabs) b.onclick = () => show(b.dataset.tab);
  $('resume').onclick = () => api.close();
  return api;
}
