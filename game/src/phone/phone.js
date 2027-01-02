// The player's phone (key P). The apps are made up, so are the people who write in them.
import './phone.css';
import { hud } from '../ui/hud.js';
import { wallet } from '../game/wallet.js';
import { shiftPay, owed, untilDue } from '../game/pay.js';
import { garage } from '../game/garage.js';
import * as C from '../jobs/career.js';
import { inbox } from '../story/inbox.js';
import { story } from '../story/state.js';
import { mine, picture, DOC } from '../civil/docs.js';

const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; e.dir = 'auto'; parent.append(e); return e; };
const btn = (parent, text, f, cls) => { const b = el('button', parent, text, cls); b.type = 'button'; b.onclick = f; return b; };
const APPS = [['shughl', 'Shughl', '💼', '#2563a8'], ['lamma', 'Lamma', '📷', '#b0466f'], ['zaqzaq', 'Zaqzaq', '🐦', '#2a8c7a'], ['hakiha', 'Hakiha', '💬', '#4a8f3c'], ['masari', 'Masari', '💰', '#a9791c'], ['amman', 'Amman today', '🌆', '#7a4a8c']];

const ID = ['id', 'My papers', '🪪', '#1f6b4f'], FIVE = ['five', '5', '5', '#000']; // nobody installed it: src/story/inbox.js

