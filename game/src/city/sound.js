// The sound of Amman, made in code while you play (audio synthesis). Footsteps and the insides of places are
// recordings (samples.js).
// Nothing starts before the first click or key, because browsers want it that way.
import { makeSamples, placeKind } from './samples.js';

export function makeSound({ on = true } = {}) {
  let C = null, out, samples, noise, beds = {}, cars = [], tStep = 0, tBird = 2, tHorn = 9, tCall = 6, want = on;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const node = (k, o = {}, to) => { const n = C['create' + k](); for (const q in o) typeof o[q] === 'number' && n[q] instanceof AudioParam ? (n[q].value = o[q]) : (n[q] = o[q]); if (to) n.connect(to); return n; };
  const hiss = (to, rate = 1) => { const s = node('BufferSource', { buffer: noise, loop: true }, to); s.playbackRate.value = rate; s.start(0, Math.random() * 3); return s; };
  function start() {
    if (C) { C.resume(); return; }
    const A = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!A) return;
    C = new A();
    out = node('Gain', { gain: 0 }); const lim = node('DynamicsCompressor', { threshold: -16, ratio: 5 }, C.destination); out.connect(lim);
    out.gain.setTargetAtTime(want ? 0.85 : 0, C.currentTime, 0.6);
    samples = makeSamples(C, out);
    noise = C.createBuffer(1, C.sampleRate * 4, C.sampleRate);
    { // white noise; its end fades so the loop does not click
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const f = 2000; for (let i = 0; i < f; i++) d[d.length - f + i] = d[d.length - f + i] * (1 - i / f);
    }
    // the hum of the city, wind for when you are high up, and crickets at night
    const bed = (type, f, q, v) => { const g = node('Gain', { gain: 0 }, out), b = node('BiquadFilter', { type, frequency: f, Q: q }, g); hiss(b, v); return { g, b }; };
    beds.hum = bed('lowpass', 210, 0.4, 0.5); beds.far = bed('bandpass', 620, 0.5, 0.8); beds.wind = bed('bandpass', 420, 1.1, 0.7);
    { const g = node('Gain', { gain: 0 }, out), am = node('Gain', { gain: 0 }, g), o = node('Oscillator', { type: 'sine', frequency: 4350 }, am), l = node('Oscillator', { type: 'square', frequency: 17 }), d = node('Gain', { gain: 0.5 }, am.gain); l.connect(d); o.start(); l.start(); beds.night = { g }; }
    // four voices for the four cars nearest to you: an engine and the noise of its tyres
    for (let i = 0; i < 4; i++) {
      const p = node('Panner', { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 5, rolloffFactor: 1.5, maxDistance: 120 }, out), g = node('Gain', { gain: 0 }, p),
        lp = node('BiquadFilter', { type: 'lowpass', frequency: 260, Q: 0.8 }, g), a = node('Oscillator', { type: 'sawtooth', frequency: 48 }, lp), b = node('Oscillator', { type: 'triangle', frequency: 24.3 }, lp), tg = node('Gain', { gain: 0 }, p), tf = node('BiquadFilter', { type: 'bandpass', frequency: 900, Q: 0.6 }, tg);
      a.start(); b.start(); hiss(tf, 1); cars.push({ p, g, lp, a, b, tg });
    }
  }
  const place = (n, x, y, z) => { if (n.positionX) { const t = C.currentTime; n.positionX.setTargetAtTime(x, t, 0.05); n.positionY.setTargetAtTime(y, t, 0.05); n.positionZ.setTargetAtTime(z, t, 0.05); } else n.setPosition(x, y, z); };
  const at = (x, y, z, ref = 6) => { const p = node('Panner', { panningModel: 'equalpower', refDistance: ref, rolloffFactor: 1.2 }, out); if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); return p; };
  const end = (n, p, t) => { n.stop(t); n.onended = () => p.disconnect(); };
  function foot(hard, run) {
    const t = C.currentTime, g = node('Gain', { gain: 0 }, out), f = node('BiquadFilter', { type: 'bandpass', frequency: rnd(0.85, 1.2) * (hard ? 1500 : 620), Q: 0.9 }, g), s = node('BufferSource', { buffer: noise }, f), v = (hard ? 0.09 : 0.11) * (run ? 1.7 : 1) * rnd(0.8, 1.15);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + (hard ? 0.075 : 0.13));
    s.start(t, Math.random() * 3); end(s, g, t + 0.16);
  }
  function bird(x, y, z) {
    const p = at(x, y, z, 7), n = 2 + Math.floor(rnd(0, 5)), f0 = rnd(2700, 4300); let t = C.currentTime + 0.02;
    const o = node('Oscillator', { type: 'sine' }), g = node('Gain', { gain: 0 }, p); o.connect(g); o.start(t);
    for (let i = 0; i < n; i++) { const d = rnd(0.05, 0.11); o.frequency.setValueAtTime(f0 * rnd(0.9, 1.1), t); o.frequency.exponentialRampToValueAtTime(f0 * rnd(1.15, 1.5), t + d * 0.4); o.frequency.exponentialRampToValueAtTime(f0 * 0.85, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + d * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d); t += d + rnd(0.03, 0.12); }
    end(o, p, t + 0.05);
  }
  function horn(x, y, z) {
    const p = at(x, y, z, 9), g = node('Gain', { gain: 0 }, p), f = node('BiquadFilter', { type: 'lowpass', frequency: 2100 }, g); let t = C.currentTime + 0.02; const n = Math.random() < 0.6 ? 2 : 1, k = rnd(0.94, 1.06), os = [415, 523].map((q) => node('Oscillator', { type: 'sawtooth', frequency: q * k }, f));
    for (const o of os) o.start(t);
    for (let i = 0; i < n; i++) { const d = rnd(0.08, n > 1 ? 0.14 : 0.4); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.012); g.gain.setValueAtTime(0.1, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.03); t += d + 0.1; }
    for (const o of os) end(o, p, t + 0.05);
  }
  // people talking far off: a voice shape without words
  function talk(x, y, z) {
    const p = at(x, y, z, 3), f0 = Math.random() < 0.5 ? rnd(105, 140) : rnd(180, 230), g = node('Gain', { gain: 0 }, p), a = node('BiquadFilter', { type: 'bandpass', frequency: 600, Q: 5 }, g), b = node('BiquadFilter', { type: 'bandpass', frequency: 1400, Q: 7 }, g), o = node('Oscillator', { type: 'sawtooth', frequency: f0 }); o.connect(a); o.connect(b);
    let t = C.currentTime + 0.02; o.start(t);
    for (let i = 0, n = 4 + Math.floor(rnd(0, 6)); i < n; i++) { const d = rnd(0.09, 0.2); o.frequency.setTargetAtTime(f0 * rnd(0.88, 1.18), t, 0.04); a.frequency.setTargetAtTime(rnd(350, 800), t, 0.03); b.frequency.setTargetAtTime(rnd(1000, 2100), t, 0.03); g.gain.setTargetAtTime(0.13, t, 0.02); g.gain.setTargetAtTime(0.005, t + d * 0.7, 0.03); t += d; }
    end(o, p, t + 0.25);
  }
  // outside the city: a bird that whistles from the rocks, a goat, a camel. echo: how much the walls answer
  function wild(kind, x, y, z, echo = 0) {
    const p = at(x, y, z, kind === 'bird' ? 12 : 5), g = node('Gain', { gain: 0 }, p); let t = C.currentTime + 0.03, long = 0.5;
    if (echo > 0.05) for (const [d, v] of [[0.19, 0.4], [0.43, 0.24], [0.8, 0.12]]) { const e = node('Delay', { delayTime: d }), h = node('Gain', { gain: v * echo }, p); g.connect(e); e.connect(h); }
    if (kind === 'bird') { const o = node('Oscillator', { type: 'sine' }, g), f = rnd(1500, 2100), n = Math.random() < 0.5 ? 2 : 3; o.start(t); for (let i = 0; i < n; i++) { const d = rnd(0.16, 0.3); o.frequency.setValueAtTime(f * rnd(0.9, 1), t); o.frequency.exponentialRampToValueAtTime(f * rnd(1.35, 1.6), t + d * 0.55); o.frequency.exponentialRampToValueAtTime(f * rnd(0.8, 1.05), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + d * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + d); t += d + rnd(0.05, 0.16); } end(o, p, t + 1); return; }
    const goat = kind === 'goat', f = goat ? rnd(330, 460) : rnd(78, 100), o = node('Oscillator', { type: 'sawtooth', frequency: f }); long = goat ? rnd(0.45, 0.8) : rnd(0.9, 1.7);
    for (const [q, w_, v] of goat ? [[800, 4, 1], [1700, 5, 0.7], [2900, 6, 0.3]] : [[300, 3, 1.4], [760, 4, 0.6]]) { const b = node('BiquadFilter', { type: 'bandpass', frequency: q, Q: w_ }), a = node('Gain', { gain: v }, g); o.connect(b); b.connect(a); }
    const l = node('Oscillator', { type: goat ? 'sine' : 'triangle', frequency: goat ? rnd(8, 11) : rnd(19, 25) }), lg = node('Gain', { gain: goat ? 0.05 : 0.07 }, g.gain), lf = node('Gain', { gain: goat ? f * 0.05 : 9 }, o.frequency); l.connect(lg); l.connect(lf);
    o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f * 1.06, t + long * 0.3); o.frequency.linearRampToValueAtTime(f * 0.84, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(goat ? 0.13 : 0.2, t + 0.07); g.gain.setValueAtTime(goat ? 0.12 : 0.18, t + long * 0.7); g.gain.linearRampToValueAtTime(0, t + long); lg.gain.setValueAtTime(goat ? 0.05 : 0.07, t + long * 0.7); lg.gain.linearRampToValueAtTime(0, t + long);
    o.start(t); l.start(t); l.stop(t + long + 0.05); end(o, p, t + long + 0.9);
  }
  let tWild = 3, tBeast = 5;
  // small waves on a shore of salt: soft noise that comes and goes. k: how near the water is, 0..1
  let surf = null; function waves(k, t) { if (k < 0.01 && !surf) return; if (!surf) { const n = C.sampleRate * 4, d = C.createBuffer(1, n, C.sampleRate), a = d.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.94 + (Math.random() * 2 - 1) * 0.06; a[i] = v * 5; } const s = C.createBufferSource(); s.buffer = d; s.loop = true; const f = node('BiquadFilter', { type: 'lowpass', frequency: 900 }), g = node('Gain', { gain: 0 }, out); s.connect(f); f.connect(g); s.start(); surf = { f, g }; } const q = 0.5 + 0.5 * Math.sin(t * 1.25 + 0.8 * Math.sin(t * 0.31)); surf.g.gain.setTargetAtTime(k * k * (0.035 + 0.11 * q * q), t, 0.18); surf.f.frequency.setTargetAtTime(500 + 1500 * q, t, 0.2); }
  let tBeach = 3;
  const api = {
    get on() { return want; }, get context() { return C; }, get out() { return out; },
    // another part of the game can name the place the player is in, such as sound.place = 'mall'
    wild: null, // Petra and Wadi Rum: { deep: between walls 0..1, sand: 0..1, beasts: [[kind, x, y, z]] }. No city to hear then
    place: null, hush: false, // hush: the call to prayer is heard, no horns and no chatter
    start, set(v) { want = v; if (v) start(); if (C) out.gain.setTargetAtTime(v ? 0.85 : 0, C.currentTime, 0.12); },
    // called for every picture. s: { cam, right, alt, speed, air, hard, ground, room, night, cars, people, trees }
    update(dt, s) {
      if (!C || C.state !== 'running' || !want) return;
      const inside = s.alt < 30 ? placeKind(api.place ?? s.room) : null, t = C.currentTime, L = C.listener, low = Math.max(0, 1 - s.alt / 140), high = Math.min(1, Math.max(0, (s.alt - 15) / 160)), space = s.alt > 20000 ? 0 : 1, P = s.cam.position, f = s.dir;
      if (L.positionX) { L.positionX.value = P.x; L.positionY.value = P.y; L.positionZ.value = P.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upY.value = 1; L.upX.value = L.upZ.value = 0; } else { L.setPosition(P.x, P.y, P.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
      samples.room(inside);
      const quiet = inside ? 0.2 : 1; // walls keep most of the city out
      const bed = (k, v) => beds[k].g.gain.setTargetAtTime(v * quiet, t, 0.5);
      bed('hum', (0.1 + 0.05 * low) * space * (s.night ? 0.6 : 1) * (s.alt > 3000 ? 0.4 : 1)); bed('far', 0.018 * low * (s.night ? 0.4 : 1)); bed('wind', (0.02 + 0.16 * high + Math.min(0.12, s.fly / 900)) * space * (0.8 + 0.2 * Math.sin(t * 0.7) * Math.sin(t * 0.23))); bed('night', s.night ? 0.006 * low : 0);
      beds.wind.b.frequency.setTargetAtTime(380 + 160 * Math.sin(t * 0.31) + s.fly * 1.5, t, 0.6);
      const W = api.wild;
      waves(W?.sea ?? 0, t);
      if (W) { const gust = 0.5 + 0.5 * Math.sin(t * 0.19 + 1.3 * Math.sin(t * 0.071)) * Math.sin(t * 0.43); bed('hum', 0); bed('far', 0.01 * gust * W.sand * low); bed('night', s.night ? 0.004 * low * (1 - 0.6 * W.sand) : 0); bed('wind', 0.025 + (0.03 + 0.05 * W.sand) * gust * (1 - 0.55 * W.deep) + 0.12 * high); beds.wind.b.frequency.setTargetAtTime((W.deep > 0.5 ? 230 : 330) + 190 * gust + s.fly * 1.5, t, 0.8); beds.wind.b.Q.setTargetAtTime(W.deep > 0.5 ? 3.2 : 1, t, 0.8);
        if (W.beach > 0.1 && !api.hush && (tBeach -= dt) < 0) { tBeach = rnd(1.6, 4.5) * (s.night ? 4 : 1); const a = rnd(0, 6.28), d = rnd(9, 17) / W.beach; talk(P.x + Math.sin(a) * d, P.y, P.z + Math.cos(a) * d); } // people on the beach, far enough not to understand them
        if (low > 0.2 && !api.hush) { if ((tWild -= dt) < 0) { tWild = rnd(6, 20) * (1 + W.sand) * (s.night ? 6 : 1); wild('bird', P.x + rnd(-45, 45), P.y + rnd(10, 30), P.z + rnd(-45, 45), W.deep); } if ((tBeast -= dt) < 0) { tBeast = rnd(5, 14); const l = W.beasts.filter((q) => Math.hypot(q[1] - P.x, q[3] - P.z) < 38); if (l.length) { const q = l[Math.floor(Math.random() * l.length)]; wild(/goat/.test(q[0]) ? 'goat' : 'camel', q[1], q[2], q[3], W.deep * 0.6); } } } } else beds.wind.b.Q.setTargetAtTime(1.1, t, 0.8);
      const near = low > 0 ? s.cars.map((c) => [Math.hypot(c.x - P.x, c.z - P.z), c]).filter((q) => q[0] < 90).sort((a, b) => a[0] - b[0]) : [];
      cars.forEach((v, i) => { const q = near[i]?.[1], sp = q ? Math.abs(q.v) : 0; v.g.gain.setTargetAtTime(q ? (0.13 + sp * 0.01) * quiet : 0, t, 0.15); v.tg.gain.setTargetAtTime(q ? Math.min(0.16, sp * 0.013) * quiet : 0, t, 0.15); if (q) { const h = 34 + ((sp * 7) % 42) + sp * 1.5; v.a.frequency.setTargetAtTime(h, t, 0.12); v.b.frequency.setTargetAtTime(h * 0.503, t, 0.12); v.lp.frequency.setTargetAtTime(190 + sp * 38, t, 0.2); place(v.p, q.x, q.y + 0.5, q.z); } });
      if (s.speed > 0.4 && !s.air && s.alt < 30) { tStep -= dt * (s.speed > 2.4 ? 2.75 : 1.15 + s.speed * 0.55); if (tStep < 0) { tStep = 1; const run = s.speed > 2.4; if (!samples.step(s.ground, run)) foot(s.hard, run); } } else tStep = 0.3;
      if (low > 0.2 && !inside && !W) {
        if ((tBird -= dt) < 0) { tBird = s.night ? 1e3 : rnd(1.2, 6); if (!s.night) bird(P.x + rnd(-22, 22), P.y + rnd(3, 9), P.z + rnd(-22, 22)); }
        if (s.night) tBird = Math.min(tBird, 5);
        if (!api.hush && (tHorn -= dt) < 0) { tHorn = rnd(9, 30) * (s.night ? 2 : 1); const c = near.length ? near[Math.floor(Math.random() * near.length)][1] : { x: P.x + rnd(-90, 90), y: P.y, z: P.z + rnd(-90, 90) }; horn(c.x, c.y + 1, c.z); }
        if (!api.hush && (tCall -= dt) < 0) { tCall = rnd(1.2, 4); const q = s.people.filter((q) => Math.hypot(q.x - P.x, q.z - P.z) < 16); if (q.length > 1) { const c = q[Math.floor(Math.random() * q.length)]; talk(c.x, c.y + 1.5, c.z); } }
      }
    },
  };
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => want && start(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (C) document.hidden ? C.suspend() : want && C.resume(); });
  return api;
}
