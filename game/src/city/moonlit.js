// At night the player would be a dark shape. This lifts only the player: their own colours come up a little, with a thin bright edge. It costs no extra light.
//   const m = moonlit(() => me, () => dark);  m(dt) with every picture.   dark: 0 in the day, 1 at night
const U = { value: 0 };
// shops and this one both put something around a material: f.inner says what is inside, so nobody does it twice
export const has = (f, mine) => { for (; f; f = f.inner) if (f === mine) return true; return false; };
export function moonlit(who, dark) {
  const seen = new WeakMap(); let wait = 0;
  const dress = (q) => { if (!q?.isMeshStandardMaterial || has(q.onBeforeCompile, seen.get(q))) return; const a = q.onBeforeCompile, key = q.customProgramCacheKey() + '|moon', f = (s, r) => { a.call(q, s, r); s.uniforms.uMoonlit = U; if (/uniform float uMoonlit/.test(s.fragmentShader)) return; /* a copy of a dressed material: src/south/float.js */ s.fragmentShader = 'uniform float uMoonlit;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); totalEmissiveRadiance += uMoonlit * (diffuseColor.rgb * 0.24 + vec3(0.018, 0.019, 0.022) + vec3(0.5, 0.62, 0.9) * 0.17 * edge * edge * edge); }`); }; f.inner = a; q.onBeforeCompile = f; q.customProgramCacheKey = () => key; seen.set(q, f); q.needsUpdate = true; };
  return (dt) => { U.value += (dark() - U.value) * Math.min(1, dt * 2); if ((wait -= dt) > 0) return; wait = 1; who()?.traverse((o) => { if (o.isMesh) for (const q of [o.material].flat()) dress(q); }); };
}
