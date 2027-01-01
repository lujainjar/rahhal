# Amman city game

A 3D browser game world of almost all of Amman. The player walks through it now, and later plays one short mission and learns how to act like a local, with two Jordanian guides: Raneem (on foot) and Abu Laith (yellow taxi). Made by a team of three for the "Build Local, Ship Live" sprint.

**Order:** the city and its look first, then the mission and the stories. Other cities only after the competition.

**The goal:** 10 people who are not on the team play one full round, on their own phones, without help. A round takes 4 to 6 minutes.

This repo is public: never put keys, passwords or personal details in it.

## How to work
- The project is in `game/`. The top `index.html` and `play/` are built files for GitHub Pages, made by `npm run pages`. Never edit them by hand.
- Make small changes, and keep the game playable after each one. Say what you will change before a big change.
- Explain in simple, short words.
- Read `game/docs/PLAN.md` before planning. `docs/MISSION-NOTES.md` has the paused mission, `docs/PROMPTS.md` has ready messages for Replit's Agent.
- Skills are in `game/.agents/skills`. Load `live-like-a-local` for anything about people, missions or Jordanian culture. Ignore the starter template inside `threejs-gameplay-systems`: this project has its own setup.

## Stack
- Plain JavaScript modules, Vite, npm. No TypeScript, no React, no database unless asked.
- three.js 0.180, Rapier 0.19.3 (only the old street), n8ao and postprocessing. These versions are tested together. Do not upgrade them.
- In `game/`: `npm run dev` (port 5000), `npm run build`, `npm run start` (small Express server that serves `dist`).

