# The parts of a fast bus station for Blender (bpy 5.3.1):   python -W ignore build_station.py ../../public/bus/station.glb [picture.png]
# Looked at, nothing copied: photos of the Ras Al-Ain (Jordan Museum) and Sports City stations on Wikimedia Commons. Stone panels, dark window frames, clad columns, a slim roof.
# Axes as in the game: x = 0 at the edge of the platform and goes below 0 away from the bus, y up from the floor, z along the platform. One bay is 4.4 m long (z -2.2 to 2.2).
# The back wall is at x = -3.9; the game pushes everything behind x = -3.2 forward on narrower platforms (bus-lane.js, squeeze), so nothing may stand half in and half out of -3.2 to -0.35
# Mesh names: part_material   materials: paint, metal, pane. Colours in the vertices; a colour with red 1 and blue under 0.75 glows at night
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector
out = sys.argv[1]; bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def lin(h): h = h.lstrip('#'); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4; return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)
DARK, ALU, WHITE, SOFF, RED, STONE, WOOD, GREY, GLOW, BLACK = '#2e3235', '#a9aeb0', '#dcdedc', '#efede7', '#8e1029', '#d8c7a6', '#8f5f33', '#83898b', '#fff0b4', '#16181a'
B = -3.9; L = 2.2; parts = {}
class Part:
    def __init__(s, name, mat): s.b = bmesh.new(); s.c = s.b.loops.layers.float_color.new('Color'); parts[name + '_' + mat] = s
    def add(s, t, col, m=None):
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); n = len(s.b.faces); s.b.from_mesh(me); s.b.faces.ensure_lookup_table(); k = lin(col)
        fs = s.b.faces[n:]
        if m: bmesh.ops.transform(s.b, matrix=m, verts=list({v for f in fs for v in f.verts}))
        for f in fs:
            for l in f.loops: l[s.c] = k
        bpy.data.meshes.remove(me)
    def box(s, x0, x1, y0, y1, z0, z1, col, bev=.008, m=None):
        t = bmesh.new(); bmesh.ops.create_cube(t, size=1); bmesh.ops.transform(t, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), 1)), verts=t.verts)
        if bev: bmesh.ops.bevel(t, geom=list(t.edges), offset=min(bev, .45 * min(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))), segments=1, affect='EDGES')
        s.add(t, col, m)
    def rod(s, a, b, r, col, n=10):
        a, b = Vector(a), Vector(b); d = b - a; t = bmesh.new(); bmesh.ops.create_cone(t, cap_ends=True, segments=n, radius1=r, radius2=r, depth=d.length)
        for f in t.faces: f.smooth = len(f.verts) == 4
        s.add(t, col, Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    def prism(s, prof, z0, z1, col, bev=0):
        t = bmesh.new(); vs = [[t.verts.new((x, y, z)) for x, y in prof] for z in (z0, z1)]; n = len(prof); t.faces.new(vs[0][::-1]); t.faces.new(vs[1])
        for i in range(n): t.faces.new((vs[0][i], vs[0][(i + 1) % n], vs[1][(i + 1) % n], vs[1][i]))
        bmesh.ops.recalc_face_normals(t, faces=t.faces)
        if bev: bmesh.ops.bevel(t, geom=[e for e in t.edges if e.calc_length() > .05], offset=bev, segments=1, affect='EDGES')
        s.add(t, col)

# ---- the roof of one bay: slim, white, dark edge with a red line, two rows of light
P, M = Part('roof', 'paint'), Part('roof', 'metal')
top = lambda x: 3.06 + (x + .35) * .045 + .13                        # falls a little to the back, for the rain
P.prism([(-.42, top(-.42)), (-.42, top(-.42) - .12), (B - .42, top(B - .42) - .12), (B - .42, top(B - .42))], -L, L, SOFF)
for k in range(8): z = -L + .275 + k * .55; P.box(B - .4, -.44, 0, .03, z - .012, z + .012, WHITE, 0, Matrix.Translation((0, top(0), 0)) @ Matrix.Rotation(math.atan(.045), 4, 'Z'))     # seams on top
M.box(-.42, -.34, top(-.4) - .17, top(-.4) + .05, -L, L, DARK, .012); P.box(-.342, -.332, top(-.4) - .03, top(-.4) + .012, -L, L, RED, 0)
M.box(B - .5, B - .42, top(B - .45) - .17, top(B - .45) + .05, -L, L, DARK, .012)
for x in (-1.1, -3.45): P.box(x - .045, x + .045, top(x) - .135, top(x) - .115, -L + .12, L - .12, GLOW, 0); M.box(x - .065, x + .065, top(x) - .128, top(x) - .1, -L + .1, L - .1, ALU, 0)
for z in (-1.1, 0, 1.1): P.box(B - .4, -.44, -.124, -.119, z - .006, z + .006, GREY, 0, Matrix.Translation((0, top(0), 0)) @ Matrix.Rotation(math.atan(.045), 4, 'Z'))        # joints of the ceiling

# ---- a frame: clad column and the arm that carries the roof. At both ends of every bay
P, M, R = Part('frame', 'paint'), Part('frame', 'metal'), Part('arm', 'metal')
for i in range(3): P.box(B - .15, B + .15, .16 + i * .9, .16 + i * .9 + .888, -.15, .15, '#b9bcba', .014)
P.box(B - .13, B + .13, 0, 2.86, -.13, .13, DARK, 0); M.box(B - .17, B + .17, 0, .15, -.17, .17, DARK, .015)
R.prism([(B - .2, 2.9), (B - .2, 2.62), (B + .5, 2.66), (-.55, top(-.55) - .2), (-.55, top(-.55) - .12), (B - .2, top(B - .2) - .12)], -.045, .045, DARK, .006); R.box(B - .2, -.6, 2.64, 2.655, -.09, .09, DARK, 0, Matrix.Translation((0, 0, 0)))

# ---- the wall behind: glass in dark frames, a hand rail, dots so that nobody runs into it, blades above for the air
M, P, G = Part('wall', 'metal'), Part('wall', 'paint'), Part('wall', 'pane')
P.box(B - .06, B + .06, 0, .14, -L + .15, L - .15, '#77716a', .01)
for y0, y1 in ((.14, .19), (2.24, 2.3)): M.box(B - .035, B + .035, y0, y1, -L + .15, L - .15, DARK, .006)
for i in range(5): z = -L + .17 + i * (2 * L - .34) / 4; M.box(B - .035, B + .035, .15, 2.28, z - .022, z + .022, DARK, .006)
for i in range(4): z0 = -L + .19 + i * (2 * L - .34) / 4; G.box(B - .008, B + .008, .19, 2.24, z0, z0 + (2 * L - .34) / 4 - .04, '#ffffff', 0)
for i in range(24):
    z = -L + .3 + i * .165
    for y in (1.02, 1.5): P.box(B + .009, B + .011, y, y + .045, z, z + .045, '#f2f2ee', 0)
M.rod((B + .1, .94, -L + .2), (B + .1, .94, L - .2), .021, ALU)
for z in (-1.3, 0, 1.3): M.rod((B, .94, z), (B + .1, .94, z), .012, ALU, 6)
for i in range(4): M.box(-.07, .07, -.006, .006, -L + .15, L - .15, ALU, 0, Matrix.Translation((B, 2.38 + i * .105, 0)) @ Matrix.Rotation(-.6, 4, 'Z'))

# ---- a long bench of wood on steel, with arm rests
P, M = Part('bench', 'paint'), Part('bench', 'metal')
for k in range(5): x = B + .2 + k * .094; P.box(x, x + .08, .43, .465, -1.35, 1.35, WOOD, .008)
for z in (-1.05, 0, 1.05): M.box(B + .2, B + .66, .39, .43, z - .025, z + .025, DARK, .006); M.box(B + .4, B + .46, .02, .4, z - .03, z + .03, DARK, .006); M.box(B + .27, B + .59, 0, .02, z - .07, z + .07, DARK, 0)
for z in (-1.33, -.45, .45, 1.33):
    a, b, c, d = (B + .24, .46, z), (B + .24, .68, z), (B + .62, .68, z), (B + .62, .46, z)
    for u, v in ((a, b), (b, c), (c, d)): M.rod(u, v, .014, ALU, 6)

# ---- the board for the line map, and a rail to lean on. The picture itself comes from the game: x B + .185, y .98 to 2.17, z -.95 to .95
M, P = Part('board', 'metal'), Part('board', 'paint')
M.box(B + .06, B + .17, .92, 2.23, -1.01, 1.01, DARK, .015); M.box(B + .06, B + .25, 2.23, 2.29, -1.03, 1.03, DARK, .01); P.box(B + .15, B + .24, 2.222, 2.232, -.9, .9, GLOW, 0)
for z in (-.9, .9): M.box(B + .07, B + .13, 0, .95, z - .03, z + .03, DARK, .006)
for z in (-1.9, -1.2): M.rod((B + .32, 0, z), (B + .32, .78, z), .022, ALU)
M.rod((B + .32, .78, -1.98), (B + .32, .78, -1.12), .032, ALU)

# ---- the ticket machine and a bin, in one bay
P, M = Part('machine', 'paint'), Part('machine', 'metal')
P.box(B + .18, B + .66, .08, 1.86, -.42, .42, RED, .03); M.box(B + .2, B + .62, 0, .09, -.4, .4, BLACK, 0); M.box(B + .655, B + .675, .92, 1.62, -.34, .34, BLACK, .008)
P.box(B + .672, B + .68, 1.18, 1.56, -.29, .12, '#8fc7dd', 0); P.box(B + .672, B + .684, 1.34, 1.52, -.27, -.02, '#f4f6f4', 0); P.box(B + .672, B + .684, 1.22, 1.3, -.27, .1, '#2b8a57', 0)
for i in range(4):
    for k in range(3): M.box(B + .675, B + .69, 1.2 + i * .055, 1.24 + i * .055, .17 + k * .05, .21 + k * .05, ALU, 0)
M.box(B + .675, B + .72, 1.0, 1.07, -.25, .02, ALU, .006); P.box(B + .672, B + .682, .98, 1.1, .16, .3, '#e6b422', 0); M.box(B + .655, B + .7, .5, .72, -.22, .22, BLACK, .01)
P.box(B + .2, B + .64, 1.86, 2.05, -.42, .42, '#f3efe6', .02); P.box(B + .641, B + .645, 1.9, 2.01, -.34, .34, RED, 0)
M.rod((B + .42, .06, .95), (B + .42, .82, .95), .17, DARK, 16); M.rod((B + .42, .82, .95), (B + .42, .86, .95), .185, ALU, 16)

# ---- the way in: stone pillars, a beam for the name, ticket gates that stand open. Middle at z = 0, the street side is +z
P, M, G = Part('gate', 'paint'), Part('gate', 'metal'), Part('gate', 'pane')
for x0, x1 in ((B - .24, B + .2), (-.86, -.44)):
    for i in range(4): P.box(x0, x1, .02 + i * .66, .02 + i * .66 + .65, -.3, .3, STONE if i % 2 else '#d2c09d', .012)
    P.box(x0 + .02, x1 - .02, 0, 2.7, -.28, .28, '#8d8068', 0)
T, S = Part('beam', 'metal'), Part('beam', 'paint')
T.box(B - .26, -.42, 2.64, 3.36, -.24, .24, DARK, .02); S.box(B - .24, -.44, 2.632, 2.642, -.1, .1, GLOW, 0); S.box(B - .27, -.41, 3.36, 3.4, -.27, .27, '#d2c09d', .01)
for x in (-1.83, -2.85):
    M.box(x - .1, x + .1, 0, .96, -.62, .62, ALU, .03); M.box(x - .105, x + .105, .96, .99, -.63, .63, BLACK, .008); P.box(x - .07, x + .07, .99, .995, .3, .52, '#e6b422', 0); P.box(x - .06, x + .06, .7, .82, .619, .626, '#2fbf6b', 0)
    for s in (-1, 1): G.box(x + s * .125 - .008, x + s * .125 + .008, .25, 1.35, -.28, .2, '#ffffff', 0)
for x in (B + .22, -.88): M.box(x - .02, x + .02, .3, .95, -.45, .45, ALU, .008)

# ---- glass by the edge, only where no bus door can be
M, P, G = Part('screen', 'metal'), Part('screen', 'paint'), Part('screen', 'pane')
for z in (-L + .2, -.7, .7, L - .2): M.box(-.62, -.56, 0, 1.36, z - .025, z + .025, DARK, .006)
M.box(-.625, -.555, 1.34, 1.39, -L + .17, L - .17, DARK, .01); M.box(-.615, -.565, .1, .14, -L + .17, L - .17, DARK, 0); G.box(-.597, -.583, .14, 1.34, -L + .2, L - .2, '#ffffff', 0)
for i in range(24): z = -L + .26 + i * .165; P.box(-.582, -.58, 1.02, 1.065, z, z + .045, '#f2f2ee', 0)

# ---- the end of the roof on the open side, a pillar of stone with the mark at the foot of the way up
P, M = Part('totem', 'paint'), Part('totem', 'metal')
P.box(-.36, .36, .1, 3.3, -.1, .1, RED, .02); M.box(-.4, .4, 0, .1, -.14, .14, BLACK, .01); M.box(-.375, .375, 3.3, 3.36, -.115, .115, ALU, .008)

objs = []
for name, p in parts.items():
    me = bpy.data.meshes.new(name); p.b.to_mesh(me); p.b.free(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o); objs.append(o)
    m = bpy.data.materials.new(name.split('_')[1]); me.materials.append(m); me.color_attributes.active_color = me.color_attributes['Color']; print(name, sum(len(f.vertices) - 2 for f in me.polygons))
# soft shade in the corners, darker colours in the vertices. The glass and the lights stay as they are
SC.render.engine = 'CYCLES'; SC.cycles.samples = 24; SC.world = bpy.data.worlds.new('w'); SC.world.light_settings.distance = .5
for group in (['roof', 'arm'], ['frame', 'wall', 'bench'], ['board'], ['machine'], ['gate', 'beam'], ['screen'], ['totem']):
    for o in objs: o.hide_render = o.name.split('_')[0] not in group or o.name.endswith('pane')
    for o in objs:
        if o.hide_render: continue
        me = o.data; a = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); c, a = me.color_attributes['Color'], me.color_attributes['ao']
        for i in range(len(c.data)):
            v = c.data[i].color
            if v[0] > .97 and v[2] < .75: continue
            k = .45 + .55 * a.data[i].color[0]; c.data[i].color = (v[0] * k, v[1] * k, v[2] * k, 1)
        me.color_attributes.remove(a); me.color_attributes.active_color = me.color_attributes['Color']
for o in objs: o.hide_render = False; o.data.color_attributes.render_color_index = 0; o.data.color_attributes.active_color_index = 0
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_texcoords=False)
