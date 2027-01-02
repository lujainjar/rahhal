// Parts of houses and streets modelled in Blender (tools/street-parts/build_parts.py), and where they go.
// Close to you the full Blender shape is drawn, further away the simple shape from kit.js or props.js.
import * as T from 'three';
import { stretch } from './kit.js';

export async function loadParts(base, tex) {
  const [list, bin] = await Promise.all([fetch(base + 'kit/parts.json').then((r) => r.json()), fetch(base + 'kit/parts.bin').then((r) => r.arrayBuffer())]), out = {};
  for (const [k, p] of Object.entries(list)) {
    const g = new T.BufferGeometry(), at = (n, A) => new A(bin, p[n][0], p[n][1]);
    g.setAttribute('position', new T.BufferAttribute(at('position', Float32Array), 3));
    g.setAttribute('normal', new T.BufferAttribute(at('normal', Int8Array), 4, true));
    g.setAttribute('color', new T.BufferAttribute(Uint16Array.from(at('color', Uint8Array), (v) => (v / 255) ** 2 * 65535), 4, true)); // the file keeps square roots, so dark shades stay smooth
    g.setAttribute('uv', new T.BufferAttribute(at('uv', Float32Array), 2));
    if (p.an) g.setAttribute('an', new T.BufferAttribute(at('an', Float32Array), 3));
    g.setIndex(new T.BufferAttribute(at('index', Uint16Array), 1));
    if (p.an) { g.boundingSphere = new T.Sphere(new T.Vector3(), 2.4); g.boundingBox = new T.Box3(new T.Vector3(-2.4, -2.4, -2.4), new T.Vector3(2.4, 2.4, 2.4)); } else { g.computeBoundingSphere(); g.computeBoundingBox(); }
    out[k] = g;
  }
  out.leaves = await new T.TextureLoader().loadAsync(base + 'kit/leaves.webp');
  out.leaves.colorSpace = T.SRGBColorSpace; out.leaves.anisotropy = 6;
  return out;
}

