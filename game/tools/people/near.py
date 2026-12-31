# The people you talk to, clean from close by: python3 near.py <characters/realistic folder> <game/public/people> um-khaled:4,abu-laith,rima-baker,yazan-coffee-seller,abu-mahmoud-vegetables,hamzeh,faris-cashier,salem,dana,abu-samer-bus-driver   (:4 = how often the cloth is smoothed; needs numpy and pillow)
# From the full models: small webp pictures, only the clips the street model has. Um Khaled: the cloth between arm and body follows both softly.
import sys,io,numpy as np
from glb import *
SRC,OUT=sys.argv[1:3];WHO=sys.argv[3].split(',')
def webp(b,normal,opa):
    I=Image.open(io.BytesIO(b));k=512 if normal else 1024
    if opa: k=512
    if max(I.size)>k: I=I.resize((I.width*k//max(I.size),I.height*k//max(I.size)),Image.LANCZOS)
    f=io.BytesIO();I.save(f,'WEBP',quality=80 if normal else 78,method=6,exact=False);return f.getvalue()
def knit(b):
    # the dye of the cashier's pullover missed some places: brown spots in the folds and under the arms
    I=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(float);h,w=I.shape[:2];y,x=np.mgrid[0:h,0:w]/h
    area=((x>.32)&(x<.68)&(y>.05)&(y<.845)&(((x-.5)/.05)**2+((y-.462)/.052)**2>1))|(((x<.32)|(x>.69))&(y>.43)&(y<.838))
    area&=~(((x>.22)&(x<.335)|(x>.67)&(x<.775))&(y>.695));l=I.mean(2);hit=area&(I[...,0]>I[...,2])&(l>22);ok=area&(I[...,2]>I[...,0]+12)&(l>30);c=I[ok].mean(0);I[hit]=np.clip(l[hit]/l[hit].mean(),.7,1.25)[:,None]*c
    f=io.BytesIO();Image.fromarray(I.clip(0,255).astype('u1')).save(f,'PNG');return f.getvalue()
ARM,LOW=.45,.6 # only cloth that hangs on the arm, the dress at the hips stays black
def lining(j,acc,q,D,names):
    # the black cloth inside the sleeves looks through when the arms bend: it gets the white of the cape (a plain place of the same picture)
    a=q['attributes'];P=acc[a['POSITION']];U=acc[a['TEXCOORD_0']];T=acc[q['indices']].reshape(-1,3);arm=np.array(['Forearm' in s or 'UpperArm' in s for s in names]);w=D[:,arm].sum(1)
    I=np.asarray(BODY.convert('L'));f=T.astype(int);uv=U[f].mean(1);c=I[(uv[:,1]%1*I.shape[0]).astype(int),(uv[:,0]%1*I.shape[1]).astype(int)]
    p=P[f].mean(1);n=np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]);hit=(c<110)&((w[f].mean(1)>ARM)|(np.abs(p[:,0])>.27))&(p[:,1]>LOW)&(p[:,1]<1.3)&(p[:,2]>LINE)
    old=np.unique(f[hit]);new=np.arange(len(old))+len(P);m=dict(zip(old,new));T=T.astype('<u2' if len(P)+len(old)<65536 else '<u4');T[hit]=np.vectorize(m.get)(f[hit])
    for k,i in a.items():
        if acc[i] is None: continue
        acc[i]=np.concatenate([acc[i],acc[i][old]])
    U=acc[a['TEXCOORD_0']];U[new]=WHITE+(U[new]-U[new].mean(0))*.08;acc[q['indices']]=T.reshape(-1,1);print('lining',hit.sum())
def soft(j,acc,turns):
    # one graph of the whole garment: vertices in the same place are one
    names=[j['nodes'][n].get('name','') for n in j['skins'][0]['joints']];nj=len(names)
    for m in j['meshes']:
        for q in m['primitives']:
            if j['materials'][q['material']]['name'] not in ('body','all'): continue
            a=q['attributes'];P=acc[a['POSITION']];J=acc[a['JOINTS_0']].astype(int);W=acc[a['WEIGHTS_0']];W=W.astype('f8')/(1 if W.dtype.kind=='f' else np.iinfo(W.dtype).max)
            _,ix=np.unique(np.round(P,4),axis=0,return_inverse=True);ix=ix.ravel();n=ix.max()+1;D=np.zeros((n,nj))
            for k in range(4): np.add.at(D,(ix,J[:,k]),W[:,k])
            D/=D.sum(1,keepdims=True);T=ix[acc[q['indices']].ravel()].reshape(-1,3);E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);E=E[E[:,0]!=E[:,1]]
            Pu=np.zeros((n,3));Pu[ix]=P;L=1/np.maximum(np.linalg.norm(Pu[E[:,0]]-Pu[E[:,1]],axis=1),1e-3)
            hand=np.array([any(t in s for t in ('Hand','Finger','Head','Neck','Eye','Lip','Mouth','Jaw','Brow','Cheek','Tongue')) for s in names]);keep=np.clip(D[:,hand].sum(1)*3,0,1)
            free=(1-keep)[:,None];D0=D.copy()
            for _ in range(turns):
                S=np.zeros_like(D);w=np.zeros(n);np.add.at(S,E[:,0],D[E[:,1]]*L[:,None]);np.add.at(S,E[:,1],D[E[:,0]]*L[:,None]);np.add.at(w,E[:,0],L);np.add.at(w,E[:,1],L);D+=(S/np.maximum(w,1e-9)[:,None]-D)*free*.6
            top=np.argsort(-D,1)[:,:4];tw=np.take_along_axis(D,top,1);tw/=tw.sum(1,keepdims=True)
            acc[a['JOINTS_0']]=top[ix].astype(acc[a['JOINTS_0']].dtype);acc[a['WEIGHTS_0']]=tw[ix].astype('<f4');j['accessors'][a['WEIGHTS_0']].pop('normalized',None);lining(j,acc,q,D[ix],names);print('soft',n,'moved',np.abs(D-D0).sum(1).mean())
for who in WHO:
    who,_,t=who.partition(':');j,acc,img=read(f'{SRC}/{who}.glb');lite,_,_=read(f'{OUT}/{who}.glb');keep={a['name'] for a in lite['animations']}
    j['animations']=[a for a in j['animations'] if a['name'] in keep]
    if t:
        body=next(m for m in j['materials'] if m['name'] in ('body','all'));BODY=Image.open(io.BytesIO(img[j['textures'][body['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]));WHITE=np.array([.27,.45]);LINE=-.1
        soft(j,acc,int(t))
    if who=='faris-cashier':
        k=j['textures'][next(m for m in j['materials'] if m['name']=='body')['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];img[k]=knit(img[k])
    nr=set();op=set()
    for m in j['materials']:
        if 'normalTexture' in m: nr.add(j['textures'][m['normalTexture']['index']]['source'])
        if m['name']=='opacity': op.add(j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'])
    img=[webp(b,i in nr,i in op) for i,b in enumerate(img)]
    for x in j['textures']: x['extensions']={'EXT_texture_webp':{'source':x.pop('source')}}
    for k in('extensionsUsed','extensionsRequired'): j[k]=sorted(set(j.get(k,[]))|{'EXT_texture_webp'})
    write(f'{OUT}/{who}-near.glb',j,acc,img);import os;print(who,os.path.getsize(f'{OUT}/{who}-near.glb')//1000,[len(b)//1000 for b in img])
