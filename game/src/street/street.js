// Rainbow Street: real map shapes, scanned materials, everything else built here.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';
import R from '@dimforge/rapier3d-compat';
import { makePeople } from './people.js';
import { carParts } from './cars.js';
import cast from '../../content/people.json';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = (i) => document.getElementById(i),
  V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };
let seed = 7;
const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  },
  rr = (a, b) => a + (b - a) * rnd(),
  pick = (a) => a[Math.floor(rnd() * a.length)];
const phone = matchMedia('(pointer:coarse)').matches,
  low = phone || new URLSearchParams(location.search).has('low');

/* ---------- loading ---------- */
const base = import.meta.env.BASE_URL;
const raw = async (f) => {
  const r = await fetch(base + f);
  if (!r.ok || r.headers.get('content-type')?.includes('text/html')) throw new Error('missing file: ' + f);
  return r.arrayBuffer();
};
const sky = (b) => {
  const d = new HDRLoader().parse(b),
    t = new T.DataTexture(d.data, d.width, d.height, T.RGBAFormat, d.type);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = true;
  t.colorSpace = T.LinearSRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
let done = 0,
  total = 1;
const tick = () => {
  done++;
  $('bar').style.width = (done / total) * 100 + '%';
};
const load = (p) => {
  total++;
  return p.then((v) => (tick(), v));
};
const TL = new T.TextureLoader(),
  GL = new GLTFLoader();
GL.register((p) => ((p.textureLoader = new T.TextureLoader(p.options.manager)), { name: 'plain-images' })); // plain <img> loading: the page's security rules may refuse fetch() of blob: addresses
const tex = (f, srgb) => {
  const t = TL.load(base + 'tex/' + f + '.webp', tick, undefined, tick);
  total++;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = low ? 4 : 12;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  return t;
};
const pbr = (n, o = {}) => {
  const r = tex(n + '_r');
  return new T.MeshStandardMaterial({
    map: tex(n + '_d', 1),
    normalMap: tex(n + '_n'),
    roughnessMap: r,
    metalness: 0,
    vertexColors: true,
    ...o,
  });
};
const plain = (color, roughness, o = {}) => new T.MeshStandardMaterial({ color, roughness, vertexColors: true, ...o });

const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.prepend(renderer.domElement);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(55, 1, 0.08, 1600);
scene.fog = new T.Fog('#c3cfdc', 60, 1150);

const names = [
  'CoffeeCart_01',
  'covered_car',
  'street_lamp_01',
  'potted_plant_01',
  'potted_plant_02',
  'plastic_monobloc_chair_01',
  'outdoor_table_chair_set_01',
  'exterior_aircon_unit',
  'planter_pot_clay',
  'wicker_basket_01',
  'wooden_crate_01',
  'croissant',
  'standing_chalkboard_01',
  'utility_box_01',
  'metal_trash_can',
  'football',
  'industrial_wall_sconce',
  'brass_vase_01',
  'lemon',
  'food_apple_01',
  'food_avocado_01',
  'food_lime_01',
  'food_pomegranate_01',
  'sweet_potato',
  'yellow_onion',
  'bananas',
  'tree',
  'raneem',
];
const [D, hdr, ...glbs] = await Promise.all([
  load(fetch(base + 'map.json').then((r) => r.json())),
  load(raw('tex/sky.hdr').then(sky)),
  ...names.map((n) => load(raw((n === 'raneem' ? 'people/' : 'models/') + n + '.glb').then((b) => GL.parseAsync(b, '')))),
  load(R.init()),
]);
const M = Object.fromEntries(names.map((n, i) => [n, glbs[i]]));

/* ---------- light ---------- */
hdr.mapping = T.EquirectangularReflectionMapping;
const sunDir = V(-0.6, 0.62, 0.5).normalize();
{
  // turn the sky photo so its sun sits where the shadows say it is
  const W = hdr.image.width,
    H = hdr.image.height,
    d = hdr.image.data;
  let m = 0,
    mi = 0;
  for (let i = 0; i < (W * H) / 2; i++) {
    const l = T.DataUtils.fromHalfFloat ? T.DataUtils.fromHalfFloat(d[i * 4]) : d[i * 4];
    if (l > m) {
      m = l;
      mi = i;
    }
  }
  // u=0.5 looks to +x*cos..: direction for u is (cos(2pi(u-.5)), sin(2pi(u-.5)))
  const a = ((mi % W) / W - 0.5) * Math.PI * 2,
    want = Math.atan2(sunDir.z, sunDir.x),
    rot = -(want - a);
  scene.background = hdr;
  scene.environment = hdr;
  scene.backgroundRotation.y = rot;
  scene.environmentRotation.y = rot;
  scene.environmentIntensity = 1.05;
  scene.backgroundIntensity = 1.25;
}
const sun = new T.DirectionalLight('#ffe4c0', 4.5);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(low ? 2048 : 4096);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.035;
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 1, far: 240 });
scene.add(sun, sun.target);
scene.add(new T.HemisphereLight('#ffe9cf', '#c9a57a', 0.55));

/* ---------- materials ---------- */
const mats = {
  wallG: pbr('wallG', { normalScale: new T.Vector2(1.1, 1.1) }),
  wallA: pbr('wallA'),
  wallB: pbr('wallB'),
  road: pbr('road'),
  walk: pbr('walk'),
  plaster: pbr('plaster', { color: '#fff4e2' }),
  paint: plain('#ffffff', 0.5, { normalMap: null }),
  iron: plain('#1b1b1c', 0.55, { metalness: 0.5 }),
  wood: plain('#6b4426', 0.6),
  glass: plain('#1c2529', 0.06, { metalness: 0.35, envMapIntensity: 1.6 }),
  cloth: null,
  shut: pbr('shut', { metalness: 0.3 }),
  rubber: plain('#ffffff', 0.85),
  chrome: plain('#ffffff', 0.25, { metalness: 0.9 }),
  lampwhite: plain('#ffffff', 0.15, { emissive: '#ffffff', emissiveIntensity: 0.12 }),
  lampred: plain('#ffffff', 0.25),
  carglass: plain('#0c1113', 0.05, { metalness: 0.2, envMapIntensity: 1.5 }),
  car: new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  }),
  soil: pbr('plaster', { color: '#d9cbb0' }),
  plastic: plain('#ffffff', 0.42),
};
for (const k of ['wallG', 'wallA', 'wallB', 'plaster', 'cloth', 'paint']) if (mats[k]) mats[k].side = T.DoubleSide;
const SC = { wallG: 2.35, wallA: 2.2, wallB: 2.6, road: 2.4, walk: 2, shut: 1.6, cob: 2.6, plaster: 4, soil: 5 };

/* Everything still goes into one mesh per material (split into 60 m pieces so hidden parts are skipped). */
const bins = {};
const white = new T.Color('#fff');
function put(mat, geo, m, tint = white, where = null) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    p = g.attributes.position,
    n = g.attributes.normal,
    k = 1 / (SC[mat] || 1),
    v = V(),
    w = V(),
    nm = new T.Matrix3().getNormalMatrix(m);
  const key = mat + '|' + Math.floor((where ?? m.elements[12]) / 60),
    b = (bins[key] ??= { mat, p: [], n: [], u: [], c: [] });
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    w.fromBufferAttribute(n, i);
    const ax = Math.abs(w.x),
      ay = Math.abs(w.y),
      az = Math.abs(w.z),
      off = m.elements[12] * 0.37 + m.elements[14] * 0.61;
    ay > ax && ay > az
      ? b.u.push((v.x + off) * k, v.z * k)
      : ax > az
        ? b.u.push((v.z + off) * k, (v.y + m.elements[13]) * k)
        : b.u.push((v.x + off) * k, (v.y + m.elements[13]) * k);
    v.applyMatrix4(m);
    w.applyMatrix3(nm);
    w.lengthSq() < 1e-9 ? w.set(0, 1, 0) : w.normalize();
    b.p.push(v.x, v.y, v.z);
    b.n.push(w.x, w.y, w.z);
    b.c.push(tint.r, tint.g, tint.b);
  }
}
const flush = () => {
  for (const k in bins) {
    const b = bins[k],
      g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    const m = new T.Mesh(g, mats[b.mat]);
    m.castShadow = b.mat !== 'glass' && !(low && b.mat === 'paint');
    m.receiveShadow = true;
    scene.add(m);
    delete bins[k];
  }
};
const cache = {},
  box = (x, y, z) => (cache[[x.toFixed(3), y.toFixed(3), z.toFixed(3)]] ??= new T.BoxGeometry(x, y, z).toNonIndexed()),
  cyl = (a, b, h, n = 10) => (cache['c' + [a, b, h, n]] ??= new T.CylinderGeometry(a, b, h, n).toNonIndexed());
const at = (m, x, y, z, ry = 0, rx = 0, rz = 0) =>
  m.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z));
const I = new T.Matrix4(),
  C = (h) => new T.Color(h);

/* ---------- the street line and the ground ---------- */
const { x0, z0, step: S8, nx, nz, h: HH } = D.terrain;
const nat = (x, z) => {
  const u = clamp((x - x0) / S8, 0, nx - 1.001),
    v = clamp((z - z0) / S8, 0, nz - 1.001),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    g = (m, n) => HH[n * nx + m];
  return mix(mix(g(i, j), g(i + 1, j), a), mix(g(i, j + 1), g(i + 1, j + 1), a), b);
};
let line = [];
{
  // join the pieces of Rainbow Street from west to east, one point per metre
  const pts = D.roads
    .filter((r) => r.en === 'Rainbow Street')
    .flatMap((r) => r.p)
    .sort((a, b) => a[0] - b[0])
    .filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 3);
  const cv = new T.CatmullRomCurve3(
      pts.map((p) => V(p[0], 0, p[1])),
      false,
      'centripetal',
    ),
    n = Math.round(cv.getLength());
  line = cv.getSpacedPoints(n).map((p) => ({ x: p.x, z: p.z }));
  line = line.filter((p) => p.x > -190 && p.x < 215);
  const hs = line.map((p) => nat(p.x, p.z));
  line.forEach((p, i) => {
    let s = 0,
      w = 0;
    for (let k = -14; k <= 14; k++) {
      const q = hs[clamp(i + k, 0, hs.length - 1)],
        e = 15 - Math.abs(k);
      s += q * e;
      w += e;
    }
    p.h = s / w;
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l;
    p.tz = (b.z - a.z) / l;
  });
}
const near = (x, z) => {
  let d = 1e9,
    k = 0;
  for (let i = 0; i < line.length; i++) {
    const p = line[i],
      e = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (e < d) {
      d = e;
      k = i;
    }
  }
  const p = line[k];
  let t = (x - p.x) * p.tx + (z - p.z) * p.tz;
  const q = line[clamp(k + Math.sign(t), 0, line.length - 1)];
  return {
    i: k,
    d: Math.hypot(x - p.x - p.tx * t, z - p.z - p.tz * t),
    h: mix(p.h, q.h, Math.min(1, Math.abs(t))),
    side: Math.sign((x - p.x) * -p.tz + (z - p.z) * p.tx) || 1,
  };
};
const HALF = 3.1,
  KERB = 4.75; // carriageway half width, outer edge of the pavement
const plazaAt = (r) => r.side < 0 && line[r.i].x > -39 && line[r.i].x < -12; // the little square with the kiosk
const G = (x, z) => {
  const r = near(x, z),
    p = plazaAt(r);
  return r.d < HALF ? r.h : mix(r.h + 0.15, nat(x, z), smooth(p ? 14.6 : 9, p ? 27 : 24, r.d));
};
const steps = D.roads.find((r) => r.c === 'steps' && Math.abs(r.p[0][0] + 41.9) < 1),
  [sa, sb] = steps.p,
  sA = near(...sa),
  stairDir = [sb[0] - sa[0], sb[1] - sa[1]],
  stairL = Math.hypot(...stairDir);
stairDir[0] /= stairL;
stairDir[1] /= stairL;
const stairS = (x, z) => {
  const t = (x - sa[0]) * stairDir[0] + (z - sa[1]) * stairDir[1];
  return { t, d: Math.abs((x - sa[0]) * -stairDir[1] + (z - sa[1]) * stairDir[0]) };
};
const st0 = 9.9,
  hTop = sA.h + 0.15,
  hBot = nat(...sb) + 0.1,
  nSt = Math.round((hTop - hBot) / 0.165),
  run = (stairL - st0) / nSt,
  stairH = (t) => hTop - (clamp(Math.ceil((t - st0) / run), 0, nSt) * (hTop - hBot)) / nSt;
const cross = D.roads.filter((r) => r.en !== 'Rainbow Street' && r.c !== 'steps' && r.p.some((p) => near(...p).d < 60));
const segD = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
const crossD = (x, z) => {
  let m = 1e9;
  for (const r of cross) for (let i = 1; i < r.p.length; i++) m = Math.min(m, segD(x, z, r.p[i - 1], r.p[i]) - r.w / 2);
  return m;
};

