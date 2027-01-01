// What you can do in the Civil Status office. People and sounds: folk.js. The booth and the card: photo.js. The mission: mission.js.
// For missions: world.civilPlace
//   .spots.guard ... and .window(6)   places [x, z] for hud.goal          .ready   the hall and its people are there
//   .hook.set('copy', { label, press })   what this place does during the mission ('window6', 'machine', 'guard', 'manager', 'photo', 'form' ...)
//   .on((what, data) => ...)          'in', 'out', 'ticket', 'called', 'window', 'tourist' (right or wrong), 'neighbour'
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import words from '../../content/civil-lines.json';
import { wallet } from '../game/wallet.js';
import { inside as lamp } from '../abdali/make.js';
import { bones, sit, hipOf } from '../shops/body.js';
import { story } from '../story/state.js';
import { hero } from '../ui/hero.js';
import { SEATS, WINDOWS, MACHINE, DESK, GUARD, COPY, SPOTS, CART, TABLE, TAXIS, YAW, DOOR, MID, toWorld, toLocal } from './plan.js';
import { SERVICE } from './look.js';
import { makeFolk, makeSounds } from './folk.js';
import { booth } from './photo.js';

const LETTER = { passport: 'ج', id: 'ب', birth: 'و', family: 'ع' }, ASK = { passport: 'Passport', id: 'Smart ID card', birth: 'Birth or marriage paper', family: 'Family book' };
const OPEN = [2, 3, 4, 6, 8], open = (what) => WINDOWS.find((q) => q.what === what && OPEN.includes(q.n)); // at the other windows nobody sits. Of course
const clerk = (n) => [WINDOWS[n - 1].clerk[0] - 0.42, WINDOWS[n - 1].clerk[1]];
const STAFF = [['leen-student', ...clerk(3), '#35524a', '#23262a', 'clerk3'], ['dana', DESK.a - 0.4, DESK.b - 0.95, '#1f4f7a', '#23262a', 'desk'], ['omar-student', ...clerk(4), '#dfe4e8', '#2a2d31', 'clerk4'], ['doctor', ...clerk(8), '#e9e2cf', '#33363b', 'clerk8'], ['hamzeh', GUARD.a, GUARD.b, '#16233a', '#10161f', 'guard'], ['abu-samer-bus-driver', COPY.a + 1.1, COPY.b, '#54616b', '#2a2d31', 'copy'], ['dana', ...clerk(2), '#6a3f52', '#1b1b1e', 'clerk2'], ['faris-cashier', ...clerk(6), '#40566b', '#2a2d31', 'clerk6']];
const AUNTIE = SEATS[25], SINCE = SEATS[38]; export const HIS = SEATS[73]; // his: the seat in the first row that stays empty
const spoken = new Map(words.map((l) => [l.ar, l])); // the same text in content/civil-lines.json has the voice
const GRUMBLE = [['A man', 'رحت على شباك تلاتة، قالي شباك سبعة. رحت على سبعة، قالي تلاتة.', 'I went to window 3, he said 7. I went to 7, he said 3.'], ['A woman', 'معي ست صور. وبدهم سبعة!', 'I have six photos. They want seven!'], ['A man', 'ابن خالتي خلّصها بيوم. بس كان يوم بكرا.', 'My cousin finished it in one day. It was always tomorrow.'], ['A woman', 'يا عمي الماكينة طلّعتلي نفس الرقم تبع مبارح.', 'The machine gave me the same number as yesterday.'], ['A man', 'السيستم واقف؟ ولا الموظف واقف؟', 'Is the system standing still, or the clerk?'], ['A woman', 'حدا معه قلم أزرق؟ أزرق مش أسود!', 'Who has a blue pen? Blue, not black!']];

