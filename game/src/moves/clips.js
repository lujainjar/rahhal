// Recorded human movement, played on top of whatever a person is doing. One file for men, one for women: public/people/moves_m.bin, moves_f.bin.
// Every person of the game has the same bones, so every clip fits everybody. How the files are made: docs/moves.md
import * as T from 'three';

const DIR = `${import.meta.env.VITE_DATA ?? import.meta.env.BASE_URL}people/`, files = new Map();
const Q = new T.Quaternion(), V = new T.Vector3();
export function loadMoves(sex, file = `moves_${sex}.bin`) {
  if (!files.has(file)) files.set(file, fetch(DIR + file).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); }).then((b) => {
    const n = new DataView(b).getUint32(0, true), out = {}, at = 4 + n;
    for (const c of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) out[c.name] = { ...c, len: (c.n - 1) / c.fps, q: c.q.map(([bone, o, k]) => ({ bone, k, v: new Int16Array(b, at + o, k * 4) })), p: new Int16Array(b, at + c.p, c.n * 3) };
    return (out.ready = out);
  }).catch((e) => { files.delete(file); throw e; }));
  return files.get(file);
}
// the value of one bone at a time, into q
export function sample(track, f, q) {
  if (track.k === 1) return q.fromArray(track.v, 0).normalize();
  const i = Math.min(track.k - 1, Math.floor(f)), j = Math.min(track.k - 1, i + 1), v = track.v; q.fromArray(v, i * 4).normalize(); return j > i ? q.slerp(Q.fromArray(v, j * 4).normalize(), f - i) : q;
}
export function place(c, f, v) { const i = Math.min(c.n - 1, Math.floor(f)), j = Math.min(c.n - 1, i + 1), k = f - i; return v.fromArray(c.p, i * 3).lerp(V.fromArray(c.p, j * 3), k).multiplyScalar(1e-4); }
