// The character design window. The controls come from src/characters/body.js; this file only draws them, turns the
// character and saves the result (hero.look). It borrows the real character from the street and gives it back when closed.
import * as T from 'three';
import { body } from '../characters/body.js';
import { hero } from './hero.js';

const root = document.getElementById('design'), html = document.body.classList;
const make = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };
let S = null, close_ = null;

function studio(renderer, sky, base) {
  const scene = new T.Scene(); scene.environment = scene.background = sky.hdr; scene.backgroundBlurriness = 0.25; scene.backgroundRotation.y = scene.environmentRotation.y = sky.rot; scene.environmentIntensity = 0.75;
  const stone = (f, n = 10) => { const t = new T.TextureLoader().load(`${base}tex/${f}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(n); t.anisotropy = 8; return t; }, map = stone('walk_d'); map.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(new T.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map, normalMap: stone('walk_n'), roughness: 0.9 })); floor.receiveShadow = true;
  // an Amman stone wall behind, so there is something to stand in front of
  const face = stone('wallA_d', 1); face.repeat.set(9, 2.4); face.colorSpace = T.SRGBColorSpace; const bump = stone('wallA_n', 1); bump.repeat.set(9, 2.4);
  const wall = new T.Mesh(new T.PlaneGeometry(30, 8), new T.MeshStandardMaterial({ map: face, normalMap: bump, roughness: 0.92 })); wall.position.set(0, 4, -1.9); wall.receiveShadow = true; scene.add(wall);
  const key = new T.DirectionalLight('#ffe2bd', 3.2), rim = new T.DirectionalLight('#ffd0a0', 2.2); key.position.set(2.2, 3.4, 3); rim.position.set(-2.5, 2.6, -3);
  key.castShadow = true; key.shadow.mapSize.setScalar(2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 12 });
  scene.add(floor, key, key.target, rim, new T.HemisphereLight('#dfe9f5', '#b08c62', 0.6)); key.target.position.y = 0.9;
  return { scene, cam: new T.PerspectiveCamera(26, 1, 0.05, 60) };
}

// o: { renderer, sky: { hdr, rot }, base, me, mixer, act, start }. start: this is the beginning of the game. Resolves when the player is done
export function design(o) {
  if (close_) return Promise.resolve();
  S ??= studio(o.renderer, o.sky, o.base);
  const { renderer, me, mixer, act } = o, { scene, cam } = S, id = hero.id, tabs = body.controls(id), look = { ...hero.look }, rows = [];
  const old = { parent: me.parent, p: me.position.clone(), r: me.rotation.clone(), v: me.visible, exp: renderer.toneMappingExposure, pr: renderer.getPixelRatio() };
  let turn = 0.35, spin = 0, zoom = 1, focus = tabs[0]?.focus ?? 'body', dirty = false, waiting = false, walking = false, raf = 0, last = performance.now(), walk = 0;
  const now = { y: 0.95, h: 2.1 }, pts = new Map(); let pinch = 0;
  scene.add(me); me.position.set(0, 0, 0); me.visible = true;
  html.add('design'); root.hidden = false; root.textContent = '';

  /* the panel */
  const panel = make('div', root, '', 'panel'), bar = make('nav', panel); bar.setAttribute('role', 'tablist');
  const list = make('div', panel, '', 'list'), foot = make('footer', panel);
  const def = (i) => i.def ?? (i.type === 'slide' ? 0 : i.type === 'pick' ? i.options[0].id : i.options[0]), val = (i) => look[i.key] ?? def(i);
  function changed(final) { dirty = true; for (const r of rows) r.show(); if (final) hero.setLook({ ...look }); }
  function row(i) {
    const e = make('div', list, '', 'ctl ' + i.type), t = make('label', e, i.name); let show;
    if (i.type === 'slide') {
      const r = make('input', e); r.type = 'range'; r.min = i.min; r.max = i.max; r.step = (i.max - i.min) / 100; r.id = 'ctl-' + i.key; t.htmlFor = r.id;
      r.oninput = () => { look[i.key] = +r.value; changed(false); }; r.onchange = () => changed(true); r.ondblclick = () => { look[i.key] = def(i); changed(true); };
      show = () => { if (+r.value !== val(i)) r.value = val(i); r.style.setProperty('--at', `${((val(i) - i.min) / (i.max - i.min)) * 100}%`); };
    } else {
      const g = make('div', e, '', 'opts'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', i.name);
      const all = i.options.map((q, n) => {
        const b = make('button', g), v = i.type === 'color' ? q : q.id; b.onclick = () => { look[i.key] = v; changed(true); };
        if (i.type === 'color') { b.style.background = q; b.setAttribute('aria-label', `${i.name} ${n + 1}`); } else { if (q.picture) { const p = make('img', b); p.src = `${o.base}people/${q.picture}`; p.alt = ''; } make('span', b, q.name); }
        return [b, v];
      });
      show = () => { for (const [b, v] of all) b.setAttribute('aria-pressed', String(v === val(i))); };
    }
    return { i, show: () => { e.hidden = !!i.when && !i.when(look); show(); } };
  }
  function open(t) {
    focus = t.focus ?? 'body'; zoom = 1; list.textContent = ''; list.scrollTop = 0; rows.length = 0;
    [...bar.children].forEach((b, i) => b.setAttribute('aria-selected', String(tabs[i] === t)));
    for (const i of t.items) rows.push(row(i)); for (const r of rows) r.show();
  }
  for (const t of tabs) { const b = make('button', bar, t.tab); b.setAttribute('role', 'tab'); b.onclick = () => open(t); }
  const act_ = (text, f, cls) => { const b = make('button', foot, text, cls); b.onclick = f; return b; };
  act_('Random', () => { for (const t of tabs) for (const i of t.items) look[i.key] = i.type === 'slide' ? +(((i.min + i.max) / 2) + (i.max - i.min) / 2 * (Math.random() + Math.random() - 1) * 0.9).toFixed(2) : i.type === 'pick' ? i.options[Math.floor(Math.random() * i.options.length)].id : i.options[Math.floor(Math.random() * i.options.length)]; changed(true); });
  act_('Reset', () => { for (const k in look) delete look[k]; changed(true); });
  const done = act_(o.start ? 'Start' : 'Done', () => close_(), 'go');
  const tools = make('div', root, '', 'tools');
  for (const [t, n, d] of [['◀', 'Turn left', -1], ['▶', 'Turn right', 1]]) { const b = make('button', tools, t); b.setAttribute('aria-label', n); b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); spin = d; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => (spin = 0); b.onclick = (e) => { if (!e.detail) turn += d * 0.5; }; }
  const w = make('button', tools, 'Walk'); w.setAttribute('aria-pressed', 'false'); w.onclick = () => { walking = !walking; w.setAttribute('aria-pressed', String(walking)); };

  /* turning and zooming on the picture */
  const stage = make('div', root, '', 'stage');
  stage.onpointerdown = (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; };
  stage.onpointerup = stage.onpointercancel = (e) => { pts.delete(e.pointerId); pinch = 0; };
  stage.onpointermove = (e) => {
    const q = pts.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size > 1) { const [a, b] = [...pts.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = Math.max(0.45, Math.min(1.25, (zoom * pinch) / l)); pinch = l; } else turn += dx * 0.011;
  };
  stage.onwheel = (e) => { e.preventDefault(); zoom = Math.max(0.45, Math.min(1.25, zoom * Math.exp(Math.sign(e.deltaY) * 0.08))); };

  const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); };
  size(); addEventListener('resize', size);
  const hv = new T.Vector3(); let headY = 1.6; me.traverse((b) => { if (/Head$/.test(b.name) && b.isBone) me.head = b; });
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (t - last) / 1000), e = 1 - Math.exp(-dt * 7); last = t;
    if (dirty && !waiting) { dirty = false; const r = body.apply(me, id, { ...look }); if (r?.then) { waiting = true; r.catch((e) => console.warn('look', e)).finally(() => (waiting = false)); } } // clothes may need a moment to load
    turn += spin * dt * 2.4; walk += ((walking ? 1 : 0) - walk) * e;
    for (const k of ['idle', 'walk', 'run']) act[k].setEffectiveWeight(k === 'idle' ? 1 - walk : k === 'walk' ? walk : 0); act.walk.timeScale = 1;
    mixer.update(dt); body.pose(me); me.rotation.y = turn;
    if (me.head) { me.updateMatrixWorld(true); headY = me.head.getWorldPosition(hv).y; }
    // the free part of the screen, beside or above the panel
    const r = panel.getBoundingClientRect(), side = r.height > innerHeight * 0.8, W = side ? innerWidth - r.width : innerWidth, H = side ? innerHeight : r.top;
    const [y, h] = { face: [headY + 0.06, 0.52], legs: [0.45, 1.15] }[focus] ?? [(headY + 0.18) / 2, headY + 0.42];
    now.y += (y - now.y) * e; now.h += (h * zoom - now.h) * e;
    const need = Math.max(now.h, (now.h * (focus === 'body' ? 0.5 : 0.9) * H) / W); // tall enough, and wide enough for the shoulders
    cam.aspect = innerWidth / innerHeight; cam.setViewOffset(innerWidth, innerHeight, side ? (r.left > 1 ? r.width : -r.width) / 2 : 0, side ? 0 : (innerHeight - H) / 2, innerWidth, innerHeight);
    const d = ((need * innerHeight) / H) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    cam.position.set(0, now.y + d * 0.05, d); cam.lookAt(0, now.y, 0);
    renderer.toneMappingExposure = 0.95; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(null); renderer.render(scene, cam);
  }
  if (tabs[0]) open(tabs[0]);
  done.focus({ focusVisible: false });
  raf = requestAnimationFrame(frame);
  return new Promise((ok) => {
    close_ = () => {
      close_ = null; cancelAnimationFrame(raf); removeEventListener('resize', size);
      hero.setLook({ ...look }); if (dirty) body.apply(me, id, look);
      old.parent?.add(me); me.position.copy(old.p); me.rotation.copy(old.r); me.visible = old.v; act.idle.setEffectiveWeight(1); act.walk.setEffectiveWeight(0);
      renderer.toneMappingExposure = old.exp; renderer.setPixelRatio(old.pr); root.hidden = true; root.textContent = ''; html.remove('design');
      dispatchEvent(new Event('resize')); renderer.shadowMap.needsUpdate = true; ok();
    };
  });
}
export const designing = () => !!close_, closeDesign = () => close_?.();
