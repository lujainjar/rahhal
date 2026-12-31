// the lines that src/city/life.js needs so that nobody walks along the middle of a street: [old, new]. Used by tools/sim-run.mjs when LIFE=1, to try them
export default [
  ["  let who = [];\n", `  // two streets side by side: the pavement of one can lie on the lanes of the other. ahead: where this one will walk, 3 to 12 m on. True when all of that is street, so it is no crossing
  const wet = (x, z) => geo.street(x, z).d < -0.15, swims = (p, from = 3) => { const S = along(p.r), L = S[S.length - 1]; for (let k = from; k <= from + 9; k += 3) { spot(p.r, clamp(p.s + p.d * k, 0, L), p.d, side(p), b); if (!wet(b.x, b.z)) return false; } return true; };
  let who = [];\n`],
  ["    if (Math.hypot(p.x - a.x, p.z - a.z) > 1.2) return false;\n", "    if (Math.hypot(p.x - a.x, p.z - a.z) > 1.2 || wet(p.x, p.z) || swims(p)) return false;\n"],
  ["    if (gap < 1.6 && !advance(p, (p.speed + 0.2) * dt, walkable, 0.25)) { p.d *= -1; p.side *= -1; }\n", `    if (gap < 1.6) { const { r, d, s } = p; if (!advance(p, (p.speed + 0.2) * dt, walkable, 0.25)) { p.d *= -1; p.side *= -1; } else if (p.r !== r && swims(p, 1)) { p.side *= -1; if (swims(p, 1)) { p.r = r; p.d = -d; p.s = s; } } }
    if ((p.dry = (p.dry ?? Math.random()) - dt) < 0) { p.dry = 0.7; if (swims(p)) { p.d *= -1; p.side *= -1; if (swims(p)) p.gone = true; } } // the pavement ends in the lanes of another street: turn round\n`],
];
