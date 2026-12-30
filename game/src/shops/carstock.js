// What the car showrooms sell. Names and prices come from src/city/showroom.js when it is there (the cars' own file); until then from here.
import { CARS_, colourOf } from '../city/cars.js';
const own = Object.values(import.meta.glob('../city/showroom.js', { eager: true }))[0];
export const SCALE = 0.04; // the real price of a car is 25 times this. A job pays 20 to 150 JD, so a first car takes a few jobs
const PRICE = { mini: 11900, classic: 4500, hybrid: 21500, saloon: 22900, electric: 29500, van: 26500, pickup: 28900, suv: 34900, offroad: 64000, coupe: 78000 };
export const SOLD = Object.keys(CARS_).filter((k) => (own ? own.MODELS[k]?.sale : PRICE[k]));
export const priceOf = (k) => Math.round(((own?.MODELS[k]?.price ?? PRICE[k] ?? 9000) * SCALE) / 5) * 5;
export const carName = (k) => own?.fullName(k) ?? { en: CARS_[k].name, ar: CARS_[k].ar };
const TINT = { white: [235, 235, 235], silver: [200, 202, 205], grey: [140, 145, 150], 'dark grey': [80, 86, 92], black: [28, 30, 32], red: [150, 30, 32], blue: [40, 66, 120], 'light blue': [90, 111, 138], sand: [190, 175, 145], green: [50, 80, 62], yellow: [227, 176, 18], slate: [61, 70, 80], brown: [107, 74, 44], 'dark brown': [90, 70, 52], purple: [91, 58, 107], orange: [196, 98, 45], teal: [47, 127, 134], pink: [201, 138, 154], cream: [240, 236, 226] };
export function tint(hex) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; let b = '', bd = 1e9; for (const k in TINT) { const d = Math.hypot(...TINT[k].map((v, i) => v - c[i])); if (d < bd) { bd = d; b = k; } } return b; }
// the cars of one showroom: the first ones stand inside
export function stock(seed, n = 6) { const l = [], a = SOLD.slice(); let h = seed * 7919 + 13; while (a.length && l.length < n) { h = (h * 48271 + 11) % 2147483647; const k = a.splice(h % a.length, 1)[0]; l.push({ k, color: colourOf(k, h >> 8) }); } return l; }
