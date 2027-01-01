// The round map. It draws the real streets and houses from the city data, turned so that "up" is where the camera looks.
// Ground pictures are made once per square and kept, so each frame only pastes a few of them.
const CSS = { land: '#262c30', house: '#454c50', edge: '#1b2023', minor: '#838b8f', road: '#b9bfc0', main: '#e9e4d6', steps: '#6b7376', park: '#33493a' };
const AREA = { 1: 'park', 2: 'park', 5: 'park', 6: 'minor', 7: 'steps' }; // kinds of open ground, as numbered in tools/build-city.py
// [size of a square in metres, pixels per metre, houses drawn?]
const LEVELS = [[250, 2, true], [1000, 0.5, false], [2000, 0.16, false]];
const KEEP = [36, 16, 60]; // pictures kept in memory, per level

// little drawings for the pins, on a 24 x 24 grid
const ICONS = {
  cup: 'M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 5h-2M8 5V3M12 5V3',
  bread: 'M4 11a4 4 0 0 1 4-5h8a4 4 0 0 1 4 5c0 1-1 2-2 2v5H6v-5c-1 0-2-1-2-2M10 10v4M14 10v4',
  leaf: 'M5 19C4 10 10 4 20 4c0 10-6 16-15 15M5 19l8-8',
  paper: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  cart: 'M3 5h3l2 10h9l2-7H7M9 19h.01M16 19h.01',
  hanger: 'M12 9V8a2 2 0 1 1 2-2M12 9l9 7H3z',
  star: 'M12 4l2.4 5.2 5.6.6-4.200 3.800 1.200 5.600L12 16.300 7 19.200l1.200-5.600L4 9.800l5.600-.6z',
  bus: 'M5 5h14v11H5zM5 11h14M8 19v-3M16 19v-3',
  car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 18v-2M17 18v-2',
  fuel: 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M7 8h5M14 11h2v6a1.500 1.500 0 0 0 3 0V9l-3-3',
  police: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
};

