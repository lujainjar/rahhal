# The solid parts of houses and streets, modelled in Blender. Own designs, no logos, nothing downloaded.
# Run:  python3.13 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy==5.3.1 numpy pillow
#       /tmp/bl/bin/python build_parts.py ../../public/kit
# Out:  parts.bin + parts.json (shapes) and leaves.webp (rendered sprigs).
# Everything is modelled in the game's own axes: x to the right, y up, z out of the wall, in metres.
# Parts of a window or a shop are modelled round an opening from -1 to 1. Inside it, sizes stretch with the opening;
# outside it they stay in metres (see `anchor`), so one model fits every window of Amman.
import bpy, bmesh, math, random, json, sys, os
import numpy as np
from mathutils import Vector, Matrix
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
S = bpy.context.scene; PI = math.pi

def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
def hexc(h): h = h.lstrip('#'); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))

class Part:
    """pieces that become one mesh; every piece has a colour and its own bevel"""
    def __init__(s): s.obs = []
    def add(s, me, col, bevel=0, seg=1, smooth=False, tag=0):
        o = bpy.data.objects.new('p', me); S.collection.objects.link(o)
        if bevel:
            m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = .6; m.harden_normals = False
            dg = bpy.context.evaluated_depsgraph_get(); n = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = n
        c = hexc(col) if isinstance(col, str) else col
        a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        for d in a.data: d.color = (*c, 1)
        t = o.data.attributes.new('tag', 'FLOAT', 'POINT')
        for d in t.data: d.value = tag
        for p in o.data.polygons: p.use_smooth = smooth or bool(bevel)
        s.obs.append(o); return o
    def bm(s, b, *a, **k): me = bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); return s.add(me, *a, **k)
    def box(s, x0, x1, y0, y1, z0, z1, col, bevel=.006, turn=None, **k):
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for v in b.verts: v.co = Vector(((x0 + x1) / 2 + v.co.x * (x1 - x0), (y0 + y1) / 2 + v.co.y * (y1 - y0), (z0 + z1) / 2 + v.co.z * (z1 - z0)))
        if turn: c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); bmesh.ops.rotate(b, verts=b.verts, cent=c, matrix=Matrix.Rotation(turn[1], 3, turn[0]))
        return s.bm(b, col, bevel, **k)
    def lathe(s, pts, n, col, at=(0, 0, 0), axis='Y', smooth=True, a0=0, a1=2 * PI):
        b = bmesh.new(); full = abs(a1 - a0 - 2 * PI) < 1e-6; R = []
        for y, r in pts: R.append([b.verts.new((math.cos(a0 + (a1 - a0) * k / n) * r, y, math.sin(a0 + (a1 - a0) * k / n) * r)) for k in range(n if full else n + 1)])
        for p, q in zip(R, R[1:]):
            for k in range(n): b.faces.new((p[k], q[k], q[(k + 1) % len(q)], p[(k + 1) % len(p)]))
        if axis == 'Z': bmesh.ops.rotate(b, verts=b.verts, matrix=Matrix.Rotation(PI / 2, 3, 'X'))
        if axis == 'X': bmesh.ops.rotate(b, verts=b.verts, matrix=Matrix.Rotation(-PI / 2, 3, 'Z'))
        bmesh.ops.translate(b, verts=b.verts, vec=at); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces)
        o = s.bm(b, col, smooth=smooth); return o
    def tube(s, pts, rad, n, col, tag=0):
        """a round pipe or a branch through the points; rad: one radius or one for each point"""
        b = bmesh.new(); R = []; up = Vector((.13, .21, .97))
        for i, p in enumerate(pts):
            p = Vector(p); d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized(); u = d.cross(up).normalized(); v = d.cross(u); r = rad[i] if isinstance(rad, (list, tuple)) else rad
            R.append([b.verts.new(p + (u * math.cos(2 * PI * k / n) + v * math.sin(2 * PI * k / n)) * r) for k in range(n)])
        for p, q in zip(R, R[1:]):
            for k in range(n): b.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]))
        b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return s.bm(b, col, smooth=True, tag=tag)
    def mould(s, prof, x0, x1, col, cuts=1):
        """a stone moulding: the outline [height, depth] pulled from x0 to x1"""
        b = bmesh.new(); xs = [x0 + (x1 - x0) * k / cuts for k in range(cuts + 1)]; R = [[b.verts.new((x, y, z)) for y, z in prof] for x in xs]
        for p, q in zip(R, R[1:]):
            for k in range(len(prof) - 1): b.faces.new((p[k], q[k], q[k + 1], p[k + 1]))
        b.faces.new(R[0]); b.faces.new(R[-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces); return s.bm(b, col, .004)

def bake(o, wall, ground, dist=.45, strength=.75):
    """soft shade in the corners, worked out by Blender's Cycles and kept in the colours of the points"""
    ex = []
    if wall: bpy.ops.mesh.primitive_plane_add(size=30, rotation=(0, 0, 0), location=(0, 0, -.001)); ex.append(bpy.context.object)
    if ground: bpy.ops.mesh.primitive_plane_add(size=30, rotation=(PI / 2, 0, 0), location=(0, -.001, 0)); ex.append(bpy.context.object)
    me = o.data; a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a
    if not me.materials: me.materials.append(bpy.data.materials.new('m'))
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 48; S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = dist
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    v = np.zeros(len(me.vertices) * 4, 'f'); me.color_attributes['ao'].data.foreach_get('color', v); ao = v.reshape(-1, 4)[:, 0]
    for e in ex: bpy.data.objects.remove(e, do_unlink=True)
    return 1 - strength * (1 - np.clip(ao, 0, 1))

PARTS = {}; blob = bytearray()
def put(name, kind, arr):
    global blob
    while len(blob) % 4: blob += b'\0'
    PARTS[name][kind] = [len(blob), arr.size]; blob += arr.tobytes()
def anchor(P, how):
    """split each point into what stretches with the opening and what stays in metres"""
    an = np.zeros_like(P); q = P.copy()
    if how in ('free', 'metres'): return an, q
    x, y = P[:, 0], P[:, 1]; an[:, 0] = np.clip(x, -1, 1); an[:, 1] = np.clip(y, -1, 1); q[:, 0] = x - an[:, 0]; q[:, 1] = y - an[:, 1]
    if how == 'arch':   # half a circle on top: it is as wide as the opening, whatever its height
        up = y >= 0; r = np.hypot(x, y) + 1e-9; m = np.minimum(r, 1); dx, dy = x / r, y / r
        an[up, 0] = (dx * m)[up]; an[up, 1] = 1; an[up, 2] = (dy * m - 1)[up]; q[up, 0] = (dx * (r - m))[up]; q[up, 1] = (dy * (r - m))[up]
        dn = (~up) & (y > -1); t = y + 1; an[dn, 1] = (-1 + 2 * t)[dn]; an[dn, 2] = -t[dn]; q[dn, 1] = 0
    if how == 'column': an[:, 1] = np.where(y < 0, -1, 1); q[:, 1] = y - an[:, 1]
    if how == 'shutter': an[:, 2] = -.3 * (an[:, 1] + 1) / 2
    if how == 'wide': an[:, 1] = 0; q[:, 1] = y     # only the width stretches
    return an, q
def finish(name, part, how='free', wall=False, ground=False, ao=True, dist=.45, uv=None, strength=.75):
    bpy.ops.object.select_all(action='DESELECT')
    for o in part.obs: o.select_set(True)
    bpy.context.view_layer.objects.active = part.obs[0]
    if len(part.obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces)
    if wall: bmesh.ops.delete(b, geom=[f for f in b.faces if all(v.co.z < .002 for v in f.verts)], context='FACES')   # nobody sees the back
    b.to_mesh(o.data); b.free(); me = o.data
    try: me.set_sharp_from_angle(angle=math.radians(50))
    except Exception: pass
    shade = bake(o, wall, ground, dist, strength) if ao else np.ones(len(me.vertices)); me = o.data; me.calc_loop_triangles(); n = len(me.loops)
    P = np.array([v.co for v in me.vertices], 'f'); C = np.array([d.color[:3] for d in me.color_attributes['col'].data], 'f') * shade[:, None]
    Tg = np.array([d.value for d in me.attributes['tag'].data], 'f'); vi = np.array([l.vertex_index for l in me.loops]); N = np.array([c.vector for c in me.corner_normals], 'f')
    A, Q = anchor(P, how); U = np.zeros((len(P), 2), 'f'); U[:, 0] = Tg
    key = {}; idx = []; rows = []
    for t in me.loop_triangles:
        for l in t.loops:
            v = vi[l]; k = (v, *np.round(N[l], 2)); i = key.get(k)
            if i is None: i = key[k] = len(rows); rows.append((v, l))
            idx.append(i)
    rv = np.array([r[0] for r in rows]); rl = np.array([r[1] for r in rows]); PARTS[name] = dict(n=len(rows), t=len(idx) // 3)
    put(name, 'position', Q[rv].astype('f4')); put(name, 'normal', np.round(np.clip(np.c_[N[rl], np.zeros(len(rl))], -1, 1) * 127).astype('i1')); put(name, 'color', np.round(np.clip(np.c_[C[rv], np.ones(len(rv))], 0, 1) ** .5 * 255).astype('u1'))
    if how != 'free': put(name, 'an', A[rv].astype('f4'))
    put(name, 'uv', U[rv].astype('f4')); put(name, 'index', np.array(idx, 'u2')); print(name, PARTS[name]['n'], 'points', PARTS[name]['t'], 'triangles', flush=True); clean()

W, WH, DK = .15, '#ffffff', '#2a2a2a'
def jambs(p, y0, y1, n):       # side stones of different width, as masons lay them
    for g in (-1, 1):
        for k in range(n):
            a, b = y0 + (y1 - y0) * k / n, y0 + (y1 - y0) * (k + 1) / n; w = W + (.035 if k % 2 else 0); x = sorted((g, g * (1 + w))); c = .93 + .07 * ((k * 7 + g) % 3) / 2
            p.box(x[0], x[1], a + .004, b - .004, -.02, .05 + (.006 if k % 2 else 0), (c, c, c), .006)
SILL = [(-1.0, 0), (-1.0, .15), (-1.012, .165), (-1.05, .165), (-1.064, .15), (-1.075, .115), (-1.10, .085), (-1.14, .06), (-1.15, 0)]
def sill(p):
    p.mould(SILL, -1.21, 1.21, (1, 1, 1))
    for x in (-.86, .86): p.box(x - .05, x + .05, -1.31, -1.14, -.01, .085, (.95, .95, .95), .014)   # two small brackets
def windows():
    p = Part(); jambs(p, -1, 1, 4); n = 5
    for k in range(n):             # flat arch of wedge stones with a keystone
        a, b = -1 - W - .02 + (2 + 2 * W + .04) * k / n, -1 - W - .02 + (2 + 2 * W + .04) * (k + 1) / n; key = k == 2; c = .94 + .06 * (k % 2)
        o = p.box(a + .005, b - .005, 1, 1.24 + (.05 if key else 0), -.02, .055 + (.035 if key else 0), (c, c, c), .01)
    p.mould([(1.24, 0), (1.245, .07), (1.262, .1), (1.285, .115), (1.3, .115), (1.31, 0)], -1.24, 1.24, (1, 1, 1)); sill(p); finish('wflat', p, 'open', wall=True)
    p = Part(); jambs(p, -1.05, 1, 5); p.box(-1.19, 1.19, 1, 1.21, -.02, .055, (1, 1, 1), .012); p.mould([(1.21, 0), (1.215, .07), (1.235, .105), (1.265, .105), (1.275, 0)], -1.23, 1.23, (1, 1, 1)); finish('wtall', p, 'open', wall=True)
    for name in ('warch', 'wdoor'):
        p = Part(); jambs(p, -1, 0, 3); n = 9
        for k in range(n):         # wedge stones round the top
            a, b = PI * k / n + .008, PI * (k + 1) / n - .008; key = k == 4; R = 1 + W + (.08 if key else .025 * (k % 2)); d = .105 if key else .052 + .006 * (k % 2); bm_ = bmesh.new(); L = []
            for q in (a, (a + b) / 2, b):
                for r in (1, R): L.append([bm_.verts.new((math.cos(q) * r, math.sin(q) * r, z)) for z in (-.02, d)])
            for i in (0, 2): # between two angles
                A, B, C_, D = L[i], L[i + 1], L[i + 2], L[i + 3]
                bm_.faces.new((A[1], B[1], D[1], C_[1])); bm_.faces.new((B[0], D[0], D[1], B[1])); bm_.faces.new((A[0], A[1], C_[1], C_[0]))
            for i in (0, 4): bm_.faces.new((L[i][0], L[i + 1][0], L[i + 1][1], L[i][1]))
            bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces); c = .94 + .06 * (k % 2); p.bm(bm_, (c, c, c), .006)
        if name == 'warch': sill(p); finish(name, p, 'arch', wall=True)
        else: p.box(-1.2, 1.2, -1.1, -1.0, -.02, .2, (.9, .9, .9), .012); finish(name, p, 'arch', wall=True)
    # a real front door for the round openings: two iron leaves with raised panels, a fan of bars on top, handles and hinges
    p = Part(); z = .012; c = (1, 1, 1)
    for g in (-1, 1):
        x = lambda a, b: sorted((g * a, g * b)); f = lambda a, b, y0, y1, d, k=c, bv=.006, **q: p.box(*x(a, b), y0, y1, -.01, d, k, bv, **q)
        f(.02, .97, -1, -.04, z, (.86, .86, .86), 0)
        for a, b in ((.02, .13), (.85, .97)): f(a, b, -1, -.04, z + .022)
        for a, b in ((-1, -.86), (-.52, -.45), (-.13, -.04)): f(.13, .85, a, b, z + .022)
        for a, b in ((-.82, -.56), (-.41, -.17)): f(.22, .76, a, b, z + .03, (.94, .94, .94), .014)
        f(.055, .1, -.62, -.40, z + .06, c, .01, tag=2); p.tube([(g * .078, -.60, z + .03), (g * .078, -.60, z + .085), (g * .078, -.44, z + .085), (g * .078, -.44, z + .03)], .011, 6, c, tag=2)
    p.box(-.98, .98, -.04, .03, -.01, z + .035, c, .008)
    b_ = bmesh.new(); n = 14; m = b_.verts.new((0, .03, .004)); r_ = [b_.verts.new((math.cos(PI * k / n) * .985, max(.03, math.sin(PI * k / n) * .985), .004)) for k in range(n + 1)]
    for k in range(n): b_.faces.new((m, r_[k], r_[k + 1]))
    p.bm(b_, (.16, .17, .18))
    for k in range(1, 8): q = PI * k / 8; p.tube([(math.cos(q) * .16, .03 + math.sin(q) * .16, .02), (math.cos(q) * .96, math.sin(q) * .96, .02)], .012, 5, c)
    for r in (.2, .62): p.tube([(math.cos(PI * k / 12) * r, .03 + math.sin(PI * k / 12) * r * .97, .024) for k in range(13)], .012, 5, c)
    finish('leaf', p, 'arch', wall=True, dist=.2, strength=.6)
    p = Part()                                                               # flat steel double door: closed below, dark glass behind iron work above
    for g in (-1, 1):
        X = lambda a, b: sorted((g * a, g * b)); f = lambda a, b, y0, y1, z, col=c, bev=.006: p.box(*X(a, b), y0, y1, -.01, z, col, bev)
        f(.02, .98, -1, 1, .03, (.86, .86, .86), 0)
        for a, b in ((.02, .15), (.84, .98)): f(a, b, -1, 1, .055)
        for a, b in ((-1, -.88), (-.2, -.1), (.88, 1)): f(.15, .84, a, b, .055)
        f(.24, .75, -.8, -.28, .062, (.94, .94, .94), .014); f(.15, .84, -.1, .88, .036, (.12, .13, .14), 0)
        for x in (.32, .495, .67): p.box(*X(x - .012, x + .012), -.1, .88, .03, .052, c, 0)
        for y in (.16, .39, .62): p.tube([(g * (.495 + .15 * math.cos(2 * PI * k / 12)), y + .085 * math.sin(2 * PI * k / 12), .05) for k in range(13)], .009, 4, c)
        p.tube([(g * .085, -.12, .05), (g * .085, -.12, .10), (g * .085, .12, .10), (g * .085, .12, .05)], .013, 6, (1, 1, 1))
    finish('fdoor', p, 'flat', wall=True, dist=.2, strength=.6)
    k_ = '#1b1d1f'; p = Part()                                               # iron lantern on a bracket beside a door
    p.box(-.045, .045, -.02, .30, 0, .02, k_, .006); p.tube([(0, .05, .01), (0, .10, .10), (0, .24, .17), (0, .30, .20), (0, .26, .23)], .010, 6, k_)
    M = Matrix.Translation((0, -.13, .23))
    for prof, col in (([(.36, .001), (.33, .02), (.30, .085), (.285, .095)], k_), ([(.285, .078), (.09, .055)], '#f6e3b5'), ([(.09, .066), (.07, .06), (.04, .02), (.03, .001)], k_)):
        o = p.lathe(prof, 4, col, smooth=False); o.data.transform(M)
    for q in range(4): a = PI / 2 * q; p.tube([(math.cos(a) * .08, .155, .23 + math.sin(a) * .08), (math.cos(a) * .058, -.04, .23 + math.sin(a) * .058)], .006, 4, k_)
    finish('lantern', p, wall=True, ao=False)
    p = Part(); p.box(-.16, .16, -.10, .10, 0, .012, '#e9ebee', .004); p.box(-.148, .148, -.088, .088, .01, .015, '#1f4f9a', .002)   # blue house number
    finish('plate', p, wall=True, dist=.1, strength=.3)
def shutters():
    p = Part(); t0, t1 = .03, .068; c = (1, 1, 1)
    for g in (-1, 1):
        X = lambda a, b: sorted((g * (1 + a), g * (1 + b))); a, b = .17, .61
        for q, r in ((a, a + .055), (b - .055, b)): p.box(*X(q, r), -1, .985, t0, t1, c, .005)
        for y0, y1 in ((-1, -.9), (-.06, .02), (.9, .985)): p.box(*X(a + .055, b - .055), y0, y1, t0, t1, c, .004)
        n = 8
        for y0, y1 in ((-.9, -.06), (.02, .9)):    # slats that lean, so you see light and shade between them
            for k in range(n): y = y0 + (y1 - y0) * (k + .5) / n; h = (y1 - y0) / n * .62; p.box(*X(a + .05, b - .05), y - h, y + h, .045, .053, (.93, .93, .93), 0, turn=('X', -.045 / h * .33))
        for h in (-.72, .72): p.box(*X(.02, .2), h - .02, h + .02, .058, .074, (.16, .16, .16), .003)
        p.box(*X(a + .02, b - .02), -.98, .96, .004, .012, (.25, .25, .25), 0)
    finish('shutter', p, 'shutter', wall=True, dist=.12)
def cooler():
    p = Part(); c = '#ffffff'; p.box(-.4, .4, 0, .55, .06, .35, c, .028, seg=2)
    p.lathe([(.352, .001), (.352, .235)], 24, '#1b1c1d', (-.11, .275, 0), 'Z')
    for r in (.235, .19, .145, .1, .055): p.tube([(-.11 + math.cos(2 * PI * k / 20) * r, .275 + math.sin(2 * PI * k / 20) * r, .368) for k in range(21)], .0045, 4, '#d5d5d0')
    for k in range(6): q = PI * k / 6; p.box(-.345, .125, .272, .278, .362, .368, '#d5d5d0', 0, turn=('Z', q))
    p.lathe([(.372, .001), (.372, .035), (.362, .04)], 12, '#c8c8c2', (-.11, .275, 0), 'Z')
    for k in range(5): q = 2 * PI * k / 5; p.box(-.11 + math.cos(q) * .11 - .085, -.11 + math.cos(q) * .11 + .085, .275 + math.sin(q) * .11 - .035, .275 + math.sin(q) * .11 + .035, .353, .356, '#3a3c3e', 0, turn=('Z', q))
    for k in range(8): p.box(.18, .36, .09 + k * .047, .105 + k * .047, .345, .358, '#a5a59f', 0)
    for x in (-.29, .29): p.box(x - .015, x + .015, -.035, 0, 0, .37, '#8a8a86', .003); p.box(x - .015, x + .015, -.27, 0, 0, .022, '#8a8a86', .003); p.tube([(x, -.25, .012), (x, -.02, .33)], .009, 5, '#8a8a86')
    p.tube([(.34, .1, .3), (.44, .06, .2), (.44, -.2, .05), (.44, -.8, .04)], .02, 6, '#d9d6cc'); finish('cooler', p, wall=True, dist=.25)
def awning():
    """a cloth roof over a shop: it sags between its bars and has a wavy edge. tag 1 = coloured stripe, 2 = metal"""
    p = Part(); n = 12
    for k in range(n):
        x0, x1 = -1 + 2 * k / n, -1 + 2 * (k + 1) / n; b = bmesh.new(); rows = []
        prof = [(0, .03), (-.10, .3), (-.21, .6), (-.34, .9), (-.50, 1.2)]
        for i, (y, z) in enumerate(prof): rows.append([b.verts.new((x0 + (x1 - x0) * j / 4, y - .022 * math.sin(PI * j / 4) * (i > 0) - .02 * math.sin(PI * i / 4), z)) for j in range(5)])
        rows.append([b.verts.new((x0 + (x1 - x0) * j / 4, -.60 - .07 * math.sin(PI * j / 4), 1.205 + .012 * math.sin(k * 2.1 + j))) for j in range(5)])
        for r, q in zip(rows, rows[1:]):
            for j in range(4): b.faces.new((r[j], q[j], q[j + 1], r[j + 1]))
        p.bm(b, (1, 1, 1), smooth=True, tag=k % 2)
    p.box(-1, 1, -.02, .06, 0, .07, '#6b6d70', .008, tag=2)
    for x in (-1, 1): p.tube([(x, -.02, .04), (x, -.50, 1.2)], .014, 5, '#55585b', tag=2); p.tube([(x, -.62, .02), (x, -.48, 1.15)], .012, 5, '#55585b', tag=2)
    p.tube([(-1, -.505, 1.2), (1, -.505, 1.2)], .015, 5, '#55585b', tag=2); finish('awning', p, 'wide', wall=True, dist=.5, strength=.5)

def roofs():
    p = Part(); y0 = .56; prof = [(y0, .001), (y0, .53)]                      # water tank with pressed rings, lid, pipes, on an iron stand
    for k in range(5): y = y0 + .06 + k * .22; prof += [(y, .56), (y + .15, .56), (y + .165, .575), (y + .195, .575), (y + .21, .56)]
    prof += [(1.72, .555), (1.80, .42), (1.83, .22), (1.90, .22), (1.91, .001)]; p.lathe(prof, 20, '#ffffff')
    for x in (-.42, .42):
        for z in (-.42, .42): p.box(x - .022, x + .022, 0, .54, z - .022, z + .022, '#5d564e', 0)
    for a in (-.42, .42): p.box(-.47, .47, .5, .56, a - .025, a + .025, '#5d564e', 0); p.box(a - .025, a + .025, .5, .56, -.47, .47, '#5d564e', 0); p.box(-.44, .44, .2, .23, a - .012, a + .012, '#5d564e', 0)
    p.tube([(.5, .66, .1), (.66, .66, .12), (.66, .05, .12), (1.1, .04, .3)], .022, 5, '#8c8a84'); finish('tank', p, ground=True, dist=.6)
    p = Part()                                                               # satellite dish: a thin bowl on a bent pipe, an arm with the receiver
    M = Matrix.Translation((0, 1.12, -.3)) @ Matrix.Rotation(PI / 2 - .62, 4, 'X')
    for s_, c in ((0, '#d8d8d2'), (-.012, '#a8a8a2')):
        o = p.lathe([(s_ + (r * r) * .34, max(r, .001)) for r in (0, .2, .4, .6, .75)] + ([(.2, .765)] if not s_ else []), 22, c); o.data.transform(M)
    p.tube([(0, 0, 0), (0, .75, 0), (0, .98, -.22), (0, 1.1, -.34)], .028, 7, '#7a7c7c')
    F = lambda x, y, z: tuple(M @ Vector((x, y, z))); p.tube([F(0, .19, .75), F(0, .62, .05)], .012, 5, '#6d6f70'); o = p.lathe([(0, .001), (0, .035), (.1, .04), (.13, .025), (.13, .001)], 8, '#dcdcd6'); o.data.transform(M @ Matrix.Translation((0, .56, .03)))
    for a in (0, 2.1, 4.2): p.tube([(0, .5, 0), (math.cos(a) * .4, 0, math.sin(a) * .4)], .014, 5, '#7a7c7c')
    finish('dish', p, ground=True, dist=.4, strength=.5)
    p = Part(); R = Matrix.Translation((0, .75, .2)) @ Matrix.Rotation(.75, 4, 'X')  # solar water heater: glass box with copper strips, frame, tank on top
    def at(o): o.data.transform(R)
    at(p.box(-1.04, 1.04, -.05, .02, -.99, .99, '#a5a8aa', .01)); at(p.box(-.99, -.02, .015, .024, -.94, .94, '#0b1626', 0)); at(p.box(.02, .99, .015, .024, -.94, .94, '#0b1626', 0))
    for k in range(16): x = -.93 + k * .124; at(p.box(x - .004, x + .004, .024, .027, -.93, .93, '#33455e', 0))
    p.lathe([(-1.0, .001), (-.99, .2), (-.95, .265), (.95, .265), (.99, .2), (1.0, .001)], 18, '#e4e6e4', (0, 1.62, -.66), 'X')
    for x in (-.7, .7): p.box(x - .012, x + .012, 1.3, 1.62, -.945, -.92, '#777a7c', 0); p.lathe([(-.02, .27), (.02, .27)], 18, '#8a8d8e', (x, 1.62, -.66), 'X')
    for x in (-.9, .9): p.tube([(x, 0, -.72), (x, 1.42, -.72)], .02, 4, '#85888a'); p.tube([(x, 0, -.72), (x, .1, .88)], .02, 4, '#85888a')
    p.tube([(1.0, 1.55, -.6), (1.14, 1.5, -.5), (1.12, .3, .7), (1.0, .14, .85)], .02, 5, '#c9c6bc'); finish('solar', p, ground=True, dist=.5)
def street():
    c = '#1b1d1f'; p = Part()                                                # cast iron lamp post with a four-sided lantern
    p.lathe([(0, .19), (.10, .19), (.13, .165), (.2, .16), (.24, .125), (.42, .11), (.46, .13), (.5, .13), (.54, .085), (1.2, .066), (1.24, .085), (1.29, .085), (1.33, .058), (2.9, .043), (2.94, .07), (3.0, .07), (3.04, .04), (3.4, .036), (3.44, .07), (3.48, .02), (3.48, .001)], 12, c)
    p.lathe([(3.5, .001), (3.5, .085), (3.54, .10), (3.56, .10)], 4, c, smooth=False); p.lathe([(3.56, .09), (3.9, .165)], 4, '#f6e3b5', smooth=False); p.lathe([(3.9, .20), (3.93, .20), (3.96, .19), (4.06, .1), (4.1, .05), (4.13, .05), (4.17, .02), (4.24, .001)], 4, c, smooth=False)
    for k in range(4): q = PI / 2 * k; p.tube([(math.cos(q) * .10, 3.55, math.sin(q) * .10), (math.cos(q) * .175, 3.92, math.sin(q) * .175)], .010, 4, c)
    for g in (-1, 1): p.tube([(0, 3.0, 0), (g * .16, 2.98, 0), (g * .24, 3.06, 0), (g * .2, 3.14, 0), (g * .14, 3.1, 0)], .012, 5, c)
    finish('lamp', p, ground=True, dist=.3, strength=.5)
    p = Part()                                                               # litter bin: slatted wood in an iron ring
    p.lathe([(.12, .20), (.12, .001)], 14, c)
    for k in range(14): q = 2 * PI * k / 14; o = p.box(-.042, .042, .1, .82, -.012, .012, ('#6a4a2c', '#5d4026', '#74532f')[k % 3], .006); o.data.transform(Matrix.Rotation(PI / 2 - q, 4, 'Y')); o.data.transform(Matrix.Translation((math.cos(q) * .23, 0, math.sin(q) * .23)))
    for y in (.2, .7): p.lathe([(y - .02, .246), (y + .02, .246)], 14, c)
    p.lathe([(.82, .24), (.86, .26), (.88, .25), (.88, .19), (.8, .185)], 18, c); p.lathe([(0, .07), (.12, .07)], 8, c); p.lathe([(.0, .16), (.02, .16), (.02, .001)], 12, c); finish('bin', p, ground=True, dist=.3)
    p = Part()                                                               # clay pot for the plants
    p.lathe([(0, .001), (0, .17), (.04, .18), (.36, .25), (.38, .285), (.45, .29), (.46, .275), (.45, .255), (.41, .25), (.40, .001)], 16, '#a5603c'); finish('pot', p, ground=True, dist=.3)
    p = Part(); w = '#b9ad97'                                                # stone trough for plants, 1.5 m long
    p.box(-.75, .75, 0, .1, -.2, .2, '#a89b84', .012); p.box(-.72, .72, .1, .42, -.18, .18, w, .015); p.box(-.77, .77, .42, .5, -.22, .22, '#c4b9a4', .014); p.box(-.7, .7, .495, .503, -.15, .15, '#33261a', 0)
    for x in (-.36, 0, .36): p.box(x - .13, x + .13, .17, .35, .175, .19, '#c4b9a4', .006)
    finish('trough', p, ground=True, dist=.3)
    p = Part(); m = '#23282b'                                                # a small round table and two bent-wood chairs
    p.lathe([(.71, .001), (.71, .31), (.735, .32), (.745, .31), (.745, .001)], 20, '#cfc8ba'); p.lathe([(.03, .035), (.2, .022), (.71, .022)], 8, m); p.lathe([(0, .2), (.02, .2), (.04, .03)], 14, m)
    for g in (-1, 1):
        cx = g * .62
        p.lathe([(.43, .001), (.43, .2), (.46, .205), (.465, .001)], 16, '#7a4f2c', at=(cx, 0, 0))
        for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)): p.tube([(cx + a * .19, 0, b * .19), (cx + a * .14, .44, b * .14)], .014, 5, '#4a2d18')
        p.tube([(cx + g * .15, .44, -.17), (cx + g * .21, .78, -.16), (cx + g * .24, .92, 0), (cx + g * .21, .78, .16), (cx + g * .15, .44, .17)], .014, 5, '#4a2d18'); p.tube([(cx + g * .17, .5, -.09), (cx + g * .22, .8, -.05), (cx + g * .22, .8, .05), (cx + g * .17, .5, .09)], .009, 4, '#4a2d18')
    p.lathe([(.745, .001), (.745, .045), (.75, .05), (.752, .02)], 10, '#e8e2d4', at=(.1, 0, .06)); p.lathe([(.752, .018), (.80, .028), (.80, .02), (.765, .001)], 10, '#b5532c', at=(.1, 0, .06))
    finish('seats', p, ground=True, dist=.35)

