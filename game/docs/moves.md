# How people move: hits, falls, food, paying

- `src/moves/layer.js` `mover(root, mixer, env)`: one per person. Plays recorded clips on top of the walking, eases them in and out, runs the cloth and the falling. The player's is `world.move`.
- `public/people/moves_m.bin`, `moves_f.bin`: the recorded clips for men and women. Made by `tools/moves/` (clips.py cuts, build.py writes) from the CMU motion capture and Microsoft Rocketbox.
- `ik.js` puts a hand or foot on an exact point. `blow.js` is one punch or kick, `ragdoll.js` a falling body, `cloth.js` the skirt of a robe (legs, ground and chair push it; `m.seat` is the chair).
- `src/shops/eat.js` fingers, cup, spoon, bites. `src/shops/deal.js` paying: note over, goods back.
- `src/missions/fight.js` combos, stepping to the target, hit-stop. Children can never be aimed at or hurt.

If the clips fail to load, sitting falls back to the older pose.

## Feet on steps and slopes
- `src/moves/ground.js` answers "what is under this shoe" from the triangles that are really drawn (near the player only). `src/moves/feet.js` puts each foot on it, bends the knees and lowers the hips. The same solver serves people with bones (`layer.js`) and the crowd (`src/city/life.js`: the nearest 4 on a phone, 12 on a computer; the rest are only lifted onto the surface).
- On stairs people go slower and take shorter steps: `stride()` for the speed, `feet.q` for the step length. Whoever plays a walking clip divides its speed by `feet.q`.
- After a change to streets, stairs or ground heights run `node tools/check-feet.mjs all` (one minute). `FPS=15` before it acts like a slow phone. Known to fail: place 23 (a 63 cm ledge in the map) and by a hair place 21, `man`.
- `geo.floor` in `src/city/geo.js` forgets the 42 cm by which the ground under stairs is lowered; `use()` in ground.js repairs that at run time. If geo.js is ever corrected, set `geo.stepsKnown = true` there.

## The jump
- `src/moves/jump.js` (only the player). `main.js` moves the body (`UP`, `G`: 60 cm high, 0.59 s), jump.js plays the recorded clip in step with it: arms back and knees bent (0.15 s standing, 0.09 walking, 0.045 running), off the ground, knees up, feet reach for the ground just as it comes, knees take the landing (deeper after a high fall, `feet.sink`).
- Clips `jump`, `hop`, `leapL`, `leapR` in `moves_m.bin` / `moves_f.bin`, from the CMU recordings 16_03, 16_07, 16_10, 49_04, 49_05: `python tools/moves/jump.py public/people` writes them again. The rest of those files stays as it is.
- `DOWN` in jump.js says where in the walking and running clip each foot comes down. New main characters or walking clips need new numbers.

## Hands round things
- `src/moves/hold.js`: `bar(b, 'R', r)` works out once how this hand closes round a bar of radius r (every finger bends until it touches, the thumb comes from the other side). `hold(b, 'R', at, up, k, g, { face, pole })` brings the hand there in the line of the forearm. `round(m, 'R', r)` is the same for a cup or a sandwich held with `grasp`. `shut()` sets fingers at once for bodies without a mover (drivers, passengers). `EASY` is a hand that does nothing.
- `m.hands.R` takes a word ('fist', 'flat', 'pinch', 'spoon') or such a shape; the fingers glide from one to the next. Fingers bend with PLUS around z: until 31 Dec 2026 it was minus and every closed hand was bent backwards.
- `src/story/handover.js`: the suitcase from hand to hand and into the boot, about 15 s. `src/story/boot.js` cuts the lid out of the taxi's full model along its seams (numbers `LID`: a new taxi model needs new ones).
