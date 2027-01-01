// The call to prayer, from the nearest mosque, at noon and at sunset. It is never cut short by the clock: the clock goes slowly until it is over.
// The horns of the street and the music of a wedding are silent meanwhile. When a mission starts it fades away.
const URL_ = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}sfx/adhan.mp3`;
export const TIMES = [12, 18.8]; // noon, sunset
export function makeAdhan(w, { clock, busy, mosque }) {
  let a = null, on = false, off = 0, last = clock.hour, out = null, t = 0;
  function start() {
    const S = w.sound, C = S?.context; if (on || !C || C.state !== 'running' || !S.on) return false;
    if (!a) { const el = new Audio(); el.crossOrigin = 'anonymous'; el.preload = 'auto'; const src = C.createMediaElementSource(el), g = C.createGain(), f = C.createBiquadFilter(), p = C.createPanner(), d = C.createDelay(1), e = C.createGain(); f.type = 'lowpass'; p.panningModel = 'equalpower'; p.refDistance = 90; p.rolloffFactor = 0.7; d.delayTime.value = 0.31; e.gain.value = 0.22; src.connect(f); f.connect(g); f.connect(d); d.connect(e); e.connect(g); g.connect(p); p.connect(S.out); el.onended = end; a = { el, g, f, p }; }
    a.el.src = URL_; a.el.currentTime = 0; a.g.gain.cancelScheduledValues(C.currentTime); a.g.gain.setValueAtTime(0.9, C.currentTime); on = true; off = 0; out = null; clock.speed = 0.22; S.hush = true; place(); a.el.play().catch(end); return true;
  }
  const place = () => { const m = mosque() ?? { x: w.pos.x + 160, z: w.pos.z - 120 }; if (out && out.x === m.x && out.z === m.z) return; out = m; a.p.positionX.value = m.x; a.p.positionY.value = w.geo.hill(m.x, m.z) + 22; a.p.positionZ.value = m.z; };
  function end() { if (!on) return; on = false; off = 0; clock.speed = 1; w.sound.hush = false; a.el.pause(); a.el.removeAttribute('src'); a.el.load(); }
  return {
    start, get on() { return on; }, get el() { return a?.el; },
    update(dt) {
      const h = clock.hour; if (!busy() && !clock.stopped) for (const q of TIMES) if (last < q && h >= q && h - last < 0.3) start(); last = h; if (!on) return;
      if ((t -= dt) < 0) { t = 1; place(); const C = w.sound.context, d = Math.hypot(out.x - w.pos.x, out.z - w.pos.z), inn = w.geo.rooms?.at(w.pos.x, w.pos.z) || w.geo.mall?.me || w.geo.taj?.me || w.geo.civil?.me || w.ride; a.f.frequency.setTargetAtTime(inn ? 700 : Math.max(2200, 9000 - d * 18), C.currentTime, 0.4); document.hidden ? a.el.pause() : a.el.paused && !off && a.el.play().catch(end); }
      if ((busy() || !w.sound.on) && !off) { off = 2.6; a.g.gain.setTargetAtTime(0, w.sound.context.currentTime, 0.7); } if (off && (off -= dt) <= 0) end();
    },
  };
}
