# Credits and licences

Keep the credits line on the screen. These are the terms of what is inside:
- **Map:** (c) OpenStreetMap contributors, Overture Maps Foundation, Microsoft. Buildings and roads are under ODbL: if you change the map data in a published game, share the changed data. https://www.openstreetmap.org/copyright
- **City map (`game/public/city`):** made from Overture Maps 2026-12-16 with game/tools/build-city.py. It is changed map data under ODbL, so it must stay free to share.
- **Where the shops are (`game/public/city/rooms.json`):** the place and kind of each shop come from Overture Maps places (CDLA Permissive 2.0), matched to our house walls with game/tools/shops-1-places.py and shops-2-rooms.mjs. All shop names in the game are invented; no real name is in the file.
- **Hills of the city:** Copernicus GLO-30. (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA. All rights reserved.
- **Bus lines (`game/public/bus`):** lines, numbers, fares, stops, stop names and times follow the public route map (https://ammanbus.jo/ar/routes) and trip site (https://online.ammanbus.jo) of the operator, Vision City Bus, read on 29 and 30 Dec 2026, laid on our OpenStreetMap streets. A few more stops: OpenStreetMap contributors, through Overture Maps (ODbL). Some English station names: Wikipedia, "Amman Bus Rapid Transit" (CC BY-SA). This is not an official app of the bus company. Its name and logo are protected: do not put them on the buses without written permission.
- **How the streets look:** compared by eye with Mapillary street photos (CC BY-SA). No Mapillary or Google picture is inside the game.
- **Hills of street.html:** SRTM data courtesy of the U.S. Geological Survey.
- **Dead Sea road (`game/public/deadsea`):** road (c) OpenStreetMap contributors via Overture Maps (ODbL); heights Copernicus GLO-30, (c) DLR, Airbus, ESA. The drift lot is made up. The gang (6 men) is built on Microsoft Rocketbox like the other people.
- **People:** built on Microsoft Rocketbox, MIT. See `LICENSE-rocketbox.md`. The shop window dummies in Abdali are made from the same people.
- **Cars:** our own models, made in Blender with `game/tools/cars`. Abu Laith's taxi with its inside is our own work too: photos of real Amman taxis were only looked at, and no ready model or picture was used. The makers, logos and model names are invented. Number plates follow the layout used in Jordan, drawn by our own code, with made-up numbers.
- **Petra and Wadi Rum (`game/public/south`):** heights Copernicus GLO-30, (c) DLR, Airbus, ESA; colours: contains modified Copernicus Sentinel-2 data 2026; the line of the Siq and the places of the landmarks (c) OpenStreetMap contributors (ODbL, `game/tools/south-map.json`); rock and sand from Poly Haven, CC0: cliff_side, rock_boulder_cracked, aerial_sand, sandy_gravel_02. Made by `game/tools/build-south.py`. The Treasury is built by code after its published sizes (game/docs/SOUTH.md).
- **Objects and surfaces:** Poly Haven, CC0. Asphalt: asphalt_02 by Rob Tuytel.
- **Letters:** Aref Ruqaa, Tajawal and Mulish, loaded from Google Fonts (SIL Open Font License).
- **Letters on the shop signs at the First Circle and Rainbow Street (`game/src/shops/fonts`):** Rakkas, Lalezar, Marhey, Lemonada and Reem Kufi, from the @fontsource packages, all SIL Open Font License 1.1.
- **Code:** three.js, postprocessing, n8ao, Rapier, Vite, Express, compression. All free to use in this game.
- **Skills named `threejs-*` (`game/.agents/skills`):** Majid Manzarpour, MIT. Copied unchanged on 25 Dec 2026 from https://github.com/majidmanzarpour/threejs-game-skills

## View from above (game/public/earth)
- city, mid, region: contains modified Copernicus Sentinel-2 data 2026 (European Union, free to use with this credit). Fetched from the public sentinel-cogs archive; the four game/tools/earth-*.py scripts made them.
- globe: Blue Marble picture, NASA, taken from the npm package three-globe (MIT, Vasco Asturiano).
- earth/lights.webp: drawn from our own map files (OpenStreetMap contributors, Overture Maps) by game/tools/night-lights.mjs.

## Sounds
See game/public/sfx/CREDITS.md (Kenney, CC0; ElevenLabs sound effects).
Character voices (`game/public/voice`): made with ElevenLabs on the team's paid plans. Um Khaled's is a voice designed for this game; the others were picked in ElevenLabs.  

## Recorded body movement
- Punches, kicks, falls and getting up: CMU Graphics Lab Motion Capture Database. "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- Sitting, standing up and other everyday moves: Microsoft Rocketbox animations (MIT, see LICENSE-rocketbox.md).
