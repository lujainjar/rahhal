// The player's jump: recorded jumps, timed by the physics. main.js moves the person; this picks the clip, keeps it in step with the flight and bends the knees on landing.
//   const j = jumper()                        one for the player
//   j.press()                                 the button. The body reacts in the same picture; the feet leave the ground a moment later
//   j.ground(dt, move, act, speed) -> bool     each picture on the ground: true when the feet leave it now
//   j.flight(dt, move, act, { vy, fall })     each picture in the air: fall = how far the ground is below the feet, where the person will come down
//   j.land(move, act, speed, v)               the feet touch the ground with v metres a second
// Three kinds: `jump` (standing: arms back, both feet, knees up), `hop` (walking) and `leapL`, `leapR` (running: off one foot, lands on the other and runs on).
// The clips and their marks (off, land: when the feet leave and touch the ground) are made by tools/moves/jump.py
export const UP = 4.1, G = 14; // up with 4.1 m/s: 60 cm high, 0.59 s in the air
const WAIT = { jump: 0.15, hop: 0.09, leapL: 0.045, leapR: 0.045 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// seconds from now until somebody with vy up is `fall` metres lower
export const until = (vy, fall) => (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * Math.max(0, fall)))) / G;

// where in the running and walking clip each foot comes down, as a part of the whole clip
const DOWN = { man: { run: { L: 0.84, R: 0.31 }, walk: { L: 0.72, R: 0.22 } }, woman: { run: { L: 0.27, R: 0.72 }, walk: { L: 0.24, R: 0.73 } } };

export function jumper(who = 'man') {
  const D = DOWN[who] ?? DOWN.man;
  let h = null, kind = '', wait = -1, asked = 0, rest = 0, sink = 0, t = 9, hard = 0; const S = { get on() { return !!h && h.on; }, get kind() { return kind; }, get state() { return state; } }; let state = '';
  const start = (m, name, from, fade) => { if (h?.on) h.stop(0.08); h = m?.play(name, { from, hold: true, speed: 0, fade }) ?? null; if (h) h.ground = true; kind = name; };
  // which foot carries the body now, or came down last: that one pushes off
  const foot = (act) => { const r = act.run, p = r.time / r.getClip().duration; return (p - D.run.L + 2) % 1 < 0.5 ? 'L' : 'R'; };
  S.press = () => { asked = 0.16; }; // pressed just before landing counts too
  S.clear = () => { asked = 0; wait = -1; if (h?.on) h.stop(0.1); h = null; state = ''; };
  S.ground = (dt, m, act, speed) => {
    t += dt; asked -= dt; if (m?.feet) { const a = t / 0.1; m.feet.sink = t < 0.6 ? sink * (a < 1 ? a * (2 - a) : Math.max(0, 1 - (t - 0.1) / 0.45) ** 2) : 0; }
    if (state === 'land' && h) { // the knees take the landing. Whoever walks on is not held back
      rest -= dt; h.t = Math.min(h.to, h.t + dt * (kind === 'jump' ? 1.15 : 1)); if (rest <= 0 || (speed > 0.6 && kind === 'jump') || !h.on) { if (h.on) h.stop(speed > 0.6 ? 0.2 : 0.3); if (h.w <= 0) { h = null; state = ''; } }
    }
    if (asked > 0 && wait < 0) {
      asked = 0; const name = speed < 0.5 ? 'jump' : speed < 3 ? 'hop' : 'leap' + foot(act), c = m?.clips?.[name]; wait = WAIT[name]; state = 'push'; sink = 0; t = 9;
      start(m, name, c ? Math.max(0, c.off - wait * (name === 'jump' ? 2 : 1.6)) : 0, wait * 0.45);
    }
    if (wait < 0) return false; wait -= dt; if (h) h.t += (dt * Math.max(0, h.clip.off - h.t)) / Math.max(dt, wait + dt); if (wait > 0) return false;
    wait = -1; state = 'air'; if (m?.feet) m.feet.k = 0; return true;
  };
  S.flight = (dt, m, act, { vy, fall }) => {
    asked -= dt; wait = -1; if (state !== 'air') { state = 'air'; const c = m?.clips?.hop; start(m, 'hop', c ? c.off + (c.land - c.off) * 0.45 : 0, 0.3); } // walked over an edge
    if (!h) return; const left = until(vy, fall), more = h.clip.land - h.t; h.t += dt * clamp(more / Math.max(dt, left), 0, 2.5); // the feet reach for the ground just as it comes
  };
  S.land = (m, act, speed, v) => {
    hard = v; t = 0; const run = kind.startsWith('leap'); state = 'land'; sink = clamp((v - (speed > 0.6 ? 2.2 : 4.6)) * 0.035, 0, 0.26);
    if (m?.feet) m.feet.k = 0.5; if (!h) return; h.t = Math.max(h.t, h.clip.land); rest = speed > 0.6 ? (run ? 0.1 : 0.06) : 0.42;
    if (speed > 0.6) { const f = run ? (kind === 'leapL' ? 'R' : 'L') : 'L'; for (const n of ['run', 'walk']) act[n].time = ((D[n][f] + 0.06) % 1) * act[n].getClip().duration; } // the run goes on with the foot that has just come down
  };
  return S;
}
