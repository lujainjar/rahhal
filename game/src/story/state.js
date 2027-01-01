// What the story remembers: answers, chapters, messages. Kept in the browser (localStorage.ammanStory).
const start = { from: null, why: null, married: null, said: {}, arrived: 0, left: 0, lunch: 0, leg: '', open: null, job: null, app: 0, end: 0, inbox: [], sent: {} };
const state = { ...start }; try { Object.assign(state, JSON.parse(localStorage.ammanStory)); } catch {}
state.said = { ...state.said }; // said[talk] = which answer was picked: src/story/talks.js
const calls = [];
export const story = { state, save() { try { localStorage.ammanStory = JSON.stringify(state); } catch {} for (const f of calls) f(state); }, on(f) { calls.push(f); } };
// Where the player is in the story, so that a page that closed goes on there. leg: the way into the city ('taxi', 'bus', 'fast'), open: the lunch ({ step, S }), job: a gang mission ({ id, from, title })
export const where = () => (!state.arrived && !state.left ? { '': 'Amman airport', taxi: 'The road to Amman', bus: 'Downtown Amman', fast: 'Downtown Amman' }[state.leg] : state.open ? ["Um Khaled's call", "Abu Laith's taxi", "Rima's bakery", "Lunch at Um Khaled's"][state.open.step] : state.job?.title) || '';
export const step = (what) => { Object.assign(state, what); story.save(); };
