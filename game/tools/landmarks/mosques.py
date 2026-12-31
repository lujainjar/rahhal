# The King Abdullah I Mosque (blue dome) and the Abu Darwish Mosque (black and white). Loaded by build_landmarks.py after citadel.py, whose helpers it uses.
# Own models. Outlines and places of the minarets: open map. Looks: free photos that were only looked at. Shared numbers: src/landmarks/mosque-numbers.js
MN = json.loads(open(os.path.join(HERE, '..', '..', 'src', 'landmarks', 'mosque-numbers.js'), encoding='utf-8').read().split('\nexport default ', 1)[1])
STONE, STONE2, NAVY, SKY, GLASS = '#ece4d3', '#dcd1ba', '#24507a', '#7fb0bd', '#16222b'
def stepped(x, y, w, h, k=3, d=.42):
    """a tall opening whose top closes in steps, the sign of this mosque"""
    r = w / 2; s = r * .72 / k; L = [(x - r, y), (x + r, y)]; q = [(x + r, y + h - k * d)]
    for i in range(k): q += [(x + r - s * (i + 1), y + h - (k - i) * d), (x + r - s * (i + 1), y + h - (k - i - 1) * d)]
    return L + q + [(2 * x - a, b) for a, b in reversed(q)]
def crescent(p, x, y, z, s, col='#2c2a26', far=False):
    if far: return p.lathe([(0, .12 * s), (2.4 * s, .02 * s)], 4, col, (x, y, z))
    p.lathe([(0, .10), (.35, .16), (.6, .06), (.8, .2), (1.05, .05), (1.25, .12), (1.45, .03)], 8, col, (0, 0, 0)); o = p.obs[-1]
    q = [(sin(t) * .5, 1.95 - cos(t) * .5, 0) for t in [(-2.35 + 4.7 * k / 14) for k in range(15)]]; c = p.tube(q, [.015 + .075 * sin(PI * k / 14) for k in range(15)], 6, col)
    for v in (o, c): place(v, T((x, y, z)) @ Matrix.Scale(s, 4))
def towers(s, x, z, H, far):
    """a slim square tower with cut corners, a wide crown on heavy brackets, two small rooms and a point"""
    c, d = s['cut'], s['dark']; w = 2.0; O = []; y1 = H * .69; k8 = lambda r0, y0, r1, y1_, col=STONE: O.append(place(c.lathe([(y0, r0), (y1_, r1), (y1_, .01)], 8, tone(col, .02), smooth=False), Rm(PI / 8, 4, 'Y')))
    O.append(c.box(-w - .35, w + .35, -3, 3.4, -w - .35, w + .35, tone(STONE2, .02), 0 if far else .1)); O.append(c.box(-w, w, 3.4, y1, -w, w, tone(STONE, .02), 0 if far else .45))
    k8(w * 1.02, y1 - .4, w * 1.55, y1 + 1.6); k8(w * 1.6, y1 + 1.6, w * 1.6, y1 + 2.7, STONE2); k8(1.7, y1 + 2.7, 1.55, y1 + 6.2); k8(2.3, y1 + 6.2, 2.3, y1 + 6.7, STONE2); k8(1.45, y1 + 6.7, 1.35, y1 + 8.6); k8(1.75, y1 + 8.6, 1.75, y1 + 8.9, STONE2); k8(1.3, y1 + 8.9, .12, H)
    for k in range(8):
        a = Rm(PI / 4 * k, 4, 'Y')
        if not far:
            O.append(place(wall(c, [(0, y1 - 2.6), (.5, y1 - 1.6), (1.5, y1 + 1.0), (1.85, y1 + 1.6), (1.85, y1 + 5.9), (1.3, y1 + 6.3), (1.3, y1 + 2.7), (0, y1 + 1)], [], -.21, .21, tone(STONE, .02)), a @ T((0, 0, w * .84)) @ Rm(-PI / 2, 4, 'Y')))
            O.append(place(d.box(-.32, .32, y1 + 3.2, y1 + 5.6, 0, .06, GLASS, 0), a @ T((0, 0, 1.5))))
            O.append(place(c.box(-.75, .75, y1 + 2.7, y1 + 3.55, -.07, .07, tone(STONE2), .02), a @ Rm(PI / 8, 4, 'Y') @ T((0, 0, w * 1.42))))
    if not far:
        for k in range(4):
            a = Rm(PI / 2 * k, 4, 'Y')
            for y in (7, 12.2, 17.4, 22.6): O.append(place(d.box(-.13, .13, y, y + 3.6, 0, .03, GLASS, 0), a @ T((0, 0, w))))
            for y in (5.2, 16.2, 27): O.append(place(s['tile'].box(-w * .62, w * .62, y - .4, y - .12, 0, .05, NAVY, 0), a @ T((0, 0, w))))
    for o in O: place(o, T((x, 0, z)))
    crescent(s['lead'], x, H - .1, z, 1.35, far=far)
