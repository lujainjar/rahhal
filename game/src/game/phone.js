import { hud } from '../ui/hud.js';

export function startPhoneContacts(rooms, contacts) {
  const list = document.getElementById('phoneContacts');
  if (!list) return;
  const status = document.getElementById('phoneContactStatus');
  const clear = document.getElementById('clearPhoneContact');
  const buttons = new Map();

  function select(id) {
    const door = id && rooms.get(id)?.door;
    hud.blip('phone-contact', door ? { x: door[0], z: door[1], color: '#f4a9cf', icon: 'star', rim: true } : null);
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === id));
    clear.hidden = !door;
    status.textContent = door ? contacts[id].name + ' is marked on the map.' : '';
  }

  for (const [id, contact] of Object.entries(contacts)) {
    if (id === 'home' || !rooms.get(id)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'item';
    const name = document.createElement('span'), owner = document.createElement('small');
    name.textContent = contact.name;
    owner.textContent = contact.name_owner;
    button.append(name, owner);
    button.onclick = () => select(id);
    buttons.set(id, button);
    list.append(button);
  }

  clear.onclick = () => select(null);
  select(null);
}
