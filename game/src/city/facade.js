// How a wall looks. One wall is just a flat rectangle; stone, windows, shutters, doors and shops are drawn on it
// here, with depth faked, so a whole city of detailed houses stays cheap.
import * as T from 'three';
import { PICK } from './openings.js';
import { oldLook } from './oldlook.js';

// Invented shops: only the kind of shop, never a real name. [Arabic, English, sign colour, picture in tex/shops.webp]
const SIGNS = [
  ['مخبز', 'Bakery', '#8e2f25', 0], ['محمصة', 'Coffee roastery', '#234b3c', 1], ['فلافل', 'Falafel', '#24466b', 2], ['مكتبة', 'Books', '#5b3a22', 3],
  ['تحف شرقية', 'Antiques', '#7a5a1e', 4], ['حلويات', 'Sweets', '#7b2743', 5], ['خضار وفواكه', 'Fruit and vegetables', '#3c5a22', 6], ['سوبرماركت', 'Supermarket', '#a3121a', 6],
  ['صيدلية', 'Pharmacy', '#0f6a4a', 3], ['حلاق', 'Barber', '#1d2f55', 4], ['مطعم', 'Restaurant', '#96401c', 2], ['ملابس', 'Clothes', '#2b2b30', 4],
  ['عصير طازج', 'Fresh juice', '#b0561a', 6], ['خياط', 'Tailor', '#4a4f63', 3], ['مشاوي', 'Grill', '#5e1b16', 2], ['بهارات', 'Spices', '#80501a', 1],
  // from here on only for the walk-in shops, see facade-kinds.js
  ['مقهى', 'Café', '#1f2a2c', 1], ['ملحمة', 'Butcher', '#7a1d1d', 2], ['أحذية', 'Shoes', '#3b2a4a', 4], ['مجوهرات', 'Jewellery', '#6b4d12', 4], ['نظارات', 'Optics', '#14506b', 4], ['عطور', 'Perfumes', '#4a2345', 4],
  ['موبايلات', 'Phones', '#123a7a', 4], ['عدد ودهانات', 'Hardware and paint', '#8a4b12', 4], ['صالون سيدات', 'Beauty salon', '#7d2f55', 4], ['مصبغة', 'Laundry', '#0f5f86', 4], ['شاي', 'Tea', '#7d2a1e', 4], ['', '', '#2b2b30', 4], ['معرض سيارات', 'Cars', '#16324f', 4],
];
function signs(low) {
  const k = document.createElement('canvas');
  const z = low ? 0.5 : 1; // a phone gets half the size: 6 MB instead of 22
  k.width = 1024 * z;
  k.height = 4096 * z; // 32 signs
  const g = k.getContext('2d'); g.scale(z, z);
  // how real shop signs are made: printed plastic, a light box, wood with metal letters, or letters on a dark plate
  const LOOK = ['print', 'wood', 'print', 'plate', 'plate', 'print', 'print', 'box', 'box', 'plate', 'wood', 'plate', 'print', 'box', 'wood', 'plate', 'plate', 'print', 'plate', 'plate', 'box', 'plate', 'box', 'print', 'box', 'box', 'wood'];
  SIGNS.forEach(([a, e, c], i) => {
    const y = i * 128, look = LOOK[i], base = look === 'wood' ? '#3b2617' : look === 'box' ? '#dcd8cc' : look === 'plate' ? '#1b1c1e' : c;
    g.save(); g.beginPath(); g.rect(0, y, 1024, 128); g.clip();
    g.fillStyle = base; g.fillRect(0, y, 1024, 128);
    if (look === 'wood') { // boards with grain
      for (let k = 0; k < 420; k++) { g.fillStyle = `rgba(${k % 2 ? '14,8,4' : '128,86,52'},.13)`; g.fillRect(((k * 97) % 1124) - 100, y + ((k * 53) % 127), 120 + ((k * 31) % 260), 1); }
      for (const b of [32, 64, 96]) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, y + b, 1024, 2); g.fillStyle = 'rgba(255,220,180,.1)'; g.fillRect(0, y + b + 2, 1024, 1); }
    } else { // sheets joined together, paler in the middle where the sun gets it
      const s = g.createLinearGradient(0, y, 0, y + 128); s.addColorStop(0, 'rgba(255,255,255,.12)'); s.addColorStop(0.5, 'rgba(255,255,255,.03)'); s.addColorStop(1, 'rgba(0,0,0,.24)'); g.fillStyle = s; g.fillRect(0, y, 1024, 128);
      g.fillStyle = 'rgba(0,0,0,.22)'; for (const x of [256, 768]) g.fillRect(x, y, 2, 128);
    }
    if (look === 'print') { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y + 98, 1024, 30); g.fillStyle = 'rgba(255,240,214,.75)'; g.fillRect(0, y + 96, 1024, 2); }
    if (look === 'box') { g.fillStyle = c; g.fillRect(0, y + 112, 1024, 16); }
    // rain runs down from the top edge, and rust from the screws
    for (let k = 0; k < 46; k++) { const x = (k * 211) % 1024, h = 18 + ((k * 37) % 90), s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(38,30,20,.2)'); s.addColorStop(1, 'rgba(38,30,20,0)'); g.fillStyle = s; g.fillRect(x, y, 2 + (k % 7), h); }
    const ink = look === 'box' ? c : look === 'wood' ? '#d9bd86' : look === 'plate' ? '#e2ddcf' : '#f4ead6';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    const put = (t, f, x, yy, rtl) => { g.font = f; g.direction = rtl ? 'rtl' : 'ltr'; if (look !== 'print' && look !== 'box') { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(t, x + 3, yy + 4, 560); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(t, x + 1, yy + 2, 560); } g.fillStyle = ink; g.fillText(t, x, yy, 560); };
    put(a, '800 58px Tajawal,sans-serif', 512, y + 46, true);
    put(e, '500 22px Tajawal,sans-serif', 512, y + (look === 'print' ? 114 : 92), false);
    g.restore();
  });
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

