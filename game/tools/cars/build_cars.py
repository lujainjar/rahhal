# Models every car of the game in Blender, without any logo or brand name.
# Run:  blender -b --factory-startup -P tools/cars/build_cars.py -- public/cars [only=saloon,suv] [blend=cars.blend] [shot=folder]
# Each car is made three times: <name>.glb is the one you drive (doors, wheels, seats are separate parts),
# <name>-mid.glb stands in the street, <name>-far.glb is for the distance.
# Metres, as in the game: x = left side of the car, y = up, z = forward. Blender itself gets (x, -z, y).
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import CARS
import taxi_inside

pi, sin, cos = math.pi, math.sin, math.cos
MATS = {  # name: colour, roughness, metal, extra
    'Paint': ((.62, .64, .66), .28, .35, 'coat'), 'PaintB': ((.02, .05, .16), .28, .3, 'coat'), 'Glass': ((.02, .03, .035), .04, 0, 'glass'),
    'Gap': ((.006, .006, .007), .8, 0, ''), 'Trim': ((.02, .02, .022), .55, 0, ''), 'Gloss': ((.008, .008, .01), .1, 0, ''), 'Rubber': ((.013, .013, .014), .85, 0, ''),
    'Chrome': ((.62, .64, .66), .16, 1, ''), 'Alloy': ((.38, .4, .42), .28, .9, ''), 'AlloyD': ((.035, .036, .04), .25, .8, ''), 'Steel': ((.16, .16, .17), .4, .9, ''),
    'LampBody': ((.12, .13, .14), .12, .8, ''), 'LampFront': ((.9, .94, 1), .15, 0, 'glow'), 'LampRear': ((.17, .004, .007), .15, 0, 'glow'), 'LampReverse': ((.75, .72, .7), .2, 0, ''), 'Amber': ((.75, .2, .01), .2, 0, ''),
    'Plate': ((.8, .8, .78), .4, 0, ''), 'Cabin': ((.045, .043, .042), .8, 0, ''), 'Badge': ((.75, .77, .78), .25, .9, ''), 'Name': ((.75, .77, .78), .25, .9, ''), 'Seat': ((.09, .083, .075), .75, 0, ''), 'Screen': ((.02, .05, .08), .1, 0, ''),
    'Sign': ((1., .54, .012), .4, 0, 'glow'), 'SirenR': ((.6, .01, .01), .15, 0, 'glow'), 'SirenB': ((.01, .04, .7), .15, 0, 'glow'), 'Green': ((.004, .044, .026), .35, 0, ''),
}
MATS.update(taxi_inside.materials())
MN = list(MATS)

def pchip(pts):
    """A smooth curve through points that never swings past them."""
    x = np.array([p[0] for p in pts], float); y = np.array([p[1] for p in pts], float)
    if len(x) == 1: return lambda v: y[0]
    h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    def f(v):
        if v <= x[0]: return float(y[0])
        if v >= x[-1]: return float(y[-1])
        i = int(np.searchsorted(x, v) - 1); t = (v - x[i]) / h[i]
        return float((2*t**3 - 3*t*t + 1)*y[i] + (t**3 - 2*t*t + t)*h[i]*m[i] + (3*t*t - 2*t**3)*y[i+1] + (t**3 - t*t)*h[i]*m[i+1])
    return f
lin = lambda pts: (lambda v: float(np.interp(v, [p[0] for p in pts], [p[1] for p in pts])))
mix = lambda a, b, t: a + (b - a) * t

class Buf:
    """Finished triangles: places, normals, material. Kept apart by part name (body, glass, door, wheel ...)."""
    def __init__(s): s.p = {}
    def tri(s, part, mat, P, N): s.p.setdefault(part, []).append((MN.index(mat), [tuple(q) for q in P], [tuple(q) for q in N]))
    def add_bm(s, bm, part, mat, M=None, smooth=40, mirror=False):
        """A small separate piece; edges sharper than `smooth` degrees stay sharp."""
        if M is not None: bm.transform(M)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)  # Blender turns very thin pieces inside out
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
        lim = cos(math.radians(smooth))
        for f in bm.faces:
            N = []
            for v in f.verts:
                n = Vector()
                for g in v.link_faces:
                    if g.normal.dot(f.normal) > lim: n += g.normal * g.calc_area()
                N.append((n if n.length > 1e-9 else f.normal).normalized())
            P = [v.co.copy() for v in f.verts]; m = mat(f) if callable(mat) else mat
            s.tri(part, m, P, N)
            if mirror: s.tri(part, m, [Vector((-q.x, q.y, q.z)) for q in reversed(P)], [Vector((-q.x, q.y, q.z)) for q in reversed(N)])
        bm.free()

def box(w, h, d, r=0, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, h, d, 1)))
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w * .49, h * .49, d * .49), segments=seg, profile=.5, affect='EDGES')
    return bm
def lathe(prof, seg, axis='x', closed=False):
    """prof: (along the axis, radius) points turned round the axis."""
    bm = bmesh.new(); R = []
    for a, r in prof: R.append([bm.verts.new((a, r * cos(k / seg * 2 * pi), r * sin(k / seg * 2 * pi))) for k in range(seg)] if r > 1e-6 else [bm.verts.new((a, 0, 0))] * seg)
    n = len(R)
    for i in range(n if closed else n - 1):
        for k in range(seg):
            q = [R[i][k], R[i][(k + 1) % seg], R[(i + 1) % n][(k + 1) % seg], R[(i + 1) % n][k]]; u = []
            for v in q:
                if v not in u: u.append(v)
            if len(u) > 2:
                try: bm.faces.new(u)
                except ValueError: pass
    if axis == 'z': bm.transform(Matrix.Rotation(-pi / 2, 4, 'Y'))
    if axis == 'y': bm.transform(Matrix.Rotation(pi / 2, 4, 'Z'))
    return bm
def tube(pts, r, seg=8, closed=False):
    bm = bmesh.new(); pts = [Vector(p) for p in pts]; n = len(pts); R = []
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n] - pts[i - 1]) if closed else pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t.normalize(); a = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); b = t.cross(a)
        R.append([bm.verts.new(p + (a * cos(k / seg * 2 * pi) + b * sin(k / seg * 2 * pi)) * r) for k in range(seg)])
    for i in range(n if closed else n - 1):
        for k in range(seg): bm.faces.new([R[i][k], R[i][(k + 1) % seg], R[(i + 1) % n][(k + 1) % seg], R[(i + 1) % n][k]])
    if not closed: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    return bm
Tr = lambda x, y, z: Matrix.Translation((x, y, z))
Rot = lambda a, ax: Matrix.Rotation(a, 4, ax)

