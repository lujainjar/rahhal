// In the Red Sea: you swim with a mask, and you can dive down to the reef. Your breath lasts about 25 seconds. Under water everything is blue and the far things fade.
//   P.swim = makeSwim(w, S, P)     on, deep (metres under the surface), breath 0..1, lock, stop()
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { bones, reach } from '../shops/body.js';

const clamp = T.MathUtils.clamp, t_ = (en, ar) => { lang.learn(en, ar); return lang.ar ? lang.tr(en) : en; }, A = new T.Vector3();
export function makeSwim(w, S, P) {
  const sea = P.sites.sea, ride = { x: 0, y: 0, z: 0, face: 0 }; let on = false, v = 0, down = 0, t = 0, me = null, b = null, told = false, shown = '', gone = false, dive = false, breath = 1, blue = 0, near0 = 0, far0 = 0;
  const veil = document.createElement('div'); veil.id = 'under'; veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at 50% 30%,rgba(20,140,165,.34),rgba(2,48,84,.74));transition:opacity .25s'; document.body.append(veil);
  const input = () => { const q = w.stick ?? { x: 0, y: 0 }, K = w.key, o = (...c) => (c.some((e) => K[e]) ? 1 : 0); return [clamp(o('KeyW', 'ArrowUp') - o('KeyS', 'ArrowDown') - q.y, -1, 1), clamp(o('KeyD', 'ArrowRight') - o('KeyA', 'ArrowLeft') + q.x, -1, 1)]; };
  const floor = (x, z) => P.sites.bottom(x, z), here = () => S.local(w.pos.x, w.pos.z);
  function start() { on = true; v = 0; down = 0; dive = false; Object.assign(ride, { x: w.pos.x, z: w.pos.z, y: sea - 1.2, face: w.face }); w.hold = ride; if (!told) { told = true; hud.toast(t_('Mask on. Dive to see the reef', 'البس{|ي} القناع. اغطس{|ي} تشوف{|ي} المرجان'), 'good'); } w.look(w.yaw, 0.28, 4.2); }
  function stop() { if (!on) return; on = false; dive = false; down = 0; hud.bar('breath', null); if (w.hold === ride) w.hold = null; if (me) me.rotation.order = 'XYZ'; w.place(ride.x, ride.z, ride.face); w.look(w.yaw, 0.12, 3.6); }
  // face down, legs that kick, arms that pull
  const pose = (root) => { if (gone) return; if (me !== root) { me = root; b = bones(root); } if (!on || !b || w.hold !== ride) { if (root.rotation.order !== 'XYZ') root.rotation.order = 'XYZ'; return; } const f = ride.face, s = Math.sin(f), c = Math.cos(f), y = sea - 0.12 - down, k = Math.min(1, Math.abs(v)), pitch = 1.42 + clamp(api.sink * 0.35, -0.5, 0.5); root.rotation.set(pitch, f, 0.06 * Math.sin(t * 2), 'YXZ'); root.position.set(w.pos.x - s * 0.95, y - 0.02 + 0.03 * Math.sin(t * 1.4), w.pos.z - c * 0.95); root.updateWorldMatrix(true, true); const g = t * (1.4 + k * 2.2), cy = Math.sin(g); for (const [q, e] of [['L', 1], ['R', -1]]) { A.set(w.pos.x + s * (0.75 - 0.55 * Math.max(0, cy)) + c * e * (0.2 + 0.42 * Math.max(0, cy)), y - 0.06 - 0.12 * Math.max(0, cy), w.pos.z + c * (0.75 - 0.55 * Math.max(0, cy)) - s * e * (0.2 + 0.42 * Math.max(0, cy))); reach(b, q, A, f); } for (const [q, e] of [['L', 1], ['R', -1]]) { const th = b[q + 'Thigh']; if (th) { th.rotateZ(0.22 * (0.3 + k) * Math.sin(g * 2.4) * e); th.updateWorldMatrix(false, true); } } };
  w.pose.push(pose);
  const api = { lock: false, sink: 0, ride, input, stop, get on() { return on; }, get deep() { return down; }, get breath() { return breath; }, get speed() { return v; }, floor,
    update(x, z, dt) {
      t += dt; if (on && w.hold !== ride) { on = false; if (me) me.rotation.order = 'XYZ'; hud.bar('breath', null); } const d = sea - floor(x, z), walk = P.decks.some((f) => { const y = f(x, z); return y !== null && y > sea - 1; });
      if (!on && d > 1.1 && !walk && !w.hold && !w.ride && !w.flying && w.pos.y < sea - 0.7 && !document.body.classList.contains('away')) start();
      if (on) { if (d < 0.95 && !api.lock) stop(); else {
        const [f, r] = api.lock ? [0, 0] : input(), l = Math.min(1, Math.hypot(f, r)), want = l > 0.1 ? l * (w.key.ShiftLeft || w.key.ShiftRight ? 3 : 2.1) : 0; v += (want - v) * Math.min(1, dt * 2); if (l > 0.1) { const a = w.yaw + Math.atan2(-r, f), q = Math.atan2(Math.sin(a - ride.face), Math.cos(a - ride.face)); ride.face += clamp(q, -dt * 3, dt * 3); }
        let nx = ride.x + Math.sin(ride.face) * v * dt, nz = ride.z + Math.cos(ride.face) * v * dt; [nx, nz] = w.geo.push(nx, nz, 0.5); ride.x = nx; ride.z = nz; const max = Math.max(0, d - 0.55), to = dive ? Math.min(max, 7.5) : 0, was = down; down += clamp(to - down, -dt * 1.9, dt * 1.5); down = Math.min(down, max); api.sink = (down - was) / Math.max(dt, 0.001); ride.y = sea - 1.2 - down;
        if (down > 0.35) { breath -= dt / 26; if (breath < 0.02) { dive = false; hud.toast(t_('Out of breath! Up you go', 'خلص النفس! اطلع{|ي}'), 'bad'); } hud.bar('breath', t_('Breath', 'النفَس'), breath * 100, breath < 0.3 ? '#ff4b3e' : '#4ab7d8'); } else { breath = Math.min(1, breath + dt * 0.3); if (breath < 0.99) hud.bar('breath', t_('Breath', 'النفَس'), breath * 100, '#4ab7d8'); else hud.bar('breath', null); } } }
      const under = w.cam.position.y < sea - 0.05 ? 1 : 0; if (under !== blue) { blue = under; veil.style.opacity = under; if (w.far) { if (under) { near0 = w.far.near; far0 = w.far.far; } w.far.near = under ? 4 : near0; w.far.far = under ? 62 : far0; } }
      const key = on && !api.lock ? (dive ? 'up' : 'down') : ''; if (key !== shown) { shown = key; hud.action('swim', key ? { label: dive ? t_('Come up', 'اطلع{|ي} لفوق') : t_('Dive', 'اغطس{|ي}'), key: 'Space', press: () => { if (!dive && breath < 0.25) return; dive = !dive; } } : null); }
    },
    free() { gone = true; stop(); if (blue && w.far) { w.far.near = near0; w.far.far = far0; } hud.action('swim', null); veil.remove(); const i = w.pose.indexOf(pose); if (i >= 0) w.pose.splice(i, 1); if (me) me.rotation.order = 'XYZ'; } };
  return api;
}
