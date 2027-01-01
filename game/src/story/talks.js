// Real talks: he says something, you pick what you say, your character says it out loud, and he answers exactly that.
//   await converse(k, person, 'arr-sign', { shot })     words and conditions: content/talks.json (made by notes/talk/to-game.mjs)
// Every answer is kept in story.state.said[talk] = 0, 1, 2, and other talks look at it. shot('him' | 'me', person) moves the camera. stop() true: the talk ends at once (the player skips the ride) and gives back null.
import TALKS from '../../content/talks.json';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { voice } from '../game/voice.js';
import { NAMES } from '../missions/kit.js';
import { speak, seconds } from './mouth.js';
import { story } from './state.js';
import { roomLook } from '../missions/look.js';

const woman = () => hero.id === 'woman', ar = (l) => (woman() && l.arF) || l.ar, en = (l) => (woman() && l.enF) || l.en;
export const knows = (cond) => Object.entries(cond).every(([t, list]) => list.includes(story.state.said[t]));
export const forget = () => { for (const id in TALKS) delete story.state.said[id]; };
// long enough to read it, on a phone too
const read = (l, spoken) => Math.max(spoken + 0.5, 1.5 + (en(l).length + ar(l).length * 0.35) * 0.05);

let last = null; // what he said last: it stays on the screen while you think
export async function converse(k, him, id, { shot = facing(k.w, him), stop = null } = {}) {
  const T = TALKS[id]; if (!T) throw new Error(`no talk ${id}`); const S = story.state, name = him.title || NAMES[him.model];
  const rest = him.base, face = () => { if (!him.seated && !him.down && !him.held) him.look(k.w.pos.x, k.w.pos.z); };
  let now = null; const quiet = () => { now?.end(); now = null; voice.stop(); };
  // one line. me: the player says it. picks: what you can answer; without them it goes on by itself, or at once with the button
  async function line(l, { me = false, picks = null } = {}) {
    quiet(); let pick = null; if (!me) last = l; shot(me ? 'me' : 'him', him); face(); if (!him.seated) him.base = me ? 'idle' : 'talk';
    const v = voice.line(l, me ? 'player' : him.model), m = (now = speak(k.w, me ? null : him, { text: ar(l), sound: v.level })), t = k.t; let spoken = m.len; v.length.then((s) => { if (s) spoken = s; });
    hud.say({ name: me ? 'You' : name, me, ar: ar(l), text: en(l), answers: picks ? picks.map((p, i) => [{ en: en(p.say), ar: ar(p.say) }, () => (pick = i)]) : [] });
    if (!picks) hud.tap(() => (pick = 0));
    await k.until(() => { face(); if (k.t - t > spoken) m.end(); return pick !== null || stop?.() || (!picks && k.t - t > (me ? spoken + 0.35 : read(l, spoken))); }); m.end(); return pick;
  }
  if (!him.seated && !him.held) him.go(null);
  try {
    const group = T.groups && (T.groups.find((g) => knows(g.if)) ?? T.groups[0]), picks = group?.picks ?? T.picks, first = T.vars?.find((v) => knows(v.if)) ?? T.he; let pick;
    if (T.recap) { await line(first); const said = T.recap.map((g) => g.find((r) => knows(r.if))).filter(Boolean); for (const r of said.slice(0, -1)) if (!stop?.()) await line(r); pick = await line(said.at(-1), { picks }); } else if (first) pick = await line(first, { picks });
    else pick = await ask(picks);
    const p = picks[pick]; if (!p || stop?.()) return null; S.said[id] = pick; story.save();
    const other = p.vars?.find((v) => knows(v.if)), rest_ = [[p.say, true], [other && !other.add ? other : p.back, false], other?.add && [other, false], p.then && [p.then, true]].filter(Boolean);
    for (const [l, me] of rest_) { if (stop?.()) break; await line(l, { me }); }
    return pick;
  } finally { quiet(); him.base = him.rest ?? rest; if (k.on) hud.quiet(); }

  // he already said it: only your answers on the screen
  async function ask(picks) { let pick = null; shot('him', him); hud.say({ name, ar: last && ar(last), text: last && en(last), answers: picks.map((p, i) => [{ en: en(p.say), ar: ar(p.say) }, () => (pick = i)]) }); await k.until(() => { face(); return pick !== null || stop?.(); }); return pick; }
}
// standing: over your shoulder at whoever speaks, and from the other side when you speak yourself
export const facing = (w) => (who, him) => { if (w.ride || w.hold) return; const f = Math.atan2(him.x - w.pos.x, him.z - w.pos.z); w.place(w.pos.x, w.pos.z, f); if (who === 'me') w.look(f + Math.PI - 0.55, 0.05, 2.1); else roomLook(w, f, w.rooms?.at(w.pos.x, w.pos.z) ? 0.5 : 0.62, 2.7); };
export { seconds };

