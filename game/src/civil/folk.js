// The people of the Civil Status office: clerks who stay, visitors who take a number, sit, go to a window and leave, and the sounds of the hall.
// One model, many people: clothes get another colour (dye), only below the neck and not on the hands.
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { lampy } from '../abdali/make.js';
import { bones, sit, hipOf } from '../shops/body.js';
import { SEATS, YAW, toWorld, toLocal, stand } from './plan.js';

const col = (c) => new T.Color(c);
function dye(m, { shirt, pants = shirt, neck = 0.825 }, tall) {
  const q = m.clone(), u = { shirtC: { value: col(shirt) }, pantsC: { value: col(pants) }, tallM: { value: tall }, neckM: { value: neck } }; q.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;uniform vec3 shirtC,pantsC;uniform float tallM,neckM;').replace('#include <map_fragment>', `#include <map_fragment>
{ float h=vBind.y/tallM,x=abs(vBind.x)/tallM,l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); float on=smoothstep(neckM,neckM-.015,h)*smoothstep(.03,.05,h)*smoothstep(.285,.275,x); vec3 t=mix(pantsC,shirtC,smoothstep(.495,.505,h)); diffuseColor.rgb=mix(diffuseColor.rgb,t*(.5+1.15*sqrt(l)),on*.92); }`);
  }; q.customProgramCacheKey = () => 'civildye'; return lampy(q, 0.8, 'dye');
}
const LOOKS = [['omar-student', '#7a1f26', '#26303a'], ['dana', '#1f5a4a', '#23262a'], ['hamzeh', '#1f3f6b', '#3a3a3e'], ['leen-student', '#6b4a86', '#2e3c49'], ['abu-samer-bus-driver', '#6f5a3a', '#4a4038'], ['doctor', '#5c6a74', '#2a2d31'], ['salem', '#d8cfb8', '#d8cfb8'], ['faris-cashier', '#2f6f76', '#33363b'], ['omar-student', '#c9a04a', '#4b5138'], ['leen-student', '#a84f5f', '#1b1b1e'], ['hamzeh', '#dcd6c8', '#4a3526'], ['dana', '#b8763a', '#2e3c49']];

export function makeFolk(w, cv, { low }) {
  const { geo, pos } = w, list = [], Y = () => geo.civil.Y, free = new Set(); let n = 0;
  // opts: { a, b, yaw, shirt, pants, seat, cap, hat, pack, title }
  async function add(model, o) {
    const g = await w.gang.people.load(model), root = clone(g.scene), mix = new T.AnimationMixer(root), c = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); let tall = 1.8;
    root.traverse((q) => { if (q.isMesh) { q.geometry.boundingBox ?? q.geometry.computeBoundingBox(); tall = Math.max(1.5, q.geometry.boundingBox.max.y); } }); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = false; q.material = o.shirt ? dye(q.material, o, tall) : lampy(q.material.clone(), 0.8, 'p'); } });
    const p = { model, root, mix, c, a: o.a, b: o.b, yaw: o.yaw ?? 0, home: o.yaw ?? 0, seat: null, title: o.title, way: [], is: null, v: 1.05 + Math.random() * 0.25, bones: bones(root), held: 0, wait: 0, ...o.more }; p.hip = p.bones ? hipOf(p.bones, root) : 0.93; Object.defineProperties(p, { x: { get: () => toWorld(p.a, p.b)[0] }, z: { get: () => toWorld(p.a, p.b)[1] } });
    const head = p.bones?.Head; if (head && (o.cap || o.hat)) { // a cap or a straw hat, put on the head as it is when nothing moves
      root.updateMatrixWorld(true); const top = tall + (o.hat ? -0.1 : -0.075), m = new T.MeshStandardMaterial({ color: o.cap ?? o.hat, roughness: 0.8 }), h = new T.Group(); lampy(m, 0.8, 'hat'); if (o.hat) { h.add(new T.Mesh(new T.CylinderGeometry(0.2, 0.21, 0.015, 24), m), new T.Mesh(new T.SphereGeometry(0.112, 18, 10, 0, 7, 0, 1.6).scale(1, 0.95, 1.12), m)); } else { const t = new T.Mesh(new T.CylinderGeometry(0.146, 0.118, 0.1, 22).scale(1, 1, 1.1), m), v = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, -1.3, 2.6), new T.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.4 })); t.position.y = 0.03; v.position.set(0, -0.016, 0.062); h.add(t, v); }
      h.position.set(0, top, 0.012); root.add(h); h.updateMatrixWorld(true); head.attach(h); }
    if (o.pack && p.bones?.Spine1) { const m = lampy(new T.MeshStandardMaterial({ color: o.pack, roughness: 0.9 }), 0.8, 'hat'), h = new T.Group(), q = new T.Mesh(new T.BoxGeometry(0.32, 0.46, 0.19), m), r = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.4, 12).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: '#3a5a86', roughness: 0.9 })); r.position.y = 0.29; h.add(q, r); root.updateMatrixWorld(true); h.position.set(0, tall * 0.68, -0.22); root.add(h); h.updateMatrixWorld(true); p.bones.Spine1.attach(h); }
    if (o.seat) { p.seat = o.seat; p.yaw = Math.PI; free.delete(o.seat); o.seat.by = p; } play(p, 'idle'); mix.update(Math.random() * 5); (o.room ?? cv.hall).add(root); list.push(p); if (!o.seat && !o.visitor) stand(p); set(p); return p;
  }
  const play = (p, k) => { if (!p.c[k]) k = 'idle'; if (p.is === k || !p.c[k]) return; p.c[p.is]?.fadeOut(0.25); p.c[k].reset().setEffectiveWeight(1).fadeIn(p.is ? 0.25 : 0).play(); p.is = k; };
  const set = (p) => { const y = p.seat && !p.way.length ? Y() + p.seat.h + 0.1 - p.hip : p.b > 0.8 ? geo.foot(...toWorld(p.a, p.b)) : Y(); p.y = p.y === undefined || Math.abs(p.y - y) > 1 ? y : p.y + (y - p.y) * 0.2; p.root.position.set(p.a, p.seat && !p.way.length ? y : p.y, p.b); p.root.rotation.y = p.yaw; };
  for (const s of SEATS) free.add(s);
  // from here to there, down the middle: to the back on the right-hand side, to the front on the left
  const way = (p, to) => { const l = [], back = to[1] < p.b, lane = back ? 0.85 : -0.85, zone = (b) => (b > -9.9 ? 0 : b < -19.2 ? 2 : 1), f = zone(p.b), t = zone(to[1]); if (p.seat) { l.push([p.seat.a, p.seat.b - 0.9], [lane, p.seat.b - 0.9]); } else if (f !== t) l.push([lane, f ? -20.6 : -9.3]); if (f !== t || p.seat) { if (t === 2) l.push([lane, -20.6]); else if (t === 0) l.push([lane, -9.3]); } return [...l, to]; };

  /* ---------- visitors ---------- */
  const OUT = [[-0.45, -3.6], [-0.45, 2], [-7, 3.9], [-15, 9]], IN = [[13, 9.5], [7, 4.2], [0.45, 2], [0.45, -3.6], [-2.5, -4.4]];
  const pickSeat = () => { const l = [...free].filter((s) => !s.keep); return l[Math.floor(Math.random() * l.length)]; };
  async function visitor(at = 'door') {
    const [m, shirt, pants] = LOOKS[n++ % LOOKS.length], s = at === 'seat' ? pickSeat() : null; if (s) free.delete(s);
    const p = await add(m, { a: s ? s.a : IN[0][0], b: s ? s.b : IN[0][1], yaw: Math.PI, shirt, pants, seat: s, visitor: true, more: { does: s ? 'sit' : 'come', visitor: true } }); if (!s) p.way = IN.slice(1).map((q) => [...q]); else p.wait = Math.random() * 20; return p;
  }
  let most = 99; // how many visitors walk in and out now
  const arrive = (p) => {
    if (p.then) { const f = p.then; p.then = null; f(p); return; }
    if (p.does === 'come') { p.does = 'ticket'; p.wait = 2 + Math.random() * 2; p.want = Math.PI; fx.beep?.(p); }
    else if (p.does === 'toseat') { p.does = 'sit'; p.seat = p.next; p.next = null; p.yaw = p.want = Math.PI; p.wait = 8 + Math.random() * 15; }
    else if (p.does === 'towin') { p.does = 'talk'; p.want = Math.PI; p.wait = 7 + Math.random() * 9; }
    else if (p.does === 'leave') { p.does = 'away'; p.wait = 3 + Math.random() * 8; p.root.visible = false; }
  };
  const go = (p, to, does) => { p.way = way(p, to); p.does = does; if (p.seat) { const s = p.seat; p.a = s.a; p.b = s.b - 0.45; p.seat = null; s.by = null; free.add(s); } };
  const fx = {};
  const turn = (p, dt, k = 5) => { p.yaw += ((((((p.want ?? p.home) - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319) - Math.PI) * Math.min(1, dt * k); };
  function step(p, dt, me) {
    if (p.way.length) {
      const [x, z] = p.way[0], dx = x - p.a, dz = z - p.b, d = Math.hypot(dx, dz), ahead = (a, b, r) => Math.hypot(a - p.a - (dx / d) * 0.5, b - p.b - (dz / d) * 0.5) < r, stop = d > 0.2 && p.held < 2.2 && (ahead(...me, 0.62) || list.some((q) => q !== p && !q.seat && q.root.visible && q.does !== 'away' && ahead(q.a, q.b, 0.45)));
      if (d < 0.14) { p.way.shift(); if (!p.way.length) { p.v0 = 0; arrive(p); } return; } if (stop) { p.held += dt; play(p, 'idle'); return; } if (p.held > 0 && (p.held += dt) > 4) p.held = 0;
      const v = Math.min(p.v, d * 4 + 0.3); p.a += (dx / d) * v * dt; p.b += (dz / d) * v * dt; p.want = Math.atan2(dx, dz); turn(p, dt, 7); play(p, 'walk'); return;
    }
    if (p.visitor) {
      p.wait -= dt;
      if (p.does === 'ticket' && p.wait < 0) { const s = pickSeat(); if (s) { free.delete(s); p.next = s; p.does = 'toseat'; p.way = [...way(p, [0.85, s.b - 0.9]), [s.a, s.b - 0.9], [s.a, s.b - 0.4]]; } }
      else if (p.does === 'talk' && p.wait < 0) { fx.stamp?.(p); p.way = [...way(p, [-0.85, -9.3]), ...OUT.map((q) => [...q])]; p.does = 'leave'; p.win.busy = null; p.win = null; }
      else if (p.does === 'away' && p.wait < 0 && list.filter((q) => q.visitor && q.does !== 'away').length < most) { [p.a, p.b] = IN[0]; p.y = undefined; p.root.visible = true; p.way = IN.slice(1).map((q) => [...q]); p.does = 'come'; }
    }
    if (!p.seat) { if (!p.visitor) { const d = Math.hypot(p.a - me[0], p.b - me[1]); p.want = d < 3.2 && !p.still ? Math.atan2(me[0] - p.a, me[1] - p.b) : p.home; } turn(p, dt, 4); play(p, p.says > 0 || p.does === 'talk' ? 'talk' : 'idle'); if (p.says > 0) p.says -= dt; }
  }
  return {
    list, add, free, fx, go, visitor, way, set most(n) { most = n; },
    // somebody for a scene walks there, and then f(p). to: [[a, b], ...]
    send(p, to, f = null, home = null) { p.way = to.map((q) => [...q]); p.then = f; p.still = true; if (home !== null) p.home = home; },
    // somebody who waits goes to this window; gives back true when there was one
    call(q) { const l = list.filter((p) => p.does === 'sit'); if (!l.length || q.busy) return false; const p = l.sort((x, y) => x.wait - y.wait)[0]; p.win = q; q.busy = p; go(p, [q.a + (q.n % 2 ? 0.2 : -0.2), q.b + 0.25], 'towin'); return true; },
    update(dt, open) {
      const me = toLocal(pos.x, pos.z), c = toLocal(w.cam.position.x, w.cam.position.z);
      for (const p of list) { const show = open && p.does !== 'away' && !p.gone; if (!show) { p.root.visible = false; p.off = true; if (open && p.does === 'away') step(p, dt, me); continue; } p.off = false; step(p, dt, me); const d = Math.hypot(p.a - c[0], p.b - c[1]); p.root.visible = d < (low ? 20 : 60); if (!p.root.visible) continue; set(p); if (d < 25 || (p.n = (p.n ?? 0) + 1) % 3 === 0) p.mix.update(d < 25 ? dt : dt * 3); if (p.seat && p.bones) { p.root.updateMatrixWorld(true); sit(p.bones, p.root, YAW + p.yaw, { feet: 0.1 }); } }
    },
  };
}

// what you hear: the chime and the speaker, stamps, a baby, all made here. near: 0 to 1
export function makeSounds(w) {
  const on = () => { const S = w.sound; return S?.on && S.context?.state === 'running' ? S : null; };
  const note = (f, t, len, vol, type = 'sine') => { const S = on(); if (!S) return; const C = S.context, o = C.createOscillator(), g = C.createGain(), n = C.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + 0.012); g.gain.exponentialRampToValueAtTime(1e-4, n + len); o.connect(g).connect(S.out ?? C.destination); o.start(n); o.stop(n + len + 0.05); };
  const puff = (t, len, f, vol) => { const S = on(); if (!S) return; const C = S.context, b = C.createBuffer(1, C.sampleRate * len, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = C.createBufferSource(), q = C.createBiquadFilter(), g = C.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = vol; s.connect(q).connect(g).connect(S.out ?? C.destination); s.start(C.currentTime + t); };
  let arab; const voice = () => { if (arab) return arab; try { arab = speechSynthesis.getVoices().find((v) => /^ar/i.test(v.lang)); } catch {} return arab; }; voice();
  return {
    door() { puff(0, 0.3, 700, 0.35); note(150, 0.05, 0.18, 0.06, 'triangle'); puff(0.42, 0.14, 260, 0.7); }, down() { note(220, 0, 0.9, 0.08, 'sawtooth'); note(110, 0.25, 1.1, 0.08, 'sawtooth'); puff(0, 0.1, 300, 0.6); },
    // the trill of a wedding
    joy() { const S = on(); if (!S) return; const C = S.context, t = C.currentTime + 0.02; for (const [f, d] of [[1, 0], [1.12, 0.18]]) { const o = C.createOscillator(), l = C.createOscillator(), a = C.createGain(), g = C.createGain(), b = C.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(980 * f, t + d); o.frequency.linearRampToValueAtTime(1180 * f, t + d + 1.5); l.type = 'square'; l.frequency.value = 12.5; a.gain.value = 130; l.connect(a).connect(o.frequency); b.type = 'bandpass'; b.frequency.value = 2200; b.Q.value = 2.2; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.055, t + d + 0.12); g.gain.setValueAtTime(0.055, t + d + 1.3); g.gain.linearRampToValueAtTime(0, t + d + 1.7); o.connect(b).connect(g).connect(S.out ?? C.destination); for (const q of [o, l]) { q.start(t + d); q.stop(t + d + 1.8); } } },
    chime(near = 1) { note(740, 0, 0.6, 0.05 * near); note(587, 0.22, 0.8, 0.05 * near); }, good() { note(784, 0, 0.18, 0.06, 'triangle'); note(1175, 0.1, 0.35, 0.06, 'triangle'); }, bad() { note(196, 0, 0.3, 0.07, 'triangle'); }, beep(near = 1) { note(1175, 0, 0.12, 0.03 * near); },
    stamp(near = 1) { puff(0, 0.09, 420, 0.9 * near); note(92, 0, 0.12, 0.25 * near); puff(0.02, 0.05, 2400, 0.12 * near); }, paper() { puff(0, 0.22, 5200, 0.16); puff(0.16, 0.2, 4200, 0.12); }, machine() { for (let i = 0; i < 3; i++) { puff(i * 0.5, 0.45, 900, 0.14); note(118, i * 0.5, 0.45, 0.03, 'sawtooth'); } }, flash() { puff(0, 0.12, 7000, 0.3); note(2600, 0.02, 0.5, 0.012); },
    ring() { for (const t of [0, 0.28]) { note(1318, t, 0.14, 0.06, 'triangle'); note(1568, t + 0.14, 0.2, 0.06, 'triangle'); } },
    // a baby who has waited long enough
    baby(near = 1) { const S = on(); if (!S) return; const C = S.context; let t = C.currentTime; for (let i = 0; i < 4; i++) { const len = 0.55 + Math.random() * 0.4, o = C.createOscillator(), g = C.createGain(), a = C.createBiquadFilter(), b = C.createBiquadFilter(), m = C.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(390, t); o.frequency.linearRampToValueAtTime(520, t + len * 0.3); o.frequency.linearRampToValueAtTime(400, t + len); a.type = b.type = 'bandpass'; a.frequency.value = 1100; b.frequency.value = 2900; a.Q.value = 4; b.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.075 * near, t + 0.08); g.gain.setValueAtTime(0.075 * near, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len); o.connect(a).connect(m); o.connect(b).connect(m); m.connect(g).connect(S.out ?? C.destination); o.start(t); o.stop(t + len + 0.05); t += len + 0.22 + Math.random() * 0.25; } },
    // the speaker on the wall: the phone or computer reads the number in Arabic, when it has an Arabic voice
    speak(n, win) { if (!on() || !voice()) return; try { const u = new SpeechSynthesisUtterance(`رقم ${n}، شباك ${win}`); u.voice = arab; u.lang = arab.lang; u.rate = 0.9; u.volume = 0.7; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} },
  };
}