# ---------- plants ----------
def leaf_mesh(L, w, fold, bend):
    v, f = [], []; n = 6
    for i in range(n + 1): t = i / n; h = w * math.sin(PI * min(1, t ** .75)) * (1 - .15 * t); z = -bend * t * t * L; v += [(-h, t * L, z + fold * h), (0, t * L, z), (h, t * L, z + fold * h)]
    for i in range(n): a = i * 3; f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    m = bpy.data.meshes.new('l'); m.from_pydata(v, [], f)
    for p in m.polygons: p.use_smooth = True
    return m
def mat(name, col, vary, thin=.35):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); N = T.nodes.new; out = N('ShaderNodeOutputMaterial'); info = N('ShaderNodeObjectInfo'); r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*hexc(col), 1); r.color_ramp.elements[1].color = (*hexc(vary), 1)
    d = N('ShaderNodeBsdfDiffuse'); t = N('ShaderNodeBsdfTranslucent'); x = N('ShaderNodeMixShader'); x.inputs[0].default_value = thin; L = T.links.new
    L(info.outputs['Random'], r.inputs[0]); L(r.outputs[0], d.inputs[0]); L(r.outputs[0], t.inputs[0]); L(d.outputs[0], x.inputs[1]); L(t.outputs[0], x.inputs[2]); L(x.outputs[0], out.inputs[0]); return m
