// Billboard impostors: a tree far away is one flat picture that turns to you.
// The pictures are taken from our own 3D trees when the game starts, from three heights: from the side, from above and from high above.
import * as T from 'three';

const KINDS = ['tree', 'cypress', 'palm'], UP = [0.08, 0.62, 1.2];
export function makeImpostors({ K, low }) {
  const C = low ? 128 : 256, geo = {}, info = {};
  const rt = new T.WebGLRenderTarget(C * 3, C * 3, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 });
  KINDS.forEach((k, i) => {
    const b = new T.Box3(); for (const [g] of K[k].parts) { g.computeBoundingBox(); b.union(g.boundingBox); }
    const c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), R = Math.hypot(Math.max(s.x, s.z), s.y) / 2;
    info[k] = { y: c.y, R };
    const g = new T.PlaneGeometry(2, 2); // the corner is in uv, the real size and place are worked out in the shader
    g.setAttribute('kindA', new T.Float32BufferAttribute([0, 0, 0, 0].flatMap(() => [i, c.y, R]), 3));
    g.boundingSphere = new T.Sphere(new T.Vector3(0, c.y, 0), R); g.boundingBox = new T.Box3(new T.Vector3(-R, c.y - R, -R), new T.Vector3(R, c.y + R, R));
    geo[k] = g;
  });
  const mat = new T.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.4, roughness: 0.95 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kindA;varying vec3 vR3,vU3,vF3;varying vec2 vQ;')
      .replace('#include <beginnormal_vertex>', `vec3 iC=(instanceMatrix*vec4(0.,kindA.y,0.,1.)).xyz; vec2 iS=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
vec3 wC=(modelMatrix*vec4(iC,1.)).xyz, F=normalize(cameraPosition-wC); vec3 Rt=normalize(cross(vec3(0.,1.,0.),F)+vec3(1e-5,0.,0.)), Up=cross(F,Rt);
float el=asin(clamp(F.y,-1.,1.)), row=el<.35?0.:el<.9?1.:2.; vR3=Rt;vU3=Up;vF3=F;vQ=position.xy; vec3 objectNormal=F;`)
      .replace('#include <begin_vertex>', 'vec3 off3=(Rt*position.x*iS.x+Up*position.y*mix(iS.y,iS.x,abs(F.y)))*kindA.z; vec3 transformed=vec3(0.);')
      .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(wC+off3,1.);gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wC+off3,1.);')
      .replace('#include <uv_vertex>', '#include <uv_vertex>')
      .replace('void main() {', 'void main() {\n')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvMapUv=(vec2(kindA.x,row)+clamp(position.xy*.5+.5,.01,.99))/3.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR3,vU3,vF3;varying vec2 vQ;')
      .replace('#include <map_fragment>', 'vec4 im=texture2D(map,vMapUv);diffuseColor.rgb*=im.rgb/max(im.a,.2);vec2 tq=fwidth(vMapUv)*' + (C * 3).toFixed(1) + ';diffuseColor.a=im.a*(1.+.3*max(0.,log2(max(max(tq.x,tq.y),1.))));')
      .replace('#include <normal_fragment_begin>', 'vec3 wN=normalize(vR3*vQ.x*1.2+vU3*(vQ.y*1.1+.25)+vF3*.75);vec3 normal=normalize((viewMatrix*vec4(wN,0.)).xyz);vec3 nonPerturbedNormal=normal;float faceDirection=1.;');
  };
  // take the pictures: colour only, no light
  function bake(renderer) {
    const sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), tone = renderer.toneMapping, col = renderer.getClearColor(new T.Color()), al = renderer.getClearAlpha(), was = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.toneMapping = T.NoToneMapping; renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.clear();
    KINDS.forEach((k, i) => UP.forEach((e, j) => {
      const { y, R } = info[k], ms = K[k].parts.map(([g, m]) => { const q = new T.MeshBasicMaterial({ map: m.map ?? null, vertexColors: true, alphaTest: m.map ? 0.42 : 0, side: T.DoubleSide }); if (!m.map) q.color.setScalar(0.75); return new T.Mesh(g, q); });
      sc.clear(); sc.add(...ms);
      cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.updateProjectionMatrix();
      cam.position.set(0, y + Math.sin(e) * 40, Math.cos(e) * 40); cam.lookAt(0, y, 0);
      rt.viewport.set(i * C, j * C, C, C); rt.scissor.copy(rt.viewport); rt.scissorTest = true; renderer.setRenderTarget(rt);
      renderer.render(sc, cam);
      for (const m of ms) m.material.dispose();
    }));
    rt.scissorTest = false; rt.viewport.set(0, 0, C * 3, C * 3);
    renderer.toneMapping = tone; renderer.setClearColor(col, al); renderer.autoClear = auto; renderer.setRenderTarget(was);
  }
  return { geo, mat, bake, rt };
}
