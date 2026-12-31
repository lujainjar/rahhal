# The Roman Theatre with its square, the Odeon and the Husseini Mosque of Amman, modelled in Blender.
# Own models: places and outlines from the open map, looks from memory of photos; nothing is copied or downloaded.
# Run: <python with bpy 5.3> build_landmarks.py ../../public/landmarks      Out: landmarks.bin + landmarks.json
# Axes: x right, y up, z towards the seats (theatre, Odeon) or out of the front (mosque), metres. Numbers of the theatre are those of src/city/sites.js.
import os, sys, struct
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'street-parts', 'build_parts.py')).read().split("PARTS = {}; blob")[0]
exec(src)
rnd = random.Random(7); sin, cos = math.sin, math.cos
LIME, WARM, PALE, WORN, SLAB = '#e6dac2', '#d8c6a6', '#f0e7d6', '#cdbd9f', '#e9e2d3'
def tone(c, a=.07): f = 1 + rnd.uniform(-a, a); return tuple(min(1, v * f) for v in (hexc(c) if isinstance(c, str) else c))

class Mat(Part):
    """pieces of one material; B(kind) gives the list"""
class Site:
    def __init__(s, name): s.name = name; s.m = {}
    def __getitem__(s, k): return s.m.setdefault(k, Mat())
def place(o, M): o.data.transform(M); return o
def at(x, y, z, ry=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(ry, 4, 'Y')
def sheet(p, rows, col, smooth=False, jitter=0):
    """a surface through rows of points (all the same length)"""
    b = bmesh.new(); R = [[b.verts.new(q) for q in r] for r in rows]
    for a, c in zip(R, R[1:]):
        for k in range(len(a) - 1): b.faces.new((a[k], a[k + 1], c[k + 1], c[k]))
    o = p.bm(b, col, smooth=smooth)
    if jitter:
        for d in o.data.color_attributes['col'].data: f = 1 + rnd.uniform(-jitter, jitter); d.color = (d.color[0] * f, d.color[1] * f, d.color[2] * f, 1)
    return o
def arc(x, y, r, a0, a1, n): return [(x + cos(a0 + (a1 - a0) * k / n) * r, y + sin(a0 + (a1 - a0) * k / n) * r) for k in range(n + 1)]
def hole(x, y, w, h, kind='round', n=10):
    """outline of an opening: round or pointed top, square, or a circle (w wide)"""
    r = w / 2
    if kind == 'circle': return arc(x, y, r, 0, 2 * PI, 20)[:-1]
    if kind == 'square': return [(x - r, y), (x + r, y), (x + r, y + h), (x - r, y + h)]
    if kind == 'point': c = r * .55; R = r + c; t = math.acos(c / R); return [(x - r, y), (x + r, y)] + arc(x - c, y + h - R * sin(t), R, 0, t, 7)[:] + arc(x + c, y + h - R * sin(t), R, PI - t, PI, 7)[1:]
    return [(x - r, y), (x + r, y)] + arc(x, y + h - r, r, 0, PI, n)
def wall(p, outline, holes, z0, z1, col, bevel=0):
    """a flat wall with openings, pushed out from z0 to z1"""
    cu = bpy.data.curves.new('w', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = (z1 - z0) / 2
    for pts in [outline] + holes:
        s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for q, v in zip(s.points, pts): q.co = (v[0], v[1], 0, 1)
    o = bpy.data.objects.new('w', cu); S.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4); bmesh.ops.recalc_face_normals(b, faces=b.faces)
    for v in b.verts: v.co.z += (z0 + z1) / 2
    return p.bm(b, col, bevel)
def frame(p, pts_in, pts_out, z0, z1, col):
    """a raised band between two outlines with the same number of points (open at the foot)"""
    n = len(pts_in); return sheet(p, [[(*pts_in[k], z0) for k in range(n)], [(*pts_in[k], z1) for k in range(n)], [(*pts_out[k], z1) for k in range(n)], [(*pts_out[k], z0) for k in range(n)]], col)
def ragged(x0, x1, y0, hs):
    """outline of a ruined wall: heights hs from left to right, in steps of one stone"""
    w = (x1 - x0) / len(hs); o = [(x0, y0)]; o = [(x1, y0)]
    for k in range(len(hs) - 1, -1, -1): o += [(x0 + w * (k + 1), hs[k]), (x0 + w * k, hs[k])]
    return o + [(x0, y0)]
def ring(p, prof, a0, a1, n, col, jit=.05, closed=False):
    """a profile [(r, y)] turned round the middle; the angle is 0 at +z"""
    return sheet(p, [[(sin(a0 + (a1 - a0) * k / n) * r, y, cos(a0 + (a1 - a0) * k / n) * r) for k in range(n + 1)] for r, y in prof], col, jitter=jit)

def column(p, h, r, M, col=PALE, top=True, broken=0):
    """a Corinthian column: square foot, round mouldings, a shaft that swells a little, two rings of leaves and a thin square top"""
    c = tone(col, .05); H = h * (broken or 1); ob = [p.box(-r * 1.42, r * 1.42, 0, r * .42, -r * 1.42, r * 1.42, c, .02)]
    pts = [(r * .42, r * 1.36), (r * .55, r * 1.4), (r * .68, r * 1.34), (r * .74, r * 1.16), (r * .84, r * 1.14), (r * .92, r * 1.22), (r * 1.0, r * 1.18), (r * 1.06, r * 1.02)]
    y1 = H if broken else h - r * 2.5
    pts += [(r * 1.06 + (y1 - r * 1.06) * t, r * (1 - .15 * ((r * 1.06 + (y1 - r * 1.06) * t) / h) ** 1.7)) for t in (.33, .66, 1)]
    if broken: pts += [(H + r * .12, r * .55), (H + r * .05, .001)]
    else: pts += [(y1 + .02, r * .97), (y1 + r * .1, r * .97), (y1 + r * .12, r * .8), (y1 + r * 1.2, r * .86), (y1 + r * 2.1, r * 1.12), (y1 + r * 2.2, .001)]
    ob.append(p.lathe(pts, 16, c))
    if not broken and top:
        for tier, (n, ly, lh, out, off) in enumerate(((8, .16, 1.0, .34, 0), (8, .8, 1.0, .46, .5))):
            for k in range(n):
                a = 2 * PI * (k + off) / n; w = r * .34; y = y1 + r * ly; R0 = r * (.86 + .04 * tier)
                rows = [[(-w, y, R0), (0, y, R0 + r * .08), (w, y, R0)], [(-w * .95, y + r * lh * .6, R0 + r * .12), (0, y + r * lh * .6, R0 + r * .2), (w * .95, y + r * lh * .6, R0 + r * .12)], [(-w * .5, y + r * lh, R0 + r * out * .9), (0, y + r * lh * 1.02, R0 + r * out), (w * .5, y + r * lh, R0 + r * out * .9)], [(-w * .3, y + r * lh * .84, R0 + r * out * 1.15), (0, y + r * lh * .82, R0 + r * out * 1.2), (w * .3, y + r * lh * .84, R0 + r * out * 1.15)]]
                ob.append(place(sheet(p, rows, c, True), Matrix.Rotation(a, 4, 'Y')))
        for k in range(4): a = PI / 4 + k * PI / 2; ob.append(place(p.lathe([(-r * .1, .001), (-r * .1, r * .2), (r * .1, r * .2), (r * .1, .001)], 8, c, axis='Z'), Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y1 + r * 1.95, r * 1.34))))
        ob.append(p.box(-r * 1.28, r * 1.28, y1 + r * 2.2, h, -r * 1.28, r * 1.28, c, .02))
    for o in ob: place(o, M)