const phys = new R.World({ x: 0, y: -9.81, z: 0 });
const solidMesh = (pos, idx) =>
  phys.createCollider(
    R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx ?? pos.map((_, i) => i).slice(0, pos.length / 3))),
  );
const solid = (x, y, z, hx, hy, hz, ry = 0) =>
  phys.createCollider(
    R.ColliderDesc.cuboid(hx, hy, hz)
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) }),
  );

{
  // hills: fine mesh round our stretch, coarse further out
  const ax = (a, b, f0, f1) => {
    const o = [];
    for (let v = a; v <= b;) {
      o.push(v);
      v += v >= f0 && v < f1 ? 2 : S8;
    }
    return o;
  };
  const X = ax(x0, x0 + (nx - 1) * S8, -170, 180),
    Z = ax(z0, z0 + (nz - 1) * S8, 10, 150),
    P = [],
    N = [],
    U = [],
    c = [],
    ix = [];
  for (const z of Z)
    for (const x of X) {
      const r = near(x, z);
      let y = r.d < (plazaAt(r) ? 15 : 12) ? r.h - 0.3 : G(x, z);
      if (r.d < 45) {
        const s = stairS(x, z);
        if (s.d < 3.4 && s.t > -1 && s.t < stairL + 2) y = Math.min(y, stairH(s.t + 2) - 0.5);
      }
      P.push(x, y, z);
      U.push(x / 5, z / 5);
      const k = rr(0.8, 1);
      c.push(k, k * 0.97, k * 0.9);
    }
  const W = X.length;
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i;
      ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const m = new T.Mesh(g, mats.soil);
  m.receiveShadow = true;
  scene.add(m);
  solidMesh(P, ix);
}
function ribbon(mat, pts, offs, height, uvAlong, tint = () => 1, collide = true) {
  // pts: {x,z,tx,tz}
  const P = [],
    U = [],
    c = [],
    ix = [];
  let L = 0;
  pts.forEach((p, i) => {
    if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    offs.forEach((o) => {
      const x = p.x - p.tz * o,
        z = p.z + p.tx * o;
      P.push(x, height(x, z, p, o), z);
      U.push(o / uvAlong, L / uvAlong);
      const t = tint(x, z, o);
      c.push(t, t, t);
    });
  });
  const W = offs.length;
  for (let i = 0; i < pts.length - 1; i++)
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j;
      ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    g.setIndex(ix);
    g.computeVertexNormals();
  }
  const m = new T.Mesh(g, mats[mat]);
  m.receiveShadow = true;
  scene.add(m);
  if (collide) solidMesh(P, ix);
  return m;
}
const noise = (x, z) => Math.sin(x * 0.7 + Math.sin(z * 0.9) * 1.7) * 0.5 + Math.sin(z * 1.3 + x * 0.31) * 0.5;
{
  ribbon(
    'road',
    line,
    [-HALF, -2.3, -1.2, 0, 1.2, 2.3, HALF],
    (x, z, p, o) => p.h + 0.035 * (1 - (o / HALF) ** 2),
    SC.road,
    (x, z, o) =>
      (near(x, z).i % 9 < 1 ? 0.62 : 1) *
      (1.02 + noise(x * 0.35, z * 0.35) * 0.08 - (Math.abs(o) > 3 ? 0.38 : 0) + (Math.abs(Math.abs(o) - 1.2) < 0.1 ? 0.07 : 0)),
  );
  const open = (p) => crossD(p.x, p.z) < 0.4;
  for (const s of [-1, 1]) {
    // pavements, with a kerb stone edge; dropped where side streets come in
    const side = line.map((p) => ({ ...p, gap: open({ x: p.x - p.tz * 4 * s, z: p.z + p.tx * 4 * s }) }));
    let runP = [];
    const out = () => {
      if (runP.length > 2) {
        ribbon(
          'walk',
          runP,
          s > 0 ? [HALF + 0.16, KERB, 7, 9.5] : [-9.5, -7, -KERB, -HALF - 0.16],
          (x, z, p, o) => G(x, z) + 0.005,
          SC.walk,
          (x, z) => 0.98 + noise(x * 0.5, z * 0.5) * 0.09,
        );
        for (let i = 1; i < runP.length; i++) {
          const a = runP[i - 1],
            b = runP[i],
            mx = (a.x + b.x) / 2 - a.tz * (HALF + 0.08) * s,
            mz = (a.z + b.z) / 2 + a.tx * (HALF + 0.08) * s;
          if (i % 1 === 0)
            put(
              'wallB',
              box(
                +(
                  Math.hypot(b.x - a.x - (b.tz - a.tz) * (HALF + 0.08) * s, b.z - a.z + (b.tx - a.tx) * (HALF + 0.08) * s) - 0.012
                ).toFixed(2),
                0.3,
                0.17,
              ),
              at(I, mx, (a.h + b.h) / 2 + 0.005, mz, Math.atan2(-a.tz, a.tx), 0, Math.atan2(b.h - a.h, 1)),
              C(i % 2 ? '#6f6c69' : '#63615f'),
            );
        }
      }
      runP = [];
    };
    side.forEach((p) => (p.gap ? out() : runP.push(p)));
    out();
  }
  {
    const pl = line.filter((p) => p.x > -39 && p.x < -12);
    ribbon(
      'walk',
      pl,
      [-14.3, -12, -9.4],
      (x, z) => G(x, z) + 0.005,
      SC.walk,
      (x, z) => 0.98 + noise(x * 0.5, z * 0.5) * 0.09,
    );
    for (const [a, b] of [
      [-13.2, -12.6],
      [-7.2, -6.5],
    ])
      ribbon(
        'wallB',
        pl,
        [a, b],
        (x, z) => G(x, z) + 0.012,
        1.2,
        () => 0.92,
        false,
      );
  }
  for (const r of cross) {
    const pts = [];
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let k = 0; k < l; k += 2)
        pts.push({
          x: a[0] + ((b[0] - a[0]) * k) / l,
          z: a[1] + ((b[1] - a[1]) * k) / l,
          tx: (b[0] - a[0]) / l,
          tz: (b[1] - a[1]) / l,
        });
    }
    const w = r.w / 2,
      use = pts.filter((p) => {
        const n = near(p.x, p.z).d;
        return n < 90 && n > HALF - 0.6;
      });
    if (use.length > 2)
      ribbon(
        'road',
        use,
        [-w, -w / 3, w / 3, w],
        (x, z) => {
          const n = near(x, z);
          return (n.d < 9 ? mix(n.h + 0.02, G(x, z), smooth(4, 9, n.d)) : G(x, z)) + 0.05;
        },
        SC.road,
        () => 0.8,
      );
  }
}

/* ---------- buildings ---------- */
const area = (p) =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;
const inPoly = (p, x, z) => {
  let t = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, c] = p[i],
      [e, f] = p[j];
    if (c > z !== f > z && x < ((e - a) * (z - c)) / (f - c) + a) t = !t;
  }
  return t;
};
const polyD = (p, x, z) => (inPoly(p, x, z) ? 0 : Math.min(...p.map((a, i) => segD(x, z, a, p[(i + 1) % p.length]))));
const archPath = (P, w, h, arch, cx, y) => {
  P.moveTo(cx - w / 2, y);
  P.lineTo(cx + w / 2, y);
  if (arch) {
    P.lineTo(cx + w / 2, y + h - w / 2);
    P.absarc(cx, y + h - w / 2, w / 2, 0, Math.PI, false);
  } else {
    P.lineTo(cx + w / 2, y + h);
    P.lineTo(cx - w / 2, y + h);
  }
  P.lineTo(cx - w / 2, y);
  return P;
};
const gshape = (k, f) => (cache[k] ??= ((g) => (g.index ? g.toNonIndexed() : g))(f()));
const ring = (w, h, a) =>
  gshape('r' + [w, h, a], () => {
    const s = new T.Shape(),
      W = w / 2 + 0.17,
      k = w / 2;
    s.moveTo(-W, 0);
    if (a) {
      s.lineTo(-W, h - k);
      s.absarc(0, h - k, W, Math.PI, 0, true);
    } else {
      s.lineTo(-W, h + 0.17);
      s.lineTo(W, h + 0.17);
    }
    s.lineTo(W, 0);
    s.lineTo(k, 0);
    if (a) {
      s.lineTo(k, h - k);
      s.absarc(0, h - k, k, 0, Math.PI, false);
    } else {
      s.lineTo(k, h);
      s.lineTo(-k, h);
    }
    s.lineTo(-k, 0);
    return new T.ExtrudeGeometry(s, {
      depth: 0.075,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
      curveSegments: 8,
    });
  });
const pane = (w, h, a) => gshape('p' + [w, h, a], () => new T.ShapeGeometry(archPath(new T.Shape(), w, h, a, 0, 0), 8));
const reveal = (w, h, a, d) =>
  gshape('v' + [w, h, a, d], () => {
    const pt = archPath(new T.Shape(), w, h, a, 0, 0).getPoints(8),
      P = [];
    for (let i = 0; i < pt.length - 1; i++) {
      const p = pt[i],
        q = pt[i + 1];
      P.push(p.x, p.y, 0, q.x, q.y, 0, p.x, p.y, -d, q.x, q.y, 0, q.x, q.y, -d, p.x, p.y, -d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    {
      const n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    }
    return g;
  });
function windowUnit(m, x, y, w, h, arch, shut, detail) {
  put('glass', pane(w, h, arch), at(m, x, y, -0.2));
  put('wallB', reveal(w, h, arch, 0.2), at(m, x, y, 0));
  const f = C('#e9e3d6');
  put('paint', box(0.05, h, 0.05), at(m, x, y + h / 2, -0.17), f);
  put('paint', box(w, 0.05, 0.05), at(m, x, y + h * 0.62, -0.17), f);
  for (const s of [-1, 1])
    put('paint', box(0.06, arch ? h - w / 2 : h, 0.06), at(m, x + s * (w / 2 - 0.03), y + (arch ? h - w / 2 : h) / 2, -0.17), f);
  put('wallB', box(w + 0.36, 0.11, 0.3), at(m, x, y - 0.055, 0.06));
  if (!detail) return;
  put('wallB', ring(w, h, arch), at(m, x, y, 0));
  const sh = arch ? h - w / 2 + 0.1 : h,
    sw = w / 2 + 0.02,
    closed = rnd() < 0.18;
  for (const s of [-1, 1]) {
    // louvred shutters, folded back on the wall or closed
    const sm = closed ? at(m, x + (s * sw) / 2, y, -0.06) : at(m, x + s * (w / 2 + sw / 2 + 0.04), y, 0.115, s * rr(-0.02, 0.16));
    for (const t of [-1, 1]) put('paint', box(0.06, sh, 0.035), at(sm, t * (sw / 2 - 0.03), sh / 2, 0), shut);
    for (const yy of [0.04, sh * 0.5, sh - 0.04]) put('paint', box(sw - 0.1, 0.08, 0.035), at(sm, 0, yy, 0), shut);
    const n = Math.floor(sh / (low ? 0.16 : 0.11));
    for (let i = 1; i < n; i++) put('paint', box(sw - 0.1, 0.012, 0.05), at(sm, 0, (i * sh) / n, 0, 0, 0.7), shut);
  }
}
function balcony(m, x, y, w, plants) {
  const d = 0.95;
  put('wallB', box(w, 0.14, d), at(m, x, y - 0.07, d / 2));
  put('wallB', box(w + 0.08, 0.05, d + 0.05), at(m, x, y + 0.01, d / 2));
  for (const s of [-1, 1]) {
    put('wallB', box(0.18, 0.26, 0.62), at(m, x + s * (w / 2 - 0.3), y - 0.27, 0.31));
    put('wallB', box(0.18, 0.16, 0.34), at(m, x + s * (w / 2 - 0.3), y - 0.47, 0.17));
  }
  const rail = (a, b, z, side) => {
    const L = b - a,
      n = Math.round(L / 0.13),
      c = (a + b) / 2,
      B = (sx, sy, sz, lx, ly) =>
        side ? put('iron', box(sz, sy, sx), at(m, z, y + ly, lx)) : put('iron', box(sx, sy, sz), at(m, lx, y + ly, z));
    B(L, 0.045, 0.045, c, 1.02);
    B(L, 0.025, 0.025, c, 0.12);
    B(L, 0.02, 0.02, c, 0.84);
    for (let i = 0; i <= n; i++) B(0.016, 0.95, 0.016, a + (L * i) / n, 0.55);
  };
  rail(x - w / 2 + 0.05, x + w / 2 - 0.05, d - 0.06);
  for (const s of [-1, 1]) rail(0.05, d - 0.06, x + s * (w / 2 - 0.05), 1);
  if (plants)
    for (let i = 0; i < 2; i++)
      props.push([
        pick(['potted_plant_02', 'planter_pot_clay']),
        at(m, x + rr(-w / 2 + 0.35, w / 2 - 0.35), y + 0.04, d - 0.32, rr(0, 6)),
      ]);
}
const props = [],
  lamps = [],
  boughs = [],
  fronts = [];
const SHOPS = [
    ['مخبز', 'Bakery', '#8e2f25', 0],
    ['محمصة', 'Coffee roastery', '#234b3c', 1],
    ['فلافل', 'Falafel', '#24466b', 2],
    ['مكتبة', 'Books', '#5b3a22', 3],
    ['تحف شرقية', 'Antiques', '#7a5a1e', 4],
    ['حلويات', 'Sweets', '#7b2743', 5],
    ['خضار وفواكه', 'Fruit and vegetables', '#3c5a22', 6],
  ],
  shops = [];
let nextShop = 4;
const sheet = tex('shops', 1);
const shopMats = SHOPS.map((s, i) => {
  const t = sheet.clone();
  return new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.75, roughness: 0.9 });
});
const stripe = (c) => {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 64;
  const g = k.getContext('2d');
  g.fillStyle = '#ece3d0';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = c;
  for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 32, 64);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '60,45,25' : '255,250,235'},.05)`;
    g.fillRect(rnd() * 256, 0, 1 + rnd() * 2, 64);
  }
  const t = new T.CanvasTexture(k);
  t.wrapS = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: 0.95 });
};
await Promise.all([
  document.fonts.load('700 100px "Aref Ruqaa"', 'مخبز'),
  document.fonts.load('800 100px Tajawal', 'مخبز'),
]).catch(() => {});
const signTex = (a, e, c, flat) => {
  if (flat) {
    const k = document.createElement('canvas');
    k.width = 1024;
    k.height = 208;
    const g = k.getContext('2d'),
      dark = new T.Color(c).multiplyScalar(0.45).getStyle();
    g.fillStyle = dark;
    g.fillRect(0, 0, 1024, 208);
    g.fillStyle = '#fff7e8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'rtl';
    g.font = '800 116px Tajawal,Cairo,sans-serif';
    g.fillText(a, 512, 84);
    g.direction = 'ltr';
    g.font = '500 40px Tajawal,sans-serif';
    g.fillText(e, 512, 168);
    const t = new T.CanvasTexture(k);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const k = document.createElement('canvas');
  k.width = 1024;
  k.height = 224;
  const g = k.getContext('2d');
  g.fillStyle = c;
  g.fillRect(0, 0, 1024, 224);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.07})`;
    g.fillRect(0, rnd() * 224, 1024, 1 + rnd() * 3);
  }
  g.strokeStyle = '#d9b871';
  g.lineWidth = 5;
  g.strokeRect(14, 14, 996, 196);
  g.fillStyle = '#f3e3bd';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.font = '700 124px "Aref Ruqaa","Amiri",serif';
  g.fillText(a, 512, 92);
  g.direction = 'ltr';
  g.font = '500 38px Georgia,serif';
  g.fillText(e, 512, 180);
  const t = new T.CanvasTexture(k);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const add = (geo, mat, m, cast = true) => {
  const o = new T.Mesh(geo, mat);
  o.matrixAutoUpdate = false;
  o.matrix.copy(m);
  o.castShadow = cast;
  o.receiveShadow = true;
  scene.add(o);
  return o;
};
const uvRow = 1 / 3,
  uvCol = 1 / 3;
