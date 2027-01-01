// The other talks: you pick what you say, your character says it, and they answer exactly that.
// Words: content/more.json, by the id of the line that asks (or a short name for a question with no line of its own).
import MORE from '../../content/more.json';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { voice } from '../game/voice.js';
import { story } from './state.js';

export { MORE };
const woman = () => hero.id === 'woman', arOf = (l) => (woman() && l.arF) || l.ar;
// what an "only if" line looks back at
const IF = { food: () => story.state.said['ride-why'] === 1, grandpa: () => story.state.said['ride-grandpa'] !== undefined, mansaf: () => story.state.said['jo-mansaf'] !== undefined, single: () => story.state.said['ride-married'] === 0 };
const poll = (ok) => new Promise((done) => { const t = setInterval(() => { if (ok()) { clearInterval(t); done(); } }, 80); });
// buttons for the picks
export const choices = (key, take) => MORE[key].picks.map((p, i) => [{ en: p.tag ? `${p.say.en} ${p.tag.en}` : p.say.en, ar: p.tag ? `${arOf(p.say)} ${p.tag.ar}` : arOf(p.say) }, () => take(i)]);
// long enough to hear it and to read it in two languages
export const readTime = (l, spoken = 0) => Math.max(spoken + 0.6, 1.4 + (l.en.length + (arOf(l)?.length ?? 0) * 0.35) * 0.05);
// counts only the time the page can be seen, so nothing is missed while you look at something else
export function timer() { let t = 0, last = performance.now(); return () => { const now = performance.now(); if (!document.hidden) t += Math.min(0.5, (now - last) / 1000); last = now; return t; }; }
// one line said out loud. It goes on by itself; a tap or Enter goes on at once
export async function sayLine(l, name, until = poll) {
  const me = l.who === 'player'; let done = false; const t = timer();
  const v = voice.line(l, me ? 'player' : l.who); let spoken = 1.2 + l.en.length * 0.045; v.length.then((s) => { if (s) spoken = s + 0.35; });
  hud.say({ name: me ? 'You' : name, me, ar: arOf(l), text: l.en, answers: [] });
  hud.tap(() => (done = true));
  await until(() => { const s = t(); return done || s > (me ? spoken : readTime(l, spoken)); });
}
// everything after the pick: your line, their answer, and what they remember
export async function answer(key, i, name, until = poll) {
  const T = MORE[key], p = T.picks[i]; if (!p) return;
  await sayLine(p.say, name, until);
  if (p.back) await sayLine(p.back, name, until);
  for (const f of T.ifs ?? []) if (IF[f.if]()) await sayLine(f.line, name, until);
}