class Car:
    def __init__(s, name, d, q):
        s.name, s.d, s.q, s.buf = name, d, q, Buf()
        for k in ('belt', 'deck', 'roof', 'sill'): setattr(s, k, pchip(d[k]))
        s.nose, s.tail, s.side, s.taper = pchip(d['nose']), pchip(d['tail']), pchip(d.get('side', [(0, 1)])), pchip(d.get('taper', [(-9, 1), (9, 1)]))
        s.base = {}; s.shell2() if 'sec' in d else s.shell()

    # ---- the smooth sheets ----
    def ring(s, W, zf, zr, cf, cr, nf, nr, na, ns, taper=True):
        """half of an outline seen from above, from the middle of the back round the side to the middle of the front"""
        P = []
        for i in range(na): t = i / na * pi / 2; P.append((W * sin(t) ** (2 / nr), zr + cr * (1 - cos(t) ** (2 / nr))))
        for i in range(ns + 1): P.append((W, mix(zr + cr, zf - cf, i / ns)))
        for i in range(na - 1, -1, -1): t = i / na * pi / 2; P.append((W * sin(t) ** (2 / nf), zf - cf * (1 - cos(t) ** (2 / nf))))
        return [(x * (s.taper(z) if taper else 1), z) for x, z in P]
    def press(s, v):
        c = s.d.get('crease', .74); return 0 if v <= c else -.011 * min(1, (v - c) / .025) * max(0, 1 - (v - c - .025) / .2)
    def body_ring(s, v, ins=0, na=None, ns=None):
        d = s.d
        if 'sec' in d: return s.ring2(v, ins, na, ns)
        na = na or [2, 5, 10][s.q]; ns = ns or [4, 8, 18][s.q]
        return s.ring(d['W'] * s.side(v) + s.press(v) - ins, d['zf'] + s.nose(v) - ins, d['zr'] - s.tail(v) + ins, d['cf'], d['cr'], d['nf'], d['nr'], na, ns)
    # ---- the newer, sculpted body: every part of the length has its own section, the wheels push the metal out ----
    def off(s, v, z):
        """how far the side leans in at height v (0 to 1) and place z"""
        d = s.d
        if not hasattr(s, '_sec'): s._lv = d['lv']; s._sec = [pchip([(z_, o[i]) for z_, o in d['sec']]) for i in range(len(s._lv))]; s._oc = {}
        k = round(z, 4); c = s._oc.get(k)
        if c is None: c = s._oc[k] = pchip([(l, g(z)) for l, g in zip(s._lv, s._sec)])
        return c(v)
    def flare(s, z, y):
        d = s.d; a = 0
        for i, zw in enumerate(d['wheels']):
            q = math.hypot(z - zw, y - d['R']) - d.get('Ra', d['R'] + .05); a += d['flare'][i] * math.exp(-(max(0, q) / d.get('flarew', .11)) ** 2)
        return a
    def ring2(s, v, ins=0, na=None, ns=None, sheet_q=None):
        d = s.d; k = s.q if sheet_q is None else sheet_q; na = na or [3, 7, 16][k]; zf, zr = d['zf'] + s.nose(v) - ins, d['zr'] - s.tail(v) + ins; cf, cr, nf, nr = d['cf'], d['cr'], d['nf'], d['nr']; P = []
        if not hasattr(s, '_wide'): s._wide = pchip(d['wide'])
        if ns: F = [i / ns for i in range(ns + 1)]
        else:
            L = d['zf'] - cf - d['zr'] - cr; n = [6, 26, 84][k]; F = {round(i / n, 5) for i in range(n + 1)}
            if k == 0: F |= {min(1, max(0, (zw + e - d['zr'] - cr) / L)) for zw in d['wheels'] for e in (-.42, 0, .42)}
            F = sorted(F)
        for i in range(na): t = i / na * pi / 2; P.append((sin(t) ** (2 / nr), zr + cr * (1 - cos(t) ** (2 / nr))))
        P += [(1, mix(zr + cr, zf - cf, q)) for q in F]
        for i in range(na - 1, -1, -1): t = i / na * pi / 2; P.append((sin(t) ** (2 / nf), zf - cf * (1 - cos(t) ** (2 / nf))))
        return [(max(0, e * (s._wide(z) - s.off(v, z) + s.flare(z, s.body_y(v, z)) - ins * d.get('rsx', 1))), z) for e, z in P]
    def top_y(s, u, z):
        """height of bonnet, boot and wing tops. u: 0 at the shoulder, 1 in the middle"""
        d = s.d; b = s.belt(z); z1, z0 = d['zf'] + s.nose(1) - d['rs'], d['zr'] - s.tail(1) + d['rs']  # at the very ends all lines meet in one point: no step there
        g = min(1, max(0, (z1 - z) / .42)); g = g * g * (3 - 2 * g); r = min(1, max(0, (z - z0) / .12)); r = r * r * (3 - 2 * r); y = b + (s.deck(z) - b) * g * r * (1 - (1 - u) ** d.get('crown', 2.6))
        for u0, w, h, z0, z1, e in d.get('ridges', []):  # a raised line: where, how wide, how high, from, to, how softly it ends
            k = min(1, max(0, (z - z0) / e)) * min(1, max(0, (z1 - z) / e)); y += g * r * h * k * k * (3 - 2 * k) * math.exp(-abs((u - u0) / w) ** 1.5)
        return y
    def rows_body(s, k):
        d = s.d; rs = d['rs']; rows = []; n = [4, 12, 34][k]; L = sorted({round(i / n, 4) for i in range(n + 1)} | {round(c + e, 4) for c in d.get('creases', []) for e in ([-.03, -.008, .008, .03] if k == 2 else [0] if k else [])})
        for v in L: rows.append([(x, s.body_y(v, z), z) for x, z in s.ring2(v, 0, sheet_q=k)])
        for a in [[45], [30, 60], [11, 22, 34, 45, 56, 68, 79]][k]:
            a = math.radians(a); rows.append([(x, s.belt(z) - rs + rs * sin(a), z) for x, z in s.ring2(1, rs * (1 - cos(a)), sheet_q=k)])
        top = s.ring2(1, rs, sheet_q=k)
        for i in range([3, 9, 22][k]): u = i / [2, 8, 21][k]; rows.append([(x * (1 - u), s.top_y(u, z), z) for x, z in top])
        return rows
    def rows_cab(s, k):
        d, c = s.d, s.d['cab']; rr = c['rr']; rh = c.get('rh', rr * 1.7); wt = pchip(c['shape']) if 'shape' in c else (lambda z: 1); fil = pchip(c.get('fil', [(-9, .03), (9, .03)])); bvh = s.base[1][0]; rows = []
        def cr_(v, ins=0):
            R = s.ring(mix(c['wb'], c['wt'], v) + c.get('bulge', .02) * sin(pi * v) - ins, mix(c['fb'], c['ft'], v) + c.get('bend', .02) * sin(pi * v) - ins, mix(c['rb'], c['rt'], v) - c.get('bendr', .02) * sin(pi * v) + ins, c['cf'], c['cr'], c['nf'], c['nr'], [4, 8, 18][k], [4, 12, 34][k], False)
            return [(x * wt(z), z) for x, z in R]
        def ground(x, z):
            h = bvh.ray_cast(Vector((max(x, 1e-4), 3, z)), Vector((0, -1, 0))); return h[0].y if h[0] else s.belt(z)
        hy = lambda v, z: mix(s.belt(z) - .02, s.roof(z) - rr, v)
        base = cr_(0); v2 = c.get('filv', .16); up = cr_(v2); out = []
        for i, (x, z) in enumerate(base):
            a = Vector(base[max(0, i - 1)]); b = Vector(base[min(len(base) - 1, i + 1)]); t = b - a; n = Vector((t.y, -t.x)); n = n.normalized() if n.length > 1e-9 else Vector((0, 1))
            if n.x * x + n.y * (z - (c['fb'] + c['rb']) / 2) < 0: n = -n
            r = fil(z); o = (max(0, x + n.x * r) if x > 1e-6 else 0, z + n.y * r); out.append(o)
        for t in [[0], [0, .5], [0, .12, .25, .4, .55, .7, .85]][k]:
            r = []
            for (ox, oz), (bx, bz), (ux, uz) in zip(out, base, up):
                A = Vector((ox, ground(ox, oz) - .002, oz)); B = Vector((bx, ground(bx, bz), bz)); C = Vector((ux, max(hy(v2, uz), B.y + .01), uz)); p = A * (1 - t) ** 2 + B * 2 * t * (1 - t) + C * t * t; r.append(tuple(p))
            rows.append(r)
        n = [1, 5, 14][k]
        for i in range(n + 1): v = mix(v2, 1, i / n); rows.append([(x, max(hy(v, z), ground(x, z) + .01 if i == 0 else 0), z) for x, z in cr_(v)])
        for a in [[60], [30, 60], [10, 20, 30, 40, 50, 60, 70, 80]][k]: a = math.radians(a); rows.append([(x, s.roof(z) - rr + rr * sin(a), z) for x, z in cr_(1, rh * (1 - cos(a)))])
        top = cr_(1, rh); m = [2, 5, 14][k]
        for i in range(m + 1): u = i / m; rows.append([(x * (1 - u), s.roof(z) + c.get('crown', .035) * (1 - (1 - u) ** 2) * min(1, .15 + x / .25), z) for x, z in top])
        return rows
    def outward(s, bm):
        bm.normal_update()
        for f in bm.faces:
            m = f.calc_center_median(); o = Vector((m.x + .01, (m.y - .62) * 1.2 + .01, m.z * .25))
            if f.normal.dot(o) < 0: f.normal_flip()
        bm.normal_update()
    def shell2(s):
        """the shine always comes from the finest sheet, also for the light models"""
        s.bm = bm = bmesh.new(); s.sid = bm.faces.layers.int.new('sheet'); s.tag = bm.faces.layers.int.new('tag'); s.keep = bm.faces.layers.int.new('keep')
        for sid in (1, 2) if s.d.get('cab') else (1,):
            make = s.rows_body if sid == 1 else s.rows_cab; keepbm, layers = s.bm, (s.sid, s.tag, s.keep); b = s.bm = bmesh.new(); s.sid = b.faces.layers.int.new('sheet')
            s.sheet(make(2), sid); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); s.outward(b); bmesh.ops.triangulate(b, faces=b.faces); s.bm = keepbm; s.sid, s.tag, s.keep = layers; b.normal_update(); b.verts.ensure_lookup_table(); b.faces.ensure_lookup_table()
            for v in b.verts:
                if abs(v.co.x) < 1e-5: n = v.normal.copy(); n.x = 0; v.normal = n.normalized() if n.length else Vector((0, 1, 0))
            s.base[sid] = (BVHTree.FromBMesh(b), [[v.co.copy() for v in f.verts] for f in b.faces], [[v.normal.copy() for v in f.verts] for f in b.faces]); b.free(); s.sheet(make(s.q), sid)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); s.outward(bm)
    def body_y(s, v, z): lo = s.sill(z); return lo + (s.belt(z) - s.d['rs'] - lo) * v
    def surf(s, dist, y, end):
        """the point `dist` metres round the body from the middle of the front (end=1) or the back (-1), at height y"""
        lo, hi = 0., 1.
        for _ in range(18):
            v = (lo + hi) / 2; R = s.body_ring(v, 0, 24, 24); R = R[::-1] if end > 0 else R; left = dist; p = R[0]
            for a, b in zip(R, R[1:]):
                l = math.hypot(b[0] - a[0], b[1] - a[1])
                if left <= l: p = (mix(a[0], b[0], left / l), mix(a[1], b[1], left / l)); break
                left -= l; p = b
            if s.body_y(v, p[1]) < y: lo = v
            else: hi = v
        return Vector((p[0], y, p[1]))
    def sheet(s, rows, sid):
        bm = s.bm; V = [[bm.verts.new(p) for p in r] for r in rows]
        for a, b in zip(V, V[1:]):
            for i in range(len(a) - 1):
                q = []
                for v in (a[i], a[i + 1], b[i + 1], b[i]):
                    if not any((v.co - w.co).length < 1e-6 for w in q): q.append(v)
                if len(q) > 2: f = bm.faces.new(q); f[s.sid] = sid; f.material_index = MN.index('Paint'); f.smooth = True
    def shell(s):
        d, q = s.d, s.q; s.bm = bm = bmesh.new(); s.sid = bm.faces.layers.int.new('sheet'); s.tag = bm.faces.layers.int.new('tag'); s.keep = bm.faces.layers.int.new('keep')
        lv = [[0, .5, 1], [0, .1, .28, .5, .74, .78, 1], [0, .04, .1, .18, .28, .4, .52, .62, .7, .74, .765, .82, .9, 1]][q]; rs = d['rs']
        rows = []
        for v in lv: rows.append([(x, s.body_y(v, z), z) for x, z in s.body_ring(v)])
        for a in [[], [35, 70], [20, 40, 60, 80]][q]:
            a = math.radians(a); R = s.body_ring(1, rs * (1 - cos(a))); rows.append([(x, s.belt(z) - rs + rs * sin(a), z) for x, z in R])
        top = [p for p in s.body_ring(1, rs * .85)]
        for u in [[0, 1], [0, .12, .35, .65, 1], [0, .06, .16, .32, .5, .7, .86, 1]][q]:
            rows.append([(x * (1 - u), s.belt(z) + max(0, s.deck(z) - s.belt(z)) * (1 - (1 - u) ** d.get('crown', 2.6)), z) for x, z in top])
        s.sheet(rows, 1)
        c = d.get('cab')
        if c:
            def cr_(v, ins=0): return s.ring(mix(c['wb'], c['wt'], v) + c.get('bulge', .02) * sin(pi * v) - ins, mix(c['fb'], c['ft'], v) + c.get('bend', .02) * sin(pi * v) - ins, mix(c['rb'], c['rt'], v) - c.get('bendr', .02) * sin(pi * v) + ins, c['cf'], c['cr'], c['nf'], c['nr'], [3, 5, 9][q], [3, 7, 12][q], False)
            rr = c['rr']; rows = []; hy = lambda v, z: mix(s.belt(z) - .06, s.roof(z) - rr, v)
            for v in [[0, 1], [0, .3, .65, 1], [0, .15, .3, .45, .6, .75, .88, 1]][q]: rows.append([(x, hy(v, z), z) for x, z in cr_(v)])
            for a in [[60], [30, 60], [15, 30, 45, 60, 75]][q]:
                a = math.radians(a); rows.append([(x, s.roof(z) - rr + rr * sin(a), z) for x, z in cr_(1, rr * (1 - cos(a)) * 1.6)])
            top = cr_(1, rr * 1.5)
            for u in [[0, 1], [0, .3, .65, 1], [0, .1, .25, .45, .7, 1]][q]: rows.append([(x * (1 - u), s.roof(z) + c.get('crown', .035) * (1 - (1 - u) ** 2), z) for x, z in top])
            s.sheet(rows, 2)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.normal_update()
        for f in bm.faces:  # outwards
            m = f.calc_center_median(); o = Vector((m.x + .01, (m.y - .62) * 1.2 + .01, m.z * .25))
            if f.normal.dot(o) < 0: f.normal_flip()
        bm.normal_update()
        for sid in (1, 2):
            b = bmesh.new(); ln = {}
            for f in bm.faces:
                if f[s.sid] == sid: b.faces.new([ln.get(v) or ln.setdefault(v, b.verts.new(v.co)) for v in f.verts])
            if not b.faces: continue
            bmesh.ops.triangulate(b, faces=b.faces); b.normal_update(); b.verts.ensure_lookup_table(); b.faces.ensure_lookup_table()
            for v in b.verts:  # the two halves meet at x = 0: no sideways lean there
                if abs(v.co.x) < 1e-5: n = v.normal.copy(); n.x = 0; v.normal = n.normalized() if n.length else Vector((0, 1, 0))
            s.base[sid] = (BVHTree.FromBMesh(b), [[v.co.copy() for v in f.verts] for f in b.faces], [[v.normal.copy() for v in f.verts] for f in b.faces]); b.free()
    def normal(s, sid, p):
        bvh, P, N = s.base[sid]; loc, _, i, _ = bvh.find_nearest(p); w = poly_3d_calc(P[i], loc); n = Vector()
        for a, k in zip(N[i], w): n += a * k
        return n.normalized()

    # ---- cutting shapes into the sheets, so every line is sharp and follows the body ----
    @staticmethod
    def frame(a):
        a = math.radians(a); return Vector((sin(a), 0, cos(a))), Vector((cos(a), 0, -sin(a))), Vector((0, 1, 0))
    TOP = (Vector((0, 1, 0)), Vector((1, 0, 0)), Vector((0, 0, 1)))
    def cut(s, fr, poly, sid=1, face=.15, keep=None, where=None):
        """poly: convex, in the plane looked at along fr[0]. Gives the faces inside."""
        d, U, V = fr; bm, tag = s.bm, s.tag; bm.normal_update()
        poly = hull(poly); T = 1; n = len(poly); cx, cy = sum(p[0] for p in poly) / n, sum(p[1] for p in poly) / n
        lo = (min(p[0] for p in poly), min(p[1] for p in poly)); hi = (max(p[0] for p in poly), max(p[1] for p in poly))
        def hit(f):
            if f[s.sid] != sid or f.normal.dot(d) < face or (keep is not None and f[s.keep] != keep) or (where and not where(f.calc_center_median())): return False
            us = [v.co.dot(U) for v in f.verts]; vs = [v.co.dot(V) for v in f.verts]
            return max(us) > lo[0] - 1e-5 and min(us) < hi[0] + 1e-5 and max(vs) > lo[1] - 1e-5 and min(vs) < hi[1] + 1e-5
        F = [f for f in bm.faces if hit(f)]
        for f in F: f[tag] = T
        for i in range(n):
            a, b = poly[i], poly[(i + 1) % n]; e = Vector((b[0] - a[0], b[1] - a[1]))
            if e.length < 1e-6: continue
            no2 = Vector((e.y, -e.x)).normalized()
            if (cx - a[0]) * no2.x + (cy - a[1]) * no2.y > 0: no2 = -no2
            no = U * no2.x + V * no2.y; co = U * a[0] + V * a[1]
            F = [f for f in bm.faces if f[tag] == T]
            if not F: return []
            g = set(F); [g.update(f.edges, f.verts) for f in F]
            bmesh.ops.bisect_plane(bm, geom=list(g), dist=1e-5, plane_co=co, plane_no=no)
            for f in bm.faces:
                if f[tag] == T and (f.calc_center_median() - co).dot(no) > 0: f[tag] = 0
        F = [f for f in bm.faces if f[tag] == T]
        for f in F: f[tag] = 0
        return F
    def paint(s, F, mat, keep=None):
        for f in F:
            f.material_index = MN.index(mat)
            if keep is not None: f[s.keep] = keep
        return F
    def sink(s, F, depth, axis, wall='Gap'):
        """push faces in (or out, depth < 0) and close the sides"""
        if not F or s.q == 0: return F
        bm = s.bm; r = bmesh.ops.extrude_face_region(bm, geom=F); G = r['geom']; new = [g for g in G if isinstance(g, bmesh.types.BMFace)]; vs = [g for g in G if isinstance(g, bmesh.types.BMVert)]
        ns = set(new); old = [f for f in F if f.is_valid and f not in ns]
        if old: bmesh.ops.delete(bm, geom=old, context='FACES_ONLY')
        for v in vs: v.co -= axis * depth
        for v in vs:
            for f in v.link_faces:
                if f not in ns: f.material_index = MN.index(wall); f.smooth = False
        return new
    def line(s, fr, poly, w=.006, sid=1, face=.3, keep=None, depth=.012, fill=None, where=None):
        """the gap round a door or lid. Returns what is inside it"""
        w *= [1, 2.0, 1.25][s.q]  # on the light models a thin line would break into dots
        F = s.cut(fr, grow(poly, w / 2), sid, face, where=where)
        k = s.nk = getattr(s, 'nk', 100) + 1
        for f in F: f[s.keep] = k
        I = s.cut(fr, grow(poly, -w / 2), sid, face, keep=k); si = set(I)
        for f in I: f[s.keep] = keep or 0
        R = [f for f in s.bm.faces if f[s.keep] == k and f not in si]
        s.paint(R, 'Gap', 0)
        if s.q == 2: s.sink(R, depth, fr[0])
        return I

    def thin(s):
        """drop points that a flat surface does not need; the shine still follows the first smooth sheet"""
        a = math.radians([20, 4.5 if 'sec' in s.d else 8.5, 1.8 if 'sec' in s.d else 2.6][s.q]); s.bm.normal_update()
        step = a * 3; way = (lambda f: tuple(math.floor(x / step + .37) for x in f.normal)) if 'sec' in s.d else (lambda f: 0)  # only faces that look the same way join, or a round corner becomes one big folded face
        E = [e for e in s.bm.edges if len(e.link_faces) == 2 and len({(f.material_index, f[s.sid], f[s.keep], f.smooth, way(f)) for f in e.link_faces}) == 1]; vs = {v for e in E for v in e.verts}
        vs = [v for v in vs if not v.is_boundary and len({(f.material_index, f[s.keep], f.smooth) for f in v.link_faces}) == 1 or len(v.link_edges) == 2]
        bmesh.ops.dissolve_limit(s.bm, angle_limit=a, use_dissolve_boundaries=False, verts=vs, edges=E, delimit={'MATERIAL'}); s.bm.normal_update()
    def finish(s, door_keep=7):
        """both halves, triangles, and the smooth normals of the untouched sheet"""
        bm = s.bm; bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update(); cache = {}
        for f in bm.faces:
            if f.calc_area() < 1e-9: continue
            sid = f[s.sid]; mat = MN[f.material_index]; P = [v.co.copy() for v in f.verts]
            if f.smooth:
                N = []
                for v in f.verts:
                    k = (v.index if v.index >= 0 else id(v), sid, round(v.co.x, 5), round(v.co.y, 5), round(v.co.z, 5))
                    if k not in cache: cache[k] = s.normal(sid, v.co)
                    N.append(cache[k] if cache[k].dot(f.normal) > .2 else f.normal.copy())
            else: N = [f.normal.copy()] * 3
            part = 'glass' if mat == 'Glass' and s.q == 2 else 'body'; dr = s.q == 2 and f[s.keep] in (door_keep, door_keep + 1)
            s.buf.tri(('door_' + part) if dr else part, mat, P, N)
            m = lambda L: [Vector((-a.x, a.y, a.z)) for a in reversed(L)]
            s.buf.tri(part, mat, m(P), m(N))
        bm.free()

