// Keeps the game smooth: it times the pictures and makes them lighter, one step at a time, when the machine cannot keep up, and nicer again when it can.
// Light: the phone version, also for weak computers (Settings, or ?low in the address).
const q = new URLSearchParams(location.search), read = (k) => { try { return localStorage[k]; } catch { return undefined; } }, save = (k, v) => { try { v === null ? delete localStorage[k] : (localStorage[k] = v); } catch { /* private window */ } };
export const phone = matchMedia('(pointer:coarse)').matches;
export const low = q.has('low') || phone || read('ammanPicture') === 'light';

// sharp: dots of the picture for each dot of the screen. shade: moving shadows are drawn again in every so many pictures. mirror: living reflections. ao: how fine the soft shade in corners is
// view: how far small things are drawn. far: how far the city goes before the haze. near: how far houses have all their details. map: dots of the shadow picture
const STEPS = low
  ? [{ sharp: 1.25, shade: 3 }, { sharp: 1, shade: 3, view: 0.9, far: 0.9 }, { sharp: 0.85, shade: 4, view: 0.8, far: 0.75 }, { sharp: 0.72, shade: 6, view: 0.7, far: 0.6, near: 0.8 }, { sharp: 0.6, shade: 8, view: 0.55, far: 0.5, near: 0.65 }].map((q) => ({ map: 1536, ...q }))
  : [{ sharp: 1.5, shade: 2, mirror: true, ao: 'Medium' }, { sharp: 1.25, shade: 2, mirror: true, ao: 'Medium' }, { sharp: 1, shade: 2, mirror: true, ao: 'Low', view: 0.9, far: 0.8 }, { sharp: 1, shade: 3, ao: 'Performance', view: 0.75, far: 0.6, near: 0.8, map: 3072 }, { sharp: 0.8, shade: 4, ao: 'Performance', view: 0.6, far: 0.45, near: 0.6, map: 2048 }, { sharp: 0.65, shade: 6, ao: 'Performance', view: 0.45, far: 0.35, near: 0.5, map: 2048 }].map((q) => ({ map: 4096, ...q }));
// where to start: as it was the last time on this device, or in the middle for a new one. Better is one good second away
const KEPT = low ? 'ammanStepLight' : 'ammanStep', first = () => { const v = read(KEPT), n = Number(v); return v !== undefined && v !== null && n >= 0 && n < STEPS.length ? n : low ? 1 : 2; };

export function makeQuality(apply, slow) {
  let i = 0, n = 0, sum = 0, good = 0, bad = 0, calm = 0, wait = 20, told = false, worst = 0, pick = read('ammanPicture') === 'best' ? 'best' : 'auto', line = null;
  const failed = new Set();
  const set = (k) => { i = k; calm = 0; apply(STEPS[i]); }, api = {
    begin() { set(pick === 'best' && !low ? 0 : first()); }, force(k) { set(k); }, steps: STEPS.length,
    get step() { return STEPS[i]; }, get level() { return i; }, fps: 0,
    get pick() { return low && !phone ? 'light' : pick; },
    // the next choice in Settings. To and from light the page starts again
    next() {
      const l = ['auto', 'best', 'light'], v = l[(l.indexOf(api.pick) + 1) % 3]; save('ammanPicture', v === 'auto' ? null : v);
      if (v === 'light' || low) { const u = new URL(location.href); u.searchParams.delete('low'); location.href = u; return; }
      pick = v; failed.clear(); if (v === 'best') set(0);
    },
    get shows() { return !!line; },
    show(on) { save('ammanSpeed', on ? '1' : null); if (!on) { line?.remove(); line = null; } else if (!line) { line = document.createElement('div'); line.id = 'fps'; line.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:60;padding:3px 9px;border-radius:7px;background:#000a;color:#fff;font:600 12px/1.4 system-ui;pointer-events:none;white-space:nowrap'; document.body.append(line); } },
    // after every picture; s: seconds since the last one, busy: the city round the player is still being built
    frame(s, busy) {
      if (s > 3) return; // the page was hidden
      sum += s; worst = Math.max(worst, s); if (++n < 60 && sum < 4) return;
      const ms = (sum / n) * 1000; api.fps = 1000 / ms;
      if (line) line.textContent = `${Math.round(api.fps)} pictures a second · slowest ${Math.round(worst * 1000)} ms · ${low ? 'light' : 'full'} ${i + 1} of ${STEPS.length}`;
      n = sum = worst = 0; if (++calm === 20 && (pick !== 'best' || low)) save(KEPT, i);
      if (pick === 'best' && !low) return;
      // a screen or a phone that saves power stays at 30, that is 33 ms: leave it alone
      if (ms > (busy ? 48 : 36)) { good = 0; if (++bad >= 2) { bad = 0; if (i < STEPS.length - 1) { failed.add(i); set(i + 1); } else if (!told && !low && ms > 42) { told = true; slow(); } } }
      else { bad = 0; if (ms < 19 && !busy) { if (++good >= (failed.size ? 8 : 2) && i > 0 && !failed.has(i - 1)) { good = 0; set(i - 1); } else if (good >= wait) { failed.clear(); good = 0; wait = Math.min(240, wait * 2); } } else good = 0; }
    },
  };
  if (q.has('speed') || read('ammanSpeed')) api.show(true);
  return api;
}
