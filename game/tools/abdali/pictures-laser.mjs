// Pictures of a round of laser tag being played, with the buttons.   node rahhal/game/tools/abdali/pictures-laser.mjs <folder> [phone | side]
import path from 'node:path'; import { open, helpers } from '../../../../tools/browser.mjs';
const args = process.argv.slice(2), phone = args.includes('phone'), side = args.includes('side'), out = args.find((a) => a !== 'phone' && a !== 'side') ?? 'pictures/laser', small = phone || side;
const b = await open({ q: '?x&hero=man&time=day' + (small ? '&low' : ''), w: phone ? 390 : side ? 780 : 1280, h: phone ? 780 : side ? 390 : 720, phone: small });
try {
  await b.ev(helpers);
  const r = await b.ev(async () => { const { wallet } = await import('/src/game/wallet.js'), { PAY } = await import('/src/abdali/basement-plan.js'), A = world.abdaliPlay.laser; wallet.earn(9); put(PAY.a, PAY.b, 'B1'); run(0.5); for (let i = 0; i < 100 && A.people < (world.low ? 3 : 5); i++) { run(0.05); await new Promise((f) => setTimeout(f, 80)); } world.paint(1); return A.people; });
  console.log('people', r); await b.shot(path.join(out, 'pay.jpg'));
  await b.ev(() => { key('KeyE'); run(0.3); world.paint(1); }); await b.shot(path.join(out, 'start.jpg'));
  for (const n of ['play-1', 'play-2', 'tagged']) {
    const o = await b.ev(async (n) => { const R = await import('/src/abdali/lasertag.js'), A = world.abdaliPlay.laser, g = A.game, me = g.people[0]; let way = [], good = 0; for (let i = 1; i < 1500 && A.game; i++) { const [a, c] = P.toLocal(world.pos.x, world.pos.z); if (n === 'tagged' ? me.wait > 1.5 : i > 60 && me.aim && ++good > 25) break; if (me.wait > 0) { run(1 / 30); continue; } const e = me.aim ?? g.people.filter((q) => q.side).sort((p, q) => Math.hypot(p.a - a, p.b - c) - Math.hypot(q.a - a, q.b - c))[0]; let yaw = Math.atan2(e.a - a, e.b - c); if (!me.aim) { if (!way.length || i % 45 === 0) way = R.way([a, c], [e.a, e.b]); if (way.length && Math.hypot(way[0][0] - a, way[0][1] - c) < 0.35) way.shift(); if (way.length) { const [x, y] = way[0], d = Math.hypot(x - a, y - c) || 1; yaw = Math.atan2(x - a, y - c); const [X, Z] = P.toWorld(a + ((x - a) / d) * 0.07, c + ((y - c) / d) * 0.07), q = world.geo.push(X, Z, 0.3); world.pos.x = q[0]; world.pos.z = q[1]; } } world.look(yaw + P.TURN, 0.12, 3.2); run(1 / 30); } if (n !== 'tagged') { key('KeyE'); run(0.06); } const i = world.renderer.info; i.autoReset = false; i.reset(); world.paint(1); const o = { drawCalls: i.render.calls, triangles: i.render.triangles, wait: me.wait, score: [...g.score] }; i.autoReset = true; return o; }, n);
    console.log(n, JSON.stringify(o)); await b.shot(path.join(out, n + '.jpg'));
  }
  const e = b.errors(); console.log('errors', e.length, e.slice(0, 5).join('\n'));
} finally { await b.close(); }
