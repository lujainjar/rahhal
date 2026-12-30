// Fighting for real: weapons, the bag, the man who sells weapons, and jail. index.html loads this file after src/missions.
//   arms.js  weapons     wheel.js  the wheel and the bag     jail.js, jailbuild.js  the jail     noise.js  sounds
//   The blows and shots themselves are in src/missions/fight.js. Also there for others:
//   world.fight.on((what, person, how) => ...)  'hit', 'dead'      world.fight.hurt(10)      world.fight.heal(20)
//   world.gang.people.add('thug-a', x, z, yaw, { foe: true, hp: 60, max: 60 })  somebody who fights you
//   world.bag, world.jail
import { bag } from '../game/bag.js';
import { wallet } from '../game/wallet.js';
import { hud } from '../ui/hud.js';
import { openTrade } from '../shops/trade.js';
import { ARMS } from './arms.js';
import { makeWheel } from './wheel.js';
import { makeJail } from './jail.js';

function start(w) {
  const { people, fight, kit } = w.gang, { pos, geo } = w; w.fight = fight; w.bag = bag; const wheel = (w.wheel = makeWheel(w, fight)), jail = (w.jail = makeJail(w, people, fight));
  /* ---------- the man who sells what nobody sells ---------- */
  let seller = null, calling = false, t = 0; const HOME = [-52, 122];
  const GOODS = [['stick', 5], ['shibriya', 35], ['pistol', 450], ['bullets', 12, 12], ['hunting', 380], ['shells', 10, 6], ['stone', 0.5, 5], ['vest', 120]];
  function trade() {
    seller.look(pos.x, pos.z); openTrade({ kind: 'arms', id: 'arms' }, { name: 'Abu Fas', ar: 'أهلين. إنت ما شفتني، وأنا ما شفتك.', text: 'Welcome. You did not see me, I did not see you.', tabs: [['arms', 'Weapons', () => GOODS.map(([id, price, n = 1]) => { const g = bag.info(id), has = ARMS[id] && !ARMS[id].uses && bag.count(id) || ARMS[id]?.gun && bag.count(id); return { en: n > 1 ? `${g.en}, ${n}` : g.en, ar: g.ar, price, label: has ? 'Have it' : 'Buy', can: !has && wallet.jd >= price, press: () => { if (wallet.pay(price, g.en)) { bag.add(id, n); if (ARMS[id]?.gun && !bag.count(ARMS[id].uses)) bag.add(ARMS[id].uses, ARMS[id].clip); } } }; })]] });
  }
  async function bring() { calling = true; try { await geo.need(HOME[0] - 60, HOME[1] - 60, HOME[0] + 60, HOME[1] + 60); const p = kit.pave(...HOME); HOME[0] = p[0]; HOME[1] = p[1]; seller = await people.add('thug-b', ...p, 0, { title: 'Abu Fas' }); hud.blip('arms', { x: p[0], z: p[1], color: '#c9c2b2', icon: 'star' }); } catch (e) { console.warn(e); } finally { calling = false; } }
  if (!bag.count('stone') && !localStorage.ammanArms) { bag.add('stone', 5); try { localStorage.ammanArms = 1; } catch {} }
  w.each.push((dt) => {
    if (window.indoors) return; jail.update(dt); if ((t += dt) < 0.2) return; t = 0; wheel.label(); const d = Math.hypot(pos.x - HOME[0], pos.z - HOME[1]);
    if (d < 90 && !seller && !calling && !jail.inside) bring(); if (d > 170 && seller) { seller.remove(); seller = null; }
    const near = seller && !seller.down && d < 60 && Math.hypot(seller.x - pos.x, seller.z - pos.z) < 2.3 && !w.ride && !w.hold && !document.body.classList.contains('talking'); hud.action('arms', near ? { label: 'Talk to Abu Fas', key: 'KeyE', press: () => (w.police.stars ? hud.toast('Not with the police behind you!', 'bad') : trade()) } : null);
  });
}
const wait = setInterval(() => { if (window.world?.gang && window.world.drive) { clearInterval(wait); start(window.world); } }, 150);
