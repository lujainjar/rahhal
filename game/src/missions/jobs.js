// The jobs of the Five O'Clock Gang, in the order of the story. Each run(k) reads from top to bottom; k is explained in kit.js.
// No real people, families or tribes; children are never part of a fight; nobody has a gun.
import { hud } from '../ui/hud.js';
import { streetRace, CIRCLES } from './race.js';

const HOME = [151, 84]; // the tea room, end of Rainbow Street
const at = (o) => [o.x, o.z];
const back = async (k, id, answers) => { await k.toBoss('Go back to the tea room'); return k.talk(id, answers); };
// your car for the job, parked near the tea room
const lift = async (k, kind, color, text) => { const c = await k.car(kind, k.lot(...HOME), color); await k.enter(c, text); return c; };
const wreck = (k, c, why = 'The car is finished') => k.rule(() => (c.hurt >= 1 ? why : null));

const envelope = {
  id: 'envelope', title: "The five o'clock gang", note: 'Meet a man who calls himself Half Dinar', pay: 20, from: 'street',
  async run(k) {
    if (k.from < 1) {
      const p = k.pave(30, 86), nos = await k.npc('nos-dinar', ...p, -1.6);
      await k.go(p, 'Somebody wants to talk to you on Rainbow Street', { r: 3 });
      if (await k.talk('nos-hey', ['Who are you?', 'I like thirty more.'])) hud.toast('Half Dinar likes you already'); await k.talk('nos-name'); await k.talk('nos-follow', ["Let's go"]);
      const door = k.room.out(0.92, 1.6); nos.speed = 4.2; nos.near = 1.2;
      const way = k.street(p, door); let i = 0;
      k.goal('Follow Half Dinar', door);
      await k.until(() => { const d = k.far([nos.x, nos.z]); if (!nos.to && i < way.length && d < 14) nos.go(way[i++], d < 5); if (d >= 14) nos.go(null); hud.blip('foe7', { x: nos.x, z: nos.z, color: '#57d08b', size: 7 }); return k.far(door) < 3.2; });
      nos.remove(); hud.blip('foe7', null); await k.toBoss('Go in. Abu Sakhra is on the sofa'); await k.talk('boss-welcome', ['Nice to meet you', 'It is half past six']); await k.talk('boss-envelope', ['I will ask nicely']); k.mark(1);
    }
    const p = k.pave(255, 100), man = await k.npc('thug-a', ...p, 1, { hp: 60, max: 60 });
    await k.go(p, "Find Kilo's man, he has the envelope", { r: 3 });
    await k.talk('thug-envelope', ['Give it back, please', 'I count to three. One. Three.']);
    await k.beat([man], 'Beat him. X hits, C throws the slipper'); hud.toast('You have the envelope', 'good');
    await back(k, 'boss-envelope-done', ['Thank you, boss']); k.earn(20, 'Tea money');
  },
};

const wedding = {
  id: 'wedding', title: 'The wedding car', note: "Steal the groom's car back from Kilo", pay: 40,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('doc-wedding', ['Show me the napkin']); await k.talk('boss-wedding', ['Without a scratch']); k.mark(1); }
    await lift(k, 'classic', '#6b7f63', 'Take the old green car, it is ours');
    const c0 = await k.streetAt(-640, -250); await k.go(c0, 'Drive to Kilo and his men', { r: 90 });
    const spot = k.lot(...c0), car = await k.car('saloon', spot, '#f4f1e8'), s = Math.sin(spot.yaw), c = Math.cos(spot.yaw); k.ribbon(car);
    const men = []; for (const [f, l, m] of [[2.9, 1.2, 'thug-b'], [-3.1, 1, 'thug-a']]) { const [x, z] = k.free(spot.x + s * f + c * l, spot.z + c * f - s * l); men.push(await k.npc(m, x, z, spot.yaw + 2, { foe: true, see: 7, hp: 55, max: 55 })); }
    k.goal('Steal the white wedding car', at(spot), 2); wreck(k, car, 'No car, no wedding');
    let heard = false; await k.until(() => { if (!heard && men.some((m) => m.angry)) { heard = true; k.shout('guard-wedding', men[0]); } men.forEach((m, i) => hud.blip(`foe${i}`, m.down ? null : { x: m.x, z: m.z, color: '#ff4b3e', size: 6 })); return k.inCar() === car && !k.w.drive.act; });
    k.w.police.set(1); hud.toast("Kilo called the police. He, of all people", 'bad'); await k.lose('Lose the police, and mind the paint');
    const g = k.lot(110, 90); await k.go(at(g), 'Bring the car to the tea room', { r: 5, car });
    const nos = await k.npc('nos-dinar', ...k.free(g.x + 2.6, g.z + 1), 0); await k.w.drive.leave(); const good = car.hurt < 0.12; await k.talk(good ? 'nos-wedding-good' : 'nos-wedding-bad', [good ? 'Mabrouk to the groom' : 'It was like that']); nos.play('cheer');
    k.earn(Math.round(40 - Math.min(25, car.hurt * 40)), good ? 'Not a scratch' : 'The wedding car, a bit used');
  },
};

