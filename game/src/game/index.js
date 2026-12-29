// Missions and walk-in shops, on top of the city. The city never imports from here.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import main from '../../content/mission.json';
import side from '../../content/side.json';
import shops from '../../content/shops.json';
import places from '../../content/places.json';

const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };
el('style', document.head, `#mis{position:fixed;left:16px;top:96px;width:min(330px,calc(100vw - 32px));max-height:55vh;overflow:auto;z-index:5}.box{background:#1d1712e6;border-left:4px solid #e2a63c;padding:10px 12px}#mis button{display:block;width:100%;margin-top:6px;text-align:left;padding:8px 12px}#mis .ar{font:800 20px Tajawal,sans-serif}.intro #mis{display:none}#room{position:fixed;inset:0;z-index:4;touch-action:none}#room nav{position:absolute;bottom:24px;right:14px}.indoors :is(#where,#places,#pad,#tags,#keys,#high,body>nav,footer){display:none}`);
const load = (who) => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}people/${who === 'raneem' ? 'raneem-lite' : who}.glb`);
async function person(who, scene, x, y, z, mixers) {
  const g = await load(who); g.scene.position.set(x, y, z); scene.add(g.scene);
  const idle = g.animations.find((a) => /idle/i.test(a.name));
  if (idle) { const m = new T.AnimationMixer(g.scene); m.clipAction(idle).play(); mixers.push(m); }
}
const store = { get: () => { try { return JSON.parse(localStorage.amman) || {}; } catch { return {}; } }, set: (v) => { try { localStorage.amman = JSON.stringify(v); } catch {} } };

async function start(w) {
  const { geo, city, pos, scene } = w, p0 = places[0], save = { done: {}, mine: {}, ...store.get() };
  await geo.need(p0.x - 320, p0.z - 320, p0.x + 320, p0.z + 320);
  const path = []; let x = p0.x, z = p0.z, dx = Math.sin(p0.yaw), dz = Math.cos(p0.yaw);
  for (let s = 0; s <= 220; s += 5) {
    const q = geo.roadsAt(x, z).filter((o) => geo.meta.names[o.r.n]?.[1] === 'Rainbow Street').sort((a, b) => a.e - b.e)[0];
    if (q) { const tx = q.s.bx - q.s.ax, tz = q.s.bz - q.s.az, l = (Math.hypot(tx, tz) || 1) * (tx * dx + tz * dz < 0 ? -1 : 1); dx = tx / l; dz = tz / l; x = q.x; z = q.z; }
    path.push({ s, x, z, dx, dz, off: q ? q.r.w / 2 + 0.8 : 4 }); x += dx * 5; z += dz * 5;
  }
  const spot = (at, sd = 1) => { const a = path[Math.min(path.length - 1, Math.round(at / 5))]; return city.push(a.x + a.dz * a.off * sd, a.z - a.dx * a.off * sd, 0.4); };
  const marker = (color, r, h) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 24, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })); scene.add(m); return m; };
  const sign = (text, width, options = {}) => {
    const c = document.createElement('canvas'); c.width = 768; c.height = 160;
    const g = c.getContext('2d'); g.fillStyle = options.bg ?? '#1d1712'; g.fillRect(0, 0, c.width, c.height);
    if (options.accent) { g.fillStyle = options.accent; g.fillRect(0, 142, c.width, 18); }
    g.fillStyle = options.fg ?? '#f1d9a5'; g.font = `800 ${options.fontSize ?? 54}px Tajawal, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 384, 76, 730);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true }));
    s.scale.set(width, width * 160 / 768, 1); return s;
  };
  const atOffset = (at, side, offset) => { const a = path[Math.min(path.length - 1, Math.round(at / 5))]; return city.push(a.x + a.dz * offset * side, a.z - a.dx * offset * side, 0.4); };
  for (const s of Object.values(shops)) { [s.x, s.z] = spot(s.at, s.side); const y = geo.foot(s.x, s.z); marker('#35c6b4', 0.8, 0.3).position.set(s.x, y + 0.2, s.z); const n = sign(s.brandSign ?? `${s.ar}  ${s.name}`, 3.8, s.brandSign ? { bg: '#171c22', fg: '#f4ead7', accent: '#c59a57' } : {}); n.position.set(s.x, y + 2.8, s.z); scene.add(n); }

  // Abu Laith's yellow service taxi: a parked, recognisable street vehicle beside his stand.
  const taxiSpot = atOffset(67, 1, 5.6), taxiY = geo.foot(...taxiSpot), taxi = new T.Group();
  const taxiMat = (color, roughness = 0.72, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const yellow = taxiMat('#e8b92e'), dark = taxiMat('#20252a'), glass = new T.MeshStandardMaterial({ color: '#6c929d', roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.78 }), chrome = taxiMat('#b9c1c4', 0.28, 0.7);
  const taxiBox = (w, h, d, mat, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; taxi.add(m); return m; };
  taxiBox(1.9, 0.62, 3.75, yellow, 0, 0.78, 0);
  taxiBox(1.68, 0.66, 1.85, yellow, 0, 1.34, -0.12);
  taxiBox(1.52, 0.48, 1.65, glass, 0, 1.39, -0.13);
  taxiBox(1.95, 0.12, 0.34, dark, 0, 0.42, 1.58);
  taxiBox(1.95, 0.12, 0.34, dark, 0, 0.42, -1.58);
  taxiBox(0.72, 0.2, 0.34, yellow, 0, 1.76, -0.15);
  taxiBox(0.56, 0.16, 0.26, chrome, 0, 1.91, -0.15);
  taxiBox(0.42, 0.13, 0.25, taxiMat('#f7f0d0'), 0, 1.83, 0.98);
  for (const xw of [-0.98, 0.98]) for (const zw of [-1.18, 1.18]) {
    const wheel = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.2, 18), dark); wheel.rotation.z = Math.PI / 2; wheel.position.set(xw, 0.42, zw); wheel.castShadow = true; taxi.add(wheel);
    const hub = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.205, 16), chrome); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); taxi.add(hub);
  }
  const taxiSign = sign('TAXI · تاكسي', 1.15, { bg: '#f3d65b', fg: '#202020', fontSize: 58 }); taxiSign.position.set(0, 2.2, -0.12); taxi.add(taxiSign);
  const plate = sign('AMMAN  TAXI', 1.25, { bg: '#f5f0df', fg: '#202020', fontSize: 42 }); plate.position.set(0, 0.88, 1.91); taxi.add(plate);
  taxi.position.set(taxiSpot[0], taxiY, taxiSpot[1]); const taxiPath = path[Math.round(67 / 5)]; taxi.rotation.y = Math.atan2(taxiPath.dx, taxiPath.dz); scene.add(taxi);

  // A football is staged with the existing four kid characters near Kareem's play area.
  const ballSpot = atOffset(88, -1, 9.1), ball = new T.Group();
  const ballCore = new T.Mesh(new T.SphereGeometry(0.23, 20, 16), new T.MeshStandardMaterial({ color: '#f4f0e7', roughness: 0.55 })); ballCore.castShadow = true; ball.add(ballCore);
  const patchMat = new T.MeshStandardMaterial({ color: '#20242a', roughness: 0.8 });
  for (let j = 0; j < 5; j++) { const a = j * Math.PI * 2 / 5; const patch = new T.Mesh(new T.CircleGeometry(0.075, 5), patchMat); patch.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.08, Math.sin(a) * 0.17); patch.lookAt(patch.position.clone().multiplyScalar(2)); ball.add(patch); }
  ball.position.set(ballSpot[0], geo.foot(...ballSpot) + 0.24, ballSpot[1]); ball.visible = false; scene.add(ball);
  let ballPass = null;

  const beam = marker('#ffc44d', 0.9, 30); beam.visible = false;
  const ui = el('div', document.body); ui.id = 'mis';
  const mixers = [], met = {};
  let mission = null, i = 0, score = 0, talking = false, target = null, radar, room = null, door = null;
  // Keep the football group visible and animated rather than relying on random crowd spawning.
  const kidSpots = [atOffset(84, -1, 7.2), atOffset(91, -1, 8.5), atOffset(88, -1, 11.3)];
  Promise.all([
    person('kareem-kid', scene, kidSpots[0][0], geo.foot(...kidSpots[0]), kidSpots[0][1], mixers),
    person('layan-kid', scene, kidSpots[1][0], geo.foot(...kidSpots[1]), kidSpots[1][1], mixers),
    person('zaid-kid', scene, kidSpots[2][0], geo.foot(...kidSpots[2]), kidSpots[2][1], mixers)
  ]).catch(console.warn);
  function card(...lines) { ui.textContent = ''; const b = el('div', ui, '', 'box'); for (const [t, c] of lines) if (t) { const e = el('div', b, t, c); e.dir = 'auto'; } return b; }
  const button = (parent, text, f) => (el('button', parent, text).onclick = f);
  const wasta = () => Object.values(save.done).reduce((a, b) => a + b, 0);

  function board() {
    mission = target = null; beam.visible = false;
    const n = Object.keys(save.done).length, b = card(['Missions'], [`Wasta ${wasta()} · ${n}/${side.length + 1} passed`]);
    for (const m of [main, ...side]) button(b, `${m.title in save.done ? '✓ ' : ''}${m.title}`, () => { mission = m; i = 0; score = 0; if (!room) w.go(p0.x, p0.z, p0.yaw); go(); });
    button(b, 'Just walk around', () => { button((ui.textContent = '', ui), 'Missions', board); });
  }
  function go() {
    const step = mission.steps[i]; talking = false;
    ball.visible = mission?.title === "The kids' football";
    if (ball.visible && !ballPass) ball.position.set(ballSpot[0], geo.foot(...ballSpot) + 0.24, ballSpot[1]);
    if (!step) {
      const max = mission.steps.length * 3, rank = main.ranks.find((r) => score / max >= r[0] / 15)[1];
      save.done[mission.title] = Math.max(score, save.done[mission.title] ?? 0); store.set(save);
      const b = card(['Mission passed'], [mission.title], [rank], [`Respect ${score}/${max}`]);
      button(b, 'Copy my result', (e) => navigator.clipboard?.writeText(`${mission.title}: ${rank}, ${score}/${max}. ${location.href}`).then(() => (e.target.textContent = 'Copied')));
      button(b, 'Next mission', board); target = null; return;
    }
    const s = shops[step.shop];
    target = s ? [s.x, s.z] : spot(step.at);
    if (!s && !met[step.who]) met[step.who] = person(step.who, scene, target[0], geo.foot(...target), target[1], mixers).catch(console.warn);
    beam.visible = true; beam.position.set(target[0], geo.foot(...target) + 15, target[1]);
    card([step.goal], [s && `Go into ${s.name}`]); radar = el('div', ui.firstChild);
    if (room?.id === step.shop) talk(step);
  }
  function talk(step) {
    talking = true; beam.visible = false;
    const b = card([step.name ?? shops[step.shop].name], [step.ar], [step.say]);
    for (const [choiceIndex, [text, points, reply]] of step.choices.entries()) button(b, text, () => {
      score += points;
      if (mission?.title === "The kids' football" && choiceIndex === 0) {
        const end = atOffset(94, -1, 9.4); ballPass = { from: ball.position.clone(), to: new T.Vector3(end[0], geo.foot(...end) + 0.24, end[1]), t: 0 };
      }
      button(card([reply], [`+${points} respect`]), 'Continue', () => { i++; go(); });
    });
  }

  // inside a shop: its own small room, drawn instead of the city
  function enter(id) {
    const s = shops[id], sc = new T.Scene(), cam = new T.PerspectiveCamera(65, innerWidth / innerHeight, 0.05, 50), mix = [], keys = {};
    sc.background = new T.Color('#1d1712');
    const lamp = new T.PointLight('#ffd9a0', 30); lamp.position.set(0, 2.8, 0); sc.add(new T.HemisphereLight('#fff4e0', '#5a4030', 1.6), lamp);
    const box = (bw, h, d, color, bx, y, bz) => { const m = new T.Mesh(new T.BoxGeometry(bw, h, d), new T.MeshStandardMaterial({ color, roughness: 0.8 })); m.position.set(bx, y, bz); sc.add(m); };
    const floorMat = new T.MeshStandardMaterial({ color: '#bca58a', roughness: 0.92 });
    const floor = new T.Mesh(new T.PlaneGeometry(8, 10), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; sc.add(floor);
    // Warm stone/plaster walls, tiled floor and a dark timber ceiling trim.
    box(8, 0.1, 10, '#e9dfcc', 0, 3.3, 0);
    for (const [bw, d, bx, bz] of [[8, 0.1, 0, -5], [8, 0.1, 0, 5], [0.1, 10, -4, 0], [0.1, 10, 4, 0]]) box(bw, 3.3, d, s.wall, bx, 1.65, bz);
    for (let xTile = -3.5; xTile <= 3.5; xTile += 1) for (let zTile = -4.5; zTile <= 4.5; zTile += 1) {
      const grout = new T.Mesh(new T.BoxGeometry(0.96, 0.012, 0.96), new T.MeshStandardMaterial({ color: ((xTile + zTile) % 2) ? '#c8b59b' : '#d8c7ad', roughness: 0.9 }));
      grout.position.set(xTile, 0.005, zTile); sc.add(grout);
    }
    box(3.5, 1.08, 0.82, '#68452e', 0, 0.54, -2.7); box(3.58, 0.12, 0.9, '#3a2920', 0, 1.12, -2.7);
    box(3.15, 0.05, 0.72, '#b98752', 0, 1.2, -2.7);
    for (const side_ of [-3.68, 3.68]) {
      box(0.48, 0.07, 6.4, '#4d3527', side_, 0.62, -1);
      for (let y = 1.05; y < 2.65; y += 0.72) {
        box(0.48, 0.055, 6.4, '#4d3527', side_, y, -1);
        for (let k = -3.65; k < 2.1; k += 0.52) {
          const colors = ['#b66b38', '#d9c6a0', '#7e9a78', s.goods, '#a94c3d'];
          box(0.31, 0.24 + ((Math.round(k * 10) % 3) * 0.035), 0.32, colors[Math.abs(Math.round(k * 10 + y * 10)) % colors.length], side_, y + 0.16, k);
        }
      }
    }
    // A few recognisable Jordanian grocery brands appear as small shelf labels, not copied logos.
    if (id === 'market') {
      const labels = ['Hammoudeh', 'Nabil', 'Siniora', 'Al Kasih'];
      labels.forEach((brand, j) => { const tag = sign(brand, 0.92, { bg: ['#254c3a', '#8e3f32', '#3b4e75', '#b47b35'][j], fg: '#fff8e8', fontSize: 42 }); tag.position.set(-3.45, 1.28 + (j % 2) * 0.7, -3.2 + j * 1.35); sc.add(tag); });
    }
    if (id === 'coffee') {
      // VLK's own counter equipment and takeaway cups.
      box(1.1, 0.72, 0.72, '#252b2d', -1.35, 1.56, -2.55);
      box(0.72, 0.38, 0.5, '#b9b6aa', -1.35, 2.1, -2.55);
      for (let cup = 0; cup < 3; cup++) {
        const cupMesh = new T.Mesh(new T.CylinderGeometry(0.11, 0.085, 0.28, 12), new T.MeshStandardMaterial({ color: '#f0e8d9', roughness: 0.8 }));
        cupMesh.position.set(-0.75 + cup * 0.32, 1.36, -2.55); sc.add(cupMesh);
        const sleeve = new T.Mesh(new T.CylinderGeometry(0.112, 0.087, 0.1, 12), new T.MeshStandardMaterial({ color: '#26343a', roughness: 0.9 })); sleeve.position.set(-0.75 + cup * 0.32, 1.35, -2.55); sc.add(sleeve);
      }
    }
    // Glass-front drinks fridge and a small menu board make the shop feel occupied.
    box(0.9, 2.05, 0.72, '#26343a', 2.7, 1.04, -3.9); box(0.76, 1.72, 0.06, '#9ab7b5', 2.7, 1.1, -3.5);
    box(0.72, 0.08, 0.08, '#f4e8c9', 2.7, 1.85, -3.44);
    const menu = sign(s.brandSign ? 'COFFEE  ·  قهوة' : 'FRESH  ·  طازج', 2.1, { bg: '#26332f', fg: '#f4e8c9', accent: '#bd9659', fontSize: 46 }); menu.position.set(-1.9, 2.5, -4.88); sc.add(menu);
    const n = sign(s.brandSign ?? s.ar, 2.8, s.brandSign ? { bg: '#171c22', fg: '#f4ead7', accent: '#c59a57' } : {}); n.position.set(0, 2.92, -4.86); sc.add(n);
    person(s.owner, sc, 0, 0, -3.6, mix).catch(console.warn); person(s.guest, sc, 2, 0, -0.5, mix).catch(console.warn);
    cam.position.set(0, 1.6, 4); let yaw = 0, pitch = 0, last = null;
    const div = el('div', document.body); div.id = 'room';
    const bubble = el('div', div, '', 'box'); bubble.style.cssText = 'position:absolute;bottom:90px;left:16px;right:16px;max-width:420px';
    const nav = el('nav', div);
    for (const [t, k] of [['◀', 'ArrowLeft'], ['▲', 'ArrowUp'], ['▼', 'ArrowDown'], ['▶', 'ArrowRight']]) { const b = el('button', nav, t); b.onpointerdown = (e) => { e.stopPropagation(); b.setPointerCapture(e.pointerId); keys[k] = 1; }; b.onpointerup = b.onpointercancel = () => (keys[k] = 0); }
    button(nav, 'Leave', leave);
    button(nav, 'Review', () => { const t = prompt('Your review of ' + s.name, save.mine[id] ?? ''); if (t !== null) { save.mine[id] = t.slice(0, 140); store.set(save); shown = null; } });
    div.onpointerdown = (e) => { if (e.target === div) { last = [e.clientX, e.clientY]; div.setPointerCapture(e.pointerId); } };
    div.onpointermove = (e) => { if (!last) return; yaw += (e.clientX - last[0]) * 0.005; pitch = Math.max(-0.7, Math.min(0.7, pitch + (e.clientY - last[1]) * 0.004)); last = [e.clientX, e.clientY]; };
    div.onpointerup = div.onpointercancel = () => (last = null);
    const down = (e) => { e.stopImmediatePropagation(); keys[e.code] = 1; if (e.code === 'Escape') leave(); }, up = (e) => (keys[e.code] = 0);
    addEventListener('keydown', down, true); addEventListener('keyup', up, true);
    let shown = null;
    function leave() { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); div.remove(); room = null; window.indoors = null; document.body.classList.remove('indoors'); door = id; }
    room = { id }; document.body.classList.add('indoors');
    window.indoors = (dt) => {
      const f = (keys.ArrowUp || keys.KeyW || 0) - (keys.ArrowDown || keys.KeyS || 0), turn = (keys.ArrowLeft || keys.KeyA || 0) - (keys.ArrowRight || keys.KeyD || 0);
      yaw += turn * dt * 1.8;
      cam.position.x = Math.max(-3, Math.min(3, cam.position.x - Math.sin(yaw) * f * dt * 2.2));
      cam.position.z = Math.max(-2, Math.min(4.5, cam.position.z - Math.cos(yaw) * f * dt * 2.2));
      cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      for (const m of mix) m.update(dt);
      const near = Math.hypot(cam.position.x - 2, cam.position.z + 0.5) < 2.4;
      if (near !== shown) { shown = near; bubble.textContent = near ? `${'★'.repeat(s.review[0])}${'☆'.repeat(5 - s.review[0])} “${s.review[1]}” (made-up review)` : `${s.name}. Walk up to the customer for a review.${save.mine[id] ? ` Yours: “${save.mine[id]}”` : ''}`; }
      w.renderer.render(sc, cam);
    };
    const step = mission?.steps[i];
    if (step?.shop === id) talk(step);
  }

  const enterBtn = el('button', document.body); enterBtn.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:3;display:none';
  let near = null;
  enterBtn.onclick = () => { enterBtn.style.display = 'none'; enter(near); };
  board();
  setInterval(() => {
    if (room) return;
    near = Object.keys(shops).find((k) => Math.hypot(shops[k].x - pos.x, shops[k].z - pos.z) < 3) ?? null;
    if (!near) door = null;
    enterBtn.style.display = near && near !== door ? 'block' : 'none';
    if (near) enterBtn.textContent = `Enter ${shops[near].name}`;
    if (near && near === door) { enterBtn.style.display = 'block'; }
    if (ballPass) {
      ballPass.t = Math.min(1, ballPass.t + 0.035);
      const t = ballPass.t, smooth = t * t * (3 - 2 * t);
      ball.position.lerpVectors(ballPass.from, ballPass.to, smooth); ball.position.y += Math.sin(t * Math.PI) * 0.7;
      ball.rotation.x += 0.18; ball.rotation.z += 0.11;
      if (t >= 1) ballPass = null;
    }
    if (target && !talking) {
      const ax = target[0] - pos.x, az = target[1] - pos.z, d = Math.hypot(ax, az), c = w.cam.getWorldDirection(new T.Vector3());
      radar.textContent = `${'↑↗→↘↓↙←↖'[(Math.round(Math.atan2(c.x * az - c.z * ax, c.x * ax + c.z * az) / (Math.PI / 4)) + 8) % 8]} ${Math.round(d)} m`;
      if (d < 2.5 && !mission.steps[i].shop) talk(mission.steps[i]);
    }
  }, 150);
  let t0 = performance.now();
  (function tick(t) { const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; for (const m of mixers) m.update(dt); requestAnimationFrame(tick); })(t0);
}
const wait = setInterval(() => { if (window.world) { clearInterval(wait); start(window.world); } }, 200);
