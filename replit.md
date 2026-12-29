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
- `src/city/`: `geo.js` = the map, ground height, terraces and stairs; `streets.js` = streets, kerbs, pavements and land; `worker.js` = builds each 400 m square; `facade.js` = how walls and ground look; `props.js`, `carshape.js` = trees, lamps, tanks, cars; `life.js` = walking people and moving cars; `sites.js`, `landmarks.js` = famous places; `city.js` = loads squares near the player; `occlusion.js`, `impostor.js` = speed; `sound.js` = all sound, made in code; `earth.js`, `tags.js` = the view from above; `time.js` = day, sunset, night; `space.js` = which place is already taken; `main.js` = page, controls, camera, picture effects.
- `public/city/`: map data, made by `tools/build-city.py`. Do not edit it by hand.
- `street.html`, `src/street/`: the older hand-made 235 m of Rainbow Street.
- `src/game/`: empty for now. Game rules go here. `src/city` and `src/street` must never import from it.
- `content/`: words and data. `characters.json` = who the 17 people are and their stories; it is not used by the code yet. Keep text the player reads here, not in code.

## Rules
- Phones first: thumb controls, text readable at 360 px wide, right-to-left Arabic.
- Look: realistic. No cartoon, low-poly or pixel art.
- No real shop names or logos without permission, and nothing copied or traced from Google Maps, Earth or Street View.
- Never delete the credits line at the bottom of the screen, or `CREDITS.md`.
- Anything new that stands in the city must ask `space.js` for its place first. Run both checks in the README after a change.
- After changing streets or houses, look at Rainbow Street, Downtown, Abdali and Sweifieh.
- Useful while testing: `/?low` = phone graphics, `/?at=640,64,1.2` = start at a place (metres east, metres south, direction).
