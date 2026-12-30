// How tidy the player looks. Clothes get dusty from walking, slowly; a laundry makes them clean. A haircut lasts a while.
// Sellers give a little off to people who look good.
let s = { dirt: 0.25, cut: 0, wash: 0 }; try { s = { ...s, ...JSON.parse(localStorage.ammanCare ?? '{}') }; } catch {}
const save = () => { try { localStorage.ammanCare = JSON.stringify(s); } catch {} }; let n = 0;
export const care = {
  get dirt() { return s.dirt; },
  walked(m) { s.dirt = Math.min(1, s.dirt + m / 4000); if ((n += m) > 50) { n = 0; save(); } },
  pressed() { s.dirt = Math.min(s.dirt, 0.2); save(); }, washed() { s.dirt = 0; save(); }, cut() { s.cut = Date.now(); save(); },
  get off() { return (s.dirt < 0.12 ? 0.05 : 0) + (Date.now() - s.cut < 25 * 60000 ? 0.05 : 0); },
};
