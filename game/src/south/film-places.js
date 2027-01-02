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
  if (P.name === 'jerash') {
    const C = (s, off, h) => { const [x, z] = st.cardo(s, off); return G(x, z, h); }, A = st.artemis, B = st.theatre, H = st.hippo, hy = H.y;
    return [
      { l: 'f1', sky: ['dawn'], pre: 3, after: 1, cuts: [[0, { at: [over(190, 260, 70), over(150, 170, 56), over(118, 90, 46)], to: [G(0, 0, 4), G(4, -30, 4), G(20, -90, 4)], f: 52 }]] },
      { l: 'f2', sky: ['day'], after: 0.6, cuts: [[0, { at: [G(22, 352, 1.6), G(21, 336, 1.9), G(20.3, 318, 2.2), G(20, 300, 2.6)], to: [[20, st.arch.y + 9, 300], [20, st.arch.y + 8, 296], [18, st.arch.y + 6, 262], [14, st.arch.y + 3, 200]], f: 58 }]] },
      { l: 'f3', sky: ['day'], cuts: [[0, { at: [over(64, 66, 30), over(20, 78, 34), over(-46, 58, 30)], to: [G(0, 0, 2), G(0, -4, 2), G(4, -8, 2)], f: 56 }], [0.6, { at: [G(-12, 24, 1.2), G(-4, 12, 1.5)], to: [G(16, -40, 6), G(18, -50, 5)], f: 56 }]] },
      { l: 'f4', sky: ['gold'], cuts: [[0, { at: [C(56, 1.5, 0.45), C(74, 0.8, 0.5), C(92, 0, 0.6)], to: [C(120, 0, 2.5), C(150, 0, 3), C(180, 0, 3)], f: 60 }], [0.58, { at: [[H.x + 26, hy + 9, H.z + 60], [H.x + 18, hy + 7, H.z + 40]], to: [[H.x, hy + 1, H.z], [H.x - 2, hy + 1, H.z - 30]], f: 56 }]] },
      { l: 'f5', sky: ['day'], pre: 0.6, cuts: [[0, { at: [[B.x, B.y + 1.5, B.z - 2], [B.x, B.y + 6, B.z + 8], [B.x, B.y + 17, B.z + 27]], to: [[B.x, B.y + 4, B.z - 20], [B.x, B.y + 2, B.z - 17], [B.x, B.y + 1, B.z - 12]], f: 66 }]] },
      { l: 'f6', sky: ['gold'], cuts: [[0, { at: [G(-50, -372, 1.4), G(-56, -378, 1.6), G(-62, -386, 1.8)], to: [[A.x + 16, A.y + 13, A.z], [A.x + 16, A.y + 15, A.z], [A.x + 16, A.y + 16, A.z + 2]], f: 62 }]] },
      { l: 'f7', sky: ['day'], cuts: [[0, { at: [over(110, -60, 40), over(150, -90, 36), over(196, -112, 34)], to: [[250, 568, -150], [330, 570, -130], [400, 574, -60]], f: 54 }], [0.6, { at: [G(394, -130, 2), G(395, -110, 2)], to: [G(398, -20, 4), G(398, 0, 4)], f: 56 }]] },
      { l: 'f8', sky: ['dusk'], pre: 1, after: 3.4, cuts: [[0, { at: [C(30, 3, 2), over(20, -20, 24), over(40, 40, 62)], to: [C(120, 0, 4), C(200, 0, 2), C(300, 0, 2)], f: 56 }]] },
    ];
  }
  void ease; void clamp; return null;
}