function shop(m, x, w, h, k) {
  const aw1 = k === 6 || k === 5 || (k === 2 && nextShop++ % 2 === 0),
    [ar, en, col, cell] = SHOPS[k],
    d = 1.1,
    bk = new T.PlaneGeometry(w, h),
    u = bk.attributes.uv,
    cx = cell % 3,
    cy = 2 - Math.floor(cell / 3);
  for (let i = 0; i < 4; i++) u.setXY(i, (cx + mix(0.015, 0.985, u.getX(i))) * uvCol, (cy + mix(0.02, 0.98, u.getY(i))) * uvRow);
  const mm = at(m, x, 0, 0);
  add(bk, shopMats[k], at(mm, 0, 0.12 + h / 2, -d), false);
  const inn = C('#8a6a4a');
  for (const s of [-1, 1]) put('wood', box(0.06, h, d), at(mm, s * (w / 2 + 0.02), 0.12 + h / 2, -d / 2), inn);
  put('wood', box(w, 0.06, d), at(mm, 0, 0.13 + h, -d / 2), inn);
  put('walk', box(w, 0.12, d + 0.1), at(mm, 0, 0.05, -d / 2 + 0.05));
  for (const s of [-1, 1]) put('wood', box(0.12, h + 0.12, 0.14), at(mm, s * (w / 2 - 0.02), 0.12 + h / 2, 0.0), C(col));
  put('wood', box(w + 0.1, 0.14, 0.16), at(mm, 0, 0.12 + h, 0.0), C(col));
  const L = 1.35,
    drop = 0.62,
    len = Math.hypot(L, drop),
    aw = new T.PlaneGeometry(w + 0.5, len),
    au = aw.attributes.uv;
  for (let i = 0; i < 4; i++) au.setX(i, (au.getX(i) * (w + 0.5)) / 1.3);
  const sm = stripe(col),
    y = h + 0.42;
  if (aw1) {
    add(aw, sm, at(mm, 0, y - drop / 2, L / 2 + 0.04, 0, -Math.atan2(L, drop) + 0.0));
    const va = new T.PlaneGeometry(w + 0.5, 0.24),
      vu = va.attributes.uv;
    for (let i = 0; i < 4; i++) vu.setX(i, (vu.getX(i) * (w + 0.5)) / 1.3);
    add(va, sm, at(mm, 0, y - drop - 0.12, L + 0.04));
    for (const s of [-1, 1]) {
      put(
        'iron',
        cyl(0.014, 0.014, len, 6),
        at(mm, s * (w / 2 + 0.22), y - drop / 2 - 0.03, L / 2 + 0.04, 0, -Math.atan2(L, drop) + 0),
      );
    }
    put('wood', box(w + 0.3, 0.72, 0.08), at(mm, 0, y + 0.5, 0.07), C('#4a3220'));
    const s = add(
      new T.PlaneGeometry(w + 0.2, 0.62),
      new T.MeshStandardMaterial({ map: signTex(ar, en, col), roughness: 0.55 }),
      at(mm, 0, y + 0.5, 0.115),
      false,
    );
  } else {
    put('paint', box(w + 0.5, 0.82, 0.24), at(mm, 0, h + 0.56, 0.12), C(col).multiplyScalar(0.35));
    const t = signTex(ar, en, col, 1);
    add(
      new T.PlaneGeometry(w + 0.4, 0.74),
      new T.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.4 }),
      at(mm, 0, h + 0.56, 0.245),
      false,
    );
  }
  for (const q of [-1, 1]) props.push(['industrial_wall_sconce', at(mm, q * (w / 2 + 0.5), h - 0.2, 0.02)]);
  lamps.push(V(0, h - 0.5, 0.2).applyMatrix4(mm));
  shops.push({ m: mm, w, kind: en });
  const P = (n, px, py, pz, r = 0, s = 1) => props.push([n, at(mm, px, py, pz, r).scale(V(s, s, s)), 1]);
  const o = 0.16;
  if (k === 0) {
    P('wooden_crate_01', -w / 2 - 0.1, o, 0.55);
    P('wicker_basket_01', -w / 2 - 0.1, o + 0.36, 0.55);
    for (let i = 0; i < 7; i++)
      P('croissant', -w / 2 - 0.1 + rr(-0.11, 0.11), o + 0.44 + i * 0.012, 0.55 + rr(-0.08, 0.08), rr(0, 6));
    P('standing_chalkboard_01', w / 2 + 0.4, o, 0.8, 0.25, 0.7);
  }
  if (k === 1) {
    P('CoffeeCart_01', w / 2 + 0.9, o, 0.85, 0, 0.82);
    P('brass_vase_01', -w / 2 - 0.1, o, 0.5, 0, 0.9);
    cart = V(w / 2 + 0.9, 0, 1.6).applyMatrix4(mm);
  }
  if (k === 2 || k === 5) {
    P('outdoor_table_chair_set_01', w / 2 + 0.2, o, 1.0, Math.PI / 2, 1);
    P('plastic_monobloc_chair_01', -w / 2 - 0.3, o, 0.7, 0.4);
  }
  if (k === 3) {
    P('wooden_crate_01', -w / 2 + 0.2, o, 0.5, 0.1);
    P('wooden_crate_01', w / 2, o, 0.55, -0.2);
    P('plastic_monobloc_chair_01', w / 2 + 0.9, o, 0.7, -0.5);
  }
  if (k === 4) {
    P('brass_vase_01', -w / 2, o, 0.45, 0, 1.1);
    P('brass_vase_01', -w / 2 + 0.35, o, 0.55, 1, 0.7);
    P('brass_vase_01', w / 2, o, 0.5, 2, 0.85);
  }
  if (k === 6)
    for (const [sx, fruit] of [
      [-w / 2 - 0.05, ['food_apple_01', 'lemon', 'food_avocado_01', 'food_pomegranate_01']],
      [w / 2 + 0.1, ['food_lime_01', 'yellow_onion', 'sweet_potato', 'food_apple_01']],
    ]) {
      // two stepped stands with real fruit
      fruit.forEach((f, q) => {
        const fx = sx + (q % 2 ? 0.34 : -0.34),
          row = q >> 1,
          fm = at(mm, fx, o + (row ? 0.82 : 0.5), row ? 0.32 : 0.74, 0, 0.32);
        for (const e of [-1, 1]) {
          put('wood', box(0.62, 0.13, 0.02), at(fm, 0, 0.03, e * 0.2), C('#b98a55'));
          put('wood', box(0.02, 0.13, 0.4), at(fm, e * 0.3, 0.03, 0), C('#b98a55'));
        }
        put('wood', box(0.62, 0.02, 0.4), at(fm, 0, -0.03, 0), C('#8f6637'));
        const big = f === 'sweet_potato' || f === 'food_pomegranate_01';
        for (let a = 0; a < (big ? 5 : 7); a++)
          for (let b = 0; b < (big ? 3 : 4); b++)
            props.push([
              f,
              at(
                fm,
                (a - (big ? 2 : 3)) * (big ? 0.11 : 0.08) + rr(-0.01, 0.01),
                0.02 + rr(0, 0.035),
                (b - (big ? 1 : 1.5)) * (big ? 0.12 : 0.09) + rr(-0.01, 0.01),
                rr(0, 6),
                rr(-0.5, 0.5),
              ),
            ]);
      });
      for (const e of [-1, 1]) {
        put('wood', box(0.05, 0.82, 0.05), at(mm, sx + e * 0.62, o + 0.4, 0.2), C('#6d4b2b'));
        put('wood', box(0.05, 0.5, 0.05), at(mm, sx + e * 0.62, o + 0.22, 0.86), C('#6d4b2b'));
      }
      props.push(['bananas', at(mm, sx, o + 1.02, 0.3, rr(0, 6))]);
      const c = V(sx, 0.5, 0.5).applyMatrix4(mm);
      solid(c.x, c.y, c.z, 0.68, 0.5, 0.42, Math.atan2(mm.elements[8], mm.elements[10]));
    }
  if (k !== 6) P('potted_plant_01', -w / 2 - 0.85, o, 0.45, rr(0, 6), rr(0.8, 1));
}
let cart = null;
const shutters = ['#2f5a45', '#2e4c63', '#5e4630', '#6f8a7f', '#7c6a4d', '#8a8f8a'].map(C),
  detailed = new Set(),
  polys = [];
