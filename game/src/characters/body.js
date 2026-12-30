// The player's own body: what can be changed, and how it is put on the model.
//   controls(heroId)          the list the design window draws
//   apply(root, heroId, look) puts a look on a loaded model. look = { key: value }, missing keys mean the default.
//                             Returns a promise when hair, a face or clothes still have to load
//   pose(root)                call after every mixer.update(): longer legs and arms, wider shoulders
// All our people share one skeleton, so heads and clothes of public/people/look/ fit on both main characters.
// Shapes change by stretching what each bone holds (its inverse matrix), colours by a mask picture in the shader.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DIR = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}people/look/`;
const slide = (key, name) => ({ key, name, type: 'slide', min: -1, max: 1, def: 0 });
const color = (key, name, options, when) => ({ key, name, type: 'color', options, def: options[0], when });
const pick = (key, name, options, when) => ({ key, name, type: 'pick', options: options.map(([id, n, picture]) => ({ id, name: n, picture: picture && `look/${picture}.webp` })), def: options[0][0], when });

const HAIRC = ['#1c1512', '#0b0a0a', '#3a2417', '#5c3a22', '#7d4f2a', '#a87b45', '#6e2a1a', '#8d8a86', '#d9d6d0'];
const EYES = ['#5a3a22', '#2c1a10', '#8a5a2c', '#6d6a34', '#4c7a4a', '#4a7f9c', '#6f7f8a'];
const CLOTH = ['#16161a', '#f0ece2', '#8a1c22', '#1f3a5f', '#27503a', '#6b4a2c', '#c9a86a', '#5b3a6b', '#6f7680', '#c4622d', '#2f7f86', '#c98a9a'];
const PANTS = ['#1b1b1e', '#2e3c49', '#5a7590', '#8a7a5c', '#4b5138', '#7c7f84', '#d8d0c0', '#4a3526'];
const from = (def, list) => [def, ...list];
// default colours measured on the pictures; hair = how bright the picture's hair is (linear)
const SEX = {
  woman: {
    s: 'w', skin: '#d39676', hands: '#e2a581', lips: '#b05a55',
    skins: ['#d39676', '#edc3a4', '#e0ac8a', '#c98a66', '#b67a55', '#a0653f', '#87512f', '#6b3d24', '#4f2c1b', '#38201a'],
    hairs: [['f153', 'Ponytail', 0.0045], ['f005', 'Bob', 0.0061], ['f008', 'Long straight', 0.016], ['f018', 'Long waves', 0.049], ['f009', 'Low bun', 0.025]], cards: { f153: 0.0045, f005: 0.003, f008: 0.006, f018: 0.0145, f009: 0.011 },
    cover: 'scarf', coverHair: 'f153',
    outfits: [['thobe', 'Thobe'], ['w_coat', 'Long coat'], ['w_tee', 'T-shirt'], ['w_blazer', 'Blazer'], ['w_hoodie', 'Cardigan']],
    top: { w_coat: '#5f4831', w_tee: '#131315', w_blazer: '#1c4342', w_hoodie: '#7c5c34' }, legs: { w_coat: '#141415', w_tee: '#2e3c49', w_blazer: '#2b4652', w_hoodie: '#161612' },
  },
  man: {
    s: 'm', skin: '#a8704d', hands: '#946145', lips: '#8a5344',
    skins: ['#a8704d', '#cf9c74', '#bd865f', '#965f3d', '#87532f', '#7a4a2e', '#613822', '#472818', '#331d15'],
    hairs: [['m013', 'Short', 0.0108], ['m003', 'Wavy', 0.0096], ['m007', 'Buzz cut', 0.0068], ['m024', 'Side sweep', 0.005], ['m022', 'Cap', 0.0065], ['m204', 'Knitted cap', 0.005], ['m112', 'Beanie', 0.0135]], cards: { m013: 0.0042, m003: 0.0098, m024: 0.0036 },
    cover: 'shemagh', coverHair: 'm013',
    outfits: [['thobe', 'Thobe'], ['m_denim', 'Denim jacket'], ['m_flannel', 'Checked shirt'], ['m_zip', 'Zip top'], ['m_hoodie', 'Hoodie']],
    top: { m_denim: '#32373f', m_flannel: '#24362c', m_zip: '#60191f', m_hoodie: '#7b5c2a' }, legs: { m_denim: '#55646f', m_flannel: '#465459', m_zip: '#252f32', m_hoodie: '#25282b' },
  },
};
const LIST = {};
for (const id in SEX) {
  const S = SEX[id], w = id === 'woman', covered = (l) => (l.cover ?? 'on') === 'on', bare = (l) => !covered(l), wears = (o) => (l) => (l.outfit ?? 'thobe') === o;
  LIST[id] = [
    { tab: 'Body', focus: 'body', items: [slide('height', 'Height'), slide('weight', 'Weight'), slide('muscle', 'Muscle'), slide('shoulders', 'Shoulders'), slide('chest', 'Chest'), slide('waist', 'Waist'), slide('hips', 'Hips'), slide('arms', 'Arm thickness'), slide('armLength', 'Arm length'), slide('legs', 'Leg thickness'), slide('legLength', 'Leg length'), slide('head', 'Head size')] },
    { tab: 'Face', focus: 'face', items: [pick('face', 'Face', [1, 2, 3, 4].map((n) => [`${n}`, `Face ${n}`, `${S.s}_face_${n}`])), color('skin', 'Skin', S.skins), color('eyes', 'Eye colour', EYES), slide('eyeSize', 'Eye size'), slide('eyeGap', 'Eye distance'), slide('brows', 'Eyebrow height'), slide('nose', 'Nose size'), slide('noseWidth', 'Nose width'), slide('cheeks', 'Cheeks'), slide('faceWidth', 'Face width'), slide('jaw', 'Jaw'), slide('chin', 'Chin'), slide('lips', 'Lips'), slide('mouth', 'Mouth width'), color('lipColor', 'Lip colour', w ? [S.lips, '#c98a78', '#a83a3a', '#8a2433', '#c25a6e', '#7a3b2e'] : [S.lips, '#a8685a', '#6e4035'])] },
    { tab: 'Hair', focus: 'face', items: [
      pick('cover', w ? 'Headscarf' : 'Shemagh', [['on', 'On'], ['off', 'Off']]),
      color('coverColor', w ? 'Headscarf colour' : 'Shemagh colour', w ? ['#0c0c0e', '#f0e9dc', '#7a1f28', '#c9a27e', '#24405c', '#4d5a45', '#8b7f94', '#b8707a'] : ['#9a2829', '#141416', '#1f4a34', '#22406a', '#6b4a2c', '#c9bfae'], covered),
      pick('hair', 'Hairstyle', S.hairs.map(([h, n]) => [h, n, `${S.s}_hair_${h}`]), bare),
      color('hairColor', w ? 'Hair and eyebrow colour' : 'Hair and beard colour', HAIRC),
      ...(w ? [] : [pick('beard', 'Beard', [['short', 'Short'], ['none', 'None'], ['stubble', 'Stubble'], ['full', 'Full'], ['goatee', 'Goatee'], ['moustache', 'Moustache']])])] },
    { tab: 'Clothes', focus: 'body', items: [
      pick('outfit', 'Outfit', S.outfits.map(([o, n]) => [o, n, `${S.s}_wear_${o}`])),
      ...(w ? [color('thobe', 'Thobe colour', from('#070709', ['#1b2547', '#4a1220', '#1d3a2c', '#3c2a4a', '#5a3a22', '#ece5d6']), wears('thobe')), color('stitch', 'Stitching colour', ['#951011', '#c8781c', '#1f5a8c', '#2f7a4a', '#a8467a', '#d8c9a0'], wears('thobe')), pick('belt', 'Belt', [['on', 'Gold coins'], ['off', 'None']], wears('thobe'))]
        : [color('thobe', 'Thobe colour', ['#ccc8bd', '#e8e6e0', '#b9a785', '#8d9297', '#3d4650', '#5a4634', '#1d1f24'], wears('thobe'))]),
      ...S.outfits.slice(1).flatMap(([o]) => [color(`top_${o}`, 'Top colour', from(S.top[o], CLOTH), wears(o)), color(`legs_${o}`, 'Trouser colour', from(S.legs[o], PANTS), wears(o))])] },
  ];
}