const mansaf = {
  id: 'mansaf', title: 'Mansaf on the roof', note: 'Bring it hot to the Third Circle', pay: 35,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('boss-mansaf', ['I drive like it is my mother']); await k.talk('nos-roof', ['Mostly?']); k.mark(1); }
    const car = await k.car('suv', k.lot(...HOME), '#8a8f94'); const tray = await k.roof(car, 'mansaf'); await k.enter(car, 'Get in the car with the mansaf');
    let rice = 100, last = 0; const end = await k.streetAt(-1560, -400); wreck(k, car, 'The mansaf is on the street');
    k.own(k.w.drive.on((what, o, v) => { if (what === 'crash' && o === car && k.t - last > 0.7) { last = k.t; const n = Math.min(10, 1 + v * 0.6); rice -= n; tray.jump(v); hud.toast(`Rice on the street: ${Math.round(n)}%`, 'bad'); } }));
    k.rule((dt) => { rice -= dt * 0.22; hud.bar('load', rice > 60 ? 'Mansaf: hot' : rice > 30 ? 'Mansaf: warm' : 'Mansaf: getting cold', rice, rice > 60 ? '#ffb13c' : rice > 30 ? '#e0c27a' : '#7fb6d9'); return rice <= 0 ? 'The mansaf is cold, and most of it is on the street' : null; });
    await k.go(end, 'Third Circle, before it gets cold. Every crash spills', { r: 20, car }); const left = rice; await k.w.drive.leave();
    await k.npc('doctor', ...k.free(end[0] + 2.4, end[1]), 0); await k.talk(left > 55 ? 'doc-hot' : 'doc-warm', ['Sahtain']); k.earn(Math.round(10 + left * 0.3), left > 55 ? 'Hot mansaf' : 'Warm mansaf');
  },
};

const shanab = {
  id: 'shanab', title: "Kilo's right hand", note: 'Abu Shanab burned a shop. End it', pay: 60,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('boss-shanab', ['Where is he?']); await k.talk('doc-shanab', ['I understand']); k.mark(1); }
    const p0 = await k.streetAt(470, 60); await lift(k, 'hybrid', '#3a4148', 'Take the grey car'); await k.go(p0, 'Find Abu Shanab downtown', { r: 60 });
    const p = k.pave(...p0), boss = await k.npc('thug-b', ...p, 0, { title: 'Abu Shanab', hp: 170, max: 170, hit: 12, see: 0 }), men = []; for (const [x, z] of [[2, 1.2], [-1.6, 1.8]]) men.push(await k.npc('thug-a', ...k.free(p[0] + x, p[1] + z), 0, { hp: 55, max: 55 }));
    let hit = false; k.goal('Abu Shanab is here. Talk to him, or just begin', p); await k.until(() => (hit = boss.hp < 170 || men.some((m) => m.hp < 55)) || (!k.inCar() && k.far(at(boss)) < 4.5));
    if (!hit) await k.talk('shanab-talk', ['This is for the shop'], boss);
    let ran = false; for (const m of men) { m.foe = true; m.angry = true; } boss.foe = true; boss.angry = true; const way = k.street(p, [p[0] + 160, p[1] - 90]);
    k.goal('Kill Abu Shanab'); let i = 0;
    await k.until(() => { [boss, ...men].forEach((m, n) => hud.blip(`foe${n}`, m.down ? null : { x: m.x, z: m.z, color: '#ff4b3e', size: n ? 6 : 9, rim: !n })); if (!ran && !boss.down && boss.hp < 80) { ran = true; boss.foe = false; boss.prey = true; boss.speed = 4.5; k.shout('shanab-run', boss); k.goal('He is running. Get him'); } if (ran && !boss.down && !boss.to) { if (i < way.length) boss.go(way[i++], true); else { boss.prey = false; boss.foe = true; } } return boss.down; });
    k.w.police.set(3); await k.wait(1.2); k.w.life.scare(boss.x, boss.z, 30, 9); await k.lose('He is dead. Lose the police'); k.mark(1);
    await back(k, 'boss-shanab-done', ['Sit down']); k.earn(60, 'For the man with the shop');
  },
};

