// What is in the tank, and how fast it goes. No drawing here, so tools/test-fuel.mjs can test it.
import data from '../../content/fuel.json' with { type: 'json' };
export const PRICE = data.prices;
// Real cars need 5 to 15 litres for 100 km, and the whole map is only 26 km wide. In the game they use USE times as much, so that stations matter.
export const USE = 8;
export const CALL = { much: 5, fee: 3 }; // when you stand with an empty tank: so many litres are brought to you, for the fuel and this fee
// size of the tank in litres (kWh for the electric car), litres for 100 km, what goes in
const T = {
  hybrid: [43, 4.6, '90'], saloon: [50, 7.4, '90'], mini: [35, 5.7, '90'], classic: [65, 8, 'diesel'], electric: [60, 16, 'power'], suv: [57, 9, '90'], offroad: [90, 14.5, '90'],
  pickup: [76, 10, 'diesel'], van: [75, 10.5, 'diesel'], coupe: [61, 13, '95'], taxi: [50, 7.6, '90'], police: [60, 9.5, '90'], 'police-suv': [66, 11, '90'],
};
export const FUEL_KINDS = Object.keys(T);
export const tankOf = (k) => { const [size, per, kind] = T[k] ?? T.saloon; return { size, per, kind, unit: kind === 'power' ? 'kWh' : 'L' }; };
export const kindsFor = (k) => { const { kind } = tankOf(k); return kind === '90' ? ['90', '95'] : [kind]; };
export const NAME = { 90: 'petrol 90', 95: 'petrol 95', diesel: 'diesel', power: 'electricity' };
// a car nobody has looked into yet: yours is over half full, somebody else's can be anything
export const first = (o, r = Math.random()) => tankOf(o.k).size * (o.bought ? 0.6 : 0.3 + r * 0.55);
// dt seconds at v metres a second, gas 0 to 1
export function burn(k, v, gas, dt) { const { per, kind } = tankOf(k); return (per / 1e5) * v * dt * (0.75 + 0.5 * Math.abs(gas)) * USE + (kind === 'power' ? 0 : 0.0003 * USE * dt); }
const cents = (n) => Math.round(n * 100) / 100;
// what the man at the pump offers: [{ kind, much, jd, full }]
export function offers(k, fuel, jd) {
  const { size } = tankOf(k), left = size - fuel, l = [];
  for (const kind of kindsFor(k)) { const p = PRICE[kind], all = cents(left * p); if (all < 0.01) continue; if (all <= jd) l.push({ kind, much: left, jd: all, full: true }); }
  const kind = tankOf(k).kind, p = PRICE[kind], all = cents(left * p); for (const n of [10, 5]) if (n < all && n <= jd) { l.push({ kind, much: n / p, jd: n }); break; }
  if (!l.length && jd >= 0.05 && all > jd) { const n = Math.floor(jd * 100) / 100; l.push({ kind, much: n / p, jd: n }); }
  return l;
}
