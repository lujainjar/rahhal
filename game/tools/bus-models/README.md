# The two buses of Amman (Blender models), 31 Dec 2026
Files for the game: `public/bus/brt.glb` (fast bus) and `city.glb` (city bus); `brt-1k.glb` and `city-1k.glb` are the same with a smaller paint sheet, for phones. Names and places: BUS-MODEL.md.

## Build again
    node paint.mjs <paint folder>                                       # paint.html draws the paint (font Tajawal inside, SIL Open Font License)
    python -W ignore build_buses.py <paint folder> <out folder>          # bpy 5.3.1; add `quick` to skip the soft shade
    python pack.py <out>/brt.glb brt.glb 2048 ; python pack.py <out>/brt.glb brt-1k.glb 1024

## Sizes and weight
| | fast bus | city bus |
|---|---|---|
| length, width, height | 12.0 x 2.55 x 3.17 m | 9.27 x 2.35 x 3.15 m |
| axles z / wheel middle x | 3.3, -2.6 / 1.10 | 2.05, -2.35 / 1.00 |
| doors (right side), middle z | 4.95, 0.35 | 3.35, -0.30 |
| seats besides seat_me, seat_him | 29 | 18 |
| triangles body + glass | 39,308 | 30,236 |
| middle model (`mid`: same outside, simple inside, drawn with `glass`) | 7282 | 6740 |
| far model / wheel / leaf | 528 / 1,224 / 268 | the same |
A whole near bus with wheels and doors: 17 draws. The old one: about 7,000 to 8,000 triangles, 16 to 20 draws.

## What the shapes follow (looked at only, nothing copied into the game)
- Real buses: the fast bus is a 12 m two-door city bus (fleet: https://hurriyetdailynews.com/otokar-wins-major-bus-contract-in-amman-168410), sizes from https://commercial.otokar.com.tr/OtokarTicari/media/Otokar-Ticari/pdf/pdf-en/kent-en.pdf ; the city bus sizes from https://www.transbus.org/construc/otokar_vectio-c.html
- Photos: https://commons.wikimedia.org/wiki/File:BRT_in_Amman,_Jordan_1.jpg (to 5), https://commons.wikimedia.org/wiki/File:Amman_Bus_1.jpg (3, 4), and image searches for "باص عمان من الداخل" and "الباص السريع عمان".

## Our own marks instead of the real ones
- Round mark with hills: front under the glass, back left of the lettering (both buses), both sides of the city bus.
- Skyline on the lower rear sides: own drawing (columns, theatre, minaret, houses).
- Lettering is only "عمّان / AMMAN", "الباص السريع", "BRT" in Tajawal. No operator, maker or authority names. Plates are invented.

## Guesses
Seat rows (numbers and places), notices, dashboard details, underside, and the exact blue and maroon.