BEAM = [(0, -.42), (.24, -.42), (.25, -.45), (.48, -.45), (.5, -.52), (.56, -.52), (.6, -.44), (.92, -.44), (.98, -.56), (1.06, -.72), (1.14, -.78), (1.2, -.78), (1.2, .78), (1.14, .78), (1.06, .72), (.98, .56), (.92, .44), (.6, .44), (.56, .52), (.5, .52), (.48, .45), (.25, .45), (.24, .42), (0, .42)]
def beam(p, x0, x1, M, s=1, col=PALE):
    o = p.mould([(y * s, z * s) for y, z in BEAM], x0, x1, tone(col, .04)); return place(o, M)
def pediment(p, x, y, w, z, col, s=1):
    wall(p, [(x - w / 2, y), (x + w / 2, y), (x, y + w * .27)], [], z, z + .28 * s, col); 
    for g in (-1, 1): L = math.hypot(w / 2, w * .27); a = math.atan2(w * .27, w / 2); place(p.box(-.1, L + .06, -.02, .16 * s, 0, .46 * s, tone(col), .01), Matrix.Translation((x + g * w / 2, y, z)) @ (Matrix.Rotation(PI, 4, 'Y') @ Matrix.Translation((0, 0, -.46 * s)) if g > 0 else Matrix()) @ Matrix.Rotation(a, 4, 'Z'))
    p.box(x - w / 2 - .12, x + w / 2 + .12, y - .2 * s, y, z - .02, z + .46 * s, tone(col), .012)
def niche(p, d, x, y, w, h, z, col, deep=.55, trim=True):
    """a shallow niche standing on the face of a wall at depth z: dark back, frame round it"""
    n = 10; i, o = hole(x, y, w, h, n=n), hole(x, y, w + .5, h + .25, n=n)
    if trim: frame(p, [i[0]] + i[-1:1:-1] + [i[1]], [o[0]] + o[-1:1:-1] + [o[1]], z - .02, z + .09, tone(col))

