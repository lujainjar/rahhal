// The time of day: afternoon, golden hour and night. One place decides the sun, sky, haze, lamps and windows.
import * as T from 'three';
import { lampLight } from './facade.js';
import { oldLook } from './oldlook.js';

export const TIMES = {
  day: { el: 38, sun: '#ffdcae', power: 4.7, hemi: oldLook ? 0.42 : 0.8, env: oldLook ? 1 : 1.12, back: 1.2, fog: '#c9d3dc', night: 0, grade: [1.06, 1, 0.92], own: 1, rays: 0.4, exp: oldLook ? 0.92 : 1 },
  gold: { el: 19, sun: '#ffb676', power: 5.6, hemi: 1.5, env: 1.15, back: 1.05, fog: '#e2c6a2', night: 0.12, grade: [1.04, 1, 0.95], own: 0, rays: 0.5, exp: 1.05,
    zen: '#3f7fbd', hor: '#ffd9a0', lit: '#ffe0c0', shade: '#b39f9d', glow: '#ff9a4c', disc: 60 },
  // the ride from the airport: a low warm sun in a clear blue sky
  drive: { el: 32, sun: '#ffdcb4', power: 4.9, hemi: 1.05, env: 1.1, back: 1.05, fog: '#d6d2ca', night: 0, grade: [1.03, 1, 0.97], own: 0, rays: 0.16, exp: 1,
    zen: '#2f6cb4', hor: '#e6e0d6', lit: '#fff8ee', shade: '#aeb1ba', glow: '#ffb27a', disc: 40 },
  night: { el: 44, sun: '#8fa9dc', power: 0.9, hemi: 0.55, env: 2.2, back: 1, fog: '#1b2236', night: 1, grade: [1, 0.99, 1.04], own: 0, rays: 0, exp: 1.15,
    zen: '#060b1c', hor: '#2a2c42', lit: '#2b3350', shade: '#10152a', glow: '#33405f', disc: 5, stars: 1 },
};
// the colours of the sky at the other hours. The clock (src/alive/clock.js) goes smoothly from one to the next
TIMES.dawn = { el: 9, sun: '#ffc09a', power: 2.2, hemi: 1.1, env: 1.2, back: 1, fog: '#c9b4b4', night: 0.45, grade: [1.02, 0.99, 1], own: 0, rays: 0.3, exp: 1.08, zen: '#33568f', hor: '#f3bfa0', lit: '#ffd2c4', shade: '#8f8aa0', glow: '#ff9a78', disc: 30 };
TIMES.dusk = { el: 7, sun: '#ff9a68', power: 1.3, hemi: 1, env: 1.4, back: 1, fog: '#8f7f92', night: 0.75, grade: [1.03, 0.98, 1.02], own: 0, rays: 0.2, exp: 1.1, zen: '#1d2f5e', hor: '#e08a68', lit: '#e8a09a', shade: '#4b4866', glow: '#ff6a3a', disc: 20 };
Object.assign(TIMES.day, { zen: '#3c7cc0', hor: '#cfdbe6', lit: '#ffffff', shade: '#b6bec8', glow: '#ffe2b0', disc: 0, stars: 0 });
const HEMI = { night: '#7f93c4', gold: '#ffe9d2', drive: '#e9ecf2', day: '#dfe9f5', dawn: '#e6d8e2', dusk: '#b9a7c0' }, COLS = ['sun', 'fog', 'zen', 'hor', 'lit', 'shade', 'glow', 'sky'], NUMS = ['el', 'power', 'hemi', 'env', 'back', 'night', 'own', 'rays', 'exp', 'disc', 'stars'];
for (const k in HEMI) TIMES[k].sky = HEMI[k];
const A_ = new T.Color(), B_ = new T.Color();
// between two times: k 0 to 1. grey: 0 clear, 1 a full rain sky
function between(a, b, k, grey = 0) {
  const o = { grade: a.grade.map((v, i) => v + (b.grade[i] - v) * k) };
  for (const n of NUMS) o[n] = (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * k;
  for (const n of COLS) o[n] = A_.set(a[n]).lerp(B_.set(b[n]), k).getStyle();
  if (grey > 0) {
    const dark = o.night, g = (n, day, night, m = 1) => (o[n] = A_.set(o[n]).lerp(B_.set(day).lerp(new T.Color(night), dark), grey * m).getStyle());
    g('zen', '#78828c', '#0b0e16'); g('hor', '#a3abb1', '#22242e'); g('lit', '#b4bac0', '#232733'); g('shade', '#7b838b', '#12151f'); g('glow', '#8c949c', '#1a1d28'); g('fog', '#9aa3aa', '#171b26'); g('sun', '#c9d2dc', '#8fa9dc', 0.8); g('sky', '#c8d0d8', '#6f7fa6', 0.8);
    o.own *= 1 - grey; o.power *= 1 - grey * 0.86; o.hemi *= 1 + grey * 0.5 * (1 - dark); o.disc *= 1 - grey; o.stars *= 1 - grey; o.rays *= 1 - grey; o.grade = o.grade.map((v) => v + (1 - v) * grey);
  }
  return o;
}
const DIR = 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY = `uniform sampler2D map;uniform float rot,own,disc,stars;uniform vec3 zen,hor,lit,shade,glow,sun;varying vec3 vD;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 d=normalize(vD);vec2 uv=vec2(fract((atan(d.z,d.x)+rot)/6.2831853+.5),asin(clamp(d.y,-1.,1.))/3.14159265+.5);
  vec3 c=min(textureGrad(map,uv,vec2(.0004,0.),vec2(0.,.0004)).rgb,vec3(60.));
  if(own<.999){vec3 pic=c;
    float y=max(d.y,0.),s=max(dot(d,sun),0.),l=min(dot(c,vec3(.3,.5,.2)),1.6);
    vec3 g=mix(hor,zen,pow(smoothstep(-.02,.75,y),.55)); g+=glow*(pow(s,5.)*.45+pow(s,60.)*.9)*(1.-y*.6);
    float m=smoothstep(.55,.95,c.r/max(c.b,.01))*smoothstep(.015,.14,d.y);                       // where the photo has clouds
    vec3 cl=mix(shade,lit,smoothstep(.25,1.1,l))*(1.+1.3*pow(s,4.));
    g=mix(g,cl,m*.85);
    if(stars>.02){vec3 q=floor(d*190.),f=fract(d*190.)-.5;g+=step(.9965,h(q))*smoothstep(.36,.0,length(f))*(.35+1.4*h(q+7.))*(1.-m)*smoothstep(.04,.3,d.y)*stars;}
    g+=vec3(1.,.93,.82)*disc*smoothstep(.99982,.99992,dot(d,sun));
    c=mix(mix(g,hor*.55,smoothstep(0.,-.12,d.y)),pic,own);
  }
  gl_FragColor=vec4(c,1.);}`;
const GLOW_V = `uniform float px;varying float vF;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(-p.z,.1);vF=smoothstep(3200.,300.,d);gl_PointSize=clamp(px*1.7/d,2.6*vF+.7,px*.16);p.z+=min(d*.06,.6);gl_Position=projectionMatrix*p;}`;
const GLOW_F = `uniform float night;uniform vec3 tint;varying float vF;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float k=exp(-r*r*9.)*1.5+pow(1.-r,2.5)*.22;gl_FragColor=vec4(tint*k*night*vF,1.);}`;
export const glowMat = new T.ShaderMaterial({ uniforms: { px: { value: 900 }, night: { value: 0 }, tint: { value: new T.Vector3(1, 0.66, 0.32) } }, vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending });

export const greenMat = glowMat.clone();
greenMat.uniforms = { px: glowMat.uniforms.px, night: glowMat.uniforms.night, tint: { value: new T.Vector3(0.16, 1, 0.36) } };
export function makeTime({ renderer, scene, earthScene, hdr, rot, sun, hemi, sunDir, mats, city, low, grade }) {
  const az = Math.atan2(sunDir.z, sunDir.x), U = Object.fromEntries(['zen', 'hor', 'lit', 'shade', 'glow'].map((k) => [k, { value: new T.Color() }]));
  Object.assign(U, { map: { value: hdr }, rot: { value: rot }, own: { value: 1 }, disc: { value: 0 }, stars: { value: 0 }, sun: { value: sunDir } });
  const rt = new T.WebGLCubeRenderTarget(low ? 512 : 1024, { type: T.HalfFloatType, generateMipmaps: false }), box = new T.Scene(), cube = new T.CubeCamera(0.1, 10, rt), pm = new T.PMREMGenerator(renderer);
  // what things reflect is made from a smaller sky than the one you look at: a quarter of the memory
  const rs = new T.WebGLCubeRenderTarget(low ? 256 : 512, { type: T.HalfFloatType, generateMipmaps: false }), soft = new T.CubeCamera(0.1, 10, rs);
  box.add(new T.Mesh(new T.SphereGeometry(5, 48, 32), new T.ShaderMaterial({ uniforms: U, vertexShader: DIR, fragmentShader: SKY, side: T.BackSide, depthWrite: false, toneMapped: false })));
  for (const s of [scene, earthScene]) { s.background = rt.texture; s.backgroundRotation.set(0, 0, 0); }
  scene.environmentRotation.set(0, 0, 0);
  // the lamps next to you really light the street
  const pool = Array.from({ length: low ? 2 : 5 }, () => { const l = new T.PointLight('#ffb066', 0, 22, 1.7); l.visible = false; scene.add(l); return l; });
  let env = null, at = [1e9, 0];
  function paint(o, more = false) {
      const el = (o.el * Math.PI) / 180, dark = api.name === 'night'; api.back = o.back; api.rays = o.rays; api.dark = o.night;
      sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      for (const k of ['zen', 'hor', 'lit', 'shade', 'glow']) if (o[k]) U[k].value.set(o[k]);
      U.own.value = o.own; U.disc.value = o.disc ?? 0; U.stars.value = o.stars ?? 0;
      cube.update(renderer, box); soft.update(renderer, box); if (!more) U.map.value.dispose(); // the picture of the sky goes back to the graphics memory by itself when it is needed again
      const e = pm.fromCubemap(rs.texture); if (!more) pm.dispose(); env?.dispose(); env = e; scene.environment = e.texture;
      scene.environmentIntensity = o.env; scene.backgroundIntensity = o.back;
      sun.color.set(o.sun); sun.intensity = o.power; hemi.intensity = o.hemi; hemi.color.set(o.sky);
      scene.fog.color.set(o.fog); renderer.toneMappingExposure = o.exp;
      mats.wall.userData.U.night.value = o.night; for (const m of city.lamps) m.value = o.night;
      lampLight.value = dark ? 1 : 0;
      glowMat.uniforms.night.value = o.night; glowMat.visible = greenMat.visible = o.night > 0;
      grade.value.set(...o.grade);
      for (const l of pool) l.visible = dark;
      at = [1e9, 0]; city.changed = true;
  }
  const api = {
    dark: 0, name: '', back: 1.2, rays: 0.4,
    set(name) { api.name = name; paint(TIMES[name]); },
    // what the clock uses: a little of one and a little of the next. more: another step comes soon, so keep the picture of the sky ready
    mix(a, b, k, grey = 0, more = false) { const o = between(TIMES[a], TIMES[b], k, grey); api.name = o.night > 0.6 ? 'night' : ['gold', 'dusk', 'dawn'].includes(k < 0.5 ? a : b) ? 'gold' : 'day'; paint(o, more); },
    // move the real lights to the nearest lamps
    step(x, z) {
      if (api.name !== 'night' || (Math.hypot(x - at[0], z - at[1]) < 3 && !city.changed)) return;
      at = [x, z];
      const l = city.lampsNear(x, z, 60).slice(0, pool.length);
      pool.forEach((p, i) => { const q = l[i]; if (q) p.position.set(q[0], q[1] - 0.25, q[2]); p.intensity = q ? 60 : 0; });
    },
  };
  return api;
}
