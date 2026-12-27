import json,re,unicodedata,math
R='raw/';wc=json.load(open('npm/node_modules/world-countries/countries.json'))
geo=json.load(open(R+'geoinfo.json'))
L=lambda n:json.load(open(f'raw/{n}.geojson'))['features']
pl=L('ne_10m_populated_places');adm={ {'PSX':'PSE','KOS':'UNK','SDS':'SSD'}.get(x['properties']['ADM0_A3'],x['properties']['ADM0_A3']):x['properties'] for x in L('ne_10m_admin_0_countries')}
NAME={'CD':'DR Congo','CG':'Republic of the Congo','ST':'São Tomé and Príncipe','TL':'Timor-Leste','CV':'Cabo Verde','FM':'Micronesia','VA':'Vatican City','TR':'Türkiye','CI':"Côte d’Ivoire"}
ALIAS={'CD':['Democratic Republic of the Congo','DRC','Congo Kinshasa','Zaire','Congo-Kinshasa'],'CG':['Congo','Congo Brazzaville','Republic of Congo'],'CV':['Cape Verde'],'CI':['Ivory Coast','Cote dIvoire'],'TR':['Turkey','Turkiye'],'TL':['East Timor','Timor Leste'],'SZ':['Swaziland'],'CZ':['Czech Republic'],'MK':['Macedonia'],'MM':['Burma'],'US':['USA','United States of America','America','US'],'GB':['UK','Great Britain','Britain'],'AE':['UAE','Emirates'],'CF':['CAR'],'VA':['Vatican','Holy See','The Vatican'],'PS':['State of Palestine'],'KR':['Korea','Republic of Korea'],'KP':['DPRK'],'BA':['Bosnia','Bosnia Herzegovina'],'TT':['Trinidad'],'AG':['Antigua'],'KN':['St Kitts','St Kitts and Nevis'],'VC':['St Vincent','St Vincent and the Grenadines'],'LC':['St Lucia'],'ST':['Sao Tome'],'PG':['PNG'],'NL':['Holland','The Netherlands'],'GM':['The Gambia'],'BS':['The Bahamas'],'FM':['Federated States of Micronesia','FSM'],'IE':['Republic of Ireland'],'CN':["People's Republic of China"],'TW':['Republic of China','Chinese Taipei'],'SB':['Solomons'],'MH':['Marshalls'],'NZ':['Aotearoa'],'RU':['Russian Federation'],'SA':['KSA'],'LA':['Lao'],'BY':['Byelorussia'],'MD':['Moldavia']}
CAP={'BO':(['Sucre','La Paz'],'Sucre is the constitutional capital. La Paz is the seat of government and counts too.'),
'LK':(['Sri Jayawardenepura Kotte','Kotte','Sri Jayewardenepura Kotte','Colombo'],'Kotte is the official capital. Colombo, the commercial capital, counts too.'),
'SZ':(['Mbabane','Lobamba'],'Mbabane is the administrative capital. Lobamba, the royal and legislative capital, counts too.'),
'ZA':(['Pretoria','Cape Town','Bloemfontein','Tshwane'],'Pretoria (executive), Cape Town (legislative) and Bloemfontein (judicial) all count.'),
'GQ':(['Ciudad de la Paz','Malabo','Oyala','Djibloho'],'The capital officially moved from Malabo to Ciudad de la Paz in January 2026. Malabo still counts.'),
'IL':(['Jerusalem','Tel Aviv'],'Jerusalem is the seat of government; its status is disputed and most embassies are in Tel Aviv, which counts too.'),
'PS':(['Ramallah','Jerusalem','East Jerusalem','Al Quds','Al-Quds'],'Ramallah is the administrative seat. Palestine claims East Jerusalem as its capital, which counts too.'),
'YE':(["Sana’a",'Sanaa','Aden'],'Sana’a is the constitutional capital. Aden is the interim seat of government and counts too.'),
'NR':(['Yaren'],'Nauru has no official capital. Yaren is where the government sits.'),
'ID':(['Jakarta','Nusantara'],'Jakarta is the capital while Nusantara is being built. Both count.'),
'US':(['Washington, D.C.','Washington','Washington DC'],None),'MN':(['Ulaanbaatar','Ulan Bator'],None),'KI':(['South Tarawa','Tarawa','Bairiki'],None),
'AG':(['St. John’s','Saint Johns','St Johns'],None),'GD':(['St. George’s','Saint Georges','St Georges'],None),'TO':(['Nukuʻalofa','Nukualofa'],None),'TD':(['N’Djamena','Ndjamena'],None),
'UA':(['Kyiv','Kiev'],None),'KZ':(['Astana','Nur-Sultan'],None),'MY':(['Kuala Lumpur','KL','Putrajaya'],None),'CR':(['San José'],None),'PW':(['Ngerulmud','Melekeok'],None),'SM':(['San Marino','City of San Marino'],None),
'IN':(['New Delhi','Delhi'],None),'MM':(['Naypyidaw','Nay Pyi Taw'],None),'GT':(['Guatemala City','Guatemala'],None),'MX':(['Mexico City','Ciudad de Mexico'],None),'KW':(['Kuwait City','Kuwait'],None),'PA':(['Panama City','Panama'],None),'LU':(['Luxembourg','Luxembourg City'],None),'MC':(['Monaco','Monaco-Ville'],None),'BN':(['Bandar Seri Begawan','BSB'],None),'RO':(['Bucharest'],None),'MD':(['Chișinău','Kishinev'],None),'CN':(['Beijing','Peking'],None),'TG':(['Lomé'],None),'IS':(['Reykjavík'],None),'XK':(['Pristina','Prishtina'],None),'MV':(['Malé'],None),'DJ':(['Djibouti','Djibouti City'],None),'GE':(['Tbilisi','Tiflis'],None),'SA':(['Riyadh'],None),'VN':(['Hanoi','Ha Noi'],None),'KH':(['Phnom Penh'],None),'BT':(['Thimphu','Thimbu'],None),'TM':(['Ashgabat','Ashkhabad'],None),'PY':(['Asunción'],None)}
LL={'GQ':(1.59,10.82),'SM':(43.936,12.447),'VA':(41.9029,12.4534),'PW':(7.5006,134.6242),'NR':(-.5477,166.9209),'KI':(1.3382,173.0176),'PS':(31.9038,35.2034),'XK':(42.6629,21.1655),'LK':(6.9022,79.9086),'BI':(-3.4271,29.9246),'SZ':(-26.3054,31.1367)}
CONT={'Africa':'af','Asia':'as','Europe':'eu','Oceania':'oc'}
nz=lambda s:re.sub('[^a-z]','',unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower())
capby={}
for x in pl:
    p=x['properties']
    if 'Admin-0' in p['FEATURECLA']: capby.setdefault(p['ISO_A2'] if p['ISO_A2']!='-99' else {'KOS':'XK'}.get(p['ADM0_A3'],p['ADM0_A3']),[]).append(p)
