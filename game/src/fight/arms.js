// The weapons: what each one does, what it looks like, and how it sits in the hand.
// They are ordinary things in the bag (src/game/bag.js). bag.hand is the id of the one you hold; null is your fists.
import * as T from 'three';
import { bag } from '../game/bag.js';
import { bones, reach } from '../shops/body.js';

// slot: place in the wheel, from the top, clockwise. hit: how much it hurts (100 is a full life). rest: seconds between two blows
export const ARMS = {
  hands: { en: 'Fists', ar: 'إيدين', slot: 0, hit: [15, 15, 26], far: 1.75, rest: 0.4 },
  slipper: { en: 'Slipper', ar: 'شحاطة', slot: 1, toss: true, hit: 28, rest: 1.6, price: 1 },
  stone: { en: 'Stones', ar: 'حجار', slot: 2, toss: true, uses: 'stone', hit: 36, rest: 0.9, price: 0.1 },
  stick: { en: 'Stick', ar: 'عصاية', slot: 3, hit: 32, far: 2.15, rest: 0.6, move: 'chop', price: 4 },
  wrench: { en: 'Wrench', ar: 'مفتاح إنجليزي', slot: 4, hit: 42, far: 1.8, rest: 0.68, move: 'chop' },
  shibriya: { en: 'Shibriya dagger', ar: 'شبرية', slot: 5, hit: 50, far: 1.7, rest: 0.5, move: 'right', price: 25 },
  pistol: { en: 'Pistol', ar: 'مسدس', slot: 6, gun: true, uses: 'bullets', clip: 12, hit: 46, far: 45, rest: 0.34, load: 1.3, price: 90 },
  hunting: { en: 'Hunting gun', ar: 'جفت صيد', slot: 7, gun: true, both: true, uses: 'shells', clip: 2, hit: 115, far: 26, rest: 0.9, load: 1.9, price: 140 },
};
export const SLOTS = Object.keys(ARMS).sort((a, b) => ARMS[a].slot - ARMS[b].slot);
const more = { bullets: { en: 'Pistol bullets', ar: 'رصاص مسدس', price: 0.75 }, shells: { en: 'Hunting shells', ar: 'خرطوش صيد', price: 1.5 }, vest: { en: 'Padded vest', ar: 'صدرية واقية', price: 35 }, spoon: { en: 'Prison spoon', ar: 'معلقة', price: 0.1 } };
for (const [id, a] of Object.entries(ARMS)) if (id !== 'hands' && !bag.info(id)) bag.define(id, { en: a.en, ar: a.ar, price: a.price, cat: 'weapon' });
for (const id in more) bag.define(id, { ...more[id], cat: 'weapon' });
export const owned = (id) => id === 'hands' || id === 'slipper' || bag.count(id) > 0;
// what the police take away. The slipper is yours for life
export const ILLEGAL = ['stone', 'stick', 'wrench', 'shibriya', 'pistol', 'hunting', 'bullets', 'shells', 'vest', 'spoon'];

