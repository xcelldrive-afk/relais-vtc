# Site national et pages régionales (demande de Mehdi du 27/12/2026)

## Ce qui change
- `/` : accueil national. Une phrase, une recherche (région, aéroport, gare, événement), le film, la carte des 13 régions, les grands aéroports et gares, les prochains événements, le déroulé d'une course, les questions.
- `/chauffeurs/region/<région>` : une page par région métropolitaine. Repère propre à la région, carte, aéroports à vols réguliers, gares, événements, chauffeurs réservables, questions, régions voisines.
- `/chauffeurs/departement/<département>` : 96 pages, une par département métropolitain, chauffeurs ou non. Repère pour arriver, carte, gares principales, aéroports les plus proches de la préfecture, lieux connus, villes les plus peuplées, événements du département, questions, départements limitrophes. Données : `tools/departements/`.
- `/chauffeurs/nantes` et les villes du Grand Ouest : voir `strategie-contenu.md`.
- Barre client translucide, pleine si la personne demande moins de transparence ou plus de contraste.

## Règles
- Le nombre de chauffeurs vient de l'annuaire réel. À zéro, la page le dit et ne propose ni réservation ni prix.
- Une date d'événement n'apparaît que si elle est publiée (relevé du 27/12/2026). Passée, elle laisse la place au mois habituel. À revoir chaque année dans `src/lib/region-content.ts`.
- Les distances sont calculées à vol d'oiseau et annoncées comme telles. Aucune durée ni aucun prix inventé.
- Desservi ou en ouverture : le titre, le H1 et la description changent selon l'annuaire réel (« VTC Bretagne » seulement si un chauffeur y est réservable, sinon « Arriver en Bretagne »).
- Un département sans chauffeur n'est proposé aux moteurs que si son guide aide vraiment : un choix d'arrivée à faire (deux gares, aéroport trompeur), ou deux autres faits propres (`src/lib/territory.ts`). Sinon : page ouverte aux visiteurs, `noindex, follow`, hors du plan du site. Elle y revient seule dès qu'un chauffeur vérifié couvre le département.
- Les pages des régions et des départements sont ouvertes aux moteurs depuis le 28/12/2026, à la demande de Mehdi (`APPROVED` dans `src/lib/local-content.ts`). Pour en retirer : remplacer `/chauffeurs/region` ou `/chauffeurs/departement` par la liste des pages à garder.

## Données structurées
`WebPage` ou `CollectionPage`, `BreadcrumbList` identique au fil visible, `ItemList`, `FAQPage` pour des questions visibles. Un chauffeur : `TaxiService`, sans adresse ni avis. Pas de `LocalBusiness`, pas d'`Event` (nous n'organisons pas ces événements).

## Sources
Contours : Admin Express, IGN, licence ouverte Etalab 2.0. Gares : Trainline Stations, ODbL. Aéroports : OurAirports, domaine public. Crédits dans les mentions légales.

## Limites
- Des pages sans chauffeur peuvent être peu ou pas retenues par Google : le classement viendra surtout des chauffeurs réels, des avis et des liens.
- Corse et métropole seulement : pas de page outre-mer.
- La carte écarte les repères qui se recouvrent : elle situe, elle ne mesure pas.
- L'accueil est régénéré toutes les dix minutes : un nouveau chauffeur peut y apparaître avec ce délai.

## Contrôler
- `node scripts/seo-audit.mjs <adresse> sortie.json [--plan liste.txt]` (depuis `apps/web`, sans dépendance) : visite le plan du site et ses liens, puis relève statut, robots, adresse de référence, titres, descriptions, H1, fil d'Ariane, données structurées, liens entrants et part de texte propre à chaque page.
- Relevé du 28/12/2026, même base sans chauffeur : 116 adresses au plan avant, 83 après ; pages avec anomalie, 116 avant, 0 après ; 29 départements en `noindex, follow`.

## Vitesse
- Image d'ouverture en WebP, préchargée. Film chargé au premier geste, sinon trois secondes après l'affichage ; jamais avec « mouvement réduit » ou l'économie de données.
- Polices réduites aux lettres du français (`src/fonts/`), Sentry chargé après l'affichage (les erreurs précoces sont gardées), liste des lieux de la recherche chargée au premier usage (`/lieux.json`).
- Lighthouse mobile, laboratoire, médiane de 3 : affichage principal entre 2,2 et 2,6 s en simulation (2,9 à 3,4 s avant) et entre 1,6 et 1,7 s avec un vrai ralentissement du réseau, décalage 0. Les mesures réelles viendront de la Search Console.
