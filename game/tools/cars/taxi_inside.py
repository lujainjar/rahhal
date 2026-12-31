# The inside of Abu Laith's taxi: dashboard, wheel, meter, seats, doors, roof lining and his small things.
# Everything here is drawn with one picture (dirt, cloth and soft shadows are painted into it), so it costs the phone little.
# build_cars.py calls build() for the shapes and dress() for the picture. Metres: x = left, y = up, z = forward. He sits on the left.
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon
pi, sin, cos = math.pi, math.sin, math.cos
HERE = os.path.dirname(os.path.abspath(__file__)); SIZE = 2048; TOP = 640  # the upper 640 lines of the picture hold taxi-labels.png
LABEL = dict(dials=(0, 0, 1000, 480), meter=(1010, 0, 420, 190), radio=(1010, 200, 490, 140), heat=(1010, 350, 490, 130), card=(1510, 0, 350, 250), sign=(1510, 260, 150, 62), sign2=(1660, 260, 150, 62), strip=(1870, 0, 168, 40), star=(1820, 260, 110, 110),
    knob=(1938, 260, 100, 110), cloth=(0, 490, 1000, 150), tissue=(1010, 490, 400, 150), fresh=(1420, 490, 130, 150), hello=(1560, 380, 478, 125), papers=(1560, 515, 230, 125), holes=(1800, 515, 238, 125))
C = {  # colour, a second colour, what kind of surface
    'cDark': ((.036, .035, .034), (.054, .052, .050), 'grain'), 'cTrim': ((.235, .205, .160), (.29, .255, .205), 'grain'), 'cLining': ((.44, .415, .36), (.51, .48, .42), 'felt'), 'cCloth': ((.125, .125, .135), (.25, .245, .245), 'weave'),
    'cSide': ((.050, .050, .054), (.075, .074, .078), 'weave'), 'cCarpet': ((.055, .050, .045), (.10, .093, .083), 'felt'), 'cRubber': ((.014, .014, .014), (.024, .023, .023), 'grain'), 'cBelt': ((.028, .028, .03), (.05, .05, .052), 'weave'),
    'cAmber': ((.36, .12, .018), (.55, .22, .04), 'grain'), 'cWhite': ((.75, .75, .72), (.85, .85, .83), 'plain'), 'cRed': ((.30, .015, .015), (.42, .03, .02), 'plain'), 'cCream': ((.62, .54, .40), (.72, .64, .50), 'felt'), 'cCoffee': ((.018, .008, .004), (.03, .013, .006), 'plain'), 'cGold': ((.50, .33, .08), (.62, .42, .12), 'plain')}
def materials(): return {k: (v[0], .8, 0, '') for k, v in C.items()}
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))
mix = lambda a, b, t: a + (b - a) * t

def grid(P):
    """a sheet through rows of points"""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in P]
    for a, b in zip(V, V[1:]):
        for i in range(len(a) - 1): bm.faces.new([a[i], a[i + 1], b[i + 1], b[i]])
    return bm
