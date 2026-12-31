# all recorded clips -> moves_<m|f>.json (local quaternions on our skeleton, pelvis place in metres: x left, y up, z ahead)
import json,re,sys,numpy as np
D='/home/user/una-dinosauria/cmu-mocap/data/'
def qm(a,b):
    a,b=np.asarray(a,float),np.asarray(b,float); ax,ay,az,aw=np.moveaxis(a,-1,0); bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
inv=lambda q:np.asarray(q,float)*np.array([-1,-1,-1,1.])
def rot(q,v): q=np.asarray(q,float); v=np.broadcast_to(np.asarray(v,float),q.shape[:-1]+(3,)); u=q[...,:3]; t=2*np.cross(u,v); return v+q[...,3:]*t+np.cross(u,t)
def axis(a,d): a=np.asarray(a,float)*.5; r=np.zeros(a.shape+(4,)); r[...,d]=np.sin(a); r[...,3]=np.cos(a); return r
def between(a,b): a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); q=np.append(np.cross(a,b),1+a@b); return q/np.linalg.norm(q)
nz=lambda q:q/np.linalg.norm(q,axis=-1,keepdims=True)
def smooth(l): # no sign jumps
    l=np.array(l,float)
    for i in range(1,len(l)):
        if l[i]@l[i-1]<0: l[i]*=-1
    return l
