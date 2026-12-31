# How people move: hits, falls, food, paying

- `src/moves/layer.js` `mover(root, mixer, env)`: one per person. Plays recorded clips on top of the walking, eases them in and out, runs the cloth and the falling. The player's is `world.move`.
- `public/people/moves_m.bin`, `moves_f.bin`: the recorded clips for men and women. Made by `tools/moves/` (clips.py cuts, build.py writes) from the CMU motion capture and Microsoft Rocketbox.
- `ik.js` puts a hand or foot on an exact point. `blow.js` is one punch or kick, `ragdoll.js` a falling body, `cloth.js` the skirt of a robe (legs, ground and chair push it; `m.seat` is the chair).
- `src/shops/eat.js` fingers, cup, spoon, bites. `src/shops/deal.js` paying: note over, goods back.
- `src/missions/fight.js` combos, stepping to the target, hit-stop. Children can never be aimed at or hurt.

If the clips fail to load, sitting falls back to the older pose.