def pad(w, h, l, n=4.5, cuts=8, shape=None, zone=None):
    """a cushion: a box with full, soft sides. zone: which squares get the second material"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    if zone:
        for f in bm.faces: f.material_index = zone(f.calc_center_median())
    for v in bm.verts:
        p = v.co; k = (abs(p.x) ** n + abs(p.y) ** n + abs(p.z) ** n) ** (-1 / n); p = p * k; p = Vector((p.x * w / 2, p.y * h / 2, p.z * l / 2)); v.co = shape(p) if shape else p
    return bm

def build(c, d, buf, G):
    box, lathe, tube, egg, Tr, Rot = (G[k] for k in ('box', 'lathe', 'tube', 'egg', 'Tr', 'Rot')); MN = G['MN']
    fl = c.sill(0) + .07; sx, sy, sz = d['seat']; cb = d['cab']; c.lab = {}
    def add(bm, mat, M=None, part='cabin', mirror=False, smooth=45): buf.add_bm(bm, part, mat, M, smooth, mirror)
    def sheet(P, mat, out, part='cabin', mirror=False, smooth=60, whole=False):
        """an open sheet whose front looks along `out` (a direction, or a function of the place)"""
        bm = grid(P); bm.normal_update()
        turn = [f.normal.dot(out(f.calc_center_median()) if callable(out) else Vector(out)) < 0 for f in bm.faces]
        if whole: turn = [sum(turn) * 2 > len(turn)] * len(turn)  # a ring: all of it one way
        for f, t in zip(list(bm.faces), turn):
            if t: f.normal_flip()
        if callable(mat):
            for f in bm.faces: f.material_index = MN.index(mat(f.calc_center_median()))
        lim = cos(math.radians(smooth)); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
        for f in bm.faces:
            N = []
            for v in f.verts:
                n = Vector()
                for g in v.link_faces:
                    if g.normal.dot(f.normal) > lim: n += g.normal * g.calc_area()
                N.append((n if n.length > 1e-9 else f.normal).normalized())
            Q = [v.co.copy() for v in f.verts]; m = MN[f.material_index] if callable(mat) else mat; buf.tri(part, m, Q, N)
            if mirror: buf.tri(part, m, [Vector((-q.x, q.y, q.z)) for q in reversed(Q)], [Vector((-q.x, q.y, q.z)) for q in reversed(N)])
        bm.free()
    def label(name, P, part='cabin', lit=False):
        """a picture on a sheet of points: first row = upper edge, first point = left edge for the reader"""
        c.lab.setdefault(part, []).append((name, [[Vector(p) for p in r] for r in P], lit))
    def flat(name, w, h, M, part='cabin', lit=False): label(name, [[M @ Vector((-w / 2, h / 2, 0)), M @ Vector((w / 2, h / 2, 0))], [M @ Vector((-w / 2, -h / 2, 0)), M @ Vector((w / 2, -h / 2, 0))]], part, lit)
    BACK = Rot(pi, 'Y')  # a picture that is read by the people on the seats

    # ---- the hole in the body sheet, and the edge of the windscreen and the back window from inside ----
    shape = G['pchip'](cb['shape'])
    ring = [(x * shape(z), z) for x, z in c.ring(cb['wb'] - .045, cb['fb'] - .045, cb['rb'] + .045, cb['cf'], cb['cr'], cb['nf'], cb['nr'], 12, 16, False)]
    A = c.cut(c.TOP, [(-.2, ring[-1][1]), (-.2, ring[0][1])] + ring, 1, .3, where=lambda m: m.y > c.belt(m.z) - .12)
    if A: bmesh.ops.delete(c.bm, geom=A, context='FACES')
    half = len(ring) // 2; fr = sorted(ring[half:]); bk = sorted(ring[:half])
    zfront = lambda x: float(np.interp(abs(x), [p[0] for p in fr], [p[1] for p in fr])); zback = lambda x: float(np.interp(abs(x), [p[0] for p in bk], [p[1] for p in bk]))
    def ground(x, z): h = c.base[1][0].ray_cast(Vector((max(abs(x), 1e-3), 3, z)), Vector((0, -1, 0)))[0]; return h.y if h else c.belt(z)
    def wall(z, y, off=.016):  # the inside of the windows and posts
        h = c.base[2][0].ray_cast(Vector((0, y, z)), Vector((1, 0, 0)))[0]; return (h.x if h else .76) - off

    # ---- lining of roof and posts. It turns round the edge of every window, so no light comes through a crack ----
    bm = c.bm; bm.normal_update(); keep = [f for f in bm.faces if f[c.sid] == 2 and MN[f.material_index] != 'Glass']; ks = set(keep); seen = {}
    def inside(v):
        if v not in seen:
            n = c.normal(2, v.co)
            if abs(v.co.x) < 1e-4: n.x = 0; n.normalize()
            p = v.co - n * .020; p.x = max(0, p.x); seen[v] = (p, -n)
        return seen[v]
    for f in keep:
        if f.calc_center_median().y < c.belt(f.calc_center_median().z) - .03: continue
        q = [inside(v) for v in reversed(f.verts)]; g = f.calc_center_median(); m = 'cLining' if g.y > 1.03 else 'cTrim'
        for tr in tessellate_polygon([[a for a, _ in q]]):
            t = [q[i] for i in tr]; nn = t[0][1]; t = t if (t[1][0] - t[0][0]).cross(t[2][0] - t[0][0]).dot(nn) > 0 else t[::-1]
            if (t[1][0] - t[0][0]).cross(t[2][0] - t[0][0]).length < 1e-9: continue
            P = [a for a, _ in t]; N = [b for _, b in t]; buf.tri('cabin', m, P, N); buf.tri('cabin', m, [Vector((-p.x, p.y, p.z)) for p in reversed(P)], [Vector((-p.x, p.y, p.z)) for p in reversed(N)])
    for e in bm.edges:
        F = [f for f in e.link_faces if f in ks]
        if len(F) != 1 or not any(f[c.sid] == 2 and f not in ks for f in e.link_faces): continue
        a, b = e.verts; g = F[0].calc_center_median(); P = [a.co + (a.co - inside(a)[0]) * .0, b.co * 1, inside(b)[0], inside(a)[0]]; mid = (a.co + b.co) / 2; n = (P[1] - P[0]).cross(P[2] - P[0])
        if n.length < 1e-10: continue
        n.normalize(); n = n if n.dot(mid - g) > 0 else -n
        for t in ((0, 1, 2), (0, 2, 3)):
            Q = [P[i] for i in t]; Q = Q if (Q[1] - Q[0]).cross(Q[2] - Q[0]).dot(n) > 0 else Q[::-1]
            buf.tri('cabin', 'cDark', Q, [n] * 3); nn = Vector((-n.x, n.y, n.z)); buf.tri('cabin', 'cDark', [Vector((-q.x, q.y, q.z)) for q in reversed(Q)], [nn] * 3)

    # ---- dashboard: dark and soft above, light below ----
    prof = [(None, 0), (.965, .968), (.86, .974), (.77, .970), (.705, .952), (.668, .915), (.655, .87), (.652, .82), (.650, .795), (.664, .782), (.668, .74), (.678, .68), (.70, .62), (.76, .565), (.86, .52), (1.02, .50)]
    X = np.linspace(-.735, .735, 37); bend = lambda x: .055 * abs(x / .735) ** 3
    def foot(x):  # where the dashboard meets the windscreen: just above its black edge
        z = 1.05
        for _ in range(4):
            y = ground(x, z) + .030; h = c.base[2][0].ray_cast(Vector((max(abs(x), 1e-3), y, .3)), Vector((0, 0, 1)))[0]
            if not h: break
            z = h.z - .004
        return Vector((x, y, z))
    def dash(x, i):
        z, y = prof[i]
        if z is None: return foot(x)
        zf = foot(x).z - .03; z = min(z + bend(x) * (1 if z < .8 else .4), zf - .012 * (3 - min(i, 3))); return Vector((x, y - .012 * abs(x / .735) ** 4, z))
    sheet([[dash(x, i) for x in X] for i in range(len(prof))], lambda m: 'cDark' if m.y > .789 else 'cTrim', lambda m: Vector((0, m.y - .74, -(1.05 - m.z) * .8 if m.y < .96 else -.1)))
    add(box(1.42, .006, .012, .002, 1), 'cDark', Tr(0, .789, .652))
    # hood and dials. The dials shine a little
    out = []
    for k in range(28):
        a = k / 28 * 2 * pi; q = (abs(cos(a)) ** 3.2 + abs(sin(a)) ** 3.2) ** (-1 / 3.2); out.append((cos(a) * q, sin(a) * q))
    def hood(z, w, h, y): return [Vector((sx + a * w, y + b * h, z + (.02 * b if z < .62 else 0))) for a, b in out + out[:1]]
    sheet([hood(.80, .172, .070, .905), hood(.70, .182, .084, .912), hood(.63, .184, .088, .914), hood(.600, .180, .085, .914), hood(.596, .172, .077, .914), hood(.605, .165, .070, .913), hood(.652, .160, .066, .908)], 'cDark', lambda m: Vector((m.x - sx, m.y - .912, 0)) * (1 if abs(m.x - sx) > .17 or abs(m.y - .912) > .078 or m.z > .655 else -1) + Vector((0, 0, -.02)), smooth=70, whole=True)
    flat('dials', .310, .138, Tr(sx, .907, .648) @ Rot(-.10, 'X') @ BACK, lit=True)
    # middle part with vents, meter, radio, heating
    def stack(y): return mix(.628, .600, sm(.90, .60, y))
    rows = [(.930, .165, .035), (.922, .172, .006)] + [(y, .172, 0) for y in np.linspace(.90, .56, 9)] + [(.53, .160, .02)]
    sheet([[Vector((x_ * w, y, stack(y) + b + (.05 if abs(x_) > .999 else .004 if abs(x_) > .97 else 0))) for x_ in (-1, -.985, -.96, -.5, 0, .5, .96, .985, 1)] for y, w, b in rows], 'cDark', (0, .1, -1), smooth=50)
    def vent(x, y, z, w, h, tilt=0.):
        M = Tr(x, y, z) @ Rot(tilt, 'Y'); add(box(w, h, .010, .004, 2), 'cRubber', M @ Tr(0, 0, .004)); fr_ = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        for i in range(4): a, b = fr_[i], fr_[(i + 1) % 4]; add(tube([(a[0], a[1], 0), (b[0], b[1], 0)], .0045, 6), 'cDark', M.copy())
        for k in range(5): add(box(w - .008, .0035, .014, .001, 1), 'cDark', M @ Tr(0, (k - 2) * h / 5.4, -.003) @ Rot(.35, 'X'))
        add(box(.012, .012, .012, .003, 1), 'cTrim', M @ Tr(0, 0, -.011))
    for s in (-1, 1): vent(s * .078, .800, .612, .128, .055); vent(s * .625, .868, .688, .115, .062, -s * .14)
    M = Tr(0, .885, .590) @ Rot(-.10, 'X'); add(box(.200, .082, .075, .010, 2), 'cRubber', M @ Tr(0, 0, .010)); flat('meter', .166, .064, M @ Tr(0, .002, -.0285) @ BACK, lit=True)
    for k in range(4): add(box(.018, .007, .006, .002, 1), 'cTrim', M @ Tr(-.045 + .03 * k, -.0355, -.030))
    flat('radio', .232, .066, Tr(0, .725, stack(.725) - .002) @ BACK, lit=True); flat('heat', .232, .062, Tr(0, .650, stack(.65) - .002) @ BACK)
    for x in (-.098, .098): add(lathe([(0, .0145), (-.012, .013), (-.014, 0)], 16, 'z'), 'cRubber', Tr(x, .728, stack(.728) - .002))
    for k in range(3): x = .0735 - k * .0735; add(lathe([(0, .0175), (-.014, .0155), (-.016, 0)], 18, 'z'), 'cRubber', Tr(x, .647, stack(.65) - .002)); add(box(.003, .014, .003), 'cWhite', Tr(x, .655, stack(.65) - .0185))
    add(box(.15, .045, .014, .006, 2), 'cRubber', Tr(0, .588, stack(.588) - .002)); add(box(.03, .010, .006, .002, 1), 'cRed', Tr(0, .842, stack(.842) - .002))
    # box for papers in front of you, with a greeting on it
    add(box(.40, .125, .030, .012, 3), 'cTrim', Tr(-.42, .710, .684) @ Rot(-.14, 'X')); add(box(.07, .016, .012, .004, 1), 'cDark', Tr(-.42, .752, .662) @ Rot(-.14, 'X')); flat('hello', .150, .040, Tr(-.42, .700, .6665) @ Rot(-.14, 'X') @ BACK)
    add(box(.30, .10, .024, .010, 2), 'cTrim', Tr(sx, .665, .688) @ Rot(-.16, 'X'))
    # the woven cloth on the dashboard, with threads at its edge
    def cloth(x, t):  # t 0: at the windscreen, 1: hanging over the edge
        i = t * 3.35 + 1; k = int(i); a, b = dash(x, k), dash(x, k + 1); return a.lerp(b, i - k) + Vector((0, .0045, -.0035 * sm(.6, 1, t)))
    XC = np.linspace(.105, -.700, 26); P = [[cloth(x, t) for x in XC] for t in np.linspace(0, 1, 14)]; label('cloth', P)
    for k in range(66): x = mix(.102, -.697, k / 65); q = cloth(x, 1); add(box(.0032, .026, .0022), 'cCream' if k % 2 else 'cRed', Tr(q.x, q.y - .012, q.z - .001) @ Rot(.12 * sin(k * 5), 'Z'))
    # box of tissues
    M = Tr(-.44, .974 + .0045, .815) @ Rot(.16, 'Y'); add(box(.225, .001, .115), 'cWhite', M @ Tr(0, .001, 0))
    for a, w, l in ((0, .225, .115), (pi, .225, .115), (pi / 2, .115, .225), (-pi / 2, .115, .225)): flat('tissue', w, .062, M @ Rot(a, 'Y') @ Tr(0, .031, l / 2))
    flat('tissue', .225, .115, M @ Rot(pi, 'Y') @ Tr(0, .062, 0) @ Rot(-pi / 2, 'X'))
    b = pad(.10, .055, .035, 2.2, 5); 
    for v in b.verts: k = sm(-.01, .03, v.co.y); v.co.x += .014 * k * sin(v.co.z * 180 + v.co.y * 60); v.co.z += .018 * k * sin(v.co.x * 120); v.co.y += .012 * k * cos(v.co.x * 95)
    add(b, 'cWhite', M @ Tr(0, .078, 0), smooth=60)
    # his papers at the windscreen edge
    flat('papers', .105, .057, Tr(.62, .985, .80) @ Rot(.12, 'Y') @ Rot(-.9, 'X') @ BACK)

    # ---- floor, tunnel, console, gear stick, handbrake, coffee ----
    zf = 1.02; P = []
    for z in np.linspace(-1.30, zf, 12): P.append([Vector((x, fl + (.17 * sm(.17, .11, abs(x))) + .16 * sm(.80, 1.02, z), z)) for x in (-.76, -.5, -.3, -.18, -.15, -.12, -.06, 0, .06, .12, .15, .18, .3, .5, .76)])
    sheet(P, 'cCarpet', (0, 1, 0)); sheet([[Vector((x, y, zf)) for x in (-.76, 0, .76)] for y in (fl, .55)], 'cCarpet', (0, 0, -1))
    for x, z, l in ((sx, .50, .56), (-sx, .50, .56), (sx, -.52, .30), (-sx, -.52, .30)):
        add(box(.40, .012, l, .006, 1), 'cRubber', Tr(x, fl + .014, z))
        for k in range(7): add(box(.34, .006, .010, .002, 1), 'cRubber', Tr(x, fl + .022, z + (k - 3) * l / 8))
    for x, w, z in ((.245, .045, .80), (.375, .070, .80), (.505, .070, .80)): add(box(w, .062, .012, .004, 1), 'cRubber', Tr(x, fl + .165, z) @ Rot(-.55, 'X')); add(tube([(x, fl + .17, z + .01), (x, fl + .30, z + .12)], .008, 6), 'cDark')
    cy = lambda z: float(np.interp(z, [-.42, -.36, -.05, .12, .45, .62], [.44, .475, .475, .465, .480, .545])); ZC = [-.42, -.40, -.36, -.2, -.05, .05, .15, .3, .45, .56, .64]; P = []
    for z in ZC: w = mix(.088, .110, sm(.1, .6, z)); y = cy(z); P.append([Vector((a, b, z)) for a, b in ((-w - .012, fl + .10), (-w, y - .015), (-w + .010, y), (-w * .5, y + .002), (0, y + .002), (w * .5, y + .002), (w - .010, y), (w, y - .015), (w + .012, fl + .10))])
    sheet(P, 'cDark', lambda m: Vector((m.x * 5, m.y - .38, 0)), smooth=40); sheet([[Vector((x, fl + .1, -.42)), Vector((x, .438, -.42))] for x in (-.09, .09)], 'cDark', (0, 0, -1))
    add(lathe([(0, .052), (.004, .050), (.022, .038), (.030, .040), (.044, .026), (.052, .028), (.066, .016)], 20, 'y'), 'cSide', Tr(0, .474, .34) @ Matrix.Diagonal((.85, 1, 1.15, 1)))
    top = Vector((.004, .640, .318)); buf.add_bm(tube([(0, .53, .335), (.002, .59, .328), top], .0055, 8), 'body', 'Chrome'); add(egg(.046, .056, .046, 2.3, (18, 10)), 'cRubber', Tr(*top) @ Tr(0, .018, 0)); flat('knob', .026, .026, Tr(top.x, top.y + .0466, top.z - .002) @ Rot(pi, 'Y') @ Rot(-pi / 2 - .1, 'X'))
    add(box(.040, .016, .20, .008, 2), 'cDark', Tr(.030, .486, -.13)); add(tube([(.030, .486, -.05), (.030, .505, -.14), (.030, .530, -.24)], .0125, 10), 'cRubber'); add(lathe([(0, .0165), (.012, .0155), (.016, 0)], 12, 'z'), 'cDark', Tr(.030, .530, -.245) @ Rot(pi, 'Y'))
    add(lathe([(0, .042), (.006, .042), (.006, .035), (-.0, .034)], 24, 'y'), 'cRubber', Tr(-.030, .470, .145))
    M = Tr(-.030, .472, .145); add(lathe([(.0, .0), (.0, .016), (.004, .018), (.018, .0225), (.050, .0285), (.052, .0275), (.044, .0262), (.040, 0)], 24, 'y'), 'cWhite', M.copy()); add(lathe([(.0455, .0264), (.0455, 0)], 24, 'y'), 'cCoffee', M.copy())
    for y in (.020, .038): add(lathe([(y, .0238 + (y - .02) * .19), (y + .0025, .0243 + (y - .02) * .19)], 24, 'y'), 'cGold', M.copy())
    add(lathe([(0, .031), (.003, .033), (.0045, .031), (.003, .0)], 24, 'y'), 'cGold', Tr(-.030, .4705, .145))
    # coins in the tray, a phone
    for k, (x, z) in enumerate(((.035, .185), (.05, .165), (.028, .150), (.047, .20))): buf.add_bm(lathe([(0, .0115), (.002, .0115), (.002, 0)], 14, 'y'), 'body', 'Alloy', Tr(x, .4685 + .002 * (k % 2), z))
    add(box(.066, .009, .138, .004, 2), 'cRubber', Tr(-.012, .484, -.02) @ Rot(.12, 'Y'))

    # ---- seats ----
    mid = lambda m: int(abs(m.x) < .65)
    def cushion(w, h, l, bolster, waves):
        def f(p):
            k = sm(.50, .86, abs(p.x) / (w / 2)) if bolster else 0; up = p.y > 0
            if up: p.y += bolster * k * (1 - .5 * sm(.3, .5, p.z / l)) + (.0055 * abs(sin(p.z / l * pi * waves)) if k < .3 else 0) - .010 * (1 - k)
            if up: p.y -= .020 * sm(.25, .5, p.z / l)
            return p
        return pad(w, h, l, 5, 9, f, mid)
    def rest(w, h, t, bolster, waves):  # stands upright, front towards +z
        def f(p):
            k = sm(.50, .86, abs(p.x) / (w / 2)) if bolster else 0; q = p.y / h + .5; p.x *= 1 - .16 * sm(.45, 1, q)
            if p.z > 0: p.z += bolster * k * (1 - .6 * sm(.7, 1, q)) + (.0055 * abs(sin(q * pi * waves)) if k < .3 else 0) + .020 * math.exp(-((q - .25) / .2) ** 2)
            else: p.z += .018 * sm(.5, 1, q)
            return p
        return pad(w, h, t, 5, 9, f, mid)
    two = lambda f: ('cSide', 'cCloth')[f.material_index]
    y0 = fl + sy  # where he sits
    for s in (1, -1):
        x = s * sx; add(cushion(.50, .155, .52, .032, 5), two, Tr(x, y0 - .075, sz + .075) @ Rot(-.09, 'X')); B = Tr(x, y0 + .285, sz - .245) @ Rot(-.22, 'X')
        add(rest(.49, .62, .135, .034, 6), two, B.copy()); H = B @ Tr(0, .415, .002); add(pad(.265, .165, .095, 3.6, 9), 'cSide', H.copy())
        for e in (-.055, .055): buf.add_bm(tube([H @ Vector((e, -.02, 0)), H @ Vector((e, -.13, 0))], .0055, 7), 'body', 'Chrome')
        P = [[B @ Vector((a * .19, b, -.074 - .012 * (1 - a * a) * sm(-.26, .0, b) + .018 * sm(0, .31, b))) for a in (-1, -.9, -.5, 0, .5, .9, 1)] for b in (-.25, -.1, .02)]; sheet(P, 'cSide', (0, .2, -1))  # pocket behind
        add(box(.42, .10, .44, .03, 2), 'cDark', Tr(x, fl + .10, sz + .05)); [add(box(.035, .03, .50, .006, 1), 'cRubber', Tr(x + e, fl + .03, sz + .06)) for e in (-.17, .17)]
        # belt: from the post down to the floor, its lock beside the seat
        zp = -.245; xw = wall(zp, 1.21); top_ = Vector((s * (xw - .012), 1.215, zp)); P = []
        for t in np.linspace(0, 1, 9): q = top_.lerp(Vector((s * .715, .33, zp - .03)), t); q.x = s * min(abs(q.x), wall(zp, max(q.y, 1.0)) - .012 if q.y > 1.0 else .735); P.append([q + Vector((0, 0, -.023)), q + Vector((0, 0, .023))])
        sheet(P, 'cBelt', (-s, 0, 0)); sheet([[a + Vector((s * .002, 0, 0)) for a in r] for r in P], 'cBelt', (s, 0, 0)); add(box(.018, .05, .062, .008, 2), 'cDark', Tr(*top_)); buf.add_bm(box(.004, .055, .035, .001, 1), 'body', 'Chrome', Tr(s * .722, .70, zp - .02))
        add(tube([(s * .125, fl + .15, sz - .12), (s * .128, y0 - .02, sz - .10)], .010, 6), 'cDark'); add(box(.022, .062, .036, .006, 2), 'cRubber', Tr(s * .129, y0 + .008, sz - .098) @ Rot(.12, 'X')); add(box(.018, .006, .020, .001, 1), 'cRed', Tr(s * .129, y0 + .040, sz - .102) @ Rot(.12, 'X'))
    zr = sz - .86
    def bench(p):  # two hollows where people sit
        k = abs(abs(p.x) - .33) / .24; 
        if p.y > 0: p.y += .022 * sm(.55, 1.1, k) + .005 * abs(sin(p.z / .5 * pi * 5))
        return p
    def bench2(p):
        k = abs(abs(p.x) - .33) / .24; q = p.y / .60 + .5; p.x *= 1 - .10 * sm(.4, 1, q)
        if p.z > 0: p.z += .022 * sm(.55, 1.1, k) + .005 * abs(sin(q * pi * 6)) + .015 * math.exp(-((q - .25) / .2) ** 2)
        return p
    pair = lambda m: int(.18 < abs(m.x) < .80)
    add(pad(1.36, .17, .54, 6, 13, bench, pair), two, Tr(0, y0 - .06, zr + .07) @ Rot(-.10, 'X')); B = Tr(0, y0 + .275, zr - .225) @ Rot(-.24, 'X'); add(pad(1.33, .60, .14, 6, 13, bench2, pair), two, B.copy())
    for s in (1, -1): add(pad(.25, .13, .085, 3.4, 5), 'cSide', B @ Tr(s * .33, .345, -.005))
    add(box(1.36, .22, .40, .02, 1), 'cCarpet', Tr(0, fl + .10, zr + .05))
    # shelf under the back window, with loudspeakers
    def behind(x, z, up):  # a place at the foot of the back window, just inside the glass
        for k in range(12):
            o = Vector((0, 0, -.9)); y = ground(x, z) + up + k * .008; o.y = y; t = Vector((max(abs(x), 1e-3), y, z)) - o; h = c.base[2][0].ray_cast(o, t.normalized())[0]
            if h and (h - o).length < t.length: break
        r_ = ((h - o).length - .008) / t.length if h and (h - o).length < t.length else .8
        while r_ > .5 and not c.base[2][0].ray_cast(Vector((abs(o.x + t.x * r_), y + .004, o.z + t.z * r_)), Vector((0, 1, 0)))[0]: r_ -= .02  # it must be under the glass, or it shows on the boot
        return Vector((x * r_, y, o.z + t.z * r_))
    XS = np.linspace(-.72, .72, 17); sheet([[Vector((x, .955, -1.17)) for x in XS], [Vector((x, .985, -1.20)) for x in XS], [Vector((x, 1.0, mix(-1.20, zback(x), .5))) for x in XS], [behind(x, zback(x), .022) for x in XS]], 'cCarpet', (0, 1, 0))
    for s in (1, -1): add(box(.24, .035, .15, .012, 2), 'cRubber', Tr(s * .40, 1.022, -1.37) @ Rot(-.05, 'X')); flat('holes', .215, .125, Tr(s * .40, 1.0402, -1.37) @ Rot(-.05, 'X') @ Rot(pi, 'Y') @ Rot(-pi / 2, 'X'))

    # ---- doors from inside: soft upper edge, cloth in the middle, arm rest, pocket ----
    def panel(z0, z1, part, sides, front):
        nz = 15; Z = np.linspace(z0, z1, nz); cols = []
        for z in Z:
            yb = c.belt(z) + .036; xt = wall(z, yb + .012, .004); e = sm(z0, z0 + .05, z) * sm(z1, z1 - .05, z); arm = sm(z0 + .10, z0 + .20, z) * sm(z1 - .16, z1 - .30, z); po = sm(z0 + .12, z0 + .16, z) * sm(z1 - .10, z1 - .15, z); X0 = .772
            cols.append([Vector(p) for p in ((xt, yb + .004, z), (xt - .022, yb + .004, z), (xt - .036, yb - .012, z), (xt - .034, yb - .05, z), (X0 - .010 * e, .845, z), (X0 - .012 * e, .80, z), (X0 - .012 * e, .725, z), (X0 - .018 * e - .030 * arm, .700, z), (X0 - .022 * e - .052 * arm, .685, z), (X0 - .022 * e - .052 * arm, .655, z), (X0 - .014 * e - .012 * arm, .615, z), (X0 - .010 * e, .56, z), (X0 - .010 * e, .475, z), (X0 - .012 * e - .042 * po, .462, z), (X0 - .012 * e - .044 * po, .37, z), (X0 - .010 * e, .345, z), (X0, .29, z), (X0 + .03, .275, z))])
        rows = [list(r) for r in zip(*cols)]; mat = lambda m: 'cDark' if m.y > .85 or m.y < .47 and m.y > .36 else 'cCloth' if .725 < m.y < .845 else 'cTrim'
        for s in sides:
            S = lambda p: Vector((s * p[0], p[1], p[2])); pt = part if s > 0 else 'cabin'; bp = ('door_body' if part != 'cabin' and s > 0 else 'body')
            sheet([[S(p) for p in r] for r in rows], mat, lambda m: Vector((-s, .35, 0)) if m.y > .70 else Vector((-s, 0, 0)), pt, smooth=55)
            for z in (z0, z1): col = cols[0 if z == z0 else -1]; sheet([[S(p) for p in col], [S((.80, p.y, p.z)) if p.x < .80 else S(p) for p in col]], 'cDark', (0, 0, -1 if z == z0 else 1), pt)
            zh = z1 - .30 if front else z1 - .22
            add(box(.012, .040, .105, .006, 2), 'cDark', Tr(s * .757, .775, zh), pt); buf.add_bm(box(.010, .013, .070, .005, 2), bp, 'Chrome', Tr(s * .748, .775, zh + .006)) # opener
            zw = z0 + .30 if front else z0 + .28; h = [(.752, .600, zw), (.738, .600, zw), (.734, .598, zw - .02), (.732, .575, zw - .085)]; add(lathe([(0, .022), (.012, .018), (.012, 0)], 14), 'cDark', Tr(s * .760, .600, zw) @ Rot(pi if s > 0 else 0, 'Y'), pt); add(tube([S(p) for p in h[1:]], .0065, 7), 'cDark', None, pt); add(lathe([(0, .010), (.024, .009), (.026, 0)], 10), 'cRubber', Tr(s * .732, .575, zw - .085) @ Rot(pi if s > 0 else 0, 'Y'), pt) # window winder
            q = wall(z0 + .06, c.belt(z0 + .06) + .05, .02); add(lathe([(0, .005), (.030, .0055), (.034, 0)], 8, 'y'), 'cDark', Tr(s * (q - .004), c.belt(z0 + .06) + .036, z0 + .06), pt)
            if front: flat('holes', .15, .12, Tr(s * .7605, .545, z1 - .20) @ Rot(-s * pi / 2, 'Y'), pt)
    panel(-.215, .72, 'cabin_door', (1, -1), True); panel(-1.12, -.29, 'cabin', (1, -1), False)
    for s in (1, -1):
        add(box(.035, .74, .085, .012, 2), 'cTrim', Tr(s * .772, .63, -.253)); add(box(.10, .045, 1.95, .012, 1), 'cDark', Tr(s * .755, .285, -.20))
        # side of the footwell, and beside the back seat
        sheet([[Vector((s * x, y, z)) for z in (.70, .85, 1.02)] for x, y in ((.762, .97), (.760, .60), (.745, .28))], 'cCarpet', (-s, 0, 0)); sheet([[Vector((s * x, y, z)) for z in (-1.40, -1.25, -1.08)] for x, y in ((.752, .92), (.70, .60), (.70, .30))], 'cTrim', (-s, 0, .3))
        E = [(x, z) for x, z in ring[:half + 2] if z < -1.02 and x > .02]; sheet([[behind(s * x, z, h) for x, z in E] for h in (.040, .022, .004)] + [[Vector((s * x * .95, .90, z)) for x, z in E]], 'cTrim', lambda m: Vector((-m.x, .3, .4)))

    # ---- under the roof: sun shades, handles, lamp, mirror ----
    ry = lambda x, z: c.roof(z) + .034 * (1 - (abs(x) / .55) ** 2 if abs(x) < .55 else 0) - .02
    for s in (1, -1): add(box(.34, .013, .135, .006, 2), 'cLining', Tr(s * .30, ry(.30, .22) - .026, .215) @ Rot(.20, 'X')); add(tube([(s * .14, ry(.15, .27) - .036, .285), (s * .46, ry(.45, .27) - .036, .285)], .005, 6), 'cDark')
    flat('papers', .10, .055, Tr(sx - .06, ry(.30, .22) - .0335, .213) @ Rot(.20, 'X') @ Rot(pi, 'Y') @ Rot(pi / 2, 'X'))
    for s, z in ((-1, .02), (1, -.68), (-1, -.68)):
        yh = c.roof(z) - .052; x = wall(z, yh, .018); add(tube([(s * x, yh, z + .10), (s * (x - .030), yh - .016, z + .078), (s * (x - .034), yh - .020, z), (s * (x - .030), yh - .016, z - .078), (s * x, yh, z - .10)], .0085, 8), 'cTrim')
    add(box(.13, .018, .075, .007, 2), 'cTrim', Tr(0, ry(0, .06) - .006, .06)); add(box(.075, .008, .050, .003, 1), 'cWhite', Tr(0, ry(0, .06) - .017, .06))
    glass = lambda y: c.base[2][0].ray_cast(Vector((.001, y, 0)), Vector((0, 0, 1)))[0].z
    my = 1.318; mz = glass(my) - .085; g0 = glass(my + .062); add(lathe([(0, .016), (.006, .014), (.006, 0)], 14, 'z'), 'cDark', Tr(0, my + .062, g0 - .004) @ Rot(pi, 'Y')); add(tube([(0, my + .062, g0 - .008), (0, my + .040, mz + .03), (0, my, mz + .01)], .0075, 8), 'cDark'); add(egg(.245, .066, .040, 3.2, (24, 10)), 'cRubber', Tr(0, my, mz) @ Rot(.10, 'X')); buf.add_bm(egg(.228, .054, .010, 3.2, (24, 6)), 'body', 'Chrome', Tr(0, my - .001, mz - .0165) @ Rot(.10, 'X'))
    # what hangs from it swings a little: beads with a tassel, and a card that smells of thyme. The place where it hangs is the zero point
    c.hang = (0, my - .020, mz + .002); part = 'cabin_hang'; n = 33; L = []
    for k in range(n + 1): t = k / n; a = t * 2 * pi; L.append(Vector((.020 * sin(a) * (1 - .25 * cos(a)), -.085 + .085 * cos(a), .004 * sin(a * 2))))
    for k in range(1, n): bm_ = bmesh.new(); bmesh.ops.create_icosphere(bm_, subdivisions=1 if k % 11 else 2, radius=.0050 if k % 11 else .0060); add(bm_, 'cAmber' if k % 11 else 'cGold', Tr(*L[k]), part, smooth=80)
    add(lathe([(-.172, .0035), (-.186, .0050), (-.192, .0035)], 8, 'y'), 'cGold', None, part); 
    for k in range(9): a = k / 9 * 2 * pi; add(tube([(0, -.190, 0), (.0035 * cos(a), -.200, .0035 * sin(a)), (.006 * cos(a), -.236, .006 * sin(a))], .0014, 4), 'cRed', None, part)
    M = Tr(-.036, -.115, -.006) @ Rot(.25, 'Y') @ Rot(.05, 'Z'); add(tube([(-.004, 0, 0), M @ Vector((0, .034, 0))], .0009, 4), 'cWhite', None, part); flat('fresh', .055, .064, M @ BACK, part); flat('fresh', .055, .064, M @ Tr(0, 0, .0015), part)

    # ---- the wheel in his hands (its own zero point is its middle; it leans back later) ----
    n = 40; part = 'cabin_steer'; add(tube([(.188 * cos(k / n * 2 * pi), .188 * sin(k / n * 2 * pi), 0) for k in range(n)], .0150, 10, True), 'cRubber', None, part, smooth=80)
    def hub(p): return Vector((p.x * (1 - .18 * sm(0, -.06, p.y)), p.y, p.z))
    add(egg(.165, .130, .055, 3.2, (24, 12), hub), 'cDark', Tr(0, -.006, .012), part, smooth=70)
    for a, l in ((.10, .5), (pi - .10, .5), (-pi / 2 - .42, .5), (-pi / 2 + .42, .5)): add(box(.120, .034 if abs(a) < 1 or a > 2 else .026, .016, .007, 2), 'cDark', Rot(a, 'Z') @ Tr(.125, 0, .008), part)
    flat('star', .040, .040, Tr(0, .004, -.0168) @ BACK, part); buf.add_bm(lathe([(0, .0205), (-.002, .0225), (0, .0245)], 28, 'z'), 'steer', 'Chrome', Tr(0, .004, -.0158))
    for e in (-1, 1): add(box(.026, .015, .008, .003, 1), 'cRubber', Tr(e * .058, .012, -.008), part)
    st = Vector((sx, fl + sy + .29, sz + .43)); ax = Vector((0, -sin(math.radians(24)), cos(math.radians(24))))
    c.steer = tuple(st); c.seat = (sx, fl + sy, sz)
    add(tube([st + ax * .035, st + ax * .30], .036, 14), 'cDark'); add(tube([st + ax * .08, st + ax * .24], .050, 14), 'cDark')
    for e in (-1, 1): a = st + ax * .10; add(tube([a + Vector((e * .04, .01, 0)), a + Vector((e * .12, .022, -.006)), a + Vector((e * .175, .036, -.012))], .0070, 8), 'cRubber'); add(egg(.045, .017, .017, 2.5, (10, 6)), 'cRubber', Tr(*(a + Vector((e * .19, .039, -.013)))))
    k = st + ax * .16 + Vector((-.052, -.012, 0)); buf.add_bm(box(.030, .010, .002, .001, 1), 'body', 'Chrome', Tr(*(k + Vector((-.012, 0, 0))))); add(box(.012, .024, .006, .002, 1), 'cRubber', Tr(*(k + Vector((-.03, -.004, 0))))); buf.add_bm(tube([(k.x - .034, k.y - .016 - .011 * (1 - cos(t)), k.z + .011 * sin(t)) for t in np.linspace(0, 2 * pi, 13)[:-1]], .0012, 4, True), 'body', 'Chrome')

    # ---- outside: words on the doors and on the lamp of the roof ----
    x0, x1, h0, h1 = d['card']
    for s in (1, -1):
        U = np.linspace(x1 - .004, x0 + .004, 9) if s > 0 else np.linspace(x0 + .004, x1 - .004, 9)
        label('card', [[Vector((s * (c.surf_x(z, y) + .0032), y, z)) for z in U] for y in np.linspace(h1 - .004, h0 + .004, 6)], 'cabin_door' if s > 0 else 'cabin')
        label('strip', [[Vector((s * (c.surf_x(z, y) + .0045), y, z)) for z in U] for y in np.linspace(.522, .440, 7)], 'cabin_door' if s > 0 else 'cabin')
    z = d['sign']; y = c.roof(z) + .104
    for s in (1, -1): flat('sign' if s > 0 else 'sign2', .200, .076, Tr(0, y, z + s * .0475) @ Rot(0 if s > 0 else pi, 'Y') @ Rot(-.130, 'X'), lit=True)

# ---- the picture ----
def shader(name):
    a, b, kind = C[name]; m = bpy.data.materials[name]; nt = m.node_tree; N = nt.nodes; L = nt.links; out = N['Principled BSDF']; geo = N.new('ShaderNodeNewGeometry'); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*a, 1); mx.inputs[7].default_value = (*b, 1)
    def noise(scale, detail=3, rough=.6): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs[0]
    def do(op, p, q): n = N.new('ShaderNodeMath'); n.operation = op; [L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((p, q))]; return n.outputs[0]
    if kind == 'weave':
        s = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], s.inputs[0]); w = lambda v, k: do('SINE', do('MULTIPLY', v, k), 0); up = do('ADD', s.outputs[1], s.outputs[2])
        thread = do('MULTIPLY', w(s.outputs[0], 1100), w(up, 1100)); fleck = do('MULTIPLY', do('GREATER_THAN', noise(260, 1), .62), .35); f = do('ADD', do('ADD', do('MULTIPLY', thread, .28), do('MULTIPLY', noise(9), .5)), do('ADD', fleck, .05))
    elif kind == 'felt': f = do('ADD', do('MULTIPLY', noise(420, 2), .7), do('MULTIPLY', noise(7), .4))
    elif kind == 'grain': f = do('ADD', do('MULTIPLY', noise(330, 2), .75), do('MULTIPLY', noise(6), .35))
    else: f = noise(20)
    L.new(f, mx.inputs[0]); L.new(mx.outputs[2], out.inputs['Base Color']); return m

def dress(car, objs, others, quick=False):
    """objs: the inside pieces as Blender objects. Unfolds them, paints cloth, dirt and soft shadow into one picture, adds the written parts."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 16 if quick else 128
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('no GPU', e)
    img = bpy.data.images.new('inside', SIZE, SIZE, alpha=False, float_buffer=True); used = {m for o in objs for m in o.data.materials}
    for m in used:
        if m.name in C: shader(m.name)
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    for o in objs: o.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, area_weight=.5, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    h = 1 - TOP / SIZE - .003
    for o in objs:
        uv = o.data.uv_layers[0].data; a = np.empty(len(uv) * 2, 'f'); uv.foreach_get('uv', a); a[1::2] *= h; uv.foreach_set('uv', a)
    glass = [o for o in others if 'glass' in o.name]; [setattr(o, 'hide_render', True) for o in glass]; bk = s.render.bake; bk.margin = 5; get = lambda: np.array(img.pixels[:], 'f').reshape(SIZE, SIZE, 4)
    w = bpy.data.worlds.new('bake'); old = s.world; s.world = w; w.light_settings.distance = .32
    s.cycles.samples = 8; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}); col = get(); s.cycles.samples = 24 if quick else 160; bpy.ops.object.bake(type='AO'); ao = get()[:, :, :1]
    s.world = old; [setattr(o, 'hide_render', False) for o in glass]
    # the bake is linear light, the file is not
    to = lambda c_: np.where(c_ <= .0031308, c_ * 12.92, 1.055 * np.maximum(c_, 1e-6) ** (1 / 2.4) - .055)
    lab = bpy.data.images.load(os.path.join(HERE, 'taxi-labels.png'), check_existing=True); lab.colorspace_settings.name = 'Non-Color'; lp = np.array(lab.pixels[:], 'f').reshape(TOP, SIZE, 4)
    px = np.ones((SIZE, SIZE, 4), 'f'); px[:, :, :3] = to(np.clip(col[:, :, :3] * (.16 + .84 * np.clip(ao, 0, 1)), 0, 1)); px[SIZE - TOP:, :, :3] = lp[:, :, :3]
    fin = bpy.data.images.new('taxi-inside', SIZE, SIZE, alpha=False); fin.pixels.foreach_set(px.ravel()); fin.update(); fin.pack()
    M = []
    for nm, lit in (('Inside', 0), ('InsideLit', 1)):
        m = bpy.data.materials.get(nm) or bpy.data.materials.new(nm); m.use_nodes = True; m.use_backface_culling = True; b = m.node_tree.nodes['Principled BSDF']; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = fin; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .82
        if lit: m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .9
        M.append(m)
    for o in objs:
        me = o.data; me.materials.clear(); me.materials.append(M[0]); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    return M

def written(car, part, at, lit):
    """the pieces that carry a picture: places, triangles and where they are in the picture"""
    V, F, U = [], [], []
    for name, P, l in car.lab.get(part, []):
        if bool(l) != lit: continue
        x, y, w, h = LABEL[name]; x += 1.5; y += 1.5; w -= 3; h -= 3; n, m = len(P), len(P[0]); b = len(V)
        for i in range(n):
            for j in range(m): V.append(tuple(P[i][j] - Vector(at))); U.append(((x + w * j / (m - 1)) / SIZE, 1 - (y + h * i / (n - 1)) / SIZE))
        for i in range(n - 1):
            for j in range(m - 1): q = b + i * m + j; F += [(q, q + m, q + m + 1), (q, q + m + 1, q + 1)]
    return V, F, U