def hull(p):
    p = sorted(set((round(a, 6), round(b, 6)) for a, b in p)); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); L = []; U = []
    for q in p:
        while len(L) > 1 and cr(L[-2], L[-1], q) <= 1e-12: L.pop()
        L.append(q)
    for q in reversed(p):
        while len(U) > 1 and cr(U[-2], U[-1], q) <= 1e-12: U.pop()
        U.append(q)
    return L[:-1] + U[:-1]
def grow(poly, w):
    """move every side of a convex shape outwards by w"""
    p = hull(poly); n = len(p); E = []
    for i in range(n):
        a, b = p[i], p[(i + 1) % n]; l = math.hypot(b[0] - a[0], b[1] - a[1]); nx, ny = (b[1] - a[1]) / l, -(b[0] - a[0]) / l; E.append((nx, ny, nx * a[0] + ny * a[1] + w))
    out = []
    for i in range(n):
        a, b = E[i - 1], E[i]; D = a[0] * b[1] - a[1] * b[0]
        if abs(D) > 1e-6: out.append(((a[2] * b[1] - b[2] * a[1]) / D, (a[0] * b[2] - b[0] * a[2]) / D))
    return out
def rounded(poly, r, n=4):
    p = hull(poly); out = []
    for i in range(len(p)):
        a, b, c = Vector(p[i - 1]), Vector(p[i]), Vector(p[(i + 1) % len(p)]); u, v = (a - b), (c - b); k = min(r, u.length * .45, v.length * .45); s, e = b + u.normalized() * k, b + v.normalized() * k
        for j in range(n + 1): t = j / n; q = s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t; out.append((q.x, q.y))
    return out
