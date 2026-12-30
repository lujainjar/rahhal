// The picture on phones: the city is drawn once, then one last step does colour, contrast and the dark corners straight to the screen.
// Computers use the longer chain in main.js (soft shade in corners, sun rays, glow, smooth edges).
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function lightPicture({ renderer, scene, cam }) {
  const target = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true });
  const main = target(); main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
  let extra = null, swap = null, last = null, w = 4, h = 4, pr = 1;
  const quad = new FullScreenQuad();
  const size = () => { const a = Math.round(w * pr), b = Math.round(h * pr); main.setSize(a, b); extra?.setSize(a, b); };
  return {
    // the same names as the long chain has, so the rest of main.js does not care which one runs
    beautyRenderTarget: main, configuration: {}, enabled: true,
    setSize(a, b) { w = a; h = b; size(); }, setPixelRatio(v) { pr = v; size(); },
    use(s, l) { swap = s; last = l; last.material.toneMapped = true; },
    render() {
      if (this.enabled) { renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, cam); }
      let from = main;
      if (swap.enabled) { // high up: the satellite picture takes over from the far city
        if (!extra) { extra = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }); size(); }
        swap.uniforms.tDiffuse.value = main.texture; quad.material = swap.material; renderer.setRenderTarget(extra); quad.render(renderer); from = extra;
      }
      last.uniforms.tDiffuse.value = from.texture; quad.material = last.material; renderer.setRenderTarget(null); quad.render(renderer);
    },
  };
}
