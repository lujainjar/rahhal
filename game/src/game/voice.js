// The characters' voices. Words: content/voice-lines.json. Recordings: public/voice/<id>.mp3, made by tools/voices.mjs.
// A line with no recording yet is simply silent, and its Arabic text still shows.
//   voice.say(who, english)      a mission line, as written in mission.json or side.json
//   voice.ar(who, english)       its Arabic text, or undefined
//   voice.react(who, 'hit', at)  someone on the street shouts; also 'theft'. at = { x, y, z }
// Arabic changes when you speak to a woman: arF is that version of a line, recorded as <id>-f.mp3. The player's choice decides.
//   voice.line(l, who)           a line of content/talks.json; gives { level(), length }: how loud it is now (null: nothing recorded) and its seconds
//   voice.stop()                 stop the mission line
import local from '../../content/voice-lines.json';
import gang from '../../content/gang-lines.json';
import opening from '../../content/opening-lines.json';
import arrival from '../../content/story-lines.json';
import papers from '../../content/papers-lines.json';
import alive from '../../content/alive-lines.json';
import office from '../../content/civil-lines.json';
import south from '../../content/south-lines.json';
import cast from '../../content/voice-cast.json';
import { hero } from '../ui/hero.js';

const lines = [...local, ...gang, ...opening, ...arrival, ...papers, ...alive, ...office, ...south];
const base = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}voice/`;
const spoken = new Map(), street = {}, clips = new Map();
for (const l of lines) {
  for (const use of l.use) {
    if (use === 'mission' || use === 'tip') { const k = `${l.who}|${l.en}`; spoken.set(k, [...(spoken.get(k) ?? []), l]); }
    else ((street[l.who] ??= {})[use] = l), (street[l.who][l.id] = l);
  }
}
let made = null, turn = 0, playing = [], quietUntil = 0;
const list = fetch(`${base}list.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => (made = j));
const sound = () => window.world?.sound;

const her = (l) => hero.id === 'woman' && (!!l.arF || l.who === 'player'), words = (l) => (her(l) && l.arF ? l.arF : l.ar);
// some voices were recorded quieter than others, so each recording is played at the same peak loudness
const gains = new WeakMap();
function level(b) {
  let peak = 0;
  for (const v of b.getChannelData(0)) peak = Math.max(peak, Math.abs(v));
  gains.set(b, Math.min(5, 0.8 / (peak || 1)));
  return b;
}
// one recording. tools/pack-voices.mjs can put many of them in one file (the private play link may only have 512 files)
const packs = new Map(), get = (f) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); });
function bytes(id) {
  const p = made._packs?.[id]; if (!p) return get(`${id}.mp3?${made[id]}`);
  const [file, from, size] = p; if (!packs.has(file)) packs.set(file, get(file).catch((e) => { packs.delete(file); throw e; }));
  return packs.get(file).then((b) => b.slice(from, from + size));
}
function clip(l) {
  const id = her(l) ? `${l.id}-f` : l.id;
  if (!made?.[id]) return Promise.resolve(null);
  if (!clips.has(id)) clips.set(id, bytes(id)
    .then((b) => sound().context.decodeAudioData(b))
    .then((b) => level(b))
    .catch((e) => { console.warn('voice', id, e); clips.delete(id); return null; }));
  { const c = clips.get(id); clips.delete(id); clips.set(id, c); if (clips.size > 12) clips.delete(clips.keys().next().value); } // spoken words take much memory: only the last ones stay
  return clips.get(id);
}
// through the game's own sound, so Mute works for voices too
function start(l, buffer, at) {
  const s = sound(), C = s.context, src = C.createBufferSource(), g = C.createGain();
  src.buffer = buffer; src.playbackRate.value = cast.people[l.by ?? (l.who === 'player' ? (her(l) ? 'player-woman' : 'player-man') : l.who)]?.pitch ?? 1; src.connect(g);
  let end = g;
  if (at) {
    end = C.createPanner(); end.panningModel = 'equalpower'; end.refDistance = 4; end.rolloffFactor = 1.4;
    if (end.positionX) { end.positionX.value = at.x; end.positionY.value = at.y + 1.6; end.positionZ.value = at.z; } else end.setPosition(at.x, at.y + 1.6, at.z);
    g.connect(end);
  }
  g.gain.value = (at ? 1.3 : 1.6) * (gains.get(buffer) ?? 1); end.connect(s.out); src.start();
  const ear = C.createAnalyser(); ear.fftSize = 512; g.connect(ear); const wave = new Float32Array(512), level = () => { ear.getFloatTimeDomainData(wave); let e = 0; for (const v of wave) e += v * v; return Math.min(1, Math.sqrt(e / 512) * 3.2); };
  const done = new Promise((f) => { src.onended = () => { end.disconnect(); ear.disconnect(); f(); }; });
  return { src, done, level };
}
const ready = () => sound()?.on && sound().context?.state === 'running';

export const voice = {
  ar: (who, en) => spoken.get(`${who}|${en}`)?.map(words).join(' '),
  stop() { turn++; for (const p of playing) try { p.src.stop(); } catch {} playing = []; },
  async say(who, en) {
    voice.stop();
    const mine = turn, set = spoken.get(`${who}|${en}`);
    if (!set) { console.warn('no Arabic for', who, en); return; }
    await list;
    if (!ready()) return;
    const buffers = await Promise.all(set.map(clip));
    for (let i = 0; i < set.length; i++) {
      if (mine !== turn || !ready()) return;
      if (!buffers[i]) continue;
      const p = start(set[i], buffers[i]); playing = [p];
      quietUntil = performance.now() + buffers[i].duration * 1000 + 1500;
      await p.done;
    }
  },
  length(who, en) { return list.then(() => (ready() ? Promise.all((spoken.get(`${who}|${en}`) ?? []).map(clip)) : [])).then((l) => l.reduce((s, b) => s + (b?.duration ?? 0), 0)).catch(() => 0); }, // seconds of a mission line, 0: nothing recorded
  load(l, who) { list.then(() => ready() && clip({ ...l, who })).catch(() => {}); }, // so that it starts at once later
  line(l, who) {
    voice.stop(); const mine = turn; let p = null, over = false;
    const length = list.then(() => (ready() ? clip({ ...l, who }) : null)).then((b) => { if (!b || mine !== turn || !ready()) return 0; p = start({ ...l, who }, b); playing = [p]; p.done.then(() => (over = true)); quietUntil = performance.now() + b.duration * 1000 + 1500; return b.duration; }).catch(() => 0);
    return { level: () => (p ? (over ? 0 : p.level()) : null), length };
  },
  async react(who, use, at) {
    const l = street[who]?.[use];
    if (!l || !ready()) return;
    await list;
    const b = await clip(l);
    if (b && ready()) { start(l, b, at); quietUntil = performance.now() + b.duration * 1000 + 1500; }
  },
};

// People on the street already stop and wave when you come close. Now they say their own line too.
const greeted = new Set(), last = {};
setInterval(() => {
  const w = window.world;
  if (!w || window.indoors) return;
  for (const p of w.life.people) {
    if (!(p.wait > 0)) { greeted.delete(p); continue; }
    if (greeted.has(p)) continue;
    greeted.add(p);
    const now = performance.now();
    if (now < quietUntil || now - (last[p.w] ?? -1e9) < 60000) continue;
    last[p.w] = now; voice.react(p.w, 'greet', p);
  }
}, 200);
