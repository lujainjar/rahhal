// The missions of Aqaba that you play: you steer the glass boat, take pictures of the fish under water, pull a big fish out of the sea, bring spices before the rice burns, and find the tank. play.js runs them.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { sit, reach, hipOf, bones } from '../shops/body.js';
const clamp = T.MathUtils.clamp;
export function aqabaPlays({ w, S, P, folk, g, t, mat, mesh, foot }) {
  const st = P.sites, sea = st.sea, at = () => S.local(w.pos.x, w.pos.z), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), flash = () => { const f = document.body.appendChild(document.createElement('div')); f.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;z-index:40;opacity:.85;transition:opacity .5s'; setTimeout(() => (f.style.opacity = 0), 60); setTimeout(() => f.remove(), 800); };
  const input = () => { const q = w.stick ?? { x: 0, y: 0 }, K = w.key, o = (...c) => (c.some((e) => K[e]) ? 1 : 0); return [clamp(o('KeyW', 'ArrowUp') - o('KeyS', 'ArrowDown') - q.y, -1, 1), clamp(o('KeyD', 'ArrowRight') - o('KeyA', 'ArrowLeft') + q.x, -1, 1)]; };

  /* ---------- the glass boat: out of the harbour, past the buoys, over the reef, back to the pier ---------- */
  async function boat(end) {
    const root = new T.Group(); g.add(root); const body = new T.Mesh(st.boats.glass, mat('#ffffff', { vertexColors: true, roughness: 0.5 })); body.castShadow = true; root.add(body); const B = { x: -78, z: 196, yaw: Math.PI * 0.94, v: 0, roll: 0, hit: 0 }, way = st.lane, red = mat('#e8502c', { roughness: 0.5 }), white = mat('#f4f1e8'), buoys = way.map(([x, z], i) => { const o = new T.Group(); for (const s of [-1, 1]) { const q = new T.Group(); q.add(mesh(new T.CylinderGeometry(0.5, 0.7, 1.1, 12), s < 0 ? red : white), mesh(new T.ConeGeometry(0.32, 1.1, 10).translate(0, 1.1, 0), s < 0 ? red : white)); const n = way[i + 1] ?? [x * 2 - way[i - 1][0], z * 2 - way[i - 1][1]], a = Math.atan2(n[0] - x, n[1] - z); q.position.set(x + Math.cos(a) * 9 * s, sea + 0.25, z - Math.sin(a) * 9 * s); o.add(q); } g.add(o); return o; }); let i = 0, t_ = 0, joy = 100, seat = null, over = false;
    const guests = []; for (const [k, l, s, z] of [['dana', { robe: '#d9765a' }, 1, -0.6], ['omar-student', { robe: '#3b5a7a' }, -1, 0.4]]) { const o = {}; folk.body(o, k, l, { hat: '#e6d39a' }).then((r) => { if (!r) return; if (over) return r.removeFromParent(); o.b = bones(r); o.seat = o.b && hipOf(o.b, r); o.s = s; o.z = z; guests.push(o); }).catch(() => {}); }
    const hold = { x: 0, y: 0, z: 0, face: 0 }; w.look(B.yaw, 0.24, 11);
    return {
      text: () => (i < way.length ? t(`Steer between the buoys: ${i} / ${way.length}`, `سوق{|ي} بين العوّامات: ${i} / ${way.length}`) : t('Now to the fishing pier. Gently!', 'هلأ عرصيف الصيادين. بهدوء!')), at: () => (i < way.length ? way[i] : [-114, -248]), goal: 3,
      update(dt) {
        t_ += dt; const [f, r] = input(); B.v += (f * (f > 0 ? 9 : 3.5) - B.v) * Math.min(1, dt * 0.55); B.yaw -= r * dt * (0.25 + 0.55 * Math.min(1, Math.abs(B.v) / 5)); B.roll += (r * Math.min(1, B.v / 8) * 0.12 - B.roll) * Math.min(1, dt * 2); let nx = B.x + Math.sin(B.yaw) * B.v * dt, nz = B.z + Math.cos(B.yaw) * B.v * dt; const dp = sea - foot(nx, nz); B.hit -= dt; const [u, v] = (() => { const y0 = w.pos.y; const [a, b] = w.geo.push(nx + P.at.x, nz + P.at.z, 2.2); void y0; return [a - P.at.x, b - P.at.z]; })(); if (dp < 1.1 || Math.hypot(u - nx, v - nz) > 0.05) { if (B.hit < 0 && Math.abs(B.v) > 1.5) { B.hit = 1.5; joy -= 18; hud.toast(t('Bump! The guests are not happy', 'خبطة! الضيوف زعلوا'), 'bad'); } B.v *= -0.3; nx = B.x - Math.sin(B.yaw) * 0.25 * Math.sign(B.v || 1); nz = B.z - Math.cos(B.yaw) * 0.25; } B.x = nx; B.z = nz;
        if (Math.abs(r) > 0.6 && B.v > 7.5) joy -= dt * 9; joy = Math.min(100, joy + dt * 0.6); hud.bar('joy', t('The guests are happy', 'الضيوف مبسوطين'), joy, joy < 40 ? '#ff4b3e' : '#57d08b'); if (joy <= 0) return end(false);
        const bob = 0.08 * Math.sin(t_ * 1.3); root.position.set(B.x, sea + bob, B.z); root.rotation.set(-0.02 * B.v / 9 + 0.015 * Math.sin(t_ * 1.1), B.yaw, -B.roll, 'YXZ'); const s = Math.sin(B.yaw), c = Math.cos(B.yaw), [px, pz] = S.world(B.x + s * 1.75, B.z + c * 1.75); Object.assign(hold, { x: px, y: sea + bob + 0.78, z: pz, face: B.yaw }); w.hold = hold; w.look(w.yaw + Math.atan2(Math.sin(B.yaw - w.yaw), Math.cos(B.yaw - w.yaw)) * Math.min(1, dt * 1.5), 0.24, w.cam.aspect < 1 ? 13 : 11);
        for (const o of guests) { const x = B.x + c * 1.35 * o.s + s * (o.z - 1.3), z = B.z - s * 1.35 * o.s + c * (o.z - 1.3); o.root.visible = true; o.root.position.set(x, sea + bob + 1.25 - o.seat, z); o.root.rotation.y = B.yaw - (o.s * Math.PI) / 2; o.mix.update(dt); sit(o.b, o.root, B.yaw - (o.s * Math.PI) / 2, { drop: 0 }); }
        if (i < way.length && near([B.x, B.z], way[i]) < 9.5) { buoys[i].visible = false; i++; if (i === 4) hud.toast(t('Look down! The reef is under the glass', 'اتطلّع{|ي} لتحت! المرجان تحت القزاز'), 'good'); } if (i >= way.length && near([B.x, B.z], [-114, -248]) < 11) end(true);
      },
      pose(_, B_) { const f = hold.face, s = Math.sin(f), c = Math.cos(f); for (const [q, k] of [['L', 1], ['R', -1]]) reach(B_, q, new T.Vector3(hold.x + s * 0.42 + c * 0.17 * k, hold.y + 1.06, hold.z + c * 0.42 - s * 0.17 * k), f); },
      stop() { over = true; hud.bar('joy', null); for (const b of buoys) b.removeFromParent(); for (const o of guests) { o.mix.stopAllAction(); o.root.removeFromParent(); for (const m of o.mats ?? []) m.dispose(); } body.material.dispose(); root.removeFromParent(); if (w.hold === hold) { w.hold = null; const [x, z] = S.world(st.pier.x0 - 3, st.pier.z); w.pos.y = sea + 1; w.place(x, z, 1.57); w.look(1.57, 0.15, 4); } },
    };
  }

  /* ---------- four pictures under water ---------- */
  async function snap(end) {
    const H = st.home, L = [['clown', ['clownfish', 'سمكة المهرّج']], ['lion', ['lionfish', 'سمكة الأسد']], ['parrot', ['parrotfish', 'سمكة الببغاء']], ['turtle', ['turtle', 'السلحفاة']]].map(([k, n]) => ({ k, n, got: false })), pos = (q) => (q.k === 'turtle' ? st.turtle.position.toArray() : H[q.k]), left = () => L.filter((q) => !q.got), best = () => { const p = at(); return left().sort((a, b) => near(p, [pos(a)[0], pos(a)[2]]) - near(p, [pos(b)[0], pos(b)[2]]))[0]; }; let sting = 0;
    return {
      text: () => { const q = best(); return q ? t(`Dive and photograph the ${q.n[0]}: ${4 - left().length} / 4`, `اغطس{|ي} وصوّر{|ي} ${q.n[1]}: ${4 - left().length} / 4`) : ''; }, at: () => { const q = best(), p = q ? pos(q) : [0, 0, 0]; return [p[0], p[2]]; }, goal: 3,
      key: () => { const q = best(); if (!q || !P.swim.on || P.swim.deep < 0.5) return null; const p = pos(q); return near(at(), [p[0], p[2]]) < 5.2 ? { label: t('Take the picture', 'خذ الصورة'), press() { const s = Math.atan2(p[0] - at()[0], p[2] - at()[1]); w.look(s, 0.1, 3); q.got = true; flash(); hud.toast(t(`Got the ${q.n[0]}!`, `صوّرت{|ِ} ${q.n[1]}!`), 'good'); if (!left().length) end(true); } } : null; },
      update(dt) { const l = H.lion, p = at(); sting -= dt; if (P.swim.on && P.swim.deep > 0.5 && near(p, [l[0], l[2]]) < 1.2 && sting < 0) { sting = 4; hud.toast(t('Ouch! Never touch a lionfish', 'آخ! لا تلمس{|ي} سمكة الأسد أبداً'), 'bad'); P.swim.ride.x += 2.5; } },
      stop() {},
    };
  }

  /* ---------- a big fish on the line ---------- */
  async function fish(end) {
    const p = st.pier, x0 = p.x0 - 3.5, z0 = p.z, [u, v] = S.world(x0 - 3, z0), face = -Math.PI / 2, hold = { x: u, y: p.y, z: v, face, off() {} }; w.hold = hold; w.look(face + (w.cam.aspect < 1 ? 0.35 : 0.6), 0.2, 4.6); const rod = mesh(new T.CylinderGeometry(0.008, 0.022, 3.6, 7).translate(0, 1.8, 0), mat('#3a2a1c')), line = mesh(new T.CylinderGeometry(0.006, 0.006, 1, 4).translate(0, 0.5, 0), mat('#eeeeee')), bob = mesh(new T.SphereGeometry(0.14, 10, 8), mat('#e8402c')); g.add(rod, line, bob); let part = 0, wait = 2.5 + Math.random() * 3, t_ = 0, far = 24, pull = 30, strong = 0, n = 0, reel = 0, miss = 0; const tip = new T.Vector3(), q = new T.Vector3();
    return {
      text: () => (part === 0 ? t('Wait for the bite...', 'استنّى{|ي} السمكة...') : part === 1 ? t('Now! Pull!', 'هلأ! اسحب{|ي}!') : t('Reel it in. Stop when the line is red', 'لفّ{|ي} الخيط. وقّف{|ي} لما يحمرّ')), at: () => [x0 - 3, z0],
      key: () => (part === 1 ? { label: t('Pull!', 'اسحب{|ي}!'), press() { part = 2; hud.toast(t('It is a big one!', 'كبيرة!'), 'good'); } } : part === 2 ? { label: t('Reel', 'لفّ{|ي}'), press() { reel = 0.42; } } : { label: t('Pull', 'اسحب{|ي}'), press() { miss++; wait = 2 + Math.random() * 3; hud.toast(t('Too early. Patience!', 'بكّير. صبر!'), 'bad'); } }),
      update(dt) {
        t_ += dt; if (part === 0 && (wait -= dt) < 0) { part = 1; wait = 1.5; } else if (part === 1 && (wait -= dt) < 0) { part = 0; wait = 2 + Math.random() * 3; if (++n >= 3) return end(false); hud.toast(t('It took the bait and left', 'أكلت الطعم وراحت'), 'bad'); }
        if (part === 2) { strong = Math.max(0, Math.sin(t_ * 0.9) + 0.5 * Math.sin(t_ * 2.3)); reel -= dt; const r = reel > 0; pull = clamp(pull + (r ? 34 + 46 * strong : -32) * dt + strong * 9 * dt, 0, 100); far += r ? -2.9 * dt : (0.25 + strong * 0.9) * dt; hud.bar('pull', t('The line', 'الخيط'), pull, pull > 78 ? '#ff4b3e' : pull > 55 ? '#ffb13c' : '#57d08b'); hud.bar('far', t('Nearly here', 'قرّبت'), (1 - far / 26) * 100, '#4ab7d8'); if (pull >= 100) return end(false); if (far < 3) { hud.toast(t('A tuna! Abu Rashed will not believe it', 'تونا! أبو راشد ما رح يصدّق'), 'good'); return end(true); } if (far > 34) return end(false); }
        const d = part === 2 ? far : 20, sway = part === 2 ? Math.sin(t_ * 1.1) * 4 : 0; bob.position.set(x0 - 4 - d, sea + (part === 1 ? -0.3 + 0.2 * Math.sin(t_ * 20) : 0.05 * Math.sin(t_ * 2)), z0 + sway); rod.position.set(x0 - 3.45, p.y + 1.05, z0); const bend = part === 2 ? 0.5 + pull * 0.004 : 0.85; rod.rotation.set(0, 0, bend); tip.set(x0 - 3.45 - Math.sin(bend) * 3.6, p.y + 1.05 + Math.cos(bend) * 3.6, z0); q.copy(bob.position).sub(tip); line.position.copy(tip); line.scale.set(1, q.length(), 1); line.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.normalize());
      },
      pose(_, B_) { for (const [s, k, h] of [['R', -0.05, 1.05], ['L', 0.05, 1.32]]) reach(B_, s, new T.Vector3(u - 0.42 - (h > 1.2 ? 0.14 : 0), p.y + h, v + k + (s === 'R' ? 0.02 : 0)), face); },
      stop() { hud.bar('pull', null); hud.bar('far', null); for (const o of [rod, line, bob]) o.removeFromParent(); if (w.hold === hold) { w.hold = null; w.place(u + 1.5, v, face); } },
    };
  }

  /* ---------- three spices before the rice is done: the right ones, by smell ---------- */
  async function spice(end) {
    const list = [['Cumin', 'كمّون', 0.16, '#a8783a'], ['Turmeric', 'كركم', 0.4, '#e0a21c'], ['Dried lemon', 'لومي', 0.62, '#4a3620']].map(([en, ar, k, c], i) => { const s = st.souq(k), [x, z] = s.at(0, i % 2 ? 5.4 : -5.4), o = mesh(new T.LatheGeometry([[0, 0], [0.26, 0], [0.3, 0.3], [0.33, 0.36], [0.26, 0.36], [0, 0.56]].map(([a, b]) => new T.Vector2(a, b)), 18), mat(c)); o.position.set(x, foot(x, z) + 0.75, z); const box = mesh(new T.BoxGeometry(0.8, 0.75, 0.8).translate(0, 0.37, 0), mat('#7a5a3a')); box.position.set(x, foot(x, z), z); g.add(o, box); return { en, ar, x, z, o, box, got: false }; }), T_ = [st.table.x + 4, st.table.z - 2]; let rice = 0; const next = () => list.find((q) => !q.got);
    return {
      far: 700, text: () => { const q = next(); return q ? t(`Market street: get ${q.en}`, `شارع السوق: هات{|ي} ${q.ar}`) : t('Run back to the restaurant!', 'ارجع{|ي} بسرعة عالمطعم!'); }, at: () => { const q = next(); return q ? [q.x, q.z] : T_; },
      key: () => { const q = next(); return q && near(at(), [q.x, q.z]) < 2.4 ? { label: t(`Take the ${q.en}`, `خذ ${q.ar}`), press() { q.got = true; q.o.visible = false; } } : null; },
      update(dt) { rice += dt * (100 / 220); hud.bar('rice', t('The rice', 'الرز'), rice, rice > 75 ? '#ff4b3e' : '#ffb13c'); if (rice >= 100) return end(false); for (const q of list) if (!q.got) q.o.rotation.y += dt; if (!next() && near(at(), T_) < 4) end(true); },
      stop() { hud.bar('rice', null); for (const q of list) { q.o.removeFromParent(); q.box.removeFromParent(); } },
    };
  }

  /* ---------- the tank on the bottom of the sea ---------- */
  async function tank(end) {
    const W = st.wreck; let air = 0; return { text: () => t('Find the tank. It sleeps 6 metres deep, off the beach', 'لاقِ{|ي} الدبابة. نايمة على عمق 6 متر، قدام الشاطئ'), at: () => (near(at(), [W.x, W.z]) < 60 ? [W.x, W.z] : [W.x + 30, W.z + 26]), goal: 4,
      key: () => (P.swim.on && P.swim.deep > 2.2 && near(at(), [W.x, W.z]) < 6.5 ? { label: t('Touch the tank', 'المس{|ي} الدبابة'), press() { flash(); end(true); } } : null), update(dt) { air += dt; }, stop() {} };
  }
  return { boat, snap, fish, spice, tank };
}
