// In the Dead Sea: you float on your back, whether you want to or not. Also the mud on people, and the guests of the beach who float, read, sunbathe and rub mud on themselves.
//   P.swim = makeFloat(w, S, P)    P.swim.on: you lie in the water    P.swim.mud(0..1): mud on you    lie(root, bones, ...): puts anybody on the water
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { bones, reach } from '../shops/body.js';

const clamp = T.MathUtils.clamp, A = new T.Vector3(), t_ = (en, ar) => { lang.learn(en, ar); return lang.ar ? lang.tr(en) : en; };
// on the back: the feet point to `face`, the head is behind, the toes look out of the water. Call it after the animation. y: the water
export function lie(root, b, x, y, z, face, { roll = 0, t = 0, paper = false, arms = 0, off = [0, 0] } = {}) {
  const s = Math.sin(face), c = Math.cos(face), bob = 0.025 * Math.sin(t * 1.3 + x); root.rotation.set(-1.32, face, roll, 'YXZ'); root.position.set(x + s * 0.92, y - 0.2 + bob, z + c * 0.92); root.updateWorldMatrix(true, true);
  const at = (f, u, l) => A.set(x + off[0] + s * f + c * l, y + u + bob, z + off[1] + c * f - s * l).clone(); // f: to the feet, u: up, l: to the left
  if (paper) for (const [q, k] of [['L', 1], ['R', -1]]) reach(b, q, at(-0.12, 0.42 + roll * k * 0.2, 0.24 * k), face); else for (const [q, k] of [['L', 1], ['R', -1]]) reach(b, q, at(-0.3 + 0.25 * Math.sin(t * 2.6 + arms) * (arms ? 1 : 0.15), 0.0, 0.75 * k), face);
}
// a newspaper, held open. It is nobody's real paper
export function newspaper() { const c = document.createElement('canvas'); c.width = 512; c.height = 360; const k = c.getContext('2d'); k.fillStyle = '#ece6d6'; k.fillRect(0, 0, 512, 360); k.fillStyle = '#26231f'; k.textAlign = 'center'; k.font = '800 40px Tajawal'; k.fillText('أخبار البحر', 384, 46); k.fillText('أخبار البحر', 128, 46); for (const x0 of [14, 270]) { k.fillRect(x0, 60, 228, 3); k.fillStyle = '#8d8a80'; k.fillRect(x0, 74, 108, 78); k.fillStyle = '#6f6a60'; for (let y = 74; y < 346; y += 9) for (const x of [0, 1]) if (x || y > 160) k.fillRect(x0 + x * 120, y, 100 - ((y * 7) % 23), 3); k.fillStyle = '#26231f'; } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const g = new T.PlaneGeometry(0.62, 0.43, 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.abs(p.getX(i) / 0.31) ** 1.4); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: 0.95, side: T.DoubleSide })); m.castShadow = true; m.free = () => { g.dispose(); t.dispose(); m.material.dispose(); }; return m; }
// the paper stands over the chest and looks at the face. Yours, or a guest's
export const hold = (m, x, y, z, face, roll = 0) => { m.position.set(x - Math.sin(face) * 0.1, y + 0.46, z - Math.cos(face) * 0.1); m.rotation.set(-0.35, face + Math.PI, roll, 'YXZ'); };