const circles = {
  id: 'circles', title: 'Four circles', note: 'Street race on Zahran Street. Costs 20 JD to enter', pay: 80, race: true,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); if (await k.talk('nos-race', ["Champion? I'm in", 'I need the twenty for food'])) k.stop(); k.mark(1); }
    if (k.wallet.jd < 20) k.fail('You need 20 JD to enter. Another job pays that');
    const [ax, az] = CIRCLES[0]; await k.lifted(); await k.go([ax + 20, az + 14], 'Go to the First Circle', { r: 28 }); await k.leaveCar();
    const race = await streetRace(k, [{ name: 'Kilo', kind: 'coupe', color: '#15181c', v: 24 }, { name: 'Zigzag', kind: 'hybrid', color: '#2f6fb0', v: 22 }, { name: 'The Dentist', kind: 'saloon', color: '#e4e6e8', v: 20.5 }]);
    if (!k.wallet.pay(20, 'Race entry')) k.fail('You need 20 JD to enter'); await k.talk('kilo-race', ['See you at the Fourth Circle']);
    const { rank, time } = await race.go(); k.w.police.set(0); k.result(time, rank === 1); await k.leaveCar();
    if (rank > 1) { await k.talk('nos-race-lose', ['Once more']); k.fail(`You came ${rank === 2 ? 'second' : rank === 3 ? 'third' : 'last'}. Only the first one is paid`); }
    await k.talk('nos-race-win', ['Give me the money']); k.earn(80, 'First place');
  },
};

