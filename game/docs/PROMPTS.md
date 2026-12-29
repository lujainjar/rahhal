# Messages to paste into Replit's Agent

Send one at a time. Test on a phone before you send the next one. Start in Free Mode and switch to Power only when it gets stuck.

## 1. First message
(The hosting on Replit is on hold for now, 29 Dec. The game is in the folder `game/`, so the files named here are in it.)

**If this is a new Replit project** (you imported this repo from GitHub, or a ZIP):
> Read replit.md, game/docs/PLAN.md and the skill live-like-a-local. This is an existing project, so do not rebuild it or change its stack. Only make it run here with `npm run dev` in the folder `game` on port 5000, show me the preview, and tell me what you had to change. Do not build anything new yet.

**If you already have the older version in Replit** (upload the ZIP into the project first, so nothing you set up is lost):
> I uploaded a newer version of this project as a ZIP. Make a checkpoint first. Then unpack it over the project. Keep my Secrets, deployment settings and anything in src/game that I changed, and show me every file where my version and the new one both changed. Then run it on port 5000.

## 1b. Real jobs to do in Replit now
> Publish this as Autoscale and give me the link, so I can open it on my phone.

> I opened the link on my phone. Here is what I saw: (write it). Use the skill threejs-debug-profiler, open `/?low`, and make the city smoother on this phone. Do not make it look worse on a computer.

> Make a start screen in Arabic and English with a map of Amman where the player taps a place to start. The places are in content/places.json.

> Add a small round map in the corner that shows the streets around the player. The street data is in src/city/geo.js.

## 2. The player
> The player walks as Raneem now, but she is a guide. On a start screen, let the player choose to walk as Omar or Leen, using the models in public/people/closeup. Put Raneem beside the start point on Rainbow Street as a person who stands still. Keep walking, running and jumping the same.

## 3. Talking and mission steps
> Plan first, then wait for my yes. Build the mission engine described in the skill live-like-a-local: steps are data in content/mission.json, the engine is in src/game. When the player is near the right person, show a Talk button. Talking shows Arabic, then English, then 2 or 3 choices. Make only step 1 with Raneem, and show the player where to go next.

## 4. The rest of the mission
> Add steps 2 to 4 from docs/PLAN.md. Use each person's story and habit from content/characters.json. Mark new Arabic lines as not checked, and give me a list of them.

## 5. End screen
> Add the end screen: a score for how local the player is, a funny title, a play again button and a share button that works on WhatsApp.

## 6. Counting finished rounds (the sprint asks for 10 players)
> Save one line each time a round starts and each time one is finished: a random player number, the time, the score and the step where people stop. No names, phone numbers or other personal details. Make a private page with a password where I can see the numbers. Tell me what this costs before you add a database.

## 7. Phones
> Use the skill threejs-debug-profiler. Measure loading time and frames per second on the phone version. Fix the biggest problem first, and don't make the street look worse on a computer.

## 8. Before you publish
> Use the skill threejs-qa-release. Play the full mission on a phone-sized screen and a computer screen. List what is broken, worst first. Do not fix anything until I choose.