## Files in game/
- `src/city/`: `geo.js` = the map, ground height, terraces and stairs; `streets.js` = streets, kerbs, pavements and land; `worker.js` = builds each 400 m square; `facade.js` = how walls and ground look; `props.js` = trees, lamps, tanks and the car paint; `cars.js` = the 13 kinds of cars, their real speeds and weights; `life.js` = walking people and moving cars; `sites.js`, `landmarks.js` = famous places; `city.js` = loads squares near the player; `occlusion.js`, `impostor.js` = speed; `sound.js` = all sound, made in code; `earth.js`, `tags.js` = the view from above; `time.js` = day, sunset, night; `space.js` = which place is already taken; `main.js` = page, controls, camera, picture effects.
- `public/city/`: map data, made by `tools/build-city.py`. Do not edit it by hand.
- Buses: `src/city/buses.js` = lines, moving buses, stations, riding; `busshape.js` = the bus and stop shapes; `busui.js` = prompt, pins and the map of all lines. Data: `public/bus/lines.json` and `stops.json`, made by `tools/bus/1-stops.py` and `2-build.mjs`; stops and times are the operator's own; `tools/bus/stations.json` only gives clean English names for the fast bus stations. For other code: `world.buses` has `routes`, `stops`, `list` (every bus with x, z, yaw, v), `near`, `riding`, `on((what, bus) => ...)`. `life.others` holds big things that cars must not hit; add yours each frame after `buses.update`.
- Traffic lights: `src/city/lights.js` = timing and who stops, `lightposts.js` = poles and lamps. Places: `public/city/lights.json`, made by `node tools/lights.mjs`; run it again when streets, houses or bus stops change.
- `src/drive/`: getting in, driving, stealing, crashes and police. `physics.js` how a car moves, `ground.js` what it hits, `hero.js` the car you sit in, `police.js`, `carsound.js`. The yellow path (`path.js`) leads to the place of `hud.goal(title, text, [x, z])` by itself. **Rule for every new mission: each step that sends the player somewhere gives its place**, `k.go(at, text)` or `k.goal(text, at)` in the gang missions; somebody who runs away is a pin `foe0`. Then run `tools/check-path.mjs`. Missions use `window.world.drive` (car, spawn, buy, bought, enter, leave, remove, on, bot, route) and `window.world.police` (stars, set). Test: `node tools/cars/test-physics.mjs`.
- `public/cars/`: the car models, made in Blender by `sh tools/cars/run.sh public/cars`. Change the shapes in `tools/cars/shapes.py`, not the .glb files. Makers, logos and model names are made up: names and prices are in `src/city/showroom.js`, logos and number plates are drawn in `src/city/plates.js`. Never use a real car maker.
- Abu Laith's taxi has a real inside: `tools/cars/taxi_inside.py` builds it, `taxi-labels.html` holds everything that is written or drawn on it (`sh tools/cars/labels.sh` makes the picture again). `src/drive/hero.js` shows the pieces called `cabin...`. It was built after photos of real Amman taxis; the names and the star mark are invented.
- `src/ui/`: everything on the screen that is not 3D (`hud.js`, `minimap.js`, `menu.js`, `style.css`). Read `src/ui/README.md` before adding anything to the screen.
- `src/taj/`: Taj Mall in Abdoun (RAH-62). `plan.js` = outline, five floors, doors on the hill's own heights, shops, walking; `things.js` = what stands on the floors; `outside.js`, `inside.js` = how it looks; `play.js` = lifts, seats, orders, film, carousel. It uses the materials, shop fronts and boards of `src/abdali/`. Test: `node tools/check-taj.mjs`.
- `street.html`, `src/street/`: the older hand-made 235 m of Rainbow Street.
- `src/game/`: missions, shops and money. `src/city` and `src/street` must never import from it. `wallet.js` = dinars, `desk.js` = one mission at a time.
- `src/alive/`: the city lives by a clock. `clock.js` = one game minute is one real second, and the light follows; `weather.js` = rain, umbrellas, wet streets; `people.js` = how busy it is at each hour, errands, and five neighbours with a day of their own; `hours.js` = when shops are open; `ramadan.js`, `wedding.js`, `sounds.js`; `index.js` = the calendar. The phone app "Amman today" starts everything by hand. **While a mission runs the clock stands, it does not rain and every shop is open** (`src/game/desk.js` knows), so a mission must take the desk. With `?time=day` the clock stands too: use it for tests of other things. For missions and tests: `world.alive.show.rain()`, `.wedding()`, `world.alive.clock.to(18, 4)`.
- `src/civil/`: the Civil Status and Passports office in Tabarbour. `plan.js` = places and walking (the map worker uses it too), `look.js` = how it looks, all made in code, `folk.js` = the clerks, the visitors who come and go, and the sounds, `play.js` = what you can do there, `photo.js` = the photo booth and the ID card, `mission.js` = "Abu Saleem's papers" (words: `content/papers-lines.json`, no recordings yet). For another mission: `world.civilPlace` (see the top of `play.js`): `.spots`, `.window(6)` and `.hook.set(place, { label, press })`. Closed at night. Test: `node tools/check-civil.mjs`.
- `src/opening/`: the first mission, Um Khaled's lunch. `index.js` reads from top to bottom, `drive.js` = what makes the coffee drive hard (the closed street, speed bumps, the cat, the children), `card.js` = the score. A street with `r.works = true` is closed: traffic and the yellow path go round it. Lines without a real choice go on by themselves (`src/story/more.js`), and `src/missions/look.js` keeps the camera clear of doors and walls.
- `src/missions/`: the Five O'Clock Gang. `jobs.js` the 9 jobs, written like a script, `kit.js` what a job can do (go, talk, fight, car, fail), `race.js` the street race, `people.js` the men, `fight.js` fists and the slipper, `blows.js` the moves. Words: `content/gang-lines.json` (Arabic for a man and a woman player), voices with `npm run voices`. Only one mission at a time: `src/game/desk.js`. For tests: `window.world.gang.begin(world.gang.jobs[4])`.
- `src/fight/`: weapons (`arms.js`), the weapon wheel and the bag (`wheel.js`), jail (`jail.js`, its shape in `jailbuild.js`), the man who sells weapons (`index.js`). The blows and shots are in `src/missions/fight.js`. Children can never be aimed at or hurt: keep it so. The jail stands where the real prison of south Amman is; its name and everything inside are invented. For tests: `await world.jail.enter(2)`, `world.jail.release('Test')`, `world.bag.add('pistol')`.
- `src/deadsea/`: the two races at the Dead Sea, a place of its own (the real road, 13 km from our map). Data: `public/deadsea/`, made by `tools/build-deadsea.py`.
- `src/shops/`: the walk-in shops: rooms, furniture, sellers, sitting, ordering, eating. No teleporting: the houses are really open. Where the rooms are: `src/city/roomlist.js`; how the wall and the floor are cut open: `src/city/rooms.js`; what can be ordered: `content/menus.json`; who works there: `content/shops.json`.
- Shops of the whole city: `public/city/rooms.json` (8,700 rooms, made by `tools/shops-1-places.py` then `tools/shops-2-rooms.mjs`; run the second one again when houses or streets change). `src/shops/kinds.js` = one room builder for each of 23 kinds, `names.js` = invented names, `trade.js` + `content/goods.json` = buying and selling, `care.js` = dusty clothes and haircut, `src/game/bag.js` = what the player carries. Only shops near the player are built, a little in every picture.
- Car showrooms: kind `cars` of the same rooms. `src/shops/carstock.js` = what is sold and `SCALE` = how cheap (game price = real price x SCALE), `src/shops/showcars.js` = the cars inside, `src/game/garage.js` = the player's own cars, kept between visits (`world.garage`). When `src/city/showroom.js` and `drive.buy()` exist, names, prices and cars come from them.
- `src/game/voice.js`: plays the characters' Arabic lines; its top comment lists the calls. `content/voice-lines.json` = every line in Jordanian Arabic, `content/voice-cast.json` = how each person sounds, `public/voice/` = the recordings. If you change an English line in the missions, change `en` in voice-lines.json too, then run `npm run voices` to see what is missing. `tools/voices.mjs` makes the recordings with ElevenLabs; its key stays in Secrets, never in the repo.
- `content/`: words and data. `characters.json` = who the 17 people are and their stories; it is not used by the code yet. Keep text the player reads here, not in code.

## Rules
- Phones first: thumb controls, text readable at 360 px wide, right-to-left Arabic.
- Look: realistic. No cartoon, low-poly or pixel art.
- No real shop names or logos without permission, and nothing copied or traced from Google Maps, Earth or Street View.
- Never delete the credits line at the bottom of the screen, or `CREDITS.md`.
- Anything new that stands in the city must ask `space.js` for its place first. Run both checks in the README after a change.
- After changing streets or houses, look at Rainbow Street, Downtown, Abdali and Sweifieh.
- Useful while testing: `/?low` = phone graphics, `/?at=640,64,1.2` = start at a place (metres east, metres south, direction).
