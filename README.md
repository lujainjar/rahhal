# Amman city game

A 3D walk through almost all of Amman, 22 km by 21 km: walk, run, fly, or zoom out until you see the whole Earth. It is a work in progress for a game, not the finished game.


![A street in Weibdeh](screenshot-street.jpg)

![The city from above](screenshot.jpg)

## Start here (31 December 2026)

The game now lives on GitHub. Ahmad is resting and Lujain carries on from here. Nobody else changes it in the meantime, and the zip files used before get no new work.

- **The newest code** is in Lujain's repo, [lujainjar/rahhal](https://github.com/lujainjar/rahhal/tree/lujain), on the branch `lujain` (its `main` is empty).
- **The public page** https://khawajajr.github.io/rainbow-street-test/ comes from the `main` branch of Ahmad's repo, [Khawajajr/rainbow-street-test](https://github.com/Khawajajr/rainbow-street-test). Pushing to `lujain` does not change it.

**Still open**

1. Nobody has tested it on an iPhone.
2. The kerbs are wavy near the fast bus stop.
3. There are walls along line 99.
4. A zebra crossing is missing at that stop.
5. A few steep hills have rows of walls.
6. The overlap check below still reports TROUBLE 5 (bushes inside bushes, and awnings inside trees). It should be 0.

**How to test**

Run `npm run dev` in `game/`, open the page and play from the start: pick a language, watch or skip the film, pick a character, press Start. Then try it on a phone. After a change, run the checks below. Some other `tools/check-*.mjs` scripts open a hidden browser and need a helper file that is not in this repo, so they do not run from a fresh copy.

## Controls

| | Computer | Phone |
|---|---|---|
| Move | Arrow keys or WASD | Round pad |
| Get in or out of a car | G | Button |
| Drive | W gas, S brake and back, A and D steer, Space handbrake, H horn | Round pad steers, buttons Gas, Brake, Slide, Horn |
| Run | Shift | Run button |
| Jump | Space | Jump button |
| Look around | Drag | Drag |
| Zoom, up to the whole Earth | Scroll, or − and + | Pinch |
| Fly | F, then E up and Q down | Fly button |
| Land somewhere, from above | Double-click | |
| Day, sunset, night | T | Menu, Settings |
| Sound on or off | M | Menu, Settings |
| Go in, talk, use | E | The button that appears |
| Pick an answer | 1, 2, 3 | Tap it |
| Menu: missions, places, settings | Esc | Menu button |

Places in the menu jumps to famous places (a click on the round map opens it too). If it is slow, add `?low` to the end of the address for lighter graphics.

## Run it on your computer

You need [Git](https://git-scm.com/downloads) and [Node.js 22 or newer](https://nodejs.org).

```
git clone -b lujain https://github.com/lujainjar/rahhal.git
cd rahhal/game
npm install
npm run dev
```

Then open http://localhost:5000. The page reloads by itself when you change the code.

Add `street.html` to the address for the older hand-made 235 m of Rainbow Street.

## Save your work

1. Before you start: `git pull`
2. Change something inside `game/` and look at it in the browser.
3. To check that it builds: `npm run build` in `game/`.
4. Save and send it: `git add -A`, `git commit -m "What I changed"`, `git push`

You need to be added to the repo to push: the owner does that in Settings, Collaborators. Both repos are public, so never put keys, passwords or private notes in them.

**Update the public page:** in `game/`, run `npm run pages`, which rebuilds `index.html` and `play/` in the top folder (never edit those by hand). Then those files and your changes have to reach `main` of Ahmad's repo. Ask Ahmad before doing that.

## What is where

| Folder | What |
|---|---|
| `game/src/story/`, `game/src/intro/` | The story and its talks, and the film at the start |
| `game/src/shops/`, `game/src/missions/` | Walk-in shops, and the gang missions |
| `game/src/city/` | The city: streets, houses, people, cars, sound, camera |
| `game/src/drive/` | Cars you can drive or steal, crashes, and the police |
| `game/tools/cars/`, `game/public/cars/` | The 13 cars, modelled in Blender, and the finished models |
| `game/src/ui/` | Everything on the screen: round map, menu, talk box, wanted stars, speed. How to use it: its README |
| `game/public/` | Map data, pictures and 3D models |
| `game/content/` | Places in the list, which people walk around, and their stories |
| `game/docs/` | The plan, the mission draft, and messages for Replit's Agent |
| `game/tools/` | Scripts that made the map data, and the checks below |
| `game/src/street/`, `game/street.html` | The older Rainbow Street |
| `index.html`, `play/` | The built page behind the play link |

`replit.md` says more about each file and the rules we follow. Replit and other AI helpers can read it too.

## Checks after changing the city

Run these in `game/`:

- `node tools/check-overlaps.mjs src/city public 40`: do things stand inside each other? TROUBLE must be 0.
- `node tools/check-airport.mjs`: walks through the airport. You want "stuck 0".
- `node tools/check-lights.mjs`: the traffic lights. After moving streets, houses or bus stops run `node tools/lights.mjs` first.
- `node tools/check-shops.mjs`: walks into shops of every kind, buys, sells, uses the barber and the laundry, and checks the money. It opens a hidden browser: how to start it is at the top of the file.
- `node tools/check-path.mjs`: plays into every mission and looks if the yellow path shows wherever a step has a place to go. Run it after adding a mission. It opens a hidden browser: how to start it is at the top of the file.
- `node tools/check-ground.mjs src/city public 5`: do houses sink into the ground? There must be no line about a window in the ground or a street through a house.

## What is real and what is made up

Real: the streets and their names, building outlines, hills and parks, from open map data. Made up: most building heights, windows, balconies, shops, signs, trees and terraces. The famous places are first versions, shaped by hand.

## Licences

See [CREDITS.md](CREDITS.md). The map data stays under its open licence (ODbL), and the credits line on the screen must stay. We have not chosen a licence for our own code yet.