// sunlit stone and paving light the shady side of a street, so shade in Amman is warm grey, not blue
export const BOUNCE = 'reflectedLight.indirectDiffuse*=vec3(1.06,1.,.89);';
export function facadeMaterial(tex, low) {
  const U = {
    aD: { value: tex('wallA_d', 1) }, aN: { value: tex('wallA_n') },
    bD: { value: tex('wallB_d', 1) }, bN: { value: tex('wallB_n') },
    gD: { value: tex('wallG_d', 1) }, gN: { value: tex('wallG_n') },
    shD: { value: tex('shut_d', 1) }, shops: { value: tex('shops', 1) }, signT: { value: signs(low) }, trimT: { value: trimSheet() },
    night: { value: 0 }, footY: { value: 0 }, opened: { value: new Float32Array(12).fill(-1) }, // the walk-in shops that are really there now
  };
  const real = !low && !oldLook; // real reflections, see mirror.js
  if (real) Object.assign(U, { cubeA: { value: null }, cubeB: { value: null }, atA: { value: new T.Vector4() }, atB: { value: new T.Vector4() }, fade: { value: 1 } });
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9, metalness: 0 });
  m.userData.U = U;
  m.defines = { ...(low ? { LOWQ: 1 } : {}), ...(real ? { MIRROR: 1 } : {}), ...(oldLook ? { AGE: '1.', HEAD: '.55', HEADH: '.22', NOQ: 'true' } : { NEWLOOK: 1, AGE: '.42', HEAD: '.32', HEADH: '.42', NOQ: 'r5>.72' }) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 fa, fb, fg; uniform float opened[12]; varying vec2 vA; flat varying vec2 vL; flat varying vec4 vB, vG; varying vec3 vWN, vWP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vA=fa.xy; vL=fa.zw; vB=fb; vG=fg; vWN=normal; vWP=(modelMatrix*vec4(position,1.)).xyz;
if(fb.z>1.5){float key=floor((fb.z-1.5)/100.)*100.;for(int i=0;i<12;i++)if(abs(opened[i]-key)<.5)transformed=vec3(0.,-999.,0.);}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vA; flat varying vec2 vL; flat varying vec4 vB, vG; varying vec3 vWN, vWP;
float gAt(float u){return mix(vG.x,vG.y,clamp((u-vG.z)/max(vG.w-vG.z,.01),0.,1.));} // the ground at this wall, metres over the floor
uniform sampler2D aD,aN,bD,bN,gD,gN,shD,shops,signT,trimT; uniform float night;
vec3 fN, fEm; float fRough, fMetal, fSpec;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
${PICK}
float bx(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return max(d.x,d.y);}
// what the street behind you looks like in a window: dark house fronts with windows up to a broken line of roofs, sky above. a: how much is sky
// up: how many floors above the street; the roofs opposite end around the fourth floor, so higher windows show the sky
#ifdef MIRROR
uniform samplerCube cubeA,cubeB; uniform vec4 atA,atB; uniform float fade;
// the ray from the glass meets a ball round the place where the cube was drawn, so the picture slides as you walk
vec3 slide(vec3 R,vec3 c){vec3 o=vWP-c;float r=max(15.,length(o)*1.15+4.),b=dot(o,R),k=sqrt(max(b*b-dot(o,o)+r*r,0.))-b;return o+R*k;}
#endif
vec4 mirrorOf(vec3 R,vec2 at,float up){
  float az=atan(R.x,R.z)*4.+at.x*.02,c=floor(az),e=.16+.34*h1(vec3(c,3.,5.))-.09*max(up,0.),y=R.y/max(length(R.xz),.05),sky=smoothstep(e-.012,e+.012,y);
  vec3 w=mix(vec3(.30,.26,.20),vec3(.42,.37,.29),h1(vec3(c,7.,2.))); vec2 g=fract(vec2(az*5.,y*16.)); w*=1.-.55*step(.3,g.x)*step(g.x,.7)*step(.25,g.y)*step(g.y,.75)*step(.04,y); w=mix(vec3(.13,.125,.12),w,smoothstep(-.05,.0,y));
#ifdef MIRROR
  float near=(1.-smoothstep(70.,140.,distance(vWP,atB.xyz)))*atB.w;
  if(near>0.){vec3 q=min(textureCube(cubeB,slide(R,atB.xyz)).rgb,vec3(5.));if(fade<1.&&atA.w>.5)q=mix(min(textureCube(cubeA,slide(R,atA.xyz)).rgb,vec3(5.)),q,fade);w=mix(w,q/(1.5*(1.-night*.93)),near);sky*=1.-near;}
#endif
  return vec4(w,sky);}
// opening with a flat or a round top
float opening(vec2 p,vec2 c,vec2 h,float arch){float d=bx(p,c,h);if(arch>.5){float top=c.y+h.y-h.x;if(p.y>top)d=length(p-vec2(c.x,top))-h.x;}return d;}`)
      .replace('#include <map_fragment>', FRAG)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fMetal;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fN,0.)).xyz);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(fSpec>=0.)material.specularColor=vec3(fSpec);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${BOUNCE}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fEm;');
  };
  return m;
}
const FRAG = /* glsl */ `
{
  float u=vA.x, v=vA.y, len=max(vL.x,.1), top=vL.y, seed=vB.x, st=floor(vB.y+.5), room=step(1.5,vB.z), sign1=mod(floor(vB.z+.5)-2.,100.), shop=room>.5&&sign1>26.5?0.:vB.z, plainW=step(.15,vB.y-floor(vB.y+.5))*step(vB.y,2.), floors=floor(vB.w+.5);
  vec3 N=normalize(vWN); if(!gl_FrontFacing)N=-N;
  vec3 Tn=normalize(vec3(-N.z,0.,N.x)+vec3(1e-5,0.,0.)); if(!gl_FrontFacing)Tn=-Tn;
  vec3 V=normalize(cameraPosition-vWP);
  float vn=max(dot(V,N),.12);
  vec2 slip=vec2(dot(V,Tn),V.y)/vn;              // how far the view slides sideways per metre of depth
  float px=max(fwidth(u)+fwidth(v),.0008), aa=clamp(px*.8,.004,.5), far=smoothstep(.12,.45,px);
  // ---- the stone ----
  float r1=pick(seed,0.,1.), r2=pick(seed,0.,2.), r3=pick(seed,0.,3.); fSpec=-1.;
  vec2 su=vec2(u+seed*40.,v); vec3 col,nt; float sc;
  if(st==2.||(st==9.&&r1<.7)||(st<2.&&r1<.24)){sc=2.35;col=texture2D(gD,su/sc).rgb;nt=texture2D(gN,su/sc).xyz*2.-1.;}
  else if(st==3.||st==4.||(st<2.&&r1>.56)){sc=2.6;col=texture2D(bD,su/sc).rgb;nt=texture2D(bN,su/sc).xyz*2.-1.;
    float rw=floor(v/.33); vec2 bk=vec2(floor(u/.64+.5*mod(rw,2.)),rw), bf=fract(vec2(u/.64+.5*mod(rw,2.),v/.33)); vec2 jd=min(bf,1.-bf)*vec2(.64,.33); float jf=1.-smoothstep(.01,.05,px);
    col*=.92+.12*h1(vec3(bk,seed*9.)); col*=1.-.38*jf*smoothstep(.007+px*.5,.004,min(jd.x,jd.y)); }
  else{sc=2.2;col=texture2D(aD,su/sc).rgb;nt=texture2D(aN,su/sc).xyz*2.-1.;}
  vec3 tint=mix(vec3(1.,.97,.9),vec3(.98,.9,.78),r2);
  if(r3>.86)tint=vec3(.97,.89,.77); if(r3<.2)tint=vec3(.97,.97,.95); if(st==4.)tint=vec3(.86,.86,.84);
  col*=tint*mix(.86,1.05,h1(vec3(seed*71.,1.,4.)));
#ifdef NEWLOOK
  if(st<3.||st==5.){ float hq=pick(seed,0.,30.);                                                       // which quarry the stone of this house came from
    vec3 qy=hq<.34?vec3(1.06,1.03,.97):hq<.58?vec3(1.06,.97,.82):hq<.74?vec3(1.07,.90,.78):hq<.88?vec3(1.02,.89,.69):vec3(.93,.94,.94); float ql=dot(col,vec3(.33)); col=mix(vec3(ql),col,.75)*qy*mix(.8,1.06,smoothstep(.18,.55,ql)); }
#endif
  if(st<4.||st==5.){ float lm=dot(col,vec3(.33)); col=mix(vec3(lm),col,.82)*vec3(1.01,1.,.985); col*=mix(.80,1.10,smoothstep(.12,.62,lm));   // deeper joints and pits
    vec3 m1=texture2D(aD,su/19.).rgb; col*=.80+.42*dot(m1,vec3(.33)); }                                          // slow change over the whole wall, so the stone never looks printed
  float big=h1(floor(vec3(u*.23+seed*9.,v*.09,seed*40.))); 
  col*=1.-.10*smoothstep(.0,1.,sin(u*1.7+seed*30.)*sin(u*.61+seed*11.))*smoothstep(-6.,0.,v-top);   // rain streaks from the roof edge
  { float age=(.35+.65*r1)*AGE, sx=u*2.6+seed*50.; float n1=h1(vec3(floor(sx),seed*9.,1.)), n2=h1(vec3(floor(sx)+1.,seed*9.,1.)); float st1=mix(n1,n2,smoothstep(0.,1.,fract(sx)));
    float run=smoothstep(.45,.95,st1)*smoothstep(-(2.+7.*st1),0.,v-top);
    col*=1.-.34*age*run; col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.02,1.,.95),.22+.3*age);        // grey dust over the yellow
    col*=1.-.16*age*smoothstep(.35,.8,h1(floor(vec3(u*.4+seed*3.,v*.35,seed*7.)))*.6+.4*sin(v*.8+u*.33)*.5); }
  // where the slope hides a floor, the wall is a base of big rough stones with a ledge on top, in steps down the street
  float gu=gAt(u), hg=gu<-90.?v:v-gu, baseTop=-1e3, nB=max(1.,floor(len/3.3+.5)), wB=len/nB, iB=clamp(floor(u/wB),0.,nB-1.), gHi=max(gAt(iB*wB+.05),gAt((iB+1.)*wB-.05)), gMid=gAt((iB+.5)*wB);
  if((st<4.||st==5.)&&gu>-90.){ baseTop=max(ceil((gHi-.55)/3.4),-20.)*3.4;
    if(shop<.5&&v<baseTop){ vec3 bs=texture2D(aD,su/2.9+.31).rgb; vec3 bn=texture2D(aN,su/2.9+.31).xyz*2.-1.; bs=mix(vec3(dot(bs,vec3(.33))),bs,.6)*vec3(.80,.77,.71)*(.9+.2*r1); col=bs; nt=bn*vec3(1.5,1.5,1.); 
      float ld=baseTop-v; col=mix(col,vec3(.74,.70,.61),smoothstep(.15+aa,.15,ld)*(1.-far)); col*=1.-.45*smoothstep(.24,.15,ld)*step(.15,ld)*(1.-far); } }
