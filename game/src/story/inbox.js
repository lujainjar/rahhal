// The story after lunch, by phone. Friends write in Hakiha; the gang writes in an app nobody installed, called "5".
// One message after the other: BEATS below is the whole order. A beat is over when its mission is done, however it was started.
//   inbox.list('hakiha' | 'five')  what has arrived, newest first     inbox.start(id)  the Start button     inbox.on(f)  something changed
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { story } from './state.js';
import { ending } from './ending.js';

const S = story.state, city = () => S.from ?? 'abroad';
// kind: local = a mission of content/side.json (by title), gang = a job of src/missions/jobs.js. extra: it can wait, the story goes on without it
const BEATS = [
  { id: 'papers', kind: 'local', to: "Abu Saleem's papers", who: 'Um Khaled', ar: 'المفتاح لحاله ما بكفّي.', text: () => 'The key is one thing. The house is another thing. You need your grandfather\'s papers. Before half past three. I am calling you now.' },
  { id: 'sugar', kind: 'local', to: 'Medium sugar', who: 'Yazan', ar: 'أهلين! أنا يزن من القهوة. أم خالد حكت عنك لكل الشارع.', text: () => `I'm Yazan, from the coffee shop. Um Khaled told the whole street about you. Come and drink something. I want to see how they order coffee in ${city()}.` },
  { id: 'tomato', kind: 'local', to: 'Tomato diplomacy', who: 'Um Khaled', ar: 'بدي بندورة. مش أي بندورة.', text: () => 'I need tomatoes. Not any tomatoes. Taste before you buy. The key? What key? First the tomatoes.' },
  { id: 'ball', kind: 'local', to: "The kids' football", who: "Kareem (his mum's phone)", ar: 'عمو طابتنا وقعت!!', text: () => 'ammo our ball fell down again!! we need one more player. zaid says people from ' + city() + ' cannot play' },
  { id: 'app', kind: 'app' },
  { id: 'envelope', kind: 'gang', to: 'envelope', ar: 'الساعة خمسة. لا تتأخر.', text: () => 'We knew Abu Saleem. We know who has the papers of his house. A man called Half Dinar waits for you in the street. Do not be late. Eat first.' },
  { id: 'change', kind: 'local', to: 'No change', who: 'Faris', extra: true, ar: 'ما في فراطة.', text: () => 'Hello, Faris from the mini market. You paid with a big note yesterday and I still have no change. Can you come? Bring patience.' },
  { id: 'wedding', kind: 'gang', to: 'wedding', ar: 'في عرس بلا سيارة.', text: () => 'The man with your papers is Kilo. Yesterday he also took a wedding car. Bring it back without a scratch. A bride is waiting, and her mother is worse than us.' },
  { id: 'mansaf', kind: 'gang', to: 'mansaf', ar: 'المنسف ما بستنى.', text: () => 'Good. Now something dangerous: mansaf, on the roof of a car, still hot. Kilo\'s cook will talk if he eats well. Everybody talks if they eat well.' },
  { id: 'jacket', kind: 'local', to: 'The jacket', who: 'Dana', extra: true, ar: 'لقيت إشي بخص جدّك.', text: () => 'Hi, I\'m Dana, I have the jackets stall. I think I found something your grandfather ordered and never picked up. Come and see it?' },
  { id: 'shanab', kind: 'gang', to: 'shanab', ar: 'أبو شنب حرق دكانة.', text: () => 'Kilo is angry. His right hand burned a shop in our street. Go and end it. Wear something warm, it is cold at night.' },
  { id: 'circles', kind: 'gang', to: 'circles', ar: 'سباق على أربع دواوير.', text: () => 'Kilo says: race me over four circles, and I tell you where the papers are. He cheats. You are from Rainbow Street now, so you may cheat a little.' },
  { id: 'coffee', kind: 'local', to: 'Coffee in no hurry', who: 'Salem', extra: true, ar: 'اقعد. القهوة بدها وقت.', text: () => 'Salem here. People say you run a lot these days. Come, sit, drink three cups. In the desert we say: who runs, arrives tired.' },
  { id: 'tray', kind: 'gang', to: 'tray', ar: 'حدا سرق الصينية!', text: () => 'He told the truth! The papers were hidden under the tea tray in OUR room, the whole time. And one minute ago somebody ran away with the tray. RUN.' },
  { id: 'panorama', kind: 'gang', to: 'panorama', ar: 'آخر سباق. تحت، عند البحر.', text: () => 'You saved the tray, but the papers under it were already gone. Kilo has them. He says: one last race, up from the Dead Sea. Win or lose, he will be there and not at home. Drive well. Did you eat?' },
  { id: 'drift', kind: 'gang', to: 'drift', extra: true, ar: 'ليلة تفحيط.', text: () => 'Kilo\'s men drift by the sea at night. This is not a job. We only want to see if you can. Do not tell your mother.' },
  { id: 'last', kind: 'gang', to: 'last', ar: 'كيلو أخذ نص دينار.', text: () => 'Kilo has Half Dinar. He offers a swap: our friend for your house. We cannot tell you what to do. Abu Saleem would not have asked.' },
  { id: 'end', kind: 'end', ar: 'اطلع. الشاي جاهز.', text: () => 'Come to the tea room. The tea is ready. Alone.' },
];
const by = new Map(BEATS.map((b) => [b.id, b])), calls = []; let w = null, done = () => false, wait = 0, busy = false;
const tell = () => { for (const f of calls) f(); };
const free = () => !desk.who && !w.mission && !w.gang.kit.now && !w.ride && !w.buses.riding && !w.hold && !w.intro && !w.jail?.inside && !w.flying && w.pos.z < 13000 && document.getElementById('banner').hidden && !document.querySelector('.score') && ['menu', 'talking', 'busmap', 'intro', 'phone', 'indoors', 'away'].every((c) => !document.body.classList.contains(c)) && document.body.classList.contains('ready');

