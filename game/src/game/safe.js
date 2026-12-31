// The game must not stop, whatever a phone does to it.
//   safe.run(f, 'what')      one part of a picture: an error in it is written down, and the game goes on with the rest
//   safe.watch(renderer)     when the phone takes the picture away (webglcontextlost) the page starts again by itself, at the same step of the story
//   safe.light               true after that, or after the phone closed the page in the middle of the game: less is loaded and drawn
//   soon(promise, seconds)   waits for it, but not longer than that
//   safe.go                  true once: continue at once, without asking who you want to be
//   safe.next(place)         how often the game was cut off at this step: 1, 2, ...
//   safe.trouble             the last errors, also in localStorage.ammanTrouble
import { low } from '../city/quality.js';
const get = (s, k) => { try { return JSON.parse(s()[k] ?? 'null'); } catch { return null; } }, set = (s, k, v) => { try { v === null ? s().removeItem(k) : (s()[k] = JSON.stringify(v)); } catch {} };
const L = () => localStorage, S = () => sessionStorage, now = Date.now();
// every 4 seconds the open page writes the time; a page that is closed or left in the normal way takes it away. Still there and fresh: the phone closed it
const beat = get(L, 'ammanOpen'), killed = !!beat && now - beat.t < 90000, go = !!get(S, 'ammanGo'); set(S, 'ammanGo', null);
if (killed || go) set(L, 'ammanLight', now);
const light = low && now - (get(L, 'ammanLight') ?? 0) < 6 * 3600e3, trouble = get(L, 'ammanTrouble') ?? [], cuts = killed || go ? get(L, 'ammanCuts') ?? {} : {};
let last = '', fails = 0, gone = false;
export const safe = {
  light, killed, go, trouble, get gone() { return gone; },
  note(what, e) { const t = `${what}: ${e?.message ?? e} ${String(e?.stack ?? '').split('\n').slice(0, 3).join(' < ')}`.slice(0, 400); if (t === last) return; last = t; console.error(what, e); trouble.push([new Date().toISOString(), t]); trouble.splice(0, trouble.length - 8); set(L, 'ammanTrouble', trouble); },
  run(f, what) { try { f(); if (what === 'picture') fails = 0; } catch (e) { safe.note(what, e); if (what === 'picture' && ++fails > 90) safe.again('no picture'); } },
  next(place) { cuts.n = cuts.at === place ? (cuts.n ?? 0) + 1 : 1; cuts.at = place; set(L, 'ammanCuts', cuts); return cuts.n; },
  again(why) {
    if (gone) return; gone = true; safe.note('start again', why); const d = document.getElementById('dark'); if (d) { d.className = 'on words'; d.textContent = 'One moment. The game continues'; }
    // twice in a row in half a minute: do not go round in circles, the start screen asks
    const t = get(S, 'ammanAgain') ?? 0; set(S, 'ammanAgain', Date.now()); if (Date.now() - t > 30000) set(S, 'ammanGo', 1); setTimeout(() => location.reload(), 900);
  },
  watch(renderer) { renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); safe.again('the phone took the picture away'); }); },
};
export const soon = (p, s) => Promise.race([p, new Promise((r) => setTimeout(r, s * 1000))]);
const alive = () => { if (document.visibilityState === 'visible' && document.body?.classList.contains('ready')) set(L, 'ammanOpen', { t: Date.now() }); }; set(L, 'ammanOpen', null);
setInterval(alive, 4000); const closed = () => set(L, 'ammanOpen', null); addEventListener('pagehide', closed); document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? closed() : alive()));
if (new URLSearchParams(location.search).has('trouble')) addEventListener('load', () => { const p = document.createElement('pre'); p.style.cssText = 'position:fixed;inset:0 0 auto;z-index:99;max-height:60vh;overflow:auto;background:#000c;color:#fff;font-size:12px;white-space:pre-wrap;padding:12px;margin:0'; p.textContent = trouble.map((t) => t.join('  ')).join('\n\n') || 'No trouble written down'; p.onclick = () => p.remove(); document.body.append(p); });
