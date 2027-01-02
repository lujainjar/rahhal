// The whole city: index.html starts here. Add ?low for phones, ?at=x,z to start somewhere.
import { moonlit } from './moonlit.js';
import { makeTime, glowMat } from './time.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';
import { oldLook } from './oldlook.js';
import { makeCity } from './city.js';
import { makeLandmarks } from './landmarks.js';
import { makeAbdali } from '../abdali/index.js';
import { makeTaj } from '../taj/index.js';
import { makeCivil } from '../civil/index.js';
import { makeLife } from './life.js';
import { makeEarth } from './earth.js';
import { makeBuses } from './buses.js';
import { makeLightPosts } from './lightposts.js';
import { makeBusUI } from './busui.js';
import { makeSound } from './sound.js';
import { makeMirror } from './mirror.js';
import { hud as onScreen } from '../ui/hud.js';
import { lightPicture } from './lightpicture.js';
import { low, phone, makeQuality } from './quality.js';
import { smallPictures, lightShadows, picture, makeSweeper, makeTidy } from './lighter.js';
import { safe } from '../game/safe.js';
import { story as saved, where } from '../story/state.js';
import { groundAt } from './underfoot.js';
import { makeTags } from './tags.js';
import { hero } from '../ui/hero.js';
import { design } from '../ui/designer.js';
import { body } from '../characters/body.js';
import places from '../../content/places.json';
import { jumper, until, UP, G } from '../moves/jump.js';
import { mover } from '../moves/layer.js';
import { stride } from '../moves/feet.js';

const $ = (i) => document.getElementById(i), q = new URLSearchParams(location.search), 
  base = import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
safe.watch(renderer);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = low ? T.PCFShadowMap : T.PCFSoftShadowMap;
if (low) smallPictures(1024); else smallPictures(Infinity); // computers: only remembers the models, for makeSweeper
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.prepend(renderer.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.12, 9000);
const shadows = lightShadows(renderer, scene);
scene.fog = new T.Fog('#c9d3dc', 250, low ? 1050 : 3900);
const tex = (f, srgb) => {
  const t = picture(`${base}tex/${f}.webp`, low ? (f === 'shops' ? 1024 : 512) : 0);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = low ? 4 : 12;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  return t;
};
// the crowd, the finer cars: not needed for the first picture, so they wait until it is there
let begin; const begun = new Promise((r) => (begin = r));
const loadHero = (h) => new GLTFLoader().loadAsync(`${base}people/${h.model}.glb`).then((g) => Object.assign(g, { of: h }));
const sunDir = new T.Vector3(-0.6, 0.62, 0.5).normalize();
await Promise.all([document.fonts.load('800 80px Tajawal', 'مخبز')]).catch(() => {});
const [hdr, girl, city] = await Promise.all([
  new HDRLoader().loadAsync(base + 'tex/sky.hdr'),
  loadHero(hero.now),
  makeCity({ shadows, scene, renderer, cam, base, tex, low, ...(safe.light ? { near: 200, far: 700 } : {}) }),
]);
hdr.mapping = T.EquirectangularReflectionMapping;
let skyRot = 0;
{
  const { width: W, height: H, data: d } = hdr.image;
  let m = 0, mi = 0;
  for (let i = 0; i < (W * H) / 2; i++) { const l = T.DataUtils.fromHalfFloat(d[i * 4]); if (l > m) { m = l; mi = i; } }
  const rot = (((mi % W) / W - 0.5) * Math.PI * 2) - Math.atan2(sunDir.z, sunDir.x);
  skyRot = rot;
  scene.background = scene.environment = hdr;
  scene.backgroundRotation.y = scene.environmentRotation.y = rot;
  scene.environmentIntensity = 1.0;
  scene.backgroundIntensity = 1.2;
}
const sun = new T.DirectionalLight('#ffdcae', 4.7);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(low ? 1536 : 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06;
const SR = low ? 60 : 105, FOG = { near: oldLook ? 250 : 45, far: low ? 1050 : 3900 };
const earth = makeEarth({ renderer, geo: city.geo, base, low, sunDir, fog: scene.fog, sky: { hdr, rot: skyRot } });
Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 420 });
const hemi = new T.HemisphereLight('#dfe9f5', '#c9a57a', 0.42);
scene.add(sun, sun.target, hemi);

await city.geo.need(-1500, -1350, -1250, -1100).then(() => city.geo.need(560, -720, 1200, 120));
makeLandmarks({ scene, geo: city.geo, tex, extra: city.mats.extra, base, low });
const abdali = makeAbdali({ scene, city, tex, low, renderer });
const taj = makeTaj({ scene, city, tex, low, abdali }); // Taj Mall
const civil = makeCivil({ scene, city, low }); // the Civil Status office in Tabarbour
const life = makeLife({ shadows, scene, city, low, loadModel: (w) => begun.then(() => new GLTFLoader().loadAsync(`${base}people/${w}.glb`)) });

const lights = makeLightPosts({ scene, geo: city.geo, low });
const buses = await makeBuses({ scene, city, life, low, base, begun });