export const inbox = {
  on(f) { calls.push(f); }, get unread() { return S.unread ?? 0; }, get unread5() { return S.unread5 ?? 0; },
  // the first message after lunch: who wrote it, or null. show(): it arrives now and the phone opens at it
  get next() { const b = BEATS[S.inbox.length]; return b && b.kind === 'local' && S.lunch && BEATS.slice(0, S.inbox.length).every((q) => q.extra || done(q)) ? b.who.replace(/ \(.*/, '') : null; },
  show() { const b = BEATS[S.inbox.length]; if (!b) return; S.inbox.push(b.id); S.unread = (S.unread ?? 0) + 1; story.save(); tell(); hud.goal('Rainbow Street', 'You have a message. Look at your phone'); w.phone?.open('hakiha'); },
  read(app) { if (app === 'five') S.unread5 = 0; else S.unread = 0; story.save(); tell(); },
  list(app) { return S.inbox.map((id) => by.get(id)).filter((b) => b && b.kind !== 'app' && (b.kind === 'local') === (app !== 'five')).map((b) => ({ id: b.id, who: b.who ?? '5', ar: b.ar, text: b.text(), done: done(b), extra: b.extra })).reverse(); },
  start(id) {
    const b = by.get(id); if (!b) return; if (w.jail?.inside) return hud.toast('Not from jail. Get out first', 'bad'); if (desk.who || w.mission) return hud.toast('Finish or stop what you are doing first', 'bad'); if (w.ride && b.kind === 'local') return hud.toast('Get out of the car first', 'bad');
    if (b.kind === 'local') w.local.begin(b.to); else if (b.kind === 'gang') w.gang.begin(w.gang.jobs.find((j) => j.id === b.to)); else ending(w, () => { S.end = 1; story.save(); tell(); });
  },
};

export function startInbox(world) {
  w = world; S.inbox ??= []; if (S.inbox.length && !S.inbox.includes('papers')) by.get('papers').extra = true; // who was further in the story already can do it any time if (w.gang.save.ending !== undefined && !S.inbox.length && Object.keys(w.gang.save.done).length) S.app = 1; // they knew the gang before the story came
  done = (b) => (b.kind === 'local' ? b.to in w.local.done : b.kind === 'gang' ? b.to in w.gang.save.done : b.kind === 'app' ? !!S.app : !!S.end);
  const box = document.createElement('button'); box.id = 'ping'; box.type = 'button'; box.hidden = true; document.body.append(box); let hide = 0;
  const ping = (b) => {
    const five = b.kind !== 'local', S_ = w.sound, C = S_?.context; box.className = five ? 'five' : ''; box.textContent = ''; const a = document.createElement('b'), t = document.createElement('span'), c = document.createElement('small'); a.textContent = five ? '5' : b.who; t.textContent = b.text(); c.textContent = matchMedia('(pointer:coarse)').matches ? 'Tap to read' : 'P to read'; box.append(a, t, c); box.hidden = false; clearTimeout(hide); hide = setTimeout(() => (box.hidden = true), 12000); box.onclick = () => { box.hidden = true; w.phone?.open(five ? 'five' : 'hakiha'); }; navigator.vibrate?.(five ? [60, 60, 60, 60, 200] : 120);
    if (C && S_.on) for (const [f, at, d] of five ? [[110, 0, 0.5], [104, 0.12, 0.7]] : [[880, 0, 0.12], [1175, 0.13, 0.25]]) { const o = C.createOscillator(), g = C.createGain(), n = C.currentTime + at; o.type = five ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(0.05, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, n + d); o.connect(g); g.connect(S_.out ?? C.destination); o.start(n); o.stop(n + d + 0.05); }
  };
  async function install() { // it gets dark, and the phone opens by itself
    busy = true; const d = document.getElementById('dark'), z = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      d.textContent = 'That night'; d.className = 'on words'; await z(1300); w.setTime('night'); await z(900); d.className = ''; d.textContent = ''; await z(1500);
      if (!free()) return; S.app = 0.5; w.phone.open('home'); if (!w.phone.isOpen) return; for (let i = 0; i <= 100; i += 4) { S.load = i; tell(); await z(110); } S.load = null; S.app = 1; S.inbox.push('app'); story.save(); arrive(by.get('envelope'), true); await z(500); w.phone.open('five');
    } finally { if (S.app === 0.5) S.app = 0; S.load = null; busy = false; tell(); }
  }
  function arrive(b, quiet) { S.inbox.push(b.id); if (b.kind === 'local') S.unread = (S.unread ?? 0) + 1; else S.unread5 = (S.unread5 ?? 0) + 1; story.save(); tell(); if (!quiet) { ping(b); if (!desk.who) hud.goal('Rainbow Street', 'You have a message. Look at your phone'); } }
  setInterval(() => {
    if (busy || !(S.lunch || w.local.seen) || S.inbox.length >= BEATS.length) return;
    // the next one: everything before it is done, except what can wait
    const n = BEATS.findIndex((b) => !S.inbox.includes(b.id)); if (n < 0) return; const b = BEATS[n];
    if (!BEATS.slice(0, n).every((q) => q.extra || done(q))) { wait = 0; return; }
    if (!free()) { wait = Math.min(wait, 4); return; } if ((wait += 1) < (BEATS[n - 1]?.extra ? 14 : 7)) return; wait = 0;
    if (b.kind === 'app') { if (S.app) { S.inbox.push('app'); story.save(); } else install(); } else arrive(b, done(b));
  }, 1000);
  tell();
}
