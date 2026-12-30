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
// key: the kind of car in CARS_ (cars.js). price: in JD, like cars in Amman. sale false: nobody can buy it. used: second hand
export const MODELS = {
  mini: { brand: 'zaatar', name: 'Warda', ar: 'وردة', price: 11900, sale: true },
  classic: { brand: 'kawkab', name: 'Sultan', ar: 'سلطان', price: 4500, sale: true, used: true },
  hybrid: { brand: 'nashmi', name: 'Reem', ar: 'ريم', price: 21500, sale: true },
  saloon: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 22900, sale: true },
  electric: { brand: 'noora', name: 'Barq', ar: 'برق', price: 29500, sale: true },
  van: { brand: 'badia', name: 'Qafila', ar: 'قافلة', price: 26500, sale: true },
  pickup: { brand: 'badia', name: 'Hamla', ar: 'حملة', price: 28900, sale: true },
  suv: { brand: 'badia', name: 'Wadi', ar: 'وادي', price: 34900, sale: true },
  offroad: { brand: 'badia', name: 'Sahra', ar: 'صحراء', price: 64000, sale: true },
  coupe: { brand: 'saqr', name: 'Shaheen', ar: 'شاهين', price: 78000, sale: true },
  taxi: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 0, sale: false },
  police: { brand: 'nashmi', name: 'Sindyan', ar: 'سنديان', price: 0, sale: false },
  'police-suv': { brand: 'badia', name: 'Wadi', ar: 'وادي', price: 0, sale: false },
};
// the full name of a kind: { en: 'Nashmi Reem', ar: 'نشمي ريم' }
export const fullName = (kind) => { const m = MODELS[kind], b = BRANDS[m.brand]; return { en: `${b.name} ${m.name}`, ar: `${b.ar} ${m.ar}` }; };
