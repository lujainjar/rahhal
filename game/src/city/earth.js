// What you see from high up: Amman as a satellite photo on its real hills, then Jordan, then the whole Earth.
// Everything here is in kilometres with Rainbow Street at (0,0,0), so the planet fits in one picture.
import * as T from 'three';

const R = 6371, D = Math.PI / 180, LAT = 31.95 * D, LON = 35.9275 * D, KX = 94460, KZ = 110868;
const sl = Math.sin(LAT), cl = Math.cos(LAT);
// Rainbow Street is about 850 m above the sea; the flat photos are drawn at that height
export const SEA = 850;
// a point on the planet, h km above the sea of our map (our ground level counts as zero)
export function onEarth(lat, lon, h, v = new T.Vector3()) {
  const a = lat * D, o = lon * D - LON, r = R + h, x = Math.cos(a) * Math.cos(o), y = Math.sin(a), e = Math.cos(a) * Math.sin(o);
  return v.set(e * r, (x * cl + y * sl) * r - R, (x * sl - y * cl) * r);
}
const CITY = [35.7, 31.8, 36.05, 32.1], MID = [35.3, 31.4, 36.55, 32.5], REGION = [33.7, 29.6, 38.3, 34.3];

export function makeEarth({ renderer, geo, base, low, sky, sunDir, fog }) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.01, 60000), rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: low ? 0 : 4 });
  const TL = new T.TextureLoader(), all = { uFog: { value: fog.color }, uNF: { value: new T.Vector2() }, uUp: { value: 0 }, uSun: { value: sunDir }, uGain: { value: 1 } };
  let ready = false, asked = null;
  const photo = (f, box, o = {}) => new T.ShaderMaterial({
    uniforms: { ...all, map: { value: null }, has: { value: 0 } }, transparent: true, depthTest: !!o.hills, depthWrite: !!o.hills, ...o.mat,
    vertexShader: 'varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vP=(modelViewMatrix*vec4(position,1.)).xyz;vN=normal;gl_Position=projectionMatrix*vec4(vP,1.);}',
    fragmentShader: `uniform sampler2D map;uniform vec3 uFog,uSun;uniform vec2 uNF;uniform float uGain,has,uUp;varying vec2 vU;varying vec3 vP,vN;
void main(){vec4 c=texture2D(map,vU);vec3 k=c.rgb*uGain*${o.gain ?? '1.'};k*=${o.hills ? '.62+.62*max(dot(normalize(vN),uSun),0.)' : '1.'};k*=mix(1.,.03+1.12*smoothstep(-.12,.4,dot(normalize(vN),uSun)),uUp);
float d=length(vP);k=mix(k,uFog,smoothstep(uNF.x,uNF.y,d)*${o.fog ?? '1.'});gl_FragColor=vec4(k,${box ? 'c.a*has' : '1.'});}`,
  });
  // a piece of the planet between two latitudes and longitudes
  function patch([w, s, e, n], N, h) {
    const p = [], u = [], ix = [], nn = [], v = new T.Vector3(), H = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const lon = w + ((e - w) * i) / N, lat = n + ((s - n) * j) / N;
      H.push(h(lat, lon)); onEarth(lat, lon, H.at(-1), v); p.push(v.x, v.y, v.z); u.push(i / N, 1 - j / N);
      v.y += R; v.normalize(); nn.push(v.x, v.y, v.z);
      if (i < N && j < N) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1; ix.push(a, c, b, b, c, c + 1); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
    return g;
  }
  const add = (g, m, order) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return m; };
  const ball = new T.SphereGeometry(R - 0.12, 128, 96);
  { const q = ball.attributes.position, v = new T.Vector3(), u = ball.attributes.uv, m = ball.attributes.normal; for (let i = 0; i < q.count; i++) { onEarth(90 - (1 - u.getY(i)) * 180, u.getX(i) * 360 - 180, -0.12, v); q.setXYZ(i, v.x, v.y, v.z); v.y += R; v.normalize(); m.setXYZ(i, v.x, v.y, v.z); } }
  const mats = {
    globe: add(ball, photo('globe', null, { gain: '1.35', mat: { side: T.DoubleSide } }), 1),
    region: add(patch(REGION, 40, () => -0.05), photo('region', REGION), 2),
    mid: add(patch(MID, 32, () => -0.03), photo('mid', MID), 3),
  };
  // our own ground heights, sinking to the flat photo at the edge of the map
  const { x0, x1, z0, z1, region: S } = geo.meta, ground = (lat, lon) => {
    const x = (lon - 35.9275) * KX, z = (31.95 - lat) * KZ, e = Math.min(x - x0 * S, (x1 + 1) * S - x, z - z0 * S, (z1 + 1) * S - z);
    return e < 100 ? -0.02 : (geo.hill(x, z) - SEA) / 1000 * Math.min(1, e / 1500);
  };
  const cg = patch(CITY, low ? 200 : 320, ground);
  cg.computeVertexNormals();
  mats.city = add(cg, photo('city', CITY, { hills: true }), 4);
  // back of the planet: only the side that faces you is drawn
  mats.globe.side = T.FrontSide;
  { const a = ball.index.array; const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), q = ball.attributes.position, k = Math.floor(a.length / 2 / 3) * 3; A.fromBufferAttribute(q, a[k]); B.fromBufferAttribute(q, a[k + 1]); C.fromBufferAttribute(q, a[k + 2]); const n = B.clone().sub(A).cross(C.clone().sub(A)); if (n.dot(A.setY(A.y + R)) < 0) for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
  // thin clouds
  const cloud = new T.ShaderMaterial({
    uniforms: { ...all, on: { value: 0 }, t: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec3 vW;varying float vD;void main(){vW=position;vec4 p=modelViewMatrix*vec4(position,1.);vD=length(p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float on,t;varying vec3 vW;varying float vD;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(.8,.6,-.6,.8)*p*2.03+3.1;a*=.5;}return s;}
void main(){vec2 p=vW.xz*.11+t;float q=f(p+f(p*.7)*1.3),r=length(vW.xz);float a=smoothstep(.5,.78,q)*on*(1.-smoothstep(70.,150.,r))*smoothstep(1.,4.5,vD);float s=f(p+vec2(.06,-.05)+f(p*.7)*1.3);gl_FragColor=vec4(vec3(1.02,1.,.97)*(1.-.35*smoothstep(-.02,.1,s-q)*.6),a*.85);}`,
  });
  { const m = new T.Mesh(new T.CircleGeometry(150, 48).rotateX(-Math.PI / 2), cloud); m.position.y = 5; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); }
  // the blue edge of the air, and the stars
  const air = new T.ShaderMaterial({
    uniforms: { on: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide,
    vertexShader: 'varying vec3 vP,vC;void main(){vC=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;vP=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(vP,1.);}',
    fragmentShader: `uniform float on;varying vec3 vP,vC;void main(){vec3 d=normalize(vP);float b=length(cross(d,vC))-${R}.;float a=b>0.?exp(-b/70.):exp(b/420.)*.8;gl_FragColor=vec4(vec3(.22,.5,1.)*a*on*.9,1.);}`,
  });
  { const m = new T.Mesh(new T.SphereGeometry(R + 700, 96, 64), air); m.position.y = -R; m.frustumCulled = false; m.renderOrder = 7; scene.add(m); }
  const stars = new T.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthTest: false, depthWrite: false, vertexColors: true });
  {
    const p = [], c = []; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) { const z = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z), b = 0.25 + r() ** 5 * 1.5; p.push(q * Math.cos(a), z, q * Math.sin(a)); c.push(b, b, b * (0.8 + r() * 0.4)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    const m = new T.Points(g, stars); m.frustumCulled = false; m.renderOrder = 0; scene.add(m); scene.userData.stars = m;
  }
  scene.background = sky.hdr;
  scene.backgroundRotation.y = sky.rot;

  // loads the photos once, the first time they can be needed
  function load() {
    return (asked ??= Promise.all([['globe', 'globe'], ['region', 'region'], ['mid', 'mid'], ['city', low ? 'city-low' : 'city']].map(async ([k, f]) => {
      const t = await TL.loadAsync(`${base}earth/${f}.webp`);
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = low ? 4 : 12; mats[k].uniforms.map.value = t; mats[k].uniforms.has.value = 1; renderer.initTexture(t);
    })).then(() => { ready = true; }));
  }
  // back on the ground: the photos leave the graphics memory, and come back by themselves when they are drawn again
  const rest = () => { for (const k in mats) mats[k].uniforms.map.value?.dispose(); };
  const ease = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  return {
    scene, rt, load, rest, mats, get ready() { return ready; },
    size(w, h) { rt.setSize(w, h); },
    draw(c, t) {
      cam.position.copy(c.position).multiplyScalar(0.001); cam.position.y -= SEA / 1000;
      cam.quaternion.copy(c.quaternion);
      cam.fov = c.fov; cam.aspect = c.aspect;
      const h = Math.max(0.02, cam.position.y);
      cam.near = h * 0.05; cam.far = h * 8 + 20000; cam.updateProjectionMatrix();
      const s = scene.userData.stars; s.position.copy(cam.position); s.scale.setScalar(cam.near * 4 + 1);
      const space = ease(18, 130, h);
      scene.backgroundIntensity = 1.2 * (1 - space);
      all.uUp.value = ease(300, 4000, h);
      stars.opacity = ease(30, 160, h);
      air.uniforms.on.value = ease(12, 200, h);
      cloud.uniforms.on.value = ease(1.2, 3.2, h) * (1 - ease(150, 500, h));
      cloud.uniforms.t.value = t * 0.0012;
      all.uNF.value.set(fog.near, fog.far).multiplyScalar(0.001);
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old);
    },
  };
}