def kiosk(s, x, z, far, r=3.6, F=-1.2):
    """an eight sided room in the yard wall, under a small dome of blue tiles"""
    c, t = s['cut'], s['tile']; M = T((x, 0, z)); ap = r * cos(PI / 8); w = 2 * r * sin(PI / 8)
    for k in range(8):
        A = M @ Rm(PI / 4 * k, 4, 'Y')
        if far: place(c.box(-w / 2, w / 2, F - 2, 5.6, ap - .4, ap, tone(STONE, .02), 0), A); continue
        place(wall(c, [(-w / 2, F - 2), (w / 2, F - 2), (w / 2, 5.6), (-w / 2, 5.6)], [stepped(0, F + .9, w * .46, 4.3, 3, .36)], ap - .45, ap, tone(STONE, .02)), A); place(s['dark'].box(-w * .3, w * .3, F + .8, 5, ap - .5, ap - .46, GLASS, 0), A); place(c.box(-w / 2 - .1, w / 2 + .1, 5.5, 5.95, ap - .5, ap + .15, tone(STONE2), .03), A)
    n = 12 if far else 32; t.lathe([(5.6 + sin(q) * r * .72, max(.01, cos(q) * r * .95)) for q in [PI / 2 * k / (5 if far else 10) for k in range((5 if far else 10) + 1)]], n, '#2f73a8', (x, .2, z))
    if not far: t.lathe([(5.72, r * .97), (6.0, r * .98), (6.02, r * .9)], n, '#8fc3cf', (x, .2, z))
    crescent(s['lead'], x, 5.75 + r * .72, z, .95, far=far)
def roof(q, a, R, r):       # from a straight edge of the eight sides (q = -1..1) to the round foot of the dome
    e = Vector((q * R * math.tan(PI / 8), 0, R)); w = q * PI / 8; return e, Vector((sin(w) * r, 0, cos(w) * r))
