# Rocketbox recorded clips -> local quaternions per bone, 30 fps
import bpy,sys,json,re
from mathutils import Matrix
R='/home/user/microsoft/microsoft-rocketbox/Assets/Animations/all_animations_max_motextr_'
out={}
for name in sys.argv[2:]:
  bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.fps=30
  bpy.ops.import_scene.fbx(filepath=R+name+'.max.fbx')
  src=next(o for o in bpy.data.objects if o.type=='ARMATURE'); act=src.animation_data.action; f0,f1=map(int,act.frame_range); bones=[b for b in src.data.bones if b.name.startswith('Bip01') and not re.search('Nub|Eye|Lip|lip|Mouth|Cheek|Mass|Jaw|Nose|Can|Tong',b.name)]
  o={'n':f1-f0+1,'fps':sc.render.fps,'q':{b.name:[] for b in bones},'p':{b.name:[] for b in bones if b.name in('Bip01','Bip01 Pelvis')}}
  for f in range(f0,f1+1):
    sc.frame_set(f)
    for b in bones:
      pb=src.pose.bones[b.name]; M=pb.matrix if not pb.parent else pb.parent.matrix.inverted()@pb.matrix
      q=M.to_quaternion(); o['q'][b.name].append([q.x,q.y,q.z,q.w])
      if b.name in o['p']: o['p'][b.name].append(list((src.matrix_world@pb.matrix).to_translation()))
  o['w']=[list(r) for r in src.matrix_world]; out[name]=o; print(name,o['n'],list(o['q'])[:4],o['p'].get('Bip01 Pelvis',[0])[0],o['p'].get('Bip01 Pelvis',[0])[-1],flush=True)
json.dump(out,open(sys.argv[1],'w'))
