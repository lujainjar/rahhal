// Occlusion culling: do not draw what stands behind houses.
// The graphics card is asked, for the box round each piece, "would any dot of this box be seen?". The answer comes one or two pictures later.
import * as T from 'three';

export function makeOcclusion({ renderer, cam }) {
  const gl = renderer.getContext(), items = new Set(), scene = new T.Scene(), fr = new T.Frustum(), M = new T.Matrix4(), old = new T.Vector4();
  const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }));
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  let now = null, n = 0;
  const free = []; // finished questions are used again
  mesh.onBeforeRender = () => gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, now);
  mesh.onAfterRender = () => gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
  const api = {
    on: true, items, hidden: 0,
    add(box) { const it = { box: box.clone().expandByScalar(2.5), q: null, hid: 0, off: false, seen: false, k: n++ % 6, never: false }; items.add(it); return it; },
    remove(it) { if (it.q) gl.deleteQuery(it.q); items.delete(it); },
    // before drawing: read the answers
    read() {
      cam.updateMatrixWorld();
      fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      let h = 0;
      for (const it of items) {
        if (it.q && gl.getQueryParameter(it.q, gl.QUERY_RESULT_AVAILABLE)) { it.hid = gl.getQueryParameter(it.q, gl.QUERY_RESULT) ? 0 : it.hid + 1; free.push(it.q); it.q = null; }
        const seen = fr.intersectsBox(it.box);
        if (!api.on || it.never || !seen || !it.seen) it.hid = 0; // just came into view: draw it first, ask later
        it.seen = seen;
        it.off = it.hid > 1;
        if (it.off) h++;
      }
      api.hidden = h;
    },
    // after drawing: ask again, with the depth of this picture. Hidden pieces every time, visible ones now and then
    ask(target, frame) {
      if (!api.on) return;
      const auto = renderer.autoClear, was = renderer.getRenderTarget(), sh = renderer.shadowMap.needsUpdate;
      renderer.autoClear = false; renderer.setRenderTarget(target); renderer.shadowMap.needsUpdate = false;
      for (const it of items) {
        if (it.q || !it.seen || it.never || (!it.hid && frame % 6 !== it.k)) continue;
        if (it.box.distanceToPoint(cam.position) < 1) { it.hid = 0; continue; }
        now = it.q = free.pop() ?? gl.createQuery();
        it.box.getCenter(mesh.position); it.box.getSize(mesh.scale);
        mesh.matrixWorld.compose(mesh.position, mesh.quaternion, mesh.scale);
        renderer.render(scene, cam);
      }
      renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = sh;
    },
  };
  return api;
}
