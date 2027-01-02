// Walls of cut stone: rows, joints, every block a little different, worn edges, lichen and dark streaks. One shader, but every place has its own stone (STONES).
//   masonry('jerash', low)  a material. It looks at the place in the world, so nothing needs a texture map. The colour of the points (if any) tints it; blue below 0.5 is soot or shade.
import * as T from 'three';
const STONES = { // row height, block length, joint, two colours, how worn, lichen
  jerash: [0.52, 1.15, 0.01, [0.60, 0.505, 0.375], [0.72, 0.64, 0.51], 0.9, 0.35], jerashpave: [0.95, 1.5, 0.022, [0.48, 0.425, 0.335], [0.62, 0.565, 0.465], 1, 0.4], drum: [1.7, 60, 0.007, [0.62, 0.535, 0.41], [0.74, 0.665, 0.545], 0.85, 0.35], pale: [0.3, 0.55, 0.006, [0.70, 0.65, 0.55], [0.80, 0.76, 0.67], 0.3, 0.06],
  ajloun: [0.42, 0.66, 0.026, [0.42, 0.375, 0.30], [0.60, 0.545, 0.445], 1, 0.7], village: [0.26, 0.42, 0.012, [0.58, 0.52, 0.42], [0.72, 0.665, 0.56], 0.45, 0.12],
  brick: [0.2, 0.4, 0.006, [0.60, 0.50, 0.40], [0.68, 0.585, 0.48], 0.3, 0], fort: [0.34, 0.5, 0.015, [0.50, 0.40, 0.29], [0.63, 0.53, 0.40], 0.9, 0.1], town: [0.27, 0.48, 0.005, [0.66, 0.60, 0.48], [0.76, 0.70, 0.59], 0.25, 0.05],
};
export function masonry(kind, low, { rough = 0.95, side = T.FrontSide } = {}) {
  const [h, l, j, a, b, wear, lichen] = STONES[kind], f = (v) => v.toFixed(4), v3 = (c) => `vec3(${c.map(f).join()})`, flat = kind.endsWith('pave'), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: rough, vertexColors: true, side });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM,vMn;varying vec4 vO;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=vec4(position,0.);{mat4 mm=modelMatrix;\n#ifdef USE_INSTANCING\nvO.w=1.;mm=mm*instanceMatrix;\n#endif\nvM=(mm*vec4(position,1.)).xyz;vMn=normalize(mat3(mm)*normal);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vM,vMn;varying vec4 vO;vec3 mB=vec3(0.);float mh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float mn(vec2 x){vec2 i=floor(x),q=fract(x);q=q*q*(3.-2.*q);return mix(mix(mh(i),mh(i+vec2(1,0)),q.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),q.x),q.y);}
float mf(vec2 p){return mn(p)*.55+mn(p*2.3+7.)*.3+mn(p*5.1+3.)*.15;}
vec4 blocks(vec2 p){float r=floor(p.y/${f(h)}),w=${f(l)}*(.72+.62*mh(vec2(r,3.))),u=p.x/w+mh(vec2(r,9.))*3.,c=floor(u);vec2 q=vec2(fract(u)*w,fract(p.y/${f(h)})*${f(h)}),e=min(q,vec2(w,${f(h)})-q);float jn=${f(j)}*(.6+.9*mn(p*3.7)),d=min(e.x,e.y)-jn;return vec4(d,mh(vec2(c,r)),mh(vec2(r,c+17.)),0.);}
float relief(vec2 p,vec4 k){return smoothstep(0.,${f(0.02 + wear * 0.05)},k.x)*(.55+.25*k.y)+mf(p*3.1)*${f(0.35 * wear)}+mf(p*11.)*${f(0.18 * wear + 0.05)};}`)
      .replace('#include <color_fragment>', `{vec3 n=normalize(vMn),w=abs(n);vec2 p=${flat ? 'mat2(.72,-.694,.694,.72)*vM.xz' : 'w.y>.72?vM.xz:(w.x>w.z?vec2(vM.z,vM.y):vec2(vM.x,vM.y))'};if(w.x<=.9&&w.z<=.9&&w.y<.72){vec2 t=normalize(vec2(-n.z,n.x));p=vec2(dot(vM.xz,t),vM.y);}${kind === 'drum' ? 'if(vO.w>.5)p=w.y>.72?vO.xz*1.3:vec2(atan(vO.x,vO.z)*.55,vO.y);' : ''}
 float far=length(vViewPosition),nr=1.-smoothstep(${low ? '14.,45.' : '30.,95.'},far);vec4 k=blocks(p);float seam=1.-smoothstep(0.,.02,k.x),g1=mf(p*.37+2.),g2=mf(p*2.3),st=w.y<.6?smoothstep(.52,.8,mf(vec2(p.x*1.1,p.y*.09)))*.5:0.;
 vec3 c=mix(${v3(a)},${v3(b)},clamp(k.y*.75+g1*.5-.12,0.,1.));c*=(.80+.28*k.z)*(.76+.46*g2);c=mix(c,c*vec3(.60,.56,.52),st*${f(0.5 + wear * 0.5)});c=mix(c,vec3(.20,.20,.15),smoothstep(.60,.82,mf(p*1.7+31.))*${f(lichen)}*(.4+.6*smoothstep(-.2,.9,n.y)));c*=mix(1.,mix(1.,${f(wear > 0.5 ? 0.52 : 0.66)},seam),mix(.45,1.,nr));
 diffuseColor.rgb=c*c*1.18*vColor.rgb;if(nr>.01){float o=.012,z=relief(p,k);vec2 gr=vec2(relief(p+vec2(o,0.),blocks(p+vec2(o,0.)))-z,relief(p+vec2(0.,o),blocks(p+vec2(0.,o)))-z)/o*.03;vec3 tx=${flat ? 'vec3(1,0,0)' : 'w.y>.72?vec3(1,0,0):normalize(vec3(-n.z,0.,n.x))*((w.x>w.z&&w.x>.9)?sign(-n.z*0.-1.+2.*step(0.,1.)):1.)'},ty=${flat ? 'vec3(0,0,1)' : 'w.y>.72?vec3(0,0,1):vec3(0,1,0)'};if(w.y<.72&&w.x>w.z&&w.x>.9)tx=vec3(0,0,1);else if(w.y<.72&&w.z>.9)tx=vec3(1,0,0);mB=-(tx*gr.x+ty*gr.y)*nr*${f(0.7 + wear * 0.5)};}}`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(mB,0.)).xyz);');
  };
  m.customProgramCacheKey = () => `masonry-${kind}-${low}`; return m;
}
