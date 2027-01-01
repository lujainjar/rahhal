// The way to the place you have to go, like in a GPS: the next turn at the top left, the route on the round map, and a big map (key V, or a tap on the turn).
// It shows the same way as the yellow path on the ground (src/drive/path.js), so missions do nothing for it: give hud.goal(...) a place.
import { makeMinimap } from './minimap.js';

const el = (t, p, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) { e.textContent = s; e.dir = 'auto'; } p.append(e); return e; };
const ARROW = { on: 'M12 21V5M5 11l7-7 7 7', left: 'M18 21v-7a4 4 0 0 0-4-4H5M10 4L4 10l6 6', right: 'M6 21v-7a4 4 0 0 1 4-4h9M14 4l6 6-6 6', back: 'M7 21V9a5 5 0 0 1 10 0v7M12 12l5 5 5-5', end: 'M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z' };
const SAY = { left: 'Turn left', right: 'Turn right', back: 'Turn round', on: 'Straight on', end: 'You are nearly there' };
export const metres = (d) => (d < 30 ? `${Math.max(1, Math.round(d))} m` : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`);

// the turns of a way: [{ i: row, kind }]. A bend of the street itself is no turn: another street has to meet it there
export function turns(way, step, geo, foot) {
  const k = Math.round(9 / step), l = [], bend = (i) => { const a = way[i - k], b = way[i], c = way[i + k], d = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]); return Math.atan2(Math.sin(d), Math.cos(d)); };
  for (let i = k; i < way.length - k; i++) {
    const v = bend(i); if (Math.abs(v) < 0.7) continue; let best = i, top = Math.abs(v), j = i; for (; j < way.length - k && j < i + k * 3; j++) { const q = Math.abs(bend(j)); if (q < 0.5) break; if (q > top) { top = q; best = j; } }
    const [x, z] = way[best], near = geo.roadsAt(x, z).filter((q) => q.e < 4 && (foot || q.r.drive)), dirs = near.map((q) => Math.atan2(q.s.bx - q.s.ax, q.s.bz - q.s.az)), cross = dirs.some((a) => dirs.some((b) => Math.abs(Math.sin(a - b)) > 0.4));
    if (cross) l.push({ i: best, kind: top > 2.5 ? 'back' : bend(best) > 0 ? 'left' : 'right' }); i = j;
  }
  return l;
}

export function makeGps(w, hud) {
  const { geo } = w, P = () => w.drive?.path, box = el('button', document.getElementById('tl')); box.id = 'gps'; box.hidden = true; box.setAttribute('aria-label', 'Big map of the way'); document.getElementById('goal').after(box);
  const svg = el('span', box, 'arrow'), txt = el('span', box, 'txt'), far = el('b', txt), what = el('span', txt), street = el('small', txt), left = el('em', box);
  const big = el('div', document.body); big.id = 'gpsmap'; big.hidden = true; big.setAttribute('role', 'dialog'); big.setAttribute('aria-label', 'Big map of the way');
  const top = el('div', big, 'top'), name = el('div', top), title = el('b', name), sub = el('span', name), info = el('em', top), x = el('button', top, 'solid', 'Close'), cv = el('canvas', big), foot = el('p', big, 'key'); el('i', foot, 'me'); el('span', foot, '', 'You'); el('i', foot, 'line'); el('span', foot, '', 'The way'); el('i', foot, 'end'); el('span', foot, '', 'Where you go');
  const map = makeMinimap(cv, geo); let known = null, list = [], icon = '', open = false, route = null, before = null;
  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const show = (v) => { if (v === open) return; open = v; // the city stands still meanwhile, as with the menu
    if (v) { before = window.indoors; window.indoors = () => (before ? before(0) : w.paint(performance.now() / 1000)); } else { window.indoors = before; before = null; }
    big.hidden = !v; document.body.classList.toggle('gps', v); if (v) { for (const k in w.key) w.key[k] = 0; map.jump(); x.focus({ focusVisible: false }); } };
  x.onclick = () => show(false); box.onclick = () => { box.blur(); show(true); };
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (open) { if (e.code === 'Escape' || e.code === 'KeyV') { show(false); } if (e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'Tab') e.preventDefault(); e.stopImmediatePropagation(); return; } if (e.code === 'KeyV' && !e.repeat && !w.flying && !hud.closed()) show(true); }, true);
  // the rest of the way, for the maps
  const rest = () => { const p = P(); return p?.way ? { pts: p.way, from: p.at } : null; };
  function update(me) {
    const p = P(), to = hud.heading, way = p?.way; if (way !== known) { known = way; list = way ? turns(way, p.step, geo, p.onFoot) : []; } route = rest();
    if (!to || (!way && !p?.tooFar)) { box.hidden = true; } else {
      box.hidden = false; let kind = 'on', d = 0, n = null;
      if (!way) { put(far, metres(Math.hypot(to[0] - me.x, to[1] - me.z))); put(what, 'Too far to walk. Take a car or a bus'); put(street, ''); put(left, ''); kind = 'on'; }
      else {
        const t = list.find((q) => q.i > p.at + 1), all = p.left; d = t ? (t.i - p.at) * p.step : all; kind = t ? t.kind : all < 60 ? 'end' : 'on';
        if (t) { const q = way[Math.min(way.length - 1, t.i + Math.round(14 / p.step))], r = geo.roadsAt(q[0], q[1]).filter((o) => o.r.n >= 0 && o.e < 4).sort((a, b) => a.e - b.e)[0]; n = r && geo.meta.names[r.r.n]; }
        put(far, metres(d)); put(what, SAY[kind]); put(street, n ? (window.lang?.ar ? n[0] : n[1] || n[0]) ?? '' : ''); put(left, t ? metres(all) : '');
      }
      if (icon !== kind) { icon = kind; svg.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[kind]}"/></svg>`; }
    }
    if (open) draw(me, to);
  }
  function draw(me, to) {
    const g = document.getElementById('goal'); put(title, g.children[1].textContent || g.children[0].textContent || 'The city'); const h = to && geo.meta.hoods.reduce((a, c) => { const d = Math.hypot(c[0] - to[0], c[1] - to[1]); return d < a[0] ? [d, c] : a; }, [1e9, null])[1];
    put(sub, h ? h[2] : 'No place to go right now. Pick a mission'); const p = P(), min = p?.left ? Math.max(1, Math.round(p.left / (p.onFoot ? 85 : 700))) : 0; put(info, p?.left ? `${metres(p.left)} · ${min} min` : to ? metres(Math.hypot(to[0] - me.x, to[1] - me.z)) : '');
    // you, the place and the whole way between them have to fit
    let a = me.x, b = me.x, c = me.z, d = me.z; const add = (X, Z) => { a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Z); d = Math.max(d, Z); }; if (to) add(...to); if (route) for (let i = route.from; i < route.pts.length; i += 4) add(route.pts[i][0], route.pts[i][1]);
    map.draw(me, Math.PI, Math.max(130, (b - a) * 0.56, (d - c) * 0.56), to ? [{ x: to[0], z: to[1], color: '#ffc91f', size: 13, icon: 'star' }] : [], { route, mid: to ? [(a + b) / 2, (c + d) / 2] : null, many: 2, square: true });
  }
  return { update, rest, show, get open() { return open; }, get turns() { return list; } };
}
