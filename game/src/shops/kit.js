// Tools to build a room out of simple shapes: everything of one material becomes one mesh, so a whole shop is about ten draw calls.
import * as T from 'three';
import { BOUNCE } from '../city/facade.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pattern, isPattern } from './patterns.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LAMPS = 6;
export const lights = () => ({ rl: { value: Array.from({ length: LAMPS }, () => new T.Vector4()) }, rc: { value: new T.Color('#ffd6a0') }, ra: { value: new T.Color('#fff0dd') }, rd: { value: new T.Color(0, 0, 0) }, rm: { value: new T.Matrix4() }, rb: { value: new T.Vector3(0, 0, 0) } });
// Light of a room: up to six lamps, soft light from the walls, and daylight that fades from the window to the back.
// It works only inside the box of the room, so the same person can walk out into the sun.
export function lit(m, U, env = 0.35) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { rEnv: { value: env } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <project_vertex>', `#include <project_vertex>
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vRP=(modelMatrix*q).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRP;uniform vec4 rl[${LAMPS}];uniform vec3 rc,ra,rd,rb;uniform mat4 rm;uniform float rEnv;`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{vec3 q=(rm*vec4(vRP,1.)).xyz;float on=step(abs(q.x),rb.x)*smoothstep(.15,-.6,q.z)*step(-rb.y,q.z)*step(q.y,rb.z)*step(-1.,q.y);
if(on>0.){vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz),v=normalize(cameraPosition-vRP),L=vec3(0.),S=vec3(0.);float gl=1.-roughnessFactor;
reflectedLight.indirectDiffuse*=1.-on*.9;reflectedLight.indirectSpecular*=mix(1.,rEnv,on);
for(int i=0;i<${LAMPS};i++){vec3 d=rl[i].xyz-vRP;float r=dot(d,d);vec3 l=d*inversesqrt(r+.001);float p=rl[i].w/(.55+r);L+=p*(max(dot(wn,l),0.)*.85+.15);S+=p*pow(max(dot(wn,normalize(l+v)),0.),mix(10.,160.,gl*gl))*gl*gl;}
vec3 I=L*rc+ra*(.62+.2*wn.y+.12*wn.x)+rd*exp(q.z*.34)*(.45+.55*max(dot(wn,normalize(vec3(rm[0].z,.35,rm[2].z))),0.));
reflectedLight.indirectDiffuse+=on*I*diffuseColor.rgb*(1.-metalnessFactor*.6);reflectedLight.indirectSpecular+=on*S*rc*mix(vec3(.35),diffuseColor.rgb*2.,metalnessFactor);}}`);
  };
  m.customProgramCacheKey = () => 'room';
  return m;
}