const fract = (v) => v - Math.floor(v), dice = (x, z, k) => fract(Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453);
// Close by, the full shapes; further away, the simple ones. Both look at the same circles round the player, so a thing is never drawn twice.
function makePool({ K, scene, low, still, gone }) {
  const at = { value: new T.Vector2(1e9, 1e9) }, made = new Map(), pools = {}, V = new T.Vector3(), M = new T.Matrix4();
  const HIDE = (r) => `#include <project_vertex>\n#ifdef USE_INSTANCING\nif(distance((modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz,poolAt)<${r.toFixed(1)})gl_Position=vec4(0.,0.,2.,0.);\n#endif`;
  const patch = (m, r) => {
    const was = m.onBeforeCompile, key = m.customProgramCacheKey, q = m.clone(); q.userData = { ...m.userData };
    // clone() leaves the shader changes behind
    q.onBeforeCompile = function (s, R) { was.call(m, s, R); s.uniforms.poolAt = at; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 poolAt;').replace(/#include <project_vertex>|vec4 mvPosition=viewMatrix[^;]*;gl_Position=projectionMatrix\*mvPosition;/, (t) => HIDE(r).replace('#include <project_vertex>', () => t)); };
    q.customProgramCacheKey = () => 'far' + r + (Object.hasOwn(m, 'customProgramCacheKey') ? key.call(m) : was.toString());
    return q;
  };
  let last = [1e9, 1e9], radius = 0;
  return {
    // the simple material that steps aside close to the player; r comes from the kind that is being built
    kind: null,
    far(m) {
      const r = this.kind, id = m.uuid + r; let q = made.get(id);
      if (!q) { q = patch(m, r); q.userData.depth = patch(m.userData.depth ?? new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), r); made.set(id, q); }
      return q;
    },
    simple(on, was) {
      if (on) { const w = at.value.clone(); at.value.set(1e9, 1e9); for (const k in pools) for (const q of pools[k]) q.visible = false; return w; }
      at.value.copy(was); for (const k in pools) for (const q of pools[k]) q.visible = q.count > 0;
    },
    update(x, z, cells, S, changed) {
      if (!changed && Math.hypot(x - last[0], z - last[1]) < 3) return;
      last = [x, z]; at.value.set(x, z);
      const n = {}; radius ||= Math.max(...Object.values(K).map((k) => k.hi?.r ?? 0));
      for (const c of cells.values()) if (c.g?.userData.hi && c.d < radius) for (const k in c.g.userData.hi) {
        const hi = K[k].hi, ox = c.i * S, oz = c.j * S, r2 = hi.r ** 2;
        for (const o of c.g.userData.hi[k]) for (let e = 0; e < o.m.length; e += 16) if ((o.m[e + 12] + ox - x) ** 2 + (o.m[e + 14] + oz - z) ** 2 < r2) {
          const i = n[k] = (n[k] ?? -1) + 1; let l = pools[k];
          if (!l || l[0].instanceMatrix.count <= i) { // not enough room: a list twice as long
            const cap = l ? l[0].instanceMatrix.count * 2 : 32, was = l;
            l = pools[k] = hi.parts.map(([g, m], j) => {
              const q = new T.InstancedMesh(g, m, cap); q.frustumCulled = false; q.castShadow = K[k].shadow ?? true; q.receiveShadow = true; if (m.userData.depth) q.customDepthMaterial = m.userData.depth;
              if (o.c) q.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
              if (was) { gone(was[j]); q.instanceMatrix.array.set(was[j].instanceMatrix.array); if (o.c) q.instanceColor.array.set(was[j].instanceColor.array); scene.remove(was[j]); was[j].dispose(); }
              scene.add(still(q)); return q;
            });
          }
          M.fromArray(o.m, e); M.elements[12] += ox; M.elements[14] += oz;
          for (const q of l) { q.setMatrixAt(i, M); if (o.c) for (let j = 0; j < 3; j++) q.instanceColor.array[i * 3 + j] = o.c[(e / 16) * 3 + j]; }
        }
      }
      for (const k in pools) for (const q of pools[k]) { q.count = (n[k] ?? -1) + 1; q.visible = q.count > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
    },
  };
}
// changes the shapes in K (what the city draws) to the Blender ones
export function useParts({ K, P, fine, low, tex, scene, still = (o) => o, gone = () => {} }) {
  const near = low ? 14 : 34, grime = { sG: { value: tex('plaster_d', 1) } }, pool = makePool({ K, scene, low, still, gone });
  const hi = (k, r, geo) => { K[k].hi = { r, parts: geo ? [[geo, K[k].parts[0][1]]] : K[k].parts }; };
  for (const k in fine) if (K[k]) hi(k, near, P[k] ?? fine[k]);
  // painted iron: uv.x = 2 is brass
  const iron = stretch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2 }), '', (f) => f.replace('#include <common>', '#include <common>\nuniform sampler2D sG;').replace('#include <map_fragment>', `
{vec3 g=texture2D(sG,vec2(kP.x+kP.z,kP.y)/1.1).rgb;diffuseColor.rgb*=mix(.7,1.15,smoothstep(.03,.3,dot(g,vec3(.33))));}`).replace('#include <color_fragment>', '#include <color_fragment>\nif(kU.x>1.5)diffuseColor.rgb=vec3(.42,.27,.09);'), grime, 'leaf');
  K.leaf = { parts: [[P.leaf, iron]], far: low ? 40 : 70, shadow: false };
  // striped cloth, a little see-through in the sun
  const cloth = stretch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide }), '', (f) => f.replace('#include <common>', '#include <common>\nuniform sampler2D sG;').replace('#include <color_fragment>', `
{vec3 g=texture2D(sG,vec2(kP.x+kP.z,kP.y+kP.x)/2.3).rgb;float d=mix(.72,1.05,smoothstep(.03,.3,dot(g,vec3(.33)))),ao=vColorAO;vec3 tintC=vColor.rgb;
diffuseColor.rgb=(kU.x>1.5?vec3(.13,.135,.14):kU.x>.5?tintC:mix(vec3(.62,.58,.49),tintC,step(.5,kStripe)))*d*ao;}`).replace('varying vec2 kU,kS;', 'varying vec2 kU,kS;varying float vColorAO,kStripe;').replace('#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*.16*step(kU.x,1.5);\n#include <lights_fragment_end>'), grime, 'cloth');
  { // the colour of the shop goes to the stripes only, so the shade is kept apart from it
    const was = cloth.onBeforeCompile;
    cloth.onBeforeCompile = (s) => { was(s); s.vertexShader = s.vertexShader.replace('varying vec2 kU,kS;', 'varying vec2 kU,kS;varying float vColorAO,kStripe;').replace('#include <color_vertex>', '#include <color_vertex>\nvColorAO=color.r;kStripe=0.;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb=instanceColor.rgb;kStripe=step(.62,fract(instanceColor.r*91.7+instanceColor.b*57.3));\n#endif'); };
  }
  K.awning = { parts: [[P.awning, cloth]], far: low ? 90 : 170, shadow: true };
  // plants. The two pictures of leaves stand side by side
  const leaf = new T.MeshStandardMaterial({ map: P.leaves, vertexColors: true, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.62 });
  leaf.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 lf=texture2D(map,vMapUv,-1.2);{vec2 tx=fwidth(vMapUv)*vec2(1024.,512.);lf.a*=1.+.07*max(0.,log2(max(max(tx.x,tx.y),1.)));}lf.rgb*=vec3(1.75,1.7,1.5);diffuseColor*=lf;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')
      // sun through the leaves, when you look towards it
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 L=directionalLights[0].direction;float th=pow(max(dot(-normalize(vViewPosition),-L)*-1.,0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.1,.45)*directionalLights[0].color*(.012+.09*th)*vColor.r;}
#endif`);
  };
  leaf.customProgramCacheKey = () => 'sprig';
  K.tree.parts = [[P.trunk, K.tree.parts[0][1]], [low ? P.crownlow : P.crown, leaf]]; hi('tree', low ? 40 : 65);
  const paint = K.lamp.parts[0][1];
  hi('lamp', low ? 25 : 60, P.lamp); hi('tank', low ? 30 : 60, P.tank); hi('dish', low ? 30 : 70, P.dish); hi('solar', low ? 30 : 70, P.solar);
  K.bin = { parts: [[P.bin, paint]], far: low ? 40 : 80 };
  const clay = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  K.boug = { parts: [[P.pot, clay], [P.stems, clay], [P.boug, leaf]], far: low ? 60 : 75 };
  K.shrub = { parts: [[P.pot, clay], [P.stems, clay], [P.shrub, leaf]], far: low ? 60 : 75 };
  K.vine = { parts: [[P.vinewood, clay], [P.vine, leaf]], far: low ? 60 : 95 };
  K.trough = { parts: [[P.trough, clay], [P.hedge, leaf]], far: low ? 50 : 75 };
  K.lantern = { parts: [[P.lantern, paint]], far: low ? 30 : 70 };
  K.plate = { parts: [[P.plate, clay]], far: low ? 20 : 45, shadow: false };
  K.bed = { parts: [[P.bed, clay], [P.bedgreen, leaf]], far: low ? 60 : 100 };
  K.post = { parts: [[P.post, clay]], far: low ? 35 : 80 };
  K.board = { parts: [[P.board, clay]], far: low ? 25 : 50 };
  K.crates = { parts: [[P.crates, clay]], far: low ? 22 : 40 };
  K.bench = { parts: [[P.bench, clay]], far: low ? 40 : 55 };
  K.roller = { parts: [[P.roller, iron]], far: low ? 25 : 45, shadow: false };
  K.seats = { parts: [[P.seats, clay]], far: low ? 35 : 55 };
  return pool;
}
const ROLL = ['#8f9291', '#7c7f80', '#6a4a35', '#3c5a7a', '#3d6350', '#a39a88', '#7a2f28'];
const DOORS = ['#1f5a44', '#4a2a18', '#243b5c', '#2b2d30', '#5b1f1c', '#2f6f70'], CLOTH = ['#7c1a1a', '#1d5136', '#1c3f6e', '#8a5a18', '#3a3b3e', '#6d2440'];
// new things beside the ones the worker made: door leaves, awnings, potted plants, bins. x and z are inside the square; ground(x, z) is the pavement there or null
export function dress(inst, ground) {
  const L = { leaf: [], awning: [], boug: [], shrub: [], bin: [], vine: [], trough: [], seats: [], lantern: [], plate: [], bed: [], bench: [], roller: [], post: [], board: [], crates: [] }, solid = [];
  // beside every front door: one or two lanterns, and the blue number of the house
  for (const a of [inst.wdoor, inst.fdoor ?? []]) for (let i = 0; i < a.length; i += 8) {
    const x = a[i], y = a[i + 1], z = a[i + 2], r = a[i + 3], hx = a[i + 4], hy = a[i + 5], put = (k, s, u, h) => L[k].push([x + s * Math.cos(r) * u + Math.sin(r) * 0.01, y + h, z - s * Math.sin(r) * u + Math.cos(r) * 0.01, r, 1]), n = dice(x, z, 31), s = n < 0.5 ? 1 : -1;
    put('lantern', s, hx + 0.36, hy * 0.62); if (n > 0.3 && n < 0.7) put('lantern', -s, hx + 0.36, hy * 0.62); else put('plate', -s, hx + 0.38, hy * 0.5);
  }
  for (let i = 0, a = inst.wdoor; i < a.length; i += 8) {
    const [x, y, z, r, hx, hy] = a.subarray(i, i + 8), n = dice(x, z, 1); L.leaf.push(Object.assign([x, y, z, r, hx, hy], { color: DOORS[Math.floor(n * DOORS.length)] }));
    if (dice(x, z, 11) < 0.4 && hx > 0.4 && hx < 1) { const g = ground(x + Math.sin(r) * 0.3, z + Math.cos(r) * 0.3); if (g !== null && Math.abs(g - (y - hy)) < 0.6) { L.vine.push([x, y - hy, z, r, Math.max(1, hx / 0.62, hy / 1.15)]); continue; } }
    for (const s of [-1, 1]) if (dice(x, z, s + 3) < 0.55) {
      const u = s * (hx + 0.62), px = x + Math.cos(r) * u + Math.sin(r) * 0.42, pz = z - Math.sin(r) * u + Math.cos(r) * 0.42, g = ground(px, pz);
      if (g === null || Math.abs(g - (y - hy)) > 0.6) continue;
      L[dice(x, z, s + 7) < 0.6 ? 'boug' : 'shrub'].push([px, g, pz, n * 6.28 + s, 0.8 + dice(x, z, s + 9) * 0.35]); solid.push([px, pz, 0.26]);
    }
  }
  for (let i = 0, a = inst.shopfront; i < a.length; i += 8) {
    const [x, y, z, r, hx, hy] = a.subarray(i, i + 8); if (hx < 0.8 || dice(x, z, 5) > 0.5) continue;
    const g = ground(x + Math.sin(r) * 1.25, z + Math.cos(r) * 1.25); if (g === null || y + hy - 0.66 - g < 2) continue; // people walk under it, cars do not
    L.awning.push(Object.assign([x, y + hy, z, r, hx + 0.02, 1], { color: CLOTH[Math.floor(dice(x, z, 6) * CLOTH.length)] }));
  }
  for (let i = 0, a = inst.yard ?? []; i < a.length; i += 5) {
    const [x, y, z, r, k] = a.subarray(i, i + 5), c = Math.cos(r), s = Math.sin(r), q = dice(x, z, 41), kind = ['bed', 'bench', 'trough', q < 0.35 ? 'boug' : 'shrub', 'post', 'board', 'crates', 'seats'][k];
    L[kind].push([x, y, z, r, k === 3 ? 0.75 + q * 0.4 : 1]); for (const u of [[-1.2, -0.4, 0.4, 1.2], [-0.5, 0, 0.5], [-0.5, 0, 0.5], [0], [0], [0], [-0.6, 0, 0.6], [-0.5, 0, 0.5]][k]) solid.push([x + c * u, z - s * u, k === 4 ? 0.1 : k ? 0.28 : 0.55]);
  }
  for (let i = 0, a = inst.shopfront; i < a.length; i += 8) L.roller.push(Object.assign([...a.subarray(i, i + 6)], { color: ROLL[Math.floor(dice(a[i], a[i + 2], 51) * ROLL.length)] }));
  // outside shops: a stone trough with plants on one side, sometimes a table on the other. Only where the pavement stays wide enough to pass
  for (let i = 0, a = inst.shopfront; i < a.length; i += 8) {
    const [x, y, z, r, hx, hy] = a.subarray(i, i + 8), c = Math.cos(r), s = Math.sin(r); if (hx < 1.3) continue;
    const put = (kind, u, w, half) => {
      const at = (du, dw) => [x + c * (u + du) + s * (w + dw), z - s * (u + du) + c * (w + dw)], [px, pz] = at(0, 0), g = ground(px, pz);
      if (g === null || Math.abs(g - (y - hy)) > 0.7) return;
      for (const [du, dw] of [[-half, 0], [half, 0], [0, 1.3]]) { const q = ground(...at(du, dw)); if (q === null || Math.abs(q - g) > 0.09) return; }
      L[kind].push([px, g, pz, r, 1]); for (const d of [-half * 0.6, 0, half * 0.6]) solid.push([...at(d, 0), 0.28]);
    };
    if (dice(x, z, 21) < 0.4) put('trough', -(hx - 0.7), 0.34, 0.75);
    if (dice(x, z, 22) < 0.28) put('seats', hx - 0.85, 0.55, 0.85);
  }
  for (let i = 0, a = inst.lamp; i < a.length; i += 5) {
    const [x, y, z, r] = a.subarray(i, i + 5); if (dice(x, z, 2) > 0.4) continue;
for (const t of [0, 1.571, 3.142, 4.712]) { const px = x + Math.sin(r + t) * 0.8, pz = z + Math.cos(r + t) * 0.8, g = ground(px, pz); if (g === null || Math.abs(g - y) > 0.25) continue; L.bin.push([px, g, pz, r, 1]); solid.push([px, pz, 0.27]); break; }
  }
  return { L, solid };
}