out=[];capcity=set()
for c in wc:
    i=c['cca2']
    if i not in geo:continue
    n=NAME.get(i,c['name']['common']);caps,note=CAP.get(i,(c['capital'],None))
    ct=CONT.get(c['region']) or ('sa' if c['subregion']=='South America' else 'na')
    if i in('RU',):ct='eu'
    if i in LL:lat,lon=LL[i]
    else:
        cand=capby.get(i) or [p for p in (x['properties'] for x in pl) if p['ADM0_A3'] in(c['cca3'],{'PSE':'PSX','UNK':'KOS','SSD':'SDS'}.get(c['cca3']))]
        q=[p for p in cand if nz(p['NAME']) in map(nz,caps) or nz(p['NAMEASCII']) in map(nz,caps)]
        q.sort(key=lambda p:[nz(z) for z in caps].index(nz(p['NAMEASCII'])) if nz(p['NAMEASCII']) in [nz(z) for z in caps] else 9)
        if not q: print('no city',i,caps,[p['NAME'] for p in cand][:5]);q=cand
        lat,lon=q[0]['LATITUDE'],q[0]['LONGITUDE']
    al=set(ALIAS.get(i,[]))|({c['name']['common'],c['name']['official']}-{n})
    P=adm.get(c['cca3'],{})
    out.append({'id':i,'n':n,'al':sorted(al),'cap':caps,**({'note':note} if note else {}),'ct':ct,**({'opt':1} if i in('XK','TW') else {}),'cl':[round(lon,4),round(lat,4)],'bb':geo[i]['bbox'],'an':geo[i]['anchor'],'sz':geo[i]['main'],
      'pop':int(P.get('POP_EST') or 0),'km2':c['area'],'lang':list(c['languages'].values())[:4]})