# ---------------------------------------------------------------- the Roman Theatre
FL = .14      # the floor lies just above the footpaths of the map
ORCH, ROWS, TREAD, RISE, WALK, WALL, A = 8.6, (14, 20, 10), .76, .46, 2.4, 1.3, 1.62
def theatre(far=False):
    s = Site('theatre'); r, c = s['ruin'], s['cut']; d = s['dark']; N = 24 if far else 64
    y, q = .6, ORCH; prof = [(q, -.6), (q, y)]; ring(r, prof, -A, A, N, LIME); tiers = []
    for t, n in enumerate(ROWS):
        q0, y0 = q, y
        if far:
            ring(r, [(q, y), (q + n * TREAD, y + n * RISE), (q + n * TREAD + WALK, y + n * RISE)], -A, A, N, WORN, .02); q += n * TREAD; y += n * RISE
        else:
            for k in range(n):   # one bench: a hollow under the edge, a rounded edge, the seat
                wear = tone(LIME, .06); ring(r, [(q + .06, y - .1), (q + .06, y + RISE - .12), (q, y + RISE - .07), (q + .015, y + RISE), (q + TREAD + .2, y + RISE)], -A, A, N, wear, .055); q += TREAD; y += RISE
        if not far:
            m = 7 if t == 0 else 8      # stairs between the blocks of seats, two steps for each bench
            for k in range(m + 1):
                a = -A + .035 + (2 * A - .07) * k / m
                for e in range(n * 2):
                    rr = q0 + e * TREAD / 2; yy = y0 + e // 2 * RISE; h = RISE * (.5 if e % 2 == 0 else 1)
                    place(r.box(-.42, .42, yy, yy + h + .012, rr - .02, rr + TREAD / 2 + .02, tone(WORN), 0), Matrix.Rotation(a, 4, 'Y'))
        if not far: ring(c, [(q, y + .004), (q + WALK, y + .004)], -A, A, N, tone(SLAB), .04)
        tiers.append((q0, y0, q, y)); q += WALK
        if t < 2:
            if far: ring(r, [(q, y), (q, y + WALL)], -A, A, N, LIME)
            else:
                ring(r, [(q, y), (q, y + .12), (q + .05, y + .16), (q + .05, y + WALL - .2), (q - .06, y + WALL - .14), (q - .06, y + WALL - .03), (q, y + WALL), (q + .1, y + WALL)], -A, A, N, LIME)
                for a in ([-.95, -.32, .32, .95] if t == 0 else [-1.2, -.6, 0, .6, 1.2]):      # doors to the passages behind the seats
                    M = Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, y, q)) @ Matrix.Rotation(PI, 4, 'Y')
                    place(d.box(-.5, .5, 0, 1.1, -.02, .03, '#15110c', 0), M); place(frame_box(r, 1.0, 1.1), M)
            y += WALL
    # the wall at the very top, with the small shrine in the middle
    top = [(q, y), (q, y + 2.5), (q - .1, y + 2.56), (q - .1, y + 2.78), (q + 1.1, y + 2.78), (q + 1.1, y - 3.5)]; ring(r, top, -A, A, N, WARM)
    r.box(-4.2, 4.2, y - .1, y + 3.7, q - 1.2, q + 1.2, tone(WARM), .03) if far else None
    if not far:
        M = Matrix.Translation((0, y, q - .3)) @ Matrix.Rotation(PI, 4, 'Y'); ob = len(r.obs); od = len(d.obs)
        wall(r, [(-4.4, 0), (4.4, 0), (4.4, 3.6), (-4.4, 3.6)], [hole(0, .35, 1.7, 2.7), hole(-2.9, .7, 1.0, 1.9), hole(2.9, .7, 1.0, 1.9)], 0, .8, tone(LIME)); r.box(-4.55, 4.55, 3.6, 3.85, -.4, .95, tone(PALE), .02); pediment(r, 0, 3.85, 3.4, .1, PALE)
        for x in (-1.45, 1.45): column(r, 3.4, .2, Matrix.Translation((x, .1, 1.05)))
        r.box(-4.3, 4.3, 0, 3.5, -.6, -.1, tone(WORN), 0)
        for o in r.obs[ob:]: place(o, M)
    # the two end walls: they follow the slope of the seats and stop at each walkway
    pts = [(ORCH - .1, -1.4)]; pts += [(ORCH - .1, 1.5)]
    for q0, y0, q1, y1 in tiers: pts += [(q0, y0 + 1.0), (q1, y1 + 1.0), (q1 + WALK, y1 + 1.0)]
    pts += [(q + 1.1, y + 2.78), (q + 1.1, -1.4)]
    for g in (-1, 1):
        M = Matrix.Rotation(g * A, 4, 'Y') @ Matrix.Rotation(-PI / 2, 4, 'Y') @ Matrix.Translation((0, 0, 0 if g < 0 else -1.5)); k = len(r.obs)
        wall(r, [(a, b) for a, b in pts], [], 0, 1.5, tone(WARM, .02)); place(r.obs[-1], M)
        if not far:      # a coping of big stones along the slope
            for (a, b), (e, f) in zip(pts[1:-2], pts[2:-1]):
                L = math.hypot(e - a, f - b); m = max(1, round(L / 1.5)); t = math.atan2(f - b, e - a)
                if L > .6 and abs(t) < 1.2:
                    for j in range(m): place(r.box(L * j / m + .015, L * (j + 1) / m - .015, 0, .22, -.12, 1.62, tone(LIME), .02), M @ Matrix.Translation((a, b, 0)) @ Matrix.Rotation(t, 4, 'Z'))
    # the two towers with the vaulted side entrances, between the seats and the stage
    for g in (-1, 1):
        x0, x1 = sorted((g * 12.5, g * 24.4)); hs = [6.4, 6.4, 5.9, 6.4, 5.4, 4.9][::g]
        for z0, z1 in ((-8.7, -7.5), (-2.4, -1.4)): wall(r, ragged(x0, x1, -.6, hs), [], z0, z1, tone(WARM, .03))
        for X in (12.5, 23.3):      # the arches at both ends of the vault
            M = Matrix.Translation((g * X, 0, -4.95)) @ Matrix.Rotation(g * PI / 2, 4, 'Y'); o = wall(r, ragged(-2.6, 2.6, -.6, [4.9, 4.9]), [hole(0, -.55, 3.6, 4.7)], 0, 1.1, tone(WARM, .03)); place(o, M)
            if not far: i, o = hole(0, -.55, 3.6, 4.7), hole(0, -.55, 4.6, 5.2); f = frame(r, i[1:], o[1:], *((1.08, 1.2) if X > 20 else (.02, -.1)), tone(PALE)); place(f, M)
        for e in range(3): r.box(*sorted((g * 24.3, g * (24.75 + e * .4))), -1.2, FL - .02 - (e + 1) * .2, -7.4, -2.5, tone(LIME), 0)      # steps down to the path outside
        r.box(x0 + .05, x1 - .05, 4.45, 4.9, -7.6, -2.3, tone(WORN), 0)
    # floor in the middle and between seats and stage: pale slabs
    if not far:
        ring(c, [(1.2, FL), (5, FL), (ORCH + .05, FL)], -A - .06, A + .06, 40, SLAB, .05); ring(c, [(.01, FL + .02), (1.2, FL + .02), (1.2, FL)], 0, 2 * PI, 24, PALE, .02)
        for i in range(-8, 8):
            for z0, z1 in ((-9, -6.1), (-6.1, -3.1), (-3.1, 0)): c.box(i * 3 + .012, i * 3 + 2.988, -.4, FL + rnd.uniform(-.004, .004), z0 + .012, z1 - .012, tone(SLAB, .06), 0)
    else: c.box(-24, 24, -.4, FL, -9, 0, SLAB, 0); ring(c, [(.01, FL), (ORCH, FL)], -A, A, 16, SLAB)
    # the stage: 47 m wide, with niches along its front
    r.box(-23.6, 23.6, -.6, 1.3, -15.45, -9.25, tone(LIME), 0); r.box(-23.75, 23.75, 1.3, 1.45, -15.45, -8.85, tone(PALE), .03 if not far else 0)
    if not far:
        hs = []; k = 0
        for i in range(-8, 9):
            if i in (-6, 6): continue
            hs.append(hole(i * 2.65, .2, 1.15, .9, 'round' if i % 2 == 0 else 'square', 6))
        wall(r, [(-23.6, -.4), (23.6, -.4), (23.6, 1.3), (-23.6, 1.3)], hs, -9.25, -8.95, tone(WARM))
        for g in (-6, 6):
            for e in range(5): r.box(g * 2.65 - .8, g * 2.65 + .8, -.1, 1.45 - (e + 1) * .24, -8.95 + e * .3, -8.65 + e * .3, tone(LIME), .012)
        for i in range(-9, 9): c.box(i * 2.61 + .01, i * 2.61 + 2.6, 1.44, 1.465, -15.4, -9.0, tone(WORN, .08), 0)
    # the wall behind the stage: rebuilt up to about one floor, three doors, niches, pairs of columns with pieces of the beam on top
    hs = [6.8, 6.8, 6.2, 6.2, 5.6, 5.6, 5.0, 5.6, 5.6, 5.6, 5.6, 5.6, 5.0, 4.4, 5.6, 5.6, 6.2, 6.2, 5.6, 6.2, 6.8, 7.4, 7.4, 6.8]
    doors = [hole(0, 1.4, 2.6, 3.7), hole(-9.6, 1.4, 1.9, 3.0), hole(9.6, 1.4, 1.9, 3.0)]
    small = [] if far else [hole(x, 2.5, 1.1, 1.9) for x in (-19.6, -16.4, -12.9, -6.2, 6.2, 12.9, 16.4, 19.6)]
    wall(r, ragged(-24.4, 24.4, -.6, hs), doors + small, -17.0, -15.75, tone(WARM, .02))
    if far:
        for x in (-20, -14.6, -4, 4, 14.6, 20): r.box(x - .4, x + .4, 1.4, 6.6, -15.2, -14.4, PALE, 0)
    else:
        for h in small: r.box(h[0][0] - .05, h[1][0] + .05, 2.4, 4.5, -17.0, -16.7, tone(WORN), 0)
        for x, w, hh in ((0, 2.6, 3.7), (-9.6, 1.9, 3.0), (9.6, 1.9, 3.0)):
            i, o = hole(x, 1.4, w, hh), hole(x, 1.4, w + .9, hh + .45); frame(r, i[1:], o[1:], -15.77, -15.55, tone(PALE))
        for k in range(len(hs)):   # the top course: loose big stones
            if rnd.random() < .8: w = 48.8 / len(hs); x = -24.4 + w * k; r.box(x + .04, x + w - .04, hs[k] - .02, hs[k] + rnd.uniform(.12, .42), -16.95, -15.8, tone(LIME, .1), .03)
        for a, b, hh, cut in ((-21.6, -18, 5.4, 0), (-14.6, -11.4, 5.4, 0), (-4.4, -2.4, 5.4, 0), (2.4, 4.4, 5.4, 0), (11.4, 14.6, 5.4, .5), (18, 21.6, 5.4, 0)):
            r.box(a - .8, b + .8, 1.45, 2.0, -15.75, -14.15, tone(LIME), .02)
            for x in (a, b): column(r, hh, .33, Matrix.Translation((x, 2.0, -14.9)), broken=cut if x == b else 0)
            if not cut: beam(r, a - .75, b + .75, Matrix.Translation((0, 2.0 + hh, -14.95)), .82)
        for k in range(26):       # fallen blocks beside the stage
            g = rnd.choice((-1, 1)); x = g * rnd.uniform(26, 31); z = rnd.uniform(-17, -6); w, h, e = rnd.uniform(.4, .8), rnd.uniform(.3, .6), rnd.uniform(.35, .6); place(r.box(-w, w, -.25, h, -e, e, tone(LIME, .1), .03), at(x, 0, z, rnd.uniform(0, 3)))
    return s
