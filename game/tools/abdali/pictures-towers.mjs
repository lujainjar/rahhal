// Pictures of the towers: like tools/pictures-city.mjs, but it also tells the towers where the camera is (they have a near, middle and far version).
// Pictures from fixed places OUTSIDE the mall (the Boulevard, the towers), for before and after.   node tools/pictures-city.mjs <folder> [part of a name] [phone] [night]
// Places are in tools/places-city.json, in game metres (x east, z south) and metres above the ground there: { name, cam: [x, up, z], look: [x, up, z] }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; const TOP = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../tools'), { open, helpers } = await import(new URL('../../../../tools/browser.mjs', import.meta.url));
const args = process.argv.slice(2), phone = args.includes('phone'), night = args.includes('night'), [out = 'pictures/now', filt = ''] = args.filter((a) => a !== 'phone' && a !== 'night');
const places = JSON.parse(fs.readFileSync(path.join(TOP, 'places-city.json'))).filter((p) => p.name.includes(filt));
const b = await open({ q: `?x&hero=man&time=${night ? 'night' : 'day'}` + (phone ? '&low' : ''), w: phone ? 390 : 1280, h: phone ? 780 : 720, phone });
try {
  if (!(await b.ev(helpers))) console.log('WARNING: the mall was not finished in time');
  await b.ev(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: 'body>*:not(canvas){display:none!important}' })); });
  for (const s of places) {
    const n = await b.ev(async (s) => {
      const [x, h, z] = s.cam, [a, c, d] = s.look, G = world.geo, C = world.cam; await world.go(x, z, 0); await settle(15000);
      const aim = () => { C.position.set(x, G.ground(x, z) + h, z); C.lookAt(a, G.ground(a, d) + c, d); C.updateMatrixWorld(); };
      world.fly(true); aim(); for (let i = 0; i < 260 && (i < 8 || world.abdali.towers.all.some((q) => q.on !== 'far' && !q.made[q.on])); i++) { world.abdali.towers.update(C, 100); await new Promise((f) => setTimeout(f, 10)); } world.renderer.shadowMap.needsUpdate = true; world.paint(1); aim(); const i = world.renderer.info; i.autoReset = false; i.reset(); world.paint(1); const o = { drawCalls: i.render.calls, triangles: i.render.triangles }; i.autoReset = true; aim(); world.paint(1); return o;
    }, s);
    await b.shot(path.join(out, s.name + '.jpg')); console.log(s.name, JSON.stringify(n));
  }
  const e = b.errors(); console.log('errors', e.length, e.slice(0, 6).join('\n'));
} finally { await b.close(); }
