// The rules of the two arcade games, without drawing: a throw at the basket and a race down the wadi. Used by arcade-play.js.
// Skill only: nothing here is random, the same moves always give the same points.

/* ---------- basketball ---------- */
// measures of the machine (tools/abdali/arcade.py): x to the side, y up, z to the player
export const HOOP = { y: 1.84, z: -0.84, r: 0.19, board: -1.1, ball: 0.115, from: [0, 1.28, 1.35], time: 0.92 };
const G = 9.8, STEP = 1 / 120, BACK = 0.75, SIDE = 1.1;
// off: how far the bar was from the middle of the green (0 = perfect, below 0 = too weak)
export const throwBall = (bar) => { const off = bar * 0.45 + 0.021, [x, y, z] = HOOP.from, T = HOOP.time; return { x, y, z, vx: off * SIDE, vy: ((HOOP.y - y) / T + 0.5 * G * T) * (1 + off * 0.3), vz: ((HOOP.z - z) / T) * (1 + off * 0.75), t: 0, in: false, hit: false, bounce: 0 }; };
export function moveBall(b, dt) { // gives 'in', 'rim', 'board', 'lane' when it happens
  let what = null; b.left = (b.left ?? 0) + dt;
  while (b.left >= STEP) { b.left -= STEP; b.t += STEP; b.vy -= G * STEP; const y0 = b.y; b.x += b.vx * STEP; b.y += b.vy * STEP; b.z += b.vz * STEP;
    const dx = b.x, dz = b.z - HOOP.z, d = Math.hypot(dx, dz); if (!b.in && y0 >= HOOP.y && b.y < HOOP.y && d < 0.12) { b.in = true; b.vx *= 0.2; b.vz *= 0.2; b.vy *= 0.55; what = 'in'; }
    if (b.in && b.y > 1.45) { b.x *= 0.97; b.z = HOOP.z + dz * 0.97; }
    if (!b.in && d > 1e-4) { const rx = (dx / d) * HOOP.r, rz = HOOP.z + (dz / d) * HOOP.r, nx = b.x - rx, ny = b.y - HOOP.y, nz = b.z - rz, l = Math.hypot(nx, ny, nz); if (l < HOOP.ball) { const v = (b.vx * nx + b.vy * ny + b.vz * nz) / l; if (v < 0) { for (const [k, n] of [['vx', nx], ['vy', ny], ['vz', nz]]) b[k] -= (1.5 * v * n) / l; b.hit = true; what ??= 'rim'; } } }
    if (b.z < HOOP.board + HOOP.ball && b.vz < 0 && b.y > 1.6) { b.vz *= -BACK; b.hit = true; what ??= 'board'; }
    const lane = 0.735 + (1.05 - Math.min(1.05, Math.max(-1.2, b.z))) * 0.258; if (b.y < lane) { b.y = lane; if (b.vy < 0) { b.vy *= -0.35; b.vz = b.vz * 0.5 + 0.35; if (b.bounce++ < 1) what ??= 'lane'; } } if (b.z < -1.08) { b.z = -1.08; b.vz = Math.abs(b.vz) * 0.4; } if (b.z > 1.05 && b.t > 0.6) { b.z = 1.05; b.vz = 0; } }
  return what;
}
export const HOOPS = { time: 30, wait: 0.55, green: 0.08, spots: [0.68, 0.6, 0.76, 0.64, 0.8, 0.56, 0.72] }; // green: half of the green part, as a part of the bar
export const bar = (t) => { const s = t * (0.5 + 0.01 * Math.min(30, t)), k = s % 1; return k < 0.5 ? k * 2 : 2 - k * 2; }; // goes up and down, slowly faster

/* ---------- racing ---------- */
export const RACE = { time: 45, top: 46, metres: 20 }; // metres: so many for one point
const LANE = [-0.62, 0, 0.62], ROW = [[1], [0], [2], [0, 1], [2], [1], [1, 2], [0], [0, 2], [1], [2], [0, 1], [1], [0, 2], [2], [1, 2], [0], [1]];
export const curve = (z) => 1.1 * Math.sin(z / 130) * Math.sin(z / 47 + 1) + 0.5 * Math.sin(z / 71); // to the right above 0
export const newRace = () => ({ z: 0, x: 0, v: 14, t: 0, shake: 0, tilt: 0, bumps: 0, cars: ROW.concat(ROW, ROW).flatMap((l, i) => l.map((k) => ({ z: 90 + i * 58, x: LANE[k], c: (i * 3 + k) % 4 }))) });
export function moveRace(r, steer, dt) { // steer: -1 to 1. Gives 'bump' or null
  let what = null; r.t += dt; const off = Math.abs(r.x) > 1, want = off ? 15 : RACE.top; r.v += Math.max(-26 * dt, Math.min((off ? 5 : 9) * dt, want - r.v)); r.z += r.v * dt; r.tilt += (steer - r.tilt) * Math.min(1, dt * 9);
  r.x += (steer * 1.55 * Math.min(1, r.v / 18) - curve(r.z) * 0.5 * (r.v / RACE.top) ** 2) * dt; r.x = Math.max(-1.45, Math.min(1.45, r.x)); r.shake = Math.max(0, r.shake - dt * 2.2);
  for (const c of r.cars) { c.z += 17 * dt; const d = c.z - r.z; if (d > -2 && d < 4.4 && Math.abs(c.x - r.x) < 0.37) { r.v = Math.min(r.v, 12); c.z = r.z + 13; r.shake = 1; r.bumps++; what = 'bump'; } }
  return what;
}
// where a careful driver would steer now: -1 to 1 (for the check)
export function wish(r) { const cost = (x) => r.cars.reduce((s, c) => { const d = c.z - r.z; return d > -3 && d < 62 && Math.abs(c.x - x) < 0.46 ? s + (70 - d) : s; }, Math.abs(x - r.x) * 9); let best = 0, b = 1e9; for (const x of [-0.62, 0, 0.62]) if (cost(x) < b) { b = cost(x); best = x; } return Math.max(-1, Math.min(1, (best - r.x) * 5)); }
export const racePoints = (r) => Math.floor(r.z / RACE.metres);