def frame_box(p, w, h):
    i, o = hole(0, 0, w, h, 'round', 8), hole(0, 0, w + .4, h + .2, 'round', 8); return frame(p, i[1:], o[1:], -.02, .1, tone(PALE))
# ---------------------------------------------------------------- the square in front: big pale slabs with a grid of lines, and the row of columns
def square(far=False):
    s = Site('square'); c, r = s['cut'], s['ruin']; W, Z0, Z1, Y = 34, -19.5, -84, .16
    r.box(-W, W, -3.2, Y - .02, Z1, Z0, WARM, 0)
    if far: sheet(c, [[(-W, Y, Z1), (-W, Y, Z0)], [(W, Y, Z1), (W, Y, Z0)]], SLAB)
    else:
        n, m = 15, 14; dx, dz = 2 * W / n, (Z0 - Z1) / m
        for i in range(n):
            for j in range(m): x, z = -W + i * dx, Z1 + j * dz; sheet(c, [[(x + .22, Y, z + .22), (x + .22, Y, z + dz - .22)], [(x + dx - .22, Y, z + .22), (x + dx - .22, Y, z + dz - .22)]], tone('#d2c7b0', .06))
        for i in range(n + 1): x = -W + i * dx; sheet(c, [[(x - .22, Y, Z1), (x - .22, Y, Z0)], [(x + .22, Y, Z1), (x + .22, Y, Z0)]], '#f6f1e6')
        for j in range(m + 1): z = Z1 + j * dz; sheet(c, [[(-W, Y + .002, z - .22), (-W, Y + .002, z + .22)], [(W, Y + .002, z - .22), (W, Y + .002, z + .22)]], '#f6f1e6')
        for e in range(4): pass
    # the colonnade of the old forum: eight-metre columns, some with the beam still on them
    H = 8.0; z = -22.2
    r.box(-31, 31, -.5, Y + .3, z - 1.2, z + 1.2, tone(LIME), 0 if far else .03)
    cols = [k for k in range(-7, 8) if k not in (3,)]
    for k in cols:
        x = k * 4.2; low = {-5: .42, 5: .55, 7: .3}.get(k, 0)
        if far: r.box(x - .42, x + .42, Y + .3, Y + .3 + H * (low or 1), z - .42, z + .42, PALE, 0)
        else: column(r, H, .5, Matrix.Translation((x, Y + .3, z)), broken=low)
    for a, b in ((-4, -2), (-1, 1)): 
        if far: r.box(a * 4.2 - .6, b * 4.2 + .6, Y + .3 + H, Y + 1.5 + H, z - .5, z + .5, PALE, 0)
        else:
            for k in range(a, b): beam(r, k * 4.2 + .01 - (.7 if k == a else 0), (k + 1) * 4.2 - .01 + (.7 if k == b - 1 else 0), Matrix.Translation((0, Y + .3 + H, z)))
    if not far:      # stone benches round the edge
        for g in (-1, 1):
            for k in range(6): zz = -34 - k * 8.5; c.box(g * (W - 1.6) - .32, g * (W - 1.6) + .32, Y + .34, Y + .46, zz - 1.4, zz + 1.4, tone(PALE), .025); [r.box(g * (W - 1.6) - .24, g * (W - 1.6) + .24, Y, Y + .34, zz + e - .2, zz + e + .2, tone(WARM), .015) for e in (-1, 1)]
    return s
# ---------------------------------------------------------------- the Odeon
def odeon(far=False):
    s = Site('odeon'); r, c, d = s['ruin'], s['cut'], s['dark']; N = 16 if far else 56; A2 = 1.571; q, y = 5.6, .5
    ring(r, [(q, -.6), (q, y)], -A2, A2, N, LIME)
    for t, n in enumerate((9, 6)):
        if far: ring(r, [(q, y), (q + n * .74, y + n * .44), (q + n * .74 + .9, y + n * .44)], -A2, A2, N, WORN); q += n * .74; y += n * .44
        else:
            q0, y0 = q, y
            for k in range(n): ring(r, [(q + .06, y - .1), (q + .06, y + .32), (q, y + .37), (q + .015, y + .44), (q + .94, y + .44)], -A2, A2, N, tone(LIME, .06), .055); q += .74; y += .44
            for k in range(5):
                a = -A2 + .06 + (2 * A2 - .12) * k / 4
                for e in range(n * 2): rr = q0 + e * .37; yy = y0 + e // 2 * .44; place(r.box(-.36, .36, yy, yy + .44 * (.5 if e % 2 == 0 else 1) + .012, rr - .02, rr + .39, tone(WORN), 0), Matrix.Rotation(a, 4, 'Y'))
            ring(c, [(q, y + .004), (q + .9, y + .004)], -A2, A2, N, SLAB)
        q += .9
    # wall round the back, thick and a little ruined on top
    ring(r, [(q, y), (q, y + 1.7), (q + 1.5, y + 1.7), (q + 1.5, -3)], -A2, A2, N, WARM); Q = q + 1.5
    if not far:
        for k in range(34):
            if rnd.random() < .72: a = -A2 + 2 * A2 * (k + .5) / 34; place(r.box(-.72, .72, y + 1.68, y + rnd.uniform(1.85, 2.6), q + .08, Q - .1, tone(LIME, .1), .03), Matrix.Rotation(a, 4, 'Y'))
        for k in range(9):       # blind arches along the outside
            a = -A2 + .28 + (2 * A2 - .56) * k / 8; M = Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, 0, Q - .02)); place(d.box(-.8, .8, -.2, 2.3, -.02, .03, '#1a1510', 0), M); i, o = hole(0, -.2, 1.6, 3.2), hole(0, -.2, 2.4, 3.6); place(frame(r, i[1:], o[1:], -.02, .16, tone(LIME)), M)
            i = hole(0, -.2, 1.6, 3.2); place(wall(d, i, [], 0, .02, '#1a1510'), M)
    # vaulted side entrances with the end of the seats on top
    for g in (-1, 1):
        x0, x1 = sorted((g * 5.7, g * Q)); m = 10; o = [(x0, -.6), (x1, -.6)]
        top = [(5.7, 3.3), (8.2, 3.3), (9.4, 3.9), (12.2, 5.7), (13.4, 5.7), (Q - 1.5, y + .6), (Q - 1.5, y + 1.7), (Q, y + 1.7)]; top = [(g * a, b) for a, b in top]; 
        pts = [(top[0][0], -.6)] + top + [(top[-1][0], -.6)]
        wall(r, pts, [hole(g * 7.3, -.5, 1.9, 3.1)], -.9, .25, tone(WARM, .03))
        if not far: i, oo = hole(g * 7.3, -.5, 1.9, 3.1), hole(g * 7.3, -.5, 2.7, 3.5); frame(r, i[1:], oo[1:], -1.0, -.88, tone(PALE)); d.box(g * 7.3 - 1, g * 7.3 + 1, -.5, 2.7, .3, .34, '#15110c', 0)
    # stage and the wall behind it: three doors, niches between them, a plain beam on top
    r.box(-14, 14, -.6, 1.0, -6.6, -2.9, tone(LIME), 0); c.box(-14.1, 14.1, 1.0, 1.12, -6.6, -2.75, tone(WORN), 0 if far else .02)
    ds = [hole(0, 1.05, 2.0, 3.2), hole(-6.4, 1.05, 1.7, 2.8), hole(6.4, 1.05, 1.7, 2.8)]; ns = [] if far else [hole(x, 2.0, .95, 1.7) for x in (-10.9, -8.9, -4.0, -2.2, 2.2, 4.0, 8.9, 10.9)]
    wall(r, ragged(-Q, Q, -2.6, [7.6, 7.6, 7.1, 7.1, 6.6, 6.6, 6.6, 6.6, 7.1, 6.6, 7.1, 7.6]), ds + ns, -8.0, -6.6, tone(WARM, .02))
    if not far:
        for h in ns: r.box(h[0][0] - .05, h[1][0] + .05, 1.9, 3.8, -8.0, -7.1, tone(WORN), 0)
        for x, w, hh in ((0, 2.0, 3.2), (-6.4, 1.7, 2.8), (6.4, 1.7, 2.8)): i, o = hole(x, 1.05, w, hh), hole(x, 1.05, w + .8, hh + .4); frame(r, i[1:], o[1:], -6.62, -6.44, tone(PALE)); frame(r, [(a, b) for a, b in i[1:]], o[1:], -8.0, -8.16, tone(PALE))
        for y0 in (5.5,): place(r.mould([(0, 0), (0, .1), (.12, .1), (.16, .2), (.26, .3), (.34, .3), (.34, 0)], -13.6, 13.6, tone(PALE)), Matrix.Translation((0, y0, -6.6)))
        for k in range(20):
            if rnd.random() < .7: x = -Q + (2 * Q) * k / 20; r.box(x + .05, x + 1.6, 6.55, 6.6 + rnd.uniform(.3, .9), -7.9, -6.7, tone(LIME, .1), .03)
        for x in (0, -6.4, 6.4): [r.box(x - 1.2, x + 1.2, -2.4, 1.05 - e * .21, -8.3 - e * .34, -7.96 - e * .34, tone(LIME), 0) for e in range(6)]
    ring(c, [(.01, .04), (3, .045), (5.65, .04)], -A2, A2, 30 if not far else 10, '#efe9dc', .03); c.box(-5.7, 5.7, -.3, .04, -2.9, 0, tone('#efe9dc'), 0)
    return s
