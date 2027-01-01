// Petra by Night: candles in paper bags along both walls of the Siq and on the ground before the Treasury, from dusk to dawn.
// Hundreds of real lamps would be too much for a phone. So every point of the walls, the ground and the Treasury knows once and for all how much candle light reaches it (glow), and look.js lights it.
import * as T from 'three';
import { front } from './gorge.js';

const EVERY = 6.5;
export function makeCandles({ gorge, low }) {
  const list = [], bins = new Map(), key = (x, z) => Math.floor(x / 8) * 8192 + Math.floor(z / 8); let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const put = (x, z) => { const o = gorge.near(x, z); if (!o || o.d < 0.25) return; const c = { x, z, y: gorge.ground(x, z, o) }; list.push(c); const k = key(x, z); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(c); };
  gorge.walls.forEach((W, side) => { let next = side ? EVERY / 2 : 1; for (const p of W) { if (p.s < next || (p.s > gorge.exit + 4 && p.s < gorge.exit + 62) || p.s > gorge.exit + 190) continue; next = p.s + EVERY * (0.9 + rnd() * 0.2); put(p.x + p.nx * 0.55, p.z + p.nz * 0.55); } });
  for (let b = 7; b < 16.5; b += 1.45) for (let a = -11; a <= 11; a += 1.6) put(...front(a + (rnd() - 0.5) * 0.7, b + (rnd() - 0.5) * 0.6));
  // light at a point that looks along n: 0 dark, 1 right beside a candle
  function glow(x, y, z, nx, ny, nz) {
    let g = 0; const i = Math.floor(x / 8), j = Math.floor(z / 8);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of bins.get((i + a) * 8192 + j + b) ?? []) { const u = c.x - x, v = c.y + 0.35 - y, w = c.z - z, d2 = u * u + v * v + w * w; if (d2 > 90) continue; const d = Math.sqrt(d2), f = (u * nx + v * ny + w * nz) / d; g += (Math.max(0, f) * 0.8 + 0.2) / (0.9 + d2) * (1 - d2 / 90); }
    return Math.min(1, g * 0.62);
  }
  // the bags: folded paper, bright at the bottom where the flame is
  const g = new T.CylinderGeometry(0.135, 0.115, 0.27, 4, 3, true).rotateY(Math.PI / 4).translate(0, 0.135, 0), u = { fire: { value: 0 }, t: { value: 0 } };
  const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: u, vertexShader: 'varying float h;varying float k;uniform float t;void main(){h=position.y/.27;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);float s=instanceMatrix[3][0]*1.7+instanceMatrix[3][2];k=.86+.14*sin(t*7.+s)*sin(t*11.3+s*2.);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying float h;varying float k;uniform float fire;void main(){vec3 c=mix(vec3(1.,.62,.2)*3.4,vec3(1.,.34,.07)*1.1,smoothstep(.1,1.,h));gl_FragColor=vec4(mix(vec3(.5,.42,.32)*.5,c*k,fire),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(); list.forEach((c, i) => o.setMatrixAt(i, M.makeRotationY(rnd() * 3).setPosition(c.x, c.y, c.z))); o.frustumCulled = false; o.visible = false;
  const lamp = new T.PointLight('#ff8a3a', 0, 9, 1.6), group = new T.Group(); group.add(o, lamp); let t = 0, wait = 0, to = null; // one real lamp: it stands at the candle nearest to you, so people are lit as well
  return { group, glow, list, free() { g.dispose(); m.dispose(); o.dispose(); },
    update(x, z, k, dt) {
      t += dt; u.t.value = t; u.fire.value = k; o.visible = k > 0.05; if (k <= 0.05) { lamp.intensity = 0; return 0; }
      if ((wait -= dt) < 0) { wait = 0.3; let m = 1e9; to = null; for (const c of list) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < m) { m = d; to = c; } } if (m > 400) to = null; }
      const fl = 1 + 0.05 * Math.sin(t * 9) * Math.sin(t * 5.3); if (to) lamp.position.lerp(new T.Vector3(to.x, to.y + 0.7, to.z), Math.min(1, dt * 4)); lamp.intensity = to ? k * 11 * fl : 0; return k * fl;
    } };
}
