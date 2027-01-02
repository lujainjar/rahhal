// The people of Petra, Wadi Rum and the Dead Sea: hosts, guides, sellers, drivers and visitors. Their words: content/south-lines.json. Facts: content/south-facts.json (on boards, and told by people; always in Arabic and English).
// The names are made up, without a family or a tribe. They speak to you as you speak to a guest: in the plural, so it fits everybody.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import lines from '../../content/south-lines.json';
import facts from '../../content/south-facts.json';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { voice } from '../game/voice.js';
import { wallet } from '../game/wallet.js';
import { bag } from '../game/bag.js';
import { desk } from '../game/desk.js';
import { FILM, spoken, makeFilms } from './film.js';
import { dress } from './teller.js';

const L = new Map(lines.map((l) => [l.id, l])), F = new Map(facts.map((f) => [f.id, f]));
const store = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch {} };
const both = (en, ar) => (lang.ar ? ar : en), ask = (en, ar, f) => ({ en, ar, f });
// what you can take home
export const SOUVENIRS = {
  sand: { en: 'Coloured sand in a bottle', ar: 'رمل ملوّن بقنينة', price: 5, cat: 'gifts' }, ring: { en: 'Silver ring from Petra', ar: 'خاتم فضة من البتراء', price: 8, cat: 'gifts' }, pot: { en: 'Small painted clay bowl', ar: 'صحن فخّار مرسوم', price: 7, cat: 'gifts' }, treasury: { en: 'Little Treasury of stone', ar: 'خزنة صغيرة من حجر', price: 6, cat: 'gifts' },
  sadu: { en: 'Sadu bag, woven by hand', ar: 'شنطة سدو شغل يد', price: 14, cat: 'gifts' }, camel: { en: 'Small camel of wool', ar: 'جمل صغير من صوف', price: 6, cat: 'gifts' }, shemagh: { en: 'Shemagh with tassels', ar: 'شماغ مهدّب', price: 9, cat: 'gifts' }, sage: { en: 'Desert sage for tea', ar: 'مرمية للشاي', price: 2, cat: 'gifts' },
};
for (const [id, o] of Object.entries(SOUVENIRS)) bag.define(`so-${id}`, o);