// What each real building looks like, noted down by eye from photos and video. k: kind, f: floors, s: ground-floor shops in order (-1 = shutter down).
const LOOK = {
  162: { k: 'mod', f: 3, s: [0, -1, 1, -1, 5, -1, 2, 3] },
  165: { k: 'mod', f: 2, s: [-1, 3] },
  413: { k: 'old', f: 2 },
  419: { k: 'mod', f: 2, s: [-1, 1, -1] },
  421: { k: 'mod', f: 1, s: [2, -1] },
  423: { k: 'old', f: 1 },
  471: { k: 'old', f: 1 },
  473: { k: 'mod', f: 3, s: [-1, 3, -1, -1, 1] },
  472: { k: 'mod', f: 3, s: [-1] },
  476: { k: 'church', f: 2 },
  487: { k: 'old', f: 1, c: '#ffffff' },
  493: { k: 'mod', f: 4, s: [-1] },
  495: { k: 'mod', f: 3, s: [1, 6, -1, 0, 5], dark: 1 },
  497: { k: 'mod', f: 3, s: [4] },
  498: { k: 'mod', f: 2, s: [0, -1] },
  540: { k: 'mod', f: 3, s: [5, -1, 2] },
  542: { k: 'old', f: 2 },
  750: { k: 'mosque', f: 2, s: [-1, 3, -1, 4, 1, -1, 0, -1] },
  550: { k: 'fins', f: 3, s: [2, -1, 5, 4, -1, 3] },
  738: { k: 'mod', f: 2, s: [-1, 6, 0, -1] },
  737: { k: 'mod', f: 3, s: [-1] },
  740: { k: 'mod', f: 3, s: [-1] },
  708: { k: 'mod', f: 3, s: [-1] },
};
const nearB = D.buildings.map((b, id) => {
  const c = b.p.reduce((s, q) => [s[0] + q[0] / b.p.length, s[1] + q[1] / b.p.length], [0, 0]);
  return { b, c, id, n: near(...c) };
});
function roofStuff(p, y, big) {
  const xs = p.map((q) => q[0]),
    zs = p.map((q) => q[1]);
  let n = big ? 5 : 2,
    t = 0;
  const spots = [];
  while (n && t++ < 60) {
    const x = rr(Math.min(...xs), Math.max(...xs)),
      z = rr(Math.min(...zs), Math.max(...zs));
    if (
      !inPoly(p, x, z) ||
      Math.min(...p.map((a, i) => segD(x, z, a, p[(i + 1) % p.length]))) < 1.1 ||
      spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.9)
    )
      continue;
    spots.push([x, z]);
    n--;
    const m = at(I, x, y, z, rr(0, 3)),
      k = rnd();
    if (k < 0.6) {
      const c = rnd() < 0.6 ? '#e8e8e4' : '#262626';
      for (const s of [-0.45, 0.45]) for (const q of [-0.45, 0.45]) put('iron', box(0.05, 0.7, 0.05), at(m, s, 0.35, q));
      put('plastic', cyl(0.62, 0.62, 1.25, 18), at(m, 0, 1.32, 0), C(c));
      put('plastic', cyl(0.3, 0.6, 0.16, 18), at(m, 0, 2.02, 0), C(c));
      put('plastic', cyl(0.2, 0.2, 0.1, 12), at(m, 0, 2.13, 0), C(c));
      for (const r of [0.95, 1.3, 1.65]) put('plastic', cyl(0.64, 0.64, 0.05, 18), at(m, 0, r, 0), C(c));
    } else if (k < 0.8) {
      put('iron', cyl(0.03, 0.03, 0.9, 6), at(m, 0, 0.45, 0));
      const dish = (cache.dish ??= new T.SphereGeometry(0.75, 20, 6, 0, Math.PI * 2, 0, 0.62).toNonIndexed());
      mats.paint.side = T.DoubleSide;
      put('paint', dish, at(m, 0, 0.75, 0.5, 0, -1.0 + Math.PI), C('#c9c9c4'));
      put('iron', cyl(0.012, 0.012, 0.7, 5), at(m, 0, 1.15, 0.2, 0, 1));
    } else {
      put('glass', box(1.9, 0.05, 1.1), at(m, 0, 0.75, 0, 0, 0.6));
      put('iron', box(1.95, 0.04, 1.15), at(m, 0, 0.72, 0, 0, 0.6));
      put('plastic', cyl(0.26, 0.26, 1.7, 14), at(m, 0, 1.25, -0.55, 0, 0, Math.PI / 2), C('#dcdcd8'));
    }
  }
  if (big && rnd() < 0.6 && spots[0]) {
    const [x, z] = spots[0];
    put('wallB', box(2.6, 2.5, 3), at(I, x, y + 1.2, z, 0.1));
  }
}
const stains = [];
const stain = (m, x, y, w, h, a = 1) => stains.push([at(m, x, y - h / 2, 0.012), w, h, a]);
function aluWindow(m, x, y, w, h, frame, bars) {
  // wide sliding window in a metal frame
  put('glass', pane(w, h, 0), at(m, x, y, -0.12));
  put('wallB', reveal(w, h, 0, 0.12), at(m, x, y, 0));
  const n = w > 1.7 ? 3 : 2;
  for (let k = 0; k <= n; k++)
    put(
      'paint',
      box(0.05, h, 0.05),
      at(m, x - w / 2 + (k === 0 ? 0.025 : k === n ? -0.025 : 0) + (w * k) / n, y + h / 2, -0.1),
      frame,
    );
  for (const q of [0.025, h - 0.025]) put('paint', box(w, 0.05, 0.05), at(m, x, y + q, -0.1), frame);
  put('wallB', box(w + 0.16, 0.07, 0.2), at(m, x, y - 0.035, 0.04), C('#cfc6b6'));
  stain(m, x, y - 0.05, w * rr(0.7, 1.1), rr(0.7, 1.6), rr(0.4, 1));
  if (bars) {
    for (let k = 0; k <= w / 0.14; k++) put('iron', box(0.014, h, 0.014), at(m, x - w / 2 + k * 0.14, y + h / 2, 0.03));
    for (const q of [0.15, h * 0.5, h - 0.15]) put('iron', box(w, 0.02, 0.02), at(m, x, y + q, 0.03));
  }
}
function shutterShop(m, x, w, h) {
  // shop with its roller shutter down
  put('shut', box(w, h, 0.05), at(m, x, 0.12 + h / 2, -0.14), C(pick(['#ffffff', '#d9d6cc', '#b9b2a2', '#9aa3a6'])));
  put('wallB', box(w, 0.12, 0.3), at(m, x, 0.05, -0.05));
  put('wallB', reveal(w, h, 0, 0.16), at(m, x, 0.12, 0));
  if (rnd() < 0.6)
    put(
      'paint',
      box(w + 0.3, 0.5, 0.14),
      at(m, x, h + 0.42, 0.07),
      C(pick(['#d8d4ca', '#3b3d40', '#7d2f28', '#2f4d66', '#c9c2b2'])),
    );
  stain(m, x, h + 0.1, w, 1.2, 0.5);
}
for (const { b, c, n, id } of nearB) {
  let p = b.p;
  if (area(p) < 0) p = [...p].reverse();
  if (Math.abs(area(p)) < 9) continue;
  const dm = Math.min(
      ...p.map((a, i) => {
        const q = p[(i + 1) % p.length];
        let m = 1e9;
        for (let t = 0; t <= 1; t += 0.1) m = Math.min(m, near(mix(a[0], q[0], t), mix(a[1], q[1], t)).d);
        return m;
      }),
    ),
    r = near(...c);
  if (id === 484) {
    detailed.add(b);
    polys.push(p);
    continue;
  } // the kiosk is built by hand below
  const lk = LOOK[id] ?? { k: 'mod', s: [-1] },
    use = dm < 21 && r.i > 30 && r.i < line.length - 30;
  if (!use) continue;
  if (dm < KERB + 0.1) {
    const L = line[r.i],
      k = (KERB + 0.1 - dm) * r.side;
    p = p.map((q) => [q[0] - L.tz * k, q[1] + L.tx * k]);
  }
  detailed.add(b);
  polys.push(p);
  const A = Math.abs(area(p)),
    small = A < 40,
    floors = small ? 1 : lk.f ? lk.f : b.est ? clamp(2 + Math.floor(rnd() * 2.4), 2, 4) : clamp(Math.round(b.h / 3.3), 1, 4);
  const y0 = dm < 13 ? Math.max(...p.filter((q) => near(...q).d < dm + 3).map((q) => G(...q))) : G(...c) + 0.1,
    base = Math.min(y0, ...p.map((q) => Math.min(nat(...q), G(...q)))) - 1,
    F = 3.45,
    H = floors * F + 0.55,
    top = y0 + H;
  const old = lk.k === 'old' || lk.k === 'church',
    mos = lk.k === 'mosque',
    mat = lk.k === 'fins' ? 'plaster' : mos ? 'wallB' : 'wallG',
    tint = C(
      lk.c ??
        (mos
          ? '#ffffff'
          : lk.k === 'fins'
            ? '#e0d2b8'
            : old
              ? pick(['#f2ece0', '#fffaf2'])
              : pick(['#efe2cb', '#e6d8c0', '#f4ead8', '#eee6d6'])),
    ),
    shut = old ? C('#e4e2da') : pick(shutters),
    arch = old || mos,
    frame = C(pick(['#3b2f26', '#c3c6c6', '#8f9496', '#2c2e30']));
  let shopNo = 0;
  p.forEach((a, i) => {
    const e = p[(i + 1) % p.length],
      dx = e[0] - a[0],
      dz = e[1] - a[1],
      L = Math.hypot(dx, dz);
    if (L < 0.15) return;
    const nx = dz / L,
      nzz = -dx / L,
      mx = (a[0] + e[0]) / 2,
      mz = (a[1] + e[1]) / 2,
      m = new T.Matrix4().makeBasis(V(nzz, 0, -nx), V(0, 1, 0), V(nx, 0, nzz)).setPosition(mx, y0, mz);
    const q = near(mx, mz),
      P = line[q.i],
      face = -(nx * (mx - P.x) + nzz * (mz - P.z)) / (q.d || 1),
      street = q.d < 15 && face > 0.75 && L > 3.4,
      holes = [],
      sh = new T.Shape();
    sh.moveTo(-L / 2, base - y0);
    sh.lineTo(L / 2, base - y0);
    sh.lineTo(L / 2, H);
    sh.lineTo(-L / 2, H);
    sh.lineTo(-L / 2, base - y0);
    const open = (x, y, w, h, ar) => {
      sh.holes.push(archPath(new T.Path(), w, h, ar, x, y));
    };
    let g0 = 0;
    if (street && q.d < 12 && !small && lk.s) {
      const ns = Math.max(1, Math.floor(L / 4.9)),
        pit = L / ns;
      for (let k = 0; k < ns; k++) {
        const w = Math.min(3.6, pit - 0.9),
          x = (k + 0.5) * pit - L / 2;
        if (w < 1.7) continue;
        const fx = m.elements[0] * x + mx + nx * 0.6,
          fz = m.elements[2] * x + mz + nzz * 0.6,
          gy = G(fx, fz) - y0;
        open(x, gy + 0.12, w, 2.62, 0);
        const kind = lk.s[shopNo++ % lk.s.length];
        fronts.push([fx, fz, kind]);
        holes.push(() => (kind < 0 ? shutterShop(at(m, 0, gy, 0), x, w, 2.62) : shop(at(m, 0, gy, 0), x, w, 2.62, kind)));
        g0 = 1;
      }
    }
    const bays = Math.floor((L - 0.5) / (old ? 2.75 : 3.1));
    if (bays > 0 && L > 2.2)
      for (let f = g0; f < floors; f++)
        for (let k = 0; k < bays; k++) {
          const x = ((k + 0.5) * L) / bays - L / 2,
            yF = f * F + (f ? 0.25 : 0);
          if (yF + y0 + 1 < G(mx + nx, mz + nzz)) continue;
          if (!street && rnd() < 0.1) continue;
          if (!old) {
            const w = mos ? 1.35 : L / bays > 2.9 ? 2.1 : 1.2,
              h = mos ? 2.5 : 1.4,
              y = yF + (mos ? 0.55 : 1.0);
            open(x, y, w, h, mos ? 1 : 0);
            holes.push(() => {
              mos ? windowUnit(m, x, y, w, h, 1, C('#ffffff'), false) : aluWindow(m, x, y, w, h, frame, f === 1 && rnd() < 0.3);
              if (street && !mos && rnd() < 0.42)
                props.push(['exterior_aircon_unit', at(m, x + rr(-0.5, 0.5), y - 0.62, 0.22).scale(V(0.6, 0.85, 0.85))]);
            });
            continue;
          }
          const bal = false && street && f && L / bays > 2.3 && (k + f) % 2 === 0 && !small,
            w = bal ? 1.15 : 1.0,
            h = bal ? 2.35 : 1.7,
            y = bal ? yF + 0.05 : yF + 0.85;
          open(x, y, w, h, arch);
          holes.push(() => {
            windowUnit(m, x, y, w, h, arch, shut, street || q.d < 14);
            if (bal) balcony(m, x, yF + 0.03, Math.min(2.4, L / bays - 0.1), rnd() < 0.75);
          });
        }
    put(mat, new T.ShapeGeometry(sh, 8), m, tint);
    holes.forEach((f) => f());
    if (street || q.d < 16)
      for (let k = 0; k < L / 2.4; k++) stain(m, rr(-L / 2 + 0.6, L / 2 - 0.6), H - 0.05, rr(0.5, 1.8), rr(0.8, 2.6), rr(0.3, 1));
    if (street) {
      if (lk.dark) put('paint', box(L + 0.1, 0.55, 0.5), at(m, 0, F + 0.35, 0.25), C('#1d2734'));
      else if (!old)
        for (let f = 1; f < floors; f++) put('wallB', box(L + 0.06, 0.3, 0.16), at(m, 0, f * F + 0.12, 0.06), C('#d9cfbd'));
      if (lk.k === 'fins')
        for (let k = 0; k <= bays; k++)
          put('plaster', box(0.34, H - F, 0.5), at(m, (k * L) / bays - L / 2, F + (H - F) / 2, 0.2), tint);
      if (old) put('wallB', box(L + 0.3, 0.16, 0.3), at(m, 0, H - 0.3, 0.1));
      if (mos) put('wallB', box(L + 0.1, 0.3, 0.2), at(m, 0, H - 0.9, 0.08));
      if (L > 6) {
        put('plastic', cyl(0.055, 0.055, H - 1, 8), at(m, L / 2 - 0.25, H / 2 - 0.2, 0.09), C('#8d8577'));
        if (rnd() < 0.8)
          props.push([
            'exterior_aircon_unit',
            at(m, -L / 2 + 1.1, F * (floors > 2 ? 2 : 1) + 0.35, 0.22).scale(V(0.6, 0.85, 0.85)),
            0,
            'exterior_aircon_unit',
          ]);
      }
    }
    put('wallB', box(L + 0.12, 0.1, 0.34), at(m, 0, H + 0.02, -0.1)); // parapet cap
    solidMesh([a[0], base, a[1], e[0], base, e[1], a[0], top, a[1], e[0], base, e[1], e[0], top, e[1], a[0], top, a[1]]);
  });
  const roof = [];
  for (const f of T.ShapeUtils.triangulateShape(
    p.map((q) => new T.Vector2(...q)),
    [],
  ))
    for (const i of [f[0], f[2], f[1]]) roof.push(p[i][0], top - 0.62, p[i][1]);
  const rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.Float32BufferAttribute(roof, 3));
  rg.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      roof.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  put('plaster', rg, I, C('#cfc4b0'), c[0]);
  if (!small) roofStuff(p, top - 0.62, true);
}
{
  // the rest of the real buildings: simple blocks with painted windows
  const k = document.createElement('canvas');
  k.width = k.height = 512;
  const g = k.getContext('2d'),
    img = await new T.ImageLoader().loadAsync(base + 'tex/wallG_d.webp');
  g.drawImage(img, 0, 0, 512, 512);
  g.fillStyle = '#d8cdb8';
  g.fillRect(150, 110, 212, 290);
  const gr = g.createLinearGradient(0, 130, 0, 380);
  gr.addColorStop(0, '#2a3338');
  gr.addColorStop(1, '#4c5960');
  g.fillStyle = gr;
  g.fillRect(172, 130, 168, 250);
  g.fillStyle = '#cfc5b2';
  g.fillRect(250, 130, 12, 250);
  g.fillRect(140, 392, 232, 20);
  const t = new T.CanvasTexture(k);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  const P = [],
    U = [],
    c = [],
    Rf = [],
    Rc = [];
  for (const { b, c: cc } of nearB) {
    if (detailed.has(b)) continue;
    let p = b.p;
    if (area(p) < 0) p = [...p].reverse();
    if (near(...cc).d < 8) continue;
    const g = p.map((q) => G(...q)),
      lo = Math.min(...g) - 1,
      top = Math.max(...g) + b.h,
      s = rr(0.78, 1),
      col = [s, s * rr(0.93, 0.99), s * rr(0.82, 0.94)];
    p.forEach((a, i) => {
      const e = p[(i + 1) % p.length],
        l = Math.hypot(e[0] - a[0], e[1] - a[1]),
        u = Math.max(1, Math.round(l / 3)),
        v = (top - lo) / 3.3;
      P.push(a[0], top, a[1], e[0], top, e[1], a[0], lo, a[1], e[0], top, e[1], e[0], lo, e[1], a[0], lo, a[1]);
      U.push(0, v, u, v, 0, 0, u, v, u, 0, 0, 0);
      for (let q = 0; q < 6; q++) c.push(...col);
    });
    for (const f of T.ShapeUtils.triangulateShape(
      p.map((q) => new T.Vector2(...q)),
      [],
    ))
      for (const i of [f[0], f[2], f[1]]) {
        Rf.push(p[i][0], top, p[i][1]);
        Rc.push(s * 0.86, s * 0.8, s * 0.7);
      }
    if (near(...cc).d < 150 && Math.abs(area(p)) > 60) roofStuff(p, top, false);
  }
  const mk = (p, c, u, m) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    if (u) g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    const o = new T.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
  };
  mk(P, c, U, new T.MeshStandardMaterial({ map: t, vertexColors: true, side: T.DoubleSide, roughness: 0.9 }));
  mk(Rf, Rc, null, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.95 }));
}

