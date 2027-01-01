// The names of what you stand at, for the goal and the small map: [x, z, how near, english, color]
export function spotsOf(P) {
  const p = P.D.points, S = P.sites, g = P.gorge, f = (c, b) => [c.x + c.nx * b, c.z + c.nz * b];
  if (P.name === 'rum') { const A = S.arches, K = S.khazali.line; return [[p.centre[0], p.centre[1] + 260, 260, 'Rum Village'], [S.spring.x, S.spring.z, 60, "Lawrence's Spring"], [...K[0], 60, 'Khazali Canyon'], [...K[Math.floor(K.length / 2)], 75, 'Khazali Canyon', 0], [A.little.x, A.little.z, 80, 'The Little Bridge'], [A.fruth.x, A.fruth.z, 100, 'Um Fruth Bridge'], [A.burdah.x, A.burdah.z, 130, 'Burdah Arch'], [S.tents.x, S.tents.z, 70, 'The tent camp'], [S.domes.x, S.domes.z, 80, 'The dome camp']]; }
  const at = (s) => { const q = g.line; let d = 0; for (let i = 1; i < q.length; i++) { d += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (d >= s) return q[i]; } return q.at(-1); }, o = P.stop.out;
  return [[o[0], o[1], 70, 'Petra Visitor Centre'], [14, -8, 45, 'The Treasury'], [...at(g.exit + 170), 95, 'Street of Facades'], [...f(S.theatre, 6), 62, 'The Theatre'], [...f(S.silk, 14), 75, 'The Royal Tombs'], [(p.street0?.[0] ?? -800), (p.street0?.[1] ?? -778), 120, 'The Colonnaded Street'], [S.qasr.x, S.qasr.z, 60, 'Qasr al-Bint'], [...f(S.deir, 20), 75, 'The Monastery']];
}