circle = lambda x, y, r, n=20, ry=None: [(x + r * cos(k / n * 2 * pi), y + (ry or r) * sin(k / n * 2 * pi)) for k in range(n)]
sd = lambda pts: [(-z, y) for z, y in pts]  # a side view (z, y) in the frame that looks from the left
SIDE = Car.frame(90)

SPORT = {  # spokes, half angle between a pair, width at the hub and at the rim, how deep the middle lies, colour, rim size
    'split': (5, .17, .035, .026, .52, 'AlloyD', .80), 'mesh': (10, .10, .02, .016, .38, 'AlloyD', .80), 'blade': (5, .15, .05, .03, .30, 'Alloy', .77), 'bright': (10, .075, .022, .017, .30, 'Alloy', .77), 'truck': (6, .13, .05, .04, .40, 'AlloyD', .66), 'cover': (7, 0, .115, .10, .16, 'Alloy', .74), 'solid': (5, 0, .12, .15, .2, 'Alloy', .76)}
def wheel2(buf, part, R, w, style, q, M):
    """low tyre, wide rim with a lip, thin spokes that dish inwards, brake disc"""
    n, half, w0, w1, dish, mat, rr = SPORT[style]; h = w / 2; r = R * rr; seg = [10, 28, 56][q]; add = lambda bm, m, sm=40, X=None: buf.add_bm(bm, part, m, M @ X if X else M.copy(), sm)
    if q == 0: add(lathe([(-h, R), (h, R), (h, r), (h * .7, r), (h * .7, 0)], seg), lambda f: 'Rubber' if max(math.hypot(*(M.inverted() @ v.co)[1:]) for v in f.verts) > r + .01 else mat); return
    side = [(-h * .84, r), (-h * .98, r + (R - r) * .4), (-h, r + (R - r) * .65), (-h * .93, R - .016), (-h * .78, R - .003), (-h * .4, R), (h * .4, R), (h * .78, R - .003), (h * .93, R - .016), (h, r + (R - r) * .65), (h * .98, r + (R - r) * .4), (h * .86, r)]
    add(lathe(side if q == 2 else [side[i] for i in (0, 2, 4, 7, 9, 11)], seg), 'Rubber', 50)
    if q == 2:
        for a in (-.6, -.2, .2, .6): add(lathe([(h * a - .005, R + .001), (h * a + .005, R + .001)], seg), 'Gap')
        if style == 'truck':
            for k in range(30):
                for e in (-1, 1): add(box(.05, .012, .035, .004, 1), 'Rubber', 40, Rot((k + e * .25) / 30 * 2 * pi, 'X') @ Tr(e * h * .82, R - .004, 0))
    lip = 'Alloy' if mat == 'Alloy' or style != 'truck' else mat
    add(lathe([(h * .87, r + .005), (h * .92, r + .001), (h * .92, r - .007), (h * .84, r - .013)], seg), lip, 35); add(lathe([(h * .84, r - .013), (h * .5, r - .022), (-h * .7, r - .03)], seg), mat, 35)
    add(lathe([(-h * .25, r - .02), (-h * .25, 0)], seg), 'Gap')
    if q == 2: add(lathe([(-h * .08, r * .80), (h * .02, r * .80), (h * .02, r * .34)], 40), 'Steel'); add(lathe([(h * .02, r * .36), (h * .12, r * .34), (h * .12, 0)], 28), 'Gap')
    hub = h * (.86 - dish); X = lambda t: mix(hub, h * .80, t ** 1.7); T = [[0, 1], [0, .5, 1], [0, .2, .4, .6, .8, 1]][q]
    for k in range(n):
        for e in ((-1, 1) if half else (0,)):
            bm = bmesh.new(); V = []
            for t in T:
                rad = mix(r * .14, r - .012, t); ang = e * half * (.45 + .55 * t); ww = mix(w0, w1, t) * r / .28; cy, cz = rad * cos(ang), rad * sin(ang); dx = mix(.045, .03, t); b = ww * .28
                V.append([bm.verts.new((X(t) + x_, cy - z_ * sin(ang), cz + z_ * cos(ang))) for x_, z_ in ((-dx, -ww / 2), (-b, -ww / 2), (0, -ww / 2 + b), (0, ww / 2 - b), (-b, ww / 2), (-dx, ww / 2))])
            for A, B in zip(V, V[1:]):
                for i in range(5): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
            add(bm, mat, 32, Rot(k / n * 2 * pi, 'X'))
    add(lathe([(hub - .05, r * .24), (hub - .004, r * .22), (hub + .004, r * .19), (hub + .004, r * .13), (hub - .006, r * .12), (hub - .006, 0)], [8, 14, 28][q]), mat, 35); add(lathe([(hub, r * .10), (hub + .008, r * .085), (hub + .008, 0)], [6, 10, 20][q]), 'Gloss', 35)
    if q == 2:
        for k in range(5): add(lathe([(hub, .011), (hub + .007, .010), (hub + .007, 0)], 6), 'Steel', 40, Rot((k + .5) / 5 * 2 * pi, 'X') @ Tr(0, r * .16, 0))
def egg(w, h, l, n=2.6, seg=(20, 12), shape=None):
    """a rounded shell; n: 2 = ball, higher = squarer"""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1)
    for v in bm.verts:
        p = v.co; k = (abs(p.x) ** n + abs(p.y) ** n + abs(p.z) ** n) ** (-1 / n); p *= k; p.x *= w / 2; p.y *= h / 2; p.z *= l / 2
        if shape: v.co = shape(p)
    return bm
def aero(c, buf, q):
    d = c.d; a = d.get('aero') or {}; mat = a.get('mat', 'Gloss')
    def strip(end, out, y, th, m):  # a lip that follows the lower edge
        R = c.ring2(0, 0); R = [p for p in R if (p[1] > d['wheels'][0] + d.get('Ra', .4) + .02 if end > 0 else p[1] < d['wheels'][1] - d.get('Ra', .4) - .02)]; R = R if end > 0 else R[::-1]
        bm = bmesh.new(); V = []; n = len(R); H = [(-x, z) for x, z in R[::-1]] ; R = R if end > 0 else R; full = R + H[1:] if abs(R[-1][0]) < 1e-6 else R + H
        for i, (x, z) in enumerate(full):
            A, B = Vector(full[max(0, i - 1)]), Vector(full[min(len(full) - 1, i + 1)]); t = (B - A).normalized(); nn = Vector((-t.y, t.x)); nn = nn if nn.dot(Vector((x, z - d['wheels'][0 if end > 0 else 1]))) > 0 else -nn; k = min(1, min(i, len(full) - 1 - i) / 4) * .7 + .3
            V.append([bm.verts.new((x + nn.x * o * (k if o > 0 else 1), y + e, z + nn.y * o * (k if o > 0 else 1))) for o, e in ((-.06, 0), (out, 0), (out + .004, th / 2), (out, th), (-.06, th + .01))])
        for A, B in zip(V, V[1:]):
            for i in range(4): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
        buf.add_bm(bm, 'body', m, None, 35)
    if a.get('split'): strip(1, a['split'], c.sill(d['zf']) - .012, .018, mat)
    if a.get('skirt'):
        z0, z1 = d['wheels'][1] + d['Ra'] + .03, d['wheels'][0] - d['Ra'] - .03; bm = bmesh.new(); V = []
        Z = list(np.linspace(z0, z1, 12 if q == 2 else 5)); pl = d.get('plain'); Z = [z0, z0 + .05] + Z[1:-1] + [z1 - .05, z1] if pl else Z
        for z in Z:
            x = c.surf_x(z, c.sill(z) + .05); y = c.sill(z); e = .045 if pl and z in (z0, z1) else 0; V.append([bm.verts.new(p) for p in ((x - .06, y - .02 + e * .6, z), (x + .022 - e, y - .015 + e * .6, z), (x + .03 - e, y + .004 + e * .5, z), (x + .016 - e, y + .03, z), (x - .02, y + .075, z))])
        for A, B in zip(V, V[1:]):
            for i in range(4): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
        buf.add_bm(bm, 'body', mat, None, 35, mirror=True)
    if a.get('wing') and q:
        z, y, x = a['wing']; bm = bmesh.new(); V = []; pr = [(.13, .0), (.10, .016), (.02, .026), (-.08, .034), (-.14, .05), (-.14, .042), (-.06, .012), (.04, -.004), (.11, -.006)]
        for t in np.linspace(-1, 1, 15 if q == 2 else 5): V.append([bm.verts.new((t * x, y + b - .03 * t * t, z + e)) for e, b in pr])
        for A, B in zip(V, V[1:]):
            for i in range(len(pr)): j = (i + 1) % len(pr); bm.faces.new([A[i], A[j], B[j], B[i]])
        bm.faces.new(V[0]); bm.faces.new(V[-1][::-1]); buf.add_bm(bm, 'body', a.get('wingmat', 'Gloss'), None, 35)
        for e in (-1, 1): buf.add_bm(box(.010, .085, .28, .004, 1), 'body', a.get('wingmat', 'Gloss'), Tr(e * (x + .004), y - .025, z - .01))
        for e in (-.42, .42):
            yb = c.base[1][0].ray_cast(Vector((abs(e), 3, z + .03)), Vector((0, -1, 0)))[0].y; buf.add_bm(box(.016, y - yb + .02, .13, .005, 1), 'body', a.get('wingmat', 'Gloss'), Tr(e, (y + yb) / 2 - .005, z + .02))
    if a.get('lip'):  # a small raised edge at the end of the boot
        z, w, h = a['lip']; bm = bmesh.new(); V = []
        for t in np.linspace(-1, 1, 21 if q == 2 else 7):
            x = t * w; zz = z + .10 * abs(t) ** 2.4; hit = c.base[1][0].ray_cast(Vector((abs(x), 3, zz)), Vector((0, -1, 0)))[0]; y = hit.y if hit else c.top_y(.5, zz); k = (1 - abs(t) ** 5) * h; V.append([bm.verts.new((x, y + b * k + g, zz + e)) for e, b, g in ((.13, 0, -.004), (.05, .35, 0), (-.02, 1, 0), (-.035, .9, 0), (-.03, 0, -.01))])
        for A, B in zip(V, V[1:]):
            for i in range(4): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
        buf.add_bm(bm, 'body', a.get('lipmat', 'Paint'), None, 40)
    for x, y, r in a.get('pipes', []) if q else []:
        z = d['zr'] + a.get('pipez', .03); buf.add_bm(lathe([(.12, r * .86), (-.01, r * .86), (-.015, r * .93), (-.01, r), (.12, r)], 24 if q == 2 else 9, 'z'), 'body', 'Chrome', Tr(x, y, z), 35, mirror=True); buf.add_bm(lathe([(.06, r * .87), (.06, 0)], 16 if q == 2 else 8, 'z'), 'body', 'Gap', Tr(x, y, z), 35, mirror=True)
