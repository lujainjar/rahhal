# The rest of the Citadel: church, water store, palace street, small shops, town wall and loose stones, museum. Loaded by build_landmarks.py after citadel.py, whose helpers it uses.
# Own models. Places from the open map, looks from free photos that were only looked at. Shared numbers: src/landmarks/citadel-numbers.js
# palace, souq and hill lie on a slope: here they stand on level ground, and the game moves every point up or down with the hill (monuments.js, 'drape').
DUST, IRON = '#cdb591', '#3c3a36'
def old(x=0, y=0): return mixc(GOLD, OLD_, CR.random()) if CR.random() < .8 else hexc(GREY)
def tex2(p, x0, x1, z0, z1, y, n, col, amp=.02):
    m = max(2, round(n * (z1 - z0) / (x1 - x0))); return sheet(p, [[(x0 + (x1 - x0) * i / n, y + amp * nz((x0 + i * .9, 3, z0 + j * .9), .7), z0 + (z1 - z0) * j / m) for i in range(n + 1)] for j in range(m + 1)], col, True, .05)
def rubble(p, s0, l0, s1, l1, h, th=.75, far=False, bh=(.26, .44), bl=(.4, 1.0), base=-.5, rag=.35):
    """a broken wall from one point to another: rough stones on both faces, an uneven top"""
    L = math.hypot(s1 - s0, l1 - l0); M = T((s0, 0, l0)) @ Rm(-math.atan2(l1 - l0, s1 - s0), 4, 'Y'); k0 = CR.uniform(0, 99); fall = CR.choice((-1, 1, 0))
    top = lambda x: max(.35, h * (1 - (.45 * abs((x / L - .5) * 2 + fall) / 2 if fall else 0)) * (1 + rag * nz((x + k0, 0, 0), .55)))
    if far:
        n = max(1, round(L / 5)); [place(p.box(L * i / n, L * (i + 1) / n, base, top(L * (i + .5) / n), -th / 2, th / 2, ct(OLD_), 0), M) for i in range(n)]; return
    x = 0
    while x < L - .05:
        w = min(CR.uniform(.7, 1.4) * (1.4 if th > 1.2 else 1), L - x); w = L - x if L - x - w < .3 else w; t = top(x + w / 2); j = lambda: CR.uniform(-.03, .03)
        place(p.box(x, x + w, base, t - .16, -th / 2 + .02, th / 2 - .02, ct(DUST), 0), M); place(p.box(x + .02 + j(), x + w - .02 + j(), t - .2, t + CR.uniform(-.05, .12), -th / 2 + j(), th / 2 + j(), ct(old()), .055), M); x += w
    for Q in (M @ T((0, 0, th / 2)), M @ Rm(PI, 4, 'Y') @ T((-L, 0, th / 2))):
        f = (lambda x: top(x)) if Q is not None and Q[0][3] == (M @ T((0, 0, th / 2)))[0][3] else (lambda x: top(L - x)); ashlar(p, 0, L, base + .45, h * 1.6, Q, old, bh, bl, top=lambda x, f=f: f(x) - .12, out=.05, miss=.02, dk=.66)
def small_column(p, s, l, h, r=.29, H=4.1, far=False, y=0, col=PALE):
    """a column of the church: worn foot, one or two pieces of shaft, a leafy top if it stands whole"""
    whole = h > H - .1
    if far:
        p.box(s - .42, s + .42, y, y + .3, l - .42, l + .42, ct(col), 0); place(p.lathe([(0, r), (h - (.5 if whole else 0), r * .9)] + ([(h - .1, r * 1.6), (h, r * 1.6)] if whole else []) + [(h, .001)], 7, ct(col)), T((s, y, l))); return
    M = T((s, y, l)); stone(p, -.44, .44, -.1, .2, -.44, .44, ct(col), M, .015, .9, .03); place(p.lathe([(.18, .40), (.24, .43), (.30, .42), (.33, .35), (.37, .34), (.41, .37), (.45, .35), (.48, r)], 16, ct(col, .03)), M)
    t = h - .62 if whole else h; m = t * CR.uniform(.45, .65) if t > 2 else 0
    for a, b in ([(0.46, m), (m, t)] if m else [(.46, max(.6, t))]): drum(p, r * (1 - .1 * a / H), r * (1 - .1 * b / H), a, b, ct(col, .08), 14, M, broken=0 if whole or b == m else .3, chip=.5)
    if whole: capital(p, r * .98, M @ T((0, t, 0)), col, .1)
