// The missions of Petra and Wadi Rum that you play with your hands: a camel race, a jeep race, cooking zarb, a runaway donkey, a tray of tea. src/south/quests.js starts them.
//   const G = makePlays(w, S, P, { folk, low, get });  G.start('camel', { done, lost });  G.update(x, z, dt);  G.stop()
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { bones, sit, reach, hipOf } from '../shops/body.js';
import { makeWalker } from './animals.js';
import { seaPlays } from './play-sea.js';
import { aqabaPlays } from './play-aqaba.js';
import { jerashPlays } from './play-jerash.js';

const clamp = T.MathUtils.clamp, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), t = (en, ar) => { lang.learn(en, ar); return lang.ar ? lang.tr(en) : en; };

export function makePlays(w, S, P, { folk, low, get }) {
  const g = new T.Group(); P.group.add(g); let now = null, me = null, b = null; const free = [], K = () => w.key, on = (...c) => c.some((q) => K()[q]), W = ([x, z]) => S.world(x, z), foot = (x, z) => S.foot(x + P.at.x, z + P.at.z) ?? P.land.foot(x, z), push = (x, z, r) => { const [a, c] = w.geo.push(x + P.at.x, z + P.at.z, r); return [a - P.at.x, c - P.at.z]; };
  const input = () => { const s = w.stick ?? { x: 0, y: 0 }; return [clamp((on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - s.y, -1, 1), clamp((on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0) + s.x, -1, 1)]; };
  const mat = (c, o = {}) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o }); free.push(m); return m; }, mesh = (geo, m) => { const o = new T.Mesh(geo, m); o.castShadow = true; free.push(geo); return o; };
  // flags on both sides of the way: two for each gate
  const pole = new T.CylinderGeometry(0.03, 0.035, 3, 6).translate(0, 1.5, 0), cloth = new T.PlaneGeometry(1.1, 0.6, 6, 1).translate(0.55, 2.6, 0), wood = mat('#e9dcc0'), red = mat('#b3202a', { side: T.DoubleSide }), white = mat('#f0eadb', { side: T.DoubleSide }); free.push(pole, cloth);
  const gates = (list, wide, root) => list.map(([x, z, yaw], i) => { const o = new T.Group(); for (const s of [-1, 1]) { const a = x + Math.cos(yaw) * wide * s, c = z - Math.sin(yaw) * wide * s, q = new T.Group(); q.add(new T.Mesh(pole, wood), new T.Mesh(cloth, i === list.length - 1 ? white : red)); q.position.set(a, foot(a, c) - 0.2, c); q.rotation.y = yaw; o.add(q); } root.add(o); return o; });
  // points every few metres along a track, from metre a to metre e of it
  const along = (T_, a, e, step, back) => { const q = back ? T_.slice().reverse() : T_, out = []; let s = 0, next = a; for (let i = 1; i < q.length && s < e; i++) { const [x, z] = q[i - 1], [u, v] = q[i], l = Math.hypot(u - x, v - z); while (next <= s + l && next <= e) { const k = (next - s) / l; out.push([x + (u - x) * k, z + (v - z) * k, Math.atan2(u - x, v - z)]); next += step; } s += l; } return out; };
  const track = (n) => P.sites.tracks.find((q) => q.name === n).P, count = (n) => hud.toast(n ? String(n) : t('Go!', 'يلا!'), n ? '' : 'good');
  w.pose.push((root, dt) => { if (!now?.pose) return; if (me !== root) { me = root; b = bones(root); } if (b) now.pose(root, b, dt); });

  /* ---------- the camel race ---------- */
  const RIDERS = [['hamzeh', { robe: '#c9b48a', pants: '#4a4036' }, {}], ['omar-student', { robe: '#3b5a7a', pants: '#3a3530' }, {}]];
  function astride(r, B, f) { sit(B, r, f, { drop: 0.3, feet: 0.3 }); const h = B.LThigh.getWorldPosition(new T.Vector3()).lerp(B.RThigh.getWorldPosition(new T.Vector3()), 0.5); for (const [s, k] of [['L', 1], ['R', -1]]) reach(B, s, new T.Vector3(h.x + Math.sin(f) * 0.4 + Math.cos(f) * 0.09 * k, h.y + 0.2, h.z + Math.cos(f) * 0.4 - Math.sin(f) * 0.09 * k), f); }
  async function camel(end) {
    const line = along(track('spring'), 40, 560, 4, true), root = new T.Group(), R = [], look = ['#8e1f24', '#2f5f78', '#3f6b46']; g.add(root); const marks = line.filter((_, i) => i % 16 === 15), last = line.at(-1); marks.push(last); const flags = gates(marks, 6, root); let clock = -3.6, told = 4, boost = 0, wind = 100, seat = null, i = 0, over = false;
    for (let k = 0; k < 3; k++) { const a = await makeWalker('camel', get, { shade: [1, 0.86, 1.1][k] }); if (over) return null; const [x, z, yaw] = line[0], side = (k - 1) * 3.4; root.add(a.mesh); R.push({ a, x: x + Math.cos(yaw) * side, z: z - Math.sin(yaw) * side, yaw, v: 0, side, at: 0, s: 0, want: 6.3 + k * 0.35, t: k * 2, color: look[k] }); }
    for (const q of R) if (q !== R[1]) { q.man = { x: q.x, z: q.z }; folk.body(q.man, ...RIDERS[q === R[0] ? 0 : 1]).then((r) => { if (over) return r?.removeFromParent(); q.b = r && bones(r); if (q.b) q.seat = hipOf(q.b, r); }).catch(() => {}); }
    const mine = R[1]; w.look(mine.yaw, 0.2, 7);
    const progress = (q) => { while (q.at < line.length - 1 && Math.hypot(line[q.at + 1][0] - q.x, line[q.at + 1][1] - q.z) < Math.hypot(line[q.at][0] - q.x, line[q.at][1] - q.z) + 0.5) q.at++; return q.at; }, place = () => 1 + R.filter((q) => q !== mine && q.at * 4 > mine.at * 4 + 0.1).length;
    const ride = { x: 0, y: 0, z: 0, face: 0 };
    return {
      text: () => t(`Ride to the white flags. Place ${place()} of 3`, `اركب{|ي} لعند الأعلام البيضا. ترتيبك ${place()} من 3`), at: () => marks[Math.min(i, marks.length - 1)], key: () => (clock < 0 ? null : { label: t('Hut hut! Faster', 'هَت هَت! أسرع'), press() { if (wind > 24 && boost <= 0) { boost = 2.2; wind -= 26; } } }),
      update(dt) {
        clock += dt; const c = Math.ceil(-clock); if (c < told && c <= 3) { told = c; if (c >= 0) count(c); } const [f, r] = clock < 0 ? [0, 0] : input(); wind = Math.min(100, wind + dt * 7); boost -= dt;
        for (const q of R) {
          progress(q); let want = 0, turn = 0; const p = line[Math.min(line.length - 1, q.at + 3)];
          if (q === mine) { want = f > 0.15 ? 6.4 + (boost > 0 ? 4 : 0) : f < -0.3 ? -0.8 : 0; turn = -r * (0.55 + 0.5 * clamp(q.v / 4, 0, 1)) * (q.v > 0.3 ? 1 : 0.4); const off = Math.hypot(line[q.at][0] - q.x, line[q.at][1] - q.z); if (off > 15) want *= 0.55; }
          else if (clock > 0) { q.t += dt; const gap = (q.at - mine.at) * 4, tx = p[0] + Math.cos(p[2]) * q.side, tz = p[1] - Math.sin(p[2]) * q.side; want = q.want + 1.1 * Math.sin(q.t * 0.55) + clamp(-gap / 16, -1.3, 1.2); turn = clamp(wrap(Math.atan2(tx - q.x, tz - q.z) - q.yaw) * 2, -1, 1); if (q.at >= line.length - 1) want = 0; }
          q.v += clamp(want - q.v, -dt * 4, dt * 3.2); q.yaw += turn * dt; let x = q.x + Math.sin(q.yaw) * q.v * dt, z = q.z + Math.cos(q.yaw) * q.v * dt; for (const o of R) if (o !== q) { const u = x - o.x, v = z - o.z, d = Math.hypot(u, v) || 0.01; if (d < 1.7) { x += (u / d) * (1.7 - d) * 0.6; z += (v / d) * (1.7 - d) * 0.6; } } [x, z] = push(x, z, 0.8); q.x = x; q.z = z;
          const s = 0.75, h0 = foot(x + Math.sin(q.yaw) * s, z + Math.cos(q.yaw) * s), h1 = foot(x - Math.sin(q.yaw) * s, z - Math.cos(q.yaw) * s); q.y = (q.y ?? (h0 + h1) / 2) + ((h0 + h1) / 2 - (q.y ?? (h0 + h1) / 2)) * Math.min(1, dt * 10); q.tilt = (q.tilt ?? 0) + (Math.atan2(h1 - h0, 2 * s) - (q.tilt ?? 0)) * Math.min(1, dt * 6); q.bob = q.a.step(dt, q.v); q.a.mesh.position.set(x, q.y + q.bob, z); q.a.mesh.rotation.set(0, q.yaw - Math.PI / 2, -q.tilt, 'YXZ');
          if (q.b) { const r = q.man.root; r.visible = true; r.position.set(x - Math.sin(q.yaw) * 0.1, q.y + q.bob + 2.12 - q.seat, z - Math.cos(q.yaw) * 0.1); r.rotation.y = q.yaw; q.man.mix.update(dt); astride(r, q.b, q.yaw); }
        }
        const [u, v] = W([mine.x, mine.z]); ride.x = u - Math.sin(mine.yaw) * 0.1; ride.z = v - Math.cos(mine.yaw) * 0.1; ride.y = mine.y + mine.bob + 2.12 - (seat ??= b ? hipOf(b, me) : 0.9); ride.face = mine.yaw; w.hold = ride; w.look(w.yaw + wrap(mine.yaw - w.yaw) * Math.min(1, dt * 2.6), 0.2, 7);
        while (i < marks.length - 1 && Math.hypot(marks[i][0] - mine.x, marks[i][1] - mine.z) < 9) { flags[i].visible = false; i++; } hud.bar('wind', t("Your camel's breath", 'نفَس الجمل'), wind, '#ffb13c');
        for (const q of R) if (Math.hypot(last[0] - q.x, last[1] - q.z) < 6.5 || q.at >= line.length - 2) { if (q === mine) return end(true); q.home = (q.home ?? 0) + dt; } if (R.some((q) => q.home > 4)) end(false);
      },
      pose(root, B) { astride(root, B, mine.yaw); },
      stop() { over = true; hud.bar('wind', null); if (w.hold === ride) { w.hold = null; w.place(ride.x + Math.cos(mine.yaw) * 1.8, ride.z - Math.sin(mine.yaw) * 1.8, mine.yaw); } for (const q of R) { q.a.free(); q.man?.root?.removeFromParent(); q.man?.mix?.stopAllAction(); } root.removeFromParent(); },
    };
  }

  /* ---------- the jeep race ---------- */
  async function race(end) {
    const mine = P.parts.find((q) => q.cars)?.cars[0]; if (!mine) return null; const all = along(track('south'), 20, 1560, 10), marks = all.filter((_, i) => i % 14 === 13); marks.push(all.at(-1)); const root = new T.Group(); g.add(root); const flags = gates(marks, 9, root), [sx, sz, yaw] = all[0], side = (k) => [sx + Math.cos(yaw) * k, sz - Math.sin(yaw) * k]; let clock = -3.6, told = 4, i = 0, left = 0, over = false, late = 0;
    const [u, v] = W(side(-2.6)), rival = w.drive.spawn('offroad', { x: u, z: v, yaw, color: '#b3202a' }); rival.driver = true; const [a, c] = W(side(2.6)); Object.assign(mine, { x: a, z: c, yaw, vx: 0, vz: 0, hurt: 0 }); mine.y = S.foot(a, c); w.fuel?.set?.(mine, 999); if (w.drive.car !== mine) await w.drive.enter(mine); w.look(yaw, 0.14, 7);
    const metre = (q) => { const [x, z] = S.local(q.x, q.z); let m = 1e9, k = 0; all.forEach((p, n) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) { m = d; k = n; } }); return k * 10; }, first = () => metre(mine) >= metre(rival);
    return {
      text: () => (i >= marks.length ? '' : t(`Drive to the white flags. You are ${first() ? 'first' : 'second'}`, `سوق{|ي} لعند الأعلام البيضا. إنت{|ِ} ${first() ? 'الأول' : 'الثاني'}`)), at: () => marks[Math.min(i, marks.length - 1)], far: 16,
      update(dt) {
        if (over) return; clock += dt; const q = Math.ceil(-clock); if (q < told && q <= 3) { told = q; if (q >= 0) count(q); if (q === 0) w.drive.bot(rival, all.slice(1).map((p) => W(p)), 15); } if (clock < 0) { mine.vx = mine.vz = 0; mine.stopped = true; return; } mine.stopped = false;
        const gap = metre(rival) - metre(mine); w.drive.pace(rival, clamp(20 - gap / 18, 12, 27)); const [x, z] = S.local(mine.x, mine.z); while (i < marks.length && Math.hypot(marks[i][0] - x, marks[i][1] - z) < 15) { flags[i].visible = false; i++; } hud.bar('race', t('The way', 'الطريق'), (metre(mine) / (all.length * 10)) * 100, '#57d08b');
        if (i >= marks.length) return end(true); const [e, f] = S.local(rival.x, rival.z); if (Math.hypot(all.at(-1)[0] - e, all.at(-1)[1] - f) < 16) late += dt; if (late > 5) return end(false); left = w.ride ? 0 : left + dt; if (left > 12) end(false, t('You left the jeep', 'تركت{|ِ} الجيب')); if (mine.hurt >= 1) end(false, t('The jeep is broken', 'الجيب خربان'));
      },
      stop() { over = true; mine.stopped = false; hud.bar('race', null); w.drive.bot(rival, null); setTimeout(() => w.drive.remove(rival), 1500); root.removeFromParent(); },
    };
  }

  /* ---------- zarb: coals, sand, patience ---------- */
  async function zarb(end) {
    const c = P.sites.tents, n = [Math.sin(c.yaw), Math.cos(c.yaw)], at = [c.x + n[1] * 15 + n[0] * 8, c.z - n[0] * 15 + n[1] * 8], y = foot(...at), root = new T.Group(); root.position.set(at[0], y, at[1]); g.add(root);
    const rough = (geo, k, f = 9) => { const a = geo.attributes.position, v = new T.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const n = Math.sin(v.x * f + 1.3) * Math.cos(v.z * f * 1.3) + 0.5 * Math.sin((v.x - v.z) * f * 2.7 + v.y * 9); a.setXYZ(i, v.x * (1 + n * k), v.y * (1 + n * k * 1.6), v.z * (1 + n * k)); } geo.computeVertexNormals(); return geo; };
    const ring = mesh(rough(new T.TorusGeometry(0.66, 0.12, 9, 40).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.03, 0), 0.05), mat('#8a5836', { roughness: 1 })), pit = mesh(new T.CircleGeometry(0.62, 28).rotateX(-Math.PI / 2).translate(0, 0.025, 0), mat('#140d0a')), glow = mat('#2a0e06', { emissive: '#ff4a12', emissiveIntensity: 1 }), ash = mat('#2b2523', { roughness: 1 }), coals = new T.Group(), rack = new T.Group(), steel = mat('#77797b', { roughness: 0.45, metalness: 0.7 });
    for (let i = 0; i < 44; i++) { const a = i * 2.4, r = 0.56 * Math.sqrt((i + 0.5) / 44); coals.add(mesh(new T.DodecahedronGeometry(0.06 + (i * 7 % 5) * 0.009).rotateX(i).rotateZ(i * 2).scale(1, 0.7, 1).translate(Math.cos(a) * r, 0.05, Math.sin(a) * r), i % 3 ? glow : ash)); }
    const meal = ['#b9a24a', '#c98a3a', '#8a4a26'].map((c) => mat(c)); [0.14, 0.34, 0.54].forEach((h, n) => { rack.add(mesh(new T.CylinderGeometry(0.42, 0.42, 0.02, 24).translate(0, h, 0), steel)); for (let i = 0; i < 9; i++) { const a = i * 0.7 + h * 7, d = 0.13 + (i % 3) * 0.11; rack.add(mesh(new T.IcosahedronGeometry(0.07 + (i % 2) * 0.02, 1).scale(1, 0.75, 1.2).translate(Math.cos(a) * d, h + 0.06, Math.sin(a) * d), meal[n])); } });
    for (const k of [0, 1, 2, 3]) rack.add(mesh(new T.CylinderGeometry(0.012, 0.012, 0.75, 6).translate(Math.cos(k * 1.57) * 0.41, 0.38, Math.sin(k * 1.57) * 0.41), steel));
    const sand = mesh(rough(new T.SphereGeometry(0.95, 36, 12, 0, 7, 0, 1.57).scale(1, 0.3, 1), 0.035, 7), mat('#a8683f', { roughness: 1 })); root.add(ring, pit, coals, rack, sand); sand.visible = false; rack.position.set(1.2, 0, 0.3);
    let part = 0, heat = 40, good = 0, t_ = 0, cover = 0, done_ = 0, speed = 1, last = ''; const hold = { ...xyz(1.45), off() {} }; function xyz(r) { const [u, v] = W([at[0] + n[0] * r, at[1] + n[1] * r]); return { x: u, y: S.foot(u, v), z: v, face: Math.atan2(-n[0], -n[1]) }; } w.hold = hold; w.look(hold.face + 0.5, 0.42, 3.2);
    const say = (x) => { if (x !== last) { last = x; hud.toast(x, 'good'); } };
    return {
      text: () => [t('Blow on the coals. Keep the heat in the middle', 'انفخ{|ي} عالجمر. خلّي الحرارة بالنص'), t('Cover it with sand, quick! The smoke gets out', 'غطّيه بالرمل بسرعة! الدخان بيطلع'), t('Wait... take it out when the smell is just right', 'استنّى{|ي}... طلّع{|ي}ه لما تصير الريحة تمام')][part], at: () => at,
      key: () => [{ label: t('Blow', 'انفخ{|ي}'), press() { heat += 13; } }, { label: t('Sand!', 'رمل!'), press() { cover += 8; } }, { label: t('Take it out!', 'طلّع{|ي}ه!'), press() { if (done_ >= 72 && done_ <= 92) end(true); else end(false, done_ < 72 ? t('Still raw. Too early', 'لسّا ني. بكّير') : null); } }][part],
      update(dt) {
        t_ += dt; const pulse = 0.8 + 0.2 * Math.sin(t_ * 7); glow.emissiveIntensity = part ? 0.5 : (heat / 50) * pulse;
        if (part === 0) { heat = clamp(heat - dt * (15 + 5 * Math.sin(t_ * 0.9)), 0, 100); const ok = heat > 40 && heat < 72; if (ok) good += dt; hud.bar('heat', t('Heat', 'الحرارة'), heat, ok ? '#57d08b' : heat >= 72 ? '#ff4b3e' : '#8fa9dc'); hud.bar('coals', t('Coals ready', 'الجمر جاهز'), good * 11, '#ffb13c'); if (heat >= 99) return end(false); if (good > 9) { part = 1; t_ = 0; rack.visible = false; hud.bar('coals', null); say(t('The coals are ready. In it goes!', 'الجمر جاهز. نزّلوه!')); } }
        else if (part === 1) { cover = Math.max(0, cover - dt * 9); sand.visible = cover > 4; sand.scale.setScalar(0.3 + 0.7 * clamp(cover / 100, 0, 1)); hud.bar('heat', t('Smoke that is left', 'الدخان الباقي'), 100 - t_ * 7, '#c3c7c6'); hud.bar('coals', t('Sand', 'الرمل'), cover, '#d9a45a'); if (cover >= 100) { part = 2; t_ = 0; speed = 8 + Math.random() * 4; hud.bar('heat', null); hud.bar('coals', null); const k = w.alive?.clock; if (k && !k.stopped && k.hour < 21) k.to((k.hour + 2) % 24); } else if (t_ > 14) return end(false); }
        else { done_ += dt * speed * (0.8 + 0.4 * Math.sin(t_ * 1.3)); const ok = done_ >= 72 && done_ <= 92; hud.bar('heat', t('Smell', 'الريحة'), done_, ok ? '#57d08b' : done_ > 92 ? '#ff4b3e' : '#c3c7c6'); if (ok) say(t('Mmm! Now!', 'يا سلام! هلأ!')); if (done_ >= 103) return end(false); }
      },
      pose(root_, B) { const f = hold.face, k = 0.5 + 0.5 * Math.sin(t_ * 6); for (const s of ['L', 'R']) reach(B, s, new T.Vector3(hold.x + Math.sin(f) * (0.45 + 0.12 * k) + Math.cos(f) * (s === 'L' ? 0.14 : -0.14), hold.y + 0.95 - 0.12 * k, hold.z + Math.cos(f) * (0.45 + 0.12 * k) - Math.sin(f) * (s === 'L' ? 0.14 : -0.14)), f); },
      stop(won) { hud.bar('heat', null); hud.bar('coals', null); if (w.hold === hold) w.hold = null; if (won) { sand.visible = false; rack.visible = true; rack.position.set(1.15, 0, 0.3); setTimeout(() => root.removeFromParent(), 60000); } else root.removeFromParent(); },
    };
  }

  /* ---------- the donkey that ran away ---------- */
  async function donkey(end) {
    const q = P.D.points.qasr, home = [q[0] + 38, q[1] - 30], a = await makeWalker('donkey', get, { shade: 0.9 }); g.add(a.mesh); const d = { x: home[0] + 46, z: home[1] + 14, yaw: 1, v: 0, puff: 0, calm: 0, caught: false }; let miss = 0, laugh = 0;
    return {
      text: () => (d.caught ? t('Lead him back to Khalaf', 'رجّع{|ي}ه لخلف') : d.puff > 70 ? t('He is tired. Now!', 'تعب. هلأ!') : t('Catch the donkey. Chase him until he is tired', 'امسك{|ي} الحمار. الحق{|ي}ه لحد ما يتعب')), at: () => (d.caught ? home : [d.x, d.z]), goal: 2,
      key: () => { const [x, z] = S.local(w.pos.x, w.pos.z), r = Math.hypot(x - d.x, z - d.z); return d.caught || r > 2.7 ? null : { label: t('Grab the rope', 'امسك{|ي} الحبل'), press() { if (d.puff > 62) { d.caught = true; hud.bar('puff', null); hud.toast(t('Got him!', 'مسكته!'), 'good'); } else { miss++; d.puff += 8; d.dash = 2.2; hud.toast(miss % 2 ? t('He pulled away. Eee-aww!', 'فلت! هيييع!') : t('So close!', 'كان قريب!'), 'bad'); } } }; },
      update(dt) {
        const [x, z] = S.local(w.pos.x, w.pos.z), dx = d.x - x, dz = d.z - z, r = Math.hypot(dx, dz) || 0.01; let want = 0, aim = d.yaw; d.dash = Math.max(0, (d.dash ?? 0) - dt);
        if (d.caught) { if (r > 2.1) { want = Math.min(4.6, (r - 1.8) * 1.6); aim = Math.atan2(-dx, -dz); } if (Math.hypot(d.x - home[0], d.z - home[1]) < 7) return end(true); }
        else { const near = r < 9 || d.dash > 0; if (near) { const out = Math.hypot(d.x - home[0], d.z - home[1]); aim = Math.atan2(dx, dz) + 0.55 * Math.sin(laugh * 1.7); if (out > 75) { const h = Math.atan2(home[0] - d.x, home[1] - d.z); aim += clamp(wrap(h - aim), -1.3, 1.3); } want = (d.dash > 0 ? 6 : 5.1) * (1 - 0.72 * clamp(d.puff / 100, 0, 1)); d.puff = Math.min(100, d.puff + dt * 5.2); laugh += dt; } else { d.puff = Math.max(0, d.puff - dt * 1.6); if (r < 20) aim = Math.atan2(-dx, -dz); } hud.bar('puff', t('The donkey is tired', 'تعب الحمار'), d.puff, d.puff > 62 ? '#57d08b' : '#ffb13c'); }
        d.v += clamp(want - d.v, -dt * 9, dt * 7); d.yaw += clamp(wrap(aim - d.yaw), -dt * 4, dt * 4); const wx = d.x + Math.sin(d.yaw) * d.v * dt, wz = d.z + Math.cos(d.yaw) * d.v * dt, [u, v] = push(wx, wz, 0.45); if (Math.hypot(u - wx, v - wz) > 0.02) d.yaw += dt * 3.5; d.x = u; d.z = v; const y = foot(u, v); d.y = (d.y ?? y) + (y - (d.y ?? y)) * Math.min(1, dt * 12); a.mesh.position.set(u, d.y + a.step(dt, d.v), v); a.mesh.rotation.y = d.yaw - Math.PI / 2;
      },
      stop() { hud.bar('puff', null); a.free(); a.mesh.removeFromParent(); },
    };
  }

  /* ---------- five glasses of tea ---------- */
  async function tray(end) {
    const root = new T.Group(); w.scene.add(root); const plate = mesh(new T.CylinderGeometry(0.19, 0.17, 0.016, 26), mat('#c9ccce', { metalness: 0.8, roughness: 0.3 })), tea = mat('#8a3a14', { roughness: 0.15 }), G = []; root.add(plate);
    for (let i = 0; i < 5; i++) { const q = mesh(new T.CylinderGeometry(0.03, 0.024, 0.08, 12).translate(0, 0.05, 0), tea), a = (i / 5) * 6.283; q.position.set(Math.cos(a) * 0.115, 0, Math.sin(a) * 0.115); root.add(q); G.push(q); } const hala = folk.people.find((p) => p.id === 'hala'); const L = w.far?.route?.([w.pos.x, w.pos.z], W([hala.x, hala.z])) ?? [], far = Math.max(200, L.reduce((m, q, i) => (i ? m + Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0), 0)), cool = 100 / (far / 3.2 + 15); let wob = 0, n = 5, face = w.face, v0 = 0, hot = 100, bump = 0; const at = new T.Vector3();
    return {
      far, text: () => t(`Carry the tea to Hala. Glasses: ${n}`, `ودّي الشاي لهالة. كاسات: ${n}`), at: () => [hala.x, hala.z],
      update(dt) {
        const v = Math.min(8, w.speedOf?.() ?? 0), turn = Math.abs(wrap(w.face - face)) / Math.max(dt, 0.001); face = w.face; bump -= dt; let add = Math.max(0, v - 2.1) * 10.5 + Math.min(6, turn) * (v > 0.5 ? 6 : 1) + Math.abs(v - v0) * 9; v0 = v; if (bump < 0) for (const o of folk.walkers) { if (o.root?.visible === false || o.x === undefined) continue; const [x, z] = S.local(w.pos.x, w.pos.z); if (Math.hypot(o.x - x, o.z - z) < 1) { bump = 2; wob += 45; hud.toast(t('Careful!', 'دير{|ي} بالك!'), 'bad'); } }
        wob = clamp(wob + add * dt - 20 * dt, 0, 130); hot -= dt * cool; hud.bar('wob', t('The tray shakes', 'الصينية بتهزّ'), wob, wob > 65 ? '#ff4b3e' : '#57d08b'); hud.bar('hot', t('The tea is hot', 'الشاي سخن'), hot, '#ffb13c');
        if (wob > 100) { wob = 45; G[--n].visible = false; hud.toast(t(`Oh no! ${n} left`, `يا ويلي! ضل ${n}`), 'bad'); if (n <= 0) return end(false); } if (hot <= 0) return end(false, t('The tea got cold', 'الشاي برد')); const [x, z] = S.local(w.pos.x, w.pos.z); if (Math.hypot(hala.x - x, hala.z - z) < 3.2) end(true, null, { glasses: n });
      },
      pose(r, B) { const f = w.face, s = Math.sin(performance.now() / 90) * wob * 0.0011; at.set(w.pos.x + Math.sin(f) * 0.4, w.pos.y + 1.12, w.pos.z + Math.cos(f) * 0.4); root.position.copy(at); root.rotation.set(s * 2, f, s * 1.6); root.visible = r.visible; for (const [q, k] of [['L', 1], ['R', -1]]) reach(B, q, new T.Vector3(at.x + Math.cos(f) * 0.17 * k - Math.sin(f) * 0.05, at.y - 0.02, at.z - Math.sin(f) * 0.17 * k - Math.cos(f) * 0.05), f); },
      stop() { hud.bar('wob', null); hud.bar('hot', null); root.removeFromParent(); },
    };
  }

  const ALL = P.name === 'jerash' ? jerashPlays({ w, S, P, folk, g, t, mat, mesh, foot }) : P.name === 'aqaba' ? aqabaPlays({ w, S, P, folk, g, t, mat, mesh, foot }) : P.name === 'sea' ? seaPlays({ w, S, P, folk, g, t, mat, mesh, foot }) : { camel, race, zarb, donkey, tray }; let run = 0, busy = null;
  const api = {
    get on() { return now || busy; }, get game() { return now; },
    async start(id, { done, lost }) {
      api.stop(); const me_ = ++run; busy = id; let over = false; const end = (won, why, more) => { if (over || me_ !== run) return; over = true; const q = now; now = null; busy = null; q?.stop(won); hud.action('play', null); (won ? done : lost)(why, more); };
      const q = await ALL[id](end).catch((e) => { console.warn('play', id, e); return null; }); if (me_ !== run || over) { q?.stop?.(); return; } if (!q) { end(false); return; } now = q;
    },
    update(x, z, dt) { if (!now) return; const q = now; q.update(Math.min(dt, 0.1)); if (now !== q) return; const k = q.key?.(); hud.action('play', k ? { key: 'KeyE', label: k.label, press: k.press } : null); },
    stop() { run++; busy = null; const q = now; now = null; if (q) { q.stop(); hud.action('play', null); } },
    free() { api.stop(); for (const o of free) o.dispose(); g.removeFromParent(); },
  };
  return api;
}
