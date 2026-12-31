// Things that repeat all over the city. Each kind is one shape drawn many times (instancing).
import * as T from 'three';
import { plateTexture } from './plates.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KINDS } from './cars.js';

const C = (g, hex) => {
  const c = new T.Color(hex),
    q = g.index ? g.toNonIndexed() : g,
    n = q.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  q.setAttribute('color', new T.BufferAttribute(a, 3));
  q.deleteAttribute('uv');
  return q;
};
const box = (x, y, z, px, py, pz, c, rx = 0) => C(new T.BoxGeometry(x, y, z).rotateX(rx).translate(px, py, pz), c),
  cyl = (a, b, h, n, px, py, pz, c, rz = 0) => C(new T.CylinderGeometry(a, b, h, n).rotateZ(rz).translate(px, py, pz), c);

function leafTexture() {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const g = k.getContext('2d');
  let s = 5;
  const r = () => ((s = (s * 16807) % 2147483647), s / 2147483647);
  for (let i = 0; i < 330; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 48 + r() * 92;
    g.save();
    g.translate(x, y);
    g.rotate(r() * 6.28);
    g.fillStyle = `rgb(${l * 1.0},${l * 1.12},${l * 0.62})`;
    g.beginPath();
    g.ellipse(0, 0, 9 + r() * 7, 3 + r() * 2.4, 0, 0, 7);
    g.fill();
    g.restore();
  }
  const t = new T.CanvasTexture(k);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function cards(n, place, size, seed) {
  const p = [], nn = [], uv = [], c = [];
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647), s / 2147483647);
  const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const [x, y, z, nx, ny, nz, shade] = place(r, i / n), w = size * (0.75 + r() * 0.5);
    e.set((r() - 0.5) * 2.4, r() * 6.28, (r() - 0.5) * 2.4);
    q.setFromEuler(e);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      v.set(a * w, b * w, 0).applyQuaternion(q);
      p.push(x + v.x, y + v.y, z + v.z);
      nn.push(nx, ny, nz);
      uv.push(a / 2 + 0.5, b / 2 + 0.5);
      c.push(shade, shade, shade);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}

// What shiny cars mirror: dark road below, a row of houses along the horizon, bright sky above. The sky picture alone has no street in it,
// and without one the paint looks like plastic. e: how soft the edges are.
const STREET = `
vec3 street(vec3 r,float e){float a=atan(r.x,r.z)*2.55,i=floor(a),h=.17+.15*fract(sin(i*12.9)*437.5),k=fract(sin((i+1.)*12.9)*437.5);h=mix(h,.17+.15*k,smoothstep(1.-e-.02,1.,fract(a)));
 float sky=smoothstep(h-e,h+e,r.y),road=smoothstep(e,-e,r.y+.015);return mix(mix(vec3(.42,.36,.29),vec3(.13,.13,.14),road),vec3(1.45),sky);}`;

