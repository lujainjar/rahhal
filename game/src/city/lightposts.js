// The traffic lights you see: a grey mast at the stop line with an arm over wide streets, a low light on the mast, a second one across the
// junction for the first car in the queue, and a red or green man for people. Black boxes with a pale edge, hoods and three round lamps.
// Only the ones near you are drawn: one shape for each part, repeated. The glow is a soft disc, no real light.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GREEN, AMBER } from './lights.js';
import { glowMat } from './time.js';

const paintIt = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new T.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const GAP = 0.36, LAMP = 0.15, BIG = 1.35, LOW = 3.2, MAST = 6.1, POST = 4.05, MAN = 2.0; // the lamps: red on top. LOW, MAN: middle of the box over the kerb
// a flat plate with round corners, d thick, its back at z
function plate(w, h, r, d, z, c, hole) {
  const s = new T.Shape(), a = w / 2, b = h / 2, go = (p, a, b, r) => { p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a, -b, a, -b + r); p.lineTo(a, b - r); p.quadraticCurveTo(a, b, a - r, b); p.lineTo(-a + r, b); p.quadraticCurveTo(-a, b, -a, b - r); p.lineTo(-a, -b + r); p.quadraticCurveTo(-a, -b, -a + r, -b); };
  go(s, a, b, r); if (hole) { const q = new T.Path(); go(q, a - hole, b - hole, r * 0.7); s.holes.push(q); }
  return paintIt(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, z), c);
}
const hood = (y, r, d, z, n) => paintIt(new T.CylinderGeometry(r, r, d, n, 1, true, -Math.PI * 0.62, Math.PI * 1.24).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, y, z), '#0c0d0f'); // against the sun
// front of the box: +z
function head(low) {
  const l = [plate(0.4, 1.16, 0.07, 0.17, -0.085, '#15171a'), plate(0.66, 1.42, 0.08, 0.014, -0.05, '#0b0c0e'), plate(0.7, 1.46, 0.1, 0.018, -0.052, '#e4e4de', 0.035)];
  for (const k of [1, 0, -1]) l.push(hood(k * GAP, LAMP + 0.025, 0.2, 0.18, low ? 8 : 16));
  return mergeGeometries(l);
}
// the little box for people: front +z
const manBox = (low) => mergeGeometries([plate(0.38, 0.76, 0.05, 0.15, -0.075, '#15171a'), hood(0.18, 0.18, 0.12, 0.13, low ? 8 : 14), hood(-0.18, 0.18, 0.12, 0.13, low ? 8 : 14)]);
// a man made of light: round head, limbs with round ends
function man(limbs, y) {
  const l = [new T.CircleGeometry(0.03, 10).translate(limbs[0][0], 0.115, 0).toNonIndexed()];
  for (const [a, b, c, d, w] of limbs.slice(1)) { const L = Math.hypot(c - a, d - b), t = Math.atan2(d - b, c - a); l.push(new T.PlaneGeometry(L, w).rotateZ(t).translate((a + c) / 2, (b + d) / 2, 0).toNonIndexed()); for (const [x, z] of [[a, b], [c, d]]) l.push(new T.CircleGeometry(w / 2, 8).translate(x, z, 0).toNonIndexed()); }
  return mergeGeometries(l).translate(0, y, 0);
}
const STAND = [[0], [0, 0.055, 0, -0.01, 0.062], [-0.05, 0.06, -0.05, -0.025, 0.02], [0.05, 0.06, 0.05, -0.025, 0.02], [-0.018, -0.02, -0.018, -0.13, 0.026], [0.018, -0.02, 0.018, -0.13, 0.026]];
const GO = [[0.012], [0.006, 0.055, 0, -0.01, 0.052], [0.01, 0.062, 0.06, 0.015, 0.02], [0, 0.062, -0.052, 0.01, 0.02], [0.004, -0.02, 0.045, -0.07, 0.027], [0.045, -0.07, 0.05, -0.13, 0.024], [-0.004, -0.02, -0.03, -0.075, 0.027], [-0.03, -0.075, -0.075, -0.12, 0.024]];
// pole of height h with its foot, bolts, little door and cap
function pole(h, r0, r1, n) {
  const l = [new T.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), new T.CylinderGeometry(r0 * 1.9, r0 * 1.9, 0.035, n).translate(0, 0.075, 0), new T.CylinderGeometry(r0 * 1.12, r0 * 1.35, 0.22, n).translate(0, 0.18, 0), new T.SphereGeometry(r1 * 1.04, n, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0), new T.CylinderGeometry(r0 * 1.06, r0 * 1.06, 0.34, 3, 1, true, -0.45, 0.9).translate(0, 0.72, 0)];
  for (let k = 0; k < 4; k++) l.push(new T.CylinderGeometry(0.016, 0.016, 0.05, 6).translate(Math.cos(k * 1.571 + 0.785) * r0 * 1.6, 0.11, Math.sin(k * 1.571 + 0.785) * r0 * 1.6));
  return mergeGeometries(l.map((g) => g.toNonIndexed()));
}
// The glow of a lamp that is on: a disc that always looks at you, never smaller than a few pixels, so that you see the colour from far away. day: only a hint
const GLOW_V = `varying vec3 vC;varying vec2 vU;varying float vK;void main(){vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);vec3 n=normalize((modelViewMatrix*vec4(instanceMatrix[2].xyz,0.)).xyz);float d=length(p.xyz);vK=smoothstep(.05,.45,dot(n,-p.xyz/max(d,.01)));vC=instanceColor;vU=position.xy;p.xyz*=1.-min(.35/max(d,.5),.3);p.xy+=position.xy*max(SIZE,d*.0125);gl_Position=projectionMatrix*p;}`.replace('SIZE', '.62');
const GLOW_F = `uniform float night;varying vec3 vC;varying vec2 vU;varying float vK;void main(){float r=length(vU);if(r>1.)discard;gl_FragColor=vec4(vC*vK*(exp(-r*r*7.)*mix(.55,1.1,night)+pow(1.-r,2.2)*mix(.06,.4,night)),1.);}`;

