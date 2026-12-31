// The polished stone floor of the mall: big slabs, each cut from another place of the same stone, thin joints, a few long brown bands in steps.
// It shines. On a computer the hall is drawn once more upside down, small and soft, and lies in the stone (only things on layer 5 are in it).
// On a phone the stone shows the lamps of the ceiling, worked out without drawing anything.
import * as T from 'three';
import { TURN } from './plan.js';

export const LAYER = 5; // what the floor can mirror
export const shine = { map: { value: null }, m: { value: new T.Matrix4() }, y: { value: -1e6 }, on: { value: 0 }, zero: { value: -1e6 } };
export const shiny = (o) => o.traverse((q) => q.layers.enable(LAYER));

// one light picture of stone: soft clouds and a few thin veins. The slabs cut their piece out of it
export function marble(canvas) {
  let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return canvas(1024, 1024, (g, W) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, W, W);
    const blob = (n, r0, r1, a) => { for (let i = 0; i < n; i++) { const x = r() * W, y = r() * W, R = r0 + r() * (r1 - r0), c = r() < 0.5 ? '255,255,255' : '120,116,110', q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } };
    blob(90, 60, 200, 0.16); blob(700, 8, 40, 0.1); blob(5000, 1.5, 5, 0.12);
    g.lineCap = 'round'; for (let i = 0; i < 46; i++) { let x = r() * W, y = r() * W, t = r() * 6.28; const pale = r() < 0.5; for (let k = 0; k < 60; k++) { const w = 0.5 + r() * 1.5; g.strokeStyle = pale ? `rgba(255,255,255,${0.1 + r() * 0.16})` : `rgba(96,84,70,${0.05 + r() * 0.13})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); t += (r() - 0.5) * 0.7; x += Math.cos(t) * 11; y += Math.sin(t) * 11; g.lineTo(x, y); g.stroke(); } }
  });
}
const S = 0.9, CT = Math.cos(-TURN).toFixed(6), ST = Math.sin(-TURN).toFixed(6);
export function stone(m, k) { // k: metres in one step of the uv
  const was = m.onBeforeCompile, old = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, { shMap: shine.map, shM: shine.m, shY: shine.y, shOn: shine.on, shZero: shine.zero });
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform mat4 shM;varying vec4 vShade;varying vec3 vAt;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;vShade=shM*vec4(vAt,1.);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D shMap;uniform float shY,shOn,shZero;varying vec4 vShade;varying vec3 vAt;
float hs(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float joint=0.,slab=0.;
void main() {`).replace('#include <map_fragment>', `{
  vec2 q=vMapUv*${k.toFixed(3)}/${S.toFixed(2)},c=floor(q),f=q-c,w=fwidth(q);
  slab=hs(c+.5);float turned=step(.5,hs(c+9.5));vec2 cut=vec2(hs(c+3.5),hs(c+6.5))*.74,u=mix(f,f.yx,turned)*.24+cut;
  vec3 st=textureGrad(map,u,dFdx(q)*.24,dFdy(q)*.24).rgb;
  // the bands: seven rows make one step of the stair, the next one starts further on
  float r=floor(c.y/9.),n=mod(c.y,9.),x=mod(c.x+r*6.,17.),brown=step(abs(n),.1)*step(x,6.5)+step(abs(n-1.),.1)*step(5.5,x)*step(x,11.5),grey=step(abs(n-2.),.1)*step(4.5,x)*step(x,13.5)+step(abs(n-1.),.1)*step(1.5,x)*step(x,5.4);
  vec3 tone=mix(mix(vec3(.60,.545,.465),vec3(.41,.38,.345),min(grey,1.)),vec3(.17,.118,.088),min(brown,1.));
  tone*=.93+.14*slab;diffuseColor.rgb*=tone*(.42+.80*st)*(brown>.5?mix(vec3(1.),st*1.5,.6):vec3(1.));
  vec2 e=min(f,1.-f),l=vec2(.0032),a=1.-smoothstep(l-w*.5,l+w*.5+1e-5,e);a*=min(vec2(1.),l*2.4/max(w,1e-5));joint=max(a.x,a.y);
  diffuseColor.rgb*=1.-.5*joint;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+.03*slab+.4*joint;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)\nradiance*=.22;\n#endif')
      .replace('#include <opaque_fragment>', `if(shZero<vAt.y+.6){vec3 V=normalize(cameraPosition-vAt);float up=clamp(V.y,.02,1.),F=.055+.5*pow(1.-up,3.2);F*=1.-.8*joint;vec3 R;
  if(shOn>.5&&abs(vAt.y-shY)<.06){vec2 uv=vShade.xy/vShade.w+(vec2(slab,hs(floor(vMapUv*${(k / S).toFixed(3)})+2.5))-.5)*.006;float far=length(cameraPosition-vAt);vec2 d=vec2(.0035,.006)*(1.+4./(1.+far));R=vec3(0.);R+=texture2D(shMap,uv,1.6).rgb*.34;R+=texture2D(shMap,uv+d,2.2).rgb*.165;R+=texture2D(shMap,uv-d,2.2).rgb*.165;R+=texture2D(shMap,uv+vec2(d.x,-d.y),2.6).rgb*.165;R+=texture2D(shMap,uv+vec2(-d.x,d.y),2.6).rgb*.165;}
  else{vec3 I=vec3(-V.x,V.y,-V.z);vec2 g=vMapUv*${k.toFixed(3)}+vec2(I.x*${CT}+I.z*${ST},I.z*${CT}-I.x*${ST})/up*4.4;vec2 o=abs(fract((g-1.5)/3.+.5)-.5)*3.;float t=4.4/up,b=.24+t*.018;float lit=exp(-dot(o,o)/(b*b))*.1/(b*b)*.6;R=vec3(.62,.55,.45)+vec3(1.,.93,.78)*min(lit*2.6,3.)*smoothstep(60.,12.,t);R*=.55+.6*lampIn;}
  outgoingLight=mix(outgoingLight,min(R,vec3(3.)),F);}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => old + 'stone' + k; return m;
}

// the hall once more, upside down. floor: the mesh that asks for it, just before it is drawn itself
export function mirrorFloor({ scene, cam, renderer }) {
  const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), c = new T.PerspectiveCamera(), plane = new T.Plane(), v = new T.Vector4(), q = new T.Vector4(), size = new T.Vector2(), was = new T.Matrix4(), up = new T.Vector3(), at = new T.Vector3(), dir = new T.Vector3(), clear = new T.Color(), lights = new Set(); shine.map.value = rt.texture; c.layers.set(LAYER);
  const api = { ready: true, fresh: false, slow: 0, calls: 0, y: null, draw(camera) {
    if (camera !== cam() || api.y === null || (!api.fresh && was.equals(camera.matrixWorld))) return; api.fresh = false; was.copy(camera.matrixWorld); const y = api.y; camera.getWorldPosition(at); if (at.y < y + 0.05) { shine.on.value = 0; return; }
    renderer.getSize(size); const k = renderer.getPixelRatio() * 0.45, W = Math.max(64, Math.round(size.x * k)), H = Math.max(64, Math.round(size.y * k)); if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    camera.getWorldDirection(dir); c.position.set(at.x, 2 * y - at.y, at.z); up.set(0, 1, 0).applyQuaternion(camera.quaternion); c.up.set(up.x, -up.y, up.z); c.lookAt(at.x + dir.x, 2 * y - at.y - dir.y, at.z + dir.z); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    shine.m.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    plane.set(up.set(0, 1, 0), -y - 0.01).applyMatrix4(c.matrixWorldInverse); v.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = c.projectionMatrix.elements; q.set((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    scene.traverseVisible((o) => { if (o.isLight && !lights.has(o)) { lights.add(o); o.layers.enable(LAYER); } });
    const t = renderer.getRenderTarget(), a = renderer.shadowMap.autoUpdate, n = renderer.shadowMap.needsUpdate, m = scene.matrixWorldAutoUpdate, bg = scene.background, ac = renderer.autoClear, al = renderer.getClearAlpha(); renderer.getClearColor(clear); shine.on.value = 0; const old = shine.map.value; shine.map.value = null;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; scene.matrixWorldAutoUpdate = false; scene.background = null; renderer.autoClear = true; renderer.setClearColor('#b9b2a4', 1); renderer.setRenderTarget(rt); const calls = renderer.info.render.calls; renderer.render(scene, c); api.calls = renderer.info.render.calls - calls;
    renderer.setRenderTarget(t); renderer.setClearColor(clear, al); renderer.autoClear = ac; scene.background = bg; scene.matrixWorldAutoUpdate = m; renderer.shadowMap.autoUpdate = a; renderer.shadowMap.needsUpdate = n; shine.map.value = old; shine.on.value = 1; shine.y.value = y; } };
  return api;
}