/* ---------- the walker ---------- */
const { geo } = city; let me, mixer, act, meOf, move, leap = jumper();
function become(g) {
  const old = me; me = g.scene; meOf = g.of;
  me.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  mixer = new T.AnimationMixer(me); act = Object.fromEntries(g.animations.map((a) => [a.name.toLowerCase(), mixer.clipAction(a)]));
  for (const k of ['idle', 'walk', 'run']) { act[k].play(); act[k].setEffectiveWeight(k === 'idle' ? 1 : 0); }
  body.apply(me, g.of.id, hero.look); leap = jumper(g.of.id); move = mover(me, mixer, { ground: (x, z, y) => geo.foot(x, z, y), push: (x, z, r) => city.push(x, z, r), shape: () => body.pose(me), pace: () => climb, feet: () => !(air || air2 || ride || world_.hold || buses.riding || dist > 60) }); { const m = move, o = me; m?.after.push(() => buses.sit(o, m)); } mixer.update(0); body.pose(me);
  if (old) {
    me.position.copy(old.position); me.rotation.copy(old.rotation); me.visible = old.visible; scene.remove(old);
    old.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } } });
    renderer.shadowMap.needsUpdate = true;
  }
  scene.add(me);
}
become(girl);
// the player picked the other one: swap on the spot, unless they changed their mind while it loaded
const swapHero = async () => { const h = hero.now; if (h === meOf) return; try { const g = await loadHero(h); if (hero.now === h && meOf !== h) become(g); } catch (e) { console.warn('character', h.id, e); } };
hero.on(swapHero);
// for things that need the walker: hold = { x, y, z, face, off } keeps them in one place (a chair); pose = what to do after the walking animation; tick = every picture
// lock(x, z): while set, says where the walker may be put (jail); slow: 1 is normal time; pace: how fast the player may walk, less than 1 in the middle of a blow
const world_ = { hold: null, pose: [], tick: [], lock: null, slow: 1, pace: 1, far: null }; // far: a place outside the map with its own ground and haze
// the design window: it borrows the character, and the city waits
async function designHero(start) {
  await swapHero();
  const before = window.indoors; window.indoors = () => {};
  await design({ renderer, sky: { hdr, rot: skyRot }, base, me, mixer, act, start });
  window.indoors = before; if (!start) city.changed = true;
}
const pos = new T.Vector3(); let yaw = 0, pitch = 0.1, dist = 3.6, face = 0, speed = 0, vy = 0, air = 0, flying = null;
async function go(x, z, y = null) {
  if (world_.lock && !world_.lock(x, z)) return;
  if (world_.far && !world_.far.inside(x, z)) world_.far.leave(); // back to Amman from Petra or Wadi Rum
  if (window.world?.buses.riding) world.buses.leave(), await 0;
  world_.hold?.off?.();
  await geo.need(x - 80, z - 80, x + 80, z + 80);
  [x, z] = city.push(x, z, 0.4);
  if (Math.hypot(x - pos.x, z - pos.z) > 600) city.tidy();
  pos.set(x, geo.foot(x, z), z);
  if (y !== null) yaw = face = y;
  city.changed = true;
}
// into a bus and out of it (key B). Inside, the bus carries the walker
const getOn = (c) => { buses.board(c); distT = Math.max(distT, 11); pitch = Math.max(pitch, 0.22); yaw = c.yaw; speed = 0; };
buses.on((what) => { if (what === 'leave') queueMicrotask(() => { const [x, z] = buses.out; pos.set(x, geo.foot(x, z), z); distT = 3.6; air = vy = 0; }); });
const busUI = makeBusUI({ buses, base, go: (x, z, y) => { if (air2) { fp.set(x, 0, z); setFly(false); } distT = Math.min(distT, 3.6); go(x, z, y); }, pos: () => (air2 ? fp : pos), enter: getOn, exit: () => buses.leave() });
let tick = 0;
let ride = null; // ride: what the player sits in, see src/drive. (dt, forward, right) => { x, y, z, face, v }
const key = {}, st = { x: 0, y: 0 }; let jump = false, runToggle = false;
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) return; key[e.code] = 1; if (e.code === 'KeyF' && !e.repeat) setFly(!air2); if (e.code === 'Equal' || e.code === 'NumpadAdd') zoom(-240); if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoom(240); if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'Space' && !e.repeat) jump = true; });
addEventListener('keyup', (e) => (key[e.code] = 0));
addEventListener('blur', () => { for (const k in key) key[k] = 0; });
const cv = renderer.domElement;
const MAXD = 2.6e7, lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// how far out we are: 1.8 m behind the walker up to 26,000 km above Amman. distT is where the wheel wants to be
let intro = 0, seen = 0;
const skip = () => { if (intro) { intro = 0; distT = 3.6; document.body.classList.remove('intro'); } };
for (const e of ['pointerdown', 'wheel', 'keydown']) addEventListener(e, skip, { capture: true });
let climb = 1, distT = 3.6, air2 = false, alt = 2, shown = 1;
const fp = new T.Vector3(), fv = new T.Vector3(), lift = { up: 0 };
function zoom(d) { distT = clamp(distT * Math.exp(d * (distT < 14 ? 0.0013 : 0.0021)), 1.8, world_.lock ? 9 : MAXD); if (distT > 14) earth.load(); }
function setFly(on) {
  if (on === air2 || ride || (on && (buses.riding || world_.lock))) return;
  air2 = on;
  if (on) { earth.load(); fp.copy(pos); fp.y += 4; fv.set(0, dist > 60 ? 0 : 16, 0); if (distT < 60) { distT = Math.max(distT, 5); pitch = Math.max(pitch, 0.25); } }
  else { go(fp.x, fp.z); distT = 3.6; pitch = 0.1; }
  $('fly').textContent = on ? 'Land' : 'Fly';
  document.body.classList.toggle('flying', on);
}
const touch = new Map(); let moved = 0, pinch = 0;
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; });
const lift_ = (e) => { touch.delete(e.pointerId); pinch = 0; };
cv.addEventListener('pointerup', lift_); cv.addEventListener('pointercancel', lift_);
cv.addEventListener('pointermove', (e) => {
  if (!touch.has(e.pointerId)) return;
  const o = touch.get(e.pointerId), dx = e.clientX - o[0], dy = e.clientY - o[1];
  touch.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (touch.size > 1) { const [a, b] = [...touch.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom((pinch - l) * 5); pinch = l; return; }
  yaw -= dx * 0.0045; pitch = clamp(pitch + dy * 0.0035, air2 ? -1.2 : -0.5, air2 ? 1.5 : 1.2);
});
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(clamp(e.deltaY * (e.deltaMode ? 33 : 1), -200, 200)); }, { passive: false });
// double click on the city from above: come down there
cv.addEventListener('dblclick', (e) => {
  if (alt < 60 || alt > 60000) return;
  const d = new T.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(cam).sub(cam.position).normalize(), o = cam.position;
  let y = pos.y, x, z;
  for (let i = 0; i < 8; i++) { const t = (y - o.y) / d.y; if (!(t > 0)) return; x = o.x + d.x * t; z = o.z + d.z * t; y = geo.hill(x, z); }
  if (!inMap(x, z)) return;
  fp.set(x, y, z); if (!air2) air2 = true; setFly(false);
});
const MB = geo.meta, inMap = (x, z) => world_.far ? world_.far.inside(x, z) : x > MB.x0 * MB.region + 200 && x < (MB.x1 + 1) * MB.region - 200 && z > MB.z0 * MB.region + 200 && z < (MB.z1 + 1) * MB.region - 200;
$('fly').onclick = () => { setFly(!air2); $('fly').blur(); };
for (const [i, f] of [['in', () => zoom(-28)], ['out', () => zoom(28)], ['up', () => (lift.up = 1)], ['down', () => (lift.up = -1)]]) {
  let t = 0; const b = $(i), stop = () => { clearInterval(t); t = 0; lift.up = 0; };
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); f(); t = setInterval(f, 30); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop;
  b.onkeydown = (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); f(); f(); f(); lift.up = 0; } };
}
const pad = $('pad'), kn = pad.firstElementChild, mv = (e) => {
  const r = pad.getBoundingClientRect(); let a = (e.clientX - r.left - 60) / 50, b = (e.clientY - r.top - 60) / 50; const l = Math.max(1, Math.hypot(a, b));
  st.x = a / l; st.y = b / l; kn.style.transform = `translate(${st.x * 36}px,${st.y * 36}px)`;
};
pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); mv(e); };
pad.onpointermove = (e) => pad.hasPointerCapture(e.pointerId) && mv(e);
pad.onpointerup = pad.onpointercancel = () => { st.x = st.y = 0; kn.style.transform = ''; };
$('jump').onpointerdown = () => (jump = true); $('jump').onclick = (e) => { if (!e.detail) jump = true; }; // the finger going down is enough
const runButton = $('run');
runButton.onclick = () => { runToggle = !runToggle; runButton.setAttribute('aria-pressed', String(runToggle)); };
const list = $('places');
places.forEach((p, i) => list.add(new Option(`${p.en} · ${p.ar}`, i)));
list.onchange = () => { const p = places[list.value]; if (air2) { fp.set(p.x, 0, p.z); setFly(false); } distT = Math.min(distT, 3.6); go(p.x, p.z, p.yaw ?? 0); list.blur(); };

