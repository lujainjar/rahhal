// The place itself: rock hills, the road cut into them, rails, the Dead Sea, the far shore, the sun; and the drift lot at night.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { bake, frame } from '../street/people.js';
import { HALF, RAIL } from './track.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
// smooth noise, 0 to 1
const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
export const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = smooth(x - i), b = smooth(z - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const canvas = (w, h, draw, repeat) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

export const LOT = { x: 62, z: 42 }; // half the size of the drift lot

export async function makePlace(w, data, dem, track) {
  const low = w.low, scene = new T.Scene(), [lx, lz, ly] = data.lot, sea = data.sea, TL = new T.TextureLoader();
  const tex = (f, srgb) => TL.loadAsync(`${w.base}tex/${f}.webp`).then((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = low ? 4 : 12; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; });
  const [asphalt, asphaltN, hdr] = await Promise.all([tex('asphalt_d', true), tex('asphalt_n'), new HDRLoader().loadAsync(w.base + 'tex/sky.hdr')]);

  /* ---------- the ground ---------- */
  const FLAT = HALF + (low ? 5 : 3.4);
  const onRoad = {};
  function height(x, z) {
    let h = dem(x, z), near = 48, best = -1, low_ = 1e9, sum = 0, weight = 0;
    track.around(x, z, 48, (p, i, d) => { if (d < near) { near = d; best = i; } if (d < FLAT) low_ = Math.min(low_, p.h); if (d < FLAT + 14) { const k = 1 / (d * d * d * d + 1); sum += p.h * k; weight += k; } });
    const q = Math.max(Math.abs(x - lx) - LOT.x - 9, Math.abs(z - lz) - LOT.z - 9, 0);
    // gullies and lumps that the 30 m measurement cannot see
    const rough = smooth((near - 13) / 30) * smooth(q / 40) * smooth((h - sea - 1) / 10);
    if (rough) h += rough * ((1 - Math.abs(noise(x / 47, z / 47) * 2 - 1)) ** 2 * 7 + noise(x / 15, z / 15) * 2.2 - 4);
    if (q < 35) h += (ly - h) * (1 - smooth(q / 35));
    if (near < FLAT) { const here = track.locate(x, z, best, 2, onRoad).h; return (low_ < here - 2.5 ? low_ : here) - 0.3; } // two legs of a hairpin: the lower one stays free
    if (weight) h += (sum / weight - 0.3 - h) * (1 - smooth((near - FLAT) / 13));
    return h;
  }

  const speck = (() => { const n = 256, d = new Uint8Array(n * n * 4); const tile = (x, y, f) => { const i = Math.floor(x * f / n), j = Math.floor(y * f / n), a = smooth(x * f / n - i), b = smooth(y * f / n - j), v = (p, q) => hash((i + p) % f + f * 3, (j + q) % f); return (v(0, 0) * (1 - a) + v(1, 0) * a) * (1 - b) + (v(0, 1) * (1 - a) + v(1, 1) * a) * b; }; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = 255 * (tile(x, y, 8) * 0.55 + tile(x, y, 24) * 0.3 + tile(x, y, 64) * 0.15); d[k + 1] = 255 * tile(x, y, 64); d[k + 2] = 255 * tile(x, y, 16); d[k + 3] = 255; } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
  const rock = new T.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  rock.onBeforeCompile = (s) => {
    s.uniforms.speck = { value: speck }; s.uniforms.sea = { value: sea };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vG;').replace('#include <project_vertex>', 'vW=(modelMatrix*vec4(transformed,1.)).xyz;vG=normal;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW,vG;uniform sampler2D speck;uniform float sea;
float relief(vec3 p,float steep){return texture2D(speck,p.xz/13.).r*.5+texture2D(speck,p.xz/4.1).r*.14+steep*(texture2D(speck,vec2(p.x+p.z,p.y*2.6)/37.).r*1.6+texture2D(speck,vec2(p.x-p.z,p.y*3.)/9.).g*.22);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float big=texture2D(speck,vW.xz/610.).r, mid=texture2D(speck,vW.xz/83.).r, fine=texture2D(speck,vW.xz/23.).g, steep=smoothstep(.1,.45,1.-normalize(vG).y);
  float y=vW.y+mid*9.+big*26.+dot(vW.xz,vec2(.012,.007));
  float layer=sin(y*.42)*.5+sin(y*1.13+1.7)*.32+sin(y*.137+4.)*.55;
  vec3 sand=mix(vec3(.42,.29,.165),vec3(.52,.39,.24),smoothstep(.35,.65,big));
  sand=mix(sand,vec3(.30,.215,.14),smoothstep(.45,.75,mid)*.6)*(.8+.4*fine);
  vec3 stone=mix(vec3(.23,.135,.075),vec3(.47,.33,.19),smoothstep(-.7,.8,layer));
  stone=mix(stone,vec3(.55,.45,.31),smoothstep(.55,.95,sin(y*.205+mid*3.)));
  stone*=.72+.3*fine+.35*texture2D(speck,vec2(vW.x+vW.z,vW.y*5.)/19.).r;
  vec3 c=mix(sand*(.93+.09*layer),stone,steep);
  float salt=(1.-smoothstep(sea+.8,sea+5.,vW.y+mid*3.-1.5));
  diffuseColor.rgb=mix(c,vec3(.78,.76,.70)*(.85+.25*fine),salt); }`)
      .replace('#include <normal_fragment_maps>', low ? '' : `#include <normal_fragment_maps>
{ float r=relief(vW,smoothstep(.1,.45,1.-normalize(vG).y)); vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), a=cross(sy,normal), b=cross(normal,sx); float det=dot(sx,a);
  vec3 g=sign(det)*(dFdx(r)*a+dFdy(r)*b); normal=normalize(abs(det)*normal-g*.8*clamp(1.-length(vViewPosition)/420.,0.,1.)); }`);
  };

  // squares of 104 m: fine by the road, coarse far from it; where two sizes meet the edge follows the coarser one
  const C = 104, FINE = low ? 24 : 40, MID = 8, COARSE = 4, { x0, z0 } = data.grid, IN = 50, OUT = 12, res = new Map();
  const resOf = (i, j) => {
    const k = i * 1000 + j; let n = res.get(k); if (n) return n;
    if (i < 0 || j < 0 || i >= IN || j >= IN) n = 2; else {
      const cx = x0 + (i + 0.5) * C, cz = z0 + (j + 0.5) * C, lot = Math.max(Math.abs(cx - lx) - LOT.x - C / 2, Math.abs(cz - lz) - LOT.z - C / 2);
      let d = lot < 45 ? 0 : 1e9;
      for (let q = 0; q < track.N; q += 3) { const p = track.P[q], e = Math.hypot(Math.max(0, Math.abs(p.x - cx) - C / 2), Math.max(0, Math.abs(p.z - cz) - C / 2)); if (e < d) d = e; }
      n = d < 27 ? FINE : d < 260 ? MID : COARSE;
    }
    res.set(k, n); return n;
  };
  function square(i, j, pos, nor, idx) {
    const n = resOf(i, j), s = C / n, ox = x0 + i * C, oz = z0 + j * C, m = n + 3, H = new Float32Array(m * m), at = pos.length / 3;
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) H[b * m + a] = height(ox + (a - 1) * s, oz + (b - 1) * s);
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const c = resOf(i + di, j + dj); if (c >= n) continue; const r = n / c;
      for (let t = 0; t <= n; t++) {
        const lo = Math.floor(t / r) * r, f = (t - lo) / r; if (!f) continue;
        const p = (u) => (di ? [di < 0 ? 0 : n, u] : [u, dj < 0 ? 0 : n]), h = (u) => { const [a, b] = p(u); return H[(b + 1) * m + a + 1]; }, [a, b] = p(t);
        H[(b + 1) * m + a + 1] = h(lo) * (1 - f) + h(Math.min(n, lo + r)) * f;
      }
    }
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const k = (b + 1) * m + a + 1, nx = H[k - 1] - H[k + 1], nz = H[k - m] - H[k + m], l = Math.hypot(nx, 2 * s, nz);
      pos.push(ox + a * s, H[k], oz + b * s); nor.push(nx / l, (2 * s) / l, nz / l);
    }
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = at + b * (n + 1) + a; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
  }
  const geom = (pos, nor, idx, uv) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); if (!nor) g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  const put = (g, m, cast = false, receive = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; scene.add(o); return o; };
  for (let I = -OUT; I < IN + OUT; I += 4) {
    for (let J = -OUT; J < IN + OUT; J += 4) {
      const pos = [], nor = [], idx = []; let fine = false;
      for (let i = I; i < Math.min(I + 4, IN + OUT); i++) for (let j = J; j < Math.min(J + 4, IN + OUT); j++) { if (resOf(i, j) === FINE) fine = true; square(i, j, pos, nor, idx); }
      put(geom(pos, nor, idx), rock, fine && !low);
    }
    await new Promise((r) => setTimeout(r)); // let the screen breathe while the hills are made
  }

  /* ---------- roads ---------- */
  const paint = (mat) => {
    mat.onBeforeCompile = (s) => {
      s.uniforms.speck = { value: speck };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvR=uv;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=uv/3.5;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=uv/3.5;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;uniform sampler2D speck;').replace('#include <map_fragment>', `#include <map_fragment>
{ float u=vR.x, a=abs(u), n=texture2D(speck,vR/vec2(5.,23.)).r, g=texture2D(speck,vR/2.3).g, far=fwidth(u);
  diffuseColor.rgb*=.8+.4*texture2D(speck,vR/vec2(19.,61.)).r;
  diffuseColor.rgb*=1.-.22*exp(-pow((abs(a-1.75)-.85)*2.6,2.)); // tyre tracks
  float line=(1.-smoothstep(.07,.07+far,abs(a-3.38)))*step(.3,n+g*.35);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.46,.04),line);
  float mid=(1.-smoothstep(.06,.06+far,a))*step(fract(vR.y/9.),.42)*step(.28,n+g*.4);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.66,.62),mid);
  float gravel=smoothstep(3.55,3.95,a+(n-.5)*.9+(g-.5)*.35);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.245,.16)*(.6+.8*g),gravel); }`);
    };
    return mat;
  };
  const tar = paint(new T.MeshStandardMaterial({ map: asphalt, normalMap: low ? null : asphaltN, color: '#9b9690', roughness: 0.86 }));
  const CROSS = [[-5.9, -0.55], [-3.9, 0], [0, 0.04], [3.9, 0], [5.9, -0.55]];
  for (let a = 0; a < track.N - 1; a += 120) {
    const pos = [], uv = [], idx = [], n = Math.min(120, track.N - 1 - a), m = CROSS.length;
    for (let i = a; i <= a + n; i++) { const p = track.P[i]; for (const [o, y] of CROSS) { pos.push(p.x + p.tz * o, p.h + y, p.z - p.tx * o); uv.push(o, p.s); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const k = i * m + j; idx.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); } // facing up
    put(geom(pos, null, idx, uv), tar);
  }
  // the other roads of the map, plain
  {
    const W = [8, 7, 5.5, 4, 3.2], dirt = new T.MeshStandardMaterial({ color: '#8d7254', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      grey = new T.MeshStandardMaterial({ map: asphalt, color: '#8b8782', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), lists = [[[], [], []], [[], [], []]];
    for (const [kind, q] of data.others) {
      const [pos, uv, idx] = lists[kind === 4 ? 0 : 1], half = W[kind] / 2; let joined = false, s = 0;
      for (let i = 0; i + 3 < q.length; i += 2) {
        const [ax, az, bx, bz] = [q[i], q[i + 1], q[i + 2], q[i + 3]], l = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / l, tz = (bz - az) / l, n = Math.ceil(l / 9);
        for (let k = i ? 1 : 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; let close = false; track.around(x, z, 9, () => (close = true));
          if (close) { joined = false; continue; }
          for (const d of [half, -half]) { const X = x + tz * d, Z = z - tx * d; pos.push(X, height(X, Z) + 0.25, Z); uv.push(X / 4, Z / 4); }
          if (joined) { const c = pos.length / 3 - 4; idx.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); }
          joined = true; s += l / n;
        }
      }
    }
    lists.forEach(([pos, uv, idx], i) => idx.length && put(geom(pos, null, idx, uv), i ? grey : dirt));
  }

  /* ---------- rails, blocks, rocks, bushes ---------- */
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), col = new T.Color();
  // many copies of one shape, in one draw for each square of 420 m, so that what is behind is not drawn
  function many(geo, mat, list, cast) {
    const by = new Map();
    for (const q of list) { const k = `${Math.floor(q[0] / 420)},${Math.floor(q[2] / 420)}`; (by.get(k) ?? by.set(k, []).get(k)).push(q); }
    for (const l of by.values()) {
      const m = new T.InstancedMesh(geo, mat, l.length); m.castShadow = cast; m.receiveShadow = true;
      l.forEach(([x, y, z, yaw, sx, sy, sz, c, rx = 0], i) => { m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, yaw, 0, 'YXZ')), S.set(sx, sy, sz))); if (c) m.setColorAt(i, col.set(c)); });
      m.computeBoundingSphere(); scene.add(m);
    }
  }
  {
    const steel = new T.MeshStandardMaterial({ color: '#b9bec2', metalness: 0.85, roughness: 0.38, side: T.DoubleSide }), posts = [], pos = [], idx = [], shape = [[0, 0.46], [0.07, 0.56], [0, 0.66], [0.07, 0.76], [0, 0.85]];
    for (const k of [0, 1]) {
      const d = k ? -1 : 1;
      for (let i = 0; i < track.N - 1; i++) {
        const p = track.P[i], q = track.P[i + 1]; if (p.side[k] !== 'rail' || q.side[k] !== 'rail') continue;
        const at = pos.length / 3;
        for (const r of [p, q]) for (const [o, y] of shape) pos.push(r.x + r.tz * d * (RAIL + 0.12 - o), r.h + y, r.z - r.tx * d * (RAIL + 0.12 - o));
        for (let j = 0; j < 4; j++) idx.push(at + j, at + j + 5, at + j + 1, at + j + 1, at + j + 5, at + j + 6);
        posts.push([p.x + p.tz * d * (RAIL + 0.2), p.h + 0.3, p.z - p.tx * d * (RAIL + 0.2), Math.atan2(p.tx, p.tz), 0.09, 1.1, 0.14]);
      }
    }
    put(geom(pos, null, idx), steel, true); many(new T.BoxGeometry(1, 1, 1), steel, posts, !low);
    const blocks = [];
    let c = 0;
    for (let i = 0; i < track.N - 1; i++) {
      const p = track.P[i], q = track.P[i + 1]; if (Math.abs(p.k) < 1 / 34) continue;
      const d = p.k > 0 ? -1 : 1;
      for (const t of [0, 0.5]) blocks.push([p.x + (q.x - p.x) * t + p.tz * d * 4.35, p.h + (q.h - p.h) * t + 0.22, p.z + (q.z - p.z) * t - p.tx * d * 4.35, Math.atan2(p.tx, p.tz), 0.32, 0.46, 1.85, c++ % 2 ? '#e8e4da' : '#b3241c']);
    }
    many(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.75 }), blocks, !low);
  }
  {
    const stone = new T.IcosahedronGeometry(1, low ? 0 : 1), P = stone.attributes.position;
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const k = 0.65 + 0.7 * hash(Math.round(V.x * 9 + V.z * 31), Math.round(V.y * 17)); P.setXYZ(i, V.x * k, V.y * k, V.z * k); }
    stone.computeVertexNormals();
    const rocks = [], bushes = [], clear = (x, z) => { let ok = Math.abs(x - lx) > LOT.x + 6 || Math.abs(z - lz) > LOT.z + 6; if (ok) track.around(x, z, 7.6, () => (ok = false)); return ok; };
    const scatter = (list, n, reach, make) => {
      for (let i = 0; i < n * 2 && list.length < n; i++) {
        const p = track.P[(rnd() * track.N) | 0], off = (rnd() < 0.5 ? 1 : -1) * (7.6 + rnd() ** 2 * reach), x = p.x + p.tz * off + (rnd() - 0.5) * 8, z = p.z - p.tx * off + (rnd() - 0.5) * 8;
        const y = height(x, z); if (y > sea + 1.5 && clear(x, z)) list.push(make(x, y, z));
      }
    };
    scatter(rocks, low ? 900 : 2200, 110, (x, y, z) => { const s = 0.16 + rnd() ** 4 * 1.25; return [x, y + s * 0.05, z, rnd() * 6.3, s * (0.8 + rnd()), s * 0.7, s * (0.8 + rnd() * 0.6), ['#6b5036', '#7d6244', '#59432e', '#88704f'][(rnd() * 4) | 0], (rnd() - 0.5) * 0.5]; });
    many(stone, new T.MeshStandardMaterial({ roughness: 0.97, flatShading: low }), rocks, !low);
    const twigs = canvas(128, 96, (g) => { for (let i = 0; i < 260; i++) { let x = 64 + (rnd() - 0.5) * 24, y = 96; const a = (rnd() - 0.5) * 2.3; g.strokeStyle = ['#7d6a45', '#93814f', '#5f5236', '#a4935f', '#6f6f48'][(rnd() * 5) | 0]; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += Math.sin(a + (rnd() - 0.5)) * 14; y -= Math.cos(a + (rnd() - 0.5) * 1.4) * 14 * (0.5 + rnd() * 0.5); g.lineTo(x, y); } g.stroke(); } });
    twigs.generateMipmaps = false; twigs.minFilter = T.LinearFilter; // smaller copies would turn the bushes black
    const cross = new T.BufferGeometry(); { const pos = [], uv = [], nor = [], idx = []; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), at = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push((u - 0.5) * 2 * c, v * 1.2, (u - 0.5) * 2 * s); uv.push(u, v); nor.push(0, 1, 0); } idx.push(at, at + 1, at + 2, at, at + 2, at + 3, at, at + 2, at + 1, at, at + 3, at + 2); } cross.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cross.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); cross.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); cross.setIndex(idx); }
    scatter(bushes, low ? 900 : 3200, 90, (x, y, z) => { const s = 0.3 + rnd() ** 2 * 0.75; return [x, y - 0.06, z, rnd() * 6.3, s, s * (0.7 + rnd() * 0.5), s]; });
    many(cross, new T.MeshStandardMaterial({ map: twigs, alphaTest: 0.35, roughness: 1 }), bushes, false);
  }

  /* ---------- boards and gates ---------- */
  const steelDark = new T.MeshStandardMaterial({ color: '#3a3d40', metalness: 0.6, roughness: 0.5 });
  const box = (sx, sy, sz, m, x, y, z, ry = 0, to = scene) => { const o = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; to.add(o); return o; };
  const sign = (tx, wide, high, bg, fg) => new T.MeshStandardMaterial({ roughness: 0.6, map: canvas(Math.round(128 * (wide / high)), 128, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(7, 7, W - 14, H - 14); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; tx.forEach((t, i) => { g.font = `800 ${tx.length > 1 && high < 1.3 ? 46 : 66}px Tajawal, sans-serif`; g.fillText(t, W / 2, (H * (i + 0.5)) / tx.length + 4, W - 24); }); }) });
  const plate = (mat, wide, high, x, y, z, yaw) => { const o = new T.Mesh(new T.PlaneGeometry(wide, high), mat); o.position.set(x, y, z); o.rotation.y = yaw; scene.add(o); return o; };
  const board = (i, lines) => {
    const p = track.P[i], k = p.side[1] !== 'rail' ? 1 : 0, at = track.spot(i, (k ? -1 : 1) * 5.4), m = sign(lines, 2.2, 1.2, '#f2efe6', '#1b3a2a');
    box(0.09, 1.6, 0.09, steelDark, at.x, at.y + 0.5, at.z); box(2.24, 1.24, 0.06, steelDark, at.x, at.y + 1.8, at.z, at.yaw);
    plate(m, 2.2, 1.2, at.x - Math.sin(at.yaw) * 0.04, at.y + 1.8, at.z - Math.cos(at.yaw) * 0.04, at.yaw + Math.PI);
  };
  const marks = []; // where the split times are taken
  for (let km = 1, i = track.start; i < track.finish; i++) if (track.P[i].s - track.P[track.start].s >= km * 1000) { board(i, [`${km} km`, `${Math.round(track.P[i].h)} m`]); marks.push([km, i]); km++; }
  for (let i = track.start; i < track.finish; i++) if (track.P[i].h < 0 && track.P[i + 1].h >= 0) board(i, ['Sea level 0 m', 'مستوى البحر']);
  for (const [i, words] of [[track.start, ['START   بداية']], [track.finish, ['FINISH   نهاية']]]) {
    const at = track.spot(i), m = sign(words, 10.4, 1.5, '#101416', '#f5f3ec'), sx = Math.cos(at.yaw), sz = -Math.sin(at.yaw);
    for (const d of [-1, 1]) { box(0.3, 6, 0.3, steelDark, at.x + sx * d * 5.2, at.y + 2.6, at.z + sz * d * 5.2, at.yaw); plate(m, 10.4, 1.5, at.x + Math.sin(at.yaw) * 0.17 * d, at.y + 5, at.z + Math.cos(at.yaw) * 0.17 * d, at.yaw + (d > 0 ? 0 : Math.PI)); }
    box(10.6, 1.6, 0.28, steelDark, at.x, at.y + 5, at.z, at.yaw);
    const check = canvas(256, 32, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#e9e6de' : '#141414'; g.fillRect(x * 16, y * 16, 16, 16); } });
    const o = plate(new T.MeshStandardMaterial({ map: check, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 7.4, 0.95, at.x, at.y + 0.07, at.z, 0);
    o.rotation.set(-Math.PI / 2 + Math.atan2(track.P[i + 1].h - track.P[i - 1].h, track.P[i + 1].s - track.P[i - 1].s), at.yaw + Math.PI, 0, 'YXZ'); o.receiveShadow = true;
  }

  /* ---------- people behind the rails ---------- */
  const crowd = [];
  {
    let tight = track.start + 80; for (let i = track.start + 80; i < track.finish - 80; i++) if (Math.abs(track.P[i].k) > Math.abs(track.P[tight].k)) tight = i;
    const spots = [track.start + 3, tight, track.finish - 4], who = ['um-khaled', 'salem', 'hamzeh', 'dana'], each = low ? 2 : 4, L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const models = await Promise.all(who.map((n) => L.loadAsync(`${w.base}people/${n}.glb`).catch(() => null)));
    models.forEach((g, m) => {
      if (!g) return;
      const k = bake(g, each * 3); scene.add(...k.parts);
      spots.forEach((s, si) => { for (let j = 0; j < each; j++) {
        const i = s + Math.round((j * who.length + m - (who.length * each) / 2) * 0.45), p = track.P[i];
        const d = p.side[0] === 'rail' && (p.side[1] !== 'rail' || si % 2) ? 1 : -1, off = d * (RAIL + 1 + ((j + m) % 3) * 0.6), at = track.spot(i, off);
        const yaw = Math.atan2(p.x - at.x, p.z - at.z) + (rnd() - 0.5) * 0.7, clip = k.clips[j % 2 && k.clips.talk ? 'talk' : 'idle'];
        crowd.push({ k, n: k.n, clip, t: rnd() * 9 });
        for (const part of k.parts) { part.setMatrixAt(k.n, M.compose(V.set(at.x, height(at.x, at.z), at.z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(1, 1, 1))); part.count = k.n + 1; }
        k.n++;
      } });
      for (const part of k.parts) part.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- the sea, the far shore, sky and sun ---------- */
  const ripple = (() => { const n = 128, d = new Uint8Array(n * n * 4), h = (x, y) => Math.sin((x * 3 + y * 1) * (6.283 / n)) * 0.5 + Math.sin((x * -2 + y * 5) * (6.283 / n) + 1) * 0.3 + Math.sin((x * 7 + y * 6) * (6.283 / n) + 2) * 0.2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; d[k] = 128 + (h(x, y) - h(x + 2, y)) * 120; d[k + 1] = 128 + (h(x, y) - h(x, y + 2)) * 120; d[k + 2] = 255; d[k + 3] = 255; } const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(700, 700); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const water = put(new T.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#1f6470', roughness: 0.16, metalness: 0.25, normalMap: ripple, normalScale: new T.Vector2(0.16, 0.16) }), false, false);
  water.position.set(0, sea, 0);

  const far = low ? 3200 : 15000, RING = far * 0.86, rings = new T.Group();
  // ridges seen through the haze, going with the camera: the west shore is another country, 15 km away
  const ridge = (from, to, base, high, color, soft, order) => {
    const pos = [], cl = [], idx = [], n = 90, a0 = new T.Color(color), a1 = new T.Color(soft);
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n, ends = smooth(Math.min(i, n - i) / 14), hi = high * ends * (0.55 + 0.6 * noise(i * 0.11 + order, 3) + 0.22 * noise(i * 0.47, order));
      pos.push(Math.sin(a) * RING, base, Math.cos(a) * RING, Math.sin(a) * RING, base + hi * RING, Math.cos(a) * RING); cl.push(a1.r, a1.g, a1.b, a0.r, a0.g, a0.b);
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = geom(pos, null, idx); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.renderOrder = order - 20; m.frustumCulled = false; rings.add(m);
  };
  const W = -Math.PI / 2; // west
  ridge(W - 1.75, W + 1.75, 0, 0.062, '#a99a9e', '#cdbfb2', 0);
  ridge(W - 1.5, W + 1.6, 0, 0.034, '#998589', '#c6b5a8', 1);
  rings.position.y = sea; scene.add(rings);

  hdr.mapping = T.EquirectangularReflectionMapping;
  const sunDir = new T.Vector3(-0.8, 0.42, 0.34).normalize();
  { const { width: Wd, data: d } = hdr.image; let m = 0, mi = 0; for (let i = 0; i < d.length / 8; i++) { const l = T.DataUtils.fromHalfFloat(d[i * 4]); if (l > m) { m = l; mi = i; } } scene.backgroundRotation.y = scene.environmentRotation.y = ((mi % Wd) / Wd - 0.5) * Math.PI * 2 - Math.atan2(sunDir.z, sunDir.x); }
  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight(), SR = low ? 42 : 90;
  sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.08;
  Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 500 });
  scene.add(sun, sun.target, hemi); scene.fog = new T.Fog('#000', 1, 2);

  /* ---------- the drift lot: our own layout ---------- */
  const lot = new T.Group(); lot.position.set(lx, ly, lz); scene.add(lot);
  const loop = []; for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; loop.push([Math.cos(a) * 41, Math.sin(a) * (23 - 8 * Math.cos(a * 2) ** 2 * (Math.abs(Math.sin(a)) > 0.7 ? 1 : 0))]); }
  const cones = [];
  {
    const floor = canvas(1024, 704, (g, Wd, H) => {
      g.fillStyle = '#4a4a4d'; g.fillRect(0, 0, Wd, H); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '170,160,150'},${rnd() * 0.12})`; g.fillRect(rnd() * Wd, rnd() * H, 3 + rnd() * 5, 3 + rnd() * 5); }
      const k = Wd / (LOT.x * 2), line = (list, color, width, dash) => { g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath(); list.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](Wd / 2 + x * k, H / 2 + z * k)); g.closePath(); g.stroke(); };
      line(loop, '#c9c6bd', 5, [28, 22]);
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(5,5,5,${0.08 + rnd() * 0.16})`; g.lineWidth = 3; g.setLineDash([]); g.beginPath(); const [x, z] = loop[(rnd() * 96) | 0]; g.arc(Wd / 2 + (x + (rnd() - 0.5) * 9) * k, H / 2 + (z + (rnd() - 0.5) * 9) * k, (5 + rnd() * 9) * k, rnd() * 6, rnd() * 6 + 1.5); g.stroke(); }
      g.strokeStyle = '#d9a514'; g.lineWidth = 7; g.strokeRect(16, 16, Wd - 32, H - 32);
    });
    const slab = new T.Mesh(new T.PlaneGeometry(LOT.x * 2, LOT.z * 2).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: floor, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); slab.position.y = 0.04; slab.receiveShadow = true; lot.add(slab);
    const wallM = new T.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.85 });
    for (const d of [-1, 1]) { box(LOT.x * 2 + 0.6, 0.8, 0.5, wallM, 0, 0.4, d * (LOT.z + 0.25), 0, lot); box(0.5, 0.8, LOT.z * 2, wallM, d * (LOT.x + 0.25), 0.4, 0, 0, lot); }
    const cone = new T.ConeGeometry(0.22, 0.7, 10).translate(0, 0.35, 0), orange = new T.MeshStandardMaterial({ color: '#ff5a0a', emissive: '#ff4a00', emissiveIntensity: 0.25, roughness: 0.6 });
    for (let i = 0; i < 96; i += 4) {
      const [x, z] = loop[i], [ax, az] = loop[(i + 95) % 96], [bx, bz] = loop[(i + 1) % 96], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (const d of i % 8 ? [6.5] : [6.5, -6.5]) { const c = new T.Mesh(cone, orange); c.castShadow = true; c.home = [x + nx * d, z + nz * d]; c.position.set(c.home[0], 0, c.home[1]); lot.add(c); cones.push(c); }
    }
    const lamp = new T.MeshBasicMaterial({ color: new T.Color(5, 4.7, 4) });
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) { const px = x * (LOT.x - 3), pz = z * (LOT.z + 3); box(0.35, 13, 0.35, steelDark, px, 6.5, pz, 0, lot); box(2.4, 0.6, 0.3, lamp, px, 13, pz, 0, lot); }
    for (const [x, z] of low ? [[-26, 0], [26, 0]] : [[-34, -20], [34, -20], [-34, 20], [34, 20]]) { const l = new T.PointLight('#ffe9c4', low ? 2600 : 1500, 130, 1.7); l.position.set(x, 14, z); lot.add(l); }
  }
  const stars = (() => { const n = 500, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, y = 0.08 + rnd() * 0.9, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * RING, y * RING, Math.sin(a) * r * RING], i * 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const o = new T.Points(g, new T.PointsMaterial({ color: '#cfd8ea', size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false })); o.frustumCulled = false; o.renderOrder = -15; scene.add(o); return o; })();

  let dark = false;
  function night(on) {
    dark = on; lot.visible = stars.visible = on; rings.visible = !on;
    scene.background = on ? new T.Color('#070b16') : hdr; scene.environment = hdr; scene.environmentIntensity = on ? 0.13 : 0.62; scene.backgroundIntensity = on ? 1 : 1.05;
    sun.color.set(on ? '#8fa6d8' : '#ffc27a'); sun.intensity = on ? 0.45 : 4.4; hemi.color.set(on ? '#31436b' : '#cfe0f5'); hemi.groundColor.set(on ? '#14100c' : '#b08a63'); hemi.intensity = on ? 0.5 : 0.55;
    scene.fog.color.set(on ? '#0a0f1c' : '#d3bca2'); scene.fog.near = low ? 200 : 350; scene.fog.far = low ? 2900 : 9000; water.material.color.set(on ? '#0a2230' : '#1f6470');
  }
  let time = 0, frames = 0;
  // every picture: the light and the far shore go along with the camera
  function update(dt, at, cam, renderer) {
    time += dt; ripple.offset.set(time * 0.012, time * 0.007);
    rings.position.set(cam.position.x, sea, cam.position.z); stars.position.copy(cam.position);
    for (const c of crowd) { if (low && frames % 2) break; c.t += dt * (low ? 2 : 1); frame(c.clip, c.t, c.k.A.array, c.n * 4); c.k.A.needsUpdate = true; }
    if (!low || frames % 2 === 0) { sun.target.position.set(at.x, at.y, at.z); sun.position.copy(sun.target.position).addScaledVector(dark ? V.set(-0.3, 0.9, 0.3).normalize() : sunDir, 250); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
    frames++;
  }
  function dispose() {
    scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); } });
    for (const t of [speck, ripple, hdr, asphalt, asphaltN]) t.dispose(); sun.shadow.map?.dispose();
  }
  return { scene, height, night, update, dispose, far, marks, loop, cones, lot: { x: lx, y: ly, z: lz } };
}
