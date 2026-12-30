// How a car moves: weight, engine, tyres, brakes, hills and hits. No drawing here, so tools/cars/test-physics.mjs can test it.
// Metres, seconds, kilos. Forward is (sin yaw, cos yaw), left is (cos yaw, -sin yaw). A growing yaw turns left.
const G = 9.81, AIR = 1.2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GEARS = [3.6, 2.1, 1.4, 1.02, 0.8, 0.66];

// what the engine gives at the wheels, in newton. The power that counts is worked out from the real 0 to 100 time.
export function push(S, u, gas) {
  const f = Math.min(1, (u * 3.6) / S.top), p = S.pull * 1000 * (1 - f * f) + Math.max(S.pull * 1000, S.need) * f * f, last = clamp((S.top / 3.6 + 1 - u) / 2, 0, 1);
  return gas * last * Math.min(p / Math.max(u, 2.5), S.mass * 7.5);
}
const drag = (S, u) => 0.5 * AIR * S.cd * u * Math.abs(u) + (Math.abs(u) > 0.05 ? Math.sign(u) * S.mass * G * 0.013 : 0);
const share = (S) => (S.drive === 'all' ? 1 : S.drive === 'rear' ? 0.56 : 0.54); // part of the weight on the driven wheels
export function sprint(S, to = 100) { // seconds from standing still, flat out on a flat road
  let u = 0, t = 0; const h = 0.01, max = S.grip * share(S) * S.mass * G * (S.drive === 'front' ? 0.88 : 1);
  while (u < to / 3.6 && t < 90) { u += ((Math.min(max, push(S, u, 1)) - drag(S, u)) / S.mass) * h; t += h; }
  return t;
}
const ready = new Map();
export function specOf(all, k) { // the table of cars.js, with the pull that fits its 0 to 100 time
  let S = ready.get(k); if (S) return S;
  S = { ...all[k], k, pull: 0 }; S.need = drag(S, S.top / 3.6) * (S.top / 3.6) * 1.12; // enough to reach the top speed
  let a = 10, b = 600;
  for (let i = 0; i < 24; i++) { S.pull = (a + b) / 2; if (sprint(S) > S.t100) a = S.pull; else b = S.pull; }
  ready.set(k, S); return S;
}

