// Who the player is: the only place that knows. The two choices are in content/heroes.json.
//   hero.id              'woman' or 'man' (for voices, texts, anything)
//   hero.now             the whole entry: { id, name, model, picture }; model is a file in public/people
//   hero.set('man')      change it, also in the middle of the game
//   hero.on((now) => {}) called after every change
//   await hero.picked    waits for the choice at the start. With ?at= or ?hero=man in the address nobody is asked
import list from '../../content/heroes.json';

const q = new URLSearchParams(location.search), read = () => { try { return localStorage.ammanHero; } catch { return null; } }, find = (id) => list.find((h) => h.id === id);
let now = find(q.get('hero')) ?? find(read()) ?? list[0], done;
const calls = [], looks = (() => { try { return JSON.parse(localStorage.ammanLooks) ?? {}; } catch { return {}; } })();
export const hero = {
  list, asks: !q.has('at') && !find(q.get('hero')), picked: new Promise((r) => (done = r)),
  get now() { return now; }, get id() { return now.id; },
  set(id) {
    const h = find(id); if (!h) return;
    const changed = h !== now; now = h; try { localStorage.ammanHero = id; } catch {}
    if (changed) for (const f of calls) f(h);
    done();
  },
  // go on with the game you had: no design window
  same: false, again() { hero.same = true; hero.set(now.id); },
  on(f) { calls.push(f); },
  // what the player changed in the design window, one set for the woman and one for the man: { key: value }
  get look() { return looks[now.id] ?? {}; },
  setLook(l) { looks[now.id] = l; try { localStorage.ammanLooks = JSON.stringify(looks); } catch {} },
};
if (!hero.asks) done();

// the picture cards, for the start and for the menu
export function heroCards(parent, after) {
  const base = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}people/`, cards = [];
  const mark = () => cards.forEach((b, i) => b.setAttribute('aria-pressed', String(list[i] === now)));
  for (const h of list) {
    const b = document.createElement('button'), p = document.createElement('img'), t = document.createElement('span');
    b.className = 'hero'; p.src = base + h.picture; p.alt = ''; p.draggable = false; t.textContent = h.name; b.append(p, t);
    b.onclick = () => { hero.set(h.id); mark(); after?.(); }; parent.append(b); cards.push(b);
  }
  mark(); hero.on(mark);
  return cards;
}