def sprigs():
    """two pictures of a small twig full of leaves, rendered with soft light: a street tree, and bougainvillea"""
    from PIL import Image
    res = 512; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 40; S.cycles.use_denoising = False; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = res; S.render.resolution_percentage = 100; S.view_settings.view_transform = 'Standard'
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .75; cells = []
    for kind in ('tree', 'boug'):
        clean(); rnd = random.Random(4 if kind == 'tree' else 9); cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.05; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 6); S.collection.objects.link(co); S.camera = co
        su = bpy.data.lights.new('s', 'SUN'); su.energy = 2.2; su.angle = .4; so = bpy.data.objects.new('s', su); so.rotation_euler = (-.5, .4, 0); S.collection.objects.link(so)
        green = mat('g', '#3f5a26', '#768d45') if kind == 'tree' else mat('g', '#4f7030', '#7c9a48'); pink = mat('p', '#8e1450', '#c93a86', .4); wood = mat('w', '#5b4a38', '#6b5844', 0)
        LM = [leaf_mesh(.17, .034, .5, .25), leaf_mesh(.15, .032, .7, .5), leaf_mesh(.19, .036, .3, .1)]; BM = [leaf_mesh(.13, .055, .5, .3), leaf_mesh(.14, .058, .4, .6)]
        def twig(p, a, L, dep):
            q = p; N_ = 7
            for i in range(N_):
                a2 = a + rnd.uniform(-.22, .22); r = q + Vector((math.sin(a2), math.cos(a2), rnd.uniform(-.25, .25))) * (L / N_)
                if max(abs(r.x), abs(r.y)) > .96: break
                pt = Part(); o = pt.tube([q, r], [.011 * (1 - .6 * i / N_) + .003] * 2, 5, '#ffffff'); o.data.materials.append(wood)
                for g in (-1, 1):
                    for rep in range(2 if kind == 'tree' else 1):
                        if max(abs(r.x), abs(r.y)) > .82: continue
                        fl = kind == 'boug' and rnd.random() < .62
                        for b in range(3 if fl else 1):
                            m = rnd.choice(BM if fl else LM); o = bpy.data.objects.new('l', m.copy()); o.data.materials.append(pink if fl else green); S.collection.objects.link(o); o.location = r + Vector((0, 0, rnd.uniform(-.1, .15)))
                            o.rotation_euler = (rnd.uniform(-.75, .75), rnd.uniform(-.8, .8), -(a2 + g * rnd.uniform(.35, 1.25)) + b * 2.1); s = rnd.uniform(.75, 1.2); o.scale = (s, s, s)
                if dep and i in (1, 2, 3, 4): twig(r, a2 + (1 if i % 2 else -1) * rnd.uniform(.6, 1.05), L * rnd.uniform(.5, .75), dep - 1)
                q = r
        twig(Vector((0, -.92, 0)), 0, 1.75, 2); twig(Vector((-.1, -.5, -.1)), -.9, 1.0, 1); twig(Vector((.1, -.55, -.1)), .95, 1.0, 1)
        S.render.filepath = f'/tmp/sprig_{kind}.png'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; bpy.ops.render.render(write_still=True); cells.append(np.array(Image.open(S.render.filepath).convert('RGBA'), 'f')); print('sprig', kind, 'filled', (cells[-1][..., 3] > 128).mean().round(2), flush=True)
    img = np.concatenate(cells, 1)
    # colour runs on under the see-through part, so no dark rims from small pictures
    from PIL import ImageFilter
    a = img[..., 3:] / 255; base = img[..., :3].copy(); done = np.zeros(a.shape[:2], bool); u8 = np.concatenate([img[..., :3] * a, a * 255], -1).astype('u1')
    for r in (2, 6, 20, 60):
        q = np.array(Image.fromarray(u8, 'RGBA').filter(ImageFilter.GaussianBlur(r)), 'f'); k = q[..., 3:]; m = (a[..., 0] < .5) & (k[..., 0] > 3) & ~done; base[m] = (q[..., :3] / np.maximum(k, 1) * 255)[m]; done |= m
    Image.fromarray(np.concatenate([np.clip(base, 0, 255), img[..., 3:]], -1).astype('u1'), 'RGBA').save(OUT + '/leaves.webp', quality=86, exact=True, method=6); clean()