out.sort(key=lambda x:nz(x['n']))
print(len(out),{k:sum(o['ct']==k for o in out) for k in('af','as','eu','na','sa','oc')});print([(o['id'],o['pop']) for o in out if o['pop']<20000])
print(out[0],len({tuple(o['cl']) for o in out}))
json.dump(out,open('out/countries.json','w'),ensure_ascii=False,separators=(',',':'))
# cities for the map
feats=[]
for x in pl:
    p=x['properties'];
    if p['SCALERANK']>8 or p['FEATURECLA'] in('Scientific station','Meteorological Station','Historic place'):continue
    if (p['POP_MAX'] or 0)<8000 and p['SCALERANK']>6 :continue
    feats.append([p['NAME'],round(p['LONGITUDE'],3),round(p['LATITUDE'],3),p['SCALERANK'],max(p['POP_MAX'] or 0,0)])
cap=[(o['cl'],o['cap']) for o in out]
feats=[f for f in feats if not any(abs(f[1]-a[0])<.12 and abs(f[2]-a[1])<.12 for a,_ in cap)]
print('cities',len(feats));json.dump(feats,open('out/cities.json','w'),ensure_ascii=False,separators=(',',':'))
# water names, ranges, peaks
from shapely.geometry import shape
from shapely import maximum_inscribed_circle as mic
W=[]
seen=set()
for x in L('ne_10m_geography_marine_polys'):
    p=x['properties'];n=p['name']
    if not n or p['scalerank']>6:continue
    n=n.title().replace(' Of ',' of ').replace(' And ',' and ').replace("'S","’s") if n.isupper() else n
    g=shape(x['geometry']).buffer(0);ps=sorted(g.geoms if hasattr(g,'geoms') else [g],key=lambda q:-q.area);k=mic(ps[0].simplify(.05),tolerance=.1 if ps[0].area>5 else .01).coords[0]
    pos={'Southern Ocean':(-10,-60),'North Pacific Ocean':(-155,28),'South Pacific Ocean':(-122,-28),'North Atlantic Ocean':(-42,33),'South Atlantic Ocean':(-16,-28),'Indian Ocean':(78,-22),'Arctic Ocean':(-150,80)}.get(n)
    if n in seen:continue
    seen.add(n);W.append([n,*[round(v,2) for v in (pos or k)],p['scalerank']])
G=[]
for x in L('ne_10m_geography_regions_polys'):
    p=x['properties']
    if p['FEATURECLA'] in('Range/mtn','Desert','Plateau','Basin','Plain','Tundra','Wetlands','Delta') and p['SCALERANK']<=5 and p['NAME']:
        g=shape(x['geometry']).buffer(0);g=max(g.geoms,key=lambda q:q.area) if hasattr(g,'geoms') else g
        k=mic(g,tolerance=.05).coords[0];n=p['NAME'];G.append([n.title().replace(' Of ',' of ') if n.isupper() else n,round(k[0],2),round(k[1],2),p['SCALERANK']])
K=[[p['name'],round(x['geometry']['coordinates'][0],3),round(x['geometry']['coordinates'][1],3),p['elevation'],p['scalerank']] for x in L('ne_10m_geography_regions_elevation_points') for p in [x['properties']] if p['featurecla']=='mountain' and p['name'] and p['elevation'] and p['scalerank']<=7]
print(len(W),len(G),len(K));json.dump({'water':W,'land':G,'peaks':K},open('out/names.json','w'),ensure_ascii=False,separators=(',',':'))