// one car with its own movement. dim: { wide, long, high, axles: [front, rear], R }
export class Body {
  constructor(S, dim, at) {
    this.S = S; this.k = S.k; this.dim = dim; this.hw = dim.wide; this.hl = dim.long; this.a = dim.axles[0]; this.b = -dim.axles[1]; this.L = this.a + this.b;
    this.x = at.x; this.z = at.z; this.y = at.y ?? 0; this.yaw = at.yaw ?? 0; this.vx = at.vx ?? 0; this.vz = at.vz ?? 0; this.w = 0; this.vy = 0; this.tilt = at.tilt ?? 0; this.roll = 0;
    this.color = at.color; this.plate = at.plate ?? Math.floor(Math.random() * 240); this.mass = S.mass; this.I = (S.mass * (dim.long ** 2 + dim.wide ** 2)) / 3 * 0.95;
    this.steer = 0; this.spin = 0; this.gear = 0; this.rpm = 0.2; this.slip = 0; this.hurt = 0; this.air = false; this.brake = false; this.lean = 0; this.dive = 0; this.sleep = 0; this.u = 0; this.s = 0; this.ax = 0; this.ay = 0;
  }
  get v() { return Math.hypot(this.vx, this.vz); }
  // c: { gas: -1 to 1, steer: -1 (right) to 1 (left), hand: 0 or 1 }. env: { floor(x, z, y, body), road(x, z) }
  step(dt, c, env) {
    const still = !c.gas && this.v < 0.06 && Math.abs(this.w) < 0.02 && !this.air;
    if (still && c.off) { this.vx = this.vz = this.w = 0; this.sleep += dt; this.brake = false; if (this.sleep > 0.7) return; } else this.sleep = 0;
    if ((this.feel = (this.feel ?? 0) - dt) < 0) { this.feel = 0.1; this.hard = env.road ? env.road(this.x, this.z, this.y) : 1; }
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
    for (let i = 0; i < n; i++) this.sub(h, c);
    this.stand(dt, env);
  }
  sub(h, c) {
    const S = this.S, m = S.mass, si = Math.sin(this.yaw), co = Math.cos(this.yaw); let u = this.vx * si + this.vz * co, s = this.vx * co - this.vz * si;
    const mu = this.air ? 0 : S.grip * (this.hard ? 1 : 0.5 + 0.42 * S.rough), good = Math.max(0.3, 1 - this.hurt * 0.55), engine = this.hurt < 1 && !c.off;
    // the wheel: the faster, the less it turns, so that the tyres can just hold the bend
    const au = Math.abs(u), max = Math.min(0.62, Math.atan((this.L * S.grip * G * 1.15) / Math.max(1, au * au)) + 0.035), slide = au > 5 ? Math.atan2(s, au) : 0,
      want = clamp(c.steer * max + (u > 5 ? clamp(slide * 0.75, -0.3, 0.3) : 0), -0.62, 0.62), rate = (c.steer ? 2.6 : 4) * h;
    this.steer += clamp(want - this.steer, -rate, rate);
    // engine and brakes
    let F = 0, stop = 0; this.brake = false;
    if (engine && c.gas > 0) { if (u < -0.6) stop = c.gas; else F = push(S, Math.max(0, u), c.gas) * good; }
    if (engine && c.gas < 0) { if (u > 0.6) stop = -c.gas; else F = -Math.min(S.mass * 3.2, (S.pull * 900) / Math.max(-u, 2.5)) * -c.gas * clamp((u + 11) / 2, 0, 1) * good; }
    if (engine && !c.gas && au > 0.3) F = -Math.sign(u) * m * 0.45; // engine braking
    this.brake = stop > 0.05 || (engine && c.hand > 0); this.gas = Math.abs(F);
    const Nf = (m * G * this.b) / this.L - (this.ax * m * S.tall) / this.L * 0.6, Nr = m * G - Nf, front = S.drive === 'front' ? 1 : S.drive === 'all' ? 0.5 : 0;
    let Ff = clamp(F * front, -mu * Nf, mu * Nf), Fr = clamp(F * (1 - front), -mu * Nr, mu * Nr); const spin = Math.abs(F) > (front * Nf + (1 - front) * Nr) * mu * 1.001;
    const hold = c.off && au < 14 ? 1 : 0, B = stop + (c.off ? 0.35 : 0); // nobody inside: it rolls out and stays
    if (B || hold) { const k = Math.min(1, au / 0.4) * Math.sign(u) * Math.min(1, B || 1) * mu * 0.96; Ff -= k * Nf; Fr -= k * Nr; }
    if (c.hand && au > 0.1) Fr = -Math.sign(u) * mu * Nr * 0.72;
    // tyres sideways; what is used for braking cannot also hold the bend
    const e = Math.max(au, 1.5), dir = u < 0 ? -1 : 1, af = Math.atan2(s + this.w * this.a, e) - this.steer * dir, ar = Math.atan2(s - this.w * this.b, e),
      sideF = Math.sqrt(Math.max(0.12, 1 - (Ff / (mu * Nf || 1)) ** 2 * 0.85)), sideR = c.hand && au > 2 ? 0.42 : Math.sqrt(Math.max(S.drive === 'rear' ? 0.3 : 0.12, 1 - (Fr / (mu * Nr || 1)) ** 2 * 0.8)),
      Yf = -mu * Nf * 0.97 * sideF * Math.tanh((13.5 * af) / (mu || 1)), Yr = -mu * Nr * 1.04 * sideR * Math.tanh((16 * ar) / (mu || 1));
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
    let ax = (Ff * cs - Yf * sn + Fr - (this.air ? 0 : drag(S, u) * (this.hard ? 1 : 1 + 2.5 * (1 - S.rough)))) / m - (this.air ? 0 : G * Math.sin(this.slope ?? 0)), ay = (Yf * cs + Ff * sn + Yr) / m, al = (this.a * (Yf * cs + Ff * sn) - this.b * Yr) / this.I;
    if (au < 0.5 && !c.gas && !this.air) { ax -= u / h * 0.2; if (Math.abs(this.slope ?? 0) < 0.6) ax += G * Math.sin(this.slope ?? 0); } // stands still on a hill
    this.vx += (ax * si + ay * co) * h; this.vz += (ax * co - ay * si) * h; this.w += al * h;
    // when slow, the wheels simply roll where they point
    if (au < 4 && !this.air) { const k = 1 - au / 4, u2 = this.vx * si + this.vz * co, w = (u2 * Math.tan(this.steer)) / this.L, q = Math.min(1, k * h * 25); this.w += (w - this.w) * q; s = this.vx * co - this.vz * si; const d = (w * this.b - s) * q; this.vx += d * co; this.vz -= d * si; }
    this.w *= Math.exp(-h * (this.air ? 0.1 : 0.9)); this.w = clamp(this.w, -4, 4);
    this.yaw += this.w * h; this.x += this.vx * h; this.z += this.vz * h;
    this.u = u; this.s = s; this.ax += (clamp(ax, -14, 14) - this.ax) * Math.min(1, h * 12); this.ay += (clamp(ay, -14, 14) - this.ay) * Math.min(1, h * 12);
    this.slip = this.air ? 0 : clamp((Math.abs(ar) * au - 1.6) / 4, 0, 1) + (spin && au < 14 ? 0.5 : 0) + (stop > 0.9 && au > 5 ? 0.45 : 0) + (c.hand && au > 3 ? 0.5 : 0);
    this.spin += ((spin ? u + 5 : u) / this.dim.R) * h; this.lock = c.hand && au > 0.5;
    // gears, only for the sound
    const f = clamp(Math.abs(u) * 3.6 / S.top, 0, 1); let r = f * 5.2 * GEARS[this.gear];
    if (r > 0.95 && this.gear < 5) this.gear++; else if (r < 0.42 && this.gear > 0) this.gear--;
    r = f * 5.2 * GEARS[this.gear]; this.rpm += (clamp(Math.max(r, c.gas && au < 3 ? 0.35 : 0.16), 0.16, 1.05) - this.rpm) * Math.min(1, h * 9);
  }
  // on the ground, on a bridge or in the air
  stand(dt, env) {
    const si = Math.sin(this.yaw), co = Math.cos(this.yaw), at = (f, l) => env.floor(this.x + si * f + co * l, this.z + co * f - si * l, this.y, this), q = this.hw * 0.8;
    const f = (at(this.a, q) + at(this.a, -q)) / 2, r = (at(-this.b, q) + at(-this.b, -q)) / 2, le = at(0, q), ri = at(0, -q), g = Math.max((f + r) / 2, (le + ri) / 2 - 0.3), sl = Math.atan2(f - r, this.L);
    this.slope = this.slope === undefined ? sl : this.slope + (clamp(sl, -0.7, 0.7) - this.slope) * Math.min(1, dt * 14);
    this.vy -= G * dt; const y = this.y + this.vy * dt;
    if (y <= g + 0.03) { this.land = this.air ? -this.vy : 0; const e = Math.min(1, dt * 16), n = this.y + (g - this.y) * e; this.vy = clamp((n - this.y) / Math.max(dt, 1e-3), -4, 5); this.y = n; this.air = false; } else { this.y = y; this.air = y > g + 0.12; this.land = 0; }
    const lean = clamp(this.ay * 0.0075 * (0.6 + this.S.tall), -0.09, 0.09), dive = clamp(-this.ax * 0.0045, -0.035, 0.04), e = Math.min(1, dt * 7); this.lean += (lean - this.lean) * e; this.dive += (dive - this.dive) * e;
    if (!this.air) { this.tilt += (this.slope - this.tilt) * Math.min(1, dt * 12); this.bank = (this.bank ?? 0) + (clamp(Math.atan2(le - ri, 2 * q), -0.5, 0.5) - (this.bank ?? 0)) * Math.min(1, dt * 12); }
    this.roll = (this.bank ?? 0) + this.lean; // the body also leans out of the bend
  }
  // a push at the point (x, z)
  hit(x, z, jx, jz) { this.vx += jx / this.mass; this.vz += jz / this.mass; const rx = x - this.x, rz = z - this.z; this.w = clamp(this.w + (rz * jx - rx * jz) / this.I, -5, 5); this.sleep = 0; }
}