function start(w) {
  const root = el('div', document.body); root.id = 'phone'; root.hidden = true;
  const frame = el('div', root, undefined, 'frame'), bar = el('header', frame), screen = el('main', frame), foot = el('footer', frame);
  btn(foot, '● Home', () => show('home')); btn(foot, 'Close (P)', () => ui.close());
  const open = btn(document.getElementById('tr'), '📱', () => ui.open()); open.id = 'phoneBtn'; open.setAttribute('aria-label', 'Phone');
  let app = 'home', before = null, shot = false;
  const ui = {
    get isOpen() { return !root.hidden; },
    open(to = app === 'work' ? 'home' : app) {
      if (!ui.isOpen) {
        const b = document.body.classList; if (b.contains('menu') || b.contains('talking') || b.contains('busmap') || b.contains('intro') || !b.contains('ready')) return;
        for (const k in w.key) w.key[k] = 0;
        root.hidden = false; b.add('phone'); before = window.indoors; window.indoors = () => (before ? before(0) : w.paint(performance.now() / 1000));
      }
      show(to);
    },
    close() { if (!ui.isOpen) return; root.hidden = true; document.body.classList.remove('phone'); window.indoors = before; before = null; document.activeElement?.blur?.(); },
    work(head, q, pick) {
      ui.open('work'); if (!ui.isOpen) return; bar.textContent = head; screen.textContent = ''; el('p', screen, q.q, 'ask');
      q.options.forEach((o, i) => btn(screen, o, () => pick(i), q.code ? 'opt code' : 'opt'));
    },
  };
  const card = (who, text) => { const d = el('div', screen, undefined, 'card'); el('b', d, who); el('p', d, text); return d; };
  const followers = () => C.state.followers;
  const DRAW = {
    home() {
      const g = el('div', screen, undefined, 'apps');
      for (const [id, name, icon, color] of [...APPS, ...(mine(story.state).length ? [ID] : []), ...(story.state.app ? [FIVE] : [])]) { const b = btn(g, undefined, () => show(id)); const i = el('i', b, icon); i.style.background = color; el('span', b, name); const n = id === 'hakiha' ? C.state.unread + inbox.unread : id === 'five' ? inbox.unread5 : 0; if (n) el('em', b, String(n)); if (id === 'five') { b.className = 'five'; if (story.state.load != null) { b.classList.add('loading'); i.style.setProperty('--p', story.state.load + '%'); b.lastChild.textContent = `Installing ${story.state.load}%`; } } }
      const c = C.current(); if (c) card('At work', `${C.jobName(c.job.id)}${c.of ? ` · ${c.done}/${c.of}` : ''}`);
    },
    shughl() {
      const n = C.next(); card('You · ' + C.title(), `Experience ${C.state.xp} · ${followers()} followers`);
      if (n) { const p = el('progress', screen); p.max = n.xp; p.value = C.state.xp; el('small', screen, `${n.xp - C.state.xp} more experience opens: ${C.jobName(n.id)}`); }
      const c = C.current(); if (c?.job.type === 'desk') btn(screen, `Continue: ${C.jobName(c.job.id)}`, () => C.resume(), 'opt');
      if (c) btn(screen, `Quit: ${C.jobName(c.job.id)}`, () => { C.quit(); show('shughl'); }, 'opt bad');
      el('h3', screen, 'Jobs');
      for (const j of C.JOBS) {
        const locked = C.state.xp < j.xp, b = btn(screen, undefined, () => { const why = C.refuse(j); if (why) return hud.toast(why, 'bad'); ui.close(); C.start(j.id); }, locked ? 'job locked' : 'job');
        el('span', b, (locked ? '🔒 ' : '') + C.jobName(j.id)); el('em', b, `${shiftPay(j.id)} JD a shift`);
        el('small', b, locked ? `Needs ${j.xp} experience` : `${j.what} · +${j.gives} exp${C.state.done[j.id] ? ` · done ${C.state.done[j.id]}×` : ''}`);
      }
      el('h3', screen, 'Feed');
      card('Leen · student', 'Looking for a part-time job near Weibdeh. Any café hiring?'); card('Salem · driver', 'Ten years on the road. No crashes, much coffee.');
    },
    lamma() {
      btn(screen, '📸 Take a photo', () => { if (before) return hud.toast('Not here'); shot = true; take(); }, 'opt');
      if (!C.state.photos.length) el('p', screen, 'Your photos show up here.');
      for (const p of C.state.photos) { const d = el('div', screen, undefined, 'card'); el('b', d, 'You'); el('img', d).src = p.src; el('p', d, `♥ ${p.likes}`); }
    },
    zaqzaq() {
      el('small', screen, `${followers()} followers`);
      for (const t of ['يا صباح الخير يا عمّان', 'Rainbow Street is packed tonight.', `Proud to be a ${C.title().toLowerCase()}.`]) btn(screen, 'Post: ' + t, () => { C.state.followers++; C.post('You', t); show('zaqzaq'); }, 'opt');
      for (const p of C.state.posts) card(p.who, p.text);
      card('Abu Samer', 'The bus is on time today. Frame this post.');
    },
    hakiha() {
      C.state.unread = 0; C.save(); inbox.read('hakiha'); badge(); const from = inbox.list('hakiha'); for (const m of from) letter(m);
      if (!C.state.chat.length && !from.length) card('Um Khaled', 'Ya habibi, find a job. Open Shughl.');
      for (const m of C.state.chat) card(m.who, m.text);
    },
    id() { for (const [k, d] of mine(story.state)) { el('b', screen, DOC[k]).style.cssText = 'display:block;margin:12px 2px 6px'; const i = el('img', screen); i.alt = DOC[k]; i.style.cssText = 'width:100%;border-radius:12px;display:block'; picture(k, d).then((s) => (i.src = s)); if (k === 'id') el('p', screen, d.blink ? 'You blinked. It is valid forever.' : 'Your eyes are open. Show it to everybody.'); } el('small', screen, 'Papers of this game, not real documents'); },
    five() {
      inbox.read('five'); screen.classList.add('five'); const l = inbox.list('five');
      for (const m of l) letter(m); if (!l.length) el('p', screen, '...'); btn(screen, 'Delete this app', (e) => { e.target.textContent = 'No.'; }, 'opt');
    },
    // the day, the weather and what is on: src/alive
    amman() {
      const a = w.alive; if (!a) return; const c = a.clock; card(`${c.name()} · ${c.text()}`, a.weather.on ? 'Rain' : c.ramadan ? 'Ramadan nights' : 'Dry'); if (a.held()) return el('p', screen, 'Finish the mission first');
      const row = (head, l) => { el('h3', screen, head); const r = el('div', screen, undefined, 'pair'); for (const [t, k] of l) btn(r, t, () => { ui.close(); a.show[k](); }, 'opt'); };
      row('Time of day', [['Morning', 'morning'], ['Noon', 'noon'], ['Sunset', 'evening'], ['Night', 'night']]);
      row('What is on', [[a.weather.on ? 'Stop the rain' : 'Let it rain', 'rain'], ['The call to prayer', 'adhan'], ['Friday prayer', 'friday'], ['A wedding in the street', 'wedding']]);
      row('Ramadan', [[c.ramadan ? 'End Ramadan' : 'Start Ramadan', 'ramadan'], ['The cannon at sunset', 'iftar'], ['The musaharati', 'suhoor']]);
    },
    masari() {
      card('Balance', `${wallet.jd} JD`);
      if (owed()) card('Car instalments', `${owed()} JD every 4 shifts. Shifts until then: ${untilDue()}`);
      card('My cars', String(garage.cars.length));
      el('h3', screen, 'Last moves');
      for (const [n] of C.state.log) el('p', screen, `${n > 0 ? '+' : ''}${n} JD`, n > 0 ? 'good' : 'bad');
    },
  };
  // a message of the story, with its Start button
  const letter = (m) => { const d = card(m.who, ''); d.lastChild.remove(); if (m.done) d.classList.add('past'); el('p', d, m.ar).lang = 'ar'; el('p', d, m.text); if (m.done) el('small', d, 'Done ✓'); else btn(d, m.who === '5' ? 'Accept' : "I'm coming", () => { ui.close(); inbox.start(m.id); }, 'opt go'); };
  function show(id) { app = id; screen.textContent = ''; screen.classList.remove('five'); bar.textContent = [...APPS, ID, FIVE].find((a) => a[0] === id)?.[1] ?? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); DRAW[id]?.(); screen.scrollTop = 0; }
  // the picture: drawn and copied in one go, then made small so it can be kept
  function take() {
    if (!shot) return; shot = false; w.paint(performance.now() / 1000);
    const from = w.renderer.domElement, c = document.createElement('canvas'); c.width = 320; c.height = Math.round((320 * from.height) / from.width);
    c.getContext('2d').drawImage(from, 0, 0, c.width, c.height);
    const likes = 1 + Math.floor(Math.random() * (5 + followers() / 2));
    C.state.photos.unshift({ src: c.toDataURL('image/jpeg', 0.6), likes }); C.state.photos.length = Math.min(C.state.photos.length, 6); C.state.followers += Math.ceil(likes / 6); C.save(); show('lamma');
  }
  const badge = () => { open.dataset.n = C.state.unread + inbox.unread + inbox.unread5 || ''; };
  C.onChange(badge); badge(); inbox.on(() => { badge(); if (ui.isOpen && app === 'home') show('home'); }); w.phone = ui;
  let last = wallet.jd; wallet.on((jd) => { const d = Math.round((jd - last) * 100) / 100; last = jd; if (d) { C.state.log.unshift([d]); C.state.log.length = Math.min(C.state.log.length, 12); C.save(); } });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!ui.isOpen) { if (e.code === 'KeyP' && !e.repeat) ui.open(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') ui.close();
    if (!['Tab', 'Enter', 'Space'].includes(e.code)) e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  C.begin(w, ui);
}
const wait = setInterval(() => { const w = window.world; if (w?.drive && w.rooms && w.delivery) { clearInterval(wait); start(w); } }, 200);
