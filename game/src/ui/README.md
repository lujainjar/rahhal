# The screen: how to use it

`import { hud } from '../ui/hud.js'` (also `window.hud` in the browser console). Nothing here holds game rules: tell it what to show, and it shows it.

| Call | What happens |
|---|---|
| `hud.wanted(3)` / `hud.wanted(3, true)` / `hud.wanted(0)` | Police stars, 0 to 5, top right. `true`: they are hunting you, stars flash. The map ring flashes red and blue while above 0 |
| `hud.speed(74, { name: 'Taxi', max: 180 })` / `hud.speed(null)` | Speed in km/h next to the map, and round its edge. Call it every frame if you like. `null` when you get out. While it is on, Run, Jump and Fly are hidden on phones |
| `hud.follow(() => ({ x, z, face }))` / `hud.follow(null)` | The map follows the car instead of the walker |
| `hud.action('steal', { label: 'Steal the car', key: 'KeyE', press })` / `hud.action('steal', null)` | Something to do here: a key on a computer, a button on a phone |
| `hud.action('gas', { label: 'Gas', key: 'KeyW', round: true, press, release })` | A round button to hold down, near the thumb, on phones only (a computer just uses the key). Takes that key away from the rest of the game while it is there |
| `hud.blip('cop1', { x, z, color: '#2f6bff', icon: 'police', rim: true })` / `hud.blip('cop1', null)` | A pin on the map. `rim`: stays on the edge when far away. Icons: cup, bread, leaf, cart, hanger, star, bus, car, police |
| `hud.goal('Mission', 'What to do', [x, z])` | Top left, with the distance, and a yellow pin. A yellow path on the street or the pavement leads there (`src/drive/path.js`), so always give the place when there is one. The next turn, the way on the round map and the big map (V) come from it too (`gps.js`). Check a new mission with `tools/check-path.mjs` |
| `hud.say({ name, ar, text, answers: [['Yes', fn]] })` / `hud.quiet()` | Talk box |
| `hud.banner('Busted', ['line'], [], true)` | Big words. Red with `true`. Without buttons it leaves after 4.5 seconds |
| `hud.toast('text', 'good')` | Small note, `good` or `bad` |

The menu (Esc) stops `step()` in `src/city/main.js`. A system with its own loop should skip a turn while `document.body.classList.contains('menu')`.

All colours are at the top of `style.css`. `main.js` fills `#where`, `#high`, `#places` and the buttons by their ids, so keep those ids.

## Who the player is

The player picks a woman or a man at the start, and can change it in the menu. `hero.js` is the only place that knows:

- `import { hero } from '../ui/hero.js'`, then `hero.id` is `'woman'` or `'man'`, and `hero.on((now) => ...)` tells you when it changes.
- To put in a new character: save the model in `public/people/`, with animations named Idle, Walk and Run, and a picture of about 420 x 520 beside it. Then change `model`, `picture` and `name` in `content/heroes.json`. No code changes.
- For testing: `?hero=man` in the address skips the question.

## The design window

`designer.js` opens after the choice at the start, and from the menu (Character). It draws whatever `src/characters/body.js` lists, so a new slider, colour or piece of clothing needs no change here.

- `body.controls(heroId)` gives `[{ tab, focus: 'body' | 'face' | 'legs', items }]`. An item is `{ key, name, type: 'slide', min, max, def }`, `{ key, name, type: 'color', options: ['#c8402c'], def }` or `{ key, name, type: 'pick', options: [{ id, name, picture }], def }` (pictures sit in `public/people/`). `when(look)` can hide an item.
- `body.apply(root, heroId, look)` puts a look on the model. It runs on every step of a slider. `body.pose(root)` runs after every `mixer.update()`.
- `hero.look` is what the player made, `{ key: value }`, saved for the woman and the man separately.