// hit something that does not move. (nx, nz) points away from it, deep: metres inside. Returns the speed of the hit
export function wall(o, x, z, nx, nz, deep) {
  o.x += nx * deep; o.z += nz * deep;
  const rx = x - o.x, rz = z - o.z, vx = o.vx + o.w * rz, vz = o.vz - o.w * rx, vn = vx * nx + vz * nz; if (vn >= 0) return 0;
  const rn = rz * nx - rx * nz, j = (-(1 + (vn < -4 ? 0.18 : 0)) * vn) / (1 / o.mass + (rn * rn) / o.I), tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = rz * tx - rx * tz, jt = clamp(-vt / (1 / o.mass + (rt * rt) / o.I), -0.35 * j, 0.35 * j);
  o.hit(x, z, nx * j + tx * jt, nz * j + tz * jt); return -vn;
}
// two cars. Returns null, or how hard and where they hit
export function clash(p, q) {
  const dx = q.x - p.x, dz = q.z - p.z, R = Math.hypot(p.hw, p.hl) + Math.hypot(q.hw, q.hl); if (dx * dx + dz * dz > R * R || Math.abs(p.y - q.y) > 1.7) return null;
  const A = [Math.sin(p.yaw), Math.cos(p.yaw)], B = [Math.sin(q.yaw), Math.cos(q.yaw)], axes = [A, [A[1], -A[0]], B, [B[1], -B[0]]], dot = (a, b) => a[0] * b[0] + a[1] * b[1]; let best = 1e9, n = null;
  for (const e of axes) {
    const rp = Math.abs(dot(A, e)) * p.hl + Math.abs(dot(axes[1], e)) * p.hw, rq = Math.abs(dot(B, e)) * q.hl + Math.abs(dot(axes[3], e)) * q.hw, d = dx * e[0] + dz * e[1], o = rp + rq - Math.abs(d);
    if (o <= 0) return null; if (o < best) { best = o; n = d > 0 ? [-e[0], -e[1]] : e; }
  }
  // where: the middle of the corners that are inside the other car
  const cx = [], cor = (o, F, i) => { const f = i & 1 ? 1 : -1, l = i & 2 ? 1 : -1; return [o.x + F[0] * o.hl * f + F[1] * o.hw * l, o.z + F[1] * o.hl * f - F[0] * o.hw * l]; }, ins = (o, F, [x, z]) => Math.abs((x - o.x) * F[0] + (z - o.z) * F[1]) <= o.hl + 0.02 && Math.abs((x - o.x) * F[1] - (z - o.z) * F[0]) <= o.hw + 0.02;
  for (let i = 0; i < 4; i++) { const a = cor(p, A, i), b = cor(q, B, i); if (ins(q, B, a)) cx.push(a); if (ins(p, A, b)) cx.push(b); }
  const x = cx.length ? cx.reduce((s, c) => s + c[0], 0) / cx.length : (p.x + q.x) / 2, z = cx.length ? cx.reduce((s, c) => s + c[1], 0) / cx.length : (p.z + q.z) / 2, [nx, nz] = n, total = p.mass + q.mass;
  p.x += nx * best * (q.mass / total); p.z += nz * best * (q.mass / total); q.x -= nx * best * (p.mass / total); q.z -= nz * best * (p.mass / total);
  const px = x - p.x, pz = z - p.z, qx = x - q.x, qz = z - q.z, vx = p.vx + p.w * pz - q.vx - q.w * qz, vz = p.vz - p.w * px - q.vz + q.w * qx, vn = vx * nx + vz * nz; if (vn >= 0) return { v: 0, x, z };
  const a = pz * nx - px * nz, b = qz * nx - qx * nz, j = (-1.15 * vn) / (1 / p.mass + 1 / q.mass + (a * a) / p.I + (b * b) / q.I), tx = -nz, tz = nx, vt = vx * tx + vz * tz, jt = clamp((-vt * p.mass * q.mass) / total / 2, -0.3 * j, 0.3 * j);
  p.hit(x, z, nx * j + tx * jt, nz * j + tz * jt); q.hit(x, z, -nx * j - tx * jt, -nz * j - tz * jt); return { v: -vn, x, z };
}