def church(far=False):
    t = CN['church']; s = Site('church'); p, f = s['old'], s['floor']; W, L, F, D, A = t['w'], t['l'], t['floor'], t['door'], t['apse']
    p.box(-W - .5, W + .5, -1.6, F - .06, -L - .5, L + .5, ct(DUST), 0); p.lathe([(-1.6, A + .7), (F - .06, A + .7), (F - .06, .01)], 12 if far else 24, ct(DUST), (0, 0, L))
    if far: f.box(-W, W, F - .1, F, -L, L, ct(OLD_), 0)
    else:       # paving of worn slabs in the aisles, small stones in the nave, a raised floor before the apse
        z = -L
        while z < L:
            d = min(CR.uniform(.55, .95), L - z); x = -W
            while x < W:
                w = min(CR.uniform(.6, 1.4), W - x)
                if not (abs(x + w / 2) < 2.7 and z < t['screen'] - 1): k = CR.uniform(-.015, .02); f.box(x + .012, x + w - .012, F - .1, F + k, z + .012, z + d - .012, ct(old(), .1), .02)
                x += w
            z += d
        tex2(s['pebble'], -2.9, 2.9, -L, t['screen'], F - .02, 10, '#d9c8a6', .02)
        for e in (-1, 1): f.box(e * 2.95 - .09, e * 2.95 + .09, F - .1, F + .03, -L, t['screen'], ct(PALE), .02)
    f.box(-2.7, 2.7, F - .1, F + .2, t['screen'], L, ct(OLD_), 0 if far else .03); f.lathe([(F - .1, A - .1), (F + .19, A - .1), (F + .19, .01)], 8 if far else 16, ct(OLD_), (0, 0, L - .02), a0=0, a1=PI)
    for a, b, c, d, h in ((-W, -L, -W, L, 1.5), (W, -L, W, L, 1.25), (-W, -L, -4.6, -L, 1.2), (-3.2, -L, -D, -L, 1.7), (D, -L, 3.2, -L, 1.5), (4.6, -L, W, -L, 1.0), (-W, L, -A - .1, L, 1.7), (A + .1, L, W, L, 1.4)): rubble(p, a, b, c, d, h + F, .8, far, (.4, .58), (.7, 1.5))
    n = 9       # the round end, two or three rows of big well cut stones
    for k in range(n):
        a0, a1 = -PI / 2 + PI * k / n, -PI / 2 + PI * (k + 1) / n; rubble(p, sin(a0) * (A + .3), L + cos(a0) * (A + .3), sin(a1) * (A + .3), L + cos(a1) * (A + .3), 1.75 + F, .75, far, (.4, .55), (.7, 1.1), rag=.15)
    for x, z, h in t['cols']:
        if h: small_column(p, x, z, h, t['r'], far=far, y=F)
    if far: return s
    for a, b in ((-2.7, -.75), (.75, 2.7)):       # what is left of the low stone screen
        for k in range(3): x = a + (b - a) * k / 2; stone(p, x - .11, x + .11, F, F + CR.uniform(.7, 1.05), t['screen'] - .11, t['screen'] + .11, ct(PALE), None, .01, 1, .02)
        p.box(a, b, F, F + .55, t['screen'] - .05, t['screen'] + .05, ct(PALE), .02)
    for x, z, a, q in ((5.3, -4, .4, 1.6), (-5.4, 3.2, 1.9, 1.2), (4.9, 4.6, 2.6, 1.0), (-1.1, -9.2, .9, 1.3)): drum(p, .28, .27, -q / 2, q / 2, ct(PALE), 14, T((x, F + .24, z)) @ Rm(a, 4, 'Y') @ Rm(PI / 2, 4, 'X'), chip=2)
    for x, z in ((5.4, 1.2), (-5.2, -2.0)): capital(p, .27, T((x, F, z)) @ Rm(CR.uniform(0, 1), 4, 'Y') @ Rm(.2, 4, 'X'), PALE, .3)
    return s