def kamosque(far=False):
    t = MN['kamosque']; s = Site('kamosque'); c, d, b = s['cut'], s['dark'], s['tile']; R, H, E, D = t['a'], t['wall'], t['eave'], t['drum']; w = 2 * R * math.tan(PI / 8); n = 2 if far else 10
    c.lathe([(-3.5, R + 3.6), (-.02, R + 3.0), (0, R + 2.9), (0, 1)], 8, tone(STONE2, .02), smooth=False); place(c.obs[-1], Rm(PI / 8, 4, 'Y'))
    for k in range(8):
        A = Rm(PI / 4 * k, 4, 'Y')
        if far: place(c.box(-w / 2, w / 2, -.5, E, R - 1.2, R, tone(STONE, .02), 0), A); [place(d.box(x - 1, x + 1, 1.4, 8, R, R + .04, GLASS, 0), A) for x in (-6, -2, 2, 6)]
        else:
            front = k == 0; xs = (-7.2, -4.2, 4.2, 7.2) if front else (-7.2, -3.6, 0, 3.6, 7.2)
            place(wall(c, [(-w / 2, -.5), (w / 2, -.5), (w / 2, H), (-w / 2, H)], [stepped(x, 1.3, 1.9, 6.9, 4, .45) for x in xs], R - 1.1, R, tone(STONE, .02)), A); place(d.box(-w / 2 + 1, w / 2 - 1, 1, 8.6, R - .8, R - .74, GLASS, 0), A)
            for x in xs:
                for y in (2.9, 4.5, 6.1): place(b.box(x - .95, x + .95, y - .05, y + .05, R - .74, R - .66, '#9db7bd', 0), A)
                place(b.box(x - .04, x + .04, 1.3, 8.2, R - .74, R - .66, '#9db7bd', 0), A); place(c.box(x - 1.2, x + 1.2, .95, 1.3, R - .2, R + .3, tone(STONE2), .03), A)
            for x in (-5.4, -1.8, 1.8, 5.4) if not front else (-5.7, 5.7): place(c.box(x - .42, x + .42, 0, H - .5, R, R + .42, tone(STONE), .04), A)
            place(b.box(-w / 2 - .1, w / 2 + .1, H - .55, H - .1, R, R + .1, NAVY, 0), A); place(c.box(-w / 2 - .25, w / 2 + .25, H, E, R - 1.4, R + .35, tone(STONE2), .05), A)
            place(c.box(-.75, .75, -.5, E + .5, -.75, .75, tone(STONE), .08), A @ Rm(PI / 8, 4, 'Y') @ T((0, 0, R / cos(PI / 8) - .15)))
        def strip(p, u0, u1, lift, col, v0=-1, v1=1):
            rows = []
            for u in (u0, u1):
                row = []
                for i in range(n + 1): q = v0 + (v1 - v0) * i / n; e, f = roof(q, 0, R - .5, 17.6); v = e.lerp(f, u); row.append((v.x, E - .1 + (D - E + .1) * u + lift, v.z))
                rows.append(row)
            place(sheet(p, rows, col), A)
        strip(c, 0, 1, 0, tone(STONE2, .02)); strip(b, .30, .42, .05, NAVY); strip(b, .46, .50, .05, SKY)
        if not far: strip(b, .0, .3, .06, NAVY, -1, -.95); strip(b, 0, .3, .06, NAVY, .95, 1); strip(c, .62, .98, .5, tone(STONE), -.45, .45); strip(b, .60, .64, .52, SKY, -.45, .45)
    # the ring of windows at the foot of the dome
    r = t['dome'] + .04
    for k in range(48): A = Rm(2 * PI * k / 48, 4, 'Y'); place(d.box(-.52, .52, D + 1.35, D + 3.55, r - .3, r + (.02 if far else .0), '#13202c', 0), A); far or (place(b.box(-.62, -.52, D + 1.25, D + 3.65, r - .3, r + .09, '#a9c9cf', 0), A), place(b.box(.52, .62, D + 1.25, D + 3.65, r - .3, r + .09, '#a9c9cf', 0), A), place(b.box(-.62, .62, D + 3.55, D + 3.68, r - .3, r + .09, '#a9c9cf', 0), A))
    crescent(s['lead'], 0, t['top'] - .1, 0, 2.0, far=far)
    # the front door of the prayer hall
    if not far:
        place(wall(c, [(-3.6, -.5), (3.6, -.5), (3.6, 9.4), (-3.6, 9.4)], [stepped(0, -.45, 3.6, 7.4, 5, .5)], R, R + 1.7, tone(STONE), .03), Matrix.Identity(4)); s['paint'].box(-1.8, 1.8, 0, 6.6, R + .2, R + .3, '#5a3a22', 0); [s['paint'].box(x - .7, x + .7, y, y + 1.6, R + .3, R + .36, '#6d4a2c', .02) for x in (-.88, .88) for y in (.3, 2.2, 4.1)]; b.box(-3.2, 3.2, 8.2, 8.8, R + 1.7, R + 1.78, NAVY, 0)
    # the yard: a wall of pale stone outside, arches inside
    Y = [Vector((q[0], 0, q[1])) for q in t['yard']]; g0, g1, gw = t['gate']
    for q0, q1 in zip(Y, Y[1:]):
        L = (q1 - q0).length; u = (q1 - q0) / L; M = T(q0) @ Rm(-math.atan2(u.z, u.x), 4, 'Y'); inn = -1 if (M.inverted() @ Vector((0, 0, 0))).z < 0 else 1; parts = [(0, L)]
        if q0.z > 47 and q1.z > 47 and abs(L - 58) < 2: gx = (Vector((g0, 0, g1)) - q0).dot(u); parts = [(0, gx - gw - 1.6), (gx + gw + 1.6, L)]
        for a, e in parts:
            place(c.box(a, e, -4, 4.6, -.3, .3, tone(STONE, .02), 0 if far else .02), M); far or place(c.box(a - .1, e + .1, 4.6, 5.0, -.42, .42, tone(STONE2), .04), M)
            if far: continue
            m = max(1, round((e - a) / 4.4)); z0, z1 = sorted((inn * 2.7, inn * 3.2)); W = (e - a) / m
            place(wall(c, [(a, -4), (e, -4), (e, 4.7), (a, 4.7)], [stepped(a + W * (i + .5), -3.9, W * .66, 7.6, 3, .4) for i in range(m)], z0, z1, tone(STONE, .02)), M); y0, y1 = sorted((inn * .3, inn * 3.5)); place(c.box(a, e, 4.7, 5.0, y0, y1, tone(STONE2), 0), M); z0, z1 = sorted((inn * 3.2, inn * 3.26)); place(b.box(a, e, 4.05, 4.4, z0, z1, NAVY, 0), M)
            for i in range(m): x = a + W * (i + .5); y0, y1 = sorted((-inn * .3, -inn * .36)); place(d.box(x - .09, x + .09, 2.1, 2.7, y0, y1, '#221f1b', 0), M)
    q = Y[3]; c.box(q.x - 2.4, q.x + 2.4, -4, 5.25, q.z - 2.4, q.z + 2.4, tone(STONE), 0 if far else .05)      # the corner without a small room
    # the big gate: two pairs of legs, stepped brackets, a deep beam with a band of blue
    G = T((g0, 0, g1)); F = -1.4
    for e in (-1, 1):
        for z in (-2.2, 2.0):
            place(c.box(*sorted((e * gw, e * (gw + 1.5))), F - 2.5, 6.2, z - .75, z + .75, tone(STONE), 0 if far else .05), G)
            if not far:
                for k in range(4): place(c.box(*sorted((e * (gw - .38 * (k + 1)), e * (gw + 1.5))), 4.6 + k * .55, 5.16 + k * .55, z - .7, z + .7, tone(STONE), .03), G)
    place(c.box(-gw - 1.9, gw + 1.9, 6.2, 8.9, -3.2, 3.1, tone(STONE), 0 if far else .05), G); place(b.box(-gw - .6, gw + .6, 7.2, 8.1, 3.1, 3.16, NAVY, 0), G)
    if not far:
        for k in range(17): x = -gw - .3 + (2 * gw + .6) * k / 16; q = place(b.box(-.2, .2, -.2, .2, 3.16, 3.2, '#a9c9cf', 0), G @ T((x, 7.65, 0)) @ Rm(PI / 4, 4, 'Z'))
        for e in (-1, 1):       # iron gates, standing open
            A = G @ T((e * (gw - .05), 0, -1.3)) @ Rm(-e * 1.45, 4, 'Y'); f = lambda x: sorted((-e * x, -e * (x + .05)))
            for k in range(15): x0, x1 = f(k * .2); place(d.box(x0, x1, F + .1, F + 3.6, -.03, .03, '#1d1b18', 0), A)
            for y in (.12, 1.8, 3.55): place(d.box(*sorted((0, -e * 2.85)), F + y, F + y + .07, -.04, .04, '#1d1b18', 0), A)
        for k in range(4): c.box(g0 - gw - 4 - k * .5, g0 + gw + 4 + k * .5, -4, F - .02 - k * .15, g1 + 2.8, g1 + 4.2 + k * .45, tone(STONE2), .03)
    for x, z in ((Y[1].x, Y[1].z), (Y[2].x, Y[2].z), (g0 + 13, g1 + 3)): kiosk(s, x, z, far)
    for x, z in t['towers']: towers(s, x, z, t['H'], far)
    return s
