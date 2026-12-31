// The walk-in shops of the whole city: one builder for each kind, for any width and depth, with colours that change from shop to shop.
// Same measures as build.js: x right when you look out, z = 0 the front wall, smaller z = further inside, y = 0 the floor.
import * as T from 'three';
import { Things as F, font, rnd, pick, DARK, OAK, WALNUT, BRASS, STEEL, BLACK } from './things.js';
import { CEIL } from '../city/rooms.js';
import { nameOf } from './names.js';
import { cafe, cafeLook, barista, skinOf, Seats as M } from './cafes.js';
import { stock, carName, priceOf, yearOf } from './carstock.js';
const PI = Math.PI, H = PI / 2;
// [frame, sign, letters, wall, lower wall, tiles, awning or 0]
const LOOK = {
  warm: [['#14171a', '#14171a', '#e6c58a', '#d9c7a8', '#4b2f1f', '#d9cfbb #2c4a44 #b98a4e #7a2f26', 0], ['#4a2c1c', '#5a3622', '#ffe9c4', '#ead9bd', '#6b4325', '#e6dac2 #7a3b22 #c99a4b #3d4a3a', ['#7a3b22', '#f1e6cf']], ['#23423c', '#23423c', '#f3e2b5', '#e5dcc3', '#34564e', '#dcd6c2 #23423c #b98a4e #8a4630', ['#23423c', '#eee6d2']], ['#6b2230', '#6b2230', '#ffe3c8', '#ecd9c6', '#5a2a2a', '#e8dcc8 #6b2230 #c9a24b #33476b', 0]],
  fresh: [['#1f5a4a', '#1f5a4a', '#fff2d2', '#f0e6d0', '#5d9c8c', '#e9e2d0 #1f5a4a #c9a24b #b23a24', ['#1f6a54', '#f1e8d2']], ['#a8402a', '#8e2f25', '#fff0d8', '#f3e6cf', '#d98a5f', '#ecdcbc #a8402a #d9a441 #5a4632', ['#a8402a', '#f4e6cb']], ['#1e4668', '#1e4668', '#ffffff', '#eceae0', '#7aa6bd', '#e2e2da #1e4668 #c9a24b #7a8a94', ['#24567d', '#f0ede4']], ['#6d5a1c', '#75601e', '#fff6da', '#f2e8c9', '#c9b260', '#e8e0c4 #75601e #3c5a3a #a8402a', ['#8a7224', '#f4ecd2']]],
  clean: [['#24466b', '#1d4f91', '#ffffff', '#eef0ec', 0, '#dfe1de 0 0 0', 0], ['#e4e6e6', '#0f6a4a', '#ffffff', '#f0f3ef', 0, '#e2e4e0 0 0 0', 0], ['#2a2d31', '#2a2d31', '#f4f4f0', '#e9e9e6', 0, '#cfd1cf 0 0 0', 0], ['#8a2a2a', '#a3121a', '#ffffff', '#f1efe9', 0, '#dcd9d2 0 0 0', 0], ['#0f6a78', '#0f7d8c', '#ffffff', '#edf2f1', 0, '#dde3e2 0 0 0', 0], ['#c4501a', '#d8611f', '#ffffff', '#f3eee6', 0, '#dedad2 0 0 0', 0], ['#e2b21f', '#1e2124', '#ffd23a', '#f1efe6', 0, '#d8d8d2 0 0 0', 0], ['#5a2f7a', '#5a2f7a', '#ffffff', '#efecf2', 0, '#dddbe0 0 0 0', 0]],
  soft: [['#5b2036', '#5b2036', '#ffe3c8', '#ead2c4', 0, '#e6d6c4 #5b2036 #c79a4b #33476b', 0], ['#2b2b30', '#2b2b30', '#f3ead8', '#e6e0d6', 0, '#d6d0c4 0 0 0', 0], ['#4a3a5c', '#4a3a5c', '#f6e8ff', '#e4dae6', 0, '#ded6de #4a3a5c #b99a6b #7a2f4a', 0], ['#2f4f4a', '#2f4f4a', '#f3e8cf', '#dfe4da', 0, '#d9d8c8 #2f4f4a #c9a24b #8a4630', 0], ['#ece6da', '#ece6da', '#2b2622', '#efe8dc', 0, '#dcd4c6 #9a7f5c #c9a24b #6b5a48', 0], ['#a8593f', '#a8593f', '#fff1e2', '#f0dccd', 0, '#e8dacb #a8593f #d0a55a #4b5a4a', ['#a8593f', '#f6e8da']]],
};
const TYPE = { cafe: 'warm', food: 'fresh', grill: 'fresh', bakery: 'warm', sweets: 'warm', juice: 'fresh', veg: 'fresh', market: 'clean', butcher: 'clean', spices: 'warm', clothes: 'soft', shoes: 'soft', gold: 'soft', optics: 'clean', perfume: 'soft', gifts: 'soft', pharmacy: 'clean', phones: 'clean', books: 'warm', hardware: 'clean', barber: 'warm', salon: 'soft', laundry: 'clean', cars: 'clean' };
const FITS = { butcher: [3, 0, 3, 5], market: [0, 1, 3, 4, 5], phones: [0, 2, 5, 6, 7], hardware: [6, 5, 0, 2], laundry: [0, 4, 0, 4, 7], optics: [2, 0, 4, 7], cars: [2, 0, 3, 2, 4] }; // clean fronts that suit the kind
export const lookOf = (r) => { if (r.kind === 'cafe' && r.x !== undefined) return cafeLook(r); const n = Math.floor(r.seed / 7), t = TYPE[r.kind]; if (r.kind === 'pharmacy') return LOOK.clean[1]; const f = FITS[r.kind]; if (!f) return LOOK[t][n % LOOK[t].length]; const l = LOOK.clean[f[n % f.length]]; return r.kind === 'laundry' ? Object.assign([...l], { 4: '#a9ccd6' }) : l; };
// Surfaces of the other shops. floor, wall (0: plaster in the colour of the look), lower wall (0: as it is), back wall
const EAT = [
  { floor: 'check #cfc8b6 #7d8f86', low: 'p:zellige #4f8a7c #e6e0d0', chair: 'school' },
  { floor: '#d8cdb8 #7a3b22 #c99a4b #2f4a4a', wall: 'p:stones #cdb78f #a8946e', chair: 'rush' },
  { floor: 'boards #7d5c40', back: 'p:brick #94523c #cfc0a8', chair: 'iron' },
  { floor: 'terrazzo #d6cebf #a8694e #5a7a6a #c9a24b', low: 'p:zellige #c98a4a #efe4cc', chair: 'shell' },
  { floor: 'check #d6cdb8 #9a5a42', low: 'p:zellige #dcd8cc #b8b0a0', back: 'p:zellige #2f5d7a #d6d9d6', chair: 'bent' },
  { floor: 'cement #a8a49c', back: 'p:slats #a87a4e #3a2a1c', chair: 'iron' },
];
const SELL = [{}, { floor: 'boards #8a6a4c' }, { floor: 'terrazzo #d3cbbd #7a6a58 #b08a5a #6f8a80', back: 'p:slats #a8845c #4a3828' }, { floor: 'check #d2ccbe #8a8478', back: 'p:brick #a5684c #d0c2ac' }, { floor: '#d6d0c0 #4a6470 #b89a6a #7a4a3a', wall: 'p:stones #cfbd9a #ac9a76' }, { floor: 'boards #5f4634', back: 'p:zellige #5f8a84 #dcd8cc' }];
const EATS = /food|grill|juice/, SELLS = /clothes|shoes|gifts|perfume|books|spices|sweets|bakery|barber|salon/;
const skin = (r) => (EATS.test(r.kind) ? EAT[skinOf(r, EAT.length)] : SELLS.test(r.kind) ? SELL[skinOf(r, SELL.length)] : {});
export const tileOf = (r) => skin(r).floor ?? lookOf(r)[5];
const SELLER = { men: ['faris-cashier', 'hamzeh', 'omar-student', 'yazan-coffee-seller', 'abu-samer-bus-driver', 'salem', 'abu-laith', 'abu-mahmoud-vegetables'], women: ['dana', 'leen-student', 'um-khaled', 'rima-baker'] };
const MEN = ['Khaldoun', 'Mutaz', 'Zuhair', 'Ayman', 'Nidal', 'Saif', 'Fawzi', 'Bassam', 'Anas', 'Jamal', 'Tareq', 'Hazem'], WOMEN = ['Hadeel', 'Suha', 'Rawan', 'Maysoon', 'Abeer', 'Nisreen', 'Lubna', 'Ghada'];
// who works there: the same person every time you come back
export function sellerOf(r) {
  const woman = r.kind === 'salon' || (/clothes|perfume|gifts|pharmacy|books|bakery|sweets|optics/.test(r.kind) && r.seed % 5 < 2), l = woman ? SELLER.women : SELLER.men, n = Math.floor(r.seed / 3);
  if (r.kind === 'cafe') { const owner = barista(r), w = SELLER.women.includes(owner), m = w ? WOMEN : MEN; return { owner, name_owner: m[n % m.length] }; }
  const owner = r.kind === 'bakery' && woman ? 'rima-baker' : r.kind === 'veg' ? 'abu-mahmoud-vegetables' : r.kind === 'cafe' && r.seed % 3 === 0 ? 'yazan-coffee-seller' : l[n % (r.kind === 'salon' ? 2 : l.length - (woman ? 1 : 0))];
  return { owner, name_owner: (woman ? WOMEN : MEN)[n % (woman ? WOMEN : MEN).length] };
}

