// What windows and shop glass really reflect: the street round the player, drawn into a small cube, one side at a time.
// Two cubes: one is shown while the other is being drawn, then they fade over. Computers only; phones keep the painted street in facade.js.
import * as T from 'three';

export function makeMirror({ renderer, scene, city, U, size = 256 }) {
  const rt = [0, 1].map(() => new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }));
  const cam = new T.CubeCamera(0.3, 200, rt[0]), at = new T.Vector3(1e9, 0, 0), next = new T.Vector3();
  cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem();
  let side = -1, back = 1, wait = 0, dirty = true, px = 0, pz = 0, v = 0; // v: how fast the player moves, metres a second
  U.cubeA.value = U.cubeB.value = rt[0].texture;
  const hidden = [];
  function draw(i) {
    const was = renderer.getRenderTarget(), sh = renderer.shadowMap.needsUpdate, t = rt[back];
    for (const o of scene.children) if (o.visible && o !== city.root && !o.isLight) { o.visible = false; hidden.push(o); } // nobody walks or drives in a mirror that stands still
    for (const c of city.cells.values()) if (c.g) for (const m of c.g.children) m.visible = m.userData.near !== false && c.d < 200 && !m.userData.small;
    const poolWas = city.simple(true);
    renderer.shadowMap.needsUpdate = false; t.texture.generateMipmaps = i === 5;
    cam.position.copy(next); cam.updateMatrixWorld(true);
    renderer.setRenderTarget(t, i); renderer.clear(); renderer.render(scene, cam.children[i]);
    renderer.setRenderTarget(was); renderer.shadowMap.needsUpdate = sh; city.simple(false, poolWas);
    for (const o of hidden) o.visible = true; hidden.length = 0;
  }
  return {
    again() { dirty = true; },
    // all sides at once, no fading (for test pictures)
    now(x, y, z) { next.set(x, y, z); for (let i = 0; i < 6; i++) draw(i); at.copy(next); dirty = false; side = -1; U.cubeA.value = U.cubeB.value = rt[back].texture; for (const v of [U.atA, U.atB]) v.value.set(x, y, z, 1); U.fade.value = 1; back = 1 - back; },
    // before the picture is drawn; dt in seconds. Returns true if it drew something
    step(x, y, z, dt) {
      if (dt > 0) { v += (Math.min(60, Math.hypot(x - px, z - pz) / dt) - v) * 0.1; px = x; pz = z; }
      if (U.fade.value < 1) { U.fade.value = Math.min(1, U.fade.value + dt * 1.6); if (U.fade.value === 1) { U.cubeA.value = U.cubeB.value; U.atA.value.copy(U.atB.value); } return false; }
      if (side < 0) {
        if (wait-- > 0 || (!dirty && Math.hypot(x - at.x, z - at.z) < 7 + v * 1.6)) return false; // in a fast car the mirror is drawn less often than every few metres
        next.set(x, y, z); side = 0; dirty = false; wait = 0;
      }
      if (wait-- > 0) return false;
      draw(side); wait = 2; // one side in every third picture
      if (++side < 6) return true;
      side = -1; wait = 20; at.copy(next);
      U.cubeB.value = rt[back].texture; U.atB.value.set(next.x, next.y, next.z, 1); U.fade.value = 0; back = 1 - back;
      return true;
    },
  };
}
