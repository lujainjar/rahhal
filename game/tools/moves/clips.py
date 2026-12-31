# clips.py: which pieces go in the game. python clips.py out_dir
import sys,struct; from build import *
RAW=dict(jab=('14_02',1925,2070,1989,'L'),jab2=('13_17',300,460,364,'L'),cross=('14_01',2090,2260,2168,'R'),cross2=('14_02',1500,1650,1567,'R'),hook=('14_02',940,1110,1018,'R'),hook2=('14_01',2250,2420,2326,'R'),upper=('13_17',170,330,238,'R'),upper2=('13_17',320,480,390,'R'),kick=('135_04',300,520,375,'RF'),kick2=('111_19',90,300,148,'R'),bigR=('13_17',2560,2740,2620,'R'),
 getup=('140_08',0,1200,0,None),getup2=('139_18',0,1200,0,None),fall=('90_16',0,724,0,None),guard=('14_01',5000,5300,5337,'L'),guard2=('14_02',5230,5380,5209,'L'))
def heading(f,at,limb):
    if f not in cache: cache[f]=bvh(f'{D}{int(f.split("_")[0]):03d}/{f}.bvh')
    names,par,off,G,pos=cache[f]; P={}
    for j,n in enumerate(names): P[n]=pos[at] if par[j]<0 else P[names[par[j]]]+rot(G[names[par[j]]][at],off[j])
    e=('Left' if limb[0]=='L' else 'Right')+('Foot' if limb.endswith('F') else 'Hand'); d=P[e]-P['Hips']; return np.arctan2(d[0],d[2])
def piece(B,name,step=4):
    f,a,b,at,limb=SPEC.get(name) or RAW[name]
    if f not in cache: cache[f]=bvh(f'{D}{int(f.split("_")[0]):03d}/{f}.bvh')
    b=min(b,len(cache[f][4])-1); c=cmu(B,f,a,b,step=step,mid=-1); names,par,off,G,pos=cache[f]
    if limb:
        # face where the blow goes
        h=nz(qm(G['Hips'][a:a+1],inv(G['Hips'][0:1])))[0]; d=rot(h,[0,0,1.]); have=np.arctan2(d[0],d[2]); fix=np.degrees(have-heading(f,min(at,len(pos)-1),limb)); c=cmu(B,f,a,b,face=fix,step=step)
    c['fps']=120/step; c['hit']=(at-a)/120 if limb else 0; return c
def write(path,clips):
    head=[];buf=b''
    for n,c in clips.items():
        ch=[]
        for b,v in c['q'].items():
            v=np.array(v)[:, :]; const=np.abs(v-v[0]).max()<2e-3; w=v[:1] if const else v
            d=(np.clip(w,-1,1)*32767).round().astype('<i2').tobytes(); ch.append([b,len(buf),len(w)]); buf+=d
        p=(np.array(c['p'])*10000).round().astype('<i2').tobytes(); po=len(buf); buf+=p
        head.append(dict(name=n,n=c['n'],fps=c['fps'],hit=round(c.get('hit',0),3),loop=c.get('loop',0),q=ch,p=po))
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*((2-len(h)%2)%2+ (4-(len(h)+4+(2-len(h)%2)%2)%4)%4); h+=b' '*((4-(len(h))%4)%4)
    open(path,'wb').write(struct.pack('<I',len(h))+h+buf); print(path,len(buf)//1024,'KB',[(x['name'],x['n']) for x in head])
def rocket(B,sex,name,a=0,b=None,every=1):
    r=json.load(open(f'rb_{sex}.json'))[name.replace('$',sex)]; b=b or r['n']-1; ix=list(range(a,b+1,every)); K=qm(B.N['Bip01 Pelvis']['idle']['rotation'],inv(json.load(open(f'rb_{sex}.json'))[f'static/{sex}_idle_breathe_01']['q']['Bip01 Pelvis'][0]))
    # the hips: find how the two worlds are turned against each other
    q={k[6:]:smooth(np.array(v)[ix]) for k,v in r['q'].items() if k[6:] in CORE+FING}; q['Pelvis']=smooth(qm(np.tile(K,(len(ix),1)),np.array(r['q']['Bip01 Pelvis'])[ix]))
    p=np.array(r['p']['Bip01 Pelvis'])[ix]; p=np.stack([p[:,0],p[:,2],-p[:,1]],-1); return dict(n=len(ix),fps=30/every,q={k:v.tolist() for k,v in q.items()},p=p.tolist())

SPEC=dict(jab=('14_02',1948,2050,1989,'L'),cross=('13_17',2575,2700,2620,'R'),hook=('14_02',968,1090,1018,'R'),upper=('13_17',190,320,238,'R'),kick=('135_04',318,470,375,'RF'),over=('14_01',2272,2410,2326,'R'),
 guard=('14_01',4990,5130,5337,'L'),getup=('140_08',90,620,0,None),getface=('140_01',60,520,0,None))
LOOP={'guard':10,'sit':20,'attable':20}
def close(c,m):
    for v in c['q'].values():
        v0=np.array(v); n=len(v0)
        for j in range(m):
            t=(j+1)/m; t=t*t*(3-2*t); a=v0[n-m+j]; b=v0[0]*(1 if a@v0[0]>0 else -1); v0[n-m+j]=nz(a*(1-t)+b*t)
        v[:]=v0.tolist()
    p=np.array(c['p']); n=len(p); p-=np.linspace(0,1,n)[:,None]*(p[-1]-p[0]); c['p']=p.tolist(); c['loop']=1; return c
if __name__=='__main__':
    for s in 'mf':
        B=Body(s); c={n:piece(B,n) for n in SPEC}
        for n in('getup','getface'): # the root stands where the person will stand at the end
            p=np.array(c[n]['p']); p[:,0]-=p[-1,0]; p[:,2]-=p[-1,2]; c[n]['p']=p.tolist(); print(n,np.round(p[::25],2).tolist())
        drink={'m':(75,315),'f':(45,285)}[s]
        for n,f,a,b in(('drink','static/$_drink_drinking',*drink),('take','static/$_documents_take',0,None),('sit','static/$_sit_chair_breathe_01',0,240),('attable','static/$_sit_table_breathe_01',0,240),('sitdown','xyz/$_sit_down_chair_01',0,None),('standup','xyz/$_sit_stand_up_chair_01',0,None)): c[n]=rocket(B,s,f,a,b,2 if n in('sit','attable') else 1)
        for n,m in LOOP.items(): close(c[n],m)
        write(sys.argv[1]+f'/moves_{s}.bin',c)