#ifdef NEWLOOK
  // a base of smooth cut stone along the foot of the wall, with a ledge on top
  if((st<3.||st==5.)&&shop<.5&&gu>-90.&&plainW<.5&&v>baseTop){ float ph=.52+.12*floor(r2*2.99), k1=smoothstep(ph+aa,ph,hg);
    if(k1>0.){ float bi=floor(u/.92), jx=min(fract(u/.92),1.-fract(u/.92))*.92, l1=dot(col,vec3(.33)); vec3 pc=mix(vec3(l1),col,.7)/max(l1,.05)*(.40+.12*r1)*(.9+.2*h1(vec3(bi,seed*31.,2.)))*(.86+.3*l1);
      pc*=1.-.4*smoothstep(.008+px,.003,jx)*(1.-far); float ld=ph-hg; pc*=1.+.38*smoothstep(.06+aa,.06,ld)-.0; pc*=1.-.5*smoothstep(.13,.06,ld)*step(.06,ld);
      col=mix(col,pc,k1); nt.xy*=1.-.75*k1; } }
#endif
  col*=mix(.62,1.,smoothstep(-.1,1.5,hg));                                                          // dirt near the ground
  // sides and backs of many houses have no stone, only grey cement with patches
  if(plainW>.5){ float a1=h1(vec3(floor(v/3.4),floor(u/2.7),seed*13.)), nn=dot(col,vec3(.33)); col=mix(vec3(.50,.47,.43),vec3(.66,.61,.53),r2)*(.72+.5*nn)*(.94+.1*a1); col*=1.-.22*smoothstep(.05+px,.02,abs(mod(v,3.4)-.2))*(1.-far); nt.xy*=.25; }
  // stone of a second colour: bands at each floor, or blocks up the corners
  float r4=pick(seed,0.,4.), r5=pick(seed,0.,5.);
  if(st<2.&&plainW<.5&&floors>1.){
    vec3 alt=r5<.34?vec3(.95,.80,.71):r5<.67?vec3(1.12,1.07,.98):vec3(.80,.72,.62);
    if(r4<.24){ float b1=smoothstep(.36+aa,.36,abs(mod(v,3.4)-.02)); col*=mix(vec3(1.),alt,b1*(1.-far*.4)); }
    else if(r4<.50&&NOQ){ float rw2=floor(v/.45), w2=.42+.24*mod(rw2,2.), cq=min(u,len-u); float k2=smoothstep(w2+aa,w2,cq); col*=mix(vec3(1.),alt,k2); float ln2=min(fract(v/.45),1.-fract(v/.45))*.45; col*=1.-.45*k2*smoothstep(.02+px*.5,.008,min(ln2,abs(cq-w2)))*(1.-far); }
  }
  nt.xy*=(st==2.||st==9.)?1.45:1.15; nt.xy*=1.-far*.7;
  fRough=.9; fMetal=0.; fEm=vec3(0.); vec3 gN=N; float gK=0.;
  float H=3.4;
  if(st!=9.){
    // ---- where the openings are ----
    float f=floor(v/H), fv=v-f*H, n=room>.5?1.:max(1.,floor(len/3.3+.5)), bw=len/n, i=clamp(floor(u/bw),0.,n-1.), x=u-i*bw-bw*.5;
    float q=h1(vec3(seed*91.+i,f,3.)), qc=pick(seed,i,8.);
    vec2 p=vec2(x,fv); float roofline=top-(floors>1.?.9:.6);
    bool ok=st<8.&&v>-20.&&len>1.8;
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
#ifdef NEWLOOK
    if(st<3.)depth+=.09;                                            // windows sit deeper in the wall
#endif
    bool door=f==0.&&shop<.5&&shop>-.5&&i==floor(n*.5)&&st!=3.&&plainW<.5&&(gMid<-90.||(gMid<.1&&gMid>-1.75));   // a door only where people can reach it
    if(ok&&door){h=vec2(.62,1.15);c=vec2(0.,1.15);arch=st==2.?1.:0.;}
    float hs=.46+.2*pick(seed,0.,9.), fk=pick(seed,0.,10.);            // height of the sign board, kind of frame
    if(shopHere>.5){float ht=(3.24-hs)*.5;h=vec2(bw*.5-.16,ht);c=vec2(0.,ht+.03);depth=.16;arch=0.;}
    if(shopHere<.5&&gHi>-90.&&!door&&f*H+c.y-h.y<gHi+.14)ok=false;                       // nothing opens into the hill
    if(h.x<.2||(shop>1.1&&f>.5)||(shopHere<.5&&f*H+c.y+h.y>roofline-.3)||(shop<-1.&&f*H+c.y-h.y-.16<-shop-1.))ok=false;
    vec3 fc0=vec3(.1);
    if(ok){
      float d=opening(p,c,h,arch);
      float fade=1.-far;
      if(shopHere>.5&&fk>.3&&fv<3.36){                             // painted, wooden or metal frame round the shop
        float fd=smoothstep(-aa,aa,d)*step(abs(x),bw*.5-.02); fc0=fk<.5?vec3(.055,.057,.062):fk<.68?vec3(.047,.025,.0145)*(.85+.3*h1(vec3(floor(u*60.),2.,2.))):fk<.84?vec3(.62,.62,.6):vec3(.09,.12,.17);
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
      if(st<2.||st==3.){ col*=1.-.12*smoothstep(.03,0.,abs(fv-.03))*fade; }
      float inn=smoothstep(aa,-aa,d);
      if(inn>.001){
        // look into the hole: slide the point by the depth
        vec2 p2=p-slip*depth*fade; float d2=opening(p2,c,h,arch);
        vec3 wc; vec3 wn=N; float wr=.12, wm=0., gs=-1., gl=0.; vec3 we=vec3(0.);
        if(d2>0.){ wc=(shopHere>.5&&fk>.3?fc0:col)*.62; wr=.95; }                         // the side of the hole
        else if(shopHere>.5){
          float kind=room>.5?floor(sign1+.5):floor(pick(seed,0.,11.)*16.), shut=1.-room;
          bool plain=kind>7.5&&(kind<9.5||abs(kind-11.)<.1||abs(kind-13.)<.1||kind>17.5);       // no picture for these: a lit room behind glass
          vec2 w=(p2-c)/h*.5+.5; w.x=1.-w.x;
          if(shut>.5){vec3 s=texture2D(shD,p2/1.6).rgb;wc=s*mix(vec3(.42,.44,.44),vec3(.34,.24,.17),step(.45,qc));wr=.6;wm=.2;}
          else{
            // look into a room: where does this ray meet the back wall, a side wall, the floor or the ceiling?
            vec3 Di=vec3(-slip.x,-slip.y,1.); Di.xy=mix(vec2(-1.),vec2(1.),step(0.,Di.xy))*max(abs(Di.xy),1e-4); float RD=plain?3.2:1.9, tb=RD, tx=((Di.x>0.?h.x:-h.x)-p2.x)/Di.x, ty=((Di.y>0.?c.y+h.y+.1:.04)-p2.y)/Di.y, t=min(tb,min(tx,ty)); vec3 q3=vec3(p2,0.)+Di*t;
            int hit=t==tb?0:t==tx?1:2; float glow=1.-.35*q3.z/RD; vec3 g2; vec2 w2=vec2(1.-(q3.x/h.x*.5+.5),(q3.y-.04)/(2.*h.y));
            if(hit==2){ if(Di.y<0.){ vec2 tl=fract(q3.xz/.4); float jn=step(.03,tl.x)*step(.03,tl.y); g2=mix(vec3(.30,.27,.22),vec3(.42,.40,.36),r2)*(.85+.15*h1(vec3(floor(q3.xz/.4),3.)))*mix(1.,.7+.3*jn,fade)*.6; }
              else { vec2 lp=vec2(abs(q3.x),mod(q3.z,1.1)-.55); g2=vec3(.62,.60,.56); glow+=2.2*step(max(abs(lp.x)-.55,abs(lp.y)-.07),0.); } }
            else if(plain){
              // shelves of small boxes and bottles, or clothes on a rail, on the back wall and both sides
              bool cloth=kind>8.5&&kind<17.5; vec2 k2=vec2(hit==0?q3.x:q3.z+7.*sign(Di.x),q3.y); vec3 wall=cloth?vec3(.42,.37,.31):vec3(.60,.62,.60); g2=wall;
              if(cloth){ float w1=.075, ci=floor(k2.x/w1), cf=fract(k2.x/w1), a5=h1(vec3(ci,floor(k2.y/1.25),seed*31.)), yy=mod(k2.y,1.25), lo=.22+.4*h1(vec3(floor(k2.x/.6),floor(k2.y/1.25),4.))+.06*a5, sec=h1(vec3(floor(k2.x/.6),floor(k2.y/1.25),seed*9.));
                vec3 cc=mix(vec3(.07,.08,.11),vec3(.50,.45,.38),sec); cc=mix(cc,vec3(.26,.08,.08),step(.8,sec)); cc*=.65+.7*a5; float on=step(lo,yy)*step(yy,1.05); g2=mix(wall*(.55+.45*smoothstep(.0,.3,abs(yy-lo))),cc*(.45+.6*sin(cf*3.14)),on*mix(.8,1.,fade)); g2=mix(g2,vec3(.5),smoothstep(.012,.0,abs(yy-1.1))*fade); }
              else { float w1=.055+.05*h1(vec3(floor(k2.x/.6),floor(k2.y/.3),8.)), ci=floor(k2.x/w1), rw=floor(k2.y/.3), yy=fract(k2.y/.3), a5=h1(vec3(ci,rw,seed*31.)), grp=h1(vec3(floor(k2.x/.3),rw,seed*5.));
                float gh=h1(vec3(grp*9.,rw,2.)); vec3 lab=gh<.4?vec3(.16,.28,.38):gh<.65?vec3(.42,.16,.12):gh<.85?vec3(.16,.32,.2):vec3(.5,.38,.12), cc=vec3(.62,.62,.58)*(.75+.35*a5); cc=mix(cc,lab,step(.18,yy)*step(yy,.18+.22*gh)*.75); cc=mix(cc,vec3(.22,.13,.06),step(.8,grp)*.8);
                float cf=fract(k2.x/w1), on=step(.1,yy)*step(yy,.5+.35*grp+.08*a5)*step(.07,cf)*step(cf,.95); g2=mix(wall*(.35+.4*yy),cc*(.7+.4*sin(cf*3.14)),on); g2=mix(g2,vec3(.66,.64,.6),step(yy,.08)); g2*=step(.5,k2.y)*.35+.65; }
            } else {
              float cell=kind<7.?kind:abs(kind-16.)<.1?1.:kind>13.5&&(kind<14.5||kind>16.5)?2.:abs(kind-10.)<.1?2.:kind>14.5?1.:6.; vec2 wq=hit==0?w2:vec2(q3.z/RD*.45+(Di.x>0.?0.:.5),w2.y);
              vec2 uvc=(vec2(mod(cell,3.),2.-floor(cell/3.))+clamp(wq,.02,.98))/3.; g2=textureGrad(shops,uvc,dFdx(vec2(u,v))/h*.5/3.,dFdy(vec2(u,v))/h*.5/3.).rgb*(hit==0?1.1:.5); glow*=1.15;
            }
            wc=g2*.16; we=g2*max(glow,0.)*(.26+night*.75);
            // the glass in front, in a metal frame; the door on one side stands open in some shops
            float bx1=h.x*.34, dr=step(bx1,p2.x), openD=step(.55,pick(seed,0.,17.))*dr; vec3 tl=vec3(h1(vec3(seed*4.,dr,1.))-.5,h1(vec3(seed*4.,dr,2.))-.5,0.)*.03; wn=normalize(N+Tn*tl.x+vec3(0.,tl.y,0.));
            vec4 mr=mirrorOf(reflect(-V,wn),vWP.xz,0.); float fre=(.05+.95*pow(1.-clamp(dot(V,wn),0.,1.),5.))*(1.-openD); we=we*(1.-fre)+mr.rgb*(1.-mr.a)*fre*1.2*(1.-night*.93); gs=mix(0.,fre,mr.a); gl=1.; wr=.04;
            float bar=min(min(abs(abs(p2.x)-h.x+.03),abs(p2.x-bx1)),abs(p2.y-(c.y+h.y-.52))); bar=min(bar,mix(abs(p2.y-.42),9.,dr)); if(dr<.5&&p2.y<.40)bar=0.;
            float b=smoothstep(.03+aa,.03,bar); vec3 fm=fk<.68?vec3(.05,.052,.056):vec3(.42,.42,.41); if(b*fade>.5){gs=-1.;gl=0.;wr=.4;} wc=mix(wc,fm*(.75+.25*smoothstep(0.,.03,bar)),b*fade);we*=1.-b*fade;
            float hd=bx(p2,vec2(bx1+.09,1.1),vec2(.012,.2)); if(hd<0.&&openD<.5){wc=vec3(.6);we=vec3(0.);gs=-1.;gl=0.;wr=.25;}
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
            // glass: a dim room with a curtain, and the street behind you in it
            float cur=h1(vec3(seed*23.+i,f,6.)); vec2 p3=p-slip*(depth+.35)*fade; vec3 room=vec3(.03,.032,.034)*(1.+1.2*smoothstep(-.5,1.,(p3.y-c.y)/h.y));
            if(cur>.4&&st!=3.){float side=cur>.8?1.:1.-(cur-.3)*1.5; float cw=smoothstep(.0,.03,abs(p3.x+(cur-.6)*.3)-h.x*(1.-side)); vec3 cc=mix(vec3(.50,.47,.40),mix(vec3(.30,.20,.15),vec3(.22,.27,.27),step(.5,r2)),step(.72,h1(vec3(seed*8.,i,f)))); float fold=.72+.2*sin(p3.x*38.+2.*sin(p3.x*7.))+.08*sin(p3.x*91.); room=mix(room,cc*.42*fold,cw);}
            vec2 pn=vec2(st==3.?floor((p2.x+h.x)/1.1):sign(p2.x),st==2.?step(c.y+.25,p2.y):f); vec3 tl=(vec3(h1(vec3(seed*4.+i,f,pn.x)),h1(vec3(seed*6.+i,f+9.,pn.y+pn.x)),0.)-.5)*.05;   // no two panes hang quite the same
            wn=normalize(N+Tn*tl.x+vec3(0.,tl.y,0.)); vec3 Rf=reflect(-V,wn); vec4 mr=mirrorOf(Rf,vWP.xz,f); float fre=.07+.93*pow(1.-clamp(dot(V,wn),0.,1.),5.); if(st==3.)fre=.28+.72*fre;
            wc=st==3.?vec3(.05,.075,.09):room; wr=.04; wm=0.; gl=(1.-far); float day=1.-night*.93; we=mr.rgb*(1.-mr.a)*fre*1.5*day; gs=mix(.0,fre*1.15,mr.a);
            float lit=step(1.-night*.42,h1(vec3(seed*29.+i,f,15.))); we+=lit*mix(vec3(1.,.66,.33),vec3(.95,.88,.74),step(.72,h1(vec3(seed*3.+i,f,8.))))*night*(.55+.6*h1(vec3(seed+i,f,4.)))*(.75+.25*wc.r*4.);
            // frames
            float b=min(-d2,(st==3.)?abs(mod(p2.x+h.x,1.1)-.55):abs(p2.x)); 
            float fb=smoothstep(.035+aa,.035,b);
            if(st==2.){fb=max(fb,smoothstep(.02+aa,.02,abs(p2.y-c.y-.25)));}
            vec3 fc=st==2.?mix(vec3(.62,.60,.54),mix(vec3(.05,.085,.07),vec3(.10,.06,.04),step(.8,r1)),step(.5,r1)):st==3.?vec3(.25):mix(vec3(.82),vec3(.2,.17,.15),step(.55,r2));
            fc*=.62+.38*smoothstep(.0,.028,b); wc=mix(wc,fc,fb*fade); wm*=1.-fb*fade; we*=1.-fb*fade; if(fb*fade>.5){gs=-1.;gl=0.;} wr=mix(wr,.5,fb*fade);
          }
          wc*=mix(1.,HEAD,smoothstep(HEADH,0.,c.y+h.y-p2.y)*fade); we*=mix(1.,HEAD,smoothstep(HEADH,0.,c.y+h.y-p2.y)*fade);     // shade under the top edge
          // wooden shutters folded open beside old windows
        }
        col=mix(col,wc,inn); fRough=mix(fRough,wr,inn); fMetal=mix(0.,wm,inn); fEm=we*inn; nt.xy*=1.-inn; if(inn>.5){fSpec=gs;gN=wn;gK=gl;}
      }
      if(st==2.&&f>=0.&&r2>.35&&shopHere<.5&&ok&&!door){   // open wooden shutters
        float ds=bx(vec2(abs(x),fv),vec2(h.x+.36,c.y-.05),vec2(.24,h.y-.1)); float k=smoothstep(aa,-aa,ds)*step(h.x+.62,bw*.5);
        float sq=floor(pick(seed,0.,20.)*5.); vec3 sc2=sq<1.?vec3(.033,.08,.05):sq<2.?vec3(.07,.032,.016):sq<3.?vec3(.11,.102,.08):sq<4.?vec3(.028,.061,.08):vec3(.153,.144,.107); col=mix(col,sc2*mix(.92,.75+.25*step(.3,fract(fv/.09)),1.-smoothstep(.006,.025,px)),k*fade); nt.xy*=1.-k;
      }
      if(shopHere>.5){                                             // the sign over the shop
        float y0=3.32-hs; float sb=bx(p,vec2(0.,y0+hs*.5),vec2(bw*.5-.06,hs*.5)); float k=smoothstep(aa,-aa,sb);
        float kind=room>.5?floor(sign1+.5):floor(pick(seed,0.,11.)*16.);
        vec2 w=vec2((bw*.5-.1-x)/(bw-.2),(p.y-y0)/hs); w=clamp(w,.01,.99);
        // keep the letters' shape: fit the 8:1 picture to the board
        float asp=(bw-.2)/hs/8.; w.x=(w.x-.5)*max(asp,.62)/max(1.,1.)+.5; 
        vec2 uvs=vec2(clamp(w.x,.004,.996),1.-(kind+1.-w.y)/32.);
        vec3 s=textureGrad(signT,uvs,dFdx(vec2(x/(bw-.2),fv/hs/32.)),dFdy(vec2(x/(bw-.2),fv/hs/32.))).rgb;
        col=mix(col,s,k); fRough=mix(fRough,.4,k); fEm+=s*k*(.12+night*.7); nt.xy*=1.-k;
      }
    }
    // carved stone from the trim sheet: under the roof edge, and on some houses along a floor line
    if((st<3.||st==5.)&&plainW<.5&&floors>1.&&len>1.5){
      float tk=h1(vec3(seed*37.,8.,2.)), th=.42, y1=top-(floors>1.5?.95:.6), ty=(v-(y1-th))/th; bool on=false;
      if(ty<0.||ty>1.){ th=.3; ty=(v-floor(v/3.4+.5)*3.4+.42)/th; on=false; }
      if(on&&ty>0.&&ty<1.&&far<.99){
        float rw=floor(h1(vec3(seed*51.,3.,6.))*3.999); vec2 tu=vec2(u*(th>.4?.55:.8),1.-(rw+1.-clamp(ty,.03,.97))/4.);
        vec2 tr=textureGrad(trimT,tu,dFdx(vec2(u,v))*.6,dFdy(vec2(u,v))*.6).rg; float ed=smoothstep(0.,.04,ty)*smoothstep(1.,.96,ty);
        vec3 stone=mix(col,vec3(.70,.65,.56)*mix(.86,1.05,h1(vec3(seed*71.,1.,4.))),.55); col=mix(col,stone*(.35+1.05*tr.r),ed*(1.-far)); nt.xy*=.3;
      }
      
    }
    // parapet cap
    if(st!=8.||len>1.7){float cap=smoothstep(.16+aa,.16,top-v); col=mix(col,vec3(.62,.57,.49),cap*.8); col*=1.-.4*smoothstep(.07,0.,abs(top-v-.2))*(1.-far);}
  }else{ float cap=smoothstep(.1,.09,top-v); col=mix(col,vec3(.8,.76,.68),cap); }
  fEm+=col*vec3(1.,.6,.3)*night*.75*exp(-max(hg,0.)/3.2)*step(.99,1.-fMetal)*(.5+.5*sin(u*.22+seed*20.));
  nt=normalize(vec3(nt.xy,max(nt.z,.2)));
  fN=abs(N.y)>.5?N:gK>.0?gN:normalize(Tn*nt.x+vec3(0.,1.,0.)*nt.y+N*nt.z);
  diffuseColor.rgb=col;
}`;

/* ---------- streets, pavements, roofs, ground ---------- */
const world = `varying vec3 vWP;`;
// how strong the street lamps are (0 by day)
export const lampLight = { value: 0 };
// rain on the ground: wet 0 to 1, rain 0 to 1 (rings in the puddles), set by src/alive/weather.js
export const wetness = { wet: { value: 0 }, rain: { value: 0 }, t: { value: 0 } };
const AMT = { cityroad: 1.05, citypaint: 0.9, citypave: 1, cityground: 0.22 };
// no paving stone much paler or darker than the rest
const CALM = oldLook ? 'vec3 calm(vec3 c){return c*vec3(1.12,1.08,1.);}float kerb(float s,float px){return 1.;}' : 'vec3 calm(vec3 c){float l=dot(c,vec3(.33));c*=1.+.32*smoothstep(.14,.05,l);c*=mix(1.,.19/max(l,.19),.9);return mix(vec3(dot(c,vec3(.33))),c,.8)*vec3(1.5,1.42,1.28);}float kerb(float s,float px){float j=min(fract(s),1.-fract(s));return (1.-.5*smoothstep(.012+px,.006,j)*(1.-smoothstep(.1,.4,px)))*mix(.86+.24*fract(sin(floor(s)*12.98)*4375.5),.98,smoothstep(.1,.4,px));}'; // kerb: one cut stone after another, 1 m long
function planar(m, uniforms, varys, vert, frag, key) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { lampN: lampLight, wetK: wetness.wet, rainK: wetness.rain, rainT: wetness.t });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${world}${varys.replace(/varying/g, 'varying')}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;${vert}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${world}${varys.replace(/attribute[^;]*;/g, '')}
vec3 fN;float fRough;uniform float lampN,wetK,rainK,rainT;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
${CALM}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(vec3(i,1.)),h1(vec3(i+vec2(1,0),1.)),f.x),mix(h1(vec3(i+vec2(0,1),1.)),h1(vec3(i+1.,1.)),f.x),f.y);}
${Object.keys(uniforms).map((k) => `uniform sampler2D ${k};`).join('')}`)
      .replace('#include <map_fragment>', `${frag}
if(wetK>0.){ float flat_=smoothstep(.9,.985,fN.y), pud=smoothstep(.56,.70,no(vWP.xz*.27+4.)*.72+no(vWP.xz*1.1)*.28+wetK*.06)*smoothstep(.3,.9,wetK)*${key === 'cityroof' ? '0.' : key === 'cityground' ? '.35' : '1.'}; diffuseColor.rgb*=1.-wetK*(${key === 'citypaint' ? '.1' : '.38'}+.14*pud); fRough=mix(fRough,mix(.46,.07,pud),wetK);
  vec3 up=vec3(0.,1.,0.); if(pud>0.&&rainK>0.){ vec2 q=vWP.xz*3.5, c=floor(q), f=fract(q)-.5; float s=h1(vec3(c,3.)), a=fract(rainT*1.6+s*7.), d=length(f); up.xz+=f/max(d,.02)*sin((d-a*.5)*38.)*smoothstep(.12,.0,abs(d-a*.5))*(1.-a)*.35*rainK*smoothstep(26.,8.,distance(cameraPosition,vWP)); } fN=normalize(mix(fN,up,pud*wetK*.92)); }`)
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
    float cr=length(p-vec2(-425.3,-76.1)), rg=1.-smoothstep(25.,31.,cr);                               // First Circle: newer, smooth asphalt, polished where the wheels go round
    if(rg>0.){ vec3 s=vec3(.094,.0935,.097)*(.8+.14*big+.2*mid+.12*fine)*(.55+.45*clamp(l/.1,.5,1.5))*(.9+.2*h1(vec3(floor(p*90.),2.))*(1.-smoothstep(.004,.02,px))); s*=1.+.13*smoothstep(1.,.2,abs(abs(cr-13.4)-1.1)); s*=1.-.10*smoothstep(.5,.75,no(p*.5+3.)); a=mix(a,s,rg*(1.-man)); n=mix(n,vec3(n.xy*.35,1.),rg*(1.-man)); }
    vec3 cb=texture2D(cobD,p/2.4).rgb*.92,nb=texture2D(cobN,p/2.4).xyz*2.-1.; float cob=step(.5,vR.y);
    ${oldLook ? '' : `if(cob>.5){float cl=dot(cb,vec3(.33)); cb=mix(cb,vec3(.115,.108,.098)*(.55+.45*cl/.115),.45);     // stones closer to each other in shade, so the street reads as one surface
      float lane=smoothstep(.75,.1,abs(e-1.25))+smoothstep(.75,.1,abs(e-2.95)); cb*=1.+.16*lane*(.6+.8*mid);                  // polished where the wheels run
      cb*=1.-.3*smoothstep(.52,.78,no(p*.23+3.))*(.5+.5*mid); cb=mix(cb,vec3(.2,.175,.135),.30*smoothstep(.55,.0,e)*mid);}`}
    c=mix(a,cb*(.86+.25*big),cob); n=mix(n,nb,cob); n.xy*=1.-man*.8; fRough=mix(.92,.6,man);${oldLook ? '' : 'fRough=mix(fRough,.50+.38*smoothstep(.30,.08,dot(cb,vec3(.33)))+.12*mid,cob*(1.-man));'}
  }
  if(vR.z<6.&&vR.y>.4&&vR.y<.6){ float m=(.5-vR.y)*12.-.02, b=smoothstep(.27+px,.27,abs(m-.27));                      // a band of flat stones where cobbles end and asphalt begins
    if(b>0.){ float u=dot(p,vec2(.8,.6))/.5; float j=smoothstep(.0,.03+px*2.,.5-abs(fract(u)-.5))*smoothstep(.0,.035+px,.27-abs(m-.27));
      vec3 s=vec3(.21,.2,.18)*(.82+.3*h1(vec3(floor(u),3.,1.)))*(.9+.2*no(p*7.)); c=mix(c,s*mix(1.,mix(.45,1.,j),1.-smoothstep(.04,.2,px)),b); n=mix(n,vec3(0.,0.,1.),b*.8); fRough=mix(fRough,.8,b); } }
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
  if(k<.5){c=calm(texture2D(walkD,p/2.).rgb);n=texture2D(walkN,p/2.).xyz*2.-1.;if(N.y<0.)N=-N;
    float kb=smoothstep(.02,0.,vR.x-.24);c=mix(c,vec3(.40,.39,.37)*(.75+.45*no(p*6.))*kerb(vR.y,max(length(fwidth(p)),step(length(fwidth(p))*2.5,fwidth(vR.y)))),kb);n.xy*=1.-kb;c*=1.-.35*smoothstep(.02,0.,abs(vR.x-.24)-.008);c*=.86+.28*no(p*.5);
    if(vR.w>.5)c=mix(c,(fract(vR.y/2.)<.5||length(fwidth(p))*1.7<fwidth(vR.y)?vec3(.75):vec3(.07)),kb*.85);}
  else if(k<1.5){c=vec3(.40,.39,.37)*(.7+.45*no(vWP.xz*5.))*kerb(vR.y,max(length(fwidth(p)),step(length(fwidth(p))*2.5,fwidth(vR.y))));if(vR.w>.5)c=fract(vR.y/2.)<.5||length(fwidth(vWP))*1.7<fwidth(vR.y)?vec3(.72):vec3(.06);}
  else c=vec3(.5,.45,.36);
  if(dot(N,cameraPosition-vWP)<0.)N=-N;
  fN=normalize(N+(k<.5?vec3(n.x,0.,n.y)*.8:vec3(0.)));diffuseColor.rgb=c*vAO; }`, 'citypave');
  const roof = planar(std({ side: T.DoubleSide }), { soil: { value: soil } }, 'attribute vec4 r;varying vec4 vR;', 'vR=r;', `
{ vec2 p=vWP.xz; vec3 c=texture2D(soil,p/4.).rgb; float rl=dot(c,vec3(.33)); c=mix(vec3(rl),c,.3); c*=vR.w>.5?vec3(.62,.64,.67):mix(vec3(1.02,.97,.88),vec3(.86,.85,.82),fract(vR.z*7.)); c*=.9+.18*no(p*.35+vR.z*9.); fRough=.95; fN=vec3(0.,1.,0.);
  if(vR.w>1.5){ float px=length(fwidth(vR.xy)), fa=smoothstep(.05,.3,px); vec3 nn=normalize(cross(dFdx(vWP),dFdy(vWP))); if(nn.y<0.)nn=-nn; float cw=.24, ch=.36, cx=fract(vR.x/cw)-.5, rw=vR.y/ch, ry=fract(rw), rn=no(floor(vec2(vR.x/cw,rw))*3.7+vR.z*31.);      // rows of round clay tiles
    vec3 cl=mix(vec3(.33,.165,.115),vec3(.42,.255,.18),fract(vR.z*13.)); cl*=(.78+.44*rn)*(.8+.35*no(p*.4)); cl*=mix(1.-.55*smoothstep(.28,.5,abs(cx))-.35*smoothstep(.16,.0,ry),.72,fa); c=cl;
    vec3 tx=normalize(cross(nn,vec3(0.,1.,0.))+1e-5); fN=normalize(nn+tx*cx*1.1*(1.-fa)); fRough=.8; }
  diffuseColor.rgb=c; }`, 'cityroof');
  // land. Every number is metres inside that kind of ground, so each edge is one clean line. kind: park grass, paved yard, sports pitch, car park.
  // yd: metres from the pavement, wild grass, paved square. Close to the street a yard has the same paving as the pavement, behind that stone slabs.
  const ground = planar(std({}), { soil: { value: soil }, soilN: { value: soilN }, stD: { value: walkD }, stN: { value: walkN }, asD: { value: tex('asphalt_d', 1) } }, 'attribute vec4 kind,yd;varying vec4 vK,vY;varying vec3 vNN;attribute float ao;varying float vAO;', 'vK=kind;vY=yd;vNN=normal;vAO=ao;', `
{ vec2 p=vWP.xz; float px=length(fwidth(p)),aa=px*.7+.005,near=1.-smoothstep(.02,.12,px); float a=no(p*.05),b=no(p*.6),d=no(p*5.),g=no(p*17.);
  vec3 tx=texture2D(soil,p/5.).rgb,n=vec3(0.,0.,1.),nE=texture2D(soilN,p/2.6).xyz*2.-1.;
  // open land: dry earth and dry grass, soft and even
  vec3 c=mix(vec3(dot(tx,vec3(.33))),tx,.7)*mix(vec3(.60,.545,.455),vec3(.66,.61,.52),a);
  vec3 dry=mix(vec3(.225,.205,.115),vec3(.275,.245,.145),b)*(.8+.4*mix(.5,g,near)); c=mix(c,dry,smoothstep(.35,.75,a*.6+b*.4)*.55); 
  vec3 wild=mix(vec3(.15,.15,.072),vec3(.225,.205,.105),b*.5+a*.5)*(.72+.56*mix(.5,g,near)); c=mix(c,wild,smoothstep(-1.5,1.5,vY.y+(b-.5)*2.)); n=nE*vec3(.5,.5,1.); vec3 field=mix(wild,c,.35+.3*b);
  // the paving round the houses
  vec3 tile=calm(texture2D(stD,p/2.).rgb)*(.86+.28*no(p*.5));
  vec2 sq=vec2(1.2,.8),sp=p/sq; sp.x+=.5*mod(floor(sp.y),2.); vec2 fr=(.5-abs(fract(sp)-.5))*sq; float joint=1.-smoothstep(.008,.012+aa,min(fr.x,fr.y));
  vec3 slab=vec3(.300,.281,.246)*(.9+.2*h1(vec3(floor(sp),4.)))*(.9+.2*mix(.5,d,near))*(.94+.12*a); slab*=1.-.42*joint*(1.-smoothstep(.1,.5,px));
  ${oldLook ? '' : `{ vec2 s2=vec2(.62,.41),q2=p/s2; q2.x+=.37*mod(floor(q2.y),3.); vec2 f2=(.5-abs(fract(q2)-.5))*s2, id=floor(q2); float j2=1.-smoothstep(.004,.007+aa,min(f2.x,f2.y)), hh=h1(vec3(id,6.)), k2=1.-smoothstep(.08,.35,px);
    vec3 st2=mix(vec3(.335,.312,.268),mix(vec3(.30,.27,.225),vec3(.33,.325,.31),step(.5,h1(vec3(id,8.)))),.7*k2); st2*=1.+(hh-.5)*.26*k2; st2*=(.88+.24*mix(.5,d,near))*(.84+.3*b)*(.9+.2*a); st2*=1.-.34*j2*k2; st2*=1.-.30*smoothstep(.56,.8,no(p*.42+9.))*(.5+.5*b); st2=mix(st2,vec3(.13,.145,.07),.5*j2*k2*smoothstep(.55,.75,no(p*.9+4.)));
    vec2 gr=abs(fract(p/4.96)-.5)*4.96; float bd=smoothstep(.17+aa,.17,min(2.48-gr.x,2.48-gr.y)); st2=mix(st2,vec3(.19,.172,.15)*(.85+.3*d),bd*.8); slab=st2; }`}
  float isT=max(smoothstep(-aa,aa,7.5-vY.x),smoothstep(-aa,aa,vY.z)),isY=max(smoothstep(-aa,aa,vK.y),smoothstep(-aa,aa,vY.z));
  vec3 pv=mix(slab,tile,isT); vec3 stone=vec3(.46,.44,.40)*(.85+.3*d);
  pv=mix(pv,stone,smoothstep(.13+aa,.13,abs(vY.x-7.5))*step(vY.z,0.));                                  // one row of stone where the two meet
  c=mix(c,pv,isY); n=mix(n,mix(vec3(0.,0.,1.),texture2D(stN,p/2.).xyz*2.-1.,isT),isY);
  float ed=max(vK.y,vY.z); c=mix(c,stone,smoothstep(.13+aa,.13,abs(ed)));                              // and at the end of the paving
  // parks, pitches and car parks, each with a stone or painted edge
  vec3 lawn=mix(vec3(.085,.108,.045),vec3(.125,.145,.064),b*.5+a*.5)*(.72+.56*mix(.5,g,near)); lawn=mix(lawn,field,smoothstep(.15,.85,vY.w+(b-.5)*.3)); float isG=smoothstep(-aa,aa,vK.x); c=mix(c,lawn,isG); n=mix(n,nE*vec3(.5,.5,1.),isG); c=mix(c,stone,smoothstep(.1+aa,.1,abs(vK.x)));
  float isP=smoothstep(-aa,aa,vK.z); c=mix(c,vec3(.065,.135,.06)*(.9+.2*d),isP); c=mix(c,vec3(.72),smoothstep(.05+aa,.05,abs(vK.z-.7))*.85);
  float isC=smoothstep(-aa,aa,vK.w); vec3 as=texture2D(asD,p/3.2).rgb; c=mix(c,vec3(dot(as,vec3(.33)))*vec3(.60,.595,.60)${oldLook ? '' : '*(.80+.3*a+.16*b)*(1.-.3*smoothstep(.62,.8,no(p*.8+7.)))'},isC); c=mix(c,stone,smoothstep(.1+aa,.1,abs(vK.w))); n=mix(n,vec3(0.,0.,1.),max(isP,isC));
  fRough=.95; fN=normalize(vNN+vec3(n.x,0.,n.y)*.6*near); diffuseColor.rgb=c*vAO; }`, 'cityground');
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
