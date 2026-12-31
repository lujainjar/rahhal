import json,struct,io,numpy as np
from PIL import Image
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'};N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    def view(i): v=j['bufferViews'][i];o=v.get('byteOffset',0);return B[o:o+v['byteLength']]
    acc=[]
    for a in j['accessors']:
        if 'sparse' in a or 'bufferView' not in a: acc.append(None);continue  # only seen on colours, which are left out
        v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);d=np.dtype(CT[a['componentType']]);k=N[a['type']];assert not v.get('byteStride') or v['byteStride']==d.itemsize*k
        acc.append(np.frombuffer(B,d,a['count']*k,o).reshape(-1,k).copy())
    return j,acc,[view(i['bufferView']) for i in j.get('images',[])]
def write(p,j,acc,imgs):
    # keeps only what is used
    use={};out=bytearray();views=[];A=[]
    def put(b,target=None):
        while len(out)%4: out.append(0)
        views.append({'buffer':0,'byteOffset':len(out),'byteLength':len(b),**({'target':target} if target else {})});out.extend(b);return len(views)-1
    def ac(i,target=None):
        if i in use: return use[i]
        a=dict(j['accessors'][i]);x=acc[i];a['bufferView']=put(x.tobytes(),target);a.pop('byteOffset',None);a['count']=len(x);a['componentType']=next(k for k,c in CT.items() if np.dtype(c)==x.dtype)
        if target==34962 and a['type']=='VEC3': a['min']=[float(v) for v in x.min(0)];a['max']=[float(v) for v in x.max(0)]
        A.append(a);use[i]=len(A)-1;return use[i]
    for a in j['animations']: assert all(c['target']['path']!='weights' for c in a['channels'])
    for m in j['meshes']:
        m.pop('weights',None);m.pop('extras',None)  # the face shapes are not used in the game (the jaw is a bone)
        for q in m['primitives']: q.pop('targets',None);q['attributes']={k:ac(i,34962) for k,i in q['attributes'].items() if not k.startswith('COLOR')};q['indices']=ac(q['indices'],34963)
    for s in j['skins']: s['inverseBindMatrices']=ac(s['inverseBindMatrices'])
    for a in j['animations']:
        for s in a['samplers']: s['input']=ac(s['input']);s['output']=ac(s['output'])
    if imgs: j['images']=[{'mimeType':'image/webp','name':i.get('name',''),'bufferView':put(b)} for i,b in zip(j['images'],imgs)]
    j['accessors']=A;j['bufferViews']=views
    while len(out)%4: out.append(0)
    j['buffers']=[{'byteLength':len(out)}];s=json.dumps(j,separators=(',',':')).encode();s+=b' '*(-len(s)%4)
    open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(s)+len(out))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(out),b'BIN\0')+bytes(out))
