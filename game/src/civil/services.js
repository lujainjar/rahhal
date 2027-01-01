// What you can really get done in the Civil Status office without a mission: a birth paper, a family book, a new ID, a passport.
// A number from the machine, the papers that this window asks for, a stamp. The result is on your phone (docs.js). The yellow path shows the next place.
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { tr } from '../ui/lang.js';
import { desk } from '../game/desk.js';
import { wallet } from '../game/wallet.js';
import { story } from '../story/state.js';
import { makeId } from './photo.js';
import { WINDOWS } from './plan.js';
import { W } from './words.js';

export const NEED = { birth: ['copy', 'form'], family: ['copy', 'stamp'], id: ['photo', 'stamp'], passport: ['copy', 'photo', 'stamp', 'form'] }, FEE = { birth: 1, family: 2, id: 2, passport: 5 };
const NAME = { birth: 'Birth paper', family: 'Family book', id: 'New ID', passport: 'Passport' }, PIECE = { copy: 'Copy', photo: 'Photo', stamp: 'Stamp', form: 'Form' }, WHERE = { copy: 'Get a copy at the copy corner', photo: 'Have your photo taken in the booth', stamp: 'Buy a stamp at window 8', form: 'The man outside fills in forms' };
const TURN = ['الدور لو سمحت. الماكينة عند الباب.', 'Your number, please. The machine is by the door.'], WAIT = ['لسّا ما إجا دورك. تفضل ارتاح.', 'It is not your turn yet. Please sit down.'];

export function makeServices(X) {
  const { fx, tell, talk } = X, have = { copy: 0, stamp: 0, form: 0, photo: null }; let E = null, shown = false, t = 0;
  const thanks = [['Thank you', 'شكراً']], docs = () => (story.state.docs ??= {}), lacks = (what) => NEED[what].filter((k) => !have[k]), free = () => !desk.who && !X.hook.size;
  const got = (k, v = null) => { have[k] = v ?? have[k] + 1; t = 0; };
  // you were called, you are at the right window
  function serve(q, c) {
    const what = q.what, go = (id, l) => tell(c, `${what}-${id}`, l, 'The clerk'), T = X.ticket; T.kept = true;
    if (!E || E.what !== what) E = { what, asked: false, skipped: !!T.skipped }; if (!E.met) { E.met = true; if (!E.skipped && X.visit.respect !== X.day()) { X.visit.respect = X.day(); X.w.honour?.(1); } }
    if (what !== 'birth' && !story.state.id) return go('noid', [["Abu Saleem's papers", 'أوراق أبو سليم', () => { X.ticket = null; hud.toast("That is a mission: Abu Saleem's papers. You find it in the menu"); }], ['I understand', 'فهمت', () => (X.ticket = null)]]);
    if (what !== 'id' && docs()[what]) return go('twice', [['You are right', 'معك حق', () => (X.ticket = null)]]);
    const l = lacks(what); if (l.length) { const first = !E.asked; E.asked = true; t = 0; return go(first ? 'ask' : 'miss', [['I am on my way', first ? (hero.id === 'woman' ? 'هيني رايحة' : 'هيني رايح') : 'حاضر'], ['I do not want it any more', 'بطّلت بدي', () => (X.ticket = null)]]); }
    go('ok', [[`Here you are, ${FEE[what]} JD`, `تفضل، ${FEE[what] === 1 ? 'دينار' : FEE[what] === 2 ? 'دينارين' : 'خمس دنانير'}`, () => finish(q, c)], ['One moment', 'لحظة']]);
  }
  async function finish(q, c) {
    const what = q.what; if (!wallet.pay(FEE[what], NAME[what])) return; X.busy = true; const shot = have.photo;
    try { for (let i = 0; i < 3; i++) { fx.stamp(); await X.wait(0.45); } } finally { X.busy = false; }
    for (const k of NEED[what]) have[k] = k === 'photo' ? null : have[k] - 1;
    if (what === 'id') story.state.id = makeId(shot); else docs()[what] = { at: Date.now(), no: 1000 + Math.floor(Math.random() * 9000), woman: hero.id === 'woman', photo: what === 'passport' ? shot.src : undefined };
    story.save(); X.ticket = null; E = null; fx.good(); tell(c, `${what}-done`, [...thanks, ['Show me', 'ورجيني', () => X.w.phone?.open('id')]], 'The clerk'); hud.toast(`New on your phone: ${NAME[what]}`, 'good');
  }
  return {
    have, got, lacks, get errand() { return E; }, stop() { E = null; },
    window(q, c) {
      if (q.what === 'pay') return tell(c, 'stamp', [['A stamp, 1 JD', 'طابع، دينار', () => { if (wallet.pay(1, 'A stamp')) { fx.stamp(); got('stamp'); } }], ['Not now', 'مش هلأ']], 'The clerk');
      const T = X.ticket, old = (k, l) => (W[`${q.what}-${k}`] ? tell(c, `${q.what}-${k}`, thanks, 'The clerk') : talk('The clerk', l[0], l[1], thanks, c));
      if (!T) return old('turn', TURN); if (q.n !== T.win) return old('wrong', TURN); if (!T.called) return old('wait', WAIT); serve(q, c);
    },
    // every moment: what is next, on the screen and as the yellow path
    tick(dt) {
      if ((t -= dt) > 0 || X.geo.civil.room) return; t = 0.4; const T = X.ticket, on = T && free(); if (on && !X.free()) return; /* in the photo booth, or between two doors */
      if (!on) { if (shown) { shown = false; hud.bar('errand', null); if (!desk.who) hud.goal('Rainbow Street', 'Pick a mission'); } if (!T) E = null; return; }
      shown = true; const what = T.what, need = NEED[what], asked = E?.asked, l = lacks(what), n = need.length - l.length, win = X.at(WINDOWS[T.win - 1]);
      hud.bar('errand', asked ? need.map((k) => `${have[k] ? '✓' : '✗'} ${tr(PIECE[k])}`).join('  ') : null, asked ? (n / need.length) * 100 : null, '#57d08b');
      if (!T.called) return hud.goal(NAME[what], T.before > 0 ? `Wait for your number. ${T.before + 1} before you` : 'You are next');
      if (!asked || !l.length) return hud.goal(NAME[what], `Go to window ${T.win}`, win);
      const place = (k) => (k === 'stamp' ? X.at(WINDOWS[7]) : X.at(X.SPOTS[k])), k = l.map((q) => [q, Math.hypot(place(q)[0] - X.w.pos.x, place(q)[1] - X.w.pos.z)]).sort((a, b) => a[1] - b[1])[0][0]; hud.goal(NAME[what], WHERE[k], place(k));
    },
  };
}