export function makeProps(low, cars) {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }),
    carM = low
      ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.42 })
      : new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.03 }),
    leaf = new T.MeshStandardMaterial({ map: leafTexture(), vertexColors: true, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.9 });
  // only the paint takes the car's colour; glass is smooth, rubber is dull, lamps shine
  const glow = { value: 0 }, carGlow = { value: 0 }, siren = { value: 0 }; // siren: 0 off, 1.0 to 1.99 = where in the flash
  // lamp glass is the only thing painted in this yellow, and it shines at night
  paint.onBeforeCompile = (s) => {
    s.uniforms.night = glow;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vColor.r>.8&&vColor.g>.65&&vColor.b<.72&&vColor.b>.35)totalEmissiveRadiance+=vec3(1.,.7,.36)*night*5.;');
  };
  const plates = { value: plateTexture(low) };
  carM.onBeforeCompile = (s) => {
    s.uniforms.plates = plates; s.uniforms.night = carGlow; s.uniforms.siren = siren;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;varying float vPart,vBrake;varying vec2 vPlate;').replace('#include <color_vertex>', '#include <color_vertex>\nvPart=part;vBrake=0.;vPlate=uv;\n#ifdef USE_COLOR\nif(part<.5||part>1.5)vColor.rgb=color.rgb;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvBrake=step(1.5,instanceColor.r);float turn=floor(instanceColor.b/4.+.01);vec3 own=instanceColor.rgb-vec3(2.*vBrake,0.,4.*turn);if(part>.5&&part<1.5)vColor.rgb=color.rgb*own;if(part>9.5)vColor.rgb=own;if(part>8.5&&part<9.5){float n=color.r+mod(turn,color.g);vPlate=(vec2(mod(n,4.),floor(n/4.+.01))+uv)*vec2(.25,.0625);}\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart,vBrake;varying vec2 vPlate;uniform sampler2D plates;uniform float night,siren;' + STREET).replace('#include <color_fragment>', '#include <color_fragment>\nif(vPart>8.5){vec4 pl=texture2D(plates,vPlate);diffuseColor.rgb=mix(diffuseColor.rgb,pl.rgb/max(pl.a,.05),vPart<10.5?1.:pl.a);}').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)\nif(vPart>.5&&!(vPart>8.5&&vPart<9.5)){vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);radiance*=street(rw,.12);\n#ifdef USE_CLEARCOAT\nclearcoatRadiance*=street(rw,.02);\n#endif\n}\n#endif').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPart<.5?.85:vPart>10.5?roughness:vPart>8.5?(vPart<9.5?.5:.3):vPart>1.5&&vPart<2.5?.05:vPart>2.5&&vPart<3.5?.18:vPart>7.5?.2:vPart>4.5?.15:roughness;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPart<.5?0.:vPart>10.5?metalness:vPart>8.5?(vPart<9.5?0.:.55):vPart>1.5&&vPart<2.5?.55:vPart>7.5?.9:vPart>2.5?0.:metalness;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nif(vPart<.5||vPart>4.5&&vPart<10.5)material.clearcoat=0.;\n#endif\nif(vPart<.5)material.specularColor*=.35;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vPart>2.5&&vPart<3.5)totalEmissiveRadiance+=diffuseColor.rgb*(.16+night*(diffuseColor.b>.7?2.2:0.));if(vPart>6.5&&vPart<7.5)totalEmissiveRadiance+=vec3(1.,.02,.03)*(.03+night*.5+vBrake*2.2);if(vPart>4.5&&vPart<5.5)totalEmissiveRadiance+=vec3(1.,.03,.03)*(.1+6.*step(.5,siren)*step(.5,fract(siren)));if(vPart>5.5&&vPart<6.5)totalEmissiveRadiance+=vec3(.04,.16,1.)*(.1+6.*step(.5,siren)*step(fract(siren),.5));').replace('#include <opaque_fragment>', 'if(vPart>1.5&&vPart<2.5){float gl=dot(outgoingLight,vec3(.3,.55,.15));outgoingLight=mix(vec3(gl),outgoingLight,.22)*.62;}\n#include <opaque_fragment>');
  };
  // keep far leaves green and full: undo the black that small pictures get from empty pixels
  const LEAF = '#include <map_fragment>\n{float la=diffuseColor.a;diffuseColor.rgb/=max(la,.15);vec2 tx=fwidth(vMapUv)*256.;diffuseColor.a=la*(1.+.3*max(0.,log2(max(max(tx.x,tx.y),1.))));}';
  leaf.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', LEAF);
    // light leaves as one round crown instead of many flat cards
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;');
  };
  const lumps = Array.from({ length: 13 }, (_, i) => { const u = 1 - ((i + 0.5) / 13) * 1.62, a = i * 2.4, h = Math.sqrt(Math.max(0, 1 - u * u)), k = 0.86 + 0.24 * Math.sin(i * 5.3); return [Math.cos(a) * h * 1.62 * k, 4.55 + u * 1.3, Math.sin(a) * h * 1.62 * k, 0.8 + 0.22 * Math.sin(i * 3.1)]; });
  const round = cards(low ? 130 : 300, (r, t) => {
    const [lx, ly, lz, R] = lumps[Math.floor(t * 12.999)], a = r() * 6.28, u = r() * 2 - 1, d = Math.cbrt(0.25 + 0.75 * r()), h = Math.sqrt(1 - u * u), x = Math.cos(a) * h, z = Math.sin(a) * h;
    // each clump is bright on top and dark below, and the inside of the tree is dark
    return [lx + x * d * R, ly + u * d * R * 0.72, lz + z * d * R, x * 0.75 + lx * 0.22, u * 0.8 + 0.3 + (ly - 4.5) * 0.15, z * 0.75 + lz * 0.22, (0.34 + 0.62 * (u * 0.5 + 0.5) * d) * (0.8 + 0.25 * r()) * (0.82 + (ly - 3.2) * 0.1)];
  }, 0.46, 11),
    cyp = cards(low ? 60 : 130, (r, t) => {
      const y = 0.9 + t * 10.4, a = r() * 6.28, rad = 0.85 * Math.sin(Math.min(1, (t + 0.08) * 2.2) * 1.57) * (1 - t) ** 0.6, d = 0.6 + 0.4 * r();
      return [Math.cos(a) * rad * d, y, Math.sin(a) * rad * d, Math.cos(a), 0.3, Math.sin(a), (0.42 + 0.3 * d) * 0.8];
    }, 0.62, 29);
  // a wild bush, and a few broken stones as they lie on empty land
  const bush = cards(low ? 14 : 34, (r) => {
    const a = r() * 6.28, u = r(), d = Math.sqrt(0.2 + 0.8 * r()), h = Math.sqrt(1 - u * u * 0.8);
    return [Math.cos(a) * h * d * 0.62, 0.12 + u * d * 0.75, Math.sin(a) * h * d * 0.62, Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7, (0.3 + 0.6 * u) * 0.9];
  }, 0.34, 47);
  const rock = mergeGeometries([[0, 0, 0.42, 1], [0.5, 0.25, 0.22, 2], [-0.35, 0.45, 0.17, 3], [0.2, -0.5, 0.13, 4]].map(([x, z, s, k]) => {
    const g = new T.IcosahedronGeometry(s, low ? 0 : 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 0.78 + 0.32 * Math.abs(Math.sin(Math.round(p.getX(i) * 40) * 1.7 + Math.round(p.getY(i) * 40) * 2.9 + Math.round(p.getZ(i) * 40) * 4.1 + k)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.7, p.getZ(i) * f); }
    g.computeVertexNormals();
    return C(g.translate(x, s * 0.3, z), k % 2 ? '#a89a83' : '#93876f');
  }));
  // a minaret 27 m high (1 = width scale), and a dome of radius 1 on its drum. White takes the colour of the mosque
  const minaret = (() => {
    const n = low ? 6 : 8, P = [], c1 = '#d9ceb6', c2 = '#c9b48f', dk = '#2a2c2c';
    let y = 0; const seg = (h, a, b, c, m = n) => { P.push(cyl(b, a, h, m, 0, y + h / 2, 0, c)); y += h; };
    seg(11.5, 1.05, 1.0, c1); seg(0.4, 1.18, 1.18, c2); for (let k = 0; k < 4; k++) seg(1.55, 0.92, 0.9, k % 2 ? c2 : c1);
    if (!low) for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.3927; P.push(box(0.36, 1.5, 0.05, Math.sin(a) * 0.86, y - 1.6, Math.cos(a) * 0.86, dk)); }
    seg(0.7, 0.9, 1.55, c1, 12); P.push(cyl(1.6, 1.6, 0.9, 12, 0, y + 0.45, 0, c2)); seg(3.2, 0.68, 0.66, c1); seg(0.35, 0.95, 0.95, c2, 12); seg(1.2, 0.5, 0.5, c1);
    P.push(C(new T.SphereGeometry(0.62, 12, 8, 0, 6.2832, 0, 1.7).scale(1, 1.5, 1).translate(0, y, 0), '#7f9184')); P.push(cyl(0.02, 0.05, 1.5, 5, 0, y + 1.5, 0, '#c9a03c'));
    return mergeGeometries(P);
  })(), smallDome = () => mergeGeometries([cyl(1.0, 1.04, 0.36, 14, 0, 0.18, 0, '#ddd2bb'), C(new T.SphereGeometry(1, 16, 7, 0, 6.2832, 0, 1.5708).scale(1, 0.86, 1).translate(0, 0.36, 0), '#ffffff'), cyl(0.008, 0.03, 0.3, 4, 0, 1.36, 0, '#c9a03c')]),
    smallTank = () => mergeGeometries([cyl(0.56, 0.56, 1.15, 7, 0, 1.15, 0, '#ffffff'), C(new T.ConeGeometry(0.56, 0.16, 7, 1, true).translate(0, 1.8, 0), '#ffffff'), C(new T.CylinderGeometry(0.5, 0.5, 0.56, 4, 1, true).rotateY(0.785).translate(0, 0.28, 0), '#4a433d')]), mdome = mergeGeometries([cyl(1.0, 1.04, 0.36, low ? 14 : 24, 0, 0.18, 0, '#ddd2bb'), ...(low ? [] : Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.2832; return box(0.14, 0.2, 0.03, Math.sin(a) * 1.02, 0.19, Math.cos(a) * 1.02, '#1d2224', 0).applyMatrix4(new T.Matrix4()); })),
    C(new T.SphereGeometry(1, low ? 16 : 32, low ? 8 : 16, 0, 6.2832, 0, 1.5708).scale(1, 0.86, 1).translate(0, 0.36, 0), '#ffffff'), cyl(0.008, 0.03, 0.3, 5, 0, 1.36, 0, '#c9a03c')]),
    domeM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 });
  // bark and old wood: long cracks, knots and stains, drawn from the place on the trunk
  const barkM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  barkM.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB;
