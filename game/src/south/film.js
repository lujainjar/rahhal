// The films of Petra, Wadi Rum and the Dead Sea: you pay a man at the entrance, and somebody tells while the camera flies: the man himself, or at the Dead Sea a narrator (so-rawi), with music (public/sfx/sea-film.mp3).
// Words: content/south-films.json, ids so-fawwaz-f1 ... and so-dahham-f1 ...
// One language, the one picked at the start of the game: voice, words, names and title change together (RAH-200).
//   const F = makeFilms(w, S, P, { folk, get });  await F.play();  F.on;  F.stop()
// A shot: { l: line, sky, pre: seconds before he speaks, after: seconds of quiet at the end, cuts: [[from which part of the shot, camera], ...], run: things that move }
// A camera: { at: [points it flies through], to: [points it looks at], f: angle of the lens }. Points are [x, height, z], in the metres of the place.
import * as T from 'three';
import lines from '../../content/south-films.json';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { voice } from '../game/voice.js';
import { desk } from '../game/desk.js';
import { makeWalker } from './animals.js';
import { shots } from './film-places.js';

export const FILM = new Map(lines.map((l) => [l.id, l]));
// what you hear: the recording in the language of the game
export const spoken = (l) => (lang.ar ? l : FILM.get(`${l.id}-en`) ?? l);
const clamp = T.MathUtils.clamp, ease = (k) => k * k * (3 - 2 * k), V = new T.Vector3(), L = new T.Vector3();
const sentences = (t) => (t.match(/[^.؟?!]+[.؟?!…]*\s*/g) ?? [t]).map((q) => q.trim()).filter(Boolean);
// long lines come in two parts. Both languages are cut at the same sentence, so they always say the same
const parts = (ar, en) => { const A = sentences(ar), E = sentences(en); if (Math.max(ar.length, en.length) < 72 || A.length !== E.length || A.length < 2) return [[ar], [en]]; let k = 1, m = 1e9; for (let i = 1; i < E.length; i++) { const d = Math.abs(E.slice(0, i).join(' ').length - en.length / 2); if (d < m) { m = d; k = i; } } const two = (l) => [l.slice(0, k).join(' '), l.slice(k).join(' ')]; return [two(A), two(E)]; };

