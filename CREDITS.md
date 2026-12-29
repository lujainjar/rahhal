# Credits and licences

Keep the credits line on the screen. These are the terms of what is inside:
- **Map:** (c) OpenStreetMap contributors, Overture Maps Foundation, Microsoft. Buildings and roads are under ODbL: if you change the map data in a published game, share the changed data. https://www.openstreetmap.org/copyright
- **City map (`game/public/city`):** made from Overture Maps 2026-12-16 with game/tools/build-city.py. It is changed map data under ODbL, so it must stay free to share.
- **Hills of the city:** Copernicus GLO-30. (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA. All rights reserved.
- **How the streets look:** compared by eye with Mapillary street photos (CC BY-SA). No Mapillary or Google picture is inside the game.
- **Hills of street.html:** SRTM data courtesy of the U.S. Geological Survey.
- **People:** built on Microsoft Rocketbox, MIT. See `LICENSE-rocketbox.md`.
- **Objects and surfaces:** Poly Haven, CC0. Asphalt: asphalt_02 by Rob Tuytel.
- **Letters:** Aref Ruqaa, Tajawal and Mulish, loaded from Google Fonts (SIL Open Font License).
- **Code:** three.js, postprocessing, n8ao, Rapier, Vite, Express, compression. All free to use in this game.
- **Skills named `threejs-*` (`game/.agents/skills`):** Majid Manzarpour, MIT. Copied unchanged on 25 Dec 2026 from https://github.com/majidmanzarpour/threejs-game-skills

## View from above (game/public/earth)
- city, mid, region: contains modified Copernicus Sentinel-2 data 2026 (European Union, free to use with this credit). Fetched from the public sentinel-cogs archive; the four game/tools/earth-*.py scripts made them.
- globe: Blue Marble picture, NASA, taken from the npm package three-globe (MIT, Vasco Asturiano).
- earth/lights.webp: drawn from our own map files (OpenStreetMap contributors, Overture Maps) by game/tools/night-lights.mjs.
