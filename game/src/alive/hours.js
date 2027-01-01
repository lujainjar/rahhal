// When which shop is open. The shutter and the locked door are drawn by src/shops/index.js, which asks here.
const H = { bakery: [6, 21], cafe: [7, 1], food: [7, 24], grill: [11, 1], sweets: [9, 24], juice: [9, 24], veg: [7, 21], market: [7, 1], butcher: [8, 20], barber: [10, 22], salon: [10, 20], pharmacy: [8, 24], books: [9, 20], hardware: [8, 19], laundry: [8, 20], cars: [9, 20] }, REST = [9.5, 22];
const EAT = /^(cafe|food|grill|sweets|juice)$/, never = /home/;
export const FRIDAY = [11.6, 13.25], IFTAR = 18.8, SUHOOR = 4.2;
const inside = (h, [a, b]) => (b > 24 ? h >= a || h < b - 24 : b <= a ? h >= a || h < b : h >= a && h < b);
// [open now, the hour it opens next]
export function hours(r, c) {
  const k = H[r.kind] ? r.kind : H[String(r.id).split('_')[0]] ? String(r.id).split('_')[0] : null; if (never.test(r.id) || r.level !== undefined) return [true, 0]; const h = c.hour; let span = H[k] ?? REST;
  if (c.ramadan) { if (EAT.test(k)) span = k === 'sweets' ? [14, 2] : [IFTAR, 3]; else { if (h >= IFTAR - 0.7 && h < IFTAR + 1) return [false, IFTAR + 1]; span = [Math.max(10, span[0]), 1]; } }
  if (c.friday) { if (h >= FRIDAY[0] && h < FRIDAY[1]) return [false, FRIDAY[1]]; if (!/bakery|market|cafe|food/.test(k) && h >= 3 && h < FRIDAY[1]) return [false, Math.max(span[0], FRIDAY[1])]; }
  return [inside(h, span), span[0]];
}
export const clockText = (h, ar) => { const m = Math.round((h % 1) * 60), q = Math.floor(h) % 24; return `${q % 12 || 12}:${String(m).padStart(2, '0')} ${ar ? (q < 12 ? 'ص' : 'م') : q < 12 ? 'am' : 'pm'}`; };
