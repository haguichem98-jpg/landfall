# class grid -> web-mercator z6(512) fraction planes + mips
import numpy as np, multiprocessing as mp
N=32768; W,H=135000,54000
C={'tree':[10,95],'shrub':[20],'grass':[30],'crop':[40],'built':[50],'bare':[60],'snow':[70],'water':[80],'wet':[90,95],'moss':[100],'none':[0]}
def lat(y): return np.degrees(np.arctan(np.sinh(np.pi*(1-2*y/N))))
r=np.round((84-lat(np.arange(N+1)))*375).astype(int)
c=np.round(np.arange(N+1)*W/N).astype(int)
def band(y0,h=256):
    src=np.memmap('raw/wc.u8',dtype='u1',mode='r',shape=(H,W))
    o={k:np.memmap(f'raw/f_{k}.u8',dtype='u1',mode='r+',shape=(N,N)) for k in C}
    a,b=r[y0],r[y0+h]
    if b<=0 or a>=H:
        o['none'][y0:y0+h]=255;return
    a_,b_=max(a,0),min(max(b,a+1),H)
    s=np.array(src[a_:b_])
    ri=np.clip(r[y0:y0+h]-a_,0,len(s)-1);cnt=np.maximum(np.diff(np.append(ri,len(s))),1)[:,None]*np.diff(c)[None,:]
    for k,v in C.items():
        m=np.isin(s,v).astype('u2') if len(v)>1 else (s==v[0]).astype('u2')
        m=np.add.reduceat(np.add.reduceat(m,c[:-1],1),ri,0)
        o[k][y0:y0+h]=np.minimum(m*255//cnt,255)
if __name__=='__main__':
    for k in C: np.memmap(f'raw/f_{k}.u8',dtype='u1',mode='w+',shape=(N,N)).flush()
    with mp.Pool(4) as p:
        for i,_ in enumerate(p.imap_unordered(band,range(0,N,256))): pass
    def mip(name,dt):
        n=N;a=np.memmap(f'raw/{name}',dtype=dt,mode='r',shape=(N,N))
        for L in range(5,-1,-1):
            n//=2;b=np.memmap(f'raw/{name}.{L}',dtype=dt,mode='w+',shape=(n,n))
            for y in range(0,n,512):
                s=a[2*y:2*y+1024].astype('f4');b[y:y+512]=((s[::2,::2]+s[1::2,::2]+s[::2,1::2]+s[1::2,1::2])/4).round()
            b.flush();a=b
    for k in C: mip(f'f_{k}.u8','u1')
    mip('elev.i16','i2');print('ok')
