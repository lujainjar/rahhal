// How many people and cars are out at this hour, who they are and where they go. And five neighbours of Rainbow Street with a day of their own.
import { hud } from '../ui/hud.js';
import { FRIDAY, IFTAR, hours } from './hours.js';

// [hour, people, cars] 1 = as many as the game can show well
const DAY = [[0, 0.25, 0.3], [2, 0.1, 0.15], [5, 0.12, 0.2], [6.5, 0.5, 0.6], [7.5, 1, 1], [9, 0.7, 0.8], [13, 0.75, 0.85], [14, 1, 1], [16, 0.8, 1], [18, 1, 1], [21, 1, 0.8], [23, 0.55, 0.5], [24, 0.25, 0.3]];
const FRI = [[0, 0.3, 0.3], [3, 0.1, 0.15], [9, 0.2, 0.2], [11.4, 0.35, 0.3], [11.7, 0.9, 0.3], [12.15, 0.6, 0.15], [12.4, 0.08, 0.08], [12.9, 0.08, 0.08], [13, 1, 0.5], [14, 0.6, 0.6], [17, 1, 0.9], [22, 1, 0.8], [24, 0.5, 0.4]];
const RAM = [[0, 1, 0.8], [2, 0.7, 0.5], [4.3, 0.3, 0.2], [6, 0.1, 0.15], [10, 0.45, 0.6], [15, 0.7, 0.9], [17.8, 0.8, 1], [18.5, 0.25, 0.5], [IFTAR, 0.03, 0.03], [19.6, 0.1, 0.1], [20.5, 1, 0.9], [24, 1, 0.8]];
const at = (l, h) => { let i = 0; while (i < l.length - 2 && l[i + 1][0] <= h) i++; const k = Math.min(1, (h - l[i][0]) / (l[i + 1][0] - l[i][0])); return [1, 2].map((n) => l[i][n] + (l[i + 1][n] - l[i][n]) * k); };
const KID = /-kid$/, WOMAN = /um-khaled|leen|dana|rima|layan|salma/;

const L = (ar, en) => ({ ar, en });
// [from, to, metres along Rainbow Street, side, what, what they say]
const FIVE = [
  { who: 'salem', name: 'Salem', day: [
    [7, 11, 38, 1, 'talk', [L('صباح الخير. القهوة على مهلها، والصبح على مهله.', 'Good morning. The coffee takes its time, and so does the morning.'), L('بستنّى مكتب السياحة يفتح. من ساعة وهم "خمس دقايق".', 'I am waiting for the travel office to open. For an hour it has been "five minutes".')]],
    [18.5, 24, 64, -1, 'talk', [L('بالليل عمّان أحلى. بس النجوم عنّا بوادي رم أكتر.', 'Amman is nicer at night. But in Wadi Rum we have more stars.'), L('اشتقت للصحرا. هون حتى السكوت إله زامور.', 'I miss the desert. Here even the silence has a horn.')]]] },
  { who: 'omar-student', name: 'Omar', day: [
    [5.8, 8, 20, -1, 'phone', [L('الباص بعد دقيقتين. أو بعد نص ساعة. الله أعلم.', 'The bus comes in two minutes. Or in half an hour. God knows.'), L('محاضرتي الساعة تمانية. الدكتور بيجي تمانية ونص.', 'My class is at eight. The professor comes at half past.')]],
    [14, 18, 92, 1, 'phone', [L('بصلّح شاشة. الأجرة صحن مقلوبة.', 'I am fixing a screen. The price is a plate of maqlouba.'), L('بجمع حق سيارة. صار معي حق العجل.', 'I am saving for a car. So far I have the wheel.')]]] },
  { who: 'dana', name: 'Dana', day: [
    [10, 15.5, 78, -1, 'work', [L('هالجاكيت إله قصة. والقصة بعشر دنانير زيادة.', 'This jacket has a story. The story is ten dinars extra.'), L('إمي بتحكي إنها هواية. والهواية دفعت فاتورة الكهربا.', 'My mother calls it a hobby. The hobby paid the electricity bill.')]],
    [17, 21, 46, -1, 'talk', [L('سكّرت البسطة. اليوم بعت تلاتة، واتصوّروا مع عشرين.', 'I closed the stall. I sold three today, and twenty got photographed.'), L('شمّيت ريحة الكعك؟ هاي هي عمّان.', 'Do you smell the kaak? That is Amman.')]]] },
  { who: 'hamzeh', name: 'Hamzeh', day: [
    [7.5, 10, 56, 1, 'talk', [L('رايح على الجامعة. تيتا عطتني فطور لخمسة.', 'I am off to university. Teta gave me breakfast for five.'), L('امتحان محاسبة اليوم. ادعيلي.', 'Accounting exam today. Wish me luck.')]],
    [16, 22, 110, -1, 'work', [L('دوامي بالمخبز للعشرة. ريحتي خبز حتى بالأحلام.', 'I work at the bakery until ten. Even in my dreams I smell of bread.'), L('إذا شفت تيتا، أنا أكلت. أكلت كتير.', 'If you see Teta: I ate. I ate a lot.')]]] },
  { who: 'leen-student', name: 'Leen', day: [
    [12.5, 16, 30, -1, 'phone', [L('خلّصت دوام المستشفى. شربت مي اليوم؟', 'I finished my hospital shift. Did you drink water today?'), L('نمت بالباص ونزلت آخر الخط. كالعادة.', 'I slept on the bus and got off at the last stop. As usual.')]],
    [19, 22.5, 84, 1, 'talk', [L('إمي بعتت أكل للبيت كله. والبيت إحنا أربعة.', 'My mother sent food for the whole building. We are four.'), L('بكرا عندي دوام الساعة ستة. ليش أنا لسّا برّا؟', 'I have a shift at six tomorrow. Why am I still out?')]]] },
];
const WET = [L('شتا وخير! بس نسيت الغسيل على السطح.', 'Rain is a blessing! But I left the washing on the roof.'), L('أول نقطة مطر، وكل عمّان بتنسى كيف تسوق.', 'One drop of rain, and all of Amman forgets how to drive.')];
const FAST = [L('رمضان كريم. كم ضايل للمغرب؟', 'Ramadan kareem. How long until sunset?'), L('رمضان كريم. الكل معزوم عنّا اليوم.', 'Ramadan kareem. Everybody is invited to our place today.')];