// mud on somebody: grey and shining when it is wet, pale and cracked when it is dry. What they wear and look like stays underneath
export function muddy(root) {
  const U = { mudK: { value: 0 }, mudDry: { value: 0 }, mudT: { value: 1.75 } }, old = []; let on = false;
  const put = () => { on = true; root.traverse((m) => { if (!m.isMesh) return; const one = (a) => { if (!a?.isMeshStandardMaterial || a.transparent) return a; const q = a.clone(), f = a.onBeforeCompile, key = a.customProgramCacheKey; q.onBeforeCompile = (s, r) => { f?.call(a, s, r); Object.assign(s.uniforms, U); if (!/varying vec3 vMud/.test(s.vertexShader)) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMud;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMud=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMud;uniform float mudK,mudDry,mudT;float mudA=0.;float hm(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nm(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hm(i),hm(i+vec3(1,0,0)),f.x),mix(hm(i+vec3(0,1,0)),hm(i+vec3(1,1,0)),f.x),f.y),mix(mix(hm(i+vec3(0,0,1)),hm(i+vec3(1,0,1)),f.x),mix(hm(i+vec3(0,1,1)),hm(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vMud;float h=p.y/mudT,n=nm(p*13.)*.6+nm(p*37.)*.4,l=dot(diffuseColor.rgb,vec3(.3,.6,.1));mudA=smoothstep(1.-mudK*1.25,1.14-mudK*1.25,n*.9+.1)*mix(1.,.0,smoothstep(.975,1.,h));mudA*=mudK>.001?1.:0.;float cr=mudDry*smoothstep(.06,.0,abs(nm(p*19.)-.5))*.6;vec3 wet=vec3(.105,.112,.110),dry=vec3(.30,.29,.265);vec3 m=mix(wet,dry,mudDry)*(.72+.5*n)*(.62+.75*sqrt(l))*(1.-cr);diffuseColor.rgb=mix(diffuseColor.rgb,m,mudA*.96);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.30,.95,mudDry),mudA);'); };
    q.customProgramCacheKey = () => `mud-${key?.call(a) ?? ''}`; old.push([m, a, q]); return q; }; m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); }); };
  const off = () => { on = false; const back = new Map(old.map(([, a, q]) => [q, a])); root.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((q) => back.get(q) ?? q) : back.get(m.material) ?? m.material; }); for (const [, , q] of old) q.dispose(); old.length = 0; };
  return { root, get k() { return U.mudK.value; }, set(k, dry = 0) { U.mudK.value = k; U.mudDry.value = dry; if (k > 0.01 && !on) put(); else if (k <= 0.01 && on) off(); }, tall(h) { U.mudT.value = h; }, off() { if (on) off(); } };
}

