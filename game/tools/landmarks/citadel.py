# The Citadel of Amman: the temple, the marble hand, the audience hall and the old mosque floor. Loaded by build_landmarks.py, whose helpers it uses.
# Own models. Places and outlines: open map. Sizes and looks: notes/research/landmarks.md (free photos were only looked at). Shared numbers: src/landmarks/citadel-numbers.js
# Materials: old = stone without a pattern, field = small rough stones, pebble = a floor of small stones, zinc = metal sheets, dark = openings.
from mathutils import noise
CN = json.loads(open(os.path.join(HERE, '..', '..', 'src', 'landmarks', 'citadel-numbers.js'), encoding='utf-8').read().split('\nexport default ', 1)[1])
CR = random.Random(21); T, Rm = Matrix.Translation, Matrix.Rotation
OLD_, GOLD, ROSE_, NEW, GREY, EARTH, MARBLE = '#d8c09a', '#cfb082', '#d2bba4', '#e0d4bc', '#b9ad98', '#c4aa86', '#e8dcc6'
def ct(c, a=.07):
    f = 1 + CR.uniform(-a, a); w = CR.uniform(-.02, .02); c = hexc(c) if isinstance(c, str) else c; return (min(1, c[0] * (f + w)), min(1, c[1] * f), min(1, c[2] * (f - w)))
def mixc(a, b, t): a, b = (hexc(v) if isinstance(v, str) else v for v in (a, b)); return tuple(p + (q - p) * t for p, q in zip(a, b))
def nz(p, s=1.0): return noise.noise(Vector(p) * s)
def paint(o, fn):
    d = o.data.color_attributes['col'].data
    for v, k in zip(o.data.vertices, d): c = fn(v.co, k.color); k.color = (*c, 1)
def stone(p, x0, x1, y0, y1, z0, z1, col, M=None, rough=.03, cut=.42, bevel=.05):
    """one worn block: cut into a net, corners rounded off, faces uneven"""
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); S3 = Vector((x1 - x0, y1 - y0, z1 - z0)); C = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    for v in b.verts: v.co = Vector((v.co.x * S3.x, v.co.y * S3.y, v.co.z * S3.z))
    for _ in range(5):
        e = [e for e in b.edges if e.calc_length() > cut]
        if not e: break
        bmesh.ops.subdivide_edges(b, edges=e, cuts=1, use_grid_fill=True)
    s0 = CR.uniform(0, 99); H = S3 / 2
    for v in b.verts:
        q = v.co; n = sum(1 for k in range(3) if abs(abs(q[k]) - H[k]) < 1e-4); w = noise.noise_vector(q * 1.9 + Vector((s0, s0, s0))) * rough
        if n > 1: k = .62 * bevel * (n - 1) * (.6 + 1.6 * max(0, nz(q + Vector((s0, 0, 0)), 1.3))); q = q - Vector([math.copysign(k, q[i]) if abs(abs(q[i]) - H[i]) < 1e-4 else 0 for i in range(3)])
        v.co = C + q + w
    o = p.bm(b, col, smooth=True); return place(o, M) if M else o
def drum(p, r0, r1, y0, y1, col, n=24, M=None, ends=True, broken=0, chip=1.0):
    """one drum of a shaft, with worn edges, small hollows and a joint above and below"""
    s0 = CR.uniform(0, 99); hs = [0, .035, .11] + [.11 + (y1 - y0 - .22) * k / max(1, round((y1 - y0) / .5)) for k in range(1, max(1, round((y1 - y0) / .5)))] + [y1 - y0 - .11, y1 - y0 - .035, y1 - y0]; rows = []
    for h in hs:
        edge = min(h, y1 - y0 - h); row = []
        for k in range(n + 1):
            a = 2 * PI * (k % n) / n + PI; r = r0 + (r1 - r0) * h / (y1 - y0); q = Vector((sin(a) * r, h, cos(a) * r)); d = nz(q + Vector((s0, 0, 0)), 1.4) * .025 + nz(q + Vector((0, s0, 0)), 4) * .008
            if edge < .02: d -= .035
            if edge < .2: d -= max(0, nz(q + Vector((0, 0, s0)), 1.7) - .22) * .30 * chip * (1 - edge / .2)
            y = y0 + h
            if broken and h > (y1 - y0) * .6: y -= broken * (.5 + .5 * nz(Vector((sin(a), s0, cos(a))), 1.6)) * (h - (y1 - y0) * .6) / ((y1 - y0) * .4)
            row.append((sin(a) * (r + d), y, cos(a) * (r + d)))
        rows.append(row)
    if chip == 2:      # a fallen one shows its ends: a flat worn face with a round edge
        for e, y_ in ((rows[-1], y1), (rows[0], y0)): e2 = [[(q[0] * f, y_ + (1 if y_ == y1 else -1) * (.012 * (f < .9)) + .02 * nz((q[0] * f, y_, q[2] * f), 2.4), q[2] * f) for q in e] for f in (.95, .8, .5, .25)]; rows = rows + e2 if y_ == y1 else e2[::-1] + rows
    if ends: top = rows[-1]; my = sum(q[1] for q in top) / len(top); rows.append([(q[0] * .55, my + .03 + nz(q, 2) * .06, q[2] * .55) for q in top]); rows.append([(0, my + .02, 0)] * (n + 1)); rows.insert(0, [(0, y0, 0)] * (n + 1))
    o = sheet(p, rows, col, True, .03); return place(o, M) if M else o
def leaf(p, w, h, out, col, M):
    """an acanthus leaf: ribs, a wavy edge and a tip that rolls forward"""
    rows = []
    for j in range(8):
        t = j / 7; ww = w * (.80 + .30 * sin(t * 2.6)) * (1 - max(0, t - .62) * 1.5); ww *= 1 - .16 * (j % 2); y = h * (min(t, .86) if t < .86 else .86 - (t - .86) * .9); z = out * (t ** 2.3) + (.10 * out if t > .86 else 0); row = []
        for i in range(-3, 4): u = i / 3; row.append((u * ww, y - abs(u) * h * .05, z + .10 * w * (1 - u * u) - .055 * w * (abs(i) % 2)))
        rows.append(row)
    return place(sheet(p, rows, col, True, .05), M)
def capital(p, r, M, col=OLD_, worn=0):
    """a Corinthian capital 2.05 r high: two rings of leaves, curls at the corners, a top slab with hollow sides"""
    c = ct(col, .04); h = r * 2.05
    place(p.lathe([(0, .001), (0, r * .96), (r * .06, r * 1.02), (r * .14, r * .96), (r * .16, r * .84), (r * 1.1, r * .88), (r * 1.7, r * 1.12), (r * 1.74, .001)], 20, c), M)
    for off, y, lh, out, w in ((0, .14, .86, .36, .32), (.5, .62, .92, .42, .33)):
        for k in range(8):
            if CR.random() < worn: continue
            leaf(p, r * w, r * lh, r * out, ct(c, .06), M @ Rm(2 * PI * (k + off) / 8, 4, 'Y') @ T((0, r * y, r * .86)))
    for k in range(4):
        if CR.random() < worn: continue
        a = PI / 4 + k * PI / 2; pts = []
        for j in range(12): t = j / 11 * 4.2; q = r * .24 * (1 - t / 6.2); pts.append((0, r * 1.42 + cos(t) * q, r * 1.22 + sin(t) * q))
        place(p.tube([(0, r * 1.0, r * .9)] + pts, [r * .05] + [r * .085 * (1 - j / 20) for j in range(12)], 6, c), M @ Rm(a, 4, 'Y'))
    out = []
    for k in range(4):      # the slab: hollow sides, blunt corners
        for t in (-1, -.8, -.4, 0, .4, .8): a = k * PI / 2; d = r * (1.10 + .28 * t * t); x, z = t * r * 1.36, d; out.append((x * cos(a) + z * sin(a), z * cos(a) - x * sin(a)))
    b = bmesh.new(); R = [[b.verts.new((x * s, y, z * s)) for x, z in out] for y, s in ((r * 1.72, .95), (r * 1.80, .96), (r * 1.88, 1.0), (h, 1.0))]
    for q, u in zip(R, R[1:]):
        for k in range(len(out)): b.faces.new((q[k], q[(k + 1) % len(out)], u[(k + 1) % len(out)], u[k]))
    b.faces.new(R[-1]); b.faces.new(R[0]); bmesh.ops.recalc_face_normals(b, faces=b.faces); place(p.bm(b, c), M)
