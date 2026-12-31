// The dummies in the shop windows. Far away they are a picture inside the flat front (make.js), near the player the same ones stand there in 3D,
// in the same place, pose and colour. Shapes: public/abdali/dummies.glb, made by tools/abdali/dummies.py from the clothes of grown-up people of the game.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const one = new T.DataTexture(new Uint8Array(4), 1, 1); one.needsUpdate = true;
export const SPRITES = { value: one };
const mod = (a, b) => ((a % b) + b) % b;
export const doll = (n, s) => (mod(n * 3 + s * 2, 9) < 1 ? -1 : mod(n * 5 + s, 6)); // which of the six stands in place n of window s, -1: nobody. The same sum as in the shader
const f = (l) => `vec3[${l.length}](${l.map((h) => { const c = new T.Color(h); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4)).join()})`; }).join()})`;
const TOPS = ['#6d2f38', '#2f3d55', '#c9b99c', '#55624c', '#8a6a4a', '#3b3b40', '#8fa0ad', '#a8583c'], LEGS = ['#2b3547', '#3a3632', '#8d7b62', '#4d5964', '#23252a'];
// the colours: q.r light and dark of the cloth, q.g top or trousers, q.b plastic (1) or steel (about 0.5)
export const PICK = `float doll(float n,float s){s=floor(s+.5);n=floor(n+.5);return mod(n*3.+s*2.,9.)<1.?-1.:mod(n*5.+s,6.);}
vec3 wear(vec3 q,float n,float s){s=floor(s+.5);n=floor(n+.5);int a=int(mod(n*3.+s,8.)),b=int(mod(n*2.+s,5.));vec3 T=${f(TOPS)}[a],L=${f(LEGS)}[b];float v=q.r*4.;vec3 c=mix(L,T,smoothstep(.3,.7,q.g))*v;c=mix(c,vec3(.84,.82,.77),smoothstep(1.9,3.2,v)*step(.5,q.g));c=mix(c,vec3(.40,.41,.42)*v,smoothstep(.2,.45,q.b));return mix(c,vec3(.80,.755,.69)*v,smoothstep(.6,.9,q.b));}`;
// the light in a window: lamps above and in front, a little from below off the pale floor
const LIGHT = 'float lit(vec3 n,float y){float k=max(dot(n,vec3(.35,.72,.60)),0.),b=max(dot(n,vec3(-.6,.35,.72)),0.);return (.44+.13*n.y+.62*k+.22*b)*(.86+.09*y);}';
const PARTS = `vec4 t=texture2D(map,vU);vec3 q=vC>.75?vec3(.25,1.,1.):vC>.25?vec3(.25,1.,.5):t.rgb;if(vC<.25&&t.b>.5)q=vec3(.25,1.,1.);else if(vC<.25)q.b=0.;if(vC<.25&&vY<.085&&t.b<.5)q=vec3(q.r*.45,0.,0.);`;

export function makeDummies({ base, renderer, low }) {
  const MAX = low ? 9 : 34, FAR = low ? 10 : 19, O = new T.Object3D(), sets = []; let geos = null, map = null, load = false, drawn = false;
  const mat = new T.ShaderMaterial({ uniforms: { map: { value: null }, day: { value: 0.2 } }, vertexShader: 'attribute float cl;attribute vec2 who;varying vec2 vU,vW;varying float vC,vY;varying vec3 vN,vE;void main(){vU=uv;vC=cl;vW=who;vY=position.y;mat4 m=modelMatrix*instanceMatrix;vN=normal;vec4 p=m*vec4(position,1.);vE=(cameraPosition-p.xyz)*mat3(m);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D map;uniform float day;varying vec2 vU,vW;varying float vC,vY;varying vec3 vN,vE;${LIGHT}\n${PICK}\nvoid main(){${PARTS}vec3 n=normalize(vN),e=normalize(vE);float hard=step(.4,q.b);vec3 c=wear(vec3(q.r,q.g,q.b),vW.x,vW.y)*lit(n,vY);vec3 h=normalize(e+vec3(.35,.72,.60));c+=vec3(1.,.95,.86)*(pow(max(dot(n,h),0.),mix(14.,60.,hard))*mix(.035,.22,hard)+pow(1.-max(dot(n,e),0.),4.)*.07);gl_FragColor=vec4(c*(.86+.5*day),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const api = { get ready() { return !!geos; }, count: 0, sets, stand: [],
    // fr: the fronts whose windows this set fills, parent: where they are measured from
    add(fr, parent) { sets.push({ fr, parent, key: '', meshes: null }); },
    load() { if (load) return; load = true; new GLTFLoader().loadAsync(base + 'abdali/dummies.glb').then((g) => { const l = []; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) l.push(q); }); l.sort((a, b) => a.name.localeCompare(b.name)); map = l[0].material.map; map.colorSpace = T.NoColorSpace; map.needsUpdate = true; mat.uniforms.map.value = map;
      geos = l.map((q) => { const e = q.geometry, c = e.attributes.color, a = new Float32Array(c.count); for (let i = 0; i < a.length; i++) a[i] = c.getZ(i) > 0.75 ? 1 : c.getZ(i) > 0.1 ? 0.5 : 0; e.deleteAttribute('color'); e.applyMatrix4(q.matrixWorld); e.setAttribute('cl', new T.BufferAttribute(a, 1)); return e; }); picture(); }).catch((e) => console.warn('dummies', e)); },
    // at: the camera in the world
    update(at, day) { if (!geos) return; mat.uniforms.day.value = day; api.count = 0; api.stand.length = 0; for (const s of sets) { if (s.parent.visible === false || !s.fr.m.visible) { continue; } const p = s.parent.worldToLocal(O.position.copy(at)), px = p.x, py = p.y, pz = p.z, l = [];
      for (const w of s.fr.win) { if (Math.abs(w.y + 1.4 - py) > 5.5) continue; const c = Math.cos(w.yaw), n = Math.sin(w.yaw), dx = px - w.x, dz = pz - w.z, u = dx * c - dz * n, v = dx * n + dz * c; if (v < -0.3) continue; const d = Math.hypot(Math.max(0, Math.abs(u) - w.w / 2), v); if (d < FAR) l.push([d, w]); }
      l.sort((a, b) => a[0] - b[0]); const by = [[], [], [], [], [], []], on = new Set(); let n = 0; for (const [, w] of l) { const m = []; for (let i = -9; i < 9; i++) { const x = (i + 0.25) * 1.5, k = doll(i, w.s); if (Math.abs(x) < w.w / 2 - 0.36 && k >= 0) m.push([k, x, i, w]); } if (n + m.length > MAX) break; n += m.length; on.add(w.i); for (const q of m) by[q[0]].push(q); }
      for (const w of l) if (on.has(w[1].i)) for (const q of by.flat()) if (q[3] === w[1]) api.stand.push(q); api.count += n;
      const key = [...on].sort().join(); if (key === s.key) continue; s.key = key; s.meshes ??= geos.map((g) => { const e = new T.InstancedBufferGeometry(); e.index = g.index; for (const k in g.attributes) e.setAttribute(k, g.attributes[k]); e.setAttribute('who', new T.InstancedBufferAttribute(new Float32Array(MAX * 2), 2)); const m = new T.InstancedMesh(e, mat, MAX); m.name = 'dummies'; m.frustumCulled = false; m.count = 0; m.layers.enable(5); s.parent.add(m); m.updateMatrixWorld(true); return m; });
      by.forEach((q, k) => { const m = s.meshes[k], a = m.geometry.attributes.who; q.forEach(([, x, i, w], j) => { const c = Math.cos(w.yaw), n = Math.sin(w.yaw); O.position.set(w.x + x * c - 0.6 * n, w.y + 0.3, w.z - x * n - 0.6 * c); O.rotation.set(0, w.yaw, 0); O.scale.setScalar(1); O.updateMatrix(); m.setMatrixAt(j, O.matrix); a.setXY(j, i, w.s); }); m.count = q.length; m.visible = q.length > 0; m.instanceMatrix.needsUpdate = true; a.needsUpdate = true; });
      const g = s.fr.m.geometry.attributes.sg; for (const w of s.fr.win) g.setX(w.i, on.has(w.i) ? 1 : 0); g.needsUpdate = true; } },
  };
  // the picture for far away: the six from the front, in one row
  function picture() { if (drawn) return; drawn = true; const h = low ? 256 : 512, rt = new T.WebGLRenderTarget(Math.round(h * 0.45) * 6, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 }), sc = new T.Scene(), c = new T.OrthographicCamera(0, 5.4, 2, 0, 0.1, 10), m = new T.ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: 'attribute float cl;varying vec2 vU;varying float vC,vY;varying vec3 vN;void main(){vU=uv;vC=cl;vY=position.y;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D map;varying vec2 vU;varying float vC,vY;varying vec3 vN;${LIGHT}\nvoid main(){${PARTS}gl_FragColor=vec4(q.r*lit(normalize(vN),vY),q.g,q.b,1.);}` });
    c.position.z = 5; geos.forEach((g, i) => { const q = new T.Mesh(g, m); q.position.x = 0.45 + i * 0.9; sc.add(q); }); const t = renderer.getRenderTarget(), k = renderer.getClearColor(new T.Color()), a = renderer.getClearAlpha(), ac = renderer.autoClear, sh = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.render(sc, c); renderer.setRenderTarget(t); renderer.setClearColor(k, a); renderer.autoClear = ac; renderer.shadowMap.needsUpdate = sh; m.dispose(); SPRITES.value = rt.texture; }
  return api;
}