def rail(p, pts, h=1.0, col=IRON):
    """an iron railing: posts, a hand rail and two thin bars"""
    for q in pts: p.box(q[0] - .03, q[0] + .03, q[1] - .2, q[1] + h, q[2] - .03, q[2] + .03, col, 0)
    for y, r in ((h, .032), (h * .62, .016), (h * .28, .016)): p.tube([(q[0], q[1] + y, q[2]) for q in pts], r, 5, col)
def cistern(far=False):
    t = CN['cistern']; s = Site('cistern'); p = s['old']; R, O, D, F = t['r'], t['out'], t['deep'], t['floor']; n = 24 if far else 64; a0, a1 = t['a0'], t['a1']
    g = s['pebble']; ring(g, [(O + .3, -.5), (O, F - .05), (R + 2.4, F), (R + 1.5, F + .02)], 0, 2 * PI, n, ct(DUST), .05); ring(p, [(R + 1.5, F + .02), (R + 1.45, F + .1), (R - .02, F + .1)], 0, 2 * PI, n, ct(OLD_), .08)
    ring(p, [(R, F + .1), (R + .06, -D - .3)], 0, 2 * PI, n, ct(GOLD), .05); ring(g, [(R + .1, -D), (R * .5, -D - .04), (.01, -D - .06)], 0, 2 * PI, 24, '#d6c4a0', .05); c = s['dark']
    if far: return s
    m = 40      # the wall inside, laid stone by stone in flat pieces that follow the round
    for k in range(m):
        a = 2 * PI * (k + .5) / m; w = R * math.tan(PI / m); ashlar(p, -w, w, -D, F + .08, Rm(a, 4, 'Y') @ T((0, 0, R + .03)) @ Rm(PI, 4, 'Y'), lambda x, y: mixc(old(), '#8d7c60', max(0, .5 - (y + D) * .35)), (.32, .42), (.5, 1.0), out=.05, miss=.01, dk=.7)
    for k in range(56): a = 2 * PI * k / 56; d = CR.uniform(1.0, 1.45); stone(p, -.44, .44, -.12, CR.uniform(.1, .2), -.05, d, ct(old()), Rm(a, 4, 'Y') @ T((0, F, R)), .03, .9, .05)
    st = t['steps']     # long stones that stick out of the wall
    for k in range(st):
        a = a0 + (a1 - a0) * (k + .5) / st; y = F - (D + F) * (k + 1) / st; stone(p, -.27, .27, y - .24, y, -.1, t['sw'], ct(PALE, .1), Rm(a, 4, 'Y') @ T((0, 0, R - t['sw'])), .012, .9, .03)
    drum(p, .36, .34, 0, 1.0, ct(PALE), 16, T((0, -D - .06, 0)), broken=.2); p.lathe([(0, .9), (.12, .85), (.14, .3)], 18, ct(OLD_), (0, -D - .06, 0))
    w = s['tile']; w.lathe([(-D - .015, 3.1), (-D - .012, .01)], 24, '#4f5636', (-1.6, 0, 1.4))      # rain water that is left over
    for a in (.7, 4.4): place(c.box(-.2, .2, -1.6, -1.1, -.02, .06, '#14110d', 0), Rm(a, 4, 'Y') @ T((0, 0, R - .06)))
    gap = .16; N_ = 40; q = [a1_ for a1_ in (a0 + gap / 2 + (2 * PI - gap) * k / N_ for k in range(N_ + 1))]; rail(c, [(sin(a) * (R + .55), F + .1, cos(a) * (R + .55)) for a in q])
    return s
def arch_wall(p, s0, s1, l, h, a, b, far):
    """a high piece of wall with an arched door between a and b"""
    w = b - a; o = [(s0, -.5), (s1, -.5), (s1, h * .82), (s1 - .5, h * .84), (b + .5, h * .97), ((a + b) / 2, h), (a - .3, h * .93), (s0 + .6, h * .8), (s0, h * .74)]; H = w / 2 + 1.75
    o2 = place(wall(p, o, [hole((a + b) / 2, -.45, w, H + .45, 'round', 8)], -.45, .45, ct(DUST)), T((0, 0, l)))
    if far: return
    top = lambda x: h * (.84 + .13 * (1 - min(1, abs(x - (a + b) / 2) / (s1 - s0) * 2)))
    for M, q in ((T((0, 0, l + .45)), 1), (T((0, 0, l - .45)) @ Rm(PI, 4, 'Y'), -1)):
        m = q * (a + b) / 2; u, v = sorted((q * s0, q * s1)); ashlar(p, u, v, 0, h * 1.02, M, old, (.36, .52), (.5, 1.15), holes=[round_top(m, w / 2 + .32, H - w / 2)], top=lambda x, q=q: top(q * x) - .1, rag=.12, out=.06, dk=.66); voussoirs(p, m, H - w / 2, w / 2, w / 2 + .36, -.05, .09, 9, OLD_, M)
