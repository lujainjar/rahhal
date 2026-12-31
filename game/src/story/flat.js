// content/talks.json as one flat list of spoken lines, for the voices. Used by the game and by tools/voices.mjs, tools/pack-voices.mjs (so: no imports here).
// Every line: { id, who, ar, arF, en, enF }. who 'player' is said by the player: recorded twice, <id> by player-man and <id>-f by player-woman.
export function flat(talks) {
  const out = [], add = (who, l) => { if (l) out.push({ ...l, who }); };
  for (const t of Object.values(talks)) {
    const him = t.who ?? 'abu-laith'; add(him, t.he); for (const v of t.vars ?? []) add(him, v); for (const g of t.recap ?? []) for (const r of g) add(him, r);
    for (const p of [...(t.picks ?? []), ...(t.groups ?? []).flatMap((g) => g.picks)]) { add('player', p.say); add(him, p.back); for (const v of p.vars ?? []) add(him, v); add('player', p.then); }
  }
  return out;
}
// what has to be recorded: { id, by, ar }
export const recordings = (talks) => flat(talks).flatMap((l) => (l.who === 'player' ? [{ id: l.id, who: l.who, by: 'player-man', ar: l.ar }, { id: `${l.id}-f`, who: l.who, by: 'player-woman', ar: l.arF ?? l.ar }] : [{ id: l.id, who: l.who, ar: l.ar }, ...(l.arF ? [{ id: `${l.id}-f`, who: l.who, ar: l.arF }] : [])]));
// content/more.json: the replies in the other talks. Only its new lines are listed here (the others are recorded already).
export const moreRecordings = (more) => {
  const got = new Map(), add = (l) => { if (l?.new) got.set(l.id, l); };
  for (const t of Object.values(more)) { for (const p of t.picks) { add(p.say); add(p.back); } for (const f of t.ifs ?? []) add(f.line); }
  return recordings({ x: { who: 'x', picks: [...got.values()].filter((l) => l.who === 'player').map((say) => ({ say })) } }).concat([...got.values()].filter((l) => l.who !== 'player').flatMap((l) => [{ id: l.id, who: l.who, ar: l.ar }, ...(l.arF ? [{ id: `${l.id}-f`, who: l.who, ar: l.arF }] : [])]));
};