/* ---------- goods on a shelf: (k, y, w) from -w/2 to w/2 ---------- */
const row = (w, s, f) => { const n = Math.floor(w / s); for (let i = 0; i < n; i++) f(-w / 2 + (i + 0.5) * (w / n), i); };
// a shoe: low at the toe, high at the heel
const shoe = () => { const g = new T.SphereGeometry(1, 8, 4, 0, PI * 2, 0, H), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * 0.041, p.getY(i) * (z < 0 ? 0.1 : 0.1 - 0.05 * z), z * 0.127); } g.computeVertexNormals(); return g; };
const G = {
  bottles: (k, y, w) => row(w, k.low ? 0.17 : 0.125, (x) => { const c = pick(['#d9a6b8', '#c9b06b', '#9fb7c9', '#7a5a8a', '#e8dfc9', '#2c2f38', '#b9d0c0']), h = 0.08 + rnd() * 0.07; k.box('gloss', 0.07, h, 0.045, x, y, 0.05, c); k.cyl('metal', 0.014, 0.014, 0.03, x, y + h, 0.05, pick([BRASS, STEEL, BLACK]), { n: 8 }); if (rnd() < 0.6) k.box('paint', 0.08, h + 0.05, 0.06, x, y, -0.06, c); }),
  books: (k, y, w) => { for (let x = -w / 2; x < w / 2 - 0.06; ) { const t = 0.018 + rnd() * 0.035, h = 0.19 + rnd() * 0.08; if (rnd() < 0.06) { x += 0.05; continue; } k.box('cloth', t, h, 0.16, x + t / 2, y, 0.03, pick(['#7a2f26', '#24466b', '#2f5d4d', '#c9a24b', '#e6dcc6', '#3a3340', '#8a4630', '#5a7a8a', '#1f2a2c', '#b8583a'])); x += t + 0.002; } },
  gifts: (k, y, w) => row(w, 0.27, (x, i) => { const c = pick(['#b5322a', '#2f7d6f', '#33476b', '#d9a441', '#7a2f58', '#e8dfc9']); if (i % 4 === 0) { k.box('paint', 0.15, 0.11, 0.13, x, y, 0, c, { bevel: 0.006 }); k.box('gloss', 0.153, 0.112, 0.022, x, y, 0, '#f4ecd2'); k.box('gloss', 0.022, 0.113, 0.133, x, y, 0, '#f4ecd2'); } else if (i % 4 === 1) k.turn('gloss', [[0, 0], [0.05, 0], [0.075, 0.07], [0.03, 0.17], [0.045, 0.21], [0.038, 0.21]], x, y, 0, c, 14); else if (i % 4 === 2) F.dallah(k, x, y, 0, 0.75, pick([BRASS, '#b87a4a'])); else { k.ball('cloth', 0.055, x, y + 0.055, 0, c, 1, 9); k.ball('cloth', 0.04, x, y + 0.14, 0, c, 1, 9); for (const s of [-1, 1]) k.ball('cloth', 0.017, x + s * 0.03, y + 0.175, 0, c, 1, 6); } }),
  tins: (k, y, w) => row(w, 0.17, (x, i) => { const c = pick(['#c9402c', '#24567d', '#e3a02c', '#3c6b3a', '#e8e6dd']); if (i % 3) { k.cyl('metal', 0.066, 0.066, 0.16, x, y, 0, STEEL, { n: 14 }); k.cyl('paint', 0.0675, 0.0675, 0.1, x, y + 0.03, 0, c, { n: 14, open: true }); } else k.box('paint', 0.13, 0.12, 0.2, x, y, 0, c); }),
  jars: (k, y, w) => row(w, 0.18, (x) => F.jar(k, x, y, 0, pick(['#8a3b22', '#d9a441', '#5c6b2c', '#3a2a22', '#c9402c', '#e0c88a', '#6b3a1c']), 0.075, 0.23, pick([BRASS, '#3b2517']))),
  shoes: (k, y, w) => row(w, k.low ? 0.4 : 0.3, (x) => { const c = pick(['#1c1c20', '#5a3420', '#e9e6df', '#7a2f38', '#33476b', '#a5794f']), l = pick(['#f1efe8', '#1a1512']); for (const s of [-0.055, 0.055]) { k.add('paint', new T.CylinderGeometry(1, 1, 0.02, 9).scale(0.043, 1, 0.13), l, x + s, y + 0.01, 0.01); k.add('cloth', shoe(), c, x + s, y + 0.02, 0.01); } }),
  glasses: (k, y, w) => row(w, 0.2, (x) => { const c = pick(['#17181a', '#6b4229', BRASS, '#7a2f38', '#33476b']); for (const s of [-1, 1]) { k.add('gloss', new T.TorusGeometry(0.026, 0.004, 4, 10), c, x + s * 0.034, y + 0.035, 0.06); k.box('gloss', 0.004, 0.005, 0.12, x + s * 0.062, y + 0.04, 0, c); } k.box('gloss', 0.02, 0.004, 0.004, x, y + 0.04, 0.06, c); }),
  phones: (k, y, w) => row(w, 0.16, (x) => { const c = pick(['#17181a', '#e8e8ea', '#33476b', '#c9b06b', '#7a5a8a']); k.box('gloss', 0.075, 0.155, 0.009, x, y, 0.05, c, { rot: [-0.25, 0, 0] }); k.box('glow', 0.066, 0.135, 0.002, x, y + 0.01, 0.056, pick(['#3f7fd0', '#e07a4a', '#6fae8f', '#b56fb0']), { rot: [-0.25, 0, 0] }); }),
};
const meds = [['مسكن', '#f4f6f6'], ['فيتامين', '#f0c24a'], ['شراب', '#e9eef4'], ['ضماد', '#cfe6da'], ['كريم', '#f6e3e8'], ['قطرة', '#9fc4d8'], ['حليب أطفال', '#f3e6c4'], ['شامبو', '#7fb28b']];
const boxes = [['شاحن', '#f4f6f6'], ['سماعات', '#23262a'], ['كفر', '#3f7fd0'], ['بطارية', '#e3a02c'], ['كيبل', '#e8eaea'], ['شاشة', '#1d2f55']];

