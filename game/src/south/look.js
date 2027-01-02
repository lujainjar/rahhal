// The stone and sand of Petra, of Wadi Rum and of the Dead Sea. Three places, three kinds of rock: nothing is shared but the way it is drawn.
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
  aqaba: `
vec3 rock(vec3 p,vec3 n,float far){float a=fb(p*vec3(.011,.007,.011)),b=fb(p*.05+4.);vec3 k=mix(vec3(.245,.165,.125),vec3(.43,.33,.255),smoothstep(.3,.7,a));k=mix(k,vec3(.36,.215,.16),smoothstep(.5,.75,b)*.6);
  float dyke=smoothstep(.975,.995,1.-abs(sin(p.x*.011+p.z*.019+a*7.)));k=mix(k,vec3(.10,.085,.08),dyke*.75);return k*(.78+.42*fb(p*.11));}`,
  jerash: `
vec3 rock(vec3 p,vec3 n,float far){float a=fb(p*.09);vec3 k=mix(vec3(.42,.36,.265),vec3(.60,.53,.41),a);return k*(.8+.35*fb(p*.6));}`,
  ajloun: `
vec3 rock(vec3 p,vec3 n,float far){float a=fb(p*.1);vec3 k=mix(vec3(.33,.31,.27),vec3(.56,.53,.47),a);k=mix(k,vec3(.47,.27,.16),smoothstep(.55,.75,fb(p*.21+3.))*.45);return k*(.78+.4*fb(p*.7));}`,
  sea: `
vec3 rock(vec3 p,vec3 n,float far){float q=(fb(p*vec3(.02,.02,.02))-.5)*10.,y=p.y+q;float b=n3(vec3(y*.3,p.x*.008,p.z*.008)),c=n3(vec3(y*1.5,p.x*.03,p.z*.03));
  vec3 k=mix(vec3(.235,.145,.095),vec3(.40,.285,.195),smoothstep(.2,.75,b));k=mix(k,vec3(.47,.37,.275),smoothstep(.68,.9,n3(vec3(y*.14+3.,p.z*.004,1.)))*.6);k*=.8+.38*c;k*=.8+.38*fb(vec3(p.x*.06,p.y*.03,p.z*.06));return k;}`,
};
const SCALE = { aqaba: { rock: 0.055, sand: 0.2, bump: 0.9, sandy: 0.5 }, jerash: { rock: 0.16, sand: 0.3, bump: 0.7, sandy: 0.8 }, ajloun: { rock: 0.17, sand: 0.3, bump: 0.8, sandy: 0.9 }, sea: { rock: 0.07, sand: 0.24, bump: 0.8, sandy: 0.7 }, petra: { rock: 0.16, sand: 0.3, bump: 0.55, sandy: 0.5 }, rum: { rock: 0.047, sand: 0.075, bump: 1, sandy: 0.8 } };

// the shore of the Dead Sea: every old edge of the water left a line of salt, above it and below it; near the water all is white
const CELL = `vec3 cel(vec2 x){vec2 i=floor(x),m=vec2(0.);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 c=vec2(float(a),float(b)),q=i+c;vec2 r=q+.5+.42*(vec2(fract(sin(dot(q,vec2(127.1,311.7)))*43758.5),fract(sin(dot(q,vec2(269.5,183.3)))*43758.5))*2.-1.)-x;float e=dot(r,r);if(e<d){d=e;m=r;}}return vec3(-m,sqrt(max(0.,1.-d*1.25)));}
`;
const SALT = `vec3 slt=vec3(0.);{float u=p.y-sea;if(u<7.&&u>-9.){float w=n3(vec3(p.xz*.16,2.))*.55+n3(vec3(p.xz*.62,5.))*.2+n3(vec3(p.xz*2.3,8.))*.07,v=(u+w*.62)*3.4,f=abs(fract(v)-.5)*2.,e=clamp(fwidth(v)*1.6,.0,1.),ln=mix(smoothstep(.66,.95,f),.22,smoothstep(.35,1.,e));
   float wet=smoothstep(.16,.02,u)*step(-.3,u),band=smoothstep(1.5,.05,u+w*.5-.2)*smoothstep(-5.,-.4,u),crust=smoothstep(.35,.7,n3(vec3(p.xz*.05,3.))+band*.35),hi=(1.-smoothstep(1.6,5.,u));
   float a=clamp(ln*(.35+.65*hi)*(u>0.?.9:1.)+band*crust*.85,0.,1.)*smoothstep(7.,3.5,u)*smoothstep(-9.,-4.,u);vec3 salt=vec3(.60,.575,.53)*(.66+.34*sd.b+.22*n3(vec3(p.xz*5.,1.)));
   vec3 k1=vec3(0.,0.,.7);if(near>.0&&a>.05){k1=cel(p.xz*4.3+w);vec3 k2=cel(p.xz*11.+5.);k1=vec3(k1.xy+k2.xy*.6,k1.z*.7+k2.z*.3);salt*=mix(1.,.58+.6*k1.z,near*smoothstep(.1,.6,a));}diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.66,wet),salt,a*.93);if(u<0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.62,.50),.35*smoothstep(0.,-2.5,u));
   float q0=n3(vec3(p.xz*4.6,4.))-.5,q1=n3(vec3(p.zx*4.6,9.))-.5;slt=vec3(q0,0.,q1)*a*near*.6+vec3(k1.x,0.,k1.y)*a*near*.8+normalize(vec3(g.x+.0001,0.,g.z+.0001))*(fract(v)-.5)*ln*(1.-e)*near*.9;open_=mix(open_,1.,a*.6);}}`;

