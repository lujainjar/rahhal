// The sounds of this part, all made in code: drum, cannon, wedding horns, the dance, clapping, a shutter.
import { BEAT } from '../moves/dabke.js';
export function makeFx(w) {
  const C = () => { const c = w.sound?.context; return c && c.state === 'running' && w.sound.on ? c : null; }; let noise = null, step = null;
  const hiss = (c) => { if (!noise) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; };
  const at = (c, x, y, z, ref = 7) => { const p = c.createPanner(); p.panningModel = 'equalpower'; p.refDistance = ref; p.rolloffFactor = 1.2; p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; p.connect(w.sound.out); return p; };
  const env = (c, to, t, v, d) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + d); g.connect(to); return g; };
  const tone = (c, to, t, f0, f1, v, d, type = 'sine') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6); o.connect(env(c, to, t, v, d)); o.start(t); o.stop(t + d + 0.05); return o; };
  const tick = (c, to, t, f, v, d, q = 1) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = hiss(c); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(c, to, t, v, d)); s.start(t, Math.random() * 0.6, d + 0.05); return s; };
  const free = (p, s) => setTimeout(() => p.disconnect(), s * 1000), dum = (c, p, t, v) => { tone(c, p, t, 130, 68, 0.5 * v, 0.28); tick(c, p, t, 300, 0.12 * v, 0.05); }, tek = (c, p, t, v) => { tone(c, p, t, 620, 480, 0.09 * v, 0.07, 'triangle'); tick(c, p, t, 2600, 0.24 * v, 0.07, 1.6); };
  return {
    drum(o, v = 1) { const c = C(); if (!c) return; const p = at(c, o.x, o.y + 1, o.z, 9); v > 0.8 ? dum(c, p, c.currentTime + 0.01, 1.3) : tek(c, p, c.currentTime + 0.01, 1); free(p, 1); },
    cannon() { const c = C(); if (!c) return; const t = c.currentTime + 0.02; tone(c, w.sound.out, t, 74, 28, 0.55, 1.7); tick(c, w.sound.out, t, 160, 0.5, 1.9, 0.4); tick(c, w.sound.out, t + 0.5, 110, 0.16, 2.2, 0.4); },
    party(o) { const c = C(); if (!c) return; const p = at(c, o.x, o.y + 0.7, o.z, 8), k = 0.92 + Math.random() * 0.2; let t = c.currentTime + 0.02; for (const d of [0.13, 0.13, 0.08, 0.08, 0.2]) { for (const f of [410, 515]) { const s = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 1900; s.type = 'sawtooth'; s.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.01); g.gain.setValueAtTime(0.07, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.02); s.connect(l).connect(g).connect(p); s.start(t); s.stop(t + d + 0.04); } t += d + 0.07; } free(p, 2); },
    // the music of the dabke, in step with the dancers: T = seconds since the first step. Drum on every count, a double reed pipe with its drone, and the stamp on six. The tune is made up
    dabke(x, y, z, T) {
      const c = C(); if (!c) return; const now = c.currentTime, B = BEAT / 2; let n = Math.ceil(T / B - 0.02); if (step === null || Math.abs(step - n) > 6) step = Math.max(0, n);
      while (step * B < T + 0.35) {
        const i = step % 12, t = now + step * B - T, bar = Math.floor(step / 12) % 4; step++; if (t < now + 0.005) continue; const p = at(c, x, y, z, 9); free(p, 2);
        if (i % 4 === 0) dum(c, p, t, 1.2); else if (i % 4 === 3) dum(c, p, t, 0.6); else tek(c, p, t, i % 2 ? 0.55 : 1); tek(c, p, t + B / 2, 0.28);
        if (i === 10) { tone(c, p, t, 95, 45, 0.55, 0.16); tick(c, p, t, 480, 0.34, 0.09, 0.7); } // everybody stamps
        const tune = [[0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 0, 0], [2, 3, 4, 3, 2, 3, 4, 5, 4, 3, 2, 2], [4, 4, 5, 4, 3, 4, 3, 2, 3, 2, 1, 1], [2, 1, 2, 3, 2, 1, 0, 1, 0, -1, 0, 0]][bar][i], f = 392 * 2 ** ((({ '-1': -2 })[tune] ?? [0, 1.5, 3, 5, 7, 8][tune]) / 12);
        const g = env(c, p, t, 0.16, B * 1.5), l = c.createBiquadFilter(); l.type = 'bandpass'; l.frequency.value = 1500; l.Q.value = 1.1; l.connect(g); for (const [k, v] of [[1, 1], [1.008, 1], [2.003, 0.4]]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 1.06, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.035); a.gain.value = v * 0.5; o.connect(a).connect(l); o.start(t); o.stop(t + B * 1.6); }
        if (i % 2 === 0) { const d = c.createOscillator(), h = c.createBiquadFilter(); d.type = 'sawtooth'; d.frequency.value = 196; h.type = 'bandpass'; h.frequency.value = 900; d.connect(h).connect(env(c, p, t, 0.05, B * 2.4)); d.start(t); d.stop(t + B * 2.5); }
      }
    },
    quiet() { step = null; },
    clap() { const c = C(); if (!c) return; const t = c.currentTime; for (let i = 0; i < 8; i++) tick(c, w.sound.out, t + i * 0.26, 1500 + Math.random() * 500, 0.22, 0.06, 0.9); },
    sizzle() { const c = C(); if (c) tick(c, w.sound.out, c.currentTime, 5200, 0.07, 0.9, 0.6); },
    shutter(x, y, z) { const c = C(); if (!c) return; const p = at(c, x, y, z, 4), t = c.currentTime; for (let i = 0; i < 22; i++) tick(c, p, t + i * 0.085 + Math.random() * 0.02, 900 + Math.random() * 900, 0.13, 0.07, 1.2); free(p, 3); },
  };
}