/* ---------- the parts ---------- */
const till = (k, x, y, z) => k.at(x, y, z, PI, () => { k.box('paint', 0.34, 0.1, 0.34, 0, 0, 0, '#2a2d31', { bevel: 0.015 }); k.box('paint', 0.3, 0.2, 0.03, 0, 0.12, -0.08, '#2a2d31', { rot: [-0.2, 0, 0], bevel: 0.01 }); k.box('glow', 0.26, 0.15, 0.004, 0, 0.145, -0.06, '#86b7d6', { rot: [-0.2, 0, 0] }); });
// a run of shelves against a wall. at: middle on the wall, yaw: the way it looks
function wallShelves(k, x, z, yaw, w, goods, color, { h = 2.1, d = 0.34, rows = [0.2, 0.62, 1.04, 1.42, 1.76] } = {}) {
  if (w < 0.7) return; k.at(x, 0, z, yaw, () => k.at(0, 0, d / 2 + 0.03, 0, () => { F.shelves(k, w, h, d, rows.map((y) => [y, (y, w) => goods(k, y, w)]), color); k.block(0, 0, w + 0.06, d + 0.06, h); }));
}
const lampsOn = (k, l, kind, color) => l.slice(0, 6).forEach(([x, z, p = 2.5]) => k.at(x, 0, z, 0, () => { if (kind === 'tube') { k.box('paint', 1.25, 0.05, 0.16, 0, CEIL - 0.05, 0, '#ffffff'); k.box('glow', 1.2, 0.012, 0.12, 0, CEIL - 0.062, 0, '#f4f8ff'); k.lamp(0, CEIL - 0.35, 0, p); } else if (kind === 'spot') F.spot(k, CEIL, p); else F.pendant(k, 2.2, CEIL, color, 0.17, p); }));
// a table with chairs; seats go into the list
function eatery(k, seats, x, z, { round = false, top = '#f2ece0', chair = DARK, seat = '#8a5a36', side = false, make = null } = {}) {
  const t = { x, z, h: 0.74 }; k.at(x, 0, z, 0, () => F.table(k, { w: 0.68, d: 0.68, round, top })); if (round) k.post(x, z, 0.24); else k.block(x, z, 0.56, 0.56);
  for (const s of [1, -1]) { const q = side ? { x: x + s * 0.64, z, yaw: -s * H } : { x, z: z + s * 0.64, yaw: s > 0 ? PI : 0 }; k.at(q.x, 0, q.z, q.yaw, () => (make ? make() : F.chair(k, chair, seat))); const o = { x: q.x, z: q.z, r: 0.18 }; k.solid.push(o); seats.push({ ...q, h: 0.47, table: t, solid: o }); }
}