/* ---------- shapes: the hand is at 0. A stick goes up (y), a barrel goes ahead (z) ---------- */
const std = (color, roughness, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
const M = { wood: std('#6d4526', 0.55), dark: std('#1b1d20', 0.42, 0.7), steel: std('#aab0b4', 0.28, 0.9), horn: std('#2a1c12', 0.35), silver: std('#d5d2c6', 0.25, 0.95), stone: std('#b9a88b', 0.95), walnut: std('#4e2d18', 0.4), sole: std('#6b3d22', 0.8) };
const lathe = (p, n = 14) => new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), n);
function shape(pts, deep, bevel = 0.003) { const s = new T.Shape(pts.map((p) => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -deep / 2).rotateY(-Math.PI / 2); } // drawn as [ahead, up]
const curve = (list) => new T.CatmullRomCurve3(list.map((p) => new T.Vector3(...p)));
const MAKE = {
  stick: () => [[lathe([[0, -0.14], [0.013, -0.135], [0.0125, 0.2], [0.014, 0.62], [0.017, 0.68], [0.03, 0.72], [0.033, 0.75], [0.022, 0.79], [0, 0.8]]), M.wood]],
  wrench: () => [[shape([[-0.012, -0.09], [0.012, -0.09], [0.01, 0.17], [0.03, 0.2], [0.034, 0.25], [0.016, 0.25], [0.012, 0.215], [-0.008, 0.215], [-0.012, 0.25], [-0.03, 0.245], [-0.028, 0.195], [-0.01, 0.17]], 0.011), M.steel]],
  shibriya: () => [[lathe([[0, -0.062], [0.024, -0.06], [0.02, -0.045], [0.0115, -0.01], [0.0115, 0.03], [0.022, 0.055], [0.024, 0.062], [0, 0.064]]), M.horn], [lathe([[0.0125, -0.006], [0.0145, 0], [0.0125, 0.006]]), M.silver],
    [shape([[-0.017, 0.062], [0.017, 0.062], [0.02, 0.13], [0.034, 0.19], [0.062, 0.245], [0.02, 0.215], [-0.008, 0.15]], 0.003, 0.002), M.silver]],
  pistol: () => [[shape([[-0.045, 0.028], [-0.042, 0.062], [0.142, 0.062], [0.146, 0.056], [0.146, 0.03]], 0.02), M.dark], [shape([[-0.052, -0.066], [-0.012, -0.07], [0.006, 0.012], [0.05, 0.014], [0.053, 0.03], [-0.038, 0.03]], 0.022, 0.004), M.dark], [new T.CylinderGeometry(0.006, 0.006, 0.012, 10).rotateX(Math.PI / 2).translate(0, 0.046, 0.148), M.steel], [new T.TorusGeometry(0.018, 0.0025, 6, 14).rotateY(Math.PI / 2).translate(0, 0, 0.026), M.dark], [new T.BoxGeometry(0.004, 0.008, 0.006).translate(0, 0.068, 0.134), M.dark]],
  hunting: () => [...[-0.0115, 0.0115].map((x) => [new T.CylinderGeometry(0.0108, 0.0118, 0.68, 14).rotateX(Math.PI / 2).translate(x, 0.045, 0.42), M.dark]), [shape([[-0.03, 0.012], [0.02, 0.01], [0.09, 0.02], [0.09, 0.056], [-0.02, 0.056]], 0.03, 0.004), M.steel], [shape([[0.09, 0.012], [0.3, 0.02], [0.32, 0.034], [0.09, 0.036]], 0.034, 0.005), M.walnut],
    [shape([[-0.42, -0.115], [-0.405, 0.012], [-0.16, 0.022], [-0.02, 0.05], [0, 0.012], [-0.05, -0.022], [-0.14, -0.03], [-0.28, -0.075]], 0.026, 0.008), M.walnut], [new T.TorusGeometry(0.02, 0.0025, 6, 14).rotateY(Math.PI / 2).translate(0, -0.004, 0.02), M.steel]],
  stone: () => { const g = new T.IcosahedronGeometry(0.042, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.18 * Math.sin(p.getX(i) * 90 + 1) * Math.cos(p.getZ(i) * 70) - 0.1 * Math.abs(Math.sin(p.getY(i) * 60)); p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.8, p.getZ(i) * k); } g.computeVertexNormals(); return [[g, M.stone]]; },
  slipper: () => [[shape([[-0.13, 0], [0.13, 0], [0.135, 0.014], [-0.13, 0.02]], 0.085, 0.006), M.sole], [new T.TorusGeometry(0.05, 0.011, 8, 16, Math.PI).translate(0, 0.012, 0.045), M.dark]],
};
export function model(id) { const g = new T.Group(); for (const [geo, mat] of MAKE[id]?.() ?? []) { const m = new T.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; g.add(m); } return g; }

