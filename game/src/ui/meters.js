// Bars and clocks under the goal, top left. They hang on `hud`, like the rest of the screen:
//   hud.health(80)                       your health, 0 to 100; null hides it
//   hud.foe('Kilo', 60)                  the health of the one you fight; hud.foe(null) hides it
//   hud.clock(74.2, 'Time')              a clock in seconds; last value true makes it red; null hides it
//   hud.bar('heat', 'Mansaf', 80, '#ffb13c')   any other bar, 0 to 100; hud.bar('heat', null) takes it away
import { hud } from './hud.js';

const box = document.createElement('div'); box.id = 'meters'; document.getElementById('goal').after(box);
const all = new Map();
function bar(id, name, v, color) {
  let e = all.get(id);
  if (name === null || v === null || v === undefined) { e?.remove(); all.delete(id); return; }
  if (!e) { e = document.createElement('div'); e.className = 'meter'; e.innerHTML = '<span></span><i><u></u></i>'; e.firstChild.dir = 'auto'; box.append(e); all.set(id, e); }
  v = Math.max(0, Math.min(100, v)); if (e.firstChild.textContent !== name) e.firstChild.textContent = name;
  const u = e.lastChild.firstChild, s = v.toFixed(0) + '%'; if (u.style.width !== s) { u.style.width = s; e.classList.toggle('low', v < 25); } if (color) u.style.background = color;
}
export const clockText = (s) => `${Math.floor(Math.max(0, s) / 60)}:${(Math.max(0, s) % 60).toFixed(1).padStart(4, '0')}`;
Object.assign(hud, {
  bar,
  health: (v) => bar('me', v === null ? null : 'You', v, '#57d08b'),
  foe: (name, v) => bar('foe', name, v, '#ff4b3e'),
  clock(s, name = 'Time', bad = false) {
    let e = all.get('clock'); if (s === null || s === undefined) { e?.remove(); all.delete('clock'); return; }
    if (!e) { e = document.createElement('div'); e.className = 'clock'; e.innerHTML = '<span></span><b></b>'; box.prepend(e); all.set('clock', e); }
    e.firstChild.textContent = name; e.lastChild.textContent = clockText(s); e.classList.toggle('low', bad);
  },
});
