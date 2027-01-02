// The missions of Petra (10), Wadi Rum (12) and the Dead Sea (5). People offer them when you talk to them, and the menu lists them. One at a time, always with the yellow path
// (but not for the riddle: there you look for the place yourself). What is done is kept, and the people remember it. Words: content/south-lines.json, ids with -q-.
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { lang } from '../ui/lang.js';
import { voice } from '../game/voice.js';
import { wallet } from '../game/wallet.js';
import { bag } from '../game/bag.js';
import { desk } from '../game/desk.js';
import { makePlays } from './play.js';

const both = (en, ar) => (lang.ar ? ar : en), t = ([en, ar]) => { lang.learn(en, ar); return lang.ar ? lang.tr(en) : en; };
const store = () => { try { return JSON.parse(localStorage.ammanSouth) ?? {}; } catch { return {}; } };
// by: who gives it. from: where the menu starts it. end 'phone': the thanks come by phone. jd: what you get
export const QUESTS = [
  { id: 'path', place: 'petra', by: 'odeh', from: 'gate', line: 'path', name: ['The high seat', 'المقعد العالي'], note: ['Petra. Odeh, at the way into the Siq', 'البتراء. عودة، عند مدخل السيق'], end: 'phone', jd: 20 },
  { id: 'siq', place: 'petra', by: 'odeh', from: 'gate', line: 'siq', name: ['Three pictures of the Siq', 'ثلاث صور للسيق'], note: ['Petra. Odeh, at the way into the Siq', 'البتراء. عودة، عند مدخل السيق'], end: 'phone', jd: 20 },
  { id: 'urn', place: 'petra', by: 'sultan', from: 'mouth', line: 'urn', name: ['The secret of the urn', 'سر الجرة'], note: ['Petra. Sultan, in front of the Treasury', 'البتراء. سلطان، قدام الخزنة'], jd: 15 },
  { id: 'ring', place: 'petra', by: 'sanad', from: 'mouth', line: 'ring', name: ["Um Sanad's rings", 'خواتم أم سند'], note: ['Petra. Um Sanad, by the Treasury', 'البتراء. أم سند، جنب الخزنة'], jd: 0, gift: 'so-ring' },
  { id: 'marco', place: 'petra', by: 'emma', from: 'facades', line: 'marco', name: ['Where is Marco?', 'وين ماركو؟'], note: ['Petra. Emma, in the Street of Facades', 'البتراء. إيما، بشارع الواجهات'], end: 'phone', jd: 25 },
  { id: 'tray', place: 'petra', by: 'nayef', from: 'facades', line: 'tray', name: ['Five glasses of tea', 'خمس كاسات شاي'], note: ['Petra. Abu Nayef, the tea seller', 'البتراء. أبو نايف، بياع الشاي'], end: 'near', last: 'hala', jd: 25 },
  { id: 'wall', place: 'petra', by: 'nayef', from: 'facades', line: 'wall', name: ["Abu Nayef's wall", 'حيط أبو نايف'], note: ['Petra. Abu Nayef, the tea seller', 'البتراء. أبو نايف، بياع الشاي'], end: 'phone', jd: 35 },
  { id: 'write', place: 'petra', by: 'hala', from: 'facades', line: 'write', name: ['Writing nobody can read', 'كتابة ما حدا بقراها'], note: ['Petra. Hala, at the Royal Tombs', 'البتراء. هالة، عند القبور الملكية'], jd: 25 },
  { id: 'donkey', place: 'petra', by: 'khalaf', from: 'qasr', line: 'donkey', name: ['The donkey ran away', 'الحمار هرب'], note: ['Petra. Khalaf, near Qasr al-Bint', 'البتراء. خلف، قريب من قصر البنت'], end: 'near', jd: 25 },
  { id: 'lunch', place: 'petra', by: 'khalaf', from: 'facades', line: 'lunch', name: ['Lunch for the mountain', 'غدا للجبل'], note: ['Petra. Khalaf, near Qasr al-Bint', 'البتراء. خلف، قريب من قصر البنت'], jd: 30, last: 'thamer' },
  { id: 'race', place: 'rum', by: 'zayed', from: 'stop', line: 'race', name: ['Race on the sand', 'سباق عالرمل'], note: ['Wadi Rum. Zayed, in the village', 'وادي رم. زايد، بالقرية'], end: 'phone', jd: 40 },
  { id: 'trip', place: 'rum', by: 'zayed', from: 'stop', line: 'trip', name: ['Water, drawings, stone', 'مي ورسم وحجر'], note: ['Wadi Rum. Zayed, in the village', 'وادي رم. زايد، بالقرية'], end: 'phone', jd: 35 },
  { id: 'drive', place: 'rum', by: 'zayed', from: 'stop', line: 'drive', name: ['Four wheels on the sand', 'أربع دواليب عالرمل'], note: ['Wadi Rum. Zayed, in the village', 'وادي رم. زايد، بالقرية'], end: 'phone', jd: 30 },
  { id: 'camel', place: 'rum', by: 'mutlaq', from: 'spring', line: 'camel', name: ['The camel race', 'سباق الجمال'], note: ["Wadi Rum. Mutlaq, at Lawrence's Spring", 'وادي رم. مطلق، عند عين لورنس'], end: 'phone', jd: 40 },
  { id: 'water', place: 'rum', by: 'mutlaq', from: 'spring', line: 'water', name: ['A bucket for the camels', 'سطل مي للجمال'], note: ["Wadi Rum. Mutlaq, at Lawrence's Spring", 'وادي رم. مطلق، عند عين لورنس'], jd: 15 },
  { id: 'zarb', place: 'rum', by: 'hamad', from: 'tents', line: 'zarb', name: ['You cook the zarb', 'الزرب عليكم'], note: ['Wadi Rum. Hamad, in the black tents', 'وادي رم. حمد، ببيوت الشعر'], end: 'near', jd: 30 },
  { id: 'pour', place: 'rum', by: 'awwad', from: 'tents', line: 'pour', name: ['You pour the coffee', 'القهوة عليكم'], note: ['Wadi Rum. Sheikh Awwad, in the black tents', 'وادي رم. الشيخ عواد، ببيوت الشعر'], jd: 0, wasta: 3 },
  { id: 'draw', place: 'rum', by: 'rashid', from: 'khazali', line: 'draw', name: ['Three old greetings', 'ثلاث تحيات قديمة'], note: ['Wadi Rum. Rashid, at Khazali canyon', 'وادي رم. راشد، عند سيق الخزعلي'], jd: 20 },
  { id: 'riddle', place: 'rum', by: 'rashid', from: 'khazali', line: 'riddle', name: ["Rashid's riddle", 'لغز راشد'], note: ['Wadi Rum. Rashid, at Khazali canyon', 'وادي رم. راشد، عند سيق الخزعلي'], end: 'phone', jd: 35 },
  { id: 'guests', place: 'rum', by: 'lamees', from: 'domes', line: 'guests', name: ['Guests in an hour', 'ضيوف بعد ساعة'], note: ['Wadi Rum. Lamees, at the blue domes', 'وادي رم. لميس، عند القبب الزرقا'], jd: 25 },
  { id: 'night', place: 'rum', by: 'lamees', from: 'domes', line: 'night', name: ['A night under the stars', 'ليلة تحت النجوم'], note: ['Wadi Rum. Lamees, at the blue domes', 'وادي رم. لميس، عند القبب الزرقا'], end: 'phone', jd: 15 },
  { id: 'mum', place: 'rum', by: 'jack', from: 'fruth', line: 'mum', name: ["Jack's mum", 'أم جاك'], note: ['Wadi Rum. Jack, at Um Fruth', 'وادي رم. جاك، عند جسر أم فروث'], end: 'phone', jd: 35 },
  { id: 'sleep', place: 'sea', by: 'sami', from: 'beach', line: 'sleep', name: ['Asleep on the water', 'نايم عالمي'], note: ['The Dead Sea. Sami, the lifeguard', 'البحر الميت. سامي، المنقذ'], end: 'near', jd: 30 },
  { id: 'mud', place: 'sea', by: 'abeer', from: 'mud', line: 'mud', name: ['Mud from head to toe', 'طين من الراس للرجلين'], note: ['The Dead Sea. Abeer, at the mud pool', 'البحر الميت. عبير، عند بركة الطين'], end: 'near', jd: 25 },
  { id: 'read', place: 'sea', by: 'nora', from: 'beach', line: 'read', name: ['The newspaper picture', 'صورة الجريدة'], note: ['The Dead Sea. Nora, on the beach', 'البحر الميت. نورا، عالشاطئ'], end: 'near', jd: 30 },
  { id: 'salt', place: 'sea', by: 'nidal', from: 'salt', line: 'salt', name: ['Six crystals of salt', 'ست كريستالات ملح'], note: ['The Dead Sea. Nidal, the salt seller', 'البحر الميت. نضال، بياع الملح'], end: 'near', jd: 25 },
  { id: 'poles', place: 'sea', by: 'rania', from: 'poles', line: 'poles', name: ['The sea that walked away', 'البحر اللي مشي'], note: ['The Dead Sea. Rania, who measures the sea', 'البحر الميت. رانيا، اللي بتقيس البحر'], jd: 35 },
  { id: 'boat', place: 'aqaba', by: 'majed', from: 'marina', line: 'boat', name: ['The yellow boat', 'القارب الأصفر'], note: ['Aqaba. Captain Majed, at the marina', 'العقبة. الكابتن ماجد، بالمينا'], end: 'near', jd: 35 },
  { id: 'fish', place: 'aqaba', by: 'rashed', from: 'pier', line: 'fish', name: ['The fish that laughs', 'السمكة اللي بتضحك'], note: ['Aqaba. Abu Rashed, on the fishing pier', 'العقبة. أبو راشد، عالرصيف'], end: 'near', jd: 25 },
  { id: 'snap', place: 'aqaba', by: 'tala', from: 'beach', line: 'snap', name: ['Four pictures under water', 'أربع صور تحت المي'], note: ['Aqaba. Tala, the diver on the beach', 'العقبة. تالا، الغوّاصة عالشاطئ'], end: 'phone', jd: 35 },
  { id: 'tank', place: 'aqaba', by: 'tala', from: 'beach', line: 'tank', name: ['The sleeping tank', 'الدبابة النايمة'], note: ['Aqaba. Tala, the diver on the beach', 'العقبة. تالا، الغوّاصة عالشاطئ'], end: 'phone', jd: 40 },
  { id: 'spice', place: 'aqaba', by: 'karam', from: 'corniche', line: 'spice', name: ['The rice is on the fire', 'الرز عالنار'], note: ["Aqaba. Karam, at The Fisherman's Table", 'العقبة. كرم، بمطعم الصيّاد'], end: 'near', jd: 30 },
  { id: 'chariot', place: 'jerash', by: 'marwan', from: 'arch', line: 'chariot', name: ['Three rounds', 'ثلاث لفّات'], note: ['Jerash. Marwan, at the hippodrome', 'جرش. مروان، بميدان السباق'], end: 'near', jd: 40 },
  { id: 'quiz', place: 'jerash', by: 'ingrid', from: 'plaza', line: 'quiz', name: ['Ingrid has questions', 'إنغريد عندها أسئلة'], note: ['Jerash. Ingrid, on the Oval Plaza', 'جرش. إنغريد، بالساحة البيضاوية'], end: 'near', jd: 30 },
  { id: 'pipes', place: 'jerash', by: 'haitham', from: 'theatre', line: 'pipes', name: ['Bagpipes in a Roman theatre', 'قربة بالمسرح الروماني'], note: ['Jerash. Haitham, in the South Theatre', 'جرش. هيثم، بالمسرح الجنوبي'], end: 'near', jd: 30 },
  { id: 'raise', place: 'jerash', by: 'samar', from: 'cardo', line: 'raise', name: ['Stand up, column!', 'قوم يا عامود!'], note: ['Jerash. Dr. Samar, on the street of columns', 'جرش. د. سمر، بشارع الأعمدة'], end: 'near', jd: 35 },
  { id: 'mosaic', place: 'jerash', by: 'yusra', from: 'cardo', line: 'mosaic', name: ['The hidden floor', 'الأرضية المخبّاية'], note: ['Jerash. Yusra, in the hidden church', 'جرش. يسرى، بالكنيسة المخبّاية'], end: 'near', jd: 35 },
];
const COFFEE = [
  { q: ['Which hand gives the cup?', 'بأي إيد بتعطي الفنجان؟'], a: [[['The right', 'اليمين'], 1], [['The left', 'الشمال'], 0]] },
  { q: ['How much do you pour?', 'قدّيش بتصبّ؟'], a: [[['To the top, so nobody is thirsty', 'للآخر، حتى ما يعطش حدا'], 0], [['A little, and again when they want', 'شوي، وبزيد إذا بدهم'], 1]] },
  { q: ['The guest shakes the cup. And now?', 'الضيف هزّ الفنجان. وهلأ؟'], a: [[['I pour again', 'بصبّ كمان'], 0], [['I take the cup: it is enough', 'باخد الفنجان: بكفّي'], 1]] },
];

