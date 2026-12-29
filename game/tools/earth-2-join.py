import rasterio,json,os,sys,numpy as np,concurrent.futures as cf,time
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
from PIL import Image
import scipy.ndimage as nd
os.environ.update(CURL_CA_BUNDLE=os.path.expanduser('~/.ccr/ca-bundle.crt'),GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_TIMEOUT='40',GDAL_HTTP_MAX_RETRY='3',GDAL_CACHEMAX='256')
R=json.load(open('s2.json'))
name,W,S,E,N,w,h=sys.argv[1],*map(float,sys.argv[2:6]),*map(int,sys.argv[6:8])
ps=[c[2] for t in (sys.argv[8].split(',') if len(sys.argv)>8 else R) for c in R[t][:2 if '37/S/BR' in t or 'YU' in t else 1]]
# overview to open directly: 10 m source pixels per output pixel
k=(E-W)*94460/w/10; lev=None
for i,f in enumerate((2,4,8,16)):
    if f<=k*1.01:lev=i
def one(a):
    p,b=a;t=time.time();c=f"cache/{name}_{p.split('/')[-2]}_{b}.npy"
    if os.path.exists(c):return np.load(c)
    try:
        kw={} if lev is None else {'overview_level':lev}
        with rasterio.open('/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/'+p.replace('TCI',b),**kw) as d:
            with WarpedVRT(d,crs='EPSG:4326',transform=from_bounds(W,S,E,N,w,h),width=w,height=h,resampling=Resampling.bilinear,nodata=0) as v:x=v.read(1).astype(np.float32)
        np.save(c,x);print(p[-32:],b,round(time.time()-t),flush=True);return x
    except Exception as e: print(p,b,str(e)[:200],flush=True)
os.makedirs('cache',exist_ok=True)
J=[(p,b) for p in ps for b in ('B04','B03','B02')];X=list(cf.ThreadPoolExecutor(12).map(one,J))
out=np.zeros((3,h,w),np.float32);cnt=np.zeros((h,w),np.float32)
for i in range(0,len(X),3):
    if any(x is None for x in X[i:i+3]):print('missing',J[i]);continue
    a=np.stack(X[i:i+3]);ok=a.min(0)>0
    f=np.clip(nd.distance_transform_edt(np.pad(ok,1))[1:-1,1:-1]/(w/60),0,1)*ok+1e-4*ok
    out+=a*f;cnt+=f
out=np.where(cnt>0,out/np.maximum(cnt,1e-9),0)
np.save(name+'_raw.npy',out.astype(np.uint16));print(name,'DONE',(cnt==0).mean(),[np.percentile(o[cnt>0],[1,50,99]).round() for o in out],flush=True)
