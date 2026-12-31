// The intro film. It lies over the loading screen while the city loads underneath, so it never makes anyone wait.
// The first visit gets it by itself; after that the loading screen has a button for it. Test addresses (?at, ?hero, ?x) and test scripts never do; ?film always does.
import { lang } from '../ui/lang.js';
for (const [en, ar] of [['Intro film', 'فيلم المقدمة'], ['Watch the story', 'شوف القصة'], ['Watch the intro', 'شوف المقدمة'], ['Sound off', 'بدون صوت'], ['Sound on', 'مع صوت']]) lang.learn(en, ar); // not read by a person yet
const q = new URLSearchParams(location.search), base = new URL(`${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}intro/`, document.baseURI).href;
const seen = () => { try { return localStorage.getItem('intro-film'); } catch { return null; } };
const done = () => { try { localStorage.setItem('intro-film', '1'); } catch { /* private window: it plays again next time */ } };
const load = document.getElementById('load');

const css = document.createElement('style');
css.textContent = `
#film{position:fixed;inset:0;z-index:60;background:#000;display:grid;place-items:center;transition:opacity .9s}
#film.out{opacity:0;pointer-events:none}
#film video{width:100%;height:100%;object-fit:contain;display:block}
#film .foot{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:max(14px,env(safe-area-inset-bottom)) clamp(16px,3vw,36px);color:var(--dim);font-size:15px}
#film .foot button{min-height:46px;padding:0 22px;background:var(--glass);border-radius:8px;margin-left:10px}
#film .start{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:22px;padding:24px;text-align:center;background:linear-gradient(#0005,#000b),url(${base}poster.webp) center/cover}
#film .start h2{margin:0;font:700 clamp(64px,12vw,130px)/1.1 "Aref Ruqaa",serif}
#film .start button{min-height:58px;padding:0 34px;font-size:20px;font-weight:800;color:var(--ink);background:var(--go);border-radius:10px}
#again{margin-top:16px;min-height:44px;padding:0 18px;background:var(--glass);border-radius:8px}
@media(orientation:portrait){#film video{height:auto;aspect-ratio:3/2;object-fit:cover}}`;
document.head.append(css);

const button = (text, f) => { const b = document.createElement('button'); b.textContent = text; b.onclick = f; return b; };
let open = null;

export function film({ ask = false } = {}) {
  if (open) return;
  const box = open = document.createElement('div'); box.id = 'film'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Intro film');
  const v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.src = base + (Math.min(innerWidth, innerHeight) < 600 ? 'film-small.mp4' : 'film.mp4');
  const foot = document.createElement('div'); foot.className = 'foot';
  const note = document.createElement('span'), side = document.createElement('div');
  const say = () => { note.textContent = document.getElementById('note').textContent; };
  const watch = new MutationObserver(say); watch.observe(document.getElementById('note'), { childList: true, characterData: true, subtree: true }); say();
  const mute = button('Sound off', () => { v.muted = !v.muted; mute.textContent = v.muted ? 'Sound on' : 'Sound off'; }); mute.hidden = true;
  const skip = button('Skip', () => end());
  side.append(mute, skip); foot.append(note, side); box.append(v, foot);

  // the game underneath must not hear keys or be reached with Tab while the film is up
  const keys = (e) => { e.stopImmediatePropagation(); if (e.type === 'keydown' && e.key === 'Escape') end(); };
  for (const k of ['keydown', 'keyup']) addEventListener(k, keys, true);
  load.inert = true;
  let ended = false;
  function end() {
    if (ended) return; ended = true; done();
    for (const k of ['keydown', 'keyup']) removeEventListener(k, keys, true);
    watch.disconnect(); load.inert = false; v.pause(); box.classList.add('out');
    setTimeout(() => { v.removeAttribute('src'); v.load(); box.remove(); open = null; }, 950); // stops the download too
    offer();
  }
  v.onended = end;
  // some pages that hold the game refuse a film straight from its address: then load it as data, once
  let again = false, wanted = false;
  v.onerror = async () => {
    if (ended) return; if (again) { end(); return; } again = true;
    try { const r = await fetch(v.src); if (!r.ok) throw 0; const u = URL.createObjectURL(await r.blob()); if (ended) return; v.src = u; if (wanted) play(); } catch { end(); }
  };
  // a browser gives sound only after a tap, and the film needs its sound, so then it asks for one
  const start = () => {
    const s = document.createElement('div'); s.className = 'start';
    const h = document.createElement('h2'); h.textContent = 'عمّان';
    const go = button('Watch the story', () => { s.remove(); play(); }); s.append(h, go); box.insertBefore(s, foot); go.focus({ focusVisible: false });
  };
  const play = () => { wanted = true; v.play().then(() => { mute.hidden = false; }).catch((e) => { if (e.name === 'NotAllowedError' && !ended && !box.querySelector('.start')) start(); }); }; // a film that cannot load ends in onerror
  document.body.append(box); skip.focus({ focusVisible: false });
  if (ask) start(); else play();
}

// on the loading screen: watch it again
function offer() {
  if (document.getElementById('again') || document.body.classList.contains('ready')) return;
  const b = button('Watch the intro', () => film()); b.id = 'again'; document.getElementById('note').parentElement.append(b); // beside the title, not in the language button
}

if (q.has('film')) film();
else if (!['at', 'hero', 'x'].some((k) => q.has(k))) { if (seen() || navigator.webdriver) offer(); else {
  const first = () => film({ ask: matchMedia('(prefers-reduced-motion:reduce)').matches });
  if (!lang.asks) first(); else { let once = false; lang.on(() => { if (!once) { once = true; first(); } }); } // the question about the language comes first, the film after the answer
} }
