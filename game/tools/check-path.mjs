// Does the yellow path show in every mission, at every step with a place to go? In a hidden Chrome. New missions in content/side.json and src/missions/jobs.js are tested by themselves.
// The start of the story (the airport, Um Khaled's lunch) comes first.
//   npx vite --port 5201, then: URL=http://localhost:5201/ PW=<folder with playwright-core> CHROME=/usr/bin/google-chrome node tools/check-path.mjs [secs=60] [kind=start,side,gang] [part of a title]
// It starts each mission, jumps along to every place the mission names, answers the talks and gets into cars. It does not fight or race, so it stops at a fight.
// "no place" is no mistake when the step sends you nowhere. If it does send the player somewhere, give the place: hud.goal(title, text, [x, z]).
import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire(path.resolve(process.env.PW ?? '.') + '/x.js')('playwright-core'), a = process.argv.slice(2), secs = +(a.find((x) => /^secs=/.test(x))?.slice(5) ?? 60), kind = a.find((x) => /^kind=/.test(x))?.slice(5).split(','), only = a.find((x) => !x.includes('='))?.toLowerCase();
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }); p.setDefaultTimeout(240000);
const errs = new Set(); let bad = 0; p.on('pageerror', (e) => errs.add(e.message + (e.stack ?? '').slice(0, 200)));
await p.addInitScript(() => { window.stopLoop = 1; });
const fresh = async (more = '&at=-150,45,1.1') => { await p.goto(`${process.env.URL ?? 'http://localhost:5201/'}?hero=man&low&time=day&lang=en${more}`); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => document.body.classList.contains('ready') && window.world?.gang && world.local && world.drive?.path, null, { timeout: 120000 });
  await p.evaluate(() => { const w = world, D = 1 / 30; let n = 0; window.one = async () => { w.step(D); for (const f of [...w.tick]) f(D); if (n++ % 4 === 0) await new Promise((r) => setTimeout(r, 0)); }; }); };
await fresh(); const list = await p.evaluate(async () => [['start', '&arrival', 'Welcome home, at the airport'], ['start', '&opening', "Be Um Khaled's guest"], ...(await import('/content/side.json')).default.map((m) => ['side', m.title]), ...world.gang.jobs.map((j) => ['gang', j.id, j.title])]);
for (const m of list.filter((m) => (!kind || kind.includes(m[0])) && (!only || m.at(-1).toLowerCase().includes(only)))) {
  await fresh(m[0] === 'start' ? m[1] : undefined); let r; try { r = await p.evaluate(async ([m, secs]) => {
    const w = world, P = w.drive.path, seen = new Map(), key = (c) => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code: c, bubbles: true })); }; for (let i = 0; i < 40; i++) await one();
    if (m[0] === 'start') { if (/open/.test(m[1])) document.getElementById('skip')?.click(); } else if (m[0] === 'side') w.local.begin(m[1]); else { w.gang.save.done = Object.fromEntries(w.gang.jobs.filter((j) => j.id !== m[1]).map((j) => [j.id, 1])); w.gang.begin(w.gang.jobs.find((j) => j.id === m[1])); }
    const t0 = performance.now(); let shown = 0, since = 0, last = '', press = 0, tap = 0;
    while (performance.now() - t0 < secs * 1000) {
      await one(); if (document.body.classList.contains('away') || window.indoors) break; const g = document.querySelector('#goal'), text = g.children[1].textContent; if (!document.querySelector('#banner').hidden && /passed|failed/i.test(document.querySelector('#banner').textContent)) break;
      const to = hud.heading, c = w.drive.car, me = c ?? w.pos, d = to ? Math.hypot(to[0] - me.x, to[1] - me.z) : 0, hides = w.rooms.at(w.pos.x, w.pos.z) || w.hold || w.drive.act || w.buses.riding || (w.ride && !c); if (text && text !== last) { last = text; since = 0; shown = 0; }
      if (text) { const e = seen.get(text) ?? { place: false, path: false, close: false, wait: 0 }; seen.set(text, e); if (to) e.place = true; if (P.mesh.visible) e.path = true; if (to && d < (c ? 30 : 12)) e.close = true; if (to && !hides && d > (c ? 40 : 12) && !e.path) e.wait += 1 / 30; since += 1 / 30; }
      const talk = [...document.querySelectorAll('#say button')].find((e) => e.getClientRects().length); if (talk && (press += 1 / 30) > 1) { press = 0; talk.click(); }
      if (!to && (tap += 1 / 30) > 0.4) { tap = 0; key('KeyE'); }
      if (P.mesh.visible) shown += 1 / 30; const e = seen.get(text);
      if (to && !hides && (shown > 0.6 || e?.wait > 25 || (d < 12 && since > 2)) && since > 0.8) { shown = 0; since = 0; if (e) e.wait = 0, e.late ||= !e.path && !e.close; if (c) { await w.geo.need(to[0] - 80, to[1] - 80, to[0] + 80, to[1] + 80); Object.assign(c, { x: to[0], z: to[1], y: w.geo.foot(to[0], to[1]), vx: 0, vz: 0 }); } else if (d > 1.5) to[1] > 12500 ? w.place(to[0], to[1], 0) : await w.go(to[0], to[1]); for (let i = 0; i < 20; i++) await one(); if (!c) key('KeyG'); key('KeyE'); for (let i = 0; i < 50; i++) await one(); }
    }
    return [...seen];
  }, [m, secs]); } catch (e) { r = [['ERROR ' + String(e).slice(0, 160), { late: true }]]; }
  const wrong = r.filter(([, e]) => e.late); if (wrong.length || !r.length) bad++; console.log(wrong.length || !r.length ? 'BAD ' : 'OK  ', m.at(-1)); for (const [t, e] of r) console.log('       ', e.late ? 'NO PATH  ' : e.path ? 'path     ' : e.place ? 'close by ' : 'no place ', t);
}
if (errs.size) { bad++; console.log('BAD  errors', [...errs].slice(0, 4).join(' | ')); } await b.close(); console.log(bad ? `NOT GOOD: ${bad}` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