const tray = {
  id: 'tray', title: 'The tray thief', note: "Somebody ran off with the boss's tray", pay: 70,
  async run(k) {
    await k.toBoss(); const road = k.lot(290, 90), p = k.pave(170, 88), man = await k.npc('thug-a', ...k.free(p[0] + 7, p[1]), 1.5, { prey: true, speed: 4.1, hp: 999, max: 999, title: 'The thief' }), his = await k.car('hybrid', road, '#c9a227'); his.free = false;
    const tray = await k.thing('teaset'); man.after = () => tray.position.set(man.x + Math.sin(man.yaw) * 0.42, man.y + 1.05, man.z + Math.cos(man.yaw) * 0.42); k.w.scene.add(tray); k.own(() => k.w.scene.remove(tray)); man.moves.play('carry');
    await k.talk('boss-tray', ['Running!']); const mine = await k.car('coupe', k.lot(262, 90), '#c2261c');
    const way = k.street([man.x, man.z], at(road)); let i = 0, seen = 0;
    const lose = k.rule((dt) => { const o = man.held ? at(his) : at(man); seen = k.far(o) > (man.held ? 260 : 90) ? seen + dt : 0; hud.blip('foe0', { x: o[0], z: o[1], color: '#ff4b3e', size: 8, rim: true }); return seen > 7 ? 'He got away' : null; });
    k.goal('Run after him'); await k.until(() => { if (!man.to) { if (i < way.length) man.go(way[i++], true); else return true; } return man.hp < 999 || k.far(at(man), his) < 2.6; });
    if (man.hp < 999) { hud.toast('Caught on foot!', 'good'); lose(); man.go(null); k.goal('Take the tray', at(man)); } else {
    man.held = true; man.hide = true; tray.visible = false; his.driver = true; k.shout('thief-car', man);
    const L = [[290, 90], [-425, -78], [-1117, -170], [-425, -78], [40, -622], [735, -200], [290, 90]], pts = []; await k.load(-100, -200, 1300); for (let n = 0; n < L.length - 1; n++) { const l = k.w.drive.route(...k.road(...L[n]), ...k.road(...L[n + 1])); if (l) pts.push(...l); }
    k.w.drive.bot(his, pts, 13.5, { loop: true }); k.goal('He has a car. Take the red one', at(mine)); await k.until(() => k.inCar() && !k.w.drive.act); k.goal('Ram him until he stops');
    let hits = 0, last = 0; k.own(k.w.drive.on((what, o, v) => { const c = k.inCar(); if (what === 'crash' && c && (o === c || o === his) && Math.hypot(c.x - his.x, c.z - his.z) < c.hl + his.hl + 1.2 && k.t - last > 0.8) { last = k.t; hits += Math.max(0.6, Math.min(1.4, v / 6)); } }));
    k.rule((dt) => { const c = k.inCar(); if (c && c.v > 3 && Math.hypot(c.x - his.x, c.z - his.z) < c.hl + his.hl + 0.5) hits += dt * 0.12; }); // pushing him along counts too
    await k.until(() => { hud.foe('The thief', Math.max(0, 100 - Math.max(hits / 4, his.hurt) * 100)); k.w.drive.pace(his, Math.max(8, Math.min(14.5, 18 - k.far(at(his)) / 9))); return hits >= 4 || his.hurt >= 1; });
    k.w.drive.bot(his, null); hud.foe(null); lose(); k.goal('Get out and take the tray', at(his)); await k.until(() => his.v < 1); his.driver = false; const s = Math.sin(his.yaw), c = Math.cos(his.yaw), q = k.free(his.x + c * 1.7, his.z - s * 1.7); Object.assign(man, { x: q[0], z: q[1], held: false, hide: false, to: null, prey: false }); tray.visible = true; k.goal('Get out and take the tray', at(man)); }
    man.prey = false; await k.until(() => { hud.blip('foe0', { x: man.x, z: man.z, color: '#ff4b3e', size: 8, rim: true }); return !k.inCar() && k.far(at(man)) < 3; });
    if (!(await k.talk('thief-stop', ['Slap him', 'Take the tray']))) { k.fight.harm(man, 9, k.w.pos); hud.toast('Tak!', 'good'); } tray.visible = false; hud.blip('foe0', null);
    await k.lose(); await back(k, 'boss-tray-done', ['He was a good man']); k.earn(70, "Grandfather's tray");
  },
};

const sea = async (k, opts) => { let r; k.goal(''); await k.dark(async () => { r = await k.away(opts); }); return r; };
const panorama = {
  id: 'panorama', title: 'The lowest race on Earth', note: 'The real hill climb up from the Dead Sea, against Kilo', pay: 150, race: true,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('doc-sea', ['Even the start line is low?']); k.mark(1); await lift(k, 'coupe', '#c2261c', 'Get in the red coupe'); await k.talk('nos-sea', ['Two hours of sandwiches. Go']); }
    const r = await sea(k, { mode: 'climb', car: { kind: 'coupe', color: '#c2261c' }, rival: { name: 'Kilo', kind: 'coupe', color: '#15181c', skill: 0.9 } });
    if (r.how === 'quit') k.stop(); if (r.how === 'wrecked') k.fail('The car stayed on the mountain'); k.result(r.time, r.won); await k.leaveCar();
    await k.npc('kilo', ...k.near(2.2), 0); await k.talk(r.won ? 'kilo-sea-lose' : 'kilo-sea-win', [r.won ? 'The sun is behind you, Kilo' : 'Again']); if (!r.won) k.fail('Kilo was faster');
    k.earn(r.medal === 'gold' ? 150 : r.medal === 'silver' ? 125 : 100, 'You beat Kilo');
  },
};

