// The first five minutes of the game: "Be Um Khaled's guest". It starts by itself for a new player.
//   Um Khaled calls -> Raneem says what to do -> you drive Abu Laith's taxi down Rainbow Street without spilling his coffee
//   -> you fight Rima over who pays -> lunch (cover the plate, shake the cup) -> the long goodbye -> the score.
// story below reads from top to bottom; k is explained in src/missions/kit.js. Words: content/opening-lines.json.
// Nothing in it can be lost: a mistake costs points, and people laugh at you. The police stay away (w.calm).
import * as T from 'three';
import { hud } from '../ui/hud.js';
import { hero } from '../ui/hero.js';
import { desk } from '../game/desk.js';
import { voice } from '../game/voice.js';
import { wallet } from '../game/wallet.js';
import { lights } from '../shops/kit.js';
import { meal } from '../shops/meals.js';
import { bones, reach, dir } from '../shops/body.js';
import { into, out } from '../city/rooms.js';
import { sit } from '../drive/hero.js';
import { card } from './card.js';
import { obstacles } from './drive.js';
import { roomLook } from '../missions/look.js';
import { MORE, sayLine } from '../story/more.js';
import { inbox } from '../story/inbox.js';
import { makeStory } from '../story/index.js';
import { story as saved, step } from '../story/state.js';
import { safe } from '../game/safe.js';

const START = [-388, -62], TOWN = 1.1, FLAT = 5, BOX = 4; // the First Circle end of Rainbow Street; the way down it; dinars
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = (i) => document.getElementById(i), touch = matchMedia('(pointer:coarse)').matches;
const V = new T.Vector3(), W = new T.Vector3();