export function makeQuests(w, S, P, folk, get) {
  const g = new T.Group(), free = [], st = P.sites, D = P.D.points; P.group.add(g); let now = null, left = [], aim = '';
  const y = (x, z) => S.foot(x + P.at.x, z + P.at.z) ?? P.land.foot(x, z), done = store(), person = (id) => folk.people.find((p) => p.id === id), board = (id) => { const b = folk.plates.find((q) => q.id === id); return [b.x, b.z]; };
  const fr = (c, a, b) => { const n = c.nx !== undefined ? [c.nx, c.nz] : [Math.sin(c.yaw), Math.cos(c.yaw)]; return [c.x + n[1] * a + n[0] * b, c.z - n[0] * a + n[1] * b]; }, on = (s, d = 0) => { const q = P.gorge, i = Math.max(0, q.S.findIndex((v) => v >= s)), [x, z] = q.line[i], [a, b] = q.dir[i]; return [x + b * d, z - a * d]; };
  const go = (at, r, text) => ({ k: 'go', at, r, text }), act = (at, label, text, o = {}) => ({ k: 'act', at, r: 2.2, label, text, ...o }), pic = (at, look, text, r = 9) => ({ k: 'act', photo: look, at, r, label: ['Take the picture', 'خذ الصورة'], text }), read = (id, text) => ({ k: 'board', id, at: board(id), text }), all = (text, list) => ({ k: 'all', text, list }), talk = (who, text, say) => ({ k: 'talk', who, text, say, at: [person(who).x, person(who).z] });

  /* ---------- small things that belong to one mission ---------- */
  const mat = (c, r = 0.9) => { const m = new T.MeshStandardMaterial({ color: c, roughness: r }); free.push(m); return m; }, put = (list, [x, z], turn = 0) => { const o = new T.Group(); for (const [geo, m] of list) { const q = new T.Mesh(geo, m); q.castShadow = q.receiveShadow = true; o.add(q); free.push(geo); } o.position.set(x, y(x, z), z); o.rotation.y = turn; o.visible = false; g.add(o); return o; };
  const pouch = (at) => put([[new T.SphereGeometry(0.11, 14, 10).scale(1, 0.8, 1).translate(0, 0.08, 0), mat('#7a2430')], [new T.CylinderGeometry(0.05, 0.035, 0.07, 12).translate(0, 0.18, 0), mat('#7a2430')], [new T.TorusGeometry(0.042, 0.009, 6, 16).rotateX(1.57).translate(0, 0.155, 0), mat('#d8b45a', 0.4)]], at);
  const pot = (at) => put([[new T.LatheGeometry([[0, 0], [0.1, 0], [0.12, 0.06], [0.07, 0.17], [0.045, 0.24], [0.08, 0.29], [0.02, 0.36], [0, 0.38]].map(([u, v]) => new T.Vector2(u, v)), 16), mat('#c79a45', 0.35)], [new T.ConeGeometry(0.03, 0.2, 8).rotateZ(-1.1).translate(0.15, 0.25, 0), mat('#c79a45', 0.35)], [new T.TorusGeometry(0.075, 0.013, 6, 14).translate(-0.11, 0.18, 0), mat('#c79a45', 0.35)]], at);
  const bucket = (at) => put([[new T.CylinderGeometry(0.15, 0.11, 0.25, 16, 1, true).translate(0, 0.13, 0), mat('#8d9499', 0.45)], [new T.CircleGeometry(0.135, 16).rotateX(-Math.PI / 2).translate(0, 0.2, 0), mat('#4d8798', 0.1)], [new T.TorusGeometry(0.15, 0.008, 5, 14, Math.PI).translate(0, 0.25, 0), mat('#555b60', 0.5)]], at);
  const cushions = (at) => put([0, 1, 2, 3].map((i) => [new T.BoxGeometry(0.62, 0.16, 0.62).translate(Math.cos(i * 1.57 + 0.78) * 0.75, 0.09, Math.sin(i * 1.57 + 0.78) * 0.75), mat(i % 2 ? '#8e1f24' : '#2f5f78')]), at);
  // a block with worn marks. It is nobody's real text: most of it is gone
  const stone = (at, seed, turn) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const k = c.getContext('2d'); let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; k.fillStyle = '#b98a6c'; k.fillRect(0, 0, 256, 128); for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(${90 + r() * 120},${60 + r() * 80},${40 + r() * 60},.12)`; k.fillRect(r() * 256, r() * 128, 2 + r() * 9, 1 + r() * 4); } k.lineCap = 'round'; for (let row = 0; row < 2; row++) for (let x = 22; x < 234; x += 11 + r() * 9) { const worn = r(); if (worn < 0.3) continue; k.strokeStyle = `rgba(62,34,24,${0.25 + worn * 0.5})`; k.lineWidth = 2.6; const h = 40 + row * 44; k.beginPath(); k.moveTo(x, h - 12 * r()); k.lineTo(x + (r() - 0.5) * 7, h + 12); if (r() < 0.5) k.quadraticCurveTo(x + 5, h + 16, x + 10, h + 8); if (r() < 0.35) k.arc(x + 3, h - 8, 4, 0, 4.5); k.stroke(); }
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const m = new T.MeshStandardMaterial({ map: tx, roughness: 1 }), plain = mat('#a97b5f', 1); free.push(tx, m); return put([[new T.BoxGeometry(1.15, 0.72, 0.5).translate(0, 0.3, 0), [plain, plain, plain, plain, m, plain]]], at, turn); };

  const plays = makePlays(w, S, P, { folk, low: w.low, get }), game = (id) => ({ k: 'play', id });

  /* ---------- what there is to do ---------- */
  const MAKE = P.name === 'jerash' ? {
    chariot: () => [act([st.hippo.x + 9.5, st.hippo.z + 56], ['Climb on the chariot', 'اركب العرباية'], ['Go in through the gates to the chariots', 'ادخل{|ي} من البوّابات عند العربايات'], { r: 5 }), game('chariot')], pipes: () => [act([st.echo.x, st.echo.z], ['Take the pipes', 'خذ القربة'], ['Stand on the round stone', 'اوقف{|ي} عالحجر المدوّر'], { r: 2.6 }), game('pipes')],
    raise: () => [act(st.cardo(212, -10.5).slice(0, 2), ['Start the crane', 'شغّل الونش'], ['Go to the crane', 'روح عند الونش'], { r: 3 }), game('raise')], mosaic: () => [go([st.floor.x, st.floor.z + 2], 6, ['Stand on the floor', 'اوقف{|ي} عالأرضية']), game('mosaic')],
    quiz: () => [read('jerash-plaza', ['Read the board on the plaza', 'اقرأ لوحة الساحة']), read('jerash-arch', ["Read the board at Hadrian's Arch", 'اقرأ لوحة قوس هادريان']), read('jerash-quake', ['Read the board on the street of columns', 'اقرأ لوحة شارع الأعمدة']), game('quiz')],
  } : P.name === 'aqaba' ? {
    boat: () => [act([st.tour.x, st.tour.z], ['Get in the boat', 'اركب القارب'], ['Walk down the pier to the yellow boat', 'امش{|ي} عالرصيف للقارب الأصفر'], { r: 4 }), game('boat')], fish: () => [act([st.pier.x0 - 1.5, st.pier.z], ['Take the rod', 'خذ الصنارة'], ['Go to the end of the pier', 'روح لآخر الرصيف'], { r: 3.4 }), game('fish')],
    snap: () => [go([st.edge(-400) - 4, -400], 10, ['Go into the water', 'انزل{|ي} عالمي']), game('snap')], tank: () => [go([st.edge(-430) - 4, -430], 12, ['Go into the water', 'انزل{|ي} عالمي']), game('tank')], spice: () => [game('spice')],
  } : P.name === 'sea' ? {
    sleep: () => [go([-4, 14], 9, ['Go down to the water', 'انزل{|ي} عالمي']), game('sleep')], mud: () => [act([st.mud.x + 2, st.mud.z + 0.9], ['Start', 'ابدأ'], ['Go to the mud pool', 'روح عند بركة الطين'], { r: 3 }), game('mud')], read: () => [go([3, -12], 8, ['Take the newspaper to the water', 'خذ الجريدة عالمي']), game('read')],
    salt: () => [go([21, -92], 9, ['Go to the salt shore', 'روح عند شط الملح']), game('salt')],
    poles: () => [...st.poles.map((p, i) => act([p.x - 1.1, p.z + 0.9], ['See how high the sea was', 'شوف{|ي} وين كان البحر'], [`Find the pole of ${p.year}`, `لاقِ{|ي} عامود ${p.year}`], { r: 2.6, f: () => { st.flood(p.h); const [x, z] = S.world(-60, p.z), a = Math.atan2(x - w.pos.x, z - w.pos.z); w.look(a, 0.2, 4.5); hud.toast(both(`${p.year}: the water stood here, about ${p.h} metres higher than now`, `${p.year}: المي كانت هون، أعلى من هلأ بحوالي ${p.h} متر`), 'good'); void i; } })), talk('rania', ['Go back to Rania', 'ارجع{|ي} لرانيا'], ['All of this was sea?', 'كل هاد كان بحر؟'])],
  } : P.name === 'petra' ? {
    path: () => [read('water', ['Read how the water came in', 'اقرأ كيف كانت المي تيجي']), go(fr(st.theatre, 0, 20), 8, ['Walk to the Theatre', 'امشِ{|ي} عالمدرّج']), go(fr(st.theatre, 0, -46), 4, ['Climb to the last row', 'اطلع{|ي} لآخر صف'])],
    siq: () => { const q = P.gorge, a = on(176); return [all(['Pictures of the Siq', 'صور السيق'], [pic(a, board('water'), ['the channel', 'القناة'], 7), pic(on(q.exit * 0.62), on(q.exit * 0.62 + 30), ['the narrow way', 'الممر الضيّق'], 7), pic(on(q.exit - 9), [-3, 0, 18], ['the first glimpse', 'أول لمحة'], 7)])]; },
    urn: () => [read('treasury', ['Read the board of the Treasury', 'اقرأ لوحة الخزنة']), pic(fr({ x: -3.07, z: 0, nx: 0.9346, nz: -0.3558 }, 0, 21), [-3, 0, 34], ['Take a picture of the urn on top', 'صوّر الجرة اللي فوق'], 6), talk('sultan', ['Tell Sultan why the urn is broken', 'احكِ لسلطان ليش الجرة مضروبة'], ['They were looking for gold', 'كانوا يدوّروا على ذهب'])],
    ring: () => { const a = P.animals?.list.find((q) => q[0] === 'donkey') ?? [0, ...on(P.gorge.exit + 240, 6)], at = [a[1] - 0.9, a[2] + 1.1], o = pouch(at); return [talk('nayef', ['Ask Abu Nayef about the rings', 'اسأل أبو نايف عن الخواتم'], ['Did you see the rings of Um Sanad?', 'شفت خواتم أم سند؟']), act(at, ['Pick up the bag', 'خذ الكيس'], ['Look by the donkeys', 'دوّر عند الحمير'], { prop: o, take: true }), talk('sanad', ['Bring the rings to Um Sanad', 'رجّع الخواتم لأم سند'], ['Here are your rings', 'تفضلي الخواتم'])]; },
    marco: () => [talk('marco', ['Look for Marco at the Monastery', 'دوّر على ماركو عند الدير'], ['Emma is looking for you', 'إيما بتدوّر عليك'])],
    wall: () => { const f = board('facades'); return [all(['Pictures for the wall', 'صور للحيط'], [pic(f, [...on(P.gorge.exit + 124, 30), 6], ['the Facades', 'الواجهات'], 14), pic(fr(st.theatre, 0, 24), [...fr(st.theatre, 0, -20), 8], ['the Theatre', 'المدرّج'], 12), pic(fr(st.urn, 0, 38), [st.urn.x, st.urn.z, 14], ['the Urn Tomb', 'قبر الجرة'], 14), pic([-800, -778], [...D.street1, 3], ['the street of columns', 'شارع الأعمدة'], 12), pic(fr(st.qasr, 0, 34), [st.qasr.x, st.qasr.z, 10], ['Qasr al-Bint', 'قصر البنت'], 14)])]; },
    write: () => { const L = [fr(st.corinth, -9, 12), fr(st.silk, 7, 11), fr(st.palace, -8, 16)], yaw = Math.atan2(st.silk.nx, st.silk.nz), o = L.map((a, i) => stone(a, 77 + i * 991, yaw + (i - 1) * 0.35)); return [all(['Stones with writing', 'حجار عليها كتابة'], L.map((a, i) => pic([a[0] + Math.sin(yaw) * 1.2, a[1] + Math.cos(yaw) * 1.2], [...a, 0.3], [`stone ${i + 1}`, `حجر ${i + 1}`], 2.6)).map((q, i) => ({ ...q, prop: o[i] }))), talk('hala', ['Show Hala the pictures', 'فرجِ{|ي} هالة الصور'], ['I found three', 'لقيت ثلاثة'])]; },
    tray: () => { const p = person('nayef'); return [act([p.x + Math.sin(p.home) * 2.3, p.z + Math.cos(p.home) * 2.3], ['Take the tray', 'خذ الصينية'], ['Take the tray from Abu Nayef', 'خذ الصينية من أبو نايف'], { r: 2 }), game('tray')]; },
    donkey: () => [game('donkey')],
    lunch: () => [talk('thamer', ['Take the lunch up to Abu Thamer', 'طلّع الغدا لأبو ثامر'], ['Lunch, from Khalaf', 'الغدا، من خلف'])],
  } : {
    race: () => { const o = P.parts.find((q) => q.cars)?.cars[0]; return [{ k: 'car', at: o ? [o.x - P.at.x, o.z - P.at.z] : [12, 272], text: ['Get in the jeep', 'اركب الجيب'] }, game('race')]; },
    camel: () => { const a = P.sites.tracks.find((q) => q.name === 'spring').P.at(-4); return [act([a[0], a[1]], ['Climb on the camel', 'اركب الجمل'], ['Go to the start of the race', 'روح عند بداية السباق'], { r: 6 }), game('camel')]; },
    zarb: () => { const a = fr(st.tents, 15, 8); return [act(a, ['Start cooking', 'ابدأ الطبخ'], ['Go to the zarb oven', 'روح عند فرن الزرب'], { r: 3 }), game('zarb')]; },
    trip: () => [read('spring', ["Read the board at Lawrence's Spring. A jeep helps", 'اقرأ لوحة عين لورنس. الجيب بساعد']), read('khazali', ['Read the board at Khazali canyon', 'اقرأ لوحة سيق الخزعلي']), read('stone', ['Read the board at the Little Bridge', 'اقرأ لوحة الجسر الصغير'])],
    drive: () => { const c = () => P.parts.find((q) => q.cars)?.cars[0], o = c(); return [{ k: 'car', at: o ? [o.x - P.at.x, o.z - P.at.z] : [12, 272], text: ['Get in the jeep', 'اركب الجيب'] }, { k: 'park', at: fr(st.domes, 0, 24), r: 22, text: ['Drive to the blue domes', 'سوق عالقبب الزرقا'] }]; },
    water: () => { const a = fr(st.spring, 1, 2.6), b = P.animals?.list.find((q) => q[0] === 'camel' && Math.hypot(q[1] - st.spring.x, q[2] - st.spring.z) < 30) ?? [0, ...fr(st.spring, -8, 9)], o = bucket(a), to = [b[1] + Math.cos(b[3] ?? 0) * 2.1, b[2] - Math.sin(b[3] ?? 0) * 2.1], e = bucket(to); return [act(a, ['Fill the bucket', 'عبّي السطل'], ['Fill the bucket at the spring', 'عبّي السطل من العين'], { prop: o, take: true }), act(to, ['Put it down for the camel', 'حطّه للجمل'], ['Carry it to the camels', 'ودّي السطل للجمال'], { give: e }), talk('mutlaq', ['Go back to Mutlaq', 'ارجع لمطلق'], ['They drank it all', 'شربوه كله'])]; },
    pour: () => { const a = fr(st.tents, 0.9, -1.6), o = pot(a); return [act(a, ['Take the coffee pot', 'خذ الدلّة'], ['Get the coffee pot from the fire', 'هات الدلّة من عند النار'], { prop: o, take: true }), { k: 'pour', who: 'awwad', text: ['Pour for Sheikh Awwad', 'صبّ للشيخ عواد'], say: ['Here is the coffee', 'تفضلوا القهوة'], at: [person('awwad').x, person('awwad').z] }]; },
    draw: () => [all(['Drawings in the canyon', 'رسومات بالوادي'], st.drawings.map((a, i) => act(a, ['Look closely', 'اتطلّع من قريب'], [`drawing ${i + 1}`, `الرسمة ${i + 1}`], { r: 2.6 }))), talk('rashid', ['Tell Rashid', 'احكِ لراشد'], ['I saw all three', 'شفت الثلاثة'])],
    riddle: () => [{ ...go([st.arches.little.x, st.arches.little.z], 16, ['Find the small bridge. No map this time', 'لاقِ{|ي} الجسر الصغير. بلا خريطة هالمرة']), blind: true }],
    guests: () => { const a = fr(st.domes, 0, 12), L = [fr(st.domes, -9, 9), fr(st.domes, 9, 9)], T_ = fr(st.domes, 2.4, 13.5), c = L.map(cushions), o = pot(T_); return [all(['Get the camp ready', 'جهّز المخيم'], [act(a, ['Light the fire', 'ولّع النار'], ['the fire', 'النار'], { f: () => (st.lit = true), r: 2.8 }), act(L[0], ['Lay the cushions', 'افرش'], ['cushions', 'الفرشات'], { give: c[0], r: 2.6 }), act(L[1], ['Lay the cushions', 'افرش'], ['more cushions', 'كمان فرشات'], { give: c[1], r: 2.6 }), act(T_, ['Put the tea on', 'حطّ الشاي'], ['tea', 'الشاي'], { give: o, r: 2.6 })]), talk('lamees', ['Call Lamees', 'نادِ{|ي} لميس'], ['Everything is ready', 'كل شي جاهز'])]; },
    night: () => [{ k: 'sleep' }, go(fr(st.domes, -26, 52), 7, ['Go out on the sand and watch the sun', 'اطلع عالرمل واتفرّج عالشمس'])],
    mum: () => { const A = st.arches; return [all(['Pictures for a mum', 'صور لأم'], [pic(A.fruth.view, [A.fruth.x, A.fruth.z, 10], ['Um Fruth', 'أم فروث'], 20), pic(A.little.view, [A.little.x, A.little.z, 4], ['the Little Bridge', 'الجسر الصغير'], 16), pic([6480, 11290], [A.burdah.x, A.burdah.z, 20], ['the Burdah arch', 'جسر بردة'], 60)])]; },
  };

  /* ---------- one mission at a time ---------- */
  const line = (who, id) => folk.line(who, `q-${id}`), W = ([x, z]) => S.world(x, z), step = () => now?.steps[now.i], changed = () => S.listed?.();
  const show = (s, on) => { if (s?.prop) s.prop.visible = on; for (const q of s?.list ?? []) show(q, on); };
  function stop(quiet) { if (!now) return; for (const s of now.steps) { show(s, false); } const q = now; now = null; plays.stop(); aim = ''; hud.action('southquest', null); desk.free('south'); if (!quiet) { S.travel.again(); hud.toast(both(`Stopped: ${q.q.name[0]}`, `وقّفت: ${q.q.name[1]}`)); } changed(); }
  function begin(id) { const q = QUESTS.find((e) => e.id === id); if (!q || q.place !== P.name) return false; desk.take('south', () => stop(true)); if (now) stop(true); desk.take('south', () => stop(true)); now = { q, i: 0, steps: MAKE[id]() }; enter(); changed(); return true; }
  function enter() { const s = step(); if (!s) return finish(); left = s.list ? s.list.slice() : []; show(s, true); aim = ''; if (s.k === 'play') return play(s); if (s.k === 'sleep') { const c = w.alive?.clock; hud.goal(t(now.q.name), both('Sleep well', 'نوم الهنا')); setTimeout(() => { if (step() !== s) return; if (c && !c.stopped) c.to(5.9); hud.toast(both('Before sunrise', 'قبل الشروق'), 'good'); next(); }, 1600); return; } goal(); }
  // a game that you can lose. Then the one who sent you says something, and you try again from the step before
  const tell = (a, phone) => { const who = person(a.who.replace('so-', '')), n = who.def.name; voice.line(a, a.who); hud.toast(phone ? both(`${n[0].split(',')[0]}, on the phone: ${a.en}`, `${n[1].split('،')[0]} عالتلفون: ${a.ar}`) : both(`${n[0].split(',')[0]}: ${a.en}`, `${n[1].split('،')[0]}: ${a.ar}`), 'good'); };
  function play(s) {
    const q = now, far = q.q.end === 'phone', id = `${q.q.line}-no`; hud.goal(t(q.q.name), t(['Get ready', 'جهّز{|ي} حالك']));
    plays.start(s.id, { done: () => now === q && next(), lost: (why) => { if (now !== q) return; if (why) hud.toast(why, 'bad'); const a = !why && folk.line(q.q.by, `q-${id}`); if (a) setTimeout(() => tell(a, far), 300); q.i = Math.max(0, q.i - 1); enter(); } });
  }
  function goal() {
    const s = step(); if (s?.k === 'play') { const q = plays.game; if (!q) return; const text = q.text(), [x, z] = q.at(), key = `${text}|${Math.round(x / (q.goal ?? 0.5))},${Math.round(z / (q.goal ?? 0.5))}`; if (key !== aim) { aim = key; hud.goal(t(now.q.name), text, W([x, z])); } return; }
    if (!s || s.k === 'sleep') return; let at = s.at, text = t(s.text);
    if (s.list) { const [x, z] = S.local(w.pos.x, w.pos.z); left.sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - z) - Math.hypot(b.at[0] - x, b.at[1] - z)); const b = left[0]; if (now.near && left.includes(now.near) && Math.hypot(now.near.at[0] - x, now.near.at[1] - z) < Math.hypot(b.at[0] - x, b.at[1] - z) + 25) { left.splice(left.indexOf(now.near), 1); left.unshift(now.near); } now.near = left[0]; at = left[0].at; text = `${text}: ${t(left[0].text)}. ${s.list.length - left.length} / ${s.list.length}`; }
    const key = `${text}|${at}`; if (key === aim) return; aim = key; hud.goal(t(now.q.name), text, s.blind ? null : W(at));
  }
  function next() { const s = step(); if (s) for (const q of [s, ...(s.list ?? [])]) if (q.prop && q.take) q.prop.visible = false; now.i++; enter(); }
  function tick_(q) { const s = step(); if (q.f) q.f(); if (q.give) q.give.visible = true; if (s.list) { left = left.filter((e) => e !== q); if (q.prop && q.take) q.prop.visible = false; if (left.length) { aim = ''; goal(); return; } } next(); }
  function finish() {
    const q = now.q, first = !done[q.id]; for (const s of now.steps) for (const e of [s, ...(s.list ?? [])]) if (e.prop && q.id !== 'guests') e.prop.visible = false; now = null; aim = ''; done[q.id] = 1; try { localStorage.ammanSouth = JSON.stringify(done); } catch {} desk.free('south'); hud.action('southquest', null); S.travel.again();
    if (q.jd && first) wallet.earn(q.jd); if (first) w.honour?.(q.wasta ?? 2); if (q.gift && first) bag.add(q.gift); const n = QUESTS.filter((e) => done[e.id]).length;
    hud.banner(both('Mission passed', 'نجحت بالمهمة'), [t(q.name), ...(first && q.jd ? [both(`+${q.jd} JD`, `+${q.jd} دينار`)] : []), ...(first && q.gift ? [both('A silver ring is in your bag', 'خاتم فضة بشنطتك')] : []), both(`Outside Amman: ${n} of ${QUESTS.length}`, `خارج عمّان: ${n} من ${QUESTS.length}`)]);
    if (q.end) { const a = line(q.last ?? q.by, `${q.line}-done`); setTimeout(() => tell(a, q.end === 'phone'), 1200); } changed();
  }

  /* ---------- pictures ---------- */
  let flash = null;
  function snap(q) { const [x, z, h = 2] = q.photo, [u, v] = W([x, z]), d = Math.hypot(u - w.pos.x, v - w.pos.z), f = Math.atan2(u - w.pos.x, v - w.pos.z), up = P.land.foot(x, z) + h - (w.pos.y + 1.6); w.place(w.pos.x, w.pos.z, f); w.look(f, Math.max(-0.55, Math.min(0.3, -Math.atan2(up, d) * 0.8)), 2.6); flash ??= Object.assign(document.body.appendChild(document.createElement('div')), { id: 'flash' }); flash.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;z-index:40;opacity:.85;transition:opacity .55s'; setTimeout(() => (flash.style.opacity = 0), 60); hud.toast(both('Picture taken', 'انصوّرت'), 'good'); }

  return {
    get on() { return now?.q.id ?? null; }, get play() { return plays.game; }, get step() { const s = step(); return s ? { ...s, left } : null; }, begin, stop, done: (id) => !!done[id],
    // what a person says more: an offer, or the step that waits for them
    answers(p, { say, speak, menu, end }) {
      const s = step(), out = [];
      if (s && (s.k === 'talk' || s.k === 'pour') && s.who === p.id) out.push(say(p, ...s.say, () => { if (s.k === 'pour') return pour(p, 0, { say, speak, menu, end }, s); const q = now.q, lastOne = now.i === now.steps.length - 1, id = q.id === 'marco' ? 'marco-found' : q.id === 'ring' && p.id === 'nayef' ? 'ring-clue' : `${q.line}-done`, l = line(p.id, id); next(); speak(p, l, [say(p, lastOne ? 'You are welcome' : 'Thank you', lastOne ? 'ولا يهمك' : 'شكراً', () => end(p))]); }));
      if (!now && (!desk.who || desk.who === 'south')) { const q = QUESTS.find((e) => e.place === P.name && e.by === p.id && !done[e.id]); if (q) out.push(say(p, p.def.chat ? 'What is wrong?' : 'Can I help you with something?', p.def.chat ? 'شو في؟' : 'بقدر أساعد بإشي؟', () => speak(p, line(p.id, q.line), [say(p, 'Yes, I will do it', 'آه، بعملها', () => { end(p); begin(q.id); }), say(p, 'Not now', 'مش هلأ', () => end(p))]))); }
      return out;
    },
    saw(id) { const s = step(); if (s?.k === 'board' && s.id === id) next(); },
    // the thing to do right here, for the one prompt there is
    near(x, z) { const s = step(); if (!s) return null; if (s.k === 'play') return { none: true }; const l = (s.list ? left : [s]).filter((q) => q.k === 'act' && Math.hypot(q.at[0] - x, q.at[1] - z) < q.r); if (!l.length || w.ride) return null; const q = l[0]; return { d: -1, label: t(q.label), press: () => { if (q.photo) snap(q); tick_(q); } }; },
    update(x, z, dt) { const s = step(); if (!s) return; if (desk.who !== 'south') { stop(true); return; } if (s.k === 'play') { plays.update(x, z, dt); if (step() === s) goal(); return; } if (s.list) goal(); const d = s.at ? Math.hypot(s.at[0] - x, s.at[1] - z) : 1e9; if (s.k === 'go' && d < s.r) next(); else if (s.k === 'car' && w.ride) next(); else if (s.k === 'park' && w.ride && d < s.r) next(); },
    free() { if (now) stop(true); plays.free(); for (const o of free) o.dispose(); g.removeFromParent(); },
  };
  function pour(p, i, F, s) { const q = COFFEE[i]; F.speak(p, { ...line('awwad', 'pour'), ar: q.q[1], en: q.q[0], silent: true }, q.a.map(([a, ok]) => F.say(p, ...a, () => { if (!ok) { F.speak(p, line('awwad', 'pour-no'), [F.say(p, 'Again', 'كمان مرة', () => pour(p, i, F, s))]); return; } if (i < 2) return pour(p, i + 1, F, s); const l = line('awwad', 'pour-done'); next(); F.speak(p, l, [F.say(p, 'God keep you', 'الله يخليكم', () => F.end(p))]); }))); }
}

// the list in the menu: it can start each of them, from wherever you are
export function listQuests(S, w) {
  for (const q of QUESTS) { lang.learn(...q.name); lang.learn(...q.note); }
  const list = () => { const done = store(), on = S.place?.quests?.on; hud.missions([...(on ? [{ title: 'Stop this mission', note: QUESTS.find((q) => q.id === on).name[0], start: () => S.place?.quests?.stop() }] : []), ...QUESTS.map((q) => ({ title: q.name[0], note: q.note[0], result: done[q.id] ? 'Done' : '', start: async () => { if (S.name !== q.place || S.place?.quests?.on) { S.place?.quests?.stop(true); } await S.travel.go(q.place, q.from); S.place?.quests?.begin(q.id); } }))], 'south'); };
  S.listed = list; list(); void w;
}