/* ---------- the stairs, garden walls, plants ---------- */
const inCells = (im, cast) => {
  // split a big instanced mesh into 40 m pieces, so the parts behind the camera cost nothing
  const by = {},
    m = new T.Matrix4(),
    c = new T.Color();
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, m);
    (by[Math.floor(m.elements[12] / 40)] ??= []).push(i);
  }
  for (const l of Object.values(by)) {
    const o = new T.InstancedMesh(im.geometry, im.material, l.length);
    l.forEach((i, k) => {
      im.getMatrixAt(i, m);
      o.setMatrixAt(k, m);
      im.getColorAt(i, c);
      o.setColorAt(k, c);
    });
    o.castShadow = cast;
    o.receiveShadow = true;
    o.computeBoundingSphere();
    scene.add(o);
  }
  im.dispose();
};
{
  const yaw = Math.atan2(stairDir[0], stairDir[1]),
    P = (t) => [sa[0] + stairDir[0] * t, sa[1] + stairDir[1] * t];
  for (let i = 0; i < nSt; i++) {
    const t = st0 + (i + 0.5) * run,
      [x, z] = P(t),
      y = stairH(t);
    put('wallB', box(3.4, 0.5, run + 0.04), at(I, x, y - 0.25, z, yaw), C(i % 2 ? '#e9e0d0' : '#ddd3c2'));
    solid(x, y - 0.25, z, 1.7, 0.25, run / 2 + 0.02, yaw);
  }
  for (const s of [-1, 1])
    for (let t = 5; t < stairL - 1; t += 2) {
      const [x, z] = P(t + 1),
        ox = x - stairDir[1] * 1.95 * s,
        oz = z + stairDir[0] * 1.95 * s,
        y = stairH(t + 0.4);
      put('wallG', box(0.42, 3.4, 2.02), at(I, ox, y - 0.85, oz, yaw));
      put('wallB', box(0.52, 0.1, 2.04), at(I, ox, y + 0.9, oz, yaw));
      solid(ox, y - 0.4, oz, 0.21, 1.4, 1, yaw);
      if (t < 21) boughs.push([V(ox, y + 0.95, oz), yaw, 2, s]);
    }
  for (const s of [-1, 1]) {
    const [x, z] = P(4.9),
      ox = x - stairDir[1] * 1.95 * s,
      oz = z + stairDir[0] * 1.95 * s;
    put('wallG', box(0.62, 3.1, 0.62), at(I, ox, hTop + 0.9, oz, yaw));
    put('wallB', box(0.76, 0.14, 0.76), at(I, ox, hTop + 2.5, oz, yaw));
  }
}
const ends = [line.findIndex((p) => p.x > -112), line.findIndex((p) => p.x > 118)];
const zone = (i, s) => {
  const a = i - ends[0];
  if (s < 0) return a > 75 && a < 102 ? 'none' : a > 52 && a < 122 ? 'fence' : a > 156 && a < 186 ? 'white' : 'wall';
  return a > 77 && a < 122 ? 'fence' : a > 168 && a < 193 ? 'fence' : 'wall';
};
for (const s of [-1, 1]) {
  let run = [],
    kind = '';
  const wall = () => {
    if (run.length > 3 && kind !== 'none') {
      const fence = kind === 'fence',
        white = kind === 'white',
        hh = fence ? rr(0.95, 1.15) : white ? 1.95 : rr(1.4, 1.9),
        lush = white || (!fence && rnd() < 0.45),
        wm = white ? 'wallB' : 'wallG';
      for (let i = 0; i < run.length - 1; i++) {
        const a = run[i],
          b = run[i + 1],
          x = (a.x + b.x) / 2,
          z = (a.z + b.z) / 2,
          y = Math.min(a.y, b.y),
          yaw = Math.atan2(b.x - a.x, b.z - a.z),
          l = Math.hypot(b.x - a.x, b.z - a.z);
        put(wm, box(0.4, hh + 1.2, l + 0.09), at(I, x, y + hh / 2 - 0.6, z, yaw), C(white ? '#ffffff' : '#e9dfcc'));
        if (rnd() < 0.7)
          for (const e of [-1, 1])
            stain(
              at(I, x, y + hh, z, yaw + (Math.PI / 2) * e).multiply(new T.Matrix4().makeTranslation(0, 0, 0.2)),
              0,
              0,
              1,
              rr(0.6, 1.3),
              rr(0.4, 1),
            );
        if (fence) {
          const f = at(I, x, y + hh + 0.09, z, yaw);
          for (const q of [0.12, 0.98]) put('iron', box(0.035, 0.035, l + 0.04), at(f, 0, q, 0));
          for (let q = 0; q < 7; q++) put('iron', box(0.018, 1.0, 0.018), at(f, 0, 0.52, (q / 7 - 0.5) * l));
          if (i % 3 === 0) put('iron', box(0.05, 1.12, 0.05), at(f, 0, 0.55, -l / 2));
          solid(x, y + hh + 0.5, z, 0.05, 0.6, l / 2, yaw);
        }
        put('wallB', box(0.52, 0.1, l + 0.1), at(I, x, y + hh + 0.04, z, yaw, Math.atan2(a.y - b.y, l)));
        solid(x, y + hh / 2, z, 0.2, hh / 2 + 0.5, l / 2, yaw);
        if (lush) boughs.push([V(x, y + hh + 0.08, z), yaw, l, s]);
      }
      const m = run[run.length >> 1],
        L = line[near(m.x, m.z).i];
      if (run.length > 9 && !white)
        props.push([
          'tree',
          at(I, m.x - L.tz * s * 3.4, m.y - 0.3, m.z + L.tx * s * 3.4, rr(0, 6)).scale(new T.Vector3().setScalar(rr(0.62, 0.85))),
        ]);
    }
    run = [];
  };
  for (let i = ends[0] - 25; i < ends[1] + 25; i++) {
    const zk = zone(i, s);
    if (zk !== kind) {
      wall();
      kind = zk;
    }
    const p = line[clamp(i, 0, line.length - 1)],
      x = p.x - p.tz * 5.4 * s,
      z = p.z + p.tx * 5.4 * s,
      st = stairS(x, z);
    if (
      fronts.some((f) => Math.hypot(f[0] - x, f[1] - z) < 8.5) ||
      polys.some((q) => polyD(q, x, z) < 0.45) ||
      crossD(x, z) < 1.2 ||
      (st.d < 2.4 && st.t > 0 && st.t < stairL)
    )
      wall();
    else run.push({ x, z, y: G(x, z) });
  }
  wall();
}
{
  // rain and dust marks under windows and along the tops of walls
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const g = k.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const x = 8 + rnd() * 112,
      l = 30 + rnd() * 96,
      e = Math.min(1, Math.min(x, 128 - x) / 26),
      q = g.createLinearGradient(0, 0, 0, l);
    q.addColorStop(0, `rgba(62,48,32,${0.15 * e})`);
    q.addColorStop(1, 'rgba(62,48,32,0)');
    g.fillStyle = q;
    g.fillRect(x, 0, 1 + rnd() * 7, l);
  }
  const t = new T.CanvasTexture(k),
    P = [],
    U = [],
    N = [],
    c = [],
    v = V(),
    n = V();
  for (const [m, w, h, a] of stains) {
    n.set(0, 0, 1).transformDirection(m);
    for (const [x, y, u, q] of [
      [-1, -1, 0, 0],
      [1, -1, 1, 0],
      [1, 1, 1, 1],
      [-1, -1, 0, 0],
      [1, 1, 1, 1],
      [-1, 1, 0, 1],
    ]) {
      v.set((x * w) / 2, (y * h) / 2, 0).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      U.push(u, q);
      N.push(n.x, n.y, n.z);
      c.push(1, 1, 1, a);
    }
  }
  const o = new T.BufferGeometry();
  for (const [n, a, q] of [
    ['position', P, 3],
    ['uv', U, 2],
    ['normal', N, 3],
    ['color', c, 4],
  ])
    o.setAttribute(n, new T.Float32BufferAttribute(a, q));
  const ms = new T.Mesh(
    o,
    new T.MeshStandardMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  ms.receiveShadow = true;
  scene.add(ms);
}
{
  // jasmine and bougainvillea: thousands of small bent petals and leaves
  const leaf = new T.BufferGeometry();
  leaf.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 0.5, 0.16, 0.45, 0, 0, 1, 0, 0, 0, 0, 0, 1, -0.5, 0.16, 0.45], 3),
  );
  leaf.computeVertexNormals();
  let per;
  const N = low ? 14000 : 60000,
    mat = () => new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.7 }),
    mesh = new T.InstancedMesh(leaf, mat(), N),
    O = new T.Object3D(),
    pal = [
      ['#c2185b', '#d81b72', '#b0124f', '#e04590'],
      ['#d9368b', '#c02a78', '#e25aa3'],
      ['#f4f1e6', '#fffdf4', '#e8e4d2'],
    ];
  let k = 0;
  const lushOf = (b) => Math.sin(b[0].x * 0.55 + b[3] * 2) + Math.sin(b[0].x * 0.23 + 1);
  {
    const keep = boughs.filter((b) => lushOf(b) > -0.35);
    boughs.length = 0;
    boughs.push(...keep);
  }
  per = Math.min(low ? 260 : 800, Math.floor(N / Math.max(1, boughs.length)));
  const cores = [];
  boughs.forEach(([p, yaw, l, s], bi) => {
    const lush = lushOf([p, yaw, l, s]);
    const size = clamp(0.75 + lush * 0.3, 0.5, 1.3);
    for (let q = 0; q < 2; q++) cores.push([p, yaw, rr(-l / 2, l / 2), size * rr(0.12, 0.17), s]);
    const flowers = pal[bi % 11 < 7 ? 0 : bi % 11 < 9 ? 1 : 2];
    for (let i = 0; i < per && k < N; i++) {
      const a = rr(-l / 2, l / 2) * 1.15,
        th = rr(-0.3, 3.4),
        r = rr(0.2, 0.44) * size * (1 + 0.5 * Math.sin((p.x + a) * 1.9)),
        hang = rnd() < 0.45 ? rr(0, 1.15) * (0.6 + 0.4 * Math.sin(p.x * 1.3 + a * 2)) : 0,
        out = Math.cos(th) * r - (hang ? 0.3 * s : 0);
      O.position.set(
        p.x + Math.sin(yaw) * a + Math.cos(yaw) * out,
        p.y + Math.sin(th) * r * 0.8 - hang,
        p.z + Math.cos(yaw) * a - Math.sin(yaw) * out,
      );
      O.rotation.set(rr(-0.9, 0.9), rr(0, 6.3), rr(-0.7, 0.7));
      const fl = rnd() < 0.42 + 0.25 * Math.sin((p.x + a) * 2.3);
      O.scale.setScalar(fl ? rr(0.055, 0.1) : rr(0.06, 0.125));
      O.updateMatrix();
      mesh.setMatrixAt(k, O.matrix);
      mesh.setColorAt(k, C(fl ? pick(flowers) : pick(['#3f6b2c', '#547f35', '#2f5524', '#6a8f42'])));
      k++;
    }
  });
  {
    const im = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 2),
      new T.MeshStandardMaterial({ color: '#22380f', roughness: 1 }),
      cores.length,
    );
    cores.forEach(([p, yaw, a, r, s], i) => {
      O.position.set(p.x + Math.sin(yaw) * a, p.y + r * 0.35, p.z + Math.cos(yaw) * a);
      O.rotation.set(0, yaw, 0);
      O.scale.set(r, r * 0.8, r * 1.5);
      O.updateMatrix();
      im.setMatrixAt(i, O.matrix);
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
  }
  mesh.count = k;
  inCells(mesh, false);
}

