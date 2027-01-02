// The animals of Petra and Wadi Rum: camels, a donkey and goats. Shapes: public/south/animals.bin, made by tools/build-animals.py.
// They stand and lie at their place, turn and lower their heads, and you cannot walk through them.
import * as T from 'three';

let file = null; const load = (get) => (file ??= Promise.all([get('animals.json').then((r) => r.json()), get('animals.bin').then((r) => r.arrayBuffer())]).catch((e) => { file = null; throw e; }));
function shape(H, buf) {
  const n = H.n, g = new T.BufferGeometry(), p = new Int16Array(buf, H.at, n * 3), pad = (n * 6 + 3) & ~3, q = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) q[i] = p[i] / 1000;
  g.setAttribute('position', new T.BufferAttribute(q, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, H.at + pad, n * 4), 4, true)); const c = new Uint8Array(buf, H.at + pad + n * 4, n * 4); g.setAttribute('tint', new T.BufferAttribute(c, 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, H.at + pad + n * 8, H.tris * 3), 1)); return g;
}
const U = { t: { value: 0 } };
// the legs of one that walks: each swings from the hip and lifts when it comes forward. A camel moves both legs of one side together, a donkey crosswise
const legs = ({ hip, pace }) => `
      { float down = clamp((${hip.toFixed(2)} - position.y) / ${hip.toFixed(2)}, 0.0, 1.0) * (1.0 - tint.a), front = step(0.0, position.x), left = step(0.0, position.z), ph = uGait.x + 3.14159 * (${pace ? 'left + 0.12 * front' : 'abs(front - left)'}), up = max(0.0, cos(ph));
        transformed.x += down * ${hip.toFixed(2)} * uGait.y * sin(ph) - sin(down * 3.14159) * up * uGait.y * 0.16 * (front * 2.0 - 1.0) * -1.0; transformed.y += down * down * up * uGait.y * 0.3; }`;
function fur(neck, gait = null) { // colour of each corner, and the neck that moves: each animal at its own time
  const m = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  m.customProgramCacheKey = () => `fur ${neck} ${gait ? `${gait.hip} ${gait.pace}` : ''}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = U.t; if (gait) s.uniforms.uGait = gait.u; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 tint; attribute float own; varying vec3 vTint; varying vec3 vAt; uniform float uT;${gait ? ' uniform vec2 uGait;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vTint = tint.rgb * tint.rgb; vAt = position; { float t = uT * (0.8 + own * 0.3) + own * 40.0, k = tint.a, a = k * (0.07 * sin(t * 0.5) + 0.05 * sin(t * 0.83 + 2.0)), b = k * 0.28 * sin(t * 0.21 + own * 9.0) * smoothstep(-0.2, 0.6, sin(t * 0.13));
        vec2 q = transformed.xy - vec2(${neck[0].toFixed(3)}, ${neck[1].toFixed(3)}); transformed.xy = vec2(${neck[0].toFixed(3)}, ${neck[1].toFixed(3)}) + mat2(cos(a), sin(a), -sin(a), cos(a)) * q; float u = transformed.x - ${neck[0].toFixed(3)}, v = transformed.z; transformed.x = ${neck[0].toFixed(3)} + u * cos(b) + v * sin(b); transformed.z = v * cos(b) - u * sin(b); transformed.z *= 1.0 + 0.012 * (1.0 - k) * sin(t * 1.9); }${gait ? legs(gait) : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTint; varying vec3 vAt; float hs(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } float ns(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = diffuse * vTint * 0.74 * (0.78 + 0.28 * ns(vAt * vec3(38.0, 11.0, 38.0)) + 0.18 * ns(vAt * vec3(120.0, 40.0, 120.0)));
      if (vTint.g < 0.03 && vTint.r > 0.9 && vTint.b > 0.9) { float n = (vAt.x + 4.0) / 0.045, i = mod(floor(n), 12.0), z = abs(fract(vAt.y / 0.05) - 0.5) * 2.0, f = fract(n); vec3 red = vec3(0.26, 0.018, 0.02), black = vec3(0.012, 0.01, 0.009), cream = vec3(0.62, 0.5, 0.33);
        vec3 k = i < 3.0 ? red : i < 4.0 ? black : i < 5.0 ? (abs(f - 0.5) * 2.0 < z ? cream : black) : i < 6.0 ? black : i < 9.0 ? red : i < 10.0 ? cream : i < 11.0 ? black : cream; diffuseColor.rgb = k * (0.72 + 0.4 * ns(vec3(vAt.x * 300.0, vAt.y * 300.0, vAt.z * 300.0))); }`);
  };
  return m;
}
// list: [kind, x, z, yaw, size]
export async function makeAnimals(list, y, low, get) {
  const [H, buf] = await load(get), g = new T.Group(), free = [], solid = [], M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
  for (const kind of new Set(list.map((q) => q[0]))) {
    const L = list.filter((q) => q[0] === kind), geo = shape(H[kind], buf), m = fur(H[kind].neck), o = new T.InstancedMesh(geo, m, L.length); geo.setAttribute('own', new T.InstancedBufferAttribute(new Float32Array(L.map((_, i) => (i * 0.618 + 0.13) % 1)), 1));
    L.forEach(([, x, z, yaw, s = 1], i) => { const big = /camel/.test(kind), e = big ? 0.7 : 0.3, c = Math.cos(yaw), d = Math.sin(yaw); let h = y(x, z); if (!big) h = Math.min(h, y(x + e * c, z - e * d)); else if (kind !== 'camel-lying') h = (h + Math.min(y(x + e * c, z - e * d), y(x - e * c, z + e * d))) / 2;
      o.setMatrixAt(i, M.compose(new T.Vector3(x, h - 0.01, z), Q.setFromAxisAngle(UP, yaw), new T.Vector3(s, s, s))); const k = (big ? [[-0.6, 0.62], [0, 0.66], [0.65, 0.6], [1.35, 0.35]] : kind === 'donkey' ? [[-0.3, 0.36], [0.25, 0.36], [0.75, 0.28]] : [[0, 0.3]]); for (const [a, r] of k) solid.push([x + a * s * c, z - a * s * d, r * s]); });
    o.castShadow = !low || /camel/.test(kind); o.receiveShadow = true; o.computeBoundingSphere(); o.boundingSphere.radius += 2; g.add(o); free.push(geo, m, o);
  }
  return { group: g, list, beasts: list.filter((q) => q[0] !== 'donkey').map(([k, x, z]) => [k, x, y(x, z) + 1, z]), push(x, z, r) { for (const [a, b, q] of solid) { const u = x - a, v = z - b, d = Math.hypot(u, v) || 0.01, m = q + r - d; if (m > 0) { x += (u / d) * m; z += (v / d) * m; } } return [x, z]; }, update(dt) { U.t.value += dt; }, free() { for (const o of free) o.dispose(); } };
}

