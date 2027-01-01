// What a mission can do. A mission is one async function, run(k), that reads like its story:
//   await k.go([x, z], 'Go to the garage');  await k.talk('boss-welcome');  k.earn(20, 'Tea money');
// Every wait ends by itself when the player stops the mission, and k.fail('reason') ends it with "Mission failed".
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { voice } from '../game/voice.js';
import { wallet } from '../game/wallet.js';
import words from '../../content/gang-lines.json';
import local from '../../content/voice-lines.json';
import { MORE, choices, answer, readTime, timer } from '../story/more.js';
import { roomLook } from './look.js';
import opening from '../../content/opening-lines.json';
import arrival from '../../content/story-lines.json';
import papers from '../../content/papers-lines.json';

export const NAMES = { 'abu-sakhra': 'Abu Sakhra', 'nos-dinar': 'Half Dinar', doctor: 'The Doctor', kilo: 'Kilo', 'thug-a': "Kilo's man", 'thug-b': "Kilo's man", raneem: 'Raneem', 'abu-laith': 'Abu Laith', 'rima-baker': 'Rima', 'um-khaled': 'Um Khaled' };
const LINE = Object.fromEntries([...local, ...opening, ...arrival, ...papers, ...words].map((l) => [l.id.replace(/^gang-/, ''), l]));
class Stop extends Error {} class Fail extends Error {}