{
  // cypress trees
  const spots = [
      [104, -1, 9.5, 11],
      [108, -1, 11, 9],
      [186, 1, 8.5, 13],
      [189, 1, 9.5, 14.5],
      [120, 1, 9, 9],
      [176, 1, 10, 10],
      [58, -1, 11, 8],
    ],
    leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0.15], 3));
  leaf.computeVertexNormals();
  const per = low ? 1100 : 3600,
    im = new T.InstancedMesh(leaf, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9 }), per * spots.length),
    O = new T.Object3D();
  let k = 0;
  for (const [a, s, o, h] of spots) {
    const p = line[clamp(ends[0] + a, 0, line.length - 1)],
      x = p.x - p.tz * o * s,
      z = p.z + p.tx * o * s,
      y = G(x, z) - 0.2;
    put('wood', cyl(0.1, 0.16, 1.6, 8), at(I, x, y + 0.8, z), C('#54402c'));
    put('soil', cyl(0.12, h * 0.072, h * 0.9, 10), at(I, x, y + 0.8 + h * 0.45, z), C('#1b2a14'));
    for (let i = 0; i < per; i++) {
      const t = Math.pow(rnd(), 0.8),
        r =
          h *
          0.1 *
          Math.pow(Math.sin(Math.min(1, (t + 0.06) * 1.25) * Math.PI * 0.5), 0.7) *
          Math.pow(1 - t, 0.55) *
          (1.1 + 0.25 * Math.sin(t * 40 + i)) *
          rr(0.75, 1.05),
        q = rnd() * 6.283;
      O.position.set(x + Math.cos(q) * r, y + 0.7 + t * h, z + Math.sin(q) * r);
      O.rotation.set(rr(-0.45, 0.45), rnd() * 6.3, rr(-0.45, 0.45));
      O.scale.set(rr(0.05, 0.11), rr(0.3, 0.65), 1);
      O.updateMatrix();
      im.setMatrixAt(k, O.matrix);
      im.setColorAt(k++, C(pick(['#2d4524', '#38542c', '#243a1e', '#456236'])));
    }
  }
  inCells(im, false);
}
/* ---------- street things ---------- */
const onWalk = (i, s, o = 3.75) => {
  const p = line[i];
  return { x: p.x - p.tz * o * s, z: p.z + p.tx * o * s, y: p.h + (o > HALF ? 0.15 : 0.03), yaw: Math.atan2(p.tx, p.tz) };
};
const at0 = (a) => clamp(ends[0] + Math.round(a), 0, line.length - 1);
function lamp(x, y, z) {
  put('iron', cyl(0.075, 0.1, 0.5, 12), at(I, x, y + 0.25, z));
  put('iron', cyl(0.04, 0.055, 3.1, 12), at(I, x, y + 1.7, z));
  put('plastic', cyl(0.2, 0.1, 0.3, 14), at(I, x, y + 3.4, z), C('#efe9da'));
  put('iron', cyl(0.05, 0.42, 0.1, 20), at(I, x, y + 3.6, z));
  solid(x, y + 1.7, z, 0.08, 1.7, 0.08);
}
for (let a = -8, k = 0; a < 262; a += 11, k++) {
  const q = onWalk(at0(a), k % 2 ? 1 : -1, 3.62);
  if (crossD(q.x, q.z) > 0.8) lamp(q.x, q.y, q.z);
}
{
  // steel power poles with the bundle of wires that hangs all along the real street
  const poles = [-22, 14, 49, 71, 104, 133, 166, 199, 233, 268].map((a) => ({ ...onWalk(at0(a), -1, 3.95), i: at0(a) })),
    P = [],
    arms = [
      [8.8, 0.8],
      [8.35, 0.8],
      [7.9, 0.55],
    ],
    hang = (a, b, sag, n = 14) => {
      let l = a;
      for (let t = 1; t <= n; t++) {
        const u = t / n,
          v = V(mix(a.x, b.x, u), mix(a.y, b.y, u) - Math.sin(u * Math.PI) * sag, mix(a.z, b.z, u));
        P.push(l.x, l.y, l.z, v.x, v.y, v.z);
        l = v;
      }
    };
  const pin = (p, e, y) => {
    const L = line[p.i];
    return V(p.x - L.tz * e, p.y + y + 0.12, p.z + L.tx * e);
  };
  poles.forEach((p, k) => {
    const m = at(I, p.x, p.y, p.z, Math.atan2(line[p.i].tx, line[p.i].tz));
    put('chrome', cyl(0.07, 0.13, 9.2, 12), at(m, 0, 4.6, 0), C('#8d8f90'));
    for (const [y, w] of arms) {
      put('iron', box(w * 2, 0.08, 0.08), at(m, 0, y, 0));
      for (const e of [-1, -0.4, 0.4, 1]) put('plastic', cyl(0.035, 0.05, 0.14, 8), at(m, e * w, y + 0.1, 0), C('#6b3f2a'));
    }
    const arm = at(m, 0, 7.1, 0);
    put('chrome', cyl(0.03, 0.035, 1.9, 8), at(arm, -0.8, 0.25, 0, 0, 0, 1.2), C('#9a9c9d'));
    put('plastic', box(0.6, 0.12, 0.24), at(arm, -1.85, 0.6, 0, 0, 0, -0.15), C('#a9aaa8'));
    solid(p.x, p.y + 4, p.z, 0.12, 4, 0.12);
    const q = poles[k + 1];
    if (q)
      for (const [y, w] of arms)
        for (const e of [-1, -0.4, 0.4, 1]) hang(pin(p, e * w, y), pin(q, e * w, y), 0.45 + Math.abs(e) * 0.15);
    for (let d = 0; d < 3; d++) {
      const b = onWalk(clamp(p.i + Math.round(rr(-9, 9)), 0, line.length - 1), d === 0 ? -1 : 1, d === 0 ? 5.3 : 6.2);
      hang(pin(p, 0, 7.7), V(b.x, b.y + rr(4.6, 7), b.z), 0.5);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#17140f' })));
}
const COL = ['#e9eaea', '#e9eaea', '#b9bdc0', '#8b9094', '#3c4146', '#17191b', '#7b1a1e', '#24406b', '#5d6f62', '#c9c3b4'],
  parked = [];
{
  let last = -99;
  for (let a = -20; a < 262; a += 1) {
    const q = onWalk(at0(a), 1, 2.28),
      kd = rnd() < 0.5 ? 'saloon' : rnd() < 0.8 ? 'hatch' : 'van';
    if (
      a - last < 5.1 ||
      crossD(q.x, q.z) < 3.2 ||
      fronts.some(
        (f) =>
          (f[2] === 6 || f[2] === 1 || f[2] === 0) &&
          Math.hypot(f[0] - q.x, f[1] - q.z) < 9.5 &&
          near(f[0], f[1]).side > 0 &&
          Math.abs(near(f[0], f[1]).i - at0(a)) < 3.6,
      )
    )
      continue;
    if (rnd() < 0.16) {
      last = a - 2.5;
      continue;
    }
    last = a + rr(0, 0.7);
    const m = at(I, q.x, q.y - 0.01, q.z, q.yaw + rr(-0.03, 0.03));
    for (const [mt, g, l, c] of carParts(kd, pick(COL))) put(mt, g, m.clone().multiply(l), c, q.x);
    solid(q.x, q.y + 0.6, q.z, 0.88, 0.6, 2.1, q.yaw);
    parked.push(a);
  }
}
{
  // the little square: police kiosk, flags, benches, pots, railing with the view
  const P = (a, o, y = 0) => {
      const q = onWalk(at0(a), -1, o),
        g = G(q.x, q.z);
      return at(I, q.x, g + y, q.z, q.yaw + Math.PI / 2);
    },
    w = C('#f1f0ec');
  {
    const m = P(93, 5.9);
    put('plaster', box(2.5, 2.5, 2.0), at(m, 0, 1.25, 0), w);
    put('plastic', box(2.9, 0.14, 2.4), at(m, 0, 2.57, 0), w);
    put('paint', box(2.7, 0.42, 2.2), at(m, 0, 2.3, 0), C('#e7e9ea'));
    for (const e of [-1, 1]) {
      put('glass', box(0.75, 0.8, 0.03), at(m, e * 0.72, 1.45, 1.005));
      put('glass', box(0.03, 0.8, 1.1), at(m, e * 1.255, 1.45, 0.2));
    }
    put('paint', box(0.7, 1.9, 0.04), at(m, 0, 0.98, 1.005), C('#d5d8da'));
    const e = m.elements;
    solid(e[12], e[13] + 1.25, e[14], 1.25, 1.25, 1, Math.atan2(e[8], e[10]));
    const t = signTex('الشرطة السياحية', 'Tourist police', '#2a6f9e', 1);
    for (const [z, ry] of [
      [1.112, 0],
      [-1.112, Math.PI],
    ])
      add(new T.PlaneGeometry(2.3, 0.38), new T.MeshStandardMaterial({ map: t, roughness: 0.5 }), at(m, 0, 2.3, z, ry), false);
  }
  const fl = document.createElement('canvas');
  fl.width = 256;
  fl.height = 128;
  {
    const g = fl.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 43);
    g.fillStyle = '#fff';
    g.fillRect(0, 43, 256, 42);
    g.fillStyle = '#007a3d';
    g.fillRect(0, 85, 256, 43);
    g.fillStyle = '#ce1126';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(128, 64);
    g.lineTo(0, 128);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7 - Math.PI / 2,
        r = i % 2 ? 4.5 : 10;
      g.lineTo(43 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.fill();
  }
  const ft = new T.CanvasTexture(fl);
  ft.colorSpace = T.SRGBColorSpace;
  const fm = new T.MeshStandardMaterial({ map: ft, side: T.DoubleSide, roughness: 0.8 }),
    fg = new T.PlaneGeometry(1.5, 0.75, 14, 4);
  {
    const p = fg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 1.5 + 0.5;
      p.setX(i, u * 1.25);
      p.setZ(i, Math.sin(u * 7) * 0.1 * u);
      p.setY(i, p.getY(i) - u * u * 0.3);
    }
    fg.computeVertexNormals();
  }
  for (const a of [90.2, 95.6]) {
    const m = P(a, 4.9);
    put('chrome', cyl(0.03, 0.04, 5.4, 10), at(m, 0, 2.7, 0), C('#c9cccd'));
    add(fg, fm, at(m, 0, 4.9, 0, rr(-0.3, 0.3)));
  }
  for (const [a, o, r] of [
    [80, 9.4, 0.5],
    [84.5, 11.6, -0.2],
    [89, 9.2, 0.3],
  ]) {
    const m = P(a, o).multiply(new T.Matrix4().makeRotationY(r));
    put('wallB', box(2.5, 0.42, 0.7), at(m, 0, 0.21, 0), C('#d8d0c0'));
    put('wallB', box(2.6, 0.08, 0.82), at(m, 0, 0.46, 0));
    const e = m.elements;
    solid(e[12], e[13] + 0.25, e[14], 1.25, 0.25, 0.38, Math.atan2(e[8], e[10]));
  }
  for (const [a, o] of [
    [79, 6.6],
    [82.5, 6.4],
    [86, 6.6],
    [99, 7.5],
    [98.5, 10],
  ])
    props.push(['potted_plant_01', P(a, o).scale(V(1.9, 1.7, 1.9)), 1]);
  for (const [a, o] of [
    [79.5, 12.6],
    [92, 12.7],
  ]) {
    const e = P(a, o).elements;
    lamp(e[12], e[13], e[14]);
  }
  for (let a = 77; a < 102; a += 1) {
    const m = P(a + 0.5, 14.05),
      e = m.elements;
    put('chrome', box(1.12, 0.05, 0.05), at(m, 0, 1.02, 0), C('#b5b8ba'));
    for (const y of [0.35, 0.68]) put('chrome', box(1.12, 0.025, 0.025), at(m, 0, y, 0), C('#b5b8ba'));
    if (a % 2) put('chrome', box(0.06, 1.05, 0.06), at(m, 0, 0.52, 0), C('#9fa2a4'));
    solid(e[12], e[13] + 0.7, e[14], 0.6, 0.8, 0.05, Math.atan2(e[8], e[10]));
  }
  props.push(
    ['tree', P(97, 11.8).scale(V(0.55, 0.55, 0.55))],
    ['covered_car', at(I, onWalk(at0(-6), -1, 2.2).x, line[at0(-6)].h, onWalk(at0(-6), -1, 2.2).z, onWalk(at0(-6), 1).yaw), 1],
  );
  {
    const m = P(76.2, 4.6),
      t = signTex('شارع الرينبو', 'RAINBOW ST.', '#2d4f94', 1);
    add(new T.PlaneGeometry(1.0, 0.24), new T.MeshStandardMaterial({ map: t, roughness: 0.4 }), at(m, 0, 1.55, 0.36), false);
  }
}
{
  // the mosque's minaret and the cross on the church
  const q = onWalk(at0(188), -1, 9.5),
    m = at(I, q.x, q.y, q.z),
    W = C('#fffaf0'),
    D2 = C('#d9ccb4');
  let y = 0;
  const seg = (a, b, h, n, c = W) => {
    put('wallB', cyl(a, b, h, n), at(m, 0, y + h / 2, 0), c);
    y += h;
  };
  put('wallB', box(3, 11, 3), at(m, 0, 5.5, 0), W);
  y = 11;
  seg(1.25, 1.45, 1, 8, D2);
  for (let i = 0; i < 4; i++) {
    seg(1.2, 1.2, 1.5, 12);
    seg(1.26, 1.26, 0.22, 12, D2);
  }
  seg(1.75, 1.25, 0.5, 16, D2);
  seg(1.8, 1.8, 0.9, 16);
  for (let i = 0; i < 2; i++) {
    seg(1, 1, 1.4, 12);
    seg(1.06, 1.06, 0.2, 12, D2);
  }
  seg(1.4, 1.02, 0.4, 16, D2);
  seg(1.45, 1.45, 0.7, 16);
  seg(0.7, 0.7, 1.5, 12);
  seg(0.05, 0.85, 1.7, 14);
  put('chrome', cyl(0.025, 0.025, 1.1, 8), at(m, 0, y + 0.4, 0), C('#d9b14a'));
  put('chrome', new T.TorusGeometry(0.22, 0.035, 8, 20, 5), at(m, 0, y + 1.15, 0, 0, 0, 2.2), C('#d9b14a'));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    put('glass', box(0.22, 0.9, 0.05), at(m, Math.sin(a) * 1.2, 14.6, Math.cos(a) * 1.2, a));
  }
  const c = nearB[476].c,
    h = near(...c).h + 9.6;
  put('wallB', box(0.22, 2.6, 0.22), at(I, c[0], h, c[1]));
  put(
    'wallB',
    box(1.5, 0.22, 0.22),
    at(I, c[0], h + 0.45, c[1], near(...c).i ? Math.atan2(-line[near(...c).i].tz, line[near(...c).i].tx) : 0),
  );
}
for (const [i, s, n] of [
  [ends[0] + 40, 1, 'metal_trash_can'],
  [ends[0] + 122, 1, 'metal_trash_can'],
  [ends[0] + 135, -1, 'utility_box_01'],
]) {
  const q = onWalk(i, s, 4.3);
  props.push([n, at(I, q.x, q.y, q.z, q.yaw + (Math.PI / 2) * s), 1, n === 'metal_trash_can' ? 'metal_trash_can_rust' : null]);
}
const one = {
  bananas: /bunch/,
  metal_trash_can: /rust/,
  shrub_02: /_a$/,
  football: /inflated/,
  exterior_aircon_unit: /rusted/,
  pachira_aquatica_01: /_a/,
};
{
  // one instanced mesh for each kind of prop part
  const by = {};
  for (const [n, m, hard] of props) {
    (by[n] ??= []).push(m);
    if (hard && n !== 'croissant' && n !== 'wicker_basket_01') {
      M[n].box ??= new T.Box3().setFromObject(M[n].scene);
      const b = M[n].box,
        c = b.getCenter(V()),
        z = b.getSize(V()),
        p = V(),
        q = new T.Quaternion(),
        s = V();
      m.decompose(p, q, s);
      c.multiply(s).applyQuaternion(q).add(p);
      if (n === 'street_lamp_01') z.set(0.35, z.y, 0.35);
      if (n === 'potted_plant_01') z.set(0.4, z.y, 0.4);
      phys.createCollider(
        R.ColliderDesc.cuboid((z.x * s.x) / 2, (z.y * s.y) / 2, (z.z * s.z) / 2)
          .setTranslation(c.x, c.y, c.z)
          .setRotation(q),
      );
    }
  }
  for (const n in by) {
    M[n].scene.updateMatrixWorld(true);
    M[n].scene.traverse((o) => {
      if (!o.isMesh) return;
      let q = o,
        nm = '';
      while (q) {
        nm += ' ' + q.name;
        q = q.parent;
      }
      if (
        one[n] &&
        !nm
          .trim()
          .split(' ')
          .some((w) => one[n].test(w))
      )
        return;
      const mt = o.material;
      if (mt.transparent && n !== 'street_lamp_01') {
        mt.transparent = false;
        mt.alphaTest = 0.45;
      }
      if (n === 'tree' && mt.name === 'leaves') {
        mt.color.set('#c8d8a0');
        mt.side = T.DoubleSide;
      }
      const cells = {};
      by[n].forEach((m) => (cells[Math.floor(m.elements[12] / 45)] ??= []).push(m));
      for (const l of Object.values(cells)) {
        const im = new T.InstancedMesh(o.geometry, mt, l.length);
        l.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
        im.castShadow = !/^(food|lemon|yellow|sweet|croissant|exterior|industrial)/.test(n);
        im.receiveShadow = true;
        im.computeBoundingSphere();
        scene.add(im);
      }
    });
  }
}
{
  // string lights and cables over the street
  const P = [],
    bulbs = [];
  for (let i = ends[0] + 134; i < ends[0] + 180; i += 11) {
    const a = onWalk(i, -1, 5),
      b = onWalk(i + 6, 1, 5),
      y = 5.6;
    let l = null;
    for (let t = 0; t <= 24; t++) {
      const u = t / 24,
        v = V(mix(a.x, b.x, u), mix(a.y, b.y, u) + y - Math.sin(u * Math.PI) * 0.75, mix(a.z, b.z, u));
      if (l) P.push(l.x, l.y, l.z, v.x, v.y, v.z);
      l = v;
      if (t % 2 === 1) bulbs.push(v);
    }
  }
  if (0)
    for (let i = 2; i < line.length - 30; i += 26)
      for (const o of [0, 0.22, 0.5]) {
        let l = null;
        for (let t = 0; t <= 14; t++) {
          const p = line[Math.min(line.length - 1, i + Math.round((t * 26) / 14))],
            u = t / 14,
            v = V(p.x + p.tz * 5.1, p.h + 7.2 + o - Math.sin(u * Math.PI) * (0.6 + o * 0.4), p.z - p.tx * 5.1);
          if (l) P.push(l.x, l.y, l.z, v.x, v.y, v.z);
          l = v;
        }
      }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#17140f' })));
  const im = new T.InstancedMesh(
    new T.SphereGeometry(0.045, 8, 6),
    new T.MeshStandardMaterial({ color: '#ffcf80', emissive: '#ff9a2e', emissiveIntensity: 3.2 }),
    bulbs.length,
  );
  bulbs.forEach((v, i) => im.setMatrixAt(i, new T.Matrix4().setPosition(v.x, v.y - 0.07, v.z)));
  im.frustumCulled = false;
  scene.add(im);
}
flush();
const glow = lamps.slice(0, low ? 0 : 5).map((p) => {
  const l = new T.PointLight('#ffb765', 9, 6, 2);
  l.position.copy(p);
  scene.add(l);
  return l;
});
{
  // the hills across the valley: a picture on a big curved wall
  const t = TL.load(base + 'tex/hill.webp');
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.MirroredRepeatWrapping;
  t.repeat.x = 5;
  t.anisotropy = 8;
  const m = new T.Mesh(
    new T.CylinderGeometry(690, 690, 270, 96, 1, true),
    new T.MeshBasicMaterial({ map: t, transparent: true, side: T.BackSide, fog: false, color: '#c9bfb4' }),
  );
  m.position.set(0, 58, 60);
  m.renderOrder = -1;
  scene.add(m);
}

/* ---------- things you can push ---------- */
const loose = [];
function drop(n, x, y, z, shape, mass, scale = 1, filter) {
  const o = new T.Group();
  M[n].scene.updateMatrixWorld(true);
  M[n].scene.traverse((q) => {
    if (q.isMesh) {
      let nm = q.name + ' ' + (q.parent?.name ?? '');
      if (filter && !filter.test(nm)) return;
      const c = new T.Mesh(q.geometry, q.material);
      c.applyMatrix4(q.matrixWorld);
      c.castShadow = c.receiveShadow = true;
      o.add(c);
    }
  });
  const b = new T.Box3().setFromObject(o),
    c = b.getCenter(V()),
    s = b.getSize(V());
  o.children.forEach((k) => k.position.sub(c));
  o.scale.setScalar(scale);
  scene.add(o);
  const body = phys.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(x, y + (s.y * scale) / 2, z)
      .setLinearDamping(0.25)
      .setAngularDamping(0.7),
  );
  phys.createCollider(
    (shape === 'ball'
      ? R.ColliderDesc.ball((Math.max(s.x, s.y) * scale) / 2)
      : R.ColliderDesc.cuboid((s.x * scale) / 2, (s.y * scale) / 2, (s.z * scale) / 2)
    )
      .setMass(mass)
      .setRestitution(shape === 'ball' ? 0.65 : 0.1)
      .setFriction(0.7),
    body,
  );
  loose.push([o, body]);
}
const home = ends[0] + 64;
{
  const f = onWalk(ends[0] + 87, -1, 8);
  drop('football', f.x, G(f.x, f.z) + 0.1, f.z, 'ball', 0.43, 1, /inflated/);
}

