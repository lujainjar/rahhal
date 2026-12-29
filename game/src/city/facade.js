// How a wall looks. One wall is just a flat rectangle; stone, windows, shutters, doors and shops are drawn on it
// here, with depth faked, so a whole city of detailed houses stays cheap.
import * as T from 'three';

// Invented shops: only the kind of shop, never a real name. [Arabic, English, sign colour, picture in tex/shops.webp]
const SIGNS = [
  ['مخبز', 'Bakery', '#8e2f25', 0], ['محمصة', 'Coffee roastery', '#234b3c', 1], ['فلافل', 'Falafel', '#24466b', 2], ['مكتبة', 'Books', '#5b3a22', 3],
  ['تحف شرقية', 'Antiques', '#7a5a1e', 4], ['حلويات', 'Sweets', '#7b2743', 5], ['خضار وفواكه', 'Fruit and vegetables', '#3c5a22', 6], ['سوبرماركت', 'Supermarket', '#a3121a', 6],
  ['صيدلية', 'Pharmacy', '#0f6a4a', 3], ['حلاق', 'Barber', '#1d2f55', 4], ['مطعم', 'Restaurant', '#96401c', 2], ['ملابس', 'Clothes', '#2b2b30', 4],
  ['عصير طازج', 'Fresh juice', '#b0561a', 6], ['خياط', 'Tailor', '#4a4f63', 3], ['مشاوي', 'Grill', '#5e1b16', 2], ['بهارات', 'Spices', '#80501a', 1],
];
function signs() {
  const k = document.createElement('canvas');
  k.width = 1024;
  k.height = 2048;
  const g = k.getContext('2d');
  SIGNS.forEach(([a, e, c], i) => {
    const y = i * 128;
    const look = ['plain', 'wood', 'plain', 'dark', 'white', 'plain', 'plain', 'white', 'white', 'dark', 'wood', 'dark', 'plain', 'white', 'wood', 'plain'][i];
    g.fillStyle = look === 'wood' ? '#5a3a22' : look === 'white' ? '#e9e6de' : look === 'dark' ? '#1f2022' : c;
    g.fillRect(0, y, 1024, 128);
    if (look === 'wood') for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(${k % 2 ? '20,10,4' : '150,100,60'},.16)`; g.fillRect(((k * 97) % 1024) - 100, y + ((k * 53) % 126), 260, 2); }
    if (look === 'wood') { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y + 42, 1024, 2); g.fillRect(0, y + 85, 1024, 2); }
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(0, y + 122, 1024, 6);
    g.shadowColor = look === 'white' ? 'transparent' : 'rgba(0,0,0,.6)'; g.shadowOffsetX = g.shadowOffsetY = 4; g.shadowBlur = 3;
    g.fillStyle = look === 'white' ? c : '#fff3da';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = '800 72px Tajawal,sans-serif';
    g.direction = 'rtl';
    g.fillText(a, 512, y + 48, 640);
    g.direction = 'ltr';
    g.font = '500 30px Tajawal,sans-serif';
    g.fillText(e, 512, y + 97, 640);
  });
  g.shadowColor = 'transparent';
  const t = new T.CanvasTexture(k);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// A trim sheet: one picture with four strips of carved stone, repeated along roof edges and floor lines of the whole city.
// Red: light and shade of the carving. Green: how high it stands out.
function trimSheet() {
  const W = 512, H = 256, R = 64, k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d'), im = g.createImageData(W, H), h = new Float32Array(W * H), S = Math.sin, P = Math.PI * 2, st = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const strips = [
    (u, v) => (v > 0.72 ? 0.9 + 0.1 * S(v * 40) : v > 0.6 ? 0.55 : v > 0.22 ? ((u * 8) % 1 < 0.58 ? 0.72 : 0.15) : 0.4 * st(0, 0.2, v)), // teeth under a ledge
    (u, v) => { const x = (u * 4) % 1, d = Math.hypot(x - 0.5, (v - 0.5) * 0.9), a = Math.atan2(v - 0.5, x - 0.5); return v < 0.1 || v > 0.9 ? 0.85 : 0.25 + 0.6 * st(0.02, -0.03, Math.abs(d - 0.3) - 0.04) + 0.55 * st(0.03, -0.03, d - 0.2 * (0.62 + 0.38 * Math.cos(a * 8))); }, // eight-pointed flowers in rings
    (u, v) => (v < 0.14 || v > 0.86 ? 0.8 : 0.3 + 0.55 * st(0.1, -0.02, Math.abs(((u * 6 + v) % 1) - 0.5) * 1.6 - 0.36) * (0.8 + 0.2 * S(v * P))), // twisted rope
    (u, v) => { const x = Math.abs(((u * 5) % 1) - 0.5); return v < 0.12 ? 0.8 : 0.2 + 0.65 * st(0.05, -0.02, Math.hypot(x, Math.max(0, v - 0.12)) - 0.42) - 0.4 * st(0.03, -0.03, Math.hypot(x, Math.max(0, v - 0.12)) - 0.28); }, // small arches
  ];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = strips[Math.floor(y / R)](x / W, 1 - ((y % R) + 0.5) / R);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, a = h[i], t = Math.max(Math.floor(y / R) * R, y - 3), l = h[t * W + ((x + W - 3) % W)], c = 0.62 + (a - l) * 0.55 + (a - 0.5) * 0.3; // light from the top left
    im.data.set([Math.max(0, Math.min(1, c)) * 255, Math.max(0, Math.min(1, a)) * 255, 0, 255], i * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new T.CanvasTexture(k); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
}

export function facadeMaterial(tex, low) {
  const U = {
    aD: { value: tex('wallA_d', 1) }, aN: { value: tex('wallA_n') },
    bD: { value: tex('wallB_d', 1) }, bN: { value: tex('wallB_n') },
    gD: { value: tex('wallG_d', 1) }, gN: { value: tex('wallG_n') },
    shD: { value: tex('shut_d', 1) }, shops: { value: tex('shops', 1) }, signT: { value: signs() }, trimT: { value: trimSheet() },
    night: { value: 0 },
  };
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9, metalness: 0 });
  m.userData.U = U;
  m.defines = { ...(low ? { LOWQ: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 fa, fb, fg; varying vec2 vA; flat varying vec2 vL; flat varying vec4 vB, vG; varying vec3 vWN, vWP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vA=fa.xy; vL=fa.zw; vB=fb; vG=fg; vWN=normal; vWP=(modelMatrix*vec4(position,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vA; flat varying vec2 vL; flat varying vec4 vB, vG; varying vec3 vWN, vWP;
float gAt(float u){return mix(vG.x,vG.y,clamp((u-vG.z)/max(vG.w-vG.z,.01),0.,1.));} // the ground at this wall, metres over the floor
uniform sampler2D aD,aN,bD,bN,gD,gN,shD,shops,signT,trimT; uniform float night;
vec3 fN, fEm; float fRough, fMetal;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float bx(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return max(d.x,d.y);}
// opening with a flat or a round top
float opening(vec2 p,vec2 c,vec2 h,float arch){float d=bx(p,c,h);if(arch>.5){float top=c.y+h.y-h.x;if(p.y>top)d=length(p-vec2(c.x,top))-h.x;}return d;}`)
      .replace('#include <map_fragment>', FRAG)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fEm;');
  };
  return m;
}
const FRAG = /* glsl */ `
{
  float u=vA.x, v=vA.y, len=max(vL.x,.1), top=vL.y, seed=vB.x, st=floor(vB.y+.5), shop=vB.z, plainW=step(.15,vB.y-floor(vB.y+.5))*step(vB.y,2.), floors=floor(vB.w+.5);
  vec3 N=normalize(vWN); if(!gl_FrontFacing)N=-N;
  vec3 Tn=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0.,0.)); if(!gl_FrontFacing)Tn=-Tn;
  vec3 V=normalize(cameraPosition-vWP);
  float vn=max(dot(V,N),.12);
  vec2 slip=vec2(dot(V,Tn),V.y)/vn;              // how far the view slides sideways per metre of depth
  float px=max(fwidth(u)+fwidth(v),.0008), aa=clamp(px*.8,.004,.5), far=smoothstep(.12,.45,px);
  // ---- the stone ----
  float r1=h1(vec3(seed*91.,3.,7.)), r2=h1(vec3(seed*57.,11.,2.)), r3=h1(vec3(seed*33.,5.,19.));
  vec2 su=vec2(u+seed*40.,v); vec3 col,nt; float sc;
  if(st==2.||(st==9.&&r1<.7)||(st<2.&&r1<.24)){sc=2.35;col=texture2D(gD,su/sc).rgb;nt=texture2D(gN,su/sc).xyz*2.-1.;}
  else if(st==3.||st==4.||(st<2.&&r1>.56)){sc=2.6;col=texture2D(bD,su/sc).rgb;nt=texture2D(bN,su/sc).xyz*2.-1.;
    float rw=floor(v/.33); vec2 bk=vec2(floor(u/.64+.5*mod(rw,2.)),rw), bf=fract(vec2(u/.64+.5*mod(rw,2.),v/.33)); vec2 jd=min(bf,1.-bf)*vec2(.64,.33); float jf=1.-smoothstep(.01,.05,px);
    col*=(.80+.26*h1(vec3(bk,seed*9.)))*vec3(.97,.95,.92); col*=1.-.38*jf*smoothstep(.007+px*.5,.004,min(jd.x,jd.y)); }
  else{sc=2.2;col=texture2D(aD,su/sc).rgb;nt=texture2D(aN,su/sc).xyz*2.-1.;}
  vec3 tint=mix(vec3(1.,.97,.9),vec3(.98,.9,.78),r2);
  if(r3>.86)tint=vec3(.96,.84,.76); if(r3<.2)tint=vec3(.97,.97,.95); if(st==4.)tint=vec3(.86,.86,.84);
  col*=tint*mix(.86,1.05,h1(vec3(seed*71.,1.,4.)));
  float big=h1(floor(vec3(u*.23+seed*9.,v*.09,seed*40.))); 
  col*=1.-.10*smoothstep(.0,1.,sin(u*1.7+seed*30.)*sin(u*.61+seed*11.))*smoothstep(-6.,0.,v-top);   // rain streaks from the roof edge
  { float age=.35+.65*r1, sx=u*2.6+seed*50.; float n1=h1(vec3(floor(sx),seed*9.,1.)), n2=h1(vec3(floor(sx)+1.,seed*9.,1.)); float st1=mix(n1,n2,smoothstep(0.,1.,fract(sx)));
    float run=smoothstep(.45,.95,st1)*smoothstep(-(2.+7.*st1),0.,v-top);
    col*=1.-.34*age*run; col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.02,1.,.95),.22+.3*age);        // grey dust over the yellow
    col*=1.-.16*age*smoothstep(.35,.8,h1(floor(vec3(u*.4+seed*3.,v*.35,seed*7.)))*.6+.4*sin(v*.8+u*.33)*.5); }
  // where the slope hides a floor, the wall is a base of big rough stones with a ledge on top, in steps down the street
  float gu=gAt(u), hg=gu<-90.?v:v-gu, baseTop=-1e3, nB=max(1.,floor(len/3.3+.5)), wB=len/nB, iB=clamp(floor(u/wB),0.,nB-1.), gHi=max(gAt(iB*wB+.05),gAt((iB+1.)*wB-.05)), gMid=gAt((iB+.5)*wB);
  if((st<4.||st==5.)&&gu>-90.){ baseTop=max(ceil((gHi-.55)/3.4),-20.)*3.4;
    if(shop<.5&&v<baseTop){ vec3 bs=texture2D(aD,su/2.9+.31).rgb; vec3 bn=texture2D(aN,su/2.9+.31).xyz*2.-1.; bs=mix(vec3(dot(bs,vec3(.33))),bs,.6)*vec3(.80,.77,.71)*(.9+.2*r1); col=bs; nt=bn*vec3(1.5,1.5,1.); 
      float ld=baseTop-v; col=mix(col,vec3(.74,.70,.61),smoothstep(.15+aa,.15,ld)*(1.-far)); col*=1.-.45*smoothstep(.24,.15,ld)*step(.15,ld)*(1.-far); } }
  col*=mix(.62,1.,smoothstep(-.1,1.5,hg));                                                          // dirt near the ground
  // sides and backs of many houses have no stone, only grey cement with patches
  if(plainW>.5){ float a1=h1(vec3(floor(v/3.4),floor(u/2.7),seed*13.)), nn=dot(col,vec3(.33)); col=mix(vec3(.50,.47,.43),vec3(.66,.61,.53),r2)*(.72+.5*nn)*(.94+.1*a1); col*=1.-.22*smoothstep(.05+px,.02,abs(mod(v,3.4)-.2))*(1.-far); nt.xy*=.25; }
  // stone of a second colour: bands at each floor, or blocks up the corners
  float r4=h1(vec3(seed*19.,7.,3.)), r5=h1(vec3(seed*77.,2.,9.));
  if(st<2.&&plainW<.5&&floors>1.){
    vec3 alt=r5<.34?vec3(.95,.80,.71):r5<.67?vec3(1.12,1.07,.98):vec3(.80,.72,.62);
    if(r4<.24){ float b1=smoothstep(.36+aa,.36,abs(mod(v,3.4)-.02)); col*=mix(vec3(1.),alt,b1*(1.-far*.4)); }
    else if(r4<.50){ float rw2=floor(v/.45), w2=.42+.24*mod(rw2,2.), cq=min(u,len-u); float k2=smoothstep(w2+aa,w2,cq); col*=mix(vec3(1.),alt,k2); float ln2=min(fract(v/.45),1.-fract(v/.45))*.45; col*=1.-.45*k2*smoothstep(.02+px*.5,.008,min(ln2,abs(cq-w2)))*(1.-far); }
  }
  nt.xy*=(st==2.||st==9.)?1.1:.8; nt.xy*=1.-far*.7;
  fRough=.9; fMetal=0.; fEm=vec3(0.);
  float H=3.4;
  if(st!=9.){
    // ---- where the openings are ----
    float f=floor(v/H), fv=v-f*H, n=max(1.,floor(len/3.3+.5)), bw=len/n, i=clamp(floor(u/bw),0.,n-1.), x=u-i*bw-bw*.5;
    float q=h1(vec3(seed*91.+i,f,3.)), qc=h1(vec3(seed*47.+i,2.,8.));
    vec2 p=vec2(x,fv); float roofline=top-(floors>1.?.9:.6);
    bool ok=st<8.&&v<roofline-.2&&v>-20.&&len>1.8;
    float shopHere=step(.5,shop)*step(abs(f),.1);
    vec2 c,h; float arch=0.,depth=.17; 
    if(st==2.){h=vec2(.5+.12*r2,.98);c=vec2(0.,1.72);arch=step(.25,r3);depth=.26;}
    else if(st==3.){h=vec2(bw*.5-.16,floors>9.?1.55:1.02);c=vec2(0.,floors>9.?1.72:1.75);depth=.1;}
    else if(st==5.||st==6.){h=vec2(.55,1.25);c=vec2(0.,1.8);arch=1.;depth=.3;}
    else if(st==4.){h=vec2(min(1.4,bw*.4),.4);c=vec2(0.,2.6);}
    else{h=vec2(.55+.3*r2+.12*step(.7,qc),.7);c=vec2(0.,1.62);
      if(qc<.36&&f>0.){h.y=1.12;c.y=1.2;}                         // door onto the balcony
      else if(qc>.88)h=vec2(.38,.42),c.y=1.95;                    // small bathroom window
      if(r3>.9)arch=1.;
      if(plainW>.5){h=vec2(.42,.5);c=vec2(0.,1.8);arch=0.;}
      else if(r5>.72&&qc>=.36&&qc<=.88&&f>0.)h.x=min(1.25,bw*.42);             // wide sitting-room windows
      if(r4>.5&&r4<.72&&n>2.5&&abs(i-floor(n*r2))<.5&&f>0.&&plainW<.5){h=vec2(.3,1.45);c=vec2(0.,1.72);arch=0.;} }   // tall narrow glass where the stairs are
    h.x=min(h.x,bw*.5-.18);
    bool door=f==0.&&shop<.5&&shop>-.5&&i==floor(n*.5)&&st!=3.&&plainW<.5&&(gMid<-90.||(gMid<.1&&gMid>-1.75));   // a door only where people can reach it
    if(ok&&door){h=vec2(.62,1.15);c=vec2(0.,1.15);arch=st==2.?1.:0.;}
    float hs=.5+.5*h1(vec3(seed*61.+i,4.,2.)), fk=h1(vec3(seed*83.+i,1.,6.));            // height of the sign board, kind of frame
    if(shopHere>.5){float ht=(3.24-hs)*.5;h=vec2(bw*.5-.16,ht);c=vec2(0.,ht+.03);depth=.55;arch=0.;}
    if(shopHere<.5&&gHi>-90.&&!door&&f*H+c.y-h.y<gHi+.14)ok=false;                       // nothing opens into the hill
    if(h.x<.2)ok=false;
    vec3 fc0=vec3(.1);
    if(ok){
      float d=opening(p,c,h,arch);
      float fade=1.-far;
      if(shopHere>.5&&fk>.3&&fv<3.36){                             // painted, wooden or metal frame round the shop
        float fd=smoothstep(-aa,aa,d)*step(abs(x),bw*.5-.02); fc0=fk<.5?vec3(.055,.057,.062):fk<.68?vec3(.17,.09,.045)*(.7+.6*h1(vec3(floor(u*9.),floor(v*.7),2.))):fk<.84?vec3(.62,.62,.6):vec3(.09,.12,.17);
        col=mix(col,fc0,fd); fRough=mix(fRough,.45,fd); nt.xy*=1.-fd;
      }
      // stone frame, sill and shadow line
      if(shopHere<.5&&st!=3.){
        float fr=smoothstep(.16+aa,.16,d)*step(0.,d);
        col=mix(col,col*1.12+.03,fr*.8*fade); nt.xy*=1.-fr*.8;
        float edge=smoothstep(.03,0.,abs(d-.16))*fade; col*=1.-.3*edge;
        float sill=smoothstep(aa,0.,bx(p,vec2(c.x,c.y-h.y-.05),vec2(h.x+.16,.05)))*step(.3,c.y-h.y);
        col=mix(col,vec3(.86,.82,.74),sill*fade);
        col*=1.-.42*smoothstep(.16,0.,(c.y-h.y-.1)-p.y)*step(p.y,c.y-h.y-.1)*step(abs(x),h.x+.16)*step(.3,c.y-h.y)*fade;
      }
      if(shopHere<.5&&st!=3.&&c.y-h.y>.3){                          // dark water marks under the ends of every sill
        float dn=(c.y-h.y-.1)-p.y, n1=h1(vec3(floor(x*9.),i+f*7.,seed*3.)), sd=smoothstep(.5,.0,abs(abs(x)-h.x-.02)); 
        col*=1.-(.12+.3*r1)*sd*(.35+.65*n1)*smoothstep(0.,.05,dn)*smoothstep(1.5*(.4+n1),0.,dn)*fade;
      }
      if(st<2.&&f>=0.&&shop<.5&&abs(i-floor(n*r2))<.5&&n>1.5){      // drain pipe
        float pd=abs(x-bw*.5+.2); float k=smoothstep(.055+aa,.055,pd)*fade; col*=1.-.35*smoothstep(.17,.05,pd-(slip.x>0.?.03:-.03))*fade; col=mix(col,vec3(.5,.48,.44)*(.7+.5*smoothstep(.05,-.03,x-bw*.5+.2)),k);
      }
      if(st<2.||st==3.){ float band=smoothstep(.02,0.,abs(fv-.14)-.1); col=mix(col,col*1.07,band*fade); col*=1.-.25*smoothstep(.03,0.,abs(fv-.03))*fade; }
      float inn=smoothstep(aa,-aa,d);
      if(inn>.001){
        // look into the hole: slide the point by the depth
        vec2 p2=p-slip*depth*fade; float d2=opening(p2,c,h,arch);
        vec3 wc; vec3 wn=N; float wr=.12, wm=0.; vec3 we=vec3(0.);
        if(d2>0.){ wc=(shopHere>.5&&fk>.3?fc0:col)*.62; wr=.95; }                         // the side of the hole
        else if(shopHere>.5){
          float kind=floor(h1(vec3(seed*13.+i,5.,1.))*16.), shut=max(step(.8,h1(vec3(seed*17.+i,9.,2.))),step(abs(kind-14.),.1));
          bool plain=kind>7.5&&(kind<9.5||abs(kind-11.)<.1||abs(kind-13.)<.1);       // no picture for these: a lit room behind glass
          vec2 w=(p2-c)/h*.5+.5; w.x=1.-w.x;
          if(shut>.5){vec3 s=texture2D(shD,p2/1.6).rgb;wc=s*mix(vec3(.42,.44,.44),vec3(.34,.24,.17),step(.45,qc));wr=.6;wm=.2;}
          else if(plain){
            // shelves of small boxes and bottles, or clothes on a rail
            bool cloth=kind>8.5; vec3 wall=cloth?vec3(.40,.34,.28):vec3(.60,.64,.62); vec3 g2=wall;
            if(cloth){ float w1=.13, ci=floor(p2.x/w1), cf=fract(p2.x/w1), r5=h1(vec3(ci,floor(p2.y/1.15),seed*31.)), yy=mod(p2.y,1.15), lo=.18+.3*r5;
              vec3 cc=mix(vec3(.10,.11,.15),vec3(.62,.56,.48),h1(vec3(ci,3.,seed*9.))); cc=mix(cc,vec3(.36,.10,.11),step(.86,r5)); cc=mix(cc,vec3(.12,.24,.22),step(r5,.12));
              float on=step(lo,yy)*step(yy,.98)*smoothstep(.0,.12,cf)*smoothstep(1.,.88,cf); g2=mix(wall,cc*(.7+.45*sin(cf*3.14)),on*fade); g2=mix(g2,vec3(.55),smoothstep(.015,.0,abs(yy-1.02))*fade); }
            else { float w1=.11, ci=floor(p2.x/w1), rw=floor(p2.y/.38), yy=fract(p2.y/.38), r5=h1(vec3(ci,rw,seed*31.));
              vec3 cc=mix(vec3(.78,.8,.79),vec3(.25,.42,.5),step(.72,r5)); cc=mix(cc,vec3(.62,.3,.22),step(.9,r5)); cc=mix(cc,vec3(.3,.5,.32),step(r5,.14));
              float on=step(.08,yy)*step(yy,.45+.4*h1(vec3(ci,rw,5.)))*step(.1,fract(p2.x/w1)); g2=mix(wall*.8,cc,on*fade); g2=mix(g2,vec3(.72),step(yy,.07)*fade); }
            g2*=.45+.55*smoothstep(0.,2.4,p2.y);
            wc=g2*.35;we=g2*(.2+night*.7);wr=.12;
            float bar=min(abs(abs(p2.x)-h.x+.05),abs(p2.x-h.x*.33)); float b=smoothstep(.03+aa,.03,bar); wc=mix(wc,vec3(.12),b*fade);we*=1.-b*fade;
          }
          else{
            float cell=kind<7.?kind:abs(kind-10.)<.1?2.:kind>14.5?1.:6.;
            vec2 uvc=(vec2(mod(cell,3.),2.-floor(cell/3.))+clamp(w,.02,.98))/3.;
            vec3 s=textureGrad(shops,uvc,dFdx(vec2(u,v))/h*.5/3.,dFdy(vec2(u,v))/h*.5/3.).rgb;
            wc=s*.55;we=s*(.38+night*.8);wr=.35;
            float bar=min(abs(abs(p2.x)-h.x+.05),min(abs(p2.x-h.x*.33),abs(p2.y-(c.y+h.y-.5)))); float b=smoothstep(.03+aa,.03,bar);
            wc=mix(wc,vec3(.12),b*fade);we*=1.-b*fade;
          }
        }else if(door){        // front door: painted iron
          vec3 dc=r1<.33?vec3(.09,.2,.15):r1<.66?vec3(.24,.13,.07):vec3(.12,.13,.15);
          float ln=smoothstep(.02+aa,.0,abs(abs(p2.x)-.02))+smoothstep(.03,.0,abs(bx(p2,vec2(sign(p2.x)*h.x*.5,1.1),vec2(h.x*.32,.7))));
          wc=dc*(1.+.6*clamp(ln,0.,1.)); wr=.45; wm=.3;
        }else{
          float cl=h1(vec3(seed*5.+i,f,12.)), roll=(st<2.)?(cl<.5?0.:cl<.8?(cl-.5)*2.6:.96):0.;
          float bottom=c.y-h.y, y01=(p2.y-bottom)/(2.*h.y);
          if(y01>1.-roll){                                         // rolled shutter (abjour)
            float s=fract(p2.y/.055); wc=mix(vec3(.80,.77,.68),vec3(.62,.60,.55),r2)*(.82+.18*smoothstep(0.,.35,s)*fade); wr=.55;
          }else{
            // glass: dark room, a curtain, the sky in it
            float cur=h1(vec3(seed*23.+i,f,6.)); vec3 room=vec3(.035,.042,.05);
            if(cur>.45&&st!=3.){float cw=smoothstep(.0,.02,abs(p2.x)-h.x*(1.-(cur-.35))); room=mix(room,mix(vec3(.5,.46,.38),vec3(.32,.18,.15),step(.8,cur))*.55*(.8+.2*sin(p2.x*46.)),cw);}
            wc=st==3.?vec3(.16,.24,.29):room; wr=.07; wm=st==3.?.75:.42; if(st!=3.)wc+=vec3(.10,.12,.14)*.6;
            float lit=step(1.-night*.42,h1(vec3(seed*29.+i,f,15.))); we=lit*mix(vec3(1.,.66,.33),vec3(.95,.88,.74),step(.72,h1(vec3(seed*3.+i,f,8.))))*night*(.55+.6*h1(vec3(seed+i,f,4.)))*(.75+.25*wc.r*4.);
            // frames
            float b=min(-d2,(st==3.)?abs(mod(p2.x+h.x,1.1)-.55):abs(p2.x)); 
            float fb=smoothstep(.035+aa,.035,b);
            if(st==2.){fb=max(fb,smoothstep(.02+aa,.02,abs(p2.y-c.y-.25)));}
            vec3 fc=st==2.?mix(vec3(.86,.84,.78),vec3(.13,.24,.2),step(.6,r1)):st==3.?vec3(.25):mix(vec3(.82),vec3(.2,.17,.15),step(.55,r2));
            wc=mix(wc,fc,fb*fade); wm*=1.-fb*fade; wr=mix(wr,.5,fb*fade);
          }
          wc*=mix(1.,.55,smoothstep(.22,0.,c.y+h.y-p2.y)*fade);     // shade under the top edge
          // wooden shutters folded open beside old windows
        }
        col=mix(col,wc,inn); fRough=mix(fRough,wr,inn); fMetal=mix(0.,wm,inn); fEm=we*inn; nt.xy*=1.-inn;
      }
      if(st==2.&&f>=0.&&r2>.35&&shopHere<.5&&ok&&!door){   // open wooden shutters
        float ds=bx(vec2(abs(x),fv),vec2(h.x+.36,c.y-.05),vec2(.24,h.y-.1)); float k=smoothstep(aa,-aa,ds)*step(h.x+.62,bw*.5);
        vec3 sc2=r1<.25?vec3(.13,.24,.2):r1<.5?vec3(.2,.13,.09):vec3(.85,.83,.76); col=mix(col,sc2*mix(.92,.75+.25*step(.3,fract(fv/.09)),1.-smoothstep(.006,.025,px)),k*fade); nt.xy*=1.-k;
      }
      if(shopHere>.5){                                             // the sign over the shop
        float y0=3.32-hs; float sb=bx(p,vec2(0.,y0+hs*.5),vec2(bw*.5-.06,hs*.5)); float k=smoothstep(aa,-aa,sb);
        float kind=floor(h1(vec3(seed*13.+i,5.,1.))*16.);
        vec2 w=vec2((bw*.5-.1-x)/(bw-.2),(p.y-y0)/hs); w=clamp(w,.01,.99);
        // keep the letters' shape: fit the 8:1 picture to the board
        float asp=(bw-.2)/hs/8.; w.x=(w.x-.5)*max(asp,.62)/max(1.,1.)+.5; 
        vec2 uvs=vec2(clamp(w.x,.004,.996),1.-(kind+1.-w.y)/16.);
        vec3 s=textureGrad(signT,uvs,dFdx(vec2(x/(bw-.2),fv/hs/16.)),dFdy(vec2(x/(bw-.2),fv/hs/16.))).rgb;
        col=mix(col,s,k); fRough=mix(fRough,.4,k); fEm+=s*k*(.12+night*.7); nt.xy*=1.-k;
      }
    }
    // carved stone from the trim sheet: under the roof edge, and on some houses along a floor line
    if((st<3.||st==5.)&&plainW<.5&&floors>1.&&len>1.5){
      float tk=h1(vec3(seed*37.,8.,2.)), th=.42, y1=top-(floors>1.5?.95:.6), ty=(v-(y1-th))/th; bool on=tk>.45||st==5.;
      if(ty<0.||ty>1.){ th=.3; ty=(v-floor(v/3.4+.5)*3.4+.42)/th; on=tk>.72&&v>(shop>.5?4.5:2.)&&v<y1-1.; }
      if(on&&ty>0.&&ty<1.&&far<.99){
        float rw=floor(h1(vec3(seed*51.,3.,6.))*3.999); vec2 tu=vec2(u*(th>.4?.55:.8),1.-(rw+1.-clamp(ty,.03,.97))/4.);
        vec2 tr=textureGrad(trimT,tu,dFdx(vec2(u,v))*.6,dFdy(vec2(u,v))*.6).rg; float ed=smoothstep(0.,.04,ty)*smoothstep(1.,.96,ty);
        vec3 stone=mix(col,vec3(.70,.65,.56)*mix(.86,1.05,h1(vec3(seed*71.,1.,4.))),.55); col=mix(col,stone*(.35+1.05*tr.r),ed*(1.-far)); nt.xy*=.3;
      }
      col*=1.-.3*step(ty,0.)*smoothstep(-.5,0.,ty)*(on?1.:0.)*(1.-far);
    }
    // parapet cap
    if(st!=8.||len>1.7){float cap=smoothstep(.16+aa,.16,top-v); col=mix(col,vec3(.84,.79,.70),cap*.8); col*=1.-.4*smoothstep(.07,0.,abs(top-v-.2))*(1.-far);}
  }else{ float cap=smoothstep(.1,.09,top-v); col=mix(col,vec3(.8,.76,.68),cap); }
  fEm+=col*vec3(1.,.6,.3)*night*.75*exp(-max(hg,0.)/3.2)*step(.99,1.-fMetal)*(.5+.5*sin(u*.22+seed*20.));
  nt=normalize(vec3(nt.xy,max(nt.z,.2)));
  fN=abs(N.y)>.5?N:normalize(Tn*nt.x+vec3(0.,1.,0.)*nt.y+N*nt.z);
  diffuseColor.rgb=col;
}`;

