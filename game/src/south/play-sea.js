// The missions of the Dead Sea that you play: bring back the man who sleeps on the water, mud from head to toe, salt crystals, the newspaper picture. play.js runs them, float.js carries you.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { reach } from '../shops/body.js';
import { lie } from './float.js';
import { bones } from '../shops/body.js';

const clamp = T.MathUtils.clamp;
export function seaPlays({ w, S, P, folk, g, t, mat, mesh, foot }) {
  const sea = P.sites.sea, at = () => S.local(w.pos.x, w.pos.z), F = () => P.swim, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* ---------- the man who sleeps: swim out, hold him, bring him back. Be still when a wave comes ---------- */
  async function sleep(end) {
    const m = { x: -33, z: 24, face: 2.2 }, o = {}; await folk.body(o, 'hamzeh', { robe: '#b7793f', pants: '#3b4a55' }); const b = o.root && bones(o.root); if (!b) return null; let tow = false, wake = 0, t_ = 0, wave = 9, on = 0; const z_ = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'); k.fillStyle = '#fff'; k.font = '800 56px Tajawal'; k.textAlign = 'center'; k.fillText('Z', 32, 52); const x = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: x, transparent: true, depthWrite: false })); g.add(s); return s; });
    return {
      text: () => (tow ? t('Bring him to the beach. Slowly, he is asleep!', 'رجّع{|ي}ه عالشط. شوي شوي، نايم!') : t('Swim to the man who fell asleep', 'اسبح{|ي} لعند الزلمة النايم')), at: () => (tow ? [-5, 14] : [m.x, m.z]), goal: 2,
      key: () => (tow || !F().on || near(at(), [m.x, m.z]) > 2.6 ? null : { label: t('Hold his hand', 'امسك{|ي} إيده'), press() { tow = true; hud.toast(t('He is still asleep. Good!', 'لسّا نايم. منيح!'), 'good'); } }),
      get wave() { return on > 0; },
      update(dt) {
        t_ += dt; const me = at(), d = near(me, [m.x, m.z]);
        if (tow) { const k = Math.max(0, d - 1.7), ux = (me[0] - m.x) / (d || 1), uz = (me[1] - m.z) / (d || 1); m.x += ux * k * Math.min(1, dt * 4); m.z += uz * k * Math.min(1, dt * 4); m.face = Math.atan2(-ux, -uz);
          if ((wave -= dt) < 0) { wave = 7 + Math.random() * 4; on = 3.4; hud.toast(t('A wave! Lie still', 'موجة! خليك{|ِ} ثابت{|ة}'), 'bad'); } on = Math.max(0, on - dt); const hot = on > 0 && on < 2.3; const v = Math.abs(F().speed); wake = clamp(wake + (hot && v > 0.3 ? 26 * dt : v > 1.35 ? 20 * dt : -4 * dt), 0, 100); hud.bar('wake', t('He is waking up', 'عم يصحى'), wake, wake > 55 ? '#ff4b3e' : on > 0 ? '#ffb13c' : '#57d08b'); if (wake >= 100) return end(false); if (F().deep(m.x, m.z) < 1.1 && me[0] > -24) return end(true); }
        else { m.x -= dt * 0.42; m.z += dt * 0.12 * Math.sin(t_ * 0.2); hud.bar('far', t('He drifts away', 'عم يبعد'), (100 * (-m.x - 30)) / 78, m.x < -80 ? '#ff4b3e' : '#ffb13c'); if (m.x < -108) return end(false); }
        if (tow) hud.bar('far', null); o.mix?.update(dt); const lift = on > 0 ? 0.16 * Math.sin((3.4 - on) * 2.6) : 0; lie(o.root, b, m.x, sea + lift, m.z, m.face, { t: t_, roll: 0.05 * Math.sin(t_), off: [P.at.x, P.at.z] }); F().ride.y = sea - 0.3 + lift;
        z_.forEach((s, i) => { const k = (t_ * 0.35 + i / 3) % 1; s.position.set(m.x - Math.sin(m.face) * 0.9 + 0.2 * Math.sin(k * 6), sea + 0.4 + k * 1.3, m.z - Math.cos(m.face) * 0.9); s.scale.setScalar(0.14 + k * 0.24); s.material.opacity = 0.9 * (1 - k); });
      },
      stop() { hud.bar('wake', null); hud.bar('far', null); for (const s of z_) { s.material.map.dispose(); s.material.dispose(); s.removeFromParent(); } setTimeout(() => { o.mix?.stopAllAction(); for (const q of o.mats ?? []) q.dispose(); o.root.removeFromParent(); }, 2500); },
    };
  }

  /* ---------- mud: rub it on at the right moment, let it dry in the sun, wash it off in the sea ---------- */
  async function mud(end) {
    const c = P.sites.mud, PART = [['your arms', 'إيديك'], ['your legs', 'رجليك'], ['your belly', 'بطنك'], ['your back', 'ظهرك'], ['your neck', 'رقبتك'], ['your face', 'وجهك']]; let part = 0, n = 0, x = 0, dir = 1, dry = 0, rub = 0, t_ = 0, note = ''; const a = 1.15, px = c.x + Math.sin(a) * 2.05, pz = c.z + Math.cos(a) * 2.05, [u, v] = S.world(px, pz), hold = { x: u, y: S.foot(u, v), z: v, face: a + Math.PI, off() {} }; w.hold = hold; w.look(hold.face + Math.PI * 0.82, 0.16, 2.9); F().keep = true; F().mud(0, 0);
    const say = (s) => { if (s !== note) { note = s; hud.toast(s, 'good'); } };
    return {
      text: () => (part === 0 ? t(`Mud on ${PART[Math.min(n, 5)][0]}. Press in the green`, `طين على ${PART[Math.min(n, 5)][1]}. اضغط{|ي} عالأخضر`) : part === 1 ? t('Let it dry in the sun. Stay out of the water!', 'خلّيه ينشف بالشمس. لا تنزل{|ي} عالمي!') : t('Dry! Now wash it off in the sea', 'نشف! هلأ اغسل{|ي}ه بالبحر')), at: () => (part === 2 ? [-25, 46] : part === 1 ? [P.sites.sign.x + 6, 24] : [px, pz]), goal: 2,
      key: () => (part ? null : { label: t('Rub the mud', 'ادهن{|ي} الطين'), press() { if (rub > 0) return; rub = 0.9; if (x > 62 && x < 88) { n++; F().mud(n / 6, 0); hud.toast(t(['Nice!', 'Smooth!', 'Like a statue!'][n % 3], ['حلو!', 'ناعم!', 'زي التمثال!'][n % 3]), 'good'); if (n >= 6) { part = 1; w.hold = null; w.place(u, v, a); hud.bar('rub', null); w.look(a, 0.12, 3.6); } } else hud.toast(t('Splat! On the floor', 'طش! عالأرض'), 'bad'); } }),
      update(dt) {
        t_ += dt; rub = Math.max(0, rub - dt); const q = at();
        if (part === 0) { x += dir * dt * (62 + n * 13); if (x > 100) { x = 100; dir = -1; } if (x < 0) { x = 0; dir = 1; } const ok = x > 62 && x < 88; hud.bar('rub', t('Green: now!', 'أخضر: هلأ!'), x, ok ? '#57d08b' : '#8d9499'); return; }
        if (part === 1) { const s = w.speedOf?.() ?? 0; dry = Math.min(100, dry + dt * (s > 3 ? 7.5 : s > 0.4 ? 5.5 : 3.6)); F().mud(1, dry / 100); hud.bar('dry', t('Dry. Running helps', 'نشف. الركض بساعد'), dry, '#ffb13c'); if (F().deep(...q) > 0.12) return end(false); if (dry >= 100) { part = 2; hud.bar('dry', null); say(t('It cracks when you smile!', 'بطقطق لما تضحك{|ي}!')); } return; }
        if (F().on) { const k = Math.max(0, F().muddy - dt * 0.11); F().mud(k, Math.max(0, F().dry - dt * 0.3)); hud.bar('dry', t('Mud that is left', 'الطين الباقي'), k * 100, '#8d9499'); if (k <= 0) return end(true); }
      },
      pose(root, B) { if (part) return; const f = hold.face, k = rub > 0 ? Math.sin(rub * 22) : 0, h = [1.05, 0.62, 1.08, 1.0, 1.4, 1.5][Math.min(5, n)], s = Math.sin(f), e = Math.cos(f); for (const [q, j] of [['L', 1], ['R', -1]]) reach(B, q, new T.Vector3(hold.x + s * 0.3 + e * (0.13 * j + 0.06 * k), hold.y + (rub > 0 ? h : 0.95) + 0.07 * k * j, hold.z + e * 0.3 - s * (0.13 * j + 0.06 * k)), f); },
      stop(won) { F().keep = false; hud.bar('rub', null); hud.bar('dry', null); if (w.hold === hold) { w.hold = null; w.place(u, v, a); } if (!won) F().mud(0, 0); },
    };
  }

  /* ---------- six crystals on slippery salt ---------- */
  async function salt(end) {
    const Z = [-96, -116, -139, -158, -181, -203], ice = mat('#f2fbff', { roughness: 0.08, emissive: '#bfe9ff', emissiveIntensity: 0.35, flatShading: true }), root = new T.Group(); g.add(root); const L = Z.map((z, i) => { const x = P.sites.shore(z) + [1.2, -2.2, 2.4, -1.4, 1.6, -2.6][i], o = new T.Group(); for (let k = 0; k < 7; k++) { const a = k * 2.4, s = 0.08 + (k % 3) * 0.035, q = mesh(new T.BoxGeometry(s, s * 1.7, s).rotateZ(Math.sin(a) * 0.7).rotateX(Math.cos(a) * 0.7).rotateY(a).translate(Math.cos(a) * 0.1 * (k ? 1 : 0), 0.1 + s * 0.5, Math.sin(a) * 0.1 * (k ? 1 : 0)), ice); o.add(q); } o.position.set(x, foot(x, z) + 0.34, z); root.add(o); return { x, z, o, got: false }; }), star = new T.PointLight('#dff6ff', 0, 6); root.add(star);
    let run = 0, fall = 0, t_ = 0, sun = 100, slid = null; const left = () => L.filter((q) => !q.got), best = () => { const p = at(); return left().sort((a, b) => near(p, [a.x, a.z]) - near(p, [b.x, b.z]))[0]; };
    return {
      text: () => t(`Pick the shining crystals: ${6 - left().length} / 6`, `اجمع{|ي} الكريستالات اللي بتلمع: ${6 - left().length} / 6`), at: () => { const q = best(); return q ? [q.x, q.z] : [22, -84]; },
      key: () => { const q = best(); return fall > 0 || !q || near(at(), [q.x, q.z]) > 1.9 ? null : { label: t('Take the crystal', 'خذ الكريستالة'), press() { q.got = true; q.o.visible = false; hud.toast(t('Careful, it is sharp!', 'دير{|ي} بالك، حادّة!'), 'good'); if (!left().length) end(true); } }; },
      update(dt) {
        t_ += dt; ice.emissiveIntensity = 0.45 + 0.35 * Math.sin(t_ * 3.2); for (const q of L) q.o.rotation.y = t_ * 0.3; const p = at(), on = p[1] < -80 && Math.abs(p[0] - P.sites.shore(p[1])) < 7, v = w.speedOf?.() ?? 0; run = on && v > 2.3 ? run + dt : Math.max(0, run - dt * 2); hud.bar('slip', t('Slippery! Walk', 'بزحلق! امش{|ي}'), Math.min(100, run * 90), run > 0.6 ? '#ff4b3e' : '#57d08b');
        if (run > 1.1 && !(fall > 0)) { run = 0; fall = 1.6; slid = { x: w.pos.x, y: w.pos.y, z: w.pos.z, face: w.face, off() {} }; w.hold = slid; const back = L.filter((q) => q.got).pop(); if (back) { back.got = false; back.o.visible = true; } hud.toast(back ? t('You slipped! One crystal fell down', 'زحلقت{|ي}! وقعت كريستالة') : t('You slipped! Ouch', 'زحلقت{|ي}! آخ'), 'bad'); }
        if (fall > 0 && (fall -= dt) <= 0 && w.hold === slid) { w.hold = null; w.place(slid.x, slid.z, slid.face); } void sun;
      },
      pose(root_) { if (!(fall > 0)) return; const k = Math.min(1, (1.6 - fall) * 5) * Math.min(1, fall * 4); root_.rotation.order = 'YXZ'; root_.rotation.x = -1.35 * k; root_.position.y += 0.16 * k; root_.updateWorldMatrix(true, true); },
      stop() { hud.bar('slip', null); if (w.hold === slid && slid) { w.hold = null; w.place(slid.x, slid.z, slid.face); } if (w.me) w.me.rotation.order = 'XYZ'; root.removeFromParent(); },
    };
  }

  /* ---------- the picture everybody wants: read the newspaper on the water, and keep it dry ---------- */
  async function read(end) {
    const q = F(); let tilt = 0.05, wet = 0, news = 0, t_ = 0, gust = 0, next = 3, ready = false, flash = null;
    return {
      text: () => (ready ? t('Keep the paper level: left and right', 'خلّي الجريدة مستوية: يمين وشمال') : t('Get in the water, until it carries you', 'انزل{|ي} عالمي لحد ما تحملك')), at: () => (ready ? at() : [-25, -13]), goal: 3,
      update(dt) {
        t_ += dt; if (!ready) { if (!q.on) return; ready = true; q.paper = true; q.lock = true; w.look(q.ride.face + (w.cam.aspect < 1 ? 3.0 : 2.5), 0.34, 3.4); hud.toast(t('The whole sea is your chair', 'البحر كله كرسيك'), 'good'); }
        if (!q.on) return end(false, t('You stood up', 'وقفت{|ي}')); const r = q.input()[1]; if ((next -= dt) < 0) { next = 2.2 + Math.random() * 2; gust = (Math.random() < 0.5 ? -1 : 1) * (0.34 + Math.min(0.3, news / 260)); }
        gust *= 1 - Math.min(1, dt * 0.7); tilt += (tilt * 0.75 + gust + 0.12 * Math.sin(t_ * 1.7) + r * 1.15) * dt; tilt = clamp(tilt, -0.75, 0.75); q.roll = tilt; const e = Math.abs(tilt), ok = e < 0.3; if (ok) news += dt * 4; if (e > 0.42) wet += dt * 34 * (e - 0.1); hud.bar('news', t('You read', 'قريت{|ي}'), news, ok ? '#57d08b' : '#8d9499'); hud.bar('wet', t('The paper is wet', 'الجريدة مبلولة'), wet, wet > 55 ? '#ff4b3e' : '#4aa3c9');
        if (wet >= 100) return end(false); if (news >= 100) { flash = document.body.appendChild(document.createElement('div')); flash.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;z-index:40;opacity:.9;transition:opacity .6s'; setTimeout(() => (flash.style.opacity = 0), 60); setTimeout(() => flash.remove(), 900); hud.toast(t('Picture taken', 'انصوّرت'), 'good'); end(true); }
      },
      stop() { q.lock = false; q.paper = false; hud.bar('news', null); hud.bar('wet', null); },
    };
  }
  return { sleep, mud, salt, read };
}