const OWN = new Set(['sea', 'aqaba', 'jerash', 'ajloun']);
// grass and herbs between the stones, darker where it is thick, dry and yellow where it is thin; red earth under the trees of Ajloun
const grass = (fresh, dry, earth, path) => `{float gk=mk.b*(1.-r),a1=n3(vec3(p.xz*.33,1.))*.5+n3(vec3(p.xz*1.3,3.))*.3+n3(vec3(p.xz*5.,7.))*.2,th=smoothstep(.16,.52,gk*.8+(a1-.5)*.75);vec3 gr=mix(${dry},${fresh},smoothstep(.3,.75,n3(vec3(p.xz*.045,5.))*.6+a1*.5));gr*=mix(1.,.55+.9*n3(vec3(p.xz*vec2(17.,14.),2.)),near);vec3 er=${earth}*(.7+.6*a1);diffuseColor.rgb=mix(mix(er,gr,th)*sg,diffuseColor.rgb,r);${path}}`;
const GREEN = { jerash: grass('vec3(.118,.158,.045)', 'vec3(.30,.275,.135)', 'vec3(.36,.29,.19)', ''), ajloun: grass('vec3(.085,.175,.035)', 'vec3(.225,.245,.075)', 'vec3(.285,.135,.075)', '') };

// one shader for everything of stone or sand. what: 'land' (colours from the satellite picture), 'wall' (the gorge), 'floor' (its ground), 'cut' (what people carved)
export function earthen(name, what, tex, low) {
  const S = SCALE[name], m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, shadowSide: T.DoubleSide, vertexColors: what !== 'land', side: what === 'wall' ? T.DoubleSide : T.FrontSide });
  const U = (m.userData.U = { tRock: { value: tex.rock }, tSand: { value: tex.sand }, tCol: { value: tex.col }, sea: { value: tex.sea ?? 0 }, tMask: { value: tex.mask }, tNor: { value: tex.nor }, box: { value: tex.box }, moon: { value: 1 }, fire: { value: 0 } }); // moon: more light from the sky at night
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN;${what === 'land' ? 'attribute float deep;varying float vD;' : ''}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvN=objectNormal;' + (what === 'land' ? 'vD=deep;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=position;${what === 'cut' ? 'vP=(modelMatrix*vec4(position,1.)).xyz;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;varying vec3 vN;${what === 'land' ? 'varying float vD;' : ''}uniform sampler2D tRock,tSand,tCol,tMask,tNor;uniform vec4 box;uniform float moon,fire,sea;\n${NOISE}${name === 'sea' ? CELL : ''}${ROCK[name]}\nvec3 bump_=vec3(0.),far_=vec3(0.);float open_=1.;`)
      .replace('#include <map_fragment>', `
  {vec3 p=vP,g=normalize(vN);float far=length(vViewPosition),near=1.-smoothstep(45.,${low ? '110.' : '190.'},far);vec3 b;
  ${what === 'land' ? `
   vec2 uv=(p.xz-box.xy)*box.zw;vec3 sat=texture2D(tCol,uv).rgb;vec4 mk=texture2D(tMask,uv);vec3 tn=texture2D(tNor,uv).xyz*2.-1.;float w8=smoothstep(70.,320.,far);g=normalize(mix(g,tn,w8));bump_=g;
   float steep=(1.-g.y)${name === 'aqaba' ? '*smoothstep(sea+22.,sea+55.,p.y)' : ''},r=clamp(max(mk.r*.9,smoothstep(.12,.3,steep)),0.,1.);r=smoothstep(${name === 'rum' ? '.5,.85' : '.25,.75'},r+(n3(p*.35)-.5)*.35*near);
   vec3 rk=rock(p,g,far);float l=dot(sat,vec3(.3,.5,.2));rk=mix(rk,sat*${name === 'rum' ? 'vec3(.86,.68,.56)' : 'vec3(.84,.64,.54)'},${name === 'rum' ? '.42*smoothstep(.5,.95,g.y)+.12' : '.5+.42*smoothstep(.35,.7,g.y)'});rk*=1.-.55*vD;rk*=.62+.9*l/${name === 'rum' ? '.46' : '.48'}*.42;
   vec4 a=near>0.&&r>.02?tri(tRock,p,g,${S.rock.toFixed(3)},b):vec4(.5);vec3 sd=texture2D(tSand,p.xz*${S.sand.toFixed(3)}).rgb,s2=texture2D(tSand,p.zx*${(S.sand * 0.31).toFixed(3)}).rgb;
   ${OWN.has(name) ? '' : name === 'rum' ? 'sat=mix(sat,vec3(dot(sat,vec3(.33)))*vec3(1.62,.82,.5),.38)*vec3(1.,.9,.82);' : 'sat=mix(sat,vec3(dot(sat,vec3(.33)))*vec3(1.16,.97,.84),.6)*vec3(.80,.74,.70);'}
   float sg=mix(1.,.45+(sd.b*.62+s2.b*.48),near);vec3 snd=sat*sg;
   ${name === 'rum' ? 'float rp=sin((p.x*.78+p.z*.42+n3(vec3(p.xz*.11,1.))*5.)*9.);float rw=near*near*smoothstep(.45,.7,n3(vec3(p.xz*.03,7.)))*(1.-smoothstep(12.,42.,far));snd*=1.+rp*.045*rw;' : ''}
   diffuseColor.rgb=mix(snd,rk*mix(1.,${name === 'rum' ? '.6+a.b*.78' : '.42+a.b*1.16'},near),r);open_=mix(.4,1.,mk.g)*(1.-.5*vD*r);
   float mid=smoothstep(${low ? '30.,90.' : '40.,150.'},far);if(mid>0.&&r>.02){vec3 b9;vec4 m1=tri(tRock,p+vec3(13.,5.,7.),g,${name === 'rum' ? '.0125' : '.02'},b9);vec3 b8;vec4 m2=tri(tRock,p,g,${name === 'rum' ? '.0041' : '.006'},b8);float m=m1.b*.55+m2.b*.55;diffuseColor.rgb*=mix(1.,.38+m*1.2,r*mid);far_=(b9*.75+b8*.55)*mid*r;}
   ${GREEN[name] ?? ''}${name === 'aqaba' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.62,smoothstep(.45,.0,p.y-sea)*step(-.05,p.y-sea));if(p.y<sea){float cr=smoothstep(.45,.62,n3(vec3(p.xz*.10,2.))*.6+n3(vec3(p.xz*.42,6.))*.4)*smoothstep(-690.,-610.,p.z)*(1.-smoothstep(-330.,-260.,p.z))*smoothstep(-16.,-9.,p.y-sea);vec3 co=mix(vec3(.10,.085,.05),mix(vec3(.30,.13,.10),vec3(.22,.20,.07),n3(vec3(p.xz*.8,9.))),n3(vec3(p.xz*2.1,4.)));diffuseColor.rgb=mix(vec3(.62,.58,.46),co,cr);}' : ''}${name === 'sea' ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15)))*vec3(1.08,1.,.90),diffuseColor.rgb,.66);' + SALT : ''}
   vec2 sb=(sd.rg*2.-1.)*.65+(s2.rg*2.-1.)*.5;vec3 nb=mix(vec3(sb.x,0.,-sb.y)*${S.sandy.toFixed(2)},b*${S.bump.toFixed(2)},r)*near;${name === 'rum' ? 'nb+=vec3(.78,0.,.42)*cos((p.x*.78+p.z*.42+n3(vec3(p.xz*.11,1.))*5.)*9.)*.16*rw*(1.-r);' : ''}
   ${name === 'sea' ? 'nb+=slt;' : ''}bump_=normalize(g+nb+far_);`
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