/* ---------- the rooms ---------- */
export function* makeRoom(k, r, menu, B) {
  if (r.kind === 'cafe') return yield* cafe(k, r, menu, { ...B, name: nameOf(r.kind, r.seed) });
  const W = r.w - 0.24, D = r.d, R = W / 2, L = lookOf(r), [frame, back, ink, wall, low, , awning] = L, S = r.seed, kind = r.kind, name = nameOf(kind, S), door = r.door, wood = pick2(S, [WALNUT, OAK, '#5b3a25', '#8a5a3a']);
  const open = kind === 'veg'; B.front(k, r, name, { frame, back, ink, panel: frame, awning: awning || (open ? ['#3f7a34', '#f3ecd6'] : null), mat: L === LOOK.warm[1] ? 'wood' : 'paint', frame2: awning ? undefined : pick2(S >> 2, [undefined, BRASS, '#e6e8ea']), bars: S % 2 === 0, glow: TYPE[kind] === 'clean', open, noleaf: open, solid: open, pillarColor: pick2(S >> 1, ['#e3d8c1', '#cbbfa8', '#e6dcc6', '#d8cdb6']) }); k.cut(); yield 'front';
  const K = skin(r); B.shell(k, r, { wall: K.wall ? '#ffffff' : wall, wallMat: K.wall ?? 'plaster', backMat: K.back, backColor: K.back ? '#ffffff' : undefined, low: K.wall ? null : K.low ? [1.35, K.low, '#ffffff'] : low ? [kind === 'cafe' ? 1.05 : 1.3, L === LOOK.warm[0] || L === LOOK.warm[1] ? 'wood' : 'glaze', low] : null, ceil: '#f3eee3', skirt: low ? '#8d7a5c' : '#9aa3a8', beams: TYPE[kind] === 'warm' && S % 3 ? '#4b3020' : null });
  // which side of the room is away from the door
  const far = door > 0 ? -1 : 1, out = { solid: k.solid };
  yield;
  if (/cafe|food|grill|juice/.test(kind)) return yield* eatIn();
  if (kind === 'barber' || kind === 'salon') return yield* hair();
  if (kind === 'laundry') return yield* laundry();
  if (kind === 'cars') return yield* showroom();
  if (kind === 'clothes') return yield* clothes();
  if (/bakery|sweets|butcher|gold/.test(kind)) return yield* cases();
  if (kind === 'veg') return yield* veg();
  return yield* shelves();

  // walls full of shelves, a counter at the back
  function* shelves() {
    const color = { pharmacy: '#e9eeec', phones: '#e4e6e8', market: '#d9dcdc', hardware: '#9aa0a3', optics: '#efefec', perfume: '#efe6e0' }[kind] ?? wood;
    const P = kind === 'market' ? B.packs(k) : kind === 'pharmacy' ? B.packs(k, meds) : kind === 'phones' ? B.packs(k, boxes) : null, pk = (k, y, w) => F.packs(k, y, w, 0.3, P, { h: kind === 'pharmacy' ? [0.07, 0.17] : [0.14, 0.24] });
    const goods = { market: pk, pharmacy: pk, phones: pk, books: G.books, gifts: G.gifts, hardware: G.tins, spices: G.jars, shoes: G.shoes, optics: G.glasses, perfume: G.bottles }[kind], few = k.low || kind === 'gifts';
    const rows = kind === 'shoes' ? [0.25, 0.6, 0.95, 1.3, 1.65] : few ? [0.3, 0.85, 1.35, 1.75] : [0.2, 0.62, 1.04, 1.42, 1.76], cz = -D + 1.55, len = D - 2.6;
    for (const s of [-1, 1]) { wallShelves(k, s * R, -0.75 - len / 2, -s * H, len, goods, color, { rows }); yield; }
    wallShelves(k, 0, -D, 0, W - 0.5, goods, color, { rows: rows.slice(1), d: 0.28 }); yield;
    const cw = Math.min(2.6, W - 2.0), cx = far * (W / 2 - 0.36 - cw / 2 - 0.5) * 0.6; B.counter(k, cx, cz, cw, { color: TYPE[kind] === 'clean' ? frame === '#e4e6e6' ? '#2f7d5f' : frame : wood, top: '#e9e4da', panel: TYPE[kind] === 'clean' ? 'paint' : 'wood', h: 0.98 }); till(k, cx + cw / 2 - 0.35, 0.98, cz);
    if (/phones|optics|perfume/.test(kind)) { B.vitrine(k, cx - 0.35, 0.98, cz, cw - 1.0, 0.3, 0.44, 1); k.at(cx - 0.35, 1.01, cz, 0, () => (kind === 'phones' ? G.phones : goods)(k, 0, cw - 1.2)); }
    // the middle, when there is room for it
    const mid = -0.75 - len / 2 + 0.3; if (W > 5.6 && len > 3) {
      if (/market|books|gifts|hardware|pharmacy/.test(kind)) k.at(0, 0, mid, H, () => { const w = Math.min(2.6, len - 1.9); for (const s of [0, PI]) k.at(0, 0, 0, s, () => k.at(0, 0, 0.18, 0, () => F.shelves(k, w, 1.3, 0.32, [0.14, 0.5, 0.9].map((y) => [y, (y, w) => goods(k, y, w)]), color))); k.block(0, 0, w + 0.1, 0.74, 1.2); });
      else if (kind === 'shoes') k.at(0, 0, mid, 0, () => { k.box('cloth', 1.3, 0.4, 0.5, 0, 0.03, 0, '#7a2f38', { bevel: 0.06 }); k.block(0, 0, 1.3, 0.5); });
      else if (kind === 'spices') for (let i = 0; i < 4; i++) k.at(-0.45 + (i % 2) * 0.9, 0, mid + (i > 1 ? 0.45 : -0.45), 0, () => { k.cyl('cloth', 0.24, 0.27, 0.46, 0, 0, 0, '#cdb48a', { n: 16 }); k.add('cloth', new T.TorusGeometry(0.25, 0.035, 7, 20), '#bfa375', 0, 0.46, 0, [H, 0, 0]); k.ball('cloth', 0.24, 0, 0.44, 0, ['#c9702c', '#5c6b2c', '#3a2418', '#e0c88a'][i], 0.45, 14); k.post(0, 0, 0.26); });
      else k.at(0, 0, mid, 0, () => { k.box('wood', 1.3, 0.82, 0.6, 0, 0, 0, color); k.block(0, 0, 1.34, 0.64); B.vitrine(k, 0, 0.82, 0, 1.3, 0.3, 0.6, 1); (kind === 'phones' ? G.phones : goods)(k, 0.86, 1.1); });
    }
    yield; const T2 = TYPE[kind] === 'clean'; lampsOn(k, [[-R * 0.45, -1.5], [R * 0.45, -1.5], [-R * 0.45, mid - 0.4], [R * 0.45, mid - 0.4], [cx, cz + 0.2]], T2 ? 'tube' : kind === 'books' || kind === 'spices' ? 'pendant' : 'spot', frame);
    return { ...out, owner: [cx - 0.2, cz - 0.62, 0], order: [cx - 0.2, cz + 0.8], cool: T2 };
  }

  // glass cases along the back with what they sell in them
  function* cases() {
    const cz = -D + 2.1, cw = W - 1.55, cx = far * -0.72 * -1 * (kind === 'x' ? 0 : 1), H0 = 0.86; // the way round is on the door side
    B.counter(k, cx, cz, cw, { color: wood, top: '#efe9dd', h: H0, panel: kind === 'butcher' ? 'glaze' : 'wood' }); B.vitrine(k, cx - 0.3, H0, cz, cw - 0.75, 0.46, 0.54, kind === 'gold' ? 1 : 2); till(k, cx + cw / 2 - 0.3, H0, cz); yield;
    const l = cx - 0.3 - (cw - 0.75) / 2 + 0.12, n = cw - 0.99, c = kind === 'sweets' ? ['baklawa', 'maamoul'] : ['kaak', 'maamoul'];
    if (kind === 'bakery' || kind === 'sweets') { const s = k.low ? 0.2 : 0.13; for (let x = 0; x < n; x += s) for (const z of [-0.15, -0.02, 0.11]) B.pastry(k, x < n / 2 ? c[0] : c[1], l + x, H0 + 0.035, cz + z); for (let x = 0; x < n; x += s * 1.5) for (const z of [-0.09, 0.07]) B.pastry(k, x < n / 2 ? c[1] : 'baklawa', l + x, H0 + 0.24, cz + z); }
    if (kind === 'sweets') { const q = 2; k.at(-far * (R - 0.4), 0, -1.55, far * H, () => { k.box('wood', q * 0.86 + 0.1, 0.8, 0.74, 0, 0, 0, wood); k.box('metal', q * 0.86 + 0.14, 0.03, 0.78, 0, 0.8, 0, '#cfd3d5'); for (let i = 0; i < q; i++) M.knafeh(k, (i - (q - 1) / 2) * 0.86, 0.83, 0, 0.36); k.block(0, 0, q * 0.86 + 0.14, 0.78); }); }
    if (kind === 'butcher') { for (let x = 0; x < n; x += 0.34) { B.tray(k, l + x + 0.1, H0 + 0.03, cz, 0.3, 0.42, '#e8eaea'); for (let i = 0; i < 5; i++) k.box('gloss', 0.1 + rnd() * 0.06, 0.045, 0.09 + rnd() * 0.05, l + x + 0.04 + rnd() * 0.12, H0 + 0.045 + (i > 2 ? 0.03 : 0), cz - 0.13 + (i % 3) * 0.13, pick(['#9b2f2a', '#a83c34', '#b5564a', '#c98a78']), { bevel: 0.02, rot: [0, rnd() * 3, 0] }); }
      k.tube('metal', [[-R + 0.5, 2.25, -D + 0.6], [R - 0.5, 2.25, -D + 0.6]], 0.016, STEEL, 2, 6); for (let x = -R + 0.8; x < R - 0.6; x += 0.42) { k.tube('metal', [[x, 2.25, -D + 0.6], [x, 2.12, -D + 0.62]], 0.006, STEEL, 2, 4); for (let i = 0; i < 6; i++) k.ball('gloss', 0.034, x + Math.sin(i * 1.4) * 0.012, 2.08 - i * 0.055, -D + 0.62, pick(['#a8483a', '#9b3a30']), 1.1, 8); } }
    if (kind === 'gold') { for (let x = 0.06; x < n; x += 0.28) { k.box('cloth', 0.2, 0.02, 0.36, l + x + 0.05, H0 + 0.03, cz, '#2a1a30'); for (let i = 0; i < 6; i++) k.add('metal', new T.TorusGeometry(0.018, 0.004, 6, 14), '#e2b64a', l + x + (i % 3) * 0.055, H0 + 0.056, cz - 0.08 + (i > 2 ? 0.14 : 0), [H, 0, 0]); }
      for (let i = 0; i < Math.floor((W - 0.8) / 0.55); i++) { const x = -R + 0.7 + i * 0.55; k.at(x, 1.35, -D + 0.12, 0, () => { k.box('cloth', 0.4, 0.5, 0.05, 0, 0, 0, '#3a2040', { bevel: 0.015 }); for (const q of [0.07, 0.1, 0.13]) k.add('metal', new T.TorusGeometry(q, 0.0045, 5, 18, PI), '#e2b64a', 0, 0.36, 0.035, [0, 0, PI]); k.ball('metal', 0.018, 0, 0.22, 0.04, '#e2b64a', 1, 8); }); } }
    yield; // the wall behind
    if (kind === 'bakery') { k.at(far * (R - 1.2), 0, -D + 0.42, 0, () => { k.box('metal', 1.7, 1.9, 0.75, 0, 0, 0, '#9a9ea1', { bevel: 0.02 }); k.block(0, 0, 1.75, 0.8, 2); for (const y of [0.35, 0.95, 1.5]) { k.box('paint', 1.4, 0.34, 0.02, 0, y, 0.38, '#1a120c'); k.box('glow', 1.3, 0.05, 0.01, 0, y + 0.03, 0.392, '#ff8a2c'); k.tube('metal', [[-0.6, y - 0.05, 0.42], [0.6, y - 0.05, 0.42]], 0.014, STEEL, 2, 6); } }); wallShelves(k, -far * 0.95, -D, 0, W - 3.2, (k, y, w) => row(w, 0.27, (x) => { for (let i = 0; i < 3; i++) B.pastry(k, 'bread', x, y + i * 0.028, 0); }), wood, { rows: [0.4, 0.85, 1.3, 1.7] }); }
    if (kind === 'sweets') wallShelves(k, 0, -D, 0, W - 0.8, G.gifts, wood, { rows: [0.9, 1.35, 1.75], d: 0.26 });
    if (kind === 'butcher') k.at(far * (R - 1.0), 0, -D + 0.36, 0, () => { k.box('metal', 1.5, 2.1, 0.62, 0, 0, 0, '#c9ced0', { bevel: 0.02 }); k.box('metal', 0.04, 0.5, 0.04, -0.6, 0.9, 0.33, STEEL); k.block(0, 0, 1.55, 0.66, 2.1); });
    // the front half: things to look at and one place to sit
    const side = -far; if (kind === 'sweets' && D > 6.4) { const seats = []; eatery(k, seats, far * (R - 0.62), -2.0, { round: true }); out.seats = seats; } else if (kind === 'bakery') k.at(far * (R - 0.45), 0, -1.9, -far * H, () => { F.table(k, { w: 1.5, d: 0.7, h: 0.82, top: '#b98a57', mat: 'wood' }); k.block(0, 0, 1.55, 0.74); for (const x of [-0.36, 0.36]) { B.tray(k, x, 0.82, 0, 0.62, 0.52); for (const a of [-0.15, 0.15]) B.pastry(k, 'manakish', x + a, 0.832, 0); } }); else if (kind === 'gold') k.at(far * (R - 0.5), 0, -1.8, -far * H, () => { F.sofa(k, 1.5, '#5b2036'); k.block(0, 0, 1.5, 0.84); });
    F.picture(k, (S % 2 ? B.art.hills : B.art.olive)(k), S % 2 ? 0.9 : 0.5, 0.64, side * (R - 0.01), 1.55, -D * 0.45, -side * H, wood);
    yield; lampsOn(k, [[-R * 0.45, -1.3], [R * 0.45, -1.3], [cx - cw * 0.3, cz + 0.05, 2], [cx + cw * 0.25, cz + 0.05, 2]], kind === 'butcher' ? 'tube' : 'pendant', frame);
    return { ...out, owner: [cx, cz - 0.66, 0], order: [cx, cz + 0.85], serve: [[-far * (R - 0.42), cz - 0.66], [-far * (R - 0.42), cz + 0.8]], aisle: kind === 'sweets' ? 0 : -far * (R - 0.6), cool: kind === 'butcher' };
  }

  function* clothes() {
    const red = B.art.stitch(k), C = pick2(S >> 1, [['#33476b', '#2b2b30', '#5a4632', '#6b7a4a', '#7a2f38'], ['#e6dcc6', '#b98a57', '#7a5a4a', '#2f4f4a', '#c9a0a0'], ['#17181a', '#3a3a42', '#7a7a80', '#e8e6e0', '#5b2036']]);
    const rail = (x, z, yaw, w) => w > 0.9 && k.at(x, 0, z, yaw, () => { for (const s of [-1, 1]) { k.cyl('metal', 0.014, 0.014, 1.66, (s * w) / 2, 0, 0, BLACK, { n: 8 }); k.box('metal', 0.03, 0.025, 0.46, (s * w) / 2, 0, 0, BLACK); } k.cyl('metal', 0.014, 0.014, w, 0, 1.66 - w / 2, 0, BLACK, { rot: [0, 0, H], n: 8 }); for (let u = -w / 2 + 0.16; u < w / 2 - 0.1; u += k.low ? 0.24 : 0.15) F.coat(k, pick(C), rnd() < 0.2 ? red : null, u, 1.55, 0, H); k.block(0, 0, w + 0.1, 0.52); });
    const len = D - 3.3; for (const s of [-1, 1]) { rail(s * (R - 0.4), -1.0 - len / 2, H, len); yield; }
    const cz = -D + 1.3; B.counter(k, far * 0.4, cz, Math.min(2.2, W - 2.2), { color: wood, top: '#d8b98e', h: 0.94 }); till(k, far * 0.4 + 0.5, 0.94, cz); k.box('cloth', 0.44, 0.05, 0.32, far * 0.4 - 0.35, 0.94, cz, C[0], { bevel: 0.015 });
    for (let i = 0; i < Math.floor((W - 0.6) / 1.1); i++) { const n = Math.floor((W - 0.6) / 1.1), x = (i - (n - 1) / 2) * 1.1; F.coat(k, C[i % 5], i % 2 ? red : null, x, 2.2, -D + 0.09, 0); }
    if (W > 5.4) k.at(0, 0, -1.4 - len / 2, 0, () => { k.box('wood', 1.3, 0.76, 0.75, 0, 0, 0, wood, { bevel: 0.01 }); k.block(0, 0, 1.34, 0.8); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.box('cloth', 0.27, 0.035, 0.3, -0.46 + i * 0.31, 0.76 + j * 0.036, 0, C[(i + j) % 5], { bevel: 0.012 }); });
    k.at(far * (R - 0.75), 0, -0.68, 0, () => { k.turn('metal', [[0, 0], [0.17, 0], [0.17, 0.02], [0.02, 0.05]], 0, 0, 0, BLACK, 20); k.cyl('metal', 0.015, 0.015, 0.9, 0, 0, 0, BLACK, { n: 8 }); k.ball('wood', 0.055, 0, 1.62, 0, OAK, 1.2, 12); F.coat(k, C[1], red, 0, 1.52, 0, 0); k.post(0, 0, 0.26); });
    yield; lampsOn(k, [[-R * 0.45, -1.5], [R * 0.45, -1.5], [-R * 0.45, -D * 0.55], [R * 0.45, -D * 0.55], [0, cz + 0.1]], 'spot');
    return { ...out, owner: [far * 0.4, cz - 0.6, 0], order: [far * 0.4, cz + 0.8] };
  }

  function* eatIn() {
    const meat = kind === 'grill', drink = kind === 'cafe' || kind === 'juice', cz = -D + 1.95, cw = Math.min(4.2, W - 1.35), cx = far * (R - cw / 2 - 0.02), gap = -far * (R - 0.55), h = 1.02, seats = [];
    B.counter(k, cx, cz, cw, { color: drink ? '#3d271a' : wood, top: drink ? '#1f2123' : '#e6e4de', panel: drink ? 'wood' : 'glaze' }); yield;
    const e = -far; // towards the gap
    if (drink) { k.at(cx - e * (cw / 2 - 0.55), h, cz, PI, () => F.espresso(k)); k.at(cx - e * (cw / 2 - 1.2), h, cz, PI, () => F.grinder(k)); if (cw > 2.6) { B.vitrine(k, cx + e * (cw / 2 - 0.7), h, cz, 1.1); for (let i = 0; i < 7; i++) for (const z of [-0.09, 0.09]) B.pastry(k, i < 4 ? 'maamoul' : 'baklawa', cx + e * (cw / 2 - 0.7) - 0.42 + i * 0.14, h + 0.035, cz + z); } }
    else { const n = Math.min(6, Math.floor((cw - 1.1) / 0.38)), x0 = cx + e * (cw / 2 - 0.15) - (e > 0 ? n * 0.38 : 0); B.vitrine(k, x0 + (n * 0.38) / 2, h, cz, n * 0.38 + 0.08, 0.34, 0.5, 1); for (let i = 0; i < n; i++) { const c = [['#e7d3a4', '#d9c08c'], ['#c9402c', '#c0382a'], ['#7fa04a', '#6f9440'], ['#d6589a', '#cf4d92'], ['#e9e1cf', '#efe9da'], ['#a5763f', '#8f6534']][i], x = x0 + (i + 0.5) * 0.38; k.box('metal', 0.34, 0.1, 0.4, x, h + 0.03, cz, STEEL); k.box('cloth', 0.31, 0.03, 0.37, x, h + 0.12, cz, c[0], { bevel: 0.012 }); if (!k.low) for (let q = 0; q < 10; q++) k.box('cloth', 0.035, 0.02, 0.035, x - 0.12 + rnd() * 0.24, h + 0.145, cz - 0.15 + rnd() * 0.3, c[1], { rot: [0, rnd() * 3, 0] }); } }
    yield; const kw = cw - 0.1; // the wall behind the counter
    k.at(cx, 0, -D + 0.32, 0, () => {
      k.box(drink ? 'wood' : 'metal', kw, 0.88, 0.56, 0, 0, 0, drink ? '#3d271a' : '#b9bdbf'); k.box('gloss', kw + 0.04, 0.04, 0.6, 0, 0.88, 0, drink ? '#d9d2c5' : '#cfd3d5', { bevel: 0.01 }); k.block(0, 0, kw, 0.62);
      if (drink) { for (const y of [1.4, 1.85]) { k.box('wood', kw * 0.52, 0.04, 0.24, e * kw * 0.2, y, -0.17, wood); k.at(e * kw * 0.2, 0, -0.17, 0, () => (y < 1.5 ? G.jars(k, y + 0.04, kw * 0.5) : row(kw * 0.5, 0.14, (x) => F.stack(k, x, y + 0.04, 0, 4)))); } for (let i = 0; i < 6; i++) F.stack(k, -kw / 2 + 0.2 + i * 0.13, 0.92, 0.05, 4); }
      else { if (meat) { k.at(e * (kw / 2 - 0.5), 0.92, 0, 0, () => { k.cyl('metal', 0.012, 0.012, 1.0, 0, 0, 0, STEEL, { n: 8 }); k.box('metal', 0.5, 0.04, 0.44, 0, 0, 0, '#8d9194', { bevel: 0.01 }); k.box('metal', 0.5, 1.0, 0.03, 0, 0, -0.23, '#8d9194'); for (const x of [-0.17, 0.17]) k.box('glow', 0.05, 0.75, 0.01, x, 0.12, -0.21, '#ff7a2c'); k.turn('cloth', [[0.04, 0.12], [0.13, 0.14], [0.17, 0.45], [0.19, 0.7], [0.12, 0.82], [0, 0.84]], 0, 0, 0, '#8a4a24', 18); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.16 + (i / 26) * 0.6; k.box('cloth', 0.09, 0.05, 0.02, Math.sin(a) * (0.13 + 0.06 * (y - 0.16)), y, Math.cos(a) * (0.13 + 0.06 * (y - 0.16)), pick(['#6e3617', '#a35c2c', '#7d4320']), { rot: [0, a, 0.1] }); } k.lamp(0, 0.5, 0.35, 0.6); }); }
        for (const [x, s] of [[0, 0.2], [0.5, 0.16]]) { k.cyl('metal', s, s, s * 1.35, x, 0.92, 0, STEEL, { n: 22 }); k.cyl('metal', s * 1.03, s * 1.03, 0.018, x, 0.92 + s * 1.35, 0, '#a4a9ac', { n: 22 }); } for (let i = 0; i < 6; i++) B.pastry(k, 'bread', -e * (kw / 2 - 0.3), 0.92 + i * 0.026, 0);
        k.box('metal', kw * 0.8, 0.34, 0.5, 0, 2.35, -0.02, '#c3c7c9', { bevel: 0.02 }); k.box('metal', kw * 0.8, 0.05, 0.54, 0, 2.31, 0, STEEL); }
    });
    if (menu.length) { const p = B.board(k, drink ? 'القائمة' : 'المنيو', menu.map((m) => [m.ar, m.en, m.price]), drink ? {} : { back: '#f6eeda', ink: '#24372f', gold: '#b23a24' }, 560, 520); F.picture(k, p, 1.35, 1.2, far * (R - 0.01), 1.45, cz + 1.25, -far * H, wood); }
    yield; // tables along both walls, the way to the counter stays free
    const o = { round: S % 2 === 0, top: drink ? '#e9e4da' : '#f2ece0', make: { school: () => M.school(k, wood, frame), rush: () => M.rush(k, wood), iron: () => M.iron(k, '#1c1e20', wood), shell: () => M.shell(k, pick2(S >> 3, ['#c98a3a', '#3f7a72', '#a8604c', '#d8cfbc'])) }[K.chair], chair: pick2(S >> 2, [DARK, '#7a4a2a', '#2f4f4a', '#1c1c20']), seat: pick2(S >> 3, ['#8a5a36', '#b07a48', '#7a2f38']) };
    for (const s of [-1, 1]) for (let z = -1.55; z > cz + (s === far ? 1.35 : 1.95); z -= 2.0) if (Math.abs(s * (R - 0.6) - door) > 1.0 || z < -2.2) eatery(k, seats, s * (R - 0.6), z, o);
    const mid = W > 8.6, dw = door * far; if (mid) for (let z = Math.abs(1.0 - dw) > 1.75 ? -1.9 : -2.6; z > cz + 1.35; z -= 2.0) eatery(k, seats, far * 1.0, z, o); // wide rooms get a row in the middle
    F.picture(k, B.art.hills(k), 0.9, 0.64, -far * (R - 0.01), 1.55, -2.6, far * H, wood); if (D > 7) F.picture(k, B.art.olive(k), 0.44, 0.58, -far * (R - 0.01), 1.55, -3.9, far * H, wood); if (drink && W > 5.5) k.at(far * (R - 0.4), 0, -0.62, 0, () => F.plant(k, 1.3));
    yield; lampsOn(k, [[-R + 0.7, -1.8], [R - 0.7, -1.8], [-R + 0.7, -3.8], [R - 0.7, -3.8], [cx - cw * 0.25, cz, 2], [cx + cw * 0.25, cz, 2]].filter(([, z], i) => i > 3 || z > cz + 1), 'pendant', frame);
    return { ...out, seats, owner: [cx, cz - 0.7, 0], order: [cx, cz + 0.85], serve: [[gap, cz - 0.7], [gap, cz + 0.85]], aisle: mid ? (far * (0.6 - (R - 1.05))) / 2 : 0, guests: seats.length > 3 && S % 3 ? [[3, S % 3 === 1 ? (drink ? 'sip' : 'eat') : null]] : [] };
  }

  // mirrors and big chairs on one side, people waiting on the other
  function* hair() {
    const s = far, n = Math.max(1, Math.min(3, Math.floor((D - 2.2) / 1.55))), lady = kind === 'salon', leather = lady ? pick2(S >> 1, ['#c98a9a', '#e6dcd2', '#5b2036']) : pick2(S >> 1, ['#7a1f1f', '#1c1c20', '#2f4f3a']), seats = [];
    for (let i = 0; i < n; i++) {
      const z = -1.75 - i * 1.55; // the client looks at the wall
      k.at(s * R, 0, z, -s * H, () => {
        k.box('wood', 1.3, 0.05, 0.36, 0, 0.84, 0.18, wood, { bevel: 0.01 }); k.box('wood', 1.2, 0.26, 0.3, 0, 0.56, 0.16, wood); k.block(0, 0.18, 1.3, 0.36); k.box(lady ? 'metal' : 'wood', 0.92, 1.12, 0.035, 0, 1.12, 0.02, lady ? BRASS : wood, { bevel: 0.015 }); k.box('gloss', 0.8, 1.0, 0.006, 0, 1.18, 0.04, '#b4c3c8');
        for (let j = 0; j < 5; j++) k.cyl('gloss', 0.024, 0.024, 0.13 + (j % 3) * 0.03, -0.5 + j * 0.085, 0.89, 0.12, pick(['#3f7fb5', '#e8dfc9', '#2f7d6f', '#c9402c', '#1c1c20']), { n: 9 }); k.cyl('gloss', 0.035, 0.035, 0.14, 0.42, 0.89, 0.14, '#7fb7c9', { n: 12 }); for (const a of [-0.012, 0.012]) k.box('metal', 0.012, 0.2, 0.006, 0.42 + a, 0.93, 0.14, STEEL, { rot: [0, 0, a * 12] }); k.box('cloth', 0.24, 0.06, 0.16, 0.1, 0.89, 0.14, '#f4f0e6', { bevel: 0.02 });
      });
      k.at(s * (R - 1.12), 0, z, s * H, () => { k.cyl('metal', 0.29, 0.29, 0.035, 0, 0, 0, STEEL, { n: 26 }); k.cyl('metal', 0.055, 0.055, 0.36, 0, 0.03, 0, '#d8dcde', { n: 14 }); k.box('cloth', 0.54, 0.13, 0.52, 0, 0.38, 0.02, leather, { bevel: 0.05 }); k.box('cloth', 0.5, 0.56, 0.12, 0, 0.5, -0.27, leather, { bevel: 0.05, rot: [-0.1, 0, 0] }); for (const a of [-1, 1]) { k.box('metal', 0.035, 0.2, 0.035, a * 0.29, 0.46, 0.02, STEEL); k.box('cloth', 0.07, 0.055, 0.38, a * 0.29, 0.66, 0.02, leather, { bevel: 0.022 }); } k.box('metal', 0.36, 0.025, 0.22, 0, 0.14, 0.46, '#aeb3b6', { bevel: 0.008 }); k.box('metal', 0.04, 0.24, 0.04, 0, 0.14, 0.3, STEEL); });
      const o = { x: s * (R - 1.12), z, r: 0.33 }; k.solid.push(o); seats.push({ x: s * (R - 1.12), z, yaw: s * H, h: 0.5, solid: o, chair: true }); yield;
    }
    const bl = Math.min(2.6, D - 3.4); k.at(-s * (R - 0.28), 0, -1.3 - bl / 2, s * H, () => { F.bench(k, bl, leather); k.block(0, 0, bl, 0.5); }); if (Math.abs(-s * (R - 0.8) - door) > 1.2 || true) for (let i = 0; i < 2; i++) seats.push({ x: -s * (R - 0.33), z: -1.3 - bl * (0.28 + i * 0.44), yaw: s * H, h: 0.45, sofa: true, wait: true, table: null });
    const cz = -D + 1.1; B.counter(k, -s * (R - 0.95), cz, 1.5, { color: wood, top: '#e9e4da', h: 0.98 }); till(k, -s * (R - 0.95), 0.98, cz); wallShelves(k, 0, -D, 0, W - 0.8, G.bottles, wood, { rows: [1.1, 1.45, 1.78], d: 0.2 });
    if (!lady) { k.at(door + 1.12 * (door > 0 ? -1 : 1), 0, 0, 0, () => { k.cyl('gloss', 0.075, 0.075, 0.62, 0, 1.45, -0.42, '#f4f4f0', { n: 16 }); for (let i = 0; i < 9; i++) k.add('gloss', new T.TorusGeometry(0.076, 0.012, 5, 16), i % 2 ? '#c0282a' : '#23509a', 0, 1.5 + i * 0.065, -0.42, [H + 0.35, 0, 0]); for (const y of [1.4, 2.07]) k.cyl('metal', 0.085, 0.085, 0.05, 0, y, -0.42, STEEL, { n: 16 }); }); }
    F.picture(k, B.art.stitch(k), 0.42, 0.58, -s * (R - 0.01), 1.5, -2.1, s * H, wood); yield;
    lampsOn(k, [[s * R * 0.45, -1.7], [s * R * 0.45, -3.3], [-s * R * 0.4, -2.2], [0, cz + 0.3]], lady ? 'pendant' : 'pendant', lady ? BRASS : frame);
    return { ...out, seats, owner: [s * (R - 1.85), -1.75, s * H], order: [s * (R - 2.0), -1.75], work: { seat: 0, stand: [s * (R - 1.72), -1.75] } };
  }

  // cars behind the big window, a desk at the back
  function* showroom() {
    const cars = [], xs = []; for (let x = -R + 1.35; x <= R - 1.3; x += 0.1) if (Math.abs(x - door) > 1.85 && (!xs.length || x - xs.at(-1) >= 2.75)) xs.push(x);
    if (!xs.length) xs.push(door > 0 ? -R + 1.3 : R - 1.3);
    const list = stock(S), z = -3.35; xs.slice(0, k.low ? 2 : 3).forEach((x, i) => {
      k.box('gloss', 2.3, 0.05, 5.0, x, 0, z, '#2a2d31', { bevel: 0.02 }); for (const s of [-1, 1]) k.box('glow', 0.02, 0.012, 4.9, x + s * 1.13, 0.045, z, '#dfeaf2'); k.block(x, z, 1.95, 4.75); cars.push({ x, y: 0.05, z, yaw: 0 });
      const n = carName(list[i].k), p = B.board(k, n.ar, [[n.ar, yearOf(list[i].k, list[i].used) ? `Used, ${yearOf(list[i].k, list[i].used)}` : 'New', priceOf(list[i].k, list[i].used)]], { back: '#f4f4f0', ink: '#1c2024', gold: '#a3121a' }, 420, 260); // the card with the price
      const e = Math.min(R - 0.3, x + 1.0); k.cyl('metal', 0.012, 0.012, 0.95, e, 0, z + 2.72, STEEL, { n: 8 }); k.cyl('metal', 0.13, 0.14, 0.02, e, 0, z + 2.72, STEEL, { n: 18 }); F.picture(k, p, 0.42, 0.26, e, 1.05, z + 2.74, 0, '#2a2d31'); k.post(e, z + 2.72, 0.12); });
    yield; const cx = far * Math.max(0, R - 1.7), cz = -D + 1.5; B.counter(k, cx, cz, 1.9, { color: '#33383d', top: '#e9ebea', panel: 'paint', h: 0.8, d: 0.72 }); till(k, cx + far * 0.5, 0.8, cz); k.box('cloth', 0.22, 0.012, 0.3, cx - far * 0.35, 0.8, cz + 0.05, '#f4f4f0');
    const seats = []; if (D > 8.8) for (const s of [-0.55, 0.55]) { const q = { x: cx + s, z: cz + 0.75, yaw: PI }; k.at(q.x, 0, q.z, q.yaw, () => F.chair(k, BLACK, '#3a3d42')); const o = { x: q.x, z: q.z, r: 0.18 }; k.solid.push(o); seats.push({ ...q, h: 0.47, solid: o, wait: true }); }
    k.at(-far * (R - 0.4), 0, -D + 0.5, 0, () => { F.plant(k, 1.3, '#d9d6cc'); k.post(0, 0, 0.24); });
    const w = Math.min(W - 2.2, 4.2); k.box('paint', w, 0.9, 0.05, 0, 1.55, -D + 0.04, back, { bevel: 0.015 }); F.picture(k, k.print(700, 150, (g, a, b) => { g.fillStyle = back; g.fillRect(0, 0, a, b); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, 62); g.direction = 'rtl'; g.fillText(name[0], a / 2, b * 0.36, a * 0.92); font(g, 30, 600); g.direction = 'ltr'; g.fillText(name[1], a / 2, b * 0.8, a * 0.9); }), w - 0.2, (w - 0.2) * 150 / 700, 0, 2.0 - (w - 0.2) * 75 / 700, -D + 0.075, 0, back);
    lampsOn(k, [...xs.slice(0, 3).flatMap((x) => [[x, -2.2, 3.4], [x, -4.6, 3.4]]), [cx, cz + 0.2]].slice(-6), 'tube');
    return { ...out, seats, cars, list, owner: [cx, cz - 0.62, 0], order: [cx, cz + 0.9], cool: true };
  }

  function* laundry() {
    const s = far, n = Math.max(2, Math.floor((D - 2.7) / 0.74)), spin = [];
    for (let i = 0; i < n; i++) { const z = -1.2 - i * 0.74; k.at(s * R, 0, z, -s * H, () => {
      k.box('paint', 0.68, 0.94, 0.66, 0, 0, 0.36, '#eef0f0', { bevel: 0.03 }); k.block(0, 0.36, 0.7, 0.7); k.box('paint', 0.62, 0.13, 0.01, 0, 0.79, 0.692, '#cfd6da'); k.cyl('metal', 0.025, 0.025, 0.02, 0.2, 0.845, 0.7, STEEL, { rot: [H, 0, 0], n: 12 }); k.box('glow', 0.12, 0.04, 0.004, -0.16, 0.835, 0.699, '#8fe0a0');
      k.add('metal', new T.TorusGeometry(0.215, 0.028, 10, 30), '#c4cacd', 0, 0.42, 0.695); k.add('paint', new T.CircleGeometry(0.2, 26), '#23282c', 0, 0.42, 0.693); k.add('case', new T.SphereGeometry(0.2, 18, 8, 0, 6.2832, 0, 1.1).rotateX(H), '#bfe0ea', 0, 0.42, 0.63);
      const v = new T.Vector3(0, 0.42, 0.7).applyMatrix4(k.M); spin.push([v.x, v.y, v.z, -s * H]); }); }
    yield; k.at(s * R, 0, -1.2 - ((n - 1) * 0.74) / 2, -s * H, () => { k.box('wood', n * 0.74, 0.035, 0.3, 0, 1.5, 0.16, '#e4e6e6'); k.at(0, 0, 0.16, 0, () => row(n * 0.74 - 0.1, 0.3, (x, i) => (i % 2 ? k.box('cloth', 0.24, 0.14, 0.22, x, 1.535, 0, pick(['#f4f0e6', '#9fc4d8', '#e6c9b0', '#c9d6c0']), { bevel: 0.03 }) : F.bottle(k, x, 1.535, 0, pick(['#3f7fd0', '#e07a4a', '#6fae8f']), 0.24)))); });
    const cz = -D + 1.75, cw = Math.min(2.4, W - 2.1), cx = -s * (R - cw / 2 - 0.05); B.counter(k, cx, cz, cw, { color: '#2f6f8f', top: '#e9ebea', panel: 'paint', h: 0.96 }); till(k, cx + 0.4, 0.96, cz); for (let i = 0; i < 3; i++) k.box('cloth', 0.34, 0.05, 0.28, cx - 0.4, 0.96 + i * 0.052, cz, ['#f4f0e6', '#9fc4d8', '#e8e6e0'][i], { bevel: 0.018 });
    // linen on shelves beside the counter
    { const w = W - cw - 0.35; if (w > 0.9) wallShelves(k, s * (R - w / 2 - 0.06), -D + 0.02, 0, Math.min(w, 1.9), (k, y, w) => row(w, 0.34, (x) => { for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) k.box('cloth', 0.27, 0.05, 0.24, x, y + i * 0.052, 0, pick(['#f4f0e6', '#9fc4d8', '#e6c9b0', '#c9d6c0', '#7a9ab0']), { bevel: 0.018 }); }), '#e4e6e6'); }
    // clean clothes in covers on a rail
    k.tube('metal', [[cx - cw / 2, 2.2, -D + 0.5], [cx + cw / 2, 2.2, -D + 0.5]], 0.016, STEEL, 2, 6); for (let x = cx - cw / 2 + 0.15; x < cx + cw / 2 - 0.05; x += 0.2) { F.coat(k, pick(['#f4f0e6', '#33476b', '#2b2b30', '#7a2f38', '#c9b8a0']), null, x, 2.1, -D + 0.5, H); k.box('case', 0.13, 0.98, 0.5, x, 1.2, -D + 0.5, '#eaf4f8'); } yield;
    // the ironing board and a bench to wait
    k.at(-s * (R - 0.42), 0, cz + 1.5, 0, () => { k.box('cloth', 0.4, 0.05, 1.25, 0, 0.86, 0, '#b9d0dc', { bevel: 0.02 }); for (const a of [-0.35, 0.35]) k.tube('metal', [[-0.15, 0, a], [0.15, 0.86, -a]], 0.012, STEEL, 2, 6); k.box('metal', 0.12, 0.05, 0.22, 0, 0.91, 0.2, STEEL, { bevel: 0.02 }); k.box('paint', 0.05, 0.08, 0.17, 0, 0.96, 0.19, '#2f6f8f', { bevel: 0.02 }); k.block(0, 0, 0.44, 1.3); });
    const seats = []; if (D > 6.2) { k.at(-s * (R - 0.28), 0, -1.55, s * H, () => { F.bench(k, 1.3, '#2f6f8f'); k.block(0, 0, 1.3, 0.5); }); seats.push({ x: -s * (R - 0.33), z: -1.55, yaw: s * H, h: 0.45, sofa: true, wait: true }); }
    k.at(s * (R - 0.95), 0, -1.2 - n * 0.74, 0, () => { k.turn('paint', [[0.16, 0], [0.24, 0.34], [0.25, 0.34], [0.17, 0.02]], 0, 0, 0, '#e8e6e0', 18); k.ball('cloth', 0.2, 0, 0.3, 0, '#7a9ab0', 0.6, 10); k.post(0, 0, 0.26); });
    lampsOn(k, [[0, -1.3], [0, -3.0], [0, -4.6], [cx, cz + 0.1]].filter(([, z]) => z > -D + 0.8), 'tube');
    return { ...out, seats, spin, owner: [cx, cz - 0.62, 0], order: [cx, cz + 0.8], cool: true };
  }

  function* veg() {
    const items = [], stand = (x, z, yaw, n, kinds) => n > 0 && k.at(x, 0, z, yaw, () => { const w = n * 0.6; k.box('wood', w + 0.06, 0.5, 0.42, 0, 0, 0.2, '#8d6a42'); k.box('wood', w + 0.06, 0.74, 0.42, 0, 0, -0.22, '#8d6a42'); k.block(0, 0, w + 0.08, 0.9); for (let i = 0; i < n; i++) for (const [j, y, z] of [[0, 0.52, 0.2], [1, 0.76, -0.22]]) { const c = -w / 2 + (i + 0.5) * 0.6; k.at(c, y, z, 0, () => F.crate(k, 0.56, 0.4, 0.14)); const v = new T.Vector3(c, y + 0.02, z).applyMatrix4(k.M); items.push({ kind: kinds[(i * 2 + j) % kinds.length], x: v.x, y: v.y, z: v.z, yaw }); } });
    const A = ['tomato', 'cucumber', 'food_lime_01', 'yellow_onion', 'eggplant', 'lemon', 'sweet_potato'], C = ['food_apple_01', 'orange', 'bananas', 'food_pomegranate_01', 'food_avocado_01'], n = Math.floor((D - 2.6) / 0.6), left = door - 1.0 + R, right = R - door - 1.0;
    stand(-R + 0.46, -1.5 - n * 0.3, H, n, A); stand(R - 0.46, -1.5 - n * 0.3, -H, n, C); yield; stand(-R + left / 2, -0.72, 0, Math.min(4, Math.floor(left / 0.62)), A); stand(R - right / 2, -0.72, 0, Math.min(4, Math.floor(right / 0.62)), C);
    const cz = -D + 1.35; B.counter(k, 0, cz, Math.min(2.2, W - 2.4), { color: '#6d5232', top: '#d9cfb8', h: 0.96 }); k.at(0.4, 0.96, cz, 0, () => { k.box('metal', 0.34, 0.1, 0.34, 0, 0, 0, '#dfe2e3', { bevel: 0.02 }); k.box('metal', 0.38, 0.02, 0.3, 0, 0.12, -0.02, STEEL, { bevel: 0.008 }); k.box('glow', 0.14, 0.045, 0.004, 0, 0.025, 0.172, '#9fe08a'); });
    wallShelves(k, 0, -D, 0, W - 0.8, G.jars, '#7d5a36', { rows: [1.0, 1.4, 1.75], d: 0.26 }); yield; lampsOn(k, [[-R * 0.5, -1.4], [R * 0.5, -1.4], [0, -D * 0.5], [0, cz]], 'pendant', '#e9e4d6');
    return { ...out, items, owner: [0, cz - 0.58, 0], order: [0, cz + 0.8] };
  }
}
const pick2 = (n, l) => l[((n % l.length) + l.length) % l.length];
