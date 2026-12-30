// The recorded sounds in public/sfx: footsteps for each ground, and the room sound of each kind of place.
// Credits: public/sfx/CREDITS.md. If a file cannot be loaded, the sound made in code is used instead.
const base = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}sfx/`;
const STEPS = { asphalt: 6, earth: 6, stone: 6, tile: 6, cobble: 6, paving: 5, grass: 5, wood: 5, carpet: 5 };
// how loud each ground is, and a low-pass so that hard grounds are not sharp
const MIX = { asphalt: [0.2, 4500], earth: [0.24, 7000], stone: [0.22, 6000], tile: [0.2, 7000], cobble: [0.22, 6000], paving: [0.2, 5000], grass: [0.3, 6000], wood: [0.22, 5000], carpet: [0.3, 4000] };
// a place is matched by its name, so a new shop only needs a word of its kind in its id
const PLACES = [['cafe', /coffee|cafe|juice/], ['bakery', /bakery|sweet/], ['grocery', /market|veg|grocery|pharmacy|butcher|spices/], ['clothes', /jacket|cloth|fashion|shoes|gold|perfume|gifts|optics|books/], ['restaurant', /falafel|restaurant|shawarma|food|grill/], ['home', /home|house/], ['laundry', /laundry/], ['barber', /barber|salon/], ['mall', /mall/]];
export const placeKind = (id) => (id ? PLACES.find(([, re]) => re.test(id))?.[0] ?? null : null);

export function makeSamples(C, out) {
  const files = new Map(), rooms = new Map();
  const load = (name) => {
    if (!files.has(name)) {
      const f = { buffer: null };
      files.set(name, f);
      fetch(`${base}${name}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => C.decodeAudioData(b)).then((b) => (f.buffer = b)).catch((e) => console.warn('sound', name, e));
    }
    return files.get(name).buffer;
  };
  for (const [k, n] of Object.entries(STEPS)) for (let i = 0; i < n; i++) load(`${k}-${i}`);
  let last = -1;
  return {
    // one footstep. false: not loaded yet
    step(kind, run) {
      const n = STEPS[kind];
      if (!n) return false;
      let i = Math.floor(Math.random() * n);
      if (i === last) i = (i + 1) % n;
      last = i;
      const buffer = load(`${kind}-${i}`);
      if (!buffer) return false;
      const [v, cut] = MIX[kind], s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
      s.buffer = buffer; s.playbackRate.value = (0.93 + Math.random() * 0.14) * (run ? 1.06 : 1);
      f.type = 'lowpass'; f.frequency.value = cut * (run ? 1.3 : 1); g.gain.value = v * (run ? 1.6 : 1) * (0.85 + Math.random() * 0.3);
      s.connect(f); f.connect(g); g.connect(out); s.start(); s.onended = () => g.disconnect();
      return true;
    },
    // fade to the sound of this kind of place; null is outside. Recordings are loaded when first needed
    room(kind) {
      const t = C.currentTime;
      if (kind && !rooms.has(kind)) {
        const buffer = load(`amb-${kind}`);
        if (buffer) {
          const s = C.createBufferSource(), g = C.createGain();
          // skip the silent edges that MP3 adds, so the loop has no gap
          s.buffer = buffer; s.loop = true; s.loopStart = 0.06; s.loopEnd = buffer.duration - 0.06; g.gain.value = 0;
          s.connect(g); g.connect(out); s.start(0, 0.06); rooms.set(kind, { s, g, on: false, off: 0 });
        }
      }
      for (const [k, r] of rooms) {
        if ((k === kind) !== r.on) { r.on = k === kind; r.off = r.on ? 0 : t + 3; r.g.gain.setTargetAtTime(r.on ? 0.55 : 0, t, 0.45); }
        if (!r.on && t > r.off) { r.s.stop(); r.g.disconnect(); rooms.delete(k); }
      }
    },
  };
}
