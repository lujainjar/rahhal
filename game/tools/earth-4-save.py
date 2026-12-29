# earth-blue-marble.jpg: from the npm package three-globe, folder example/img
import os
import numpy as np
from PIL import Image
import scipy.ndimage as nd
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../public/earth/');os.makedirs(O,exist_ok=True)
def sm(x,a,b):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
g=Image.open('earth-blue-marble.jpg').convert('RGB');g.save(O+'globe.webp',quality=82);G=np.asarray(g).astype(float)
for n,q in(('city',80),('mid',80),('region',82)):
    im=np.asarray(Image.open(n+'.png')).astype(float);h,w,_=im.shape
    l=im.mean(2,keepdims=True);im=l+(im-l)*[[[.9,.9,.82]]];y,x=np.mgrid[:h,:w]
    e=np.minimum(np.minimum(x,w-1-x)/w,np.minimum(y,h-1-y)/h);a=sm(e,.0,.12 if n!='city' else .06)
    if n=='region':
        raw=np.load('region_raw.npy').astype(float);bad=(raw.sum(0)==0)
        # the sea and missing tiles: use the globe picture there
        sea=(raw[0]<650)&(raw[2]<900)|bad
        lab,k=nd.label(sea);sz=nd.sum(sea,lab,range(1,k+1));big=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>12000]);print(k,sorted(sz)[-5:])
        ok=nd.binary_erosion(~big,iterations=2,border_value=0)
        d=nd.distance_transform_edt(np.pad(ok,1))[1:-1,1:-1];lon=33.7+4.6*x/w
        a=np.minimum(a,np.where(ok,sm(d,0,4),0));ee=nd.distance_transform_edt(np.pad(~bad|(raw.sum(0)>0),1))[1:-1,1:-1]
        ys=np.where((~bad).mean(1)>.3)[0];xs=np.where((~bad).mean(0)>.3)[0];x0,x1,y0,y1=xs[0]+14,xs[-1]-14,ys[0],ys[-1]-14;print(x0,x1,y0,y1)
        a=np.minimum(a,sm(np.minimum(np.minimum(x-x0,x1-x),np.minimum(y-y0,y1-y)),0,190))
        hole=nd.binary_dilation(bad&~big,iterations=3);ix=nd.distance_transform_edt(hole,return_distances=False,return_indices=True);im=im[ix[0],ix[1]];a=np.where(hole&(a>0),np.maximum(a,.999*(nd.uniform_filter(a,41)>.9)),a)
        #miss=nd.binary_opening(bad,iterations=8);a=np.minimum(a,sm(nd.distance_transform_edt(~miss),0,40) if 0 else 1)
    out=np.dstack([np.clip(im,0,255),a*255]).astype(np.uint8)
    I=Image.fromarray(out,'RGBA')
    I.save(O+n+'.webp',quality=q,alpha_quality=80)
    if n=='city':I.resize((1654,1668),Image.LANCZOS).save(O+'city-low.webp',quality=78)