def kadome(far=False):
    """the dome alone: its pattern is painted by the game (landmarks.js)"""
    t = MN['kamosque']; s = Site('kadome'); D, B, r = t['drum'], t['band'], t['dome']; h = t['top'] - D - B; n = 48 if far else 96; m = 9 if far else 20
    ring(s['blue'], [(r - .05, D), (r, D + B * .5), (r, D + B)] + [(r * cos(q) ** .92 if q < PI / 2 - .01 else .02, D + B + h * sin(q)) for q in (PI / 2 * k / m for k in range(1, m + 1))], 0, 2 * PI, n, '#ffffff', 0); s['blue'].obs[-1].data.polygons.foreach_set('use_smooth', [True] * len(s['blue'].obs[-1].data.polygons)); return s

# ---------------------------------------------------------------- the Abu Darwish Mosque
BL, WH, RED, CR_ = '#3b2f29', '#e0d0ae', '#6e2b22', '#efe6d0'
def bands(p, x0, x1, y0, y1, M, holes=(), h=.37, bl=(2.2, 3.8), far=False):
    if far:
        k = 0; y = y0
        while y < y1 - .01: e = min(y + h * 3, y1); place(p.box(x0, x1, y, e, -.1, 0, tone(BL if k % 2 else WH, .04), 0), M); y = e; k += 1
        return
    ashlar(p, x0, x1, y0, y1, M, lambda x, y: BL if int((y - y0) / h) % 2 else WH, (h, h), bl, holes, out=.025, dk=.5)
