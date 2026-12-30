// The tall towers of Abdali, seen from the whole city. Each tower draws itself (tower-*.js) in three versions: near, mid, far. This file puts them on the land, changes the version, and tells the game how high the roofs are.
import * as T from 'three';
import { Make, canvas, night } from './make.js';
import { TOWERS } from './plan.js';
import { TOWERS_T1 } from './tower-t1.js';
import { TOWERS_T2 } from './tower-t2.js';
import { TOWERS_T3456 } from './tower-t3456.js';

const LIST = [...TOWERS_T1, ...TOWERS_T2, ...TOWERS_T3456].filter((t) => TOWERS[t.id]);
const NEAR = 250, MID = 1500, HIGH = 5000; // metres from the eye. HIGH: from up there the city is only a picture
// what all towers use. Nothing here is made for indoors, so nothing glows at night by mistake
function shared() {
  const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o });
  let s = 97; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const stone = canvas(512, 512, (g, W) => { const h = W / 8; for (let j = 0; j < 8; j++) for (let x = -((j * 61) % 110); x < W; ) { const w = 90 + r() * 60, v = 224 + r() * 28; g.fillStyle = `rgb(${v},${v * 0.985},${v * 0.96})`; g.fillRect(x, j * h, w, h); g.fillStyle = 'rgba(70,60,48,.45)'; g.fillRect(x, j * h, 1.5, h); g.fillRect(x, j * h, w, 1.5); x += w; } });
  stone.repeat.set(1 / 4.8, 1 / 4.8);
  const beacon = new T.MeshBasicMaterial({ vertexColors: true }); beacon.onBeforeCompile = (q) => { q.uniforms.nightN = night; q.fragmentShader = q.fragmentShader.replace('void main() {', 'uniform float nightN;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight*=.25+2.2*nightN;\n#include <opaque_fragment>'); }; beacon.customProgramCacheKey = () => 'abbeacon';
  return { tplain: S({ roughness: 0.6, metalness: 0.1 }), tmetal: S({ roughness: 0.55, metalness: 0.35 }), tstone: S({ map: stone, roughness: 0.85 }), tdark: S({ roughness: 0.45, metalness: 0.1 }), tglow: new T.MeshBasicMaterial({ vertexColors: true }), beacon };
}
// phones see the city only to 1,300 m. The towers fade later, so the skyline keeps them
const farther = (m) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.86*smoothstep(fogNear,fogFar*2.6,vFogDepth));'); }; m.customProgramCacheKey = () => key + 'far'; return m; };

export function makeTowers({ scene, geo, low }) {
  const group = new T.Group(), mats = shared(), all = []; scene.add(group); let asked = 0;
  if (low) for (const m of Object.values(mats)) farther(m);
  for (const t of LIST) {
    const xs = t.outline.map((p) => p[0]), zs = t.outline.map((p) => p[1]), box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], zero = Math.min(...t.outline.map(([x, z]) => geo.hill(x, z)));
    all.push({ t, box, zero, x: (box[0] + box[2]) / 2, z: (box[1] + box[3]) / 2, on: 'far', made: {}, flat: false });
  }
  const make = (q, level) => {
    const own = q.t.materials(low); for (const n in own) mats[n] ??= low ? farther(own[n]) : own[n];
    const k = new Make(); q.t.build({ k, level, low, ground: (x, z) => geo.ground(x, z) - q.zero }); const g = k.out(mats, level === 'far' ? /^$/ : /^(?!tglow|beacon)/);
    g.position.y = q.zero; g.updateMatrixWorld(true); g.visible = false; group.add(g); q.made[level] = g; return g;
  };
  const show = (q) => { const l = q.made[q.on] ? q.on : q.made.mid ? 'mid' : 'far'; for (const n in q.made) q.made[n].visible = n === l; };
  for (const q of all) { make(q, 'far'); show(q); }
  // roof heights for flying and the camera, as soon as the map piece is there. The game answers with the first outline it finds, so these go in front, the first of the list first
  const roofs = (q, o) => { q.flat = true; geo.floorOf(o); o.top = q.zero + Math.max(...q.t.tops.map((s) => s.top)); [...q.t.tops].reverse().forEach((s, i) => { const f = Object.assign(geo.block(s.p), { id: `${q.t.id}-top-${i}`, y: o.y, top: q.zero + s.top, floors: 1 }); for (const l of geo.bh.values()) { const j = l.indexOf(f); if (j > 0) { l.splice(j, 1); l.unshift(f); } } }); };
  // flying down fast, the game lets you sink into a tall roof (it pushes back gently, and high up you are quick). Who came from above stays on top. From the side nothing changes
  const ids = new Set(LIST.map((t) => t.id)); let was = -1e9;
  const stay = (at) => { const b = geo.inside(at.x, at.z); if (b?.top && ids.has(String(b.id).split('-top')[0])) { const lo = b.top + 3.5; if (at.y < lo && was > lo - 4) at.y = lo; } was = at.y; };
  return { group, all, list: LIST,
    update(cam, alt, at) {
      if (at) stay(at);
      group.visible = alt < HIGH; const e = cam.position; let built = false;
      for (const q of all) {
        if (!q.flat) { const o = geo.mine?.find((b) => String(b.id) === q.t.id); if (o) roofs(q, o); }
        if (!group.visible) continue;
        const d = Math.hypot(Math.max(q.box[0] - e.x, 0, e.x - q.box[2]), Math.max(q.box[1] - e.z, 0, e.z - q.box[3]), Math.max(0, e.y - q.zero - q.t.h)), m = (a, l) => d < a * (q.on === l ? 1.06 : 1); // a little slack, so that it does not jump to and fro
        const want = m(NEAR, 'near') ? 'near' : m(MID, 'mid') || (q.on === 'near' && d < MID) ? 'mid' : 'far';
        if (want !== 'far' && !q.made.mid && !built) { make(q, 'mid'); built = true; }
        if (want === 'near' && !q.made.near && !built) { if (q.flat) { make(q, 'near'); built = true; } else if (asked++ % 60 === 0) geo.need(q.box[0], q.box[1], q.box[2], q.box[3]); }
        if (want !== q.on || built) { q.on = want; show(q); }
      }
      return built;
    } };
}
