// A much lighter copy of a shape, for far away: points that lie close together become one point, and triangles that shrink to nothing are left out.
import * as T from 'three';

export function rough(g, size) {
  const P = g.attributes.position, part = g.attributes.part, an = g.attributes.an, uv = an && g.attributes.uv, I = g.index ?? { count: P.count, getX: (i) => i }, at = new Map(), to = new Uint32Array(P.count), keep = [];
  for (let i = 0; i < P.count; i++) {
    const k = [P.getX(i), P.getY(i) * 1.25, P.getZ(i)].map((v) => Math.round(v / size)).join() + ':' + (part ? part.getX(i) : 0) + (an ? [an.getX(i), an.getY(i), an.getZ(i), Math.round(uv.getX(i))].map((v) => Math.round(v * 20)).join() : ''); // an: the corner a point holds on to when a door or a window is stretched
    if (!at.has(k)) { at.set(k, keep.length); keep.push([]); }
    to[i] = at.get(k); keep[to[i]].push(i);
  }
  const out = new T.BufferGeometry();
  for (const n in g.attributes) { // place and direction: the middle of the group. Everything else: from its first point
    const a = g.attributes[n], s = a.itemSize, mean = n === 'position' || n === 'normal', d = new Float32Array(keep.length * s);
    keep.forEach((l, j) => { for (let c = 0; c < s; c++) { if (mean) { for (const i of l) d[j * s + c] += a.getComponent(i, c); d[j * s + c] /= l.length; } else d[j * s + c] = a.getComponent(l[0], c); } });
    if (n === 'normal') for (let j = 0; j < keep.length; j++) { const l = Math.hypot(d[j * 3], d[j * 3 + 1], d[j * 3 + 2]) || 1; for (let c = 0; c < 3; c++) d[j * 3 + c] /= l; }
    out.setAttribute(n, new T.BufferAttribute(d, s));
  }
  const idx = [], seen = new Set();
  for (let t = 0; t < I.count; t += 3) {
    const a = to[I.getX(t)], b = to[I.getX(t + 1)], c = to[I.getX(t + 2)]; if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c);
  }
  out.setIndex(idx); out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