/* ---------- the walker: Raneem, from the characters work ---------- */
const me = M.raneem.scene;
me.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  }
});
scene.add(me);
const mixer = new T.AnimationMixer(me),
  act = Object.fromEntries(M.raneem.animations.map((a) => [a.name.toLowerCase(), mixer.clipAction(a)]));
for (const k of ['idle', 'walk', 'run']) {
  act[k].play();
  act[k].setEffectiveWeight(k === 'idle' ? 1 : 0);
}
const body = phys.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()),
  capsule = phys.createCollider(R.ColliderDesc.capsule(0.58, 0.3), body),
  ctl = phys.createCharacterController(0.03);
ctl.enableAutostep(0.36, 0.16, false);
ctl.enableSnapToGround(0.45);
ctl.setMaxSlopeClimbAngle(0.95);
ctl.setApplyImpulsesToDynamicBodies(true);
ctl.setCharacterMass(60);
const pos = V(),
  vel = V();
let vy = 0,
  face = 0,
  yaw = 0,
  pitch = 0.12,
  ground = true,
  speed = 0,
  dist = 3.6;
const reset = (i = home, s = 1, o = 0.6) => {
  const q = onWalk(i, s, o);
  pos.set(q.x, q.y + 1.0, q.z);
  vy = 0;
  yaw = face = q.yaw;
  body.setTranslation(pos, true);
  vel.set(0, 0, 0);
};
reset();
const key = {},
  st = { x: 0, y: 0 };
