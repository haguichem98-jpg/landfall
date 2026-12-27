# ESA WorldCover 2021 -> one global class grid at 375 px/deg (lat 84..-60)
import numpy as np, rasterio, requests, re, sys, os
from concurrent.futures import ThreadPoolExecutor, as_completed
B='https://esa-worldcover.s3.eu-central-1.amazonaws.com/'
keys=[];tok=None
while True:
    p={'list-type':'2','prefix':'v200/2021/map/'}
    if tok:p['continuation-token']=tok
    t=requests.get(B,params=p).text
    keys+=re.findall(r'<Key>(.*?_Map\.tif)</Key>',t)
    m=re.search(r'<NextContinuationToken>(.*?)<',t)
    if not m:break
    tok=m[1]
print(len(keys),flush=True)
W,H=135000,54000
g=np.memmap('raw/wc.u8',dtype='u1',mode='w+',shape=(H,W))
def job(k):
    m=re.search(r'_([NS])(\d\d)([EW])(\d\d\d)_',k)
    lat=int(m[2])*(1 if m[1]=='N' else -1); lon=int(m[4])*(1 if m[3]=='E' else -1)
    for a in range(5):
        try:
            with rasterio.open('/vsicurl/'+B+k) as d: im=d.read(1,out_shape=(1125,1125))
            r=(84-(lat+3))*375; c=(lon+180)*375
            g[r:r+1125,c:c+1125]=im; return 1
        except Exception as e: err=e
    print('FAIL',k,err,flush=True); return 0
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY=4,GDAL_CACHEMAX=512):
    with ThreadPoolExecutor(48) as ex:
        n=0
        for f in as_completed([ex.submit(job,k) for k in keys]):
            n+=f.result()
            if n%200==0:print(n,flush=True)
g.flush();print('done',n)
