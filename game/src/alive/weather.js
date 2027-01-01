// Rain: drops round the camera, rings on the ground, umbrellas, wet streets, a grey sky and the sound.
//   weather.start(seconds) / weather.stop()      weather.rain 0 to 1, weather.wet 0 to 1 (the streets dry slowly)
import * as T from 'three';
import { wetness } from '../city/facade.js';

export function makeWeather(w, { held }) {
  const { scene, cam, geo, pos, low } = w, N = low ? 800 : 2600, R = low ? 26 : 34; let left = 0, rain = 0, wet = 0, t = 0, snd = null;
  /* ---------- drops ---------- */
  const g = new T.BufferGeometry(), P = new Float32Array(N * 6), E = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); P.set([x, y, z, x, y, z], i * 6); E[i * 2 + 1] = 1; }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('e', new T.BufferAttribute(E, 1));
  const U = { t: { value: 0 }, c: { value: new T.Vector3() }, a: { value: 0 }, col: { value: new T.Color('#c9d3dc') }, floor: { value: -1e4 } };
  const drops = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `uniform float t;uniform vec3 c;attribute float e;varying float v;void main(){vec3 s=vec3(${R}.,18.,${R}.);vec3 p=position*s;p.y-=t*13.;p.x+=t*1.4;p=mod(p-c,s)-s*.5+c;p.y+=5.;p+=vec3(-.05,.5,0.)*e;vec4 q=modelViewMatrix*vec4(p,1.);v=(1.-e)*.9*smoothstep(1.,2.5,-q.z)*smoothstep(${R / 2}.,6.,length(q.xyz));gl_Position=projectionMatrix*q;}`,
    fragmentShader: 'uniform vec3 col;uniform float a;varying float v;void main(){gl_FragColor=vec4(col,a*v);}' })); drops.frustumCulled = false; drops.visible = false; drops.renderOrder = 5; scene.add(drops);
  /* ---------- rings where drops hit the ground ---------- */
  const M = low ? 36 : 120, ring = new T.InstancedMesh(new T.RingGeometry(0.7, 1, 14).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#dfe7ee', transparent: true, opacity: 0.3, depthWrite: false }), M), rs = Array.from({ length: M }, () => ({ t: Math.random(), x: 0, y: -99, z: 0 })), m4 = new T.Matrix4(); ring.frustumCulled = false; ring.visible = false; scene.add(ring);
  /* ---------- umbrellas ---------- */
  const top = new T.ConeGeometry(0.58, 0.24, 8, 1, true).translate(0, 2.06, 0), pole = new T.CylinderGeometry(0.011, 0.011, 1.15, 6).translate(0, 1.56, 0), MAX = low ? 12 : 34;
  const um = [new T.InstancedMesh(top, new T.MeshStandardMaterial({ roughness: 0.55, side: T.DoubleSide, flatShading: true }), MAX), new T.InstancedMesh(pole, new T.MeshStandardMaterial({ color: '#25272a', roughness: 0.5 }), MAX)], COL = ['#15171b', '#1e2a44', '#5a1b22', '#1b1b1e', '#22403a', '#7a6a4e', '#2a2d33'].map((c) => new T.Color(c)), Q = new T.Quaternion(), O = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  for (const m of um) { m.frustumCulled = false; m.castShadow = true; m.visible = false; scene.add(m); } um[0].setColorAt(0, COL[0]);
  const indoors = () => !!(geo.rooms?.at(pos.x, pos.z) || geo.mall?.me || geo.taj?.me || geo.civil?.me);
  function sound() {
    const C = w.sound?.context; if (!C || C.state !== 'running') return; if (!snd) { const b = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.55 + (Math.random() < 0.004 ? 2.2 : 0)); const s = C.createBufferSource(), f = C.createBiquadFilter(), o = C.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.35; o.gain.value = 0; s.connect(f).connect(o).connect(w.sound.out); s.start(); snd = { f, o }; }
    const inn = indoors() || w.ride; snd.o.gain.setTargetAtTime(rain * (inn ? 0.045 : 0.13), C.currentTime, 0.4); snd.f.frequency.setTargetAtTime(inn ? 620 : 2400, C.currentTime, 0.3);
  }
  const api = {
    get rain() { return rain; }, get wet() { return wet; }, get on() { return left > 0; },
    start(s = 200) { left = s; }, stop() { left = 0; },
    // straight to rain or dry, for a jump of the clock and for tests
    now(on) { left = on ? 200 : 0; rain = wet = on ? 1 : 0; },
    update(dt) {
      if (held()) left = 0; else if (left > 0) left -= dt; t += dt;
      const to = left > 0 ? 1 : 0; rain += Math.sign(to - rain) * Math.min(Math.abs(to - rain), dt / (held() ? 3 : 10)); wet = Math.max(0, Math.min(1, wet + (rain > 0.25 ? dt / 14 : -dt / (held() ? 8 : 70)))); wetness.wet.value = wet; wetness.rain.value = rain; wetness.t.value = t % 1000;
      const see = rain > 0.02 && w.alt < 120, out = see && !indoors(); drops.visible = out; ring.visible = out && w.alt < 15; U.t.value = t % 1000; U.c.value.copy(cam.position); U.a.value = rain * (w.time.name === 'night' ? 0.2 : 0.34); sound();
      if (rain > 0) { w.scene.fog.far *= 1 - 0.72 * rain; }
      if (ring.visible) { ring.material.opacity = 0.28 * rain; rs.forEach((r, i) => { if ((r.t += dt * 3.2) > 1) { const a = Math.random() * 6.28, d = 1 + Math.random() * 8, f = w.yaw; r.t = Math.random() * 0.2; r.x = pos.x + Math.sin(a) * d + Math.sin(f) * 4; r.z = pos.z + Math.cos(a) * d + Math.cos(f) * 4; r.y = geo.inside(r.x, r.z) ? -99 : geo.foot(r.x, r.z, pos.y) + 0.025; } const k = 0.02 + r.t * 0.075; ring.setMatrixAt(i, m4.makeScale(k, 1, k).setPosition(r.x, r.y, r.z)); }); ring.instanceMatrix.needsUpdate = true; }
      let n = 0; if (rain > 0.25 && w.alt < 120) for (const p of w.life.people) {
        if (n >= MAX) break; p.umb ??= /-kid$/.test(p.w) ? 0 : Math.random() < 0.55 ? 1 : 0; if (!p.umb || p.down || p.flee || p.own) continue;
        const s = p.scale ?? 1; V.set(p.x + Math.sin(p.yaw) * 0.13 - Math.cos(p.yaw) * 0.16, p.y + (p.up ?? 0), p.z + Math.cos(p.yaw) * 0.13 + Math.sin(p.yaw) * 0.16); m4.compose(V, Q.setFromEuler(O.set(0.07, p.yaw, 0.05, 'YXZ')), S.setScalar(s)); for (const m of um) m.setMatrixAt(n, m4); um[0].setColorAt(n, COL[(p.col ??= Math.floor(Math.random() * 99)) % COL.length]); n++;
      }
      for (const m of um) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } um[0].instanceColor.needsUpdate = true;
    },
  };
  return api;
}