# ---------------------------------------------------------------- the Grand Husseini Mosque
CREAM, ROSE, SAND, DARK = '#fff6e4', '#efbd98', '#f3e3c4', '#141a1d'
def minaret(s, x, z, H, r, tall):
    c, d = s['cut'], s['dark']; n = 20; M = Matrix.Translation((x, 0, z)); O = []
    def L(pts, col=CREAM, k=c, n=n): O.append(k.lathe(pts, n, tone(col, .03)))
    b = r * 1.28; O.append(c.box(-b, b, -3, 9.6, -b, b, tone(CREAM), .05)); O.append(c.box(-b - .12, b + .12, 9.6, 9.95, -b - .12, b + .12, tone(ROSE), .03))
    L([(9.95, b * .98), (11.2, r * 1.03), (11.35, r * 1.1), (11.6, r * 1.1), (11.75, r)], n=8 if False else n)
    def balcony(y, a):       # rings of small carved brackets that carry the balcony, then a pierced parapet
        L([(y, a), (y + .3, a * 1.12), (y + .32, a * 1.2), (y + .7, a * 1.32), (y + .72, a * 1.42), (y + 1.15, a * 1.62), (y + 1.3, a * 1.66), (y + 1.3, a * .6)], SAND)
        for t, (yy, rr, m) in enumerate(((y + .28, a * 1.2, 16), (y + .68, a * 1.42, 20))):
            for k in range(m): O.append(place(c.box(-.1, .1, -.34, .02, -.16, .06, tone(PALE), 0), Matrix.Rotation(2 * PI * (k + .5 * t) / m, 4, 'Y') @ Matrix.Translation((0, yy, rr))))
        for k in range(12): O.append(place(c.box(-a * .4, a * .4, 0, .82, -.07, .07, tone(CREAM), 0), Matrix.Rotation(2 * PI * k / 12, 4, 'Y') @ Matrix.Translation((0, y + 1.3, a * 1.56)))); O.append(place(d.box(-a * .16, a * .16, .2, .62, .07, .085, DARK, 0), Matrix.Rotation(2 * PI * k / 12, 4, 'Y') @ Matrix.Translation((0, y + 1.3, a * 1.56)))); O.append(place(c.box(-.1, .1, 0, 1.0, -.11, .11, tone(ROSE), 0), Matrix.Rotation(2 * PI * (k + .5) / 12, 4, 'Y') @ Matrix.Translation((0, y + 1.3, a * 1.6))))
    y1 = H * (.56 if tall else .62); L([(11.7, r), (y1, r * .93)])
    for y in ((y1 - 11.7) * .35 + 11.7, (y1 - 11.7) * .7 + 11.7): L([(y, r * .95), (y + .05, r * 1.05), (y + .3, r * 1.05), (y + .35, r * .95)], ROSE)
    for k in range(4): O.append(place(d.box(-.16, .16, 0, 1.1, -.02, .03, DARK, 0), Matrix.Rotation(k * PI / 2, 4, 'Y') @ Matrix.Translation((0, 11.7 + (y1 - 11.7) * .52, r * .965))))
    balcony(y1, r * .93); y = y1 + 1.3; a = r * .78
    if tall: y2 = H * .78; L([(y, a), (y2, a * .95)]); balcony(y2, a * .95); y = y2 + 1.3; a = r * .6
    yl = y + 2.7      # the lantern: small arches all round, then a pointed cap
    L([(y, a * 1.02), (y + .5, a * 1.02), (y + .5, a * .8)]); L([(yl - .4, a * .8), (yl - .4, a * 1.06), (yl, a * 1.1), (yl + .15, a * 1.22), (yl + .32, a * 1.22), (yl + .32, a * .5)], SAND); L([(y + .4, a * .55), (yl, a * .55)], DARK, d, 8)
    for k in range(8): O.append(place(c.lathe([(y + .5, .13), (yl - .35, .11)], 6, tone(CREAM)), Matrix.Rotation(2 * PI * k / 8, 4, 'Y') @ Matrix.Translation((0, 0, a * .9))))
    h = H - yl - .3; L([(yl + .3, a * 1.0), (yl + .3 + h * .16, a * .96), (yl + .3 + h * .4, a * .66), (yl + .3 + h * .7, a * .3), (yl + .3 + h, .03)], SAND); g = s['lead']; O.append(g.lathe([(H - .1, .05), (H + .3, .2), (H + .55, .05), (H + .8, .13), (H + 1, .04), (H + 1.9, .015)], 8, '#8a6a2c'))
    for o in O: place(o, M)
