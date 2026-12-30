import { hud } from '../ui/hud.js';
import { wallet } from './wallet.js';
import { payday, jobPay, orderPay } from './pay.js';
import { desk } from './desk.js';

const jobs = [
  { id: 'coffee-order', title: 'Deliver the café order', from: 'coffee', to: 'bakery', note: 'VLK Coffee to Rima’s Bakery', reward: orderPay },
  { id: 'market-order', title: 'Deliver the flour order', from: 'market', to: 'bakery', note: 'Mini-market to Rima’s Bakery', reward: orderPay },
  { id: 'produce-order', title: 'Deliver the vegetable order', from: 'veg', to: 'falafel', note: 'Produce stand to the falafel shop', reward: orderPay },
  // a work shift: some orders in a row, then a real month's pay. It can be done again and again
  { id: 'rider', shift: 4, title: 'Delivery shift', note: '4 orders on Rainbow Street. Pays one month', reward: jobPay('rider') },
];
const storageKey = 'ammanJobs';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const completed = jobs.filter(({ id }) => saved?.completed?.includes?.(id)).map(({ id }) => id);
    const active = jobs.some(({ id }) => id === saved?.active && !completed.includes(id)) ? saved.active : null;
    return { active, carrying: Boolean(active && saved.carrying), completed, leg: active && saved.leg ? saved.leg : null };
  } catch {
    return { active: null, carrying: false, completed: [], leg: null };
  }
}

export function startJobs(world, shops) {
  const board = document.getElementById('jobList');
  if (!board) return;
  const state = load();
  const save = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  };
  // a shift: the order you are on. from, to: shops; n: how many are done
  const senders = ['coffee', 'bakery', 'market', 'veg', 'falafel'].filter((id) => shops.get(id));
  const one = (l) => l[Math.floor(Math.random() * l.length)];
  function nextLeg(n) { const from = one(senders.filter((id) => id !== state.leg?.to)); state.leg = { n, from, to: one(senders.filter((id) => id !== from)) }; }
  const active = () => { const j = jobs.find(({ id }) => id === state.active); if (!j?.shift) return j; if (!shops.get(state.leg?.from) || !shops.get(state.leg?.to)) { state.carrying = false; nextLeg(0); } return { ...j, ...state.leg }; };
  const target = (job) => job && shops.get(state.carrying ? job.to : job.from)?.door;

  function updateMarker() {
    const door = target(active());
    hud.blip('delivery', door ? { x: door[0], z: door[1], color: '#8bdcff', icon: 'cart', rim: true } : null);
  }

  function step() {
    const job = active(), door = target(job);
    const canInteract = door && !world.flying && !world.ride && !world.buses.riding
      && !document.body.classList.contains('talking')
      && Math.hypot(world.pos.x - door[0], world.pos.z - door[1]) < 2.3
      && Math.abs(world.pos.y - world.geo.foot(...door)) < 1.5;
    hud.action('delivery', canInteract ? {
      key: 'KeyJ',
      label: state.carrying ? 'Hand over order' : 'Pick up order',
      press: () => {
        if (state.active !== job.id) return;
        if (state.carrying && job.shift && job.n + 1 < job.shift) {
          state.carrying = false; nextLeg(job.n + 1); save();
          hud.toast(`Order ${job.n + 1} of ${job.shift} done. Follow the blue marker.`, 'good');
        } else if (state.carrying) {
          if (!job.shift) state.completed.push(job.id);
          state.leg = null;
          state.active = null;
          state.carrying = false;
          save();
          desk.free('job');
          job.shift ? payday(job.id) : wallet.earn(job.reward, 'Delivery complete');
        } else {
          state.carrying = true;
          save();
          hud.toast('Order picked up. Follow the blue marker.');
        }
        updateMarker();
        render();
        step();
      },
    } : null);
  }

  function stop() {
    if (!state.active) return;
    state.active = null; state.carrying = false; state.leg = null;
    save(); updateMarker(); render(); hud.action('delivery', null); desk.free('job');
  }
  // for the phone's job market: the walking shift
  world.delivery = {
    get on() { return Boolean(state.active); },
    start() {
      if (state.active || desk.who || world.mission) return false;
      desk.take('job', stop); state.active = 'rider'; nextLeg(0); save(); updateMarker(); render();
      hud.toast('Delivery shift. Follow the blue marker.', 'good'); return true;
    },
    stop,
  };

  function render() {
    board.replaceChildren();
    for (const job of jobs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'item';
      const current = state.active === job.id, complete = state.completed.includes(job.id);
      const title = document.createElement('span'), note = document.createElement('small'), reward = document.createElement('em');
      title.textContent = job.title;
      note.textContent = current ? (state.carrying ? 'Drop-off marked on the map' : 'Pickup marked on the map') : job.note;
      reward.textContent = complete ? 'Completed' : current ? 'In progress' : (job.shift ? job.reward : job.reward.toFixed(2)) + ' JD';
      button.append(title, note, reward);
      button.disabled = complete || Boolean(state.active);
      button.onclick = () => {
        if (state.active || state.completed.includes(job.id)) return;
        if (desk.who || world.mission) return hud.toast('Finish your current job or mission first', 'bad');
        desk.take('job', stop);
        state.active = job.id;
        if (job.shift) nextLeg(0);
        save();
        updateMarker();
        render();
        hud.toast('Delivery accepted. Follow the blue marker.');
      };
      board.append(button);
    }
    if (state.active) {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'item';
      cancel.textContent = 'Cancel delivery';
      cancel.onclick = stop;
      board.append(cancel);
    }
  }

  render();
  updateMarker();
  if (state.active) desk.take('job', stop);
  world.tick.push(step);
}
