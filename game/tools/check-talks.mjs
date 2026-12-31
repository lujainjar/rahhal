// The talks of the story: is every answer the right one, is it kept, does the player speak? In a hidden Chrome; the game must run.
//   node tools/check-talks.mjs [phone] [look | play | slow] [man|woman] [first|second|third|mix] [taxi|bus|fast]     words only: node tools/check-talks.mjs words
//   part: taxi (airport to downtown), bus (bus 36), fast (fast bus to Rainbow Street), or all in one go. Three parts at the same time are quicker than all
//   look: pictures of the airport and the taxi. play: the whole way, picking answers fast. slow: the whole way like a person who reads and never presses Continue
import fs from 'node:fs';
import { open } from '../../../tools/browser.mjs';
import { flat, recordings } from '../src/story/flat.js';
const args = process.argv.slice(2), has = (a) => args.includes(a), phone = has('phone'), who = has('woman') ? 'woman' : 'man', mode = ['look', 'play', 'slow', 'words'].find(has) ?? 'play', part = ['taxi', 'bus', 'fast'].find(has) ?? 'all', way = ['first', 'second', 'third'].findIndex(has), T = JSON.parse(fs.readFileSync(new URL('../content/talks.json', import.meta.url)));
const dir = `../../pictures/talking/${phone ? 'phone' : 'computer'}-${who}-${part === 'all' ? '' : part + '-'}`; let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'BAD ', t); };
{ // words: every line in Arabic and English, every answer has its own reply, every condition can happen, ids once
  const L = flat(T), ids = new Set(L.map((l) => l.id)), backs = new Map(), cond = (c) => Object.entries(c).every(([t, a]) => T[t] && a.every((i) => i < (T[t].picks?.length ?? T[t].groups[0].picks.length))), all = [];
  for (const [id, t] of Object.entries(T)) { const p = [...(t.picks ?? []), ...(t.groups ?? []).flatMap((g) => g.picks)]; if (p.length < 2) all.push(id + ' has one answer'); for (const q of p) { if (backs.has(q.back.ar)) all.push(`${q.back.id} is the same as ${backs.get(q.back.ar)}`); backs.set(q.back.ar, q.back.id); } for (const v of [...(t.vars ?? []), ...(t.groups ?? []), ...(t.recap ?? []).flat(), ...p.flatMap((q) => q.vars ?? [])]) if (!cond(v.if)) all.push(id + ' cannot happen ' + JSON.stringify(v.if)); }
  say(!all.length && ids.size === L.length && L.every((l) => l.ar && l.en && l.checked === false), `words: ${Object.keys(T).length} talks, ${L.length} lines, ${recordings(T).length} recordings ${all.join('; ')}`);
}
if (mode !== 'words') {
  const b = await open({ q: `?hero=${who}${phone ? '&low' : ''}${part === 'bus' || part === 'fast' ? '&arrival=' + part : ''}&at=-388,-62,1.1`, w: phone ? 390 : 1280, h: phone ? 780 : 720, phone, stop: false, ready: '!!window.world&&document.body.classList.contains("ready")&&!!world.gang&&!!world.drive' });
  try {
    await b.ev((part) => { delete localStorage.ammanStory; window.PART = part; }, part);
    // a player: walks to the yellow light, answers, gets on and off
    await b.ev((mode, way) => {
      const w = world, wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, key: c.slice(-1).toLowerCase(), bubbles: true })), tap = async (c) => { key(c, true); await wait(60); key(c, false); };
      const R = (window.R = { log: [], hops: 0, jaw: {}, end: '', goals: [] }); let goal = null, text = '', n = 0, cur = null; const G = hud.goal, S = hud.say; hud.goal = (t, x, to) => { goal = to ?? null; if (x && x !== text) R.goals.push([Math.round(performance.now() / 1000), x]); text = x ?? ''; return G.call(hud, t, x, to); };
      hud.say = (o) => { cur = { name: o.name, me: !!o.me, en: o.text, ar: o.ar, picks: o.answers?.map((a) => a[0]?.en ?? a[0]), at: Math.round(performance.now() / 100) / 10, s: B.riding ? Math.round(B.riding.s) : null, v: B.riding?.v }; R.log.push(cur); return S.call(hud, o); }; const B = w.buses;
      w.tick.push(() => { if (!cur) return; const head = (cur.me ? w.move : w.gang?.people?.list?.find((p) => p.model === 'abu-laith')?.m)?.b?.MJaw; if (head) { const q = head.quaternion, k = cur.me ? 'me' : 'him', l = (R.jaw[k] ??= [9, -9]); l[0] = Math.min(l[0], q.z); l[1] = Math.max(l[1], q.z); } });
      const story = [...document.querySelectorAll('#menu .item')].find((e) => /Welcome home/.test(e.textContent)); if (PART !== 'bus' && PART !== 'fast') story ? story.click() : (R.end = 'no Welcome home in the menu'); // with ?arrival= it starts by itself
      (async () => { for (let i = 0; i < 60 && w.mission !== 'Welcome home'; i++) await wait(500); let still = 0, last = [0, 0]; const T0 = performance.now(); while (performance.now() - T0 < 1500000) {
        if (window.HALT) { await wait(100); continue; } if (PART === 'taxi' && text && /bus stop/.test(text)) { R.end = 'downtown'; break; } if (PART === 'bus' && /fast bus/.test(text)) { R.end = 'at the fast bus'; break; } if (w.mission !== 'Welcome home') { R.end = 'mission: ' + w.mission; break; }
        const a = [...document.querySelectorAll('#say button')].filter((e) => e.getClientRects().length);
        if (a.length || !B.riding) R.quiet = performance.now(); if (a.length) { key('KeyW', false); if (cur?.picks?.[0] === 'Continue') { if (mode === 'play') { await wait(150); a[0].isConnected && a[0].click(); } } else if (a[0].isConnected && !window.stay) { await wait(mode === 'slow' ? 2500 + (cur?.en?.length ?? 0) * 45 : 200); const i = (way < 0 ? n++ : way) % a.length; cur.pick = i; a[i].click(); } await wait(120); continue; }
        if (cur?.me && mode === 'play' && document.getElementById('say').getClientRects().length) { await wait(120); document.getElementById('say').click(); await wait(60); continue; }
        // all said on this bus: sleep until the stop, like a player in a hurry
        if (mode === 'play' && B.riding && performance.now() - R.quiet > 7000 && [...document.querySelectorAll('#prompts button')].some((e) => /Sleep until/.test(e.textContent))) { R.quiet = performance.now(); await tap('KeyK'); }
        if (/Get (on|off)/.test(text) && (B.riding ? /off/.test(text) : /Get on/.test(text))) await tap('KeyB');
        if (goal && !B.riding && !w.hold) { const x = goal[0] ?? goal.x, z = goal[1] ?? goal.z, d = Math.hypot(x - w.pos.x, z - w.pos.z); if (d > 1.4) { w.look(Math.atan2(x - w.pos.x, z - w.pos.z), 0.12, 3.6); key('KeyW', true); key('ShiftLeft', d > 12); } else key('KeyW', false); still = Math.hypot(w.pos.x - last[0], w.pos.z - last[1]) < 0.15 && d > 1.4 ? still + 1 : 0; last = [w.pos.x, w.pos.z]; if (still > 25) { R.hops++; still = 0; const [p, q] = w.city.push(x, z, 0.4); w.place(p, q, 0); } } else key('KeyW', false);
        await wait(120);
      } key('KeyW', false); })();
    }, mode === 'look' ? 'play' : mode, way);
    const line = (re, ms = 50000) => b.until(`(()=>{const l=R.log.at(-1);return !!l&&!document.getElementById('say').hidden&&${re}.test((l.me?'ME ':'HIM ')+(l.en??''))})()`, ms);
    if (mode === 'look') {
      const at = async (re, n, wait = 900) => { await line(re); await b.ev('window.HALT=1'); await b.wait(wait); await b.shot(`${dir}${n}.jpg`); await b.ev('window.HALT=0'); };
      await at(/^HIM Taxi/, '1-he-calls'); await at(/^ME /, '2-you-answer'); await at(/^HIM/, '3-he-answers'); for (const [i, re] of [[4, /^HIM .*where/i], [5, /^ME In /], [6, /^HIM/], [7, /^ME /], [8, /^HIM/], [9, /^ME /]].entries()) await at(re[1], re[0] + '-taxi');
      console.log(JSON.stringify(await b.ev('({jaw:R.jaw,end:R.end,n:R.log.length})')));
    } else {
      const T0 = Date.now(); let shown = 0, told = T0; while (!(await b.ev('R.end'))) { await b.wait(5000); const m = await b.ev('({n:R.log.length,last:R.log.at(-1)?.en,s:world.buses.riding&&[Math.round(world.buses.riding.s),+world.buses.riding.v.toFixed(1)],goal:R.goals.at(-1)?.[1],hops:R.hops,at:world.buses.riding&&[world.buses.riding.next,world.buses.riding.hold,world.buses.riding.jam,world.buses.riding.red],mission:world.mission,said:Object.keys(JSON.parse(localStorage.ammanStory??"{}").said??{}).at(-1)})'); if (m.n >= shown + 12 || Date.now() - told > 20000 || Date.now() - T0 > 1200000) { shown = m.n; told = Date.now(); console.log('   ', Math.round((Date.now() - T0) / 1000) + 's', JSON.stringify(m)); } if (Date.now() - T0 > 1200000) throw Error('too long'); } const r = await b.ev('({...R,said:JSON.parse(localStorage.ammanStory??"{}").said??{},story:JSON.parse(localStorage.ammanStory??"{}")})');
      fs.mkdirSync('../../pictures/talking', { recursive: true }); fs.writeFileSync(`${dir}${mode}.json`, JSON.stringify(r, null, 1));
      // after every answer: the player says exactly it, then its own reply
      const W = who === 'woman', E = (l) => (W && l.enF) || l.en, by = new Map(flat(T).map((l) => [E(l) + '|' + ((W && l.arF) || l.ar), l.id])), seq = r.log.map((l) => by.get(l.en + '|' + l.ar) ?? (l.picks && !l.en ? '(answers)' : '?')); const wrong = [];
      seq.forEach((id, i) => { if (id === '?') wrong.push('unknown line: ' + r.log[i].en); const l = r.log[i]; if (l.pick === undefined) return; if (l.picks[0] !== 'Continue' && seq[i + 1] === undefined) return; if (!/-[a-f]$/.test(seq[i + 1] ?? '')) wrong.push('after the pick: ' + seq[i + 1]); else { if (r.log[i + 1].en !== l.picks[l.pick]) wrong.push(`picked "${l.picks[l.pick]}", said "${r.log[i + 1].en}"`); if (!(seq[i + 2] ?? '').startsWith(seq[i + 1] + '-re')) wrong.push(`${seq[i + 1]} answered by ${seq[i + 2]}`); } });
      const ids_ = Object.keys(T), from = { all: 0, taxi: 0, bus: ids_.indexOf('bus-old'), fast: ids_.indexOf('fast-lane') }[part], to = { all: 99, taxi: ids_.indexOf('bus-old'), bus: ids_.indexOf('fast-lane'), fast: 99 }[part], missing = ids_.slice(from, to).filter((t) => r.said[t] === undefined); say(!wrong.length, `every answer fits: ${r.log.filter((l) => l.pick !== undefined).length} picks ${wrong.slice(0, 6).join('; ')}`); say(!missing.length, 'all talks were heard and kept ' + missing.join(' ')); say(r.jaw.me?.[1] - r.jaw.me?.[0] > 0.03 && r.jaw.him?.[1] - r.jaw.him?.[0] > 0.03, 'mouths move ' + JSON.stringify(r.jaw)); say((part === 'taxi' || part === 'bus' || r.story.arrived === 1) && r.hops < 3, `at Rainbow Street, ${r.end}, helped over an obstacle ${r.hops} times`);
      console.log('he remembers:', r.log.filter((_, i) => /recap/.test(seq[i])).map((l) => l.en).join(' | ')); console.log('minutes', ((r.log.at(-1).at - r.log[0].at) / 60).toFixed(1), JSON.stringify(r.goals));
    }
    const e = b.errors().filter((x) => /^ERROR/.test(x)); say(!e.length, 'no errors ' + e.join('; ').slice(0, 600));
  } catch (e) { console.log(await b.ev('JSON.stringify({end:window.R?.end,goals:R.goals,n:R.log.length,last:R.log.at(-1),m:world.mission,at:[world.pos.x,world.pos.z],dark:document.getElementById("dark").className,hold:!!world.hold})').catch(String)); say(false, String(e).slice(0, 500) + ' ' + b.errors().slice(0, 4).join(' ').slice(0, 800)); try { await b.shot(dir + 'fault.jpg'); } catch {} } finally { await b.close(); }
}
console.log(bad ? `NOT GOOD: ${bad}` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
