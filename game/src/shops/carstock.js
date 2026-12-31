// What the car showrooms sell. Names and prices come from src/city/showroom.js.
import { CARS_, colourOf } from '../city/cars.js';
import { MODELS, fullName } from '../city/showroom.js';
export const SOLD = Object.keys(CARS_).filter((k) => MODELS[k]?.sale);
// real prices in JD. used: second hand, year is its model year
export const priceOf = (k, used) => (used || !MODELS[k].price ? MODELS[k].used[0] : MODELS[k].price);
export const yearOf = (k, used) => (used || !MODELS[k].price ? MODELS[k].used[1] : 0);
export const carName = (k) => { const n = fullName(k); globalThis.window?.lang?.learn(n.en, n.ar); return n; };
export const carTitle = (k, used) => `${fullName(k).en}, ${yearOf(k, used) ? `used, ${yearOf(k, used)}` : 'new'}`;
const TINT = { white: [235, 235, 235], silver: [200, 202, 205], grey: [140, 145, 150], 'dark grey': [80, 86, 92], black: [28, 30, 32], red: [150, 30, 32], blue: [40, 66, 120], 'light blue': [90, 111, 138], sand: [190, 175, 145], green: [50, 80, 62], yellow: [227, 176, 18], slate: [61, 70, 80], brown: [107, 74, 44], 'dark brown': [90, 70, 52], purple: [91, 58, 107], orange: [196, 98, 45], teal: [47, 127, 134], pink: [201, 138, 154], cream: [240, 236, 226] };
export function tint(hex) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; let b = '', bd = 1e9; for (const k in TINT) { const d = Math.hypot(...TINT[k].map((v, i) => v - c[i])); if (d < bd) { bd = d; b = k; } } return b; }
// the cars of one showroom: the first ones stand inside
export function stock(seed, n = 6) { const l = [], a = SOLD.slice(); let h = seed * 7919 + 13; while (a.length && l.length < n) { h = (h * 48271 + 11) % 2147483647; const k = a.splice(h % a.length, 1)[0]; l.push({ k, color: colourOf(k, h >> 8), used: !MODELS[k].price || (h >> 4) % 5 < 3 }); }
  if (!l.some((c) => c.k !== 'classic' && priceOf(c.k, c.used) < 9000)) l[l.length - 1] = { k: 'mini', color: colourOf('mini', h >> 8), used: true }; return l; } // always one that a first salary can reach in instalments (the old classic is cash only)