def palace(far=False):
    t = CN['palace']; s = Site('palace'); p = s['old']
    for a, b, c, d, h in t['walls']: rubble(p, a, b, c, d, h, .8 if h < 3 else .95, far, (.36, .56), (.7, 1.5))
    a, b, l = t['arch']; arch_wall(p, a - 1.6, b + 1.6, l, 5.2, a, b, far)
    for x, z, h in t['cols']: small_column(p, x, z, h, .3, 9, far, 0, OLD_)
    if far: return s
    f = s['floor']      # what is left of the paving of the street
    for _ in range(150):
        x, z = CR.uniform(-3.1, 3.1), CR.uniform(-26, 22); w, d = CR.uniform(.35, .7), CR.uniform(.3, .5); place(f.box(-w, w, -.2, .045 + CR.uniform(0, .02), -d, d, ct(old(), .1), .03), T((x, 0, z)) @ Rm(CR.uniform(-.06, .06), 4, 'Y'))
    for _ in range(26): x, z = CR.choice((-1, 1)) * CR.uniform(6.5, 14.5), CR.uniform(-22, 1); w = CR.uniform(.2, .42); stone(p, -w, w, -.15, CR.uniform(.2, .45), -w * .7, w * .7, ct(old()), T((x, 0, z)) @ Rm(CR.uniform(0, 3), 4, 'Y'), .04, .8, .07)
    return s
def souq(far=False):
    s = Site('souq')
    for a, b, c, d, h in CN['souq']['walls']: rubble(s['old'], a, b, c, d, h, .65, far, (.3, .42), (.5, 1.0))
    return s
def hill(far=False):
    t = CN['hill']; s = Site('hill'); p = s['old']
    for a, b, c, d, h in t['walls']: rubble(p, a, b, c, d, h, 1.6, far, (.45, .62), (.8, 1.6), base=-1.2)
    if far: return s
    for x, z, r, a in t['stones']: stone(p, -r, r, -.25, r * CR.uniform(.7, 1.1), -r * .75, r * .75, ct(mixc(old(), GREY, .3)), T((x, 0, z)) @ Rm(a, 4, 'Y'), .1 * r + .02, max(.5, r * 1.3), .16)
    for x, z, a, L in t['drums']: r = CR.uniform(.27, .4); drum(p, r, r * .97, -L / 2, L / 2, ct(OLD_), 14, T((x, r * .85, z)) @ Rm(a, 4, 'Y') @ Rm(PI / 2, 4, 'X'), chip=2)
    d = s['dark']
    for x, z, a in t['boards']:     # leaning boards with a small drawing of the ruins, no words
        M = T((x, 0, z)) @ Rm(a, 4, 'Y')
        for e in (-.42, .42): place(d.box(e - .03, e + .03, -.2, .95, -.03, .03, IRON, 0), M)
        B = M @ T((0, .98, .02)) @ Rm(-.95, 4, 'X'); place(s['tile'].box(-.55, .55, -.36, .36, -.02, .02, '#5a4632', 0), B); place(s['tile'].box(-.5, .5, -.31, .31, .02, .026, '#e7dcc4', 0), B)
        for k in range(4): place(s['tile'].box(-.42 + k * .1, -.36 + k * .1, -.05, .2, .026, .032, '#b79a6c', 0), B); place(s['tile'].box(.02, .42 - .07 * (k % 2), .17 - k * .09, .2 - k * .09, .026, .032, '#6b6152', 0), B)
    return s