// In the middle of a scene: he has just said the first line of talk `id`, and you choose the answer. Gives back 0, 1, 2. Nobody answers for a while: the first one
export async function choose(k, him, id, { stop = () => false, secs = 14 } = {}) {
  const T = TALKS[id], l = T.vars?.find((v) => knows(v.if)) ?? T.he, P = pieces(ar(l), Math.max(1, Math.round(ar(l).length / 62))), Q = pieces(en(l), Math.max(1, Math.round(en(l).length / 62))), t = k.t; let pick = null;
  hud.say({ name: him.title || NAMES[him.model], ar: P.at(-1), text: Q.at(-1), answers: T.picks.map((p, i) => [{ en: en(p.say), ar: ar(p.say) }, () => (pick = i)]) });
  try { await k.until(() => pick !== null || stop() || k.t - t > secs); } finally { if (k.on) hud.quiet(); } return pick ?? 0;
}

// A scene that plays by itself: nothing to press. script: [[line, shots], ...]
//   line: 'ride-hills' what he says first in that talk, 'ride-hills:b' the player's second answer there, 'ride-hills:b>' what he says to it
//   shots: [[0, 'far'], [0.4, '#hills']] the pictures, each from that part of the line on. Without them shot('him' | 'me') chooses. cue(name) shows one
const KEY = { a: 0, b: 1, c: 2 };
function find(ref) {
  const [id, part] = ref.split(':'), T = TALKS[id]; if (!T) throw new Error(`no talk ${id}`);
  if (!part) return { l: T.vars?.find((v) => knows(v.if)) ?? T.he, me: false };
  const p = T.picks[KEY[part[0]]]; return part.endsWith('>') ? { l: p.vars?.find((v) => knows(v.if) && !v.add) ?? p.back, me: false } : { l: p.say, me: true, said: [id, KEY[part[0]]] };
}
// long lines come in pieces, as in a film: cut at the end of a sentence near the middle, near the thirds, ...
function pieces(text, n) {
  const out = []; let from = 0; for (let i = 1; i < n; i++) { const want = (text.length * i) / n; let best = null; for (const m of text.matchAll(/[.!?؟،,:»"]+ /g)) { const at = m.index + m[0].length, d = Math.abs(at - want) + (/^[،,:]/.test(m[0]) ? 22 : 0); if (at > from + 8 && at < text.length - 6 && (!best || d < best.d)) best = { at, d }; } if (best) { out.push(text.slice(from, best.at).trim()); from = best.at; } }
  out.push(text.slice(from).trim()); return out;
}
export async function tell(k, him, script, { shot = () => {}, cue = () => {}, stop = () => false, gap = 0.16 } = {}) {
  const name = him.title || NAMES[him.model], rest = him.base; let now = null; const quiet = () => { now?.end(); now = null; voice.stop(); }, lines = script.map(([ref, shots]) => ({ ...find(ref), shots }));
  if (!him.seated && !him.held) him.go(null);
  try {
    for (let i = 0; i < lines.length && !stop(); i++) {
      const { l, me, said, shots } = lines[i], who = (me_) => (me_ ? 'player' : him.model); quiet(); if (lines[i + 1]) voice.load(lines[i + 1].l, who(lines[i + 1].me));
      if (said) { story.state.said[said[0]] = said[1]; }
      const v = voice.line(l, who(me)), m = (now = speak(k.w, me ? null : him, { text: ar(l), sound: v.level })), t = k.t; let spoken = m.len; v.length.then((s) => { if (s) spoken = s; });
      const real = performance.now(); if (!him.seated) him.base = me ? 'idle' : 'talk'; shot(me ? 'me' : 'him', him); let cut = 0;
      const A = ar(l), E = en(l), n = Math.max(1, Math.round(Math.max(E.length, A.length) / 62)), P = pieces(A, n), Q = pieces(E, n), N = Math.max(P.length, Q.length); let shown = -1;
      await k.until(() => {
        const q = (k.t - t) / spoken, j = Math.min(N - 1, Math.floor(q * N)); if (j !== shown) { shown = j; hud.say({ name: me ? 'You' : name, me, ar: P[Math.min(P.length - 1, Math.floor((j * P.length) / N))], text: Q[Math.min(Q.length - 1, Math.floor((j * Q.length) / N))] }); }
        while (shots && cut < shots.length && q >= shots[cut][0]) cue(shots[cut++][1]);
        if (!him.seated && !him.down && !him.held) him.look(k.w.pos.x, k.w.pos.z); if (q > 1) m.end(); return stop() || k.t - t > spoken + gap || performance.now() - real > (spoken + 6) * 2500; // on a very slow phone the game's own clock crawls: no line may stand there for ever
      });
    }
    story.save();
  } finally { quiet(); him.base = him.rest ?? rest; if (k.on) hud.quiet(); }
}
