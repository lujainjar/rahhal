// What you can do in the arcade: basketball shots, a race on a screen, prizes for points. And the visitors.
// The rules of the games: arcade-games.js. Where things stand: arcade-plan.js. The words: content/abdali.json.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bones, reach } from '../shops/body.js';
import content from '../../content/abdali.json';
import { lampy } from './make.js';
import { toWorld, inHall, halls, TURN } from './plan.js';
import { HOOP, HOOPS, RACE, bar, throwBall, moveBall, newRace, moveRace, wish, racePoints, curve } from './arcade-games.js';

const C = content.arcade, JD = C.price.jd, KEEP = 'ammanArcade';
const css = `.arcade :is(#touch,#pad,#keys){display:none!important}.arcade #prompts{gap:16px;bottom:44px}
#hoopbar{pointer-events:none;width:min(300px,78vw);padding:8px 12px 12px;border-radius:8px;background:var(--glass);font-weight:700;display:grid;gap:7px}
#hoopbar p:last-child{justify-content:center;min-height:22px;color:var(--good)}#hoopbar p{margin:0;display:flex;justify-content:space-between;font-size:17px}#hoopbar div{position:relative;height:20px;border-radius:10px;background:#0b0e12;overflow:hidden}
#hoopbar i{position:absolute;top:0;bottom:0;background:#3fbf6b}#hoopbar b{position:absolute;top:0;bottom:0;left:0;width:100%}#hoopbar b::after{content:"";position:absolute;left:-3px;top:0;bottom:0;width:6px;border-radius:3px;background:#fff}
@media(pointer:coarse){.arcade :is(#map,#toasts){display:none}.arcade #hold{left:var(--gap);right:var(--gap);max-width:none;justify-content:space-between;margin-bottom:0!important;bottom:44px}.arcade #hold button{width:104px;height:104px;font-size:18px}.arcade #hoopbar~button:nth-of-type(1){min-width:210px;min-height:72px;justify-content:center;font-size:22px}}
@media(max-height:640px){.arcade :is(#info,#toasts,#map){display:none}.arcade #prompts{position:fixed;inset:0;transform:none;width:auto;max-width:none;display:block;pointer-events:none}.arcade #prompts>*{position:absolute}
.arcade #hoopbar{left:var(--gap);bottom:44px;width:min(210px,27vw)}.arcade #prompts button:last-child{left:var(--gap);top:76px}.arcade #hoopbar~button:nth-of-type(1){right:var(--gap);bottom:44px;min-width:0;width:min(170px,23vw);min-height:104px}}`; // the last part: a phone held sideways or a low window, everything at the sides
export function startArcade({ w, hud, wallet, menu, sound, hold, setNow }) {
  const ab = w.abdali, low = w.low, V = new T.Vector3(), Q = new T.Vector3(); let hall = null, game = null, style = null, panel = null, people = [], asked = 0, seen = false, clock = 0;
  const read = () => { try { const o = JSON.parse(localStorage[KEEP]); return { points: Math.max(0, +o.points || 0), prizes: Array.isArray(o.prizes) ? o.prizes : [] }; } catch { return { points: 0, prizes: [] }; } }, mine = read(), keep = () => { try { localStorage[KEEP] = JSON.stringify(mine); } catch {} };
  const H = () => (hall ??= halls().find((q) => q.name === 'ARCADE')), Y = () => w.geo.mall.Y[3];
  // a point of a machine (x to its right as you look at it from behind, y up, z to the player) in the hall [a, y, b]
  const local = (m, x, y, z) => { const [f, g] = m.face, [a, b] = H().at(m.u + f * z + g * x, m.v + g * z - f * x); return [a, Y() + y, b]; }, world = (m, x, y, z, v) => { const [a, h, b] = local(m, x, y, z), [p, q] = toWorld(a, b); return v.set(p, h, q); };
  const eye = (m, from, to) => { w.cam.position.copy(world(m, ...from, V)); w.cam.lookAt(world(m, ...to, Q)); };

  /* ---------- begin and end ---------- */
  function begin(m) {
    if (!wallet.pay(JD, C.games[m.kind === 'hoops' ? 'hoops' : 'racer'].en)) return; const { pos } = w, spot = H().spots.find((s) => s.game === m), [x, z] = toWorld(...H().at(spot.u, spot.v)), face = Math.atan2(...((a, b) => [b[0] - a[0], b[1] - a[1]])([x, z], toWorld(...H().at(m.u, m.v)))); style ??= document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css })); document.body.classList.add('arcade');
    game = { m, kind: m.kind, t: 0, x, z, face, points: 0, steer: 0, keys: {}, draw: 0 }; setNow({ kind: 'arcade', t: 0 });
    // the arrow keys must not make the player stand up. The map, flying and the Exit button do
    game.hold = { x, y: Y(), z, face, off: () => { const k = w.key; if (!w.flying && (k.KeyW || k.KeyA || k.KeyS || k.KeyD || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight)) return; end(false); } }; w.hold = game.hold; w.fly(true); pos.set(x, Y(), z);
    if (m.kind === 'hoops') { game.balls = []; game.wait = 0.4; game.hits = 0; game.aim = 0; game.good = () => game.wait <= 0 && Math.abs(bar(game.t) - HOOPS.spots[game.aim % HOOPS.spots.length]) < HOOPS.green * 0.6; panel = document.createElement('div'); panel.id = 'hoopbar'; panel.innerHTML = '<p><span></span><span></span></p><div><i></i><b></b></div><p>Press in the green</p>'; panel.children[1].firstChild.style.width = HOOPS.green * 200 + '%'; document.getElementById('prompts').prepend(panel); }
    else { game.race = newRace(); game.wish = () => wish(game.race); for (const [id, label, k] of [['L', 'Left', 'ArrowLeft'], ['R', 'Right', 'ArrowRight']]) hud.action('arcade' + id, { label, key: k, round: true, press: () => game && (game.keys[id] = 1), release: () => game && (game.keys[id] = 0) }); }
    hud.unbanner(); sound(660, 0.15, 0.06, 'triangle', 1.5); view(); // the result of the game before must not cover this one
  }
  function end(full) { // full: played to the end, so the points count
    const g = game; if (!g) return; game = null; document.body.classList.remove('arcade'); panel?.remove(); panel = null; hud.action('arcadeL', null); hud.action('arcadeR', null); ab.arcade?.live(null); for (const b of g.balls ?? []) b.o.visible = false;
    w.fly(false); if (w.hold === g.hold) { w.hold = null; w.pos.set(g.x, Y(), g.z); } setNow(null); w.look(g.face, 0.1, 3);
    if (!full) return; mine.points += g.points; keep(); sound(880, 0.5, 0.08, 'triangle', 1.5); hud.banner('Time!', [`${g.points} point${g.points === 1 ? '' : 's'}${g.kind === 'racer' ? `, ${Math.round(g.race.z)} metres` : ''}`, `You have ${mine.points} points for the prize counter`]);
  }
  /* ---------- the camera in front of the machine: everything must fit, on a narrow phone too ---------- */
  function view() { const { m } = game, k = Math.tan((w.cam.fov * Math.PI) / 360), tall = w.cam.aspect < 1;
    if (m.kind === 'hoops') { const d = Math.max(2.9, 0.62 / (k * w.cam.aspect)); eye(m, [0, 1.78, HOOP.z + d], [0, tall ? 1.5 : 1.55, HOOP.z]); }
    else { const lean = 0.148, d = Math.max(0.41 / k, 0.35 / (k * w.cam.aspect)), s = game.race.shake * 0.006 * Math.sin(game.t * 70), n = tall ? 0.01 : 0; eye(m, [s, 1.275 + n + Math.sin(lean) * d + 0.02, -0.544 + Math.cos(lean) * d], [s, 1.275 + n, -0.544]); } }

  /* ---------- basketball ---------- */
  const two = (n) => String(Math.max(0, Math.ceil(n))).padStart(2, '0');
  function shoot() { const g = game; if (!g || g.wait > 0 || g.t > HOOPS.time) return; const off = bar(g.t) - HOOPS.spots[g.aim % HOOPS.spots.length]; g.wait = HOOPS.wait; g.aim++; let b = g.balls.find((q) => q.done); if (!b) { if (g.balls.length >= 5) b = g.balls.shift(); else b = { o: ab.arcade.ball(g.balls.length) }; g.balls.push(b); } b.b = throwBall(off); b.b.off = off; b.done = false; b.paid = false; b.o.visible = true; sound(240, 0.1, 0.05, 'sine', 1.6); }
  const tell = (s) => { if (panel) panel.lastChild.textContent = s; };
  function hoops(dt) { const g = game; g.wait -= dt;
    for (const q of g.balls) if (!q.done) { const what = moveBall(q.b, dt); if (what === 'in' && !q.paid) { q.paid = true; const n = q.b.hit ? 2 : 3; g.points += n; g.hits++; tell(n === 3 ? 'Clean! +3' : 'In! +2'); sound(780, 0.22, 0.08, 'triangle', 1.5); } else if (what === 'rim' || what === 'board') sound(what === 'rim' ? 420 : 170, 0.08, 0.06); else if (what === 'lane') { sound(110, 0.07, 0.05); if (!q.b.in) tell(q.b.off < 0 ? 'Too soft' : 'Too hard'); } q.o.position.set(...local(g.m, q.b.x, q.b.y, q.b.z)); if (q.b.t > 2.4) { q.done = true; q.o.visible = false; } }
    const left = HOOPS.time - g.t, [a, b] = panel.firstChild.children, [i, l] = panel.children[1].children, s = HOOPS.spots[g.aim % HOOPS.spots.length], T1 = `Time ${two(left)}`, P1 = `Points ${g.points}`; if (a.textContent !== T1) a.textContent = T1; if (b.textContent !== P1) b.textContent = P1; i.style.left = (s - HOOPS.green) * 100 + '%'; l.style.transform = `translateX(${(bar(g.t) * 100).toFixed(1)}%)`; panel.style.opacity = left < 0 ? 0.4 : 1;
    if (g.shown !== T1 + P1) { g.shown = T1 + P1; ab.arcade.live(g.m, (c, W, h) => { c.fillStyle = '#0a1318'; c.fillRect(0, 0, W, h); c.font = '800 92px Tajawal, sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#ffb14a'; c.textAlign = 'left'; c.fillText('00:' + two(left), 34, h / 2 + 8); c.fillStyle = '#7fe8f3'; c.textAlign = 'right'; c.fillText(String(g.points).padStart(2, '0'), W - 34, h / 2 + 8); }); }
    if (left < 0 && g.balls.every((q) => q.done || q.b.t > 1.3)) end(true); }

  /* ---------- the race ---------- */
  function race(dt) { const g = game, r = g.race, k = w.key, want = (g.keys.R || k.KeyD || k.ArrowRight ? 1 : 0) - (g.keys.L || k.KeyA || k.ArrowLeft ? 1 : 0); g.steer += Math.max(-dt * 7, Math.min(dt * 7, want - g.steer)); if (moveRace(r, g.steer, dt) === 'bump') { sound(90, 0.25, 0.12, 'sawtooth', 0.5); } g.points = racePoints(r);
    if ((g.hum = (g.hum ?? 0) - dt) < 0) { g.hum = 0.12; sound(46 + r.v * 2.2, 0.16, 0.018, 'sawtooth'); }
    if ((g.draw -= dt) <= 0) { g.draw += 1 / 31; if (g.draw < -0.1) g.draw = 0; ab.arcade.live(g.m, (c, W, h) => road(c, W, h, r)); } if (r.t >= RACE.time) end(true); }
  const far = [], COL = ['#e6e0d4', '#2f7f83', '#d6a63c', '#5c6f9a'];
  function road(c, W, h, r) { // the road from above the bonnet, far to near
    const hz = h * 0.42, F = h * 0.62, up = 1.25, side = 3.6, X = r.x * side; let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#3a6f9a'); g.addColorStop(1, '#f4cf9a'); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
    const turn = r.z * 0.02; for (const [y, col, q, s] of [[0.3, '#b9694a', 0.011, 24], [0.36, '#8d4c39', 0.017, 15]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, hz + 2); for (let x = 0; x <= W; x += 16) c.lineTo(x, h * y + Math.sin((x + turn * 40 * q * 60) * q) * s + Math.sin((x + turn * 30) * q * 2.3) * s * 0.4); c.lineTo(W, hz + 2); c.fill(); }
    far.length = 0; let dx = 0, off = 0; for (let i = 0, d = 1.25; i < 48; i++) { far.push([d, off]); const s = d * 0.105 + 0.25; dx += curve(r.z + d) * s * 0.012; off += dx * s; d += s; }
    const P = (d, o, x) => [W / 2 + ((o + x - X) * F) / d, hz + (up * F) / d], strip = (a, b, x0, x1, col) => { const [d0, o0] = a, [d1, o1] = b, p = P(d0, o0, x0), q = P(d0, o0, x1), s = P(d1, o1, x1), t = P(d1, o1, x0); c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1] + 1); c.lineTo(q[0], q[1] + 1); c.lineTo(s[0], s[1]); c.lineTo(t[0], t[1]); c.fill(); };
    c.fillStyle = '#c08c5a'; c.fillRect(0, hz, W, h); const at = (d) => { let i = 1; while (i < far.length - 1 && far[i][0] < d) i++; const a = far[i - 1], b = far[i]; return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]); };
    for (let i = far.length - 1; i > 0; i--) { const a = far[i - 1], b = far[i]; strip(a, b, -side * 1.08, side * 1.08, Math.floor((r.z + a[0]) / 6) % 2 ? '#e8dfca' : '#a9503a'); strip(a, b, -side, side, '#3b3d45'); }
    for (let k = Math.floor(r.z / 9); k < (r.z + 90) / 9; k++) for (const x of [-1.2, 1.2]) { const d0 = Math.max(1.26, k * 9 - r.z), d1 = k * 9 + 3.6 - r.z; if (d1 > 1.4) strip([d0, at(d0)], [d1, at(d1)], x - 0.06, x + 0.06, '#efe6cf'); }
    const things = []; for (let k = Math.floor(r.z / 21); k < (r.z + 130) / 21; k++) { const d = k * 21 - r.z; if (d > 2.4) things.push([d, null, (k % 2 ? 1 : -1) * (5.4 + ((k * 7) % 5) * 0.7), k]); } for (const q of r.cars) { const d = q.z - r.z; if (d > 2.3 && d < 150) things.push([d, q, q.x * side]); } things.sort((a, b) => b[0] - a[0]);
    const auto = (x, y, s, col, tilt = 0) => { c.save(); c.translate(x, y); c.rotate(tilt); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-0.95 * s, -0.08 * s, 1.9 * s, 0.14 * s); c.fillStyle = '#14161a'; for (const q of [-0.85, 0.55]) c.fillRect(q * s, -0.34 * s, 0.3 * s, 0.34 * s); c.fillStyle = col; c.beginPath(); c.roundRect(-0.9 * s, -0.86 * s, 1.8 * s, 0.64 * s, 0.14 * s); c.fill(); c.beginPath(); c.roundRect(-0.68 * s, -1.38 * s, 1.36 * s, 0.62 * s, 0.2 * s); c.fill(); c.fillStyle = '#1d2a33'; c.beginPath(); c.roundRect(-0.56 * s, -1.28 * s, 1.12 * s, 0.4 * s, 0.1 * s); c.fill(); c.fillStyle = '#d8342a'; for (const q of [-0.82, 0.54]) c.fillRect(q * s, -0.72 * s, 0.28 * s, 0.14 * s); c.fillStyle = '#ece8dc'; c.fillRect(-0.24 * s, -0.56 * s, 0.48 * s, 0.14 * s); c.restore(); };
    for (const [d, q, x, k] of things) { const [px, py] = P(d, at(d), x), s = F / d; if (q) auto(px, py, s, COL[q.c]); else if (k % 3) { c.fillStyle = '#7c4a36'; c.beginPath(); c.moveTo(px - 1.1 * s, py); c.lineTo(px - 0.6 * s, py - 0.8 * s); c.lineTo(px + 0.3 * s, py - 1.05 * s); c.lineTo(px + 1.1 * s, py); c.fill(); c.fillStyle = '#a0634a'; c.beginPath(); c.moveTo(px - 0.6 * s, py - 0.8 * s); c.lineTo(px + 0.3 * s, py - 1.05 * s); c.lineTo(px - 0.1 * s, py); c.lineTo(px - 0.9 * s, py); c.fill(); } else { c.fillStyle = '#6b4a30'; c.fillRect(px - 0.08 * s, py - 1.5 * s, 0.16 * s, 1.5 * s); c.fillStyle = '#5d7a3c'; for (const [a, b, e] of [[0, -2, 0.8], [-0.55, -1.7, 0.55], [0.55, -1.65, 0.6]]) { c.beginPath(); c.arc(px + a * s, py + b * s, e * s, 0, 7); c.fill(); } } }
    auto(W / 2 + r.tilt * 10 + (r.shake ? Math.sin(r.t * 60) * 5 * r.shake : 0), h * 0.965, h * 0.135, '#d24a30', r.tilt * 0.05);
    c.fillStyle = 'rgba(8,12,18,.6)'; c.fillRect(0, 0, W, 58); c.font = '800 38px Tajawal, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#ffb14a'; c.fillText('00:' + two(RACE.time - r.t), 18, 33); c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(`${Math.round(r.v * 3.6)} km/h`, W / 2, 33); c.textAlign = 'right'; c.fillStyle = '#7fe8f3'; c.fillText(String(racePoints(r)), W - 18, 33); { const s = r.shake > 0 ? 'Bump! You lost speed' : Math.abs(r.x) > 1 ? 'Back to the road!' : r.t < 3.5 ? 'Steer round the cars' : ''; if (s) { c.font = '800 34px Tajawal, sans-serif'; c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = 'rgba(8,12,18,.75)'; c.strokeText(s, W / 2, 96); c.fillStyle = '#ffdf8a'; c.fillText(s, W / 2, 96); } }
  }

  /* ---------- prizes ---------- */
  function counter() { const l = C.prizeList, count = (p) => mine.prizes.filter((q) => q === p.id).length; menu(C.prizes.en, C.counter.ar, `${C.counter.en} You have ${mine.points} points.${mine.prizes.length ? ` Yours: ${l.filter(count).map((p) => p.en.toLowerCase() + (count(p) > 1 ? ` x${count(p)}` : '')).join(', ')}.` : ''}`, l.map((p) => [`${p.en}, ${p.points} points`, () => { if (mine.points < p.points) return hud.toast(`You need ${p.points - mine.points} more points.`, 'bad'); mine.points -= p.points; mine.prizes.push(p.id); keep(); hud.toast(`${p.en}: yours. ⁨${C.congrats.ar}⁩`, 'good'); sound(988, 0.4, 0.07, 'triangle', 1.3); }])); }

  /* ---------- grown-up visitors ---------- */
  function visitors(dt, near) {
    const h = H(), list = low ? h.people.slice(0, 3) : h.people; if (near && asked < list.length && people.length === asked) { const p = list[asked++]; new GLTFLoader().loadAsync(`${w.base}people/${p.who}.glb`).then((g) => { const root = g.scene, mix = new T.AnimationMixer(root), idle = g.animations.find((q) => /idle/i.test(q.name)), [a, b] = h.at(p.u, p.v), da = h.e.ta * p.face[0] - h.e.na * p.face[1], db = h.e.tb * p.face[0] - h.e.nb * p.face[1]; if (idle) { const act = mix.clipAction(idle); act.play(); act.time = asked * 0.7; } root.traverse((q) => { if (q.isMesh) { q.castShadow = false; lampy(q.material, 0.55); } }); root.position.set(a, Y(), b); root.rotation.y = Math.atan2(da, db); ab.arcade.group.add(root); root.updateMatrixWorld(true); people.push({ p, root, mix, b: bones(root), face: root.rotation.y + TURN }); }).catch((e) => { console.warn('visitor', p.who, e); people.push(null); }); }
    if (!near) return; clock += dt; const t = h.hockey, s = clock * 0.75, tri = (q) => 1 - 4 * Math.abs((((q % 1) + 1) % 1) - 0.5), z = tri(s) * 0.86, x = tri(s * 0.71 + 0.2) * 0.42, hand = [-1, 1].map((e) => { const k = Math.max(0, z * e); return [x * (0.35 + 0.65 * k), e * (0.98 - 0.02 * k)]; }), at = (q, y, r) => { const [a, b] = h.at(t.u + q, t.v + r); return [a, Y() + y, b]; };
    ab.arcade.puck.forEach((o, i) => { const [q, r] = i ? hand[i - 1] : [x, z]; o.position.set(...at(q, 0.822, r)); });
    for (const o of people) { if (!o?.b) { o?.mix.update(dt); continue; } o.mix.update(dt); if (o.p.does === 'hockey') { const [q, r] = hand[o.p.face[1] > 0 ? 0 : 1], [a, y, b] = at(q, 0.93, r), [X, Z] = toWorld(a, b); reach(o.b, 'R', V.set(X, y, Z), o.face); } else if (o.p.does === 'play') for (const [k, q, r] of [['L', -0.17, 0], ['R', 0.12 + Math.sin(clock * 9) * 0.012, Math.sin(clock * 5) > 0 ? 0.02 : 0]]) { world(o.p.at, q, 1.09 - r, 0.29, V); reach(o.b, k, V, o.face); } }
  }

  return {
    get game() { return game; }, get points() { return mine.points; }, set points(v) { mine.points = v; }, get prizes() { return mine.prizes; }, visitors: () => people.filter(Boolean).length,
    // the button while a game is on
    button: () => (game?.kind === 'hoops' ? { label: 'Shoot', press: shoot } : null), end,
    // the button when you stand here
    near(a, b) { const h = H(), [u, v] = inHall(h, a, b); let best = null, bd = 0.85; for (const s of h.spots) if (s.game || s.prizes) { const d = Math.hypot(Math.max(0, Math.abs(s.u - u) - (s.prizes ? 2.4 : 0)), s.v - v); if (d < bd) { bd = d; best = s; } } if (!best) return null; return best.prizes ? { label: `Prizes: you have ${mine.points} points`, press: counter } : { label: `${best.game.kind === 'hoops' ? 'Basketball, 30 seconds' : 'Race down the wadi'}, ${JD} JD`, press: () => ab.arcade?.ready && begin(best.game) }; },
    tick(dt, on) { // on: the player is on this floor and near
      if (game && (w.hold !== game.hold || !on)) end(false); if (game) { game.t += dt; view(); game.kind === 'hoops' ? hoops(dt) : race(dt); }
      if (ab.arcade?.ready) visitors(dt, on); },
  };
}
