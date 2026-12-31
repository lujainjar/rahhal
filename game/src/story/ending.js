// The last chapter: the tea room, who the boss really is, and the house. Words: content/story-lines.json, end-*
import { hud } from '../ui/hud.js';
import { desk } from '../game/desk.js';
import { story } from './state.js';

const HOUSE = [-62, 78]; // Abu Saleem's house, up the street from Um Khaled
let view = null, hooked = false;
export async function ending(w, after) {
  if (!hooked) { hooked = true; w.pose.push(() => view?.()); }
  const kit = w.gang.kit, title = 'The empty chair'; hud.unbanner(); desk.take('ending', () => kit.stop()); w.calm = true;
  const r = await kit.run({ id: 'ending', title, run: async (k) => {
    const room = k.room, cast = w.gang.cast, dark = document.getElementById('dark'); k.own(() => { if (view) { view = null; w.fly(false); } for (const c of Object.values(cast)) c.hide = false; dark.className = ''; dark.textContent = ''; w.gang.alone = false; });
    w.gang.alone = true; // the men are out: src/missions/index.js
    w.setTime('gold'); await k.go(room.door, 'Go to the tea room. Alone', { r: 2.6, foot: true });
    const [x, z] = room.out(-0.55, -4.75), her = await k.npc('um-khaled', x, z, room.room.yaw, { title: '5', hp: 9999, max: 9999 });
    k.goal('Go in', [x, z]); await k.until(() => w.rooms.at(w.pos.x, w.pos.z) === 'hideout' && k.far([her.x, her.z]) < 2.9); k.show(null); hud.goal(title, '');
    { // the two of you and the table, from the side
      const [cx, cz] = room.out(2.1, -2.7), [lx, lz] = room.out(-0.45, -4.1), y = room.floor; view = () => { w.me.visible = true; w.cam.position.set(cx, y + 1.62, cz); w.cam.lookAt(lx, y + 1.12, lz); }; w.fly(true);
    }
    her.title = 'Um Khaled'; await k.talk('end-me', ['Um Khaled?!', 'I knew it. "Did you eat?"'], her); await k.talk('end-five', ['A tea gang'], her); await k.talk('end-chair', ['The cats?'], her); await k.talk('end-test', ['It was all you?', 'The plate was the hardest'], her); await k.talk('end-key', ['Thank you, auntie', 'Four minutes!'], her); view = null; w.fly(false); hud.toast("You have the key of Abu Saleem's house", 'good');
    const door = k.pave(...HOUSE), laith = await k.npc('abu-laith', ...k.free(door[0] + 1.8, door[1] + 0.8), 0, { hp: 9999, max: 9999 }); laith.base = laith.rest = laith.acts.wave ? 'wave' : 'idle';
    await k.go(door, "Go to your grandfather's house", { r: 2.4, foot: true }); laith.rest = 'idle'; await k.talk('end-laith', ['Goodbye, Abu Laith', 'Is that on the meter?'], laith); hud.goal(title, '');
    const f = w.face, t = k.t; await k.until(() => { const q = Math.min(1, (k.t - t) / 7), e = q * q * (3 - 2 * q); w.look(f + 2.6 * e, 0.1 + 0.4 * e, 3.4 + 26 * e); return q >= 1; });
    dark.className = 'on words'; dark.textContent = 'Five glasses. No empty chair.'; await k.wait(3.6); w.zoomTo(3.6);
  } });
  w.calm = false; desk.free('ending'); if (r.how !== 'done') { hud.goal('Rainbow Street', 'The tea is still ready. Look in the app'); return; }
  after(); const S = story.state; w.respect = Math.max(w.respect ?? 0, 10);
  hud.goal('Rainbow Street', 'You live here now'); hud.banner('You live like a local', ['The house on Rainbow Street is yours', S.from ? `${S.from} is far away now` : '', 'The city is open: jobs, cars, races, shops'], [['Keep walking', hud.unbanner]]);
}
