import json,csv,re,unicodedata,sys,difflib
D='/home/claude/donnees/'; R='/home/claude/relais-vtc/'
def f(s): return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFD',s.replace('’',"'").replace('–','-').replace('œ','oe').replace('Œ','Oe')).encode('ascii','ignore').decode().lower()).strip()
E=json.load(open(D+'node_modules/@etalab/decoupage-administratif/data/communes.json')); com=[x for x in E if x['type']=='commune-actuelle' and x.get('zone')=='metro']
P={}; [P.setdefault(x['departement'],[]).append(x) for x in com]
geo={g['properties']['code']:g['geometry'] for g in json.load(open(D+'departements.geojson'))['features']}
def g(s):
    s=re.sub(r'\([^)]*\)','',s); return re.sub(r'\bst\b','saint',f(s))
ALIAS={'Ambérieu-en-Bugey':'Ambérieu','Bellegarde':'Bellegarde-sur-Valserine','Montluçon Ville':'Montluçon','Aix-en-Provence':'Aix-en-Provence Centre','Valence':'Valence Ville','Nîmes':'Nîmes Centre','Orléans':'Orléans Centre','Nancy Ville':'Nancy','Metz Ville':'Metz','Boulogne Ville':'Boulogne-sur-Mer Ville','Paris Nord':'Paris Gare du Nord','Paris Est':"Paris Gare de l'Est",'Paris Saint-Lazare':'Paris Gare Saint-Lazare','Belfort':'Belfort-Ville','Vendôme - Villiers-sur-Loir TGV':'Vendôme – Villiers-sur-Loir','Moûtiers - Salins - Brides-les-Bains':'Moûtiers – Salins','Paris Saint-Lazare':'Paris St-Lazare','Mulhouse Ville':'Mulhouse','Le Creusot - Montceau - Montchanin TGV':'Le Creusot TGV','Saint-Quentin-en-Yvelines - Montigny-le-Bretonneux':'Saint-Quentin-en-Yvelines','Romorantin-Lanthenay':'Romorantin – Blanc-Argent','Paris Bercy':"Paris Bercy Bourgogne-Pays d'Auvergne"}
MAIN={'80/TGV Haute-Picardie':(49.859,2.832),'2A/Ajaccio':(41.9275,8.7397),'2B/Corte':(42.303,9.155),'2B/Calvi':(42.566,8.757)}
def polys(g): return g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
def inr(x,y,r):
    c=False;j=len(r)-1
    for i in range(len(r)):
        a,b=r[i][:2];p,q=r[j][:2]
        if (b>y)!=(q>y) and x<(p-a)*(y-b)/(q-b)+a:c=not c
        j=i
    return c
def dep_of(lat,lon):
    for k,g in geo.items():
        if any(inr(lon,lat,p[0]) and not any(inr(lon,lat,h) for h in p[1:]) for p in polys(g)): return k
    # bord de mer simplifié : le contour le plus proche, à 3 km au plus
    b=min(((min(((a[0]-lon)*.68)**2+(a[1]-lat)**2 for p in polys(g) for a in p[0])),k) for k,g in geo.items()); return b[1] if b[0]**.5*111<4 else None
S=[s for s in csv.DictReader(open(D+'stations.csv'),delimiter=';') if s['country']=='FR' and s['latitude']]
C=[l.rstrip('\n').split('#') for l in open("contenu.txt")]; bad=0; out={}
for code,st,tip,sites in C:
    names={f(x['nom']) for x in P[code]}
    for s in sites.split(';'):
        n,c=s.split('|')
        if f(c) not in names: bad+=1; print('commune',code,n,c,difflib.get_close_matches(f(c),names,3))
    res=[]
    for n in [x for x in st.split(';') if x]:
        if code+'/'+n in MAIN: res.append((n,*MAIN[code+'/'+n])); continue
        k=g(ALIAS.get(n,n)); m=[s for s in S if g(s['name'])==k and dep_of(float(s['latitude']),float(s['longitude']))==code]
        if not m:
            bad+=1; w=[x for x in g(n).split() if x not in('saint','le','la','les','de','sur','en')][0]; print('gare',code,n,[s['name']+'/'+str(dep_of(float(s['latitude']),float(s['longitude']))) for s in S if w in g(s['name']).split()][:9]); continue
        m.sort(key=lambda s:(s['uic']=='',s['sncf_is_enabled']!='t')); res.append((n,float(m[0]['latitude']),float(m[0]['longitude'])))
    out[code]=res

