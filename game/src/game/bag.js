// What the player carries. Kept between visits.
//   bag.add('tomato', 2)   bag.take('tomato')  -> false when there is none     bag.count('tomato')
//   bag.list               [[id, how many], ...]
//   bag.define('knife', { en, ar, price, cat })   things that content/goods.json does not have
//   bag.info(id)           { en, ar, price, cat, eat }        bag.on((id, count) => {})
//   bag.hand               id of what is in the hand, or null
import data from '../../content/goods.json';
const info = { ...data.goods }, calls = []; let have = {};
try { have = JSON.parse(localStorage.ammanBag ?? '{}') ?? {}; } catch {}
const put = (id, n) => { if (n > 0) have[id] = n; else delete have[id]; try { localStorage.ammanBag = JSON.stringify(have); } catch {} for (const f of calls) f(id, n); };
export const bag = {
  hand: null,
  get list() { return Object.entries(have).filter(([id]) => info[id]); },
  count: (id) => have[id] ?? 0,
  add(id, n = 1) { put(id, bag.count(id) + n); },
  take(id, n = 1) { if (bag.count(id) < n) return false; put(id, bag.count(id) - n); return true; },
  define(id, o) { info[id] = o; }, info: (id) => info[id],
  on(f) { calls.push(f); return () => calls.splice(calls.indexOf(f), 1); },
};
