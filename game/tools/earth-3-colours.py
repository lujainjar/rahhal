import numpy as np
from PIL import Image
for n in ('city','mid','region'):
    try:a=np.load(n+'_raw.npy').astype(np.float32)
    except Exception as e:print(e);continue
    bad=a.sum(0)==0
    r=np.clip(a-[[[150]],[[250]],[[400]]],0,None)/10000        # rough haze removal
    l=r.mean(0,keepdims=True); r=l+(r-l)*1.05
    v=1-np.exp(-np.clip(r,0,None)*2.6)
    o=np.clip(v,0,1)**(1/1.75)
    im=(o*255).astype(np.uint8).transpose(1,2,0)
    Image.fromarray(im).save(n+'.png');print(n,im.shape,im.mean((0,1)),bad.mean())
