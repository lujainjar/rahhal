# The two buses of Amman, modelled in Blender: the fast bus (12 m) and the city bus (9.27 m), outside and inside.
# Sizes and shapes follow the makers' numbers and photos; paint, marks and letters are our own (paint.html). No logos.
# Run:  python -W ignore build_buses.py <paint folder with brt.png, city.png> <out folder> [brt|city] [quick]
# Axes: the game's. x to the left of the driver, y up from the street, z to the front, metres. Names: see BUS-MODEL.md
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
PAINT, OUT = map(os.path.abspath, sys.argv[1:3]); ONLY = [a for a in sys.argv[3:] if a in ('brt', 'city')]; QUICK = 'quick' in sys.argv
os.makedirs(OUT, exist_ok=True); PI = math.pi; TS = 2048
S = bpy.context.scene
WHITE = (1000 / TS, 1 - 1950 / TS)
def lin(h): h = h.lstrip('#'); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
BLACK, RUBBER, GREY, DARK, LIGHT, CEIL = '#101216', '#17181a', '#8e959b', '#3a3f46', '#c6cbce', '#eef0ef'
SEAT, SEATD, YEL, STEEL, RED = '#7f868d', '#3d4248', '#f2bd0c', '#b9bec2', '#cf2030'
PAINTED, MATT, LAMP, GLASS = 0, 1, 2, 3          # materials
HH = 24

class Kit:
    """collects pieces; each piece is a mesh in the game's axes with a colour, a material and sheet coordinates"""
    def __init__(s): s.v, s.f, s.uv, s.col, s.mat, s.sm = [], [], [], [], [], []; s.lite = None      # lite: a second kit that gets only the big pieces, plain
    def bm(s, b, col, mat=MATT, smooth=False, uv=None):
        c = lin(col) if isinstance(col, str) else col; n = len(s.v); b.verts.index_update()
        s.v += [tuple(v.co) for v in b.verts]
        for f in b.faces:
            s.f.append([n + v.index for v in f.verts]); s.mat.append(mat); s.sm.append(smooth)
            s.uv.append([uv(v.co) if uv else WHITE for v in f.verts]); s.col.append([(1, 1, 1) if uv else c] * len(f.verts))
        b.free()
    def box(s, x0, x1, y0, y1, z0, z1, col, bev=.008, mat=MATT, seg=1, turn=None, smooth=False, skip=None):
        d = sorted((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)))
        if s.lite and (d[2] > .3 and d[1] > .085 or d[2] > .8): s.lite.box(x0, x1, y0, y1, z0, z1, col, 0, PAINTED if mat == PAINTED else MATT, turn=turn, skip=skip)
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
        for v in b.verts: v.co = c + Vector((v.co.x * abs(x1 - x0), v.co.y * abs(y1 - y0), v.co.z * abs(z1 - z0)))
        if bev: bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, .45 * min(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))), segments=seg, affect='EDGES', profile=.5)
        if turn: bmesh.ops.rotate(b, verts=b.verts, cent=turn[2] if len(turn) > 2 else c, matrix=Matrix.Rotation(turn[1], 3, turn[0]))
        if skip: b.normal_update(); bmesh.ops.delete(b, geom=[f for f in b.faces if skip(f.calc_center_median(), f.normal)], context='FACES')
        s.bm(b, col, mat, smooth)
    def tube(s, pts, r, col, n=8, mat=MATT, caps=True):
        if s.lite and r > .0135 and sum((Vector(p) - Vector(q)).length for p, q in zip(pts, pts[1:])) > (.4 if r > .02 else .8): s.lite.tube(pts, r, col, 4, caps=False)
        b = bmesh.new(); R = []; pts = [Vector(p) for p in pts]
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); up = Vector((0, 0, 1)) if abs(d.z) < .8 else Vector((1, 0, 0)); u = d.cross(up).normalized(); w = d.cross(u)
            R.append([b.verts.new(p + (u * math.cos(2 * PI * k / n) + w * math.sin(2 * PI * k / n)) * r) for k in range(n)])
        for p, q in zip(R, R[1:]):
            for k in range(n): b.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]))
        if caps: b.faces.new(R[0][::-1]); b.faces.new(R[-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces); s.bm(b, col, mat, True)
    def lathe(s, prof, n, at, col, mat=MATT, a0=0, a1=2 * PI, inward=False, smooth=True, both=False):
        """turned round the x axis; prof: [x, radius]"""
        if s.lite: s.lite.lathe(prof, n // 2, at, col, mat, a0, a1, inward, smooth, both)
        b = bmesh.new(); full = a1 - a0 > 6.28; R = [[b.verts.new((at[0] + x, at[1] + math.cos(a0 + (a1 - a0) * k / n) * r, at[2] + math.sin(a0 + (a1 - a0) * k / n) * r)) for k in range(n if full else n + 1)] for x, r in prof]
        for p, q in zip(R, R[1:]):
            for k in range(n):
                a, d = k, (k + 1) % len(p); vs = [p[a], p[d], q[d], q[a]]
                b.faces.new(vs)
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
        if full: bmesh.ops.recalc_face_normals(b, faces=b.faces)
        b.normal_update()
        if inward:
            for f in b.faces:
                m = f.calc_center_median() - Vector((f.calc_center_median().x, at[1], at[2]))
                if f.normal.dot(m) > 0: f.normal_flip()
        if both: b2 = b.copy(); bmesh.ops.reverse_faces(b2, faces=b2.faces); s.bm(b2, col, mat, smooth)
        s.bm(b, col, mat, smooth)
    def card(s, p, u, v, rect, mat=MATT):
        """a flat picture from the sheet: corner p (bottom left), u to the right, v up; rect = x, y, w, h in pixels"""
        p, u, v = Vector(p), Vector(u), Vector(v); x, y, w, h = rect; q = [p, p + u, p + u + v, p + v]
        n = len(s.v); s.v += [tuple(a) for a in q]; s.f.append([n, n + 1, n + 2, n + 3]); s.mat.append(mat); s.sm.append(False); s.col.append([(1, 1, 1)] * 4)
        s.uv.append([(x / TS, 1 - (y + h) / TS), ((x + w) / TS, 1 - (y + h) / TS), ((x + w) / TS, 1 - y / TS), (x / TS, 1 - y / TS)])
    def sheet(s, rows, col, mat=MATT, thick=0):
        """a smooth curved shell through rows of points"""
        b = bmesh.new(); R = [[b.verts.new(p) for p in r] for r in rows]
        for p, q in zip(R, R[1:]):
            for k in range(len(p) - 1): b.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
        b.normal_update()
        if thick: bmesh.ops.solidify(b, geom=b.faces[:], thickness=thick); bmesh.ops.recalc_face_normals(b, faces=b.faces)
        s.bm(b, col, mat, True)
    def mesh(s, name, mats, sharp=.82):
        me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in s.v], [], s.f)      # Blender: z up, front to -y
        for m in mats: me.materials.append(m)
        used = me.uv_layers.new(name='UVMap'); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        used.data.foreach_set('uv', [c for f in s.uv for t in f for c in t]); ca.data.foreach_set('color', [c for f in s.col for t in f for c in (*t, 1.0)[:4]])
        me.polygons.foreach_set('material_index', s.mat); me.polygons.foreach_set('use_smooth', s.sm); me.validate(); me.set_sharp_from_angle(angle=sharp)
        o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
    def tris(s): return sum(len(f) - 2 for f in s.f)