export function makeFloat(w, S, P) {
  const sea = P.sites.sea, ride = { x: 0, y: 0, z: 0, face: 0 }; let on = false, v = 0, push = 0, roll = 0, t = 0, b = null, me = null, mud = null, k = 0, dry = 0, told = false, shown = '', gone = false; const paper = newspaper(); paper.visible = false; P.group.add(paper);
  const input = () => { const q = w.stick ?? { x: 0, y: 0 }, K = w.key, o = (...c) => (c.some((e) => K[e]) ? 1 : 0); return [clamp(o('KeyW', 'ArrowUp') - o('KeyS', 'ArrowDown') - q.y, -1, 1), clamp(o('KeyD', 'ArrowRight') - o('KeyA', 'ArrowLeft') + q.x, -1, 1)]; };
  const deep = (x, z) => sea - P.sites.bottom(x, z), here = () => S.local(w.pos.x, w.pos.z);
  function start() { const [x, z] = here(); on = true; v = 0; push = 0; Object.assign(ride, { x: w.pos.x, z: w.pos.z, y: sea - 0.3, face: w.face }); w.hold = ride; if (!told) { told = true; hud.toast(t_('You cannot sink here! The salt carries you', 'ما بتقدر{|ي} تغرق{|ي} هون! الملح بحملك'), 'good'); } void x; void z; w.look(w.yaw, 0.3, 4.4); }
  function stop() { if (!on) return; on = false; api.paper = false; if (w.hold === ride) w.hold = null; if (me) me.rotation.order = 'XYZ'; w.place(ride.x, ride.z, ride.face); w.look(w.yaw, 0.12, 3.6); }
  const pose = (root, dt) => { if (gone) return; if (me !== root) { me = root; b = bones(root); mud?.off(); mud = muddy(root); } mud.set(k, dry); paper.visible = false; if (!on || !b || w.hold !== ride) { if (root.rotation.order !== 'XYZ') root.rotation.order = 'XYZ'; return; } const [x, z] = here(); lie(root, b, w.pos.x, sea, w.pos.z, ride.face, { roll, t, paper: api.paper, arms: Math.abs(v) > 0.25 ? 1 : 0 }); if (api.paper) { paper.visible = root.visible; hold(paper, x, sea, z, ride.face, roll); } void dt; };
  w.pose.push(pose);
  const api = {
    paper: false, lock: false, get on() { return on; }, get speed() { return v; }, get roll() { return roll; }, set roll(q) { roll = q; }, ride, deep, input, stop,
    mud(q, d = dry) { k = q; dry = d; }, get muddy() { return k; }, get dry() { return dry; },
    update(x, z, dt) {
      t += dt; if (on && w.hold !== ride) { on = false; api.paper = false; if (me) me.rotation.order = 'XYZ'; }
      const d = deep(x, z); if (!on && d > 0.9 && !w.hold && !w.ride && !w.flying && w.pos.y < sea - 0.5 && !document.body.classList.contains('away')) start();
      if (on) {
        if (d < 0.68 && !api.lock) { stop(); } else {
          const [f, r] = api.lock ? [0, 0] : input(), l = Math.min(1, Math.hypot(f, r)); push = Math.max(0, push - dt * 0.9); const want = l > 0.1 ? l * (1.05 + 1.25 * Math.min(1, push)) : 0; v += (want - v) * Math.min(1, dt * 1.6);
          if (l > 0.1) { const a = w.yaw + Math.atan2(-r, f), q = Math.atan2(Math.sin(a + Math.PI - ride.face), Math.cos(a + Math.PI - ride.face)); ride.face += clamp(q, -dt * 1.5, dt * 1.5); ride.go = a; } // you swim on your back: the head goes first
          let [nx, nz] = [ride.x + Math.sin(ride.go ?? 0) * v * dt + 0.03 * Math.sin(t * 0.4) * dt, ride.z + Math.cos(ride.go ?? 0) * v * dt]; [nx, nz] = w.geo.push(nx, nz, 0.45); ride.x = nx; ride.z = nz; ride.y = sea - 0.3; if (!api.paper) roll += (0.05 * Math.sin(t * 0.9) - roll) * Math.min(1, dt * 2);
        }
      }
      if (k > 0 && !api.keep && on) { k = Math.max(0, k - dt * 0.07); dry = Math.max(0, dry - dt * 0.4); } else if (k > 0 && !on && !api.keep) dry = Math.min(1, dry + dt * 0.02);
      const key = on && !api.lock && !api.paper ? 'kick' : ''; if (key !== shown) { shown = key; hud.action('float', key ? { label: t_('Kick your legs', 'حرّك{|ي} رجليك'), key: 'Space', press: () => (push = Math.min(1.6, push + 0.9)) } : null); }
    },
    free() { gone = true; stop(); hud.action('float', null); mud?.off(); paper.free(); const i = w.pose.indexOf(pose); if (i >= 0) w.pose.splice(i, 1); if (me) me.rotation.order = 'XYZ'; },
  };
  return api;
}

