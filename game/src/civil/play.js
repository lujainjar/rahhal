// What you can do in the Civil Status office: take a number, sit down, wait until it is called, talk at the windows.
// For missions: world.civilPlace.window(6) -> [x, z] in front of window 6; also door, machine, desk, copy, photo. world.civilPlace.on((what, data) => ...): 'in', 'out', 'ticket', 'called', 'window'
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hud } from '../ui/hud.js';
import { lampy, inside as lamp } from '../abdali/make.js';
import { bones, sit, hipOf } from '../shops/body.js';
import { SEATS, WINDOWS, MACHINE, DESK, GUARD, COPY, PHOTO, YAW, DOOR, toWorld, toLocal, stand } from './plan.js';
import { SERVICE } from './look.js';

const LETTER = { passport: 'ج', id: 'ب', birth: 'و', family: 'ع' };
const ASK = { passport: 'Passport', id: 'Smart ID card', birth: 'Birth or marriage paper', family: 'Family book' };
// who stands where: [model, a, b, the way they look, sits on seat]
const STAFF = [['dana', DESK.a - 0.4, DESK.b - 0.95, 0], ['leen-student', ...WINDOWS[5].clerk, 0], ['omar-student', ...WINDOWS[3].clerk, 0], ['dana', ...WINDOWS[1].clerk, 0], ['hamzeh', ...WINDOWS[2].clerk, 0], ['salem', COPY.a + 1.1, COPY.b, -Math.PI / 2], ['hamzeh', GUARD.a, GUARD.b, 0], ['omar-student', ...WINDOWS[7].clerk, 0]];
const OPEN = [2, 3, 4, 6, 8], open = (what) => WINDOWS.find((q) => q.what === what && OPEN.includes(q.n)); // at the other windows nobody sits. Of course
const WAIT = [['salem', 9], ['omar-student', 46], ['leen-student', 29], ['abu-samer-bus-driver', 54], ['hamzeh', 23], ['omar-student', 4]];
export function startCivil(w) {
  const { geo, pos } = w, cv = w.civil, low = w.low, loader = new GLTFLoader(), folk = [], taken = new Set(), heard = []; let asked = false, seat = null, body = null, of = null, hip = 0.93, was = false, next = 0, ticket = null;
  const line = { n: 38 + Math.floor(Math.random() * 40), win: 6, letter: 'ج' }, say = (...a) => { for (const f of heard) f(...a); }, at = (a, b) => toWorld(a, b);
  const who = () => { if (w.me !== of) { of = w.me; body = bones(of); if (body) hip = Math.max(0.5, Math.min(1.2, hipOf(body, of))); } return body; };
  const sound = (f, when = 0) => { const S = w.sound, C = S?.context; if (!C || !S.on) return; const a = C.createOscillator(), g = C.createGain(), n = C.currentTime + when; a.frequency.value = f; g.gain.setValueAtTime(0.05, n); g.gain.exponentialRampToValueAtTime(1e-4, n + 0.5); a.connect(g).connect(S.out ?? C.destination); a.start(n); a.stop(n + 0.5); };
  const talk = (name, ar, text, list) => { const done = (f) => () => { hud.quiet(); f?.(); }; hud.say({ name, ar, text, answers: list.map(([en, l, f]) => [{ en, ar: l }, done(f)]) }); };

  // the lamps of the hall on the player too, or you are a shadow at night
  const glow = { value: 0 }; let look = 0;
  const lightMe = () => w.me?.traverse((o) => { if (o.isMesh) for (const q of [o.material].flat()) if (!q.userData.civil) {
    q.userData.civil = true; const a = q.onBeforeCompile, key = q.customProgramCacheKey() + '|civil'; q.onBeforeCompile = (s, r) => { a.call(q, s, r); s.uniforms.civilLamp = glow; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float civilLamp;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.86)*civilLamp*.8;\n#include <opaque_fragment>'); }; q.customProgramCacheKey = () => key; q.needsUpdate = true; } });

  /* ---------- the people ---------- */
  function person([model, a, b, yaw], s = null) {
    loader.loadAsync(`${w.base}people/${model}.glb`).then((g) => {
      const root = g.scene, mix = new T.AnimationMixer(root), c = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = false; lampy(q.material, 0.8, 'p'); } });
      const p = { model, root, mix, c, a, b, yaw, home: yaw, s, b_: bones(root), is: null }; p.hip = p.b_ ? hipOf(p.b_, root) : 0.93; c.idle?.play(); mix.update(Math.random() * 6); root.position.set(a, geo.civil.Y + (s ? s.h + 0.1 - p.hip : 0), b); root.rotation.y = yaw; cv.hall.add(root); folk.push(p); if (!s) stand(p);
    }).catch(console.warn);
  }
  function fill() { asked = true; for (const q of STAFF.slice(0, low ? 6 : 8)) person(q); for (const [m, i] of WAIT.slice(0, low ? 2 : 6)) { const s = SEATS[i]; taken.add(s); person([m, s.a, s.b, Math.PI], s); } }

  /* ---------- the numbers ---------- */
  const code = (l, n) => `${l}${String(n).padStart(3, '0')}`, show = (hot) => cv.caller.show(code(line.letter, line.n), line.win, hot);
  function call() {
    const kinds = Object.keys(LETTER);
    if (ticket && !ticket.called && ticket.before <= 0) { ticket.called = true; Object.assign(line, { n: ticket.n, letter: LETTER[ticket.what], win: ticket.win }); show(true); sound(880); sound(660, 0.25); hud.toast(`Your number! Go to window ${ticket.win}`, 'good'); say('called', ticket); next = 40; return; }
    if (ticket && !ticket.called) ticket.before--; const what = kinds[Math.floor(Math.random() * 4)], q = open(what); line.n = ticket && !ticket.called ? ticket.n - ticket.before - 1 : line.n + 1; line.letter = LETTER[what]; line.win = q.n; show(false); if (geo.civil.me) { sound(740); sound(587, 0.22); } next = ticket && !ticket.called ? 7 : 14;
  }
  function take(what) { const before = 2 + Math.floor(Math.random() * 3); ticket = { what, n: line.n + before + 1, before, win: open(what).n, called: false }; sound(1175); hud.toast(`Your number is ⁨${code(LETTER[what], ticket.n)}⁩. Sit down, they will call you`, 'good'); next = 6; say('ticket', ticket); }
  const machine = () => talk('The machine', 'اختر الخدمة', 'Choose a service', [...Object.keys(ASK).map((k) => [ASK[k], SERVICE[k][0], () => take(k)]), ['Nothing', 'ولا إشي']]);
  function atWindow(q) {
    say('window', q.n, ticket); if (!OPEN.includes(q.n)) return hud.toast('Nobody is here. His tea is still warm'); const clerk = 'The clerk', bye = [['Thank you', 'شكراً']];
    if (q.what === 'pay') return talk(clerk, 'هون بس الدفع. معك معاملة؟', 'Here you only pay. Do you have your papers?', [['Not yet', 'لسّا']]);
    if (!ticket) return talk(clerk, 'الدور لو سمحت. الماكينة عند الباب.', 'Your number, please. The machine is by the door.', bye);
    if (!ticket.called) return talk(clerk, 'لسّا ما إجا دورك. تفضل ارتاح.', 'It is not your turn yet. Please sit down.', bye);
    if (q.n !== ticket.win) return talk(clerk, `مش هون. شباك ${ticket.win}.`, `Not here. Window ${ticket.win}.`, bye);
    talk(clerk, 'أهلاً. معك الأصل وصورة عنه؟', 'Hello. Do you have the original and a copy?', [['Of course', 'طبعاً', () => talk(clerk, 'ممتاز. بس السيستم واقف. ارجع بكرا.', 'Excellent. But the system is down. Come back tomorrow.', [['Tomorrow, God willing', 'بكرا إن شاء الله', () => (ticket = null)]])], ['A copy?', 'صورة؟', () => talk(clerk, 'التصوير عاليمين. وبعدين دور جديد.', 'Copies are on the right. And then a new number.', [['Of course. A new number', 'طبعاً. دور جديد', () => (ticket = null)]])]]);
  }
  /* ---------- the one thing to do here ---------- */
  function sitOn(s) { who(); const from = [pos.x, pos.z], [x, z] = at(s.a, s.b); seat = s; w.hold = { x, y: geo.civil.Y + s.h + 0.1 - hip, z, face: YAW + Math.PI, off: () => { w.hold = null; seat = null; pos.set(from[0], geo.civil.Y, from[1]); w.look(w.yaw, 0.12, 3.2); } }; w.look(YAW + Math.PI + 0.35, 0.14, 2.8); }
  function near(a, b) {
    if (w.flying || document.body.classList.contains('talking') || seat) return null; const d = (p) => Math.hypot(p.a - a, p.b - b);
    if (d(MACHINE) < 1.35) return ticket ? { label: `Your number: ⁨${code(LETTER[ticket.what], ticket.n)}⁩`, press: () => hud.toast(ticket.called ? `Go to window ${ticket.win}` : `${ticket.before + 1} before you`) } : { label: 'Take a number', press: machine };
    for (const q of WINDOWS) if (Math.abs(q.a - a) < 1.3 && b < q.b + 1.35) return { label: `Talk at window ${q.n}`, press: () => atWindow(q) };
    if (Math.hypot(DESK.a - a, DESK.b + 1 - b) < 1.7 && b > DESK.b) return { label: 'Ask at the information desk', press: () => talk('Information', 'أهلا وسهلا. اسحب دور من الماكينة واستنّى.', 'Welcome. Take a number from the machine and wait.', [['How long?', 'قديش بدها؟', () => talk('Information', 'خمس دقايق.', 'Five minutes.', [['Jordanian minutes?', 'دقايق أردنية؟']])], ['Thank you', 'شكراً']]) };
    if (Math.abs(a - COPY.a) < 1.3 && Math.abs(b - COPY.b) < 2.4 && a < COPY.a) return { label: 'Ask for a copy', press: () => talk('The copy man', 'وجه واحد ولا وجهين؟', 'One side or two?', [['Just looking', 'بس بتفرّج']]) };
    let best = null, e = 0.95; for (const s of SEATS) if (!taken.has(s) && d(s) < e) { e = d(s); best = s; } return best ? { label: 'Sit here', press: () => sitOn(best) } : null;
  }
  w.pose.push((me) => { if (seat && w.hold && who()) sit(body, me, w.hold.face, { feet: 0.1 }); });
  w.tick.push((dt) => {
    const m = geo.civil; if (!cv.ready || !cv.hall || w.alt > 200) return; const [a, b] = toLocal(pos.x, pos.z), close = Math.hypot(a, b + 12) < 34; if (seat && !w.hold) seat = null;
    if (close && !asked) { fill(); show(false); } if (asked && close) { if ((next -= dt) < 0) call(); for (const p of folk) { const d = Math.hypot(p.a - a, p.b - b), want = !p.s && m.me && d < 3.2 ? Math.atan2(a - p.a, b - p.b) : p.home; if (!p.s) { p.yaw += ((((want - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * Math.min(1, dt * 4); p.root.rotation.y = p.yaw; } p.root.visible = !low || d < 15; if (!p.root.visible) continue; p.mix.update(dt); if (p.s && p.b_) sit(p.b_, p.root, YAW + p.yaw, { feet: 0.1 }); } }
    if (m.me !== was) { was = m.me; say(was ? 'in' : 'out'); if (w.sound) w.sound.place = was ? 'mall' : null; if (!was && ticket?.called) ticket = null; }
    glow.value = m.me ? lamp.value : 0; if (m.me && (look -= dt) < 0) { look = 0.5; lightMe(); }
    const n = m.me ? near(a, b) : null; hud.action('civil', n ? { key: 'KeyE', ...n } : null); hud.action('civilUp', seat && w.hold?.off && !document.body.classList.contains('talking') ? { label: 'Get up', key: 'KeyX', press: () => w.hold?.off?.() } : null);
  });
  w.civilPlace = { door: DOOR[1], window: (n) => at(WINDOWS[n - 1].a, WINDOWS[n - 1].b), machine: at(MACHINE.a, MACHINE.b + 0.8), desk: at(DESK.a, DESK.b + 1), copy: at(COPY.a - 0.9, COPY.b), photo: at(PHOTO.a + 1.6, PHOTO.b), folk, on: (f) => heard.push(f), get ticket() { return ticket; }, get seated() { return !!seat; } };
}
