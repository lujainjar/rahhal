# The three machines of the arcade, without any brand: upright, hoops, racer. One file, three meshes, no materials to keep it light:
# colour sits in the corners of the mesh, uv.x = 1 where the game may paint it, uv.y = 1 where it glows.
# "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P rahhal/game/tools/abdali/arcade.py -- <out.glb>
# Metres, foot at 0. We write z forward here (the game's way); Blender's y is -z.
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
# name: colour (linear), paint, glow
C = {'paint': ((.9, .9, .9), 1, 0), 'black': ((.018, .02, .026), 0, 0), 'dark': ((.05, .055, .07), 0, 0), 'steel': ((.42, .44, .47), 0, 0), 'white': ((.75, .74, .7), 0, 0), 'orange': ((.75, .2, .04), 0, 0), 'net': ((.42, .43, .45), 0, 0), 'seat': ((.03, .035, .05), 0, 0), 'cyan': ((.1, .75, .9), 0, 1), 'warm': ((1, .75, .4), 0, 1), 'red': ((.7, .05, .06), 0, 0)}
parts = []
def done(bm, c, angle=50):
    me = bpy.data.meshes.new(c); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    col, tint, glow = C[c]; a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); u = me.uv_layers.new(name='UVMap')
    for i in range(len(me.loops)): a.data[i].color = (*col, 1); u.data[i].uv = (tint, glow)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(angle))
    o = bpy.data.objects.new(c, me); bpy.context.collection.objects.link(o); parts.append(o); return o
def side(pts, x0, x1, c, bevel=.008):  # a side view [(z, y)...] pulled from x0 to x1
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x0, -z, y)) for z, y in pts]); r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)], vec=(x1 - x0, 0, 0))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=.5, affect='EDGES')
    return done(bm, c)
def box(w, h, d, x, y, z, c, tilt=0, bevel=.008):  # middle at x, y, z; tilt leans the top back
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((w, d, h, 1)))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, w / 3, h / 3, d / 3), segments=2 if min(w, h, d) > .05 else 1, profile=.5, affect='EDGES')
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, -z, y)) @ Matrix.Rotation(-tilt, 4, 'X'), verts=bm.verts); return done(bm, c)
def tube(a, b, r, c, n=8, r2=None):
    p, q = Vector((a[0], -a[2], a[1])), Vector((b[0], -b[2], b[1])); d = q - p; bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, matrix=Matrix.Translation((p + q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); return done(bm, c)
def ball(x, y, z, r, c, n=12):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n // 2 + 2), radius=r, matrix=Matrix.Translation((x, -z, y))); return done(bm, c, 180)
def ring(x, y, z, R, r, c, tilt=0, n=20, m=6):  # flat ring; tilt as in box
    bm = bmesh.new(); g = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j / m * math.tau for j in range(m)]] for a in [i / n * math.tau for i in range(n)]]
    for i in range(n):
        for j in range(m): bm.faces.new((g[i][j], g[(i + 1) % n][j], g[(i + 1) % n][(j + 1) % m], g[i][(j + 1) % m]))
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, -z, y)) @ Matrix.Rotation(-tilt, 4, 'X'), verts=bm.verts); return done(bm, c, 180)
def close(name):
    global parts
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; o.data.materials.clear(); o.data.calc_loop_triangles()
    zs = [v.co.z for v in o.data.vertices]; print('PART', name, len(o.data.loop_triangles), 'triangles, size', [round(v, 2) for v in o.dimensions], 'foot', round(min(zs), 3)); parts = []; return o

# ---- upright: 0.68 x 0.80 x 1.82
S = [(-.38, .04), (.27, .04), (.31, .1), (.31, .8), (.42, .9), (.41, .98), (.13, 1.05), (-.02, 1.52), (.2, 1.6), (.22, 1.8), (.17, 1.82), (-.38, 1.82)]
for s in (-1, 1): side(S, s * .34 - (.028 if s > 0 else 0), s * .34 + (.028 if s < 0 else 0), 'paint', .006)
side([(-.36, .05), (.25, .05), (.285, .11), (.285, .79), (.39, .895), (.385, .955), (.1, 1.028), (-.055, 1.51), (.165, 1.585), (.185, 1.785), (.15, 1.8), (-.36, 1.8)], -.313, .313, 'black', .004)
box(.62, .03, .27, 0, 1.0, .255, 'steel', math.radians(-13.6), .006)
tube((-.17, 1.0, .27), (-.17, 1.1, .29), .009, 'steel'); ball(-.17, 1.115, .293, .024, 'red', 12)
for i, x in enumerate((.04, .12, .2)):
    for j in (0, 1): tube((x, .985 + j * .017, .3 - j * .075), (x, 1.022 + j * .017, .308 - j * .075), .019, ('cyan', 'white', 'warm')[(i + j) % 3], 12)
