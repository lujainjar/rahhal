// The stone and sand of Petra and of Wadi Rum. Two places, two kinds of rock: nothing is shared but the way it is drawn.
//   petra  soft rose, red, cream and violet bands that swirl, round backs, dark streaks of water
//   rum    dark red brown, thin level bands, upright cracks; the tops paler; deep orange red sand with ripples and tracks
import * as T from 'three';

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}
vec4 tri(sampler2D t,vec3 p,vec3 n,float s,out vec3 b){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;vec3 x=texture2D(t,p.zy*s).rgb,y=texture2D(t,p.xz*s).rgb,z=texture2D(t,p.xy*s).rgb;
  vec2 bx=x.rg*2.-1.,by=y.rg*2.-1.,bz=z.rg*2.-1.;b=vec3(0.,bx.y,bx.x)*w.x+vec3(by.x,0.,-by.y)*w.y+vec3(bz.x,bz.y,0.)*w.z;return vec4(x*w.x+y*w.y+z*w.z,1.);}
`;
const ROCK = {
  petra: `
vec3 rock(vec3 p,vec3 n,float far){float q=fb(p*vec3(.04,.03,.04))*5.5,y=p.y+q+p.x*.05;float a=fract(y*.085),b=n3(vec3(y*.55,p.x*.02,p.z*.02)),c=n3(vec3(y*2.6,p.x*.05,p.z*.05));
  vec3 k=mix(vec3(.60,.255,.155),vec3(.74,.43,.275),smoothstep(.15,.6,b));k=mix(k,vec3(.77,.53,.37),smoothstep(.62,.92,n3(vec3(y*.21,4.,p.z*.01)))*.55);k=mix(k,vec3(.47,.215,.17),smoothstep(.66,.9,n3(vec3(y*.33+9.,p.x*.015,2.)))*.6);
  k*=(.84+.3*c)*vec3(.84,.76,.74);float s=smoothstep(.58,.86,fb(vec3(p.x*.34,p.y*.022,p.z*.34)))*smoothstep(.55,.1,abs(n.y));k=mix(k,k*vec3(.50,.44,.46),s*.55);return k;}`,
  rum: `
