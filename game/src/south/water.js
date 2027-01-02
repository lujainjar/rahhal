// The water of a place: what is under it shines through where it is shallow, and its colour goes from pale to dark with the depth. For the Dead Sea and for Aqaba.
//   const W = makeWater({ land, D, sea, low, bottom, box: [x, z, width, length] measured finely, size: [x0, x1, z0, z1], colours: [pale, turquoise, teal, blue], clear });  W.sheet  W.U  W.free()
import * as T from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function makeWater({ land, D, sea, low, bottom, box, size, colours, clear = 1.35 }) {
  const COLOURS = ['pale', 'turq', 'teal', 'blue'].map((n, i) => `vec3 ${n}=vec3(${colours[i].map((v) => v.toFixed(4)).join()});`).join('');
  // how deep it is, fine near the beach and coarse everywhere. Half floats, so the edge of the water is a clean line
  const deep = (n, m, f) => { const a = new Uint16Array(n * m); for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) a[k] = T.DataUtils.toHalfFloat(clamp(f(i, j), -60, 60)); const t = new T.DataTexture(a, n, m, T.RedFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const Q = low ? 2.4 : 1.6, BX = box, nx = Math.round(BX[2] / Q), nz = Math.round(BX[3] / Q), fine = deep(nx, nz, (i, j) => sea - bottom(BX[0] + (i + 0.5) * Q, BX[1] + (j + 0.5) * Q)), wideT = deep(D.nx >> 1, D.nz >> 1, (i, j) => sea - land.H[j * 2 * D.nx + i * 2]);
  const U = { tF: { value: fine }, tW: { value: wideT }, bF: { value: new T.Vector4(BX[0], BX[1], 1 / (nx * Q), 1 / (nz * Q)) }, bW: { value: new T.Vector4(D.x0, D.z0, 1 / (D.nx * D.step), 1 / (D.nz * D.step)) }, time: { value: 0 }, rise: { value: 0 }, dark: { value: 0 } };
  const water = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.55 });
  water.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ;uniform sampler2D tF,tW;uniform vec4 bF,bW;uniform float time,rise,dark;vec3 wn_;
float hw(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}vec3 nw(vec2 x){vec2 i=floor(x),f=fract(x),u=f*f*(3.-2.*f),du=6.*f*(1.-f);float a=hw(i),b=hw(i+vec2(1,0)),c=hw(i+vec2(0,1)),d=hw(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}`)
      .replace('#include <map_fragment>', `{vec2 p=vQ.xz;float far=length(vViewPosition);vec2 uf=(p-bF.xy)*bF.zw,uw=(p-bW.xy)*bW.zw;float d=texture2D(tW,uw).r;vec2 e=min(uf,1.-uf);float k=smoothstep(0.,.03,min(e.x,e.y));if(k>0.)d=mix(d,texture2D(tF,uf).r,k);d+=rise;
 vec2 t=vec2(time*.5,time*.22);vec3 a=nw(p*.11+t*.35),b=nw(p*.42-t.yx*.9),c=nw(p*1.7+t*1.4),q=nw(p*5.1-t*1.7);float f1=1.-smoothstep(60.,420.,far),f2=1.-smoothstep(14.,90.,far),calm=mix(.3,1.,smoothstep(.0,1.6,d));
 vec2 gr=(a.yz*.035+b.yz*.075*mix(.35,1.,f1)+c.yz*.085*f1+q.yz*.055*f2)*calm;wn_=normalize(vec3(-gr.x,1.,-gr.y));
 float dd=max(0.,d+(b.x-.5)*.16);${COLOURS}
 vec3 w=mix(pale,turq,smoothstep(.1,1.5,dd));w=mix(w,teal,smoothstep(1.5,4.6,dd));w=mix(w,blue,smoothstep(3.6,13.,dd)*.8+smoothstep(120.,900.,far)*.2);w*=.90+.2*a.x;
 float swell=sin(d*9.-time*1.1+a.x*5.)*.5+.5,foam=smoothstep(.10,.0,d-.05*swell)*smoothstep(.25,.7,c.x*.6+q.x*.5)+smoothstep(.06,.0,abs(d-.22-.12*b.x))*smoothstep(.55,.85,c.x)*.5*f1;
 float al=1.-exp(-dd*${clear.toFixed(2)});al=max(al*.97,.10+.25*smoothstep(0.,.3,d));al=mix(al,1.,smoothstep(.9,.985,1.-abs(dot(normalize(vViewPosition),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))))*smoothstep(.1,.8,d));
 float ca=pow(1.-abs(nw(p*1.25+t*.8).x-nw(p*1.33-t*.7).x),9.);w+=vec3(.22,.24,.18)*ca*exp(-dd*.9)*f2*(1.-dark);
 diffuseColor=vec4(mix(w,vec3(.93,.95,.93),clamp(foam,0.,.85)),max(al,clamp(foam,0.,.85))*smoothstep(-.03,.02,d));if(diffuseColor.a<.004)discard;}`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn_,0.)).xyz);'); };
  water.customProgramCacheKey = () => `water-${colours.join()}-${clear}`; const sheet = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), water); { const [x0, x1, z0, z1] = size, p = sheet.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) > 0 ? x1 : x0, 0, p.getZ(i) > 0 ? z1 : z0); } sheet.position.y = sea; sheet.frustumCulled = false; sheet.receiveShadow = true; sheet.renderOrder = 2;
  return { sheet, U, water, free() { for (const q of [fine, wideT, water, sheet.geometry]) q.dispose(); } };
}
