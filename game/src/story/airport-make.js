// Shapes and pictures the airport is built from. Shapes carry their colour, so everything of one kind of surface is one mesh and one draw call.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const c0 = new T.Color();
// colour a shape. low, high: darker near the floor, like the shade in a corner (from height `low` to `high`)
export function paint(g, hex, { low = null, high = 1, dark = 0.6 } = {}) {
  const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, a = new Float32Array(p.count * 3); c0.set(hex); q.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) { const k = low === null ? 1 : dark + (1 - dark) * T.MathUtils.smoothstep(p.getY(i), low, high); a[i * 3] = c0.r * k; a[i * 3 + 1] = c0.g * k; a[i * 3 + 2] = c0.b * k; }
  q.setAttribute('color', new T.BufferAttribute(a, 3)); return q;
}
export const box = (w, h, d, x, y, z, hex, r = 0, o) => paint(new T.BoxGeometry(w, h, d).rotateY(r).translate(x, y, z), hex, o); // y: its middle
export const soft = (w, h, d, x, y, z, hex, rad = 0.03, r = 0, n = 2) => paint(new RoundedBoxGeometry(w, h, d, n, rad).rotateY(r).translate(x, y, z), hex);
export const rod = (a, b, h, n, x, y, z, hex, o) => paint(new T.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z), hex, o); // y: its foot
export const tube = (pts, r, hex, n = 12, m = 7) => paint(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, m), hex);
export const turned = (list, r, x, y, z) => { const m = new T.Matrix4().makeRotationY(r).setPosition(x, y, z); return list.map((g) => g.clone().applyMatrix4(m)); };
export const join = (l) => mergeGeometries(l);
// flat ground from x0,z0 to x1,z1 with a picture that repeats every `m` metres
export function slab(x0, x1, z0, z1, y, m = 4) { const g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / m, -p.getZ(i) / m); return g; }
// an upright sheet from a to b, from y0 up to top(x, z)
export function curtain([ax, az], [bx, bz], y0, top, n, rows = 1) {
  const g = new T.PlaneGeometry(1, 1, n, rows), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i) + 0.5, h = p.getY(i) + 0.5, x = ax + (bx - ax) * k, z = az + (bz - az) * k; p.setXYZ(i, x, y0 + (top(x, z) - y0) * h, z); } g.computeVertexNormals(); return g;
}
export const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// all signs in one picture. add('exit', 3, 0.7, draw) keeps a place; plate('exit', x, y, z, turn) is the board that shows it
export function makeSigns(low) {
  const S = 2048, list = new Map(), PX = 150; let x = 0, y = 0, row = 0;
  return {
    add(id, w, h, draw, k = 1) { const a = Math.min(S - 8, Math.round(w * PX * k)), b = Math.round((a * h) / w); if (x + a + 8 > S) { x = 0; y += row + 8; row = 0; } list.set(id, { w, h, x, y, a, b, draw }); x += a + 8; row = Math.max(row, b); if (y + b > S) console.warn('airport signs: no room for', id); },
    plate(id, px, py, pz, r = 0, size = 1) { const q = list.get(id), g = new T.PlaneGeometry(q.w * size, q.h * size).rotateY(r).translate(px, py, pz), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (q.x + u.getX(i) * q.a) / S, 1 - (q.y + (1 - u.getY(i)) * q.b) / S); return g; },
    size: (id) => list.get(id), get used() { return y + row; },
    picture() { const k = low ? 0.5 : 1, c = document.createElement('canvas'); c.width = c.height = S * k; const g = c.getContext('2d'); g.scale(k, k); for (const q of list.values()) { g.save(); g.translate(q.x, q.y); g.beginPath(); g.rect(0, 0, q.a, q.b); g.clip(); q.draw(g, q.a, q.b); g.restore(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; },
  };
}
export const FONT = 'Tajawal, sans-serif';
// one line of writing that fits
export function put(g, text, x, y, size, color, align = 'center', max = 1e4, weight = 800) { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y, max); }
// a sign of the airport: dark board, Arabic on the right, English on the left, a small picture in the middle
export const board = (en, ar, icon = null, bg = '#1d262c', fg = '#ffc93c') => (g, W, H) => {
  g.fillStyle = bg; g.fillRect(0, 0, W, H); const s = H * 0.5, pad = H * 0.32; if (icon) { g.save(); g.translate(W / 2, H / 2); g.scale(H / 34, H / 34); g.strokeStyle = g.fillStyle = fg; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.translate(-12, -12); const p = new Path2D(ICON[icon]); g.stroke(p); g.restore(); }
  const w = icon ? W / 2 - H * 0.55 - pad : W / 2 - pad * 1.3; put(g, en, pad, H * 0.54, s * 0.9, fg, 'left', w, 700); put(g, ar, W - pad, H * 0.54, s, fg, 'right', w);
};
// little drawings on a 24 x 24 grid
export const ICON = {
  case: 'M6 8h12v12H6zM9 8V4h6v4M10 11v6M14 11v6', pass: 'M6 3h12v18H6zM12 7.5a3 3 0 1 0 .01 0M9 17h6', taxi: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 18v-2M17 18v-2M10 7V5h4v2', exit: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4', plane: 'M3 14l18-7-3 6-6 2-2 5-2-4z', info: 'M12 10v8M12 6h.01M12 2.500a9.500 9.500 0 1 0 .01 0', gate: 'M5 20V5h14v15M12 5v15', cup: 'M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 5h-2M8 5V3M12 5V3',
};