export function makeOpening(w, shops, game) {
  let on = false, at = null, hand = null, view = null; // at: the shop whose owner is busy with the story; hand(dt): what arms do now
  w.tick.push((dt) => hand?.owner?.(dt)); w.pose.push((me, dt) => { hand?.me?.(me, dt); view?.(dt); me.visible ||= !!view; });

  let fresh = false; const arrival = makeStory(w, { list: () => game.list(), after: () => { fresh = true; begin(); } }); // the airport and the way into the city, before this

  /* ---------- small things ---------- */
  const beep = (list, vol = 0.05) => { const S = w.sound, C = S?.context; if (!C || !S.on) return; for (const [f, t, d] of list) { const o = C.createOscillator(), g = C.createGain(), n = C.currentTime + t; o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, n + d); o.connect(g); g.connect(S.out ?? C.destination); o.start(n); o.stop(n + d + 0.05); } };
  const ring = () => beep([[1318, 0, 0.14], [1568, 0.14, 0.14], [1318, 0.28, 0.14], [1568, 0.42, 0.3]]), tap = () => beep([[520, 0, 0.07]], 0.04), bad = () => beep([[196, 0, 0.25]], 0.06), good = () => beep([[784, 0, 0.16], [1175, 0.1, 0.3]]);

  async function story(k) {
    const S = { points: 0, spill: 0, fare: 0, bill: true, cups: 0, spoons: 0, t: performance.now(), ...saved.state.open?.S }, { until, goal, wait } = k, give = (n) => { S.points = Math.max(0, S.points + n); if (n) hud.toast(`${n > 0 ? '+' : '−'}${Math.abs(n)} respect`, n > 0 ? 'good' : 'bad'); };
    const tell = async (shop, id, answers, turn = 0.5) => { const o = shops.get(shop).owner, f = Math.atan2(o[0] - w.pos.x, o[1] - w.pos.z); if (!w.hold) { w.place(w.pos.x, w.pos.z, f); roomLook(w, f, turn, 2.5, o); } return k.talk(id, answers); };
    k.own(() => { at = hand = null; w.calm = false; shops.carry(null); shops.stay = false; if (view) { view = null; w.fly(false); } document.body.classList.remove('attable'); if (shops.seated) shops.getUp(); hud.action('open', null); hud.action('open2', null); for (const b of ['full', 'spoon', 'cup', 'fare', 'bill']) hud.bar(b, null); const d = $('dark'); d.className = ''; d.textContent = ''; });
    w.calm = true; S.t = performance.now();
    // the page closed in the middle: go on at that part. Cut off there twice: the next one
    let part = saved.state.open?.step ?? 0; if ((safe.killed || safe.go) && part < 3 && safe.next('lunch ' + part) > 2) part++; const reach_ = (n) => step({ open: { step: n, S: { points: S.points, spill: S.spill, fare: S.fare, bill: S.bill } } }); reach_(part);
    const bakery = shops.get('bakery'); if (part >= 2) { const to = (part === 2 ? bakery : shops.get('home')).door; await k.load(...to); w.setTime('day'); if (w.intro) { w.intro = 0; document.body.classList.remove('intro'); } const put = async () => { if (w.flying) w.setFly(false); if (k.inCar()) await w.drive.leave(); const p = k.pave(...to); await w.go(...p, Math.atan2(to[0] - p[0], to[1] - p[1])); }; await k.dark(put); fresh = false; await until(() => document.body.classList.contains('ready')); }

    if (part < 2) {
    /* ---------- 1. the phone rings ---------- */
    await k.load(...START); w.setTime('day');
    const me = k.pave(...START), ahead = (d, side = 0) => w.city.push(me[0] + Math.sin(TOWN) * d + Math.cos(TOWN) * side, me[1] + Math.cos(TOWN) * d - Math.sin(TOWN) * side, 0.4);
    const go = async () => { if (w.flying) w.setFly(false); if (k.inCar()) await w.drive.leave(); await w.go(...me, TOWN); };
    if (w.intro) await go(); else if (fresh) { await go(); $('dark').textContent = ''; $('dark').className = ''; } else await k.dark(go); const came = fresh; fresh = false;
    const raneem = await k.npc('raneem-lite', ...k.free(...ahead(8, -1.5)), TOWN + Math.PI, { title: 'Raneem', hp: 9999, max: 9999 });
    const park = k.lot(...ahead(22)); if (Math.cos(park.yaw - TOWN) < 0) park.yaw += Math.PI;
    const taxi = await k.car('taxi', park, '#f0c22e'), side = (o, l, f = 0) => [o.x + Math.cos(o.yaw) * l + Math.sin(o.yaw) * f, o.z - Math.sin(o.yaw) * l + Math.cos(o.yaw) * f];
    const abu = await k.npc('abu-laith', ...w.city.push(...side(taxi, -(taxi.hw + 0.7), 0.6), 0.35), TOWN + Math.PI, { hp: 9999, max: 9999 }); taxi.free = false; // not before he says so
    goal(''); await until(() => !w.intro && document.body.classList.contains('ready')); await wait(0.8);
    if (part < 1) {
    let up = false, next = 0; goal('Your phone is ringing'); hud.action('open', { key: 'KeyE', label: 'Answer: Um Khaled', press: () => (up = true) });
    await until(() => { if (k.t > next) { next = k.t + 1.7; ring(); navigator.vibrate?.(120); } return up; }); hud.action('open', null);
    await k.talk('open-call', ["I'm on the way!", 'I just woke up', 'Who is this?']);
    await k.talk('open-nothing', ['Nothing. I promise']);

    /* ---------- 2. Raneem knows how it works ---------- */
    raneem.base = raneem.rest = 'wave'; await k.go([raneem.x, raneem.z], touch ? 'Raneem is waving. Walk to her' : 'Raneem is waving. Walk to her with W A S D', { r: 2.6 }); raneem.rest = 'idle';
    await k.talk('open-sweets', ['But she said nothing!'], raneem); await k.talk('open-cup', ['Shake the cup. Got it'], raneem); await k.talk('open-taxi', ['The meter!'], raneem); reach_(1); raneem.go(ahead(9.5, -2.6)); }

    /* ---------- 3. Abu Laith's taxi: you drive, he holds the coffee ---------- */
    await k.go([abu.x, abu.z], 'Go to Abu Laith, by the yellow taxi', { r: 2.6 });
    if (came) await k.talk('open-fixed', ['A coat hanger?'], abu);
    const ask = await k.talk('abu-laith-get-in-dont-you-worry', ['The meter, please', 'How much do you want?', 'Thank you! (get in)'], abu), meter = ask === 0;
    if (meter) { await k.talk('abu-laith-the-meter-who-taught-you', ['Everybody knows'], abu); give(3); } else if (ask === 1) await k.talk('open-five', ['Five?!'], abu);
    if (await k.talk('open-you-drive', ['Me?', 'And I still pay you?'], abu)) await k.talk('open-still-pay', ['Fine, fine'], abu);
    taxi.free = true; await k.enter(taxi, touch ? 'Get in the taxi' : 'Get in the taxi with G'); raneem.go(ahead(-14));
    { // he sits next to you with his cup
      const cup = meal('togo', '#24120a', lights()); w.scene.add(cup.group); k.own(() => { cup.group.removeFromParent(); cup.free(); }); abu.held = abu.seated = true; let old = 1;
      abu.after = () => {
        const g = w.drive.hero.model; abu.hide = w.drive.hero.car !== taxi || !g; cup.group.visible = !abu.hide; if (abu.hide) { [abu.x, abu.z] = [taxi.x, taxi.z]; return; }
        const s = g.info.seat, p = g.steer.position, j = 0.012 * Math.sin(k.t * 9) * Math.min(1, taxi.v / 8); [abu.x, abu.z] = [taxi.x, taxi.z];
        abu.root.position.set(taxi.x, taxi.y, taxi.z); sit(abu.root, { ...g, info: { seat: [-s[0], s[1], s[2]] }, steer: { position: V.set(-p.x, p.y + 0.02 + j, p.z - 0.1) } }, null, 1, 0.055);
        g.body.localToWorld(cup.group.position.set(-p.x, p.y - 0.03 + j, p.z - 0.13)); g.body.getWorldQuaternion(cup.group.quaternion); const left = 1 - S.spill / 100; if (left !== old) cup.left(old = left);
      };
    }
    const stop = await k.streetAt(...bakery.door); let way = null, cried = -9, last = -9, spills = 0, still = 0, told = {}, honk = 0, paid = 0.39;
    const once = (id, who = abu) => { if (!told[id]) { told[id] = 1; k.shout(id, who); } };
    const spill = (n) => { if (k.t - last < 1) return; last = k.t; if (S.spill >= 100) return; S.spill = Math.min(100, S.spill + n); spills++; bad(); if (S.spill >= 100) hud.toast('The cup is empty', 'bad'); else if (k.t - cried > 5) { cried = k.t; k.shout(spills % 2 ? 'open-spill' : 'open-spill-2', abu); } };
    const unhook = k.own(w.drive.on((what, o, v) => { if (what === 'crash' && o === taxi) spill(clamp(8 + v * 2.2, 10, 40)); else if (what === 'person') spill(25); })), t0 = k.t; let v0 = 0;
    way = await obstacles(w, k, { taxi, spill, abu, sound: (n) => w.drive.snd?.thud?.(taxi.x, taxi.y, taxi.z) ?? beep([[70, 0, 0.16]], 0.12 * n) });
    const far0 = 380, drive = k.rule((dt) => {
      if (k.inCar() !== taxi) return null; way.step(dt); if (taxi.hurt > 0.6) taxi.hurt = 0.6; // the taxi is old, but it never dies
      const s = k.t - t0, brake = (v0 - taxi.v) / Math.max(dt, 0.001); v0 = taxi.v; if (brake > 13 && s > 2) spill(7); // a hard stop shakes the cup too
      paid = 0.39 + s * 0.011; S.fare = meter ? Math.round(paid * 100) / 100 : FLAT; hud.bar('cup', `Abu Laith's coffee: ${Math.round(100 - S.spill)}%`, 100 - S.spill, '#b9793a'); hud.bar('fare', meter ? `Meter: ${paid.toFixed(2)} JD` : 'His price: 5 JD', meter ? paid * 50 : 100, meter ? '#57d08b' : '#ff4b3e');
      if (w.key.KeyH || document.querySelector('#hold button:active span')?.textContent === 'Horn') { if (!honk) { honk = 1; once('open-horn'); hud.toast('+1 respect', 'good'); S.points++; } }
      still = taxi.v < 2.5 && s > 10 ? still + dt : 0; if (still > 7) { once('open-slow'); if (!told.help) { told.help = 1; hud.toast(touch ? 'Stuck? Hold Brake to go back, then steer round' : 'Stuck? S goes back. Then steer round'); } }
      if (k.far(stop) < far0 * 0.5) once('open-rice', { title: 'Um Khaled, on the phone' });
      return null;
    });
    setTimeout(() => on && k.inCar() === taxi && hud.toast(touch ? 'Hold Gas. Steer with the round pad. Try the Horn' : 'W to go, S to brake, A and D to steer. Try the horn with H'), 300);
    // the taxi stops by itself when you come near, so nobody has to park
    let text = ''; await until(() => { const t = k.inCar() === taxi ? "Drive to Rima's bakery. Don't spill his coffee" : 'Get back in the taxi'; if (t !== text) { text = t; k.inCar() ? goal(t, stop, 5) : goal(t, [taxi.x, taxi.z], 2); } return k.inCar() === taxi && (k.far(stop) < 17 || (k.far(stop) < 60 && still > 6)); }); // close enough, if a jam keeps you there
    k.show(null);
    drive(); unhook(); await k.leaveCar(); hud.bar('cup', null); hud.bar('fare', null);
    abu.after = null; abu.held = abu.seated = abu.hide = false; [abu.x, abu.z] = w.city.push(...side(taxi, -(taxi.hw + 0.8)), 0.35); abu.root.rotation.set(0, 0, 0); abu.y = w.geo.foot(abu.x, abu.z); taxi.free = taxi.own = false;
    const fine = S.spill < 25; await k.ask('arrive', 'Abu Laith'); await k.talk(fine ? 'open-good' : 'open-bad', [`Pay ${S.fare.toFixed(2)} JD`], abu); if (wallet.jd >= S.fare) wallet.pay(S.fare, 'Taxi'); else hud.toast('You have no money. He writes it in his notebook'); give(S.spill < 10 ? 4 : fine ? 3 : S.spill < 50 ? 0 : S.spill < 80 ? -1 : -2); if (way.kind) give(1); reach_(2);
    }

    /* ---------- 4. who pays at Rima's ---------- */
    if (part < 3) {
    at = 'bakery'; await k.go(bakery.door, "Go into Rima's bakery", { r: 2.2, foot: true });
    const rima = shops.get('bakery').owner; goal('Talk to Rima', rima); await until(() => shops.at() === 'bakery' && k.far(shops.get('bakery').owner) < 2.6); k.show(null);
    const free = !!(await tell('bakery', 'rima-baker-for-um-khaled-take-the', ['No, I pay!', 'Oh, thank you! (take it)'])); S.free = free;
    // you take the sweets for nothing: no fight, and the whole street hears about it
    if (free) { S.bill = false; give(-1); hud.toast('You let her pay. The whole street will know', 'bad'); } else {
      S.points++;
      let v = 45, shout = 1.2, i = 0; const lines = ['open-never', 'open-shame', 'open-upset'], who = { title: 'Rima' }, t = k.t;
      goal(touch ? 'Tap "I pay!" as fast as you can' : 'Press E as fast as you can. Do not let her win'); hud.action('open', { key: 'KeyE', label: 'I pay!', press: () => { v += 5; tap(); } });
      const f = Math.atan2(rima[0] - w.pos.x, rima[1] - w.pos.z); w.look(f + 0.5, 0.08, 2.2); k.shout(lines[i++], who); let last = k.t;
      await until(() => {
        const dt = k.t - last; last = k.t; v -= dt * (k.t - t < 6 ? 14 + 9 * Math.sin(k.t * 2.4) : 9); /* she is strong, then she gets tired */ if (k.t - t > (shout + 2.2) && i < 3) { shout += 2.6; k.shout(lines[i++], who); v -= 6; }
        hud.bar('bill', v > 50 ? 'You are paying' : 'She is winning', v, v > 50 ? '#57d08b' : '#ff4b3e'); return v >= 100 || (v <= 0 && k.t - t > 2.5);
      });
      hud.action('open', null); hud.bar('bill', null); S.bill = v >= 100 && wallet.jd >= BOX; goal(''); if (S.bill) { good(); wallet.pay(BOX, "Ma'amoul, one kilo"); }
      if (!S.bill) await k.ask('lost', 'Rima');
      await tell('bakery', S.bill ? 'rima-baker-good-we-both-knew-you' : 'open-won', [S.bill ? 'Finally' : 'I will come back for this']); give(S.bill ? 2 : 0);
    }
    reach_(3); }
    shops.carry('box', '#f4efe4');

    /* ---------- 5. lunch ---------- */
    const home = shops.get('home'); at = 'home'; await k.go(home.door, "Take the sweets to Um Khaled's house", { r: 2, foot: true });
    goal('Go in', shops.get('home').owner); await until(() => shops.at() === 'home' && shops.live.get('home')?.owner && k.far(home.owner) < 3.2);
    await tell('home', 'open-brought', ['Nothing, auntie. A small thing']); shops.carry(null); await k.talk('open-thin', ['Yes, auntie']);
    const s = shops.live.get('home'), chairs = s.b.seats.slice(0, 3), c0 = out(s.r, chairs[0].x, chairs[0].z); goal('Sit at the table', c0); await until(() => shops.seated === 'home');
    if (k.far(c0) > 0.4) { shops.getUp(); shops.sit('home', 0); } // always the chair next to the food
    { // across the table: your face, hers, and the plate between you
      const [cx, cz] = out(s.r, 3.55, -5.75), [lx, lz] = out(s.r, 2.02, -3.8), y = s.r.floor; let t = 0, near = 0; shops.stay = true; w.fly(true); document.body.classList.add('attable');
      view = (dt) => { t += dt; const q = Math.sin(t * 0.18) * 0.12; w.cam.position.set(cx + q, y + 1.72, cz + q); const o = s.owner?.root?.getWorldPosition(W), tall = w.cam.aspect < 1; near += ((tall && o && !hand ? 1 : 0) - near) * Math.min(1, dt * 3); w.cam.lookAt(lx + (o ? (o.x - lx) * 0.3 * near : 0), y + (tall ? 0.72 : 0.92) + 0.15 * near, lz + (o ? (o.z - lz) * 0.3 * near : 0)); };
    }
    await k.wait(0.3); shops.serve('home', 1); goal('Lunch is coming'); await until(() => shops.eating); shops.eating.left = 0.75; let full = 10; const FULL = (n) => { full = clamp(n, 0, 100); hud.bar('full', full < 45 ? 'Stomach: fine' : full < 80 ? 'Stomach: full' : 'Stomach: help', full, full < 45 ? '#57d08b' : full < 80 ? '#ffb13c' : '#ff4b3e'); }; FULL(10);
    goal('Eat. She is watching'); await until(() => { const e = shops.eating; FULL(10 + 45 * (e ? 1 - e.left : 1) * (e ? 1 : 1)); return !e; });
    await spoons();
    goal(''); shops.clear(); hud.bar('full', null); await k.ask('plate', 'Um Khaled'); await k.talk('um-khaled-fine-ill-pack-it-for', ['God bless your hands']);
    await cups();
    shops.clear(); view = null; w.fly(false); document.body.classList.remove('attable'); shops.stay = false; shops.getUp(); shops.carry('tub', '#f1ece0'); hud.toast('She gave you the rest of the lunch, in an ice cream box');

    // she fills the plate as long as you let her: cover it with your hand when the spoon is over it
    async function spoons() {
      const e = shops.put('rice', '#f0d48a', {}, 1), base = e.home.clone(), o = s.owner, H = out(s.r, 1.78, -3.4), tool = spoonOf(); w.scene.add(tool); k.own(() => tool.removeFromParent()); e.lock = true; e.m.left(0.35);
      const pot = V.set(0, 0, 0).clone(); { const [x, z] = out(s.r, 2.27, -4.2); pot.set(x, base.y + 0.13, z); }
      let size = 0.35, p = 0, cover = 0, mode = 'walk', t = 0, lock = 0; const from = [o.x, o.z], lines = ['open-spoon-1', 'open-spoon-2', 'um-khaled-a-third-plate-youre-not'], who = { title: 'Um Khaled' }, ease = (x) => x * x * (3 - 2 * x), ghost = { position: new T.Vector3(), updateWorldMatrix() {} };
      hand = {
        owner(dt) { // she stands next to you and moves the spoon from the big plate to yours
          t += dt; cover = Math.max(0, cover - dt * 1.1); const b = Math.min(1, t / 1.4), n = b < 0.5 ? 0 : 1, way = [from, [1, -3.4], [1.78, -3.4]], q0 = b * 2 - n; o.x = way[n][0] + (way[n + 1][0] - way[n][0]) * q0; o.z = way[n][1] + (way[n + 1][1] - way[n][1]) * q0; /* round the corner of the table */ if (b < 1) o.play('walk'); else o.play('idle');
          const f = Math.atan2(base.x - H[0], base.z - H[1]); o.yaw = f - s.r.yaw; const q = ease(clamp(p, 0, 1)); tool.position.lerpVectors(pot, base, q); tool.position.y = pot.y + 0.1 + Math.sin(q * Math.PI) * 0.16 - (p > 0.98 ? 0.06 : 0); tool.rotation.set(0, Math.atan2(H[0] - tool.position.x, H[1] - tool.position.z), 0); tool.rice.visible = mode === 'swing'; tool.visible = b >= 1;
          if (b < 1 || !o.b) return; o.root.rotation.y = o.yaw; o.root.updateWorldMatrix(true, true); o.root.getWorldPosition(ghost.position); tool.localToWorld(W.set(0, 0.07, 0.31)); reach(o.b, 'R', W, f, 1);
        },
        me(m, dt) { if (cover <= 0) return; const b = bones(m); if (!b) return; W.copy(base); W.y += 0.13; W.add(dir(w.face, -0.09, 0, -0.03, new T.Vector3())); reach(b, 'R', W, w.face, Math.min(1, cover * 4)); },
      };
      const press = () => { if (mode !== 'swing' || lock > k.t) return; if (p < 0.5) { lock = k.t + 0.55; hud.toast('Too early. She waits, she has time', 'bad'); cover = 0.4; return; } mode = 'saved'; };
      hud.action('open', { key: 'KeyE', label: 'Cover the plate', press }); goal('Cover your plate when the spoon is over it. Not before'); await wait(1.5);
      for (let i = 0; i < 3; i++) {
        k.shout(lines[i], who); await wait(0.9 + Math.random() * 0.9); const len = [2.1, 1.6, 1.25][i]; mode = 'swing'; const t1 = k.t; lock = 0;
        await until(() => { p = (k.t - t1) / len; hud.bar('spoon', p < 0.5 ? 'Her spoon: wait' : 'Her spoon: NOW', clamp(p, 0, 1) * 100, p < 0.5 ? '#e0c27a' : '#ff4b3e'); return mode === 'saved' || p >= 1; });
        if (mode === 'saved') { cover = 1.2; good(); hud.toast(['Hand on the plate. Good', 'Again! She respects you now', 'You survived the third plate'][i], 'good'); }
        else { S.spoons++; size += 0.45; e.m.left(size); bad(); FULL(full + 16); hud.toast('One more spoon on your plate', 'bad'); }
        mode = 'back'; const p0 = Math.min(1, p), t2 = k.t; hud.bar('spoon', null); await until(() => { p = p0 * (1 - (k.t - t2) / 0.6); return p <= 0; }); p = 0;
      }
      hud.action('open', null); tool.removeFromParent(); give(3 - S.spoons); await wait(0.7); hand = null; [o.x, o.z] = [o.home[0], o.home[1]]; o.yaw = o.home[2] ?? 0;
    }

    // coffee without end: only the shaken cup stops it
    async function cups() {
      await k.talk('open-coffee', ['Thank you, auntie']); let shake = 0, done = false, drunk = false, no = 0; const who = { title: 'Um Khaled' }, fill = () => shops.put('cup', '#3a1e0c', {}, 0.25), hint = () => { if (S.cups + no === 3) hud.toast('Raneem told you something about the cup...'); };
      const base = fill().home.clone(); goal('Drink your coffee. Then make her stop');
      const off = k.own(watch((what) => { if (what === 'finished') drunk = true; }));
      hand = { me(m, dt) { const e = shops.eating; if (!shake || !e) return; shake = Math.max(0, shake - dt); const f = w.face, b = bones(m), up = Math.min(1, (1.5 - shake) * 4, shake * 4), a = Math.sin(shake * 22) * 0.3 * up; e.m.group.position.copy(base); e.m.group.position.y += 0.2 * up; e.m.group.rotation.set(0, f, a); if (b) { W.copy(e.m.group.position); W.add(dir(f, -0.06, 0.03, -0.09, new T.Vector3())); reach(b, 'R', W, f, up); } if (!shake) { done = true; } } };
      const thanks = { key: 'KeyR', label: 'Say "thank you, enough"', press() { if (shake || busy > k.t) return; busy = k.t + 2; no++; k.shout('open-thanks', who); hint(); } }, move = { key: 'KeyQ', label: 'Shake the cup', press() { if (shake || shops.eating?.on) return; if (!S.cups) { hud.toast('One cup first. It would be an insult', 'bad'); return; } if (!shops.eating) fill(); shake = 1.5; } }; let busy = 0, wait0 = 0;
      await until(() => {
        hud.action('open', shake ? null : thanks); hud.action('open2', shake ? null : move);
        if (drunk && !shake) { drunk = false; S.cups++; wait0 = k.t + 1.1; } if (wait0 && k.t > wait0 && !shake) { wait0 = 0; if (!shops.eating) fill(); k.shout('open-again', who); hint(); }
        hud.bar('cup', `Cups of coffee: ${S.cups}`, 30 + S.cups * 14, S.cups < 4 ? '#b9793a' : '#ff4b3e'); return done;
      });
      off(); hud.action('open', null); hud.action('open2', null); hud.bar('cup', null); hand = null; good(); goal(''); await sayLine(MORE.coffee.picks[0].say, 'You', until); await k.talk('open-shake', ['Raneem']); give(S.cups < 3 && !no ? 3 : S.cups + no < 5 ? 2 : 1);
    }

    /* ---------- 6. the goodbye ---------- */
    goal('Say goodbye and go out', home.door); await until(() => { const [a, b] = into(s.r, w.pos.x, w.pos.z); return !w.hold && b > -2.3 && Math.abs(a - s.r.door) < 2.2; });
    await tell('home', 'open-knee', ['Your knee?']);
    const d = $('dark'); d.className = 'on words'; const [px, pz] = out(s.r, s.r.door, -1), stand = (w.hold = { x: px, y: s.r.floor, z: pz, face: s.r.yaw + Math.PI }); k.own(() => { if (w.hold === stand) w.hold = null; }); await k.wait(1); s.owner.x = s.r.door - 0.25; s.owner.z = -2.35; d.textContent = '40 minutes later. Still at the door.'; w.setTime('gold'); await k.wait(3); d.textContent = ''; d.className = '';
    w.look(s.r.yaw + Math.PI + 0.45, 0.08, 2.2); await k.talk('open-money', ['No, no, I swear!', 'Thank you, auntie']); wallet.earn(10, 'You cannot say no to her'); await k.talk('open-key', [], null); if (w.hold === stand) w.hold = null; at = null;
    const away = out(s.r, s.r.door, 3); goal('Go out', away); await until(() => shops.at() !== 'home' && k.far(away) < 2); k.shout('open-box', { title: 'Um Khaled, from the door' }); await k.wait(2.6);
    // the last picture: round you, up, and the street in the evening
    const f = w.face, t1 = k.t; await until(() => { const q = (k.t - t1) / 3.2; w.look(f + 0.4 + q * 1.5, 0.1 + q * 0.12, 3 + q * 2.2); return q >= 1; });
    S.time = (performance.now() - S.t) / 1000; S.points = Math.min(15, S.points); return S;
  }
  // shops.on has no way to stop listening, so there is one listener for good
  const ears = new Set(); shops.on((...a) => { for (const f of [...ears]) f(...a); }); const watch = (f) => { ears.add(f); return () => ears.delete(f); };

  function spoonOf() {
    const g = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#c9cdd0', roughness: 0.25, metalness: 0.9 }), a = new T.Mesh(new T.SphereGeometry(0.045, 16, 10, 0, 6.29, 1.57, 1.57).scale(1, 0.45, 1.25), steel), b = new T.Mesh(new T.CylinderGeometry(0.006, 0.008, 0.28, 8).rotateX(1.32).translate(0, 0.035, 0.18), steel); steel.side = T.DoubleSide;
    g.rice = new T.Mesh(new T.SphereGeometry(0.043, 14, 8).scale(1, 0.55, 1.2), new T.MeshStandardMaterial({ color: '#f0d48a', roughness: 0.9 })); g.add(a, b, g.rice); return g;
  }

  /* ---------- start and stop ---------- */
  const jailed = () => { try { return JSON.parse(localStorage.ammanJail ?? 'null')?.left > 0; } catch { return false; } };
  async function begin() {
    if (w.jail?.inside) { hud.toast('Not from jail. Get out first', 'bad'); return; } if (!w.gang) return;
    const kit = w.gang.kit; let result = null; hud.unbanner(); kit.stop(); desk.take('opening', stop); on = true; w.mission = game.title; game.list();
    const r = await kit.run({ id: 'opening', title: game.title, run: async (k) => { result = await story(k); } });
    if (r.how === 'stopped' && !on) return; on = false; w.mission = null; desk.free('opening');
    if (r.how === 'done') { step({ lunch: 1, open: null }); game.done(result.points); game.idle(); card(result, { ranks: game.ranks, again: begin, news: inbox.next, next: () => { if (inbox.next) inbox.show(); else hud.menu('missions'); }, man: hero.id === 'man' }); return; }
    game.idle(); if (r.how === 'failed') hud.banner('Something went wrong', [r.why], [['Try again', begin], ['Leave it', hud.unbanner]], true);
  }
  function stop() { if (!on) return; on = false; w.mission = null; step({ open: null }); w.gang.kit.stop(); game.skipped(); desk.free('opening'); game.idle(); }
  return {
    get on() { return on || arrival.on; }, get at() { return at; }, begin, stop() { if (arrival.on) arrival.stop(); else stop(); }, arrival,
    // right after choosing a character: the airport for everybody who has not arrived yet (also when they know the lunch from before), then the lunch for who has not
    // seen it. What the player stopped does not start by itself again. An address with ?at= or ?hero= is for tests: it needs ?opening or ?arrival
    first() {
      const q = new URLSearchParams(location.search); if (!q.has('opening') && !q.has('arrival') && !hero.asks) return;
      const S = saved.state, next = q.has('opening') ? begin : q.has('arrival') || (!S.arrived && !S.left) ? arrival.begin : S.open ? begin : !(game.seen || S.lunch) ? begin : null, job = !next && S.job; if (!next && !job) return;
      hero.picked.then(() => { const t = setInterval(() => { if (!w.gang || !w.drive || !(w.intro || document.body.classList.contains('ready'))) return; if (w.jail?.inside || jailed()) return; clearInterval(t); if (desk.who) return; if (next) next(); else if (hero.same) { const m = w.gang.jobs.find((j) => j.id === job.id); if (m) w.gang.begin(m, job.from); } }, 100); }); // whoever is still in jail from last time sits it out first
    },
  };
}
