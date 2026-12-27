"""Paint the atlas tiles. Per tile two WebPs:
 c/z/x/y.webp  516px colour (512 + 2px gutter): land colour, bled out past the coast
 d/z/x/y.webp  520x1296 grey data: coast distance 516 + 6 planes of 260 (elev, sea-floor shade, trees, built, crops, warmth)"""
import numpy as np, json, os, sys, io, multiprocessing as mp, rasterio
from rasterio.features import rasterize
from rasterio.windows import Window
from affine import Affine
from scipy import ndimage as nd
from PIL import Image
from shapely.geometry import shape, box
from shapely.strtree import STRtree
from shapely import transform, make_valid
OUT=sys.argv[1]; LV=[int(x) for x in sys.argv[2].split(',')]
ONLY=eval(sys.argv[3]) if len(sys.argv)>3 else None   # (z,x0,y0,x1,y1) tile window
PAD=48; WORLD=20037508.342789244
def merc(a):
    y=np.clip(a[:,1],-85.6,85.6)
    return np.c_[(a[:,0]+180)/360,.5-np.log(np.tan(np.pi/4+np.radians(y)/2))/(2*np.pi)]
def load(n,flt=lambda p:True):
    out=[]
    for f in json.load(open(f'raw/{n}.geojson'))['features']:
        if not flt(f['properties']) or not f['geometry']:continue
        g=make_valid(shape(f['geometry']));out+=[q for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' for t in [make_valid(transform(p,merc))] for q in (t.geoms if hasattr(t,'geoms') else [t]) if q.geom_type=='Polygon']
    return out
def wetlakes():
    # salt pans are mapped as lakes, but the satellite sees dry ground: leave those as land
    a=np.memmap('raw/f_water.u8.4',dtype='u1',mode='r',shape=(8192,8192));keep=[];dry=0
    for p in load('ne_10m_lakes'):
        b=p.bounds;x0,y0=int(b[0]*8192),int(b[1]*8192);x1,y1=int(b[2]*8192)+1,int(b[3]*8192)+1
        if (x1-x0)*(y1-y0)>12:
            m=rasterize([p],out_shape=(y1-y0,x1-x0),transform=Affine(1/8192,0,x0/8192,0,1/8192,y0/8192),dtype='u1')
            if m.sum()>4 and a[y0:y1,x0:x1][m>0].mean()/255<.3: dry+=1;continue
        keep.append(p)
    print('dry lakes',dry,flush=True);return keep
def init():
    global LAND,LAKE,GLAC,SHELF
    def cut(ps):   # split huge polygons so chunk rasterising is quick
        o=[]
        for p in ps:
            b=p.bounds
            if len(p.exterior.coords)<4000: o.append(p);continue
            for i in range(16):
                for j in range(16):
                    q=box(i/16-1e-9,j/16-1e-9,(i+1)/16+1e-9,(j+1)/16+(.02 if j==15 else 1e-9))
                    if b[0]<(i+1)/16 and b[2]>i/16 and b[1]<(j+1)/16 and b[3]>j/16:
                        r=p.intersection(q);o+=[t for t in (r.geoms if hasattr(r,'geoms') else [r]) if t.geom_type=='Polygon' and not t.is_empty]
        return o
    LAND=STRtree(cut(load('ne_10m_land')+load('ne_10m_minor_islands')))
    LAKE=STRtree(cut(wetlakes()))
    GLAC=STRtree(cut(load('ne_10m_glaciated_areas')));SHELF=STRtree(cut(load('ne_10m_antarctic_ice_shelves_polys')))
def cover(tree,x0,y0,w,h,n,ss):
    q=tree.query(box(x0/n,y0/n,(x0+w)/n,(y0+h)/n));g=[tree.geometries[i] for i in q]
    if not g:return np.zeros((h,w),'f4')
    r=rasterize(g,out_shape=(h*ss,w*ss),transform=Affine(1/(n*ss),0,x0/n,0,1/(n*ss),y0/n),fill=0,default_value=1,dtype='u1',all_touched=False)
    return r.reshape(h,ss,w,ss).mean((1,3),dtype='f4')
def rd(name,dt,L,x0,y0,w,h):
    n=512<<L;a=np.memmap(f'raw/{name}'+('' if L==6 else f'.{L}'),dtype=dt,mode='r',shape=(n,n))
    ys=np.clip(np.arange(y0,y0+h),0,n-1);xs=np.arange(x0,x0+w)%n
    ya=ys[0];blk=a[ya:ys[-1]+1]
    if x0>=0 and x0+w<=n: v=np.array(blk[:,x0:x0+w])
    else: v=blk[:,xs]
    return v[ys-ya].astype('f4')
hexc=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],'f4')
def ramp(t,stops):
    p=[s[0] for s in stops];c=np.array([hexc(s[1]) for s in stops])
    return np.stack([np.interp(t,p,c[:,i]) for i in range(3)],-1).astype('f4')
