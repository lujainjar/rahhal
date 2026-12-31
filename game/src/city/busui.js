// What the player sees and presses for the buses: the prompt (key B), pins on the round map, and the map of all lines (key N).
import { hud } from '../ui/hud.js';
const RED = '#c2283f', BLUE = '#3f8fd0', el = (t, p, text, cls) => { const e = document.createElement(t); if (text) e.textContent = text; if (cls) e.className = cls; p.append(e); return e; };
export function makeBusUI({ buses, base, go, pos, enter, exit }) {
  const body = document.body.classList, isOpen = () => body.contains('busmap');
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('menu')) return; if (e.code === 'KeyN') toggle(); if (e.code === 'Escape' && isOpen()) toggle(false); });
  const name = (q) => (q.en && !(q.ar && window.lang?.ar) ? `${q.ar} · ${q.en}` : q.ar || 'Bus stop');

  /* ---------- the map ---------- */
  const map = el('div', document.body); map.id = 'busmap'; const cv = el('canvas', map), side = el('div', map); side.id = 'buslist'; map.prepend(side); const close = el('button', map, 'Close'); close.id = 'busx'; close.onclick = () => toggle(false);
  const tip = el('div', map); tip.id = 'bustip'; tip.dir = 'auto';
  let sel = null, scale = 0.05, cx = 0, cz = 0, bg = null, hot = null;
  const rowsOf = {};
  for (const [t, brt] of [['Fast bus (BRT) · الباص السريع', true], ['City bus · باص المدينة', false]]) { el('h2', side, t).dir = 'auto'; for (const r of buses.routes.filter((r) => !!r.brt === brt)) { const b = el('button', side), n = el('b', b, r.no, 'busno'), s = el('span', b); n.style.background = brt ? RED : BLUE; el('i', s, r.ar).dir = 'rtl'; if (!window.lang?.ar) el('span', s, r.en, 'en'); s.append((r.missing ? ' (line not published)' : `${r.fare ? ` · ${r.fare} JOD` : ''}${r.every ? ` · every ${r.every} min` : ''}`)); b.setAttribute('aria-pressed', 'false'); b.disabled = !!r.missing; b.onclick = () => { sel = sel === r ? null : r; for (const k in rowsOf) rowsOf[k].setAttribute('aria-pressed', String(sel?.no === k)); if (sel) fit(sel); draw(); }; rowsOf[r.no] = b; } }
  el('p', side, 'Lines, fares, stops and times: the operator’s public route map and trip site, 30 Dec 2026. Times are for a working day. Pick a stop on the map to go there.').id = 'busnote';
  function fit(r) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const w of r.ways) for (let i = 0; i < w.x.length; i++) { a = Math.min(a, w.x[i]); b = Math.max(b, w.x[i]); c = Math.min(c, w.z[i]); d = Math.max(d, w.z[i]); } cx = (a + b) / 2; cz = (c + d) / 2; scale = Math.min(cv.clientWidth / (b - a + 600), cv.clientHeight / (d - c + 600)); }
  function draw() {
    if (!isOpen()) return; const dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#14110e'; g.fillRect(0, 0, W, H); const X = (x) => (x - cx) * scale + W / 2, Z = (z) => (z - cz) * scale + H / 2;
    if (bg?.width) { g.globalAlpha = 0.6; g.drawImage(bg, X(-14000), Z(-12000), 26000 * scale, 24000 * scale); g.globalAlpha = 1; }
    g.lineJoin = g.lineCap = 'round';
    for (const r of [...buses.routes].sort((a, b) => (a === sel) - (b === sel) || a.brt - b.brt)) { g.globalAlpha = !sel || sel === r ? 1 : 0.13; g.strokeStyle = sel === r ? '#ffd257' : r.brt ? RED : BLUE; g.lineWidth = sel === r ? 5 : r.brt ? 3.5 : 1.6; for (const w of r.ways) { g.beginPath(); for (let i = 0; i < w.x.length; i++) g.lineTo(X(w.x[i]), Z(w.z[i])); g.stroke(); } }
    g.globalAlpha = 1; g.textAlign = 'center'; const names = [];
    for (const q of buses.stops) { if (sel && !q.routes.includes(sel.no)) continue; if (!sel && scale < 0.045 && !q.brt) continue; const x = X(q.x), z = Z(q.z), b = q.brt ? 5 : 3.5; if (x < -20 || x > W + 20 || z < -20 || z > H + 20) continue; g.fillStyle = '#fff'; g.strokeStyle = q.brt ? RED : BLUE; g.lineWidth = 2; g.beginPath(); g.arc(x, z, hot === q ? b + 3 : b, 0, 7); g.fill(); g.stroke(); if ((sel || scale > 0.11) && (q.ar || q.en) && !names.some((n) => Math.abs(n[0] - x) < 95 && Math.abs(n[1] - z) < 17)) { names.push([x, z]); g.font = '700 13px Tajawal, sans-serif'; g.lineWidth = 3; g.strokeStyle = '#14110e'; g.strokeText(q.ar || q.en, x, z - 10); g.fillText(q.ar || q.en, x, z - 10); } }
    for (const c of buses.list) { if (sel && c.r !== sel) continue; g.save(); g.translate(X(c.x), Z(c.z)); g.fillStyle = '#ffd257'; g.beginPath(); g.arc(0, 0, sel || scale > 0.1 ? 4 : 1.8, 0, 7); g.fill(); g.restore(); }
    const p = [X(pos().x), Z(pos().z)]; g.fillStyle = '#3ddc84'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(p[0], p[1], 7, 0, 7); g.fill(); g.stroke();
    tip.textContent = hot ? `${name(hot)}  ${hot.routes.length ? 'Lines ' + hot.routes.join(', ') : 'No line passes here in our data'}` : 'Green: you. Yellow: buses on their way.';
  }
  function toggle(v = !isOpen()) { if (buses.riding && v) sel = buses.riding.r; body.toggle('busmap', v); if (v) for (const k in window.world?.key ?? {}) window.world.key[k] = 0; if (v) { if (!bg) { bg = new Image(); bg.onload = draw; bg.src = `${base}earth/lights.webp`; } if (sel) fit(sel); else { cx = -500; cz = -2200; scale = Math.min(cv.clientWidth / 19000, cv.clientHeight / 17000); } for (const k in rowsOf) rowsOf[k].setAttribute('aria-pressed', String(sel?.no === k)); draw(); } }
  const pick = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / scale + cx, z = (e.clientY - r.top - r.height / 2) / scale + cz; let b = null; for (const q of buses.stops) { if (sel && !q.routes.includes(sel.no)) continue; const d = Math.hypot(q.x - x, q.z - z) * scale; if (d < 14 && (!b || d < b[0])) b = [d, q]; } return b?.[1] ?? null; };
  const P = new Map(); let far = 0, pinch = 0;
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) far = 0; pinch = 0; };
  cv.onpointermove = (e) => { const o = P.get(e.pointerId); if (!o) { const h = pick(e); if (h !== hot) { hot = h; draw(); } return; } const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); far += Math.abs(dx) + Math.abs(dy); if (P.size > 1) { const [a, b] = [...P.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) scale = Math.max(0.02, Math.min(2, scale * l / pinch)); pinch = l; } else { cx -= dx / scale; cz -= dy / scale; } draw(); };
  cv.onpointerup = (e) => { P.delete(e.pointerId); pinch = 0; if (far < 6 && !buses.riding) { const q = pick(e); if (q) { toggle(false); go(q.x + (q.w ? 0 : 3), q.z, (q.t ?? 0) + 2.4); } } }; cv.onpointercancel = (e) => P.delete(e.pointerId);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2, k = Math.exp(-e.deltaY * 0.0014), n = Math.max(0.02, Math.min(2, scale * k)); cx += mx / scale - mx / n; cz += my / scale - my / n; scale = n; draw(); }, { passive: false });
  document.getElementById('busesBtn').onclick = () => { document.getElementById('resume').click(); toggle(true); };

  /* ---------- the prompt and the round map ---------- */
  let t = 0, t2 = 0, riding = false, pins = new Set();
  const ask = (label, press) => hud.action('bus', label ? { label, key: 'KeyB', press } : null), to = (c) => `${c.r.no} ${c.w.to.ar}`;
  const metres = (d) => (d < 950 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);
  function pin(p) {
    const now = new Set(), put = (id, o) => { now.add(id); hud.blip(id, o); };
    if (p) { for (const q of buses.close.slice(0, 14)) if (Math.hypot(q.x - p.x, q.z - p.z) < 400) put(`stop-${q.i}`, { x: q.x, z: q.z, color: q.brt ? '#ff8a96' : '#9fd0f5', icon: 'bus', size: 8 }); for (const c of buses.near) if (c !== buses.riding) put(`bus-${c.id}`, { x: c.x, z: c.z, color: c.r.brt ? RED : BLUE, size: 6 }); }
    for (const id of pins) if (!now.has(id)) hud.blip(id, null); pins = now;
  }
  return {
    get open() { return isOpen(); }, toggle, select(no) { sel = buses.routes.find((r) => r.no === no) ?? null; },
    update(dt, p, still) {
      if (isOpen() && (t += dt) > 0.25) { t = 0; draw(); }
      if ((t2 += dt) > 0.12) { t2 = 0; pin(still && !buses.riding ? null : p); }
      const c = buses.riding;
      if (window.world?.ride) return ask(null); // sitting in a car
      if (c) {
        riding = true; const n = buses.nextStop(c), open = c.hold > 1.3 && c.door > 0.5; hud.speed(c.v * 3.6, { name: to(c), max: 90 });
        if (open) return ask('Get off', exit);
        return ask(c.ring ? (c.pull !== undefined || !n ? 'The driver is stopping' : `Stopping at ${name(n.stop)}, ${metres(n.in)}`) : n ? `Ask to stop. Next: ${name(n.stop)}, ${metres(n.in)}` : 'Ask to stop', () => buses.ring());
      }
      if (riding) { riding = false; hud.speed(null); }
      const o = still ? null : buses.offer(p); if (!o) return ask(null);
      if (o.open) ask(`Get on ${to(o.bus)}${o.bus.r.fare ? ` (${o.bus.r.fare} JOD)` : ''}`, () => enter(o.bus)); else ask(`Wave at ${to(o.bus)}`, () => buses.wave(o.bus, p));
    },
  };
}
