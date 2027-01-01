// The photo booth and the card made from it. The face on the card is your own character, just as it looked when the flash came.
import { YAW, PHOTO, toWorld } from './plan.js';
import { bones } from '../shops/body.js';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { story } from '../story/state.js';

const $ = (i) => document.getElementById(i);
let lids = null, view = null, hooked = false; export const eyes = (v) => { lids = v; }; // eyes: for tests
// eyes: 0 open, 1 closed. The model has eyelids of its own
function close(me, k) { const b = bones(me); if (!b) return; for (const s of ['L', 'R']) for (const [n, d] of [['EyeBlinkTop', 1], ['EyeBlinkBottom', -0.25]]) { const q = b[s + n]; if (!q) continue; const at = (q.userData.at ??= q.position.clone()); q.position.copy(at); if (k) { const p = q.parent; q.updateWorldMatrix(true, false); const v = q.getWorldPosition(q.position.clone()); v.y -= 0.0125 * d * k; p.worldToLocal(v); q.position.copy(v); } } }
export function booth(w, { until, fx, force = null }) { // force: true or false for tests
  if (!hooked) { hooked = true; w.pose.push((me) => { if (lids !== null) close(me, lids); view?.(me); }); }
  return (async () => {
    const a = PHOTO.a - 0.35, [x, z] = toWorld(a, PHOTO.b), from = [w.pos.x, w.pos.z], face = YAW + Math.PI / 2, y = w.city.geo.civil.Y, hold = { x, y, z, face }; w.hold = hold;
    const end = () => { lids = null; if (w.me) close(w.me, 0); view = null; w.fly(false); w.me.visible = true; if (w.hold === hold) w.hold = null; w.place(from[0], from[1], face); hud.action('flash', null); hud.goal('', ''); };
    view = (me) => { me.visible = true; const b = bones(me), h = b?.Head?.getWorldPosition(w.cam.position.clone()), c = toWorld(a + 0.86, PHOTO.b); if (!h) return; w.cam.position.set(c[0], h.y + 0.1, c[1]); w.cam.lookAt(h.x, h.y + 0.055, h.z); }; w.fly(true);
    try {
      let t = Math.random() * 1.35, last = performance.now(), go = false, k = 0; const f0 = performance.now(); hud.goal('ID photo', 'Keep your eyes open, and press'); hud.action('flash', { key: 'KeyE', label: 'Take the photo', press: () => (go = true) });
      await until(() => { const n = performance.now(); t += Math.min(0.1, (n - last) / 1000); last = n; const p = t % 1.35, q = p > 0.72 ? 1 : 0; k += (q - k) * 0.55; lids = k < 0.05 ? 0 : k; return (go && performance.now() - f0 > 900) || t > 14; });
      const blink = force ?? k > 0.35; lids = blink ? 1 : 0; { const t2 = performance.now(); await until(() => performance.now() - t2 > 130); } w.paint(performance.now() / 1000); const e = w.renderer.domElement, c = document.createElement('canvas'); c.width = 180; c.height = 216; const s = Math.min(e.height * 0.56, e.width * 0.9), W = s * 0.833; c.getContext('2d').drawImage(e, (e.width - W) / 2, e.height * 0.5 - s * 0.53, W, s, 0, 0, 180, 216);
      fx.flash(); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:50;transition:opacity .7s;pointer-events:none'; document.body.append(d); setTimeout(() => (d.style.opacity = 0), 60); setTimeout(() => d.remove(), 900); const t1 = performance.now(); await until(() => performance.now() - t1 > 1300);
      return { src: c.toDataURL('image/jpeg', 0.8), blink };
    } finally { end(); }
  })();
}
// the card as a picture. It is a card of this game: no coat of arms, and it says so
export async function idCard(id) {
  const c = document.createElement('canvas'), W = (c.width = 720), H = (c.height = 454), g = c.getContext('2d'); if (document.fonts?.load) await Promise.all(['800 30px Tajawal', '700 30px Tajawal'].map((f) => document.fonts.load(f, 'هوية').catch(() => 0)));
  const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, '#f6efdd'); s.addColorStop(1, '#dfe9dd'); g.fillStyle = s; g.beginPath(); g.roundRect(0, 0, W, H, 26); g.fill(); g.save(); g.clip();
  g.strokeStyle = 'rgba(31,107,79,.13)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, 110 + i * 15 + Math.sin(x / 55 + i * 0.5) * 11); g.stroke(); }
  g.fillStyle = '#1f6b4f'; g.fillRect(0, 0, W, 84); ['#111', '#fff', '#0b7a3c'].forEach((q, i) => { g.fillStyle = q; g.fillRect(0, 84 + i * 5, W, 5); }); g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(0, 84); g.lineTo(26, 91.5); g.lineTo(0, 99); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = '800 40px Tajawal, sans-serif'; g.fillText('هوية أردنية', W - 26, 45); g.textAlign = 'left'; g.font = '700 30px Tajawal, sans-serif'; g.fillText('Jordanian ID', 26, 46);
  if (id.photo) { const i = new Image(); i.src = id.photo; await i.decode().catch(() => 0); g.fillStyle = '#fff'; g.fillRect(24, 122, 204, 244); if (i.width) g.drawImage(i, 30, 128, 192, 232); }
  const woman = id.woman, rows = [[woman ? 'حفيدة أبو سليم' : 'حفيد أبو سليم', "Abu Saleem's grandchild"], ['شارع الرينبو، عمّان', 'Rainbow Street, Amman'], [id.blink ? 'العيون: مسكّرة' : 'العيون: مفتوحة', id.blink ? 'Eyes: closed' : 'Eyes: open'], ['صالحة للأبد', 'Valid forever']];
  rows.forEach(([a, e], i) => { const y = 140 + i * 59; g.textAlign = 'right'; g.fillStyle = '#1b2a22'; g.font = '800 32px Tajawal, sans-serif'; g.fillText(a, W - 28, y); g.font = '700 20px Tajawal, sans-serif'; g.fillStyle = '#4d6257'; g.fillText(e, W - 28, y + 27); });
  g.textAlign = 'left'; g.fillStyle = '#1b2a22'; g.font = '700 25px ui-monospace, monospace'; g.fillText(`RS-${id.no}`, 28, 394); g.textAlign = 'right'; g.font = '700 17px Tajawal, sans-serif'; g.fillStyle = '#6a7a70'; g.fillText('بطاقة من اللعبة، مش وثيقة رسمية · A card of this game, not a real document', W - 28, 428); g.restore(); return c.toDataURL('image/jpeg', 0.86);
}
export const makeId = (shot) => ({ photo: shot.src, blink: shot.blink, woman: hero.id === 'woman', no: 1000 + Math.floor(Math.random() * 9000), at: Date.now() });
