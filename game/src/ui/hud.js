// Everything on the screen that is not 3D. Other files only call the functions of `hud`; how to use them is in README.md here.
import { makeMinimap } from './minimap.js';
import { makeMenu } from './menu.js';
import { makeGps } from './gps.js';
import { hero, heroCards } from './hero.js';
import { newGame } from './newgame.js';
import { designing, closeDesign } from './designer.js';
import { lang, tr } from './lang.js';

const $ = (i) => document.getElementById(i), body = document.body.classList;
const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (text) e.dir = 'auto'; parent.append(e); return e; };
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.500l2.900 6.100 6.600.8-4.900 4.600 1.300 6.600L12 17.300l-5.900 3.300 1.300-6.600L2.500 9.400l6.600-.8z"/></svg>';
const blips = new Map(), actions = new Map();
const HEADS = { local: 'Live like a local', south: 'Petra, Wadi Rum and the Dead Sea', gang: "The Five O'Clock Gang" }, lists = {};
let resting = null, suggest = null, said = [], w = null, target = null, follow = null, answers = null, wasta = null, wantRange = null, top = 180;

export const hud = {
  // what to do now (top left). at: [x, z] shows it on the map with the distance
  goal(title, text, at = null) {
    resting = null; $('goal').classList.remove('rest'); $('goal').classList.toggle('none', !title && !text);
    $('goal').children[0].textContent = title ?? ''; $('goal').children[1].textContent = text ?? ''; $('goal').children[2].textContent = '';
    target = at; at ? blips.set('goal', { x: at[0], z: at[1], color: '#ffc91f', size: 10, rim: true }) : blips.delete('goal');
  },
  // nothing to do: the place you are in and something near you. home(f): who suggests it, f() gives { title, text, far, go }. Enter or a tap starts it
  home(f) { suggest = f; },
  idle() { const s = suggest?.() ?? { title: 'Rainbow Street', text: 'Pick a mission' }, g = $('goal'); if (!resting) hud.goal(s.title, s.text); resting = s; g.classList.toggle('rest', !!s.go); const l = [s.title, s.text, s.go ? `${matchMedia('(pointer:coarse)').matches ? 'Tap here to go' : 'Enter to go'} · ${s.far}` : '']; l.forEach((t, i) => { if (said[i] !== t || !g.children[i].textContent) g.children[i].textContent = t; }); said = l; },
  get resting() { return !!resting; },
  // the place to go to, [x, z] or null: that of the goal, or else the one you chase or fight (foe0 to foe7), an order from the phone, or a shop marked there
  get heading() { let f = null; for (let i = 0; i < 8 && !f; i++) f = blips.get(`foe${i}`); const b = target ? null : f ?? blips.get('delivery') ?? blips.get('phone-contact'); return target ?? (b ? [b.x, b.z] : null); },
  closed: () => busy() || menu.isOpen || !!answers || ['indoors', 'away', 'film', 'trading', 'jailed'].some((c) => body.contains(c)), // is something else on the screen?
  // someone speaks. answers: [[text, function], ...]; keys 1, 2, 3 pick one (Enter too when there is only one)
  // me: the player speaks. An answer is a text, or { en, ar }
  say({ name, ar, text, me = false, answers: list = [] }) {
    const s = $('say'); s.textContent = ''; s.hidden = false; s.onclick = null; s.classList.toggle('me', me); body.add('talking');
    if (ar && lang.ar) text = null; // in Arabic one line is enough
    const b = el('div', s); if (name) el('h4', b, name); if (ar) el('div', b, ar, 'ar'); if (text) el('p', b, text);
    const ol = el('ol', b); answers = list.map(([t, f], i) => { const k = el('button', el('li', ol)); if (list.length > 1) el('kbd', k, String(i + 1)); else el('kbd', k, 'Enter'); el('span', k, t?.en ? (lang.ar && t.ar) || t.en : t); k.onclick = f; return f; });
  },
  tap(f) { $('say').onclick = f; answers = [f]; }, // a line without buttons: a tap or Enter goes on
  quiet() { $('say').hidden = true; answers = null; body.remove('talking'); },
  // big words across the screen. buttons: [[text, function], ...]; without buttons it goes away by itself
  banner(title, lines = [], buttons = [], bad = false) {
    const b = $('banner'); clearTimeout(b.t); b.textContent = ''; b.className = bad ? 'bad' : ''; b.hidden = true; void b.offsetWidth; b.hidden = false; body.add('bannered');
    el('h2', b, title); for (const l of lines) if (l) el('p', b, l);
    if (buttons.length) { const r = el('div', b); for (const [t, f] of buttons) { const k = el('button', r, t); k.onclick = () => f(k); } } else b.t = setTimeout(hud.unbanner, 4500);
  },
  unbanner() { $('banner').hidden = true; body.remove('bannered'); },
  toast(text, kind = '') { const t = el('div', $('toasts'), text, kind); setTimeout(() => t.remove(), 4000); while ($('toasts').childElementCount > 3) $('toasts').firstChild.remove(); },
  wasta(n) { const e = $('wasta'); if (wasta !== null && n > wasta) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); } wasta = n; e.querySelector('b').textContent = n; },
  // police: 0 to 5 stars. hunt: they are looking for you, so the stars flash
  wanted(n, hunt = false) {
    const s = $('stars'); n = Math.max(0, Math.min(5, Math.round(n))); s.hidden = !n; s.classList.toggle('hunt', hunt); body.toggle('wanted', n > 0);
    if (!s.childElementCount) s.innerHTML = STAR.repeat(5);
    [...s.children].forEach((e, i) => e.classList.toggle('on', i >= 5 - n)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Wanted level ${n} of 5`);
  },
  // km/h while in a car, null on foot. o.max: end of the ring round the map, o.name: the car
  speed(kmh, o = {}) {
    const on = kmh !== null && kmh !== undefined; if (body.contains('driving') !== on) { body.toggle('driving', on); $('speed').hidden = !on; }
    if (o.max) top = o.max; if (o.name !== undefined) $('speed').lastElementChild.textContent = o.name;
    if (!on) return; const v = Math.round(Math.abs(kmh)), e = $('speed').firstElementChild; if (e.textContent !== String(v)) e.textContent = v;
    document.querySelector('#map .arc').style.strokeDasharray = `${Math.min(75, (v / top) * 75).toFixed(1)} 100`;
  },
  // something you can do here: a key on a computer, a button on a phone. o: { label, key: 'KeyE', press, release, round }. null takes it away
  action(id, o) {
    const old = actions.get(id);
    if (!o) { if (old) { if (old.held) old.release?.(); old.e.remove(); actions.delete(id); } return; }
    if (old) { Object.assign(old, o); if (old.t.textContent !== o.label) old.t.textContent = o.label; return; }
    const e = el('button', $(o.round ? 'hold' : 'prompts')), a = { key: 'KeyE', ...o, e, held: false };
    el('kbd', e, a.key.replace(/^Key|^Digit/, '')); a.t = el('span', e, o.label); actions.set(id, a);
    e.onpointerdown = (v) => { e.setPointerCapture(v.pointerId); push(a); }; e.onpointerup = e.onpointercancel = e.onlostpointercapture = () => let_(a);
    e.onclick = (v) => { if (v.detail === 0) { push(a); let_(a); } }; // keyboard or screen reader
  },
  // a pin on the round map: { x, z, color, icon, rim }. rim: stays at the edge when far away. null takes it away
  blip(id, o) { o ? blips.set(id, o) : blips.delete(id); },
  // whom the map follows, for example a car: () => ({ x, z, face }). null: the walker again
  follow(f) { follow = f; },
  range(m) { wantRange = m; }, // metres from the middle of the map to its edge; null: chosen from the speed
  // [{ title, note, result, now, start }]. group: 'local' or 'gang', each has its own heading in the menu
  missions(list, group = 'local') { lists[group] = list; menu.missions(Object.keys(HEADS).flatMap((g) => (lists[g] ? [{ head: HEADS[g] }, ...lists[g]] : []))); },
  menu: (tab) => menu.open(tab),
};
function push(a) { if (!a.held) { a.held = true; a.press?.(); } }
function let_(a) { if (a.held) { a.held = false; a.release?.(); } }
const menu = makeMenu({ world: () => w, hud });
window.hud = hud;
if (hero.asks) { // who do you want to be? Asked while the city loads
  $('who').hidden = false; const c = heroCards($('who').lastElementChild, () => $('who').classList.add('done'));
  c[hero.list.indexOf(hero.now)].focus({ focusVisible: false }); newGame($('who'));
  // the first time: which language? Later: the button in the corner, and Settings
  if (lang.asks) { $('askLang').hidden = false; for (const b of $('askLang').querySelectorAll('button')) b.onclick = () => { lang.set(b.dataset.lang); $('askLang').hidden = true; }; $('askLang').querySelector('button').focus({ focusVisible: false }); }
}

const busy = () => body.contains('phone') || body.contains('trading') || body.contains('busmap') || body.contains('gps') || body.contains('intro') || !body.contains('ready');
addEventListener('keydown', (e) => {
  if (designing()) { if (e.code === 'Escape') closeDesign(); e.stopImmediatePropagation(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || busy()) return;
  if (menu.isOpen) { if (e.code === 'Escape') menu.close(); if (e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.code === 'Escape' && !body.contains('indoors')) { menu.open(); e.stopImmediatePropagation(); return; }
  if (answers) {
    const i = /^(Digit|Numpad)[1-9]$/.test(e.code) ? +e.code.slice(-1) - 1 : e.code === 'Enter' && answers.length === 1 && document.activeElement?.tagName !== 'BUTTON' ? 0 : -1;
    if (answers[i]) { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) answers[i](); }
    return;
  }
  if (e.code === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON' && accept()) { e.stopImmediatePropagation(); return; }
  if (!w?.flying && !body.contains('indoors')) for (const a of actions.values()) if (a.key === e.code) { e.stopImmediatePropagation(); if (!e.repeat) push(a); return; }
}, true);
addEventListener('keyup', (e) => { for (const a of actions.values()) if (a.key === e.code) let_(a); });
addEventListener('blur', () => { for (const a of actions.values()) let_(a); });
const accept = () => { const g = resting?.go; if (!g || hud.closed()) return false; resting = null; g(); return true; };
$('goal').onclick = () => { $('goal').blur(); if (!accept() && !body.contains('indoors')) menu.open('missions'); };
$('map').onclick = () => { menu.open('travel'); };
$('credit').onclick = () => { menu.open('credits'); };
$('menuBtn').onclick = () => { menu.open(); };
for (const i of ['run', 'jump']) $(i).addEventListener('click', () => $(i).blur());
hud.wasta(0);

function start(world) {
  w = world; menu.start();
  const map = makeMinimap(document.querySelector('#map canvas'), w.geo), gps = (w.gps = makeGps(w, hud)); let yaw = 0, last = 0, ox = w.pos.x, oz = w.pos.z, v = 0;
  (function tick(t) {
    requestAnimationFrame(tick);
    if (t - last < 40 || menu.isOpen || body.contains('indoors') || body.contains('away') || (busy() && !gps.open)) return; // 25 times a second is enough
    const dt = Math.min(0.5, (t - last) / 1000); last = t;
    const far = w.alt > 5000; if (body.contains('space') !== far) body.toggle('space', far); if (far) return;
    const p = w.flying ? w.fp : w.pos, me = (!w.flying && follow?.()) || { x: p.x, z: p.z, face: w.flying ? w.yaw : w.face }, m = w.cam.matrixWorld.elements;
    if (Math.hypot(m[8], m[10]) > 0.05) yaw = Math.atan2(-m[8], -m[10]); // the way the camera looks
    const now = Math.min(120, Math.hypot(me.x - ox, me.z - oz) / dt); v += (now - v) * 0.1; ox = me.x; oz = me.z;
    map.draw(me, yaw, wantRange ?? Math.min(900, Math.max(85 + v * 7, w.alt * 1.2)), [...blips.values()].sort((a, b) => !!a.rim - !!b.rim), { route: gps.rest() }); gps.update(me);
    if (target) { const d = Math.round(Math.hypot(target[0] - me.x, target[1] - me.z)), s = d < 1000 ? `${d} m` : `${(d / 1000).toFixed(1)} km`, e = $('goal').children[2]; if (e.textContent !== s) e.textContent = s; }
  })(0);
}
const wait = setInterval(() => { if (window.world) { clearInterval(wait); start(window.world); } }, 100);
const langs = () => { for (const i of ['langBtn', 'langSet']) { $(i).textContent = lang.ar ? 'English' : 'العربية'; $(i).lang = lang.ar ? 'en' : 'ar'; } };
for (const i of ['langBtn', 'langSet']) $(i).onclick = () => { lang.set(lang.ar ? 'en' : 'ar'); $(i).blur(); }; lang.on(langs); langs();