vec3 rock(vec3 p,vec3 n,float far){float q=(fb(p*vec3(.012,.012,.012))-.5)*9.,y=p.y+q;float up=smoothstep(.85,.35,abs(n.y)),b=mix(.5,n3(vec3(y*.42,p.x*.006,p.z*.006)),.35+.5*up),c=mix(.5,n3(vec3(y*1.7,p.x*.02,p.z*.02)),.2+.5*up);
  vec3 k=mix(vec3(.335,.135,.078),vec3(.52,.25,.145),smoothstep(.2,.75,b));k*=.78+.42*fb(vec3(p.x*.05,p.y*.02,p.z*.05));k=mix(k,vec3(.62,.39,.25),smoothstep(.45,.95,n.y)*.55);k*=mix(.72+.46*c,.95,smoothstep(150.,700.,far)*.6);
  float s=smoothstep(.52,.8,fb(vec3(p.x*.11,p.y*.012,p.z*.11)))*smoothstep(.6,.15,abs(n.y));k=mix(k,k*vec3(.5,.42,.42),s*.6);return k;}`,
};
const SCALE = { petra: { rock: 0.16, sand: 0.3, bump: 0.55, sandy: 0.5 }, rum: { rock: 0.047, sand: 0.075, bump: 1, sandy: 0.8 } };

// one shader for everything of stone or sand. what: 'land' (colours from the satellite picture), 'wall' (the gorge), 'floor' (its ground), 'cut' (what people carved)
export function earthen(name, what, tex, low) {
  const S = SCALE[name], m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, shadowSide: T.DoubleSide, vertexColors: what !== 'land', side: what === 'wall' ? T.DoubleSide : T.FrontSide });
  const U = (m.userData.U = { tRock: { value: tex.rock }, tSand: { value: tex.sand }, tCol: { value: tex.col }, tMask: { value: tex.mask }, tNor: { value: tex.nor }, box: { value: tex.box }, moon: { value: 1 }, fire: { value: 0 } }); // moon: more light from the sky at night
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN;${what === 'land' ? 'attribute float deep;varying float vD;' : ''}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvN=objectNormal;' + (what === 'land' ? 'vD=deep;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position;${what === 'cut' ? 'vP=(modelMatrix*vec4(position,1.)).xyz;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN;${what === 'land' ? 'varying float vD;' : ''}uniform sampler2D tRock,tSand,tCol,tMask,tNor;uniform vec4 box;uniform float moon,fire;\n${NOISE}${ROCK[name]}\nvec3 bump_=vec3(0.),far_=vec3(0.);float open_=1.;`)
      .replace('#include <map_fragment>', `
  {vec3 p=vP,g=normalize(vN);float far=length(vViewPosition),near=1.-smoothstep(45.,${low ? '110.' : '190.'},far);vec3 b;
  ${what === 'land' ? `
   vec2 uv=(p.xz-box.xy)*box.zw;vec3 sat=texture2D(tCol,uv).rgb;vec4 mk=texture2D(tMask,uv);vec3 tn=texture2D(tNor,uv).xyz*2.-1.;float w8=smoothstep(70.,320.,far);g=normalize(mix(g,tn,w8));bump_=g;
   float steep=1.-g.y,r=clamp(max(mk.r*.9,smoothstep(.12,.3,steep)),0.,1.);r=smoothstep(${name === 'rum' ? '.5,.85' : '.25,.75'},r+(n3(p*.35)-.5)*.35*near);
   vec3 rk=rock(p,g,far);float l=dot(sat,vec3(.3,.5,.2));rk=mix(rk,sat*${name === 'rum' ? 'vec3(.86,.68,.56)' : 'vec3(.84,.64,.54)'},${name === 'rum' ? '.42*smoothstep(.5,.95,g.y)+.12' : '.5+.42*smoothstep(.35,.7,g.y)'});rk*=1.-.55*vD;rk*=.62+.9*l/${name === 'rum' ? '.46' : '.48'}*.42;
   vec4 a=near>0.&&r>.02?tri(tRock,p,g,${S.rock.toFixed(3)},b):vec4(.5);vec3 sd=texture2D(tSand,p.xz*${S.sand.toFixed(3)}).rgb,s2=texture2D(tSand,p.zx*${(S.sand * 0.31).toFixed(3)}).rgb;
   ${name === 'rum' ? 'sat=mix(sat,vec3(dot(sat,vec3(.33)))*vec3(1.62,.82,.5),.38)*vec3(1.,.9,.82);' : 'sat=mix(sat,vec3(dot(sat,vec3(.33)))*vec3(1.16,.97,.84),.6)*vec3(.80,.74,.70);'}
   float sg=mix(1.,.45+(sd.b*.62+s2.b*.48),near);vec3 snd=sat*sg;
   ${name === 'rum' ? 'float rp=sin((p.x*.78+p.z*.42+n3(vec3(p.xz*.11,1.))*5.)*9.);float rw=near*near*smoothstep(.45,.7,n3(vec3(p.xz*.03,7.)))*(1.-smoothstep(12.,42.,far));snd*=1.+rp*.045*rw;' : ''}
   diffuseColor.rgb=mix(snd,rk*mix(1.,${name === 'rum' ? '.6+a.b*.78' : '.42+a.b*1.16'},near),r);open_=mix(.4,1.,mk.g)*(1.-.5*vD*r);
   float mid=smoothstep(${low ? '30.,90.' : '40.,150.'},far);if(mid>0.&&r>.02){vec3 b9;vec4 m1=tri(tRock,p+vec3(13.,5.,7.),g,${name === 'rum' ? '.0125' : '.02'},b9);vec3 b8;vec4 m2=tri(tRock,p,g,${name === 'rum' ? '.0041' : '.006'},b8);float m=m1.b*.55+m2.b*.55;diffuseColor.rgb*=mix(1.,.38+m*1.2,r*mid);far_=(b9*.75+b8*.55)*mid*r;}
   vec2 sb=(sd.rg*2.-1.)*.65+(s2.rg*2.-1.)*.5;vec3 nb=mix(vec3(sb.x,0.,-sb.y)*${S.sandy.toFixed(2)},b*${S.bump.toFixed(2)},r)*near;${name === 'rum' ? 'nb+=vec3(.78,0.,.42)*cos((p.x*.78+p.z*.42+n3(vec3(p.xz*.11,1.))*5.)*9.)*.16*rw*(1.-r);' : ''}
   bump_=normalize(g+nb+far_);`
    : what === 'floor' ? `
   vec3 sd=texture2D(tSand,p.xz*.22).rgb,s2=texture2D(tSand,p.zx*.06).rgb;vec3 k=mix(vec3(.60,.375,.25),vec3(.70,.485,.335),n3(vec3(p.xz*.16,3.)));k=mix(k,vec3(.55,.31,.21),.4*n3(vec3(p.xz*.6,1.)));diffuseColor.rgb=k*(.5+sd.b*.55+s2.b*.45);open_=vColor.r;
   vec2 sb=(sd.rg*2.-1.)*.7+(s2.rg*2.-1.)*.4;bump_=normalize(g+vec3(sb.x,0.,-sb.y)*.55*near);`
    : what === 'wall' ? `
   if(!gl_FrontFacing)g=-g;vec4 a=tri(tRock,p,g,.13,b);vec3 b2;vec4 a2=tri(tRock,p,g,.031,b2);vec3 k=rock(p,g,far);diffuseColor.rgb=k*(.34+a.b*.72+a2.b*.6)*vColor.g;open_=vColor.r;bump_=normalize(g+(b*.5+b2*.55)*.8);`
    : `
   vec4 a=tri(tRock,p*vec3(1.),g,.21,b);vec3 k=mix(vec3(.66,.385,.255),vec3(.59,.30,.19),n3(vec3(p.y*.5+n3(p*.13)*4.,p.x*.05,1.)));k*=.86+.28*n3(vec3(p.y*3.1+n3(p*.4)*2.,p.x*.1,5.));float st=smoothstep(.55,.85,fb(vec3(p.x*.9,p.y*.07,p.z*.9)));k=mix(k,k*vec3(.66,.58,.56),st*.45);diffuseColor.rgb=k*(.45+a.b*1.1)*vColor.g;open_=vColor.r;bump_=normalize(g+b*.42);`}
  }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', `normal=normalize((viewMatrix*vec4(${what === 'cut' ? 'normalize(mat3(1.)*bump_)' : 'bump_'},0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `${what === 'land' ? '' : 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.34,.085)*vColor.b*vColor.b*fire*5.;'}`)
      .replace('#include <aomap_fragment>', `{float o=open_;vec3 tint=mix(vec3(1.22,.86,.66),vec3(1.),smoothstep(.25,.9,o));reflectedLight.indirectDiffuse*=mix(o,min(1.,o+.16),step(1.01,moon))*tint*moon;reflectedLight.indirectSpecular*=o*.25;}`);
    if (what === 'cut') s.vertexShader = s.vertexShader.replace('vN=objectNormal;', 'vN=mat3(modelMatrix)*objectNormal;');
  };
  m.customProgramCacheKey = () => `south-${name}-${what}-${low}`; return m;
}
