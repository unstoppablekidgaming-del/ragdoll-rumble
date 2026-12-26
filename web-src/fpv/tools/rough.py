# Builds src/rough.js: real CC0 ambientCG roughness maps matching photos.js (G) + cavity occlusion taken from each normal map (R).
import base64, io, json, math, re
import numpy as np
from PIL import Image, ImageFilter
S='/tmp/claude-0/s/470786727703/scratchpad/'; N=384
P=json.loads(re.search(r'PHOTOS = (\{.*\});', open(S+'fpv/src/photos.js').read(), re.S).group(1))
img=lambda s: Image.open(io.BytesIO(base64.b64decode(s.split(',')[1]))).convert('RGB').resize((N,N), Image.LANCZOS)
src={'asphalt':'street_asphalt_Roughness.jpg','concrete':'sidewalk_concrete_Roughness.jpg','brick':'wall_brick_Roughness.png','rust':'metal_rusty_paint_Roughness.jpg','plaster':'wall_plaster_dirty_Roughness.jpg'}
src.update({k:src['rust'] for k in ('paint','corrugated','container')}); src['facade']=src['plaster']
def blur(a,r):
    k=3*r; t=np.pad(a,k,mode='wrap'); im=Image.fromarray(t.astype(np.float32),'F')
    x=np.arange(-k,k+1); w=np.exp(-x*x/(2*r*r)); w/=w.sum()
    t=np.apply_along_axis(lambda v:np.convolve(v,w,'same'),0,t); t=np.apply_along_axis(lambda v:np.convolve(v,w,'same'),1,t); return t[k:-k,k:-k]
out={}
for k in P:
    n=np.asarray(img(P[k]['n'])).astype(float)/255*2-1
    # height from normals (FFT integration), cavity = how far below its surroundings a point lies
    fx=np.fft.fftfreq(N)[None,:]*2*np.pi; fy=np.fft.fftfreq(N)[:,None]*2*np.pi
    gx=-n[...,0]/np.clip(n[...,2],.2,1); gy=n[...,1]/np.clip(n[...,2],.2,1); d=fx**2+fy**2; d[0,0]=1
    h=np.real(np.fft.ifft2((-1j*fx*np.fft.fft2(gx)-1j*fy*np.fft.fft2(gy))/d)); c=h-blur(h,8); c/=c.std()+1e-6
    ao=np.clip(1+np.minimum(c,0)*.28,.25,1)
    r=np.asarray(Image.open(S+'tlstex/'+src[k]).convert('L').resize((N,N),Image.LANCZOS)).astype(float)/255 if k in src else np.clip(.86+c*.05,.6,1)
    if k=='facade': # window glass is the dark part of the colour photo
        l=np.asarray(img(P[k]['c']).convert('L')).astype(float)/255; r=np.where(l<.4,.12,r)
    a=np.stack([ao,r,np.zeros_like(r)],-1); b=io.BytesIO(); Image.fromarray((a*255+.5).clip(0,255).astype(np.uint8)).save(b,'JPEG',quality=80,subsampling=0,optimize=True)
    out[k]={'t':'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode(),'m':round(float(r.mean()),3)}
    print(k,out[k]['m'],round(float(ao.mean()),2),len(out[k]['t'])//1024,'KB')
open(S+'fpv/src/rough.js','w').write('// CC0 ambientCG roughness maps (G) with cavity occlusion from the matching normal map (R); m = mean roughness.\nexport const ROUGH = '+json.dumps({k:v for k,v in out.items() if k!='paint'})+';\nROUGH.paint = ROUGH.rust;\n')
