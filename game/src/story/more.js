// The other talks: you pick what you say, your character says it, and they answer exactly that.
// Words: content/more.json, by the id of the line that asks (or a short name for a question with no line of its own).
import MORE from '../../content/more.json';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { voice } from '../game/voice.js';
import { story } from './state.js';

export { MORE };
const woman = () => hero.id === 'woman', arOf = (l) => (woman() && l.arF) || l.ar, enOf = (l) => (woman() && l.enF) || l.en;
// what an "only if" line looks back at
const IF = { food: () => story.state.said['ride-why'] === 1, grandpa: () => story.state.said['ride-grandpa'] !== undefined, mansaf: () => story.state.said['jo-mansaf'] !== undefined, single: () => !woman() && story.state.said['ride-married'] === 0 };
const poll = (ok) => new Promise((done) => { const t = setInterval(() => { if (ok()) { clearInterval(t); done(); } }, 80); });
// buttons for the picks
export const choices = (key, take) => MORE[key].picks.map((p, i) => [{ en: p.tag ? `${p.say.en} ${p.tag.en}` : p.say.en, ar: p.tag ? `${arOf(p.say)} ${p.tag.ar}` : arOf(p.say) }, () => take(i)]);
// one line said out loud. The player's goes on by itself (or at a tap); theirs waits for Continue
export async function sayLine(l, name, until = poll) {
  const me = l.who === 'player'; let done = false; const t = performance.now();
  const v = voice.line(l, me ? 'player' : l.who); let spoken = 1.2 + enOf(l).length * 0.045; v.length.then((s) => { if (s) spoken = s + 0.35; });
  hud.say({ name: me ? 'You' : name, me, ar: arOf(l), text: enOf(l), answers: me ? [] : [['Continue', () => (done = true)]] });
  if (me) hud.tap(() => (done = true));
  await until(() => done || (me && (performance.now() - t) / 1000 > spoken));
}
// everything after the pick: your line, their answer, and what they remember
export async function answer(key, i, name, until = poll) {
  const T = MORE[key], p = T.picks[i];
  await sayLine(p.say, name, until);
  if (p.back) await sayLine(p.back, name, until);
  for (const f of T.ifs ?? []) if (IF[f.if]()) await sayLine(f.line, name, until);
}