export function makeLightPosts({ scene, geo, low }) {
  const L = geo.lights; if (!L) return { update() {}, hide() {} };
  const R = low ? 170 : 300, N = low ? 24 : 48, dark = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: T.DoubleSide }), grey = new T.MeshStandardMaterial({ color: '#8d9192', roughness: 0.5, metalness: 0.45, side: T.DoubleSide });
  const inst = (g, m, n, sh) => { const q = new T.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = sh; scene.add(q); return q; }, side = low ? 7 : 12;
  const lens = new T.CircleGeometry(LAMP, low ? 12 : 22), glass = new Float32Array(lens.attributes.position.count * 3).fill(0.72); glass.fill(1.12, 0, 3); lens.setAttribute('color', new T.BufferAttribute(glass, 3)); // brighter in the middle
  const shine = (c) => new T.MeshBasicMaterial({ color: new T.Color(...c), toneMapped: false, fog: false });
  const mast = inst(pole(MAST, 0.125, 0.085, side), grey, N, true), post = inst(pole(POST, 0.08, 0.062, side), grey, N * 2, true),
    arm = inst(mergeGeometries([new T.CylinderGeometry(0.045, 0.07, 1, side).translate(0, 0.5, 0), new T.CylinderGeometry(0.12, 0.12, 0.02, side).translate(0, 0.02, 0)]).rotateZ(-Math.PI / 2), grey, N, true), heads = inst(head(low), dark, N * 3, true),
    lamps = inst(lens, new T.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, toneMapped: false, fog: false }), N * 9, false),
    glow = inst(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { night: glowMat.uniforms.night }, vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), N * 3, false),
    boxes = inst(manBox(low), dark, N * 2, false), stand = inst(man(STAND, 0.18), shine([1.7, 0.03, 0.02]), N * 2, false), go = inst(man(GO, -0.18), shine([0.03, 1.7, 0.4]), N * 2, false), all = [mast, post, arm, heads, lamps, glow, boxes, stand, go];
  // [off, on] for red, yellow, green. More than 1 is a light that shines
  const ON = [[1.9, 0.03, 0.02], [2.3, 1.05, 0], [0.02, 1.7, 0.4]], OFF = [[0.085, 0.012, 0.01], [0.08, 0.05, 0.008], [0.01, 0.06, 0.032]], col = new T.Color();
  glow.setColorAt(0, col.setRGB(0, 0, 0)); lamps.setColorAt(0, col); glow.renderOrder = 3;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), set = (m, i, x, y, z, yaw, a = 1, b = 1, c = 1) => m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(a, b, c))), put = (m, ...o) => { set(m, m.count, ...o); return m.count++; };
  let px = 1e9, pz = 0, shown = [];
  function place(P) {
    px = P.x; pz = P.z; shown = L.near(P.x, P.z, R).filter((a) => !a.post && (a.pole || a.far)).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, N);
    for (const m of all) m.count = 0;
    for (const a of shown) {
      const p = a.pole, yaw = a.h + Math.PI, f = (x, y, z) => { a.heads.push([x - a.s * 0.13, y, z - a.c * 0.13]); put(heads, x, y, z, yaw, BIG, BIG, BIG); put(glow, x, y, z, yaw); for (const k of [1, 0, -1]) put(lamps, x - a.s * 0.125, y + k * GAP * BIG, z - a.c * 0.125, yaw, BIG, BIG, 1); };
      // ux, uz: from the pole over the street. People on the other side look at the box on the pole, the ones here at the box over there
      const base = (q) => geo.ground(q.x, q.z) + 0.1, ux = a.c * (p?.side ?? 1), uz = -a.s * (p?.side ?? 1), box = (x, y, z, d) => { const t = Math.atan2(ux * d, uz * d), X = x + ux * d * 0.17, Z = z + uz * d * 0.17; put(boxes, X, y, Z, t); a.men.push([put(stand, X + ux * d * 0.085, y, Z + uz * d * 0.085, t), X + ux * d * 0.085, y, Z + uz * d * 0.085, t]); go.count = stand.count; };
      a.tone = a.step = -1; a.first = lamps.count; a.disc = glow.count; a.heads = []; a.men = [];
      if (p) {
        const y = base(p); put(p.len ? mast : post, p.x, y, p.z, yaw); f(p.x - a.s * 0.21, y + LOW, p.z - a.c * 0.21); if (a.man) box(p.x, y + MAN, p.z, 1);
        if (p.len) { put(arm, p.x, y + MAST - 0.16, p.z, Math.atan2(-uz, ux), p.len + 0.3); f(p.x + ux * p.len - a.s * 0.19, y + MAST - 0.16, p.z + uz * p.len - a.c * 0.19); }
      }
      if (a.far) { const y = base(a.far); put(post, a.far.x, y, a.far.z, yaw); f(a.far.x - a.s * 0.19, y + LOW, a.far.z - a.c * 0.19); }
      if (a.man) { const y = base(a.man); put(post, a.man.x, y, a.man.z, yaw, 0.85, (MAN + 0.45) / POST, 0.85); box(a.man.x, y + MAN, a.man.z, -1); }
    }
    for (const m of all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  return {
    get shown() { return shown; },
    update(dt, P, show = true) {
      L.t += dt; if (!show) { this.hide(); return; }
      if (Math.hypot(P.x - px, P.z - pz) > 20) place(P); else if (shown.length && !heads.visible) for (const m of all) m.visible = m.count > 0;
      let any = false, step = false;
      for (const a of shown) {
        const s = L.state(a), w = a.men.length ? L.walk(a) : 0, k = w === 1 ? (L.t * 2.4) % 1 < 0.5 ? 1 : 3 : w; // 0 red man, 2 green man, 1 and 3: it blinks
        if (k !== a.step) { a.step = k; step = true; for (const [i, x, y, z, t] of a.men) { set(stand, i, x, y, z, t, ...(k ? [0, 0, 0] : [])); set(go, i, x, y, z, t, ...(k === 1 || k === 2 ? [] : [0, 0, 0])); } }
        if (s === a.tone) continue; a.tone = s; any = true; const on = s === GREEN ? 2 : s === AMBER ? 1 : 0;
        a.heads.forEach(([x, y, z], h) => { set(glow, a.disc + h, x, y + (1 - on) * GAP * BIG, z, a.h + Math.PI); glow.setColorAt(a.disc + h, col.setRGB(...ON[on])); for (let k = 0; k < 3; k++) lamps.setColorAt(a.first + h * 3 + k, col.setRGB(...(k === on ? ON : OFF)[k])); });
      }
      if (any) lamps.instanceColor.needsUpdate = glow.instanceColor.needsUpdate = glow.instanceMatrix.needsUpdate = true;
      if (step) stand.instanceMatrix.needsUpdate = go.instanceMatrix.needsUpdate = true;
    },
    hide() { for (const m of all) m.visible = false; },
  };
}
