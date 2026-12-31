# Shop window dummies for Abdali, made from the clothes of six grown-up people that are already in the game.
# The head becomes a smooth egg on a neck, hands are plastic, arms and legs are set in calm poses, a steel plate and a rod hold them.
# The picture holds only light and dark of the cloth (folds, seams, buttons). The colour of each piece is given in the game.
# the picture: red = light and dark, green = top (1) or trousers and shoes (0), blue = plastic. vertex colour: blue 1 = plastic, 0.5 = steel, 0 = ask the picture
# blender -b --factory-startup -P dummies.py -- <public/people> <out.glb> [picture.png]
import bpy, sys, math, os
import numpy as np
from mathutils import Vector, Matrix, Quaternion
A = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT = A[0], A[1]; PIC = A[2] if len(A) > 2 else None
CELL, COLS, ROWS = 256, 3, 2; W, H = CELL * COLS, CELL * ROWS
D = Vector
# a pose: which way each part points. x = to the dummy's left (+) or right (-), y = back (+) or front (-), z = up
def arms(l1, l2, r1, r2): return {'L UpperArm': l1, 'L Forearm': l2, 'R UpperArm': r1, 'R Forearm': r2}
SETS = [
 dict(who='leen-student', skin=True, hem=None, lean=2.5, turn=16, pose={**arms((.30, .05, -1), (.12, -.22, -1), (-.62, .30, -.85), (.80, -.42, -.36)), 'L Thigh': (.10, -.10, -1), 'L Calf': (.08, .10, -1), 'R Thigh': (-.09, .02, -1), 'R Calf': (-.02, .03, -1)}),
 dict(who='dana', skin=True, hem=.875, lean=-2, turn=-14, pose={**arms((.26, .12, -1), (.10, -.95, -.30), (-.24, .06, -1), (-.10, -.16, -1)), 'L Thigh': (.07, .02, -1), 'L Calf': (.03, .03, -1), 'R Thigh': (-.14, -.16, -1), 'R Calf': (-.10, .12, -1)}),
 dict(who='faris-cashier', skin=True, hem=.90, lean=1.5, turn=12, pose={**arms((.34, .08, -1), (.20, -.24, -1), (-.34, .06, -1), (-.16, -.30, -1)), 'L Thigh': (.14, -.06, -1), 'L Calf': (.10, .06, -1), 'R Thigh': (-.12, .06, -1), 'R Calf': (-.08, .05, -1)}),
 dict(who='doctor', skin=True, hem=-1, lean=-1.5, turn=-10, pose={**arms((.24, .10, -1), (.08, -.20, -1), (-.32, .16, -1), (.62, -.74, -.10)), 'L Thigh': (.12, .02, -1), 'L Calf': (.08, .04, -1), 'R Thigh': (-.12, -.10, -1), 'R Calf': (-.08, .09, -1)}),
 dict(who='hamzeh', skin=False, hem=.925, lean=0, turn=20, pose={**arms((.52, .24, -.90), (-.38, -.62, -.62), (-.30, .04, -1), (-.16, -.26, -1)), 'L Thigh': (.15, -.12, -1), 'L Calf': (.11, .10, -1), 'R Thigh': (-.13, .08, -1), 'R Calf': (-.09, .06, -1)}),
 dict(who='omar-student', skin=False, hem=.86, lean=2, turn=-18, pose={**arms((.36, .10, -1), (.22, -.36, -1), (-.44, .20, -.92), (.10, -.86, -.34)), 'L Thigh': (.12, .10, -1), 'L Calf': (.10, .06, -1), 'R Thigh': (-.14, -.16, -1), 'R Calf': (-.10, .10, -1)}),
]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sheet = np.zeros((H, W, 3), np.float32) + np.array([.25, 1, 0], np.float32); done = []
def key(n): return n.replace('Bip01 ', '').replace('_', ' ')
def kind(n):  # which piece of clothing a bone moves
    n = key(n)
    if n in ('Head',) or any(k in n for k in ('Caninus', 'Cheek', 'Eye', 'Masseter', 'Mouth', 'lip', 'Lip', 'Jaw', 'Tongue', 'Nose', 'brow')): return 'head'
    if n == 'Neck': return 'neck'
    if 'Hand' in n or 'Finger' in n: return 'hand'
    if n == 'Pelvis' or 'Thigh' in n or 'Calf' in n or 'Foot' in n or 'Toe' in n: return 'low'
    return 'top'