def merlon(p, x, y, z, w, h, col, M=None):
    k = .5 * w; o = wall(p, [(x - k, y), (x + k, y), (x + k, y + h * .42), (x + k * .62, y + h * .5), (x + k * .7, y + h * .72), (x + k * .35, y + h * .94), (x, y + h), (x - k * .35, y + h * .94), (x - k * .7, y + h * .72), (x - k * .62, y + h * .5), (x - k, y + h * .42)], [], z - .2, z + .2, tone(col, .05)); return place(o, M) if M else o
FORE = [(-26, 0), (21.4, 0), (21.4, 1.4), (16, 6.2), (10.5, 11.6), (5, 14.8), (-1, 17.6), (-7, 19.4), (-13, 19.8), (-26, 19.8)]      # the forecourt: up to the pavement of the street, which runs at an angle
def lay(p, F): place(p.obs[-1], Matrix.Translation((0, 0, F)) @ Matrix.Rotation(PI / 2, 4, 'X'))
def husseini(far=False):
    s = Site('husseini'); c, r, d = s['cut'], s['ruin'], s['dark']; W, D, F, H, B = 41.5, 44.6, 22.3, 8.4, 6.0; HH = 11.0; Y = -4.5
    windows = [x * g for x in (9.4, 14.6) for g in (-1, 1)]
    if far:
        c.box(-W / 2, W / 2, Y, H, F - .9, F, CREAM, 0); c.box(-B, B, Y, HH, F - .9, F + .5, CREAM, 0); d.box(-3.4, 3.4, 0, 6.2, F + .5, F + .55, '#4a4338', 0); c.box(-W / 2, W / 2, H, H + .8, F - .5, F - .1, ROSE, 0)
        for g in (-1, 1): c.box(*sorted((g * (W / 2 - 1), g * W / 2)), Y, 7.6, -D / 2, F - .9, CREAM, 0)
        c.box(-W / 2, W / 2, Y, 7.6, -D / 2, -D / 2 + 1, CREAM, 0); c.box(-W / 2 + 1, W / 2 - 1, 5.8, 6.8, -D / 2 + 1, 2, SAND, 0); c.box(-W / 2 + 1, W / 2 - 1, 5.2, 6.2, F - 8, F - .9, SAND, 0); c.box(-W / 2 + 1, W / 2 - 1, -.3, 0, 2, F - 8, SLAB, 0)
        for x, z, HT, R in ((17.6, 17.4, 36, 1.75), (-17.6, 17.4, 26, 1.6)): c.lathe([(Y, R * 1.3), (10, R * 1.3), (11, R), (HT * .6, R * .93), (HT * .6 + 1, R * 1.5), (HT * .6 + 2, R * 1.5), (HT * .6 + 2, R * .75), (HT * .82, R * .7), (HT * .84, R), (HT, .05)], 8, CREAM)
        wall(r, FORE, [], 0, 5, SLAB); lay(r, F); return s
    # front: two wings with doors below and pairs of windows above
    for g in (-1, 1):
        x0, x1 = sorted((g * B, g * W / 2)); hs = [hole(g * 8.6, 0, 2.0, 3.3, 'square'), hole(g * 8.6, 5.95, 1.25, 0, 'circle'), hole(g * 17.2, 0, 1.8, 3.1, 'square')]
        for x in (11.9, 13.5): hs += [hole(g * x, 5.5, .95, 1.95, 'point'), hole(g * x, 1.1, .95, 2.15, 'point')]
        for x in (16.4, 18.0): hs += [hole(g * x, 5.5, .95, 1.95, 'point')]
        wall(c, [(x0, Y), (x1, Y), (x1, H), (x0, H)], hs, F - .9, F, tone(CREAM, .015)); d.box(x0 + .3, x1 - .3, -.2, 7.8, F - .62, F - .56, DARK, 0)
        for x in (8.6, 17.2):      # doors: carved frame, a lintel of rose stone, wooden leaves
            w = 1.0 if x == 8.6 else .9; h = 3.3 if x == 8.6 else 3.1; X = g * x; [c.box(*sorted((X + e * w, X + e * (w + .34))), 0, h + .02, F - .02, F + .13, tone(PALE), .02) for e in (-1, 1)]; c.box(X - w - .5, X + w + .5, h, h + .5, F - .02, F + .17, tone(ROSE), .02); c.box(X - w - .62, X + w + .62, h + .5, h + .66, F - .02, F + .3, tone(PALE), .02)
            for e in (-1, 1): d.box(*sorted((X + e * .03, X + e * w)), 0, h, F - .5, F - .42, '#3a2212', 0); [d.box(*sorted((X + e * .18, X + e * (w - .14))), .25 + k * 1.0, 1.05 + k * 1.0, F - .43, F - .39, '#4d2f1a', .01) for k in range(3)]
        for x, y in [(11.9, 5.5), (13.5, 5.5), (11.9, 1.1), (13.5, 1.1), (16.4, 5.5), (18.0, 5.5)]:      # window: rose stones round the arch, a sill, glass bars
            X = g * x; h = 1.95 if y > 3 else 2.15; i, o = hole(X, y, .95, h, 'point'), hole(X, y, 1.42, h + .3, 'point'); n = len(i); m = [k for k in range(1, n)]
            up = [k for k in m if i[k][1] > y + h * .45] ; frame(c, [i[k] for k in m], [o[k] for k in m], F - .02, F + .09, tone(ROSE)); c.box(X - .8, X + .8, y - .16, y, F - .02, F + .2, tone(PALE), .015)
            d.box(X - .02, X + .02, y, y + h - .1, F - .5, F - .46, '#6d6a60', 0); [d.box(X - .47, X + .47, y + e, y + e + .035, F - .5, F - .46, '#6d6a60', 0) for e in (.5, 1.0, 1.5)]
        X = g * 8.6     # round window with a star
        for r0, r1, col in ((.625, .85, PALE), (.85, 1.05, ROSE)): i, o = arc(X, 5.95, r0, 0, 2 * PI, 24), arc(X, 5.95, r1, 0, 2 * PI, 24); frame(c, i, o, F - .02, F + (.14 if r0 < .7 else .08), tone(col))
        for k in range(4): place(c.box(-.6, .6, -.05, .05, -.05, .05, tone(PALE), 0), Matrix.Translation((X, 5.95, F - .3)) @ Matrix.Rotation(k * PI / 4, 4, 'Z'))
        # a carved band in the middle, a moulding on top, then the small battlements
        c.box(x0, x1, 4.42, 4.95, F - .02, F + .07, tone(ROSE), 0); n = round((x1 - x0) / .46)
        for k in range(n): xx = x0 + (k + .5) * (x1 - x0) / n; place(c.box(-.13, .13, -.13, .13, 0, .06, tone(PALE), 0), Matrix.Translation((xx, 4.685, F + .06)) @ Matrix.Rotation(PI / 4, 4, 'Z'))
        for y in (4.3, 4.95): c.box(x0, x1, y, y + .12, F - .02, F + .16, tone(PALE), .015)
        place(c.mould([(0, 0), (0, .08), (.1, .1), (.18, .24), (.3, .3), (.42, .3), (.42, 0)], x0, x1, tone(PALE)), Matrix.Translation((0, H - .42, F))); c.box(x0, x1, H - .02, H + .12, F - .7, F + .1, tone(CREAM), 0)
        n = round((x1 - x0) / .86)
        for k in range(n): merlon(c, x0 + (k + .5) * (x1 - x0) / n, H + .1, F - .25, .62, .95, ROSE if k % 2 else SAND)
    # the high middle with the big arch: four rings, one inside the other, a round window and the great door
    R = 3.5; cy = 5.0; wall(c, [(-B, Y), (B, Y), (B, HH), (-B, HH)], [hole(0, 0, 2 * R, cy + R, n=24)], F - .9, F + .55, tone(CREAM, .015))
    for k, (r0, r1, z, col) in enumerate(((3.5, 3.95, .72, ROSE), (3.95, 4.3, .64, PALE), (4.3, 4.75, .78, SAND))): i, o = hole(0, 0, 2 * r0, cy + r0, n=24), hole(0, 0, 2 * r1, cy + r1, n=24); frame(c, i[1:] , o[1:], F + .5, F + z, tone(col))
    for k in range(17): a = PI * (k + .5) / 17; place(c.box(-.05, .05, -.2, .2, 0, .06, tone(PALE if k % 2 else ROSE), 0), Matrix.Translation((cos(a) * 3.72, cy + sin(a) * 3.72, F + .71)) @ Matrix.Rotation(a - PI / 2, 4, 'Z'))
    zb = F - .75; wall(c, hole(0, 0, 2 * R + .1, cy + R + .05, n=24), [hole(0, 0, 2.7, 4.0, 'square'), hole(0, 6.35, 1.7, 0, 'circle')], zb - .3, zb, tone(SAND, .02)); d.box(-1.6, 1.6, 0, 7.6, zb - .45, zb - .36, DARK, 0)
    for r0, r1, col in ((.85, 1.12, PALE), (1.12, 1.38, ROSE)): i, o = arc(0, 6.35, r0, 0, 2 * PI, 28), arc(0, 6.35, r1, 0, 2 * PI, 28); frame(c, i, o, zb - .02, zb + (.14 if r0 < 1 else .08), tone(col))
    for k in range(4): place(c.box(-.82, .82, -.055, .055, -.05, .05, tone(PALE), 0), Matrix.Translation((0, 6.35, zb - .2)) @ Matrix.Rotation(k * PI / 4, 4, 'Z'))
    for e in (-1, 1): d.box(*sorted((e * .03, e * 1.35)), 0, 4.0, zb - .34, zb - .24, '#3a2212', 0); [d.box(*sorted((e * .2, e * 1.18)), .3 + k * 1.2, 1.3 + k * 1.2, zb - .25, zb - .2, '#4d2f1a', .012) for k in range(3)]; c.box(*sorted((e * 1.35, e * 1.7)), 0, 4.0, zb - .02, zb + .14, tone(PALE), .02); c.lathe([(0, .3), (.25, .3), (.3, .22), (4.2, .19), (4.3, .28), (4.6, .36), (4.75, .36), (4.75, .01)], 12, tone(PALE), at=(e * 3.15, 0, F - .1))
    c.box(-1.9, 1.9, 4.0, 4.5, zb - .02, zb + .18, tone(ROSE), .02); place(c.mould([(0, 0), (0, .1), (.12, .12), (.22, .28), (.36, .36), (.5, .36), (.5, 0)], -B - .1, B + .1, tone(PALE)), Matrix.Translation((0, HH - .5, F + .55))); c.box(-B, B, HH - .02, HH + .14, F - .6, F + .6, tone(CREAM), 0)
    for e in (-1, 1): c.box(*sorted((e * 5.2, e * B)), Y, HH - .5, F + .5, F + .68, tone(CREAM), .03)
    for k in range(14): merlon(c, -B + (k + .5) * 2 * B / 14, HH + .1, F + .1, .62, 1.05, ROSE if k % 2 else SAND)
    # sides and back with tall windows, flat roofs, an inner yard with arches
    for g in (-1, 1):
        M = Matrix.Translation((g * W / 2, 0, 0)) @ Matrix.Rotation(g * PI / 2, 4, 'Y'); L = D - .9; hs = []; k0 = len(c.obs); d0 = len(d.obs)
        for k in range(9): x = -L / 2 + (k + .5) * L / 9; hs.append(hole(x, 2.2, 1.35, 3.4, 'point'))
        wall(c, [(-L / 2, Y), (L / 2, Y), (L / 2, 7.6), (-L / 2, 7.6)], hs, -.9, 0, tone(CREAM, .015)); d.box(-L / 2 + .3, L / 2 - .3, 1.8, 6, -.6, -.55, DARK, 0)
        for h in hs: x = (h[0][0] + h[1][0]) / 2; i, o = hole(x, 2.2, 1.35, 3.4, 'point'), hole(x, 2.2, 1.95, 3.75, 'point'); frame(c, i[1:], o[1:], -.02, .1, tone(ROSE)); c.box(x - 1.1, x + 1.1, 2.0, 2.2, -.02, .2, tone(PALE), .015)
        c.box(-L / 2, L / 2, 7.6, 7.85, -1, .18, tone(PALE), .02); c.box(-L / 2, L / 2, 0, .3, -.02, .12, tone(SAND), .02); n = round(L / 1.15)
        for k in range(n): merlon(c, -L / 2 + (k + .5) * L / n, 7.83, -.3, .72, .85, ROSE if k % 2 else SAND)
        for o in c.obs[k0:] + d.obs[d0:]: place(o, M @ Matrix.Translation((g * .45, 0, 0)))
    c.box(-W / 2, W / 2, Y, 7.8, -D / 2, -D / 2 + .9, tone(CREAM), 0)
    c.box(-W / 2 + .8, W / 2 - .8, 6.2, 6.8, -D / 2 + .8, 2, tone(SAND), 0); c.box(-W / 2 + .8, W / 2 - .8, 5.6, 6.2, 14.6, F - .8, tone(SAND), 0); c.box(-W / 2 + .8, W / 2 - .8, -.3, .02, 2, 14.6, tone(SLAB), 0)
    wall(c, [(-W / 2 + .9, 0), (W / 2 - .9, 0), (W / 2 - .9, 6.8), (-W / 2 + .9, 6.8)], [hole(-17 + k * 4.25, 0, 2.7, 4.9, 'point') for k in range(9)], 1.4, 2.1, tone(CREAM)); wall(c, [(-W / 2 + .9, 0), (W / 2 - .9, 0), (W / 2 - .9, 6.2), (-W / 2 + .9, 6.2)], [hole(-17 + k * 4.25, 0, 2.7, 4.5, 'point') for k in range(9)], 14.5, 15.1, tone(CREAM)); d.box(-19, 19, 0, 5, .6, .7, '#2a241c', 0)
    minaret(s, 17.6, 17.4, 36, 1.75, True); minaret(s, -17.6, 17.4, 26, 1.6, False)
    # the small square in front, two steps up to the doors
    wall(r, FORE, [], .02, 5, tone(WARM)); lay(r, F)
    b = bmesh.new(); vs = [b.verts.new((x, 0, F + z)) for x, z in FORE]; b.faces.new(vs)      # slabs of two shades, cut along the edge of the street
    for k in range(1, 18): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(-26 + k * 2.8, 0, 0), plane_no=(1, 0, 0))
    for k in range(1, 8): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, F + k * 2.8), plane_no=(0, 0, 1))
    bmesh.ops.recalc_face_normals(b, faces=b.faces); bmesh.ops.split_edges(b, edges=b.edges[:]); o = c.bm(b, '#ffffff'); A2 = o.data.color_attributes['col'].data
    for f in o.data.polygons:
        q = f.center; k = tone('#e6dcc8' if (math.floor((q.x + 26) / 2.8) + math.floor((q.z - F) / 2.8)) % 2 else '#f6eee0', .04)
        if A2.id_data.color_attributes['col'].domain == 'POINT':
            for v in f.vertices: A2[v].color = (*k, 1)
        else:
            for l in f.loop_indices: A2[l].color = (*k, 1)
    # a low wall where the ground falls away
    for a, b_ in (((-26, F), (-26, F + 19.6)), ((-26, F + 19.6), (-13, F + 19.6))):
        L = math.hypot(b_[0] - a[0], b_[1] - a[1]); M = Matrix.Translation((a[0], 0, a[1])) @ Matrix.Rotation(-math.atan2(b_[1] - a[1], b_[0] - a[0]), 4, 'Y'); place(c.box(0, L, -.02, .85, -.18, .18, tone(CREAM), .02), M); place(c.box(-.05, L + .05, .85, 1.0, -.26, .26, tone(PALE), .03), M)
    return s