box(.26, .3, .02, 0, .48, .292, 'dark', 0, .008); box(.05, .07, .02, -.05, .54, .304, 'steel', 0, .004); box(.05, .07, .02, .05, .54, .304, 'steel', 0, .004); box(.11, .06, .015, 0, .4, .304, 'black', 0, .004)
for x in (-.052, .048): box(.018, .03, .008, x, .55, .316, 'warm', 0, 0)
for s in (-1, 1): box(.03, .66, .012, s * .327, .45, .312, 'cyan', 0, 0)
for x in (-.26, .26):
    for z in (-.3, .22): tube((x, 0, z), (x, .06, z), .025, 'black', 8)
close('upright')

# ---- hoops: 1.1 x 2.6 x 2.55, the player stands at +z
box(1.06, .3, 2.5, 0, .2, 0, 'black', 0, .02)
for s in (-1, 1):
    side([(-1.28, .05), (1.28, .05), (1.28, .92), (1.05, 1.0), (-1.28, 1.42)], s * .55 - (.05 if s > 0 else 0), s * .55 + (.05 if s < 0 else 0), 'paint', .014)
    for z, y in ((-1.24, 2.5), (.1, 2.42)): tube((s * .525, 1.0, z), (s * .525, y, z), .02, 'steel')
    tube((s * .525, 2.42, .1), (s * .525, 2.5, -1.24), .02, 'steel'); box(.016, .025, 2.3, s * .552, .75, 0, 'cyan', 0, 0)
    for i in range(1, 6): z = .1 - i * .223; tube((s * .525, 1.13 - z * .17, z), (s * .525, 2.43 + i * .012, z), .008, 'net', 3)
    for i in range(1, 6): y = 1.18 + i * .22; tube((s * .525, y, .1), (s * .525, y + .03, -1.24), .008, 'net', 3)
side([(1.24, .5), (1.24, .86), (1.2, .9), (.98, .62), (-1.2, 1.2), (-1.2, .5)], -.5, .5, 'dark', .01)   # the slope the balls roll down
box(1.0, .5, .04, 0, .5, 1.262, 'dark', 0, .012); box(.14, .2, .02, .3, .52, 1.29, 'steel', 0, .006); tube((0, .5, 1.27), (0, .5, 1.31), .05, 'cyan', 16)
box(1.0, .72, .035, 0, 2.02, -1.12, 'white', 0, .01)                                              # backboard, a painted square on it
for w, h, x, y in ((.46, .025, 0, 2.17), (.46, .025, 0, 1.85), (.025, .345, -.22, 2.01), (.025, .345, .22, 2.01)): box(w, h, .006, x, y, -1.1, 'orange', 0, 0)
ring(0, 1.84, -.84, .19, .011, 'orange', 0, 24); box(.12, .06, .08, 0, 1.83, -1.07, 'orange', 0, .006)
for i in range(12):
    a, b, m = i / 12 * math.tau, (i + 1) / 12 * math.tau, (i + .5) / 12 * math.tau
    for t in (a, b): tube((.185 * math.cos(t), 1.84, -.84 + .185 * math.sin(t)), (.125 * math.cos(m), 1.62, -.84 + .125 * math.sin(m)), .007, 'white', 3)
    tube((.125 * math.cos(m), 1.62, -.84 + .125 * math.sin(m)), (.1 * math.cos(m), 1.48, -.84 + .1 * math.sin(m)), .007, 'white', 3)
box(1.12, .34, .16, 0, 2.52, -1.1, 'paint', 0, .02)                                               # head board: the game puts the score on it
for x, z, y in ((-.34, 1.02, .79), (-.1, 1.0, .79), (.15, 1.03, .79), (.37, 1.0, .79), (.02, .8, .81)): ball(x, y, z, .115, 'orange', 14)
close('hoops')

