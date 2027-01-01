// A day at window 3: you sit where the clerk sits. People bring their papers, you look whether everything is there and right, and you stamp it or send it back.
// Every day there are more ways to be wrong. Three mistakes and the manager sends you to drink tea.
//   world.civilPlace.work.begin()   .J = the day that runs now (for tests: .J.now.fault is what is wrong, or null)
import * as T from 'three';
import './work.css';
import { hud } from '../ui/hud.js';
import { lang, tr } from '../ui/lang.js';
import { desk } from '../game/desk.js';
import { wallet } from '../game/wallet.js';
import { story } from '../story/state.js';
import { voice } from '../game/voice.js';
import { WINDOWS, COUNTER, YAW, toWorld } from './plan.js';
import { W } from './words.js';

const NEED = { passport: ['id', 'copy', 'photo', 'stamp', 'form'], new: ['id', 'photo', 'stamp'], family: ['id', 'copy', 'stamp'], birth: ['id', 'copy', 'form'] };
const WHAT = { passport: ['Passport', 'جواز سفر'], new: ['New ID', 'هوية جديدة'], family: ['Family book', 'دفتر عائلة'], birth: ['Birth paper', 'شهادة ميلاد'] }, PIECE = { id: ['ID', 'الهوية'], copy: ['Copy', 'صورة الهوية'], photo: ['Photo', 'الصورة الشخصية'], stamp: ['Stamp', 'الطابع'], form: ['Form', 'الطلب'] };
const WHY = { missing: ['{} was missing', '{} مش موجود'], face: ['The photo shows somebody else', 'الصورة لشخص تاني'], name: ['The name is not the same', 'الاسم مش نفسه'], old: ['The ID is no longer valid', 'الهوية منتهية'], used: ['The stamp was already used', 'الطابع مستعمل'], side: ['Only one side was copied', 'مصوّر وجه واحد بس'], fine: ['Everything was right', 'كل الأوراق كانت صح'] };
const MEN = [['Omar', 'عمر'], ['Tareq', 'طارق'], ['Laith', 'ليث'], ['Khalil', 'خليل'], ['Yousef', 'يوسف'], ['Majed', 'ماجد'], ['Nabil', 'نبيل'], ['Sami', 'سامي']], WOMEN = [['Rania', 'رانيا'], ['Huda', 'هدى'], ['Lina', 'لينا'], ['Samar', 'سمر'], ['Abeer', 'عبير'], ['Nour', 'نور'], ['Maha', 'مها'], ['Dina', 'دينا']], LAST = [['Al-Masri', 'المصري'], ['Haddad', 'حدّاد'], ['Al-Khatib', 'الخطيب'], ['Nasser', 'ناصر'], ['Al-Zoubi', 'الزعبي'], ['Qasem', 'قاسم'], ['Awad', 'عوض'], ['Shaheen', 'شاهين']];
// who can come: the model, the voice
const WHO = [['omar-student', 'crowd', 0, '#2f6f76'], ['leen-student', 'crowd-woman', 1, '#6b4a86'], ['abu-samer-bus-driver', 'crowd-man', 0, '#6f5a3a'], ['rima-baker', 'crowd-mother', 1, '#4a2f55'], ['hamzeh', 'crowd-man', 0, '#1f3f6b'], ['dana', 'crowd-woman', 1, '#a84f5f'], ['salem', 'crowd', 0, '#d8cfb8']];
const any = (l) => l[Math.floor(Math.random() * l.length)], two = (q) => q[lang.ar ? 1 : 0], MANY = 8, PAY = 1.5, BONUS = 5;
const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };

