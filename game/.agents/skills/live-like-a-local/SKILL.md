---
name: live-like-a-local
description: How to add people, conversations, mission steps and places to the Live like a local game, and the Jordanian culture rules to follow. Use for any work on characters, dialogue, missions, challenges, Arabic text or things on Rainbow Street.
---

# Live like a local

## People
- Who they are, their stories and what they say: `content/characters.json`. Never change a name, age, job or story without asking the team.
- Who stands or walks where: `content/people.json`. `at` is metres along the street, `side` is -1 or 1, `off` is metres from the middle of the road, `turn` is the direction they face.
- To find a person in the game: `world.people.all.find(p => p.c.who === 'um-khaled')`, then use `.x` and `.z`. Some walkers appear twice, so mission people must be the ones with role `stander` or `seller`.
- "Near enough to talk" is about 2.5 metres.

## Mission steps
Write steps as data in `content/mission.json`, and keep one small engine in `src/game/` that plays any step. A step has: who, where, what they say, the player's choices, what each choice changes, and the next step. Then anyone on the team can edit the story without touching code.

## Tone
- The joke is always on the situation or on the player's mistake. It is never on Jordanians, accents, religion, poverty or where a family comes from.
- A wrong choice gets a funny, warm reaction and teaches the right one. It never ends the game.
- Each person has one funny habit. Use it once per talk, not in every line.

## Arabic
- Jordanian spoken Arabic, not formal Arabic. Show Arabic first, then the English meaning.
- Mark every new Arabic line `"checked": false`. Only a person on the team may change it to true.
- Set `dir="rtl"` and `lang="ar"` on Arabic text. The fonts are Tajawal for text and Aref Ruqaa for titles.

## Facts
- Do not invent prices, bus routes, opening times or history. If one is needed, put `"check": "what to check"` beside it and tell the user.
- Shops on the street are invented. Keep them invented unless the team has permission from the real shop.
