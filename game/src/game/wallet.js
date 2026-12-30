// The player's money, in dinars. Kept between visits.
//   wallet.jd                    how much there is
//   wallet.earn(20, 'Race won')  put money in
//   wallet.pay(1.5, 'Coffee')    take money out: true, or false when there is not enough (then it says so itself)
//   wallet.on((jd) => {})        called after every change
import { hud } from '../ui/hud.js';

const read = () => { try { const n = parseFloat(localStorage.ammanJD); return Number.isFinite(n) ? n : 10; } catch { return 10; } };
const show = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
let jd = read(); const calls = [], chip = document.createElement('div');
chip.id = 'jd'; chip.title = 'Your money'; chip.innerHTML = '<b></b><span>JD</span>'; document.getElementById('wasta')?.append(chip);
const put = (n) => { jd = Math.round(n * 100) / 100; try { localStorage.ammanJD = jd; } catch {} chip.firstChild.textContent = show(jd); for (const f of calls) f(jd); };
export const wallet = {
  get jd() { return jd; },
  earn(n, why = '') { put(jd + n); hud.toast(`+${show(n)} JD${why ? ` · ${why}` : ''}`, 'good'); },
  pay(n, why = '') { if (jd < n) { hud.toast(`${why || 'This'} costs ${show(n)} JD. You have ${show(jd)}`, 'bad'); return false; } put(jd - n); hud.toast(`−${show(n)} JD${why ? ` · ${why}` : ''}`); return true; },
  on(f) { calls.push(f); return () => calls.splice(calls.indexOf(f), 1); },
};
put(jd);