# ---------------------------------------------------------------- the Citadel, in its own file
HERE = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(HERE, 'citadel.py'), encoding='utf-8').read(), 'citadel.py', 'exec'))
# ---------------------------------------------------------------- the rest of the Citadel, and two big mosques
for f in ('citadel2.py', 'mosques.py'): exec(compile(open(os.path.join(HERE, f), encoding='utf-8').read(), f, 'exec'))
ALL = [theatre, square, odeon, husseini] + PLACES_CITADEL + PLACES_CITADEL2 + PLACES_MOSQUES
# ---------------------------------------------------------------- write
OUTS = {}; blob = bytearray()
def put2(arr):
    global blob
    while len(blob) % 4: blob += b'\0'
    at_ = len(blob); blob += arr.tobytes(); return [at_, int(arr.size)]
def shade(o, dist):
    me = o.data; a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a
    if not me.materials: me.materials.append(bpy.data.materials.new('m'))
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 32; S.world = S.world or bpy.data.worlds.new('w'); S.world.light_settings.distance = dist
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    v = np.zeros(len(me.vertices) * 4, 'f'); me.color_attributes['ao'].data.foreach_get('color', v); return np.clip(v.reshape(-1, 4)[:, 0], 0, 1)
def save(s, name, bake_it, split=3.2):
    objs = {}
    for k, p in s.m.items():
        if not p.obs: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in p.obs: o.select_set(True)
        bpy.context.view_layer.objects.active = p.obs[0]
        if len(p.obs) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; b = bmesh.new(); b.from_mesh(o.data)
        if bake_it and k != 'dark':      # big faces get points in between, so that the soft shade has somewhere to go
            for _ in range(4):
                e = [e for e in b.edges if e.calc_length() > split and abs(e.verts[0].co.y - e.verts[1].co.y) + .001 > 0]
                if not e: break
                bmesh.ops.subdivide_edges(b, edges=e, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(o.data); b.free()
        try: o.data.set_sharp_from_angle(angle=math.radians(42))
        except Exception: pass
        objs[k] = o
    lo = np.full(3, 1e9); hi = -lo
    for o in objs.values(): P = np.array([v.co for v in o.data.vertices]); lo = np.minimum(lo, P.min(0)); hi = np.maximum(hi, P.max(0))
    e = {'lo': [round(float(v), 4) for v in lo], 'size': [round(float(v), 4) for v in hi - lo], 'm': {}}; tot = 0
    for k, o in objs.items():
        ao = 1 - (.34 if name == 'husseini' else .62) * (1 - shade(o, 1.4 if name == 'husseini' else 2.2)) if bake_it and k not in ('dark', 'lead', 'zinc', 'blue') else np.ones(len(o.data.vertices)); me = o.data; me.calc_loop_triangles(); L = len(me.loops)
        co = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', co); P = co.reshape(-1, 3); cl = np.zeros(len(me.vertices) * 4, 'f'); me.color_attributes['col'].data.foreach_get('color', cl); C = cl.reshape(-1, 4)[:, :3] * ao[:, None]
        vi = np.zeros(L, 'i'); me.loops.foreach_get('vertex_index', vi); nn = np.array([c.vector for c in me.corner_normals], 'f'); tl = np.zeros(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('loops', tl)
        key = np.c_[vi[tl], np.round(nn[tl] * 24).astype('i')]; u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); f = tl[first]; inv = inv.reshape(-1)
        order = np.full(len(u), -1, 'i8'); uniq, fi = np.unique(inv, return_index=True); rank = np.argsort(np.argsort(fi)); idx = rank[inv]; back = np.zeros(len(u), 'i8'); back[rank] = np.arange(len(u)); f = f[back]      # in the order of drawing
        q = np.round((P[vi[f]] - lo) / np.maximum(hi - lo, 1e-6) * 65535).astype('u2')
        e['m'][k] = {'p': put2(np.c_[q, np.zeros(len(q), 'u2')]), 'n': put2(np.round(np.clip(np.c_[nn[f], np.zeros(len(f))], -1, 1) * 127).astype('i1')), 'c': put2(np.round(np.clip(np.c_[C[vi[f]], np.ones(len(f))], 0, 1) ** .5 * 255).astype('u1')), 'i': put2(idx.astype('u2' if len(f) < 65536 else 'u4')), 'w': 0 if len(f) < 65536 else 1}; tot += len(idx) // 3
        print(name, k, len(f), 'points', len(idx) // 3, 'triangles', flush=True)
    OUTS[name] = e; clean()
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
clean(); fars = bytearray(); lj = OUT + '/landmarks.json'
if only and os.path.exists(lj): OUTS = json.load(open(lj)); OUTS.pop('x', 0)
for f in ALL:      # each full place has its own file, fetched when somebody comes near
    if only and f.__name__ not in only: continue
    blob = bytearray(); save(f(), f.__name__, True); open(OUT + '/' + f.__name__ + '.bin', 'wb').write(blob); print('bytes', len(blob))
blob = bytearray()
for f in ALL: save(f(True), f.__name__ + '_far', False)
open(OUT + '/far.bin', 'wb').write(blob); json.dump(OUTS, open(lj, 'w'), separators=(',', ':')); print('far bytes', len(blob))
