"""Écrit apps/web/src/lib/city-data.ts : population (INSEE) et position (GeoNames) de chaque ville de l'annuaire.
Dossier D : `npm i @etalab/decoupage-administratif all-the-cities`. Lancer depuis la racine du dépôt."""
import json,re,subprocess,unicodedata
D='/home/claude/donnees/node_modules/'
f=lambda s:re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.replace('œ','oe')).encode('ascii','ignore').decode().lower()).strip('-')
com=[x for x in json.load(open(D+'@etalab/decoupage-administratif/data/communes.json')) if x['type']=='commune-actuelle']
geo=json.loads(subprocess.check_output(['node','-e',"const c=require('%sall-the-cities');process.stdout.write(JSON.stringify(c.filter(x=>x.country==='FR').map(x=>[x.name,x.loc.coordinates[1],x.loc.coordinates[0],x.population])))"%D]))
T=open('packages/shared/src/territories.ts').read()
dep={m[0]:tuple(map(float,m[1].split(','))) for m in re.findall(r'^  "(\w\w)": \{ at: \[([\d., -]+)\]',open('apps/web/src/lib/department-data.ts').read(),re.M)}
MAIN={'Ancenis-Saint-Géréon':(47.367,-1.167),'Cherbourg-en-Cotentin':(49.64,-1.616),'Évry-Courcouronnes':(48.629,2.441)}  # ville absente de GeoNames : position à ajouter ici
rows=[]
for code,cities in re.findall(r'^  \["(\w+)", "[^"]*", "[^"]*", "([^"]*)"\]',T,re.M):
    for n in cities.split(','):
        c=[x for x in com if x['departement']==code and f(x['nom'])==f(n)]
        assert len(c)==1,(code,n,len(c))
        a,b=dep[code]; m=[g for g in geo if f(g[0])==f(n) and abs(g[1]-a)<1.3 and abs(g[2]-b)<1.8]
        p=MAIN.get(n) or (m and (round(max(m,key=lambda g:g[3])[1],3),round(max(m,key=lambda g:g[3])[2],3)))
        if not p: print('sans position',code,n,[g for g in geo if f(n)[:6] in f(g[0])][:4]); continue
        rows.append(f'  "{f(n)}": [{c[0]["population"]}, {p[0]}, {p[1]}],')
open('apps/web/src/lib/city-data.ts','w').write('''/** Villes de l'annuaire : population (INSEE), latitude et longitude (GeoNames, CC BY 4.0). Fichier généré par `tools/villes/gen.py`. */
export const CITY_DATA: Record<string, readonly [population: number, lat: number, lon: number]> = {
'''+'\n'.join(rows)+'\n};\n'); print(len(rows))