def museum(far=False):
    """the old museum of 1951: one low floor of pale stone with a porch, and old stones set out in front of it"""
    t = CN['museum']; s = Site('museum'); p, g, d = s['cut'], s['old'], s['dark']; F, H = t['floor'], t['h']; x0, x1, z0, z1 = t['main']; a, b, _, z2 = t['front']; da, db = t['door']; C = '#ece2cc'; bv = 0 if far else .02
    g.box(x0 - .35, x1 + .35, -2.4, F, z0 - .35, z1 + .35, ct(OLD_), bv); g.box(a - .35, b + .35, -2.4, F, z1, z2 + .35, ct(OLD_), bv)
    top = F + H; low = top - .7
    if far:
        p.box(x0, x1, F, top, z0, z1, C, 0); p.box(a, b, F, low, z1, z2, C, 0)
        for M, w in ((T((0, 0, z2)), (a, b)),): place(d.box(da, db, F, F + 2.6, 0, .05, '#2a2019', 0), M)
        for x in range(4): d.box(x0 + 2.6 + x * 6, x0 + 4 + x * 6, F + 1.4, F + 3.6, z0 - .04, z0, '#1b2226', 0)
        return s
    def side(M, w0, w1, h, holes):
        o = [(w0 + .03, F), (w1 - .03, F), (w1 - .03, h), (w0 + .03, h)]; place(wall(p, o, [hole(x, y, w, q, 'square') for x, y, w, q in holes], -.45, 0, tone(C, .02)), M)
        for x, y, w, q in holes:
            r = w / 2; place(d.box(x - r, x + r, y, y + q, -.3, -.26, '#1b2327', 0), M); door = w > 1.9
            for e in (-1, 1): place(g.box(x + e * (r + .1) - .1, x + e * (r + .1) + .1, y - .1, y + q + .1, -.02, .07, ct(PALE), .012), M)
            place(g.box(x - r - .32, x + r + .32, y + q, y + q + .3, -.02, .12, ct(PALE), .02), M)
            if not door:
                place(g.box(x - r - .28, x + r + .28, y - .2, y, -.02, .16, ct(PALE), .02), M)
                for k in range(1, 6): xx = x - r + w * k / 6; place(d.box(xx - .015, xx + .015, y, y + q, -.12, -.09, IRON, 0), M)
                for k in (.33, .66): place(d.box(x - r, x + r, y + q * k - .02, y + q * k + .02, -.13, -.1, IRON, 0), M)
        n = max(1, round((w1 - w0) / 5)); place(g.box(w0 - .02, w1 + .02, F, F + .5, 0, .07, ct(OLD_), .02), M); place(g.box(w0 - .1, w1 + .1, h - .55, h - .3, 0, .22, ct(PALE), .03), M); place(g.box(w0 - .12, w1 + .12, h, h + .2, -.5, .16, ct(PALE), .03), M)
    W = lambda xs, w=1.25: [(x, F + 1.5, w, 2.1) for x in xs]
    side(T((0, 0, z2)), a, b, low, W((a + 2.1, a + 4.7, b - 2.0, b - 3.9), 1.1) + [((da + db) / 2, F + .02, db - da, 2.7)])
    side(T((0, 0, z1)), x0, a, top, W((x0 + 1.8,))); side(T((0, 0, z1)), b, x1, top, W((b + 2.7,)))
    side(T((0, 0, z0)) @ Rm(PI, 4, 'Y'), -x1, -x0, top, W((-9.4, -5.6, -1.9, 1.9, 5.6, 9.4))); side(T((x1, 0, 0)) @ Rm(PI / 2, 4, 'Y'), -z1, -z0, top, W((-4.4, -.4, 3.6, 7.6, 10.8))); side(T((x0, 0, 0)) @ Rm(-PI / 2, 4, 'Y'), z0, z1, top, W((-10.6, -7, -3, 1, 5)))
    side(T((b, 0, 0)) @ Rm(PI / 2, 4, 'Y'), -z2, -z1, low, W((-9.9,))); side(T((a, 0, 0)) @ Rm(-PI / 2, 4, 'Y'), z1, z2, low, W((9.9,)))
    g.box(x0 + .3, x1 - .3, top - .3, top - .1, z0 + .3, z1 - .3, '#bfb49c', 0); g.box(a + .3, b - .3, low - .3, low - .1, z1 - .3, z2 - .3, '#bfb49c', 0)
    p.box(a, b, low - .4, top + .1, z1 - .5, z1 - .06, C, 0)
    for x, z, h in ((x0, z0, top), (x1, z0, top), (x0, z1, top), (x1, z1, top), (a, z2, low), (b, z2, low)):      # bigger stones up the corners
        y = F + .5; k = 0; i, j = (1 if x in (x0, a) else -1), (1 if z == z0 else -1)
        while y < h - .6: e = min(y + .5, h - .55); u, v = (.62, .4) if k % 2 else (.4, .62); q = sorted((x - i * .05, x + i * u)); r = sorted((z - j * .05, z + j * v)); g.box(q[0], q[1], y + .008, e - .008, r[0], r[1], ct(PALE, .05), .02); y = e; k += 1
        q = sorted((x - i * .2, x + i * .3)); r = sorted((z - j * .2, z + j * .3)); g.box(q[0], q[1], h - .56, h + .21, r[0], r[1], ct(PALE), .03); q = sorted((x - i * .06, x + i * .3)); r = sorted((z - j * .06, z + j * .3)); g.box(q[0], q[1], F - .01, F + .5, r[0], r[1], ct(OLD_), .02)
    p.box(-7, 5, top - .2, top + 1.35, -7.5, 1.5, C, .02); g.box(-7.2, 5.2, top + 1.35, top + 1.55, -7.7, 1.7, ct(PALE), .03)      # the higher middle, with a row of small windows
    for M, n, w in ((T((-1, 0, 1.5)), 7, 12), (T((-1, 0, -7.5)) @ Rm(PI, 4, 'Y'), 7, 12), (T((5, 0, -3)) @ Rm(PI / 2, 4, 'Y'), 5, 9), (T((-7, 0, -3)) @ Rm(-PI / 2, 4, 'Y'), 5, 9)):
        for k in range(n): x = w * ((k + .5) / n - .5); place(d.box(x - .5, x + .5, top + .45, top + 1.05, 0, .03, '#1b2327', 0), M)
    w = s['paint']; m = (da + db) / 2      # wooden door, porch roof on two old columns
    for e in (-1, 1): w.box(m + e * .53 - .5, m + e * .53 + .5, F + .02, F + 2.68, z2 - .24, z2 - .16, '#4a2c18', .01); [w.box(m + e * .53 - .36, m + e * .53 + .36, F + y, F + y + .95, z2 - .16, z2 - .13, '#5c3a20', .015) for y in (.25, 1.4)]
    for k in range(8): g.box(m - 2.75 + k * .02, m + 2.75 - k * .02, -1.4, F - .001 - .14 * (7 - k), z2 + .3, z2 + 3.54 - .36 * k, ct(OLD_), .02)
    for e in (-1, 1): shaft_ = small_column(g, m + e * 1.9, z2 + .75, 3.1, .2, 3.1, y=F - .02, col=PALE)
    g.box(m - 2.5, m + 2.5, F + 3.08, F + 3.36, z2 - .1, z2 + 1.25, ct(PALE), .03)
    for x, z, a_, kind in ((-7.0, 14.4, .1, 0), (4.9, 14.6, -.15, 0), (-4.4, 14.6, 0, 1), (7.6, 14.2, 0, 1), (9.4, 9.4, 0, 1), (-10.6, 9.6, .4, 2), (10.4, 11.6, .9, 2)):      # stone coffins, short columns, big leafy tops
        M = T((x, 0, z)) @ Rm(a_, 4, 'Y')
        if kind == 0: place(wall(g, [(-1.05, -.42), (1.05, -.42), (1.05, .42), (-1.05, .42)], [[(-.9, -.28), (.9, -.28), (.9, .28), (-.9, .28)]], 0, .8, ct(PALE), .02), M @ T((0, -.05, 0)) @ Rm(-PI / 2, 4, 'X')); place(g.box(-.92, .92, -.2, .12, -.3, .3, ct(GREY), 0), M); [place(g.lathe([(0, .001), (.03, .2), (.05, .19), (.05, .1), (.03, .08), (.05, .001)], 16, ct(PALE), axis='Z'), M @ T((q, .4, .43))) for q in (-.6, 0, .6)]
        elif kind == 1: small_column(g, x, z, CR.uniform(1.3, 2.0), .26, 4, col=OLD_)
        else: stone(g, -.6, .6, -.3, .15, -.6, .6, ct(GREY), M, .02, 1, .04); capital(g, .42, M @ T((0, .15, 0)), OLD_, .2)
    return s
PLACES_CITADEL2 = [church, cistern, palace, souq, hill, museum]