/* ---------- streets, pavements, roofs, ground ---------- */
const world = `varying vec3 vWP;`;
// how strong the street lamps are (0 by day)
export const lampLight = { value: 0 };
const AMT = { cityroad: 1.05, citypaint: 0.9, citypave: 1, cityground: 0.22 };
function planar(m, uniforms, varys, vert, frag, key) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { lampN: lampLight });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${world}${varys.replace(/varying/g, 'varying')}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;${vert}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${world}${varys.replace(/attribute[^;]*;/g, '')}
vec3 fN;float fRough;uniform float lampN;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(vec3(i,1.)),h1(vec3(i+vec2(1,0),1.)),f.x),mix(h1(vec3(i+vec2(0,1),1.)),h1(vec3(i+1.,1.)),f.x),f.y);}
${Object.keys(uniforms).map((k) => `uniform sampler2D ${k};`).join('')}`)
      .replace('#include <map_fragment>', frag)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      // pools of warm lamp light along the streets
      .replace('#include <emissivemap_fragment>', AMT[key] ? `if(lampN>0.){float lp=no(vWP.xz*.075+3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.6,.29)*lampN*${AMT[key].toFixed(2)}*(.16+1.5*lp*lp)*(1.+${key === 'cityground' ? '-.7' : '2.6'}*smoothstep(250.,2200.,distance(cameraPosition,vWP)));}` : '')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fN,0.)).xyz);');
  };
  m.customProgramCacheKey = () => key;
  return m;
}
export function surfaceMaterials(tex) {
  const cobD = tex('road_d', 1), cobN = tex('road_n'), walkD = tex('walk_d', 1), walkN = tex('walk_n'), soil = tex('plaster_d', 1), soilN = tex('plaster_n');
  const std = (o) => new T.MeshStandardMaterial({ roughness: 0.95, ...o });
  // the street. r.x: metres from the kerb (below 0 on the street), r.y: cobbles, r.z: 0 street, 7 path, 9 steps
  const road = planar(std({}), { cobD: { value: cobD }, cobN: { value: cobN }, asD: { value: tex('asphalt_d', 1) }, asN: { value: tex('asphalt_n') }, stD: { value: walkD } },
    'attribute vec4 r;varying vec4 vR;varying vec3 vNN;', 'vR=r;vNN=normal;', `
{ vec2 p=vWP.xz; float px=length(fwidth(p)); vec3 c,n; vec3 N=normalize(vNN); if(!gl_FrontFacing)N=-N; if(N.y<0.)N=-N; fRough=.92;
  if(vR.z>8.){c=texture2D(stD,vec2(vR.x,vR.y)/2.).rgb*1.2;n=vec3(0.,0.,1.);float e=fract(vR.y/.34);c*=mix(1.,.45+.55*smoothstep(.0,.2,e),1.-smoothstep(.02,.15,px));}
  else if(vR.z>6.){c=texture2D(stD,p/2.).rgb*1.05;n=vec3(0.,0.,1.);c*=.85+.3*no(p*.6);}
  else{
    float e=-vR.x, big=no(p*.045), mid=no(p*.35), fine=no(p*2.3);
    vec3 a=texture2D(asD,p/3.2).rgb, a2=texture2D(asD,p.yx/7.3+.37).rgb; a=mix(a,a2,.45);
    n=texture2D(asN,p/3.2).xyz*2.-1.;
    float l=dot(a,vec3(.33)); a=mix(vec3(l),a,.35)*vec3(.62,.615,.62);                                 // grey, not brown
    a*=.82+.22*big+.16*mid;
    vec2 pc=floor(p/vec2(6.,4.)); float isP=step(.86,h1(vec3(pc,5.))); vec2 f=fract(p/vec2(6.,4.));   // mended pieces
    vec2 ed=min(f,1.-f)*vec2(6.,4.); float pd=min(ed.x-1.1,ed.y-.8)+(fine-.5)*.12;
    a=mix(a,a*.84,isP*smoothstep(0.,.04+px,pd)); a*=1.-.25*isP*smoothstep(.05+px,0.,abs(pd));
    a*=1.-.28*smoothstep(.62,.8,no(p*.8+7.))*smoothstep(.4,.7,fine);                                   // oil spots
    a*=1.-.33*smoothstep(.55,.0,e)*(.6+.4*mid);                                                       // dirt in the gutter
    vec2 mc=floor(p/23.); vec2 mp=(mc+.3+.4*vec2(h1(vec3(mc,1.)),h1(vec3(mc,2.))))*23.; float md=length(p-mp);
    float man=smoothstep(.34+px,.34,md)*step(1.2,e); a=mix(a,vec3(.075)*(.7+.6*step(.5,fract(md*14.))),man); a*=1.-.4*smoothstep(.05+px,.0,abs(md-.38))*step(1.2,e);
    vec3 cb=texture2D(cobD,p/2.4).rgb*.92,nb=texture2D(cobN,p/2.4).xyz*2.-1.; float cob=step(.5,vR.y);
    c=mix(a,cb*(.86+.25*big),cob); n=mix(n,nb,cob); n.xy*=1.-man*.8; fRough=mix(.92,.6,man);
  }
  n.xy*=.8*(1.-smoothstep(.05,.3,px));
  fN=normalize(N+vec3(n.x,0.,n.y)); diffuseColor.rgb=c; }`, 'cityroad');
  road.side = T.DoubleSide;
  // painted lines. r.z: 0 line, 1 dashed, 2 zebra, 3 speed bump
  const paint = planar(std({ transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false, side: T.DoubleSide }), {}, 'attribute vec4 r;varying vec4 vR;varying vec3 vNN;', 'vR=r;vNN=normal;', `
{ vec2 p=vWP.xz; float px=clamp(length(fwidth(p)),.001,1.),al=1.; vec3 c=vec3(.74,.73,.69); fRough=.8;
  float wear=smoothstep(.18,.5,no(p*5.)*.55+no(p*19.)*.45);
  if(vR.z>2.5){c=fract(vR.x/1.)<.5?vec3(.78,.55,.07):vec3(.06);c*=.8+.3*no(p*8.);al=.95;}
  else if(vR.z>1.5){al=smoothstep(.25+px*.5,.25-px*.5,abs(fract(vR.x/1.)-.5));}
  else if(vR.z>.5)al=step(fract(vR.y/9.),.36);
  al*=.35+.6*wear; diffuseColor=vec4(c,al); fN=normalize(vNN); }`, 'citypaint');
  const pave = planar(std({ side: T.DoubleSide }), { walkD: { value: walkD }, walkN: { value: walkN } }, 'attribute vec4 r;varying vec4 vR;attribute float ao;varying float vAO;', 'vR=r;vAO=ao;', `
{ vec2 p=vWP.xz; float k=vR.z; vec3 c,n=vec3(0.,0.,1.); fRough=.92; vec3 N=normalize(cross(dFdx(vWP),dFdy(vWP)));
  if(k<.5){c=texture2D(walkD,p/2.).rgb*vec3(1.12,1.08,1.);n=texture2D(walkN,p/2.).xyz*2.-1.;if(N.y<0.)N=-N;
    float kb=smoothstep(.02,0.,vR.x-.24);c=mix(c,vec3(.40,.39,.37)*(.75+.45*no(p*6.)),kb);n.xy*=1.-kb;c*=1.-.35*smoothstep(.02,0.,abs(vR.x-.24)-.008);c*=.86+.28*no(p*.5);
    if(vR.w>.5)c=mix(c,(fract(vR.y/2.)<.5?vec3(.75):vec3(.07)),kb*.85);}
  else if(k<1.5){c=vec3(.40,.39,.37)*(.7+.45*no(vWP.xz*5.));if(vR.w>.5)c=fract(vR.y/2.)<.5?vec3(.72):vec3(.06);}
  else c=vec3(.5,.45,.36);
  if(dot(N,cameraPosition-vWP)<0.)N=-N;
  fN=normalize(N+(k<.5?vec3(n.x,0.,n.y)*.8:vec3(0.)));diffuseColor.rgb=c*vAO; }`, 'citypave');
  const roof = planar(std({ side: T.DoubleSide }), { soil: { value: soil } }, 'attribute vec4 r;varying vec4 vR;', 'vR=r;', `
{ vec2 p=vWP.xz; vec3 c=texture2D(soil,p/4.).rgb; c*=vR.w>.5?vec3(.5,.52,.55):mix(vec3(.72,.68,.6),vec3(.55,.54,.52),fract(vR.z*7.)); c*=.75+.45*no(p*.35+vR.z*9.); fRough=.95; fN=vec3(0.,1.,0.); diffuseColor.rgb=c; }`, 'cityroof');
  // land. kind: grass, paved yard, sports pitch, car park
  const ground = planar(std({}), { soil: { value: soil }, soilN: { value: soilN }, stD: { value: walkD } }, 'attribute vec4 kind;varying vec4 vK;varying vec3 vNN;attribute float ao;varying float vAO;', 'vK=kind;vNN=normal;vAO=ao;', `
{ vec2 p=vWP.xz; float px=length(fwidth(p)); vec3 c=texture2D(soil,p/5.).rgb,s2=texture2D(soil,p.yx/1.3).rgb,n=texture2D(soilN,p/2.6).xyz*2.-1.; float a=no(p*.07),b=no(p*.9),d=no(p*5.),e=no(p*.021),g=no(p*17.);
  float near=1.-smoothstep(.02,.12,px);
  vec3 dirt=c*(.75+.5*s2.r)*mix(vec3(.43,.385,.32),vec3(.54,.50,.44),a); dirt*=1.-.35*smoothstep(.6,.75,no(p*7.))*near;                       // stones
  vec3 grass=mix(vec3(.085,.095,.042),vec3(.19,.172,.088),b*.6+d*.4)*(.65+.7*mix(.5,g,near));
  float weeds=smoothstep(.5,.7,e*.45+b*.3+d*.25+.06); dirt=mix(dirt,grass*1.15,weeds*.75);
  float w=(b-.5)*.25,gr=smoothstep(.45,.55,vK.x+w); if(vK.x<.7)grass=mix(grass,dirt,.45);
  c=mix(dirt,grass,gr);
  // yards round the houses: old concrete in big slabs, some of them tiled
  vec2 sl=abs(fract(p/3.4)-.5)*3.4; float joint=smoothstep(1.67-px,1.69,max(sl.x,sl.y));
  vec3 con=texture2D(soil,p/2.7).rgb*vec3(.55,.54,.515)*(.78+.3*no(p*.3)+.16*b); con*=1.-.13*joint*step(.35,no(floor(p/3.4)*.9)); con=mix(con,texture2D(stD,p/2.).rgb*.95,step(.55,no(floor(p/26.)*3.7)));
  con=mix(con,dirt,.55*smoothstep(.6,.8,no(p*.23+3.)));
  con=mix(con,texture2D(stD,p/2.).rgb*(.9+.25*no(p*.4)),smoothstep(1.2,1.5,vK.y));                      // a paved square
  c=mix(c,con,smoothstep(.42,.5,vK.y+(d-.5)*.16)*(1.-gr));
  c=mix(c,mix(vec3(.055,.12,.05),vec3(.085,.15,.065),d),smoothstep(.48,.5,vK.z)); c=mix(c,vec3(.13,.13,.135)*(.8+.4*b),smoothstep(.48,.5,vK.w));
  fRough=.97; fN=normalize(vNN+vec3(n.x,0.,n.y)*.4); diffuseColor.rgb=c*vAO; }`, 'cityground');
  return { road, paint, pave, roof, ground };
}

// old cut stone for ruins and mosques, laid from three sides; vertex colour gives the shade
export function stoneMaterial(tex, name = 'wallG', scale = 2.4) {
  return planar(new T.MeshStandardMaterial({ roughness: 0.95, vertexColors: true, side: T.DoubleSide }), { stD: { value: tex(name + '_d', 1) }, stN: { value: tex(name + '_n') } }, 'varying vec3 vNN;', 'vNN=normal;', `
{ vec3 N=normalize(vNN),a=abs(N); vec2 q=a.y>.7?vWP.xz:a.x>a.z?vWP.zy:vWP.xy; q/=${scale.toFixed(2)};
  vec3 c=texture2D(stD,q).rgb,n=texture2D(stN,q).xyz*2.-1.; if(!gl_FrontFacing)N=-N; fRough=.93;
  c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*1.12;c*=.84+.3*no(vWP.xz*.8+vWP.y); vec3 U=a.y>.7?vec3(1.,0.,0.):a.x>a.z?vec3(0.,0.,1.):vec3(1.,0.,0.),W=a.y>.7?vec3(0.,0.,1.):vec3(0.,1.,0.);
  fN=normalize(N+(U*n.x+W*n.y)*.6); diffuseColor.rgb=c; }`, 'stone' + name);
}
