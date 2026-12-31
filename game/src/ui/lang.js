// The language of everything written on the screen: 'en' or 'ar' (from right to left). Kept in localStorage.ammanLang. The first time, the start screen asks.
//   lang.id          lang.set('ar')          lang.on((id) => {})          tr('Get out') -> 'انزل'
// The game writes English everywhere, as before. This file watches the page and puts Arabic in its place, so no other file has to know about it.
// The Arabic: content/ui-ar.json (made by notes/talk/ui/make.mjs), and every content file that has the English and the Arabic side by side.
//   {|ي} in the Arabic: the first is for a man, the second for a woman. {} : a number or a name. Missing words: lang.missing, in the console
import UI from '../../content/ui-ar.json';
import goods from '../../content/goods.json';
import menus from '../../content/menus.json';
import shops from '../../content/shops.json';
import abdali from '../../content/abdali.json';
import places from '../../content/places.json';
import pay from '../../content/pay.json';
import lines from '../../content/voice-lines.json';
import { hero } from './hero.js';

const read = () => { try { return localStorage.ammanLang; } catch { return null; } }, q = new URLSearchParams(location.search).get('lang'), ok = (l) => (l === 'ar' || l === 'en' ? l : null);
let id = ok(q) ?? ok(read()) ?? 'en'; const calls = [], missing = new Set(), LATIN = /[A-Za-z]{2}|\d m\b/, ARABIC = /[\u0600-\u06ff]/;
const norm = (s) => s.replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

/* ---------- the dictionary ---------- */
const exact = new Map(), rules = [], put = (en, ar) => { const k = norm(en); if (LATIN.test(k) && !exact.has(k)) exact.set(k, ar); };
for (const [en, ar] of Object.entries(UI)) {
  if (!en.includes('{}')) { put(en, ar); continue; } const k = norm(en), parts = k.split('{}').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  rules.push({ re: new RegExp('^' + parts.join('(.*?)') + '$', 's'), ar, size: k.replaceAll('{}', '').length });
}
rules.sort((a, b) => b.size - a.size);
(function pairs(o) {
  if (Array.isArray(o)) { if (o.length === 2 && typeof o[0] === 'string' && typeof o[1] === 'string') { if (ARABIC.test(o[0]) && !ARABIC.test(o[1])) put(o[1], o[0]); else if (ARABIC.test(o[1]) && !ARABIC.test(o[0])) put(o[0], o[1]); } o.forEach(pairs); return; }
  if (!o || typeof o !== 'object') return;
  for (const k in o) { const v = o[k]; if (typeof v !== 'string') { pairs(v); continue; } const ar = k === 'en' ? o.ar : k === 'name' ? o.ar ?? o.nameAr ?? o.name_ar : o[k + 'Ar'] ?? o[k + '_ar']; if (typeof ar === 'string' && ARABIC.test(ar)) put(v, ar); }
})([goods, menus, shops, abdali, places, pay]);
for (const g of Object.values(goods)) if (g?.en?.includes(',') && g.ar) put(g.en.split(',')[0], g.ar.split('،')[0]); // without the weight
for (const l of lines) { put(l.en, l.arF ? { m: l.ar, f: l.arF } : l.ar); if (l.enF) put(l.enF, l.arF ?? l.ar); }

const gender = (ar) => { const f = hero.id === 'woman'; return typeof ar === 'object' ? (f ? ar.f : ar.m) : ar.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, m, w) => (f ? w : m)); };
let cache = new Map();
function find(k, deep) {
  if (!LATIN.test(k)) return k; const e = exact.get(k) ?? exact.get(k[0].toUpperCase() + k.slice(1)); if (e) return gender(e); if (deep > 3) return null;
  for (const r of rules) { const m = r.re.exec(k); if (!m) continue; let i = 0; const got = m.slice(1).map((v) => find(norm(v), deep + 1) ?? v); return gender(r.ar).replace(/\{(\d?)\}/g, (_, n) => got[n ? n - 1 : i++] ?? ''); }
  // some texts are put together from several known ones
  const s = k.split(/( · |(?<=[.!?…]) |: |, | \/ | \()/); if (s.length > 1) { const out = s.map((p, i) => (i % 2 ? p.replace(',', '،') : find(p.trim(), deep + 1))); if (out.every((p) => p !== null)) return out.join(''); }
  return null;
}
export function tr(text) {
  if (id !== 'ar' || !LATIN.test(text)) return text; let r = cache.get(text); if (r !== undefined) return r; const k = norm(text); r = find(k, 0);
  if (r === null && !ARABIC.test(k)) missing.add(k); r = r === null ? text : text.match(/^\s*/)[0] + r + text.match(/\s*$/)[0]; if (cache.size > 3000) cache = new Map(); cache.set(text, r); return r;
}

/* ---------- the page ---------- */
const was = new WeakMap(), ATTR = ['aria-label', 'title', 'placeholder', 'alt'], SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/;
function text(n) { const o = was.get(n); let en = n.data; if (o && en === o.ar) en = o.en; else if (!LATIN.test(en)) { was.delete(n); return; } if (SKIP.test(n.parentNode?.nodeName) || n.parentNode?.closest?.('[data-asis]')) return; const ar = tr(en); was.set(n, { en, ar }); if (n.data !== ar) n.data = ar; const p = n.parentElement, twin = ar !== en && p?.previousElementSibling; if (twin || p?.hasAttribute('data-twin')) p.toggleAttribute('data-twin', !!twin && norm(twin.textContent) === norm(ar)); } // twin: the same name in both languages, one under the other
function attrs(e) { for (const a of ATTR) { const v = e.getAttribute?.(a); if (!v) continue; let o = was.get(e); if (!o) was.set(e, (o = {})); const en = o[a] && v === o[a].ar ? o[a].en : v, ar = tr(en); o[a] = { en, ar }; if (v !== ar) e.setAttribute(a, ar); } }
function walk(n) { if (n.nodeType === 3) { text(n); return; } if (n.nodeType !== 1 || SKIP.test(n.nodeName)) return; attrs(n); for (const c of n.childNodes) walk(c); }
const eye = new MutationObserver((l) => { if (id !== 'ar') return; for (const m of l) { if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else for (const n of m.addedNodes) if (n.isConnected) walk(n); } });
function apply() { const h = document.documentElement; h.lang = id; h.dir = id === 'ar' ? 'rtl' : 'ltr'; cache.clear(); walk(document.body); if (document.title) { const t = was.get(document) ?? document.title; was.set(document, t); document.title = tr(t); } }
if (id === 'ar') apply(); else { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
eye.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
hero.on(() => { if (id === 'ar') apply(); });

export const lang = {
  get id() { return id; }, get ar() { return id === 'ar'; }, missing, asks: !ok(q) && !ok(read()),
  set(l) { if (!ok(l)) return; try { localStorage.ammanLang = l; } catch {} lang.asks = false; if (l !== id) { id = l; apply(); } for (const f of calls) f(id); },
  on(f) { calls.push(f); },
  tr, learn(en, ar) { if (en && ar) put(en, ar); }, // names that come with the map
};
window.lang = lang;
