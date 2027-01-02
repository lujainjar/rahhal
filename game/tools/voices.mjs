// Makes the Arabic voice files with ElevenLabs. Run inside game/:
//   npm run voices             what is made, what is missing, how many characters it would use. Costs nothing.
//   npm run voices find        finds matching voices for everyone, writes .cache/voices.html to listen to. Costs nothing.
//   npm run voices make        records every line that is new or changed, for everyone who has a voiceId
//   npm run voices put <folder>  takes in recordings made on the ElevenLabs site: one <id>.mp3 per line (44.1 kHz, 64 kbps)
//   npm run voices make raneem abu-laith      only these people
// The key: ELEVENLABS_API_KEY in game/.env or in Replit's Secrets. Never in a file that goes to GitHub (.env is ignored by git).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { recordings, moreRecordings } from '../src/story/flat.js'; // the talks of the story, also the lines the player says

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url)), json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
// a line with arF is recorded twice: for a man and for a woman player
const lines = [...json('content/voice-lines.json'), ...json('content/gang-lines.json'), ...json('content/opening-lines.json'), ...json('content/story-lines.json'), ...json('content/papers-lines.json'), ...json('content/alive-lines.json'), ...json('content/civil-lines.json'), ...json('content/south-lines.json'), ...json('content/south-films.json')].flatMap((l) => (l.arF ? [l, { ...l, id: `${l.id}-f`, ar: l.arF }] : [l])).concat(recordings(json('content/talks.json')), moreRecordings(json('content/more.json'))), cast = json('content/voice-cast.json'), out = at('public/voice/'), API = process.env.VOICE_API ?? 'https://api.elevenlabs.io';
const [cmd = 'check', ...only] = process.argv.slice(2), key = process.env.ELEVENLABS_API_KEY;
const made = fs.existsSync(out + 'list.json') ? JSON.parse(fs.readFileSync(out + 'list.json', 'utf8')) : {};
// content/say.json (made by tools/harakat.mjs) holds each line with full harakat; used only while the line's words are unchanged
const said = fs.existsSync(at('content/say.json')) ? json('content/say.json') : {};
const speaker = (l) => l.by ?? l.who, words = (l) => (said[l.id]?.ar === l.ar ? said[l.id].say : l.ar);
const mark = (l) => { const p = cast.people[speaker(l)]; return createHash('sha1').update(JSON.stringify([words(l), cast.model, p.voiceId, p.speed, p.stability])).digest('hex').slice(0, 10); };
const current = (l) => made[l.id] === mark(l) && fs.existsSync(`${out}${l.id}.mp3`);

async function call(path, body) {
  if (!key) { console.error('No key yet. Put ELEVENLABS_API_KEY=... in game/.env, then run this again.'); process.exit(1); }
  for (let n = 0; ; n++) {
    const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
    if (r.ok) return r;
    if ((r.status === 429 || r.status === 409) && n < 4) { await new Promise((f) => setTimeout(f, 2000 * 2 ** n)); continue; }
    throw new Error(`ElevenLabs said ${r.status}: ${(await r.text()).slice(0, 300)}`);
  }
}

const strangers = lines.filter((l) => !cast.people[speaker(l)]);
if (strangers.length) { console.error('Not in voice-cast.json:', strangers.map((l) => l.id).join(', ')); process.exit(1); }
const unknown = cmd === 'put' ? [] : only.filter((w) => !cast.people[w]);
if (unknown.length) { console.error('No such person:', unknown.join(', ')); process.exit(1); }
const mine = lines.filter((l) => !only.length || only.includes(speaker(l)));
const todo = mine.filter((l) => cast.people[speaker(l)].voiceId && !current(l));