export function startCivil(w) {
  const { geo, pos } = w, cv = w.civil, low = w.low, fx = makeSounds(w), hook = new Map(), heard = []; cv.night = () => w.time?.name === 'night';
  let folk = null, asked = false, ready = false, seat = null, body = null, of = null, hip = 0.93, was = false, next = 3, ticket = null, baby = 18, grumble = 12, told = false, paper = { copy: 0 }, here = null, busy = false, cabs = false, visit = {};
  const cast = {}, line = { n: 38 + Math.floor(Math.random() * 40), win: 6, letter: 'ج' }, say = (...a) => { for (const f of [...heard]) f(...a); }, at = (o) => toWorld(o.a, o.b);
  const who = () => { if (w.me !== of) { of = w.me; body = bones(of); if (body) hip = Math.max(0.5, Math.min(1.2, hipOf(body, of))); } return body; };
  const talk = (name, ar, text, list, him = null) => { const line_ = spoken.get(ar || text); if (line_) voice.line(line_, line_.who); const done = (f) => () => { voice.stop(); hud.quiet(); f?.(); }; if (him) him.says = 4; if (him && !seat) { const f = Math.atan2(him.x - pos.x, him.z - pos.z); w.place(pos.x, pos.z, f); w.look(f + (him.seat ? 0.95 : w.cam.aspect < 1 ? 0.42 : 0.55), him.seat ? 0.34 : 0.08, 2.5); } else if (him && seat) { const f = Math.atan2(him.x - pos.x, him.z - pos.z); w.look(YAW + Math.PI + (Math.sin(f - YAW - Math.PI) > 0 ? 1 : -1) * 2.5, 0.12, 2.1); } hud.say({ name, ar, text, answers: list.map(([en, l, f]) => [{ en, ar: l }, done(f)]) }); };
  // somebody you only hear
  const mutter = ([n, ar, en]) => { const l = spoken.get(ar); if (l) voice.react(l.who, l.id, null); hud.toast(`${n}: \u2068${ar}\u2069 \u2066${en}\u2069`); };
  const walk = (dt) => { fx.near = (p) => { const [a, b] = toLocal(pos.x, pos.z); return geo.civil.me ? Math.max(0.12, 1 - Math.hypot(p.a - a, p.b - b) / 26) : 0; }; };

  /* ---------- the lamps of the hall on the player too, or you are a shadow at night ---------- */
  const glow = { value: 0 }; let look = 0;
  const lightMe = () => w.me?.traverse((o) => { if (o.isMesh) for (const q of [o.material].flat()) if (!q.userData.civil) {
    q.userData.civil = true; const a = q.onBeforeCompile, key = q.customProgramCacheKey() + '|civil'; q.onBeforeCompile = (s, r) => { a.call(q, s, r); s.uniforms.civilLamp = glow; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float civilLamp;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.86)*civilLamp*.8;\n#include <opaque_fragment>'); }; q.customProgramCacheKey = () => key; q.needsUpdate = true; } });

  async function fill() {
    asked = true; folk = makeFolk(w, cv, { low }); walk(); folk.fx.beep = (p) => fx.beep(fx.near(p)); folk.fx.stamp = (p) => { const v = fx.near(p); if (v > 0.1) fx.stamp(v * 0.7); };
    AUNTIE.keep = SINCE.keep = HIS.keep = true; for (const s of SEATS) if (s.b === AUNTIE.b && Math.abs(s.a - AUNTIE.a) < 0.7) s.keep = true; // the places next to the auntie are for you
    const one = (m, o) => folk.add(m, o).catch((e) => (console.warn('civil', e), null));
    for (const [m, a, b, shirt, pants, k] of STAFF) cast[k] = await one(m, { a, b, yaw: k === 'copy' ? -Math.PI / 2 : 0, shirt, pants, cap: k === 'guard' ? '#16233a' : null, neck: k === 'guard' ? 0.868 : undefined, title: k === 'guard' ? 'The guard' : k === 'copy' ? 'The copy man' : k === 'desk' ? 'Information' : 'The clerk' });
    cast.auntie = await one('um-khaled', { a: AUNTIE.a, b: AUNTIE.b, seat: AUNTIE, shirt: '#4a2f55', title: 'An auntie' }); cast.since = await one('salem', { a: SINCE.a, b: SINCE.b, seat: SINCE, shirt: '#9c8f76', title: 'A man with a thermos' });
    cast.tourist = await one('omar-student', { a: 9.9, b: -3.3, yaw: Math.PI, shirt: '#ff8a3c', pants: '#c9b58a', hat: '#e3cf98', pack: '#b8332a', title: 'A lost tourist' });
    cast.tea = await one('abu-mahmoud-vegetables', { a: CART.a + 0.2, b: 0.42, shirt: '#f1e9d6', pants: '#3a3a3e', title: 'The tea man' }); cast.form = await one('doctor', { a: TABLE.a, b: 0.42, shirt: '#7a6a4a', pants: '#3a3a3e', title: 'The form man' });
    ready = true; for (let i = 0; i < (low ? 6 : 10); i++) await folk.visitor(i < (low ? 4 : 7) ? 'seat' : 'door').catch(console.warn);
  }
  const shown = (k) => cast[k] && !cast[k].gone && !cast[k].off;

  /* ---------- the numbers ---------- */
  const code = (l, n) => `${l}${String(n).padStart(3, '0')}`, show = (hot) => cv.caller.show(code(line.letter, line.n), line.win, hot);
  function call() {
    const kinds = Object.keys(LETTER), loud = geo.civil.me;
    if (ticket && !ticket.called && ticket.before <= 0) { ticket.called = true; Object.assign(line, { n: ticket.n, letter: LETTER[ticket.what], win: ticket.win }); show(true); fx.chime(); setTimeout(() => fx.speak(line.n, line.win), 900); hud.toast(`Your number! Go to window ${ticket.win}`, 'good'); say('called', ticket); next = 30; return; }
    if (ticket && !ticket.called) ticket.before--; const l = kinds.map(open).filter((q) => !q.busy), q = l[Math.floor(Math.random() * l.length)]; if (q) { const on = folk.call(q); line.n = ticket && !ticket.called ? ticket.n - ticket.before - 1 : line.n + 1; line.letter = LETTER[q.what]; line.win = q.n; show(false); if (loud) { fx.chime(0.8); if (on) setTimeout(() => geo.civil.me && fx.speak(line.n, line.win), 900); } } next = ticket && !ticket.called ? 7 : 11;
  }
  function take(what, before = 2 + Math.floor(Math.random() * 3)) { ticket = { what, n: line.n + before + 1, before, win: open(what).n, called: false }; fx.beep(); fx.paper(); hud.toast(`Your number is ⁨${code(LETTER[what], ticket.n)}⁩. Sit down, they will call you`, 'good'); next = 5; say('ticket', ticket); return ticket; }

  /* ---------- what happens without a mission ---------- */
  const thanks = [['Thank you', 'شكراً']], kid = () => (hero.id === 'woman' ? 'بنت' : 'ابن'), FREE = {
    guard: () => talk('The guard', 'موبايل، مفاتيح، حزام. والابتسامة خلّيها.', 'Phone, keys, belt. You can keep the smile.', [['Thank you', 'شكراً'], ['Do you ever sit down?', 'بتقعد أبداً؟', () => talk('The guard', 'قعدت مرة. سنة ألفين وتسعة.', 'I sat down once. In 2009.', thanks, cast.guard)]], cast.guard),
    machine: () => (ticket ? hud.toast(ticket.called ? `Go to window ${ticket.win}` : `${ticket.before + 1} before you`) : talk('The machine', 'اختر الخدمة', 'Choose a service', [...Object.keys(ASK).map((k) => [ASK[k], SERVICE[k][0], () => take(k)]), ['Nothing', 'ولا إشي']])),
    desk: () => talk('Information', 'أهلا وسهلا. اسحب دور من الماكينة واستنّى.', 'Welcome. Take a number from the machine and wait.', [['How long?', 'قديش بدها؟', () => talk('Information', 'خمس دقايق.', 'Five minutes.', [['Jordanian minutes?', 'دقايق أردنية؟']], cast.desk)], ['Thank you', 'شكراً']], cast.desk),
    copy: () => talk('The copy man', 'وجه واحد ولا وجهين؟', 'One side or two?', [['Both sides, 0.25 JD', 'الوجهين، ربع دينار', () => { if (wallet.pay(0.25, 'A copy')) { fx.machine(); paper.copy++; hud.toast('You have a copy. Now they will ask for something else', 'good'); } }], ['Just looking', 'بس بتفرّج']], cast.copy),
    photo: () => talk('The photo booth', 'صورة شخصية، دينارين', 'ID photo, 2 JD', [['Yes', 'يلا', async () => { if (!wallet.pay(2, 'ID photo')) return; busy = true; try { const s = await booth(w, { until, fx }); hud.toast(s.blink ? 'You blinked. That is your photo now' : 'Your eyes are open! Frame it', s.blink ? 'bad' : 'good'); } finally { busy = false; } }], ['Not today', 'مش اليوم']]),
    cooler: () => { fx.paper(); hud.toast(['Cold water. The best service here', 'The cups are finished. They will come tomorrow'][(visit.cups = (visit.cups ?? 0) + 1) % 2 ? 0 : 1], 'good'); },
    manager: () => mutter(['Behind the door', 'المدير باجتماع. مع كاسة الشاي.', 'The manager is in a meeting. With his tea.']), archive: () => mutter(['Behind the door', 'الأرشيف مسكّر. المفتاح مع أبو العبد، وأبو العبد متقاعد.', 'The archive is closed. Abu Al-Abed has the key, and he is retired.']),
    accounts: () => mutter(['Behind the door', 'استراحة! من مبارح.', 'We are on a break! Since yesterday.']), toilets: () => mutter(['Behind the door', 'في حدا!', 'Somebody is in here!']),
    tea: () => talk('The tea man', 'شاي بنعنع؟ الدور جوّا طويل.', 'Tea with mint? The line in there is long.', [['Tea with mint, 0.50 JD', 'شاي بنعنع، نص دينار', () => wallet.pay(0.5, 'Tea with mint') && w.shops.carry('togo', '#8a3d16', { en: 'Tea with mint', kind: 'togo', color: '#8a3d16' })], ['Kaak with sesame, 0.50 JD', 'كعك بسمسم، نص دينار', () => wallet.pay(0.5, 'Kaak with sesame') && w.shops.carry('sandwich', '#c98a3c', { en: 'Kaak with sesame', kind: 'sandwich', color: '#c98a3c' })], ['No, thank you', 'لا، شكراً']], cast.tea),
    form: () => talk('The form man', 'تعبئة الطلب بدينار. وإذا في غلط، الغلط عليّ.', 'Filling in a form is one dinar. If there is a mistake, it is on me.', [['Nothing to fill in today', 'ما في إشي اليوم'], ['How long have you been here?', 'من متى إنت هون؟', () => talk('The form man', 'تلاتين سنة. نص أسماء عمّان مرقت من تحت هالقلم.', 'Thirty years. Half the names in Amman have passed under this pen.', thanks, cast.form)]], cast.form),
    tourist() { const done = (good) => { say('tourist', good); told = true; }; talk('A lost tourist', '', 'Excuse me! Is this where I extend my visa? I am at number 412.', [['Not here. Go to the police station', 'مش هون. روح على مركز الشرطة', () => talk('A lost tourist', '', 'The police?! Oh... thank you! Everybody else said window 7.', [['Welcome to Jordan', 'أهلا وسهلا فيك', () => { done(true); cast.tourist.does = 'leave'; cast.tourist.way = [[2, -4.6], [0, -3.4], [-0.3, 2], [-7, 3.9], [-15, 9]]; cast.tourist.leaves = true; }]], cast.tourist)], ['Window 7. Good luck', 'شباك سبعة. بالتوفيق', () => talk('A lost tourist', '', 'Window 7 again? You are all so helpful!', [['You are welcome', 'تكرم عينك', () => { done(false); cast.tourist.way = [[8, -9.3], [0.85, -9.3], [0.85, -20.6], [11.4, -24.6]]; }]], cast.tourist)]], cast.tourist); },
    auntie() { say('neighbour', 'auntie'); const f = hero.id === 'woman', back = (ar, en) => () => talk('An auntie', ar, en, [['God willing', 'إن شاء الله']], cast.auntie); talk('An auntie', f ? 'لا، أنا مش أم خالد. بنت خالتها. إنتِ متزوجة؟' : 'لا، أنا مش أم خالد. بنت خالتها. إنت متزوج؟', 'No, I am not Um Khaled. I am her cousin. Are you married?', [['Not yet', 'لسّا', back(f ? 'لسّا؟! عندي ابن أختي. مهندس. ومعه صوره السبعة.' : 'لسّا؟! عندي بنت أختي. مهندسة. ومعها صورها السبعة.', f ? 'Not yet?! My nephew is an engineer. And he has all seven photos.' : 'Not yet?! My niece is an engineer. And she has all seven photos.')], ['Yes, auntie', 'آه خالتي', back('ما شاء الله. وعندك ولاد؟ ولا بدي أدعي؟', 'Mashallah. And children? Or do I have to pray for it?')], ['I am only here for a paper', 'أنا جاي بس على ورقة', back('كلنا جينا على ورقة يا خالتي. وشوف وين صرنا.', 'We all came for a paper, dear. And look at us now.')]], cast.auntie); },
    since() { say('neighbour', 'since'); talk('A man with a thermos', 'أنا هون من الصبح. مش صبح اليوم.', 'I have been here since the morning. Not this morning.', [['What are you waiting for?', 'شو بتستنّى؟', () => talk('A man with a thermos', 'نسيت. بس الكرسي مريح، والصحبة حلوة.', 'I forgot. But the chair is good, and so are the people.', [['Sahtain on the tea', 'صحتين على الشاي']], cast.since)], ['God help you', 'الله يعينك']], cast.since); },
  };
  function atWindow(q) {
    say('window', q.n, ticket); const c = cast['clerk' + q.n]; if (!OPEN.includes(q.n) || !c) return hud.toast('Nobody is here. His tea is still warm');
    if (q.what === 'pay') return talk('The clerk', 'هون بس الدفع. معك معاملة؟', 'Here you only pay. Do you have your papers?', [['Not yet', 'لسّا']], c);
    if (!ticket) return talk('The clerk', story.state.id ? `أهلين ب${kid()} أبو سليم! بس بدك دور كمان.` : 'الدور لو سمحت. الماكينة عند الباب.', story.state.id ? "Abu Saleem's grandchild! Welcome. But you need a number too." : 'Your number, please. The machine is by the door.', thanks, c);
    if (!ticket.called) return talk('The clerk', 'لسّا ما إجا دورك. تفضل ارتاح.', 'It is not your turn yet. Please sit down.', thanks, c);
    if (q.n !== ticket.win) return talk('The clerk', `مش هون. شباك ${ticket.win}.`, `Not here. Window ${ticket.win}.`, thanks, c);
    talk('The clerk', 'أهلاً. معك الأصل وصورة عنه؟', 'Hello. Do you have the original and a copy?', [paper.copy ? ['Here you are. Both', 'تفضل. التنتين', () => { paper.copy--; fx.stamp(); talk('The clerk', 'ممتاز! بس السيستم واقف. ارجع بكرا.', 'Excellent! But the system is down. Come back tomorrow.', [['Tomorrow, God willing', 'بكرا إن شاء الله', () => (ticket = null)]], c); }] : ['A copy?', 'صورة؟', () => talk('The clerk', 'التصوير عاليمين. بستنّاك، ما بدك دور جديد.', 'Copies are on the right. I will wait, you keep your number.', [['On my way', 'رايح']], c)], ['I will come back', 'برجعلك', () => (ticket = null)]], c);
  }
  /* ---------- the one thing to do here ---------- */
  let wait = null; const until = (f) => new Promise((yes) => { const t = setInterval(() => { if (f()) { clearInterval(t); yes(); } }, 40); });
  const LABEL = { guard: 'Talk to the guard', desk: 'Ask at the information desk', copy: 'Ask for a copy', photo: 'ID photo, 2 JD', cooler: 'Drink some water', manager: 'Knock at the door', archive: 'Knock at the door', accounts: 'Knock at the door', toilets: 'Knock at the door', tea: 'Tea and kaak', form: 'Talk to the form man', tourist: 'Talk to the tourist' }, NEED = { tea: 'tea', form: 'form', tourist: 'tourist', guard: 'guard', copy: 'copy', desk: 'desk' };
  function sitOn(s) { who(); const from = [pos.x, pos.z], [x, z] = at(s); seat = s; folk.free.delete(s); w.hold = { x, y: geo.civil.Y + s.h + 0.1 - hip, z, face: YAW + Math.PI, off: () => { w.hold = null; folk.free.add(s); seat = null; pos.set(from[0], geo.civil.Y, from[1]); w.look(w.yaw, 0.12, 3.2); } }; w.look(YAW + Math.PI + 0.35, 0.14, 2.8); say('sit', s); }
  let spoke = 0; // right after a talk a second press does not start the next one
  function near(a, b) {
    if (document.body.classList.contains('talking')) spoke = performance.now() + 900; if (w.flying || busy || performance.now() < spoke || !ready) return null; const d = (p) => Math.hypot(p.a - a, p.b - b), does = (id, label, press) => { const h = hook.get(id); return h ? { label: h.label, press: h.press } : { label, press }; };
    let best = null, e = 0.95; if (!seat) for (const s of SEATS) if (folk.free.has(s) && s !== HIS && d(s) < e) { e = d(s); best = s; } const sitHere = best ? { label: 'Sit here', press: () => sitOn(best) } : null;
    for (const [k, p, l] of [['auntie', AUNTIE, 'Talk to the auntie'], ['since', SINCE, 'Talk to the man with the thermos']]) if (cast[k] && d(p) < (seat ? 1.5 : Math.min(1.25, e + 0.12))) return does(k, l, FREE[k]);
    if (seat) return null;
    for (const q of WINDOWS) if (Math.abs(q.a - a) < 1.3 && b < q.b + 1.35) return does('window' + q.n, `Talk at window ${q.n}`, () => atWindow(q));
    for (const k in SPOTS) { const s = SPOTS[k], m = k === 'tourist' ? cast.tourist : null; if (NEED[k] && !shown(NEED[k])) continue; if (m) { if (m.way.length || told || Math.hypot(m.a - a, m.b - b) > 1.9) continue; } else if (d(s) > s.r) continue; return does(k, k === 'machine' ? (ticket ? `Your number: ⁨${code(LETTER[ticket.what], ticket.n)}⁩` : 'Take a number') : LABEL[k], FREE[k]); }
    return sitHere;
  }
  w.pose.push((me) => { if (seat && w.hold && who()) sit(body, me, w.hold.face, { feet: 0.1 }); });
  w.tick.push((dt) => {
    const m = geo.civil, D = Math.hypot(pos.x - MID[0], pos.z - MID[1]); hud.blip('civil', D < 2600 ? { x: DOOR[1][0], z: DOOR[1][1], color: '#8fd0a8', icon: 'paper', rim: D < 420 } : null);
    if (!cv.ready || !cv.hall || w.alt > 200) { if (was) { was = false; hud.action('civil', null); } return; } const [a, b] = toLocal(pos.x, pos.z), close = Math.hypot(a, b + 8) < 46, shut = m.shut; if (seat && !w.hold) { folk?.free.add(seat); seat = null; }
    if (close && !asked && w.gang?.people && !shut) { fill().catch(console.error); show(false); }
    if (close && !cabs && !shut) { cabs = true; for (const [x, z] of TAXIS) { const [p, q] = toWorld(x, z); w.drive?.spawn('taxi', { x: p, z: q, yaw: YAW + Math.PI, color: '#f0c22e' }); } } if (D > 320) cabs = false;
    if (folk && close) { folk.update(Math.min(dt, 0.1), !shut); if (!shut && (next -= dt) < 0) call(); const t = cast.tourist; if (t?.leaves && !t.way.length) { t.gone = true; t.root.visible = false; } }
    if (m.me && !shut && !document.body.classList.contains('talking') && !busy) { if ((baby -= dt) < 0) { baby = 40 + Math.random() * 35; fx.baby(0.8); } if (!hook.size && (grumble -= dt) < 0) { grumble = 24 + Math.random() * 14; mutter(GRUMBLE[(visit.g = (visit.g ?? Math.floor(Math.random() * 6)) + 1) % GRUMBLE.length]); } }
    if (m.me !== was) { was = m.me; say(was ? 'in' : 'out'); if (w.sound) w.sound.place = was ? 'mall' : null; if (!was && ticket?.called && !hook.size) ticket = null; }
    if (shut && m.me && !here) { here = true; hud.toast('They are closing. Come back tomorrow', 'bad'); } if (!shut) here = null;
    glow.value = m.me ? lamp.value : 0; if (m.me && (look -= dt) < 0) { look = 0.5; lightMe(); }
    const door = shut && !m.me && Math.abs(a) < 3.4 && b > 0 && b < 4.4, n = door ? { label: 'Closed. Open 8:30 to 3:30', press: () => mutter(['The guard, through the glass', 'سكّرنا. بكرا إن شاء الله.', 'We are closed. Tomorrow, God willing.']) } : shut ? null : m.me || (b > 0 && b < 5 && Math.abs(a) < 14) ? near(a, b) : null; hud.action('civil', n ? { key: 'KeyE', ...n } : null); hud.action('civilUp', seat && w.hold?.off && !document.body.classList.contains('talking') ? { label: 'Get up', key: 'KeyX', press: () => w.hold?.off?.() } : null);
  });
  w.civilPlace = { door: DOOR[1], inside: DOOR[0], window: (n) => at(WINDOWS[n - 1]), spots: Object.fromEntries(Object.entries(SPOTS).map(([k, s]) => [k, at(s)])), hook, cast, fx, take, talk, mutter, until, get folk() { return folk; }, on: (f) => { heard.push(f); return () => heard.splice(heard.indexOf(f), 1); }, get ready() { return ready; }, get ticket() { return ticket; }, set ticket(t) { ticket = t; }, get seated() { return !!seat; }, getUp() { if (seat) w.hold?.off?.(); }, set busy(v) { busy = v; }, his: at(HIS), HIS, get told() { return told; } };
}
