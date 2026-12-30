// The street race: Zahran Street from the First to the Fourth Circle, in the middle of the traffic, against three others.
import * as T from 'three';
import { clockText } from '../ui/meters.js';

export const CIRCLES = [[-425, -78, 'First Circle'], [-1117, -170, 'Second Circle'], [-1593, -440, 'Third Circle'], [-2955, -663, 'Fourth Circle']];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// how far along the course: only looks a little ahead and back, so that a street that comes near itself does not fool it
function makeCourse(P) {
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return {
    P, S, L: S.at(-1),
    at(s) { let i = 0; while (i < P.length - 2 && S[i + 1] < s) i++; const l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, [a, b] = P[i], [c, d] = P[i + 1]; return { x: a + (c - a) * t, z: b + (d - b) * t, yaw: Math.atan2(c - a, d - b) }; },
    where(o, s) { let best = 1e9, r = s; for (let i = 0; i < P.length - 1; i++) { if (S[i + 1] < s - 60 || S[i] > s + 90) continue; const [a, b] = P[i], dx = P[i + 1][0] - a, dz = P[i + 1][1] - b, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((o.x - a) * dx + (o.z - b) * dz) / l)), d = Math.hypot(o.x - a - dx * t, o.z - b - dz * t); if (d < best) { best = d; r = S[i] + t * Math.sqrt(l); } } return { s: r, off: best }; },
  };
}

export async function streetRace(k, rivals) {
  const { w, hud } = k, [ax, az] = CIRCLES[0], end = CIRCLES.at(-1);
  await k.load((ax + end[0]) / 2, (az + end[1]) / 2, 1500);
  const on = CIRCLES.map(([x, z]) => k.road(x, z)), all_ = w.drive.route(...on[0], ...on.at(-1)); if (!all_) throw new Error('no road between the circles');
  const pts = all_.filter((p, i) => !i || Math.hypot(p[0] - all_[i - 1][0], p[1] - all_[i - 1][1]) > 7); // one way through all four; it ends where it first reaches the last one
  { const n = pts.findIndex((p) => Math.hypot(p[0] - end[0], p[1] - end[1]) < 70); if (n > 0) pts.length = n + 1; }
  const course = makeCourse(pts), place = (s, side) => { const a = course.at(s); return { x: a.x - Math.cos(a.yaw) * side, z: a.z + Math.sin(a.yaw) * side, yaw: a.yaw }; };
  // a straight piece of road near the first circle for the start
  let s0 = 40; for (let s = 30; s < 220; s += 5) if (Math.abs(wrap(course.at(s).yaw - course.at(s + 60).yaw)) < 0.12) { s0 = s; break; }
  const gates = CIRCLES.slice(1).map(([, , name], i) => ({ x: on[i + 1][0], z: on[i + 1][1], name, s: 0 })); { let s = 0; for (const g of gates) { let b = 1e9; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - g.x, pts[i][1] - g.z); if (course.S[i] >= s && d < b) { b = d; g.s = course.S[i]; } } s = g.s; } }
  gates.at(-1).s = course.L - 6;

  const mine = await k.car('coupe', place(s0 + 14, 1.7), '#c2261c'); mine.keep = true;
  const all = []; for (const [i, r] of rivals.entries()) { const o = await k.car(r.kind, place(s0 + (i < 1 ? 14 : 6), i === 2 ? 1.7 : -1.7), r.color); o.driver = true; o.free = false; all.push({ ...r, o, s: s0, done: 0 }); }
  await k.enter(mine, 'Get in the red coupe');
  return {
    all, mine, course,
    async go() {
      const me = { name: 'You', s: s0, next: 0, off: 0 }; let t = -3.2, said = 4, t0 = k.t, rank = 4, over = null, lost = 0;
      k.rule(() => (mine.hurt >= 1 ? 'Your car is finished' : null));
      const flag = new T.Mesh(new T.TorusGeometry(9, 0.45, 8, 48), new T.MeshBasicMaterial({ color: '#ffc91f', transparent: true, opacity: 0.75 })); w.scene.add(flag); k.own(() => w.scene.remove(flag));
      mine.stopped = true; k.own(() => (mine.stopped = false));
      await k.until(() => {
        t = k.t - t0 - 3.2;
        const n = Math.ceil(-t); if (n !== said && n >= 0 && n <= 3) { said = n; hud.banner(n ? String(n) : 'Go!', []); if (!n) setTimeout(hud.unbanner, 700); }
        if (t < 0) return false;
        if (mine.stopped) { mine.stopped = false; for (const r of all) { r.o.off = false; w.drive.bot(r.o, pts.filter((_, i) => course.S[i] > s0 + 16), r.v, { done: () => {} }); } }
        const g = gates[me.next], q = course.where(mine, me.s); me.off = q.off; if (q.off < 45) me.s = q.s;
        for (const r of all) { r.s = course.where(r.o, r.s).s; if (!r.done && r.s > course.L - 14) r.done = t; // they wait a little for you, and hurry when you are far ahead
          const gap = r.s - me.s; w.drive.pace(r.o, r.v * Math.max(0.72, Math.min(1.16, 1 - gap / 900))); }
        if (g) { const a = course.at(Math.max(1, g.s)); flag.position.set(a.x, w.geo.foot(a.x, a.z, mine.y) + 3, a.z); flag.rotation.y = a.yaw; if (Math.hypot(mine.x - a.x, mine.z - a.z) < 22) { me.next++; if (gates[me.next]) hud.toast(`${g.name}: ${clockText(t)}`, 'good'); } }
        rank = 1 + all.filter((r) => (r.done ? !over : r.s > me.s)).length;
        const nx = gates[me.next]; if (!nx) { over = t; rank = 1 + all.filter((r) => r.done && r.done < t).length; return true; }
        lost = w.drive.car === mine ? 0 : lost + 1; const text = lost > 20 ? 'Get back in your car' : `${nx.name} next. Place ${rank} of 4`; if (text !== me.text) hud.goal('Four circles', (me.text = text), [nx.x, nx.z]); hud.clock(t, 'Time');
        return false;
      });
      flag.visible = false; for (const r of all) w.drive.pace(r.o, 7); hud.clock(null); return { rank, time: over };
    },
  };
}
