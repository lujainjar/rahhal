// The sound of the car you drive, sirens, horns, crashes and alarms. Made in code, like the rest of the city's sound (src/city/sound.js).
const KIND = { // cyl: beats for each turn of the engine, low: idle turns a second
  small: { cyl: 1.5, idle: 14, top: 98, rough: 0.35, cut: 900, vol: 0.8 }, four: { cyl: 2, idle: 13, top: 105, rough: 0.28, cut: 1000, vol: 0.8 }, six: { cyl: 3, idle: 11, top: 95, rough: 0.3, cut: 900, vol: 1 }, eight: { cyl: 4, idle: 11, top: 112, rough: 0.5, cut: 1500, vol: 1.25 },
  diesel: { cyl: 2, idle: 12, top: 72, rough: 0.75, cut: 800, vol: 1.05 }, hybrid: { cyl: 2, idle: 0, top: 92, rough: 0.2, cut: 800, vol: 0.6 }, electric: { cyl: 0, idle: 0, top: 0, rough: 0, cut: 3000, vol: 0.5 },
};
export function makeCarSound(w) {
  let mine = null, noise = null; const sirens = new Map(), alarms = new Map(), C = () => (w.sound.on && w.sound.context?.state === 'running' ? w.sound.context : null);
  const gain = (c, v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, osc = (c, type, f, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; }, filt = (c, type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hiss = (c, to) => { if (!noise) { noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(0, Math.random()); return s; };
  const at = (c, x, y, z, ref = 8) => { const p = c.createPanner(); p.panningModel = 'equalpower'; p.refDistance = ref; p.rolloffFactor = 1.1; p.connect(w.sound.out); put(c, p, x, y, z, true); return p; };
  const put = (c, p, x, y, z, now) => { if (p.positionX) for (const [k, v] of [['positionX', x], ['positionY', y], ['positionZ', z]]) now ? (p[k].value = v) : p[k].setTargetAtTime(v, c.currentTime, 0.04); else p.setPosition(x, y, z); };
  function start(kind) {
    const c = C(); if (!c) return null; const K = KIND[kind] ?? KIND.four, out = gain(c, 0, w.sound.out), lp = filt(c, 'lowpass', 400, 0.7, out), shape = c.createWaveShaper(), t = new Float32Array(257); for (let i = 0; i < 257; i++) t[i] = Math.tanh(((i - 128) / 128) * (2 + K.rough * 5)); shape.curve = t; shape.connect(lp);
    const list = K.cyl ? [osc(c, 'sawtooth', 40, gain(c, 0.5, shape)), osc(c, 'square', 20, gain(c, 0.22, shape)), osc(c, 'triangle', 10, gain(c, 0.35, shape))] : [], am = gain(c, 0, shape); if (K.cyl) list.push(hiss(c, filt(c, 'bandpass', 180, 0.8, am)));
    const whine = gain(c, 0, w.sound.out), wo = kind === 'electric' || kind === 'hybrid' ? [osc(c, 'sine', 300, whine), osc(c, 'triangle', 451, gain(c, 0.3, whine))] : [], road = gain(c, 0, w.sound.out), rs = hiss(c, filt(c, 'lowpass', 500, 0.4, road)), sk = gain(c, 0, w.sound.out), sf = filt(c, 'bandpass', 1100, 5, sk), ss = hiss(c, sf), so = osc(c, 'sawtooth', 760, gain(c, 0.12, sf));
    return { K, kind, out, lp, list, am, whine, wo, road, sk, sf, so, all: [...list, ...wo, rs, ss, so] };
  }
  const stop = () => { if (!mine) return; const m = mine, c = w.sound.context; mine = null; for (const g of [m.out, m.whine, m.road, m.sk]) g.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => { for (const o of m.all) try { o.stop(); } catch {} for (const g of [m.out, m.whine, m.road, m.sk]) g.disconnect(); }, 900); };
  function drive(o, gas) { // called for every picture while you sit in a car; o null: nobody drives
    const c = C(); if (!o || !c) { stop(); return; } const kind = o.S.sound; if (!mine || mine.kind !== kind) { stop(); mine = start(kind); } if (!mine) return;
    const { K } = mine, t = c.currentTime, g = Math.abs(gas), v = Math.abs(o.u), run = (kind !== 'hybrid' || v > 9 || g > 0.6) && o.hurt < 1, turns = K.idle + (K.top - K.idle) * Math.max(0, o.rpm - 0.14), f = Math.max(18, turns * K.cyl);
    if (K.cyl) { mine.list[0].frequency.setTargetAtTime(f, t, 0.04); mine.list[1].frequency.setTargetAtTime(f / 2 + 0.4, t, 0.04); mine.list[2].frequency.setTargetAtTime(f / 4, t, 0.04); mine.lp.frequency.setTargetAtTime(190 + K.cut * o.rpm * (0.45 + g * 0.75), t, 0.06); mine.am.gain.setTargetAtTime(K.rough * (0.25 + g * 0.5), t, 0.08); }
    mine.out.gain.setTargetAtTime(run && K.cyl ? K.vol * (0.05 + 0.05 * o.rpm + g * 0.075) : 0, t, 0.07);
    for (const [i, x] of mine.wo.entries()) x.frequency.setTargetAtTime((i ? 1.503 : 1) * (170 + v * 27), t, 0.05); mine.whine.gain.setTargetAtTime(mine.wo.length ? Math.min(0.022, 0.0012 * v) * (0.4 + g) : 0, t, 0.08);
    mine.road.gain.setTargetAtTime(o.air ? 0 : Math.min(0.17, v * 0.0042) * (o.hard ? 1 : 1.7), t, 0.1); mine.sk.gain.setTargetAtTime(o.hard && o.slip > 0.12 ? Math.min(0.2, o.slip * 0.17) : 0, t, 0.05); mine.so.frequency.setTargetAtTime(690 + v * 7, t, 0.1); mine.sf.frequency.setTargetAtTime(980 + v * 9, t, 0.1);
  }
  function crash(x, y, z, v) {
    const c = C(); if (!c) return; const p = at(c, x, y, z, 10), t = c.currentTime, k = Math.min(1, v / 16), g = gain(c, 0, p), n = hiss(c, filt(c, 'lowpass', 500 + 3500 * k, 0.6, g)), b = gain(c, 0, p), o = osc(c, 'sine', 95, b); g.gain.setValueAtTime(0.25 + 0.9 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 + 0.35 * k); b.gain.setValueAtTime(0.5 + 0.7 * k, t); b.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.frequency.exponentialRampToValueAtTime(38, t + 0.2);
    const extra = []; if (k > 0.3) for (let i = 0; i < 5 + 9 * k; i++) { const s = t + 0.03 + Math.random() * 0.5, e = gain(c, 0, p), q = osc(c, 'triangle', 1800 + Math.random() * 4200, e); e.gain.setValueAtTime(0, s); e.gain.linearRampToValueAtTime(0.05 * k, s + 0.004); e.gain.exponentialRampToValueAtTime(0.0005, s + 0.12); extra.push(q); }
    setTimeout(() => { for (const q of [n, o, ...extra]) q.stop(); p.disconnect(); }, 1200);
  }
  function thud(x, y, z) { crash(x, y, z, 3); }
  // horn of the car you are in
  let hn = null; function horn(on, big) { const c = C(); if (hn && (!on || !c)) { const h = hn; hn = null; h.g.gain.setTargetAtTime(0, w.sound.context.currentTime, 0.02); setTimeout(() => { h.o.forEach((q) => q.stop()); h.g.disconnect(); }, 200); } if (on && c && !hn) { const g = gain(c, 0, w.sound.out), f = filt(c, 'lowpass', 2300, 0.7, g); hn = { g, o: [osc(c, 'sawtooth', big ? 311 : 420, f), osc(c, 'sawtooth', big ? 370 : 524, f)] }; g.gain.setTargetAtTime(0.11, c.currentTime, 0.01); } }
  // sirens: list of police cars with the siren on; only the three nearest are heard
  function siren(list) {
    const c = C(), P = w.cam.position, near = c ? [...list].sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 3) : [];
    for (const [o, s] of sirens) if (!near.includes(o)) { sirens.delete(o); s.g.gain.setTargetAtTime(0, w.sound.context.currentTime, 0.1); setTimeout(() => { s.o.stop(); s.l.stop(); s.p.disconnect(); }, 500); }
    for (const o of near) {
      let s = sirens.get(o); if (!s) { const p = at(c, o.x, o.y + 1.5, o.z, 14), g = gain(c, 0, p), f = filt(c, 'lowpass', 2600, 0.6, g), q = osc(c, 'square', 900, f), d = gain(c, 330, q.frequency), l = osc(c, 'triangle', 0.32 + Math.random() * 0.1, d); g.gain.setTargetAtTime(0.085, c.currentTime, 0.1); sirens.set(o, (s = { p, g, o: q, l })); }
      const fast = Math.hypot(o.x - P.x, o.z - P.z) < 45; s.l.frequency.setTargetAtTime(fast ? 3.4 : 0.35, c.currentTime, 0.3); put(c, s.p, o.x, o.y + 1.5, o.z);
    }
  }
  function alarm(o, on = true) { const c = C(); let a = alarms.get(o); if (a && !on) { alarms.delete(o); a.o.stop(); a.l.stop(); a.p.disconnect(); } if (on && !a && c) { const p = at(c, o.x, o.y + 1, o.z, 7), g = gain(c, 0, p), q = osc(c, 'square', 1450, filt(c, 'lowpass', 3000, 0.5, g)), d = gain(c, 0.045, g.gain), l = osc(c, 'square', 2.2, d); g.gain.value = 0.045; alarms.set(o, { p, o: q, l }); } }
  return { drive, crash, thud, horn, siren, alarm };
}