for i, s in enumerate(SETS):
    was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, s['who'] + '.glb')); new = [o for o in bpy.data.objects if o not in was]
    arm = next(o for o in new if o.type == 'ARMATURE'); me = next(o for o in new if o.type == 'MESH' and len(o.vertex_groups) > 9); arm.animation_data_clear(); 
    for b in arm.pose.bones: b.matrix_basis = Matrix()
    bpy.context.view_layer.update(); B = {key(b.name): b for b in arm.pose.bones}; W3 = arm.matrix_world
    rest = {k: W3 @ b.head for k, b in B.items()}
    def spin(b, q):  # turn a bone about its own start, in the world
        m = W3 @ b.matrix; p = m.to_translation(); b.matrix = W3.inverted() @ (Matrix.Translation(p) @ q.to_matrix().to_4x4() @ Matrix.Translation(-p) @ m); bpy.context.view_layer.update()
    NEXT = {'L UpperArm': 'L Forearm', 'L Forearm': 'L Hand', 'R UpperArm': 'R Forearm', 'R Forearm': 'R Hand', 'L Thigh': 'L Calf', 'L Calf': 'L Foot', 'R Thigh': 'R Calf', 'R Calf': 'R Foot'}
    spin(B['Spine1'], Quaternion((0, 1, 0), math.radians(s['lean']))); spin(B['Spine2'], Quaternion((0, 0, 1), math.radians(s['turn'] * 0.3)))
    feet = {k: (W3 @ B[k].matrix).to_quaternion() for k in ('L Foot', 'R Foot')}
    for n, d in s['pose'].items():
        b, c = B[n], B[NEXT[n]]; now = (W3 @ c.head) - (W3 @ b.head); spin(b, now.rotation_difference(D(d)))
    for k, q in feet.items(): spin(B[k], q @ (W3 @ B[k].matrix).to_quaternion().inverted())  # soles flat
    # what each corner belongs to
    names = {g.index: kind(g.name) for g in me.vertex_groups}; cls = []
    for v in me.data.vertices:
        t = {}
        for g in v.groups: k = names[g.group]; t[k] = t.get(k, 0) + g.weight
        cls.append(max(t, key=t.get) if t else 'top')
    hw = W3 @ B['Head'].head; nw = W3 @ B['Neck'].head
    dg = bpy.context.evaluated_depsgraph_get(); ev = me.evaluated_get(dg); m = bpy.data.meshes.new_from_object(ev); m.transform(me.matrix_world); uv = m.uv_layers.active.data
    img = next(n.image for n in me.active_material.node_tree.nodes if n.type == 'TEX_IMAGE'); iw, ih = img.size; px = np.array(img.pixels[:], np.float32).reshape(ih, iw, 4); lum = px[..., :3] @ np.array([.3, .59, .11], np.float32)
    keep, fk = [], []
    for p in m.polygons:
        k = [cls[v] for v in p.vertices]
        if k.count('head') >= 1 and not (k.count('head') == 1 and not s['skin']): continue
        f = 'hand' if k.count('hand') >= 2 else 'neck' if k.count('neck') >= 2 else 'low' if k.count('low') >= 2 else 'top'
        if f == 'neck': f = 'plastic' if s['skin'] and all((m.vertices[v].co - nw).length < 0.115 for v in p.vertices) else 'top'
        if f == 'hand' and k.count('hand') == len(k): f = 'plastic'
        elif f == 'hand': f = 'top'
        keep.append(p); fk.append(f)
    def shade(p):
        c = np.mean([uv[l].uv[:] for l in p.loop_indices], 0); return px[int((c[1] % 1) * (ih - 1)), int((c[0] % 1) * (iw - 1)), :3]
    REST = [me.matrix_world @ v.co for v in me.data.vertices]; limb = [any(g.weight > .5 and any(k in me.vertex_groups[g.group].name for k in ('Arm', 'arm', 'Hand', 'Finger')) for g in v.groups) for v in me.data.vertices]; wrist = {k: (rest[k + ' Hand'], (rest[k + ' Hand'] - rest[k + ' Forearm']).normalized()) for k in 'LR'}
    top = np.median([shade(p) for p, f in zip(keep, fk) if f == 'top'], 0); low = np.median([shade(p) for p, f in zip(keep, fk) if f == 'low'], 0); G3 = np.array([.3, .59, .11])
    mean = {'top': float(max(top @ G3, .03)), 'low': float(max(low @ G3, .03))}
    # the picture: light and dark against the middle of that piece, 0.25 = as the colour says, 1 = four times brighter
    cell = np.zeros((CELL, CELL, 3), np.float32) + np.array([.25, 1, 0], np.float32); pick = lambda a: a[(np.arange(CELL) * ih // CELL)][:, (np.arange(CELL) * iw // CELL)]; src = pick(lum); rgb = pick(px[..., :3])
    for p, f in zip(keep, fk):
        if f == 'plastic': continue
        q = [np.array(uv[l].uv[:]) % 1.0 * CELL for l in p.loop_indices]
        for t in range(1, len(q) - 1):
            T3 = np.array([q[0], q[t], q[t + 1]]); x0, y0 = np.floor(T3.min(0) - 2).astype(int); x1, y1 = np.ceil(T3.max(0) + 2).astype(int); gx, gy = np.meshgrid(np.arange(max(x0, 0), min(x1, CELL)), np.arange(max(y0, 0), min(y1, CELL)))
            if gx.size == 0: continue
            e = T3[1] - T3[0]; g = T3[2] - T3[0]; det = e[0] * g[1] - e[1] * g[0]
            if abs(det) < 1e-9: continue
            u = ((gx + .5 - T3[0][0]) * g[1] - (gy + .5 - T3[0][1]) * g[0]) / det; v = ((gy + .5 - T3[0][1]) * e[0] - (gx + .5 - T3[0][0]) * e[1]) / det; pad = 1.5 / math.sqrt(abs(det)) + 0.02; ok = (u > -pad) & (v > -pad) & (u + v < 1 + pad); yy, xx = gy[ok], gx[ok]
            vi = [p.vertices[0], p.vertices[t], p.vertices[t + 1]]; P3 = np.array([REST[k][:] for k in vi]); where = P3[0] + np.outer(u[ok], P3[1] - P3[0]) + np.outer(v[ok], P3[2] - P3[0]); arm3 = sum(limb[k] for k in vi) >= 2
            if arm3:
                w0, wd = wrist['L' if where[0, 0] > 0 else 'R']; hand = ((where - np.array(w0[:])) @ np.array(wd[:]) > 0.012); is_top = np.ones(len(yy), bool)
            else:
                hand = np.zeros(len(yy), bool); z = where[:, 2]
                if s['hem'] is None: d = np.abs(rgb[yy, xx] - top).sum(1) < np.abs(rgb[yy, xx] - low).sum(1); is_top = (z > 1.0) | ((z > .66) & d)
                else: is_top = z > s['hem']
            mu = np.where(is_top & ((s['hem'] != -1) | (where[:, 2] > .84)), mean['top'], mean['low']); r = np.clip(src[yy, xx] / mu, 0.2, 4); cell[yy, xx, 0] = np.where(hand, .25, 0.25 * r ** np.where(mu > .06, .8, .5)); cell[yy, xx, 1] = is_top; cell[yy, xx, 2] = hand
    cx, cy = i % COLS, i // COLS; sheet[cy * CELL:(cy + 1) * CELL, cx * CELL:(cx + 1) * CELL] = cell
    # a new mesh out of the kept pieces, the egg, the neck, the plate and the rod
    V, F, U, C = [], [], [], []; at = {}; COL = {'top': (0, 0, 0, 1), 'low': (0, 0, 0, 1), 'plastic': (0, 0, 1, 1), 'steel': (0, 0, .5, 1)}
    def corner(co, uvw, k, tag):
        q = (tag, round(uvw[0], 4), round(uvw[1], 4), k)
        if q not in at: at[q] = len(V); V.append(tuple(co)); U.append(uvw); C.append(COL[k])
        return at[q]
    low_z = min(v.co.z for v in m.vertices)
    for p, f in zip(keep, fk): F.append([corner(m.vertices[v].co, ((uv[l].uv[0] % 1 + cx) / COLS, (uv[l].uv[1] % 1 + cy) / ROWS), f, v) for v, l in zip(p.vertices, p.loop_indices)])
    mid = ((cx + .5) / COLS, (cy + .5) / ROWS); face = Matrix.Rotation(math.radians(s['turn']), 4, 'Z')
    def ring(rows, k, tag, n=16):
        for a in range(len(rows) - 1):
            for b in range(n): F.append([corner(rows[y][x % n], mid, k, (tag, y, x % n)) for y, x in ((a, b), (a, b + 1), (a + 1, b + 1), (a + 1, b))])
    big = 1.0 if i > 1 else 0.94; c = hw + D((0, -0.022, 0.105 * big)); rows = []
    for a in range(11):  # an egg: narrow chin a little forward, round back, a hint of a brow and a nose ridge
        t = -math.pi / 2 + math.pi * a / 10; row = []
        for b in range(16):
            w = b / 16 * 2 * math.pi; x, y, z = math.cos(t) * math.cos(w), math.cos(t) * math.sin(w), math.sin(t); chin = max(0, -z); front = max(0, -y)
            r = D((x * 0.079 * (1 - .30 * chin), y * 0.101 * (1 - .20 * chin) - .018 * chin, z * 0.125)); r.y -= 0.011 * front ** 6 * max(0, 1 - abs(z + .12) * 2.6); r.y += 0.006 * front ** 3 * math.exp(-((z - .22) / .12) ** 2) * (1 - abs(x))
            row.append(c + (face @ (r * big)))
        rows.append(row)
    ring(rows, 'plastic', 'egg')
    rows = []; a0 = nw + D((0, 0.004, -0.05)); a1 = c + D((0, 0.022, -0.06))
    for a in range(5):
        t = a / 4; p = a0.lerp(a1, t); r = (0.064 - 0.014 * math.sin(t * math.pi) + 0.012 * (1 - t) ** 3) * big; rows.append([p + D((math.cos(b / 16 * 6.28318) * r, math.sin(b / 16 * 6.28318) * r * 1.06, 0)) for b in range(16)])
    ring(rows, 'plastic', 'neck')
    foot = [(W3 @ B[k].head) for k in ('L Foot', 'R Foot')]; o = (foot[0] + foot[1]) / 2; calf = W3 @ B['L Calf'].head
    o = D((o.x, o.y - 0.03, low_z)); R = 0.21
    ring([[o + D((math.cos(b / 24 * 6.28318) * r, math.sin(b / 24 * 6.28318) * r, z)) for b in range(24)] for r, z in ((R, -0.014), (R, -0.003), (R - .006, 0), (0.0005, 0))], 'steel', 'plate', 24)
    rod = D((foot[0].x, foot[0].y + 0.10, low_z)); ring([[D((rod.x + math.cos(b / 6 * 6.28318) * .006, rod.y + math.sin(b / 6 * 6.28318) * .006, z)) for b in range(6)] for z in (low_z, low_z + 0.36)], 'steel', 'rod', 6)
    n = bpy.data.meshes.new('dummy%d' % i); off = D((o.x, o.y, low_z - 0.014)); n.from_pydata([tuple(D(v) - off) for v in V], [], F); n.uv_layers.new(name='UVMap'); a = n.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
    for j, q in enumerate(C): a.data[j].color = q
    for p in n.polygons:
        p.use_smooth = True
        for l in p.loop_indices: n.uv_layers[0].data[l].uv = U[n.loops[l].vertex_index]
    # one smooth skin where the picture is cut
    ob = bpy.data.objects.new('dummy%d' % i, n); sc.collection.objects.link(ob); smooth = {}
    for v in n.vertices: k = tuple(round(x, 4) for x in v.co); smooth.setdefault(k, Vector()); smooth[k] += v.normal
    n.normals_split_custom_set_from_vertices([smooth[tuple(round(x, 4) for x in v.co)].normalized() for v in n.vertices])
    if len(n.polygons) > 4200: md = ob.modifiers.new('less', 'DECIMATE'); md.ratio = 3400 / len(n.polygons)
    done.append(ob); print(s['who'], 'triangles', sum(len(p.vertices) - 2 for p in n.polygons), 'size', [round(v, 2) for v in ob.dimensions], 'means', mean, {k: fk.count(k) for k in set(fk)})
    for o2 in new: bpy.data.objects.remove(o2, do_unlink=True)
im = bpy.data.images.new('cloth', W, H); im.colorspace_settings.name = 'Non-Color'; im.pixels = np.dstack([sheet, np.ones((H, W, 1), np.float32)]).ravel().tolist(); im.pack()
mt = bpy.data.materials.new('dummy'); mt.use_nodes = True; bs = mt.node_tree.nodes['Principled BSDF']; tx = mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = im; mt.node_tree.links.new(tx.outputs[0], bs.inputs['Base Color'])
for o in done: o.data.materials.clear(); o.data.materials.append(mt)
bpy.ops.object.select_all(action='DESELECT')
for o in done: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_image_format='WEBP', export_image_quality=90, export_animations=False, export_yup=True)
print('bytes', os.path.getsize(OUT))
if PIC:
    for i, o in enumerate(done): o.location.x = i * 1.0
    N, L = mt.node_tree.nodes, mt.node_tree.links; at = N.new('ShaderNodeVertexColor'); at.layer_name = 'Color'; s1, s2 = N.new('ShaderNodeSeparateColor'), N.new('ShaderNodeSeparateColor'); L.new(at.outputs[0], s1.inputs[0]); L.new(tx.outputs[0], s2.inputs[0])
    def mix(f, a, b):
        m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; L.new(f, m.inputs[0])
        for k, v in ((6, a), (7, b)):
            if isinstance(v, tuple): m.inputs[k].default_value = v
            else: L.new(v, m.inputs[k])
        return m.outputs[2]
    c1 = mix(s2.outputs[1], (.03, .045, .08, 1), (.32, .24, .15, 1)); mu = N.new('ShaderNodeVectorMath'); mu.operation = 'SCALE'; L.new(c1, mu.inputs[0]); m4 = N.new('ShaderNodeMath'); m4.operation = 'MULTIPLY'; m4.inputs[1].default_value = 4; L.new(s2.outputs[0], m4.inputs[0]); L.new(m4.outputs[0], mu.inputs[3]); L.new(mix(s1.outputs[2], mix(s2.outputs[2], mu.outputs[0], (.7, .66, .58, 1)), (.7, .66, .58, 1)), bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .6
    sc.render.engine = 'BLENDER_EEVEE'; w = bpy.data.worlds.new('w'); sc.world = w; w.color = (.25, .25, .25); l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 3; l.rotation_euler = (.8, .2, .5); sc.collection.objects.link(l)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = 6.2; c.location = (2.5, -10, 1.5); c.rotation_euler = (math.pi / 2 - .055, 0, 0); sc.render.resolution_x = 1900; sc.render.resolution_y = 640; sc.render.filepath = PIC; bpy.ops.render.render(write_still=True)
