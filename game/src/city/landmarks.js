// The famous places of Amman: their materials, and the few that are still built here from simple shapes. The big ones come from Blender (monuments.js).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneMaterial } from './facade.js';
import { greenMat } from './time.js';
import { lampLight } from './facade.js';
import { SITES } from './sites.js';
import { firstCircle, circleHouses } from './circle3d.js';
import { baskets } from './rainbow.js';
import { monuments, monumentBlocks } from './monuments.js';
import { outOf } from '../landmarks/citadel.js';
import { M, mosqueHeight } from '../landmarks/mosques.js';
import { plainStone, fieldStone, sheetMetal } from '../landmarks/stone.js';

class Build {
  constructor() { this.l = {}; }
  add(mat, g, color, m) {
    const q = g.index ? g.toNonIndexed() : g.clone(), c = new T.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3);
    if (m) q.applyMatrix4(m);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    q.setAttribute('color', new T.BufferAttribute(a, 3));
    (this.l[mat] ??= []).push(q);
  }
  out(mats) {
    const g = new T.Group();
    for (const k in this.l) { const m = new T.Mesh(mergeGeometries(this.l[k]), mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
}
const mat = (x, y, z, ry = 0, rx = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z),
  box = (w, h, d) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
export function makeLandmarks({ scene, geo, tex, extra, base, low }) {
  const mats = {
    ruin: stoneMaterial(tex, 'wallA', 2.6), cut: stoneMaterial(tex, 'wallB', 2.6), paint: extra,
    lead: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 }),
    dark: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4 }),
    tile: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05 }), // glazed tiles
    old: plainStone(tex), marble: plainStone(tex, 0.25, 'marble'), field: fieldStone(tex, 0.34, 'field'), pebble: fieldStone(tex, 0.17, 'pebble'), zinc: sheetMetal(),
    blue: new T.MeshStandardMaterial({ map: domeTexture(), vertexColors: true, roughness: 0.32, metalness: 0.05 }),
  };
  // floodlights on the monuments at night: warm light, stronger on the sides than on top
  for (const k of ['ruin', 'cut', 'tile', 'blue', 'old', 'field', 'pebble', 'zinc', 'marble']) {
    const m = mats[k], was = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? '';
    m.onBeforeCompile = (s, r) => { was?.call(m, s, r); s.uniforms.flood = lampLight; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float flood;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.,.6,.27) * flood * ' + (/ruin|cut|old|field|pebble|marble/.test(k) ? '(vNN.y > .7 ? .3 : .75)' : '.75') + ';\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => key + 'flood' + k;
  }
  const root = new T.Group(), done = [], green = []; let flag;
  scene.add(root);
  const site = (f) => { const B = new Build(); f(B); const g = B.out(mats); root.add(g); done.push(g); };
  const G = (x, z) => geo.hill(x, z);
  geo.hill(SITES[0].x, SITES[0].z);

  // the Roman Theatre with its square, the Odeon and the Husseini Mosque come from Blender
  mats.floor = mats.old; // the same stone, under a second name for floors: they throw no shadow (monuments.js)
  monuments({ root, geo, mats, base, low });

  // the Citadel, the King Abdullah I Mosque and the Abu Darwish Mosque come from Blender too. The green lights of Abu Darwish's minaret:
  { const o = M.darwish, y = mosqueHeight.darwish(geo), [x, z] = outOf(o, ...o.tower); green.push([x, y + 21.4, z, 2.6], [x, y + 28.2, z, 2]); }

  /* ---- Raghadan flagpole: 126.8 m, flag 60 x 30 m. The place is the one the places list gives; other sources differ ---- */
  {
    const F = [1857, -1618], y = geo.hill(...F);
    site((B) => { B.add('cut', cyl(5, 5.6, 1.6, 24), '#cfc6b2', mat(F[0], y - 0.6, F[1])); B.add('lead', cyl(0.55, 1.3, 126.8, 18), '#e4e6e7', mat(F[0], y, F[1])); B.add('lead', new T.SphereGeometry(1, 16, 12), '#caa544', mat(F[0], y + 127.2, F[1])); });
    const g = new T.PlaneGeometry(60, 30, 48, 16).translate(30, 0, 0), m = new T.MeshStandardMaterial({ map: flagTexture(), side: T.DoubleSide, roughness: 0.8 }), t = { value: 0 };
    m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.06;
    m.onBeforeCompile = (s) => { s.uniforms.time = t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', `vec3 transformed=position;float k=position.x/60.,a=position.x*.17-time*2.1+position.y*.05;transformed.z+=sin(a)*3.*k+sin(a*2.3+1.)*.7*k;transformed.y+=-k*k*5.+cos(a)*.5*k;transformed.x*=.95;`).replace('#include <beginnormal_vertex>', 'float kn=position.x/60.;vec3 objectNormal=normalize(vec3(-cos(position.x*.17-time*2.1+position.y*.05)*.51*kn,0.,1.));'); };
    const f = new T.Mesh(g, m); f.position.set(F[0], y + 110.5, F[1]); f.rotation.y = 0.25; f.frustumCulled = false; f.onBeforeRender = () => { t.value = performance.now() / 1000; }; root.add(f); done.push(f); flag = m;
    geo.block([F[0] - 5, F[1] - 5, F[0] + 5, F[1] - 5, F[0] + 5, F[1] + 5, F[0] - 5, F[1] + 5]);
  }

  // the First Circle: built when its streets are loaded
  let circle; geo.onRegion = (k) => { if (k === '-1,-1' && !circle) { circle = firstCircle({ scene: root, geo, tex, low }); circleHouses({ scene: root, geo, low }); baskets({ scene: root, geo, low }); } }; geo.regions.get('-1,-1')?.then(() => geo.onRegion('-1,-1'));
  /* ---- Paris Circle: a round garden with a low stone wall to sit on. Size from the map, the rest is our own ---- */
  site((B) => {
    const C = [40.6, -639.7], g = (x, z) => geo.ground(C[0] + x, C[1] + z), R = 9.2;
    for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.2832, x = Math.sin(a) * R, z = Math.cos(a) * R; if (k % 10 === 0) continue; B.add('cut', box(1.5, 0.85, 0.55), k % 2 ? '#e4dac4' : '#d8ccb2', mat(C[0] + x, g(x, z) - 0.3, C[1] + z, a)); }
    const y = g(0, 0); B.add('cut', cyl(2.6, 2.7, 0.9, 24), '#e4dac4', mat(C[0], y - 0.25, C[1])); B.add('dark', cyl(2.3, 2.3, 0.04, 24), '#1d4a5c', mat(C[0], y + 0.64, C[1]));
    B.add('cut', cyl(0.22, 0.34, 1.7, 12), '#efe7d4', mat(C[0], y, C[1])); B.add('cut', cyl(0.95, 0.2, 0.3, 20), '#efe7d4', mat(C[0], y + 1.7, C[1]));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832 + 0.39, x = Math.sin(a) * 6.3, z = Math.cos(a) * 6.3; B.add('paint', box(1.7, 0.07, 0.45), '#6a4428', mat(C[0] + x, g(x, z) + 0.45, C[1] + z, a)); B.add('paint', box(1.7, 0.4, 0.06), '#6a4428', mat(C[0] + x * 1.035, g(x, z) + 0.6, C[1] + z * 1.035, a)); for (const e of [-0.7, 0.7]) B.add('paint', box(0.07, 0.6, 0.4), '#1b1c1d', mat(C[0] + x + Math.cos(a) * e, g(x, z) - 0.12, C[1] + z - Math.sin(a) * e, a)); }
  });
  { const l = []; for (const [x, y, z, r] of green) for (let k = 0; k < 6; k++) l.push(x + Math.sin(k * 1.047) * r, y, z + Math.cos(k * 1.047) * r); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); const m = new T.Points(g, greenMat); m.renderOrder = 5; m.frustumCulled = false; root.add(m); }
  for (const p of [[38, -642.3, 43.2, -642.3, 43.2, -637.1, 38, -637.1]]) geo.block(p);
  for (const p of monumentBlocks()) { const o = geo.block(p); if (p.h) o.h = p.h; }
  return { root, flag };
}
const canvas = (w, h, f, rx, ry) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (rx) t.repeat.set(rx, ry); return t; };
// the flag of Jordan: black, white, green, a red triangle and a white star with seven points
function flagTexture() {
  return canvas(1024, 512, (g) => {
    ['#0a0a0a', '#f7f7f5', '#007a3d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * 512) / 3, 1024, 512 / 3 + 1); });
    g.fillStyle = '#ce1126'; g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 256); g.lineTo(0, 512); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7 - Math.PI / 2, r = i % 2 ? 17 : 37; g.lineTo(171 + Math.cos(a) * r, 256 + Math.sin(a) * r); } g.fill();
  });
}
// The tiles of the King Abdullah I Mosque, from the foot of the dome (bottom) to its top: panels, the ring of windows, long six-sided fields, a net of zigzags, then plain
function domeTexture() {
  const W = 2048, H = 1024;
  return canvas(W, H, (g) => {
    const Y = (v) => (1 - v) * H, S = '#8fbcc6', D = '#1f4a72', P = '#dcecec', path = (l, c, w, fill) => { g.beginPath(); l.forEach(([x, v], i) => g[i ? 'lineTo' : 'moveTo'](x, Y(v))); if (fill) { g.closePath(); g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } },
      band = (a, b, c) => { g.fillStyle = c; g.fillRect(0, Y(b), W, Y(a) - Y(b)); };
    band(0, 1, S); band(0.09, 0.28, '#a9cbd1'); for (const v of [0.085, 0.285, 0.33, 0.49, 0.52, 0.79]) band(v, v + 0.007, D);
    for (let i = 0; i < 16; i++) { const w = W / 16, x = i * w; path([[x + 6, 0.005], [x + w - 6, 0.005], [x + w - 6, 0.045], [x + w - 22, 0.075], [x + 22, 0.075], [x + 6, 0.045]], D, 0, 1); }
    for (let i = 0; i < 96; i++) { g.fillStyle = i % 2 ? D : P; g.fillRect((i * W) / 96 + 5, Y(0.318), W / 96 - 10, 9); }
    for (let i = 0; i < 24; i++) { const w = W / 24, x = i * w; for (const [e, c] of [[0, D], [8, P], [12, D], [20, '#2f6a94']]) path([[x + 3 + e * 1.2, 0.413], [x + 20 + e * 0.6, 0.475 - e * 0.0014], [x + w - 20 - e * 0.6, 0.475 - e * 0.0014], [x + w - 3 - e * 1.2, 0.413], [x + w - 20 - e * 0.6, 0.351 + e * 0.0014], [x + 20 + e * 0.6, 0.351 + e * 0.0014]], c, 0, 1); }
    const zig = (v0, v1, n, off, c, w) => path([...Array(n * 2 + 3)].map((_, i) => [((i - 1 + off) * W) / n / 2, i % 2 ? v0 : v1]), c, w);
    for (const [o, a, b] of [[0, 0.55, 0.7], [1, 0.55, 0.7], [0, 0.62, 0.77], [1, 0.62, 0.77]]) zig(a, b, 32, o, D, 15);
    for (const [o, a, b] of [[0, 0.55, 0.7], [1, 0.55, 0.7], [0, 0.62, 0.77], [1, 0.62, 0.77]]) zig(a, b, 32, o, P, 3);
    for (let i = 0; i < 32; i++) for (const v of [0.625, 0.66, 0.695]) { const x = ((i + (v === 0.66 ? 0.5 : 0)) * W) / 32; path([[x, v - 0.014], [x + 8, v], [x, v + 0.014], [x - 8, v]], '#2f6a94', 0, 1); }
    zig(0.83, 0.87, 32, 0, '#6da3b3', 5); band(0.9, 0.904, '#6da3b3');
    g.globalAlpha = 0.07; for (let y = 0; y < H; y += 7) { g.fillStyle = '#0c2a3c'; g.fillRect(0, y, W, 1.6); } for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 1.6, H); g.globalAlpha = 1; // small tiles
  });
}
