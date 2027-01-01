// Behind the doors: the manager and his tea, and the archive, where four boxes carry the name of your grandfather. How the rooms look: look.js.
import { hud } from '../ui/hud.js';
import { story } from '../story/state.js';
import { ROOMS, BOXES, ABED, BOSS, YAW, toWorld, stand } from './plan.js';
import { picture, DOC } from './docs.js';
import { W } from './words.js';

const $ = (i) => document.getElementById(i);
export function makeRooms(X) {
  const { w, cv, fx, tell } = X, who = {}; let from = null, knocked = -1, going = false; const S = story.state, file = () => (S.file ??= {}), found = () => [1, 2, 3, 4].filter((n) => file()[n]).length;
  async function door(f) { if (going) return; going = true; X.busy = true; const d = $('dark'); d.className = 'on'; fx.door(); try { await X.wait(0.55); await f(); await X.wait(0.15); } finally { d.className = ''; going = false; X.busy = false; } }
  async function people(id) {
    const room = cv.openRooms(); if (who[id]) return;
    const [m, p, o] = id === 'manager' ? ['faris-cashier', BOSS, { shirt: '#2b3240', pants: '#1f242c', title: 'The manager' }] : ['abu-mahmoud-vegetables', ABED, { shirt: '#6b5a44', pants: '#3a3a3e', title: 'Abu Al-Abed' }];
    const q = (who[id] = await X.folk.add(m, { ...o, a: p.a, b: p.b, seat: { a: p.a, b: p.b, h: 0.46 }, room })); q.yaw = 0; stand(q);
  }
  const enter = (id) => door(async () => { from = [w.pos.x, w.pos.z]; await people(id); const [a, b] = ROOMS[id].in, [x, z] = toWorld(a, b); w.place(x, z, YAW + Math.PI); w.look(YAW + Math.PI + (id === 'archive' ? 0.25 : 0.55), 0.16, 2.8); X.geo.civil.step(x, X.geo.civil.Y, z); if (id === 'archive') goal(); });
  const leave = () => door(async () => { const [x, z] = from ?? toWorld(-17.6, -16.5); w.place(x, z, YAW + Math.PI / 2); w.look(YAW + Math.PI / 2, 0.12, 3.2); X.geo.civil.step(x, X.geo.civil.Y, z); if (!X.ticket) hud.goal('Rainbow Street', 'Pick a mission'); });
  const goal = () => { const n = found(), next = BOXES.findIndex((_, i) => !file()[i + 1]); hud.goal('The archive', next < 0 ? 'You found everything about your grandfather' : `${n}/4 boxes of Abu Saleem. The next one: shelf ${BOXES[next].n}, ${BOXES[next].b < -41.8 ? 'at the back' : 'at the front'}`); };

  /* ---------- the manager ---------- */
  function boss() {
    const him = who.manager, tea = w.shops?.held?.item?.en === 'Tea with mint', T = X.ticket, l = [];
    if (T && !T.called) l.push(['Um Khaled sent me. The line is long', 'أم خالد بعتتني. والدور طويل', () => wasta()]);
    if (!S.archive) l.push(tea ? ['This tea is for you', 'هالشاي إلك', () => { w.shops.carry(null); S.archive = 1; story.save(); fx.good(); tell(him, 'mgr-tea', [['Thank you', 'شكراً']]); hud.toast('You have the key to the archive', 'good'); }] : ['I need the key to the archive', 'بدي مفتاح الأرشيف', () => tell(him, 'mgr-key', [['With mint?', 'بنعنع؟']])]);
    l.push(['I only came to say hello', 'بس إجيت أسلّم']); tell(him, 'mgr-hi', l);
  }
  // skip the line: it works when enough people know your name, and everybody in the hall sees it
  function wasta() {
    const him = who.manager; if ((w.wasta?.() ?? 0) < 8) return tell(him, 'mgr-no', [['I will wait', 'بستنّى']]);
    tell(him, 'mgr-yes', [['Thank you', 'شكراً', async () => { const T = X.ticket; if (T) { T.before = 0; T.called = true; T.skipped = true; X.show(); } await leave(); await X.wait(0.8); X.mutter('A man', 'wasta-1'); for (const p of X.folk.list) if (!p.seat && !p.way.length) p.says = 2.5; await X.wait(1.9); X.mutter('A woman', 'wasta-2'); w.honour?.(-2); }]]);
  }

  /* ---------- the archive ---------- */
  function paper(n) { const i = document.createElement('img'); i.alt = DOC['file' + n]; i.id = 'civilPaper'; i.style.cssText = 'position:fixed;left:50%;top:9vh;transform:translateX(-50%) rotate(-1deg);width:min(560px,88vw);max-height:50vh;object-fit:contain;border-radius:6px;z-index:6;filter:drop-shadow(0 12px 30px #000a);pointer-events:none'; picture('file' + n, {}).then((s) => { i.src = s; }); document.body.append(i); return () => i.remove(); }
  function look(n) {
    const first = !file()[n], off = paper(n); fx.paper(); file()[n] = 1; story.save();
    tell(null, 'abed-' + n, [[['Who was she?', 'مين كانت؟'], ['Um Khaled did not change', 'أم خالد ما تغيّرت'], ['It was him', 'كان هو'], ['He waited', 'كان يستنّى']][n - 1].concat(() => { off(); goal(); if (first) hud.toast(`New on your phone: ${DOC['file' + n]}`, 'good'); if (found() === 4 && !S.fileDone) { S.fileDone = 1; story.save(); setTimeout(() => { tell(who.archive, 'abed-end', [['Thank you, uncle', 'شكراً يا عمّي']], 'Abu Al-Abed'); fx.good(); w.honour?.(3); }, 700); } })], 'Abu Al-Abed');
  }
  return {
    enter, leave, who, get found() { return found(); },
    // the doors in the hall
    knock(id) { if (id === 'manager') { if (knocked === X.visits()) return enter('manager'); knocked = X.visits(); return X.mutter('Behind the door', 'door-manager'); } return S.archive ? enter('archive') : X.mutter('Behind the door', 'door-archive'); },
    label: (id) => (id === 'manager' ? (knocked === X.visits() ? 'Go in anyway' : 'Knock at the door') : S.archive ? 'Open the archive' : 'Knock at the door'),
    near(room, a, b) {
      const d = (p, q) => Math.hypot(p - a, q - b), [x, z] = ROOMS[room].in; if (d(x, z + 0.4) < 1.15) return { label: 'Back to the hall', press: leave };
      if (room === 'manager') return d(BOSS.a, BOSS.b + 2.1) < 1.8 || d(BOSS.a, BOSS.b) < 1.8 ? { label: 'Talk to the manager', press: boss } : null;
      if (d(ABED.a, ABED.b + 1.9) < 1.5 || d(ABED.a, ABED.b) < 1.5) return { label: 'Talk to Abu Al-Abed', press: () => tell(who.archive, 'abed-hi', [['I am looking for Abu Saleem', 'بدوّر على أبو سليم', goal]]) };
      const i = BOXES.findIndex((q) => d(...q.stand) < 1.05); return i >= 0 ? { label: file()[i + 1] ? 'Look at it again' : 'Open the box: Abu Saleem', press: () => look(i + 1) } : null;
    },
  };
}