let jump = false,
  lit = 0;
addEventListener('keydown', (e) => {
  key[e.code] = 1;
  if (/Arrow|Space/.test(e.code)) e.preventDefault();
  if (e.code === 'Space') jump = true;
});
addEventListener('keyup', (e) => (key[e.code] = 0));
addEventListener('blur', () => {
  for (const k in key) key[k] = 0;
});
const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => cv.setPointerCapture(e.pointerId));
cv.addEventListener('pointermove', (e) => {
  if (cv.hasPointerCapture(e.pointerId)) {
    yaw -= e.movementX * 0.0045;
    pitch = clamp(pitch + e.movementY * 0.0035, -0.5, 1.1);
  }
});
cv.addEventListener(
  'wheel',
  (e) => {
    dist = clamp(dist + e.deltaY * 0.003, 1.8, 9);
  },
  { passive: true },
);
const pad = $('pad'),
  kn = pad.firstElementChild,
  mv = (e) => {
    const r = pad.getBoundingClientRect();
    let a = (e.clientX - r.left - 60) / 50,
      b = (e.clientY - r.top - 60) / 50;
    const l = Math.max(1, Math.hypot(a, b));
    st.x = a / l;
    st.y = b / l;
    kn.style.transform = `translate(${st.x * 36}px,${st.y * 36}px)`;
  };
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  mv(e);
};
pad.onpointermove = (e) => pad.hasPointerCapture(e.pointerId) && mv(e);
pad.onpointerup = pad.onpointercancel = () => {
  st.x = st.y = 0;
  kn.style.transform = '';
};
$('jump').onclick = () => (jump = true);
const stops = [
  [home, -1, 1.2],
  [ends[0] + 79, -1, 5.4, 'square'],
  [near(...sa).i - 1, -1, 3.9, 'stairs'],
  [ends[0] + 128, -1, 1.2],
];
let stop = 0;
$('next').onclick = () => {
  stop = (stop + 1) % stops.length;
  go(stops[stop]);
};
const go = (s) => {
  reset(...s);
  {
    const n = near(pos.x, pos.z).i;
    for (const c of traffic) if (Math.abs(c.i - n) < 9) c.i = Math.max(1, n - 30);
  } // never land inside a moving car
  if (s[3] === 'square') {
    yaw = face = Math.PI * 0.72;
  }
  if (s[3] === 'stairs') {
    const t = 13;
    pos.set(sa[0] + stairDir[0] * t, stairH(t) + 1.0, sa[1] + stairDir[1] * t);
    body.setTranslation(pos, true);
    yaw = face = Math.atan2(stairDir[0], stairDir[1]);
  }
};
const camRay = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
phys.timestep = 1 / 60;
phys.step(); // so that the walls and props can be felt before people are placed
shops.sort(
  (a, b) =>
    Math.hypot(a.m.elements[12] - line[home].x, a.m.elements[14] - line[home].z) -
    Math.hypot(b.m.elements[12] - line[home].x, b.m.elements[14] - line[home].z),
); // the nearest shop of each kind gets the seller
const traffic = [
  ['saloon', '#f2c418', 1, 20],
  ['hatch', '#e9eaea', 0, 150],
].map(([kd, col, taxi, a]) => {
  // a taxi and another car drive down the one-way street
  const by = {};
  for (const [mt, g, l, c] of carParts(kd, col, taxi)) {
    const q = g.clone().applyMatrix4(l),
      n = q.attributes.position.count,
      k = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k.set([c.r, c.g, c.b], i * 3);
    q.setAttribute('color', new T.BufferAttribute(k, 3));
    q.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    (by[mt] ??= []).push(q);
  }
  const o = new T.Group();
  for (const mt in by) {
    const m = new T.Mesh(mergeGeometries(by[mt]), mats[mt]);
    m.castShadow = m.receiveShadow = true;
    o.add(m);
  }
  scene.add(o);
  const b = phys.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  phys.createCollider(R.ColliderDesc.cuboid(0.88, 0.6, 2.1), b);
  return { o, b, i: ends[0] + a, v: 0 };
});
const E3 = new T.Euler();
function drive(dt) {
  for (const c of traffic) {
    let want = 5.5;
    const ahead = (x, z) => {
      const n = near(x, z),
        off = n.d * n.side,
        g = n.i - c.i;
      if (g > 0 && g < 11 && off > -2.7 && off < 1.2) want = Math.min(want, g < 5 ? 0 : (g - 5) * 0.9);
    };
    ahead(pos.x, pos.z);
    for (const p of people.all) ahead(p.x, p.z);
    for (const d of traffic) if (d !== c && d.i > c.i && d.i - c.i < 13) want = Math.min(want, Math.max(0, d.i - c.i - 6.5));
    c.v += clamp(want - c.v, -9 * dt, 2 * dt);
    c.i += c.v * dt;
    if (c.i > ends[1] + 60) c.i = Math.max(4, ends[0] - 60);
    const a = clamp(c.i, 1, line.length - 3),
      k = a | 0,
      f = a - k,
      p = line[k],
      q = line[k + 1],
      w = -0.85,
      x = mix(p.x - p.tz * w, q.x - q.tz * w, f),
      z = mix(p.z + p.tx * w, q.z + q.tx * w, f),
      y = mix(p.h, q.h, f) + 0.03;
    E3.set(-Math.atan2(q.h - p.h, 1), Math.atan2(mix(p.tx, q.tx, f), mix(p.tz, q.tz, f)), 0, 'YXZ');
    c.o.position.set(x, y, z);
    c.o.quaternion.setFromEuler(E3);
    c.b.setNextKinematicTranslation({ x, y: y + 0.7, z });
    c.b.setNextKinematicRotation(c.o.quaternion);
  }
}
const people = await makePeople(
  { scene, cam, phys, R, line, ends, G, onWalk, shops, low, ball: loose[0][1], player: () => ({ x: pos.x, z: pos.z, speed }) },
  cast,
  async (n) => M[n] ?? GL.parseAsync(await raw('people/' + n + '.glb'), ''),
);
const hooks = [];
function step(dt) {
  const f = (key.ArrowUp || key.KeyW || 0) - (key.ArrowDown || key.KeyS || 0) - st.y,
    r = (key.ArrowRight || key.KeyD || 0) - (key.ArrowLeft || key.KeyA || 0) + st.x,
    l = Math.hypot(f, r),
    fast = key.ShiftLeft || key.ShiftRight || Math.hypot(st.x, st.y) > 0.96,
    want = l > 0.08 ? Math.min(1, l) * (fast ? 3.9 : 1.5) : 0;
  if (want) {
    const a = yaw + Math.atan2(-r, f);
    let d = ((((a - face + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    face += d * Math.min(1, dt * 9);
    if (!key.ArrowDown && !key.KeyS && st.y < 0.3) yaw += clamp(d, -1, 1) * 0 - r * dt * 0.75;
  }
  speed += (want - speed) * Math.min(1, dt * 8);
  vy = ground ? -0.1 : vy - 14 * dt;
  if (jump && ground) vy = 5;
  jump = false;
  const n = near(pos.x, pos.z);
  if (n.i <= ends[0]) {
    pos.x += 0.05;
  }
  let mx = Math.sin(face) * speed * dt,
    mz = Math.cos(face) * speed * dt;
  {
    const q = near(pos.x + mx, pos.z + mz);
    if ((q.i < ends[0] && q.i <= n.i) || (q.i > ends[1] && q.i >= n.i) || (q.d > 44 && q.d > n.d)) {
      mx = mz = 0;
      $('msg').textContent = 'The street ends here.';
    } else $('msg').textContent = '';
  }
  ctl.computeColliderMovement(capsule, { x: mx, y: vy * dt, z: mz });
  const m = ctl.computedMovement();
  ground = ctl.computedGrounded();
  pos.set(pos.x + m.x, pos.y + m.y, pos.z + m.z);
  if (pos.y < nat(pos.x, pos.z) - 6) reset();
  body.setNextKinematicTranslation(pos);
  if (lit++ % 40 === 0 && glow.length) {
    lamps.sort((a, b) => a.distanceToSquared(pos) - b.distanceToSquared(pos));
    glow.forEach((l, i) => l.position.copy(lamps[i]));
  }
  for (const f of hooks) f(dt);
  people.update(dt);
  drive(dt);
  phys.timestep = dt;
  phys.step();
  for (const [o, b] of loose) {
    o.position.copy(b.translation());
    o.quaternion.copy(b.rotation());
  }
  me.position.set(pos.x, pos.y - 0.91, pos.z);
  me.rotation.y = face;
  const w = clamp(speed / 1.1, 0, 1),
    rn = smooth(1.7, 3, speed);
  act.idle.setEffectiveWeight(1 - w);
  act.walk.setEffectiveWeight(w * (1 - rn));
  act.run.setEffectiveWeight(rn);
  act.walk.timeScale = clamp(speed / 1.2, 0.6, 1.6);
  act.run.timeScale = clamp(speed / 2.9, 0.8, 1.5);
  mixer.update(dt);
  const tx = pos.x - Math.cos(yaw) * 0.35,
    ty = pos.y + 0.68,
    tz = pos.z + Math.sin(yaw) * 0.35,
    dx = -Math.sin(yaw) * Math.cos(pitch),
    dy = Math.sin(pitch),
    dz = -Math.cos(yaw) * Math.cos(pitch);
  camRay.origin = { x: tx, y: ty, z: tz };
  camRay.dir = { x: dx, y: dy, z: dz };
  const hit = phys.castRay(camRay, dist + 0.3, true, undefined, undefined, capsule, body),
    d = hit ? Math.max(0.6, hit.timeOfImpact - 0.25) : dist;
  cam.position.set(tx + dx * d, ty + dy * d, tz + dz * d);
  cam.lookAt(tx, ty + 0.05, tz);
  me.visible = d > 0.9;
  {
    const sx = pos.x + Math.sin(yaw) * 18,
      sz = pos.z + Math.cos(yaw) * 18;
    if (Math.hypot(sx - sun.target.position.x, sz - sun.target.position.z) > 5) {
      sun.target.position.set(sx, pos.y, sz);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 110);
}
/* ---------- picture ---------- */
const comp = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })),
  ao = new N8AOPass(scene, cam, 4, 4);
ao.configuration.aoRadius = 1.6;
ao.configuration.distanceFalloff = 1;
ao.configuration.intensity = 2.6;
ao.configuration.halfRes = true;
ao.configuration.gammaCorrection = false;
ao.setQualityMode(low ? 'Performance' : 'Medium');
comp.addPass(ao);
comp.addPass(
  new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      'uniform sampler2D tDiffuse;varying vec2 v;void main(){vec4 c=texture2D(tDiffuse,v);vec3 q=vec3(c.r>=0.&&c.r<1e4?c.r:0.,c.g>=0.&&c.g<1e4?c.g:0.,c.b>=0.&&c.b<1e4?c.b:0.);float l=dot(q,vec3(.21,.72,.07));q=mix(vec3(l),q,1.08)*vec3(1.05,1.,.92);vec2 e=v-.5;gl_FragColor=vec4(max(q,0.)*(1.-dot(e,e)*.45),1.);}',
  }),
);
comp.addPass(new UnrealBloomPass(new T.Vector2(4, 4), 0.16, 0.6, 1.05));
comp.addPass(new OutputPass());
if (!low) comp.addPass(new SMAAPass(4, 4));
let pr = Math.min(devicePixelRatio, low ? 1.25 : 1.5);
const size = () => {
  renderer.setPixelRatio(pr);
  comp.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  comp.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 1 ? 68 : 55;
  cam.updateProjectionMatrix();
};
addEventListener('resize', size);
size();
let fr = 0,
  t0 = performance.now(),
  n = 0,
  acc = 0;
function frame(t) {
  const raw = (t - t0) / 1000,
    dt = Math.min(0.05, Math.max(0.001, raw));
  t0 = t;
  step(dt);
  if (++fr % 2) renderer.shadowMap.needsUpdate = true;
  comp.render();
  acc += raw;
  if (++n === 60) {
    const ms = acc / 60;
    n = acc = 0;
    if (ms > 0.034 && pr > 0.6) {
      pr *= 0.82;
      size();
      if (pr < 0.9) ao.enabled = true;
    }
  }
  requestAnimationFrame(frame);
}
document.body.classList.add('ready');
// Everything the game code may use. Add to this list; do not reach into this file from outside.
export const world = {
  onStep: (f) => hooks.push(f), // f(dt) runs once per frame, before people move
  D,
  people,
  traffic,
  shops,
  step,
  comp,
  scene,
  cam,
  renderer,
  go,
  stops,
  key,
  pos,
  look(y, p, d) {
    yaw = y;
    pitch = p;
    dist = d ?? dist;
  },
  yaw: () => yaw,
  loose,
  stairS,
  stairH,
  stairL,
  G,
  near,
  reset,
  home,
  line,
  ends,
  polys,
  act,
};
window.world = world; // for the browser console and tests
if (!window.stopLoop) requestAnimationFrame(frame);
