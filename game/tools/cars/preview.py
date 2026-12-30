# Pictures of the finished cars, to check them by eye.
import bpy, os, math
from mathutils import Vector
COL = {'taxi': (.8, .42, .01), 'police': (.8, .8, .8), 'hybrid': (.55, .57, .58), 'saloon': (.02, .06, .16), 'mini': (.5, .02, .02), 'classic': (.35, .3, .2), 'electric': (.75, .75, .75), 'suv': (.12, .13, .14), 'offroad': (.62, .6, .55), 'pickup': (.7, .7, .7), 'van': (.75, .75, .74), 'coupe': (.45, .015, .01)}
def shoot(cars, folder):
    os.makedirs(folder, exist_ok=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('no GPU', e)
    s.render.resolution_x, s.render.resolution_y = 960, 540; s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; sky = nt.nodes.new('ShaderNodeTexEnvironment')
    sky.image = bpy.data.images.load(os.path.abspath('public/tex/sky.hdr')); nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.1
    bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.context.object; m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.12, .12, .12, 1); g.data.materials.append(m)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.lens = 50
    for n, obs in cars:
        for _, o in cars: [setattr(x, 'hide_render', x not in obs) for x in o]
        k = next((v for q, v in COL.items() if n.startswith(q)), (.6, .6, .6)); bpy.data.materials['Paint'].node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*k, 1); c = obs[0].location
        if os.environ.get('STUDIO'): studio(s, w, m, k, c, cam, folder, n); continue
        for v, (x, y, z) in {'front': (4.6, -5.8, 1.7), 'back': (4.6, 5.8, 1.9), 'side': (8, 0, 1.0)}.items():
            cam.location = c + Vector((x, y, z)); cam.rotation_euler = (c + Vector((0, 0, .72)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{folder}/{n}-{v}.png'; bpy.ops.render.render(write_still=True)
def studio(s, w, ground, k, c, cam, folder, n):
    """a dark room with long soft lamps, like a car photo"""
    if 'soft0' not in bpy.data.objects:
        bg = w.node_tree.nodes['Background']; [w.node_tree.links.remove(l) for l in list(bg.inputs[0].links)]; bg.inputs[0].default_value = (.035, .037, .042, 1); b = ground.node_tree.nodes['Principled BSDF']; b.inputs[0].default_value = (.05, .05, .053, 1); b.inputs['Roughness'].default_value = .45
        for i, (p, sx, sy, e) in enumerate([((0, 0, 5.5), 2.2, 7, 260), ((6, -4, 3.2), 5, 1.2, 230), ((-6, -3, 3), 6, 1, 160), ((3, 7, 3.5), 6, 1.2, 200)]):
            l = bpy.data.lights.new('soft%d' % i, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy = sx, sy, e; o = bpy.data.objects.new('soft%d' % i, l); s.collection.objects.link(o); o['at'] = p
    for i in range(4): o = bpy.data.objects['soft%d' % i]; o.location = c + Vector(o['at']); o.rotation_euler = (c + Vector((0, 0, .5)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    b = bpy.data.materials['Paint'].node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = .45; b.inputs['Roughness'].default_value = .32
    for v, (x, y, z) in {'front': (4.2, -5.4, 2.3), 'back': (4.4, 5.2, 2.3), 'side': (9, 0, 1.0), 'face': (0, -7.5, 1.1)}.items():
        cam.location = c + Vector((x, y, z)); cam.rotation_euler = (c + Vector((0, 0, .6)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{folder}/{n}-{v}.png'; bpy.ops.render.render(write_still=True)