export function makeWork(X) {
  const { w, fx } = X, Q = WINDOWS[2]; let J = null, hooked = false, seen = null, U = null; const people = [];
  const days = () => story.state.work?.days ?? 0;

  /* ---------- their faces, for the papers: a real picture of each one ---------- */
  function shoot(p) {
    const s = new T.Scene(), c = new T.PerspectiveCamera(24, innerWidth / innerHeight, 0.05, 10), home = p.root.parent, r = w.renderer, at = p.root.position.clone(), yaw = p.root.rotation.y, seenWas = p.root.visible; s.background = new T.Color('#c9d6de'); s.add(new T.HemisphereLight('#ffffff', '#b8a890', 2.4)); const d = new T.DirectionalLight('#fff4e0', 1.6); d.position.set(1, 2, 3); s.add(d); s.add(p.root); p.root.position.set(0, 0, 0); p.root.rotation.y = 0; p.root.visible = true; p.root.updateMatrixWorld(true);
    const h = p.bones?.Head?.getWorldPosition(new T.Vector3()) ?? new T.Vector3(0, 1.6, 0); c.position.set(0, h.y + 0.06, h.z + 1.15); c.lookAt(h.x, h.y + 0.045, h.z); { const H = Math.min(0.86, (innerWidth / innerHeight) * 1.1); c.zoom = H / 0.86; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); const auto = r.autoClear, tone = r.toneMapping; r.autoClear = true; r.setRenderTarget(null); r.render(s, c); r.autoClear = auto; r.toneMapping = tone;
    const o = document.createElement('canvas'), e = r.domElement, H = e.height * c.zoom * 0.86, V = H * 0.861; o.width = 124; o.height = 144; o.getContext('2d').drawImage(e, (e.width - V) / 2, (e.height - H) / 2, V, H, 0, 0, 124, 144); home.add(p.root); p.root.position.copy(at); p.root.rotation.y = yaw; p.root.visible = seenWas; p.root.updateMatrixWorld(true); return o.toDataURL('image/jpeg', 0.85);
  }
  async function crew() { for (const [m, v, f, shirt] of w.low ? WHO.slice(0, 5) : WHO) { if (people.some((p) => p.model === m && p.voice === v)) continue; const p = await X.folk.add(m, { a: 0.5, b: 1.5, yaw: Math.PI, shirt, pants: '#2a2d31', title: f ? 'A woman' : 'A man' }); p.still = true; p.gone = true; p.voice = v; p.female = f; p.off = true; people.push(p); p.face = shoot(p); } }

  /* ---------- one visitor and the papers ---------- */
  function deal(n) {
    const day = J.day, p = any(people.filter((q) => q !== J.last)); J.last = p; const first = any(p.female ? WOMEN : MEN), last = any(LAST), name = [0, 1].map((i) => `${first[i]} ${last[i]}`), what = any(day < 2 ? ['new', 'family', 'birth', 'passport'] : ['passport', 'passport', 'new', 'family', 'birth']), need = NEED[what], year = new Date().getFullYear();
    const C = { id: { name, until: year + 1 + Math.floor(Math.random() * 8), face: p.face } }; if (need.includes('copy')) C.copy = { name, both: true }; if (need.includes('photo')) C.photo = { face: p.face }; if (need.includes('stamp')) C.stamp = { used: false }; if (need.includes('form')) C.form = { name };
    let fault = null, why = 'fine', gift = false;
    if (J.plan[n]) {
      const l = need.slice(1).map((k) => [k, 'missing']); if (C.photo) l.push(['photo', 'face'], ['photo', 'face']); if (day > 1) { for (const k of ['copy', 'form']) if (C[k]) l.push([k, 'name'], [k, 'name']); l.push(['id', 'old'], ['id', 'old']); } if (day > 2) { if (C.stamp) l.push(['stamp', 'used'], ['stamp', 'used']); if (C.copy) l.push(['copy', 'side'], ['copy', 'side']); }
      [fault, why] = any(l); const other = () => { let q; do q = any(LAST); while (q === last); return [0, 1].map((i) => `${first[i]} ${q[i]}`); };
      if (why === 'missing') { delete C[fault]; gift = p.voice === 'crowd-mother' && !J.gift; if (gift) J.gift = true; } else if (why === 'face') C.photo.face = any(people.filter((q) => q !== p)).face; else if (why === 'name') C[fault].name = other(); else if (why === 'old') C.id.until = year - 1 - Math.floor(Math.random() * 3); else if (why === 'used') C.stamp.used = true; else if (why === 'side') C.copy.both = false;
    }
    return { n, p, what, need, cards: C, fault, why, gift, left: 1, slow: false };
  }
  const say = (id, name) => { const q = W[id]; if (!q) return; U.say.textContent = ''; U.say.dataset.asis = ''; el('span', U.say, lang.ar ? q.ar : `${q.ar}`).dir = 'auto'; if (!lang.ar) el('small', U.say, q.en); voice.react(q.line.who, q.line.id, null); clearTimeout(U.say.t); U.say.t = setTimeout(() => { if (U) U.say.textContent = ''; }, 4200); };

  /* ---------- the desk on the screen ---------- */
  function build() {
    const root = el('div', document.body); root.id = 'clerk'; root.dataset.asis = ''; const s = el('div', root, undefined, 'say'), d = el('div', root, undefined, 'desk'), top = el('div', d, undefined, 'top'); U = { root, say: s, who: el('b', top), line: el('div', top, undefined, 'line'), hearts: el('i', top), money: el('span', top), quit: el('button', top, two(['Leave the window', 'اترك الشباك']), 'quit'), need: el('div', d, undefined, 'need'), cards: el('div', d, undefined, 'cards'), do: el('div', d, undefined, 'do') }; U.bar = el('u', U.line); U.quit.onclick = () => stop();
    U.ok = el('button', U.do); U.no = el('button', U.do); el('kbd', U.ok, 'S'); U.ok.append(two(['Stamp it', 'اختمها'])); el('kbd', U.no, 'X'); U.no.append(two(['Something is wrong', 'في إشي غلط'])); U.ok.onclick = () => judge(null); U.no.onclick = () => pick(!J?.pick); ready(false); score();
  }
  const ready = (v) => { U.ok.disabled = U.no.disabled = !v; J.ready = v; if (!v) pick(false); };
  const score = () => { U.hearts.textContent = '●'.repeat(3 - J.bad) + '○'.repeat(J.bad); U.hearts.title = two(['Mistakes you may still make', 'كم غلطة ضايلة']); U.money.textContent = `${J.won.toFixed(2).replace('.00', '')} ${two(['JD', 'دينار'])}`; U.who.textContent = J.now ? `${two(WHAT[J.now.what])} · ${J.now.n + 1}/${MANY}` : two(['Window 3', 'شباك ٣']); };
  function pick(v) { if (!J || !U) return; J.pick = v && J.ready; U.root.classList.toggle('pick', J.pick); U.no.lastChild.textContent = J.pick ? two(['What is wrong? Tap it', 'شو الغلط؟ اضغط عليه']) : two(['Something is wrong', 'في إشي غلط']); }
  function show() {
    const V = J.now, C = V.cards; U.need.textContent = ''; el('span', U.need, two(['This needs:', 'بدها:'])); U.chips = {}; for (const k of V.need) { const b = (U.chips[k] = el('button', U.need, two(PIECE[k]))); b.type = 'button'; b.onclick = () => J.pick && judge(k); }
    U.cards.textContent = ''; U.card = {}; Object.keys(C).forEach((k, i) => { const q = C[k], b = (U.card[k] = el('button', U.cards, undefined, 'card ' + k)); b.type = 'button'; b.style.animationDelay = `${i * 0.09}s`; b.onclick = () => J.pick && judge(k); el('h5', b, two(PIECE[k]));
      if (k === 'id') { el('img', b).src = q.face; el('strong', b, two(q.name)); el('span', b, `${two(['Valid until', 'صالحة لحد'])} ${q.until}`); } else if (k === 'copy') { el('strong', b, two(q.name)); el('span', b, two(['ID card', 'بطاقة هوية'])); el('span', b, q.both ? two(['Front and back', 'الوجهين']) : two(['Front only', 'وجه واحد'])); } else if (k === 'photo') el('img', b).src = q.face; else if (k === 'stamp') { const m = el('div', b, undefined, 'mark' + (q.used ? ' used' : '')); m.textContent = two(['1 JD', 'دينار']); } else { el('span', b, two(['Name:', 'الاسم:'])); el('strong', b, two(q.name)); el('span', b, two(['Signed', 'التوقيع: ✓'])); } }); score();
  }

  /* ---------- stamp or send back ---------- */
  async function judge(k) {
    if (!J?.ready) return; const V = J.now, good = k === V.fault; pick(false); ready(false); const mine = J; if (k === null) { fx.stamp(); } else fx.paper();
    const right = V.fault ? U.card[V.fault] ?? U.chips[V.fault] : null, wrong = k && k !== V.fault ? U.card[k] ?? U.chips[k] : null; right?.classList.add('right'); if (V.fault && V.why === 'missing') U.chips[V.fault].classList.add('right'); wrong?.classList.add('bad');
    if (k === null && V.gift) { J.took++; say('job-ok-' + V.p.voice); hud.toast('You took the knafeh. Everybody saw it', 'bad'); J.respect -= 1; J.bad++; }
    else if (good) { J.good++; J.won += PAY; fx.good(); say((k === null ? 'job-ok-' : 'job-no-') + V.p.voice); }
    else { J.bad++; fx.bad(); const t = two(WHY[V.why]).replace('{}', two(PIECE[V.fault] ?? PIECE.id)); hud.toast(t, 'bad'); say(k === null ? 'mgr-bad' : V.fault ? 'mgr-bad' : 'job-bad-' + V.p.voice); }
    score(); await X.wait(good ? 1.9 : 3.1); if (J !== mine) return; away(V.p); J.n++; if (J.bad >= 3 || J.n >= MANY) return finish(); next();
  }
  const away = (p) => X.folk.send(p, [[Q.a + (Math.random() < 0.5 ? -1.6 : 1.4), -23.6], [-0.85, -20.8], [-0.85, -12]], () => { p.gone = p.off = true; });
  function next() {
    const V = (J.now = deal(J.n)), p = V.p, mine = J; U.cards.textContent = ''; U.need.textContent = ''; score(); p.gone = p.off = false; p.a = Q.a + 1.9; p.b = -21.6; p.y = undefined; p.yaw = Math.PI; p.v = 1.35;
    X.folk.send(p, [[Q.a + 0.05, Q.b + 0.15]], () => { if (J !== mine || J.now !== V) return; p.says = 3; say(V.gift ? 'job-gift-crowd-mother' : 'job-hi-' + p.voice); show(); setTimeout(() => { if (J === mine && J.now === V) ready(true); }, 450); }, Math.PI);
  }

  /* ---------- the day ---------- */
  async function begin() {
    if (J || desk.who || w.jail?.inside || !X.ready) return; X.busy = true; const d = document.getElementById('dark'); d.className = 'on'; hud.unbanner(); desk.take('window', stop); X.hide(); document.activeElement?.blur?.();
    const plan = Array.from({ length: MANY }, (_, i) => i < 4); plan.sort(() => Math.random() - 0.5); J = { day: days() + 1, n: 0, good: 0, bad: 0, won: 0, took: 0, respect: 0, plan, now: null, ready: false, pick: false };
    await X.wait(0.6); await crew(); const Y = X.geo.civil.Y, [x, z] = toWorld(-17.9, -2.6); J.from = [w.pos.x, w.pos.z]; J.hold = { x, y: Y, z, face: YAW + Math.PI }; w.hold = J.hold; X.cast.clerk3.gone = X.cast.clerk3.off = true;
    const c = toWorld(Q.a + 0.1, COUNTER - 1.35), g = toWorld(Q.a + 0.02, Q.b + 0.15); seen = () => { w.me.visible = false; const low = innerHeight > innerWidth ? 0.34 : 0.3; w.cam.position.set(c[0], Y + 1.62, c[1]); w.cam.lookAt(g[0], Y + 1.5 - low, g[1]); }; if (!hooked) { hooked = true; w.pose.push(() => seen?.()); } w.fly(true); document.body.classList.add('clerking'); build(); d.className = ''; await X.wait(0.5); if (!J) return;
    const k = J.day, rule = k === 1 ? ['Look at what they need. Is everything there? Is it the same person in the photo? Then stamp it. If not: press "Something is wrong" and tap what is wrong.', 'شوف شو لازم. كله موجود؟ والصورة لنفس الشخص؟ اختمها. إذا لأ: اضغط "في إشي غلط" واضغط على الغلط.'] : k === 2 ? ['New today: look at the names, and at the year on the ID.', 'الجديد اليوم: انتبه على الأسماء، وعلى سنة الهوية.'] : ['New today: used stamps, and copies of one side only.', 'الجديد اليوم: طوابع مستعملة، وصور وجه واحد بس.'];
    hud.say({ name: two([`Window 3, day ${k}`, `شباك ٣، يوم ${k}`]), text: rule[0], ar: lang.ar ? rule[1] : undefined, answers: [[{ en: 'Next, please!', ar: 'اللي بعده!' }, () => { hud.quiet(); J && next(); }]] });
  }
  function tick(dt) { if (!J?.now || !J.ready) return; const V = J.now, s = Math.max(17, 34 - J.day * 3); V.left -= dt / s; U.bar.style.width = `${Math.max(0, V.left) * 100}%`; U.bar.style.background = V.left < 0.3 ? '#ff4b3e' : '#57d08b'; if (V.left < 0.3 && !V.slow) { V.slow = true; say('job-slow-' + V.p.voice); } if (V.left <= 0) { J.bad++; J.slow = (J.slow ?? 0) + 1; fx.bad(); hud.toast('Too slow. The line is angry', 'bad'); V.left = 0.55; V.slow = false; score(); if (J.bad >= 3) { ready(false); away(V.p); finish(); } } }
  function clean() { const j = J; J = null; if (!j) return; U?.root.remove(); U = null; seen = null; w.fly(false); w.me.visible = true; if (w.hold === j.hold) w.hold = null; for (const p of people) { p.gone = p.off = true; p.way = []; p.then = null; } X.cast.clerk3.gone = X.cast.clerk3.off = false; document.body.classList.remove('clerking'); desk.free('window'); X.busy = false; hud.quiet(); const [x, z] = toWorld(Q.a, Q.b + 0.5); w.place(x, z, YAW + Math.PI); w.look(YAW + Math.PI + 0.5, 0.12, 3.2); hud.goal('Rainbow Street', 'Pick a mission'); return j; }
  function stop() { const j = clean(); if (j?.won) wallet.earn(j.won, 'Window 3'); }
  async function finish() {
    const out = J.bad >= 3, mine = J; ready(false); J.now = null; say(out ? 'mgr-out' : 'mgr-good'); await X.wait(2.4); if (J !== mine) return; const j = clean(), bonus = !j.bad ? BONUS : 0; if (j.won + bonus) wallet.earn(j.won + bonus, 'Window 3'); const s = (story.state.work ??= { days: 0, best: 0 }); if (!out) s.days++; s.best = Math.max(s.best, j.good); story.save(); const r = (!out && j.bad < 2 ? 1 : 0) + j.respect; if (r) w.honour?.(r);
    hud.banner(out ? 'The manager sent you to drink tea' : `Day ${j.day} at window 3 is over`, [`${j.good} of ${MANY} papers right`, `You earned ${j.won + bonus} JD${bonus ? ', with 5 JD for no mistakes' : ''}`], [[out ? 'Try again' : 'Another day', () => { hud.unbanner(); begin(); }], ['That is enough', hud.unbanner]], out);
  }
  addEventListener('keydown', (e) => { if (!J || document.body.classList.contains('talking') || document.body.classList.contains('menu')) return; if (e.code === 'KeyS' || e.code === 'KeyX' || e.code === 'KeyP' || /^(Digit|Arrow|Key[WADETMFC])/.test(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat && J.ready) { if (e.code === 'KeyS') judge(null); if (e.code === 'KeyX') pick(!J.pick); } } }, true);
  return { begin, stop, tick, judge: (k) => judge(k), get J() { return J; }, get on() { return !!J; } };
}