print('erreurs',bad)
print([s['name'] for s in S if 'lazare' in g(s['name']) and 'paris' in g(s['name'])][:4])
import subprocess
A=json.loads(subprocess.check_output(['node','-e',"const c=require('/home/claude/donnees/node_modules/all-the-cities');process.stdout.write(JSON.stringify(c.filter(x=>x.country==='FR').map(x=>[x.name,x.loc.coordinates[1],x.loc.coordinates[0],x.population])))"]))
T=open(R+'packages/shared/src/territories.ts').read(); pref={m[0]:m[1].split(',')[0] for m in re.findall(r'^  \["(\w+)", "[^"]*", "[^"]*", "([^"]*)"\]',T,re.M)}
X=lambda lon:round((lon+5.2)*67.3,1); Y=lambda lat:round((51.15-lat)*97.8,1)
def shape(g):
    d='';xs=[];ys=[]
    for p in sorted(polys(g),key=lambda p:-len(p[0])):
        for ring in p[:1]:
            q=[]
            for a in ring:
                c=(X(a[0]),Y(a[1]))
                if not q or abs(c[0]-q[-1][0])+abs(c[1]-q[-1][1])>=.3:q.append(c)
            if len(q)<4: continue
            xs+=[c[0] for c in q];ys+=[c[1] for c in q]
            n=lambda v:('%.1f'%v).rstrip('0').rstrip('.')
            s='M%s %s'%(n(q[0][0]),n(q[0][1]));last=q[0]
            for c in q[1:]:
                dx,dy=round(c[0]-last[0],1),round(c[1]-last[1],1);s+='l%s%s%s'%(n(dx),'' if dy<0 else ' ',n(dy));last=c
            d+=s+'z'
    return d,[round(min(xs),1),round(min(ys),1),round(max(xs)-min(xs),1),round(max(ys)-min(ys),1)]
V={k:{(round(a[0],4),round(a[1],4)) for p in polys(g) for a in p[0]} for k,g in geo.items()}
rows=[];miss=[]
for code,st,tip,sites in C:
    pr=pref[code]; m=sorted([a for a in A if f(a[0])==f(pr) and dep_of(a[1],a[2])==code],key=lambda a:-a[3])
    if code=='91': at=(48.629,2.441)
    elif not m: miss.append((code,pr)); at=(0,0)
    else: at=(round(m[0][1],3),round(m[0][2],3))
    tw=sorted(P[code],key=lambda x:-(x.get('population') or 0))[:6]
    nb=sorted([(len(V[code]&V[k]),k) for k in V if k!=code and len(V[code]&V[k])>=2],reverse=True)
    d,box=shape(geo[code])
    rows.append((code,dict(at=at,towns=[[x['nom'],x['population']] for x in tw],population=sum(x.get('population') or 0 for x in P[code]),near=[k for _,k in nb],stations=[[n.replace(' - ','-').replace(' Ville','-Ville') if False else n.replace(' - ',' – '),round(a,3),round(b,3)] for n,a,b in out[code]],box=box,d=d)))
ev=re.findall(r'^  e\("[^"]+", "([^"]+)", "[^"]+", ([\d.]+), (-?[\d.]+)',open(R+'apps/web/src/lib/region-content.ts').read(),re.M)
evd={n:dep_of(float(a),float(b)) for n,a,b in ev}
print('préfectures sans position',miss,'événements',len(evd),[k for k,v in evd.items() if not v]); print({r[0]:r[1]['near'] for r in rows if len(r[1]['near'])<2})
# Lieux : gare principale la plus proche, tous départements confondus. Position : milieu de la commune.
import math
CG={}
for x in json.load(open(D+'communes.geojson'))['features']: CG.setdefault(x['properties']['code'],x['geometry'])
def centre(g):
    r=max((p[0] for p in polys(g)),key=len); a=sum(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1] for i in range(len(r)-1))/2
    return (sum((r[i][1]+r[i+1][1])*(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1]) for i in range(len(r)-1))/(6*a),sum((r[i][0]+r[i+1][0])*(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1]) for i in range(len(r)-1))/(6*a))
