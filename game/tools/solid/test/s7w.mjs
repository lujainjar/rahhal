import { world as W } from './world.mjs'; export { deep as hits } from './deep.mjs';
export const world = async (o) => { const w = await W(o); const m = w.geo.meta; await w.geo.need(m.x0 * m.region, m.z0 * m.region, (m.x1 + 1) * m.region - 1, (m.z1 + 1) * m.region - 1); return w; };
