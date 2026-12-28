# Données des départements
`contenu.txt` : une ligne par département, `code#gares#repère#lieu|commune;…`. C'est le seul fichier à modifier à la main.
`gen.py` vérifie que chaque commune et chaque gare est bien dans le département, puis écrit `apps/web/src/lib/department-data.ts` et `department-content.ts`.
Sources à placer dans le dossier `D` du script : `departements.geojson` (dépôt gregoiredavid/france-geojson, version simplifiée), `stations.csv` (trainline-eu/stations), paquets npm `@etalab/decoupage-administratif` et `all-the-cities`.
