# jump.py: the recorded jumps, added at the end of moves_m.bin and moves_f.bin.   python jump.py <folder with the two files>
# jump (standing): two recorded jumps on the spot and forwards, half and half. hop (walking): off both feet. leapL, leapR (running): a leap off the left or the right foot, running on
# (a leap in a long robe: the legs open less, so in the air it is mixed with the hop)
# `off` and `land` (seconds) are when the feet leave and touch the ground. The arc of the flight is taken out: the game moves the person up and down
import sys,struct; from build import *; from clips import write
S=dict(jump=([('16_03',184,251),('16_10',290,349)],36,72,.55),hop=([('16_07',239,303),('16_10',290,349)],36,66,.5),leapL=([('49_04',160,214),('16_07',239,303)],16,34,0),leapR=([('49_05',49,108),('16_07',239,303)],16,46,0)); STEP=3; MIX=.5
def low(x,m):
    n=len(x); return np.array([x[max(0,i-min(m,i,n-1-i)):i+min(m,i,n-1-i)+1].mean(0) for i in range(n)])
def fk(f):
    n,par,off,G,pos=cache[f]; P=[None]*len(n)
    for j in range(len(n)): P[j]=pos if par[j]<0 else P[par[j]]+rot(G[n[par[j]]],np.tile(off[j],(len(pos),1)))
    return {n[j]:P[j] for j in range(len(n))}
def one(B,f,a,b,pre,post,spot):
    bvh_=cache.get(f) or cache.setdefault(f,bvh(f'{D}{int(f.split("_")[0]):03d}/{f}.bvh')); names,par,off,G,pos=bvh_; N=pos.shape[0]; A=max(1,a-pre); Z=min(N-1,b+post); c=cmu(B,f,A,Z,step=1,mid=a-A)
    BP=B.P; leg=np.linalg.norm(off[names.index('LeftLeg')])+np.linalg.norm(off[names.index('LeftFoot')]); k=(np.linalg.norm(BP['Bip01 L Calf']-BP['Bip01 L Thigh'])+np.linalg.norm(BP['Bip01 L Foot']-BP['Bip01 L Calf']))/leg
    P=fk(f); toe=np.minimum(P['LeftToeBase'][:,1],P['RightToeBase'][:,1])*k; p=np.array(c['p']); p[:,1]-=np.percentile(toe,5)-B.sole
    t=np.arange(A,Z+1); s=np.clip((t-a)/(b-a),0,1); T=(b-a)/120; p[:,1]-=4*(9.81*T*T/8)*s*(1-s)*.97
    p[:,[0,2]]-=low(p[:,[0,2]],40)
    if spot: # the feet stay where they stand
        F=(P['LeftFoot']+P['RightFoot'])/2*k; h=nz(qm(G['Hips'][a:a+1],inv(G['Hips'][0:1])))[0]; d=rot(h,[0,0,1.]); Y=axis(-np.arctan2(d[0],d[2]),1); rel=rot(np.tile(Y,(len(t),1)),(pos*k-F)[t]); f0=rel[a-A]; # hips as seen from the feet
        g=rel[:,[0,2]].copy(); i,j=a-A,b-A; u=s[i:j+1,None]; g[i:j+1]=g[i]*(1-u)+g[j]*u; p[:,[0,2]]=g
    return dict(n=len(t),q=c['q'],p=p,off=a-A,land=b-A)
def warp(c,at): # to common times
    x=np.arange(c['n']); src=np.interp(at,[0,1,2,3],[0,c['off'],c['land'],c['n']-1]); i=np.floor(src).astype(int); i=np.minimum(i,c['n']-2); w=(src-i)[:,None]; o={}
    for b,v in c['q'].items(): v=np.array(v); o[b]=nz(v[i]*(1-w)+v[i+1]*w)
    return o,c['p'][i]*(1-w)+c['p'][i+1]*w
def make(B,parts,pre,post,spot):
    L=[one(B,f,a,b,pre,post,spot==.55) for f,a,b in parts]; c=L[0]; n=(c['n']-1)//STEP+1; ix=np.arange(n)*STEP; at=np.interp(ix,[0,c['off'],c['land'],c['n']-1],[0,1,2,3]); R=[warp(l,at) for l in L]; q={}
    w=(np.full(n,spot) if spot else MIX*np.clip((at-1)/.2,0,1)*np.clip((2-at)/.25,0,1))[:,None] if len(R)>1 else np.zeros((n,1)) # how much of the second one
    for b in R[0][0]:
        x=R[0][0][b]; y=R[-1][0][b]; q[b]=smooth(nz(x*(1-w)+y*np.sign((x*y).sum(-1,keepdims=True))*w)).tolist()
    return dict(n=n,fps=120/STEP,q=q,p=(R[0][1]*(1-w)+R[-1][1]*w).tolist(),hit=0,off=round(c['off']/120,3),land=round(c['land']/120,3))
def add(path,clips):
    d=open(path,'rb').read(); n=struct.unpack('<I',d[:4])[0]; head=json.loads(d[4:4+n]); buf=d[4+n:]; first=min((h['q'][0][1] for h in head if h['name'] in S),default=len(buf)); head=[h for h in head if h['name'] not in S]; buf=buf[:first]
    for name,c in clips.items():
        ch=[]
        for b,v in c['q'].items(): v=np.array(v); w=v[:1] if np.abs(v-v[0]).max()<2e-3 else v; x=(np.clip(w,-1,1)*32767).round().astype('<i2').tobytes(); ch.append([b,len(buf),len(w)]); buf+=x
        po=len(buf); buf+=(np.array(c['p'])*10000).round().astype('<i2').tobytes(); head.append(dict(name=name,n=c['n'],fps=c['fps'],hit=0,loop=0,off=c['off'],land=c['land'],q=ch,p=po))
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); open(path,'wb').write(struct.pack('<I',len(h))+h+buf); print(path,len(d)//1024,'->',(len(h)+len(buf))//1024,'KB')
if __name__=='__main__':
    for s in 'mf':
        B=Body(s); B.sole=B.P['Bip01 L Toe0'][1]; c={n:make(B,*v) for n,v in S.items()}; add(f'{sys.argv[1]}/moves_{s}.bin',c)
        for n,x in c.items(): p=np.array(x['p']); print(n,x['n'],x['off'],x['land'],np.round(p[::4],2).tolist())