export function makeKit(w, people, fight, more) {
  const { pos, geo, city, life, scene } = w; let job = null;
  const far = (a, b = pos) => Math.hypot(a[0] - b.x, a[1] - b.z), inCar = () => w.drive?.car ?? null;
  // the yellow light over the place to go to
  const beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color('#ffc44d') } }, vertexShader: 'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float h;void main(){gl_FragColor=vec4(c*1.3,.55*pow(1.-h,2.2));}' })); beam.visible = false; scene.add(beam);
  function show(at, r = 1.6) { beam.visible = !!at; if (at) { beam.position.set(at[0], geo.foot(at[0], at[1]) - 0.2, at[1]); beam.scale.set(r, r > 3 ? 5 : 3, r); } }

  /* ---------- places ---------- */
  const load = (x, z, r = 130) => geo.need(x - r, z - r, x + r, z + r);
  const clear = (x, z, r) => { const [a, b] = city.push(x, z, r); return Math.hypot(a - x, b - z) < 0.25 && !geo.inside(x, z); };
  // a free place on the pavement near here; and one for a parked car, beside the road
  function pave(x, z) {
    for (let d = 0; d < 60; d += 4) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + d, q = life.place(x + Math.sin(a) * d, z + Math.cos(a) * d, (r) => r.pave > 0 && !r.bridge); if (!q) continue;
      for (const s of [1, -1]) { const o = life.spot(q.r, q.s, s, q.r.w / 2 + q.r.pave * 0.55, {}); if (clear(o.x, o.z, 0.35)) return [o.x, o.z]; } }
    return city.push(x, z, 0.4);
  }
  // the nearest place on a big street
  function road(x, z) { for (const big of [/prim|trunk|sec/, /./]) for (let d = 0; d < 80; d += 5) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28, q = life.place(x + Math.sin(a) * d, z + Math.cos(a) * d, (r) => r.w >= 5 && !r.bridge && /prim|trunk|sec|tert|resid|uncl/.test(r.c) && big.test(r.c)); if (q) { const o = life.spot(q.r, q.s, 1, 0, {}); return [o.x, o.z]; } } return [x, z]; }
  function lot(x, z, gap = 6.5) {
    const full = (a, b) => [...city.parkedNear(a, b, 12), ...life.extra, ...life.cars, ...(w.buses?.near ?? [])].some((c) => Math.hypot(c.x - a, c.z - b) < gap + (c.hl > 3 ? c.hl - 2 : 0));
    let any = null; for (let d = 0; d < 90; d += 6) for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + d, q = life.place(x + Math.sin(a) * d, z + Math.cos(a) * d, (r) => r.w >= 5 && !r.bridge && /prim|sec|tert|resid|uncl/.test(r.c)); if (!q) continue;
      for (const s of [1, -1]) { const o = life.spot(q.r, q.s, s, q.r.w / 2 - 1.15, {}), p = { x: o.x, z: o.z, yaw: Math.atan2(o.tx, o.tz) }; any ??= p; const f = [Math.sin(p.yaw) * 1.6, Math.cos(p.yaw) * 1.6]; if (!full(p.x, p.z) && clear(p.x + f[0], p.z + f[1], 0.95) && clear(p.x - f[0], p.z - f[1], 0.95)) return p; } }
    return any ?? { x, z, yaw: 0 };
  }

  /* ---------- waiting ---------- */
  const settle = (e) => { const j = job; if (!j) return; j.dead = e; for (const q of j.waits.splice(0)) q.no(e); };
  function until(f) { const j = job; if (!j || j.dead) return Promise.reject(j?.dead ?? new Stop()); return new Promise((yes, no) => j.waits.push({ f, yes, no })); }
  const alive = (j) => { if (job !== j || j.dead) throw j.dead ?? new Stop(); };

  function make(m, from) {
    const j = { m, waits: [], clean: [], rules: [], dead: null, title: m.title, from, t: 0 };
    const goal = (text, at = null, r) => { hud.goal(m.title, text, at); show(at, r); };
    const k = {
      w, people, fight, from, hud, wallet, far, inCar, pave, lot, road, goal, until, show,
      get t() { return j.t; }, get on() { return job === j; },  get stars() { return w.police?.stars ?? 0; },
      own(f) { j.clean.push(f); return f; }, // undone when the mission ends, however it ends
      rule(f) { j.rules.push(f); return () => { const i = j.rules.indexOf(f); if (i >= 0) j.rules.splice(i, 1); }; }, // f() gives a reason to fail, or nothing
      fail(why) { settle(new Fail(why)); throw j.dead; },
      stop() { settle(new Stop()); throw j.dead; },
      mark(n) { j.from = Math.max(j.from, n); j.marked?.(j.from); }, // "Try again" starts here
      wait: (s) => { const e = j.t + s; return until(() => j.t >= e); },
      async load(x, z, r) { await load(x, z, r); alive(j); },
      // walk or drive there. o.r: how close; o.car: only in this car; o.foot: only on foot; o.when: something else that must be true
      async go(at, text, { r = 2.4, car = null, foot = false, when = null, also = null } = {}) {
        await k.load(at[0], at[1]); let said = null; goal(text, at, r);
        await until(() => { const c = inCar(), miss = car && c !== car; also?.(); if (miss !== said) { said = miss; if (miss) goal('Get back in the car', [car.x, car.z], 2); else goal(text, at, r); } if (miss) { hud.goal(m.title, 'Get back in the car', [car.x, car.z]); return false; } return far(at) < r && (!foot || !c) && (!car || Math.abs(car.v) < 6) && (!when || when()); });
        show(null);
      },
      async streetAt(x, z) { await k.load(x, z); const p = lot(x, z); return [p.x, p.z]; }, // the street nearest to a place on the map
      async npc(model, x, z, yaw = 0, more = {}) { await k.load(x, z, 40); const p = await people.add(model, x, z, yaw, { title: NAMES[model], near: true, ...more }); if (job !== j || j.dead) { p.remove(); throw j.dead ?? new Stop(); } j.clean.push(() => p.remove()); return p; },
      async car(kind, at, color) { await k.load(at.x, at.z, 60); await until(() => w.drive); const o = w.drive.spawn(kind, { ...at, color }); j.clean.push(() => { if (inCar() !== o) w.drive.remove(o); else { o.keep = false; } }); return o; }, // you may keep the one you sit in
      async enter(o, text) { goal(text, [o.x, o.z], 2); let t = 0; await until(() => { if ((t = (t + 1) % 20) === 0 && !inCar()) hud.goal(m.title, text, [o.x, o.z]); return inCar() === o && !w.drive.act; }); show(null); },
      // someone speaks. answers: what you can say; gives back which one was picked
      async talk(id, answers = ['Continue'], who = null) {
        const l = LINE[id]; if (!l) throw new Error(`no line ${id}`); let pick = null; const p = who ?? people.list.find((q) => q.model === l.who && !q.down && !q.hide); if (p && !p.seated) { p.go(null); p.look(pos.x, pos.z); } if (p) p.base = 'talk';
        if (p && !w.ride && !w.hold) { const f = Math.atan2(p.x - pos.x, p.z - pos.z); w.place(pos.x, pos.z, f); roomLook(w, f, w.rooms?.at(pos.x, pos.z) ? 0.5 : 0.62, 2.7, [p.x, p.z]); } // look past the player at whoever speaks
        const name = l.by ? NAMES[l.by] : p?.title ?? NAMES[l.who], more = MORE[id]; voice.say(l.who, l.en); const one = !more && answers.length === 1, clock = timer(); let spoken = 0; if (one) voice.length(l.who, l.en).then((s) => (spoken = s)); hud.say({ name, ar: voice.ar(l.who, l.en) ?? l.ar, text: l.en, answers: one && answers[0] === 'Continue' ? [] : more ? choices(id, (i) => { pick = i; }) : answers.map((t, i) => [t, () => { pick = i; }]) });
        if (one && answers[0] === 'Continue') hud.tap(() => (pick = 0));
        // only one thing to say: it is said by itself after you have read the line, a press says it at once
        try { await until(() => { if (p && !p.seated && !p.down) p.look(pos.x, pos.z); if (one && clock() > readTime({ en: l.en + (answers[0] === 'Continue' ? '' : answers[0]), ar: l.ar }, spoken)) pick ??= 0; return pick !== null; }); if (more) await answer(id, pick, name, until); } finally { if (p) p.base = p.rest ?? 'idle'; if (job === j) { voice.stop(); hud.quiet(); } } return pick;
      },
      // a question with no line of its own: only your replies (content/more.json)
      async ask(key, name) {
        let pick = null; hud.say({ name, text: '', answers: choices(key, (i) => { pick = i; }) });
        try { await until(() => pick !== null); await answer(key, pick, name, until); } finally { if (job === j) { voice.stop(); hud.quiet(); } } return pick;
      },
      // they shout it while the game goes on
      shout(id, who = null) { const l = LINE[id], p = who ?? people.list.find((q) => q.model === l.who); voice.say(l.who, l.en); hud.toast(`${p?.title ?? NAMES[l.who]}: \u2068${voice.ar(l.who, l.en) ?? l.ar}\u2069 \u2066${l.en}\u2069`); },
      async beat(list, text) { for (const p of list) { p.foe = true; p.prey = false; hud.blip(`foe${list.indexOf(p)}`, null); } goal(text); await until(() => { let n = 0; list.forEach((p, i) => { hud.blip(`foe${i}`, p.down ? null : { x: p.x, z: p.z, color: '#ff4b3e', size: 6 }); if (!p.down) n++; }); return !n; }); },
      // stay out of their sight long enough, or reach the hiding place: a friend's yard some streets away
      async lose(text = 'Lose the police') {
        if (!k.stars) return; goal(text); const d = inCar() ? 520 : 170, x = pos.x, z = pos.z; await k.load(x, z, d + 80); let at = null, best = -1e9;
        const cops = w.life.extra.filter((o) => o.police);
        for (let i = 0; i < 12; i++) {
          const f = i * 0.524, p = lot(x + Math.sin(f) * d, z + Math.cos(f) * d); if (!p || Math.hypot(p.x - x, p.z - z) < d * 0.6) continue; const l = w.drive.route(x, z, p.x, p.z); if (!l) continue;
          let len = 0; for (let n = 1; n < l.length; n++) len += Math.hypot(l[n][0] - l[n - 1][0], l[n][1] - l[n - 1][1]);
          const v = -Math.abs(len - d * 1.3) + Math.min(...cops.map((o) => Math.hypot(o.x - p.x, o.z - p.z)), 300) * 0.5; if (len > d * 0.7 && v > best) { best = v; at = [p.x, p.z]; }
        }
        if (!at) { await until(() => !k.stars); return; }
        goal(`${text}. A friend hides you at the marked yard`, at, 6);
        await until(() => { if (k.stars && far(at) < (inCar() ? 8 : 4)) { w.police.set(0); hud.toast('Hidden. The police drive past', 'good'); } return !k.stars; }); show(null);
      },
      earn(n, why) { wallet.earn(n, why); j.won = (j.won ?? 0) + n; },
      dark: async (f) => { const d = document.getElementById('dark'); d.className = 'on'; try { await k.wait(0.9); await f(); alive(j); } finally { d.className = ''; } },
    };
    j.k = Object.assign(k, more(k, j)); return j;
  }
  function clean(j) { for (const f of j.clean.splice(0).reverse()) try { f(); } catch (e) { console.warn(e); } for (let i = 0; i < 8; i++) hud.blip(`foe${i}`, null); hud.clock(null); hud.bar('load', null); hud.foe(null); show(null); hud.goal('', ''); voice.stop(); hud.quiet(); }

  return {
    get now() { return job; }, load, pave, lot, road, far, show, inCar,
    // gives back { how: 'done' | 'failed' | 'stopped', why, won, from }
    async run(m, from = 0, marked = null) {
      if (job) { settle(new Stop()); clean(job); } const j = (job = make(m, from)); j.marked = marked; let how = 'done', why = '';
      try { await m.run(j.k); alive(j); } catch (e) { how = e instanceof Fail ? 'failed' : 'stopped'; why = e.message; if (!(e instanceof Fail || e instanceof Stop)) { console.error(e); how = 'failed'; why = 'Something broke in this mission'; } }
      if (job === j) { clean(j); job = null; } return { how, why, won: j.won ?? 0, from: j.from };
    },
    stop() { if (!job) return; const j = job; settle(new Stop()); clean(j); job = null; },
    lose(why) { settle(new Fail(why)); },
    update(dt) {
      beam.material.uniforms.c.value.setRGB(1, 0.77, 0.3); const j = job; if (!j) return; j.t += dt;
      for (const f of [...j.rules]) { const why = f(dt); if (why) { settle(new Fail(why)); return; } }
      for (const q of [...j.waits]) { let ok = false; try { ok = q.f(); } catch (e) { j.waits.splice(j.waits.indexOf(q), 1); q.no(e); continue; } if (ok) { const i = j.waits.indexOf(q); if (i >= 0) j.waits.splice(i, 1); q.yes(ok); } }
    },
  };
}
