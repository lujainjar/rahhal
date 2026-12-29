# Amman city game

A 3D walk through almost all of Amman, 22 km by 21 km: walk, run, fly, or zoom out until you see the whole Earth. It is a work in progress for a game, not the finished game.

**Play it:** https://khawajajr.github.io/rainbow-street-test/

![A street in Weibdeh](screenshot-street.jpg)

![The city from above](screenshot.jpg)

## Controls

| | Computer | Phone |
|---|---|---|
| Move | Arrow keys or WASD | Round pad |
| Run | Shift | |
| Jump | Space | Jump button |
| Look around | Drag | Drag |
| Zoom, up to the whole Earth | Scroll | Pinch, or − and + |
| Fly | F, then E up and Q down | Fly button |
| Land somewhere, from above | Double-click | |
| Day, sunset, night | T | Night button |
| Sound on or off | M | Mute button |

The list at the top right jumps to famous places. If it is slow, add `?low` to the end of the address for lighter graphics.

## Run it on your computer

You need [Git](https://git-scm.com/downloads) and [Node.js 22 or newer](https://nodejs.org).

```
git clone https://github.com/Khawajajr/rainbow-street-test.git
cd rainbow-street-test/game
npm install
npm run dev
```

Then open http://localhost:5000. The page reloads by itself when you change the code.

Add `street.html` to the address for the older hand-made 235 m of Rainbow Street.

## Work on it together

1. Before you start: `git pull`
2. Make your own branch: `git checkout -b my-change`
3. Change something inside `game/` and look at it in the browser.
4. Save and send it: `git add -A`, `git commit -m "What I changed"`, `git push -u origin my-change`
5. Open a pull request on GitHub, so the others can look before it goes in.

You need to be added to the repo to push: the owner does that in Settings, Collaborators.

**Update the play link:** in `game/`, run `npm run pages`, then commit and push the result to `main`. It takes a few minutes to show. Never edit `index.html` or `play/` in the top folder by hand, that command makes them.

## What is where

| Folder | What |
|---|---|
| `game/src/city/` | The city: streets, houses, people, cars, sound, camera |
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
- `node tools/check-ground.mjs src/city public 5`: do houses sink into the ground? There must be no line about a window in the ground or a street through a house.

## What is real and what is made up

Real: the streets and their names, building outlines, hills and parks, from open map data. Made up: most building heights, windows, balconies, shops, signs, trees and terraces. The famous places are first versions, shaped by hand.

## Licences

See [CREDITS.md](CREDITS.md). The map data stays under its open licence (ODbL), and the credits line on the screen must stay. We have not chosen a licence for our own code yet.
