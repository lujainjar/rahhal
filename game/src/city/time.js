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
const DIR = 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SKY = `uniform sampler2D map;uniform float rot,own,disc,stars;uniform vec3 zen,hor,lit,shade,glow,sun;varying vec3 vD;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){vec3 d=normalize(vD);vec2 uv=vec2(fract((atan(d.z,d.x)+rot)/6.2831853+.5),asin(clamp(d.y,-1.,1.))/3.14159265+.5);
  vec3 c=min(textureGrad(map,uv,vec2(.0004,0.),vec2(0.,.0004)).rgb,vec3(60.));
  if(own<.5){
    float y=max(d.y,0.),s=max(dot(d,sun),0.),l=min(dot(c,vec3(.3,.5,.2)),1.6);
    vec3 g=mix(hor,zen,pow(smoothstep(-.02,.75,y),.55)); g+=glow*(pow(s,5.)*.45+pow(s,60.)*.9)*(1.-y*.6);
    float m=smoothstep(.55,.95,c.r/max(c.b,.01))*smoothstep(.015,.14,d.y);                       // where the photo has clouds
    vec3 cl=mix(shade,lit,smoothstep(.25,1.1,l))*(1.+1.3*pow(s,4.));
    g=mix(g,cl,m*.85);
    if(stars>.5){vec3 q=floor(d*190.),f=fract(d*190.)-.5;g+=step(.9965,h(q))*smoothstep(.36,.0,length(f))*(.35+1.4*h(q+7.))*(1.-m)*smoothstep(.04,.3,d.y);}
    g+=vec3(1.,.93,.82)*disc*smoothstep(.99982,.99992,dot(d,sun));
    c=mix(g,hor*.55,smoothstep(0.,-.12,d.y));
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
  const api = {
    name: '', back: 1.2, rays: 0.4,
    set(name) {
      const o = TIMES[name], el = (o.el * Math.PI) / 180;
      api.name = name; api.back = o.back; api.rays = o.rays;
      sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      for (const k of ['zen', 'hor', 'lit', 'shade', 'glow']) if (o[k]) U[k].value.set(o[k]);
      U.own.value = o.own; U.disc.value = o.disc ?? 0; U.stars.value = o.stars ?? 0;
      cube.update(renderer, box); soft.update(renderer, box); U.map.value.dispose(); // the picture of the sky goes back to the graphics memory by itself when it is needed again
      const e = pm.fromCubemap(rs.texture); pm.dispose(); env?.dispose(); env = e; scene.environment = e.texture;
      scene.environmentIntensity = o.env; scene.backgroundIntensity = o.back;
      sun.color.set(o.sun); sun.intensity = o.power; hemi.intensity = o.hemi;
      hemi.color.set({ night: '#7f93c4', gold: '#ffe9d2', drive: '#e9ecf2', day: '#dfe9f5' }[name]);
      scene.fog.color.set(o.fog); renderer.toneMappingExposure = o.exp;
      mats.wall.userData.U.night.value = o.night; for (const m of city.lamps) m.value = o.night;
      lampLight.value = name === 'night' ? 1 : 0;
      glowMat.uniforms.night.value = o.night; glowMat.visible = greenMat.visible = o.night > 0;
      grade.value.set(...o.grade);
      for (const l of pool) l.visible = name === 'night';
      at = [1e9, 0]; city.changed = true;
    },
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