// the music under a film: quiet, quieter while somebody talks, and it goes out softly. Nothing at all when the sound is off
const SONG = { sea: 'sea-film', aqaba: 'aqaba-film', jerash: 'jerash-film', ajloun: 'ajloun-film' };
function music(w, name, talking) {
  const S = w.sound, C = S?.context; if (!C || !S.on) return null; const g = C.createGain(); g.gain.value = 0; g.connect(S.out); let src = null, over = false;
  fetch(`${w.base}sfx/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => C.decodeAudioData(b)).then((b) => { if (over) return; src = C.createBufferSource(); src.buffer = b; src.loop = true; src.connect(g); src.start(); }).catch((e) => console.warn('music', e));
  const f = () => g.gain.setTargetAtTime(talking() ? 0.17 : 0.36, C.currentTime, 0.45); w.tick.push(f);
  return { stop() { if (over) return; over = true; const i = w.tick.indexOf(f); if (i >= 0) w.tick.splice(i, 1); g.gain.setTargetAtTime(0, C.currentTime, 0.7); setTimeout(() => { try { src?.stop(); } catch {} g.disconnect(); }, 3500); } };
}

export function makeFilms(w, S, P, { folk, get }) {
  const st = P.sites, g = P.gorge, D = P.D.points; let run = null;
  const y = (x, z) => S.foot(x + P.at.x, z + P.at.z) ?? P.land.foot(x, z), up = ([x, z], h) => [x, y(x, z) + h, z], over = (x, z, h) => [x, P.land.bare(x, z) + h, z];
  const fr = (c, a, b, h = 0, base = null) => { const n = c.nx !== undefined ? [c.nx, c.nz] : [Math.sin(c.yaw), Math.cos(c.yaw)], x = c.x + n[1] * a + n[0] * b, z = c.z - n[0] * a + n[1] * b; return [x, (base ?? y(x, z)) + h, z]; };
  const along = (G, s, d, h) => { const i = clamp(G.S.findIndex((v) => v >= s), 0, G.line.length - 1), [x, z] = G.line[i], [a, b] = G.dir[i]; return [x + b * d, y(x, z) + h, z - a * d]; }, on = (s, d, h) => along(g, s, d, h);
  const track = (n) => st.tracks.find((q) => q.name === n).P, sun = () => { const d = w.sun.position.clone().sub(w.sun.target.position); return d.normalize(); };

  function script() {
    const more = shots(P, { y, sun, ease, clamp }); if (more) return more;
    if (P.name === 'petra') {
      const wall = g.walls[1], ch = (s, out, h) => { const q = wall.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)); return [q.x + q.nx * out, g.y(q.s) + h, q.z + q.nz * out]; }, T_ = { x: -3.07, z: 0, nx: 0.9346, nz: -0.3558 }, by = g.plaza, e = g.exit, tr = (a, b, h) => fr(T_, a, b, h, by), th = st.theatre, dy = st.deir.y, d = (a, b, h) => fr(st.deir, a, b, h, dy), S0 = D.street0, S1 = D.street1, way = (k, o, h) => { const x = S0[0] + (S1[0] - S0[0]) * k, z = S0[1] + (S1[1] - S0[1]) * k, l = Math.hypot(S1[0] - S0[0], S1[1] - S0[1]), a = (S1[0] - S0[0]) / l, b = (S1[1] - S0[1]) / l; return up([x - b * o, z + a * o], h); };
      return [
        { l: 'f1', sky: ['dawn'], pre: 2, cuts: [[0, { at: [over(-500, 900, 300), over(-800, 620, 270), over(-1100, 340, 250)], to: [over(-1500, -500, 0), over(-1700, -800, 0), over(-1900, -1100, 0)], f: 50 }]] },
        { l: 'f2', sky: ['day'], cuts: [[0, { at: [on(70, 0, 2.2), on(95, 0, 2.6), on(122, 0, 3)], to: [on(96, 0, 4), on(121, 0, 4.4), on(148, 0, 5)], f: 62 }]] },
        { l: 'f3', sky: ['day'], after: 0.4, cuts: [[0, { at: [on(e - 92, 0, 1.7), on(e - 66, 0, 1.7), on(e - 40, 0, 1.7)], to: [on(e - 62, 0, 2.4), on(e - 38, 0, 3), on(e - 14, 0, 4)], f: 58 }]] },
        { l: 'f4', sky: ['day'], pre: 3, after: 0.6, cuts: [[0, { at: [on(e - 22, 0, 1.7), on(e - 6, 0, 2.2), tr(0, 42, 4), tr(0, 37, 9)], to: [tr(0, 0, 8), tr(0, 0, 14), tr(0, 0, 18), tr(0, 0, 20)], f: 60 }]] },
        { l: 'f5', sky: ['day'], cuts: [[0, { at: [tr(-9, 19, 25), tr(5, 17, 29)], to: [tr(0, 0, 29), tr(0, 0, 32)], f: 44 }], [0.55, { at: [tr(10, 16, 2.2), tr(4, 15, 3)], to: [tr(-2, 0, 9), tr(-2, 0, 11)], f: 56 }]] },
        { l: 'f6', sky: ['gold'], cuts: [[0, { at: [on(e + 78, 0, 3.2), on(e + 112, 0, 4)], to: [on(e + 112, 9, 5), on(e + 150, 9, 6)], f: 58 }], [0.5, { at: [fr(th, -32, 62, 15), fr(th, -8, 58, 17)], to: [fr(th, 0, 20, 5), fr(th, 0, 20, 6)], f: 54 }]] },
        { l: 'f7', sky: ['day'], cuts: [[0, { at: [ch(122, 1.2, 1.35), ch(140, 1, 1.2), ch(158, 0.9, 1.15)], to: [ch(127, 0.2, 0.7), ch(145.5, 0.2, 0.7), ch(164, 0.2, 0.7)], f: 58 }]] },
        { l: 'f8', sky: ['gold'], cuts: [[0, { at: [way(-0.05, 3, 9), way(0.35, 2, 6), way(0.72, 0, 4)], to: [way(0.5, 0, 2), way(0.85, 0, 3), way(1.25, 0, 4)], f: 56 }]] },
        { l: 'f9', sky: ['day', 0.85], cuts: [[0, { at: [fr(st.qasr, 26, 46, 2.2), fr(st.qasr, 12, 50, 4.2)], to: [fr(st.qasr, 0, 0, 10), fr(st.qasr, 0, 0, 11)], f: 52 }]] },
        { l: 'f10', sky: ['gold'], cuts: [[0, { at: [fr(st.urn, -34, 74, 14), fr(st.corinth, -10, 76, 16)], to: [fr(st.silk, 0, 0, 14), fr(st.palace, 0, 0, 16)], f: 56 }]] },
        { l: 'f11', sky: ['gold'], cuts: [[0, { at: [d(-62, 78, 12), d(-34, 62, 16), d(6, 56, 22), d(44, 60, 30)], to: [d(0, 0, 19), d(0, 0, 20), d(0, 0, 21), d(0, 0, 20)], f: 54 }]] },
        { l: 'f12', sky: ['night'], pre: 1.2, after: 2.4, cuts: [[0, { at: [tr(-7, 33, 1.1), tr(-2, 37, 1.6), tr(0, 42, 2.4)], to: [tr(0, 0, 11), tr(0, 0, 13), tr(0, 0, 15)], f: 58 }]] },
      ];
    }
    if (P.name === 'sea') {
      const e = st.sea, A = (x, h, z) => [x, e + h, z], G = (x, z, h) => [x, y(x, z) + h, z], sh = st.shore, p = st.poles, m = st.mud, low = sun0(), look = (x, z, d, h) => [x + low[0] * d, e + h, z + low[1] * d];
      return [
        { l: 'f1', sky: ['dawn'], pre: 2.4, cuts: [[0, { at: [over(1250, -620, 150), over(960, -470, 135), over(700, -330, 120)], to: [A(-500, 60, 150), A(-500, 20, 120), A(-500, 0, 80)], f: 50 }]] },
        { l: 'f2', sky: ['day'], after: 1, cuts: [[0, { at: [A(-150, 30, -190), A(-128, 21, -105), A(-104, 13, -30)], to: [A(20, 8, -70), A(40, 10, -20), A(60, 12, 10)], f: 52 }]] },
        { l: 'f3', sky: ['gold'], cuts: [[0, { at: [over(330, 420, 46), over(300, 320, 40), over(262, 220, 34)], to: [over(520, 120, 20), over(560, 0, 30), over(600, -160, 40)], f: 50 }], [0.58, { at: [A(-210, 24, 250), A(-196, 20, 210)], to: [over(420, 60, 10), over(420, 20, 10)], f: 36 }]] },
        { l: 'f4', sky: ['day'], after: 0.5, cuts: [[0, { at: [G(sh(-196) + 1.6, -196, 0.75), G(sh(-180) + 1.4, -180, 0.7), G(sh(-166) + 1.5, -166, 0.8)], to: [G(sh(-188) + 0.6, -188, 0.1), G(sh(-172) + 0.4, -172, 0.1), G(sh(-157) + 0.4, -157, 0.15)], f: 52 }], [0.56, { at: [A(-22, 1.5, -212), A(-27, 1.9, -190)], to: [A(-36, 0.4, -176), A(-40, 0.5, -150)], f: 46 }]] },
        { l: 'f5', sky: ['gold'], pre: 1, after: 1.2, cuts: [[0, { at: [A(-91, 3.2, -68), A(-84, 2.4, -56), A(-77, 2.2, -47)], to: [A(-60, 2, -38), A(-58, 2, -40), A(-56.5, 2.2, -41)], f: 44 }]] },
        { l: 'f6', sky: ['day'], after: 0.6, cuts: [[0, { at: [A(-10.8, 1.1, -22.5), A(-11.6, 1, -20.2)], to: [A(-15, 0.35, -19), A(-15, 0.35, -19)], f: 42 }], [0.55, { at: [A(-31, 7, 30), A(-28, 11, 25)], to: [A(-22, 0, 20), A(-22, 0, 20)], f: 46 }]] },
        { l: 'f7', sky: ['day'], cuts: [[0, { at: [G(17.4, 46.6, 1.65), G(16.9, 47.6, 1.6)], to: [G(14.2, 50.2, 1.15), G(14.2, 50.2, 1.2)], f: 44 }], [0.52, { at: [G(23.8, 59.6, 1.6), G(22.2, 60.6, 1.55)], to: [G(18.4, 55.6, 1.1), G(18, 55.8, 1.1)], f: 48 }]] },
        { l: 'f8', sky: ['gold'], cuts: [[0, { at: [A(-112, 26, 108), A(-104, 20, 142), A(-96, 15, 176)], to: [A(-46, 0, 148), A(-50, 0, 168), A(-56, 0, 194)], f: 50 }]] },
        { l: 'f9', sky: ['day', 0.6], run: 'leave', pre: 1, after: 1.2, cuts: [[0, { at: [[p[3].x + 9, p[3].y + 5.5, p[3].z + 9], [p[3].x + 5, p[3].y + 4.6, p[3].z + 7]], to: [[p[1].x, p[1].y + 2, p[1].z - 4], [p[0].x, p[0].y, p[0].z - 8]], f: 56 }]] },
        { l: 'f10', sky: ['dusk'], pre: 0.8, after: 0.8, cuts: [[0, { at: [A(3, 2.3, 7.4), A(-4, 2.2, 6.6), A(-11, 2.1, 6.1)], to: [look(-10, 6, 400, 34), look(-16, 6, 400, 30), look(-22, 6, 400, 26)], f: 48 }]] },
        { l: 'f11', sky: ['dusk'], pre: 1, after: 3.4, cuts: [[0, { at: [A(-40, 2.2, -6), A(-74, 11, -18), A(-132, 34, -44)], to: [A(14, 4, 4), A(20, 6, 0), A(40, 10, -14)], f: 54 }]] },
      ];
    }
    const A = st.arches.fruth, ar = (a, b, h) => fr(A, a, b, h, A.y), K = st.khazali, k = (s, h) => along(K, s, 0, h), south = track('south'), te = (a, b, h) => fr(st.tents, a, b, h, st.tents.y), sp = (a, b, h) => fr(st.spring, a, b, h), low = sun0(), D2 = D.dune;
    const draw = (i, a, b) => { const [x, z] = st.drawings[i], q = st.draws[i]; return { at: [[x + q.nx * a[0] + q.nz * a[1], q.y + 1.5, z + q.nz * a[0] - q.nx * a[1]], [x + q.nx * b[0] + q.nz * b[1], q.y + 1.65, z + q.nz * b[0] - q.nx * b[1]]], to: [[q.x, q.y + 1.65, q.z]], f: 50 }; };
    return [
      { l: 'f1', sky: ['dawn'], pre: 2.6, cuts: [[0, { at: [over(-16, 5076, 9), over(-16 + low[0] * 26, 5076 + low[1] * 26, 11)], to: [[-16 + low[0] * 900, P.land.bare(-16, 5076) + 60, 5076 + low[1] * 900]], f: 40 }]] },
      { l: 'f2', sky: ['gold'], pre: 0.8, after: 1.2, cuts: [[0, { at: [over(420, 3700, 210), over(330, 4250, 190), over(260, 4750, 175)], to: [over(60, 5600, 40), over(60, 6100, 40), over(80, 6600, 40)], f: 54 }]] },
      { l: 'f3', sky: ['gold'], cuts: [[0, { at: [over(20, 5860, 34), over(-60, 5885, 46), over(-140, 5930, 60)], to: [over(-40, 6010, 30), over(-130, 6050, 36), over(-230, 6100, 40)], f: 52 }]] },
      { l: 'f4', sky: ['day'], after: 0.5, cuts: [[0, { at: [ar(3, 40, 3), ar(0, 20, 2.4), ar(-2, 4, 2.2)], to: [ar(0, 0, 12), ar(0, 0, 13), ar(-1, -4, 13)], f: 62 }], [0.68, { at: [ar(34, 36, 22), ar(22, 42, 26)], to: [ar(0, 0, 9), ar(0, 0, 9)], f: 50 }]] },
      { l: 'f5', sky: ['day'], cuts: [[0, { at: [k(3, 1.8), k(14, 1.8), k(26, 1.7)], to: [k(20, 2.6), k(34, 2.6), k(48, 2.4)], f: 62 }]] },
      { l: 'f6', sky: ['day'], cuts: [[0, draw(0, [0.9, -0.8], [0.2, 0])], [0.34, draw(1, [0.6, 0.9], [0.2, 0.2])], [0.67, draw(2, [1, 0], [0, 0])]] },
      { l: 'f7', sky: ['gold'], run: 'camels', cuts: [[0, { at: [over(D2[0] - 34, D2[1] + 22, 2.2), over(D2[0] - 26, D2[1] + 25, 3)], to: [over(D2[0] - 14, D2[1], 1.8), over(D2[0] - 9, D2[1], 1.8)], f: 40 }]] },
      { l: 'f8', sky: ['day'], cuts: [[0, { at: [sp(-7, 9, 2.1), sp(-3, 7, 1.9)], to: [sp(0, 0, 0.9), sp(0.6, -0.4, 1.3)], f: 52 }], [0.6, { at: [sp(13, 17, 2), sp(11, 18, 2.2)], to: [sp(7, 7, 0.5), sp(6, 7, 0.5)], f: 44 }]] },
      { l: 'f9', sky: ['gold'], run: 'jeep', cuts: [[0, 'jeephigh'], [0.58, 'jeeplow']] },
      { l: 'f10', sky: ['dusk'], cuts: [[0, { at: [te(-26, 40, 9), te(-10, 34, 6), te(3, 26, 3.4)], to: [te(0, -4, 2), te(0, -4, 2), te(0, -3, 1.6)], f: 54 }]] },
      { l: 'f11', sky: ['night'], pre: 1, after: 3, cuts: [[0, { at: [te(4, 7, 1.3), te(4, 8, 1.5), te(4, 9, 2)], to: [te(0, -2, 0.9), te(0, -4, 2.6), te(-3, -12, 22), te(-5, -14, 48)], f: 62 }]] },
    ];
  }
  // where the sun comes up, flat on the ground
  function sun0() { const d = sun(), l = Math.hypot(d.x, d.z) || 1; return [d.x / l, d.z / l]; }
  const curve = (p) => (p.length > 1 ? new T.CatmullRomCurve3(p.map((q) => new T.Vector3(...q)), false, 'centripetal') : { getPoint: (_, o) => o.set(...p[0]) });

  async function play(who) {
    if (run || (desk.who && desk.who !== 'film')) { if (!run) hud.toast('Finish your mission first', 'bad'); return false; }
    const me = (run = { over: false, skip: false }), name = who.def.name, id = `so-${who.id}-`, back = { x: w.pos.x, z: w.pos.z, f: w.face, sky: w.time.name, fov: w.cam.fov }, dark = document.getElementById('dark'), cam = w.cam, body = document.body.classList, movers = [], fog = w.far.far;
    desk.take('film', () => (me.skip = true));
    const swallow = (e) => { if (e.ctrlKey || e.metaKey) return; e.stopImmediatePropagation(); if (e.type === 'keydown' && /^(KeyK|Escape)$/.test(e.code)) me.skip = true; else if (/Arrow|Space/.test(e.code)) e.preventDefault(); }, button = Object.assign(document.createElement('button'), { id: 'filmSkip', textContent: 'Skip', onclick: () => (me.skip = true) });
    const black = (on, words = '') => { dark.className = on ? `on${words ? ' words' : ''}` : ''; dark.textContent = words; dark.dataset.asis = ''; dark.style.transitionDuration = '.35s'; }, sleep = (s) => new Promise((ok) => { let t = 0; const f = (dt) => { t += dt; if (t >= s || me.skip || run !== me) { const i = w.tick.indexOf(f); if (i >= 0) w.tick.splice(i, 1); ok(); } }; w.tick.push(f); });
    const hold = { x: w.pos.x, y: w.pos.y, z: w.pos.z, face: w.face }; let shot = null, done = null; me.drop = () => { if (w.hold === hold) w.hold = null; const f = done; done = null; shot = null; f?.(); };
    // he talks, the camera flies: once for every picture, after the bodies have moved
    const view = (_, dt) => {
      if (!shot) return; const s = shot; s.t += dt; const k = clamp(s.t / s.len, 0, 1); while (s.n + 1 < s.cuts.length && k >= s.cuts[s.n + 1].k) s.n++; const c = s.cuts[s.n], q = clamp((k - c.k) / ((s.cuts[s.n + 1]?.k ?? 1) - c.k), 0, 1);
      s.run?.(dt); if (c.own) c.own(q, V, L); else { const u = q * 0.7 + ease(q) * 0.3; c.at.getPoint(u, V); c.to.getPoint(u, L); } const floor = y(V.x, V.z) + 0.9; if (V.y < floor) V.y = floor;
      cam.position.set(V.x + P.at.x, V.y, V.z + P.at.z); cam.up.set(0, 1, 0); cam.lookAt(L.x + P.at.x, L.y - (cam.aspect < 1 ? 0.03 * V.distanceTo(L) : 0), L.z + P.at.z); const f = cam.aspect < 1 ? Math.min(82, c.f * 1.35) : c.f; if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
      hold.x = cam.position.x; hold.z = cam.position.z; hold.y = y(V.x, V.z);
      const h = s.t - s.pre; if (h >= 0 && !s.told) { s.told = true; const v = voice.line(spoken(s.line), s.line.who); v.length.then((n) => { if (n && shot === s) { s.say = n; s.len = s.pre + n + s.after; } }); }
      if (h >= 0) { const j = s.N > 1 && h / s.say > s.cut ? 1 : 0; const over_ = h > s.say + 0.5 ? -2 : j; if (over_ !== s.shown) { s.shown = over_; if (over_ < 0) hud.quiet(); else words(s, j); } }
      if (s.t >= s.len || me.skip) { const f2 = done; done = null; f2?.(); }
    };
    const words = (s, j) => { const A = s.A[j], E = s.E[j]; const who_ = s.line.who === `so-${who.id}` ? name : ['Narrator', 'الراوي']; hud.say({ name: lang.ar ? who_[1] : who_[0], ar: lang.ar ? A : null, text: E }); };
    const song = SONG[P.name] ? music(w, SONG[P.name], () => shot?.told && shot.t - shot.pre < shot.say + 0.2) : null; movers.push(() => song?.stop());
    const RUN = {
      async leave(s) { movers.push(() => st.level(0)); st.level(40); return () => { const k = clamp((s.t / s.len - 0.1) / 0.72, 0, 1); st.level(40 * (1 - ease(k))); }; },
      async camels() { const [x0, z0] = D.dune, L_ = []; for (let i = 0; i < (w.low ? 3 : 5); i++) { const a = await makeWalker('camel', get, { shade: [1, 0.86, 1.1, 0.93, 1.04][i] }); P.group.add(a.mesh); movers.push(() => { a.free(); a.mesh.removeFromParent(); }); L_.push({ a, x: x0 - 16 - i * 5.2, t: i * 1.7 }); } return (dt) => { for (const c of L_) { c.x += 1.15 * dt; const z = z0 + 0.5 * Math.sin(c.x / 9), b = c.a.step(dt, 1.15); c.a.mesh.position.set(c.x, y(c.x, z) + b, z); c.a.mesh.rotation.set(0, 0, Math.atan2(y(c.x + 0.8, z) - y(c.x - 0.8, z), 1.6)); } }; },
      async jeep(s) {
        const T_ = track('south'), way = []; for (let i = 1, m = 0; i < T_.length && m < 1100; i++) { const [a, b] = T_[i - 1], [c, d] = T_[i], l = Math.hypot(c - a, d - b); if (m + l > 620) way.push([c, d]); m += l; }
        const [a, b] = way[0], [c, d] = way[1], W = (p) => S.world(...p), [X, Z] = W([a, b]), o = w.drive.spawn('offroad', { x: X, z: Z, yaw: Math.atan2(c - a, d - b), color: '#e8e4da' }); o.driver = true; w.fuel?.set?.(o, 99); w.drive.bot(o, way.slice(1).map(W), 21); movers.push(() => { w.drive.bot(o, null); w.drive.remove(o); });
        const at = () => S.local(o.x, o.z); for (const q of s.cuts) if (typeof q.cam === 'string') { const high = q.cam === 'jeephigh'; q.f = high ? 46 : 40; q.own = (k, v, l) => { const [x, z] = at(), sx = Math.sin(o.yaw), cz = Math.cos(o.yaw); if (high) { v.set(x - sx * (34 - 10 * k) + cz * 16, o.y + 30 - 10 * k, z - cz * (34 - 10 * k) - sx * 16); l.set(x + sx * 10, o.y, z + cz * 10); } else { v.set(x + sx * (9 - 4 * k) + cz * 6, o.y + 1.2, z + cz * (9 - 4 * k) - sx * 6); l.set(x, o.y + 0.9, z); } }; } return null;
      },
    };
    try {
      hud.quiet(); body.add('film'); addEventListener('keydown', swallow, true); addEventListener('keyup', swallow, true); document.body.append(button); for (const q in w.key) w.key[q] = 0; w.lock = () => true;
      black(true, { petra: 'Petra · البتراء', rum: 'Wadi Rum · وادي رم', sea: 'The Dead Sea · البحر الميت', aqaba: 'Aqaba · العقبة', jerash: 'Jerash · جرش', ajloun: 'Ajloun · عجلون' }[P.name].split(' · ')[lang.ar ? 1 : 0]); await sleep(0.5); w.hold = hold; w.fly(true); w.calm = true; w.pose.push(view); w.time.mix('dawn', 'dawn', 0, 0); await sleep(1.5);
      const all = script(); w.far.far = fog * 1.25;
      for (const q of all) {
        if (me.skip || run !== me) break; const line = FILM.get(id + q.l), [A, E] = parts(line.ar, line.en), cut = E.length > 1 ? E[0].length / line.en.length : 1, say = Math.max(3, line.en.length / 15), pre = q.pre ?? 0.5, after = q.after ?? 0.7;
        const s = { ...q, line, A, E, N: A.length, cut, t: 0, n: 0, pre, after, say, len: pre + say + after, shown: -2, cuts: q.cuts.map(([k, c]) => (typeof c === 'string' ? { k, cam: c, f: 50 } : { k, f: c.f, at: curve(c.at), to: curve(c.to) })) };
        black(true, dark.classList.contains('words') ? dark.textContent : ''); await sleep(0.4); shot = null; if (me.skip || run !== me) break;
        w.time.mix(q.sky[0], q.sky[0], 0, q.sky[1] ?? 0); s.run = q.run ? await RUN[q.run](s) : null; const c0 = s.cuts[0]; if (c0.own) c0.own(0, V, L); else c0.at.getPoint(0, V); P.ground.update(V.x, V.z, true); w.city.changed = true;
        shot = s; me.at = s; const end = new Promise((ok) => (done = ok)); await new Promise((r) => setTimeout(r, 120)); black(false); await end; hud.quiet();
      }
    } finally {
      if (run === me) run = null; voice.stop(); black(true); await new Promise((r) => setTimeout(r, 380)); shot = null; { const i = w.pose.indexOf(view); if (i >= 0) w.pose.splice(i, 1); } for (const f of movers) f(); button.remove(); removeEventListener('keydown', swallow, true); removeEventListener('keyup', swallow, true); body.remove('film'); hud.quiet(); w.lock = null; w.calm = false; if (w.hold === hold) w.hold = null; w.fly(false); cam.fov = back.fov; cam.updateProjectionMatrix();
      if (S.place === P) { if (w.far) w.far.far = fog; w.place(back.x, back.z, back.f); w.look(back.f, 0.12, 3.6); P.ground.update(...S.local(back.x, back.z), true); } desk.free('film'); if (w.alive?.clock?.stopped) w.setTime(back.sky); w.city.changed = true; black(false); setTimeout(() => (dark.style.transitionDuration = ''), 500);
    }
    return !me.skip;
  }
  return { play, get on() { return !!run; }, get at() { return run?.at; }, stop() { if (run) run.skip = true; }, free() { if (run) { run.skip = true; run.drop?.(); run = null; } } };
}
