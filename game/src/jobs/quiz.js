// The questions of the counter and desk jobs. Each returns { q, options, right } (right: index).
const rnd = (n) => Math.floor(Math.random() * n), one = (a) => a[rnd(a.length)];
const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ask = (q, right, wrong) => { const options = mix([right, ...wrong]); return { q, options, right: options.indexOf(right) }; };
const jd = (p) => (p / 100).toFixed(2) + ' JD';

function cashier() {
  const price = 5 * (7 + rnd(180)), paid = [100, 500, 1000, 2000].find((n) => n > price), change = paid - price;
  return ask(`The bill is ${jd(price)}. The customer gives you ${jd(paid)}. What is the change?`, jd(change), mix([5, 10, 50, 100, -5, -10, -50].filter((d) => change + d > 0)).slice(0, 2).map((d) => jd(change + d)));
}
const DRINKS = ['Arabic coffee, no sugar', 'Turkish coffee, medium sugar', 'Turkish coffee, extra sugar', 'Sage tea', 'Mint tea', 'Iced latte', 'Hot latte', 'Sahlab with cinnamon', 'Lemon and mint juice'];
const SAY = { 'Arabic coffee, no sugar': 'قهوة سادة لو سمحت', 'Turkish coffee, medium sugar': 'قهوة تركي وسط', 'Turkish coffee, extra sugar': 'قهوة تركي حلوة', 'Sage tea': 'شاي مع ميرمية', 'Mint tea': 'شاي مع نعنع', 'Iced latte': 'آيس لاتيه', 'Hot latte': 'لاتيه سخن', 'Sahlab with cinnamon': 'سحلب مع قرفة', 'Lemon and mint juice': 'ليمون ونعنع' };
function barista() { const d = one(DRINKS); return ask(`“${SAY[d]}” — what do you make?`, d, mix(DRINKS.filter((x) => x !== d)).slice(0, 3)); }
const GOODS = [['خبز', 'Bread'], ['لبن', 'Yoghurt'], ['لبنة', 'Labneh'], ['زيت زيتون', 'Olive oil'], ['زعتر', 'Zaatar'], ['رز', 'Rice'], ['سكر', 'Sugar'], ['عدس', 'Lentils'], ['بيض', 'Eggs'], ['جميد', 'Jameed'], ['طحينية', 'Tahini'], ['مي', 'Water']];
function shop() { const g = one(GOODS); return ask(`A customer asks: “عندكم ${g[0]}؟” Which shelf?`, g[1], mix(GOODS.filter((x) => x !== g)).slice(0, 3).map((x) => x[1])); }
// freelance developer: find the line with the bug
const BUGS = [
  [['function sum(a) {', '  let s = 0;', '  for (let i = 0; i <= a.length; i++) s += a[i];', '  return s; }'], 2],
  [['function isAdult(age) {', '  if (age = 18) return true;', '  return age > 18;', '}'], 1],
  [['const total = (cart) => {', '  let t;', '  for (const x of cart) t += x.price;', '  return t; };'], 1],
  [['async function load(url) {', '  const res = fetch(url);', '  return res.json();', '}'], 1],
  [['function max(a) {', '  let m = 0;', '  for (const n of a) if (n > m) m = n;', '  return m; }  // numbers may be negative'], 1],
  [['const copy = (list) => {', '  const out = list;', '  out.push("new");', '  return out; };  // list must not change'], 1],
  [['function half(n) {', '  if (n % 2 == 0)', '    return n / 2;', '  return n / 2 | 1;  // round down', '}'], 3],
  [['function find(a, x) {', '  for (let i = 0; i < a.length; i++) {', '    if (a[i] === x) return i;', '    else return -1;', '  } }'], 3],
  [['const fee = (km) => {', '  const open = "0.39";', '  return open + km * 0.29;', '};'], 1],
  [['function countdown(n) {', '  while (n > 0) {', '    console.log(n);', '    n++;', '  } }'], 3],
];
let deck = [];
function developer() { if (!deck.length) deck = mix([...BUGS]); const [lines, bug] = deck.pop(); return { q: 'Tap the line with the bug', options: lines, right: bug, code: true }; }
// tour guide: what the tourist asks at each stop
export const TOUR = mix([
  ['What was Amman called in Roman times?', 'Philadelphia', ['Petra', 'Gerasa', 'Gadara']],
  ['About how many people did the Roman Theatre seat?', 'About 6,000', ['About 600', 'About 60,000', 'About 1,500']],
  ['Which Roman god’s temple stands on the Citadel?', 'Hercules', ['Neptune', 'Mars', 'Apollo']],
  ['What gave Rainbow Street its name?', 'A cinema called Rainbow', ['A paint factory', 'A famous storm', 'A flag']],
  ['What is mansaf’s sauce made from?', 'Jameed, dried yoghurt', ['Tahini', 'Tomatoes', 'Coconut']],
  ['How many fils make one dinar?', '1,000', ['100', '10', '500']],
  ['Who built the palace on the Citadel hill?', 'The Umayyads', ['The Vikings', 'The Incas', 'The Ming']],
]);
export const tourQ = (i) => { const [q, a, w] = TOUR[i % TOUR.length]; return ask(q, a, w); };
export const QUIZ = { cashier, barista, shop, developer };