const drift = {
  id: 'drift', title: 'Drift night at the Dead Sea', note: '90 seconds, lights, cones and smoke', pay: 60, race: true,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('nos-drift', ['Smoke it is']); k.mark(1); }
    const r = await sea(k, { mode: 'drift', car: { kind: 'coupe', color: '#c2261c' }, rival: null }); if (r.how === 'quit') k.stop(); if (r.how === 'wrecked') k.fail('The car is finished'); k.result(r.score, true);
    await k.npc('nos-dinar', ...k.near(2.2), 0); await k.talk(r.medal ? 'nos-drift-good' : 'nos-drift-bad', ['Yalla, home']); if (!r.medal) k.fail('Not enough smoke. 2,000 points are needed'); k.earn({ gold: 60, silver: 45, bronze: 30 }[r.medal], `${r.score} points`);
  },
};

const last = {
  id: 'last', title: 'The last glass of tea', note: 'Kilo has Half Dinar', pay: 200,
  async run(k) {
    if (k.from < 1) { await k.toBoss(); await k.talk('doc-final', ['A whole dinar?']); await k.talk('boss-final', ['I will bring him back']); k.mark(1); }
    const p0 = await k.streetAt(-700, 230);
    if (k.from < 2) {
      await lift(k, 'offroad', '#39423a', 'Take the big car'); await k.go(p0, 'Drive to Kilo', { r: 70 });
      const p = k.pave(...p0), kilo = await k.npc('kilo', ...p, 0, { hp: 170, max: 170, hit: 14, see: 0, pace: 1.1 }), nos = await k.npc('nos-dinar', ...k.free(p[0] + 0.6, p[1] - 1.4), 0), men = []; for (const [x, z, m] of [[2.4, 1, 'thug-a'], [-2.2, 1.2, 'thug-b'], [0.6, 2.6, 'thug-a']]) men.push(await k.npc(m, ...k.free(p[0] + x, p[1] + z), 0, { hp: 55, max: 55, see: 0 }));
      await k.go(p, 'Walk up to Kilo', { r: 5, foot: true }); await k.talk('kilo-final', ['Then count again']);
      for (const m of [...men, kilo]) m.angry = true; let low = false; kilo.floor = 25; // he does not fall: he gives up
      for (const m of [...men, kilo]) m.foe = true; k.goal('Four of them. The slipper helps');
      await k.until(() => { [kilo, ...men].forEach((m, i) => hud.blip(`foe${i}`, m.down ? null : { x: m.x, z: m.z, color: '#ff4b3e', size: i ? 6 : 9 })); if (!low && kilo.hp <= 25) { low = true; kilo.foe = false; } return low && men.every((m) => m.down); });
      kilo.rest = 'idle'; const end = await k.talk('kilo-beg', ['Come and drink coffee with Abu Sakhra', 'It ends here. (Kill him)']); k.mark(2);
      if (end) { kilo.floor = 0; kilo.foe = true; k.fight.harm(kilo, 60, k.w.pos); await k.wait(1); await k.talk('nos-free', ["Let's go"], nos); k.w.police.set(4); await k.lose('Kilo is dead. Lose the police'); k.ending('dark'); } else { await k.talk('kilo-coffee', ['With sugar']); await k.talk('nos-free', ['What was it?'], nos); k.ending('peace'); }
    }
    if (k.ending() === 'dark') { await back(k, 'boss-dark', ['We will find somebody']); k.earn(200, "Kilo's money"); hud.toast('Nobody at the table laughed', 'bad'); } else { await k.toBoss('Bring Kilo to the tea room', 'kilo'); await k.talk('boss-peace', ['Sahtain, both of you']); k.earn(120, 'From both sides'); k.respect(10); }
  },
};

export const JOBS = [envelope, wedding, mansaf, shanab, circles, tray, panorama, drift, last];
