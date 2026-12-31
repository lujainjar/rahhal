// Amman itself, while Abu Laith tells about it: short scenes of this same city, filmed in the game beforehand (public/story/amman.mp4, how: notes in /ride-films/README).
// The drive is at the airport, 15 km from these places; loading them for five seconds each would stop the ride, on a phone above all.
//   const C = makeClips(w)    C.show('citadel') -> true when it can    C.hide()    C.free()
const AT = { hills: [0, 5], stairs: [5, 4.5], citadel: [9.5, 5], theatre: [14.5, 5], downtown: [19.5, 4.75], abdali: [24.25, 5] }, ORDER = Object.keys(AT);

export function makeClips(w) {
  const box = document.createElement('div'), v = document.createElement('video'); box.id = 'clip'; box.setAttribute('aria-hidden', 'true'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true; box.append(v); document.body.append(box);
  let url = null, dead = false, now = null, ready = false, end = 0;
  const seek = (n) => { ready = false; if (n) v.currentTime = AT[n][0] + 0.02; }; v.onseeked = () => { ready = true; };
  // as data, because some pages that hold the game refuse a film from its address
  const base = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}story/`, file = Math.min(innerWidth, innerHeight) < 600 || w.low ? 'amman-small.mp4' : 'amman.mp4';
  fetch(base + file).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); }).then((b) => { if (dead) return; v.onloadeddata = () => { v.onloadeddata = null; seek(ORDER[0]); }; v.src = url = URL.createObjectURL(b); v.load(); }).catch((e) => console.warn('clips', e));
  const stop = () => { v.pause(); box.classList.remove('on'); };
  const watch = () => { if (now && v.currentTime >= end) v.pause(); }; v.ontimeupdate = watch;
  return {
    get now() { return now; },
    show(n) {
      if (n === now) return true; if (!url || v.readyState < 2) return false; const [a, d] = AT[n]; end = a + d - 0.12; if (!ready || Math.abs(v.currentTime - a) > 0.3) v.currentTime = a + 0.02;
      now = n; box.classList.add('on'); v.play().catch(() => {}); return true;
    },
    // the next one waits at its first picture, so the cut to it is hard and clean
    hide() { if (!now) return; const next = ORDER[ORDER.indexOf(now) + 1]; now = null; stop(); seek(next); },
    free() { dead = true; now = null; stop(); v.removeAttribute('src'); v.load(); box.remove(); if (url) URL.revokeObjectURL(url); },
  };
}