def bevbox(x0, x1, y0, y1, z0, z1, axis, r, seg=3):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
    for v in b.verts: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
    if r: bmesh.ops.bevel(b, geom=[e for e in b.edges if abs((e.verts[0].co - e.verts[1].co).normalized()[axis]) > .9], offset=r, segments=seg, affect='EDGES', profile=.5)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); return b
def cyl(x0, x1, y, z, r, n=36):
    b = bmesh.new(); A = [[b.verts.new((x, y + math.cos(2 * PI * k / n) * r, z + math.sin(2 * PI * k / n) * r)) for k in range(n)] for x in (x0, x1)]
    for k in range(n): b.faces.new((A[0][k], A[0][(k + 1) % n], A[1][(k + 1) % n], A[1][k]))
    b.faces.new(A[0]); b.faces.new(A[1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return b
def obj(b, name='t'): me = bpy.data.meshes.new(name); b.to_mesh(me); b.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def join(bs):
    b = bmesh.new()
    for q in bs: me = bpy.data.meshes.new('q'); q.to_mesh(me); q.free(); b.from_mesh(me); bpy.data.meshes.remove(me)
    return b
def boolean(o, cut, op):
    m = o.modifiers.new('b', 'BOOLEAN'); m.object = cut; m.operation = op; m.solver = 'EXACT'; m.use_self = True
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def bm_of(o): b = bmesh.new(); b.from_mesh(o.data); return b

def build(kind):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    B = kind == 'brt'; L = 12.0 if B else 9.27; H = L / 2; W = 1.275 if B else 1.175; WI = W - .07
    AX = (3.3, -2.6) if B else (2.05, -2.35); DOORS = (4.95, .35) if B else (3.35, -.3); WR = .48; WX = W - .175; ARCH = .565
    PAINTC = '#8d1a36' if B else '#f4f5f4'; FL = .38; POD = .64; CY = 2.62; ZR = -H + .36
    # ---------- the shell: rings of the ground plan, one above the other
    def ring(y, inset=0, fr=0, bk=0, dw=0):
        """half plan from the middle of the back over the left side to the middle of the front, then mirrored"""
        w = W - inset - dw; f, r = H - inset - fr, -H + inset + bk; cf, cr = .30, .17; bow = .05; P = []
        P += [(x * (w - cr), r + .02 * x * x) for x in (0, .35, .7, 1)]
        P += [(w - cr + math.sin(a) * cr, r + .02 + cr - math.cos(a) * cr) for a in (PI / 2 * k / 6 for k in range(1, 7))]
        P += [(w, z) for z in (-H * .6, -H * .3, 0, H * .3, H * .6)]
        P += [(w - cf + math.cos(a) * cf, f - bow - cf + math.sin(a) * cf) for a in (PI / 2 * k / 8 for k in range(0, 8))]
        P += [(x * (w - cf), f - bow * x * x) for x in (1, .75, .5, .25, 0)]
        return [(x, y, z) for x, z in P] + [(-x, y, z) for x, z in P[-2:0:-1]]
    rake = lambda y: (.055 * max(0, (.62 - y) / .34) ** 2 + (.08 if B else .07) * max(0, (y - 1.0) / 1.9) ** 1.7)
    lean = lambda y: .028 * max(0, (y - 1.26) / 1.6) ** 1.5
    def loft(rows, step=1):
        b = bmesh.new(); R = [[b.verts.new(p) for p in r] for r in rows]
        for p, q in zip(R, R[1:]):
            for k in range(len(p)): b.faces.new((p[k], q[k], q[(k + 1) % len(p)], p[(k + 1) % len(p)]))
        b.faces.new(R[0]); b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return b
    TOP = [(2.8, 0), (2.86, .012), (2.91, .04), (2.95, .09), (2.975, .16), (2.99, .27)]
    ys = (.28, .34, .42, .62, 1.0, 1.26, 1.7, 2.1, 2.45)
    outer = lambda ins=0: loft([ring(y, ins, rake(y), .012 * y, lean(y)) for y in ys] + [ring(y, ins + e, rake(y), .012 * y, lean(y)) for y, e in TOP])
    sh = obj(outer(), 'shell'); b = bm_of(sh); T_OUT = BVHTree.FromBMesh(b); b.free()
    inn = lambda y, ins: [(max(-WI + ins, min(WI - ins, x)), y, max(ZR, min(H - .1 - rake(y) - ins * .3, z))) for x, y, z in ring(y, .07, rake(y) + .02)]
    io = obj(loft([inn(FL, 0), inn(1.26, 0), inn(2.36, 0), inn(2.45, .05), inn(2.56, .2), inn(CY, .34)]), 'inner'); b = bm_of(io); T_IN = BVHTree.FromBMesh(b); b.free()
    # openings: windows, windscreen, doors, back window
    win = []; WB, WT = 1.27, 2.47; far = 9
    zl = [(4.42, 5.42), (3.02, 4.30), (1.62, 2.90), (.22, 1.50), (-1.18, .10), (-2.58, -1.30), (-3.98, -2.70)] if B else [(3.0, 3.98), (1.72, 2.88), (.44, 1.60), (-.84, .32), (-2.12, -.96), (-3.4, -2.24)]
    zr = [(2.62, 4.18), (1.12, 2.50), (-1.75, -.42), (-3.15, -1.87)] + [(-4.05, -3.27)] if B else [(1.52, 2.60), (.46, 1.40), (-2.12, -1.06), (-3.4, -2.24)]
    glassy = [bevbox(.6, 2, WB, WT, a, c, 0, .05) for a, c in zl] + [bevbox(-2, -.6, WB, WT, a, c, 0, .05) for a, c in zr]
    ws = bevbox(-W + .1, W - .1, 1.0 if B else 1.04, 2.40, H - .55, H + 1, 2, .09, 4); glassy.append(ws)
    glassy.append(bevbox(-.84, -.06, 1.74, 2.44, -H - 1, ZR + .1, 2, .06) if B else bevbox(-.84, .84, 1.84, 2.46, -H - 1, ZR + .1, 2, .06))
    gl = obj(join(glassy), 'cutglass')
    doors = obj(join([bevbox(-2, -.8, FL, 2.36, z - .62, z + .62, 0, 0) for z in DOORS]), 'cutdoors')
    wells = obj(join([cyl(*(sorted((s * (W - .56), s * 2))), WR, z, ARCH) for z in AX for s in (1, -1)]), 'cutwells')
    # glass: the skin of the shell inside the openings
    skin = obj(outer(.004), 'skin'); boolean(skin, obj(outer(.012), 'skin2'), 'DIFFERENCE'); boolean(skin, gl, 'INTERSECT')
    b = bm_of(skin); b.normal_update(); q = obj(outer(.004)); qb = bm_of(q); T = BVHTree.FromBMesh(qb); qb.free()
    bad = [f for f in b.faces if (lambda h: h[3] is None or h[3] > .002 or h[1].dot(f.normal) < .5)(T.find_nearest(f.calc_center_median()))]
    bmesh.ops.delete(b, geom=bad, context='FACES'); G = Kit(); G.bm(b, (1, 1, 1), GLASS, True)
    boolean(sh, io, 'DIFFERENCE'); boolean(sh, gl, 'DIFFERENCE'); boolean(sh, doors, 'DIFFERENCE'); boolean(sh, wells, 'DIFFERENCE')
    b = bm_of(sh); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.normal_update()
    K = Kit(); MK = Kit(); parts = {}
    def place(f):
        c = f.calc_center_median(); n = f.normal; h = T_OUT.find_nearest(c); g = T_IN.find_nearest(c)
        if h[3] is not None and h[3] < .006 and abs(h[1].dot(n)) > .6:
            if n.y < -.6: return 'under'
            if n.y > .55 or c.y > 2.9: return 'roof'
            return ('left' if n.x > 0 else 'right') if abs(n.x) > abs(n.z) else 'front' if n.z > 0 else 'back'
        if g[3] is not None and g[3] < .02 and abs(g[1].dot(n)) > .55: return 'floor' if n.y > .6 else 'ceil' if c.y > 2.36 else 'rear' if c.z < ZR + .02 else 'wall'
        return 'edge'
    for f in b.faces: parts.setdefault(place(f), []).append([v.co.copy() for v in f.verts])
    b.free()
    side = lambda v, y0, r: ((4 + (v.z + H if r else H - v.z) * 165) / TS, 1 - (y0 + 4 + (3.1 - v.y) * 165) / TS)
    UV = dict(left=lambda v: side(v, 0, 0), right=lambda v: side(v, 520, 1), front=lambda v: ((329 + v.x * 250) / TS, 1 - (1044 + (3.1 - v.y) * 250) / TS), back=lambda v: ((993 - v.x * 250) / TS, 1 - (1044 + (3.1 - v.y) * 250) / TS))
    COL = dict(under='#1c1e21', roof='#eceeee', floor='#59616a', ceil=CEIL, rear='#565c63', wall=LIGHT, edge=BLACK)
    for k, fs in parts.items():
        b = bmesh.new()
        for vs in fs:
            try: b.faces.new([b.verts.new(v) for v in vs])
            except ValueError: pass
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
        MK.bm(b.copy(), COL.get(k, '#ffffff'), PAINTED if k in UV or k in ('roof', 'edge') else MATT, k not in ('edge',), UV.get(k))
        if k in ('floor', 'ceil', 'wall'):
            for a in np.arange(-H + .5, H, .5): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, a), plane_no=(0, 0, 1))
        if k == 'floor':
            for a in (-.75, -.3, .3, .75): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(a, 0, 0), plane_no=(1, 0, 0))
        b.normal_update(); fl = lambda v: ((1340 + ((v.x + 1.3) / 2.6) * 250) / TS, 1 - (1044 + (v.z / 2.6 % 1) * 250) / TS)
        K.bm(b, COL.get(k, '#ffffff'), PAINTED if k in UV or k in ('roof', 'edge') else MATT, k not in ('edge',), UV.get(k))
    MARK = {}; PANES = []; K.lite = MK
    def spot(name, x, y, z, turn=0): MARK[name] = (x, y, z, turn)
    X = lambda s, a, c: (min(s * a, s * c), max(s * a, s * c))
    # ---------- outside
    for z in AX:
        for s in (1, -1):
            K.lathe([(0, .02), (0, ARCH - .002), (s * .54, ARCH - .002)], 20, (s * (W - .545), WR, z), '#1b1c1e', a0=-1.95, a1=1.95, both=True)
            pr = [(-.03, ARCH + .035), (.012, ARCH + .035), (.016, ARCH + .02), (.016, ARCH + .002), (-.03, ARCH - .004)]
            K.lathe([(s * a, r) for a, r in pr], 28, (s * W, WR, z), BLACK, a0=-1.92, a1=1.92, both=True)
            K.box(*X(s, .4 * W, W - .53), .3, .66, z - .1, z + .1, '#15161a', .02)                                   # axle
    K.box(-.9, .9, 2.985, 3.04, -H + .5, -H + 2.1, '#dfe2e2', .02)
    if B:
        K.box(-.86, .86, 2.98, 3.16, -.9, 2.3, '#e9ebeb', .06, PAINTED, 3)                                          # cooler on the roof
        for k in range(12): K.box(-.6, .6, 3.158, 3.166, -.55 + k * .1, -.5 + k * .1, '#4a4f54', 0)
        for s in (1, -1): K.box(*X(s, .86, 1.0), 2.96, 3.07, -5.2, 4.6, '#e4e7e7', .03, PAINTED, 2)
    else:
        K.box(-.8, .8, 2.98, 3.146, -.6, 1.7, '#f0f2f2', .055, PAINTED, 3)
        for k in range(9): K.box(-.55, .55, 3.144, 3.152, -.25 + k * .1, -.2 + k * .1, '#4a4f54', 0)
    for z in (H * .62, -H * .62): K.box(-.38, .38, 2.985, 3.05, z - .3, z + .3, '#dadddd', .03)                     # hatches
    zf = lambda y: H - rake(y)
    # plates for the letters
    K.box(-.93, .93, 2.475, 2.775, zf(2.7) - .1, zf(2.5) + .002, BLACK, .03, PAINTED, 3, smooth=True); spot('sign_front', 0, 2.625, zf(2.5) + .006)
    sz = 1.9 if B else 1.5; sx = W - lean(2.66); K.box(-sx - .006, -sx + .02, 2.55, 2.77, sz - .7, sz + .7, BLACK, .003, PAINTED); spot('sign_side', -sx - .009, 2.66, sz, -PI / 2)
    zb = -H + .012 * 2.66; K.box(-.66, .66, 2.55, 2.76, zb - .012, zb + .04, BLACK, .004, PAINTED); spot('sign_back', 0, 2.655, zb - .015, PI)
    # wipers
    for s in (1, -1):
        y0 = 1.03 if B else 1.05; K.tube([(s * .12 + .25, y0, zf(y0) + .012), (s * .3 + .1, y0 + .28, zf(y0 + .28) + .03), (s * .42 - .1, y0 + .72, zf(y0 + .72) + .035)], .009, BLACK, 5)
        K.box(s * .42 - .115, s * .42 - .09, y0 + .22, y0 + 1.05, zf(1.6) + .012, zf(1.6) + .034, BLACK, .004, turn=('X', -.085))
    # mirrors: big black ones on arms, hanging in front of the corners
    for s in (1, -1):
        x, z = s * (W - .1), H - .3; K.tube([(x, 2.5, z), (x + s * .1, 2.58, z + .2), (x + s * .19, 2.52, z + .42), (x + s * .2, 2.36, z + .46)], .022, BLACK, 7)
        K.box(x + s * .2 - .115, x + s * .2 + .115, 1.93, 2.38, z + .39, z + .52, BLACK, .045, PAINTED, 3, smooth=True); K.box(x + s * .2 - .092, x + s * .2 + .092, 1.98, 2.33, z + .383, z + .392, '#aebcc6', 0, PAINTED)
    # clear covers over the lamps are part of the glass; small round lamps at the back get domes
    lx, ly = (1.13, (1.22, 1.06, .92, .8)) if B else (1.02, (1.06, .93, .8))
    for s in (1, -1):
        for i, y in enumerate(ly):
            c = '#ff9a26' if i == 0 else '#e9ecee' if B and i == 3 else '#c8121b'; h = T_OUT.ray_cast(Vector((s * lx, y, -H - 1)), Vector((0, 0, 1)))[0]; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=10, v_segments=6, radius=.05)
            for v in b.verts: v.co = Vector((h.x + v.co.x, h.y + v.co.y, h.z + .004 + v.co.z * .36))
            K.bm(b, c, PAINTED, True)
    K.box(-W + .12, W - .12, .27, .37, -H - .015, -H + .1, BLACK, .02, PAINTED)
    # rubber lines between the panes and the sliding top windows
    for s, zz in ((1, zl), (-1, zr)):
        for i, (a, c) in enumerate(zz):
            xx = s * (W - lean(2.1) - .018)
            if i and c - a > .9: K.box(xx - .012, xx + .012, 2.09, 2.115, a, c, BLACK, 0); K.box(xx - .012, xx + .012, 2.1, WT, (a + c) / 2 - .012, (a + c) / 2 + .012, BLACK, 0)
    # ---------- inside
    I0 = WI - .004
    K.box(-.98, .98, .37, FL + .004, ZR, H - .7, '#59616a', 0)
    def cardfloor(x0, x1, z0, z1, y):
        n = max(1, round((z1 - z0) / .9))
        for k in range(n): a = z0 + (z1 - z0) * k / n; c = z0 + (z1 - z0) * (k + 1) / n; K.card((x0, y, c), (x1 - x0, 0, 0), (0, 0, a - c), (1340, 1044, 250, 250))
    cardfloor(-.7, .7, ZR + .02, H - .75, FL + .006)
    # raised floor at the back on both sides, wheel boxes
    PF = {1: -1.62 if B else -1.35, -1: -1.62 if B else -1.95}; ZB = -4.95 if B else -3.72
    for s in (1, -1):
        K.box(*X(s, .27, I0), FL, POD, ZR, PF[s], '#525a63', .012); K.box(*X(s, .262, .29), POD - .03, POD + .006, ZR, PF[s] + .004, YEL, .003); K.box(*X(s, .27, I0), POD - .03, POD + .006, PF[s] - .02, PF[s] + .008, YEL, .003)
        for z in AX: K.box(*X(s, W - .60, I0), FL, WR + ARCH + .035, z - ARCH - .035, z + ARCH + .035, '#a9afb4', .05, seg=3, skip=lambda c, n, s=s: n.x * s > .5 and abs(c.x) > I0 - .06)
        K.tube([(s * (I0 - .05), 1.2, AX[0] + .5), (s * (I0 - .05), 1.2, AX[0] - .5)], .016, YEL, 8)
    K.box(-.27, .27, FL, POD, ZR, ZB, '#525a63', .01); K.box(-.27, .27, POD - .03, POD + .006, ZB - .02, ZB + .006, YEL, .003)
    K.box(-.27, .27, FL, (FL + POD) / 2, ZB, ZB + .3, '#525a63', .01); K.box(-.27, .27, (FL + POD) / 2 - .02, (FL + POD) / 2 + .004, ZB + .28, ZB + .305, YEL, .003)
    # ceiling: two rows of light, slotted air strips, hatch
    for s in (1, -1):
        K.box(*X(s, .5, .64), CY - .018, CY + .01, ZR + .4, H - 1.5, '#ffffff', .004, LAMP)
        K.box(*X(s, .47, .50), CY - .024, CY + .01, ZR + .38, H - 1.48, '#c5cacc', .003); K.box(*X(s, .64, .67), CY - .024, CY + .01, ZR + .38, H - 1.48, '#c5cacc', .003)
        z = ZR + .4
        while z < H - 2.2: K.card((s * .30 + .07, CY - .003, z), (-.14, 0, 0), (0, 0, 1.0), (1466, 1310, 130, 140)); z += 1.12
        K.box(*X(s, WI - .05, WI - .012), 2.38, 2.44, ZR, H - 1.2, '#b4babd', .01)
        K.tube([(s * (I0 - .035), 1.215, ZR + .4), (s * (I0 - .035), 1.215, AX[1] + .62)], .014, YEL, 6)
    for z in ((H * .5, -H * .5) if B else (-H * .45,)): K.box(-.24, .24, CY - .03, CY + .01, z - .3, z + .3, '#d7dadb', .015); K.box(-.18, .18, CY - .034, CY - .028, z - .24, z + .24, '#f7f8f8', .004); K.box(-.06, .06, CY - .055, CY - .03, z - .26, z - .23, RED, .006)
    # seats
    n = [0]
    def seat(x, fl, z, name=None, handle=True, leg=True):
        n[0] += 1; spot(name or 'seat_%02d' % n[0], x, fl, z); w = .215; c = fl + .46; K.lite = None; MK.box(x - w, x + w, c - .04, c - .005, z - .2, z + .22, SEAT, 0); MK.box(x - w * .92, x + w * .92, c, c + .48, z - .255, z - .215, SEAT, 0)
        g = lambda t: 1 - .10 * abs(t) ** 3
        rows = []
        prof = [(.225, -.045), (.20, -.012), (.12, -.006), (0, -.018), (-.10, -.012), (-.165, .03), (-.195, .12), (-.215, .28), (-.235, .42), (-.25, .47)]
        for i, (dz, dy) in enumerate(prof):
            tw = w * (1 if i < 7 else (.97, .9, .72)[i - 7]); rows.append([(x + t * tw, c + dy + .028 * t * t * (1 if 1 < i < 9 else .3) , z + dz + (.03 * t * t if i > 5 else 0)) for t in (-1, -.8, -.4, 0, .4, .8, 1)])
        K.sheet(rows, SEAT, thick=-.022)
        pad = [[(x + t * w * .8, c + dy + .026 + .010 * t * t, z + dz + .012) for t in (-1, -.5, 0, .5, 1)] for dz, dy in prof[2:6]]; K.sheet(pad, '#4b525a')
        pad = [[(x + t * w * (.8 if i < 3 else .7), c + dy, z + dz + .024 + .03 * t * t) for t in (-1, -.5, 0, .5, 1)] for i, (dz, dy) in enumerate(prof[6:9])]; K.sheet(pad, '#4b525a')
        if handle: K.tube([(x - .15, c + .40, z - .25), (x - .13, c + .485, z - .275), (x, c + .505, z - .285), (x + .13, c + .485, z - .275), (x + .15, c + .40, z - .25)], .017, SEATD, 6)
        if leg: K.box(x - .15, x + .15, c - .1, c - .045, z - .16, z + .17, SEATD, .01); K.box(x - .03, x + .03, fl, c - .08, z - .1, z + .02, SEATD, .01); K.box(x - .12, x + .12, fl, fl + .02, z - .14, z + .08, SEATD, .006)
        K.lite = MK
    XW, XA = (.955, .505) if B else (.865, .425)
    if B: pairs = {1: [2.0, 1.2, .4, None, -1.2], -1: [2.0, -1.2]}; me = -.4; single = {1: (-2.15, -2.95), -1: (-2.15, -2.95)}; back = (-3.75, -4.55); ZBK = -5.27
    else: pairs = {1: [.95, None, -.65], -1: [.95]}; me = .15; single = {1: (-1.65, -2.45), -1: (-2.45,)}; back = (-3.25,); ZBK = -4.04
    seat(XW, FL, me, 'seat_me'); seat(XA, FL, me, 'seat_him'); n[0] = 0
    for s in (1, -1):
        for z in pairs[s]:
            if z is not None: seat(s * XW, FL, z); seat(s * XA, FL, z)
        for z in single[s]: seat(s * XA, POD, z)
        for z in back: seat(s * XW, POD, z); seat(s * XA, POD, z)
    q = (WI - .03) / 5 * 2
    for k in (-2, -1, 0, 1, 2): seat(k * min(q, .46), POD, ZBK, handle=False, leg=False)
    K.box(-WI, WI, POD, POD + .4, ZR, ZBK + .14, '#4d545b', .015)
    # poles, rails and straps. The room of the talk camera (in front of seat_me) stays free
    clamp = lambda x, y, z: K.box(x - .026, x + .026, y - .035, y + .035, z - .026, z + .026, YEL, .008)
    def pole(x, z, y0=FL, button=False, name=None):
        K.tube([(x, y0, z), (x, CY, z)], .0175, YEL, 8); K.lathe([(0, .001)], 3, (0, 0, 0), YEL) if 0 else None
        K.box(x - .04, x + .04, y0, y0 + .012, z - .04, z + .04, YEL, .004); clamp(x, 2.26, z)
        if button: K.box(x - .03, x + .03, y0 + 1.02, y0 + 1.16, z - .035, z + .035, YEL, .012); K.box(x - .018, x + .018, y0 + 1.06, y0 + 1.105, z - .042, z + .042, RED, .008)
        if name: spot(name, x, y0 + 1.42, z)
    RX = .40
    cam = (me - .1, me + 1.4)
    P = []
    if B: P = [(RX - .12, 2.32, FL), (RX - .12, -.68, FL), (RX - .1, -1.75, POD), (RX - .1, -3.35, POD), (-RX + .1, -1.75, POD), (-RX + .1, -3.35, POD), (-RX + .02, 2.32, FL), (RX - .1, -4.85, POD), (-RX + .1, -4.85, POD)]; hold = (-.62, 1.32); sm, sh_ = (-.20, 1.20), (-.36, 1.68)
    else: P = [(RX - .14, 1.72, FL), (RX - .14, -.98, FL), (RX - .14, -2.05, POD), (-RX + .14, -2.05, POD), (RX - .14, -3.55, POD), (-RX + .14, -3.55, POD)]; hold = (-.5, -.86); sm, sh_ = (-.10, -.75), (-.26, -1.24)
    for i, (x, z, y) in enumerate(P): pole(x, z, y, i % 2 == 0)
    pole(*hold, button=True, name='hold')
    face = lambda p: math.atan2(hold[0] - p[0], hold[1] - p[1])
    spot('stand_me', sm[0], FL, sm[1], face(sm)); spot('stand_him', sh_[0], FL, sh_[1], face(sh_))
    for s in (1, -1):
        a, c = (ZR + .5, H - 2.3); K.tube([(s * RX, 2.26, a), (s * RX, 2.26, c)], .0165, YEL, 8)
        for z in np.arange(a + .1, c, 1.35): K.tube([(s * RX, 2.26, z), (s * RX, CY, z)], .012, YEL, 6)
        z = a + .35
        while z < c - .1:
            if not cam[0] < z < cam[1]:
                K.box(s * RX - .014, s * RX + .014, 2.10, 2.275, z - .012, z + .012, '#6b7278', .003)
                K.tube([(s * RX + math.sin(t) * .055, 2.045 + math.cos(t) * .06, z) for t in (2 * PI * k / 9 for k in range(10))], .009, '#5b6268', 5, caps=False)
            z += .42
    # by the doors: dark panels in yellow frames, grab poles, green lamps over the door
    for i, dz in enumerate(DOORS):
        spot('door_%d' % (i + 1), -W, FL, dz, -PI / 2); K.box(-W + .012, -W + .13, FL - .012, FL + .006, dz - .62, dz + .62, YEL, .003)
        K.box(-W + .035, -W + .3, 2.36, 2.52, dz - .66, dz + .66, '#aab0b4', .02); K.box(-W + .296, -W + .304, 2.41, 2.47, dz - .05, dz + .05, '#38d07a', 0, LAMP)
        for e in (-1, 1):
            z = dz + e * .69
            if (B and i == 0 and e == -1) or (not B and i == 0 and e == -1): pole(-.70, z, FL); continue
            if i == 0: continue
            K.box(-WI, -.80, .62, 1.2, z - .012, z + .012, SEATD, .006); PANES.append(('z', -WI + .02, -.82, 1.23, 1.92, z, z)); K.tube([(-.80, FL, z), (-.80, CY - .08, z)], .0175, YEL, 8); K.tube([(-WI, 1.95, z), (-.80, 1.95, z)], .0165, YEL, 8); K.tube([(-WI, .58, z), (-.80, .58, z)], .0165, YEL, 8); clamp(-.80, 1.95, z); clamp(-.80, .58, z)
    # card readers on bent yellow poles
    def reader(x, z, turn):
        K.tube([(x, FL, z), (x, 1.1, z), (x, 1.22, z + .03), (x, 1.27, z + .09)], .018, YEL, 8); t = -.5; K.box(x - .07, x + .07, 1.2, 1.42, z + .08, z + .135, '#20262b', .015); s = 1 if turn else -1
        zz = z + (.137 if turn else .078); K.card((x - s * .055, 1.225, zz), (s * .11, 0, 0), (0, .165, 0), (1336, 1310, 120, 140))
    reader(-.30 if B else -.28, H - 1.72, True); reader(-.72, DOORS[1] - .8 if B else DOORS[1] + .84, True)
    # driver's place
    DX = .62 if B else .56; ZD = H - 1.5; ZC = H - 2.06 if B else H - 1.955; DF = .5; spot('driver', DX, DF, ZD); spot('steer', DX, 1.27, H - .98)
    K.box(.12, I0, FL, DF, ZC, H - .32, '#474e56', .012); K.box(.10, .125, DF - .03, DF + .006, ZC, H - .75, YEL, .003)
    K.box(.12, I0, FL, 1.36, ZC - .02, ZC + .02, SEATD, .01); PANES.append(('z', .14, I0 - .02, 1.38, 2.16, ZC, ZC)); K.tube([(.12, FL, ZC), (.12, CY, ZC)], .02, YEL, 8); K.tube([(.12, 2.18, ZC), (I0, 2.18, ZC)], .0165, YEL, 8)
    K.box(.10, .135, FL + .12, 1.2, ZC, ZC + .85, SEATD, .012); PANES.append(('x', .118, .118, 1.22, 1.75, ZC + .02, ZC + .83)); K.tube([(.118, 1.21, ZC), (.118, 1.21, ZC + .88), (.118, FL, ZC + .9)], .0165, YEL, 8)
    # seat of the driver: patterned cloth, belt, armrest
    s0 = len(K.f); K.box(DX - .09, DX + .09, DF, DF + .32, ZD - .15, ZD + .1, '#26292d', .03, seg=2)
    K.box(DX - .24, DX + .24, DF + .32, DF + .45, ZD - .22, ZD + .26, '#3a3550', .05, seg=3, smooth=True); K.box(DX - .23, DX + .23, DF + .42, DF + 1.02, ZD - .32, ZD - .2, '#3a3550', .05, seg=3, smooth=True, turn=('X', -.12)); K.box(DX - .13, DX + .13, DF + 1.04, DF + 1.24, ZD - .37, ZD - .28, '#26292d', .035, seg=3, smooth=True)
    K.card((DX + .18, DF + .53, ZD - .1933), (-.36, 0, 0), (0, .42, -.05), (1690, 1464, 320, 112)); K.card((DX - .19, DF + .452, ZD + .2), (.38, 0, 0), (0, 0, -.36), (1690, 1464, 320, 112)); K.box(DX - .3, DX - .25, DF + .6, DF + .65, ZD - .2, ZD + .14, '#26292d', .015)
    # dashboard
    zd = H - .34; K.box(-WI + .1, .12, FL, .93, H - .72, zd, '#363b42', .06, seg=3); K.box(.12, I0 - .02, DF, .96, H - .72, zd, '#363b42', .06, seg=3)
    K.box(DX - .46, I0 - .02, .92, 1.17, H - .74, zd + .02, '#22262b', .07, seg=3, turn=('X', .0)); K.box(DX - .30, DX + .30, 1.12, 1.29, H - .7, H - .56, '#22262b', .05, seg=3, turn=('X', .3))
    K.card((DX + .25, 1.13, H - .725), (-.5, 0, 0), (0, .145, .045), (1606, 1040, 420, 150)); K.box(DX + .30, I0 - .03, .98, 1.02, H - 1.25, H - .7, '#22262b', .02)
    for k in range(8): K.box(DX + .33 + (k % 2) * .06, DX + .37 + (k % 2) * .06, 1.018, 1.03, H - 1.2 + (k // 2) * .1, H - 1.15 + (k // 2) * .1, [RED, '#d8dcdf', '#e8a21a', '#d8dcdf'][k % 4], .004)
    K.tube([(DX, .95, H - .72), (DX, 1.24, H - .955)], .035, '#22262b', 8); K.box(DX - .47, DX - .30, 1.17, 1.42, H - .80, H - .765, '#14171a', .012); K.card((DX - .315, 1.19, H - .803), (-.14, 0, 0), (0, .2, 0), (1336, 1310, 120, 140))
    for x in (DX - .1, DX + .1): K.box(x - .035, x + .035, DF + .02, DF + .16, H - .86, H - .83, '#1b1d20', .008, turn=('X', .5))
    K.box(.08, .30, .98, 1.2, H - 1.2, H - 1.0, '#2b3036', .02, seg=2); K.box(.11, .27, 1.195, 1.2, H - 1.17, H - 1.06, '#d6dadc', 0)                       # ticket machine
    K.box(DX - .42, DX + .42, 2.28, 2.33, zf(2.3) - .16, zf(2.3) - .12, '#2b3036', .01); K.box(-.13, .13, 2.2, 2.3, zf(2.3) - .22, zf(2.3) - .19, '#15171a', .02); K.box(-.11, .11, 2.215, 2.285, zf(2.3) - .224, zf(2.3) - .219, '#aebcc6', 0, PAINTED)
    K.box(-WI + .15, WI - .15, 2.40, 2.6, H - .62, H - .3, '#c5cacc', .05, seg=2)
    # notices and the screen of the next stop
    K.box(-.36, .36, 2.36, 2.58, H - 2.2, H - 2.14, '#15171a', .012); K.card((.34, 2.375, H - 2.203), (-.68, 0, 0), (0, .19, 0), (1336, 1590, 340, 90), LAMP)
    # on the walls between two panes (left side reads from inside towards -z)
    def wallcard(sd, z, y, w, h, r): K.card((sd * (WI - .006), y, z - sd * w / 2 * -1) if sd > 0 else (sd * (WI - .006), y, z - w / 2), (0, 0, -w if sd > 0 else w), (0, h, 0), r)
    wallcard(1, me + .75, .98, .24, .2, (1816, 1200, 200, 120)); wallcard(1, me - .85, .96, .26, .16, (1816, 1330, 200, 120)); wallcard(-1, pairs[-1][0], .98, .24, .16, (1816, 1330, 200, 120))
    K.card((.66 if B else .15, 1.62 if B else 1.42, ZR + .008), (-.4 if B else -.3, 0, 0) , (0, .5 if B else .375, 0), (1606, 1200, 200, 250)); K.card((.98, 1.5, ZR + .008), (-.2, 0, 0), (0, .12, 0), (1816, 1200, 200, 120))
    for s in (1, -1): zz = AX[1] - .72; K.box(*X(s, WI - .05, WI), 2.05, 2.19, zz - .02, zz + .02, RED, .008)                                               # hammers
    K.box(.60, .78, .52, 1.0, ZC - .16, ZC - .03, RED, .07, seg=3, smooth=True)                                                                                 # fire extinguisher
    # ---------- the door leaf (local: hinge at 0, along +z, outside -x)
    LF, LG = Kit(), Kit(); a, c, y0, y1 = .004, .606, .392, 2.352
    for z0, z1 in ((a, a + .05), (c - .05, c)): LF.box(-.02, .02, y0, y1, z0, z1, BLACK, .008, PAINTED)
    for u0, u1 in ((y0, y0 + .09), (y1 - .07, y1)): LF.box(-.02, .02, u0, u1, a + .04, c - .04, BLACK, .008, PAINTED)
    LG.v += [(0, y0 + .08, a + .045), (0, y0 + .08, c - .045), (0, y1 - .06, c - .045), (0, y1 - .06, a + .045)]; LG.f.append([0, 1, 2, 3]); LG.uv.append([WHITE] * 4); LG.col.append([(1, 1, 1)] * 4); LG.mat.append(GLASS); LG.sm.append(False)
    LF.tube([(.02, 1.75, c - .1), (.075, 1.68, c - .1), (.08, 1.4, c - .13), (.08, 1.12, c - .2), (.075, .95, c - .24), (.02, .9, c - .25)], .014, YEL, 7); LF.box(-.026, -.018, .98, 1.02, c - .05, c - .02, YEL, 0)
    # ---------- the wheel
    WK = Kit(); w = .14; tyre = [(-w + .03, .30), (-w - .003, .33), (-w - .005, .42), (-w + .02, .465), (-w + .05, WR), (w - .05, WR), (w - .02, .465), (w + .005, .42), (w + .003, .33), (w - .03, .30)]
    WK.lathe(tyre, 24, (0, 0, 0), RUBBER)
    for s in (1, -1):
        WK.lathe([(s * (w - .03), .30), (s * (w - .005), .295), (s * (w - .02), .275), (s * (w - .07), .25), (s * (w - .055), .17), (s * (w - .01), .15)], 18, (0, 0, 0), '#949a9f', PAINTED); WK.lathe([(s * (w - .01), .15), (s * (w + .0), .14), (s * (w + .005), .075)], 14, (0, 0, 0), '#a6acb0', PAINTED); WK.lathe([(s * (w + .005), .075), (s * (w + .03), .06), (s * (w + .034), .001)], 10, (0, 0, 0), '#6d7378', PAINTED)
        for k in range(10): t = 2 * PI * k / 10; WK.box(s * (w + .004) - .012, s * (w + .004) + .012, math.cos(t) * .113 - .011, math.cos(t) * .113 + .011, math.sin(t) * .113 - .011, math.sin(t) * .113 + .011, '#83898e', 0, PAINTED)
    # ---------- the light far model: the same shell with fewer points
    FK = Kit(); keep = [0, 3, 6, 9, 10, 14, 15, 19, 23, 25, 27]; m = len(ring(1)); full = keep + [m - k for k in keep[-2:0:-1]]
    lo = lambda y, e=0: [ring(y, e, rake(y), .012 * y, lean(y))[k] for k in full]
    b = loft([lo(.28), lo(.62), lo(1.26), lo(2.1), lo(2.8), lo(2.93, .06), lo(2.99, .27)]); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); b.normal_update(); fp = {}
    for f in b.faces:
        n_ = f.normal; k = 'under' if n_.y < -.6 else 'roof' if n_.y > .45 else ('left' if n_.x > 0 else 'right') if abs(n_.x) > abs(n_.z) else 'front' if n_.z > 0 else 'back'; fp.setdefault(k, []).append([v.co.copy() for v in f.verts])
    b.free()
    for k, fs in fp.items():
        b = bmesh.new(); [b.faces.new([b.verts.new(v) for v in vs]) for vs in fs]; bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); FK.bm(b, COL.get(k, '#ffffff'), PAINTED, True, UV.get(k))
    FK.box(-.86, .86, 2.98, 3.15, *((-.9, 2.3) if B else (-.6, 1.7)), '#e9ebeb', .04, PAINTED)
    for s in (1, -1):
        for z in AX: b = cyl(*X(s, W - .1, W + .004), WR, z, ARCH, 14); FK.bm(b, '#101113', PAINTED)
    MK.mat = [MATT if m == LAMP else m for m in MK.mat]
    # ---------- materials, soft shade, export
    im = bpy.data.images.load(PAINT + f'/{kind}.png', check_existing=False); mats = []
    for nm, rough, met, em, tex in (('paint', .3, 0, 0, 1), ('matt', .62, 0, 0, 1), ('lamp', .5, 0, 1, 1), ('glass', .06, 0, 0, 0)):
        m = bpy.data.materials.new(nm); m.use_nodes = True; N = m.node_tree; p = N.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = met
        if tex:
            t = N.nodes.new('ShaderNodeTexImage'); t.image = im; at = N.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'; mx = N.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
            N.links.new(t.outputs['Color'], mx.inputs[6]); N.links.new(at.outputs['Color'], mx.inputs[7]); N.links.new(mx.outputs[2], p.inputs['Base Color'])
            if em: N.links.new(t.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = .9
        else: at = N.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'; N.links.new(at.outputs['Color'], p.inputs['Base Color']); N.links.new(at.outputs['Alpha'], p.inputs['Alpha']); m.use_backface_culling = True; m.surface_render_method = 'BLENDED'
        if not em and tex: m.use_backface_culling = True
        mats.append(m)
    def put(k, name):
        o = k.mesh(name, mats); used = sorted({p.material_index for p in o.data.polygons}); ren = {u: i for i, u in enumerate(used)}; ix = [ren[p.material_index] for p in o.data.polygons]; o.data.materials.clear(); [o.data.materials.append(mats[u]) for u in used]; o.data.polygons.foreach_set('material_index', ix); return o
    def twosides(k):
        # every pane twice: the face to the outside is dark tinted, the face to the inside is clear
        for i in range(len(k.f)):
            f, c = k.f[i], Vector(k.v[k.f[i][0]]); k.col[i] = [(.018, .024, .028, .62)] * len(f); k.f.append(f[::-1]); k.uv.append(k.uv[i][::-1]); k.col.append([(.10, .13, .14, .16)] * len(f)); k.mat.append(GLASS); k.sm.append(k.sm[i])
    def pane(k, axis, x0, x1, y0, y1, z0, z1):
        n = len(k.v); P = [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)] if axis == 'x' else [(x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0)]
        k.v += P; [(k.f.append(q), k.uv.append([WHITE] * 4), k.col.append([(.10, .13, .14, .2)] * 4), k.mat.append(GLASS), k.sm.append(False)) for q in ([n, n + 1, n + 2, n + 3], [n + 3, n + 2, n + 1, n])]
    WK.mat = [MATT] * len(WK.mat); LF.mat = [PAINTED] * len(LF.mat)                                                     # one draw each
    twosides(G); twosides(LG); [pane(G, *q) for q in PANES]
    objs = {'body': put(K, 'body'), 'glass': put(G, 'glass'), 'leaf': put(LF, 'leaf'), 'leaf_glass': put(LG, 'leaf_glass'), 'wheel': put(WK, 'wheel'), 'far': put(FK, 'far'), 'mid': put(MK, 'mid')}
    for bn in () if QUICK else ('body', 'mid'):
        for o_ in objs.values(): o_.hide_render = o_.name != bn
        o = objs[bn]; me_ = o.data; a = me_.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me_.color_attributes.active_color = a; me_.color_attributes.render_color_index = 0
        S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 40; S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = .5
        for x in bpy.data.objects: x.select_set(x is o)
        bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        k = len(me_.loops); ao = np.zeros(k * 4, 'f'); me_.color_attributes['ao'].data.foreach_get('color', ao); ao = ao.reshape(-1, 4)[:, 0]; col = np.zeros(k * 4, 'f'); me_.color_attributes['Color'].data.foreach_get('color', col); col = col.reshape(-1, 4)
        mi = np.repeat([p.material_index for p in me_.polygons], [p.loop_total for p in me_.polygons]); amt = np.where(mi == 0, .35, np.where(mi == 1, .6, 0)); ao = np.clip(ao * 1.15, .15, 1); col[:, :3] *= (1 - amt * (1 - ao))[:, None]; me_.color_attributes['Color'].data.foreach_set('color', col.ravel()); me_.color_attributes.remove(me_.color_attributes['ao']); me_.color_attributes.active_color = me_.color_attributes['Color']
    for o in objs.values(): o.hide_render = False
    for nm, (x, y, z, t) in MARK.items():
        e = bpy.data.objects.new(nm, None); S.collection.objects.link(e); e.location = (x, -z, y); e.rotation_euler = (0, 0, t)
        if nm == 'steer': e.rotation_euler = (math.radians(38), 0, 0)
    for o in list(bpy.data.objects):
        if o.name not in objs and o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    f = OUT + f'/{kind}.glb'
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=False, export_image_format='WEBP', export_image_quality=90, export_vertex_color='ACTIVE', export_animations=False, export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
    print(kind, {k: v.tris() for k, v in dict(body=K, glass=G, leaf=LF, leaf_glass=LG, wheel=WK, far=FK, mid=MK).items()}, 'seats', n[0] + 2, 'KB', os.path.getsize(f) // 1024, {k: len(v) for k, v in parts.items()})
    bpy.ops.wm.save_as_mainfile(filepath=OUT + f'/{kind}.blend', compress=True) if 'blend' in sys.argv else None
for k in ONLY or ('brt', 'city'): build(k)