/* ---------- bodies ---------- */
// robe: the colour of a robe or dress. head: a shemagh in this colour instead of red. Skin stays as it is
function dye(m, { robe, head, pants }, tall) {
  const q = m.clone(), u = { robeC: { value: new T.Color(robe ?? '#ffffff') }, pantsC: { value: new T.Color(pants ?? robe ?? '#ffffff') }, headC: { value: new T.Color(head ?? '#ffffff') }, on: { value: new T.Vector3(robe ? 1 : 0, head ? 1 : 0, pants ? 1 : 0) }, tallM: { value: tall } };
  q.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;uniform vec3 robeC,pantsC,headC,on;uniform float tallM;').replace('#include <map_fragment>', `#include <map_fragment>
{vec3 c=diffuseColor.rgb;float h=vBind.y/tallM,x=abs(vBind.x)/tallM,l=dot(c,vec3(.3,.6,.1)),red=smoothstep(1.9,2.6,c.r/max(c.g,.004))*smoothstep(.03,.1,c.r);
float body=smoothstep(.83,.80,h)*smoothstep(.03,.05,h)*smoothstep(.285,.272,x)*(1.-red*on.y);vec3 t=mix(pantsC,robeC,smoothstep(.49,.51,h)*on.z+1.-on.z);
c=mix(c,t*(.35+1.0*sqrt(l)),body*.9*on.x);if(h>.55)c=mix(c,headC*(.25+1.3*l),red*on.y);diffuseColor.rgb=c;}`); }; q.customProgramCacheKey = () => 'southdye'; return q;
}
function wear(root, tall, { hat, pack }) { // a straw hat or a rucksack
  const by = {}; root.traverse((b) => { if (b.isBone || /^Bip01/.test(b.name)) by[b.name.replace(/^Bip01[_ ]?/, '').replace(/[_ ]/g, '')] = b; }); const mat = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9 });
  root.updateMatrixWorld(true); if (hat && by.Head) { const g = new T.Group(), m = mat(hat); g.add(new T.Mesh(new T.CylinderGeometry(0.2, 0.215, 0.014, 24), m), new T.Mesh(new T.SphereGeometry(0.113, 18, 10, 0, 7, 0, 1.6).scale(1, 0.95, 1.12), m)); g.position.set(0, tall - 0.1, 0.012); root.add(g); g.updateMatrixWorld(true); by.Head.attach(g); }
  const back = by.Spine1 ?? by.Spine2 ?? by.Spine; if (pack && back) { const g = new T.Group(), m = mat(pack); g.add(new T.Mesh(new T.BoxGeometry(0.3, 0.44, 0.18), m), new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.38, 12).rotateZ(Math.PI / 2).translate(0, 0.28, 0), mat('#3a5a86'))); g.position.set(0, tall * 0.7, -0.2); root.add(g); g.updateMatrixWorld(true); back.attach(g); }
}

/* ---------- who they are ---------- */
const P_ = { petra: {
  fawwaz: { model: 'salem', look: { robe: '#3a2420', head: '#e9dfc8' }, name: ['Fawwaz, storyteller', 'فوّاز، حكواتي'], film: 'petra' },
  odeh: { model: 'main-man', look: { robe: '#d9c7a2' }, name: ['Odeh, guide', 'عودة، دليل'], talk: [ask('How was this way made?', 'كيف صار هالطريق؟', { fact: 'siq' }), ask('What is this channel in the wall?', 'شو هالقناة بالحيط؟', { fact: 'water' }), ask('How far is it?', 'قدّيش الطريق؟', { say: 'way' }), ask('And at night?', 'وبالليل؟', { say: 'night' })], bye: 'bye' },
  sultan: { model: 'salem', look: { robe: '#7f8a92', head: '#2b2b2e' }, name: ['Sultan', 'سلطان'], talk: [ask('Was there treasure in it?', 'كان فيها كنز؟', { fact: 'treasury' }), ask('What is that up there?', 'شو هاي اللي فوق؟', { say: 'urn' }), ask('Where do I take a picture?', 'وين بتصوّر؟', { say: 'photo' })] },
  sanad: { model: 'um-khaled', look: {}, name: ['Um Sanad', 'أم سند'], shop: ['sand', 'ring', 'pot', 'treasury'], talk: [ask('How do you do the sand?', 'كيف بتعملي الرمل؟', { say: 'sand' })] },
  nayef: { model: 'salem', look: { robe: '#5a4a3c' }, name: ['Abu Nayef', 'أبو نايف'], talk: [ask('A glass of tea, 1 JD', 'كاسة شاي، دينار', { pay: [1, 'tea', 'Tea with sage'], say: 'tea' }), ask('Did only the dead live here?', 'هاي مدينة أموات؟', { fact: 'facades' }), ask('What is this theatre?', 'شو هالمسرح؟', { fact: 'theatre' })], bye: 'no' },
  hala: { model: 'leen-student', look: {}, name: ['Hala, student', 'هالة، طالبة'], wear: { hat: '#d8c48e' }, talk: [ask('What is the one on the arches?', 'شو هاد اللي فوق الأقواس؟', { fact: 'urn' }), ask('And all the others?', 'والباقيين؟', { say: 'all' }), ask('Why are the colours like this?', 'ليش الألوان هيك؟', { say: 'silk' })] },
  khalaf: { model: 'main-man', look: { robe: '#f1ede2', head: '#33363a' }, name: ['Khalaf', 'خلف'], talk: [ask('Something to eat, 6 JD', 'إشي آكله، 6 دنانير', { pay: [6, 'ate', 'Mansaf'], say: 'food', then: 'ate' }), ask('What was this street?', 'شو كان هالشارع؟', { fact: 'street' }), ask('Whose castle is that?', 'قصر مين هاد؟', { fact: 'qasr' }), ask('How do I get to the Monastery?', 'كيف بوصل الدير؟', { say: 'climb', goal: 'deir' })] },
  thamer: { model: 'salem', look: { robe: '#8a7a5e' }, name: ['Abu Thamer', 'أبو ثامر'], talk: [ask('Tea, please. 1 JD', 'شاي لو سمحت. دينار', { pay: [1, 'tea', 'Tea on the mountain'], say: 'tea' }), ask('Was it a monastery?', 'كان دير؟', { fact: 'monastery' }), ask('Who found Petra?', 'مين اكتشف بترا؟', { fact: 'end' }), ask('What can I see from here?', 'شو بنشوف من هون؟', { say: 'view' })] },
  emma: { model: 'dana', look: { robe: '#5f7d6a', pants: '#8a7a5e' }, wear: { hat: '#e2cf9a', pack: '#7a3b2e' }, name: ['Emma', 'إيما'], chat: ['hi', 'two'] },
  marco: { model: 'hamzeh', look: { robe: '#b06a3a', pants: '#5b5f52' }, wear: { pack: '#2f4a5f' }, name: ['Marco', 'ماركو'], chat: ['hi', 'two'] },
}, rum: {
  dahham: { model: 'main-man', look: { robe: '#1f4f9e', head: '#f4f1ea' }, name: ['Dahham, storyteller', 'دهّام، حكواتي'], film: 'rum' },
  zayed: { model: 'salem', look: { robe: '#dcd6c6' }, name: ['Zayed, driver', 'زايد، سوّاق'], rides: true, talk: [ask('Take me somewhere, 5 JD', 'وصّلني، 5 دنانير', { ride: true }), ask('Can I drive myself?', 'بقدر أسوق لحالي؟', { say: 'own' }), ask('Why the Valley of the Moon?', 'ليش وادي القمر؟', { fact: 'rum' }), ask('Where are the seven pillars?', 'وين الأعمدة السبعة؟', { fact: 'pillars' })] },
  ayed: { model: 'main-woman', look: {}, name: ['Um Ayed', 'أم عايد'], shop: ['sadu', 'camel', 'shemagh', 'sage'], talk: [ask('What is this weaving?', 'شو هالنسيج؟', { say: 'sadu' })] },
  awwad: { model: 'main-man', look: { robe: '#3d3a3a', head: '#a8201f' }, name: ['Sheikh Awwad', 'الشيخ عواد'], talk: [ask('Coffee, with pleasure', 'قهوة، بكل سرور', { coffee: true }), ask('What is the tent made of?', 'من شو هالبيت؟', { say: 'tent' }), ask('How did people live here?', 'كيف كانوا يعيشوا هون؟', { fact: 'bedu' })] },
  hamad: { model: 'salem', look: { robe: '#6b5136', head: '#e8e2d4' }, name: ['Hamad, cook', 'حمد، طبّاخ'], talk: [ask('I am hungry. 10 JD', 'أنا جوعان. 10 دنانير', { pay: [10, 'zarb', 'Zarb from under the sand'], say: 'eat' }), ask('How do you make it?', 'كيف بتعمله؟', { say: 'how' })] },
  lamees: { model: 'leen-student', look: { robe: '#2f6f92' }, name: ['Lamees', 'لميس'], talk: [ask('What do you do here at night?', 'شو بتعملوا بالليل؟', { say: 'stars' }), ask('Was this on Mars?', 'هاد المريخ؟', { fact: 'films' }), ask('I want to sleep here, 25 JD', 'بدي أنام هون، 25 دينار', { pay: [25, 'bed', 'A night in the dome'], say: 'sleep', night: true })] },
  rashid: { model: 'main-man', look: { robe: '#a98d66' }, name: ['Rashid, guide', 'راشد، دليل'], talk: [ask('Who made the drawings?', 'مين رسم هالرسومات؟', { fact: 'khazali' }), ask('What do they show?', 'شو فيهم؟', { say: 'draw' }), ask('Why is the rock red?', 'ليش الصخر أحمر؟', { fact: 'stone' })] },
  mutlaq: { model: 'salem', look: { robe: '#4d5a4a', head: '#33363a' }, name: ['Mutlaq', 'مطلق'], talk: [ask('Whose spring is this?', 'عين مين هاي؟', { fact: 'spring' }), ask('Where are your camels?', 'وين جمالك؟', { say: 'camel' })] },
  jack: { model: 'omar-student', look: { robe: '#3f6f8f', pants: '#6b5a44' }, wear: { hat: '#cbb684', pack: '#4a5a34' }, name: ['Jack', 'جاك'], chat: ['hi', 'two'] },
}, sea: {
  hatem: { model: 'salem', look: { robe: '#e9dcc0', head: '#1d6e78' }, name: ['Hatem, guide', 'حاتم، دليل'], film: 'sea' },
  sami: { model: 'hamzeh', look: { robe: '#d8402e', pants: '#f0ead9' }, wear: { hat: '#efe3c4' }, name: ['Sami, lifeguard', 'سامي، منقذ'], talk: [ask('Is this a hard job?', 'شغلك صعب؟', { say: 'job' }), ask('Why do I float?', 'ليش بطفو؟', { fact: 'sea-float' })] },
  abeer: { model: 'leen-student', look: { robe: '#5d8a86' }, name: ['Abeer, mud lady', 'عبير، ست الطين'], talk: [ask('Put mud on me!', 'حطّي عليّ طين!', { say: 'how', mud: true })] },
  rania: { model: 'dana', look: { robe: '#e3ddcd', pants: '#4e5a48' }, wear: { hat: '#cdb98a', pack: '#3f5f6f' }, name: ['Rania, scientist', 'رانيا، عالمة'], talk: [ask('Why is the sea smaller?', 'ليش البحر بصغر؟', { fact: 'sea-shrink' }), ask('How low are we?', 'قدّيش إحنا واطيين؟', { fact: 'sea-low' })] },
  nidal: { model: 'salem', look: { robe: '#efe9dc', head: '#2f6f92' }, name: ['Nidal, salt seller', 'نضال، بياع ملح'], talk: [ask('A bag of salt, 3 JD', 'كيس ملح، 3 دنانير', { pay: [3, 'salt', 'A bag of Dead Sea salt'], say: 'q-salt-done' }), ask('What did people sell here long ago?', 'شو كانوا يبيعوا هون زمان؟', { fact: 'sea-tar' })] },
  tareq: { model: 'main-man', look: { robe: '#6a7355' }, wear: { hat: '#b9a06a' }, name: ['Tareq, fisherman', 'طارق، صيّاد'], talk: [ask('You fish here?', 'بتصيد هون؟', { say: 'fish' }), ask('Are there really no fish?', 'عنجد ما في سمك؟', { fact: 'sea-fish' })] },
  nora: { model: 'dana', look: { robe: '#e9a13b', pants: '#2f4f6f' }, wear: { hat: '#f0e2bd' }, name: ['Nora', 'نورا'], chat: ['hi', 'again'] },
} };
const RIDES = [['Khazali canyon', 'سيق الخزعلي', 'khazali'], ['Um Fruth arch', 'جسر أم فروث', 'fruth'], ['The black tents', 'بيوت الشعر', 'tents'], ['The blue domes', 'القبب الزرقا', 'domes'], ['Little Bridge', 'الجسر الصغير', 'little'], ['Burdah arch', 'جسر بردة', 'burdah'], ["Lawrence's Spring", 'عين لورنس', 'spring'], ['The village', 'القرية', 'stop']];

// where everybody stands, and where the boards are: local metres
function spots(P) {
  const S = P.sites, face = (x, z, a, b) => Math.atan2(a - x, b - z);
  if (P.name === 'petra') {
    const g = P.gorge, on = (s, d) => { const i = g.S.findIndex((v) => v >= s), [x, z] = g.line[i], [a, b] = g.dir[i]; return [x + b * d, z - a * d, Math.atan2(-a, -b)]; }, fr = (c, a, b, turn = 0) => [c.x + c.nz * a + c.nx * b, c.z - c.nx * a + c.nz * b, Math.atan2(c.nx, c.nz) + turn], T_ = { x: -3.07, z: 0, nx: 0.9346, nz: -0.3558 }, st = P.D.points;
    const near = (a, b) => { const [x, z, f] = P.stop.out, s = Math.sin(f), c = Math.cos(f), u = x + s * b + c * a, v = z + c * b - s * a; return [u, v, Math.atan2(x - u, z - v)]; }; return { who: { fawwaz: near(1.7, 4.6), odeh: on(16, 2.2), sultan: fr(T_, 12, 25, -0.7), sanad: fr(T_, -13.5, 20, 0.9), nayef: on(g.exit + 250, 5), hala: fr(S.corinth, 6, 20, 0.2), khalaf: [st.qasr[0] + 34, st.qasr[1] - 32, 2.2], thamer: fr(S.deir, -19, 34, 0.5), emma: on(g.exit + 150, -4), marco: fr(S.deir, 14, 46, 2.6), ticket: null },
      boards: { siq: on(24, -2.4), water: on(178, -1.3), treasury: fr(T_, 13.5, 17, -0.6), facades: on(g.exit + 124, 6), theatre: fr(S.theatre, -17, 22), urn: fr(S.urn, -19, 30), street: [st.street0[0] + 6, st.street0[1] + 9, -0.2], qasr: fr(S.qasr, 13, 24), monastery: fr(S.deir, 20, 26, -0.3), end: fr(S.deir, 3, 62, 0) } };
  }
  if (P.name === 'sea') return { who: { hatem: [78.5, 41, 2.2], sami: [12.6, 11.4, 1.3], abeer: [20.4, 48.6, 1.2], rania: [27.5, 89.5, -1.9], nidal: [29.5, -72, -1.57], tareq: [-28.6, 6.45, -1.57], nora: [23.4, -21, 1.3] }, boards: { 'sea-low': [20, -7.4, 1.3], 'sea-float': [20.5, 12.4, 1.4], 'sea-fish': [18.4, 2.6, 1.5], 'sea-shrink': [28.5, 82.5, -1.9], 'sea-tar': [27.5, -79.5, -1.5] } };
  const at = (c, a, b, turn = 0) => [c.x + Math.cos(c.yaw) * a + Math.sin(c.yaw) * b, c.z - Math.sin(c.yaw) * a + Math.cos(c.yaw) * b, c.yaw + turn], A = S.arches, k = S.khazali, K = k.line[0];
  const near = (a, b) => { const [x, z, f] = P.stop.out, s = Math.sin(f), c = Math.cos(f), u = x + s * b + c * a, v = z + c * b - s * a; return [u, v, Math.atan2(x - u, z - v)]; }; return { who: { dahham: near(1.9, 5), zayed: [9, 268, 0.3], ayed: [-16, 272, 1.1], awwad: at(S.tents, 0, -6.2), hamad: at(S.tents, 12, 6, -0.6), lamees: at(S.domes, 6, 7.6), rashid: [K[0] + 6, K[1] - 9, Math.PI], mutlaq: at(S.spring, 3.6, 1.6, 0.2), jack: [...A.fruth.view, A.fruth.yaw] },
    boards: { rum: [-9, 276, 0.3], pillars: [22, 282, -0.3], khazali: [K[0] - 6, K[1] - 8, Math.PI], spring: at(S.spring, -3.6, 1.4), stone: [A.little.view[0], A.little.view[1], A.little.yaw], bedu: at(S.tents, -8, 9), films: at(S.domes, -7, 7.6) } };
}

export function makeFolk(w, S, P, low, get) {
  const defs = P_[P.name], { who, boards } = spots(P), g = new T.Group(), met = store('ammanMet', {}), known = new Set(store('ammanFacts', [])), y = (x, z) => S.foot(x + P.at.x, z + P.at.z) ?? P.land.foot(x, z), people = [], free = []; P.group.add(g); let near = null, busy = false, gone = false;
  const count = () => facts.filter((f) => known.has(f.id)).length;
  function learn(id) { if (known.has(id)) return; known.add(id); keep('ammanFacts', [...known]); const n = count(); hud.toast(both(`Fact ${n} of ${facts.length}`, `معلومة ${n} من ${facts.length}`), 'good'); if (n === facts.length) { w.honour?.(5); hud.banner(both('You know it all', 'صرت تعرف كل إشي'), [both(`All ${n} stories of Petra, Wadi Rum and the Dead Sea`, `كل قصص البتراء ووادي رم والبحر الميت، ${n} قصة`)]); } }

  /* ---------- talking ---------- */
  const line = (p, id) => L.get(`so-${p.id}-${id}`), name = (p) => both(...p.def.name);
  // both languages: for facts, whatever the language of the game is
  function show(title, l, answers, two = false) { hud.say({ name: title, ar: l.ar === l.en ? null : l.ar, text: l.en, answers: answers.map((a) => [a.en, a.f]) }); if (two && lang.ar) { const e = document.createElement('p'); e.textContent = l.en; e.dir = 'ltr'; e.dataset.asis = ''; document.querySelector('#say > div > ol')?.before(e); } }
  const turnTo = (p) => { const [x, z] = S.world(p.x, p.z), f = Math.atan2(x - w.pos.x, z - w.pos.z), d = Math.hypot(x - w.pos.x, z - w.pos.z); if (p.reach) { const a = p.home, [u, v] = S.world(p.x + Math.sin(a) * 2.15, p.z + Math.cos(a) * 2.15); w.place(u, v, a + Math.PI); w.look(a + Math.PI + 0.5, w.cam.aspect < 1 ? 0.36 : 0.3, 3); return; } if (d > 2.6 || d < 0.9) { const q = 1.6 / (d || 1), a = x - (x - w.pos.x) * q, b = z - (z - w.pos.z) * q; w.place(a, b, f); } else w.place(w.pos.x, w.pos.z, f); w.look(f + (w.cam.aspect < 1 ? 0.55 : 0.75), w.cam.aspect < 1 ? 0.36 : 0.3, w.cam.aspect < 1 ? 3.1 : 3); p.face = f + Math.PI; };
  function speak(p, l, answers, two) { p.says = Math.max(2, (l.ar.length / 12)); voice.stop(); if (!l.silent) voice.line(l, l.who); show(name(p), l, answers, two); }
  const end = (p, l) => { voice.stop(); hud.quiet(); busy = false; if (l) { voice.line(l, l.who); hud.toast(both(`${name(p)}: ${l.en}`, `${name(p)}: ${l.ar}`)); } };
  const say = (p, en, ar, f) => ({ en: both(en, ar), f: () => f() }), later = (p) => menu(p, null);
  function menu(p, l, two = false) {
    const d = p.def, list = [], more = P.quests?.answers(p, { say, speak, menu, end }) ?? []; for (const q of d.talk ?? []) { if (p.asked.has(q.en) && !q.f.pay && !q.f.ride && !q.f.coffee) continue; list.push(say(p, q.en, q.ar, () => topic(p, q))); } if (d.shop) list.unshift(say(p, 'Show me what you have', 'فرجيني شو عندك', () => shop(p))); list.unshift(...more); list.length = Math.min(list.length, 4); list.push(say(p, 'Goodbye', 'مع السلامة', () => end(p, d.bye ? line(p, d.bye) : null)));
    if (l) speak(p, l, list, two); else show(name(p), { ar: '…', en: '…' }, list);
  }
  function topic(p, q) {
    const o = q.f; p.asked.add(q.en); if (o.mud) P.swim?.mud(1, 0);
    if (o.pay) { if (!wallet.pay(o.pay[0], o.pay[2])) { menu(p, null); return; } const once = `so-${p.id}-${o.pay[1]}`; if (!met[once]) { met[once] = 1; keep('ammanMet', met); w.honour?.(1); } if (o.night) { const c = w.alive?.clock; speak(p, line(p, o.say), [say(p, 'Good night', 'تصبحوا على خير', () => { end(p); if (c && !c.stopped && !desk.who) { c.to(6.2); hud.toast(both('You slept well. The sun is coming up', 'نمت منيح. الشمس عم تطلع'), 'good'); } })]); return; } if (o.then) { speak(p, line(p, o.say), [say(p, 'It was delicious', 'كان زاكي', () => menu(p, line(p, o.then)))]); return; } menu(p, line(p, o.say)); return; }
    if (o.ride) { ride(p, 0); return; } if (o.coffee) { cup(p, 1); return; }
    if (o.goal === 'deir' && !desk.who) { const c = P.sites.deir; hud.goal(both('Petra', 'البتراء'), both('Climb to the Monastery', 'اطلع عالدير'), S.world(c.x + c.nx * 30, c.z + c.nz * 30)); }
    if (o.fact) { learn(o.fact); menu(p, L.get(`so-fact-${o.fact}`), true); } else menu(p, line(p, o.say));
  }
  // three cups: for the guest, for pleasure, for the sword
  function cup(p, n) { const l = line(p, `cup${n}`), shake = say(p, 'Shake the cup: enough', 'هزّ الفنجان: بكفّي', () => { if (!met.coffee) { met.coffee = 1; keep('ammanMet', met); w.honour?.(2); } menu(p, null); }); speak(p, l, n < 3 ? [say(p, 'One more', 'كمان واحد', () => cup(p, n + 1)), shake] : [shake]); }
  function ride(p, from) { const l = line(p, 'where'), part = RIDES.slice(from, from + 4), list = part.map(([en, ar, to]) => say(p, en, ar, () => { if (!wallet.pay(5, 'Jeep ride')) { menu(p, null); return; } end(p, line(p, 'go')); setTimeout(() => S.travel.go('rum', to), 900); })); list.push(from + 4 < RIDES.length ? say(p, 'Other places', 'أماكن ثانية', () => ride(p, from + 4)) : say(p, 'Back', 'رجوع', () => menu(p, null))); speak(p, l, list); }
  // the stall: pick something, pay, or say that it is too much (once)
  function shop(p) { const list = p.def.shop.map((id) => { const o = SOUVENIRS[id]; return say(p, `${o.en}, ${o.price} JD`, `${o.ar}، ${o.price} دينار`, () => offer(p, id, o.price, false)); }); list.push(say(p, 'Maybe later', 'يمكن بعدين', () => menu(p, line(p, 'no')))); show(name(p), { ar: 'شو عجبكم؟', en: 'What do you like?' }, list); }
  function offer(p, id, price, asked) { const o = SOUVENIRS[id], list = [say(p, `Buy it, ${price} JD`, `بشتريها، ${price} دينار`, () => { if (!wallet.pay(price, 'Souvenir')) { menu(p, null); return; } bag.add(`so-${id}`); const n = Object.keys(SOUVENIRS).filter((k) => bag.count(`so-${k}`)).length; hud.toast(both(`${o.en}: in your bag. Souvenirs: ${n} of ${Object.keys(SOUVENIRS).length}`, `${o.ar}: بشنطتك. تذكارات: ${n} من ${Object.keys(SOUVENIRS).length}`), 'good'); menu(p, line(p, 'sold')); })]; if (!asked) list.push(say(p, 'Too much!', 'غالي!', () => { const q = Math.max(1, Math.round(price * 0.75)); voice.stop(); const l = line(p, 'less'); p.says = 4; voice.line(l, l.who); offer(p, id, q, true); show(name(p), l, [...lastList]); })); list.push(say(p, 'No, thank you', 'لا، شكراً', () => menu(p, line(p, 'no')))); lastList = list; show(name(p), { ar: `${o.ar}. ${price} دينار.`, en: `${o.en}. ${price} JD.` }, list); }
  let lastList = [];
  // the man at the entrance: for 5 JD he shows you the place in a film (film.js). Paid once, seen as often as you like
  const seen = () => store('ammanFilms', {});
  function teller(p, poor = false) {
    const l = FILM.get(`so-${p.id}-${poor ? 'poor' : 'hi'}`), paid = !!seen()[p.def.film], go = () => { const o = seen(); o[p.def.film] = 1; keep('ammanFilms', o); end(p); p.met = true; films.play(p).then((all) => all && !gone && aside(p, 'back')); };
    p.says = 6; voice.stop(); voice.line(spoken(l), l.who); show(name(p), l, [...(poor ? [] : [paid ? say(p, 'Show me again', 'فرجيني كمان مرة', go) : say(p, 'Show me (5 JD)', 'فرجيني (5 دنانير)', () => (wallet.jd < 5 ? teller(p, true) : wallet.pay(5, { petra: 'Film about Petra', rum: 'Film about Wadi Rum', sea: 'Film about the Dead Sea' }[P.name]) && go()))]), say(p, poor ? 'Thank you' : 'Not now', poor ? 'شكراً' : 'مش هلأ', () => { end(p); p.met = true; if (!poor) aside(p, 'no'); })], true);
  }
  // a last word without a talk, in the language of the game. Only who has such a line
  function aside(p, id) { const l = FILM.get(`so-${p.id}-${id}`); if (!l) return; p.says = 4; voice.line(spoken(l), l.who); hud.toast(both(`${name(p).split(',')[0]}: ${l.en}`, `${name(p).split('،')[0]}: ${l.ar}`)); }
  // Hatem does not wait: he stands where you arrive, comes to you, and makes his offer once. Afterwards he goes back to his place
  const POSTS = P.name === 'sea' ? [[78.5, 41, 2.2], [27.5, -3.5, -1.4]] : null;
  function walkUp(p, x, z, dt) {
    if (!p.post) { p.post = POSTS.slice().sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))[0]; [p.x, p.z, p.home] = p.post; p.yaw = p.home; }
    const free = !busy && !films.on && !w.ride && !w.hold && !w.flying && !w.mission && !desk.who && !document.body.matches('.talking,.away,.menu,.intro'), d = Math.hypot(x - p.x, z - p.z), come = !p.met && !seen()[p.def.film] && free && d < 17 && P.sites.bottom(x, z) > P.sites.sea + 0.2, to = come ? [x, z] : p.post, [u, v] = [to[0] - p.x, to[1] - p.z], l = Math.hypot(u, v), stop = come ? 1.9 : 0.25;
    if (come && l < stop + 0.15) { p.met = true; p.moving = false; open(p); return false; } if (!come && (busy || d < 4) || l < stop) { p.moving = false; return false; }
    const v_ = Math.min(1.5, l) * dt * (come ? 1 : 0.85), nx = p.x + (u / l) * v_, nz = p.z + (v / l) * v_; p.x = nx; p.z = nz; const a = Math.atan2(u, v); p.yaw += Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)) * Math.min(1, dt * 6); p.root.position.set(nx, y(nx, nz), nz); p.root.rotation.y = p.yaw; play(p, 'walk'); p.mix.update(dt); p.extra?.update(dt, !seen()[p.def.film]); p.moving = true; return true;
  }
  function open(p) {
    if (p.def.film) { if (films.on) return; busy = true; turnTo(p); teller(p); return; }
    busy = true; turnTo(p); const first = !met[p.id]; met[p.id] = (met[p.id] ?? 0) + 1; keep('ammanMet', met);
    if (p.def.chat) { const l = line(p, p.def.chat[(met[p.id] - 1) % p.def.chat.length]); speak(p, l, [...(P.quests?.answers(p, { say, speak, menu, end }) ?? []), say(p, 'Have a nice day!', 'نهاركم سعيد!', () => end(p))]); return; }
    menu(p, line(p, first ? 'hi' : 'again'));
  }

  /* ---------- standing and walking ---------- */
  async function body(o, model, look = {}, extra = {}) {
    const q = await w.gang.people.load(model); if (gone) return null; const root = clone(q.scene); let tall = 1.6; root.traverse((m) => { if (m.isMesh) { m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); tall = Math.max(tall, m.geometry.boundingBox.max.y); } });
    const mats = []; root.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = !low; if (look.robe || look.head || look.pants) { m.material = dye(m.material, look, tall); mats.push(m.material); } } }); wear(root, tall, extra); const mix = new T.AnimationMixer(root), c = {}; for (const a of q.animations) c[a.name.toLowerCase()] = mix.clipAction(a); o.root = root; o.mix = mix; o.clips = c; o.mats = mats; g.add(root); play(o, 'idle'); mix.update(Math.random() * 4); return root;
  }
  const play = (o, k) => { k = o.clips?.[k] ? k : 'idle'; if (!o.clips || o.is === k) return; o.clips[o.is]?.fadeOut(0.3); o.clips[k]?.reset().fadeIn(o.is ? 0.3 : 0).play(); o.is = k; };
  for (const [id, def] of Object.entries(defs)) { const s = who[id]; if (!s) continue; const [x, z, yaw] = s; people.push({ id, def, x, z, yaw, home: yaw, asked: new Set(), says: 0 }); }
  // visitors who walk about: always a few on the way you are on
  const ways = [...(P.gorge && !P.gorge.own ? [P.gorge.line.map(([x, z]) => [x, z])] : []), ...P.land.trails.filter((t) => t.name !== 'tombs').map((t) => t.P.map(([x, z]) => [x, z]))], LOOK = [['dana', { robe: '#9a5a4a', pants: '#3c4450' }, { pack: '#4a5f3a' }], ['omar-student', { robe: '#d9d2c0', pants: '#6a5c44' }, { hat: '#d8c48e' }], ['main-man', {}, {}], ['hamzeh', { robe: '#3b5a7a', pants: '#5a5246' }, { pack: '#8a3a2a' }], ['leen-student', {}, {}], ['salem', { robe: '#cfc3a8', head: '#33363a' }, {}]], walkers = ways.length ? LOOK.slice(0, low ? 3 : 6).map((l, i) => ({ l, i, way: null, k: 0, dir: 1, v: 1.05 + i * 0.05, off: (i % 2 ? 1 : -1) * (0.45 + (i % 3) * 0.3) })) : [];
  function stroll(o, dt, x, z) {
    if (o.x === undefined || Math.hypot(o.x - x, o.z - z) > (low ? 85 : 120)) { let b = null; for (const W of ways) for (let k = 0; k < W.length; k += 3) { const d = Math.hypot(W[k][0] - x, W[k][1] - z); if (!b || d < b.d) b = { d, W, k }; } if (!b || b.d > 45) { if (o.root) o.root.visible = false; o.x = undefined; return; } const far = Math.round((34 + o.i * 11) / 2) * (o.i % 2 ? -1 : 1); let k = b.k + far; if (k < 2 || k > b.W.length - 3) k = b.k - far; if (k < 2 || k > b.W.length - 3) { if (o.root) o.root.visible = false; o.x = undefined; return; } o.way = b.W; o.k = k; o.dir = k > b.k ? -1 : 1; [o.x, o.z] = b.W[k]; if (!o.root && !o.loading) { o.loading = true; body(o, ...o.l); } }
    if (!o.root) return; o.root.visible = true; const t = o.way[o.k]; if (!t) { o.x = undefined; return; } const a = o.way[o.k - o.dir] ?? t, l = Math.hypot(t[0] - a[0], t[1] - a[1]) || 1, tx = t[0] - ((t[1] - a[1]) / l) * o.off, tz = t[1] + ((t[0] - a[0]) / l) * o.off, dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), block = Math.hypot(o.x + (dx / (d || 1)) * 0.7 - x, o.z + (dz / (d || 1)) * 0.7 - z) < 0.75; if (d < 0.5) { o.k += o.dir; if (o.k < 1 || o.k > o.way.length - 2) { o.dir *= -1; o.k += o.dir * 2; } return; }
    if (block) { play(o, 'idle'); o.mix.update(dt); return; } o.x += (dx / d) * o.v * dt; o.z += (dz / d) * o.v * dt; const yaw = Math.atan2(dx, dz); o.yaw = (o.yaw ?? yaw) + ((((yaw - (o.yaw ?? yaw) + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * Math.min(1, dt * 5); play(o, 'walk'); o.mix.update(dt); const h = y(o.x, o.z); o.y = o.y === undefined || Math.abs(o.y - h) > 1.5 ? h : o.y + (h - o.y) * Math.min(1, dt * 9); o.root.position.set(o.x, o.y, o.z); o.root.rotation.y = o.yaw;
  }

  /* ---------- stalls: a cloth on four poles, a table with what there is to buy or drink ---------- */
  const wood = new T.MeshStandardMaterial({ color: '#6e4f35', roughness: 0.9 }), paintM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }); free.push(wood, paintM);
  const tint = (q, c) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); const k = new T.Color(c), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); return q; }, lathe = (p, s = 1) => new T.LatheGeometry(p.map(([u, v]) => new T.Vector2(u * s, v * s)), 12);
  const THINGS = {
    sanad: (r) => [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => { const x = -0.95 + i * 0.23, c = ['#c96f4a', '#e3b778', '#8e4a3a', '#d9a08a', '#b0503a'][i % 5]; return i % 3 === 2 ? [tint(lathe([[0, 0], [0.06, 0], [0.13, 0.08], [0.12, 0.085], [0, 0.03]]).translate(x, 0, 0.12), '#a5583a')] : [tint(lathe([[0, 0], [0.045, 0], [0.05, 0.1], [0.02, 0.15], [0.02, 0.2], [0, 0.2]]).translate(x, 0, 0.1 - (i % 2) * 0.22), c), tint(new T.CylinderGeometry(0.051, 0.05, 0.03, 12).translate(x, 0.06, 0.1 - (i % 2) * 0.22), '#f0dcb0')]; }),
    ayed: () => [0, 1, 2, 3, 4].flatMap((i) => [tint(new T.BoxGeometry(0.34, 0.05 + (i % 3) * 0.04, 0.3).translate(-0.9 + i * 0.44, 0.05, -0.05), ['#8e1f24', '#1d1715', '#d9c6a3', '#8e1f24', '#3b5a6b'][i]), tint(new T.BoxGeometry(0.34, 0.012, 0.06).translate(-0.9 + i * 0.44, 0.1 + (i % 3) * 0.02, -0.05), '#e9d9b6')]),
    salt: () => [-0.9, -0.45, 0, 0.45, 0.9].flatMap((x, i) => (i % 2 ? [tint(new T.CylinderGeometry(0.12, 0.15, 0.2, 14).translate(x, 0.1, 0), '#c9a877'), tint(new T.SphereGeometry(0.115, 12, 6, 0, 7, 0, 1.57).scale(1, 0.6, 1).translate(x, 0.19, 0), '#fbf7ee')] : [0, 1, 2, 3].map((k) => tint(new T.BoxGeometry(0.1, 0.1 + k * 0.02, 0.1).rotateY(k).rotateX(k * 0.5).translate(x - 0.1 + (k % 2) * 0.17, 0.06, -0.1 + Math.floor(k / 2) * 0.17), '#f3fbff')))),
    tea: () => [tint(lathe([[0, 0], [0.11, 0], [0.13, 0.09], [0.08, 0.19], [0.03, 0.22], [0, 0.26]]).translate(-0.3, 0, 0), '#39332f'), tint(new T.CylinderGeometry(0.012, 0.022, 0.16, 7).rotateZ(-0.9).translate(-0.13, 0.13, 0), '#39332f'), ...[0, 1, 2, 3, 4, 5].map((i) => tint(new T.CylinderGeometry(0.03, 0.024, 0.075, 10).translate(0.12 + (i % 3) * 0.12, 0.04, -0.08 + Math.floor(i / 3) * 0.14), i % 2 ? '#8a3a14' : '#a84a1a'))],
    khalaf: () => [[-0.6, 0.17], [0, 0.22], [0.6, 0.17]].flatMap(([x, q]) => [tint(new T.CylinderGeometry(q, q * 0.9, 0.03, 20).translate(x, 0.015, 0), '#c9ccce'), tint(new T.SphereGeometry(q * 0.85, 14, 7, 0, 7, 0, 1.57).scale(1, 0.42, 1).translate(x, 0.03, 0), x ? '#d9b36a' : '#efe6cf'), tint(new T.DodecahedronGeometry(0.05).translate(x + 0.04, 0.11, 0.03), '#7a4a2c'), tint(new T.DodecahedronGeometry(0.045).translate(x - 0.05, 0.1, -0.03), '#6b3f26')]),
  };
  const STALL = { sanad: 'sanad', ayed: 'ayed', nayef: 'tea', thamer: 'tea', khalaf: 'khalaf', nidal: 'salt' }, CLOTH = { sanad: ['#a33a2a', '#efe3c8'], ayed: ['#1d1715', '#8e1f24'], nayef: ['#3f5f52', '#efe3c8'], thamer: ['#6b4a30', '#d9c6a3'], khalaf: ['#2f4f6f', '#efe3c8'], nidal: ['#2f8f9a', '#f4efe2'] }, tables = [];
  for (const p of people) { const what = STALL[p.id]; if (!what) continue; const q = new T.Group(), at = (a, b) => [p.x + Math.cos(p.home) * a + Math.sin(p.home) * b, p.z - Math.sin(p.home) * a + Math.cos(p.home) * b], y0 = y(p.x, p.z); q.position.set(p.x, y0, p.z); q.rotation.y = p.home; g.add(q); const parts = [], down = (a, b) => y(...at(a, b)) - y0;
    for (const a of [-1.5, 1.5]) for (const b of [-0.9, 1.5]) { const h = 2.45 + (b < 0 ? 0.2 : 0), d = down(a, b); parts.push(new T.CylinderGeometry(0.035, 0.04, h - d + 0.2, 7).translate(a, (h + d - 0.2) / 2, b)); } for (const a of [-1.15, 1.15]) for (const b of [-0.28, 0.28]) parts.push(new T.BoxGeometry(0.06, 1.1, 0.06).translate(a + 0, 0.27, b + 1.05)); parts.push(new T.BoxGeometry(2.5, 0.05, 0.72).translate(0, 0.84, 1.05)); const body_ = new T.Mesh(mergeGeometries(parts.map((e) => (e.index ? e.toNonIndexed() : e))), wood); body_.castShadow = body_.receiveShadow = true; q.add(body_); free.push(body_.geometry);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const k = c.getContext('2d'); CLOTH[p.id].forEach((e, i) => { k.fillStyle = e; for (let n = i; n < 8; n += 2) k.fillRect(n * 32, 0, 32, 64); }); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const geo = new T.PlaneGeometry(3.3, 2.8, 10, 8).rotateX(-Math.PI / 2), pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) / 1.65, v = pa.getZ(i) / 1.4; pa.setY(i, 2.56 - v * 0.1 - 0.16 * (1 - u * u) * (1 - v * v) - (Math.abs(v) > 0.95 ? 0.06 : 0)); } geo.translate(0, 0, 0.3); geo.computeVertexNormals(); const roof = new T.Mesh(geo, new T.MeshStandardMaterial({ map: t, roughness: 0.95, side: T.DoubleSide })); roof.castShadow = true; q.add(roof); free.push(geo, t, roof.material);
    const goods = new T.Mesh(mergeGeometries(THINGS[what]()), paintM); goods.position.set(0, 0.865, 1.05); goods.castShadow = true; q.add(goods); free.push(goods.geometry); tables.push([...at(-0.75, 1.05), 0.45], [...at(0, 1.05), 0.45], [...at(0.75, 1.05), 0.45]); p.reach = 3.1; }

  /* ---------- the boards ---------- */
  const stone = new T.MeshStandardMaterial({ color: { petra: '#a98467', rum: '#8f5f45', sea: '#b9a688' }[P.name], roughness: 0.95 }), slab = new T.BoxGeometry(1.7, 1.05, 0.16), foot = new T.BoxGeometry(1.5, 0.5, 0.3); free.push(stone, slab, foot);
  const plates = Object.entries(boards).map(([id, [x, z, yaw]]) => {
    const f = F.get(id), c = document.createElement('canvas'); c.width = 1024; c.height = 600; const k = c.getContext('2d'); k.fillStyle = { petra: '#3a2a20', rum: '#3b2118', sea: '#10404f' }[P.name]; k.fillRect(0, 0, 1024, 600); k.fillStyle = '#ffe9c4'; const wrap = (t, x0, y0, W, h, right) => { const out = []; let s = ''; for (const q of t.split(' ')) { if (k.measureText(s + q).width > W) { out.push(s); s = ''; } s += `${q} `; } out.push(s); k.textAlign = right ? 'right' : 'left'; k.direction = right ? 'rtl' : 'ltr'; out.forEach((l, i) => k.fillText(l.trim(), x0, y0 + i * h)); return y0 + out.length * h; };
    k.font = '800 50px Tajawal'; k.textAlign = 'right'; k.direction = 'rtl'; k.fillText(f.title.ar, 980, 66); k.font = '500 31px Tajawal'; let yy = wrap(f.sign.ar, 980, 116, 930, 42, true); k.fillRect(44, yy - 14, 936, 2); k.font = '800 42px Tajawal'; k.direction = 'ltr'; k.textAlign = 'left'; k.fillText(f.title.en, 44, yy + 40); k.font = '500 29px Tajawal'; wrap(f.sign.en, 44, yy + 84, 930, 38, false);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const face = new T.Mesh(new T.PlaneGeometry(1.58, 0.926), new T.MeshStandardMaterial({ map: t, roughness: 0.8 })), q = new T.Group(), a = new T.Mesh(slab, stone), b = new T.Mesh(foot, stone); a.position.set(0, 0.92, 0); a.rotation.x = -0.32; face.position.set(0, 0.945, 0.086); face.rotation.x = -0.32; b.position.y = 0.2; a.castShadow = b.castShadow = true; q.add(a, b, face); q.position.set(x, y(x, z), z); q.rotation.y = yaw; g.add(q); free.push(t, face.geometry, face.material); return { id, f, x, z };
  });
  const read = (b) => { busy = true; learn(b.id); P.quests?.saw(b.id); show(both(b.f.title.en, b.f.title.ar), b.f.sign, [{ en: both('Done', 'تمام'), f: () => { hud.quiet(); busy = false; } }], true); };

  let shown = ''; const solid = (x, z, r) => { for (const [a, b, q] of tables) { const u = x - a, v = z - b, d = Math.hypot(u, v) || 0.01, m = q + r - d; if (m > 0) { x += (u / d) * m; z += (v / d) * m; } } for (const p of [...people, ...plates]) { const u = x - p.x, v = z - p.z, d = Math.hypot(u, v) || 0.01, m = (p.def ? 0.3 : 0.55) + r - d; if (m > 0) { x += (u / d) * m; z += (v / d) * m; } } return [x, z]; };
  const films = makeFilms(w, S, P, { get });
  return { group: g, solid, body, films, line: (who, id) => L.get(`so-${who}-${id}`), people, plates, walkers, known, open, read, count, get busy() { return busy; },
    update(x, z, dt) {
      let best = null; for (const p of people) { const d = Math.hypot(p.x - x, p.z - z); if (d < 130 && !p.root && !p.loading) { p.loading = true; body(p, p.def.model, p.def.look, p.def.wear).then((r) => { if (r) { r.position.set(p.x, y(p.x, p.z), p.z); r.rotation.y = p.yaw; if (p.def.film) { p.extra = dress(r, p.def.film, { x: p.x, z: p.z, yaw: p.home, y, low }); g.add(p.extra.group); } } }); } if (!p.root) continue; p.root.visible = d < 150; if (d > 150) continue; if (POSTS && p.def.film && walkUp(p, x, z, dt)) continue; const want = d < 5 ? Math.atan2(x - p.x, z - p.z) : p.home; p.yaw += ((((want - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * Math.min(1, dt * 3); p.root.rotation.y = p.yaw; p.says -= dt; play(p, p.says > 0 ? 'talk' : 'idle'); if (d < 70) p.mix.update(dt); p.extra?.update(dt, !seen()[p.def.film]); if (d < (p.reach ?? 2.3) && (!best || d < best.d)) best = { d, label: both(`Talk to ${p.def.name[0].split(',')[0]}`, `احكي مع ${p.def.name[1].split('،')[0]}`), press: () => open(p) }; }
      for (const b of plates) { const d = Math.hypot(b.x - x, b.z - z); if (d < 1.9 && (!best || d < best.d)) best = { d, label: both('Read the board', 'اقرأ اللوحة'), press: () => read(b) }; }
      best = P.quests?.near(x, z) ?? best; for (const o of walkers) stroll(o, dt, x, z);
      const can = best && !films.on && !best.none && !busy && !w.ride && !w.flying && !document.body.classList.contains('talking') && !document.body.classList.contains('away'), key = can ? best.label : ''; if (key !== shown) { shown = key; hud.action('southfolk', can ? { label: key, key: 'KeyE', press: best.press } : null); }
    },
    free() { gone = true; films.free(); for (const p of people) p.extra?.free(); hud.action('southfolk', null); if (busy) { voice.stop(); hud.quiet(); } for (const o of [...people, ...walkers]) { o.mix?.stopAllAction(); for (const m of o.mats ?? []) m.dispose(); } for (const o of free) o.dispose(); g.removeFromParent(); } };
}
