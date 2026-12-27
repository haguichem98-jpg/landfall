import json,math
from shapely.geometry import shape,mapping,Point
from shapely.ops import unary_union
from shapely import make_valid
L=lambda n:json.load(open(f'raw/{n}.geojson'))['features']
f=L('ne_10m_admin_0_countries'); d=L('ne_10m_admin_0_disputed_areas')
wc=json.load(open('npm/node_modules/world-countries/countries.json'))
core={x['cca3']:x['cca2'] for x in wc if x['unMember'] or x['cca3'] in('VAT','PSE','UNK','TWN')}
nm=lambda x:x['properties'].get('BRK_NAME') or ''
alias={'PSX':'PSE','KOS':'UNK','SDS':'SSD','SAH':'ESH','ALD':'ALA'}
g={};name={};sov={}
for x in f:
    p=x['properties'];a=alias.get(p['ADM0_A3'],p['ADM0_A3'])
    g[a]=make_valid(shape(x['geometry']));name[a]=p['NAME_LONG'];sov[a]=p['SOV_A3']
def poly(names,a3=None): return unary_union([make_valid(shape(x['geometry'])) for x in d if nm(x).strip('\ufeff') in names and (a3 is None or x['properties']['ADM0_A3']==a3)])
def move(geom,src,dst):
    for s in src:
        if s in g:g[s]=g[s].difference(geom)
    g[dst]=unary_union([g[dst],geom])
move(poly(['Crimea']),['RUS'],'UKR')
move(poly(['W. Sahara']),['MAR'],'ESH')
move(poly(['Golan Heights','Shebaa Farms']),['ISR'],'SYR')
move(poly(['East Jerusalem','Mount Scopus',"No Man's Land (Fort Latrun)","No Man's Land (Jerusalem)"]),['ISR'],'PSE')
for s,t in (('SOL','SOM'),('CYN','CYP'),('CNM','CYP'),('ESB','CYP'),('WSB','CYP'),('KAB','KAZ'),('USG','CUB'),('BRI','BRA'),('KAS','IND')):
    g[t]=unary_union([g[t],g.pop(s)])
S={'FR1':'FRA','GB1':'GBR','US1':'USA','NL1':'NLD','DN1':'DNK','NZ1':'NZL','AU1':'AUS','CH1':'CHN','FI1':'FIN','NO1':'NOR','IS1':'ISR','KA1':'KAZ','CU1':'CUB'}
out=[]
for a,geo in g.items():
    if geo.is_empty: continue
    polys=[p for p in (geo.geoms if hasattr(geo,'geoms') else [geo]) if p.geom_type in('Polygon','MultiPolygon')]
    geo=unary_union(polys)
    pr={'a3':a}
    if a in core: pr['id']=core[a];pr['t']=0
    else:
        s=S.get(sov[a]) or (sov[a] if sov[a] in core and sov[a]!=a else None)
        pr['id']='_'+a;pr['t']=1;pr['name']=name[a]
        if s:pr['sov']=core[s]
    out.append({'type':'Feature','properties':pr,'geometry':mapping(geo)})
print(len(out),'missing',set(core)-set(g));print([(o['properties']['name'],o['properties'].get('sov')) for o in out if o['properties']['t']])
json.dump({'type':'FeatureCollection','features':out},open('raw/countries_fixed.geojson','w'))
# label anchor + box of the main landmass (handles antimeridian + overseas parts)
info={}
for o in out:
    if o['properties']['t']:continue
    geo=shape(o['geometry']);ps=list(geo.geoms) if hasattr(geo,'geoms') else [geo]
    ar=lambda p:p.area*math.cos(math.radians(p.centroid.y))
    ps.sort(key=ar,reverse=True);m=ps[0];mc=m.centroid
    # include parts that are close to, or sizeable next to, the main part
    keep=[]
    for p in ps:
        c=p.centroid;dx=abs(c.x-mc.x);dx=min(dx,360-dx)
        span=max(m.bounds[2]-m.bounds[0],m.bounds[3]-m.bounds[1])
        if m.distance(p)<max(1.2,span*.35) or (ar(p)>.12*ar(m) and m.distance(p)<25) or (ar(m)<.6 and dx<14):keep.append(p)
    b=[180,90,-180,-90];ref=mc.x
    for p in keep:
        q=p.bounds;sh=0
        if q[0]-ref>180:sh=-360
        elif q[2]-ref<-180:sh=360
        b=[min(b[0],q[0]+sh),min(b[1],q[1]),max(b[2],q[2]+sh),max(b[3],q[3])]
    from shapely import maximum_inscribed_circle as mic
    k=mic(m.simplify(.02) if m.area>1 else m,tolerance=.02 if m.area>1 else .002).coords[0]
    info[o['properties']['id']]={'bbox':[round(v,3) for v in b],'anchor':[round(v,3) for v in k],'area':round(sum(map(ar,ps)),4),'main':round(ar(m),4)}
json.dump(info,open('raw/geoinfo.json','w'))
print(sorted((v['main'],k) for k,v in info.items())[:45]);print({k:info[k]['bbox'] for k in('US','FR','RU','FJ','KI','NZ','NL','ES','PT','NO','CL','EC','ID','PS','AO','FM','MV','DK')})
