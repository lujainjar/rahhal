import { hud } from '../ui/hud.js';
import { wallet } from './wallet.js';

const jobs = [
  { id: 'coffee-order', title: 'Deliver the café order', from: 'coffee', to: 'bakery', note: 'VLK Coffee to Rima’s Bakery', reward: 3 },
  { id: 'market-order', title: 'Deliver the flour order', from: 'market', to: 'bakery', note: 'Mini-market to Rima’s Bakery', reward: 4 },
  { id: 'produce-order', title: 'Deliver the vegetable order', from: 'veg', to: 'falafel', note: 'Produce stand to the falafel shop', reward: 5 },
];
const storageKey = 'ammanJobs';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const completed = jobs.filter(({ id }) => saved?.completed?.includes?.(id)).map(({ id }) => id);
    const active = jobs.some(({ id }) => id === saved?.active && !completed.includes(id)) ? saved.active : null;
    return { active, carrying: Boolean(active && saved.carrying), completed };
  } catch {
    return { active: null, carrying: false, completed: [] };
  }
}

export function startJobs(world, shops) {
  const board = document.getElementById('jobList');
  if (!board) return;
  const state = load();
  const save = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  };
  const active = () => jobs.find(({ id }) => id === state.active);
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
        if (state.carrying) {
          state.completed.push(job.id);
          state.active = null;
          state.carrying = false;
          save();
          wallet.earn(job.reward, 'Delivery complete');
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
      reward.textContent = complete ? 'Completed' : current ? 'In progress' : job.reward + ' JD';
      button.append(title, note, reward);
      button.disabled = complete || Boolean(state.active);
      button.onclick = () => {
        if (state.active || state.completed.includes(job.id)) return;
        state.active = job.id;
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
      cancel.onclick = () => {
        state.active = null;
        state.carrying = false;
        save();
        updateMarker();
        render();
      };
      board.append(cancel);
    }
  }

  render();
  updateMarker();
  world.tick.push(step);
}
