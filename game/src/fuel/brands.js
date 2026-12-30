// The invented fuel companies. Every station of one real company in Amman gets the same invented one, so the city feels right without a real name.
// tools/fuel-1-places.py gives the number: 0 to 3, and 9 when the real company is not known (then one of the last two).
export const BRANDS = [
  { ar: 'عزم الجمل', en: 'Camel Power', a: '#0f6b68', b: '#f3ead6' },
  { ar: 'سبع طلعات', en: 'Seven Climbs', a: '#5b2a6e', b: '#f4efe6' },
  { ar: 'نقطة نقطة', en: 'Drop by Drop', a: '#1d2f52', b: '#f0b429' },
  { ar: 'أبو تنك', en: 'Abu Tanak', a: '#8c2f22', b: '#f5ebd8' },
  { ar: 'بدر التمام للوقود', en: 'Full Moon Fuel', a: '#23364a', b: '#e8edf0' },
  { ar: 'طريق الزيتون للوقود', en: 'Olive Road Fuel', a: '#5a6420', b: '#f3efdc' },
];
// the three sizes: w metres along the road, d metres deep, islands: how deep each stands, pumps: where on it, len: its length, office: [x, depth of its middle, width, depth]
export const SIZES = [
  { w: 34, d: 23, islands: [7.4, 14], pumps: [-4.4, 4.4], len: 14.4, office: [0, 20.4, 13, 4.4] },
  { w: 26, d: 17.5, islands: [7.4], pumps: [-3.2, 3.2], len: 11, office: [0, 15.2, 10, 3.9] },
  { w: 19, d: 13.5, islands: [7], pumps: [0], len: 6, office: [-6.4, 12, 4.4, 2.4] },
];
