// The small stops, drawn in code, and the sizes that belong to every bus. The buses themselves: bus-model.js
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WHEEL = 0.48, CUSHION = 0.46; // CUSHION: the seat over the feet
// the steering wheel as seen from the driver's place on the floor: so far ahead, so high, its radius and how it leans (the same in both buses)
export const DRIVER = { ahead: 0.52, up: 0.77, r: 0.225, tilt: 0.663 };
const rgb = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const paint = (g, hex) => {
  const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), c = rgb(hex);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q;
};
const box = (w, h, d, x, y, z, c, ry = 0, rx = 0) => paint(new T.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z), c),
  rod = (r, h, x, y, z, c, rx = 0, rz = 0, n = 6) => paint(new T.CylinderGeometry(r, r, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z), c);

// street furniture. x: towards the road is +1 * -x here, so that the open side looks at the bus
export function furniture() {
  const DK = '#2f3437', WD = '#a9793f';
  // the shelter: back wall of glass, wooden bench, light roof. Its open side looks to +x (the road)
  const top = mergeGeometries([box(1.5, 0.09, 3.9, 0.1, 2.52, 0, '#e4e6e4'), box(1.56, 0.05, 3.96, 0.1, 2.46, 0, DK)]), shelter = mergeGeometries([...[-1.85, 0, 1.85].map((z) => box(0.07, 2.45, 0.07, -0.6, 1.23, z, DK)), box(0.06, 0.07, 3.75, -0.6, 0.35, 0, DK), box(0.06, 0.07, 3.75, -0.6, 2.1, 0, DK),
    box(0.42, 0.06, 2.3, -0.3, 0.48, -0.35, WD), ...[-1.3, 0.6].map((z) => box(0.34, 0.45, 0.06, -0.3, 0.23, z, DK)), box(0.05, 1.7, 0.05, 0.62, 0.0, 0, DK)].slice(0, -1)),
    pane = paint(new T.BoxGeometry(0.02, 1.66, 3.6).translate(-0.6, 1.23, 0), '#ffffff');
  const pole = mergeGeometries([rod(0.04, 2.9, 0, 1.45, 0, '#8b8f91', 0, 0, 8), rod(0.14, 0.05, 0, 0.03, 0, '#5a5e60', 0, 0, 10)]);
  // the floor under a shelter, to be stretched. The stations of the fast bus are made in bus-lane.js
  const slab = paint(new T.BoxGeometry(1, 1, 1).translate(0, -0.5, 0), '#cfc6b2');
  return { shelter, top, pane, pole, slab }; // top: the roof, it turns to glass when the camera looks down on you
}
