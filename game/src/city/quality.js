// Keeps the game smooth: it times the pictures and makes them lighter, one step at a time, when the machine cannot keep up, and nicer again when it can.
// Light: the phone version, also for weak computers (Settings, or ?low in the address).
const q = new URLSearchParams(location.search), read = (k) => { try { return localStorage[k]; } catch { return undefined; } }, save = (k, v) => { try { v === null ? delete localStorage[k] : (localStorage[k] = v); } catch { /* private window */ } };
export const phone = matchMedia('(pointer:coarse)').matches;
export const low = q.has('low') || phone || read('ammanPicture') === 'light';

// sharp: dots of the picture for each dot of the screen. shade: shadows are drawn again in every so many pictures. mirror: living reflections. ao: how fine the soft shade in corners is
const STEPS = low
  ? [{ sharp: 1.25, shade: 3 }, { sharp: 1, shade: 3 }, { sharp: 0.85, shade: 4 }, { sharp: 0.72, shade: 6 }, { sharp: 0.6, shade: 8 }]
  : [{ sharp: 1.5, shade: 2, mirror: true, ao: 'Medium' }, { sharp: 1.25, shade: 2, mirror: true, ao: 'Medium' }, { sharp: 1, shade: 3, mirror: true, ao: 'Low' }, { sharp: 0.9, shade: 4, ao: 'Performance' }, { sharp: 0.75, shade: 6, ao: 'Performance' }, { sharp: 0.6, shade: 8, ao: 'Performance' }];

export function makeQuality(apply, slow) {
  let i = 0, n = 0, sum = 0, good = 0, bad = 0, told = false, worst = 0, pick = read('ammanPicture') === 'best' ? 'best' : 'auto', line = null;
  const failed = new Set();
  const set = (k) => { i = k; apply(STEPS[i]); }, api = {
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
      n = sum = worst = 0;
      if (pick === 'best' && !low) return;
      // a screen or a phone that saves power stays at 30, that is 33 ms: leave it alone
      if (ms > (busy ? 48 : 36)) { good = 0; if (++bad >= 2) { bad = 0; if (i < STEPS.length - 1) { failed.add(i); set(i + 1); } else if (!told && !low && ms > 42) { told = true; slow(); } } }
      else { bad = 0; if (ms < 19 && !busy) { if (++good >= 8 && i > 0 && !failed.has(i - 1)) { good = 0; set(i - 1); } else if (good >= 60) { failed.clear(); good = 0; } } else good = 0; }
    },
  };
  if (q.has('speed') || read('ammanSpeed')) api.show(true);
  return api;
}