def mirror2(c, buf, q):
    d = c.d; cb = d['cab']; z = d['mirror'][0]; y = c.belt(z) + d['mirror'][1]; g = d.get('mirrorsize', 1); x = c.surf_x(z, c.belt(z) - .12) - .02; sg = (22, 14) if q == 2 else (14, 8)
    for e in (1, -1):
        pt = 'door_body' if e == 1 and q == 2 else 'body'
        def shape(p): t = p.x / (.105 * g); return Vector((e * p.x, p.y * (1 - .16 * t), p.z * (1 - .18 * t) - .035 * t * g + (.02 if p.z > 0 else 0)))
        C = (e * (x + .115 * g), y + .055 * g, z - .01); bm = egg(.21 * g, .125 * g, .15 * g, 2.8, sg, shape); low = lambda f: max((v.co.y - C[1]) / (1 - .16 * e * (v.co.x - C[0]) / (.105 * g)) for v in f.verts) < -.022 * g
        buf.add_bm(bm, pt, lambda f: 'Gloss' if low(f) and not d.get('plain') else ('Paint' if d.get('mirrorpaint', 1) else 'Trim'), Tr(*C), 60)
        buf.add_bm(egg(.175 * g, .095 * g, .012, 3.4, sg), pt, 'Glass' if q < 2 else 'Chrome', Tr(C[0] + e * .003, C[1], C[2] - .07 * g) @ Rot(e * .17, 'Y'), 50)
        buf.add_bm(egg(.17 * g, .03, .07, 3, (10, 6)), pt, 'Gloss', Tr(e * (x + .03 * g), y - .002, z + .005) @ Rot(e * .28, 'Z'), 60)
def wheel(buf, part, R, w, style, q, M):
    if style in SPORT: return wheel2(buf, part, R, w, style, q, M)
    return wheel1(buf, part, R, w, style, q, M)
def wheel1(buf, part, R, w, style, q, M):
    """tyre, rim, spokes, disc. The outside looks along +x"""
    seg = [8, 16, 36][q]; r = R * d_rim(style); h = w / 2
    if q == 0: buf.add_bm(lathe([(-h, R), (h, R), (h, 0)], seg), part, 'Rubber', M.copy()); buf.add_bm(lathe([(h + .004, r * .9), (h + .006, 0)], 6), part, 'Steel' if style == 'steel' else 'Alloy', M); return
    prof = [(-h * .8, r), (-h, r + (R - r) * .45), (-h * .92, R - .02), (-h * .7, R - .004), (0, R), (h * .7, R - .004), (h * .92, R - .02), (h, r + (R - r) * .45), (h * .82, r)]
    buf.add_bm(lathe(prof if q == 2 else prof[::2], seg), part, 'Rubber', M.copy(), 50)
    if q == 2:
        for a in (-.45, 0, .45): buf.add_bm(lathe([(h * a - .004, R + .0012), (h * a + .004, R + .0012)], seg), part, 'Gap', M.copy())
    al = 'Steel' if style == 'steel' else 'Alloy'
    buf.add_bm(lathe([(h * .84, r + .004), (h * .9, r - .006), (h * .78, r - .02), (h * .1, r - .035), (-h * .7, r - .035)], seg), part, al, M.copy(), 35)
    buf.add_bm(lathe([(h * .05, r - .03), (h * .02, 0)], seg), part, 'Gap', M.copy())
    if q == 2: buf.add_bm(lathe([(h * .12, r * .72), (h * .2, r * .72), (h * .2, r * .3)], 28), part, 'Steel', M.copy())
    if style == 'steel': # a pressed steel wheel with its cover
        buf.add_bm(lathe([(h * .72, r - .02), (h * .66, r * .8), (h * .8, r * .66), (h * .84, r * .3), (h * .9, r * .22), (h * .92, 0)], seg), part, 'Alloy', M.copy(), 50)
        for k in range(10 if q == 2 else 0): a = k / 10 * 2 * pi; buf.add_bm(box(.012, .03, .05, .004), part, 'Gap', M @ Rot(a, 'X') @ Tr(h * .74, r * .74, 0))
        return
    n, wd, tw = {'five': (5, .075, 0), 'ten': (10, .034, 0), 'twin': (5, .04, .13), 'multi': (14, .024, 0), 'aero': (5, .13, 0), 'six': (6, .07, 0)}[style]
    for k in range(n):
        for t in ((-tw, tw) if tw else (0,)):
            bm = bmesh.new(); a = k / n * 2 * pi; V = []
            for rr, ww, x, th in ((r * .16, wd * .8, h * .74, .04), (r * .55, wd * .72, h * .7, .035), (r - .015, wd, h * .82, .03)):
                off = t * r * (rr / r) * .55
                V.append([bm.verts.new((x + dx, rr, off + ww / 2 * e)) for dx, e in ((-th, -1), (-.006, -1), (0, -.7), (0, .7), (-.006, 1), (-th, 1))])
            for A, B in zip(V, V[1:]):
                for i in range(5): bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
            buf.add_bm(bm, part, al, M @ Rot(a, 'X'), 45)
    buf.add_bm(lathe([(h * .4, r * .2), (h * .76, r * .2), (h * .8, r * .16), (h * .8, 0)], [8, 12, 20][q]), part, al, M.copy(), 40)
    buf.add_bm(lathe([(h * .81, r * .1), (h * .83, 0)], 12), part, 'Trim', M.copy())
    if q == 2:
        for k in range(5): a = (k + .5) / 5 * 2 * pi; buf.add_bm(lathe([(h * .8, .009), (h * .84, .009), (h * .84, 0)], 6), part, 'Steel', M @ Rot(a, 'X') @ Tr(0, r * .14, 0))
def d_rim(style): return .62 if style == 'steel' else .7 if style == 'six' else .74

