// Haircuts and clothes that really change the player. The choices and how they go on the body: src/characters/body.js.
import { hero } from '../ui/hero.js';
import { body } from '../characters/body.js';
import { tint } from './carstock.js';
const items = () => Object.fromEntries(body.controls(hero.id).flatMap((t) => t.items.map((i) => [i.key, i])));
const now = (k) => hero.look[k] ?? items()[k]?.def, opts = (i) => (i?.options ?? []).map((o) => (Array.isArray(o) ? o : [o.id ?? o.value, o.label ?? o.name]));
export const woman = () => hero.id === 'woman';
export function change(me, patch) { hero.setLook({ ...hero.look, ...patch }); return Promise.resolve(body.apply(me, hero.id, hero.look)).catch((e) => console.warn('look', e)); }
const AR = { f153: 'ذيل حصان', f005: 'قصة بوب', f008: 'شعر طويل سادة', f018: 'شعر طويل مموج', f009: 'كعكة', m013: 'قصير', m003: 'مموج', m007: 'عالصفر', m024: 'على الجنب', short: 'لحية قصيرة', none: 'حلاقة ناعمة', stubble: 'لحية خفيفة', full: 'لحية كاملة', goatee: 'سكسوكة', moustache: 'شارب',
  thobe: 'ثوب', w_coat: 'معطف طويل', w_tee: 'تيشيرت', w_blazer: 'بليزر', w_hoodie: 'جاكيت صوف', m_denim: 'جاكيت جينز', m_flannel: 'قميص كاروهات', m_zip: 'جاكيت سحاب', m_hoodie: 'هودي' };
const DYE = ['Dark brown', 'Black', 'Brown', 'Light brown', 'Chestnut', 'Blond', 'Red', 'Grey', 'White']; // the order of the hair colours in body.js
const HATS = /^(m022|m204|m112)$/, PRICE = { thobe: 28, w_coat: 42, w_tee: 9, w_blazer: 36, w_hoodie: 22, m_denim: 32, m_flannel: 16, m_zip: 24, m_hoodie: 20 };
// what a barber or a salon can do: [{ en, ar, price, patch }]
export function cuts(salon) {
  const I = items(), off = now('cover') === 'on', l = opts(I.hair).filter(([h]) => !HATS.test(h) && (off || h !== now('hair'))).map(([h, n]) => ({ en: `${n}${off ? (woman() ? ' (scarf off)' : ' (shemagh off)') : ''}`, ar: AR[h] ?? 'قصة شعر', price: salon ? 6 : 3, patch: { cover: 'off', hair: h } }));
  if (I.beard) for (const [b, n] of opts(I.beard)) if (b !== now('beard')) l.push({ en: b === 'none' ? 'Clean shave' : `Beard: ${n.toLowerCase()}`, ar: AR[b] ?? 'لحية', price: 2, patch: { beard: b } });
  const c = I.hairColor?.options ?? I.hairColor?.colors; if (c) for (const [i, h] of c.entries()) { const v = Array.isArray(h) ? h[0] : h.value ?? h; if (typeof v === 'string' && v !== now('hairColor')) l.push({ en: `Hair dye: ${(DYE[i] ?? tint(v)).toLowerCase()}`, ar: 'صبغة شعر', price: salon ? 12 : 8, patch: { hairColor: v }, swatch: v }); }
  if (!off) l.push({ en: woman() ? 'Put the scarf back on' : 'Put the shemagh back on', ar: woman() ? 'لبس الحجاب' : 'لبس الشماغ', price: 0, patch: { cover: 'on' }, quick: true });
  return l;
}
// what hangs in this clothes shop, for whoever is playing
export function outfits(seed) {
  const I = items(), l = []; let h = seed + 5;
  opts(I.outfit).forEach(([o, n], i) => { for (let j = 0; j < 2; j++) { h = (h * 48271 + 7) % 2147483647; const key = o === 'thobe' ? 'thobe' : `top_${o}`, C = (I[key]?.options ?? I[key]?.colors ?? []).map((c) => (Array.isArray(c) ? c[0] : c.value ?? c)); const c = C[(h + j * 3) % (C.length || 1)]; if (l.some((q) => q.o === o && tint(q.swatch) === tint(c)) || (now('outfit') === o && now(key) === c)) continue; l.push({ o, en: `${n}${c ? `, ${tint(c)}` : ''}`, ar: AR[o] ?? n, price: Math.round((PRICE[o] ?? 20) * (0.85 + (h % 30) / 100)), swatch: c, patch: { outfit: o, ...(c ? { [key]: c } : {}) } }); } });
  return l;
}