export function makePeople(w, { clock, weather, path, spot, busy, shops }) {
  const { life, geo, pos, low } = w, me = new Map(); let tick = 0, mosque = null, from = null, asked = 0;
  life.mood.who = (k) => (KID.test(k) ? clock.between(6.3, 7.8) || clock.between(13, clock.ramadan ? 23.5 : 20.5) : WOMAN.test(k) && clock.friday && clock.between(...FRIDAY) ? false : true);
  /* ---------- the nearest mosque, for Friday ---------- */
  function seek() {
    let b = null; const add = (x, z) => { const d = Math.hypot(x - pos.x, z - pos.z); if (!b || d < b.d) b = { x, z, d }; }, seen = new Set();
    for (let x = -300; x <= 300; x += 12) for (let z = -300; z <= 300; z += 12) { const h = geo.inside(pos.x + x, pos.z + z); if (h?.style === 5 && !seen.has(h)) { seen.add(h); add((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2); } } return b;
  }
  const goal = () => { const d = from ? Math.hypot(from[0] - pos.x, from[1] - pos.z) : 1e9; if (d > 90) { from = [pos.x, pos.z]; mosque = seek(); } return mosque; };
  // an errand: somebody walks to a place and is gone through its door
  const send = (p, x, z, r = 16) => { if (!p.r || p.own || p.goto || p.stand > 0) return; p.to = { x, z, r, t: 0 }; };
  function errands() {
    if (clock.friday && clock.between(11.5, 12.35)) { const m = goal(); if (m) for (const p of life.people) if (!p.to && !KID.test(p.w) && !WOMAN.test(p.w)) { p.stand = 0; send(p, m.x, m.z, 20); p.rush = 1.25; } return; }
    if (clock.ramadan && clock.between(IFTAR - 0.7, IFTAR)) { for (const p of life.people) p.rush = 1.45; }
    // now and then somebody goes into an open shop
    for (const p of life.people) if (!p.to && !p.own && Math.random() < 0.06) { const l = [...geo.rooms.round(p.x, p.z, 26)].filter((r) => hours(r, clock)[0] && !r.mall); const r = l[Math.floor(Math.random() * l.length)]; if (r && Math.hypot(r.x - pos.x, r.z - pos.z) > 5) { const o = geo.rooms.get(r.id).door; send(p, o[0], o[1], 7); } }
  }
  /* ---------- the five neighbours ---------- */
  const slot = (q) => q.day.find(([a, b]) => clock.between(a, b));
  const place = (s) => { const [x, z] = spot(s[2], s[3]), a = path[Math.min(path.length - 1, Math.round(s[2] / 5))]; return { x, z, yaw: Math.atan2(a.x - x, a.z - z) }; };
  function lead(p, dt) { // their own walk: from place to place along the pavement
    const q = p.reg, s = slot(q), P = pos; p.k ??= life.kinds[p.w]; if (p.leaving || !s || busy()) { p.leaving = true; if (Math.hypot(p.x - P.x, p.z - P.z) > 34 || (p.bye = (p.bye ?? 0) + dt) > 50) p.gone = true; }
    const to = p.leaving ? 205 : s[2], d = to - p.along; if (Math.abs(d) > 0.6) {
      p.along += Math.sign(d) * Math.min(Math.abs(d), 1.25 * dt); const [x, z] = spot2(p.along, p.sd), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); p.yaw += turn(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); const v = Math.min(1.5, l * 2.5); if (l > 0.02) { [p.x, p.z] = w.city.push(p.x + (dx / l) * v * dt, p.z + (dz / l) * v * dt, 0.28); } p.speed = v; p.y += (geo.foot(p.x, p.z) - p.y) * Math.min(1, dt * 12); p.play('walk'); return;
    }
    p.speed = 0; const near = Math.hypot(P.x - p.x, P.z - p.z) < 4; p.yaw += turn(p.yaw, near ? Math.atan2(P.x - p.x, P.z - p.z) : p.face) * Math.min(1, dt * 4); p.t2 = (p.t2 ?? 0) + dt; p.play(p.talks > 0 ? 'talk' : p.t2 % 11 < 6 ? s[4] : 'idle'); if (p.talks > 0) p.talks -= dt;
  }
  const turn = (a, b) => ((((b - a + Math.PI) % 6.28319) + 6.28319) % 6.28319) - Math.PI;
  const spot2 = (m, sd) => { const i = Math.max(0, Math.min(path.length - 2, Math.floor(m / 5))), k = Math.max(0, Math.min(1, m / 5 - i)), a = path[i], b = path[i + 1], off = a.off + (b.off - a.off) * k, dx = a.dx + (b.dx - a.dx) * k, dz = a.dz + (b.dz - a.dz) * k; return [a.x + (b.x - a.x) * k + dz * off * sd, a.z + (b.z - a.z) * k - dx * off * sd]; };
  function five() {
    for (const q of FIVE) {
      let p = me.get(q.who); if (p && !life.people.includes(p)) { me.delete(q.who); p = null; } const s = slot(q); if (p || !s || busy() || !life.ready) continue;
      const o = place(s), d = Math.hypot(o.x - pos.x, o.z - pos.z); if (d > (low ? 50 : 85)) continue; const seen = d < 30 && !life.fresh && started; // they walk in from the end of the street, or stand there already when you come
      p = life.add(q.who, o.x, o.z); if (!p) continue; Object.assign(p, { reg: q, own: lead, along: s[2], sd: s[3], face: o.yaw, yaw: o.yaw }); if (seen) { p.along = Math.min(200, s[2] + 45); [p.x, p.z] = w.city.push(...spot2(p.along, p.sd), 0.3); } p.y = geo.foot(p.x, p.z); me.set(q.who, p);
    } started = true;
  } let started = false;
  function talkTo() {
    if (busy() || w.ride || document.body.classList.contains('talking')) { hud.action('neighbour', null); return; }
    let b = null; for (const p of me.values()) { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (d < 2 && !p.leaving && !p.down && !p.flee && (!b || d < b[0])) b = [d, p]; }
    hud.action('neighbour', b ? { label: `Talk to ${b[1].reg.name}`, press: () => { const p = b[1], s = slot(p.reg); if (!s) return; p.talks = 5; asked++; const l = weather.rain > 0.5 ? WET : clock.ramadan && clock.between(5, IFTAR) ? FAST : s[5], q = l[(p.said = (p.said ?? -1) + 1) % l.length]; hud.say({ name: p.reg.name, ar: q.ar, text: q.en, answers: [[{ en: 'See you', ar: 'يلّا، بنشوفك' }, hud.quiet]] }); } } : null);
  }
  clock.on((what) => { if (what !== 'jump') return; for (const p of me.values()) p.gone = true; me.clear(); started = false; for (const p of life.people) p.to = null; life.fresh = 60; });
  return {
    get five() { return [...me.values()]; }, goal,
    update(dt) {
      const h = clock.hour, [p, c] = at(clock.ramadan ? RAM : clock.friday ? FRI : DAY, h), wet = weather.rain; life.mood.people = busy() ? 1 : p * (1 - 0.45 * wet); life.mood.cars = busy() ? 1 : c; life.mood.hurry = 1 + 0.35 * wet;
      if ((tick -= dt) < 0) { tick = 0.6; if (w.alt < 200 && !busy()) errands(); five(); } talkTo();
    },
  };
}