def shaft(p, H, r, M, cap=True, broken=0, new=(), col=OLD_, far=False):
    """a column of the temple: square foot, round mouldings, drums about 2 m high, some of them new and paler"""
    top = broken or H - r * 2.05
    if far:
        place(p.box(-r * 1.4, r * 1.4, 0, r * .4, -r * 1.4, r * 1.4, ct(col), 0), M); place(p.lathe([(r * .4, r * 1.3), (r, r)] + [(top * .5, r * .95), (top, r * .87), (top + .05, .001)], 10, ct(col, .03)), M)
        if cap: place(p.lathe([(top, r * .85), (top + r * 1.2, r * 1.05), (top + r * 1.7, r * 1.4), (top + r * 2.05, r * 1.4), (top + r * 2.05, .001)], 8, ct(col, .03)), M)
        return
    stone(p, -r * 1.4, r * 1.4, 0, r * .42, -r * 1.4, r * 1.4, ct(col), M, .02, .5, .04)
    place(p.lathe([(r * .40, r * 1.30), (r * .46, r * 1.37), (r * .56, r * 1.38), (r * .64, r * 1.30), (r * .68, r * 1.18), (r * .76, r * 1.12), (r * .84, r * 1.13), (r * .88, r * 1.20), (r * .96, r * 1.21), (r * 1.02, r * 1.14), (r * 1.06, r * 1.04), (r * 1.1, r * 1.0)], 28, ct(col, .03)), M)
    y = r * 1.08; k = 0; rad = lambda y: r * (1 - .14 * (y / H) ** 1.6)
    while y < top - .05:
        h = min(top - y, CR.uniform(1.75, 2.25)); h = top - y if top - y - h < .8 else h; last = y + h >= top - .06
        drum(p, rad(y), rad(y + h), y, y + h, ct(NEW, .03) if k in new else ct(col, .09), M=M, broken=.55 if last and broken else 0, chip=.2 if k in new else 1.2); y += h; k += 1
    if cap: capital(p, r * .9, M @ T((0, top, 0)) @ Matrix.Scale(2.05 / (2.05 * .9) * 1.0, 4, (0, 1, 0)), col, .06)
ARCH = [(0, -.66), (0, .66), (.34, .67), (.36, .72), (.72, .73), (.74, .78), (1.06, .79), (1.10, .86), (1.24, .93), (1.36, .96), (1.36, -.96), (1.24, -.93), (1.10, -.86), (1.06, -.79), (.74, -.78), (.72, -.73), (.36, -.72), (.34, -.67)]
def lintel(p, x0, x1, M, col, far=False):
    """the beam: three steps and a crown, its ends broken off"""
    if far: return place(p.box(x0, x1, 0, 1.36, -.82, .82, ct(col, .03), 0), M)
    n = 14; b = bmesh.new(); R = []
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n; row = []
        for y, z in ARCH:
            q = Vector((x, y, z)); d = 0 if 0 < k < n else (nz((0, y, z), 1.9) * .22 + .05) * (1 if k == 0 else -1); w = max(0, nz(q, 1.1) - .2) * .25 if y > 1 else nz(q, 2.2) * .012; row.append(b.verts.new((x + d, y - (w if y > 1 else 0), z * (1 - w * .5))))
        R.append(row)
    for q, u in zip(R, R[1:]):
        for k in range(len(ARCH)): b.faces.new((q[k], q[(k + 1) % len(ARCH)], u[(k + 1) % len(ARCH)], u[k]))
    b.faces.new(R[0]); b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return place(p.bm(b, ct(col, .03)), M)
def ashlar(p, x0, x1, y0, y1, M, col, bh=(.44, .64), bl=(.95, 1.75), holes=(), top=None, out=.05, miss=0, rag=0, dk=.74):
    """the face of a wall laid stone by stone, on the plane z = 0. holes: (middle, half width at a height). top: how high the wall is at x. col(x, y): colour"""
    vs, fs, cs = [], [], []; y = y0
    while y < y1 - .08:
        h = CR.uniform(*bh); h = y1 - y if y1 - y - h < bh[0] * .6 else h; x = x0 - CR.uniform(0, bl[0] * .6)
        while x < x1 - .03:
            L = CR.uniform(*bl); a, b_ = max(x, x0), min(x + L, x1); b_ = x1 if x1 - b_ < .16 else b_; x += L; parts = [(a, b_)]
            for cx, half in holes:
                w = max(half(y + .01), half(y + h * .55)); parts = [q for u, v in parts for q in ((u, min(v, cx - w)), (max(u, cx + w), v)) if q[1] - q[0] > .1] if w > 0 else parts
            for u, v in parts:
                if v - u < .1 or CR.random() < miss: continue
                yy = y + h
                if top:
                    t = top((u + v) / 2) + CR.uniform(-rag, rag)
                    if y + h * .4 > t: continue
                c = ct(col((u + v) / 2, y + h / 2), .09); z = out * CR.uniform(.7, 1.25); g = .012; e = .028; n = len(vs); j = lambda: CR.uniform(-.008, .008)
                vs += [(u + g, y + g, 0), (v - g, y + g, 0), (v - g, yy - g, 0), (u + g, yy - g, 0), (u + g + e + j(), y + g + e + j(), z + j()), (v - g - e + j(), y + g + e + j(), z + j()), (v - g - e + j(), yy - g - e + j(), z + j()), (u + g + e + j(), yy - g - e + j(), z + j())]
                fs += [(n + 4, n + 5, n + 6, n + 7), (n, n + 1, n + 5, n + 4), (n + 1, n + 2, n + 6, n + 5), (n + 2, n + 3, n + 7, n + 6), (n + 3, n, n + 4, n + 7)]; cs += [tuple(k * dk for k in c)] * 4 + [c] * 4
        y += h
    if not vs: return
    me = bpy.data.meshes.new('a'); me.from_pydata(vs, [], fs); o = p.add(me, '#ffffff')
    for k, c in zip(o.data.color_attributes['col'].data, cs): k.color = (*c, 1)
    return place(o, M)
def block(p, x0, x1, y0, y1, z0, z1, col, M=None):
    """a well cut block with crisp edges"""
    j = lambda: CR.uniform(-.006, .006); o = p.box(x0 + .006, x1 - .006, y0 + .005, y1 - .005, z0 + j(), z1 + j(), ct(col, .06), .016); return place(o, M) if M else o