// one that walks: step(seconds, metres a second) moves the legs and says how much the back goes up and down
export async function makeWalker(kind, get, { shade = 1 } = {}) {
  const [H, buf] = await load(get), camel = kind === 'camel', u = { value: new T.Vector2() }, geo = shape(H[kind], buf), m = fur(H[kind].neck, { hip: camel ? 1.08 : 0.68, pace: camel, u }), mesh = new T.InstancedMesh(geo, m, 1); m.color.setScalar(shade); let amp = 0;
  geo.setAttribute('own', new T.InstancedBufferAttribute(new Float32Array([shade * 0.37 % 1]), 1)); mesh.setMatrixAt(0, new T.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, step(dt, v) { const s = Math.abs(v), long = (camel ? 2.1 : 1.1) + s * (camel ? 0.22 : 0.16); amp += (Math.min(camel ? 0.55 : 0.6, s * (camel ? 0.2 : 0.34)) - amp) * Math.min(1, dt * 6); u.value.x = (u.value.x + (v / long) * 6.2832 * dt) % 6.2832; u.value.y = amp; return (camel ? 0.1 : 0.05) * amp * Math.cos(u.value.x * 2); }, free() { geo.dispose(); m.dispose(); mesh.dispose(); } };
}

// where they are: local metres
export function herd(P) {
  const S = P.sites, turn = (c, a, b, r) => [c.x + Math.cos(c.yaw) * a + Math.sin(c.yaw) * b, c.z - Math.sin(c.yaw) * a + Math.cos(c.yaw) * b, c.yaw + r], front = (c, a, b, r) => turn({ x: c.x, z: c.z, yaw: Math.atan2(c.nx, c.nz) }, a, b, r);
  if (P.name === 'petra') { const T_ = { x: -3.07, z: 0, nx: 0.9346, nz: -0.3558 }, g = P.gorge, on = (s, d, r) => { const i = g.S.findIndex((v) => v >= s), [x, z] = g.line[i], [a, b] = g.dir[i]; return [x + b * d, z - a * d, Math.atan2(-b, a) + r]; }, q = P.D.points.qasr;
    return [['camel-lying', ...front(T_, -4, 24, 0.5)], ['camel-lying', ...front(T_, 1.5, 27.5, 0.2)], ['camel', ...front(T_, 6.5, 30, 2.5)], ['donkey', ...on(g.exit + 238, 6.5, 0.5)], ['donkey', ...on(g.exit + 242, 8, 2.4), 0.94], ['donkey', q[0] + 42, q[1] - 27, 1.2], ['donkey', q[0] + 44, q[1] - 30, 0.6, 1.04], ['camel', q[0] + 20, q[1] - 46, 2.6], ['camel-lying', q[0] + 15, q[1] - 43, 2.2], ['goat-grazing', ...front(S.deir, -27, 40, 0.4)], ['goat', ...front(S.deir, -25, 44, 2.4)], ['goat-grazing', ...front(S.deir, -22.5, 41, 3.9), 0.85], ['goat', ...front(S.deir, 24, 38, 3.4), 0.8]]; }
  if (P.sites?.herd !== undefined) return P.sites.herd;
  if (['aqaba', 'jerash', 'ajloun'].includes(P.name)) return [];
  if (P.name === 'sea') return [['camel-lying', 29, -12, -1.9], ['camel', 31, -7, -1.2]];
  const K = S.khazali.line[0]; return [['camel-lying', ...turn(S.tents, -13, 11, 2.2)], ['camel-lying', ...turn(S.tents, -17, 14, 2.5), 1.04], ['camel', ...turn(S.tents, 20, 13, 0.6)], ['camel', ...turn(S.domes, -17, 19, 0.3)], ['camel-lying', ...turn(S.domes, -22, 22, 0.8)], ['camel', -27, 281, 0.5], ['camel-lying', -31, 276, 0.1, 0.97], ['camel', ...turn(S.spring, -8, 9, 1.2)], ['camel', ...turn(S.spring, -12, 12, 0.5), 0.9], ...[[6, 5, 0.3], [8, 7, 2], [7, 9.5, 4], [10, 5, 5.2], [4.5, 8, 1.2], [11, 9, 3.3], [9, 11, 0.8]].map(([a, b, r], i) => [i % 3 ? 'goat-grazing' : 'goat', ...turn(S.spring, a, b, r), 0.86 + (i * 0.37 % 1) * 0.25]), ['camel-lying', K[0] - 11, K[1] - 14, 1.9]];
}
