// The made-up car makers of the game, their models, and what a car costs. The car shop reads this file.
// All makers, logos and model names are invented. No real car maker is meant.
export const BRANDS = {
  nashmi: { name: 'Nashmi', ar: 'نشمي', from: 'Amman', says: 'Family cars that never let you down' },
  zaatar: { name: 'Zaatar', ar: 'زعتر', from: 'Ajloun', says: 'Small cars for small streets' },
  kawkab: { name: 'Kawkab', ar: 'كوكب', from: 'Zarqa', says: 'Old, heavy and still running' },
  noora: { name: 'Noora', ar: 'نورة', from: 'Irbid', says: 'Electric cars' },
  badia: { name: 'Badia', ar: 'بادية', from: 'Mafraq', says: 'For sand, stones and long roads' },
  saqr: { name: 'Saqr', ar: 'صقر', from: 'Aqaba', says: 'Fast cars' },
};
// key: the kind of car in CARS_ (cars.js). price: a new one, in JD, 0 when nobody sells it new. used: [price, year] second hand.
// Prices are those of the closest real car in Jordan on 30 Dec 2026: new from the dealers' lists, used from OpenSooq (see car-and-job-prices/PRICES-AND-PAY.md). sale false: nobody can buy it
export const MODELS = {
  mini: { brand: 'zaatar', name: 'Warda', ar: 'وردة', price: 14900, sale: true, used: [7900, 2020] },
  classic: { brand: 'kawkab', name: 'Sultan', ar: 'سلطان', price: 0, sale: true, used: [4300, 1993] },
  hybrid: { brand: 'nashmi', name: 'Reem', ar: 'ريم', price: 23500, sale: true, used: [14500, 2021] },
  saloon: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 21950, sale: true, used: [11200, 2017] },
  electric: { brand: 'noora', name: 'Barq', ar: 'برق', price: 33900, sale: true, used: [17200, 2021] },
  van: { brand: 'badia', name: 'Qafila', ar: 'قافلة', price: 29500, sale: true, used: [7200, 2015] },
  pickup: { brand: 'badia', name: 'Hamla', ar: 'حملة', price: 29900, sale: true, used: [16900, 2018] },
  suv: { brand: 'badia', name: 'Wadi', ar: 'وادي', price: 35000, sale: true, used: [15000, 2018] },
  offroad: { brand: 'badia', name: 'Sahra', ar: 'صحراء', price: 75500, sale: true, used: [41000, 2018] },
  coupe: { brand: 'saqr', name: 'Shaheen', ar: 'شاهين', price: 145000, sale: true, used: [23500, 2010] },
  taxi: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 0, sale: false },
  police: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 0, sale: false },
  'police-suv': { brand: 'badia', name: 'Wadi', ar: 'وادي', price: 0, sale: false },
};
// the full name of a kind: { en: 'Nashmi Reem', ar: 'نشمي ريم' }
export const fullName = (kind) => { const m = MODELS[kind], b = BRANDS[m.brand]; return { en: `${b.name} ${m.name}`, ar: `${b.ar} ${m.ar}` }; };
