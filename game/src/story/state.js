// What the story remembers: answers, chapters, messages. Kept in the browser (localStorage.ammanStory).
const start = { from: null, why: null, married: null, arrived: 0, left: 0, lunch: 0, app: 0, end: 0, inbox: [], sent: {} };
const state = { ...start }; try { Object.assign(state, JSON.parse(localStorage.ammanStory)); } catch {}
const calls = [];
export const story = { state, save() { try { localStorage.ammanStory = JSON.stringify(state); } catch {} for (const f of calls) f(state); }, on(f) { calls.push(f); } };
