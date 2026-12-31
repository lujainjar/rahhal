// The way the story takes through the city (bus 36, fast bus 99, Rainbow Street): x, z every 36 m. Along it the ground is planned: one paving, lawns with a clean kerb, no bare earth.
export const WAY = [[676,-26,651,0,638,33,629,68,618,102,605,136,588,167,570,198,552,229,533,260,513,290,493,320,470,347,444,372,417,396,390,420,363,444,335,466,306,488,273,502,238,507,203,499,170,484,138,467,107,450,75,433,41,422,6,414,-29,406,-65,402,-101,398,-137,396,-173,396,-208,399,-244,402,-280,408,-314,418,-349,428,-383,440,-416,453,-450,466,-484,479,-518,488,-554,492,-590,487,-625,479,-660,470,-694,460,-729,451,-764,442,-798,432,-831,416,-860,395,-888,373,-917,351,-946,329,-974,308,-1003,286,-1032,265,-1062,244,-1092,225,-1092,225],[-1096,247,-1060,249,-1027,258,-998,279,-1000,314,-1007,349,-996,375,-968,397,-939,418,-910,440,-882,462,-853,484,-821,493,-790,510,-760,530,-737,552,-702,554,-694,519,-674,493,-641,482,-607,493,-575,509,-543,520,-507,520,-472,511,-438,501,-411,479,-386,453,-352,442,-341,438],[-388,-62,-362,-48,-343,-38,-318,-26,-298,-17,-272,-4,-253,4,-227,14,-208,22,-181,30,-163,37,-137,48,-118,55,-92,62,-73,67,-46,75,-28,82,-1,87,2,88]];
// metres to the way, at most 200
export function toWay(x, z) {
  let m = 40000;
  for (const p of WAY) for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), u = x - ax - dx * t, v = z - az - dz * t; m = Math.min(m, u * u + v * v); }
  return Math.sqrt(m);
}
// how much a place belongs to the way: 1 up to 100 m from it, 0 from 125 m on, soft in between
export const NEAR = 100, SOFT = 25;
const box = WAY.reduce((b, p) => { for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } return b; }, [1e9, 1e9, -1e9, -1e9]);
// since 31 Dec all of Amman is planned like the way
// (only the Abdali mall and the Boulevard keep the ground they were built on)
const KEEP = [-2330, -1740, -1620, -1350];
export const onWay = (x, z) => { const u = Math.max(KEEP[0] - x, x - KEEP[2]), v = Math.max(KEEP[1] - z, z - KEEP[3]); return u > 25 || v > 25 ? 1 : Math.max(0, Math.min(1, Math.max(u, v) / 25)); };
// 1 on the way itself, where every bank is a green lawn
export function byWay(x, z) { const R = NEAR + SOFT; if (x < box[0] - R || z < box[1] - R || x > box[2] + R || z > box[3] + R) return 0; return Math.max(0, Math.min(1, (R - toWay(x, z)) / SOFT)); }
