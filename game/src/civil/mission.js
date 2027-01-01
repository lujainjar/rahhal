// "Abu Saleem's papers": Um Khaled says the key is not enough, and you go to the Civil Status office before it closes. Reads from top to bottom.
// Words: content/papers-lines.json. Every mistake costs respect or time; only the closing time can end it, and then you try again from the door.
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { desk } from '../game/desk.js';
import { wallet } from '../game/wallet.js';
import { story } from '../story/state.js';
import { inbox } from '../story/inbox.js';
import { booth, idCard, makeId } from './photo.js';
import { YAW, toWorld } from './plan.js';

export const PAPERS = "Abu Saleem's papers";
const A = (en, ar) => ({ en, ar }), OPENS = 12 * 60 + 40, CLOSES = 15 * 60 + 30, LONG = 330; // LONG: seconds you have in the hall, talks not counted
const PIECE = { copy: 'Copy', stamp: 'Stamp', photo: 'Photo', form: 'Form', sign: 'Signature' };

export function makePapers(w, game) {
  let on = false, view = null, hooked = false;
  async function tell(k) {
    const P = w.civilPlace, { until, goal } = k, S = { points: 4, blink: false, have: new Set(), need: [], line: 'wait', late: 0, tourist: null, shot: null, friends: 0 };
    const give = (n) => { S.points = Math.max(0, Math.min(15, S.points + n)); if (n) { hud.toast(`${n > 0 ? '+' : '−'}${Math.abs(n)} respect`, n > 0 ? 'good' : 'bad'); n > 0 ? P.fx.good() : P.fx.bad(); } };
    const pay = (n, why) => { if (wallet.jd >= n) wallet.pay(n, why); else { hud.toast(`${why}: pay next time, God willing`); } };
    if (!hooked) { hooked = true; w.pose.push(() => view?.()); } const look = (a, b, y, c, d, e) => { const [x, z] = toWorld(a, b), [p, q] = toWorld(c, d), Y = w.city.geo.civil.Y; view = () => { w.me.visible = true; w.cam.position.set(x, Y + y, z); w.cam.lookAt(p, Y + e, q); }; w.fly(true); }, back = () => { if (view) { view = null; w.fly(false); } };
    k.own(() => { back(); P.hook.clear(); P.busy = false; if (P.seated) P.getUp(); w.calm = false; for (const b of ['close', 'papers']) hud.bar(b, null); hud.action('open', null); P.ticket = null; manager?.remove?.(); });
    k.own(P.on((what, d) => { if (what === 'tourist') { S.tourist = d; give(d ? 1 : -1); } if (what === 'neighbour' && !S['n' + d]) { S['n' + d] = 1; S.friends++; give(1); } }));
    w.calm = true; let manager = null, clock = null;

    /* ---------- 1. Um Khaled calls ---------- */
    if (k.from < 1) {
      let up = false, next = 0; goal('Your phone is ringing'); hud.action('open', { key: 'KeyE', label: 'Answer: Um Khaled', press: () => (up = true) }); await until(() => { if (k.t > next) { next = k.t + 1.8; P.fx.ring(); navigator.vibrate?.(120); } return up; }); hud.action('open', null);
      await k.talk('pap-call', [A('But you have the key!', 'بس المفتاح معك!')]); await k.talk('pap-what', [A('Who closes at half past three?', 'مين بسكّر الساعة تلاتة ونص؟')]); await k.talk('pap-tip', [A('Yes, auntie', 'آه خالتي'), A('I ate yesterday', 'أكلت مبارح')]);
      if (k.far(P.door) > 180) {
        const n = await k.talk('pap-laith', [A('Take me there, 3 JD', 'وصّلني، تلات دنانير'), A('I will go by myself', 'بروح لحالي')]);
        if (!n) { pay(3, 'Taxi to Tabarbour'); await k.dark(async () => { if (k.inCar()) await w.drive.leave(); if (w.flying) w.setFly(false); w.setTime('day'); const [x, z] = toWorld(0.5, 8.4); await k.load(x, z); await w.go(x, z, YAW + Math.PI); }); }
      }
      if (w.time.name === 'night') w.setTime('day'); if (k.far(P.door) > 40) await k.go(P.door, 'Go to the Civil Status office in Tabarbour', { r: 22 });
      k.mark(1);
    } else { w.setTime('day'); if (k.far(P.door) > 60) { const [x, z] = toWorld(0.5, 8.4); await k.dark(async () => { if (k.inCar()) await w.drive.leave(); await w.go(x, z, YAW + Math.PI); }); } }
    w.setTime('day'); goal('The Civil Status office', P.door); await until(() => P.ready);

    /* ---------- what every step needs ---------- */
    // go to one of these places and do the thing there: [[place, label]]. Gives back which one
    const at = async (text, list, also = null, place = null) => {
      let hit = null, aim = null; const spot = (id) => (/^window/.test(id) ? P.window(+id.slice(6)) : P.spots[id]); for (const [id, label, quiet] of list) P.hook.set(id, { label, press: () => (hit = id) });
      const show = () => { const l = list.filter((q) => !q[2]).map((q) => [k.far(spot(q[0])), q[0]]).sort((p, q) => p[0] - q[0])[0]; if (l && (!aim || (l[1] !== aim && l[0] < k.far(spot(aim)) - 3))) { aim = l[1]; goal(typeof text === 'function' ? text(aim) : text, spot(aim), 0.8); } else if (!l && !aim) { aim = 'place'; goal(typeof text === 'function' ? text() : text, place, 0.8); } };
      try { await until(() => { show(); return hit || also?.(); }); } finally { for (const [id] of list) P.hook.delete(id); k.show(null); } return hit;
    };
    const c = P.cast, say = async (id, answers, p) => { const q = p && { x: p.x, z: p.z, title: p.title, seated: true, rest: 'idle' }; if (p) p.says = 9; goal(''); const n = await k.talk(id, answers.length ? answers : ['Continue'], q); if (p) p.says = 0; return n; };
    const papers = () => { const n = S.need.filter((q) => S.have.has(q)).length; hud.bar('papers', S.need.length ? `Papers ${n}/${S.need.length}: ${S.need.map((q) => (S.have.has(q) ? '✓' : '✗')).join(' ')}` : null, S.need.length ? (n / S.need.length) * 100 : null, '#57d08b'); };
    const late = (s, why) => { S.late += s; hud.toast(`${why}. ${Math.round((s / LONG) * (CLOSES - OPENS))} minutes gone`, 'bad'); };
    const voice = (title) => ({ x: w.pos.x, z: w.pos.z, title }), heard = async (id, answers, title) => { goal(''); hud.quiet(); return k.talk(id, answers, { ...voice(title), seated: true, x: w.pos.x + Math.sin(w.face), z: w.pos.z + Math.cos(w.face) }); };
    let used = 0; k.rule((dt) => { if (clock === null) return; if (!document.body.classList.contains('talking') && !view) used += dt; const left = 1 - (used + S.late) / LONG, t = Math.min(CLOSES, OPENS + (1 - left) * (CLOSES - OPENS)), h = ((Math.floor(t / 60) + 11) % 12) + 1, m = String(Math.floor(t % 60)).padStart(2, '0'); hud.bar('close', `It is ${h}:${m}. They close at 3:30`, Math.max(0, left * 100), left < 0.2 ? '#ff4b3e' : '#ffc44d'); return left <= 0 ? 'They closed. Come back tomorrow' : null; });
    const boss = async () => { if (!manager) { const [a, b] = [-18.35, -17.75]; manager = await P.folk.add('faris-cashier', { a, b, yaw: 0, shirt: '#2b3240', pants: '#1f242c', title: 'The manager' }); const m = manager; m.remove = () => { m.gone = true; m.root.visible = false; }; } manager.gone = false; return manager; };

    /* ---------- 2. the guard, the number, the line ---------- */
    await at('Go in and talk to the guard', [['guard', 'Talk to the guard']]); if (!(await say('pap-guard', [A("For my grandfather's papers. Abu Saleem", 'على أوراق جدّي. أبو سليم'), A('To the beach', 'على البحر')], c.guard))) give(1); await say('pap-guard2', [], c.guard); clock = 0;
    await at('Take a number from the machine', [['machine', 'Take a number: family record']]); P.take('family', 4); let served = false, asked = false; const win = 'window3';
    while (!served) {
      const t = { called: P.ticket.called }, hit = await at(() => (P.ticket?.called ? 'Your number! Go to window 3' : 'Sit down and wait for your number. Or find a faster way'), [[win, t?.called ? 'Your turn: window 3' : 'Only one question... (cut the line)', !t?.called], ...(t?.called || asked ? [] : [['manager', 'Knock: use your wasta', true]])], () => !t.called && P.ticket.called, [c.auntie.x, c.auntie.z]);
      if (hit === null) { if (P.seated) P.getUp(); continue; }
      if (hit === win && t.called) { served = true; give(S.line === 'wait' ? 2 : 0); }
      else if (hit === win) { P.fx.bad(); if (await heard('pap-cut', [A('Sorry! I will wait', 'آسف! بستنّى'), A('Only one question!', 'بس سؤال واحد!')], 'Everybody')) { give(-2); S.line = 'cut'; await say('pap-cut2', [A("Abu Saleem's papers, please", 'أوراق أبو سليم، لو سمحتِ')], c.clerk3); served = true; } }
      else { asked = true; const m = await boss(); if (!(await say('pap-wasta', [A('Um Khaled, from Rainbow Street', 'أم خالد، من شارع الرينبو'), A('Nobody. I will wait', 'ولا حدا. بستنّى')], m))) { if (game.wasta() >= 8) { await say('pap-wasta-yes', [], m); give(-1); S.line = 'wasta'; served = true; const q = P.ticket; if (q) q.called = true; await at('Go to window 3, they are waiting for you', [[win, 'Window 3: the manager sent me']]); } else { await say('pap-wasta-no', [], m); late(25, 'Your wasta is too small'); } } m.gone = true; m.root.visible = false; }
    }

    /* ---------- 3. four papers ---------- */
    await say('pap-w1', [A('Here is my passport', 'تفضلي، جوازي'), A('Is this a trick question?', 'هاد سؤال فخ؟')], c.clerk3); await say('pap-w2', [A('All of that?', 'كل هاد؟')], c.clerk3); P.fx.paper(); S.need = ['copy', 'stamp', 'photo', 'form']; papers();
    const TEXT = { copy: 'Copy your passport at the copy corner', window8: 'Buy a stamp at window 8', photo: 'Have your photo taken in the booth', form: 'The man outside fills in forms. Or ask at the desk', desk: 'The man outside fills in forms. Or ask at the desk' };
    while (S.need.some((q) => !S.have.has(q))) {
      const open = (q) => !S.have.has(q), hit = await at((id) => TEXT[id], [...(open('copy') ? [['copy', 'Copy my passport']] : []), ...(open('stamp') ? [['window8', 'Buy a stamp, 1 JD']] : []), ...(open('photo') ? [['photo', 'Have my photo taken, 2 JD']] : []), ...(open('form') ? [['form', 'Fill in my form, 1 JD'], ['desk', 'Fill in the form myself', true]] : [])]);
      if (hit === 'copy') { if (await say('pap-copy', [A('Both sides', 'الوجهين'), A('One side', 'وجه واحد')], c.copy)) { await say('pap-copy-one', [A('You know best', 'إنت أدرى')], c.copy); pay(0.5, 'Two copies'); } else { give(1); pay(0.25, 'A copy'); } P.fx.machine(); S.have.add('copy'); }
      else if (hit === 'window8') { await say('pap-stamp', [A('Exactly one dinar!', 'دينار بالزبط!'), A('I have a fifty...', 'معي خمسين...')], c.clerk8); pay(1, 'A stamp'); P.fx.stamp(); S.have.add('stamp'); }
      else if (hit === 'photo') { pay(2, 'ID photo'); P.busy = true; S.shot = await booth(w, { until, fx: P.fx }); P.busy = false; S.blink = S.shot.blink; hud.toast(S.blink ? 'You blinked. That is your photo now' : 'Your eyes are open! Frame it', S.blink ? 'bad' : 'good'); give(S.blink ? 0 : 1); S.have.add('photo'); }
      else if (hit === 'form') { await say('pap-form', [A('Write: my grandfather', 'اكتب: جدّي'), A('You write beautifully', 'خطّك حلو')], c.form); pay(1, 'The form'); P.fx.paper(); S.have.add('form'); }
      else if (hit === 'desk') { await say('pap-self', [A('Who has a blue pen?', 'مين معه قلم أزرق؟')], c.desk); late(35, 'You wrote it three times'); S.have.add('form'); }
      papers();
    }

    /* ---------- 4. one is always missing ---------- */
    await at('You have everything! Back to window 3', [[win, 'Window 3: I have everything']]); await say('pap-sign', [A('You did not say that!', 'ما حكيتيلي!'), A('Of course. One is always missing', 'طبعاً. دايماً في وحدة ناقصة')], c.clerk3); S.need.push('sign'); papers();
    await at("Get the manager's signature", [['manager', 'Knock at the door']]); { const m = await boss(); if (await say('pap-tea', [A('Sahtain! Take your time', 'صحتين! على مهلك'), A('They close in ten minutes!', 'رح يسكّروا بعد عشر دقايق!')], m)) { await say('pap-tea-no', [], m); give(-1); late(30, 'He finished his tea'); } else { await say('pap-tea-yes', [], m); give(2); } P.fx.paper(); S.have.add('sign'); papers(); }

    /* ---------- 5. the old record ---------- */
    await at('Back to window 3. Run!', [[win, 'Window 3: everything, really']]); clock = null; hud.bar('close', null); if (manager) { manager.gone = true; manager.root.visible = false; }
    for (let i = 0; i < 5; i++) { P.fx.stamp(); await k.wait(0.42); } hud.bar('papers', null); await k.wait(0.5); if (w.sound) w.sound.place = null;
    const near3 = (d = 0) => { const q = c.clerk3; q.says = 30; look(q.a + 1.15 - d, q.b + 2.15 - d, 1.5, q.a + 0.1, q.b, 1.42); }; near3(); await heard('pap-book1', [A('You knew him?', 'كنتِ تعرفيه؟')], 'The clerk'); const [hx, hz] = [P.HIS.a, P.HIS.b]; w.setTime('gold');
    look(hx - 1.7, hz - 3.1, 1.5, hx, hz, 0.75); await k.wait(0.6); await heard('pap-book2', [A('...', '...')], 'The clerk'); look(hx + 1.1, hz - 1.9, 1.15, hx, hz, 0.7); await heard('pap-book3', [A('I did not know', 'ما كنت أعرف')], 'The clerk'); near3(0.15); P.fx.paper(); await k.wait(0.9);
    await heard('pap-book4', [A('Mine?', 'اسمي أنا؟')], 'The clerk'); near3(0.3); await k.wait(0.7); await heard('pap-book5', [A('I came, grandfather', 'إجيت يا جدّي')], 'The clerk'); await k.wait(0.6); hud.toast("You have the death certificate and the family record", 'good'); give(2); await heard('pap-book6', [A('An ID?', 'هوية؟')], 'The clerk'); c.clerk3.says = 0; back(); w.setTime('day');

    /* ---------- 6. your own card ---------- */
    await at('Go to window 4 for your ID', [['window4', 'Window 4: my ID']]); await say(S.blink ? 'pap-id-blink' : 'pap-id-open', [S.blink ? A('Ten years?!', 'عشر سنين؟!') : A('I practised', 'تدرّبت')], c.clerk4); for (let i = 0; i < 2; i++) { P.fx.stamp(); await k.wait(0.45); } await say('pap-id', [A('Thank you', 'شكراً')], c.clerk4);
    story.state.id = makeId(S.shot); story.save(); P.fx.good(); hud.toast('New on your phone: My ID', 'good');
    goal('Go out', P.door); await until(() => !w.city.geo.civil.me && k.far(P.door) < 9); k.show(null); P.fx.ring(); await k.wait(1); await k.talk('pap-end', [A('Coming, auntie', 'جاي خالتي'), A('I am full!', 'شبعان!')]);
    const f = w.face, t1 = k.t; await until(() => { const q = (k.t - t1) / 3; w.look(f + 0.4 + q * 1.4, 0.1 + q * 0.1, 3 + q * 3); return q >= 1; }); return S;
  }
  async function result(S) {
    const pc = Math.round((S.points / 15) * 100), rank = game.ranks.find((r) => S.points >= r[0])[1], rows = [['The line', { wait: 'You waited like a local', cut: 'You cut it. They remember', wasta: 'Um Khaled did it' }[S.line]], ['Your photo', S.blink ? 'Eyes closed. Ten years' : 'Eyes open. A miracle'], ['The lost tourist', S.tourist === null ? 'Still at number 412' : S.tourist ? 'You sent him to the right place' : 'He is at window 7 now'], ['People you met on the bench', String(S.friends)]];
    hud.banner(`${pc}% local`, [PAPERS, rank], [['Show my ID', () => { hud.unbanner(); w.phone?.open('id'); }], ['Keep walking', hud.unbanner]]); const b = document.getElementById('banner'), i = document.createElement('img'), t = document.createElement('dl'); i.alt = 'Your ID'; i.style.cssText = 'width:min(300px,70vw,38vh);border-radius:12px;margin:10px auto;display:block;box-shadow:0 8px 30px #0008'; t.className = 'score'; for (const [x, y] of rows) { const r = document.createElement('div'), p = document.createElement('dt'), q = document.createElement('dd'); p.textContent = x; q.textContent = y; r.append(p, q); t.append(r); } b.insertBefore(i, b.lastElementChild); b.insertBefore(t, b.lastElementChild); i.src = await idCard(story.state.id);
  }
  async function begin(from = 0) {
    if (w.jail?.inside) return hud.toast('Not from jail. Get out first', 'bad'); if (!w.gang || !w.civilPlace) return; const kit = w.gang.kit; let out = null; hud.unbanner(); kit.stop(); desk.take('papers', stop); on = true; w.mission = PAPERS; game.list();
    const r = await kit.run({ id: 'papers', title: PAPERS, run: async (k) => { out = await tell(k); } }, from); if (r.how === 'stopped' && !on) return; on = false; w.mission = null; desk.free('papers');
    if (r.how === 'done') { game.done(out.points); game.idle(); result(out); } else { game.idle(); if (r.how === 'failed') hud.banner('Mission failed', [r.why], [['Try again', () => begin(r.from)], ['Leave it', hud.unbanner]], true); }
  }
  function stop() { if (!on) return; on = false; w.mission = null; w.gang.kit.stop(); desk.free('papers'); game.idle(); }
  return { get on() { return on; }, begin: () => begin(0), stop };
}
