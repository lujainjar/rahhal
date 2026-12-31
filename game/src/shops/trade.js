// Buying and selling. Prices differ from shop to shop, so you can buy cheap in one place and sell dearer in another:
// a restaurant pays more for tomatoes than the vegetable shop asks. The goods and who wants them: content/goods.json.
import data from '../../content/goods.json';
import { bag } from '../game/bag.js';
import { wallet } from '../game/wallet.js';
import { hud } from '../ui/hud.js';
import { care } from './care.js';
const { goods, sells, buys } = data, sold = new Map(); // sold: how much this shop has already bought today
const num = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((h >>> 0) % 1000) / 1000; };
const round = (n) => (n < 3 ? Math.max(0.05, Math.round(n * 20) / 20) : n < 30 ? Math.round(n * 4) / 4 : Math.round(n));
const show = (n) => `${n >= 1000 ? Math.round(n).toLocaleString('en-US') : n.toFixed(2)} JD`;
export const stockOf = (kind) => (sells[kind] ?? []).flatMap((q) => (goods[q] ? [q] : Object.keys(goods).filter((i) => goods[i].cat === q)));
export const trades = (kind) => !!(sells[kind] || buys[kind]);
const full = (r, id) => goods[id].price * (0.78 + 0.5 * num(r.id + id)); // what this shop asks
export const askPrice = (r, id) => round(full(r, id) * (1 - care.off));
// what it pays you: shops of the same kind a bit more than half, others by content/goods.json. Less for each one more.
export function offer(r, id) {
  const g = bag.info(id), k = r.kind; if (!g?.price) return 0; const own = stockOf(k).includes(id), f = buys[k]?.[id]; if (!own && !f) return 0;
  const n = sold.get(r.id + id)?.n ?? 0, base = own ? full(r, id) * 0.6 : g.price * f * (0.85 + 0.3 * num(id + r.id)); return n > 7 ? 0 : round(base * 0.93 ** n);
}
export const wants = (r) => bag.list.filter(([id]) => offer(r, id) > 0);
function sell(r, id) {
  const p = offer(r, id); if (!p || !bag.take(id)) return false; const k = r.id + id, o = sold.get(k) ?? { n: 0 }; o.n++; sold.set(k, o); clearTimeout(o.t); o.t = setTimeout(() => sold.delete(k), 300000); wallet.earn(p, bag.info(id).en); return true;
}
let box = null;
export const closeTrade = () => { if (!box) return; box.remove(); const f = box.done; box = null; document.body.classList.remove('talking', 'trading'); f?.(); };
// the list on the screen. extra: [{ en, ar, price, press }] for services
export function openTrade(r, { name, ar, text, extra = [], tabs: more = [], tab = null, done, onBuy }) {
  closeTrade(); hud.quiet(); const el = (t, p, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; p.append(e); return e; };
  box = el('div', document.body); box.id = 'trade'; box.done = done; document.body.classList.add('talking', 'trading');
  const card = el('div', box, '', 'card'), top = el('div', card, '', 'top'), t = el('div', top); el('h4', t, name); const a = el('div', t, ar, 'ar'); a.dir = 'rtl'; el('p', t, text); const x = el('button', top, '×', 'x'); x.setAttribute('aria-label', 'Close'); x.onclick = closeTrade;
  const tabs = el('div', card, '', 'tabs'), list = el('div', card, '', 'list'), foot = el('div', card, '', 'foot'), stock = stockOf(r.kind); let now = tab ?? (more.length ? more[0][0] : extra.length ? 'do' : stock.length ? 'buy' : 'sell');
  const T = [...more, extra.length && ['do', 'Services'], stock.length && ['buy', 'Buy'], trades(r.kind) && ['sell', 'Sell']].filter(Boolean);
  const line = (en, ar, price, label, many, press, can = true, swatch = null) => { const l = el('div', list, '', 'line'); if (swatch) el('u', l).style.background = swatch; const q = el('div', l); el('b', q, en); const s = el('span', q, ar); s.dir = 'rtl'; if (many) el('i', l, `×${many}`); el('em', l, show(price)); const b = el('button', l, label); b.disabled = !can; b.onclick = () => { press(); if (box) draw(); }; };
  function draw() {
    tabs.textContent = ''; for (const [id, s] of T) { const b = el('button', tabs, s, id === now ? 'on' : ''); b.onclick = () => { now = id; draw(); }; }
    const y = list.scrollTop; list.textContent = '';
    const own = more.find((m) => m[0] === now); if (own) { const l = own[2](); for (const e of l) line(e.en, e.ar, e.price, e.label, 0, e.press, e.can ?? wallet.jd >= e.price, e.swatch); if (!l.length) el('p', list, own[3] ?? 'Nothing here yet.', 'none'); }
    if (now === 'do') for (const e of extra) line(e.en, e.ar, e.price, e.label ?? 'Do it', 0, e.press);
    if (now === 'buy') for (const id of stock) { const g = goods[id], p = askPrice(r, id); line(g.en, g.ar, p, 'Buy', bag.count(id), () => { if (wallet.pay(p, g.en)) { bag.add(id); onBuy?.(id, g); } }, wallet.jd >= p); }
    if (now === 'sell') { const l = wants(r); for (const [id, n] of l) { const g = bag.info(id); line(g.en, g.ar, offer(r, id), 'Sell', n, () => sell(r, id)); } if (!l.length) { const names = [...Object.keys(buys[r.kind] ?? {}), ...stock].slice(0, 5).map((i) => (window.lang?.ar ? goods[i].ar.split('،')[0] : goods[i].en.split(',')[0].toLowerCase())); el('p', list, names.length ? `You have nothing that this shop buys. They buy: ${names.join(', ')}.` : 'They do not buy anything here.', 'none'); } }
    list.scrollTop = y; foot.textContent = `You have ${show(wallet.jd)}${care.off ? `. ${Math.round(care.off * 100)}% off, because you look good` : ''}`;
  }
  draw();
}
addEventListener('keydown', (e) => { if (box && e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); closeTrade(); } }, true);
