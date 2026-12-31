// Stone without the brick pattern of the house walls: grain, pits and stains that go round columns and corners. The blocks themselves are real shapes.
import * as T from 'three';
import { stoneMaterial } from '../city/facade.js';

const NOISE = `float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(h1(i),h1(i+vec3(1,0,0)),h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0))),b=vec4(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)));vec4 m=mix(a,b,f.z);vec2 q=mix(m.xz,m.yw,f.x);return mix(q.x,q.y,f.y);}
vec3 bumped(vec3 N,float h){vec3 X=dFdx(vWP),Y=dFdy(vWP),A=cross(Y,N),B=cross(N,X);float d=dot(X,A);vec3 g=sign(d)*(dFdx(h)*A+dFdy(h)*B);return normalize(abs(d)*N-g);}
vec4 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,k=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec3 s=vec3(i+o,3.);vec2 r=o+.5+.42*(vec2(h1(s),h1(s+7.3))*2.-1.)-f;float d=max(abs(r.x)*.82,abs(r.y))*.6+length(r)*.4;if(d<a){b=a;a=d;k=h1(s+2.1);}else if(d<b)b=d;}return vec4(b-a,k,a,0.);}`;
const START = 'vec3 N=normalize(vNN);if(!gl_FrontFacing)N=-N;vec3 w=pow(abs(N),vec3(5.));w/=w.x+w.y+w.z;vec3 u=vWP/1.25;';
const GRAIN = `float av=dot(texture2D(stD,vec2(.5),9.).rgb,vec3(.33)),gr=(dot(texture2D(stD,u.zy).rgb,vec3(.33))*w.x+dot(texture2D(stD,u.xz).rgb,vec3(.33))*w.y+dot(texture2D(stD,u.xy).rgb,vec3(.33))*w.z)/max(av,.02);`;
const swap = (m, body, key) => {
  const was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace(/\{ vec3 N=normalize\(vNN\)[\s\S]*?diffuseColor\.rgb=c; \}/, `{ ${START}${GRAIN}${body} }`).replace('void main() {', NOISE + '\nvoid main() {');
  };
  m.customProgramCacheKey = () => key;
  return m;
};
// pits: how rough it is, 1 for old limestone, less for marble
export const plainStone = (tex, pits = 1, key = 'plain') => swap(stoneMaterial(tex, 'plaster'), `
  float far=smoothstep(60.,14.,distance(cameraPosition,vWP)), big=n3(vWP*.55), mid=n3(vWP*2.7+9.), px=length(fwidth(vWP));
  float pit=${pits.toFixed(2)}*smoothstep(.72,.86,n3(vWP*vec3(38.,46.,38.)))*smoothstep(.02,.005,px)*smoothstep(.45,.75,mid);
  float c=.80*(.80+.26*big+.16*mid)*mix(1.,clamp(gr,.6,1.4),${(0.55 * Math.min(1, pits + 0.1)).toFixed(2)}); c*=1.-${(0.22 * Math.min(1, pits + 0.2)).toFixed(2)}*smoothstep(.60,.80,n3(vWP*vec3(1.7,.5,1.7)+4.)); c*=1.-.30*pit;
  fRough=.94; fN=bumped(N,far*(gr*${(0.01 * pits).toFixed(4)}-pit*.006+mid*.012)); diffuseColor.rgb=vec3(c,c*(.985+.02*big),c*(.95+.05*mid));`, 'landmark-' + key);
// field stones of many sizes in earth or mortar. size: how big, in metres
export const fieldStone = (tex, size, key) => swap(stoneMaterial(tex, 'plaster'), `
  vec3 a=abs(N); vec2 p=a.y>.7?vWP.xz:a.x>a.z?vWP.zy:vWP.xy; float px=length(fwidth(p))/${size.toFixed(2)}, wob=n3(vWP*3.); p=p/${size.toFixed(2)}+(wob-.5)*.35;
  vec4 q=cells(p); float j=smoothstep(.02,.13+px,q.x), sharp=smoothstep(.9,.25,px), c=.74*(.72+.42*q.y)*(.86+.25*n3(vWP*.6))*mix(1.,clamp(gr,.6,1.4),.5);
  c=mix(.60,c*mix(.52,1.,j),sharp); fRough=.96; fN=bumped(N,sharp*(j*.03+gr*.006)*smoothstep(45.,12.,distance(cameraPosition,vWP))); diffuseColor.rgb=vec3(c)*mix(vec3(1.),mix(vec3(1.04,.97,.88),vec3(.97,1.,1.02),fract(q.y*7.)),sharp);`, 'landmark-' + key);
export const sheetMetal = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12, side: T.DoubleSide });