def build(name, d, q, variant=None):
    c = Car(name, d, q); buf, W, cb = c.buf, d['W'], d.get('cab'); R = d['R']; Ra = d.get('Ra', R + .05); F0, B0 = Car.frame(0), Car.frame(180)
    fine = q > 0
    # black lower edge all round
    low = d.get('low', .3)
    for a in (0, 45, 90, 135, 180) if low > 0 else (): c.paint(c.cut(c.frame(a), [(-6, 0), (6, 0), (6, low), (-6, low)], 1, .3), d.get('lowmat', 'Trim'))
    # wheel arches
    for zw in d['wheels']:
        if fine and d.get('clad'):
            cl = d['clad']; A = c.cut(SIDE, circle(-zw, R, Ra + cl, [12, 20, 32][q]), 1, .3, where=lambda m: m.x > W * .5); c.paint(A, 'Trim'); A = c.sink(A, -.012, Vector((1, 0, 0)), 'Trim')
        elif fine and not d.get('plain'): A = c.cut(SIDE, circle(-zw, R, Ra + .02, [12, 20, 32][q]), 1, .3, where=lambda m: m.x > W * .5); A = c.sink(A, -.006, Vector((1, 0, 0)), 'Paint')
        ns = [8, 28, 48][q] if d.get('plain') else [8, 20, 32][q]
        A = c.cut(SIDE, circle(-zw, R, Ra, ns), 1, .1, where=lambda m: m.x > W * .5)
        if A: bmesh.ops.delete(c.bm, geom=A, context='FACES')
        A = c.cut(SIDE, circle(-zw, R, Ra - .002, ns), 1, -2, where=lambda m: m.x > W * .5)  # what looks down under the edge
        if A: bmesh.ops.delete(c.bm, geom=A, context='FACES')
        if fine:
            E = [e for e in c.bm.edges if e.is_boundary and all(abs(math.hypot(v.co.z - zw, v.co.y - R) - Ra) < .004 and v.co.x > .3 for v in e.verts)]
            if E:
                r = bmesh.ops.extrude_edge_only(c.bm, edges=E)
                for g in r['geom']:
                    if isinstance(g, bmesh.types.BMVert): g.co.x = W - .32
                    if isinstance(g, bmesh.types.BMFace): g.material_index = MN.index('Gap'); g.smooth = False; g[c.sid] = 1
        disc = lathe([(W - .32, Ra + .02), (W - .321, 0)], [6, 12, 24][q])
        if d.get('plain'): bmesh.ops.bisect_plane(disc, geom=disc.verts[:] + disc.edges[:] + disc.faces[:], plane_co=(0, max(c.sill(zw - Ra), c.sill(zw + Ra)) + .03 - R, 0), plane_no=(0, -1, 0), clear_outer=True)  # nothing hangs below the bumper
        buf.add_bm(disc, 'body', 'Gap', Tr(0, R, zw), mirror=True)
    # glass
    DR = 7
    if cb:
        fbz, ftz, rbz, rtz = cb['fb'], cb['ft'], cb['rb'], cb['rt']; rr = cb['rr']
        top = lambda z: c.roof(z) - rr * cb.get('head', .62); bot = lambda z: c.belt(z) + cb.get('waist', .025)
        def screen(fr, zb, zt, ins, sg):
            yb, yt = c.deck(zb) + cb.get('sb', .012), c.roof(zt) - rr * .3; wbm, wtm = cb['wb'] - ins, cb['wt'] - ins * .75
            P = rounded([(-wbm, yb), (wbm, yb), (wtm, yt), (-wtm, yt)], .07, 4 if fine else 1); lim = lambda m: sg * (m.z - (ftz + rtz) / 2) > 0
            if fine: c.paint(c.cut(fr, grow(P, .022), 2, .1, where=lim), 'Gloss')
            G = c.cut(fr, P, 2, .1, where=lim); c.paint(G, 'Glass'); return G
        screen(F0, fbz, ftz, cb.get('ap', .085), 1)
        if not cb.get('norear'): screen(B0, rbz, rtz, cb.get('cp', .13), -1)
        # the side windows, front to back, with black posts between them
        a0, a1 = cb['dlo_f']; b0, b1 = cb['dlo_r']; Z = np.linspace(b1, a1, 7); P = [(a0, bot(a0)), (b0, bot(b0))] + [(z, top(z)) for z in Z]; P += [(z, bot(z)) for z in np.linspace(b0, a0, 5)]; P = sd(P)
        P = rounded(P, cb.get('dlor', .05), 4 if fine else 1)
        c.paint(c.cut(SIDE, grow(P, .016), 2, .25), cb.get('frame', 'Gloss'))
        if q == 2 and cb.get('brightwork'): c.paint(c.cut(SIDE, grow(P, .008), 2, .25), 'Trim')
        posts = cb['posts']; edges = [9] + [e for p in posts for e in (p + .035, p - .035)] + [-9]; lean = cb.get('lean', .06)
        for i in range(0, len(edges), 2):
            zf, zb = edges[i], edges[i + 1]; y0, y1 = .8, 2.2; L = lambda z, y: z - lean * (y - 1.0) / .4 if abs(z) < 5 else z
            q0 = [(L(zf, y0), y0), (L(zf, y1), y1), (L(zb, y1), y1), (L(zb, y0), y0)]; w = clip(P, sd(q0))
            if len(w) > 2:
                w = rounded(grow(w, -.004), .018, 3 if fine else 1); G = c.cut(SIDE, w, 2, .25)
                if q == 2: G = c.sink(G, .006, Vector((1, 0, 0)), 'Gap')
                c.paint(G, 'Glass', DR if i == 0 else None)
    # doors, bonnet, boot
    doors = d.get('doors', [])
    if fine:
        for i, D in enumerate(doors):
            P = rounded(sd(D), .07, 4); I = c.line(SIDE, P, keep=DR + 1 if i == 0 else 0, face=.35)
            if q == 2 and i == 0 and cb: # the frame of its window belongs to the door
                z0, z1 = min(p[0] for p in D), max(p[0] for p in D)
                for f in c.bm.faces:
                    if f[c.sid] == 2:
                        m = f.calc_center_median(); l = z0 - lean * (m.y - 1.0) / .4 - .012; a = mix(cb['dlo_f'][0], cb['dlo_f'][1], min(1, max(0, (m.y - bot(m.z)) / max(.1, top(m.z) - bot(m.z))))) + .03
                        if MN[f.material_index] in ('Gloss', 'Trim', 'Gap', 'Chrome') and m.x > .35 and l < m.z < a and f.normal.x > .2 or f[c.keep] == DR: f[c.keep] = DR
            if d.get('plain') and q == 2 and i == 0:  # the shoulder under the window looks up, so the line above did not take it
                z0, z1 = -.262, max(p[0] for p in D)
                for f in c.cut(c.TOP, [(.45, z0), (1.2, z0), (1.2, z1), (.45, z1)], 1, .12, where=lambda m: m.y > c.belt(m.z) - .09): f[c.keep] = DR
                for f in c.cut(SIDE, [(-z1, .7), (-z0, .7), (-z0, 1.06), (-z1, 1.06)], 2, .1, where=lambda m: m.x > .45 and m.y < bot(m.z) + .02): f[c.keep] = DR
            if d.get('handle', 1) and q > 0:
                z = min(p[0] for p in D) + .16; y = c.belt(z) - d.get('hy', .13); x = [v for v in [c.surf_x(z, y)]][0]
                if d.get('handle') == 'flush': c.line(SIDE, rounded([(-z - .1, y - .013), (-z + .1, y - .013), (-z + .1, y + .013), (-z - .1, y + .013)], .012, 3), .004, face=.35, keep=DR + 1 if i == 0 else 0)
                else:
                    for side in (1, -1):
                        pt = 'door_body' if side == 1 and i == 0 and q == 2 else 'body'; m = 'Chrome' if d.get('handle') == 'chrome' else 'Paint'
                        buf.add_bm(box(.02, .026, .19, .01), pt, m, Tr(side * (x + .026), y, z)); buf.add_bm(box(.03, .02, .03, .006, 1), pt, 'Gap', Tr(side * (x + .008), y, z + .07)); buf.add_bm(box(.03, .02, .03, .006, 1), pt, 'Gap', Tr(side * (x + .008), y, z - .07))
        for lid in d.get('lids', []):
            if lid[0] == 'top':
                L = lid[1]; lo = min(p[1] for p in L)
                if 'sec' in d and cb and lo > 0: L = [(x, cb['fb'] - .16 if z == lo else z) for x, z in L]  # its back edge is out of sight under the windscreen
                c.line(c.TOP, rounded(L, .06, 4), .007, face=.3)
            else: c.line(F0 if lid[0] == 'front' else B0, rounded([(x, y) for x, y in lid[1]], lid[2] if len(lid) > 2 else .05, 4), .007, sid=lid[3] if len(lid) > 3 else 1, face=.2, where=(lambda m: m.y < c.belt(d['zr']) - .012) if 'sec' in d and lid[0] == 'back' and lid[1][-1][1] > c.belt(d['zr']) else None)
        if d.get('fuel'): z, y = d['fuel']; c.line(SIDE, rounded([(-z - .08, y - .08), (-z + .08, y - .08), (-z + .08, y + .08), (-z - .08, y + .08)], .05, 4), .004, face=.35)
        for y0, y1, z0, z1, m in d.get('strips', []): c.sink(c.paint(c.cut(SIDE, [(-z0, y0), (-z0, y1), (-z1, y1), (-z1, y0)], 1, .4), m), -.008, Vector((1, 0, 0)), m)
    # faces of the car: (distance round the body, height) points
    def face(end, pts, mat, a=0, depth=0, wall='Gap', r=.02, face_=.1, inner=None):
        fr = c.frame(a if end > 0 else 180 - a); P3 = [c.surf(max(0, s), y, end) * 1 for s, y in pts]; P = []
        for (s, y), p in zip(pts, P3):
            u = p.dot(fr[1])
            if s < 0: u = -Vector((-s * (1 if end > 0 else 1), 0, 0)).dot(fr[1])
            P.append((u, y))
        if a == 0 and any(s == 0 for s, y in pts): P += [(-u, y) for u, y in P]
        P = rounded(P, r, 3 if fine else 1) if r else P
        w = (lambda m: m.z > 0) if end > 0 else (lambda m: m.z < 0)
        G = c.paint(c.cut(fr, P, 1, face_, where=w), mat); G = c.sink(G, depth, fr[0], wall) if depth else G; return G, fr, P
    for f in d['faces']:
        if q < f.get('q', 1 if f.get('fine') else 0): continue
        G, fr, P = face(f['end'], f['p'], f['m'], f.get('a', 0), f.get('d', 0), f.get('w', 'Gap'), f.get('r', .02), f.get('f', .1))
        if fine and f.get('bars'):  # bars across an opening
            n, m, vert = f['bars']; ys = [p[1] for p in f['p']]; xs = [p[0] for p in f['p']]; y0, y1 = min(ys), max(ys); X = max(xs)
            if vert:
                for k in range(-n, n + 1):
                    x = k / (n + .5) * X * .97; p = c.surf(abs(x), (y0 + y1) / 2, f['end']); buf.add_bm(box(.014, (y1 - y0) * .94, .02, .004, 1), 'body', m, Tr(math.copysign(p.x, x), p.y, p.z - .012 * f['end']))
            else:
                for k in range(n):
                    y = mix(y0, y1, (k + .5) / n); lim = min(X, bar_half(f['p'], y)); pts = [c.surf(lim * .985 * t, y, f['end']) for t in np.linspace(0, 1, 7)]; pts = [Vector((-p.x, p.y, p.z)) for p in pts[:0:-1]] + pts
                    for p in pts: p.z -= .01 * f['end']
                    buf.add_bm(tube(pts, .007 if q == 2 else .008, 6 if q == 2 else 4), 'body', m)
        if fine and f.get('lens'):
            for s_, y, r in f['lens']:
                p = c.surf(s_, y, f['end']); D = Vector((p.x * .25, 0, 1 * f['end'])).normalized(); M = Tr(*(p + D * (-f.get('d', 0) + .002))) @ Vector((1, 0, 0)).rotation_difference(D).to_matrix().to_4x4()
                back = 0
                if d.get('plain'):  # the lamp slopes: turn the bulb with it and lift it, so its ring is whole
                    e = .012; n_ = (c.surf(s_ + e, y, f['end']) - c.surf(s_ - e, y, f['end'])).cross(c.surf(s_, y + e, f['end']) - c.surf(s_, y - e, f['end'])); n_ = n_ if n_.z * f['end'] > 0 else -n_; n_.normalize(); D = (n_ * .65 + D * .35).normalized(); lift = r * math.sqrt(max(0, 1 - D.dot(n_) ** 2)); back = -2 * lift - .012
                    M = Tr(*(p + n_ * (-f.get('d', 0) + .003) + D * lift)) @ Vector((1, 0, 0)).rotation_difference(D).to_matrix().to_4x4(); buf.add_bm(lathe([(back, r), (0, r)], 32 if q == 2 else 12), 'body', 'Chrome', M.copy(), mirror=True)
                buf.add_bm(lathe([(0, r), (.012, r * .96), (.012, r * .78)] + ([(.003, r * .77)] if d.get('plain') else []), (32 if d.get('plain') else 20) if q == 2 else 10), 'body', 'Chrome', M.copy(), mirror=True); buf.add_bm(lathe([(.006, r * .78), (.016, r * .5), (.02, 0)], (32 if d.get('plain') else 20) if q == 2 else 10), 'body', f.get('lm', 'LampFront'), M.copy(), 60, mirror=True)
    # number plates: white, empty
    for end, y in ((1, d['plate'][0]), (-1, d['plate'][1])):
        if q == 0: break
        p = c.surf(0, y, end); buf.add_bm(box(.54, .13, .012, .004, 1), 'body', 'Trim', Tr(0, y, p.z + .018 * end)); buf.add_bm(box(.515, .11, .006), 'body', 'Plate', Tr(0, y, p.z + .026 * end))
    # places for the logo of the maker and the name of the model. The game draws the pictures, see src/city/plates.js
    if fine:
        def stick(bm, mat, y, end, lift):
            a, b = c.surf(0, y - .03, end), c.surf(0, y + .03, end); p = c.surf(0, y, end); buf.add_bm(bm, 'body', mat, Tr(0, y, p.z + lift * end) @ Rot(math.atan2(b.z - a.z, b.y - a.y), 'X') @ Rot(0 if end > 0 else pi, 'Y'))
        low_ = d['plate'][1] + .065; top_ = d['deck'][0][1] - .05; R_ = .057; up = [f['p'] for f in d['faces'] if f['end'] == 1 and f['m'] == 'Gap' and f['p'][0][0] == 0 and max(p[1] for p in f['p']) > d['plate'][0] + .1]
        fy = d.get('badge') or ((min(p[1] for p in up[0]) + max(p[1] for p in up[0])) / 2 if up else c.belt(d['zf']) - .07)
        disc = lambda: lathe([(-.004, R_), (.006, R_), (.009, R_ * .94), (.009, 0)], [0, 14, 28][q], 'z')
        stick(disc(), 'Badge', fy, 1, .006)
        if getattr(d.get('extra'), '__name__', '') != 'spare':  # the spare wheel hangs there
            ry = min(low_ + .19, (low_ + top_) / 2 + .03); stick(disc(), 'Badge', ry, -1, .004)
            if ry - .085 > low_ + .02: stick(box(.24, .030, .012), 'Name', ry - .082, -1, 0 if q == 2 else .004)
    # mirrors, wipers, aerial, exhaust
    if 'sec' in d: aero(c, buf, q)
    if fine and cb and 'sec' in d: mirror2(c, buf, q)
    elif fine and cb:
        z = d['mirror'][0]; y = c.belt(z) + d['mirror'][1]; x = max(cb['wb'], c.surf_x(z, c.belt(z) - .08) - .06); big = d.get('mirrorsize', 1)
        for side in (1, -1):
            pt = 'door_body' if side == 1 and q == 2 else 'body'
            bm = box(.2 * big, .135 * big, .1, .05, 3 if q == 2 else 1); buf.add_bm(bm, pt, 'Paint' if d.get('mirrorpaint', 1) else 'Trim', Tr(side * (x + .14 * big), y + .03, z) @ Rot(side * .12, 'Y'))
            buf.add_bm(box(.17 * big, .105 * big, .006, .03, 2), pt, 'Glass' if q < 2 else 'Chrome', Tr(side * (x + .14 * big), y + .03, z - .052) @ Rot(side * .12, 'Y')); buf.add_bm(box(.12, .025, .05, .01, 1), pt, 'Trim', Tr(side * (x + .03), y - .025, z + .005))
    if q == 2 and cb:
        zb, zt = cb['fb'], cb['ft']
        for x0, x1 in ((-.62, -.02), (.02, .62)):
            pts = []
            for t in np.linspace(0, 1, 6):
                x = mix(x0, x1, t); hit = c.base[2][0].ray_cast(Vector((abs(x), c.deck(zb) + .03 + .05 * t, zb + 1.2)), Vector((0, 0, -1)))
                if hit[0]: pts.append((x, hit[0].y + .008, hit[0].z + .008))
            if len(pts) > 2: buf.add_bm(tube(pts, .006, 5), 'body', 'Trim')
    for x in (d.get('pipes') or []) if fine else []: buf.add_bm(lathe([(0, .02), (.1, .022), (.1, .03), (0, .03)], 14 if q == 2 else 7, 'z'), 'body', 'Steel', Tr(x, d.get('pipey', .27), d['zr'] + .07) @ Rot(pi if 0 else 0, 'Y'))
    if d.get('rails') and fine:
        z0, z1, x = d['rails']; pts = [(x, c.roof(z0) + .0, z0)] + [(x, c.roof(z) + (.045 if 'sec' in d else .065), z) for z in np.linspace(z0 + .1, z1 - .1, 6)] + [(x, c.roof(z1), z1)]; buf.add_bm(tube(pts, .016, 8 if q == 2 else 5), 'body', d.get('railmat', 'Alloy'), mirror=True)
    # floor
    zs = [d['zr'] + d['cr'] * .7] + sorted([w + e for w in d['wheels'] for e in (-Ra - .02, Ra + .02)]) + [d['zf'] - d['cf'] * .7]
    for i in range(len(zs) - 1):
        x = W - .33 if i % 2 else W - (.24 if i in (0, len(zs) - 2) else .1); z0, z1 = zs[i], zs[i + 1]
        if z1 > z0: buf.add_bm(box(2 * x, .05, z1 - z0), 'body', 'Gap', Tr(0, max(c.sill(z0), c.sill(z1)) + .03, (z0 + z1) / 2))
    if d.get('extra'): d['extra'](c, buf, q, globals())
    if variant: VAR[variant](c, d, buf, q)
    c.thin()
    if q == 2 and cb: taxi_inside.build(c, d, buf, globals()) if d.get('inside') else interior(c, d, buf)
    c.finish(DR)
    ww = d.get('ww', .215)
    for zw in d['wheels']:
        for side in (1, -1):
            M = Rot(pi, 'Y') if side < 0 else Matrix(); x = W - ww / 2 - d.get('tuck', .035)
            if q == 2:
                if zw == d['wheels'][0] and side == 1: wheel(buf, 'wheel', R, ww, d['rim'], q, Matrix())
            else: wheel(buf, 'body', R, ww, d['rim'], q, Tr(side * x, R, zw) @ M)
    c.wheel_x = W - ww / 2 - d.get('tuck', .035)
    return c
