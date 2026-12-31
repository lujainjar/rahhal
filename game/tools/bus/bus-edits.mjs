// The bus lines for the shared files main.js, story/index.js and life.js, as small old/new edits. node tools/bus/bus-edits.mjs [path to rahhal/game]
// Safe to run again: an edit that is already in is skipped; one whose old text is not there exactly once is reported and nothing is written.
import fs from 'node:fs'; import path from 'node:path';
const game = path.resolve(process.argv[2] ?? '.');
const EDITS = {
  'src/city/main.js': [
    ["const b = geo.inside(x, z); if (b) return y < topOf(b, x, z) + 0.4; if (y < geo.floor(x, z) + 0.2) return true;", "if (walk && buses.lanes.blocks(pos, x, y, z)) return true; const b = geo.inside(x, z); if (b) return y < topOf(b, x, z) + 0.4; if (y < geo.floor(x, z) + 0.2) return true;"],
    ["mixer.update(0); body.pose(me);\n  if (old) {", "{ const m = move, o = me; m?.after.push(() => buses.sit(o, m)); } mixer.update(0); body.pose(me);\n  if (old) {"],
  ],
  'src/story/index.js': [
    ["import { gesture, speaking } from './mouth.js';\n", "import { gesture, speaking } from './mouth.js';\nimport { busCamera } from '../city/bus-camera.js';\n"],
    ["    const follow = () => { const r = B.riding; if (!r) { if (abu.held) { abu.held = false; [abu.x, abu.z] = k.free(w.pos.x + 1.3, w.pos.z + 0.6); abu.y = w.geo.foot(abu.x, abu.z); }",
     "    const inside = busCamera(w); k.own(() => { inside.end(); abu.after = null; abu.seated = false; }); let yaw0 = 0;\n    // off the bus he stands beside you, on the same station and not in the street\n    const beside = () => { const s = Math.sin(yaw0), c = Math.cos(yaw0), y = w.geo.foot(w.pos.x, w.pos.z); for (const [f, l] of [[1.3, -0.2], [-1.3, -0.2], [1.7, -0.6], [-1.7, -0.6], [0, -1.2]]) { const X = w.pos.x + s * f + c * l, Z = w.pos.z + c * f - s * l, q = B.lanes.foot(X, Z) === null ? k.free(X, Z) : w.city.push(X, Z, 0.34); if (Math.abs(w.geo.foot(...q) - y) < 0.12 && w.geo.street(...q).d > (B.lanes.foot(...q) === null ? 0.2 : -99)) return q; } return k.free(w.pos.x + 1.3, w.pos.z + 0.6); };\n    const follow = () => { const r = B.riding; if (!r) { if (abu.held) { inside.end(); abu.held = abu.seated = false; [abu.x, abu.z] = beside(); abu.y = w.geo.foot(abu.x, abu.z); }"],
    ["abu.held = true; abu.to = null; abu.x = w.pos.x;", "abu.held = abu.seated = true; yaw0 = r.yaw; abu.to = null; abu.x = w.pos.x;"],
    ["    pose = () => { const r = B.riding; if (!r) return; const f = r.yaw; abu.root.position.set(w.pos.x + Math.sin(f) * 0.95 - Math.cos(f) * 0.12, w.pos.y, w.pos.z + Math.cos(f) * 0.95 + Math.sin(f) * 0.12); abu.root.rotation.set(0, f + Math.PI, 0); };\n",
     "    // he sits beside you (buses.sit), and the hands talk along; during a talk the camera is in there with you\n    abu.after = () => { B.sit(abu.root, abu.m, 'him'); if (B.riding) gesture(w, abu, abu.root, { hands: ['L'], face: B.riding.yaw, size: 0.8 }); };\n    pose = (me, dt) => { if (!B.riding) return; gesture(w, null, me, { hands: ['R'], face: B.riding.yaw, size: 0.8 }); inside.step(dt, me, abu); };\n"],
    ["fresh: 1, jam: 10 }); let there", "fresh: 1, jam: 10, stuck: 0, full: false }); let there"],
    ["const aboard = () => { if (B.riding) w.look(B.riding.yaw + 3.74, 0.16, 8.5); }", "const aboard = (who) => { if (B.riding) inside.shot(who); }"],
    ["await converse(k, abu, id, { shot: aboard, stop: gone }); if (B.riding)", "await converse(k, abu, id, { shot: aboard, stop: gone }); inside.end(); if (B.riding)"],
    ["const c = (mine = call(no, i)); c.used = false; let said = false;\n      await until(() => { if (!said",
     "const c = (mine = call(no, i)); c.used = false; let said = false, seen = false;\n      await until(() => { if (!seen && !w.flying && k.far([c.x, c.z]) < 34) { seen = true; w.look(c.yaw + Math.PI - 0.5, 0.14, 4.2); } /* along the stop, with the bus coming: never from the street, where the bus would stop between you and the camera */ if (!said"],
    ["await converse(k, abu, 'bus-missed', { shot: aboard, stop: gone });", "await converse(k, abu, 'bus-missed', { shot: aboard, stop: gone }); inside.end();"],
  ],
  'src/city/life.js': (await import(path.join(game, 'tools/life-lines.mjs'))).default,
};
let bad = 0; const out = {};
for (const [f, list] of Object.entries(EDITS)) { let s = fs.readFileSync(path.join(game, f), 'utf8').replace(/\r\n/g, '\n'), n = 0; for (const [a, b] of list) { if (s.includes(b)) continue; if (s.split(a).length !== 2) { bad++; console.log('NOT FOUND ONCE', f, a.slice(0, 90)); continue; } s = s.replace(a, () => b); n++; } out[f] = s; console.log(f, n, 'edits'); }
// Arabic for the texts and names of the bus rides
const AR = { 'Get on {} ({} JOD)': 'اركب{|ي} {} ({} دينار)', 'Wait for the fast bus {}': 'استن{ّى|ّي} الباص السريع {}', 'Wait for bus {}': 'استن{ّى|ّي} باص {}', 'Bus Rapid Transport': 'مسار الباص السريع', 'Al Mahatta Terminal': 'مجمع المحطة', 'K.Talal St': 'شارع الملك طلال' };
{ const f = 'content/ui-ar.json', raw = fs.readFileSync(path.join(game, f), 'utf8'), U = JSON.parse(raw), add = Object.entries(AR).filter(([k]) => !(k in U)); if (add.length) out[f] = raw.replace(/\s*\}\s*$/, add.map(([k, v]) => `,\n ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join('') + '\n}\n'); console.log(f, add.length, 'words'); }
if (bad) process.exit(1); for (const f in out) fs.writeFileSync(path.join(game, f), out[f]);
