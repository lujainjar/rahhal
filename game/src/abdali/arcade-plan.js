// The arcade on the third floor: where its machines, counter and walls stand. No drawing here: the worker reads this too.
// u: metres along the front (0 = the middle of the door), v: metres behind the front. face: which way the front of a thing looks, [u, v].
export const SIZE = { w: 20, d: 14, left: 15.2 }, TOP = 3.5; // TOP: height of the ceiling, lower than in the other halls
export const COUNTER = { u0: -1.6, v: 11.3, deep: 0.66 }; // the prize counter, from u0 to the right wall
export function furnish(h) {
  const ring = (u, v, r) => h.solid.push({ u, v, r }), M = (h.machines = []), S = (h.spots = []); h.top = TOP;
  // three basketball machines on the back wall
  [-5.2, -6.7, -8.2].forEach((u, i) => { const v = h.d - 1.32; const m = { kind: 'hoops', n: i, u, v, face: [0, -1] }; M.push(m); for (const q of [-0.75, 0, 0.75]) ring(u, v + q, 0.56); S.push({ game: m, name: 'hoops ' + (i + 1), u, v: v - 1.75, way: [[-2.6, 8.9], [u, 9.3]] }); });
  // three racing seats on the left wall
  [7.4, 8.9, 10.4].forEach((v, i) => { const u = h.u0 + 1.12; const m = { kind: 'racer', n: i, u, v, face: [1, 0] }; M.push(m); for (const q of [-0.5, 0.05, 0.5]) ring(u + q, v, 0.46); S.push({ game: m, name: 'racing seat ' + (i + 1), u: u + 1.4, v, way: [[-2.6, 8.9], [-11.2, 8.9]] }); });
  // six upright machines, back to back in the middle
  for (const s of [-1, 1]) [-6.4, -7.6, -8.8].forEach((u, i) => { const v = 5.6 + s * 0.38; M.push({ kind: 'upright', n: i + (s > 0 ? 3 : 0), u, v, face: [0, s] }); ring(u, v, 0.4); S.push({ name: 'machine ' + (i + (s > 0 ? 4 : 1)), u, v: v + s * 0.95, way: s < 0 ? [[-3.2, 3.1], [u, 3.3]] : [[-2.6, 8.9], [u, 8.2]] }); });
  // two more on the back wall, beside the counter
  [-2.45, -3.45].forEach((u, i) => { const v = h.d - 0.42; M.push({ kind: 'upright', n: 6 + i, u, v, face: [0, -1] }); ring(u, v, 0.42); }); S.push({ name: 'machine 7', u: -2.45, v: h.d - 1.4, way: [[-2.6, 8.9]] });
  // air hockey in the middle, with room to walk round it
  h.hockey = { u: -3.1, v: 5.85 }; M.push({ kind: 'hockey', n: 0, ...h.hockey, face: [0, 1] }); for (const q of [-0.8, -0.27, 0.27, 0.8]) ring(h.hockey.u, h.hockey.v + q, 0.66);
  // grown-up visitors: two at the table, one at a machine, one looks on (only the first three on a phone)
  h.people = [{ who: 'salem', u: -3.1, v: 4.28, face: [0, 1], does: 'hockey' }, { who: 'dana', u: -3.1, v: 7.42, face: [0, -1], does: 'hockey' }, { who: 'hamzeh', u: -3.45, v: h.d - 1.08, face: [0, 1], does: 'play', at: M.find((m) => m.n === 7) }, { who: 'leen-student', u: 2.65, v: 7.5, face: [-1, -0.3] }]; for (const p of h.people) ring(p.u, p.v, 0.28);
  for (let u = COUNTER.u0; u < h.u1; u += 0.4) ring(u, COUNTER.v, 0.36); for (let v = COUNTER.v; v < h.d; v += 0.4) ring(COUNTER.u0 + 0.05, v, 0.36);
  h.change = { u: h.u1 - 0.32, v: 4.4 }; ring(h.change.u, h.change.v, 0.42); h.bin = { u: h.u1 - 0.3, v: 5.6 }; ring(h.bin.u, h.bin.v, 0.27);
  h.table = { u: 3.5, v: 7.9 }; ring(h.table.u, h.table.v, 0.75); // a high table with two stools
  S.push({ prizes: true, name: 'the prize counter', u: 1.6, v: COUNTER.v - 0.95, way: [] }, { name: 'the change machine', u: h.change.u - 0.95, v: h.change.v, way: [] });
}
