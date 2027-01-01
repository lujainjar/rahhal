// Tools for Abdali: shapes of one material become one mesh, materials that stay bright indoors, the flat shop fronts and their signs.
import * as T from 'three';
import { stoneMaterial, lampLight } from '../city/facade.js';
import { lookOf } from '../shops/kinds.js';
import { nameOf } from '../shops/names.js';
import { stone, marble } from './stone.js';
import { PICK, SPRITES } from './dummies.js';

export const night = lampLight, clock = { value: 0 }, inside = { value: 0.2 }; // inside: how much the lamps of the hall give
const col = new T.Color();
export class Make {
  constructor() { this.l = {}; }
  part(m) { return (this.l[m] ??= { p: [], n: [], c: [], u: [] }); }
  tri(m, a, b, c, color, uv, n) {
    const o = this.part(m); if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l]; }
    col.set(color); [a, b, c].forEach((q, i) => { o.p.push(q[0], q[1], q[2]); const k = Array.isArray(n[0]) ? n[i] : n; o.n.push(k[0], k[1], k[2]); o.c.push(col.r, col.g, col.b); o.u.push(uv ? uv[i][0] : q[0] + q[2] * 0.7, uv ? uv[i][1] : q[1]); });
  }
  // corners in order, seen from the front against the clock
  quad(m, a, b, c, d, color = '#fff', uv, n) { this.tri(m, a, b, c, color, uv && [uv[0], uv[1], uv[2]], n && (Array.isArray(n[0]) ? [n[0], n[1], n[2]] : n)); this.tri(m, a, c, d, color, uv && [uv[0], uv[2], uv[3]], n && (Array.isArray(n[0]) ? [n[0], n[2], n[3]] : n)); }
  // an upright wall piece from p to q ([x, z]), looking to its right-hand side when you go from p to q with z down
  wall(m, p, q, y0, y1, color, uv = null) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); this.quad(m, [q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], color, uv ?? [[L, y0], [0, y0], [0, y1], [L, y1]]); }
  // a box: middle of its foot, size, turn
  box(m, w, h, d, x, y, z, color, yaw = 0, tilt = 0) {
    const s = Math.sin(yaw), c = Math.cos(yaw), st = Math.sin(tilt), ct = Math.cos(tilt), P = (i, j, k) => { const u = (i * w) / 2, v = j * h, t = (k * d) / 2, v2 = v * ct - t * st, t2 = v * st + t * ct; return [x + u * c + t2 * s, y + v2, z - u * s + t2 * c]; };
    const f = [[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1], w, h], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1], w, h], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1], d, h], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1], d, h], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], w, d], [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], w, d]];
    for (const [a, b, e, g, U, V] of f) this.quad(m, P(...a), P(...b), P(...e), P(...g), color, [[0, 0], [U, 0], [U, V], [0, V]]);
  }
  // a round bar between two points
  bar(m, a, b, r, color, n = 6, r2 = r) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), R = (i) => { const t = (i / n) * Math.PI * 2; return [u.x * Math.cos(t) + v.x * Math.sin(t), u.y * Math.cos(t) + v.y * Math.sin(t), u.z * Math.cos(t) + v.z * Math.sin(t)]; };
    for (let i = 0; i < n; i++) { const p = R(i), q = R(i + 1); this.quad(m, a.map((w, k) => w + p[k] * r), a.map((w, k) => w + q[k] * r), b.map((w, k) => w + q[k] * r2), b.map((w, k) => w + p[k] * r2), color, null, [p, q, q, p]); }
  }
  geo(m, g, color, x = 0, y = 0, z = 0, yaw = 0) { // any three.js shape
    const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); const o = this.part(m), P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; col.set(color);
    for (let i = 0; i < P.count; i++) { o.p.push(P.getX(i), P.getY(i), P.getZ(i)); o.n.push(N.getX(i), N.getY(i), N.getZ(i)); o.c.push(col.r, col.g, col.b); o.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); } q.dispose(); g.dispose();
  }
  out(mats, cast = /stone|white|metal|dark/) {
    const g = new T.Group();
    for (const k in this.l) { const o = this.l[k], e = new T.BufferGeometry(); for (const [n, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['color', o.c, 3], ['uv', o.u, 2]]) e.setAttribute(n, new T.BufferAttribute(new Float32Array(a), s)); const m = new T.Mesh(e, mats[k]); if (!mats[k]) throw new Error('no material ' + k); m.name = k; m.castShadow = cast.test(k); m.receiveShadow = true; m.matrixAutoUpdate = false; if (mats[k].transparent) m.renderOrder = 4; g.add(m); }
    this.l = {}; return g;
  }
}
const canvas = (w, h, f, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.SRGBColorSpace; Object.assign(t, o); return t; };
export { canvas };
let sd = 11; export const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export const aside = (f) => { const was = sd, o = f(); sd = was; return o; }; // takes its chance numbers without changing those that come after
// light that is always there in a mall, on top of sun and sky
export function lampy(m, k = 1, key = '') {
  const was = m.onBeforeCompile, old = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.lampIn = inside; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float lampIn;\nvoid main() {').replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.86)*lampIn*${k.toFixed(2)};\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => old + 'lampy' + k + key; return m;
}
export function materials(tex, low) {
  const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
  const flat = (t, m) => { t.repeat.set(m, m); return t; };
  // the shiny floor: stone.js. The numbers that the old floor took are still taken, so that everything after it looks the same
  for (let i = 0; i < 20512; i++) rnd();
  const floor = marble(canvas), ceil = canvas(512, 512, (g, W) => { g.fillStyle = '#b9ab97'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(120,115,105,.35)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, W); for (const [x, y] of [[128, 128], [384, 128], [128, 384], [384, 384]]) { const s = g.createRadialGradient(x, y, 3, x, y, 34); s.addColorStop(0, '#ffffff'); s.addColorStop(0.4, '#fff8e6'); s.addColorStop(0.5, '#cfcac0'); s.addColorStop(0.62, 'rgba(185,171,151,0)'); g.fillStyle = s; g.fillRect(x - 40, y - 40, 80, 80); } });
  const pave = canvas(1024, 1024, (g, W) => { // the grey stone of the Boulevard, in long slabs
    const h = W / 16; for (let j = 0; j < 16; j++) { let x = -rnd() * 160; while (x < W) { const w = 90 + rnd() * 120, v = 122 + rnd() * 34 + (j % 8 === 0 ? 34 : 0); g.fillStyle = `rgb(${v},${v * 0.99},${v * 0.96})`; g.fillRect(x, j * h, w, h); g.fillStyle = 'rgba(40,38,36,.5)'; g.fillRect(x, j * h, 1.6, h); x += w; } g.fillStyle = 'rgba(40,38,36,.5)'; g.fillRect(0, j * h, W, 1.6); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},.06)`; g.fillRect(rnd() * W, rnd() * W, 2, 2); }
  });
  // a glass wall, one storey high and one bay wide: panes, thin frames, blinds behind some of them
  const curtain = canvas(1024, 1024, (g, W) => {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = (i * W) / 6, y = (j * W) / 4, w = W / 6, h = W / 4, v = rnd(); const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, v > 0.7 ? '#7fa7ac' : '#567f88'); s.addColorStop(1, v > 0.7 ? '#a8c6c4' : '#6f9aa0'); g.fillStyle = s; g.fillRect(x, y, w, h); if (rnd() < 0.35) { g.fillStyle = 'rgba(226,232,226,.5)'; g.fillRect(x + 6, y + 8, w - 12, h * (0.2 + rnd() * 0.5)); } g.fillStyle = 'rgba(200,215,215,.55)'; g.fillRect(x, y + h * 0.8, w, h * 0.2); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(70,90,95,.5)'; g.fillRect(x, y + h * (0.82 + k * 0.03), w, 2); } g.fillStyle = '#d5dad8'; g.fillRect(x - 3, y, 6, h); g.fillRect(x, y - 3, w, 6); }
  });
  const steps = canvas(64, 256, (g, W, H) => { for (let i = 0; i < 8; i++) { const y = (i * H) / 8; g.fillStyle = '#5b5e61'; g.fillRect(0, y, W, H / 8); g.fillStyle = '#2b2d2f'; g.fillRect(0, y, W, 9); g.fillStyle = '#caa23a'; g.fillRect(0, y + 9, W, 2); g.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 16; k++) g.fillRect(k * 4, y + 11, 1.6, 21); } });
  const leaf = canvas(256, 256, (g, W) => { g.fillStyle = '#1c2a14'; g.fillRect(0, 0, W, W); for (let i = 0; i < 1500; i++) { const v = rnd(); g.fillStyle = `rgb(${30 + v * 50},${52 + v * 66},${20 + v * 26})`; g.beginPath(); g.ellipse(rnd() * W, rnd() * W, 7, 3.4, rnd() * 3, 0, 7); g.fill(); } });
  // brown metal shutters with a cut pattern, and stone cut into slats
  const louvre = canvas(128, 512, (g, W, H) => { g.fillStyle = '#4c4038'; g.fillRect(0, 0, W, H); for (let j = 0; j < 16; j++) for (let i = 0; i < 4; i++) { const x = i * 32 + 16, y = j * 32 + 16; g.fillStyle = '#1b1613'; g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 5.5 : 13, t = (k / 8) * Math.PI * 2; g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } g.fill(); g.fillStyle = '#65564b'; g.fillRect(x - 3, y - 3, 6, 6); } g.strokeStyle = '#2f2722'; g.lineWidth = 8; g.strokeRect(0, 0, W, H); g.fillRect(0, H / 2 - 4, W, 8); });
  const slat = canvas(64, 256, (g, W, H) => { for (let i = 0; i < 16; i++) { g.fillStyle = '#c4bcae'; g.fillRect(0, i * 16, W, 9); g.fillStyle = '#4a443b'; g.fillRect(0, i * 16 + 9, W, 7); } });
  // smooth sawn stone in even courses with thin joints
  const ashlar = canvas(1024, 1024, (g, W) => { const h = W / 8; for (let j = 0; j < 8; j++) { let x = -((j * 97) % 200); while (x < W) { const w = 150 + rnd() * 110, v = 226 + rnd() * 26; g.fillStyle = `rgb(${v},${v * 0.985},${v * 0.955})`; g.fillRect(x, j * h, w, h); const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, `rgba(150,110,70,${rnd() * 0.12})`); s.addColorStop(1, `rgba(150,110,70,${rnd() * 0.12})`); g.fillStyle = s; g.fillRect(x, j * h, w, h); g.fillStyle = 'rgba(70,54,38,.5)'; g.fillRect(x, j * h, 2, h); x += w; } g.fillStyle = 'rgba(70,54,38,.5)'; g.fillRect(0, j * h, W, 2); } for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '110,80,50' : '255,250,240'},.07)`; g.fillRect(rnd() * W, rnd() * W, 2 + rnd() * 4, 1.5); } });
  const M = {
    white: lampy(S({ roughness: 0.55 }), 1), floor: stone(lampy(S({ map: flat(floor, 1 / 9.6), roughness: 0.2, metalness: 0 }), 0.72, 'f'), 9.6), ceil: lampy(S({ map: flat(ceil, 1 / 6), roughness: 0.9 }), 1.5, 'c'),
    metal: lampy(S({ roughness: 0.3, metalness: 0.75 }), 0.5, 'm'), dark: lampy(S({ roughness: 0.3, metalness: 0.2 }), 0.5, 'd'), gold: lampy(S({ roughness: 0.22, metalness: 0.9 }), 0.8, 'g'),
    glass: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, depthWrite: false, side: T.DoubleSide }),
    clear: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.03, metalness: 0.1, depthWrite: false, side: T.DoubleSide }),
    // the tent roof lets the light through
    tent: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.8, roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.34, side: T.DoubleSide, depthWrite: false }),
    glow: new T.MeshBasicMaterial({ vertexColors: true }), steps: lampy(S({ map: steps, roughness: 0.5, metalness: 0.4 }), 0.6, 's'),
    stoneA: S({ map: flat(ashlar, 1 / 4.8), roughness: 0.82 }), stoneB: stoneMaterial(tex, 'wallB', 2.6), pave: S({ map: flat(pave, 1 / 6.4), roughness: 0.55 }),
    curtain: S({ map: curtain, roughness: 0.12, metalness: 0.45 }), cloth: S({ roughness: 0.9, side: T.DoubleSide }), leaf: S({ map: leaf, roughness: 0.85 }), louvre: S({ map: louvre, roughness: 0.6, metalness: 0.3 }), slat: S({ map: slat, roughness: 0.9 }), wood: lampy(S({ roughness: 0.55 }), 0.6, 'w'),
    sail: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide, emissive: '#fff4e0', emissiveIntensity: 0.1 }),
  };
  { const m = M.curtain; m.onBeforeCompile = (s) => { s.uniforms.nightN = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPane=uv*vec2(6.,4.);'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;varying vec2 vPane;\nvoid main() {').replace('#include <opaque_fragment>', 'if(nightN>0.){vec2 q=floor(vPane);float h=fract(sin(dot(q,vec2(12.98,78.2)))*43758.5);outgoingLight+=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.25)*vec3(1.75,1.15,.6)*nightN*step(.55,h)*(.5+h);}\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'curtain'; }
  { const m = M.pave; m.onBeforeCompile = (s) => { s.uniforms.nightN = night; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.42)*nightN*.5;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'abpave'; }
  { const m = M.stoneA, n = M.stoneB; for (const q of [m, n]) { // lamps shine up the walls at night
  const was = q.onBeforeCompile, key = q.customProgramCacheKey(); q.onBeforeCompile = (s, r) => { was.call(q, s, r); s.uniforms.nightN = night; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.68,.36)*nightN*.42;\n#include <opaque_fragment>'); }; q.customProgramCacheKey = () => key + 'ab'; } }
  // falling water
  M.water = new T.ShaderMaterial({ uniforms: { t: clock, lampIn: inside }, side: T.DoubleSide, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t,lampIn;varying vec2 v;float h(float p){return fract(sin(p*91.7)*4375.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i.x+i.y*57.),h(i.x+1.+i.y*57.),f.x),mix(h(i.x+i.y*57.+57.),h(i.x+58.+i.y*57.),f.x),f.y);}void main(){float a=n(vec2(v.x*48.,v.y*3.+t*3.2)),b=n(vec2(v.x*130.,v.y*9.+t*5.));float w=a*.6+b*.4;vec3 c=mix(vec3(.10,.21,.18),vec3(.62,.78,.74),smoothstep(.35,.85,w));gl_FragColor=vec4(c*(.45+lampIn),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  return M;
}

/* ---------- shop fronts seen from a distance: one flat picture each, with depth made in the shader ---------- */
const CODE = { clothes: 1, shoes: 2, gifts: 3, optics: 2, perfume: 2, phones: 2, books: 4, market: 4, pharmacy: 4, laundry: 3, hardware: 4, spices: 4, gold: 2 };
export class Fronts {
  constructor(max, scene, H = 2496) {
    this.max = max; this.n = 0; this.W = 2048; this.H = H; this.c = document.createElement('canvas'); this.c.width = this.W; this.c.height = H; this.g = this.c.getContext('2d'); this.k = 0; this.of = new Map();
    const g = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), a = (n) => new T.InstancedBufferAttribute(new Float32Array(max * n), n);
    g.setAttribute('sz', a(4)); g.setAttribute('sg', a(4)); g.setAttribute('c1', a(3)); g.setAttribute('c2', a(3)); this.tex = new T.CanvasTexture(this.c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { signs: { value: this.tex }, day: inside, nightN: night, dolls: SPRITES }, vertexShader: `attribute vec4 sz,sg;attribute vec3 c1,c2;varying vec2 v,pz;varying vec3 E,vA,vB;varying vec4 Z,G;
void main(){Z=sz;pz=projectionMatrix[0][2]!=0.?vec2(0.):vec2(projectionMatrix[2][2],projectionMatrix[3][2]);G=sg;vA=c1;vB=c2;v=vec2((uv.x-.5)*sz.x,uv.y*sz.y);mat4 m=modelMatrix*instanceMatrix;vec3 p=(m*vec4(position,1.)).xyz,X=normalize(m[0].xyz),Q=normalize(m[2].xyz),d=p-cameraPosition;E=vec3(dot(d,X),d.y,dot(d,Q));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D signs,dolls;uniform float day,nightN;varying vec2 v,pz;varying vec3 E,vA,vB;varying vec4 Z,G;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
vec3 stuff(vec2 q,float k,float s){ // goods on a wall
  if(k<.5){float w=step(.05,fract(q.x*.8))*step(.45,q.y)*step(q.y,1.9);return mix(vA,mix(vB,vec3(.95,.9,.8),h(floor(q*vec2(1.6,2.))+s)*.6),w*.6);}
  if(k<1.5){float r=step(1.55,q.y)*step(q.y,1.62)+step(.72,q.y)*step(q.y,.76);vec2 c=vec2(floor(q.x*9.),step(1.2,q.y));float hang=step(.12,fract(q.x*9.))*(step(1.0-.25*h(c),q.y)*step(q.y,1.56)*step(.8,q.y)+step(.2,q.y)*step(q.y,.72));vec3 g=mix(vec3(h(c+s),h(c+s+3.),h(c+s+7.)),vec3(h(c+s+9.)),.62)*.8+.08;return mix(mix(vA,g,hang),vec3(.2),r);}
  float n=k<2.5?2.6:k<3.5?2.:3.4;vec2 c=floor(q*vec2(n*1.7,2.6)),f=fract(q*vec2(n*1.7,2.6));float in_=step(.12,f.y)*step(f.y,.3+.55*h(c+s))*step(.12,f.x)*step(f.x,.88)*step(.15,q.y)*step(q.y,2.2);vec3 g=mix(vec3(h(c+s+1.),h(c+s+4.),h(c+s+8.)),vB,.35);return mix(vA*(f.y<.08?.6:1.),g,in_);}
${PICK}
void main(){vec3 c;float W=Z.x,k=Z.z,s=Z.w,deep=0.;
  if(v.y>2.62){vec2 q=vec2((v.x+W*.5)/W,(v.y-2.62)/(Z.y-2.62));vec2 u=vec2((v.x)/(min(W-.4,5.2))+.5,(v.y-2.7)/.52);c=vB;if(G.z>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 t=texture2D(signs,G.xy+u*G.zw);c=t.rgb*(1.+.5*day);}else c*=.75+day*.3;}
  else{ // look into the room
    vec3 d=normalize(E);d.z=min(d.z,-1e-3);float D=k<-.5?1.1:5.,low=k<-.5?.3:0.;float tx=((d.x>0.?W*.5:-W*.5)-v.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?3.05:low)-v.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=-D/d.z,t=min(tz,min(tx,ty));vec3 p=vec3(v,0.)+d*t;
    if(t==ty)c=d.y>0.?vec3(.93,.92,.88)+step(.86,fract(p.x*.7))*step(.7,fract(p.z*.6))*vec3(1.6,1.45,1.2):mix(vec3(.52,.46,.4),vA,.4)*(.8+.2*step(.5,fract(p.x))*step(.5,fract(p.z)));
    else c=stuff(t==tz?p.xy:vec2(p.z,p.y),max(k,0.),s)*(t==tz?1.:.8);
    if(k<-.5){deep=min(t/length(E),2.);vec3 wall=mix(mix(vec3(.80,.76,.70),vA,.25),vB,.10+.12*step(.5,h(vec2(floor(p.x/3.),s))));c=t==ty?(d.y>0.?vec3(.9,.88,.84):wall*.62):wall*(.60+.55*smoothstep(-.2,2.6,p.y)*(.7+.3*cos(p.x*4.19)));if(t==ty&&d.y<0.){float x=fract(p.x/1.5+.25)*1.5-.75;c*=1.-.45*exp(-(x*x+(p.z+.6)*(p.z+.6))*14.);}if(t==tx)c*=.86;}
    else c*=.62+.5*exp(p.z*.22);
    // dummies in the window: far away they are a picture, near the player they stand there for real (dummies.js)
    if(k>.5&&k<1.5||k<-.5&&G.x<.5){vec3 m=vec3(v,0.)+d*(-.6/d.z);float n=floor(m.x/1.5+.25),x=fract(m.x/1.5+.25)*1.5-.75,y=(m.y-low)/2.;if(abs((n+.25)*1.5)<W*.5-.36&&abs(x)<.45&&y>.01&&y<.99&&doll(n,s)>-.5){vec4 q=textureLod(dolls,vec2((doll(n,s)+x/.9+.5)/6.,y),max(0.,log2(length(E)*.11)));if(q.a>.02)c=mix(c,wear(q.rgb/max(q.a,.02),n,s),smoothstep(.2,.7,q.a));}}
    c*=.86+.5*day;
    float fr=min(min(W*.5-abs(v.x),2.62-v.y),v.y-.0);float bar=min(abs(fract(v.x/1.45+.5)-.5)*1.45,9.);if(fr<.09||v.y<(k<-.5?.3:.32)&&(k<-.5||abs(v.x)>.9)||bar<.028){c=k<-.5?mix(vB,vec3(.5,.47,.43),.45)*(.62+.25*day):vB*(.7+.25*day);deep=0.;}
    float R=pow(1.-abs(d.z),4.);c=mix(c,vec3(.7,.76,.78)*(.5+.5*(1.-nightN)),R*.3);}
  gl_FragColor=vec4(c,1.);gl_FragDepth=pz.x==0.||deep==0.?gl_FragCoord.z:(1.-pz.x+pz.y*gl_FragCoord.w/(1.+deep))*.5;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.win = []; this.m = new T.InstancedMesh(g, this.mat, max); this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m); this.M = new T.Matrix4(); this.none = new T.Matrix4().makeScale(0, 0, 0);
  }
  sign(ar, en, back, ink) { // one place on the sheet, 512 x 52
    const k = this.k++, x = (k % 4) * 512, y = Math.floor(k / 4) * 52, g = this.g; if (y + 52 > this.H) return [0, 0, 0, 0]; g.fillStyle = back; g.fillRect(x, y, 512, 52); g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '800 32px Tajawal, sans-serif'; g.fillText(ar, x + 370, y + 27, 250); g.direction = 'ltr'; g.font = '700 23px Tajawal, sans-serif'; g.fillText(en, x + 128, y + 28, 236); return [(x + 2) / 2048, 1 - (y + 50) / this.H, 508 / 2048, 48 / this.H];
  }
  // a front at x, y, z (in metres of `parent`), turned by yaw
  add({ x, y, z, yaw, w, h = 3.4, kind, seed, id, words, look }) {
    const i = this.n++; if (i >= this.max) return; const A = this.m.geometry.attributes, l = look ?? lookOf({ kind: kind === 'window' ? 'clothes' : kind, seed }), nm = kind === 'window' ? null : words ?? nameOf(kind, seed), sg = nm ? this.sign(nm[0], nm[1], l[1], l[2]) : [0, 0, 0, 0];
    A.sz.setXYZW(i, w, h, kind === 'window' ? -1 : CODE[kind] ?? 0, seed % 97); A.sg.setXYZW(i, ...sg); col.set(l[3]); A.c1.setXYZ(i, col.r, col.g, col.b); col.set(l[0]); A.c2.setXYZ(i, col.r, col.g, col.b);
    const m = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z).multiply(new T.Matrix4().makeScale(w, h, 1)); this.m.setMatrixAt(i, m); this.of.set(id ?? 'w' + i, { i, m, on: true }); this.m.count = this.n; if (kind === 'window') this.win.push({ i, x, y, z, yaw, w, s: seed % 97 }); return i;
  }
  done() { this.tex.needsUpdate = true; for (const a of Object.values(this.m.geometry.attributes)) a.needsUpdate = true; this.m.instanceMatrix.needsUpdate = true; }
  // the real shop stands there now, or no longer
  show(id, on) { const o = this.of.get(id); if (!o || o.on === on) return; o.on = on; this.m.setMatrixAt(o.i, on ? o.m : this.none); this.m.instanceMatrix.needsUpdate = true; }
}
// boards with writing: one picture for all of them. big: the words of a board that only has a name
export const boards = (l, big = {}) => {
  const c = document.createElement('canvas'), H = 96; c.width = 1024; c.height = H * Math.ceil(l.length / 2); const g = c.getContext('2d'), P = [], U = [], I = []; g.textBaseline = 'middle'; g.textAlign = 'center';
  l.forEach((b, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * H, [ar, en] = b.words ?? big[b.big]; g.fillStyle = b.back ?? '#0d0d10'; g.fillRect(x, y, 512, H); g.fillStyle = b.ink ?? '#fff'; g.font = '800 52px Tajawal, sans-serif'; g.fillText(ar, x + 372, y + 50, 250 * (b.fit ?? 1)); g.font = '700 36px Tajawal, sans-serif'; g.fillText(en, x + 130, y + 52, 240 * (b.fit ?? 1));
    const s = Math.sin(b.yaw), k = Math.cos(b.yaw), n = P.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(b.a + (k * u * b.w) / 2, b.y + v * b.h, b.b - (s * u * b.w) / 2); U.push((x + (u + 1) * 256) / 1024, 1 - (y + (1 - v) * H) / c.height); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
  const t = new T.CanvasTexture(c), e = new T.BufferGeometry(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; e.setAttribute('position', new T.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); e.setIndex(I); return new T.Mesh(e, new T.MeshBasicMaterial({ map: t })); };
