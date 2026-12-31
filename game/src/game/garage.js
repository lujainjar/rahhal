// The player's own cars: bought in a showroom, kept between visits.
//   garage.cars            [{ id, k, color, x, z, yaw, hurt }]
//   garage.add(k, color, [x, z], { price, loan })   a new car, parked at the kerb nearest to that place. false: no free place
//   garage.bring(id, [x, z])       repairs it and parks it there       garage.remove(id)
// If the cars' own code has drive.buy(), it makes the car; the rest is the same.
import { hud } from '../ui/hud.js';
let cars = [], w = null, t = 0, first = true; const live = new Map();
try { cars = JSON.parse(localStorage.ammanCars ?? '[]').filter((c) => c.k && Number.isFinite(c.x)); } catch { cars = []; }
const save = () => { try { localStorage.ammanCars = JSON.stringify(cars.map((c) => ({ ...c, x: +c.x.toFixed(1), z: +c.z.toFixed(1), yaw: +c.yaw.toFixed(2) }))); } catch {} };
const p = {};
// a free place at the side of a street
function kerb(X, Z, out = 60) {
  const { life, city, geo } = w, q = life.place(X, Z, (r) => !r.bridge && r.w >= 5 && !/foot|path|steps|pedestrian|track|cycle/.test(r.c)); if (!q) return null; let best = null;
  const taken = [...city.parkedNear(X, Z, out + 10), ...life.extra, ...life.cars, ...(w.buses?.near ?? [])];
  for (const d of [1, -1]) { if (q.r.one && d < 0) continue; for (let i = -out; i <= out; i += 3) { life.spot(q.r, q.s + i, d, q.r.w / 2 - 1.15, p); const { x, z, tx, tz } = p, e = Math.hypot(x - X, z - Z); if (best && e >= best[0]) continue;
    if (!(tx || tz) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < 5.6) || Math.hypot(x - w.pos.x, z - w.pos.z) < 2.5 || q.s + i < 6) continue;
    if ([-2.4, 0, 2.4].some((f) => { const a = x + tx * f, b = z + tz * f, c = city.push(a, b, 0.95); return geo.inside(a, b) || Math.hypot(c[0] - a, c[1] - b) > 0.15 || Math.abs(geo.ground(a, b) - geo.ground(x, z)) > 1; })) continue;
    if (geo.roadsAt(x, z).some((o) => o.r !== q.r && o.r.drive && o.e < 1)) continue; // not on a crossing
    best = [e, x, z, Math.atan2(tx, tz)]; } }
  return best && { x: best[1], z: best[2], yaw: best[3] };
}
const native = () => !!w.drive.buy;
function make(c) { const at = { x: c.x, z: c.z, yaw: c.yaw, color: c.color, plate: c.plate }, o = native() ? w.drive.buy(c.k, at) : w.drive.spawn(c.k, at); o.own = o.keep = true; o.free = false; if (Number.isFinite(c.fuel)) o.fuel = c.fuel; live.set(c.id, o); return o; }
const drop = (id) => { const o = live.get(id); live.delete(id); if (o && w.drive.car !== o) w.drive.remove(o); };
export const garage = {
  get cars() { return cars; }, save, kerb,
  add(k, color, [x, z], more = {}) { const at = kerb(x, z); if (!at) return false; const c = { id: Date.now().toString(36) + cars.length, k, color, hurt: 0, plate: Math.floor(Math.random() * 240), ...more, ...at }; cars.push(c); make(c); save(); return c; },
  bring(id, [x, z]) { const c = cars.find((c) => c.id === id), at = kerb(x, z); if (!c || !at || live.get(id) === w.drive.car && w.drive.car) return false; drop(id); Object.assign(c, at, { hurt: 0 }); make(c); save(); return true; },
  remove(id) { if (live.get(id) && live.get(id) === w.drive.car) return false; drop(id); hud.blip('car-' + id, null); cars = cars.filter((c) => c.id !== id); save(); return true; },
};
function look() {
  const { pos, drive } = w; if (!drive || !w.life || w.alt > 400 || w.intro) return;
  // back in the game: the car you used last stands near you
  if (first) { if (!w.geo.roadsAt(pos.x, pos.z).length) return; first = false; const c = cars.at(-1); if (c && c.hurt < 1 && Math.hypot(c.x - pos.x, c.z - pos.z) > 120) { const at = kerb(pos.x, pos.z); if (at) { Object.assign(c, at); hud.toast('Your car is parked near you. It is on the map', 'good'); } } }
  for (const c of cars) {
    const o = live.get(c.id), d = Math.hypot(c.x - pos.x, c.z - pos.z);
    if (o && !w.life.extra.includes(o) && drive.car !== o) { live.delete(c.id); const at = kerb(pos.x, pos.z); if (at) Object.assign(c, at); continue; } // the police took it away: it waits near you
    if (o) { Object.assign(c, { x: o.x, z: o.z, yaw: o.yaw, hurt: Math.min(1, o.hurt ?? 0), fuel: o.fuel }); if (drive.car === o && cars.at(-1) !== c) { cars.splice(cars.indexOf(c), 1); cars.push(c); return; } if (d > 380 && drive.car !== o) drop(c.id); }
    else if (d < 150 && c.hurt < 1) make(c);
    hud.blip('car-' + c.id, d > 4 ? { x: c.x, z: c.z, color: '#7fd0ff', size: 8, rim: c === cars.at(-1) } : null);
  }
  save();
}
export function startGarage(world) { w = world; w.garage = garage; w.each.push((dt) => { if ((t -= dt) < 0) { t = 0.7; if (w.drive) look(); } }); addEventListener('pagehide', () => w.drive && look()); }