/* ---------- in the hand. grip(root) works for the player and for everybody else ---------- */
const H = new T.Vector3(), F = new T.Vector3(), U = new T.Vector3(), R = new T.Vector3(), A = new T.Vector3(), B = new T.Matrix4(), to = new T.Vector3(), E = new T.Euler(0, 0, 0, 'YXZ');
export function grip(scene) {
  let id = null, thing = null, b = null, of = null; const cache = {}, light = new T.Mesh(new T.PlaneGeometry(0.34, 0.34), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float a=atan(v.y,v.x),r=length(v)*2.;float k=smoothstep(.55+.4*abs(sin(a*3.)),0.,r);gl_FragColor=vec4(vec3(3.,1.7,.6)*k,k);}' }));
  light.visible = false; scene.add(light); let flash = 0;
  return {
    get id() { return id; },
    show(n) { if (n === id) return; if (thing) scene.remove(thing); id = n; thing = MAKE[n] ? (cache[n] ??= model(n)) : null; if (thing) scene.add(thing); },
    fire() { flash = 0.06; },
    // after the animation. aim: 0 to 1, how far the gun is up; yaw, pitch: where it points
    pose(root, face, dt, { aim = 0, yaw = face, pitch = 0, kick = 0, hide = false } = {}) {
      if (of !== root) { of = root; b = bones(root); } if (!b || !thing) { light.visible = false; return; }
      const a = ARMS[id], s = Math.sin(yaw), c = Math.cos(yaw);
      if (aim > 0.01 && a.gun) {
        const h = 1.42 + Math.sin(pitch) * 0.5, out = a.both ? 0.3 : 0.56 - kick * 0.1, side = a.both ? 0.13 : 0.08; root.updateWorldMatrix(true, true);
        to.set(root.position.x + s * out - c * side, root.position.y + h + kick * 0.06, root.position.z + c * out + s * side); reach(b, 'R', to, yaw, aim);
        if (a.both) { to.set(root.position.x + s * 0.55 - c * 0.02, root.position.y + h + 0.03 + Math.sin(pitch) * 0.25, root.position.z + c * 0.55 + s * 0.02); reach(b, 'L', to, yaw, aim); }
        else { to.x += s * -0.03 + c * 0.05; to.z += c * -0.03 - s * 0.05; to.y -= 0.03; reach(b, 'L', to, yaw, aim); }
      }
      for (const n of ['1', '2', '3', '4']) for (const [j, k] of [['', 0.75], ['1', 1.15], ['2', 0.8]]) { const q = b[`RFinger${n}${j}`]; if (q) q.rotateZ(-k); }
      b.RHand.updateWorldMatrix(true, true); b.RHand.getWorldPosition(H); (b.RFinger2 ?? b.RHand).getWorldPosition(F).sub(H).normalize(); (b.RFinger1 ?? b.RHand).getWorldPosition(U).sub((b.RFinger4 ?? b.RHand).getWorldPosition(A)); U.addScaledVector(F, -U.dot(F)).normalize(); R.crossVectors(U, F);
      thing.position.copy(H).addScaledVector(F, 0.075).addScaledVector(R, 0.025); thing.quaternion.setFromRotationMatrix(B.makeBasis(R, U, F));
      if (aim > 0.5 && a.gun) thing.quaternion.setFromEuler(E.set(-pitch - kick * 0.12, yaw, 0));
      thing.visible = !hide && root.visible; if ((flash -= dt) > 0 && thing.visible) { light.visible = true; light.position.set(0, 0.046, a.both ? 0.84 : 0.24).applyQuaternion(thing.quaternion).add(thing.position); light.quaternion.copy(thing.quaternion); light.rotateZ(flash * 90); } else light.visible = false;
    },
    muzzle(v) { return thing ? v.set(0, 0.046, ARMS[id].both ? 0.76 : 0.15).applyQuaternion(thing.quaternion).add(thing.position) : v; },
    hide() { if (thing) thing.visible = false; light.visible = false; },
    free() { if (thing) scene.remove(thing); scene.remove(light); },
  };
}
