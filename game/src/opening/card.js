// The end of the first mission: how local are you, in numbers you want to send to a friend.
import { hud } from '../ui/hud.js';

const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };
export function card(S, { ranks, again, next, news }) { // news: somebody has a message for you, and the first button shows it
  const pc = Math.round((S.points / 15) * 100), rank = ranks.find((r) => S.points >= r[0])[1], rows = [
    ['Taxi', S.fare === 5 ? '5.00 JD. Tourist price' : `${S.fare.toFixed(2)} JD, by the meter`],
    ["Abu Laith's coffee", S.spill < 1 ? 'Not one drop' : `${Math.round(S.spill)}% on his shirt`],
    ['Who paid Rima', S.bill ? 'You. After a fight' : S.free ? 'She did. You did not even try' : 'She did. You lost'],
    ["Um Khaled's spoon", S.spoons ? `${S.spoons} extra, you could not stop her` : 'Stopped three times'],
    ['Cups of coffee', S.cups === 1 ? 'One, then you shook it' : `${S.cups} before you shook it`],
    ['Goodbye at the door', '40 minutes. Normal'],
  ];
  hud.banner(`${pc}% local`, [rank], [[news ? `Read ${news}'s message` : 'Keep living here', () => { hud.unbanner(); next(); }], ['Copy my result', (b) => { const t = window.lang?.tr ?? ((x) => x), text = `${t(`I am ${pc}% local in Amman: ${rank}`)}. ${rows.map((r) => r.map((x) => t(String(x))).join(': ')).join('. ')}. ${location.origin}${location.pathname}`; const ok = () => (b.textContent = 'Copied'), no = () => (b.textContent = 'Could not copy'); navigator.clipboard ? navigator.clipboard.writeText(text).then(ok, no) : no(); }], ['Play again', again]]);
  const b = document.getElementById('banner'), t = document.createElement('dl'); t.className = 'score'; for (const [a, c] of rows) { const r = el('div', t); el('dt', r, a); el('dd', r, c); } b.insertBefore(t, b.lastElementChild);
}
