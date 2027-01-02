// The shots of the films of Aqaba, Jerash and Ajloun. film.js plays them. What a shot is: see film.js.
export function shots(P, { y, sun, ease, clamp }) {
  const st = P.sites, G = (x, z, h) => [x, y(x, z) + h, z], over = (x, z, h) => [x, P.land.bare(x, z) + h, z], low = (() => { const d = sun(), l = Math.hypot(d.x, d.z) || 1; return [d.x / l, d.z / l]; })();
  if (P.name === 'aqaba') {
    const e = st.sea, A = (x, h, z) => [x, e + h, z], S = (k, f, r, h) => { const s = st.souq(k), [x, z] = s.at(f, r); return [x, y(x, z) + h, z]; }, H = st.home;
    return [
      { l: 'f1', sky: ['day'], pre: 2, after: 1, cuts: [[0, { at: [over(1500, 900, 130), over(1150, 620, 95), over(820, 380, 80)], to: [A(200, 10, 60), A(0, 0, -40), A(-250, 0, -160)], f: 52 }]] },
      { l: 'f2', sky: ['day'], after: 1, cuts: [[0, { at: [A(-330, 78, 330), A(-300, 66, 190), A(-270, 56, 60)], to: [A(10, 40, -40), A(10, 46, -50), A(20, 54, -60)], f: 54 }]] },
      { l: 'f3', sky: ['day'], cuts: [[0, { at: [A(-210, 9, -60), A(-190, 7, -130), A(-170, 6, -200)], to: [A(200, 46, -140), A(220, 50, -190), A(240, 54, -240)], f: 48 }]] },
      { l: 'f4', sky: ['gold'], cuts: [[0, { at: [G(44, -38, 1.7), G(50, -47, 2.2)], to: [G(84, -52, 5), G(84, -52, 5.5)], f: 54 }], [0.5, { at: [G(30, -18, 2), G(24, -22, 3)], to: [[8, st.flag.y + 70, -52], [8, st.flag.y + 112, -52]], f: 62 }]] },
      { l: 'f5', sky: ['dawn'], pre: 1, cuts: [[0, { at: [A(-80.5, 3.6, -246.6), A(-81.5, 3.45, -247), A(-82.4, 3.35, -247.3)], to: [A(-87, 2.95, -249.3), A(-87, 2.95, -249.3)], f: 46 }], [0.6, { at: [A(-130, 9, -215), A(-140, 12, -228)], to: [A(-60, 2, -248), A(-60, 2, -248)], f: 50 }]] },
      { l: 'f6', sky: ['day'], pre: 1, after: 1.6, cuts: [[0, { at: [[H.clown[0] + 9, H.clown[1] + 1.6, H.clown[2] + 7], [H.clown[0] + 3, H.clown[1] + 0.6, H.clown[2] + 2.2], [H.clown[0] + 1.3, H.clown[1] + 0.15, H.clown[2] + 0.9]], to: [[H.clown[0] - 3, H.clown[1], H.clown[2] - 3], [H.clown[0], H.clown[1], H.clown[2]]], f: 58 }], [0.55, { at: [[st.wreck.x - 6, st.wreck.y + 4, st.wreck.z + 9], [st.wreck.x - 3.5, st.wreck.y + 2.6, st.wreck.z + 6]], to: [[st.wreck.x, st.wreck.y + 1.2, st.wreck.z], [st.wreck.x, st.wreck.y + 1.2, st.wreck.z]], f: 58 }]] },
      { l: 'f7', sky: ['gold'], cuts: [[0, { at: [S(0.42, 0, 1.5, 1.8), S(0.36, 0, 0.8, 1.9), S(0.3, 0, 0, 2)], to: [S(0.3, 0, 3.6, 2.2), S(0.2, 0, 2.5, 2.4), S(0.1, 0, 0, 2.6)], f: 58 }]] },
      { l: 'f8', sky: ['night'], pre: 1, after: 1, cuts: [[0, { at: [A(-250, 16, 30), A(-235, 11, 10), A(-215, 7, -15)], to: [A(60, 14, -40), A(60, 16, -50), A(60, 22, -70)], f: 50 }]] },
      { l: 'f9', sky: ['dusk'], pre: 1, after: 3, cuts: [[0, { at: [A(-20, 9, -236), A(-34, 8, -238), A(-50, 7, -240)], to: [[-60 + low[0] * 500, e + 8, -248 + low[1] * 500], [-80 + low[0] * 500, e + 22, -248 + low[1] * 500]], f: 50 }]] },
    ];
  }
  void ease; void clamp; return null;
}
