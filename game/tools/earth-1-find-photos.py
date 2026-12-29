import json,urllib.request,re,ssl,os,concurrent.futures as cf
C=ssl.create_default_context(cafile=os.path.expanduser('~/.ccr/ca-bundle.crt'))
B="https://sentinel-cogs.s3.us-west-2.amazonaws.com/"
g=lambda u:urllib.request.urlopen(B+u,context=C,timeout=40).read().decode()
# tiles round Amman, about 34E-38.5E, 29.7N-34.2N
T=[('36','S',c+r) for c in ('XA','YA') for r in ('',)]
T=['36/S/XA','36/S/YA','36/S/XB','36/S/YB','36/R/XV','36/R/YV','36/R/XU','36/R/YU','37/S/BR','37/S/CR','37/S/BS','37/S/CS','37/R/BQ','37/R/CQ','37/R/BP','37/R/CP','36/S/XC','36/S/YC','37/S/BT','37/S/CT']
def one(t):
    out=[]
    for m in (8,9):
        try:x=g(f"?list-type=2&prefix=sentinel-s2-l2a-cogs/{t}/2026/{m}/&delimiter=/")
        except Exception as e:return t,str(e)
        for p in re.findall(r'<Prefix>([^<]*L2A/)</Prefix>',x):
            n=p.split('/')[-2]
            try:j=json.loads(g(p+n+'.json'));q=j['properties'];out.append((round(q['eo:cloud_cover'],2),round(q.get('s2:nodata_pixel_percentage',0),1),p+'TCI.tif'))
            except Exception:pass
    full=[o for o in out if o[1]<2] or sorted(out,key=lambda o:o[1])[:3]
    return t,sorted(full)[:2]
R=dict(cf.ThreadPoolExecutor(10).map(one,T))
json.dump(R,open('s2.json','w'))
for k,v in R.items():print(k,v)