let near = 0; // how far the camera is behind you now
const each = []; // other parts of the game that move with every picture, for example src/drive
function step(dt) {
  for (const f of each) f(dt);
  if (intro) {
    // the first seconds: from space down to Rainbow Street
    const t = Math.max(0, performance.now() - intro) / 11000;
    if (t >= 1) { intro = 0; dist = distT = 3.6; document.body.classList.remove('intro'); } else { const k = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); dist = distT = Math.exp(lerp(Math.log(1.9e7), Math.log(3.6), k)); }
  } else dist = Math.abs(Math.log(distT / dist)) < 0.002 ? distT : dist * Math.exp(Math.log(distT / dist) * (1 - Math.exp(-dt * 6)));
  const f = (key.ArrowUp || key.KeyW || 0) - (key.ArrowDown || key.KeyS || 0) - st.y, r = (key.ArrowRight || key.KeyD || 0) - (key.ArrowLeft || key.KeyA || 0) + st.x, l = Math.hypot(f, r),
    still = air2 || dist > 60 || !!buses.riding || !!ride || !!world_.hold, fast = runToggle || key.ShiftLeft || key.ShiftRight, want = l > 0.08 && !still ? Math.min(1, l) * (fast ? 5.2 : 1.6) * world_.pace * climb : 0;
  if (still && leap.state) leap.clear(); // sat down, got in, flew off
  if (want) {
    const d = ((((yaw + Math.atan2(-r, f) - face + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    face += d * Math.min(1, dt * 9);
    yaw -= r * dt * 0.75;
  }
  if (l > 0.08 && dist > 60 && !ride && !air2 && dist < 3e5 && !buses.riding) { setFly(true); fp.copy(pos); fv.set(0, 0, 0); }
  speed += (want - speed) * Math.min(1, dt * (air ? 1.5 : 8)); // in the air there is nothing to push against
  if (ride) { // in a car: the car moves you, and the camera slowly comes back behind it
    const o = ride(dt, f, r, dist > 60);
    pos.set(o.x, o.y, o.z); face = o.face; speed = air = 0; jump = false; seen = touch.size ? 0 : seen + dt;
    if (o.look !== undefined && seen > 0.7) yaw += ((((o.look - yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * Math.min(4.5, 0.6 + o.v * 0.3));
  } else {
  geo.mall?.step(pos.x, pos.y, pos.z); geo.taj?.step(pos.x, pos.y, pos.z); geo.civil?.step(pos.x, pos.y, pos.z);
  let x = pos.x + Math.sin(face) * speed * dt, z = pos.z + Math.cos(face) * speed * dt;
  [x, z] = life.push(x, z, 0.3, pos.y);
  [x, z] = buses.push(x, z, 0.32);
  [x, z] = abdali.push(x, z, 0.32);
  [x, z] = taj.push(x, z, 0.32);
  [x, z] = civil.push(x, z, 0.32);
  [x, z] = city.push(x, z, 0.36);
  if (!air && geo.rail(pos.x, pos.z, pos.y, x, z)) { if (!geo.rail(pos.x, pos.z, pos.y, x, pos.z)) z = pos.z; else if (!geo.rail(pos.x, pos.z, pos.y, pos.x, z)) x = pos.x; else { x = pos.x; z = pos.z; } } // the rail of a bridge
  let g = geo.foot(x, z, pos.y);
  if (g - pos.y > 0.55 && !geo.inside(pos.x, pos.z)) { // a terrace wall: slide along it, the stairs lead up
    if (geo.foot(x, pos.z, pos.y) - pos.y < 0.55) z = pos.z; else if (geo.foot(pos.x, z, pos.y) - pos.y < 0.55) x = pos.x; else { x = pos.x; z = pos.z; }
    g = geo.foot(x, z, pos.y);
    if (g - pos.y > 0.55) { x = pos.x; z = pos.z; g = Math.min(geo.foot(x, z, pos.y), pos.y + 0.5); }
  } else if (pos.y - g > 0.6 && !air) { air = 1; vy = 0; }
  if (jump) leap.press(); jump = false; // the clips and the bending knees: src/moves/jump.js
  if (!air && leap.ground(dt, move, act, speed)) { vy = UP; air = 1; }
  if (world_.hold && (l > 0.5 || air2)) world_.hold.off?.(); // move to get up
  let y = pos.y;
  if (air) { y += (vy - 0.5 * G * dt) * dt; vy -= G * dt; if (y <= g && vy < 0) { y = g; air = 0; leap.land(move, act, speed, -vy); } else { const s = speed * until(vy, y - g); leap.flight(dt, move, act, { vy, fall: y - Math.max(geo.foot(x + Math.sin(face) * s, z + Math.cos(face) * s, y), y - 60) }); } } else y += (g - y) * Math.min(1, dt * 16);
  { const m = Math.hypot(x - pos.x, z - pos.z); if (air || speed < 0.3) climb += (1 - climb) * Math.min(1, dt * 3); else if (m > 0.2 * speed * dt) climb += (stride((y - pos.y) / m) - climb) * Math.min(1, dt * 5); } // steps and steep streets are taken slower
  pos.set(x, y, z);
  if (buses.riding) { const c = buses.riding; buses.seat(pos); face = c.yaw; yaw += c.dyaw ?? 0; air = vy = 0; }
  if (world_.hold) { const h = world_.hold; pos.set(h.x, h.y, h.z); face = h.face; speed = air = vy = 0; }
  me.position.copy(pos); me.rotation.set(0, face, 0);
  }
  const w = clamp(speed / 1.1, 0, 1), rn = clamp((speed - 1.8) / 1.4, 0, 1);
  act.idle.setEffectiveWeight(1 - w); act.walk.setEffectiveWeight(w * (1 - rn)); act.run.setEffectiveWeight(rn);
  { const q = move?.feet?.q ?? 1; act.walk.timeScale = clamp(speed / 1.2 / q, 0.6, 1.6); act.run.timeScale = clamp(speed / 2.9 / q, 0.8, 1.7); }
  mixer.update(dt); body.pose(me); ride?.pose?.(me);
  for (const f of world_.pose) f(me, dt); // sitting, holding a cup: src/shops
  if (air2) {
    const sp = clamp(alt * 0.9, 14, 9000) * (key.ShiftLeft || key.ShiftRight ? 3 : 1), q2 = Math.max(1, l), up = clamp((key.KeyE || key.Space || 0) - (key.KeyQ || key.KeyC || 0) + lift.up, -1, 1), e = 1 - Math.exp(-dt * 3.5);
    fv.x += (((Math.sin(yaw) * f - Math.cos(yaw) * r) / q2) * sp - fv.x) * e;
    fv.z += (((Math.cos(yaw) * f + Math.sin(yaw) * r) / q2) * sp - fv.z) * e;
    fv.y += (up * sp * 0.7 - fv.y) * (1 - Math.exp(-dt * 2));
    const nx = fp.x + fv.x * dt, nz = fp.z + fv.z * dt;
    if (inMap(nx, fp.z)) fp.x = nx; if (inMap(fp.x, nz)) fp.z = nz;
    const b = geo.inside(fp.x, fp.z), lo = b ? Math.max(geo.foot(fp.x, fp.z), topOf(b, fp.x, fp.z)) + 2 : geo.foot(fp.x, fp.z) + 2;
    const was = fp.y; fp.y = clamp(was + fv.y * dt, geo.hill(fp.x, fp.z) - 50, 9000);
    // the roof and the ground stop you at once. Only when you fly sideways into something higher are you lifted softly
    if (fp.y < lo) { fp.y = was >= lo ? lo : Math.max(was, fp.y) + (lo - Math.max(was, fp.y)) * Math.min(1, dt * 7); fv.y = Math.max(0, fv.y); }
  }
  const at_ = air2 ? fp : pos;
  if (!flying) {
    const L = Math.log10(dist), out = ease(Math.log10(14), Math.log10(90), L), over = 1 - Math.exp(-dt * 5),
      tilt = L < 3 ? lerp(0.62, 0.9, ease(1.8, 3, L)) : L < 4.5 ? lerp(0.9, 1.3, ease(3, 4.5, L)) : lerp(1.3, Math.PI / 2, ease(4.5, 6.2, L)),
      p = clamp(lerp(pitch, tilt + (pitch - 0.1) * 0.7 * (1 - ease(4.3, 5.7, L)), out), -1.3, Math.PI / 2),
      north = ease(4.6, 6, L), y2 = yaw + (((((Math.PI - yaw + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI) * north, side = 0.35 * (1 - out) * (air2 || ride ? 0 : 1),
      tx = at_.x - Math.cos(y2) * side, ty = at_.y + (air2 ? 0 : ride ? 1.35 : 1.55), tz = at_.z + Math.sin(y2) * side, dy = Math.sin(p), dx = -Math.sin(y2) * Math.cos(p), dz = -Math.cos(y2) * Math.cos(p);
    let d = 0.5, m = Math.min(dist, 16);
    const walk = !air2 && !ride, room = walk && geo.rooms?.by(pos.x, pos.z);
    const hit = (d) => { const x = tx + dx * d, z = tz + dz * d, y = ty + dy * d; if (room) { const c = geo.rooms.clear(room, x, y, z); if (c !== undefined) return !c; } if (geo.mall?.me && !air2 && !ride) return !geo.mall.clear(x, y, z); if (geo.taj?.me && !air2 && !ride) return !geo.taj.clear(x, y, z); if (geo.civil?.me && !air2 && !ride) return !geo.civil.clear(x, y, z); if (walk && buses.lanes.blocks(pos, x, y, z)) return true; const b = geo.inside(x, z); if (b) return y < topOf(b, x, z) + 0.4; if (y < geo.floor(x, z) + 0.2) return true; for (const q of geo.roadsAt(x, z)) if (q.r.bridge && q.e < 0.2) { const k = geo.level(q); if (y < k + 0.3 && y > k - 1.2) return true; } return false; }
    if (dist < 16) { while (d < m && !hit(d + 0.3)) d += 0.2; d = Math.min(d, dist); if (walk && near > 0) d = near + (d - near) * (1 - Math.exp(-dt * (d < near ? (room ? 11 : 30) : 5))); near = walk ? d : 0; } else { d = dist; near = 0; } // no sudden jumps of the camera
    cam.position.set(tx + dx * d, ty + dy * d, tz + dz * d);
    if (dist >= 14 && dist < 400) { // over the roofs, never through a house
      let need = 0; for (let k = 2; k < dist; k += Math.max(1.5, dist / 30)) { const x = tx + dx * k, z = tz + dz * k, b = geo.inside(x, z); if (b) need = Math.max(need, ((topOf(b, x, z) + 2 - ty) * dist) / k - dy * dist); }
      need = Math.min(need, dist * 1.2); shown += (need - shown) * over; cam.position.y += Math.max(0, shown);
    } else shown = 0;
    if (shown > 0.05) cam.lookAt(tx, ty, tz); else cam.rotation.set(-p, y2 + Math.PI, 0, 'YXZ');
    me.visible = d > 0.9 && !air2 && dist < 400 && !ride?.hide;
  }
  alt = world_.far ? cam.position.y - world_.far.hill(cam.position.x, cam.position.z) : cam.position.y - geo.hill(clamp(cam.position.x, -14e3, 12e3), clamp(cam.position.z, -12e3, 12e3));
  rise();
  if (world_.far) life.update(dt, { x: at_.x, y: at_.y, z: at_.z, speed, car: !!ride }, cam); // outside the map: no streets, no houses
  else if (alt < 9000 || intro) {
    geo.need(at_.x - 320, at_.z - 320, at_.x + 320, at_.z + 320);
    city.update(at_.x, at_.z, cam, alt > 900 || Math.hypot(fv.x, fv.z) > 150, SR * 1.6);
    if (alt < 350) life.update(dt, { x: at_.x, y: at_.y, z: at_.z, speed, car: !!ride }, cam);
  }
  abdali.update(dt, at_, cam, time, alt);
  taj.update(dt, at_, cam, alt);
  civil.update(dt, at_, alt);
  lights.update(dt, at_, alt < 350);
  buses.update(dt, at_, cam, alt < 350 || !!buses.riding);
  if (alt >= 350 && !buses.riding) buses.hide();
  busUI.update(dt, pos, air2 || dist > 60 || !!intro);
  // the shadow box grows as we rise, so the whole view keeps its shadows
  const box = clamp(alt * 1.5, SR, low ? 500 : 1500), fw = flying ? 0 : 0.55 * (1 - ease(20, 200, alt)), sx = at_.x + Math.sin(yaw) * box * fw, sz = at_.z + Math.cos(yaw) * box * fw, grew = Math.abs(box / boxed - 1) > 0.08;
  if (grew) { boxed = box; Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, far: 220 + box * 2 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.06 * Math.max(1, box / SR); }
  // the still shadows stay until you are some metres further, the sun has moved or something changed. What moves gets its shadow more often
  const calm = alt < 60, moved = Math.hypot(sx - sun.target.position.x, sz - sun.target.position.z) > Math.max(6, box * 0.06), turned = sunWas.distanceToSquared(sunDir) > 2e-6;
  if (alt < 6000 && (city.changed || grew || moved || turned)) {
    sun.target.position.set(sx, geo.hill(sx, sz), sz);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 110 + boxed); sunWas.copy(sunDir);
    shadows.again(); renderer.shadowMap.needsUpdate = true;
    city.changed = false;
  } else if (alt < 6000 && calm && tick++ % (oldLook ? 1 : quality.step.shade) === 0) renderer.shadowMap.needsUpdate = true;
}
let boxed = SR; const sunWas = new T.Vector3();
const roofOf = (b) => (b.h > 4 ? b.h : (b.floors || 4) * 3.3 + 0.9) + 1.5, topOf = (b, x, z) => (b.id === undefined ? geo.foot(x, z) + roofOf(b) : geo.floorOf(b).top + 1.5); // the roof, as an absolute height
// fog, near and far, and how much of the satellite picture shows, all from the height
let mix = 0, all = 0;
function rise() {
  if (world_.far) { mix = all = 0; scene.fog.near = world_.far.near; scene.fog.far = world_.far.far; const n = clamp(alt * 0.03, 0.12, 2); if (Math.abs(n / cam.near - 1) > 0.05 || cam.far !== 22000) { cam.near = n; cam.far = 22000; cam.updateProjectionMatrix(); } ao.configuration.aoRadius = clamp(alt / 45, 1.8, 14); return; } // Petra, Wadi Rum: src/south
  mix = earth.ready ? ease(35, 170, alt) : 0;
  all = earth.ready ? ease(low ? 900 : 2600, low ? 1900 : 5200, alt) : 0;
  scene.fog.near = FOG.near + alt * 5 * mix; scene.fog.far = FOG.far * (quality.step.far ?? 1) + alt * 30 * mix;
  const n = clamp(alt * 0.03, 0.12, 60), fa = Math.max(9000, alt * 4);
  if (Math.abs(n / cam.near - 1) > 0.05 || cam.far !== fa) { cam.near = n; cam.far = fa; cam.updateProjectionMatrix(); }
  city.mats.wire.visible = alt < 90;
  ao.configuration.aoRadius = clamp(alt / 45, 1.8, 14);
}
/* ---------- picture ---------- */
const lite = low ? lightPicture({ renderer, scene, cam }) : null, comp = lite ?? new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })), ao = lite ?? new N8AOPass(scene, cam, 4, 4);
Object.assign(ao.configuration, { aoRadius: 1.8, distanceFalloff: 1, intensity: 2.4, halfRes: true, gammaCorrection: false });
if (!lite) { ao.setQualityMode('Medium'); comp.addPass(ao); }
// from above, the far city turns into the satellite picture
const swap = new ShaderPass({
  uniforms: { night: { value: 0 }, gy: { value: 850 }, eye: { value: new T.Vector3() }, lights: { value: null }, tDiffuse: { value: null }, sky: { value: null }, depth: { value: null }, inv: { value: new T.Matrix4() }, at: { value: new T.Vector3() }, far: { value: new T.Vector2() }, part: { value: 0 }, all: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,sky,depth;uniform mat4 inv;uniform vec3 at;uniform vec2 far;uniform float part,all,night,gy;uniform vec3 eye;uniform sampler2D lights;varying vec2 v;
float hs(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}
void main(){vec4 s=texture2D(sky,v);if(night>0.){vec4 q=inv*vec4(v*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-eye);vec3 L=vec3(0.);if(d.y<-.02){vec2 w=eye.xz+d.xz*(gy-eye.y)/d.y,t=vec2((w.x+14000.)/26000.,1.-(w.y+12000.)/24000.);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){vec3 c=texture2D(lights,t).rgb;float g=hs(floor(w/14.));L=vec3(1.,.56,.2)*c.r*1.5+vec3(1.,.74,.42)*c.g*(.3+1.3*step(.72,g));vec2 e=min(t,1.-t)*vec2(26.,24.);L*=smoothstep(2.,5.5,min(e.x,e.y)+1.6*sin(w.x*.0009)*sin(w.y*.0011));}}s.rgb=mix(s.rgb,s.rgb*vec3(.055,.075,.15)+L,night);}float k=all;if(k<1.){float d=texture2D(depth,v).r;vec4 p=inv*vec4(vec3(v,d)*2.-1.,1.);p/=p.w;float e=d>=.99999?1.:smoothstep(far.x,far.y,length(p.xz-at.xz));k=max(k,e*part);}gl_FragColor=vec4(k<1.?mix(texture2D(tDiffuse,v).rgb,s.rgb,k):s.rgb,1.);}`,
});
if (!lite) comp.addPass(swap);
let high = 1; // when the satellite pictures were last on the screen, seconds
function paint(t) {
  const on = mix > 0 || all > 0, u = swap.uniforms;
  swap.enabled = on; ao.enabled = all < 1; if (on) high = t; else if (high && t - high > 15 && !intro) { high = 0; earth.rest(); }
  if (on) {
    cam.updateMatrixWorld(); earth.draw(cam, t);
    u.sky.value = earth.rt.texture; u.depth.value = ao.beautyRenderTarget.depthTexture; u.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    u.night.value = time.name === 'night' ? 1 - ease(40000, 160000, alt) : 0; u.eye.value.copy(cam.position); u.gy.value = geo.hill(pos.x, pos.z);
    u.at.value.copy(air2 ? fp : pos); u.far.value.set(city.far * 0.72, city.far * 0.97); u.part.value = mix; u.all.value = all;
  }
  time.step((air2 ? fp : pos).x, (air2 ? fp : pos).z); if (all === 0) scene.backgroundIntensity = time.back;
  sunRays(); if (rays && all > 0) rays.enabled = false;
  tags.update(cam, alt);
  city.mats.wall.userData.U.footY.value = air2 ? geo.foot(fp.x, fp.z) : pos.y;
  if (mirror && (quality.step.mirror || lit !== time.name) && alt < 60 && !busy_()) { if (lit !== time.name) { lit = time.name; mirror.again(); } const o = air2 ? fp : pos; mirror.step(o.x, (air2 ? geo.foot(o.x, o.z) : pos.y) + 2.4, o.z, Math.min(0.1, Math.max(0, t - seen_))); } seen_ = t;
  city.occ.on = !NOCC && alt < 45 && all === 0;
  city.cull();
  shadows.aim(cam); try { comp.render(); } finally { shadows.rest(); }
  city.occ.ask(ao.beautyRenderTarget, shot++);
}
let shot = 0, lit = '', seen_ = 0;
const mirror = city.mats.wall.userData.U.cubeA ? makeMirror({ renderer, scene, city, U: city.mats.wall.userData.U }) : null, busy_ = () => city.left > 0 || city.stats.busy;
const NOCC = q.has('noocc');
const sound = makeSound({ on: !q.has('mute') }), ear = new T.Vector3(), heard = {};
const mute = (v) => { sound.set(v); $('sound').textContent = v ? 'Mute' : 'Unmute'; $('sound').setAttribute('aria-pressed', String(!v)); };
$('sound').onclick = () => { mute(!sound.on); $('sound').blur(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey) mute(!sound.on); });
mute(!q.has('mute'));
function hear(dt) {
  cam.getWorldDirection(ear);
  const e = geo.street(pos.x, pos.z), room = geo.rooms?.at(pos.x, pos.z) ?? null;
  sound.update(dt, Object.assign(heard, { cam, dir: ear, alt, speed: air2 ? 0 : speed, air, hard: e.d < 0 || e.p < 0, room, ground: world_.far?.ground?.(pos.x, pos.z) ?? groundAt(geo, pos.x, pos.z, e, sound.place ?? room), night: time.name === 'night', cars: buses.near.length ? [...life.cars, ...buses.near] : life.cars, people: life.people, fly: air2 ? fv.length() : 0 }));
}
const tags = makeTags($('tags'), { geo, places, high: $('high') });
// the last colour step: deeper shade that leans cool, sunlit parts that lean warm
const GRADE = oldLook ? '#define SAT 1.17\n#define VIG .4\nvec3 look(vec3 q,float l){return q*mix(.86,1.05,smoothstep(.0,.55,l));}\n'
  : '#define SAT 1.24\n#define VIG .3\nvec3 look(vec3 q,float l){float k=max(l,1e-4),c=pow(k/.2,.14)*smoothstep(-.02,.05,k);c=min(c,1.22);return q*c*mix(vec3(.985,.995,1.03),vec3(1.05,1.005,.94),smoothstep(.06,.6,l));}\n';
const gradeP = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, tint: { value: new T.Vector3(1.06, 1, 0.92) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: GRADE + 'uniform vec3 tint;uniform sampler2D tDiffuse;varying vec2 v;void main(){vec4 c=texture2D(tDiffuse,v);vec3 q=vec3(c.r>=0.&&c.r<1e4?c.r:0.,c.g>=0.&&c.g<1e4?c.g:0.,c.b>=0.&&c.b<1e4?c.b:0.);float l=dot(q,vec3(.21,.72,.07));q=mix(vec3(l),q,SAT)*tint;q=look(q,l);vec2 e=v-.5;gl_FragColor=vec4(max(q,0.)*(1.-dot(e,e)*VIG),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
});
if (lite) lite.use(swap, gradeP); else comp.addPass(gradeP);
const time = makeTime({ renderer, scene, earthScene: earth.scene, hdr, rot: skyRot, sun, hemi, sunDir, mats: city.mats, city, low, grade: gradeP.uniforms.tint });
const NEXT = { gold: 'night', night: 'day', day: 'gold', drive: 'day' }, NAME = { gold: 'Sunset', night: 'Night', day: 'Day' }, setTime = (n) => { if (n === 'night' && !swap.uniforms.lights.value) (swap.uniforms.lights.value = tex('../earth/lights')).wrapS = swap.uniforms.lights.value.wrapT = T.ClampToEdgeWrapping; time.set(n); $('time').textContent = NAME[NEXT[n]]; buses.night = n === 'night' ? 1 : 0; time.told?.(n); };
$('time').onclick = () => { setTime(NEXT[time.name]); $('time').blur(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey) setTime(NEXT[time.name]); });
setTime(NAME[q.get('time')] ? q.get('time') : 'gold');
// sun rays: bright sky smeared away from the sun, so walls and trees cut it into beams (computers only)
const rays = low ? null : new ShaderPass({
  uniforms: { tDiffuse: { value: null }, depth: { value: null }, at: { value: new T.Vector2() }, power: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse,depth;uniform vec2 at;uniform float power,asp;varying vec2 v;
void main(){vec4 c=texture2D(tDiffuse,v);if(power>.001){vec2 d=(at-v)/40.;float r=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),s=0.,w=0.;
  for(int i=0;i<38;i++){vec2 p=v+d*(float(i)+r);float k=1.-float(i)/46.;w+=k;if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){float sky=step(.99999,texture2D(depth,p).r);vec2 q=(p-at)*vec2(asp,1.);s+=k*sky*exp(-dot(q,q)*3.);}}
  c.rgb+=vec3(1.,.82,.58)*(s/w)*power;}gl_FragColor=c;}`,
});
if (rays) comp.addPass(rays);
const sv = new T.Vector3(), cd = new T.Vector3();
function sunRays() {
  if (!rays) return;
  cam.getWorldDirection(cd);
  const f = cd.dot(sunDir), u = rays.uniforms;
  sv.copy(cam.position).addScaledVector(sunDir, 1000).project(cam);
  u.at.value.set(sv.x / 2 + 0.5, sv.y / 2 + 0.5);
  u.asp.value = cam.aspect;
  u.power.value = clamp((f - 0.35) / 0.4, 0, 1) * time.rays;
  u.depth.value = ao.beautyRenderTarget.depthTexture;
  rays.enabled = u.power.value > 0;
}
if (!lite) for (const p of [new UnrealBloomPass(new T.Vector2(4, 4), 0.16, 0.6, 1.05), new OutputPass(), new SMAAPass(4, 4)]) comp.addPass(p);
let pr = Math.min(devicePixelRatio, safe.light ? 1 : low ? 1.25 : 1.5);
const quality = makeQuality((s) => { pr = Math.min(devicePixelRatio, safe.light ? 1 : s.sharp); if (s.ao) ao.setQualityMode(s.ao); city.draws(s.view, s.far, s.near); if (s.map && sun.shadow.mapSize.x !== s.map) { sun.shadow.mapSize.setScalar(s.map); shadows.again(); renderer.shadowMap.needsUpdate = true; } size(); }, () => onScreen.toast('The game is slow here. In Settings, set Picture to Light', 'bad'));
{ const a = $('picture'), b = $('showSpeed'), draw = () => { a.textContent = { auto: 'Automatic', best: 'Always best', light: 'Light' }[quality.pick]; b.textContent = quality.shows ? 'Hide' : 'Show'; }; if (phone) a.parentElement.hidden = true; a.onclick = () => { quality.next(); draw(); }; b.onclick = () => { quality.show(!quality.shows); draw(); }; draw(); }
const size = () => { renderer.setPixelRatio(pr); comp.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 68 : 55; cam.updateProjectionMatrix(); earth.size(innerWidth * pr, innerHeight * pr); glowMat.uniforms.px.value = innerHeight * pr; };
addEventListener('resize', size);
size(); quality.begin();
const at = q.get('at')?.split(',').map(Number) ?? [places[0].x, places[0].z, places[0].yaw];
await go(at[0], at[1], at[2] ?? 0);
let hud = 0;
function label() {
  let b = null;
  for (const o of geo.roadsAt((air2 ? fp : pos).x, (air2 ? fp : pos).z)) if (o.r.n >= 0 && (!b || o.e < b.e)) b = o;
  const n = b && geo.meta.names[b.r.n], h = geo.meta.hoods.reduce((a, c) => { const d = Math.hypot(c[0] - (air2 ? fp : pos).x, c[1] - (air2 ? fp : pos).z); return d < a[0] ? [d, c] : a; }, [1e9, null])[1];
  $('where').innerHTML = '';
  if (alt < 15000) for (const [t, s] of [[alt < 400 && n?.[0], 'ar'], [(alt < 400 && n?.[1]) || '', ''], [h?.[2], 'hood']]) if (t) { const e = document.createElement('span'); e.textContent = t; e.className = s; e.dir = 'auto'; $('where').append(e); }
}
let t0 = performance.now(), n = 0;
function frame(t) {
  const raw = (t - t0) / 1000; t0 = t;
  requestAnimationFrame(frame); // first of all: an error further down must not stop the game for good
  if (safe.gone) return;
  if (window.indoors) { safe.run(() => window.indoors(clamp(raw, 0.001, 0.05)), 'indoors'); return; } // the menu is open
  const dt = clamp(raw, 0.001, 0.05);
  safe.run(() => step(dt * world_.slow), 'step');
  for (const f of [...world_.tick]) safe.run(() => f(dt), 'tick');
  safe.run(() => paint(t / 1000), 'picture');
  safe.run(() => { hear(clamp(raw, 0.001, 0.1)); if (n++ % 30 === 0) label(); quality.frame(raw, city.left > 0); }, 'sound');
}
if (hero.asks) document.getElementById('note').textContent = 'Amman is ready';
begin(); city.fineCars();
const lands = q.has('arrival') || (hero.asks && ((!saved.state.arrived && !saved.state.left) || low || !!where())); // a new player starts at the airport, not in space: no need to wait for the pictures of the Earth
if (hero.asks && !lands) earth.load();
await hero.picked; await swapHero(); if (hero.asks && !hero.same) await designHero(true);
if (!lands && !q.has('at') && !q.has('x') && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  await Promise.race([earth.load(), new Promise((r) => setTimeout(r, 9000))]);
  if (earth.ready) { step(0.01); intro = performance.now() + 700; document.body.classList.add('intro'); }
}
document.body.classList.add('ready');
if (!low) setTimeout(() => earth.load(), lands ? 60000 : 6000); // on a phone they come when you fly or zoom out
setTimeout(() => document.body.classList.add('quiet'), 25000);
{ const lift = moonlit(() => me, () => Math.min(1, Math.max(0, (1.9 - sun.intensity) / 0.9)) * (window.indoors ? 0.4 : 1)); each.push(lift); } // the player at night: src/city/moonlit.js
world_.tick.push(makeSweeper(scene)); if (!low) world_.tick.push(makeTidy(scene, () => [abdali.group, taj.hall, civil.group].filter(Boolean))); // phones: what is no longer in the game leaves the graphics memory
window.world = { shadows, get far() { return world_.far; }, set far(v) { world_.far = v; if (!v) { scene.fog.near = FOG.near; scene.fog.far = FOG.far; } }, mirror, abdali, taj, civil, designHero, get hold() { return world_.hold; }, set hold(v) { world_.hold = v; }, pose: world_.pose, tick: world_.tick, get lock() { return world_.lock; }, set lock(v) { world_.lock = v; if (v) distT = Math.min(distT, 3.6); }, get slow() { return world_.slow; }, set slow(v) { world_.slow = v; }, speedOf: () => speed, stick: st, get move() { return move; }, get pace() { return world_.pace; }, set pace(v) { world_.pace = v; }, shift(dx, dz, f) { if (dx || dz) { const [x, z] = city.push(pos.x + dx, pos.z + dz, 0.36), g = geo.foot(x, z, pos.y); if (Math.abs(g - pos.y) < 0.55) { pos.x = x; pos.z = z; } } if (f !== undefined) face = f; }, lights, buses, busUI, each, get me() { return me; }, get act() { return act; }, base, low, setRide(v, d) { ride = v; seen = 9; if (d) distT = d; if (v) pitch = 0.16; }, get ride() { return ride; }, place(x, z, f) { pos.set(x, geo.foot(x, z), z); face = f; speed = 0; }, get dist() { return distT; }, get yaw() { return yaw; }, get face() { return face; }, get flying() { return air2; }, sound, hear, setTime, time, T, life, scene, cam, renderer, comp, sunRays, city, geo, pos, step, go, label, key, sun, fps: () => quality.fps, quality, look(y, p, d) { yaw = y; pitch = p; dist = distT = d ?? dist; }, earth, tags, paint, setFly, fp, get intro() { return intro; }, set intro(v) { intro = v; }, zoomTo(d) { dist = distT = d; }, get alt() { return alt; }, fly(v) { flying = v; me.visible = !v; } };
if (!window.stopLoop) requestAnimationFrame(frame);