ZF=[34,20,12,7.5,5,3.5,2.6]
def shade(e,res,zf,soft=1.0):
    gy,gx=np.gradient(e);k=zf/res
    gx=gx*k;gy=gy*k;m=np.sqrt(gx*gx+gy*gy)+1e-6;c=np.arctan(m*soft)/(m);gx*=c;gy*=c   # compress steep slopes
    L=0
    for az,w in((315,.6),(270,.2),(0,.2)):
        a=np.radians(az);lx,ly=np.sin(a),-np.cos(a);alt=np.radians(48)
        L=L+w*((-gx*lx-gy*ly)*np.cos(alt)+np.sin(alt))/np.sqrt(1+gx*gx+gy*gy)
    return L/np.sin(np.radians(48))-1    # 0 flat, + lit, - shadow
def chunk(a):
    L,cx,cy,cw,ch=a;n=512<<L
    x0,y0,w,h=cx-PAD,cy-PAD,cw+2*PAD,ch+2*PAD
    ss=4 if L<5 else 3 if L==5 else 2
    lnd=np.maximum(cover(LAND,x0,y0,w,h,n,ss),cover(SHELF,x0,y0,w,h,n,ss))
    if x0<0 or x0+w>n:   # wrap the antimeridian
        for s in(-n,n): lnd=np.maximum(lnd,cover(LAND,x0+s,y0,w,h,n,ss))
    lnd=np.clip(lnd-cover(LAKE,x0,y0,w,h,n,ss),0,1)
    up=lnd>.5
    if up.any() and (~up).any():
        sd=np.where(up,nd.distance_transform_edt(up)-.5,-(nd.distance_transform_edt(~up)-.5)).astype('f4')
        near=np.abs(sd)<1.2; sd=np.where(near,np.clip((lnd-.5)*1.0,-.5,.5)+np.where(np.abs(sd)>.6,np.sign(sd)*(np.abs(sd)-.5),0),sd)
        sd=nd.gaussian_filter(sd,.55)
    else: sd=np.full((h,w),30 if up.any() else -30,'f4')
    # keep tiny islands visible
    e=rd('elev.i16','i2',L,x0,y0,w,h)
    ys=(np.arange(y0,y0+h)+.5)/n;lat=np.degrees(np.arctan(np.sinh(np.pi*(1-2*np.clip(ys,0,1)))))[:,None]
    res=40075016/n*np.cos(np.radians(lat))
    F={k:rd(f'f_{k}.u8','u1',L,x0,y0,w,h)/255 for k in('tree','shrub','grass','crop','built','bare','snow','water','wet','moss','none')}
    el=np.maximum(e,0);T=27.5-.0062*el-.0075*np.abs(lat)**1.95+(np.abs(lat)<12)*0;warm=np.clip((T+12)/42,0,1)
    has=sd>-6
    col=None
    if has.any():
        ice=np.maximum(cover(GLAC,x0,y0,w,h,n,ss),cover(SHELF,x0,y0,w,h,n,ss)) if (np.abs(lat)>25).any() else 0
        q=max(1,min(8,21600//n)) if n<21600 else 1
        NE=np.load(f'raw/ne1_{q if q in(1,2,4,8) else 4}.npy',mmap_mode='r');H_,W_=NE.shape[:2];pp=W_/360
        r0=max(int((90-lat[0,0])*pp)-2,0);r1=min(int((90-lat[-1,0])*pp)+3,H_)
        c0=int(np.floor(x0/n*W_))-2;c1=int(np.ceil((x0+w)/n*W_))+3
        im=NE[r0:r1,c0:c1] if c0>=0 and c1<=W_ else NE[r0:r1][:,np.arange(c0,c1)%W_]
        im=np.moveaxis(np.array(im),-1,0)
        ry=(90-lat[:,0])*pp-r0-.5;rx=(np.arange(x0,x0+w)+.5)/n*W_-c0-.5
        st=max(1,int(W_/n))
        if st>1: im=np.stack([nd.uniform_filter(b.astype('f4'),st) for b in im])
        g=np.meshgrid(ry,rx,indexing='ij',sparse=False)
        ne=np.stack([nd.map_coordinates(b.astype('f4'),g,order=1,mode='nearest') for b in im],-1)
        tree=ramp(T,[(-9,'#5d7c6c'),(-2,'#4a7560'),(4,'#477a55'),(11,'#548a4c'),(18,'#4d8a47'),(25,'#3a8449')])
        grass=ramp(T,[(-12,'#a3ab8c'),(-3,'#a6b283'),(5,'#a9bd7c'),(12,'#b1c17b'),(20,'#c3c07d'),(27,'#cfbf80')])
        shrub=ramp(T,[(-12,'#9aa384'),(2,'#a2a878'),(14,'#b7ae76'),(26,'#c4aa6c')])
        crop=ramp(T,[(0,'#c3c78c'),(9,'#cfcf90'),(14,'#d6cf8e'),(26,'#cdc583')])
        # dry ground takes its hue (red Outback, pale Sahara) from Natural Earth
        lum=ne.mean(-1,keepdims=True);sat=ne+(ne-lum)*.45
        bare=sat*.72+hexc('#ecd3a0')*.28
        grass=grass*.62+sat*.38;shrub=shrub*.5+sat*.5
        # iron-red country: the Outback, Kalahari and Namib read far redder from above than Natural Earth paints them
        lon=(np.arange(x0,x0+w)+.5)/n*360-180
        red=sum(a_*np.exp(-((lon[None,:]-lo_)/sx_)**2-((lat-la_)/sy_)**2) for lo_,la_,sx_,sy_,a_ in((131,-24.5,13,7,.85),(121,-24,8,6,.6),(142,-27,6,6,.55),(21,-24,6,6,.45),(15.5,-24.5,2.5,5,.4),(8,27,14,5,.18),(50,20,7,5,.2)))[...,None]
        red=np.clip(red,0,.8);rc=hexc('#cf8250');bare=bare*(1-red)+rc*red;grass=grass*(1-red*.6)+hexc('#cf9a62')*red*.6;shrub=shrub*(1-red*.75)+hexc('#c68a5a')*red*.75
        w_={k:F[k][...,None] for k in F}
        cold=np.clip((-T-4)/6,0,1)[...,None]
        rock=hexc('#b8aa94')*(1-cold)+hexc('#c6bfb0')*cold
        hi=np.clip((el-2600)/1600,0,1)*np.clip((14-T)/10,0,1);hi=hi*.75;bare=bare*(1-hi[...,None])+rock*hi[...,None]
        tot=sum(w_[k] for k in('tree','shrub','grass','crop','built','bare','snow','moss'))+w_['wet']*0
        wetc=hexc('#8fb08a')
        wo=np.clip(w_['wet']-w_['tree'],0,1)
        acc=w_['tree']*tree+w_['shrub']*shrub+w_['grass']*grass+w_['crop']*crop+w_['built']*hexc('#c9b7a6')+w_['bare']*bare+w_['snow']*hexc('#f6f9fb')+w_['moss']*hexc('#b0b08d')+wo*wetc
        tot=tot+wo
        c=acc/np.maximum(tot,1e-3)
        # places land cover does not reach
        gap=(tot[...,0]<.12)&(sd>0)&((F['none']>.5));polar=np.where(np.maximum(ice,(lat<-60))[...,None]>.4,hexc('#f3f7fa'),ne*.6+hexc('#b7b49a')*.4)
        c=np.where(gap[...,None],polar,c)
        c=c*(1-np.clip(ice,0,1)[...,None]*.75)+hexc('#f4f8fb')*np.clip(ice,0,1)[...,None]*.75 if not np.isscalar(ice) else c
        ok=((tot[...,0]>.35)|gap)&((sd>.8)|(tot[...,0]>.8))
        if ok.any():
            i=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True)
            fl=c[i[0],i[1]]
        else: fl=ne
        inl=np.clip((sd-3)/2,0,1)*np.clip(F['water']*1.5-.12,0,1)
        c=np.where(ok[...,None],c,fl);far=nd.zoom(np.stack([nd.uniform_filter(c[...,q_],25)[::8,::8] for q_ in range(3)],-1),(h/(len(range(0,h,8))),w/(len(range(0,w,8))),1),order=1)[:h,:w];c=np.where((sd<-5)[...,None],far,c)
        s=shade(np.where(sd>-3,el,0),res,ZF[L],1.15);s=nd.gaussian_filter(s,.4)*np.where(lat<-62,.35,1)
        # painterly light: warm lit slopes, blue-violet shadow
        sh=np.clip(-s*1.05,0,.85)[...,None];lt=np.clip(s*.9,0,.5)[...,None]
        c=c*(1-sh)+c*np.array([.44,.49,.61],'f4')*sh;c=c+(np.array([255,250,232],'f4')-c)*lt
        c=c*(1-inl[...,None])+hexc('#5aa0b4')*inl[...,None]
        col=np.clip(c,0,255).astype('u1')
    dep=np.minimum(e,0);ss_=shade(nd.gaussian_filter(dep,1.0+(L>=5)*1.2),res,ZF[L]*.8,1.0)
    es_=nd.gaussian_filter(e,1.6);e=np.where((e<0)&(es_<0),es_,e)
    es=np.sign(e)*np.sqrt(np.minimum(np.abs(e)/np.where(e>0,9000,11000),1))
    P=[128+es*127, 128+np.clip(ss_,-1,1)*127, np.clip(F['tree'],0,1)*255, F['built']*255, F['crop']*255, warm*np.ones_like(e)*255]
    sdv=np.clip(sd/12*127+128,0,255)
    res_=[]
    for ty in range(cy//512,(cy+ch)//512):
        for tx in range(cx//512,(cx+cw)//512):
            j=ty*512-y0;i=tx*512-x0;sl=np.s_[j-2:j+514,i-2:i+514]
            s_=sd[sl];land=(s_>-5).any() and col is not None
            D=np.zeros((1296,520),'u1');D[:516,:516]=sdv[sl]
            for k,p in enumerate(P):
                q=p[j-4:j+516,i-4:i+516];q=q.reshape(260,2,260,2).mean((1,3))
                if not (s_>-2).any() and k>1:q=q*0
                r,cc=516+260*(k//2),260*(k%2);D[r:r+260,cc:cc+260]=np.clip(q,0,255)
            for kind,im,qq in((('c',col[sl],78 if L<6 else 72),) if land else ())+(('d',D,93),):
                f=f'{OUT}/{kind}/{L}/{tx}';os.makedirs(f,exist_ok=True)
                Image.fromarray(im).save(f'{f}/{ty}.webp',quality=qq,method=5)
            if land:res_.append(f'{L}/{tx}/{ty}')
    return res_
if __name__=='__main__':
    jobs=[]
    for L in LV:
        n=512<<L;S=min(2048,n)
        for y in range(0,n,S):
            for x in range(0,n,S):
                if ONLY:
                    z,a,b,c,d=ONLY;k=2.0**(L-z)*512
                    if x>=c*k or x+S<=a*k or y>=d*k or y+S<=b*k:continue
                jobs.append((L,x,y,S,S))
    lands=[]
    with mp.Pool(4,initializer=init,maxtasksperchild=12) as p:
        for i,r in enumerate(p.imap_unordered(chunk,jobs)):
            lands+=r
            if i%20==0:print(i,'/',len(jobs),flush=True)
    json.dump(sorted(lands),open(f'{OUT}/land_{sys.argv[2]}.json','w'));print('done')