/* ---------- loading ---------- */
const files = new Map(), once = (k, f) => { if (!files.has(k)) { const p = f(); files.set(k, p); p.catch(() => files.delete(k)); } return files.get(k); };
// one choice is one file: look/<name>.bin holds a list of names and sizes, then the shapes (.glb) and pictures (.webp)
const pack = (k) => once(k, async () => {
  const r = await fetch(`${DIR}${k}.bin`); if (!r.ok) throw new Error(`${k}: ${r.status}`);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), out = {}; let at = 4 + n;
  for (const [f, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { out[f] = b.slice(at, at + size); at += size; }
  return out;
});
const packOf = (n) => /^[wm]_[fm]\d{3}_cards$/.test(n) ? n.replace('_cards', '').replace('_', '_head_') : /^[wm]_([fm]\d{3}_\d|coat|tee|blazer|hoodie|denim|flannel|zip)/.test(n) ? n.replace(/_[mn]$/, '') : /_head_/.test(n) ? n : `${n[0]}_extra`;
const glb = (n) => once(n + '.glb', async () => new GLTFLoader().parseAsync((await pack(packOf(n)))[n + '.glb'], ''));
const pic = (n, srgb = false) => once(n + srgb, async () => {
  const i = await createImageBitmap(new Blob([(await pack(packOf(n)))[n + '.webp']], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new T.Texture(i);
  t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
});

/* ---------- colours ---------- */
const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, C = (h) => new T.Color(h);
const ratio = (to, was) => { const a = C(to), b = C(was); return new T.Vector3(a.r / b.r, a.g / b.g, a.b / b.b); };
// up to three regions of a mask picture. Region 1 is multiplied (skin), 2 and 3 are repainted, keeping light and folds
function paintable(m) {
  if (m.userData.u) return m.userData.u;
  const u = m.userData.u = { uMask: { value: blank }, uBeard: { value: blank }, uSkin: { value: new T.Vector3(1, 1, 1) }, uA: { value: C('#000') }, uB: { value: C('#000') }, uEye: { value: C('#000') }, uHair: { value: C('#000') }, uOn: { value: new T.Vector4() }, uRef: { value: new T.Vector4(1, 1, 1, 1) }, uBeardMix: { value: new T.Vector4() }, uPuff: { value: 0 }, uAll: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform sampler2D uBeard; uniform vec4 uBeardMix; uniform float uPuff;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_MAP\nif (uPuff > 0.) transformed += normal * uPuff * texture2D(uBeard, uv).r;\n#endif');
    s.fragmentShader = `uniform sampler2D uMask, uBeard; uniform vec3 uSkin, uA, uB, uEye, uHair; uniform vec4 uOn, uRef, uBeardMix; uniform float uAll;
      vec3 redo(vec3 to, float l, float ref) { return to * clamp(pow(max(l, 1e-4) / ref, .8), 0., 2.6); }\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_MAP
      { vec3 k = texture2D(uMask, vMapUv).rgb, c = diffuseColor.rgb; float l = dot(c, vec3(.2126, .7152, .0722)); if (uAll > .5) k = vec3(0., 1., 0.);
        c *= mix(vec3(1.), uSkin, k.r);
        c = mix(c, redo(uA, l, uRef.x), k.g * uOn.x);
        bool eye = uOn.w > .5 && vMapUv.y > .6;
        if (eye) c = mix(c, redo(uEye, l, uRef.z), k.b * uOn.z); else c = mix(c, redo(uB, l, uRef.y), k.b * uOn.y);
        if (uBeardMix.w > 0.) { vec3 b = texture2D(uBeard, vMapUv).rgb; float over = step(.352, vMapUv.y) * step(vMapUv.y, .399) * step(.415, vMapUv.x) * step(vMapUv.x, .585);
          float a = uBeardMix.w > 1.5 ? b.r * over : dot(b, uBeardMix.xyz); c = mix(c, uHair * (.5 + .5 * l / .2), clamp(a, 0., .97)); }
        diffuseColor.rgb = c; }
      #endif`);
  };
  m.customProgramCacheKey = () => 'body2'; m.needsUpdate = true; return u;
}
const setTex = (m, k, t) => { if (m[k] !== t) { m[k] = t; m.needsUpdate = true; } };

/* ---------- shapes ---------- */
const short = (n) => n.replace(/^Bip01[ _]?/, '').replace(/^([LR])[ _]/, '$1_');
const mat = () => new T.Matrix4(), V = () => new T.Vector3();
function stretch(d, k) { const a = k - 1, { x, y, z } = d; return mat().set(1 + a * x * x, a * x * y, a * x * z, 0, a * y * x, 1 + a * y * y, a * y * z, 0, a * z * x, a * z * y, 1 + a * z * z, 0, 0, 0, 0, 1); }
const about = (p, m) => mat().makeTranslation(p.x, p.y, p.z).multiply(m).multiply(mat().makeTranslation(-p.x, -p.y, -p.z));
const NEXT = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' };

// how wide each body part gets: [to the sides, front to back]
function widths(v) {
  const w = v('weight'), up = Math.max(w, 0), m = v('muscle'), belly = up * 0.16;
  const same = (k) => [k, k];
  return {
    Pelvis: [1 + 0.2 * w + 0.13 * v('hips'), 1 + 0.2 * w + 0.1 * v('hips')], Spine: [1 + 0.22 * w + 0.13 * v('waist'), 1 + 0.24 * w + 0.11 * v('waist') + belly], Spine1: [1 + 0.18 * w + 0.1 * v('waist') + 0.04 * m, 1 + 0.2 * w + 0.07 * v('waist') + 0.05 * v('chest') + belly * 0.6],
    Spine2: [1 + 0.08 * w + 0.07 * m + 0.05 * v('shoulders') + 0.03 * v('chest'), 1 + 0.1 * w + 0.08 * m + 0.13 * v('chest')], Neck: same(1 + 0.08 * w + 0.09 * m), Clavicle: same(1 + 0.02 * w + 0.05 * m),
    UpperArm: same(1 + 0.15 * w + 0.17 * m + 0.17 * v('arms')), Forearm: same(1 + 0.09 * w + 0.12 * m + 0.14 * v('arms')), Hand: same(1 + 0.04 * w + 0.04 * m + 0.04 * v('arms')),
    Thigh: same(1 + 0.15 * w + 0.08 * m + 0.06 * v('hips') + 0.15 * v('legs')), Calf: same(1 + 0.1 * w + 0.1 * m + 0.15 * v('legs')),
  };
}
function shape(mesh, v, len) {
  const s = mesh.skeleton, K = (s.rest ??= (() => {
    const first = s.boneInverses.map((m) => m.clone()), names = s.bones.map((b) => short(b.name)), pos = new Map(names.map((n, i) => [n, V().setFromMatrixPosition(first[i].clone().invert())]));
    const inHead = s.bones.map((b) => { for (let p = b; p; p = p.parent) if (/Head$/.test(p.name)) return true; return false; });
    const up = pos.get('Head').clone().sub(pos.get('Pelvis')).normalize(), side = pos.get('L_UpperArm').clone().sub(pos.get('R_UpperArm')).normalize(), front = V().crossVectors(side, up).normalize(); side.crossVectors(up, front).normalize();
    return { first, names, pos, inHead, up, side, front, tall: pos.get('Head').distanceTo(pos.get('Pelvis')) };
  })()), { first, names, pos, up, side, front, tall } = K, W = widths(v), all = (k) => mat().makeScale(k, k, k), pull = (d, k) => mat().makeTranslation(d.x * k * tall, d.y * k * tall, d.z * k * tall);
  const head = pos.get('Head'), headM = about(head, all(1 + v('head') * 0.09).multiply(stretch(side, 1 + v('faceWidth') * 0.08 + v('weight') * 0.035)));
  const mouth = pos.get('LMouthCorner').clone().add(pos.get('RMouthCorner')).multiplyScalar(0.5);
  const bulk = (k) => stretch(side, k[0]).multiply(stretch(front, k[1]));
  names.forEach((n, i) => {
    const m = first[i].clone(), part = n.replace(/^[LR]_/, ''), p = pos.get(n), left = /^L/.test(n) ? 1 : -1;
    if (K.inHead[i]) {
      m.multiply(headM);
      if (/Eye(Blink|$)/.test(n)) { const eye = pos.get((left > 0 ? 'L' : 'R') + 'Eye'); m.multiply(pull(side, left * v('eyeGap') * 0.006)).multiply(about(eye, all(1 + v('eyeSize') * 0.14))); }
      if (/Eyebrow/.test(n)) m.multiply(pull(up, v('brows') * 0.009)).multiply(pull(side, /Middle/.test(n) ? 0 : left * v('eyeGap') * 0.004));
      if (n === 'MNose') m.multiply(about(p, all(1 + v('nose') * 0.2).multiply(stretch(side, 1 + v('noseWidth') * 0.22))));
      if (/Cheek/.test(n)) m.multiply(pull(side, left * (v('cheeks') + v('weight') * 0.5) * 0.013)).multiply(pull(front, v('cheeks') * 0.006));
      if (/Masseter/.test(n)) m.multiply(pull(side, left * (v('jaw') * 0.017 + v('weight') * 0.006)));
      if (n === 'MJaw') m.multiply(about(p, stretch(side, 1 + v('jaw') * 0.17))).multiply(about(mouth, stretch(up, 1 + v('chin') * 0.2)));
      if (/Upper[lL]ip|BottomLip|MouthBottom/.test(n)) m.multiply(pull(front, v('lips') * 0.003)).multiply(about(mouth, stretch(up, 1 + v('lips') * 0.3))); // around the line between the lips, so the mouth stays shut
      if (/MouthCorner/.test(n)) m.multiply(pull(side, left * v('mouth') * 0.009));
    } else if (n.startsWith('sk_')) { // cloth of the skirt: wider around the middle of the body, longer with the legs
      const k = W.Pelvis, d = +n.split('_')[1], f = 1 - 0.09 * (d - 1), t = [1 + (k[0] - 1) * f, 1 + (k[1] - 1) * f];
      m.multiply(about(pos.get('Pelvis'), bulk(t))).multiply(p.clone().sub(pos.get('Pelvis')).dot(up) < 0 ? about(p, stretch(up, len.leg)) : mat());
    } else if (/^sl[LR]_/.test(n)) {
      const S = n[2], a = pos.get(S + '_Forearm'), d = pos.get(S + '_Hand').clone().sub(a).normalize(), k = 1 + (W.Forearm[0] - 1) * 0.8;
      m.multiply(about(a, all(k).multiply(stretch(d, 1 / k)))).multiply(about(p, stretch(d, len.arm)));
    } else if (W[part]) {
      const k = W[part], end = NEXT[part] && pos.get(n[0] + '_' + NEXT[part]);
      if (end) { const d = end.clone().sub(p).normalize(), l = /Arm|arm/.test(part) ? len.arm : len.leg; m.multiply(about(p, all(k[0]).multiply(stretch(d, l / k[0])))); }
      else if (part === 'Clavicle') { const d = pos.get(n[0] + '_UpperArm').clone().sub(p).normalize(); m.multiply(about(p, all(k[0]).multiply(stretch(d, len.shoulder / k[0])))); }
      else if (part === 'Hand') m.multiply(about(p, all(k[0])));
      else m.multiply(about(p, bulk(k)));
    }
    s.boneInverses[i].copy(m);
  });
}

/* ---------- one player ---------- */
const people = new WeakMap();
function person(root) {
  let P = people.get(root); if (P) return P;
  P = { own: {}, parts: {}, bones: new Map(), moves: [], turn: 0, len: { leg: 1, arm: 1, shoulder: 1 } };
  root.traverse((o) => { if (o.isBone) P.bones.set(o.name, o); if (o.isSkinnedMesh) { P.own[o.material.name] = o; P.host ??= o.parent; } });
  const s = Object.values(P.own)[0].skeleton, by = new Map(s.bones.map((b, i) => [short(b.name), [b, s.boneInverses[i]]])), rest = (n) => { const [b, inv] = by.get(n), up = s.bones.indexOf(b.parent); return up < 0 ? null : V().setFromMatrixPosition(s.boneInverses[up].clone().multiply(inv.clone().invert())); };
  for (const [n, [b]] of by) {
    const part = n.replace(/^[LR]_/, ''), what = { Calf: 'leg', Foot: 'leg', Forearm: 'arm', Hand: 'arm', UpperArm: 'shoulder' }[part];
    if (what) P.moves.push({ b, what, rest: rest(n) });
    else if (n.startsWith('sk_')) P.moves.push({ b, what: 'leg', live: true, axis: 'Pelvis' }); else if (/^sl[LR]_/.test(n)) P.moves.push({ b, what: 'arm', live: true, axis: n[2] + '_Hand' });
  }
  // directions inside the parent bone, for the cloth that moves on its own
  const inv = (n) => by.get(n)[1], at = (n) => V().setFromMatrixPosition(inv(n).clone().invert()), up = at('Head').sub(at('Pelvis')).normalize();
  P.up = up; P.foot = at('L_Foot').dot(up); P.pelvis = by.get('Pelvis')[0];
  const dirs = { Pelvis: up.clone().transformDirection(inv('Pelvis')) }; for (const S of ['L', 'R']) dirs[S + '_Hand'] = at(S + '_Hand').sub(at(S + '_Forearm')).normalize().transformDirection(inv(S + '_Forearm'));
  for (const m of P.moves) if (m.live) m.dir = dirs[m.axis];
  P.moves.push({ b: P.pelvis, what: 'leg', live: true, hip: true });
  people.set(root, P); return P;
}
// the clip's own value, also when the clip did not write a new one since our last change
const input = (m) => { if (!m.out) { m.in = m.b.position.clone(); m.out = V(); } else if (!m.b.position.equals(m.out)) m.in.copy(m.b.position); return m.in; };

// hang a loaded mesh on the player's own bones
function wear(P, mesh, material) {
  const bones = mesh.skeleton.bones.map((b) => P.bones.get(b.name) ?? P.pelvis), o = new T.SkinnedMesh(mesh.geometry, material);
  o.name = mesh.name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (mesh.morphTargetDictionary) { o.morphTargetDictionary = { ...mesh.morphTargetDictionary }; o.morphTargetInfluences = Object.values(mesh.morphTargetDictionary).map(() => 0); } P.host.add(o); o.updateMatrixWorld(true);
  o.bind(new T.Skeleton(bones, mesh.skeleton.boneInverses.map((m) => m.clone())), mesh.bindMatrix.clone()); return o;
}
// the shoulder patch fades out where it ends, so there is no line on the cloth
function fade(m) {
  const g = m.geometry, p = g.attributes.position, K = (shape(m, () => 0, { leg: 1, arm: 1, shoulder: 1 }), m.skeleton.rest), hip = K.pos.get('Pelvis'), S = K.pos.get('L_UpperArm').clone().sub(hip).dot(K.side), E = K.pos.get('L_Forearm').clone().sub(hip).dot(K.side), a = new Float32Array(p.count * 4).fill(1), q = V(), y = [];
  for (let i = 0; i < p.count; i++) y.push(q.fromBufferAttribute(p, i).sub(hip).dot(K.up)); const low = Math.min(...y);
  for (let i = 0; i < p.count; i++) { const x = Math.abs(q.fromBufferAttribute(p, i).sub(hip).dot(K.side)); a[i * 4 + 3] = x > S ? T.MathUtils.smoothstep((S + (E - S) * 0.8 - x) / (E - S), 0, 0.35) : T.MathUtils.smoothstep((y[i] - low) / K.tall, 0.02, 0.18); }
  g.setAttribute('color', new T.BufferAttribute(a, 4)); m.material.vertexColors = m.material.transparent = true; return m;
}
const meshes = (g) => { const l = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) l.push(o); }); return l; };
const std = (name, o = {}) => Object.assign(new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0, ...o }), { name });
const drop = (list) => { for (const o of list ?? []) { o.removeFromParent(); o.skeleton.dispose(); o.material.dispose(); } };