def crown(name, tips, centre, cell, size, rnd, per, squash=.8, inner=.32, extra=None):
    """flat sprigs at the ends of the branches. Their light follows the whole crown, and they get darker towards its inside"""
    pos, nor, col, uv, idx = [], [], [], [], []; R = max((Vector(t) - centre).length for t in tips)
    for t in tips:
        for _ in range(per):
            p = Vector(t) + Vector((rnd.gauss(0, 1), rnd.gauss(0, .8), rnd.gauss(0, 1))) * size * (.95 if per > 7 else .6); d = p - centre; k = min(1, d.length / R); out = (d.normalized() + Vector((0, .35, 0))).normalized()
            f = (out * .8 + Vector((rnd.uniform(-1, 1), rnd.uniform(-.6, 1), rnd.uniform(-1, 1)))).normalized(); u = f.cross(Vector((rnd.uniform(-.4, .4), 1, rnd.uniform(-.4, .4)))).normalized(); v = u.cross(f) * (1 if rnd.random() < .7 else -1); s = size * rnd.uniform(.75, 1.25); u, v = u * s, v * s
            shade = (inner + (1 - inner) * k ** 1.6) * (.72 + .28 * max(0, min(1, .5 + d.y / R * .7))) * rnd.uniform(.74, 1.12); b = len(pos); n = (out * 1.3 + f * .55).normalized()
            for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): pos.append(p + u * x + v * y); nor.append(n); col.append((shade,) * 3); uv.append(((cell + .5 + x * .49) / 2, .5 + y * .49))
            idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    PARTS[name] = dict(n=len(pos), t=len(idx) // 3); g = lambda a: np.array([tuple(q) for q in a], 'f4')
    put(name, 'position', g(pos)); put(name, 'normal', np.round(np.c_[g(nor), np.zeros(len(nor))] * 127).astype('i1')); put(name, 'color', np.round(np.clip(np.c_[g(col), np.ones(len(col))], 0, 1) ** .5 * 255).astype('u1')); put(name, 'uv', g(uv)); put(name, 'index', np.array(idx, 'u2')); print(name, len(pos), 'points', len(idx) // 3, 'triangles')
def crown_tree(name, tips, size, rnd, lobes, per):
    """a tree top made of round clumps, like a real one: each clump is light on top and dark below, with gaps between them"""
    pos, nor, col, uv, idx = [], [], [], [], []; mid = sum(tips, Vector()) / len(tips); C = [max(tips, key=lambda t: t.y)]
    while len(C) < lobes: C.append(max(tips, key=lambda t: min((t - c).length for c in C) - .25 * (t - mid).length))
    C = [mid + (c - mid) * .8 for c in C] + [mid + Vector((0, .1, 0))]; low = min(c.y for c in C) - .8; high = max(c.y for c in C) + .8; R = max((c - mid).length for c in C) + .8
    for li, c in enumerate(C):
        r = rnd.uniform(.72, 1.0) if li < lobes else 1.15; tone = rnd.uniform(.86, 1.1)
        for k in range(per):
            y = 1 - 1.72 * (k + .5) / per; az = k * 2.39996 + li; h = math.sqrt(max(0, 1 - y * y)); d = Vector((h * math.cos(az), y, h * math.sin(az))); p = c + Vector((d.x, d.y * .74, d.z)) * r * rnd.uniform(.78, 1.04)
            out = (p - mid); far = min(1, out.length / R); n = (d * .75 + out.normalized() * .6 + Vector((0, .2, 0))).normalized()
            f = (d * .9 + Vector((rnd.uniform(-1, 1), rnd.uniform(-.5, .9), rnd.uniform(-1, 1))) * .8).normalized(); u = f.cross(Vector((rnd.uniform(-.7, .7), 1, rnd.uniform(-.7, .7)))).normalized(); v = u.cross(f) * (1 if rnd.random() < .6 else -1); s = size * rnd.uniform(.75, 1.3); u, v = u * s, v * s
            shade = (.3 + .7 * far ** 1.4) * (.5 + .5 * max(0, min(1, .55 + d.y * .6))) * (.68 + .32 * (p.y - low) / (high - low)) * tone * rnd.uniform(.85, 1.12) * 1.12; b = len(pos)
            for x, yy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): pos.append(p + u * x + v * yy); nor.append(n); col.append((shade,) * 3); uv.append(((.5 + x * .49) / 2, .5 + yy * .49))
            idx += [b, b + 1, b + 2, b, b + 2, b + 3]
    PARTS[name] = dict(n=len(pos), t=len(idx) // 3); g = lambda a: np.array([tuple(q) for q in a], 'f4')
    put(name, 'position', g(pos)); put(name, 'normal', np.round(np.c_[g(nor), np.zeros(len(nor))] * 127).astype('i1')); put(name, 'color', np.round(np.clip(np.c_[g(col), np.ones(len(col))], 0, 1) ** .5 * 255).astype('u1')); put(name, 'uv', g(uv)); put(name, 'index', np.array(idx, 'u2')); print(name, len(pos), 'points', len(idx) // 3, 'triangles')
def plants():
    rnd = random.Random(21); p = Part(); tips = []
    def grow(a, d, L, r, dep):
        n = (2, 2, 3, 5)[dep]; pts, rad = [a], [r]; q = a
        for i in range(n): d = (d + Vector((rnd.gauss(0, .13), rnd.gauss(.03, .06), rnd.gauss(0, .13)))).normalized(); q = q + d * (L / n); pts.append(q); rad.append(r * (1 - .45 * (i + 1) / n))
        p.tube(pts, rad, (3, 4, 6, 9)[dep], '#8a7660')
        if dep == 0: tips.append(q); tips.append(pts[-2]); return
        m = {3: 5, 2: 4, 1: 3}[dep]; off = rnd.uniform(0, 6.28)
        for k in range(m):
            az = off + 2 * PI * k / m + rnd.uniform(-.35, .35); up = rnd.uniform(.35, .85) if dep == 3 else rnd.uniform(.0, .7); e = (Vector((math.cos(az), 0, math.sin(az))) * math.cos(up) + Vector((0, 1, 0)) * math.sin(up) + d * .45).normalized()
            grow(pts[-1] if k % 2 == 0 or dep == 3 else pts[-2], e, L * rnd.uniform(.5, .66) if dep < 3 else 1.5 * rnd.uniform(.85, 1.15), rad[-1] * .72, dep - 1)
    grow(Vector((0, -.15, 0)), Vector((.05, 1, .02)), 2.6, .17, 3)
    p.lathe([(-.15, .3), (.02, .235), (.2, .185), (.5, .165)], 9, '#8a7660'); c = sum(tips, Vector()) / len(tips); finish('trunk', p, ground=True, dist=.6)
    print('tree', len(tips), 'tips, middle', tuple(round(v, 2) for v in c)); crown_tree('crown', tips, .3, rnd, 13, 78); crown_tree('crownlow', tips, .52, rnd, 9, 24)
    # bougainvillea in a pot: long arching shoots
    rnd = random.Random(5); p = Part(); tips = []
    for k in range(9):
        az = k * 2.4; a = Vector((0, .38, 0)); pts = [a]; L = rnd.uniform(.9, 1.55); lean = rnd.uniform(.12, .42)
        for i in range(1, 6): t = i / 5; pts.append(Vector((math.cos(az) * lean * t * L, .38 + L * (t - .22 * t * t), math.sin(az) * lean * t * L * .8))); 
        p.tube(pts, [.016 * (1 - .7 * i / 5) for i in range(6)], 4, '#6f5a45'); tips += pts[2:]
    finish('stems', p, ground=True, ao=False); crown('boug', tips, Vector((0, 1.05, 0)), 1, .19, rnd, 5, inner=.35); crown('shrub', [t * .86 for t in tips], Vector((0, .95, 0)), 0, .17, rnd, 5, inner=.35)

def climber():
    """bougainvillea growing up one side of a door and over it. The door is 1.24 m wide and 2.3 m high; y = 0 is the ground, z = 0 the wall"""
    rnd = random.Random(12); p = Part(); tips = []; root = [(-1.0, -.9, .12), (-.97, .7, .09), (-1.02, 1.5, .1), (-.9, 2.3, .1), (-.45, 2.85, .12), (.3, 3.0, .13), (1.0, 2.75, .12), (1.25, 2.35, .12)]
    p.tube(root, [.035, .032, .028, .025, .021, .017, .012, .007], 6, '#6f5a45')
    for a, b in zip(root[1:], root[2:]):
        a, b = Vector(a), Vector(b)
        for k in range(6):
            q = a.lerp(b, k / 6); hi = min(1, q.y / 2.6); w = .1 + .33 * hi ** 2; tips.append(q + Vector((rnd.uniform(-1, .45 if q.y < 2.4 else 1) * w, rnd.uniform(-.25, 1) * w, rnd.uniform(.02, .2 + .1 * hi))))
    finish('vinewood', p, wall=True, ground=True, ao=False); crown('vine', tips, Vector((-.2, 2.2, -.3)), 1, .23, rnd, 5, inner=.8)
def hedge():
    rnd = random.Random(8); tips = [Vector((x / 10, rnd.uniform(.58, .82), rnd.uniform(-.1, .1))) for x in range(-6, 7)] * 2; crown('hedge', tips, Vector((0, .3, 0)), 0, .15, rnd, 4, inner=.4)
    rnd = random.Random(12); tips = [Vector((x / 8, rnd.uniform(.62, 1.0), rnd.uniform(-.28, .28))) for x in range(-11, 12)] * 2; crown('bedgreen', tips, Vector((0, .35, 0)), 0, .21, rnd, 4, inner=.4)
def yard():
    w = '#b9ad97'; p = Part()                                                # raised stone bed for plants, 3.2 m long
    for z in (-.5, .5): p.box(-1.56, 1.56, -.3, .36, z - .09, z + .09, w, .012); p.box(-1.62, 1.62, .36, .44, z - .13, z + .13, '#cdc2ad', .014)
    for x in (-1.5, 1.5): p.box(x - .09, x + .09, -.3, .36, -.42, .42, w, .012); p.box(x - .13, x + .13, .362, .442, -.38, .38, '#cdc2ad', .014)
    p.box(-1.42, 1.42, .3, .345, -.42, .42, '#33261a', 0); finish('bed', p, ground=False, dist=.3)
    p = Part()                                                               # bench: two stone feet, wooden slats
    for x in (-.55, .55): p.box(x - .09, x + .09, -.25, .4, -.2, .2, w, .015); p.tube([(x, .4, -.17), (x, .62, -.21), (x, .84, -.25)], .018, 6, '#1b1d1f')
    for k in range(4): z = -.165 + k * .11; p.box(-.78, .78, .40, .435, z - .045, z + .045, ('#7a5230', '#6c4728')[k % 2], .008)
    for k in range(2): p.box(-.78, .78, .60 + k * .14, .69 + k * .14, -.225 - k * .025, -.198 - k * .025, ('#6c4728', '#7a5230')[k], .008)
    finish('bench', p, ground=True, dist=.3)
    k_ = '#1b1d1f'; p = Part(); p.lathe([(-.1, .075), (.05, .075), (.07, .055), (.68, .042), (.70, .058), (.74, .058), (.76, .036), (.79, .056), (.83, .062), (.87, .052), (.90, .001)], 10, k_)
    p.lathe([(.60, .0455), (.66, .0445)], 10, '#c9c4b4'); finish('post', p, ground=True, dist=.25)                                         # iron post on the kerb
    p = Part()                                                               # menu board that stands like a tent, with lines of chalk
    rnd = random.Random(3)
    for g in (-1, 1):
        M = Matrix.Translation((0, 0, g * .20)) @ Matrix.Rotation(-g * .2, 4, 'X')
        for q in (p.box(-.29, .29, .02, .96, -.012, .012, '#6d4526', .004), p.box(-.25, .25, .16, .91, g * .013 - .003, g * .013 + .003, '#1a1f1d', 0)): q.data.transform(M)
        for k in range(7):
            y = .82 - k * .085; w_ = (.17 if k == 0 else rnd.uniform(.09, .19)); q = p.box(-w_, w_, y - (.018 if k == 0 else .008), y + (.018 if k == 0 else .008), g * .017 - .001, g * .017 + .001, '#e8c36a' if k == 0 else '#c9cdc8', 0); q.data.transform(M)
    finish('board', p, ground=True, dist=.2)
    p = Part()                                                               # two rows of wooden crates with fruit and vegetables on a sloping stand
    for x in (-.9, .9): p.box(x - .03, x + .03, 0, .62, -.34, -.28, '#5c3d22', 0); p.box(x - .03, x + .03, 0, .34, .26, .32, '#5c3d22', 0)
    for r_, (y, z) in enumerate(((.36, .17), (.60, -.17))):
        for i in range(3):
            cx = -.62 + i * .62; M = Matrix.Translation((cx, y, z)) @ Matrix.Rotation(.38, 4, 'X'); w_ = '#a9814f'
            for q in (p.box(-.28, .28, 0, .02, -.17, .17, w_, 0), p.box(-.29, .29, 0, .13, .155, .175, w_, 0), p.box(-.29, .29, 0, .13, -.175, -.155, w_, 0), p.box(-.295, -.275, 0, .14, -.17, .17, w_, 0), p.box(.275, .295, 0, .14, -.17, .17, w_, 0)): q.data.transform(M)
            col = ('#c5341f', '#d98a1c', '#5f8a2a', '#7c2246', '#d9b62a', '#2f5f2a')[r_ * 3 + i]
            for a in range(5):
                for b_ in range(3):
                    f = p.lathe([(-.05, .001), (-.01, .055), (.045, .024), (.05, .001)], 5, col, (-.22 + a * .11 + (b_ % 2) * .02, .10 + rnd.uniform(-.012, .02), -.11 + b_ * .11)); f.data.transform(M)
    finish('crates', p, ground=True, dist=.2)
    p = Part(); n = 22; c = (1, 1, 1)                                         # closed roller shutter: rounded slats, a heavy bar at the foot, two locks
    pts = []
    for k in range(n): a = -.93 + 1.93 * k / n; h = 1.93 / n; pts += [(a, .004), (a + h * .2, .02), (a + h * .55, .026), (a + h * .88, .014)]
    p.mould(pts + [(1, .004), (1, 0), (-.93, 0)], -.97, .97, c); p.box(-.97, .97, -1, -.93, 0, .034, (.8, .8, .8), .004)
    for g in (-1, 1): p.box(g * .5 - .05, g * .5 + .05, -.985, -.945, .03, .052, (.35, .35, .35), 0)
    finish('roller', p, 'flat', wall=True, ao=False)
def corners():
    """cut stones up the corner of a house (1.7 m of them) and a flat column with a foot and a head"""
    for name, g in (('quoinl', 1), ('quoinr', -1)):
        p = Part()
        for i in range(4):
            x = sorted((-.05 * g, (.27 if i % 2 else .42) * g)); c = .95 if i % 2 else 1; p.box(x[0], x[1], i * .425 + .008, i * .425 + .417, -.02, .052, (c, c, c), 0)
        p.box(*sorted((-.045 * g, .2 * g)), 0, 1.7, -.02, .043, (.8, .8, .8), 0); finish(name, p, 'metres', wall=True)
    p = Part(); p.box(-1, 1, -.7, .74, -.02, .085, WH, 0)
    p.mould([(-1, 0), (-1, .13), (-.8, .13), (-.76, .118), (-.735, .1), (-.72, .1), (-.70, .085), (-.7, 0)], -1.05, 1.05, WH)
    p.mould([(.74, 0), (.74, .085), (.75, .105), (.77, .105), (.785, .09), (.85, .09), (.88, .11), (.92, .135), (.93, .15), (1, .15), (1, 0)], -1.05, 1.05, WH); finish('pila', p, 'column', wall=True)
clean(); sprigs(); windows(); corners(); shutters(); cooler(); awning(); roofs(); street(); plants(); climber(); hedge(); yard()
open(OUT + '/parts.bin', 'wb').write(blob); json.dump(PARTS, open(OUT + '/parts.json', 'w'), separators=(',', ':')); print('bytes', len(blob), os.path.getsize(OUT + '/leaves.webp'))