def km(a,b): k=math.pi/180; return 6371*math.hypot((b[1]-a[1])*k*math.cos((a[0]+b[0])*k/2),(b[0]-a[0])*k)
ST=[(n,a,b,c) for c in out for n,a,b in out[c]]
# Île-de-France : seules les gares de grandes lignes comptent. Ailleurs, quelques corrections là où la ligne droite traverse la mer ou un massif.
IDF={'75','77','78','91','92','93','94','95'}
GRANDES=[t for t in ST if t[3]=='75' or t[0] in('Massy TGV','Marne-la-Vallée Chessy')]+[('Aéroport Charles de Gaulle 2 TGV',49.004,2.571,'95')]
VRAIE={('29','Plogoff'):'Quimper',('22','Plévenon'):'Lamballe',('04','Uvernet-Fours'):'Gap',('64','Eaux-Bonnes'):'Pau',('56','Arzon'):'Vannes',('65','Saint-Lary-Soulan'):'Lannemezan'}
def commune(code,c): return next(x for x in P[code] if f(x['nom'])==f(c))
manque=[]
for (code,st,tip,sites),(c2,v) in zip(C,rows):
    v['sites']=[]
    for z in sites.split(';'):
        co=commune(code,z.split('|')[1]); g0=CG.get(co['code'])
        at=centre(g0) if g0 else {'Conques-en-Rouergue':(44.6,2.397)}[co['nom']]; near=GRANDES if code in IDF else ST; inside=[t for t in near if g0 and any(inr(t[2],t[1],p[0]) for p in polys(g0))]
        vrai=VRAIE.get((code,co['nom']))
        t=next(t for t in ST if t[0]==vrai) if vrai else inside[0] if inside else min(near,key=lambda t:km(at,(t[1],t[2])))
        v['sites'].append([round(at[0],3),round(at[1],3),t[0].replace(' - ',' – '),0 if inside else max(1,round(km(at,(t[1],t[2])))),t[3]])
print('communes sans contour',manque)
AMBIGU='04 06 07 11 13 14 18 19 2A 23 24 25 26 27 30 34 35 37 38 41 44 45 46 49 50 51 52 54 55 56 57 59 60 61 62 64 67 68 69 70 71 74 75 78 80 83 84 85 86 89 90 91 92 93 94 95'.split()
j=lambda v:json.dumps(v,ensure_ascii=False,separators=(', ',': '))
o='''/**
 * Données des départements. Fichier généré : ne pas modifier à la main.
 * Contours : IGN Admin Express, licence ouverte. Communes et populations : INSEE, code officiel géographique (paquet @etalab/decoupage-administratif).
 * Gares : Trainline Stations (ODbL). Position des préfectures : GeoNames (CC BY 4.0). Repère de la carte : celui de `france-map.ts`.
 */
import type { RegionShape } from "./france-map";

export type DepartmentData = RegionShape & {
  /** Position de la préfecture. */ at: readonly [number, number];
  /** Communes les plus peuplées. */ towns: readonly (readonly [string, number])[];
  population: number;
  /** Départements limitrophes, la plus longue limite d'abord. */ near: readonly string[];
  /** Lieux connus, dans l'ordre de `department-content.ts` : milieu de la commune, puis gare principale la plus proche, kilomètres à vol d'oiseau (0 : dans la commune) et son département. */ sites: readonly (readonly [number, number, string, number, string])[];
  /** Gares principales : nom, latitude, longitude. */ stations: readonly (readonly [string, number, number])[];
};
export const DEPARTMENT_DATA: Record<string, DepartmentData> = {
'''
for c,v in rows: o+='  "%s": { '%c+', '.join('%s: %s'%(k,j(v[k])) for k in ('at','population','towns','near','stations','sites','box','d'))+' },\n'
o+='};\n\n/** Département de chaque événement, d\'après sa position. */\nexport const EVENT_DEPARTMENT: Record<string, string> = '+j(evd)+';\n'
open(R+'apps/web/src/lib/department-data.ts','w').write(o)
c='''/**
 * Ce qui est propre à chaque département : un repère pour arriver, puis les lieux où l'on se fait souvent conduire.
 * Faits stables seulement (situation des gares et aéroports, communes). Ni durée, ni prix, ni promesse. Fichier généré depuis `tools/departements/contenu.txt` : chaque commune et chaque gare y est contrôlée par `gen.py`.
 */
export type Site = { name: string; city: string };
const s = (list: string): Site[] => list.split(";").map((x) => { const [name, city] = x.split("|") as [string, string]; return { name, city }; });

export const DEPARTMENT_CONTENT: Record<string, { tip: string; /** Le repère évite une vraie erreur : deux gares, gare hors de la ville, aéroport trompeur. */ choice: boolean; sites: Site[] }> = {
'''
for code,st,tip,sites in C: c+='  "%s": { tip: %s, choice: %s, sites: s(%s) },\n'%(code,j(tip),'true' if code in AMBIGU else 'false',j(sites))
open(R+'apps/web/src/lib/department-content.ts','w').write(c+'};\n')
