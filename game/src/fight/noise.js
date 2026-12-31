// Shots, clicks and swings, made in code. at: { x, y, z } or nothing for your own.
export function makeNoise(w) {
  let hiss = null; const S = () => w.sound, on = () => S()?.on && S().context?.state === 'running';
  function burst(at, { len, low, high, vol, thump = 0 }) {
    if (!on()) return; const C = S().context, t = C.currentTime; if (!hiss) { hiss = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    let k = vol; if (at) { const d = Math.hypot(at.x - w.pos.x, at.z - w.pos.z); k *= 1 / (1 + d / 14); if (k < 0.004) return; }
    const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = hiss; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.5; f.frequency.setValueAtTime(high, t); f.frequency.exponentialRampToValueAtTime(low, t + len); g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(S().out ?? C.destination); s.start(t, Math.random() * 0.5); s.stop(t + len);
    if (thump) { const o = C.createOscillator(), q = C.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.14); q.gain.setValueAtTime(k * thump, t); q.gain.exponentialRampToValueAtTime(0.0008, t + 0.18); o.connect(q).connect(S().out ?? C.destination); o.start(t); o.stop(t + 0.2); }
  }
  return {
    shot: (at, big) => burst(at, { len: big ? 0.75 : 0.42, low: big ? 160 : 320, high: big ? 1500 : 2600, vol: big ? 1.1 : 0.8, thump: 1 }),
    swing: () => burst(null, { len: 0.16, low: 500, high: 1500, vol: 0.12 }), click: () => burst(null, { len: 0.03, low: 2500, high: 4000, vol: 0.2 }),
    // a fist or a foot that lands: a dull thump and a short slap on top. k: how hard
    punch: (at, k = 1) => { burst(at, { len: 0.11, low: 170, high: 900, vol: 0.5 * k, thump: 1.1 }); burst(at, { len: 0.035, low: 1500, high: 3200, vol: 0.2 * k }); }, fall: (at) => burst(at, { len: 0.2, low: 90, high: 420, vol: 0.5, thump: 0.9 }),
    scrape: () => burst(null, { len: 0.35, low: 900, high: 2200, vol: 0.12 }), clank: (at) => burst(at, { len: 0.5, low: 240, high: 900, vol: 0.4, thump: 0.5 }),
  };
}