export function makeMinimap(canvas, geo) {
  const g = canvas.getContext('2d'), R = geo.meta.region, paths = {}, regs = new Map(), tiles = LEVELS.map(() => new Map());
  let range = 85, size = 0, dpr = 1, now = false;

  function region(i, j) {
    const k = `${i},${j}`;
    if (!regs.has(k)) { regs.set(k, null); geo.region(i, j).then((r) => regs.set(k, r ?? { roads: [], buildings: [], areas: [] })).catch(() => regs.delete(k)); }
    return regs.get(k);
  }
  function box(o) { // the square around a street or a park, worked out once
    if (o.mb) return o.mb;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (let i = 0; i < o.p.length; i += 2) { a = Math.min(a, o.p[i]); b = Math.max(b, o.p[i]); c = Math.min(c, o.p[i + 1]); d = Math.max(d, o.p[i + 1]); }
    return (o.mb = [a, b, c, d]);
  }
  // one square of ground, or null while its data is still loading
  function tile(lv, i, j) {
    const [S, px, houses] = LEVELS[lv], x0 = i * S, z0 = j * S, x1 = x0 + S, z1 = z0 + S, data = [];
    for (let a = Math.floor(x0 / R); a <= Math.floor((x1 - 1) / R); a++) for (let b = Math.floor(z0 / R); b <= Math.floor((z1 - 1) / R); b++) { const r = region(a, b); if (!r) return null; data.push(r); }
    const c = document.createElement('canvas'); c.width = c.height = S * px;
    const t = c.getContext('2d'); t.fillStyle = CSS.land; t.fillRect(0, 0, c.width, c.height);
    t.setTransform(px, 0, 0, px, -x0 * px, -z0 * px); t.lineJoin = t.lineCap = 'round';
    const hits = (o, m) => { const q = box(o); return q[1] > x0 - m && q[0] < x1 + m && q[3] > z0 - m && q[2] < z1 + m; };
    const trace = (p) => { t.beginPath(); for (let k = 0; k < p.length; k += 2) t.lineTo(p[k], p[k + 1]); };
    for (const r of data) for (const o of r.areas) if (AREA[o.c] && hits(o, 0)) { trace(o.p); t.fillStyle = CSS[AREA[o.c]]; t.fill(); }
    if (houses) { t.fillStyle = CSS.house; t.strokeStyle = CSS.edge; t.lineWidth = 0.6; for (const r of data) for (const o of r.buildings) if (o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1) { trace(o.p); t.closePath(); t.fill(); t.stroke(); } }
    const rank = (o) => (/motorway|trunk|primary|secondary/.test(o.c) ? 3 : /tertiary|residential|living|unclassified|pedestrian/.test(o.c) ? 2 : /footway|path|steps|track|cycle/.test(o.c) ? 0 : 1);
    const roads = data.flatMap((r) => r.roads).filter((o) => hits(o, 20)).map((o) => [rank(o), o]).filter((q) => houses || q[0] > 1).sort((a, b) => a[0] - b[0]);
    for (const [k, o] of roads) { trace(o.p); t.lineWidth = houses ? Math.max(k ? 3 : 1.2, o.w) : (k === 3 ? 16 : 7) * (px < 0.3 ? 2.2 : 1); t.strokeStyle = [CSS.steps, CSS.minor, CSS.road, CSS.main][k]; t.stroke(); }
    return c;
  }
  function getTile(lv, i, j, may) {
    const m = tiles[lv], k = `${i},${j}`; let c = m.get(k);
    if (c) { m.delete(k); m.set(k, c); return c; } // newest last
    if (!may.n) return null;
    c = tile(lv, i, j);
    if (c) { may.n--; m.set(k, c); if (m.size > KEEP[lv]) m.delete(m.keys().next().value); }
    return c;
  }
  function pin(b, x, y, small) {
    const r = b.size ?? 9;
    g.beginPath(); g.arc(x, y, small ? r * 0.72 : r, 0, 7); g.fillStyle = b.color ?? '#f3efe4'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0c0f11'; g.stroke();
    if (b.icon && ICONS[b.icon] && !small) { const s = r / 15; g.save(); g.translate(x - 12 * s, y - 12 * s); g.scale(s, s); g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = b.ink ?? '#14181b'; g.stroke((paths[b.icon] ??= new Path2D(ICONS[b.icon]))); g.restore(); }
  }
  return {
    jump() { now = true; }, // the next draw does not glide to its size
    // me: { x, z, face }, yaw: where the camera looks, want: metres from the middle to the rim, blips: things to pin on it
    // route: { pts: [[x, z], ...], from }, the way to go. mid: what is in the middle when it is not you. many: new squares per draw. square: the big map
    draw(me, yaw, want, blips, { route = null, mid = null, many = 1, square = false } = {}) {
      const w = canvas.clientWidth; if (!w) return;
      const d = Math.min(2, devicePixelRatio || 1);
      if (w !== size || d !== dpr) { size = w; dpr = d; canvas.width = canvas.height = Math.round(w * d); }
      range = now ? want : range + (want - range) * 0.12; now = false; const you = me; if (mid) me = { x: mid[0], z: mid[1], face: me.face };
      const h = size / 2, k = h / range, lv = range > (square ? 2200 : 1e9) ? 2 : range > (square ? 420 : 260) ? 1 : 0, S = LEVELS[lv][0], turn = yaw - Math.PI, c = Math.cos(turn), s = Math.sin(turn);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
      g.fillStyle = CSS.land; g.fillRect(0, 0, size, size);
      g.save(); g.translate(h, h); g.rotate(turn); g.scale(k, k);
      const may = { n: many }, q = range * 1.02; // at most one new square per draw, so walking never stutters
      const near = []; for (let i = Math.floor((me.x - q) / S); i <= Math.floor((me.x + q) / S); i++) for (let j = Math.floor((me.z - q) / S); j <= Math.floor((me.z + q) / S); j++) near.push([Math.hypot((i + 0.5) * S - me.x, (j + 0.5) * S - me.z), i, j]);
      if (geo.lines) { g.lineJoin = g.lineCap = 'round'; for (const [c, o] of [[CSS.edge, 3], [CSS.road, 0]]) for (const l of geo.lines) { let on = false; g.beginPath(); for (const [x, z] of l.pts) { const u = x - me.x, v = z - me.z, seen = Math.abs(u) < q * 1.6 && Math.abs(v) < q * 1.6; if (seen) on ? g.lineTo(u, v) : g.moveTo(u, v); on = seen; } g.strokeStyle = c; g.lineWidth = Math.max(l.wide, 2.5 / k) + o / k; g.stroke(); } } // outside the city: paths and tracks
      else for (const [, i, j] of near.sort((a, b) => a[0] - b[0])) { const t = getTile(lv, i, j, may); if (t) g.drawImage(t, i * S - me.x, j * S - me.z, S + 0.6 / k, S + 0.6 / k); }
      if (route) { // the way, yellow with a dark edge
        g.beginPath(); const skip = Math.max(1, Math.floor(range / 220)); for (let i = route.from; i < route.pts.length; i += skip) g.lineTo(route.pts[i][0] - me.x, route.pts[i][1] - me.z); const e = route.pts.at(-1); g.lineTo(e[0] - me.x, e[1] - me.z);
        g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#0c0f11'; g.lineWidth = (square ? 9 : 7.5) / k; g.stroke(); g.strokeStyle = '#ffc91f'; g.lineWidth = (square ? 5.5 : 4.5) / k; g.stroke();
      }
      g.restore();
      for (const b of blips) {
        const dx = (b.x - me.x) * k, dz = (b.z - me.z) * k; let x = dx * c - dz * s, y = dx * s + dz * c; const l = Math.hypot(x, y), rim = h - (b.size ?? 9) - 4, off = !square && l > rim;
        if (off) { if (!b.rim) continue; x *= rim / l; y *= rim / l; }
        pin(b, h + x, h + y, off && !b.icon);
      }
      // you
      const yx = (you.x - me.x) * k, yz = (you.z - me.z) * k; g.save(); g.translate(h + yx * c - yz * s, h + yx * s + yz * c); g.rotate(turn + Math.PI - me.face); if (square) g.scale(1.3, 1.3);
      g.beginPath(); g.moveTo(0, -10); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0c0f11'; g.lineWidth = 2.5; g.stroke(); g.fill(); g.restore();
      // where north is
      const a = turn - Math.PI / 2, nx = h + Math.cos(a) * (h - 11), ny = h + Math.sin(a) * (h - 11);
      g.font = '800 13px Changa, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#0c0f11'; g.strokeText('N', nx, ny + 1); g.fillStyle = '#fff'; g.fillText('N', nx, ny + 1);
    },
  };
}
