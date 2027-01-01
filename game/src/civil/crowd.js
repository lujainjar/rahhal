// The people who only sit or stand and wait in the Civil Status office. Each model is posed once and then drawn many times with other clothes,
// so forty of them cost less than four who walk. They breathe and look around: that is done by the graphics card.
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { lampy } from '../abdali/make.js';
import { bones, sit, hipOf } from '../shops/body.js';
import { SEATS, STANDING, QUEUE, toWorld, stand } from './plan.js';

const SHIRTS = ['#7a1f26', '#1f5a4a', '#1f3f6b', '#6b4a86', '#6f5a3a', '#5c6a74', '#d8cfb8', '#2f6f76', '#c9a04a', '#a84f5f', '#dcd6c8', '#b8763a', '#3c4a3a', '#8c8f94', '#26303a', '#efe9da'], PANTS = ['#26303a', '#23262a', '#3a3a3e', '#2e3c49', '#4a4038', '#4b5138', '#4a3526', '#1b1b1e'];
const MODELS = ['omar-student', 'leen-student', 'abu-samer-bus-driver', 'dana', 'hamzeh', 'faris-cashier', 'rima-baker', 'salem'];
const time = { value: 0 };
let sd = 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

function cloth(m, tall, head) {
  const q = new T.MeshStandardMaterial({ map: m.map, side: m.side, alphaTest: m.alphaTest, roughness: 0.8 }), u = { tallM: { value: tall }, headP: { value: head }, crowdT: time }; q.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bindPos,iShirt,iPants;varying vec3 vBind,vShirt,vPants;uniform float tallM,crowdT;uniform vec2 headP;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ vBind=bindPos; vShirt=iShirt; vPants=iPants; float h=bindPos.y/tallM,ph=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7; transformed.y+=sin(crowdT*1.6+ph)*.0045*smoothstep(.55,.8,h)*step(h,.999);
  float k=smoothstep(.83,.865,h),an=(sin(crowdT*.31+ph)+sin(crowdT*.53+ph*2.))*.36*k,c=cos(an),n=sin(an); vec2 p=transformed.xz-headP; transformed.xz=headP+vec2(c*p.x+n*p.y,-n*p.x+c*p.y); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind,vShirt,vPants;uniform float tallM;').replace('#include <map_fragment>', `#include <map_fragment>
{ float h=vBind.y/tallM,x=abs(vBind.x)/tallM,l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); float on=(1.-smoothstep(.81,.825,h))*smoothstep(.03,.05,h)*(1.-smoothstep(.275,.285,x)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vPants,vShirt,smoothstep(.495,.505,h))*(.5+1.15*sqrt(max(l,0.))),on*.92); }`);
  }; q.customProgramCacheKey = () => 'civilcrowd'; return lampy(q, 0.8, 'crowd');
}
// one model in one pose, as shapes that no longer move. yaw 0, feet or seat at 0
function bake(g, seated) {
  const root = clone(g.scene), mix = new T.AnimationMixer(root), idle = g.animations.find((a) => a.name.toLowerCase() === 'idle'); if (idle) { mix.clipAction(idle).play(); mix.update(0.4); } const b = bones(root), hip = b ? hipOf(b, root) : 0.93; root.updateMatrixWorld(true);
  if (seated && b) { root.position.y = 0.1 - hip; root.updateMatrixWorld(true); sit(b, root, 0, { feet: 0.1 }); } root.updateMatrixWorld(true);
  const out = [], v = new T.Vector3(), n = new T.Vector3(), w = new T.Vector3(), H = b?.Head?.getWorldPosition(new T.Vector3()) ?? new T.Vector3();
  root.traverse((q) => { if (!q.isMesh) return; const s = q.geometry, P = s.attributes.position, N = s.attributes.normal, e = new T.BufferGeometry(), p = new Float32Array(P.count * 3), o = new Float32Array(P.count * 3), k = new Float32Array(P.count * 3); s.boundingBox ?? s.computeBoundingBox();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); k.set([v.x, v.y, v.z], i * 3); n.fromBufferAttribute(N, i); w.copy(v).addScaledVector(n, 0.01); if (q.isSkinnedMesh) { q.applyBoneTransform(i, v); q.applyBoneTransform(i, w); } v.applyMatrix4(q.matrixWorld); w.applyMatrix4(q.matrixWorld).sub(v).normalize(); p.set([v.x, v.y, v.z], i * 3); o.set([w.x, w.y, w.z], i * 3); }
    e.setAttribute('position', new T.BufferAttribute(p, 3)); e.setAttribute('normal', new T.BufferAttribute(o, 3)); e.setAttribute('bindPos', new T.BufferAttribute(k, 3)); if (s.attributes.uv) e.setAttribute('uv', s.attributes.uv.clone()); e.setIndex(s.index ? s.index.clone() : null); if (s.groups.length) for (const r of s.groups) e.addGroup(r.start, r.count, r.materialIndex);
    const tall = Math.max(1.5, s.boundingBox.max.y); out.push({ e, m: cloth([q.material].flat()[0], tall, new T.Vector2(H.x, H.z)) }); });
  return out;
}
export function makeCrowd(w, cv, free) {
  const low = w.low, { geo } = w, all = { sit: [], stand: [] }, models = low ? MODELS.slice(0, 5) : MODELS, MAXS = low ? 18 : 46, MAXT = low ? 5 : 14; let ready = false, want = [0, 0, 0], wait = 0, on = false;
  const order = SEATS.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), people = [], col = new T.Color(), O = new T.Object3D();
  async function start() {
    for (const k of models) { const g = await w.gang.people.load(k); await new Promise((f) => setTimeout(f, 30)); for (const pose of ['sit', 'stand']) { const parts = bake(g, pose === 'sit').map(({ e, m }) => { const n = 24, q = new T.InstancedMesh(e, m, n); for (const a of ['iShirt', 'iPants']) e.setAttribute(a, new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); q.count = 0; q.castShadow = false; q.frustumCulled = false; cv.hall.add(q); return q; }); all[pose].push(parts); } }
    // who sits or stands where: each place gets its own person once, and always the same one
    let n = 0; const add = (pose, at, o) => people.push({ pose, at, k: n++ % models.length, shirt: SHIRTS[Math.floor(rnd() * SHIRTS.length)], pants: PANTS[Math.floor(rnd() * PANTS.length)], on: false, ...o });
    for (const s of order) if (!s.keep && n < MAXS) add('sit', s); STANDING.slice(0, MAXT).forEach((q) => { const o = { a: q[0], b: q[1], off: true }; stand(o); add('stand', o, { yaw: q[2] }); }); QUEUE.slice(0, low ? 5 : 8).forEach(([a, b], i) => add('queue', { a, b }, { yaw: Math.PI + (i % 3 ? 0 : 0.5) })); ready = true;
  }
  function draw() {
    for (const pose of ['sit', 'stand']) all[pose].forEach((parts, k) => { const l = people.filter((p) => p.on && p.k === k && (pose === 'sit') === (p.pose === 'sit')).slice(0, 24); for (const q of parts) { l.forEach((p, i) => { const a = p.at; O.position.set(a.a, p.pose === 'queue' ? geo.foot(...toWorld(a.a, a.b)) : geo.civil.Y + (a.h ?? 0), a.b); O.rotation.set(0, p.yaw ?? Math.PI, 0); O.scale.setScalar(0.97 + ((p.k * 7 + i * 3) % 7) * 0.01); O.updateMatrix(); q.setMatrixAt(i, O.matrix); col.set(p.shirt).toArray(q.geometry.attributes.iShirt.array, i * 3); col.set(p.pants).toArray(q.geometry.attributes.iPants.array, i * 3); }); q.count = l.length; q.instanceMatrix.needsUpdate = true; q.geometry.attributes.iShirt.needsUpdate = q.geometry.attributes.iPants.needsUpdate = true; } });
  }
  // put one there or take one away
  function swap(p, v) { if (p.on === v) return false; if (p.pose === 'sit') { if (v) { if (!free.has(p.at)) return false; free.delete(p.at); } else free.add(p.at); } else if (p.pose === 'stand') p.at.off = !v; p.on = v; return true; }
  return {
    start() { if (on) return; on = true; start().catch((e) => console.warn('crowd', e)); }, get ready() { return ready; }, get count() { return people.filter((p) => p.on).length; }, blocks: () => people.filter((p) => p.on && p.pose === 'queue').map((p) => p.at),
    // full: 0 to 1. line: people wait in front of the closed door. inside: you can see it, so they come and go one by one, behind your back
    update(dt, full, line, inside, jump = false) {
      time.value += dt; if (!ready || ((wait -= dt) > 0 && !jump)) return; wait = inside ? 2.5 : 1; want = [Math.round(full * MAXS), full > 0.5 ? Math.round(((full - 0.5) / 0.5) * MAXT) : 0, line ? 8 : 0]; let any = false;
      ['sit', 'stand', 'queue'].forEach((pose, j) => { const l = people.filter((p) => p.pose === pose); let n = l.filter((p) => p.on).length, left = inside ? 1 : 99; for (const p of n < want[j] ? l : [...l].reverse()) { if (!left || n === want[j]) break; if (inside) { const [x, z] = toWorld(p.at.a, p.at.b), c = w.cam, e = c.matrixWorld.elements; if ((x - c.position.x) * -e[8] + (z - c.position.z) * -e[10] > -0.5) continue; } const up = n < want[j]; if (swap(p, up)) { n += up ? 1 : -1; left--; any = true; } } });
      if (any) draw();
    },
  };
}
