// What the player is standing on, and which indoor place they are in. Used by sound.js.
import { inPoly } from './geo.js';
import { CLASS } from './streets.js';

const areas = new Map(), WOOD = /coffee|jackets|home|clothes|barber/;
function areaAt(geo, x, z) {
  const R = geo.meta.region, i = Math.floor(x / R), j = Math.floor(z / R), key = `${i},${j}`;
  if (!areas.has(key)) { areas.set(key, []); geo.region(i, j).then((r) => areas.set(key, r?.areas ?? [])); }
  return areas.get(key).find((a) => inPoly(a.p, x, z));
}
// ground: asphalt, cobble, paving, stone (stairs), grass, earth, tile, wood. e is geo.street(x, z)
export function groundAt(geo, x, z, e, place) {
  if (place) return WOOD.test(place) ? 'wood' : 'tile';
  if (geo.onStair(x, z) !== null) return 'stone';
  if (e.d < 0) return e.cob > 0.5 ? 'cobble' : 'asphalt';
  if (e.p < 0) return 'paving';
  const kind = CLASS[areaAt(geo, x, z)?.c];
  if (kind === 'park' || kind === 'pitch') return 'grass';
  if (kind === 'wild') return 'earth';
  if (kind === 'plaza') return 'paving';
  if (kind === 'cars') return 'asphalt';
  return geo.paved(x, z) > 0 ? 'paving' : 'earth';
}
