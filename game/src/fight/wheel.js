// The weapon wheel and the bag. Hold Tab for the wheel, I for the bag. On a phone: the button with your weapon on it.
import { hud } from '../ui/hud.js';
import { bag } from '../game/bag.js';
import { ARMS, SLOTS, owned } from './arms.js';

const ICON = { // drawn on 48 x 48
  hands: '<path d="M12 23v-6a3 3 0 0 1 6 0v-3a3 3 0 0 1 6 0v0a3 3 0 0 1 6 0v3a3 3 0 0 1 6 0v11c0 8-5 12-12 12-8 0-13-5-14-12l-1-4a3 3 0 0 1 3-3h8a3 3 0 0 1 0 6h-5"/>',
  slipper: '<path d="M8 29c0-7 5-9 10-9 7 0 11 4 18 4 5 0 6 3 6 6 0 4-3 5-8 5H16c-5 0-8-2-8-6zM18 20c2 6 6 9 13 9"/>', stone: '<path d="M10 30l5-13 12-5 11 9 1 11-9 6H16zM15 17l9 8 14-4M24 25l-2 13"/>',
  stick: '<path d="M10 40L34 13M31 10c3-4 9 1 6 5-2 3-6 1-6-2"/>', wrench: '<path d="M10 38l17-17c-2-6 3-12 9-10l-5 5 1 4 4 1 5-5c2 6-4 11-10 9L14 42c-3 2-6-1-4-4z"/>', shibriya: '<path d="M8 40l9-9M13 27l8 8M18 31c8-3 17-8 22-21-2 15-9 22-19 24"/>',
  pistol: '<path d="M7 15h33v8H24l-2 5h-5l-3 12H7l3-15H7zM24 23c0 3-1 5-3 5"/>', hunting: '<path d="M4 33l12-8 27-12 1 3-22 11-5 1-9 9zM22 26l1 5"/>', bullets: '<path d="M13 38V20c0-5 3-9 4-9s4 4 4 9v18zM27 38V20c0-5 3-9 4-9s4 4 4 9v18zM13 32h8M27 32h8"/>', shells: '<path d="M12 10h9v28h-9zM27 10h9v28h-9zM12 31h9M27 31h9"/>', vest: '<path d="M15 9l5 4h8l5-4 5 5-3 8v17H13V22l-3-8zM24 13v26"/>', spoon: '<path d="M24 40V23M24 23c-9-3-7-15 0-15s9 12 0 15z"/>',
  food: '<path d="M8 25h32c0 8-6 13-16 13S8 33 8 25zM16 19c-2-3 2-4 0-8M24 19c-2-3 2-4 0-8M32 19c-2-3 2-4 0-8"/>', medicine: '<path d="M11 14h26v24H11zM24 19v14M17 26h14"/>', clothes: '<path d="M16 10l-9 6 4 7 4-2v18h18V21l4 2 4-7-9-6c-2 4-14 4-16 0z"/>', thing: '<path d="M9 17l15-8 15 8v15l-15 8-15-8zM9 17l15 8 15-8M24 25v15"/>',
};
const FOOD = /veg|fruit|bread|sweets|grocery|meat|spices/, svg = (n) => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[n]}</svg>`;
const iconOf = (id) => (ICON[id] ? id : FOOD.test(bag.info(id)?.cat) ? 'food' : /clothes|shoes/.test(bag.info(id)?.cat) ? 'clothes' : bag.info(id)?.cat === 'medicine' ? 'medicine' : 'thing');
// what eating it gives back
const good = (id) => { const g = bag.info(id); if (id === 'painkiller') return 50; if (id === 'plaster') return 25; if (id === 'vitamin') return 15; if (g?.eat) return Math.round(12 + Math.min(20, (g.price ?? 1) * 8)); return /tomato|cucumber|grapes|baklawa|choc|nuts/.test(id) ? 10 : 0; };

export function makeWheel(w, fight) {
  const touch = matchMedia('(pointer:coarse)').matches || w.low, el = (t, p, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; p?.append(e); return e; };
  const root = el('div', document.body); root.id = 'wheel'; root.hidden = true; const chip = el('button', document.getElementById('tr')); chip.id = 'arm'; chip.setAttribute('aria-label', 'Weapons and bag'); let open = false, held = false, pick = null, mx = 0, my = 0, box = null, tab = 'all';
  const ok = () => !w.flying && !window.indoors && !['talking', 'trading', 'busmap', 'design', 'intro', 'away', 'menu'].some((c) => document.body.classList.contains(c));
  /* ---------- the wheel ---------- */
  const R0 = 88, R1 = 196, seg = (i) => { const a = (k, r) => { const q = ((i + k) / 8) * Math.PI * 2 - Math.PI / 2; return `${(Math.cos(q) * r).toFixed(1)} ${(Math.sin(q) * r).toFixed(1)}`; }, g = 0.485; return `M${a(-g, R0)}A${R0} ${R0} 0 0 1 ${a(g, R0)}L${a(g, R1)}A${R1} ${R1} 0 0 0 ${a(-g, R1)}Z`; };
  const count = (id) => { const a = ARMS[id]; return a.gun ? `${fight.loaded[id]}/${bag.count(a.uses)}` : id === 'stone' ? `${bag.count(id)}` : ''; };
  function draw() {
    root.innerHTML = `<div class="ring"><svg viewBox="-200 -200 400 400">${SLOTS.map((id, i) => `<path d="${seg(i)}" data-i="${i}"/>`).join('')}</svg>${SLOTS.map((id, i) => { const q = (i / 8) * Math.PI * 2 - Math.PI / 2; return `<span class="${owned(id) ? '' : 'no'}" style="left:${(50 + Math.cos(q) * 35.5).toFixed(2)}%;top:${(50 + Math.sin(q) * 35.5).toFixed(2)}%">${svg(id)}<b>${owned(id) ? count(id) : ''}</b></span>`; }).join('')}<div class="mid"><h4></h4><p dir="rtl"></p><em></em></div></div><button class="solid">Bag${touch ? '' : ' <kbd>I</kbd>'}</button>`;
    root.querySelectorAll('path').forEach((p) => { p.onpointerenter = () => choose(+p.dataset.i); p.onclick = () => { choose(+p.dataset.i); close(true); }; }); root.querySelector('button').onclick = () => { close(false); openBag(); }; choose(Math.max(0, SLOTS.indexOf(fight.arm())));
  }
  function choose(i) { pick = i; const id = SLOTS[i], a = ARMS[id]; root.querySelectorAll('path').forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('no', !owned(SLOTS[k])); }); const m = root.querySelector('.mid'); m.children[0].textContent = a.en; m.children[1].textContent = a.ar; m.children[2].textContent = owned(id) ? (a.gun ? `${fight.loaded[id]} loaded, ${bag.count(a.uses)} left` : id === 'stone' ? `${bag.count(id)} left` : '') : 'You do not have it'; }
  function show() { if (open || box || !ok()) return; open = true; mx = my = 0; draw(); root.hidden = false; document.body.classList.add('wheel'); w.slow = 0.2; }
  function close(use) { if (!open) return; open = held = false; root.hidden = true; document.body.classList.remove('wheel'); w.slow = 1; if (use) take(SLOTS[pick]); }
  function take(id) { if (!owned(id)) { hud.toast(`You have no ${ARMS[id].en.toLowerCase()}`, 'bad'); return; } bag.hand = id === 'hands' ? null : id; try { localStorage.ammanHand = bag.hand ?? ''; } catch {} label(); }
  try { const id = localStorage.ammanHand; if (id && ARMS[id] && owned(id)) bag.hand = id; } catch {}
  let last = ''; function label() { const id = fight.arm(), s = `${id}|${ARMS[id].uses ? count(id) : ''}|${fight.loading > 0}`; if (s === last) return; last = s; chip.innerHTML = `${svg(id)}<b>${fight.loading > 0 ? '…' : ARMS[id].uses ? count(id) : ''}</b>`; }
  chip.onclick = () => { chip.blur(); open ? close(false) : show(); }; root.onpointerdown = (e) => { if (e.target === root) close(false); };
  addEventListener('pointermove', (e) => { if (!open || !held) return; mx += e.movementX; my += e.movementY; const l = Math.hypot(mx, my); if (l > 90) { mx *= 90 / l; my *= 90 / l; } if (l > 22) choose(((Math.round((Math.atan2(my, mx) + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8); });
  /* ---------- the bag ---------- */
  function openBag() { if (box || !ok()) return; close(false); w.slow = 0.05; document.body.classList.add('trading'); box = el('div', document.body); box.id = 'trade'; box.className = 'bag'; box.onpointerdown = (e) => { if (e.target === box) shutBag(); }; list(); }
  function shutBag() { if (!box) return; box.remove(); box = null; document.body.classList.remove('trading'); w.slow = 1; }
  function list() {
    const kinds = { all: ['All', () => true], arms: ['Weapons', (g) => g.cat === 'weapon' || !!ARMS[g.id]], food: ['Food', (g) => good(g.id) > 0], rest: ['Things', (g) => g.cat !== 'weapon' && !ARMS[g.id] && !good(g.id)] }, y = box.querySelector('.grid')?.scrollTop ?? 0;
    box.innerHTML = '<div class="card"><div class="top"><div><h4>Your bag</h4><div class="ar" dir="rtl">شنتتك</div></div><button class="x" aria-label="Close">×</button></div><div class="tabs"></div><div class="grid"></div><div class="foot"></div></div>'; box.querySelector('.x').onclick = shutBag;
    for (const k in kinds) { const b = el('button', box.querySelector('.tabs'), k === tab ? 'on' : ''); b.textContent = kinds[k][0]; b.onclick = () => { tab = k; list(); }; }
    const grid = box.querySelector('.grid'), all = [...(bag.count('slipper') ? [] : [['slipper', 1]]), ...bag.list].filter(([id]) => kinds[tab][1]({ ...bag.info(id), id }));
    for (const [id, n] of all) { const g = bag.info(id), c = el('div', grid, `it${bag.hand === id ? ' on' : ''}`, `${svg(iconOf(id))}<b></b><span dir="rtl"></span>${n > 1 ? `<i>${n}</i>` : ''}<div></div>`); c.children[1].textContent = g.en; c.children[2].textContent = g.ar; const d = c.lastElementChild, btn = (t, f, cls) => { const b = el('button', d, cls); b.textContent = t; b.onclick = () => { f(); if (box) list(); }; };
      if (ARMS[id]) btn(bag.hand === id ? 'Put away' : 'Hold', () => take(bag.hand === id ? 'hands' : id), 'use'); else if (id === 'vest') btn('Wear', () => { if (fight.vest >= 50) return hud.toast('You wear one already'); if (bag.take('vest')) fight.vest = 50; }, 'use'); else if (good(id)) btn(`${bag.info(id).cat === 'medicine' ? 'Use' : 'Eat'} +${good(id)}`, () => { if (fight.hp >= 100) { hud.toast('You are full of life already'); return; } if (bag.take(id)) fight.heal(good(id)); }, 'use'); if (id !== 'slipper' && id !== 'spoon') btn('Drop', () => { bag.take(id); if (!bag.count(id) && bag.hand === id) take('hands'); }); }
    if (!all.length) el('p', grid, 'none').textContent = 'Nothing here yet. Shops sell food, medicine and tools.'; grid.scrollTop = y; box.querySelector('.foot').textContent = `Life ${Math.round(fight.hp)} of 100${fight.vest > 0 ? `, vest ${Math.round(fight.vest * 2)}%` : ''}`;
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (box) { if (e.code === 'Escape' || e.code === 'KeyI') { shutBag(); e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (e.code === 'Tab' && (open || ok())) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && !open) { show(); held = open; } return; }
    if (open && e.code === 'Escape') { close(false); e.stopImmediatePropagation(); return; }
    if (e.code === 'KeyI' && !e.repeat && (open || ok())) { openBag(); return; } const n = /^Digit([1-8])$/.exec(e.code); if (n && ok() && !e.repeat) { if (open) { choose(n[1] - 1); close(true); } else if (owned(SLOTS[n[1] - 1])) take(SLOTS[n[1] - 1]); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Tab' && open && held) { e.preventDefault(); close(true); } }); addEventListener('blur', () => close(false));
  bag.on((id) => { if (bag.hand && !owned(bag.hand)) bag.hand = null; label(); }); label();
  return { show, close, openBag, shutBag, take, label, get open() { return open; } };
}
