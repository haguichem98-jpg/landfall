# Terrarium elevation z7 (256px tiles) -> 32768^2 int16 web-mercator grid
import numpy as np, requests, io
from PIL import Image
from concurrent.futures import ThreadPoolExecutor, as_completed
import threading
Z=7;N=128*256
g=np.memmap('raw/elev.i16',dtype='i2',mode='w+',shape=(N,N))
L=threading.local()
def job(x,y):
    if not hasattr(L,'s'):L.s=requests.Session()
    for a in range(6):
        try:
            r=L.s.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=30);r.raise_for_status()
            a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype('f4')
            e=a[...,0]*256+a[...,1]+a[...,2]/256-32768
            g[y*256:y*256+256,x*256:x*256+256]=np.clip(np.round(e),-12000,9000);return 1
        except Exception as ex:err=ex
    print('FAIL',x,y,err,flush=True);return 0
with ThreadPoolExecutor(64) as ex:
    n=0
    for f in as_completed([ex.submit(job,x,y) for x in range(128) for y in range(128)]):
        n+=f.result()
        if n%2000==0:print(n,flush=True)
g.flush();print('done',n)