def bar_half(pts, y):
    """how wide an opening is at height y"""
    P = [(s, a) for s, a in pts if s > 0]; P.sort(key=lambda p: p[1])
    return float(np.interp(y, [p[1] for p in P], [p[0] for p in P]))
def clip(P, Q):
    """the part of P inside the convex shape Q"""
    P = hull(P); Q = hull(Q)
    for i in range(len(Q)):
        a, b = Q[i], Q[(i + 1) % len(Q)]; ins = lambda p: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); out = []
        for j in range(len(P)):
            p, q = P[j - 1], P[j]; u, v = ins(p), ins(q)
            if u * v < 0: t = u / (u - v); out.append((mix(p[0], q[0], t), mix(p[1], q[1], t)))
            if v >= 0: out.append(q)
        P = out
        if len(P) < 3: return []
    return hull(P)
def surf_x(s, z, y):
    h = s.base[1][0].ray_cast(Vector((3, y, z)), Vector((-1, 0, 0))); return h[0].x if h[0] else s.d['W']
Car.surf_x = surf_x

def s_ring(c, cb, ins): return c.ring(cb['wb'] - ins, cb['fb'] - ins, cb['rb'] + ins, cb['cf'], cb['cr'], cb['nf'], cb['nr'], 9, 12, False)
def interior(c, d, buf):
    cb = d['cab']; sx, sy, sz = d.get('seat', (.37, .30, .0)); W = cb['wb'] - .08; fl = c.sill(0) + .07; dash = cb['ft'] + d.get('dash', .38)
    # the body sheet goes on under the roof: dark there, and open above the seats and the wheel
    R = s_ring(c, cb, .045); lid = [(-.2, max(z for _, z in R)), (-.2, min(z for _, z in R))] + R; c.paint(c.cut(c.TOP, lid, 1, .3, where=lambda m: m.y > c.belt(m.z) - .1), 'Cabin')
    z1 = dash + .12; z0 = (sz - 1.12) if d.get('rear', 1) else sz - .45; z0 = max(z0, min(z for _, z in R) + .02); hole = [(x, min(z1, max(z0, z))) for x, z in lid]
    A = c.cut(c.TOP, hole, 1, .3, where=lambda m: m.y > c.belt(m.z) - .1); bmesh.ops.delete(c.bm, geom=A, context='FACES') if A else None
    buf.add_bm(box(2 * W, .03, 2.3), 'body', 'Cabin', Tr(0, fl, sz - .1))
    buf.add_bm(box(2 * W - .04, .24, .42, .07, 3), 'body', 'Cabin', Tr(0, c.belt(dash) - .13, dash)); buf.add_bm(box(.3, .17, .03, .012, 2), 'body', 'Screen', Tr(0, c.belt(dash) + .0, dash - .225) @ Rot(.2, 'X')); buf.add_bm(box(.26, .4, .3, .05, 2), 'body', 'Cabin', Tr(0, fl + .25, dash - .1))
    buf.add_bm(box(.22, .22, 1.0, .05, 2), 'body', 'Cabin', Tr(0, fl + .13, sz + .05))
    rows = [(sz, (sx, -sx), .5)] + ([(sz - .86, (0,), 2 * W - .1)] if d.get('rear', 1) else [])
    for z, X, w in rows:
        for x in X:
            buf.add_bm(box(w, .16, .5, .06, 3), 'body', 'Seat', Tr(x, fl + sy - .08, z + .05) @ Rot(-.1, 'X')); buf.add_bm(box(w, .58, .15, .06, 3), 'body', 'Seat', Tr(x, fl + sy + .24, z - .24) @ Rot(-.24, 'X'))
            for h in ((x,) if w < 1 else (-sx, sx) if d.get('heads', 1) else ()): buf.add_bm(box(.26, .17, .09, .04, 3), 'body', 'Seat', Tr(h, fl + sy + .61, z - .33) @ Rot(-.18, 'X'))
    M = Tr(sx, 0, 0); n = 24; pts = [(.185 * cos(k / n * 2 * pi), .185 * sin(k / n * 2 * pi), 0) for k in range(n)]
    buf.add_bm(tube(pts, .014, 8, True), 'steer', 'Trim'); buf.add_bm(box(.15, .11, .04, .025, 2), 'steer', 'Trim'); [buf.add_bm(box(.13, .03, .015, .006, 1), 'steer', 'Trim', Rot(a, 'Z') @ Tr(.11, 0, 0)) for a in (0, pi, -pi / 2)]
    c.steer = (sx, fl + sy + .29, sz + .43); c.seat = (sx, fl + sy, sz)
    # the inside of the driver's door
    D = d['doors'][0]; z0, z1 = min(p[0] for p in D), max(p[0] for p in D); y0, y1 = min(p[1] for p in D), c.belt((z0 + z1) / 2) - .04
    tk = .09 if 'sec' in d else 0
    buf.add_bm(box(.05, y1 - y0 - .06, z1 - z0 - .1, .02, 2), 'door_body', 'Cabin', Tr(d['W'] - .13 - tk, (y0 + y1) / 2, (z0 + z1) / 2)); buf.add_bm(box(.07, .05, .45, .02, 2), 'door_body', 'Seat', Tr(d['W'] - .17 - tk, y1 - .22, (z0 + z1) / 2 - .05))
    buf.add_bm(box(.05, y1 - y0 - .06, z1 - z0 - .1, .02, 2), 'body', 'Cabin', Tr(-d['W'] + .13 + tk, (y0 + y1) / 2, (z0 + z1) / 2))
    # lining: the roof and posts seen from inside
    for f in [f for f in c.bm.faces if f[c.sid] == 2 and MN[f.material_index] != 'Glass']:
        P = [v.co - f.normal * .018 for v in f.verts]; V = [Vector(p) for p in reversed(P)]; n = -f.normal
        for i in range(1, len(V) - 1):
            t = [V[0], V[i], V[i + 1]]; buf.tri('body', 'Seat', t, [n] * 3); buf.tri('body', 'Seat', [Vector((-p.x, p.y, p.z)) for p in reversed(t)], [Vector((-n.x, n.y, n.z))] * 3)

