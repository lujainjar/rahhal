// Things that happen by chance while you wait in the Civil Status office. One after the other, never during a mission or a job.
//   world.civilPlace.happen('cut' | 'row' | 'baby' | 'wedding')   for tests
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { WINDOWS } from './plan.js';

export function makeHappen(X) {
  const { w, cv, fx, tell } = X, cast = {}; let next = 35, now = null, i = Math.floor(Math.random() * 4); const LIST = ['baby', 'cut', 'row', 'wedding'];
  const actor = async (k, model, o) => { let p = cast[k]; if (!p) { p = cast[k] = await X.folk.add(model, { ...o, a: 0.5, b: 1.5, yaw: Math.PI }); p.still = true; } p.gone = false; p.way = []; p.then = null; p.says = 0; return p; }, away = (p) => X.folk.send(p, [[p.a > 0 ? 0.85 : -0.85, -20.6], [-0.85, -9.3], [-0.45, -3.6], [-0.45, 2], [-7, 3.9], [-13, 8]], () => { p.gone = true; });
  const put = (p, a, b, yaw) => { p.a = a; p.b = b; p.yaw = p.home = yaw; p.want = yaw; p.y = undefined; };
  const say = (p, name, id, s = 3) => { p.says = s; X.mutter(name, id, p); }, here = () => X.geo.civil.me && !X.geo.civil.room && X.free(), clap = () => w.alive?.fx?.clap();
  const DO = {
    // the lights go out, the fans stop, and everybody groans
    async cut() { cv.cut = true; fx.down(); hud.toast('The power is gone'); await X.wait(0.9); X.mutter('A man', 'cut-1'); await X.wait(3.4); X.mutter('Information', null, null, ['خمس دقايق.', 'Five minutes.']); await X.wait(8); cv.cut = false; fx.chime(); await X.wait(0.6); X.mutter('A woman', 'cut-2'); clap(); },
    // two men and one number. You may help, or just enjoy it
    async row() {
      const a = await actor('m1', 'omar-student', { shirt: '#c9a04a', pants: '#26303a', title: 'A man' }), b = await actor('m2', 'abu-samer-bus-driver', { shirt: '#3c4a3a', pants: '#23262a', title: 'A man' }); put(a, 1.4, -7.1, Math.PI / 2); put(b, 2.55, -7.1, -Math.PI / 2); let done = null;
      fx.bad(); say(a, 'A man', 'row-1'); await X.wait(2.3); say(b, 'The other man', 'row-2'); await X.wait(3); if (!here()) return [a, b].forEach((p) => (p.gone = true)); say(a, 'A man', 'row-3'); await X.wait(2.6);
      const offer = { a: 2, b: -7.9, r: 2.1, label: 'Help the two men', press: () => hud.say({ name: 'Two men', text: 'They both look at you. Who is right?', answers: [[{ en: 'There are two free windows', ar: 'في شباكين فاضيين' }, () => { hud.quiet(); done = 'good'; }], [{ en: 'The one who is louder', ar: 'اللي صوته أعلى' }, () => { hud.quiet(); done = 'bad'; }]] }) }; X.offers.push(offer);
      for (let t = 0; t < 16 && !done && here(); t += 0.25) { await X.wait(0.25); if (Math.floor(t * 2) % 5 === 0) (Math.floor(t) % 2 ? a : b).says = 1.4; } X.offers.splice(X.offers.indexOf(offer), 1); if (done === 'good') w.honour?.(1); else if (done === 'bad') hud.toast('Now everybody is loud', 'bad');
      say(b, 'The other man', 'row-4'); await X.wait(3); say(a, 'A man', 'row-5'); await X.wait(2.6); clap(); away(a); await X.wait(0.9); away(b);
    },
    // a boy is born, and nobody has a name for him yet
    async baby() {
      const q = WINDOWS[1], a = await actor('m2', 'abu-samer-bus-driver', { shirt: '#3c4a3a', pants: '#23262a', title: 'A father' }), b = await actor('f1', 'dana', { shirt: '#a84f5f', pants: '#2e3c49', title: 'A mother' }); put(a, q.a - 0.45, q.b + 0.5, 0.5); put(b, q.a + 0.5, q.b + 0.5, -0.3); let name = null; fx.baby(0.9); say(a, 'A father', 'baby-1', 5); hud.toast('Window 2 needs a name for a baby'); const ask = (n, ar) => [{ en: n, ar }, () => { hud.quiet(); name = [n, ar]; }];
      const offer = { a: q.a, b: q.b + 1.2, r: 2.3, label: 'Give the baby a name', press: () => tell(a, 'baby-1', [['Saleem', 'سليم', () => (name = ['Saleem', 'سليم'])], ['Zaid', 'زيد', () => (name = ['Zaid', 'زيد'])], ['Number 52', 'رقم اتنين وخمسين', () => (name = ['Number 52', 'رقم ٥٢'])]], 'A father') }; X.offers.push(offer);
      for (let t = 0; t < 30 && !name && here(); t += 0.25) await X.wait(0.25); X.offers.splice(X.offers.indexOf(offer), 1); const mine = !!name; name ??= ['Khaled', 'خالد']; await X.wait(0.5); fx.stamp(); hud.toast(lang.ar ? `أهلاً ${name[1]}!` : `Welcome, ${name[0]}!`, 'good'); say(b, 'A mother', 'baby-2'); await X.wait(1.2); clap(); fx.joy(); if (mine) w.honour?.(1); await X.wait(3.5); away(a); await X.wait(0.8); away(b);
    },
    // a couple signs, and the whole line gets sweets
    async wedding() {
      const q = WINDOWS[1], a = await actor('m2', 'abu-samer-bus-driver', { shirt: '#3c4a3a', pants: '#23262a', title: 'A man' }), b = await actor('f2', 'leen-student', { shirt: '#f4f1ea', pants: '#e9e4d8', title: 'A bride' }); put(a, q.a - 0.45, q.b + 0.6, 0.15); put(b, q.a + 0.45, q.b + 0.6, -0.15); fx.stamp(); await X.wait(0.5); fx.stamp(); await X.wait(0.6); say(a, 'The groom', 'wed-1', 4); fx.joy(); await X.wait(0.8); clap(); let had = false;
      const offer = { a: q.a, b: q.b + 1.4, r: 2.4, label: 'Congratulations! Take a sweet', press: () => { had = true; X.offers.splice(X.offers.indexOf(offer), 1); fx.good(); hud.toast('Baklava with pistachio. Alf mabrouk!', 'good'); say(b, 'The bride', 'wed-2'); w.honour?.(1); } }; X.offers.push(offer);
      for (let t = 0; t < 22 && !had && here(); t += 0.25) await X.wait(0.25); if (!had) { X.offers.splice(X.offers.indexOf(offer), 1); say(b, 'The bride', 'wed-2'); } await X.wait(2.5); clap(); fx.joy(); away(a); await X.wait(0.5); away(b);
    },
  };
  async function run(k) { if (now) return false; now = k; try { await DO[k](); } catch (e) { console.warn('civil', k, e); } finally { now = null; cv.cut = false; next = 55 + Math.random() * 40; } return true; }
  return {
    run, get now() { return now; }, cast,
    update(dt) { if (now || !here() || document.body.classList.contains('talking')) return; if ((next -= dt) < 0) run(LIST[i++ % LIST.length]); },
  };
}