def rbands(p, r0, r1, y0, y1, M, n=20, h=.37, far=False):
    m = max(1, round((y1 - y0) / h / (3 if far else 1)))
    for k in range(m): a, b = k / m, (k + 1) / m; place(p.lathe([(y0 + (y1 - y0) * a, r0 + (r1 - r0) * a + .012 * (k % 2)), (y0 + (y1 - y0) * b, r0 + (r1 - r0) * b + .012 * (k % 2))], 10 if far else n, tone(BL if k % 2 else WH, .04)), M)
def harlequin(p, prof, n, M, cols=(BL, WH)):
    """a round shape covered with diamonds. prof(t) = (radius, height), t from 0 to 1"""
    m = 9; P = lambda j, i: (sin(2 * PI * i / n) * prof(j / m)[0], prof(j / m)[1], cos(2 * PI * i / n) * prof(j / m)[0])
    for q, col in enumerate(cols):
        b = bmesh.new()
        for j in range(-1, m):
            if j % 2 == (0 if q else 1) % 2: pass
            for i in range(n):
                if (j + 1) % 2 != q: continue
                k = i + .5 * ((j + 1) % 2); lo, hi = max(j, 0), min(j + 2, m); v = [P(lo, k), P(j + 1, k + .5), P(hi, k), P(j + 1, k - .5)] if j + 1 <= m else None
                if j < 0: v = [P(0, k - .5), P(0, k + .5), P(1, k)]
                if j + 2 > m: v = v[:2] + [P(m, k)] + v[3:]
                u = []
                for a in v:
                    if not u or (Vector(a) - Vector(u[-1])).length > 1e-4: u.append(a)
                if len(u) >= 3 and (Vector(u[0]) - Vector(u[-1])).length > 1e-4: b.faces.new([b.verts.new(a) for a in u])
        o = p.bm(b, tone(col, .02)); o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons)); place(o, M)
def chessman(p, M, s=1.0, col=BL, alt=WH, n=8):
    """a stone like a piece of a chess set"""
    place(p.lathe([(0, .30), (.10, .30), (.12, .2), (.34, .13), (.5, .15), (.54, .22), (.58, .22)], n, tone(col)), M @ Matrix.Scale(s, 4)); place(p.lathe([(.58, .1), (.70, .2), (.84, .19), (.98, .08), (1.02, .06), (1.1, .001)], n, tone(alt)), M @ Matrix.Scale(s, 4))
def turret(s, M, far):
    """a small domed tower on the corners of the terrace: arches, a bulb with waves of black and white, a tall spike"""
    p = s['old']; place(p.box(-.95, .95, 0, .5, -.95, .95, tone(WH), 0 if far else .03), M)
    if far: place(p.lathe([(.5, .7), (1.7, .7), (1.8, .95), (2.4, 1.0), (3.2, .5), (3.6, .1), (5, .02)], 8, tone(WH)), M); return
    for k in range(8): place(p.lathe([(.5, .15), (.6, .1), (1.5, .09), (1.6, .16)], 8, tone(BL if k % 2 else CR_)), M @ Rm(PI / 4 * k, 4, 'Y') @ T((0, 0, .72)))
    place(p.lathe([(.5, .5), (1.6, .5)], 8, tone('#241d1a')), M); place(p.lathe([(1.6, .5), (1.6, .95), (1.75, 1.0), (1.9, .95)], 16, tone(WH)), M); harlequin(p, lambda t: (max(.02, .92 * (1 + .25 * sin(t * 2.4)) * (1 - t ** 2.2)), 1.9 + 1.55 * t), 12, M)
    q = [(3.4, .14), (3.55, .2), (3.7, .07), (3.9, .15), (4.05, .05), (4.3, .1), (4.4, .03), (5.2, .012)]; place(p.lathe(q, 8, tone('#1f1b19')), M)