float bh(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+1.),f.x),f.y);}`).replace('#include <color_fragment>', `#include <color_fragment>
{vec2 q=vec2(atan(vB.x,vB.z)*3.2,vB.y);float c=bn(q*vec2(3.4,2.6)+bn(q*2.)*1.5),k=bn(q*vec2(9.,7.)),w=bn(q*vec2(.7,.9)+9.);
diffuseColor.rgb*=(.45+.75*smoothstep(.22,.6,c))*(.8+.4*k)*(.75+.5*w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*1.25,.45);}`);
  };
  const stoneM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const trunk = (h, r, c) => C(new T.CylinderGeometry(r * 0.6, r, h, 7).translate(0, h / 2, 0), c);
  // A date palm: a thick trunk with the stumps of old leaves, a crown of long arching leaves, the lowest ones dry and hanging
  const palm = (() => {
    const parts = [], H = 8.6, R = (y) => 0.2 + 0.12 * Math.max(0, 1 - y / 0.9) ** 2 + 0.03 * Math.sin(y * 0.8) + (y > H - 1.3 ? 0.08 * (y - H + 1.3) : 0), at = (y) => Math.sin(y * 0.42) * 0.06;
    for (let i = 0, n = low ? 5 : 9; i < n; i++) { const y0 = (H * i) / n, y1 = (H * (i + 1)) / n, g = new T.CylinderGeometry(R(y1), R(y0), y1 - y0, low ? 7 : 10, 1, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k) + (y0 + y1) / 2; p.setXYZ(k, p.getX(k) + at(y), y, p.getZ(k)); } parts.push(C(g, '#8b7a64')); }
    // the stumps of cut leaves, close together, going round the trunk in a screw; dense and long under the crown
    for (let i = 0, n = low ? 14 : 84; i < n; i++) {
      const t = i / n, y = low ? H - 1.5 + t * 1.6 : 0.5 + t * (H - 0.4), top = Math.max(0, (y - H + 1.5) / 1.5), a = i * 2.39996, l = 0.13 + 0.34 * top, w = 0.15 + 0.03 * top;
      parts.push(C(new T.ConeGeometry(w, l, 4, 1, true).rotateY(0.785).scale(1, 1, 0.42).rotateX(0.16 + 0.5 * top).translate(0, l * 0.3, R(y) + 0.02 * top - 0.012).rotateY(a).translate(at(y), y, 0), top > 0.3 ? (i % 3 ? '#9a8a5e' : '#86744e') : i % 2 ? '#8a7860' : '#77664f'));
    }
    return mergeGeometries(parts);
  })(), frond = (() => {
    const p = [], n = [], uv = [], c = [], N = low ? 20 : 42, S = low ? 4 : 6; let s0 = 77; const r = () => ((s0 = (s0 * 16807) % 2147483647), s0 / 2147483647);
    for (let k = 0; k < N; k++) {
      const t0 = k / (N - 1), dry = t0 > 0.9, a = k * 2.39996 + (r() - 0.5) * 0.3, L = (3.1 + r() * 0.7) * (dry ? 0.75 : 1), turn = (r() - 0.5) * 0.9; // turn: the leaf twists a little on its way out
      let e = 1.42 - 1.75 * t0 ** 1.15 + (r() - 0.5) * 0.16; const bend = dry ? 1.1 : 1.15 + 0.5 * r(), P = [[0.12 * Math.max(0, Math.cos(e)), 8.62 - 0.25 * t0]], E = [e];
      for (let i = 1; i <= S; i++) { const u = i / S; e -= (bend / S) * (0.45 + 1.1 * u); if (e < -1.45) e = -1.45; const q = P[i - 1]; P.push([q[0] + (Math.cos(e) * L) / S, q[1] + (Math.sin(e) * L) / S]); E.push(e); }
      const ca = Math.cos(a), sa = Math.sin(a), light = 0.6 + 0.4 * (1 - t0) + (r() - 0.5) * 0.12, col = dry ? [1.75 * light, 1.12 * light, 0.72 * light] : [(0.72 + 0.2 * t0) * light, 0.8 * light, (0.74 - 0.12 * t0) * light];
      const put = (i, s) => { // s: -1 left, 0 the rib, 1 right. The two halves hang down from the rib like a roof
        const u = i / S, w = 0.5 * s, tw = turn * u, [d, y] = P[i], up = [-Math.sin(E[i]), Math.cos(E[i])], fold = s ? -0.24 * (0.5 + 0.5 * u) : 0, side = w * Math.cos(tw), lift = fold + w * Math.sin(tw);
        const x = d + up[0] * lift, h = y + up[1] * lift; p.push(x * ca - side * sa, h, x * sa + side * ca);
        const nx = up[0] * 0.75 + 0.25, ny = up[1] * 0.75 + 0.3, nz = s * 0.42; n.push(nx * ca - nz * sa, ny, nx * sa + nz * ca);
        const sh = 0.42 + 0.58 * Math.min(1, u * 2.4 + 0.1); uv.push(0.004 + u * 0.992, 0.5 + s * 0.5); c.push(col[0] * sh, col[1] * sh, col[2] * sh);
      };
      for (let i = 0; i < S; i++) for (const s of [-1, 1]) for (const [q, v] of [[i, 0], [i, s], [i + 1, s], [i, 0], [i + 1, s], [i + 1, 0]]) put(q, v);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return g;
  })();
  // one leaf: a pale rib and many narrow leaflets with sky between them, each a little different in length, angle and colour
  const frondTex = (() => {
    const W = low ? 512 : 1024, H = W / 4, m = W / 1024, k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d'); let s0 = 9; const r = () => ((s0 = (s0 * 16807) % 2147483647), s0 / 2147483647);
    g.scale(m, m); const n = low ? 52 : 84;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const u = i / n, x = 95 + u * 885 + (r() - 0.5) * 7, l = 122 * Math.min(1, 0.35 + u * 3.2) * (1 - 0.72 * Math.max(0, (u - 0.5) / 0.5) ** 1.6) * (0.86 + r() * 0.14), f = (0.42 + 0.75 * u + (r() - 0.5) * 0.22) * l, w = (low ? 8.5 : 6) * (0.8 + r() * 0.4), b = 0.82 + r() * 0.36, y = r() < 0.09 ? 1.35 : 1;
      const x1 = Math.min(1018, x + f), y1 = 128 + s * l, cx = x + f * 0.32, cy = 128 + s * l * 0.62;
      const q = g.createLinearGradient(x, 128, x1, y1); q.addColorStop(0, `rgb(${84 * b * y},${100 * b},${62 * b})`); q.addColorStop(0.7, `rgb(${112 * b * y},${128 * b},${84 * b})`); q.addColorStop(1, `rgb(${128 * b},${134 * b},${90 * b})`);
      g.fillStyle = q; g.beginPath(); g.moveTo(x - w / 2, 128); g.quadraticCurveTo(cx - w * 0.6, cy, x1, y1); g.quadraticCurveTo(cx + w * 0.6, cy - s * 2, x + w / 2, 128); g.fill();
    }
    const q = g.createLinearGradient(0, 0, 1024, 0); q.addColorStop(0, '#a79c66'); q.addColorStop(1, '#8c9460'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 119); g.lineTo(1000, 126.5); g.lineTo(1000, 129.5); g.lineTo(0, 137); g.fill();
    const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const frondM = new T.MeshStandardMaterial({ map: frondTex, vertexColors: true, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.85 });
  frondM.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', LEAF).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'); }; // light shines through a leaf: no black underside
  // a blue sign with a white arrow, and a no-entry sign, both on grey poles
  const blue = mergeGeometries([cyl(0.035, 0.035, 2.9, 7, 0, 1.45, 0, '#8b8f91'), box(0.62, 0.82, 0.03, 0, 2.62, 0, '#e9ecee'), box(0.56, 0.76, 0.036, 0, 2.62, 0, '#1450a0'), box(0.08, 0.4, 0.042, 0, 2.54, 0, '#f4f6f7'), ...[-1, 1].map((s) => C(new T.BoxGeometry(0.08, 0.26, 0.042).rotateZ(s * 0.75).translate(s * 0.075, 2.74, 0), '#f4f6f7'))]);
  const noentry = mergeGeometries([cyl(0.035, 0.035, 2.7, 7, 0, 1.35, 0, '#8b8f91'), C(new T.CylinderGeometry(0.34, 0.34, 0.03, 24).rotateX(Math.PI / 2).translate(0, 2.45, 0), '#b3131a'), box(0.46, 0.1, 0.036, 0, 2.45, 0, '#f4f4f2')]);
  const K = {
    lamp: { parts: [[mergeGeometries([cyl(0.05, 0.08, 3.6, 8, 0, 1.8, 0, '#17181a'), cyl(0.13, 0.17, 0.3, 8, 0, 0.15, 0, '#17181a'), cyl(0.1, 0.15, 0.3, 10, 0, 3.72, 0, '#f6e3b5'), cyl(0.05, 0.42, 0.13, 14, 0, 3.94, 0, '#17181a')]), paint]], far: 260 },
    // a wooden pole with wires, a box and a street light on an arm over the road
    pole: { parts: [[mergeGeometries([cyl(0.09, 0.15, 8.6, 8, 0, 4.3, 0, '#7d6f60'), box(1.5, 0.09, 0.09, 0, 8.0, 0, '#6d6156'), box(1.1, 0.09, 0.09, 0, 7.4, 0, '#6d6156')]), barkM], [mergeGeometries([box(0.36, 0.55, 0.26, 0.2, 3.1, 0, '#8d8e8a'), cyl(0.035, 0.045, 1.9, 6, -0.9, 6.55, 0, '#76797b', Math.PI / 2 - 0.25), box(0.62, 0.11, 0.24, -2.0, 6.8, 0, '#6b6e70'), box(0.4, 0.03, 0.18, -2.0, 6.735, 0, '#eeeadb')]), paint]], far: 420 },
    tree: { parts: [[mergeGeometries([trunk(3.4, 0.17, '#7a6852'), ...[[0.5, 0.3], [-0.55, 1.9], [0.45, 3.6], [-0.5, 5.1]].map(([t, a]) => C(new T.CylinderGeometry(0.03, 0.08, 2.4, 5).translate(0, 1.2, 0).rotateZ(Math.abs(t)).rotateY(a).translate(0, 2.4, 0), '#6f5d49'))]), barkM], [round, leaf]], far: 700 },
    minaret: { parts: [[minaret, paint]], far: 3600 },
    mdome: { plain: low ? null : [smallDome(), 260], parts: [[mdome, domeM]], far: 3600 },
    bush: { parts: [[bush, leaf]], far: 130 },
    rock: { parts: [[rock, stoneM]], far: 90 },
    cypress: { parts: [[trunk(1.6, 0.13, '#6b5a48'), barkM], [cyp, leaf]], far: 700 },
    tank: { plain: low ? null : [smallTank(), 100], parts: [[low ? mergeGeometries([C(new T.CylinderGeometry(0.56, 0.56, 1.15, 7, 1, true).translate(0, 1.15, 0), '#ffffff'), C(new T.ConeGeometry(0.56, 0.16, 7, 1, true).translate(0, 1.8, 0), '#ffffff'), C(new T.CylinderGeometry(0.5, 0.5, 0.56, 4, 1, true).rotateY(0.785).translate(0, 0.28, 0), '#4a433d')]) : mergeGeometries([cyl(0.56, 0.56, 1.15, low ? 7 : 11, 0, 1.15, 0, '#ffffff'), cyl(0.2, 0.56, 0.14, low ? 7 : 11, 0, 1.79, 0, '#ffffff'), box(1.05, 0.07, 1.05, 0, 0.54, 0, '#6b5f55'), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => box(0.05, 0.54, 0.05, a * 0.45, 0.27, b * 0.45, '#5d554d'))]), paint]], far: 520 },
    dish: { parts: [[mergeGeometries([cyl(0.03, 0.03, 0.8, 6, 0, 0.4, 0, '#777777'), C(new T.SphereGeometry(0.75, low ? 7 : 11, 3, 0, 6.2832, 0, 0.55).rotateX(-Math.PI / 2 - 0.65).translate(0, 1.12, -0.42), '#c9c9c4'), box(0.03, 0.03, 0.6, 0, 1.12, 0.12, '#666666', 0.5)]), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide })]], far: 260 },
    solar: { parts: [[mergeGeometries([box(2, 0.07, 1.9, 0, 0.75, 0.2, '#0d1c33', 0.75), box(2.08, 0.05, 1.98, 0, 0.71, 0.17, '#9a9d9f', 0.75), cyl(0.27, 0.27, 1.9, 12, 0, 1.55, -0.65, '#d7d9d8', Math.PI / 2)]), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.35 })]], far: 320 },
    palm: { parts: [[palm, barkM], [frond, frondM]], far: 700 },
    blue: { parts: [[blue, paint]], far: 180 },
    noentry: { parts: [[noentry, paint]], far: 180 },
    ...Object.fromEntries(KINDS.map((k) => [k, { parts: [[cars[k].mid, carM]], far: low ? 26 : 75, lod: [cars[k].far, 330], dim: cars[k] }])),
  };
  return { K, paint, carM, siren, lampU: [glow, carGlow] };
}