d_span = lambda d: (d['wheels'][1] + d.get('Ra', d['R'] + .05) + .02 + d.get('clad', 0), d['wheels'][0] - d.get('Ra', d['R'] + .05) - .02 - d.get('clad', 0))
def v_taxi(c, d, buf, q):
    """green bumpers and lower edge, a small lit sign on the roof, a green card on the front doors"""
    z = d.get('sign', -.35); y = c.roof(z) + .034; y1 = d['green']
    end = lambda m: m.z > d['wheels'][0] + .1 or m.z < d['wheels'][1] - .1
    for a in (0, 45, 90, 135, 180): c.paint([f for f in c.cut(c.frame(a), [(-6, 0), (6, 0), (6, y1), (-6, y1)], 1, .25, where=end) if MN[f.material_index] == 'Paint'], 'Green')
    c.paint([f for f in c.cut(SIDE, [(-6, 0), (6, 0), (6, .285), (-6, .285)], 1, .1) if MN[f.material_index] == 'Paint'], 'Green')
    buf.add_bm(box(.28, .018, .125, .008, 1), 'body', 'Trim', Tr(0, y + .004, z))
    bm = box(.255, .115, .105, .028, 3 if q == 2 else 1)
    for v in bm.verts: k = 1 - .28 * (v.co.y / .115 + .5); v.co.z *= k; v.co.x *= 1 - .14 * (v.co.y / .115 + .5)
    buf.add_bm(bm, 'body', 'Sign', Tr(0, y + .070, z))
    x0, x1, h0, h1 = d['card'] = (.15, .485, .625, .865)
    if q: c.paint([f for f in c.cut(SIDE, rounded([(-x0, h0), (-x1, h0), (-x1, h1), (-x0, h1)], .03, 4), 1, .5) if MN[f.material_index] == 'Paint'], 'Green')
def v_police(c, d, buf, q):
    z = d.get('sign', -.3); y = c.roof(z) + .035
    buf.add_bm(box(1.14, .035, .2, .012, 1), 'body', 'Trim', Tr(0, y + .035, z))
    for s, m in ((1, 'SirenB'), (-1, 'SirenR')): buf.add_bm(box(.44, .085, .24, .03, 2 if q else 1), 'body', m, Tr(s * .34, y + .09, z))
    buf.add_bm(box(.22, .07, .22, .02, 1), 'body', 'Alloy', Tr(0, y + .085, z))
    for x in (-.45, .45): buf.add_bm(box(.05, .06, .1, .01, 1), 'body', 'Trim', Tr(x, y + .005, z))
    y1 = c.belt(0) - .2
    c.paint([f for f in c.cut(SIDE, [(-e, y_) for e in d_span(d) for y_ in (.3, y1)], 1, .45) if MN[f.material_index] == 'Paint'], 'PaintB')
VAR = {'taxi': v_taxi, 'police': v_police}

# ---- into Blender ----
def materials():
    for n, (c, r, m, x) in MATS.items():
        a = bpy.data.materials.new(n); a.use_nodes = True; b = a.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; a.diffuse_color = (*c, 1); a.use_backface_culling = True
        if x == 'coat': b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .04
        if x == 'glow': b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = .5
        if x == 'glass': b.inputs['Alpha'].default_value = .82; a.surface_render_method = 'BLENDED'
G2B = lambda p: (p[0], -p[2], p[1])
def to_object(name, tris, at=(0, 0, 0)):
    used = sorted(set(t[0] for t in tris)); slot = {m: i for i, m in enumerate(used)}; key = {}; V = []; F = []; N = []; MI = []
    for m, P, Q in tris:
        f = []; A = (Vector(P[1]) - Vector(P[0])).cross(Vector(P[2]) - Vector(P[0])).length; own = len(F) if A / max(1e-9, max((Vector(P[i]) - Vector(P[i - 1])).length for i in range(3))) < 3e-4 else -1  # a needle gets corners of its own, or it spoils the shine of its neighbours
        for p, u in zip(P, Q):
            k = (round(p[0], 5), round(p[1], 5), round(p[2], 5), round(u[0], 2), round(u[1], 2), round(u[2], 2), m, own)
            if k not in key: key[k] = len(V); V.append(G2B((p[0] - at[0], p[1] - at[1], p[2] - at[2])))
            f.append(key[k])
        if len(set(f)) < 3: continue
        F.append(f); MI.append(slot[m]); N += [G2B(n) for n in Q]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    for m in used: me.materials.append(bpy.data.materials[MN[m]])
    me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', [True] * len(F))
    if len(me.polygons) != len(F): print('WARNING faces lost', name)
    me.normals_split_custom_set(N); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = G2B(at); return o
def dressed(car, root, obs, hinge):
    """the inside of the taxi: pieces with one picture, all named cabin..."""
    by = {o.name.split('.')[0]: o for o in obs}; new = []; b = car.buf.p; bone = bpy.data.objects.new('hang', None); bpy.context.collection.objects.link(bone); bone.parent = root; bone.location = G2B(car.hang); new.append(bone)
    where = {'cabin': (root, (0, 0, 0)), 'cabin_door': (by['door'], hinge), 'cabin_steer': (by['steer'], (0, 0, 0)), 'cabin_hang': (bone, (0, 0, 0))}; made = {}
    for k, (par, at) in where.items(): o = to_object(k, b[k], at); o.location = (0, 0, 0); o.parent = par; made[k] = o; new.append(o)
    bpy.context.view_layer.update(); M = taxi_inside.dress(car, list(made.values()), obs, 'QUICK' in os.environ)
    for k, (par, at) in where.items():
        for lit in (False, True):
            V, F, U = taxi_inside.written(car, k, at, lit)
            if not F: continue
            me = bpy.data.meshes.new(k); me.from_pydata([G2B(v) for v in V], [], F); uv = me.uv_layers.new(name='UVMap'); me.materials.append(M[lit]); me.polygons.foreach_set('use_smooth', [True] * len(F))
            for l in me.loops: uv.data[l.index].uv = U[l.vertex_index]
            o = bpy.data.objects.new(k + ('_lit' if lit else '_words'), me); bpy.context.collection.objects.link(o); o.parent = par; new.append(o)
    print('inside', {k: len(b[k]) for k in where}, {MN[m]: sum(1 for t in b['cabin'] if t[0] == m) for m in {t[0] for t in b['cabin']}}); return new
def export(car, path):
    b = car.buf.p; d = car.d; root = bpy.data.objects.new(os.path.basename(path)[:-4], None); bpy.context.collection.objects.link(root); obs = [root]; n = 0
    def put(name, tris, at=(0, 0, 0), par=root):
        o = to_object(name, tris, at); o.parent = par; obs.append(o); return o
    body = put('body', b['body'])
    if 'glass' in b: put('glass', b['glass'])
    if car.q == 2:
        D = d['doors'][0]; hinge = (d['W'] - .06, .6, max(p[0] for p in D) - .01)
        if 'door_body' in b:
            o = put('door', b['door_body'], hinge)
            if 'door_glass' in b: g = put('door_glass', b['door_glass'], hinge, o); g.location = (0, 0, 0)
        if 'steer' in b: o = put('steer', b['steer']); o.location = G2B(car.steer); o.rotation_euler = (math.radians(24), 0, 0)
        w = None
        for i, zw in enumerate(d['wheels']):
            for j, side in enumerate((1, -1)):
                if w is None: w = o = put('wheel_' + 'FR'[i] + 'LR'[j], b['wheel'])
                else: o = bpy.data.objects.new('wheel_' + 'FR'[i] + 'LR'[j], w.data); bpy.context.collection.objects.link(o); o.parent = root; obs.append(o)
                o.location = G2B((side * car.wheel_x, d['R'], zw)); o.rotation_euler = (0, 0, pi if side < 0 else 0)
        if d.get('inside'): obs += dressed(car, root, obs, hinge)
        root['seat'] = list(car.seat); root['hinge'] = list(hinge)
    root['size'] = [2 * d['W'], max(c_[1] for c_ in d['roof']) if d.get('cab') else 1.5, d['zf'] - d['zr']]; root['wheels'] = list(d['wheels']); root['R'] = d['R']
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_extras=True, export_texcoords=bool(car.q == 2 and d.get('inside')), export_image_format='WEBP', export_image_quality=86, export_animations=False, export_apply=False, export_materials='EXPORT', export_meshopt_compression_enable=True)
    t = sum(len(v) * (4 if k == 'wheel' else 1) for k, v in b.items()); print({k: len(v) for k, v in b.items()}, {MN[m]: sum(1 for v in b.values() for t_ in v if t_[0] == m) for m in range(len(MN))}) if 'V' in os.environ else None; print(f'{os.path.basename(path):24} {t:6} triangles {os.path.getsize(path) // 1024:5} KB', flush=True); return obs

def main():
    av = sys.argv[sys.argv.index('--') + 1:]; out = os.path.abspath(av[0]); op = dict(a.split('=', 1) for a in av[1:]); os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); materials(); only = op.get('only', '').split(',') if op.get('only') else None; hero = []
    for name, base, var in CARS['make']:
        if only and name not in only: continue
        for q, suf in ((2, ''), (1, '-mid'), (0, '-far')):
            if 'q' in op and str(q) not in op['q']: continue
            obs = export(build(name, CARS[base], q, var), os.path.join(out, name + suf + '.glb'))
            if q == 2: hero.append((name, obs))
            else:
                if op.get('shotq') == str(q): hero.append((name, obs))
                else: [bpy.data.objects.remove(o) for o in obs]
    for i, (n, obs) in enumerate(hero): obs[0].location = ((i % 5) * 3.2, (i // 5) * 7, 0)
    if op.get('blend'): bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(op['blend']), compress=True)
    if op.get('shot'): import preview; preview.shoot(hero, os.path.abspath(op['shot']))
main()
