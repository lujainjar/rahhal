// Like tools/pictures.mjs, with one event in the hall.   node rahhal/game/tools/abdali/pictures-event.mjs event=craft <folder> [part of a name] [phone] [night]
// Places are in tools/places.json, in mall metres (a, b, height above the floor): { name, floor, cam: [a, b, up], look: [a, b, up], player: [a, b] }
// floor: 0 to 3, or a height in metres written as { "y": 912.4 }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open, helpers } from '../../../../tools/browser.mjs';
const args = process.argv.slice(2), phone = args.includes('phone'), night = args.includes('night'), [out = 'pictures/now', filt = ''] = args.filter((a) => a !== 'phone' && a !== 'night' && !a.startsWith('event='));
const places = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../tools/places.json'))).filter((p) => p.name.includes(filt));
const b = await open({ q: `?x&hero=man&time=${night ? 'night' : 'day'}` + (phone ? '&low' : '') + '&' + (process.argv.find((a) => a.startsWith('event=')) ?? 'event=none'), w: phone ? 390 : 1280, h: phone ? 780 : 720, phone });
try {
  if (!(await b.ev(helpers))) console.log('WARNING: the mall was not finished in time');
  await b.ev(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: 'body>*:not(canvas){display:none!important}' })); });
  for (const s of places) {
    const n = await b.ev(async (s) => { const m = world.geo.mall, y = s.floor?.y ?? m.Y[s.floor], [pa, pb] = s.player ?? s.cam; world.fly(false); put(pa, pb, y); run(0.6); await settle(8000); world.fly(true); const at = ([a, c, u]) => { const [x, z] = P.toWorld(a, c); return [x, y + u, z]; }; world.cam.position.set(...at(s.cam)); world.cam.lookAt(...at(s.look)); world.cam.updateMatrixWorld(); world.renderer.shadowMap.needsUpdate = true; const i = world.renderer.info; i.autoReset = false; i.reset(); world.paint(1); const o = { drawCalls: i.render.calls, triangles: i.render.triangles }; i.autoReset = true; world.paint(1); return o; }, s);
    await b.shot(path.join(out, s.name + '.jpg')); console.log(s.name, JSON.stringify(n));
  }
  const e = b.errors(); console.log('errors', e.length, e.slice(0, 6).join('\n'));
} finally { await b.close(); }