/* ---------- the guests of the beach ---------- */
const G = [ // kind, x, z, face, model, look, wear
  ['read', -15, -19, 0.9, 'dana', { robe: '#26333d', pants: '#26333d' }, {}], ['float', -22, 20, 2.3, 'omar-student', { robe: '#2f6f92', pants: '#1f3f55' }, {}], ['mud', 14.2, 50, 1.3, 'hamzeh', { robe: '#4c5a5f', pants: '#3a4348' }, {}], ['mudrub', 15.2, 55.6, 2.4, 'leen-student', {}, {}],
  ['float', -58.4, -35, 0.4, 'leen-student', { robe: '#b4504a' }, {}], ['dry', 20.5, 57.5, -2, 'omar-student', { robe: '#6b6f70', pants: '#44494c' }, {}], ['sun', 0, 0, 0, 'hamzeh', { robe: '#e9dfc9', pants: '#3b6b7c' }, {}], ['sun', 0, 1, 0, 'dana', { robe: '#d9765a', pants: '#e9dfc9' }, { hat: '#e2cf9a' }], ['float', -27, -48, -1.2, 'hamzeh', { robe: '#c98a3a', pants: '#3d4b52' }, {}],
];
export function makeBathers(w, S, P, folk, low) {
  const sea = P.sites.sea, guests = P.sites.guests ?? G, list = (low ? guests.slice(0, 5) : guests).map(([kind, x, z, face, model, look, wear, y], i) => { if (kind === 'sun' && P.sites.beds) { const q = P.sites.beds[z ? 9 : 2] ?? P.sites.beds[0]; return { kind, x: q[0], z: q[1], y: q[2], face: -Math.PI / 2, model, look, wear, i }; } return { kind, x, z, y, face, model, look, wear, i }; }); let t = 0, gone = false; const papers = [];
  const solid = (x, z, r) => { for (const o of list) { if (!o.root) continue; const u = x - o.x, v = z - o.z, d = Math.hypot(u, v) || 0.01, m = (o.kind === 'read' || o.kind === 'float' ? 0.75 : 0.32) + r - d; if (o.kind !== 'sun' && m > 0) { x += (u / d) * m; z += (v / d) * m; } } return [x, z]; };
  return { solid, list,
    update(px, pz, dt) { t += dt; for (const o of list) { const d = Math.hypot(o.x - px, o.z - pz); if (d < 110 && !o.root && !o.loading) { o.loading = true; folk.body(o, o.model, o.look, o.wear).then((r) => { if (!r || gone) return; o.b = bones(r); if (/mud|dry/.test(o.kind)) { o.mud = muddy(r); o.mud.set(o.kind === 'mudrub' ? 0.62 : 1, o.kind === 'dry' ? 1 : 0.1); } if (o.kind === 'read') { o.paper = newspaper(); papers.push(o.paper); folk.group.add(o.paper); } }).catch(() => {}); }
      if (!o.root || !o.b) continue; const see = d < 130; o.root.visible = see; if (o.paper) o.paper.visible = see; if (!see) continue; if (d < 60) o.mix.update(dt); const T_ = t + o.i * 2;
      if (o.kind === 'read' || o.kind === 'float') { const x = o.x + 0.5 * Math.sin(T_ * 0.13), z = o.z + 0.4 * Math.cos(T_ * 0.11), f = o.face + 0.25 * Math.sin(T_ * 0.09); lie(o.root, o.b, x, sea, z, f, { roll: 0.05 * Math.sin(T_), t: T_, paper: !!o.paper, off: [P.at.x, P.at.z] }); if (o.paper) hold(o.paper, x, sea, z, f); continue; }
      if (o.kind === 'sun') { o.root.rotation.set(-1.42, o.face, 0, 'YXZ'); o.root.position.set(o.x + Math.sin(o.face) * 0.95, o.y + 0.47, o.z + Math.cos(o.face) * 0.95); continue; }
      const y = S.foot(o.x + P.at.x, o.z + P.at.z) ?? 0; o.root.position.set(o.x, y, o.z); o.root.rotation.y = o.face + 0.12 * Math.sin(T_ * 0.3); if (o.kind !== 'dry' && d < 40) { const s = Math.sin(o.root.rotation.y), c = Math.cos(o.root.rotation.y), k = Math.sin(T_ * 3.4), side = Math.floor(T_ / 5) % 2 ? 1 : -1, a = side > 0 ? 'L' : 'R', e = side > 0 ? 'R' : 'L'; o.root.updateWorldMatrix(true, true); const R = o.b[a + 'Hand'].getWorldPosition(new T.Vector3()); const base = new T.Vector3(o.x + P.at.x + s * 0.32 + c * 0.16 * side, y + 1.08, o.z + P.at.z + c * 0.32 - s * 0.16 * side); void R; reach(o.b, a, base, o.root.rotation.y); reach(o.b, e, new T.Vector3(base.x - s * 0.1 + c * (0.05 + 0.07 * k) * side, base.y + 0.1 + 0.1 * k, base.z - c * 0.1 - s * (0.05 + 0.07 * k) * side), o.root.rotation.y); }
    } },
    free() { gone = true; for (const o of list) { o.mix?.stopAllAction(); o.mud?.off(); for (const m of o.mats ?? []) m.dispose(); } for (const p of papers) { p.free(); p.removeFromParent(); } } };
}