def star(p, x, y, r, z, M, col=RED):
    pts = [(x + sin(k * PI / 8) * r * (1 if k % 2 == 0 else .72), y + cos(k * PI / 8) * r * (1 if k % 2 == 0 else .72)) for k in range(16)]; place(wall(p, pts, [], z, z + .05, tone(col)), M); place(wall(p, [(x + (a - x) * .55, y + (b - y) * .55) for a, b in pts], [], z + .05, z + .08, tone(CR_)), M)
def darwish(far=False):
    t = MN['darwish']; s = Site('darwish'); p, d = s['old'], s['dark']; W, D, H = t['w'] / 2, t['d'] / 2, t['h']; h = .37
    p.box(-W + .02, W - .02, -4, H - .3, -D + .02, D - .02, tone('#8b7c66'), 0); p.box(-W - .3, W + .3, -4, .12, -D - .3, D + .3, tone(BL), 0 if far else .04); s['cut'].box(-W + .3, W - .3, H - .35, H - .15, -D + .3, D - .3, '#a89b84', 0)
    for i, (M, w) in enumerate(((T((0, 0, D)), W), (Rm(PI, 4, 'Y') @ T((0, 0, D)), W), (Rm(PI / 2, 4, 'Y') @ T((0, 0, W)), D), (Rm(-PI / 2, 4, 'Y') @ T((0, 0, W)), D))):
        xs = [-9.2, -4.9, 4.9, 9.2] if i == 0 else [-9.2, -3.1, 3.1, 9.2] if i == 1 else [-10.6, -5.3, 0, 5.3, 10.6]; y0, wh, r = 1.9, 5.4, .72
        holes = [(x, lambda y, a=y0 - .35, b=y0 + wh + .25, r=r: 0 if y < a or y > b + r * 0 else (r + .5) * min(1, max(0, (b + .45 - y) / 1.1))) for x in xs] + ([(0, lambda y: 2.5 if y < 7.3 else 0)] if i == 0 else [])
        bands(p, -w, w, .12, H - .4, M, holes, h, far=far)
        for x in xs:
            place(d.box(x - r, x + r, y0, y0 + wh - .5, 0, .03, GLASS, 0), M)
            if far: continue
            place(wall(p, [(x - 1.25, y0 - .4), (x + 1.25, y0 - .4)] + [(x + 1.25, y0 + 1.2), (x + 1.0, y0 + 1.5), (x + 1.0, y0 + 2.6), (x + 1.25, y0 + 2.9), (x + 1.25, y0 + 4.1), (x + .8, y0 + wh - .1), (x, y0 + wh + .55), (x - .8, y0 + wh - .1), (x - 1.25, y0 + 4.1), (x - 1.25, y0 + 2.9), (x - 1.0, y0 + 2.6), (x - 1.0, y0 + 1.5), (x - 1.25, y0 + 1.2)], [hole(x, y0, r * 2, wh - .5, 'point')], -.05, .16, tone(CR_, .03), .02), M)
            for k in range(8):       # dark stones in the pale frame
                for e in (-1, 1): place(p.box(x + e * .87 - .13, x + e * .87 + .13, y0 + .1 + k * .55, y0 + .36 + k * .55, .15, .185, tone(BL), 0), M)
            place(p.box(x - .025, x + .025, y0, y0 + wh - .6, .03, .08, tone('#8a7a5e'), 0), M); [place(p.box(x - r, x + r, y - .025, y + .025, .03, .08, tone('#8a7a5e'), 0), M) for y in (y0 + 1.3, y0 + 2.6, y0 + 3.8)]
        if not far:
            for a, b in zip(xs, xs[1:]):
                if i == 0 and a < 0 < b: continue
                star(p, (a + b) / 2, 5.4, .62, .02, M); star(p, (a + b) / 2, 2.7, .42, .02, M)
            for a in (-w + 1.2, w - 1.2): star(p, a, 7.9, .45, .02, M)
        place(p.box(-w - .16, w + .16, H - .42, H - .12, -.5, .2, tone(CR_), 0 if far else .04), M); place(p.box(-w - .06, w + .06, H - .12, H + .12, -.4, .1, tone(BL), 0 if far else .03), M)
        n = round(w * 2 / 1.3)     # pointed stones along the top
        for k in range(n):
            x = -w + 2 * w * (k + .5) / n; q = w / n * .95
            if far: k % 2 or place(p.box(x - q, x + q, H + .12, H + .9, -.25, 0, tone(BL), 0), M); continue
            place(wall(p, [(x - q, H + .12), (x + q, H + .12), (x, H + 1.35)], [], -.28, -.02, tone(BL), .02), M); place(wall(p, [(x - q * .55, H + .2), (x + q * .55, H + .2), (x, H + .85)], [], -.31, .01, tone(CR_)), M)
    # the front door: a tall striped arch
    M = T((0, 0, D))
    if far: place(d.box(-1.5, 1.5, .1, 5.4, 0, .06, '#2c1a10', 0), M)
    else:
        place(wall(p, [(-2.6, -.6), (2.6, -.6), (2.6, 7.4), (0, 8.7), (-2.6, 7.4)], [hole(0, -.55, 3, 6.0, 'point')], 0, .9, tone(CR_), .03), M); voussoirs(p, 0, 4.0, 1.62, 2.2, .8, .98, 11, BL, M, .06, PI - .06)
        for k in range(10):
            for e in (-1, 1): k % 2 or place(p.box(e * 2.05 - .5, e * 2.05 + .5, .1 + k * .37, .1 + (k + 1) * .37, .85, .93, tone(BL), .01), M)
        w = s['paint']; place(w.box(-1.5, 1.5, .1, 5.5, .2, .28, '#3f2413', 0), M); [place(w.box(x - .58, x + .58, y, y + 1.1, .28, .33, '#5b371e', .015), M) for x in (-.74, .74) for y in (.35, 1.6, 2.85)]; star(p, 0, 7.0, .62, .9, M)
        for k in range(3): place(p.box(-2.9 - k * .35, 2.9 + k * .35, -2, .1 - k * .16 - .02, .9, 1.35 + k * .36, tone(CR_ if k % 2 else BL), .02), M)
    # domes: one big, four small
    def dome(x, z, r, dh, n):
        M = T((x, H - .3, z)); rbands(p, r, r, 0, dh, M, 28, h, far); 
        if not far:
            for k in range(round(r * 2.2)): A = M @ Rm(2 * PI * k / round(r * 2.2), 4, 'Y'); place(d.box(-.28, .28, dh * .3, dh * .3 + dh * .45, r - .1, r + .03, GLASS, 0), A)
        place(p.lathe([(dh, r), (dh, r * 1.07), (dh + .22, r * 1.07), (dh + .22, r * .98)], 12 if far else 32, tone(CR_)), M); harlequin(p, lambda q: (max(.03, r * cos(q * PI / 2) ** .85), dh + .2 + r * 1.08 * sin(q * PI / 2)), n, M)
        crescent(s['lead'], x, H - .2 + dh + r * 1.08, z, max(.5, r * .22), '#6b542a', far)
    dome(0, -1.5, 5.4, 2.6, 24 if not far else 12)
    for e in (-1, 1): dome(e * 8.9, 9.6, 1.7, 1.1, 14 if not far else 8); dome(e * 8.9, -10.4, 1.7, 1.1, 14 if not far else 8)
    # the terrace in front: a striped wall with a row of chess pieces, small towers at the corners and beside the steps
    f, g = t['fence'], t['gate']; z1 = D + f; X = W + 1.5; s['floor'].box(-X, X, -2.5, .02, D, z1, tone(STONE2), 0)
    segs = [((-X, z1), (-g, z1)), ((g, z1), (X, z1)), ((-X, D - 1.5), (-X, z1)), ((X, z1), (X, D - 1.5))]
    for (a, b), (c, e) in segs:
        L = math.hypot(c - a, e - b); M = T((a, 0, b)) @ Rm(-math.atan2(e - b, c - a), 4, 'Y')
        for q in range(9 if not far else 3): hh = h if not far else h * 3; y = -2.2 + q * hh; place(p.box(0, L, y, y + hh, -.22, .22, tone(BL if q % 2 else CR_, .04), 0), M)
        place(p.box(-.1, L + .1, 1.13, 1.28, -.3, .3, tone(CR_), 0 if far else .03), M); n = max(1, round(L / .62))
        if not far: [chessman(p, M @ T((L * (k + .5) / n, 1.28, 0)), .8, BL if k % 2 else CR_, CR_ if k % 2 else BL, 7) for k in range(n)]
    for x, z in ((-X, z1), (X, z1), (-g - .9, z1), (g + .9, z1)): turret(s, T((x, 1.2, z)), far)
    # the minaret beside the mosque: striped, two balconies, a pointed striped hat
    x, z = t['tower']; A = T((x, 0, z)); top = t['H']; far or [bands(p, -1.95, 1.95, -.4, 9.2, A @ Rm(PI / 2 * k, 4, 'Y') @ T((0, 0, 1.95)), (), h, (1.7, 2.6)) for k in range(4)]
    if far:
        for k in range(8): place(p.box(-1.97, 1.97, -.4 + k * 1.2, .8 + k * 1.2, -1.97, 1.97, tone(BL if k % 2 else WH), 0), A)
    place(p.box(-1.9, 1.9, -4, 9.2, -1.9, 1.9, tone(BL), 0), A); place(p.box(-2.15, 2.15, 9.2, 9.6, -2.15, 2.15, tone(CR_), 0 if far else .04), A)
    rbands(p, 1.62, 1.5, 9.6, 20.2, A, 16, h, far); 
    def ledge(y, r, R):
        for k in range(3): u, v = r + (R - r) * k / 3, r + (R - r) * (k + 1) / 3; place(p.lathe([(y + k * .3, u), (y + k * .3 + .22, v), (y + k * .3 + .3, v)], 10 if far else 16, tone(BL if k % 2 else CR_)), A)
        place(p.lathe([(y + .9, R), (y + 1.05, R), (y + 1.05, r * .6)], 10 if far else 16, tone(CR_)), A)
        if far: place(p.lathe([(y + 1.05, R * .95), (y + 1.95, R * .95)], 10, tone(BL)), A); return
        for k in range(16): chessman(p, A @ Rm(2 * PI * k / 16, 4, 'Y') @ T((0, y + 1.05, R - .2)), .78, BL if k % 2 else CR_, CR_ if k % 2 else BL, 6)
    ledge(20.2, 1.5, 2.55); rbands(p, 1.2, 1.1, 21.25, 27.0, A, 14, h, far); ledge(27.0, 1.1, 1.95)
    if far: place(p.lathe([(28, .85), (30.4, .85)], 8, tone(CR_)), A)
    else:
        place(p.lathe([(28.05, .5), (30.4, .5)], 8, tone('#241d1a')), A)
        for k in range(8): place(p.lathe([(28.05, .17), (28.2, .11), (30.0, .1), (30.4, .2)], 8, tone(BL if k % 2 else CR_)), A @ Rm(PI / 4 * k, 4, 'Y') @ T((0, 0, .88)))
        for k in range(4): place(d.box(-.3, .3, 13, 14.7, 0, .05, GLASS, 0), A @ Rm(PI / 2 * k, 4, 'Y') @ T((0, 0, 1.56)))
    place(p.lathe([(30.4, 1.0), (30.4, 1.3), (30.7, 1.32), (30.7, 1.1)], 10 if far else 16, tone(CR_)), A); harlequin(p, lambda q: (max(.03, 1.12 * (1 + .18 * sin(q * 2.2)) * (1 - q ** 1.5)), 30.7 + 3.4 * q), 8 if far else 12, A); crescent(s['lead'], x, 34.0, z, .95, '#6b542a', far)
    return s
PLACES_MOSQUES = [kamosque, kadome, darwish]