export const body = {
  controls: (id) => LIST[id] ?? LIST.woman,
  apply(root, id, look) {
    const P = person(root), S = SEX[id] ?? SEX.woman, s = S.s, w = s === 'w', turn = ++P.turn, defs = (P.defs ??= Object.fromEntries((LIST[id] ?? LIST.woman).flatMap((t) => t.items.map((i) => [i.key, i.def])))), g = (k) => look[k] ?? defs[k], v = (k) => (Number.isFinite(look[k]) ? T.MathUtils.clamp(look[k], -1, 1) : 0);
    const covered = g('cover') === 'on', hair = covered ? S.coverHair : g('hair'), HR = S.hairs.find((h) => h[0] === hair) ?? S.hairs[0], face = g('face'), outfit = g('outfit');
    const headKeys = ['skin', 'eyes', 'lipColor', 'hairColor', 'beard'], ownHead = covered && face === '1' && headKeys.every((k) => g(k) === defs[k]), ownWear = outfit === 'thobe';
    P.len = { leg: 1 + v('legLength') * 0.07, arm: 1 + v('armLength') * 0.07, shoulder: 1 + v('shoulders') * 0.14 };
    root.scale.setScalar(1 + v('height') * 0.07);
    const list = () => [...Object.values(P.own), ...Object.values(P.parts).flatMap((p) => p.list)], shapes = () => { for (const m of list()) shape(m, v, P.len); };
    const show = () => {
      const o = P.own, H = !P.parts.head?.on, B = !P.parts.wear?.on;
      for (const k of ['head', 'opacity']) if (o[k]) o[k].visible = H;
      if (o[S.cover]) o[S.cover].visible = covered;
      for (const k of w ? ['thobe', 'bodymat'] : ['body']) o[k].visible = B; if (o.gold) o.gold.visible = B && g('belt') === 'on';
    };
    const skin = ratio(g('skin'), S.skin), jobs = [];

    /* head */
    if (ownHead) { if (P.parts.head) P.parts.head.on = false, P.parts.head.list.forEach((m) => (m.visible = false)); }
    else jobs.push((async () => {
      const file = `${s}_head_${covered ? 'cover' : hair}`, tex = `${s}_${hair}_${face}`;
      const [G, map, normalMap, mask, beard, cards] = await Promise.all([glb(file), pic(tex, true), pic(`${tex}_n`), pic(`${tex}_m`), w ? blank : pic('m_beards'), S.cards[hair] ? pic(`${s}_${hair}_cards`, true) : null]);
      return () => {
        let p = P.parts.head;
        if (p?.file !== file) { drop(p?.list); p = P.parts.head = { file, list: meshes(G).map((m) => wear(P, m, m.material.name === 'cards' ? std('opacity', { alphaTest: 0.35, side: T.DoubleSide, roughness: 0.7 }) : std('head'))) }; }
        p.on = true;
        for (const m of p.list) {
          const u = paintable(m.material), card = m.material.name === 'opacity'; m.visible = true;
          for (const n in m.morphTargetDictionary) if (n.startsWith('face_')) m.morphTargetInfluences[m.morphTargetDictionary[n]] = n === `face_${face}` ? 1 : 0;
          setTex(m.material, 'map', card ? cards : map); if (!card) setTex(m.material, 'normalMap', normalMap);
          u.uMask.value = mask; u.uSkin.value = skin; u.uA.value = C(g('hairColor')); u.uAll.value = card ? 1 : 0;
          if (card) { u.uRef.value.x = S.cards[hair] * 1.3; u.uOn.value.set(1, 0, 0, 0); u.uSkin.value = new T.Vector3(1, 1, 1); continue; }
          u.uB.value = C(g('lipColor')); u.uEye.value = C(g('eyes')); u.uRef.value.set(HR[2] * 1.3, w ? 0.17 : 0.115, 0.05, 1); u.uOn.value.set(1, g('lipColor') === defs.lipColor ? 0 : 0.8, 1, 1);
          if (!w) { u.uBeard.value = beard; u.uHair.value = C(g('hairColor')).multiplyScalar(0.55); u.uBeardMix.value.set(...({ none: [0, 0, 0, 0], stubble: [0, 0, 0.4, 1], short: [0, 0, 0.9, 1], full: [1, 0, 0, 1], goatee: [0, 1, 0, 1], moustache: [0, 0, 0, 2] }[g('beard')] ?? [0, 0, 0, 0])); shape(m, v, P.len); u.uPuff.value = g('beard') === 'full' ? m.skeleton.rest.tall * 0.008 : 0; }
        }
      };
    })());

    /* clothes */
    if (ownWear) { if (P.parts.wear) P.parts.wear.on = false, P.parts.wear.list.forEach((m) => (m.visible = false)); }
    else jobs.push((async () => {
      const [G, map, normalMap, mask] = await Promise.all([glb(outfit), pic(outfit, true), pic(`${outfit}_n`), pic(`${outfit}_m`)]);
      return () => {
        let p = P.parts.wear; if (p?.file !== outfit) { drop(p?.list); p = P.parts.wear = { file: outfit, list: meshes(G).map((m) => wear(P, m, std('wear', { roughness: 0.85, map, normalMap }))) }; }
        p.on = true; const top = g(`top_${outfit}`), legs = g(`legs_${outfit}`);
        for (const m of p.list) { const u = paintable(m.material); m.visible = true; if (m.morphTargetDictionary?.tuck !== undefined) m.morphTargetInfluences[m.morphTargetDictionary.tuck] = covered ? 1 : 0; u.uMask.value = mask; u.uSkin.value = skin; u.uA.value = C(top); u.uB.value = C(legs); u.uRef.value.set(lum(C(S.top[outfit])), lum(C(S.legs[outfit])), 1, 1); u.uOn.value.set(top === S.top[outfit] ? 0 : 1, legs === S.legs[outfit] ? 0 : 1, 0, 0); }
      };
    })());

    /* the joins: skin under a wide neckline, a collar without the scarf, shoulders without the shemagh */
    const joins = covered ? [] : w ? [...(outfit === 'thobe' ? ['w_collar'] : []), ...(outfit === 'thobe' || outfit === 'w_tee' ? ['w_chest'] : [])] : outfit === 'thobe' ? ['m_shoulders'] : [];
    for (const k of ['w_collar', 'w_chest', 'm_shoulders']) {
      if (!joins.includes(k)) { const p = P.parts[k]; if (p) p.list.forEach((m) => (m.visible = false)); continue; }
      jobs.push((async () => {
        const [G, map, normalMap, mask] = await Promise.all([glb(k), ...(k === 'w_chest' ? [pic('w_f008_1', true), pic('w_f008_1_n'), pic('w_f008_1_m')] : k === 'm_shoulders' ? [pic(k, true), pic(k + '_n'), blank] : [])]);
        return () => {
          const p = (P.parts[k] ??= { file: k, list: meshes(G).map((m) => wear(P, m, std(k, k === 'w_collar' ? { roughness: 0.75, side: T.DoubleSide } : { roughness: k === 'w_chest' ? 0.62 : 0.85, map, normalMap }))).map((m) => (k === 'm_shoulders' ? fade(m) : m)) });
          for (const m of p.list) {
            m.visible = true; if (k === 'w_collar') { m.material.color = C(g('stitch')); continue; }
            const u = paintable(m.material); u.uMask.value = mask; u.uSkin.value = skin; if (k === 'm_shoulders') { u.uAll.value = 1; u.uA.value = C(g('thobe')); u.uRef.value.x = lum(C(defs.thobe)); u.uOn.value.x = 1; }
          }
        };
      })());
    }

    /* the parts that came with the character: only the colours that were changed need their mask */
    const tint = (k, file, f) => { const m = P.own[k]?.material; if (m) jobs.push(pic(file).then((t) => () => { const u = paintable(m); u.uMask.value = t; f(u); })); }, was = (k) => P.own[k]?.material.userData.u, need = (k, on) => on || was(k);
    if (w) {
      if (need('thobe', g('thobe') !== defs.thobe || g('stitch') !== defs.stitch)) tint('thobe', 'w_thobe_m', (u) => { u.uA.value = C(g('thobe')); u.uB.value = C(g('stitch')); u.uRef.value.set(lum(C(defs.thobe)) * 1.6, lum(C(defs.stitch)), 1, 1); u.uOn.value.set(g('thobe') === defs.thobe ? 0 : 1, g('stitch') === defs.stitch ? 0 : 1, 0, 0); });
      if (need('bodymat', g('skin') !== defs.skin)) tint('bodymat', 'w_hands_m', (u) => (u.uSkin.value = skin));
      const m = P.own.scarf?.material; if (m) { m.userData.c ??= m.color.clone(); m.color.copy(g('coverColor') === defs.coverColor ? m.userData.c : C(g('coverColor'))); }
    } else {
      if (need('body', g('skin') !== defs.skin || g('thobe') !== defs.thobe)) tint('body', 'm_thobe_m', (u) => { u.uSkin.value = skin; u.uA.value = C(g('thobe')); u.uRef.value.x = lum(C(defs.thobe)); u.uOn.value.x = g('thobe') === defs.thobe ? 0 : 1; });
      if (need('shemagh', g('coverColor') !== defs.coverColor)) tint('shemagh', 'm_shemagh_m', (u) => { u.uA.value = C(g('coverColor')); u.uRef.value.x = lum(C(defs.coverColor)); u.uOn.value.x = g('coverColor') === defs.coverColor ? 0 : 1; });
    }
    show(); shapes();
    if (!jobs.length) return undefined;
    return Promise.all(jobs).then((done) => { if (turn !== P.turn) return; for (const f of done) f(); show(); shapes(); });
  },
  pose(root) {
    const P = people.get(root); if (!P) return; const { len } = P, still = len.leg === 1 && len.arm === 1 && len.shoulder === 1; if (still && !P.bent) return; P.bent = !still;
    for (const m of P.moves) {
      const k = len[m.what];
      if (!m.live) m.b.position.copy(m.rest).multiplyScalar(k);
      else { const a = input(m); if (m.hip) m.b.position.copy(a).addScaledVector(P.up, (k - 1) * (a.dot(P.up) - P.foot)); else m.b.position.copy(a).addScaledVector(m.dir, (k - 1) * (m.what === 'leg' ? Math.min(a.dot(m.dir), 0) : a.dot(m.dir))); m.out.copy(m.b.position); }
    }
  },
};
