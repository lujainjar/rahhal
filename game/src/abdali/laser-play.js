// Playing laser tag in basement one: pay, start, the other players, the light beams, the score, the end. The rules: lasertag.js. The hall: basement-plan.js.
// A friendly game with light. It uses nothing of src/fight and src/missions: no health, no weapons, nobody falls. Everybody in it is a grown-up.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bones, reach, dir } from '../shops/body.js';
import content from '../../content/abdali.json';
import { toWorld, toLocal, TURN } from './plan.js';
import { B1, HALL, START, PAY, LOBBY, inHall } from './basement-plan.js';
import { TAG, SIDES, newRound, stepRound, winner } from './lasertag.js';

const C = content.lasertag, JD = C.price.jd, CAST = [['dana', 'hamzeh'], ['salem', 'omar-student', 'leen-student']]; // who plays with you (blue), who against you (orange)
const css = `#laserbar{position:fixed;z-index:4;left:50%;top:14px;transform:translateX(-50%);width:min(330px,calc(100vw - 150px));padding:6px 12px 8px;border-radius:8px;background:var(--glass);color:var(--text);text-align:center;font-weight:700;pointer-events:none}
#laserbar p{margin:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:baseline;gap:12px;font-size:28px;line-height:1.15;font-variant-numeric:tabular-nums}#laserbar p :first-child{text-align:right;color:#5cc6ff}#laserbar p :last-child{text-align:left;color:#ffa04f}#laserbar i{font-style:normal;font-size:22px}
#laserbar span{display:block;min-height:20px;font-size:15px;line-height:1.3}#laserbar.out{box-shadow:inset 0 0 0 3px #ffa04f}@media(max-width:500px){#laserbar{left:12px;transform:none}}.laser :is(#goal,#wasta,#info,#toasts,#keys,#credit){display:none}
@media(pointer:coarse){.laser :is(#map,#touch){display:none}.laser #hold{bottom:44px!important;margin-bottom:0!important}.laser #hold button{width:128px;height:128px;font-size:24px;font-weight:800;border-width:3px}.laser #prompts{bottom:auto;top:86px}}`;
export function startLaser({ w, hud, wallet, sound, setNow }) {
  const ab = w.abdali, low = w.low, each = low ? 2 : 3, me = { root: null, b: null }, V = new T.Vector3(), Q = new T.Quaternion(), A = new T.Vector3(), Z = new T.Vector3(0, 0, 1), UP = new T.Vector3(0, 1, 0), X = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), NONE = new T.Matrix4().makeScale(0, 0, 0), K = new T.Color();
  let game = null, bar = null, style = null, group = null, vests = null, wands = null, beams = null, ring = null, clock = 0, turned = 0, seed = 1, seen = false, asked = false, fire = false, tap = false, last = '';
  const cast = [...CAST[0].slice(0, each - 1).map((who, i) => ({ who, side: 0, at: START[0][i + 1] })), ...CAST[1].slice(0, each).map((who, i) => ({ who, side: 1, at: START[1][i] }))], shots = [], N = cast.length + 1;
  const Y = () => w.geo.mall.Y.B1, face = (yaw) => yaw + TURN; // from an angle in the mall to one in the world

  /* ---------- things that move: vests, light wands, beams, the ring round the one you would hit. Four draw calls ---------- */
  function shapes() {
    group = new T.Group(); w.scene.add(group); const merge = (l) => { const p = [], n = [], c = []; for (const [g, col] of l) { const q = g.toNonIndexed(), P = q.attributes.position, M = q.attributes.normal; K.set(col); for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(M.getX(i), M.getY(i), M.getZ(i)); const s = col === '#ffffff' ? 1 : 0.6 + 0.4 * M.getY(i); c.push(K.r * s, K.g * s, K.b * s); } q.dispose(); g.dispose(); } const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); e.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return e; };
    const box = (x, y, z, a, b, c, col, tilt = 0) => [new T.BoxGeometry(x, y, z).rotateX(tilt).translate(a, b, c), col], D = '#3a3f55', L = '#ffffff';
    // a vest: soft panels in front and behind, straps, lights. Zero is the middle of the chest, z to the front
    const vest = merge([box(0.33, 0.36, 0.05, 0, -0.03, 0.145, D, -0.06), box(0.34, 0.4, 0.05, 0, -0.03, -0.145, D, 0.05), ...[-1, 1].flatMap((s) => [box(0.07, 0.04, 0.3, s * 0.12, 0.185, 0, D), box(0.04, 0.1, 0.27, s * 0.175, -0.14, 0, D), box(0.045, 0.02, 0.24, s * 0.12, 0.209, 0, L)]), box(0.24, 0.03, 0.012, 0, 0.1, 0.168, L, -0.06), box(0.24, 0.03, 0.012, 0, -0.15, 0.18, L, -0.06), box(0.26, 0.03, 0.012, 0, 0.1, -0.17, L), box(0.26, 0.03, 0.012, 0, -0.16, -0.172, L), [new T.CylinderGeometry(0.05, 0.05, 0.014, 16).rotateX(Math.PI / 2).translate(0, -0.03, 0.176), L], [new T.CylinderGeometry(0.06, 0.06, 0.014, 16).rotateX(Math.PI / 2).translate(0, -0.03, -0.174), L]]);
    // a light wand: a round handle with a wide lamp in front, like a torch
    const wand = merge([[new T.CylinderGeometry(0.02, 0.022, 0.16, 10).rotateX(Math.PI / 2), D], [new T.CylinderGeometry(0.055, 0.03, 0.09, 16).rotateX(Math.PI / 2).translate(0, 0, 0.12), D], [new T.TorusGeometry(0.052, 0.011, 6, 18).translate(0, 0, 0.165), L], [new T.CircleGeometry(0.03, 12).translate(0, 0, 0.167), L]]);
    const many = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; for (let i = 0; i < n; i++) { o.setMatrixAt(i, NONE); o.setColorAt(i, K.set('#ffffff')); } group.add(o); return o; }, shine = new T.MeshBasicMaterial({ vertexColors: true });
    vests = many(vest, shine, N); wands = many(wand, shine, N); beams = many(new T.CylinderGeometry(0.014, 0.014, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }), 8); beams.renderOrder = 6;
    ring = new T.Mesh(new T.RingGeometry(0.3, 0.345, 32), new T.MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false })); ring.renderOrder = 7; ring.visible = false; group.add(ring);
  }
  // the light of the hall on people: weak from above, a coloured edge
  const dress = (m) => { const old = m.customProgramCacheKey(); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=diffuseColor.rgb*(vec3(.40,.42,.58)*(.62+.38*normal.y)+vec3(.12,.1,.2))+vec3(.10,.22,.32)*pow(1.-abs(normal.z),3.);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => old + 'laser'; };
  function people() { // they come once, when you are near the hall for the first time
    asked = true; for (const p of cast) new GLTFLoader().loadAsync(`${w.base}people/${p.who}.glb`).then((g) => { const root = g.scene, mix = new T.AnimationMixer(root); p.act = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); root.traverse((q) => { if (q.isMesh) { q.castShadow = false; q.frustumCulled = false; dress(q.material); } }); group.add(root); Object.assign(p, { root, mix, b: bones(root) }); }).catch((e) => console.warn('laser tag', p.who, e));
  }

  /* ---------- begin and end ---------- */
  const goTo = (a, b, yaw) => { const [x, z] = toWorld(a, b), m = w.geo.mall; w.hold = null; w.pos.set(x, Y(), z); m.step(x, Y(), z); w.place(x, z, face(yaw)); w.pos.y = Y(); w.look(face(yaw), 0.12, 3.2); };
  function begin() {
    if (game || !ab.basement || !wallet.pay(JD, C.name.en)) return; if (!group) shapes(); if (!asked) people();
    style ??= document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })); document.body.classList.add('laser'); bar = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'laserbar', innerHTML: '<p><b>0</b><i>90</i><b>0</b></p><span></span>' })); bar.setAttribute('role', 'status');
    game = newRound({ each, seed: seed++ }); fire = tap = false; last = ''; setNow({ kind: 'laser', t: 0 }); const p = game.people[0]; goTo(p.a, p.b, p.yaw); hud.unbanner();
    hud.action('laserTag', { label: 'Tag', key: 'KeyE', round: true, press: () => (fire = tap = true), release: () => (fire = false) }); tell(`⁨${C.start.ar}⁩ ${C.start.en} You are blue.`); sound(660, 0.25, 0.07, 'triangle', 1.6);
  }
  function end(full) { // full: played to the end
    const g = game; if (!g) return; game = null; fire = false; document.body.classList.remove('laser'); bar?.remove(); bar = null; hud.action('laserTag', null); if (hold && w.hold === hold) w.hold = null; hold = null; setNow(null); if (ring) ring.visible = false; shots.length = 0; ab.basement?.score(g.score[0], g.score[1], null);
    const [a, b] = toLocal(w.pos.x, w.pos.z), m = w.geo.mall; if (!w.flying && m.me && m.level(w.pos.y) === 'B1' && inHall(a, b, 2)) goTo(PAY.a, PAY.b - 1.2, Math.PI); // back in the entrance: you can play again or walk away
    if (!full) { hud.toast('You left the round.'); return; } const k = winner(g), t = k < 0 ? C.draw : k ? C.lose : C.win, my = g.people[0]; sound(k ? 520 : 880, 0.5, 0.08, 'triangle', k ? 1.2 : 1.5);
    hud.banner(t.en, [`⁨${t.ar}⁩`, `Blue ${g.score[0]} : ${g.score[1]} Orange`, `You tagged ${my.tags}. You were tagged ${my.got} time${my.got === 1 ? '' : 's'}.`]);
  }
  let hold = null, note = 0; const tell = (s, t = 2) => { if (bar) bar.lastChild.textContent = s; note = t; };

  /* ---------- one picture of the game ---------- */
  const chest = (o, x, z, yaw, y0) => { const b = o.b?.Spine2 ?? o.b?.Neck; if (b) { b.getWorldPosition(V); if (o.b.Neck && o.b.Spine2) { o.b.Neck.getWorldPosition(A); V.y = A.y - 0.21; } } else V.set(x, y0 + 1.28, z); return V; };
  const put = (o, i, p, yaw) => { chest(o, p.x, p.z, yaw, Y()); X.compose(V, Q.setFromAxisAngle(UP, yaw), ONE); vests.setMatrixAt(i, X); const h = o.b?.RHand; if (h) { h.getWorldPosition(V); V.addScaledVector(dir(yaw, 1, 0, 0, A), 0.09); } else V.addScaledVector(dir(yaw, 0.3, -0.05, -0.15, A), 1); X.compose(V, Q, ONE); wands.setMatrixAt(i, X); };
  const glow = (i, side, wait, safe) => { K.set(SIDES[side]); if (wait > 0) K.multiplyScalar(Math.sin(clock * 22) > 0 ? 1.5 : 0.08); else if (safe > 0) K.multiplyScalar(0.55); else K.multiplyScalar(1.15); vests.setColorAt(i, K); wands.setColorAt(i, K); };
  const aimArm = (o, x, z, yaw) => { if (o.b) reach(o.b, 'R', dir(yaw, 0.52, 1.3, -0.12, A).add(V.set(x, Y(), z)).clone(), yaw); };
  function others(dt) {
    cast.forEach((p, i) => { if (!p.root) return; const g = game?.people[i + 1], a = g ? g.a : p.at[0], b = g ? g.b : p.at[1], yaw = face(g ? g.yaw : Math.atan2(HALL.mid[0] - p.at[0], HALL.mid[1] - p.at[1])), v = g?.go ?? 0, [x, z] = toWorld(a, b), n = v > 1.9 ? 'run' : v > 0.15 ? 'walk' : 'idle';
      if (p.is !== n && p.act[n]) { p.act[p.is]?.fadeOut(0.2); p.act[n].reset().fadeIn(p.is ? 0.2 : 0).play(); if (!p.is) p.act[n].time = i * 0.8; p.is = n; } if (n === 'run') p.act.run.timeScale = v / 2.9; else if (n === 'walk') p.act.walk.timeScale = v / 1.2; p.mix.update(dt);
      p.root.position.set(x, Y(), z); p.root.rotation.y = yaw; p.root.updateMatrixWorld(true); if (g && g.wait <= 0) aimArm(p, x, z, yaw); put(p, i + 1, p.root.position, yaw); glow(i + 1, p.side, g?.wait ?? 0, g ? g.safe : 1); });
  }
  const height = (p) => Y() + (p.me ? 1.28 : 1.3);
  function shoot(e) { const [x, z] = toWorld(e.by.a, e.by.b), [u, v] = toWorld(...e.to), yaw = face(e.by.yaw), y = height(e.by), from = new T.Vector3(x, y, z).add(dir(yaw, 0.6, 0, -0.12, A)), to = new T.Vector3(u, y + (e.hit ? -0.02 : 0.1), v); if (shots.length > 7) shots.shift(); shots.push({ from, to, t: 0.16, side: e.by.side }); const near = Math.hypot(x - w.pos.x, z - w.pos.z); sound(e.by.side ? 760 : 980, 0.13, 0.05 / (1 + near * 0.12), 'square', 0.45); }
  function light(dt) { for (const s of shots) s.t -= dt; while (shots.length && shots[0].t <= 0) shots.shift(); for (let i = 0; i < 8; i++) { const s = shots[i]; if (!s) { beams.setMatrixAt(i, NONE); continue; } A.copy(s.to).sub(s.from); const l = A.length() || 1e-3; X.compose(s.from, Q.setFromUnitVectors(Z, A.divideScalar(l)), V.set(1 + s.t * 6, 1 + s.t * 6, l)); beams.setMatrixAt(i, X); beams.setColorAt(i, K.set(SIDES[s.side]).multiplyScalar(Math.max(0, s.t) / 0.16)); } for (const m of [vests, wands, beams]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  function round(dt, a, b) {
    const g = game, my = g.people[0], was = my.wait > 0, yaw = w.yaw - TURN, l = stepRound(g, dt, { a, b, yaw, fire: fire || tap, wide: low }); if (my.cool <= 0 || my.wait > 0 || l.some((e) => e.by === my)) tap = false; // a short press counts too
    for (const e of l) {
      if (e.what === 'beam') { shoot(e); if (e.by === my) turned = 0.45; }
      if (e.what === 'tag') { if (e.by === my) { tell('Tagged! +1', 1.2); sound(1040, 0.2, 0.09, 'triangle', 1.5); } else if (e.who === my) { sound(240, 0.4, 0.09, 'triangle', 0.6); fire = false; } }
      if (e.what === 'ready' && e.who === my) { tell('Go on!', 1); sound(700, 0.15, 0.06, 'triangle', 1.4); }
      if (e.what === 'over') return end(true); }
    // a tagged player stands still for three seconds, like everybody. The camera may still look round
    if (my.wait > 0 && !hold) w.hold = hold = { x: w.pos.x, y: Y(), z: w.pos.z, face: w.face, off() {} }; if (my.wait <= 0 && hold) { if (w.hold === hold) w.hold = null; hold = null; }
    const left = Math.ceil(TAG.time - g.t), key = g.score.join() + left; if (key !== last) { last = key; const [p, q, r] = bar.firstChild.children; p.textContent = g.score[0]; q.textContent = left; r.textContent = g.score[1]; ab.basement.score(...g.score, left); if (left <= 5) sound(520, 0.08, 0.05); }
    if (my.wait > 0) { const s = `⁨${C.wait.ar}⁩ ${C.wait.en} ${Math.ceil(my.wait)}`; if (bar.lastChild.textContent !== s) tell(s, 0.1); } else if ((note -= dt) < 0) { const s = g.still > TAG.camp ? 'Keep moving!' : my.aim ? (low ? 'Now! Press Tag' : 'Now! Press E') : g.t < 12 ? 'Look round for orange lights' : ''; if (bar.lastChild.textContent !== s) bar.lastChild.textContent = s; } bar.classList.toggle('out', was && my.wait > 0);
    const t = my.aim; ring.visible = !!t; if (t) { const [x, z] = toWorld(t.a, t.b); ring.position.set(x, Y() + 1.26, z); ring.quaternion.copy(w.cam.quaternion); ring.scale.setScalar(1 + Math.sin(clock * 9) * 0.07); }
  }
  // the player: vest, and the arm with the wand. Runs after the walking animation
  w.pose.push((root, dt) => { if (!game || !vests) return; if (me.root !== root) { me.root = root; me.b = bones(root); } const my = game.people[0]; turned = Math.max(0, turned - dt); let yaw = w.face; if (my.wait <= 0 && (turned > 0 || (my.aim && w.speedOf() < 0.3))) { yaw = face(my.aim && turned <= 0 ? Math.atan2(my.aim.a - my.a, my.aim.b - my.b) : my.yaw); root.rotation.y = yaw; } root.updateMatrixWorld(true); if (my.wait <= 0) aimArm(me, root.position.x, root.position.z, yaw); if (root.visible) put(me, 0, root.position, yaw); else { vests.setMatrixAt(0, NONE); wands.setMatrixAt(0, NONE); } glow(0, 0, my.wait, my.safe); });

  return {
    get game() { return game; }, get people() { return cast.filter((p) => p.root).length; }, end, begin,
    set fire(v) { fire = v; }, busy: (a, b) => !!game || inHall(a, b), // the shoppers of the mall rest meanwhile
    near(a, b) { return !game && Math.hypot(a - PAY.a, b - PAY.b) < 1.9 && b < LOBBY.b1 ? { label: `Laser tag, 90 seconds, ${JD} JD`, press: begin } : null; },
    tick(dt, on, a, b) { // on: the player is in basement one
      if (game && (!on || w.flying || !inHall(a, b))) end(false); const close = on && (inHall(a, b) || (b > 88 && Math.hypot(a - HALL.door.a, b - HALL.door.b) < 14)); if (close && !group) shapes(); if (close && !asked) people();
      if (group) group.visible = close && !!ab.basement?.hall.visible; if (!close) return; clock += dt; if (game) round(dt, a, b); others(dt); if (!game) { vests.setMatrixAt(0, NONE); wands.setMatrixAt(0, NONE); } light(dt);
    },
  };
}
