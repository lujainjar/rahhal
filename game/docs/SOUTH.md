# Petra and Wadi Rum

Two places of their own. Nothing generic is shared between them: each has its own ground, rock, plants, light, people, clothes, animals and sounds. Tickets: RAH-169 to RAH-181.

**Rule:** the ground comes from real height data and real paths. Nothing famous is invented. If a fact is not known, write it here as open; do not guess.

## Mohammad's photos: what the game must match
His photos are not in this public repo. They show:
| Photo | What must be the same |
|---|---|
| Treasury through the Siq, at night | The gap between two leaning walls, wider in the middle; smooth bulging rock in bands; small hollows in the left wall; the Treasury lit pink, off-centre, cut off by the right wall; paper bags with candles along both sides of a sandy floor |
| Street of Facades | Two levels: smooth caves below with a rock pillar, square tomb fronts with small doors above; stepped rows over the doors; round weathered tops; pink sand; oleander with pink flowers; a white dog |
| Wadi Rum mountains | Three dark red mountains, cut by upright cracks and thin level bands; a skirt of fallen sand and stone; flat orange-red sand with many crossing tyre tracks and footprints; small dry bushes; a pale moon in a clear evening sky |
| Dome camp | Blue domes of triangles on round stone bases, a light door, railings; a raised wooden path with low warm lamps; red sand; dark flat mountains behind |

His other photos show Amman, Jerash, the Dead Sea, a canyon with water, a castle and the green north. They are not for these two places.

## Sizes
| What | Size | Source |
|---|---|---|
| Treasury | 24.90 m wide, 4.70 m more in the cutting at the sides, 38.77 m high to the top of the urn | archnet.org/sites/10364 |
| Treasury, top | six columns round the tholos, urn about 11 feet (3.4 m) | library.biblicalarchaeology.org |
| Siq | about 1,200 m long, about 3 m at the narrowest | needs a better source |
| Monastery | 47 m wide, 48.3 m high (other sources: 43 x 30.5 m, archnet.org/sites/10365) | pdtra.gov.jo |
| Theatre | 95 m wide, orchestra 24.6 m, opens to the north-east. In the game 49 rows, 47.5 m from the middle to the last | |
| Royal Tombs | Palace Tomb 49 x 46 m, Corinthian 27.55 x 28 m, Silk 10.8 x 19 m | |
| Qasr al-Bint | 28 m square, 23 m high | |
| Arches | Um Fruth 15 m, Burdah 35 m, Little Bridge 7 m | |
| Monastery trail | more than 800 steps, 220 m above Qasr al-Bint | Fodor's, Rough Guides |
| Burdah bridge | sources disagree: about 80 m above the rock round it, or 35 m high. Open | Lonely Planet, Inspiring Vacations |
| Khazali Canyon | about 100 m long | Inspiring Vacations |

## Places (north, east)
- Monastery 30.33778, 35.43111 (Wikipedia)
- Wadi Rum visitor centre 29.63924, 35.43537 (a travel blog: check on the map)
- The mountain of the Seven Pillars was called Jabal al-Mazmar before. It has nothing to do with the book of Lawrence. Many people can only count five pillars.
- "Lawrence's Spring" is often mixed up: Ain Shalaaleh is the one he wrote about, Ain Abu Aineh is another. The guide in the game can tell this.

## People
- Petra: the Bdul, the Ammarin and the Sa'idiyyin still use caves and cisterns near Petra (UNESCO). The town beside it is Wadi Musa.
- Wadi Rum: the Zalabieh of Rum village guide visitors; Zuwaydeh is a family name there too.
- There are real quarrels between tribes about Petra. The game takes no side and gives no person a real tribe's or family's name without asking.
- Food and customs: coffee, tea on a wood fire, zarb (meat and vegetables cooked under the sand), the rababah.
- The dialect of Petra and that of Wadi Rum are not the same, and not that of Amman. Somebody from the south must read the lines before we call them right.

## Facts and history (RAH-182)
`content/south-facts.json`: 17 places. Each has `sign` (what you read on a board there), `told` (what somebody who stands there says) and `sources`. `open`: what historians do not agree on, or what is often mixed up.
- Every famous place gets a low stone board with the sign, in the language of the game, big enough to read on a phone.
- The same place has a person who tells `told`, in an own voice. They add a joke, never a made-up fact.
- What you read or heard is kept on the phone. Read all in one place: respect.
- New facts only with a source in the file.
- `told` is not yet read by somebody from the south.

- Every fact is always shown in Arabic and in English, in both languages of the game (Mohammad's wish).

## How it is made (`src/south`)
- `world.south.travel.go('petra' | 'rum' | 'amman', start)` goes there with the loading screen; `world.south.to()` does the same without it. `starts.js`: what the menu offers.
- `petra.js`, `rum.js`: what stands there (built with `carve.js`, `cliff.js`). `folk.js`: people, talks, stalls, boards, visitors. `quests.js`: the 17 missions, one list with steps (go, read, picture, talk, act). `animals.js` and `tools/build-animals.py`: camels, donkeys, goats. `spots.js`: names for the goal and the small map.
- Made up, not copies of real ones: both camps, the houses of the village, the stalls, all people, and the worn writing on the three stones (it says nothing).
- No line was read by somebody from the south yet: `checked: false` in `content/south-lines.json`.
- `plan.js`: the ground, metre for metre, with no pictures in it. `gorge.js`: the Siq. `look.js`: the rock and sand of each place. `ground.js`: rings of points round the player. `siq.js`, `treasury.js`, `stop.js`: what stands there.
- Both places are real size and stand outside the map of Amman: `world.far` says so to the camera, the haze and the yellow path.
- Petra by Night: `candles.js`. From dusk to dawn, every night.
- Nothing is loaded before somebody goes there, and only one place is in memory.

## Order
1. The land of both places, and the way there and back (RAH-169, 170)
2. The Siq and the Treasury (RAH-171), then the rest of Petra (RAH-172, 173)
3. The landmarks of Wadi Rum and the camps (RAH-176, 177)
4. People, voices and missions (RAH-174, 175, 178, 179, 181), night, dust and stars (RAH-180)
Each step is playable on a phone before the next one starts.

## The Dead Sea (RAH-195)

- Land: `tools/build-sea.py` makes `public/south/sea.*` from the real heights of `public/deadsea` (5 km of shore below the Panorama road). North, south and the far shore are made up and far away. Heights are lifted by 900 m, so the water is at 460. Zero point: the edge of the water on the beach.
- `sea.js`: water, salt, white island, pans, pillars, pier, beach, mud pool, hotel (made up), poles with the old water levels. `float.js`: floating, mud on people, guests of the beach. `play-sea.js`: the missions you play.
- Looks: after Mohammad's pictures (white lines of salt on brown sand, heads of salt, turquoise to dark blue, round pans, island with a dead tree, somebody who reads a newspaper on the water).
- Water levels: Wikipedia, Dead Sea: 1980 −400, 1997 −411, 2010 −423, 2016 −430.5; today about −440.

The film of the Dead Sea (RAH-196): Hatem walks up to you (`walkUp` in `folk.js`) and offers it for 5 JD; he has the voice of the men in Petra and Wadi Rum. The narrator is somebody else (`so-rawi`). Words: `content/south-films.json`. Music: `tools/make-sea-music.py`, quieter while somebody talks.