def round_top(cx, r, spring): return (cx, lambda y: 0 if y > spring + r else r if y <= spring else math.sqrt(max(0, r * r - (y - spring) ** 2)))
def voussoirs(p, cx, y, r0, r1, z0, z1, n, col, M, a0=0, a1=PI):
    """the wedge stones of an arch"""
    for k in range(n):
        t0, t1 = a0 + (a1 - a0) * (k + .025) / n, a0 + (a1 - a0) * (k + .975) / n; b = bmesh.new(); q = [(cos(t) * r, sin(t) * r) for r, t in ((r0, t0), (r1, t0), (r1, (t0 + t1) / 2), (r1, t1), (r0, t1), (r0, (t0 + t1) / 2))]
        F = [[b.verts.new((cx + u, y + v, z)) for u, v in q] for z in (z0, z1 - CR.uniform(0, .02))]; b.faces.new(F[1]); b.faces.new(F[0][::-1])
        for i in range(6): b.faces.new((F[0][i], F[0][(i + 1) % 6], F[1][(i + 1) % 6], F[1][i]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces); place(p.bm(b, ct(col, .06), .014), M)

# ---------------------------------------------------------------- the temple
def smooth01(a, b, v): t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)
def bank(s, l): return CN['temple']['top'] * (1 - smooth01(20, 29, l)) * (1 - smooth01(7.5, 12.5, abs(s))) - .25 * smooth01(8, 13, abs(s)) - .25 * smooth01(27, 30, l)      # the same line as in citadel.js
def temple(far=False):
    t = CN['temple']; s = Site('temple'); p = s['old']; f = p if far else s['floor']; W, L, P, Q, ST, H, r = t['w'], t['l'], t['top'], t['rear'], t['step'], t['H'], t['r']
    # the body of the base, a little inside the stones of its sides
    p.box(-W + .3, W - .3, -1, P - .16, ST, L - .3, ct(GREY), 0); p.box(-W + .3, W - .3, -1, Q - .14, -L + .3, ST, ct(GREY), 0)
    if far:
        p.box(-W, W, -1, P, ST, L, ct(OLD_), 0); p.box(-W, W, -1, Q, -L, ST, ct(OLD_), 0)
    else:
        # floors: worn slabs on the high part, earth and stones on the low one
        for i in range(17):
            for j in range(8):
                x0, z0 = -W + .3 + i * 1.47, ST + j * 1.47; y = P - CR.uniform(.0, .035)
                if CR.random() < .07: y -= .1
                f.box(x0 + .015, x0 + 1.455, y - .2, y, z0 + .015, min(z0 + 1.455, L - .25), ct(OLD_ if CR.random() < .6 else GREY, .1), .02)
        n, m = 26, 30; o = sheet(f, [[(-W + .35 + (2 * W - .7) * i / n, Q - .02 + .05 * nz((i * .5, 0, j * .5)), -L + .35 + (ST + L - .35) * j / m) for i in range(n + 1)] for j in range(m + 1)], EARTH, True)
        paint(o, lambda q, c: mixc('#c0a57d', '#cdbb9b', max(0, min(1, .5 + 1.4 * nz(q, .22) + .5 * nz(q, 1.3)))))
        # the sides: a foot, a moulding, big smooth blocks, and what is left of the top moulding
        prof = [(.42, 0), (.42, .16), (.52, .20), (.60, .14), (.70, .08), (.76, .0)]
        for a, half, dist, high in ((0, W, L, 1), (PI, W, L, 0), (PI / 2, L, W, 2), (-PI / 2, L, W, 2)):
            M = Rm(a, 4, 'Y') @ T((0, 0, dist)); x = -half - .3
            while x < half + .3 - .2:
                l_ = min(CR.uniform(1.0, 1.9), half + .3 - x); zloc = x + l_ / 2; world = M @ Vector((zloc, 0, 0)); tall = world.z > ST - .4 or high == 1; c = OLD_ if CR.random() < .7 else ROSE_
                stone(p, x + .01, x + l_ - .01, -1.0, .42, -.5, .34, ct(c), M, .02, .95, .035)
                if CR.random() > .05: place(p.mould([(y, z + .05) for y, z in prof] + [(.76, -.4), (.42, -.4)], x + .012, x + l_ - .012, ct(c, .05)), M)
                if a == 0 and abs(zloc) < 9 and CR.random() < .55: x += l_; continue      # the front is torn open under the bank
                y1 = P - .42 if tall else Q - .02
                stone(p, x + .01, x + l_ - .01, .76, y1, -.55, .0, ct(c), M, .025, .9, .03)
                if tall and CR.random() > .22: stone(p, x + .01, x + l_ - .01, P - .42, P, -.6, .22, ct(c), M, .03, .75, .07)
                elif not tall and CR.random() < .34: stone(p, x + .02, x + l_ - .02, Q - .02, Q + CR.uniform(.3, .75), -.75, CR.uniform(-.1, .1), ct(c), M, .05, .65, .1)
                x += l_
        for k in range(12):      # the torn edge between the high and the low part
            x = -W + .7 + k * 2.1
            if abs(x + .9) < 2.6: continue
            stone(p, x, x + 1.95, Q - .2, P + CR.uniform(-.25, .02), ST - .35, ST + .6, ct(OLD_), None, .06, .8, .12)
        for k in range(3): stone(p, -1.75, 1.75, Q - .3, Q + .25 * (k + 1), ST - 1.05 + .35 * k, ST + .1, ct(NEW), None, .012, .7, .03)
    # the bank of earth in front, over the lost stairs
    n, m = (10, 8) if far else (44, 34); o = sheet(p if far else f, [[(-13.5 + 27 * i / n, bank(-13.5 + 27 * i / n, 19.6 + 10.6 * j / m) + (0 if far else .05 * nz((i * .4, 3, j * .4)) - .01), 19.6 + 10.6 * j / m) for i in range(n + 1)] for j in range(m + 1)], EARTH, True)
    paint(o, lambda q, c: mixc('#bb9f76', '#cfba95', max(0, min(1, .5 + 1.5 * nz(q, .3) + .6 * nz(q, 1.4)))))
    for k, (x, z, h) in enumerate(t['front']): shaft(p, H, r, T((x, P, z)) @ Rm(k * 1.3, 4, 'Y') if far else T((x, P, z)), not h, h, () if h else ((1, 4) if k == 2 else (0, 5)), far=far)
    for x, z, h in t['back']: shaft(p, H, r, T((x, P, z)), False, h, (1,), far=far)
    a, b = t['front'][2], t['front'][3]; lintel(p, a[0] - .75, b[0] + .75, T((0, P + H, a[1])), OLD_, far)
    for k, (x, z, w, d, h) in enumerate(t['piers']):      # two corner pieces with their top moulding, and two stumps of the old room's walls
        base = -.3 if k < 2 else Q - .2
        if far: p.box(x - w / 2, x + w / 2, base, h + (Q if k > 1 else 0), z - d / 2, z + d / 2, ct(OLD_), 0); continue
        y = base
        while y < h + (Q if k > 1 else 0) - .1:
            e = min(CR.uniform(.5, .72), h + (Q if k > 1 else 0) - y); g = .26 if k < 2 and y + e > h - .1 else 0; j = 0 if k < 2 else CR.uniform(0, .5) * (y / h); u = CR.uniform(.35, .65)
            for q0, q1 in ((0, u), (u, 1)): stone(p, x - w / 2 - g + (w + 2 * g - j) * q0 + .008, x - w / 2 - g + (w + 2 * g - j) * q1 - .008, y + .006, y + e - .006, z - d / 2 - g, z + d / 2 + g - j * .4, ct(NEW if k < 2 and CR.random() < .35 else OLD_), None, .02 if k < 2 else .05, .5, .03 if k < 2 else .09)
            y += e
    for x, z, a, l_ in t['drums']:
        M = T((x, bank(x, z) + r * .82, z)) @ Rm(a, 4, 'Y') @ Rm(-PI / 2, 4, 'Z') @ T((0, -l_ / 2, 0))
        if far: place(p.lathe([(0, .001), (0, r * .95), (l_, r * .95), (l_, .001)], 8, ct(OLD_)), M)
        else: drum(p, r * .98, r * .95, 0, l_, ct(OLD_, .08), 36, M, chip=2)
    for x, z, a, l_ in t['beams']: M = T((x, bank(x, z) - .1, z)) @ Rm(a, 4, 'Y') @ Rm(.12, 4, 'Z'); lintel(p, -l_ / 2, l_ / 2, M, ROSE_, far) if far else stone(p, -l_ / 2, l_ / 2, 0, .95, -.6, .6, ct(ROSE_), M, .09, .3, .1)
    if not far:
        for k in range(60):      # broken stones on the bank and on the low part
            up = k < 34; x, z = (CR.uniform(-11, 11), CR.uniform(21, 28.5)) if up else (CR.uniform(-11, 11), CR.uniform(-19, 5)); w = CR.uniform(.12, .38)
            if up and abs(x) < 2.4 or not up and abs(x) < 1.6: continue
            y = bank(x, z) if up else Q; stone(p, -w, w, -.1, w * CR.uniform(.5, .95), -w * .7, w * .7, ct(OLD_ if k % 3 else GREY), T((x, y, z)) @ Rm(CR.uniform(0, 6), 4, 'Y'), .08, .45, .07)
    return s