/* ---------- pictures made in code ---------- */
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const texture = (c, srgb = true) => { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const memo = {}, once = (k, f) => (memo[k] ??= f());
// planks, one metre wide; light grey, so that any colour can go on top
const wood = () => once('wood', () => texture(canvas(512, 512, (g, W) => {
  for (let i = 0; i < 6; i++) {
    const y = (i * W) / 6, h = W / 6, b = 200 + rnd() * 40; g.fillStyle = `rgb(${b},${b * 0.985},${b * 0.96})`; g.fillRect(0, y, W, h);
    for (let k = 0; k < 46; k++) { g.strokeStyle = `rgba(${rnd() < 0.7 ? '60,40,25' : '255,250,240'},${0.03 + rnd() * 0.1})`; g.lineWidth = 0.5 + rnd() * 1.6; const v = y + rnd() * h, a = rnd() * 5, p = rnd() * 6; g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, Math.max(y + 1, Math.min(y + h - 2, v + a * Math.sin((x / W) * Math.PI * 2 + p)))); g.stroke(); }
    g.fillStyle = 'rgba(20,12,6,.5)'; g.fillRect(0, y, W, 2);
  }
})));
const plaster = () => once('plaster', () => texture(canvas(512, 512, (g, W) => { g.fillStyle = '#efefef'; g.fillRect(0, 0, W, W); for (let k = 0; k < 900; k++) { const r = 8 + rnd() * 46, x = rnd() * W, y = rnd() * W, v = rnd() < 0.5 ? 255 : 170; for (const [a, b] of [[0, 0], [W, 0], [-W, 0], [0, W], [0, -W]]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, `rgba(${v},${v},${v},.05)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, r * 2, r * 2); } } })));
// the patterned cement tiles of old houses in Amman: four tiles make one flower, 25 cm each
const tiles = (p) => once('tiles' + p, () => { const [bg, a, b, c] = p.split(' '); return texture(canvas(512, 512, (g, W) => {
  g.fillStyle = bg; g.fillRect(0, 0, W, W); const M = W / 2, star = (x, y, r, q, n = 8) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const s = i % 2 ? r * q : r, t = (i * Math.PI) / n; g.lineTo(x + Math.sin(t) * s, y + Math.cos(t) * s); } g.fill(); };
  if (a !== '0') {
    g.fillStyle = b; g.beginPath(); g.moveTo(M, 0); g.lineTo(W, M); g.lineTo(M, W); g.lineTo(0, M); g.fill(); g.fillStyle = bg; g.beginPath(); g.moveTo(M, 26); g.lineTo(W - 26, M); g.lineTo(M, W - 26); g.lineTo(26, M); g.fill();
    g.fillStyle = a; star(M, M, 172, 0.62); g.fillStyle = bg; star(M, M, 118, 0.55); g.fillStyle = c; star(M, M, 84, 0.45);
    for (const [x, y] of [[0, 0], [W, 0], [0, W], [W, W]]) { g.fillStyle = c; star(x, y, 128, 0.6); g.fillStyle = bg; star(x, y, 78, 0.5); g.fillStyle = a; star(x, y, 48, 0.5, 4); }
  }
  for (let k = 0; k < 5000; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(rnd() * W, rnd() * W, 2, 2); }
  g.fillStyle = 'rgba(40,32,26,.45)'; for (const q of [0, M]) { g.fillRect(q, 0, 2.5, W); g.fillRect(0, q, W, 2.5); }
})); });
// small glazed wall tiles, 10 cm
const glaze = () => once('glaze', () => texture(canvas(512, 512, (g, W) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 10; j++) { const w = W / 5, h = W / 10, v = 222 + rnd() * 30, x = ((i + (j % 2) * 0.5) % 5) * w; g.fillStyle = `rgb(${v},${v},${v})`; for (const o of [0, -W]) { g.fillRect(x + o + 1.5, j * h + 1.5, w - 3, h - 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + o + 5, j * h + 5, w - 10, 3); g.fillStyle = `rgb(${v},${v},${v})`; } } }).valueOf()));

const HEX = new T.Color(), M0 = new T.Matrix4(), Q0 = new T.Quaternion(), E0 = new T.Euler(), ONE = new T.Vector3(1, 1, 1);
export class Kit {
  constructor({ U, stone, tile, size = 1024 }) {
    this.U = U; this.parts = {}; this.mats = {}; this.M = new T.Matrix4(); this.stone = stone; this.tile = tile; this.solid = []; this.tall = []; this.lamps = [];
    this.c = document.createElement('canvas'); this.c.width = this.c.height = size; this.g = this.c.getContext('2d'); this.px = this.py = this.ph = 0; this.k = size / 1024;
  }
  // everything inside f stands at x, y, z, turned by yaw
  at(x, y, z, yaw, f) { const old = this.M.clone(); this.M.multiply(M0.compose(new T.Vector3(x, y, z), Q0.setFromEuler(E0.set(0, yaw, 0)), ONE)); f(); this.M.copy(old); return this; }
  // a shape in a material and a colour. rot: [x, y, z] turns
  add(mat, ge, color = '#ffffff', x = 0, y = 0, z = 0, rot = [0, 0, 0]) {
    if (!ge.index) ge.setIndex([...Array(ge.attributes.position.count).keys()]);
    for (const k in ge.attributes) if (!/^(position|normal|uv)$/.test(k)) ge.deleteAttribute(k);
    ge.applyMatrix4(M0.compose(new T.Vector3(x, y, z), Q0.setFromEuler(E0.set(...rot)), ONE)).applyMatrix4(this.M);
    HEX.set(color); const n = ge.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) HEX.toArray(c, i * 3);
    ge.setAttribute('color', new T.BufferAttribute(c, 3)); (this.parts[mat] ??= []).push(ge); return this;
  }
  // a box standing on y. bevel: rounded edges. Pictures on it are in real size, one metre for one picture
  box(mat, w, h, d, x, y, z, color, { bevel = 0, rot, up = false } = {}) {
    const seg = (l) => (this.squeeze && l > 1 ? Math.ceil(l / 0.5) : 1); // long walls bend with the house, together with what hangs on them
    const ge = bevel ? new RoundedBoxGeometry(w, h, d, 2, Math.min(bevel, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d, seg(w), 1, seg(d)), P = ge.attributes.position, N = ge.attributes.normal, V = ge.attributes.uv, o = rnd();
    if (mat !== 'print') for (let i = 0; i < P.count; i++) {
      const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)); let u, v;
      if (ny > nx && ny > nz) { u = P.getX(i); v = P.getZ(i); } else if (nx > nz) { u = P.getZ(i); v = P.getY(i); } else { u = P.getX(i); v = P.getY(i); }
      if (up || (mat === 'wood' && h > Math.max(w, d) * 1.2)) [u, v] = [v, u]; else if (mat === 'wood' && d > w && ny > nx && ny > nz) [u, v] = [v, u];
      V.setXY(i, u + o, v + o * 1.7);
    }
    return this.add(mat, ge, color, x, y + h / 2, z, rot);
  }
  cyl(mat, r0, r1, h, x, y, z, color, { n = 16, rot, open = false } = {}) { return this.add(mat, new T.CylinderGeometry(r1, r0, h, n, 1, open), color, x, y + h / 2, z, rot); }
  ball(mat, r, x, y, z, color, sy = 1, n = 12) { if (this.low) n = Math.max(5, Math.ceil(n * 0.7)); return this.add(mat, new T.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(1, sy, 1), color, x, y, z); }
  // a turned shape: [[radius, height], ...]
  turn(mat, pts, x, y, z, color, n = 18) { return this.add(mat, new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), n), color, x, y, z); }
  tube(mat, pts, r, color, n = 24, m = 7) { if (this.low) { n = Math.ceil(n / 2); m = Math.min(m, 5); } return this.add(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n, r, m), color); }
  // draw a picture once; returns its place in the shared sheet
  print(w, h, f) {
    const k = this.k, W = Math.ceil(w * k) + 4, H = Math.ceil(h * k) + 4, S = this.c.width;
    if (this.px + W > S) { this.px = 0; this.py += this.ph; this.ph = 0; }
    if (this.py + H > S) { console.warn('the picture sheet of this shop is full', this.name ?? ''); return [0, 0, 0.01, 0.01]; }
    const g = this.g, x = this.px, y = this.py; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x + 2, y + 2); g.scale(k, k); f(g, w, h); g.restore();
    this.px += W; this.ph = Math.max(this.ph, H); return [(x + 3) / S, 1 - (y + H - 3) / S, (x + W - 3) / S, 1 - (y + 3) / S];
  }
  // a printed picture, w x h metres, standing on y and looking to +z
  card(p, w, h, x, y, z, yaw = 0, tilt = 0, color = '#ffffff', mat = 'print') { const g = new T.PlaneGeometry(w, h), V = g.attributes.uv; for (let i = 0; i < 4; i++) V.setXY(i, p[0] + (p[2] - p[0]) * V.getX(i), p[1] + (p[3] - p[1]) * V.getY(i)); return this.add(mat, g, color, x, y + h / 2, z, [tilt, yaw, 0]); }
  // what people walk round, in the room's own metres. h: also keeps the camera out up to that height
  block(x, z, w, d, h = 0) { const v = new T.Vector3(x, 0, z).applyMatrix4(this.M), e = this.M.elements, c = Math.abs(e[0]), s = Math.abs(e[8]), o = { x: v.x, z: v.z, w: (w / 2) * c + (d / 2) * s, d: (d / 2) * c + (w / 2) * s, h }; this.solid.push(o); if (h > 1.2) this.tall.push(o); return o; }
  post(x, z, r) { const v = new T.Vector3(x, 0, z).applyMatrix4(this.M); this.solid.push({ x: v.x, z: v.z, r }); return this; }
  lamp(x, y, z, power = 2.4) { const v = new T.Vector3(x, y, z).applyMatrix4(this.M); this.lamps.push([v.x, v.y, v.z, power]); return this; }
  material(k) {
    const U = this.U, S = (o, env) => lit(new T.MeshStandardMaterial({ vertexColors: true, ...o }), U, env);
    switch (k) {
      case 'paint': return S({ roughness: 0.62 });
      case 'cloth': return S({ roughness: 0.95 }, 0.1);
      case 'gloss': return S({ roughness: 0.22 }, 0.5);
      case 'metal': return S({ roughness: 0.28, metalness: 0.9 }, 0.9);
      case 'wood': return S({ map: wood(), roughness: 0.55 });
      case 'plaster': return S({ map: plaster(), roughness: 0.92 }, 0.1);
      case 'floor': return S({ map: (() => { if (isPattern(this.tile)) return pattern(this.tile); const t = tiles(this.tile); t.repeat.set(2, 2); return t; })(), roughness: 0.32 }, 0.3);
      case 'glaze': return S({ map: glaze(), roughness: 0.2 }, 0.3);
      case 'frontStone': {
        const material = S({ map: this.stone, roughness: 0.9 }, 0.2);
        const compileRoomLighting = material.onBeforeCompile;
        material.onBeforeCompile = (shader) => {
          compileRoomLighting(shader);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
float stoneTone = dot(diffuseColor.rgb, vec3(0.33333));
diffuseColor.rgb = mix(vec3(stoneTone), diffuseColor.rgb, 0.45);`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${BOUNCE}`);
        };
        material.customProgramCacheKey = () => 'roomFrontStone';
        return material;
      }
      case 'stone': return S({ map: this.stone, roughness: 0.9 }, 0.2);
      case 'print': { const t = (this.sheet ??= texture(this.c)); return S({ map: t, roughness: 0.6 }, 0.2); }
      case 'glowprint': return new T.MeshBasicMaterial({ map: this.sheet ?? (this.sheet = texture(this.c)), vertexColors: true });
      case 'glow': return new T.MeshBasicMaterial({ vertexColors: true });
      case 'glass': return new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0, depthWrite: false });
      case 'case': return lit(new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }), U, 0.6);
    }
    if (k.startsWith('p:')) return S({ map: pattern(k.slice(2)), roughness: /zellige|terrazzo/.test(k) ? 0.3 : 0.85 }, /zellige|terrazzo/.test(k) ? 0.3 : 0.1); // a drawn surface, see patterns.js
    throw new Error('no material ' + k);
  }
  // what was built so far is the outside of the shop
  cut() { this.outside = this.done(); }
  free() { for (const m of Object.values(this.mats)) m.dispose(); this.sheet?.dispose(); }
  done() { const g = new T.Group(); for (const _ of this.steps(g)); return g; }
  // the same, one material at a time
  *steps(g) {
    const parts = this.parts; this.parts = {};
    for (const k in parts) {
      const ge = mergeGeometries(parts[k]); for (const p of parts[k]) p.dispose(); this.squeeze?.(ge.attributes.position);
      const m = new T.Mesh(ge, (this.mats[k] ??= this.material(k))); m.name = k; const thin = /gla(ss)$|case|glow/.test(k); m.castShadow = !thin; m.receiveShadow = !thin; if (thin && k !== 'glow' && k !== 'glowprint') m.renderOrder = 3; g.add(m); yield;
    }
  }
}
