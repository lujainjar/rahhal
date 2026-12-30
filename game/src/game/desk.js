// Only one mission at a time. desk.take('gang', stop): the one who was there is stopped first. desk.free('gang') when done.
let who = null, stop = null;
export const desk = {
  get who() { return who; },
  take(id, f) { if (who && who !== id) { const s = stop; who = stop = null; s?.(); } who = id; stop = f; },
  free(id) { if (who === id) who = stop = null; },
};