def bvh(p):
    L=open(p).read().split('\n'); names=[];par=[];off=[];ch=[];st=[];i=0
    while not L[i].startswith('MOTION'):
        w=L[i].split(); i+=1
        if not w: continue
        if w[0] in('ROOT','JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); off.append(None); ch.append([]); cur=len(names)-1
        elif w[0]=='End': cur=-9
        elif w[0]=='{': st.append(cur)
        elif w[0]=='}': st.pop()
        elif w[0]=='OFFSET' and cur>=0: off[cur]=list(map(float,w[1:4]))
        elif w[0]=='CHANNELS': ch[cur]=w[2:]
    M=np.array([list(map(float,l.split())) for l in L[i+3:] if l.strip()]); k=0; G=[];pos=None
    for j,n in enumerate(names):
        q=np.tile([0,0,0,1.],(len(M),1)); P=np.zeros((len(M),3))
        for c in ch[j]:
            v=M[:,k]; k+=1; a='XYZ'.index(c[0])
            if c.endswith('position'): P[:,a]=v
            else: q=qm(q,axis(np.radians(v),a))
        G.append(q if par[j]<0 else qm(G[par[j]],q))
        if par[j]<0: pos=P
    return names,par,np.array(off),dict(zip(names,G)),pos
# ours <- theirs
MAP={'Pelvis':'Hips','Spine':'LowerBack','Spine1':'Spine','Spine2':'Spine1','Neck':'Neck1','Head':'Head'}
for a,b in(('L','Left'),('R','Right')): MAP.update({a+' Clavicle':b+'Shoulder',a+' UpperArm':b+'Arm',a+' Forearm':b+'ForeArm',a+' Hand':b+'Hand',a+' Thigh':b+'UpLeg',a+' Calf':b+'Leg',a+' Foot':b+'Foot',a+' Toe0':b+'ToeBase'})
CORE=['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[s+' '+b for s in 'LR' for b in('Clavicle','UpperArm','Forearm','Hand','Thigh','Calf','Foot','Toe0')]
FING=[f'{s} Finger{a}{b}' for s in 'LR' for a in range(5) for b in('','1','2')]
class Body:
    def __init__(s,sex):
        N=json.load(open(sex+'_rest.json')); s.N={n['name']:n for n in N}; s.sex=sex
        s.W={}; s.P={}
        for n in N: pass
        def world(n):
            if n['name'] in s.W: return s.W[n['name']],s.P[n['name']],s.S[n['name']]
            if n['par']<0: q,p,k=np.array(n['r'],float),np.array(n['t'],float),1.0
            else:
                a,b,c=world(N[n['par']]); q=qm(a,n['r']); k=c*n['s'][0]; p=b+c*rot(a,n['t'])
            if n['name']=='Bip01': k=n['s'][0]*1.0
            s.W[n['name']]=q; s.P[n['name']]=p; s.S[n['name']]=k; return q,p,k
        s.S={}
        for n in N: world(n)
        s.par={n['name']:(N[n['par']]['name'] if n['par']>=0 else None) for n in N}
        # T-pose: arms to the sides, legs straight down, as in the recordings
        T={}; nxt={'Clavicle':None,'UpperArm':'Forearm','Forearm':'Hand','Hand':'Finger2','Thigh':'Calf','Calf':'Foot'}
        for b in ['Bip01 '+c for c in CORE]:
            q=s.W[b]; part=b[8:]; side=b[6:7]
            if nxt.get(part) and side in 'LR':
                d=s.P[f'Bip01 {side} {nxt[part]}']-s.P[b]; to=np.array([1. if side=='L' else -1.,0,0]) if part in('UpperArm','Forearm','Hand') else np.array([0,-1.,0]); q=qm(between(d,to),q)
            T[b]=q
        s.T=T
    def local(s,G): # world rotations -> local ones
        out={}
        for b,q in G.items(): p=s.par[b]; pq=G[p] if p in G else s.W[p]; out[b[6:]]=smooth(nz(qm(inv(pq),q)))
        return out
cache={}
def cmu(body,f,a,b,face=0,flip=False,step=4,mid=0):
    if f not in cache: cache[f]=bvh(f'{D}{int(f.split("_")[0]):03d}/{f}.bvh')
    names,par,off,G,pos=cache[f]; ix=np.arange(a,b+1,step); G0={k:v[0] for k,v in G.items()}
    # turn everything so that the hips look ahead (+z) in the middle picture, plus `face`
    h=nz(qm(G['Hips'][ix],inv(G0['Hips']))); mid=h[mid]; d=rot(mid,[0,0,1.]); Y=axis(-np.arctan2(d[0],d[2])+np.radians(face),1); W={}
    for t,sname in MAP.items(): W['Bip01 '+t]=qm(Y,qm(qm(G[sname][ix],inv(G0[sname])),body.T['Bip01 '+t]))
    hip=np.array([0,0.,0]); leg=np.linalg.norm(off[names.index('LeftLeg')])+np.linalg.norm(off[names.index('LeftFoot')]); BP=body.P; ours=np.linalg.norm(BP['Bip01 L Calf']-BP['Bip01 L Thigh'])+np.linalg.norm(BP['Bip01 L Foot']-BP['Bip01 L Calf']); k=ours/leg; p=rot(np.tile(Y,(len(ix),1)),(pos[ix]-pos[ix[0]]*[1,0,1]))*k
    L=body.local(W)
    if flip: # left and right change places
        raise SystemExit
    return {'n':len(ix),'q':{k:v.tolist() for k,v in L.items()},'p':p.tolist()}
if __name__=='__main__':
    B=Body('m'); r=json.load(open('rb_m.json'))['static/m_idle_breathe_01']; idle={b:n['idle'].get('rotation') for b,n in B.N.items() if n.get('idle')}
    for b in ['Bip01 Spine','Bip01 L UpperArm','Bip01 R Hand','Bip01 L Thigh','Bip01 R Finger2']: print(b,np.round(r['q'][b][0],3),np.round(idle[b],3) if idle.get(b) else None)
    print('pelvis',r['q']['Bip01 Pelvis'][0],idle['Bip01 Pelvis'])
    print({k:np.round(v,2).tolist() for k,v in B.P.items() if k[6:] in('Pelvis','Head','L Hand','R Hand','L Foot','L UpperArm','L Forearm')})
    n,p,o,G,pos=bvh(D+'014/14_01.bvh'); print(list(zip(n,p))); print(pos[0],pos[1],[np.round(G[k][0],2).tolist() for k in('Hips','LeftArm','LeftForeArm','LeftUpLeg')], o[n.index('LeftArm')],o[n.index('LeftForeArm')])