# ---------------------------------------------------------------- the marble hand and elbow
def lump(p, parts, vox, col, M, rough=.012, soft=5):
    """round shapes melted into one, like worn marble. parts: ('ball', middle, sizes) or ('tube', points, radii)"""
    b = bmesh.new()
    for kind, a, q in parts:
        if kind == 'ball': g = bmesh.ops.create_icosphere(b, subdivisions=4, radius=1)['verts']; [setattr(v, 'co', Vector((v.co.x * q[0] + a[0], v.co.y * q[1] + a[1], v.co.z * q[2] + a[2]))) for v in g]
        else:
            for (u, r0), (v_, r1) in zip(zip(a, q), zip(a[1:], q[1:])):
                u, v_ = Vector(u), Vector(v_); n = max(2, int((v_ - u).length / .025))
                for k in range(n + 1): r_ = r0 + (r1 - r0) * k / n; g = bmesh.ops.create_icosphere(b, subdivisions=2, radius=r_)['verts']; [setattr(v, 'co', v.co + u.lerp(v_, k / n)) for v in g]
    me = bpy.data.meshes.new('l'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('l', me); S.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m2 = o.modifiers.new('s', 'SMOOTH'); m2.factor = .5; m2.iterations = soft
    n = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    for v in n.vertices: v.co += v.normal * (nz(v.co, 3.1) * rough + nz(v.co, 11) * rough * .3)
    q = p.add(n, ct(col, .02), smooth=True); paint(q, lambda c, k: tuple(v * (.86 + .14 * smooth01(-.3, .25, nz(c, 4)) ) for v in k[:3])); return place(q, M)
HAND_LOW = CN['hand'].get('low', 0)
def hand(far=False):
    s = Site('hand'); p = s['marble']
    if far: p.box(-.5, .5, .5, 1.35, -.55, .55, ct(MARBLE), .1); p.box(-3.8, -2, HAND_LOW, HAND_LOW + .95, -1.9, -.7, ct(MARBLE), .2); p.box(-.45, .45, -.3, .55, -.45, .45, ct(GREY), 0); return s
    # three bent fingers, grown together, over the broken rest of the palm; the whole thing on a round block
    drum(p, .50, .48, -.35, .50, ct(MARBLE, .03), 28, T((0, 0, -.02)), chip=1.2)
    parts = [('ball', (0, .80, -.40), (.45, .25, .24)), ('ball', (.05, .68, -.28), (.38, .18, .26)), ('ball', (-.12, .72, -.52), (.30, .20, .16))]
    for x, up, out, tip in ((-.29, -.07, -.06, .58), (0, .02, .06, .56), (.285, -.02, .0, .63)):      # palm, big knuckle, long straight part, joint, short end bent back
        parts.append(('tube', [(x * .92, .86 + up, -.54), (x * .95, 1.02 + up, -.26), (x, 1.15 + up, .02 + out), (x * 1.01, 1.13 + up, .09 + out)], [.175, .175, .182, .176])); parts.append(('tube', [(x * 1.01, 1.13 + up, .09 + out), (x * 1.04, .96 + up, .27 + out), (x * 1.06, .79 + up, .42 + out)], [.176, .158, .166])); parts.append(('tube', [(x * 1.06, .79 + up, .42 + out), (x * 1.04, tip + .06, .35 + out), (x * 1.03, tip, .32 + out)], [.166, .150, .118]))
    lump(p, parts, .029, MARBLE, Matrix.Identity(4), .009, 2)
    # the elbow, a big smooth lump half sunk between flat stones
    lump(p, [('ball', (0, .44, 0), (.74, .45, .50)), ('ball', (.36, .43, .02), (.56, .43, .47)), ('ball', (-.45, .36, 0), (.55, .33, .40)), ('ball', (-.84, .24, .02), (.28, .19, .26))], .06, MARBLE, T((-2.9, HAND_LOW + .06, -1.3)) @ Rm(.3, 4, 'Y'), .03)
    for k in range(9): a = k * 1.1; w = CR.uniform(.35, .6); stone(p, -w, w, -.25, CR.uniform(.1, .2), -w * .6, w * .6, ct('#b59c82', .1), T((-2.9 + cos(a) * .75, HAND_LOW, -1.3 + sin(a) * .45)) @ Rm(a, 4, 'Y'), .06, .25, .05)
    return s
def caps(far=False):
    """two capitals of the temple with a piece of beam, set up on a low platform"""
    s = Site('caps'); p = s['old']
    if far: p.box(-1.75, 1.75, -.5, .25, -.85, .85, ct(OLD_), 0); [p.box(x - .55, x + .55, .25, 2.5, -.55, .55, ct(OLD_), 0) for x in (-1.05, 1.05)]; p.box(-1.3, 1.2, 2.5, 3.2, -.5, .5, ct(OLD_), 0); return s
    stone(p, -1.8, 1.8, -.8, .25, -.95, .95, ct(OLD_), None, .03, .5, .06)
    for x in (-1.05, 1.05): drum(p, .56, .55, .24, 1.05, ct(OLD_), 24, T((x, 0, 0)), chip=1.6); capital(p, .56, T((x, 1.05, 0)) @ Matrix.Scale(1.25, 4, (0, 1, 0)), GOLD, .12)
    drum(p, .27, .26, .24, .85, ct(OLD_), 16, T((0, 0, -.15))); capital(p, .27, T((0, .85, -.15)), OLD_, .2)
    place(p.mould([(0, -.42), (0, .42), (.2, .43), (.22, .47), (.45, .48), (.5, .56), (.62, .6), (.72, .55), (.72, -.55), (.5, -.5)], -1.45, 1.1, ct(OLD_)), T((0, 2.47, 0)) @ Rm(-.03, 4, 'Z')); stone(p, -.9, 1.0, 3.15, 3.38, -.45, .4, ct(GREY), None, .08, .3, .1)
    stone(p, 1.25, 1.75, .2, .6, .35, .85, ct(OLD_), None, .08, .25, .1); return s
# ---------------------------------------------------------------- the audience hall
def dome_out(s, W, NZ, TOP):
    p, d, z_ = s['old'], s['dark'], s['zinc']; RO, DH = 6.0, 6.2
    z_.lathe([(8.96, RO), (9.68, RO), (9.70, RO + .07), (9.78, RO + .07), (9.80, RO)], 64, '#a2a6a6')
    n = 64; J = 16; rows = [[(sin(2 * PI * k / n) * RO * cos(a), 9.76 + sin(a) * DH, cos(2 * PI * k / n) * RO * cos(a)) for k in range(n + 1)] for a in [PI / 2 * j / J for j in range(J + 1)]]
    for j in range(J):      # every sheet a little different in tone
        for k in range(0, n, 2): sheet(z_, [rows[j][k:k + 3], rows[j + 1][k:k + 3]], ct('#a4a9ab' if (j + k // 2) % 3 else '#b2b3ae', .07), True)
    for k in range(32): a = 2 * PI * k / 32; place(z_.tube([(0, 9.76 + sin(v) * (DH + .02), cos(v) * (RO + .02)) for v in [1.53 * j / 14 for j in range(15)]], .022, 4, '#8f9496'), Rm(a, 4, 'Y'))
    for k in range(4):      # two small openings on each side, at its foot
        for x in (-.52, .52):
            M = Rm(k * PI / 2, 4, 'Y') @ T((x, TOP + .92, 0)); place(z_.box(-.32, .32, 0, .78, 5.35, RO + .02, '#8f9496', .02), M); place(z_.lathe([(5.2, .001), (5.2, .32), (RO + .02, .32), (RO + .02, .001)], 14, '#8f9496', axis='Z'), M @ T((0, .78, 0)) if False else M @ T((0, .78, 0))); h = hole(0, .08, .44, .92, n=8); b_ = bmesh.new(); b_.faces.new([b_.verts.new((u, v, RO + .035)) for u, v in h]); place(d.bm(b_, '#0f0f10'), M)
    z_.tube([(0, TOP + DH + .6, 0), (0, TOP + DH + 2.9, 0)], .03, 6, '#6f7476')
    p.box(-W + .4, W - .4, 8.55, 8.8, -NZ, -5.2, ct(GREY), 0); p.box(-W + .4, W - .4, 8.55, 8.8, 5.2, NZ, ct(GREY), 0)
    for i in (-1, 1): p.box(*sorted((i * 5.2, i * (W - .4))), 8.55, 8.8, -5.2, 5.2, ct(GREY), 0)
def hall(far=False):
    t = CN['hall']; s = Site('hall'); p = s['old']; f = s['field']; d = s['dark']; z_ = s['zinc']; W, L, F, A, C, NZ, EX, TOP = t['w'], t['l'], t['floor'], t['arm'], t['mid'], t['nz'], t['ex'], t['h']
    SP, D = 5.0, t['door']; faces = {'S': T((0, 0, L)), 'N': Rm(PI, 4, 'Y') @ T((0, 0, L)), 'E': Rm(PI / 2, 4, 'Y') @ T((0, 0, W)), 'W': Rm(-PI / 2, 4, 'Y') @ T((0, 0, W))}
    warm = lambda y, k=.5: mixc(GOLD, OLD_, max(0, min(1, (y - 1.5) / 3 + CR.uniform(-.4, .4)))) if y < 4.2 or CR.random() < k else hexc('#dcc9a6')
    if far:
        for n, M in faces.items():
            half = W if n in 'SN' else L
            place((wall(p, [(-half, -1), (half, -1), (half, 8.1), (-half, 8.1)], [hole(0, -.9, 4.4, 8.8)] if n in 'SN' else [], -1.2, 0, ct(OLD_, .02)), p.obs[-1])[1], M)
            if n in 'SN': [place(p.box(*sorted((g * D, g * 2.3)), 0, 8, -1.85, -1.4, ct(OLD_, .02), 0), M) for g in (-1, 1)]      # beside the door: this shape also makes the shadow of the full one
            if n in 'SN': place(d.box(-2.2, 2.2, 0, 7.8, -1.3, -1.25, '#3a2f22', 0), M); place(p.box(-2.2, 2.2, 4.2, 4.9, -1.25, -.9, ct(OLD_), 0), M)
        p.box(-W + .3, W - .3, 7.9, TOP, -L + 1.9, L - 1.9, ct(GREY, .02), 0)
        return s
    gate = lambda y: 2.2 if y <= 5.7 else math.sqrt(max(0, 2.2 ** 2 - (y - 5.7) ** 2)) if y < 7.9 else 0; ring_ = lambda y: 2.72 if y <= 5.7 else math.sqrt(max(0, 2.72 ** 2 - (y - 5.7) ** 2)) if y < 8.42 else 0
    for n in 'SN':
        M = faces[n]; k = len(p.obs); k2 = len(f.obs); k3 = len(d.obs); I = Matrix.Identity(4)
        wall(p, [(-W, -1), (W, -1), (W, 8.0), (-W, 8.0)], [hole(0, -.9, 4.4, 8.8, n=18)], -1.3, 0, mixc(OLD_, GREY, .5))
        wall(p, [(-3.6, -1), (3.6, -1), (3.6, 8.5), (-3.6, 8.5)], [hole(0, -.9, 2 * D, 5.1, 'square'), hole(0, 4.9, 2 * D, 1.35, n=12)], -(L - NZ), -1.3, ct(OLD_, .02))
        p.box(-D - .3, D + .3, 4.2, 4.88, -1.34, -1.2, ct(NEW), .02)      # the lintel
        ashlar(p, -2.2, 2.2, F, 7.9, T((0, 0, -1.3)), lambda x, y: warm(y), holes=[(0, lambda y: D + .06 if y < 4.2 else D + .3 if y < 4.9 else D + .02 if y < 5.2 else math.sqrt(max(0, 1.12 ** 2 - (y - 5.15) ** 2)) if y < 6.27 else 0)], top=lambda x: 5.7 + math.sqrt(max(0, 4.84 - x * x)) - .12, out=.03)
        for g in (-1, 1):
            # strips beside the gate and at the corners stand forward
            for x0, x1 in ((2.2, 4.8), (10.0, W + .02)):
                a, b = sorted((g * x0, g * x1)); p.box(a, b, -1, 6.6, -.2, .24, ct(OLD_, .02), 0); ashlar(p, a, b, -.4, 6.6, T((0, 0, .24)), lambda x, y: warm(y, .3)); p.box(a - .01, b + .01, 6.55, 6.66, -.2, .30, ct(NEW), .015)
                e = Rm(PI / 2, 4, 'Y') @ T((0, 0, x1 * g)) if g > 0 and x0 < 5 else None
            a, b = sorted((g * 4.8, g * 10.0)); ashlar(p, a, b, -.4, 6.15, I, lambda x, y: warm(y))
            if n == 'S':      # the band of six small blind arches, as in the photos; one of them is an open slit
                p.mould([(6.15, -.02), (6.15, .16), (6.22, .22), (6.3, .2), (6.34, .12), (6.34, -.02)], a, b, ct(NEW, .03)); w = (b - a) / 6; xs = [a + w * (i + .5) for i in range(6)]
                wall(p, [(a, 6.34), (b, 6.34), (b, 7.86), (a, 7.86)], [hole(x, 6.36, .50, 1.22, n=8) for x in xs], .0, .20, ct(OLD_, .02)); p.box(a, b, 6.3, 7.86, -.1, .012, ct(GOLD, .03), 0)
                for i, x in enumerate(xs):
                    voussoirs(p, x, 7.33, .25, .33, .18, .225, 7, OLD_, I)
                    if i == (2 if g < 0 else 3): d.box(x - .15, x + .15, 6.4, 7.42, .0, .03, '#17130e', 0)
                for i in range(7):
                    for q in (-.055, .055): p.lathe([(6.34, .07), (6.40, .07), (6.42, .045), (7.2, .042), (7.24, .07), (7.33, .075)], 7, ct(OLD_, .04), (max(a + .06, min(b - .06, a + w * i + q)), 0, .2))
                p.mould([(7.86, -.1), (7.86, .22), (7.92, .24), (7.98, .32), (8.1, .36), (8.1, -.1)], a, b, ct(NEW, .03))
                for i in range(26): x = a + (b - a) * (i + .5) / 26; p.box(x - .05, x + .05, 7.88, 7.97, .2, .29, ct(OLD_), 0)
                xm = (a + b) / 2
                for i in range(13):      # the low half round of wedge stones above it
                    t0, t1 = PI * (i + .04) / 13, PI * (i + .96) / 13; q = [(xm + cos(v) * r, 8.05 + sin(v) * r * .34, -.5) for r, v in ((.5, t0), (1.9, t0), (1.9, t1), (.5, t1))]; b_ = bmesh.new(); vs = [[b_.verts.new((x, y, z)) for x, y, z in q] for z in (-1.4, -.45)]; b_.faces.new(vs[1]); b_.faces.new(vs[0][::-1]); [b_.faces.new((vs[0][j], vs[0][(j + 1) % 4], vs[1][(j + 1) % 4], vs[1][j])) for j in range(4)]; bmesh.ops.recalc_face_normals(b_, faces=b_.faces); p.bm(b_, ct(NEW), .015)
            else: ashlar(p, a, b, 6.15, 8.0, I, lambda x, y: warm(y))
            a, b = sorted((g * 2.3, g * 4.8)); ashlar(p, a, b, 6.62, 8.35, T((0, 0, .02)), lambda x, y: hexc(GOLD), (.18, .3), (.22, .5), [(0, ring_)], lambda x: 7.9 + .4 * nz((x * 1.3, 0, 0)), .14, .06)
            a, b = sorted((g * 10.0, g * W)); ashlar(p, a, b, 6.66, 7.95, I, lambda x, y: hexc(GOLD), (.2, .34), (.25, .55), (), lambda x: 8.0 - (abs(x) - 10) * .5, .08, .1)
            for k_ in range(8): y = -.3 + k_ * .75; stone(p, g * 2.2 - (0 if g > 0 else .52), g * 2.2 + (.52 if g > 0 else 0), y + .01, y + .74, -.9, .34, ct(OLD_), None, .008, .8, .02)
            stone(p, *sorted((g * 1.55, g * 2.2)), F - .3, F + .85, -.35, .5, ct(NEW), None, .02, .5, .05)
        voussoirs(p, 0, 5.7, 2.2, 2.74, -.9, .36, 19, NEW, I)
        p.box(-1.25, 1.25, F - .32, F - .01, -1.9, .02, ct(GREY), 0); b_ = d.box(-1.2, 1.2, -.12, -.06, 0, 1.36, '#3b3630', 0); place(b_, T((0, F + .065, 0)) @ Rm(math.atan2(F - .03, 1.3), 4, 'X'))
        for g in (-1, 1): d.tube([(g * 1.22, F - .3, 1.25), (g * 1.22, F + .72, 1.25), (g * 1.22, F + 1.0, .1), (g * 1.22, F, .1)], .025, 6, '#3b3630')
        # rubble core of the upper wall, set back
        ashlar(f, -W + .3, W - .3, 7.6, TOP, T((0, 0, -1.8)), lambda x, y: hexc('#cdb18a'), (.2, .32), (.25, .55), (), lambda x: TOP - .1 + .25 * nz((x * .9, 2, 0)), .1); place(f.box(-W + .3, W - .3, 7.4, TOP - .1, -2.0, -1.82, ct(GOLD, .02), 0), I)
        for lst, a in ((p, k), (f, k2), (d, k3)): [place(o, M) for o in lst.obs[a:]]
    for n in 'EW':
        M = faces[n]; k, k3 = len(p.obs), len(d.obs); I = Matrix.Identity(4); g = 1 if n == 'E' else -1; hs = [(-L, -1), (L, -1), (L, 7.9), (L - 1.8, 7.9), (L - 1.8, TOP), (-L + 1.8, TOP), (-L + 1.8, 7.9), (-L, 7.9)]
        big, small = [hole(0, -.9, 2.3, 8.0, n=14)], [hole(9.9, -.9, 1.3, 3.2, 'square'), hole(9.9, 2.9, 1.4, 1.1, n=10)]
        wall(p, hs, big + small if n == 'W' else [], -.55, 0, mixc(OLD_, GREY, .5)); wall(p, hs, [], -(W - EX) + .02, -.55, mixc(OLD_, GREY, .5))
        hl = [round_top(0, 1.2, 5.95), (9.9, lambda y: .72 if y < 2.35 or 2.9 < y < 3.3 else math.sqrt(max(0, .74 ** 2 - (y - 3.3) ** 2)) if 3.3 <= y < 4.04 else 0)] if n == 'W' else []
        up = lambda x: (TOP if abs(x) < L - 1.8 else 7.9) + .22 * nz((x * .7, g, 0))
        ashlar(p, -L, L, -.4, 6.3, I, lambda x, y: warm(y, .7), holes=hl); ashlar(p, -L, L, 6.3, TOP + .1, I, (lambda x, y: hexc(NEW) if abs(x + 2) > 3.5 else hexc(GOLD)) if n == 'E' else (lambda x, y: hexc(GOLD)), (.42, .55) if n == 'E' else (.2, .32), (.9, 1.7) if n == 'E' else (.25, .55), hl, up, .035 if n == 'E' else .09, 0 if n == 'E' else .04)
        for x in ((-4.5, 6.3) if n == 'E' else (-7.6,)): p.box(x - .3, x + .3, 0, 8.6, -.1, .2, ct(OLD_), .03)
        if n == 'E':
            for i in range(13): x = -11 + i * 1.83; stone(p, x - .19, x + .19, TOP - .28, TOP + .02, -.2, .52, ct('#8d745a'), None, .03, .3, .04)
        else:
            voussoirs(p, 0, 5.95, 1.15, 1.65, -.1, .12, 13, OLD_, I); d.box(-1.15, 1.15, 4.75, 7.2, -.53, -.5, '#14110d', 0); d.box(-1.15, 1.15, -.5, 4.6, -.5, -.42, '#5b2f20', 0); p.box(-1.2, 1.2, 4.6, 4.8, -.52, -.36, ct(NEW), .01)
            for i in range(7): x = -1.0 + i * .333; d.box(x - .012, x + .012, -.4, 4.58, -.43, -.405, '#3a1c12', 0)
            d.box(9.25, 10.55, -.5, 2.3, -.5, -.42, '#5b2f20', 0); d.box(9.2, 10.6, 2.9, 4.0, -.53, -.5, '#14110d', 0); voussoirs(p, 9.9, 3.3, .7, 1.0, -.1, .09, 9, OLD_, I)
        for lst, a in ((p, k), (d, k3)): [place(o, M) for o in lst.obs[a:]]
    e = t['annex']; za, zb, sa, sb, d0, d1 = e['z0'], e['z1'], W, e['s1'], *e['door']; hw = (d1 - d0) / 2; dm = (d0 + d1) / 2; top = lambda x: 4.5 if x < d1 + .7 else 3.9 - (x - d1) * .16 + .18 * nz((x * .8, 5, 0))
    for M, k in ((T((0, 0, zb)), 1), (T((0, 0, za)) @ Rm(PI, 4, 'Y'), -1)):
        x0, x1 = sorted((sa * k, sb * k)); hd = lambda y: hw + .02 if y < 2.5 else math.sqrt(max(0, (hw + .3) ** 2 - (y - 2.5) ** 2)) if y < 2.5 + hw + .3 else 0
        ashlar(p, x0, x1, -.6, 4.6, M, lambda x, y: warm(y, .6), (.26, .42), (.35, .8), [(dm * k, hd), (17.6 * k, lambda y: .56 if y < 2.1 else 0)], lambda x: top(abs(x)), .05, 0, .08)
        voussoirs(p, dm * k, 2.5, hw, hw + .32, -.3, .09, 11, NEW, M)
        place(d.box(17.6 * k - .52, 17.6 * k + .52, -.5, 2.05, -.30, -.12, '#4a3a2c', 0), M); place(p.box(17.6 * k - .8, 17.6 * k + .8, 2.1, 2.36, -.2, .08, ct(NEW), .02), M)
    n_ = 24; pts = [(sa, -1.4), (d0, -1.4), (d0, 2.5)] + [(dm - hw * cos(PI * i / 12), 2.5 + hw * sin(PI * i / 12)) for i in range(1, 12)] + [(d1, 2.5), (d1, -1.4), (sb, -1.4)] + [(sb + (sa - sb) * i / n_, top(sb + (sa - sb) * i / n_) - .1) for i in range(n_ + 1)]
    wall(p, pts, [], za, zb, mixc(GOLD, GREY, .3))
    for i in range(46):      # loose stones along the top of the walls
        n, h = CR.choice([('E', L - 2.2), ('W', L - 2.2), ('S', W - .8), ('N', W - .8)]); w = CR.uniform(.16, .4); x = CR.uniform(-h, h)
        stone(p, -w, w, 0, CR.uniform(.18, .42), -.28, .2, ct(OLD_), faces[n] @ T((x, TOP - .08, -2.05 if n in 'SN' else -.35)), .06, .3, .08)
    return s
def halldome(far=False):
    s = Site('halldome'); t = CN['hall']; TOP = t['h']; z_ = s['zinc']
    if far: z_.lathe([(TOP - .1, 6.0)] + [(TOP + .85 + sin(a) * 6.2, max(.001, cos(a) * 6.0)) for a in [PI / 2 * k / 8 for k in range(9)]], 24, '#a7aaab'); return s
    dome_out(s, t['w'], t['nz'], TOP); return s
def hallin(far=False):
    """the inside of the hall: plain stone (no free photo was found). A room like a cross with round vaults, the dome over the middle"""
    t = CN['hall']; s = Site('hallin'); p = s['old']; z_ = s['zinc']; W, L, F, A, C, NZ, EX, TOP = t['w'], t['l'], t['floor'], t['arm'], t['mid'], t['nz'], t['ex'], t['h']; SP, D = 5.0, t['door']
    if far: p.box(-A, A, -.4, F, -NZ, NZ, ct(OLD_), 0); p.box(-EX, EX, -.4, F - .01, -A, A, ct(OLD_), 0); return s
    fl = lambda x, y: hexc('#e2d5bb') if CR.random() < .5 else hexc(OLD_); bk = mixc(OLD_, GREY, .35)
    for i in (-1, 1):
        for j in (-1, 1):
            for x0, x1, z0, z1 in ((A, C, C, NZ), (C, EX, A, C), (C, W - .5, C, NZ)): p.box(*sorted((i * x0, i * x1)), 0, 8.6, *sorted((j * z0, j * z1)), bk, 0)
            seg = lambda a, b, y1, holes=(): ashlar(p, 0, (Vector(b) - Vector(a)).length, F, y1, T((a[0], 0, a[1])) @ Rm(-math.atan2(b[1] - a[1], b[0] - a[0]), 4, 'Y'), fl, (.5, .66), (.9, 1.6), out=.03)
            for q, y1 in ((((A, NZ), (A, C)), SP), (((A, C), (C, C)), SP), (((C, C), (C, A)), SP), (((C, A), (EX, A)), SP)):
                a, b = [(u * i, v * j) for u, v in q]; seg(b, a, y1) if i * j > 0 else seg(a, b, y1)
    for a, z0, z1 in ((0, C, NZ), (PI, C, NZ), (PI / 2, C, EX), (-PI / 2, C, EX)):
        M = Rm(a, 4, 'Y'); n = 9; q = max(3, round((z1 - z0) / .8)); arc_ = [(cos(PI * k / 18) * A, SP + sin(PI * k / 18) * A) for k in range(19)]
        place(sheet(p, [[(x * 1.006, SP + (y - SP) * 1.006, v) for x, y in arc_] for v in (z0, (z0 + z1) / 2, z1)], '#a3957a', True), M)
        o = ashlar(p, 0, PI * A, 0, z1 - z0, Matrix.Identity(4), fl, (.75, 1.05), (.42, .62), out=.02)      # the vault: rings of stones, bent round
        for v in o.data.vertices: t_ = PI - v.co.x / A; v.co = Vector((cos(t_) * (A - v.co.z), SP + sin(t_) * (A - v.co.z), z0 + v.co.y))
        place(o, M)
        place((wall(p, [(-C, SP), (-A, SP)] + arc_[::-1][1:-1] + [(A, SP), (C, SP), (C, 8.95), (-C, 8.95)], [], z0, z0 + .4, bk), p.obs[-1])[1], M)
        ashlar(p, -C, C, SP, 8.9, M @ T((0, 0, z0)) @ Rm(PI, 4, 'Y'), fl, (.5, .66), (.8, 1.4), [round_top(0, A + .42, SP)], None, .03); voussoirs(p, 0, SP, A, A + .45, z0 - .05, z0 + .2, 17, '#e2d5bb', M)
        place(p.mould([(SP - .02, -.02), (SP - .02, .06), (SP + .08, .12), (SP + .16, .12), (SP + .16, -.02)], 0, z1 - z0, ct(NEW, .03)), M @ T((-A, 0, z1)) @ Rm(PI / 2, 4, 'Y')); place(p.mould([(SP - .02, -.02), (SP - .02, .06), (SP + .08, .12), (SP + .16, .12), (SP + .16, -.02)], 0, z1 - z0, ct(NEW, .03)), M @ T((A, 0, z0)) @ Rm(-PI / 2, 4, 'Y'))
        end = M @ T((0, 0, z1)) @ Rm(PI, 4, 'Y'); ashlar(p, -A, A, F, SP + A, end, fl, (.5, .66), (.9, 1.6), [(0, lambda y: D + .05 if y < 4.25 else D + .02 if 4.9 < y < 5.2 else math.sqrt(max(0, 1.12 ** 2 - (y - 5.15) ** 2)) if 5.2 <= y < 6.27 else 0)] if a in (0, PI) else [], lambda x: SP + math.sqrt(max(0, A * A - x * x)) - .1, .03)
    for i in range(18):      # the floor, big worn slabs
        for j in range(20):
            x0, z0 = -EX + i * 1.15, -NZ + j * 1.16; x1, z1 = min(x0 + 1.15, EX), z0 + 1.16
            if (abs(x0 + .57) > A + .5 and abs(z0 + .58) > A + .5) and not (abs(x0 + .57) < C + .5 and abs(z0 + .58) < C + .5): continue
            y = F - CR.uniform(0, .012); p.box(x0 + .008, x1 - .008, F - .3, y, z0 + .008, z1 - .008, ct('#d3c3a3' if CR.random() < .7 else GREY, .08), .012)
    # the ring under the dome, and the dome: wood inside, metal sheets with standing seams outside
    n = 48; rg = lambda r, y: [(sin(2 * PI * k / n) * r, y, cos(2 * PI * k / n) * r) for k in range(n + 1)]; sq = [(q[0] * C / m_, q[1], q[2] * C / m_) for q in rg(1, 8.9) for m_ in (max(abs(q[0]), abs(q[2])),)]
    sheet(p, [sq, rg(5.05, 8.9), rg(5.05, 9.15)], ct('#dccdb0', .02)); RI, DH = 5.05, 6.2
    ins = [[(sin(2 * PI * k / n) * RI * cos(a), 9.1 + sin(a) * (DH - .5), cos(2 * PI * k / n) * RI * cos(a)) for k in range(n + 1)] for a in [PI / 2 * j / 14 for j in range(15)]]; sheet(z_, ins, '#8d6a48', True, .10)
    for k in range(24): a = 2 * PI * k / 24; place(z_.tube([(0, 9.1 + sin(v) * (DH - .58), cos(v) * (RI - .06)) for v in [1.5 * j / 9 for j in range(10)]], .055, 5, ct('#6b4a30', .06)), Rm(a, 4, 'Y'))
    for y in (1.2, 2.6, 3.9): v = math.asin(y / (DH - .5)); z_.tube([(sin(2 * PI * k / 36) * (RI - .07) * cos(v), 9.1 + y, cos(2 * PI * k / 36) * (RI - .07) * cos(v)) for k in range(37)], .05, 5, '#6b4a30')
    return s
# ---------------------------------------------------------------- the floor of the old mosque
def oldmosque(far=False):
    t = CN['oldmosque']; s = Site('oldmosque'); p = s['old']; b = s['pebble']; W, L, F, g = t['w'], t['l'], t['floor'], t['gate']; z0, z1 = g['z0'], g['z1']; x0, x1 = g['x0'], g['x1']; da, db = g['door']
    n = 4 if far else 24; sheet(b, [[(-W + 2 * W * i / n, F if far else F - .012 + .012 * nz((i, 0, j), .37), -L + 2 * L * j / n) for i in range(n + 1)] for j in range(n + 1)], '#d8c6a2', True, .03)
    b.box(x0 - .4, x1 + .4, -.5, F - .005, z0 - .4, -L, '#d8c6a2', 0)
    if far:
        for a, c in ((x0, da), (db, x1)): p.box(a, c, 0, 4.7, z0, z1, ct(OLD_), 0)
        p.box(da, db, 3.7, 4.7, z0, z1, ct(OLD_), 0)
    for M, half in ((T((0, 0, L)), W), (Rm(PI, 4, 'Y') @ T((0, 0, L)), W), (Rm(PI / 2, 4, 'Y') @ T((0, 0, W)), L), (Rm(-PI / 2, 4, 'Y') @ T((0, 0, W)), L)):
        if far: place(p.box(-half, half, -.6, F + .01, -.4, 0, ct(OLD_), 0), M); continue
        x = -half
        while x < half - .1: l_ = min(CR.uniform(.7, 1.6), half - x); stone(p, x + .01, x + l_ - .01, -.7, F + CR.uniform(.0, .03), -.42, .02, ct(OLD_), M, .015, 1.2, .03); x += l_
    for x, z, h in t['stubs']:
        if far: p.box(x - .3, x + .3, 0, F + .3 + h, z - .3, z + .3, ct(NEW), 0); continue
        stone(p, x - .46, x + .46, 0, F + .32, z - .46, z + .46, ct(NEW if CR.random() < .5 else OLD_), None, .012, 1, .03); drum(p, .31, .30, F + .31, F + .32 + h, ct(NEW, .06), 14, T((x, 0, z)), broken=.12 if h < 1.5 else 0)
        if h > 1.5: capital(p, .30, T((x, F + .32 + h, z)), NEW, .3)
    if far: return s
    # the rebuilt piece of the north gate: rough stones below, a row of small arches, one long row of big smooth stones on top
    for a, c, far_end in ((x0, da, -1), (db, x1, 1)):
        p.box(a + .03, c - .03, 0, 3.75, z0 + .05, z1 - .05, mixc(GOLD, GREY, .4), 0); ins = lambda q: q
        for M, u0, u1, face in ((T((0, 0, z1)), a, c, 1), (T((0, 0, z0)) @ Rm(PI, 4, 'Y'), -c, -a, 0)):
            ashlar(p, u0, u1, F, 2.75, M, lambda x, y: mixc(GOLD, OLD_, CR.random()), (.22, .38), (.26, .66), out=.03, dk=.84)
            pil = (a + c) / 2 + far_end * .25; pil = pil if face else -pil; place(p.box(pil - .42, pil + .42, F, 3.75, -.02, .16, ct(OLD_), .02), M); ashlar(p, pil - .42, pil + .42, F, 3.75, M @ T((0, 0, .16)), lambda x, y: mixc(GOLD, OLD_, CR.uniform(.2, .8)), (.3, .45), (.35, .8), out=.02, dk=.86)
            for q0, q1 in ((u0, pil - .42), (pil + .42, u1)):
                m = max(1, round((q1 - q0 - .1) / .5)); w = (q1 - q0) / m
                if not face: ashlar(p, q0, q1, 2.75, 3.75, M, lambda x, y: hexc(OLD_), (.4, .55), (.4, .8), out=.03, dk=.84); continue
                place((wall(p, [(q0, 2.75), (q1, 2.75), (q1, 3.75), (q0, 3.75)], [hole(q0 + w * (i + .5), 2.8, min(.36, w * .72), .82, n=8) for i in range(m)], -.02, .13, ct(NEW, .03)), p.obs[-1])[1], M)
                for i in range(m + 1):
                    for e in (-.05, .05): x = max(q0 + .05, min(q1 - .05, q0 + w * i + e)); place(p.lathe([(2.78, .06), (2.84, .04), (3.36, .038), (3.40, .06), (3.45, .065)], 6, ct(NEW), (x, 0, .13)), M)
        e = c if far_end < 0 else a; q0, q1 = (e - .5, e) if far_end < 0 else (e, e + .5); y = F      # smooth new stones round the door
        for h in (.8, .7, .9, .62, .56): block(p, q0, q1, y, min(y + h, 3.75), z0 - .06, z1 + .2, NEW); y += h
        e = a if far_end < 0 else c; y = F
        for h in (.75, .9, .75, .35, .85): block(p, e - .1 if far_end < 0 else e - .35, e + .35 if far_end < 0 else e + .1, y, min(y + h, 3.75), z0 - .04, z0 + .75, NEW); y += h
    x = x0
    for l_ in (1.5, 1.2, 1.25, 2.6, 1.0, 1.15, .9): block(p, x, x + l_, 3.75, 4.56, z0 + .02, z1 + .02, OLD_ if l_ < 1.3 else NEW); x += l_
    x = x0
    for l_ in (2.4, 2.4, 2.4, 2.4): p.box(x + .01, x + l_ - .01, 4.56, 4.70, z0 - .1, z1 + .14, ct(NEW), .015); x += l_
    return s
PLACES_CITADEL = [temple, hand, caps, hall, halldome, hallin, oldmosque]
