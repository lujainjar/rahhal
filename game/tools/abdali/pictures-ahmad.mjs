// Pictures from the same places as Ahmad's own pictures (notes/from-ahmad), with the player in them.   node rahhal/game/tools/abdali/pictures-ahmad.mjs <folder> [mall|market|passage|...] [phone] [night]
import path from 'node:path'; const { open, helpers } = await import(new URL('../../../../tools/browser.mjs', import.meta.url));
const args = process.argv.slice(2), phone = args.includes('phone'), night = args.includes('night'), [out = 'pictures/now', only = ''] = args.filter((a) => a !== 'phone' && a !== 'night');
// at: where the player stands, face: where they look (0 = south, clockwise is minus), cam: metres behind, metres above the feet, look: how high above the feet the camera looks. mall: at is in mall metres and has a floor
const PLACES = [
  { name: 'mall', mall: true, floor: 1, at: [5.6, 37.1], y: 3.2, cam: [1.4, 37.3, 4.2 + 2.9], look: [40, 38.5, -3.2] },
  { name: 'market-ahmad', at: [-1923.5, -1599.1], cam: [-1919.4, -1598.6, 2.4], look: [-1962, -1603.6, -1.3] },
  { name: 'market-hot', stall: 'hot', back: 2.6 }, { name: 'market-corn', stall: 'corn', back: 2.6 }, { name: 'market-sweets', stall: 'sweets', back: 2.6 }, { name: 'market-candles', stall: 'candles', back: 2.6 }, { name: 'market-scarves', stall: 'scarves', back: 2.6 },
  { name: 'market-middle', at: [-1950, -1600.5], cam: [-1946, -1600.5, 1.8], look: [-1962, -1604, 1.6] },
  { name: 'passage-ahmad', at: [-2149.6, -1660.5], cam: [-2149.3, -1664.6, 3.1], look: [-2151.2, -1645, -3.6] },
  { name: 'passage-up', at: [-2152.5, -1628], cam: [-2153.2, -1623.5, 1.9], look: [-2150.5, -1650, 4] },
  { name: 'passage-landing', at: [-2153, -1647], cam: [-2153.6, -1650.2, 2.0], look: [-2149, -1635, -1.6] },
  { name: 'passage-steps', at: [-2149, -1640.5], cam: [-2151.5, -1637.2, 1.2], look: [-2146, -1645, 1.1] },
].filter((p) => p.name.includes(only));
const b = await open({ q: `?x&hero=man&time=${night ? 'night' : 'sunset'}` + (phone ? '&low' : ''), w: phone ? 390 : 1280, h: phone ? 780 : 638, phone });
try {
  await b.ev(helpers); await b.ev(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: 'body>*:not(canvas){display:none!important}' })); });
  for (const s of PLACES) {
    const n = await b.ev(async (s) => {
      const G = world.geo, C = world.cam, m = G.mall; let cam, look;
      if (s.mall) { const g = P.GATES[3]; put(...s.at, m.Y[s.floor]); run(3); const [x, z] = P.toWorld(...s.at), Y = m.Y[s.floor]; world.pos.set(x, m.foot(x, z, Y + 0.1), z); run(0.3); await settle(15000); for (let i = 0; i < 60; i++) { run(0.1); await new Promise((f) => setTimeout(f, 20)); } const A = (p) => { const [a, c] = P.toWorld(p[0], p[1]); return [a, Y + p[2], c]; }; cam = A(s.cam); look = A(s.look); cam[1] = g.y + 2.6; }
      else if (s.stall) { const h = world.abdali.street.huts.find((q) => q.kind === s.stall); await world.go(h.x - 1.7, h.z, 0); await settle(15000); for (let i = 0; i < 80; i++) { run(0.1); await new Promise((f) => setTimeout(f, 20)); } cam = [h.x + 0.9, h.floor + 1.75, h.mid[1] + h.f * (1.1 + s.back)]; look = [h.mid[0], h.floor + 1.25, h.mid[1]]; }
      else { await world.go(...s.at, 0); await settle(20000); for (let i = 0; i < 60; i++) { run(0.05); await new Promise((f) => setTimeout(f, 20)); } const y = G.foot(...s.at); cam = [s.cam[0], y + s.cam[2], s.cam[1]]; look = [s.look[0], y + s.look[2], s.look[1]]; }
      const aim = () => { C.position.set(...cam); C.lookAt(...look); C.updateMatrixWorld(); }; aim(); world.renderer.shadowMap.needsUpdate = true; world.paint(1); aim(); const i = world.renderer.info; i.autoReset = false; i.reset(); world.paint(1); const o = { drawCalls: i.render.calls, triangles: i.render.triangles, pos: world.pos.toArray().map((v) => +v.toFixed(1)) }; i.autoReset = true; aim(); world.paint(1); return o;
    }, s);
    await b.shot(path.join(out, s.name + '.jpg')); console.log(s.name, JSON.stringify(n));
  }
  const e = b.errors(); console.log('errors', e.length, e.slice(0, 6).join('\n'));
} finally { await b.close(); }