if (cmd === 'check') {
  const none = Object.keys(cast.people).filter((w) => !cast.people[w].voiceId);
  console.log(`${lines.length} recordings needed, ${lines.filter(current).length} recorded, ${todo.length} ready to record (${todo.reduce((n, l) => n + words(l).length, 0)} characters).`);
  if (none.length) console.log(`No voice chosen yet for: ${none.join(', ')}`);
  // every spoken line in the missions must have Arabic
  const shops = json('content/shops.json'), have = new Set(lines.filter((l) => l.en).map((l) => `${l.who}|${l.en}`)), gaps = [];
  for (const m of [json('content/mission.json'), ...json('content/side.json')]) for (const s of m.steps) for (const en of [s.say, ...s.choices.map((c) => c[2])]) { const w = s.who ?? shops[s.shop].owner; if (!have.has(`${w}|${en}`)) gaps.push(`${w}: ${en}`); }
  if (gaps.length) { console.log('Mission lines with no Arabic yet:\n  ' + gaps.join('\n  ')); process.exitCode = 1; }
} else if (cmd === 'find') {
  const seen = {}, rows = [];
  const ask = async (sex, age, accent) => (seen[`${sex}${age}${accent}`] ??= (await (await call(`/v1/shared-voices?${new URLSearchParams({ page_size: 30, language: 'ar', gender: sex, ...(age && { age }), accent, sort: 'usage_character_count_1y' })}`)).json()).voices);
  for (const [who, p] of Object.entries(cast.people)) {
    if (only.length && !only.includes(who)) continue;
    const got = new Map();
    for (const age of [p.age, '']) for (const accent of p.find) { if (got.size >= 6) break; for (const v of await ask(p.sex, age, accent)) if (got.size < 6) got.set(v.voice_id, v); }
    rows.push([who, p, [...got.values()]]); console.log(who.padEnd(24), [...got.values()].map((v) => `${v.name} (${v.accent}, ${v.age})`).join('; ') || 'nothing found');
  }
  fs.mkdirSync(at('.cache'), { recursive: true });
  fs.writeFileSync(at('.cache/voices.json'), JSON.stringify(Object.fromEntries(rows.map(([w, , v]) => [w, v.map((q) => ({ voiceId: q.voice_id, name: q.name, accent: q.accent, age: q.age, about: q.description, preview: q.preview_url, free: q.free_users_allowed, rate: q.rate }))])), null, 1));
  const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), url = (s) => (/^https:\/\//.test(s ?? '') ? h(s) : '');
  fs.writeFileSync(at('.cache/voices.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pick the voices</title><style>body{font:16px system-ui;max-width:760px;margin:24px auto;padding:0 16px}audio{width:100%}code{user-select:all}</style>${rows.map(([w, p, v]) => `<h2>${h(w)}</h2><p>${h(p.sound)}</p>${v.map((q) => `<p><b>${h(q.name)}</b>, ${h(q.accent)}, ${h(q.age)}<br>voiceId <code>${h(q.voice_id)}</code><audio controls preload="none" src="${url(q.preview_url)}"></audio></p>`).join('')}`).join('')}`);
  console.log('\nOpen game/.cache/voices.html, listen, and copy the voiceId into content/voice-cast.json.');
} else if (cmd === 'make') {
  console.log(`${todo.length} lines, ${todo.reduce((n, l) => n + words(l).length, 0)} characters.`);
  fs.mkdirSync(out, { recursive: true });
  // three at a time: the most that the smaller ElevenLabs plans allow
  const queue = [...todo], failed = [];
  await Promise.all([1, 2, 3].map(async () => { for (let l; (l = queue.shift()); ) try {
    const p = cast.people[speaker(l)];
    const r = await call(`/v1/text-to-speech/${p.voiceId}?output_format=mp3_44100_64`, { text: words(l), model_id: cast.model, language_code: l.lang ?? 'ar', voice_settings: { stability: p.stability, similarity_boost: 0.8, speed: p.speed } });
    fs.writeFileSync(`${out}${l.id}.mp3`, Buffer.from(await r.arrayBuffer()));
    made[l.id] = mark(l); fs.writeFileSync(out + 'list.json', JSON.stringify(made, null, 1)); // saved after each one, so a stop costs nothing twice
    console.log('ok', l.id);
  } catch (e) { failed.push(l.id); console.error('failed', l.id, e.message); } }));
  if (failed.length) { console.log(`${failed.length} failed. Run make again: it only records what is missing.`); process.exitCode = 1; }
} else if (cmd === 'put') {
  const from = only[0], ids = new Map(lines.map((l) => [l.id, l])), files = fs.readdirSync(from).filter((f) => f.endsWith('.mp3')), odd = files.filter((f) => !ids.has(f.slice(0, -4)));
  if (odd.length) { console.error('No such line:', odd.join(', ')); process.exit(1); }
  for (const f of files) { fs.copyFileSync(`${from}/${f}`, out + f); made[f.slice(0, -4)] = mark(ids.get(f.slice(0, -4))); }
  fs.writeFileSync(out + 'list.json', JSON.stringify(made, null, 1));
  console.log(`${files.length} recordings put in the game.`);
} else { console.error('Use: check, find, make or put'); process.exit(1); }
