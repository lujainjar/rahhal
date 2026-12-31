// "New game" on the start screen: shown only to who has played before, and it asks first.
// The game reads its saved things while the page loads, so the page starts again and index.html clears them before anything else runs.
import { hero } from './hero.js';
import { safe } from '../game/safe.js';
import { where } from '../story/state.js';
const KEEP = ['ammanPicture', 'ammanSpeed', 'ammanLang']; // settings, not progress
const read = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } };
const played = () => { try { return !!localStorage.ammanHero; } catch { return false; } }; // written when the first character is picked
const make = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent?.append(e); return e; };

export function newGame(who) {
  if (!played()) return;
  if (safe.go) { who.classList.add('done'); hero.again(); return; } // the page started again by itself
  const title = who.querySelector('h3'), cards = title.nextElementSibling, done = Object.values(read('amman', {}).done ?? {}), gang = read('ammanGang', {}), wasta = done.reduce((a, b) => a + b, 0) + (gang.respect ?? 0), passed = done.length + Object.keys(gang.done ?? {}).length;
  title.textContent = 'Continue as';
  const row = make('div', who, '', 'newrow'), have = make('p', row, `Your game: ${read('ammanJD', 10)} JD, Wasta ${wasta}, ${passed} mission${passed === 1 ? '' : 's'} passed`), b = make('button', row, 'New game', 'solid'); b.id = 'newGame';
  const on = make('button', null, 'Continue', 'solid go'), at = where(); on.id = 'goOn'; if (at) { on.textContent = ''; make('b', on, 'Continue'); make('span', on, at); } title.before(on); title.textContent = 'Or change your character'; on.onclick = () => { who.classList.add('done'); hero.again(); };
  const ask = make('div', who); ask.id = 'askNew'; ask.hidden = true; ask.setAttribute('role', 'alertdialog'); ask.setAttribute('aria-labelledby', 'askNewT'); ask.setAttribute('aria-describedby', 'askNewP');
  make('h3', ask, 'Delete your game and start again?').id = 'askNewT';
  make('p', ask, `You lose everything: your money, Wasta, missions, story, cars, bag, phone, and how your character looks. You cannot get it back.`).id = 'askNewP';
  const line = make('div', ask, '', 'btns'), no = make('button', line, 'No, keep my game', 'solid go keep'), yes = make('button', line, 'Yes, delete it', 'solid yes');
  const show = (on) => { ask.hidden = !on; title.hidden = cards.hidden = row.hidden = document.getElementById('goOn').hidden = on; (on ? no : b).focus({ focusVisible: false }); };
  b.onclick = () => show(true); no.onclick = () => show(false); ask.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); show(false); } };
  yes.onclick = () => { yes.disabled = no.disabled = true; yes.textContent = 'Starting again'; try { localStorage.ammanNew = KEEP.join(); } catch {} try { localStorage.removeItem('intro-film'); } catch {} location.reload(); };
}