# ---- racer: 0.8 x 1.75 x 1.95, the player sits facing -z, the screen looks to +z
side([(-.86, .03), (.84, .03), (.86, .08), (.84, .15), (-.2, .17), (-.86, .17)], -.36, .36, 'dark', .012)
for s in (-1, 1): side([(-.87, .02), (-.1, .02), (-.02, .2), (-.3, .62), (-.3, 1.0), (-.44, 1.1), (-.52, 1.62), (-.87, 1.62)], s * .4 - (.045 if s > 0 else 0), s * .4 + (.045 if s < 0 else 0), 'paint', .012); box(.012, .6, .02, s * .378, 1.3, -.46, 'cyan', math.radians(8), 0)
side([(-.84, .1), (-.3, .1), (-.34, .6), (-.34, .84), (-.5, .92), (-.6, 1.6), (-.84, 1.6)], -.36, .36, 'black', .008)
box(.8, .28, .12, 0, 1.79, -.74, 'paint', 0, .02); box(.5, .08, .06, 0, 1.63, -.76, 'steel', 0, .01)
box(.7, .12, .26, 0, .82, -.36, 'dark', math.radians(-20), .02); tube((0, .84, -.34), (0, .94, -.17), .03, 'steel', 10)   # dashboard and wheel
ring(0, .945, -.165, .155, .017, 'black', math.radians(-58) + math.pi, 24, 8)
for t in (90, 210, 330): a = math.radians(t); tube((0, .945, -.165), (.15 * math.cos(a), .945 + .15 * math.sin(a) * .85, -.165 - .15 * math.sin(a) * .53), .012, 'steel', 6)
box(.1, .16, .02, .06, .28, -.3, 'steel', math.radians(25), .006); box(.1, .1, .02, -.1, .27, -.3, 'steel', math.radians(25), .006); tube((.27, .8, -.26), (.27, .93, -.2), .011, 'steel'); ball(.27, .945, -.193, .026, 'red', 10)
tube((0, .15, .42), (0, .3, .42), .09, 'steel', 12); box(.46, .13, .46, 0, .37, .4, 'seat', 0, .05); side([(.52, .36), (.66, .38), (.82, 1.0), (.8, 1.08), (.7, 1.08), (.6, .9)], -.22, .22, 'seat', .04)
for s in (-1, 1): box(.07, .16, .4, s * .225, .43, .42, 'paint', 0, .03); side([(.56, .5), (.68, .5), (.77, .92), (.64, .88)], s * .235 - .03, s * .235 + .03, 'paint', .018)
box(.24, .1, .05, 0, 1.0, .69, 'paint', math.radians(-12), .02)
close('racer')

# ---- hockey: air hockey, 1.3 x 2.44 x 0.86, the short ends look to -z and +z
side([(-1.12, .3), (1.12, .3), (1.2, .74), (-1.2, .74)], -.56, .56, 'paint', .02); box(1.26, .1, 2.44, 0, .775, 0, 'dark', 0, .03); box(1.06, .012, 2.24, 0, .816, 0, 'white', 0, 0)
for s in (-1, 1):
    box(.09, .055, 2.4, s * .575, .845, 0, 'steel', 0, .012); box(.38, .055, .09, s * .4, .845, 1.165, 'steel', 0, .012); box(.38, .055, .09, s * .4, .845, -1.165, 'steel', 0, .012); box(.42, .05, .05, 0, .8, s * 1.175, 'black', 0, .004)
    box(.012, .03, 2.0, s * .562, .6, 0, 'cyan', 0, 0)
    for z in (-.85, .85): side([(z - .14, .02), (z + .14, .02), (z + .1, .34), (z - .1, .34)], s * .4 - .06, s * .4 + .06, 'black', .012)
    tube((s * .6, .8, 0), (s * .6, 1.72, 0), .02, 'steel', 10)
box(1.06, .002, .02, 0, .823, 0, 'red', 0, 0); ring(0, .8235, 0, .2, .006, 'cyan', 0, 28, 3)
for s in (-1, 1): ring(0, .8235, s * 1.1, .24, .006, 'red', 0, 28, 3)
box(1.26, .2, .1, 0, 1.8, 0, 'paint', 0, .03); box(1.1, .02, .06, 0, 1.695, 0, 'warm', 0, 0)
close('hockey')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE', export_materials='NONE', export_animations=False)
